// Navigation data for the fish, baked once from the finished scape: a distance+gradient grid (one trilinear fetch gives
// both), soft plant density, a roadmap of clear mid-water points, and the open patches of sand.
import { TANK } from '../config.js';

const C = .2, X0 = TANK.minX - .1, Z0 = TANK.minZ - .1;
const NX = Math.ceil((TANK.W + .2) / C) + 1, NY = Math.ceil((TANK.waterY + .3) / C) + 1, NZ = Math.ceil((TANK.D + .2) / C) + 1;

export function createNav({ sdf, sandHeight, softObstacles = [], rng, vec, litterHeight, litterDensity }) {
  const N = NX * NY * NZ, G = new Float32Array(N * 4), S = new Float32Array(N), p = vec;
  const ix = (i, j, k) => (k * NY + j) * NX + i;
  // glass is handled exactly by the integrator; here it only has to agree with the walls
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * C, y = j * C, z = Z0 + k * C; p.x = x; p.y = y; p.z = z;
    const d = sdf(p); G[ix(i, j, k) * 4] = Number.isFinite(d) ? d : 1;
  }
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const at = (a, b, c) => G[ix(a < 0 ? 0 : a >= NX ? NX - 1 : a, b < 0 ? 0 : b >= NY ? NY - 1 : b, c < 0 ? 0 : c >= NZ ? NZ - 1 : c) * 4];
    const gx = at(i + 1, j, k) - at(i - 1, j, k), gy = at(i, j + 1, k) - at(i, j - 1, k), gz = at(i, j, k + 1) - at(i, j, k - 1), l = Math.hypot(gx, gy, gz) || 1, o = ix(i, j, k) * 4;
    G[o + 1] = gx / l; G[o + 2] = gy / l; G[o + 3] = gz / l;
  }
  for (const s of softObstacles) {
    if (!s?.pos || !(s.r > 0)) continue;
    const h = s.h ?? s.r, i0 = Math.max(0, Math.floor((s.pos.x - s.r - X0) / C)), i1 = Math.min(NX - 1, Math.ceil((s.pos.x + s.r - X0) / C)), k0 = Math.max(0, Math.floor((s.pos.z - s.r - Z0) / C)), k1 = Math.min(NZ - 1, Math.ceil((s.pos.z + s.r - Z0) / C));
    const j0 = Math.max(0, Math.floor(Math.min(s.pos.y, s.pos.y + h) / C)), j1 = Math.min(NY - 1, Math.ceil(Math.max(s.pos.y, s.pos.y + h) / C));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = 1 - Math.hypot(X0 + i * C - s.pos.x, Z0 + k * C - s.pos.z) / s.r, o = ix(i, j, k); if (q > S[o]) S[o] = Math.min(1, q * 1.6);
    }
  }
  // what a catfish walks on: sand, or the top of the leaf litter, smoothed so nobody stumbles over single leaves
  const FX = Math.ceil(TANK.W / C) + 1, FZ = Math.ceil(TANK.D / C) + 1, raw = new Float32Array(FX * FZ), bed = new Float32Array(FX * FZ); for (let k = 0; k < FZ; k++) for (let i = 0; i < FX; i++) { const x = TANK.minX + i * C, z = TANK.minZ + k * C, s = sandHeight(x, z), l = litterHeight ? litterHeight(x, z) : s; raw[k * FX + i] = Math.min(Math.max(s, Number.isFinite(l) ? l : s), s + .6); }
  for (let k = 0; k < FZ; k++) for (let i = 0; i < FX; i++) { let s = 0, w = 0; for (let c = -1; c <= 1; c++) for (let a = -1; a <= 1; a++) { const u = i + a, v = k + c; if (u < 0 || v < 0 || u >= FX || v >= FZ) continue; const g = (a ? 1 : 2) * (c ? 1 : 2); s += raw[v * FX + u] * g; w += g; } bed[k * FX + i] = s / w; }
  const nav = {
    ground(x, z) { let u = (x - TANK.minX) / C, w = (z - TANK.minZ) / C; u = u < 0 ? 0 : u > FX - 1.001 ? FX - 1.001 : u; w = w < 0 ? 0 : w > FZ - 1.001 ? FZ - 1.001 : w; const i = u | 0, k = w | 0, o = k * FX + i; u -= i; w -= k; return (bed[o] * (1 - u) + bed[o + 1] * u) * (1 - w) + (bed[o + FX] * (1 - u) + bed[o + FX + 1] * u) * w; },
    leaves: (x, z) => (litterDensity ? litterDensity(x, z) || 0 : 0),
    d: 0, gx: 0, gy: 0, gz: 0, soft: 0, sandHeight,
    /** distance and unit gradient at a point, left in nav.d / nav.g* (no allocation) */
    at(x, y, z) {
      let u = (x - X0) / C, v = y / C, w = (z - Z0) / C; u = u < 0 ? 0 : u > NX - 1.001 ? NX - 1.001 : u; v = v < 0 ? 0 : v > NY - 1.001 ? NY - 1.001 : v; w = w < 0 ? 0 : w > NZ - 1.001 ? NZ - 1.001 : w;
      const i = u | 0, j = v | 0, k = w | 0; u -= i; v -= j; w -= k;
      const o = ((k * NY + j) * NX + i) * 4, oy = o + NX * 4, oz = o + NX * NY * 4, oyz = oz + NX * 4;
      const a = (1 - u) * (1 - v) * (1 - w), b = u * (1 - v) * (1 - w), c = (1 - u) * v * (1 - w), d = u * v * (1 - w), e = (1 - u) * (1 - v) * w, f = u * (1 - v) * w, g = (1 - u) * v * w, h = u * v * w;
      nav.d = G[o] * a + G[o + 4] * b + G[oy] * c + G[oy + 4] * d + G[oz] * e + G[oz + 4] * f + G[oyz] * g + G[oyz + 4] * h;
      const gx = G[o + 1] * a + G[o + 5] * b + G[oy + 1] * c + G[oy + 5] * d + G[oz + 1] * e + G[oz + 5] * f + G[oyz + 1] * g + G[oyz + 5] * h;
      const gy = G[o + 2] * a + G[o + 6] * b + G[oy + 2] * c + G[oy + 6] * d + G[oz + 2] * e + G[oz + 6] * f + G[oyz + 2] * g + G[oyz + 6] * h;
      const gz = G[o + 3] * a + G[o + 7] * b + G[oy + 3] * c + G[oy + 7] * d + G[oz + 3] * e + G[oz + 7] * f + G[oyz + 3] * g + G[oyz + 7] * h;
      const l = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-6; nav.gx = gx / l; nav.gy = gy / l; nav.gz = gz / l; return nav.d;
    },
    softAt(x, y, z) { const i = Math.round((x - X0) / C), j = Math.round(y / C), k = Math.round((z - Z0) / C); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? 0 : S[ix(i, j, k)]; },
    /** smallest clearance along a segment */
    clear(ax, ay, az, bx, by, bz) { const l = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.ceil(l / .25)); let m = 9; for (let q = 0; q <= n; q++) { const t = q / n, d = nav.at(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t); if (d < m) m = d; } return m; },
    /** clearance from everything but the sand, for fish that live on it */
    clearFloor(ax, az, bx, bz, h) {
      const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / .2)); let m = 9;
      for (let q = 0; q <= n; q++) { const t = q / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = nav.at(x, sandHeight(x, z) + h, z); if (d < m) m = d; } return m;
    },
    nodes: [], floor: [],
  };
  // open water points, jittered grid; `clr` is the distance to the nearest solid, `cover` how sheltered the spot is
  for (let x = TANK.minX + .9; x < TANK.maxX - .8; x += 1.35) for (let z = TANK.minZ + .8; z < TANK.maxZ - .5; z += 1.25) for (let y = 1.3; y < TANK.waterY - .5; y += 1.15) {
    const a = x + rng.range(-.45, .45), b = y + rng.range(-.4, .4), c = z + rng.range(-.4, .4), d = nav.at(a, b, c), sand = sandHeight(a, c); if (d < .5 || b < sand + .7) continue;
    const top = TANK.waterY - sand; nav.nodes.push({ x: a, y: b, z: c, clr: d, frac: (b - sand) / top, soft: nav.softAt(a, b, c), cover: 0, near: [], use: 0 });
  }
  for (const n of nav.nodes) {
    // shelter: solid within ~2 dm that is neither glass nor sand
    const glass = Math.min(TANK.maxX - Math.abs(n.x), TANK.maxZ - Math.abs(n.z)), sand = n.y - sandHeight(n.x, n.z); n.cover = n.clr < Math.min(glass, sand) * .85 ? Math.max(0, 1 - n.clr / 2.4) : 0; n.cover = Math.max(n.cover, n.soft * .8);
  }
  const ns = nav.nodes;
  for (let a = 0; a < ns.length; a++) for (let b = a + 1; b < ns.length; b++) {
    const A = ns[a], B = ns[b], l = Math.hypot(A.x - B.x, (A.y - B.y) * 1.6, A.z - B.z); if (l > 5.5 || l < 1.2) continue; if (Math.abs(A.y - B.y) > .42 * Math.hypot(A.x - B.x, A.z - B.z) + .25) continue;
    const c = nav.clear(A.x, A.y, A.z, B.x, B.y, B.z); if (c < .45) continue; A.near.push(b, c); B.near.push(a, c);
  }
  for (let x = TANK.minX + .6; x < TANK.maxX - .5; x += .55) for (let z = TANK.minZ + .5; z < TANK.maxZ - .4; z += .55) {
    const a = x + rng.range(-.2, .2), c = z + rng.range(-.2, .2), y = sandHeight(a, c), d = nav.at(a, y + .4, c); if (d > .3) nav.floor.push({ x: a, y, z: c, clr: d, open: 1 - Math.min(1, nav.leaves(a, c)) });
  }
  return nav;
}
