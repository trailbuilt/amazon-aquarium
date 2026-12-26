// Runs the page in the real Edge on Windows (Direct3D 11 through ANGLE), started from WSL. Linux Chrome uses OpenGL and accepts
// shaders that Direct3D rejects or compiles very slowly, so check here before publishing.
//   node tools/edge.mjs [--q "hour=13"] [--sec 10] [--plan "2:high,6:ultra"] [--max 60] [--shots "3,8"] [--out DIR]
//                       [--size 2560x1440] [--headed 1] [--args "--flag --flag"] [--eval "js returning something (or a promise)"]
//                       [--cold 1] [--trace 1]
// plan: seconds after ready -> call ctx.setQuality. shots: seconds after ready -> picture of the canvas. Prints one JSON line per event.
// cold: every shader gets a constant of its own that has no effect but cannot be optimised away, so the graphics driver has never seen
// it: a first visit, without touching any cache. trace: waits for the graphics card around the first use of every program and lists
// the slow ones ("linkWait" = still linking when first needed, "first" = cost of the first draw); loading as a whole gets slower.
// Edge gets a temporary profile of its own; only that Edge is stopped and only that profile is removed.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const root = path.resolve(a.root || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), T = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const max = +(a.max || 60), sec = +(a.sec || 10), tag = 'aqtest-' + process.pid, out = a.out || '.'; if (a.shots) fs.mkdirSync(out, { recursive: true }); console.log(JSON.stringify({ TAG: tag }));

const hook = (cold, trace) => { // runs in the page before anything else
  const P = WebGL2RenderingContext.prototype, src = new WeakMap(), of = new WeakMap(), begun = new WeakMap(), seen = new WeakMap(), list = window.__first = [], salt = () => (1e5 + Math.random() * 1e8).toFixed(1);
  const set = P.shaderSource, link = P.linkProgram, use = P.useProgram, attach = P.attachShader; let cur = null;
  P.shaderSource = function (sh, s) {
    src.set(sh, s); if (cold) {
      const frag = this.getShaderParameter(sh, this.SHADER_TYPE) === this.FRAGMENT_SHADER, out = frag ? s.match(/\bout\s+(?:(?:low|medium|high)p\s+)?vec4\s+(\w+)/)?.[1] : 'gl_Position', t = out && s.replace(/\bvoid\s+main\s*\(\s*(void)?\s*\)/, 'void aqMain()');
      if (t && t !== s) s = t + `\nvoid main(){ aqMain(); if (${frag ? 'gl_FragCoord' : 'gl_Position'}.x < -${salt()}) ${out}.x += ${salt()}; }`;
    } return set.call(this, sh, s);
  };
  P.attachShader = function (p, sh) { const o = of.get(p) || {}; o[this.getShaderParameter(sh, this.SHADER_TYPE) === this.FRAGMENT_SHADER ? 'f' : 'v'] = src.get(sh); of.set(p, o); return attach.call(this, p, sh); };
  P.linkProgram = function (p) { begun.set(p, performance.now()); return link.call(this, p); };
  if (!trace) return;
  const px = new Uint8Array(4); let own = null;
  const wait = gl => { // reading a pixel returns only when everything before it has been done
    const rb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), pb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    if (!own) { own = gl.createFramebuffer(); const r = gl.createRenderbuffer(), old = gl.getParameter(gl.RENDERBUFFER_BINDING); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1); gl.bindRenderbuffer(gl.RENDERBUFFER, old); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, own); gl.framebufferRenderbuffer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, own); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rb); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
  };
  P.useProgram = function (p) { cur = p; return use.call(this, p); };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[k]; P[k] = function (...a) {
    const fb = this.getParameter(this.DRAW_FRAMEBUFFER_BINDING), n = fb ? [0, 1, 2, 3].filter(i => this.getFramebufferAttachmentParameter(this.DRAW_FRAMEBUFFER, this.COLOR_ATTACHMENT0 + i, this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)).length : 'screen', to = n + '/' + (fb ? this.getParameter(this.SAMPLES) : 0);
    let s = seen.get(cur); if (!s) seen.set(cur, s = new Set()); if (s.has(to)) return o.apply(this, a);
    const t0 = performance.now(); this.getProgramParameter(cur, this.LINK_STATUS); const t1 = performance.now(); wait(this); const t2 = performance.now(); o.apply(this, a); wait(this); const t3 = performance.now(), q = of.get(cur), fs = q?.f || '', first = !s.size, name = fs.match(/SHADER_(?:NAME|TYPE) (\w+)/)?.[1] || '?'; s.add(to);
    list.push({ at: Math.round(t0), name, size: fs.length + '+' + (q?.v.length || 0), to, linkWait: first ? Math.round(t1 - t0) : 0, queue: Math.round(t2 - t1), first: Math.round(t3 - t2), age: Math.round(t0 - begun.get(cur)), code: /^(ShaderMaterial|\?)$/.test(name) ? fs.replace(/^[\s\S]*#define SHADER_NAME \w+/, '').replace(/\s+/g, ' ').slice(-110) : '' });
  }; }
};
const probe = () => { // runs in the browser, next to the page in a frame of the same origin
  const C = window.CFG, f = document.getElementById('f'), t0 = performance.now(), at = () => +((performance.now() - t0) / 1000).toFixed(2);
  const say = o => fetch('/log', { method: 'POST', body: JSON.stringify({ at: at(), ...o }) }), r1 = v => v == null ? v : +v.toFixed(1), A = () => f.contentWindow.__aq;
  let errs = 0, shown = '', gaps = [], ready = 0, frames = 0, worst = 0, last = 0, hooked = false; const seen = new Map();
  f.addEventListener('load', () => {
    const W = f.contentWindow, er = m => { if (errs++ < 15) say({ ERROR: String(m).slice(0, 900) }); }; W.addEventListener('error', e => er('uncaught ' + (e.error?.stack || e.message)));
    for (const k of ['error', 'warn']) { const o = W.console[k]; W.console[k] = (...x) => { er(k + ': ' + x.map(String).join(' ')); o.apply(W.console, x); }; }
    W.__t0 = W.performance.now(); new W.PerformanceObserver(l => { for (const e of l.getEntries()) if (!ready && e.duration > 100) long.push([+((e.startTime - W.__t0) / 1000).toFixed(1), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); const tick = n => { frames++; if (last) worst = Math.max(worst, n - last); if (last && !ready && n - last > 200) gaps.push([+((n - W.__t0) / 1000).toFixed(1), Math.round(n - last), f.contentDocument.getElementById('boot-step')?.textContent]); last = n; W.requestAnimationFrame(tick); }; W.requestAnimationFrame(tick);
  });
  f.src = '/index.html?' + C.q; const long = [];
  setInterval(() => { const c = A()?.ctx; if (c && !hooked) { hooked = true; c.canvas.addEventListener('webglcontextlost', () => say({ LOST: 'graphics context lost' })); } }, 5);
  setInterval(() => { // loading steps and shaders that take long to link
    const w = A(); if (!w || ready) return; const s = f.contentDocument.getElementById('boot-step')?.textContent, k = s + JSON.stringify(w.ctx.loadMs || {}); if (k !== shown) { shown = k; say({ step: s, load: w.ctx.loadMs }); }
    const now = performance.now(), slow = []; for (const p of w.ctx.renderer.info.programs || []) { let e = seen.get(p); if (!e) seen.set(p, e = { t: now }); if (!e.r && p.isReady()) { e.r = 1; if (now - e.t > 1000) slow.push(`${p.name || p.type || '?'}#${p.id} ${Math.round(now - e.t)}`); } } if (slow.length) say({ slowPrograms: slow });
  }, 200);
  const state = () => {
    const c = A().ctx, g = c.governor, s = g?.stats || {}, gl = c.renderer.getContext(), n = frames, w = worst; frames = 0; worst = 0; if (gl.isContextLost()) return { contextLost: true };
    return { chosen: c.choice, step: (g?.ladder?.[g.level] || []).slice(0, 3).join('/'), px: c.renderer.domElement.width + 'x' + c.renderer.domElement.height, frames: n, worstMs: r1(w), mean: r1(s.mean), busy: r1(s.busy), gpu: r1(s.drawn) };
  };
  const wait = setInterval(async () => {
    const w = A(); if (!w?.ready) { if (at() > C.max) { clearInterval(wait); await say({ FAIL: 'not ready', text: f.contentDocument?.getElementById('boot')?.innerText }); say({ done: 1 }); } return; }
    clearInterval(wait); ready = performance.now(); const gl = w.ctx.renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
    say({ READY: at(), size: innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio, gpuName: d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL), programs: seen.size, load: w.ctx.loadMs, freezes: gaps, scriptBlocks: long, errors: w.errors }); state(); if (C.trace) { const l = f.contentWindow.__first, sum = k => l.reduce((a, e) => a + e[k], 0); say({ firstUses: l.length, linkWait: sum('linkWait'), first: sum('first') }); for (const e of l.splice(0)) if (e.first + e.linkWait > 40) await say({ slow: e }); setInterval(() => { for (const e of l.splice(0)) say({ usedLater: e }); }, 300); }
    if (C.eval) try { say({ eval: await f.contentWindow.eval(C.eval) }); } catch (e) { say({ evalError: String(e.stack || e) }); }
    const plan = C.plan.split(',').filter(Boolean).map(s => s.split(':')), shots = C.shots.split(',').filter(Boolean).map(Number); let k = 0;
    const iv = setInterval(async () => {
      k++; const w = A(); if (!w?.ready) return say({ reloaded: true }); say({ s: k / 2, ...state() });
      for (const [s, q] of plan) if (+s * 2 === k) { say({ SET: q }); w.ctx.setQuality(q); }
      for (const s of shots) if (s * 2 === k) { w.render(); const u = w.ctx.canvas.toDataURL('image/png'); await fetch('/shot?n=' + s, { method: 'POST', body: u }); }
      if (k >= C.sec * 2) { clearInterval(iv); setTimeout(() => say({ done: 1 }), 300); }
    }, 500);
  }, 100);
};

const page = `<!doctype html><body style="margin:0;background:#000"><iframe id=f style="border:0;width:100vw;height:100vh;display:block"></iframe><script>window.CFG=${JSON.stringify({ q: a.q || 'hour=13', max, sec, plan: a.plan || '', shots: a.shots || '', eval: a.eval || '', trace: a.trace === '1' }).replace(/</g, '\\u003c')};(${probe})()</script>`;
const inject = a.cold === '1' || a.trace === '1' ? `<script>(${hook})(${a.cold === '1'}, ${a.trace === '1'})</script>` : '';
let finish; const finished = new Promise(r => finish = r); let bad = 0;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), body = f => { let b = ''; q.on('data', d => b += d).on('end', () => { f(b); r.end(); }); };
  if (u.pathname === '/probe') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
  if (u.pathname === '/log') return body(b => { if (/^\{"at":[\d.]+,"done"/.test(b)) return finish(); if (/"(ERROR|LOST|FAIL|evalError|contextLost)"/.test(b)) bad++; console.log(b); });
  if (u.pathname === '/shot') return body(b => { const p = path.join(out, `edge-${u.searchParams.get('n')}.png`); fs.writeFileSync(p, Buffer.from(b.split(',')[1], 'base64')); console.log('shot ' + p); });
  const p = path.join(root, path.normalize(decodeURIComponent(u.pathname))); if (!p.startsWith(root)) return r.writeHead(403).end();
  fs.readFile(p, (e, b) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': T[path.extname(p).slice(1)] || 'text/plain', 'cache-control': 'no-store' }).end(inject && p === path.join(root, 'index.html') ? b.toString().replace('<head>', () => '<head>' + inject) : b));
}).listen(0, '127.0.0.1', () => {
  const temp = execFileSync('cmd.exe', ['/c', 'echo %TEMP%'], { cwd: '/mnt/c', stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), prof = `${temp}\\${tag}`, [w, h] = (a.size || '2560x1440').split('x');
  const look = a.headed === '1' ? ['--window-position=5200,0', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion'] : ['--headless=new'];
  const edge = spawn('/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [...look, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', `--window-size=${w},${h}`, ...(a.args || '').split(' ').filter(Boolean), `http://localhost:${server.address().port}/probe`], { stdio: 'ignore' });
  const limit = setTimeout(() => { console.log('{"FAIL":"time limit"}'); bad++; finish(); }, (max + sec + 12) * 1000);
  finished.then(() => {
    clearTimeout(limit); try { execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${tag}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 700; Remove-Item -Recurse -Force '${prof}' -ErrorAction SilentlyContinue`], { stdio: 'ignore', timeout: 60000 }); } catch { console.log(JSON.stringify({ LEFTOVER: tag, note: 'Edge may still be running: stop the msedge.exe processes with this name in their command line' })); }
    edge.kill(); server.close(); process.exit(bad ? 1 : 0);
  });
});
