// Drifting detritus and a few micro-bubbles. Fully animated in the vertex shader; lit per particle by shadow map and caustics,
// so they only show inside the light. Sub-pixel grains keep one pixel and lose opacity instead (no twinkling).
import * as THREE from 'three';
import { TANK } from '../../config.js';
import { OPTICS_GLSL } from '../../core/optics.js';
import { WATER_GLSL } from './glsl.js';

export function createParticles(ctx, common) {
  const r = ctx.rng('dust'), n = 2600, nb = 70, seed = new Float32Array((n + nb) * 4), kind = new Float32Array(n + nb);
  for (let i = 0; i < n + nb; i++) { seed.set([r(), r(), r(), r()], i * 4); kind[i] = i < n ? 0 : 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seed.length / 4 * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const own = { tShadow: { value: null }, uShadowM: { value: ctx.sun.shadow.matrix }, uPx: { value: 1 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { ...common, ...own },
    vertexShader: `\n#define AQ_VERTEX\nattribute float kind; attribute vec4 seed; ${OPTICS_GLSL} ${WATER_GLSL} uniform mat4 uShadowM; uniform float uPx; varying vec4 vC, vS; varying float vK, vR; // vS: place in the shadow map, strength of the direct light
      void main(){
        vec4 h = seed; float t = uDrift.x; vec3 L = vec3(${(TANK.W - .3).toFixed(2)}, ${(TANK.waterY - .5).toFixed(2)}, ${(TANK.D - .3).toFixed(2)}), p; float size;
        if (kind < .5) { // slow circulation along the tank, sinking, with curling wander
          vec3 q = h.xyz * L; q.x -= uDrift.y * (.10 + .10 * h.w); q.y -= t * (.004 + .02 * h.w * h.w);
          q += vec3(sin(t * .21 + h.y * 40.) + .4 * sin(t * .53 + h.z * 60.), .6 * sin(t * .17 + h.x * 50.) + .25 * sin(t * .47 + h.w * 70.), sin(t * .19 + h.w * 50.)) * .35;
          p = mod(q, L) - vec3(L.x * .5, -.35, L.z * .5); size = mix(.0022, .0075, pow(h.w, 5.)) + .010 * step(.992, fract(h.w * 91.7));
        } else { // micro-bubbles under the filter return
          float life = fract(t * (.10 + .12 * h.w) + h.x), a = h.y * 6.2832; p = vec3(9.9 + (h.z - .5) * 1.8 - life * .8 + sin(t * 2. + a) * .06, ${TANK.waterY.toFixed(2)} - 2.4 * (1. - life) * (.3 + .7 * h.w), -3.2 + cos(a) * .7 + cos(t * 1.7 + a) * .05); size = mix(.004, .011, h.w * h.w);
        }
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float dist = max(.1, -mv.z), px = size * uPx / dist, blur = clamp(1.6 - dist * .5, 0., 1.) * 5., sz = max(1.5, px + blur);
        float depth = max(0., uWaterY - p.y), c = mix(1., uwCausticMix(textureLod(uCaustic, uwSurfaceXZ(p) * uCausticXf.xy + uCausticXf.zw, 2.).rgb, depth), uCausticAmt);
        vec3 d = normalize(p - cameraPosition), light = uLamp * uwDown(p) * wtPhase(dot(d, uSunDir)) * exp(-(uSigma + uScatterK) * uwPath(cameraPosition, p));
        float cover = min(1., (px * px) / (sz * sz)); vK = kind; vR = sz; vC = vec4(light * mix(vec3(.50, .43, .30), vec3(.8), kind), cover * smoothstep(.15, .6, dist)); gl_PointSize = sz; vS = vec4((uShadowM * vec4(p, 1.)).xyz - vec3(0., 0., .001), c * c * .55); }`,
    // the shadow lookup belongs here: Direct3D has no filtered shadow lookup in vertex shaders, and drawing one kills the browser's GPU process
    fragmentShader: `uniform highp sampler2DShadow tShadow; varying vec4 vC, vS; varying float vK, vR; void main(){ float sh = texture(tShadow, vS.xyz); if (any(greaterThan(abs(vS.xyz - .5), vec3(.5)))) sh = 1.; vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float a = vR < 2.5 ? 1. - r * .5 : 1. - smoothstep(.5, 1., r);
      vec3 c = vC.rgb * (.03 + sh * vS.w); if (vK > .5 && vR > 3.) c *= .15 + 1.6 * smoothstep(.45, 1., r) + 3. * smoothstep(.1, 0., dot(q + vec2(.1, .35), q + vec2(.1, .35))); gl_FragColor = vec4(c * a * vC.a, a * vC.a * .7); }` }));
  points.frustumCulled = false; points.renderOrder = 10; points.visible = false;
  return { points, sync() { const m = ctx.sun.shadow.map; points.visible = !!m; own.tShadow.value = m ? m.depthTexture : null; own.uPx.value = ctx.mainRT.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); } };
}
