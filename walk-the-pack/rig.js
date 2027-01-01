/* Turns the packed shapes (shapes.js) into bodies with bones, and gives them fur: thin see-through layers, each a little further out */
import * as T from './three.js?v=05840e64';
import { SHAPES } from './shapes.js?v=2c6991ce';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), C = new T.Color();

/* random spots, smooth at every size: the strands of the fur */
const strands = (() => {
  const n = 128, d = new Uint8Array(n * n * 4); let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; const a = Array.from({ length: n * n }, r);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (i, j) => a[((x + i + n) % n) + ((y + j + n) % n) * n], v = at(0, 0) * 0.55 + (at(1, 0) + at(-1, 0) + at(0, 1) + at(0, -1)) * 0.11; const k = (x + y * n) * 4; d[k] = d[k + 1] = d[k + 2] = Math.max(0, Math.min(255, (v - 0.15) * 1.45 * 255)); d[k + 3] = 255; }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

const HEAD = 'attribute vec3 aInfo; varying vec3 vInfo; varying vec3 vBind, vBindN;\n';
/* A warm edge where light comes from behind, shine only where something is wet, and fur that's darker at the root */
function look(m, layers) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uHair = { value: strands };
    s.vertexShader = HEAD + (layers ? 'varying float vLayer;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vInfo = aInfo; vBind = position; vBindN = normal;
      ${layers ? `vLayer = (float(gl_InstanceID) + 1.) / ${layers.toFixed(1)}; transformed += (normal + vec3(0., -.55, -.45) * vLayer * vLayer) * aInfo.y * vLayer;` : ''}`);
    s.fragmentShader = 'varying vec3 vInfo; varying vec3 vBind, vBindN; uniform sampler2D uHair;\n' + (layers ? 'varying float vLayer;\n' : '') + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an = abs(vBindN); vec2 huv = an.x > an.y && an.x > an.z ? vBind.zy * vec2(.42, 1.) : an.y > an.z ? vBind.xz * vec2(1., .42) : vBind.xy; float hair = texture2D(uHair, huv * 1.7).r;
      ${layers ? 'if (vInfo.y < .004 || hair < vLayer * .92 + .04) discard; diffuseColor.rgb *= mix(.72, 1.16, vLayer) * (.86 + hair * .25);' : 'diffuseColor.rgb *= mix(1., .8 + hair * .3, smoothstep(.0, .012, vInfo.y));'}
      diffuseColor.rgb *= vInfo.x;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.86, .12, vInfo.z);')
      .replace('#include <opaque_fragment>', `float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * edge * .55 * (1. - vInfo.z);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'soft' + (layers || 0); return m;
}
const SKIN = look(new T.MeshStandardMaterial({ vertexColors: true }), 0), furs = {}, geos = {}, furGeos = {};
const fur = (n) => (furs[n] ||= look(new T.MeshStandardMaterial({ vertexColors: true }), n));
/* tint: {from color: to color}, so one person can wear different clothes */
function geometry(id, tint) {
  const key = id + (tint ? JSON.stringify(tint) : ''); if (geos[key]) return geos[key];
  const s = SHAPES[id], n = s.n, P = new Uint16Array(bytes(s.p).buffer), A = bytes(s.a), I = new Uint16Array(bytes(s.t).buffer), g = new T.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), map = tint && Object.entries(tint).map(([a, b]) => [[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))]);
  for (let i = 0; i < n; i++) {
    const a = i * 14; let rgb = [A[a + 3], A[a + 4], A[a + 5]];
    if (map && Math.max(...rgb) > 90 && Math.min(...rgb) < 150) { // dark glass and pale lamps keep their own color
      let tw = 0, o = [0, 0, 0]; for (const [f, t] of map) { const w = Math.exp(-((rgb[0] - f[0]) ** 2 + (rgb[1] - f[1]) ** 2 + (rgb[2] - f[2]) ** 2) / 5000); tw += w; for (let k = 0; k < 3; k++) o[k] += t[k] * w; } if (tw > 0) rgb = o.map((v) => v / tw); }
    C.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace); col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = s.lo[k] + P[i * 3 + k] / 65535 * s.sz; nor[i * 3 + k] = (A[a + k] - 128) / 127; }
    info[i * 3] = A[a + 6] / 255; info[i * 3 + 1] = A[a + 7] / 2000; info[i * 3 + 2] = A[a + 8] / 255; si[i * 4] = A[a + 9]; si[i * 4 + 1] = A[a + 10]; si[i * 4 + 2] = A[a + 12]; sw[i * 4 + 1] = A[a + 11] / 255; sw[i * 4 + 2] = A[a + 13] / 255; sw[i * 4] = 1 - sw[i * 4 + 1] - sw[i * 4 + 2];
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aInfo', new T.BufferAttribute(info, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return (geos[key] = g);
}
/* A body: o.bones by name, turned from how it was sculpted */
export function body(id, { layers = 0, tint } = {}) {
  const s = SHAPES[id], o = new T.Group(), g = geometry(id, tint), bones = {}, list = []; let root = null;
  for (const [name, [parent, at]] of Object.entries(s.bones)) { const b = new T.Bone(), from = parent ? s.bones[parent][1] : [0, 0, 0]; b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]); bones[name] = b; list.push(b); if (parent) bones[parent].add(b); else root = b; }
  o.add(root); o.updateMatrixWorld(true); const sk = new T.Skeleton(list), m = new T.SkinnedMesh(g, SKIN); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m); m.bind(sk, m.matrixWorld);
  if (layers) { const k = id + layers; let f = furGeos[k]; if (!f) { f = new T.InstancedBufferGeometry(); for (const n in g.attributes) f.setAttribute(n, g.attributes[n]); f.setIndex(g.index); f.instanceCount = layers; furGeos[k] = f; } const h = new T.SkinnedMesh(f, fur(layers)); h.frustumCulled = false; h.receiveShadow = true; o.add(h); h.bind(sk, h.matrixWorld); o.hair = h; }
  return Object.assign(o, { bones, mesh: m, meta: s.meta || {} });
}
