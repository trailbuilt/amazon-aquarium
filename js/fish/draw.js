// Drawing into textures: shared by the painter (paint.js) and the loader of finished skins (skins.js).
import * as THREE from 'three';

const quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad); const quadCam = new THREE.Camera();
export const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const mkRT = (w, h, { srgb, half, mip = true, layers = 0 } = {}) => { const o = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mip }, t = layers ? new THREE.WebGLArrayRenderTarget(w, h, layers, o) : new THREE.WebGLRenderTarget(w, h, o); t.texture.anisotropy = 8; return t; };
export const v4 = (...a) => ({ value: new THREE.Vector4(...a) }), v2 = (...a) => ({ value: new THREE.Vector2(...a) });
const col0 = new THREE.Color();
export function draw(renderer, mat, rt, { layer = 0, clear = true, vp } = {}) { const o = renderer.getRenderTarget(), ac = renderer.autoClear, ca = renderer.getClearAlpha(); renderer.getClearColor(col0); quad.material = mat; renderer.autoClear = false; renderer.setRenderTarget(rt, layer);
  if (clear) { renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.setClearColor(col0, ca); } if (vp) { rt.viewport.set(...vp); rt.scissor.set(...vp); rt.scissorTest = true; renderer.setRenderTarget(rt, layer); } renderer.render(quadScene, quadCam); if (vp) { rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false; } renderer.setRenderTarget(o); renderer.autoClear = ac; }
/** Starts linking programs for full-screen passes in the background; resolves when they are ready. */
export function link(renderer, mats, target) { const s = new THREE.Scene(); for (const m of mats) { const q = new THREE.Mesh(quad.geometry, m); q.frustumCulled = false; s.add(q); } const o = renderer.getRenderTarget(); renderer.setRenderTarget(target); const done = renderer.compileAsync(s, quadCam); renderer.setRenderTarget(o); return done; }
