import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// Seeded RNG: r() in [0,1), r.range(a,b), r.pick(arr), r.gauss()
export function makeRng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = a => a[Math.floor(r() * a.length)];
  r.gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
  return r;
}

// Value-gradient noise in 3D, about [-1,1]. Deterministic, no tables to load.
const P = new Uint8Array(512);
{ const r = makeRng(9176), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise3(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = fade(x), v = fade(y), w = fade(z), a = X & 255, b = Y & 255, c = Z & 255;
  const A = P[a] + b, AA = P[A & 511] + c, AB = P[(A + 1) & 511] + c, B = P[(a + 1) & 255] + b, BA = P[B & 511] + c, BB = P[(B + 1) & 511] + c;
  const g = (i, dx, dy, dz) => grad(P[i & 511], dx, dy, dz);
  return lerp(lerp(lerp(g(AA, x, y, z), g(BA, x - 1, y, z), u), lerp(g(AB, x, y - 1, z), g(BB, x - 1, y - 1, z), u), v),
    lerp(lerp(g(AA + 1, x, y, z - 1), g(BA + 1, x - 1, y, z - 1), u), lerp(g(AB + 1, x, y - 1, z - 1), g(BB + 1, x - 1, y - 1, z - 1), u), v), w);
}
export function fbm3(x, y, z, oct = 4, lac = 2.03, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= gain; x *= lac; y *= lac; z *= lac; } return s / n; }

export function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function canvasTexture(c, { srgb = true, repeat = false, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}
// Tangent-space normal map from a height function sampled on a w x h grid (tileable if fn is).
export function normalFromHeight(w, h, fn, strength = 2, repeat = true) {
  const H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = fn(x / w, y / h, x, y);
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + (x + w - 1) % w], r = H[y * w + (x + 1) % w], u = H[((y + h - 1) % h) * w + x], b = H[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (u - b) * strength; const il = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    d[i] = (nx * il * .5 + .5) * 255; d[i + 1] = (ny * il * .5 + .5) * 255; d[i + 2] = (il * .5 + .5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
/** Lets the page breathe between heavy chunks of loading work; main.js counts the calls to move the loading bar. */
export const nextFrame = () => { nextFrame.onStep?.(); return new Promise(r => setTimeout(r, 0)); };

export const GLSL_NOISE = /* glsl */`
#ifndef AQ_NOISE
#define AQ_NOISE
float aqHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float aqHash3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float aqNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(aqHash(i), aqHash(i+vec2(1,0)), f.x), mix(aqHash(i+vec2(0,1)), aqHash(i+vec2(1,1)), f.x), f.y); }
float aqNoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(aqHash3(i), aqHash3(i+vec3(1,0,0)), f.x), mix(aqHash3(i+vec3(0,1,0)), aqHash3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(aqHash3(i+vec3(0,0,1)), aqHash3(i+vec3(1,0,1)), f.x), mix(aqHash3(i+vec3(0,1,1)), aqHash3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float aqFbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*aqNoise(p); p=p*2.03+17.1; a*=.5; } return s; }
float aqFbm3(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*aqNoise3(p); p=p*2.03+17.1; a*=.5; } return s; }
#endif
`;
