// Decides how much picture the graphics hardware gets to draw. A tier the user picked is never touched: the governor then only
// notices when it runs badly. With "Automatic" it moves along a ladder of settings, from the whole high tier down to a plain
// picture: first fewer pixels while there are plenty of them, then cheaper reflections and shadows, with antialiasing kept to
// the end. It goes by typical frames, not by hitches, and learns what each step really costs on this machine.
import { QUALITY } from '../config.js';

const LEAN = [{},
  { lite: true, shadowEvery: 2, dpr: 1.75 },
  { lite: true, shadowEvery: 3, dpr: 1.75, mirrors: 0, reflect: false },
  { dpr: 1.75, msaa: 2, volSteps: 6, bloom: true },
  { dpr: 1.5 }];
// [tier, lean, fewest megapixels, cost of the scene itself, cost of a megapixel]; cost 1 = one megapixel of the high tier. Middle
// of what a Radeon RX 7900 XTX and an Intel UHD 770 need; judge() corrects it while running.
const LEVELS = [['high', 0, 2.2, 2.8, 1], ['medium', 0, 1.9, 1.7, .93], ['medium', 1, 1.5, 1.4, .88], ['medium', 2, 1.2, 1.1, .8], ['low', 3, .72, .95, .67], ['low', 4, .45, .65, .54]];
const SMOOTH = 17.9, SHRINK = .8, STORE = 'aq.speed';

/** Pixels of the 3D image at full size: dense displays are capped, but never below one pixel per CSS pixel. */
export function fullPixels(q, w = innerWidth, h = innerHeight) {
  const d = Math.min(devicePixelRatio || 1, q.dpr); return Math.min(w * h * d * d, Math.max(q.pixels, w * h));
}

/** What is known about the graphics hardware before anything was drawn. ms: rough time for a cost of 1 (unknown names count as capable). */
export function readMachine(gl) {
  let name = ''; try { const d = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch {}
  let software = /swiftshader|llvmpipe|softpipe|software|basic render|\bwarp\b/i.test(name);
  if (!software && !/nvidia|geforce|quadro|radeon|amd|intel|apple|adreno|mali|powervr/i.test(name)) // no telling name: ask the browser whether it draws this without the graphics card
    try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); software = !c; c?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
  const ms = software ? 1000 : /intel.*\b(u?hd|gma)\b|videocore|mali-[g4]?[3-6]\d\b/i.test(name) ? 25
    : matchMedia('(pointer:coarse)').matches || /intel(?!.*arc.*\b[ab]\d{3})|adreno|mali|powervr|apple (gpu|m\d+$|m\d+,)|radeon(\(tm\))? (graphics|vega \d+ graphics|\d{3}m\b)/i.test(name) ? 9 : 2.2;
  return { name, software, ms };
}

export function createGovernor(renderer, apply) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), port = new MessageChannel(), machine = readMachine(gl);
  let ladder = [], at = 0, auto = false, live = true, speed = machine.ms;
  let skip = 2500, raws = [], sum = 0, main = [], gpu = [], query = null, asked = 0, frame = 0, began = 0, strange = 0;
  let late = 0, good = 0, calm = 0, slow = 0, told = false, move = null, origin = null, climbed = null, bar = null, barFor = 60e3, rest = 0, restFor = 300e3, stored = '';
  if (!machine.software) try { const s = JSON.parse(localStorage.getItem(STORE)); if (s?.name === machine.name && s.ms > .05 && s.ms < 500) speed = s.ms; } catch {} // where it settled last time
  port.port1.onmessage = () => { main.push(performance.now() - began); }; // everything the page did in this frame

  function build() {
    const out = []; let px = Infinity;
    for (const [tier, lean, floor, base, per] of LEVELS) {
      const full = fullPixels({ ...QUALITY[tier], ...LEAN[lean] }) / 1e6; px = Math.min(px, full);
      for (;;) { out.push({ tier, lean, px, share: px / full, cost: base + per * px, limit: tier === 'low' ? 28 : 19.5, goal: tier === 'low' ? 24 : 15.5 }); if (px * SHRINK < floor * .97) break; px *= SHRINK; }
    }
    // a slower but still smooth-looking picture is worth more than dropping antialiasing and haze
    for (const r of out) { r.first = r.cost; if (r.lean === 4) { r.limit = 60; r.goal = 38; } } const keep = out.findLast(r => r.lean === 3); keep.limit = 46; keep.goal = 38;
    return out;
  }
  const pick = ms => { let i = 0; while (i < ladder.length - 1 && ladder[i].cost * ms > ladder[i].goal) i++; return i; };
  const view = r => [r.tier, +r.share.toFixed(2), r.lean];
  // start measuring afresh; frames right after a change say nothing about the next ones
  const clear = () => { raws = []; main = []; gpu = []; sum = 0; };
  function forget(ms = 1000) {
    skip = Math.max(skip, ms); clear(); if (query) { gl.deleteQuery(query); query = null; }
  }
  const use = () => { const r = ladder[at]; late = good = calm = 0; apply(r.tier, r.share, LEAN[r.lean]); forget(900); };
  const settle = () => { late = good = calm = slow = 0; move = origin = climbed = bar = null; barFor = ext ? 60e3 : 300e3; rest = 0; restFor = 300e3; };
  function go(i, now, load) {
    if (i < at) climbed = { from: at, to: i, now };
    else if (climbed && now - climbed.now < 25000) { i = Math.max(at + 1, climbed.from); bar = { to: climbed.to, since: now, until: now + barFor, load }; barFor = Math.min(3.6e6, barFor * 4); climbed = null; } // the last climb did not hold: go back, and leave it for longer each time
    move = { from: at, load }; at = i; use();
  }
  // what the last step really changed corrects the cost of this one, and of its neighbours where they no longer fit
  function learn(load) {
    const r = load / move.load, was = ladder[move.from].cost, c = ladder[at].cost = was * (at > move.from ? Math.min(.97, Math.max(.2, r)) : Math.max(1.03, Math.min(5, r)));
    for (let i = at - 1, c0 = c; i >= 0; i--) c0 = ladder[i].cost = Math.max(ladder[i].cost, c0 * 1.02); for (let i = at + 1, c0 = c; i < ladder.length; i++) c0 = ladder[i].cost = Math.min(ladder[i].cost, c0 * .98);
  }
  function remember(load) {
    if (machine.software || !live) return; const r = ladder[at], up = ladder[at - 1], text = JSON.stringify({ name: machine.name, ms: +Math.max(up ? 1.01 * up.goal / up.first : 0, Math.min(.98 * r.goal / r.first, load ? load / r.first : 1e3)).toPrecision(3) }); // a value that leads to this same step next time
    if (text !== stored) try { localStorage.setItem(STORE, stored = text); } catch {}
  }
  const middle = a => { a.sort((x, y) => x - y); const k = a.length >> 2, s = a.slice(k, a.length - k); return s.reduce((x, y) => x + y, 0) / s.length; }; // mean of the middle half
  function judge(now) {
    const mean = middle(raws), n = raws.length, secs = sum / 1000, even = raws[Math.floor(n * .85)] - raws[Math.floor(n * .15)] < 3, busy = main.length ? middle(main) : 0, drawn = gpu.length ? middle(gpu) : 0, work = Math.max(busy, drawn);
    api.stats = { mean, busy, drawn }; clear();
    const spaced = even && ((drawn && work < .55 * mean) || (Math.abs(mean - 20) < .7 && work < 18)); // a slow display or a power saver spaces the frames out; a plainer picture would not bring them closer
    if (!auto) {
      slow = mean > 40 && !spaced ? slow + secs : 0; if (mean < 32) api.slow = false; if (slow > 6 && !api.slow) { api.slow = true; if (!told) { told = true; api.onSlow?.(1000 / mean); } } return;
    }
    const here = ladder[at], last = ladder.length - 1, bound = drawn && work > .75 * mean, load = drawn && (bound || spaced || mean <= SMOOTH) ? work : mean;
    if (move) { if (drawn ? load === work : mean > SMOOTH) learn(load); move = null; }
    speed = load / here.cost;
    if (mean > here.limit && !spaced && now > rest) {
      good = calm = 0; origin ??= { at, load, cost: here.first }; const less = here.first / origin.cost;
      if (at > origin.at && less < (drawn ? .65 : .45) && load / origin.load > .5 + .5 * less) { rest = now + restFor; restFor *= 3; const back = origin.at; origin = climbed = bar = null; go(back, now, load); return; } // a plainer picture hardly helps: something else holds the page up, so give the picture back
      if (++late < (mean > 45 ? 2 : 3)) return; if (at === last) return remember(0);
      let i = at + 1; while (i < last && ladder[i].cost * speed > ladder[i].goal) i++; go(i, now, load); return;
    }
    late = 0; if (mean > here.limit && !spaced) return; origin = null; good += secs; if ((calm += secs) > 15) { calm = rest = 0; remember(drawn ? work : 0); }
    if (!at || good < 2.5) return; if (bar && (now > bar.until || (drawn && load < .5 * bar.load && now - bar.since > (bar.until - bar.since) / 4))) bar = null;
    const top = bar ? bar.to + 1 : 0, known = drawn || mean > SMOOTH; let i = at;
    if (known) while (i > top && ladder[i - 1].cost * speed < .92 * ladder[i - 1].goal) i--;
    if (i === at && at > top && mean <= SMOOTH && (known ? good > 25 && work < .55 * mean && ladder[at - 1].cost * speed < 1.3 * ladder[at - 1].goal : good > 4 && busy < 12)) i--; // cannot tell (no timer, or a graphics chip that slows its clock when it has little to do): try one step
    if (i < at) go(i, now, load);
  }
  const api = {
    stats: null, machine, slow: false, onSlow: null, get auto() { return auto; }, get level() { return at; }, get ladder() { return ladder.map(view); }, get now() { return ladder[at]; },
    /** 'auto' or a tier. Returns what to draw with: [tier, share of the pixels, changes to the tier] */
    choose(name, adapt = true) {
      auto = name === 'auto'; live = adapt; told = false; api.slow = false; settle(); ladder = auto ? build() : [{ tier: name, share: 1, lean: 0 }]; at = auto && adapt ? pick(speed) : 0; forget(2500); return [ladder[at].tier, ladder[at].share, LEAN[ladder[at].lean]];
    },
    /** the window changed its size: the same machine can now draw more or less */
    refit() {
      forget(); if (!auto) return false; const old = ladder, was = ladder[at], near = (list, r) => list.reduce((b, o, i) => o.tier === r.tier && o.lean === r.lean && (b < 0 || Math.abs(o.px - r.px) < Math.abs(list[b].px - r.px)) ? i : b, -1);
      ladder = build(); for (const r of ladder) { const o = old[near(old, r)]; r.cost *= o.cost / o.first; } const grown = ladder[0].px / old[0].px, here = near(ladder, was);
      if (!live || (grown > .75 && grown < 1.33)) at = here; else { settle(); at = pick(speed); } use(); return true;
    },
    pause: forget, to: i => { settle(); at = Math.max(0, Math.min(ladder.length - 1, i)); use(); }, // jump to a step of the ladder, for measuring
    begin(now) { began = now; if (ext && !query && !(frame++ & 3)) { query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); asked = 1; } },
    end(now, raw) {
      if (asked) { gl.endQuery(ext.TIME_ELAPSED_EXT); asked = 0; }
      else if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(query); query = null; }
      port.port2.postMessage(0); if (!live) return; if (skip > 0) { skip -= Math.min(raw, 250); clear(); return; }
      if (raw > 150 && raw > 4 * (api.stats?.mean || SMOOTH) && ++strange < 4) return; strange = 0; // one long frame is a hitch, several in a row are the truth
      raws.push(raw); sum += raw; if ((sum > 1000 && raws.length > 5) || (sum > 4000 && raws.length > 2)) judge(now);
    },
  };
  document.addEventListener('visibilitychange', () => forget(1500)); return api;
}
