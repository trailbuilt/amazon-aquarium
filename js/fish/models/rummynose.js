// Rummy-nose tetra, Petitella bleheri. Proportions and colour regions from docs/fish-a.md.
export function build(kit) {
  // tail pattern, shared by the skin at the tail base and the caudal fin so the bars run through without a seam
  const bars = kit.poly('midBar', [[.935, .004], [.985, .026], [1.05, .031], [1.105, .021], [1.145, .002], [1.105, -.021], [1.05, -.031], [.985, -.026]]) + `
    float lobe(vec2 q, float sd){ vec2 d = q - vec2(1.128, .073 * sd); float a = .50 * sd; d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)); d.x += d.y * sd * .5; return (length(d / vec2(.050, .027)) - 1.) * .027; }
    float tailInk(vec2 q){ vec2 w = wob(q, 45., .004); return max(sdMask(midBar(w), .005), max(sdMask(lobe(w, 1.), .005), sdMask(lobe(w, -1.), .005))); }`;
  return {
    com: .44,
    profile: [[0, .006, -.010], [.006, .018, -.021], [.03, .041, -.040], [.07, .058, -.06], [.12, .075, -.083], [.2, .093, -.108], [.3, .108, -.129], [.4, .116, -.140], [.5, .116, -.142], [.6, .103, -.128], [.7, .088, -.107], [.8, .071, -.079], [.9, .056, -.056], [1, .050, -.052]],
    width: [[0, 0], [.008, .034], [.03, .055], [.08, .082], [.15, .104], [.24, .118], [.32, .120], [.45, .110], [.6, .085], [.75, .058], [.88, .040], [1, .029]],
    mid: [[0, 0], [.1, 0], [.3, -.012], [.6, -.008], [1, -.001]],
    section: [[0, 2, 2.1, 2.1], [.12, 2.2, 2.2, 2.1], [.3, 2.35, 1.95, 1.9], [.55, 2.4, 1.8, 1.6], [1, 2.3, 1.8, 1.8]],
    mouth: { corner: [.036, -.019], lip: .0018, open: .55 }, operculum: { s: .232, y: -.018, r: .082 }, nostril: [.040, .024, .0030],
    eye: { at: [.093, .003], r: .0455, bulge: .42, pupil: .56, up: .05, iris: /* glsl */`
      float up = smoothstep(-.2, .8, q.y), b = aqNoise(q * 11.), v = aqNoise(q * 4. + 3.); k.col = mix(vec3(.42, .010, .008), vec3(.55, .035, .012), up) * (.55 + .7 * b); k.nm = 622.; k.purity = .85; k.guanine = (.10 + .22 * v * up);
      float g = exp(-pow((rho - .62) / .035, 2.)); k.col = mix(k.col, vec3(.50, .30, .12), g * .3); k.purity = mix(k.purity, .4, g); k.col *= 1. - .55 * smoothstep(.55, .95, q.y);` },
    scales: { rows: 12, len: .0285, from: .215, to: 1.0, relief: .00060, edge: .08, tilt: .08 },
    glsl: bars + kit.poly('redHead', [[-.03, .06], [.06, .09], [.15, .095], [.205, .082], [.245, .055], [.33, .030], [.43, .016], [.33, .000], [.258, -.022], [.232, -.060], [.185, -.086], [.12, -.105], [.05, -.10], [-.03, -.05]]),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 30., .004); float id, head = 1. - smoothstep(.2, .25, p.s);
      k.col = vec3(.20, .205, .14); k.trans = .85; k.rough = .44;
      // glassy olive back, fine dark net on the scale edges
      float bk = smoothstep(.012, .050, w.y + .020 * smoothstep(.6, 1., p.s)); vec3 olive = mix(vec3(.098, .088, .038), vec3(.036, .032, .015), smoothstep(.62, 1., p.yn));
      tint(k, olive, bk); scaleTone(k, p, .12 * bk); k.col *= .82 + .36 * aqFbm(q * vec2(22., 60.)); scaleRim(k, p, vec3(.040, .036, .018), .34, .75 * smoothstep(-.01, .05, q.y));
      float mel = max(spots(q, .0056, vec2(.0005, .0012), 1., .8, .0006, id), spots(q + 9., .0036, vec2(.0003, .0007), 1., .4, .0005, id)); k.col *= 1. - .65 * mel * bk;
      irid(k, 556., .25, .05 + .07 * p.sid, bk * p.sm);
      // silver flank, brightest over the gut cavity, slightly blue-green
      float fl = 1. - smoothstep(.0, .035, w.y), gut = ell(w, vec2(.335, -.070), vec2(.165, .070), .025), grain = .72 + .5 * aqNoise(q * vec2(110., 300.));
      float pt = .62 + .55 * smoothstep(-.6, .7, fb(q * vec2(.8, 1.5) + 2., 6.)); tint(k, vec3(.165, .185, .165), fl * .85); irid(k, 500. + (p.sid - .5) * 30. * p.sm, .15, .42 * pt * grain * (.78 + .42 * p.sid), fl * (.55 + .45 * smoothstep(1., .7, p.s))); irid(k, 498., .16, .70 * pt * grain * (.80 + .38 * p.sid), gut);
      k.trans = mix(k.trans, .5, gut); scaleRim(k, p, vec3(.055, .055, .038), .24, .45 * fl); tint(k, vec3(.46, .30, .20), .30 * ell(w, vec2(.47, -.055), vec2(.10, .045), .04));
      // spine shadow and the thin lateral line with its red start
      float ll = q.y - mix(.010, .001, smoothstep(.25, .7, p.s)); ink(k, vec3(.070, .046, .024), .80 * exp(-pow(ll / .0036, 2.)) * smoothstep(.26, .36, p.s) * (.75 + .25 * p.sf * p.sm)); irid(k, 568., .4, .16, exp(-pow((ll - .013) / .007, 2.)) * smoothstep(.28, .4, p.s) * smoothstep(1., .85, p.s));
      // blood red head, melting into the shoulder
      vec2 rq = q + vec2(fb(q, 16.) * .020, fb(q + 4., 60.) * .005) * smoothstep(.15, .3, p.s) + vec2((p.sh - .5) * .012 * p.sm, 0.); float d = redHead(rq), rd = 1. - smoothstep(-.012 - .028 * smoothstep(.2, .4, p.s), .008, d);
      float cheek = ell(w, vec2(.155, -.078), vec2(.075, .030), .016) * (.35 + .5 * aqFbm(q * 40.));
      vec3 rc = mix(vec3(.37, .010, .009), vec3(.150, .005, .005), smoothstep(.30, 1., p.yn)); rc *= .55 + .55 * aqFbm(q * vec2(34., 44.)) + .30 * aqNoise(q * 260.); rc = mix(rc, vec3(.55, .045, .018), smoothstep(.22, .34, p.s) * .7);
      tint(k, rc, rd * (1. - .55 * cheek)); irid(k, 622., .80, .05 * smoothstep(.4, .9, aqNoise(q * vec2(80., 160.))), rd * (1. - cheek)); irid(k, 560., .1, .35 * aqFbm(q * 38.), cheek * head); k.height += .0005 * head * fb(q, 40.); k.trans = mix(k.trans, .75, rd);
      // tail base: white ground cut by the black bars
      float en = smoothstep(.955, .995, p.s + .008 * n2(q, 40.)); tint(k, vec3(.80, .82, .80), en); irid(k, 520., .05, .45, en); ink(k, vec3(.008, .008, .010), tailInk(q)); ink(k, vec3(.02, .02, .018), .55 * smoothstep(.024, .040, abs(q.y)) * exp(-pow((p.s - .955) / .022, 2.)));
      float sn = smoothstep(.035, .0, p.s); tint(k, vec3(.30, .012, .010), sn * .6);
    }`,
    fins: {
      dorsal: { base: [.5, .61], edge: [[.722, .236], [.730, .208], [.722, .166], [.700, .124]], curve: [.06, .1], rays: 11, spines: 1, col: '#cfdadc', rayCol: '#e4ecec', op: .05, rayOp: .30, ragged: .045, seg: [10, 7] },
      anal: { base: [.68, .87], edge: [[.782, -.226], [.812, -.216], [.838, -.172], [.875, -.128], [.915, -.104], [.94, -.084]], curve: [-.05, -.06], rays: 17, spines: 1, col: '#d5dee0', rayCol: '#e6eeee', op: .05, rayOp: .28, ragged: .045, seg: [14, 6] },
      caudal: { baseCol: '#d9dedb', edge: [[1.275, .158], [1.25, .130], [1.2, .062], [1.125, 0], [1.2, -.066], [1.25, -.137], [1.275, -.166]], curve: [.07, -.07], rays: 19, spines: 0, col: '#dce6ec', rayCol: '#f0f5f6', op: .10, rayOp: .42, ragged: .04, branch: [.3, .62], seg: [22, 9], fade: 0 },
      adipose: { base: [.878, .902], edge: [[.922, .088], [.934, .080], [.932, .068]], curve: [.12, .1], rays: 6, col: '#d4dedc', op: .35, rayOp: .45, seg: [3, 4] },
      pelvic: { base: [[.475, -.128], [.5, -.133]], edge: [[.608, -.212], [.625, -.196], [.608, -.165]], rays: 8, spines: 1, flesh: .3, col: '#dfe9ea', op: .07, rayOp: .32, seg: [5, 6] },
      pectoral: { base: [[.232, -.066], [.245, -.090]], edge: [[.362, -.086], [.372, -.104], [.348, -.120]], rays: 11, col: '#dfe6e6', op: .02, rayOp: .13, flesh: .12, seg: [6, 7], pose: { out: 42, swing: 34 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){
      if (f.fin == CAUDAL) { vec2 q = f.q; float x = q.x + .010 * n2(q, 40.), wh = smoothstep(1.225, 1.135, x); k.col = mix(k.col, vec3(.88, .90, .90), wh); k.alpha = max(k.alpha, wh * mix(.80, .97, f.ray) * smoothstep(-.02, .10, f.r)); k.guanine = .35 * wh; k.nm = 520.;
        k.alpha *= 1. - .5 * smoothstep(1.17, 1.28, q.x); float b = tailInk(q); k.col = mix(k.col, vec3(.006, .006, .008), b); k.alpha = max(k.alpha, b * .99); k.guanine *= 1. - b; }
      if (f.fin == DORSAL || f.fin == ANAL || f.fin == PELVIC) { float lead = smoothstep(.07, .0, f.a); k.col = mix(k.col, vec3(.80, .86, .88), lead * .7); k.alpha = max(k.alpha, lead * .32); }
    }`,
    look: { clear: .4, clearRough: .24, plateTilt: .55, plateRough: .48, plateGain: .66, trans: .6, flesh: '#ffdcc8', matte: .8 },
    vary: { hue: 12, warp: .006, tone: .16, scars: .05 },
    swim: { env: [.012, -.05, .135], wave: 1.05, pivot: .24, bend: 1.15, lag: 1.0, ripple: 1 },
  };
}
