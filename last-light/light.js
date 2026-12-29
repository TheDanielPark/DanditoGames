/* What every surface shares: the lamp's beam, the storm's sky light, lightning, dawn, the waves and one noise texture */
import * as T from './three.js?v=2759d2f2';
import { TUNE } from './engine.js?v=a7535356';

function noise() { // one repeating texture: slopes of small ripples (r, g), foam (b), soft clouds (a)
  const n = 256, grid = (cells, seed) => {
    const v = new Float32Array(cells * cells);
    let q = seed; for (let i = 0; i < v.length; i++) v[i] = (q = (q * 16807) % 2147483647) / 2147483647;
    return (x, y) => {
      x = x * cells; y = y * cells; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
      const at = (a, b) => v[((b % cells) + cells) % cells * cells + ((a % cells) + cells) % cells];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    };
  };
  const layers = (list) => { const g = list.map(([c, a], i) => [grid(c, 77 + i * 991 + c), a]); return (x, y) => g.reduce((t, [f, a]) => t + f(x, y) * a, 0); };
  const ridge = [grid(9, 5), grid(18, 6), grid(36, 7)], h = new Float32Array(n * n), foam = layers([[14, 0.4], [30, 0.35], [64, 0.25]]), cloud = layers([[4, 0.5], [9, 0.28], [19, 0.15], [40, 0.07]]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = ridge.reduce((t, f, i) => t + (1 - Math.abs(f(x / n, y / n) * 2 - 1)) ** 2 / (1 + i * 1.3), 0);
  const d = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, c = (v) => Math.max(0, Math.min(255, v * 255));
    d[i] = c(0.5 + (at(x + 1, y) - at(x - 1, y)) * 1.6); d[i + 1] = c(0.5 + (at(x, y + 1) - at(x, y - 1)) * 1.6);
    d[i + 2] = c(foam(x / n, y / n)); d[i + 3] = c(cloud(x / n, y / n));
  }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const U = {
  uT: { value: 0 }, uAim: { value: 0 }, uLamp: { value: 1 }, uFlash: { value: 0 }, uDawn: { value: 0 }, uFog: { value: 0 },
  uRocks: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0)) }, uNoise: { value: noise() },
};
export const LAMP = 3.35; // height of the lamp over the sea
const WAVES = [[0.62, 0.41, 0.075, 0.9], [-0.35, 0.93, 0.055, 1.25], [1.25, -0.5, 0.035, 1.6]];
export const wave = (x, z, t) => WAVES.reduce((h, [a, b, k, s]) => h + Math.sin(x * a + z * b + t * s) * k, 0);

export const LIGHT = /* glsl */`
precision highp float;
uniform float uT, uAim, uLamp, uFlash, uDawn, uFog; uniform vec4 uRocks[10]; uniform sampler2D uNoise;
const float W = ${TUNE.beam.toFixed(3)};
float wave(vec2 p){ return ${WAVES.map(([a, b, k, s]) => `sin(p.x*${a.toFixed(3)}+p.y*${b.toFixed(3)}+uT*${s.toFixed(3)})*${k.toFixed(3)}`).join('+')}; }
float turn(vec2 p){ float d = atan(p.x, -p.y) - uAim; return abs(d - 6.2831853 * floor(d / 6.2831853 + .5)); }
/* how much of the beam falls on a spot of the sea (x, z) */
float beam(vec2 p){
  float r = length(p), d = turn(p);
  return (smoothstep(W * 1.22, W * .72, d) + .35 * smoothstep(W * .6, 0., d)) * smoothstep(1.1, 2.3, r) * smoothstep(19., 9., r) * (1.25 - r * .035) * uLamp;
}
float shade(vec2 p){ // rocks throw short shadows
  float s = 1., r = length(p); vec2 u = p / max(r, .01);
  for (int i = 0; i < 10; i++) { vec4 k = uRocks[i]; if (k.z < .01) continue;
    float along = dot(k.xy, u), across = abs(u.x * k.y - u.y * k.x), past = r - along;
    if (past > 0. && along > 0.) s *= 1. - .9 * smoothstep(k.z, k.z * .55, across) * smoothstep(k.z * 5.5, k.z * 1.5, past); }
  return s;
}
const vec3 WARM = vec3(1., .86, .6);
vec3 sky(){ return vec3(.05, .085, .105) + vec3(.55, .68, .9) * uFlash + mix(vec3(0.), vec3(.55, .36, .3), uDawn); }
vec3 finish(vec3 c){ c *= 1.25; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;
export const shader = (vertexShader, fragmentShader, more = {}, own = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: LIGHT + vertexShader, fragmentShader: LIGHT + fragmentShader, ...more });
