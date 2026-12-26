// HDR frame: scene (MSAA, half float, depth) -> half-res light shafts + AO -> composite (+ refraction when seen from above)
// -> optional depth of field -> bloom -> photographic output.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { U, OPTICS_GLSL } from './optics.js';
import { WAVE_GLSL } from '../env/caustics.js';
import { WATER_GLSL, LAMP } from '../env/water/glsl.js';
import { DETAIL, setBase } from './lod.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function createPipeline(ctx) {
  const { renderer, scene, camera } = ctx; let q = ctx.quality, w = 1, h = 1, tick = 0; camera.layers.enable(DETAIL);
  let main, half, comp, blurRT, dofRT;
  const post = ctx.post = { exposure: { value: 3.7 }, vignette: { value: .32 }, grain: { value: .018 }, saturation: { value: 1.06 }, contrast: { value: 1.34 }, shafts: { value: 1 }, ao: { value: .85 }, bloom: { strength: .16, radius: .6, threshold: 1.6 }, fade: { value: 0 },
    above: { value: 0 },                                   // 1 while the camera is over the waterline (set by water.js)
    dof: { enabled: false, focus: 10, aperture: .5 } };    // focus: distance in dm; aperture: 0..1, strength of the blur
  const cu = { tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uNear: { value: .1 }, uFar: { value: 100 }, uRes: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() } };
  const RECON = `uniform highp sampler2D tDepth; uniform mat4 uInvProj, uCamWorld, uProj; uniform vec3 uCam; uniform float uNear, uFar; uniform vec2 uRes; varying vec2 vUv;
    float rawD(vec2 uv){ return textureLod(tDepth, uv, 0.).r; }
    float linD(float d){ float z = d * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    vec3 viewP(vec2 uv, float d){ vec4 p = uInvProj * vec4(uv * 2. - 1., d * 2. - 1., 1.); return p.xyz / p.w; }`;
  // steps and occlusion are uniforms, so that one program serves every tier and changing it links nothing
  const volMat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...LAMP, ...cu, tShadow: { value: null }, uShadowM: { value: ctx.sun.shadow.matrix }, uAo: post.ao, uSteps: { value: 0 }, uAoOn: { value: false } },
      vertexShader: VS, fragmentShader: `${OPTICS_GLSL} ${WATER_GLSL} ${RECON}
      uniform highp sampler2DShadow tShadow; uniform mat4 uShadowM; uniform float uAo; uniform int uSteps; uniform bool uAoOn;
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){
        float d = rawD(vUv); vec3 vp = viewP(vUv, d); vec3 wp = (uCamWorld * vec4(vp, 1.)).xyz; vec3 L = vec3(0.); float ao = 1.;
        if (uSteps > 0) {
          vec3 dv = wp - uCam; vec3 inv = 1. / (dv + vec3(equal(dv, vec3(0.))) * 1e-6); vec3 a = (uTankMin - uCam) * inv, b = (uTankMax - uCam) * inv, lo = min(a, b), hi = max(a, b);
          float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), min(hi.z, 1.));
          if (t1 > t0) { float len = length(dv) * (t1 - t0), ds = len / float(uSteps), j = ign(gl_FragCoord.xy); vec3 dir = normalize(dv), o = mix(uCam, wp, t0);
            for (int i = 0; i < uSteps; i++) { float s = (float(i) + j) * ds; vec3 p = o + dir * s; vec4 sc = uShadowM * vec4(p, 1.);
              L += textureLod(tShadow, vec3(sc.xy, sc.z - .002), 0.) * wtScatter(p, 3.2) * exp(-uSigma * s); }
            L *= ds * wtPhase(dot(dir, uSunDir)) * uScatterK; }
        }
          if (uAoOn && d < .99999) { vec2 px = 1. / uRes; float lz = -vp.z;
            vec3 dx1 = viewP(vUv + vec2(px.x, 0.), rawD(vUv + vec2(px.x, 0.))) - vp, dx2 = vp - viewP(vUv - vec2(px.x, 0.), rawD(vUv - vec2(px.x, 0.)));
            vec3 dy1 = viewP(vUv + vec2(0., px.y), rawD(vUv + vec2(0., px.y))) - vp, dy2 = vp - viewP(vUv - vec2(0., px.y), rawD(vUv - vec2(0., px.y)));
            vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
            // Occluders count only while they are close behind or in front: a leaf or fish well clear of the surface leaves no halo.
            const float R = .55; float rp = R * uProj[1][1] * .5 / lz, occ = 0., phi = ign(gl_FragCoord.xy) * 6.2832;
            for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., an = float(i) * 2.39996 + phi; vec2 o = vec2(cos(an) * uRes.y / uRes.x, sin(an)) * sqrt(f) * min(rp, .14);
              vec3 q = viewP(vUv + o, rawD(vUv + o)) - vp; float l2 = dot(q, q); occ += max(0., dot(n, q) / sqrt(l2 + 1e-5) - .14) * max(0., 1. - l2 / (R * R)) * smoothstep(.42, .16, q.z); }
            ao = clamp(1. - occ / 12. * 2.6, 0., 1.); }
        gl_FragColor = vec4(L, mix(1., ao, uAo)); }`, depthTest: false, depthWrite: false });
  const blurMat = new THREE.ShaderMaterial({ uniforms: { ...cu, tMap: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
      // shafts are smooth in space and tolerate a wider kernel across depth than AO does
      fragmentShader: `${RECON} uniform sampler2D tMap; uniform vec2 uDir; void main(){ float z = linD(rawD(vUv)); vec3 l = vec3(0.); vec2 wv = vec2(0.); float ao = 0.;
        for (int i = -5; i <= 5; i++) { vec2 uv = vUv + uDir * float(i) / uRes; float dz = abs(linD(rawD(uv)) - z); vec4 s = textureLod(tMap, uv, 0.); float g = float(i * i), kl = exp(-g * .06) / (1. + dz * .9), ka = exp(-g * .12) / (1. + dz * 9.); l += s.rgb * kl; ao += s.a * ka; wv += vec2(kl, ka); }
        gl_FragColor = vec4(l / wv.x, ao / wv.y); }` });
  const compMat = new THREE.ShaderMaterial({ uniforms: { ...U, ...ctx.waveUniforms, ...cu, tMap: { value: null }, tVol: { value: null }, uShafts: post.shafts, uAbove: post.above, uHasVol: { value: 1 } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `${OPTICS_GLSL} ${WAVE_GLSL} ${RECON} uniform mat4 uView; uniform sampler2D tMap, tVol; uniform float uShafts, uAbove, uHasVol;
      void main(){ vec2 uv0 = vUv;
        if (uAbove > .5) { // looking down through the surface: bend the view by the wave slope
          vec3 wp = (uCamWorld * vec4(viewP(vUv, rawD(vUv)), 1.)).xyz, d = normalize(wp - uCam); float t = (uWaterY - uCam.y) / min(d.y, -1e-4); vec3 P = uCam + d * t; float s = distance(wp, uCam) - t;
          if (s > 0. && all(lessThan(abs(P.xz), uTankMax.xz))) { vec2 g = aqWave(P.xz, uTime).yz; vec3 H = P + (d + vec3(g.x, 0., g.y) * .28) * min(s, 9.); vec4 c = uProj * uView * vec4(H, 1.); vec2 u1 = c.xy / c.w * .5 + .5;
            vec3 hp = (uCamWorld * vec4(viewP(u1, rawD(u1)), 1.)).xyz; if (hp.y < uWaterY + .05 && all(lessThan(abs(u1 - .5), vec2(.5)))) uv0 = u1; } }
        vec4 c = textureLod(tMap, uv0, 0.); vec2 e = 1. / vec2(textureSize(tMap, 0)); vec3 nb = max(max(textureLod(tMap, uv0 + vec2(e.x, 0.), 0.).rgb, textureLod(tMap, uv0 - vec2(e.x, 0.), 0.).rgb), max(textureLod(tMap, uv0 + vec2(0., e.y), 0.).rgb, textureLod(tMap, uv0 - vec2(0., e.y), 0.).rgb));
        c.rgb = min(c.rgb, nb * 1.25 + .01); // lone hot pixels left by the HDR multisample resolve
        if (uHasVol > .5) { // joint bilateral upsample of the half-res buffer
          float z = linD(rawD(uv0)); vec2 g = uv0 * uRes - .5, b = floor(g), f = g - b; vec4 v = vec4(0.); float w = 0.;
          for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 o = vec2(float(i), float(j)), uv = (b + o + .5) / uRes; float zz = linD(rawD(uv)), k = (i == 0 ? 1. - f.x : f.x) * (j == 0 ? 1. - f.y : f.y) / (.03 + abs(zz - z)) + 1e-5; v += textureLod(tVol, uv, 0.) * k; w += k; } v /= w;
          float lum = dot(c.rgb, vec3(.3, .6, .1)); c.rgb = c.rgb * mix(v.a, 1., .55 * smoothstep(.12, .9, lum)) + v.rgb * uShafts; } // occlusion belongs to ambient light: spare what the lamps hit
        gl_FragColor = vec4(max(vec3(0.), c.rgb), 1.); }` });
  // single-pass scatter-as-gather disc blur (golden-angle spiral); a sharp foreground never bleeds over a soft background
  const dofMat = new THREE.ShaderMaterial({ uniforms: { ...cu, tMap: { value: null }, uFocus: { value: 10 }, uAp: { value: .5 }, uPix: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `${RECON} uniform sampler2D tMap; uniform float uFocus, uAp; uniform vec2 uPix; const float MAXR = .022;
      float coc(vec2 uv){ float z = linD(rawD(uv)); return clamp(abs(z - uFocus) / z * uAp * .06, 0., MAXR); }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main(){ float z0 = linD(rawD(vUv)), c0 = coc(vUv); vec3 sum = textureLod(tMap, vUv, 0.).rgb; float n = 1., a = ign(gl_FragCoord.xy) * 6.2832; const int N = 72;
        for (int i = 0; i < N; i++) { float r = sqrt((float(i) + .5) / float(N)) * MAXR; a += 2.3999632; vec2 uv = vUv + vec2(cos(a) * uPix.y / uPix.x, sin(a)) * r; float z = linD(rawD(uv)), c = coc(uv); if (z > z0) c = min(c, c0 * 2.);
          float m = smoothstep(r - .0012, r + .0012, c); vec3 s = textureLod(tMap, uv, 0.).rgb; sum += mix(sum / n, min(s, vec3(12.)), m); n += 1.; }
        gl_FragColor = vec4(sum / n, 1.); }` });
  const outMat = new THREE.ShaderMaterial({ uniforms: { tMap: { value: null }, uExp: post.exposure, uAdapt: { value: 1 }, uMoon: { value: 0 }, uVig: post.vignette, uGrain: post.grain, uSat: post.saturation, uCon: post.contrast, uFade: post.fade, uTime: U.uTime }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tMap; uniform float uExp, uAdapt, uMoon, uVig, uGrain, uSat, uCon, uTime, uFade; varying vec2 vUv;
      // AgX (T. Sobotka; fit by B. Wrensch): film-like shoulder, highlights lose colour instead of clipping to neon
      vec3 agx(vec3 v){ const mat3 A = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
        v = clamp(log2(max(A * v, vec3(1e-10))), -12.47393, 4.026069); v = (v + 12.47393) / 16.5; vec3 x2 = v * v, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232; }
      vec3 agxInv(vec3 v){ const mat3 A = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116); return A * v; }
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){ vec3 c = textureLod(tMap, vUv, 0.).rgb * uExp * uAdapt; c = mix(c, mix(vec3(dot(c, vec3(.2, .7, .1))), c, .72) * vec3(.62, .86, 1.32), uMoon); // rod vision: moonlight looks blue and pale
        vec2 q = vUv - .5; c *= 1. - uVig * smoothstep(.12, .75, dot(q, q) * 2.); // lens falloff acts on light, before the film curve
        c = agx(c); c = pow(max(c, 0.), vec3(1.34 * uCon)) * 1.08; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(l + (c - l) * 1.26 * uSat, 0.); c = clamp(agxInv(c), 0., 1.); // result is display-encoded
        c += (h(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * uGrain * (1.1 - .6 * l); gl_FragColor = vec4(c * (1. - uFade), 1.); }` });
  const fsq = new FullScreenQuad(); const run = (m, t) => { fsq.material = m; renderer.setRenderTarget(t); fsq.render(renderer); };
  let bloom; const hf = { type: THREE.HalfFloatType, depthBuffer: false };
  const halfSize = () => [Math.max(1, Math.round(w * q.volScale)), Math.max(1, Math.round(h * q.volScale))];
  function build() {
    q = ctx.quality; setBase(!!q.lite); for (const t of [main, half, comp, blurRT, dofRT]) t?.dispose(); main?.depthTexture?.dispose(); dofRT = null;
    main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ctx.mainRT = main;
    const [hw, hh] = halfSize(); comp = new THREE.WebGLRenderTarget(w, h, hf); half = new THREE.WebGLRenderTarget(hw, hh, hf); blurRT = new THREE.WebGLRenderTarget(hw, hh, hf); cu.uRes.value.set(hw, hh);
    volMat.uniforms.uSteps.value = q.volSteps; volMat.uniforms.uAoOn.value = !!q.ao; if (q.bloom) needBloom(); sizeBloom();
  }
  // once made the bloom pass is kept, tiny while unused, because its programs would go with it
  const needBloom = () => { bloom ??= new UnrealBloomPass(new THREE.Vector2(64, 64), post.bloom.strength, post.bloom.radius, post.bloom.threshold); }, sizeBloom = () => bloom?.setSize(...(q.bloom ? [w / 2, h / 2] : [64, 64]));
  function fitSize() { main.setSize(w, h); comp.setSize(w, h); dofRT?.setSize(w, h); const [hw, hh] = halfSize(); half.setSize(hw, hh); blurRT.setSize(hw, hh); cu.uRes.value.set(hw, hh); sizeBloom(); }
  return {
    setSize(nw, nh) { nw = Math.max(2, nw | 0); nh = Math.max(2, nh | 0); if (nw === w && nh === h && main) return; w = nw; h = nh; if (main) fitSize(); else build(); },
    rebuild: build,
    /** every: run the passes the current tier skips as well (to have their programs ready) */
    render(dt, every = false) {
      const s = ctx.sun; LAMP.uLamp.value.copy(s.color).multiplyScalar(s.intensity); LAMP.uRoom.value = .25 + .75 * ctx.daylight.day;
      if (s.shadow.map && ++tick % q.shadowEvery) renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
      camera.updateMatrixWorld(); cu.tDepth.value = main.depthTexture; cu.uInvProj.value.copy(camera.projectionMatrixInverse); cu.uProj.value.copy(camera.projectionMatrix); cu.uCamWorld.value.copy(camera.matrixWorld); cu.uView.value.copy(camera.matrixWorldInverse); cu.uCam.value.setFromMatrixPosition(camera.matrixWorld); cu.uNear.value = camera.near; cu.uFar.value = camera.far;
      let src = main; const vol = (q.volSteps || q.ao || every) && s.shadow.map; if (every) { needBloom(); sizeBloom(); }
      if (vol) {
        volMat.uniforms.tShadow.value = s.shadow.map.depthTexture; run(volMat, half);
        blurMat.uniforms.tMap.value = half.texture; blurMat.uniforms.uDir.value.set(1, 0); run(blurMat, blurRT); blurMat.uniforms.tMap.value = blurRT.texture; blurMat.uniforms.uDir.value.set(0, 1); run(blurMat, half);
      }
      if (vol || post.above.value) { compMat.uniforms.uHasVol.value = vol ? 1 : 0; compMat.uniforms.tMap.value = main.texture; compMat.uniforms.tVol.value = half.texture; run(compMat, comp); src = comp; }
      if (post.dof.enabled || every) { dofRT ??= new THREE.WebGLRenderTarget(w, h, hf); const u = dofMat.uniforms; u.tMap.value = src.texture; u.uFocus.value = post.dof.focus; u.uAp.value = post.dof.aperture; u.uPix.value.set(w, h); run(dofMat, dofRT); src = dofRT; }
      if (bloom && (q.bloom || every)) { bloom.strength = post.bloom.strength; bloom.radius = post.bloom.radius; bloom.threshold = post.bloom.threshold; bloom.render(renderer, null, src, dt, false); }
      // partial eye adaptation: dusk and moonlight read as dim, not as black
      const dl = ctx.daylight; outMat.uniforms.uAdapt.value = Math.pow(4.4 / Math.max(.15, dl.sunIntensity), .42) * (1 + .22 * dl.tannin * dl.tannin);
      outMat.uniforms.uMoon.value = dl.moon * .85; outMat.uniforms.tMap.value = src.texture; run(outMat, null);
    },
  };
}
