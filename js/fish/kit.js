// FISH KIT. Turns a species description (plain data + a little GLSL) into geometry, GPU-painted textures and animated materials.
// Full guide with a worked example: docs/FISHKIT.md. Short form:
//
// A model file exports `build(kit, sp)` and returns a SPEC (or {variants:{m:SPEC, f:SPEC}} for species whose sexes differ).
// SHEET COORDINATES everywhere: [s, y, z] in standard lengths. s = 0 snout tip .. 1 end of peduncle, y up, z outwards (one side is
// described, the other is mirrored). These are the coordinates of docs/fish-a.md and fish-b.md.
//
// SPEC = {
//   com: .45                      s of the centre of mass (model origin)
//   profile: [[s, yTop, yBottom]…]   width: [[s, fullWidth]…]   mid: [[s, y of the widest point]]   (splines; the snout is rounded for you)
//   section: [[s, flank, back, belly]…]   cross-section exponents. flank 2 = round side, 3-5 = flat side; back/belly 2 = round,
//                                 1.2 = keel/ridge, 4+ = flat (pleco belly)
//   mouth: { corner: [s, y], lip: .003, open: .5 } | false        operculum: { s, y, r } | false      nostril: [s, y] | false
//   shape(p, s, v): edit p = [s, y, z] in place (humps, cheeks, eye bulges); v = 0 back .. 1 belly along the skin
//   eye: { at: [s, y], r, bulge: .38, up: 0, fwd: 0, iris: GLSL }   up/fwd tilt the axis
//   seg: [rings, segments]   segLow: same for the far LOD   fins: { dorsal, anal, caudal, adipose, pectoral, pelvic, extra, extra2 }   (see FIN below)
//   extras(b): array built with b.tube / b.sheet / b.mesh (barbels, spines, plates, tentacles, sucker mouth)
//   scales: { rows, len, from, to, relief, edge } | false      paint: GLSL `void paint(P p, inout Skin k)`   finPaint: GLSL `void finPaint(Fp f, inout FinSkin k)`
//   glsl: helper code placed before paint (use kit.band / kit.poly / kit.line)   tex: { body: 1024, fins: 1024, eye: 256 }
//   look: { clear, clearRough, plateTilt, plateRough, plateGain, trans, flesh, nightInk, nightPale }
//   vary: { hue, warp, shift, tone, scars, nick, night, nightFin, back, belly, fins }   variety: 1   number of painted versions of the skin
//   swim: { env: [a0, a1, a2], wave, pivot, bend, lag, ripple, fold, breathe }
// }
// FIN = { base: [s0, s1] (median) | [[s, y], [s, y]] (paired), edge: [[s, y]…] ray tips from the leading to the trailing ray,
//   curve: [lead, trail], rays, spines, branch: [r1, r2], col, rayCol, op, rayOp, thick, ragged, fade, flesh, baseCol, segLen, bias, round, up, foldW, seg: [across, along],
//   pose: { out, fold, swing, twist, splay } (paired, degrees), cup, sink, thread: { w, by } (filament), flex (pelvic: how softly it trails) }
import * as THREE from 'three';
import { applyUnderwater, makeDepthMaterial } from '../core/optics.js';
import { clamp, lerp, nextFrame, smooth } from '../core/util.js';
import { CELL, DEG, FIN_ID, MAXS, PAD, UMAX, band, curve2, f, finSurface, lin, line, makeSurface, poly, spline, vec3 } from './shape.js';
import { v4 } from './draw.js';
import { loadSkin } from './skins.js';

// ---------------------------------------------------------------- geometry
class Builder {
  constructor(sf, lo) { this.sf = sf; this.lo = lo; this.pos = []; this.nor = []; this.uv = []; this.k = []; this.col = []; this.idx = []; }
  vert(p, n, uv, k, c = [0, 0, 0, 0]) { const i = this.pos.length / 3; this.pos.push(this.sf.com - p[0], p[1], p[2]); this.nor.push(-n[0], n[1], n[2]); this.uv.push(...uv); this.k.push(...k); this.col.push(...c); return i; }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  /** Skin point: b.skin(s, y) -> {p, n} on the outside of the body at that side-view position. */
  skin(s, y) { const v = this.sf.vAt(s, y); return { p: this.sf.at(s, v), n: this.sf.normal(s, v), v }; }
  addGrid(P, nu, nv, o, wrapV) {
    if (this.lo) { nu = Math.max(1, Math.round(nu / 2)); nv = Math.max(wrapV ? 3 : 1, Math.round(nv / 2)); }
    const sides = o.mirror === false ? [1] : [1, -1], c = o.color ? [...lin(o.color), o.mix ?? 1] : [0, 0, 0, 0], c2 = o.tip ? [...lin(o.tip), o.mix ?? 1] : c, eps = 1e-3;
    for (const sd of sides) { const base = this.pos.length / 3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = P(u, v), un = wrapV ? Math.min(u, .94) : u, a = P(Math.max(0, un - eps), v), b = P(Math.min(1, un + eps), v), w = wrapV ? x => (x + 1) % 1 : clamp, e = P(un, w(v - eps)), g = P(un, w(v + eps)), du = b.map((x, k) => x - a[k]), dv = g.map((x, k) => x - e[k]);
        let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l * (o.flip ? -1 : 1));
        this.vert([p[0], p[1], p[2] * sd], [n[0], n[1], n[2] * sd], o.uv ? [o.uv[0] / UMAX, o.uv[1]] : [.5, .5], [o.at ?? p[0], (o.flex || 0) * u * u, (o.phase || 0) + (sd > 0 ? 0 : 2.1), 2], c.map((x, k) => lerp(x, c2[k], u))); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, q = [a, a + nv + 1, a + nv + 2, a + 1]; this.oriented(q); } }
  }
  oriented([a, b, c, d]) { const P = i => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], A = P(a), B = P(b), C = P(c), D = P(d), u = C.map((x, i) => x - A[i]), v = D.map((x, i) => x - B[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = [0, 1, 2].map(i => this.nor[a * 3 + i] + this.nor[b * 3 + i] + this.nor[c * 3 + i] + this.nor[d * 3 + i]); n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0 ? this.quad(a, b, c, d) : this.quad(a, d, c, b); }
  /** Tapered tube along [[s,y,z]…]. o: r (radius or [r0, r1]), sides, seg, flex (SL of tip sway), phase, color, tip, mix, uv:[s,v] (borrow skin texture there), at (spine station it is rigid to), mirror */
  tube(path, o = {}) { const c = curve2(path), r = Array.isArray(o.r) ? o.r : [o.r ?? .006, (o.r ?? .006) * .25], R = t => lerp(r[0], r[1], t) * (t > .97 ? Math.sqrt(Math.max(0, (1 - t) / .03)) : 1);
    const frame = t => { const a = c(Math.max(0, t - .01)), b = c(Math.min(1, t + .01)); let T = b.map((x, i) => x - a[i]); const l = Math.hypot(...T) || 1; T = T.map(x => x / l); const h = Math.abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let N = [T[1] * h[2] - T[2] * h[1], T[2] * h[0] - T[0] * h[2], T[0] * h[1] - T[1] * h[0]]; const m = Math.hypot(...N); N = N.map(x => x / m); return [N, [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]]]; };
    this.addGrid((u, v) => { const p = c(u), [N, B] = frame(u), a = v * Math.PI * 2, q = R(u), x = Math.cos(a) * q, y = Math.sin(a) * q * (o.flat ?? 1); return p.map((k, i) => k + N[i] * x + B[i] * y); }, o.seg ?? 8, o.sides ?? 6, { at: path[0][0], flip: true, ...o }, true); }
  /** Parametric surface fn(u, v) -> [s, y, z], u, v in 0..1. o: nu, nv, flip (turn normals), and the tube options for colour, uv, flex. */
  sheet(fn, o = {}) { this.addGrid(fn, o.nu ?? 8, o.nv ?? 8, o, false); }
  /** Any indexed BufferGeometry whose positions are sheet coordinates. */
  mesh(geo, o = {}) { const g = geo.index ? geo : geo.clone(), P = g.attributes.position, I = g.index ? g.index.array : [...Array(P.count).keys()]; if (!g.attributes.normal) g.computeVertexNormals(); const N = g.attributes.normal, c = o.color ? [...lin(o.color), o.mix ?? 1] : [0, 0, 0, 0];
    for (const sd of o.mirror === false ? [1] : [1, -1]) { const b = this.pos.length / 3; for (let i = 0; i < P.count; i++) this.vert([P.getX(i), P.getY(i), P.getZ(i) * sd], [N.getX(i), N.getY(i), N.getZ(i) * sd], o.uv ? [o.uv[0] / UMAX, o.uv[1]] : [.5, .5], [o.at ?? P.getX(i), 0, 0, 2], c); for (let i = 0; i < I.length; i += 3) sd > 0 ? this.idx.push(b + I[i], b + I[i + 2], b + I[i + 1]) : this.idx.push(b + I[i], b + I[i + 1], b + I[i + 2]); } }
  geometry() { const g = new THREE.BufferGeometry(), a = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), s)); a('position', this.pos, 3); a('normal', this.nor, 3); a('uv', this.uv, 2); a('aK', this.k, 4); a('aCol', this.col, 4); g.setIndex(this.idx); return g; }
}

function buildBody(spec, sf, seg, lo) {
  const b = new Builder(sf, lo), [nu, nv2] = seg, nv = nv2 >> 1, op = spec.operculum === false ? null : spec.operculum, mo = sf.mo, ring = [];
  const nt = lo ? 2 : 5, U = i => { if (i >= nu - nt) return 1 + (MAXS - 1) * (i - nu + nt) / nt; const t = i / (nu - nt); return lerp(t, t * t, .72); };
  const tail = spec.fins?.caudal && finSurface('caudal', spec.fins.caudal, sf, spec), tc = CELL.caudal; // skin over the tail base also knows its place on the fin, so it can borrow the fin's own rays
  const tailUv = p => { if (!tail || p[0] < .93) return [0, 0, 0, 0]; let a = clamp((sf.top(1) - p[1]) / (sf.top(1) - sf.bot(1))), r = clamp((p[0] - .975) / .25); const e = .01;
    for (let k = 0; k < 6; k++) { const c = tail.at(a, r), A = tail.at(a + e, r), R = tail.at(a, r + e), ax = (A[0] - c[0]) / e, ay = (A[1] - c[1]) / e, rx = (R[0] - c[0]) / e, ry = (R[1] - c[1]) / e, dx = p[0] - c[0], dy = p[1] - c[1], D = ax * ry - ay * rx; if (Math.abs(D) < 1e-9) break; a = clamp(a + (dx * ry - dy * rx) / D, .01, .98); r = clamp(r + (ax * dy - ay * dx) / D, 0, .6); }
    return [tc[0] + (a * (1 - 2 * PAD) + PAD) * tc[2], tc[1] + (r * (1 - 2 * PAD) + PAD) * tc[3], 1, 0]; };
  for (let i = 0; i <= nu; i++) { const u = U(i), r = []; for (let j = 0; j < nv * 2; j++) { const v = j <= nv ? j / nv : 2 - j / nv, sd = j <= nv ? 1 : -1, p = sf.at(u, v), n = sf.normal(u, v); if (j === 0 || j === nv) p[2] = 0;
    let jaw = 0, gill = 0; if (mo && v > .5) jaw = 1 - smooth(mo.corner[0] * .7, mo.corner[0] * 2.1, p[0]); if (op) gill = smooth(op.s - op.r * 1.3, op.s - .004, p[0]) * (1 - smooth(op.s - .002, op.s + .05, p[0])) * (1 - smooth(op.r * .7, op.r * 1.25, Math.abs(p[1] - op.y)));
    r.push(b.vert([p[0], p[1], p[2] * sd], [n[0], n[1], n[2] * sd], [u / UMAX, v], [p[0], jaw, gill, 0], tailUv(p))); } ring.push(r); }
  const strip = (A, B) => { for (let j = 0; j < nv * 2; j++) { const k = (j + 1) % (nv * 2); b.oriented([A[j], B[j], B[k], A[k]]); } };
  for (let i = 0; i < nu; i++) strip(ring[i], ring[i + 1]);
  if (mo) { let prev = ring[0]; for (const [ds, kz, w] of [[.010, .78, .9], [.045, .25, .4]]) { const r = []; for (let j = 0; j < nv * 2; j++) { const v = j <= nv ? j / nv : 2 - j / nv, sd = j <= nv ? 1 : -1, p = sf.at(0, v); r.push(b.vert([p[0] + ds, p[1] + (v < .5 ? .0015 : -.0015), p[2] * kz * sd], [-1, 0, 0], [0, v], [p[0], v > .5 ? w : 0, 0, 3], [.05, .012, .01, 1])); }
    for (let j = 0; j < nv * 2; j++) { const k = (j + 1) % (nv * 2); b.quad(r[j], prev[j], prev[k], r[k]); } prev = r; } }
  let eyeAxis = [0, 0, 1];
  if (spec.eye) { const e = spec.eye, [s0, y0] = e.at, R = e.r, C = b.skin(s0, y0), bulge = e.bulge ?? .42, na = lo ? 12 : 30, nr = lo ? 3 : 6; let ax = [C.n[0] * .45 - (e.fwd || 0), C.n[1] * .45 + (e.up || 0), 1]; const l = Math.hypot(...ax); ax = eyeAxis = ax.map(x => x / l);
    const e1 = [ax[2], 0, -ax[0]], m = Math.hypot(...e1), E1 = e1.map(x => x / m), E2 = [ax[1] * E1[2] - ax[2] * E1[1], ax[2] * E1[0] - ax[0] * E1[2], ax[0] * E1[1] - ax[1] * E1[0]]; if (E2[1] < 0) for (let i = 0; i < 3; i++) E2[i] = -E2[i];
    const rim = []; for (let j = 0; j < na; j++) { const a = j / na * 2 * Math.PI, q = E1.map((x, i) => C.p[i] + R * (Math.cos(a) * x + Math.sin(a) * E2[i])); const h = b.skin(q[0], clamp(q[1], sf.bot(q[0]) * .96, sf.top(q[0]) * .96)).p; rim.push((h[0] - q[0]) * ax[0] + (h[1] - q[1]) * ax[1] + (h[2] - q[2]) * ax[2]); }
    const pt = (rr, a) => { const x = ((a / (2 * Math.PI)) % 1 + 1) % 1 * na, i = Math.floor(x) % na, sk = lerp(rim[i], rim[(i + 1) % na], x - Math.floor(x)); const h = (sk - R * .10) * rr * rr + bulge * R * Math.sqrt(Math.max(0, 1 - rr * rr * .94)) - (rr > .99 ? R * .1 : 0); return E1.map((k, i) => C.p[i] + R * rr * (Math.cos(a) * k + Math.sin(a) * E2[i]) + ax[i] * h); };
    for (const sd of [1, -1]) { const rows = []; for (let i = 0; i <= nr; i++) { const rr = Math.sin(i / nr * Math.PI / 2) * 1.0, row = []; for (let j = 0; j < na; j++) { const a = j / na * 2 * Math.PI, p = pt(rr, a), x = rr * Math.cos(a), y = rr * Math.sin(a), g = bulge * .94 * rr / Math.sqrt(Math.max(.08, 1 - rr * rr * .94)); let n = ax.map((k, q) => k + g * (Math.cos(a) * E1[q] + Math.sin(a) * E2[q])); const ln = Math.hypot(...n); n = n.map(k => k / ln);
      row.push(b.vert([p[0], p[1], p[2] * sd], [n[0], n[1], n[2] * sd], [x, y], [s0, sd, 0, 1])); } rows.push(row); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const k = (j + 1) % na; b.oriented([rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k]]); } } }
  spec.extras?.(b); const geo = b.geometry(); geo.userData.eyeAxis = eyeAxis; return geo;
}

function buildFins(spec, sf, lo) {
  const g = { pos: [], nor: [], uv: [], k: [], b: [], idx: [] }, list = [];
  for (const [kind, F0] of Object.entries(spec.fins || {})) { if (!F0) continue; const F = { ...F0 }, id = FIN_ID[kind], S = finSurface(kind, F, sf, spec), cell = CELL[kind], [na, nr] = (F.seg || [Math.max(4, Math.min(22, Math.round((F.rays || 10) * .8))), 7]).map(x => lo ? Math.max(2, Math.round(x * .5)) : x); list.push({ kind, id, F, S, cell });
    for (const sd of S.paired ? [1, -1] : [1]) { const base = g.pos.length / 3;
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nr; j++) { const a = i / na, r = j / nr, p = S.at(a, r), h = S.hinge || (kind === 'caudal' ? [1, p[1], 0] : [...S.base(a), 0]); g.pos.push(sf.com - p[0], p[1], p[2] * sd);
        const e = .01, u0 = S.at(Math.max(0, a - e), r), u1 = S.at(Math.min(1, a + e), r), v0 = S.at(a, Math.max(0, r - e)), v1 = S.at(a, Math.min(1, r + e)), U = u1.map((x, q) => x - u0[q]), V = v1.map((x, q) => x - v0[q]); let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const l = (Math.hypot(...n) || 1) * (n[2] < 0 ? -1 : 1); n = l && Math.hypot(...n) > 1e-12 ? n.map(x => x / l) : [0, 0, 1];
        g.nor.push(-n[0], n[1], n[2] * sd); g.uv.push(cell[0] + (a * (1 - 2 * PAD) + PAD) * cell[2], cell[1] + (r * (1 - 2 * PAD) + PAD) * cell[3]); g.k.push(id, r, a, sd); g.b.push(sf.com - h[0], h[1], h[2] * sd, F.foldW ? F.foldW(a) : 1 - .35 * a); }
      for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) { const a = base + i * (nr + 1) + j; g.idx.push(a, a + nr + 1, a + nr + 2, a, a + nr + 2, a + 1); } } }
  const geo = new THREE.BufferGeometry(), A = (n, d, s) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), s)); A('position', g.pos, 3); A('normal', g.nor, 3); A('uv', g.uv, 2); A('aK', g.k, 4); A('aBase', g.b, 4); geo.setIndex(g.idx);
  return { geo, list };
}

// ---------------------------------------------------------------- materials
const VERT = /* glsl */`
attribute vec4 iA, iB, iC, aK; // iA phase amp bend flare, iB pect pectPhase mouth pale, iC seed sex lagged bend, lagged speed
uniform vec4 uSw0, uSw1, uSw2, uSw3, uJaw, uForm; uniform vec3 uEyeAx;
float fkEnv(float s){ s = clamp(s, 0., 1.4); return max(.004, uSw0.x + uSw0.y * s + uSw0.z * s * s); }
float fkW(float s){ return fkEnv(s) * iA.y * sin(iA.x - 6.2832 * s / uSw0.w - uSw1.z * smoothstep(.95, 1.35, s)); }
void fkBend(inout vec2 q, float kp){ float xp = uSw1.w - uSw1.x, u = max(0., xp - q.x), ph = kp * u; if (u <= 0. || abs(kp) < 1e-4) return; q = vec2(xp - sin(ph) / kp + q.y * sin(ph), (1. - cos(ph)) / kp + q.y * cos(ph)); }
void fkR(inout vec2 p, float t){ float c = cos(t), s = sin(t); p = vec2(p.x * c + p.y * s, -p.x * s + p.y * c); }
// spine frame at station s0: moves p (rest position) and turns n
float fkSwim(inout vec3 p, inout vec3 n, float s0){
  float x0 = uSw1.w - s0, w = fkW(s0), sl = (fkW(s0 + .02) - fkW(s0 - .02)) / .04, psi = atan(sl), kp = iA.z * uSw1.y / (1.15 - uSw1.x);
  float phi = kp * max(0., s0 - uSw1.x), phc = kp * max(0., uSw1.w - uSw1.x), th = psi + phi - phc; vec2 F = vec2(x0, w), C = vec2(0.); fkBend(F, kp); fkBend(C, kp); F -= C; fkR(F, -phc);
  vec2 r = vec2(p.x - x0, p.z); fkR(r, th); p = vec3(F.x + r.x, p.y, F.y + r.y); vec2 m = n.xz; fkR(m, th); n.xz = m; return th; }
// every fish has its own build: depth of the back and the belly, steepness of the forehead. uForm: amount above, amount below, fin length, -
float fkr(float k){ return fract(sin((iC.x + k) * 91.345) * 47453.5453) * 2. - 1.; }
float fkForm(float x, float y){ float s = uSw1.w - x, b = smoothstep(.10, .45, s) * smoothstep(1.0, .62, s), h = smoothstep(.0, .12, s) * smoothstep(.42, .16, s); return y > 0. ? 1. + uForm.x * (fkr(.31) * b + .55 * fkr(.47) * h) : 1. + uForm.y * fkr(.59) * b; }
vec3 fkRotAx(vec3 v, vec3 a, float t){ return v * cos(t) + cross(a, v) * sin(t) + a * dot(a, v) * (1. - cos(t)); }
`;
const BODY_VERT = VERT + /* glsl */`
attribute vec4 aCol;
varying vec2 vFuv; varying vec3 vTan, vEyeV; varying float vPart, vSide; varying vec4 vI, vCol;
float fkBody(inout vec3 p, inout vec3 n){
  float part = aK.w, br = .5 + .5 * sin(uTime * (7. + 3. * iC.x) + iC.x * 60.), op = max(iB.z, .10 * br * uSw2.w);
  p.y *= fkForm(uSw1.w - aK.x, p.y);
  if (part < .5 || part > 2.5) { float a = -aK.y * op * uJaw.z; vec2 d = p.xy - uJaw.xy; float c = cos(a), s = sin(a); p.xy = uJaw.xy + mix(d, vec2(d.x * c - d.y * s, d.x * s + d.y * c), step(.001, aK.y)); p.z += sign(p.z) * aK.z * (br * .006 + iB.z * .010) * uSw2.w; }
  else if (part > 1.5) { p.y += aK.y * sin(uTime * 2.6 + aK.z + iC.x * 40.) * .6; p.z += aK.y * sin(uTime * 1.9 + aK.z * 1.7 + iC.x * 25.); }
  return fkSwim(p, n, aK.x); }
`;
const FIN_VERT = VERT + /* glsl */`
attribute vec4 aBase; uniform vec3 uPecAx, uPelAx; uniform vec4 uPecP, uPelP, uPair;
uniform vec2 uPelF; varying vec2 vFuv; varying vec4 vI; varying vec3 vR;
void fkFin(inout vec3 p, inout vec3 n){
  float kind = aK.x, r = aK.y, a = aK.z, sd = aK.w, r2 = r * r, t = uTime + iC.x * 50.; vec3 root = aBase.xyz; root.y *= fkForm(root.x, root.y);
  p = root + (p - aBase.xyz) * (1. + uForm.z * fkr(.71 + kind * .13) * (kind == 4. ? .4 : kind == 2. ? .5 : 1.)); float s0 = uSw1.w - p.x;
  if (kind > 3.5 && kind < 5.5) { bool pc = kind < 4.5; vec3 ax = pc ? uPecAx : uPelAx; vec4 q = pc ? uPecP : uPelP; float sw = pc ? iB.x : .12 + .25 * iB.x, ph = pc ? iB.y + sd * uPair.x : t * 2.1 + sd; // q: out, fold, swing, twist
    float an = mix(q.y, q.x, smoothstep(0., .5, sw)) + q.z * sw * sin(ph - r * 1.1) + q.w * (.15 + sw) * (a - .5) * cos(ph - r * .8) + (pc ? .05 : .06) * sin(t * 1.7 + r * 2. + sd); an += (iA.w - .4) * (pc ? 0. : .35);
    vec3 e = (p - root) * vec3(1., 1., sd), m = n * vec3(1., 1., sd); e = fkRotAx(e, ax, an); m = fkRotAx(m, ax, an); float sp = pc ? uPair.y : uPair.z; e = fkRotAx(e, vec3(1., 0., 0.), -sp); m = fkRotAx(m, vec3(1., 0., 0.), -sp);
    if (!pc) { // ventral fins are soft: they stream back with speed, trail behind a turn and sway, each side in its own time. The angle grows towards the tip, so the ray curves
      float k = r * uPelF.x * .85, bk = k * (.36 * iC.w + .13 * sin(t * 2.3 - r * 1.9 + sd * 1.1) + .10 * fkr(.83 + sd * .1)), sw = k * (.65 * iC.z * sd + .16 * sin(t * 1.7 - r * 2.4 + sd * 2.) + .06 * sin(t * 4.1 - r * 5. + sd)); float c = cos(bk), s = sin(bk); e.xy = vec2(e.x * c + e.y * s, e.y * c - e.x * s); c = cos(sw); s = sin(sw); e.yz = vec2(e.y * c - e.z * s, e.z * c + e.y * s); }
    p = root + e * vec3(1., 1., sd); n = m * vec3(1., 1., sd); fkSwim(p, n, uSw1.w - aBase.x); return; }
  if (kind > 1.5 && kind < 2.5) { float k = 1. + (iA.w - .5) * .34 * smoothstep(0., .6, r); p.y *= k; float f2 = r2 * uSw2.y; float w = f2 * (.55 * iA.y * sin(iA.x - 7.6 - r * 1.6 + abs(p.y) * 5.) * .10 + .010 * sin(t * 2.3 + p.y * 22. + r * 3.)); p.z += w; n.y += .22 * r * uSw2.y * sin(p.y * 24. + t * 1.4); fkSwim(p, n, s0); return; }
  { float up = kind == 1. ? -1. : 1.; vec3 e = p - root; if (kind > 5.5) up = sign(e.y); float fo = (.6 - iA.w) * uSw2.z * aBase.w * up, c = cos(fo), s = sin(fo); e.xy = vec2(e.x * c - e.y * s, e.x * s + e.y * c); p = root + e;
    float h = length(e.xy); s0 = uSw1.w - p.x; p.z += uSw2.y * h * r * (-.55 * iA.y * fkEnv(s0) * 6. * cos(iA.x - 6.2832 * s0 / uSw0.w - r) - iC.z * .30 + .10 * sin(t * 2.2 - s0 * 15.) + .05 * sin(t * 3.7 - s0 * 31. + r * 2.) + .11 * iB.x * r * sin(iB.y - s0 * 17.)); n.x += .30 * uSw2.y * r * (cos(t * 2.2 - s0 * 15.) + 1.3 * iB.x * cos(iB.y - s0 * 17.)); fkSwim(p, n, s0); } // the soft fin edges ripple in step with the rowing pectorals
}
`;
const GUANINE = /* glsl */`
// Reflective cell layer. Colour comes from a wavelength that slides with the light/view half angle; purity 0 is plain silver.
vec3 fkSpec(float nm){ vec3 c = exp(-pow((vec3(nm) - vec3(608., 540., 458.)) / vec3(50., 46., 44.), vec3(2.))); c.r += .16 * exp(-pow((nm - 425.) / 24., 2.)); return c / (.22 + max(c.r, max(c.g, c.b))) * 1.15; }
vec3 fkIrCol(vec3 ir, float vh){ float nm = 380. + 320. * ir.x; return mix(vec3(.93, .95, .92), fkSpec(nm * (1. + .15 * (vh * vh - .5))), ir.y); }
float fkD(float nh, float ro){ float a = ro * ro, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.1416 * d * d); }
`;
const BODY_FRAG_PARS = GUANINE + /* glsl */`
vec3 fkUnit(vec3 v){ float l = dot(v, v); return l > 1e-12 ? v / sqrt(l) : vec3(1., 0., 0.); } // normalize() of a zero vector is an invalid pixel (NaN), seen on Direct3D
uniform sampler2DArray tS0, tS2; uniform sampler2D tS1, tE0, tE1, tF0, tF1; uniform vec4 uLook, uLook2, uVary, uVary2, uSw3, uGuard; uniform vec3 uFlesh, uNightInk, uNightPale;
varying vec2 vFuv; varying vec3 vTan, vEyeV; varying float vPart, vSide; varying vec4 vI, vCol;
float fkTail = 0., fkRidge = 0.; vec4 fkS1; vec3 fkIr = vec3(0.); float fkTrans = 0., fkCoat = 0., fkEye = 0., fkCav = 1.; vec2 fkIris = vec2(0.);
float fkh(float x){ return fract(sin(x * 91.345) * 47453.5453); }
float fkn(float x, float k){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(fkh(fract(i * .137 + k)), fkh(fract((i + 1.) * .137 + k)), f); }
float fkIgn(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
const BODY_FRAG_COLOR = /* glsl */`
{ float sd = vSide < 0. ? 1. : 0., se = vI.x; vec2 uv = vFuv; float mid = 4. * uv.y * (1. - uv.y), fs = vFuv.x * ${f(UMAX)};
  // pattern warp: slow waves, different on every fish and on each flank, move, bend, widen and narrow the markings
  float wy = smoothstep(.22, .4, uv.x), wx = smoothstep(uVary2.y, uVary2.y + .16, uv.x) * smoothstep(.93, .80, uv.x);
  uv += mid * vec2(wx * uVary2.x * (sin(uv.x * 9.5 + uv.y * 4.6 + se * 71. + sd * 2.3) + .55 * sin(uv.x * 19. - uv.y * 9. + se * 133. + sd * 5.1)), wy * uVary.y * (sin(uv.x * 6.5 + se * 40. + sd * 9.) + .5 * sin(uv.x * 15. + se * 91. + sd * 4.)));
  float lay = floor(fkh(se + .61 + sd * .17) * uVary2.z * .9999);
  vec3 ev = normalize(vEyeV); vec2 iq = vFuv - ev.xy / max(ev.z, .42) * uLook2.w * (1. - .6 * dot(vFuv, vFuv)); fkIris = iq; vec2 euv = iq / 2.2 + .5; // looking through the cornea onto the iris plane
  vec4 s0 = texture(tS0, vec3(uv, lay)), s2 = texture(tS2, vec3(uv, lay)), e0 = texture2D(tE0, euv), e1 = texture2D(tE1, euv); fkS1 = texture2D(tS1, uv); float ni = 0.;
  if (vPart > .5 && vPart < 1.5) { fkEye = 1.; diffuseColor.rgb = e0.rgb; fkIr = e1.rgb; fkS1 = vec4(.5, .5, .5, 1.); fkCoat = 1.; fkCav = 1. - .6 * smoothstep(.78, 1., length(vFuv)); }
  else { diffuseColor.rgb = mix(s0.rgb, vCol.rgb, vCol.a); fkTrans = s0.a * uLook2.x; fkIr = s2.rgb; fkIr.z *= 1. - vCol.a; fkCoat = uLook.x; fkCav = fkS1.a; ni = (s2.a * 2. - 1.) * (1. - vCol.a); if (vCol.a > .5) fkS1 = vec4(.5, .5, .5, 1.);
    fkRidge = vPart < .5 ? smoothstep(.20, .03, vFuv.y) : 0.;
    if (vPart < .5 && fs > .93 && vCol.b > .5) { // tail base: the last scales end in an irregular scalloped line, the fin rays run out from under them, then the skin dissolves into the fin
      vec4 f0 = texture2D(tF0, vCol.rg), f1 = texture2D(tF1, vCol.rg); float row = vFuv.y * uSw3.x + .5 * se, sc = 1. - pow(abs(fract(row) * 2. - 1.), 2.), edge = 1.004 + uSw3.y * (sc * .55 + .9 * fkn(row * .43, se + sd * .3) - .5) + .018 * (fkn(vFuv.y * 9. + 3., se + sd * .7) - .5);
      fkTail = smoothstep(edge - .006, edge + .012, fs); diffuseColor.rgb = mix(diffuseColor.rgb, f0.rgb, fkTail); fkIr = mix(fkIr, vec3(f1.y, f1.w, f1.z), fkTail); fkS1 = mix(fkS1, vec4(.5, .5, .5, 1.), smoothstep(.975, 1.01, fs)); fkCav = mix(fkCav, 1., smoothstep(.965, 1.0, fs)); fkTrans = mix(fkTrans, 1., fkTail); fkCoat *= 1. - fkTail;
      float al = 1. - smoothstep(edge + .010, edge + .034, fs + .010 * (fkn(vFuv.y * 60., se) - .5)); al *= smoothstep(${f(MAXS)}, ${f(MAXS - .006)}, fs); al += (fkIgn(gl_FragCoord.xy) - .5) * .24 * step(.01, al) * step(al, .99); if (al < uGuard.y) discard; diffuseColor.a = clamp(al, 0., 1.); }
    if (fkh(se + 3.) < uVary.w) { vec2 c = vec2(.3 + .55 * fkh(se + 5. + sd), .25 + .5 * fkh(se + 7. + sd)); float sc = smoothstep(.030, .012, length((vFuv - c) * vec2(1.1, .42)) * (.8 + .5 * fkn(vFuv.x * 70. + vFuv.y * 40., se))); fkIr.z *= 1. - .85 * sc; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .25, .20), sc * .5); } }
  // night: a pattern painted for the dark spreads or withdraws; a trace of it shows by day, stronger in some fish than in others
  float pale = vI.y, nk = clamp(pale * 1.25 + uVary2.w * (fkh(se + .29) - .45), -.4, 1.), up = max(ni, 0.) * nk, dn = max(-ni, 0.) * max(nk, 0.); diffuseColor.rgb = mix(diffuseColor.rgb, uNightInk, up); diffuseColor.rgb = mix(diffuseColor.rgb, uNightPale * (.8 + .4 * fkS1.a), dn); fkIr.z *= 1. - .8 * max(up, 0.);
  vec3 hs = vec3(fkh(se + 1.), fkh(se + 1.7), fkh(se + 2.9)) - .5; float tone = 1. + hs.x * uVary.z; fkIr.x += (fkh(se + 2.) - .5) * uVary.x / 160. * fkIr.y - pale * .16 * fkIr.y; fkIr.y *= 1. - .35 * pale; fkIr.z *= (1. - .72 * pale) * (1. + hs.y * uVary.z * .8);
  diffuseColor.rgb *= tone * mix(vec3(1.), vec3(1. + hs.z * .30, 1., 1. - hs.z * .45), uVary.z * (1. - fkEye)); float l = dot(diffuseColor.rgb, vec3(.35, .5, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.05, .98, .9) + .02 * (1. - up), pale * .5 * (1. - fkEye));
  fkIr = clamp(fkIr, 0., 1.); diffuseColor.rgb *= mix(1., fkCav, .8) * (1. - .65 * fkIr.z);
  { float dk = uLook2.z * (1. - fkEye) * smoothstep(.12, .015, dot(diffuseColor.rgb, vec3(.333)) + .5 * fkIr.z); fkCoat *= 1. - dk; fkCav *= 1. - .75 * dk; } // look.matte: no wet gloss on black pigment
  // the slime coat is thin and broken along the back, so the lamp leaves no hard strip there
  fkCoat *= 1. - fkRidge * (.62 + .36 * fkn(vFuv.x * 34., se + 1.) ); }
`;
const BODY_FRAG_NORMAL = /* glsl */`
normal = fkUnit(normal); if (fkEye > .5) { normal = normalize(mix(normal, normalize(vTan), .75) - .25 * (normal - normalize(vTan))); }
else { vec3 T = fkUnit(vTan - normal * dot(vTan, normal)), B = cross(normal, T) * (vSide < 0. ? -1. : 1.); vec2 sl = (fkS1.xy * 2. - 1.) * 2. * uLook2.y; normal = normalize(normal - T * sl.x - B * sl.y); }
`;
const BODY_FRAG_LIGHT = /* glsl */`
{ vec3 V = geometryViewDir, N = normal, T = fkUnit(vTan - N * dot(vTan, N)), Bd = fkEye > .5 ? vec3(0.) : cross(N, T) * (vSide < 0. ? -1. : 1.); vec3 Np = normalize(N - Bd * uLook.y), L = uwSunDirV, H = fkUnit(L + V);
  float nv = saturate(dot(Np, V)), vh = saturate(dot(V, H)), nh = saturate(dot(Np, H)), nl = dot(N, L); vec3 amb = mix(vec3(1.), uwDown(vUwPos), .85) * uAmbient;
  float rim = smoothstep(-.02, .22, dot(normalize(vNormal), V)); reflectedLight.indirectSpecular *= rim; clearcoatSpecularIndirect *= rim; clearcoatSpecularDirect *= rim; reflectedLight.directSpecular *= rim; // edge pixels can carry back-facing normals
  float lob = fkD(nh, uLook.z) * .7 + fkD(nh, min(1., uLook.z * 1.55)) * .5; vec3 g = fkIrCol(fkIr, vh) * (lob * saturate(nl * .75 + .28) / (4. * max(.3, vh)));
  reflectedLight.directSpecular += uwSunLit * g * fkIr.z * uLook.w * fkCav * rim; reflectedLight.directSpecular *= 1. - .55 * fkRidge;
  reflectedLight.indirectSpecular += fkIrCol(fkIr, .55 + .25 * nv) * getIBLRadiance(V, Np, .55) * amb * fkIr.z * uLook.w * 1.25 * fkCav * rim;
  clearcoatSpecularIndirect *= .3; reflectedLight.indirectDiffuse *= .62 + .38 * dot(N, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)); // the lower flank faces the darker half of the tank
  // light that entered the thin body elsewhere comes back out: soft terminator, warm where the flesh is thin
  float wrap = saturate((nl + .6) / 1.6); wrap = wrap * wrap - saturate(nl) * .6; reflectedLight.directDiffuse += uwSunLit * RECIPROCAL_PI * (diffuseColor.rgb * max(0., wrap) * .9 + uFlesh * diffuseColor.rgb * (.06 + .34 * saturate(-nl))) * fkTrans; }
`;
// wet silver can mirror a caustic line; keep the peak just under the bloom threshold, so it glints instead of glowing like a lamp
const GUARD = /* glsl */`outgoingLight = min(max(outgoingLight, vec3(0.)), vec3(64.)); { float hi = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), kn = uGuard.x * .52; if (hi > kn) outgoingLight *= (kn + (uGuard.x - kn) * (1. - exp(-(hi - kn) / (uGuard.x - kn)))) / hi; }`;
const FIN_FRAG_PARS = GUANINE + /* glsl */`uniform sampler2D tF0, tF1; uniform vec4 uVary, uGuard, uFin2; uniform vec2 uFinLook; varying vec2 vFuv; varying vec4 vI; varying vec3 vR; vec4 fkF1;
float fkh(float x){ return fract(sin(x * 91.345) * 47453.5453); }
`;

function materials(ctx, spec, geo, fins, tex, com) {
  const L = { clear: .35, clearRough: .28, plateTilt: .55, plateRough: .5, plateGain: .6, trans: 1, bump: 1, irisDepth: .22, flesh: '#ffd0b8', finTrans: .85, nightInk: '#2a1a12', nightPale: '#8f938c', ...spec.look }, V = { hue: 14, warp: .012, shift: .008, tone: .22, scars: .06, nick: .25, night: 0, back: .05, belly: .05, fins: .12, ...spec.vary }, guard = ctx.fishGuard ||= v4(1.4, .04, 0, 0), rows = tex.rows;
  const S = { env: [.02, -.08, .16], wave: 1.05, pivot: .24, bend: 1.1, lag: .9, ripple: 1, fold: .55, breathe: 1, ...spec.swim }, mo = spec.mouth === false ? null : { open: .5, corner: [.045, -.03], ...spec.mouth }, pp = { out: 38, fold: 8, swing: 30, twist: 22, splay: 0, phase: .4, ...spec.fins?.pectoral?.pose }, pl = { out: 24, fold: 14, swing: 14, twist: 10, splay: 0, ...spec.fins?.pelvic?.pose };
  const ax = k => new THREE.Vector3(...(fins.list.find(x => x.kind === k)?.S.axis || [0, 1, 0])), ea = geo.userData.eyeAxis;
  const swim = { uSw0: v4(...S.env, S.wave), uSw1: v4(S.pivot, S.bend, S.lag, com), uSw2: v4(0, S.ripple, S.fold, S.breathe), uSw3: v4(Math.max(9, rows[0] * .5), Math.min(.022, rows[1] * .75), 0, 0), uForm: v4(V.back, V.belly, V.fins, 0), uJaw: mo ? v4(com - mo.corner[0] * 1.05, mo.corner[1] + .002, mo.open, 0) : v4(0, 0, 0, 0), uEyeAx: { value: new THREE.Vector3(-ea[0], ea[1], ea[2]) } };
  const vary = v4(V.hue, V.warp, V.tone, V.scars), id = spec.key ? ':' + spec.key : '';
  const body = applyUnderwater(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 0, ior: 1.36, clearcoat: 1, clearcoatRoughness: L.clearRough, alphaToCoverage: true }), { key: 'fishbody' + id,
    uniforms: { ...swim, tS0: { value: tex.body[0].texture }, tS1: { value: tex.body[1].texture }, tS2: { value: tex.body[2].texture }, tE0: { value: tex.eye[0].texture }, tE1: { value: tex.eye[1].texture }, tF0: { value: tex.fins[0].texture }, tF1: { value: tex.fins[1].texture }, uGuard: guard, uVary2: v4(V.shift, (spec.operculum?.s ?? .28) + .01, spec.variety ?? 1, V.night), uNightInk: { value: new THREE.Color(L.nightInk) }, uNightPale: { value: new THREE.Color(L.nightPale) }, uLook: v4(L.clear, L.plateTilt, L.plateRough, L.plateGain), uLook2: v4(L.trans, L.bump, L.matte ?? 0, L.irisDepth), uVary: vary, uFlesh: { value: new THREE.Color(L.flesh) } },
    vertexPars: BODY_VERT,
    vertexNormal: `{ vec3 fp = position; vSide = position.z; float th = fkBody(fp, objectNormal); vFuv = uv; vPart = aK.w; vI = vec4(iC.x, iB.w, iC.y, iB.z); vCol = aCol; mat3 im = mat3(instanceMatrix); vec3 t = vec3(-1., 0., 0.); vEyeV = vec3(0., 0., 1.);
      if (vPart > .5 && vPart < 1.5) { vec3 e3 = uEyeAx * vec3(1., 1., aK.y), e1 = normalize(cross(vec3(0., 1., 0.), e3)) * -aK.y, e2 = cross(e3, e1) * -aK.y; if (e2.y < 0.) e2 = -e2; vec2 q = e1.xz; fkR(q, th); e1.xz = q; q = e2.xz; fkR(q, th); e2.xz = q; q = e3.xz; fkR(q, th); e3.xz = q;
        vec3 dv = -(viewMatrix * modelMatrix * instanceMatrix * vec4(fp, 1.)).xyz; mat3 nm = normalMatrix * im; vEyeV = vec3(dot(dv, normalize(nm * e1)), dot(dv, normalize(nm * e2)), dot(dv, normalize(nm * e3))); vTan = normalize(nm * e3); }
      else { vec2 q = t.xz; fkR(q, th); vTan = normalize(normalMatrix * (im * vec3(q.x, 0., q.y))); } }`,
    vertexDeform: '{ vec3 dn = vec3(0., 0., 1.); fkBody(transformed, dn); }',
    fragPars: BODY_FRAG_PARS + (spec.fragPars || ''), fragColor: BODY_FRAG_COLOR + (spec.fragColor || ''), fragRough: 'roughnessFactor = mix(mix(fkS1.b, .72, fkRidge * (.5 + .5 * fkn(vFuv.x * 23., vI.x))), .35, fkEye);', fragNormal: BODY_FRAG_NORMAL, fragLight: BODY_FRAG_LIGHT, fragFinal: GUARD,
    onCompile: sh => { // look up shadows slightly nearer the light: flanks are almost parallel to it and would show acne
      sh.vertexShader = sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\n worldPosition.xyz -= uSunDir * (aK.w > .5 && aK.w < 1.5 ? .06 : .016);\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat = fkCoat; material.clearcoatF0 = vec3(.022); material.clearcoatF90 = .09; material.specularF90 = .08; material.clearcoatRoughness = fkEye > .5 ? .09 : mix(material.clearcoatRoughness, .6, fkRidge * .8); material.specularColor *= mix(1., fkCav, .7) * (1. - .95 * fkEye); material.specularF90 *= 1. - fkEye; material.specularColorBlended = material.specularColor;`); } });
  const fin = applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .45, metalness: 0, transparent: true, depthWrite: !!spec.finShadow, side: THREE.DoubleSide, forceSinglePass: true }), { key: 'fishfin' + id + (spec.finShadow ? ':s' : ''), translucency: L.finTrans,
    onCompile: spec.finShadow ? sh => { // a fin that casts shadows stands edge-on to the light: look them up well above the fish, or it stripes itself
      sh.vertexShader = sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\n worldPosition.xyz -= uSunDir * length(instanceMatrix[0].xyz) * .5;\n#endif'); } : null,
    uniforms: { ...swim, uPecAx: { value: ax('pectoral') }, uPelAx: { value: ax('pelvic') }, uPecP: v4(pp.out * DEG, pp.fold * DEG, pp.swing * DEG, pp.twist * DEG), uPelP: v4(pl.out * DEG, pl.fold * DEG, pl.swing * DEG, pl.twist * DEG), uPair: v4(pp.phase, pp.splay * DEG, pl.splay * DEG, 0), tF0: { value: tex.fins[0].texture }, tF1: { value: tex.fins[1].texture }, uVary: vary, uGuard: guard, uPelF: { value: new THREE.Vector2(spec.fins?.pelvic?.flex ?? .45, 0) }, uFin2: v4(V.nick, V.nightFin ?? 0), uFinLook: { value: new THREE.Vector2(L.finBump ?? 1, L.plateGain) } },
    vertexPars: FIN_VERT, vertexNormal: '{ vec3 fp = position; fkFin(fp, objectNormal); objectNormal = normalize(objectNormal); vFuv = uv; vI = vec4(iC.x, iB.w, iC.y, 0.); vR = aK.yzx; }', vertexDeform: '{ vec3 dn = vec3(0., 0., 1.); fkFin(transformed, dn); }',
    fragPars: FIN_FRAG_PARS, fragColor: `{ vec4 c = texture2D(tF0, vFuv); fkF1 = texture2D(tF1, vFuv); float l = dot(c.rgb, vec3(.35, .5, .15)); c.rgb = mix(c.rgb, vec3(l), vI.y * .4); c.rgb = mix(c.rgb, vec3(.16, .165, .15), uFin2.y * vI.y * (1. - smoothstep(.01, .07, l))); diffuseColor = c;
      float se = vI.x, nf = fkh(se + 4.4), kd = vR.z; // about one fish in four carries a nick or a split in one of its fins
      if (fkh(se + 6.1) < uFin2.x && abs(kd - floor(nf * 3.)) < .5) { float a0 = .25 + .6 * fkh(se + 8.3), dp = .08 + .18 * fkh(se + 9.7), w = (vR.x - (1. - dp)) / dp, jag = .012 * sin(vR.x * 90. + se * 50.); diffuseColor.a *= smoothstep(-.01, .012, abs(vR.y - a0 + jag + (vR.x - 1.) * .06) - max(w, 0.) * mix(.010, .07, fkh(se + 2.2)) + step(w, 0.) * .02); }
      if (diffuseColor.a < .02) discard; }`, fragFinal: GUARD,
    fragNormal: `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vFuv), s1 = dFdy(vFuv); vec3 T = q0 * s1.y - q1 * s0.y; T = T * sign(s0.x * s1.y - s1.x * s0.y); float l = dot(T, T); if (l > 0.) normal = normalize(normal - normalize(T) * (fkF1.x * 2. - 1.) * 2. * uFinLook.x); }`,
    fragLight: `{ float dk = mix(.05, 1., smoothstep(.0, .20, dot(diffuseColor.rgb, vec3(.333)))); reflectedLight.indirectSpecular *= dk; reflectedLight.directSpecular *= dk; // black pigment stays black: no grey film over dark bars
      vec3 H = normalize(uwSunDirV + geometryViewDir); float vh = saturate(dot(geometryViewDir, H)); vec3 ir = vec3(fkF1.y, fkF1.w, fkF1.z); reflectedLight.directSpecular += uwSunLit * fkIrCol(ir, vh) * (fkD(saturate(dot(normalize(normal + H * .8), H)), .6) * .22 * ir.z * uFinLook.y);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * getIBLIrradiance(-normal) * RECIPROCAL_PI * .5; }` });
  const opaque = spec.finShadow;
  return { body, fin, bodyDepth: makeDepthMaterial(body), finDepth: opaque ? makeDepthMaterial(fin, { map: tex.fins[0].texture, alphaTest: .45 }) : null };
}

/** Assemble a spec: geometry, skin maps, materials. name = its finished skin (skins.js); without one it is painted here. Used by render.js. */
export async function assemble(ctx, spec, name) {
  const tier = ctx.qualityName, q = tier === 'low' ? .6 : tier === 'medium' ? .85 : 1, sf = makeSurface(spec), seg = (spec.seg || [48, 28]).map(x => Math.max(12, Math.round(x * q / 2) * 2)), sizes = skinSizes(spec, tier, /low|medium/.test(tier) || matchMedia('(pointer:coarse)').matches ? 2 : 1), r = ctx.renderer;
  const bodyGeo = buildBody(spec, sf, seg), fins = buildFins(spec, sf); await nextFrame(); const tex = name && await loadSkin(r, name, sizes) || await (await import('./paint.js')).paintSkin(r, spec, sf, fins.list, sizes);
  await nextFrame(); const lo = { bodyGeo: buildBody(spec, sf, spec.segLow || [24, 16], true), finGeo: buildFins(spec, sf, true).geo };
  return { bodyGeo, finGeo: fins.geo, lo, ...materials(ctx, spec, bodyGeo, fins, tex, sf.com), textures: tex, surface: sf, hasFins: fins.list.length > 0, finShadow: !!spec.finShadow };
}
/** Widths of the skin maps: body colour, relief, reflection; fins colour, relief; eye. Full size only where it shows: colour and relief of the big fish. Reflection maps are smooth and never need more than 1024. */
export function skinSizes(spec, tier = 'high', div = 1) { const t = { body: 1024, fins: 1024, eye: 256, ...spec.tex }; return { body: [Math.max(t.body / div, tier === 'low' ? 512 : 1024), t.body / div, Math.min(1024, t.body) / div], fins: [t.fins / div, Math.min(1024, t.fins) / div], eye: t.eye }; }
export { buildFins, makeSurface };
export const kit = { band, poly, line, vec3, lin, spline, curve2, UMAX, smooth, lerp, clamp };
