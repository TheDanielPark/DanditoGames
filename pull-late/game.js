/* Pull Late: the game itself. The rules and the levels are in engine.js, the places in land.js and paint.js,
   the skydiver and everything that flies in people.js, the light in shaders.js. */
import * as T from './three.js?v=14dc3b25';
import { Jump, levelAt, TUNE, PLACES, inside, smooth, pointsFor } from './engine.js?v=41d29b13';
import { U, noiseMap } from './shaders.js?v=a7001b19';
import { Land } from './land.js?v=5092a7cb';
import { Diver, Canopy, Air, Hole, plane, balloon } from './people.js?v=6d00a291';
import { AirSound } from './sound.js?v=d2eaa23b';

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-pull-late-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dandito-pull-late-' + k, JSON.stringify(v)); } catch {} } };
const board = scoreBoard('pull-late'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const num = (n) => Math.round(n).toLocaleString('en-US'), metres = (h) => (h < 100 ? h.toFixed(1) : Math.round(h)) + ' m';
const mix = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/* mode: load, home, card (in the plane), fall, end (a jump has ended), over */
const S = { mode: 'load', paused: false, n: 1, chutes: 3, pts: 0, lowest: 999, t: 0, slow: 1, level: null, practice: false, jumps: store.get('jumps', 0), shake: 0, after: 0, busy: false };
let best = store.get('best', null), muted = store.get('mute', false), ac = null, jump = null;

const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden) ac.resume(); } catch {} };
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const sfx = AirSound(() => ac, () => muted || document.hidden || S.paused);

/* ---------- the picture ---------- */
const Q = touch ? { phone: true, net: 150, map: 1024, sharp: 4, pixels: 1.5e6, dpr: 2 } : { phone: false, net: 210, map: 2048, sharp: 8, pixels: 3.2e6, dpr: 2 };
if (touch && Math.max(screen.width, screen.height) * devicePixelRatio > 2000) Q.map = 2048;
let rule = null, gl, scene, cam, land, diver, canopy, air, hole, craft, W = 1, H = 1, scale = store.get('scale', 1), ease = 0;
const view = { off: new T.Vector3(8, 1, 8), look: new T.Vector3(), fov: 60, fromOff: new T.Vector3(), fromLook: new T.Vector3(), fromFov: 60, k: 1, time: 1 };
function resize() {
  if (document.activeElement?.tagName === 'INPUT' && touch) return;
  W = innerWidth; H = innerHeight; if (!gl) return;
  const d = Math.min(devicePixelRatio || 1, Q.dpr, Math.sqrt(Q.pixels / (W * H))) * scale; gl.setPixelRatio(d); gl.setSize(W, H, false); cam.aspect = W / H; stir();
}
addEventListener('resize', resize); document.addEventListener('focusout', () => setTimeout(resize, 250));

async function load() {
  gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = T.LinearSRGBColorSpace; // the shaders do the final colors
  scene = new T.Scene(); cam = new T.PerspectiveCamera(60, 1, 0.4, 11000); U.uN.value = noiseMap();
  land = new Land(scene, Q); diver = new Diver(scene); canopy = new Canopy(scene); air = new Air(scene); hole = new Hole(scene);
  craft = { plane: plane(), balloon: balloon() }; scene.add(craft.plane, craft.balloon);
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.paused = true; open('<h2>The picture stopped</h2><p>Your device ran out of room for the graphics. Reload to carry on.</p><button id="ok" class="main">Reload</button>'); on('ok', () => location.reload()); });
  resize(); document.fonts.load('20px Bowl'); await prepare(1); await gl.compileAsync(scene, cam);
  home(); $('go').disabled = false; $('go').textContent = 'Start'; requestAnimationFrame(frame);
}

/* Draws everything once, behind the white flash. A thing drawn for the first time makes the graphics card stop and
   prepare, and that must not happen while falling */
function warm() {
  const was = []; scene.traverse((o) => { was.push([o, o.visible, o.count]); o.visible = true; if (o.count === 0) o.count = 1; }); canopy.shape(1, 0); diver.shadow(jump.y - 5, 1, jump); film(0); gl.render(scene, cam); for (const [o, v, n] of was) { o.visible = v; if (n !== undefined) o.count = n; }
}
/* ---------- a run ---------- */
const mode = (m) => { S.mode = m; const c = document.body.classList; c.toggle('home', m === 'home' || m === 'load'); c.toggle('run', ['card', 'fall', 'end'].includes(m)); c.toggle('fall', m === 'fall'); stir(); };
function home() { S.practice = false; mode('home'); $('card').hidden = $('end').hidden = true; $('record').textContent = best ? `Your best run: level ${best.level}, ${num(best.score)} points` : 'Jump out of a plane. Open your parachute as late as you dare.'; }
async function prepare(n, again) {
  if (!again) S.level = { ...levelAt(n) }; S.n = n; S.level.space = S.level.place === 'snow'; S.level.rain = S.level.bolts; const L = S.level;
  await land.build(L.place, L.bolts && L.place !== 'storm'); { const g = L.bolts ? 0.02 : L.place === 'city' ? 0.3 : 0; diver.mat.uniforms.glow.value = g; canopy.mesh.material.uniforms.glow.value = 0.1 + g; for (const m of new Set(craft.plane.children.map((c) => c.material))) m.uniforms.glow.value = g * 0.4; } jump = new Jump(L, (Math.random() * 2 ** 31) | 0);
  rule = null; hole.hide(); air.bits = []; diver.group.visible = true; canopy.group.visible = false; $('rule').classList.remove('on'); $('tall').style.opacity = 0; S.after = 0; S.slow = 1; S.shake = 0; S.beeped = false; S.blend = 0; S.said = 0;
  aimView('plane', 0); warm();
}
async function start(n = 1) {
  if (S.busy) return; S.busy = true; document.activeElement?.blur(); Object.assign(S, { chutes: TUNE.chutes, pts: 0, lowest: 999 });
  await cutTo(async () => { shut(); await prepare(n); card(); }); S.busy = false;
}
/* a short white flash hides the change of place */
async function cutTo(fn) { $('cut').classList.add('on'); await new Promise((r) => setTimeout(r, 230)); await fn(); render(0); await new Promise((r) => setTimeout(r, 40)); $('cut').classList.remove('on'); }
function card() {
  const L = S.level; mode('card'); $('end').hidden = true; hudTop();
  $('card').innerHTML = `<small>Level ${S.n}</small><h2>${L.name}</h2><p>${L.say}</p><p class="line">Open below ${L.line} m</p><button class="main" id="leap">Jump</button>`; $('card').hidden = false; $('leap').onclick = leap; sfx.air(0, 0, 1);
}
const CHUTE = '<path d="M2 11C2 4 7 1.500 12 1.500S22 4 22 11q-2.500-1.800-5 0-2.500-1.800-5 0-2.500-1.800-5 0-2.500-1.800-5 0Z" fill="#ff4a1c" stroke="#fff" stroke-width="1.400"/><path d="M2.500 11.500 12 21l9.500-9.500M8 11.500l4 9.500 4-9.500" fill="none" stroke="#fff" stroke-width="1.300"/>';
function hudTop() { $('lev').textContent = 'Level ' + S.n; $('chutes').innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < S.chutes ? '' : 'gone'}">${CHUTE}</svg>`).join(''); $('pts').textContent = num(S.pts) + ' points'; }
function leap() {
  if (S.mode !== 'card') return; $('card').hidden = true; mode('fall'); jump.jump(); sfx.jump(); aimView('fall', 1.25); stick.x = stick.z = 0; $('pull').className = 'off'; dialFace();
  S.jumps++; store.set('jumps', S.jumps); if (S.jumps < 4) tip(touch ? 'Drag anywhere to steer. Tap the red handle to open.' : 'Steer with the mouse or the arrow keys. Click or press Space to open.', 4200);
  canopy.group.visible = false;
}
function pull() {
  if (S.mode !== 'fall' || S.paused) return;
  if (jump.pull()) { sfx.pull(); $('pull').className = 'gone'; $('aim').style.opacity = 0; $('alt').style.display = 'none'; S.slow = calm ? 1 : 0.5; canopy.group.visible = true; aimView('side', 0.75); try { navigator.vibrate?.(20); } catch {} }
}
function finish(kind) {
  const r = jump.result || {}, L = S.level; S.after = 0; S.slow = 1; mode('end'); $('pull').className = ''; $('alt').style.display = ''; $('aim').style.opacity = 0; tip('');
  const x = jump.x, y = jump.y, z = jump.z, g = jump.floor(x, y, z), soft = { dunes: '#d9a566', snow: '#f2f7ff', canyon: '#c98a5c', savanna: '#c9a45c', city: '#6b7084' }[L.place] || '#a08c68';
  let head, text, good = false;
  if (kind === 'safe') {
    good = true; S.pts += r.pts; S.lowest = Math.min(S.lowest, r.h); const won = r.back && S.chutes < TUNE.chutes; if (won) S.chutes++;
    sfx.open(); sfx.good(r.h <= 5 ? 2 : r.h < 20 ? 1 : 0); if (r.h < 6) air.burst(26, { x, y: g + 0.3, z }, soft, { up: 1.2, out: 14, size: 0.7, grow: 2, life: 1.2, g: 1, a: 0.5 });
    head = r.h === 0 ? 'Perfect!' : r.h <= 2 ? 'Unbelievable!' : r.h <= 5 ? 'Amazing!' : r.h <= 12 ? 'Awesome!' : r.h <= 30 ? 'Nice!' : r.h <= 60 ? 'Good jump!' : 'You made it!';
    text = `<div class="sum"><p>Opened at ${metres(r.h)}<b>${num(r.base)}</b></p>${r.onX ? '<p>Over the X<b>×2</b></p>' : ''}${r.near ? `<p>Near misses<b>+${r.near}</b></p>` : ''}<p class="all_">This jump<b>${num(r.pts)}</b></p></div>${won ? '<p>Under 5 m, so you won a parachute back.</p>' : ''}`;
    measure(r.h);
  } else {
    S.chutes--; sfx.bad(); const left = S.chutes === 1 ? 'One parachute left.' : S.chutes ? `${S.chutes} parachutes left.` : 'That was your last parachute.';
    if (kind === 'high') { if (!r.missed) measure(r.h); head = r.missed ? 'Wrong place' : 'Too early'; text = `<p>${r.missed ? `You landed beside the ${L.place === 'canyon' ? 'canyon' : 'hole'}. The jump goes in it.` : `You opened at ${metres(r.h)}. It had to be below ${L.line} m.`} ${left}</p>`; sfx.open(); }
    if (kind === 'splat') { S.shake = 1; sfx.splat(); diver.group.visible = canopy.group.visible = false; hole.show(x, g, z, soft); air.burst(46, { x, y: g + 0.4, z }, soft, { up: 9, out: 13, size: 1.2, grow: 3.4, life: 1.9, g: 5 }); aimView('splat', 0.5); const late = jump.pulled >= 0; head = late ? 'Just too late' : 'Too late'; text = `<p>${late ? `The parachute needed ${Math.max(0.1, (1 - jump.opened) * TUNE.open).toFixed(1)} seconds more.` : 'You met the ground first.'} ${left}</p>`; setTimeout(() => S.mode === 'end' && sfx.thumb(), 1150); }
    if (kind === 'wall') { S.shake = 1; sfx.splat(); diver.group.visible = canopy.group.visible = false; air.burst(40, { x, y, z }, L.place === 'city' ? '#8a90a8' : soft, { up: 3, out: 9, size: 1, grow: 3, life: 1.6 }); head = 'Something was in the way'; text = `<p>${{ canyon: 'The rock didn’t move.', city: 'The building didn’t move.', sinkhole: 'The rock didn’t move.', pines: 'You found the radio mast.' }[L.place] || ''} ${left}</p>`; }
    try { navigator.vibrate?.(kind === 'high' ? 30 : [60, 40, 120]); } catch {}
  }
  hudTop(); const lvl = S.n; S.next = good ? () => go(lvl + 1) : S.chutes > 0 ? () => go(lvl, true) : over;
  setTimeout(() => { if (S.mode !== 'end') return; $('end').innerHTML = `<h2 class="${good ? 'yes' : 'no'}">${head}</h2>${text}<button class="main" id="next">${good ? 'Next level' : S.chutes > 0 ? 'Try again' : 'See your run'}</button>`; $('end').hidden = false; $('next').onclick = onward; S.ready = performance.now() + 250; }, good || kind === 'high' ? 950 : 1500);
}
function onward() { if (S.mode !== 'end' || $('end').hidden || performance.now() < S.ready || S.busy) return; sfx.tap(); S.next(); }
async function go(n, again) { S.busy = true; await cutTo(async () => { await prepare(n, again); card(); }); S.busy = false; }

/* ---------- the camera: beside the plane, above the fall, beside the parachute ---------- */
function goal(kind) {
  const tallScreen = H > W, o = new T.Vector3(), l = new T.Vector3(); let fov = 60; const v = Math.min(1, jump.vy / 57);
  if (kind === 'plane') { const a = 0.52 + Math.sin(S.t * 0.13) * 0.16, d = tallScreen ? 15 : 10.5; o.set(Math.cos(a) * d, 0.9 + Math.sin(S.t * 0.2) * 0.4, Math.sin(a) * d); l.set(tallScreen ? -0.6 : -3.4, tallScreen ? -3.4 : -1.9, tallScreen ? -1 : 2.4); if (S.level.space) o.multiplyScalar(1.5); fov = tallScreen ? 62 : 50; }
  if (kind === 'fall') { const deep = PLACES[S.level.place].shaft ? 0.17 * smooth(PLACES[S.level.place].shaft.top + 260, PLACES[S.level.place].shaft.top, jump.y) : 0, tilt = 1.16 + deep; o.set(-jump.vx * 0.03, 6.7, 4.3 - jump.vz * 0.03); l.set(o.x + jump.vx * 0.035, o.y - Math.sin(tilt) * 10, o.z - Math.cos(tilt) * 10 + jump.vz * 0.03); fov = (tallScreen ? 80 : 64) + (calm ? 0 : 12 * v * v); }
  if (kind === 'side') {
    const h = Math.max(0, jump.h), d = clamp(14 + h * 0.45, 14, 25) * (tallScreen ? 1.45 : 1), a = S.az; o.set(Math.cos(a) * d, h < 14 ? 2.2 : 2 + h * 0.25, Math.sin(a) * d); if (h > 14) o.y = Math.min(o.y, 24);
    const f = jump.floor(jump.x + o.x, jump.y + o.y + 30, jump.z + o.z) + 1.3 - jump.y; if (o.y < f) o.y = f; l.set(0, h < 14 ? 2.6 - h * 0.3 : -h * 0.18, 0); const side = tallScreen ? 0 : d * (H < 480 ? 0.42 : 0.24); l.x += Math.cos(a + 1.57) * side; l.z += Math.sin(a + 1.57) * side; if (tallScreen) l.y -= 1.2; fov = 62;
  }
  if (kind === 'splat') { const d = tallScreen ? 10 : 8.5; o.set(Math.cos(S.az) * d, 5.4, Math.sin(S.az) * d); l.set(0, tallScreen ? -2.2 : -0.6, 0); fov = 56; }
  return { o, l, fov };
}
function aimView(kind, time) {
  if (kind === 'side' || (kind === 'splat' && view.kind !== 'side')) { // look from where nothing is in the way
    S.az = 1.25; for (const a of [1.25, 0.5, 1.9, 2.7, -0.6, -1.4, -2.3]) { const d = 17, x = jump.x + Math.cos(a) * d, z = jump.z + Math.sin(a) * d, P = PLACES[S.level.place]; let ok = !(P.boxes || []).some((b) => jump.y < b.h + 6 && jump.y > (b.low ?? 0) - 20 && Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(z - b.z) < b.d / 2 + 3); if (P.shaft && jump.y < P.shaft.top) { const q = inside(P.shaft, x, jump.y, z); ok = q.r < q.w - 0.1; } else if (!P.boxes && jump.floor(x, jump.y + 40, z) > jump.y + 6) ok = false; if (ok) { S.az = a; break; } }
  }
  view.kind = kind; view.fromOff.copy(view.off); view.fromLook.copy(view.look); view.fromFov = view.fov; view.k = time ? 0 : 1; view.time = time || 1;
}
const tmp = new T.Vector3();
function film(dt) {
  const g = goal(view.kind); view.k = Math.min(1, view.k + dt / view.time); const e = view.k * view.k * (3 - 2 * view.k);
  view.off.lerpVectors(view.fromOff, g.o, e); view.look.lerpVectors(view.fromLook, g.l, e); view.fov = mix(view.fromFov, g.fov, e);
  const P = PLACES[S.level.place], sh = P.shaft; cam.position.set(jump.x, jump.y, jump.z).add(view.off);
  if (sh && cam.position.y < sh.top && jump.y < sh.top - 1) { const q = inside(sh, cam.position.x, cam.position.y, cam.position.z), max = q.w - 1.2 / sh.a(cam.position.y); if (q.r > max) { const cx = sh.cx(cam.position.y), cz = sh.cz(cam.position.y), f = max / q.r; cam.position.x = cx + (cam.position.x - cx) * f; cam.position.z = cz + (cam.position.z - cz) * f; } }
  S.shake = Math.max(0, S.shake - dt * 2.2); if (!calm) { const v = view.kind === 'fall' ? 0.05 * (jump.vy / 57) ** 3 : 0, a = v + S.shake * S.shake * 0.7; cam.position.x += Math.sin(S.t * 61) * a; cam.position.y += Math.sin(S.t * 73 + 1) * a; }
  tmp.set(jump.x, jump.y, jump.z).add(view.look); cam.up.set(0, 1, 0); cam.lookAt(tmp); if (cam.fov !== view.fov) cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

/* ---------- drawing one moment ---------- */
function pose(dt) {
  const j = jump, falling = j.state !== 'plane', open = j.pulled >= 0, s = open ? j.opened : 0, wind = Math.min(1, j.vy / 50);
  const flat = falling ? smooth(0.15, 1.3, j.t) * (1 - smooth(0.02, 0.4, open ? s + 0.02 : 0)) : 0, hang = open ? smooth(0.05, 0.5, s) : 0; S.lean ||= { x: 0, z: 0 }; S.lean.x += (j.vx / TUNE.steer - S.lean.x) * Math.min(1, dt * 7); S.lean.z += (j.vz / TUNE.steer - S.lean.z) * Math.min(1, dt * 7);
  const bob = j.state === 'plane' ? Math.sin(S.t * 1.3) * 0.12 : 0, hangUp = 1.25 * smooth(0, 0.6, s), g = diver.group; g.position.set(j.x, j.y + bob + hangUp, j.z);
  const sway = open ? Math.sin(S.t * 2.1) * 0.10 * hang + (1 - s) * hang * 0.7 : 0, roll = falling ? Math.max(0, 1 - Math.abs(j.t - 0.55) / 0.55) : 0;
  diver.body.rotation.set(-1.571 * flat - S.lean.z * 0.38 * flat + sway * 0.5 - (calm ? 0 : roll * 0.9), 0, 0); g.rotation.set(0, falling ? mix(-1.2, open ? S.az * -1 + 2.6 : 0, falling ? smooth(0, 1, j.t) : 0) : -1.2, -S.lean.x * 0.55 * flat + sway);
  if (j.spin > 0) { const a = (1 - j.spin / TUNE.spin) * 12.57; g.rotation.y += a * j.side; g.rotation.z += Math.sin(a) * 0.9; }
  diver.pose(S.t, flat, hang, falling ? wind * (1 - hang) : 0.2, S.lean);
  if (canopy.group.visible) { canopy.group.position.copy(g.position); canopy.group.rotation.set(0, g.rotation.y, sway * 0.7); canopy.group.scale.setScalar(1.22); canopy.shape(open ? clamp((j.t - j.pulled) / (TUNE.pilot + TUNE.open), 0.02, 1) : 1, S.t); }
  // the shadow, a real one: it lies where the sun would put it, and is drawn larger from high up so it can be followed
  const L = S.level, sun = U.uSun.value; let f = j.floor(); { const h = j.y - f; const fx = j.x - (sun.x / sun.y) * h, fz = j.z - (sun.z / sun.y) * h; if (!(PLACES[L.place].shaft && j.y < PLACES[L.place].shaft.top + 400)) f = j.floor(fx, j.y, fz); }
  let k = clamp((620 - (j.y - f)) / 160, 0, 1); if (L.place === 'city') k *= 0.55; if (L.bolts) k *= Math.min(1, U.uFlash.value * 1.6); if (U.uSlab.value.y > 0) k *= Math.exp(-Math.max(0, Math.min(j.y, U.uSlab.value.x) - f) * 0.05); diver.shadow(f, falling ? k : 0, j);
  const c = S.level.space ? craft.balloon : craft.plane; craft.plane.visible = craft.balloon.visible = false; const away = falling ? j.t : 0; if (away < 7) { c.visible = true; if (L.space) c.position.set(j.x, j.start + 1.9, j.z - 2.1); else { const junk = L.junk && L.place === 'savanna'; c.position.set(S.px + away * away * -1 , j.start + 0.3 + bob * 0.6 - (junk ? away * away * 1.5 : 0), S.pz - away * 34 - away * away * 4); c.rotation.set(junk ? away * 0.2 : 0, 0, junk ? away * 0.7 + 0.05 * Math.sin(S.t * 9) : 0.03 * Math.sin(S.t * 0.9)); for (const p of c.props) p.rotation.z += dt * 31; } }
  if (j.state === 'plane') { S.px = j.x - 1.62; S.pz = j.z - 1.35; if (L.junk && L.place === 'savanna' && !S.paused && Math.random() < dt * 22) for (const e of [-2.9, 2.9]) air.burst(1, { x: S.px + e, y: j.y + 1.6, z: S.pz - 0.5 }, '#2a2622', { up: 1, out: 1, size: 1, grow: 4, life: 1.6, g: -2, a: 0.7 }); }
  air.draw(j, S.t); land.fall.value = falling ? j.start - j.y : 0; land.streak.value = view.kind === 'fall' ? wind * wind * (S.level.rain ? 1 : 0.8) : 0; land.wind.visible = land.streak.value > 0.02;
}
function render(dt) { if (!jump) return; pose(dt); film(dt); U.uTime.value = S.t; gl.render(scene, cam); overlay(); }

/* the line between the boots and the ground */
const spot = (x, y, z) => { tmp.set(x, y, z).project(cam); return [(tmp.x * 0.5 + 0.5) * W, (0.5 - tmp.y * 0.5) * H]; };
function measure(h) { rule = { h, t: 0 }; $('rule').classList.add('on'); }
function overlay() {
  if (S.mode === 'end' && rule) {
    const f = smooth(0, 0.75, rule.t), a = spot(jump.x, jump.y, jump.z), g = jump.y - rule.h, b = spot(jump.x, mix(jump.y, g, f), jump.z), t = 9; $('rule').firstChild.setAttribute('d', `M${a[0] - t} ${a[1]}h${t * 2}M${a[0]} ${a[1]}L${b[0]} ${b[1]}m${-t} 0h${t * 2}`);
    const el = $('tall'); el.textContent = metres(rule.h * f); el.style.opacity = 1; el.style.transform = `translate(${Math.min(W - el.offsetWidth - 12, a[0] + 26)}px,${clamp((a[1] + b[1]) / 2, 90, H - 60)}px) translateY(-50%)`;
  } else if (S.mode !== 'end') { rule = null; }
  if (S.mode === 'fall' && jump.state === 'fall') {
    const P = PLACES[S.level.place], over_ = P.shaft && jump.y > P.shaft.top, ahead = P.shaft ? clamp(jump.y - 75, 0, P.shaft.top) : 0, tx = P.shaft ? P.shaft.cx(ahead) : 0, tz = P.shaft ? P.shaft.cz(ahead) : 0, dx = tx - jump.x, dz = tz - jump.z, d = Math.hypot(dx, dz), show = jump.t > 1 && d > (over_ ? 26 : P.shaft ? 9 : 11) && jump.h > 90, c = spot(jump.x, jump.y, jump.z), a = Math.atan2(dx, -dz), R = Math.min(W, H) * 0.12 + 20;
    $('aim').style.opacity = show ? 1 : 0; if (show) $('aim').style.transform = `translate(${c[0] + Math.sin(a) * R}px,${c[1] - Math.cos(a) * R}px) rotate(${a}rad)`; dial();
  }
}
/* the altimeter: once around is 1000 m */
const ring = (r, a) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
$('ticks').innerHTML = Array.from({ length: 10 }, (_, i) => `<path d="M${ring(50, i * 0.628)}L${ring(i % 5 ? 45 : 40, i * 0.628)}"/>`).join('');
function dialFace() { const a = (S.level.line / 1000) * 6.283; $('zone').setAttribute('d', `M${ring(48, 0)}A48 48 0 0 1 ${ring(48, a)}`); $('alt').className = S.level.alt === 'dead' ? 'dead' : ''; }
function dial() {
  const v = jump.dial(), el = $('num'); let t, a;
  if (v === null) { t = '– –'; a = 2.4; } else { t = (v < 0 ? '−' : '') + num(Math.abs(v)); a = (v / 1000) * 6.283; }
  if (el.textContent !== t) el.textContent = t; $('needle').setAttribute('transform', `rotate(${((a * 57.296) % 360).toFixed(1)})`);
  if (S.level.alt === 'ok') { const now = jump.h <= S.level.line + S.level.top * 0.62; if (now && !S.beeped) { S.beeped = true; sfx.beep(); } $('alt').classList.toggle('now', now); }
}
let tipT = 0; function tip(text, ms) { clearTimeout(tipT); const el = $('tip'); if (text) el.textContent = text; el.classList.toggle('on', !!text); if (text) tipT = setTimeout(() => el.classList.remove('on'), ms); }
function big(text) { const el = $('big'); el.textContent = text; el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: calm ? 'none' : 'scale(.8)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 750 }); }

/* ---------- time ---------- */
let last = 0, awake = true, idleT = 0; const stir = () => { last ||= 0; };
const mouse = { x: 0, z: 0, on: false }, stick = { x: 0, z: 0, id: null, x0: 0, y0: 0 }, keys = {};
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden || S.paused) { last = now; return; }
  const quiet = S.mode !== 'fall' && S.mode !== 'end'; if (quiet && now - last < 30) return; // half the frames while nothing moves fast
  const raw = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; const real = Math.min(0.05, raw);
  if (S.mode === 'fall') { ease += (raw * 1000 - ease) * 0.04; if (ease > 24 && scale > 0.55 && jump.t > 2) { scale = Math.max(0.55, scale * 0.88); store.set('scale', scale); ease = 16; resize(); } }
  const dt = real * S.slow; S.t += dt; tick(dt); render(dt);
}
function tick(dt) {
  air.step(dt); hole.step(dt); if (rule) rule.t += dt;
  { const base = land.look.slab?.[1] || 0; if (base) U.uSlab.value.y += ((S.mode === 'end' ? 0.012 : base) - U.uSlab.value.y) * Math.min(1, dt * 1.6); } // the fog thins out so the end can be seen
  if (S.mode === 'fall') {
    let x = stick.x, z = stick.z; if (stick.id === null && !touch && mouse.on) { x = mouse.x; z = mouse.z; }
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), kz = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); if (kx || kz) { x = kx; z = kz; mouse.on = false; }
    for (let left = dt; left > 1e-5 && (jump.state === 'fall' || jump.state === 'open'); left -= 1 / 120) jump.step(Math.min(left, 1 / 120), x, z);
    $('pull').classList.toggle('off', jump.state === 'fall' && (jump.t < TUNE.hold || jump.spin > 0));
    for (const e of jump.events.splice(0)) {
      if (e.kind === 'near') { sfx.near(); big('Close! +' + TUNE.near); }
      if (e.kind === 'hit') { S.shake = 0.8; big({ goose: 'Goose!', bat: 'Bat!', junk: 'Ouch!' }[e.what]); e.what === 'junk' ? sfx.clang() : sfx[e.what](); if (e.what !== 'junk') air.burst(18, { x: jump.x, y: jump.y, z: jump.z }, e.what === 'bat' ? '#4a3640' : '#ffffff', { up: 24, out: 5, size: 0.24, grow: 0.1, life: 1.2, g: -14, drag: 1, a: 1 }); }
      if (e.kind === 'bolt') { S.flash = 1; sfx.thunder(); }
      if (['safe', 'high', 'splat', 'wall'].includes(e.kind)) { finish(e.kind); break; }
    }
    if (S.slow < 1 && jump.opened >= 1) S.slow = 1;
  } else if (jump) jump.fly();
  // lightning: a strong first flash, a second flicker, then dark again. It also strikes while you wait and after the jump
  if (S.level?.bolts) { if (S.mode !== 'fall') { S.idle = (S.idle || 0) - dt; if (S.idle < 0) { S.idle = 2.4 + Math.random() * 2; S.flash = 1; if (S.mode !== 'home') sfx.thunder(); } } S.flash = Math.max(0, (S.flash || 0) - dt / 0.55); const f = S.flash; let k = f > 0.75 ? 1 : f > 0.62 ? 0.35 : f * 1.3; if (S.mode === 'end') k = Math.max(k, 0.4); U.uFlash.value = k * (calm ? 0.35 : 0.8); } else U.uFlash.value = 0;
  const v = S.mode === 'fall' ? Math.min(1, jump.vy / 60) * (jump.state === 'open' ? 1 - jump.opened * 0.8 : 1) : S.mode === 'end' ? 0.12 : 0; sfx.air(v, S.mode === 'fall' && jump.state === 'fall' ? smooth(330, 0, jump.h) : 0, S.mode === 'card' ? (S.level.space ? 0.15 : 1) : S.mode === 'fall' ? Math.max(0, 1 - jump.t / 2.2) : 0);
}

/* ---------- playing ---------- */
const view_ = $('view');
view_.addEventListener('pointerdown', (e) => {
  if (S.mode === 'end') return onward(); if (S.mode !== 'fall') return;
  if (e.pointerType === 'mouse') return e.button === 0 ? pull() : undefined;
  if (stick.id === null) { stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = stick.z = 0; } else pull(); // a second finger anywhere opens too
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { const r = Math.min(W, H) * 0.36, x = (e.clientX - W / 2) / r, z = (e.clientY - H * 0.45) / r, m = Math.hypot(x, z), k = m < 0.12 ? 0 : Math.min(1, (m - 0.12) / 0.88) / m; mouse.x = x * k; mouse.z = z * k; mouse.on = true; return; }
  if (e.pointerId !== stick.id) return; const R = 58; let x = (e.clientX - stick.x0) / R, z = (e.clientY - stick.y0) / R; const m = Math.hypot(x, z); if (m > 1) { stick.x0 += (x - x / m) * R; stick.y0 += (z - z / m) * R; x /= m; z /= m; } stick.x = x; stick.z = z;
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.z = 0; } });
$('pull').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pull(); });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey) return; if (/^Arrow|Space/.test(e.code) && $('over').hidden) e.preventDefault(); keys[e.code] = true; if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (S.paused && $('carry')) resume(); else if (S.mode === 'fall') pause(); else if (!$('over').hidden && $('close')) $('close').click(); return; }
  if (!$('over').hidden || (e.target.tagName === 'BUTTON' && e.code === 'Enter' && e.target.id !== 'pull')) return;
  if (e.code === 'Space' || e.code === 'Enter') { if (S.mode === 'fall') pull(); else if (S.mode === 'card') leap(); else if (S.mode === 'end') onward(); else if (S.mode === 'home' && !$('go').disabled) begin(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space' && e.target.tagName === 'BUTTON' && $('over').hidden) e.preventDefault(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const begin = () => { sfx.tap(); const m = /^#level-(\d+)$/.exec(location.hash); S.practice = !!m; start(m ? clamp(+m[1], 1, 99) : 1); };
$('go').onclick = begin;

/* ---------- cards ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const on = (id, fn) => { const b = $(id); if (b) b.onclick = () => { sfx.tap(); fn(); }; };
function open(html, solid) { const o = $('over'); o.innerHTML = `<div class="panel">${html}</div>`; o.classList.toggle('solid', !!solid); o.hidden = false; o.scrollTop = 0; o.focus({ preventScroll: true }); }
function shut() { $('over').hidden = true; $('over').innerHTML = ''; }
function pause() { if (S.paused || S.mode !== 'fall') return; S.paused = true; sfx.hush(); stick.id = null; stick.x = stick.z = 0; open(`<h2>Paused</h2><p>Level ${S.n}. Open below ${S.level.line} m.</p><div class="row"><button id="carry" class="main">Carry on</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`, true); on('carry', resume); on('quit', toStart); }
function resume() { shut(); S.paused = false; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { sfx.hush(); pause(); } });
$('pause').onclick = () => { if (S.mode === 'fall') pause(); else if ((S.mode === 'card' || S.mode === 'end') && !S.busy) { open(`<h2>Paused</h2><p>Level ${S.n}, ${num(S.pts)} points.</p><div class="row"><button id="close" class="main">Carry on</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`); on('close', shut); on('quit', toStart); } };
async function toStart() { if (S.busy) return; S.busy = true; S.paused = false; await cutTo(async () => { shut(); await prepare(1); home(); }); S.busy = false; }
function over() {
  mode('over'); $('end').hidden = true; sfx.hush(); const run = { level: S.n, score: S.pts }, better = !S.practice && S.pts > 0 && (!best || run.level > best.level || (run.level === best.level && run.score > best.score)); if (better) { best = run; store.set('best', best); }
  const foot = `<div class="row"><button id="again" class="main">Jump again</button><button id="board">Leaderboard</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`;
  open(`<h2>${better ? 'Your best run yet' : 'Out of parachutes'}</h2><div class="num">Level ${S.n}</div><div class="facts"><span>Points<b>${num(S.pts)}</b></span><span>Lowest opening<b>${S.lowest < 999 ? metres(S.lowest) : 'None'}</b></span>${best && !better ? `<span>Your best<b>Level ${best.level}</b></span>` : ''}</div>
    ${S.practice ? '<p class="note">Practice runs aren’t saved.</p>' : S.pts > 0 ? `<form id="save"><input id="who" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button class="main">Save</button></form><p id="said" class="note">Save this run to the leaderboard.</p>` : ''}${foot}`);
  on('again', () => start(S.practice ? Number(/\d+/.exec(location.hash)?.[0] || 1) : 1)); on('board', () => scores(null, over_)); on('quit', toStart);
  const f = $('save'); if (f) f.onsubmit = async (e) => { e.preventDefault(); const name = board.clean($('who').value), said = $('said'); if (!name) { said.textContent = 'Type a name first.'; said.classList.add('bad'); return; } $('who').blur(); const b = f.querySelector('button'); b.disabled = true; said.classList.remove('bad'); said.textContent = 'Saving'; try { await board.post(name, S.pts, S.n); scores({ name, ...run }, null); } catch { b.disabled = false; said.classList.add('bad'); said.textContent = 'It didn’t save. Check your connection and try again.'; } };
}
const over_ = () => over();
async function scores(mine, back) {
  open('<h2>Leaderboard</h2><p id="wait" class="note">Loading</p><ol id="rows"></ol><div class="row" id="foot"></div>'); $('foot').innerHTML = mine ? `<button id="again" class="main">Jump again</button><button id="quit">Start screen</button>${ALL_GAMES}` : '<button id="close" class="main">Back</button>';
  on('again', () => start(1)); on('quit', toStart); on('close', back || shut);
  try { const rows = await board.top(); if (!$('rows')) return; $('wait').textContent = rows.length ? (board.online ? '' : 'Saved in this browser only.') : 'No runs yet. Be the first.'; if (!$('wait').textContent) $('wait').remove(); let hit = false; $('rows').innerHTML = rows.map((r, i) => { const me = mine && !hit && r.name === mine.name && r.score === mine.score && r.level === mine.level; if (me) hit = true; return `<li class="${me ? 'me' : ''}"><span>${i + 1}</span><span>${esc(r.name)}</span><span>Level ${Number(r.level) || 1}</span><span>${num(Number(r.score) || 0)}</span></li>`; }).join(''); } catch { if ($('wait')) $('wait').textContent = 'The leaderboard didn’t load. Try again in a moment.'; }
}
$('scores').onclick = () => { sfx.tap(); scores(); };
/* How to play. It opens at any moment, and a fall waits for it */
$('help').onclick = () => {
  if (S.busy || S.paused) return; sfx.tap(); const falling = S.mode === 'fall', need = Math.round(TUNE.pilot * 56 + TUNE.open * (6 + 50 / (TUNE.bend + 1)));
  if (falling) { S.paused = true; sfx.hush(); stick.id = null; stick.x = stick.z = 0; }
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Fall as far as you can, then open your parachute just before the ground. Each level has a height you must open below. Lower is better: ${num(pointsFor(50))} points at 50 m, ${num(pointsFor(10))} at 10 m, ${num(pointsFor(0))} at 0 m.</p>
    <p><b>Controls</b>On a phone, drag anywhere to steer and tap the red handle to open. A tap with a second finger opens too. On a computer, steer with the mouse or the arrow keys, and click or press Space to open.</p>
    <p><b>When to pull</b>The parachute needs about ${need} m to open, and more when you fall faster. Pull at 60 m and you open near ${60 - need} m. Pull below ${need} m and you hit the ground.</p>
    <p><b>Some altimeters lie</b>When the numbers look wrong, watch your shadow. It grows as the ground gets close.</p>
    <p><b>More points</b>Follow the small arrow to the red X. Opening over it doubles your points. Each near miss adds ${TUNE.near}.</p>
    <p><b>Three parachutes</b>A failed jump uses one. Open at ${TUNE.back} m or lower to win one back. The run ends when they are gone.</p></div><div class="row"><button id="${falling ? 'carry' : 'close'}" class="main">${falling ? 'Back to the jump' : 'Got it'}</button>${ALL_GAMES}</div>`.replace(/(\d) m\b/g, '$1\u00a0m'), falling);
  on('close', shut); on('carry', resume);
};
$('mute').onclick = () => { muted = !muted; store.set('mute', muted); $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); }; $('waves').style.display = muted ? 'none' : '';
if (location.hostname === 'localhost') window.PL = { S, view, get jump() { return jump; }, tick, render, prepare, card, leap, pull, get land() { return land; }, get gl() { return gl; }, get cam() { return cam; }, scene: () => scene, stick };
load().catch((e) => { console.error(e); $('go').textContent = 'Reload'; $('go').disabled = false; $('go').onclick = () => location.reload(); $('record').textContent = 'The 3D picture didn’t start on this device.'; });
