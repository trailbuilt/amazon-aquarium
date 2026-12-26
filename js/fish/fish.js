// The community: spawns every species, runs behaviour, feeds the renderers, and offers ctx.fish to the UI and to life.js.
import * as THREE from 'three';
import { applyUnderwater, makeDepthMaterial, U } from '../core/optics.js';
import { nextFrame } from '../core/util.js';
import { QUALITY } from '../config.js';
import { SPECIES } from './species.js';
import { floatField } from '../scape/plants/floaters.js';
import { createNav } from '../life/nav.js';
import { createBehaviour, BODY } from './behaviour.js';

const COLOR = { cardinal: 0xb03028, rummynose: 0xa8a080, hatchetfish: 0x9a8a60, pencilfish: 0x7a5a38, corydoras: 0xc8a888, angelfish: 0xb8b8a8, discus: 0x8a7048, apistogramma: 0xb89038, ancistrus: 0x2a2826, festivum: 0xa09a60 };
// stand-in for a species whose model cannot be built: a swimming spindle with the right proportions
function createProxy(ctx, sp, cap) {
  const [w, h] = BODY[sp.id], g = new THREE.SphereGeometry(1, 28, 14), p = g.attributes.position; g.rotateZ(Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (x + 1) / 2, k = x < -.55 ? 1 + (-x - .55) * 1.4 : 1; p.setXYZ(i, x * .62 - .06, p.getY(i) * h * (.35 + .65 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .6)) * k, p.getZ(i) * w * (.15 + .85 * Math.min(1, t * 1.5))); } g.computeVertexNormals();
  const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('aSwim', a);
  const m = applyUnderwater(new THREE.MeshStandardMaterial({ color: COLOR[sp.id], roughness: .45 }), { key: 'fishProxy', vertexPars: 'attribute vec4 aSwim;', vertexDeform: 'float q = .45 - transformed.x; transformed.z += aSwim.y * .09 * q * q * sin(aSwim.x - q * 5.5) + aSwim.z * .32 * q * q * sign(q + .35);' });
  const mesh = new THREE.InstancedMesh(g, m, cap), M = new THREE.Matrix4(), S = new THREE.Vector3(); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.customDepthMaterial = makeDepthMaterial(m);
  return { object3d: mesh, proxy: true, update(list) { mesh.count = list.length; list.forEach((f, i) => { M.compose(f.pos, f.quat, S.setScalar(sp.length * f.size)); mesh.setMatrixAt(i, M); a.setXYZW(i, f.phase, f.amp, f.bend, f.pale); }); mesh.instanceMatrix.needsUpdate = a.needsUpdate = true; } };
}

const CAP = Math.max(...Object.values(QUALITY).map(q => q.fish));
export async function create(ctx) {
  const count = q => Object.fromEntries(SPECIES.map(s => [s.id, Math.max(2, Math.round(s.count * q))]));
  ctx.daylight.apply(); const flow = { x: 1, z: 0, k: 1 }; ctx.on('flow', k => { flow.k = k; });
  const nav = createNav({ sdf: ctx.sdf, sandHeight: ctx.sandHeight, softObstacles: ctx.softObstacles, litterHeight: ctx.litterHeight, litterDensity: ctx.litterDensity, rng: ctx.rng('nav'), vec: new THREE.Vector3() }); await nextFrame();
  const sim = createBehaviour({ caps: count(CAP), counts: count(ctx.quality.fish), rng: ctx.rng('behaviour'), nav, perches: ctx.perches, caves: ctx.caves, roof: floatField, day: () => ctx.daylight.day, flow });
  for (const f of sim.fish) { f.pos = new THREE.Vector3(); f.quat = new THREE.Quaternion(); }
  for (let k = 0; k < 200; k++) sim.update(1 / 25); // let the shoals find their shape before the first frame
  sim.setCounts(count(ctx.quality.fish)); await nextFrame();

  let kit = null, why = null; try { kit = await import('./render.js'); } catch (e) { why = e; }
  const crew = [], proxies = {};
  for (const sp of SPECIES) {
    const cap = count(CAP)[sp.id]; let r = null; if (kit) try { r = await kit.createFishRenderer(ctx, sp, cap); } catch (e) { why = e; }
    if (!r) { proxies[sp.id] = String(why?.message || why).slice(0, 200); r = createProxy(ctx, sp, cap); } if (r.object3d && !r.object3d.parent) ctx.scene.add(r.object3d);
    if ((sp.mode === 'bottom' || sp.mode === 'graze') && r.assets?.bodyGeo) { const g = r.assets.bodyGeo; g.boundingBox || g.computeBoundingBox(); const b = -g.boundingBox.min.y; if (b > .04 && b < .4) sim.setBelly(sp.id, b); }
    crew.push({ sp, r, list: [] }); ctx.progress?.(.5 + .5 * crew.length / SPECIES.length); await nextFrame();
  }
  const all = [], bySpecies = {};
  function roster() { all.length = 0; for (const c of crew) { const [a, b] = sim.slice(c.sp.id); c.list.length = 0; for (let i = a; i < b; i++) { c.list.push(sim.fish[i]); all.push(sim.fish[i]); } bySpecies[c.sp.id] = c.list; } }
  roster();

  const d = new THREE.Vector3(), fwd = new THREE.Vector3(), P = sim.raw;
  ctx.fish = {
    all, bySpecies, sim, nav, proxies,
    /** nearest fish to a ray; small fish get a more generous target */
    pick(ray) { const o = ray.ray?.origin || ray.origin, v = ray.ray?.direction || ray.direction; let best = null, bs = 1e9; for (const f of all) { d.copy(f.pos).sub(o); const t = d.dot(v); if (t < .2) continue; const off = Math.sqrt(Math.max(0, d.lengthSq() - t * t)), r = f.sp.length * f.size * .5 + t * .008; if (off < r && t + off / r * 2 < bs) { bs = t + off / r * 2; best = f; } } return best; },
    /** what a follow camera needs: smoothed-by-nature position, heading and speed (dm/s), a sensible viewing distance */
    info(f) { const i = f.id; return { pos: f.pos, forward: fwd.set(P.fx[i], P.fy[i], P.fz[i]), speed: P.v[i], hunger: P.hunger[i], length: P.L[i], distance: 1.2 + P.L[i] * 3.2 }; },
    /** scare the fish near a point; strength 0..1 */
    startle(pos, strength = 1, radius = 6) { sim.startle(pos, strength, radius); },
    /** food landed at x, z: hungry fish within earshot come and look */
    splash(x, z, strength = 1) { sim.splash(x, z, strength); },
    setFood(view) { sim.food = view; }, get events() { return sim.ev; }, ms: 0,
  };
  return {
    update(dt) { const t = performance.now(); sim.update(dt); ctx.fish.ms += (performance.now() - t - ctx.fish.ms) * .03; },
    preRender() { for (const c of crew) c.r.update(c.list, U.uTime.value); },
    setQuality(q) { sim.setCounts(count(q.fish)); roster(); },
  };
}
