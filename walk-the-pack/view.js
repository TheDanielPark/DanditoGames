/* The picture. It only reads the game (engine.js), it never changes it. The world is mirrored once, so that +x is right when you look along the path */
import * as T from './three.js?v=05840e64';
import { body } from './rig.js?v=c9feaa30';
import { Kit, LOOK, PIECE, ZONE, PROP, Sky, drop, street, warmAll, wind, zoneAt } from './world.js?v=6d1079de';
import { TUNE, DOGS } from './engine.js?v=6ac0140a';

export const LEAD = { sydney: '#ff5a4a', biscuit: '#2f8cff', pickle: '#4cc552', moose: '#b06bff', turbo: '#ffc81e', duchess: '#ff5fb8', noodle: '#18cfc0' };
const BIG = { sydney: 1.3, biscuit: 1.4, pickle: 1.6, moose: 1.18, turbo: 1.5, duchess: 1.4, noodle: 1.35 }; // a little larger than life, so you can tell them apart
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const SEG = 9, LEGS = 6, MAXV = 7 * SEG * LEGS * 2; // leash ribbon: pieces per stretch, stretches per leash

/* ---------- the little bubbles over the dogs ---------- */
const ICON = {
  squirrel: (c) => { c.fillStyle = '#b5622c'; c.beginPath(); c.ellipse(60, 74, 17, 21, 0, 0, 7); c.arc(50, 48, 13, 0, 7); c.fill(); c.strokeStyle = '#d98345'; c.lineWidth = 15; c.beginPath(); c.moveTo(74, 88); c.quadraticCurveTo(98, 76, 84, 50); c.quadraticCurveTo(78, 38, 88, 32); c.stroke(); c.fillStyle = '#1b1310'; c.beginPath(); c.arc(46, 46, 2.6, 0, 7); c.fill(); },
  cat: (c) => { c.fillStyle = '#8f8d8a'; c.beginPath(); c.ellipse(64, 66, 30, 26, 0, 0, 7); c.moveTo(36, 62); c.lineTo(36, 28); c.lineTo(60, 44); c.moveTo(92, 62); c.lineTo(92, 28); c.lineTo(68, 44); c.fill(); c.fillStyle = '#1b1a18'; c.beginPath(); c.arc(53, 63, 6, 0, 7); c.arc(75, 63, 6, 0, 7); c.fill(); c.fillStyle = '#f2788c'; c.beginPath(); c.ellipse(64, 84, 6, 8, 0, 0, 7); c.fill(); },
  food: (c) => { c.lineCap = 'round'; c.strokeStyle = '#e8b25e'; c.lineWidth = 28; c.beginPath(); c.moveTo(42, 70); c.lineTo(86, 56); c.stroke(); c.strokeStyle = '#b6452c'; c.lineWidth = 15; c.beginPath(); c.moveTo(34, 68); c.lineTo(94, 49); c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.moveTo(42, 66); for (let i = 1; i < 6; i++) c.lineTo(42 + i * 9, 66 - i * 3 + (i % 2 ? -5 : 4)); c.stroke(); },
  person: (c) => heart(c, '#ff5d7c'), good: (c) => heart(c, '#ff5d7c'),
  sniff: (c) => { c.fillStyle = '#2a211e'; c.beginPath(); c.ellipse(64, 56, 24, 17, 0, 0, 7); c.fill(); c.fillStyle = '#6d5b54'; c.beginPath(); c.ellipse(55, 50, 7, 4, -0.4, 0, 7); c.fill(); c.strokeStyle = '#7bb7d9'; c.lineWidth = 5; c.lineCap = 'round'; for (const x of [46, 64, 82]) { c.beginPath(); c.moveTo(x, 80); c.quadraticCurveTo(x + 6, 86, x, 92); c.stroke(); } },
  sit: (c) => { c.fillStyle = '#5a6276'; c.font = '900 50px Title'; c.textAlign = 'center'; c.fillText('Zz', 64, 80); },
  knot: (c) => { c.lineWidth = 9; c.lineCap = 'round'; for (const [col, s] of [['#2f8cff', 1], ['#e5342b', -1]]) { c.strokeStyle = col; c.beginPath(); c.moveTo(64 - 32 * s, 90); c.bezierCurveTo(64 + 46 * s, 74, 64 + 36 * s, 30, 64, 40); c.bezierCurveTo(64 - 32 * s, 48, 64 - 20 * s, 74, 64 + 30 * s, 88); c.stroke(); } },
  caught: (c) => { c.fillStyle = '#e5342b'; c.beginPath(); c.roundRect(56, 28, 16, 42, 8); c.arc(64, 86, 9, 0, 7); c.fill(); },
};
const heart = (c, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(64, 92); c.bezierCurveTo(12, 60, 34, 20, 64, 46); c.bezierCurveTo(94, 20, 116, 60, 64, 92); c.fill(); };


/* ---------- bodies ---------- */
const flat = new T.MeshStandardMaterial({ vertexColors: false, roughness: 0.5 });
function dog(id, layers) {
  const o = new T.Group(), b = body(id, { layers }), m = b.meta, B = b.bones, s = BIG[id]; b.scale.setScalar(s); o.add(b);
  const c = new T.Mesh(new T.TorusGeometry(m.nr + 0.012, 0.014, 8, 26), Object.assign(flat.clone(), { color: new T.Color(LEAD[id]) })); c.position.set(0, m.neck[0] - m.H - 0.03, m.neck[1] - m.L * 0.72); c.rotation.x = Math.PI / 2 - 0.55; c.scale.z = 2; c.castShadow = true; B.neck.add(c);
  return Object.assign(o, { b, B, H: m.H, L: m.L, by: B.body.position.y, top: m.top * s, collar: [0, m.neck[0] - m.H - 0.03 + m.nr * 0.8, m.neck[1] - m.L * 0.72 - m.nr * 0.5], ph: 0, sit: 0, flap: 0 });
}
/* trot: legs move in crossed pairs, and bend while they swing forward */
function trot(B, ph, a, sit) {
  const leg = (u, l, p, front) => { const s = Math.sin(p) * a, f = Math.max(0, -Math.cos(p)) * a; B[u].rotation.x = mix(s, front ? 0.52 : -0.75, sit); if (B[l]) B[l].rotation.x = mix(f * (front ? 1.5 : 1.1), front ? 0 : 0.85, sit); };
  leg('fuL', 'flL', ph, 1); leg('huR', 'hlR', ph + 0.3, 0); leg('fuR', 'flR', ph + Math.PI, 1); leg('huL', 'hlL', ph + Math.PI + 0.3, 0);
}
function person({ top = '#e8503a', legs = '#33476b', shoe = '#f5f2ea', skin = '#d99a6c', hair = '#3a241a', trim = '#ffffff', style = 'Short', cap } = {}) {
  const o = body('person', { tint: { '#ff0000': top, '#0000ff': legs, '#ffff00': shoe, '#00ff00': skin, '#ff00ff': hair, '#00ffff': trim } }), put = (id, tint) => { const h = body(id, { tint }); h.position.set(0, -1.45, 0); o.bones.head.add(h); };
  put('hair' + style, { '#ff00ff': hair, '#ff0000': top }); if (cap) put('cap', { '#ff0000': cap, '#00ffff': '#ffffff' }); return o;
}
function stride(B, ph, a) { for (const [S, p] of [['L', ph], ['R', ph + Math.PI]]) { B['ul' + S].rotation.x = Math.sin(p) * a; B['ll' + S].rotation.x = Math.max(0, -Math.cos(p)) * a * 1.5 + 0.05; } }
const OWN = { moose: { top: '#4a7a5c', legs: '#4a4038', skin: '#8a5a3c', hair: '#1a1210' }, turbo: { top: '#e8b030', legs: '#2f4a7d', skin: '#eebb92', hair: '#a8482a', style: 'Pony' }, duchess: { top: '#a8487a', legs: '#2b2b36', skin: '#f0c8a8', hair: '#d8d4cc', style: 'Bun' }, noodle: { top: '#3a8fb0', legs: '#5a5048', skin: '#c98a5e', hair: '#241611', style: 'Long' } };
const stocked = {}, stock = (k, f) => (stocked[k] ||= f()).clone();
const MAKE = {
  owner: (t) => { const o = person(OWN[t.dog.id]); o.rotation.y = Math.PI / 2; return o; },
  pole: (t, zone) => stock('pole' + zone, () => PROP.pole(zone)), tree: (t, zone) => stock('tree' + (t.id % 4) + (zone === 2), () => PROP.tree(t.id % 4, zone)), bin: () => stock('bin', PROP.bin), treat: () => stock('treat', PROP.treat),
  hydrant: () => body('hydrant'),
  stroller() { const w = new T.Group(), s = body('stroller'), p = person({ top: '#f0c04a', legs: '#3b4a5e', skin: '#b87a50', hair: '#2b1a14', style: 'Pony' }); s.rotation.y = p.rotation.y = Math.PI; p.position.z = 0.98; w.add(s, p); for (const S of ['L', 'R']) { p.bones['ua' + S].rotation.x = -0.75; p.bones['la' + S].rotation.x = -0.35; } return Object.assign(w, { who: p }); },
  cart() { const w = stock('cart', PROP.cart), p = person({ top: '#fbf7ee', legs: '#40434c', skin: '#dca57a', hair: '#201612', cap: '#d8281f' }); p.rotation.y = Math.PI; p.position.z = 0.9; w.add(p); return Object.assign(w, { who: p }); },
  squirrel() { const o = body('squirrel', { layers: 6 }), w = new T.Group(); o.scale.setScalar(1.9); w.add(o); return Object.assign(w, { b: o }); },
  cat() { const o = body('cat', { layers: 8 }), w = new T.Group(); o.scale.setScalar(1.55); w.add(o); return Object.assign(w, { b: o, B: o.bones, sit: 1 }); },
  skater() { const w = new T.Group(), p = person({ top: '#7a4fd0', legs: '#2f3340', skin: '#eebb92', hair: '#e0b04a', cap: '#1fb58f', shoe: '#ff6b4a' }), b = body('board'); w.add(p, b); p.bones.uaL.rotation.z = -1.1; p.bones.uaR.rotation.z = 1.1; return Object.assign(w, { who: p, board: b }); },
};
const perch = () => stock('perch', PROP.perch);

const knot = () => { const k = new Kit(); k.add('plain', '#fff3d6', 0, 0, 0, 0.16, 0.16, 0.16, { s: 'ball' }); for (const [c, a, b] of [['#e5342b', 0.6, 0.4], ['#2f8cff', 1.8, 0.2], ['#ffc81e', 2.6, 1.3]]) k.add('plain', c, 0, 0, 0, 0.24, 0.24, 0.34, { s: 'ring', rx: a, ry: b }); return k.done(); };

export function View(canvas, calm) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(), world = new T.Group(), cam = new T.PerspectiveCamera(46, 1, 0.5, 100), sky = Sky(), phone = Math.min(screen.width, screen.height) < 600; world.scale.x = -1; scene.add(world, sky);
  scene.fog = new T.Fog('#ffffff', 24, 60);
  const sun = new T.DirectionalLight('#fff', 3.5), hemi = new T.HemisphereLight('#fff', '#8a8', 1.55); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1536 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.5; scene.add(sun, sun.target, hemi);
  const me = person({ top: '#f2a51c', legs: '#35507f', hair: '#4a2c1c', skin: '#dba37a', shoe: '#f7f4ee', cap: '#e5342b' }); world.add(me);
  let LAYERS = phone ? 6 : 8; const pieces = new Map(), shown = new Map(), pack = new Map(), cars = [], cols = LOOK.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, new T.Color(v)])));
  const view = { ratio: 1, drawn: 0 };

  /* all leashes in one ribbon that always faces the camera */
  const pos = new Float32Array(MAXV * 3), col = new Float32Array(MAXV * 3), idx = []; for (let i = 0; i < MAXV - 2; i += 2) idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); lg.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage)); lg.setIndex(idx);
  const ropes = new T.Mesh(lg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })); ropes.frustumCulled = false; ropes.castShadow = true; scene.add(ropes);
  const knots = Array.from({ length: 6 }, () => { const k = knot(); k.visible = false; world.add(k); return k; });
  const HOT = new T.Color('#ff1f10'), RED = Object.fromEntries(DOGS.map((d) => [d.id, new T.Color(LEAD[d.id])])), tmp = new T.Color(), v3 = new T.Vector3();

  const icons = {}; function icon(k) { return (icons[k] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.strokeStyle = '#2a211e'; g.lineWidth = 6; g.beginPath(); g.arc(64, 60, 54, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(50, 112); g.lineTo(64, 126); g.lineTo(78, 112); g.fill(); ICON[k](g); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.SpriteMaterial({ map: t, depthTest: false, fog: false }); })()); }
  function bits() { // dust, feathers and hearts would be too much: just one small puff, used for everything
    const m = new T.MeshBasicMaterial({ color: '#fff6e2', transparent: true }); const a = Array.from({ length: 14 }, () => { const s = new T.Sprite(puffMat.clone()); s.visible = false; scene.add(s); return { s, t: 9 }; }); m.dispose(); return a;
  }
  const puffMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, '#fff8e8'); r.addColorStop(0.6, '#fff8e8cc'); r.addColorStop(1, '#fff8e800'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); })();
  const puffs = bits(); let puffAt = 0, shake = 0, cx = 0, cz = 0, W = 1, H = 1, slow = 0, quick = 0, cap = 2;
  view.puff = (x, z, n = 4, y = 0.2) => { for (let i = 0; i < n; i++) { const p = puffs[puffAt++ % puffs.length], a = Math.random() * 6.3; Object.assign(p, { t: 0, x, y, z, vx: Math.sin(a) * 1.3, vz: Math.cos(a) * 1.3, vy: 0.8 + Math.random() }); } };
  view.shake = (v) => { if (!calm) shake = Math.max(shake, v); };

  view.size = () => { const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); view.ratio = Math.min(cap, devicePixelRatio || 1); gl.setPixelRatio(view.ratio); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  /* Too slow for this device? Draw it a little less sharp */
  view.pace = (ms) => { if (ms > 200) return; slow = ms > 24 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 50 && view.ratio > 0.8) { cap = Math.max(0.8, view.ratio * 0.82); slow = 0; view.size(); if (view.ratio < 1.25 && LAYERS > 4) { LAYERS = 4; for (const o of pack.values()) { world.remove(o); scene.remove(o.bub); } pack.clear(); } } };
  view.at = (x, y, z) => { v3.set(-x, y, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };

  function look(z) {
    const a = zoneAt(z), b = (a + 1) % 4, k = clamp(((z % ZONE) - ZONE + 35) / 35, 0, 1), A = cols[a], B = cols[b], u = sky.u;
    u.uHaze.value.copy(A.haze).lerp(B.haze, k); u.uSky.value.copy(A.sky).lerp(B.sky, k); u.uSun.value.copy(A.sun).lerp(B.sun, k); scene.fog.color.copy(u.uHaze.value); sun.color.copy(u.uSun.value); hemi.color.copy(A.up).lerp(B.up, k); hemi.groundColor.copy(A.down).lerp(B.down, k);
    sky.city.material.color.copy(u.uHaze.value).lerp(u.uSky.value, 0.42);
  }
  function ground(z) {
    const a = Math.floor((z - 14) / PIECE), b = Math.floor((z + 58) / PIECE); let made = 0;
    for (let n = a; n <= b; n++) if (!pieces.has(n) && (made < 1 || n < a + 5 || !pieces.size)) { const m = street(n); m.position.z = n * PIECE; for (const [x, zz, c] of m.cars) { const o = body('car', { tint: { '#ff0000': c, '#00ffff': '#c8ccd2' } }); o.position.set(x, -0.12, zz); o.rotation.y = Math.PI; m.add(o); } world.add(m); pieces.set(n, m); made++; }
    for (const [n, m] of pieces) if (n < a || n > b + 1) { world.remove(m); drop(m); pieces.delete(n); }
  }
  function pose(o, d, g, dt) {
    const B = o.B, v = Math.hypot(d.vx, d.vz), goal = d.goal?.on, e = 1 - Math.exp(-dt * 9), sitting = d.sit > 0 || (d.goal && v < 0.4 && goal.kind === 'cat') ? 1 : 0, run = clamp(v / 6, 0, 1);
    o.sit = mix(o.sit, sitting, e); o.ph += dt * (v > 0.15 ? 3.5 + v * 2.7 / Math.sqrt(o.H * 2.6) : 0); const a = clamp(v * 0.24, 0, 0.78) * (1 - o.sit); trot(B, o.ph, a, o.sit);
    const bounce = Math.abs(Math.sin(o.ph)) * (0.012 + run * 0.045) * (v > 0.2 ? 1 : 0); B.body.position.y = o.by + bounce - o.sit * o.L * 0.37; B.body.rotation.x = -o.sit * 0.52 + Math.sin(o.ph * 2) * 0.03 * run + (d.taut && v > 1 ? 0.07 : 0); B.body.rotation.z = Math.sin(o.ph) * 0.035 * (v > 0.2 ? 1 : 0); B.body.rotation.y = Math.sin(o.ph) * 0.05 * (v > 0.2 ? 1 : 0);
    const at = goal ? Math.atan2(goal.x - d.x, goal.z - d.z) - o.rotation.y : g.called === d ? Math.atan2(g.x - d.x, g.z - d.z) - o.rotation.y : Math.sin(g.t * 0.7 + d.wob * 3) * 0.35, k = clamp(Math.atan2(Math.sin(at), Math.cos(at)), -1.2, 1.2), sniff = d.goal?.type === 'sniff' && v < 0.9 ? 1 : 0;
    B.neck.rotation.y = mix(B.neck.rotation.y, k * 0.45, e); B.head.rotation.y = mix(B.head.rotation.y, k * 0.55, e); B.neck.rotation.x = mix(B.neck.rotation.x, sniff * 0.9 + o.sit * 0.3 - run * 0.1, e); B.head.rotation.x = mix(B.head.rotation.x, sniff * 0.3 + o.sit * 0.14 + (goal?.kind === 'cat' ? -0.25 : 0), e) + Math.sin(o.ph * 2) * 0.03 * run; B.head.rotation.z = Math.sin(g.t * 0.9 + d.wob) * 0.07;
    const happy = d.good > 0 || d.goal || g.called === d, w = Math.sin(g.t * (happy ? 22 : 9) + d.wob) * (happy ? 0.6 : 0.28); B.tail1.rotation.y = w; B.tail2.rotation.y = w * 0.6; B.tail1.rotation.x = d.strain > 0.5 ? 0.5 : 0;
    const flap = Math.sin(o.ph * 2 - 0.6) * (0.06 + run * 0.28) * (v > 0.2 ? 1 : 0.1); B.earL.rotation.z = -flap; B.earR.rotation.z = flap; B.earL.rotation.x = B.earR.rotation.x = run * 0.2; B.jaw.rotation.x = 0.06 + (Math.sin(g.t * 13 + d.wob) + 1) * 0.05 * (v > 1 ? 1 : 0.5);
  }
  function animals(g, dt) {
    for (const d of g.dogs) {
      let o = pack.get(d.id); if (!o) { o = dog(d.id, LAYERS); o.bub = new T.Sprite(icon('good')); o.bub.visible = false; o.bub.renderOrder = 9; scene.add(o.bub); world.add(o); pack.set(d.id, o); }
      const v = Math.hypot(d.vx, d.vz), goal = d.goal?.on, face = v > 0.5 ? Math.atan2(d.vx, d.vz) : goal ? Math.atan2(goal.x - d.x, goal.z - d.z) : 0; o.rotation.y = turn(o.rotation.y, face, 1 - Math.exp(-dt * 11)); o.position.set(d.x, 0, d.z); pose(o, d, g, dt);
      const k = g.over || d.still ? null : d.bends.length && d.taut ? 'caught' : d.knots.size ? 'knot' : d.sit > 0 ? 'sit' : d.goal ? d.goal.type : d.good > TUNE.heel - 0.9 ? 'good' : null;
      if (k && view.bubbles) { if (o.is !== k) { o.is = k; o.pop = 0; o.bub.material = icon(k); } o.pop = Math.min(1, o.pop + dt * 6); const z = view.unit * (0.62 + (d.strain > 0.5 ? Math.sin(g.t * 16) * 0.1 : 0)) * (0.5 + 0.5 * o.pop); o.bub.scale.set(z, z, 1); o.bub.position.set(-d.x, o.top + z * 0.55, d.z); o.bub.visible = true; } else { o.bub.visible = false; o.is = null; }
    }
    for (const [id, o] of pack) if (!g.dogs.some((d) => d.id === id)) { world.remove(o); scene.remove(o.bub); pack.delete(id); }
  }
  function others(g, dt) {
    const here = new Set(), e = 1 - Math.exp(-dt * 8);
    for (const t of g.things) {
      here.add(t.id); let o = shown.get(t.id);
      if (!o) { o = MAKE[t.kind](t, zoneAt(t.z)); world.add(o); shown.set(t.id, o); if (t.kind === 'cat') { const a = perch(); a.position.set(t.spot ?? t.side * 3.75, 0, t.z); world.add(a); o.extra = [a]; if (t.prowl) { const b = perch(); b.position.set(-t.side * 3.75, 0, t.z + 2.6); world.add(b); o.extra.push(b); } } }
      o.position.x = t.x; o.position.z = t.z;
      if (t.kind === 'treat') { o.position.y = 0.42 + Math.sin(g.t * 3 + t.id) * 0.07; o.rotation.y = g.t * 2.2; o.scale.setScalar(1.35); }
      else if (t.kind === 'squirrel') { o.visible = !t.wait; o.rotation.y = t.stop ? Math.PI * 0.9 : Math.sign(t.dir) * 1.35; const h = t.stop ? 0 : Math.abs(Math.sin(t.t * 15)); o.position.y = h * 0.16; o.b.bones.tail.rotation.x = t.stop ? Math.sin(t.t * 30) * 0.2 : -0.5 + h * 0.4; }
      else if (t.kind === 'cat') {
        const walk = t.down, B = o.B, off = walk && t.up === 0; o.sit = mix(o.sit, walk ? 0 : 1, e); o.position.y = t.up > 0 ? 1.05 * t.up + Math.sin(t.up * Math.PI) * 0.3 : 0; const away = Math.atan2(g.x - t.x, g.z - t.z);
        o.b.rotation.y = turn(o.b.rotation.y, walk ? -t.side * 1.4 : t.stare ?? away, e); trot(B, t.t * 11, off ? 0.6 : 0, o.sit * 0.95); B.body.position.y = 0.27 - o.sit * 0.055; B.body.rotation.x = -o.sit * 0.5; B.neck.rotation.x = o.sit * 0.25; B.head.rotation.x = o.sit * 0.28; B.head.rotation.z = Math.sin(g.t * 1.3) * 0.16; B.tail1.rotation.y = Math.sin(g.t * 2) * 0.5; B.tail2.rotation.z = Math.sin(g.t * 2.6) * 0.5;
      } else if (t.kind === 'stroller') { stride(o.who.bones, t.z * 3.6, 0.45 * (t.v ?? 1)); o.who.bones.head.rotation.x = 0.12; }
      else if (t.kind === 'skater') {
        o.visible = !t.wait; o.rotation.y = (t.back ? 0 : Math.PI) + (t.fell ? 0 : 0); const f = clamp((t.fell || 0) * 3, 0, 1), B = o.who.bones; o.who.rotation.x = f * 1.45; o.who.position.y = 0.13 + Math.sin(f * Math.PI) * 0.5 - f * 0.02; o.who.position.z = f * 0.5; o.board.rotation.z = f * 2.4; o.board.position.y = f * 0.2; o.who.rotation.z = f ? 0 : Math.sin(t.t * 2.2 + t.sway) * 0.12;
        if (!f) { const push = Math.max(0, Math.sin(t.t * 5)); B.ulL.rotation.x = -0.55; B.llL.rotation.x = 0.7; B.ulR.rotation.x = 0.1 + push * 0.5; B.llR.rotation.x = 0.35; B.chest.rotation.x = 0.2; B.uaL.rotation.z = -1.1 + push * 0.3; B.uaR.rotation.z = 1.1 - push * 0.3; }
      } else if (t.kind === 'owner') { const B = o.bones; if (t.gave) { B.uaR.rotation.set(0, 0, 2.5 + Math.sin(g.t * 10) * 0.3); B.laR.rotation.x = 0; } else { B.uaR.rotation.x = -0.7; B.laR.rotation.x = -0.5; } B.head.rotation.y = clamp(Math.atan2(g.z - t.z, 4), -0.9, 0.9) * -1; }
      else if (t.kind === 'cart') { const B = o.who.bones; B.uaL.rotation.z = -2.3 - Math.sin(g.t * 6) * 0.3; B.uaR.rotation.x = -0.6; B.laR.rotation.x = -0.7; }
    }
    // the dog that's about to join waits beside its owner
    for (const s of g.waiting) { const key = 'w' + s.id; if (s.at > g.z + 44) continue; let o = shown.get(key); if (!o) { o = dog(s.id, LAYERS); o.position.set(-2.5, 0, s.at + 0.3); o.rotation.y = 2.5; world.add(o); shown.set(key, o); o.d = { vx: 0, vz: 0, wob: 1, sit: 1, good: 1, strain: 0, x: -2.5, z: s.at + 0.3 }; } pose(o, o.d, g, dt); here.add(key); }
    for (const [id, o] of shown) if (!here.has(id)) { world.remove(o); for (const x of o.extra || []) world.remove(x); shown.delete(id); }
  }
  const pts = Array.from({ length: LEGS + 1 }, () => [0, 0, 0]);
  function leashes(g, dt) {
    let n = 0, kn = 0; me.updateMatrixWorld(true); v3.set(0.028, -0.265, 0.055).applyMatrix4(me.bones.laR.matrixWorld); const hx = -v3.x, hz = v3.z, hy = v3.y, done = new Set(), camx = -cam.position.x, width = view.unit * 0.024; for (const k of knots) k.visible = false;
    const put = (x, y, z, c, w, px, pz) => { // two corners, side by side as the camera sees it
      let dx = x - px, dz = z - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const ox = dz * w, oz = -dx * w; for (const q of [1, -1]) { const i = n * 3; pos[i] = -(x + ox * q); pos[i + 1] = y; pos[i + 2] = z + oz * q; col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; n++; }
    };
    for (const d of g.dogs) {
      const o = pack.get(d.id); if (!o) continue;
      o.updateMatrixWorld(true); v3.set(...o.collar).applyMatrix4(o.B.neck.matrixWorld); const nx = -v3.x, ny = v3.y, nz = v3.z; let m = 0; const add = (x, y, z) => { const p = pts[m++]; p[0] = x; p[1] = y; p[2] = z; };
      add(hx, hy, hz);
      if (d === g.lost) { add(hx + 0.1, 0.5, hz + 0.3); add(hx + 0.25, 0.05, hz + 0.7); }
      else {
        if (d.knots.size && !d.bends.length) { let x = 0, z = 0, c = 0; for (const e of [d, ...d.knots]) { x += e.x; z += e.z; c++; } x = mix(hx, x / c, 0.5); z = mix(hz, z / c, 0.5); add(x, 0.72, z); const key = Math.round(x * 20) + ',' + Math.round(z * 20); if (!done.has(key) && kn < knots.length) { done.add(key); const k = knots[kn++]; k.visible = true; k.position.set(x, 0.72, z); k.scale.setScalar(1 + d.strain * 0.5); k.rotation.y = g.t; } }
        for (let i = 0; i < Math.min(3, d.bends.length); i++) { const p = d.bends[i].p, A = i ? d.bends[i - 1].p : g, B = d.bends[i + 1]?.p || d, la = Math.hypot(A.x - p.x, A.z - p.z) || 1, lb = Math.hypot(B.x - p.x, B.z - p.z) || 1; let x = (A.x - p.x) / la + (B.x - p.x) / lb, z = (A.z - p.z) / la + (B.z - p.z) / lb; const l = Math.hypot(x, z) || 1, r = p.r + 0.04; add(p.x - x / l * r, 0.55, p.z - z / l * r); }
        add(nx, ny, nz);
      }
      const slack = d === g.lost ? 0 : clamp(d.L - d.len, 0, 2.4), hot = clamp(d.strain * 1.25, 0, 1), w = width * (1 + hot * 0.5); tmp.copy(RED[d.id]); if (hot > 0.25 && Math.sin(g.t * 13) > 0.5 - hot) tmp.copy(HOT);
      const first = n; let px = pts[0][0] - 0.01, pz = pts[0][2] - 0.1;
      for (let s = 0; s + 1 < m; s++) { const A = pts[s], B = pts[s + 1]; for (let i = s ? 1 : 0; i <= SEG - 1; i++) { const u = i / (SEG - 1), jit = hot > 0.55 && !calm ? Math.sin(g.t * 70 + i * 2) * 0.02 * hot : 0, x = mix(A[0], B[0], u) + jit, z = mix(A[2], B[2], u), y = Math.max(0.04, mix(A[1], B[1], u) - Math.sin(u * Math.PI) * slack * 0.3); if (n + 4 >= MAXV) break; if (n === first) { put(x, y, z, tmp, 0, px, pz); } put(x, y, z, tmp, w, px, pz); px = x; pz = z; } }
      if (n > first) { const i = (n - 2) * 3; put(-(pos[i] + pos[i + 3]) / 2, pos[i + 1], (pos[i + 2] + pos[i + 5]) / 2, tmp, 0, px, pz - 0.01); } // closes to nothing, so the next leash doesn't join on
    }
    lg.setDrawRange(0, Math.max(0, n / 2 - 1) * 6); lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true;
  }
  view.draw = (g, dt, { title = false, snap = false } = {}) => {
    if (view.game !== g) { // a new walk: nothing stays from the last one
      view.game = g; for (const o of shown.values()) { world.remove(o); for (const x of o.extra || []) world.remove(x); } shown.clear(); for (const o of pack.values()) { world.remove(o); scene.remove(o.bub); } pack.clear(); }
    view.bubbles = !title; const narrow = W / H < 1, tall = H / W;
    const fov = title ? 38 : narrow ? 54 : 44; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const dist = title ? (narrow ? 9.8 : 9) : Math.max(9.6, 2.8 / (Math.tan(fov * Math.PI / 360) * cam.aspect)), pitch = title ? 0.42 : narrow ? 0.66 : 0.52; view.unit = clamp(dist / 13, 0.85, 1.25) * (title ? 0.8 : 1);
    const behind = (view.behind = title ? 0 : mix(view.behind || 0, clamp(Math.max(0, ...g.dogs.map((d) => (d === g.lost ? 0 : g.z - d.z))) - 0.8, 0, 3), snap ? 1 : 1 - Math.exp(-dt * 3.5))), ahead = title ? (narrow ? 2 : 1.6) : (narrow ? dist * 0.27 : 2.7) - behind * 0.55, k = snap ? 1 : 1 - Math.exp(-dt * 7);
    cx = mix(cx, title ? 0 : g.x * (narrow ? 0.34 : 0.4), k); cz = snap ? g.z : mix(cz, g.z, 1 - Math.exp(-dt * 12)); shake = Math.max(0, shake - dt * 2.2);
    if (title) { const a = narrow ? 2.78 : 2.66, s = narrow ? -0.35 : 0.5, side = narrow ? 0 : 1.35; cam.position.set(-s + Math.sin(a) * dist * 0.96 - side * 0.9, narrow ? 1.5 : 1.25, cz + ahead - Math.cos(a) * dist * 0.96 - side * 0.4); cam.lookAt(-s - side * 0.9, narrow ? 1.35 : 0.95, cz + ahead - side * 0.4); }
    else { const s = shake * shake * 0.35, sx = Math.sin(g.t * 61) * s, sy = Math.sin(g.t * 47) * s; cam.position.set(-cx + sx, Math.sin(pitch) * dist + sy, cz + ahead - Math.cos(pitch) * dist); cam.lookAt(-cx + sx, 0.3, cz + ahead); }
    scene.fog.near = dist + 12; scene.fog.far = dist + 50; wind.value = calm ? 0 : g.t; sky.position.set(-cx, 0, cam.position.z); sky.rotation.y = title ? Math.PI : 0;
    look(cz); ground(cz); const sz = title ? 3 : cz + (narrow ? 4 : 5), snapTo = (v) => Math.round(v * 40) / 40; sun.position.set(snapTo(-cx) - 9, 12, snapTo(sz) + (title ? 6 : -3.5)); sun.target.position.set(snapTo(-cx), 0, snapTo(sz)); const c = sun.shadow.camera, R = title ? 7 : 10.5; if (c.right !== R) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 44; c.updateProjectionMatrix(); }
    // you: the arm with the leashes reaches forward, and back when a dog holds you
    me.position.set(g.x, 0, g.z); const v = g.v, B = me.bones, caught = g.dogs.some((d) => d.taut && d.bends.length), e = 1 - Math.exp(-dt * 8), slide = Math.abs(g.vx) * 0.4, go = clamp((Math.abs(v) + slide) * 0.2, 0, 0.62); me.ph = (me.ph || 0) + dt * (v * 2.7 + Math.abs(g.vx) * 1.1); stride(B, me.ph, go); B.hips.position.y = 0.92 + Math.abs(Math.cos(me.ph)) * go * 0.05 - go * 0.03; me.rotation.y = turn(me.rotation.y, clamp(g.vx * 0.13, -0.6, 0.6), 1 - Math.exp(-dt * 10));
    B.hips.rotation.y = Math.sin(me.ph) * 0.1 * go; B.chest.rotation.x = mix(B.chest.rotation.x, caught ? -0.28 : g.stun > 0 ? 0.5 : 0.06, e); B.uaR.rotation.x = -0.85 + Math.sin(me.ph) * 0.06; B.laR.rotation.x = -0.55; B.uaR.rotation.z = 0; B.uaL.rotation.x = mix(B.uaL.rotation.x, g.over ? -2.7 : g.called ? -2.3 : Math.sin(me.ph + Math.PI) * 0.7 * go * 1.4, 1 - Math.exp(-dt * 16)); B.laL.rotation.x = -0.25 - go * 0.5; B.uaL.rotation.z = g.over ? -0.35 : -0.06; B.head.rotation.x = title ? 0.1 : 0.05;
    animals(g, dt); others(g, dt); leashes(g, dt);
    for (const p of puffs) { p.t += dt * 1.9; p.s.visible = p.t < 1; if (p.t < 1) { p.s.position.set(-(p.x + p.vx * p.t * 0.6), p.y + p.vy * p.t * 0.5, p.z + p.vz * p.t * 0.6); p.s.scale.setScalar(0.25 + p.t * 0.4); p.s.material.opacity = 0.85 * (1 - p.t); } }
    gl.render(scene, cam); view.calls = gl.info.render.calls; view.tris = gl.info.render.triangles;
  };
  /* A small picture of each dog for its button */
  view.faces = () => {
    const out = {}, s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, 0.1, 10), l = new T.DirectionalLight('#ffeccb', 3.2), px = 160; s.add(new T.HemisphereLight('#e2eeff', '#c9a98a', 2), l); l.position.set(1, 2, 2.4);
    gl.setPixelRatio(1); gl.setSize(px, px, false); const cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d'); s.background = new T.Color('#ffe7b0');
    for (const d of DOGS) { const o = dog(d.id, 12); o.b.scale.setScalar(1); o.rotation.y = -0.35; o.B.jaw.rotation.x = 0.1; s.add(o); o.updateMatrixWorld(true); v3.set(0, 0.06, 0.06).applyMatrix4(o.B.head.matrixWorld); const r = { moose: 1.25, duchess: 1.15, turbo: 0.95, pickle: 0.95 }[d.id] || 1.12; c.position.set(v3.x, v3.y + 0.05, v3.z + r); c.lookAt(v3); gl.render(s, c); x.drawImage(canvas, 0, 0, px, px); out[d.id] = cv.toDataURL('image/png'); s.remove(o); }
    view.size(); return out;
  };
  /* Draw everything once behind the title, so nothing has to be prepared mid-walk */
  view.warm = () => {
    for (const k of Object.keys(ICON)) gl.initTexture(icon(k).map); for (const m of warmAll()) if (m.map) gl.initTexture(m.map);
    const all = new T.Group(); for (const k of Object.keys(MAKE)) for (let z = 0; z < 4; z++) if (k === 'owner') all.add(MAKE.owner({ dog: DOGS[3 + z] })); else if (k === 'tree' || k === 'pole' || !z) for (let i = 0; i < (k === 'tree' ? 4 : 1); i++) all.add(MAKE[k]({ id: i }, z));
    all.add(perch()); for (const d of DOGS) all.add(dog(d.id, LAYERS)); all.scale.setScalar(0.01); all.position.set(0, 1, 6); scene.add(all); gl.render(scene, cam); scene.remove(all);
  };
  return view;
}
