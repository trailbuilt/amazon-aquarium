// Limnobium and Salvinia rafts with their hanging roots.
import { clamp, lerp, smooth, noise3 } from '../../core/util.js';
import { grow, tube } from './geo.js';

const Y = 8.95, free = { sdf: () => 9 };
/** Hanging root ribbon. The vertex shader turns it to the viewer. Rafts only list their roots; plants.js emits them back to front. column: atlas column of the root map. */
export function root(g, r, { x, y, z, len, hw, column, age, cx, cz, ph, spread = .25, az = r() * 6.28, sway = .28 }) {
  const n = 11, c = grow(free, [x, y, z], [Math.cos(az) * spread, -1, Math.sin(az) * spread], len, n, { bend: .25 / len, late: 0, wander: 2.4, margin: 0, seed: r() * 90 }), sd = r();
  const b = g.n; for (let j = 0; j <= n; j++) for (let i = 0; i < 2; i++) { const t = j / n, k = j * 3; g.vert(c.P[k], c.P[k + 1], c.P[k + 2], c.T[k], c.T[k + 1], c.T[k + 2], i * 2 - 1, t, cx, cz, ph, sway * t ** 1.4 * Math.min(1.6, len), hw * (.7 + .3 * t), column, age, sd); }
  for (let j = 0; j < n; j++) { const q = b + j * 2; g.tri(q, q + 1, q + 3); g.tri(q, q + 3, q + 2); }
}

export function limnobium(g, roots, r, { x, z, R, cx, cz, ph, leaves }) {
  const a0 = r() * 6.28, H = [0, 0, 0, 0], crowd = r();
  for (let i = 0; i < leaves; i++) {
    const rank = i / leaves, a = a0 + i * 2.39996 + r.range(-.3, .3), s = R * lerp(.55, 1, smooth(0, .35, rank)) * r.range(.82, 1.1), dist = s * lerp(.55, 1.45, rank) * r.range(.9, 1.1), up = (rank < .3 ? r.range(.02, .16) * crowd : 0) + (r() < .08 ? .12 : 0) + (1 - rank) * .022, age = clamp(rank * .7 + (rank > .7 && r() < .22 ? .32 : 0)), seed = r(), occ = rank < .2 ? .9 : 1;
    const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist, tilt = r.range(-.10, .10) + up * 1.4, th = a + r.range(-.4, .4), ct = Math.cos(th), st = Math.sin(th), el = r.range(.88, 1.08), sw = r.range(-.35, .35), nr = 4, na = 18, wob = r() * 9;
    const pt = (rho, ph2, side) => { // local: +u away from the crown; notch at the petiole
      const notch = 1 - .30 * Math.exp(-((Math.PI - Math.abs(ph2)) ** 2) / .11), rr = rho * notch * (1 + .03 * Math.sin(ph2 * 3 + wob)), lx = Math.cos(ph2) * rr * s * el, lz = Math.sin(ph2) * rr * s, q = rho * rho;
      const dome = (1 - q) * .035 * s / .24, bot = -(1 - q * q) * .050 * s / .24 * (1 - .35 * rho) - .008, cup = q * .022 * Math.sin(ph2 * 2 + wob) + sw * lx * .06, h = .013 + up + lx * tilt * .6 + cup + (side ? bot : dome);
      return [px + lx * ct - lz * st, Y + h, pz + lx * st + lz * ct, lz / s, lx / s / el];
    };
    for (let side = 0; side < 2; side++) g.grid(na, nr, (iu, jv) => { const f = iu / na * 6.28318 - Math.PI, q = pt(jv / nr, side ? -f : f, side); g.vert(q[0], q[1], q[2], 0, 1, 0, q[3], q[4], cx, cz, ph, side, age, occ * (side ? .95 : 1), seed, 0); }, true);
    const L = Math.hypot(px - x, pz - z) * .8; if (L > .05) { const c = grow(free, [x, Y - .05, z], [Math.cos(a), .1 + up * 1.5, Math.sin(a)], L, 3, { bend: .1, margin: 0 }); tube(g, c, 0, 1, 3, 4, () => .016, (t, o) => { o[0] = cx; o[1] = cz; o[2] = ph; o[3] = 1; }, (t, o) => { o[0] = .3; o[1] = .8; o[2] = .5; o[3] = 0; }); }
  }
  const n = r.int(10, 19), big = r.range(.55, 1.2), old = r() ** 1.4;
  for (let i = 0; i < n; i++) { const a = r() * 6.28, len = lerp(.35, 1.8, r() ** 1.7) * big; roots.push({ x: x + Math.cos(a) * .05, y: Y - .05, z: z + Math.sin(a) * .05, len, hw: r.range(.045, .10), column: r() < .25 ? 2 : r.int(0, 1), age: clamp(old * .8 + r.range(-.15, .25)), cx, cz, ph, az: a, spread: r.range(.02, .34) }); }
}

/** Salvinia: a branching rhizome, a folded leaf pair at each node, and a brown divided "root" leaf below. */
export function salvinia(g, roots, r, { x, z, nodes, cx, cz, ph, az = r() * 6.28, open }) {
  const run = (px, pz, dir, n, kids) => {
    for (let k = 0; k < n; k++) {
      const st = r.range(.095, .13), nx = px + Math.cos(dir) * st, nz = pz + Math.sin(dir) * st; if (!open(nx, nz)) return;
      const c = grow(free, [px, Y - .025, pz], [Math.cos(dir), 0, Math.sin(dir)], st, 1, { margin: 0 }); tube(g, c, 0, 1, 1, 3, () => .008, (t, o) => { o[0] = cx; o[1] = cz; o[2] = ph; o[3] = 1; }, (t, o) => { o[0] = .5; o[1] = .8; o[2] = .5; o[3] = 1; });
      px = nx; pz = nz; const young = smooth(n - 3, n, k), age = clamp(lerp(.65, .05, k / n) + r.range(-.12, .12) + (r() < .05 ? .4 : 0)), s0 = lerp(.095, .045, young) * r.range(.85, 1.15);
      for (let q = -1; q <= 1; q += 2) {
        const a = dir + q * r.range(1.1, 1.5), ca = Math.cos(a), sa = Math.sin(a), L = s0 * 1.12, W = s0 * .92, fold = lerp(.20, .75, young) + r.range(-.05, .2), tl = r.range(-.03, .16), seed = r(), nu = 4, nv = 7;
        g.grid(nu, nv, (iu, jv) => { const u = iu / nu * 2 - 1, v = jv / nv, e = Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) ** .82, w = u * e * W, l = v * 2 * L, h = Math.abs(w) * fold - (1 - Math.abs(u)) * .008 + l * tl - Math.sin(v * 3.14) * .010 - .010; g.vert(px + ca * l - sa * w, Y + .006 + h, pz + sa * l + ca * w, 0, 1, 0, u * e, 2 * v - 1, cx, cz, ph, 0, age, .95, seed, 1); });
      }
      if (k % 2 === 0 || r() < .5) for (let q = 0, m = r.int(1, 2); q < m; q++) roots.push({ x: px, y: Y - .03, z: pz, len: r.range(.2, .55) * lerp(1, .5, young), hw: r.range(.05, .085), column: 3, age: r(), cx, cz, ph, spread: .4, sway: .12 });
      if (kids > 0 && k > 1 && r() < .32) { kids--; run(px, pz, dir + (r() < .5 ? -1 : 1) * r.range(.7, 1.1), Math.max(2, Math.round((n - k) * .8)), 0); }
      dir += r.range(-.28, .28);
    }
  };
  run(x, z, az, nodes, 3);
}

/** Where floaters may lie: soft-edged drifts at the back and sides with clear lanes between. Returns 0..1. */
export function floatField(x, z) {
  const side = smooth(1.5, 9, Math.abs(x + .8)), back = smooth(3.4, -3.2, z), n = noise3(x * .28 + 4.2, 1.5, z * .42 + 8.8) + .45 * noise3(x * .8, 7.5, z * .9);
  return clamp(.5 + n * 1.5 + (side * .55 + back * .45) - .92) * smooth(-.25, .12, noise3(x * .42 + 1.7, 3.3, 5.1));
}
