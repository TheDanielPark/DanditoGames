/* Everything solid: the lighthouse, the ships and the rocks, built from simple shapes with painted colors */
import * as T from './three.js?v=2759d2f2';
import { LAMP, shader } from './light.js?v=31a408cc';

const PROP_V = /* glsl */`
attribute vec3 paint; attribute float glow; varying vec3 vP, vW; varying float vG;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = paint; vG = glow; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PROP_F = /* glsl */`
varying vec3 vP, vW; varying float vG;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.) n = -n;
  vec3 l = vec3(0., ${LAMP.toFixed(2)}, 0.) - vW; float b = beam(vW.xz) * step(2., length(vW.xz));
  vec3 c = vP * (sky() * 1.35 + vec3(.012, .016, .018)) * (.75 + .9 * max(0., dot(n, normalize(vec3(-.5, .7, -.35)))));
  c += vP * WARM * b * (.35 + 1.5 * max(0., dot(n, normalize(l))));
  c += vP * vG * vec3(1., .82, .5) * (1. - uDawn * .7);
  c = mix(c, vec3(.045, .06, .065) + WARM * b * .1, uFog * .3);
  gl_FragColor = vec4(finish(c), 1.);
}`;
export const PROP = shader(PROP_V, PROP_F, { side: T.DoubleSide });
export const GHOST = shader(PROP_V, /* glsl */`
varying vec3 vP, vW; varying float vG;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float rim = 1. - abs(dot(n, normalize(cameraPosition - vW)));
  float b = beam(vW.xz), k = texture2D(uNoise, vW.xy * .23 + vec2(uT * .04, vW.z * .2)).a;
  gl_FragColor = vec4(finish(vP * vec3(.3, .62, .5) * (.3 + rim * .5 + b * .9)), (.35 + .5 * k + .25 * b) * uFade);
}`.replace('void main', 'uniform float uFade; void main'), { side: T.DoubleSide, transparent: true, depthWrite: false }, { uFade: { value: 1 } });

class Kit {
  constructor() { this.p = []; this.c = []; this.g = []; }
  add(geo, color, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], glow = 0 } = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...size)), v = new T.Vector3();
    const pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count, c = color.map((x) => (x / 255) ** 2.2);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(...c); this.g.push(glow); }
    return this;
  }
  box(w, h, d, color, x, y, z, more) { return this.add(new T.BoxGeometry(w, h, d), color, { at: [x, y, z], ...more }); }
  tube(top, bottom, h, color, x, y, z, more) { return this.add(new T.CylinderGeometry(top, bottom, h, more?.sides || 12), color, { at: [x, y, z], ...more }); }
  /* A boat's hull, bow toward -z */
  hull(len, wide, tall, color, deck, stripe, blunt = 0.5) {
    const rows = 14, pt = (t, side, up) => { const nose = Math.pow(Math.max(0, 1 - Math.pow(1 - t, 2.6)), 0.8), tail = 1 - (1 - blunt) * Math.pow(t, 6), w = (wide / 2) * nose * tail * (0.62 + 0.38 * up); return [side * w, up * tall * (1 + 0.45 * Math.pow(1 - t, 3)), (t - 0.5) * len + (up - 1) * 0.12 * (1 - t) * -1]; };
    const strip = (a, b, col, f, g) => { const q = []; for (let i = 0; i < rows; i++) { const A = f(i / rows), B = f((i + 1) / rows), C = g((i + 1) / rows), D = g(i / rows); q.push(...A, ...B, ...C, ...A, ...C, ...D); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(q, 3)); this.add(geo, col); };
    for (const s of [-1, 1]) { strip(0, 0, color, (t) => pt(t, s, -0.4), (t) => pt(t, s, 0.72)); strip(0, 0, stripe, (t) => pt(t, s, 0.72), (t) => pt(t, s, 1)); }
    strip(0, 0, deck, (t) => { const p = pt(t, -1, 1); p[1] -= 0.02; return p; }, (t) => { const p = pt(t, 1, 1); p[1] -= 0.02; return p; });
    const [x, y, z] = pt(1, 1, 1), [x0] = pt(1, 1, -0.4);
    const back = new T.BufferGeometry(); back.setAttribute('position', new T.Float32BufferAttribute([-x, y, z, x, y, z, x0, -0.4 * tall, z, -x, y, z, x0, -0.4 * tall, z, -x0, -0.4 * tall, z], 3)); this.add(back, color);
    return this;
  }
  sheet(a, b, c, color, belly = 0.1, glow = 0) { // a sail: a triangle that the wind fills
    const n = 5, q = [], at = (i, j) => { const u = i / n, v = j / n, w = 1 - u - v, k = belly * 27 * u * v * w; return [0, 1, 2].map((d) => a[d] * w + b[d] * u + c[d] * v + (d === 0 ? k : 0)); };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { q.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1)); if (i + j < n - 1) q.push(...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j + 1)); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(q, 3));
    return this.add(geo, color, { glow });
  }
  done() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('paint', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new T.Float32BufferAttribute(this.g, 1));
    return g;
  }
}
const WHITE = [232, 228, 214], CREAM = [214, 196, 158], RED = [178, 44, 34], WOOD = [128, 88, 54], DARK = [38, 42, 48], LIT = [255, 205, 120], STEEL = [120, 128, 132];

function boat() {
  const k = new Kit().hull(1.25, 0.5, 0.24, [30, 92, 98], WOOD, WHITE, 0.72);
  k.box(0.3, 0.28, 0.34, WHITE, 0, 0.36, -0.08).box(0.36, 0.04, 0.42, RED, 0, 0.52, -0.08);
  k.box(0.305, 0.09, 0.2, LIT, 0, 0.4, -0.1, { glow: 2.2 }).box(0.2, 0.09, 0.345, LIT, 0, 0.4, -0.08, { glow: 2.2 });
  k.tube(0.014, 0.018, 0.75, WOOD, 0, 0.62, 0.18).tube(0.01, 0.012, 0.6, WOOD, 0, 0.7, 0.4, { turn: [1.05, 0, 0] });
  k.box(0.26, 0.09, 0.2, [186, 120, 52], 0, 0.27, 0.42).tube(0.05, 0.05, 0.05, [220, 120, 40], 0.2, 0.3, 0.2);
  return k.done();
}
function sail() {
  const k = new Kit().hull(1.4, 0.4, 0.2, WHITE, WOOD, RED, 0.45);
  k.tube(0.014, 0.02, 1.5, WOOD, 0, 0.9, -0.08).tube(0.012, 0.012, 0.72, WOOD, 0.02, 0.36, 0.28, { turn: [Math.PI / 2, 0, 0] });
  k.sheet([0, 0.42, -0.05], [0, 0.4, 0.62], [0, 1.6, -0.06], [240, 226, 190], 0.16, 0.05).sheet([0, 0.32, -0.66], [0, 0.42, -0.13], [0, 1.45, -0.1], [206, 84, 58], 0.14, 0.05);
  k.box(0.17, 0.08, 0.3, CREAM, 0, 0.25, 0.2).box(0.175, 0.04, 0.2, LIT, 0, 0.26, 0.2, { glow: 2 });
  return k.done();
}
const windows = (k, w, len, y, z, n) => { for (let i = 0; i < n; i++) k.box(w + 0.008, 0.055, (len / n) * 0.5, LIT, 0, y, z - len / 2 + (len * (i + 0.5)) / n, { glow: 2.4 }); };
function ferry() {
  const k = new Kit().hull(1.85, 0.66, 0.3, [36, 66, 110], STEEL, WHITE, 0.85);
  k.box(0.52, 0.2, 1.2, WHITE, 0, 0.4, 0.08).box(0.42, 0.17, 0.82, WHITE, 0, 0.58, 0.02).box(0.46, 0.13, 0.2, WHITE, 0, 0.72, -0.3);
  windows(k, 0.52, 1.1, 0.41, 0.08, 9); windows(k, 0.42, 0.74, 0.59, 0.02, 6); k.box(0.38, 0.06, 0.21, LIT, 0, 0.73, -0.3, { glow: 2 });
  k.tube(0.09, 0.11, 0.3, RED, 0, 0.8, 0.2).tube(0.095, 0.095, 0.06, DARK, 0, 0.95, 0.2);
  for (const s of [-1, 1]) for (const z of [-0.1, 0.35]) k.box(0.06, 0.05, 0.2, [226, 126, 42], s * 0.27, 0.54, z);
  return k.done();
}
function liner() {
  const k = new Kit().hull(3, 0.72, 0.42, [24, 25, 30], WOOD, RED, 0.6);
  k.box(0.56, 0.17, 2, WHITE, 0, 0.5, 0.06).box(0.48, 0.16, 1.65, WHITE, 0, 0.66, 0.05).box(0.38, 0.14, 1.3, WHITE, 0, 0.8, 0.02).box(0.5, 0.13, 0.16, WHITE, 0, 0.9, -0.55);
  windows(k, 0.56, 1.9, 0.51, 0.06, 17); windows(k, 0.48, 1.55, 0.67, 0.05, 14); windows(k, 0.38, 1.2, 0.81, 0.02, 10); k.box(0.42, 0.06, 0.17, LIT, 0, 0.91, -0.55, { glow: 2 });
  for (const z of [-0.28, 0.08, 0.44]) k.tube(0.1, 0.11, 0.42, [204, 88, 34], 0, 1.05, z, { turn: [0.12, 0, 0] }).tube(0.104, 0.104, 0.09, DARK, 0, 1.24, z + 0.023, { turn: [0.12, 0, 0] });
  k.tube(0.012, 0.018, 0.8, WOOD, 0, 0.85, -1.05).tube(0.012, 0.018, 0.8, WOOD, 0, 0.8, 1.15);
  return k.done();
}
function ghost() {
  const G = [190, 230, 214], k = new Kit().hull(1.7, 0.5, 0.32, G, G, G, 0.8);
  for (const [z, h] of [[-0.4, 1.35], [0.12, 1.6], [0.6, 1.1]]) {
    k.tube(0.014, 0.022, h, G, 0, h / 2 + 0.2, z);
    k.sheet([-0.38, h * 0.52, z], [0.36, h * 0.46, z + 0.05], [-0.3, h * 1.02, z], G, 0).sheet([0.34, h * 1.03, z], [-0.28, h * 1, z], [0.3, h * 0.6, z + 0.05], G, 0).sheet([-0.32, h * 0.44, z], [-0.05, h * 0.42, z], [-0.26, h * 0.2, z + 0.1], G, 0);
  }
  return k.done();
}
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function crag(seed, tall) { // a jagged rock about 1 wide
  const r = rnd(seed), k = new Kit();
  for (const [x, z, w, h] of [[0, 0, 0.72, tall], [0.45, 0.2, 0.42, tall * 0.62], [-0.42, 0.28, 0.4, tall * 0.5], [0.05, -0.5, 0.42, tall * 0.42], [-0.3, -0.35, 0.36, tall * 0.7]]) {
    const g = new T.CylinderGeometry(w * 0.16, w, h + 0.4, 7, 4), p = g.attributes.position, lean = [r() * 0.3 - 0.15, r() * 0.3 - 0.15], jit = {};
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), j = (jit[key] ||= [r() - 0.5, r() - 0.5, r() - 0.5]), y = p.getY(i) / h + 0.5;
      p.setXYZ(i, p.getX(i) + j[0] * w * 0.5 + lean[0] * y, p.getY(i) + j[1] * h * 0.2, p.getZ(i) + j[2] * w * 0.5 + lean[1] * y);
    }
    const s = 74 + r() * 26; k.add(g, [s, s * 0.98, s * 0.95], { at: [x, h / 2 - 0.35, z], turn: [0, r() * 6, 0] });
  }
  return k.done();
}
function lighthouse() {
  const k = new Kit(), r = rnd(91);
  // the island: two shelves of stone, a green top, a path and a jetty
  for (const [w, h, y, col] of [[1.72, 0.55, 0.05, [82, 80, 78]], [1.4, 0.5, 0.36, [98, 94, 88]], [1.16, 0.16, 0.62, [66, 86, 52]]]) {
    const g = new T.CylinderGeometry(w * 0.88, w, h, 17, 2), p = g.attributes.position, jit = {};
    for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), j = (jit[key] ||= [1 + (r() - 0.5) * 0.2, (r() - 0.5) * 0.1]); p.setXYZ(i, p.getX(i) * j[0], p.getY(i) + j[1], p.getZ(i) * j[0]); }
    k.add(g, col, { at: [0, y, 0] });
  }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + r() * 0.3, d = 1.5 + r() * 0.32, s = 0.14 + r() * 0.2; k.add(new T.BoxGeometry(s, s, s * 1.3), [92, 90, 86], { at: [Math.sin(a) * d, 0.05 + r() * 0.12, Math.cos(a) * d], turn: [r() * 3, r() * 3, r()] }); }
  for (let i = 0; i < 7; i++) k.box(0.36, 0.04, 0.1, WOOD, 1.42 + i * 0.03, 0.22, 0.75 + i * 0.12, { turn: [0, 0.5, 0] });
  for (const [x, z] of [[1.4, 1.52], [1.75, 1.36]]) k.tube(0.025, 0.025, 0.55, WOOD, x, 0.22, z).box(0.07, 0.07, 0.07, LIT, x, 0.53, z, { glow: 4 });
  // the keeper's house
  k.box(0.5, 0.32, 0.4, WHITE, 0.62, 0.84, 0.42).box(0.505, 0.1, 0.1, LIT, 0.62, 0.86, 0.44, { glow: 2.4 }).box(0.1, 0.1, 0.405, LIT, 0.5, 0.86, 0.42, { glow: 2.4 }).box(0.1, 0.2, 0.41, WOOD, 0.72, 0.8, 0.42);
  for (const s of [-1, 1]) k.box(0.58, 0.04, 0.31, RED, 0.62, 1.09, 0.42 + s * 0.115, { turn: [s * 0.65, 0, 0] });
  k.box(0.09, 0.24, 0.09, STEEL, 0.78, 1.2, 0.36);
  // the tower: five painted bands, a gallery, the lamp room and its roof
  const x = -0.16, z = -0.08, y0 = 0.66, tall = 2.2, w = (t) => 0.46 - 0.17 * t;
  for (let i = 0; i < 5; i++) k.tube(w((i + 1) / 5), w(i / 5), tall / 5, i % 2 ? RED : WHITE, x, y0 + (tall * (i + 0.5)) / 5, z, { sides: 20 });
  for (const [a, h] of [[0.5, 0.5], [0.9, 1.2], [0.2, 1.75]]) k.box(0.1, 0.14, 0.05, LIT, x + Math.sin(a) * (w(h / tall) - 0.005), y0 + h, z + Math.cos(a) * (w(h / tall) - 0.005), { turn: [0, a, 0], glow: 2.2 });
  k.box(0.17, 0.3, 0.06, WOOD, x + 0.12, y0 + 0.15, z + 0.43, { turn: [0, 0.28, 0] });
  k.tube(0.46, 0.34, 0.1, DARK, x, y0 + tall + 0.03, z, { sides: 20 });
  k.add(new T.TorusGeometry(0.44, 0.012, 5, 28), DARK, { at: [x, y0 + tall + 0.24, z], turn: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 14; i++) k.tube(0.008, 0.008, 0.18, DARK, x + Math.sin(i * 0.449) * 0.44, y0 + tall + 0.16, z + Math.cos(i * 0.449) * 0.44, { sides: 4 });
  for (let i = 0; i < 8; i++) k.tube(0.014, 0.014, 0.42, DARK, x + Math.sin(i * 0.785) * 0.25, y0 + tall + 0.29, z + Math.cos(i * 0.785) * 0.25, { sides: 4 });
  k.tube(0.03, 0.34, 0.24, RED, x, y0 + tall + 0.61, z, { sides: 16 }).tube(0.012, 0.012, 0.24, DARK, x, y0 + tall + 0.8, z, { sides: 4 }).add(new T.SphereGeometry(0.045, 8, 6), RED, { at: [x, y0 + tall + 0.76, z] });
  return k.done();
}
export const LANTERN = [-0.16, LAMP - 0.2, -0.08];
export const MODELS = { boat: boat(), sail: sail(), ferry: ferry(), liner: liner(), ghost: ghost(), rocks: [crag(11, 1.15), crag(47, 0.95), crag(301, 1.4)], lighthouse: lighthouse() };
