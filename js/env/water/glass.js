// Panes seen edge-on, silicone joints, meniscus and the faint reflection on the outside of the glass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TANK } from '../../config.js';
import { OPTICS_GLSL } from '../../core/optics.js';
import { WAVE_GLSL } from '../caustics.js';
import { WATER_GLSL } from './glsl.js';

const X = TANK.W / 2, Z = TANK.D / 2, H = TANK.H, G = TANK.glass, WY = TANK.waterY;
export function createGlass(ctx, common) {
  const group = new THREE.Group();
  // edges: green glass (kind 1) and dark silicone (kind 0)
  const parts = [], add = (kind, x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); parts.push(g); };
  const t = .012, E = X + G;
  add(1, -E, E, H - t, H, Z, Z + G); add(1, -E, E, H - t, H, -Z - G, -Z); // polished top rims
  for (const s of [-1, 1]) { const a = Math.min(s * X, s * E), b = Math.max(s * X, s * E);
    add(1, a, b, H - t, H, -Z, Z);
    add(1, s * E - t * .5, s * E + t * .5, 0, H, Z + .012, Z + G); add(1, s * E - t * .5, s * E + t * .5, 0, H, -Z - G, -Z - .012); // ends of the long panes
    add(0, a, b, 0, H - .02, Z - .008, Z + .008); add(0, a, b, 0, H - .02, -Z - .008, -Z + .008); // bonded joints
    for (const z of [-1, 1]) { const c = new THREE.CylinderGeometry(.062, .062, H - .06, 10, 1, true); c.translate(s * X, H / 2 - .02, z * Z); c.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count), 1)); parts.push(c); } }
  add(1, -E, E, -G, 0, -Z - G, Z + G); add(0, -E, E, -.012, .012, Z - .01, Z + G + .002);
  const edges = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({ uniforms: common,
    vertexShader: 'attribute float kind; varying float vK; varying vec3 vP, vN; void main(){ vK = kind; vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `${OPTICS_GLSL} ${WATER_GLSL} varying float vK; varying vec3 vP, vN;
      void main(){ vec3 n = normalize(vN), d = normalize(vP - cameraPosition), R = reflect(d, n); float f = .04 + .96 * pow(1. - abs(dot(d, n)), 5.);
        float pipe = .35 + .65 * exp((vP.y - ${H.toFixed(2)}) * .32); // the pane guides lamp light down to its edges
        // long path through the pane: grey-green, brighter towards its polished arrises; silicone: near black with a dull sheen
        vec3 an = abs(n), q = vec3(${E.toFixed(3)}, ${H.toFixed(3)}, ${(Z + G).toFixed(3)}) - abs(vP); float ar = an.z > .5 ? min(q.x, q.y) : an.x > .5 ? min(q.z, q.y) : min(q.x, q.z), line = exp(-max(ar, 0.) * 42.);
        vec3 g = mix(vec3(.014, .0225, .0195), vec3(.050, .070, .063), line) * uLamp * pipe * (.55 + .45 * smoothstep(-.4, 1., n.y)), s = vec3(.0022, .0028, .0024) * uLamp * (.4 + pipe) * (.6 + .8 * smoothstep(.12, .0, abs(q.x - .04)));
        g *= 1. - .9 * step(vP.y, .001) * step(.5, n.y); vec3 c = mix(s, g, vK) + f * (R.y > .05 ? min(wtLamps(vP, R), vec3(2.)) * .25 : vec3(0.)); float pth = uwPath(cameraPosition, vP);
        gl_FragColor = vec4(pth > .01 ? wtVeil(c, pth, vP.y) : c, 1.); }` }));
  // meniscus: a 3-4 mm concave fillet that climbs every pane; it bends lamp light into a bright line over a dark one
  const prof = [[.0, .046], [.006, .026], [.016, .013], [.032, .004], [.05, -.004], [.056, -.022]], pos = [], uv = [], idx = [];
  const run = (ax, az, bx, bz, nx, nz, n) => { const o = pos.length / 3; for (let i = 0; i <= n; i++) prof.forEach(([d, y], k) => { const u = i / n; pos.push(ax + (bx - ax) * u + nx * (d + .004), y, az + (bz - az) * u + nz * (d + .004)); uv.push(u * Math.hypot(bx - ax, bz - az), k / (prof.length - 1)); });
    for (let i = 0; i < n; i++) for (let k = 0; k < prof.length - 1; k++) { const a = o + i * prof.length + k, b = a + prof.length; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  run(-X, Z, X, Z, 0, -1, 260); run(-X, -Z, X, -Z, 0, 1, 260); run(-X, -Z, -X, Z, 1, 0, 100); run(X, -Z, X, Z, -1, 0, 100);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); mg.setIndex(idx);
  const meniscus = new THREE.Mesh(mg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: common,
    vertexShader: `uniform float uTime; ${WAVE_GLSL} varying vec3 vP; varying vec2 vUv; varying vec3 vG; void main(){ vec3 p = position; vG = aqWave(p.xz, uTime); p.y += ${WY.toFixed(3)} + vG.x; vP = p; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${OPTICS_GLSL} ${WATER_GLSL} varying vec3 vP; varying vec2 vUv; varying vec3 vG;
      void main(){ float s = vUv.y, x = mod(vP.x + 2.2, 4.4) - 2.2, near = .35 + .65 * exp(-x * x * .5), u = vP.x + vP.z;
        near *= .22 + 1.5 * pow(.5 + .5 * sin(u * 5.3 + 2.1 * sin(u * 1.7 + uTime * .4) + uTime * .9), 3.) * smoothstep(-.6, .7, sin(u * .9 - uTime * .23) + .4 * sin(u * 2.7 + uTime * .31)); // the lamp glides along it in short pieces
        float bright = exp(-(s - .40) * (s - .40) / (.085 * .085)) * near * (.25 + .75 * smoothstep(-.10, .14, vG.y * .7 + vG.z)) + .10 * smoothstep(.1, .3, s) * smoothstep(.6, .4, s), dark = smoothstep(.48, .72, s) * (1. - smoothstep(.88, 1., s)) * .6;
        gl_FragColor = vec4(uLamp * vec3(.92, .97, .95) * bright * .15, max(bright * .4, dark)); }` }));
  meniscus.renderOrder = 21;
  // outside faces: a dim room, so only a trace of reflection
  const quads = [[0, H / 2, Z + G, 0, 2 * E, H], [-E, H / 2, 0, -Math.PI / 2, 2 * (Z + G), H], [E, H / 2, 0, Math.PI / 2, 2 * (Z + G), H]].map(([x, y, z, r, w, h]) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(r); g.translate(x, y, z); return g; });
  const outer = new THREE.Mesh(mergeGeometries(quads), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: common,
    vertexShader: 'varying vec3 vP, vN; void main(){ vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `${OPTICS_GLSL} ${WATER_GLSL} varying vec3 vP, vN;
      void main(){ vec3 d = normalize(vP - cameraPosition), R = reflect(d, vN); float ci = abs(dot(d, vN)), f = .042 + .9 * pow(1. - ci, 5.); vec2 q = R.xy / max(abs(R.z) + abs(R.x) * .3, .2);
        vec3 room = vec3(.010, .0095, .0085) + vec3(.05, .055, .062) * smoothstep(.55, .0, abs(q.x + .85)) * smoothstep(.75, .1, abs(q.y - .15));
        gl_FragColor = vec4(room * f * uRoom + uLamp * vec3(.00012, .00016, .00014), f * .5); }` }));
  outer.renderOrder = 22;
  for (const m of [edges, meniscus, outer]) { m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); }
  return { group };
}
