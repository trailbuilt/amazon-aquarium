// Driftwood: baked root mesh (tools/bake-wood.mjs) + solid-texture wood shader, fine rootlets, moss tufts, and the
// spatial services other modules use (ctx.sdf, ctx.colliders, ctx.perches, ctx.caves, ctx.plantZones).
import * as THREE from 'three';
import { TANK } from '../config.js';
import { woodFile } from './wood-file.js';
import { applyUnderwater } from '../core/optics.js';
import { addLite, detail } from '../core/lod.js';
import { clamp, lerp, makeRng, nextFrame, noise3, fbm3 } from '../core/util.js';

// ---------- asset ----------
let woodPromise;
export const loadWood = () => woodPromise ??= readWood();
async function readWood() {
  const buf = await woodFile(), hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  let o = 4 + hl; const part = {}; for (const [k, l] of Object.entries(h.parts)) { part[k] = new Uint8Array(buf, o, l); o += l; }
  const undelta = (a, stride) => { const mask = a instanceof Uint16Array ? 65535 : 255; for (let s = 0; s < a.length; s += stride) { let p = 0; for (let i = s; i < s + stride; i++) a[i] = p = (p + a[i]) & mask; } return a; };
  const n = h.n, u16 = new Uint16Array(n * 3); for (let i = 0; i < u16.length; i++) u16[i] = part.pos[i] | part.pos[i + u16.length] << 8; undelta(u16, n);
  undelta(part.oct, n); undelta(part.att, n); undelta(part.grid, h.grid.n[0]);
  const index = new Uint32Array(h.tris * 3); { let p = 0, mx = 0; for (let i = 0; i < index.length; i++) { let v = 0, s = 0, b; do { b = part.idx[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); const k = mx - v; index[i] = k; if (k === mx) mx++; } }
  const cv = new Float32Array(part.curves.slice().buffer), curves = h.meta.map(([parent, start, count, twist, seed]) => {
    const pts = [], r = [], s = [0], T = [], N = [], B = []; for (let i = start; i < start + count; i++) { pts.push(new THREE.Vector3(cv[i * 4], cv[i * 4 + 1], cv[i * 4 + 2])); r.push(cv[i * 4 + 3]); }
    for (let i = 1; i < count; i++) s[i] = s[i - 1] + pts[i].distanceTo(pts[i - 1]); let q = new THREE.Vector3(.31, .77, .55);
    for (let i = 0; i < count; i++) { const t = T[i] = pts[Math.min(count - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); q = i ? q.clone() : q.cross(t); N[i] = q.addScaledVector(t, -q.dot(t)).normalize(); B[i] = t.clone().cross(q); }
    return { parent, pts, r, s, T, N, B, twist, seed, len: s[count - 1] };
  });
  const position = new Float32Array(n * 3), normal = new Int8Array(n * 4); for (let i = 0; i < n; i++) {
    position[i * 3] = u16[i] / h.ps - 12.2; position[i * 3 + 1] = u16[n + i] / h.ps; position[i * 3 + 2] = u16[2 * n + i] / h.ps - 12.2;
    let a = part.oct[i] / 127.5 - 1, b = part.oct[n + i] / 127.5 - 1; const c = 1 - Math.abs(a) - Math.abs(b); if (c < 0) { const u = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); a = u; } const l = 127 / Math.hypot(a, b, c); normal[i * 4] = a * l; normal[i * 4 + 1] = b * l; normal[i * 4 + 2] = c * l;
  }
  const g = h.grid, [gx, gy, gz] = g.n, D = part.grid, k0 = (g.max - g.min) / 255, cells = 1 / g.cell;
  // distance to wood, trilinear in the baked field; saturates at 2
  const woodDist = (x, y, z) => {
    x = clamp((x - TANK.minX) * cells, 0, gx - 1.001); y = clamp(y * cells, 0, gy - 1.001); z = clamp((z - TANK.minZ) * cells, 0, gz - 1.001); const i = x | 0, j = y | 0, k = z | 0, f = x - i, e = y - j, w = z - k, p = (k * gy + j) * gx + i, b = gx * gy;
    const a0 = D[p] + (D[p + 1] - D[p]) * f, a1 = D[p + gx] + (D[p + gx + 1] - D[p + gx]) * f, b0 = D[p + b] + (D[p + b + 1] - D[p + b]) * f, b1 = D[p + b + gx] + (D[p + b + gx + 1] - D[p + b + gx]) * f, a = a0 + (a1 - a0) * e, c = b0 + (b1 - b0) * e; return (a + (c - a) * w) * k0 + g.min;
  };
  const [cw, cd] = h.contact, C = part.contact; // sand-level distance to wood, 0..2
  const contactAt = (x, z) => { x = clamp((x - TANK.minX) / TANK.W, 0, .9999) * (cw - 1); z = clamp((z - TANK.minZ) / TANK.D, 0, .9999) * (cd - 1); const i = x | 0, k = z | 0, f = x - i, w = z - k, p = k * cw + i; return lerp(lerp(C[p], C[p + 1], f), lerp(C[p + cw], C[p + cw + 1], f), w) / 127.5; };
  return { n, index, lite: (h.lite || 0) * 3, position, normal, att: part.att, pair: part.pair, curves, woodDist, contactAt };
}

// ---------- solid wood grain ----------
// 3D tile: r = noise value, gba = its gradient. Sampled in root coordinates (cross-section x, y, arc length), so grain runs along every root with no seams.
const CELLS = 8;
function grainTexture() {
  const S = 64, rnd = makeRng(5150), G = new Float32Array(CELLS ** 3 * 3), G2 = new Float32Array((CELLS * 2) ** 3 * 3), fill = a => { for (let i = 0; i < a.length; i += 3) { const y = rnd() * 2 - 1, t = rnd() * 6.283, r = Math.sqrt(1 - y * y); a[i] = r * Math.cos(t); a[i + 1] = y; a[i + 2] = r * Math.sin(t); } }; fill(G); fill(G2);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), noise = (T, C, x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz); let s = 0;
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const o = (((Z + k) % C * C + (Y + j) % C) * C + (X + i) % C) * 3; s += (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w) * (T[o] * (fx - i) + T[o + 1] * (fy - j) + T[o + 2] * (fz - k)); } return s; };
  const H = new Float32Array(S ** 3); for (let k = 0, o = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, o++) { const f = CELLS / S; H[o] = .72 * noise(G, CELLS, i * f, j * f, k * f) + .36 * noise(G2, CELLS * 2, i * f * 2, j * f * 2, k * f * 2); }
  const d = new Uint8Array(S ** 3 * 4), at = (i, j, k) => H[((k & 63) * S + (j & 63)) * S + (i & 63)], e = S / CELLS / 2, q = v => clamp(v * .25 + .5) * 255;
  for (let k = 0, o = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, o += 4) { d[o] = clamp(at(i, j, k) * .9 + .5) * 255; d[o + 1] = q((at(i + 1, j, k) - at(i - 1, j, k)) * e); d[o + 2] = q((at(i, j + 1, k) - at(i, j - 1, k)) * e); d[o + 3] = q((at(i, j, k + 1) - at(i, j, k - 1)) * e); }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const WOOD_PARS = /* glsl */`
uniform highp sampler3D uGrain; varying vec4 vQa, vQb; varying vec4 vSurf; varying float vBlend; varying vec3 vWn;
vec4 gr(vec3 q){ vec4 t = texture(uGrain, q / ${CELLS}., -.7); return vec4((t.r - .5) / .9, (t.gba - .5) * 4.); }
struct Wd { float streak, h, crack, fib, bark; vec3 g; };
// height field and gradient of weathered root wood at root coordinates q (dm); bark 0..1
Wd woodAt(vec3 q, float seed, float bark){
  Wd o; vec3 p = q + vec3(seed, seed * 1.7, seed * 3.1);
  float bend = gr(vec3(p.xy * .5, p.z * .35)).x; p.xy += bend * .10;
  // knots: the grain swirls round a hard, dark eye
  vec3 kq = vec3(p.xy * .9, p.z * .62), kc = floor(kq) + .5, kh = fract(sin(vec3(dot(kc, vec3(12.9, 78.2, 37.7)), dot(kc, vec3(39.3, 11.1, 83.2)), dot(kc, vec3(73.2, 52.2, 9.1)))) * 43758.5); vec3 kd = (kq - kc - (kh - .5) * .4) / vec3(.9, .9, .62);
  float kr = length(kd), knot = step(.52, kh.x) * smoothstep(.42, .06, kr); p.xy += kd.xy * knot * .55; p.z += sin(kr * 16.) * knot * .05;
  vec4 v0 = gr(vec3(q.xy * 1.1 + 4., q.z * .42) + seed * 1.3), v1 = gr(vec3(q.xy * 2.3 + 9., q.z * 1.15) + seed);  // slow changes along the root
  float worn = smoothstep(.10, .42, v0.x + .35 * v1.x) * (1. - knot), coarse = smoothstep(-.35, .30, v1.x - .3 * v0.x), fib = (1. - .80 * worn);                            // rubbed smooth / ropy
  vec4 a = gr(p * vec3(3.2, 3.2, .20)), b = gr(p * vec3(mix(12., 6.8, coarse) * vec2(1.), .55) + 3.3), c = gr(p * vec3(24., 24., .85) + 1.7), d = gr(p * vec3(63., 63., 2.6) + .4);
  float open = smoothstep(-.12, .3, a.x);                                    // checks open where the coarse grain spreads
  float rb = abs(b.x), wd = .02 + .055 * open * smoothstep(-.3, .35, c.x + a.x), cr = (1. - smoothstep(0., wd, rb)) * open; vec3 dcr = -open * (rb < wd ? 6. * (rb / wd) * (1. - rb / wd) / wd : 0.) * sign(b.x) * b.yzw * vec3(8.5, 8.5, .55); cr *= fib; dcr *= fib;
  vec4 e0 = gr(p * vec3(150., 150., 8.) + .9);
  float s1 = smoothstep(.0, .16, abs(c.x + .08)), s2 = smoothstep(.0, .17, abs(d.x + .05)), s3 = smoothstep(.0, .22, abs(e0.x)); o.streak = mix(.80, (.50 + .50 * s1) * (.50 + .56 * s2), .25 + .75 * fib) * (.72 + .34 * s3) * (1. - .45 * smoothstep(.55, 1., knot)); // thin dark pores between fibres
  o.h = .34 * a.x + .30 * b.x + .36 * c.x + .26 * d.x - .5 * cr; o.crack = cr; o.fib = (c.x * .8 + d.x * .8) * fib; o.bark = bark;
  o.g = .034 * a.yzw * vec3(3.2, 3.2, .20) + mix(.012, .030, coarse) * fib * b.yzw * vec3(8.5, 8.5, .55) - .015 * dcr + .0125 * fib * c.yzw * vec3(24., 24., .85) + .0085 * fib * d.yzw * vec3(63., 63., 2.6) + .0036 * e0.yzw * vec3(150., 150., 8.);
  { vec4 x = gr(vec3(q.xy * 1.7, q.z * 3.1) + 7.7 + seed); float rx = abs(x.x), xs = smoothstep(.12, .34, v1.x) * smoothstep(-.1, .2, a.x), w = .022, k = (1. - smoothstep(0., w, rx)) * xs; // short splits across the grain
    o.crack = max(o.crack, k); o.h -= .5 * k; o.g += .012 * xs * (rx < w ? 6. * (rx / w) * (1. - rx / w) / w : 0.) * sign(x.x) * x.yzw * vec3(1.7, 1.7, 3.1); } o.fib += .35 * e0.x;
  if (bark > .01) { vec4 e = gr(p * vec3(5., 5., 1.6) + 6.1), f = gr(p * vec3(17., 17., 8.) + 2.2); float re = abs(e.x), k = 1. - smoothstep(.0, .08, re); vec3 dk = -(re < .08 ? 6. * (re / .08) * (1. - re / .08) / .08 : 0.) * sign(e.x) * e.yzw * vec3(5., 5., 1.6);
    vec3 bg = -.020 * dk + .014 * f.yzw * vec3(17., 17., 8.) + .003 * d.yzw * vec3(63., 63., 2.6); o.g = mix(o.g, bg, bark); o.h = mix(o.h, .5 * f.x - .6 * k, bark); o.crack = mix(o.crack, k * .7, bark); o.streak = mix(o.streak, .8 + .5 * f.x, bark); }
  return o; }
Wd wood;`;
const WOOD_COLOR = /* glsl */`
  { wood = woodAt(vQa.xyz, vQa.w, vSurf.y);
    vec3 dqx = dFdx(vQa.xyz), dqy = dFdy(vQa.xyz); vec2 dh = vec2(dot(wood.g, dqx), dot(wood.g, dqy));
    if (vBlend > .02) { Wd w2 = woodAt(vQb.xyz, vQb.w, vSurf.y); vec2 dh2 = vec2(dot(w2.g, dFdx(vQb.xyz)), dot(w2.g, dFdy(vQb.xyz))); dh = mix(dh, dh2, vBlend); wood.h = mix(wood.h, w2.h, vBlend); wood.crack = mix(wood.crack, w2.crack, vBlend); wood.fib = mix(wood.fib, w2.fib, vBlend); wood.streak = mix(wood.streak, w2.streak, vBlend); }
    woodDh = dh;
    float ao = vSurf.x, tip = vSurf.z, up = vWn.y, tone = fract(vQa.w * 7.31), p1 = gr(vUwPos * .9).x, p2 = gr(vUwPos * 3.7 + 2.).x, p3 = gr(vUwPos * 13. + 5.).x, p4 = gr(vUwPos * 57. + 1.).x, keep = .18 + .95 * wood.streak * (1. + wood.fib) + .5 * p4;
    vec3 dark = vec3(.0135, .0075, .0042), mid = vec3(.066, .034, .0165), lite = vec3(.175, .100, .050);
    float v = saturate(.42 + wood.h * .75 + p1 * .32 + (tone - .5) * .34 + tip * .16);
    vec3 c = v < .45 ? mix(dark, mid, v / .45) : mix(mid, lite, (v - .45) / .55);
    c *= (1. + .6 * wood.fib) * wood.streak * 1.85;
    c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.12, 1., .86), .25 + .3 * smoothstep(-.1, .35, p1)); // weathered grey-brown
    c *= mix(vec3(.80, .86, .92), vec3(1.16, .98, .84), fract(vQa.w * 3.77));                                   // every root has its own cast
    c = mix(c, vec3(.026, .0165, .0105) * (1. + 1.6 * wood.fib + .9 * wood.h), wood.bark * .85);
    c = mix(c, vec3(.27, .175, .095) * (.75 + wood.fib), smoothstep(.72, 1., tip + p2 * .25) * .28 * (1. - wood.bark));
    c *= 1. + .45 * p4 * smoothstep(.2, -.2, p2);
    c *= mix(1., .34, wood.crack) * mix(.42, 1., smoothstep(.12, .72, ao)) * mix(.62, 1., smoothstep(-.7, .25, up)) * mix(1., .45, vSurf.w);
    float open = smoothstep(.45, .85, ao), film = smoothstep(.05, .75, up + p2 * .55 + p3 * .22) * smoothstep(-.28, .3, p1 + p2 * .5) * open;
    c = mix(c, vec3(.150, .128, .060) * (.8 + .9 * p3 + .5 * wood.h) * keep, film * .30);                                        // biofilm
    float alg = smoothstep(.35, .95, up + p2 * .5) * smoothstep(.02, .34, p1 - .4 * p2 + (vUwPos.y - 5.) * .045) * open; c = mix(c, vec3(.056, .066, .020) * (.8 + 1.4 * p3) * keep, alg * .42);
    float silt = smoothstep(.55, .95, up) * smoothstep(.0, -.35, wood.h + p3 * .4) * .5; c = mix(c, vec3(.115, .082, .048), silt);
    float bed = smoothstep(.26, .0, vUwPos.y - vBed + p2 * .22); c = mix(c, c * .75 + vec3(.022, .016, .009) * keep, bed * .55);   // stained foot at the sand line
    diffuseColor.rgb = max(c, vec3(.003)); woodWet = film; }`;
const WOOD_NORMAL = /* glsl */`
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (woodDh.x * r1 + woodDh.y * r2)); }`;
// light thrown back up by the pale sand: fills undersides that the lamp cannot reach
export const uBounce = { value: new THREE.Vector3() };
export const BOUNCE_GLSL = 'uniform vec3 uBounce; vec3 sandBounce(vec3 p, vec3 wn, float bed){ float h = max(0., p.y - bed); return uBounce * uwDown(vec3(p.x, bed, p.z)) * exp(-uSigma * h) * (.5 - .5 * wn.y) / (1. + h * h * .06); }\n';
const SOFT_SPEC = 'reflectedLight.directSpecular *= .3; reflectedLight.indirectSpecular *= .35;'; // water-to-wood Fresnel is far weaker than air-to-wood

const SWAY = 'if (aSway.x > 0.) { vec3 w0 = (modelMatrix * vec4(transformed, 1.)).xyz; vec3 sw = uwSway(w0 * .6, aSway.y); transformed += vec3(sw.x, -.12 * dot(sw.xz, sw.xz) * aSway.x, sw.z) * aSway.x; }';
function woodMaterial(uGrain, sway) {
  return applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .74 }), { key: sway ? 'woodsway' : 'wood', uniforms: { uGrain, uBounce },
    vertexPars: (sway ? 'attribute vec2 aSway; ' : '') + 'attribute vec4 aQa, aQb, aSurf; attribute vec2 aMix; varying vec4 vQa, vQb, vSurf; varying float vBlend, vBed; varying vec3 vWn;',
    vertexDeform: 'vQa = aQa; vQb = aQb; vSurf = aSurf; vBlend = aMix.x; vBed = aMix.y; vWn = normal;' + (sway ? SWAY : ''),
    fragPars: `varying float vBed; ${BOUNCE_GLSL} vec2 woodDh = vec2(0.); float woodWet = 0.; ${WOOD_PARS}`, fragColor: WOOD_COLOR, fragNormal: WOOD_NORMAL,
    fragRough: 'roughnessFactor = clamp(.7 - wood.h * .12 + wood.crack * .2 + woodWet * .12, .5, 1.);',
    fragLight: `{ float o = mix(.25, 1., vSurf.x) * (1. - .5 * wood.crack); reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * o + sandBounce(vUwPos, inverseTransformDirection(normal, viewMatrix), vBed) * o * diffuseColor.rgb * RECIPROCAL_PI; reflectedLight.indirectSpecular *= o * o; } ${SOFT_SPEC}` });
}
// root coordinates (cross-section offset in the twisted frame, arc length) of a point on curve c
function rootCoords(c, x, y, z, out, o) {
  let bi = 0, bd = 1e9; const P = c.pts; for (let i = 0; i < P.length; i += 4) { const p = P[i], a = x - p.x, b = y - p.y, e = z - p.z, d = a * a + b * b + e * e; if (d < bd) { bd = d; bi = i; } }
  const lo = Math.max(0, bi - 4), hi = Math.min(P.length - 2, bi + 4); let bt = 0; bd = 1e9; bi = lo;
  for (let i = lo; i <= hi; i++) { const A = P[i], B = P[i + 1], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, t = clamp(((x - A.x) * dx + (y - A.y) * dy + (z - A.z) * dz) / (dx * dx + dy * dy + dz * dz)), a = x - A.x - dx * t, b = y - A.y - dy * t, e = z - A.z - dz * t, d = a * a + b * b + e * e; if (d < bd) { bd = d; bi = i; bt = t; } }
  const A = P[bi], B = P[bi + 1], N0 = c.N[bi], N1 = c.N[bi + 1], B0 = c.B[bi], B1 = c.B[bi + 1], a = x - lerp(A.x, B.x, bt), b = y - lerp(A.y, B.y, bt), e = z - lerp(A.z, B.z, bt), s = lerp(c.s[bi], c.s[bi + 1], bt);
  const u = a * lerp(N0.x, N1.x, bt) + b * lerp(N0.y, N1.y, bt) + e * lerp(N0.z, N1.z, bt), v = a * lerp(B0.x, B1.x, bt) + b * lerp(B0.y, B1.y, bt) + e * lerp(B0.z, B1.z, bt), ca = Math.cos(c.twist * s), sa = Math.sin(c.twist * s);
  out[o] = u * ca - v * sa; out[o + 1] = u * sa + v * ca; out[o + 2] = s; out[o + 3] = c.seed % 5;
}
async function woodMesh(ctx, W, mat) {
  const n = W.n, qa = new Float32Array(n * 4), qb = new Float32Array(n * 4), sf = new Uint8Array(n * 4), mx = new Float32Array(n * 2), P = W.position; let t = performance.now();
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; rootCoords(W.curves[W.pair[i]], x, y, z, qa, i * 4); const w = W.att[4 * n + i]; if (W.pair[n + i] !== W.pair[i]) rootCoords(W.curves[W.pair[n + i]], x, y, z, qb, i * 4); else qb.copyWithin(i * 4, 0, 0), qb.set(qa.subarray(i * 4, i * 4 + 4), i * 4);
    for (let q = 0; q < 4; q++) sf[i * 4 + q] = W.att[q * n + i]; mx[i * 2] = w / 255; mx[i * 2 + 1] = ctx.sandHeight(x, z);
    if ((i & 16383) === 0 && performance.now() - t > 30) { await nextFrame(); t = performance.now(); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(W.index, 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(W.normal, 4, true));
  g.setAttribute('aQa', new THREE.BufferAttribute(qa, 4)); g.setAttribute('aQb', new THREE.BufferAttribute(qb, 4)); g.setAttribute('aSurf', new THREE.BufferAttribute(sf, 4, true)); g.setAttribute('aMix', new THREE.BufferAttribute(mx, 2));
  if (W.lite) addLite(g, W.index.length - W.lite, W.lite); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.8, 0), 14);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'driftwood'; return m;
}

// ---------- fine roots ----------
// Collects thin tapered tubes that share the wood shader (root coordinates per vertex).
class Tubes {
  constructor(ctx) { this.ctx = ctx; this.P = []; this.N = []; this.Q = []; this.S = []; this.M = []; this.W = []; this.I = []; this.J = []; } // J: index of the light version, thicker strands only
  // look: [ao, bark, tip, hole] bytes; sway(i) -> weight
  add(pts, rad, sides, look, sway, phase = 0, seed) {
    const n = pts.length, i0 = this.I.length; if (n < 3) return; const base = this.P.length / 3, T = new THREE.Vector3(), N = new THREE.Vector3(.4, .6, -.7), B = new THREE.Vector3(), sd = seed ?? Math.abs(pts[0].x * 7.7 + pts[0].z * 3.1) % 5; let s = 0;
    for (let i = 0; i < n; i++) {
      T.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-6) N.set(T.y, -T.x, .1); N.normalize(); B.crossVectors(T, N); if (i) s += pts[i].distanceTo(pts[i - 1]);
      const r = rad(i / (n - 1)), p = pts[i], bed = this.ctx.sandHeight(p.x, p.z);
      for (let k = 0; k < sides; k++) { const a = k / sides * 6.2832, c = Math.cos(a), d = Math.sin(a), nx = N.x * c + B.x * d, ny = N.y * c + B.y * d, nz = N.z * c + B.z * d; this.P.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); this.N.push(nx, ny, nz); this.Q.push(c * r, d * r, s, sd); this.S.push(look[0], look[1], look[2] + (255 - look[2]) * (i / n) ** 2 * look[4], look[3]); this.M.push(0, bed); if (sway) this.W.push(sway(i / (n - 1)), phase); }
      if (i) for (let k = 0; k < sides; k++) { const a = base + (i - 1) * sides + k, b = base + (i - 1) * sides + (k + 1) % sides; this.I.push(a, b, a + sides, b, b + sides, a + sides); }
    }
    if (rad(.1) > .012) for (let i = i0; i < this.I.length; i++) this.J.push(this.I[i]);
  }
  mesh(mat, name) {
    const g = new THREE.BufferGeometry(), q = new THREE.Float32BufferAttribute(this.Q, 4); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('aQa', q); g.setAttribute('aQb', q); g.setAttribute('aSurf', new THREE.BufferAttribute(new Uint8Array(this.S), 4, true)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(this.M, 2)); if (this.W.length) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.W, 2)); g.setIndex(this.I.concat(this.J)); addLite(g, this.I.length, this.J.length);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = name; detail(m); return m;
  }
}
// wandering path that sags, and lies down on sand or slides around wood when it meets them
function strand(ctx, p0, d0, len, r, o = {}) {
  const st = o.step ?? .09, n = Math.max(4, Math.round(len / st)), p = p0.clone(), d = d0.clone().normalize(), pts = [p.clone()], e = new THREE.Vector3(), sd = r() * 99, w = o.wander ?? .16, sag = o.sag ?? .05; let s = r() * 9;
  for (let i = 1; i <= n; i++) {
    s += st; const f = o.freq ?? 1.6; d.x += w * (Math.sin(s * f * 2.1 + sd) * .6 + Math.sin(s * f * 5.3 + sd * 2.3) * .5); d.z += w * (Math.cos(s * f * 1.8 + sd * 1.7) * .6 + Math.sin(s * f * 4.6 + sd * 3.1) * .5); d.y += w * .5 * Math.sin(s * f * 3.3 + sd * .7) - sag; if (d.y < -.9 && !o.plumb) d.y = -.9; d.normalize();
    p.addScaledVector(d, st); const g = ctx.sandHeight(p.x, p.z) + .012; if (p.y < g) { p.y = g; d.y = Math.max(d.y, .02); }
    if (i > (o.free ?? 3)) { const q = ctx.woodDist(p.x, p.y, p.z); if (q < .03) { const h = .1; e.set(ctx.woodDist(p.x + h, p.y, p.z) - q, ctx.woodDist(p.x, p.y + h, p.z) - q, ctx.woodDist(p.x, p.y, p.z + h) - q).normalize(); p.addScaledVector(e, .035 - q); d.addScaledVector(e, .5).normalize(); } }
    if (Math.abs(p.x) > TANK.maxX - .08 || Math.abs(p.z) > TANK.maxZ - .08) break; pts.push(p.clone());
  }
  return pts;
}
// Java-moss-like tufts and short algal fuzz on the lit, upward faces of old wood
function moss(ctx, W, group) {
  const r = ctx.rng('moss'), P = [], N = [], C = [], I = [], a = new THREE.Vector3();
  for (let k = 0; k < 13; k++) { const yaw = r() * 6.283, lean = r.range(.3, 1.5), L = r.range(.5, 1.25), w = r.range(.016, .030), dx = Math.cos(yaw), dz = Math.sin(yaw), cv = r.range(-1.6, 1.6), b = P.length / 3, S = 3; let x = dx * r() * .55, z = dz * r() * .55, y = -.12, t = lean * .5, yw = yaw; for (let i = 0; i <= S; i++) { const u = i / S, q = w * (i === S ? .15 : 1 - .45 * u) * (i % 2 ? 1.4 : .8); P.push(x - Math.sin(yw) * q, y, z + Math.cos(yw) * q, x + Math.sin(yw) * q, y + q * .4, z - Math.cos(yw) * q); a.set(Math.cos(yw) * -.4, 1, Math.sin(yw) * -.4).normalize(); N.push(a.x, a.y, a.z, a.x, a.y, a.z); C.push(u, k / 13, u, k / 13); x += Math.cos(yw) * Math.sin(t) * L / S; z += Math.sin(yw) * Math.sin(t) * L / S; y += Math.cos(t) * L / S; t += lean * .35; yw += cv / S; if (i) { const c = b + (i - 1) * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(C, 2)); g.setIndex(I);
  const max = 2160, mat = applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide }), { key: 'moss', translucency: .3, translucencyColor: new THREE.Color(1.1, 1.2, .5), vertexPars: 'attribute vec2 aU; varying vec3 vM;', vertexDeform: 'vec3 mp = instanceMatrix[3].xyz; vM = vec3(aU, fract(mp.x * 7.3 + mp.z * 3.1)); transformed.xz += uwSway(mp, aU.y * 6.).xz * aU.x * aU.x * .10;', fragPars: 'varying vec3 vM;', fragColor: 'diffuseColor.rgb = mix(vec3(.012, .017, .005), mix(vec3(.044, .054, .015), vec3(.082, .072, .026), vM.z), smoothstep(.0, .9, vM.x)) * (.65 + .6 * vM.y);', fragLight: 'reflectedLight.directSpecular *= .25; reflectedLight.indirectSpecular *= .2; reflectedLight.indirectDiffuse *= .4 + .6 * vM.x;' });
  const m = new THREE.InstancedMesh(g, mat, max), M = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), yq = new THREE.Quaternion(); let c = 0;
  for (let t = 0; t < 160000 && c < max; t++) { const i = Math.floor(r() * W.n), ny = W.normal[i * 4 + 1] / 127, y = W.position[i * 3 + 1]; if (ny < .25 || y > 8.6 || W.att[i] < 120) continue; const x = W.position[i * 3], z = W.position[i * 3 + 2]; if (y < ctx.sandHeight(x, z) + .5) continue;
    const patch = fbm3(x * .75 + 3, y * .75, z * .75, 3) + .16 * (ny - .7) + .035 * (y - 5.5) + .10 * noise3(x * 4, y * 4, z * 4); if (patch < .185 + r() * r() * .10) continue;
    n.set(W.normal[i * 4], W.normal[i * 4 + 1], W.normal[i * 4 + 2]).normalize(); n.lerp(up, .25).normalize(); q.setFromUnitVectors(up, n).multiply(yq.setFromAxisAngle(up, r() * 6.283)); const s = r.range(.07, .13) * clamp(.55 + (patch - .18) * 5, .55, 1.35); sc.set(s * 1.15, s * r.range(.6, 1.1), s * 1.15); m.setMatrixAt(c++, M.compose(p.set(x, y, z), q, sc)); }
  m.count = c; m.receiveShadow = true; m.name = 'moss'; m.frustumCulled = false; detail(m); group.add(m); return m;
}
function fineRoots(ctx, W, uGrain, group) {
  const r = ctx.rng('rootlets'), still = new Tubes(ctx), loose = new Tubes(ctx), q = ctx.quality.plants, d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), taper = (a, b) => t => a + (b - a) * Math.pow(t, .8);
  const branchy = (T, pts, r0, depth, look, sway, ph) => { const n = depth > 0 ? r.int(1, 3) : 0; for (let k = 0; k < n; k++) { const i = r.int(2, Math.max(3, pts.length - 4)); if (!pts[i + 1]) continue; const u = i / pts.length; d.copy(pts[i + 1]).sub(pts[i]).normalize().addScaledVector(new THREE.Vector3(r() - .5, r() * -.6, r() - .5), 1.5); const c = strand(ctx, pts[i], d, r.range(.3, 1.3), r, { wander: .24, step: .11 }), rr = r0 * (1 - u * .7) * r.range(.35, .6); T.add(c, taper(rr, .004), 3, look, sway && (t => sway(u + (1 - u) * t)), ph); branchy(T, c, rr, depth - 1, look, sway && (t => sway(u)), ph); } };
  // living tips: every lateral thins out into hair roots instead of stopping
  for (const c of W.curves) { const m = c.pts.length - 1, e = c.pts[m], r0 = c.r[m]; if (r0 > .13 || e.y < ctx.sandHeight(e.x, e.z) - .1 || e.y > 8.7) continue; for (let k = 0, kn = r.int(1, 3); k < kn; k++) { d.copy(c.T[m]); if (k) d.addScaledVector(new THREE.Vector3(r() - .5, r() - .7, r() - .5), 1.3); const p = strand(ctx, c.pts[m - (k ? 1 : 2)], d, r.range(.8, 2.6) * (k ? .6 : 1), r, { sag: .035, wander: .13 }), rr = r0 * (k ? .45 : .86), tp = taper(rr, .005); still.add(p, k ? tp : t => tp(t) * lerp(.8, 1, Math.min(1, t * p.length / 4)), k ? 4 : 7, [205, 0, 225, 0, .4], null, 0, c.seed % 5); branchy(still, p, rr, 2, [205, 0, 130, 0, .7]); } }
  // beards of hair roots under the larger wood
  const big = W.curves.filter(c => c.len > 2.5), sites = Math.round(66 * q); for (let k = 0; k < sites; k++) {
    const c = r.pick(big), i = r.int(3, c.pts.length - 6), a = r() * 6.283; if (c.pts[i].y < ctx.sandHeight(c.pts[i].x, c.pts[i].z) + .5 || c.pts[i].y > 8.6) continue;
    for (let j = 0, jn = r.int(3, 13); j < jn; j++) { const ii = clamp(i + r.int(-3, 3), 1, c.pts.length - 2), b = a + r.range(-.7, .7), n = c.N[ii].clone().multiplyScalar(Math.cos(b)).addScaledVector(c.B[ii], Math.sin(b)); if (n.y > .5) n.y *= -.5; const p0 = c.pts[ii].clone().addScaledVector(n, c.r[ii] * .75), rr = r.range(.010, .026); d.copy(n).addScaledVector(up, r.range(-.6, .1)).addScaledVector(c.T[ii], r.range(-.3, .7)); const p = strand(ctx, p0, d, r.range(.5, 1) ** 2 * 2.6 + .3, r, { sag: .09, step: .12, free: Math.ceil(c.r[ii] * .5 / .12) + 2 }); still.add(p, taper(rr, .004), 3, [190, 0, 40, 0, .8]); if (r() < .4) branchy(still, p, rr, 1, [190, 0, 60, 0, .8]); }
  }
  // root curtains hanging from the floating plants along the back
  const CLUMPS = [[-11, -3.9, 9, 2.2, .7], [-6.2, -4.1, 8, 3.6, .8], [-1.6, -4.0, 16, 4.6, 1.2], [1.7, -4.2, 15, 5.4, .9], [4.6, -3.9, 20, 4.2, 1.3], [7.2, -4.2, 12, 5.8, .8], [11.2, -2.6, 10, 3.4, .6]];
  for (const [cx, cz, cnt, len, w] of CLUMPS) for (let k = 0; k < Math.round(cnt * lerp(.5, 1, q)); k++) {
    const g = r.gauss() * .5, p0 = new THREE.Vector3(clamp(cx + g * w, -11.8, 11.8), TANK.waterY - .06, clamp(cz + r.gauss() * .22, -4.45, 4)), L = Math.min(len * r.range(.45, 1.15) * Math.exp(-g * g * .5), 6.5), ph = cx + r() * .9, rr = r.range(.014, .042); if (W.woodDist(p0.x, 8.9, p0.z) < .1) continue;
    const p = strand(ctx, p0, new THREE.Vector3(r.range(-.12, .12), -1, r.range(-.05, .15)), L, r, { plumb: 1, sag: .10, wander: .07, freq: .8, step: .11 }), sw = t => t ** 1.5 * Math.min(.5, L * .1); loose.add(p, taper(rr, .006), 5, [225, 0, 70, 0, 1], sw, ph);
    for (let j = 0, m = Math.round(L * r.range(2.5, 5)); j < m; j++) { const i = r.int(5, p.length - 2); if (!p[i]) continue; const u = i / p.length, c = strand(ctx, p[i], new THREE.Vector3(r() - .5, -r.range(.1, .7), r() - .5), r.range(.15, .9), r, { sag: .09, wander: .2, step: .07 }); loose.add(c, taper(rr * (1 - u * .6) * .42, .003), 3, [225, 0, 150, 0, 1], t => sw(u) * (1 + t * .08), ph); }
  }
  const m1 = still.mesh(woodMaterial(uGrain), 'rootlets'), lm = woodMaterial(uGrain, true), m2 = loose.mesh(lm, 'root curtain'); m2.castShadow = false; group.add(m1, m2); return m1;
}

// ---------- spatial services ----------
function services(ctx, W) {
  const stones = ctx.stones || [], sand = ctx.sandHeight;
  ctx.woodDist = W.woodDist;
  ctx.sdf = p => { let d = Math.min(W.woodDist(p.x, p.y, p.z), (p.y - sand(p.x, p.z)) * .95, TANK.maxX - Math.abs(p.x), TANK.maxZ - Math.abs(p.z)); for (const s of stones) { const e = Math.hypot(p.x - s.pos.x, p.y - s.pos.y, p.z - s.pos.z) - s.r; if (e < d) d = e; } return d; };
  ctx.colliders = []; for (const c of W.curves) { let i = 0; while (i < c.pts.length - 1) { let j = i + 1; const reach = Math.max(.5, c.r[i] * 1.4); while (j < c.pts.length - 1 && c.s[j] - c.s[i] < reach) j++; if (Math.max(c.pts[i].y - sand(c.pts[i].x, c.pts[i].z), c.pts[j].y - sand(c.pts[j].x, c.pts[j].z)) > -.1) ctx.colliders.push({ a: c.pts[i].clone(), b: c.pts[j].clone(), ra: c.r[i], rb: c.r[j] }); i = j; } }
  for (const s of stones) ctx.colliders.push({ a: s.pos.clone(), b: s.pos.clone(), ra: s.r, rb: s.r });
  const r = ctx.rng('perch'), P = W.position, N = W.normal, clear = (list, p, d) => list.every(q => q.pos.distanceToSquared(p) > d * d), v = new THREE.Vector3();
  ctx.perches = []; for (let k = 0; k < 9000 && ctx.perches.length < 90; k++) {
    const i = Math.floor(r() * W.n), ny = N[i * 4 + 1] / 127, y = P[i * 3 + 1]; if (ny < -.35 || y > 8 || W.att[i] < 95) continue; const p = new THREE.Vector3(P[i * 3], y, P[i * 3 + 2]), n = new THREE.Vector3(N[i * 4], N[i * 4 + 1], N[i * 4 + 2]).normalize();
    if (y < sand(p.x, p.z) + .3 || Math.abs(p.z) > 4.1) continue; v.copy(p).addScaledVector(n, .5); if (ctx.sdf(v) < .32 || !clear(ctx.perches, p, .75)) continue; ctx.perches.push({ pos: p, normal: n });
  }
  // open upward faces where falling leaves lodge
  ctx.woodTops = []; for (let k = 0; k < 20000 && ctx.woodTops.length < 90; k++) { const i = Math.floor(r() * W.n), y = P[i * 3 + 1]; if (N[i * 4 + 1] < 104 || y > 8.2 || W.att[i] < 150) continue; const p = new THREE.Vector3(P[i * 3], y, P[i * 3 + 2]); if (y < sand(p.x, p.z) + .35 || Math.abs(p.z) > 3.9 || ctx.woodTops.some(q => q.distanceToSquared(p) < .3)) continue; ctx.woodTops.push(p); }
  // caves: floor pockets with wood overhead and one open side
  ctx.caves = []; for (let k = 0; k < 6000 && ctx.caves.length < 14; k++) {
    const x = r.range(-11, 11), z = r.range(-4, 3.2), g = sand(x, z), p = new THREE.Vector3(x, g + .38, z), d = ctx.sdf(p); if (d < .3 || !clear(ctx.caves, p, 1.3)) continue;
    let roof = false; for (let h = .5; h < 1.7; h += .1) if (W.woodDist(x, g + h, z) < .08) { roof = true; break; } if (!roof) continue;
    let bs = 0, dir = null; for (let a = 0; a < 16; a++) { const dx = Math.cos(a * .3927), dz = Math.sin(a * .3927); let s = 0; for (let q = .3; q < 2.4; q += .3) { v.set(x + dx * q, 0, z + dz * q); v.y = sand(v.x, v.z) + .4; const e = ctx.sdf(v); if (e < .12) break; s += Math.min(e, .8); } s *= 1 + .35 * dz; if (s > bs) { bs = s; dir = new THREE.Vector3(dx, 0, dz); } }
    if (bs > 1.6) ctx.caves.push({ pos: p, dir });
  }
  // planting pockets: wished-for spots nudged to the clearest ground nearby
  const WISH = [[-10.7, -3.6, .9, 'tall'], [-2.2, -3.9, .8, 'tall'], [3.2, -3.9, 1, 'tall'], [5.0, -3.6, .8, 'tall'], [10.9, -3.2, .8, 'tall'], [-.2, -3.7, .8, 'tall'], [7.4, -3.9, .7, 'tall'],
    [-10.9, .2, .7, 'mid'], [-1.9, 1.0, .7, 'mid'], [2.0, -1.7, .8, 'mid'], [9.6, -1.4, .8, 'mid'], [5.3, -2.0, .8, 'mid'], [-5.6, 1.6, .6, 'mid'], [9.9, 1.2, .8, 'mid'],
    [9.8, 3.1, 1.1, 'fore'], [7.2, 2.6, .9, 'fore'], [-9.0, 3.2, .8, 'fore'], [-5.9, 3.5, .8, 'fore'], [-.4, 3.0, .7, 'fore'], [11, 2, .7, 'fore']];
  ctx.plantZones = []; for (const [x, z, rad, kind] of WISH) { let b = null, bs = -1; for (let a = 0; a < 60; a++) { const q = a ? Math.sqrt(a / 60) * 1.4 : 0, X = clamp(x + q * Math.cos(a * 2.4), -11.4, 11.4), Z = clamp(z + q * Math.sin(a * 2.4), -4.2, 4.0), c = Math.min(W.contactAt(X, Z), rad) - q * .12; if (c > bs && ctx.plantZones.every(o => Math.hypot(o.x - X, o.z - Z) > (o.r + rad) * .75)) { bs = c; b = [X, Z]; } } if (bs > .28) { const c = W.contactAt(b[0], b[1]); ctx.plantZones.push({ x: b[0], z: b[1], r: +Math.min(rad, c).toFixed(2), kind }); } }
}

export async function create(ctx) {
  const W = await loadWood(); services(ctx, W);
  const uGrain = { value: grainTexture() }, group = new THREE.Group(); await nextFrame(); group.name = 'hardscape'; ctx.woodKit = { Tubes, material: sway => woodMaterial(uGrain, sway) };
  group.add(await woodMesh(ctx, W, woodMaterial(uGrain))); await nextFrame(); const hair = fineRoots(ctx, W, uGrain, group), tufts = moss(ctx, W, group), full = tufts.count / 1.2; ctx.scene.add(group);
  const setQuality = q => { hair.castShadow = !q.lite; tufts.count = Math.min(tufts.instanceMatrix.count, Math.round(full * q.plants)); }; setQuality(ctx.quality);
  const lamp = () => { const d = ctx.daylight; uBounce.value.set(d.sunColor.r * .47, d.sunColor.g * .41, d.sunColor.b * .31).multiplyScalar(d.sunIntensity * .42); }; lamp();
  return { frame: lamp, setQuality };
}
