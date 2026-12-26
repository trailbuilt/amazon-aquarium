// Planar reflection. Renders only the part of the screen the mirror can show (cropped projection), with an oblique near plane
// at the mirror so nothing beyond it leaks in. No shadow or caustic work is repeated and mirrors never see each other.
import * as THREE from 'three';

const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _f = new THREE.Vector3(), _v4 = new THREE.Vector4(), _q = new THREE.Vector4(), _plane = new THREE.Plane(), _crop = new THREE.Matrix4(), _vp = new THREE.Matrix4();
export class Mirror {
  constructor(normal, point, scale) {
    this.n = normal; this.point = point; this.scale = scale; this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.samples = -1;
    this.uniforms = { tMir: { value: null }, tMirD: { value: null }, uMirVP: { value: new THREE.Matrix4() }, uMirIVP: { value: new THREE.Matrix4() }, uMirClamp: { value: new THREE.Vector2(1, 1) }, uMirOn: { value: 0 } };
  }
  distance(cam) { return _p.setFromMatrixPosition(cam.matrixWorld).sub(this.point).dot(this.n); }
  resize(w, h, samples) {
    w = Math.max(2, Math.ceil(w)); h = Math.max(2, Math.ceil(h)); if (this.rt && this.rt.width === w && this.rt.height === h && this.samples === samples) return;
    this.dispose(); this.samples = samples; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  }
  dispose() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.uniforms.uMirOn.value = 0; }
  bind(on) { const u = this.uniforms; on = on && this.ready; u.tMir.value = on ? this.rt.texture : null; u.tMirD.value = on ? this.rt.depthTexture : null; u.uMirOn.value = on ? 1 : 0; }
  /** corners: Vector3[] around everything the mirror may show. Returns false when it is off screen. */
  render(renderer, scene, src, corners, w, h, samples) {
    const { cam, n, uniforms: u } = this; this.resize(w * this.scale, h * this.scale, samples);
    const d = this.distance(src); _p.setFromMatrixPosition(src.matrixWorld);
    _f.set(0, 0, -1).transformDirection(src.matrixWorld); _t.copy(_p).add(_f); _t.addScaledVector(n, -2 * (_t.sub(this.point).dot(n))).add(this.point);
    cam.position.copy(_p).addScaledVector(n, -2 * d); cam.up.set(0, 1, 0).transformDirection(src.matrixWorld).reflect(n); cam.lookAt(_t); cam.updateMatrixWorld();
    const P = cam.projectionMatrix.copy(src.projectionMatrix); _vp.multiplyMatrices(P, cam.matrixWorldInverse);
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (const c of corners) { _v4.set(c.x, c.y, c.z, 1).applyMatrix4(_vp); if (_v4.w < .2) { x0 = y0 = -1; x1 = y1 = 1; break; } const x = _v4.x / _v4.w, y = _v4.y / _v4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.max(-1.12, x0 - .01); x1 = Math.min(1.12, x1 + .01); y0 = Math.max(-1.12, y0 - .01); y1 = Math.min(1.12, y1 + .01); if (x1 - x0 < .02 || y1 - y0 < .01) return false;
    const vw = Math.min(this.rt.width, Math.ceil(this.rt.width * (x1 - x0) / 2) + 1), vh = Math.min(this.rt.height, Math.ceil(this.rt.height * (y1 - y0) / 2 * 1.25) + 1); this.rt.viewport.set(0, 0, vw, vh);
    const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0); P.premultiply(_crop.set(sx, 0, 0, -(x1 + x0) / (x1 - x0), 0, sy, 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1));
    // oblique near plane (Lengyel)
    _plane.setFromNormalAndCoplanarPoint(n, this.point).applyMatrix4(cam.matrixWorldInverse); const e = P.elements, c = _v4.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    _q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(_q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - .0004; e[14] = c.w; cam.projectionMatrixInverse.copy(P).invert();
    const fx = vw / this.rt.width, fy = vh / this.rt.height; u.uMirClamp.value.set(fx, fy);
    u.uMirVP.value.set(.5 * fx, 0, 0, .5 * fx, 0, .5 * fy, 0, .5 * fy, 0, 0, .5, .5, 0, 0, 0, 1).multiply(P).multiply(cam.matrixWorldInverse); u.uMirIVP.value.copy(u.uMirVP.value).invert();
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, cam); this.ready = true; return true;
  }
}
/** wtMirror(P, R, w): radiance arriving at P from direction R; w = 0 where the reflection target has no data. */
export const MIRROR_GLSL = /* glsl */`
uniform sampler2D tMir; uniform highp sampler2D tMirD; uniform mat4 uMirVP, uMirIVP; uniform vec2 uMirClamp; uniform float uMirOn;
vec2 mirUv(vec3 p, out float ok){ vec4 c = uMirVP * vec4(p, 1.); vec2 uv = c.xy / max(c.w, 1e-3); vec2 q = uv / uMirClamp; vec2 e = min(q, 1. - q); ok = smoothstep(-.002, .03, min(e.x, e.y)) * step(1e-3, c.w); return clamp(uv, vec2(.001), uMirClamp - .001); }
float mirDist(vec3 P, vec2 uv){ vec4 h = uMirIVP * vec4(uv, textureLod(tMirD, uv, 0.).r, 1.); return clamp(distance(h.xyz / h.w, P), .15, 26.); }
vec3 wtMirror(vec3 P, vec3 R, vec3 flatR, out float w, out float len){
  float ok; vec2 uv = mirUv(P + flatR * .5, ok); len = mirDist(P, uv);
  if (dot(R - flatR, R - flatR) > 1e-7) { // rippled mirror: walk to where the bent ray lands, starting from the tank walls so silhouettes do not tear
    vec3 m = max((vec3(uTankMin.x, 1.1, uTankMin.z) - P) / (R + 1e-5), (uTankMax - P) / (R + 1e-5)); len = min(m.x, min(m.y, m.z));
    for (int i = 0; i < 3; i++) { uv = mirUv(P + R * len, ok); len = mix(len, mirDist(P, uv), .8); } uv = mirUv(P + R * len, ok); }
  w = ok * uMirOn; return max(textureLod(tMir, uv, 0.).rgb, vec3(0.)); // max() also drops an invalid pixel (NaN)
}
`;
