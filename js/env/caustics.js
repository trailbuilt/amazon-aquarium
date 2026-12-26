// The water height field and the light it focuses.
// 1. "field": a few dozen dispersive ripples + the interactive sim (see water/sim.js) baked into one texture (height, d/dx, d/dz).
// 2. caustics by photon mesh: a grid on the surface is refracted down to three focal planes; brightness is the inverse of the
//    ray-map Jacobian, evaluated smoothly per vertex. Additive blending lets folded light sheets overlap.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { TANK } from '../config.js';
import { U } from '../core/optics.js';
import { makeRng } from '../core/util.js';

// Part of the surface plane that lights the tank: the footprint plus what slants in along uSunDir. Aspect 2:1.
const DOM = { x: -13.6, z: -5.3, w: 26.4, d: 13.2 };
const f = n => n.toFixed(5);

/** aqWave(xz, t) -> height (dm above the resting level), d/dx, d/dz. Needs ctx.waveUniforms. Usable in vertex and fragment code. */
export const WAVE_GLSL = /* glsl */`
uniform sampler2D uWave; uniform float uWaveAmp;
vec3 aqWave(vec2 p, float t){ return textureLod(uWave, (p - vec2(${f(DOM.x)}, ${f(DOM.z)})) / vec2(${f(DOM.w)}, ${f(DOM.d)}), 0.).xyz; }
`;

const COUNT = 26;
// kx, kz, omega, phase + amplitude. Curvature (not height) decides how light focuses, so the spectrum is shaped in A k^2.
function spectrum() {
  const r = makeRng(5521), W = [], A = []; let sum = 0;
  for (let i = 0; i < COUNT; i++) {
    const u = (i + r() * .8) / COUNT, k = 2 * Math.pow(5.5, u), a = Math.PI + (((i * .618034 + r() * .1) % 1) - .5) * 6.1;
    const curv = Math.exp(-(((Math.log(k) - Math.log(5.9)) / .5) ** 2)), amp = curv / (k * k);
    W.push(new THREE.Vector4(Math.cos(a) * k, Math.sin(a) * k, .42 * Math.sqrt(98 * k + .73 * k ** 3 * .1), r() * 6.2832)); A.push(amp); sum += curv * curv;
  }
  return { W, A: A.map(a => a * 6.4 / Math.sqrt(sum)) }; // uWaveAmp = .085 gives an rms curvature that focuses near the sand
}

export function createCaustics(ctx) {
  const { W, A } = spectrum(), wu = ctx.waveUniforms, hf = { type: THREE.HalfFloatType, depthBuffer: false };
  U.uCausticXf.value.set(1 / DOM.w, 1 / DOM.d, -DOM.x / DOM.w, -DOM.z / DOM.d);

  const field = new THREE.WebGLRenderTarget(768, 384, { ...hf, minFilter: THREE.LinearFilter });
  const sim = { value: null }, simSize = { value: new THREE.Vector2(1, 1) };
  const fieldMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFlow: U.uFlow, uWaveAmp: wu.uWaveAmp, uW: { value: W }, uA: { value: A }, uSim: sim, uSimSize: simSize }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform float uTime, uWaveAmp; uniform vec4 uFlow, uW[${COUNT}]; uniform float uA[${COUNT}]; uniform sampler2D uSim; uniform vec2 uSimSize; varying vec2 vUv;
      vec4 bs(float x){ float y = 1. - x; return vec4(y*y*y, 3.*x*x*x - 6.*x*x + 4., 3.*y*y*y - 6.*y*y + 4., x*x*x) / 6.; }
      vec4 db(float x){ float y = 1. - x; return vec4(-y*y, 3.*x*x - 4.*x, 4.*y - 3.*y*y, x*x) * .5; }
      void main(){
        vec2 p = vUv * vec2(${f(DOM.w)}, ${f(DOM.d)}) + vec2(${f(DOM.x)}, ${f(DOM.z)}); vec3 s = vec3(0.);
        for (int i = 0; i < ${COUNT}; i++) { vec4 w = uW[i]; float ph = dot(w.xy, p) - w.z * uTime + w.w; s += uA[i] * vec3(sin(ph), cos(ph) * w.xy); }
        s *= uWaveAmp * mix(.55, 1., clamp(uFlow.w, 0., 1.6)) * (.86 + .3 * sin(p.x * .31 + uTime * .11) * sin(p.y * .47 - p.x * .13 - uTime * .083));
        if (uSimSize.x > 1.) { // cubic B-spline (its curvature is continuous, bilinear would print a grid into the caustics); mirrored past the walls
          vec2 lim = vec2(${f(TANK.W / 2)}, ${f(TANK.D / 2)}), q = p, sg = vec2(1.);
          for (int i = 0; i < 2; i++) if (abs(q[i]) > lim[i]) { q[i] = sign(q[i]) * 2. * lim[i] - q[i]; sg[i] = -1.; }
          vec2 g = (q / lim * .5 + .5) * uSimSize - .5, b = floor(g), r = g - b; vec4 wx = bs(r.x), wy = bs(r.y), dx = db(r.x), dy = db(r.y); vec3 a = vec3(0.);
          for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { float h = texelFetch(uSim, ivec2(clamp(b + vec2(float(i) - 1., float(j) - 1.), vec2(0.), uSimSize - 1.)), 0).r; a += h * vec3(wx[i] * wy[j], dx[i] * wy[j], wx[i] * dy[j]); }
          s += a * vec3(1., sg * uSimSize / (2. * lim));
        }
        gl_FragColor = vec4(s, 1.); }` });
  wu.uWave.value = field.texture;

  let rt; const scene = new THREE.Scene(), cam = new THREE.Camera(), fsq = new FullScreenQuad(fieldMat), clear = new THREE.Color();
  // focal planes (dm below the surface), as expected by uwCausticMix in optics.js, with the mesh density each one needs
  for (const [ch, depth, dens, soft] of [[[1, 0, 0], 1.6, .5, .10], [[0, 1, 0], 4.2, .75, .085], [[0, 0, 1], 8, 1, .10]]) {
    const n = Math.round(Math.min(576, ctx.quality.caustic * .75) * dens), g = new THREE.PlaneGeometry(DOM.w * 1.05, DOM.d * 1.08, n, n >> 1); g.rotateX(-Math.PI / 2); g.translate(DOM.x + DOM.w / 2, 0, DOM.z + DOM.d / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uCh: { value: new THREE.Vector3(...ch) }, uK: { value: .25 * depth }, uSoft: { value: soft }, ...wu },
      vertexShader: `uniform float uTime, uK; uniform vec4 uCausticXf; ${WAVE_GLSL} varying float vJ;
        vec2 ray(vec2 p){ return p + uK * aqWave(p, uTime).yz; } // small-slope refraction: deflection = (1 - 1/1.333) * slope
        void main(){ vec2 p = position.xz; const float e = .055; vec2 q = ray(p), dx = ray(p + vec2(e, 0.)) - ray(p - vec2(e, 0.)), dz = ray(p + vec2(0., e)) - ray(p - vec2(0., e));
          vJ = (dx.x * dz.y - dx.y * dz.x) / (4. * e * e); gl_Position = vec4((q * uCausticXf.xy + uCausticXf.zw) * 2. - 1., 0., 1.); }`,
      fragmentShader: 'varying float vJ; uniform vec3 uCh; uniform float uSoft; void main(){ gl_FragColor = vec4(uCh / sqrt(vJ * vJ + uSoft * uSoft), 1.); }', // uSoft: finite size of the lamps
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true }));
    m.frustumCulled = false; scene.add(m);
  }
  function build() {
    const n = ctx.quality.caustic; if (rt?.height === n) return; rt?.dispose();
    rt = api.rt = new THREE.WebGLRenderTarget(n * 2, n, { ...hf, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }); U.uCaustic.value = rt.texture;
  }
  const api = {
    rt: null, field,
    /** Interactive height field (r = height in dm over the tank footprint) to add to the ripples. */
    setSim(texture, w, h) { sim.value = texture; simSize.value.set(w, h); },
    /** Analytic part of the surface height on the CPU. */
    heightAt(x, z) { let s = 0; for (let i = 0; i < COUNT; i++) s += A[i] * Math.sin(W[i].x * x + W[i].y * z - W[i].z * U.uTime.value + W[i].w); return s * wu.uWaveAmp.value * (.55 + .45 * Math.min(1.6, Math.max(0, U.uFlow.value.w))); },
    render(r) {
      build(); const o = r.getRenderTarget(), ca = r.getClearAlpha(); r.getClearColor(clear);
      r.setRenderTarget(field); fsq.render(r);
      r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(o); r.setClearColor(clear, ca);
    },
  };
  build();
  return api;
}
