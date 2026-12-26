// Brown (diptail) pencilfish, Nannostomus eques. Proportions and stripes from docs/fish-a.md.
export function build(kit) {
  return {
    com: .45,
    profile: [[0, .010, -.006], [.006, .013, -.010], [.02, .018, -.015], [.05, .029, -.026], [.1, .046, -.042], [.15, .058, -.055], [.2, .067, -.067], [.3, .085, -.086], [.4, .098, -.099], [.5, .104, -.103], [.57, .101, -.098], [.65, .085, -.088], [.75, .066, -.075], [.85, .050, -.056], [.92, .043, -.046], [1, .043, -.047]],
    width: [[0, 0], [.008, .020], [.03, .036], [.08, .070], [.13, .095], [.2, .115], [.35, .132], [.5, .124], [.65, .100], [.8, .070], [.92, .048], [1, .036]],
    mid: [[0, .002], [.3, 0], [.6, -.004], [1, -.002]],
    section: [[0, 2, 2, 2], [.15, 2.1, 2.1, 2], [.5, 2.1, 2, 1.9], [1, 2.2, 1.9, 1.9]],
    mouth: { corner: [.020, -.003], lip: .0026, open: .45 }, operculum: { s: .232, y: -.010, r: .062 }, nostril: [.062, .026, .0024],
    eye: { at: [.125, .006], r: .040, bulge: .42, pupil: .60, up: .03, iris: /* glsl */`
      float b = aqNoise(q * 10.), v = aqNoise(q * 4. + 3.), up = smoothstep(.55, .9, rho + .25 * q.y) ; k.col = mix(vec3(.52, .46, .34), vec3(.20, .055, .025), up) * (.6 + .6 * b); k.nm = 575.; k.purity = .18; k.guanine = .75 * (.5 + .7 * v) * (1. - .75 * up); float st = smoothstep(.30, .15, abs(q.y + .05)) * smoothstep(.62, .8, rho); k.col = mix(k.col, vec3(.03, .016, .01), st * .75); k.guanine *= 1. - .7 * st;` },
    scales: { rows: 11, len: .036, from: .205, to: 1.02, relief: .0007, edge: .10, tilt: .12, taper: .5 },
    glsl: kit.band('silver', [[.0, .009, .003], [.06, .018, .004], [.2, .038, .012], [.45, .050, .012], [.65, .046, .010], [.85, .032, .006], [1, .022, .003]], .02)
      + kit.band('dark', [[0, .004, -.007], [.09, .005, -.020], [.2, .013, -.034], [.45, .013, -.042], [.65, .010, -.040], [.85, .006, -.036], [1.02, .003, -.046]], .02)
      + kit.band('upper', [[.18, .052, .042], [.45, .068, .056], [.65, .062, .050], [.95, .032, .024]], .06) + kit.band('low', [[.22, -.052, -.064], [.45, -.064, -.080], [.65, -.060, -.074], [.78, -.055, -.066]], .06)
      + kit.poly('shoulderN', [[.40, .10], [.48, .095], [.46, .0], [.41, -.075], [.33, -.07], [.37, .0]]) + kit.poly('rearN', [[.76, .055], [.87, .04], [.85, -.03], [.76, -.05], [.74, .0]]),
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = q + vec2(fb(q, 30.), fb(q + 7., 42.)) * .0045; float id, head = 1. - smoothstep(.19, .24, p.s);
      k.col = vec3(.50, .44, .32); k.trans = .65; k.rough = .44;
      // olive back: every scale has a dark rim
      float bk = smoothstep(.030, .044, q.y + .02 * smoothstep(.6, 1., p.s)); tint(k, mix(vec3(.150, .112, .050), vec3(.060, .043, .019), smoothstep(.72, 1., p.yn)), bk); scaleTone(k, p, .16 * bk); scaleRim(k, p, vec3(.020, .010, .005), .36, .95 * bk); irid(k, 566., .30, .03 + .08 * p.sid, bk * p.sm);
      // belly
      float be = 1. - smoothstep(-.050, -.040, q.y); tint(k, vec3(.62, .60, .53), be); irid(k, 520., .10, .40 * (.7 + .6 * p.sid), be);
      // bright stripe
      float grain = .70 + .5 * aqNoise(q * vec2(120., 320.)), si = silver(w, .004); tint(k, vec3(.40, .355, .25), si); irid(k, 566., .16, (.26 + .30 * p.sid) * grain * (.65 + .55 * smoothstep(-.6, .7, fb(q * vec2(1., 2.), 7.))), si);
      // speckled brown lines above and below
      vec3 br = mix(vec3(.055, .022, .011), vec3(.022, .010, .006), aqFbm(q * 50.)); float brk = .55 + .45 * smoothstep(.2, .75, p.sf) * p.sm; float up = upper(w, .008) * smoothstep(.25, .5, aqNoise(q * vec2(28., 40.)) * .7 + .5 * p.sf * p.sm); ink(k, br * 1.4, up * .85);
      float lo = low(w, .009), pg = smoothstep(-.036, -.046, q.y) * smoothstep(-.070, -.05, q.y); float dens = sat(lo * .95 + pg * .4) * smoothstep(.12, .26, p.s) * smoothstep(1., .8, p.s); ink(k, br, .9 * max(spots(q, .0068, vec2(.0014, .0030), 1., dens, .0008, id), spots(q + 4., .0050, vec2(.0009, .0019), 1., dens * .8, .0006, id))); tint(k, br * 3., lo * .45);
      // main stripe, snout to lower tail lobe, built from scale-sized blotches
      vec2 e = dark_e(p.s); float saw = (p.sf - .55) * .0075 * mix(.35, 1.2, p.sv) * p.sm + (p.sh - .5) * .0045 * p.sm; float dk = dark(w + vec2(0., (q.y > (e.x + e.y) * .5 ? -1. : 1.) * saw), .0040); ink(k, mix(vec3(.030, .013, .008), vec3(.012, .006, .004), smoothstep(e.y, e.x, q.y)) * (1. + .5 * p.sid), dk * mix(1., .80 + .2 * smoothstep(.1, .5, p.sf), p.sm));
      // in the dark the stripes withdraw and blotches come up on the shoulder and before the tail
      nightFade(k, .72 * dk * smoothstep(.16, .30, p.s)); nightFade(k, .4 * max(up, lo) * step(dk, .5)); vec2 nw = wob(q, 13., .016); nightInk(k, .92 * sdMask(shoulderN(nw), .020)); nightInk(k, .85 * sdMask(rearN(nw), .018)); nightInk(k, .6 * ell(nw, vec2(.19, -.015), vec2(.025, .035), .014));
      // head: silver cheek with fine dust, brown crown, red flecks on the upper lip
      float ck = head * smoothstep(-.012, -.026, q.y); irid(k, 540., .12, .42 * (.5 + .7 * aqFbm(q * 45.)), ck); tint(k, vec3(.135, .085, .040), head * smoothstep(.62, .80, p.yn) * .85);
      tint(k, vec3(.36, .035, .012), .75 * ell(w, vec2(.034, .0165), vec2(.020, .0035), .002)); irid(k, 588., .5, .3, ell(w, vec2(.075, .026), vec2(.022, .0045), .003));
      float mel = max(spots(q, .0052, vec2(.0005, .0012), 1., .65, .0005, id), spots(q + 9., .0034, vec2(.0003, .0007), 1., .6, .0004, id)); k.col *= 1. - .65 * mel * (1. - .7 * si);
      ink(k, vec3(.015, .009, .006), .65 * smoothstep(.016, .004, p.s)); // dark lips
      float te = smoothstep(.975, 1.02, p.s), ry = abs(fract(q.y * 86. + .12 * n2(q, 60.)) - .5) * 2.; k.guanine *= 1. - te; tint(k, q.y > -.004 ? mix(vec3(.060, .042, .021), vec3(.120, .092, .048), ry) : mix(vec3(.020, .012, .008), vec3(.045, .025, .015), ry), te);
    }`,
    fins: {
      dorsal: { base: [.545, .64], edge: [[.630, .212], [.672, .224], [.712, .206], [.735, .168], [.735, .128]], curve: [.05, .08], rays: 10, spines: 1, col: '#d3d2b8', rayCol: '#5c523c', op: .06, rayOp: .48, thick: .0024, ragged: .05, seg: [9, 7], fade: .35 },
      anal: { base: [.74, .84], edge: [[.822, -.135], [.868, -.146], [.910, -.132], [.926, -.104], [.915, -.080]], curve: [-.08, -.1], rays: 11, spines: 1, col: '#1b1413', rayCol: '#0d0908', op: .72, rayOp: .95, thick: .0030, ragged: .05, seg: [9, 7], fade: .12, flesh: .2, baseCol: '#1b1210' },
      caudal: { baseCol: '#6e5a3c', flesh: .5, edge: [[1.165, .086, 0], [1.192, .066, .08], [1.198, .036, .20], [1.165, .008, .32], [1.108, -.012, .42], [1.140, -.045, .52], [1.168, -.096, .64], [1.166, -.152, .77], [1.132, -.194, .89], [1.082, -.190, 1]], curve: [.10, -.06], rays: 19, col: '#cfd0b8', rayCol: '#a8a88c', op: .06, rayOp: .36, thick: .0024, ragged: .04, branch: [.3, .6], seg: [22, 9], fade: .15 },
      pelvic: { base: [[.505, -.098], [.53, -.098]], edge: [[.588, -.205], [.622, -.208], [.636, -.180], [.622, -.145]], rays: 9, spines: 1, flesh: .2, col: '#ccd6da', rayCol: '#8d9a9c', op: .08, rayOp: .42, seg: [7, 6], fade: .2, pose: { out: 30 } },
      pectoral: { base: [[.246, -.046], [.256, -.066]], edge: [[.345, -.070], [.356, -.094], [.335, -.116]], rays: 11, col: '#e2e8e6', rayCol: '#b7bdb8', op: .03, rayOp: .24, flesh: .12, seg: [6, 7], pose: { out: 48, swing: 34, splay: 10 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){ vec2 q = f.q; float id;
      if (f.fin == CAUDAL) { float lo = smoothstep(.40, .455, f.a + .02 * n2(q, 30.)); vec3 c = mix(vec3(.040, .025, .016), vec3(.010, .006, .005), f.ray);
        float fl = step(.55, fract(f.r * f.len / .016 + aqHash(vec2(f.rid, 3.)))) * (1. - f.ray) * smoothstep(.25, .45, f.r) * smoothstep(.98, .8, f.r); c = mix(c, vec3(.26, .050, .018), fl * .30 * smoothstep(.3, .8, aqNoise(q * 40.))); c = mix(c, vec3(.36, .28, .17), fl * .42 * smoothstep(.5, .8, aqNoise(q * 26. + 9.))); k.col = mix(k.col, c, lo); k.alpha = mix(k.alpha, mix(.80, .97, f.ray) * (1. - .35 * smoothstep(.86, 1., f.r)), lo);
        float pt = smoothstep(.36, .41, f.a) * (1. - smoothstep(.475, .52, f.a)) * smoothstep(.10, .25, f.r) * smoothstep(.82, .55, f.r); k.col = mix(k.col, vec3(.80, .70, .46), pt * mix(1., .55, f.ray)); k.alpha = max(k.alpha, pt * .92); }
      if (f.fin == CAUDAL && f.a < .40) { float b = smoothstep(1.105, 1.045, q.x + .018 * n2(q, 60.)) * mix(.35, 1., f.ray); k.col = mix(k.col, vec3(.075, .055, .028), b); k.alpha = max(k.alpha, b * .9); }
      if (f.fin == ANAL) { float m = smoothstep(.72, .88, f.r) * smoothstep(1., .93, f.r); k.col = mix(k.col, vec3(.30, .030, .014), m * .6 * (1. - f.ray)); float bl = smoothstep(.10, .0, f.a) * smoothstep(.3, .8, f.r); k.col = mix(k.col, vec3(.45, .62, .80), bl * .8); }
      if (f.fin == PELVIC) { float t = smoothstep(.72, .98, f.r + .10 * n2(q, 30.)); k.col = mix(k.col, vec3(.26, .48, .78), t * .7); k.alpha = max(k.alpha, t * mix(.18, .62, f.ray)); k.nm = 470.; k.purity = .8; k.guanine = .5 * t; }
    }`,
    look: { nightInk: '#4a2a20', nightPale: '#a9a99c', clear: .42, clearRough: .24, plateTilt: .55, plateRough: .48, plateGain: .66, trans: .45, flesh: '#ffe0c8', matte: .9 },
    vary: { hue: 10, warp: .006, tone: .2, scars: .05 },
    swim: { env: [.006, -.045, .115], wave: 1.2, pivot: .45, bend: .9, lag: 1.0, ripple: 1 },
  };
}
