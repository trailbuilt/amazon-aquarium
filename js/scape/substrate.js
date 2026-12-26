// River sand: height field with ripples, scour and dunes; grain-scale shading by stochastic (hex) tiling of a
// GPU-made grain tile; the cross-section pressed against the panes; a few smooth pebbles.
import * as THREE from 'three';
import { TANK } from '../config.js';
import { addLite, detail } from '../core/lod.js';
import { applyUnderwater } from '../core/optics.js';
import { clamp, smooth, lerp, noise3, fbm3, nextFrame, GLSL_NOISE } from '../core/util.js';
import { paint } from '../core/paint.js';
import { loadWood, uBounce } from './hardscape.js';

// Sand level before wood is dropped in: shallow bowl centre-right, banked up at the back and under the big root.
export function sandBase(x, z) {
  const back = smooth(3.4, -4.6, z), hill = (cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
  return .52 + .62 * back * back + .3 * back + .62 * hill(-7.2, -2.2, 4.6, 3) + .42 * hill(8.6, -2.8, 3.2, 2.6) - .16 * hill(3, .8, 4.2, 2.4)
    + .13 * fbm3(x * .17, 3.1, z * .26, 3) + .05 * noise3(x * .55, 8.3, z * .7);
}

// ---------- grain tile ----------
export const GRAIN_TILE = 1.15; // dm covered by one tile
function grainTiles(renderer) {
  const N = 1024, wrap = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }, GRAINS = `${GLSL_NOISE}
    vec4 rnd(vec2 c, float s){ return vec4(aqHash(c + s), aqHash(c + s + 31.7), aqHash(c + s + 77.3), aqHash(c + s + 143.1)); }
    // one layer of packed rounded grains; returns height, writes id
    float layer(vec2 uv, float n, float s, float fill, out vec4 id, out vec2 c0){ vec2 p = uv * n, i = floor(p); float best = -1.; id = vec4(0.); c0 = vec2(0.);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 c = i + vec2(x, y), w = mod(c, n); vec4 r = rnd(w, s); if (r.w > fill) continue;
        vec2 d = p - (c + .5 + (r.xy - .5) * .95); float a = r.z * 6.283, e = .72 + .28 * fract(r.w * 17.3); d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.x *= e; float ang = atan(d.y, d.x), rad = (.50 + .34 * fract(r.z * 9.7)) * (1. + .10 * sin(ang * 3. + r.x * 40.) + .07 * sin(ang * 5. + r.y * 40.));
        float q = 1. - pow(length(d) / rad, 2.6); if (q <= 0.) continue; float h = sqrt(q) * rad + (r.x - .5) * .55; if (h > best) { best = h; id = rnd(w, s + 9.); c0 = d / rad; } }
      return best; }
    float H(vec2 uv, out vec3 col, out float idv, out float glass){ vec4 i1, i2, i3; vec2 c1, c2, c3; float a = layer(uv, 150., 1., 1., i1, c1), b = layer(uv, 100., 5., .30, i2, c2) * 1.6 + .10, d = layer(uv, 56., 11., .016, i3, c3) * 2.4 + .15;
      vec4 id = i1; float h = a; if (b > h) { h = b; id = i2; } if (d > h) { h = d; id = i3; } if (h < -.5) { h = -.5; }
      float k = id.x; glass = step(k, .55);
      col = k < .55 ? mix(vec3(.80, .755, .665), vec3(.60, .555, .47), id.y) : k < .80 ? mix(vec3(.70, .615, .465), vec3(.56, .47, .34), id.y) : k < .925 ? mix(vec3(.58, .42, .235), vec3(.47, .31, .16), id.y) : k < .975 ? vec3(.36, .335, .29) * (.7 + .6 * id.y) : vec3(.050, .042, .034);
      idv = id.z; col *= .60 + .40 * smoothstep(-.25, .55, h); return h; }
`;
  // colour + height; then height, facet and glass at twice the size, from which the slopes are read
  const A = paint(renderer, N, N, `${GRAINS} void main(){ vec3 col; float id, g, h = H(vUv, col, id, g); gl_FragColor = vec4(sqrt(col), clamp(h * .42 + .3, 0., 1.)); }`, { target: wrap });
  const fine = paint(renderer, N * 2, N * 2, `${GRAINS} void main(){ vec3 col; float id, g, h = H(vUv, col, id, g); gl_FragColor = vec4(h, id, g, 1.); }`, { target: { ...wrap, type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, anisotropy: 1 } });
  const B = paint(renderer, N, N, `uniform sampler2D t; float h(float x, float y){ return textureLod(t, vUv + vec2(x, y) * .6 / ${N}., 0.).r; }
    void main(){ vec2 n = clamp(vec2(h(1., 0.) - h(-1., 0.), h(0., 1.) - h(0., -1.)) * .55, -1., 1.); gl_FragColor = vec4(-n * .5 + .5, texelFetch(t, ivec2(gl_FragCoord.xy * 2.), 0).gb); }`, { uniforms: { t: { value: fine } }, target: wrap, after: () => fine.renderTarget.dispose() });
  return [A, B];
}
// Hex-tiled lookup (after Heitz & Neyret / Mikkelsen): three randomly offset + rotated taps, blend sharpened by grain height.
export const SAND_GLSL = /* glsl */`${GLSL_NOISE}
uniform sampler2D uGrA, uGrB, uSandMap;
vec3 sdCol; vec2 sdN; float sdId, sdGlass, sdH;
void sandTap(vec2 uv, vec2 c, float w, vec2 dx, vec2 dy, inout vec4 A, inout vec4 B, inout float W){
  float a = aqHash(c + 3.7) * 6.283; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a)); vec2 o = vec2(aqHash(c), aqHash(c + 57.)), q = R * uv + o;
  vec4 s = textureGrad(uGrA, q, R * dx, R * dy), n = textureGrad(uGrB, q, R * dx, R * dy); n.xy = (n.xy * 2. - 1.) * R; w = pow(w, 5.) * (.15 + s.a * s.a); A += s * w; B += n * w; W += w; }
void sandGrain(vec2 p, float scale){ vec2 uv = p / (${GRAIN_TILE} * scale), dx = dFdx(uv), dy = dFdy(uv), st = mat2(1., 0., -.57735, 1.1547) * uv * 2.4, i = floor(st), f = fract(st); vec4 A = vec4(0.), B = vec4(0.); float W = 0.;
  float z = 1. - f.x - f.y; if (z > 0.) { sandTap(uv, i, z, dx, dy, A, B, W); sandTap(uv, i + vec2(1., 0.), f.x, dx, dy, A, B, W); sandTap(uv, i + vec2(0., 1.), f.y, dx, dy, A, B, W); }
  else { sandTap(uv, i + 1., -z, dx, dy, A, B, W); sandTap(uv, i + vec2(1., 0.), 1. - f.y, dx, dy, A, B, W); sandTap(uv, i + vec2(0., 1.), 1. - f.x, dx, dy, A, B, W); }
  A /= W; B /= W; sdCol = A.rgb * A.rgb; sdH = A.a; sdN = B.xy; sdId = B.z; sdGlass = B.w; }`;

const SAND_COLOR = /* glsl */`
  { vec2 p = vUwPos.xz; sandGrain(p, 1.); vec4 sm = texture(uSandMap, vec2((p.x - uTankMin.x) / (uTankMax.x - uTankMin.x), (p.y - uTankMin.z) / (uTankMax.z - uTankMin.z)));
    float n1 = aqFbm(p * 1.3), n2 = aqFbm(p * 5.1 + 7.), n3 = aqNoise(p * 23.), n4 = aqNoise(p * 88. + 3.);
    vec3 c = sdCol * mix(vec3(1.), vec3(1.03, .985, .90), n1) * (.86 + .24 * n2);
    c = mix(c, c * vec3(.93, .78, .56), smoothstep(.5, .85, n1 + .25 * (n2 - .5)) * .55);                       // iron-stained drifts
    float hollow = sm.g, det = sm.r;
    float hv = smoothstep(.56, .80, hollow * .55 + n2 * .42 + n3 * .16) * .75; c = mix(c, c * vec3(.42, .37, .32), hv * (.35 + .65 * step(.45, sdId)));       // heavy minerals settle in ripple troughs
    float film = smoothstep(.15, 1., det + (n2 - .5) * .7); c = mix(c, c * vec3(.60, .50, .36), film * .8);        // organic film near wood
    float fleck = smoothstep(.0, .22, det * .50 + hollow * .10 + (n2 - .5) * .30 - (1.06 - n3 * .40 - n4 * .62)); c = mix(c, mix(vec3(.060, .038, .020), vec3(.13, .085, .045), n4), fleck * .92);   // detritus crumbs
    sandDet = max(film * .5, fleck); diffuseColor.rgb = c * .82 * mix(1., .62 + .5 * sdH, .8); }`;
const SAND_NORMAL = /* glsl */`
  { float dist = length(vViewPosition), k = 1.25 * (1. - .75 * sandDet); vec3 wn = vec3(sdN.x * k, 0., sdN.y * k); vec3 pn = inverseTransformDirection(normal, viewMatrix);
    normal = normalize((viewMatrix * vec4(normalize(pn + wn), 0.)).xyz); }`;
// quartz facets: each grain has a random facet; it flashes when that facet mirrors the lamp to the eye
const SAND_GLINT = /* glsl */`
  { vec3 fn = normalize(vec3(aqHash(vec2(sdId * 917., 1.)) - .5, .55, aqHash(vec2(sdId * 531., 7.)) - .5)); vec3 vv = normalize(cameraPosition - vUwPos), hv = normalize(vv - uSunDir);
    float g = pow(max(0., dot(fn, hv)), 260.) * sdGlass * smoothstep(.45, .75, sdH) * smoothstep(26., 6., length(vViewPosition)); outgoingLight += uwSunLit * g * 1.6 * (1. - sandDet); }`;
const SOFT_SPEC = 'reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .3;';

function skirtMaterial(u) {
  return applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, alphaTest: .5 }), { key: 'sandskirt', uniforms: { ...u, uBounce }, vertexPars: 'attribute vec2 aEdge; varying vec2 vEdge;', vertexDeform: 'vEdge = aEdge;',
    fragPars: `varying vec2 vEdge; uniform vec3 uBounce; ${SAND_GLSL}`,
    // vEdge: x = distance along the pane, y = depth below the surface line (negative = above it)
    fragColor: /* glsl */`{ float dep = vEdge.y, y = vUwPos.y; vec2 p = vec2(vEdge.x, y); float w = aqFbm(vec2(p.x * .8, 3.)) - .5, w2 = aqFbm(vec2(p.x * 3.1, 9.)) - .5;
      float lay = y * 6.2 + w * 3.4 + w2 * .9, band = aqNoise(vec2(lay * 1.0, p.x * .12)), fine = aqNoise(vec2(lay * 3.7, p.x * .35 + 5.)); sandGrain(p, 1.); { vec3 c1 = sdCol; vec2 n1 = sdN; float h1 = sdH; sandGrain(p + 9., 1.7); float k = smoothstep(.62, .72, band); sdCol = mix(c1, sdCol, k); sdN = mix(n1, sdN, k); sdH = mix(h1, sdH, k); }
      if (dep < -.006 - .035 * (sdH - .35) - .012 * w2) discard;
      vec3 c = sdCol * vec3(.96, .93, .86); c = mix(c, c * vec3(.90, .78, .60), smoothstep(.45, .8, band) * .7); c = mix(c, c * vec3(.50, .43, .36), smoothstep(.60, .85, fine) * .55);
      float org = exp(-(dep - .035 - .03 * w) * (dep - .035 - .03 * w) / (.035 * .035)) * (.4 + .6 * aqNoise(vec2(p.x * 2.2, 1.))); c = mix(c, vec3(.085, .060, .034), org * .75);                 // detritus worked into the top millimetres
      float alg = smoothstep(.34, .0, dep) * smoothstep(.42, .68, aqFbm(p * vec2(1.7, 3.))); c = mix(c, vec3(.075, .085, .028), alg * .34);                                      // film where light reaches the glass
      float voids = smoothstep(.70, .78, aqNoise(p * vec2(15., 21.) + 40.)) * smoothstep(.1, .3, dep); c *= 1. - .3 * voids;
      float g0 = dot(c, vec3(.35, .5, .15)); c = mix(vec3(g0), c, .72) * mix(1., .75, smoothstep(.0, .6, dep)); diffuseColor.rgb = c * vec3(1., .985, .94) * (.55 + .75 * sdH); }`,
    fragNormal: 'normal = normalize(normal + vec3(sdN * .8, 0.));', // no direct beam reaches this face: the light has seeped down through the grains
    fragLight: 'reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular *= .15; { float d = max(vEdge.y, 0.); vec3 seep = uBounce * vec3(1.62, 1.86, 2.35) * uwDown(vUwPos) * (.30 + 1.05 * exp(-d * 5.)) * exp(-d * .8) * (.8 + .4 * aqNoise(vec2(vEdge.x * .7, uTime * .15))); reflectedLight.directDiffuse = diffuseColor.rgb * seep * RECIPROCAL_PI * .72; }' });
}

export async function create(ctx) {
  const W = await loadWood(), NX = 513, NZ = 197, S = TANK.W / (NX - 1), SZ = TANK.D / (NZ - 1), n = NX * NZ, H = new Float32Array(n), rng = ctx.rng('sand');
  for (let k = 0, o = 0; k < NZ; k++) for (let i = 0; i < NX; i++, o++) {
    const x = TANK.minX + i * S, z = TANK.minZ + k * SZ, d = W.contactAt(x, z), open = smooth(.25, 1.3, d), near = Math.exp(-(((d - .05) / .34) ** 2)), rim = Math.exp(-(((d - .72) / .3) ** 2));
    const warp = fbm3(x * .32, 1.7, z * .45, 3), ph = (x * .42 + z * 1.0) * 13.5 + warp * 15 + noise3(x * 1.1, 4, z * 1.1) * 1.6, cr = Math.sin(ph), patch = smooth(-.12, .28, noise3(x * .21 + 4, 6.6, z * .4)) * smooth(-4.4, -.5, z);
    const ripple = (.5 + .5 * cr + .18 * Math.sin(2 * ph - .9)) * .040 * open * patch; // asymmetric current ripples, fading in and out
    H[o] = sandBase(x, z) + ripple - .15 * near * (.6 + .8 * noise3(x * .9, 2, z * .9)) + .055 * rim * (1 + noise3(x * 1.3, 7, z * 1.3)) + .016 * noise3(x * 2.6, 5, z * 2.6) + .006 * noise3(x * 8, 5, z * 8);
  }
  // feeding pits dug by cichlids and catfish
  for (let q = 0; q < 26; q++) { const px = rng.range(-10.5, 11), pz = rng.range(-1.5, 4.1), r = rng.range(.14, .36); if (W.contactAt(px, pz) < .35) continue; const i0 = Math.round((px - TANK.minX) / S), k0 = Math.round((pz - TANK.minZ) / SZ), m = Math.ceil(r * 3 / S); for (let k = Math.max(0, k0 - m); k <= Math.min(NZ - 1, k0 + m); k++) for (let i = Math.max(0, i0 - m); i <= Math.min(NX - 1, i0 + m); i++) { const d = Math.hypot((i - i0) * S, (k - k0) * SZ * 1.2) / r; H[k * NX + i] += r * .3 * (-Math.exp(-d * d * 1.6) + .55 * Math.exp(-((d - 1.35) ** 2) * 7)); } }
  await nextFrame();
  ctx.sandHeight = (x, z) => { x = clamp((x - TANK.minX) / S, 0, NX - 1.001); z = clamp((z - TANK.minZ) / SZ, 0, NZ - 1.001); const i = x | 0, k = z | 0, f = x - i, w = z - k, p = k * NX + i, a = H[p] + (H[p + 1] - H[p]) * f, b = H[p + NX] + (H[p + NX + 1] - H[p + NX]) * f; return a + (b - a) * w; };
  // how far each point lies below its surroundings, and how much detritus it traps
  const map = new Uint8Array(n * 4), blur = (r, src) => { const t = new Float32Array(n), o = new Float32Array(n); for (let k = 0; k < NZ; k++) { let s = 0, c = 0; for (let i = -r; i < NX; i++) { if (i + r < NX) { s += src[k * NX + i + r]; c++; } if (i - r - 1 >= 0) { s -= src[k * NX + i - r - 1]; c--; } if (i >= 0) t[k * NX + i] = s / c; } } for (let i = 0; i < NX; i++) { let s = 0, c = 0; for (let k = -r; k < NZ; k++) { if (k + r < NZ) { s += t[(k + r) * NX + i]; c++; } if (k - r - 1 >= 0) { s -= t[(k - r - 1) * NX + i]; c--; } if (k >= 0) o[k * NX + i] = s / c; } } return o; };
  const b1 = blur(5, H), b2 = blur(20, H), hollowAt = o => clamp((b1[o] - H[o]) * 11 + (b2[o] - H[o]) * 2.2 + .35), litter = new Float32Array(n);
  for (let k = 0, o = 0; k < NZ; k++) for (let i = 0; i < NX; i++, o++) {
    const x = TANK.minX + i * S, z = TANK.minZ + k * SZ, d = W.contactAt(x, z), hol = hollowAt(o), pat = fbm3(x * .3 + 9, 2.2, z * .42, 3), clean = Math.exp(-(((x - 4.6) / 5) ** 2) - ((z - 2.1) / 1.9) ** 2);
    litter[o] = clamp(1.05 * Math.exp(-d / .62) + .55 * hol * smooth(2, -3.5, z) + pat * .75 + .30 * smooth(1.5, -4, z) + .26 * smooth(-1, -9, x) - .85 * clean - .05);
    map[o * 4] = clamp(.75 * Math.exp(-d / .4) + .5 * litter[o] * litter[o] + .35 * (hol - .4) - .25 * clean) * 255; map[o * 4 + 1] = hol * 255; map[o * 4 + 3] = 255;
  }
  ctx.litterDensity = (x, z) => litter[Math.round(clamp((z - TANK.minZ) / TANK.D) * (NZ - 1)) * NX + Math.round(clamp((x - TANK.minX) / TANK.W) * (NX - 1))];
  const tm = new THREE.DataTexture(map, NX, NZ); tm.magFilter = THREE.LinearFilter; tm.minFilter = THREE.LinearMipmapLinearFilter; tm.generateMipmaps = true; tm.needsUpdate = true; await nextFrame();
  const [gA, gB] = grainTiles(ctx.renderer), u = { uGrA: { value: gA }, uGrB: { value: gB }, uSandMap: { value: tm } }; ctx.sandTextures = u;

  const g = new THREE.PlaneGeometry(TANK.W, TANK.D, NX - 1, NZ - 1); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv'); { const p = g.attributes.position, m = g.attributes.normal, at = (i, k) => H[Math.min(NZ - 1, Math.max(0, k)) * NX + Math.min(NX - 1, Math.max(0, i))]; for (let k = 0, o = 0; k < NZ; k++) for (let i = 0; i < NX; i++, o++) { p.setXYZ(o, clamp(p.getX(o), TANK.minX + .02, TANK.maxX - .02), H[o], Math.min(p.getZ(o), TANK.maxZ - .02)); const a = (at(i - 1, k) - at(i + 1, k)) / (2 * S), b = (at(i, k - 1) - at(i, k + 1)) / (2 * SZ), l = 1 / Math.hypot(a, 1, b); m.setXYZ(o, a * l, l, b * l); } }
  const sand = new THREE.Mesh(g, applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .82 }), { key: 'sand', uniforms: u, fragPars: `${SAND_GLSL} float sandDet = 0.;`, fragColor: SAND_COLOR, fragNormal: SAND_NORMAL, fragLight: SOFT_SPEC, fragFinal: SAND_GLINT })); sand.receiveShadow = true; sand.name = 'sand';
  { // full grid, then every second row and column as the light version
    const full = g.index.array, ix = new Uint32Array(full.length + ((NX - 1) >> 1) * ((NZ - 1) >> 1) * 6); ix.set(full); let o = full.length;
    for (let k = 0; k < NZ - 1; k += 2) for (let i = 0; i < NX - 1; i += 2) { const a = k * NX + i, b = a + 2, c = a + 2 * NX, d = c + 2; ix[o++] = a; ix[o++] = c; ix[o++] = b; ix[o++] = c; ix[o++] = d; ix[o++] = b; }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); addLite(g, full.length, ix.length - full.length);
  }
  ctx.scene.add(sand);

  // cross-section against front, left, right and back panes
  const sp = [], sn = [], se = [], si = []; const wall = (n0, at, nx, nz) => { const b = sp.length / 3; for (let i = 0; i < n0; i++) { const [x, z, s] = at(i / (n0 - 1)), h = ctx.sandHeight(x, z); for (const [y, d] of [[h + .07, -.07], [h, 0], [h * .5, h * .5], [0, h]]) { sp.push(x, y, z); sn.push(nx, 0, nz); se.push(s, d); } if (i) for (let q = 0; q < 3; q++) { const a = b + (i - 1) * 4 + q, c = a + 4; si.push(a, a + 1, c, c, a + 1, c + 1); } } }, e = .012;
  wall(NX, t => [TANK.minX + t * TANK.W, TANK.maxZ - e, t * TANK.W], 0, 1); wall(NZ, t => [TANK.maxX - e, TANK.maxZ - t * TANK.D, 40 + t * TANK.D], 1, 0); wall(NZ, t => [TANK.minX + e, TANK.minZ + t * TANK.D, 60 + t * TANK.D], -1, 0);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); sg.setAttribute('aEdge', new THREE.Float32BufferAttribute(se, 2)); sg.setIndex(si);
  const skirt = new THREE.Mesh(sg, skirtMaterial(u)); skirt.receiveShadow = true; skirt.name = 'sand section'; ctx.scene.add(skirt);

  ctx.stones = pebbles(ctx, W, rng); return {};
}

// River-worn quartz and dark schist pebbles, merged into one mesh.
function pebbles(ctx, W, rng) {
  const spots = []; for (let t = 0; t < 900 && spots.length < 30; t++) { const lead = spots.length && rng() < .72 ? rng.pick(spots.filter(s => s.lead)) : null, r = lead ? rng.range(.04, .13) : rng.range(.13, .30), a = rng() * 6.283, x = lead ? lead.x + Math.cos(a) * (lead.r + r) * rng.range(1.0, 2.1) : rng.range(-10.5, 11), z = lead ? lead.z + Math.sin(a) * (lead.r + r) * rng.range(1.0, 1.9) : rng.range(-2.5, 3.6); if (Math.abs(z) > 4.2 || Math.abs(x) > 11.4 || W.contactAt(x, z) < r + .12 || spots.some(s => Math.hypot(s.x - x, s.z - z) < (s.r + r) * .92)) continue; spots.push({ x, z, r, lead: !lead }); }
  const P = [], N = [], C = [], I = [], cols = [[.42, .385, .32], [.30, .25, .19], [.095, .082, .068], [.24, .165, .10], [.50, .46, .39]], m = new THREE.Matrix4(), v = new THREE.Vector3(), out = [];
  for (const s of spots) {
    const g = new THREE.SphereGeometry(1, s.r > .2 ? 32 : 18, s.r > .2 ? 20 : 11), p = g.attributes.position, sd = rng() * 90, sq = [rng.range(.8, 1.05), rng.range(.38, .58), rng.range(.62, .95)]; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .17 * noise3(v.x * .9 + sd, v.y * .9, v.z * .9) + .05 * noise3(v.x * 2.4, v.y * 2.4 + sd, v.z * 2.4); p.setXYZ(i, v.x * k * sq[0], v.y * k * sq[1], v.z * k * sq[2]); } g.computeVertexNormals();
    { const nn = g.attributes.normal, w = g.parameters.widthSegments + 1; for (let j = 0; j < p.count / w; j++) for (const [a, b] of [[j * w, j * w + w - 1]]) { v.fromBufferAttribute(nn, a); v.x += nn.getX(b); v.y += nn.getY(b); v.z += nn.getZ(b); v.normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z); } }
    const y = ctx.sandHeight(s.x, s.z) + s.r * sq[1] * rng.range(-.05, .35), c = rng.pick(cols); m.makeRotationFromEuler(new THREE.Euler(rng.range(-.25, .25), rng() * 6.28, rng.range(-.25, .25))).scale(v.setScalar(s.r)).setPosition(s.x, y, s.z); g.applyMatrix4(m);
    const b = P.length / 3; P.push(...p.array); N.push(...g.attributes.normal.array); for (let i = 0; i < p.count; i++) C.push(...c, sd); for (const i of g.index.array) I.push(i + b); out.push({ pos: new THREE.Vector3(s.x, y, s.z), r: s.r * .85 });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
  const mesh = new THREE.Mesh(g, applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), { key: 'pebble', vertexPars: 'attribute vec4 aCol; varying vec4 vCol; varying vec3 vPn;', vertexDeform: 'vCol = aCol; vPn = normal;', fragPars: `varying vec4 vCol; varying vec3 vPn; ${GLSL_NOISE}`,
    fragColor: /* glsl */`{ vec3 p = vUwPos * 1.2 + vCol.a; float a = aqFbm3(p * 3.), b = aqNoise3(p * 34.) * .6 + aqNoise3(p * 90.) * .6 - .1, v = abs(aqFbm3(p * vec3(1.6, 5., 1.6) + 4.) - .47); vec3 c = vCol.rgb * (.62 + .75 * a) * (.70 + .5 * b); c *= .75 + .5 * smoothstep(.35, .6, aqFbm3(p * 9.)); c = mix(c, vec3(.58, .54, .46), (1. - smoothstep(.0, .02, v)) * .45);
      c = mix(c, vec3(.10, .092, .040), smoothstep(.2, .95, vPn.y + (a - .5) * 1.2) * .5); diffuseColor.rgb = c; }`, fragLight: SOFT_SPEC }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'pebbles'; detail(mesh); ctx.scene.add(mesh); return out;
}
