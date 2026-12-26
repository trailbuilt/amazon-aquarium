// The room around the tank. Its only real light source is the aquarium, so nothing here uses three.js lights
// (ctx.sun is the in-water key light) or underwater materials. One small shader evaluates the exact diffuse
// irradiance of the glowing panes and the LED bar as rectangles, and takes their colour from a small,
// occasionally refreshed picture of the tank. The same picture is what the floor and cabinet reflect.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, OPTICS_GLSL } from '../core/optics.js';
import { TANK } from '../config.js';
import { GLSL_NOISE, clamp } from '../core/util.js';
import { paint } from '../core/paint.js';

export const ROOM = { floorY: -7.9, wallZ: -6.6, cabX: 14.9, cabFront: 5.55, cabTop: -.3, barY: 10.95, barX: 10.6, barZ: 1.15 };
const G = TANK.glass, R = ROOM, f = x => x.toFixed(3);

const LIGHT = /* glsl */`
${OPTICS_GLSL}
uniform sampler2D tTank, tWood, tPlaster;
uniform vec3 uTankScale, uBar, uRoomAmb, uLamp;
varying vec3 vP, vN; varying vec2 vTag;
const float PX = ${f(TANK.maxX + G)}, PZ = ${f(TANK.maxZ + G)}, PH = ${f(TANK.H)}, WY = ${f(TANK.waterY)};
const float FY = ${f(R.floorY)}, WZ = ${f(R.wallZ)}, CX = ${f(R.cabX)}, CZ = ${f(R.cabFront)}, CT = ${f(R.cabTop)}, BY = ${f(R.barY)}, BX = ${f(R.barX)}, BZ = ${f(R.barZ)};
float edgeI(vec3 a, vec3 b, vec3 n){ float c = clamp(dot(a, b), -.99999, .99999); vec3 x = cross(a, b); return acos(c) * dot(n, x) / max(length(x), 1e-6); }
// irradiance / pi of a unit-radiance quad (Lambert's polygon formula)
float quadI(vec3 p, vec3 n, vec3 a, vec3 b, vec3 c, vec3 d){
  a = normalize(a - p); b = normalize(b - p); c = normalize(c - p); d = normalize(d - p);
  return abs(edgeI(a, b, n) + edgeI(b, c, n) + edgeI(c, d, n) + edgeI(d, a, n)) * .15915494; }
vec3 tankTex(vec2 xy, float lod){ return textureLod(tTank, clamp(vec2(xy.x / 24. + .5, xy.y / PH), .02, .98), lod).rgb * uTankScale; }
float ripple(vec2 p){ // light thrown off the moving surface: caustic net, defocused
  vec2 q = p * vec2(.028, .05) + .5; float s = 0.; for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; s += textureLod(uCaustic, q + vec2(cos(a), sin(a)) * .009, 0.).r; }
  return clamp(s * .2, 0., 2.2); }
// diffuse light arriving at p (already divided by pi)
vec3 lightAt(vec3 p, vec3 n){
  vec3 e = vec3(0.);
  if (p.z > PZ + .001) { // front pane; the cabinet edge hides its lower part from the floor
    float lo = p.y < CT ? CT + (CZ - PZ) * (CT - p.y) / max(p.z - CZ, .02) : 0.; 
    if (lo < PH && n.z < .999) { lo = max(lo, 0.); vec3 c = tankTex(vec2(clamp(p.x, -10., 10.), mix(lo, PH, .42)), 5.2);
      e += c * 1.8 * quadI(p, n, vec3(-PX, lo, PZ), vec3(PX, lo, PZ), vec3(PX, PH, PZ), vec3(-PX, PH, PZ)) * mix(1., ripple(p.xz * vec2(1., .7)), .16); } }
  if (abs(p.x) > PX + .001) { float s = sign(p.x), lo = p.y < CT ? CT + (CX - PX) * (CT - p.y) / max(abs(p.x) - CX, .02) : 0.;
    if (lo < PH) { lo = max(lo, 0.); e += tankTex(vec2(s * 10.5, 4.5), 5.) * 1.5 * quadI(p, n, vec3(s * PX, lo, -PZ), vec3(s * PX, lo, PZ), vec3(s * PX, PH, PZ), vec3(s * PX, PH, -PZ)); } }
  if (p.z < -PZ && n.z > .5) {
    e += tankTex(vec2(clamp(p.x, -10., 10.), clamp(p.y, 2., 7.5)), 5.) * .42 * quadI(p, n, vec3(-PX, 0., -PZ), vec3(PX, 0., -PZ), vec3(PX, PH, -PZ), vec3(-PX, PH, -PZ));
    if (p.y < BY) e += uBar * 2.4 * smoothstep(8.4, 9.6, p.y) * quadI(p, n, vec3(-BX, BY, -BZ), vec3(BX, BY, -BZ), vec3(BX, BY, BZ), vec3(-BX, BY, BZ));
    if (p.y > WY) { float shade = 1. - .55 * smoothstep(0., 1.2, p.y - BY) * smoothstep(8., 1.5, p.y - BY);
      e += uBar * .034 * shade * mix(1., ripple(p.xy), .55) * quadI(p, n, vec3(-PX, WY, -PZ), vec3(PX, WY, -PZ), vec3(PX, WY, PZ), vec3(-PX, WY, PZ)); } }
  return e; }
// what a glossy surface sees along r: panes, cabinet front, LED bar, dim room
vec3 seen(vec3 p, vec3 r, float rough){
  vec3 c = uRoomAmb * .35 * (.6 + .4 * r.y);
  if (r.z < -1e-3 && p.z > PZ) { float t = (PZ - p.z) / r.z; vec3 q = p + r * t; float w = max(t * rough, .03);
    float inx = smoothstep(-w, w, PX - abs(q.x)), iny = smoothstep(-w, w, q.y) * smoothstep(-w, w, PH - q.y);
    float cab = p.y < CT ? smoothstep(w, -w, q.y - CT) * smoothstep(-w, w, CX - abs(q.x)) : 0.; c *= 1. - .6 * cab;
    c = mix(c, tankTex(q.xy, clamp(log2(w * 11. + 1.) , 0., 6.)), inx * iny);
    if (r.y > 1e-3) { float tb = (BY - p.y) / r.y; vec3 b = p + r * tb; float wb = tb * rough + .05; c += uBar * .5 * smoothstep(-w, w, q.y - PH) * smoothstep(-wb, wb, BX - abs(b.x)) * smoothstep(-wb, wb, BZ - abs(b.z)) * min(1., BZ / wb); } }
  return c; }
vec3 roomFill(vec3 p, vec3 n){ // the rest of the flat, seen as almost nothing: sky-less evening ambient plus one lamp far off to the left
  vec3 l = vec3(-46., 9., 24.) - p; float d2 = dot(l, l), near = mix(.12, 1., exp(-dot(p.xz, p.xz) * .0011)) * mix(1., .55, smoothstep(9., 20., p.y)); return uRoomAmb * near * (.72 + .28 * n.y) + near * uLamp * max(0., dot(n, l) / sqrt(d2) * .8 + .2) * 900. / (d2 + 500.); }
float schlick(float c, float f0){ return f0 + (1. - f0) * pow(1. - clamp(c, 0., 1.), 5.); }
const float GAIN = 2.7; // lifts the whole room by the same factor, so that it sits just above the toe of the filmic curve
void finish(vec3 c){ // anything seen through the tank is seen through its water
  float pth = uwPath(cameraPosition, vP); vec3 tr = exp(-(uSigma + uScatterK) * pth);
  gl_FragColor = vec4(c * GAIN * tr + uScatterCol * .8 * (1. - tr), 1.); }
`;
const VS = 'varying vec3 vP, vN; varying vec2 vTag; attribute vec2 tag; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vTag = tag; gl_Position = projectionMatrix * viewMatrix * w; }';

const FRAG = {
  shell: `void main(){ vec3 n = normalize(vN); vec2 q = abs(n.z) > .5 ? vP.xy : abs(n.x) > .5 ? vP.zy : vP.xz;
    vec4 a = texture2D(tPlaster, q * .031), b = texture2D(tPlaster, q.yx * .113 + .3); vec2 e = vec2(1. / 512., 0.);
    vec2 g = vec2(texture2D(tPlaster, q * .031 + e).a - a.a, texture2D(tPlaster, q * .031 + e.yx).a - a.a) * 1.1; vec3 m = abs(n.z) > .5 ? normalize(n + vec3(-g, 0.)) : n;
    vec3 alb = vec3(.150, .134, .118) * (.86 + .20 * a.r + .16 * (b.g - .5));
    float ao = 1. - .5 * exp(-(vP.y - FY) * .5) - .35 * exp(-max(0., vP.y - CT) * 1.4) * smoothstep(CX + 1.5, CX - .5, abs(vP.x));
    vec3 c = alb * (lightAt(vP, m) * (abs(n.z) > .5 ? 1. + dot(m.xy, vec2(0., -1.)) * 1.2 : 1.) + roomFill(vP, m) * ao); finish(c); }`,
  floor: `void main(){ vec4 a = texture2D(tPlaster, vP.xz * .024 + .17), b = texture2D(tPlaster, vP.zx * .16); vec3 n = normalize(vec3((a.r - .5) * .012, 1., (b.r - .5) * .012)), v = normalize(cameraPosition - vP);
    float ax = max(abs(vP.x) - CX, 0.), az = max(vP.z - CZ, 0.), d = length(vec2(ax, az)); float ao = 1. - .82 * exp(-d * 1.1);
    vec3 alb = vec3(.150, .138, .126) * (.8 + .3 * a.r + .2 * (b.g - .5)); vec3 r = reflect(-v, n);
    float rough = mix(.10, .20, a.g); vec3 s = vec3(0.); for (int i = 0; i < 5; i++) { float k = (float(i) - 2.) * rough * .55; s += seen(vP, normalize(r + vec3(0., k, 0.)), rough) * (i == 2 ? .3 : (i == 1 || i == 3) ? .22 : .13); }
    vec3 c = alb * (lightAt(vP, n) + roomFill(vP, n) * ao) + s * schlick(dot(n, v), .035) * (.75 + .4 * b.r) * mix(.35, 1., ao); finish(c); }`,
  cabinet: `void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP), an = abs(n); vec2 q = an.y > .6 ? vec2(vP.x, vP.z - 9.) : an.x > .6 ? vP.zy : vP.xy;
    vec4 w = texture2D(tWood, vec2(q.x + q.y * .0 + vTag.x * .02, q.y) * vec2(1. / 32., 1. / 8.)); float k = vTag.y; // k: 0 wood, 1 black gap/plinth, 2 mat under the glass
    vec3 alb = k < .5 ? w.rgb * (1. + vTag.x * .09) : vec3(.012); float rough = k < .5 ? .30 + .25 * (1. - w.a) : .6;
    vec3 nb = k < .5 ? normalize(n + (an.y > .6 ? vec3(0., 0., 1.) : vec3(0., 1., 0.)) * (w.a - .7) * .05) : n;
    float h = clamp((vP.y - FY) / (CT - FY), 0., 1.), under = 1. - .75 * smoothstep(CT - .95, CT - .3, vP.y) * step(vP.y, CT - .3) * step(.5, n.z);
    vec3 floorB = tankTex(vec2(clamp(vP.x, -9., 9.), 3.), 6.) * .055 * (1. - h * .65) * max(0., n.z + .2 - n.y * .15);
    vec3 e = lightAt(vP, nb) + (roomFill(vP, nb) * mix(.35, 1., h) * 1.1 + floorB) * under;
    float F = min(schlick(dot(nb, v), .04), .22) * (n.y < -.3 ? .12 : 1.); vec3 c = alb * e + (n.y > .3 ? seen(vP, reflect(-v, nb), rough) : uRoomAmb * 1.3 * (.35 + .65 * h) * (.6 + .4 * w.a)) * F * (1. - rough) * (k > .5 ? .5 : 1.);
    finish(c); }`,
  bar: `void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); vec3 c;
    if (vTag.y > .5) { vec2 g = vec2(vP.x * 2.6, (vP.z + BZ) * 2.6), i = fract(g) - .5; float d = length(i), px = fwidth(g.x) + fwidth(g.y); // rows of lensed emitters behind a clear cover
      float spot = smoothstep(.34 + px, .12 - px * .2, d); c = uBar / GAIN * (.16 + 1.5 * mix(spot, .2, clamp(px * .9, 0., 1.))) * (.35 + .65 * pow(max(dot(n, v), 0.), .6)); }
    else { float br = .5 + .5 * sin(vP.y * 260.); vec3 r = reflect(-v, n); vec3 up = vec3(0.);
      if (n.y < .5) up = uBar * .05 * max(0., .15 - n.y) * smoothstep(BX + 2., BX - 1., abs(vP.x));
      c = vec3(.014) * (roomFill(vP, n) * .8 + up) + (uRoomAmb * .5 * (.4 + max(r.y, 0.)) + up * .35) * schlick(dot(n, v), .05) + vec3(.0002) * br; } finish(c); }`,
  plant: `void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); n = faceforward(n, -v, n); vec3 a = vTag.y > .5 ? vec3(.035, .03, .026) : vec3(.022, .036, .014) * (.7 + .6 * vTag.x);
    vec3 back = lightAt(vP, -n); vec3 c = a * (lightAt(vP, n) + back * (vTag.y > .5 ? 0. : .45) + roomFill(vP, n) * .8); vec3 r = reflect(-v, n);
    c += tankTex(vec2(11., 5.), 6.) * smoothstep(.2, .9, -r.x) * schlick(dot(n, v), .03) * .35 * step(vTag.y, .5); finish(c); }`,
};

// Oak veneer: 3.2 m x 0.8 m, one piece, so the grain runs on across the doors. rgb albedo (sqrt encoded), a = height.
const WOOD = `${GLSL_NOISE} void main(){ vec2 p = vUv * vec2(32., 8.);
  float band = floor(p.y / 2.7 + .35), off = band * 37.; float w = aqFbm(vec2(p.x * .075 + off, p.y * .32)) - .5, w2 = aqFbm(vec2(p.x * .32 + off, p.y * 1.4 + 3.)) - .5;
  float lp = p.y - (band + .15) * 2.7; float a0 = lp * .9 + w * 2.6, a1 = sin(p.x * .11 + off), arch = sqrt(a0 * a0 + .16 + .3 * a1 * a1); float h = arch * 5.2 + w2 * .55;
  float ring = aqNoise(vec2(h * 1.9, off + p.x * .02)) * .6 + aqNoise(vec2(h * 5.3, off)) * .4; float late = smoothstep(.35, .9, ring);
  float pore = smoothstep(.63, .8, aqNoise(vec2(p.x * 2.3 + off, p.y * 58.))) * (.35 + .65 * late); float fib = aqNoise(vec2(p.x * 1.1, p.y * 34. + off)), ray = smoothstep(.74, .9, aqNoise(vec2(p.x * 3.1, p.y * 9. + off))) * .1;
  vec3 c = mix(vec3(.205, .150, .103), vec3(.126, .088, .058), late * .7 + fib * .25); c *= 1. - pore * .4; c += c * ray; c *= .86 + .3 * aqFbm(p * vec2(.2, .5) + 9.);
  gl_FragColor = vec4(sqrt(c), 1. - pore * .8 - late * .15); }`;
// Trowelled mineral plaster / microcement: r broad mottling, g fine, a height. Used mirrored.
const PLASTER = `${GLSL_NOISE} void main(){ vec2 p = vUv * 9.; vec2 q = p + 1.6 * vec2(aqFbm(p * .7), aqFbm(p * .7 + 31.));
  float m = aqFbm(q * vec2(.9, 1.3)), s = aqFbm(vec2(q.x * 1.6 + q.y * .9, q.y * 7. - q.x * 3.)), fine = aqFbm(p * 14.); float ed = abs(fract(m * 5.) - .5);
  gl_FragColor = vec4(clamp((m - .5) * 1.7 + .5 + (s - .5) * .35, 0., 1.), clamp((fine - .5) * 1.6 + .5, 0., 1.), 0., clamp(m * .55 + s * .3 + fine * .08 + smoothstep(.1, 0., ed) * .03, 0., 1.)); }`;

const bake = (renderer, frag, w, h, wrap) => paint(renderer, w, h, frag, { target: { wrapS: wrap, wrapT: wrap } });
const tagged = (g, a, b) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, t = new Float32Array(n * 2); for (let i = 0; i < n; i++) { t[i * 2] = a; t[i * 2 + 1] = b; } g.setAttribute('tag', new THREE.BufferAttribute(t, 2)); return g; };
// box between two corners with softened edges
function slab(x0, y0, z0, x1, y1, z1, b, a = 0, k = 0) {
  if (!b) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return tagged(g, a, k); }
  const s = new THREE.Shape(); s.moveTo(x0 + b, y0 + b); s.lineTo(x1 - b, y0 + b); s.lineTo(x1 - b, y1 - b); s.lineTo(x0 + b, y1 - b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 1 }); g.translate(0, 0, z0 + b); return tagged(g, a, k);
}

function palm(rng) { // a kentia-like silhouette in a plain pot, standing on the floor right of the cabinet
  const pos = [], nor = [], tag = [], O = new THREE.Vector3(19.6, R.floorY + 2.9, -.6), P = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Vector3();
  const tri = (a, b, c, n, t) => { for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); tag.push(t, 0); } };
  for (let i = 0; i < 10; i++) {
    const az = i * 2.4 + rng.range(-.3, .3), len = rng.range(7.5, 11.5), lean = rng.range(.16, .5), droop = rng.range(.5, 1.05), dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az) * .8), M = 26, pts = [];
    let ang = lean, p = O.clone().addScaledVector(dir, .15); for (let k = 0; k <= M; k++) { pts.push(p.clone()); ang += droop * 1.7 / M * (k / M) * 1.6; p.addScaledVector(dir, Math.sin(ang) * len / M); p.y += Math.cos(ang) * len / M; }
    S.crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    for (let k = 0; k < M; k++) { T.subVectors(pts[k + 1], pts[k]).normalize(); N.crossVectors(S, T).normalize(); const w = .055 * (1 - k / M * .7), a = pts[k].clone().addScaledVector(S, -w), b = pts[k].clone().addScaledVector(S, w), c = pts[k + 1].clone().addScaledVector(S, w * .95), d = pts[k + 1].clone().addScaledVector(S, -w * .95); tri(a, b, c, N, .3); tri(a, c, d, N, .3);
      if (k < 8) continue; const u = (k - 8) / (M - 8), L = 2.5 * Math.pow(Math.sin(Math.PI * (.16 + u * .8)), .8);
      for (const sd of [-1, 1]) { const o = pts[k].clone().lerp(pts[k + 1], rng()), t = rng(), dv = S.clone().multiplyScalar(sd).addScaledVector(T, .75 + u * .5).normalize(), l = L * rng.range(.85, 1.1), n = N.clone().addScaledVector(S, -sd * .4).normalize(); let pa = o, hw = 0; Q.crossVectors(n, dv).normalize();
        for (let j = 1; j <= 5; j++) { const v = j / 5, c = o.clone().addScaledVector(dv, l * v); c.y -= l * (.13 + .22 * u) * v * v; const w1 = .15 * Math.sin(Math.PI * Math.pow(v, .6)) + (j === 5 ? 0 : .01), a0 = pa.clone().addScaledVector(Q, -hw), b0 = pa.clone().addScaledVector(Q, hw), a1 = c.clone().addScaledVector(Q, -w1), b1 = c.clone().addScaledVector(Q, w1); const nn = n.clone().addScaledVector(dv, v * .4).normalize(); tri(a0, b0, b1, nn, t); tri(a0, b1, a1, nn, t); pa = c; hw = w1; } } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tag', new THREE.Float32BufferAttribute(tag, 2));
  const pot = new THREE.LatheGeometry([[0, 0], [1.25, 0], [1.42, .08], [1.72, 2.95], [1.7, 3.02], [1.58, 3.02], [1.55, 2.75], [0, 2.75]].map(([x, y]) => new THREE.Vector2(x, y)), 40); pot.translate(O.x, R.floorY, O.z);
  return mergeGeometries([g, tagged(pot, 0, 1)]);
}

export async function create(ctx) {
  const { renderer, scene } = ctx, rng = ctx.rng('room'), low = ctx.qualityName === 'low';
  const N = 256, raw = new THREE.WebGLRenderTarget(N, N / 2, { type: THREE.HalfFloatType, samples: 4 }), cap = new THREE.WebGLRenderTarget(N, N / 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  // One invalid pixel (NaN) would spread over the smaller mip levels and turn half the cabinet black: max() drops it before they are made.
  const clean = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tRaw: { value: raw.texture } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D tRaw; void main(){ gl_FragColor = vec4(min(max(texelFetch(tRaw, ivec2(gl_FragCoord.xy), 0).rgb, vec3(0.)), vec3(64.)), 1.); }', depthTest: false, depthWrite: false }));
  const un = { ...U, tTank: { value: cap.texture }, tWood: { value: bake(renderer, WOOD, low ? 2048 : 4096, low ? 512 : 1024, THREE.MirroredRepeatWrapping) }, tPlaster: { value: bake(renderer, PLASTER, 1024, 1024, THREE.MirroredRepeatWrapping) },
    uTankScale: { value: new THREE.Vector3(1, 1, 1) }, uBar: { value: new THREE.Vector3() }, uRoomAmb: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3() } };
  const mat = (k, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: LIGHT + FRAG[k].replace('w.rgb * (1.', 'w.rgb * w.rgb * (1.'), side });
  const group = new THREE.Group(); group.name = 'room';
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; group.add(o); return o; };

  const X = 60, Y = 26, Z = 72, wall = (w, h, x, y, z, ry, rx = 0) => { const g = new THREE.PlaneGeometry(w, h); if (rx) g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return tagged(g, 0, 0); };
  const mid = (R.floorY + Y) / 2, H = Y - R.floorY, zc = (R.wallZ + Z) / 2, D = Z - R.wallZ;
  add(mergeGeometries([wall(2 * X, H, 0, mid, R.wallZ, 0), wall(2 * X, H, 0, mid, Z, Math.PI), wall(D, H, -X, mid, zc, Math.PI / 2), wall(D, H, X, mid, zc, -Math.PI / 2), wall(2 * X, D, 0, Y, zc, 0, Math.PI / 2)]), mat('shell'));
  add(wall(2 * X, D, 0, R.floorY, zc, 0, -Math.PI / 2), mat('floor'));

  // Cabinet: top slab over a recessed finger gap, six push-to-open doors, end panels, set-back plinth.
  const c = R.cabX, F = R.cabFront, T = R.cabTop, B = R.floorY + .85, back = R.wallZ + .05, parts = [slab(-c, T - .4, back, c, T, F, .035, .3), slab(-c + .3, B + .1, back, c - .3, T - .4, F - .55, 0, 0, 1), slab(-c + .7, R.floorY, back, c - .7, B + .12, F - 1, 0, 0, 1),
    slab(-c, B, back, -c + .4, T - .4, F - .04, .025, -.4), slab(c - .4, B, back, c, T - .4, F - .04, .025, .2), slab(-c + .4, B, back, c - .4, B + .3, F - .1, .02, -.2)];
  const n = 6, x0 = -c + .43, dw = (2 * c - .86) / n; for (let i = 0; i < n; i++) parts.push(slab(x0 + i * dw + .022, B + .035, F - .34, x0 + (i + 1) * dw - .022, T - .62, F - .02, .018, rng.range(-1, 1)));
  parts.push(slab(-TANK.maxX - G, T, -TANK.maxZ - G, TANK.maxX + G, -G - .005, TANK.maxZ + G, 0, 0, 2));
  add(mergeGeometries(parts), mat('cabinet'));

  // LED bar on four thin wires: shallow black housing, emitters recessed behind a lip.
  const bx = R.barX, bz = R.barZ, by = R.barY, l = .1, bar = [slab(-bx - l, by, -bz - l, bx + l, by + .24, bz + l, .035), slab(-bx - l, by - .2, bz, bx + l, by + .02, bz + l, .02), slab(-bx - l, by - .2, -bz - l, bx + l, by + .02, -bz, .02), slab(-bx - l, by - .2, -bz, -bx, by + .02, bz, .02), slab(bx, by - .2, -bz, bx + l, by + .02, bz, .02)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = new THREE.CylinderGeometry(.022, .022, Y - by, 6); w.translate(sx * bx * .8, (Y + by) / 2, sz * bz * .55); bar.push(tagged(w, 0, 0)); }
  const led = new THREE.PlaneGeometry(2 * bx, 2 * bz); led.rotateX(Math.PI / 2); led.translate(0, by - .02, 0); bar.push(tagged(led, 0, 1));
  add(mergeGeometries(bar), mat('bar'));
  add(palm(rng), mat('plant', THREE.DoubleSide));
  scene.add(group);

  // Picture of the tank front, from far away so perspective is negligible.
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(TANK.H / 2 / 115) * 180 / Math.PI, TANK.W / TANK.H, 90, 135); cam.position.set(0, TANK.H / 2, 115 + TANK.maxZ + G); cam.updateMatrixWorld();
  const now = new THREE.Vector3(), then = new THREE.Vector3(1, 1, 1), black = new THREE.Color(0, 0, 0); let shots = 0, clock = 0, tan = -1;
  const light = () => { const d = ctx.daylight; now.set(d.sunColor.r, d.sunColor.g, d.sunColor.b).multiplyScalar(d.sunIntensity); };
  function capture() {
    const bg = scene.background, auto = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget();
    group.visible = false; scene.background = black; if (ctx.sun.shadow.map) renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(raw); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(cap); clean.render(renderer);
    renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; scene.background = bg; group.visible = true;
    then.copy(now); tan = ctx.daylight.tannin; clock = 0; shots++;
  }
  return {
    group,
    preRender(_, dt) {
      light(); clock += dt; const rel = Math.max(Math.abs(now.x - then.x) / (then.x + .05), Math.abs(now.z - then.z) / (then.z + .05)), s = un.uTankScale.value;
      if (shots < 2 ? clock > shots * .6 : clock > .5 && (rel > .2 || Math.abs(tan - ctx.daylight.tannin) > .04) || clock > (low ? 60 : 15)) capture();
      s.set(now.x / Math.max(then.x, .01), now.y / Math.max(then.y, .01), now.z / Math.max(then.z, .01));
      un.uBar.value.copy(now); const d = clamp(ctx.daylight.day), k = .24 + .76 * d;
      un.uRoomAmb.value.set(.112, .106, .097).multiplyScalar(k); un.uLamp.value.set(.27, .215, .155).multiplyScalar(.3 + .7 * d);
    },
  };
}
