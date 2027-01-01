/* The ten animals: their shapes, and how each one holds itself. They face +z with their feet at y = 0 */
import { Group, Mesh, SkinnedMesh, Skeleton, Bone, Color, MeshLambertMaterial, MeshStandardMaterial, MeshBasicMaterial, SphereGeometry, ConeGeometry, Vector3 } from './three.js?v=eba1dcc8';
import { Clay, bake } from './sculpt.js?v=c3301704';

const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (t) => t * t * (3 - 2 * t);
const H3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = soft(x - a), v = soft(y - b), w = soft(z - c), L = (k) => mix(mix(H3(a, b, c + k), H3(a + 1, b, c + k), u), mix(H3(a, b + 1, c + k), H3(a + 1, b + 1, c + k), u), v); return mix(L(0), L(1), w); }
const tint = (col, h, t) => { const c = new Color(h); col[0] = mix(col[0], c.r, t); col[1] = mix(col[1], c.g, t); col[2] = mix(col[2], c.b, t); };

/* ---------- skin: fur, feathers or scales drawn by the graphics card ---------- */
export const light = { rim: { value: new Color('#ffffff') }, fade: { value: 1 } };
const NOISE = `float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vor(vec3 x){vec3 i=floor(x),f=fract(x);float a=9.,b=9.;for(int n=0;n<27;n++){vec3 g=vec3(float(n%3)-1.,float((n/3)%3)-1.,float(n/9)-1.);vec3 r=g+vec3(hh(i+g),hh(i+g+7.),hh(i+g+13.))*.7-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`;
function skin(kind, size, shell) {
  const m = kind === 'scale' || kind === 'wet' ? new MeshStandardMaterial({ vertexColors: true, roughness: kind === 'wet' ? 0.28 : 0.5 }) : new MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.rim = light.rim; s.uniforms.shell = { value: shell || 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur;varying float vFur;varying vec3 vP;varying float vRim;uniform float shell;')
      .replace('#include <begin_vertex>', `vFur=fur;vP=position;vec3 transformed=position+(objectNormal+vec3(0.,-.55,-.25)*shell)*shell*fur*${(size * 1.15).toFixed(3)};`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRim=1.-abs(dot(normalize(transformedNormal),normalize(mvPosition.xyz)));');
    const q = (1 / size).toFixed(2);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vFur;varying vec3 vP;varying float vRim;uniform float shell;uniform vec3 rim;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 q=vP*${q};` + (kind === 'fur' || kind === 'feather'
        ? `float n=nn(q*vec3(2.6,1.1,1.1)*${kind === 'feather' ? '.55' : '1.'});float big=nn(vP*5.);${shell ? 'if(vFur<.12||n<.18+shell*.72)discard;diffuseColor.rgb*=.72+.5*shell;' : 'diffuseColor.rgb*=mix(1.,.62+.5*n,min(1.,vFur*1.3));'}diffuseColor.rgb*=.86+.28*big;`
        : `float e=smoothstep(.0,.28,vor(q*.8));diffuseColor.rgb*=mix(1.,.5+.62*e,vFur)*(.85+.3*nn(vP*4.));`))
      .replace('#include <opaque_fragment>', 'outgoingLight+=rim*pow(clamp(vRim,0.,1.),3.5)*(.35+.65*clamp(vNormal.y*.5+.5,0.,1.))*(.3+diffuseColor.rgb*1.3);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => kind + size + (shell ? 's' : '');
  return m;
}
/* fur is the same shape drawn a few more times, each a little bigger and thinner */
const LAYERS = 7;
function dress(mesh, kind, size, into, fuzz) {
  mesh.castShadow = true; mesh.frustumCulled = false; into.add(mesh); if (kind !== 'fur') return;
  for (let i = 1; i <= LAYERS; i++) { const m = mesh.isSkinnedMesh ? new SkinnedMesh(mesh.geometry, skin(kind, size, i / LAYERS)) : new Mesh(mesh.geometry, skin(kind, size, i / LAYERS)); if (mesh.isSkinnedMesh) m.bind(mesh.skeleton, mesh.bindMatrix); m.position.copy(mesh.position); m.frustumCulled = false; into.add(m); fuzz.push(m); }
}
const ball = new SphereGeometry(1, 20, 14), spike = new ConeGeometry(1, 1, 7); spike.translate(0, 0.5, 0);
const DARK = new MeshStandardMaterial({ color: '#0a0706', roughness: 0.12 }), SHINE = new MeshBasicMaterial({ color: '#ffffff' }), IVORY = new MeshLambertMaterial({ color: '#f3e6c4' }), MOUTH = new MeshLambertMaterial({ color: '#6e1f22', side: 2 });
const put = (into, geo, mat, [x, y, z], r, sy = r, sz = r) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(r, sy, sz); into.add(m); return m; };
/* out: which way it looks [x, y, z]. glow: lit from inside */
function eyes(head, [x, y, z], r, iris, out, { slit, glow } = {}) {
  const col = glow ? new MeshBasicMaterial({ color: iris }) : new MeshStandardMaterial({ color: iris, roughness: 0.15 }), all = [];
  for (const s of [1, -1]) {
    const g = new Group(); g.position.set(x * s, y, z); g.lookAt(x * s + out[0] * s, y + out[1], z + out[2]); put(g, ball, glow ? col : iris ? col : DARK, [0, 0, 0], r);
    if (iris) put(g, ball, glow ? SHINE : DARK, [0, 0, r * 0.42], r * (slit ? 0.24 : glow ? 0.4 : 0.56), r * (slit ? 0.8 : glow ? 0.4 : 0.56), r * 0.63);
    if (!glow) put(g, ball, SHINE, [r * 0.3 * s, r * 0.42, r * 0.84], r * 0.17); head.add(g); all.push(g);
  }
  return all;
}
/* teeth along both sides of a jaw: from [x, y, z] to [x, y, z] */
function teeth(into, a, b, n, size, down = 1, fat = 0.32) { for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, k = size * (0.7 + 0.6 * H3(i, n, s + 3)), m = put(into, spike, IVORY, [mix(a[0], b[0], t) * s, mix(a[1], b[1], t), mix(a[2], b[2], t)], k * fat, k, k * fat); if (down > 0) m.rotation.x = Math.PI; } }

/* ---------- bones: 0 body, 1 neck, 2 upper neck, 3 to 6 legs (front left, front right, back left, back right), 7 tail, 8 and 9 wings ---------- */
const LEGS = { F: [3, 4], B: [5, 6] }, WING = [8, 9];
const S = {
  goose: { skin: 'feather', size: 0.02, cell: 0.02, fine: 0.0075, hip: [0, 0.34, 0], joints: { 1: [0, 0.52, 0.2], 2: [0, 0.78, 0.27], F: [0.08, 0.34, 0.02], 7: [0, 0.45, -0.3], 8: [0.13, 0.52, 0.12] }, head: [0, 1.0, 0.27], down: [1.15, 0.95, -0.5], chest: 0.28, yaw: 0.9, tall: 1.05,
    body(c) { c.k = 0.06; c.egg('#8d7a65', [0, 0.47, -0.04], [0.2, 0.18, 0.33], { tilt: 0.12 }).egg('#cdbfa8', [0, 0.45, 0.17], [0.15, 0.16, 0.16]).egg('#efe8da', [0, 0.38, -0.2], [0.14, 0.11, 0.2]).rod('#2a2422', [0, 0.47, -0.3], [0, 0.49, -0.5], 0.08, 0.035, { bone: 7 });
      c.path('#1c1918', [[0, 0.56, 0.2, 0.075], [0, 0.68, 0.27, 0.052], [0, 0.8, 0.28, 0.046]], { bone: 1 }).path('#1c1918', [[0, 0.8, 0.28, 0.046], [0, 0.9, 0.27, 0.044], [0, 1.0, 0.27, 0.046]], { bone: 2 });
      c.mrod('#2b2521', [0.08, 0.36, 0.02], [0.08, 0.05, 0.03], 0.03, 0.016, { bone: LEGS.F, fur: 0, k: 0.03 }).mrod('#2b2521', [0.08, 0.03, 0], [0.11, 0.018, 0.12], 0.02, 0.018, { bone: LEGS.F, fur: 0, k: 0.03 }).mrod('#2b2521', [0.08, 0.03, 0], [0.05, 0.018, 0.12], 0.02, 0.018, { bone: LEGS.F, fur: 0, k: 0.03 }); },
    wing(c) { c.k = 0.04; c.egg('#7c6a57', [0.1, -0.02, -0.1], [0.05, 0.13, 0.22], { roll: -0.25 }).egg('#5b4c3f', [0.12, -0.03, -0.27], [0.035, 0.09, 0.2], { roll: -0.25 }).egg('#332b27', [0.1, 0.0, -0.45], [0.02, 0.05, 0.16], { roll: -0.25 }); },
    skull(c) { c.k = 0.03; c.egg('#1c1918', [0, 0.01, 0.03], [0.047, 0.05, 0.072]).megg('#f6f0e4', [0.036, -0.016, 0.026], [0.018, 0.036, 0.034], { k: 0.01 }).egg('#1c1918', [0, 0.014, 0.095], [0.028, 0.026, 0.04], { fur: 0 }).egg('#4a4440', [0, 0.008, 0.14], [0.024, 0.014, 0.05], { fur: 0, k: 0.02 }); },
    jaw(c) { c.k = 0.02; c.egg('#26201e', [0, -0.008, 0.06], [0.018, 0.008, 0.05], { fur: 0 }); }, jawAt: [0, -0.008, 0.07], gape: 0.5,
    extra(g, a) { eyes(g.head, [0.037, 0.024, 0.07], 0.0135, '#6b3c16', [0.7, 0.1, 0.9]); put(g.jaw, ball, MOUTH, [0, 0.002, 0.05], 0.011, 0.006, 0.042); } },

  moose: { skin: 'fur', size: 0.03, cell: 0.045, fine: 0.02, hip: [0, 1.25, 0], joints: { 1: [0, 1.62, 0.62], F: [0.24, 1.25, 0.5], B: [0.24, 1.25, -0.72], 7: [0, 1.45, -1] }, head: [0, 1.98, 1.02], down: [1.05, 0.55], yaw: 0.95, tall: 2.1,
    body(c) { c.k = 0.16; const D = '#4a3222', G = '#a08c74'; c.egg(D, [0, 1.36, -0.42], [0.37, 0.4, 0.66]).egg(D, [0, 1.42, 0.3], [0.38, 0.48, 0.5]).egg('#3b271b', [0, 1.74, 0.34], [0.2, 0.26, 0.36]).rod('#3f2a1d', [0, 1.55, 0.55], [0, 1.95, 1.0], 0.3, 0.17, { bone: 1 }).rod(D, [0, 1.48, -1.0], [0, 1.3, -1.1], 0.07, 0.04, { bone: 7 });
      for (const [b, z, zz] of [[LEGS.F, 0.48, 0.46], [LEGS.B, -0.78, -0.92]]) c.mpath(D, [[0.23, 1.3, z, 0.19], [0.23, 0.86, zz + (z < 0 ? -0.06 : 0), 0.1]], { bone: b }).mpath(G, [[0.23, 0.84, zz + (z < 0 ? -0.08 : 0), 0.08], [0.23, 0.45, zz, 0.055], [0.23, 0.12, zz, 0.055]], { bone: b, fur: 0.4 }).mrod('#1d1713', [0.23, 0.07, zz + 0.02], [0.23, 0.05, zz + 0.07], 0.075, 0.06, { bone: b, fur: 0, k: 0.05 }); },
    skull(c) { c.k = 0.1; const D = '#4d3525'; c.egg(D, [0, 0.03, 0.06], [0.16, 0.17, 0.22]).rod(D, [0, 0.0, 0.15], [0, -0.12, 0.5], 0.125, 0.115).egg('#6d5542', [0, -0.15, 0.62], [0.12, 0.125, 0.15], { fur: 0.5 }).megg('#1a1110', [0.07, -0.12, 0.735], [0.03, 0.04, 0.03], { fur: 0, k: 0.02 }).rod('#3b271b', [0, -0.16, 0.1], [0, -0.46, 0.08], 0.07, 0.03)
      .megg('#6b4d38', [0.21, 0.16, -0.02], [0.13, 0.055, 0.05], { roll: 0.5, k: 0.04 }).megg(D, [0.12, 0.08, 0.17], [0.05, 0.03, 0.06], { k: 0.04 });
      const A = '#b59a72', o = { fur: 0, k: 0.05 }; c.mpath(A, [[0.1, 0.17, 0.02, 0.035], [0.34, 0.23, -0.02, 0.035], [0.5, 0.33, -0.04, 0.05]], o).megg(A, [0.68, 0.5, -0.1], [0.27, 0.19, 0.035], { roll: 0.65, tilt: 0.25, ...o });
      for (const [x, y, X, Y] of [[0.5, 0.32, 0.6, 0.16], [0.44, 0.33, 0.36, 0.55], [0.55, 0.5, 0.5, 0.78], [0.68, 0.62, 0.68, 0.9], [0.82, 0.66, 0.88, 0.9], [0.88, 0.56, 1.05, 0.72], [0.82, 0.42, 1.0, 0.45]]) c.mrod(A, [x, y, -0.08], [X, Y, 0.02], 0.032, 0.012, o); },
    jaw(c) { c.k = 0.06; c.rod('#5d4534', [0, -0.03, 0.05], [0, -0.09, 0.42], 0.08, 0.065, { fur: 0.5 }); }, jawAt: [0, -0.15, 0.14], gape: 0.4,
    extra(g) { eyes(g.head, [0.135, 0.06, 0.2], 0.032, null, [1, 0, 0.75]); } },

  bear: { eye: [0.083, 0.055, 0.225, 0.028], skin: 'fur', size: 0.034, cell: 0.042, fine: 0.017, hip: [0, 0.8, -0.4], joints: { 1: [0, 1.0, 0.5], F: [0.25, 0.85, 0.42], B: [0.25, 0.75, -0.62] }, head: [0, 1.14, 0.86], down: [0.72, 0.3], yaw: 0.85, tall: 1.5, rear: 1.05,
    body(c, D = '#5b3a22', L = '#7a5230', P = '#3a2416') { c.k = 0.17; c.egg(D, [0, 0.86, -0.42], [0.42, 0.42, 0.52]).egg(D, [0, 0.9, 0.16], [0.42, 0.44, 0.5]).egg(L, [0, 1.17, 0.26], [0.25, 0.22, 0.32]).rod(D, [0, 0.98, 0.42], [0, 1.12, 0.82], 0.33, 0.22, { bone: 1 }).egg(D, [0, 0.95, -0.95], [0.08, 0.08, 0.08]);
      for (const [b, z, zz] of [[LEGS.F, 0.4, 0.46], [LEGS.B, -0.62, -0.62]]) { c.mpath(D, [[0.25, 0.78, z, 0.23], [0.26, 0.42, zz - 0.03, 0.15]], { bone: b }).mpath(P, [[0.26, 0.4, zz - 0.03, 0.14], [0.26, 0.12, zz, 0.125]], { bone: b }).megg(P, [0.26, 0.08, zz + 0.1], [0.13, 0.085, 0.18], { bone: b }); for (const x of [-0.08, -0.03, 0.03, 0.08]) c.mrod('#d9cbb0', [0.26 + x, 0.075, zz + 0.26], [0.26 + x, 0.02, zz + 0.34], 0.016, 0.006, { bone: b, fur: 0, k: 0.01 }); } },
    skull(c, D = '#64402a', M = '#b08a5c', W = '#2b1a12') { c.k = 0.08; c.egg(D, [0, 0.03, 0.04], [0.21, 0.19, 0.21]).megg(D, [0.12, -0.05, 0.08], [0.1, 0.11, 0.13]).rod(M, [0, -0.03, 0.18], [0, -0.06, 0.37], 0.095, 0.072, { fur: 0.55 }).egg('#120c0b', [0, -0.025, 0.44], [0.05, 0.036, 0.028], { fur: 0, k: 0.015 }).megg(D, [0.15, 0.2, -0.03], [0.075, 0.08, 0.035], { k: 0.04 }).megg(W, [0.15, 0.2, 0.0], [0.045, 0.05, 0.022], { k: 0.015, fur: 0.5 }).megg(D, [0.085, 0.108, 0.185], [0.05, 0.022, 0.04], { k: 0.04, roll: -0.3 }); },
    jaw(c, D = '#8a6844') { c.k = 0.04; c.rod(D, [0, -0.02, 0.02], [0, -0.03, 0.22], 0.085, 0.062, { fur: 0.4 }); }, jawAt: [0, -0.1, 0.13], gape: 0.55,
    extra(g) { eyes(g.head, [0.083, 0.055, 0.228], 0.028, '#5a2c10', [0.35, 0, 1]); teeth(g.head, [0.04, -0.1, 0.4], [0.05, -0.1, 0.4], 1, 0.065); teeth(g.head, [0.05, -0.1, 0.34], [0.06, -0.1, 0.22], 4, 0.025); teeth(g.jaw, [0.046, 0.012, 0.23], [0.06, 0.012, 0.08], 5, 0.035, -1); put(g.jaw, ball, MOUTH, [0, 0.018, 0.13], 0.066, 0.02, 0.12); put(g.head, ball, MOUTH, [0, -0.1, 0.25], 0.06, 0.03, 0.12); } },

  croc: { skin: 'scale', size: 0.05, cell: 0.04, fine: 0.018, hip: [0, 0.3, 0], joints: { 1: [0, 0.34, 0.75], F: [0.3, 0.28, 0.5], B: [0.3, 0.28, -0.6], 7: [0, 0.3, -0.9] }, head: [0, 0.36, 1.05], down: [0.12, 0.0], yaw: 0.6, tall: 0.62,
    body(c) { c.k = 0.12; const D = '#55582f', L = '#a39a62', R = '#3b3f22'; c.egg(D, [0, 0.33, -0.1], [0.42, 0.24, 0.95]).egg(L, [0, 0.2, -0.05], [0.38, 0.15, 0.85]).rod(D, [0, 0.33, 0.6], [0, 0.35, 1.05], 0.26, 0.2, { bone: 1 }).path(D, [[0, 0.32, -0.85, 0.24], [0.1, 0.24, -1.5, 0.15], [0.35, 0.14, -2.1, 0.08], [0.7, 0.08, -2.5, 0.03]], { bone: 7 });
      for (let i = 0; i < 9; i++) for (const x of [0.1, 0.24]) c.megg(R, [x, 0.545 - x * 0.28 - Math.abs(i - 4) * 0.008, -0.85 + i * 0.19], [0.035, 0.05, 0.075], { k: 0.03 }); for (let i = 0; i < 8; i++) c.egg(R, [0.02 + i * i * 0.009, 0.52 - i * 0.045, -0.98 - i * 0.18], [0.02, 0.075, 0.07], { k: 0.03, bone: 7 });
      for (const [b, z] of [[LEGS.F, 0.5], [LEGS.B, -0.6]]) { c.mpath(D, [[0.32, 0.3, z, 0.12], [0.58, 0.24, z - 0.05, 0.09], [0.62, 0.08, z + 0.08, 0.06]], { bone: b }); for (const a of [-0.5, 0, 0.5]) c.mrod(D, [0.62, 0.05, z + 0.08], [0.62 + Math.sin(a) * 0.15 + 0.03, 0.025, z + 0.1 + Math.cos(a) * 0.15], 0.035, 0.015, { bone: b, k: 0.03 }); } },
    skull(c) { c.k = 0.06; const D = '#5b5e33'; c.egg(D, [0, 0.02, 0.05], [0.24, 0.13, 0.24]).rod(D, [0, 0.03, 0.2], [0, 0.0, 0.85], 0.15, 0.085).megg('#565a30', [0.13, 0.13, 0.13], [0.07, 0.075, 0.1], { k: 0.04 }).megg('#3f4226', [0.045, 0.075, 0.88], [0.032, 0.035, 0.045], { fur: 0.2, k: 0.03 }).egg(D, [0, 0.01, 0.87], [0.115, 0.07, 0.1]); for (let i = 0; i < 6; i++) c.megg(D, [0.125 - i * 0.006, -0.03, 0.3 + i * 0.1], [0.035, 0.035, 0.035], { k: 0.02 }); },
    jaw(c) { c.k = 0.05; c.rod('#a59c66', [0, -0.03, 0.0], [0, -0.035, 0.84], 0.13, 0.07).egg('#8d8753', [0, -0.03, 0.84], [0.095, 0.05, 0.08]); }, jawAt: [0, -0.06, 0.05], gape: 0.72,
    extra(g) { eyes(g.head, [0.155, 0.165, 0.165], 0.046, '#d8b02c', [0.75, 0.1, 1], { slit: 1 }); teeth(g.head, [0.14, -0.045, 0.25], [0.085, -0.045, 0.9], 11, 0.07); teeth(g.head, [0.03, -0.04, 0.965], [0.04, -0.04, 0.965], 1, 0.07); teeth(g.jaw, [0.12, 0.02, 0.25], [0.075, 0.015, 0.86], 10, 0.07, -1); put(g.jaw, ball, MOUTH, [0, 0.03, 0.42], 0.09, 0.035, 0.42); put(g.head, ball, MOUTH, [0, -0.05, 0.45], 0.1, 0.04, 0.42); } },

  tiger: { eye: [0.066, 0.052, 0.172, 0.029], skin: 'fur', size: 0.022, cell: 0.034, fine: 0.014, hip: [0, 0.7, 0], joints: { 1: [0, 0.86, 0.6], F: [0.18, 0.72, 0.5], B: [0.19, 0.72, -0.65], 7: [0, 0.85, -0.9] }, head: [0, 1.0, 0.95], down: [0.6, 0.25], yaw: 0.9, tall: 1.2,
    body(c) { c.k = 0.13; const D = '#d9741f', W = '#f3e6cf'; c.egg(D, [0, 0.8, -0.5], [0.25, 0.27, 0.5]).egg(D, [0, 0.8, 0.2], [0.27, 0.31, 0.5]).egg(W, [0, 0.6, -0.1], [0.18, 0.14, 0.6]).rod(D, [0, 0.88, 0.5], [0, 1.0, 0.9], 0.24, 0.17, { bone: 1 }).egg(W, [0, 0.76, 0.66], [0.15, 0.16, 0.14], { bone: 1 }).path(D, [[0, 0.88, -0.9, 0.06], [0, 0.55, -1.2, 0.05], [0, 0.35, -1.5, 0.05], [0, 0.45, -1.75, 0.045]], { bone: 7 });
      for (const [b, z, zz] of [[LEGS.F, 0.46, 0.48], [LEGS.B, -0.66, -0.74]]) c.mpath(D, [[0.18, 0.72, z, 0.17], [0.18, 0.4, zz - 0.04, 0.1], [0.18, 0.12, zz, 0.085]], { bone: b }).megg(W, [0.18, 0.065, zz + 0.07], [0.095, 0.07, 0.13], { bone: b }); },
    paint(x, y, z, c, n) { const s = Math.sin(z * 17 + noise(x * 5 + 9, y * 5, z * 5) * 5.5 + Math.abs(x) * 5), t = noise(x * 3, y * 4, z * 3 + 5); const leg = y < 0.58 && Math.abs(x) > 0.07 && z > -1; if (leg) { const q = Math.sin(y * 42 + noise(x * 9, y * 4, z * 9) * 5 + z * 4); if (c[0] - c[2] > 0.2 && q > 0.72) tint(c, '#17100d', clamp((q - 0.72) * 9)); } else if (c[0] - c[2] > 0.2 && s > 0.62 + (y < 0.35 ? 0.25 : 0) + t * 0.25) tint(c, '#17100d', clamp((s - 0.6) * 7)); },
    skull(c) { c.k = 0.06; const D = '#dd7a22', W = '#f6ead4'; c.egg(D, [0, 0.03, 0.03], [0.17, 0.155, 0.17]).megg(W, [0.125, -0.05, 0.05], [0.075, 0.1, 0.09]).rod(D, [0, 0.02, 0.14], [0, -0.005, 0.25], 0.065, 0.055, { fur: 0.6 }).megg(W, [0.042, -0.055, 0.245], [0.058, 0.048, 0.055], { fur: 0.5, k: 0.03 }).egg('#c4605c', [0, -0.008, 0.296], [0.034, 0.02, 0.016], { fur: 0, k: 0.01 }).megg(W, [0.075, 0.1, 0.145], [0.032, 0.02, 0.028], { k: 0.025 }).megg(D, [0.125, 0.165, -0.02], [0.055, 0.065, 0.025], { k: 0.03, roll: -0.3 }).megg('#1a1210', [0.122, 0.165, 0.004], [0.032, 0.04, 0.014], { k: 0.01, fur: 0.3 }); },
    paintHead(x, y, z, c) { const X = Math.abs(x); if (z > 0.2) return; const s = Math.sin(y * 62 + X * 30 + noise(x * 12, y * 12, z * 12) * 3), side = clamp((X - 0.1) * 22), top = clamp((y - 0.11) * 25) * Math.max(0, Math.sin(X * 95 + 0.9)) ; if (s > 0.45) tint(c, '#17100d', side * clamp((s - 0.45) * 5)); if (top > 0.5 && X < 0.1) tint(c, '#17100d', clamp((top - 0.5) * 4)); },
    jaw(c) { c.k = 0.03; c.rod('#f6ead4', [0, -0.02, 0.02], [0, -0.02, 0.14], 0.07, 0.054, { fur: 0.4 }); }, jawAt: [0, -0.085, 0.1], gape: 0.8,
    extra(g) { eyes(g.head, [0.066, 0.052, 0.174], 0.029, '#e6b422', [0.28, 0, 1]); teeth(g.head, [0.034, -0.09, 0.275], [0.03, -0.09, 0.275], 1, 0.075); teeth(g.jaw, [0.026, 0.01, 0.155], [0.03, 0.01, 0.155], 1, 0.055, -1); put(g.jaw, ball, MOUTH, [0, 0.014, 0.08], 0.055, 0.016, 0.085); put(g.head, ball, MOUTH, [0, -0.085, 0.17], 0.056, 0.028, 0.09); } },

  bigfoot: { eye: [0.055, 0.1, 0.205, 0.025], skin: 'fur', size: 0.05, cell: 0.045, fine: 0.018, hip: [0, 1.15, 0], joints: { 1: [0, 1.95, 0.05], F: [0.4, 1.85, 0.02], B: [0.18, 1.15, 0] }, head: [0, 2.12, 0.16], down: [0.35, 0.3], yaw: 2.2, tall: 2.45, two: 1,
    body(c) { c.k = 0.16; const D = '#3d2a1e', L = '#54392a'; c.egg(D, [0, 1.25, -0.02], [0.33, 0.34, 0.27]).egg(D, [0, 1.68, 0.02], [0.43, 0.42, 0.3]).megg(L, [0.16, 1.72, 0.2], [0.18, 0.15, 0.1]).rod(D, [0, 1.9, 0.02], [0, 2.1, 0.12], 0.22, 0.17, { bone: 1 });
      c.mpath(D, [[0.42, 1.86, 0, 0.18], [0.56, 1.4, 0.02, 0.13], [0.57, 0.98, 0.16, 0.1]], { bone: LEGS.F }).megg('#5b4436', [0.57, 0.84, 0.2], [0.075, 0.12, 0.085], { bone: LEGS.F, fur: 0.25 }).mpath(D, [[0.18, 1.1, 0, 0.21], [0.2, 0.6, 0.04, 0.15], [0.2, 0.16, -0.02, 0.11]], { bone: LEGS.B }).megg('#5b4436', [0.2, 0.07, 0.1], [0.12, 0.07, 0.22], { bone: LEGS.B, fur: 0.25 }); },
    skull(c) { c.k = 0.06; const D = '#452f21', F = '#8d6a52'; c.egg(D, [0, 0.11, 0.0], [0.18, 0.24, 0.19]).egg(D, [0, 0.3, -0.03], [0.1, 0.12, 0.11]).egg(F, [0, 0.06, 0.13], [0.115, 0.13, 0.075], { fur: 0 }).egg(F, [0, -0.02, 0.17], [0.085, 0.06, 0.06], { fur: 0 }).rod(D, [-0.1, 0.16, 0.175], [0.1, 0.16, 0.175], 0.038, 0.038, { fur: 0.5, k: 0.03 }).egg(F, [0, 0.055, 0.21], [0.045, 0.035, 0.035], { fur: 0, k: 0.03 }).megg('#2a1912', [0.02, 0.045, 0.24], [0.011, 0.009, 0.01], { fur: 0, k: 0.006 }).megg(D, [0.15, -0.03, 0.06], [0.06, 0.15, 0.08]); },
    jaw(c) { c.k = 0.04; c.egg('#7d5c46', [0, -0.03, 0.06], [0.08, 0.04, 0.06], { fur: 0 }).egg('#452f21', [0, -0.09, 0.04], [0.11, 0.09, 0.07]); }, jawAt: [0, -0.05, 0.1], gape: 0.6,
    extra(g) { eyes(g.head, [0.055, 0.1, 0.203], 0.025, '#c9782a', [0.15, 0, 1]); teeth(g.head, [0.045, -0.045, 0.205], [0.012, -0.045, 0.22], 3, 0.022, 1, 0.5); teeth(g.jaw, [0.045, 0.0, 0.1], [0.012, 0.0, 0.115], 3, 0.022, -1, 0.5); put(g.head, ball, MOUTH, [0, -0.045, 0.165], 0.06, 0.03, 0.05); } },

  nessie: { skin: 'wet', size: 0.09, cell: 0.07, fine: 0.024, hip: [0, 0, 0], joints: { 1: [0, 0.35, 0.7], 2: [0, 1.35, 0.95] }, head: [0, 2.5, 1.0], down: [0.95, 1.0, 0.45], chest: 0, yaw: 0.95, tall: 2.8, wet: 1,
    body(c) { c.k = 0.25; const D = '#2f5a52', L = '#7fa58a'; c.egg(D, [0, 0.0, 0], [0.75, 0.6, 1.1]).egg(D, [0, 0.05, -1.7], [0.45, 0.42, 0.6]).egg(D, [0, -0.02, -2.8], [0.3, 0.3, 0.5]).path(D, [[0, 0.2, 0.7, 0.42], [0, 0.8, 0.95, 0.27], [0, 1.35, 0.98, 0.21]], { bone: 1 }).path(D, [[0, 1.35, 0.98, 0.21], [0, 1.95, 0.94, 0.17], [0, 2.5, 0.98, 0.15]], { bone: 2 }).path(L, [[0, 0.2, 0.95, 0.3], [0, 0.8, 1.06, 0.2], [0, 1.35, 1.07, 0.15]], { bone: 1 }).path(L, [[0, 1.35, 1.07, 0.15], [0, 1.95, 1.02, 0.12], [0, 2.4, 1.03, 0.1]], { bone: 2 });
      for (let i = 0; i < 8; i++) { const t = i / 7; c.egg('#1f4240', [0, 0.95 + t * 1.45, 0.76 + Math.sin(t * 3) * 0.02 + t * 0.06], [0.025, 0.1, 0.07], { k: 0.04, bone: t < 0.3 ? 1 : 2 }); } for (let i = 0; i < 7; i++) c.egg('#1f4240', [0, 0.56 - Math.abs(i - 3) * 0.05, -0.7 + i * 0.24], [0.03, 0.12, 0.12], { k: 0.06 }); },
    skull(c) { c.k = 0.08; const D = '#35645a'; c.egg(D, [0, 0.04, 0.04], [0.17, 0.155, 0.22]).rod(D, [0, 0.0, 0.16], [0, -0.04, 0.44], 0.13, 0.1).megg(D, [0.11, 0.12, 0.12], [0.065, 0.06, 0.08], { k: 0.04 }).megg('#1f4240', [0.045, 0.045, 0.52], [0.022, 0.02, 0.025], { k: 0.02 }).mrod('#7fa58a', [0.07, 0.17, -0.03], [0.11, 0.33, -0.1], 0.028, 0.03, { k: 0.04 }).megg('#1f4240', [0.19, 0.04, -0.08], [0.03, 0.12, 0.1], { k: 0.04, roll: -0.5 }); },
    jaw(c) { c.k = 0.05; c.rod('#8fb296', [0, -0.03, 0.0], [0, -0.03, 0.34], 0.1, 0.075); }, jawAt: [0, -0.09, 0.12], gape: 0.6,
    extra(g) { eyes(g.head, [0.125, 0.11, 0.175], 0.046, '#f0c93a', [0.55, 0.05, 1], { slit: 1 }); teeth(g.head, [0.1, -0.09, 0.28], [0.05, -0.1, 0.53], 6, 0.05); teeth(g.jaw, [0.085, 0.02, 0.18], [0.045, 0.02, 0.39], 5, 0.045, -1); put(g.jaw, ball, MOUTH, [0, 0.025, 0.18], 0.07, 0.025, 0.18); put(g.head, ball, MOUTH, [0, -0.08, 0.3], 0.085, 0.03, 0.18); } },

  mothman: { skin: 'fur', size: 0.032, cell: 0.042, fine: 0.018, hip: [0, 1.05, 0], joints: { 1: [0, 1.78, 0.02], F: [0.25, 1.62, 0.06], B: [0.14, 1.05, 0], 8: [0.16, 1.62, -0.12] }, head: [0, 1.95, 0.08], down: [0.5, 0.25], yaw: 0.7, tall: 2.3, two: 1,
    body(c) { c.k = 0.12; const D = '#3b3742', L = '#8b8294'; c.egg(D, [0, 1.2, -0.02], [0.2, 0.36, 0.18]).egg(D, [0, 1.58, 0.02], [0.27, 0.28, 0.21]).egg(L, [0, 1.7, 0.1], [0.21, 0.15, 0.15]).rod(L, [0, 1.75, 0.03], [0, 1.95, 0.06], 0.16, 0.12, { bone: 1 });
      c.mpath(D, [[0.26, 1.64, 0.05, 0.075], [0.36, 1.35, 0.1, 0.05], [0.33, 1.08, 0.3, 0.035]], { bone: LEGS.F, fur: 0.5 }).mpath(D, [[0.13, 1.0, 0, 0.13], [0.16, 0.56, 0.1, 0.07], [0.16, 0.12, -0.02, 0.045]], { bone: LEGS.B, fur: 0.6 }); for (const a of [-0.35, 0, 0.35]) c.mrod('#26232b', [0.16, 0.05, 0], [0.16 + Math.sin(a) * 0.15, 0.025, Math.cos(a) * 0.17], 0.035, 0.012, { bone: LEGS.B, fur: 0, k: 0.03 }).mrod('#26232b', [0.33, 1.06, 0.3], [0.33 + Math.sin(a) * 0.1, 0.95, 0.34 + Math.cos(a) * 0.04], 0.022, 0.007, { bone: LEGS.F, fur: 0, k: 0.02 }); },
    wing(c) { c.k = 0.06; const D = '#4a4453', L = '#a79bb0'; c.rod(D, [0, 0, 0], [0.62, 0.34, -0.06], 0.05, 0.028).egg(D, [0.52, -0.1, -0.07], [0.5, 0.4, 0.028], { roll: 0.35 }).egg(D, [0.36, -0.62, -0.06], [0.32, 0.5, 0.025], { roll: -0.15 }).egg('#2b2731', [0.95, 0.12, -0.07], [0.16, 0.3, 0.02], { roll: 0.4, k: 0.03 }); },
    paintWing(x, y, z, c) { const X = Math.abs(x), d = Math.hypot((X - 0.62), y + 0.02); if (d < 0.17) tint(c, d < 0.07 ? '#1b171f' : d < 0.11 ? '#d8452e' : '#d9c9a4', 1); const e = Math.hypot(X - 0.36, (y + 0.72) * 0.9); if (e < 0.11) tint(c, e < 0.05 ? '#1b171f' : '#d9c9a4', 1); if (Math.sin(X * 20 - y * 13) > 0.86) tint(c, '#8b8294', 0.45); },
    skull(c) { c.k = 0.06; const D = '#3b3742'; c.egg(D, [0, 0.07, 0.02], [0.155, 0.165, 0.15]).egg('#8b8294', [0, -0.06, 0.05], [0.12, 0.08, 0.1]).egg(D, [0, -0.01, 0.16], [0.05, 0.06, 0.04]); for (let i = 0; i < 6; i++) { const t = i / 5, x = 0.06 + t * 0.2, y = 0.2 + t * 0.26 - t * t * 0.04; c.mrod('#8b8294', [x, y, 0.06 + t * 0.05], [x + 0.04, y + 0.05, 0.07 + t * 0.05], 0.011, 0.01, { k: 0.01, fur: 0 }); if (i) c.mrod('#8b8294', [x, y, 0.06 + t * 0.05], [x - 0.05, y + 0.06, 0.05 + t * 0.05], 0.009, 0.005, { k: 0.01, fur: 0 }).mrod('#8b8294', [x, y, 0.06 + t * 0.05], [x + 0.07, y - 0.02, 0.05 + t * 0.05], 0.009, 0.005, { k: 0.01, fur: 0 }); } },
    jaw(c) { c.k = 0.03; c.egg('#26232b', [0, -0.03, 0.03], [0.05, 0.035, 0.04], { fur: 0 }); }, jawAt: [0, -0.04, 0.13], gape: 0.6,
    extra(g) { eyes(g.head, [0.085, 0.085, 0.13], 0.056, '#ff2a12', [0.4, 0, 1], { glow: 1 }); teeth(g.head, [0.025, -0.05, 0.185], [0.02, -0.05, 0.185], 1, 0.045); } },

  dragon: { skin: 'scale', size: 0.065, cell: 0.06, fine: 0.022, hip: [0, 1.05, -0.3], joints: { 1: [0, 1.35, 0.65], 2: [0, 1.95, 1.05], F: [0.32, 1.1, 0.5], B: [0.34, 1.1, -0.75], 7: [0, 1.15, -1.1], 8: [0.25, 1.6, 0.2] }, head: [0, 2.5, 1.25], down: [0.7, 0.75, 0.1], chest: 0.12, yaw: 0.75, tall: 2.9, rear: 0.3,
    body(c) { c.k = 0.18; const D = '#8f2418', L = '#e0a04a', K = '#3a1512'; c.egg(D, [0, 1.15, -0.55], [0.4, 0.42, 0.62]).egg(D, [0, 1.2, 0.2], [0.44, 0.48, 0.6]).egg(L, [0, 0.98, 0.15], [0.3, 0.36, 0.62]).path(D, [[0, 1.3, 0.5, 0.36], [0, 1.65, 0.95, 0.25], [0, 1.98, 1.08, 0.2]], { bone: 1 }).path(D, [[0, 1.98, 1.08, 0.2], [0, 2.3, 1.1, 0.17], [0, 2.5, 1.22, 0.16]], { bone: 2 }).path(L, [[0, 1.2, 0.72, 0.25], [0, 1.62, 1.08, 0.17], [0, 1.96, 1.2, 0.13]], { bone: 1 }).path(L, [[0, 1.96, 1.2, 0.13], [0, 2.3, 1.2, 0.11]], { bone: 2 }).path(D, [[0, 1.15, -1.0, 0.28], [0.1, 0.8, -1.6, 0.18], [0.4, 0.4, -2.2, 0.11], [0.9, 0.2, -2.6, 0.05]], { bone: 7 });
      for (let i = 0; i < 15; i++) { const t = i / 14, y = t < 0.5 ? mix(1.58, 1.72, t * 2) : mix(1.72, 2.5, (t - 0.5) * 2), z = t < 0.5 ? mix(-0.95, 0.35, t * 2) : mix(0.42, 0.98, Math.sqrt((t - 0.5) * 2)); c.rod(K, [0, y - 0.05, z], [0, y + 0.12, z - 0.07], 0.045, 0.012, { k: 0.04, fur: 0, bone: t < 0.55 ? 0 : t < 0.75 ? 1 : 2 }); }
      for (const [b, z, zz] of [[LEGS.F, 0.5, 0.6], [LEGS.B, -0.72, -0.72]]) { c.mpath(D, [[0.34, 1.05, z, 0.24], [0.42, 0.58, zz - 0.14, 0.14], [0.42, 0.14, zz, 0.1]], { bone: b }); for (const a of [-0.45, 0, 0.45]) c.mrod(D, [0.42, 0.07, zz], [0.42 + Math.sin(a) * 0.2, 0.05, zz + Math.cos(a) * 0.2], 0.075, 0.04, { bone: b, k: 0.05 }).mrod(K, [0.42 + Math.sin(a) * 0.22, 0.05, zz + Math.cos(a) * 0.22], [0.42 + Math.sin(a) * 0.32, 0.015, zz + Math.cos(a) * 0.33], 0.03, 0.006, { bone: b, k: 0.02, fur: 0 }); } },
    wing(c) { c.k = 0.06; const D = '#7a1f16', M = '#c8502c'; c.path(D, [[0, 0, 0, 0.09], [0.6, 0.55, -0.1, 0.06], [1.5, 0.85, -0.25, 0.03]], {}).path(D, [[0.6, 0.55, -0.1, 0.05], [1.25, -0.1, -0.3, 0.025]], {}).path(D, [[0.6, 0.55, -0.1, 0.05], [0.7, -0.45, -0.3, 0.025]], {}).egg(M, [0.95, 0.4, -0.2], [0.55, 0.34, 0.03], { roll: 0.3, k: 0.08, fur: 0.3 }).egg(M, [0.72, 0.1, -0.2], [0.42, 0.44, 0.03], { k: 0.08, fur: 0.3 }).egg(M, [0.32, 0.0, -0.12], [0.34, 0.34, 0.03], { k: 0.08, fur: 0.3 }); },
    skull(c) { c.k = 0.07; const D = '#98281a', K = '#2c1210'; c.egg(D, [0, 0.03, 0.05], [0.19, 0.16, 0.24]).rod(D, [0, 0.02, 0.2], [0, -0.03, 0.55], 0.135, 0.095).megg(D, [0.1, 0.13, 0.17], [0.075, 0.045, 0.11], { k: 0.04, roll: 0.35 }).megg(K, [0.05, 0.05, 0.63], [0.025, 0.02, 0.03], { k: 0.02, fur: 0 }).mpath(K, [[0.1, 0.14, 0.0, 0.055], [0.17, 0.32, -0.2, 0.04], [0.2, 0.42, -0.46, 0.012]], { fur: 0, k: 0.03 }); for (const [x, y, z, l] of [[0.17, -0.02, 0.0, 0.17], [0.16, -0.07, 0.08, 0.13], [0.19, 0.06, -0.04, 0.15]]) c.mrod(K, [x, y, z], [x + l * 0.75, y + 0.02, z - l], 0.035, 0.008, { fur: 0, k: 0.03 }); for (let i = 0; i < 3; i++) c.rod(K, [0, 0.13 - i * 0.03, 0.3 + i * 0.12], [0, 0.19 - i * 0.035, 0.28 + i * 0.12], 0.025, 0.006, { fur: 0, k: 0.02 }); },
    jaw(c) { c.k = 0.05; c.rod('#d08a3e', [0, -0.03, 0.0], [0, -0.03, 0.42], 0.11, 0.065).rod('#2c1210', [0, -0.09, 0.4], [0, -0.19, 0.44], 0.03, 0.006, { fur: 0, k: 0.02 }); }, jawAt: [0, -0.09, 0.12], gape: 0.7,
    extra(g) { eyes(g.head, [0.115, 0.095, 0.225], 0.04, '#ffc21a', [0.5, 0, 1], { slit: 1 }); teeth(g.head, [0.115, -0.07, 0.26], [0.07, -0.1, 0.62], 8, 0.065); teeth(g.jaw, [0.09, 0.02, 0.15], [0.05, 0.02, 0.46], 7, 0.055, -1); put(g.jaw, ball, MOUTH, [0, 0.03, 0.22], 0.075, 0.025, 0.21); put(g.head, ball, MOUTH, [0, -0.08, 0.36], 0.09, 0.035, 0.22); } },
};
const WHITE = ['#efe9da', '#fbf7ea', '#e2dac6'];
S.polar = { ...S.bear, size: 0.032, head: [0, 1.2, 1.02], joints: { ...S.bear.joints }, down: [0.75, 0.35], rear: 1.15, tall: 1.6,
  body(c) { S.bear.body(c, ...WHITE); c.list = c.list.filter((s) => !(s.egg && s.c[1] === 1.17)); c.rod(WHITE[0], [0, 1.05, 0.6], [0, 1.2, 1.0], 0.25, 0.17, { bone: 1 }); }, skull(c) { S.bear.skull(c, '#f4eedf', '#f6f1e4', '#6b5d54'); }, jaw(c) { S.bear.jaw(c, '#e9e2d0'); } };

/* ---------- putting one together ---------- */
export function makeAnimal(id) {
  const s = S[id], root = new Group(), turn = new Group(), fuzz = []; root.add(turn);
  const bones = Array.from({ length: 10 }, () => new Bone()), at = Array.from({ length: 10 }, () => [0, 0, 0]), up = [-1, 0, 1, 0, 0, 0, 0, 0, 0, 0];
  at[0] = s.hip; at[1] = s.joints[1]; at[2] = s.joints[2] || s.joints[1]; for (const [k, b] of [['F', [3, 4]], ['B', [5, 6]], [8, [8, 9]]]) if (s.joints[k]) { at[b[0]] = s.joints[k]; at[b[1]] = flip3(s.joints[k]); } if (s.joints[7]) at[7] = s.joints[7];
  bones.forEach((b, i) => { const p = up[i] < 0 ? [0, 0, 0] : at[up[i]]; b.position.set(at[i][0] - p[0], at[i][1] - p[1], at[i][2] - p[2]); if (up[i] >= 0) bones[up[i]].add(b); });
  const c = new Clay(); s.body(c); const body = new SkinnedMesh(bake(c, s.cell, s.paint), skin(s.skin, s.size)); body.add(bones[0]); turn.add(body); turn.updateMatrixWorld(true);
  body.bind(new Skeleton(bones)); dress(body, s.skin, s.size, turn, fuzz);
  const top = bones[2], head = new Group(), jaw = new Group(); head.position.set(s.head[0] - at[2][0], s.head[1] - at[2][1], s.head[2] - at[2][2]); top.add(head); jaw.position.set(...s.jawAt); head.add(jaw);
  const part = (fn, cell, paint, into) => { const c = new Clay(); fn.call(s, c); const G = bake(c, cell, paint); if (into === head && s.eye) { const p = G.attributes.position, f = G.attributes.fur, [x, y, z, r] = s.eye; for (let i = 0; i < p.count; i++) f.array[i] *= clamp((Math.hypot(Math.abs(p.getX(i)) - x, p.getY(i) - y, p.getZ(i) - z) / r - 1.5) / 2); } dress(new Mesh(G, skin(s.skin, s.size * (into === head || into === jaw ? 0.62 : 1))), s.skin, s.size * 0.62, into, fuzz); };
  part(s.skull, s.fine, s.paintHead, head); part(s.jaw, s.fine, null, jaw);
  const wings = []; if (s.wing) { for (const k of [0, 1]) { const w = new Group(); if (k) w.scale.x = -1; bones[8 + k].add(w); part(s.wing, s.cell * (id === 'goose' ? 0.8 : 0.75), s.paintWing, w); wings.push(w); } }
  s.extra({ head, jaw });
  const scale = id === 'goose' ? 1.25 : 1; root.scale.setScalar(scale);
  const P = { look: 0, yaw: s.yaw, face: 0, act: 0, run: 0, t: 0, near: 0 }, side = Math.random() < 0.5 ? -1 : 1, eyeAt = new Vector3();
  const A = { id, root, head, jaw, spec: s, fuzz, tall: s.tall * scale, side, mouth: 0,
    /* g: { lift 0..1, act 0..1, run 0..1 while charging, toYou: angle from straight ahead to the player, alarm } */
    pose(g, dt) {
      P.t += dt; const t = P.t, ease = (k, v, r) => (P[k] += (v - P[k]) * Math.min(1, dt * r)); ease('look', g.lift, 14); ease('act', g.act, 7); ease('run', g.run, 8);
      const L = soft(clamp(P.look)), act = P.act, run = P.run, D = s.down, breathe = Math.sin(t * 1.9) * 0.012, idle = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.13) * 0.5;
      const body = mix(mix(s.yaw, s.yaw * 0.62, L) * side + g.toYou * 0.5, g.toYou, run); turn.rotation.y = body; const toward = Math.atan2(Math.sin(g.toYou - body), Math.cos(g.toYou - body)) * L;
      const n1 = bones[1], n2 = bones[2], two = !!s.joints[2], low = 1 - L, chew = Math.sin(t * 5.5) * 0.03 * low;
      for (const b of bones) b.rotation.set(0, 0, 0);
      const rear = (s.rear || 0) * act * (1 - run), wob = idle * 0.05;
      bones[0].rotation.x = -rear + (s.chest || 0) * low * (1 - run) + run * 0.08 * Math.sin(t * 15); bones[0].position.y = s.hip[1] * (1 - rear * 0.06) + breathe * 0.4 + run * Math.abs(Math.sin(t * 7.5)) * 0.12;
      const h1 = D[0] * low * (1 - run) + wob * 0.4, limit = (v, m) => clamp(v, -m, m), y1 = limit(toward * 0.45, 0.8);
      n1.rotation.set(h1 + rear * 0.45, y1 + low * idle * 0.12, 0); if (two) n2.rotation.set(D[1] * low * (1 - run) + wob + (id === 'goose' || id === 'nessie' ? act * -0.15 : 0), limit(toward * 0.25, 0.5), 0);
      const last = two ? (D[2] || 0) : D[1]; head.rotation.set(last * low * (1 - run) + chew + (g.down || 0) * L + rear * 0.45 - L * wob * 0.3 - act * (id === 'croc' ? 0.38 : 0.12) - run * (id === 'croc' ? 0.3 : 0.05), toward - n1.rotation.y - (two ? n2.rotation.y : 0) + low * idle * 0.2, L * idle * 0.05);
      A.mouth = Math.max(act, run * 0.95, low * (id === 'croc' || s.two ? 0 : 0.1 * (0.5 + 0.5 * Math.sin(t * 5.5))), g.snarl || 0); jaw.rotation.x = s.gape * A.mouth;
      const w = t * (s.two ? 10 : 13);
      if (s.two) { for (const [i, k] of [[3, 1], [4, -1]]) bones[i].rotation.set(-run * 1.5 - act * (id === 'bigfoot' ? 2.5 : 0.7) + Math.sin(w) * 0.5 * run * k + low * (id === 'bigfoot' ? -0.35 : 0) + breathe, 0, k * (0.1 * L + act * 0.35)); for (const [i, k] of [[5, 1], [6, -1]]) bones[i].rotation.x = Math.sin(w) * 0.75 * run * k; if (id === 'bigfoot') bones[0].rotation.x += 0.18 * low; }
      else if (!s.wet) for (const [i, o] of [[3, 0], [4, 0.6], [5, 3], [6, 3.6]]) bones[i].rotation.set((i < 5 ? rear * (id === 'dragon' ? 0.6 : 0.35) : rear) + Math.sin(w + o) * 0.75 * run, 0, 0);
      bones[7].rotation.set(0, Math.sin(t * (id === 'tiger' ? 1.6 : 0.9)) * 0.3, 0);
      if (wings.length) { const open = Math.max(act, run * 0.9), flap = Math.sin(t * (run > 0.3 ? 12 : 5)) * 0.18 * open; wings.forEach((g, i) => { const k = i ? -1 : 1; if (id === 'goose') { g.rotation.set(0, k * -1.25 * open, k * (1.25 * open + flap * 2)); g.scale.set(k * (1 + open * 0.9), 1 + open * 0.9, 1 + open * 0.9); } else g.rotation.set(0, k * (id === 'dragon' ? 1.15 : 1.25) * (1 - open), k * flap + k * (id === 'dragon' ? 0.25 : 0) * (1 - open)); }); }
      if (s.wet) turn.position.y = Math.sin(t * 0.9) * 0.05;
      return head.getWorldPosition(eyeAt);
    },
    free() { root.traverse((m) => { if (m.isMesh && m.geometry !== ball && m.geometry !== spike) { m.geometry.dispose(); } }); },
  };
  return A;
}
const flip3 = (p) => [-p[0], p[1], p[2]];
export const KINDS = Object.keys(S);
