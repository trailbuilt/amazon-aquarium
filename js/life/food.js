// Fish food: particles that land, float, soak, sink with a flutter, settle and get eaten. Pure data; life.js draws it.
import { TANK } from '../config.js';
import { clamp } from '../core/util.js';

export const FOOD = { flakes: 0, wafer: 1 }, WAFERS = 30; // slots only wafers may use, so flakes can never crowd them out
const KEEP = 150, MELT = 25;                                // seconds a flake lies on the bottom, the last of them dissolving
export function createFood({ nav, rng: R, drop = () => {}, flow = { x: 1, z: 0 }, max = 420 }) {
  const F = () => new Float32Array(max), v = { max, count: 0, x: F(), y: F(), z: F(), r: F(), alive: new Uint8Array(max), kind: new Uint8Array(max), claim: new Uint8Array(max), bite };
  const bites = F(), full = F(), vx = F(), vy = F(), vz = F(), float = F(), delay = F(), age = F(), rx = F(), ry = F(), wob = F(), rest = new Uint8Array(max), tint = F(); let cursor = 0, bitten = 0, t = 0;
  function slot(kind) { // a free place, else the one held by the flake that has lain longest
    const lo = kind ? max - WAFERS : 0, hi = kind ? max : max - WAFERS, n = hi - lo; let old = -1; for (let i = 0; i < n; i++) { const j = lo + (cursor + i) % n; if (!v.alive[j] && delay[j] <= 0) { cursor = j - lo + 1; return j; } if (!kind && rest[j] && (old < 0 || age[j] > age[old])) old = j; }
    if (old >= 0) gone(old); return old;
  }
  const gone = k => { bites[k] = 0; v.alive[k] = 0; v.count--; };
  function add(x, z, kind, wait) {
    const k = slot(kind); if (k < 0) return 0;
    v.x[k] = clamp(x, TANK.minX + .3, TANK.maxX - .3); v.z[k] = clamp(z, TANK.minZ + .25, TANK.maxZ - .25); v.y[k] = TANK.waterY + 1.6; v.kind[k] = kind; v.claim[k] = 0; delay[k] = wait; age[k] = 0; rest[k] = 0; vx[k] = vz[k] = 0; tint[k] = R(); wob[k] = R() * 6.28; rx[k] = R() * 6.28; ry[k] = R() * 6.28;
    if (kind) { v.r[k] = R.range(.055, .07); bites[k] = 44; float[k] = 0; } else { v.r[k] = .012 + .03 * R() ** 1.6; bites[k] = 1 + v.r[k] * 40; float[k] = R() < .2 ? R.range(.2, 2) : 2 + 10 * R() ** 1.4; } full[k] = bites[k]; vy[k] = -R.range(1.5, 4); return 1;
  }
  /** a pinch of flakes (or a few wafers) falling on the water around x, z; returns how many pieces, 0 while plenty is still uneaten */
  function dropFood(x, z, kind = 'flakes', amount = 1) {
    const w = FOOD[kind] ?? 0, n = Math.round((w ? 3 : 84) * amount); let loose = 0, got = 0; for (let k = 0; k < max; k++) if ((v.alive[k] && !(rest[k] && !w) || delay[k] > 0) && v.kind[k] === w) loose++; if (loose + n > (w ? 18 : 300)) return 0;
    for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.abs(R.gauss()) * (w ? .35 : 1.35); got += add(x + Math.cos(a) * r, z + Math.sin(a) * r, w, .01 + R() * (w ? .3 : .7)); } return got;
  }
  /** a fish of length l takes a bite; returns the mass it got */
  function bite(k, l) { if (!v.alive[k]) return 0; const m = Math.min(bites[k], .35 + l * l * (v.kind[k] ? 1.2 : 5)); bites[k] -= m; bitten++; if (!v.kind[k]) v.r[k] = Math.max(.01, v.r[k] * Math.cbrt(clamp(bites[k] / full[k], .2, 1))); if (bites[k] <= .05) { v.alive[k] = 0; v.count--; } return m; }
  function update(dt) {
    t += dt; if (!v.count && !pending()) return;
    for (let k = 0; k < max; k++) {
      if (delay[k] > 0) { delay[k] -= dt; if (delay[k] <= 0) { v.alive[k] = 2; v.count++; delay[k] = 0; } continue; } if (!v.alive[k]) continue; age[k] += dt; const r = v.r[k], w = v.kind[k];
      if (v.alive[k] === 2) { vy[k] -= 60 * dt; v.y[k] += vy[k] * dt; if (v.y[k] <= TANK.waterY) { v.alive[k] = 1; drop(v.x[k], v.z[k], w ? .22 : .08 + r * 2, w ? .9 : .25); vy[k] = w ? -1.6 : 0; if (!w) v.y[k] = TANK.waterY - .004; const a = R() * 6.28; vx[k] = Math.cos(a) * (w ? .1 : R.range(.2, 1.6)); vz[k] = Math.sin(a) * (w ? .1 : R.range(.2, 1.2)); } continue; }
      if (rest[k]) { if (age[k] > (w ? 260 : KEEP)) gone(k); continue; }
      const d = 1 - Math.exp(-dt * 1.6), sw = Math.sin(t * .6 + v.x[k] * .7 + v.z[k]); if (float[k] > 0) { float[k] -= dt; vx[k] += (flow.x * .07 + sw * .05 - vx[k]) * d; vz[k] += (flow.z * .07 + Math.cos(t * .5 + v.x[k]) * .06 - vz[k]) * d; rx[k] *= 1 - d * .5; }
      else { const vt = w ? -.85 : -(.09 + 4 * r), a = age[k] * (w ? 3.2 : 2.1 + 2.5 * tint[k]) + wob[k], f = w ? .05 : .16; vy[k] += (vt * (1 + .35 * Math.sin(a * 2)) - vy[k]) * (1 - Math.exp(-dt * 4)); vx[k] += (flow.x * .05 + Math.sin(a) * f - vx[k]) * d * 2; vz[k] += (Math.cos(a * .8 + 1) * f - vz[k]) * d * 2; rx[k] = Math.sin(a) * (w ? .35 : 1.1) + (w ? 0 : tint[k] * 3); ry[k] += dt * (.6 + tint[k]); v.y[k] += vy[k] * dt; }
      v.x[k] = clamp(v.x[k] + vx[k] * dt, TANK.minX + .04, TANK.maxX - .04); v.z[k] = clamp(v.z[k] + vz[k] * dt, TANK.minZ + .04, TANK.maxZ - .04); if (float[k] > 0) continue;
      const b = nav.ground(v.x[k], v.z[k]) + r * .35; if (v.y[k] <= b) { v.y[k] = b; rest[k] = 1; rx[k] = w ? .08 : rx[k] * .12; if (w) landed(v.x[k], b, v.z[k]); } else { const q = nav.at(v.x[k], v.y[k], v.z[k]); if (q < r + .02) { if (nav.gy > .6) rest[k] = 1; else { v.x[k] += nav.gx * .4 * dt; v.z[k] += nav.gz * .4 * dt; } } }
    }
  }
  const pending = () => { for (let k = 0; k < max; k++) if (delay[k] > 0) return true; return false; }; let landed = () => {};
  /** how much of a piece is left to see: flakes fade away at the end instead of vanishing */
  const left = k => v.kind[k] ? Math.cbrt(clamp(bites[k] / full[k], .15, 1)) : rest[k] ? clamp((KEEP - age[k]) / MELT, .05, 1) : 1;
  return { left, view: v, drop: dropFood, update, rx, ry, tint, get bites() { return bitten; }, onLand(f) { landed = f; } };
}
