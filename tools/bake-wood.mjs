// Bakes the driftwood: root skeleton -> smooth-union SDF with grain displacement -> surface nets -> assets/wood.bin.
// node tools/bake-wood.mjs [cell=0.036] [thousand triangles=300] [out=assets/wood.bin]      (reader: js/scape/hardscape.js loadWood()); takes over a minute
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, c, next) => next(url, url.includes('/js/') && !url.includes('node_modules') ? { ...c, format: 'module' } : c) }); // package.json says commonjs; the app is ES modules
const { TANK } = await import('../js/config.js'), { noise3, makeRng, clamp, lerp, smooth } = await import('../js/core/util.js'), { sandBase } = await import('../js/scape/substrate.js');

const CELL = +process.argv[2] || .036, out = path.resolve(process.argv[4] || path.join(path.dirname(fileURLToPath(import.meta.url)), "../assets/wood.bin"));
const T0 = performance.now(), log = (...a) => console.log(((performance.now() - T0) / 1000).toFixed(1) + 's', ...a);
const V = (x, y, z) => new THREE.Vector3(x, y, z), rng = makeRng(771204);

// ---------- skeleton ----------
// Hand-placed structural roots, [x, y, z, radius]. h(d) = sand level + d.
const h = d => (x, z) => sandBase(x, z) + d;
const HERO = {
  trunk: [[-10.3, 9.75, -3.5, .98], [-9.3, 8.7, -3.15, 1.04], [-7.9, 7.6, -2.6, 1.1], [-6.3, 6.75, -1.9, 1.2], [-4.9, 5.85, -1.35, 1.2], [-3.75, 4.6, -1.0, .92], [-3.0, 3.1, -1.05, .7], [-2.2, 1.9, -.75, .54], [-1.3, h(-.1), -.1, .4], [-.5, h(-.7), .5, .3]],
  sweep: [[-5.4, 6.1, -1.5, .7], [-3.8, 6.25, -.7, .66], [-1.9, 5.75, .0, .55], [-.2, 4.65, .35, .47], [1.1, 3.15, .35, .41], [2.35, 1.95, .75, .34], [3.8, h(.18), 1.45, .26], [5.3, h(.02), 1.75, .18], [6.7, h(-.1), 2.35, .1]],
  front: [[-5.5, 6.3, -1.4, .7], [-5.0, 5.6, .05, .64], [-4.15, 4.35, 1.05, .54], [-4.1, 2.95, 1.65, .47], [-4.6, 1.75, 2.15, .41], [-4.1, h(.1), 2.95, .3], [-2.9, h(-.02), 3.35, .2], [-1.8, h(-.3), 3.5, .12]],
  left: [[-7.4, 7.2, -2.2, .7], [-8.5, 6.2, -1.1, .62], [-8.75, 4.7, -.25, .54], [-9.55, 3.2, .15, .46], [-9.75, 1.95, .95, .38], [-10.4, h(.1), 1.75, .29], [-11.1, h(-.2), 2.6, .18]],
  mid: [[-6.6, 6.7, -1.6, .6], [-6.95, 5.7, -.1, .54], [-6.55, 4.3, .75, .45], [-7.1, 2.85, 1.25, .39], [-7.5, 1.75, 2.0, .33], [-7.05, h(.08), 2.85, .24], [-7.6, h(-.1), 3.6, .15]],
  rear: [[-6.2, 6.4, -2.2, .62], [-6.5, 4.9, -3.0, .52], [-7.4, 3.4, -3.2, .45], [-7.7, 2.2, -2.8, .4], [-8.6, h(-.1), -2.5, .32], [-9.6, h(-.6), -2.4, .25]],
  back: [[-4.0, 5.0, -1.2, .66], [-2.6, 4.75, -2.2, .52], [-1.1, 3.75, -2.75, .43], [.0, 2.7, -2.65, .37], [1.3, 2.0, -3.05, .3], [2.7, h(.12), -2.85, .22], [4.0, h(-.2), -2.9, .13]],
  limb: [[-5.9, 6.7, -2.0, .56], [-4.4, 7.5, -2.35, .45], [-2.9, 7.75, -2.75, .38], [-1.35, 8.25, -2.8, .3], [.15, 8.05, -2.55, .23], [1.45, 8.3, -2.6, .15], [2.3, 8.05, -2.45, .08]],
  under: [[-10.6, h(-.4), -1.0, .3], [-8.8, 2.35, -.75, .36], [-6.9, 2.5, -.3, .4], [-5.2, 2.05, .35, .38], [-3.2, 1.75, .75, .33], [-1.4, h(.25), 1.5, .26], [.1, h(.02), 1.75, .19], [1.5, h(-.1), 2.5, .11]],
  weaveA: [[-7.6, 7.3, -2.0, .3], [-7.7, 6.1, -.4, .27], [-6.0, 5.0, .75, .25], [-5.4, 3.6, .55, .24], [-3.4, 2.6, 1.45, .2], [-2.9, 1.5, 2.1, .16], [-1.9, h(.02), 2.7, .11], [-.8, h(-.3), 3.1, .07]],
  weaveB: [[-3.4, 6.1, -1.0, .27], [-3.3, 5.1, .35, .24], [-2.5, 3.8, .7, .21], [-2.7, 2.5, .3, .2], [-1.4, 1.5, -.3, .17], [-.7, h(-.05), -1.1, .12], [.2, h(-.4), -1.7, .08]],
  weaveC: [[-9.0, 7.6, -3.0, .28], [-10.1, 6.3, -2.3, .25], [-10.4, 4.8, -2.6, .22], [-9.7, 3.4, -1.9, .2], [-10.5, 2.3, -1.3, .16], [-10.9, h(-.1), -.5, .11], [-11.2, h(-.4), .2, .08]],
  weaveD: [[-1.8, 5.8, .0, .26], [-.6, 5.2, -.9, .22], [.3, 3.9, -1.0, .2], [.3, 2.6, -.3, .17], [1.5, 1.6, .1, .14], [2.3, h(-.02), -.3, .1], [3.3, h(-.35), -.7, .07]],
  weaveE: [[-6.4, 6.3, -.6, .24], [-5.6, 4.7, 1.5, .21], [-6.2, 3.1, 2.4, .18], [-5.7, 1.7, 2.7, .15], [-6.3, h(-.02), 3.4, .1], [-7.0, h(-.3), 3.8, .07]],
  rTrunk: [[11.35, 9.35, -3.95, .5], [10.7, 8.2, -3.8, .5], [9.7, 7.0, -3.4, .46], [8.8, 5.6, -2.7, .44], [7.6, 4.3, -2.4, .4], [6.5, 3.4, -2.6, .34], [5.5, 2.2, -2.0, .27], [4.6, h(.12), -1.2, .19], [3.4, h(-.02), -.95, .12], [2.4, h(-.3), -.4, .07]],
  rSide: [[10.2, 7.6, -3.6, .4], [10.75, 6.0, -3.3, .34], [10.45, 4.4, -2.5, .31], [10.8, 3.0, -2.1, .28], [10.1, 1.9, -1.3, .23], [10.4, h(.0), -.2, .16], [10.9, h(-.3), .8, .1]],
  rBack: [[9.2, 6.2, -3.1, .34], [8.7, 4.9, -3.6, .29], [8.9, 3.4, -3.5, .26], [8.2, 2.2, -3.7, .22], [8.0, h(-.2), -3.5, .17], [7.8, h(-.6), -3.4, .14]],
  rLow: [[8.5, 5.2, -2.6, .3], [8.9, 3.9, -1.9, .25], [8.3, 2.7, -1.6, .22], [8.0, 1.8, -.75, .18], [7.0, h(.08), .15, .13], [6.4, h(-.02), 1.2, .09], [5.6, h(-.25), 1.7, .06]],
};
const PARENT = { sweep: 'trunk', front: 'trunk', left: 'trunk', mid: 'trunk', rear: 'trunk', back: 'trunk', limb: 'trunk', weaveA: 'trunk', weaveB: 'sweep', weaveC: 'trunk', weaveD: 'sweep', weaveE: 'front', rSide: 'rTrunk', rBack: 'rTrunk', rLow: 'rTrunk' };

const curves = []; // {id, parent, pts:[Vector3], r:[], s:[], n:[Vector3], b:[Vector3], len, twist, knots, tip}
function frames(c) { // arc length and twist-free cross-section frames
  const { pts } = c, n = pts.length; for (let i = 1; i < n; i++) c.s[i] = c.s[i - 1] + pts[i].distanceTo(pts[i - 1]);
  for (let i = 0; i < n; i++) c.T[i] = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
  let N = V(.31, .77, .55).cross(c.T[0]).normalize();
  for (let i = 0; i < n; i++) { N = N.clone().addScaledVector(c.T[i], -N.dot(c.T[i])).normalize(); c.n[i] = N; c.b[i] = c.T[i].clone().cross(N); }
  c.len = c.s[n - 1];
}
function finish(pts, rad, o) {
  const c = { id: curves.length, parent: o.parent ?? -1, pts, r: rad, s: [0], T: [], n: [], b: [], tip: o.tip ?? 1, seed: rng.range(0, 90), twist: o.twist ?? rng.range(-.22, .22), knots: [], bark: o.bark ?? rng.range(-.25, .2) };
  frames(c); const nk = Math.round(c.len * (o.knots ?? .28));
  for (let i = 0; i < nk; i++) c.knots.push({ s: rng.range(.12, .85) * c.len, a: rng() * 6.283, h: rng.range(.16, .42), w: rng.range(.35, .7), hollow: rng() < .5 });
  curves.push(c); return c;
}
function hero(name, cps) {
  const P = cps.map(([x, y, z]) => V(x, typeof y === 'function' ? y(x, z) : y, z)), k = new THREE.CatmullRomCurve3(P, false, 'centripetal');
  const n = Math.ceil(k.getLength() / .07), pts = [], rad = [], sd = curves.length * 13.7 + 3;
  for (let i = 0; i <= n; i++) {
    const t = i / n, f = t * (cps.length - 1), j = Math.min(cps.length - 2, Math.floor(f)), r = lerp(cps[j][3], cps[j + 1][3], f - j), p = k.getPoint(t), s = i * .07;
    const a = Math.min(1, s / 1.2) * r * (r > .52 ? 1 : lerp(1.5, 1, r / .52)), f1 = .45 / Math.pow(r + .1, .3), f2 = f1 * 2.7; // gnarl: long bends and short kinks scale with girth
    p.x += a * (noise3(s * f1, sd, 1) * .95 + noise3(s * f2, sd, 5) * .32); p.y += a * (noise3(s * f1, sd, 9) * .7 + noise3(s * f2, sd, 13) * .28); p.z += a * (noise3(s * f1, sd, 17) * .95 + noise3(s * f2, sd, 21) * .32);
    pts.push(p); rad.push(r * (1 + .15 * noise3(s * .36 / Math.sqrt(r), sd, 30)));
  }
  return finish(pts, rad, { parent: PARENT[name] ? byName[PARENT[name]].id : -1, tip: name === 'trunk' || name === 'rTrunk' ? .4 : 1, bark: { trunk: .22, rTrunk: .15, limb: .12 }[name] });
}
const roughDist = (p, skip) => { let d = 9; for (const c of curves) { if (c === skip) continue; for (let i = 0; i < c.pts.length; i += 3) { const e = c.pts[i].distanceTo(p) - c.r[i]; if (e < d) d = e; } } return d; };
// Procedural laterals: wander, sag, cling to neighbours, then run along or dive into the sand.
function grow(par, s, r0, len, o = {}) {
  const i = clamp(par.s.findIndex(v => v >= s), 1, par.pts.length - 1), a = o.angle ?? rng() * 6.283, rad = par.n[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(par.b[i], Math.sin(a));
  if (!o.free && rad.y > .55) rad.y *= -.4; rad.normalize();
  const p = par.pts[i].clone().addScaledVector(rad, par.r[i] * .45), d = rad.clone().multiplyScalar(rng.range(.6, 1)).addScaledVector(par.T[i], rng.range(.35, .95)).normalize(), sd = rng.range(0, 400);
  const pts = [p.clone()], rs = [Math.min(par.r[i] * .8, r0 * 1.7)], st = .06, n = Math.round(len / st), sag = rng.range(.012, .035) * (o.free ? .25 : 1), fq = rng.range(.55, .95) / Math.sqrt(r0 * 4), cling = o.cling ?? (rng() < .45), run = rng() < .7, end = o.end ?? .046;
  for (let k = 1; k <= n; k++) {
    const t = k / n, q = k * st * fq, r = Math.max(end, r0 * Math.pow(1 - t * .9, .9));
    d.x += .125 * noise3(q, sd, 0) + .09 * noise3(q * 2.9, sd, 2); d.y += .10 * noise3(q, sd, 7) + .07 * noise3(q * 2.9, sd, 9) - sag; d.z += .125 * noise3(q, sd, 13) + .09 * noise3(q * 2.9, sd, 15);
    if (cling && k > 12 && k % 2 === 0) { const e = .12, c0 = roughDist(p, null), g = V(roughDist(V(p.x + e, p.y, p.z)) - c0, roughDist(V(p.x, p.y + e, p.z)) - c0, roughDist(V(p.x, p.y, p.z + e)) - c0).divideScalar(e); d.addScaledVector(g, clamp((r * .7 - c0) * .5, -.07, .22)); }
    const g = sandBase(p.x, p.z), over = p.y - g; if (over < r * 1.2 + .15) d.y = lerp(d.y, run ? clamp((r * .15 - over) * .6, -.25, .3) : -.7, .16);
    if (p.x < -11.3) d.x += .14; if (p.x > 11.3) d.x -= .14; if (p.z < -4.1) d.z += .14; if (p.z > 3.75) d.z -= .16; if (p.y > 8.3) d.y -= .12;
    d.normalize(); if (d.y < -.82) d.y = -.82; p.addScaledVector(d, st); if (over < -.5) break; pts.push(p.clone()); rs.push(r * (1 + (.7 * Math.exp(-k * st / (r0 * 2.2))) + .13 * noise3(k * st * 1.4, sd, 40)));
  }
  return pts.length > 12 ? finish(pts, rs, { parent: par.id, knots: .15, bark: rng.range(-.5, .1) }) : null;
}
const byName = {}; for (const [k, v] of Object.entries(HERO)) byName[k] = hero(k, v);
const heroes = [...curves], second = [];
const PLAN = { trunk: 9, sweep: 8, front: 5, left: 6, mid: 5, rear: 3, back: 6, limb: 7, under: 6, rTrunk: 9, rSide: 4, rBack: 3, rLow: 4, weaveA: 3, weaveB: 3, weaveC: 3, weaveD: 4, weaveE: 3 };
for (const [k, m] of Object.entries(PLAN)) for (let i = 0; i < m; i++) {
  const c = byName[k], u = lerp(.14, .86, (i + rng.range(.15, .85)) / m), j = Math.floor(u * (c.pts.length - 1)), r0 = clamp(c.r[j] * rng.range(.2, .46), .07, k === 'sweep' || k === 'back' ? .15 : .22), free = k === 'limb' ? rng() < .6 : rng() < .08;
  const g = grow(c, u * c.len, r0, r0 * rng.range(12, 22) + rng.range(.5, 2), { free }); if (g) second.push(g);
}
for (const c of second) { const m = rng.int(0, 2) + (c.len > 3 ? 1 : 0); for (let i = 0; i < m; i++) { const u = rng.range(.25, .85), j = Math.floor(u * (c.pts.length - 1)); grow(c, u * c.len, clamp(c.r[j] * rng.range(.4, .7), .06, .13), rng.range(1.0, 2.8)); } }
// Nothing breaks the surface: everything above y 7.2 is pressed down under the floating plants (after growth, so the random sequence is untouched).
for (const c of curves) { let moved = false; c.pts.forEach((p, i) => { if (p.y <= 7.2) return; const u = p.y - 7.2; p.y = 7.2 + .85 * (1 - Math.exp(-u / .85)); c.r[i] *= 1 - .30 * smooth(.2, 1.6, u); moved = true; }); if (moved) frames(c); }
log(curves.length, 'roots,', curves.reduce((a, c) => a + c.pts.length, 0), 'points, total length', curves.reduce((a, c) => a + c.len, 0).toFixed(0));

// ---------- signed distance ----------
const SEG = []; for (const c of curves) for (let i = 0; i < c.pts.length - 1; i++) SEG.push({ c, i, x: (c.pts[i].x + c.pts[i + 1].x) / 2, y: (c.pts[i].y + c.pts[i + 1].y) / 2, z: (c.pts[i].z + c.pts[i + 1].z) / 2, r: Math.max(c.r[i], c.r[i + 1]) * 1.5 + .05 });
const ridge = v => 1 - Math.abs(v) * 2;
// surface offset of root c at cross-section coords (x, y) and arc length s; also returns bark mask through `info`
const info = { bark: 0, hole: 0 };
function displace(c, x, y, s, r) {
  const ir = 1 / r, l = Math.hypot(x, y) + 1e-6, ux = x / l, uy = y / l, e = c.seed, big = smooth(.1, .5, r);
  let d = (.16 + .14 * big) * noise3(ux * .8 + e, uy * .8, s * .22 / Math.sqrt(r)) + .20 * big * noise3(ux * 1.7, uy * 1.7 + e, s * .22);       // lobes
  const fl = ridge(noise3(ux * 2.3 + e, uy * 2.3, s * .16 + 3)); d += .13 * big * (fl - .35);                                // flutes running down the root
  d += (.045 + .045 * big) * noise3(ux * 5.5, uy * 5.5 + e, s * .3) + .026 * noise3(ux * 11 + e, uy * 11, s * .5);           // fibre bundles
  d *= r;
  for (const k of c.knots) { const ds = (s - k.s) * ir; if (ds > 1.6 || ds < -1.6) continue; const da = Math.acos(clamp(ux * Math.cos(k.a) + uy * Math.sin(k.a), -1, 1)), q = Math.hypot(ds * .8, da) / k.w; if (q < 2.2) { d += r * k.h * Math.exp(-q * q * 1.6); if (k.hollow) d -= r * k.h * 1.5 * Math.exp(-q * q * 9); } }
  const er = noise3(ux * 2.3 + 7, uy * 2.3 + e, s * .4 / Math.sqrt(r)); info.hole = smooth(.44, .56, er); d -= info.hole * r * .16;                   // rotted hollows
  const bm = noise3(ux * 1.3 + e, uy * 1.3 + 5, s * .42) + .22 * noise3(x * 5, y * 5 + e, s * .9) + c.bark - .2 - .4 * smooth(.7, 1, s / c.len); const bk = smooth(.0, .07, bm) * smooth(.14, .3, r);
  if (bk > 0) { const cr = Math.min(Math.abs(noise3(x * 6 + e, y * 6, s * 1.3)), Math.abs(noise3(x * 4, y * 4 + e, s * 3.1)) * 1.3); d += bk * (.05 + .02 * noise3(x * 2, y * 2, s * .5) - .03 * (1 - smooth(0, .12, cr))); }
  info.bark = bk; return d;
}
const smin = (a, b, k) => { const q = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - q * q * k * .25; };
const hit = { d: 0, id: 0, id2: 0, w: 0, bark: 0, tip: 0, hole: 0 };
const best = new Map();
function sdf(px, py, pz, segs, fine) {
  best.clear();
  for (const g of segs) {
    const c = g.c, A = c.pts[g.i], B = c.pts[g.i + 1], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, ex = px - A.x, ey = py - A.y, ez = pz - A.z;
    let t = (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ex - dx * t, qy = ey - dy * t, qz = ez - dz * t, l = Math.sqrt(qx * qx + qy * qy + qz * qz), r = c.r[g.i] + (c.r[g.i + 1] - c.r[g.i]) * t, d = l - r, o = best.get(c);
    if (!o) best.set(c, { c, i: g.i, t, d, r, qx, qy, qz }); else if (d < o.d) { o.i = g.i; o.t = t; o.d = d; o.r = r; o.qx = qx; o.qy = qy; o.qz = qz; }
  }
  const L = [...best.values()]; if (!L.length) { hit.d = 9; return 9; }
  let near = 9; for (const o of L) if (o.d < near) near = o.d;
  for (const o of L) if (fine && o.d < o.r * .75 + .15 && o.d < near + .5) {
    const c = o.c, i = o.i, N = c.n[i], B = c.b[i], s = c.s[i] + (c.s[i + 1] - c.s[i]) * o.t, x = o.qx * N.x + o.qy * N.y + o.qz * N.z, y = o.qx * B.x + o.qy * B.y + o.qz * B.z, a = c.twist * s, ca = Math.cos(a), sa = Math.sin(a);
    o.d -= displace(c, x * ca - y * sa, x * sa + y * ca, s, o.r); o.bark = info.bark; o.hole = info.hole; o.tip = s / c.len;
    if (i === 0 && o.t === 0 && c.parent < 0) { const T = c.T[0], along = -(o.qx * T.x + o.qy * T.y + o.qz * T.z); o.d = Math.max(o.d, along * .8 - .1 + .5 * noise3(px * 3, py * 1.2, pz * 3) * o.r); } // splintered break
  } else { o.bark = o.hole = 0; o.tip = o.c.s[o.i] / o.c.len; }
  L.sort((a, b) => a.d - b.d); const a = L[0], b = L[1]; let d = a.d;
  for (let j = 1; j < Math.min(4, L.length); j++) { const o = L[j], rel = o.c.parent === a.c.id || a.c.parent === o.c.id || (o.c.parent >= 0 && o.c.parent === a.c.parent); d = smin(d, o.d, Math.max(.05, Math.min(a.r, o.r) * (rel ? 1.15 : .42))); }
  hit.d = d; hit.id = a.c.id; hit.id2 = b ? b.c.id : a.c.id; hit.w = b ? .5 * (1 - smooth(0, .05 + .22 * Math.min(a.r, b.r), b.d - a.d)) : 0; hit.bark = a.bark; hit.hole = a.hole; hit.tip = a.tip * a.c.tip; return d;
}

// ---------- coarse field (shipped to the app for collision; also used for AO) ----------
const G = .15, gx = Math.round(TANK.W / G) + 1, gy = Math.round(TANK.H / G) + 1, gz = Math.round(TANK.D / G) + 1, grid = new Uint8Array(gx * gy * gz), GMIN = -.55, GMAX = 2;
const bins = new Map(), BS = 1, key = (x, y, z) => (x + 64) * 16384 + (y + 64) * 128 + z + 64;
for (const g of SEG) { const R = g.r + .35; for (let x = Math.floor((g.x - R) / BS); x <= (g.x + R) / BS; x++) for (let y = Math.floor((g.y - R) / BS); y <= (g.y + R) / BS; y++) for (let z = Math.floor((g.z - R) / BS); z <= (g.z + R) / BS; z++) { const k = key(x, y, z); let b = bins.get(k); if (!b) bins.set(k, b = []); b.push(g); } }
const binAt = (x, y, z) => bins.get(key(Math.floor(x / BS), Math.floor(y / BS), Math.floor(z / BS))) || [];
const coarseSeg = SEG.filter((g, i) => i % 3 === 0);
for (let k = 0; k < gz; k++) for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
  const x = TANK.minX + i * G, y = j * G, z = TANK.minZ + k * G; let d = 9;
  for (const g of coarseSeg) { const a = x - g.x, b = y - g.y, c = z - g.z, e = Math.sqrt(a * a + b * b + c * c) - (g.r - .05) / 1.5; if (e < d) d = e; }
  if (d < .5) d = Math.min(d + .1, sdf(x, y, z, binAt(x, y, z), true)); grid[(k * gy + j) * gx + i] = Math.round(clamp((d - GMIN) / (GMAX - GMIN)) * 255);
}
const coarse = (x, y, z) => { x = clamp((x - TANK.minX) / G, 0, gx - 1.001); y = clamp(y / G, 0, gy - 1.001); z = clamp((z - TANK.minZ) / G, 0, gz - 1.001); const i = x | 0, j = y | 0, k = z | 0, f = x - i, g = y - j, e = z - k, o = (k * gy + j) * gx + i, a = gx, b = gx * gy; return lerp(lerp(lerp(grid[o], grid[o + 1], f), lerp(grid[o + a], grid[o + a + 1], f), g), lerp(lerp(grid[o + b], grid[o + b + 1], f), lerp(grid[o + a + b], grid[o + a + b + 1], f), g), e) / 255 * (GMAX - GMIN) + GMIN; };
log('coarse field', gx, gy, gz);
// distance from the sand surface to wood, for scour pits and litter drifts
const cw = 241, cd = 93, contact = new Uint8Array(cw * cd);
for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) { const x = TANK.minX + i * TANK.W / (cw - 1), z = TANK.minZ + k * TANK.D / (cd - 1), y = sandBase(x, z); contact[k * cw + i] = clamp(Math.min(coarse(x, y + .05, z), coarse(x, y + .25, z) + .06) / 2) * 255; }

// ---------- surface nets, block by block ----------
const N = 16, W = CELL * N, vmap = new Map(), pos = [], tris = [], cellKey = (i, j, k) => (i * 1048576 + j) * 1024 + k; // integer cell ids
const vals = new Float32Array((N + 2) ** 3), M = N + 2, ox = TANK.minX, oz = TANK.minZ; let blocks = 0;
const ni = Math.ceil(TANK.W / W), nj = Math.ceil(10.4 / W), nk = Math.ceil(TANK.D / W), cellV = new Map();
const EC = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
const field = new Map(); // block key -> values, kept only for neighbours through recomputation (block apron = 2)
for (let bi = 0; bi < ni; bi++) for (let bj = 0; bj < nj; bj++) for (let bk = 0; bk < nk; bk++) {
  const cx = ox + (bi + .5) * W, cy = (bj + .5) * W, cz = oz + (bk + .5) * W, R = W * .9 + CELL * 2; if (cy < sandBase(cx, cz) - 1.1) continue;
  const segs = []; for (const g of binAt(cx, cy, cz)) { const a = g.x - cx, b = g.y - cy, c = g.z - cz; if (Math.sqrt(a * a + b * b + c * c) < R + g.r + .25) segs.push(g); }
  if (!segs.length) continue; blocks++;
  let lo = 9, hi = -9;
  for (let k = 0, o = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, o++) { const v = sdf(ox + (bi * N + i) * CELL, (bj * N + j) * CELL, oz + (bk * N + k) * CELL, segs, true); vals[o] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (lo > 0 || hi < 0) continue;
  // vertices for cells of this block plus one layer (deterministic, so shared between blocks through cellV)
  for (let k = 0; k <= N; k++) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const o = (k * M + j) * M + i, c = [vals[o], vals[o + 1], vals[o + M], vals[o + M + 1], vals[o + M * M], vals[o + M * M + 1], vals[o + M * M + M], vals[o + M * M + M + 1]]; let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    const gi = bi * N + i, gj = bj * N + j, gk = bk * N + k, id = cellKey(gi, gj, gk); if (cellV.has(id)) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EC) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    cellV.set(id, pos.length / 3); pos.push(ox + (gi + x / n) * CELL, (gj + y / n) * CELL, oz + (gk + z / n) * CELL);
  }
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // one quad per sign-changing edge; edges start at interior corners +1
    const a = vals[((k + 1) * M + j + 1) * M + i + 1], I = bi * N + i, J = bj * N + j, K = bk * N + k;
    const q = (v, w, x, y, f) => { const e = [v, w, x, y].map(c => cellV.get(cellKey(...c))); if (e.includes(undefined)) return; f ? tris.push(e[0], e[1], e[2], e[0], e[2], e[3]) : tris.push(e[0], e[2], e[1], e[0], e[3], e[2]); };
    const bx = i < N && vals[((k + 1) * M + j + 1) * M + i], by = vals[((k + 1) * M + j) * M + i + 1], bz = vals[(k * M + j + 1) * M + i + 1];
    if ((a < 0) !== (bx < 0)) q([I, J, K], [I, J + 1, K], [I, J + 1, K + 1], [I, J, K + 1], bx < 0);
    if ((a < 0) !== (by < 0)) q([I, J, K], [I, J, K + 1], [I + 1, J, K + 1], [I + 1, J, K], by < 0);
    if ((a < 0) !== (bz < 0)) q([I, J, K], [I + 1, J, K], [I + 1, J + 1, K], [I, J + 1, K], bz < 0);
  }
}
log(blocks, 'blocks', pos.length / 3, 'verts', tris.length / 3, 'tris');

// drop buried parts and floating crumbs
const nv = pos.length / 3, dsu = new Int32Array(nv).map((_, i) => i), find = i => { while (dsu[i] !== i) i = dsu[i] = dsu[dsu[i]]; return i; };
for (let t = 0; t < tris.length; t += 3) { const a = find(tris[t]); dsu[find(tris[t + 1])] = a; dsu[find(tris[t + 2])] = a; }
const size = new Int32Array(nv); for (let i = 0; i < nv; i++) size[find(i)]++;
const buried = new Uint8Array(nv); for (let i = 0; i < nv; i++) buried[i] = pos[i * 3 + 1] < sandBase(pos[i * 3], pos[i * 3 + 2]) - .5 || size[find(i)] < 900 ? 1 : 0;
const T = []; for (let t = 0; t < tris.length; t += 3) if (!(buried[tris[t]] && buried[tris[t + 1]] && buried[tris[t + 2]])) T.push(tris[t], tris[t + 1], tris[t + 2]);
// quadric edge collapse: keeps triangles where the wood is knotted, spends few on smooth runs
const cot = (process.argv[3] ? +process.argv[3] : 300) * 1000; const TT = simplify(pos, T, cot); T.length = 0; for (const i of TT) T.push(i); log('simplified to', T.length / 3);
const LITE = simplify(pos.slice(), T, 80000, true); log('light version', LITE.length / 3); // for reflections and the low quality tier; uses a subset of the same vertices
function simplify(P, tri, target, subset) { // subset: collapse onto existing vertices only and return their ids
  const rep = Uint32Array.from({ length: P.length / 3 }, (_, i) => i);
  const nt = tri.length / 3, F = Uint32Array.from(tri), nV = P.length / 3, Q = new Float64Array(nV * 10), alive = new Uint8Array(nt).fill(1), adj = Array.from({ length: nV }, () => null), ver = new Uint32Array(nV), lock = new Uint8Array(nV); let left = nt;
  const area = (a, b, c) => { const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const edges = new Map();
  for (let t = 0; t < nt; t++) { const v = [F[t * 3], F[t * 3 + 1], F[t * 3 + 2]]; let [x, y, z] = area(v[0] * 3, v[1] * 3, v[2] * 3); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const d = -(x * P[v[0] * 3] + y * P[v[0] * 3 + 1] + z * P[v[0] * 3 + 2]), w = l * .5, m = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (let q = 0; q < 3; q++) { const i = v[q]; for (let k = 0; k < 10; k++) Q[i * 10 + k] += m[k] * w; (adj[i] ??= []).push(t); const j = v[(q + 1) % 3], key = i < j ? i * nV + j : j * nV + i; edges.set(key, (edges.get(key) || 0) + 1); } }
  for (const [k, c] of edges) if (c !== 2) { lock[Math.floor(k / nV)] = 1; lock[k % nV] = 1; }
  let hc = [], ha = [], hb = [], hv = []; const swap = (i, j) => { for (const h of [hc, ha, hb, hv]) { const t = h[i]; h[i] = h[j]; h[j] = t; } };
  const push = (c, a, b) => { let i = hc.length; hc.push(c); ha.push(a); hb.push(b); hv.push(ver[a] + ver[b]); while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= hc[i]) break; swap(i, p); i = p; } };
  const pop = () => { const r = [hc[0], ha[0], hb[0], hv[0]], n = hc.length - 1; swap(0, n); hc.pop(); ha.pop(); hb.pop(); hv.pop(); let i = 0; for (;;) { let l = 2 * i + 1; if (l >= n) break; if (l + 1 < n && hc[l + 1] < hc[l]) l++; if (hc[l] >= hc[i]) break; swap(i, l); i = l; } return r; };
  const err = (a, b, x, y, z) => { let e = 0; const q = k => Q[a * 10 + k] + Q[b * 10 + k]; e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9); return e; };
  const spot = (a, b) => { const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2]; let B = 1e9, r = null; for (const t of subset ? [0, 1] : [.5, 0, 1]) { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, e = err(a, b, x, y, z) + (t === .5 ? 0 : 1e-12); if (e < B) { B = e; r = [x, y, z, t]; } } const l = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2; return [Math.max(0, B) + l * l * 2e-4, r]; };
  for (const k of edges.keys()) { const a = Math.floor(k / nV), b = k % nV; if (!lock[a] && !lock[b]) push(spot(a, b)[0], a, b); }
  while (left > target && hc.length) {
    const [, a, b, v] = pop(); if (!adj[a] || !adj[b] || v !== ver[a] + ver[b]) continue; const [, r] = spot(a, b); let bad = false; const na = new Set(), nb = new Set();
    for (const t of adj[a]) if (alive[t]) for (let q = 0; q < 3; q++) na.add(F[t * 3 + q]); for (const t of adj[b]) if (alive[t]) for (let q = 0; q < 3; q++) nb.add(F[t * 3 + q]); let sh = 0; for (const i of na) if (i !== a && i !== b && nb.has(i)) sh++; if (sh !== 2) continue;
    for (const [i, o] of [[a, b], [b, a]]) for (const t of adj[i]) { if (!alive[t] || bad) continue; const f = [F[t * 3], F[t * 3 + 1], F[t * 3 + 2]]; if (f.includes(o)) continue; const n0 = area(f[0] * 3, f[1] * 3, f[2] * 3), sv = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; P[i * 3] = r[0]; P[i * 3 + 1] = r[1]; P[i * 3 + 2] = r[2]; const n1 = area(f[0] * 3, f[1] * 3, f[2] * 3); P[i * 3] = sv[0]; P[i * 3 + 1] = sv[1]; P[i * 3 + 2] = sv[2]; if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < .25 * Math.hypot(...n0) * Math.hypot(...n1)) bad = true; }
    if (bad) continue;
    if (r[3] === 1) rep[a] = rep[b]; P[a * 3] = r[0]; P[a * 3 + 1] = r[1]; P[a * 3 + 2] = r[2]; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k];
    for (const t of adj[b]) if (alive[t]) { let has = false; for (let q = 0; q < 3; q++) if (F[t * 3 + q] === a) has = true; if (has) { alive[t] = 0; left--; } else { for (let q = 0; q < 3; q++) if (F[t * 3 + q] === b) F[t * 3 + q] = a; adj[a].push(t); } }
    adj[b] = null; adj[a] = adj[a].filter(t => alive[t]); const nn = new Set(); for (const t of adj[a]) for (let q = 0; q < 3; q++) if (F[t * 3 + q] !== a) nn.add(F[t * 3 + q]); ver[a] += 1e6; for (const i of nn) if (!lock[i] && !lock[a]) push(spot(a, i)[0], a, i);
  }
  const R = []; for (let t = 0; t < nt; t++) if (alive[t]) R.push(rep[F[t * 3]], rep[F[t * 3 + 1]], rep[F[t * 3 + 2]]); return R;
}
// normals from the field itself, so shading keeps detail the triangles lost
const nor = new Float32Array(nv * 3), used = new Uint8Array(nv); for (const i of T) used[i] = 1;
for (let i = 0; i < nv; i++) if (used[i]) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], b = binAt(x, y, z), e = CELL * .55, a = sdf(x + e, y, z, b, true) - sdf(x - e, y, z, b, true), c = sdf(x, y + e, z, b, true) - sdf(x, y - e, z, b, true), d = sdf(x, y, z + e, b, true) - sdf(x, y, z - e, b, true), l = Math.hypot(a, c, d) || 1; nor[i * 3] = a / l; nor[i * 3 + 1] = c / l; nor[i * 3 + 2] = d / l; }
log('normals');
// per-vertex: owner roots, blend, AO, bark, tip
const DIRS = [...Array(26)].map((_, i) => { const y = 1 - 2 * (i + .5) / 26, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; });
const A = new Uint8Array(nv * 4), own = new Uint16Array(nv * 2), need = new Uint8Array(nv); for (const i of T) need[i] = 1;
for (let i = 0; i < nv; i++) if (need[i]) {
  const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2]; sdf(x, y, z, binAt(x, y, z), true); own[i * 2] = hit.id; own[i * 2 + 1] = hit.w > .01 ? hit.id2 : hit.id;
  let o = 0, w = 0; for (const [dx, dy, dz] of DIRS) { const c = dx * nx + dy * ny + dz * nz; if (c < .1) continue; let v = 1; for (const t of [.22, .45, .9, 1.6]) { const X = x + dx * t, Y = y + dy * t, Z = z + dz * t, q = Math.min(coarse(X, Y, Z), Y - sandBase(X, Z)); v = Math.min(v, clamp(.5 + q / (t * .7))); } const e = c * (1 + .8 * Math.max(0, dy)); o += v * e; w += e; }
  A[i * 4] = Math.round(clamp(o / w) * 255); A[i * 4 + 1] = Math.round(hit.bark * 255); A[i * 4 + 2] = Math.round(clamp(hit.tip) * 255); A[i * 4 + 3] = Math.round(clamp(hit.hole) * 255);
}
log('attributes');
// Split along owner boundaries so each triangle reads one pair of root coordinates; order for cache and compression.
const vkey = new Map(), Vsrc = [], Vpair = [], I = new Uint32Array(T.length + LITE.length); let it = 0;
// greedy strip-like walk over neighbouring triangles keeps index deltas tiny
function emit(T) {
const triOrder = []; { const nt = T.length / 3, inc = new Map(); for (let t = 0; t < nt; t++) for (let q = 0; q < 3; q++) { const i = T[t * 3 + q]; (inc.get(i) || inc.set(i, []).get(i)).push(t); } const seen = new Uint8Array(nt); for (let s0 = 0; s0 < nt; s0++) { if (seen[s0]) continue; const qu = [s0]; while (qu.length) { const t = qu.pop(); if (seen[t]) continue; seen[t] = 1; triOrder.push(t); for (let q = 0; q < 3; q++) for (const u of inc.get(T[t * 3 + q])) if (!seen[u]) qu.push(u); } } }
for (const t of triOrder) {
  const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], cnt = v.map(i => own[i * 2]), a = cnt[0] === cnt[1] || cnt[0] === cnt[2] ? cnt[0] : cnt[1] === cnt[2] ? cnt[1] : cnt[0];
  const sec = v.map(i => own[i * 2] === a ? own[i * 2 + 1] : own[i * 2]).filter(i => i !== a), b = !sec.length ? a : sec[1] === sec[2] && sec.length > 2 ? sec[1] : sec[0];
  v.forEach((i, q) => { const k = i * 65536 + a * 256 + b; let n = vkey.get(k); if (n === undefined) { n = Vsrc.length; vkey.set(k, n); Vsrc.push(i); Vpair.push(a, b); } I[it++] = n; });
}
}
emit(T); emit(LITE);
if (curves.length > 255) throw new Error('too many roots for 8-bit ids');
const n = Vsrc.length, qp = new Uint16Array(n * 3), oct = new Uint8Array(n * 2), att = new Uint8Array(n * 5), pair = new Uint8Array(n * 2), PS = 65535 / 24.4;
for (let j = 0; j < n; j++) {
  const i = Vsrc[j], x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; qp[j] = (x + 12.2) * PS; qp[n + j] = y * PS; qp[2 * n + j] = (z + 12.2) * PS;
  let a = nor[i * 3], b = nor[i * 3 + 1], c = nor[i * 3 + 2]; const l = Math.abs(a) + Math.abs(b) + Math.abs(c); a /= l; b /= l; c /= l; if (c < 0) { const u = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); a = u; } oct[j] = Math.round((a * .5 + .5) * 255); oct[n + j] = Math.round((b * .5 + .5) * 255);
  pair[j] = Vpair[j * 2]; pair[n + j] = Vpair[j * 2 + 1]; sdf(x, y, z, binAt(x, y, z), true); let w = hit.w; if (hit.id !== pair[j]) w = 1 - w; if (hit.id !== pair[j] && hit.id2 !== pair[j]) w = .5; if (pair[n + j] !== hit.id && pair[n + j] !== hit.id2) w = Math.min(w, .0);
  for (let q = 0; q < 4; q++) att[q * n + j] = A[i * 4 + q]; att[4 * n + j] = Math.round(w * 255);
}
// curves, resampled to ~0.14
const cv = [], meta = []; for (const c of curves) { const st = 2, k0 = cv.length / 4; for (let i = 0; i < c.pts.length; i += st) cv.push(c.pts[i].x, c.pts[i].y, c.pts[i].z, c.r[i]); if ((c.pts.length - 1) % st) { const i = c.pts.length - 1; cv.push(c.pts[i].x, c.pts[i].y, c.pts[i].z, c.r[i]); } meta.push([c.parent, k0, cv.length / 4 - k0, +c.twist.toFixed(4), +c.seed.toFixed(2)]); }
const delta = (a, stride) => { const o = new a.constructor(a.length); for (let s = 0; s < a.length; s += stride) { let p = 0; for (let i = 0; i < stride; i++) { o[s + i] = a[s + i] - p; p = a[s + i]; } } return o; };
const planes = u16 => { const b = new Uint8Array(u16.length * 2); u16.forEach((v, i) => { b[i] = v & 255; b[u16.length + i] = v >> 8; }); return b; };
// index: offset below the running maximum, varint
const ib = []; let mx = 0; for (const i of I) { let v = mx - i; if (i === mx) mx++; while (v > 127) { ib.push(v & 127 | 128); v >>= 7; } ib.push(v); }
const parts = { pos: planes(delta(qp, n)), oct: delta(oct, n), att: delta(att, n), pair, idx: Uint8Array.from(ib), curves: new Uint8Array(new Float32Array(cv).buffer), grid: delta(grid, gx), contact };
const head = { n, tris: I.length / 3, lite: LITE.length / 3, ps: PS, meta, grid: { n: [gx, gy, gz], cell: G, min: GMIN, max: GMAX }, contact: [cw, cd], parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])) };
let hj = Buffer.from(JSON.stringify(head)); const l4 = Buffer.alloc(4); l4.writeUInt32LE(hj.length);
const z = zlib.gzipSync(Buffer.concat([l4, hj, ...Object.values(parts).map(v => Buffer.from(v.buffer, v.byteOffset, v.byteLength))]), { level: 9 }); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, z);
for (const [k, v] of Object.entries(parts)) console.log(' ', k, v.length, '->', zlib.gzipSync(v).length);
log('wrote', out, (z.length / 1e6).toFixed(2), 'MB;', n, 'verts', I.length / 3, 'tris');
if (!process.argv[4]) await import('./pack-wood.mjs'); // keep the text copy in step
