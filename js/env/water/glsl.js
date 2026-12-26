// Optics shared by the water surface, the panes and the volume pass. Needs OPTICS_GLSL first.
import { U } from '../../core/optics.js';

// radiance scale of the key light (colour * intensity); refreshed by the pipeline every frame
export const LAMP = { uLamp: { value: U.uSunTint.value.clone() }, uRoom: { value: 1 } };

export const WATER_GLSL = /* glsl */`
#ifndef AQ_WATER
#define AQ_WATER
uniform vec3 uLamp; uniform float uRoom;
// light scattered towards the viewer per unit length at p (before shadowing); mu = cos(view ray, light)
float wtPhase(float mu){ return .55 + .6 * pow(max(0., .5 + .5 * mu), 4.); }
// Shafts: sparse bundles entering between wave crests and floating leaves. Few and narrow, so they do not average out over the view path.
float wtBeams(vec2 s, float cell, float depth){
  vec2 q = s / cell, i = floor(q), f = q - i; vec3 h = fract(vec3(i.xyx) * vec3(.1031, .1130, .0973)); h += dot(h, h.yzx + 33.33); h = fract((h.xxy + h.yzz) * h.zyx);
  float w = fract(h.x * 17.3 + h.y * 5.1), r = mix(.055, .15, h.z) * (1. + depth * .03); vec2 d = f - (.27 + .46 * h.xy) - .05 * vec2(sin(uTime * .23 + h.z * 40.), cos(uTime * .19 + w * 40.));
  return exp(-dot(d, d) / (r * r)) * smoothstep(.44, .95, w) * (.62 + .38 * sin(uTime * (.25 + .3 * h.x) + w * 60.));
}
vec3 wtScatter(vec3 p, float lod){
  float depth = max(0., uWaterY - p.y); vec2 s = uwSurfaceXZ(p);
  float c = mix(1., uwCausticMix(textureLod(uCaustic, s * uCausticXf.xy + uCausticXf.zw, lod).rgb, depth), uCausticAmt);
  float k = (wtBeams(s, 2.1, depth) + .45 * wtBeams(s + 31.7, 1.3, depth)) * (.35 + .65 * c) + .05 * max(0., c - 1.1);
  return uLamp * uwDown(p) * (.0006 + 2.3 * k * smoothstep(-.2, .8, depth));
}
// the same, integrated along a mirrored leg that the volume pass cannot see
vec3 wtLeg(vec3 p, vec3 dir, float len, float lod){
  vec3 L = vec3(0.); float ds = len / 7.;
  for (int i = 0; i < 7; i++) { float s = (float(i) + .5) * ds; L += wtScatter(p + dir * s, lod) * exp(-uSigma * s); }
  return L * ds * uScatterK * wtPhase(dot(dir, uSunDir));
}
vec3 wtVeil(vec3 c, float len, float y){ // same view-path model as applyUnderwater
  vec3 tr = exp(-(uSigma + uScatterK) * len); float dl = exp(-dot(uSigma, vec3(.33)) * max(0., uWaterY - y));
  return c * tr + uScatterCol * (.55 + .45 * dl) * (1. - tr);
}
float wtFresnelOut(float ci){ float s2 = 1.777 * (1. - ci * ci); if (s2 >= 1.) return 1.; float ct = sqrt(1. - s2), a = (1.333 * ci - ct) / (1.333 * ci + ct), b = (ci - 1.333 * ct) / (ci + 1.333 * ct); return .5 * (a * a + b * b); }
float wtFresnelIn(float ci){ float ct = sqrt(1. - (1. - ci * ci) / 1.777), a = (ci - 1.333 * ct) / (ci + 1.333 * ct), b = (1.333 * ci - ct) / (1.333 * ci + ct); return .5 * (a * a + b * b); }
// direction inside the water of a view ray that may have come in through a flat pane (glass only shifts it)
vec3 wtInWater(vec3 d, vec3 cam){
  vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-6), lo = min((uTankMin - cam) * inv, (uTankMax - cam) * inv); float t = max(lo.x, max(lo.y, lo.z));
  if (t <= 0.) return d;
  vec3 n = vec3(equal(lo, vec3(t))), tg = (d - n * d) / 1.333; return normalize(tg + n * sign(d) * sqrt(max(0., 1. - dot(tg, tg))));
}
#ifndef AQ_VERTEX
// what is above the tank: the LED bar of room.js (y 10.95, 21.2 x 2.3, same rows of lensed emitters) and its glow in an otherwise dark room
vec3 wtLamps(vec3 p, vec3 dir){
  if (dir.y < .02) return uLamp * .0015;
  vec2 q = p.xz + dir.xz * ((10.95 - p.y) / dir.y), e = max(abs(q) - vec2(10.55, 1.12), 0.); float r = length(e);
  vec2 g = vec2(q.x * 2.6, (q.y + 1.15) * 2.6), w = fwidth(g); float px = clamp((w.x + w.y) * .55, 0., 1.), d = length(fract(g) - .5), spot = mix(exp(-d * d * 30.) * 5.2, .5, smoothstep(.25, .8, px));
  return uLamp * (smoothstep(.12, 0., r) * (.05 + spot) + .06 * exp(-r * 1.5) + .010 * exp(-r * .25) + .002);
}
#endif
// cheap analytic stand-in for the tank interior seen from p towards dir
vec3 wtInterior(vec3 p, vec3 dir){
  vec3 lo = vec3(uTankMin.x, 1.25, uTankMin.z), inv = 1. / (dir + vec3(equal(dir, vec3(0.))) * 1e-6), m = max((lo - p) * inv, (uTankMax - p) * inv);
  float t = max(0., min(m.x, min(m.y, m.z))); vec3 h = p + dir * t;
  float sand = smoothstep(2.6, 1.3, h.y + sin(h.x * 1.7) * .3 + sin(h.x * .63 + 1.) * .4);
  vec3 alb = mix(vec3(.014, .011, .007), vec3(.30, .235, .14), sand);
  vec3 c = alb * uLamp * uwDown(h) * mix(.35, .25 + .75 * mix(1., uwCausticMix(textureLod(uCaustic, uwSurfaceXZ(h) * uCausticXf.xy + uCausticXf.zw, 1.5).rgb, uWaterY - h.y), uCausticAmt), sand) * .3183;
  return wtVeil(c, t, h.y) + wtLeg(p, dir, t, 4.);
}
#endif
`;
