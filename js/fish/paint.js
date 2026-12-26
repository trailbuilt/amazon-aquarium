// The painter: turns the GLSL of a model (paint, finPaint, iris) into its skin maps on the graphics card. Visitors get the finished maps
// (skins.js, made by tools/bake-fish.mjs); this runs for the bake, while a model is being edited, and when the finished maps cannot be loaded.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { UMAX, PAD, f } from './shape.js';
import { VS, draw, link, mkRT, v2, v4 } from './draw.js';

const hash2 = (x, y) => { const fr = v => v - Math.floor(v); let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
let nzTex = null; const noiseTex = () => { if (nzTex) return nzTex; const n = 256, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = hash2(x, y) * 255; d[i + 1] = hash2(x + 57, y + 300) * 255; d[i + 2] = hash2(x + 311, y + 11) * 255; d[i + 3] = hash2(x + 23, y + 523) * 255; }
  nzTex = new THREE.DataTexture(d, n, n); nzTex.wrapS = nzTex.wrapT = THREE.RepeatWrapping; nzTex.minFilter = nzTex.magFilter = THREE.LinearFilter; nzTex.needsUpdate = true; return nzTex; };
export const PAINT_LIB = /* glsl */`
uniform sampler2D tNz;
float aqHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float aqNoise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(tNz, (i + f + .5) / 256., 0.).r; }
float aqFbm(vec2 p){ float s = .5 * aqNoise(p); p = p * 2.03 + 17.1; s += .25 * aqNoise(p); p = p * 2.03 + 17.1; s += .125 * aqNoise(p); p = p * 2.03 + 17.1; s += .0625 * aqNoise(p); return s + .03125 * aqNoise(p * 2.03 + 17.1); }
struct P { float s, y, z, v, yn, arc, len; vec2 q, sk; float sid, sf, sr, sm, sh, sv; }; // sid tone 0..1 shared by patches of scales, sh random per scale, sf 0 front..1 free edge, sr -1..1 across, sm scale mask, sv how crisp the scales are here 0..1
struct Skin { vec3 col; float trans, rough, height, cavity, nm, purity, guanine, night; };
struct Fp { int fin; float a, r, ray, rid, seg, len; vec2 q; };
struct FinSkin { vec3 col; float alpha, height, rough, nm, purity, guanine; };
float sat(float x){ return clamp(x, 0., 1.); }
float sdMask(float d, float fe){ return 1. - smoothstep(-fe, fe, d); }
float ell(vec2 q, vec2 c, vec2 r, float fe){ float d = (length((q - c) / r) - 1.) * min(r.x, r.y); return sdMask(d, fe); }
float gV = 0.;                                                                 // paint variant 0, 1, 2…: moves the noise, so individuals differ
float vr(float k){ return aqHash(vec2(gV * 7.7 + 1.3, k + 2.1)) * 2. - 1.; }     // random -1..1 per variant
float n2(vec2 q, float k){ return aqNoise(q * k + 31.7 + gV * 19.3) * 2. - 1.; } // noise -1..1, k = cycles per SL
float fb(vec2 q, float k){ return aqFbm(q * k + 11.3 + gV * 23.9) * 2.06 - 1.; }          // fractal noise -1..1
vec2 wob(vec2 q, float k, float amt){ return q + vec2(fb(q, k), fb(q + 7.3, k)) * amt; }
float gradY(P p, float top, float bottom){ return smoothstep(bottom, top, p.y); }
float bars(float x, float period, float duty, float fe){ float t = abs(fract(x / period) - .5) * period; return 1. - smoothstep(duty * period * .5 - fe, duty * period * .5 + fe, t); }
// jittered dots: pitch, radius range, jitter 0..1, probability. Returns mask; id = random per dot
float spots(vec2 q, float pitch, vec2 rad, float jit, float prob, float fe, out float id){ vec2 g = q / pitch, c = floor(g); float m = 0., wb = n2(q, 2. / pitch) * .25; id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = c + vec2(i, j); vec4 h = texelFetch(tNz, ivec2(o + gV * 41.) & 255, 0);
    float r = mix(rad.x, rad.y, h.x), k = (1. - smoothstep(r - fe, r + fe, length(q - (o + .5 + (h.zw - .5) * jit) * pitch) + wb * r)) * step(h.y, prob); if (k > m) { m = k; id = h.x; } } return m; }
// worm-like lines: 0..1, pitch = line spacing in SL
float vermi(vec2 q, float pitch, float width){ vec2 w = wob(q, .22 / pitch, pitch * 1.4); float x = aqNoise(w / pitch * 1.1) - .5; float y = aqNoise(w.yx / pitch * 1.1 + 40.) - .5; return 1. - smoothstep(width * .5, width, abs(x * .7 + y * .3)); }
// Edge of a dark marking as skin makes it: pigment cells thin out over a fringe w (SL) wide, stray scales and dots lie outside. d = distance, negative inside
float inkEdge(P p, vec2 q, float d, float w){ float e = d + (fb(q, 19.) * .75 + n2(q + 3., 75.) * .28 + (p.sh - .5) * p.sm * .55) * w, id; if (e > w * 2.5) return 0.; if (e < -w * 1.5) return 1.;
  float dens = 1. - smoothstep(-w * .9, w * 1.9, e); return max(1. - smoothstep(-w * .75, w * .55, e), .85 * max(spots(q, .0050, vec2(.0008, .0018), 1., dens * .55, .0006, id), spots(q + 2.7, .0086, vec2(.0008, .0030), 1., dens * .38, .0009, id))); }
vec3 oklabMix(vec3 a, vec3 b, float t){ return pow(mix(pow(max(a, 0.), vec3(1. / 2.2)), pow(max(b, 0.), vec3(1. / 2.2)), t), vec3(2.2)); }
void tint(inout Skin k, vec3 c, float m){ k.col = oklabMix(k.col, c, sat(m)); }
void ink(inout Skin k, vec3 c, float m){ tint(k, c, m); k.guanine *= 1. - sat(m); k.trans *= 1. - .7 * sat(m); }   // dark pigment on top: also covers the reflecting layer
// Guanine (iridophore) layer: nm = reflected peak when lit from above, purity 0 silver .. 1 pure structural colour, amount 0..1
void irid(inout Skin k, float nm, float purity, float amount, float m){ m = sat(m); if (m < .002) return; if (k.guanine < .02) { k.nm = nm; k.purity = purity; k.guanine = amount * m; return; }
  float d = smoothstep(15., 60., abs(nm - k.nm)) * smoothstep(.0, .4, min(purity, k.purity)); // two different colours meet with a dark seam, not a rainbow
  k.nm = mix(mix(k.nm, nm, m), m > .5 ? nm : k.nm, d); k.purity = mix(k.purity, purity, m); k.guanine = mix(k.guanine, amount, m) * mix(1., abs(2. * m - 1.), d); }
void scaleRim(inout Skin k, P p, vec3 c, float w, float m){ tint(k, c, m * p.sm * mix(.30, 1.12, p.sv) * (.78 + .44 * p.sh) * smoothstep(1. - w, 1. - w * .25, p.sf)); }   // pigment on the free edge of each scale
void nightInk(inout Skin k, float m){ k.night = max(k.night, sat(m)); }          // pigment that spreads in the dark (look.nightInk)
void nightFade(inout Skin k, float m){ k.night = min(k.night, -sat(m)); }        // pigment that withdraws in the dark, towards look.nightPale
void scaleTone(inout Skin k, P p, float amt){ k.col *= 1. + (p.sid - .5) * amt * p.sm; }
`;

// Four results, one per draw (uOut). Direct3D browsers compile a program with several render targets a second time at its first draw, seconds each.
const OUT4 = 'precision highp float; layout(location = 0) out vec4 oOut; uniform int uOut; vec4 o0, o1, o2, o3; varying vec2 vUv;', PICK = 'oOut = uOut == 0 ? o0 : uOut == 1 ? o1 : uOut == 2 ? o2 : o3;';
const BODY_FS = spec => /* glsl */`${OUT4} uniform sampler2D tPos; uniform vec2 uJit;
uniform vec4 uScale, uScale2, uScale3, uOper, uMouth, uEye, uNos; uniform float uVar;
${PAINT_LIB}
${spec.glsl || ''}
vec2 gUv;
// Imbricated cycloid scales: staggered rows; the scale nearer the head lies on top. Rows wander, scales shrink towards the tail, a few are missing.
void scaleField(inout P p){ p.sm = 0.; p.sf = 0.; p.sid = .5; p.sh = .5; p.sr = 0.; p.sv = 1.; if (uScale.x < .5) return; float keep = gV; gV = 0.;
  float dens = uScale.x * pow(p.len / uScale3.x, uScale3.y), ds = p.s - .45, sx = p.s + .30 * max(0., ds) * max(0., ds) + .0130 * n2(p.q, 4.1) + .0035 * n2(p.q + 3., 13.), ay = p.v - .5 + (.0105 * n2(p.q + 7., 4.7) + .0028 * n2(p.q + 1., 15.)) / max(p.len, .02);
  vec2 g = vec2(sx / uScale.y, ay * dens + 40.25); float j0 = floor(g.y), best = 1e9; vec2 id = vec2(0.);
  for (int k = 0; k < 2; k++) { float j = j0 + float(k), db = g.y - j, off = .5 * mod(j, 2.); float arc = .62 * db * db; float e = g.x - off + arc; float i = ceil(e); float ca = i + off; if (ca < best) { best = ca; p.sf = 1. - (i - e); id = vec2(i, j); p.sr = db; } }
  p.sh = aqHash(id + 5.); p.sf = sat(p.sf + (aqHash(id + 71.) - .5) * .10 * p.sf); p.sid = sat(mix(.5 + 1.1 * (aqNoise(id * vec2(.36, .30) + 9.) - .5), p.sh, .16)); p.sv = smoothstep(-.62, .50, fb(p.q + 4., 4.6)) * (.72 + .28 * aqHash(id + 33.));
  p.sm = smoothstep(uScale.z - .015, uScale.z + .05, p.s + .015 * n2(p.q, 30.)) * (1. - smoothstep(uScale.w - .02, uScale.w, p.s)) * (aqHash(id + 211.) < .006 ? .4 : 1.); gV = keep; }
${spec.paint}
void features(P p, inout Skin k){
  if (uOper.z > 0.) { // gill cover: rounded rear flap edge with a dark slot, faint preopercle groove
    vec2 d = wob(p.q, 9., .006) - (uOper.xy - vec2(uOper.z, 0.)); d.y *= d.y > 0. ? .86 : .78; float an = abs(atan(d.y, d.x)), r = length(d) - uOper.z * (1. + .05 * cos(an * 3.)); float w = (1. - smoothstep(.55, 1.25, an)) * (.6 + .4 * aqNoise(p.q * 60.));
    k.height += .0024 * w * smoothstep(-.05, -.004, r) * (1. - smoothstep(-.001, .0025, r)); float slot = w * (exp(-pow((r - .002) / .0018, 2.)) + .4 * exp(-pow((r - .004) / .006, 2.))); k.cavity *= 1. - .5 * sat(slot); k.col *= 1. - .4 * sat(slot); k.guanine *= 1. - .7 * sat(slot);
    float r2 = r + uOper.z * .42, w2 = 1. - smoothstep(.9, 1.5, abs(atan(d.y, d.x) + .5)); k.height -= .0006 * w2 * exp(-pow(r2 / .006, 2.)); k.cavity *= 1. - .14 * w2 * exp(-pow(r2 / .004, 2.)); }
  if (uMouth.z > 0.) { float u = gUv.x * ${f(UMAX)}; float lip = exp(-pow(u / (uMouth.w * 2.2), 2.)); k.cavity *= 1. - .75 * exp(-pow(u / (uMouth.w * .8), 2.)); k.height += uMouth.w * .25 * exp(-pow((u - uMouth.w * 1.6) / uMouth.w, 2.)); k.rough = mix(k.rough, .42, lip); }
  if (uNos.z > 0.) { float a = ell(p.q, uNos.xy, vec2(1.15, .8) * uNos.z, uNos.z * .35), b = ell(p.q, uNos.xy + vec2(uNos.z * 2.5, uNos.z * 1.5), vec2(1., .8) * uNos.z, uNos.z * .35), rim = ell(p.q, uNos.xy + vec2(uNos.z * 1.1, uNos.z * .4), vec2(3.4, 2.2) * uNos.z, uNos.z); float h = max(a, b); k.height += (rim * .5 - h * 1.2) * uNos.z * .5; k.cavity *= 1. - .6 * h; k.col *= 1. - .4 * h; k.guanine *= 1. - .8 * h; }
  if (uEye.z > 0.) { float d = length(p.q - uEye.xy) / uEye.z; float ring = smoothstep(1.32, 1.02, d); k.cavity *= 1. - .45 * ring * ring; k.col *= 1. - .35 * ring * ring; k.height -= .0016 * exp(-pow((d - 1.18) / .1, 2.)); }
}
void shade(vec2 uv, out P p, out Skin k){ gUv = uv;
  vec4 t = textureLod(tPos, uv, 0.); p.s = t.x; p.y = t.y; p.z = t.z; p.len = t.w; p.v = uv.y; p.arc = p.v * p.len; p.q = t.xy; p.sk = vec2(p.s, p.arc);
  float yT = textureLod(tPos, vec2(uv.x, 0.), 0.).y, yB = textureLod(tPos, vec2(uv.x, 1.), 0.).y; p.yn = sat((p.y - yB) / max(yT - yB, 1e-4));
  scaleField(p); k.col = vec3(.4); k.trans = .4; k.rough = .5; k.height = 0.; k.cavity = 1.; k.nm = 560.; k.purity = 0.; k.guanine = 0.; k.night = 0.;
  float sv = (.62 + .38 * aqNoise(p.q * 14.)) * mix(.22, 1.1, p.sv); k.height += p.sm * uScale2.x * sv * (smoothstep(-.1, .95, p.sf) * (1. - smoothstep(.9, 1.02, p.sf) * .6) - .12 * p.sr * p.sr * p.sf); k.cavity *= 1. - uScale2.y * p.sm * sv * (1. - smoothstep(0., .3, p.sf));
  paint(p, k); features(p, k); }
void main(){ // one of four jittered samples per texel, added up by blending: scale edges are finer than the texture grid
  gV = uVar; P p; Skin k; shade(vUv + uJit, p, k); float g = sat(k.guanine) + .002;
  o0 = vec4(clamp(k.col, 0., 1.), sat(k.trans)) * .25; o1 = vec4(sat((k.nm - 380.) / 320.) * g, sat(k.purity) * g, g, .5 + .5 * clamp(k.night, -1., 1.)) * .25;
  o2 = vec4(k.height * 20., sat(k.rough), sat(k.cavity), p.len) * .25; o3 = vec4((vec2(fract(p.sh * 17.3), fract(p.sh * 43.7)) - .5) * uScale2.z * p.sm, 0., 0.) * .25; ${PICK} }`;

const EYE_FS = spec => /* glsl */`${OUT4} uniform float uPupil, uRing;
${PAINT_LIB}
struct Iris { vec3 col; float nm, purity, guanine, pupil; };
void iris(vec2 q, float rho, float an, inout Iris k){ ${spec.eye?.iris || ''} }
void main(){ vec2 q = (vUv - .5) * 2.2; q.x = -q.x; float rho = length(q), an = atan(q.y, q.x); // q: x towards the snout, y up
  Iris k; k.col = vec3(.30, .28, .22); k.nm = 560.; k.purity = .1; k.guanine = .7;
  float fib = aqNoise(vec2(an * 34., rho * 5.)) * .55 + aqNoise(vec2(an * 80., rho * 9. + 9.)) * .45; float pr = uPupil * (1. + .07 * pow(max(0., cos(an)), 6.) + .012 * sin(an * 5. + 1.)); k.pupil = 1. - smoothstep(pr - .012, pr + .012, rho);
  iris(q, rho, an, k); k.col *= .62 + .7 * fib; k.guanine *= .55 + .7 * fib;
  float ring = exp(-pow((rho - pr - .035) / .03, 2.)); k.guanine = mix(k.guanine, max(k.guanine, uRing), ring); k.purity *= 1. - .5 * ring;
  float limb = smoothstep(.82, .98, rho + .03 * sin(an * 3. + 1.)); k.col = mix(k.col, vec3(.012, .010, .008), limb); k.guanine *= 1. - limb; k.col = mix(k.col, vec3(.0015), k.pupil); k.guanine *= 1. - k.pupil;
  o0 = vec4(clamp(k.col, 0., 1.), 1. - k.pupil); o1 = vec4(sat((k.nm - 380.) / 320.), sat(k.purity), sat(k.guanine), 1.); o2 = o3 = vec4(0.); ${PICK} }`;

const FIN_FS = spec => /* glsl */`${OUT4} uniform sampler2D tPos; uniform int uFin; uniform vec4 uCell, uRay, uRay2, uRay3; uniform vec3 uCol, uRayCol, uBaseCol;
const int DORSAL = 0, ANAL = 1, CAUDAL = 2, ADIPOSE = 3, PECTORAL = 4, PELVIC = 5, EXTRA = 6, EXTRA2 = 7;
${PAINT_LIB}
${spec.glsl || ''}
${spec.finPaint || 'void finPaint(Fp f, inout FinSkin k){}'}
vec4 pos(vec2 ar){ return textureLod(tPos, uCell.xy + (clamp(ar, 0., 1.) * (1. - ${f(PAD * 2)}) + ${f(PAD)}) * uCell.zw, 0.); }
void main(){ vec2 c = (vUv - ${f(PAD)}) / (1. - ${f(PAD * 2)}); Fp q; q.fin = uFin; q.a = clamp(c.x, 0., 1.); q.r = clamp(c.y, 0., 1.); vec4 t = pos(vec2(q.a, q.r)); q.q = t.xy; q.len = t.w;
  float N = uRay.x, sp = length(pos(vec2(q.a + .01, q.r)).xy - pos(vec2(q.a - .01, q.r)).xy) / .02 / N * (q.a < .01 || q.a > .99 ? 2. : 1.); sp = max(sp, .0006);
  float x = q.a * N, i = min(floor(x), N - 1.), fx = x - i - .5; float h = aqHash(vec2(i, float(uFin) + 2.)); q.rid = i;
  bool spine = i < uRay.y; float b1 = spine || i < 1. || i > N - 2. ? 2. : uRay.z + (h - .5) * .12, b2 = b1 > 1.5 ? 2. : uRay.w + (h - .5) * .1;
  fx += .03 * sin(q.r * 9. + h * 40.) * q.r; float d1 = b1 > 1. ? 0. : .25 * smoothstep(b1, min(1.15, b1 + .5), q.r), d2 = b2 > 1. ? 0. : .125 * smoothstep(b2, min(1.2, b2 + .4), q.r);
  float g = abs(abs(fx) - d1) - d2; g = d2 > 0. ? abs(g) : (d1 > 0. ? abs(abs(fx) - d1) : abs(fx));
  float th = uRay2.x * (spine ? 2.1 : 1.) * mix(1.15, .42, q.r) / (d1 > .02 ? 1.35 : 1.) / sp; th = clamp(th, .02, .34); q.ray = 1. - smoothstep(th * .55, th * 1.25, g);
  float sg = fract(q.r * q.len / uRay2.w); q.seg = spine ? 0. : smoothstep(.16, .0, abs(sg - .5)) * smoothstep(.18, .4, q.r);
  FinSkin k; float body = (uFin == CAUDAL ? smoothstep(1.095, 1.045, q.q.x + .012 * n2(q.q, 45.)) : smoothstep(.16, 0., q.r)) * uRay3.x; k.col = mix(mix(uCol, uRayCol, q.ray), uBaseCol, body * .9); k.alpha = mix(uRay2.y, uRay2.z, q.ray * (1. - .3 * q.seg)); k.alpha = mix(k.alpha, uFin == CAUDAL ? 1. : min(1., k.alpha + .45), body);
  k.alpha *= mix(.82 + .36 * aqFbm(q.q * 60.), 1., smoothstep(.4, .9, k.alpha)); k.height = (sqrt(max(0., 1. - pow(min(g / (th * 1.3), 1.), 2.))) - .15 * q.seg * q.ray) * uRay2.x * .8; k.rough = .42; k.nm = 520.; k.purity = 0.; k.guanine = .0;
  finPaint(q, k);
  float nick = aqNoise(vec2(q.a * N * .7, float(uFin) * 9.)), rl = 1. - uRay3.y * (.55 * pow(abs(fx) * 2., 2.) + .8 * nick * nick + .25 * aqNoise(vec2(q.a * N * 5., 3.))); k.alpha *= (1. - smoothstep(rl - .03, rl + .004, q.r)) * (1. - uRay3.z * smoothstep(.55, 1., q.r));
  k.alpha *= smoothstep(0., .02, c.x) * smoothstep(1., .985, c.x);
  o0 = vec4(clamp(k.col, 0., 1.), sat(k.alpha)); o1 = vec4(k.height * 200., N * sp / uCell.z, 0., 0.); o2 = vec4(sat((k.nm - 380.) / 320.), sat(k.guanine), sat(k.purity), 0.); o3 = vec4(0.); ${PICK}
}`;

// Shared last step: turns the accumulated samples into the maps the materials read. uE = one texel of the target
const RESOLVE_FS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA, tB, tC, tD; uniform int uMode; uniform vec2 uE;
vec4 nrm(vec2 s, float a, float b){ return vec4(clamp(s * .5, -1., 1.) * .5 + .5, a, b); }
void main(){
  if (uMode == 0) gl_FragColor = texture2D(tA, vUv);
  else if (uMode == 1) gl_FragColor = texture2D(tB, vUv);
  else if (uMode == 2) { vec4 c = texture2D(tB, vUv); gl_FragColor = vec4(c.rg / c.b, c.b - .002, c.a); }
  else if (uMode == 3) { vec4 c = texture2D(tC, vUv); float L = max(c.a, .004); // Sobel slope of the height field, in true surface units
    #define HT(x, y) texture2D(tC, vUv + vec2(x, y) * uE).r
    float a = HT(-1., -1.), b = HT(0., -1.), cc = HT(1., -1.), d = HT(-1., 0.), g = HT(1., 0.), h = HT(-1., 1.), i = HT(0., 1.), j = HT(1., 1.);
    vec2 sl = vec2((cc + 2. * g + j - a - 2. * d - h) / (8. * uE.x * ${f(UMAX)}), (h + 2. * i + j - a - 2. * b - cc) / (8. * uE.y * L)) / 20.; gl_FragColor = nrm((sl + texture2D(tD, vUv).xy) * smoothstep(.004, .03, c.a), c.g, c.b); }
  else { float l = texture2D(tB, vUv - vec2(uE.x, 0.)).r, r = texture2D(tB, vUv + vec2(uE.x, 0.)).r; vec3 c = texture2D(tC, vUv).rgb; gl_FragColor = nrm(vec2((r - l) / 200. / max(uE.x * 2. * texture2D(tB, vUv).g, 1e-5), 0.), c.g, c.b); gl_FragColor.y = c.r; }
}`;

// ---------------------------------------------------------------- running the painters
const floatTex = (d, w, h) => { const half = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) half[i] = THREE.DataUtils.toHalfFloat(d[i]); const t = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const paintMat = (fragmentShader, uniforms, add) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, ...(add ? { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor } : { blending: THREE.NoBlending }) });
// working canvases (one half-float texture per result), shared by all species and dropped soon after the last one is painted
const pool = new Map(); let resolver = null, idle = 0;
function canvas(w, h) { const k = w + 'x' + h; if (!pool.has(k)) pool.set(k, [0, 1, 2, 3].map(() => mkRT(w, h, { half: true, mip: false }))); clearTimeout(idle); idle = setTimeout(() => { pool.forEach(c => c.forEach(t => t.dispose())); pool.clear(); resolver?.dispose(); resolver = null; }, 4000); return pool.get(k); }
const paintAll = (renderer, mat, c, outs, opt) => outs.forEach(i => { mat.uniforms.uOut.value = i; draw(renderer, mat, c[i], opt); });
const resolveMat = () => resolver ||= new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: RESOLVE_FS, uniforms: { tA: { value: null }, tB: { value: null }, tC: { value: null }, tD: { value: null }, uMode: { value: 0 }, uE: v2() }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
function resolve(renderer, src, mode, rt, layer = 0) { const mat = resolveMat();
  const u = mat.uniforms; [u.tA.value, u.tB.value, u.tC.value, u.tD.value] = src.map(t => t.texture); u.uMode.value = mode; u.uE.value.set(1 / rt.width, 1 / rt.height); draw(renderer, mat, rt, { layer, clear: false }); return rt; }

// Paint programs. prepare() starts linking those of one species; called for many at once they link side by side. paintSkin() waits for its own.
const paints = new Map(), base = () => ({ uOut: { value: 0 }, tNz: { value: noiseTex() } });
export function prepare(renderer, spec) {
  if (paints.has(spec)) return paints.get(spec); const p = { eye: paintMat(EYE_FS(spec), { ...base(), uPupil: { value: .5 }, uRing: { value: .8 } }),
    body: paintMat(BODY_FS(spec), { ...base(), tPos: { value: null }, uJit: v2(), uVar: { value: 0 }, uScale: v4(), uScale2: v4(), uScale3: v4(), uOper: v4(), uMouth: v4(), uEye: v4(), uNos: v4() }, true),
    fins: paintMat(FIN_FS(spec), { ...base(), tPos: { value: null }, uFin: { value: 0 }, uCell: v4(), uRay: v4(), uRay2: v4(), uRay3: v4(), uCol: { value: new THREE.Color() }, uRayCol: { value: new THREE.Color() }, uBaseCol: { value: new THREE.Color() } }) };
  p.ready = link(renderer, [p.eye, p.body, p.fins, resolveMat()], canvas(256, 256)[0]); paints.set(spec, p); return p;
}
/** Paints one spec. fins = the list of buildFins(). -> { body: [colour, relief, reflection], rows, eye: [colour, reflection], fins: [colour, relief] } as render targets. */
export async function paintSkin(renderer, spec, sf, fins, sizes) {
  const p = prepare(renderer, spec); await p.ready; const body = paintBody(renderer, spec, sf, p.body, sizes.body), tex = { body, rows: body.rows, eye: paintEye(renderer, spec, p.eye, sizes.eye), fins: paintFins(renderer, spec, fins, p.fins, sizes.fins) }; paints.delete(spec); return tex;
}

// sizes: width of the colour, relief and reflection maps. Colour and reflection are arrays with one layer per paint variant.
function paintBody(renderer, spec, sf, m, sizes) {
  const [W0, W1, W2] = sizes, H0 = W0 >> 1, layers = spec.variety ?? 1, pw = 256, ph = 128, d = new Float32Array(pw * ph * 4);
  for (let x = 0; x < pw; x++) { const u = (x + .5) / pw * UMAX; let L = 0, q = null; const col = []; for (let y = 0; y < ph; y++) { const p = sf.at(u, (y + .5) / ph); if (q) L += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); q = p; col.push(p); } for (let y = 0; y < ph; y++) { const i = (y * pw + x) * 4; d[i] = col[y][0]; d[i + 1] = col[y][1]; d[i + 2] = col[y][2]; d[i + 3] = L; } }
  let Lm = 0; for (let i = 3; i < d.length; i += 4) Lm = Math.max(Lm, d[i]);
  const sc = spec.scales === false ? { rows: 0 } : { rows: Math.round(Lm / ((spec.scales?.len ?? .03) * .78)), len: .03, from: .24, to: 1.0, relief: .0014, edge: .25, ...spec.scales }, op = spec.operculum, no = spec.nostril, mo = sf.mo, ey = spec.eye, u = m.uniforms, pos = floatTex(d, pw, ph);
  u.tPos.value = pos; u.uScale.value.set(sc.rows, sc.len || 1, sc.from || 0, sc.to || 0); u.uScale2.value.set(sc.relief || 0, sc.edge || 0, sc.tilt ?? .16, 0); u.uScale3.value.set(Lm, sc.taper ?? .55, 0, 0); if (op) u.uOper.value.set(op.s, op.y, op.r, 0); if (mo) u.uMouth.value.set(mo.corner[0], mo.corner[1], 1, mo.lip); if (ey) u.uEye.value.set(ey.at[0], ey.at[1], ey.r, 0); if (no) u.uNos.value.set(no[0], no[1], no[2] ?? .0045, 0);
  const c = canvas(W0, H0), out = [mkRT(W0, H0, { srgb: true, layers }), mkRT(W1, W1 >> 1), mkRT(W2, W2 >> 1, { layers })];
  for (let k = 0; k < layers; k++) { u.uVar.value = k; [[-.35, -.15], [.15, -.35], [.35, .15], [-.15, .35]].forEach(([x, y], i) => { u.uJit.value.set(x / W0, y / H0); paintAll(renderer, m, c, k ? [0, 1] : [0, 1, 2, 3], { clear: i === 0 }); }); resolve(renderer, c, 0, out[0], k); resolve(renderer, c, 2, out[2], k); if (k === 0) resolve(renderer, c, 3, out[1]); }
  pos.dispose(); m.dispose(); out.rows = [sc.rows, sc.len || .03]; return out;
}
function paintEye(renderer, spec, m, size) { const u = m.uniforms, c = canvas(size, size); u.uPupil.value = spec.eye?.pupil ?? .5; u.uRing.value = spec.eye?.ring ?? .8; paintAll(renderer, m, c, [0, 1]); const out = [resolve(renderer, c, 0, mkRT(size, size, { srgb: true })), resolve(renderer, c, 1, mkRT(size, size))]; m.dispose(); return out; }
// position and ray length of every point of the fin sheet
function finMap(fins) {
  const d = new Float32Array(256 * 128 * 4); for (const { S, cell } of fins) { const X0 = Math.round(cell[0] * 256), Y0 = Math.round(cell[1] * 128), cw = Math.round(cell[2] * 256), ch = Math.round(cell[3] * 128);
    for (let x = 0; x < cw; x++) { const a = clamp(((x + .5) / cw - PAD) / (1 - 2 * PAD)), t = S.at(a, 1), o = S.at(a, 0), l = Math.hypot(t[0] - o[0], t[1] - o[1]); for (let y = 0; y < ch; y++) { const p = S.at(a, clamp(((y + .5) / ch - PAD) / (1 - 2 * PAD))), i = ((Y0 + y) * 256 + X0 + x) * 4; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = l; } } }
  return d;
}
function paintFins(renderer, spec, fins, m, [W, W1]) {
  const H = W >> 1, u = m.uniforms, c = canvas(W, H), pos = floatTex(finMap(fins), 256, 128); u.tPos.value = pos; let first = true;
  for (const { id, F, cell } of fins) { u.uFin.value = id; u.uCell.value.set(...cell); const br = F.branch || [.4, .72]; u.uRay.value.set(F.rays ?? 10, F.spines ?? 0, br[0], br[1]); u.uRay2.value.set(F.thick ?? .0022, F.op ?? .15, F.rayOp ?? .5, F.segLen ?? .011); u.uRay3.value.set(F.flesh ?? .8, F.ragged ?? .07, F.fade ?? .55, 0); u.uCol.value.set(F.col || '#d8c9a0'); u.uRayCol.value.set(F.rayCol || F.col || '#e8dcc0'); u.uBaseCol.value.set(F.baseCol || F.col || '#d8c9a0');
    paintAll(renderer, m, c, [0, 1, 2], { clear: first, vp: [cell[0] * W, cell[1] * H, cell[2] * W, cell[3] * H] }); first = false; }
  const out = [resolve(renderer, c, 0, mkRT(W, H, { srgb: true })), resolve(renderer, c, 4, mkRT(W1, W1 >> 1))]; pos.dispose(); m.dispose(); return out;
}

