// GPU screenshots. node tools/shot.mjs --out DIR [--page index.html] [--q "only=water,substrate&hour=13"] [--size 1600x900] [--warp 5] [--fps 1]
//   --cams "front;macro=x,y,z,tx,ty,tz[,fov]"   named presets below or explicit; one PNG per camera
//   --eval "js"  runs in the page (window.__aq) before the shots; its return value is printed. Always finishes within ~50 s.
// Exit code 1 when a vertex shader looks up a shadow map: fine here, but on Windows (Direct3D) it kills the browser's graphics process.
// Passing here says little about Windows; run tools/edge.mjs as well.
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const P = { front: '0,5.2,33,0,4.7,0,24', wide: '0,6,44,0,4.6,0,30', left: '-9,4.5,15,-5,4,0,32', right: '9,4.5,15,5,4,0,32', low: '2,1.9,12,-1,3.6,0,40', macro: '1,4,9,0,3.8,0,30', above: '0,17,17,0,5,0,34', up: '-3,1.6,8,1,8,-1,48', side: '24,6,12,0,4.5,0,30' };
const out = a.out || '.'; fs.mkdirSync(out, { recursive: true }); const [w, h] = (a.size || '1600x900').split('x').map(Number);
const dir = os.homedir() + '/.cache/ms-playwright/', exe = dir + 'chromium-1248/chrome-linux64/chrome', gpu = a.soft !== '1';
const b = await chromium.launch({ executablePath: exe, headless: !gpu, timeout: 20000, env: { ...process.env, ...(gpu ? { LD_LIBRARY_PATH: '/usr/lib/wsl/lib', GALLIUM_DRIVER: 'd3d12', MESA_D3D12_DEFAULT_ADAPTER_NAME: 'AMD' } : {}) },
  args: gpu ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--ozone-platform=x11', '--window-position=-6000,-6000', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const kill = setTimeout(() => { console.log('TIMEOUT'); b.close().finally(() => process.exit(2)); }, +(a.timeout || 50) * 1000);
try {
  const p = await b.newPage({ viewport: { width: w, height: h } }); const seen = new Map();
  const say = t => { const k = t.slice(0, 1800); seen.set(k, (seen.get(k) || 0) + 1); };
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL_CLOSE_PATH/.test(m.text())) say(m.type() + ': ' + m.text()); }); p.on('pageerror', e => say('pageerror: ' + (e.stack || e))); p.on('requestfailed', r => say('failed: ' + r.url()));
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, set = P.shaderSource; P.shaderSource = function (sh, src) {
    if (this.getShaderParameter(sh, this.SHADER_TYPE) === this.VERTEX_SHADER) { const s = src.replace(/\/\*[^]*?\*\/|\/\/.*/g, ''); for (const [, n] of s.matchAll(/\bsampler\w*Shadow\s+(\w+)/g)) if (new RegExp('[(,]\\s*' + n + '\\b(\\[[^\\]]*\\])?\\s*,').test(s)) console.error(`DIRECT3D: vertex shader ${s.match(/SHADER_(?:NAME|TYPE) (\w+)/)?.[1] || ''} looks up the shadow map "${n}"; move the lookup to the fragment shader`); }
    return set.call(this, sh, src); }; });
  const t0 = Date.now(); await p.goto(`http://localhost:${a.port || 5179}/${a.page || 'index.html'}?noadapt=1&${a.q || 'ui=0'}`); await p.waitForFunction(() => window.__aq && window.__aq.ready, null, { timeout: 40000 }); console.log('ready', Date.now() - t0, 'ms');
  await p.addStyleTag({ content: '#boot{display:none!important}' }); if (a.warp) await p.evaluate(s => window.__aq.step?.(s), +a.warp);
  if (a.eval) console.log('eval:', JSON.stringify(await p.evaluate(a.eval)));
  if (a.fps) console.log('fps:', JSON.stringify(await p.evaluate(async () => { const n = []; let l = performance.now(); await new Promise(r => { const f = t => { n.push(t - l); l = t; n.length < 150 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); n.splice(0, 20); n.sort((x, y) => x - y); const i = window.__aq.ctx?.renderer.info; return { medianMs: +n[n.length >> 1].toFixed(1), p95Ms: +n[Math.floor(n.length * .95)].toFixed(1), calls: i?.render.calls, tris: i?.render.triangles, loadMs: window.__aq.ctx?.loadMs }; })));
  for (const c of (a.cams || 'front').split(';')) { const [name, def] = c.split('='); const v = (def || P[name] || P.front).split(',').map(Number);
    await p.evaluate(v => { const x = window.__aq.ctx; if (!x?.camera) return; x.cameraLocked = true; if (x.controls) { x.controls.enabled = false; x.controls.target?.set(v[3], v[4], v[5]); } x.camera.position.set(v[0], v[1], v[2]); x.camera.fov = v[6] || 32; x.camera.updateProjectionMatrix(); x.camera.lookAt(v[3], v[4], v[5]); }, v);
    await p.waitForTimeout(350); await p.screenshot({ path: path.join(out, name + '.png') }); console.log('shot', path.join(out, name + '.png')); }
  for (const [k, n] of seen) console.log(n > 1 ? `[x${n}]` : '', k); if ([...seen.keys()].some(k => k.includes('DIRECT3D'))) process.exitCode = 1; const er = await p.evaluate(() => window.__aq.errors || []); if (er.length) console.log('MODULE ERRORS:\n' + [...new Set(er)].slice(0, 6).join('\n'));
} catch (e) { console.log('ERR', e.message.slice(0, 1500)); } finally { clearTimeout(kill); await b.close(); }
