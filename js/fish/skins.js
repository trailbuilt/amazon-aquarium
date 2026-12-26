// Finished skins: the maps the painter (paint.js) makes, stored as pictures by tools/bake-fish.mjs. Painting them in the browser means 36
// heavy shader programs, which Windows needs many seconds to compile. A skin is two opaque pictures: colours, and one grey area
// per remaining channel (alpha and data values would not survive an alpha channel or colour-reduced compression).
import * as THREE from 'three';
import INDEX from './skins/index.js';
import { VS, draw, link, mkRT } from './draw.js';

const AT_ONCE = 3, here = p => new URL(p, import.meta.url), dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), live = new URLSearchParams(location.search).has('paint'), // ?paint=1 paints everything here
   files = new Map(), open = new Map(); let queue = [], mat = null;
const RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, bitmap = src => createImageBitmap(src, RAW).catch(() => createImageBitmap(src));
const COMPOSE = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tCol, tDat; uniform vec4 uCol, uCh[4], uRoot; uniform vec2 uE;
float ch(vec4 r){ return r.z == 0. ? r.x : texture2D(tDat, clamp(r.xy + vUv * r.zw, r.xy + uE, r.xy + r.zw - uE)).r; } // an area of the grey picture, or one value for the whole map
void main(){ gl_FragColor = vec4(uCol.z > 0. ? texture2D(tCol, uCol.xy + vUv * uCol.zw).rgb : vec3(ch(uCh[0]), ch(uCh[1]), ch(uCh[2])), ch(uCh[3])); gl_FragColor = mix(gl_FragColor, gl_FragColor * gl_FragColor, uRoot); }`;

// The same source text gives the same skin. Checked on a development machine only: a model edited since the last bake is painted live there.
export const digest = texts => { let h = 2166136261; for (const t of texts) for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export const sources = name => ['./shape.js', './paint.js', `./models/${name.split('-')[0]}.js`];
const texts = new Map(), text = p => { if (!texts.has(p)) texts.set(p, fetch(here(p)).then(r => r.text())); return texts.get(p); };
async function fresh(name) { if (!dev) return true; const ok = digest(await Promise.all(sources(name).map(text))) === INDEX[name].src; if (!ok) console.warn(`The finished skin of ${name} is older than its model, so it is painted now. Run: node tools/bake-fish.mjs`); return ok; }

// Some hosts let a page show its own pictures but not fetch them, so there is a second way.
async function picture(file) {
  const url = here('./skins/' + file); try { const r = await fetch(url, { priority: 'low' }); if (r.ok) return await r.blob(); } catch {}
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url; await i.decode(); return i;
}
const get = file => { if (!files.has(file)) { const p = picture(file); p.catch(() => {}); files.set(file, p); } return files.get(file); };
/** Starts downloading. Call as early as possible; nothing is unpacked yet. */
export function fetchSkins(names = Object.keys(INDEX)) { for (const n of names) INDEX[n]?.files.forEach(get); }
export const hasSkin = name => !live && !!INDEX[name];
/** Resolves to true when this skin has to be painted here after all. */
export const unusable = name => hasSkin(name) ? Promise.all([fresh(name), ...INDEX[name].files.map(get)]).then(a => !a[0], () => true) : Promise.resolve(true);

// Unpacked pictures are large (up to 90 MB a species), so only a few wait at a time.
function unpack(name) { queue = queue.filter(n => n !== name); if (!open.has(name)) { const p = fresh(name).then(ok => ok && Promise.all(INDEX[name].files.map(async f => bitmap(await get(f))))); p.catch(() => {}); open.set(name, p); } return open.get(name); }
const pump = () => { while (queue.length && open.size < AT_ONCE) unpack(queue[0]); };
let linked = null; const composer = renderer => linked ||= (() => { // one small program puts every map together
  mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMPOSE, uniforms: { tCol: { value: null }, tDat: { value: null }, uCol: { value: new THREE.Vector4() }, uCh: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uRoot: { value: new THREE.Vector4() }, uE: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const rt = mkRT(4, 4, { mip: false }); return link(renderer, [mat], rt).then(() => rt.dispose());
})();
/** Unpacks skins ahead of loadSkin(), in the order given. */
export async function prepareSkins(renderer, names) { names = names.filter(hasSkin); fetchSkins(names); queue.push(...names); pump(); if (names.length) await composer(renderer); }
/** The maps of one skin as render targets, like paintSkin(), or null when they are missing, unreadable or out of date. */
export async function loadSkin(renderer, name, sizes) {
  if (!hasSkin(name)) return null; let pics; try { [pics] = await Promise.all([unpack(name), composer(renderer)]); } catch (e) { console.warn(`skin ${name}: ${e.message || e}`); }
  open.delete(name); INDEX[name].files.forEach(f => files.delete(f)); pump(); if (!pics) return null;
  const { maps, rows } = INDEX[name], tex = pics.map((p, i) => { const t = new THREE.Texture(p); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; return t; }), u = mat.uniforms, [C, D] = pics;
  [u.tCol.value, u.tDat.value] = tex; u.uE.value.set(.5 / D.width, .5 / D.height);
  const make = (list, w, h, layered) => { const rt = mkRT(w, h, { srgb: !!list[0].rgb, layers: layered ? list.length : 0 }); list.forEach((m, k) => {
    if (m.rgb) u.uCol.value.set(m.rgb[0] / C.width, m.rgb[1] / C.height, m.rgb[2] / C.width, m.rgb[3] / C.height); else u.uCol.value.set(0, 0, 0, 0);
    m.ch.forEach((c, i) => { u.uRoot.value.setComponent(i, c[4] ? 1 : 0); if (c.length) u.uCh.value[i].set(c[0] / D.width, c[1] / D.height, c[2] / D.width, c[3] / D.height); else u.uCh.value[i].set(c / 255, 0, 0, 0); }); draw(renderer, mat, rt, { layer: k, clear: false }); }); return rt; };
  const { body: b, fins: f, eye: e } = sizes, out = { rows, body: [make(maps.body0, b[0], b[0] >> 1, true), make(maps.body1, b[1], b[1] >> 1), make(maps.body2, b[2], b[2] >> 1, true)], eye: [make(maps.eye0, e, e), make(maps.eye1, e, e)], fins: [make(maps.fins0, f[0], f[0] >> 1), make(maps.fins1, f[1], f[1] >> 1)] };
  tex.forEach(t => t.dispose()); pics.forEach(p => p.close()); return out;
}
