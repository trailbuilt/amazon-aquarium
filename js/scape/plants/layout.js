// Planting plan: tall at the back and flanks, low toward the front, open sand in the centre.
// Anchors come from hardscape's ctx.plantZones ({x, z, r, kind: tall|mid|fore}) when present; the fixed list fills the flanks.
const SOLO = [[-10.8, -3.4, .9, 'tall'], [-2.4, -3.8, .8, 'tall'], [4.0, -3.8, .9, 'tall'], [7.4, -3.7, .8, 'tall'], [10.8, -3.2, .8, 'tall'], [-7.6, -1.6, .8, 'mid'], [-10.6, .4, .7, 'mid'], [2.6, -1.8, .7, 'mid'], [5.4, -1.8, .7, 'mid'], [10.1, -1.6, .8, 'mid'], [9.9, 1.2, .8, 'mid'], [-8.8, 2.7, 1, 'fore'], [8.6, 2.8, 1.1, 'fore']].map(([x, z, r, kind]) => ({ x, z, r, kind }));

export function layout(ctx, env, r) {
  const zones = (ctx.plantZones?.length ? ctx.plantZones : SOLO), rosettes = [], lawns = [], stands = [], used = [];
  const fits = (p, need) => { for (let i = 0; i < 16; i++) { if (env.clear(p.x, p.z, .6) > need && Math.abs(p.z) < 4.2 && Math.abs(p.x) < 11.5) return true; const g = env.grad(p.x, env.sand(p.x, p.z) + .6, p.z), m = Math.hypot(g[0], g[2]) || 1; p.x += g[0] / m * .2; p.z += g[2] / m * .2; } return false; };
  const put = p => { const own = p.size * (p.type === 'low' ? .30 : .20); if (!fits(p, .28) || used.some(u => Math.hypot(u.x - p.x, u.z - p.z) < own + u.own)) return; used.push({ ...p, own }); rosettes.push(p); };
  let tall = 0, mid = 0;
  for (const z of zones) {
    const flank = Math.abs(z.x) / 11.5;
    if (z.kind === 'tall') { tall++; if (tall % 3 === 0 && flank < .8) put({ type: 'sword', x: z.x, z: z.z + .2, size: 4.8, leaves: 34 }); else stands.push({ x: z.x, z: z.z, rx: z.r * (.85 + flank * .4), rz: z.r * .8, stems: Math.round(9 + 11 * z.r * (.5 + flank)), len: 6.4 + 2.6 * flank }); }
    else if (z.kind === 'mid') { mid++; if (flank < .7 && z.z > 0) put({ type: 'low', x: z.x, z: z.z, size: 1.0 + flank * .7, leaves: 11 }); else put(mid % 3 === 2 ? { type: 'red', x: z.x, z: z.z, size: 2.9, leaves: 34 } : { type: 'sword', x: z.x, z: z.z, size: 3.5 + flank * 1.3, leaves: 32 }); }
    else if (flank > .3) lawns.push({ x: z.x, z: z.z, rx: z.r * 1.7, rz: z.r * .95, tufts: Math.round(95 * z.r) });
  }
  for (const p of [
    { type: 'sword', x: 8.5, z: -2.6, size: 5.0, leaves: 36 }, { type: 'sword', x: -8.4, z: -2.4, size: 4.7, leaves: 34 }, { type: 'sword', x: 11, z: -.4, size: 4.2, leaves: 30 }, { type: 'sword', x: -11, z: -1.4, size: 4.4, leaves: 30 },
    { type: 'red', x: 7.2, z: .1, size: 2.6, leaves: 30 }, { type: 'red', x: -9.7, z: 1.5, size: 2.4, leaves: 28 }, { type: 'red', x: 11.2, z: 2.3, size: 2.2, leaves: 24 },
    { type: 'low', x: 8.4, z: 1.5, size: 1.6, leaves: 14 }, { type: 'low', x: -7.0, z: 1.9, size: 1.5, leaves: 13 }, { type: 'low', x: 5.9, z: .7, size: 1.25, leaves: 11 }, { type: 'low', x: -10.6, z: 2.6, size: 1.3, leaves: 11 },
  ]) put({ ...p, x: p.x + r.range(-.2, .2) });
  lawns.push({ x: -10.2, z: 3.4, rx: 1.7, rz: .9, tufts: 95 }, { x: 10.6, z: 3.5, rx: 1.5, rz: .8, tufts: 80 }, { x: 5.2, z: 1.9, rx: 1.3, rz: .55, tufts: 34, tall: .55 });
  const strands = [{ x: -4.3, z: -1.4, az: .4, len: 3.6 }, { x: 4.6, z: -1.8, az: 2.6, len: 3.4 }, { x: 7.6, z: 1.2, az: 3.6, len: 2.6 }];
  return { rosettes, lawns, stands, strands };
}
