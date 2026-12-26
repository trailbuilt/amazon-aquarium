// Aquatic plants: sword rosettes, chain-sword lawn, Cabomba stands, bladderwort strands and floating plants with hanging roots.
import * as THREE from 'three';
import { TANK } from '../config.js';
import { nextFrame, clamp } from '../core/util.js';
import { Geo, makeEnv } from './plants/geo.js';
import { bladeMaps, floatMaps, fanMap, rootMap } from './plants/textures.js';
import { createMaterials } from './plants/materials.js';
import { rosette, lawn } from './plants/rosettes.js';
import { Fans, cabomba, bladderwort } from './plants/stems.js';
import { limnobium, salvinia, root, floatField } from './plants/floaters.js';
import { layout } from './plants/layout.js';

export async function create(ctx) {
  const hi = ctx.quality.plants >= .75, rnd = ctx.rng('plant-maps');
  const maps = { blade: bladeMaps(ctx.renderer, hi ? 2048 : 1024), float: floatMaps(ctx.renderer, hi ? 1024 : 512), fan: fanMap(hi ? 2048 : 1024, rnd), root: rootMap(hi ? 1024 : 512, hi ? 2048 : 1024, rnd) };
  await nextFrame();
  const mats = createMaterials(ctx, maps), group = new THREE.Group(); group.name = 'plants'; ctx.scene.add(group);
  ctx.softObstacles ||= []; let mine = [], built = 0, wanted = 0, busy = false;

  // edges use MSAA coverage where the target has it (main view) and hard/dithered cut-out where it has not (reflections)
  const coverage = r => { mats.uMsaa.value = r.getRenderTarget()?.samples || 0; };

  async function build(amount) {
    const env = makeEnv(ctx), r = ctx.rng('plants'), L = layout(ctx, env, ctx.rng('planting')), leaves = new Geo(1 << 18), fans = new Fans(), pearls = [], next = [];
    for (const p of L.rosettes) { rosette(leaves, pearls, env, r, { ...p, leaves: Math.round(p.leaves * clamp(amount, .7, 1.15)) }); next.push({ pos: new THREE.Vector3(p.x, env.sand(p.x, p.z), p.z), r: p.size * .42, h: p.size * .8 }); }
    await nextFrame();
    for (const p of L.lawns) lawn(leaves, env, r, { ...p, tufts: Math.round(p.tufts * amount) });
    await nextFrame();
    for (const s of L.stands) {
      const n = Math.round(s.stems * amount), ph = r() * 6.28; let k = 0;
      for (let i = 0; i < n * 3 && k < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / (n * 1.25)), x = clamp(s.x + Math.cos(a) * q * s.rx + r.range(-.12, .12), -11.3, 11.3), z = clamp(s.z + Math.sin(a) * q * s.rz + r.range(-.12, .12), -3.95, 3.95); if (env.clear(x, z, .6) < .25) continue; k++; cabomba(leaves, fans, env, r, { x, z, len: s.len * (r() < .3 ? r.range(.42, .75) : r.range(.75, 1.12)), depth: .66 + .42 * Math.min(1, q), phase: ph }); }
      next.push({ pos: new THREE.Vector3(s.x, env.sand(s.x, s.z), s.z), r: Math.max(s.rx, s.rz) * .8, h: 7.2 });
    }
    for (const s of L.strands) bladderwort(leaves, fans, env, r, s);
    await nextFrame();
    const fl = new Geo(1 << 17), roots = new Geo(1 << 15), hang = [], fr = ctx.rng('floaters'); floating(fl, hang, env, fr, amount); for (const h of hang.sort((a, b) => a.z - b.z)) root(roots, fr, h);
    const add = (geo, mat, depth, shadow = true) => { const m = new THREE.Mesh(geo.build(), mat); m.castShadow = shadow; m.receiveShadow = true; m.customDepthMaterial = depth; m.frustumCulled = false; m.onBeforeRender = coverage; group.add(m); return m; };
    const old = [...group.children], fan = fans.build(mats.fan, mats.depth.fan); fan.onBeforeRender = coverage; group.add(fan); add(leaves, mats.leaf, mats.depth.leaf); add(fl, mats.floater, mats.depth.floater); add(roots, mats.root, mats.depth.root).renderOrder = 2;
    if (pearls.length) add(beads(pearls), mats.pearl, null, false);
    for (const o of old) { group.remove(o); o.geometry.dispose(); o.dispose?.(); }
    for (const o of mine) ctx.softObstacles.splice(ctx.softObstacles.indexOf(o), 1); ctx.softObstacles.push(...next); mine = next; built = amount;
  }

  function floating(g, roots, env, r, amount) {
    const X = TANK.maxX - .12, Z = TANK.maxZ - .12, taken = [], v = new THREE.Vector3();
    const dry = (x, z) => ctx.sdf(v.set(x, TANK.waterY, z)), free = (x, z, R) => Math.abs(x) < X - R && Math.abs(z) < Z - R && dry(x, z) > R * .6 && !taken.some(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 < (t[2] + R) ** 2 * .72);
    let k = 0; const want = Math.round(74 * amount);
    for (let i = 0; i < 2600 && k < want; i++) { const x = r.range(-X, X), z = r.range(-Z, Z), f = floatField(x, z); if (r() > f * f * 1.3) continue; const R = r.range(.15, .27) * (.75 + .35 * f), foot = R * 2.1; if (!free(x, z, foot)) continue; taken.push([x, z, foot]); limnobium(g, roots, r, { x, z, R, cx: x, cz: z, ph: Math.floor(x * .3) * 1.3 + r.range(-.2, .2), leaves: r.int(5, 9) }); k++; }
    k = 0; const wantS = Math.round(105 * amount), ok = (x, z) => free(x, z, .10);
    for (let i = 0; i < 2600 && k < wantS; i++) { const x = r.range(-X, X), z = r.range(-Z, Z), f = floatField(x + 1.3, z - .6); if (r() > f * f * 1.1 || !ok(x, z)) continue; salvinia(g, roots, r, { x, z, cx: x, cz: z, ph: Math.floor(x * .3) * 1.3 + r.range(-.2, .2), nodes: r.int(4, 10), open: ok }); taken.push([x, z, .16]); k++; }
  }
  function beads(list) {
    const g = new Geo(list.length * 60), nu = 7, nv = 4; // aSway / aLeaf are those of the leaf, so beads move with it
    for (const [x, y, z, R, w, ph, lag, seed] of list) { const b = g.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28318, t = j / nv * Math.PI, nx = Math.sin(t) * Math.cos(a), ny = Math.cos(t), nz = -Math.sin(t) * Math.sin(a); g.vert(x + nx * R, y + ny * R, z + nz * R, nx, ny, nz, 0, 0, w, ph, 0, lag, .3, 1, seed, 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i; g.tri(q, q + nu + 1, q + 1); g.tri(q + 1, q + nu + 1, q + nu + 2); } }
    return g;
  }
  await build(ctx.quality.plants);
  return { group, materials: mats, async setQuality(q) { wanted = q.plants; if (busy) return; busy = true; try { while (built !== wanted) await build(wanted); } finally { busy = false; } } };
}
