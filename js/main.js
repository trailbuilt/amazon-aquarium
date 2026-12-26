import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { QUALITY, SEED, TANK } from './config.js';
import { U } from './core/optics.js';
import { environmentLater, painted as mapsPainted } from './core/paint.js';
import { makeRng, nextFrame, clamp } from './core/util.js';
import { createDaylight } from './core/daylight.js';
import { createPipeline } from './core/pipeline.js';
import { createCaustics } from './env/caustics.js';
import { createWarmup } from './core/warmup.js';
import { createGovernor, fullPixels } from './core/governor.js';

// URL switches (used by tools/shot.mjs): only=a,b  skip=a,b  q=high  hour=13  tannin=.4  ui=0  warp=20  seed=1  noadapt=1
const params = new URLSearchParams(location.search);
const list = k => (params.get(k) || '').split(',').filter(Boolean);
const num = (k, lo, hi) => { const v = params.get(k)?.trim(), n = Number(v); return v && Number.isFinite(n) ? clamp(n, lo, hi) : null; };
const only = list('only'), skip = list('skip');

// Boot order matters: later modules may use what earlier ones put on ctx. Last column: share of the loading time.
const MODULES = [
  ['room', './env/room.js', 'Dimming the room', 3],
  ['water', './env/water.js', 'Filling the tank', 2],
  ['substrate', './scape/substrate.js', 'Washing the sand', 10],
  ['hardscape', './scape/hardscape.js', 'Sinking driftwood', 8],
  ['litter', './scape/litter.js', 'Dropping leaves', 12],
  ['plants', './scape/plants.js', 'Planting', 16],
  ['fish', './fish/fish.js', 'Acclimatising the fish', 34],
  ['life', './life/life.js', 'Settling in', 1],
  ['ui', './ui/ui.js', 'Opening the shutters', 2],
];
const LIGHTS = 14; // share of the loading time spent on the first frames

const canvas = document.getElementById('view');
const { fail, bar } = window.aqBoot; // the loading screen lives in index.html so that it works even when this file does not
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); }
catch (e) { fail('This aquarium needs the graphics card, and the browser is not using it. Turn on graphics acceleration in the browser settings and restart the browser. If it is already on, a restart is enough.'); throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .1, 160);
camera.position.set(0, 5.4, 32); // presets live in ui/camera.js

// Quality: 'auto' (the default) or a tier. A picked tier is kept as it is; only 'auto' adapts to what the machine can draw.
let saved = null; try { saved = localStorage.getItem('aq.quality'); } catch {}
const has = n => n === 'auto' || (n && Object.hasOwn(QUALITY, n)), adapt = !params.has('noadapt'), choice = [params.get('q'), saved].find(has) || 'auto';
const governor = createGovernor(renderer, (...a) => setTier(...a)); let [tier, share, lean] = governor.choose(choice, adapt);
const nameFor = (c, t) => c !== 'auto' ? c : t === 'low' && !governor.machine.software ? 'medium' : t; // what modules build textures and models for
// A tank refilled after the graphics driver dropped it carries on where it was.
let resume = null; try { resume = JSON.parse(sessionStorage.getItem('aq.resume')); if (resume?.go) sessionStorage.setItem('aq.resume', JSON.stringify({ ...resume, go: 0 })); } catch {}
const bus = new EventTarget();
const ctx = {
  renderer, scene, camera, canvas, params, U, TANK, modules: {},
  governor, choice, qualityName: nameFor(choice, tier), quality: { ...QUALITY[tier], ...lean },
  rng: name => { let h = SEED ^ (+params.get('seed') || 0); for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return makeRng(h); },
  time: 0, timeScale: 1, paused: false, resume: resume?.go ? resume : null, progress() {},
  on: (n, f) => bus.addEventListener(n, e => f(e.detail)), emit: (n, d) => bus.dispatchEvent(new CustomEvent(n, { detail: d })),
  // Overwritten by substrate / hardscape. sdf: distance to nearest solid (sand, wood, stone, glass), negative inside.
  sandHeight: () => .8,
  sdf: p => Math.min(p.y - ctx.sandHeight(p.x, p.z), TANK.maxX - Math.abs(p.x), TANK.maxZ - Math.abs(p.z)),
  colliders: [],
  waveUniforms: { uWave: { value: null }, uWaveAmp: { value: .085 } },
};

// Key light: the LED rig as one direction, already refracted into the water.
const sun = ctx.sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true;
{
  const d = U.uSunDir.value, c = new THREE.Vector3(0, TANK.waterY / 2, 0); sun.position.copy(c).addScaledVector(d, -20); sun.target.position.copy(c);
  sun.shadow.mapSize.set(ctx.quality.shadow, Math.max(512, ctx.quality.shadow / 2)); const s = sun.shadow.camera; s.left = -13.6; s.right = 13.6; s.top = 6.8; s.bottom = -6.8; s.near = 8; s.far = 32;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 1.6; scene.add(sun, sun.target);
}
ctx.daylight = createDaylight(ctx);
ctx.daylight.hour = ctx.resume?.hour ?? num('hour', 0, 24) ?? ctx.daylight.hour;
ctx.daylight.tannin = num('tannin', 0, 1) ?? ctx.daylight.tannin;

// Reflection/ambient environment seen by things in the tank: bright window above, dark sides, sand glow below.
function tankEnvironment() {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 48, 32), n = g.attributes.position, col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i) / 10, y = n.getY(i) / 10, z = n.getZ(i) / 10, up = Math.pow(clamp(y * 1.15), 3), front = clamp(z) * clamp(1 - Math.abs(y));
    const strip = Math.exp(-((z + .05) ** 2) * 9) * Math.pow(clamp(y), 5);
    col.set([.055 + up * 1.0 + strip * 2.8 + clamp(-y) * .20 + front * .07, .052 + up * .98 + strip * 2.7 + clamp(-y) * .165 + front * .065, .042 + up * .86 + strip * 2.3 + clamp(-y) * .11 + front * .055], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return s;
}
environmentLater(renderer, scene, tankEnvironment(), .03);
scene.background = new THREE.Color(.006, .0052, .0045);

const pipeline = ctx.pipeline = createPipeline(ctx);
const caustics = ctx.caustics = createCaustics(ctx);
ctx.controls = new OrbitControls(camera, canvas); ctx.controls.target.set(0, 4.6, 0); ctx.controls.enableDamping = true;

let W = 0, H = 0, D = 0;
// The canvas always keeps the resolution of the chosen tier. Fewer pixels means a smaller 3D image that the last pass enlarges,
// so that film grain and the interface stay fine.
function resize() {
  const w = innerWidth, h = innerHeight, q = ctx.quality, d = Math.min(devicePixelRatio || 1, q.dpr); if (!w || !h) return;
  const k = Math.sqrt(fullPixels(q, w, h) * share / (w * h * d * d)), c = governor.machine.software ? d * k : d; // without a graphics card even the last pass is dear
  if (c !== D || w !== W || h !== H) { D = c; renderer.setPixelRatio(c); renderer.setSize(w, h, false); }
  pipeline.setSize(w * d * k, h * d * k); if (w === W && h === H) return;
  W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix(); ctx.emit('resize', { w, h });
}
let resizing = false; ctx.resize = resize; addEventListener('resize', () => { if (!resizing) { resizing = true; requestAnimationFrame(() => { resizing = false; if (!governor.refit()) resize(); }); } });
function setTier(name, part = 1, changes = {}) {
  const q = { ...QUALITY[name], ...changes }, old = { ...ctx.quality }, changed = tier !== name; tier = name; Object.assign(ctx.quality, q); share = part;
  if (q.shadow !== old.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow / 2); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (Object.keys(q).some(k => k !== 'dpr' && q[k] !== old[k])) pipeline.rebuild(); resize(); if (changed || q.lite !== old.lite) for (const m of Object.values(ctx.modules)) m.setQuality?.(ctx.quality, name);
}
ctx.setQuality = n => { if (!has(n)) return; try { localStorage.setItem('aq.quality', n); } catch {} const first = governor.choose(n, adapt); ctx.choice = n; ctx.qualityName = nameFor(n, first[0]); setTier(...first); };

const errors = ctx.errors = [], live = [], warmup = createWarmup(renderer, scene, camera), painted = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function boot() {
  const step = document.getElementById('boot-step'), total = MODULES.reduce((a, m) => a + m[3], LIGHTS); let done = 0; resize();
  const wanted = name => !(only.length && !only.includes(name)) && !skip.includes(name) && !(name === 'ui' && params.get('ui') === '0');
  if (wanted('fish')) import('./fish/render.js').then(m => m.prewarm(renderer)).catch(() => {}); // 7 MB of skins: start the download first
  for (const [name, path, label, share] of MODULES) {
    let part = 0; ctx.progress = f => { part = Math.max(part, clamp(f)); bar((done + share * part) / total); }; nextFrame.onStep = () => ctx.progress(part + (1 - part) * .3); ctx.progress(0);
    if (!wanted(name)) { done += share; continue; }
    step.textContent = label; await painted(); const t0 = performance.now(); let watch = 0;
    if (name === 'fish') { nextFrame.onStep = null; watch = setInterval(() => { const all = renderer.info.programs; ctx.progress(.5 * all.filter(p => p.isReady()).length / all.length); }, 60); } // programs asked for by earlier modules are still linking
    try { const m = await (await import(path)).create(ctx); if (m) { ctx.modules[name] = m; live.push([name, m]); } ctx.loadMs = { ...ctx.loadMs, [name]: Math.round(performance.now() - t0) }; warmup.rehearse(() => renderFrame(0)); }
    catch (e) { errors.push(name + ': ' + (e.stack || e)); console.error('[module ' + name + ']', e); }
    clearInterval(watch); done += share;
  }
  ctx.progress = () => {}; nextFrame.onStep = null; step.textContent = 'Switching on the lights'; await painted(); const warp = num('warp', 0, 600); if (warp) step_(warp);
  simulate(1 / 60); warmup.rehearse(() => renderFrame(0)); await mapsPainted(f => bar((done + LIGHTS * .3 * f) / total)); await warmup.settle(f => bar((done + LIGHTS * (.3 + .4 * f)) / total));
  for (let i = 0; i < 4; i++) { renderFrame(1 / 60); bar((done + LIGHTS * (.7 + .075 * (i + 1))) / total); await painted(); } // the first draws upload the scene; do that behind the curtain
  bar(1); document.getElementById('boot').classList.add('done'); ctx.emit('ready'); window.__aq.ready = true; governor.pause(400); last = performance.now(); requestAnimationFrame(loop);
  setTimeout(() => { warmup.rehearse(() => pipeline.render(0, true)); warmup.rest(ctx.mainRT); warmup.settle(); }, 1500); // what other tiers, camera places and close-ups need: now, in the background, instead of in mid view
}
function simulate(dt) {
  const f = U.uFlow.value, v = dt * (.5 + .5 * f.w); ctx.time += dt; U.uTime.value = ctx.time; U.uDrift.value.x += v; U.uDrift.value.y += v * f.x; ctx.daylight.update(dt);
  for (const [n, m] of live) if (m.update) try { m.update(dt, ctx.time); } catch (e) { if (errors.length < 20) { errors.push(n + '.update: ' + (e.stack || e)); console.error(e); } }
}
const step_ = s => { for (let k = 0; k < s * 30; k++) simulate(1 / 30); };
function renderFrame(dt) { renderer.info.reset(); renderer.shadowMap.autoUpdate = true; for (const [, m] of live) m.preRender?.(renderer, dt); caustics.render(renderer); pipeline.render(dt); }

let last = 0, ema = 16, lost = false;
function loop(now) {
  requestAnimationFrame(loop); const raw = now - last; last = now; if (lost) return; if (raw > 0) ema += (Math.min(raw, 500) - ema) * Math.min(.5, .05 * Math.max(1, raw / 50)); ctx.frameMs = ema;
  governor.begin(now); const dt = clamp(raw / 1000, 0, .05); if (!ctx.paused) simulate(dt * ctx.timeScale); for (const [, m] of live) m.frame?.(dt); ctx.controls?.update?.(dt); renderFrame(dt); governor.end(now, raw);
}

// The painted maps live only on the graphics card. When the browser takes the context away they are gone, so start over. Once:
// browsers switch the graphics card off after a few losses in a row, and then everything looks rough until they are restarted.
const AGAIN = 600e3;
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); if (lost) return; lost = true; const box = document.getElementById('boot'), again = resume && Date.now() - resume.at < AGAIN;
  const retry = again ? 'The graphics driver stopped again. Restart the browser, then fill the tank once more.' : 'The graphics driver stopped. Reload the page to fill the tank again.';
  box.classList.add('lost'); box.classList.remove('done'); if (again) return fail(retry); document.getElementById('boot-step').textContent = 'The graphics driver stopped. Refilling the tank'; bar(0);
  const wait = () => setTimeout(() => { if (document.hidden) wait(); else fail(retry); }, 9000); wait();
  canvas.addEventListener('webglcontextrestored', () => { try { sessionStorage.setItem('aq.resume', JSON.stringify({ go: 1, at: Date.now(), hour: ctx.daylight.hour, ...ctx.ui?.snapshot?.() })); } catch { return fail(retry); } setTimeout(() => location.reload(), 1500); }, { once: true });
});
window.__aq = { ctx, errors, setTier, step: step_, render: () => renderFrame(1 / 60), ready: false, THREE };
boot().catch(e => { errors.push(String(e.stack || e)); console.error(e); fail('The tank could not be filled. Reload the page to try again.'); });
