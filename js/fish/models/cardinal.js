// Cardinal tetra, Paracheirodon axelrodi. Proportions and colour regions from docs/fish-a.md.
export function build(kit) {
  return {
    com: .44,
    profile: [[0, -.005, -.025], [.006, .012, -.034], [.03, .034, -.052], [.08, .06, -.072], [.15, .08, -.1], [.22, .1, -.124], [.32, .122, -.146], [.42, .135, -.155], [.48, .136, -.154], [.58, .115, -.145], [.66, .095, -.129], [.75, .072, -.098], [.83, .056, -.064], [.92, .046, -.05], [1, .048, -.052]],
    width: [[0, 0], [.008, .034], [.03, .055], [.08, .083], [.15, .108], [.24, .124], [.32, .125], [.45, .114], [.6, .088], [.75, .06], [.88, .042], [1, .03]],
    mid: [[0, -.015], [.1, -.012], [.3, -.02], [.6, -.012], [1, -.002]],
    section: [[0, 2, 2.1, 2.1], [.12, 2.2, 2.2, 2], [.3, 2.35, 1.9, 1.9], [.55, 2.4, 1.75, 1.6], [1, 2.3, 1.8, 1.8]],
    mouth: { corner: [.040, -.034], lip: .0028, open: .55 }, operculum: { s: .232, y: -.03, r: .085 }, nostril: [.042, .018, .0030],
    seg: [48, 28],
    eye: { at: [.1, -.008], r: .0465, bulge: .42, pupil: .6, up: .05, iris: /* glsl */`
      float up = smoothstep(-.05, .5, q.y), sh = smoothstep(.62, .92, q.y), lo = smoothstep(-.25, -.85, q.y);
      k.col = mix(vec3(.16, .17, .12), vec3(.01, .12, .17), up); k.nm = mix(560., 487., smoothstep(-.1, .25, q.y)); k.purity = mix(.12, .95, smoothstep(-.05, .3, q.y)); k.guanine = mix(.42, .8, up) * (1. - .6 * lo);
      float bl = aqNoise(q * 4. + 3.), b2 = aqNoise(q * 13.); k.guanine *= .25 + .9 * bl * (.5 + b2); k.col *= .55 + .6 * b2; k.col *= mix(1., .25, max(sh, lo * .7)); k.guanine *= 1. - .85 * sh;` },
    scales: { rows: 12, len: .0285, from: .215, to: 1.03, relief: .00065, edge: .09, tilt: .13 },
    glsl: kit.band('red', [[.13, -.02, -.04], [.2, .0, -.09], [.3, -.008, -.115], [.45, .008, -.124], [.6, .014, -.138], [.75, .018, -.095], [.9, .032, -.052], [1, .05, -.055], [1.05, .055, -.06]])
      + kit.band('blue', [[.0, .012, -.012], [.055, .035, .016], [.15, .043, .003], [.22, .049, 0], [.3, .062, -.010], [.4, .073, -.004], [.55, .073, .011], [.7, .059, .017], [.85, .043, .02], [.9, .034, .027]], .05)
      + kit.band('belly', [[.06, -.045, -.09], [.2, -.092, -.14], [.32, -.118, -.17], [.45, -.126, -.18], [.57, -.137, -.18]], .06),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 34., .0035);
      float head = 1. - smoothstep(.2, .25, p.s);
      k.col = vec3(.36, .32, .23); k.trans = .75; k.rough = .46;
      // back: translucent olive brown with a melanophore net on the scale rims
      float bk = smoothstep(-.022, -.010, q.y - blue_e(p.s).x) ; vec3 olive = mix(vec3(.075, .052, .020), vec3(.030, .021, .010), smoothstep(.55, 1., p.yn));
      tint(k, olive, bk); scaleTone(k, p, .16 * bk); scaleRim(k, p, vec3(.022, .015, .008), .34, .8 * bk);
      float id, mel = max(spots(q, .0058, vec2(.0005, .0013), 1., .8, .0006, id), spots(q + 9., .0036, vec2(.0003, .0007), 1., mix(.35, .9, head), .0005, id)); k.col *= 1. - .75 * mel * bk;
      irid(k, 560., .4, .05 + .05 * p.sid, bk * p.sm);
      // belly and cheek: silver-white guanine
      float be = belly(w + vec2(0., fb(q, 130.) * .007 + (p.sid - .5) * .006 * p.sm), .006); tint(k, vec3(.86, .87, .80), be); irid(k, 540., .05, .5 * (.7 + .6 * p.sid), be); k.trans = mix(k.trans, .8, be);
      float ck = head * smoothstep(.012, -.02, q.y) * smoothstep(.02, .07, p.s), cn = aqFbm(q * vec2(34., 26.)); tint(k, mix(vec3(.30, .20, .13), vec3(.46, .38, .28), cn), ck * .9); irid(k, mix(520., 590., aqNoise(q * 40. + 8.)), .30, .35 + .75 * cn, ck);
      // red flank: carotenoid cells over a reflecting layer
      float rd = red(w + vec2(0., fb(q + 5., 130.) * .004 * smoothstep(-.03, -.08, q.y) + (p.sh - .5) * .004 * p.sm), .005) * (1. - head * smoothstep(-.012, -.05, q.y + .15 * (.22 - p.s) + .02 * n2(q, 30.)) * .75) * (1. - .25 * head); vec3 rc = mix(vec3(.31, .010, .009), vec3(.21, .003, .005), smoothstep(.3, .9, p.s)); rc = mix(rc, vec3(.52, .04, .02), .5 * smoothstep(-.09, -.12, q.y) * (1. - smoothstep(.5, .7, p.s)));
      rc *= (.80 + .28 * aqFbm(q * vec2(40., 90.)) + .22 * aqNoise(q * 330.)) * mix(1.2, .42, smoothstep(.58, .10, p.yn)); rc *= 1. - .6 * spots(q + 3., .0085, vec2(.0005, .0014), 1., .6, .0007, id); tint(k, rc, rd); irid(k, 624., .86, .10 + .08 * aqNoise(q * vec2(90., 260.)), rd); scaleTone(k, p, .10 * rd); scaleRim(k, p, vec3(.16, .002, .004), .3, .55 * rd);
      float en = smoothstep(.985, 1.035, p.s); k.col *= 1. - .35 * en; k.guanine *= 1. - en;
      // the stripe: overlapping iridophore scales, each with its own tilt and a streaky grain
      float cell = (.50 + .5 * aqNoise(q * vec2(120., 420.)) + .28 * aqNoise(q * vec2(420., 300.))) * mix(1., .72 + .36 * smoothstep(.0, .5, p.sf) * (1. - .5 * smoothstep(.8, 1., p.sf)) + .34 * (p.sid - .45) + .14 * (p.sh - .5), p.sm);
      vec2 e = blue_e(p.s); float bl = blue(q + vec2(0., fb(q, 9.) * .0030 + fb(q, 60.) * .0026 + (p.sh - .5) * .0034 * p.sm), .0036), t = sat((q.y - e.y) / max(e.x - e.y, .004)); tint(k, vec3(.0, .10, .13), bl);
      irid(k, mix(486., 467., smoothstep(.0, .9, t)) + (p.sid - .5) * 10. * p.sm, .97, .92 * cell, bl); k.rough = mix(k.rough, .36, bl); k.trans *= 1. - .6 * bl;
      float dk = exp(-pow((q.y - e.x - .004) / .006, 2.)) * smoothstep(.12, .2, p.s) * (1. - smoothstep(.8, .92, p.s)); tint(k, vec3(.035, .022, .014), dk * .55 * (1. - bl));
      // jaws and snout: dark pigment on the upper lip
      float sn = smoothstep(.05, .0, p.s); tint(k, vec3(.10, .075, .05), sn * .7 * smoothstep(-.03, -.005, q.y)); k.guanine *= 1. - .5 * sn;
    }`,
    fins: {
      dorsal: { base: [.47, .6], edge: [[.665, .245], [.69, .235], [.70, .2], [.69, .15], [.675, .125]], curve: [.06, .1], rays: 11, spines: 1, col: '#d8d0b4', rayCol: '#e9dfc2', op: .05, rayOp: .3, ragged: .045, seg: [10, 7] },
      anal: { base: [.61, .86], edge: [[.715, -.25], [.745, -.238], [.78, -.19], [.83, -.14], [.885, -.112], [.915, -.088]], curve: [-.05, -.06], rays: 19, spines: 1, col: '#d8d0b4', rayCol: '#e9dfc2', op: .05, rayOp: .28, ragged: .045, seg: [16, 6] },
      caudal: { baseCol: '#75060b', edge: [[1.245, .172], [1.215, .135], [1.16, .06], [1.092, 0], [1.16, -.06], [1.215, -.135], [1.245, -.172]], curve: [.07, -.07], rays: 19, spines: 0, col: '#d8d2b8', rayCol: '#e6dcc0', op: .05, rayOp: .34, ragged: .04, branch: [.3, .62], seg: [22, 9] },
      adipose: { base: [.85, .872], edge: [[.893, .078], [.902, .07], [.9, .062]], curve: [.1, .1], rays: 6, col: '#c98a60', op: .4, rayOp: .45, seg: [3, 4] },
      pelvic: { base: [[.45, -.142], [.475, -.146]], edge: [[.585, -.215], [.6, -.2], [.585, -.172]], rays: 8, spines: 1, flesh: .3, col: '#e8e4c8', op: .08, rayOp: .32, seg: [5, 6] },
      pectoral: { base: [[.222, -.070], [.236, -.096]], edge: [[.355, -.088], [.365, -.108], [.34, -.125]], rays: 11, col: '#c9cfc6', op: .02, rayOp: .13, flesh: .12, seg: [6, 7], pose: { out: 42, swing: 34 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){
      if (f.fin == CAUDAL) { float r = smoothstep(1.115, 1.05, f.q.x + .02 * n2(f.q, 40.)); k.col = mix(k.col, vec3(.17, .003, .004), r); k.alpha = mix(k.alpha, .96, r * r * mix(.55, 1., f.ray));  }
      if (f.fin == DORSAL || f.fin == ANAL || f.fin == PELVIC) { float lead = smoothstep(.055, .0, f.a) ; k.col = mix(k.col, vec3(.75, .78, .74), lead * .7); k.alpha = max(k.alpha, lead * .3); }
      if (f.fin == ANAL) { float r = smoothstep(.22, .0, f.r); k.col = mix(k.col, vec3(.45, .02, .015), r * .8); }
    }`,
    look: { clear: .4, clearRough: .24, plateTilt: .6, plateRough: .5, plateGain: .68, trans: .9 },
    vary: { hue: 16, warp: .010, tone: .24, scars: .07 },
    swim: { env: [.012, -.05, .135], wave: 1.05, pivot: .24, bend: 1.15, lag: 1.0, ripple: 1 },
  };
}
