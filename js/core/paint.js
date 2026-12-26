// Maps painted by a shader. On Direct3D such a program takes up to a second to link, and drawing with it straight away would stop
// the page for that long. So paint() only asks for the program and hands out the texture while it is still empty; the painting
// happens in the background as programs get ready, in the order of the calls (a painter may read what an earlier one made).
// One output per program: Direct3D links for the first output only and compiles everything again, blocking, for a target with more.
import * as THREE from 'three';

const quad = new THREE.PlaneGeometry(2, 2), eye = new THREE.Camera(), VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
let last = Promise.resolve(), asked = 0, done = 0;

/** Returns the texture that `frag` (reads vUv) will fill. target: options of the render target; mipmaps and smooth filtering unless told otherwise. */
export function paint(renderer, w, h, frag, { uniforms = {}, target = {}, after } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, ...target });
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false }), scene = new THREE.Scene(), mesh = new THREE.Mesh(quad, mat); mesh.frustumCulled = false; scene.add(mesh);
  const on = f => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); try { return f(); } finally { renderer.setRenderTarget(old); } }, linked = on(() => renderer.compileAsync(scene, eye)); asked++;
  last = Promise.all([last, linked]).then(() => { try { on(() => renderer.render(scene, eye)); after?.(); } catch (e) { console.error('[paint]', e); } mat.dispose(); done++; return new Promise(r => setTimeout(r, 0)); }); // one per task, so that the page can breathe
  return rt.texture;
}
/** Resolves when everything asked for so far is painted; report(0..1) meanwhile. */
export async function painted(report) { const t = setInterval(() => report?.(asked ? done / asked : 1), 50); try { await last; } finally { clearInterval(t); } }

/** Turns `from` (a small scene) into scene.environment without holding up the page while the filters link. Until then a blank of
 *  the same shape stands in, so that the materials asked for meanwhile get the programs they will keep. painted() waits for it too. */
export function environmentLater(renderer, scene, from, sigma) {
  const SIZE = 256, gen = new THREE.PMREMGenerator(renderer), blank = new THREE.WebGLRenderTarget(SIZE * 3, SIZE * 4, { type: THREE.HalfFloatType, depthBuffer: false }), old = renderer.getRenderTarget(), eye = new THREE.PerspectiveCamera(90, 1, .1, 100);
  blank.texture.mapping = THREE.CubeUVReflectionMapping; scene.environment = blank.texture; const all = new THREE.Scene(), back = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  all.add(new THREE.Mesh(new THREE.BoxGeometry(), back), ...from.children.map(m => new THREE.Mesh(m.geometry, m.material)));
  if (gen._setSize && gen._allocateTargets) { gen._setSize(SIZE); gen._allocateTargets().dispose(); for (const m of [gen._blurMaterial, gen._ggxMaterial]) if (m && gen._lodMeshes?.[0]) all.add(new THREE.Mesh(gen._lodMeshes[0].geometry, m)); } // private in three.js: without them this still works, only with a pause
  renderer.setRenderTarget(blank); const linked = renderer.compileAsync(all, eye); renderer.setRenderTarget(old);
  asked++; last = Promise.all([last, linked]).then(() => {
    const say = renderer.debug.checkShaderErrors; renderer.debug.checkShaderErrors = false; // Direct3D remarks on rounding in the library's own filter
    try { scene.environment = gen.fromScene(from, sigma, .1, 100, { size: SIZE }).texture; } finally { renderer.debug.checkShaderErrors = say; } gen.dispose(); back.dispose(); blank.dispose(); done++;
  });
}
