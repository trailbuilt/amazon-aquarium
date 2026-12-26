import * as THREE from 'three';
import { applyUnderwater, makeDepthMaterial } from '../../core/optics.js';
import { GLSL_NOISE } from '../../core/util.js';
import { WAVE_GLSL } from '../../env/caustics.js';
import { FAN } from './textures.js';
import { TANK } from '../../config.js';

const C = h => new THREE.Color(h);
// Leaf kinds index this palette: young, mature, old, underside. Colours from docs/habitat.md, pulled toward olive.
export const KIND = { sword: 0, red: 1, low: 2, grass: 3, cabomba: 4, runner: 5 };
const PAL = [
  ['#9cab58', '#507040', '#8f8248', '#78906a'],
  ['#84503c', '#665f38', '#7c6638', '#7c6250'],
  ['#8b6146', '#4d7440', '#7f773c', '#74905f'],
  ['#9cad58', '#6a8a42', '#9a8c50', '#7f9c5e'],
  ['#6e8242', '#506634', '#5f5a36', '#526c38'],
  ['#a9ab72', '#8f8d58', '#7f7048', '#a9ab72'],
].flat().map(C);

const f3 = (x, y, z) => `vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`, IN = .05; // inside of the glass box
const INNER = `\n#define INNER_MIN ${f3(TANK.minX + IN, 0, TANK.minZ + IN)}\n#define INNER_MAX ${f3(TANK.maxX - IN, 99, TANK.maxZ - IN)}\n`;
const SWAY = /* glsl */`
  attribute vec4 aSway, aLeaf; // aSway: weight, phase, flutter, lag    aLeaf: age, occlusion, seed, kind
  vec3 plSway(vec3 p){ vec3 o = uwSway(p, aSway.y - aSway.w * 1.4) * aSway.x; o.y -= dot(o.xz, o.xz) * .22;
    o += normal * sin(uDrift.x * (1.5 + aLeaf.z) + aSway.y * 5. + aSway.w * 7.) * aSway.z; return o; }`;
const TILT = /* glsl */`{ vec3 o = uwSway(position, aSway.y - aSway.w * 1.4) * aSway.x; objectNormal = normalize(objectNormal - vec3(0., 1., 0.) * dot(objectNormal, o) * .55); }`;

// Light through a thin leaf: direct sun on the far side plus sky light on the far side. thin 0..1, tcol = pigment filter.
const TRANS = /* glsl */`
  #define SKY(occ) (getIBLIrradiance(-normal) * uwDown(vUwPos) * (occ))
  void plTransmit(inout vec3 dst, vec3 sun, vec3 L, vec3 V, vec3 n, vec3 tcol, float thin, vec3 sky){
    float bl = saturate(dot(-n, L)), fwd = pow(saturate(dot(V, -L)), 5.);
    dst += tcol * thin * RECIPROCAL_PI * (sun * (bl * .95 + .10 + fwd * bl * .8) + sky * .8); }
  `;

const cover = (tex, size) => /* glsl */`{ // crisp edges when magnified, true average coverage when minified
    vec2 g = fwidth(${tex}) * ${size}; float a = texture2D(alphaMap, ${tex}, -.9).g, hard = clamp((a - .42) / max(fwidth(a), 1e-3) + .5, 0., 1.);
    diffuseColor.a = mix(hard, min(1., a * uGain), smoothstep(.8, 2.6, max(g.x, g.y))); if (diffuseColor.a < .05) discard; }`;
// Fine dissected tissue is alpha-blended but stays in the opaque list and writes depth (geometry is stored back to front),
// which gives soft, noise-free filigree without sorting problems against the water surface.
const CAP = 'outgoingLight = min(outgoingLight, vec3(5.));'; // caustic focus on a wet edge must not turn into a bloom firefly
const FILIGREE = { side: THREE.DoubleSide, metalness: 0, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

export function createMaterials(ctx, maps) {
  const uMsaa = { value: ctx.quality.msaa }, base = { side: THREE.DoubleSide, alphaToCoverage: true, metalness: 0 };

  // ---- leaves, petioles, stems, runners (merged) ----
  const leaf = applyUnderwater(new THREE.MeshStandardMaterial({ ...base, color: 0xffffff, roughness: .5, normalMap: maps.blade.nrm, normalScale: new THREE.Vector2(1, 1) }), {
    key: 'plLeaf', fragFinal: CAP, uniforms: { tMask: { value: maps.blade.mask }, uPal: { value: PAL }, uMsaa },
    vertexPars: `${INNER} ${SWAY} varying vec4 vLf; varying vec2 vLuv; varying float vAge;`,
    vertexNormal: TILT,
    vertexDeform: /* glsl */`transformed = clamp(transformed + plSway(position), INNER_MIN, INNER_MAX); vLf = vec4(aLeaf.y, aLeaf.z, aLeaf.w, uv.x > 2. ? 1. : 0.); vAge = aLeaf.x; vLuv = uv;
      #ifdef USE_NORMALMAP
      { float col = aLeaf.w > 2.5 ? 3. : floor(aLeaf.z * 2.999), fl = fract(aLeaf.z * 7.3) > .5 ? -1. : 1.; vNormalMapUv = vec2((col + .5 + .47 * (uv.x > 2. ? 0. : uv.x * fl)) * .25, uv.y); }
      #endif`,
    fragPars: /* glsl */`uniform sampler2D tMask; uniform vec3 uPal[24]; uniform float uMsaa; varying vec4 vLf; varying vec2 vLuv; varying float vAge;
      ${GLSL_NOISE} vec3 plT; float plThin, plOcc, plRough; ${TRANS}`,
    fragColor: /* glsl */`{
      int k = int(vLf.z + .5) * 4; float age = vAge, sd = vLf.y; plOcc = vLf.x; vec3 yo = uPal[k], ma = uPal[k + 1], ol = uPal[k + 2], un = uPal[k + 3];
      if (vLf.w > .5) { // round tissue
        float f = aqNoise(vec2(vLuv.y * 40. + sd * 90., sd * 7.)); vec3 c = mix(mix(yo, un, .5), un, smoothstep(0., .4, age)) * vec3(1.42, 1.22, .92); c = mix(c, ol * .8, smoothstep(.6, 1., age) * .8);
        c = mix(c * vec3(1.12, 1.1, .95), c, smoothstep(0., .35, vLuv.y)); diffuseColor.rgb = c * (.82 + .3 * f); plT = c * c * 2.2 + c * .3; plThin = .30; plRough = .5;
      } else {
        vec4 m = texture2D(tMask, vNormalMapUv); float ho = texture2D(normalMap, vNormalMapUv).a; bool grass = vLf.z > 2.5;
        float yf = m.b + (sd - .5) * .18, yel = smoothstep(1.08 - age * .85, 1.32 - age * .85, yf + age * .22), nec = grass ? smoothstep(.75, 1., age) * smoothstep(.5, 1., vLuv.y) : smoothstep(1.62 - age * .95, 1.72 - age * .95, yf + .28);
        vec3 c = mix(yo, ma, smoothstep(.02, .30, age + (m.g - .5) * .12)); c *= .74 + .52 * m.g; c = mix(c, c * vec3(1.16, .98, .78), (sd * .9 + .1) * .5);
        c = mix(c, ol * (.8 + .4 * m.g), yel * (1. - m.r * .55)); // veins stay green longest
        c = mix(c, mix(c, un, .6) * 1.3, m.r * (grass ? .25 : .7));
        if (!gl_FrontFacing) c = mix(c, un * (.8 + .3 * m.g), .38 * (1. - yel));
        float bio = smoothstep(.45, 1., age) * .30 * smoothstep(.45, .7, m.g); c = mix(c, vec3(.13, .10, .055), bio); // settled film
        plThin = mix(.52, .16, m.r) * (.78 + .44 * (1. - m.g)); plT = (c * vec3(1.15, 1.13, .64) + c * c * vec3(1.6, 1.5, .6)) * (1. - yel * .5);
        c = mix(c, vec3(.085, .042, .018) * (.6 + .9 * m.g), nec); plThin *= 1. - nec * .6; plT = mix(plT, vec3(.20, .085, .025), nec);
        float al = smoothstep(1.02 - age * .75, 1.42 - age * .75, m.a) * (grass ? .2 : .75); c = mix(c, vec3(.018, .024, .010), al); plThin *= 1. - al * .85;
        float th = 1.14 - age * .84, e = max(fwidth(ho), 1e-3); if (!grass) { float rim = smoothstep(th - .16, th - .02, ho); c = mix(c, vec3(.07, .036, .016), rim * .85); plThin *= 1. - rim * .5;
          float a = clamp((th - ho) / e + .5, 0., 1.); if (uMsaa < 1.5) a = step(.5, a); if (a < .02) discard; diffuseColor.a = a; }
        diffuseColor.rgb = c; plRough = .40 + .22 * bio * 3. + .16 * m.g + nec * .25;
      } }`,
    fragRough: `roughnessFactor = plRough;`,
    fragNormal: `if (vLf.w > .5) normal = nonPerturbedNormal;`,
    fragLight: /* glsl */`{ reflectedLight.directSpecular *= .55; reflectedLight.indirectSpecular *= .42 * plOcc; reflectedLight.indirectDiffuse *= plOcc; reflectedLight.directDiffuse *= mix(.55, 1., plOcc);
      plTransmit(reflectedLight.directDiffuse, uwSunLit * mix(.6, 1., plOcc), uwSunDirV, geometryViewDir, normal, plT, plThin, SKY(plOcc)); }`,
  });

  // ---- dissected fans (Cabomba, Utricularia): instanced cupped discs with coverage maps ----
  const fan = applyUnderwater(new THREE.MeshStandardMaterial({ ...FILIGREE, color: 0xffffff, roughness: .55, alphaMap: maps.fan }), {
    key: 'plFan', fragFinal: CAP, uniforms: { uGain: { value: 1.5 } },
    vertexPars: /* glsl */`${INNER} attribute vec4 aNode, aFan, aTint; varying vec4 vTint; varying vec2 vFan; // aNode: stem point, sway weight   aFan: phase, atlas cell, occlusion, seed
      vec3 fanOff(){ vec3 o = uwSway(aNode.xyz, aFan.x) * aNode.w; o.y -= dot(o.xz, o.xz) * .1; mat3 m = mat3(instanceMatrix); return (o * m) / dot(m[0], m[0]); }`,
    vertexDeform: /* glsl */`{ float r2 = dot(uv - .5, uv - .5) * 4.; transformed += fanOff(); transformed.z += (sin(uDrift.x * 1.3 + aFan.w * 40. + position.x * 2.) * .10 + sin(uDrift.x * .8 + aFan.x + aFan.w * 9.) * .07) * r2;
      mat3 fm = mat3(instanceMatrix); vec3 fw = fm * transformed + instanceMatrix[3].xyz; transformed += ((clamp(fw, INNER_MIN, INNER_MAX) - fw) * fm) / dot(fm[0], fm[0]); // pressed against the pane, never through it
      vTint = aTint; vFan = vec2(aFan.z, r2);
      #ifdef USE_ALPHAMAP
        vAlphaMapUv = (vec2(mod(aFan.y, 2.), 1. - floor(aFan.y * .5)) + (uv - .5) * ${(2 * FAN.r).toFixed(3)} + vec2(${FAN.ox}, ${FAN.oy})) * .5;
      #endif
      }`,
    vertexNormal: `{ vec3 u = vec3(0., 1., 0.) * mat3(instanceMatrix); objectNormal = normalize(objectNormal + normalize(u) * .55 + vec3(0., .5, 0.) * (uv.y - .3)); }`,
    fragPars: `uniform float uGain; varying vec4 vTint; varying vec2 vFan; float plOcc; ${TRANS}`,
    fragColor: `plOcc = vFan.x * mix(.45, 1., smoothstep(.0, .75, vFan.y)); diffuseColor.rgb = vTint.rgb * mix(.8, 1.15, smoothstep(.2, 1., vFan.y));`,
    fragRough: cover('vAlphaMapUv', maps.fan.image.width.toFixed(1)),
    fragLight: /* glsl */`{ reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .25 * plOcc; reflectedLight.indirectDiffuse *= plOcc; reflectedLight.directDiffuse *= mix(.45, 1., plOcc);
      vec3 c = diffuseColor.rgb; plTransmit(reflectedLight.directDiffuse, uwSunLit * mix(.45, 1., plOcc), uwSunDirV, geometryViewDir, normal, c * vec3(1.26, 1.24, .60) + c * c * vec3(1.5, 1.5, .5), .55, SKY(plOcc)); }`,
  });

  // ---- things riding the surface ----
  const waves = { ...ctx.waveUniforms };
  const DRIFT = /* glsl */`${WAVE_GLSL}
    vec3 flMove(vec3 p, vec2 c, float ph){ float a = sin(uTime * .061 + ph * 2.3) * .10, s = sin(a), k = cos(a); vec2 d = p.xz - c; p.xz = c + vec2(d.x * k - d.y * s, d.x * s + d.y * k) + vec2(sin(uTime * .083 + ph), cos(uTime * .067 + ph * 1.7)) * .10; return p; }`;
  const floater = applyUnderwater(new THREE.MeshStandardMaterial({ ...base, color: 0xffffff, roughness: .4, normalMap: maps.float.nrm }), {
    key: 'plFloat', fragFinal: CAP, uniforms: { ...waves, tMask: { value: maps.float.mask } },
    vertexPars: `attribute vec4 aSway, aLeaf; varying vec4 vLf; varying vec2 vLuv; varying float vTop; ${DRIFT}`, // aSway: raft centre xz, phase, 1 = underside
    vertexDeform: /* glsl */`{ vec3 q = flMove(position, aSway.xy, aSway.z), w = aqWave(q.xz, uTime); q.y += w.x; transformed = q; vLf = aLeaf; vLuv = uv; vTop = 1. - aSway.w;
      #ifdef USE_NORMALMAP
        vNormalMapUv = (vec2(aSway.w, aLeaf.w) + .5 + .47 * clamp(uv, -1., 1.)) * .5;
      #endif
      }`,
    fragPars: `uniform sampler2D tMask; varying vec4 vLf; varying vec2 vLuv; varying float vTop; vec3 plT; float plThin, plRough; ${TRANS}`,
    fragColor: /* glsl */`{ float age = vLf.x, sd = vLf.z; vec3 c; vec4 m = texture2D(tMask, vNormalMapUv); float old = smoothstep(1.34 - age, 1.62 - age, m.a + .10);
      if (vLuv.x > 2.) { c = vLf.w > .5 ? vec3(.17, .16, .055) : vec3(.23, .28, .11); plT = c; plThin = .35; plRough = .45; }
      else if (vLf.w < .5) { // Limnobium
        if (vTop > .5) { c = mix(vec3(.23, .30, .095), vec3(.090, .160, .046), smoothstep(0., .45, age)); c *= .8 + .4 * m.g; c = mix(c, c * 1.5 + .02, m.r * .5); c = mix(c, vec3(.17, .035, .02), m.b * .35); c = mix(c, vec3(.30, .23, .06), old); plRough = .30; plThin = .30; }
        else { c = mix(vec3(.20, .30, .095), vec3(.44, .50, .27), m.g); c = mix(c, c * vec3(.62, .72, .5), m.r * .8); c = mix(c, vec3(.33, .23, .07), old * .8); c = mix(c, vec3(.25, .09, .05), (1. - m.g) * m.b * .30); plRough = .42; plThin = mix(.42, .26, m.g) * (1. - m.r * .55); }
        plT = c * vec3(1.35, 1.35, .55);
      } else { // Salvinia
        if (vTop > .5) { c = mix(vec3(.28, .36, .13), vec3(.120, .190, .062), smoothstep(0., .5, age)) * (.75 + .5 * m.g); c = mix(c, vec3(.40, .43, .28), m.b * .38); c *= 1. - m.r * .25; plRough = .8; }
        else { c = mix(vec3(.22, .23, .085), vec3(.17, .12, .05), .35 + .5 * m.b); c *= 1. - m.r * .4; plRough = .8; }
        c = mix(c, vec3(.20, .11, .04), old * .9); plThin = .24 * (1. - m.r * .6) * (1. - old * .5); plT = c * vec3(1.35, 1.2, .55) + vec3(.03, .035, .008);
      }
      diffuseColor.rgb = c * (.9 + .25 * sd); }`,
    fragRough: `roughnessFactor = plRough;`,
    fragNormal: `if (vLuv.x > 2.) normal = nonPerturbedNormal;`,
    fragLight: `{ float dry = smoothstep(uWaterY - .02, uWaterY + .05, vUwPos.y); reflectedLight.directSpecular *= mix(.4, 1., dry); reflectedLight.indirectSpecular *= mix(.35, 1., dry) * vLf.y; reflectedLight.indirectDiffuse *= vLf.y;
      plTransmit(reflectedLight.directDiffuse, uwSunLit, uwSunDirV, geometryViewDir, normal, plT, plThin, SKY(vLf.y)); }`,
  });

  // ---- hanging roots: view-facing ribbons with painted lateral hairs ----
  const root = applyUnderwater(new THREE.MeshStandardMaterial({ ...FILIGREE, color: 0xffffff, roughness: .7, alphaMap: maps.root }), {
    key: 'plRoot', fragFinal: CAP, uniforms: { ...waves, uGain: { value: 1.3 } },
    vertexPars: /* glsl */`attribute vec4 aSway, aLeaf; varying vec4 vLf; varying vec2 vLuv; ${DRIFT} // aSway: raft centre xz, phase, sway weight; normal = curve tangent; aLeaf: half width, atlas column, age, seed
      vec3 rtPos(){ vec3 q = flMove(position, aSway.xy, aSway.z); q.y += aqWave(q.xz, uTime - aSway.w * .7).x * (1. - .5 * uv.y); return q + uwSway(q, aSway.z + aLeaf.w * 1.2 - aSway.w * 1.6) * vec3(1., 0., 1.) * aSway.w; }
      vec3 rtView(vec3 q){ return normalize(cameraPosition - q); }`,
    vertexNormal: `objectNormal = normalize(rtView(position) * .55 + vec3(0., .8, 0.) + cross(normal, rtView(position)) * uv.x * .5);`,
    vertexDeform: /* glsl */`{ vec3 q = rtPos(); vec3 s = cross(normal, rtView(q)); q += s / max(length(s), .15) * uv.x * aLeaf.x; transformed = q; vLf = aLeaf; vLuv = uv;
      #ifdef USE_ALPHAMAP
        vAlphaMapUv = vec2((aLeaf.y + .5 + .47 * uv.x) * .25, uv.y);
      #endif
      }`,
    fragPars: `uniform float uGain; varying vec4 vLf; varying vec2 vLuv; ${TRANS}`,
    fragColor: /* glsl */`{ float core = smoothstep(.16, .03, abs(vLuv.x)); vec3 pale = mix(vec3(.42, .39, .27), vec3(.27, .175, .085), vLf.z), dk = mix(vec3(.25, .20, .11), vec3(.10, .052, .022), vLf.z);
      if (vLf.y > 2.5) { pale = mix(vec3(.27, .16, .07), vec3(.13, .068, .030), vLf.z); dk = pale * .6; }
      diffuseColor.rgb = mix(mix(dk, pale, .55), pale, core) * mix(1.05, .85, vLuv.y) * (.8 + .4 * vLf.w); }`,
    fragRough: cover('vAlphaMapUv', `vec2(${maps.root.image.width.toFixed(1)}, ${maps.root.image.height.toFixed(1)})`),
    fragLight: `{ reflectedLight.directSpecular *= .3; reflectedLight.indirectSpecular *= .3; vec3 c = diffuseColor.rgb; plTransmit(reflectedLight.directDiffuse, uwSunLit, uwSunDirV, geometryViewDir, normal, c, .45, SKY(1.)); }`,
  });

  // ---- pearling: oxygen beads, displaced with the leaf that holds them ----
  const pearl = applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .2, metalness: 0, transparent: true, depthWrite: false }), {
    key: 'plPearl', fragFinal: CAP, vertexPars: `${SWAY}`, vertexDeform: `transformed += plSway(vec3(position.x, position.y, position.z));`,
    fragColor: `diffuseColor.rgb = vec3(0.);`,
    fragLight: /* glsl */`{ float nv = saturate(dot(normal, geometryViewDir)), rim = pow(1. - nv, 2.2); vec3 sky = getIBLRadiance(geometryViewDir, normal, .05) * uwDown(vUwPos); reflectedLight.indirectSpecular += sky * (rim * .9 + .04) + uwSunLit * (rim * saturate(dot(-normal, uwSunDirV) + .25) * .35 + pow(saturate(dot(normal, normalize(uwSunDirV + geometryViewDir))), 260.) * 1.2); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(2.5)); reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.)); diffuseColor.a = clamp(.08 + rim * .8 + pow(saturate(dot(normal, normalize(uwSunDirV + geometryViewDir))), 160.), 0., 1.); }`,
  });

  const depth = { leaf: makeDepthMaterial(leaf), fan: makeDepthMaterial(fan, { alphaMap: maps.fan, alphaTest: .22 }), floater: makeDepthMaterial(floater), root: makeDepthMaterial(root, { alphaMap: maps.root, alphaTest: .3 }) };
  return { leaf, fan, floater, root, pearl, depth, uMsaa };
}
