// Two cheap ways to thin the scene for a pass: a layer for small things that only the main camera (and its shadows) sees,
// and a second, coarser index range behind the full one in the same geometry.
export const DETAIL = 3;
const lite = []; let base = false;
const apply = on => { for (const [g, full, n] of lite) if (on) g.setDrawRange(full, n); else g.setDrawRange(0, full); };
/** Register a geometry whose index holds `full` entries followed by `n` entries of a light version. */
export function addLite(g, full, n) { lite.push([g, full, n]); if (base) g.setDrawRange(full, n); else g.setDrawRange(0, full); }
/** Which version ordinary passes draw (the low tier uses the light one everywhere). */
export function setBase(on) { base = on; apply(on); }
/** Run draw() with the light versions. */
export function withLite(draw) { if (base) return draw(); apply(true); try { draw(); } finally { apply(false); } }
export const detail = (...meshes) => { for (const m of meshes) m.layers.set(DETAIL); };
