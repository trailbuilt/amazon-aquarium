// Starlight bristlenose, Ancistrus dolichopterus. Proportions from docs/fish-b.md section 4. Only the male has the bush of tentacles.
export function build(kit) {
  const { lerp, smooth } = kit;
  const paint = /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.sk, w = wob(p.q, 24., .005); float id, id2, head = 1. - smoothstep(.27, .33, p.s), belly = smoothstep(.70, .80, p.v + .02 * n2(q, 18.)) * smoothstep(.97, .86, p.s), bare = smoothstep(.055, .02, p.s) * (1. - belly);
      vec3 dark = vec3(.034, .0225, .0135); k.col = dark * (.72 + .75 * aqFbm(q * 9.)) * (.8 + .4 * aqFbm(q * 40. + 3.)); k.trans = .18; k.rough = .52; k.height *= 1. - belly; k.cavity = mix(k.cavity, 1., belly);
      float mott = smoothstep(.1, .55, fb(p.q * vec2(1., .5), 6.5)); tint(k, vec3(.070, .046, .027), mott * .55);
      // bony plates: overlapping, a rough edge and a keel along the middle of each row
      float edge = p.sm * smoothstep(.70, .97, p.sf), keel = p.sm * exp(-pow(p.sr / .16, 2.)) * smoothstep(.1, .6, p.sf); k.col *= 1. - .45 * p.sm * smoothstep(.22, .0, p.sf); tint(k, vec3(.075, .060, .044), (edge * .45 + keel * .25) * (1. - belly));
      k.height += keel * .0011 * (1. - belly); float tooth = aqNoise(q * vec2(260., 180.)); k.height += (1. - belly) * p.sm * .00045 * smoothstep(.55, .85, tooth); k.col *= .86 + .28 * aqNoise(q * 200.);
      // head shield: grain, sutures, bare soft snout
      k.height += head * (1. - belly) * (.0016 * fb(q, 17.) + .0005 * smoothstep(.45, .8, aqNoise(q * 150.))); k.cavity *= 1. - .35 * head * smoothstep(.2, .6, fb(q + 3., 30.)); tint(k, vec3(.045, .036, .029), bare * .7);
      // star spots: fine and dense on the head, about one to a plate behind
      float sh = spots(q, .0190, vec2(.0014, .0040), .85, .80, .0011, id) * smoothstep(.30, .36, .66 - p.s), sb = spots(q + 3., .034, vec2(.0026, .0064), .9, .80, .0018, id2) * smoothstep(.29, .35, p.s); float sp = max(sh, sb * .92) * (1. - belly);
      tint(k, mix(vec3(.30, .25, .16), vec3(.52, .48, .37), mix(id, id2, step(.33, p.s))), sp * .85); k.height += sp * .0005; k.trans = mix(k.trans, .5, sp);
      // belly: bare, grey and wrinkled
      tint(k, vec3(.215, .180, .145) * (.75 + .5 * aqFbm(q * 26.)), belly * .95); k.height += belly * .0010 * fb(q * vec2(2.2, 1.), 22.); k.rough = mix(k.rough, .46, belly);
      irid(k, 560., .1, .045, (1. - belly) * aqFbm(q * 30.));
    }`;
  const finPaint = /* glsl */`void finPaint(Fp f, inout FinSkin k){
      float id, d = f.r * f.len; vec2 q = f.q; bool pair = f.fin == PECTORAL || f.fin == PELVIC;
      vec3 web = vec3(.030, .024, .019) * (.7 + .7 * aqFbm(q * 22.)); k.col = mix(web, vec3(.048, .037, .027), f.ray); k.alpha = mix(.93, .985, f.ray); if (f.r > .6) k.alpha *= mix(1., .92, 1. - f.ray);
      // pale spots sit in rows, mostly on the rays
      float s = spots(vec2(q.x + .3 * q.y, q.y), pair ? .034 : .037, vec2(.0028, .0068), .8, .82, .0020, id); if (f.fin == ADIPOSE || f.fin == ANAL) s *= .5; k.col = mix(k.col, vec3(.44, .39, .27), s * mix(.70, .95, f.ray) * smoothstep(.03, .10, f.r));
      // white seam: widest at the front corner of the dorsal and at both corners of the tail
      float corner = f.fin == DORSAL ? smoothstep(.45, .0, f.a) : max(smoothstep(.22, .0, f.a), smoothstep(.78, 1., f.a)), wd = f.fin == DORSAL || f.fin == CAUDAL ? .010 + .030 * corner : (f.fin == ANAL || f.fin == ADIPOSE ? .008 : 0.);
      float seam = wd > 0. ? smoothstep(wd + .006, wd * .6, (1. - f.r) * f.len + .006 * n2(q, 40.)) : 0.; k.col = mix(k.col, vec3(.70, .69, .60), seam * .88); k.alpha = max(k.alpha, seam * .9);
      if (f.fin == PECTORAL || f.fin == PELVIC || f.fin == DORSAL) { float lead = smoothstep(.075, .03, f.a); k.col = mix(k.col, vec3(.070, .050, .032), lead * .8); k.alpha = max(k.alpha, lead * .98); }
      if (f.fin == CAUDAL) { float b = smoothstep(1.085, 1.03, q.x + .010 * n2(q, 40.)); k.col = mix(k.col, vec3(.026, .0205, .0155), b); k.alpha = mix(k.alpha, .98, b); }
    }`;

  function extras(male) {
    return b => {
      let h = 7; const R = () => (h = (h * 16807) % 2147483647) / 2147483647, sf = b.sf;
      // sucker disc: a wide thin lip around the mouth opening
      const S0 = .078, disc = (r0, r1, fn, o) => b.sheet((u, v) => { const r = lerp(r0, r1, u), a = v * Math.PI * 2; return fn(r, Math.cos(a), Math.sin(a), u); }, { nu: 6, nv: 36, mirror: false, flip: true, ...o });
      disc(.30, 1, (r, c, d, u) => { const w = 1 + .018 * Math.sin(d * 9 + c * 4) * r, x = c > 0 ? .046 : .062; return [S0 - c * x * r * w, -.0535 - .0042 * Math.sin(u * Math.PI) + .007 * u ** 5 + .0006 * Math.sin(r * 31 + d * 7), d * .070 * r * w]; }, { color: '#8a7764', tip: '#6d5e4f' });
      disc(0, 1, (r, c, d, u) => [S0 + .002 - c * .017 * r, -.0480 - .0060 * u * u, d * .0215 * r], { nu: 4, nv: 24, color: '#0a0605', tip: '#3a261d' });
      b.tube([[.092, -.050, .060], [.108, -.056, .074], [.120, -.055, .088]], { r: [.0044, .0012], sides: 5, seg: 4, color: '#6b5c4e', flex: .004 });
      if (male) {
        // one fleshy tentacle: wanders as it grows and splits in two, like a soft antler
        const V = (a, g, k) => a.map((x, i) => x + g[i] * k), unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
        const grow = (p, dir, len, r, depth, ph, base) => {
          const swirl = [(R() - .5) * .9, (R() - .35) * .7, (R() - .5) * 1.1], pts = [V(p, dir, depth ? 0 : -.007)]; let d = dir, q = p;
          for (let k = 0; k < 4; k++) { q = V(q, d, len / 4); pts.push(q); d = unit(V(V(d, swirl, .38), [R() - .5, R() - .3, R() - .5], .34)); }
          b.tube(pts, { r: [r, r * .5], sides: 5, seg: 6, color: depth ? '#55473a' : '#41362b', tip: depth ? '#8d7c64' : '#66573f', flex: len * (.10 + .10 * depth), phase: ph, at: base });
          if (depth < 2 && len > .034) for (const k of R() < .55 ? [2, 3] : [3]) { const g = unit(V(d, [R() - .5, R() - .2, (R() - .5) * 1.6], 1.5)); grow(pts[k], g, len * lerp(.40, .62, R()), r * .72, depth + 1, ph + k, base); } };
        for (let i = 0; i < 10; i++) { // along the snout margin
          const t = (i + .5) / 10, u = .004 + .050 * t ** 1.8, v = lerp(.05, .40, Math.min(1, t * 1.8)), p = sf.at(u, v), z = Math.min(1, p[2] / .10); grow(p, unit([-(1 - .6 * z) + .3 * (R() - .5), .10 + .55 * R(), z * 1.0 + .3 * (R() - .5)]), lerp(.036, .066, R()) * (1 - .3 * t), .0046, 0, i * 1.7, p[0]); }
        for (let i = 0; i < 9; i++) { // up the face to between the eyes, longest in the middle
          const t = i / 8, s = lerp(.020, .130, t), v = .04 + .20 * R() * (1 - .4 * t), p = sf.at(s, v), n = sf.normal(s, v); grow(p, unit([-.65 - .5 * R(), .45 + .5 * R(), n[2] * .7 + (R() - .35) * .7]), lerp(.070, .115, 1 - Math.abs(t - .45) * 1.4) * (1 - .25 * t), .0056, 0, i * 2.9 + 1, p[0]); }
      } else for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, p = sf.at(.003 + .03 * t * t, lerp(.08, .48, t)), z = p[2] / .1; b.tube([p, [p[0] - .012, p[1] + .004, p[2] + .010 * z], [p[0] - .020, p[1] + .010, p[2] + .016 * z]], { r: [.0034, .001], sides: 4, seg: 3, color: '#4a4035', tip: '#7d705a', flex: .002 }); }
      // hooked spines behind the cheek
      for (let i = 0; i < (male ? 7 : 3); i++) { const s = .222 + .008 * i, y = -.030 + .006 * (i % 3), { p, n } = b.skin(s, y), L = (male ? .046 : .02) * (.7 + .5 * R()); b.tube([p.map((x, k) => x - n[k] * .004), [p[0] + L * .45, p[1] + .001 * i, p[2] + L * .55], [p[0] + L * 1.0, p[1] + .002 * i, p[2] + L * .62]], { r: [.0034, .0009], sides: 4, seg: 5, color: '#6e4a22', tip: '#c9a46a' }); }
      // stout spine in front of the adipose fin
      { const y = sf.top(.86); b.tube([[.855, y - .006, 0], [.885, y + .018, 0], [.914, y + .033, 0]], { r: [.0062, .0020], sides: 5, seg: 4, color: '#3a2c20', tip: '#7a644a', mirror: false }); }
    };
  }

  const spec = male => ({
    com: .42,
    profile: [[0, -.006, -.020], [.006, .002, -.034], [.02, .018, -.042], [.05, .044, -.046], [.08, .068, -.048], [.14, .094, -.051], [.2, .111, -.053], [.28, .125, -.053], [.36, .131, -.052], [.45, .126, -.051], [.55, .111, -.051], [.65, .094, -.051], [.75, .072, -.052], [.83, .057, -.053], [.9, .053, -.055], [.95, .058, -.058], [1, .063, -.062]],
    bluntWidth: true,
    width: [[0, .110], [.012, .150], [.03, .182], [.06, .218], [.12, .268], [.2, .302], [.27, .312], [.33, .290], [.42, .252], [.5, .226], [.65, .160], [.8, .096], [.92, .058], [1, .042]].map(([s, w]) => [s, w * (male ? 1 : .94)]),
    mid: [[0, -.012], [.05, -.018], [.12, -.022], [.28, -.028], [.5, -.024], [.75, -.008], [1, 0]],
    section: [[0, 2, 2.2, 3], [.1, 2, 2.2, 4.4], [.28, 2, 2.05, 5], [.5, 2.1, 1.9, 4.6], [.75, 2.4, 1.9, 3.2], [1, 2.4, 2, 2.2]],
    shape(p, s) { // brow ridges over the eyes, a shallow dip between them, and cheeks that swell behind
      const d = Math.hypot((s - .200) / .045, (p[1] - .082) / .030), e = Math.exp(-d * d); p[1] += .010 * e; p[2] += .009 * e; p[1] -= .006 * smooth(.02, .09, p[1]) * Math.exp(-(((s - .19) / .06) ** 2)) * Math.exp(-((p[2] / .035) ** 2));
      p[2] *= 1 + .045 * Math.exp(-(((s - .235) / .04) ** 2)) * smooth(.05, -.02, p[1]); },
    mouth: false, operculum: false, nostril: [.128, .084, .0048],
    seg: [56, 32], segLow: [26, 16],
    eye: { at: [.200, .086], r: .0245, bulge: .55, pupil: .56, up: .55, iris: /* glsl */`
      float n = aqNoise(q * 7.); k.col = mix(vec3(.030, .022, .015), vec3(.075, .056, .036), n); k.nm = 575.; k.purity = .35; k.guanine = .05 + .14 * n;
      float flap = 1. - smoothstep(.90, 1.08, length((q - vec2(0., .42)) / vec2(.27, .46))); k.pupil *= 1. - flap; k.col *= 1. - .5 * smoothstep(.75, .95, rho); k.guanine *= 1. - .5 * smoothstep(.70, .95, rho); float g = exp(-pow((rho - .62) / .04, 2.)); k.col = mix(k.col, vec3(.20, .145, .075), g * .5);` },
    scales: { rows: 9, len: .040, from: .285, to: 1.02, taper: .45, relief: .0026, edge: .40, tilt: .06 },
    paint, finPaint, extras: extras(male),
    fins: {
      dorsal: { base: [.46, .73], edge: [[.612, .362], [.66, .362], [.72, .345], [.79, .305], [.845, .255], [.885, .20], [.89, .165]], curve: [.03, -.08], rays: 10, spines: 1, branch: [.3, .6], thick: .0060, segLen: .015, flesh: 0, ragged: .05, fade: 0, seg: [18, 8] },
      adipose: { base: [.862, .915], edge: [[.914, .086], [.934, .078], [.935, .066]], rays: 3, spines: 1, foldW: () => 0, thick: .006, flesh: 0, ragged: .02, fade: 0, seg: [4, 4] },
      anal: { base: [.70, .735], edge: [[.760, -.094], [.785, -.090], [.795, -.074]], rays: 5, spines: 1, foldW: () => .2, thick: .004, flesh: 0, ragged: .04, fade: 0, seg: [4, 4] },
      caudal: { edge: [[1.185, .222], [1.190, .150], [1.205, .07], [1.225, -.01], [1.26, -.09], [1.325, -.160]], curve: [.08, -.06], rays: 16, spines: 1, branch: [.28, .55], thick: .0058, segLen: .015, flesh: 0, ragged: .05, fade: 0, seg: [18, 8] },
      pectoral: { base: [[.268, -.034], [.318, -.040]], edge: [[.505, -.262], [.545, -.225], [.560, -.175], [.545, -.125], [.505, -.085], [.455, -.062]], curve: [.05, -.03], rays: 7, spines: 1, branch: [.3, .6], thick: .0092, segLen: .016, flesh: 0, ragged: .05, fade: 0, sink: .02, cup: .02, seg: [14, 7], pose: { out: 16, fold: 4, swing: 12, twist: 6, splay: 66 } },
      pelvic: { base: [[.500, -.036], [.540, -.040]], edge: [[.712, -.200], [.742, -.165], [.748, -.125], [.725, -.090], [.685, -.066]], curve: [.05, -.03], flex: .03, rays: 6, spines: 1, branch: [.3, .6], thick: .0078, segLen: .016, flesh: 0, ragged: .05, fade: 0, sink: .02, cup: .015, seg: [12, 6], pose: { out: 12, fold: 3, swing: 8, twist: 5, splay: 66 } },
    },
    finShadow: true, variety: 2,
    look: { flesh: '#d8b090', clear: .10, clearRough: .34, plateTilt: .4, plateRough: .55, plateGain: .5, trans: .3, finTrans: .35, finBump: .7 },
    vary: { hue: 4, warp: .003, tone: .28, scars: 0 },
    swim: { env: [.02, -.04, .13], wave: .85, pivot: .34, bend: 1.0, ripple: .5, fold: 1.5, breathe: .4 },
  });
  return { variants: { m: spec(true), f: spec(false) } };
}
