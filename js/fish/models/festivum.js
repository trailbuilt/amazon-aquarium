// Festive (flag) cichlid, Mesonauta insignis. Proportions, flag and scale pattern from docs/fish-b.md.
export function build(kit) {
  // the flag runs from the skin into the soft dorsal fin, so both painters use the same line
  const flag = kit.line('flagL', [[.238, .056], [.30, .068], [.454, .108], [.656, .152], [.867, .202], [1.05, .222], [1.42, .196]]);
  return {
    com: .46,
    profile: [[0, .014, -.014], [.006, .021, -.022], [.02, .034, -.037], [.04, .053, -.052], [.08, .091, -.079], [.14, .140, -.119], [.2, .178, -.155], [.28, .211, -.193], [.36, .232, -.220], [.45, .245, -.238], [.55, .248, -.247], [.65, .241, -.243], [.75, .223, -.222], [.83, .192, -.188], [.9, .148, -.142], [.95, .116, -.113], [1, .103, -.103]],
    width: [[0, 0], [.008, .036], [.03, .062], [.1, .108], [.18, .150], [.25, .174], [.34, .180], [.5, .164], [.7, .118], [.88, .064], [1, .040]],
    mid: [[0, 0], [.2, .016], [.35, -.01], [.6, .0], [1, 0]],
    section: [[0, 2, 2, 2.1], [.15, 2.2, 1.85, 2.1], [.35, 2.5, 1.6, 2], [.6, 2.5, 1.45, 1.55], [.85, 2.6, 1.5, 1.6], [1, 2.6, 1.8, 1.8]],
    mouth: { corner: [.056, -.024], lip: .0050, open: .6 }, operculum: { s: .335, y: -.015, r: .125 }, nostril: [.095, .078, .0036],
    seg: [56, 36],
    eye: { at: [.175, .058], r: .0535, bulge: .34, pupil: .50, ring: .35, iris: /* glsl */`
      float b = aqNoise(q * 11.), v = aqNoise(q * 4. + 3.), o = smoothstep(.58, .74, rho); k.col = mix(vec3(.30, .15, .028), vec3(.16, .020, .009), o) * (.6 + .6 * b); k.nm = mix(582., 615., o); k.purity = .7; k.guanine = mix(.30, .06, o) * (.5 + .8 * v); float bar = smoothstep(.28, .12, abs(q.y - q.x * .30)) * smoothstep(.55, .65, rho); k.col *= 1. - .75 * bar; k.guanine *= 1. - .8 * bar; k.col *= 1. - .5 * smoothstep(.5, .95, q.y);` },
    scales: { rows: 25, len: .0275, from: .245, to: 1.05, relief: .0005, edge: .10, tilt: .10, taper: .62 },
    glsl: flag + kit.line('snoutL', [[.0, .004], [.05, .020], [.13, .046]]) + kit.line('preop', [[.245, .060], [.250, -.010], [.225, -.075], [.170, -.108]]) + kit.poly('crown', [[-.04, .010], [.05, .028], [.125, .052], [.16, .118], [.235, .115], [.27, .16], [.285, .26], [.1, .22], [-.04, .08]]),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 14., .010); float id, sm = p.sm, h = q.y / .245, head = 1. - smoothstep(.25, .30, p.s);
      // olive back, silvery olive flank, yellow throat and belly
      vec3 mid = vec3(.125, .102, .052), top = vec3(.040, .028, .012), bot = vec3(.27, .20, .082); k.col = mix(mid, top, smoothstep(.15, .95, h)); tint(k, bot, smoothstep(-.15, -.8, h)); k.trans = .45; k.rough = .42;
      float ye = ell(w, vec2(.27, -.125), vec2(.27, .105), .07); tint(k, vec3(.40, .235, .022), ye * .75); 
      float fl = flagL(q), above = smoothstep(-.012, .012, q.y - mix(.056, .222, smoothstep(.2, 1.02, p.s)));
      // vertical bars, weak when calm
      float vb = max(ell(w, vec2(.45, -.02), vec2(.055, .19), .03), max(ell(w, vec2(.645, -.03), vec2(.026, .20), .025), max(ell(w, vec2(.745, -.03), vec2(.026, .19), .025), ell(w, vec2(.845, -.02), vec2(.026, .16), .025)))); tint(k, vec3(.115, .078, .040), vb * .50); nightInk(k, vb * .85);
      scaleTone(k, p, .14);
      // one glint per scale in neat rows below the flag, dark net above it
      float dot_ = exp(-pow(abs(p.sf - .55 - .10 * (p.sid - .5)) / .23, 2.6)) * exp(-pow(abs(p.sr) / .33, 2.6)) * (.7 + .5 * aqNoise(q * 190.)) * (.45 + .9 * aqFbm(q * 8. + 4.)), lowr = (1. - above) * smoothstep(.26, .34, p.s) * smoothstep(1., .93, p.s);
      irid(k, 548., .20, .05 + .05 * p.sid, smoothstep(.95, .5, h)); irid(k, mix(496., 528., p.sid), .30, .34 + .26 * p.sid, dot_ * sm * lowr * (.75 + .25 * smoothstep(-.9, 0., h))); irid(k, 545., .50, .20 + .12 * p.sid, above * sm * .5 * exp(-pow((p.sf - .4) / .28, 2.)));
      float seg_ = smoothstep(.62, .80, abs(p.sr) + .12 * n2(q, 120.)); scaleRim(k, p, vec3(.100, .066, .030), .26, lowr * (.30 + .45 * aqFbm(q * 9.))); tint(k, vec3(.060, .038, .018), lowr * sm * seg_ * smoothstep(.45, .8, p.sf) * .55);
      scaleRim(k, p, vec3(.022, .014, .007), .46, above * .92); tint(k, vec3(.030, .019, .009), above * sm * .30 * p.sid);
      // the flag: whole scales filled with black, pale edge below
      float wd = mix(.016, .026, smoothstep(.24, .36, p.s)) * mix(1., .80, smoothstep(.75, .95, p.s)), fd = flagL(wob(q, 7., .008)) + (p.sf - .5) * .003 * sm + .004 * n2(vec2(q.x, 3.), 9.);
      tint(k, vec3(.36, .32, .19), .5 * exp(-pow((fl - wd - .010) / .007, 2.)) * (1. - above) * smoothstep(.27, .33, p.s)); float fm = inkEdge(p, q, fd - wd, .0090) * smoothstep(.232, .252, p.s) * (.965 + .04 * fb(q, 14.)); ink(k, vec3(.010, .0075, .006) * (1. + .5 * p.sid * sm), fm); nightFade(k, .5 * fm);
      // head: smooth brown crown, scaly gold-green cheek, dark line from lip to eye
      tint(k, mix(vec3(.135, .068, .024), vec3(.060, .034, .015), smoothstep(.02, .20, q.y)), sdMask(crown(w), .016) * .92); k.guanine *= 1. - .85 * sdMask(crown(w), .016);
      float cs = ell(w, vec2(.215, -.045), vec2(.115, .068), .02) * smoothstep(.05, .08, p.s), ci, cd = spots(vec2(q.x + .4 * q.y, q.y - .2 * q.x), .0195, vec2(.0050, .0072), .55, .92, .0026, ci); irid(k, 548. + 24. * ci, .34, .10 + .40 * cd * (.5 + .6 * ci), cs); tint(k, vec3(.62, .46, .11), cs * cd * .22); k.height += .0002 * cd * cs;
      tint(k, vec3(.58, .20, .035), .40 * ell(w, vec2(.075, -.045), vec2(.085, .028), .02));
      ink(k, vec3(.030, .018, .010), .92 * sdMask(snoutL(w) - .0095, .006)); tint(k, vec3(.50, .40, .20), .35 * exp(-pow((snoutL(q + vec2(0., .016))) / .006, 2.)) * smoothstep(.02, .05, p.s) * smoothstep(.14, .11, p.s));
      float pr = preop(q); k.height -= .0012 * exp(-pow(pr / .005, 2.)); k.cavity *= 1. - .28 * exp(-pow(pr / .0045, 2.)); tint(k, vec3(.70, .28, .20), .30 * ell(w, vec2(.335, -.09), vec2(.014, .05), .014));
      // ocellus on the upper tail base
      float oc = length((wob(q, 50., .004) - vec2(.990, .036)) / vec2(.030, .042)); tint(k, vec3(.70, .58, .22), .8 * exp(-pow((oc - 1.28) / .20, 2.))); ink(k, vec3(.008, .006, .005), 1. - smoothstep(.88, 1.08, oc));
      float mel = spots(q, .0050, vec2(.0004, .0011), 1., .7, .0005, id); k.col *= 1. - .45 * mel * smoothstep(-.1, .5, h);
      float te = smoothstep(.985, 1.04, p.s) * smoothstep(1.1, 1.3, oc), ry = abs(fract(q.y * 86. + .12 * n2(q, 60.)) - .5) * 2.; tint(k, mix(vec3(.17, .12, .04), vec3(.42, .32, .10), ry), te); k.guanine *= 1. - .8 * te;
    }`,
    fins: {
      dorsal: { base: [.40, .925], edge: [[.415, .262, 0], [.500, .305, .12], [.605, .318, .27], [.745, .316, .45], [.905, .296, .60], [1.10, .255, .71], [1.30, .222, .78], [1.44, .194, .825], [1.32, .182, .87], [1.16, .168, .92], [1.02, .142, 1]], curve: [-.05, .05], rays: 27, spines: 15, thick: .0024, col: '#a89a62', rayCol: '#6f5f34', op: .20, rayOp: .50, segLen: .0045, ragged: .025, fade: .12, flesh: .5, baseCol: '#5a4a28', seg: [34, 8], branch: [.45, .75] },
      anal: { base: [.52, .95], edge: [[.555, -.268, 0], [.640, -.294, .16], [.760, -.304, .32], [.900, -.290, .46], [1.07, -.254, .60], [1.26, -.214, .72], [1.395, -.168, .79], [1.26, -.166, .85], [1.12, -.148, .92], [1.01, -.118, 1]], curve: [.05, -.05], rays: 21, spines: 8, thick: .0024, col: '#a99a62', rayCol: '#75643a', op: .18, rayOp: .48, segLen: .0045, ragged: .025, fade: .12, flesh: .5, baseCol: '#8f7c44', seg: [30, 8], branch: [.45, .75] },
      caudal: { baseCol: '#a8924c', flesh: .7, edge: [[1.210, .170], [1.275, .152], [1.322, .092], [1.338, 0], [1.322, -.092], [1.275, -.152], [1.210, -.170]], curve: [.05, -.05], rays: 16, thick: .0030, col: '#bba558', rayCol: '#75653a', op: .17, rayOp: .54, segLen: .0045, ragged: .035, fade: .12, branch: [.25, .52], seg: [20, 9] },
      pelvic: { base: [[.365, -.205], [.412, -.222]], edge: [[1.040, -.690, 0], [.80, -.560, .045], [.620, -.420, .11], [.545, -.350, .25], [.505, -.305, .5], [.470, -.270, 1]], curve: [-.10, 0], thread: { w: .013, by: .34 }, flex: .85, rays: 4, spines: 1, branch: [2, 2], thick: .0030, col: '#cfc08a', rayCol: '#e2d6a4', op: .50, rayOp: .85, ragged: .0, fade: .5, flesh: .2, seg: [4, 28], pose: { out: 10, fold: 6, swing: 7, twist: 5 } },
      pectoral: { base: [[.350, -.020], [.368, -.066]], edge: [[.560, .020], [.612, -.012], [.622, -.060], [.590, -.105], [.530, -.130]], curve: [.05, -.05], rays: 12, col: '#e6dfc2', rayCol: '#d2c79c', op: .04, rayOp: .26, flesh: .2, seg: [9, 8], fade: .35, pose: { out: 48, fold: 14, swing: 34, twist: 24 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){ vec2 q = f.q; float gap = 1. - f.ray, cell = fract(f.r * f.len / .0195 + .5 * mod(f.rid, 2.)), dots = smoothstep(.34, .20, abs(cell - .5)) * gap * smoothstep(.25, .55, aqNoise(q * 26.) + .25);
      if (f.fin == CAUDAL) { float u = smoothstep(-.16, .10, q.y); k.col = mix(k.col, vec3(.34, .26, .085), .30 * gap); k.col = mix(k.col, vec3(.66, .56, .23), dots * (.35 + .55 * u) * smoothstep(.12, .3, f.r)); k.alpha = max(k.alpha, dots * .5); float e = smoothstep(.12, .0, min(f.a, 1. - f.a)); k.col = mix(k.col, vec3(.16, .11, .035), e * .5);
        float oc = length((q - vec2(.990, .036)) / vec2(.030, .042)); k.col = mix(k.col, vec3(.70, .58, .22), .6 * exp(-pow((oc - 1.28) / .2, 2.))); k.col = mix(k.col, vec3(.008, .006, .005), 1. - smoothstep(.88, 1.08, oc)); }
      if (f.fin == DORSAL) { float s = smoothstep(.50, .68, f.a); k.col = mix(k.col, vec3(.150, .120, .055), (1. - s) * .55); k.col = mix(k.col, vec3(.84, .73, .28), dots * s * .8 * smoothstep(.95, .75, f.a)); k.col = mix(k.col, vec3(.60, .50, .24), smoothstep(.86, .97, f.r) * (1. - s) * .6);
        float fl = flagL(q + vec2(0., .003 * n2(q, 30.))), b = sdMask(fl - mix(.017, .006, smoothstep(.95, 1.35, q.x)), .007) * smoothstep(.80, .90, q.x); k.col = mix(k.col, vec3(.010, .008, .006), b * .95); k.alpha = max(k.alpha, b * .95); }
      if (f.fin == ANAL) { float s = smoothstep(.45, .66, f.a); k.col = mix(k.col, vec3(.82, .70, .28), dots * s * .55); k.col = mix(k.col, vec3(.10, .075, .035), smoothstep(.75, 1., f.r) * .45 * s); }
    }`,
    variety: 2,
    look: { nightInk: '#2c2012', nightPale: '#7c7450', clear: .4, clearRough: .26, plateTilt: .5, plateRough: .46, plateGain: .62, trans: .28, flesh: '#ffe6c8', matte: .9 },
    vary: { hue: 12, warp: .014, shift: .018, tone: .30, scars: .12, night: .9, back: .06, belly: .075, fins: .15 },
    swim: { env: [.006, -.035, .085], wave: 1.4, pivot: .42, bend: .7, ripple: .8, fold: .35 },
    tex: { body: 2048, fins: 1024 },
  };
}
