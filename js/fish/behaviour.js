// Fish motion. No three.js in here: plain typed arrays in, positions and body state out, so tools/behaviour-check.mjs can run it.
// Each fish decides ("thinks") about ten times a second and swims every step. Swimming is heading-led: thrust and glide along
// the nose, limited turning, small pectoral corrections (slip) for station keeping. World: dm, y up, heading 0 = +x.
import { clamp, lerp, smooth } from '../core/util.js';
import { TANK } from '../config.js';
import { SPECIES } from './species.js';

// half width, half body height, half height with fins, COM height above the belly: all in standard lengths, read off the meshes
export const BODY = {
  cardinal: [.07, .14, .2, .15], rummynose: [.066, .13, .2, .14], hatchetfish: [.066, .23, .24, .35], pencilfish: [.068, .1, .16, .1], corydoras: [.135, .17, .26, .165],
  angelfish: [.08, .42, .95, .455], discus: [.09, .43, .56, .385], apistogramma: [.085, .155, .25, .14], ancistrus: [.165, .12, .2, .125], festivum: [.09, .25, .33, .25],
};
export const MODE = { school: 0, surface: 1, hover: 2, cruise: 3, bottom: 4, territory: 5, graze: 6 };
export const EV = { PUFF: 1, GULP: 2, RING: 3, BITE: 4 };
const NERVE = { cardinal: 1, rummynose: 1, hatchetfish: 1.1, pencilfish: .9, corydoras: .8, angelfish: .6, discus: .75, apistogramma: .8, ancistrus: .45, festivum: .7 };
const PI = Math.PI, TAU = PI * 2, wrap = a => a - TAU * Math.round(a / TAU), ease = (k, dt) => 1 - Math.exp(-k * dt);
const F = n => new Float32Array(n), CELL = 1.2, HX = 21, HY = 8, HZ = 8, HN = HX * HY * HZ;

export function createBehaviour({ caps, counts, rng: R, nav, perches = [], caves = [], roof = (x, z) => nav.softAt(x, TANK.waterY - .35, z), day = () => 1, flow = { x: 1, z: 0, k: 1 } }) {
  const sps = SPECIES.map((sp, k) => ({ sp, k, mode: MODE[sp.mode], start: 0, cap: caps[sp.id], n: counts[sp.id], body: BODY[sp.id] })); let N = 0; for (const s of sps) { s.start = N; N += s.cap; }
  const WY = TANK.waterY, X = TANK.maxX, Z = TANK.maxZ, sand = nav.sandHeight, upstream = Math.atan2(flow.z, -flow.x);
  const spi = new Uint8Array(N), mode = new Uint8Array(N), act = new Uint8Array(N), male = new Uint8Array(N);
  const L = F(N), hw = F(N), hh = F(N), hf = F(N), belly = F(N), seed = F(N), tempo = F(N), wMax = F(N), tauW = F(N), pMax = F(N), mass = F(N);
  const px = F(N), py = F(N), pz = F(N), yaw = F(N), pitch = F(N), roll = F(N), v = F(N), wy = F(N), wp = F(N), sx = F(N), sy = F(N), sz = F(N), fx = F(N), fy = F(N), fz = F(N);
  const Dx = F(N), Dy = F(N), Dz = F(N), vd = F(N), pBias = F(N), hx = F(N), hy = F(N), hz = F(N), hk = F(N), ux = F(N), uy = F(N), uz = F(N);   // orders from the brain; u* = contact push velocity
  const phase = F(N), amp = F(N), bend = F(N), pect = F(N), pectPh = F(N), flare = F(N), flT = F(N), mouth = F(N), moT = F(N), pale = F(N), wake = F(N), beatT = F(N), beating = new Uint8Array(N);
  const st = new Uint8Array(N), tm = F(N), tt = F(N), tx = F(N), ty = F(N), tz = F(N), node = new Int16Array(N).fill(-1), other = new Int16Array(N).fill(-1), gid = new Uint8Array(N), rank = F(N), wan = F(N), oy = F(N), rise = F(N), aux = F(N), next = F(N);
  const ep = new Uint8Array(N), et = F(N), ey = F(N), epi = F(N), es = F(N), cool = F(N), agit = F(N), hunger = F(N), aware = F(N), prey = new Int16Array(N).fill(-1), ground = F(N), rollK = F(N);
  const q = new Float32Array(N * 4), qa = new Uint8Array(N); // attached grazers keep an explicit orientation
  const nx = F(N), ny = F(N), nz = F(N), hang = F(N);
  const call = F(N), wait = F(N), callX = F(N), callZ = F(N), dip = F(N), deep = F(N); // heard food land; diving away with a bite; a big fish's own depth in the tank
  const cellS = new Int32Array(HN + 1), order = new Int32Array(N), cellOf = new Int32Array(N);
  const big = []; let time = 0, night = 0;
  const ev = { n: 0, max: 96, type: new Uint8Array(96), x: F(96), y: F(96), z: F(96), s: F(96), id: new Int16Array(96) };
  const emit = (t, x, y, z, s, i) => { if (ev.n < ev.max) { const k = ev.n++; ev.type[k] = t; ev.x[k] = x; ev.y[k] = y; ev.z[k] = z; ev.s[k] = s; ev.id[k] = i; } };

  for (const s of sps) for (let k = 0; k < s.cap; k++) {
    const i = s.start + k, l = L[i] = s.sp.length * clamp(1 + s.sp.var * R.gauss() * .6, 1 - s.sp.var * 1.4, 1 + s.sp.var * 1.4), [w, h, f, b] = s.body;
    spi[i] = s.k; mode[i] = s.mode; act[i] = k < s.n ? 1 : 0; hw[i] = w * l; hh[i] = h * l; hf[i] = f * l; belly[i] = b * l; seed[i] = R(); tempo[i] = R.range(.85, 1.17); rank[i] = l + R() * .05; next[i] = R() * .1; phase[i] = R() * TAU; pectPh[i] = R() * TAU;
    wMax[i] = 3.2 / (l + .25); tauW[i] = .04 + .14 * l; mass[i] = l * l * l; pMax[i] = .36; hunger[i] = R.range(.55, 1); oy[i] = R.range(-1, 1); aux[i] = R(); wan[i] = R.gauss();
    male[i] = s.sp.id === 'apistogramma' ? (k % 3 === 0 ? 1 : 0) : R() < .5 ? 1 : 0; if (s.mode === MODE.cruise) big.push(i);
    if (!male[i] && s.sp.female) { for (const a of [L, hw, hh, hf, belly, rank]) a[i] *= s.sp.female; mass[i] *= s.sp.female ** 3; } // smaller females
  }
  const size = i => L[i] / SPECIES[spi[i]].length, isBig = new Uint8Array(N); for (const b of big) isBig[b] = 1;

  // ---- plans shared by a school: a point that wanders from clearing to clearing -----------------------------
  const walkers = [];
  const nodes = nav.nodes, inZone = (n, z, slack = .06) => n.frac > z[0] - slack && n.frac < z[1] + slack;
  const walker = (s, o) => { const z = s.sp.zone, c = nodes.map((n, i) => i).filter(i => inZone(nodes[i], z) && nodes[i].clr > .6 && Math.abs(nodes[i].z) < Z - 1.6 && Math.abs(nodes[i].x) < X - 2.4); const n = c.length ? R.pick(c) : 0, p = nodes[n] || { x: 0, y: 4, z: 0 }; const w = { s, x: p.x, y: p.y, z: p.z, dx: R() < .5 ? 1 : -1, dy: 0, dz: 0, sp: 0, node: n, pause: R.range(0, 6), cx: p.x, cy: p.y, cz: p.z, hx: 0, hz: 0, n: 0, rx: 1, ry: 1, rz: 1, tour: R() < .5 ? 1 : -1, home: null, ...o }; walkers.push(w); s.walkers.push(w); return w; };
  for (const s of sps) {
    s.walkers = []; const id = s.sp.id;
    if (s.mode === MODE.school) { if (id === 'rummynose') walker(s, { tight: true, pause: 0, speed: .82 }); else { const g = Math.max(3, Math.round(s.n / 22)); for (let k = 0; k < g; k++) walker(s, { tight: false, speed: .5 }); } }
    if (s.mode === MODE.bottom) for (let k = 0; k < Math.max(1, Math.round(s.n / 5.5)); k++) walker(s, { floor: true, speed: .3 });
    const g = s.walkers.length; for (let k = 0; k < s.cap; k++) gid[s.start + k] = g ? k % g : 0;
  }
  function pickSchoolNode(w) {
    const z = w.s.sp.zone, nf = night * .6, zl = z[0] * (1 - nf), zh = z[1] * (1 - nf) + .04; let best = -1, bs = -1e9, near = nodes[w.node]?.near || [], lead = w.s.walkers[0];
    for (let e = 0; e < near.length; e += 2) {
      const n = nodes[near[e]], c = near[e + 1]; let s = R() * 1.3; if (c < (w.tight ? .7 : .5)) s -= 1.5; s -= 9 * (Math.max(0, zl - n.frac) + Math.max(0, n.frac - zh)); const dx = n.x - w.x, l = Math.hypot(dx, n.y - w.y, n.z - w.z) + .01;
      if (w.tight) s += 2.2 * dx / l * w.tour + .25 * l * (dx * w.tour > 0 ? 1 : 0) - .1 * Math.abs(n.z - w.z); else { s += .6 * (dx * w.dx + (n.z - w.z) * w.dz) / l; if (w !== lead) s -= .28 * Math.max(0, Math.hypot(n.x - lead.x, n.z - lead.z) - 3.2); for (const o of w.s.walkers) if (o !== w && Math.hypot(o.x - n.x, o.y - n.y, o.z - n.z) < 1.6) s -= .8; }
      s += .06 * n.z - 1.3 * Math.max(0, Math.abs(n.z) - Z + 1.7) - .8 * Math.max(0, Math.abs(n.x) - X + 2.4); if (s > bs) { bs = s; best = near[e]; }
    }
    if (best >= 0) w.node = best; else { let m = 1e9; for (let i = 0; i < nodes.length; i++) { const n = nodes[i], d = Math.hypot(n.x - w.x, n.y - w.y, n.z - w.z); if (i !== w.node && d > .3 && d < m && n.near.length) { m = d; w.node = i; } } }
    if (w.tight) { const n = nodes[w.node]; if (n && ((n.x * w.tour > 7.6) || (n.x - w.x) * w.tour < .15)) w.tour = n.x * w.tour > 3.5 || (n.x - w.x) * w.tour < .15 ? -w.tour : w.tour; }
  }
  // steps through the roadmap to a school's goal, so a straggler behind the wood knows which way round to go
  const queue = new Int32Array(nodes.length + 1), queued = new Uint8Array(nodes.length);
  function mapWay(w) {
    if (w.mapped === w.node || !nodes.length) return; w.mapped = w.node; const d = w.way || (w.way = F(nodes.length)); d.fill(1e6); d[w.node] = 0; let a = 0, b = 1, n = 1; queue[0] = w.node; const Q = queue.length;
    while (n) { const i = queue[a]; a = (a + 1) % Q; n--; queued[i] = 0; const near = nodes[i].near; for (let e = 0; e < near.length; e += 2) { const j = near[e], c = d[i] + Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y, nodes[i].z - nodes[j].z); if (c < d[j] - .01) { d[j] = c; if (!queued[j]) { queued[j] = 1; queue[b] = j; b = (b + 1) % Q; n++; } } } }
  }
  function detour(i, w) { mapWay(w); let best = -1, bs = 1e9; for (let k = 0; k < nodes.length; k++) { const n = nodes[k], d = Math.hypot(n.x - px[i], n.y - py[i], n.z - pz[i]); if (d > 4 || w.way[k] + d >= bs || nav.clear(px[i], py[i], pz[i], n.x, n.y, n.z) < .12) continue; bs = w.way[k] + d; best = k; } if (best < 0) return false; tx[i] = nodes[best].x; ty[i] = nodes[best].y; tz[i] = nodes[best].z; return true; }
  function pickFloor(x, z, rMin, rMax, min = .34, tries = 14) { // random open sand with a clear way there; result in pf
    let bs = -1; for (let k = 0; k < tries; k++) { const n = nav.floor[(R() * nav.floor.length) | 0]; if (!n) return false; const d = Math.hypot(n.x - x, n.z - z); if (d < rMin || d > rMax || n.clr < min) continue; const c = nav.clearFloor(x, z, n.x, n.z, .42), s = Math.min(c, .5) + R() * .15 + n.open * .25; if (c > .2 && s > bs) { bs = s; pf.x = n.x; pf.z = n.z; } } return bs > 0;
  }
  const pf = { x: 0, z: 0 };
  // foraging grounds: roomy sand, mostly towards the front, away from the other parties
  function pickGround(w, far) { let bs = -1e9; for (let k = 0; k < 40; k++) { const n = R.pick(nav.floor); if (!n || (far && nav.clearFloor(w.x, w.z, n.x, n.z, .42) < .15)) continue; const d = Math.hypot(n.x - w.x, n.z - w.z); if (far && (d < 1.5 || d > 8)) continue; let s = Math.min(n.clr, 1) + n.open * 1.3 + .3 * n.z + R() * 1.2 - Math.max(0, Math.abs(n.x) - 9.5); for (const o of w.s.walkers) if (o !== w && o.home) s -= Math.max(0, 1 - Math.hypot(o.home.x - n.x, o.home.z - n.z) / 5) * 2.2; if (s > bs) { bs = s; w.home = w.home || { x: 0, z: 0 }; w.home.x = n.x; w.home.z = n.z; } } w.home ||= { x: 0, z: 1 }; if (!far) { w.x = w.home.x; w.z = w.home.z; } }
  function stepWalkers(dt) {
    for (const w of walkers) { w.cx = w.cy = w.cz = w.hx = w.hz = 0; w.n = 0; }
    for (const s of sps) if (s.walkers.length) for (let i = s.start; i < s.start + s.cap; i++) if (act[i]) { const w = s.walkers[gid[i]]; w.cx += px[i]; w.cy += py[i]; w.cz += pz[i]; w.hx += fx[i]; w.hz += fz[i]; w.n++; }
    for (const w of walkers) {
      if (!w.n) { w.n = 0; continue; } w.cx /= w.n; w.cy /= w.n; w.cz /= w.n;
      const a = w.floor ? 1 : lerp(1, .22, night), r = Math.cbrt(w.n) * (w.tight ? .3 : .47) * lerp(1, 1.45, night); w.rx = r * (w.tight ? 1.7 : 1.75); w.ry = r * (w.tight ? .8 : .8); w.rz = r * (w.tight ? 1 : 1.15);
      let gx, gy, gz; if (w.floor) { if (!w.home) pickGround(w); gx = w.home.x; gz = w.home.z; gy = w.y = sand(w.x, w.z) + .4; } else { const n = nodes[w.node]; if (!n) continue; gx = n.x; gz = n.z; gy = n.y; if (night > .05) { const b = sand(gx, gz) + 1.1; gy = lerp(gy, Math.min(gy, b + (gy - b) * .3), night); } }
      if (w.pause > 0) { w.pause -= dt; w.sp += (0 - w.sp) * ease(1.5, dt); }
      else {
        const lag = Math.hypot(w.x - w.cx, w.y - w.cy, w.z - w.cz), leash = w.tight ? 1.7 : r * .9 + .6, sp = w.s.sp, V = sp.cruise * sp.length * w.speed * a * (w.floor ? .5 : 1);
        w.sp += (V * (w.tight ? 1.12 : 1) * clamp(1.6 - lag / leash) - w.sp) * ease(2, dt);
        let dx = gx - w.x, dy = gy - w.y, dz = gz - w.z, l = Math.hypot(dx, dy, dz) + 1e-4; const k = ease(w.tight ? 2.2 : 1.2, dt); w.dx += (dx / l - w.dx) * k; w.dy += (dy / l - w.dy) * k; w.dz += (dz / l - w.dz) * k;
        const near = l < 1 ? 1 - l : 0; w.x += lerp(w.dx, dx / l, near) * w.sp * dt; w.y += lerp(w.dy, dy / l, near) * w.sp * dt; w.z += lerp(w.dz, dz / l, near) * w.sp * dt;
        if (l < (w.tight ? .9 : .5)) {
          if (w.floor) { pickGround(w, true); w.pause = R.range(6, 26); }
          else { pickSchoolNode(w); if (!w.tight && R() < .5) w.pause = R.range(4, 20); else if (w.tight && (R() < .05 || night > .6)) w.pause = R.range(1.5, 4) * (1 + night * 6); }
        }
      }
      w.travel = clamp(w.sp / (w.s.sp.cruise * w.s.sp.length * w.speed + .001));
    }
  }

  // ---- senses ----------------------------------------------------------------------------------------------------------
  function buildHash() {
    cellS.fill(0);
    for (let i = 0; i < N; i++) { if (!act[i]) { cellOf[i] = -1; continue; } const a = clamp(((px[i] + X) / CELL) | 0, 0, HX - 1), b = clamp((py[i] / CELL) | 0, 0, HY - 1), c = clamp(((pz[i] + Z) / CELL) | 0, 0, HZ - 1), k = (c * HY + b) * HX + a; cellOf[i] = k; cellS[k]++; }
    for (let k = 1; k <= HN; k++) cellS[k] += cellS[k - 1];                               // running totals...
    for (let i = N - 1; i >= 0; i--) if (cellOf[i] >= 0) order[--cellS[cellOf[i]]] = i;     // ...become cell starts while filling
  }
  const cStart = k => cellS[k], cEnd = k => cellS[k + 1];
  const K = 7, nbI = new Int16Array(K), nbD = F(K); let nbN = 0;
  function neighbours(i, rad) { // nearest K of the same species, not looking straight back
    nbN = 0; const r2 = rad * rad, x = px[i], y = py[i], z = pz[i], a0 = Math.max(0, ((x - rad + X) / CELL) | 0), a1 = Math.min(HX - 1, ((x + rad + X) / CELL) | 0), b0 = Math.max(0, ((y - rad) / CELL) | 0), b1 = Math.min(HY - 1, ((y + rad) / CELL) | 0), c0 = Math.max(0, ((z - rad + Z) / CELL) | 0), c1 = Math.min(HZ - 1, ((z + rad + Z) / CELL) | 0), me = spi[i];
    for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const k = (c * HY + b) * HX + a; for (let o = cStart(k), e = cEnd(k); o < e; o++) {
        const j = order[o]; if (j === i || spi[j] !== me) continue; const dx = px[j] - x, dy = py[j] - y, dz = pz[j] - z; let d = dx * dx + dy * dy + dz * dz; if (d > r2) continue;
        if (dx * fx[i] + dy * fy[i] + dz * fz[i] < -.75 * Math.sqrt(d)) d *= 2.5;
        if (nbN < K) nbN++; else if (d >= nbD[K - 1]) continue; let p = nbN - 1; while (p > 0 && nbD[p - 1] > d) { nbD[p] = nbD[p - 1]; nbI[p] = nbI[p - 1]; p--; } nbD[p] = d; nbI[p] = j;
      }
    }
  }

  // ---- shared decisions ------------------------------------------------------------------------------------------------
  const zoneY = (i, f) => { const b = sand(px[i], pz[i]); return b + f * (WY - b); };
  const face = (i, a, p = 0) => { Dx[i] = Math.cos(a); Dz[i] = -Math.sin(a); Dy[i] = p; };
  const hold = (i, x, y, z, k) => { hx[i] = x; hy[i] = y; hz[i] = z; hk[i] = k; };
  const go = (i, x, y, z, speed, brake = 1) => { const dx = x - px[i], dy = y - py[i], dz = z - pz[i], l = Math.hypot(dx, dy, dz) + 1e-5; Dx[i] = dx / l; Dy[i] = dy / l; Dz[i] = dz / l; vd[i] = Math.min(speed, l * 2.4 * brake + .04); return l; };
  const chance = (rate, dt) => R() < rate * dt;
  /** bend the wanted direction around solids, glass, the surface and big fish; slows down when the way is shut */
  function avoid(i, clr) {
    const l = Math.hypot(Dx[i], Dy[i], Dz[i]); if (l < 1e-4) return; let x = Dx[i] / l, y = Dy[i] / l, z = Dz[i] / l, shut = 0;
    const look = L[i] * .5 + Math.max(v[i], .3 * L[i]) * .55 + .12, floor = mode[i] === MODE.bottom && ground[i] > .5;
    for (let s = 0; s < 2; s++) {
      const r = s ? look : look * .35, ax = px[i] + (s ? x : fx[i]) * r, ay = floor ? sand(px[i] + x * r, pz[i] + z * r) + .42 : py[i] + (s ? y : fy[i]) * r, az = pz[i] + (s ? z : fz[i]) * r, d = nav.at(ax, ay, az), c = floor ? .34 : clr;
      if (d < c) { const g = clamp((c - d) / c, 0, 1.2); let gx = nav.gx, gy = floor ? 0 : nav.gy, gz = nav.gz; const n = Math.max(0, -(x * gx + y * gy + z * gz)); x += gx * (n + g * .9); y += gy * (n + g * .5); z += gz * (n + g * .9); shut = Math.max(shut, g * n); }
    }
    const wx = X - Math.abs(px[i]) - L[i] * .6, wz = Z - Math.abs(pz[i]) - L[i] * .5, m = .5 + L[i] * .7; // turn along the glass in good time
    if (wx < m) { const g = 1 - wx / m, s = Math.sign(px[i]); if (x * s > -.2) x -= s * Math.min(1.6, g * g * 1.5) * Math.max(.3, x * s + .4); } if (wz < m) { const g = 1 - wz / m, s = Math.sign(pz[i]); if (z * s > -.2) z -= s * Math.min(1.6, g * g * 1.5) * Math.max(.3, z * s + .4); }
    for (const b of big) if (b !== i && act[b]) {
      const dx = px[i] - px[b], dy = (py[i] - py[b]) * .7, dz = pz[i] - pz[b], d = Math.hypot(dx, dy, dz), r = (L[i] + L[b]) * .55 + .35; if (d > r || d < 1e-3 || (other[i] === b && st[i] === 2)) continue;
      const g = 1 - d / r; x += dx / d * g * 1.8; z += dz / d * g * 1.8; y += dy / d * g * .5; if (mode[i] === MODE.cruise && rank[i] < rank[b]) vd[i] *= 1 - g * .4;
    }
    Dx[i] = x; Dy[i] = y; Dz[i] = z; if (shut > .3) vd[i] *= clamp(1.3 - shut, .35);
  }

  // ---- food ------------------------------------------------------------------------------------------------------------
  let food = null, crumbs = 0; const REACH = [[.02, 1.1], [.86, 1.1], [.5, 1.1], [.06, 1.1], [-.1, .12], [-.1, .3], [-1, -1]], crumb = [], crumbF = []; // crumbs: food in the water now, with its height as a share of the column
  function listFood() { crumbs = 0; if (food?.count) for (let k = 0; k < food.max; k++) if (food.alive[k] === 1) { const b = sand(food.x[k], food.z[k]); crumb[crumbs] = k; crumbF[crumbs++] = (food.y[k] - b) / (WY - b); } }
  const shy = i => seed[i] > .6; // these tetras stay with the school and only take what sinks past them
  /** food hits the water: every hungry fish in earshot turns towards it, the small and bold ones first */
  function splash(x, z, strength = 1) {
    const EAR = [8, 9, 8, 9, 6, 0, 0]; for (let i = 0; i < N; i++) { const md = mode[i]; if (!act[i] || hunger[i] < .2) continue; const d = Math.hypot(px[i] - x, pz[i] - z); if (d > EAR[md] * strength || (md === MODE.school && shy(i))) continue; if (call[i] <= 0) wait[i] = (.1 + d * .1 + R() * .7) * (1 + night * 3) + (md === MODE.bottom ? R.range(5, 10) : SPECIES[spi[i]].length > 1.1 ? R.range(2.5, 5) : 0); callX[i] = x; callZ[i] = z; call[i] = 14; }
  }
  function gather(i) { // mill under the spot where it landed until something comes within reach
    const md = mode[i], l = L[i], u = seed[i] * 7.3 % 1, a = seed[i] * TAU + time * (.3 + .4 * u) * (seed[i] > .5 ? 1 : -1), r = md === MODE.cruise ? 1.6 + 2 * u : md === MODE.bottom ? 1.4 * u : .5 + 2.2 * u, x = clamp(callX[i] + Math.cos(a) * r * 1.3, -X + 1, X - 1), z = clamp(callZ[i] + Math.sin(a) * r, -Z + .7, Z - .7);
    const y = md === MODE.bottom ? py[i] : md === MODE.surface ? ty[i] : md === MODE.hover ? WY - .5 - .5 * aux[i] : md === MODE.school ? WY - .45 - 2 * (seed[i] * 3.7 % 1) : WY - hf[i] - .5 - (SPECIES[spi[i]].length > 1.1 ? 2.2 : 1.1) * u, far = go(i, x, y, z, 1, 1);
    vd[i] = l * Math.min(SPECIES[spi[i]].burst * .55, md === MODE.cruise ? 2.4 : 5) * clamp(far / (1 + 1.5 * l), .2, 1); hk[i] = 0; pBias[i] = 0; moT[i] = 0; flT[i] = .4; prey[i] = -1; if (call[i] < 8 && far > 4) call[i] = 0; return true;
  }
  function forage(i, dt) { // true while the fish is busy with food
    const md = mode[i], free = md !== MODE.bottom && md !== MODE.graze; if (free) pMax[i] = .36;
    if (dip[i] > 0) { dip[i] -= dt; const o = isBig[i] ? (seed[i] > .5 ? 1.2 : -1.2) : 0; Dx[i] = fx[i] + fz[i] * o; Dz[i] = fz[i] - fx[i] * o; Dy[i] = isBig[i] ? -.45 : -.7; vd[i] = (isBig[i] ? 1.1 : 3.4) * L[i]; hk[i] = 0; prey[i] = -1; pMax[i] = .6; return true; } // off with the prize
    let called = false; if (call[i] > 0) { if (wait[i] > 0) { wait[i] -= dt; if (wait[i] <= 0) aware[i] = 1.2; else { prey[i] = -1; return false; } } else { called = true; call[i] -= dt; if (!crumbs && call[i] < 11) call[i] = 0; } }
    if (hunger[i] < .12 || md === MODE.graze || (md === MODE.bottom && st[i] >= 3) || (!crumbs && !called)) { aware[i] = Math.max(0, aware[i] - dt * .3); prey[i] = -1; if (hunger[i] < .12) call[i] = 0; return false; }
    const s = SPECIES[spi[i]], lo = REACH[md][0], hi = s.length > 1.1 ? .84 : md === MODE.school && seed[i] > .4 ? shy(i) ? .74 : .92 : REACH[md][1], sens = md === MODE.surface ? 6 : md === MODE.bottom ? 5 : md === MODE.cruise ? 5.5 : shy(i) ? 2.2 : 3.6; let best = -1, bs = 1e9, seen = 0;
    for (let c0 = 0; c0 < crumbs; c0++) {
      const f = crumbF[c0]; if (f < lo || f > hi) continue; const k = crumb[c0]; if (food.alive[k] !== 1) continue; const dx = food.x[k] - px[i], dy = food.y[k] - py[i], dz = food.z[k] - pz[i], d = Math.sqrt(dx * dx + dy * dy * 1.7 + dz * dz); if (d > sens) continue; seen = Math.max(seen, 1 - d / sens);
      const c = d * (1 + (isBig[i] ? .5 : .22) * food.claim[k]) - (prey[i] === k ? .35 : 0) + (dx * fx[i] + dz * fz[i] < 0 ? .3 : 0); if (c < bs) { bs = c; best = k; }
    }
    if (md === MODE.school || md === MODE.bottom) for (let k = 0; k < nbN; k++) if (aware[nbI[k]] > .9) { seen = Math.max(seen, .5); if (call[nbI[k]] > 5 && call[i] <= 0 && !shy(i) && chance(.8, dt)) { call[i] = call[nbI[k]]; callX[i] = callX[nbI[k]]; callZ[i] = callZ[nbI[k]]; wait[i] = .05; } }
    aware[i] = clamp(aware[i] + (seen > 0 ? (.12 + seen * .9) * hunger[i] * (md === MODE.cruise ? 1.1 - s.length * .5 : 1.1) : called ? 0 : -.25) * dt * 1.4 * (1 - night * .7), 0, 1.2);
    if (best < 0 || aware[i] < .55 + seed[i] * .4) { prey[i] = -1; return called ? gather(i) : false; }
    prey[i] = best; const nose = L[i] * .52, bx = px[i] + fx[i] * nose, by = py[i] + fy[i] * nose, bz = pz[i] + fz[i] * nose, dx = food.x[best] - bx, dy = food.y[best] - by, dz = food.z[best] - bz, d = Math.hypot(dx, dy, dz);
    const gx = food.x[best] - px[i], gy = food.y[best] - py[i], gz = food.z[best] - pz[i], l = Math.hypot(gx, gy, gz) + 1e-4; Dx[i] = gx / l; Dy[i] = gy / l; Dz[i] = gz / l; if (free && d < 1.6) pMax[i] = .66; // nose up to snatch it from below
    const top = Math.min(s.burst * .5, 4.5) * L[i] * (.45 + .55 * hunger[i]) * (md === MODE.cruise ? .75 : 1); vd[i] = Math.min(top, d * 3.2 + .1 * L[i]); hk[i] = 0; pBias[i] = 0; moT[i] = d < L[i] * .8 ? .5 : 0; flT[i] = .4;
    if (md === MODE.bottom) { pBias[i] = d < .5 ? -.38 : -.08; if (d < .35 && R() < .12) emit(EV.PUFF, bx, sand(bx, bz), bz, .5, i); }
    const grab = L[i] * .2 + food.r[best] + .03; if (d < grab || (md === MODE.bottom && Math.hypot(dx, dz) < grab && dy < .2)) if (tt[i] <= 0) { tt[i] = R.range(.35, 1.1); moT[i] = 1; mouth[i] = 1; if (WY - food.y[best] < .6 && (md === MODE.school || md === MODE.cruise)) dip[i] = R.range(.3, .8) * (isBig[i] ? 3 : 1); const m = food.bite(best, L[i]); hunger[i] = Math.max(0, hunger[i] - m / (.8 + L[i] * L[i] * 9)); emit(EV.BITE, bx, by, bz, m, i); if (hunger[i] < .12) aware[i] = 0; }
    return true;
  }

  // ---- brains ----------------------------------------------------------------------------------------------------------
  function school(i, dt) {
    const s = sps[spi[i]], sp = s.sp, w = s.walkers[gid[i]], tight = w.tight, l = L[i]; neighbours(i, tight ? 1.8 : 2.2);
    let ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, rx = 0, ry = 0, rz = 0; const spc = sp.space * l * lerp(1, 1.5, night) * (1 - .3 * agit[i]) * (.85 + .3 * aux[i]);
    for (let k = 0; k < nbN; k++) {
      const j = nbI[k], dx = px[j] - px[i], dy = py[j] - py[i], dz = pz[j] - pz[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4, a = 1 / (1 + d * 1.2); ax += fx[j] * a; ay += fy[j] * a; az += fz[j] * a; cx += dx * a; cy += dy * a; cz += dz * a;
      if (d < spc) { const g = (1 - d / spc) / d; rx -= dx * g; ry -= dy * g * 1.3; rz -= dz * g; }
      if (ep[j] >= 2 && !ep[i] && cool[i] <= 0 && es[j] > .28 && R() < .85) { const y = ey[j] + R.range(-.5, .5); escape(i, Math.cos(y), -Math.sin(y), es[j] * R.range(.78, .92), R.range(.02, .07)); }
      if (agit[j] > agit[i] + .25) agit[i] += .15; if (R() < .004 && gid[j] !== gid[i]) gid[i] = gid[j];
    }
    if (ep[i]) return; tt[i] -= dt; if (forage(i, dt)) { Dx[i] += rx * 1.3; Dy[i] += ry * .8; Dz[i] += rz * 1.3; avoid(i, .24); return; }
    const qx = w.x - px[i], qy = w.y + oy[i] * w.ry * .9 - py[i], qz = w.z - pz[i], e = Math.sqrt((qx / w.rx) ** 2 + (qy / w.ry) ** 2 + (qz / w.rz) ** 2), ql = Math.hypot(qx, qy, qz) + 1e-4, out = Math.max(0, e - 1), pull = Math.min(tight ? 1.5 : 2, out * (tight ? 1.1 : 1.3)), tr = Math.max(w.travel || 0, agit[i]);
    wan[i] += (-wan[i] * .5 + R.gauss() * 2.2) * dt; oy[i] = clamp(oy[i] + R.gauss() * .85 * dt, -1, 1); rise[i] += (-rise[i] * .6 + R.gauss() * 1.7) * dt; tm[i] -= dt; pBias[i] = 0; flT[i] = st[i] === 1 ? .55 : .35; moT[i] = 0; hk[i] = 0;
    if (st[i] === 0 && !tight && e < 1.25 && agit[i] < .1) { if (chance((1 - tr * .8) * .16, dt)) { st[i] = 1; tm[i] = R.range(.8, 4) * (1 + night * 3); hold(i, px[i], py[i], pz[i], .8); aux[i] = R(); tx[i] = upstream + R.gauss() * .7; } else if (chance(.09 * (1 - night), dt)) { st[i] = 2; tm[i] = .9; const a = yaw[i] + R.range(-1, 1), r = R.range(.25, .7); tx[i] = px[i] + Math.cos(a) * r; ty[i] = py[i] + R.range(-.2, .2); tz[i] = pz[i] - Math.sin(a) * r; } }
    if (st[i] && (tm[i] <= 0 || agit[i] > .3 || (e > 1.7 && st[i] < 3))) st[i] = 0;
    if (st[i] === 0 && e > 1.9 && ql > 1.6 && chance(1.2, dt) && nav.clear(px[i], py[i], pz[i], w.x, w.y, w.z) < .15 && detour(i, w)) { st[i] = 3; tm[i] = 6; }
    if (st[i] === 3) { if (go(i, tx[i], ty[i], tz[i], sp.cruise * l * 1.7) < .55) st[i] = nav.clear(px[i], py[i], pz[i], w.x, w.y, w.z) < .15 && detour(i, w) ? 3 : 0; avoid(i, .2); return; }
    if (st[i] === 1) { hk[i] = .8; const k = 1.6; face(i, wrap(tx[i] - yaw[i]) * .5 + yaw[i], .02); Dx[i] += rx * k; Dz[i] += rz * k; vd[i] = rx * rx + rz * rz > .1 ? .5 * l : 0; if (vd[i]) hold(i, px[i], py[i], pz[i], .5); return; }
    if (st[i] === 2) { const d = go(i, tx[i], ty[i], tz[i], 3.4 * l); moT[i] = d < l ? .8 : 0; if (d < l * .45) { st[i] = 1; tm[i] = R.range(.3, 1); hold(i, px[i], py[i], pz[i], .5); tx[i] = yaw[i]; } avoid(i, .2); return; }
    const al = Math.hypot(ax, ay, az) + 1e-4, cl = Math.hypot(cx, cy, cz) + 1e-4, ws = tight ? 2 : 2.1, wa = (tight ? 1.5 : lerp(.25, 1.05, tr)) * (1 - .6 * night), wc = (tight ? .55 : .3) * (1 - .7 * night) * (nbN < 3 ? 1.6 : 1), wt = (tight ? .75 : .8) * tr, a = yaw[i] + wan[i] * (tight ? .25 : lerp(.95, .4, tr)), cu = (1 - tr) * .22;
    let x = Math.cos(a) * .9 + rx * ws + ax / al * wa + cx / cl * wc + qx / ql * pull + (w.dx || 0) * wt - flow.x * cu, z = -Math.sin(a) * .9 + rz * ws + az / al * wa + cz / cl * wc + qz / ql * pull + (w.dz || 0) * wt - flow.z * cu, y = ry * ws * .6 + ay / al * wa * .4 + clamp(qy / w.ry, -1, 1) * .28 + rise[i] * (tight ? .12 : .28) + qy / ql * pull * .5 + (w.dy || 0) * wt * .5;
    const f0 = zoneY(i, sp.zone[0] * (1 - night * .75)), f1 = zoneY(i, sp.zone[1]); if (py[i] < f0) y += (f0 - py[i]) * 1.5; if (py[i] > f1) y -= (py[i] - f1) * 1.5;
    Dx[i] = x; Dy[i] = y; Dz[i] = z; const ahead = clamp((qx * w.dx + qz * w.dz) / (w.rx + .3), -1, 1);
    vd[i] = sp.cruise * l * tempo[i] * wake[i] * (lerp(tight ? .8 : .42, 1, tr) + Math.min(out, 1.2) * .7 + ahead * .28 * tr + agit[i] * .9) * (tight ? .8 : 1); avoid(i, tight ? .34 : .28);
  }
  function relocate(i, x, z, r) { // a clear station near a point; leaves it in t*
    const s = SPECIES[spi[i]]; for (let k = 0; k < 16; k++) { const a = R() * TAU, d = Math.sqrt(R()) * r, qx = clamp(x + Math.cos(a) * d * 1.5, -X + .8, X - .8), qz = clamp(z + Math.sin(a) * d, -Z + .6, Z - .6), b = sand(qx, qz), y = Math.min(WY - hf[i] - .04, b + lerp(s.zone[0], s.zone[1], (oy[i] * .5 + .5)) * (WY - b)); if (nav.at(qx, y - (mode[i] === MODE.surface ? hh[i] : 0), qz) < Math.min(.3, (WY - y) * .9)) continue; let free = 1; for (let j = sps[spi[i]].start; j < sps[spi[i]].start + sps[spi[i]].cap; j++) if (j !== i && act[j] && Math.hypot(tx[j] - qx, tz[j] - qz) < L[i] * s.space) { free = 0; break; } if (!free && k < 12) continue; tx[i] = qx; ty[i] = y; tz[i] = qz; return true; } return false;
  }
  const posts = new Map(); // where hatchetfish and pencilfish gather
  const near = (s, n) => { let d = 0; for (const [k, o] of posts) if (k !== s.k) d += Math.max(0, 1 - Math.hypot(o.x - n.x, o.z - n.z) / 6) * 1.6; return d; };
  function post(s) {
    let p = posts.get(s.k); if (p && p.until > time) return p; const c = [], z = s.sp.zone;
    for (const n of nodes) { if (Math.abs(n.x) > X - 1.8) continue; const so = s.mode === MODE.surface ? roof(n.x, n.z) : n.soft; if (s.mode === MODE.hover && !inZone(n, z, .1)) continue;
      // hatchetfish: beside the floating plants, in clear water, on the viewer's side of the roots
      const front = s.mode === MODE.surface ? 1.6 * Math.exp(-(((so - .2) / .2) ** 2)) + .55 * n.z - 1.6 * Math.max(roof(n.x, Math.min(Z, n.z + .9)), roof(n.x, Math.min(Z, n.z + 1.8))) - .22 * Math.max(0, Math.abs(n.x) - 6) - 1.5 * Math.max(0, n.z - Z + 1.4) : so * (1.3 - so) * 4 + n.z * .16;
      c.push({ n, w: front + R() * 1.1 - near(s, n) - (p ? Math.max(0, Math.hypot(n.x - p.x, n.z - p.z) - 5) * .3 : 0) }); }
    c.sort((a, b) => b.w - a.w); const b = c[0]?.n || { x: 0, z: 0 }; const o = { x: b.x, z: b.z, until: time + R.range(45, 110) * (1 + night * 2), k: (p?.k || 0) + 1, r: Math.sqrt(s.n) * (s.mode === MODE.surface ? .52 : .55) }; posts.set(s.k, o); return o;
  }
  function station(i, dt) { // hatchetfish and pencilfish: hang in place, face the flow, short hops
    const s = sps[spi[i]], sp = s.sp, surf = mode[i] === MODE.surface, l = L[i], p = post(s); tm[i] -= dt; flT[i] = .5; moT[i] = 0; nbN = 0; tt[i] -= dt; if (forage(i, dt)) { pBias[i] = 0; avoid(i, surf ? .12 : .22); if (surf) Dy[i] = Math.max(-.1, Dy[i]); return; }
    if (gid[i] !== (p.k & 255) || node[i] < 0) { if (node[i] < 0 || chance(.25, dt)) { gid[i] = p.k & 255; node[i] = 1; relocate(i, p.x, p.z, p.r); st[i] = 1; tm[i] = 20; } }
    wan[i] += (-wan[i] * .12 + R.gauss() * .5) * dt; const look = upstream + (aux[i] - .5) * 1.1 + wan[i] * .55 + (aux[i] > .82 ? 2.2 : 0), dx = tx[i] - px[i], dy = ty[i] - py[i], dz = tz[i] - pz[i], d = Math.hypot(dx, dz);
    if (st[i] === 0) {
      face(i, look, 0); vd[i] = 0; hold(i, tx[i], ty[i] + Math.sin(time * .5 + seed[i] * 40) * .03, tz[i], .9); pBias[i] = surf ? .03 : sp.pitch * (.8 + .35 * aux[i]);
      if (tm[i] <= 0) { tm[i] = R.range(2.5, 12) * (1 + night * 4); const r = R(); if (r < .5) { aux[i] = clamp(aux[i] + R.gauss() * .25); } else if (r < .85 || !surf) { if (relocate(i, lerp(tx[i], p.x, .35), lerp(tz[i], p.z, .35), .9)) { st[i] = 1; tm[i] = 9; } } else if (night < .5) { st[i] = 2; tm[i] = R.range(.18, .34); const a = yaw[i] + R.range(-.5, .5); tx[i] = clamp(px[i] + Math.cos(a) * 1.2, -X + .7, X - .7); tz[i] = clamp(pz[i] - Math.sin(a) * 1.2, -Z + .5, Z - .5); if (R() < .22) emit(EV.RING, px[i], WY, pz[i], 1, i); } }
    } else if (st[i] === 1) { go(i, tx[i], ty[i], tz[i], sp.cruise * l * (d > 1.5 ? 3.2 : 1.6)); hk[i] = 0; pBias[i] = surf ? 0 : lerp(sp.pitch * .6, .05, clamp(v[i] / l - .4)); if (d < l * .5 + .06 || tm[i] <= 0) { if (tm[i] <= 0) { tx[i] = px[i]; tz[i] = pz[i]; } st[i] = 0; tm[i] = R.range(3, 12); } avoid(i, surf ? .1 : .24); if (surf) Dy[i] = clamp(Dy[i], -.08, .08); }
    else { go(i, tx[i], ty[i], tz[i], 5.5 * l, 3); Dy[i] = 0; hk[i] = 0; pBias[i] = .05; avoid(i, .1); if (tm[i] <= 0) { st[i] = 0; tm[i] = R.range(3, 9); tx[i] = px[i] + fx[i] * .4; tz[i] = pz[i] + fz[i] * .4; if (nav.at(tx[i], ty[i], tz[i]) < .15) { tx[i] = px[i]; tz[i] = pz[i]; } } }
  }
  // The big cichlids share the tank out. Each species keeps to its own third, and the thirds drift past each other over
  // minutes; each fish has its own depth; and nobody stops where, seen from the front, it would cover another one.
  const cruisers = sps.filter(s => s.mode === MODE.cruise), THIRD = 6.6;
  for (const s of cruisers) for (let k = 0; k < s.cap; k++) deep[s.start + k] = [2.4, .4, -1.9, 1.5, -.6][(k + cruisers.indexOf(s)) % 5];
  const homeX = s => THIRD * Math.sin(time * TAU / 600 + cruisers.indexOf(s) * TAU / 3);
  const covers = (i, b, x, y, X1, Y1) => clamp(1.3 - Math.hypot((x - X1) / (.8 * (L[i] + L[b])), (y - Y1) / (hh[i] + hh[b] + .4 * (hf[i] + hf[b]))), 0, 1);
  function berth(i, n) { let c = -.42 * Math.max(0, Math.abs(n.x - homeX(sps[spi[i]])) - 3) - .2 * Math.abs(n.z - deep[i]); for (const b of big) if (b !== i && act[b]) c -= 3.4 * Math.max(covers(i, b, n.x, n.y, tx[b], ty[b]), .6 * covers(i, b, n.x, n.y, px[b], py[b])); return c; }
  function pickNode(i) { // next stop for a cichlid
    const sp = SPECIES[spi[i]], s = sps[spi[i]], req = L[i] * .5 + .12, z = sp.zone, bud = other[i] >= 0 && act[other[i]] ? other[i] : i === s.start ? -1 : s.start; let from = node[i];
    if (from < 0 || Math.hypot(nodes[from].x - px[i], nodes[from].y - py[i], nodes[from].z - pz[i]) > 1.2) { let m = 1e9; from = -1; for (let k = 0; k < nodes.length; k++) { const n = nodes[k], d = Math.hypot(n.x - px[i], (n.y - py[i]) * 1.5, n.z - pz[i]) - Math.min(n.clr, 1.2) * .6; if (d < m && n.clr > req * .8 && nav.clear(px[i], py[i], pz[i], n.x, n.y, n.z) > hw[i] + .1) { m = d; from = k; } } if (from < 0) from = 0; if (m > .4) { set(i, from); return; } }
    const near = nodes[from].near; let best = -1, bs = -1e9;
    for (let e = 0; e < near.length; e += 2) {
      const n = nodes[near[e]]; if (near[e + 1] < req || n.clr < req) continue; const dx = n.x - px[i], dz = n.z - pz[i], l = Math.hypot(dx, dz) + .01; let q0 = R() * 1.6 - 16 * (Math.max(0, z[0] - night * .15 - n.frac) + Math.max(0, n.frac - z[1] + night * .2)) - n.use * 1.3 + n.cover * lerp(.55, 3, night) + .5 * (dx * fx[i] + dz * fz[i]) / l + berth(i, n);
      if (bud >= 0) q0 -= sp.school * (other[i] >= 0 ? .7 : .35) * Math.max(0, Math.hypot(n.x - px[bud], n.z - pz[bud]) - 2.4 - 1.6 * L[i]); q0 -= .1 * Math.max(0, Math.abs(n.x) - 9) * 3; if (q0 > bs) { bs = q0; best = near[e]; }
    } set(i, best >= 0 ? best : near.length ? near[2 * ((R() * near.length / 2) | 0)] : from);
  }
  function set(i, n) { if (node[i] >= 0) nodes[node[i]].use--; node[i] = n; const p = nodes[n]; p.use++; aux[i] = 0; tx[i] = p.x; ty[i] = p.y; tz[i] = p.z; st[i] = 0; tm[i] = Math.hypot(p.x - px[i], p.y - py[i], p.z - pz[i]) / (SPECIES[spi[i]].cruise * L[i] * .4) + 6; }
  function cruise(i, dt) {
    const s = sps[spi[i]], sp = s.sp, l = L[i]; if (!ep[i] && cool[i] <= 0) for (let j = s.start; j < s.start + s.n; j++) if (j !== i && ep[j] >= 2 && es[j] > .26 && Math.hypot(px[j] - px[i], py[j] - py[i], pz[j] - pz[i]) < 4.5) { const y = ey[j] + R.range(-.5, .5); escape(i, Math.cos(y), -Math.sin(y), es[j] * .85, R.range(.02, .07)); return; }
    tm[i] -= dt; nbN = 0; moT[i] = 0; flT[i] = st[i] === 1 ? .6 : .45; pBias[i] = 0; hk[i] = 0; const slow = wake[i];
    tt[i] -= dt; if (node[i] < 0) pickNode(i); if (st[i] < 2 && forage(i, dt)) { avoid(i, l * .42 + .1); if (st[i] === 0) tm[i] = Math.max(tm[i], 3); return; }
    if (st[i] === 0) {
      const d = go(i, tx[i], ty[i], tz[i], sp.cruise * l * tempo[i] * lerp(.45, 1, slow) * (1 + .5 * agit[i]), .5);
      if (d < .9 + .4 * l && aux[i] !== 9) aux[i] = R() < .5 * slow ? 7 : 9; if (d < .9 + .4 * l && aux[i] === 7) { aux[i] = 0; pickNode(i); }
      if (d < .3 + .3 * l) { if (R() < .1) pickNode(i); else { st[i] = 1; tm[i] = R.range(2.5, 13) * lerp(5, 1, slow); hold(i, tx[i] * .4 + px[i] * .6, ty[i] * .4 + py[i] * .6, tz[i] * .4 + pz[i] * .6, .5); aux[i] = Math.abs(fx[i]) > .55 ? yaw[i] : yaw[i] + Math.sign(R() - .5) * .8; } }
      else if (tm[i] <= 0) { node[i] >= 0 && nodes[node[i]].use--; node[i] = -1; pickNode(i); } avoid(i, l * .42 + .12);
      const e = Math.abs(wrap(Math.atan2(-Dz[i], Dx[i]) - yaw[i])); vd[i] *= clamp(1.3 - e * .6, .15);
    } else if (st[i] === 1) {
      hk[i] = .5; vd[i] = 0; if (chance(.16 * slow, dt)) aux[i] += R.range(-.8, .8) - Math.sin(aux[i] * 2) * .3; const pt = Math.sin(time * .11 + seed[i] * 50) * .25; face(i, aux[i] + pt, 0); pBias[i] = (spi[i] === 5 ? .06 : 0) + Math.sin(time * .23 + seed[i] * 31) * .05;
      const d = nav.at(px[i] + Math.cos(aux[i]) * l * .55, py[i], pz[i] - Math.sin(aux[i]) * l * .55); if (d < hw[i] + .2) aux[i] = Math.atan2(-nav.gz, nav.gx) * .3 + aux[i] * .7 + .05; if (tm[i] > .8 && chance(.6, dt)) for (const b of big) if (b !== i && act[b] && rank[b] > rank[i] && covers(i, b, px[i], py[i], px[b], py[b]) > .55) { tm[i] = R.range(.2, .8); break; } if (tm[i] <= 0) pickNode(i);
    } else if (st[i] === 2) { // short dominance charge
      const j = other[i]; flT[i] = 1; const d = go(i, px[j], py[j], pz[j], sp.burst * .62 * l, 2); if (d < l * .85) vd[i] = Math.min(vd[i], .4 * l); avoid(i, l * .4 + .08); if (tm[i] <= 0 || d > 4) { st[i] = 1; tm[i] = R.range(1, 3); other[i] = mate(i); hold(i, px[i], py[i], pz[i], .4); aux[i] = yaw[i]; }
    } else { const j = prey[i]; if (j >= 0) { const dx = px[i] - px[j], dz = pz[i] - pz[j], d = Math.hypot(dx, dz) + .01; Dx[i] = dx / d + fx[i] * .5; Dz[i] = dz / d + fz[i] * .5; Dy[i] = clamp((zoneY(i, (sp.zone[0] + sp.zone[1]) / 2) - py[i]) * .1, -.15, .15); } vd[i] = sp.burst * .6 * l * clamp(tm[i], .3); flT[i] = 0; avoid(i, l * .42 + .12); if (tm[i] <= 0) { prey[i] = -1; node[i] >= 0 && nodes[node[i]].use--; node[i] = -1; pickNode(i); } }
    if (st[i] < 2 && slow > .7 && chance(.035, dt)) for (let j = s.start; j < s.start + s.cap; j++) if (act[j] && j !== i && st[j] < 2 && rank[j] < rank[i] && other[i] !== j) { const dx = px[j] - px[i], dz = pz[j] - pz[i], d = Math.hypot(dx, py[j] - py[i], dz); if (d < 1.6 + l && (dx * fx[i] + dz * fz[i]) > .3 * d) { st[i] = 2; tm[i] = R.range(.9, 2); other[i] = j; st[j] = 3; tm[j] = R.range(1.4, 2.6); prey[j] = i; break; } }
  }
  const mate = i => { const s = sps[spi[i]], k = i - s.start; return s.sp.id === 'angelfish' && k < 2 && act[s.start + (k ^ 1)] ? s.start + (k ^ 1) : -1; };
  function bottom(i, dt) {
    const s = sps[spi[i]], sp = s.sp, w = s.walkers[gid[i]], l = L[i], a = wake[i]; tm[i] -= dt; moT[i] = 0; flT[i] = st[i] ? .5 : .4; hk[i] = 0; ground[i] = st[i] < 3 ? 1 : 0; pMax[i] = .42; neighbours(i, 1.4);
    tt[i] -= dt; if (forage(i, dt)) { Dy[i] = 0; avoid(i, .2); return; }
    if (st[i] === 0) { // pottering to the next spot
      const d = go(i, tx[i], py[i], tz[i], sp.cruise * l * tempo[i] * (.6 + .5 * a), 1.2); Dy[i] = 0; pBias[i] = -.06; if (d < l * .5 + .05 || tm[i] <= 0) { if (R() < .72 * a) { st[i] = 1; tm[i] = R.range(1.5, 6.5); aux[i] = yaw[i]; } else if (R() < .45) { st[i] = 2; tm[i] = R.range(3, 16) / a; aux[i] = yaw[i]; } else spot(i, w); }
      for (let k = 0; k < nbN; k++) { const j = nbI[k], dx = px[i] - px[j], dz = pz[i] - pz[j], d2 = Math.hypot(dx, dz) + .01; if (d2 < l * 1.1) { const g = (1 - d2 / (l * 1.1)) * 1.4; Dx[i] += dx / d2 * g; Dz[i] += dz / d2 * g; } } avoid(i, .2);
    } else if (st[i] === 1) { // nose in the sand
      aux[i] += (R.gauss() * 1.6 + Math.sin(time * 2.3 + seed[i] * 60) * .5) * dt * 2; face(i, aux[i], 0); vd[i] = l * .28 * (.4 + .6 * Math.max(0, Math.sin(time * 1.1 + seed[i] * 90))); pBias[i] = -.36 - .08 * Math.sin(time * 5 + seed[i] * 30); moT[i] = .5 + .5 * Math.sin(time * 14 + seed[i] * 9);
      if (chance(.95, dt)) { const r = l * .52; emit(EV.PUFF, px[i] + fx[i] * r, sand(px[i] + fx[i] * r, pz[i] + fz[i] * r), pz[i] + fz[i] * r, R.range(.35, 1) * (1 - .7 * nav.leaves(px[i], pz[i])), i); } avoid(i, .2); if (tm[i] <= 0) { if (R() < .12) { st[i] = 2; tm[i] = R.range(3, 10) / a; } else spot(i, w); }
    } else if (st[i] === 2) { face(i, aux[i], 0); vd[i] = 0; hold(i, px[i], py[i], pz[i], 0); pBias[i] = .07; if (rollK[i] <= 0 && chance(.12, dt)) rollK[i] = .5; if (tm[i] <= 0) spot(i, w); }
    else if (st[i] === 3) { // up for air
      pMax[i] = 1.25; Dx[i] = fx[i] * .3 + (tx[i] - px[i]) * .2; Dz[i] = fz[i] * .3 + (tz[i] - pz[i]) * .2; Dy[i] = 1.6; vd[i] = 6 * l; const d = nav.at(px[i], py[i] + .8, pz[i]); if (d < .3 && WY - py[i] > 1.2) { Dx[i] += nav.gx; Dz[i] += nav.gz; } if (WY - py[i] < l * .55) { st[i] = 4; tm[i] = .2; mouth[i] = 1; emit(EV.GULP, px[i] + fx[i] * l * .4, WY, pz[i] + fz[i] * l * .4, 1, i); } else if (tm[i] <= 0) { st[i] = 5; tm[i] = 9; }
    } else if (st[i] === 4) { pMax[i] = 1.1; Dx[i] = fx[i]; Dz[i] = fz[i]; Dy[i] = -.3; vd[i] = 1.4 * l; moT[i] = 1; if (tm[i] <= 0) { st[i] = 5; tm[i] = 9; const y = yaw[i] + R.range(-1, 1); tx[i] = px[i] + Math.cos(y) * 2; tz[i] = pz[i] - Math.sin(y) * 2; } }
    else { const h = py[i] - nav.ground(px[i], pz[i]); pMax[i] = clamp(h * .8, .35, 1.05); Dx[i] = clamp(tx[i] - px[i], -1, 1) * .5 + fx[i] * .3; Dz[i] = clamp(tz[i] - pz[i], -1, 1) * .5 + fz[i] * .3; Dy[i] = -clamp((h - l * .5) * .9, 0, 1.3); vd[i] = clamp(h * 1.6, 1.2, 4) * l; avoid(i, .22); if ((h < l * .62 || tm[i] <= 0) && Math.abs(pitch[i]) < .6) { st[i] = 2; tm[i] = R.range(1, 4); aux[i] = yaw[i]; ground[i] = 1; pMax[i] = .42; } }
    if (st[i] < 2 && chance(1 / 170, dt) && nav.clear(px[i], py[i] + .4, pz[i], px[i] + fx[i], WY - .4, pz[i] + fz[i]) > .22) { st[i] = 3; tm[i] = 6; tx[i] = px[i] + fx[i] * 2; tz[i] = pz[i] + fz[i] * 2; }
  }
  function spot(i, w) { st[i] = 0; tm[i] = 6; if (pickFloor(px[i], pz[i], .25, 2.4, .3, 10)) { const far = Math.hypot(w.x - px[i], w.z - pz[i]); let bx = pf.x, bz = pf.z, b = Math.hypot(bx - w.x, bz - w.z); for (let k = 0; k < (far > 1.6 ? 3 : 1); k++) if (pickFloor(px[i], pz[i], .25, 3, .3, 8)) { const d = Math.hypot(pf.x - w.x, pf.z - w.z); if (d < b) { b = d; bx = pf.x; bz = pf.z; } } tx[i] = bx; tz[i] = bz; } else { tx[i] = px[i] - fx[i] * .5; tz[i] = pz[i] - fz[i] * .5; } }
  // Dwarf cichlid territories, one per male in the tank: the first at the best cave in the front left, the second on open
  // sand in the front right where his colours show, any more wherever there is room. Females live inside one of them.
  const dens = [];
  function settle() {
    const s = sps.find(q0 => q0.mode === MODE.territory); if (!s) return; dens.length = 0; let k = 0; const near = (x, z) => { let b = 1e9, bn = { x, z }; for (const n of nav.floor) { const d = Math.hypot(n.x - x, n.z - z); if (d < b) { b = d; bn = n; } } return bn; };
    for (let i = s.start; i < s.start + s.n; i++) if (male[i]) {
      const side = dens.length % 2 ? 1 : -1, spots = []; for (const c of caves) spots.push({ ...near(c.pos.x + (c.dir?.x || 0) * .6, c.pos.z + (c.dir?.z || 0) * .6), cave: 1.2 }); for (const n of nav.floor) spots.push({ ...n, cave: 0 });
      let best = { x: side * 5, z: 1.5 }, bs = -1e9; for (const n of spots) { let q0 = n.cave + .45 * Math.min(n.z, 2.8) + .8 * Math.min(1, n.clr || 0) + .5 * (n.open ?? .5) - .25 * Math.abs(n.x - side * 5.2) - 3 * nav.softAt(n.x, sand(n.x, n.z) + .5, n.z) - (n.z < 0 ? 1.5 : 0); for (const d of dens) q0 -= 2 * Math.max(0, 8 - Math.hypot(d.x - n.x, d.z - n.z)); if (q0 > bs) { bs = q0; best = n; } } gid[i] = dens.length; dens.push({ x: best.x, z: best.z, m: i }); }
    if (!dens.length) dens.push({ x: 0, z: 1, m: -1 }); for (let i = s.start; i < s.start + s.cap; i++) if (!male[i]) gid[i] = k++ % dens.length; else if (i >= s.start + s.n) gid[i] = 0;
  }
  settle();
  function territory(i, dt) {
    const s = sps[spi[i]], sp = s.sp, l = L[i], m = male[i], den = dens[gid[i]], r = m ? 2.5 : 1.3; tm[i] -= dt; nbN = 0; moT[i] = 0; flT[i] = m ? .6 : .45; hk[i] = 0; pBias[i] = 0; ground[i] = 0; tt[i] -= dt; if (st[i] < 2 && forage(i, dt)) { avoid(i, .2); return; }
    if (st[i] === 0) { hk[i] = .7; vd[i] = 0; if (chance(.4, dt)) aux[i] = yaw[i] + R.range(-1, 1); face(i, aux[i], 0); pBias[i] = Math.sin(time * .7 + seed[i] * 33) * .08 - .04; if (tm[i] <= 0 && pickFloor(px[i], pz[i], .4, 3.2, .3, 10) && (Math.hypot(pf.x - den.x, pf.z - den.z) < r || Math.hypot(px[i] - den.x, pz[i] - den.z) > r)) { tx[i] = pf.x; tz[i] = pf.z; ty[i] = clamp(sand(pf.x, pf.z) + R.range(.2, m ? 1 : .6), 0, WY); st[i] = 1; tm[i] = 7; } }
    else if (st[i] === 1) { const far = Math.hypot(tx[i] - den.x, tz[i] - den.z) > r; if (far && Math.hypot(px[i] - den.x, pz[i] - den.z) > r * 1.3) { tx[i] = den.x; tz[i] = den.z; } const d = go(i, tx[i], ty[i], tz[i], sp.cruise * l * 2 * tempo[i] * (.5 + .5 * wake[i])); avoid(i, .24); if (d < l * .5 || tm[i] <= 0) { st[i] = 0; tm[i] = R.range(1.2, 6) / wake[i]; aux[i] = yaw[i]; hold(i, px[i], py[i], pz[i], .7); } }
    else if (st[i] === 2) { const j = other[i], dx = px[j] - px[i], dz = pz[j] - pz[i], d = Math.hypot(dx, dz) + .01; flT[i] = 1; moT[i] = .35; if (tm[i] > aux[i]) { const a = Math.atan2(-dz, dx) + (seed[i] < seed[j] ? 1.35 : -1.35); face(i, a, 0); vd[i] = d < l * 1.3 ? .15 * l : .5 * l; if (d > l * 2) go(i, px[j], py[j], pz[j], 1.6 * l); amp[i] = Math.max(amp[i], .22); } else go(i, px[j], py[j], pz[j], sp.burst * .5 * l, 2); avoid(i, .2); if (tm[i] <= 0 || d > 3) { st[i] = 1; tx[i] = den.x; tz[i] = den.z; ty[i] = sand(den.x, den.z) + .4; tm[i] = 7; cool[i] = R.range(14, 40); other[i] = -1; } }
    else { const j = other[i], home = dens[gid[i]]; Dx[i] = home.x - px[i]; Dz[i] = home.z - pz[i]; Dy[i] = -.05; const d = Math.hypot(Dx[i], Dz[i]) + .01; Dx[i] /= d; Dz[i] /= d; if (j >= 0) { const ex = px[i] - px[j], ez = pz[i] - pz[j], e = Math.hypot(ex, ez) + .01; Dx[i] += ex / e; Dz[i] += ez / e; } vd[i] = sp.burst * .5 * l; flT[i] = 0; avoid(i, .24); if (tm[i] <= 0) { st[i] = 0; tm[i] = 1; other[i] = -1; cool[i] = R.range(12, 30); hold(i, px[i], py[i], pz[i], .7); aux[i] = yaw[i]; } }
    if (m && st[i] < 2 && cool[i] <= 0 && night < .5) for (let j = s.start; j < s.start + s.cap; j++) if (act[j] && j !== i && st[j] < 2 && cool[j] <= 0 && gid[j] !== gid[i] && Math.hypot(px[j] - px[i], pz[j] - pz[i]) < 2.1 && Math.hypot(px[j] - den.x, pz[j] - den.z) < r * 1.4) { st[i] = 2; other[i] = j; tm[i] = R.range(3, 6.5); aux[i] = 1.1; if (male[j]) { st[j] = 2; other[j] = i; tm[j] = tm[i] - .9; aux[j] = 0; } else { st[j] = 3; other[j] = i; tm[j] = 1.8; } break; }
  }
  // Bristlenoses: each holds a perch (position + outward normal) and lies on it; `attached` = 1 while seated
  const seats = perches.filter(p => p?.pos && p.normal && p.pos.y < WY - .5 && Math.abs(p.pos.x) < X - .3 && Math.abs(p.pos.z) < Z - .1).map(p => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, nx: p.normal.x, ny: p.normal.y, nz: p.normal.z, wood: 1, busy: -1 }));
  // how well a seat shows from the front: turned to the viewer, and nothing between it and the glass
  const shown = p => { if (!p.wood) return p.nz < -.5 ? 1 : p.nx ? .3 : 0; const x = p.x + p.nx * .4, y = p.y + p.ny * .4, z = p.z + p.nz * .4; let s = clamp(p.nz * 1.3 + .1); if (s > 0) { const e = Math.max(z, Z - .3), k = 1 - (e - z) / (33 - z), cx = x * k, cy = 5.2 + (y - 5.2) * k; s *= clamp(nav.clear(x, y, z, cx, cy, e) * 5 + .15); for (let t = 0; t < 1; t += .2) s *= 1 - .3 * nav.softAt(lerp(x, cx, t), lerp(y, cy, t), lerp(z, e, t)); } return s; };
  if (seats.length > 160) { const st0 = seats.length / 160, k = []; for (let a = 0; a < 160; a++) k.push(seats[Math.floor(a * st0)]); seats.length = 0; seats.push(...k); }
  for (let k = 0; k < 14; k++) { const side = k % 4, a = R.range(-1, 1), y = R.range(2.2, 6); seats.push(side === 0 ? { x: X, y, z: a * 3.4, nx: -1, ny: 0, nz: 0 } : side === 1 ? { x: -X, y, z: a * 3.4, nx: 1, ny: 0, nz: 0 } : { x: a * 10, y: R.range(1.8, 5), z: side === 2 ? Z : -Z, nx: 0, ny: 0, nz: side === 2 ? -1 : 1 }); Object.assign(seats[seats.length - 1], { wood: 0, busy: -1 }); }
  for (const p of seats) p.shown = shown(p);
  const lie = { x: 1, y: 0, z: 0, fit: 0 };
  function layOn(p, l, b) { // tangent along which a body of this length lies flattest
    let ax = p.ny, ay = -p.nx, az = 0; if (Math.abs(p.nz) > .9) { ax = 1; ay = 0; az = 0; } let d = ax * p.nx + ay * p.ny + az * p.nz; ax -= d * p.nx; ay -= d * p.ny; az -= d * p.nz; d = Math.hypot(ax, ay, az) || 1; ax /= d; ay /= d; az /= d; if (Math.hypot(ax, ay, az) < .5) { ax = 1; ay = az = 0; }
    const bx = p.ny * az - p.nz * ay, by = p.nz * ax - p.nx * az, bz = p.nx * ay - p.ny * ax; lie.fit = 1e9; const ph = R() * .4;
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + ph, cx = Math.cos(a), cy = Math.sin(a), x = ax * cx + bx * cy, y = ay * cx + by * cy, z = az * cx + bz * cy; let e = 0; for (let t = -1; t <= 1; t += .5) if (t) { const r = t * l * .5, X1 = p.x + x * r + p.nx * b, Y1 = p.y + y * r + p.ny * b, Z1 = p.z + z * r + p.nz * b, q0 = p.wood ? nav.at(X1, Y1, Z1) : b; e += (q0 < b ? 2.2 : 1) * Math.abs(q0 - b); if (Math.abs(Z1) > Z - .02 && p.wood) e += 1; } e += R() * .08 + (y < -.85 ? .1 : 0); if (e < lie.fit) { lie.fit = e; lie.x = x; lie.y = y; lie.z = z; } }
    return lie.fit;
  }
  function takeSeat(i, first) {
    let best = null, bs = 1e9, bx, by, bz; for (let k = 0; k < (first ? 60 : 40); k++) { const p = R.pick(seats); if (p.busy >= 0 || seats.some(o => o.busy >= 0 && o.busy !== i && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 1.8)) continue; const d = Math.hypot(p.x - px[i], p.y - py[i], p.z - pz[i]); if (!first && (d > 6 || d < .6)) continue; const s = 1.6 * layOn(p, L[i], belly[i]) + (first ? 0 : d * .05) + (p.wood ? 0 : .45 - .8 * night) - p.shown * lerp((i - sps[spi[i]].start) % 2 ? .3 : 1, 1.4, night) + R() * .3 + (night < .5 && p.wood ? p.y * .02 : 0); if (s < bs) { bs = s; best = p; bx = lie.x; by = lie.y; bz = lie.z; } }
    if (!best) return false; for (const p of seats) if (p.busy === i) p.busy = -1; best.busy = i; tx[i] = best.x; ty[i] = best.y; tz[i] = best.z; nx[i] = best.nx; ny[i] = best.ny; nz[i] = best.nz; hx[i] = bx; hy[i] = by; hz[i] = bz; hang[i] = best.wood; aux[i] = 0; return true;
  }
  function graze(i, dt) {
    const l = L[i], sp = SPECIES[spi[i]], a = wake[i]; tm[i] -= dt; flT[i] = st[i] === 2 ? .5 : .2; hk[i] = 0; pMax[i] = .9;
    if (st[i] === 0) { moT[i] = .5 + .5 * Math.sin(time * 9 + seed[i] * 20); vd[i] = 0; if (tm[i] <= 0) { const r = R(); if (r < .55) { st[i] = 1; tm[i] = R.range(6, 30) / a; } else if (r < .8) tm[i] = R.range(5, 14); else if (takeSeat(i)) { st[i] = 2; tm[i] = 10; } } }
    else if (st[i] === 1) { moT[i] = 0; vd[i] = 0; if (tm[i] <= 0) { st[i] = R() < .8 ? 0 : 1; tm[i] = R.range(5, 16); if (R() < .3 * a && takeSeat(i)) { st[i] = 2; tm[i] = 10; } } }
    else { const gx = tx[i] + nx[i] * (belly[i] + .3), gy = ty[i] + ny[i] * (belly[i] + .3), gz = tz[i] + nz[i] * (belly[i] + .3), d = go(i, gx, gy, gz, sp.burst * .55 * l); moT[i] = 0; if (d > .8) avoid(i, .3); if (d < .3 + .2 * l || tm[i] <= -4) { st[i] = 0; tm[i] = R.range(6, 14); } }
  }
  const BRAIN = [school, station, station, cruise, bottom, territory, graze];

  // ---- escapes ---------------------------------------------------------------------------------------------------------
  function wayOut(i, a) { // a big fish covers three body lengths in a blink: take the clearest course near the wanted one
    const r = 1 + 2.4 * L[i], y = py[i] - .1; let best = a, bs = -9; for (let k = 0; k < 9; k++) { const o = (k & 1 ? 1 : -1) * ((k + 1) >> 1) * .38, c = Math.cos(a + o), n = -Math.sin(a + o), s = Math.min(1, nav.clear(px[i] + c * L[i] * .5, y, pz[i] + n * L[i] * .5, px[i] + c * r, y, pz[i] + n * r)) - Math.abs(o) * .22; if (s > bs) { bs = s; best = a + o; } } return best;
  }
  function escape(i, dx, dz, s, delay) { let a = Math.atan2(-dz, dx); if (isBig[i]) { ey[i] = wayOut(i, a); epi[i] = R.range(-.22, .12); es[i] = s; ep[i] = 1; et[i] = delay; prey[i] = -1; return; } const r = .8 + L[i], c = nav.at(px[i] + Math.cos(a) * r, py[i], pz[i] - Math.sin(a) * r); if (c < .35) { const x = Math.cos(a) + nav.gx * 1.4, z = -Math.sin(a) + nav.gz * 1.4; a = Math.atan2(-z, x); } ey[i] = a; epi[i] = clamp(R.range(-.35, .2), -.3, .3); es[i] = s; ep[i] = 1; et[i] = delay; }
  function startle(p, strength = 1, radius = 6) {
    for (let i = 0; i < N; i++) { if (!act[i] || ep[i]) continue; const dx = px[i] - p.x, dy = py[i] - p.y, dz = pz[i] - p.z, d = Math.hypot(dx, dy, dz), s = strength * NERVE[SPECIES[spi[i]].id] * (1 - night * .3) * (1 - d / radius); if (s < .12) continue; const h = Math.hypot(dx, dz) + .01, j = R.range(-.6, .6), c = Math.cos(j), n = Math.sin(j);
      if (s > .3 + seed[i] * .15) escape(i, (dx * c - dz * n) / h, (dz * c + dx * n) / h, clamp(s, 0, 1), isBig[i] ? .02 + d * .012 + R() * .025 : .03 + d * .02 + R() * .05 * (1 + L[i])); else agit[i] = Math.max(agit[i], s * 1.5); }
  }

  // ---- contact: no two bodies share water ------------------------------------------------------------------------------
  function contact(i, j) {
    const rw = hw[i] + hw[j], ky = rw / (hh[i] + hh[j]), ai = L[i] * .54 - hw[i], aj = L[j] * .54 - hw[j], m = .06 + (isBig[i] && isBig[j] ? .28 : .1) * Math.min(L[i], L[j]);
    let rx = px[i] - px[j], ry = (py[i] - py[j]) * ky, rz = pz[i] - pz[j]; const reach = ai + aj + rw + m; if (rx * rx + ry * ry + rz * rz > reach * reach) return;
    const ux1 = fx[i], uy1 = fy[i] * ky, uz1 = fz[i], ux2 = fx[j], uy2 = fy[j] * ky, uz2 = fz[j], a = ux1 * ux1 + uy1 * uy1 + uz1 * uz1, b = ux1 * ux2 + uy1 * uy2 + uz1 * uz2, c = ux2 * ux2 + uy2 * uy2 + uz2 * uz2, d = ux1 * rx + uy1 * ry + uz1 * rz, e = ux2 * rx + uy2 * ry + uz2 * rz, D = a * c - b * b;
    let s = D > 1e-5 ? clamp((b * e - c * d) / D, -ai, ai) : 0, t = clamp((b * s + e) / c, -aj, aj); s = clamp((b * t - d) / a, -ai, ai); rx += ux1 * s - ux2 * t; ry += uy1 * s - uy2 * t; rz += uz1 * s - uz2 * t;
    const l = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-5; if (l > rw + m) return; const g = 1 - Math.max(0, l - rw) / m, f = g * g * .55 + Math.max(0, rw - l) * 14, k = mode[j] === MODE.graze && qa[j] ? 1 : mode[i] === MODE.graze && qa[i] ? 0 : mass[j] / (mass[i] + mass[j]);
    let X1 = rx / l, Y1 = ry / l * .6, Z1 = rz / l; if (l < .01) { X1 = -fz[i]; Z1 = fx[i]; } ux[i] += X1 * f * k; uy[i] += Y1 * f * k; uz[i] += Z1 * f * k; ux[j] -= X1 * f * (1 - k); uy[j] -= Y1 * f * (1 - k); uz[j] -= Z1 * f * (1 - k);
  }
  function contacts() {
    ux.fill(0); uy.fill(0); uz.fill(0); for (let a = 0; a < big.length; a++) { const i = big[a]; if (!act[i]) continue; const r = L[i] * .54 + .5; for (let j = 0; j < N; j++) if (act[j] && j !== i && (!isBig[j] || j > i)) { const dx = px[j] - px[i], dz = pz[j] - pz[i], q0 = r + L[j] * .54; if (dx * dx + dz * dz < q0 * q0) contact(i, j); } }
    for (let i = 0; i < N; i++) {
      if (!act[i] || isBig[i]) continue; const x = px[i], y = py[i], z = pz[i], rr = .72, a0 = Math.max(0, ((x - rr + X) / CELL) | 0), a1 = Math.min(HX - 1, ((x + rr + X) / CELL) | 0), b0 = Math.max(0, ((y - .45) / CELL) | 0), b1 = Math.min(HY - 1, ((y + .45) / CELL) | 0), c0 = Math.max(0, ((z - rr + Z) / CELL) | 0), c1 = Math.min(HZ - 1, ((z + rr + Z) / CELL) | 0);
      for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = (c * HY + b) * HX + a; for (let o = cStart(k), e = cEnd(k); o < e; o++) { const j = order[o]; if (j > i && !isBig[j]) contact(i, j); } }
    }
  }

  // ---- swimming --------------------------------------------------------------------------------------------------------
  const COAST = .45; // seconds of straight glide that end a cichlid's fast start
  function swim(i, dt) {
    const l = L[i], s = SPECIES[spi[i]], md = mode[i], small = l < .7, loose = md === MODE.cruise || (md === MODE.school && st[i] < 2); cool[i] -= dt; if (rollK[i] > 0) rollK[i] -= dt; agit[i] = Math.max(0, agit[i] - dt * .22);
    hunger[i] = Math.min(1, hunger[i] + dt / 260); let want = vd[i], tau = tauW[i], lim = wMax[i], turn = 1, thrustA = 0, esc = ep[i], coast = false;
    if (esc) {
      et[i] -= dt; if (esc === 1 && et[i] <= 0) { ep[i] = 2; et[i] = isBig[i] ? R.range(.06, .09) : .05 + .05 * l; st[i] = md === MODE.bottom || md === MODE.graze ? st[i] : st[i] === 2 || st[i] === 3 ? 0 : st[i]; }
      else if (esc === 2 && et[i] <= 0) { ep[i] = 3; et[i] = isBig[i] ? COAST + R.range(.15, .25) : R.range(.22, .42) + .15 * l; } else if (esc === 3 && et[i] <= 0) { ep[i] = 0; cool[i] = R.range(1.6, 2.6); agit[i] = Math.min(1, es[i] * 1.1); tm[i] = Math.min(tm[i], 1.5); if (md === MODE.cruise) { tx[i] = px[i]; tz[i] = pz[i]; if (node[i] >= 0) nodes[node[i]].use--; node[i] = -1; st[i] = 0; pickNode(i); } if (md === MODE.surface || md === MODE.hover) { st[i] = 1; tm[i] = 12; } if (md === MODE.graze && !qa[i]) { st[i] = takeSeat(i) ? 2 : 0; tm[i] = 10; } }
      esc = ep[i]; if (esc >= 2) { face(i, ey[i], md === MODE.surface ? 0 : epi[i]); lim = 13 / (l + .25); tau = .018 + .03 * l; want = esc === 3 ? s.burst * l * (.45 + .55 * es[i]) : v[i]; hk[i] = 0; pBias[i] = 0; flT[i] = 0;
        if (isBig[i]) { coast = esc === 3 && et[i] < COAST; flT[i] = coast ? 0 : -.25; if (esc === 3) { avoid(i, l * .42 + .15); face(i, ey[i] + clamp(wrap(Math.atan2(-Dz[i], Dx[i]) - ey[i]), -.8, .8), epi[i]); if (coast) lim = 3 / (l + .25); } if (esc === 2) { lim = 34 / (l + .25); tau = .02; } want = coast ? 0 : s.flee * l * Math.min(1, .62 + .6 * es[i]); } }
    }
    // turning
    const h = Math.hypot(Dx[i], Dz[i]), yT = h > 1e-3 ? Math.atan2(-Dz[i], Dx[i]) : yaw[i], err = wrap(yT - yaw[i]); if (!beating[i] && !esc && md === MODE.school && v[i] > .5 * l) turn = .4; // course changes come with the tail beats
    let w = clamp(err * (.36 / tau) * turn, -lim, lim); if (!esc && v[i] < 3 * l) want *= clamp(1.3 - Math.abs(err) * (loose ? .4 : .8), loose && md === MODE.school ? .4 : .12); // turn first, then go
     if (esc === 2) w = Math.sign(err || 1) * Math.min(lim, Math.abs(err) / Math.max(et[i], dt) * .8);
    wy[i] += (w - wy[i]) * ease(1 / tau, dt); yaw[i] = wrap(yaw[i] + wy[i] * dt);
    const pm = pMax[i], climb = Math.atan2(Dy[i], h + 1e-3), pT = clamp((hk[i] > 0 && want < .1 * l ? 0 : climb * (md === MODE.surface ? .25 : md === MODE.bottom ? 1 : .72)) + pBias[i], -Math.max(pm, .4), Math.max(pm, pBias[i])), pw = clamp((pT - pitch[i]) * (.3 / tau), -lim * .6, lim * .6); wp[i] += (pw - wp[i]) * ease(1 / tau, dt); pitch[i] += wp[i] * dt;
    // thrust: beat until a little faster than wanted, glide until a little slower
    const bl = v[i] / l, gl = esc ? 0 : s.glide * (md === MODE.cruise || md === MODE.graze ? .6 : 1); beatT[i] += dt; if (want < .06 * l) { beating[i] = 0; } else if (beating[i]) { if (v[i] > want * (1 + .3 * gl) && beatT[i] > .12 + .15 * l) { beating[i] = 0; beatT[i] = 0; } } else if (v[i] < want * (1 - .55 * gl) || v[i] < want * .98 && Math.abs(err) > .7 && beatT[i] > .15) { beating[i] = 1; beatT[i] = 0; }
    if (esc === 2) v[i] = isBig[i] && et[i] < .045 ? v[i] + (want * .5 - v[i]) * ease(22, dt) : v[i] * Math.exp(-dt * 2); else if (beating[i]) { const vT = want * (1 + .55 * gl), ta = esc ? isBig[i] ? .045 : .05 + .06 * l : .1 + .28 * l, dv = (vT - v[i]) * ease(1 / ta, dt); v[i] += dv; thrustA = clamp((vT - v[i]) / (want + l * .3), 0, 1); } else { const over = v[i] > want * 1.8 + .1 * l; v[i] *= Math.exp(-dt * (isBig[i] ? 1 + .22 * Math.max(0, bl - 2) : 1) / (over ? .3 + .3 * l : .6 + 1.1 * l)); }
    const rows = md === MODE.cruise, aT = coast ? .12 : esc === 2 ? .5 : esc === 3 ? 1.4 : beating[i] ? (rows ? .06 + .5 * clamp(bl - .55, 0, 2) + .3 * thrustA * clamp(want / l - .3) : .24 + .1 * Math.min(bl, 4) + .55 * thrustA) : // cichlids row with the pectorals, the tail joins in when they hurry
       .05 + .1 * clamp(Math.abs(wy[i]) / wMax[i]);
    amp[i] += (aT - amp[i]) * ease(aT > amp[i] ? 1 / (.03 + .1 * l) : 1 / (.07 + .16 * l), dt); const hz0 = beating[i] || esc && !coast ? clamp(Math.max(bl, .5 * want / l) / .62 + .25 * s.beat, .3 * s.beat, 3 * s.beat) : .28 * s.beat * (.4 + amp[i]); phase[i] += TAU * hz0 * dt; if (phase[i] > 1e4) phase[i] -= TAU * 1500;
    // body curve: +bend curls toward local +z, i.e. a turn with falling yaw
    const bT = esc === 2 ? -Math.sign(wy[i]) * (.65 + .35 * es[i]) : clamp(-wy[i] / (wMax[i] * .85), -1, 1); bend[i] += (bT - bend[i]) * ease(esc ? 45 : 1 / (.04 + .09 * l), dt);
    const rT = clamp(-wy[i] * v[i] * .09, -.22, .22) + Math.sin(time * (.6 + seed[i] * .5) + seed[i] * 80) * .02 + (rollK[i] > 0 ? Math.sin((.5 - rollK[i]) * TAU) * .28 : 0) + (isBig[i] ? .06 * pect[i] * Math.sin(pectPh[i] + .9) : 0); roll[i] += (rT - roll[i]) * ease(rollK[i] > 0 || isBig[i] ? 16 : 5, dt);
    // slip: pectoral station keeping, contact push, water drift
    const cp = Math.cos(pitch[i]); fx[i] = Math.cos(yaw[i]) * cp; fy[i] = Math.sin(pitch[i]); fz[i] = -Math.sin(yaw[i]) * cp;
    const cap = l * .3 + .02; let gx = flow.x * flow.k * .035, gy = 0, gz = flow.z * flow.k * .035; if (hk[i] > 0) { gx = clamp((hx[i] - px[i]) * hk[i], -cap, cap); gy = clamp((hy[i] - py[i]) * hk[i], -cap, cap); gz = clamp((hz[i] - pz[i]) * hk[i], -cap, cap); }
    if (md === MODE.surface && !esc) gy = clamp((ty[i] - py[i]) * 1.5, -.25, .25); else if (!esc && !hk[i] && md !== MODE.bottom) gy += clamp(Dy[i] / (h + .4), -.8, .8) * .3 * l; // fin-assisted rise and sink
    const marg = .1 + .06 * l, r0 = hw[i] + marg, d0 = nav.at(px[i], py[i], pz[i]); let near = d0; if (d0 < r0 + .08 && ground[i] < .5) { const g = 1 - d0 / (r0 + .08); gx += nav.gx * g * .5; gy += nav.gy * g * .5; gz += nav.gz * g * .5; }
    const k = ease(7, dt); sx[i] += (gx - sx[i]) * k; sy[i] += (gy - sy[i]) * k; sz[i] += (gz - sz[i]) * k; const cu = clamp(Math.hypot(ux[i], uy[i], uz[i]), 1, 9), k2 = Math.min(cu, 1.3) / cu;
    px[i] += (fx[i] * v[i] + sx[i] + ux[i] * k2) * dt; pz[i] += (fz[i] * v[i] + sz[i] + uz[i] * k2) * dt; const b = md === MODE.bottom ? nav.ground(px[i], pz[i]) : sand(px[i], pz[i]);
    if (ground[i] > .5) { const e = .3, slope = (nav.ground(px[i] + fx[i] * e, pz[i] + fz[i] * e) - b) / e, tilt = pBias[i], yT2 = b + belly[i] + Math.max(0, -Math.sin(Math.min(0, tilt))) * l * .3 + (st[i] === 0 ? clamp(bl * .05, 0, .1) : 0); const p2 = clamp(Math.atan(slope) + tilt, -.62, .5); pitch[i] += (p2 - pitch[i]) * ease(6, dt); wp[i] = 0; const dy = (yT2 - py[i]) * ease(9, dt); py[i] += clamp(dy, -1.6 * dt, 2.5 * dt); if (py[i] < b + belly[i] * .9) py[i] = b + belly[i] * .9; }
    else py[i] += (fy[i] * v[i] + sy[i] + uy[i] * k2) * dt;
    // hard limits; the pushes above mean these are almost never felt
    const c = md === MODE.bottom && ground[i] > .5, lx = Math.abs(fx[i]) * l * .52 + hw[i] + .03, lz = Math.abs(fz[i]) * l * .52 + hw[i] + .03; if (px[i] > X - lx) px[i] = X - lx; else if (px[i] < lx - X) px[i] = lx - X; if (pz[i] > Z - lz) pz[i] = Z - lz; else if (pz[i] < lz - Z) pz[i] = lz - Z;
    // (tall fins trail, so a tilted cichlid still gets its mouth to the surface)
    const ys = Math.abs(fy[i]) * l * .5, up = Math.max(0, fy[i]) * l; if (!c) { const lo = b + Math.max(hf[i], belly[i] + ys * .8) + .04; if (py[i] < lo) py[i] += (lo - py[i]) * ease(14, dt); const hi = WY - (md === MODE.bottom ? ys * .9 : isBig[i] ? Math.max(up * .5, hf[i] * Math.sqrt(1 - fy[i] * fy[i]) - up * .65) : hf[i] + ys * .5) - .03; if (py[i] > hi) py[i] += (hi - py[i]) * ease(20, dt); }
    const nT = small ? 2 : 3; for (let t = 0; t <= nT; t++) { // nose, tail, (dorsal), centre
      const o = t === 0 ? .46 : t === 1 ? -.46 : 0, up = t === 2 && !small ? hh[i] * .8 : c ? .12 : 0, need = hw[i] + (small ? .015 : .07), d = nav.at(px[i] + fx[i] * l * o, py[i] + fy[i] * l * o + up, pz[i] + fz[i] * l * o); if (d >= need) continue; let g = need - d, ax = nav.gx, ay = nav.gy, az = nav.gz;
      if (c) { if (ay > .82) continue; const n = Math.hypot(ax, az) + .01; ax /= n; az /= n; ay = 0; g = Math.min(g, .12); } const mv = Math.min(g, (1.2 + v[i]) * dt); px[i] += ax * mv; py[i] += ay * mv; pz[i] += az * mv; if (t !== 1) { const into = -(fx[i] * ax + fy[i] * ay + fz[i] * az); if (into > 0) v[i] *= 1 - into * Math.min(1, dt * 9); }
    }
  }
  function sit(i, dt) { // a grazer on (or leaving for) its perch
    const l = L[i]; if (st[i] === 2 || ep[i] >= 2) { if (qa[i]) { qa[i] = 0; const X0 = 1 - 2 * (q[i * 4 + 1] ** 2 + q[i * 4 + 2] ** 2), Y0 = 2 * (q[i * 4] * q[i * 4 + 1] + q[i * 4 + 2] * q[i * 4 + 3]), Z0 = 2 * (q[i * 4] * q[i * 4 + 2] - q[i * 4 + 1] * q[i * 4 + 3]); yaw[i] = Math.atan2(-Z0, X0); pitch[i] = Math.asin(clamp(Y0, -1, 1)); wy[i] = wp[i] = 0; if (ep[i] >= 2) { takeSeat(i); st[i] = 2; tm[i] = 9; } } swim(i, dt); yprToQ(i, 9, dt); return; }
    cool[i] -= dt; if (ep[i] === 1) { et[i] -= dt; if (et[i] <= 0) { ep[i] = es[i] > .45 ? 2 : 0; et[i] = .09; cool[i] = 3; } }
    qa[i] = 1; hunger[i] = Math.min(1, hunger[i] + dt / 300); const rasp = st[i] === 0 ? 1 : 0; aux[i] += (rasp * Math.sin(time * .21 + seed[i] * 70) * .16 - aux[i]) * ease(.5, dt); // creeps a few cm along the bark
    let ax = hx[i], ay = hy[i], az = hz[i]; const wob = rasp * (Math.sin(time * .9 + seed[i] * 40) * .1 + Math.sin(time * .37 + seed[i] * 10) * .16), bx = ny[i] * az - nz[i] * ay, by = nz[i] * ax - nx[i] * az, bz = nx[i] * ay - ny[i] * ax; ax = ax * Math.cos(wob) + bx * Math.sin(wob); ay = ay * Math.cos(wob) + by * Math.sin(wob); az = az * Math.cos(wob) + bz * Math.sin(wob);
    const cr = aux[i] * l, gx = tx[i] + hx[i] * cr, gy = ty[i] + hy[i] * cr, gz = tz[i] + hz[i] * cr; let lift = belly[i]; if (hang[i]) { const d = nav.at(gx + nx[i] * lift, gy + ny[i] * lift, gz + nz[i] * lift); lift += clamp(lift - d, -.06, .08); }
    const k = ease(5, dt), ox = px[i], oy0 = py[i], oz = pz[i]; let mx = (gx + nx[i] * lift - ox) * k, my = (gy + ny[i] * lift - oy0) * k, mz = (gz + nz[i] * lift - oz) * k; const mm = Math.hypot(mx, my, mz), cap = 1.6 * dt; if (mm > cap) { mx *= cap / mm; my *= cap / mm; mz *= cap / mm; } px[i] += mx; py[i] += my; pz[i] += mz;
    v[i] = 0; amp[i] += (.04 + rasp * .05 - amp[i]) * ease(4, dt); phase[i] += dt * 2.2; bend[i] += (-wob * 1.1 - bend[i]) * ease(4, dt); fx[i] = ax; fy[i] = ay; fz[i] = az;
    // basis: x = tangent, y = normal, z = x cross y
    const zx = ay * nz[i] - az * ny[i], zy = az * nx[i] - ax * nz[i], zz = ax * ny[i] - ay * nx[i]; matToQ(ax, ay, az, nx[i], ny[i], nz[i], zx, zy, zz); slerpTo(i, ease(5, dt));
  }
  let ta = 0, tb = 0, tc = 0, td = 1;
  function matToQ(a, b, c, d, e, f, g, h, k) { const t = a + e + k; if (t > 0) { const s = Math.sqrt(t + 1) * 2; td = s / 4; ta = (f - h) / s; tb = (g - c) / s; tc = (b - d) / s; } else if (a > e && a > k) { const s = Math.sqrt(1 + a - e - k) * 2; td = (f - h) / s; ta = s / 4; tb = (d + b) / s; tc = (g + c) / s; } else if (e > k) { const s = Math.sqrt(1 + e - a - k) * 2; td = (g - c) / s; ta = (d + b) / s; tb = s / 4; tc = (h + f) / s; } else { const s = Math.sqrt(1 + k - a - e) * 2; td = (b - d) / s; ta = (g + c) / s; tb = (h + f) / s; tc = s / 4; } }
  function slerpTo(i, k) { const o = i * 4, s = q[o] * ta + q[o + 1] * tb + q[o + 2] * tc + q[o + 3] * td < 0 ? -1 : 1; q[o] += (ta * s - q[o]) * k; q[o + 1] += (tb * s - q[o + 1]) * k; q[o + 2] += (tc * s - q[o + 2]) * k; q[o + 3] += (td * s - q[o + 3]) * k; const n = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1; q[o] /= n; q[o + 1] /= n; q[o + 2] /= n; q[o + 3] /= n; }
  function ypr(i) { const a = yaw[i] / 2, b = pitch[i] / 2, c = roll[i] / 2, s1 = Math.sin(a), c1 = Math.cos(a), s2 = Math.sin(b), c2 = Math.cos(b), s3 = Math.sin(c), c3 = Math.cos(c), x = s1 * s2, y = s1 * c2, z = c1 * s2, w = c1 * c2; ta = w * s3 + x * c3; tb = y * c3 + z * s3; tc = z * c3 - y * s3; td = w * c3 - x * s3; }
  function yprToQ(i, rate, dt) { ypr(i); slerpTo(i, ease(rate, dt)); }

  // ---- step ------------------------------------------------------------------------------------------------------------
  function sub(dt) {
    time += dt; night = 1 - smooth(.06, .4, day()); buildHash(); stepWalkers(dt);
    listFood(); if (food) { food.claim.fill(0); for (let i = 0; i < N; i++) if (prey[i] >= 0 && act[i] ) food.claim[prey[i]] += mode[i] === MODE.cruise ? 4 : 1; }
    contacts();
    for (let i = 0; i < N; i++) {
      if (!act[i]) continue; const nocturnal = mode[i] === MODE.bottom || mode[i] === MODE.graze, aT = nocturnal ? lerp(.7, 1.25, night) : lerp(1, .32, night); wake[i] += (aT - wake[i]) * ease((.03 + .09 * seed[i]) * (aT > wake[i] ? 1 : 1.6), dt);
      const pt = night * (mode[i] === MODE.school || mode[i] === MODE.hover || mode[i] === MODE.surface ? .7 + .3 * seed[i] : .35 + .2 * seed[i]); pale[i] += (pt - pale[i]) * ease(.05 + .05 * seed[i], dt);
      next[i] -= dt; if (next[i] <= 0) { const T = mode[i] === MODE.graze ? .2 : .085 + .03 * seed[i], el = Math.min(T - next[i], .25); next[i] = T; if (ep[i] < 2) BRAIN[mode[i]](i, el); }
      if (mode[i] === MODE.graze) sit(i, dt); else swim(i, dt);
      const bl = v[i] / L[i], hov = clamp(1 - bl / 1.1), md = mode[i], pT = md === MODE.graze && qa[i] ? .7 : md === MODE.bottom && st[i] === 2 ? .75 : ep[i] >= 2 ? 0 : .12 + hov * (md === MODE.surface ? .85 : .7) + (md === MODE.cruise ? .15 : 0);
      pect[i] += (clamp(pT) - pect[i]) * ease(ep[i] >= 2 ? 24 : 6, dt); const pr = md === MODE.graze || (md === MODE.bottom && st[i] === 2) ? .3 : md === MODE.surface || md === MODE.hover ? 6.5 : md === MODE.cruise ? 1.5 + 1.2 * clamp(bl * 1.5) : 4.2; pectPh[i] += TAU * pr * (.35 + .65 * hov) * (.85 + .3 * seed[i]) * dt; if (pectPh[i] > 1e4) pectPh[i] -= TAU * 1500;
      flare[i] += (flT[i] - flare[i]) * ease(ep[i] >= 2 && isBig[i] ? 22 : flT[i] > .8 ? 6 : 3, dt); mouth[i] += (moT[i] - mouth[i]) * ease(14, dt);
    }
  }
  const fish = []; for (let i = 0; i < N; i++) fish.push({ sp: SPECIES[spi[i]], id: i, pos: null, quat: null, size: size(i), phase: 0, amp: 0, bend: 0, pect: 0, pectPhase: 0, flare: 0, mouth: 0, pale: 0, seed: seed[i], sex: male[i] ? 'm' : 'f' });
  function publish() { for (let i = 0; i < N; i++) { const f = fish[i]; if (!act[i] || !f.pos) continue; f.pos.set(px[i], py[i], pz[i]); if (mode[i] !== MODE.graze) { ypr(i); f.quat.set(ta, tb, tc, td); } else f.quat.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); f.phase = phase[i]; f.amp = amp[i]; f.bend = bend[i]; f.pect = pect[i]; f.pectPhase = pectPh[i]; f.flare = flare[i]; f.mouth = mouth[i]; f.pale = pale[i]; } }

  // ---- first positions -------------------------------------------------------------------------------------------------
  function place(i) {
    const s = sps[spi[i]], md = s.mode; let x = 0, y = 4, z = 0;
    if (md === MODE.school) { const w = s.walkers[gid[i]]; for (let k = 0; k < 30; k++) { x = clamp(w.x + R.gauss() * .9, -X + .5, X - .5); y = clamp(w.y + R.gauss() * .4, 1.5, WY - .5); z = clamp(w.z + R.gauss() * .6, -Z + .4, Z - .4); if (nav.at(x, y, z) > .25) break; } }
    else if (md === MODE.surface || md === MODE.hover) { const p = post(s); tx[i] = 99; relocate(i, p.x, p.z, p.r); if (tx[i] > 90) { tx[i] = p.x; ty[i] = zoneY(i, s.sp.zone[0]); tz[i] = p.z; } x = tx[i]; y = ty[i]; z = tz[i]; gid[i] = p.k & 255; node[i] = 1; st[i] = 0; tm[i] = R.range(1, 9); }
    else if (md === MODE.cruise) { let b = -1e9, n0 = 0; for (let k = 0; k < nodes.length; k++) { const n = nodes[k], c = R() - 8 * (Math.max(0, s.sp.zone[0] - n.frac) + Math.max(0, n.frac - s.sp.zone[1])) - (n.clr < L[i] * .55 + .1 ? 9 : 0) - n.use * 3 + 2 * berth(i, n); let o = 0; for (const j of big) if (j !== i && act[j] && Math.hypot(n.x - px[j], n.y - py[j], n.z - pz[j]) < (L[i] + L[j]) * .6) o = 1; if (c - o * 5 > b) { b = c - o * 5; n0 = k; } } x = nodes[n0]?.x || 0; y = nodes[n0]?.y || 4; z = nodes[n0]?.z || 0; px[i] = x; py[i] = y; pz[i] = z; if (nodes.length) set(i, n0); st[i] = 1; tm[i] = R.range(0, 7); other[i] = mate(i); hold(i, x, y, z, .5); aux[i] = R() < .5 ? R.range(-.6, .6) : PI + R.range(-.6, .6); yaw[i] = aux[i]; }
    else if (md === MODE.bottom) { const w = s.walkers[gid[i]]; if (!w.home) pickGround(w); pf.x = w.x; pf.z = w.z; pickFloor(w.x, w.z, .2, 1.8, .3, 20); x = pf.x; z = pf.z; y = nav.ground(x, z) + belly[i]; st[i] = 1; tm[i] = R() * 4; }
    else if (md === MODE.territory) { const d = dens[gid[i]]; pf.x = d.x; pf.z = d.z; pickFloor(d.x, d.z, .2, 1.8, .3, 20); x = pf.x; z = pf.z; y = sand(x, z) + .5; st[i] = 0; tm[i] = R() * 4; hold(i, x, y, z, .6); }
    else { px[i] = 0; py[i] = 2; pz[i] = 0; if (takeSeat(i, true)) { x = tx[i] + nx[i] * belly[i]; y = ty[i] + ny[i] * belly[i]; z = tz[i] + nz[i] * belly[i]; } st[i] = 0; tm[i] = R.range(3, 14); }
    px[i] = x; py[i] = y; pz[i] = z; if (md !== MODE.cruise) yaw[i] = R.range(-PI, PI); fx[i] = Math.cos(yaw[i]); fz[i] = -Math.sin(yaw[i]); fy[i] = 0; const n = 1 - smooth(.06, .4, day()); pale[i] = n * (md < 3 ? .85 : .45); wake[i] = md === MODE.bottom || md === MODE.graze ? lerp(.7, 1.25, n) : lerp(1, .32, n); q[i * 4 + 3] = 1; q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = 0;
    if (md === MODE.graze) { const zx = hy[i] * nz[i] - hz[i] * ny[i], zy = hz[i] * nx[i] - hx[i] * nz[i], zz = hx[i] * ny[i] - hy[i] * nx[i]; matToQ(hx[i], hy[i], hz[i], nx[i], ny[i], nz[i], zx, zy, zz); slerpTo(i, 1); qa[i] = 1; }
  }
  night = 1 - smooth(.06, .4, day()); for (let i = 0; i < N; i++) if (act[i]) place(i);

  return {
    N, fish, ev, nav, walkers, seats,
    raw: { px, py, pz, yaw, pitch, roll, v, wy, sx, sy, sz, ux, uy, uz, fx, fy, fz, L, hw, hh, spi, act, mode, st, ep, hunger, aware, amp, phase, bend, pale, wake, gid, prey, agit, beating, tx, ty, tz, node, attached: qa },
    get night() { return night; }, set food(f) { food = f; }, startle, splash,
    /** advance; long steps are cut so the motion does not depend on frame rate */
    update(dt) { ev.n = 0; if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt * 31 - 1e-6)), h = dt / n; for (let k = 0; k < n; k++) sub(h); publish(); },
    setCounts(c) { for (const s of sps) s.n = Math.min(s.cap, c[s.sp.id]); settle(); for (const s of sps) { for (let k = 0; k < s.cap; k++) { const i = s.start + k, on = k < s.n ? 1 : 0; if (on && !act[i]) { act[i] = 1; place(i); } else if (!on && act[i]) { act[i] = 0; if (s.mode === MODE.cruise && node[i] >= 0) { nodes[node[i]].use--; node[i] = -1; } for (const p of seats) if (p.busy === i) p.busy = -1; } } } publish(); },
    /** real belly depth (in standard lengths) once the model is known, so sand and wood contact is exact */
    setBelly(id, b) { const s = sps.find(o => o.sp.id === id); for (let i = s.start; i < s.start + s.cap; i++) belly[i] = b * L[i]; },
    slice: id => { const s = sps.find(o => o.sp.id === id); return [s.start, s.start + s.n]; },
  };
}
