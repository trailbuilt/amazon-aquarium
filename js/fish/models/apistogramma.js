// Agassiz's dwarf cichlid, Apistogramma agassizii. Proportions from docs/fish-b.md section 3. The sexes are drawn separately.
const flip = pts => pts.map(([s, y]) => [s, -y]);

export function build(kit) {
  const MALE_TAIL = [[1.07, .105], [1.13, .126], [1.2, .131], [1.27, .115], [1.34, .083], [1.42, .044], [1.5, .014], [1.565, 0]], FEM_TAIL = [[1.08, .102], [1.15, .118], [1.215, .108], [1.265, .078], [1.295, .038], [1.303, 0]];
  const ring = t => [...t, ...flip(t).reverse().slice(1)], hull = t => [[.95, .06], ...ring(t), [.95, -.06]];

  const glsl = m => kit.band('stripe', [[.19, .062, .018], [.26, .079, .020], [.4, .087, .018], [.6, .086, .018], [.78, .066, .002], [.92, .046, -.018], [1.0, .037, -.028], [1.2, .034, -.030], [1.4, m ? .017 : .02, m ? -.015 : -.02], [1.55, .004, -.004]], .05)
    + kit.line('cheek', [[.165, -.008], [.185, -.035], [.215, -.072], [.232, -.105]]) + kit.line('snoutBar', [[.09, .022], [.055, .006], [.02, -.008]])
    + kit.line('d1', [[.10, -.018], [.135, -.030], [.172, -.036]]) + kit.line('d2', [[.075, -.045], [.115, -.052], [.158, -.062], [.186, -.082]]) + kit.line('d3', [[.205, -.022], [.235, -.030], [.262, -.052]]) + kit.line('d4', [[.225, -.066], [.252, -.074], [.272, -.090]]) + kit.line('d5', [[.196, .078], [.225, .086], [.262, .082], [.295, .072]])
    + kit.poly('shoulder', [[.06, .08], [.13, .17], [.25, .23], [.42, .23], [.40, .12], [.30, .09], [.2, .09], [.1, .06]]) + kit.poly('tail', hull(m ? MALE_TAIL : FEM_TAIL), 1);

  // shared by both sexes; MALE is a compile-time switch
  const paint = m => /* glsl */`const bool MALE = ${m};
    void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 26., .005); float id, head = 1. - smoothstep(.285, .32, p.s), up = smoothstep(-.02, .15, q.y), low = smoothstep(.02, -.10, q.y);
      // glint: the reflecting centre of each scale; net: the dark crescents between them
      float glint = smoothstep(.04, .34, p.sf) * (1. - smoothstep(.58, .84, p.sf)) * (1. - smoothstep(.45, .95, abs(p.sr))) * p.sm, net = p.sm * max(smoothstep(.70, .93, p.sf), smoothstep(.62, .98, abs(p.sr)) * .8);
      vec3 back = MALE ? vec3(.085, .060, .022) : vec3(.130, .092, .026), mid = MALE ? vec3(.225, .180, .080) : vec3(.36, .26, .065), belly = MALE ? vec3(.40, .34, .19) : vec3(.60, .47, .150);
      k.col = mix(mix(mid, back, smoothstep(.06, .17, q.y)), belly, low); k.trans = .6; k.rough = .42; k.col *= .85 + .3 * aqFbm(q * 14.);
      // yellow-orange shoulder, chest and flank
      float sh = sdMask(shoulder(w), .025); if (MALE) { tint(k, vec3(.36, .150, .016), sh * .72); tint(k, vec3(.48, .27, .035), .75 * ell(w, vec2(.36, -.075), vec2(.14, .06), .05)); }
      scaleTone(k, p, .14); vec3 rim = MALE ? vec3(.022, .018, .014) : vec3(.12, .075, .020); tint(k, rim, net * (MALE ? mix(.72, .50, low) : .45) * (1. - .55 * sh * low));
      // reflecting cells: gold above the stripe, turquoise through it, pale blue below
      float nm = mix(mix(470., 484., smoothstep(-.06, .01, q.y)), 566., smoothstep(.060, .095, q.y)) + 18. * (p.sid - .5); float rearward = smoothstep(.24, .42, p.s);
      irid(k, nm, MALE ? .50 : .35, (MALE ? .62 : .30) * (.55 + .7 * p.sid) * (.75 + .5 * aqNoise(q * 170.)), glint * mix(1., .35, smoothstep(.115, .16, q.y)) * mix(.55, 1., rearward));
      irid(k, MALE ? 480. : 575., .22, MALE ? .22 : .16, low * (1. - head) * .7);
      float dust = spots(q, .0075, vec2(.0006, .0017), 1., .75, .0008, id); k.col *= 1. - .6 * dust * up * mix(.5, 1., head);
      // lateral stripe, its edges stepped along the scales
      float st = stripe(w + vec2(0., (p.sf - .5) * .010 * p.sm + (p.sh - .5) * .006 * p.sm + .006 * fb(q, 12.)), .008), keep = MALE ? glint * smoothstep(.34, .5, p.s) * smoothstep(.98, .8, p.s) * smoothstep(.35, .8, p.sid) : 0.;
      float g0 = k.guanine; if (!MALE) k.guanine *= 1. - st; ink(k, vec3(.0095, .0085, .009), st * (MALE ? .97 : .86) * (1. - .25 * keep)); k.guanine = max(k.guanine, g0 * keep * st * .42); nightFade(k, .75 * st * smoothstep(.36, .44, p.s) * smoothstep(.45, .62, abs(fract(p.s * 9.5 + .3 * fb(q, 5.)) - .5) * 2.));
      ${m ? '' : 'ink(k, vec3(.010, .008, .007), ell(w, vec2(.47, .052), vec2(.036, .040), .010) * .96);'}
      // head: smooth skin, dark cheek stripe, bright dashes
      tint(k, MALE ? vec3(.075, .048, .020) : vec3(.20, .135, .034), head * smoothstep(.04, .13, q.y + .3 * max(0., .13 - p.s)) * .85);
      tint(k, MALE ? vec3(.30, .165, .040) : vec3(.50, .36, .085), head * smoothstep(.03, -.03, q.y) * .7); irid(k, 560., .3, .16, head * smoothstep(.02, -.06, q.y));
      k.height += head * (.0010 * fb(q, 22.) + .0003 * fb(q * vec2(1., 1.7), 85.)); k.col *= 1. + head * (.34 * fb(q, 15.) + .22 * fb(q, 55.)); k.cavity *= 1. - .3 * head * smoothstep(.25, .6, fb(q, 34.));
      { float pg = max(spots(q + 6., .0062, vec2(.0006, .0016), 1., .85, .0007, id), spots(q + 2., .0135, vec2(.0014, .0034), 1., .5, .0014, id)); float hm = head * smoothstep(-.02, .10, q.y); k.col *= 1. - .72 * pg * hm; k.guanine *= 1. - .6 * pg * hm; }
      ink(k, vec3(.012, .009, .009), sdMask(cheek(w) - .0125, .005) * .95); ink(k, vec3(.022, .015, .012), sdMask(snoutBar(w) - .009, .006) * .75);
      ${m ? `float dash = max(max(sdMask(d1(w) - .0058, .003), sdMask(d2(w) - .0062, .003)), max(max(sdMask(d3(w) - .0062, .003), sdMask(d4(w) - .0055, .003)), sdMask(d5(w) - .0040, .003) * .8)) * smoothstep(-.55, .1, n2(q, 42.));
      dash = max(dash, spots(q + 4., .021, vec2(.002, .0052), .9, .6, .0015, id) * ell(w, vec2(.235, -.045), vec2(.05, .055), .012) * .9); tint(k, vec3(.10, .30, .32), dash * .8); irid(k, 484., .72, .85 * (.6 + .6 * aqNoise(q * 150.)), dash);` : `irid(k, 500., .4, .3, spots(q + 4., .026, vec2(.002, .0048), .9, .5, .002, id) * ell(w, vec2(.225, -.05), vec2(.06, .055), .012));`}
      float lip = smoothstep(.075, .045, p.s + abs(q.y + .012) * .5); tint(k, MALE ? vec3(.085, .075, .070) : vec3(.20, .13, .05), lip * .7); k.guanine *= 1. - .6 * lip;
    }`;
  const finPaint = m => /* glsl */`const bool MALE = ${m};
    void finPaint(Fp f, inout FinSkin k){
      vec2 q = f.q, w = wob(q, 20., .005); float id, d = f.r * f.len, web = 1. - f.ray;
      if (f.fin == CAUDAL) { float in0 = -tail(q);
        ${m ? `float warm = .55 + .45 * smoothstep(1.42, 1.15, q.x); vec3 c = mix(vec3(.62, .40, .10), vec3(.50, .145, .015), warm); k.col = mix(c, c * .42, f.ray * .5); k.alpha = mix(.86, .95, f.ray);
        float st = stripe(w, .007); k.col = mix(k.col, vec3(.0105, .0095, .011), st * .97);
        float rim = in0 + .0035 * n2(q, 30.); float pale = smoothstep(.013, .019, rim) * smoothstep(.040, .031, rim) * smoothstep(1.02, 1.10, q.x); k.col = mix(k.col, vec3(.50, .66, .72), pale * .92); k.nm = 480.; k.purity = .5; k.guanine = pale * .55;
        float outer = smoothstep(.016, .010, rim) * smoothstep(1.03, 1.08, q.x); k.col = mix(k.col, vec3(.035, .042, .062), outer * .9); k.alpha = mix(k.alpha, .85, outer); k.guanine *= 1. - outer;`
    : `k.col = mix(vec3(.55, .39, .10), vec3(.40, .26, .06), f.ray * .6); float st = stripe(w, .008) * smoothstep(1.16, 1.06, q.x); k.col = mix(k.col, vec3(.028, .020, .013), st * .9); k.alpha = max(k.alpha, st * .95);
        float dots = spots(vec2(q.y, q.x), .030, vec2(.004, .007), .4, .8, .003, id) * smoothstep(1.08, 1.14, q.x); k.col = mix(k.col, vec3(.20, .12, .035), dots * .5);`}
        float b = smoothstep(1.065, 1.01, q.x + .008 * n2(q, 40.)); k.col = mix(k.col, mix(${m ? 'vec3(.17, .12, .05)' : 'vec3(.36, .25, .06)'}, vec3(.0105, .0095, .011), stripe(q, .007)), b); k.alpha = mix(k.alpha, .97, b); }
      if (f.fin == DORSAL) { float edge = smoothstep(.80, .93, f.r) * (1. - smoothstep(.70, .86, f.a)), rear = smoothstep(.62, .95, f.a);
        ${m ? `k.col = mix(vec3(.34, .092, .014), vec3(.26, .11, .030), rear); k.col = mix(k.col, vec3(.030, .023, .019), smoothstep(.40, .10, f.r + .10 * n2(q, 30.)) * .88); k.col = mix(k.col, k.col * .45, f.ray * .45); k.col = mix(k.col, vec3(.14, .22, .21), rear * smoothstep(.45, 1., f.r) * .75);
        k.col = mix(k.col, vec3(.70, .66, .52), edge * .8); k.alpha = mix(.88, .62, rear * f.r);`
    : `k.col = mix(vec3(.46, .31, .06), vec3(.33, .21, .045), f.ray * .6); k.col = mix(k.col, vec3(.10, .065, .02), smoothstep(.3, .02, f.r) * .6); k.col = mix(k.col, vec3(.62, .50, .22), edge * .7); k.alpha = mix(.72, .5, rear);`}
        float front = step(f.rid, 1.5) * smoothstep(.95, .85, f.r); k.col = mix(k.col, vec3(.010, .008, .008), front * .95); k.alpha = mix(k.alpha, .96, front); }
      if (f.fin == ANAL) { ${m ? `k.col = mix(vec3(.46, .17, .028), vec3(.50, .28, .07), f.a); k.col = mix(k.col, k.col * .45, f.ray * .5); float e = max(smoothstep(.10, .02, f.a), smoothstep(.80, .95, f.r) * smoothstep(.75, .4, f.a)); k.col = mix(k.col, vec3(.045, .055, .085), e * .9); float in1 = smoothstep(.24, .16, f.a) * (1. - e); k.col = mix(k.col, vec3(.22, .36, .42), in1 * .6); k.alpha = mix(.86, .66, f.r * f.a);`
    : `k.col = mix(vec3(.50, .35, .07), vec3(.36, .23, .05), f.ray * .6); k.col = mix(k.col, vec3(.05, .035, .02), smoothstep(.08, .02, f.a) * .8); k.alpha = .62;`} }
      if (f.fin == PECTORAL) k.alpha *= smoothstep(.0, .16, f.r);
      if (f.fin == PELVIC) { ${m ? `k.col = mix(vec3(.62, .58, .46), vec3(.48, .20, .035), smoothstep(.22, .05, f.a)); k.alpha = mix(.80, .92, f.ray);` : `k.col = mix(vec3(.56, .40, .07), vec3(.016, .012, .010), smoothstep(.30, .16, f.a)); k.alpha = .85;`} }
    }`;

  const iris = m => /* glsl */`float n = aqNoise(q * 6. + 2.), top = smoothstep(.45, .9, q.y), rear = smoothstep(-.35, -.9, q.x) * smoothstep(.5, .1, abs(q.y - .05));
    k.col = mix(${m ? 'vec3(.120, .030, .010), vec3(.035, .014, .008)' : 'vec3(.16, .075, .014), vec3(.060, .030, .010)'}, n); k.nm = 586.; k.purity = .6; k.guanine = .07 + .22 * n * n; float g = exp(-pow((rho - .60) / .030, 2.)); g += .35 * exp(-pow((rho - .90) / .05, 2.)); k.col = mix(k.col, vec3(.42, .27, .06), g * .7); k.guanine = max(k.guanine, g * .45); k.col *= 1. - .75 * max(top, rear * .8); k.guanine *= 1. - .8 * max(top, rear);`;

  const spec = m => ({
    com: .43,
    profile: m ? [[0, .006, -.016], [.008, .020, -.030], [.03, .040, -.050], [.08, .087, -.080], [.14, .133, -.100], [.2, .162, -.112], [.28, .182, -.118], [.36, .190, -.120], [.45, .189, -.121], [.55, .181, -.118], [.65, .162, -.110], [.75, .134, -.096], [.83, .108, -.081], [.9, .087, -.072], [.95, .077, -.070], [1, .072, -.072]]
      : [[0, .006, -.016], [.008, .020, -.030], [.03, .040, -.050], [.08, .087, -.081], [.14, .133, -.105], [.2, .160, -.121], [.28, .179, -.134], [.36, .187, -.140], [.45, .186, -.140], [.55, .178, -.133], [.65, .159, -.118], [.75, .132, -.099], [.83, .107, -.082], [.9, .087, -.072], [.95, .077, -.070], [1, .072, -.072]],
    width: [[0, 0], [.008, .042], [.03, .068], [.1, .112], [.18, .145], [.26, .156], [.36, .150], [.55, .120], [.8, .070], [1, .036]],
    mid: [[0, -.005], [.1, .0], [.3, .02], [.6, .03], [1, 0]],
    section: [[0, 2, 2, 2], [.14, 2.2, 2.1, 2.1], [.3, 2.4, 1.85, 2.1], [.6, 2.4, 1.7, 1.8], [1, 2.4, 1.9, 1.9]],
    mouth: { corner: [.064, -.030], lip: .0058, open: .6 }, operculum: { s: .312, y: -.022, r: .088 }, nostril: [.062, .052, .0038],
    seg: [48, 28],
    eye: { at: [.137, .046], r: .0545, bulge: .42, pupil: .52, up: .04, iris: iris(m) },
    scales: { len: .0345, rows: 12, from: .275, to: 1.04, taper: .6, relief: .0007, edge: .08, tilt: .12 },
    glsl: glsl(m), paint: paint(m), finPaint: finPaint(m),
    fins: {
      dorsal: { base: [.255, .87], edge: m ? [[.30, .225], [.36, .252], [.45, .276], [.6, .289], [.75, .288], [.90, .282], [1.05, .270], [1.2, .252], [1.36, .222], [1.22, .194], [1.10, .165], [1.01, .138], [.965, .122]] : [[.30, .215], [.36, .238], [.45, .254], [.62, .258], [.78, .246], [.92, .218], [1.02, .185], [1.06, .162], [1.04, .138], [.99, .12], [.95, .108]],
        curve: [.04, -.14], rays: 22, spines: 15, branch: [.3, .55], thick: .0040, segLen: .013, col: '#b5591e', baseCol: m ? '#3a2c20' : '#8a7038', op: .85, rayOp: .95, flesh: .5, ragged: .11, fade: m ? .05 : .15, seg: [30, 7] },
      anal: { base: [.68, .88], edge: m ? [[.765, -.178], [.83, -.205], [.93, -.226], [1.05, -.230], [1.16, -.224], [1.27, -.208], [1.16, -.168], [1.06, -.134], [.98, -.108], [.94, -.095]] : [[.75, -.165], [.82, -.184], [.90, -.188], [.98, -.178], [1.03, -.160], [1.0, -.128], [.955, -.108], [.92, -.092]],
        curve: [-.04, .12], rays: 9, spines: 3, branch: [.3, .55], thick: .0042, segLen: .013, col: '#c27a33', baseCol: m ? '#9a7a48' : '#b0903c', op: .8, rayOp: .95, flesh: .5, ragged: .06, fade: .12, seg: [16, 7] },
      caudal: { edge: ring(m ? MALE_TAIL : FEM_TAIL), curve: [.10, -.10], rays: 17, branch: [.22, .48], thick: .0044, segLen: .014, col: m ? '#d9761f' : '#d8c27a', rayCol: m ? '#c06a20' : '#b89a4a', baseCol: '#8a7448', op: m ? .86 : .5, rayOp: m ? .95 : .8, flesh: 0, ragged: .02, fade: m ? .04 : .2, seg: [26, 9] },
      pelvic: { base: [[.348, -.106], [.392, -.116]], edge: m ? [[.86, -.262], [.76, -.238], [.62, -.196], [.55, -.170], [.50, -.150]] : [[.60, -.205], [.585, -.190], [.55, -.172], [.51, -.155], [.48, -.142]], curve: [-.08, -.05], rays: 6, spines: 1, branch: [.45, 2], thick: .0050, segLen: .014, col: '#e9e6da', baseCol: '#b8a878', op: .8, rayOp: .92, flesh: .3, ragged: .03, fade: .1, bias: m ? 1.4 : 1, seg: [6, 9], pose: { out: 18, fold: 12, swing: 12, twist: 10, splay: 10 } },
      pectoral: { base: [[.328, -.028], [.340, -.056]], edge: [[.545, -.012], [.565, -.045], [.56, -.080], [.525, -.110], [.47, -.122]], curve: [.04, -.04], rays: 12, branch: [.45, .75], thick: .0030, col: '#e6e2d2', rayCol: '#e8dfc0', op: .035, rayOp: .28, flesh: .3, seg: [8, 7], pose: { out: 48, fold: 9, swing: 34, twist: 24 } },
    },
    finShadow: true,
    look: { nightPale: '#6d5f38', flesh: '#ffd8a8', clear: .32, clearRough: .26, plateTilt: .5, plateRough: .46, plateGain: .68, trans: .75, finTrans: .8 },
    vary: { hue: 10, warp: .006, tone: .2, scars: .05 },
    swim: { env: [.008, -.045, .115], wave: 1.25, pivot: .32, bend: .85, ripple: .8, fold: .35 },
  });
  return { variants: { m: spec(true), f: spec(false) } };
}
