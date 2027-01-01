import * as THREE from './three.js?v=ce5a5f9d';
import { sound } from './sound.js?v=b4b21589';
const { random } = Math, luck = (a, b) => a + random() * (b - a);
/* ---------- the picture ---------- */
const SKY = [0xa9b8b3, 0xd9b08c, 0x7f93ad, 0xc98f86, 0x55647c, 0x8fa89a, 0x3d4a60];
const canvas = document.getElementById('view');
const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(SKY[0]); scene.fog = new THREE.Fog(SKY[0], 10, 30);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 600);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6b6f5c, 2.1), sun = new THREE.DirectionalLight(0xfff0d8, 1.7); sun.position.set(-14, 22, 8); scene.add(hemi, sun);
const mat = (color, more) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...more });
const M = { road: mat(0x3b4043), grass: mat(0x6d7f4f), rock: mat(0x7d6a58), line: mat(0xf3efe0), post: mat(0xf6f4ea), dark: mat(0x15181a), glass: mat(0x25323c), chrome: mat(0xcfd4d6), sign: mat(0xffcb05), rail: mat(0xb8bfc2), stone: mat(0x9b9284), wool: mat(0xf5f1e6), bird: mat(0xffffff, { side: THREE.DoubleSide }), sea: mat(0x2f6f78), ring: mat(0xff7a1a), skin: mat(0xe8b48c), foam: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 }), hole: new THREE.MeshBasicMaterial({ color: 0x08090a }), skid: new THREE.MeshBasicMaterial({ color: 0x101214, transparent: true, opacity: .55, polygonOffset: true, polygonOffsetFactor: -2 }) };
const box = (w, h, l, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, y, z); return b; };
const SEA = -12;
let LANE = [-2.05, 2.05], HALF = 4.7; // where the cars drive, and half the width of the road

const land = new THREE.Group(); scene.add(land); // its origin is the edge itself; forward is -z
land.add(box(120, 16, 700, M.grass, 0, -8.04, 350), box(120.2, 15, 1, M.rock, 0, -8.300, .45));
const road = box(1, .06, 700, M.road, 0, -.02, 350); land.add(road);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.sea); sea.rotation.x = -Math.PI / 2; sea.position.y = SEA; scene.add(sea);
const spread = (geo, m, n) => { const s = new THREE.InstancedMesh(geo, m, n); s.frustumCulled = false; return s; };
const dummy = new THREE.Object3D();
const put = (inst, i, x, y, z, s = 1, ry = 0, rx = 0) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(rx, ry, 0); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); };
const dashes = spread(new THREE.BoxGeometry(.16, .02, 3), M.line, 430), posts = spread(new THREE.BoxGeometry(.14, .95, .14), M.post, 116), caps = spread(new THREE.BoxGeometry(.16, .16, .16), mat(0xe2401f), 116);
const tufts = spread(new THREE.ConeGeometry(.35, .7, 5), mat(0x566a3c), 420), rocks = spread(new THREE.DodecahedronGeometry(1, 0), M.rock, 90);
land.add(dashes, posts, caps, tufts, rocks);
const grass = Array.from({ length: 420 }, (_, i) => [i % 2 ? 1 : -1, .9 + Math.random() ** 2 * 26, 1.5 + Math.random() * 520, luck(.5, 1.5), luck(0, 3)]);
function layout(n) { // the road is as wide as the cars need
  const gap = [0, 0, 4.1, 3.2, 2.7, 2.45, 2.35][n]; LANE = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap); HALF = Math.max(4.7, LANE[n - 1] + 1.6);
  road.scale.x = HALF * 2; dashes.count = 86 * (n - 1);
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < 86; i++) put(dashes, k * 86 + i, (LANE[k] + LANE[k + 1]) / 2, .02, 5 + i * 8);
  grass.forEach(([side, x, z, size, turn], i) => put(tufts, i, side * (HALF + x), .25, z, size, turn));
  for (let i = 0; i < 116; i++) { const x = (i % 2 ? 1 : -1) * (HALF + .25), z = 1 + Math.floor(i / 2) * 12; put(posts, i, x, .47, z); put(caps, i, x, .85, z); }
  for (const p of [dashes, tufts, posts, caps]) p.instanceMatrix.needsUpdate = true;
}
for (let i = 0; i < 90; i++) put(rocks, i, luck(-24, 24), luck(-12, -1), luck(-.5, .3), luck(.5, 1.500), luck(0, 3), luck(0, 3));
const props = new THREE.Group(); scene.add(props);
let birds = [];

function buildCar(color) {
  const g = new THREE.Group(), tilt = new THREE.Group(), paint = mat(color), lamp = new THREE.MeshBasicMaterial({ color: 0x5c0f0a, fog: true });
  const extrude = (pts, w, m, holes) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1 }); e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2); return new THREE.Mesh(e, m); };
  // profile: x runs from the front bumper (0) back to the tail (3.9)
  const back = (pts) => pts.map(([a, b]) => [-a, b]);
  tilt.add(extrude(back([[.05, .36], [.05, .7], [.3, .86], [1.250, .98], [3.300, 1.02], [3.780, .96], [3.850, .4]]), 1.62, paint));
  tilt.add(extrude(back([[1.150, .98], [1.800, 1.460], [3.050, 1.480], [3.550, 1.02]]), 1.36, M.glass));
  tilt.add(box(1.4, .08, 1.35, paint, 0, 1.53, 2.42));
  tilt.add(box(.3, .035, 1.28, M.line, 0, 1.58, 2.42), box(1.74, .16, .14, M.dark, 0, .42, .02), box(1.74, .16, .14, M.dark, 0, .42, 3.92), box(.56, .17, .04, M.line, 0, .62, 3.95));
  for (const x of [-.58, .58]) tilt.add(box(.36, .2, .08, new THREE.MeshBasicMaterial({ color: 0xfff6cf }), x, .66, -.02), box(.4, .2, .07, lamp, x, .82, 3.89), box(.1, .14, .2, paint, x * 1.62, 1.06, 1.35));
  const wheel = new THREE.CylinderGeometry(.34, .34, .24, 14); wheel.rotateZ(Math.PI / 2); const hub = new THREE.CylinderGeometry(.17, .17, .26, 8); hub.rotateZ(Math.PI / 2);
  g.wheels = [];
  for (const x of [-.82, .82]) for (const z of [.8, 3.1]) { const w = new THREE.Group(); w.add(new THREE.Mesh(wheel, M.dark), new THREE.Mesh(hub, M.chrome)); w.position.set(x, .34, z); g.add(w); g.wheels.push(w); }
  // the headlights' pool of light on the road, fading out ahead
  const pool = new THREE.PlaneGeometry(1, 9, 4, 6), at = pool.attributes.position, tint = [];
  for (let k = 0; k < at.count; k++) { const far = (at.getY(k) + 4.5) / 9, side = at.getX(k) * 2; at.setX(k, side * (.75 + far * 1.1)); tint.push(1, .95, .74, (1 - far) ** 1.3 * (1 - side * side)); }
  pool.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4)); pool.rotateX(-Math.PI / 2); pool.translate(0, .045, -4.6);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .3, depthWrite: false }); g.add(new THREE.Mesh(pool, glow));
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(2, 4.200), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0, .035, 1.95);
  g.pool = g.children[g.children.length - 1]; g.add(tilt, shade); g.tilt = tilt; g.lamp = lamp; g.shade = shade; g.glow = glow; g.rotation.order = 'YXZ';
  return g;
}
const COLORS = [0xd92b1c, 0x1463d6, 0xf7c31b, 0x178a4c, 0x7a3cc8, 0xf58ac0];
const buildSkid = () => { const g = new THREE.Group(); for (const x of [-.82, .82]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.22, 1), M.skid); p.rotation.x = -Math.PI / 2; p.position.set(x, .03, .5); g.add(p); } scene.add(g); return g; };
const buildFloat = (i) => { // a driver who went over, safe in a rubber ring
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(.95, .34, 8, 18), M.ring); t.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.42, 12, 10), M.skin); head.position.y = 1.15;
  const hat = new THREE.Mesh(new THREE.SphereGeometry(.46, 12, 8, 0, 7, 0, 1.5), mat(COLORS[i])); hat.position.y = 1.2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, 1, 10), mat(COLORS[i])); body.position.y = .35;
  g.arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.add(box(.17, .95, .17, M.skin, 0, .45, 0)); a.position.set(s * .42, .7, 0); g.add(a); return a; });
  g.foam = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 28), M.foam); g.foam.rotation.x = -Math.PI / 2; g.foam.position.y = .06;
  g.add(t, head, hat, body, g.foam); g.visible = false; scene.add(g); return g;
};
// one car, skid mark and swimmer for each color, made when first needed
const pool = []; let cars = [], skids = [], floats = [];
function cast(slots) {
  for (const p of pool) if (p) p.car.visible = p.skid.visible = p.float.visible = false;
  const all = slots.map((i) => { if (!pool[i]) { pool[i] = { car: buildCar(COLORS[i]), skid: buildSkid(), float: buildFloat(i) }; scene.add(pool[i].car); } return pool[i]; });
  cars = all.map((p) => p.car); skids = all.map((p) => p.skid); floats = all.map((p) => p.float);
}

function prop(kind, d) {
  const g = new THREE.Group(), rnd = round.rnd, side = rnd(0, 1) < .5 ? -1 : 1; g.position.z = -d;
  if (kind === 'sign') { const s = new THREE.Group(), p = box(1.25, 1.25, .06, M.sign); p.rotation.z = Math.PI / 4; const r = box(1.4, 1.4, .04, M.dark, 0, 0, -.03); r.rotation.z = Math.PI / 4; s.add(r, p, box(.15, .55, .05, M.dark, 0, .15, .04), box(.15, .15, .05, M.dark, 0, -.32, .04)); s.position.y = 2; g.add(s, box(.1, 2, .1, M.rail, 0, 1, -.08)); g.position.x = side * (HALF + .8); g.rotation.z = -side * .14; }
  if (kind === 'cracks') for (let k = 0; k < 5; k++) { let x = -HALF + .1, z = k * 1.5; while (x < HALF - .3) { const w = rnd(.6, 1.3), dz = rnd(-.7, .7), b = box(Math.hypot(w, dz) + .1, .012, rnd(.14, .36), M.hole, x + w / 2, .02, z + dz / 2); b.rotation.y = -Math.atan2(dz, w); g.add(b); x += w; z += dz; } }
  if (kind === 'gravel') for (let k = 0; k < 19 * HALF; k++) { const s = new THREE.Mesh(rocks.geometry, M.stone); s.scale.setScalar(rnd(.09, .26)); s.position.set(rnd(.3 - HALF, HALF - .3), .05, rnd(-4, 4)); s.rotation.set(k, k * 2, 0); g.add(s); }
  if (kind === 'rail') { g.position.x = side * (HALF + .3); for (let k = 0; k < 4; k++) g.add(box(.12, .8, .12, M.dark, 0, .4, k * 2)); g.add(box(.08, .32, 6.2, M.rail, 0, .68, 3.2)); const bent = box(.08, .32, 3.2, M.rail, side * .75, .42, -1.2); bent.rotation.set(-.3, side * .6, 0); g.add(bent); }
  if (kind === 'sheep') { g.position.x = side * (HALF + rnd(1, 2.3)); g.rotation.y = rnd(0, 6); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), M.wool); b.scale.set(.85, .8, 1.200); b.position.y = .75; g.add(b, box(.26, .34, .4, M.dark, 0, .95, -.72)); for (const x of [-.22, .22]) for (const z of [-.35, .35]) g.add(box(.1, .45, .1, M.dark, x, .22, z)); }
  if (kind === 'gulls') for (let k = 0; k < 5; k++) { const b = new THREE.Group(); b.wings = [-1, 1].map((s) => { const w = new THREE.Group(), m = box(.75, .03, .24, M.bird, s * .37, 0, 0); w.add(m); b.add(w); return w; }); b.add(box(.16, .15, .6, M.bird)); b.position.set(rnd(-HALF, HALF), .16, rnd(-3, 3)); b.go = [rnd(-3, 3), rnd(3.5, 5.5), rnd(-6, 1)]; b.at = d; b.t = 0; g.add(b); birds.push(b); }
  props.add(g);
}

let round, view = { mode: 'chase', mix: 0 }, sight = 16;
let laid = 0;
function stage(r, slots = [0, 1]) {
  round = r; cast(slots); if (laid !== slots.length) layout(laid = slots.length);
  land.position.z = sea.position.z = -r.edge;
  props.traverse((o) => { if (o.isMesh && o.geometry !== rocks.geometry) o.geometry.dispose(); });
  props.clear(); birds = [];
  for (const h of r.hints) prop(h.kind, h.d);
  const c = SKY[(r.n - 1) % SKY.length], night = c === 0x3d4a60 || c === 0x55647c;
  scene.background.set(c); scene.fog.color.set(c); hemi.intensity = night ? 1.2 : 2.1; sun.intensity = night ? .7 : 1.7;
  sight = r.sight; view = { mode: 'chase', mix: 0 };
  cars.forEach((g, i) => { g.position.set(LANE[i], 0, 0); g.rotation.set(0, 0, 0); g.tilt.rotation.set(0, 0, 0); g.visible = true; g.shade.visible = g.pool.visible = true; g.glow.opacity = night ? .8 : .3; g.lamp.color.set(0x5c0f0a); skids[i].visible = floats[i].visible = false; });
}
let W = 0, H = 0;
function size() { const w = innerWidth, h = innerHeight; if (!w || !h) return; W = w; H = h; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
const A = new THREE.Vector3(), B = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
function shoot(front, dt, span, fell) {
  const D = Math.min(HALF * 3.6, Math.max(8.5, (LANE[LANE.length - 1] + 1.85) / (.5206 * cam.aspect)));
  eye.set(0, 2.2 + D * .2, -(front - D)); aim.set(0, .2, -(front + 2.5));
  let near = D + .5, far = D + sight;
  if (view.mode === 'reveal') {
    view.mix = Math.min(1, view.mix + dt / 1.5); const k = view.mix * view.mix * (3 - 2 * view.mix), tall = cam.aspect < 1, wide = tall ? 1 : .8, big = tall ? HALF / 4.7 : 1;
    if (fell) { A.set(6, 15 * big, -(round.edge + 41 * big)); B.set(0, -10, -(round.edge + 1)); } else { A.set(5, (8 + span * .36) * wide * big, -(round.edge + (13 + span * .25) * big)); B.set(0, tall ? -3 - span * .08 : -3, -(round.edge - span * .3)); }
    // the picture cuts through white fog halfway, so the camera never flies through a car
    if (k > .5) { eye.copy(A); aim.copy(B); near = 40 * (k - .5) * 2; far = 30 + 260 * (k - .5) * 2; } else { near *= 1 - k * 2; far = near + 1 + (far - near) * (1 - k * 2); }
  }
  scene.fog.near = near; scene.fog.far = far; cam.position.copy(eye); cam.lookAt(aim);
}
function moveBirds(front, dt, loud) {
  for (const b of birds) { if (!b.t && front < b.at - 20) continue; if (!b.t && b === birds.find((o) => o.at === b.at) && loud) sound.gulls(); b.t += dt; if (b.t > 4) { b.visible = false; continue; } b.position.x += b.go[0] * dt; b.position.y += b.go[1] * dt; b.position.z += b.go[2] * dt; b.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(b.t * 17) * .8; }); }
}

// where a point of the world is on the screen
const spot = (x, y, z) => { A.set(x, y, z).project(cam); return { x: (A.x + 1) / 2 * W, y: (1 - A.y) / 2 * H }; };
const paint = () => gl.render(scene, cam);
export { stage, size, shoot, moveBirds, spot, paint, cars, skids, floats, view, W, H, SEA, LANE, COLORS };
