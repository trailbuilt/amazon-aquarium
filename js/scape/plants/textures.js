// Plant surface maps. Painted once on the GPU as masks and heights (not colours), so one map serves every age and tint.
import { GLSL_NOISE, makeCanvas, canvasTexture } from '../../core/util.js';
import { paint as paintMap } from '../../core/paint.js';

const paint = (renderer, w, h, body) => paintMap(renderer, w, h, GLSL_NOISE + body);

// Atlas: 4 columns. 0-2 sword blades, 3 grass-like blade. Local coords p = (u -1..1 across, v 0..1 base to tip).
const BLADE = /* glsl */`
  float ln(float d, float w){ return exp(-d * d / (w * w)); }
  vec2 cellP(vec2 i){ return vec2(aqHash(i), aqHash(i + 41.7)); }
  float veins(vec2 p, float col, out float mid, out float bulge){
    float u = p.x, v = p.y, open = smoothstep(-.02, .24, v), au = abs(u), sd = sign(u);
    if (col > 2.5) { mid = ln(u, .16); bulge = .5 + .5 * sin(u * 22.); return mid * .8; }
    mid = ln(u, mix(.075, .022, v));
    float j = (aqNoise(vec2(v * 5. + col * 9., sd * 3.)) - .5) * .05;
    float a = (.29 + .02 * col + j) * open, b = (.60 + .015 * col + j * .8) * open, c = .87 * open;
    float lat = ln(au - a, .016) * .9 + ln(au - b, .013) * .75 + ln(au - c, .010) * .4;
    // ladder veins: oblique, each strip between two parallels has its own spacing and jitter
    float k = au < a ? 0. : au < b ? 1. : 2., lo = k < .5 ? 0. : k < 1.5 ? a : b, hi = k < .5 ? a : k < 1.5 ? b : 1.;
    float q = clamp((au - lo) / max(hi - lo, .01), 0., 1.), row = v * (30. + k * 9.) - q * (.75 - k * .12) + sd * .23 + k * .37;
    float id = floor(row), f = row - id, jj = aqHash(vec2(id + k * 71., sd + col * 13.)) * .55 + .22 + sin(q * 5. + id * 2.) * .07;
    float on = step(.14, aqHash(vec2(id * 3.1 + k, sd * 7. + col))), cr = ln(f - jj, .042) * on * smoothstep(0., .1, v);
    float net = ln(fract(row * 2.7 + aqNoise(p * vec2(9., 60.)) * 1.3) - .5, .09) * .3;
    bulge = (1. - ln(f - jj, .22)) * sin(q * 3.1416) + aqNoise(p * vec2(8., 40.) + col * 5.) * .3;
    return clamp(mid + lat + cr * .5 + net * .5 + ln(fract(au * 21. + aqNoise(p * vec2(3., 8.)) * .3) - .5, .13) * .10, 0., 1.);
  }
  vec2 loc(vec2 uv, out float col){ float x = uv.x * 4.; col = clamp(floor(x), 0., 3.); return vec2((x - col - .5) / .47, uv.y); }`;

export function bladeMaps(renderer, size) {
  const w = size, h = size;
  const mask = paint(renderer, w, h, `${BLADE}
    void main(){ float col, mid, bl; vec2 p = loc(vUv, col); float ve = veins(p, col, mid, bl);
      vec2 q = p * vec2(1., 10.) + col * 37.;
      float mott = aqFbm(q * 2.6) * .6 + aqNoise(q * 26.) * .22 + aqNoise(q * 70.) * .18;
      float ed = smoothstep(.55, 1.05, abs(p.x) + (aqFbm(q * 2.) - .5) * .5), tip = smoothstep(.55, 1.02, p.y + (aqFbm(q * 1.7 + 9.) - .5) * .3);
      float nec = clamp(aqFbm(q * 1.35 + 60.) * .85 + max(ed * .30, tip * .42) - .10 - mid * .15, 0., 1.);
      vec2 c = p * vec2(13., 130.) + col * 11. + (vec2(aqNoise(p * vec2(30., 300.)), aqNoise(p * vec2(30., 300.) + 50.)) - .5) * .7; float al = 0.; // algae: small dark tufts, thicker toward the margin
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = floor(c) + vec2(i, j); float r = aqHash(g + 5.); al = max(al, (1. - smoothstep(.05, .50 * r * r + .10, length(g + cellP(g) - c))) * r); }
      al *= smoothstep(.34, .72, aqFbm(q * 1.6 + 21.) + ed * .12);
      gl_FragColor = vec4(ve, mott, nec, al); }`);
  const nrm = paint(renderer, w, h, `${BLADE}
    float H(vec2 p, float col){ float mid, bl; float ve = veins(p, col, mid, bl); return col > 2.5 ? -mid * .004 : -mid * .010 - (ve - mid) * .0026 + bl * .0026 + (aqFbm(p * vec2(3., 30.)) - .5) * .008; }
    void main(){ float col; vec2 p = loc(vUv, col); vec2 dim = col > 2.5 ? vec2(.012, .6) : vec2(.23, 2.7), e = vec2(1. / ${w.toFixed(1)} * 4. / .47, 1. / ${h.toFixed(1)});
      float hx = H(p + vec2(e.x, 0.), col) - H(p - vec2(e.x, 0.), col), hy = H(p + vec2(0., e.y), col) - H(p - vec2(0., e.y), col);
      vec3 n = normalize(vec3(-hx / (2. * e.x * dim.x), -hy / (2. * e.y * dim.y), 1.));
      vec2 c = p * vec2(2.6, 15.) + col * 23. + 3.; float ho = 0.; // chewed / rotted holes: field value = how old the leaf must be
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = floor(c) + vec2(i, j), d = g + .2 + .6 * cellP(g) - c; float r = aqHash(g + 77.); d *= mix(vec2(1.), vec2(1.7, .8), aqHash(g + 3.));
        ho = max(ho, clamp(1.25 - length(d) / (.18 + .30 * aqHash(g + 9.)) - (aqNoise(c * 7.) - .5) * .5, 0., 1.) * r * r); }
      gl_FragColor = vec4(n * .5 + .5, ho); }`);
  return { mask, nrm };
}

// Floating leaves, 2 x 2 atlas: Limnobium top, Limnobium spongy underside, Salvinia top (hair rows), Salvinia underside.
const FLOAT = /* glsl */`
  float ln(float d, float w){ return exp(-d * d / (w * w)); }
  vec2 vor(vec2 p){ vec2 i = floor(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y); float d = length(g + .15 + .7 * vec2(aqHash(g), aqHash(g + 31.)) - p); if (d < a) { b = a; a = d; } else b = min(b, d); } return vec2(a, b - a); }
  float hh(vec2 p, float k, out vec3 m){ float r = length(p), h; // m: vein, tissue, spots. One way out: Direct3D's compiler loses track of values returned from branches
    if (k < .5) { float v = 0.; for (int i = 0; i < 4; i++) { float o = float(i) * .27; float bow = o * sin((p.y * .5 + .5) * 3.1416) * 1.02; v += ln(abs(p.x) - bow, i == 0 ? .022 : .012) * (i == 0 ? .9 : .6); }
      vec2 ce = vor(p * 26.); float net = 1. - smoothstep(0., .16, ce.y); m = vec3(clamp(v + net * .22, 0., 1.), aqFbm(p * 5.), smoothstep(.62, .8, aqNoise(p * 17.) * aqNoise(p * 5. + 9.) * 1.6)); h = -v * .010 + ce.x * .0015 + aqFbm(p * 4.) * .012; }
    else if (k < 1.5) { float s = 1. - smoothstep(.35, .9, r + (aqNoise(p * 4.) - .5) * .2); vec2 ce = vor(p * mix(15., 11., s)); float w = 1. - smoothstep(.02, .20, ce.y); float v = ln(p.x, .03);
      m = vec3(clamp(w * .8 + v * .5, 0., 1.), s, aqNoise(p * 30.)); h = smoothstep(0., .45, ce.y) * .030 * (.35 + s) - v * .006; }
    else if (k < 2.5) { vec2 q = vec2(abs(p.x) * 9., p.y * 13. - abs(p.x) * 6.); q += (vec2(aqNoise(p * 9.), aqNoise(p * 9. + 30.)) - .5) * .8; vec2 c = fract(q) - .5; c += (vec2(aqHash(floor(q)), aqHash(floor(q) + 9.)) - .5) * .28; float d = length(c); float hair = 1. - smoothstep(.16, .40, d), v = ln(p.x, .04), rib = ln(c.y, .22);
      m = vec3(clamp(v + rib * .15, 0., 1.), aqFbm(p * 6.), hair); h = hair * .020 - v * .02 + rib * .003; }
    else { float v = ln(p.x, .05), f = aqNoise(p * vec2(60., 22.)); m = vec3(v, aqFbm(p * 7.), f); h = f * .008 + v * .012; }
    return h; }
  vec2 loc(vec2 uv, out float k){ vec2 g = floor(uv * 2.); k = g.x + g.y * 2.; return (fract(uv * 2.) - .5) / .47; }`;
export function floatMaps(renderer, size) {
  const mask = paint(renderer, size, size, `${FLOAT} void main(){ float k; vec2 p = loc(vUv, k); vec3 m; hh(p, k, m); float e = aqFbm(p * 2.3 + k * 9.) * .8 + smoothstep(.6, 1., length(p)) * .35; gl_FragColor = vec4(m, clamp(e, 0., 1.)); }`);
  const nrm = paint(renderer, size, size, `${FLOAT} void main(){ float k; vec2 p = loc(vUv, k); vec3 m; float e = 2. / ${size.toFixed(1)} / .47, s = k < 1.5 ? .22 : .085; float x = hh(p + vec2(e, 0.), k, m) - hh(p - vec2(e, 0.), k, m), y = hh(p + vec2(0., e), k, m) - hh(p - vec2(0., e), k, m); gl_FragColor = vec4(normalize(vec3(-x / (2. * e * s), -y / (2. * e * s), 1.)) * .5 + .5, 1.); }`);
  return { mask, nrm };
}

// Coverage atlases are drawn white on black (alphaMap reads green), so mips average coverage without colour fringes.
export const FAN = { ox: .5, oy: .47, r: .47 }; // disc centre and radius inside an atlas cell
export function fanMap(size, rng) {
  const c = makeCanvas(size), x = c.getContext('2d'), S = size / 2; x.fillStyle = '#000'; x.fillRect(0, 0, size, size); x.lineCap = 'round'; x.strokeStyle = '#fff';
  const seg = (ax, ay, bx, by, cx, cy, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(bx, by, cx, cy); x.stroke(); };
  for (let k = 0; k < 4; k++) {
    const X = (k & 1) * S, Y = (k >> 1) * S, R = S * FAN.r, ox = X + S * FAN.ox, oy = Y + S * (1 - FAN.oy); x.save(); x.beginPath(); x.rect(X + 1, Y + 1, S - 2, S - 2); x.clip();
    const fork = (px, py, a, len, w, d, bias) => {
      const a2 = a + rng.range(-.10, .10) + bias, ex = px + Math.sin(a2) * len, ey = py - Math.cos(a2) * len; seg(px, py, px + Math.sin(a) * len * .5, py - Math.cos(a) * len * .5, ex, ey, w);
      if (!d) return; const kids = d === 3 && rng() < .75 ? 3 : 2, sp = (k === 3 ? .60 : .40) + d * .035;
      for (let i = 0; i < kids; i++) { const o = (i - (kids - 1) / 2) * sp * (kids === 3 ? .85 : 1.15), rr = Math.hypot(ex - ox, ey - oy) / R; fork(ex, ey, a2 + o + rng.range(-.07, .07), Math.min(len * rng.range(.72, .95), Math.max(.05, (1 - rr) * .62) * R), w * .86, rr > .93 ? 0 : d - 1, 0); }
    };
    if (k < 3) { // Cabomba: petiole, then 5-7 primary divisions sweeping most of a circle
      const by = oy + R * .98, n = 5 + k % 3, cy = oy + R * .16; seg(ox, by, ox + rng.range(-4, 4), (by + cy) / 2, ox, cy, R * .036);
      for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) * 2 - 1 : 0; fork(ox, cy, t * 2.0, R * (.26 - .05 * Math.abs(t)), R * .020, 4, t * .06); }
    } else { // Utricularia: looser, thread-like divided leaf
      const by = oy + R * .98; seg(ox, by, ox, by - R * .2, ox, oy + R * .55, R * .016);
      for (let i = 0; i < 4; i++) fork(ox, oy + R * .55, (i / 3 * 2 - 1) * .85, R * .42, R * .010, 4, 0);
    }
    x.restore();
  }
  return canvasTexture(c, { srgb: false });
}
/** Hanging roots, 4 columns, v = 0 at the attachment: 0-1 Limnobium (white, hairy), 2 branched, 3 Salvinia "root" leaf. */
export function rootMap(w, h, rng) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), S = w / 4; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const mid = (k + .5) * S, hw = S * .47; x.save(); x.beginPath(); x.rect(k * S + 1, 0, S - 2, h); x.clip();
    const wob = [rng() * 6, rng() * 6], cx = y => mid + (Math.sin(y / h * 9 + wob[0]) * .05 + Math.sin(y / h * 23 + wob[1]) * .025) * hw;
    const hairs = (fx, y0, y1, n, len, lw, g) => { // soft down: random length, angle and curl, thinning in patches
      const k1 = rng() * 9, k2 = rng() * 9;
      for (let i = 0; i < n; i++) {
        const t = Math.pow(rng(), .9), y = y0 + (y1 - y0) * t, s = rng() < .5 ? -1 : 1, patch = .62 + .38 * Math.sin(t * 31 + k1) * Math.sin(t * 13 + k2 + s), L = len * (.15 + .85 * rng() ** 1.6) * patch * Math.min(1, t * 9 + .15) * (1 - t ** 3 * .75), a = rng.range(-.35, 1.15), q = rng.range(-.5, .5), X = fx(y);
        x.lineWidth = lw * rng.range(.5, 1.25); x.strokeStyle = `rgba(255,255,255,${g * rng.range(.35, 1)})`; x.beginPath(); x.moveTo(X, y); x.bezierCurveTo(X + s * L * .35, y + L * (a * .1 + q * .3), X + s * L * .7, y + L * (a * .6 - q * .4), X + s * L * (1 - Math.abs(a) * .25), y + L * a); x.stroke();
      } };
    const main = (fx, y0, y1, a, b) => { for (let y = y0; y < y1; y += 5) { x.lineWidth = a + (b - a) * (y - y0) / (y1 - y0); x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(fx(y), y); x.lineTo(fx(y + 6), y + 6); x.stroke(); } };
    const u = S / 256;
    if (k < 2) { main(cx, 0, h * .985, 8 * u, 2.4 * u); hairs(cx, h * .02, h * .985, k ? 3000 : 2300, hw * (k ? .62 : .95), 1.15 * u, .7); }
    else if (k === 2) { main(cx, 0, h * .98, 8 * u, 2.5 * u); hairs(cx, h * .03, h * .98, 1100, hw * .42, 1.05 * u, .65);
      for (let i = 0; i < 26; i++) { const y0 = h * rng.range(.08, .8), L = h * rng.range(.06, .16), s = rng() < .5 ? -1 : 1, bx = cx(y0), f = y => bx + s * hw * rng.range(.98, 1.02) * .78 * Math.pow((y - y0) / L, .6); main(f, y0, y0 + L, 3.2 * u, 1.4 * u); hairs(f, y0, y0 + L, 130, hw * .24, 1 * u, .6); } }
    else for (let i = 0; i < 9; i++) { const o = (i / 8 * 2 - 1) * .55 + rng.range(-.05, .05), e = h * rng.range(.72, .99), f = y => mid + o * hw * Math.pow(y / h, .55) + Math.sin(y / h * 14 + i * 2) * 5 * u; main(f, 0, e, 4.5 * u, 1.8 * u); hairs(f, h * .03, e, 420, hw * .36, 1.4 * u, .7); }
    x.restore();
  }
  const t = canvasTexture(c, { srgb: false }); t.flipY = false; t.needsUpdate = true; return t;
}
