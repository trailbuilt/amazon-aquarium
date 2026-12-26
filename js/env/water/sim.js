// Interactive ripples: damped wave equation on the GPU over the tank footprint, reflecting walls, half float ping-pong.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { TANK } from '../../config.js';
import { U } from '../../core/optics.js';

const NX = 512, NZ = 192, STEP = 1 / 120, MAXD = 8;
export function createSim(ctx) {
  const mk = () => new THREE.WebGLRenderTarget(NX, NZ, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  let a = mk(), b = mk(), time = 0, backlog = 0; const queue = [], drops = Array.from({ length: MAXD }, () => new THREE.Vector4(0, 0, 1, 0));
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tH: { value: null }, uT: { value: 0 }, uFlowAmp: { value: 1 }, uDrop: { value: drops }, uDrops: { value: 0 } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tH; uniform float uT, uFlowAmp; uniform vec4 uDrop[${MAXD}]; uniform int uDrops;
      const ivec2 N = ivec2(${NX - 1}, ${NZ - 1}); vec2 S(ivec2 p){ return texelFetch(tH, clamp(p, ivec2(0), N), 0).rg; }
      float jet(vec2 p, vec2 c, float r, float w, float ph){ vec2 d = p - c; return exp(-dot(d, d) / (r * r)) * sin(uT * w + ph + 1.3 * sin(uT * w * .23 + ph * 2.)); }
      void main(){
        ivec2 i = ivec2(gl_FragCoord.xy); vec2 s = S(i);
        vec2 e = S(i + ivec2(1, 0)) + S(i - ivec2(1, 0)) + S(i + ivec2(0, 1)) + S(i - ivec2(0, 1)), g = S(i + ivec2(1, 1)) + S(i - ivec2(1, 1)) + S(i + ivec2(1, -1)) + S(i - ivec2(1, -1));
        vec2 lap = (4. * e + g - 20. * s) / 6.; // isotropic 9-point
        vec2 p = (gl_FragCoord.xy / vec2(${NX}., ${NZ}.) - .5) * vec2(${TANK.W.toFixed(3)}, ${TANK.D.toFixed(3)});
        const float dt = ${STEP.toFixed(6)}, k = ${(3.1 ** 2 / (TANK.W / NX) ** 2).toFixed(3)}; // c = 0.31 m/s
        // return of the canister filter, rear right: a boiling patch of small jets
        float f = jet(p, vec2(10.4, -3.3), .42, 9.7, 0.) + jet(p, vec2(9.6, -3.7), .34, 12.3, 2.1) + .8 * jet(p, vec2(10.9, -2.5), .3, 14.9, 4.) + .7 * jet(p, vec2(9.9, -2.8), .5, 6.8, 1.);
        float v = s.y + dt * (k * lap.x + f * uFlowAmp - s.y * .42) + lap.y * .006;
        float h = s.x + dt * v; h *= .9996;
        for (int d = 0; d < uDrops; d++) { vec2 q = (p - uDrop[d].xy) / uDrop[d].z; float r = dot(q, q); h -= uDrop[d].w * (1. - r) * exp(-r); }
        gl_FragColor = vec4(h, v, 0., 1.); }` });
  const fsq = new FullScreenQuad(mat), color = new THREE.Color(); let init = false;
  return {
    size: [NX, NZ], get texture() { return a.texture; },
    drop(x, z, radius = .3, strength = .05) { queue.push([x, z, Math.max(.09, radius), strength]); if (queue.length > 64) queue.shift(); },
    advance(dt) { backlog = Math.min(backlog + dt, 6); },
    render(r) {
      const o = r.getRenderTarget();
      if (!init) { init = true; const al = r.getClearAlpha(); r.getClearColor(color); r.setClearColor(0, 0); for (const t of [a, b]) { r.setRenderTarget(t); r.clear(); } r.setClearColor(color, al); }
      let n = Math.floor(backlog / STEP); if (n > 12 && n < 60) { n = 12; backlog = 12 * STEP; } backlog -= n * STEP; // long backlog = warp, short = a slow frame
      for (let i = 0; i < n; i++) {
        const u = mat.uniforms, k = Math.min(MAXD, queue.length); time += STEP;
        for (let j = 0; j < k; j++) drops[j].fromArray(queue.shift());
        u.uDrops.value = k; u.tH.value = a.texture; u.uT.value = time; u.uFlowAmp.value = 5.5 * Math.max(0, U.uFlow.value.w);
        r.setRenderTarget(b); fsq.render(r); [a, b] = [b, a];
      }
      r.setRenderTarget(o);
    },
  };
}
