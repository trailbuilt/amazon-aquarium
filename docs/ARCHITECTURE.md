# Amazon biotope aquarium: build contract

Goal: a photoreal, living, large (2.4 m, ~2000 l) Amazon flooded-forest aquarium in three.js r186 (WebGL2). No build step: plain ES modules, everything procedural (no downloaded images/models). The driftwood shape and the fish skins are made by our own code too, but ahead of time. Judged on whether a still frame could pass for a photo of a real show aquarium, and whether the fish move like fish.

## World
1 unit = 10 cm. Origin centre of tank floor, +y up, viewer on +z. Interior x ±12, z ±4.6, y 0..9.6; water surface y 8.95 (`js/config.js` TANK). Sand top is about y 0.5-1.9, higher at the back. A 4 cm tetra is 0.4 units long, a discus 1.6.

## Files and owners (edit ONLY files you own; if core needs a change, make the smallest one and say so in your report)
- core (lead): `js/config.js js/main.js js/core/* js/fish/species.js index.html tools/shot.mjs`
- water: `js/env/water.js js/env/caustics.js js/core/pipeline.js`
- scape: `js/scape/substrate.js js/scape/hardscape.js js/scape/litter.js`
- plants: `js/scape/plants.js js/scape/plants/*`
- fish kit: `js/fish/kit.js js/fish/render.js js/fish/models/cardinal.js tools/gallery.html`
- fish models: `js/fish/models/<id>.js`
- behaviour: `js/fish/fish.js js/fish/behaviour.js js/life/life.js js/life/*`
- room + ui: `js/env/room.js js/ui/* css/*`

## Module contract
`export async function create(ctx)` returns `{ update(dt,t)?, frame(dt)?, preRender(renderer,dt)?, setQuality(q,name)? }`. `update` is simulation (paused/time-scaled); `frame` always runs. main.js catches errors per module, so a missing or broken module never blocks yours.
ctx: `renderer scene camera controls canvas params quality qualityName rng(name) time timeScale paused sun daylight post waveUniforms caustics pipeline modules on(name,fn) emit(name,data) sandHeight(x,z) sdf(vec3) colliders mainRT cameraLocked setQuality(name) progress(0..1) governor`.
- Always use `ctx.rng('yourname')`, never Math.random, for layout (repeatable screenshots).
- Quality: scale counts by `ctx.quality.plants/litter/fish`. Load budget per module about 1.5 s on a fast PC; `await nextFrame()` between heavy chunks. Whole scene target: < 220 draw calls in the main pass, < 3.5 M triangles, 60 fps at 1600x900 on "medium" for a mid GPU. Use InstancedMesh and merged geometry.
- `cameraLocked === true` means the screenshot tool owns the camera: never move it then.

## Loading, speed and failure
- `index.html` owns the loading screen (`window.aqBoot`: `bar(0..1)`, `fail(text)`), so it can explain itself when WebGL 2 or the project's own files are missing.
- `main.js` runs `create()` of each module, then rehearses a frame (`js/core/warmup.js`): draw calls are noted instead of drawn and their programs requested, shadow, mirror and post passes included. They link in the background; the bar waits for them, and the first four frames are drawn behind the curtain. A new material needs nothing extra as long as it is in the scene, or drawn from `preRender`, when `create()` returns. `preRender` must survive a call with `dt = 0`.
- Progress: every `await nextFrame()` moves the bar a little; a module that knows better calls `ctx.progress(0..1)`.
- `js/core/governor.js` measures frame spacing, main-thread time and graphics time. A tier picked by the user is never changed, at most a hint appears. Only 'auto' (the default) adapts: late frames move down a ladder of steps built for the window size (pixels, then reflections and shadows, multisampling last), measured room moves back up. `ctx.choice` is what the user picked, `ctx.qualityName` the tier that textures and models are built for, `ctx.quality` what is drawn now: it may change at any time, so read it when you need it. The canvas keeps its size; only `ctx.mainRT` shrinks, so use its height for anything measured in pixels. `?noadapt=1` switches it off, `ctx.governor.to(i)` jumps to a step.
- `resize` is emitted only when the window size changes. `pipeline.setSize` resizes in place; changing the tier links no new programs.
- Painted maps go through `paint()` in `js/core/paint.js`: it returns the texture at once and fills it in the background.
- Windows browsers draw through Direct3D. One output per program (for a target with several attachments it compiles again, blocking, at the first draw) and no shadow lookup in a vertex shader (it kills the browser's graphics process, which then falls back to drawing without the graphics card).
- An invalid pixel (NaN) spreads through mipmaps and reflections. Never `normalize()` a vector that can be zero, and pass a picture of the scene through `max(c, 0.)` before making mipmaps of it (see `capture()` in `js/env/room.js`).
- Painted maps live only on the graphics card. After a lost context the page reloads itself, once in ten minutes (after that it explains the problem and shows a button), and restores hour, clock and view (tint, flow and quality are stored anyway).
- Moving water: `uFlow` = current x, z, turbulence, strength of the filter return; `uDrift` = (clock, distance) accumulated in `simulate()`. Animate with `uDrift.x`, never with `uTime * speed`, which jumps when the speed changes.

## Tools to run after certain changes
- Added or removed a module: `node tools/preload.mjs` (rewrites the preload list in `index.html`).
- Baked the driftwood: `node tools/pack-wood.mjs` (copies `assets/wood.bin` into `js/scape/wood-data.js`, which is what the page loads; the .bin is only the bake output).
- Changed how a fish looks: `node tools/bake-fish.mjs` (paints the skins into `js/fish/skins/`). `--check` lists outdated ones.
- Before publishing: `node tools/bake-fish.mjs --check`, and `node tools/edge.mjs --cold 1`, which is a first visit in Edge on Windows. `--trace 1` lists slow first uses.
- Publishing needs `index.html`, `css`, `js` (with `js/fish/skins/*.webp`) and only the `vendor` files named in the preload list, plus `vendor/three/LICENSE`. All paths are relative. Works in a sandboxed frame with its own origin; in one with an opaque origin the host must send `Access-Control-Allow-Origin`.

## Optics (js/core/optics.js; read it first)
Every material in the water MUST go through `applyUnderwater(material, {key, ...hooks})`; it adds caustics, tinted light falloff, shadows and view-path absorption/scatter. Thin leaves/fins: `translucency`. Deforming meshes: `vertexDeform` + `mesh.customDepthMaterial = makeDepthMaterial(mat, {...})`. Objects in water: `castShadow = receiveShadow = true`. Key light: `ctx.sun`, travelling along `U.uSunDir`. Use MeshStandardMaterial / MeshPhysicalMaterial. Albedos must be physically plausible (sand ~0.45-0.6, wet wood 0.04-0.12, leaves 0.05-0.2 linear). `ctx.daylight` {hour, tannin, sunIntensity, day 0..1, moon 0..1} is the only writer of light uniforms.
Main RT is linear HDR half float, MSAA; use `alphaToCoverage`/`alphaTest` for cut-out leaves; `transparent + depthWrite:false` for fin membranes.

## Shared scene services
- substrate sets `ctx.sandHeight(x,z)`; hardscape sets `ctx.colliders` = array of capsules `{a:Vector3,b:Vector3,ra,rb}` and `ctx.sdf(p)` = distance to nearest solid (sand, wood, stones, glass), smooth enough for a finite-difference gradient, fast (baked 3D grid, trilinear). hardscape also sets `ctx.perches` = array of `{pos, normal}` on wood surfaces for grazing plecos and `ctx.caves`= array of `{pos, dir}`.
- plants push soft obstacles to `ctx.softObstacles` = `{pos, r, h}`.
- water exposes `ctx.water = { drop(x,z,radius,strength), heightAt(x,z) }`.

## Fish interface (kit draws, behaviour drives)
`js/fish/species.js` exports SPECIES. Behaviour owns the state, one object per fish:
`{ sp, id, pos:Vector3, quat:Quaternion, size (length multiplier ~.8-1.15, times `sp.female` for females), phase (body-wave radians, advances with tail beat), amp 0..1.5, bend -1..1 (turn curvature, + = turning to the fish's right, local +z), pect 0..1, pectPhase, flare 0..1 (unpaired fins spread), mouth 0..1, pale 0..1 (night colour loss), seed 0..1, sex 'm'|'f' }`.
Fish local space: nose +x, up +y, the fish's right side +z, left side -z. Model length 1 = standard length (snout to caudal peduncle end), origin at the centre of mass; renderer multiplies by `sp.length * size`.
`render.js`: `export async function createFishRenderer(ctx, sp, count)` -> `{ update(fishArray), object3d, raycastRadius }`. `models/<id>.js`: `export function build(kit, sp)` -> what the kit needs. Until the kit exists, behaviour uses a stretched low-poly ellipsoid; it must import render.js dynamically and fall back.

## Checking your work (required)
A server is running on http://localhost:5179 (if not: `node tools/serve.mjs &`). Real-GPU screenshots:
`node tools/shot.mjs --out <your scratch dir> --q "ui=0&only=substrate,hardscape" --cams "front;low;macro=x,y,z,tx,ty,tz,fov" --warp 5 --fps 1`
then Read the PNG. `tools/sheet.py out.png cols width in...` makes contact sheets. Other people work in parallel: use `only=` to isolate your part plus what it depends on. One browser at a time; the tool ends itself in under a minute. LOOK at your renders critically, compare with how the real thing looks in photos, and iterate at least 5-8 times. Zero console errors or shader warnings.

Code style: modern plain JS, compact but readable, comments only for the non-obvious. No TODOs, no dead code.
