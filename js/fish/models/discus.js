// Heckel discus, Symphysodon discus. Proportions from docs/fish-b.md section 2.
export function build(kit) {
  // vertical bars are kit.band()s with the axes swapped: rows are [y, sRear, sFront], sampled with q.yx
  return {
    com: .48,
    profile: [[0, .011, -.009], [.008, .036, -.026], [.02, .070, -.036], [.04, .120, -.056], [.08, .208, -.106], [.14, .310, -.176], [.2, .384, -.234], [.28, .437, -.293], [.36, .46, -.33], [.45, .478, -.366], [.55, .48, -.383], [.65, .458, -.38], [.75, .405, -.352], [.83, .33, -.296], [.9, .222, -.21], [.95, .135, -.137], [1, .094, -.094]],
    width: [[0, 0], [.008, .036], [.03, .062], [.1, .105], [.22, .16], [.34, .178], [.5, .165], [.7, .115], [.88, .06], [1, .034]],
    mid: [[0, 0], [.12, .02], [.3, .0], [.6, .03], [1, 0]],
    section: [[0, 2, 2, 2], [.12, 2.1, 1.7, 1.7], [.3, 2.35, 1.5, 1.45], [.55, 2.4, 1.25, 1.2], [.85, 2.4, 1.3, 1.3], [1, 2.3, 1.8, 1.8]],
    mouth: { corner: [.034, -.010], lip: .0068, open: .55 }, operculum: { s: .275, y: -.045, r: .125 }, nostril: [.066, .098, .0040],
    seg: [56, 32], segLow: [26, 16],
    eye: { at: [.137, .055], r: .0455, bulge: .36, pupil: .49, iris: /* glsl */`
      float n = aqNoise(q * 5. + 2.), dark = exp(-pow((q.x - .05) / .42, 2.)) * smoothstep(.35, .8, abs(q.y));
      k.col = mix(vec3(.40, .035, .010), vec3(.46, .13, .018), smoothstep(.75, .55, rho) * .8 + .3 * n - .15); k.nm = mix(606., 590., n); k.purity = .75; k.guanine = .32 + .3 * n;
      k.col *= 1. - .82 * dark; k.guanine *= 1. - .8 * dark;` },
    scales: { len: .0145, from: .27, to: 1.03, taper: .45, relief: .00016, edge: .05, tilt: .05 },
    glsl: kit.band('b1', [[-.19, .2, .165], [-.13, .188, .118], [-.05, .174, .094], [.05, .172, .092], [.15, .192, .106], [.24, .212, .13], [.32, .222, .17]], .06)
      + kit.band('b5', [[-.375, .632, .578], [-.3, .637, .548], [-.14, .612, .505], [.02, .598, .49], [.16, .594, .486], [.32, .602, .492], [.44, .604, .52]], .035)
      + kit.poly('face', [[-.02, -.02], [.0, .1], [.12, .29], [.21, .30], [.225, .16], [.215, .05], [.25, -.02], [.262, -.10], [.22, -.19], [.12, -.18], [.03, -.1]])
      + /* glsl */`
      // phase of the flank lines: horizontal, arched over the gill cover, bending down and back on the belly; low noise makes them fork and stop
      float lines(vec2 q){ float y = q.y; y -= .055 * exp(-pow((q.x - .30) / .13, 2.)) * smoothstep(-.12, .12, y) * smoothstep(.42, .15, y); y += .55 * max(0., -.12 - y) * (q.x - .42);
        y += .0034 * sin(q.x * 47. + 14. * fb(q, 3.)) + .017 * n2(q * vec2(.6, 1.25), 8.) + .0085 * n2(q * vec2(.75, 1.), 19.) + .0030 * n2(q, 46.); return y / .0435; }
      float duty(float ph, float w, float fe){ float t = abs(fract(ph) - .5) * 2.; return smoothstep(1. - w - fe, 1. - w + fe, t); }
      float bar9(vec2 q, float fe){ return smoothstep(.958 - fe, .958 + fe, q.x) * smoothstep(1.066, 1.040, q.x - .012 * cos(q.y * 16.)); }`,
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 20., .004), bw = wob(q, 7., .009); float id, fc = sdMask(face(wob(q, 14., .012)), .020), body = 1. - fc, ph = lines(q);
      // ground colour: warm beige-brown, darker along the back
      vec3 g = mix(vec3(.275, .175, .100), vec3(.105, .062, .032), smoothstep(.05, .47, q.y)); g = mix(g, vec3(.27, .145, .055), smoothstep(-.12, -.36, q.y) * .7); g *= .66 + .30 * aqFbm(q * 9.);
      k.col = g; k.trans = .45; k.rough = .44; irid(k, 572., .30, .15 + .10 * fb(q, 6.), body);
      scaleTone(k, p, .12); scaleRim(k, p, vec3(.10, .055, .028), .30, .40);
      float d5 = b5_d(bw.yx) + .0060 * n2(vec2(q.y, 2.), 5.) + .003 * vr(3.);
      // the six faint bars, strongest behind the Heckel bar
      float fb6 = 0.; for (int i = 0; i < 6; i++) { float x = i < 3 ? .255 + .085 * float(i) : .69 + .093 * float(i - 3); float bow = (x - .55) * (.5 * q.y * q.y) * -1.; fb6 += exp(-pow((w.x - x - bow) / .021, 2.)) * (i < 3 ? .5 : 1.); } ink(k, vec3(.060, .036, .022), fb6 * .46 * body); nightInk(k, .80 * min(fb6 * 1.2, 1.) * body * (.8 + .3 * fb(q, 9.)));
      // pale blue lines, one row of glitter cells after another; russet between them
      float brk = smoothstep(-.75, -.1, n2(q * vec2(.55, 1.), 15.)); float ln = duty(ph + .06 * n2(q, 90.), .50 + .14 * n2(q, 5.), .34) * mix(.55, 1., brk), fade = (1. - .75 * smoothstep(.030, .002, d5)) * (.72 + .28 * smoothstep(.80, .35, p.s)) * smoothstep(.49, .40, q.y) * body; float cell = (.62 + .5 * aqNoise(q * vec2(150., 230.)) + .3 * (p.sid - .5) * p.sm) * (.8 + .5 * fb(q, 5.));
      float gap = 1. - ln; tint(k, vec3(.150, .058, .020), gap * gap * fade * .70); tint(k, vec3(.19, .27, .28), ln * fade * .65); irid(k, mix(470., 486., aqNoise(q * 5.)), .50, .42 * cell, ln * fade);
      // face: russet with bright turquoise worm lines that run along the brow and radiate from the eye
      vec2 d = q - vec2(.137, .055); float r = length(d), an = atan(d.y, d.x); tint(k, mix(vec3(.20, .085, .028), vec3(.12, .06, .025), smoothstep(.1, .28, q.y)), fc * .9);
      float brow = smoothstep(.02, .06, q.y - .06), wp = mix((q.y * .75 - q.x * .62) / .026, r / .027 + .35 * an, 1. - brow) + 1.5 * n2(q, 13.) + .6 * n2(q, 34.); float wl = duty(wp, .36, .22) * smoothstep(-.75, -.05, n2(q + 3., 24.)) * fc * smoothstep(.050, .058, r) * smoothstep(.022, .05, p.s) * smoothstep(-.02, .03, r - .045);
      float op = ell(w, vec2(.232, -.035), vec2(.032, .10), .014); irid(k, 482., .42, .42 * (.35 + 1.1 * aqFbm(q * 26.)), op * .8); irid(k, 477., .74, .62 * (.45 + .75 * aqNoise(q * 120.)), wl * (1. - .4 * op)); tint(k, vec3(.05, .16, .16), wl * .5);
      k.height += fc * (.0008 * fb(q, 22.) + .0002 * fb(q, 90.)); k.col *= 1. - .5 * fc * spots(q, .0065, vec2(.0006, .0015), 1., .7, .0007, id);
      // bars 1, 5 and 9: soft, uneven edges that thin out into single cells
      vec3 blk = vec3(.0075, .0062, .0058); float e1 = inkEdge(p, q, b1_d(bw.yx), .0085) * smoothstep(-.20, -.15, q.y); ink(k, blk, e1 * .985);
      float spur = gV > .5 ? ell(bw, vec2(.655 + .02 * vr(6.), .10 * vr(7.)), vec2(.010, .085), .012) * .6 : 0.; float h5 = inkEdge(p, q, d5 + .0015 * (ln - .5), .0125) * (.98 + .03 * fb(q, 12.)); h5 = max(h5, spur * smoothstep(.2, .7, aqFbm(q * 26.))); ink(k, blk, h5 * .985);
      float b9 = smoothstep(.944, .966, w.x + .006 * fb(q, 30.)); ink(k, blk, b9 * .97);
      // lips and chin
      float sn = smoothstep(.036, .012, p.s); tint(k, vec3(.17, .095, .05), sn * .8); k.guanine *= 1. - .8 * sn; k.cavity *= .9 + .1 * body;
    }`,
    fins: {
      dorsal: { base: [.205, .965], edge: [[.225, .435], [.27, .49], [.33, .53], [.42, .562], [.53, .576], [.68, .562], [.82, .52], [.95, .44], [1.05, .35], [1.105, .265], [1.10, .205], [1.055, .16], [1.0, .135]], curve: [.05, -.12], rays: 41, spines: 9, branch: [.3, .6], thick: .0032, segLen: .012, col: '#5a4434', rayCol: '#7d6450', baseCol: '#8a6844', op: .9, rayOp: .96, flesh: .9, ragged: .10, fade: .06, seg: [44, 6] },
      anal: { base: [.385, .965], edge: [[.41, -.40], [.45, -.445], [.56, -.485], [.7, -.505], [.84, -.49], [.97, -.43], [1.065, -.345], [1.105, -.26], [1.095, -.2], [1.05, -.155], [1.0, -.13]], curve: [-.05, .12], rays: 38, spines: 8, branch: [.3, .6], thick: .0032, segLen: .012, col: '#6a4426', rayCol: '#8d6440', baseCol: '#a8794c', op: .9, rayOp: .96, flesh: .9, ragged: .09, fade: .06, seg: [40, 6] },
      caudal: { edge: [[1.255, .185], [1.29, .15], [1.31, .08], [1.315, 0], [1.31, -.08], [1.29, -.15], [1.255, -.185]], curve: [.08, -.08], rays: 18, branch: [.28, .55], thick: .0034, segLen: .012, col: '#4f463b', rayCol: '#80735f', baseCol: '#3a3028', op: .5, rayOp: .74, flesh: .6, ragged: .05, fade: .3, seg: [18, 7] },
      pelvic: { base: [[.245, -.25], [.295, -.285]], edge: [[.52, -.60], [.50, -.575], [.43, -.475], [.39, -.41], [.36, -.355]], curve: [-.12, -.08], thread: { w: .034, by: .5 }, flex: .7, rays: 5, spines: 1, branch: [.6, 2], thick: .0050, col: '#65371a', rayCol: '#8a5626', baseCol: '#7a5230', op: .78, rayOp: .96, flesh: .5, ragged: .03, fade: .35, seg: [4, 18], pose: { out: 14, fold: 7, swing: 9, twist: 6, splay: 6 } },
      pectoral: { base: [[.280, -.068], [.292, -.102]], edge: [[.52, -.02], [.545, -.07], [.54, -.13], [.50, -.185], [.43, -.215]], curve: [.05, -.05], rays: 13, branch: [.45, .75], thick: .0028, col: '#d9c6a4', rayCol: '#e2cfa8', op: .06, rayOp: .32, flesh: .3, seg: [9, 8], pose: { out: 48, fold: 8, swing: 34, twist: 26 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){
      vec2 q = f.q, w = wob(q, 16., .006); float id, d = f.r * f.len;
      if (f.fin == DORSAL || f.fin == ANAL) { bool up = f.fin == DORSAL; float s = up ? 1. : -1., rear = smoothstep(.62, .95, f.a), out1 = smoothstep(.45, 1., f.r);
        vec3 g = up ? mix(vec3(.105, .060, .034), vec3(.040, .030, .026), smoothstep(.1, .6, f.r)) : mix(vec3(.21, .10, .035), vec3(.070, .042, .028), smoothstep(.25, .9, f.r)); k.col = mix(g, g * 1.7, f.ray * .6);
        // slanting turquoise streaks that break up into dots towards the soft rear corner
        float ph = dot(w, vec2(.46 * -s, .89)) / .0265 + 1.3 * n2(q, 9.) + .5 * n2(q, 24.), dash = smoothstep(-.35, .25, n2(q * vec2(1., .7), up ? 26. : 13.) + (up ? .1 : .45)); float st = duty(ph, up ? .46 : .54, .16) * dash * smoothstep(1.02, .80, f.r) * (1. - .85 * rear);
        st = max(st, rear * spots(vec2(f.a * 1.05, d) , .027, vec2(.004, .0082), .5, .85, .0022, id) * smoothstep(1., .85, f.r)); st *= .55 + .45 * smoothstep(.0, .12, f.r);
        k.col = mix(k.col, vec3(.10, .24, .25), st * .75); k.nm = 478. + 8. * n2(q, 6.); k.purity = .62; k.guanine = st * (.5 + .6 * aqNoise(q * 90.));
        float red = up ? smoothstep(.86 - .20 * rear, .97 - .1 * rear, f.r) * smoothstep(.12, .4, f.a) : smoothstep(.90 - .1 * rear, 1., f.r) * .7; k.col = mix(k.col, up ? vec3(.24, .030, .018) : vec3(.20, .055, .028), red * .85); k.guanine *= 1. - .8 * red;
        k.alpha = mix(.95, .80, out1 * rear); float fl = smoothstep(.075, .012, d + .022 * n2(q, 24.)); k.col = mix(k.col, (up ? vec3(.120, .070, .036) : vec3(.20, .115, .050)) * (.7 + .6 * aqNoise(q * 110.)), fl * .85); k.guanine *= 1. - .55 * fl; }
      if (f.fin == CAUDAL) { float dt = spots(vec2(f.a * .34, q.x), .030, vec2(.0035, .0065), .35, .9, .002, id) * smoothstep(1.07, 1.11, q.x); k.col = mix(k.col, vec3(.52, .50, .42), dt * .75); k.alpha = max(k.alpha, dt * .7);
        k.col = mix(k.col, vec3(.26, .15, .07), .5 * smoothstep(1.2, 1.06, q.x)); float b = bar9(q, .008); k.col = mix(k.col, vec3(.0085, .0072, .0068), b); k.alpha = mix(k.alpha, .97, b); }
      if (f.fin == PECTORAL) k.alpha *= smoothstep(.0, .14, f.r);
      if (f.fin == PELVIC) { float lead = smoothstep(.30, .08, f.a); k.col = mix(k.col, vec3(.13, .032, .012), smoothstep(.3, .9, f.a) * .6); k.col = mix(k.col, vec3(.12, .30, .28), lead * .8 * smoothstep(.95, .4, f.r)); k.nm = 490.; k.purity = .7; k.guanine = lead * .8 * smoothstep(1., .5, f.r); }
    }`,
    finShadow: true, variety: 2,
    look: { flesh: '#ffd2a8', clear: .24, clearRough: .28, plateTilt: .55, plateRough: .5, plateGain: .66, trans: .6, finTrans: .45, finBump: .6 },
    vary: { hue: 16, warp: .022, shift: .018, tone: .36, scars: .15, night: .9, back: .06, belly: .06, fins: .13 },
    swim: { env: [.004, -.028, .065], wave: 1.7, pivot: .5, bend: .5, ripple: .8, fold: .35 },
    tex: { body: 2048, fins: 2048 },
  };
}
