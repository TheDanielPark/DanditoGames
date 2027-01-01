/* Ship's Doctor: runs, buttons, cards and moving the pictures about. Rules are in engine.js, drawings in art.js */
import { Game, TUNE, THINGS } from './engine.js?v=5151dafd';
import * as art from './art.js?v=4292eb21';
import { SickbaySound } from './sound.js?v=e805019c';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-ships-doctor-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-ships-doctor-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('ships-doctor'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`, folk = (n) => plural(n, 'patient'), pts = (n) => plural(n, 'point');
const S = { mode: 'home', practice: 0, paused: false, endAt: 0 };
let best = store.get('best', null), muted = store.get('mute', false), ac = null, game = null, taught = store.get('taught', {});

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = SickbaySound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);

/* ---------- the room ---------- */
const V = { s: 1, k: 1, x: 0, y: 0, W: 0, H: 0, wide: false }, FACE = [200, 64];
let who = art.CREW[0], order = [], faces = {}, mood = '', things = [], ways = [], lift = 1, phi = 0, spin = 0, bottle = 0;
function layout() {
  const W = (V.W = $('stage').clientWidth), H = (V.H = $('stage').clientHeight), dpr = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
  const s0 = (H - 12) / 540, side = (W - 400 * s0) / 2; V.wide = side > 165; document.body.classList.toggle('wide', V.wide);
  const home = S.mode === 'home', top = V.wide ? 6 : home ? 60 : 124;
  V.s = V.wide ? s0 : Math.min(W / 396, (H - top) / 540); V.x = (W - 400 * V.s) / 2; V.y = V.wide ? 6 : top + Math.max(0, (H - top - 540 * V.s) / 2);
  if (home && !V.wide) { V.y = Math.min(H * 0.36, 300); } // the title sits above the patient's head
  if (home && V.wide) V.x = W * 0.7 - 200 * V.s;
  V.k = V.s * dpr; $('stage').style.setProperty('--col', Math.min(260, side - 40) + 'px');
  const mx = Math.ceil(H * 0.14 + 12), my = Math.ceil(W * 0.14 + 12), cx = V.x + 200 * V.s, cy = V.y + 270 * V.s, cd = Math.min(1.5, dpr);
  V.mx = mx; V.my = my; $('tilt').style.transformOrigin = `${cx}px ${cy}px`;
  art.sheet($('cabin'), W + mx * 2, H + my * 2, cd, (c) => art.cabin(c, W + mx * 2, H + my * 2, cx + mx, cy + my, V.s)); $('cabin').style.transform = `translate(${-mx}px,${-my}px)`;
  $('table').style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
  art.sheet($('bowl'), 88, 48, V.k, art.bowl); $('bowl').style.transform = 'translate(20px,492px)';
  art.sheet($('bottle'), 82, 32, V.k, art.bottle); art.sheet($('shade'), 40, 160, V.k, art.shade); $('shade').style.transformOrigin = '20px 14px'; art.sheet($('zap'), 80, 80, V.k, art.zap); art.sheet($('ghost'), 100, 110, V.k, art.ghost);
  art.sheet($('lamp'), 60, 130, dpr * 1.2, art.lamp); V.lampX = V.wide ? V.x - 34 * V.s : V.x + 46 * V.s; V.lampY = V.wide ? 0 : V.y - 14 * V.s; V.lampS = Math.max(0.5, V.s * (V.wide ? 1 : 0.72));
  const b = $('bubble'); b.style.left = V.x + 264 * V.s + 'px'; b.style.bottom = H - (V.y + 92 * V.s) + 'px'; b.style.maxWidth = Math.min(190, V.wide ? 190 : W - (V.x + 264 * V.s) - 8) + 'px'; b.style.fontSize = V.wide ? '19px' : '17px';
  const sea = $('sea'); V.sw = sea.clientWidth; V.sh = sea.clientHeight; if (V.sw) { sea.width = V.sw * dpr; sea.height = V.sh * dpr; V.sd = dpr; }
  held = null; dressPatient();
}
function dressPatient() {
  if (!game) return;
  art.sheet($('body'), 400, 540, V.k, (c) => art.body(c, who, game.wounds));
  faces = {}; for (const m of ['calm', 'talk', 'ow', 'shh', 'happy', 'gone']) faces[m] = art.sheet(document.createElement('canvas'), 150, 154, V.k, (c) => art.face(c, who, m));
  art.sheet($('face'), 150, 154, V.k, () => {}); $('face').style.transform = `translate(${FACE[0] - 75}px,${FACE[1] - 78}px)`; mood = ''; look('calm');
  for (const t of things) t.el.remove();
  $('ways').innerHTML = ''; ways = game.wounds.map((w) => { const [m, , n] = w.path, a = Math.atan2(n.y - m.y, n.x - m.x), el = document.createElement('canvas'), d = m.w + 24; el.className = 'way'; $('ways').append(el); art.sheet(el, 64, 64, V.k, (c) => art.way(c, a)); el.style.left = m.x - Math.cos(a) * d - 32 + 'px'; el.style.top = m.y - Math.sin(a) * d - 32 + 'px'; return { w, el, x: Math.cos(a) * 9, y: Math.sin(a) * 9 }; });
  things = game.wounds.map((w) => { const el = document.createElement('canvas'); el.className = 'thing'; $('things').append(el); art.sheet(el, 48, 48, V.k, (c) => art.thing(c, w.kind)); return { w, el, tray: w.out ? 1 : 0, from: [0, 0], claw: false }; });
}
function look(m) { if (m === mood || !faces[m]) return; mood = m; const c = $('face').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 9999, 9999); c.drawImage(faces[m], 0, 0); }
const put = (el, x, y, more = '') => { el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)${more}`; };
const ease = (a) => 1 - (1 - a) ** 3;
let held = null, slide = 0;
function drawRoom(dt) {
  const g = game, a = g.roll() * (calm ? 0.35 : 1), far = V.W / V.s / 2 + 230;
  spin += (-(phi - g.roll() * 1.15) * 7 - spin * 1.5) * dt; phi += spin * dt; bottle += (g.roll() * 1.25 - bottle) * Math.min(1, dt * 3);
  $('tilt').style.transform = `rotate(${(a * 5.5).toFixed(3)}deg)`;
  slide = g.phase === 'in' && S.mode === 'in' ? -far * (1 - ease(Math.min(1, g.clock / 0.8))) : g.phase === 'out' && !g.over && g.clock > 1.5 ? far * ((g.clock - 1.5) / 0.8) ** 2 : 0;
  const jx = calm ? 0 : g.shakeX, jy = calm ? 0 : g.shakeY; put($('sick'), slide + g.shakeX, g.shakeY);
  for (const t of things) {
    let x, y, z = 1, r = 0;
    if (t.tray) { t.tray = Math.min(1, t.tray + dt * 2.3); const q = t.tray, i = things.indexOf(t); x = t.from[0] + (52 + i * 12 - t.from[0]) * q; y = t.from[1] + (510 - t.from[1]) * q - Math.sin(q * Math.PI) * 70; z = 1 - 0.3 * q; r = q * 360; }
    else { if (t.w === g.held) { [x, y] = g.tip; const tug = g.tug; if (tug && t.w.kind === 'crab') r = Math.sin(g.t * 50) * 10; } else if (t.w.kind === 'crab') { [x, y] = g.crabAt(t.w); r = t.w.rest < 0 ? Math.sin(g.t * 30) * 9 : 0; } else { const p = t.w.path[t.w.at]; x = p.x; y = p.y; } x += g.shakeX + slide; y += g.shakeY; }
    if (t.w.kind === 'crab') { const up = (t.w === g.held && !!g.tug) || Math.sin(g.t * 3) > 0.7; if (up !== t.claw) { t.claw = up; art.sheet(t.el, 48, 48, V.k, (c) => art.thing(c, 'crab', up)); } }
    put(t.el, x - 24, y - 24, ` rotate(${r.toFixed(1)}deg) scale(${z.toFixed(3)})`);
  }
  if (held !== !!g.held) { held = !!g.held; art.sheet($('tool'), 40, 160, V.k, (c) => art.tool(c, held)); $('tool').style.transformOrigin = '20px 14px'; }
  const tx = g.tip[0] + g.shakeX, ty = g.tip[1] + g.shakeY; const turn = (-50 - (tx - 200) / 200 * 12).toFixed(2); lift += ((g.where ? 0 : 1) - lift) * Math.min(1, dt * 14); if (lift < 0.02 !== V.down) { V.down = !V.down; $('shade').style.visibility = V.down ? 'hidden' : 'visible'; } // held above the skin until they're in
  put($('tool'), tx - 20, ty - 14, ` rotate(${turn}deg) scale(${(1 + lift * 0.14).toFixed(3)})`); put($('shade'), tx - 20 + lift * 12, ty - 14 + lift * 16, ` rotate(${turn}deg)`);
  const shown = !g.where && g.phase === 'op'; if (shown !== V.ways) { V.ways = shown; $('ways').classList.toggle('off', !shown); } for (const v of ways) if (v.w.out) { if (v.el.isConnected) v.el.remove(); } else if (shown) { const q = calm ? 0 : Math.sin(g.t * 5) * 0.5 + 0.5; put(v.el, v.x * q, v.y * q); }
  put($('bottle'), 205 + Math.max(-88, Math.min(108, bottle * 120)), 499);
  const L = g.L, d = S.mode === 'home' ? 0.35 : L.dark, R = (270 - 150 * d) * V.s / 28, lx = V.x + (200 + phi * (60 + 95 * d)) * V.s, ly = V.y + (290 - Math.abs(phi) * 25) * V.s;
  $('dark').style.transform = `translate3d(${(lx - 256 * R).toFixed(1)}px,${(ly - 256 * R).toFixed(1)}px,0) scale(${R.toFixed(3)})`;
  const o = (0.5 + 0.46 * d).toFixed(2); if (o !== V.dim) $('dark').style.opacity = V.dim = o;
  $('lamp').style.transform = `translate3d(${V.lampX - 30 * V.lampS}px,${V.lampY}px,0) scale(${V.lampS}) rotate(${(-phi * 26).toFixed(2)}deg)`;
}
/* The next few seconds of sea, with the ship at the left */
function drawSea() {
  if (!V.sw) return; const c = $('sea').getContext('2d'), w = V.sw, h = V.sh, x0 = w * 0.17, per = (w - x0) / 4.6, g = game; c.setTransform(V.sd, 0, 0, V.sd, 0, 0);
  c.fillStyle = '#16323f'; c.fillRect(0, 0, w, h); const up = (t) => h * 0.74 - Math.min(1.15, g.height(t)) * h * 0.5 - Math.sin(t * 2.2) * 1.5;
  c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 4; x += 4) c.lineTo(x, up(g.t + (x - x0) / per)); c.lineTo(w + 4, h); c.closePath(); c.fillStyle = '#2f9a95'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#e9fff6'; c.stroke();
  const y = up(g.t); c.save(); c.translate(x0, y); c.rotate(g.roll() * 0.3); c.fillStyle = '#ffd368'; c.strokeStyle = '#2b1216'; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, -5); c.lineTo(13, -5); c.lineTo(8, 4); c.lineTo(-8, 4); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#fff6e0'; c.beginPath(); c.moveTo(0, -20); c.lineTo(10, -7); c.lineTo(0, -7); c.closePath(); c.stroke(); c.fill(); c.restore();
}
const HEART = '<svg viewBox="0 0 24 22"><path d="M12 20.500Q1 12 2 6.500 4 1 8.500 1.500 11 2 12 5 13 2 15.500 1.500 20 1 22 6.500 23 12 12 20.500Z" fill="#ee4f3a" stroke="#1b0d0a" stroke-width="1.500"/></svg>';
function hud() {
  $('hearts').innerHTML = Array.from({ length: TUNE.lives }, (_, i) => HEART.replace('<svg', `<svg class="${i < game.lives ? '' : 'out'}"`)).join(''); $('hearts').setAttribute('aria-label', `${plural(Math.max(0, game.lives), 'heart')} left`);
  $('count').textContent = `${game.saved} saved`; $('who').textContent = who.name;
}
let barWas = '';
function bar() { const p = Math.max(0, game.hp), c = p < 0.28 ? 'low' : p < 0.55 ? 'mid' : ''; $('bar').firstChild.style.transform = `scaleX(${p.toFixed(3)})`; if (c !== barWas) $('bar').className = barWas = c; }
function banner(title, text, ms) {
  const el = $('banner'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = text; el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms });
}
function pop(text, x, y, bad) {
  const el = document.createElement('b'); el.textContent = text; if (bad) el.className = 'bad'; el.style.left = Math.max(70, Math.min(V.W - 70, V.x + x * V.s)) + 'px'; el.style.top = V.y + y * V.s + 'px'; $('pops').append(el);
  el.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'translateY(-20px)', offset: 0.7 }, { opacity: 0, transform: 'translateY(-32px)' }], { duration: 1500 }).onfinish = () => el.remove();
}
let tipTimer = 0;
/* Each tip shows in one run only */
function tip(key, text, ms = 4500) {
  if (taught[key]) return; taught[key] = 1; store.set('taught', taught);
  $('tip').textContent = text; $('tip').classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms);
}
const words = (t) => { $('bubble').hidden = !t; $('bubble').textContent = t || ''; };
const any = (a) => a[Math.floor(Math.random() * a.length)];

/* ---------- a run ---------- */
const NEWS = { 1: 'One splinter. In and out.', 2: 'Something heavier this time.', 3: 'Something in there is alive.', 4: 'This one likes to talk.', 6: 'The lantern has come loose.', 9: 'He caught it with his stomach.' };
const LATER = ['The waves are getting bigger.', 'The sea won’t wait for you.', 'Mind the walls, Doctor.', 'Another one from the gun deck.', 'Hold on to something.'];
const OW = ['Ow!', 'Yowch!', 'Careful!', 'That’s attached!', 'Argh!', 'Not there!'], THANKS = ['Good as new!', 'Can I keep it?', 'Back to work, then.', 'I feel lighter!', 'You’re a wonder, Doc!'], BYE = ['Well, that’s me done.', 'I see a light. Oh, a lantern.', 'Tell the cook he was right.'];
let moodLeft = 0, owed = null;
function newPatient(n) { if (n <= art.CREW.length) who = art.CREW[n - 1]; else { const pool = art.CREW.filter((c) => c !== who); who = any(pool); } dressPatient(); hud(); bar(); words(''); moodLeft = 0; }
const mode = (m) => { S.mode = m; for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
function play() {
  document.activeElement?.blur(); Object.assign(S, { paused: false, endAt: 0 }); mode('in'); wakeSound(); $('pops').innerHTML = ''; $('tip').classList.remove('on'); $('ghost').style.opacity = 0;
  game = new Game({ patient: S.practice || 1 }); layout(); stir();
}
const spot = (w) => w.path[0];
const happen = {
  admit({ n }) { newPatient(n); banner('Patient ' + n, NEWS[n] ? (n === 9 && who.name.includes('Pike') === false ? 'That’s a whole cannonball.' : NEWS[n]) : LATER[n % LATER.length], n < 5 ? 2600 : 1900); },
  ready() { const n = game.n; if (n === 1) tip('drag', touch ? 'Drag anywhere to move the forceps. Follow the gold arrow into the wound.' : 'Hold the mouse button and drag to move the forceps. Follow the gold arrow into the wound.', 8000); if (n === 2) tip('sea', 'The little ship shows the waves coming. Move when it’s calm.', 7000); if (n === 6) tip('dark', 'The light swings with the ship. Wait for it to come back.', 5500); },
  enter() { sfx.enter(); buzz(10); tip('walls', 'You’re in. Don’t touch the sides.', 3500); },
  grab({ w }) { sfx.grab(); buzz(15); pop('Got it', ...game.tip.map((v, i) => v - i * 30)); w.kind === 'crab' ? tip('crab', 'It pulls when its claws go up. Stay in the middle.', 5500) : tip('back', 'Now bring it back out the same way.', 4500); },
  touch({ x, y }) { sfx.touch(/Nell|Inga/.test(who.name)); buzz([40, 30, 40]); moodLeft = 0.9; look('ow'); if (!(game.talking > 0)) { words(any(OW)); owed = 0.9; } zapAt(x + game.shakeX, y + game.shakeY); if (!calm) $('ouch').animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 420 }); bar(); },
  pulled({ w }) { const t = things.find((v) => v.w === w), P = spot(w); t.tray = 0.001; t.from = [P.x, P.y]; $('table').insertBefore(t.el, $('tool')); sfx.pulled(THINGS[w.kind].r > 11); buzz(25); pop(`${THINGS[w.kind].name} +${THINGS[w.kind].pts}`, P.x, P.y - 24); },
  saved({ clean, more, life }) { sfx.saved(clean); hud(); look('happy'); moodLeft = 9; words(any(THANKS)); banner(clean ? 'Steady hands!' : 'Saved!', `${life ? 'You get a heart back. ' : ''}${clean ? 'You never touched the sides. ' : ''}+${more} points`, 1900); if (life) sfx.life(); },
  lost() { sfx.lost(); hud(); bar(); look('gone'); moodLeft = 9; words(any(BYE)); $('tip').classList.remove('on'); if (!game.over && game.lives > 0) banner('Lost', `${plural(game.lives, 'heart')} left`, 1900); else banner('Lost', 'That was your last heart.', 2400); $('ghost').animate([{ opacity: 0, transform: 'translate(150px,210px) scale(.5)' }, { opacity: 1, transform: 'translate(160px,120px) scale(.9)', offset: 0.3 }, { opacity: 0, transform: 'translate(140px,-120px) scale(1.1)' }], { duration: 2100, easing: 'ease-in' }); },
  talk() { words(any(who.lines.filter((l) => l !== $('bubble').textContent))); owed = null; sfx.talk(/Nell|Inga/.test(who.name), 9); tip('talk', touch ? 'They shake when they talk. Tap their face to shush them.' : 'They shake when they talk. Click their face or press Space to shush them.', 6500); },
  hush() { words(''); },
  shush() { words(''); sfx.shush(); look('shh'); moodLeft = 1.2; pop('Shh!', 200, 62); },
  pinch() { sfx.pinch(); },
  over() { S.endAt = 0.001; sfx.end(); },
};
const buzz = (v) => { try { navigator.vibrate?.(v); } catch {} };
function zapAt(x, y) { const z = $('zap'); z.getAnimations().forEach((a) => a.cancel()); z.style.transformOrigin = '40px 40px'; z.animate([{ opacity: 1, transform: `translate(${x - 40}px,${y - 40}px) scale(.5) rotate(0deg)` }, { opacity: 1, transform: `translate(${x - 40}px,${y - 40}px) scale(1) rotate(14deg)`, offset: 0.35 }, { opacity: 0, transform: `translate(${x - 40}px,${y - 40}px) scale(1.15) rotate(20deg)` }], { duration: 380 }); }
const keys = {}; let beat = 0, heard = null;
function frame(dt) {
  if (S.mode === 'in' && !S.paused) {
    const kx = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), ky = (keys.ArrowDown || 0) - (keys.ArrowUp || 0); if (kx || ky) game.drag(kx * dt * 130, ky * dt * 130);
    for (let left = dt; left > 1e-4; left -= 1 / 60) game.step(Math.min(left, 1 / 60));
    const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    const next = game.waves.find((w) => w.t > game.t - 0.1 && w.t < game.t + 0.25); if (next && next !== heard) { heard = next; sfx.wave(Math.min(1, next.a), next.s * 0.5); }
    if (moodLeft > 0) moodLeft -= dt; else look(game.talking > 0 && Math.sin(game.t * 24) > -0.1 ? 'talk' : 'calm');
    if (owed !== null && (owed -= dt) < 0) { owed = null; if (!(game.talking > 0) && game.phase === 'op') words(''); }
    if (game.phase === 'op') { bar(); if (game.hp < 0.28 && (beat -= dt) < 0) { beat = 0.5 + game.hp * 1.6; sfx.beat(); } }
    drawSea(); if (S.endAt && (S.endAt += dt) > 2.5) return finish();
  } else if (S.mode === 'home') { game.t += dt; game.sea(); }
  drawRoom(dt);
}
let last = 0, ticking = false, resting = false, restTimer = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick);
  const ms = now - last; if (S.mode === 'home' && ms < 30) return; // the title is calm enough for half the frames
  last = now;
  if (location.hash === '#fps') { fps.push(ms); if (fps.length > 60) { $('count').textContent = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps'; fps = []; } }
  frame(Math.min(ms / 1000, 0.1));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the picture stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
new ResizeObserver(() => { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!game || !w || !h || (w === V.W && h === V.H)) return; const m = mood; layout(); look(m); drawRoom(0); drawSea(); }).observe($('stage'));

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on; finger = null; for (const k in keys) delete keys[k];
  if (on) { ac?.suspend(); if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
  else { shut(); ac?.resume(); go(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); ac?.suspend(); } else { if (!S.paused) ac?.resume(); go(); } });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close) {
  $('over').innerHTML = `<div class="card">${html}</div>`;
  $('over').hidden = false; $('over').scrollTop = 0; $('over').focus();
  onClose = close; mustWait = performance.now() + 450; // so a late tap can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on_ = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function finish() {
  const run = { saved: game.saved, points: game.points };
  const fresh = !S.practice && run.saved > 0 && (!best || run.saved > best.saved || (run.saved === best.saved && run.points > best.points));
  if (fresh) store.set('best', (best = run));
  mode('over'); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(
    `<h2>Out of hearts</h2><p class="num">${run.saved}</p><p class="pts">${run.saved === 1 ? 'patient' : 'patients'} saved, ${pts(run.points)}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is ${best.saved} saved with ${pts(best.points)}.</p>` : ''}
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.saved ? '<p class="note">Save a patient to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
    again,
  );
  on_('again', again); on_('start', toStart); on_('list', () => showBoard(() => showResult(run, fresh, saved)));
  if ($('save'))
    $('save').onsubmit = async (e) => {
      e.preventDefault();
      const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops');
      if (btn.disabled) return;
      const tell = (t) => { oops.hidden = false; oops.textContent = t; };
      if (!name) return tell('Type a name first.');
      btn.disabled = true;
      try {
        await board.post(name, run.points, run.saved);
        if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.points, level: run.saved });
      } catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with: a patient waiting on the table */
function welcome() {
  mode('home'); Object.assign(S, { paused: false, endAt: 0 }); $('ghost').getAnimations().forEach((a) => a.cancel());
  let s = 20; game = new Game({ patient: 3, rnd: () => (s = (s * 16807) % 2147483647) / 2147483647 }); game.events = []; who = art.CREW[0];
  $('line').textContent = best ? `Your best: ${folk(best.saved)} saved, ${pts(best.points)}` : 'Steady hands. Rough seas. One confused crab.';
  layout(); if (ac?.state === 'suspended') ac.resume(); stir();
}
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    list.hidden = !rows.length;
    msg.textContent = rows.length ? (board.online ? 'Most patients saved first, then points' : 'Most patients saved first, on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && (r.level > mine.level || (r.level === mine.level && r.score >= mine.score))).length >= 5 ? `${mine.name} already has 5 better runs here.` : `${mine.level} saved didn’t make the top 20 this time.`;
    rows.forEach((r, i) => {
      const li = document.createElement('li'); if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, r.level + ' saved']) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: pts(r.score) })); list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
/* How to play: small pictures of what you see in the game, and what to do about it */
const pic = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const PICS = {
  goal: pic('<path d="M20 4Q30 14 20 24T28 42" fill="none" stroke="#8f1f35" stroke-width="15" stroke-linecap="round"/><path d="M12 4a8 8 0 0 1 16 0" fill="none" stroke="#ffd368" stroke-width="3" stroke-dasharray="4 3"/><circle cx="27" cy="40" r="5" fill="#8f989d" stroke="#1b0d0a" stroke-width="2"/>'),
  drag: pic('<path d="M24 24 15 4M24 24 33 4M24 24 18 40M24 24l6 16" stroke="#c3cfd1" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="42" r="4.500" fill="none" stroke="#c3cfd1" stroke-width="3"/><circle cx="32" cy="42" r="4.500" fill="none" stroke="#c3cfd1" stroke-width="3"/><circle cx="24" cy="24" r="3" fill="#ffd368"/>'),
  sea: pic('<path d="M0 34Q8 34 14 32 22 10 30 32 38 36 48 34V46H0Z" fill="#2f9a95" stroke="#e9fff6" stroke-width="2.500"/><path d="M3 24H19L16 31H6Z" fill="#ffd368"/><path d="M11 10l8 12h-8Z" fill="#fff6e0"/>'),
  wide: pic('<path d="M14 0V12Q4 24 14 36V48M34 0V12Q44 24 34 36V48" fill="none" stroke="#f2606a" stroke-width="5"/><circle cx="24" cy="24" r="6" fill="#ffd368"/>'),
  bar: pic('<rect x="3" y="16" width="42" height="16" rx="8" fill="#1b0d0a" stroke="#fff0cf" stroke-width="3"/><rect x="7" y="20" width="18" height="8" rx="4" fill="#f0b13c"/>'),
  crab: pic('<path d="M12 26 6 16M36 26 42 16" stroke="#ef6a35" stroke-width="4"/><circle cx="6" cy="13" r="6" fill="#ef6a35"/><circle cx="42" cy="13" r="6" fill="#ef6a35"/><ellipse cx="24" cy="30" rx="15" ry="11" fill="#ef6a35"/><circle cx="18" cy="20" r="4.500" fill="#fff"/><circle cx="30" cy="20" r="4.500" fill="#fff"/><circle cx="19" cy="20" r="2" fill="#1b0d0a"/><circle cx="31" cy="20" r="2" fill="#1b0d0a"/>'),
  talk: pic('<path d="M6 6H42V32H22L12 42V32H6Z" fill="#fff6e0"/><path d="M13 15H35M13 23H28" stroke="#2a1410" stroke-width="3.500" stroke-linecap="round"/>'),
  heart: pic('<path d="M24 43Q3 26 5 15 9 5 17 6 22 7 24 13 26 7 31 6 39 5 43 15 45 26 24 43Z" fill="#ee4f3a"/>'),
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['goal', 'The goal', 'Pull everything out of each patient without touching the sides, and save as many patients as you can. The leaderboard goes by patients saved, then by points.'],
    ['drag', 'Controls', `${touch ? 'Drag anywhere on the screen to move the forceps. Your finger doesn’t have to be on them, so keep it out of the way.' : 'Hold the mouse button and drag anywhere to move the forceps. The arrow keys work too.'} Follow a gold arrow in through the gold dashes: that end is open and never hurts. Touch the thing to grab it, and come back out the same way.`],
    ['sea', 'Watch the waves', 'The little ship shows the sea about to reach you. A wave throws the forceps to one side and then the other. Stop before it hits, or push gently against it. Move fast in the calm.'],
    ['wide', 'Where to wait', 'Stop in a wide spot, or in a stretch that runs sideways, where being thrown sideways does no harm. Heavy things like bullets and cannonballs swing more.'],
    ['bar', 'The patient’s strength', `It runs down all the time, and every touch takes a big bite. Each thing you pull out gives a little back.`],
    ['crab', 'The crab', 'It wanders, so let it come to you. Once you have it, it pulls to one side each time its claws go up. Stay in the middle.'],
    ['talk', 'Talkers', `Patients shake while they talk. ${touch ? 'Tap their face' : 'Click their face or press Space'} to shush them for a while.`],
    ['heart', 'Three hearts', `Losing a patient costs one, and with none left the run is over. Every ${TUNE.lifeEvery} patients saved gives one back. Never touching the sides gives extra points.`],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div>
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input: the forceps move as far as the finger does, wherever the finger is ---------- */
let finger = null, px = 0, py = 0;
const onFace = (e) => Math.hypot((e.clientX - V.x) / V.s - FACE[0], (e.clientY - V.y) / V.s - FACE[1]) < 68;
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('#go') || S.mode !== 'in' || S.paused || e.button > 0) return; e.preventDefault();
  if (onFace(e) && game.shush()) return;
  if (finger === null) { finger = e.pointerId; px = e.clientX; py = e.clientY; try { $('stage').setPointerCapture(finger); } catch {} }
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== finger || S.mode !== 'in' || S.paused) return;
  game.drag((e.clientX - px) / V.s, (e.clientY - py) / V.s); px = e.clientX; py = e.clientY;
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === finger) finger = null; });
addEventListener('blur', () => { finger = null; for (const k in keys) delete keys[k]; });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const peek = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => peek(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : peek(showHelp));
addEventListener('keyup', (e) => { delete keys[e.key]; });
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (hit && e.target.closest?.('button,a')) { if (e.repeat) e.preventDefault(); return; }
  if (S.mode === 'in') {
    if (e.key.startsWith('Arrow')) { e.preventDefault(); keys[e.key] = 1; } else if (hit) { e.preventDefault(); if (!e.repeat) game.shush(); } else if (e.key === 'Escape' || e.key === 'p') pause(true);
  } else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) {
  muted = m; store.set('mute', m); sfx.mute();
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#patient-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.max(1, +m[1]) : 0; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
art.dark($('dark')); setMute(muted); readHash(); welcome();
document.fonts.load('400 40px Title').catch(() => {}).then(() => { $('go').disabled = false; $('go').textContent = 'Scrub in'; });
if (location.hash === '#test') Object.assign(window, { S, V, play, getGame: () => game, setGame: (n) => { S.practice = n; play(); S.practice = 0; } });
