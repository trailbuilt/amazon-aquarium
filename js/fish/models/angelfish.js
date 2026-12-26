// Freshwater angelfish, Pterophyllum scalare, wild silver form. Proportions from docs/fish-b.md section 1.
export function build(kit) {
  // vertical bars are kit.band()s with the axes swapped: rows are [y, sRear, sFront], sampled with q.yx
  return {
    com: .47,
    profile: [[0, .007, -.005], [.012, .036, -.032], [.04, .092, -.08], [.08, .155, -.137], [.14, .237, -.2], [.2, .297, -.274], [.28, .342, -.362], [.36, .366, -.402], [.45, .383, -.43], [.55, .388, -.458], [.65, .362, -.44], [.75, .268, -.37], [.83, .172, -.262], [.9, .102, -.148], [.95, .085, -.103], [1, .084, -.094]],
    width: [[0, 0], [.01, .034], [.04, .056], [.1, .09], [.2, .138], [.33, .158], [.5, .14], [.7, .092], [.85, .056], [1, .03]],
    mid: [[0, 0], [.1, .0], [.3, -.05], [.6, -.02], [1, -.004]],
    section: [[0, 2, 2, 2], [.12, 2, 1.6, 1.7], [.3, 2.1, 1.4, 1.5], [.55, 2.1, 1.12, 1.15], [.85, 2.4, 1.5, 1.5], [1, 2.3, 1.8, 1.8]],
    mouth: { corner: [.040, -.012], lip: .0052, open: .6 }, operculum: { s: .375, y: -.06, r: .135 }, nostril: [.088, .088, .0042],
    seg: [56, 32], segLow: [26, 16],
    eye: { at: [.242, .034], r: .052, bulge: .36, pupil: .51, iris: /* glsl */`
      float rear = smoothstep(.55, -.35, q.x), top = smoothstep(.35, .85, q.y), n = aqNoise(q * 6. + 2.);
      k.col = mix(vec3(.34, .10, .02), vec3(.42, .012, .010), sat(rear + .45 * n)); k.nm = 612.; k.purity = .82; k.guanine = .30 + .25 * n;
      float g = exp(-pow((rho - .60) / .035, 2.)); k.col = mix(k.col, vec3(.42, .20, .05), g * .6); k.purity = mix(k.purity, 1., g); k.nm = mix(k.nm, 592., g);
      float br = exp(-pow((q.x + .18 - q.y * .25) / .34, 2.)) * smoothstep(.45, .75, abs(q.y)); k.col = mix(k.col, vec3(.035, .008, .006), max(br * .85, top * .7)); k.guanine *= 1. - .85 * max(br, top);` },
    scales: { len: .0185, from: .3, to: 1.03, taper: .5, relief: .0004, edge: .07, tilt: .07 },
    glsl: kit.band('b1', [[-.19, .262, .236], [-.09, .277, .212], [.034, .288, .222], [.13, .318, .25], [.22, .352, .288], [.37, .4, .35]], .07)
      + kit.band('b2', [[-.41, .583, .560], [-.3, .587, .537], [-.12, .582, .52], [.1, .568, .508], [.25, .562, .508], [.42, .558, .515]], .05)
      + kit.band('b3', [[-1.16, 1.07, 1.0], [-.95, .975, .87], [-.75, .9, .79], [-.55, .852, .757], [-.38, .832, .745], [-.1, .826, .742], [.18, .822, .74], [.36, .812, .744], [.5, .822, .768], [.66, .865, .825]], .12)
      + kit.band('mb', [[-.2, .7, .675], [.0, .695, .665], [.2, .69, .655], [.4, .685, .65]], .25)
      + kit.poly('crown', [[-.02, .02], [.1, .22], [.24, .36], [.5, .43], [.72, .36], [.8, .24], [.66, .14], [.5, .17], [.4, .2], [.33, .12], [.3, .0], [.2, -.05], [.1, -.04]])
      + /* glsl */`float tailBar(vec2 q, float fe){ return smoothstep(.968 - fe, .968 + fe, q.x) * smoothstep(1.062, 1.040, q.x - .012 * cos(q.y * 16.)); }`,
    paint: /* glsl */`void paint(P p, inout Skin k){
      vec2 q = p.q, w = wob(q, 22., .006); float id, head = 1. - smoothstep(.34, .39, p.s + .10 * smoothstep(.05, .3, q.y));
      // silver flank: grey pigment under a reflecting layer, every scale tilted a little differently
      k.col = mix(vec3(.25, .24, .205), vec3(.125, .12, .085), smoothstep(-.25, .30, q.y)); k.trans = .5; k.rough = .42;
      float sheen = .36 + .14 * p.sid * p.sm + .40 * fb(q * vec2(1., 1.6), 6.) - .16 * smoothstep(-.15, -.4, q.y); irid(k, 548., .07, sheen, smoothstep(-.02, .06, p.s));
      irid(k, 492., .32, sheen * .9, .55 * smoothstep(.30, .75, aqFbm(q * vec2(5., 8.) + 4.)) * smoothstep(.1, -.3, q.y) * (1. - head));
      scaleTone(k, p, .10); scaleRim(k, p, vec3(.15, .14, .10), .34, .55);
      // golden-brown crown and nape running down to the lateral line
      float cr = sdMask(crown(w + vec2(0., (p.sid - .5) * .03 * p.sm)), .085); vec3 gold = mix(vec3(.205, .138, .032), vec3(.066, .045, .017), smoothstep(.10, .36, q.y - .35 * max(0., .2 - p.s)) * .75 + .25 * smoothstep(.12, .0, p.s)); gold *= .8 + .4 * aqFbm(q * 22.);
      tint(k, gold, cr * .86); irid(k, 564., .40, (.13 + .10 * p.sid * p.sm) * (.6 + .8 * aqFbm(q * vec2(9., 14.))) * mix(1., .45, head), cr); scaleRim(k, p, vec3(.07, .045, .014), .34, .6 * cr);
      k.col *= 1. - .55 * spots(q + 2., .021, vec2(.0018, .0042), 1., .4, .0012, id) * smoothstep(.13, .2, q.y) * smoothstep(.3, .38, p.s) * smoothstep(.8, .7, p.s);
      // dusting of pigment cells, denser on the brow and along the back; pores and fine creases on the bare skin
      float dust = max(spots(q, .0052, vec2(.0005, .0013), 1., .85, .0006, id), spots(q + 9., .0088, vec2(.0008, .0021), 1., .6, .0009, id)); k.col *= 1. - .62 * dust * cr * mix(.55, 1., head); k.guanine *= 1. - .5 * dust * cr;
      k.height += head * (.0009 * fb(q, 20.) + .00022 * fb(q * vec2(1., 1.8), 80.)); k.col *= 1. + head * (.30 * fb(q, 13.) + .16 * fb(q, 48.));
      // head: olive skin without scales, gill cover with pale glittering flecks
      tint(k, vec3(.20, .155, .050), head * smoothstep(.12, -.10, q.y) * mix(.95, .7, smoothstep(-.12, -.28, q.y))); k.guanine *= 1. - .62 * head;
      float ck = ell(w, vec2(.315, -.055), vec2(.062, .105), .02), fl = spots(q + 5., .024, vec2(.0025, .0075), 1., .8, .0022, id); irid(k, 588., .42, .55, ck * .5); irid(k, mix(500., 560., id), .3, .8, ck * fl);
      irid(k, 492., .6, .55 * aqNoise(q * 70.), ell(w, vec2(.258, -.292), vec2(.05, .030), .02) * .75);
      // breast darker and brassy
      tint(k, vec3(.22, .17, .10), .35 * smoothstep(-.26, -.40, q.y) * smoothstep(.45, .3, p.s));
      // bars
      vec3 blk = vec3(.0085, .0085, .011); vec2 bw = wob(q, 8., .009);
      ink(k, vec3(.10, .085, .045), mb(bw.yx, .022) * (.34 + .16 * vr(1.)) * (1. - cr * .3)); ink(k, vec3(.05, .04, .022), ell(w, vec2(.405, .27), vec2(.016, .09), .02) * .35);
      float e1 = inkEdge(p, q, b1_d(bw.yx), .0095); e1 *= .93 - .35 * smoothstep(.2, .34, q.y); ink(k, blk, e1); ink(k, blk, .62 * ell(w, vec2(.327, .02), vec2(.013, .024), .008));
      // width and darkness wander along a bar; in one variant the middle bar thins out half way down
      float gap = step(.5, gV) * step(gV, 1.5) * exp(-pow((q.y + .13) / .045, 2.)), d2 = b2_d(bw.yx) + .007 * n2(vec2(q.y, 1.), 6.) + .015 * gap, d3 = b3_d(bw.yx) + .006 * n2(vec2(q.y, 4.), 5.);
      float b = max(inkEdge(p, q, d2, .010) * (1. - .22 * gap), inkEdge(p, q, d3, .010)); b *= (.985 - .16 * smoothstep(.2, .36, q.y) * (1. - smoothstep(.62, .7, p.s))) * (.965 + .04 * fb(q, 11.)); ink(k, blk, b); nightFade(k, .55 * max(b, e1));
      ink(k, vec3(.010, .010, .012), smoothstep(.958, .976, w.x) * .97);
      // lips
      float sn = smoothstep(.034, .008, p.s); tint(k, vec3(.17, .15, .12), sn * .8); k.guanine *= 1. - .6 * sn;
    }`,
    fins: {
      dorsal: { base: [.375, .895], edge: [[.435, .405], [.5, .455], [.58, .52], [.66, .62], [.76, .745], [.9, .875], [1.06, .965], [1.13, .985], [1.10, .9], [1.055, .76], [1.01, .59], [.97, .40], [.945, .25], [.925, .16]], curve: [.02, -.1], rays: 37, spines: 12, branch: [.35, .62], thick: .0034, segLen: .014, col: '#a2a598', rayCol: '#c9ccc0', baseCol: '#8f8a50', op: .26, rayOp: .58, flesh: .9, ragged: .06, fade: .2, seg: [40, 12] },
      anal: { base: [.575, .955], edge: [[.63, -.545], [.69, -.7], [.78, -.88], [.92, -1.04], [1.08, -1.14], [1.165, -1.18], [1.115, -1.03], [1.065, -.84], [1.03, -.62], [1.005, -.40], [.99, -.24], [.98, -.16]], curve: [-.02, .1], rays: 33, spines: 6, branch: [.35, .62], thick: .0034, segLen: .014, col: '#a5a59c', rayCol: '#cdcdc4', baseCol: '#a8a596', op: .26, rayOp: .58, flesh: .9, ragged: .06, fade: .2, seg: [36, 12] },
      caudal: { edge: [[1.42, .315], [1.375, .27], [1.34, .16], [1.33, 0], [1.34, -.16], [1.385, -.285], [1.44, -.345]], curve: [.10, -.10], rays: 18, branch: [.25, .5], thick: .0036, segLen: .015, col: '#a8a6a2', rayCol: '#d0cec8', baseCol: '#8f8d84', op: .22, rayOp: .58, flesh: .5, ragged: .05, fade: .25, seg: [22, 9] },
      pelvic: { base: [[.33, -.388], [.366, -.40]], edge: [[.77, -1.26], [.735, -1.21], [.54, -.93], [.455, -.72], [.415, -.55]], curve: [-.22, -.13], thread: { w: .011, by: .26 }, flex: 1, rays: 4, spines: 1, branch: [2, 2], thick: .0024, segLen: .02, col: '#9fb2c0', rayCol: '#d3dfe6', baseCol: '#a9b0ac', op: .62, rayOp: .85, flesh: .5, ragged: 0, fade: 0, seg: [3, 30], pose: { out: 14, fold: 9, swing: 10, twist: 6, splay: 4 } },
      pectoral: { base: [[.43, -.095], [.452, -.14]], edge: [[.76, -.045], [.79, -.10], [.77, -.17], [.70, -.225], [.62, -.24]], curve: [.05, -.05], rays: 12, branch: [.5, .8], thick: .0026, col: '#d8dbd4', rayCol: '#e6e6da', op: .05, rayOp: .50, flesh: .25, seg: [9, 8], pose: { out: 46, fold: 7, swing: 34, twist: 26 } },
    },
    finPaint: /* glsl */`void finPaint(Fp f, inout FinSkin k){
      vec2 w = wob(f.q, 14., .008); float web = 1. - f.ray, id;
      if (f.fin == DORSAL || f.fin == ANAL) { bool up = f.fin == DORSAL; float soft = smoothstep(up ? .30 : .14, up ? .40 : .22, f.a);
        // rows of clear windows between the soft rays read as pale bars across the fin
        float d = f.r * f.len, h = aqHash(vec2(f.rid, 7.)), row = smoothstep(.38, .8, abs(fract(d / .055 + .22 * h + .5 * n2(f.q, 5.)) - .5) * 2.) * (.35 + .65 * aqNoise(f.q * 18.)) * smoothstep(.16, .4, f.r); k.alpha *= mix(1., .84 + .5 * row, soft); k.col = mix(k.col, vec3(.60, .64, .64), soft * row * .55);
        vec3 front = up ? vec3(.25, .175, .060) : vec3(.19, .155, .095); k.col = mix(k.col, front, (1. - soft) * .8); k.alpha = mix(k.alpha, max(k.alpha, .74), 1. - soft);
        if (up) k.col = mix(k.col, vec3(.29, .22, .055), .55 * smoothstep(.45, .0, f.r) * smoothstep(.95, .4, f.a));
        float b = b3(w.yx, .012); k.col = mix(k.col, vec3(.010, .010, .014), b); k.alpha = mix(k.alpha, .97, b);
        // scales climb onto the fin base and hide the edge of the body
        float fl = smoothstep(.17, .015, d + .02 * n2(f.q, 26.)) * (1. - b), sc = aqNoise(f.q * vec2(90., 90.)); k.col = mix(k.col, (up ? vec3(.25, .19, .055) : vec3(.33, .32, .27)) * (.7 + .6 * sc), fl * mix(up ? .9 : .8, .95, fl)); if (up) k.col = mix(k.col, vec3(.26, .25, .20), fl * smoothstep(.72, .82, f.q.x)); k.alpha = mix(k.alpha, .98, fl); k.guanine = max(k.guanine, .5 * fl * (.6 + .6 * sc)); k.nm = 545.; k.purity = .15; }
      if (f.fin == CAUDAL) { float row = 0., d = f.q.x - .10 * f.q.y * f.q.y; row = smoothstep(.45, .8, abs(fract(d / .043) - .5) * 2.) * smoothstep(1.07, 1.12, f.q.x);
        k.col = mix(k.col, vec3(.66, .67, .64), row * .6); k.alpha *= .72 + .5 * row; float b = tailBar(f.q, .010); k.col = mix(k.col, vec3(.022, .022, .026), b); k.alpha = mix(k.alpha, .95, b); }
      if (f.fin == PECTORAL) { float lead = smoothstep(.13, .03, f.a); k.col = mix(k.col, vec3(.86, .88, .82), lead * .7); k.alpha = max(k.alpha, lead * .62) * smoothstep(.0, .14, f.r); }
      if (f.fin == PELVIC) { k.col = mix(k.col, vec3(.80, .87, .93), smoothstep(.45, 1., f.r) * .8); k.guanine = .25; k.nm = 478.; k.purity = .3; k.col *= .62 + .3 * smoothstep(.0, .5, f.r); k.alpha *= smoothstep(0., .02, f.r) * mix(1., .42, smoothstep(.12, 1., f.r)); }
    }`,
    variety: 2,
    look: { matte: .92, nightPale: '#6f7069', flesh: '#eadcc6', clear: .2, clearRough: .28, plateTilt: .5, plateRough: .46, plateGain: .66, trans: .7, finTrans: .8, finBump: .35 },
    vary: { hue: 10, warp: .014, shift: .020, tone: .26, scars: .15, night: .3, nightFin: .45, back: .075, belly: .06, fins: .16 },
    swim: { env: [.004, -.03, .075], wave: 1.6, pivot: .5, bend: .5, ripple: 1, fold: .55 },
    tex: { body: 2048, fins: 2048 },
  };
}
