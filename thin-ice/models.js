/* The walker, the hand, the hut and the trees, built from simple shapes. Forward is -z on screen, up is y */
import * as T from './three.js?v=2759d2f2';
import { shader } from './light.js?v=caab6268';

/* shape list -> one geometry: [shape, [size], colour, [x,y,z], [turns], [scale], glow] */
export function build(parts) {
  const P = [], N = [], C = [], G = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), n = new T.Vector3(), c = new T.Color();
  for (const [kind, size, colour, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], glow = 0] of parts) {
    const g = new T[kind + 'Geometry'](...size), p = g.attributes.position, u = g.attributes.normal, ix = g.index;
    q.setFromEuler(e.set(...rot)); m.compose(new T.Vector3(...at), q, new T.Vector3(...sc)); c.set(colour);
    for (let i = 0; i < ix.count; i++) {
      const k = ix.getX(i); v.fromBufferAttribute(p, k).applyMatrix4(m); n.fromBufferAttribute(u, k); n.x /= sc[0]; n.y /= sc[1]; n.z /= sc[2]; n.normalize().applyQuaternion(q);
      P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); G.push(glow);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(C, 3)); g.setAttribute('shine', new T.Float32BufferAttribute(G, 1)); return g;
}
export const LIT = /* glsl */`
vec3 light(vec3 col, vec3 n, vec3 p, vec3 v){
  vec3 a = MOONC * (.16 + .2 * max(0., n.y)) + MOONC * .5 * max(0., dot(n, MOON)) + MOONC * .55 * pow(1. - max(0., dot(n, v)), 3.);
  vec3 l = normalize(uLan - p), f = normalize(uFire - p);
  a += WARM * (lamp(p, uLan, .9) * 1.5 * uLanI * (.25 + .75 * max(0., dot(n, l))) + lamp(p, uFire, 3.2) * 1.9 * (.2 + .8 * max(0., dot(n, f))) + lamp(p, uFire2, 3.2) * 1.5);
  return col * a;
}`;
export const SOLID = shader(/* glsl */`attribute vec3 tint; attribute float shine; varying vec3 vN, vW, vC; varying float vG;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = tint; vG = shine; gl_Position = projectionMatrix * viewMatrix * w; }`, LIT + /* glsl */`
varying vec3 vN, vW, vC; varying float vG;
void main(){ vec3 c = mix(light(vC, normalize(vN), vW, normalize(cameraPosition - vW)), vC * 2.6, vG); gl_FragColor = vec4(finish(haze(c, vW)), 1.); }`);

const RED = '#c8281c', DARK = '#1b2733', FUR = '#cdb38c', BOOT = '#2c1c14', PACK = '#3d5a3a', GOLD = '#ffb44a';
export function walker() {
  const g = new T.Group(), part = (list, x, y, z) => { const m = new T.Mesh(build(list), SOLID); m.position.set(x, y, z); g.add(m); return m; };
  const body = part([
    ['Cylinder', [0.2, 0.3, 0.62, 12], RED, [0, 0.14, 0]], ['Sphere', [0.215, 12, 8], RED, [0, 0.44, 0], [0, 0, 0], [1.08, 0.7, 0.9]], ['Torus', [0.295, 0.045, 6, 14], FUR, [0, -0.17, 0], [1.571, 0, 0]],
    ['Box', [0.34, 0.42, 0.18], PACK, [0, 0.2, 0.28]], ['Box', [0.3, 0.12, 0.2], '#4d7049', [0, 0.42, 0.28]], ['Cylinder', [0.075, 0.075, 0.46, 9], '#8c7a5c', [0, 0.53, 0.28], [0, 0, 1.571]], ['Box', [0.035, 0.4, 0.02], '#8a5a2c', [0.1, 0.2, 0.375]], ['Box', [0.035, 0.4, 0.02], '#8a5a2c', [-0.1, 0.2, 0.375]],
    ['Torus', [0.17, 0.06, 7, 14], '#e8b33a', [0, 0.57, 0], [1.571, 0, 0]], ['Box', [0.09, 0.34, 0.03], '#e8b33a', [-0.16, 0.42, 0.2], [0.35, 0, -0.35]],
  ], 0, 0.72, 0);
  const head = part([
    ['Sphere', [0.215, 14, 10], RED, [0, 0.12, 0.02], [0, 0, 0], [1, 1.05, 1]], ['Torus', [0.165, 0.055, 7, 14], FUR, [0, 0.12, -0.14]], ['Sphere', [0.15, 10, 8], '#e0a585', [0, 0.11, -0.09]], ['Sphere', [0.05, 7, 6], FUR, [0, 0.31, 0.13]],
  ], 0, 1.34, 0);
  const leg = (s) => part([['Cylinder', [0.1, 0.085, 0.38, 8], DARK, [0, -0.17, 0]], ['Cylinder', [0.1, 0.1, 0.17, 8], BOOT, [0, -0.37, 0]], ['Box', [0.17, 0.11, 0.3], BOOT, [0, -0.43, -0.06]]], s * 0.13, 0.5, 0);
  const arm = (s, more = []) => part([['Cylinder', [0.085, 0.075, 0.42, 8], RED, [0, -0.18, 0]], ['Sphere', [0.085, 8, 7], DARK, [0, -0.42, 0]], ...more], s * 0.27, 1.16, 0);
  const lantern = [['Torus', [0.075, 0.012, 5, 12], '#d0a050', [0, -0.5, 0]], ['Cylinder', [0.05, 0.085, 0.06, 8], '#7a5424', [0, -0.59, 0]], ['Cylinder', [0.062, 0.062, 0.14, 8], GOLD, [0, -0.69, 0], [0, 0, 0], [1, 1, 1], 1], ['Cylinder', [0.085, 0.085, 0.05, 8], '#7a5424', [0, -0.78, 0]]];
  return Object.assign(g, { body, head, legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1, lantern)] });
}
/* Long, pale and far too big */
export function hand() {
  const g = new T.Group(), skin = '#9fb8a8', dim = '#7c978a', nail = '#1a211f';
  const palm = new T.Mesh(build([['Cylinder', [0.2, 0.3, 2.6, 9], dim, [0, -1.5, 0]], ['Sphere', [0.5, 12, 9], skin, [0, 0, 0], [0, 0, 0], [1, 1.1, 0.45]], ['Sphere', [0.24, 9, 7], dim, [0, -0.45, 0], [0, 0, 0], [1.1, 1, 0.9]]]), SOLID); g.add(palm);
  g.fingers = [-0.37, -0.13, 0.12, 0.35, 0.5].map((x, i) => {
    const th = i === 4, l = th ? 0.45 : [0.5, 0.62, 0.64, 0.52][i], f = new T.Group(), low = new T.Mesh(build([['Cylinder', [0.075, 0.1, l, 7], skin, [0, l / 2, 0]], ['Sphere', [0.1, 7, 6], dim, [0, l, 0]]]), SOLID), tip = new T.Mesh(build([['Cylinder', [0.045, 0.078, l * 0.95, 7], skin, [0, l * 0.47, 0]], ['Cylinder', [0.004, 0.045, 0.2, 6], nail, [0, l * 0.95 + 0.08, 0]]]), SOLID);
    tip.position.y = l; low.add(tip); f.add(low); f.position.set(x, th ? -0.12 : 0.42 - Math.abs(x) * 0.25, 0); f.rotation.z = th ? -0.95 : -x * 0.55; f.low = low; f.tip = tip; g.add(f); return f;
  });
  return g;
}
export function hut() {
  const wood = '#6b4226', snow = '#c9d8e4', lit = '#ffb04a';
  return new T.Mesh(build([
    ['Box', [1.7, 1.3, 1.5], wood, [0, 0.65, 0]], ['Box', [1.74, 0.05, 1.54], '#4a2c18', [0, 0.42, 0]], ['Box', [1.74, 0.05, 1.54], '#4a2c18', [0, 0.86, 0]],
    ['Box', [1.25, 0.14, 1.9], snow, [-0.5, 1.58, 0], [0, 0, 0.62]], ['Box', [1.25, 0.14, 1.9], snow, [0.5, 1.58, 0], [0, 0, -0.62]], ['Box', [1.1, 0.5, 1.46], wood, [0, 1.4, 0]],
    ['Box', [0.44, 0.44, 0.04], lit, [0.38, 0.78, 0.76], [0, 0, 0], [1, 1, 1], 1], ['Box', [0.04, 0.46, 0.06], '#3a2212', [0.38, 0.78, 0.77]], ['Box', [0.46, 0.04, 0.06], '#3a2212', [0.38, 0.78, 0.77]], ['Box', [0.5, 0.95, 0.05], '#8a2a1c', [-0.38, 0.5, 0.76]],
    ['Cylinder', [0.09, 0.09, 0.7, 8], '#39424a', [0.5, 1.9, -0.3]], ['Cylinder', [0.13, 0.13, 0.07, 8], snow, [0.5, 2.27, -0.3]],
  ]), SOLID);
}
export const logs = () => new T.Mesh(build([0, 1, 2, 3, 4].map((i) => ['Cylinder', [0.055, 0.07, 0.75, 7], '#4a2a16', [Math.cos(i * 1.257) * 0.14, 0.2, Math.sin(i * 1.257) * 0.14], [Math.sin(i * 1.257) * 0.95, 0, -Math.cos(i * 1.257) * 0.95 + 3.1416]]).concat([0, 1, 2, 3, 4, 5, 6].map((i) => ['Sphere', [0.13, 7, 5], '#59656f', [Math.cos(i * 0.9) * 0.5, 0.05, Math.sin(i * 0.9) * 0.5]]))), SOLID);
export const pine = () => build([['Cylinder', [0.1, 0.15, 0.9, 6], '#2a1c14', [0, 0.4, 0]], ...[[1.05, 1.5, 1.2], [0.85, 1.35, 2], [0.62, 1.2, 2.75], [0.38, 1, 3.45]].flatMap(([r, h, y]) => [['Cylinder', [0, r, h, 8], '#16332f', [0, y, 0]], ['Cylinder', [0, r * 0.72, h * 0.72, 8], '#8fa9bb', [0, y + h * 0.17, 0]]])]);
