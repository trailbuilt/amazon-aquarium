// Draws one species: an InstancedMesh for bodies and one for fins, sharing the same per-instance buffers.
import * as THREE from 'three';
import { assemble, kit } from './kit.js';
import { prepareSkins, unusable } from './skins.js';
import { nextFrame } from '../core/util.js';
import { SPECIES } from './species.js';

const LOD_PX = 150; // body length on screen, in device pixels, below which the light mesh is used

// Stand-in shape for a species whose model file is missing or broken.
const GENERIC = {
  rummynose: { d: .26, w: .12, c: ['#8f8a5e', '#c9c8b0', '#e4e4d6'] }, hatchetfish: { d: .44, w: .11, c: ['#7c6a44', '#cbb98f', '#d9cdb0'], low: .72 }, pencilfish: { d: .2, w: .12, c: ['#6e5230', '#b98f52', '#e6d9b4'] },
  corydoras: { d: .37, w: .25, c: ['#1d1614', '#dcc3a4', '#efdfca'], low: .3 }, angelfish: { d: .84, w: .15, c: ['#8e8960', '#c6c9be', '#d9d6cb'] }, discus: { d: .84, w: .16, c: ['#6d5a34', '#9a7a44', '#b08c50'] }, apistogramma: { d: .32, w: .15, c: ['#5c5a3c', '#a89a58', '#d9c46a'] },
  ancistrus: { d: .2, w: .3, c: ['#1c1b1d', '#232124', '#5a544e'], low: .3 }, festivum: { d: .55, w: .15, c: ['#5f5a30', '#a59c58', '#d9d2a8'] },
};
function generic(sp) {
  const g = GENERIC[sp.id] || { d: .3, w: .13, c: ['#6b6440', '#b8b08a', '#dcd8c4'] }, l = g.low ?? .52, T = g.d * (1 - l), B = -g.d * l, tall = g.d > .6 ? .4 : .16, col = '#d8cba0';
  const env = [.0, .04, .3, .62, .9, 1, .92, .68, .4, .26, .22], xs = [0, .02, .08, .18, .3, .42, .55, .7, .84, .93, 1];
  return {
    profile: xs.map((x, i) => [x, T * env[i] + .012 * (i === 10), B * env[i] - .012 * (i === 10)]), width: [[0, 0], [.08, g.w * .6], [.28, g.w], [.6, g.w * .7], [1, .03]], section: [[0, 2.2, 2, 2], [.35, 2.7, 1.8, 1.8], [1, 2.4, 1.9, 1.9]],
    eye: { at: [.11, T * .2], r: Math.min(.05, g.d * .16) }, operculum: { s: .25, y: 0, r: g.d * .3 }, nostril: [.045, T * .3], mouth: { corner: [.045, -.012] },
    fins: { dorsal: { base: [.42, .68], edge: [[.6, T + tall], [.72, T + tall * .7], [.8, T * .7]], rays: 12, col }, anal: { base: [.6, .84], edge: [[.74, B - tall * .8], [.8, B * .8 - tall * .4], [.9, B * .4 - .04]], rays: 14, col }, caudal: { baseCol: g.c[1], edge: [[1.26, .2], [1.14, .05], [1.12, 0], [1.14, -.05], [1.26, -.2]], rays: 19, col }, pectoral: { base: [[.27, B * .3], [.28, B * .3 - .03]], edge: [[.42, B * .3 - .02], [.4, B * .3 - .06]], rays: 10, col, op: .08 }, pelvic: { base: [[.43, B * .9], [.46, B * .92]], edge: [[.56, B - .07], [.55, B - .02]], rays: 7, col } },
    paint: `void paint(P p, inout Skin k){ k.col = mix(${kit.vec3(g.c[2])}, ${kit.vec3(g.c[1])}, smoothstep(.05, .45, p.yn)); k.col = mix(k.col, ${kit.vec3(g.c[0])}, smoothstep(.55, .95, p.yn)); scaleTone(k, p, .25); scaleRim(k, p, k.col * .45, .3, .5); irid(k, 540., .12, .5, smoothstep(.95, .4, p.yn)); }`,
  };
}

// A species' model, built once. Rejects when the file is missing or broken.
const models = new Map(), model = sp => { if (!models.has(sp.id)) models.set(sp.id, import(`./models/${sp.id}.js`).then(m => m.build(kit, sp))); return models.get(sp.id); };
const specsOf = (def, id) => def.variants ? [[id + '-m', def.variants.m], [id + '-f', def.variants.f]] : [[id, def]]; // name of the finished skin, spec
let warm = Promise.resolve();
/** Call as early as possible: gets the skins of all species ready while other modules load, or the paint programs where there is no finished skin. */
export function prewarm(renderer, species = SPECIES) {
  return warm = Promise.allSettled(species.map(model)).then(async a => { const all = a.flatMap((x, i) => x.status === 'fulfilled' ? specsOf(x.value, species[i].id) : []);
    for (const [n, spec] of all) unusable(n).then(bad => bad && import('./paint.js').then(m => m.prepare(renderer, spec))).catch(() => {});
    await prepareSkins(renderer, all.map(([n]) => n)); }).catch(() => {});
}

export async function createFishRenderer(ctx, sp, count) {
  await warm; let def; try { def = await model(sp); } catch (e) { if (!/fetch|import|404|Failed/i.test(String(e))) ctx.errors?.push(`fish model ${sp.id}: ${e.stack || e}`); def = generic(sp); return one(ctx, sp, def, count); }
  if (def.variants) { // separate meshes for the sexes
    const parts = {}, g = new THREE.Group(); for (const k of ['m', 'f']) { await nextFrame(); parts[k] = await one(ctx, sp, def.variants[k], count, sp.id + '-' + k); g.add(parts[k].object3d); }
    return { object3d: g, raycastRadius: sp.length * .5, assets: parts.m.assets, update(list, time) { parts.m.update(list.filter(a => a.sex !== 'f'), time); parts.f.update(list.filter(a => a.sex === 'f'), time); } };
  }
  return one(ctx, sp, def, count, sp.id);
}

async function one(ctx, sp, spec, count, name) {
  let A; try { A = await assemble(ctx, spec, name); } catch (e) { ctx.errors?.push(`fish kit ${sp.id}: ${e.stack || e}`); A = await assemble(ctx, generic(sp)); }
  const dyn = s => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * s), s); a.setUsage(THREE.DynamicDrawUsage); return a; }, group = new THREE.Group(); group.name = 'fish:' + sp.id;
  // one set of buffers and meshes per level of detail
  function level(bodyGeo, finGeo) {
    const a = dyn(4), b = dyn(4), c = dyn(4), mk = (geo, mat) => { geo.setAttribute('iA', a); geo.setAttribute('iB', b); geo.setAttribute('iC', c); const m = new THREE.InstancedMesh(geo, mat, count); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; group.add(m); return m; };
    const body = mk(bodyGeo, A.body), fins = A.hasFins ? mk(finGeo, A.fin) : null; body.instanceMatrix.setUsage(THREE.DynamicDrawUsage); body.castShadow = true; body.customDepthMaterial = A.bodyDepth;
    if (fins) { fins.instanceMatrix = body.instanceMatrix; fins.renderOrder = 2; if (A.finDepth) { fins.castShadow = true; fins.customDepthMaterial = A.finDepth; } }
    let n = 0;
    return { begin() { n = 0; }, add(o) { const i = n++, k = i * 4, z = sp.length * (o.size ?? 1); m.compose(o.pos, q.copy(o.quat), s.set(z, z, z)); m.toArray(body.instanceMatrix.array, i * 16);
      a.array[k] = o.phase % 6.283185307 || 0; a.array[k + 1] = o.amp ?? 0; a.array[k + 2] = o.bend ?? 0; a.array[k + 3] = o.flare ?? .5;
      b.array[k] = o.pect ?? 0; b.array[k + 1] = (o.pectPhase ?? 0) % 6.283185307; b.array[k + 2] = o.mouth ?? 0; b.array[k + 3] = o.pale ?? 0; c.array[k] = o.seed ?? .5; c.array[k + 1] = o.sex === 'f' ? 1 : 0; const g = lag.get(o); c.array[k + 2] = g.b; c.array[k + 3] = g.v; },
      end() { for (const x of [body, fins]) if (x) { x.count = n; x.visible = n > 0; } if (n) for (const x of [a, b, c, body.instanceMatrix]) x.needsUpdate = true; } };
  }
  // soft fins follow late: a low-passed copy of each fish's turn and speed (body lengths per second, 1 = brisk)
  const lag = new WeakMap(); let last = null;
  function trail(o, dt) { let g = lag.get(o); if (!g) lag.set(o, g = { x: o.pos.x, y: o.pos.y, z: o.pos.z, b: o.bend || 0, v: 0 }); if (!(dt > 0)) return; const d = Math.hypot(o.pos.x - g.x, o.pos.y - g.y, o.pos.z - g.z), k = 1 - Math.exp(-dt / .38); g.x = o.pos.x; g.y = o.pos.y; g.z = o.pos.z;
    g.b += ((o.bend || 0) - g.b) * k; g.v += (Math.min(1.2, d / dt / (sp.length * (o.size ?? 1)) * .8) - g.v) * k; }
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), order = [], near = level(A.bodyGeo, A.finGeo), far = level(A.lo.bodyGeo, A.lo.finGeo);
  function update(list, time = 0) {
    const dt = last === null ? 0 : time - last; last = time; for (const o of list) trail(o, dt);
    const gd = ctx.fishGuard?.value; if (gd) { gd.x = (ctx.post?.bloom?.threshold ?? 1.6) * .9; gd.y = ctx.quality?.msaa ? .04 : .5; }
    const n = Math.min(count, list.length), cam = ctx.camera, e = cam.position, px = cam.projectionMatrix.elements[5] * ctx.mainRT.height * .5 * sp.length; order.length = n;
    for (let i = 0; i < n; i++) { const o = order[i] || (order[i] = { f: null, d: 0 }); o.f = list[i]; o.d = o.f.pos.distanceToSquared(e); }
    order.sort((x, y) => y.d - x.d); // back to front, so overlapping see-through fins blend correctly
    near.begin(); far.begin(); for (const o of order) (px / Math.sqrt(o.d) < LOD_PX ? far : near).add(o.f); near.end(); far.end();
  }
  return { update, object3d: group, raycastRadius: sp.length * .5, assets: A };
}
