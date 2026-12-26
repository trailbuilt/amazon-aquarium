# Fish data sheet A: small shoalers and Adolfo's cory

Compiled December 2026. All text is in our own words.

## How to read the numbers

- **Coordinates.** x runs from 0 (snout tip) to 1 (end of the caudal peduncle). y is in standard lengths (SL), positive up. y = 0 is the line from the snout area to the middle of the peduncle. Fins use the same space, so tails run past x = 1.
- **Profile.** `[x, yTop, yBottom]`, body only, no fins.
- **Paint.** Apply in order, later over earlier. `band` = `[x, yTop, yBottom]` list; `poly` = closed polygon; `polyline` = stroked line with `width`; `ellipse` = centre and radii. `finBand` applies to the caudal fin only. `feather` is edge softness in SL. Clip body paint to the profile and caudal paint to the fin outline, interpolate band edges with a smooth curve, and let bands fade out at their ends over about 0.03 SL.
- **Zone.** Fraction of water depth, 0 bottom, 1 surface.
- **Fin `length`** is the longest ray in SL. For dorsal, anal and pelvic fins it is the distance from the front of the fin base (on the outline) to the listed tip; the pencilfish anal fin uses the rear of the base because its tip is formed by the rear rays. If the two ever disagree, trust the tip coordinates.

## How sure are we

- **Measured from photos:** profiles, eye, fin positions, colour regions. Each came from 1-3 side-on photos, scaled to the axes above and then smoothed to a typical adult. Expect about +/-0.015 SL, more for fin tips.
- **Hex colours:** photo samples, brightened to neutral light. Tea-tinted water should be added by the renderer, not baked in.
- **From sources:** names, ranges, maximum sizes, group minimums, red-head and anal-fin marks, posture, rummy-nose swimming data (flume gait from *P. bleheri*; light-level kicks from its relative *P. rhodostoma*).
- **Estimates for animation:** body widths, tail-beat rate, tail amplitude, all speeds not cited, burst speeds, spacing, the exact male/female depth ratios, zone fractions, night colours unless noted, and TL (SL times the photo ratio). Fin-ray counts (including the hatchetfish anal count) are unverified, approximate and were not checked against the original descriptions.

## Quick comparison

| Species | SL cm | Depth / SL | Zone | Suggested group | Rio Negro | Central Amazon |
|---|---|---|---|---|---|---|
| Paracheirodon axelrodi | 3.0-3.5 | 0.296 | 0.25-0.7 | 40-60 | yes | no |
| Petitella bleheri | 3.2-3.8 | 0.26 | 0.3-0.75 | 25-40 | yes | no |
| Carnegiella strigata | 3.0-3.5 | 0.442 | 0.88-0.99 | 12-20 | yes | yes |
| Nannostomus eques | 3.2-3.8 | 0.206 | 0.65-0.95 | 10-16 | yes | yes |
| Hoplisoma adolfoi | 5.0-6.0 | 0.376 | 0-0.08 | 8-12 | yes | no |

All five are found in the Rio Negro basin, so the honest label for the tank is "Rio Negro blackwater". The cory and the cardinal belong to its middle and upper reaches.

## 1. Cardinal tetra, *Paracheirodon axelrodi*

- **Status and range:** Name unchanged. **True Rio Negro native**, middle and upper river (wild fish are sampled from Barcelos up through Santa Isabel and Sao Gabriel to Cucui) plus the Casiquiare and upper Orinoco. The exact downstream limit is unverified. Not known from the main central Amazon.
- **Social:** Loose shoal that tightens when frightened. Space 1.5-3 body lengths apart when calm, under 1 when alarmed. Males give short side-by-side displays.
- **Feeding:** Picks tiny crustaceans, worms and other drift from mid-water with single quick snaps. In the tank it rises to falling food and grazes lightly on litter.
- **Night:** The Paracheirodon stripe turns from blue-green to dull violet in the dark and recovers in light. Measured in the neon tetra, and reported for the cardinal. Use a transition of a few minutes (estimate).
- **Sexes:** Female about 10-15 percent deeper in the belly (depth .33 SL); male slimmer (.27). Same colours.
- **Modelling note:** Neon vs cardinal: red must run the **whole** body, and the blue stripe must stop just past the adipose fin.
- **Info card fact:** In the wild, cardinals older than one year are rarely found, yet they live considerably longer in aquaria. ([source](https://www.seriouslyfish.com/species/paracheirodon-axelrodi/))

```json
{
  "id": "cardinal_tetra",
  "scientificName": "Paracheirodon axelrodi",
  "commonName": "Cardinal tetra",
  "synonyms": ["Cheirodon axelrodi", "Hyphessobrycon cardinalis"],
  "size": {"SLcm": [3.0, 3.5], "TLcm": [3.7, 4.4], "TLperSL": 1.25},
  "range": {"text": "Middle to upper Rio Negro and upper Orinoco", "rioNegro": true, "centralAmazon": false},
  "group": {"min": 12, "recommended": [40, 60]},
  "zone": {"range": [0.25, 0.7], "preferred": 0.45},
  "swim": {"mode": "burst-and-coast", "cruiseBLs": [0.5, 1.5], "burstBLs": 8, "kickSeconds": [0.35, 0.7], "tailBeatHz": [4, 7], "tailAmpPP": 0.18, "bodyWave": "front third nearly rigid, amplitude grows as x^2", "wavelengthSL": 1.0, "hoverPitchDeg": [0, 8], "pectorals": "constant small sculling at rest, folded in a burst"},
  "profile": [[0, -0.005, -0.025], [0.03, 0.032, -0.045], [0.08, 0.06, -0.072], [0.15, 0.08, -0.1], [0.22, 0.1, -0.124], [0.32, 0.122, -0.148], [0.42, 0.137, -0.158], [0.48, 0.139, -0.157], [0.58, 0.115, -0.148], [0.66, 0.095, -0.132], [0.75, 0.072, -0.098], [0.83, 0.056, -0.064], [0.92, 0.046, -0.05], [1.0, 0.046, -0.05]],
  "maxDepth": 0.296,
  "maxDepthX": 0.48,
  "width": {"max": 0.125, "atX": 0.3, "peduncle": 0.035},
  "eye": {"centre": [0.1, -0.01], "diameter": 0.095, "pupil": 0.048, "iris": "#8fd8b8", "irisTop": "#19c8e8"},
  "mouth": {"tip": [0, -0.018], "corner": [0.045, -0.04], "type": "terminal, small, slightly oblique"},
  "barbels": null,
  "fins": {
    "dorsal": {"base": [0.47, 0.6], "length": 0.24, "shape": "triangular, swept back; apex [0.68,0.25]; straight rear edge", "rays": "about 11, fine, branched", "color": "#d8c9a0", "opacity": 0.18},
    "adipose": {"base": [0.855, 0.88], "length": 0.025, "shape": "tiny finger-like flap", "present": true, "color": "#c98a60", "opacity": 0.5},
    "anal": {"base": [0.61, 0.86], "length": 0.16, "shape": "long base, tall front lobe, concave edge tapering to .04; front tip [0.72,-0.255]", "rays": "about 18-20", "color": "#d8c9a0", "opacity": 0.18},
    "pelvic": {"base": [0.45, 0.48], "length": 0.16, "shape": "narrow triangle; tip [0.60,-0.21]", "rays": "8", "color": "#e8e4c8", "opacity": 0.25},
    "pectoral": {"base": [0.22, 0.23], "length": 0.14, "shape": "narrow paddle, root y -0.085", "rays": "about 11", "color": "#ffffff", "opacity": 0.12},
    "caudal": {"shape": "forked, two equal pointed lobes", "tipUpper": [1.24, 0.17], "tipLower": [1.24, -0.17], "forkX": 1.09, "rays": "19 principal, fine dark ray edges", "color": "#d8d2b0", "opacity": 0.15, "redBaseToX": 1.05}
  },
  "paint": [
    {"n": "body base", "type": "fill", "color": "#c9c39a"},
    {"n": "back", "type": "band", "pts": [[0, -0.005, -0.012], [0.15, 0.08, 0.042], [0.4, 0.137, 0.074], [0.7, 0.084, 0.055], [0.9, 0.048, 0.032]], "color": "#75603a", "feather": 0.01, "note": "translucent olive-brown; scale edges #3e3220"},
    {"n": "silver belly", "type": "band", "pts": [[0.06, -0.045, -0.061], [0.2, -0.095, -0.12], [0.32, -0.122, -0.148], [0.45, -0.128, -0.158], [0.57, -0.135, -0.149]], "color": "#e6ead2", "metal": 0.5, "note": "jagged border with the red"},
    {"n": "red flank", "type": "band", "pts": [[0.13, -0.02, -0.04], [0.2, -0.005, -0.095], [0.3, -0.017, -0.12], [0.45, 0.002, -0.128], [0.6, 0.01, -0.14], [0.75, 0.013, -0.095], [0.9, 0.028, -0.05], [1.0, 0.045, -0.049], [1.05, 0.055, -0.055]], "color": "#d0101e", "shadow": "#8f0010", "feather": 0.006, "note": "full length, throat to caudal base; the neon tetra has only the rear half red"},
    {"n": "blue-green stripe", "type": "band", "pts": [[0.055, 0.035, 0.02], [0.15, 0.04, 0.003], [0.22, 0.046, 0.0], [0.3, 0.06, -0.014], [0.4, 0.072, -0.006], [0.55, 0.072, 0.01], [0.7, 0.058, 0.015], [0.85, 0.042, 0.017], [0.9, 0.032, 0.028]], "color": "#0fc4d6", "lowerEdge": "#06d2a4", "upperEdge": "#1273f5", "iridescent": true, "emissiveBoost": 0.35, "feather": 0.004},
    {"n": "snout glint", "type": "ellipse", "c": [0.03, -0.012], "r": [0.008, 0.012], "color": "#35d6e6", "iridescent": true},
    {"n": "gill cover", "type": "ellipse", "c": [0.17, -0.055], "r": [0.03, 0.045], "color": "#c9a070", "metal": 0.4}
  ],
  "iridescence": {"day": "#12c6d4", "grazingOrStress": "#22d98c", "night": "#5a4a86", "note": "interpolate hue by view angle and by light level"},
  "night": {"zone": [0.1, 0.45], "color": "stripe shifts to dull violet, red fades about 50 percent to #7a3a34", "behaviour": "loose group, near-still hover low down or among roots"},
  "sexes": "Female about 10-15 percent deeper in the belly (depth .33 SL); male slimmer (.27). Same colours.",
  "infoCard": {"fact": "In the wild, cardinals older than one year are rarely found, yet they live considerably longer in aquaria.", "source": "https://www.seriouslyfish.com/species/paracheirodon-axelrodi/"}
}
```

Other sources: <https://www.fishbase.se/summary/8195>, <https://pmc.ncbi.nlm.nih.gov/articles/PMC1251376>, <https://link.springer.com/chapter/10.1007/978-94-009-7296-4_10>

## 2. Rummy-nose tetra, *Petitella bleheri*

- **Status and range:** **Moved from Hemigrammus to Petitella** by Bittencourt et al. (2020), along with *H. rhodostomus*, now *P. rhodostoma*. FishBase uses the new name; Seriously Fish still files it under the old URL. **Rio Negro native**, plus Rio Meta. One Wikipedia page gives a wider Amazon range, not supported by FishBase.
- **Social:** The tightest shoaler of the five. Polarised group, 0.8-1.5 body lengths apart, turning as one. Each fish mostly tracks its one or two most influential neighbours (shown in the close relative *P. rhodostoma*, published as *Hemigrammus rhodostomus*, not in *P. bleheri*; read from search extracts only).
- **Feeding:** Small mouth. Takes fine drift while the shoal keeps moving; group breaks for a few seconds, then re-forms.
- **Night:** Light changes the gait in the close relative *P. rhodostoma* (published as *Hemigrammus rhodostomus*, 31 mm long): in [tests](https://pmc.ncbi.nlm.nih.gov/articles/PMC10691717) of single fish, kicks lasted about 0.31 s and covered 31 mm at 0.5 lux, against 0.51 s and 62 mm at 50 lux. Not tested in *P. bleheri*; borrowing it is an assumption. Shorten kicks and loosen the shoal as light falls.
- **Sexes:** Female rounder and deeper (up to .31 SL); male slim (about .245). Same colours.
- **Modelling note:** In flume tests of this species (3.5-4 cm fish) each fish kept tail-beat rate nearly constant and changed the burst-to-glide ratio instead. Animate speed that way. Sustained limit was slightly above 3 body lengths/s; bout length 0.2-0.4 s.
- **Info card fact:** Rummy-noses swim in short bursts and glides. To go faster they do not beat the tail more quickly; they spend more of each cycle bursting and less gliding. ([source](https://pmc.ncbi.nlm.nih.gov/articles/PMC7809443))

```json
{
  "id": "rummynose_tetra",
  "scientificName": "Petitella bleheri",
  "commonName": "Rummy-nose tetra (firehead / brilliant rummy-nose)",
  "synonyms": ["Hemigrammus bleheri"],
  "size": {"SLcm": [3.2, 3.8], "TLcm": [4.1, 4.9], "TLperSL": 1.28},
  "range": {"text": "Rio Negro (Brazil) and Rio Meta (Colombia, Orinoco)", "rioNegro": true, "centralAmazon": false},
  "group": {"min": 10, "recommended": [25, 40]},
  "zone": {"range": [0.3, 0.75], "preferred": 0.5},
  "swim": {"mode": "burst-and-coast", "cruiseBLs": [1.0, 2.5], "burstBLs": 8, "kickSeconds": [0.31, 0.51], "kickSource": "single P. rhodostoma at 0.5 and 50 lux; P. bleheri in a flume: 0.2-0.4", "tailBeatHz": [6, 10], "tailAmpPP": 0.2, "bodyWave": "1-3 tail beats per burst, then rigid glide; speed decays exponentially in the glide", "wavelengthSL": 1.0, "hoverPitchDeg": [0, 3], "pectorals": "folded in cruise, brief braking and turning"},
  "profile": [[0, 0.008, -0.008], [0.03, 0.038, -0.038], [0.07, 0.056, -0.062], [0.12, 0.074, -0.088], [0.2, 0.092, -0.112], [0.3, 0.108, -0.132], [0.4, 0.116, -0.142], [0.5, 0.116, -0.144], [0.6, 0.102, -0.128], [0.7, 0.088, -0.108], [0.8, 0.071, -0.078], [0.9, 0.056, -0.054], [1.0, 0.049, -0.05]],
  "maxDepth": 0.26,
  "maxDepthX": 0.5,
  "width": {"max": 0.12, "atX": 0.3, "peduncle": 0.035},
  "eye": {"centre": [0.09, 0.002], "diameter": 0.092, "pupil": 0.048, "iris": "#e81c14", "irisTop": "#ff5a3a"},
  "mouth": {"tip": [0, 0], "corner": [0.035, -0.02], "type": "terminal, small"},
  "barbels": null,
  "fins": {
    "dorsal": {"base": [0.5, 0.61], "length": 0.26, "shape": "triangular, swept; apex [0.75,0.195]", "rays": "about 11", "color": "#cfe0e6", "opacity": 0.18},
    "adipose": {"base": [0.895, 0.925], "length": 0.035, "shape": "small club; tip [0.945,0.090]", "present": true, "color": "#dfe8e4", "opacity": 0.45},
    "anal": {"base": [0.7, 0.88], "length": 0.18, "shape": "front lobe tall, concave edge; tip [0.86,-0.19]", "rays": "about 16-18", "color": "#dfe8ec", "opacity": 0.15, "note": "clear: no black streak, unlike P. georgiae and P. rhodostoma"},
    "pelvic": {"base": [0.48, 0.51], "length": 0.18, "shape": "narrow triangle; tip [0.65,-0.20]", "rays": "8", "color": "#e4eef0", "opacity": 0.22},
    "pectoral": {"base": [0.235, 0.245], "length": 0.14, "shape": "narrow, clear, root y -0.075", "rays": "about 11", "color": "#ffffff", "opacity": 0.1},
    "caudal": {"shape": "deeply forked, two equal pointed lobes", "tipUpper": [1.28, 0.135], "tipLower": [1.28, -0.145], "forkX": 1.13, "rays": "19 principal", "color": "#f2f6f8", "opacity": 0.45}
  },
  "paint": [
    {"n": "body base", "type": "fill", "color": "#b9c4ae", "metal": 0.45},
    {"n": "back", "type": "band", "pts": [[0.15, 0.082, 0.045], [0.4, 0.116, 0.06], [0.7, 0.088, 0.045], [1.0, 0.049, 0.022]], "color": "#8f9468", "feather": 0.02, "note": "pale olive, fine dark scale edges #5c6246"},
    {"n": "silver flank and belly", "type": "band", "pts": [[0.2, 0.0, -0.112], [0.4, 0.005, -0.142], [0.6, -0.005, -0.128], [0.8, -0.005, -0.078], [1.0, -0.005, -0.05]], "color": "#cfdcdc", "metal": 0.65, "feather": 0.02, "note": "cool blue-green sheen #a9cfd0"},
    {"n": "faint lateral line", "type": "band", "pts": [[0.3, 0.008, 0.002], [0.7, 0.004, -0.002], [0.97, 0.003, -0.003]], "color": "#8d7f62", "opacity": 0.35},
    {"n": "red head", "type": "band", "pts": [[0, 0.008, -0.008], [0.05, 0.048, -0.052], [0.12, 0.074, -0.088], [0.2, 0.08, -0.082], [0.235, 0.06, -0.06]], "color": "#e3121a", "feather": 0.012, "note": "bright, slightly translucent; peak condition #f01820, stressed #c98476"},
    {"n": "red shoulder tail", "type": "band", "pts": [[0.22, 0.055, -0.02], [0.3, 0.04, 0.005], [0.42, 0.028, 0.012]], "color": "#d8402c", "opacity": 0.6, "feather": 0.02, "note": "red runs past the gill cover: the diagnostic trait"},
    {"n": "peduncle blotches", "type": "pair", "items": [[0.955, 0.046, 0.03, 0.01], [0.955, -0.046, 0.03, 0.008]], "format": "[cx,cy,rx,ry]", "color": "#2a2c28", "opacity": 0.6},
    {"n": "caudal white ground", "type": "finBand", "pts": [[0.99, 0.05, -0.05], [1.08, 0.075, -0.075], [1.18, 0.115, -0.125]], "color": "#fbfdfc"},
    {"n": "caudal middle bar", "type": "band", "pts": [[0.965, 0.01, -0.01], [1.0, 0.022, -0.024], [1.08, 0.022, -0.024], [1.13, 0.012, -0.014]], "color": "#0b0b0d"},
    {"n": "caudal upper bar", "type": "rotEllipse", "c": [1.115, 0.068], "r": [0.047, 0.021], "angleDeg": 25, "color": "#0b0b0d"},
    {"n": "caudal lower bar", "type": "rotEllipse", "c": [1.115, -0.074], "r": [0.047, 0.021], "angleDeg": -25, "color": "#0b0b0d"},
    {"n": "caudal lobe tips", "type": "finBand", "pts": [[1.18, 0.115, -0.125], [1.28, 0.135, -0.145]], "color": "#cfe2f2", "opacity": 0.35}
  ],
  "iridescence": {"day": "#a9cfd0", "note": "weak silver-green sheen only"},
  "night": {"zone": [0.15, 0.5], "color": "red fades to about #a8584e, tail bars stay readable", "behaviour": "shoal loosens; slower, shorter kicks; hover in open water near cover"},
  "sexes": "Female rounder and deeper (up to .31 SL); male slim (about .245). Same colours.",
  "infoCard": {"fact": "Rummy-noses swim in short bursts and glides. To go faster they do not beat the tail more quickly; they spend more of each cycle bursting and less gliding.", "source": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7809443"}
}
```

Other sources: <https://www.fishbase.se/summary/12365>, <https://www.seriouslyfish.com/species/hemigrammus-bleheri/>, <https://pmc.ncbi.nlm.nih.gov/articles/PMC10691717> (*P. rhodostoma*)

## 3. Marbled hatchetfish, *Carnegiella strigata*

- **Status and range:** Name current; may be several look-alike species. **Occurs in both the Rio Negro and central Amazon.** It is exported from the Negro for the aquarium trade; that most trade fish come from there is unverified. Orinoco occurrence is also unverified (FishBase lists only the Amazon basin and the Caqueta).
- **Social:** Loose surface group, all facing any current, 1.5-3 body lengths apart. Mild chasing. Startles as a group.
- **Feeding:** Takes insects and other small prey at or just under the surface, tilting up slightly to snap.
- **Night:** Stays at the surface, nearly still. No reliable description of a night colour was found.
- **Sexes:** No colour difference. Mature female fuller when seen from above.
- **Modelling note:** Straight back, huge curved chest, no adipose fin. Marbling varies between fish, so randomise bar widths by about 25 percent. For a jump, use a simple parabola of 2-4 body lengths, rarely.
- **Info card fact:** Hatchetfish do leap from the water, but they do not flap through the air: the jump is ballistic, with the fins only helping them leave the water. ([source](https://cob.silverchair.com/jeb/article-pdf/220/8/1411/1899053/jeb145623.pdf)) The source is a paper on archerfish jumping that states this in its introduction, citing Wiest (1995) and Saidel et al. (2004); those originals were not read.

```json
{
  "id": "marbled_hatchetfish",
  "scientificName": "Carnegiella strigata",
  "commonName": "Marbled hatchetfish",
  "synonyms": ["Gasteropelecus strigatus"],
  "size": {"SLcm": [3.0, 3.5], "TLcm": [3.8, 4.4], "TLperSL": 1.27},
  "range": {"text": "Amazon basin, Guyana and Suriname (Orinoco unverified); mostly blackwater", "rioNegro": true, "centralAmazon": true},
  "group": {"min": 8, "recommended": [12, 20]},
  "zone": {"range": [0.88, 0.99], "preferred": 0.96},
  "swim": {"mode": "surface hover with slow drift, sudden darts", "cruiseBLs": [0.2, 0.8], "burstBLs": 15, "kickSeconds": [0.4, 1.0], "tailBeatHz": [2, 5], "tailAmpPP": 0.14, "bodyWave": "deep chest rigid; only x > 0.6 bends", "wavelengthSL": 1.2, "hoverPitchDeg": [0, 4], "pectorals": "held out and slightly up like wings; slow small beats, one hard down-stroke in a jump"},
  "profile": [[0, 0.018, -0.018], [0.03, 0.03, -0.08], [0.06, 0.034, -0.13], [0.1, 0.038, -0.205], [0.15, 0.048, -0.27], [0.2, 0.062, -0.313], [0.27, 0.08, -0.345], [0.33, 0.09, -0.352], [0.42, 0.098, -0.34], [0.5, 0.1, -0.305], [0.6, 0.099, -0.247], [0.7, 0.096, -0.175], [0.8, 0.05, -0.095], [0.88, 0.032, -0.058], [0.95, 0.036, -0.05], [1.0, 0.046, -0.052]],
  "maxDepth": 0.442,
  "maxDepthX": 0.33,
  "width": {"max": 0.12, "atX": 0.28, "peduncle": 0.03, "keel": 0.012, "note": "wedge section: widest near y=0, knife-thin at the belly edge"},
  "eye": {"centre": [0.1, -0.02], "diameter": 0.088, "pupil": 0.046, "iris": "#cdb98c", "irisTop": "#8a6a3c"},
  "mouth": {"tip": [0.005, 0.015], "corner": [0.03, -0.03], "type": "superior, opens upward, gape almost vertical"},
  "barbels": null,
  "fins": {
    "dorsal": {"base": [0.72, 0.8], "length": 0.14, "shape": "small, far back, triangular; apex [0.81,0.195]", "rays": "about 10-11, brown dotted", "color": "#b79a5c", "opacity": 0.2},
    "adipose": {"present": false},
    "anal": {"base": [0.57, 0.93], "length": 0.16, "shape": "very long base along the rising keel; front ray tip [0.72,-0.31], tapers to .03", "rays": "about 26-30, closely spaced", "color": "#c9b98a", "opacity": 0.15},
    "pelvic": {"base": [0.49, 0.51], "length": 0.035, "shape": "minute, nearly invisible", "color": "#c9b98a", "opacity": 0.2},
    "pectoral": {"base": [0.22, 0.25], "length": 0.44, "shape": "long sickle wing, root [0.23,-0.045]; tip reaches [0.63,0.13] when raised", "rays": "about 10-11, brown leading edge", "color": "#a88a58", "opacity": 0.35, "leadingEdge": "#4a3418"},
    "caudal": {"shape": "deeply forked, two rounded-pointed lobes", "tipUpper": [1.27, 0.155], "tipLower": [1.28, -0.13], "forkX": 1.09, "rays": "19 principal", "color": "#cbbf90", "opacity": 0.15, "baseSpots": [[1.02, 0.035, "#f6f0d0"], [1.02, -0.035, "#f6f0d0"]]}
  },
  "paint": [
    {"n": "body base", "type": "fill", "color": "#cbb98f", "metal": 0.5},
    {"n": "back", "type": "band", "pts": [[0.05, 0.033, 0.01], [0.3, 0.086, 0.035], [0.5, 0.1, 0.036], [0.7, 0.096, 0.022], [0.85, 0.038, 0.012], [1.0, 0.046, 0.008]], "color": "#8b7650", "feather": 0.01, "note": "olive-brown; large scales with dark rims #4a3a22"},
    {"n": "silver-cream chest", "type": "poly", "pts": [[0.06, -0.08], [0.22, -0.08], [0.45, -0.12], [0.6, -0.24], [0.42, -0.335], [0.33, -0.35], [0.2, -0.31], [0.1, -0.2]], "color": "#d9cdb0", "metal": 0.75, "note": "pearl flashes #f1eadc, faint pink #d8a68c"},
    {"n": "gold lateral line", "type": "band", "pts": [[0.24, 0.036, 0.026], [0.4, 0.036, 0.022], [0.6, 0.025, 0.01], [0.8, 0.008, -0.004], [0.97, 0.008, -0.004]], "color": "#d6bd62", "metal": 0.8, "iridescent": true},
    {"n": "dark lateral line", "type": "band", "pts": [[0.24, 0.026, 0.012], [0.4, 0.022, 0.0], [0.6, 0.01, -0.02], [0.8, -0.004, -0.028], [1.0, -0.004, -0.03]], "color": "#33220f", "feather": 0.004},
    {"n": "bar 1, cheek to throat", "type": "polyline", "pts": [[0.09, -0.065], [0.14, -0.095], [0.2, -0.075], [0.25, -0.02]], "width": 0.018, "color": "#4a4030", "opacity": 0.7},
    {"n": "bar 2, chest V front arm", "type": "polyline", "pts": [[0.44, -0.04], [0.38, -0.14], [0.3, -0.21], [0.24, -0.31]], "width": 0.045, "color": "#50381c", "edge": "speckled"},
    {"n": "bar 3, main wedge", "type": "poly", "pts": [[0.46, -0.005], [0.74, -0.022], [0.7, -0.075], [0.6, -0.135], [0.57, -0.215], [0.51, -0.16], [0.46, -0.08]], "color": "#4a3217", "opacity": 0.85, "edge": "speckled"},
    {"n": "pale window", "type": "poly", "pts": [[0.6, -0.2], [0.62, -0.15], [0.72, -0.075], [0.84, -0.035], [0.8, -0.075], [0.7, -0.15]], "color": "#d8c9a0", "metal": 0.4},
    {"n": "keel edge line", "type": "polyline", "pts": [[0.4, -0.335], [0.46, -0.29], [0.6, -0.235], [0.7, -0.165], [0.8, -0.09], [0.92, -0.05]], "width": 0.022, "color": "#3a2612", "edge": "speckled"},
    {"n": "gill iridescence", "type": "ellipse", "c": [0.21, -0.03], "r": [0.035, 0.04], "color": "#7fd2c0", "opacity": 0.5, "iridescent": true}
  ],
  "iridescence": {"day": "#d6bd62", "note": "gold line and silver chest respond most to top light"},
  "night": {"zone": [0.9, 0.99], "color": "paler, marbling less contrasted (estimate)", "behaviour": "stays under the surface, barely moving, near floating plants"},
  "sexes": "No colour difference. Mature female fuller when seen from above.",
  "infoCard": {"fact": "Hatchetfish do leap from the water, but they do not flap through the air: the jump is ballistic, with the fins only helping them leave the water.", "source": "https://cob.silverchair.com/jeb/article-pdf/220/8/1411/1899053/jeb145623.pdf"}
}
```

Other sources: <https://www.fishbase.se/summary/10736>, <https://www.seriouslyfish.com/species/carnegiella-strigata/>, <https://seriouslyfish.com/genus/carnegiella>

## 4. Diptail pencilfish, *Nannostomus eques*

- **Status and range:** Name current; genetic work suggests hidden species within it. **Occurs in the Rio Negro and central Amazon.**
- **Social:** Loose group hanging among stems and floating plants, 2-4 body lengths apart, mostly parallel. Rival males seldom spar.
- **Feeding:** Picks tiny animals from plants, wood and the surface film with precise pecks.
- **Night:** Clear pattern change, visible in a photo labelled as night colour: stripes fade and dark blotches show. See `nightPaint`.
- **Sexes:** Male slimmer and more colourful with an enlarged anal fin; female fuller in the belly.
- **Modelling note:** Author the body horizontal, then pitch the whole fish 25-45 degrees head-up at idle; reduce to 5-15 when darting. Keep the lower tail lobe bigger and dark.
- **Info card fact:** It is one of only two pencilfish in its genus that habitually swim snout-up. Its species name, eques, means horseman or rider. ([source](https://www.seriouslyfish.com/species/nannostomus-eques/))

```json
{
  "id": "diptail_pencilfish",
  "scientificName": "Nannostomus eques",
  "commonName": "Diptail / brown / hockeystick pencilfish",
  "synonyms": ["Poecilobrycon eques", "Nannobrycon eques"],
  "size": {"SLcm": [3.2, 3.8], "TLcm": [3.8, 4.5], "maxTLcm": 5.0, "TLperSL": 1.19},
  "range": {"text": "Central and upper Amazon incl. Rio Negro, Orinoco, Guyana", "rioNegro": true, "centralAmazon": true},
  "group": {"min": 8, "recommended": [10, 16]},
  "zone": {"range": [0.65, 0.95], "preferred": 0.82},
  "swim": {"mode": "oblique hover with short darts", "cruiseBLs": [0.2, 0.8], "burstBLs": 10, "kickSeconds": [0.5, 1.2], "tailBeatHz": [3, 6], "tailAmpPP": 0.12, "bodyWave": "stiff pencil body, bend only in x > 0.65; lower caudal lobe leads", "wavelengthSL": 1.2, "hoverPitchDeg": [25, 45], "pectorals": "fast fine sculling, the main hover thruster"},
  "profile": [[0, 0.008, -0.008], [0.05, 0.024, -0.022], [0.1, 0.042, -0.04], [0.15, 0.056, -0.054], [0.2, 0.066, -0.066], [0.3, 0.086, -0.086], [0.4, 0.1, -0.102], [0.5, 0.104, -0.102], [0.57, 0.102, -0.098], [0.65, 0.084, -0.088], [0.75, 0.064, -0.076], [0.85, 0.048, -0.056], [0.92, 0.042, -0.042], [1.0, 0.042, -0.042]],
  "maxDepth": 0.206,
  "maxDepthX": 0.5,
  "width": {"max": 0.13, "atX": 0.35, "peduncle": 0.045, "note": "nearly round section, cigar-like"},
  "eye": {"centre": [0.125, 0.004], "diameter": 0.075, "pupil": 0.04, "iris": "#d9cfae", "irisTop": "#a8452c"},
  "mouth": {"tip": [0, 0.002], "corner": [0.022, -0.004], "type": "terminal, tiny, at the end of a pointed snout"},
  "barbels": null,
  "fins": {
    "dorsal": {"base": [0.56, 0.65], "length": 0.175, "shape": "upright fan, rounded apex [0.69,0.22]", "rays": "about 10", "color": "#d8d4b8", "opacity": 0.15},
    "adipose": {"present": "variable; absent in the photos used, so model without it"},
    "anal": {"base": [0.75, 0.84], "length": 0.11, "shape": "low, swept back, rounded; tip [0.93,-0.120]", "rays": "about 11", "color": "#1d1a1c", "opacity": 0.75, "marginMale": "#c8432a", "note": "larger in male"},
    "pelvic": {"base": [0.51, 0.53], "length": 0.15, "shape": "fan; tip [0.61,-0.21]", "rays": "about 9", "color": "#cfd6d8", "opacity": 0.25, "tip": "#8fc4ee"},
    "pectoral": {"base": [0.26, 0.27], "length": 0.11, "shape": "small clear paddle, root y -0.055", "rays": "about 11", "color": "#e8ecec", "opacity": 0.15},
    "caudal": {"shape": "asymmetric: small clear pointed upper lobe, larger broad rounded lower lobe (diptail)", "tipUpper": [1.19, 0.09], "tipLower": [1.1, -0.17], "lowerRearX": 1.15, "forkX": 1.09, "color": "#cfd0b8", "opacity": 0.15, "lowerLobe": {"color": "#2a2018", "opacity": 0.85, "rayFlecks": "#c8412a", "palePatch": [[1.02, -0.002], [1.12, -0.02], "#efe6c4"]}}
  },
  "paint": [
    {"n": "body base", "type": "fill", "color": "#c9bd9a"},
    {"n": "back", "type": "band", "pts": [[0, 0.008, 0.003], [0.2, 0.066, 0.04], [0.45, 0.104, 0.062], [0.65, 0.084, 0.052], [1.0, 0.042, 0.026]], "color": "#94855c", "note": "each scale has a dark brown rim and a spot #4e3a26"},
    {"n": "upper brown stripe, broken", "type": "band", "pts": [[0.2, 0.05, 0.04], [0.45, 0.068, 0.054], [0.65, 0.06, 0.048], [0.95, 0.032, 0.024]], "color": "#6b3d28", "opacity": 0.7, "edge": "speckled"},
    {"n": "silver-cream stripe", "type": "band", "pts": [[0.02, 0.012, 0.004], [0.2, 0.04, 0.012], [0.45, 0.054, 0.012], [0.65, 0.048, 0.01], [0.85, 0.032, 0.006], [1.0, 0.024, 0.004]], "color": "#e6e2cc", "metal": 0.55},
    {"n": "main dark stripe", "type": "band", "pts": [[0, 0.004, -0.007], [0.09, 0.004, -0.022], [0.2, 0.012, -0.036], [0.45, 0.012, -0.044], [0.65, 0.01, -0.04], [0.85, 0.006, -0.034], [1.0, 0.004, -0.036]], "color": "#2e201c", "feather": 0.004, "note": "snout through eye into the lower caudal lobe"},
    {"n": "lower pale stripe", "type": "band", "pts": [[0.22, -0.038, -0.054], [0.45, -0.046, -0.064], [0.7, -0.042, -0.056], [0.85, -0.036, -0.044]], "color": "#b9ae92", "opacity": 0.8, "edge": "speckled"},
    {"n": "lower dark line", "type": "band", "pts": [[0.25, -0.058, -0.07], [0.45, -0.066, -0.082], [0.65, -0.06, -0.074], [0.75, -0.058, -0.068]], "color": "#3c3034", "opacity": 0.7},
    {"n": "belly", "type": "band", "pts": [[0.1, -0.028, -0.04], [0.3, -0.072, -0.086], [0.5, -0.084, -0.102], [0.65, -0.076, -0.088]], "color": "#d6d6d0", "metal": 0.4},
    {"n": "snout red fleck", "type": "ellipse", "c": [0.03, 0.01], "r": [0.012, 0.004], "color": "#d8402a"}
  ],
  "iridescence": {"day": "#dfe6e2", "note": "pale stripe silver; pelvic tips faint blue"},
  "night": {"zone": [0.6, 0.95], "color": "stripes fade to silver-grey #b8bcb4 and dark blotches #4a2a20 appear", "nightPaint": [{"n": "shoulder blotch", "type": "poly", "pts": [[0.4, 0.1], [0.48, 0.095], [0.46, 0.0], [0.41, -0.075], [0.33, -0.07], [0.37, 0.0]]}, {"n": "rear blotch", "type": "poly", "pts": [[0.76, 0.055], [0.87, 0.04], [0.85, -0.03], [0.76, -0.05], [0.74, 0.0]]}, {"n": "gill smudge", "type": "ellipse", "c": [0.19, -0.015], "r": [0.025, 0.035], "opacity": 0.6}], "behaviour": "rests almost still near stems or surface plants, still tilted"},
  "sexes": "Male slimmer and more colourful with an enlarged anal fin; female fuller in the belly.",
  "infoCard": {"fact": "It is one of only two pencilfish in its genus that habitually swim snout-up. Its species name, eques, means horseman or rider.", "source": "https://www.seriouslyfish.com/species/nannostomus-eques/"}
}
```

Other sources: <https://www.fishbase.se/summary/10754>, <https://seriouslyfish.com/genus/nannostomus>, <https://commons.wikimedia.org/wiki/File:Nannostomus_eques_Nachtf%C3%A4rbung.jpg>

## 5. Adolfo's cory, *Hoplisoma adolfoi* (was *Corydoras adolfoi*)

- **Status and range:** **Moved from Corydoras to Hoplisoma** by Dias et al. (2024); FishBase and Eschmeyer's Catalog follow this. **Rio Negro native, but only the upper river** near Sao Gabriel da Cachoeira. It does not occur in the central Amazon or lower Negro.
- **Social:** Relaxed foraging party, often touching. In the related bronze cory, nudging is more frequent when fish move together ([Riley et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6774991)). Rest in groups of 2-5 on open sand (unverified).
- **Feeding:** Head down, barbels sweeping, snout pushed into sand and litter; sand puffs from the gills. Pauses, shuffles, repeats.
- **Night:** Forages on at dusk and after dark (general cory behaviour, not measured for this species).
- **Sexes:** Female larger (to about 6 cm), broader seen from above; male smaller and slimmer.
- **Modelling note:** Air-gulp event: 1 per fish every 5-20 minutes (estimate), near-vertical dash at 5-8 body lengths/s, under 0.3 s at the surface. Very similar to H. duplicareum, which usually has a broader back stripe.
- **Info card fact:** It breathes air as well as water. Expect an occasional dash to the surface for a gulp, then straight back down. ([source](https://www.fishbase.se/summary/46040))

```json
{
  "id": "adolfos_cory",
  "scientificName": "Hoplisoma adolfoi",
  "commonName": "Adolfo's cory",
  "synonyms": ["Corydoras adolfoi"],
  "size": {"SLcm": [5.0, 6.0], "TLcm": [6.5, 7.8], "TLperSL": 1.3},
  "range": {"text": "Upper Rio Negro near Sao Gabriel da Cachoeira only", "rioNegro": true, "centralAmazon": false},
  "group": {"min": 6, "recommended": [8, 12]},
  "zone": {"range": [0, 0.08], "preferred": 0.01},
  "swim": {"mode": "bottom shuffle, short hops, sits on the sand", "cruiseBLs": [0.5, 1.5], "burstBLs": 8, "kickSeconds": [0.3, 0.8], "tailBeatHz": [3, 6], "tailAmpPP": 0.18, "bodyWave": "armoured trunk stiff; bend mostly x > 0.5", "wavelengthSL": 1.3, "hoverPitchDeg": [-25, 0], "pectorals": "spread sideways as props at rest; pelvics also touch the sand"},
  "profile": [[0, 0.045, 0.01], [0.03, 0.095, -0.022], [0.08, 0.155, -0.05], [0.15, 0.205, -0.062], [0.22, 0.238, -0.07], [0.3, 0.265, -0.082], [0.38, 0.282, -0.09], [0.45, 0.284, -0.092], [0.52, 0.258, -0.092], [0.62, 0.212, -0.094], [0.72, 0.176, -0.092], [0.82, 0.142, -0.088], [0.91, 0.102, -0.074], [1.0, 0.078, -0.066]],
  "maxDepth": 0.376,
  "maxDepthX": 0.45,
  "width": {"max": 0.26, "atX": 0.28, "peduncle": 0.06, "note": "flat belly, rounded triangular section"},
  "eye": {"centre": [0.195, 0.132], "diameter": 0.082, "pupil": 0.046, "iris": "#3a2c26", "irisTop": "#7c5a3a", "note": "can blink-roll down; high on the head"},
  "mouth": {"tip": [0.035, -0.025], "corner": [0.08, -0.05], "type": "inferior, faces the sand"},
  "barbels": {"rictalPairs": 2, "mentalPairs": 1, "roots": [[0.055, -0.035], [0.07, -0.044], [0.05, -0.033]], "length": [0.1, 0.08, 0.04], "color": "#e6c8b0", "motion": "probe and twitch 3-5 Hz while feeding"},
  "fins": {
    "dorsal": {"base": [0.47, 0.62], "length": 0.2, "shape": "tall triangle with stout front spine; apex [0.55,0.46] raised, folds to [0.78,0.23]", "rays": "1 spine + about 7 rays", "color": "#6a5c4c", "opacity": 0.3, "baseColor": "#1f1a18"},
    "adipose": {"base": [0.84, 0.92], "length": 0.05, "shape": "short spine with a small membrane; tip [0.93,0.135]", "present": true, "color": "#d8ccb8", "opacity": 0.4},
    "anal": {"base": [0.8, 0.89], "length": 0.17, "shape": "short, narrow; tip [0.94,-0.18]", "rays": "about 7-8", "color": "#e8e0d0", "opacity": 0.2},
    "pelvic": {"base": [0.49, 0.53], "length": 0.12, "shape": "rounded fan held out as a prop", "rays": "6", "color": "#efe4d4", "opacity": 0.3},
    "pectoral": {"base": [0.29, 0.33], "length": 0.2, "shape": "triangle with strong front spine, root y -0.060, held out sideways", "rays": "1 spine + about 8", "color": "#efe0cc", "opacity": 0.35, "spine": "#e8d0b0"},
    "caudal": {"shape": "forked, equal pointed lobes", "tipUpper": [1.3, 0.17], "tipLower": [1.3, -0.11], "forkX": 1.14, "color": "#cfc6b8", "opacity": 0.2, "note": "clear, dusky rays, no bars"}
  },
  "paint": [
    {"n": "body base", "type": "fill", "color": "#dcc3a4", "metal": 0.25, "note": "pinkish cream"},
    {"n": "belly", "type": "band", "pts": [[0.05, 0.0, -0.035], [0.3, -0.02, -0.082], [0.6, -0.03, -0.094], [0.9, -0.03, -0.074]], "color": "#efdfca", "feather": 0.04},
    {"n": "scutes", "type": "scutes", "rows": 2, "count": [22, 20], "fromX": 0.36, "toX": 1.0, "seam": [[0.36, 0.09], [1.0, 0.006]], "color": "#b89a7c", "opacity": 0.45, "note": "two rows of overlapping vertical plates per side, meeting on the midline"},
    {"n": "nape patch", "type": "poly", "pts": [[0.27, 0.255], [0.38, 0.282], [0.455, 0.284], [0.47, 0.235], [0.42, 0.19], [0.32, 0.18], [0.27, 0.205]], "color": "#ee7420", "core": "#ff7a18", "feather": 0.02, "note": "orange to gold"},
    {"n": "eye mask", "type": "poly", "pts": [[0.155, 0.208], [0.255, 0.25], [0.262, 0.19], [0.245, 0.105], [0.24, 0.03], [0.195, -0.005], [0.165, 0.05], [0.15, 0.12]], "color": "#1d1614", "feather": 0.008, "note": "runs over the head through both eyes"},
    {"n": "back stripe", "type": "band", "pts": [[0.455, 0.284, 0.225], [0.52, 0.258, 0.198], [0.62, 0.212, 0.16], [0.72, 0.176, 0.13], [0.82, 0.142, 0.1], [0.91, 0.102, 0.072], [1.0, 0.078, 0.05]], "color": "#1b1714", "feather": 0.006, "note": "starts at the dorsal base, follows the back to the upper peduncle"},
    {"n": "gill glint", "type": "ellipse", "c": [0.275, 0.07], "r": [0.025, 0.035], "color": "#7fcfc0", "opacity": 0.45, "iridescent": true},
    {"n": "gill flush", "type": "ellipse", "c": [0.28, 0.0], "r": [0.025, 0.04], "color": "#d88f86", "opacity": 0.5}
  ],
  "iridescence": {"day": "#d9c9a0", "note": "faint gold-green on gill cover and shoulder plates"},
  "night": {"zone": [0, 0.05], "color": "slightly paler", "behaviour": "active at dusk and in the dark, foraging in the group"},
  "sexes": "Female larger (to about 6 cm), broader seen from above; male smaller and slimmer.",
  "infoCard": {"fact": "It breathes air as well as water. Expect an occasional dash to the surface for a gulp, then straight back down.", "source": "https://www.fishbase.se/summary/46040"}
}
```

Other sources: <https://www.seriouslyfish.com/species/corydoras-adolfoi/>, <https://www.scotcat.com/callichthyidae/hoplisoma_adolfoi.htm>, <https://pmc.ncbi.nlm.nih.gov/articles/PMC7673363>, <https://www.repository.cam.ac.uk/handle/1810/296538>

## Photos measured

Used for proportions and colour only; no images are included in the project.

- Cardinal: Seriously Fish species page (Peter Macguire)
- Rummy-nose: Wikimedia Commons, "Brilliant rummy nose - Petitella bleheri" and "Petitella bleheri (Hemigrammus bleheri)"
- Hatchetfish: Wikimedia Commons, "Carnegiella strigata lateral view" and "Gasteropelecidae Carnegiella strigata (5806481295)"
- Pencilfish: Wikimedia Commons, "Nannostomus eques 1", "Nannostomus eques 2" and "Nannostomus eques Nachtfaerbung"
- Cory: Seriously Fish species page (Enrico Richter) and Wikimedia Commons, "Corydoras adolfoi"
