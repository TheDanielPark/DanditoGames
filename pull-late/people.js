/* Pull Late: the skydiver, the parachute, the plane, geese, bats, wreckage and dust. */
import * as T from './three.js?v=14dc3b25';
import { U, solid, shade, puffs, PUFF } from './shaders.js?v=a7001b19';
import { paintGeo, at, join } from './land.js?v=5092a7cb';
const box = (w, h, d, c, ...p) => paintGeo(at(new T.BoxGeometry(w, h, d), ...p), c);
const tube = (r0, r1, l, c, ...p) => paintGeo(at(new T.CylinderGeometry(r0, r1, l, 12), ...p), c);
const ball = (r, c, x, y, z, s = 1) => paintGeo(at(new T.SphereGeometry(r, 18, 12), x, y, z, 0, 0, 0, s), c);
const pill = (r, l, c, ...p) => paintGeo(at(new T.CapsuleGeometry(r, l, 5, 12), ...p), c);
const RED = '#ff4a1c', CREAM = '#fff3e2', NAVY = '#1b2a5c', DARK = '#161a24', GOLD = '#ffc531';
const mix = (a, b, f) => a + (b - a) * f;

/* Built standing up, facing -z. Falling, the whole body is laid flat on its belly with the head up the screen */
export class Diver {
  constructor(scene) {
    this.mat = solid({ shine: 0.55, clear: true }); this.dark = shade(); this.group = new T.Group(); this.group.scale.setScalar(1.22); this.body = new T.Group(); this.group.add(this.body); scene.add(this.group);
    this.ghost = new T.Group(); this.ghost.matrixAutoUpdate = false; scene.add(this.ghost); this.pairs = [];
    const bone = (parent, geo, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); if (geo) { const m = new T.Mesh(geo, this.mat); m.frustumCulled = false; g.add(m); const s = new T.Mesh(geo, this.dark); s.matrixAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 2; this.ghost.add(s); this.pairs.push([m, s]); } parent.add(g); return g; };
    this.torso = bone(this.body, join([
      pill(0.2, 0.26, RED, 0, 0.26, 0, 0, 0, 0, [1.12, 1, 0.8]), pill(0.18, 0.08, NAVY, 0, 0.02, 0, 0, 0, 0, [1.08, 1, 0.85]), ball(0.13, CREAM, 0.17, 0.46, 0), ball(0.13, CREAM, -0.17, 0.46, 0),
      box(0.34, 0.5, 0.15, CREAM, 0, 0.27, 0.2), box(0.26, 0.16, 0.05, RED, 0, 0.4, 0.29), box(0.26, 0.2, 0.05, NAVY, 0, 0.16, 0.29), box(0.05, 0.05, 0.05, GOLD, 0, 0.29, 0.3), box(0.06, 0.5, 0.36, DARK, 0.13, 0.28, 0.02), box(0.06, 0.5, 0.36, DARK, -0.13, 0.28, 0.02), box(0.4, 0.05, 0.34, DARK, 0, 0.12, 0),
      paintGeo(at(new T.TorusGeometry(0.05, 0.016, 6, 12), 0.2, 0.2, -0.14), '#ff2a10')]), 0, 0, 0);
    this.head = bone(this.torso, join([ball(0.165, GOLD, 0, 0.13, 0, [1, 1.08, 1.1]), box(0.07, 0.3, 0.34, RED, 0, 0.16, 0.02), ball(0.14, '#20304f', 0, 0.12, -0.06, [1.02, 0.7, 0.95]), tube(0.075, 0.08, 0.1, RED, 0, -0.03, 0)]), 0, 0.6, 0);
    this.arms = [-1, 1].map((s) => { const u = bone(this.torso, join([pill(0.072, 0.2, RED, 0, -0.14, 0), tube(0.078, 0.078, 0.05, CREAM, 0, -0.2, 0)]), s * 0.24, 0.46, 0), f = bone(u, join([pill(0.06, 0.18, NAVY, 0, -0.12, 0), ball(0.075, DARK, 0, -0.29, 0, [0.9, 1.2, 0.7]), ...(s < 0 ? [box(0.13, 0.06, 0.13, CREAM, 0, -0.2, 0), box(0.09, 0.05, 0.02, GOLD, 0, -0.2, 0.07)] : [])]), 0, -0.3, 0); return { u, f, s }; });
    this.legs = [-1, 1].map((s) => { const u = bone(this.body, join([pill(0.1, 0.26, NAVY, 0, -0.19, 0), box(0.05, 0.34, 0.19, RED, s * 0.06, -0.2, 0)]), s * 0.11, -0.05, 0), f = bone(u, join([pill(0.075, 0.24, NAVY, 0, -0.17, 0), box(0.12, 0.09, 0.27, CREAM, 0, -0.38, -0.04), box(0.125, 0.04, 0.28, DARK, 0, -0.43, -0.04)]), 0, -0.42, 0); return { u, f, s }; });
  }
  /* fall 0: hanging or standing, 1: flat in the wind. hang: arms up on the lines */
  pose(t, fall, hang, wind, lean) {
    const w = (f, p) => Math.sin(t * f + p) * wind;
    for (const { u, f, s } of this.arms) {
      const q = s * 1.7;
      u.rotation.set(mix(mix(0.1, 0.45 + w(23, q) * 0.05, fall), -0.25, hang), 0, s * mix(mix(0.25, 1.62 + w(19, q) * 0.05 - lean.x * s * 0.3, fall), 2.72, hang));
      f.rotation.set(mix(mix(-0.25, 0.25 + w(27, q) * 0.07, fall), 0.1, hang), 0, s * mix(mix(0, 1.18 + w(31, q + 1) * 0.06, fall), 0.25, hang));
    }
    for (const { u, f, s } of this.legs) { const q = s * 2.3; u.rotation.set(mix(Math.sin(t * 2 + q) * 0.12 * hang, -0.22 + w(21, q) * 0.04 + lean.z * 0.2, fall), 0, s * mix(0.07, 0.4 + w(17, q) * 0.03, fall)); f.rotation.set(mix(0.12 + 0.1 * hang, 0.95 + w(25, q) * 0.09, fall), 0, 0); }
    this.head.rotation.set(mix(-0.2 * hang, 0.42, fall), lean.x * -0.3 * fall, 0); this.torso.rotation.set(mix(0, 0.1, fall), 0, 0);
  }
  /* the same body, squashed flat along the sun onto the ground */
  shadow(ground, k, j) {
    this.ghost.visible = k > 0.02 && this.group.visible; if (!this.ghost.visible) return;
    const s = U.uSun.value, m = this.flat || (this.flat = new T.Matrix4()); m.set(1, -s.x / s.y, 0, (ground * s.x) / s.y, 0, 0.001, 0, ground + 0.12, 0, -s.z / s.y, 1, (ground * s.z) / s.y, 0, 0, 0, 1);
    const e = 1 + Math.max(0, j.y - ground) / 70, cx = j.x - (s.x / s.y) * (j.y - ground), cz = j.z - (s.z / s.y) * (j.y - ground); m.premultiply((this.grow ||= new T.Matrix4()).set(e, 0, 0, cx * (1 - e), 0, 1, 0, 0, 0, 0, e, cz * (1 - e), 0, 0, 0, 1));
    this.dark.uniforms.k.value = k; this.group.updateMatrixWorld(true); for (const [a, b] of this.pairs) b.matrix.multiplyMatrices(m, a.matrixWorld); this.ghost.matrixWorldNeedsUpdate = true;
  }
}

/* A square parachute of nine cells. open goes from a streamer to full */
export class Canopy {
  constructor(scene) {
    const X = 54, Z = 9, n = (X + 1) * (Z + 1), g = (this.g = new T.BufferGeometry()), idx = [], col = new Float32Array(n * 6), c = new T.Color(); this.X = X; this.Z = Z;
    const band = [RED, CREAM, RED, CREAM, GOLD, CREAM, RED, CREAM, RED];
    for (let j = 0; j <= Z; j++) for (let i = 0; i <= X; i++) { const k = j * (X + 1) + i; c.set(band[Math.min(8, Math.floor((i / X) * 9 - 1e-6 < 0 ? 0 : (i / X) * 9 - 1e-6))]).multiplyScalar(j === 0 ? 0.55 : 1); c.toArray(col, k * 3); c.multiplyScalar(0.72).toArray(col, (k + n) * 3); if (i < X && j < Z) { idx.push(k, k + X + 1, k + 1, k + 1, k + X + 1, k + X + 2); const b = k + n; idx.push(b, b + 1, b + X + 1, b + 1, b + X + 2, b + X + 1); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, solid({ shine: 0.2, side: T.DoubleSide, glow: 0.1, clear: true })); this.mesh.frustumCulled = false;
    this.lg = new T.BufferGeometry(); this.lg.setAttribute('position', new T.BufferAttribute(new Float32Array(40 * 6), 3)); this.lines = new T.LineSegments(this.lg, new T.ShaderMaterial({ transparent: true, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.95,.95,.92,.55); }' })); this.lines.frustumCulled = false;
    this.group = new T.Group(); this.group.add(this.mesh, this.lines); scene.add(this.group);
  }
  shape(o, t) {
    const { X, Z } = this, n = (X + 1) * (Z + 1), p = this.g.attributes.position.array, full = o * o * (3 - 2 * o), span = mix(0.5, 5.2, Math.pow(full, 1.4)), chord = mix(0.5, 3.3, Math.pow(full, 0.8)), up = mix(2.4, 7.2, Math.min(1, o * 2.6)), shake = (1 - o) * 0.5 + 0.02;
    for (let j = 0; j <= Z; j++) for (let i = 0; i <= X; i++) { const u = (i / X) * 2 - 1, v = j / Z, k = (j * (X + 1) + i) * 3, a = u * mix(0.3, 0.92, full), cell = Math.abs(Math.sin((i / X) * 9 * Math.PI)), thick = Math.pow(1 - v, 0.6) * (0.5 * full + 0.06) * (v === 0 ? 0.6 : 1), wob = Math.sin(t * 34 + u * 9 + v * 5) * shake;
      const x = (Math.sin(a) * span) / Math.sin(0.92), y = up + (Math.cos(a) - 1) * span * 0.75 + wob * 0.6, z = (v - 0.35) * chord + wob * 0.4, bulge = cell * 0.17 * full;
      p[k] = x; p[k + 1] = y + thick + bulge - v * 0.35 * full; p[k + 2] = z; p[k + n * 3] = x; p[k + n * 3 + 1] = y - bulge * 0.4 - v * 0.35 * full; p[k + n * 3 + 2] = z; }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
    const l = this.lg.attributes.position.array; let q = 0; for (let i = 0; i <= 9; i++) for (const j of [1, 6]) { const k = (n + j * (X + 1) + Math.round((i / 9) * X)) * 3, s = i < 5 ? -1 : 1; l.set([p[k], p[k + 1], p[k + 2], s * 0.26, 0.95, j === 1 ? -0.06 : 0.1], q); q += 6; } this.lg.setDrawRange(0, q / 3); this.lg.attributes.position.needsUpdate = true;
  }
}

export function plane() {
  const g = new T.Group(), body = join([
    paintGeo(at(new T.CylinderGeometry(1.15, 1.15, 8, 20), 0, 0, 0, Math.PI / 2, 0, 0), CREAM), paintGeo(at(new T.SphereGeometry(1.15, 20, 12), 0, 0, -4, 0, 0, 0, [1, 1, 1.5]), CREAM), paintGeo(at(new T.CylinderGeometry(1.15, 0.35, 5.4, 20), 0, 0, 6.68, -Math.PI / 2, 0, 0), CREAM),
    box(0.06, 0.34, 9, RED, 1.14, -0.15, 0), box(0.06, 0.34, 9, RED, -1.14, -0.15, 0), box(17, 0.22, 2, CREAM, 0, 1.25, -0.8), box(2.4, 0.24, 2.02, RED, 7.6, 1.25, -0.8), box(2.4, 0.24, 2.02, RED, -7.6, 1.25, -0.8), box(6, 0.16, 1.3, CREAM, 0, 1, 8.7), box(0.18, 2.6, 1.7, RED, 0, 1.9, 8.8), box(1.7, 0.6, 0.6, '#23304a', 0, 0.55, -4.7),
    ...[-2.9, 2.9].map((x) => paintGeo(at(new T.CapsuleGeometry(0.42, 1.9, 5, 14), x, 1, -1.4, Math.PI / 2, 0, 0), NAVY)), box(0.05, 1.5, 1.5, '#0e1220', 1.15, -0.1, 1.4), ...[-2, -0.8, 0.4].map((z) => box(0.05, 0.4, 0.5, '#23304a', 1.15, 0.35, z)), ...[-1, 1].map((s) => tube(0.3, 0.3, 0.2, DARK, s * 1.1, -1.5, 0.5, 0, 0, Math.PI / 2))]);
  g.add(new T.Mesh(body, solid({ shine: 0.4 }))); const m = solid({ shine: 0.2 }); g.props = [-2.9, 2.9].map((x) => { const p = new T.Mesh(join([box(0.16, 2.5, 0.05, DARK, 0, 0, 0), box(2.5, 0.16, 0.05, DARK, 0, 0, 0), ball(0.2, RED, 0, 0, 0)]), m); p.position.set(x, 1, -2.85); g.add(p); return p; });
  g.traverse((o) => { o.frustumCulled = false; }); return g;
}
export function balloon() { const g = new T.Group(); g.add(new T.Mesh(join([paintGeo(at(new T.SphereGeometry(26, 32, 20), 0, 62, 0, 0, 0, 0, [1, 1.12, 1]), '#e8eef6'), paintGeo(at(new T.ConeGeometry(16, 26, 24, 1, true), 0, 30, 0, Math.PI, 0, 0), '#cfd8e6'), tube(0.08, 0.08, 18, DARK, 0, 9, 0), pill(1.5, 1.6, CREAM, 0, 0.6, 0), box(1.3, 1.8, 0.2, '#0e1220', 0, 0.4, 1.46), box(3.4, 0.2, 2, RED, 0, -0.95, 1.2), box(3.1, 0.3, 0.3, RED, 0, 1.6, 1.3)]), solid({ shine: 0.5 }))); g.traverse((o) => { o.frustumCulled = false; }); return g; }

const goose = () => join([ball(0.3, '#e9e4d8', 0, 0, 0, [0.8, 0.75, 1.9]), pill(0.08, 0.6, '#2a241e', 0, 0.08, -0.85, Math.PI / 2, 0, 0), ball(0.12, '#2a241e', 0, 0.1, -1.28, [0.9, 0.9, 1.3]), paintGeo(at(new T.ConeGeometry(0.06, 0.2, 6), 0, 0.08, -1.5, -Math.PI / 2, 0, 0), '#e08a2a'), box(1.15, 0.05, 0.55, '#9a8468', 0.72, 0.05, -0.05, 0, -0.12), box(1.15, 0.05, 0.55, '#9a8468', -0.72, 0.05, -0.05, 0, 0.12), box(0.7, 0.04, 0.4, '#4a3d30', 1.5, 0.05, 0.08, 0, -0.35), box(0.7, 0.04, 0.4, '#4a3d30', -1.5, 0.05, 0.08, 0, 0.35), box(0.3, 0.04, 0.4, '#3a3028', 0, 0.02, 0.65)]);
const bat = () => join([ball(0.24, '#3a2c34', 0, 0, 0, [0.8, 0.8, 1.4]), ...[-1, 1].flatMap((s) => [box(0.9, 0.04, 0.7, '#5a3c48', s * 0.55, 0.03, 0, 0, s * -0.2), box(0.7, 0.04, 0.45, '#46303a', s * 1.2, 0.03, 0.12, 0, s * -0.45), paintGeo(at(new T.ConeGeometry(0.07, 0.2, 5), s * 0.09, 0.22, -0.25), '#5a3c48')])]);
const JUNK = [
  () => join([box(2, 1.5, 1.5, '#b98a52'), box(2.08, 0.2, 1.58, '#7a5630', 0, 0.55, 0), box(2.08, 0.2, 1.58, '#7a5630', 0, -0.55, 0), box(0.2, 1.52, 1.58, '#7a5630', 0.9, 0, 0), box(0.2, 1.52, 1.58, '#7a5630', -0.9, 0, 0)]),
  () => join([box(1.1, 0.8, 0.36, '#c8372a'), box(1.12, 0.1, 0.38, CREAM, 0, 0.15, 0), box(0.4, 0.12, 0.1, DARK, 0, 0.46, 0)]),
  () => join([box(0.9, 0.2, 0.9, NAVY), box(0.9, 1.1, 0.2, NAVY, 0, 0.55, 0.45, -0.15), box(0.7, 0.3, 0.12, CREAM, 0, 1.15, 0.55, -0.15), box(0.1, 0.4, 0.7, '#8a90a0', 0.42, -0.25, 0), box(0.1, 0.4, 0.7, '#8a90a0', -0.42, -0.25, 0)]),
  () => join([box(5, 0.24, 2, CREAM), box(1.6, 0.26, 2.02, RED, 1.8, 0, 0), box(0.4, 0.3, 1.4, '#5a6270', -2.5, 0, 0.2)]),
];
/* everything in the air that can hit you, plus puffs of dust, feathers, snow and smoke */
export class Air {
  constructor(scene) {
    const flap = 'if(abs(p.x)>.0){}', wing = (amp) => solid({ side: T.DoubleSide, vert: `{ float f=uTime*FR+instanceMatrix[3].z*1.7+instanceMatrix[3].y; vec3 l=position; l.y+=pow(abs(l.x),1.35)*sin(f)*${amp}; p=instanceMatrix*vec4(l,1.); }`, pars: 'uniform float uTime; ' });
    const mk = (geo, fr, amp, n) => { const m = new T.InstancedMesh(geo, wing(amp), n); m.material.vertexShader = m.material.vertexShader.replace('FR', fr); m.frustumCulled = false; scene.add(m); return m; };
    this.geese = mk(goose(), '9.', '.42', 60); this.bats = mk(bat(), '17.', '.6', 60);
    this.junk = JUNK.map((f) => { const m = new T.InstancedMesh(f(), solid({ shine: 0.2 }), 10); m.frustumCulled = false; scene.add(m); return m; });
    this.puff = puffs(110, PUFF); this.puff.renderOrder = 10; scene.add(this.puff); this.bits = []; this.o = new T.Object3D();
  }
  draw(j, t) {
    const o = this.o; let g = 0, b = 0; const n = [0, 0, 0, 0];
    if (j) {
      for (const f of j.flocks) for (const e of f.birds) { if (e.px === undefined) continue; o.position.set(e.px, e.y + Math.sin(t * 2 + e.px) * 0.3 - (e.done ? 0 : 0), e.pz); o.rotation.set(0, e.head, 0); o.scale.setScalar(e.done ? 0.001 : e.bat ? 1.15 : 1.1); o.updateMatrix(); e.bat ? this.bats.setMatrixAt(b++, o.matrix) : this.geese.setMatrixAt(g++, o.matrix); }
      for (const e of j.junk) if (e.on && n[e.kind] < 10 && e.py > j.y - 160 && e.py < j.y + 60) { o.position.set(e.x, e.py, e.z); o.rotation.set(t * 1.7 + e.turn, t * 1.1 + e.turn, e.turn); o.scale.setScalar(Math.min(1, (j.t - e.born) * 2.5) * 1.05); o.updateMatrix(); this.junk[e.kind].setMatrixAt(n[e.kind]++, o.matrix); }
    }
    this.geese.count = g; this.bats.count = b; this.geese.instanceMatrix.needsUpdate = this.bats.instanceMatrix.needsUpdate = true; this.geese.visible = g > 0; this.bats.visible = b > 0;
    this.junk.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
  burst(n, p, col, o = {}) { const c = new T.Color(col), up = o.up ?? 4, out = o.out ?? 5; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(); if (this.bits.length > 109) this.bits.shift(); this.bits.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * out * r, vz: Math.sin(a) * out * r, vy: up * (0.3 + Math.random()), s: (o.size ?? 1) * (0.6 + Math.random() * 0.8), grow: o.grow ?? 2, t: 0, life: (o.life ?? 1.2) * (0.6 + 0.6 * Math.random()), g: o.g ?? 3, drag: o.drag ?? 2, turn: Math.random() * 6, a: o.a ?? 0.8, c, thin: o.thin ?? 1 }); } }
  step(dt) {
    const m = this.puff, o = this.o; this.bits = this.bits.filter((b) => (b.t += dt) < b.life); let i = 0; o.rotation.set(0, 0, 0);
    for (const b of this.bits) { const d = Math.exp(-b.drag * dt); b.vx *= d; b.vz *= d; b.vy = b.vy * d - b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.s += b.grow * dt; o.position.set(b.x, b.y, b.z); o.scale.setScalar(b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.q.set([b.turn + b.t, b.thin, 0, 0], i * 4); m.tint.set([b.c.r, b.c.g, b.c.b, b.a * (1 - b.t / b.life)], i * 4); i++; }
    m.count = i; m.visible = i > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.q.needsUpdate = m.geometry.attributes.tint.needsUpdate = true;
  }
}
/* what is left after a crash: a hole in the shape of the diver, and one arm that comes out with a thumb up */
export class Hole {
  constructor(scene) {
    const parts = [pill(0.24, 0.5, '#ffffff', 0, 0, 0, Math.PI / 2, 0, 0), ball(0.2, '#ffffff', 0, 0, -0.68)]; for (const s of [-1, 1]) parts.push(pill(0.1, 0.5, '#ffffff', s * 0.48, 0, -0.35, 0, 0, Math.PI / 2), pill(0.09, 0.4, '#ffffff', s * 0.8, 0, -0.62, Math.PI / 2, 0, 0), pill(0.12, 0.8, '#ffffff', s * 0.3, 0, 0.72, Math.PI / 2, 0, s * -0.3));
    const g = join(parts); this.mat = shade({ test: false }); this.mesh = new T.Mesh(g, this.mat); this.mesh.scale.set(1.5, 0.004, 1.5); this.mesh.renderOrder = 2; this.mesh.frustumCulled = false;
    this.arm = new T.Mesh(join([pill(0.075, 0.42, NAVY, 0, 0.2, 0), ball(0.1, DARK, 0, 0.56, 0, [1, 1, 0.8]), pill(0.034, 0.1, DARK, 0.02, 0.71, 0), box(0.16, 0.05, 0.16, CREAM, 0, 0.42, 0)]), solid({ shine: 0.4 })); this.arm.scale.setScalar(1.45); this.arm.frustumCulled = false; scene.add(this.mesh, this.arm); this.hide();
  }
  hide() { this.mesh.visible = this.arm.visible = false; this.t = -1; }
  show(x, y, z, col) { this.mesh.position.set(x, y + 0.06, z); this.mat.uniforms.dark.value.set(col).multiplyScalar(0.12); this.mesh.visible = true; this.at = [x + 1.2, y, z - 0.9]; this.t = 0; }
  step(dt) { if (this.t < 0) return; this.t += dt; const k = Math.max(0, Math.min(1, (this.t - 1.1) / 0.35)), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; this.arm.visible = k > 0; this.arm.position.set(this.at[0], this.at[1] - 1.2 + 1.15 * e, this.at[2]); this.arm.rotation.set(0, 0, Math.sin(this.t * 9) * 0.12 * Math.max(0, 1 - (this.t - 1.4))); }
}
