// Hour of day and tannin level -> light colours, absorption, scattering. The only writer of these uniforms.
import * as THREE from 'three';
import { U } from './optics.js';
import { clamp, lerp, smooth } from './util.js';

const KEYS = [ // hour, key colour, key intensity, ambient, moon amount
  [0,    [.36, .57, 1.0], 1.10, .42, 1],
  [5.5,  [.38, .58, 1.0], 1.10, .42, 1],
  [6.6,  [1.0, .62, .40], 1.3, .42, .15],
  [8.2,  [1.0, .84, .66], 3.0, .75, 0],
  [11,   [1.0, .95, .86], 4.4, 1.0, 0],
  [16,   [1.0, .94, .84], 4.4, 1.0, 0],
  [18.2, [1.0, .72, .46], 2.6, .62, 0],
  [19.6, [1.0, .50, .32], 1.3, .42, .2],
  [20.8, [.38, .57, 1.0], 1.10, .42, 1],
  [24,   [.36, .57, 1.0], 1.10, .42, 1],
];
// absorption per dm for clear / tea / blackwater (blue dies first: dissolved humic matter)
const SIG = [[.0045, .0032, .0060], [.0060, .0135, .0400], [.0110, .0400, .1250]];

export function createDaylight(ctx) {
  const st = { hour: 13, tannin: .38, sunColor: new THREE.Color(), sunIntensity: 4, ambient: 1, moon: 0, day: 1, clockRate: 0 };
  function apply() {
    const h = ((st.hour % 24) + 24) % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(a[0], b[0], h);
    st.sunColor.setRGB(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t));
    st.sunIntensity = lerp(a[2], b[2], t); st.ambient = lerp(a[3], b[3], t); st.moon = lerp(a[4], b[4], t);
    st.day = clamp((st.sunIntensity - 1.1) / 3.1);
    const w = clamp(st.tannin) * 2, k = Math.min(1, Math.floor(w)), f = w - k, s = U.uSigma.value;
    s.set(lerp(SIG[k][0], SIG[k + 1][0], f), lerp(SIG[k][1], SIG[k + 1][1], f), lerp(SIG[k][2], SIG[k + 1][2], f));
    U.uScatterK.value = lerp(.006, .013, clamp(st.tannin));
    // colour of light scattered back by the water column itself
    const c = U.uScatterCol.value, g = st.sunIntensity * .004, tn = Math.pow(clamp(st.tannin), .35); // tea tint shows early
    c.setRGB(st.sunColor.r * lerp(.55, .62, st.tannin) * g, st.sunColor.g * lerp(.80, .34, tn) * g, st.sunColor.b * lerp(.74, .08, tn) * g);
    // the room fills shadows with cooler light than the lamps give: slightly at noon, clearly at dusk; by moonlight all light is one colour
    const warm = clamp((st.sunColor.r - st.sunColor.b) * 1.6) * (1 - st.moon); U.uAmbient.value.setRGB(1 - .22 * warm, 1, 1 + .42 * warm);
    if (ctx.sun) { ctx.sun.color.copy(st.sunColor); ctx.sun.intensity = st.sunIntensity; }
    ctx.scene.environmentIntensity = st.ambient * .55 * (1 + .25 * warm);
  }
  st.apply = apply;
  st.update = dt => { if (st.clockRate) st.hour = (st.hour + dt * st.clockRate) % 24; apply(); };
  return st;
}
