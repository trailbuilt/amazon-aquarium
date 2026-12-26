// The shape of a fish: splines, the GLSL regions models paint with, and the surfaces of body and fins. Used by the geometry (kit.js) and the painter (paint.js).
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util.js';

export const UMAX = 1.05, MAXS = 1.05;
export const FIN_ID = { dorsal: 0, anal: 1, caudal: 2, adipose: 3, pectoral: 4, pelvic: 5, extra: 6, extra2: 7 };
// atlas rectangles x, y, w, h (the forked tail needs the most lines, so it gets half the sheet)
export const CELL = { caudal: [0, 0, .5, 1], dorsal: [.5, 0, .25, .5], anal: [.5, .5, .25, .5], pectoral: [.75, 0, .25, .5], pelvic: [.75, .5, .125, .5], adipose: [.875, .5, .125, .25], extra: [.875, .75, .0625, .25], extra2: [.9375, .75, .0625, .25] };
export const PAD = .012;
export const f = (x, n = 5) => { const s = (+x).toFixed(n); return s.includes('.') ? s : s + '.'; };
export const DEG = Math.PI / 180;
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const vec3 = c => { const a = Array.isArray(c) ? c : lin(c); return `vec3(${a.map(x => f(x)).join(',')})`; };

// ---------------------------------------------------------------- splines
export function spline(pts, col = 1, key = x => x) { // monotone cubic through [x, …, value at col, …]
  const n = pts.length, X = pts.map(p => key(p[0])), Y = pts.map(p => p[col]); if (n === 1) return () => Y[0];
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) { const a = d[Math.max(0, i - 1)], b = d[Math.min(n - 2, i)]; m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : a * b <= 0 ? 0 : 2 * a * b / (a + b) * .5 + (a + b) * .25); }
  return x => { const k = key(x); if (k <= X[0]) return Y[0]; if (k >= X[n - 1]) return Y[n - 1]; let i = 0; while (X[i + 1] < k) i++; const h = X[i + 1] - X[i], t = (k - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return Y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + Y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
export function curve2(pts) { // Catmull-Rom by chord length, t in 0..1
  if (pts.length === 1) return () => pts[0]; const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...pts[i].map((x, k) => x - pts[i - 1][k])));
  const S = pts[0].map((_, k) => spline(pts.map((p, i) => [L[i], p[k]]), 1)), T = L[L.length - 1]; return t => S.map(fn => fn(t * T));
}
function chaikin(pts, closed, n = 2) { for (let k = 0; k < n; k++) { const o = [], m = pts.length; if (!closed) o.push(pts[0]); for (let i = 0; i < (closed ? m : m - 1); i++) { const a = pts[i], b = pts[(i + 1) % m]; o.push([lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)], [lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]); } if (!closed) o.push(pts[m - 1]); pts = o; } return pts; }

// ---------------------------------------------------------------- GLSL generators for paint code
/** `float NAME(vec2 q, float feather)` = mask of a band [[s, yTop, yBottom]…]; also `vec2 NAME_e(float s)` = its edges and `float NAME_d(vec2 q)` = distance, negative inside (for inkEdge). */
export function band(name, pts, fade = .03) {
  const n = pts.length, sl = c => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); }), t = sl(1), b = sl(2);
  return `const vec3 ${name}_p[${n}] = vec3[${n}](${pts.map(p => `vec3(${f(p[0])},${f(p[1])},${f(p[2])})`).join(',')});
const vec2 ${name}_m[${n}] = vec2[${n}](${t.map((x, i) => `vec2(${f(x)},${f(b[i])})`).join(',')});
vec2 ${name}_e(float s){ s = clamp(s, ${f(pts[0][0])}, ${f(pts[n - 1][0])}); vec2 r = ${name}_p[0].yz; for (int i = 0; i < ${n - 1}; i++) if (s >= ${name}_p[i].x) { vec3 a = ${name}_p[i], b = ${name}_p[i + 1]; float h = b.x - a.x, t = clamp((s - a.x) / h, 0., 1.), t2 = t * t, t3 = t2 * t;
  r = a.yz * (2. * t3 - 3. * t2 + 1.) + ${name}_m[i] * h * (t3 - 2. * t2 + t) + b.yz * (3. * t2 - 2. * t3) + ${name}_m[i + 1] * h * (t3 - t2); } return r; }
float ${name}_d(vec2 q){ vec2 e = ${name}_e(q.x); return max(max(q.y - e.x, e.y - q.y), max(${f(pts[0][0])} - q.x, q.x - ${f(pts[n - 1][0])}) * .4); }
float ${name}(vec2 q, float fe){ vec2 e = ${name}_e(q.x); return smoothstep(-fe, fe, e.x - q.y) * smoothstep(-fe, fe, q.y - e.y) * smoothstep(${f(pts[0][0] - fade * .5)}, ${f(pts[0][0] + fade * .5)}, q.x) * (1. - smoothstep(${f(pts[n - 1][0] - fade * .5)}, ${f(pts[n - 1][0] + fade * .5)}, q.x)); }
`;
}
const arr = pts => `vec2[${pts.length}](${pts.map(p => `vec2(${f(p[0])},${f(p[1])})`).join(',')})`;
/** `float NAME(vec2 q)` = signed distance to a smoothed closed polygon, negative inside. Mask: `sdMask(NAME(q), feather)`. */
export function poly(name, pts, smoothing = 2) {
  pts = chaikin(pts, true, smoothing); const n = pts.length;
  return `const vec2 ${name}_p[${n}] = ${arr(pts)};
float ${name}(vec2 p){ float d = 1e9, s = 1.; for (int i = 0, j = ${n - 1}; i < ${n}; j = i, i++) { vec2 e = ${name}_p[j] - ${name}_p[i], w = p - ${name}_p[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b));
  bvec3 c = bvec3(p.y >= ${name}_p[i].y, p.y < ${name}_p[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; } return s * sqrt(d); }
`;
}
/** `float NAME(vec2 q)` = distance to a smoothed open line. */
export function line(name, pts, smoothing = 2) {
  pts = chaikin(pts, false, smoothing); const n = pts.length;
  return `const vec2 ${name}_p[${n}] = ${arr(pts)};
float ${name}(vec2 p){ float d = 1e9; for (int i = 0; i < ${n - 1}; i++) { vec2 e = ${name}_p[i + 1] - ${name}_p[i], w = p - ${name}_p[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b)); } return sqrt(d); }
`;
}

// The painters look their noise up in a table (same hash as core/util.js): shaders a fraction of the size, which is what first-visit compile time depends on.
// ---------------------------------------------------------------- body surface
export function makeSurface(spec) {
  const com = spec.com ?? .45, pr = spec.profile.map(p => [...p]), tipY = spec.tipY ?? (pr[0][1] + pr[0][2]) / 2; pr[0] = [0, tipY, tipY];
  const W = spec.width.map(p => [...p]); if (W[0][0] > 0) W.unshift([0, 0]); else if (!spec.bluntWidth) W[0][1] = 0;
  const rt = x => Math.sqrt(Math.max(0, x)), top0 = spline(pr, 1, rt), bot0 = spline(pr, 2, rt), wid0 = spline(W, 1, rt);
  const mid0 = spec.mid ? spline(spec.mid) : s => lerp(bot0(s), top0(s), .52), sec = spec.section || [[0, 2, 2, 2], [.3, 2.5, 1.8, 1.9], [1, 2.4, 1.9, 1.9]], fl = spline(sec, 1), bk = spline(sec, 2), be = spline(sec, 3);
  const endW = s => lerp(1, .11, smooth(.90, 1.035, s)); // the peduncle thins to a wedge no thicker than the fin; skin.tail then dissolves it into the rays
  const top = s => top0(Math.min(s, 1)), bot = s => bot0(Math.min(s, 1)), wid = s => wid0(Math.min(s, 1)) * endW(s) / 2;
  // sections resampled to equal arc length, so texture density and scale rows are even
  const NS = 420, NV = 96, tab = new Float32Array((NS + 1) * (NV + 1) * 2), per = new Float32Array(NS + 1), M = 160, Y = new Float64Array(M + 1), Z = new Float64Array(M + 1), A = new Float64Array(M + 1);
  for (let i = 0; i <= NS; i++) {
    const s = (i / NS) ** 2 * MAXS, T = top(s), B = bot(s), m = clamp(mid0(s), lerp(B, T, .12), lerp(B, T, .88)), w = wid(s), a = fl(s);
    for (let k = 0; k <= M; k++) { const th = k / M * Math.PI, c = Math.cos(th), sn = Math.sin(th), b = lerp(bk(s), be(s), smooth(.35, .65, k / M)); const yy = Math.sign(c) * Math.abs(c) ** (2 / a); Y[k] = m + yy * (c > 0 ? T - m : m - B); Z[k] = w * Math.abs(sn) ** (2 / b); A[k] = k ? A[k - 1] + Math.hypot(Y[k] - Y[k - 1], Z[k] - Z[k - 1]) : 0; }
    per[i] = A[M]; let k = 0; for (let j = 0; j <= NV; j++) { const t = j / NV * A[M]; while (k < M - 1 && A[k + 1] < t) k++; const q = A[k + 1] > A[k] ? (t - A[k]) / (A[k + 1] - A[k]) : 0, o = (i * (NV + 1) + j) * 2; tab[o] = lerp(Y[k], Y[k + 1], clamp(q)); tab[o + 1] = lerp(Z[k], Z[k + 1], clamp(q)); }
  }
  const raw = (s, v) => { const x = Math.sqrt(clamp(s / MAXS)) * NS, i = Math.min(NS - 1, Math.floor(x)), fx = x - i, y = clamp(v) * NV, j = Math.min(NV - 1, Math.floor(y)), fy = y - j, g = (a, b, c) => tab[(a * (NV + 1) + b) * 2 + c];
    const e = c => lerp(lerp(g(i, j, c), g(i + 1, j, c), fx), lerp(g(i, j + 1, c), g(i + 1, j + 1, c), fx), fy); const p = [s, e(0), e(1)]; spec.shape?.(p, s, v); return p; };
  const vAt = (s, y) => { let a = 0, b = 1; for (let k = 0; k < 26; k++) { const m = (a + b) / 2; raw(s, m)[1] > y ? a = m : b = m; } return (a + b) / 2; };
  const mo = spec.mouth === false ? null : { lip: .003, open: .5, corner: [.045, tipY - .02], ...spec.mouth }; let vm = .5; if (mo) vm = vAt(mo.corner[0], mo.corner[1]);
  const uh = mo ? mo.corner[0] * 2.4 : 0;
  // (u, v) -> skin. Near the snout the grid is remapped so that ring 0 runs along the mouth slit: upper lip for v < .5, lower lip for v > .5
  function at(u, v) {
    if (!mo || u >= uh) return raw(u, v); const t = 1 - Math.abs(v - .5) * 2, q = smooth(0, 1, u / uh), g = 1 - Math.cos(t * Math.PI / 2), s = u + mo.corner[0] * g * (1 - q), q2 = clamp(u / uh / (t + 1e-4)) ** .55, vv = lerp(vm, v, Math.max(q2, q)); const p = raw(s, vv);
    const l = mo.lip * Math.exp(-((u - mo.lip * 1.2) ** 2) / (2 * (mo.lip * 1.5) ** 2)) * smooth(0, .15, t + .1); p[0] -= l * .5; p[1] += (v < .5 ? 1 : -1) * l * (u > 0 ? .7 : .0); p[2] *= 1 + l * 6; return p; }
  function normal(u, v) { const e = .0025, eu = Math.max(e, u * .02), u0 = Math.max(0, u - eu), u1 = Math.min(MAXS, u + eu), a = at(u0, v), b = at(u1, v), c = at(u, Math.max(0, v - .02)), d = at(u, Math.min(1, v + .02));
    const lo = v < .02, hi = v > .98; const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dv = lo ? [0, 0, 1] : hi ? [0, 0, -1] : [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; // sheet s runs opposite to model x
    let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; let l = Math.hypot(...n); if (l < 1e-12) return [-1, 0, 0]; n = n.map(x => -x / l); if (lo || hi) n[2] = 0; return n; }
  return { com, top, bot, wid, raw, at, normal, vAt, mo, vm, uh, tipY };
}

// ray tips: spread by distance along the edge, or pinned to rays when the points carry a third value a (0 first ray .. 1 last)
const tipLine = e => { if (e[0].length < 3) return curve2(e); const x = spline(e.map(p => [p[2], p[0]])), y = spline(e.map(p => [p[2], p[1]])); return t => [x(t), y(t)]; };
// fin(a, r): a 0 leading..1 trailing ray, r 0 base..1 tip -> [s, y, z]
export function finSurface(kind, F, sf, spec) {
  const paired = kind === 'pectoral' || kind === 'pelvic', edge = tipLine(F.edge), cv = Array.isArray(F.curve) ? F.curve : [F.curve || 0, F.curve || 0], sink = F.sink ?? .012; let base, z0 = 0, hinge = null, axis = null;
  if (paired) { const [A, B] = F.base, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], sk = sf.at(m[0], sf.vAt(m[0], m[1])); z0 = Math.max(0, sk[2] - (F.sink ?? .006)); base = a => [lerp(A[0], B[0], a), lerp(A[1], B[1], a)]; hinge = [m[0], m[1], z0];
    let d = [-(B[0] - A[0]), B[1] - A[1], 0]; const l = Math.hypot(...d); d = d.map(x => x / l); const t = edge(.5), r = [-(t[0] - m[0]), t[1] - m[1]]; axis = d[0] * r[1] - d[1] * r[0] > 0 ? d : d.map(x => -x); }
  else if (kind === 'caudal') { const T = sf.top(.975) * .92, B = sf.bot(.975) * .92; base = a => [.975 + (F.round ?? .012) * Math.sin(a * Math.PI), lerp(T, B, a)]; } // rays start under the last scales
  else { const up = F.up ?? (kind !== 'anal'), [s0, s1] = F.base; base = a => { const s = lerp(s0, s1, a); return [s, up ? sf.top(s) - sink : sf.bot(s) + sink]; }; }
  const bias = F.bias ?? 1;
  const at = (a, r) => { const p = base(a), t = edge(bias === 1 ? a : a ** bias), dx = t[0] - p[0], dy = t[1] - p[1], c = lerp(cv[0], cv[1], a), q = 4 * r * (1 - r) * .5 * c, z = (F.cup || 0) * r * r * Math.sin(a * Math.PI) + (F.wave || 0) * r * r * Math.sin(a * 11); return [p[0] + dx * r - dy * q, p[1] + dy * r + dx * q, z0 + z]; };
  if (F.thread) { // a long filament: a small fan that narrows to a thread. w = thread width, by = where the fan ends (0..1)
    const { w = .012, by = .3 } = F.thread, W = Math.hypot(F.base[1][0] - F.base[0][0], F.base[1][1] - F.base[0][1]) * .8;
    const mid = r => { const p = base(.5), t = edge(0), dx = t[0] - p[0], dy = t[1] - p[1], q = 4 * r * (1 - r) * .5 * cv[0]; return [p[0] + dx * r - dy * q, p[1] + dy * r + dx * q]; };
    const thread = (a, r) => { const c = mid(r), a0 = mid(Math.max(0, r - .01)), b0 = mid(Math.min(1, r + .01)), tx = b0[0] - a0[0], ty = b0[1] - a0[1], l = Math.hypot(tx, ty) || 1, h = lerp(W, 0, smooth(0, by, r)) + w * (1 - .72 * r) * smooth(0, by * .6, r), o = (a - .5) * h; return [c[0] - ty / l * o, c[1] + tx / l * o, z0]; };
    return { at: thread, base, hinge, axis, paired, len: Math.hypot(edge(0)[0] - base(.5)[0], edge(0)[1] - base(.5)[1]) }; }
  return { at, base, hinge, axis, paired, len: Math.hypot(edge(.2)[0] - base(.2)[0], edge(.2)[1] - base(.2)[1]) };
}
