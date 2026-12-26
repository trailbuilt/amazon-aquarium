# Fish data sheet B: cichlids and bristlenose

Species: *Pterophyllum scalare*, *Symphysodon discus*, *Apistogramma agassizii*, *Ancistrus dolichopterus*, *Mesonauta insignis*.

## How to read this sheet

- **Space:** x = 0 snout tip, x = 1 end of caudal peduncle (standard length, SL). y is in SL units, up positive. y = 0 is the straight line from snout tip to the middle of the caudal peduncle end. Fish faces -x. Fins may go outside 0..1.
- `profile` = `[x, yTop, yBottom]`, flesh only, no fins. End caps should be rounded (the first row is the closed mouth tip).
- `width` = `[x, full body width]` in SL units.
- `fins.*.outline` = closed polygon, first point at the front of the base, going round the free edge to the rear of the base. Start vertices slightly inside the body so there is no gap. Paired fins are drawn as seen from the side, pressed near the flank.
- `paint` is ordered: paint first to last. Coordinates use the same space. `soft` is edge blur in SL units.
- **Evidence tags:** `[M]` measured in a published paper. `[P]` digitised here from a reference photo or plate (about +/-0.02 SL, more where the fish was turned). `[E]` my estimate or general knowledge, not found in a source. Hex colours are all `[P]` or `[E]`: camera, flash and strain affect them, so tune by eye. They are for neutral white light; apply the tea tint in the water shader, not here.
- Speeds are `[E]` except the one angelfish figure. In all speed fields BL means **total length** (snout to tail edge), because that is how the angelfish figure was measured. Treat all night behaviour as `[E]`.

## Quick table

| Species | SL / TL cm (model) | Rio Negro or central Amazon? | Group for 2.4 m | Depth zone (0 bottom) |
|---|---|---|---|---|
| *Pterophyllum scalare* | 9 / 12.5 | Yes, both | 6-8 | 0.35-0.80 |
| *Symphysodon discus* | 14 / 18 | Yes, lower Negro is the type area | 6-8 | 0.25-0.65 |
| *Apistogramma agassizii* | M 6.5 / 10.1, F 4.2 / 5.5 | Yes at Manaus and along the Solimoes; sources conflict on the rest of the Negro | 2 M + 5 F | 0.00-0.18 |
| *Ancistrus dolichopterus* | 12 / 15.5 | Yes, middle and lower Negro | 1 M + 1-2 F | on surfaces, 0.0-0.6 |
| *Mesonauta insignis* | 9.5 / 12.6 | Yes, upper Negro (and Orinoco); not reported from the lower Negro | 5-6 | 0.45-0.90 |

**Honest locality note:** all five are found in the Negro or central Amazon, but not all at one spot. The discus is from the lower Negro and *M. insignis* from the upper Negro. Call the tank "Rio Negro and central Amazon flooded forest", not a single collecting site.

**No recent genus splits affect these five.** *Pterophyllum*, *Symphysodon*, *Apistogramma*, *Ancistrus* and *Mesonauta* are all in current use. (The *Corydoras* to *Hoplisoma* and *Hemigrammus* to *Petitella* changes do not apply here.)

---

## 1. Freshwater angelfish, *Pterophyllum scalare*

**Why scalare and not altum.** *P. scalare* is the central Amazon fish: older records listed by Schultz include Manacapuru, Santarem and Coari, with a question mark on Barra do Rio Negro (Manaus), and Heckel worked with Rio Negro specimens ([Schultz 1967](https://archive.org/download/biostor-14277/biostor-14277.pdf); the linked scan stops before his specimen list, so Tefe is unverified). *P. altum* belongs to the upper Orinoco and the uppermost Negro ([Wikipedia](https://en.wikipedia.org/wiki/Pterophyllum_altum)). It would suit an upper Negro tank, but not one with central Amazon *Apistogramma agassizii*. A third species, *P. leopoldi* (Schultz's "*dumerilii*"), also lives in the area. It has a black spot high on the flank, so do not paint one there.

- **Names:** *Pterophyllum scalare* (Schultze in Lichtenstein, 1823). Freshwater angelfish. Use the wild silver form, not marble, koi or gold.
- **Size:** FishBase gives both 10.5 cm TL and 15 cm TL as maximum. Model 9 cm SL, 12.5 cm TL to the caudal edge, about 20 cm tall with fins (2.22 SL in the outlines below) `[E]`.
- **Range:** Amazon basin in Peru, Colombia and Brazil, Amapa, Oyapock, Essequibo ([FishBase](https://www.fishbase.se/summary/4717)). Swamps and flooded margins with dense plants. **Rio Negro / central Amazon: yes.**
- **Group:** 5 or more (FishBase); 6-8 here.
- **Swim style:** slow and stately. At slow steady speed it rows with alternate pectoral strokes and the tail stays still. The fish Blake filmed (as *P. eimekei*, now a synonym of *P. scalare*) was 8 cm long from snout to tail edge and moved at 0.04 m/s, so **0.5 total lengths/s is a real figure** (about 0.7 SL/s) ([Blake 1979](https://cob.silverchair.com/jeb/article/82/1/255/22817/The-Mechanics-of-Labriform-LocomotionI-Labriform)). Body stays stiff. Long pauses with small pectoral corrections. Turns on the spot. Tail strokes only for a dart.
- **Social:** loose shoal with a pecking order. Lip-locking and side displays with fins spread. Pairs bond and both parents guard a brood; neighbours are driven off about 30-40 cm `[E]`.
- **Feeding:** picks at mid-water food and plant leaves; tilts nose up or down 20-30 degrees, stops, then snaps. Adults can swallow very small tetras, so keep tetras full grown.
- **Night `[E]`:** hangs nearly still among stems or roots, fins half folded, bars blurred and paler, tiny pectoral beats.
- **Card fact:** when cruising slowly, an angelfish rows itself along with its side fins, left then right, while its tail does nothing. Source: https://cob.silverchair.com/jeb/article/82/1/255/22817/The-Mechanics-of-Labriform-LocomotionI-Labriform

**Sexes:** nearly alike. Older males may have a slightly steeper, bumpier forehead `[E]`. Use one mesh, vary size +/-12 percent.

**Anatomy notes:** body depth 0.78-0.93 SL (from the FishBase ratio of 1.07-1.29) `[M]`. The profile below uses 0.86. The lower jaw is slightly longer, mouth tiny and terminal, pointing a little up. The breast bulges down just behind the head. The dorsal and anal fins are sail-like, swept back, with stiff front spines that lengthen backwards and a scaled fleshy base. Pelvics are two long stiff feelers.

```json
{
  "id": "pterophyllum_scalare",
  "sizeCm": {"SL": 9, "TL": 12.5, "heightWithFins": 20, "variation": 0.12},
  "zone": {"min": 0.35, "max": 0.80, "preferred": 0.6},
  "group": {"min": 5, "tank": 7, "spacingBL": [1.0, 3.5]},
  "swim": {"mode": "labriform", "cruiseBLs": 0.5, "maxCruiseBLs": 1.0, "burstBLs": 6, "hoverFraction": 0.55, "pectoralHz": [1.0, 2.0], "pectoralPhase": "alternate", "bodyWaveAmpSL": 0.015, "burstWaveAmpSL": 0.07, "tailBeatHzBurst": 4, "pitchDegCruise": [0, 5], "bankDegTurn": 8},
  "profile": [[0,0.007,-0.005],[0.04,0.098,-0.089],[0.08,0.159,-0.14],[0.14,0.239,-0.197],[0.2,0.293,-0.278],[0.28,0.341,-0.372],[0.36,0.361,-0.403],[0.45,0.381,-0.428],[0.55,0.391,-0.467],[0.65,0.365,-0.444],[0.75,0.263,-0.38],[0.83,0.168,-0.27],[0.9,0.095,-0.144],[0.95,0.085,-0.1],[1,0.084,-0.094]],
  "width": [[0,0.02],[0.1,0.09],[0.22,0.145],[0.33,0.16],[0.5,0.14],[0.7,0.09],[0.85,0.055],[1,0.03]],
  "maxWidth": {"ratio": 0.16, "x": 0.33, "tag": "E"},
  "eye": {"center": [0.245, 0.034], "diameter": 0.11, "pupilRatio": 0.52, "iris": "#A31B1E", "irisInnerRing": "#D9A441"},
  "mouth": {"tip": [0, 0], "corner": [0.045, -0.02], "type": "terminal, slightly superior, small"},
  "fins": {
    "dorsal": {"base": [0.38, 0.89], "rays": "11-13 spines (M), about 23-26 soft (unverified)", "outline": [[0.38,0.35],[0.44,0.42],[0.52,0.47],[0.60,0.54],[0.68,0.64],[0.80,0.78],[0.95,0.90],[1.12,0.98],[1.06,0.80],[1.00,0.60],[0.95,0.38],[0.92,0.20],[0.89,0.08]], "look": "tall swept sail, front edge stiff, soft part clear with fine rays and faint pale bands"},
    "anal": {"base": [0.59, 0.95], "rays": "about 6 spines, 24-28 soft (unverified)", "outline": [[0.59,-0.44],[0.64,-0.56],[0.70,-0.72],[0.80,-0.92],[0.96,-1.06],[1.14,-1.14],[1.06,-0.92],[1.01,-0.68],[0.98,-0.42],[0.97,-0.22],[0.95,-0.09]], "look": "mirror of dorsal, slightly longer, ends in a trailing filament"},
    "caudal": {"outline": [[0.98,0.08],[1.10,0.16],[1.22,0.23],[1.38,0.30],[1.34,0.16],[1.32,0.0],[1.33,-0.16],[1.40,-0.33],[1.24,-0.26],[1.10,-0.17],[0.98,-0.09]], "shape": "broad fan, truncate, corner rays drawn out into short points"},
    "pelvic": {"base": [0.33, 0.37], "outline": [[0.33,-0.39],[0.36,-0.62],[0.44,-0.88],[0.58,-1.12],[0.72,-1.24],[0.60,-1.05],[0.48,-0.80],[0.41,-0.58],[0.38,-0.40]], "look": "thread-like, stiff, trail back and down, bend with lag"},
    "pectoral": {"base": [0.43, 0.45], "baseY": -0.11, "length": 0.36, "shape": "clear pointed fan, 10-11 rays"}
  },
  "adipose": false, "barbels": null,
  "paint": [
    {"op": "base", "color": "#C9CCC2"},
    {"op": "countershade", "top": "#8E8960", "mid": "#C6C9BE", "bottom": "#D9D6CB", "topY": 0.36, "bottomY": -0.35},
    {"op": "gradient", "name": "olive-gold nape and back", "poly": [[0.02,0.06],[0.2,0.29],[0.45,0.38],[0.65,0.36],[0.6,0.2],[0.3,0.15]], "color": "#A9A04C", "alpha": 0.55, "soft": 0.08},
    {"op": "iridescence", "region": [[0.35,0.3],[0.9,0.1],[0.9,-0.1],[0.4,-0.4]], "color": "#E8F2F5", "strength": 0.45, "note": "silver scale glint, fine scales about 0.02 SL"},
    {"op": "band", "name": "bar 1, eye bar", "path": [[0.36,0.36],[0.31,0.2],[0.255,0.034],[0.245,-0.09],[0.25,-0.18]], "width": 0.06, "color": "#23232B", "soft": 0.02, "alpha": 0.8},
    {"op": "band", "name": "bar 2, mid body", "path": [[0.53,0.39],[0.54,0.1],[0.55,-0.15],[0.565,-0.42]], "width": 0.06, "color": "#1C1D28", "soft": 0.012, "alpha": 0.92},
    {"op": "band", "name": "faint half bar above gill cover", "path": [[0.41,0.36],[0.41,0.12]], "width": 0.04, "color": "#5E5B4A", "soft": 0.03, "alpha": 0.25},
    {"op": "band", "name": "bar 3, runs on into dorsal and anal fins", "path": [[0.88,0.78],[0.77,0.46],[0.78,0.2],[0.79,-0.1],[0.79,-0.4],[0.84,-0.8]], "width": 0.085, "color": "#15161F", "soft": 0.012, "alpha": 0.96},
    {"op": "band", "name": "faint bar on rear body", "path": [[0.66,0.33],[0.67,0.1]], "width": 0.03, "color": "#5E5B4A", "soft": 0.03, "alpha": 0.25},
    {"op": "band", "name": "bar 4, caudal base", "path": [[0.985,0.085],[0.985,-0.095]], "width": 0.04, "color": "#2A2A33", "soft": 0.01, "alpha": 0.85},
    {"op": "spots", "name": "brown freckles on back", "region": [[0.3,0.3],[0.7,0.33],[0.7,0.15],[0.35,0.15]], "color": "#8A5A2B", "radius": 0.006, "count": 40, "alpha": 0.4},
    {"op": "fill", "name": "gill cover sheen", "center": [0.33,-0.06], "radius": 0.06, "color": "#BFD8C8", "alpha": 0.35}
  ],
  "finPaint": {
    "dorsal": {"base": "#A7A98F", "alpha": 0.55, "spines": "#6F6B3C", "bands": "3-4 pale bands #E1E6E2 across soft rays"},
    "anal": {"base": "#A3A49A", "alpha": 0.55, "bands": "faint pale bands"},
    "caudal": {"base": "#A8A6A6", "alpha": 0.45, "bands": "5-6 thin vertical rows of pale spots #D8D8D6"},
    "pelvic": {"color": "#A9C7E0", "tip": "#EAF3F8", "alpha": 0.95},
    "pectoral": {"color": "#DADDD8", "alpha": 0.15}
  },
  "moodStates": {"calm": "bars 100 percent", "startled": "bars fade to 30 percent in about 1 s (E)", "night": "bars 45 percent and blurred (E)"},
  "sexDimorphism": "minimal"
}
```

---

## 2. Heckel discus, *Symphysodon discus*

- **Names:** *Symphysodon discus* Heckel, 1840. Heckel discus (also "red discus", which is misleading). A microsatellite study of 336 fish keeps the Heckel and abacaxi forms together as *S. discus* and separate from the other discus ([Amado et al., PMC3147135](https://pmc.ncbi.nlm.nih.gov/articles/PMC3147135)).
- **Size:** sources disagree. FishBase has 12.3 cm SL as a measured maximum and 20 cm TL in its text ([FishBase](https://www.fishbase.se/summary/11186)); Wikipedia says 20 cm SL. Model 14 cm SL, 18 cm TL.
- **Range:** Negro, upper Uatuma, Nhamunda, Trombetas and Abacaxis rivers, Brazil (PMC paper above; FishBase lists only the Negro mouth, lower Abacaxis and lower Trombetas). Type specimen from Barra do Rio Negro, the old name of Manaus. **Rio Negro: yes, a signature fish.** Black, soft, very acid, warm water: pH 4.2-6.2, 26-30 C (FishBase).
- **Group:** 6-8. Shoals round sunken branches; collectors catch them by sinking bundles of branches and waiting about a week for fish to move in (PMC paper).
- **Swim style `[E]`:** the calmest fish in the tank. Hovers level on slow, alternating pectoral strokes, with a ripple in the rear dorsal and anal fins. Cruise 0.3-0.5 BL/s. Startle: one hard tail stroke, body slaps sideways, then glides. In a tight group they turn together like plates.
- **Social:** shoal with a clear hierarchy; fin spreading and nudging, chases last 1-2 s. Rests in the shade of roots. Bond pairs clean a vertical surface to spawn; both guard.
- **Feeding:** eats worms, crustaceans, insects and plant matter (FishBase). Tips nose down about 30-45 degrees and blows small jets at sand or leaf litter to uncover food, then picks. Slow and deliberate, so it gets outcompeted.
- **Night `[E]`:** group drifts close to wood, almost still, darker body, all nine bars show more.
- **Card fact:** discus parents feed their young on mucus from their own skin. Both parents take turns, and after about three weeks they start to swim away and wean the fry. Source: https://www.sciencedaily.com/releases/2010/10/101029104603.htm

**Key ID:** nine dark bars, of which **1 (eye), 5 (mid body) and 9 (tail base) are darker and wider than the rest** ([TFH Magazine](https://www.tfhmagazine.com/articles/freshwater/discus-wars-how-many-species-are-there)). If bar 5 is not the boldest mark on the fish, it reads as the wrong species. The same article describes parallel, wavy, iridescent stripes running along the body: paint these over the whole flank.

**Sexes:** not reliably separable by eye. Use one mesh.

**Anatomy notes:** near circular and plate thin. Body depth 0.865 SL in the profile; the one good Heckel photo measured about 0.94 with scaled fin bases included, so I scaled it down `[P][E]`. Outline with fins is about 1.05-1.15 SL tall. Mouth very small, thick lips. Steep, nearly straight forehead, slight notch above the eye. Dorsal and anal fins run almost to the tail base and make a continuous rim.

```json
{
  "id": "symphysodon_discus",
  "sizeCm": {"SL": 14, "TL": 18, "variation": 0.10},
  "zone": {"min": 0.25, "max": 0.65, "preferred": 0.42},
  "group": {"min": 5, "tank": 7, "spacingBL": [0.8, 2.0]},
  "swim": {"mode": "labriform plus dorsal/anal ripple", "cruiseBLs": 0.4, "maxCruiseBLs": 0.9, "burstBLs": 5, "hoverFraction": 0.65, "pectoralHz": [0.8, 1.6], "pectoralPhase": "alternate", "bodyWaveAmpSL": 0.012, "burstWaveAmpSL": 0.06, "tailBeatHzBurst": 3.5, "pitchDegFeed": -40, "bankDegTurn": 10},
  "profile": [[0,0.011,-0.009],[0.04,0.115,-0.045],[0.08,0.19,-0.09],[0.14,0.285,-0.155],[0.2,0.365,-0.21],[0.28,0.425,-0.28],[0.36,0.458,-0.33],[0.45,0.478,-0.368],[0.55,0.482,-0.383],[0.65,0.46,-0.381],[0.75,0.408,-0.353],[0.83,0.333,-0.297],[0.9,0.221,-0.21],[0.95,0.13,-0.135],[1,0.094,-0.094]],
  "width": [[0,0.03],[0.1,0.10],[0.22,0.165],[0.34,0.18],[0.5,0.165],[0.7,0.115],[0.88,0.06],[1,0.035]],
  "maxWidth": {"ratio": 0.18, "x": 0.34, "tag": "E"},
  "eye": {"center": [0.135, 0.055], "diameter": 0.095, "pupilRatio": 0.5, "iris": "#B5502A", "irisNote": "amber to red; partly hidden by the dark eye bar"},
  "mouth": {"tip": [0, 0], "corner": [0.035, -0.012], "type": "terminal, very small, thick lips"},
  "fins": {
    "dorsal": {"base": [0.21, 0.96], "rays": "about 9 spines, 30-32 soft (unverified)", "outline": [[0.21,0.37],[0.28,0.48],[0.38,0.54],[0.53,0.57],[0.68,0.555],[0.82,0.51],[0.95,0.42],[1.05,0.32],[1.09,0.24],[1.06,0.17],[1.01,0.12],[0.96,0.10]], "look": "low even rim, spiny part short, soft rear lobe rounded"},
    "anal": {"base": [0.40, 0.96], "rays": "about 7-9 spines, 28-30 soft (unverified)", "outline": [[0.40,-0.33],[0.46,-0.42],[0.58,-0.475],[0.75,-0.49],[0.88,-0.46],[0.98,-0.40],[1.06,-0.32],[1.08,-0.23],[1.04,-0.16],[0.96,-0.11]], "look": "mirror of dorsal"},
    "caudal": {"outline": [[0.98,0.09],[1.10,0.13],[1.22,0.17],[1.28,0.14],[1.295,0.0],[1.28,-0.14],[1.22,-0.17],[1.10,-0.13],[0.98,-0.09]], "shape": "fan, truncate with rounded corners"},
    "pelvic": {"base": [0.25, 0.29], "outline": [[0.25,-0.24],[0.30,-0.36],[0.38,-0.47],[0.50,-0.57],[0.43,-0.44],[0.36,-0.33],[0.30,-0.27]], "look": "narrow, pointed, short filament"},
    "pectoral": {"base": [0.27, 0.29], "baseY": -0.08, "length": 0.26, "shape": "rounded clear fan"}
  },
  "adipose": false, "barbels": null,
  "paint": [
    {"op": "base", "color": "#B98F68"},
    {"op": "countershade", "top": "#8A6844", "mid": "#BE9A78", "bottom": "#CBA98A", "topY": 0.45, "bottomY": -0.35},
    {"op": "wavyLines", "name": "flank lines, pale blue over tan", "region": "whole flank x 0.17-0.95", "direction": "horizontal, slight upward arch above mid line, fanning down and back on the belly", "count": 17, "spacing": 0.048, "lineWidth": 0.024, "waviness": 0.006, "waveLength": 0.12, "color": "#9FD0DC", "gapColor": "#A8663A", "alpha": 0.75, "note": "continuous across the body; the strongest individuals show them edge to edge"},
    {"op": "fill", "name": "face sheen", "poly": [[0.02,0.03],[0.12,0.25],[0.22,0.2],[0.24,-0.1],[0.17,-0.17],[0.06,-0.06]], "color": "#86C9B8", "alpha": 0.45, "soft": 0.03},
    {"op": "wavyLines", "name": "worm lines on forehead and cheek", "region": "x 0.02-0.22", "count": 7, "lineWidth": 0.012, "color": "#4FC3C9", "gapColor": "#9A5A2C", "alpha": 0.85},
    {"op": "bandSet", "name": "bars 2,3,4,6,7,8, faint", "xs": [0.24,0.34,0.44,0.69,0.79,0.89], "width": 0.045, "color": "#6B4A35", "alpha": 0.22, "soft": 0.025, "note": "raise alpha to 0.6 when stressed or at night"},
    {"op": "band", "name": "bar 1, through eye", "path": [[0.165,0.29],[0.145,0.15],[0.13,0.04],[0.13,-0.06],[0.15,-0.14]], "width": 0.075, "color": "#14110F", "soft": 0.01, "alpha": 0.93},
    {"op": "band", "name": "bar 5, the Heckel bar", "path": [[0.55,0.45],[0.54,0.13],[0.555,-0.14],[0.60,-0.35]], "width": 0.105, "color": "#0E0C0D", "soft": 0.006, "alpha": 0.97, "note": "edge is saw-toothed because the wavy lines nibble into it, tooth pitch 0.048, depth 0.012"},
    {"op": "band", "name": "bar 9, tail base", "path": [[0.985,0.10],[0.985,-0.10]], "width": 0.05, "color": "#0F0D0E", "soft": 0.008, "alpha": 0.95}
  ],
  "finPaint": {
    "dorsal": {"base": "#4A3A30", "alpha": 0.9, "streaks": "oblique blue-green #6FCFC6 streaks following the rays", "edge": "#A3372C", "edgeWidth": 0.02, "edgeFrom": 0.6},
    "anal": {"base": "#6A4A34", "alpha": 0.9, "streaks": "strong oblique turquoise #7ADCCB lines", "edge": "#7A3A2A"},
    "caudal": {"base": "#3A3029", "alpha": 0.55, "spots": "faint pale dots in rows"},
    "pelvic": {"color": "#D98A2B", "leadingEdge": "#A8E0D8"},
    "pectoral": {"color": "#E0C9A8", "alpha": 0.15}
  },
  "moodStates": {"calm": "only bars 1, 5, 9", "stressed or night": "all nine bars, body 25 percent darker (E)"},
  "sexDimorphism": "none visible"
}
```

---

## 3. Agassiz's dwarf cichlid, *Apistogramma agassizii*

- **Names:** *Apistogramma agassizii* (Steindachner, 1875). Agassiz's dwarf cichlid. Name is current, but it probably covers several species.
- **Size:** male about 7.5 cm SL, female about 5 cm SL at most ([Seriously Fish](https://seriouslyfish.com/species/apistogramma-agassizii)). Wild museum fish were much smaller: Kullander's largest male was 4.2 cm SL (6.4 TL) and largest female 3.2 cm SL (about 4 TL), and FishBase gives 4.4 cm SL as maximum. Model male 6.5 cm SL (10.1 TL), female 4.2 cm SL (5.5 TL): well-grown aquarium size, above any wild fish measured.
- **Range:** Ucayali in Peru down the Amazon to the Capim River near Belem (Seriously Fish, FishBase). Lectotype from Manacapuru; also collected in a stream at Manaus ([Kullander 1980](https://archive.org/download/biostor-137034/biostor-137034.pdf)). **Central Amazon: yes. Manaus: yes. Rest of the Negro: sources conflict.** Kullander (1980) thought it absent from the Rio Negro; Roemer (2006, quoted by the [US Fish and Wildlife Service](https://www.fws.gov/sites/default/files/documents/Ecological-Risk-Screening-Summary-Agassizs-Dwarf-Cichlid.pdf)) reports members of the *A. agassizii* complex from the whole Negro drainage.
- **Habitat:** slow side waters where fallen leaves pile up. A perfect fit for the leaf litter zone.
- **Group:** 2 males and 5 females in opposite halves of the tank. Seriously Fish advises against mixing with other *Apistogramma*.
- **Swim style `[E]`:** short hops, 5-15 cm above the bottom. Move 1 s, stop 2-4 s and hover on the pectorals. Cruise 0.8 BL/s, dash 8 BL/s. Male display: body stiff, all fins spread, slight S curve, gill covers out, tail beating slowly at a rival.
- **Social:** males hold ground of about 50-60 cm across `[E]` that takes in several females' smaller spots. The female does the brood care and gets very fierce.
- **Feeding:** small bottom invertebrates (Seriously Fish), but 12 wild stomachs from near Manacapuru held mostly plant matter and detritus, plus water mites, insect larvae and copepods (Knoeppel 1970, in Kullander 1980). Picks between leaves; takes mouthfuls of sand and drops it.
- **Night `[E]`:** lies in or under leaves, touching the bottom, lateral band broken into blotches.
- **Card fact:** the species honours Louis Agassiz, whose Thayer Expedition to Brazil brought back the first specimens in 1865-66. Source: https://archive.org/download/biostor-137034/biostor-137034.pdf

**Anatomy notes:** measured on more than 200 wild fish `[M]`: body depth 0.268-0.355 SL (mean 0.309), orbit 0.125, head length 0.327, head width 0.155, caudal peduncle depth 0.147, snout 0.042-0.076, dorsal base 0.593, anal base 0.19, caudal peduncle length 0.108-0.160. Dorsal usually XV-XVI,6-7, anal III,6. No long crest on the front of the dorsal: its spines grow steadily to the last. Male soft dorsal can trail to the end of the tail. **Male tail is a spade ending in a point; female tail is round.** The dark side stripe is about 1.5-2 scales wide (0.065-0.085 SL) in both sexes. The first two dorsal membranes are dark in both sexes. The stripe runs on through the tail and has no separate tail spot, a good field mark.

```json
{
  "id": "apistogramma_agassizii",
  "sizeCm": {"male": {"SL": 6.5, "TL": 10.1}, "female": {"SL": 4.2, "TL": 5.5}, "variation": 0.10},
  "zone": {"min": 0.0, "max": 0.18, "preferred": 0.05},
  "group": {"males": 2, "females": 5, "maleTerritoryRadiusCm": 28},
  "swim": {"mode": "hop and hover", "cruiseBLs": 0.8, "maxCruiseBLs": 2.0, "burstBLs": 8, "hoverFraction": 0.6, "moveSec": [0.5, 1.5], "pauseSec": [1.5, 4], "pectoralHz": [2, 4], "bodyWaveAmpSL": 0.04, "burstWaveAmpSL": 0.10, "tailBeatHzBurst": 7},
  "profile": [[0,0.01,-0.018],[0.04,0.045,-0.058],[0.08,0.087,-0.082],[0.14,0.133,-0.1],[0.2,0.162,-0.111],[0.28,0.182,-0.117],[0.36,0.19,-0.119],[0.45,0.19,-0.12],[0.55,0.183,-0.118],[0.65,0.163,-0.111],[0.75,0.134,-0.095],[0.83,0.108,-0.08],[0.9,0.087,-0.072],[0.95,0.077,-0.07],[1,0.072,-0.072]],
  "width": [[0,0.03],[0.1,0.11],[0.24,0.155],[0.35,0.15],[0.55,0.12],[0.8,0.07],[1,0.035]],
  "maxWidth": {"ratio": 0.155, "x": 0.24, "tag": "M"},
  "eye": {"center": [0.135, 0.045], "diameter": 0.11, "pupilRatio": 0.5, "iris": "#B0702A", "irisInnerRing": "#E8C860"},
  "mouth": {"tip": [0, -0.005], "corner": [0.075, -0.035], "type": "terminal, lips blue-grey"},
  "fins": {
    "dorsal_male": {"base": [0.26, 0.865], "rays": "XV-XVI,6-7", "outline": [[0.26,0.17],[0.32,0.23],[0.45,0.275],[0.60,0.285],[0.75,0.28],[0.90,0.265],[1.05,0.25],[1.35,0.22],[1.10,0.17],[0.97,0.13],[0.865,0.09]], "look": "long even band, soft rear part ends in a thread reaching up to the tail tip"},
    "dorsal_female": {"base": [0.26, 0.865], "outline": [[0.26,0.17],[0.32,0.22],[0.45,0.255],[0.65,0.255],[0.80,0.235],[0.95,0.20],[1.06,0.16],[0.96,0.11],[0.865,0.09]]},
    "anal_male": {"base": [0.685, 0.875], "rays": "III,6", "outline": [[0.685,-0.095],[0.77,-0.17],[0.89,-0.215],[1.05,-0.225],[1.25,-0.21],[1.07,-0.14],[0.965,-0.10],[0.875,-0.068]]},
    "anal_female": {"base": [0.685, 0.875], "outline": [[0.685,-0.095],[0.76,-0.155],[0.87,-0.18],[1.02,-0.165],[0.955,-0.105],[0.875,-0.068]]},
    "caudal_male": {"outline": [[0.98,0.07],[1.08,0.115],[1.20,0.13],[1.30,0.10],[1.40,0.045],[1.56,0.0],[1.40,-0.045],[1.30,-0.10],[1.20,-0.13],[1.08,-0.115],[0.98,-0.07]], "shape": "lanceolate spade, widest at 0.45 of its length; middle rays longest"},
    "caudal_female": {"outline": [[0.98,0.07],[1.08,0.105],[1.20,0.115],[1.28,0.07],[1.305,0.0],[1.28,-0.07],[1.20,-0.115],[1.08,-0.105],[0.98,-0.07]], "shape": "rounded fan"},
    "pelvic_male": {"base": [0.35, 0.385], "outline": [[0.35,-0.11],[0.45,-0.19],[0.62,-0.24],[0.86,-0.27],[0.62,-0.19],[0.48,-0.14],[0.385,-0.115]]},
    "pelvic_female": {"base": [0.35, 0.385], "outline": [[0.35,-0.11],[0.45,-0.175],[0.62,-0.19],[0.50,-0.14],[0.385,-0.115]]},
    "pectoral": {"base": [0.345, 0.365], "baseY": -0.04, "length": 0.22, "shape": "rounded clear paddle, reaches the vent"}
  },
  "adipose": false, "barbels": null,
  "paint_male": [
    {"op": "base", "color": "#B9A778"},
    {"op": "countershade", "top": "#5B4726", "mid": "#A89A6C", "bottom": "#C9CDC4", "topY": 0.17, "bottomY": -0.09},
    {"op": "fill", "name": "golden shoulder and chest", "poly": [[0.2,0.15],[0.45,0.17],[0.4,0.1],[0.36,-0.1],[0.22,-0.1]], "color": "#D9A233", "alpha": 0.45, "soft": 0.05},
    {"op": "scaleIridescence", "region": "x 0.35-1.0, y -0.05 to 0.09", "color": "#5FB8C4", "alt": "#D8D27A", "strength": 0.55, "note": "one glint per scale; scale pitch 0.045 SL"},
    {"op": "band", "name": "lateral stripe", "path": [[0.21,0.04],[0.4,0.052],[0.6,0.052],[0.8,0.03],[1.0,0.004]], "width": 0.065, "color": "#1B1A1C", "soft": 0.01, "alpha": 0.85},
    {"op": "band", "name": "eye to mouth stripe", "path": [[0.09,0.02],[0.03,-0.012]], "width": 0.02, "color": "#2A221C", "alpha": 0.7},
    {"op": "band", "name": "cheek stripe below eye", "path": [[0.18,-0.02],[0.225,-0.085]], "width": 0.024, "color": "#1D1A1C", "alpha": 0.8},
    {"op": "lines", "name": "electric blue cheek dashes", "segments": [[[0.09,-0.01],[0.17,-0.03]],[[0.11,-0.045],[0.18,-0.06]],[[0.25,-0.02],[0.3,-0.05]],[[0.27,-0.06],[0.31,-0.085]]], "width": 0.01, "color": "#58D0E0"}
  ],
  "finPaint_male": {
    "dorsal": {"base": "#B5591E", "nearBody": "#2B2220", "frontTwoMembranes": "#17130F", "edge": "#F2EBD8", "edgeWidth": 0.008, "alpha": 0.85},
    "caudal": {"base": "#D9761F", "centerStripe": {"color": "#17161A", "widthAtBase": 0.065, "taperToTip": true}, "innerEdge": {"color": "#BFE3EA", "width": 0.012}, "outerEdge": {"color": "#1E1C22", "width": 0.02}, "alpha": 0.9, "note": "wild Manaus fish are often whitish or pale yellow in the tail, not orange; mix both"},
    "anal": {"base": "#C27A33", "edge": "#22202A", "alpha": 0.85},
    "pelvic": {"color": "#E9E6DA", "leadingEdge": "#C27A33"},
    "pectoral": {"alpha": 0.12, "color": "#E6E2D2"}
  },
  "paint_female": [
    {"op": "base", "color": "#C2A85E"},
    {"op": "countershade", "top": "#86703A", "mid": "#C4AC64", "bottom": "#DCCF9E", "topY": 0.17, "bottomY": -0.09},
    {"op": "band", "name": "lateral stripe", "path": [[0.21,0.04],[0.4,0.052],[0.6,0.052],[0.8,0.03],[1.0,0.004]], "width": 0.065, "color": "#2E2519", "soft": 0.012, "alpha": 0.75},
    {"op": "spot", "name": "lateral spot, stronger than in male", "center": [0.47,0.05], "radius": 0.032, "color": "#17130F", "soft": 0.01},
    {"op": "band", "name": "cheek stripe below eye", "path": [[0.18,-0.02],[0.22,-0.085]], "width": 0.022, "color": "#1D1712", "alpha": 0.85}
  ],
  "finPaint_female": {"dorsal": {"base": "#B89B4A", "alpha": 0.6, "frontTwoMembranes": "#17130F"}, "caudal": {"base": "#D8C27A", "alpha": 0.5, "stripe": "continues to about 0.35 of fin, then fades"}, "anal": {"base": "#CDB25C", "alpha": 0.6}, "pelvic": {"color": "#E0C25A", "frontEdge": "#17130F"}, "pectoral": {"alpha": 0.12, "color": "#E6E2D2"}},
  "moodStates": {"brooding female": "body #F2C21A, black spot and cheek stripe at full strength, lateral band faded (E)", "night": "stripe splits into 6-7 blotches (E)"},
  "sexDimorphism": "strong: size, colour, tail shape, fin threads"
}
```

---

## 4. Starlight bristlenose, *Ancistrus dolichopterus* (L183)

**Why this one.** It is the bristlenose that fits: Seriously Fish thinks it is probably found only in the middle and lower Rio Negro, in flowing blackwater streams ([Seriously Fish](https://seriouslyfish.com/species/ancistrus-dolichopterus)). FishBase lists a wider range ([FishBase](https://www.fishbase.se/summary/12213)), but the name was used loosely for years. The common brown shop bristlenose is a different fish of unclear origin and does not belong here.

- **Names:** *Ancistrus dolichopterus* Kner, 1854. Starlight or white-seam bristlenose, L183. Told from other *Ancistrus* by 9 soft dorsal rays; most others have 8 (Kner's own description says 8-9, per ScotCat).
- **Size:** sources disagree: 11.8 cm SL (PlanetCatfish), 14.5 cm SL (FishBase), 20 cm SL (Seriously Fish); ScotCat gives 14 cm on one page and 25 cm on another. Model male 12 cm SL (15.5 TL), female 10.5 cm SL.
- **Range:** **Rio Negro: yes.**
- **Group:** a pair, or 1 male and 2 females. Territorial towards its own kind and similar shapes.
- **Swim style `[E]`:** sits. Holds on with the sucker mouth and moves in 1-3 BL shuffles, pectorals and tail pushing. When it swims it goes in a quick, wriggling dash of 1-3 s (3-5 BL/s, large body wave), then lands and clamps. No hovering. Any slope or upside down is fine; align belly to the surface normal.
- **Social:** each fish keeps a cave or root hollow. Males spread cheek spines and pelvics to look wide. The male guards eggs in the cave and fans them with pectorals and tail.
- **Feeding:** Seriously Fish calls it probably omnivorous with a taste for water invertebrates; FishBase says plants and roots. Show slow rasping: mouth disc sweeps, body creeps 1-2 cm at a time, faint head bob at 1-2 Hz `[E]`.
- **Night:** this is its day. `[E]` Active share: 15 percent by day (under wood), 75 percent at night, over wood, leaves and lower glass. White spots pick up moonlight well.
- **Card fact:** the bushy tentacles may be a trick to attract females. Scientists have proposed that they look like baby fish in the nest, and females like males that already have young. This is a hypothesis, not proven. Source: https://www.auburn.edu/~armbrjw/Ancistrus.pdf

**Anatomy notes:** digitised from the plate of Kner's original type description, so shape is reliable `[P]` ([Commons file](https://commons.wikimedia.org/wiki/File:Ancistrus_dolichopterus_Kner,_1854_type.jpg)). Flat belly, body deepest at about x 0.36 (0.18 SL), very wide head (0.32 SL). Bony plates in 4-5 rows with raised edges (add a normal map, pitch 0.045 SL). Snout edge is bare skin. Underslung sucker mouth. Omega-shaped iris flap in the eye. Cheek has a bundle of 6-9 hooked spines that can flare out (ScotCat). **Dorsal is huge**, as high as long. Small adipose fin with a front spine.

**Male:** bushy, often forked tentacles over the whole snout front and up to between the eyes, 0.05-0.13 SL long, plus spines on cheek and pectoral spine. **Female:** none, or a short single row along the snout rim; slimmer cheeks.

```json
{
  "id": "ancistrus_dolichopterus",
  "sizeCm": {"male": {"SL": 12, "TL": 15.5}, "female": {"SL": 10.5, "TL": 13.5}, "variation": 0.12},
  "zone": {"min": 0.0, "max": 0.6, "preferred": 0.12, "surfaceBound": true},
  "group": {"males": 1, "females": 2},
  "swim": {"mode": "cling and dash", "cruiseBLs": 0.1, "burstBLs": 5, "hoverFraction": 0, "restFractionDay": 0.85, "restFractionNight": 0.25, "bodyWaveAmpSL": 0.10, "tailBeatHzBurst": 5, "shuffleBL": [0.3, 2]},
  "profile": [[0,0.01,-0.012],[0.04,0.04,-0.034],[0.08,0.062,-0.043],[0.14,0.087,-0.05],[0.2,0.106,-0.053],[0.28,0.123,-0.053],[0.36,0.131,-0.052],[0.45,0.127,-0.051],[0.55,0.112,-0.051],[0.65,0.096,-0.051],[0.75,0.07,-0.052],[0.83,0.052,-0.053],[0.9,0.05,-0.055],[0.95,0.058,-0.06],[1,0.066,-0.067]],
  "width": [[0,0.12],[0.05,0.21],[0.12,0.27],[0.2,0.305],[0.27,0.32],[0.38,0.28],[0.5,0.23],[0.65,0.16],[0.8,0.09],[0.92,0.05],[1,0.04]],
  "maxWidth": {"ratio": 0.32, "x": 0.27, "tag": "P"},
  "crossSection": "flat belly, domed back; half ellipse, not an oval",
  "eye": {"center": [0.198, 0.074], "diameter": 0.05, "zOffset": 0.10, "pupilRatio": 0.55, "iris": "#8C7B5A", "note": "high on head, faces up and out, omega iris flap"},
  "mouth": {"center": [0.075, -0.05], "discDiameter": 0.13, "type": "ventral sucker with thin broad lips; one short barbel at each corner, 0.03 SL"},
  "tentacles_male": {"region": "snout rim x 0-0.06 and up the midline to x 0.13", "count": 34, "length": [0.05, 0.13], "thickness": 0.008, "forked": 0.4, "color": "#4A443C", "tip": "#8A8272", "sway": "slow, passive"},
  "tentacles_female": {"region": "snout rim only", "count": 0, "optionalShortRow": 12, "length": 0.02},
  "cheekSpines_male": {"base": [0.24, -0.02], "count": 8, "length": 0.05, "color": "#C9A46A", "flareDeg": [10, 75]},
  "fins": {
    "dorsal": {"base": [0.46, 0.73], "rays": "I,9", "outline": [[0.46,0.12],[0.50,0.22],[0.56,0.30],[0.617,0.357],[0.70,0.34],[0.78,0.295],[0.85,0.235],[0.89,0.17],[0.83,0.12],[0.73,0.075]], "look": "tall fan, edge gently curved; folded flat when resting"},
    "adipose": {"base": [0.85, 0.915], "outline": [[0.85,0.05],[0.905,0.085],[0.93,0.075],[0.915,0.05]], "look": "small, with a stout front spine"},
    "caudal": {"outline": [[0.98,0.058],[1.08,0.15],[1.172,0.216],[1.20,0.10],[1.235,0.0],[1.31,-0.14],[1.15,-0.11],[0.98,-0.058]], "shape": "slanted, slightly concave edge, lower lobe longer"},
    "pectoral": {"base": [0.28, 0.32], "baseY": -0.04, "length": 0.31, "shape": "broad fan held flat to the side, 25-40 degrees back, thick front spine with short bristles in males", "tipSideView": [0.504, -0.248]},
    "pelvic": {"base": [0.50, 0.54], "baseY": -0.035, "length": 0.26, "shape": "broad, held flat, used as props", "tipSideView": [0.711, -0.184]},
    "anal": {"base": [0.70, 0.735], "outline": [[0.70,-0.05],[0.75,-0.085],[0.79,-0.085],[0.735,-0.05]], "look": "tiny"}
  },
  "adipose": true,
  "barbels": "one short pair at the mouth corners; the snout growths are tentacles, not barbels",
  "paint": [
    {"op": "base", "color": "#1C1B1D"},
    {"op": "countershade", "top": "#19181A", "mid": "#232124", "bottom": "#5A544E", "topY": 0.12, "bottomY": -0.05, "note": "belly grey, skin bare"},
    {"op": "plates", "name": "plate edges", "pitch": 0.045, "rows": 5, "color": "#2F2C2E", "alpha": 0.5},
    {"op": "spots", "name": "star spots on head", "region": "x 0.02-0.32", "color": "#EDEBDD", "radius": [0.004, 0.007], "spacing": 0.026, "jitter": 0.4},
    {"op": "spots", "name": "star spots on body, one per plate or so", "region": "x 0.32-1.0", "color": "#E6E3D2", "radius": [0.006, 0.010], "spacing": 0.045, "jitter": 0.35},
    {"op": "mottle", "color": "#3A352F", "scale": 0.12, "alpha": 0.25}
  ],
  "finPaint": {
    "dorsal": {"base": "#1A191B", "spots": "#E4E1D0", "seam": {"color": "#F4F4EE", "width": 0.03, "where": "outer edge, widest at front top corner"}, "alpha": 0.95},
    "caudal": {"base": "#1A191B", "spots": "#E4E1D0", "seam": {"color": "#F4F4EE", "width": 0.03, "where": "rear edge, widest at the corners"}, "alpha": 0.95},
    "pectoral": {"base": "#1D1C1E", "spots": "#DAD7C6", "alpha": 0.95},
    "pelvic": {"base": "#1D1C1E", "spots": "#DAD7C6", "alpha": 0.95},
    "adipose": {"base": "#1D1C1E", "edge": "#D8D6CC"},
    "anal": {"base": "#1D1C1E", "edge": "#D8D6CC"}
  },
  "ageStates": {"juvenile": "seam width x1.6, pure white, spots crisp and dense", "adult": "seam width x0.5, spots smaller and duller"},
  "sexDimorphism": "strong: tentacles, cheek spines, head width"
}
```

White seams (dorsal, anal and tail) and star spots are described by [ScotCat](https://www.scotcat.com/factsheets/ancistrus_dolichopterus.htm), which says they are less vivid in adults. ([Monster Fish Keepers](https://monsterfishkeepers.com/forums/threads/ancistrus-dolichopterus.764504) was also cited here but could not be reopened: unverified.) **Trap:** many photos labelled *A. dolichopterus* show the common brown bristlenose, with yellow-brown fins and dark spots and no white seam. Do not copy those.

---

## 5. Extra species: flag cichlid, *Mesonauta insignis*

**Why this one.**

- It is a real Rio Negro fish: the type specimen came from a forest lake at Marabitanas on the upper Negro.
- It is probably a close relative of the angelfish (judged from anatomy in 1991; no DNA study was checked), with the same thread-like pelvic fins, so they look right together. ([Kullander & Silfvergrip 1991](https://archive.org/download/biostor-114986/biostor-114986.pdf))
- It fills the gap: the upper water near floating plants and overhanging roots. The oblique black flag reads clearly even through tea-coloured water, and no other fish on this sheet has a long slanting band.
- It is peaceful, and Seriously Fish names *Apistogramma*, tetras and small catfish as good company.

I passed over *Satanoperca* (it would dig up the sand, plants and leaf litter), *Hemiodus gracilis* (fast and nervous, would unsettle discus) and *Farlowella* (superb but nearly motionless, and we already have one suckermouth catfish) `[E]`.

- **Names:** *Mesonauta insignis* (Heckel, 1840). Flag cichlid or festivum. Often sold as *M. festivus*, a different species from further south.
- **Size:** 10 cm SL ([Seriously Fish](https://seriouslyfish.com/species/mesonauta-insignis)), 12.4 cm SL maximum ([FishBase](https://www.fishbase.se/summary/13272), which also quotes 20 cm TL). Largest fish in the 1991 review: 9.4 cm SL. Model 9.5 cm SL, 12.6 cm TL.
- **Range:** upper Rio Negro and Orinoco. **Rio Negro: yes, upper part. Not reported from the lower Negro in the sources read.**
- **Group:** 5-6. A second-hand diver report from the Orinoco says they school ([forum](https://www.capitalcichlids.org/forums/goto/post?id=201508)). Hobbyists also say flag cichlids and angelfish mix in the wild; I found no scientific source for that.
- **Swim style `[E]`:** livelier than the angelfish. Pectoral rowing with short tail bursts, 0.8 BL/s, then a pause. Nervous: a shadow makes the group bolt for cover at 7 BL/s. Often sits slightly nose up under leaves.
- **Social:** loose group, mild sparring. Pairs guard eggs on a flat surface; both parents help.
- **Feeding:** omnivore. Picks algae and small animals off leaves and roots, takes food from the surface.
- **Night `[E]`:** rests against stems or roots just below the surface, sometimes leaning to one side; band pales, vertical bars show.
- **Card fact:** Heckel described this fish in 1840 from specimens collected by Johann Natterer in a forest lake beside the upper Rio Negro. Source: https://archive.org/download/biostor-114986/biostor-114986.pdf

**Sexes:** sources conflict. Seriously Fish says males are larger with longer dorsal and anal tips; Kullander & Silfvergrip found no sexual difference in body shape, fin shape or colour in the genus. Scale male x1.12 `[E]` and keep the fins the same.

**Anatomy notes `[M]` (six Negro fish):** body depth 0.476-0.506 SL, head length 0.36, snout 0.12, orbit 0.137 (the sample includes young fish, so adults are nearer 0.11), head width 0.18, caudal peduncle depth 0.20 and only 0.05 long, pectoral 0.28, pelvic 0.73-0.90 SL. Longest snout and slimmest body in its genus. Predorsal line straight. Tail fin rounded, pectoral short and rounded.

```json
{
  "id": "mesonauta_insignis",
  "sizeCm": {"SL": 9.5, "TL": 12.6, "variation": 0.12},
  "zone": {"min": 0.45, "max": 0.90, "preferred": 0.72},
  "group": {"min": 5, "tank": 6, "spacingBL": [1.0, 3.0]},
  "swim": {"mode": "labriform with tail assist", "cruiseBLs": 0.8, "maxCruiseBLs": 1.8, "burstBLs": 7, "hoverFraction": 0.45, "pectoralHz": [1.5, 2.5], "pectoralPhase": "alternate", "bodyWaveAmpSL": 0.025, "burstWaveAmpSL": 0.08, "tailBeatHzBurst": 5, "pitchDegCruise": [0, 8]},
  "profile": [[0,0.017,-0.017],[0.04,0.052,-0.051],[0.08,0.091,-0.079],[0.14,0.14,-0.119],[0.2,0.177,-0.155],[0.28,0.209,-0.193],[0.36,0.23,-0.22],[0.45,0.243,-0.238],[0.55,0.247,-0.247],[0.65,0.24,-0.243],[0.75,0.224,-0.225],[0.83,0.198,-0.194],[0.9,0.15,-0.14],[0.95,0.108,-0.108],[1,0.1,-0.1]],
  "width": [[0,0.03],[0.1,0.11],[0.24,0.175],[0.34,0.18],[0.5,0.165],[0.7,0.12],[0.88,0.065],[1,0.04]],
  "maxWidth": {"ratio": 0.18, "x": 0.34, "tag": "M"},
  "eye": {"center": [0.175, 0.06], "diameter": 0.105, "pupilRatio": 0.48, "iris": "#B4472A", "irisInnerRing": "#E0A83C", "note": "yellow-ringed in some fish"},
  "mouth": {"tip": [0, 0], "corner": [0.055, -0.02], "type": "terminal, pointed snout"},
  "fins": {
    "dorsal": {"base": [0.41, 0.915], "rays": "14-16 spines, under 13 soft", "outline": [[0.41,0.23],[0.48,0.29],[0.56,0.318],[0.68,0.318],[0.80,0.31],[0.95,0.29],[1.12,0.255],[1.25,0.215],[1.41,0.19],[1.20,0.165],[1.05,0.14],[0.96,0.125],[0.915,0.135]], "look": "low spiny part, soft part drawn back to a thread ending slightly past the tail edge"},
    "anal": {"base": [0.52, 0.945], "rays": "5-9 spines, under 15 soft", "outline": [[0.52,-0.24],[0.60,-0.285],[0.72,-0.30],[0.86,-0.30],[1.02,-0.275],[1.20,-0.225],[1.376,-0.167],[1.18,-0.155],[1.04,-0.13],[0.945,-0.106]], "look": "mirror of dorsal, spines step up in length"},
    "caudal": {"outline": [[0.98,0.10],[1.10,0.14],[1.20,0.165],[1.27,0.15],[1.315,0.085],[1.33,0.0],[1.315,-0.085],[1.27,-0.15],[1.20,-0.165],[1.10,-0.14],[0.98,-0.10]], "shape": "broad fan, gently rounded edge"},
    "pelvic": {"base": [0.36, 0.40], "outline": [[0.36,-0.21],[0.45,-0.31],[0.58,-0.43],[0.80,-0.58],[1.02,-0.70],[0.78,-0.54],[0.60,-0.38],[0.48,-0.27],[0.40,-0.225]], "look": "long thread from thickened first ray, bends with lag"},
    "pectoral": {"base": [0.345, 0.365], "baseY": -0.04, "length": 0.28, "shape": "clear short rounded fan, 11 rays"}
  },
  "adipose": false, "barbels": null,
  "paint": [
    {"op": "base", "color": "#C2B48C"},
    {"op": "countershade", "top": "#6B5230", "mid": "#B9AC84", "bottom": "#E2D9B4", "topY": 0.22, "bottomY": -0.2},
    {"op": "fill", "name": "yellow lower half, front", "poly": [[0.05,-0.04],[0.3,-0.02],[0.6,-0.05],[0.6,-0.24],[0.3,-0.2],[0.1,-0.09]], "color": "#D9BE45", "alpha": 0.4, "soft": 0.07},
    {"op": "fill", "name": "olive-brown head top", "poly": [[0,0.01],[0.14,0.14],[0.3,0.21],[0.3,0.08],[0.12,0.04]], "color": "#7A5530", "alpha": 0.6, "soft": 0.04},
    {"op": "reticulate", "name": "dark scale edges on nape and back, unique to this species", "region": "above the oblique band, x 0.25-0.88", "scalePitch": 0.045, "color": "#3E2E1C", "alpha": 0.55},
    {"op": "scaleIridescence", "region": "below the band, x 0.3-0.95", "color": "#B8E0C4", "strength": 0.4, "note": "one pale green-blue glint per scale in neat rows"},
    {"op": "band", "name": "vertical bars, faint in Negro fish: one broad bar 6+7", "path": [[0.45,0.09],[0.46,-0.17]], "width": 0.13, "color": "#6E5A3C", "alpha": 0.2, "soft": 0.03},
    {"op": "bandSet", "name": "rear bars, nearly merged", "xs": [0.64,0.74,0.84,0.93], "width": 0.06, "color": "#6E5A3C", "alpha": 0.18, "soft": 0.03},
    {"op": "band", "name": "snout to eye stripe", "path": [[0.01,0.005],[0.14,0.05]], "width": 0.025, "color": "#3A2A1C", "alpha": 0.7, "note": "thin pale line above and below"},
    {"op": "band", "name": "the flag, rising oblique band", "path": [[0.245,0.055],[0.3,0.065],[0.454,0.108],[0.656,0.15],[0.867,0.2],[1.05,0.215],[1.38,0.19]], "width": [0.04,0.05,0.055,0.055,0.045,0.025,0.006], "color": "#15120F", "soft": 0.008, "alpha": 0.95, "note": "runs on into the soft dorsal fin to its tip; pale lower border"},
    {"op": "line", "name": "pale lower border of the flag", "path": [[0.3,0.033],[0.454,0.075],[0.656,0.117],[0.867,0.17]], "width": 0.012, "color": "#E8DFB8", "alpha": 0.55},
    {"op": "ocellus", "name": "tail base spot, upper half", "center": [1.0,0.035], "radii": [0.03,0.045], "color": "#0F0D0D", "ring": "#E9DC9C", "ringWidth": 0.01}
  ],
  "finPaint": {
    "dorsal": {"base": "#B7A75A", "alpha": 0.6, "spots": "pale yellow dots #EFE08A between rays, larger towards the rear"},
    "caudal": {"base": "#CDB95C", "alpha": 0.6, "spots": "pale dots #F0E596 in rows, stronger in upper half"},
    "anal": {"base": "#BFAE62", "alpha": 0.6, "spots": "few pale dots near the rear base"},
    "pelvic": {"color": "#E9DFA8", "alpha": 0.95},
    "pectoral": {"color": "#E8E2C8", "alpha": 0.12}
  },
  "moodStates": {"calm": "flag strong, bars faint", "startled or night": "flag 50 percent, bars alpha 0.5 (E)"},
  "sexDimorphism": "slight at most: male larger (E); longer male fin tips disputed"
}
```

---

## Animation cheat sheet

| Species | Look in one line | Schooling weight | Flee trigger |
|---|---|---|---|
| Angelfish | gliding kites that row with their side fins | 0.35 | medium |
| Heckel discus | hovering plates that turn together | 0.55 | high, slow recovery |
| Apistogramma | hop, stop, stare, pick | 0, territorial | dives into leaves |
| Ancistrus | clamped, then a wriggling dash | 0 | dash to wood |
| Mesonauta | alert, loose, near the top | 0.45 | high, fast |

Relative size matters. Per real cm SL: discus 14, ancistrus 12, mesonauta 9.5, angelfish 9 (but about 20 tall), apisto 6.5 and 4.2.

## Conflicts and gaps

1. **Maximum sizes conflict** for angelfish, discus and *Ancistrus*. The model sizes are middle choices.
2. **Swim speeds:** only the angelfish 0.5 total lengths/s is measured (one fish). All others are estimates, as are wave amplitudes, beat rates and territory sizes.
3. **Night behaviour:** no source found; all estimated.
4. **Colours:** no published hex or spectral values. Discus colours rest on one small flash photo with a pink floor cast. *Ancistrus* colours come from text descriptions, since the only free colour photo found looks misidentified.
5. **Body widths** of angelfish and discus are estimates. The width of *Apistogramma* and *Mesonauta* is measured; *Ancistrus* is from the type plate.
6. **Fin ray counts** marked (unverified) for angelfish and discus could not be confirmed. The 11-13 dorsal spines of *Pterophyllum* are confirmed (Kullander & Silfvergrip 1991).
7. **Discus body depth** could not be checked against a measured table.
8. ***A. agassizii* in the middle and upper Negro** is disputed (Kullander 1980 against, Roemer 2006 for the wider species complex). ***M. insignis* in the lower Negro** is not confirmed.
9. PlanetCatfish blocked automated reading, so its facts came from search extracts only.

## Reference images (used to measure, not copied)

- Angelfish: https://commons.wikimedia.org/wiki/File:Pterophyllum_scalare_DSC00532_2200.jpg (fish slightly turned; depth scaled to the FishBase ratio)
- Heckel discus: https://commons.wikimedia.org/wiki/File:Discus_heckel.jpg
- Apistogramma male: https://commons.wikimedia.org/wiki/File:Apistogramma_agassizii_in_aquarium.jpg (likely a selected orange strain; tail reshaped to Kullander's wild description)
- Ancistrus type plate: https://commons.wikimedia.org/wiki/File:Ancistrus_dolichopterus_Kner,_1854_type.jpg
- Mesonauta: https://commons.wikimedia.org/wiki/File:Mesonauta_insignis_2.jpg (depth scaled to Kullander & Silfvergrip's Negro fish)
