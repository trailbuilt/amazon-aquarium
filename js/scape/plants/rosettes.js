// Sword plants (rosettes of individually shaped blades) and the Helanthium chain-sword lawn.
import { clamp, lerp, smooth, noise3 } from '../../core/util.js';
import { grow, tube } from './geo.js';
import { KIND } from './materials.js';

// blade outline exponents: w(v) ~ v^a (1-v)^b; h = leaf height units, hw = blade half width, pet = petiole fraction
const SPEC = {
  sword: { kind: KIND.sword, a: .78, b: .92, hw: [.155, .235], pet: .36, wave: .036, waves: [3, 6], elev: [86, 33], droop: [.45, 1.45], fold: .18 },
  red:   { kind: KIND.red,   a: .85, b: 1.05, hw: [.085, .135], pet: .30, wave: .030, waves: [4, 7], elev: [84, 28], droop: [.5, 1.6], fold: .12 },
  low:   { kind: KIND.low,   a: .30, b: .72, hw: [.27, .38], pet: .42, wave: .035, waves: [2, 4], elev: [62, 16], droop: [.25, .8], fold: .10 },
};
const EDGE = [-1, -.74, -.36, 0, .36, .74, 1]; // columns crowd toward the ruffled margin
const peak = (a, b) => { const v = a / (a + b); return Math.pow(v, a) * Math.pow(1 - v, b); };

export function rosette(g, pearls, env, r, { x, z, size, leaves, type, health = 1, lean = [0, 0] }) {
  const sp = SPEC[type], y0 = env.sand(x, z), phase = r() * 6.28, az0 = r() * 6.28, pk = peak(sp.a, sp.b);
  for (let i = 0; i < leaves; i++) {
    const rank = (i + .5) / leaves, az = az0 + i * 2.39996 + r.range(-.25, .25), young = 1 - smooth(0, .22, rank), len = size * (lerp(.52, 1, smooth(0, .4, rank)) - .24 * smooth(.6, 1, rank)) * r.range(.86, 1.08);
    const el = lerp(sp.elev[0], sp.elev[1], Math.pow(rank, .85)) * Math.PI / 180 + r.range(-.13, .13), drp = lerp(sp.droop[0], sp.droop[1], rank) * r.range(.65, 1.3) / len;
    const age = clamp(rank < .16 ? rank * .9 : .22 + .42 * rank + r.range(-.08, .08) + (rank > .7 && r() < .30 / health ? r.range(.12, .40) : 0)), seed = r(), fold = sp.fold * r.range(.4, 1.5) + young * .35;
    const d = [Math.cos(az) * Math.cos(el) + lean[0] * .3, Math.sin(el), Math.sin(az) * Math.cos(el) + lean[1] * .3], cr = .05 + rank * .07, nv = type === 'low' ? 34 : 44;
    const c = grow(env, [x + Math.cos(az) * cr, y0 - .06, z + Math.sin(az) * cr], d, len, nv, { bend: drp, late: 1.1, wander: .28, seed: seed * 40, ceil: 8.75, roll: r.range(-.22, .22), twist: r.gauss() * .38 });
    const pet = sp.pet * r.range(.85, 1.12), ph = phase + r.range(-.7, .7), tip = .10 + .05 * size, pr = .030 + .006 * size, occ = lerp(.75, 1, rank), sway = (t, o) => { o[0] = tip * t * t; o[1] = ph; o[2] = .012 * t; o[3] = t; };
    tube(g, c, 0, pet + .05, 9, 6, t => lerp(pr * 1.25, pr * .55, clamp(t / pet)), sway, (t, o) => { o[0] = age; o[1] = lerp(.55, 1, smooth(0, .3, t)) * occ; o[2] = seed; o[3] = sp.kind; }, .75);
    // blade
    const hw = r.range(...sp.hw) * (.55 + .45 * smooth(.02, .3, rank)) * (size / (type === 'low' ? 1.5 : 4)) ** .5, nw = r.range(...sp.waves), wa = sp.wave * r.range(.35, 1.5) * (1 + age * .5), p1 = r() * 6.28, p2 = r() * 6.28, p3 = r() * 6.28, curl = r.gauss() * .10, nu = 6;
    const p = [0, 0, 0], s = [0, 0, 0], n = [0, 0, 0], k = c.n - Math.floor(pet * c.n), t0 = pet; let W = 0, t = 0, v = 0, bend = 0;
    g.grid(nu, k, (iu, jv) => {
      const u = EDGE[iu], au = Math.abs(u);
      if (iu === 0) { v = jv / k; t = t0 + (1 - t0) * v; const q = clamp(v, .004, .9985); W = Math.max(.012, hw * Math.pow(q, sp.a) * Math.pow(1 - q, sp.b) / pk); c.at(c.P, t, p); c.at(c.S, t, s); c.at(c.N, t, n); bend = 1 + noise3(v * 9, seed * 50, 1.7) * .10; }
      const side = u < 0 ? p1 : p2, env1 = Math.sin(Math.PI * clamp(v * 1.02)) ** .6, ruff = Math.sin(v * nw * 6.283 + side + Math.sin(v * 9 + p3) * .9) * wa * au ** 2.4 * env1 + Math.sin(v * nw * 2.3 + p3) * wa * .55 * u * env1;
      const w = u * W * (bend + .035 * noise3(v * 26, u > 0 ? 3 : 9, seed * 60) * au), lift = fold * au * W + curl * u * u * W * 2 - Math.exp(-u * u * 90) * .012 + ruff;
      g.vert(p[0] + s[0] * w + n[0] * lift, p[1] + s[1] * w + n[1] * lift, p[2] + s[2] * w + n[2] * lift, 0, 1, 0, u, v, tip * t * t, ph, .012 * t + .010 * au * v, t, age, occ * lerp(.62, 1, smooth(0, .4, v)), seed, sp.kind);
    });
    if (pearls && rank > .1 && rank < .7 && r() < .3) for (let q = 0, m = r.int(5, 22); q < m; q++) {
      const v1 = r.range(.15, .97), u1 = r() < .6 ? Math.sign(r() - .5) * r.range(.75, 1) : r.range(-.9, .9), t1 = t0 + (1 - t0) * v1; c.at(c.P, t1, p); c.at(c.S, t1, s); c.at(c.N, t1, n);
      const W1 = hw * v1 ** sp.a * (1 - v1) ** sp.b / pk * u1, up = n[1] < 0 ? -1 : 1, R = r.range(.005, .014); pearls.push([p[0] + s[0] * W1 + n[0] * (fold * Math.abs(W1) + up * R * .7), p[1] + s[1] * W1 + n[1] * (fold * Math.abs(W1) + up * R * .7), p[2] + s[2] * W1 + n[2] * (fold * Math.abs(W1) + up * R * .7), R, tip * t1 * t1, ph, t1, seed]);
    }
  }
}

/** Chain-sword lawn: runner chains crawl over the sand inside a patch, dropping a small tuft every few centimetres. */
export function lawn(g, env, r, { x, z, rx, rz, tufts, tall = .75 }) {
  let made = 0, guard = 0;
  while (made < tufts && guard++ < 400) {
    const a0 = r() * 6.28, q0 = Math.sqrt(r()) * .8; let px = x + Math.cos(a0) * rx * q0, pz = z + Math.sin(a0) * rz * q0, dir = r() * 6.28, last = null;
    for (let k = 0, m = r.int(5, 14); k < m && made < tufts; k++) {
      const e = ((px - x) / rx) ** 2 + ((pz - z) / rz) ** 2 + noise3(px * .9, 2.2, pz * .9) * .7; if (e > 1.05 || Math.abs(pz) > 4.45 || Math.abs(px) > 11.85) break;
      if (env.clear(px, pz, .22) > .1) {
        if (last) { const y = (i, a) => env.sand(...a) + .012 + Math.sin(i * Math.PI) * .03, L = Math.hypot(px - last[0], pz - last[1]); const c = grow({ ...env, sdf: () => 9 }, [last[0], y(0, last), last[1]], [px - last[0], .12, pz - last[1]], L, 4, { bend: .24 / L, late: 0 }); tube(g, c, 0, 1, 4, 4, () => .011, (t, o) => o.fill(0), (t, o) => { o[0] = .4; o[1] = .8; o[2] = .3; o[3] = KIND.runner; }); }
        tuft(g, env, r, px, pz, tall * r.range(.7, 1.15) * lerp(1, .55, clamp(e))); made++; last = [px, pz];
      }
      dir += r.range(-.5, .5); const st = r.range(.26, .5); px += Math.cos(dir) * st; pz += Math.sin(dir) * st;
    }
  }
}
function tuft(g, env, r, x, z, h) {
  const y0 = env.sand(x, z), n = r.int(7, 13), a0 = r() * 6.28, free = { ...env, sdf: () => 9 }, p = [0, 0, 0], s = [0, 0, 0], q = [0, 0, 0], base = r() * .12;
  for (let i = 0; i < n; i++) {
    const rank = i / n, az = a0 + i * 2.4 + r.range(-.4, .4), el = lerp(1.42, .62, rank ** 1.2) + r.range(-.15, .15), len = h * r.range(.65, 1.15) * lerp(.8, 1, smooth(0, .4, rank)), hw = r.range(.0085, .0145), age = clamp(.05 + rank * .4 + base + (rank > .7 && r() < .22 ? .4 : 0)), seed = r(), nv = 6;
    const c = grow(free, [x + Math.cos(az) * .02, y0 - .03, z + Math.sin(az) * .02], [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], len, nv, { bend: r.range(.4, 1.3) / len, late: 1, seed, roll: r.range(-.4, .4), twist: r.gauss() * .7 });
    g.grid(2, nv, (iu, jv) => { const u = iu - 1, t = jv / nv, w = u * hw * (.55 + .45 * Math.min(1, t * 5)) * (1 - t ** 3 * .96); if (iu === 0) { c.at(c.P, t, p); c.at(c.S, t, s); c.at(c.N, t, q); } const l = Math.abs(u) * hw * .35;
      g.vert(p[0] + s[0] * w + q[0] * l, p[1] + s[1] * w + q[1] * l, p[2] + s[2] * w + q[2] * l, 0, 1, 0, u, t, .09 * h * t * t, x * 1.1 + z * .7 + seed * .7, 0, t, age, lerp(.42, 1, smooth(0, .6, t)), seed, KIND.grass); });
  }
}
