// Shared underwater light transport. Every material below the waterline goes through applyUnderwater(),
// so absorption, caustics, shadows and scattering agree across sand, wood, plants and fish.
import * as THREE from 'three';
import { TANK } from '../config.js';

export const U = {
  uTime: { value: 0 },
  uWaterY: { value: TANK.waterY },
  uTankMin: { value: new THREE.Vector3(TANK.minX, 0, TANK.minZ) },
  uTankMax: { value: new THREE.Vector3(TANK.maxX, TANK.waterY, TANK.maxZ) },
  uSigma: { value: new THREE.Vector3(.006, .012, .03) },        // absorption per dm (r,g,b); set by daylight/tannin
  uScatterCol: { value: new THREE.Color(.05, .045, .025) },      // in-scattered radiance of an infinitely deep view
  uScatterK: { value: 0.03 },                                    // scattering density per dm
  uSunDir: { value: new THREE.Vector3(.12, -1, -.3).normalize() }, // direction light TRAVELS in water
  uSunTint: { value: new THREE.Color(1, 1, 1) },
  uCaustic: { value: null },                                     // rgb: irradiance ratio (1 = mean) at shallow/mid/deep focal planes
  uCausticXf: { value: new THREE.Vector4(1 / (TANK.W * 1.2), 1 / (TANK.D * 1.4), .5, .5) }, // surface xz -> uv
  uCausticAmt: { value: 1 },
  uFlow: { value: new THREE.Vector4(1, 0, .35, 1) },             // xz current direction*strength, turbulence, strength of the filter return (0 still .. 2 strong)
  uDrift: { value: new THREE.Vector2(0, 0) },                    // running clock of the moving water (faster in strong flow) and the distance it has carried things
  uAmbient: { value: new THREE.Color(1, 1, 1) },                  // tint of the fill light (set by daylight)
};

export const OPTICS_GLSL = /* glsl */`
#ifndef AQ_OPTICS
#define AQ_OPTICS
uniform float uTime, uWaterY, uScatterK, uCausticAmt;
uniform vec3 uAmbient, uTankMin, uTankMax, uSigma, uScatterCol, uSunDir, uSunTint;
uniform vec4 uCausticXf, uFlow; uniform vec2 uDrift;
uniform sampler2D uCaustic;
// length of the camera->point segment that lies inside the water body
float uwPath(vec3 cam, vec3 p){
  vec3 d = p - cam; vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-6);
  vec3 a = (uTankMin - cam) * inv, b = (uTankMax - cam) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), min(hi.z, 1.));
  return length(d) * max(0., t1 - t0);
}
// where the light ray that reaches p crossed the surface
vec2 uwSurfaceXZ(vec3 p){ return p.xz - uSunDir.xz * ((p.y - uWaterY) / uSunDir.y); }
float uwCausticMix(vec3 c, float depth){
  float k = clamp(depth / 9., 0., 1.);
  float v = k < .45 ? mix(c.r, c.g, smoothstep(.0, .45, k)) : mix(c.g, c.b, smoothstep(.45, 1., k));
  return mix(1., v, smoothstep(0., .9, depth));
}
float uwCausticAt(vec3 p){
  float depth = max(0., uWaterY - p.y);
  return mix(1., uwCausticMix(textureLod(uCaustic, uwSurfaceXZ(p) * uCausticXf.xy + uCausticXf.zw, 0.).rgb, depth), uCausticAmt);
}
vec3 uwCausticRGB(vec3 p){
  float depth = max(0., uWaterY - p.y);
  vec2 uv = uwSurfaceXZ(p) * uCausticXf.xy + uCausticXf.zw; vec2 o = vec2(.0011, .0019) * depth * .012;
  vec3 c = vec3(uwCausticMix(texture(uCaustic, uv - o).rgb, depth), uwCausticMix(texture(uCaustic, uv).rgb, depth), uwCausticMix(texture(uCaustic, uv + o).rgb, depth));
  return mix(vec3(1.), c, uCausticAmt);
}
vec3 uwDown(vec3 p){ return exp(-uSigma * max(0., uWaterY - p.y) / abs(uSunDir.y)); }   // loss on the way down
vec3 uwSun(vec3 p){ return uwDown(p) * uwCausticRGB(p) * uSunTint; }                     // multiplies the key light
// slow orbital sway used by plants, roots and hanging things (world space offset for weight 1)
vec3 uwSway(vec3 wp, float phase){
  float t = uDrift.x;
  float a = sin(t * .55 + wp.x * .35 + wp.z * .22 + phase) + .5 * sin(t * 1.13 + wp.x * .8 - wp.z * .5 + phase * 1.7);
  float b = cos(t * .47 + wp.z * .4 - wp.x * .18 + phase * 1.3) + .45 * sin(t * .97 + wp.y * .6 + phase);
  return vec3(uFlow.x * .35 + a * uFlow.z, 0., uFlow.y * .35 + b * uFlow.z * .8);
}
#endif
`;

const DIR_ANCHOR = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
function patchedLights() {
  const src = THREE.ShaderChunk.lights_fragment_begin, i = src.indexOf(DIR_ANCHOR);
  if (i < 0) throw new Error('three.js light chunk changed: directional anchor missing');
  const j = src.indexOf('RE_Direct( directLight', i);
  return src.slice(0, j) + `
		#if ( UNROLLED_LOOP_INDEX == 0 )
			directLight.color *= uwSun( vUwPos );
			uwSunLit = directLight.color; uwSunDirV = directLight.direction;
		#endif
		` + src.slice(j);
}

/**
 * Patch a MeshStandardMaterial / MeshPhysicalMaterial for use under water. Returns the material.
 * opts: {
 *   key: string (REQUIRED, unique per distinct shader code),
 *   uniforms: {},                 extra uniforms
 *   vertexPars, vertexDeform,     GLSL; vertexDeform runs after begin_vertex and edits `transformed` (object space,
 *                                 before instanceMatrix). Normals: vertexNormal edits `objectNormal` (after beginnormal_vertex).
 *   vertexNormal,
 *   fragPars, fragColor,          fragColor runs after color_fragment and may edit diffuseColor
 *   fragRough, fragNormal,        after roughnessmap / metalnessmap; after normal_fragment_maps (edits view-space `normal`)
 *   fragEmissive,                 edits totalEmissiveRadiance
 *   fragLight,                    after lights; may use uwSunLit, uwSunDirV, reflectedLight
 *   fragFinal,                    edits outgoingLight before water absorption
 *   translucency: 0..1            light passing through thin leaves and fins
 *   translucencyColor: THREE.Color multiplied with the surface colour
 * }
 * In fragment code: vUwPos = world position; in vertex code: uwSway(worldPos, phase).
 */
export function applyUnderwater(mat, opts = {}) {
  if (!opts.key) throw new Error('applyUnderwater needs opts.key');
  const trans = opts.translucency || 0;
  mat.userData.uw = opts;
  const own = { uwTransAmt: { value: trans }, uwTransCol: { value: opts.translucencyColor || new THREE.Color(1, 1, 1) } };
  mat.userData.uwUniforms = own;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, own, opts.uniforms || {});
    sh.vertexShader = vertexPatch(sh.vertexShader, opts, true);
    let f = sh.fragmentShader;
    f = f.replace('#include <common>', `#include <common>\n${OPTICS_GLSL}\nvarying vec3 vUwPos; uniform float uwTransAmt; uniform vec3 uwTransCol;\nvec3 uwSunLit = vec3(0.), uwSunDirV = vec3(0.,1.,0.);\n${opts.fragPars || ''}`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${opts.fragColor || ''}`);
    f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${opts.fragRough || ''}`);
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opts.fragNormal || ''}`);
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${opts.fragEmissive || ''}`);
    f = f.replace('#include <lights_fragment_begin>', patchedLights());
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 amb = mix(vec3(1.), uwDown(vUwPos), .85) * uAmbient;
        reflectedLight.indirectDiffuse *= amb; reflectedLight.indirectSpecular *= amb; }
      ${trans > 0 ? `{ float bl = saturate(dot(-normal, uwSunDirV)) + .22;
        reflectedLight.directDiffuse += uwSunLit * diffuseColor.rgb * uwTransCol * (bl * uwTransAmt * RECIPROCAL_PI); }` : ''}
      ${opts.fragLight || ''}`);
    f = f.replace('#include <opaque_fragment>', `${opts.fragFinal || ''}
      { float pth = uwPath(cameraPosition, vUwPos);
        vec3 tr = exp(-(uSigma + uScatterK) * pth);
        float dl = exp(-dot(uSigma, vec3(.33)) * max(0., uWaterY - vUwPos.y));
        outgoingLight = outgoingLight * tr + uScatterCol * (.55 + .45 * dl) * (1. - tr); }
      #include <opaque_fragment>`);
    sh.fragmentShader = f;
    if (opts.onCompile) opts.onCompile(sh);
  };
  mat.customProgramCacheKey = () => 'uw:' + opts.key + (trans > 0 ? ':t' : '');
  return mat;
}
function vertexPatch(v, opts, lit) {
  v = v.replace('#include <common>', `#include <common>\n${OPTICS_GLSL}\n${lit ? 'varying vec3 vUwPos;' : ''}\n${opts.vertexPars || ''}`);
  if (opts.vertexNormal) v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${opts.vertexNormal}`);
  if (opts.vertexDeform) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>\n${opts.vertexDeform}`);
  if (lit) v = v.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 uwP = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        uwP = instanceMatrix * uwP;
      #endif
      vUwPos = (modelMatrix * uwP).xyz; }`);
  return v;
}
/** Depth material with the same vertex deformation, for mesh.customDepthMaterial (shadow casting). */
export function makeDepthMaterial(mat, extra = {}) {
  const opts = mat.userData.uw || {};
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, map: extra.map ?? null, alphaMap: extra.alphaMap ?? null, alphaTest: extra.alphaTest ?? 0, side: extra.side ?? THREE.DoubleSide });
  d.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, opts.uniforms || {}); sh.vertexShader = vertexPatch(sh.vertexShader, { ...opts, vertexNormal: undefined }, false); };
  d.customProgramCacheKey = () => 'uwd:' + opts.key;
  return d;
}
