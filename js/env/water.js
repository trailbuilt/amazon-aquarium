// Water body: interactive surface, mirror reflections in the surface and the end panes, glass, back board, suspended matter.
import * as THREE from 'three';
import { TANK } from '../config.js';
import { U, OPTICS_GLSL, applyUnderwater } from '../core/optics.js';
import { WAVE_GLSL } from './caustics.js';
import { WATER_GLSL, LAMP } from './water/glsl.js';
import { MIRROR_GLSL, Mirror } from './water/mirror.js';
import { smooth } from '../core/util.js';
import { DETAIL, withLite } from '../core/lod.js';
import { createSim } from './water/sim.js';
import { createGlass } from './water/glass.js';
import { createParticles } from './water/particles.js';

const HX = TANK.W / 2, HZ = TANK.D / 2, WY = TANK.waterY, V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (x0, x1, y0, y1, z0, z1) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => V(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0));

export async function create(ctx) {
  const { scene, waveUniforms: wu } = ctx, common = { ...U, ...LAMP, ...wu };
  const sim = createSim(ctx); ctx.caustics.setSim(sim.texture, ...sim.size);

  // ---- surface -------------------------------------------------------------------------------------------------------------
  const top = new Mirror(V(0, -1, 0), V(0, WY, 0), .55), left = new Mirror(V(1, 0, 0), V(-HX, 0, 0), .5), right = new Mirror(V(-1, 0, 0), V(HX, 0, 0), .5), front = new Mirror(V(0, 0, -1), V(0, 0, HZ), .45);
  const surfGeo = new THREE.PlaneGeometry(TANK.W, TANK.D, 220, 88); surfGeo.rotateX(-Math.PI / 2); surfGeo.translate(0, WY, 0);
  const SURF_VS = `uniform float uTime; ${WAVE_GLSL} varying vec3 vP; void main(){ vec3 p = position; p.y += aqWave(p.xz, uTime).x; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
  // slopes of ripples too fine for the height field; they come in patches and fade out where they would alias
  const FINE = `vec2 wtFine(vec2 p, float dist){ vec2 s = vec2(0.); for (int i = 0; i < 6; i++) { float f = float(i), k = 11. + f * 5.3, a = f * 2.399 + .6; vec2 kd = vec2(cos(a), sin(a)); s += kd * cos(dot(kd, p) * k + sin(dot(p, vec2(-kd.y, kd.x)) * k * .31 + f) * 1.6 - uTime * (6. + f * 2.1)) * exp(-k * dist * .0022); }
    float patchy = smoothstep(-.5, 1.1, sin(p.x * .83 + uTime * .13) * sin(p.y * 1.27 - p.x * .4 + uTime * .1) + .4 * sin(p.x * 2.3 - p.y * 1.9 + uTime * .21)); return s * patchy; }`;
  const HEAD = `${OPTICS_GLSL} ${WATER_GLSL} varying vec3 vP;`;
  const below = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...common, ...top.uniforms }, vertexShader: SURF_VS,
    fragmentShader: `${HEAD} ${WAVE_GLSL} ${FINE} ${MIRROR_GLSL}
      void main(){
        vec3 d = normalize(vP - cameraPosition), g = aqWave(vP.xz, uTime); vec2 s = g.yz;
        // near grazing only the facets turned towards the eye are visible
        vec2 dh = normalize(d.xz + 1e-5); float along = dot(s, dh), lim = max(.02, d.y / max(length(d.xz), 1e-3) * .9); s -= dh * (along - min(along, lim)) ;
        vec3 n = normalize(vec3(s.x, -1., s.y)), dw = wtInWater(d, cameraPosition), R = reflect(d, n), F0 = reflect(d, vec3(0., -1., 0.)); R.y = min(R.y, -.012); R = normalize(R);
        float ci = clamp(-dot(dw, n), 0., 1.), F = wtFresnelOut(ci), w, len;
        vec3 m = wtMirror(vP, R, F0, w, len), fb = vec3(0.); if (w < 1.) fb = wtInterior(vP, R);
        vec3 c = mix(fb, m + wtLeg(vP, R, min(len, 14.), 3.), w);
        if (F < 1.) c = mix(wtLamps(vP, refract(dw, n, 1.333)) * .4, c, F);
        // capillary ripples too fine for the mirror: facets leaning far enough towards the eye open a view of the lamp for a moment
        float gr = pow(1. - min(1., abs(d.y) * 1.6), 3.), ds = distance(vP, cameraPosition), far = smoothstep(9., 26., ds), lean = -dot(g.yz + .10 * wtFine(vP.xz, ds * .5), dh), gl = smoothstep(.04, mix(.21, .16, far), lean) * (.70 + .30 * sin(vP.x * 9. + g.y * 45. + vP.z * 4.));
        c += uLamp * vec3(.90, .95, .94) * gr * (.0016 + .016 * gl + mix(.16, .75, far) * gl * gl * gl * gl);
        gl_FragColor = vec4(wtVeil(c, uwPath(cameraPosition, vP), vP.y), 1.); }` }));
  const above = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: common, vertexShader: SURF_VS,
    fragmentShader: `${HEAD} ${WAVE_GLSL} ${FINE}
      void main(){ vec3 d = normalize(vP - cameraPosition), g = aqWave(vP.xz, uTime); g.yz += .034 * wtFine(vP.xz, distance(vP, cameraPosition)); vec3 n = normalize(vec3(-g.y, 1., -g.z)); float ci = max(.02, -dot(d, n)), F = wtFresnelIn(ci); vec3 R = reflect(d, n); R.y = abs(R.y);
        gl_FragColor = vec4(wtLamps(vP, R) * F, F); }` }));
  above.renderOrder = 20;

  // ---- end panes: total internal reflection of the tank interior --------------------------------------------------------------
  // The front pane does the same once the camera is behind it, with a clear window where the view is steep enough to leave the glass.
  const paneMesh = (mir, clear = false) => {
    const n = mir.n, g = new THREE.PlaneGeometry(n.x ? TANK.D : TANK.W, WY + .02); g.rotateY(n.x ? n.x * Math.PI / 2 : Math.PI); g.translate(mir.point.x, (WY + .02) / 2, mir.point.z);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { CLEAR: clear ? 1 : 0 }, transparent: clear, depthWrite: !clear, premultipliedAlpha: true, uniforms: { ...common, ...mir.uniforms, uN: { value: n } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `${HEAD} ${MIRROR_GLSL} uniform vec3 uN;
        void main(){ vec3 d = normalize(vP - cameraPosition), R = reflect(d, uN), dw = wtInWater(d, cameraPosition); float F = wtFresnelOut(abs(dot(dw, uN))), w, len;
          vec3 m = wtMirror(vP, R, R, w, len), fb = vec3(0.); if (w < 1.) fb = wtInterior(vP, R);
          vec3 c = mix(fb, m + wtLeg(vP, R, min(len, 26.), 3.), w) * vec3(.88, .945, .905); float pth = uwPath(cameraPosition, vP);
          #if CLEAR
            gl_FragColor = vec4(wtVeil(c, pth, vP.y) * F, F);
          #else
            gl_FragColor = vec4(wtVeil(c * F + (1. - F) * uLamp * vec3(.0011, .0010, .0009), pth, vP.y), 1.);
          #endif
        }` })); m.matrixAutoUpdate = false; m.frustumCulled = false; if (clear) m.renderOrder = 18; return m;
  };
  const paneL = paneMesh(left), paneR = paneMesh(right), paneF = paneMesh(front, true);

  // ---- matt board behind the rear pane ----------------------------------------------------------------------------------------
  const bg = new THREE.BoxGeometry(TANK.W + .38, TANK.H + .1, .06); bg.translate(0, TANK.H / 2, -HZ - .03);
  const board = new THREE.Mesh(bg, applyUnderwater(new THREE.MeshStandardMaterial({ color: new THREE.Color(.0046, .0037, .0028), roughness: .96 }), { key: 'water-board', fragColor: 'diffuseColor.rgb *= mix(.35, 1.5, smoothstep(1., 9., vUwPos.y));', fragLight: 'reflectedLight.directSpecular *= .2; reflectedLight.indirectSpecular *= .2;' }));
  board.receiveShadow = true;

  const glass = createGlass(ctx, common), dust = createParticles(ctx, common);
  below.frustumCulled = above.frustumCulled = false;
  scene.add(below, above, paneL, paneR, paneF, board, glass.group, dust.points);

  const hideInMirror = [above, paneF, dust.points, glass.group], frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), size = new THREE.Vector2(), bb = new THREE.Box3();
  const cornersTop = box(-HX, HX, 0, WY, -HZ, HZ), cornersL = box(-HX, -HX, 0, WY, -HZ, HZ), cornersR = box(HX, HX, 0, WY, -HZ, HZ), cornersF = box(-HX, HX, 0, WY, HZ, HZ), seen = c => frustum.intersectsBox(bb.setFromPoints(c));
  const all = [top, left, right, front]; let odd = 0;
  function mirrors(renderer) {
    const cam = ctx.camera, q = ctx.quality; cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const isBelow = cam.position.y < WY; below.visible = isBelow; above.visible = !isBelow; ctx.post.above.value = isBelow ? 0 : 1;
    paneF.visible = front.distance(cam) > .02;
    if (!q.reflect || !ctx.sun.shadow.map) { for (const m of all) { m.ready = false; m.bind(false); } return; }
    for (let i = 0; i < 8; i++) if (!(i & 2)) cornersTop[i].y = WY - 2.6 - 6.3 * smooth(16, 5, cam.position.z - HZ); // steep views reflect the whole depth, grazing ones only the top
    const list = []; if (top.distance(cam) > .03 && seen(cornersTop)) list.push([top, cornersTop, 2]);
    const sides = [[left, cornersL, 1], [right, cornersR, 1], [front, cornersF, 1]].filter(([m, c]) => m.distance(cam) > .4 && seen(c));
    if (sides.length) list.push(sides[(odd >> 1) % sides.length]); if (!list.length) return;
    // each mirror keeps its own matrices, so an image a frame or two old still lands in the right place: most tiers draw one per frame
    if (list.length > 1 && q.mirrors < 2) list.splice(odd & 1, 1); odd += q.mirrors < 2 ? 1 : 2;
    const close = isBelow && WY - cam.position.y < 6 && cam.position.z < HZ + 4.5; // only here can small things be made out in the surface
    const auto = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget(), vis = hideInMirror.map(o => o.visible), bv = below.visible; size.set(ctx.mainRT.width, ctx.mainRT.height);
    renderer.shadowMap.autoUpdate = false; hideInMirror.forEach(o => { o.visible = false; }); for (const m of all) m.bind(false);
    for (const [m, c] of list) { const rich = m === top && close, draw = () => m.render(renderer, scene, cam, c, size.x, size.y, Math.min(2, q.msaa)); below.visible = m !== top; if (rich) { m.cam.layers.enable(DETAIL); draw(); } else { m.cam.layers.disable(DETAIL); withLite(draw); } }
    hideInMirror.forEach((o, i) => { o.visible = vis[i]; }); below.visible = bv; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(target); for (const m of all) m.bind(true);
  }

  ctx.water = {
    drop: (x, z, radius, strength) => sim.drop(x, z, radius, strength),
    heightAt: (x, z) => ctx.caustics.heightAt(x, z),
  };
  return {
    update(dt) { sim.advance(dt); },
    preRender(renderer) { sim.render(renderer); ctx.caustics.setSim(sim.texture, ...sim.size); dust.sync(); mirrors(renderer); },
    setQuality() { for (const m of all) { m.dispose(); m.ready = false; } },
    mirrors: { top, left, right, front }, sim,
  };
}
