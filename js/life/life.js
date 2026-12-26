// Small events that make the tank feel inhabited: food, clouds of disturbed sand, stray bubbles, and a tapped pane.
import * as THREE from 'three';
import { TANK } from '../config.js';
import { applyUnderwater, makeDepthMaterial, U } from '../core/optics.js';
import { GLSL_NOISE, clamp } from '../core/util.js';
import { createNav } from './nav.js';
import { createFood, WAFERS } from './food.js';
import { EV } from '../fish/behaviour.js';

const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
export async function create(ctx) {
  const R = ctx.rng('life'), nav = ctx.fish?.nav || createNav({ sdf: ctx.sdf, sandHeight: ctx.sandHeight, softObstacles: ctx.softObstacles, litterHeight: ctx.litterHeight, litterDensity: ctx.litterDensity, rng: R, vec: new THREE.Vector3() }), group = new THREE.Group(); group.name = 'life'; ctx.scene.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const waterY = (x, z) => { const h = ctx.water?.heightAt?.(x, z); return !Number.isFinite(h) ? TANK.waterY : Math.abs(h) < 1 ? TANK.waterY + h : h; }, splash = (x, z, r, s) => ctx.water?.drop?.(x, z, r, s * .05);

  // ---- food --------------------------------------------------------------------------------------------------------------
  const food = createFood({ nav, rng: ctx.rng('food'), drop: splash }), fv = food.view; ctx.fish?.setFood(fv); food.onLand((x, y, z) => { for (let k = 0; k < 3; k++) puff(x + R.range(-.08, .08), y, z + R.range(-.08, .08), .5); });
  const flakeGeo = new THREE.CircleGeometry(1, 9), fp = flakeGeo.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), a = Math.atan2(y, x), r = Math.hypot(x, y) * (.72 + .28 * Math.sin(a * 2 + 1) * Math.sin(a * 5)); fp.setXYZ(i, Math.cos(a) * r, .16 * x * x - .1 * y * x + (r < .1 ? .06 : 0), Math.sin(a) * r * .8); } flakeGeo.computeVertexNormals();
  const flakeMat = applyUnderwater(new THREE.MeshStandardMaterial({ roughness: .75, side: THREE.DoubleSide }), { key: 'flake', translucency: .5 }), flakes = new THREE.InstancedMesh(flakeGeo, flakeMat, fv.max); flakes.customDepthMaterial = makeDepthMaterial(flakeMat);
  const wg = new THREE.LatheGeometry([[0, .3], [.7, .3], [.92, .22], [1, 0], [.92, -.22], [.7, -.3], [0, -.3]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 20), wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) { const k = 1 + .05 * Math.sin(i * 12.9) * Math.cos(i * 4.1); wp.setXYZ(i, wp.getX(i) * k, wp.getY(i), wp.getZ(i) * k); } wg.computeVertexNormals();
  const wafers = new THREE.InstancedMesh(wg, applyUnderwater(new THREE.MeshStandardMaterial({ color: 0x5a4a2c, roughness: .95 }), { key: 'wafer', fragPars: GLSL_NOISE, fragColor: 'diffuseColor.rgb *= .6 + .8 * aqNoise3(vUwPos * 160.);' }), WAFERS);
  const FLAKE = [0x8a4630, 0x6f3b26, 0x6c7238, 0x94703c, 0x51341f, 0x84553a]; for (const m of [flakes, wafers]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; group.add(m); }
  for (let k = 0; k < fv.max; k++) flakes.setColorAt(k, C.set(FLAKE[k % 6]).multiplyScalar(R.range(.7, 1.15)));

  // ---- sand: a soft cloud plus a few grains that fall straight back ----------------------------------------------------------
  const PN = 72, GN = 420, puffs = Array.from({ length: PN }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, a: 0 })), aPuff = new THREE.InstancedBufferAttribute(new Float32Array(PN * 4), 4), pg = new THREE.PlaneGeometry(2, 2); pg.setAttribute('aPuff', aPuff); let pc = 0;
  const cloud = new THREE.InstancedMesh(pg, applyUnderwater(new THREE.MeshStandardMaterial({ color: 0x84704a, roughness: 1, transparent: true, depthWrite: false }), {
    key: 'puff', vertexPars: 'attribute vec4 aPuff; varying vec4 vPuff; varying vec2 vQ;',
    vertexDeform: 'vPuff = aPuff; vQ = position.xy; transformed = (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y * .72) * aPuff.x;',
    fragPars: `${GLSL_NOISE}\nvarying vec4 vPuff; varying vec2 vQ;`,
    fragColor: 'float r2 = dot(vQ, vQ); if (r2 > 1.) discard; float n = aqFbm(vQ * 2.1 + vPuff.z * 57. + vPuff.w * .35); diffuseColor.a = vPuff.y * (1. - smoothstep(.05, 1., r2 + (n - .5) * 1.1)) * smoothstep(.12, .8, n);',
    fragNormal: 'normal = normalize(vec3(vQ, sqrt(max(0., 1. - r2)) + .25));' }), PN);
  const grains = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), applyUnderwater(new THREE.MeshStandardMaterial({ roughness: .6 }), { key: 'grain' }), GN), gr = Array.from({ length: GN }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, t: 0 })); let gc = 0;
  for (let k = 0; k < GN; k++) grains.setColorAt(k, C.set(R.pick([0xe9dfc8, 0xd6c39c, 0xb98f58, 0x9d9684])));
  for (const m of [cloud, grains]) { m.receiveShadow = true; m.frustumCulled = false; m.count = 0; group.add(m); } cloud.renderOrder = 3;
  function puff(x, y, z, k) {
    const p = puffs[pc = (pc + 1) % PN]; p.t = 0; p.life = R.range(1.6, 3.2) * (.7 + .5 * k); p.x = x; p.y = y + .02; p.z = z; p.vx = R.range(-.12, .12); p.vz = R.range(-.12, .12); p.vy = R.range(.12, .26) * k; p.s = R.range(.05, .09) * (.6 + .6 * k); p.a = R.range(.6, .95) * (.5 + .5 * k); p.id = R();
    for (let i = 0, n = 2 + 7 * k; i < n; i++) { const g = gr[gc = (gc + 1) % GN], a = R() * 6.283, v = R.range(.05, .4); g.on = true; g.t = 0; g.x = x + Math.cos(a) * .02; g.y = y + .015; g.z = z + Math.sin(a) * .02; g.vx = Math.cos(a) * v; g.vz = Math.sin(a) * v; g.vy = R.range(.35, 1.2) * (.5 + .5 * k); g.r = R.range(.0024, .006); }
  }

  // ---- bubbles -----------------------------------------------------------------------------------------------------------
  const BN = 48, bub = Array.from({ length: BN }, () => ({ on: false, wait: 0, x: 0, y: 0, z: 0, r: 0, t: 0, a: 0 })); let bc = 0;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), applyUnderwater(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .06, transparent: true, depthWrite: false }), { key: 'bubble', fragFinal: 'float ndv = abs(dot(normal, normalize(vViewPosition))); diffuseColor.a = mix(1., .1, smoothstep(.25, .85, ndv)); outgoingLight *= 1.25;' }), BN); bubbles.frustumCulled = false; bubbles.count = 0; bubbles.renderOrder = 4; group.add(bubbles);
  function bubble(x, y, z, r, wait = 0) { const b = bub[bc = (bc + 1) % BN]; Object.assign(b, { on: true, wait, x, y, z, r, t: 0, a: R() * 6.283 }); }
  let nextPlant = 4;

  // ---- glass taps -------------------------------------------------------------------------------------------------------
  let habit = 0; const at = new THREE.Vector3();
  ctx.life = {
    /** drop food on the water: feed(x, z, 'flakes' | 'wafers') or feed(point, kind). Returns the number of pieces; 0 means the fish still have plenty */
    feed(x, z, kind, amount) { if (typeof x === 'object') { kind = z; z = x.z; x = x.x; } const n = food.drop(x, z, /^wafer/.test(kind) ? 'wafer' : 'flakes', amount); if (n) ctx.fish?.splash(x, z); return n; },
    /** a knuckle on the glass. The first tap clears the corner; keep tapping and the fish stop caring for a minute or so */
    tap(p) { const s = 1.05 / (1 + habit * .7); habit = Math.min(6, habit + 1); ctx.fish?.startle(at.copy(p), s, 5.5); return s; },
    puff, bubble, food, get habituation() { return habit; },
  };
  function update(dt) {
    if (!(dt > 0)) return;
    habit = Math.max(0, habit - dt / 25); food.update(dt); const e = ctx.fish?.events;
    if (e) for (let k = 0; k < e.n; k++) {
      const x = e.x[k], y = e.y[k], z = e.z[k], s = e.s[k];
      if (e.type[k] === EV.PUFF) puff(x, y, z, s); else if (e.type[k] === EV.RING) splash(x, z, .25, 1); else if (e.type[k] === EV.GULP) { splash(x, z, .22, 1); for (let i = 0, n = R.int(1, 4); i < n; i++) bubble(x + R.range(-.1, .1), y - R.range(.35, .9), z + R.range(-.1, .1), R.range(.01, .024), R.range(.15, .8)); } else if (e.type[k] === EV.BITE && y > TANK.waterY - .25) splash(x, z, .14, .4);
    }
    for (const p of puffs) if (p.t < p.life) { p.t += dt; const d = Math.exp(-dt * 1.7); p.vx = p.vx * d + .05 * (1 - d); p.vz *= d; p.vy = p.vy * d - .02 * (1 - d); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (const g of gr) if (g.on) { g.t += dt; const vt = -.35 - g.r * 60, d = 1 - Math.exp(-dt * 3.6); g.vx -= g.vx * d; g.vz -= g.vz * d; g.vy += (vt - g.vy) * d; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.t > .1 && g.y < ctx.sandHeight(g.x, g.z)) g.on = false; }
    if ((nextPlant -= dt) < 0) { nextPlant = R.range(5, 16) / Math.max(.15, ctx.daylight.day); const s = ctx.softObstacles?.length ? R.pick(ctx.softObstacles) : null; if (s && ctx.daylight.day > .3) for (let i = 0, n = R.int(1, 5), x = s.pos.x + R.range(-.4, .4) * s.r, z = s.pos.z + R.range(-.4, .4) * s.r, y = s.pos.y + Math.max(.2, (s.h || 1) * R.range(.3, .9)); i < n; i++) if (y < TANK.waterY - .5) bubble(x, y, z, R.range(.005, .012), i * R.range(.25, .6)); }
    for (const b of bub) if (b.on) { if (b.wait > 0) { b.wait -= dt; continue; } b.t += dt; const v = 1.1 + 34 * b.r; b.y += v * Math.min(1, b.t * 4) * dt; const w = b.r * 14, f = 9 + b.a; b.x += Math.cos(b.t * f + b.a) * w * dt * 1.6 + .04 * dt; b.z += Math.sin(b.t * f + b.a) * w * dt * 1.6; if (b.y > TANK.waterY - b.r) { b.on = false; splash(b.x, b.z, .1, .25); } }
  }
  function preRender() {
    let n = 0, w = 0; if (fv.count) { for (let k = 0; k < fv.max; k++) { if (!fv.alive[k]) { flakes.setMatrixAt(k, NONE); continue; } n = k + 1; const r = fv.r[k] * food.left(k), y = fv.y[k] > TANK.waterY - .01 && fv.alive[k] === 1 ? waterY(fv.x[k], fv.z[k]) - .002 : fv.y[k]; M.compose(V.set(fv.x[k], y, fv.z[k]), Q.setFromEuler(E.set(food.rx[k], food.ry[k], food.rx[k] * .4)), S.setScalar(r)); if (fv.kind[k]) { if (w < WAFERS) wafers.setMatrixAt(w++, M); flakes.setMatrixAt(k, NONE); } else flakes.setMatrixAt(k, M); } }
    flakes.count = n; wafers.count = w; if (n) { flakes.instanceMatrix.needsUpdate = true; if (w) wafers.instanceMatrix.needsUpdate = true; }
    let c = 0; for (const p of puffs) if (p.t < p.life) { const u = p.t / p.life; cloud.setMatrixAt(c, M.makeTranslation(p.x, p.y, p.z)); aPuff.setXYZW(c++, p.s + .2 * Math.sqrt(p.t) * (.5 + p.s * 4), p.a * Math.min(1, p.t * 9) * (1 - u) ** 1.6, p.id, p.t); } cloud.count = c; if (c) cloud.instanceMatrix.needsUpdate = aPuff.needsUpdate = true;
    let g = 0; for (const a of gr) if (a.on) grains.setMatrixAt(g++, M.compose(V.set(a.x, a.y, a.z), Q.setFromEuler(E.set(a.t * 9, a.r * 900, 0)), S.setScalar(a.r))); grains.count = g; if (g) grains.instanceMatrix.needsUpdate = true;
    let b = 0; for (const a of bub) if (a.on && a.wait <= 0) bubbles.setMatrixAt(b++, M.compose(V.set(a.x, a.y, a.z), Q.identity(), S.set(a.r * 1.12, a.r * .88, a.r * 1.12))); bubbles.count = b; if (b) bubbles.instanceMatrix.needsUpdate = true;
    for (const m of group.children) m.visible = m.count > 0;
  }
  return { update, preRender };
}
