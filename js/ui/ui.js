// The interface: a quiet label rail along the cabinet, one side panel at a time, and labels for followed fish.
import * as THREE from 'three';
import { TANK, LITRES } from '../config.js';
import { U } from '../core/optics.js';
import { SPECIES, byId } from '../fish/species.js';
import { clamp, damp, lerp } from '../core/util.js';
import { createCamera, VIEWS } from './camera.js';
import { createSound } from './sound.js';
import { RESIDENTS } from './residents.js';

const HIDE_AFTER = 7, STORE = 'aq.ui';
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'class') n.className = v; else if (k in n && !k.includes('-') && k !== 'role') n[k] = v; else n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter(k => k != null)); return n; };
const svg = (tag, props) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); return n; };
const clockText = h => { let m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; const H = Math.floor(m / 60); return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const partOfDay = h => h < 5.6 || h >= 20.6 ? 'Moonlight' : h < 8 ? 'Sunrise' : h < 17.4 ? 'Daylight' : 'Sunset';
const acidity = tint => (tint < .38 ? lerp(6.6, 5.8, tint / .38) : lerp(5.8, 4.5, (tint - .38) / .62)).toFixed(1); // clear, tea and blackwater ranges from docs/habitat.md
const within = (v, lo, hi, other) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : other;

export async function create(ctx) {
  const root = document.getElementById('ui'), day = ctx.daylight, sound = createSound(ctx), startHour = day.hour, startTannin = day.tannin;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch {}
  const st = { tannin: within(saved.tannin, 0, 1, null), flow: within(saved.flow, 0, 2, 1), drift: saved.drift !== false, clock: 'hold', speed: 'normal', food: 'flakes', feeding: false, hidden: false, open: null };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ tannin: st.tannin, flow: st.flow, drift: st.drift })); } catch {} };
  if (st.tannin != null && !ctx.params.has('tannin')) day.tannin = st.tannin;
  for (const l of document.querySelectorAll('link[media=print]')) l.media = 'all';

  const fishes = () => { const f = ctx.fish; return (f && (f.all || f.list || f.fish || (Array.isArray(f) ? f : null))) || []; };
  const idOf = f => f.sp?.id || f.sp;

  // ---- light curve over 24 h, sampled from the daylight model itself
  const curve = []; { const h = day.hour; for (let i = 0; i <= 96; i++) { day.hour = i / 4; day.apply(); curve.push({ i: Math.pow(clamp((day.sunIntensity - 1.05) / 3.35), .6), c: `rgb(${[day.sunColor.r, day.sunColor.g, day.sunColor.b].map(x => Math.round(255 * Math.pow(clamp(x * .93 + .04), .6))).join()})` }); } day.hour = h; day.apply(); }
  const strips = [];
  function dayStrip(id) {
    const cv = el('canvas', { 'aria-hidden': 'true' }), input = el('input', { type: 'range', min: 0, max: 24, step: .25, id, 'aria-label': 'Time of day', oninput: () => { setClock('hold'); setHour(+input.value); } }), box = el('div', { class: 'day' }, cv, input);
    const draw = () => { const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      const pad = 8, W = w - 2 * pad, base = h - 11, top = 5, X = i => pad + i / 96 * W, Y = i => base - (base - top) * (.12 + .88 * curve[i].i); const gr = g.createLinearGradient(pad, 0, pad + W, 0); curve.forEach((c, i) => gr.addColorStop(i / 96, c.c)); const now = clamp(day.hour / 24) * 96;
      const path = () => { g.beginPath(); g.moveTo(X(0), base); for (let i = 0; i <= 96; i++) g.lineTo(X(i), Y(i)); g.lineTo(X(96), base); g.closePath(); };
      g.fillStyle = gr; g.globalAlpha = .26; path(); g.fill(); g.save(); g.beginPath(); g.rect(0, 0, X(now), h); g.clip(); g.globalAlpha = .62; path(); g.fill(); g.restore(); g.globalAlpha = 1;
      g.fillStyle = 'rgba(238,226,204,.45)'; for (let i = 0; i <= 24; i += 6) g.fillRect(X(i * 4) - .5, base + 3, 1, 4); const y = Y(Math.round(now)); g.fillStyle = '#f4ead6'; g.fillRect(X(now) - .75, y, 1.5, base - y + 7); g.beginPath(); g.arc(X(now), y, 4.5, 0, 7); g.fill(); };
    const s = { box, input, draw }; strips.push(s); return s;
  }
  let shown = -1;
  function syncHour(force) { if (!force && Math.abs(day.hour - shown) < .01) return; shown = day.hour; const t = clockText(day.hour); for (const s of strips) { if (document.activeElement !== s.input || st.clock !== 'hold') s.input.value = day.hour; s.input.setAttribute('aria-valuetext', t + ', ' + partOfDay(day.hour).toLowerCase()); s.draw(); } for (const n of root.querySelectorAll('[data-time]')) n.textContent = t; for (const n of root.querySelectorAll('[data-part]')) n.textContent = partOfDay(day.hour); }
  function setHour(h) { day.hour = h >= 24 ? 23.999 : h; if (ctx.paused) day.apply(); syncHour(true); }
  function setClock(m) { st.clock = m; day.clockRate = m === 'cycle' ? 24 / 720 : 0; const r = root.querySelector(`input[name=clock][value=${m}]`); if (r) r.checked = true; if (m === 'live') liveNow(); }
  const liveNow = () => { const d = new Date(); setHour(d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600); };

  // ---- small form parts
  const radios = (name, label, options, value, on) => el('fieldset', { class: 'choice ' + name }, el('legend', {}, label), el('div', { class: 'opts' }, options.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name, value: v, checked: v === value, onchange: () => on(v) }), el('span', {}, t)))));
  const slider = (id, label, ends, value, on, cls = '', aside = null) => { const out = i => { i.style.setProperty('--at', (i.value * 100) + '%'); }; const i = el('input', { type: 'range', id, min: 0, max: 1, step: .01, value, class: cls, oninput: () => { out(i); on(+i.value); } }); i.value = value; out(i); return el('div', { class: 'slider' }, el('div', { class: 'now' }, el('label', { htmlFor: id }, label), aside), i, el('div', { class: 'ends', 'aria-hidden': 'true' }, ends.map(e => el('span', {}, e)))); };
  const toggle = (label, get, set, cls = '') => { const b = el('button', { type: 'button', class: 'switch ' + cls, role: 'switch', 'aria-checked': String(get()), onclick: () => { set(!get()); sync(); } }, el('span', {}, label), el('i', { 'aria-hidden': 'true' })); const sync = () => b.setAttribute('aria-checked', String(!!get())); b.sync = sync; return b; };

  // ---- actions
  function setTannin(t) { day.tannin = t; st.tannin = t; if (ctx.paused) day.apply(); save(); showAcidity(); }
  function showAcidity() { const t = 'pH ' + acidity(day.tannin); for (const n of root.querySelectorAll('[data-ph]')) n.textContent = t; root.querySelector('#tint').setAttribute('aria-valuetext', `${day.tannin < .2 ? 'Clear' : day.tannin < .7 ? 'Tea' : 'Blackwater'}, ${t}`); }
  const flow0 = U.uFlow.value.clone(); let flowing = null; // the water takes a second or so to answer the slider
  function setFlow(f) { st.flow = f; ctx.flow = f; ctx.emit('flow', f); save(); }
  function runWater(dt) { if (flowing === st.flow) return; flowing = flowing == null || Math.abs(st.flow - flowing) < .002 ? st.flow : damp(flowing, st.flow, 2.6, dt); U.uFlow.value.set(flow0.x * flowing, flow0.y * flowing, flow0.z * (.25 + .75 * flowing), flow0.w * flowing); }
  function setSpeed(s) { st.speed = s; ctx.paused = s === 'paused'; ctx.timeScale = s === 'slow' ? .25 : 1; const r = root.querySelector(`input[name=speed][value=${s}]`); if (r) r.checked = true; }
  const v3 = new THREE.Vector3(), plane = new THREE.Plane();
  // where food dropped at this screen ray enters the water
  function surfacePoint(ray) { const up = plane.set(v3.set(0, 1, 0), -TANK.waterY), a = ray.intersectPlane(up, new THREE.Vector3()); if (a && Math.abs(a.x) < TANK.maxX && Math.abs(a.z) < TANK.maxZ && ray.direction.y < -.12) return a; const b = ray.intersectPlane(plane.set(v3.set(0, 0, 1), -.8), new THREE.Vector3()); if (!b || b.y < -.6 || b.y > 11 || Math.abs(b.x) > TANK.maxX + .5) return null; return b.setY(TANK.waterY).setX(clamp(b.x, -TANK.maxX + .8, TANK.maxX - .8)); }
  function feed(p) { const at = p || new THREE.Vector3(0, TANK.waterY, .8); if (ctx.life?.feed?.(at, st.food) === 0) { hint('They have plenty for now'); return false; } ctx.water?.drop?.(at.x, at.z, .35, .05); sound.splash(); return true; }
  function setFeeding(on) { st.feeding = on; root.classList.toggle('feeding', on); ctx.canvas.classList.toggle('feeding', on); }

  function pick(ray) { // nearest fish to the pointer ray, generous for small ones
    let best = null, bd = 1e9; const px = 2 * Math.tan(ctx.camera.fov * Math.PI / 360) / innerHeight; for (const f of fishes()) { v3.copy(f.pos).sub(ray.origin); const t = v3.dot(ray.direction); if (t < .2) continue; const off = Math.sqrt(Math.max(0, v3.lengthSq() - t * t)), r = (f.sp?.length || .5) * (f.size || 1) * .5 + px * t * 9; if (off < r) { const s = t + off / r * 2.5; if (s < bd && rig.visible(f.pos)) { bd = s; best = f; } } } return best; }
  function ripple(x, y, kind) { const r = el('div', { class: 'ripple ' + kind, 'aria-hidden': 'true' }); r.style.left = x + 'px'; r.style.top = y + 'px'; root.append(r); setTimeout(() => r.remove(), 1500); }

  // ---- layout
  const say = el('p', { class: 'hint', role: 'status', 'aria-live': 'polite' }); let sayT = 0; const hint = (t, s = 3.2) => { say.textContent = t; say.classList.add('on'); sayT = s; };
  const strip = dayStrip('day-rail'), strip2 = dayStrip('day-panel');
  const TIER = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' }, gov = ctx.governor; let qualityT = 0;
  function setQuality(q) { hint('Changing picture quality', 2); slowNote.hidden = true; clearTimeout(qualityT); qualityT = setTimeout(() => ctx.setQuality(q), 280); }
  const slowText = el('p'), slowNote = el('div', { class: 'advice', hidden: true }, slowText, el('button', { type: 'button', class: 'main', onclick: () => { const r = root.querySelector('input[name=quality][value=auto]'); r.checked = true; r.focus({ preventScroll: true }); setQuality('auto'); } }, 'Use Automatic'));
  gov.onSlow = fps => { if (!gov.machine.software) hint(`${TIER[ctx.choice]} quality runs slowly here. Settings has an Automatic choice.`, 6); };
  // drawn by the processor instead of the graphics card: nothing in here can make that look good, so say what does
  const SOFT = ['The browser is not using your graphics card, so the tank looks rough and moves slowly.', 'Turn on graphics acceleration in the browser settings, under System, then restart the browser. If it is already on, a restart is enough.'], softNote = el('div', { class: 'advice', hidden: !gov.machine.software }, SOFT.map(t => el('p', {}, t)));
  let told = false; try { if (gov.machine.software) told = localStorage.getItem('aq.told') === '1'; else localStorage.removeItem('aq.told'); } catch {}
  const notice = el('aside', { class: 'notice', hidden: !gov.machine.software || told, 'aria-label': 'About the picture' }, SOFT.map(t => el('p', {}, t)), el('button', { type: 'button', class: 'main', onclick: () => { notice.hidden = true; try { localStorage.setItem('aq.told', '1'); } catch {} } }, 'Close'));
  const panels = {
    feed: ['Feed', [el('p', {}, 'Click the water to drop food where you want it, or use the button.'), radios('food', 'Food', [['flakes', 'Flakes'], ['wafers', 'Wafers']], st.food, v => { st.food = v; foodNote.textContent = NOTE[v]; }), el('p', { class: 'note', id: 'food-note' }, 'Flakes drift down from the surface.'), el('button', { type: 'button', class: 'main', onclick: () => { if (feed()) hint(st.food === 'flakes' ? 'Flakes at the centre' : 'Wafers at the centre'); } }, 'Drop food in the centre')]],
    views: ['Views', [el('div', { class: 'list' }, VIEWS.map((V, i) => el('button', { type: 'button', 'data-view': V.id, onclick: () => { rig.go(V.id); } }, el('span', {}, V.name), el('kbd', {}, String(i + 1))))), toggle('Drift slowly when idle', () => st.drift, v => { st.drift = v; rig.setDrift(v); save(); })]],
    light: ['Light and water', [el('div', { class: 'now' }, el('span', { 'data-time': '' }), el('span', { 'data-part': '' })), strip2.box, el('div', { class: 'ends hours', 'aria-hidden': 'true' }, ['12 am', '6 am', 'Noon', '6 pm', '12 am'].map(t => el('span', {}, t))), radios('clock', 'Clock', [['hold', 'Hold this hour'], ['live', 'Follow the real time'], ['cycle', 'A day in 12 minutes']], st.clock, setClock), slider('tint', 'Water tint', ['Clear', 'Tea', 'Blackwater'], day.tannin, setTannin, 'tint', el('span', { 'data-ph': '' })), slider('flow', 'Flow', ['Still', 'Gentle', 'Strong'], st.flow / 2, v => setFlow(v * 2))]],
    residents: ['Residents', [el('p', {}, 'Species of the Rio Negro and the central Amazon. Choose one to follow it.'), el('ul', { class: 'species' }, SPECIES.map(card))]],
    settings: ['Settings', [toggle('Sound', () => sound.on, v => sound.toggle(v), 'snd'), radios('speed', 'Motion', [['normal', 'Normal'], ['slow', 'Slow'], ['paused', 'Paused']], st.speed, setSpeed), radios('quality', 'Picture quality', [['auto', 'Automatic'], ...Object.entries(TIER)], ctx.choice, setQuality), el('p', { class: 'note', id: 'fps' }), slowNote, softNote, el('div', { class: 'list' }, el('button', { type: 'button', onclick: () => setHidden(true) }, el('span', {}, 'Hide the interface'), el('kbd', {}, 'H')), el('button', { type: 'button', id: 'fs', onclick: fullscreen }, el('span', {}, 'Full screen'), el('kbd', {}, 'F')), el('button', { type: 'button', onclick: reset }, el('span', {}, 'Reset the tank'))), el('p', { class: 'note keys' }, 'Arrow keys look around, + and − zoom, 1 to 5 change the view, Space pauses, M turns sound on.')]],
  };
  const NOTE = { flakes: 'Flakes drift down from the surface.', wafers: 'Wafers sink, for the corys and plecos.' };
  function card(sp) {
    const r = RESIDENTS[sp.id], g = svg('svg', { class: 'gauge', viewBox: '0 0 10 40', 'aria-hidden': 'true' }), a = 38 - sp.zone[1] * 36, b = 38 - Math.max(sp.zone[0], 0) * 36; g.append(svg('rect', { x: 4.5, y: 1, width: 1, height: 38, class: 'col' }), svg('rect', { x: 2.5, y: a, width: 5, height: Math.max(4, b - a), rx: 1, class: 'zone' }));
    return el('li', { 'data-id': sp.id }, el('button', { type: 'button', 'aria-expanded': 'false', onclick: () => followSpecies(sp.id) }, g, el('span', { class: 'names' }, el('b', {}, sp.common), el('i', { lang: 'la' }, sp.latin)), el('span', { class: 'count' }, String(sp.count))), el('div', { class: 'more' }, el('p', {}, r.where + '. ' + (r.size.startsWith('Males') ? r.size : 'Adults reach about ' + r.size) + '.'), el('p', {}, r.fact)));
  }
  const nav = [['feed', 'Feed'], ['views', 'Views'], ['light', 'Light'], ['residents', 'Residents'], ['settings', 'Settings']].map(([id, t]) => el('button', { type: 'button', class: 'nav', 'data-panel': id, 'aria-expanded': 'false', 'aria-controls': 'panel', onclick: () => openPanel(st.open === id ? null : id) }, t));
  const sndRail = el('button', { type: 'button', class: 'nav snd-rail', 'aria-pressed': 'false', onclick: () => setSound() }, 'Sound');
  const rail = el('div', { class: 'rail', role: 'group', 'aria-label': 'Aquarium controls' }, el('div', { class: 'title' }, el('h1', {}, 'Flooded forest'), el('p', {}, `Rio Negro and central Amazon`), el('p', { class: 'facts' }, `${LITRES.toLocaleString('en')} litres, 27 °C, `, el('span', { 'data-ph': '' }))), el('div', { class: 'when' }, el('div', { class: 'now' }, el('span', { 'data-time': '' }), el('span', { 'data-part': '' })), strip.box), el('nav', { 'aria-label': 'Panels' }, nav, sndRail));
  const pTitle = el('h2', { id: 'panel-title', tabIndex: -1 }), pBody = el('div', { class: 'body' }), panel = el('section', { id: 'panel', class: 'panel', role: 'dialog', 'aria-labelledby': 'panel-title', hidden: true }, el('header', {}, pTitle, el('button', { type: 'button', class: 'close', 'aria-label': 'Close panel', onclick: () => openPanel(null, true) }, 'Close')), pBody);
  const bodies = Object.fromEntries(Object.entries(panels).map(([k, [, kids]]) => { const d = el('div', { hidden: true, class: 'pane ' + k }, kids); pBody.append(d); return [k, d]; })), foodNote = pBody.querySelector('#food-note'), fps = pBody.querySelector('#fps');
  const lead = svg('svg', { class: 'leader', 'aria-hidden': 'true' }), line = svg('path', { d: '' }), ring = svg('circle', { r: 3 }); lead.append(line, ring);
  const tagName = el('b'), tagLatin = el('i', { lang: 'la' }), tagSize = el('span'), tag = el('aside', { class: 'tag', hidden: true, 'aria-label': 'Fish being followed' }, tagName, tagLatin, tagSize, el('button', { type: 'button', onclick: () => { rig.follow(null); } }, 'Stop following'));
  root.append(lead, tag, el('div', { class: 'scrim', 'aria-hidden': 'true' }), panel, notice, say, rail);
  if (!document.documentElement.requestFullscreen) root.querySelector('#fs').hidden = true;

  // ---- camera
  const rig = createCamera(ctx, { onClick: clicked, onView: id => { root.classList.toggle('wide', id === 'full'); for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === id)); } });
  ctx.controls = rig; ctx.ui = { rig, sound, openPanel, setHidden, state: st }; rig.setDrift(st.drift);
  for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === 'full'));
  let quiet = 0, swallow = false;
  function clicked(x, y, ray, type) {
    if (swallow) { swallow = false; return; }
    if (st.open && innerWidth < 760 && !st.feeding) { openPanel(null); return; }
    if (st.feeding) { const p = surfacePoint(ray); if (p) { if (feed(p)) ripple(x, y, 'food'); } else hint('Click inside the tank to feed'); return; }
    const f = pick(ray); if (f) { rig.follow(f); return; }
    if (rig.mode === 'dive') return;
    const g = ray.intersectPlane(plane.set(v3.set(0, 0, 1), -(TANK.maxZ + TANK.glass)), new THREE.Vector3()); if (g && Math.abs(g.x) < TANK.maxX && g.y > 0 && g.y < TANK.H) { ctx.life?.tap?.(g); sound.knock(); ripple(x, y, 'glass'); }
  }
  function followSpecies(id) { const all = fishes().filter(f => idOf(f) === id); for (const li of root.querySelectorAll('.species li')) { const on = li.dataset.id === id; li.classList.toggle('on', on); li.firstChild.setAttribute('aria-expanded', String(on)); if (on) setTimeout(() => li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 370); } if (!all.length) return hint('Not in the tank yet'); const cam = ctx.camera; let best = null, bs = 1e9; for (const f of all) { v3.copy(f.pos).project(cam); const s = Math.hypot(v3.x, v3.y) * .6 + (v3.z > 1 ? 9 : 0) - f.pos.z * .2 + (f === rig.following ? 5 : 0) + 3 * (1 - rig.promise(f)); if (s < bs) { bs = s; best = f; } } rig.follow(best); listed = id; switchT = 2; }
  let listed = null, switchT = 0; const unseen = new Map(); // a species chosen from the list: when its fish stays out of sight, show another one
  function keepInSight(dt) { if (!rig.following) { listed = null; return; } if ((switchT -= dt) > 0 || rig.hidden < (rig.met ? 2.6 : 1) || !listed || listed !== idOf(rig.following)) return; switchT = 3; const met = rig.met, now = performance.now(); unseen.set(rig.following, now); let best = null, bs = .5; for (const f of fishes()) if (idOf(f) === listed && now - (unseen.get(f) ?? -1e9) > 25000) { const s = rig.promise(f) - f.pos.distanceTo(rig.following.pos) * .01; if (s > bs) { bs = s; best = f; } } if (best) { rig.follow(best); if (met) hint('It went out of sight, here is another one'); } }
  ctx.on('follow', f => {
    tag.hidden = !f; lead.classList.toggle('on', !!f); if (!f) { for (const li of root.querySelectorAll('.species li')) { li.classList.remove('on'); li.firstChild.setAttribute('aria-expanded', 'false'); } return; } const sp = typeof f.sp === 'string' ? byId[f.sp] : f.sp; tagName.textContent = sp.common; tagLatin.textContent = sp.latin; tagSize.textContent = `${(sp.length * (f.size || 1) * 10).toFixed(1)} cm without the tail${sp.id === 'apistogramma' && f.sex ? f.sex === 'm' ? ', male' : ', female' : ''}`; });

  // ---- panel, hiding, keys

  function openPanel(id, back) {
    if (id === st.open) return; if (id && st.hidden) { st.hidden = false; wake(); } const was = st.open; st.open = id; setFeeding(id === 'feed'); for (const b of nav) b.setAttribute('aria-expanded', String(b.dataset.panel === id)); panel.hidden = !id; root.classList.toggle('open', !!id); rig.shift(id && innerWidth >= 760 ? .09 : 0, id && innerWidth < 760 ? .2 : 0);
    if (!id) { if (back) nav.find(b => b.dataset.panel === was)?.focus(); return; } pTitle.textContent = panels[id][0]; for (const [k, b] of Object.entries(bodies)) b.hidden = k !== id; pBody.scrollTop = 0; for (const s of root.querySelectorAll('.switch')) s.sync(); syncHour(true); if (root.dataset.keys) pTitle.focus({ preventScroll: true });
  }
  function setSound(v) { const on = sound.toggle(v); sndRail.setAttribute('aria-pressed', String(on)); for (const s of root.querySelectorAll('.switch')) s.sync(); return on; }
  root.querySelector('.snd').addEventListener('click', () => sndRail.setAttribute('aria-pressed', String(sound.on)));
  function setHidden(h) { st.hidden = h; if (h) { openPanel(null); hint(matchMedia('(hover:none)').matches ? 'Tap the tank to bring the controls back' : 'Press H to bring the controls back', 3); } wake(); }
  function fullscreen() { try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p?.catch?.(() => hint('Full screen is not available here')); } catch { hint('Full screen is not available here'); } }
  document.addEventListener('fullscreenchange', () => { root.querySelector('#fs span').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
  function reset() { setClock('hold'); setHour(startHour); day.tannin = startTannin; day.apply(); st.tannin = null; showAcidity(); const T = root.querySelector('#tint'), F = root.querySelector('#flow'); T.value = startTannin; F.value = .5; for (const i of [T, F]) i.style.setProperty('--at', i.value * 100 + '%'); setFlow(1); setSpeed('normal'); st.drift = true; rig.setDrift(true); save(); for (const s of root.querySelectorAll('.switch')) s.sync(); rig.go('full'); hint('Tank reset'); }
  function counts() { const all = fishes(); if (!all.length) return; const n = {}; for (const f of all) n[idOf(f)] = (n[idOf(f)] || 0) + 1; for (const li of root.querySelectorAll('.species li')) li.querySelector('.count').textContent = n[li.dataset.id] ?? 0; }
  const wake = () => { quiet = 0; root.classList.toggle('away', st.hidden); for (const n of [rail, panel, tag, notice]) n.inert = st.hidden; ctx.canvas.classList.remove('asleep'); };
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') wake(); }, { passive: true });
  let byKeys = false, focusByKeys = false; // was the last input, and the one that set the focus, a key press?
  addEventListener('focusin', () => { focusByKeys = byKeys; });
  addEventListener('pointerdown', e => { byKeys = false; delete root.dataset.keys; if (e.pointerType === 'touch' && e.target === ctx.canvas) swallow = root.classList.contains('away'); if (st.hidden && e.pointerType === 'touch') st.hidden = false; wake(); }, { capture: true, passive: true });
  addEventListener('keydown', e => {
    byKeys = true; root.dataset.keys = '1'; if (e.key !== 'h' && e.key !== 'H') wake(); if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'escape') { if (st.open) openPanel(null, true); else if (rig.following) rig.follow(null); else if (st.hidden) setHidden(false); return; }
    if (k >= '1' && k <= '5' && k.length === 1) { if (!st.open) document.activeElement?.blur?.(); rig.go(VIEWS[+k - 1].id); } else if (k === 'h') setHidden(!st.hidden); else if (k === 'f') fullscreen(); else if (k === 'm') setSound(); else if (k === 'r') openPanel(st.open === 'residents' ? null : 'residents'); else if (k === 'l') openPanel(st.open === 'light' ? null : 'light');
    else if (k === ' ') { // Space belongs to a control only when the keyboard brought the focus there and the control has a use for it
      const on = e.target.closest?.('button,input'); if (on && focusByKeys && (on.tagName === 'BUTTON' || on.type === 'radio' && !on.checked)) return; e.preventDefault(); if (e.repeat) return; if (on && !focusByKeys) on.blur(); setSpeed(ctx.paused ? 'normal' : 'paused'); hint(ctx.paused ? 'Paused' : 'Running', 1.4);
    }
  });
  const ro = new ResizeObserver(() => strips.forEach(s => s.draw())); strips.forEach(s => ro.observe(s.box));
  setFlow(st.flow); runWater(0); showAcidity(); setSpeed('normal'); syncHour(true); root.classList.add('ready');
  if (ctx.resume) { if (['live', 'cycle'].includes(ctx.resume.clock)) setClock(ctx.resume.clock); if (VIEWS.some(V => V.id === ctx.resume.view)) rig.go(ctx.resume.view, true); }
  ctx.ui.snapshot = () => ({ clock: st.clock, view: rig.view });
  ctx.on('ready', () => { counts(); quiet = -3; });

  // ---- per frame
  let fpsT = 0, liveT = 0; const q = new THREE.Vector3();
  function leader() {
    const f = rig.following; if (!f) return; q.copy(f.pos).project(ctx.camera); const W = innerWidth, H = innerHeight, x = (q.x * .5 + .5) * W, y = (.5 - q.y * .5) * H, b = tag.getBoundingClientRect(), left = x < b.left + b.width / 2, ax = left ? b.left : b.right, ay = b.top + 15, ex = left ? ax - 18 : ax + 18, k = 12 / (Math.hypot(x - ex, y - ay) + .01), on = q.z < 1; lead.style.opacity = on ? '' : 0;
    if (W < 760) { const by = b.bottom + 2, bx = clamp(x, b.left + 12, b.right - 12), kk = 12 / (Math.hypot(x - bx, y - by) + .01); line.setAttribute('d', `M${bx} ${by}L${x + (bx - x) * kk} ${y + (by - y) * kk}`); } else line.setAttribute('d', `M${ax} ${ay}L${ex} ${ay}L${x + (ex - x) * k} ${y + (ay - y) * k}`); ring.setAttribute('cx', x); ring.setAttribute('cy', y);
  }
  function picture() {
    const f = Math.round(1000 / Math.max(1, ctx.frameMs || 16.7)), r = gov.now; let t = `Running at ${f} ${f === 1 ? 'frame' : 'frames'} a second.`;
    if (ctx.choice === 'auto') t += ` Automatic uses ${r.tier} detail${r.share < .97 ? `, drawn at ${Math.round(Math.sqrt(r.share) * 100)}% size` : ''}.`; if (fps.textContent !== t) fps.textContent = t;
    const slow = gov.slow && !gov.machine.software && ctx.choice !== 'auto'; if (slow && slowNote.hidden) slowText.textContent = `${TIER[ctx.choice]} is too much for this computer. It stays as you chose it, but moves slowly.`; slowNote.hidden = !slow;
  }
  return {
    preRender: rig.preRender,
    setQuality() { // a lower tier keeps fewer fish: if the followed one left, stay with its nearest relative
      counts(); const f = rig.following, all = fishes(); if (!f || all.includes(f)) return; let best = null, bd = 1e9; for (const o of all) if (idOf(o) === idOf(f)) { const d = o.pos.distanceTo(f.pos); if (d < bd) { bd = d; best = o; } } rig.follow(best);
    },
    frame(dt) {
      runWater(dt); sound.frame(dt, rig.mode === 'dive'); keepInSight(dt); leader(); syncHour();
      if (st.clock === 'live' && (liveT += dt) > 5) { liveT = 0; liveNow(); }
      if ((fpsT += dt) > .5) { fpsT = 0; if (st.open === 'settings') picture(); }
      if (sayT > 0 && (sayT -= dt) <= 0) say.classList.remove('on');
      quiet += dt; const focus = root.dataset.keys && root.contains(document.activeElement); if (quiet > (focus ? 25 : HIDE_AFTER) && !st.open) { root.classList.add('away'); ctx.canvas.classList.add('asleep'); }
    },
  };
}
