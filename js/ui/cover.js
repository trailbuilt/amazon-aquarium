// How well a fish can be seen from a given side: wood and sand block the view, foliage thins it out. The foliage is a coarse
// grid of leaf area, summed from the plant meshes when it is first needed and again after the plants were rebuilt. That is an
// estimate for choosing an angle; look() then checks in the depth buffer what the picture really shows.
import * as THREE from 'three';
import { TANK } from '../config.js';

const C = .4, X0 = TANK.minX, Z0 = TANK.minZ, NX = Math.ceil(TANK.W / C), NY = Math.ceil(TANK.H / C), NZ = Math.ceil(TANK.D / C);
export function createCover(ctx) {
  const grid = new Float32Array(NX * NY * NZ); let first = null;
  const cell = (x, y, z) => { const i = Math.floor((x - X0) / C), j = Math.floor(y / C), k = Math.floor((z - Z0) / C); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : (k * NY + j) * NX + i; };
  function refresh() {
    const kids = ctx.scene.getObjectByName('plants')?.children; if (!kids?.length || kids[0] === first) return; first = kids[0]; grid.fill(0);
    const add = (x, y, z, area) => { const o = cell(x, y, z); if (o >= 0) grid[o] += area * .5 / C ** 3; }; // a leaf at a random angle hides half its area
    for (const m of kids) {
      if (m.isInstancedMesh) { // feathery discs of radius 1, standing on their rim
        const a = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const o = i * 16, r2 = a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2; add(a[o + 12] + a[o + 4], a[o + 13] + a[o + 5], a[o + 14] + a[o + 6], r2 * 1.3); } continue; }
      const p = m.geometry.attributes.position, ix = m.geometry.index?.array, v = p?.data?.array; if (!ix || !v) continue; const s = p.data.stride, f = p.offset, SKIP = 9; // every third triangle is enough
      for (let i = 0; i + 2 < ix.length; i += SKIP) {
        const a = ix[i] * s + f, b = ix[i + 1] * s + f, c = ix[i + 2] * s + f, ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
        add((v[a] + v[b] + v[c]) / 3, (v[a + 1] + v[b + 1] + v[c + 1]) / 3, (v[a + 2] + v[b + 2] + v[c + 2]) / 3, .5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) * SKIP / 3);
      }
    }
  }
  const N = 9, pts = Array.from({ length: N }, () => new THREE.Vector3()), bytes = new Uint8Array(N * 4), along = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.WebGLRenderTarget(N, 1, { depthBuffer: false });
  const probe = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDepth: { value: null }, uP: { value: pts }, uV: { value: ctx.camera.matrixWorldInverse }, uQ: { value: ctx.camera.projectionMatrix }, uR: { value: .1 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform highp sampler2D tDepth; uniform vec3 uP[${N}]; uniform mat4 uV, uQ; uniform float uR; void main(){ vec4 v = uV * vec4(uP[int(gl_FragCoord.x)], 1.), c = uQ * v; vec3 n = c.xyz / c.w * .5 + .5; float z = uQ[3][2] / (textureLod(tDepth, n.xy, 0.).r * 2. - 1. + uQ[2][2]);
      gl_FragColor = vec4(all(lessThan(abs(n.xy - .5), vec2(.5))) && z > -v.z - uR ? 1. : 0.); }` })), eye = new THREE.Camera(); probe.frustumCulled = false;
  const at = { x: 0, y: 0, z: 0 }; let waiting = false;
  return {
    refresh,
    /** counts how many of nine points on the fish are on screen with nothing in front, without waiting for the graphics card */
    look(renderer, f, report) {
      if (waiting || !ctx.mainRT?.depthTexture) return; const L = f ? (f.sp?.length || .5) * (f.size || 1) : 1, tall = L * (f?.sp?.length > .9 ? .2 : .07); probe.material.uniforms.uR.value = L * .3; probe.material.uniforms.tDepth.value = ctx.mainRT.depthTexture;
      if (f) { along.set(1, 0, 0).applyQuaternion(f.quat); up.set(0, 1, 0).applyQuaternion(f.quat); pts.forEach((p, i) => p.copy(f.pos).addScaledVector(along, L * (i % 3 - 1) * .32).addScaledVector(up, tall * (Math.floor(i / 3) - 1))); }
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(probe, eye); renderer.setRenderTarget(old); if (!report) return;
      waiting = true; renderer.readRenderTargetPixelsAsync(rt, 0, 0, N, 1, bytes).then(() => { let n = 0; for (let i = 0; i < N; i++) n += bytes[i * 4] > 127; report(n / N); }, () => {}).finally(() => { waiting = false; });
    },
    /** share of light 0..1 that gets from p out of the tank along the unit vector d */
    clear(p, d) {
      let t = 0; for (let s = .2; s < 14; s += .2) {
        at.x = p.x + d.x * s; at.y = p.y + d.y * s; at.z = p.z + d.z * s; if (at.z > TANK.maxZ - .1 || Math.abs(at.x) > TANK.maxX - .1 || at.y > TANK.waterY) break;
        if (s > .45 && ctx.sdf(at) < .02) return 0; const o = cell(at.x, at.y, at.z); if (o >= 0) t += grid[o] * .2; if (t > 4) return 0;
      } return Math.exp(-t);
    },
  };
}
