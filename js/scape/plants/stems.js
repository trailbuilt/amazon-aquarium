// Cabomba stands and drifting Utricularia strands: tube stems + instanced dissected fans.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/util.js';
import { grow, tube } from './geo.js';
import { KIND } from './materials.js';

/** Collects fan instances; build() returns one InstancedMesh, stored back to front for blending. */
export class Fans {
  constructor() { this.m = []; this.node = []; this.fan = []; this.tint = []; }
  add(m, node, fan, tint) { this.m.push(m); this.node.push(node); this.fan.push(fan); this.tint.push(tint); }
  build(mat, depth) {
    const g = new THREE.BufferGeometry(), pos = [0, 0, 0], uv = [.5, .5], nor = [0, 0, 1], ix = [], seg = 10, rings = 2;
    for (let q = 1; q <= rings; q++) for (let i = 0; i < seg; i++) { const a = i / seg * 6.28318, k = q / rings * (q === rings ? 1.04 : 1), x = Math.sin(a) * k, y = Math.cos(a) * k, r2 = k * k; pos.push(x, y, r2 * .30 + x * x * .10 - Math.max(0, y) * r2 * .10); uv.push(.5 + x / 2, .5 + y / 2); const n = new THREE.Vector3(-x * .7, -y * .55, 1).normalize(); nor.push(n.x, n.y, n.z); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; ix.push(0, 1 + j, 1 + i); for (let q = 0; q < rings - 1; q++) { const a = 1 + q * seg; ix.push(a + i, a + j, a + seg + j, a + i, a + seg + j, a + seg + i); } }
    for (let i = 1; i < pos.length; i += 3) pos[i] += 1; // origin at the petiole base
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const n = this.m.length, order = this.m.map((m, i) => i).sort((a, b) => this.m[a].elements[14] - this.m[b].elements[14]), put = (k, a) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(order.flatMap(i => a[i])), 4)); put('aNode', this.node); put('aFan', this.fan); put('aTint', this.tint);
    const me = new THREE.InstancedMesh(g, mat, n); order.forEach((q, i) => me.setMatrixAt(i, this.m[q])); me.renderOrder = 1; me.frustumCulled = false; me.customDepthMaterial = depth; me.castShadow = me.receiveShadow = true; return me;
  }
}
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
function fanMatrix(p, out, up, s, roll) {
  Y.copy(out).normalize(); Z.copy(up).addScaledVector(Y, -up.dot(Y)).normalize(); X.crossVectors(Y, Z); const c = Math.cos(roll), n = Math.sin(roll), x = X.clone().multiplyScalar(c).addScaledVector(Z, n); Z.multiplyScalar(c).addScaledVector(X, -n);
  return M.clone().makeBasis(x.multiplyScalar(s), Y.clone().multiplyScalar(s), Z.clone().multiplyScalar(s)).setPosition(p[0], p[1], p[2]);
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const YOUNG = lin('#9cae55'), MATURE = lin('#5a7a3e'), OLD = lin('#77703c'), BRONZE = lin('#84603a'), UTR = [lin('#82a24e'), lin('#557436')];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function cabomba(g, fans, env, r, { x, z, len, depth = 1, phase }) {
  const y0 = env.sand(x, z), n = 34, seed = r() * 60, a0 = r() * 6.28, tilt = r.range(.0, .15);
  const c = grow(env, [x, y0 - .1, z], [Math.cos(a0) * tilt, 1, Math.sin(a0) * tilt], len, n, { bend: -.12, wander: .22, margin: .42, seed, ceil: 8.72, late: 0 });
  const w = t => .62 * Math.pow(t, 1.7), ph = phase + r.range(-.35, .35), pt = r.range(.8, 1.15), tone = r.range(.74, 1.12), blush = r() < .35 ? r.range(.25, .7) : r.range(0, .15);
  tube(g, c, 0, 1, n, 5, t => lerp(.030, .012, t ** 2), (t, o) => { o[0] = w(t); o[1] = ph; o[2] = 0; o[3] = 0; }, (t, o) => { o[0] = lerp(.75, .1, t); o[1] = lerp(.35, .8, t); o[2] = .5; o[3] = KIND.cabomba; });
  const p = [0, 0, 0], T = [0, 0, 0], S = [0, 0, 0], N = [0, 0, 0], up = new THREE.Vector3(), out = new THREE.Vector3(); let s = r.range(.12, .5), k = 0;
  while (s < len) {
    const t = s / len, top = len - s; c.at(c.P, t, p); c.at(c.T, t, T); c.at(c.S, t, S); c.at(c.N, t, N); up.set(...T);
    const crown = smooth(.75, .05, top), low = smooth(.30, .0, t), R = lerp(.29, .10, crown) * lerp(1, .8, low) * r.range(.72, 1.18) * pt;
    for (let q = 0; q < 2; q++) {
      if (r() < low * .4) continue;
      const a = k * 1.62 + q * Math.PI + r.range(-.45, .45), ca = Math.cos(a), sa = Math.sin(a), e = lerp(.42, 1.15, crown) - low * .5 + r.range(-.45, .45), ce = Math.cos(e), se = Math.sin(e);
      out.set((S[0] * ca + N[0] * sa) * ce + T[0] * se, (S[1] * ca + N[1] * sa) * ce + T[1] * se, (S[2] * ca + N[2] * sa) * ce + T[2] * se);
      for (const [i, lim] of [['x', 11.8], ['z', 4.4]]) if (Math.abs((i === 'x' ? p[0] : p[2]) + out[i] * R * 2.1) > lim) out[i] *= -.35; // fans near a pane turn back into the tank
      const old = clamp(low * 1.1 + (r() < .05 ? .6 : 0)), col = mix3(mix3(MATURE, YOUNG, clamp(crown + .18 * r())), OLD, old * .8), tint = mix3(col, BRONZE, blush * smooth(.45, 1, t) * r.range(.6, 1)), v = r.range(.84, 1.16) * tone;
      fans.add(fanMatrix(p, out, up, R, r.range(-.95, .95)), [p[0], p[1], p[2], w(t)], [ph, r.int(0, 2), clamp(lerp(.42, 1, t) * depth), r()], [tint[0] * v, tint[1] * v, tint[2] * v, 1]);
    }
    k++; s += lerp(.165, .05, crown) * r.range(.75, 1.25) * (1 + low * .5);
  }
}
/** Utricularia foliosa: rootless strands hanging just under the surface. */
export function bladderwort(g, fans, env, r, { x, z, az, len, y = 8.55 }) {
  const n = 26, seed = r() * 60, c = grow(env, [x, y, z], [Math.cos(az), -.10, Math.sin(az)], len, n, { bend: .10, wander: 1.5, margin: .35, seed, ceil: 8.75 }), ph = r() * 6.28;
  tube(g, c, 0, 1, n, 4, t => lerp(.017, .007, t), (t, o) => { o[0] = .22; o[1] = ph; o[2] = 0; o[3] = t * .5; }, (t, o) => { o[0] = .45; o[1] = .9; o[2] = .4; o[3] = KIND.cabomba; });
  const p = [0, 0, 0], T = [0, 0, 0], S = [0, 0, 0], N = [0, 0, 0], up = new THREE.Vector3(), out = new THREE.Vector3();
  for (let s = .05, k = 0; s < len; k++, s += r.range(.10, .17)) {
    const t = s / len; c.at(c.P, t, p); c.at(c.T, t, T); c.at(c.S, t, S); c.at(c.N, t, N); const a = (k & 1 ? 0 : Math.PI) + r.range(-.7, .7), ca = Math.cos(a), sa = Math.sin(a), R = r.range(.24, .40) * (1 - .6 * smooth(.8, 1, t));
    out.set(S[0] * ca + N[0] * sa + T[0] * .5, S[1] * ca + N[1] * sa + T[1] * .5 - .25, S[2] * ca + N[2] * sa + T[2] * .5); up.set(...T);
    fans.add(fanMatrix(p, out, up, R, r.range(-1.2, 1.2)), [p[0], p[1], p[2], .22], [ph - t * .7, 3, .95, r()], [...mix3(UTR[0], UTR[1], r()), 1]);
  }
}
