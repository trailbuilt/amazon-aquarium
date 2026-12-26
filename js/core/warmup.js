// Shader warm-up. rehearse() runs a frame in which every draw call is noted instead of drawn, then asks for the programs those
// draws need: shadow, mirror, caustics and post passes included. Drivers link them side by side in the background, so the
// first real frame finds them ready instead of linking dozens one after another.
import * as THREE from 'three';

const plain = new THREE.Scene(); // stands in for full-screen passes, which are drawn without scene or lights
export function createWarmup(renderer, scene, camera) {
  const touched = new WeakSet(), pause = () => new Promise(r => setTimeout(r, 12));
  return {
    rehearse(frame) {
      const draw = renderer.renderBufferDirect, target = renderer.getRenderTarget(), groups = new Map(), seen = new Set();
      renderer.renderBufferDirect = (cam, from, geometry, material, object) => {
        const root = !from ? scene : from.children.length ? from : plain, rt = renderer.getRenderTarget(), id = [root.uuid, rt ? 1 : 0, material.uuid, object.isInstancedMesh ? 1 : 0].join(); if (seen.has(id)) return; seen.add(id);
        const key = root.uuid + !rt; if (!groups.has(key)) groups.set(key, { root, rt, list: [] }); groups.get(key).list.push(Object.create(object, { material: { value: material } }));
      };
      try { frame(); } finally { renderer.renderBufferDirect = draw; }
      for (const { root, rt, list } of groups.values()) { renderer.setRenderTarget(rt); renderer.compile({ traverseVisible() {}, traverse: f => list.forEach(f) }, camera, root); }
      renderer.setRenderTarget(target);
    },
    /** Asks for the programs of everything in the scene, hidden things included. */
    rest(rt) { const target = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.compile(scene, camera); renderer.setRenderTarget(target); },
    /** Waits for every program without blocking the page; report(0..1) as they arrive. Gives up waiting after `limit` ms. */
    async settle(report, limit = 20000) {
      const end = performance.now() + limit;
      for (;;) {
        const all = renderer.info.programs; let ready = 0, t = performance.now();
        for (const p of all) { if (!p.isReady()) continue; if (!touched.has(p)) { p.getUniforms(); touched.add(p); if (performance.now() - t > 24) { report?.(ready / all.length); await pause(); t = performance.now(); } } ready++; }
        report?.(ready / all.length); if (ready === all.length || performance.now() > end) return; await pause();
      }
    },
  };
}
