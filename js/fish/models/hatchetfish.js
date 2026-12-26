// Marbled hatchetfish, Carnegiella strigata. Proportions and marbling from docs/fish-a.md.
export function build(kit) {
  return {
    com: .40, tipY: .004,
    profile: [[0, .020, -.002], [.006, .025, -.030], [.03, .031, -.080], [.06, .036, -.132], [.1, .042, -.200], [.15, .051, -.264], [.2, .063, -.308], [.27, .079, -.341], [.33, .089, -.350], [.42, .098, -.338], [.5, .1, -.303], [.6, .099, -.243], [.7, .093, -.172], [.8, .057, -.097], [.88, .036, -.058], [.95, .037, -.049], [1, .046, -.052]],
    width: [[0, 0], [.008, .036], [.03, .060], [.07, .082], [.12, .098], [.2, .114], [.28, .120], [.42, .108], [.55, .084], [.7, .058], [.85, .038], [1, .028]],
    mid: [[0, .008], [.05, 0], [.15, .004], [.3, .016], [.55, .02], [.8, -.008], [1, -.002]],
    section: [[0, 2, 2.2, 1.8], [.06, 2, 2.4, 1.3], [.2, 1.9, 2.3, 1.02], [.5, 1.9, 2.1, 1.0], [.75, 2, 1.8, 1.15], [.92, 2.2, 1.8, 1.7], [1, 2.3, 1.8, 1.8]],
    mouth: { corner: [.032, -.034], lip: .0040, open: .24 }, operculum: { s: .232, y: -.055, r: .095 }, nostril: [.045, .024, .0030],
    seg: [52, 32],
    eye: { at: [.1, -.012], r: .0465, bulge: .40, pupil: .56, up: .02, iris: /* glsl */`
      float b = aqNoise(q * 9.), v = aqNoise(q * 4. + 3.), up = smoothstep(.25, .8, q.y); k.col = mix(vec3(.34, .26, .15), vec3(.12, .065, .022), up) * (.6 + .7 * b); k.nm = 582.; k.purity = .32; k.guanine = .55 * (.5 + .7 * v) * (1. - .8 * up);
      float o = smoothstep(.70, .84, rho); k.col = mix(k.col, vec3(.07, .045, .022), o * .85); k.guanine *= 1. - .75 * o;` },
    scales: { rows: 17, len: .035, from: .23, to: 1.0, relief: .0006, edge: .10, tilt: .12, taper: .5 },
    glsl: kit.line('gold', [[.22, .036], [.4, .031], [.6, .019], [.78, .003], [.97, .002]]) + kit.band('lat', [[.23, .024, .012], [.33, .024, .006], [.45, .020, -.006], [.6, .008, -.018], [.8, -.006, -.026], [1.02, -.006, -.030]], .05)
      + kit.line('cheekBar', [[.075, -.066], [.11, -.092], [.15, -.094], [.2, -.072], [.245, -.030]]) + kit.line('cheek2', [[.055, -.055], [.09, -.076], [.13, -.076]])
      + kit.line('chest1', [[.215, -.120], [.225, -.160], [.185, -.215], [.170, -.275], [.180, -.305]]) + kit.line('chest2', [[.40, -.060], [.375, -.130], [.315, -.190], [.265, -.245], [.225, -.318]]) + kit.line('chest0', [[.15, -.125], [.125, -.17], [.11, -.215]])
      + kit.poly('wedge', [[.40, .0], [.60, -.012], [.78, -.026], [.70, -.065], [.63, -.115], [.575, -.185], [.545, -.225], [.50, -.175], [.445, -.10]]) + kit.line('arm', [[.52, -.15], [.50, -.21], [.44, -.27], [.39, -.32]])
      + kit.line('keel', [[.10, -.215], [.15, -.270], [.2, -.314], [.27, -.346], [.33, -.354], [.42, -.340], [.5, -.300], [.6, -.236], [.7, -.163], [.8, -.090], [.9, -.054], [1, -.05]]),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 16., .011); float id, head = 1. - smoothstep(.2, .25, p.s);
      k.col = vec3(.44, .36, .24); k.trans = .7; k.rough = .42;
      // olive brown back with large, dark-rimmed scales
      float ge = gold(q), bk = smoothstep(.018, .034, q.y + .03 * smoothstep(.4, .85, p.s)); vec3 olive = mix(vec3(.120, .080, .032), vec3(.045, .029, .013), smoothstep(.80, 1., p.yn));
      tint(k, olive, bk); scaleTone(k, p, .14 * bk); scaleRim(k, p, vec3(.030, .018, .008), .26, .85 * bk); irid(k, 566., .40, .045 + .075 * p.sid, bk);
      // silver chest: broad sheets of guanine broken into facets
      float ch = 1. - smoothstep(-.03, .015, q.y), fac = aqNoise(q * vec2(34., 46.) + 2. * aqNoise(q * 12.)), grain = .7 + .5 * aqNoise(q * 230.); tint(k, vec3(.40, .335, .245), ch); irid(k, mix(545., 598., aqNoise(q * 14. + 5.)), .16, (.20 + .62 * smoothstep(.25, .75, fac)) * grain, ch); k.height += .0008 * fac * ch; scaleRim(k, p, vec3(.22, .16, .10), .2, .4 * ch);
      tint(k, vec3(.52, .24, .15), .45 * ell(w, vec2(.42, -.20), vec2(.075, .09), .05)); 
      // marbling. d = pigment density: packed cells in the middle of each bar, single cells at its edge
      float d = 0.; float vw = .8 + .5 * aqNoise(q * 9. + 2.);
      d = max(d, sdMask(chest2(w) - .017 * vw, .017)); d = max(d, .85 * sdMask(chest1(w) - .007 * vw, .012)); d = max(d, .7 * sdMask(chest0(w) - .006 * vw, .012)); d = max(d, sdMask(wedge(w) + .004, .018) * (.72 + .45 * aqNoise(q * 13. + 8.))); d = max(d, sdMask(arm(w) - .015 * vw, .015)); d = max(d, sdMask(keel(q) - .010, .010) * smoothstep(.06, .16, p.s)); d = max(d, .85 * sdMask(cheekBar(w) - .0055, .006)); d = max(d, .7 * sdMask(cheek2(w) - .004, .005)); d = max(d, .30 * ell(w, vec2(.27, -.13), vec2(.055, .05), .03));
      float c1 = spots(q, .0078, vec2(.0016, .0034), 1., d * 1.25, .0008, id), c2 = spots(q + 5.3, .0052, vec2(.0009, .0021), 1., d * 1.2 + .03 * ch, .0006, id), solid = smoothstep(.60, .95, d + .25 * fb(q, 50.));
      vec3 br = mix(vec3(.060, .030, .012), vec3(.022, .012, .006), aqFbm(q * 45.)); tint(k, br * 2.2, d * .55); k.guanine *= 1. - .45 * d; ink(k, br, max(max(c1, c2) * .92, solid * .85)); nightFade(k, .35 * d);
      // lateral stripe: gold over near black
      float dl = lat(q + vec2(0., fb(q, 40.) * .004), .0035); ink(k, vec3(.014, .008, .005), dl * .96); float gl = exp(-pow(ge / .0085, 2.)) * smoothstep(.2, .27, p.s) * smoothstep(1.0, .93, p.s) * (1. - dl); tint(k, vec3(.55, .37, .075), gl * .85); irid(k, 569., .60, .50 * (.6 + .6 * grain) * (.7 + .5 * p.sid), gl);
      // head: brown crown, silvery cheek, green glint behind the eye
      tint(k, vec3(.10, .062, .028), head * smoothstep(-.004, .026, q.y + .008 * fb(q, 30.)) * .85); float gi = ell(w, vec2(.205, -.022), vec2(.032, .038), .02); irid(k, 506., .45, .50 * smoothstep(.35, .8, aqNoise(q * vec2(50., 80.))), gi * .8); tint(k, vec3(.075, .050, .030), .85 * smoothstep(.030, .008, p.s + .3 * abs(q.y + .012)));
      float mel = max(spots(q, .0062, vec2(.0006, .0014), 1., .7, .0006, id), spots(q + 9., .0040, vec2(.0004, .0009), 1., .6, .0005, id)); k.col *= 1. - .6 * mel * max(bk, head * .6);
      float te = smoothstep(.955, 1.0, p.s + .006 * n2(q, 50.)), ry = abs(fract(q.y * 86. + .12 * n2(q, 60.)) - .5) * 2.; ink(k, mix(vec3(.030, .018, .008), vec3(.17, .125, .060), ry * smoothstep(.98, 1.03, p.s)), .92 * te);
    }`,
    fins: {
      dorsal: { base: [.70, .80], edge: [[.772, .182], [.808, .188], [.845, .150], [.868, .098]], curve: [.05, .08], rays: 11, spines: 1, col: '#c9b27a', rayCol: '#6e5228', op: .06, rayOp: .50, thick: .0024, ragged: .05, seg: [9, 7], fade: .3 },
      anal: { base: [.56, .93], edge: [[.650, -.300], [.685, -.300], [.74, -.255], [.82, -.188], [.90, -.130], [.965, -.082]], curve: [-.05, -.05], rays: 29, spines: 1, col: '#d2c496', rayCol: '#8a744c', op: .05, rayOp: .42, thick: .0022, ragged: .05, seg: [18, 6], fade: .35 },
      caudal: { baseCol: '#4a3418', edge: [[1.262, .158], [1.262, .118], [1.19, .062], [1.10, .004], [1.19, -.052], [1.268, -.098], [1.275, -.136]], curve: [.07, -.07], rays: 19, col: '#d4c698', rayCol: '#6f5c38', op: .06, rayOp: .42, thick: .0022, ragged: .04, branch: [.3, .62], seg: [22, 9], fade: .35, flesh: .95 },
      pelvic: { base: [[.49, -.295], [.505, -.29]], edge: [[.525, -.325], [.535, -.318], [.53, -.302]], rays: 5, col: '#c9b98a', op: .12, rayOp: .3, seg: [3, 3] },
      pectoral: { base: [[.222, -.028], [.248, -.070]], edge: [[.640, .050, 0], [.625, .030, .12], [.56, .000, .3], [.47, -.035, .55], [.40, -.066, .8], [.35, -.084, 1]], curve: [.16, .06], rays: 11, spines: 1, thick: .0034, col: '#b49a68', rayCol: '#5f4522', op: .30, rayOp: .80, flesh: .3, fade: .25, ragged: .03, seg: [10, 10], pose: { out: 58, fold: 30, swing: 22, twist: 12, splay: 22, phase: 0 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){ float id;
      if (f.fin == PECTORAL) { float l = smoothstep(.16, .0, f.a); k.col = mix(k.col, vec3(.050, .028, .010), l * .85); k.alpha = max(k.alpha, l * .75); k.guanine = .15 * f.ray; k.nm = 580.; k.purity = .4; }
      if (f.fin == CAUDAL) { float s = ell(f.q, vec2(1.035, .040), vec2(.022, .0055), .003) + ell(f.q, vec2(1.035, -.038), vec2(.022, .0055), .003); k.col = mix(k.col, vec3(.85, .78, .50), sat(s)); k.alpha = max(k.alpha, s * .95); float b = smoothstep(1.125, 1.045, f.q.x + .020 * n2(f.q, 60.)) * mix(.45, 1., f.ray) * (1. - sat(s)); k.col = mix(k.col, vec3(.035, .021, .009), b); k.alpha = max(k.alpha, b * .95); }
      if (f.fin == DORSAL) { float b = f.ray * step(.45, fract(f.r * 7. + aqHash(vec2(f.rid)))) ; k.col = mix(k.col, vec3(.04, .022, .008), b * .75); float bs = smoothstep(.22, .0, f.r); k.col = mix(k.col, vec3(.025, .014, .006), bs); k.alpha = max(k.alpha, bs * .85); }
      if (f.fin == ANAL) { float bs = smoothstep(.10, .0, f.r); k.col = mix(k.col, vec3(.03, .016, .007), bs); k.alpha = max(k.alpha, bs * .8); }
    }`,
    variety: 2,
    look: { nightPale: '#8a7c66', clear: .42, clearRough: .22, plateTilt: .5, plateRough: .42, plateGain: .66, trans: .45, flesh: '#ffe0c8', matte: .9 },
    vary: { hue: 14, warp: .020, tone: .22, scars: .05 },
    swim: { env: [.004, -.05, .13], wave: 1.2, pivot: .55, bend: .85, lag: 1, ripple: 1, fold: .4 },
  };
}
