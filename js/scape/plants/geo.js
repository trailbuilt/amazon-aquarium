// Merged-geometry builder and curve growth used by every plant.
import * as THREE from 'three';
import { noise3 } from '../../core/util.js';

const LAYOUT = { position: 3, normal: 3, uv: 2, aSway: 4, aLeaf: 4 };
const STRIDE = 16;

export class Geo {
  constructor(verts = 1 << 15) { this.v = new Float32Array(verts * STRIDE); this.n = 0; this.ix = new Uint32Array(verts * 6); this.ni = 0; }
  /** One vertex. sway = 4 floats, leaf = 4 floats; the shaders define their meaning. */
  vert(x, y, z, nx, ny, nz, u, v, s0, s1, s2, s3, l0, l1, l2, l3) {
    if ((this.n + 1) * STRIDE > this.v.length) { const o = this.v; this.v = new Float32Array(o.length * 2); this.v.set(o); }
    const k = this.n * STRIDE, a = this.v;
    a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = nx; a[k + 4] = ny; a[k + 5] = nz; a[k + 6] = u; a[k + 7] = v;
    a[k + 8] = s0; a[k + 9] = s1; a[k + 10] = s2; a[k + 11] = s3; a[k + 12] = l0; a[k + 13] = l1; a[k + 14] = l2; a[k + 15] = l3;
    return this.n++;
  }
  tri(a, b, c) { if (this.ni + 3 > this.ix.length) { const o = this.ix; this.ix = new Uint32Array(o.length * 2); this.ix.set(o); } this.ix[this.ni++] = a; this.ix[this.ni++] = b; this.ix[this.ni++] = c; }
  /** (nu+1) x (nv+1) sheet; emit(i, j) must call vert() once. Normals come from the finished grid; closed = tube along i. */
  grid(nu, nv, emit, closed = false) {
    const b = this.n, w = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) emit(i, j);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * w + i; this.tri(q, q + 1, q + w + 1); this.tri(q, q + w + 1, q + w); }
    const a = this.v, P = (i, j) => (b + j * w + i) * STRIDE;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const l = P(i > 0 ? i - 1 : closed ? nu - 1 : 0, j), r = P(i < nu ? i + 1 : closed ? 1 : nu, j), d = P(i, j > 0 ? j - 1 : 0), u = P(i, j < nv ? j + 1 : nv);
      const ax = a[r] - a[l], ay = a[r + 1] - a[l + 1], az = a[r + 2] - a[l + 2], bx = a[u] - a[d], by = a[u + 1] - a[d + 1], bz = a[u + 2] - a[d + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const m = Math.hypot(x, y, z), k = P(i, j);
      if (m > 1e-12) { a[k + 3] = x / m; a[k + 4] = y / m; a[k + 5] = z / m; } else if (j > 0) { const p = P(i, j - 1); a[k + 3] = a[p + 3]; a[k + 4] = a[p + 4]; a[k + 5] = a[p + 5]; }
    }
  }
  build(extra = {}) {
    const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(this.v.slice(0, this.n * STRIDE), STRIDE); let o = 0;
    for (const [k, s] of Object.entries(LAYOUT)) { g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, s, o)); o += s; }
    g.setIndex(new THREE.BufferAttribute(this.ix.slice(0, this.ni), 1)); for (const k in extra) g.setAttribute(k, extra[k]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.8, 0), 14); this.v = this.ix = null; return g;
  }
}

/**
 * Grow a curve from `o` along `d`. Each step it droops (bend, rad per unit, weighted to the tip), wanders, and steers away
 * from anything solid using the scene distance field, so leaves lie against glass, slide round wood and rest on the sand.
 */
const _p = new THREE.Vector3();
export function grow(env, o, d, len, n, { bend = 0, late = 1, wander = 0, margin = .28, seed = 0, ceil = 1e9, roll = 0, twist = 0 } = {}) {
  const P = new Float32Array((n + 1) * 3), T = new Float32Array((n + 1) * 3), S = new Float32Array((n + 1) * 3), N = new Float32Array((n + 1) * 3), h = len / n;
  let [x, y, z] = o, [dx, dy, dz] = d; { const m = 1 / Math.hypot(dx, dy, dz); dx *= m; dy *= m; dz *= m; }
  let sx = -dz, sy = 0, sz = dx; { const m = Math.hypot(sx, sz); if (m < 1e-3) { sx = Math.cos(seed * 9); sz = Math.sin(seed * 9); } else { sx /= m; sz /= m; } }
  for (let i = 0; i <= n; i++) {
    // re-orthogonalise the transported width vector, then roll it about the tangent for this ring only
    let k = sx * dx + sy * dy + sz * dz; sx -= dx * k; sy -= dy * k; sz -= dz * k; k = 1 / (Math.hypot(sx, sy, sz) || 1); sx *= k; sy *= k; sz *= k;
    const nx = sy * dz - sz * dy, ny = sz * dx - sx * dz, nz = sx * dy - sy * dx, a = roll + twist * i / n, c = Math.cos(a), s = Math.sin(a);
    P.set([x, y, z], i * 3); T.set([dx, dy, dz], i * 3);
    S.set([sx * c + nx * s, sy * c + ny * s, sz * c + nz * s], i * 3); N.set([nx * c - sx * s, ny * c - sy * s, nz * c - sz * s], i * 3);
    if (i === n) break;
    const f = i / n, hor = Math.hypot(dx, dz) + .12; dy -= bend * h * hor * (1 - late * .5 + late * f);
    if (wander) { dx += noise3(x * .9, y * .9 + seed * 31, 3.1) * wander * h; dz += noise3(z * .9 + 7, y * .9 + seed * 17, 9.7) * wander * h; }
    if (margin && f > .06) {
      const D = env.sdf(_p.set(x, y, z)); if (D < margin) { const g = env.grad(x, y, z), q = Math.min(1.4, (margin - D) / margin) * h * 3.4; dx += g[0] * q; dy += g[1] * q; dz += g[2] * q; }
    }
    if (y > ceil - .55) dy -= Math.max(0, dy + (y - ceil) * .5) * Math.min(1, (y - ceil + .55) / .55) * .8;
    const m = 1 / Math.hypot(dx, dy, dz); dx *= m; dy *= m; dz *= m; x += dx * h; y += dy * h; z += dz * h;
    if (margin) { const D = env.sdf(_p.set(x, y, z)); if (D < .03 && f > .08) { const g = env.grad(x, y, z), q = .03 - D; x += g[0] * q; y += g[1] * q; z += g[2] * q; } }
  }
  return { P, T, S, N, n, len, at(arr, t, out) { const q = Math.min(n - 1e-4, Math.max(0, t * n)), i = Math.floor(q), f = q - i, a = i * 3; for (let c = 0; c < 3; c++) out[c] = arr[a + c] + (arr[a + 3 + c] - arr[a + c]) * f; return out; } };
}

export function makeEnv(ctx) {
  const v = new THREE.Vector3(), e = .05, sdf = p => ctx.sdf(p);
  return { sdf, sand: (x, z) => ctx.sandHeight(x, z), clear(x, z, h = .5) { return ctx.sdf(v.set(x, ctx.sandHeight(x, z) + h, z)); },
    grad(x, y, z) { const d = [sdf(v.set(x + e, y, z)) - sdf(v.set(x - e, y, z)), sdf(v.set(x, y + e, z)) - sdf(v.set(x, y - e, z)), sdf(v.set(x, y, z + e)) - sdf(v.set(x, y, z - e))], m = 1 / (Math.hypot(...d) || 1); return [d[0] * m, d[1] * m, d[2] * m]; } };
}

/** Tube along part of a curve. rad(t) = radius; uv.x = 3 marks "stem tissue" for the leaf shader. */
export function tube(g, c, t0, t1, nv, nu, rad, sway, leaf, flat = 1) {
  const p = [], s = [], q = [], L = [0, 0, 0, 0], W = [0, 0, 0, 0];
  g.grid(nu, nv, (i, j) => {
    const t = t0 + (t1 - t0) * j / nv, a = i / nu * Math.PI * 2, r = rad(t), ca = Math.cos(a) * r, sa = Math.sin(a) * r * flat; c.at(c.P, t, p); c.at(c.S, t, s); c.at(c.N, t, q); sway(t, W); leaf(t, L);
    g.vert(p[0] + s[0] * ca + q[0] * sa, p[1] + s[1] * ca + q[1] * sa, p[2] + s[2] * ca + q[2] * sa, 0, 1, 0, 3, t, W[0], W[1], W[2], W[3], L[0], L[1], L[2], L[3]);
  }, true);
}
