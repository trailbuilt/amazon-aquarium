// Camera rig: orbit from the room, a fish-eye-level dive inside the tank, and a follow mode.
// Outside, "dist" may ask for less than the glass allows; the shortfall becomes optical zoom (narrower field of view).
import * as THREE from 'three';
import { TANK } from '../config.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';
import { createCover } from './cover.js';

const FOV = 23, FLOOR = -7, GX = TANK.maxX + TANK.glass + .5, GZ = TANK.maxZ + TANK.glass + .55, IDLE = 25;
export const VIEWS = [
  { id: 'full', name: 'Full tank' },
  { id: 'roots', name: 'Root tangle', t: [-4.6, 4.7, .4], yaw: -.16, pitch: .02, w: 9.4, h: 7.2 },
  { id: 'sand', name: 'Sand bed', t: [3.2, 1.75, 2.0], yaw: .22, pitch: .13, w: 7.6, h: 4.6 },
  { id: 'surface', name: 'Surface', t: [2.2, 7.3, .8], yaw: -.22, pitch: -.03, w: 8.4, h: 4.4 },
  { id: 'dive', name: 'Dive', p: [5.2, 3.2, 3.5], yaw: .84, pitch: .06 },
];

export function createCamera(ctx, { onClick, onView } = {}) {
  const cam = ctx.camera, el = ctx.canvas, calm = matchMedia('(prefers-reduced-motion: reduce)');
  ctx.controls?.dispose?.();
  const g = { x: 0, y: 4.75, z: 0, yaw: 0, pitch: .015, dist: 40, fov: FOV }, m = { ...g }, c = { ...g }, KEYS = Object.keys(g);
  const dive = { p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, pitch: 0, cy: 0, cp: 0, cur: new THREE.Vector3() };
  let mode = 'room', view = 'full', touched = false, speed = 2.4, idle = 0, drift = 0, driftT = 0, driftOn = true, fish = null, fishZoom = 1, fadeT = 0, pending = null, sway = 0, shy = 0;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), fishPos = new THREE.Vector3();
  const aspect = () => cam.aspect || 1.6, portrait = () => aspect() < 1.25, tan = f => Math.tan(f * Math.PI / 360);
  // distance at which a w x h window, lying `front` in front of the target, fits the view
  const fit = (W, H, front = 0) => Math.max(W / 2 / (tan(FOV) * aspect()), H / 2 / tan(FOV)) + front;
  const fullDist = () => portrait() ? 13 / 2 / tan(FOV) + GZ - .5 : fit(25.6, 12.9, GZ - .5);
  const panLimit = () => { const half = tan(FOV) * Math.max(4, g.dist - 4.8) * aspect(); return portrait() ? Math.max(0, 12.6 - half) : 11; };

  // where the camera belongs for a view at the present window shape
  const framing = V => V.t ? { x: V.t[0], y: V.t[1], z: V.t[2], yaw: V.yaw * (portrait() ? .62 : 1), pitch: V.pitch, dist: portrait() ? V.h / 2 / tan(FOV) + 2.5 : fit(V.w, V.h, 1.5) } : { x: portrait() ? -3.6 : 0, y: portrait() ? 4.0 : 4.72, z: 0, yaw: 0, pitch: .012, dist: fullDist() };
  function applyView(id, instant) {
    const V = VIEWS.find(o => o.id === id) || VIEWS[0]; follow(null, true); touched = false; wake(); speed = 1.9; onView?.(V.id);
    if (V.id === 'dive') return fadeTo(() => { mode = 'dive'; view = 'dive'; dive.p.set(...V.p); settle(dive.p); dive.cur.copy(dive.p); dive.v.set(0, 0, 0); dive.yaw = dive.cy = V.yaw; dive.pitch = dive.cp = V.pitch; }, instant);
    const go = () => { mode = 'room'; view = V.id; Object.assign(g, framing(V)); };
    if (mode === 'dive' || calm.matches) fadeTo(() => { go(); snap(); }, instant); else { go(); if (instant) snap(); }
  }
  const snap = () => { for (const k of KEYS) m[k] = c[k] = g[k]; };
  function fadeTo(fn, instant) { if (instant || !ctx.post?.fade) fn(); else { pending = fn; fadeT = 1; } }
  function wake() { if (drift > 0) { offsets(); for (const k of KEYS) g[k] = clampTo(k, g[k] + off[k] * drift); drift = 0; for (const k of KEYS) m[k] = g[k]; } idle = 0; driftT = 0; }
  const clampTo = (k, x) => k === 'dist' ? Math.max(1.2, x) : x;

  // very slow wander once nobody has touched anything for a while
  const off = Object.fromEntries(KEYS.map(k => [k, 0]));
  function offsets() {
    const t = driftT, s = Math.sin, far = clamp(g.dist / fullDist());
    off.yaw = .13 * s(t * .061) * lerp(.6, 1, far); off.pitch = .028 * s(t * .047 + 1) - .0235; off.y = .25 * s(t * .053);
    off.dist = -g.dist * .07 * (.5 - .5 * Math.cos(t * .043)); off.x = portrait() ? clamp(g.x + panLimit() * s(t * .07), -panLimit(), panLimit()) - g.x : .7 * s(t * .037);
  }

  function follow(f, quiet) {
    if (f === fish) return; if (!f) { if (ctx.post?.dof) setDof(0); if (fish && !quiet) { g.fov = FOV; } fish = null; ctx.emit('follow', null); return; }
    fish = f; fishZoom = 1; touched = false; lookT = 0; hidden = 0; met = false; blocked = []; lookAgain = 1.4; lookYaw = clamp(g.yaw, -.5, .5); lookPitch = .04; fishPos.copy(f.pos); idle = 0; drift = 0; speed = 2; view = 'follow'; onView?.(null); ctx.emit('follow', f);
  }
  function setDof(amount, dist = 10) { const o = ctx.post.dof, set = (k, x) => { if (!(k in o)) return; if (o[k] && typeof o[k] === 'object' && 'value' in o[k]) o[k].value = x; else o[k] = x; }; set('aperture', .42 * amount); set('focus', dist); set('enabled', amount > .001); }
  let dofA = 0; const shift = { x: 0, y: 0, gx: 0, gy: 0 };
  function frameShift(dt) { // slide the picture aside while a panel covers part of it
    const on = fish ? 1 : 0; shift.x = damp(shift.x, shift.gx * on, 3, dt); shift.y = damp(shift.y, shift.gy * on, 3, dt);
    if (Math.abs(shift.x) + Math.abs(shift.y) > .002) cam.setViewOffset(innerWidth, innerHeight, shift.x * innerWidth, shift.y * innerHeight, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset(); }

  function limits() {
    const far = smooth(8, 22, g.dist), Y = lerp(1.25, 1.0, far); g.yaw = clamp(g.yaw, -Y, Y); g.pitch = clamp(g.pitch, -.22, .92); g.dist = clamp(g.dist, 1.6, portrait() ? 48 : Math.max(52, fullDist() * 1.25));
    const L = panLimit(); g.x = clamp(g.x, -L, L); g.y = clamp(g.y, .6, 10.5); g.z = clamp(g.z, -4.4, 4.6);
  }
  function place() {
    const cp = Math.cos(c.pitch); d.set(Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp); v.set(c.x, c.y, c.z);
    // leave the tank along the view ray: smallest distance at which the eye is clear of glass, cabinet edge and lamp
    let out = Math.min((GZ - v.z) / Math.max(d.z, 1e-4), Math.abs(d.x) > 1e-4 ? (Math.sign(d.x) * GX - v.x) / d.x : 1e9, d.y > .05 ? (13.2 - v.y) / d.y : 1e9); out = Math.max(out, .4);
    let D = Math.max(c.dist, out); const zoom = clamp(c.dist / out, .12, 1);
    if (d.y < 0) D = Math.min(D, Math.max(out, (v.y - FLOOR) / -d.y));
    cam.position.copy(v).addScaledVector(d, D); if (cam.position.z < 7.2 && cam.position.y < .6) cam.position.y = .6;
    cam.fov = 2 * Math.atan(tan(c.fov) * zoom) * 180 / Math.PI; cam.up.set(0, 1, 0); cam.lookAt(v); cam.updateProjectionMatrix(); return D;
  }
  function settle(p) { // keep the diving camera off sand, wood and glass
    p.x = clamp(p.x, -TANK.maxX + .8, TANK.maxX - .8); p.z = clamp(p.z, -TANK.maxZ + .8, TANK.maxZ - .8); p.y = clamp(p.y, ctx.sandHeight(p.x, p.z) + .75, TANK.waterY - .55);
    for (let i = 0; i < 4; i++) { const s = ctx.sdf(p); if (!(s < .6)) break; const e = .12; w.set(ctx.sdf(v.copy(p).setX(p.x + e)) - s, ctx.sdf(v.copy(p).setY(p.y + e)) - s, ctx.sdf(v.copy(p).setZ(p.z + e)) - s); if (w.lengthSq() < 1e-8) w.set(0, 1, 0); p.addScaledVector(w.normalize(), .6 - s); }
  }

  // ---- input
  const ptr = new Map(); let moved = 0, pinch = 0, mid = null, keys = new Set(), downAt = null;
  const unit = () => 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.distanceTo(v.set(c.x, c.y, c.z)) / innerHeight; // world size of one pixel at the target
  const setRay = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); return ray.ray; };
  function pan(dx, dy) { const u = unit(); v.set(1, 0, 0).applyQuaternion(cam.quaternion); g.x -= v.x * dx * u; g.z -= v.z * dx * u * .5; g.y += dy * u; }
  function drag(dx, dy) {
    if (mode === 'dive') { const k = cam.fov * Math.PI / 180 / innerHeight; dive.yaw += dx * k; dive.pitch = clamp(dive.pitch + dy * k, -1.1, 1.2); return; }
    if (portrait() && !fish) { g.x -= dx * unit(); g.pitch += dy * .0028; } else { g.yaw -= dx * .0034; g.pitch += dy * .0030; }
  }
  function zoom(f, x = innerWidth / 2, y = innerHeight / 2) {
    if (fish) { fishZoom = clamp(fishZoom * f, .45, 3.5); return; }
    if (mode === 'dive') { cam.getWorldDirection(w); dive.v.addScaledVector(w, (1 - f) * 7); return; }
    if (f < 1 || g.dist < fullDist()) { const r = setRay(x, y); cam.getWorldDirection(w); v.set(g.x, g.y, g.z).sub(r.origin); const t = v.dot(w) / Math.max(.2, r.direction.dot(w)); v.copy(r.origin).addScaledVector(r.direction, t);
      const a = f < 1 ? 1 - f : 0; g.x += (v.x - g.x) * a; g.y += (v.y - g.y) * a; g.z += (v.z - g.z) * a;
      if (f > 1) { const b = clamp((f - 1) * g.dist / Math.max(4, fullDist() - g.dist + 4)); g.x = lerp(g.x, portrait() ? g.x : 0, b); g.y = lerp(g.y, 4.7, b); g.z = lerp(g.z, 0, b); } }
    g.dist *= f;
  }
  const act = () => { wake(); touched = true; speed = 9; };
  el.addEventListener('pointerdown', e => { if (e.button === 1) e.preventDefault(); el.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button || (e.shiftKey ? 2 : 0) }); if (ptr.size === 1) { moved = 0; downAt = { x: e.clientX, y: e.clientY, b: e.button }; } else { moved = 99; pinch = 0; } idle = 0; });
  el.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (ctx.cameraLocked) return;
    if (ptr.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { act(); el.style.cursor = 'grabbing'; if (p.b && mode !== 'dive' && !fish) pan(dx, dy); else drag(dx, dy); } }
    else if (ptr.size === 2) { const [a, b] = [...ptr.values()], L = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2; if (pinch) { act(); zoom(clamp(pinch / L, .8, 1.25), cx, cy); if (mode !== 'dive' && !fish) pan(cx - mid.x, cy - mid.y); } pinch = L; mid = { x: cx, y: cy }; } });
  const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; el.style.cursor = ''; if (e.type === 'pointerup' && !ptr.size && moved <= 6 && downAt?.b === 0) onClick?.(downAt.x, downAt.y, setRay(downAt.x, downAt.y), e.pointerType); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('wheel', e => { e.preventDefault(); if (ctx.cameraLocked) return; act(); speed = 6; zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -140, 140) * (e.ctrlKey ? .008 : .0015)), e.clientX, e.clientY); }, { passive: false });
  const MOVE = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_'];
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || !MOVE.includes(e.key) || e.target.closest?.('input,select')) return; keys.add(e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
  function keyMove(dt) {
    if (!keys.size) return; act(); speed = 7; const x = keys.has('ArrowRight') - keys.has('ArrowLeft'), y = keys.has('ArrowUp') - keys.has('ArrowDown'), z = (keys.has('+') || keys.has('=')) - (keys.has('-') || keys.has('_'));
    if (mode === 'dive') { dive.yaw -= x * dt * .9; cam.getWorldDirection(w); dive.v.addScaledVector(w, (y + z) * dt * 6); }
    else { if (portrait() && !fish) g.x += x * dt * 6; else g.yaw += x * dt * .7; g.pitch += y * dt * .45; if (z) zoom(Math.exp(-z * dt * 1.1)); }
  }
  ctx.on('resize', () => { // refit the view to the new window and carry on from there, idle drift included
    const V = VIEWS.find(o => o.id === view); if (ctx.cameraLocked || mode !== 'room' || touched || fish || !V) return; const was = { ...g }; Object.assign(g, framing(V));
    for (const k of KEYS) for (const o of [m, c]) if (k === 'dist') o.dist *= g.dist / was.dist; else o[k] += g[k] - was[k];
  });

  let lookT = 0, lookYaw = 0, lookPitch = .04, hidden = 0, met = false, lookAgain = 0, warm = false, blocked = []; const cover = createCover(ctx), body = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], probe = new THREE.Vector3(), dirP = new THREE.Vector3();
  // is the straight line from p towards a viewer at this angle free of wood and sand?
  function seen(p, yaw, pitch) {
    dirP.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    for (let s = .45; s < 14; s += .3) { probe.copy(p).addScaledVector(dirP, s); if (probe.z > TANK.maxZ - .15 || Math.abs(probe.x) > TANK.maxX - .15 || probe.y > TANK.waterY) return true; if (ctx.sdf(probe) < .02) return false; } return true;
  }
  // share of the fish (nose, middle, tail) that shows from this angle, seen through whatever foliage is in between
  const aim = (yaw, pitch) => dirP.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  function pose(f) { const L = (f.sp?.length || .5) * (f.size || 1); w.set(1, 0, 0); if (f.quat) w.applyQuaternion(f.quat); body.forEach((b, i) => b.copy(f.pos).addScaledVector(w, (i - 1) * L * -.38)); return L; }
  const shows = dir => (cover.clear(body[0], dir) + cover.clear(body[1], dir) + cover.clear(body[2], dir)) / 3;
  const YAWS = [0, .2, -.2, .42, -.42, .7, -.7, 1, -1], PITCHES = [0, .12, .26, .44, .62];
  const side = f => { v.set(1, 0, 0).applyQuaternion(f.quat || cam.quaternion); return Math.hypot(v.x, v.z) > .3 ? clamp(Math.atan2(-v.z * (v.x >= 0 ? 1 : -1), Math.abs(v.x)), -.6, .6) * .75 : lookYaw; }; // yaw that shows the flank
  const level = y => lerp(.26, .03, smooth(1.1, 4.2, y)) - .11 * smooth(7.2, 8.4, y); // look up at fish near the surface, down at those on the sand
  /** best angle for a fish: mostly visible, close to side-on, and no needless swing away from [yaw, pitch] */
  function bestAngle(f, yaw, pitch) {
    cover.refresh(); pose(f); const ideal = side(f), low = level(f.pos.y), rate = (y, p) => { const s = shows(aim(y, p)); let bad = 0; if (f === fish) for (const b of blocked) bad = Math.max(bad, b.w * Math.exp(-(((y - b.yaw) / .3) ** 2) - ((p - b.pitch) / .14) ** 2)); return { yaw: y, pitch: p, s, score: s - bad - .16 * Math.abs(y - ideal) - .3 * Math.max(0, p - low) - .05 * Math.abs(y - yaw) }; };
    let best = rate(yaw, pitch); best.score += .1; for (const dp of PITCHES) for (const dy of YAWS) { const r = rate(clamp(ideal + dy, -1.05, 1.05), low + dp); if (r.score > best.score) best = r; } return best;
  }
  function updateFollow(dt) {
    if (!fish.pos) return follow(null); const L = (fish.sp?.length || .5) * (fish.size || 1), k = 1 - Math.exp(-2.6 * dt); fishPos.lerp(fish.pos, k); if (fishPos.distanceTo(fish.pos) > 4) fishPos.copy(fish.pos);
    lookAgain -= dt; for (const b of blocked) b.w -= dt / 7; if (blocked[0]?.w < 0) blocked.shift();
    const tall = fish.sp?.id === 'angelfish' ? .74 : fish.sp?.id === 'discus' ? .95 : 1, span = Math.max(L / ((portrait() ? .34 : .19) * tall), 2.6) * fishZoom;
    if (mode === 'dive') { w.copy(fishPos).sub(dive.p); const D = w.length(), want = span / (2 * tan(52) * aspect()) + .6; w.y *= .5; dive.v.addScaledVector(w.normalize(), clamp(D - want, -2, 2) * dt * .9); w.copy(fishPos).sub(dive.cur); dive.yaw = nearAngle(dive.yaw, Math.atan2(-w.x, -w.z)); dive.pitch = clamp(Math.atan2(w.y, Math.hypot(w.x, w.z)), -1, 1); return; }
    if (!touched) {
      if ((lookT -= dt) < 0) { lookT = .4; const a = bestAngle(fish, lookYaw, lookPitch); lookYaw = a.yaw; lookPitch = a.pitch; }
      const swing = met && !hidden ? .7 : 2; g.yaw = damp(g.yaw, lookYaw, swing, dt); g.pitch = damp(g.pitch, lookPitch, swing, dt);
    }
    g.x = fishPos.x; g.y = fishPos.y; g.z = fishPos.z; g.dist = span / (2 * tan(FOV) * aspect()); if (portrait()) g.dist = Math.max(g.dist, span / (2 * tan(FOV) * 1.1));
  }
  const nearAngle = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

  const rig = {
    /** how well this fish could be shown from its best angle, 0..1 */
    promise: f => bestAngle(f, side(f), level(f.pos.y)).s, /** seconds the followed fish has been out of sight, measured in the picture */
    get hidden() { return hidden; }, /** has it been seen at all since the camera turned to it? */ get met() { return met; },
    preRender(renderer) { // three times a second: is the fish really in the picture? If not, that angle is no good for a while
      if (!warm) { warm = true; return cover.look(renderer); } if (!fish || mode === 'dive' || lookAgain > 0) return; const f = fish; lookAgain = .33;
      cover.look(renderer, f, share => { if (f !== fish) return; met ||= share > .6; hidden = share < .34 ? hidden + .33 : Math.max(0, hidden - 1); if (hidden > .5 && !touched && !(hidden % 1 > .4)) { blocked.push({ yaw: c.yaw, pitch: c.pitch, w: 1 }); lookT = 0; } });
    },
    visible(p) { dirP.copy(cam.position).sub(p); const h = Math.hypot(dirP.x, dirP.z); return mode === 'dive' || seen(p, Math.atan2(dirP.x, dirP.z), Math.atan2(dirP.y, h)); },
    enabled: true, target: new THREE.Vector3(0, 4.7, 0), get mode() { return mode; }, get following() { return fish; },
    go: applyView, follow, shift(x, y) { shift.gx = x; shift.gy = y; }, setRay, setDrift(on) { driftOn = on; wake(); }, activity() { wake(); }, get idle() { return idle; },
    update(dt) {
      if (ctx.cameraLocked || !rig.enabled) return; keyMove(dt); idle += dt;
      if (fadeT > 0 && pending !== undefined) { const f = ctx.post.fade; if (pending) { f.value = Math.min(1, f.value + dt / .26); if (f.value >= 1) { pending(); pending = null; } } else { f.value = Math.max(0, f.value - dt / .5); if (!f.value) fadeT = 0; } }
      if (fish) updateFollow(dt); frameShift(dt);
      if (ctx.post?.dof) { dofA = damp(dofA, fish ? 1 : 0, 2, dt); setDof(dofA < .004 ? 0 : dofA, fish ? cam.position.distanceTo(fishPos) : 12); }
      if (mode === 'dive') {
        sway += dt; if ((shy -= dt) < 0) { shy = .3; for (const f of ctx.fish?.all || []) if (f.pos.distanceToSquared(cam.position) < Math.pow(.55 + (f.sp?.length || .4) * .9, 2)) { ctx.fish.startle?.(cam.position, .22, 1.9); break; } }
        dive.v.multiplyScalar(Math.exp(-2.2 * dt)); dive.p.addScaledVector(dive.v, dt); settle(dive.p); dive.cur.lerp(dive.p, 1 - Math.exp(-5 * dt)); dive.cy = damp(dive.cy, dive.yaw, 7, dt); dive.cp = damp(dive.cp, dive.pitch, 7, dt);
        const a = calm.matches ? 0 : 1; cam.position.copy(dive.cur); cam.position.y += a * .07 * Math.sin(sway * .5); cam.position.x += a * .06 * Math.sin(sway * .33 + 1); if (driftOn && !calm.matches && idle > IDLE && !fish) dive.yaw += dt * .025 * Math.sin((idle - IDLE) * .05) * smooth(0, 8, idle - IDLE);
        cam.rotation.set(dive.cp + a * .008 * Math.sin(sway * .41), dive.cy, a * .008 * Math.sin(sway * .29), 'YXZ'); cam.fov = portrait() ? 62 : 50; cam.updateProjectionMatrix(); return;
      }
      if (driftOn && !calm.matches && !fish && idle > IDLE) { driftT += dt; drift = smooth(0, 9, driftT); offsets(); }
      limits(); const s = fish ? 4 : speed; if (!fish && speed < 9 && touched === false) speed = Math.min(2.6, speed + dt * .2);
      for (const k of KEYS) { const o = drift ? off[k] * drift : 0; if (k === 'dist') { m.dist = Math.exp(damp(Math.log(m.dist), Math.log(g.dist + o), s, dt)); c.dist = Math.exp(damp(Math.log(c.dist), Math.log(m.dist), s * 1.4, dt)); } else { m[k] = damp(m[k], g[k] + o, s, dt); c[k] = damp(c[k], m[k], s * 1.4, dt); } }
      place(); rig.target.set(c.x, c.y, c.z);
    },
    dispose() {},
  };
  Object.defineProperty(rig, 'view', { get: () => view });
  applyView('full', true); if (!calm.matches) { c.dist = m.dist = g.dist * 1.13; c.pitch = m.pitch = .05; speed = 1.1; }
  return rig;
}
