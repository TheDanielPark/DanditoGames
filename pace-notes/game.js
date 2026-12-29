/* Pace Notes: the game itself. Rules and speed are in engine.js, the land in world.js, the car in cockpit.js. */
import * as T from './three.js?v=94707d39';
import { Stage, Car, TUNE, RADIUS, wheelFor, smooth } from './engine.js?v=c1851881';
import { surfaces } from './textures.js?v=0ed388e1';
import { Sky, U, light } from './sky.js?v=16063409';
import { World, parts } from './world.js?v=9bffe9cc';
import { Cockpit } from './cockpit.js?v=5f1c330a';
import { Lens } from './post.js?v=f986e554';
import { Spray } from './spray.js?v=161018f4';
import { RallySound } from './sound.js?v=64bf3715';
import { Tilt } from './tilt.js?v=536530bd';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-pace-notes-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-pace-notes-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('pace-notes'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const S = { mode: 'load', paused: false, t: 0, note: 0, told: [], hurt: false, wide: 0, flag: {}, runs: store.get('runs', 0) };
let best = store.get('best', 0), muted = store.get('mute', false), ac = null;
const clock = (cs) => `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${Math.floor(cs / 10) % 10}`;

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden) ac.resume(); } catch {} };
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const sfx = RallySound(() => ac, () => muted || document.hidden);

/* ---------- how much this device can draw ----------
   Two sets of limits. After that the picture's size follows the measured frame rate */
const Q = touch
  ? { reach: 300, near: 30, trees: [60, 50, 50, 30], grass: 7, grassFar: 42, mirror: 512, mirrorSkip: true, samples: 2, taps: 5, leafShadow: false, shadow: 1024, sky: 1024, surf: 512, sharp: 4, pixels: 1.05e6, dpr: 1.6 }
  : { reach: 420, near: 46, trees: [110, 90, 90, 50], grass: 12, grassFar: 60, mirror: 1024, samples: 4, taps: 8, leafShadow: true, shadow: 2048, sky: 2048, surf: 1024, sharp: 8, pixels: 2.3e6, dpr: 1.5 };
let scale = Math.min(1, store.get('scale', touch ? 0.88 : 1)), W = 0, H = 0, spun = false;
let ease = 0, gl, scene, cam, sky, world, pit, lens, spray, stage, car, eye;

/* ---------- the stage is always wider than tall ----------
   A phone held upright gets the whole game turned on its side */
let hinted = false;
function layout() {
  if (document.activeElement?.tagName === 'INPUT') return; // the keyboard is up, which is not a turned phone
  const w = innerWidth, h = innerHeight, up = touch && h > w, el = $('stage');
  spun = up; W = up ? h : w; H = up ? w : h;
  el.style.width = W + 'px'; el.style.height = H + 'px'; el.style.transform = up ? `translateX(${w}px) rotate(90deg)` : ''; el.classList.toggle('spun', up);
  $('turn').hidden = !up || hinted;
  if (!gl) return;
  resize();
}
function resize() {
  const d = Math.min(devicePixelRatio || 1, Q.dpr, Math.sqrt(Q.pixels / (W * H))) * scale;
  const w = Math.max(2, Math.round(W * d)), h = Math.max(2, Math.round(H * d));
  gl.setSize(w, h, false); lens.size(w, h);
  cam.aspect = W / H; stir();
}
addEventListener('resize', layout);
document.addEventListener('focusout', () => setTimeout(layout, 250));
$('turned').onclick = () => { hinted = true; $('turn').hidden = true; };

/* ---------- loading ---------- */
async function load() {
  layout();
  const L = new T.TextureLoader(), all = 9 + 6 + 4 + 3; let done = 0; // files, surfaces, sounds, and the last steps
  const more = () => { const p = Math.min(1, ++done / all); $('bar').style.transform = `scaleX(${p})`; $('part').textContent = `${Math.round(p * 100)}%`; }, step = (p) => p.then((r) => { more(); return r; });
  const breath = () => { more(); return new Promise((r) => setTimeout(r, 8)); }; // lets the bar move between two pieces of work
  gl = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance', stencil: false });
  gl.outputColorSpace = T.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; // post.js does the final colors
  const tx = (f, s) => step(L.loadAsync(f).then((t) => { t.colorSpace = s ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; return t; }));
  const [boughs, bark, trees, treesN, grass, geo, cab] = await Promise.all([tx('boughs.webp?v=3738286f', 1), tx('bark.webp?v=cf12711d', 1), tx('trees.webp?v=8e287535'), tx('trees-n.webp?v=5705d900'), tx('grass.webp?v=d1e8d098', 1), step(parts('trees.bin?v=f0bc48fd')), step(parts('cockpit.bin?v=ba2cae62')), step(document.fonts.load('600 20px Num')), step(document.fonts.load('700 20px Hand'))]);
  scene = new T.Scene(); cam = new T.PerspectiveCamera(60, 2, 0.05, 1200); eye = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, roll: 0, pitch: 0, yaw: 0, bob: 0, vb: 0 };
  sky = new Sky(gl, scene, Q.sky); sky.set(0);
  const s = sky.sun; s.castShadow = true; s.shadow.mapSize.set(Q.shadow, Q.shadow); Object.assign(s.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.04; s.shadow.radius = 2.2;
  const ground = await surfaces(gl, Q.surf, Q.sharp, breath); await sfx.make(breath);
  world = new World(scene, { boughs, bark, trees, treesN, grass }, geo, ground, Q, sky);
  pit = new Cockpit(scene, cab, touch); spray = new Spray(scene, touch ? 90 : 170, touch ? 70 : 140); world.hide = [pit.group, spray.leaves, spray.water];
  lens = new Lens(gl, Q);
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (S.mode === 'run') S.paused = true; open('<h2>The picture stopped</h2><p>Your device ran out of room for the graphics. Reload to carry on.</p><button id="ok" class="main">Reload</button>'); on('ok', () => location.reload()); });
  resize(); await breath();
  fresh(); pose(1 / 60); await gl.compileAsync(scene, cam); await breath();
  warm(); await breath(); render(1 / 60);
  $('load').classList.add('gone'); setTimeout(() => { $('load').hidden = true; }, 500);
  $('go').disabled = false; $('go').textContent = 'Start'; welcome();
  requestAnimationFrame(frame);
}

/* Draws one picture with everything in it: signs, water, every kind of tree, flying dirt. A thing drawn for the
   first time makes the graphics card stop and prepare, and that must not happen while driving */
function warm() {
  const was = [], near = world.close.flat(), counts = near.map((m) => m.count), t = world.water.material.uniforms, on = t.on.value;
  scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); for (const m of near) m.count = Math.max(1, m.count);
  t.on.value = 0; world.water.visible = false; if (world.mirror) { gl.setRenderTarget(world.mirror); gl.render(scene, cam); gl.setRenderTarget(null); } t.on.value = 1; world.water.visible = true;
  lens.warm(scene, cam, pit.pane);
  for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; } near.forEach((m, i) => { m.count = counts[i]; }); t.on.value = on;
}

/* ---------- a run ---------- */
function fresh() {
  if (ease > 14 && scale < 1) { scale = Math.min(1, scale * 1.12); store.set('scale', scale); resize(); } ease = 0; // the last run was easy for this device
  stage = new Stage((Math.random() * 2 ** 31) | 0); stage.grow(900); car = new Car(stage);
  world.begin(stage); world.update(car, true);
  Object.assign(S, { t: 0, note: 0, told: [], hurt: false, wide: -9, flag: {}, want: 0, key: 0, wet: 0, wetAge: 9, crack: 0, grey: 0, dead: 0, shake: 0, gear: 1, shiftT: 9, rpm: 0.1, tilt: 0, spinOut: 0, now: 0 });
  Object.assign(eye, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, roll: 0, pitch: 0, yaw: 0, bob: 0, vb: 0 });
  sky.set(0); lens.first = true; lens.last.uniforms.seed.value = 1 + Math.random() * 50; pit.wiping = 0; pit.sweep = 0; pit.glass.material.uniforms.dirt.value = 0.35;
  S.lines = ''; script(); goal(null); health(true);
}
const mode = (m) => { S.mode = m; document.body.classList.toggle('home', m === 'home'); document.body.classList.toggle('run', m === 'count' || m === 'run' || m === 'crash'); stir(); };
function welcome() { mode('home'); $('record').textContent = best ? `Your longest run: ${clock(best)}` : 'You drive. Your co-driver reads the road.'; }
let starting = false;
async function play() {
  if (S.mode !== 'home' || starting) return;
  document.activeElement?.blur(); wakeSound(); starting = true;
  try { if (way === 'tilt' && !(await tilt.start())) return noTilt(); } finally { starting = false; }
  if (touch && document.documentElement.requestFullscreen) try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch {}
  start();
}
function start() {
  hinted = true;   mode('count'); sfx.hush(); sfx.engine(0.75, 0.5); S.count = 0; S.from = { ...S.cam }; S.move = 0;
  $('time').textContent = '0:00.0'; $('dist').textContent = '0 km/h'; $('now').innerHTML = $('next').innerHTML = '';
  tip(S.runs < 3 ? (way === 'tilt' ? 'Turn your phone like a steering wheel' : touch ? 'Slide your thumb left and right to turn the wheel' : 'Steer with the mouse, or the left and right arrow keys') : '', 5200);
  if (!S.flag.easy) { S.flag.easy = 1; }
}
let tipT = 0;
function tip(text, ms) { clearTimeout(tipT); const el = $('tip'); if (text) el.textContent = text; el.classList.toggle('on', !!text); if (text) tipT = setTimeout(() => el.classList.remove('on'), ms); }
function big(text) { const el = $('big'); el.textContent = text; el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: calm ? 'none' : 'scale(1.25)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 950 }); }

/* ---------- the co-driver ---------- */
const FAR = [[30, 'd30', '30'], [50, 'd50', '50'], [70, 'd70', '70'], [100, 'd100', '100'], [150, 'd150', '150']];
/* what is said, drawn and written for one note */
function words(n) {
  if (n.said) return n.said;
  const at = stage.notes.indexOf(n), after = stage.notes[at + 1], gap = after ? after.s - n.end : 999, clips = [], extra = [];
  if (n.kind === 'corner') {
    clips.push((n.dir < 0 ? 'left' : 'right') + n.grade);
    if (n.mods.includes('long')) { clips.push('long'); extra.push('long'); }
    if (n.mods.includes('crest')) { clips.push('crest'); extra.push('over crest'); }
    if (n.tight) { clips.push('tightens' + n.tight); extra.push('tightens ' + n.tight); }
    if (n.mods.includes('cut')) { clips.push('cut'); extra.push("don't cut"); }
  } else clips.push(n.kind === 'crest' ? 'crestonly' : n.kind);
  let link = ''; if (gap < 24) { clips.push('into'); link = 'into'; } else if (gap < 190) { const d = FAR.reduce((a, b) => (Math.abs(b[0] - gap) < Math.abs(a[0] - gap) ? b : a)); clips.push(d[1]); link = d[2]; }
  const name = n.kind === 'corner' ? (n.grade ? (n.dir < 0 ? 'L' : 'R') + n.grade : (n.dir < 0 ? 'L' : 'R') + ' hairpin') : { water: '! water', jump: '! jump', crest: 'crest' }[n.kind];
  return (n.said = { clips, extra, link, name });
}
const ARROW = ['M34 54V26q0-14-12-14T10 26v14M2 32l8 10 8-10', 'M40 54V26q0-12-12-12H12M22 4 11 14l11 10', 'M40 54V32Q40 20 28 17L13 13M25 4 12 13l9 12', 'M38 54V36q0-10-9-16L17 12M30 7 15 11l5 14', 'M36 54V38q0-9-6-15L20 12M33 9 18 9l1 15', 'M34 54V38q0-9-4-15l-7-12M35 13 22 8l-4 14', 'M32 54V36q0-9-3-15l-4-11M36 15 24 7l-7 13'];
const SIGN = { water: 'M6 22q6-7 12 0t12 0 12 0 12 0M6 34q6-7 12 0t12 0 12 0 12 0M6 46q6-7 12 0t12 0 12 0 12 0', crest: 'M4 44Q16 42 22 30t8-12 8 12 18 14', jump: 'M4 48Q14 46 20 34h10M30 34v14h24M36 22l12-8M38 10l11 3-3 11' };
function drawNote(n) {
  const w = words(n), c = n.kind === 'corner', p = c ? ARROW[n.grade] : SIGN[n.kind];
  return `<svg viewBox="0 0 58 58"><path d="${p}" ${c && n.dir > 0 ? 'transform="translate(58 0) scale(-1 1)"' : ''} fill="none" stroke="currentColor" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/></svg><b class="${c && n.grade ? '' : 'word'}">${c ? n.grade || 'Hairpin' : { water: 'Water', crest: 'Crest', jump: 'Jump' }[n.kind]}</b>${w.extra.length ? `<span class="${n.tight ? 'hot' : ''}">${w.extra.join('<br>')}</span>` : ''}`;
}
function codriver() {
  const N = stage.notes, v = Math.max(9, car.v);
  // read the next note a little over three seconds ahead, sooner when the calls pile up
  for (;;) {
    const n = N[S.note]; if (!n) break;
    const left = (n.s - car.s) / v; if (left > 3.3 + sfx.busy + (n.grade <= 1 && n.kind === 'corner' ? 0.5 : 0)) break;
    S.note++; const w = words(n), rush = sfx.busy > 0.5 || left < 1.6, clips = rush ? w.clips.filter((c) => !/^d\d/.test(c)) : w.clips, rate = 1 + 0.16 * Math.min(1, S.t / 160) + (left < 1.7 ? 0.1 : 0);
    if (left + sfx.busy * -1 < -0.2) { n.shown = 0; continue; }
    const r = sfx.say(clips, rate); n.shown = S.t + Math.max(0, r.from); S.told.push(n);
  }
  while (S.told.length && S.told[0].end - 3 < car.s) S.told.shift();
  const up = S.told.filter((n) => n.shown <= S.t), key = up.slice(0, 2).map((n) => n.s).join();
  if (key !== S.lines) { const was = S.lines.split(',')[0]; S.lines = key; $('now').innerHTML = up[0] ? drawNote(up[0]) : ''; $('next').innerHTML = up[1] ? drawNote(up[1]) : ''; if (up[0] && String(up[0].s) !== was) { $('now').classList.remove('said'); void $('now').offsetWidth; $('now').classList.add('said'); } script(up[0]); goal(up[0]); }
  // small talk, only when the road leaves room for it
  const n = N[S.note], room = n ? (n.s - car.s) / v - 3.3 : 9, chat = (k, clip) => { if (!S.flag[k] && room > 2.4 && sfx.busy <= 0) { S.flag[k] = 1; sfx.say([clip]); } };
  if (S.t > 1) chat('hello', 'easy'); if (S.t > 38) chat('good', 'good'); if (S.t > 75) chat('push', 'push'); if (S.now > 1.75) chat('dark', 'lights'); if (S.t > 215) chat('flat', 'flat'); if (best > 3000 && S.t * 100 > best) chat('best', 'best'); if (car.health < 35) chat('low', 'hurt');
}
/* the page in the co-driver's hands */
function script(now) {
  const N = stage.notes, i = now ? N.indexOf(now) : Math.max(0, N.findIndex((n) => n.end > car.s));
  pit?.write(N.slice(i, i + 5).map((n) => { const w = words(n); return { text: [w.name, ...w.extra, w.link && (w.link === 'into' ? '› ' : '  ' + w.link)].filter(Boolean).join(' '), now: n === now, red: !!n.tight || n.kind === 'water' || n.kind === 'jump' || n.grade === 0 }; }));
}

/* ---------- the steering guide: how far each grade needs the wheel ---------- */
const GX = (w) => 210 + w * 200, MARK = RADIUS.map((r) => wheelFor(1 / r));
$('gauge').firstChild.innerHTML = `<path d="M8 32H412" stroke="#000" stroke-opacity=".45" stroke-width="9" stroke-linecap="round"/><path d="M8 32H412" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><path id="zone" d="" stroke="#ff4a30" stroke-width="13"/>${[-1, 1].map((s) => MARK.map((m, g) => (g ? `<text x="${GX(s * m)}" y="17">${g}</text><path d="M${GX(s * m)} 26v12" stroke="#fff" stroke-width="2"/>` : '')).join('')).join('')}<path id="hand" d="M210 20l8 24h-16Z" fill="#fff" stroke="#101214" stroke-width="2"/>`;
function goal(n) { if (!n || n.kind !== 'corner') { $('zone').setAttribute('d', ''); return; } const m = wheelFor(1 / RADIUS[n.grade]) * n.dir, e = n.tight ? wheelFor(1 / RADIUS[n.tight]) * n.dir : m; const a = Math.min(m, e) - 0.05, b = Math.max(m, e) + 0.05; $('zone').setAttribute('d', `M${GX(a)} 32H${GX(b)}`); }
let healthWas = -1;
function health(force) { const h = Math.max(0, Math.round(car.health)); if (h === healthWas && !force) return; healthWas = h; $('health').style.transform = `scaleX(${h / 100})`; $('car').classList.toggle('on', h < 100); $('car').classList.toggle('low', h < 40); }

/* ---------- steering ---------- */
const keys = { l: 0, r: 0 }; let drag = null, mouse = null;
const along = (e) => (spun ? e.clientY : e.clientX), REACH = () => Math.max(120, Math.min(260, W * 0.24));
addEventListener('pointerdown', (e) => { if (S.mode === 'run' || S.mode === 'count') { if (e.pointerType === 'mouse' || e.target.closest('button,a,#over')) return; drag = { id: e.pointerId, x: along(e), v: 0 }; mouse = null; } });
addEventListener('pointermove', (e) => {
  stir();
  if (e.pointerType === 'mouse') { if (S.mode === 'run' || S.mode === 'count') { const m = Math.max(-1, Math.min(1, (e.clientX - innerWidth / 2) / Math.min(innerWidth * 0.36, 560))); if (mouse !== null || Math.abs(e.movementX) > 1) { mouse = m; keys.l = keys.r = 0; S.key = 0; } } return; }
  if (!drag || e.pointerId !== drag.id) return;
  const r = REACH(), x = along(e); drag.x = Math.max(x - r, Math.min(x + r, drag.x)); drag.v = (x - drag.x) / r; // past the end the start follows, so turning back works at once
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (drag && e.pointerId === drag.id) drag = null; });
addEventListener('touchmove', (e) => { if (!e.target.closest?.('#over')) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', (e) => { if (S.mode === 'run') e.preventDefault(); });
const side = (k) => ({ ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' })[k];
function steer(dt) {
  if (S.force !== undefined) { S.want = S.force; return; }
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && Math.abs(g.axes[0]) > 0.08) : null;
  if (pad) { S.want = Math.sign(pad.axes[0]) * ((Math.abs(pad.axes[0]) - 0.08) / 0.92); return; }
  if (way === 'tilt' && tilt.live) { S.want = tilt.want; return; }
  if (drag) { S.want = drag.v; return; }
  if (mouse !== null) { S.want = mouse; return; }
  const d = keys.r - keys.l;
  if (d) { // keys can't be half pressed, so they stop a little past what the corner needs
    let k = 0; for (let i = 0; i < 4; i++) { const q = stage.k[(car.s + car.v * (0.12 + i * 0.1)) | 0]; if (Math.sign(q) === d) k = Math.max(k, Math.abs(q)); }
    const most = Math.max(0.4, wheelFor(k) * 1.45), back = Math.sign(S.key) === -d; S.key += d * dt * (back ? 5.5 : 1.5 + 0.9 * Math.min(1, car.v / 40)); if (Math.abs(S.key) > most && !back) S.key = d * most;
  } else S.key -= Math.sign(S.key) * Math.min(Math.abs(S.key), dt * 3.6);
  S.want = S.key;
}

/* Phones can steer with a thumb or by turning the phone. Shown on the title and on the pause card */
const tilt = Tilt(() => spun); let way = touch ? store.get('steer', 'thumb') : 'thumb';
const WAYS = () => (touch ? `<div class="ways" role="group" aria-label="Steer with">${[['thumb', 'Thumb'], ['tilt', 'Tilt']].map(([k, t]) => `<button data-way="${k}" aria-pressed="${way === k}">${t}</button>`).join('')}</div>` : '');
function setWay(w, keep = true) { way = w; if (keep) store.set('steer', w); if (w === 'thumb') tilt.stop(); for (const b of document.querySelectorAll('[data-way]')) b.setAttribute('aria-pressed', b.dataset.way === w); }
function noTilt() { setWay('thumb'); const text = 'Tilt isn’t available here, so you’re on thumb. It needs your phone’s own browser, with motion allowed.'; if ($('waynote')) $('waynote').textContent = text; else $('record').textContent = text; }
addEventListener('click', async (e) => {
  const w = e.target.closest?.('[data-way]')?.dataset.way; if (!w) return;
  if ($('waynote')) $('waynote').textContent = '';
  setWay(w); if (w === 'tilt' && !(await tilt.start()) && way === 'tilt') noTilt(); else if (w === 'tilt' && S.paused) tilt.level();
});
$('pick').innerHTML = WAYS();

/* ---------- each moment of the run ---------- */
function crash() {
  mode('crash'); S.dead = 0.0001; S.endV = car.v; tip(''); sfx.hush(); const hit = car.health > 0;
  S.cs = Math.round(S.t * 100); $('time').textContent = clock(S.cs);
  if (hit) { sfx.say([Math.random() < 0.5 ? 'off1' : 'off2'], 1.1); setTimeout(() => { sfx.crash(); sfx.engine(0, 0.15); }, 260); setTimeout(() => S.mode !== 'home' && sfx.say([Math.random() < 0.6 ? 'done2' : 'done1']), 2300); }
  else { sfx.engine(0, 0.8); sfx.say(['dead']); }
  setTimeout(finish, hit ? 3300 : 3000);
}
function finish() {
  if (S.mode !== 'crash') return;
  S.runs++; store.set('runs', S.runs); const isBest = S.cs > best; if (isBest) store.set('best', (best = S.cs));
  S.mode = 'over'; document.body.classList.remove('run'); showResult(isBest);
}
const TOP = [14, 20.5, 27, 34, 42, 54];
function motor(dt) {
  S.shiftT += dt; let g = S.gear; const r = (n) => car.v / TOP[n - 1];
  if (S.shiftT > 0.32) { if (r(g) > 0.94 && g < 6) g++; else if (g > 1 && r(g - 1) < 0.80) g--; if (g !== S.gear) { S.gear = g; S.shiftT = 0; pit.kick = 1; if (S.mode === 'run') sfx.shift(); } }
  const go = S.mode === 'count' ? 0.34 + 0.22 * Math.max(0, Math.sin(U.uTime.value * 5)) + (S.count > 1 ? 0.2 : 0) : Math.min(1, Math.max(0.16, r(g)) * 0.94 + (car.flying ? 0.12 : 0) + Math.abs(car.slip) * 0.5); S.rpm += (go - S.rpm) * Math.min(1, dt * 12); S.boost = (S.boost || 0) + ((car.thr > 0.6 ? 1 : 0) - (S.boost || 0)) * Math.min(1, dt * 2.2);
}
function tick(dt) {
  if (S.mode === 'count') {
    const was = Math.floor(S.count * 1.0); S.count += dt; steer(dt); car.wheel += (S.want * 0.6 - car.wheel) * Math.min(1, dt * 6);
    const n = Math.floor(S.count); if (was !== n || S.count === dt) { if (n < 3) { big(String(3 - n)); sfx.say([['c3', 'c2', 'c1'][n]]); } }
    if (S.count >= 3) { tilt.level(); big('Go!'); sfx.say(['go']); mode('run'); }
  } else if (S.mode === 'run') {
    steer(dt); car.step(dt, S.want); S.t = car.t;
    for (const e of car.events.splice(0)) if (e.kind === 'land') { sfx.land(e.hard); eye.vb -= 1.2 + 2.2 * e.hard; S.shake = Math.max(S.shake, 0.4 + e.hard * 0.6); }
    if (car.off > 0 && !car.flying) { if (S.t - S.scr > 0.24 || !S.scr) { S.scr = S.t; sfx.scrape(); } S.shake = Math.max(S.shake, 0.25 + 0.5 * car.off); if (S.t - S.wide > 5 && sfx.busy < 0.2) { S.wide = S.t; sfx.say([car.off > 0.5 ? (Math.random() < 0.5 ? 'grass' : 'back') : 'wide'], 1.1); } }
    const f = stage.fords.find((f) => !f.done && car.s > f.from + 1.5); if (f) { f.done = 1; if (car.s < f.to && !car.flying) { S.wet = 1; S.wetAge = 0; sfx.splash(); world.splash(car.x, car.z); spray.burst(car, f.y); eye.vz += 1.0; S.shake = 0.5; pit.wiping = 3; setTimeout(() => sfx.wiper(), 700); } }
    codriver(); health(); if (car.out) crash();
  } else if (S.mode === 'crash') {
    // off into the trees: a moment of flight, the hit, then stillness
    S.dead += dt; const hit = car.hit, k = S.dead; const slow = hit ? (k < 0.26 ? 2 : 34) : 7; car.v = Math.max(0, car.v - slow * dt); car.x += Math.sin(car.h) * car.v * dt; car.z -= Math.cos(car.h) * car.v * dt; car.thr = 0;
    if (hit) { if (k >= 0.26 && !S.crack) { S.crack = 0.01; S.shake = 1.6; eye.vz -= Math.min(5, S.endV * 0.16); eye.vb += 1.4; spray.burst(car, null); } if (S.crack) S.crack = Math.min(1, S.crack + dt * 7); if (car.v > 0.5) car.h += hit * dt * 0.9; S.tilt += (hit * 0.15 - S.tilt) * Math.min(1, dt * 3.5); const near = world.roadNear(car.x, car.z, car.x, car.z, 40); S.gy = world.height(car.x, car.z, near); car.y += (Math.max(S.gy, car.y - 1.4) - car.y) * Math.min(1, dt * 6); S.grey = Math.min(0.75, S.grey + dt * 0.35); }
    else { stage.get(car.s, car.p); car.y += (car.p.y - 0.05 - car.y) * Math.min(1, dt * 4); S.grey = Math.min(0.6, S.grey + dt * 0.25); }
  }
  if (S.mode !== 'home') { motor(dt); if (S.mode !== 'over') sfx.drive({ rpm: S.rpm, thr: S.mode === 'count' ? 0.35 : S.shiftT < 0.1 ? 0 : car.thr, v: car.v, slip: car.slip, off: car.off, air: car.flying, boost: S.boost }); }
  // the evening goes by: golden at two minutes, dark at four
  S.now = S.t < 35 ? 0 : S.t < 115 ? (S.t - 35) / 80 : S.t < 180 ? 1 + (S.t - 115) / 65 : Math.min(3, 2 + (S.t - 180) / 55);
  if (S.mode === 'run') { sky.tint(S.now); if (Math.abs(S.now - sky.asked) > 0.07) sky.queue(S.now); }
}

/* ---------- where the camera is ---------- */
const V = new T.Vector3(), Q1 = new T.Quaternion(), E1 = new T.Euler(0, 0, 0, 'YXZ'); let slope = 0;
S.cam = { x: -0.40, y: 1.21, z: 0.30, yaw: 0.62, pitch: -0.05, fov: 52 };
const HOME = { ...S.cam }, SEAT = { x: -0.31, y: 1.20, z: 0.40, yaw: 0.07, pitch: -0.075, fov: 60 };
function pose(dt) {
  const time = U.uTime.value, k = Math.min(1, car.v / 40), rough = (a, b) => Math.sin(time * a) * Math.sin(time * b + a), sh = S.shake; S.shake *= Math.exp(-dt * 5);
  const fine = calm ? 0.35 : 1, buzz = (0.0016 + 0.0040 * k) * (car.v > 0.5 ? 1 : 0.12) * (car.flying ? 0.2 : 1) * fine;
  // the body leans out of corners, dips under braking and follows the slope
  const p = stage.get(car.s + 1.4).y, q = stage.get(car.s - 1.4).y, want = S.mode === 'crash' && car.hit ? slope : car.flying ? slope - dt * 0.12 : Math.atan2(p - q, 2.8); slope += (want - slope) * Math.min(1, dt * 14);
  const g = pit.group; g.position.set(car.x, car.y + rough(31, 17) * buzz * 1.3 + rough(53, 23) * sh * 0.02 * fine, car.z);
  E1.set(slope + car.acc * 0.0042 + rough(27, 13) * buzz * 1.5 + rough(41, 19) * sh * 0.018 * fine, -(car.h + car.slip * 0.75), car.lat * 0.0052 + S.tilt + rough(23, 11) * buzz * 1.7 + rough(37, 29) * sh * 0.02 * fine); g.quaternion.setFromEuler(E1); g.updateMatrixWorld();
  // the head on its neck: a loose spring inside the belts
  const spring = (a, v, to, s = 160, d = 17) => { eye[v] += ((to - eye[a]) * s - eye[v] * d) * dt; eye[a] += eye[v] * dt; }; const n = Math.max(1, Math.ceil(dt / 0.012)); const full = dt; dt /= n; for (let i = 0; i < n; i++) { spring('x', 'vx', -car.lat * 0.0034 * fine); spring('z', 'vz', car.acc * 0.0036 * fine); spring('bob', 'vb', rough(19, 7) * buzz * 1.6, 190, 15); } dt = full;
  // eyes go to where the road goes
  const l = stage.get(car.s + Math.max(9, car.v * 0.95)), a = Math.atan2(l.x - car.x, car.z - l.z) - car.h, look = S.mode === 'run' ? Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a)) * 0.62 - car.slip * 0.4)) : 0; eye.yaw += (look - eye.yaw) * Math.min(1, dt * 4.2);
  let c = SEAT; if (S.mode === 'home') { c = { ...HOME, yaw: HOME.yaw + Math.sin(time * 0.16) * 0.07, y: HOME.y + Math.sin(time * 0.23) * 0.008 }; S.cam = c; } else if (S.mode === 'count' && S.count < 1.9) { const t = smooth(0, 1.8, S.count); c = {}; for (const i in SEAT) c[i] = S.from[i] + (SEAT[i] - S.from[i]) * t; }
  const wide = W / H, fov = c.fov + (S.mode === 'run' ? 7 * k * fine : 0) + (wide < 1.6 ? (1.6 - wide) * 14 : 0) - (wide > 2 ? 4 : 0); if (Math.abs(cam.fov - fov) > 0.02 || cam.aspect !== S.asp) { cam.fov = fov; S.asp = cam.aspect; cam.updateProjectionMatrix(); }
  cam.position.set(c.x + eye.x, c.y + eye.bob, c.z + eye.z).applyMatrix4(g.matrixWorld); E1.set(c.pitch + eye.bob * 0.5 - Math.abs(eye.yaw) * 0.03, -(c.yaw + eye.yaw), eye.x * -0.5); Q1.setFromEuler(E1); cam.quaternion.copy(g.quaternion).multiply(Q1); cam.updateMatrixWorld();
  pit.pose(car.wheel * 2.36); pit.wipe(dt); pit.kick *= Math.exp(-dt * 9); pit.lever.rotation.x = -0.10 + 0.24 * pit.kick; pit.show(S.mode === 'home' ? 'N' : S.gear, car.v * 3.6, S.rpm, Math.max(0, car.s - 6), S.t); pit.driver.visible = false;
  pit.navigator.rotation.z = car.lat * -0.0022; pit.book.position.y = 0.866 + eye.bob * 0.35;
  const s = sky.sun, f = V.set(car.x + Math.sin(car.h) * 23, car.y, car.z - Math.cos(car.h) * 23), step = 68 / Q.shadow; // moves in whole points of the shadow picture, so edges stay still
  const m = S.lit || (S.lit = { r: new T.Vector3(), u: new T.Vector3() }); m.r.set(U.uSun.value.z, 0, -U.uSun.value.x).normalize(); m.u.crossVectors(U.uSun.value, m.r); const R = Math.round(f.dot(m.r) / step) * step - f.dot(m.r), O = Math.round(f.dot(m.u) / step) * step - f.dot(m.u); f.addScaledVector(m.r, R).addScaledVector(m.u, O); s.target.position.copy(f); s.position.copy(f).addScaledVector(U.uSun.value, 80); s.target.updateMatrixWorld();
  V.set(0, -0.06, -1).transformDirection(g.matrixWorld); U.uHeadDir.value.copy(V); U.uHeadPos.value.set(0, 0.72, -2.2).applyMatrix4(g.matrixWorld).sub(cam.position); pit.cab.uCab.value = Math.min(1, U.uHead.value);
}
function render(dt) {
  S.wetAge += dt; S.wet = S.wetAge < 0.35 ? 1 : Math.max(0, S.wet - dt * (pit.wiping ? 0.55 : 0.3));
  pose(dt); if (S.mode !== 'home') world.update(car); sky.work(); spray.update(dt, car, cam); world.reflect(gl, cam, car);
  const u = lens.last.uniforms; u.exposure.value = sky.L.exp; u.wet.value = S.wet; u.wetAge.value = S.wetAge; u.crack.value = S.crack || 0; u.grey.value = S.grey || 0; u.dark.value = S.mode === 'over' ? 0.25 : 0;
  pit.glass.matrix.copy(pit.group.matrixWorld); pit.glass.matrixWorldNeedsUpdate = true; lens.draw(scene, cam, dt, pit.pane);
}

/* ---------- the clock of the page ---------- */
let last = 0, resting = false, restT = 0, spent = 0, times = [], fall = null, capped = false, hud = 0;
function stir() { clearTimeout(restT); restT = setTimeout(() => { resting = true; }, 25000); if (resting) { resting = false; last = 0; requestAnimationFrame(frame); } }
const still = () => S.paused || document.hidden || S.mode === 'over' || (resting && S.mode === 'home');
function frame(now) {
  if (still()) { if (S.mode === 'home' && resting) return; last = 0; requestAnimationFrame(frame); return; }
  requestAnimationFrame(frame);
  if (S.mode === 'home' && now - last < 30) return; // the title needs half the frames
  const real = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(0.05, real); last = now; U.uTime.value = (U.uTime.value + dt) % 3600;
  const n = Math.max(1, Math.ceil(dt / 0.0084)); for (let i = 0; i < n; i++) tick(dt / n);
  render(dt);
  if (S.mode === 'run') { if (now - hud > 80) { hud = now; $('time').textContent = clock(S.t * 100); $('dist').textContent = Math.round(car.v * 3.6) + ' km/h'; } $('hand').setAttribute('transform', `translate(${(car.wheel * 200).toFixed(1)} 0)`); }
  if (S.mode === 'run' || S.mode === 'count') pace(real);
}
/* Makes the picture smaller when this device is too slow for it. Changing the size costs a moment, so it goes by the
   middle one of many frames: a single late frame says nothing. It only grows again between two runs */
function pace(real) {
  if (real > 0.25) return; times.push(real * 1000); spent += real; if (spent < (S.mode === 'count' ? 0.8 : 1.5) || times.length < 14) return;
  const ms = times.sort((a, b) => a - b)[times.length >> 1]; times = []; spent = 0;
  if (location.hash === '#fps') tip(`${(1000 / ms).toFixed(0)} fps, picture ${lens.w}×${lens.h}`, 1700);
  if (ms < 17.6) ease++; if (ms < 20.5 || capped) return;
  ease = -99; if (fall && ms > 31 && ms < 35.5 && ms > fall.ms * 0.93 && ++fall.n > 1) { capped = true; scale = fall.from; } // smaller didn't help, as with a phone that saves power by drawing 30 a second
  else if (scale > 0.5) { fall ||= { ms, from: scale, n: 0 }; scale = Math.max(0.5, scale * (ms > 30 ? 0.76 : 0.88)); } else return;
  store.set('scale', scale); resize();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.mode === 'run' || S.mode === 'count') pause(); ac?.suspend(); } else { ac?.resume(); sfx.mute(); stir(); } });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close, wide) { $('over').innerHTML = `<div class="card ${wide ? 'wide' : ''}">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').focus(); onClose = close; mustWait = performance.now() + 450; }
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; layout(); }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function pause() { if (S.paused || (S.mode !== 'run' && S.mode !== 'count')) return; S.paused = true; drag = null; keys.l = keys.r = 0; sfx.engine(0, 0.05); paused(); }
function paused() { open(`<h2>Paused</h2><p>${clock(S.t * 100)} so far. The clock is stopped.</p>${touch ? `<div class="row">${WAYS()}</div><p class="note" id="waynote" role="status"></p>` : ''}<div class="row"><button id="ok" class="main">Carry on</button><button id="how">How to play</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`, resume); on('ok', resume); on('how', () => showHelp(paused)); on('quit', () => { S.paused = false; toStart(); }); }
async function resume() {
  if (way === 'tilt' && !(await tilt.start())) return noTilt();
  shut(); S.paused = false; last = 0; sfx.engine(0.75, 0.2); stir(); }
function toStart() { shut(); sfx.hush(); sfx.engine(0, 0.1); fresh(); S.cam = { ...HOME }; welcome(); }
function again() { shut(); sfx.hush(); fresh(); S.cam = { ...SEAT }; mode('home'); document.body.classList.remove('home'); start(); }
function showResult(isBest, saved) {
  const hit = car.health > 0;
  open(`<h2>${hit ? 'Off the road' : 'The car gave up'}</h2><p class="num">${clock(S.cs)}</p>${isBest ? '<p class="fresh">Your longest run yet</p>' : best ? `<p class="note">Your longest is ${clock(best)}</p>` : ''}
    <div class="facts"><span><b>${((car.s - 6) / 1000).toFixed(1)} km</b>driven</span><span><b>${Math.round(car.top * 3.6)} km/h</b>top speed</span><span><b>${Math.round(car.health)}%</b>car left</span></div>
    ${saved ? '<p>Time saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save time</button></form><p class="note" id="oops" role="alert" hidden></p>`}
    <div class="row"><button id="again" class="main">Drive again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}</div>`, again);
  on('again', again); on('start', toStart); on('list', () => showBoard(() => showResult(isBest, saved)));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault(); const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops'), tell = (t) => { oops.hidden = false; oops.textContent = t; };
    if (btn.disabled) return; if (!name) return tell('Type a name first.'); btn.disabled = true;
    try { await board.post(name, S.cs); if (btn.isConnected) showBoard(() => showResult(isBest, true), { name, score: S.cs }); } catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
async function showBoard(back, mine) {
  open(`<h2>Longest runs</h2><p id="msg">Loading times…</p><ol id="rows"></ol><div class="row">${mine ? '<button id="again" class="main">Drive again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'}</div>`, back);
  if (mine) { on('again', again); on('start', toStart); } else on('ok', back);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    msg.textContent = rows.length ? (board.online ? 'Time on the road before the stage ended' : 'Time on the road, saved on this device') : 'No times yet. Be the first!';
    const mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.name.toLowerCase() === mine.name.toLowerCase()) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => r.name.toLowerCase() === mine.name.toLowerCase() && r.score >= mine.score).length >= 5 ? `${mine.name} already has 5 longer runs here.` : `${clock(mine.score)} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === mark) li.className = 'me'; for (const t of [i + 1, r.name, clock(r.score)]) li.append(Object.assign(document.createElement('span'), { textContent: t })); list.append(li); });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the times. Try again in a minute.'; }
}
function showHelp(close) {
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Stay on the road as long as you can. The car works the pedals and keeps getting faster. You only steer. The leaderboard counts how long you last.</p>
    <p><b>Hold the wheel</b>${touch ? 'Slide your thumb left and right anywhere on the screen. Let go and the wheel comes back to the middle. Or pick Tilt and turn the phone like a wheel.' : 'Move the mouse left and right, or use the arrow keys or A and D. A gamepad stick works too.'}</p>
    <p><b>Listen to the calls</b>Your co-driver says which way and how tight. Six is nearly straight, one is very tight, and a hairpin turns right around.</p>
    <p><b>Turn that much</b>The bar under the call shows how far to turn the wheel for each number. Red is what this corner needs.</p>
    <p><b>Stay on the gravel</b>Grass wrecks the car bit by bit. The trees end the run.</p>
    <p><b>Tightens, into, long</b>The corner gets sharper partway, the next one follows at once, or it goes on for a while.</p></div><div class="row"><button id="ok" class="main">Got it</button>${ALL_GAMES}</div>`, close, true);
  on('ok', close);
}

/* ---------- buttons and keys ---------- */
$('go').onclick = play; $('pause').onclick = pause;
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(shut); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => look(showHelp);
addEventListener('keydown', (e) => {
  stir(); const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) { if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose(); else if (hit && e.repeat) e.preventDefault(); else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); } return; }
  const d = side(e.key); if (d && (S.mode === 'run' || S.mode === 'count')) { e.preventDefault(); if (mouse !== null) { S.key = car.wheel; mouse = null; } keys[d] = 1; return; }
  if (e.key === 'Escape' || e.key === 'p') return pause();
  if (hit && e.target.closest?.('button,a')) return; if (hit && S.mode === 'home' && !$('go').disabled) { e.preventDefault(); play(); }
});
addEventListener('keyup', (e) => { const d = side(e.key); if (d) keys[d] = 0; });
addEventListener('blur', () => { keys.l = keys.r = 0; });
function setMute(m) { muted = m; store.set('mute', m); sfx.mute(); $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!muted); if (S.mode === 'run' && !S.paused) sfx.engine(0.75, 0.05); };
setMute(muted); document.body.classList.toggle('linked', !!ALL_GAMES);
load().catch((err) => { console.error(err); $('load').hidden = true; $('go').textContent = 'Can’t start'; $('record').textContent = 'This browser can’t draw the game. Try an up to date Chrome, Safari or Firefox.'; });
/* for testing from the console */
export const debug = { S, tick, render, get car() { return car; }, get stage() { return stage; }, get gl() { return gl; }, get pit() { return pit; }, get world() { return world; }, crash, sky: () => sky, lens: () => lens };
if (location.hash === '#test') window.debug = debug;
