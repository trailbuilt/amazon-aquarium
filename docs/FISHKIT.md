# Fish kit guide

`js/fish/kit.js` turns a species description into geometry, skin maps and animated materials. `js/fish/render.js` draws it. You write one file, `js/fish/models/<id>.js`, exporting `build(kit, sp)` that returns a SPEC. `cardinal.js` is the finished reference. Until your file exists the species uses a generic stand-in.

**After changing how a fish looks, run `node tools/bake-fish.mjs [id ...]`** (about 15 s for all, needs python3 with Pillow). Visitors do not paint: they load finished skins from `js/fish/skins/`. On localhost a model edited since its last bake is painted live, with a warning in the console, so you always see your current code; anywhere else the old skin would be shown. `node tools/bake-fish.mjs --check` lists skins that are out of date. `?paint=1` paints everything live, in the tank and in the gallery.

**Look at it:** `node tools/shot.mjs --page tools/gallery.html --out DIR --q "id=corydoras&view=side"`
Views: `side front top three-quarter macro belly tail back all`. Options: `zoom= dx= dy= amp= phase= bend= pect= pectPhase= flare= mouth= pale= seed= sex=f hour= tannin= n=12 anim=1 bg=hex len=`. `id=all` shows the whole community; `view=crowd` puts `n` individuals side by side to judge how much they differ (`flip=1` = other flank). With no `--cams` the chosen view is used; explicit `--cams` work too, the fish is at (0, 4.7, 0). Always finish in the tank (`index.html?only=substrate,fish`): it is darker and warmer.

## Coordinates
Everything is `[s, y, z]` in standard lengths (SL), exactly as in `fish-a.md` / `fish-b.md`: s = 0 snout tip, 1 = end of peduncle (tails run past 1), y up, z outwards. Describe one side; the other is mirrored. Colours in JS are sRGB hex; colours in GLSL are **linear** (`kit.vec3('#d0101e')` converts).

## SPEC: shape
| Field | Meaning |
|---|---|
| `com` | s of the model origin (.45) |
| `profile` | `[[s, yTop, yBottom]...]`. The first row only sets the height of the snout tip; the nose is rounded automatically. Add rows at s .006-.03 for a blunt snout |
| `width` | `[[s, full width]...]`. `bluntWidth: true` keeps a wide snout (pleco) |
| `mid` | `[[s, y]...]` height of the widest point (default just above centre). Low for corys, high for hatchetfish |
| `section` | `[[s, flank, back, belly]...]` exponents. flank 2 round, 3-5 flat side; back/belly 2 round, 1.2-1.5 sharp keel, 4-5 flat |
| `shape(p, s, v)` | edit the skin point `p = [s, y, z]` in place: humps, cheeks, brows. v = 0 back .. 1 belly, measured along the skin |
| `mouth` | `{corner: [s, y], lip: .003, open: .5}` real slit cut from the snout tip to the corner, opens with the fish's `mouth`. `false` for a closed snout (pleco) |
| `operculum` | `{s, y, r}`: rear edge s, centre y, radius. Relief, slot, breathing. `false` to omit |
| `nostril` | `[s, y, size]` |
| `eye` | `{at: [s, y], r, bulge, pupil: .5, up, fwd, iris: GLSL}`. up/fwd tilt the axis |
| `seg`, `segLow` | `[rings, segments]`, default `[48, 28]` and `[24, 16]` (used when the fish is under 150 px long) |
| `extras(b)` | see below |

## Fins
`fins: {dorsal, anal, caudal, adipose, pectoral, pelvic, extra, extra2}`. The extras are median fins on the back (`up: false` puts them on the belly).

| Field | Meaning |
|---|---|
| `base` | median: `[s0, s1]` (height follows the body). Paired: `[[s, y], [s, y]]` front/top to rear/bottom root. Caudal: omit |
| `edge` | `[[s, y]...]` where the ray **tips** end, first ray to last. The leading edge is the first ray, so do not list it. Paired fins: draw them flat against the flank, in side view |
| `edge` with a third value | `[s, y, a]` pins that tip to ray position a (0 first .. 1 last). Use it for filaments and spiny fronts, where even spacing would lean every ray |
| `curve` | `[first, last]` ray curvature, about -.2 to .2 |
| `rays`, `spines` | total count; how many leading rays are unbranched and thick |
| `branch` | `[r1, r2]` where rays fork, 0 base to 1 tip. Values over 1 switch it off |
| `col, rayCol, baseCol` | membrane, ray, fleshy base. For the tail use a baseCol close to the body end |
| `op, rayOp, flesh, fade` | opacity of membrane, rays, base strength, fade towards the tip (0 for opaque fins, default .55) |
| `thick, segLen, ragged` | ray thickness, joint spacing (SL), edge raggedness |
| `bias` | above 1 crowds tips towards the first ray |
| `cup, wave, sink, round` | 3D curvature, permanent wave, depth of the root, tail base arc |
| `seg` | `[across, along]` grid. Long filaments want 10+ along |
| `thread` | `{w, by}` turns the fin into a filament: a small fan that has narrowed to a thread of width `w` (SL) at `by` (0..1 of its length) |
| `flex` | pelvic fins: how far they trail and swing behind the fish (1 = long soft filament, default .45, .03 = stiff). They follow turns and speed about .4 s late |
| `pose` | paired only, degrees: `out` (spread from the flank), `fold` (at rest), `swing` (beat), `twist`, `splay` (roll to horizontal: 45-80 for corys and plecos) |

`finPaint: 'void finPaint(Fp f, inout FinSkin k){ if (f.fin == CAUDAL) ... }'`. Ids: `DORSAL ANAL CAUDAL ADIPOSE PECTORAL PELVIC EXTRA EXTRA2`. `Fp`: `a` 0 first..1 last ray, `r` 0 base..1 tip, `q` (s, y), `ray` 0..1 on a ray, `rid` ray index, `seg` joint, `len`. `FinSkin`: `col alpha height nm purity guanine`. Opaque fins should set `finShadow: true` (casts a shadow and hides what is behind).

The tail needs no special care: the body narrows to a wedge inside the tail base, borrows the colours of the fin there and dissolves into it. Keep the tail's `baseCol` near the body colour.

## Skin paint
`paint: 'void paint(P p, inout Skin k){...}'`, run once per texel when the skin is baked, supersampled. Later statements cover earlier ones.

- `P`: `q` = (s, y) for sheet coordinates; `sk` = (s, distance along the skin from the back) for unstretched dots on wide fish; `yn` 0 belly..1 back; `v`; `z`; `sid` tone shared by a patch of neighbouring scales; `sh` random per scale; `sv` how crisp the scales are here; `sf` 0 front..1 free edge of the scale; `sm` scale mask. Rows wander, scales shrink towards belly and tail and a few are missing.
- `Skin`: `col` albedo (dark fish .01-.05, pale belly .5-.7), `trans` light bleeding through flesh, `rough`, `height` (SL, relief .0005-.004), `cavity` 0..1, and the reflecting layer `nm purity guanine`.
- **`irid(k, nm, purity, amount, mask)`** is the guanine layer. nm = colour seen when lit from above (blue 470, turquoise 485, green 520, gold 580, red 620); purity 0 = silver, 1 = pure structural colour; amount .1 faint sheen, .5 silver flank, .9 neon stripe. It shifts with angle and dims with the light. Use it for every silver or metallic area, never bright albedo.
- `tint(k, col, mask)` changes pigment only; `ink(k, col, mask)` also hides the reflecting layer (all black bars, stripes and masks); `scaleTone(k, p, amt)`, `scaleRim(k, p, col, width, mask)` (dark net on scale edges).
- **Pattern borders:** `inkEdge(p, q, d, w)` turns a distance `d` (negative inside) into a natural pigment edge: soft, uneven, following scales here and there, with stray pigment cells outside. `w` = softness in SL (.006-.012). Use it for every bar, stripe and mask; a plain `sdMask` looks like cut paper.
- **Night:** `nightInk(k, mask)` marks pigment that spreads in the dark (colour `look.nightInk`), `nightFade(k, mask)` pigment that withdraws (towards `look.nightPale`). Driven by the fish's `pale`; check with `pale=1`.
- **Individuals:** with `variety: 2` in the SPEC the skin is painted twice; `vr(k)` is a random number -1..1 that differs between the versions (k = any constant), for bar position, width or gaps. Each version costs its own colour and reflection map (14 MB at 2048), so only patterned species use it.
- Masks: `ell(q, centre, radii, feather)`, `spots(q, pitch, vec2(rmin, rmax), jitter, probability, feather, out id)`, `bars(x, period, duty, feather)`, `vermi(q, pitch, width)`, `sdMask(distance, feather)`, `gradY(p, top, bottom)`. Noise: `n2(q, freq)` and `fb(q, freq)` in -1..1, `aqNoise`, `aqFbm` in 0..1. `wob(q, freq, amount)` roughens any border; use it on all of them.
- Regions from the sheets, built in JS and put in `glsl`: `kit.band('red', [[s, yTop, yBottom]...])` gives `red(q, feather)`, `red_e(s)` (edges) and `red_d(q)` (distance, for `inkEdge`); `kit.poly('patch', pts)` and `kit.line('stripe', pts)` give a distance, use with `sdMask` (line: `sdMask(stripe(q) - halfWidth, feather)`). Use names starting with a letter you will not reuse.

`scales: {len: .03, rows, from: .24, to: 1, taper: .55, relief: .0008, edge: .1, tilt: .13}` or `false`. Leave `rows` out to get correctly proportioned scales from `len`. Bony plates: `rows: 5, len: .05, relief: .003, edge: .4`. For two-row cory scutes set `scales: false` and draw height yourself.

`eye.iris` is a GLSL body with `q` (x to the snout, y up, 1 = rim), `rho`, `an`, and `k.col nm purity guanine`.

## Extra parts: `extras(b)`
- `b.skin(s, y)` returns `{p, n}` on the skin. Start parts slightly inside: `p - n * .005`.
- `b.tube([[s,y,z]...], {r: [root, tip], sides, seg, color, tip, flat, flex, phase, uv: [s, v], at, mirror})`: barbels, spines, tentacles, filaments. `flex` = sway at the tip in SL. `color` is a hex; or give `uv` alone to borrow the painted skin there.
- `b.sheet((u, v) => [s, y, z], {nu, nv, flip, ...})`: plates, lips, sucker disc. If it looks inside out use `flip`.
- `b.mesh(geometry, {...})`: any BufferGeometry in sheet coordinates.

## Motion, look, variety
- `swim: {env: [a0, a1, a2], wave, pivot, bend, lag, ripple, fold, breathe}`. Side sway at station s is `a0 + a1 s + a2 s^2`; `wave` = body wave length in SL; `pivot` = where turning bend starts; `bend` radians at full turn. Tetra `[.012,-.05,.135]`, wave 1.05. Discus/angelfish `[.004,-.03,.075]`, wave 1.6, pivot .5, bend .5. Catfish `[.02,-.02,.12]`, wave .8. Armoured cory: pivot .45.
- `look: {clear, clearRough, plateTilt, plateRough, plateGain, trans, flesh, finTrans, finBump, bump, irisDepth}`. plateTilt higher = colour always visible from the side; near 0 = silver that only flashes when the fish rolls. plateRough .35 mirror-like, .6 satin.
- `look.matte` 0..1 (default 0) takes the wet gloss off black pigment, so bars and stripes stay black instead of grey under the lamp. `eye.ring` (default .8) is the brightness of the metallic ring around the pupil.
- `vary` sets how much individuals differ: `hue` (nm), `warp` (pattern wobble, SL), `shift` (pattern moved along the body), `tone`, `scars` and `nick` (share of fish with a healed scar or a nicked fin), `back`, `belly`, `fins` (outline and fin length), `night` (trace of the night pattern by day), `nightFin` (dark fin pigment fades at night).
- `tex: {body: 1024, fins: 1024, eye: 256}`: 2048 is worth it for the big patterned cichlids only. Low, medium and touch devices get half size.
- `variants: {m: SPEC, f: SPEC}` instead of a SPEC draws the sexes separately. A smaller female is set by `female` (fraction of the male length) in `species.js`, so that behaviour, picking and the size label agree. A fin's `foldW: a => 0` stops it folding with `flare`.
- `key` and `fragColor` / `fragPars` add custom shader code (a unique `key` is then required).

Fish state: positive `bend` curves nose and tail towards local **+z**, the fish's right: it is turning right.

## Loading
Files: `shape.js` (surfaces, splines, GLSL regions), `paint.js` (the painter), `skins.js` (loads finished skins), `draw.js` (drawing into textures), `kit.js` (geometry and materials).

- **Why the skins are baked:** painting needs 36 shader programs, up to 2 s each to compile on Windows (Direct3D). Loading the finished maps needs one small program.
- **Files:** two WebP pictures per skin, 7 MB in all. `<name>.webp` holds the colours, `<name>-data.webp` one grey area per other channel (opacity, relief, cavity, wavelength and so on). Both are opaque, because colour in an alpha picture gets damaged where alpha is low, and colour compression would blur packed data. The strength of the reflecting layer is stored as a square root, or dark bars turn blocky. `skins/index.js` says where each map lies. Quality settings are at the top of `tools/bake-fish.py`.
- **In the page:** `skins.js` unpacks at most three skins at a time (28 to 94 MB each while open) and draws them into the same render targets the painter would fill, so array layers, mipmaps and the smaller maps of low and medium work the same.
- **When a skin cannot be loaded** the painter takes over. It writes one result per draw on purpose: browsers on Direct3D compile a program with several render targets a second time at its first draw, one after another.
- `prewarm(renderer)` in render.js, called by `main.js` just before the fish module, unpacks skins ahead of time. `fetchSkins()` in skins.js only starts the downloads and may be called much earlier.

## Worked example: a small armoured catfish
```js
export function build(kit) {
  return {
    profile: [[0, .045, .01], [.03, .095, -.022], [.08, .155, -.05], [.15, .205, -.062], [.3, .265, -.082], [.45, .284, -.092], [.62, .212, -.094], [.82, .142, -.088], [1, .078, -.066]],
    width: [[0, 0], [.05, .13], [.15, .22], [.28, .26], [.5, .2], [.75, .11], [1, .05]],
    mid: [[0, .02], [.28, 0], [.6, .02], [1, .005]],
    section: [[0, 2, 2, 3], [.3, 2.2, 1.7, 4.5], [.7, 2.6, 1.8, 3], [1, 2.4, 2, 2]],
    mouth: { corner: [.05, .0], open: .3 }, operculum: { s: .29, y: .05, r: .1 }, nostril: [.07, .11, .006],
    eye: { at: [.195, .132], r: .041, up: .25, pupil: .55, iris: 'k.col = mix(vec3(.05, .03, .02), vec3(.25, .13, .05), smoothstep(.2, .8, q.y)); k.guanine = .35; k.nm = 580.; k.purity = .4;' },
    scales: false,
    glsl: kit.poly('mask', [[.155, .208], [.255, .25], [.262, .19], [.245, .105], [.24, .03], [.195, -.005], [.165, .05], [.15, .12]]) + kit.line('seam', [[.36, .09], [1, .006]]),
    paint: `void paint(P p, inout Skin k){
      vec2 q = wob(p.q, 40., .003); k.col = mix(vec3(.60, .48, .36), vec3(.50, .32, .20), p.yn); k.trans = .5; k.rough = .4;
      irid(k, 570., .2, .3, smoothstep(.95, .6, p.yn));
      float body = smoothstep(.34, .38, p.s), e = fract(p.s / .029 + .25 * sign(seam(p.q) - .001) - abs(p.yn - .5) * .5);   // two rows of overlapping plates
      k.height += body * .0022 * smoothstep(0., .9, e) * smoothstep(1., .93, e); k.cavity *= 1. - .35 * body * smoothstep(.12, 0., e); k.cavity *= 1. - .4 * body * exp(-pow(seam(p.q) / .004, 2.));
      ink(k, vec3(.012, .008, .006), sdMask(mask(q), .006)); irid(k, 520., .4, .5, .6 * ell(p.q, vec2(.275, .07), vec2(.025, .035), .01)); }`,
    extras(b) {
      for (const [s, y, l] of [[.055, -.02, .1], [.07, -.035, .08]]) { const { p, n } = b.skin(s, y); b.tube([p, [s - .02, y - .04, p[2] + n[2] * .02], [s - .03, y - l, p[2] + .02]], { r: [.007, .002], color: '#e6c8b0', flex: .02 }); }
    },
    fins: {
      dorsal: { base: [.47, .62], edge: [[.58, .46], [.68, .4], [.74, .3], [.75, .24]], rays: 8, spines: 1, thick: .004, col: '#6a5c4c', op: .25, rayOp: .5 },
      adipose: { base: [.84, .9], edge: [[.93, .155], [.945, .12]], rays: 3, spines: 1, thick: .004, col: '#d8ccb8', op: .3 },
      anal: { base: [.8, .87], edge: [[.93, -.19], [.95, -.16], [.945, -.11]], rays: 7, col: '#e8e0d0', op: .12 },
      caudal: { edge: [[1.3, .17], [1.2, .06], [1.14, .01], [1.2, -.05], [1.3, -.12]], curve: [.06, -.06], rays: 16, col: '#cfc6b8', op: .12, baseCol: '#b08a68' },
      pectoral: { base: [[.29, -.045], [.32, -.06]], edge: [[.47, -.13], [.48, -.09], [.44, -.06]], rays: 9, spines: 1, thick: .0045, col: '#efe0cc', op: .2, pose: { out: 55, fold: 40, splay: 55, swing: 10 } },
      pelvic: { base: [[.49, -.08], [.52, -.082]], edge: [[.6, -.17], [.62, -.13], [.6, -.095]], rays: 6, col: '#efe4d4', op: .18, pose: { out: 40, splay: 35 } },
    },
    swim: { env: [.015, -.04, .12], wave: 1.3, pivot: .45, bend: .8 },
  };
}
```
