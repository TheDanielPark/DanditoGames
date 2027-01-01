/* What every surface shares: moonlight, the lantern, the fire on the island, the night haze and one noise texture */
import * as T from './three.js?v=2759d2f2';

function grid(cells, seed) {
  const v = new Float32Array(cells * cells); let q = seed; for (let i = 0; i < v.length; i++) v[i] = (q = (q * 16807) % 2147483647) / 2147483647;
  return (x, y) => {
    x *= cells; y *= cells; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const at = (a, b) => v[(b % cells) * cells + (a % cells)];
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
}
function texture(d, n, repeat) {
  const t = new T.DataTexture(d, n, n, T.RGBAFormat);
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/* Old cracks that froze over again: long, nearly straight, and they tile */
function healed(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  let q = 909; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 17; i++) { let x = R() * n, y = R() * n, d = R() * 6.283; const pts = [[x, y]]; for (let k = 4 + R() * 9; k > 0; k--) { const l = 8 + R() * 22; d += (R() - 0.5) * 0.7; pts.push([(x += Math.cos(d) * l), (y += Math.sin(d) * l)]); }
    g.lineWidth = 0.7 + R() * 1.1; g.strokeStyle = `rgba(255,255,255,${0.35 + R() * 0.65})`; for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) { g.beginPath(); pts.forEach(([u, v], k) => g[k ? 'lineTo' : 'moveTo'](u + a, v + b)); g.stroke(); } }
  return g.getImageData(0, 0, n, n).data;
}
function noise() { // soft clouds (r), finer clouds (g), old healed cracks (b), bubbles and sparkle (a)
  const n = 256, d = new Uint8Array(n * n * 4), sum = (l) => { const g = l.map(([c, a], i) => [grid(c, 77 + i * 991 + c), a]); return (x, y) => g.reduce((t, [f, a]) => t + f(x, y) * a, 0); };
  const A = sum([[4, 0.5], [9, 0.28], [19, 0.15], [40, 0.07]]), B = sum([[16, 0.45], [34, 0.35], [70, 0.2]]), E = grid(128, 99), L = healed(n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, u = x / n, v = y / n, e = E(u, v);
    d[i] = A(u, v) * 255; d[i + 1] = B(u, v) * 255; d[i + 2] = L[(y * n + x) * 4]; d[i + 3] = Math.max(0, e - 0.86) / 0.14 * 255;
  }
  return texture(d, n, true);
}
/* Cracks running out from the middle: how bright (r) and how soon each bit appears (g). One footstep puts one of these on a plate */
function cracks() {
  const n = 512, layer = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true }); }, a = layer(), b = layer(), segs = [];
  let q = 4242; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const grow = (x, y, dir, at, w) => {
    while (at < 1 && Math.hypot(x - 256, y - 256) < 250) {
      const l = 9 + R() * 14, nx = x + Math.cos(dir) * l, ny = y + Math.sin(dir) * l; segs.push([x, y, nx, ny, at, w]); x = nx; y = ny; at += l / 215; dir += (R() - 0.5) * 0.75;
      if (R() < 0.2 && w > 0.8) grow(x, y, dir + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), at + 0.05, w * 0.62);
      w *= 0.965;
    }
  };
  for (let i = 0; i < 9; i++) grow(256, 256, i / 9 * 6.283 + (R() - 0.5) * 0.5, 0.02 + R() * 0.16, 2.5);
  for (const [r, at] of [[48, 0.5], [92, 0.68], [150, 0.85]]) for (let i = 0; i < 9; i++) if (R() < 0.75) { const t = i / 9 * 6.283, u = t + 0.7, k = r * (0.85 + R() * 0.3), m = r * (0.85 + R() * 0.3); segs.push([256 + Math.cos(t) * k, 256 + Math.sin(t) * k, 256 + Math.cos(u) * m, 256 + Math.sin(u) * m, at + R() * 0.1, 1.5]); }
  a.fillStyle = b.fillStyle = '#000'; a.fillRect(0, 0, n, n); b.fillStyle = '#fff'; b.fillRect(0, 0, n, n); a.lineCap = b.lineCap = 'round';
  for (const [x, y, u, v, at, w] of segs.sort((p, r) => r[4] - p[4])) {
    a.strokeStyle = '#fff'; a.lineWidth = w; a.beginPath(); a.moveTo(x, y); a.lineTo(u, v); a.stroke();
    const k = Math.round(Math.min(1, at) * 255); b.strokeStyle = `rgb(${k},${k},${k})`; b.lineWidth = w + 7; b.beginPath(); b.moveTo(x, y); b.lineTo(u, v); b.stroke();
  }
  const p = a.getImageData(0, 0, n, n).data, o = b.getImageData(0, 0, n, n).data, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = p[i]; d[i + 1] = o[i]; d[i + 3] = 255; }
  return texture(d, n, false);
}
const v3 = (...a) => ({ value: new T.Vector3(...a) });
export const U = {
  uT: { value: 0 }, uLan: v3(0, 1, 0), uLanI: { value: 1 }, uFire: v3(0, 0.8, -99), uFire2: v3(0, 0.8, -99), uStorm: { value: 0 }, uMe: v3(), uNoise: { value: noise() }, uCracks: { value: cracks() },
};
export const MOON = [0.27, 0.27, 1]; // straight ahead and a little to the right, so it lights the way
const COMMON = /* glsl */`
precision highp float;
uniform float uT, uLanI, uStorm; uniform vec3 uLan, uFire, uFire2, uMe; uniform sampler2D uNoise, uCracks;
const vec3 WARM = vec3(1., .56, .2), MOONC = vec3(.5, .68, .86), HAZE = vec3(.03, .062, .095);
const vec3 MOON = normalize(vec3(${MOON.map((v) => v.toFixed(2)).join(',')}));
float lamp(vec3 p, vec3 at, float r){ vec3 d = p - at; return 1. / (1. + dot(d, d) / r); }
vec3 glow(vec3 p){ return WARM * (lamp(p, uLan, 1.6) * 1.5 * uLanI + (lamp(p, uFire, 3.2) + lamp(p, uFire2, 3.2)) * (1.7 + .22 * sin(uT * 11.) + .15 * sin(uT * 17.3))); }
vec3 haze(vec3 c, vec3 p){ float d = length(p.xz - uMe.xz); vec3 h = mix(HAZE, vec3(.085, .115, .145), uStorm); return mix(c, h, max(smoothstep(13., 33., d), uStorm * smoothstep(3.5, 15., d) * .93)); }
vec3 finish(vec3 c){ c = c * 1.25; c = c / (1. + c * .42); return sqrt(max(c, 0.)); }
`;
export function shader(vert, frag, more = {}, uniforms = {}) {
  return new T.ShaderMaterial({ vertexShader: COMMON + vert, fragmentShader: COMMON + frag, uniforms: { ...U, ...uniforms }, ...more });
}
