// World units: 1 unit = 10 cm (decimetre). Origin: centre of the tank floor, y up, viewer on +z.
export const TANK = {
  W: 24, H: 9.6, D: 9.2,        // inner size: 2.4 m x 0.96 m x 0.92 m
  waterY: 8.95,                 // resting water level
  glass: 0.19,                  // pane thickness (19 mm)
  get minX() { return -this.W / 2; }, get maxX() { return this.W / 2; },
  get minZ() { return -this.D / 2; }, get maxZ() { return this.D / 2; },
};
export const LITRES = Math.round(TANK.W * TANK.D * TANK.waterY); // dm^3 = litres

// Quality tiers. pixels: upper limit for the pixels of the 3D image on dense displays. lite: coarser wood and sand, small things cast no shadow.
// shadowEvery: redraw the shadow map every n-th frame. mirrors: reflections redrawn per frame (the others keep their last image). A picked tier is kept; only 'auto' moves between tiers and steps (js/core/governor.js).
export const QUALITY = {
  low:    { dpr: 1.0, msaa: 0, shadow: 1024, caustic: 256, volSteps: 0,  volScale: 0.33, bloom: false, reflect: false, fish: 0.55, plants: 0.5, litter: 0.5, ao: false, lite: true, shadowEvery: 3, mirrors: 0, pixels: 2.2e6 },
  medium: { dpr: 1.25, msaa: 2, shadow: 2048, caustic: 512, volSteps: 14, volScale: 0.4, bloom: true, reflect: true, fish: 0.8, plants: 0.75, litter: 0.75, ao: false, lite: false, shadowEvery: 1, mirrors: 1, pixels: 2.2e6 },
  high:   { dpr: 1.75, msaa: 4, shadow: 4096, caustic: 768, volSteps: 24, volScale: 0.5, bloom: true, reflect: true, fish: 1, plants: 1, litter: 1, ao: true, lite: false, shadowEvery: 1, mirrors: 1, pixels: 2.8e6 },
  ultra:  { dpr: 2.0, msaa: 4, shadow: 4096, caustic: 1024, volSteps: 40, volScale: 0.5, bloom: true, reflect: true, fish: 1.35, plants: 1.2, litter: 1.2, ao: true, lite: false, shadowEvery: 1, mirrors: 2, pixels: 1e9 },
};
export const SEED = 20417;
