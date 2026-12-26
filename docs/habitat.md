# Habitat sheet: Rio Negro / central Amazon flooded-forest margin

Target: 2.4 m wide, about 1,900 L. A working size of 2.4 x 0.9 x 0.9 m gives 1,944 L gross.

**Evidence tags.** `[S]` sourced (list at end). `[D]` calculated here from sourced constants. `[B]` general background knowledge, not checked against a source for this sheet. `[E]` modelling estimate. **Every colour hex is `[E]`** unless marked `[D]`: no source gave measured colours. Hexes are sRGB under neutral white light, before water tint; set them through three.js colour management, not as raw linear values.

## 0. Honest framing

- Blackwater has few submerged plants. Acid, nutrient-poor, dark water limits them `[S1]`, and food webs lean on submerged leaf litter instead `[S2]`.
- A plot survey of blackwater igapo herbs listed none of Cabomba, Salvinia, Pontederia, Pistia, Limnobium, Echinodorus/Helanthium or Nymphaea. It did list *Utricularia foliosa*, *U. gibba* and *U. olivacea* `[S3]`. Absence from plots is not proof of absence from the region.
- So the strict scene is **sand + litter + wood + roots + a few floaters**. The planted parts are a margin/clearwater/floodplain-lake blend, normal for a display tank but not a literal igapo.
- Composition `[E]`: litter 50-65% of floor, bare sand 20-30%, plants under 15-20%, floaters 15-25% of surface (leave open water for light shafts). Put swords in one brighter corner.

## 1. Plants

### 1.1 Which are appropriate

| Plant | Amazon standing | Use |
|---|---|---|
| *Echinodorus grisebachii* (trade: 'Bleherae', 'Amazonicus') | Reported native to the Amazon Basin, ranging from Central America to Brazil/Bolivia `[S4]`. The exact origin of the 'Bleherae' form is unclear `[S5]`. Kew now uses *Aquarius grisebachii*, with *E. bleherae* as a synonym `[S6]` | Main feature plant, 3-5 plants |
| *Echinodorus horizontalis* (Kew: *Aquarius horizontalis*) | Northern South America: Venezuela, Colombia, Guyana, Ecuador, Peru, northern Brazil `[S28]` | Optional, 1-2 low, shaded plants |
| *Helanthium tenellum* | Very wide Americas range including South America `[S7]`; not specifically blackwater | Small foreground patch on open sand |
| *Cabomba furcata* | Central and South America, including Brazil and Peru `[S8]` | Red accent, one clump |
| *Cabomba aquatica* | Kew range includes northern Brazil and the Guianas `[S9]` | Green alternative; use one species, not both |
| *Utricularia foliosa* | Recorded in blackwater igapo `[S3]` | **Most authentic submerged plant**: free-floating fine strands |
| *Salvinia auriculata* | Neotropical; Salviniaceae common in a Negro-side survey `[S10]` | Main small floater |
| *Limnobium laevigatum* (Kew: *Hydrocharis laevigata*) | Mexico and the Caribbean through South America to Buenos Aires `[S11]`; accepted name `[S29]` | Medium floater |
| *Pontederia (Eichhornia) crassipes* | Native range centred on Amazonia `[S12]`; whitewater/floodplain-lake character | 0-2 plants |
| *Pistia stratiotes* | Pantropical today; whether it is native to South America is debated `[S30]`. Presence in nutrient-rich Amazon floodplain is unverified `[B]` | 0-3 plants; least blackwater-like |

### 1.2 Geometry

| Plant | Leaf shape | Leaf length x width, cm | Count | Venation |
|---|---|---|---|---|
| *E. grisebachii*, species-level | Strap to narrow lance, entire edge, pale green | Submerged blade 7.5-22.5 x 0.3-1.7; triangular petiole 1.5-7.5 x 0.2-0.3 `[S13]` | 10-25 `[E]` | 1-3 main veins submerged, 3-7 emersed; short translucent lines `[S13]` |
| 'Bleherae' (**use this**) | Lance, widest near middle, tapered both ends | Whole leaf up to 60; blade 3-6 wide `[S14]`. Model 30-50 total, with petiole 20-30% `[E]` | 20-40; old plants can exceed 50 `[S14]` | Strong midrib + 1-2 parallel pairs converging at tip; ladder cross-veins `[E]` |
| *E. horizontalis* | Ovate, heart-shaped base, held near-horizontal | Blade 10-17 x 5-8, on a petiole about 2-4x blade length; Flora of the Guianas gives larger blades, 10-25 x 10-15 `[S28]` | 8-15 `[E]` | Usually 7, curved from base `[S28]` |
| *H. tenellum* | Grass-like, flat, pointed | Up to 15 in low light `[S7]`; model 4-9 x 0.15-0.3 `[E]` | 6-14 per plantlet `[E]` | Midrib only at this scale |
| *C. furcata* | Fan, repeatedly forked, in **whorls of 3**, often opposite pairs near the tip `[S8][S15]` | Lamina ~4, petiole 1-2 `[S15]`; segments 0.03-0.06 wide `[E]` | Whorl every 1-2.5 of stem, closer at tip `[E]` | None visible |
| *C. aquatica* | As above but **opposite pairs** `[S31]`, rounder fan `[B]` | 4-7 across `[E]`; 3-7 primary divisions (genus) `[S16]` | Pair every 2-4 `[E]` | None visible |
| *Utricularia foliosa* | Feathery divided strands, bladder traps 1-2 mm `[S32]` | Strand 40-120, leaf 5-12 `[E]`; published leaf maxima conflict, 15 or 45 `[S32]` | Leaf every 1-2 `[E]` | None |
| *S. auriculata* | Oval to round, slightly folded, paired | 1.5-2.0 x 1.8-2.5, often wider than long `[S33]`; another source gives up to 2 x 0.8-1.8 `[S17]` | 2 floating + 1 rootlike leaf per node; 4-12 nodes `[E]` | Fine midrib; rows of eggbeater hairs `[S17]`; 2-4 mm length is **unverified** here (the source describes *S. molesta*) |
| *L. laevigatum* | Round to heart-shaped, thick | 2-5 x 0.8-4 `[S11]` | 5-10 per rosette `[E]` | 5-7 faint arcs `[E]` |
| *P. crassipes* | Round to kidney, glossy, on a bulbous petiole | About 5-13 long and wide, up to 15 `[S12]` | 5-10 `[E]` | Many fine parallel arcs |
| *P. stratiotes* | Wedge/fan, blunt, velvety, open rosette | Commonly 2-15 `[S18]`; model 4-9 | 8-16 `[E]` | 6-10 deep ribs from base `[E]` |

### 1.3 Colour, roots, growth and sway

| Plant | Young | Mature | Old | Underside |
|---|---|---|---|---|
| 'Bleherae' | `#9dbb52` (some `#a9854a`) | `#4f7a2c` | `#8a8433` going `#6b4f26`, holes and brown tip | `#7f9c58` |
| *E. horizontalis* | `#8a5a3c` | `#3f6b34` | `#7b7436` | `#7c8f5c` |
| *H. tenellum* | `#a3c45a` | `#6c9a3a` (strong light `#8d6a3a`) | `#a39a4c` | `#8bad5a` |
| *C. furcata* | `#d0584a` | `#a2433c` to `#7a3b46` | `#6b5a35` | same; stem `#8a4a3a` |
| *C. aquatica* | `#a8cf5c` | `#5f9a3a` | `#7f8240` | same; stem `#7c8a45` |
| *U. foliosa* | `#a5b85a` | `#6f8638` | `#6a5a34` | same; traps `#3d3326` |
| *S. auriculata* | `#a9cf6a` | `#6f9f45` + pale hair sheen `#cfdcb4` | `#8a6a36` | `#8d8a56`; rootlike leaf `#6a4a2c` |
| *L. laevigatum* | `#a6d065` | `#5f9a3c` | `#b3a748` | `#b9cc94` spongy centre |
| *P. crassipes* | `#8cc257` | `#4a8a35` | `#9a8a3c` | `#7fa85c`; petiole `#9cc46a` |
| *P. stratiotes* | `#bcd98a` | `#86b45c` | `#c2b560` | `#c4d3a8` |

| Plant | Roots | Growth habit | Sway |
|---|---|---|---|
| Swords | White-buff `#d8cba8`, 1-2 mm, mostly buried; short thick rhizome | Rosette. Outer leaves oldest and lowest; new leaves rise from centre. Occasional runner stalk with plantlets | Stiff petiole, soft blade. Tip travel 2-4 cm, 0.25-0.4 Hz; phase lag along leaf |
| *H. tenellum* | Fine white, buried | Runner chains: plantlet every 3-6 cm in near-straight lines | Tip 0.3-0.8 cm, 0.5-0.8 Hz; travelling patch waves |
| *Cabomba* | Thin white threads from lower nodes | Upright stems, bare below, bushy crown; bend and trail at surface | Whole stem bends: 4-8 cm at top, 0.15-0.3 Hz, plus fine flutter |
| *Utricularia* | **None** | Drifts just under surface, tangles in wood | Drifts with flow; long slow curve |
| *Salvinia* | **No true roots**; hanging divided leaf `[S17]`, 2-5 cm `[E]` | Branching mat | Rides waves as linked rafts |
| *Limnobium* | White-green, fine laterals; main root to 30 cm, side roots to 10 cm `[S11]`; model 8-25 cm | Rosettes joined by runners; young flat, crowded leaves rise | Raft bob; roots lag by 0.5-1 s |
| *P. crassipes* | Dense feathery, dark purple to black `[S34]`, `#2e2630`, 15-40 cm `[E]` | Rosettes on stolons; petiole swelling fades when crowded `[S12]` | Slow bob |
| *Pistia* | Feathery, to 50 cm `[S18]`, buff `#b8ab88` tips paler; model 10-25 | Rosettes on short stolons | Slow bob |

All sway numbers are `[E]` for gentle flow of 2-6 cm/s; double them near a filter outlet. Leaves should shadow, transmit light (yellow-green `#b6cf4a` when backlit, roughly 10-25%) and carry pearling only sparingly: tannin water with low light rarely shows it.

### 1.4 Riparian roots and emergent margin

- Fine adventitious root curtains from the bank or over-tank trees are a signature element. Main strands 1-4 mm, laterals 0.2-0.6 mm, length 20-70 cm, in clumps of 30-150 `[E]`. New tips `#e2cfa6`/`#c98a63`, mature `#6f4327`, old `#3a2619`.
- *Montrichardia arborescens* (tall arum) is recorded at both igapo sites in the survey `[S3]`: suitable as 2-4 cm thick stems at a back corner.

## 2. Hardscape

### 2.1 Wood

All dimensions `[E]`.

| Element | Geometry | Colours, submerged |
|---|---|---|
| Buttress/large root | Tapers 14 to 4 cm over 0.8-1.6 m; enters from the top rear, forks 2-4 times | `#4a3222`, recess `#21160f`, worn ridge `#7d5c3d` |
| Root tangle | 20-50 roots, 0.6-3 cm thick; cross, touch and re-root in sand; bends of 20-60 degrees | `#5a3d28`, `#3a281b` |
| Submerged branches | 1-4 cm, forks 35-65 degrees, broken ends; many angled down from above | `#53402e`, bark flakes `#2f241a` |
| Twigs | 2-8 mm x 5-40 cm, lying in litter | `#4c3623` to `#251a12` |

Wood is wet: roughness 0.6-0.85 with no gloss under water. Add longitudinal fibre normals, few knots. Leave caves 8-20 cm wide for catfish and dwarf cichlids. Silt collects on upward faces.

### 2.2 Leaf litter

Central Amazon stream litter banks are real structures: about 20 fish species and roughly 100 fish per square metre were found in one Taruma-Mirim study `[S19]`. Submerged leaves decay slowly `[S20]`, so mix all stages. Igapo leaf dimensions below are visual estimates; a species-level length table was not recovered.

| Leaf type | Shape | L x W, cm | Share |
|---|---|---|---|
| Leathery ellipse (default) | Entire, drip tip, clear midrib, 8-12 vein pairs | 8-16 x 3-7 | 45% |
| Narrow lance | Willow-like, slightly curled | 7-14 x 1.5-3 | 20% |
| Large oval | Blunt tip, cupped | 16-28 x 8-14 | 10% |
| Legume leaflet | Small oblong, uneven base | 1-4 x 0.5-1.5 | 15% by count |
| Fragments/skeletons | Torn margin, vein mesh | 2-10 | 10% |

| Stage | Age guide `[E]` | Hexes | Look |
|---|---|---|---|
| Fresh fallen | 0-1 week | `#b08a3a`, `#8f7a35`, `#a5532e` | Smooth, waxy, may float |
| Early | 1-6 weeks | `#8a5327`, `#74431f` | Flat to curled, tannin-stained |
| Middle | 1-6 months | `#553319`, `#45301f` | Matt, biofilm patches, chewed holes |
| Late | 6+ months | `#2f2118`, `#3b2c20` | Soft, holed, broken |
| Skeleton | variable | `#8b7350` veins, alpha gaps | Lace; let light through |
| Fine detritus | - | `#4a3a29`, `#2a2019` | 1-5 mm flakes and fluff in hollows |

Layering: 1-3 leaves deep on open ground, 6-15 cm banks against roots and in the rear corner, thinning to single leaves on sand. Randomise pitch 0-35 degrees; include 5-10% on edge. Curl radius 5-20 cm. Fish passing within 5 cm should nudge the top leaves and lift a small detritus puff.

### 2.3 Seed pods and fruit `[E]`

- Flat legume pods 6-20 x 1.5-4 cm, twisted halves, `#4b2d1a`, inner face `#8a6846`: 6-12.
- Woody lidded capsules (Lecythidaceae type, cup with open rim) 4-10 cm, `#5b3f28`: 2-4.
- Three-lobed rubber-tree-type capsule pieces 3-5 cm and mottled seeds 2-3 cm, `#6e4c30` with `#2e1d12`: 5-10.
- Palm fruits/seeds 1.5-3 cm, `#39241a`: 8-15.

### 2.4 Sand

- Upper Negro bed load is mostly **0.25-1.0 mm**, medium to coarse sand with some fine, and finer sand appears in the lower course `[S21]`; Amazon-system bed-sand median is about 0.25 mm, with sample medians mostly 0.125-0.35 mm `[S22]`. Use median 0.35-0.4 mm, with rare 1-2 mm grains.
- Grain mix: clear/milky quartz `#efe8d8` 55%, warm white `#ddd0b5` 25%, iron-stained `#c79f68` 12%, grey `#a9a294` 6%, dark mineral `#3b342d` 2%.
- Average dry albedo `#e2d8c3`; wet/submerged `#cfc2a6`; organic film `#9c8661`. Sparse sparkle on facets (under 1% of pixels, view-dependent).
- Individual grains are below a pixel from 1 m: use normal/albedo noise, with real grain texture only in macro views. Ripples 3-6 cm apart and 3-6 mm high; feeding pits 3-8 cm with a 25-32 degree slope; scour at root bases. Depth 4-8 cm.

### 2.5 Biofilm `[E]`

Thin translucent film `#8c8a5a`, algae tint `#5f6b35`, on upper wood faces and older leaves at 10-40% cover; short fuzz of 1-3 mm on shaded wood `#b9b19a` at low opacity. Keep green algae low: this is dim, nutrient-poor water. Glass: faint haze within 2-4 cm of the substrate and waterline only.

## 3. Water

### 3.1 Chemistry and light

| Parameter | Clear | Tea (default) | Strong blackwater | Basis |
|---|---|---|---|---|
| Temperature, C | 26-28 | 26-28 | 26-29 | Virua floodplain (Roraima; pools and streams, not specifically igapo) mean 26.6 +/- 2.7 `[S35]`; cardinal habitat 25.1-29.9 `[S23]` |
| pH | 6.0-7.0 | 5.5-6.5 | 4.0-5.0 | Blackwater 4-5 `[S24]`; cardinal sites 3.35-5.82 `[S25]` |
| Conductivity, uS/cm | 20-60 | 15-40 | 8-20 | Below 20 `[S24]`; cardinal sites 8-22.8 `[S25]` |
| DOC, mg/L | 1-2 `[E]` | 3-5 `[E]` | about 10 | Negro mean 10.03 `[S24]` |
| Secchi, m | over 4 `[E]` | 2-4 `[E]` | about 0.6-1.2, sometimes more | Published blackwater ranges vary, 0.6-4 `[S26]` |

Defaults: 27 C, pH 5.8, 25 uS/cm. Blackwater is **stained, not muddy**: dark amber and still sharp at short range.

### 3.2 Absorption: ready to use

Per metre, natural-log units, linear RGB:

| Preset | a440 | k_R | k_G | k_B | Transmission at 0.6 m (R,G,B) | White after 0.6 m `[D]` | White after 2.4 m `[D]` |
|---|---|---|---|---|---|---|---|
| Clear | 0.15 | **0.24** | **0.09** | **0.13** | .87 .95 .93 | `#eff9f7` | `#c5e7df` |
| Light tea | 1.0 | **0.31** | **0.28** | **0.77** | .83 .85 .63 | `#ebedd0` | `#b7bd6e` |
| **Tea (default)** | 2.5 | **0.44** | **0.60** | **1.85** | .77 .70 .33 | `#e3d99b` | `#9f851c` |
| Strong blackwater | 9.0 | **0.97** | **1.91** | **5.87** | .56 .32 .03 | `#c59930` | `#581a00` |

`T = exp(-k * pathLength)`; `pathLength` in metres = light path in water to the surface point **plus** water path from that point to the camera.

**Why these numbers** `[D]`

1. Dissolved organic colour follows `a(L) = a440 * exp(-S * (L - 440))`.
2. A 2024 Negro survey reports a mean a440 of 8.97 /m in the main river (6.10-10.64), tributaries 0.61-18.80, and average slope S of 0.014-0.016 /nm `[S24]`. Its absorption uses the 2.303 conversion, so values are already natural-log. Strong uses 9.0 with S = 0.015.
3. Pure water absorption (Pope and Fry) is added: 0.0092 at 450 nm, 0.0565 at 550, 0.2755 at 620, 0.340 at 650 `[S27]`. This is why even clear water loses red.
4. Spectra were averaged over Gaussian bands centred at 610/545/460 nm (sigma 25/25/22), fitted at 0.6 m path. Clear, light and tea a440 values are chosen looks, not measurements.

**Limits.** RGB Beer-Lambert is an approximation. For strong water k_B falls from 6.45 (0.25 m path) to 5.87 (0.6 m). A full spectral calculation gives slightly more saturated ambers: tea at 0.6 m `#e7dc84`, strong at 0.6 m `#d59600`. Raising k_B alone by 5-10% is not enough. For tea, the spectral result at 0.6 m corresponds to about `[0.35, 0.57, 2.3]`, i.e. k_B about 25% higher and k_R about 20% lower. For strong at 0.3-0.6 m use about `[0.55, 2.0, 9]`; blue is out of sRGB gamut there, so clamp it to 0 `[D]`.

**Practical warning.** True strong blackwater transmits only about 25% luminance over 0.9 m and 4% over 2.4 m by full-spectrum calculation; the RGB preset above gives a little less, 22% and 3% `[D]`. A camera viewing along the tank sees almost nothing: physically right. Offer it as a preset with exposure compensation, not as the default.

### 3.3 Scattering `[E]`

- Scattering coefficient b, near neutral: clear 0.03-0.06, tea 0.10-0.18, strong 0.2-0.35 per metre. Beam extinction is `k + b`.
- In-scatter fog: `L = L0*exp(-(k+b)*d) + Lin*(b/(k+b))*(1-exp(-(k+b)*d))`, with `Lin` = local downwelling light, itself attenuated from the surface. The tint then emerges; do not paint a separate fog colour.
- If a single fallback fog colour is needed: clear `#7fa79c`, tea `#6e5a22`, strong `#2a1404`.
- Phase: Henyey-Greenstein g 0.8-0.9 for particles; 0.6-0.7 often looks better in side-lit shafts.

## 4. Aquarium optics

### 4.1 Constants

| Quantity | Value |
|---|---|
| Refractive index of water | 1.333; optional dispersion R 1.331, G 1.334, B 1.338 `[B]` |
| Glass / acrylic | 1.52 / 1.49 `[B]` |
| Critical angle, water to air | **48.6 degrees**; Snell window full cone **97.2 degrees** `[D]` |
| Reflectance at normal incidence | air-water 2.0%; air-glass 4.3%; glass-water 0.43% `[D]` |
| Air to water reflectance | 30 deg 2.1%, 60 deg 6.0%, 75 deg 21%, 85 deg 58% `[D]` |
| Water to air reflectance | 30 deg 2.6%, 40 deg 5.6%, 45 deg 14%, 47 deg 26%, 48.6+ deg 100% `[D]` |

Use exact Fresnel on the water-to-air side. Schlick using the water-side angle misses the steep rise; if using Schlick, feed it the air-side transmitted angle and force 1.0 past critical.

### 4.2 What the viewer should see

- **Flat front pane:** the tank looks shallower by 1/1.333, so 0.9 m depth appears about 0.68 m at normal view; objects look larger/nearer. Off-axis compression grows and vertical edges shift as the camera moves. Refract camera rays at the glass; glass thickness only adds a small parallel shift.
- **Side panes are mirrors from the front.** For adjacent perpendicular panes, a ray entering the front pane reflects totally at the side pane unless its air angle along that axis is more than about **61.8 degrees** `[D]` (`sin = sqrt(n^2 - 1)`). So reflect the interior scene in the ends, and show no room through them in normal views.
- **Surface underside is also a mirror** by the same limit when viewed through the front. Looking up from outside shows an inverted, rippling image of plants and fish, not lamps or ceiling. Lamps show only at steep upward angles, as broken glints, or via wave slopes.
- **Snell window:** only for a camera inside the water. Above-water hemisphere is compressed into a 97 degree cone with a bright, colour-fringed, wave-broken edge; outside it, mirrored tank interior.
- Mirror images must include the extra water path, so they are darker and more amber than direct views.
- Front pane adds faint room reflections at about 4% per air-glass face; keep the room dim.

### 4.3 Caustics

- Wave crests act as lenses. Focal length for a sinusoid of amplitude A, wavenumber q: `f = (n/(n-1)) / (A*q^2)`, about `4/(A*q^2)` `[D]`. To focus at 0.75 m depth:

| Wavelength | Amplitude to focus | Phase speed | Period |
|---|---|---|---|
| 5 cm | 0.34 mm | 0.30 m/s | 0.17 s |
| 10 cm | 1.35 mm | 0.40 m/s | 0.25 s |
| 20 cm | 5.4 mm | 0.56 m/s | 0.36 s |

  Speed from `omega^2 = (g*q + (sigma/rho)*q^3) * tanh(q*depth)`. Sub-millimetre to 1-2 mm ripples are enough; large waves look wrong in a filtered tank.
- **Lamp size sets sharpness:** blur on the floor is about `lampWidth * (depth/1.333) / lampHeight` `[D]`. At 0.75 m depth and 0.3 m lamp height: 2 cm spot gives 3.8 cm blur; 5 cm cluster 9.4 cm; a 20 cm diffuse panel at 0.2 m gives 56 cm, i.e. **no visible caustics**. Direct sun gives 0.5 cm. Crisp nets therefore need small point-source LEDs mounted higher or stylised sharpening.
- Several point LEDs give overlapping, offset nets that lower contrast; 2-3 spots plus a weak diffuse fill is a good balance.
- Look: thin bright curved lines joined in cells, soft dim areas, moving and merging. Peak 2-4 times mean, and **energy-conserving** (mean 1.0). Sharpest near the focal depth; broader above and below. Also project on wood, fish backs and leaves, never on faces turned away from the lamp or in floater shadow.
- Colour fringe is slight: focal lengths differ by about 1-2% red to blue. Tint by the same absorption: tea caustics are gold, not white.

### 4.4 Shafts, particles, glass, meniscus

- **Shafts** come from the same surface focusing and gaps in floaters. Refracted light lies within 48.6 degrees of vertical. Keep faint in clear water, best in tea; in strong water they die within 0.3-0.6 m. Modulate with the caustic pattern so shafts and floor lights agree.
- **Particles** `[E]`: 0.05-0.5 mm, mostly `#d8c49a`, a few 1-3 mm flakes `#6a5236`; 300-1,500 visible specks across the tank. Sinking 0.2-2 mm/s, advected by flow, brighter in shafts, tiny defocus discs near camera. Raise briefly after feeding or digging.
- **Microbubbles** only near filter outlet: 0.3-1.5 mm, rising 5-20 cm/s.
- **Glass** `[E]`: 15-19 mm panes. Standard float edge tint `#4f8f78` to `#2f6b58`; low-iron `#a9cfd0`. Through-face tint is tiny (`#f3faf6`). Black or clear silicone bead 6-10 mm at joints. Edge acts as a light pipe: glow a little when lamps are on.
- **Meniscus:** water climbs clean glass. Capillary length 2.7 mm; rise 3.8 mm at 0 deg contact, 3.1 at 20 deg, 2.7 at 30 deg `[D]`. Model a concave fillet 3 mm high, 4-6 mm wide on all panes, emergent wood and floaters. From the front it reads as a thin bright line over a dark line at the waterline. Small floaters drift together and toward the glass.

## 5. Feeding, day and night

### 5.1 Feeding

- Wild cardinals take mostly tiny crustaceans and midge larvae, with little algae `[S25]`. Suitable feeds: fine granules, daphnia, bloodworm, small sinking wafers.
- Event sequence `[E]`: 0 s food touches surface, small rings; 0.5-2 s nearest tetras turn; 2-8 s school rises and breaks up, quick darts of 5-15 body lengths/s; hatchetfish take the surface; 10-40 s cichlids and rams work midwater and floor; 20-90 s corydoras root and raise sand puffs; plecos emerge late. Return to normal in 2-4 minutes.
- Food `[E]`: flake 2-5 mm `#b5562e`/`#8a9a3c`, sinking 1-3 cm/s after 5-30 s afloat; granule 0.5-1 mm `#8b4a26`, 3-6 cm/s; bloodworm 8-12 mm `#8e1f1c`, 1-2 cm/s wriggling.
- Limit quantity; leftover food goes to catfish or fades within minutes.

### 5.2 Daily cycle

Near the equator, days are close to 12 h all year `[B]`. Values below are `[E]` for the scene; intensity is relative to midday = 1.

| Phase | Clock | Key light | Intensity | Ambient | Behaviour |
|---|---|---|---|---|---|
| Night | 19:00-05:15 | Moon `#8fa6c8` | 0.002-0.01 physical; display 0.03-0.05 | `#0a0f16` | Tetras loose, low, near cover, pale; catfish active |
| First light | 05:15-05:50 | `#7f8fb0` to `#c79a86` | 0.01 to 0.08 | `#1a2030` | Slow stirring |
| Dawn | 05:50-06:40 | `#ff9a52` to `#ffc48c`, low side angle | 0.08 to 0.4 | `#5b4a40` | Schools form, colour returns over 5-20 min |
| Morning | 06:40-10:00 | `#ffdcb4` to `#fff0dc` | 0.4 to 0.85 | `#8b8878` | Feeding, displaying |
| Midday | 10:00-14:00 | `#fff6ea` (5,500-6,000 K) | 1.0 | `#a8aa9c` | Strongest caustics; shy fish under wood |
| Afternoon | 14:00-17:20 | `#ffe9cc`, brief cloud dips to 0.35-0.6 | 0.85 to 0.4 | `#8f8674` | Main second feed |
| Dusk | 17:20-18:15 | `#ffae63` to `#e8743c` | 0.4 to 0.05 | `#4a3540` | Dwarf cichlids and catfish busiest |
| Afterglow | 18:15-19:00 | `#8d7fa8` to `#54648c` | 0.05 to 0.01 | `#1c1c2c` | School loosens, sinks |

- Midday key at tank surface: 10,000-25,000 lux for a well-lit display; 3,000-8,000 lux for a shaded forest look `[E]`. With tea water, light reaching a 0.75 m floor is about 72/64/25% in R/G/B `[D]`, before canopy and floater shade.
- Tropical twilight is short: ramp over 25-40 min, never an instant switch.
- Moonlight is blue mainly by convention, and tea absorbs blue: a pure blue moon almost disappears at depth. Keep some green/neutral (`#8fa6c8`) and use eye adaptation: lower saturation at night, exposure lag 2-4 s.
- Neon and cardinal stripes are reflective, not self-lit, and dull at night `[B]`. Do not make them emissive.
- Optional rain: 30-120 s of drop rings, key 0.3, grey `#b8c0c0`, caustics fade, particles rise.

## 6. Recommended defaults

```js
export const WATER = { // linear RGB, per metre
  clear:  { absorb: [0.24, 0.09, 0.13], scatter: 0.05 },
  light:  { absorb: [0.31, 0.28, 0.77], scatter: 0.10 },
  tea:    { absorb: [0.44, 0.60, 1.85], scatter: 0.14 }, // default
  strong: { absorb: [0.97, 1.91, 5.87], scatter: 0.28 },
};
export const IOR_WATER = 1.333, IOR_GLASS = 1.52, CRITICAL_COS = 0.6612;
```

## 7. Unconfirmed

- Most plant leaf counts, petiole splits, root lengths and all sway values; leaf width of *C. aquatica*, which *E. horizontalis* blade size is right (sources disagree); *S. auriculata* hair length.
- *Pontederia crassipes* root length; *Pistia* and *Pontederia* occurrence in the Negro itself.
- Leaf length by igapo tree species, exact pod sizes, decay timing and litter depth.
- Colour hexes of every natural material; Rio Negro **beach** sand grain size (only river-bed values found).
- Scattering coefficients, particle counts, lux levels, twilight colours, fish response times.
- Absorption for the clear, light and tea presets (art choices on a measured curve).

## 8. Sources

Most were read as search extracts rather than in full; S3, S8 (Flowgrow page), S24 and the S27 data table were opened directly.

- S1 (plants only; temperature moved to S35) [Macrophyte surveys, blackwater igapo (ICMBio)](https://revistaeletronica.icmbio.gov.br/BioBR/article/download/769/pdf_4/6225); [macrophytes and acidity, Negro area](https://periodicos.ufam.edu.br/index.php/revSustentabilidade/article/download/17236/11121/46901); [igapo water values](https://seer.ufu.br/index.php/caminhosdegeografia/article/download/53272/30217/245119). The search extract did not tie each value to one page with certainty.
- S2 [Walker, Taruma-Mirim litter fauna (INPA)](https://repositorio.inpa.gov.br/bitstream/1/39988/1/p_143_153.pdf)
- S3 [Igapo and campinarana herbs, Acta Botanica Brasilica](https://scielo.br/j/abb/a/XxLmDDsfMBP7tGcjNHCGvhx/?lang=en)
- S4 [Echinodorus grisebachii, Wikipedia](https://www.wikipedia.org/wiki/Echinodorus_bleheri)
- S5 [Flowgrow, 'Bleherae'](https://www.flowgrow.de/db/aquaticplants/echinodorus-grisebachii-bleherae)
- S6 [POWO, Echinodorus bleherae](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:88151-2)
- S7 [Helanthium tenellum, Wikipedia](https://en.wikipedia.org/wiki/Helanthium_tenellum); [NParks](https://www.nparks.gov.sg/florafaunaweb/flora/5/7/5754)
- S8 [Flowgrow, Cabomba furcata](https://www.flowgrow.de/db/aquaticplants/cabomba-furcata); [US FWS risk summary](https://www.fws.gov/sites/default/files/documents/Ecological-Risk-Screening-Summary-Forked-Fanwort.pdf)
- S9 [POWO, Cabomba aquatica](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:605272-1)
- S10 [Ariau River survey (UFAM)](https://periodicos.ufam.edu.br/index.php/revSustentabilidade/article/download/17236/11121/46901) (family-level record; page match inferred)
- S11 [Washington State, spongeplant](https://www.nwcb.wa.gov/weeds/south-american-spongeplant); [NSW WeedWise](https://weeds.dpi.nsw.gov.au/Weed?id=286)
- S12 [POWO, Pontederia crassipes](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:310928-2); [NC State](https://plants.ces.ncsu.edu/plants/pontederia-crassipes/); [Wikipedia](https://en.wikipedia.org/wiki/Water_hyacinth)
- S13 [Flora of the Guianas, E. grisebachii](https://portal.cybertaxonomy.org/flora-guianas/cdm_dataportal/taxon/bcbd1fe8-47ba-4d4d-99c6-0ae59fcd2e45) (page timed out twice; values from search extracts)
- S14 [Aquasabi](https://www.aquasabi.com/Echinodorus-grisebachii-Bleherae); [Dennerle](https://dennerleplants.com/en/plants/plantdetails/EchinodorusgrisebachiiBleherae(446)/27858)
- S15 [MyBIS, Cabomba furcata](https://www.mybis.gov.my/art/130)
- S16 [Cabomba, Wikiwand](https://wikiwand.com/en/articles/Cabomba)
- S17 [US FWS, Eared Watermoss](https://www.fws.gov/sites/default/files/documents/Ecological-Risk-Screening-Summary-Eared-Watermoss.pdf); [CDFA, Salvinia](https://webarchive.library.unt.edu/web/20090116093211/http:/www.cdfa.ca.gov/phpps/ipc/weedinfo/salvinia.htm)
- S18 [UF IFAS, Pistia](https://plant-directory.ifas.ufl.edu/site/assets/files/1181/pisstra.pdf); [flora record](https://biokic4.rc.asu.edu/sandbox/dev/taxa/index.php?taxon=3356)
- S19 [Henderson and Walker 1990 (INPA)](https://repositorio.inpa.gov.br/handle/1/19568)
- S20 [Santos and Nelson, leaf decomposition, Rio Negro](https://www.cambridge.org/core/journals/journal-of-tropical-ecology/article/leaf-decomposition-and-fine-fuels-in-floodplain-forests-of-the-rio-negro-in-the-brazilian-amazon/BDE72DD0FF8092BC54FD9F8672A55D30)
- S21 [Negro basin bed sediment (UFPE)](https://periodicos.ufpe.br/revistas/rbgfe/article/view/245722)
- S22 [USGS Open-File Report 85-333, Mertes and Meade, bed sands 1982-84](https://pubs.usgs.gov/of/1985/0333/report.pdf)
- S23 [Cardinal tetra habitat study (INPA)](https://repositorio.inpa.gov.br/handle/1/18122)
- S24 [Negro River CDOM, Remote Sensing 2024, 16, 613](https://mdpi.com/2072-4292/16/4/613)
- S25 [Walker 2004, cardinal tetra food](https://scielo.br/j/aa/a/Bzq3fRCHNRSWpdwfWnDwfQr/?lang=en)
- S26 [Blackwater river, Wikipedia](https://www.wikipedia.org/wiki/Blackwater_river) and other search extracts; ranges disagree
- S27 [Pope and Fry 1997 data, OMLC](https://omlc.org/spectra/water/data/pope97.txt)
- S28 [Aquarius horizontalis](https://handwiki.org/wiki/Biology:Aquarius_horizontalis); [Flora of the Guianas](https://portal.cybertaxonomy.org/flora-guianas/cdm_dataportal/taxon/0708584e-db47-40b2-90ca-c0cece5180c2) (search extracts; Flora page timed out)
- S29 [POWO, Hydrocharis laevigata](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77182334-1) (search extract)
- S30 [US FWS, Water Lettuce](https://www.fws.gov/sites/default/files/documents/Ecological-Risk-Screening-Summary-Water-Lettuce.pdf) (search extract)
- S31 [NParks, Cabomba aquatica](https://www.nparks.gov.sg/florafaunaweb/flora/5/9/5991) (search extract)
- S32 [World Flora, Utricularia foliosa](https://worldfloradb.net/plants/utricularia-foliosa-l) (search extract)
- S33 [NYBG monograph, Salvinia auriculata](https://sweetgum.nybg.org/science/vh/monographs-details/?irn=27046) (search extract)
- S34 [UF IFAS, Waterhyacinth](https://ask.ifas.ufl.edu/publication/AG385) (search extract)
- S35 [do Vale, Zuanon and Magnusson 2014, Virua wetlands](https://www.scielo.br/scielo.php?script=sci_arttext&pid=S2179-975X2014000300005&lng=en&tlng=en) (opened)
