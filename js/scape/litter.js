// Leaf litter: a GPU-drawn atlas of dead leaves, leaves settled one by one onto sand, wood and each other, then merged;
// scraps, twigs, bark plates, seed pods and capsules.
import * as THREE from 'three';
import { TANK } from '../config.js';
import { applyUnderwater } from '../core/optics.js';
import { detail } from '../core/lod.js';
import { clamp, lerp, smooth, noise3, nextFrame, GLSL_NOISE } from '../core/util.js';
import { paint } from '../core/paint.js';
import { BOUNCE_GLSL, uBounce } from './hardscape.js';

// ---------- atlas ----------
// Eight cells of 512 x 1024. Half-width profile: A * t^a (1-t)^b (normalised), optional drip tip. kind 1 = palmate lobes.
// skel: how much lamina has rotted away. L: leaf length in dm. asp: cell width / length in the world.
const LEAF = [
  { A: .78, a: .72, b: .80, tip: .12, n: 10, slope: .95, hole: 0, skel: 0, asp: .5, L: [.7, 1.3], share: .25 },     // leathery ellipse
  { A: .80, a: .80, b: .72, tip: .06, n: 9, slope: .85, hole: 1, skel: .08, asp: .5, L: [.7, 1.35], share: .17 },     // ellipse, chewed
  { A: .94, a: .55, b: .62, tip: .03, n: 12, slope: .7, hole: .45, skel: 0, asp: .62, L: [1.2, 1.9], share: .07 },     // large oval
  { A: .36, a: .60, b: 1.05, tip: .16, n: 16, slope: 1.25, hole: 0, skel: 0, asp: .5, L: [.65, 1.3], share: .22 },      // lance with drip tip
  { A: .62, a: .75, b: .95, tip: .14, n: 11, slope: 1.05, hole: .3, skel: .62, asp: .5, L: [.7, 1.25], share: .08 },     // half skeletonised
  { A: 1, a: 1, b: 1, tip: 0, n: 9, slope: 1, hole: .35, skel: 0, asp: 1, L: [1.5, 2.3], kind: 1, share: .025 },        // Cecropia, palmate
  { A: .90, a: .50, b: .52, tip: 0, n: 7, slope: .8, hole: 0, skel: 0, asp: .55, L: [.25, .55], share: .17 },           // small round leaflet
  { A: .74, a: .72, b: .78, tip: .10, n: 10, slope: .95, hole: .2, skel: 1, asp: .5, L: [.7, 1.25], share: .03 },        // lace
];
const COLS = 4, ROWS = 2;
const halfWidth = (s, t) => { if (t <= 0 || t >= 1) return 0; const e = 1 - s.tip, k = t / e, m = s.a / (s.a + s.b), nrm = m ** s.a * (1 - m) ** s.b, w = k < 1 ? s.A * k ** s.a * (1 - k) ** s.b / nrm : 0; return Math.max(w, s.tip ? .07 * smooth(1.02, .5, t) : 0); };
function leafAtlas(renderer) {
  const SIZE = 2048;
  const f = v => Number(v).toFixed(4), pick = k => LEAF.map((s, i) => `c == ${i} ? ${f(s[k] ?? 0)} : `).join('') + '0.';
  const A = paint(renderer, SIZE, SIZE, `${GLSL_NOISE}
    float ln(float d, float w){ return 1. - smoothstep(w * .45, w * 1.15, abs(d)); }
    float vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(aqHash(i + g), aqHash(i + g + 41.3)) * .85, r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
    // blade: X = signed distance from the midrib, w = local half width, t = 0..1 along; returns vein strengths
    vec4 blade(float X, float w, float t, float n, float slope, float sd, float len){
      float ax = abs(X), q = ax / max(w, 1e-3), side = X < 0. ? .5 : 0.; float wob = (aqNoise(vec2(t * 9. + sd, X * 7.)) - .5) * .028;
      float ph = (t + wob - ax * slope * (1. - .18 * q) - .035 * pow(q, 5.)) * n + side, c = floor(ph), fr = fract(ph) - .5;
      float v0 = ln(X + (aqNoise(vec2(t * 5., sd)) - .5) * .006, mix(.013, .003, t) * len) , v1 = ln(fr / n, mix(.0062, .0016, q)) * smoothstep(1.02, .86, q);
      float tq = X * 30. * (1. + .3 * aqHash(vec2(c, sd))) + t * 8. + (aqNoise(vec2(X * 26., t * 26.)) - .5) * 1.5, v2 = ln((fract(tq) - .5) / 30., .0021);
      float v3 = 1. - smoothstep(.02, .13, vor(vec2(X, t) * 58. + sd)); return vec4(v0, v1, v2, v3); }
    void main(){ vec2 g = vUv * vec2(${COLS}., ${ROWS}.); ivec2 gi = ivec2(floor(g)); int c = gi.y * ${COLS} + gi.x; vec2 p = fract(g); float sd = float(c) * 13.7 + 2.;
      float A = ${pick('A')}, a = ${pick('a')}, b = ${pick('b')}, tip = ${pick('tip')}, n = ${pick('n')}, slope = ${pick('slope')}, hole = ${pick('hole')}, skel = ${pick('skel')}, asp = ${pick('asp')}; bool lobed = c == 5;
      float t = (p.y - .10) / .88, X = (p.x - .5) * asp, edge, w; vec4 v; float rim; X += .020 * sin(p.y * 4. + sd) * p.y;
      if (!lobed) { float e = 1. - tip, k = t / e, m = a / (a + b), nrm = pow(m, a) * pow(1. - m, b); w = (k > 0. && k < 1.) ? A * pow(k, a) * pow(1. - k, b) / nrm : 0.; w = max(w, tip > 0. ? .07 * smoothstep(1.02, .5, t) * step(0., t) : 0.) * .5 * asp;
        w *= 1. + .05 * (aqNoise(vec2(t * 11., sd + sign(X))) - .5) + .035 * (aqNoise(vec2(t * 30., sd + sign(X) * 3.)) - .5) * (.1 + hole); if (t > 1.) w = 0.;
        v = blade(X, max(w, .004), t, n, slope, sd, 1.); edge = w - abs(X); rim = edge / max(w, .02);
        float pet = step(p.y, .115) * step(.012, p.y); if (pet > .5) { edge = max(edge, .0085 - abs(X)); if (abs(X) < .0085) v = vec4(1., 0., 0., 0.); } }
      else { vec2 q = vec2(p.x - .5, p.y - .46); edge = -1.; v = vec4(0.); rim = 0.; float best = -1.; for (int i = 0; i < 9; i++) { float an = (float(i) - 4.) * .66, L = .50 - .055 * abs(float(i) - 4.) ; vec2 d = vec2(sin(an), cos(an)); float s = dot(q, d) / L, x = q.x * d.y - q.y * d.x; if (s < 0. || s > 1.) continue; float ww = .105 * pow(s, .55) * pow(max(0., 1. - pow(s, 4.5)), .6) + .012 * step(s, .5); ww *= 1. + .12 * (aqNoise(vec2(s * 9., float(i))) - .5);
          float e = ww - abs(x); if (e > best) { best = e; edge = e; rim = e / max(ww, .01); v = blade(x, max(ww, .004), s, 13., 1.6, sd + float(i), .9); } }
        float hub = .085 - length(q); if (hub > edge) edge = hub; if (p.y < .46 && p.y > .02 && abs(q.x) < .009) { edge = max(edge, .009 - abs(q.x)); v.x = 1.; } }
      // chewed margins, holes, rot
      float n1 = aqFbm(p * vec2(6. * asp * 2., 9.) + sd), n2 = aqFbm(p * vec2(17. * asp * 2., 28.) + sd * 1.7), veins = max(v.x, v.y * .95);
      edge -= hole * .050 * smoothstep(.52, .72, n1) * asp * 2. * (1. - v.x); float al = edge; float h1 = (.40 - .10 * hole - n1 * .55 - n2 * .25) ; if (hole > .05) { vec2 hp = p * vec2(7. * asp * 2., 11.) + sd, hi = floor(hp), hf = fract(hp) - .5; float hr = aqHash(hi + sd); vec2 ho = (vec2(aqHash(hi + 5.), aqHash(hi + 9.)) - .5) * .5; float hd = length(hf - ho) - .30 * smoothstep(1. - .30 * hole, 1., hr) * (1. + .5 * (n2 - .5)); if (hr > 1. - .30 * hole) al = min(al, max(hd * .09, (veins - .5) * .012)); }
      float net = max(max(v.x, v.y), max(v.z * .85, v.w * .75)), keep = smoothstep(.60, .52, skel * 1.05 - (n1 - .45) * 1.5 * step(skel, .95) - .05 * step(.95, skel)); if (skel > .05) al = min(al, mix((net - .42) * .010, .02, keep));
      float alpha = clamp(.5 + al * 85., 0., 1.); // distance to the outline, sharpened per pixel when drawn
      float quilt = (1. - max(v.y, v.x)) * .28 * (1. - v.z * .4), H = .30 + quilt * .5 + v.x * .55 + v.y * .34 + v.z * .13 + v.w * .06 + (n2 - .5) * .16;
      gl_FragColor = vec4(clamp(v.x * .9 + v.y * .72 + v.z * .32 + v.w * .20, 0., 1.), clamp(n1 * .65 + n2 * .5 - .08 + .28 * smoothstep(.28, .0, rim), 0., 1.), clamp(H, 0., 1.), alpha); }`);
  const B = paint(renderer, SIZE, SIZE, `uniform sampler2D t; float h(vec2 o){ return textureLod(t, vUv + o / ${SIZE}., 0.).b; } void main(){ vec2 n = vec2(h(vec2(-1.5, 0.)) - h(vec2(1.5, 0.)), h(vec2(0., -1.5)) - h(vec2(0., 1.5))) * 2.2; vec3 m = normalize(vec3(n, 1.)); gl_FragColor = vec4(m * .5 + .5, 1.); }`, { uniforms: { t: { value: A } } });
  return [A, B];
}

// decay stages (sRGB): fresh fallen, early, middle, late
const STAGES = [['#a8854a', '#8f7a45', '#96603a', '#a57442'], ['#80573a', '#6c4a2e', '#8d6a44', '#75523a'], ['#5a4230', '#4b3828', '#655038', '#574234'], ['#352a21', '#413528', '#2c231d', '#51443a']].map(a => a.map(h => new THREE.Color(h)));

const LEAF_COLOR = /* glsl */`
  { vec4 t = texture(uLeafA, vLuv); float dec = vLp.x, under = vLp.y, sd = vLp.z; vec3 wp = vUwPos; float n1 = aqNoise(wp.xz * 4.3 + sd * 90.), n2 = aqNoise(wp.xz * 19. + sd * 50.), n3 = aqNoise(wp.xz * 67.);
    vec3 c = vLc; float bl = smoothstep(.30, .82, t.g + (n1 - .5) * .35);
    c = mix(c, c * mix(vec3(.38, .30, .26), vec3(.55, .50, .46), dec), bl * .85); c *= .78 + .30 * n2 + .22 * (n3 - .5);
    c = mix(c, mix(c * .55, c * 1.5 + vec3(.022, .014, .006), max(under, smoothstep(.35, .8, dec))), t.r * .75);       // veins: dark on fresh uppers, pale on undersides and old leaves
    c = mix(c, c * vec3(1.12, 1.10, 1.0) + .006, under * .6);
    float up = vLn.y, dust = smoothstep(.45, 1., up) * smoothstep(.38, .80, n1 * .62 + n2 * .28 + .22 * (1. - t.b)) * (.25 + .6 * dec); c = mix(c, vec3(.128, .100, .060) * (.75 + .5 * n3), dust * .42);  // silt and biofilm
    float alg = smoothstep(.60, .86, aqNoise(wp.xz * 1.3 + 5.)) * dec; c = mix(c, vec3(.075, .080, .028), alg * .26 * up);
    diffuseColor = vec4(max(c, vec3(.004)), t.a); }`;

function litterMaterial(tA, tB, solid) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62, side: THREE.DoubleSide, alphaTest: solid ? 0 : .5, alphaToCoverage: !solid, normalMap: tB, normalScale: new THREE.Vector2(.9, .9) });
  applyUnderwater(m, { key: solid ? 'litter1' : 'litter', translucency: .10, translucencyColor: new THREE.Color(1.25, .95, .55), uniforms: { uLeafA: { value: tA }, uBounce }, vertexPars: 'attribute vec4 aLp; attribute vec3 aLc; varying vec2 vLuv; varying vec4 vLp; varying vec3 vLc, vLn;', vertexDeform: 'vLuv = uv; vLp = aLp; vLc = aLc; vLn = normal;',
    fragPars: `${GLSL_NOISE} ${BOUNCE_GLSL} uniform sampler2D uLeafA; varying vec2 vLuv; varying vec4 vLp; varying vec3 vLc, vLn;`, fragColor: LEAF_COLOR, fragRough: 'roughnessFactor = mix(.55, .92, vLp.x);',
    fragLight: '{ float o = vLp.w; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectDiffuse += sandBounce(vUwPos, inverseTransformDirection(normal, viewMatrix), vUwPos.y - .4) * o * .5 * diffuseColor.rgb * RECIPROCAL_PI; reflectedLight.directDiffuse *= mix(.55, 1., o); } reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .3;' });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide, map: tA, alphaTest: .5 }); return [m, d];
}

// ---------- settling ----------
const G = .06, GX = Math.ceil(TANK.W / G) + 1, GZ = Math.ceil(TANK.D / G) + 1;
class Bed { // height of whatever lies on top at each spot
  constructor(ctx) { this.ctx = ctx; this.h = new Float32Array(GX * GZ); for (let k = 0; k < GZ; k++) for (let i = 0; i < GX; i++) this.h[k * GX + i] = ctx.sandHeight(TANK.minX + i * G, TANK.minZ + k * G); }
  at(x, z) { x = clamp((x - TANK.minX) / G, 0, GX - 1.001); z = clamp((z - TANK.minZ) / G, 0, GZ - 1.001); const i = x | 0, k = z | 0, f = x - i, w = z - k, p = k * GX + i, h = this.h; return lerp(lerp(h[p], h[p + 1], f), lerp(h[p + GX], h[p + GX + 1], f), w); }
  raise(x, y, z) { const i = Math.round((x - TANK.minX) / G), k = Math.round((z - TANK.minZ) / G); if (i < 0 || k < 0 || i >= GX || k >= GZ) return; const p = k * GX + i; if (y > this.h[p]) this.h[p] = y; }
}
class Sheets { // merged leaf meshes
  constructor() { this.P = []; this.N = []; this.U = []; this.L = []; this.C = []; this.I = []; this.starts = []; }
  grid(nu, nv, pos, uv, lp, col) { const b = this.P.length / 3, at = (i, j) => pos[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))], a = new THREE.Vector3(), c = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j), k = j * (nu + 1) + i; a.subVectors(at(i + 1, j), at(i - 1, j)); c.subVectors(at(i, j + 1), at(i, j - 1)); a.cross(c).normalize(); if (a.y < 0) a.negate(); this.P.push(p.x, p.y, p.z); this.N.push(a.x, a.y, a.z); this.U.push(uv[k * 2], uv[k * 2 + 1]); this.L.push(...lp); this.C.push(col.r, col.g, col.b); }
    this.starts.push(this.I.length); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i, r = q + nu + 1; this.I.push(q, r, q + 1, q + 1, r, r + 1); } }
  // torn fragment: a bent fan with an irregular outline, textured from inside a blade
  scrap(r, bed, x, z, s, col) { const b = this.P.length / 3, m = r.int(6, 8), asp = r.range(.3, .8), a0 = r() * 6.283, y = bed.at(x, z) + .008 + s * r.range(0, .3), cell = r.pick([0, 0, 2, 3]), u0 = (cell + .5 + r.range(-.05, .05)) / COLS, v0 = r.range(.35, .62) / ROWS, lp = [r.range(.4, 1), r() < .4 ? 1 : 0, r(), .85], tx = r.range(-.5, .5), tz = r.range(-.5, .5), nl = 1 / Math.hypot(tx, 1, tz);
    for (let i = 0; i <= m; i++) { const a = a0 + i / m * 6.283, q = i ? s * r.range(.38, 1.25) : 0, dx = Math.cos(a) * q, dz = Math.sin(a) * q * asp, X = x + dx * Math.cos(a0) - dz * Math.sin(a0), Z = z + dx * Math.sin(a0) + dz * Math.cos(a0); this.P.push(X, Math.max(bed.at(X, Z) + .004, y - tx * dx - tz * dz), Z); this.N.push(tx * nl, nl, tz * nl); this.U.push(u0 + dx * .1, v0 + dz * .1); this.L.push(...lp); this.C.push(col.r, col.g, col.b); }
    for (let i = 1; i <= m; i++) this.I.push(b, b + i % m + 1, b + i); return m; }
  /** Mixes the draw order leaf by leaf, so that a shorter draw range thins every layer evenly. */
  shuffle(r) { const s = this.starts, b = s.map((a, i) => this.I.slice(a, s[i + 1] ?? this.I.length)); for (let i = b.length - 1; i > 0; i--) { const j = r.int(0, i); [b[i], b[j]] = [b[j], b[i]]; } this.I = b.flat(); return this; }
  mesh(mat, depth, name) { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('uv', f(this.U, 2)); g.setAttribute('aLp', f(this.L, 4)); g.setAttribute('aLc', f(this.C, 3)); g.setIndex(this.I); const m = new THREE.Mesh(g, mat); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.name = name; return m; }
}
function stageColour(r, d) { const f = clamp(d) * 2.999, k = f | 0, c = r.pick(STAGES[k]).clone().lerp(r.pick(STAGES[Math.min(3, k + 1)]), (f - k) * .8); c.multiplyScalar(r.range(.55, .95)); const l = c.r * .4 + c.g * .5 + c.b * .1; c.lerp(new THREE.Color(l, l, l), r.range(0, .22)); return c; }

const CLEAN = [0, 3, 6]; // intact species: the mesh itself follows the outline, so multisampling smooths the edge
function dropLeaf(ctx, bed, sets, r, si, x0, z0, o = {}) {
  const s = LEAF[si], clean = CLEAN.includes(si), sheets = sets[clean ? 0 : 1], small = si === 6, nu = small ? 4 : s.kind ? 14 : 6, nv = small ? 6 : s.kind ? 16 : 13, L = r.range(...s.L) * (o.scale ?? 1), W = L * s.asp, yaw = r() * 6.283, cy = Math.cos(yaw), sy = Math.sin(yaw), wood = o.wood, pos = [], uv = [], sup = [], n = (nu + 1) * (nv + 1), mir = r() < .5 ? -1 : 1;
  const dec = o.dec ?? clamp(.16 + .9 * Math.pow(r(), .7) - (o.top ? .2 : 0)), curl = r.gauss() * .16 * (1.15 - dec) + .04, bend = r.gauss() * .11, twist = r.gauss() * .14, wave = r.range(.0, .035), ws = r() * 90, flex = clamp(.5 + .5 * dec + r.range(-.1, .1)), hw = [];
  let mx = 0, mz = 0, my = 0; const drop = (x, z, y0) => { let y = y0 + .45; for (let q = 0; q < 9; q++) { const d = ctx.woodDist(x, y, z); if (d < .02) break; y -= Math.max(.012, d * .8); if (y < y0 - .5) return y0 - .5; } return y; };
  for (let j = 0; j <= nv; j++) { const v = !clean ? j / nv : j < 2 ? .012 + j * .092 : lerp(.13, .977, ((j - 2) / (nv - 2)) ** .92), t = (v - .10) / .88, off = -.04 * Math.sin(v * 4 + si * 13.7 + 2) * v / s.asp, w = s.kind ? 1 : clean ? (j < 2 ? .026 : Math.max(.012, halfWidth(s, t) * .955)) : clamp(Math.max(halfWidth(s, t), halfWidth(s, t + .05), halfWidth(s, t - .05)) + .09, .10, 1); hw.push(w);
    for (let i = 0; i <= nu; i++) { const u = (i / nu * 2 - 1) * w + off, lx = u * W * .5 * mir, lz = (v - .5) * L, side = bend * lz * lz / L * 1.6, X = x0 + (lx + side) * cy + lz * sy, Z = z0 - (lx + side) * sy + lz * cy; if (Math.abs(X) > TANK.maxX - .03 || Math.abs(Z) > TANK.maxZ - .03) return false;
      const h = wood ? drop(X, Z, o.y) : bed.at(X, Z); pos.push(new THREE.Vector3(X, h, Z)); sup.push(h); uv.push((si % COLS + .5 + u * .5) / COLS, ((si / COLS | 0) + clamp(v, .004, .996)) / ROWS); mx += lx; mz += lz; my += h; } }
  // rigid resting plane, then let the soft leaf sag into it
  let sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0; const cx = x0, cz = z0; my /= n; for (let i = 0; i < n; i++) { const a = pos[i].x - cx, b = pos[i].z - cz, h = sup[i] - my; sxx += a * a; szz += b * b; sxz += a * b; sxy += a * h; szy += b * h; } const det = sxx * szz - sxz * sxz + 1e-6, gx = clamp((sxy * szz - szy * sxz) / det, -.75, .75), gz = clamp((szy * sxx - sxy * sxz) / det, -.75, .75); 
  // the leaf follows its support only as far as a soft blade can bend; what is steeper stays bridged
  const lim = Math.min(.16, W * (small ? .3 : .26)), res = sup.map((h, i) => clamp(h - my - gx * (pos[i].x - cx) - gz * (pos[i].z - cz), -lim, lim)); let far = 0; for (let i = 0; i < n; i++) if (Math.abs(sup[i] - my - gx * (pos[i].x - cx) - gz * (pos[i].z - cz)) > lim * 1.7) far++; if (far > n * (wood ? .42 : .16)) return false;
  const row = nu + 1; for (let it = 0; it < 3; it++) { const c = res.slice(); for (let k = 0; k < n; k++) { const i = k % row, j = (k / row) | 0; let a = c[k] * 2, w = 2; if (i) { a += c[k - 1]; w++; } if (i < nu) { a += c[k + 1]; w++; } if (j) { a += c[k - row]; w++; } if (j < nv) { a += c[k + row]; w++; } res[k] = a / w; } }
  let need = 0; for (let i = 0; i < n; i++) need = Math.max(need, Math.min(sup[i] - my - gx * (pos[i].x - cx) - gz * (pos[i].z - cz), lim * 1.7) - lerp(0, res[i], flex));
  const bury = !wood && r() < .20 ? r.range(.05, .2) : 0, buryEnd = r() < .5, tilt = o.tilt ?? 0;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const v = j / nv - .5, u = (i / nu * 2 - 1) * hw[j], p = pos[k]; let y = my + gx * (p.x - cx) + gz * (p.z - cz) + res[k] * flex + need * lerp(.55, .3, flex) + .008 + W * (Math.abs(curl) * u * u * .9 + twist * u * v) + L * (.35 * Math.abs(bend) * v * v) + L * wave * noise3(u * 2.2 + ws, v * 6, ws) + tilt * L * (v + .5); if (bury) y -= bury * smooth(-.12, .5, buryEnd ? v : -v); p.y = y; }
  let hits = 0; const g = new THREE.Vector3(); for (const p of pos) { let d = ctx.woodDist(p.x, p.y, p.z); if (d < .02) { hits++; if (!wood) { const e = .1; g.set(ctx.woodDist(p.x + e, p.y, p.z) - ctx.woodDist(p.x - e, p.y, p.z), ctx.woodDist(p.x, p.y + e, p.z) - ctx.woodDist(p.x, p.y - e, p.z), ctx.woodDist(p.x, p.y, p.z + e) - ctx.woodDist(p.x, p.y, p.z - e)).normalize(); p.addScaledVector(g, Math.min(.18, .025 - d)); } } } if (!wood && hits > n * .06) return false; // a leaf cut by a root reads as a sawn-off root
  if (!wood) for (let j = 0; j < nv * 2; j++) for (let i = 0; i <= nu * 2; i++) { const a = pos[(j >> 1) * (nu + 1) + (i >> 1)], b = pos[Math.min(nv, (j + 1) >> 1) * (nu + 1) + Math.min(nu, (i + 1) >> 1)]; bed.raise((a.x + b.x) / 2, (a.y + b.y) / 2 + .012, (a.z + b.z) / 2); }
  const deep = wood ? 1 : clamp(1 - (o.depth ?? 0)), col = stageColour(r, si === 7 || si === 4 ? .45 + r() * .3 : dec); sheets.grid(nu, nv, pos, uv, [dec, r() < .38 ? 1 : 0, r(), deep], col); return true;
}

// ---------- pods, capsules, seeds ----------
function pods(ctx, bed, r) {
  const P = [], N = [], C = [], I = [], m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(), nm = new THREE.Vector3(), cols = ['#4b2d1a', '#5b3f28', '#6e4c30', '#39241a', '#2e1d12'].map(h => new THREE.Color(h));
  const put = (g, x, z, y, rot, col, kind) => { g.computeVertexNormals(); m.makeRotationFromEuler(e.set(...rot)).setPosition(x, y, z); g.applyMatrix4(m); const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col.r, col.g, col.b, kind); bed.raise(p.getX(i), p.getY(i), p.getZ(i)); } for (const i of g.index.array) I.push(i + b); };
  const spot = (rad, open) => { for (let t = 0; t < 200; t++) { const x = r.range(-11, 11), z = r.range(-3.8, 4), d = ctx.litterDensity(x, z); if (d < r.range(open, .9)) continue; if (ctx.woodDist(x, bed.at(x, z) + rad, z) < rad * 1.1 || (ctx.stones || []).some(s => Math.hypot(s.pos.x - x, s.pos.z - z) < s.r + rad)) continue; return [x, z]; } return null; };
  for (let k = 0; k < 11; k++) { const s = spot(.4, .15); if (!s) continue; const L = r.range(.7, 1.8), w = r.range(.13, .3), tw = r.range(.6, 2.6) * (r() < .5 ? -1 : 1), g = new THREE.PlaneGeometry(1, 1, 8, 34), p = g.attributes.position, bend = r.range(-.5, .5), nb = r.int(5, 9); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i), hw = w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t) * 2, 4)), .5) * (1 - .07 * Math.cos(t * nb * 6.283)), a = tw * t, x = u * hw, y = -.32 * w * (1 - u * u) - .05 * w * Math.cos(t * nb * 6.283) * (1 - u * u); p.setXYZ(i, x * Math.cos(a) - y * Math.sin(a) + bend * t * t * L * .5, x * Math.sin(a) + y * Math.cos(a), t * L); } put(g, s[0], s[1], bed.at(...s) + w * .45, [r.range(-.12, .12), r() * 6.28, r.range(-.2, .2)], cols[0], .25); }
  for (let k = 0; k < 5; k++) { const s = spot(.25, .3); if (!s) continue; const R = r.range(.12, .21), pr = [[0, -.95], [.35, -.92], [.68, -.72], [.92, -.35], [1, .1], [.93, .42], [.86, .55], [.92, .62], [.88, .68], [.76, .62], [.78, .4], [.82, .1], [.74, -.3], [.5, -.62], [.2, -.75], [0, -.77]].map(([a, b]) => new THREE.Vector2(a * R, b * R)), g = new THREE.LatheGeometry(pr, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + .13 * noise3(v.x / R * 1.5 + k * 9, v.y / R * 1.2, v.z / R * 1.5) + .05 * noise3(v.x / R * 6, v.y / R * 1.5 + k, v.z / R * 6); p.setXYZ(i, v.x * q, v.y * q, v.z * q); } put(g, s[0], s[1], bed.at(...s) + R * .5, [r.range(.7, 1.5), r() * 6.28, 0], cols[3], .6); }
  for (let k = 0; k < 24; k++) { const s = spot(.1, .05); if (!s) continue; const R = r.range(.045, .105), g = new THREE.SphereGeometry(R, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + .10 * noise3(v.x / R + k, v.y / R, v.z / R); p.setXYZ(i, v.x * q * 1.18, v.y * q * .82, v.z * q); } put(g, s[0], s[1], bed.at(...s) + R * .55, [r.range(-.5, .5), r() * 6.28, r.range(-.5, .5)], r.pick(cols.slice(2)), 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide }), { key: 'pods', uniforms: { uBounce }, vertexPars: 'attribute vec4 aCol; varying vec4 vCol; varying vec3 vPn;', vertexDeform: 'vCol = aCol; vPn = normal;', fragPars: `varying vec4 vCol; varying vec3 vPn; ${GLSL_NOISE} ${BOUNCE_GLSL}`,
    fragColor: /* glsl */`{ float a = aqFbm3(vUwPos * 7.), b = aqNoise3(vUwPos * vec3(60., 60., 60.)), k = aqFbm3(vUwPos * 24.); vec3 c = vCol.rgb * (.45 + .9 * a) * (.7 + .6 * k); c = mix(c, c * 2.1 + .01, smoothstep(.56, .66, k) * step(.9, vCol.a) * .7); if (!gl_FrontFacing && vCol.a < .5) c = c * 1.7 + vec3(.03, .018, .008);
      c = mix(c, vec3(.115, .090, .055), smoothstep(.5, 1., vPn.y + (a - .5)) * .4); diffuseColor.rgb = c * (.85 + .3 * b); }`,
    fragLight: 'reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .3; reflectedLight.indirectDiffuse += sandBounce(vUwPos, inverseTransformDirection(normal, viewMatrix), vUwPos.y - .3) * .5 * diffuseColor.rgb * RECIPROCAL_PI;' }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'pods'; return mesh;
}

// ---------- twigs and bark plates (share the driftwood shader) ----------
function sticks(ctx, bed, r) {
  const { Tubes, material } = ctx.woodKit, T = new Tubes(ctx), v = new THREE.Vector3();
  const lay = (x, z, yaw, L, rad, look) => { const n = Math.max(6, Math.round(L / .12)), pts = [], sd = r() * 90; let a = yaw; let px = x - Math.sin(yaw) * L * .5, pz = z - Math.cos(yaw) * L * .5; for (let i = 0; i <= n; i++) { a += .22 * noise3(i * .35, sd, 0); if (r() < .06) a += r.range(-.45, .45); px += Math.sin(a) * L / n; pz += Math.cos(a) * L / n; if (Math.abs(px) > 11.8 || Math.abs(pz) > 4.4) return null; pts.push(new THREE.Vector3(px, bed.at(px, pz), pz)); }
    let mx = 0; const y0 = pts[0].y, y1 = pts[n].y; pts.forEach((p, i) => { mx = Math.max(mx, p.y - lerp(y0, y1, i / n)); }); if (mx > .5) return null; for (const [i, p] of pts.entries()) { const ln = lerp(y0, y1, i / n) + mx * .8; p.y = Math.max(lerp(ln, p.y, .35), p.y + rad * .35) + .02 * noise3(i * .6, sd, 5); if (ctx.woodDist(p.x, p.y, p.z) < rad) return null; }
    const br = r.range(.55, .85); T.add(pts, t => rad * (1 - t * .55) * (1 + .10 * noise3(t * L * 5, sd, 9)) * (t > .985 || t < .012 ? br : 1), rad > .035 ? 8 : 5, look); for (const p of pts) bed.raise(p.x, p.y + rad, p.z); return pts; };
  const want = Math.round(95); let made = 0; for (let t = 0; t < 900 && made < want; t++) { const x = r.range(-11, 11), z = r.range(-4, 4), d = ctx.litterDensity(x, z); if (d < r.range(-.05, .75)) continue; const big = r() < .16, rad = big ? r.range(.045, .095) : r.range(.012, .038), L = rad * r.range(26, 60) + .3, look = [r.int(190, 240), r() < .4 ? r.int(60, 200) : 0, r.int(0, 120), 0, .3], p = lay(x, z, r() * 6.283, L, rad, look); if (!p) continue; made++;
    for (let k = 0, m = r.int(0, big ? 4 : 2); k < m; k++) { const i = r.int(2, p.length - 3), q = p[i], a = r() * 6.283, l = L * r.range(.12, .4), n = Math.max(4, Math.round(l / .09)), c = [q.clone()]; let y = q.y, b = a; for (let j = 1; j <= n; j++) { b += r.range(-.2, .2); v.copy(c[j - 1]); v.x += Math.sin(b) * l / n; v.z += Math.cos(b) * l / n; y += l / n * r.range(-.1, .3); v.y = Math.max(y, bed.at(v.x, v.z) + .015); c.push(v.clone()); } T.add(c, t => rad * .5 * (1 - t * .7), 5, look); } }
  // curved bark plates with real thickness
  for (let t = 0, m = 0; t < 400 && m < 30; t++) { const x = r.range(-11, 11), z = r.range(-4, 3.6); if (ctx.litterDensity(x, z) < r.range(.15, .8)) continue; const L = r.range(.25, 1.0), R = r.range(.3, .8), w = r.range(.12, .32) / R * .9, y0 = bed.at(x, z) + .03, yaw = r() * 6.283, tilt = r.range(-.12, .2), roll = r.range(-.25, .25), inv = r() < .3, sd = r() * 90, nu = 8, nv = Math.max(6, Math.round(L / .07)), base = T.P.length / 3, mt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, roll)).setPosition(x, y0, z); if (ctx.woodDist(x, y0 + .05, z) < .12) continue; m++;
    for (const s of [1, 0]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v1 = j / nv, taper = 1 - .35 * Math.abs(v1 * 2 - 1) ** 3 + .22 * noise3(v1 * 4, sd, i < nu / 2 ? 0 : 7), an = (i / nu * 2 - 1) * w * taper, rr = R + (s ? .030 + .012 * noise3(an * R * 9, v1 * L * 5, sd) : 0) * (i % nu ? 1 : .4), zz = (v1 - .5) * L * (1 + .10 * noise3(an * 5, sd, 3)); v.set(Math.sin(an) * rr, (Math.cos(an) * rr - R) * (inv ? -1 : 1) + (inv ? 0 : R * (1 - Math.cos(w))), zz).applyMatrix4(mt); T.P.push(v.x, v.y, v.z); v.set(Math.sin(an), Math.cos(an) * (inv ? -1 : 1), 0).multiplyScalar(s ? 1 : -1).transformDirection(mt); T.N.push(v.x, v.y, v.z); T.Q.push(an * R, rr - R, v1 * L, sd % 5); T.S.push(215, s ? 235 : 0, s ? 0 : 90, 0); T.M.push(0, ctx.sandHeight(x, z)); }
    const row = nu + 1, off = (nv + 1) * row, quad = (a, b, c, d, f) => f ? T.I.push(a, b, c, b, d, c) : T.I.push(a, c, b, b, c, d); for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + s * off + j * row + i; quad(a, a + 1, a + row, a + row + 1, (s === 1) !== inv); }
    for (let j = 0; j < nv; j++) for (const i of [0, nu]) { const a = base + j * row + i; quad(a, a + row, a + off, a + off + row, (i === 0) !== inv); } for (let i = 0; i < nu; i++) for (const j of [0, nv]) { const a = base + j * row + i; quad(a, a + 1, a + off, a + off + 1, (j !== 0) !== inv); } }
  return T.mesh(material(false), 'twigs');
}

export async function create(ctx) {
  const r = ctx.rng('litter'), [tA, tB] = leafAtlas(ctx.renderer), [mat, depth] = litterMaterial(tA, tB), bed = new Bed(ctx), group = new THREE.Group(), leaves = [new Sheets(), new Sheets()], q = 1.2 /* the densest tier; lower ones draw a share of it */, dens = ctx.litterDensity; group.name = 'litter'; let t0 = performance.now(); const breathe = async () => { if (performance.now() - t0 > 24) { await nextFrame(); t0 = performance.now(); } };
  for (const s of ctx.stones || []) for (let a = -1; a <= 1; a += .2) for (let b = -1; b <= 1; b += .2) if (a * a + b * b < 1) bed.raise(s.pos.x + a * s.r, s.pos.y + s.r * .6 * Math.sqrt(1 - a * a - b * b), s.pos.z + b * s.r);
  const twigs = sticks(ctx, bed, r); group.add(twigs); await nextFrame(); t0 = performance.now(); // twigs first: leaves drape over them
  const pickKind = () => { let u = r(); for (let i = 0; i < LEAF.length; i++) { u -= LEAF[i].share; if (u < 0) return i; } return 0; };
  const want = Math.round(1150 * q), order = []; for (let t = 0, got = 0; t < want * 14 && got < want; t++) { const x = r.range(-11.7, 11.7), z = r.range(-4.4, 4.35), d = dens(x, z); if (Math.pow(d, 1.25) < r() * 1.05 && r() > .012) continue; got++; order.push([x, z, d, pickKind()]); }
  let i = 0; for (const [x, z, d, k] of order) { const top = i / order.length; const opt = { top: top > .7, depth: clamp(d * .55 * (1 - top)), tilt: r() < .05 ? r.range(.25, .6) : 0, dec: top < .5 ? clamp(.35 + r() * .65) : undefined }; for (let a = 0; a < 5 && !dropLeaf(ctx, bed, leaves, r, k, x + (a ? r.range(-.5, .5) : 0), z + (a ? r.range(-.5, .5) : 0), opt); a++); i++; await breathe(); }
  // leaves caught on the roots
  for (const p of (ctx.woodTops || []).slice(0, Math.round(70 * q))) { dropLeaf(ctx, bed, leaves, r, r.pick([0, 1, 3, 3, 6, 4, 0]), p.x, p.z, { wood: true, y: p.y, scale: .82 }); await breathe(); }
  const solid = litterMaterial(tA, tB, true)[0], lm = leaves.map((l, i) => l.shuffle(r).mesh(i ? mat : solid, depth, i ? 'torn leaves' : 'leaves')); group.add(...lm); await nextFrame(); group.add(pods(ctx, bed, r));
  // leaf scraps and frass gathering in the hollows
  const bits = new Sheets(), nb = Math.round(5200 * q); for (let t = 0, got = 0; t < nb * 8 && got < nb; t++) { const x = r.range(-11.8, 11.8), z = r.range(-4.5, 4.5), d = dens(x, z); if (d * d * 1.1 + .02 < r()) continue; got++; bits.scrap(r, bed, x, z, Math.exp(r.range(-4.6, -3.0)), stageColour(r, r.range(.35, 1))); if ((t & 255) === 0) await breathe(); }
  const bm = bits.mesh(solid, depth, 'scraps'); bm.castShadow = false; group.add(bm); detail(lm[1], bm); ctx.scene.add(group);
  const parts = [...lm, bm].map(m => [m.geometry, m.geometry.index.count / 3]); ctx.litterHeight = (x, z) => bed.at(x, z);
  const setQuality = n => { for (const [g, tris] of parts) g.setDrawRange(0, Math.floor(tris * Math.min(1, n.litter / q)) * 3); twigs.castShadow = lm[1].castShadow = !n.lite; }; setQuality(ctx.quality);
  return { setQuality };
}
