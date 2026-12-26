// Adolfo's cory, Hoplisoma adolfoi. Proportions and markings from docs/fish-a.md.
export function build(kit) {
  return {
    com: .42,
    profile: [[0, .012, -.022], [.008, .040, -.034], [.03, .080, -.046], [.08, .134, -.058], [.15, .196, -.066], [.22, .235, -.073], [.3, .266, -.083], [.38, .283, -.090], [.45, .284, -.093], [.52, .259, -.094], [.62, .213, -.094], [.72, .178, -.092], [.82, .144, -.086], [.91, .106, -.074], [1, .082, -.066]],
    width: [[0, 0], [.008, .058], [.03, .105], [.08, .166], [.15, .220], [.22, .250], [.30, .258], [.40, .236], [.52, .188], [.65, .140], [.78, .096], [.9, .064], [1, .046]],
    mid: [[0, .004], [.08, .030], [.2, .026], [.3, .006], [.5, .010], [.75, .016], [1, .008]],
    section: [[0, 2, 2, 2.6], [.1, 2.1, 1.75, 3.2], [.3, 2.25, 1.65, 4.2], [.5, 2.35, 1.6, 4], [.75, 2.7, 1.7, 3], [1, 2.5, 1.9, 2.1]],
    mouth: { corner: [.046, -.036], lip: .0048, open: .35 }, operculum: { s: .278, y: .035, r: .092 }, nostril: [.095, .122, .0052],
    seg: [52, 32],
    eye: { at: [.196, .130], r: .0405, bulge: .40, pupil: .66, up: .22, ring: .12, iris: /* glsl */`
      float b = aqNoise(q * 10.), up = smoothstep(-.2, .8, q.y); k.col = mix(vec3(.022, .014, .010), vec3(.085, .045, .022), up * b); k.guanine = .10 * smoothstep(.3, .9, b) * (.4 + up); k.nm = 585.; k.purity = .45;` },
    scales: false,
    glsl: kit.poly('mask', [[.165, .235], [.205, .262], [.245, .270], [.262, .215], [.256, .15], [.250, .09], [.256, .040], [.246, -.012], [.226, -.044], [.210, -.030], [.182, .035], [.150, .095], [.148, .16]])
      + kit.poly('nape', [[.268, .30], [.37, .32], [.448, .31], [.452, .262], [.425, .212], [.36, .192], [.30, .196], [.268, .225]])
      + kit.band('ridge', [[.42, .34, .262], [.46, .34, .212], [.52, .32, .186], [.62, .26, .150], [.72, .22, .121], [.82, .18, .094], [.91, .14, .068], [1.05, .11, .048]], .02)
      + kit.line('seam', [[.30, .118], [.40, .098], [.6, .058], [.8, .026], [1.02, .008]])
      + kit.line('preop', [[.262, .118], [.225, .062], [.222, .010], [.262, -.032]])
      + kit.poly('cora', [[.300, .062], [.335, .092], [.385, .075], [.400, .020], [.392, -.040], [.350, -.075], [.312, -.050], [.296, .0]]),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 34., .004); float id;
      k.col = mix(vec3(.50, .375, .270), vec3(.42, .295, .185), smoothstep(.25, .95, p.yn)); k.trans = .75; k.rough = .40;
      k.col *= .92 + .16 * aqFbm(q * 18.); tint(k, vec3(.44, .345, .260), smoothstep(-.02, -.075, q.y));
      irid(k, 566., .16, .07, smoothstep(1., .7, p.yn));
      // armour: two rows of tall overlapping plates, chevrons that meet on the midline seam
      float sm = seam(q), above = smoothstep(-.001, .001, q.y - (.118 - .30 * (p.s - .30) + .20 * (p.s - .30) * (p.s - .30)));
      float arm = smoothstep(.300, .335, p.s - .05 * smoothstep(.10, -.05, q.y) - .10 * smoothstep(.13, .24, q.y) + .006 * n2(q, 30.)) * (1. - smoothstep(1.005, 1.03, p.s));
      float bow = 1.8 * sm * (1. - 2.2 * sm), x = (p.s - bow * .30 + .0016 * n2(q, 38.)) / .0290 + .45 * above, e = fract(x), pid = aqHash(vec2(floor(x), above + 3.));
      float step_ = smoothstep(.0, .86, e) * smoothstep(1., .94, e), edge = smoothstep(.74, .90, e) * smoothstep(1., .95, e), slot = smoothstep(.10, .0, e) + smoothstep(.965, 1., e);
      k.height += arm * (.0013 * step_); k.cavity *= 1. - .16 * arm * slot; float crisp = .35 + .75 * aqFbm(q * 7.); k.col *= mix(1., .93 + .11 * pid, arm); tint(k, vec3(.30, .19, .115), .22 * arm * slot * crisp); tint(k, vec3(.52, .41, .30), .36 * arm * edge * crisp);
      irid(k, 556. + 24. * pid, .20, .10 + .08 * pid, arm * (.35 + .65 * edge) * smoothstep(1., .8, p.yn));
      float se = exp(-pow(sm / .0034, 2.)) * arm; k.height -= .0011 * se; k.cavity *= 1. - .30 * se; k.trans = mix(k.trans, .55, arm);
      float dust = spots(p.sk, .0085, vec2(.0006, .0016), 1., .22 + .5 * smoothstep(.45, .9, p.yn), .0006, id); k.col *= 1. - .55 * dust * smoothstep(.0, .05, q.y);
      // head: bony, with pores, blood under the thin gill skin and a shoulder girdle plate
      float head = 1. - smoothstep(.27, .30, p.s); k.height += head * (.0006 * fb(p.sk, 34.) + .00020 * fb(p.sk, 110.)); k.rough = mix(k.rough, .46, head);
      tint(k, vec3(.60, .235, .19), .38 * ell(w, vec2(.284, -.012), vec2(.020, .052), .016)); tint(k, vec3(.62, .40, .30), .35 * ell(w, vec2(.09, -.03), vec2(.09, .035), .03)); tint(k, vec3(.33, .235, .140), .5 * head * smoothstep(.10, .20, q.y) * smoothstep(.05, .10, p.s));
      float pr = preop(q); k.height -= .0011 * exp(-pow(pr / .004, 2.)); k.cavity *= 1. - .22 * exp(-pow(pr / .0035, 2.));
      float co = cora(q); k.height += .0018 * sdMask(co, .004); k.cavity *= 1. - .35 * exp(-pow(co / .003, 2.)) * smoothstep(-.02, .04, q.x - .335 + .4 * q.y); irid(k, 562., .22, .22 * (.4 + .8 * aqFbm(q * 40.)), sdMask(co + .012, .016));
      // shoulder patch: gold with a glowing orange core
      float na = sdMask(nape(wob(q, 20., .010)) + .004, .013), core = ell(w, vec2(.372, .258), vec2(.052, .040), .026); tint(k, vec3(.45, .165, .022), na * .90); tint(k, vec3(.48, .082, .006), max(core * na, na * .35 * smoothstep(.24, .29, q.y))); k.guanine *= 1. - .95 * na; k.rough = mix(k.rough, .62, na);
      // black mask over both eyes, black back
      vec3 blk = mix(vec3(.0045, .0035, .0035), vec3(.010, .0072, .006), aqFbm(q * 40.)); float ma = inkEdge(p, q, mask(wob(q, 13., .012)), .0055); ink(k, blk, ma * .97);
      float ri = inkEdge(p, q, ridge_d(q + vec2(0., fb(q, 11.) * .009 - (e - .5) * .007 * (.4 + pid) * arm)), .0050); ink(k, blk, ri * .97); k.height += .0004 * arm * ri * step_;
      float pep = spots(q, .0070, vec2(.0010, .0022), 1., .55 * max(exp(-pow((ridge_e(p.s).y - q.y) / .010, 2.)) * smoothstep(.44, .5, p.s), smoothstep(.022, .0, abs(mask(q)) - .003) * .7), .0007, id); ink(k, blk, pep * .75);
      irid(k, 505., .55, .22 * aqNoise(q * 55.), ell(q, vec2(.268, .062), vec2(.012, .030), .008)); 
      tint(k, vec3(.44, .30, .22), .5 * smoothstep(.045, .01, p.s)); // fleshy lips
      float te = smoothstep(.985, 1.03, p.s), ry = abs(fract(q.y * 86. + .12 * n2(q, 60.)) - .5) * 2.; tint(k, mix(vec3(.27, .18, .11), vec3(.50, .37, .26), ry), te * (1. - ri)); k.guanine *= 1. - .7 * te;
    }`,
    extras(b) { // two rictal pairs and one short mental pair
      for (const [s, y, l, dz, h] of [[.034, -.036, .050, .026, .3], [.046, -.043, .040, .016, 1.4], [.026, -.036, .020, .005, 2.2]]) { const { p, n } = b.skin(s, y), a = p.map((x, i) => x - n[i] * .006); b.tube([a, [s - .016, y - .022 * l / .1, a[2] + dz * .6], [s - .026, y - .055 * l / .1, a[2] + dz * 1.1], [s - .024, y - .088 * l / .1, a[2] + dz * 1.4]], { r: [.0060, .0016], sides: 8, seg: 9, color: '#9c7c68', tip: '#a88c7a', flex: .014, phase: h, at: .04 }); }
    },
    fins: {
      dorsal: { base: [.462, .625], edge: [[.560, .468, 0], [.600, .462, .10], [.690, .385, .35], [.745, .305, .65], [.762, .238, 1]], curve: [-.05, .06], rays: 8, spines: 1, thick: .0040, col: '#7d7064', rayCol: '#33291f', op: .20, rayOp: .80, ragged: .07, seg: [10, 9], fade: .3, branch: [.35, .65] },
      adipose: { base: [.835, .90], edge: [[.918, .178, 0], [.932, .150, .4], [.935, .120, 1]], curve: [-.08, 0], rays: 3, spines: 1, thick: .0045, col: '#cbbfae', rayCol: '#4a3d32', op: .22, rayOp: .75, seg: [4, 4], fade: .2 },
      anal: { base: [.79, .865], edge: [[.915, -.198, 0], [.950, -.188, .3], [.962, -.150, .65], [.950, -.108, 1]], curve: [.05, 0], rays: 7, spines: 1, thick: .0034, col: '#ded4c6', rayCol: '#b9a892', op: .08, rayOp: .55, ragged: .06, seg: [8, 7], fade: .3 },
      caudal: { baseCol: '#c9a684', flesh: .7, edge: [[1.318, .190], [1.285, .142], [1.215, .066], [1.150, .010], [1.210, -.044], [1.278, -.106], [1.305, -.140]], curve: [.07, -.07], rays: 16, thick: .0034, col: '#a89a8a', rayCol: '#5a4c40', op: .22, rayOp: .85, ragged: .05, branch: [.3, .6], seg: [22, 9], fade: .3 },
      pectoral: { base: [[.292, -.040], [.328, -.064]], edge: [[.478, -.118, 0], [.500, -.110, .15], [.492, -.082, .5], [.450, -.066, 1]], curve: [-.06, 0], rays: 9, spines: 1, thick: .0046, col: '#efe0cc', rayCol: '#e4cfb2', op: .14, rayOp: .60, seg: [8, 8], fade: .25, flesh: .4, pose: { out: 58, fold: 42, splay: 48, swing: 14, twist: 8 } },
      pelvic: { base: [[.475, -.080], [.515, -.084]], edge: [[.578, -.172], [.612, -.168], [.622, -.138], [.606, -.104]], flex: .04, rays: 6, thick: .0034, col: '#eee0cf', rayCol: '#dcc8ae', op: .12, rayOp: .5, seg: [6, 6], fade: .3, pose: { out: 44, fold: 30, splay: 40, swing: 8 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){
      if (f.fin == DORSAL) { float b = smoothstep(.34, .02, f.r + .07 * n2(f.q, 24.)); k.col = mix(k.col, vec3(.012, .009, .008), b * .95); k.alpha = max(k.alpha, b * .93); float sp = smoothstep(.13, .05, f.a); k.col = mix(k.col, vec3(.030, .023, .018), sp * .8); k.alpha = max(k.alpha, sp * .75); k.col *= 1. - .5 * f.ray * step(.5, fract(f.r * f.len / .020)) * smoothstep(.3, .5, f.r); }
      if (f.fin == CAUDAL) { float d = f.ray * step(.45, fract(f.r * f.len / .024 + .37 * aqHash(vec2(f.rid)))) * smoothstep(.25, .4, f.r); k.col = mix(k.col, vec3(.035, .025, .018), d * .7); float u = smoothstep(.12, .0, f.a) * smoothstep(.5, .0, f.r); k.col = mix(k.col, vec3(.05, .036, .028), u * .7); }
    }`,
    look: { clear: .32, clearRough: .34, plateTilt: .5, plateRough: .50, plateGain: .6, trans: .5, flesh: '#ffd6c0', matte: 1 },
    vary: { hue: 8, warp: .008, tone: .16, scars: .04 },
    swim: { env: [.015, -.04, .12], wave: 1.3, pivot: .45, bend: .8, ripple: .8, fold: .7 },
  };
}
