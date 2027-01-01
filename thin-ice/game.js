/* Thin Ice: runs, buttons and cards. Rules are in engine.js, the picture in view.js */
import { Game, TUNE } from './engine.js?v=89386b75';
import { View } from './view.js?v=8012fb94';
import { IceSound } from './sound.js?v=5afc7778';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-thin-ice-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-thin-ice-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('thin-ice'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const metres = (n) => n.toLocaleString('en') + ' m';
const S = { mode: 'home', endAt: 0, practice: 0, paused: false };
let best = store.get('best', 0), muted = store.get('mute', false), ac = null, game = null, taught = store.get('taught', {});

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = IceSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const buzz = (p) => { if (navigator.vibrate) try { navigator.vibrate(p); } catch {} };

/* ---------- the picture ---------- */
const view = View($('lake'), calm);
function text(el, t) { if (el.textContent !== t) el.textContent = t; }
function hud() {
  text($('metres'), metres(game.metres));
  const to = game.islands[game.stage + 1]; text($('next'), game.land ? 'Safe on land' : `Island in ${Math.max(1, Math.round(to.z - 2.5 - game.z))} m`);
  $('wet').hidden = !game.wet; document.body.classList.toggle('wet', game.wet);
}
function banner(title, line, ms) {
  const el = $('banner'); text(el.querySelector('b'), title); text(el.querySelector('span'), line);
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0, transform: calm ? 'none' : 'translateY(14px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: ms });
}
let tipTimer = 0;
/* Each tip shows in one run only */
function tip(key, line, ms = 4500) {
  if (taught[key]) return;
  taught[key] = 1; store.set('taught', taught);
  $('tip').textContent = line; $('tip').classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms);
}

/* ---------- a run ---------- */
const NEWS = ['', 'Thinner from here, and snow is hiding the cracks.', 'Listen. Something is knocking from below.', 'A snowstorm is coming in.', 'The air is clear. It can hear you better.'];
const LATER = ['The ice is thinner than ever.', 'Nobody has come this far in winter.', 'It’s still following you.'];
function play() {
  document.activeElement?.blur();
  game = new Game({ start: S.practice });
  Object.assign(S, { mode: 'in', endAt: 0, paused: false });
  mode('in'); wakeSound(); hud(); stir(); keys.clear(); finger = null;
  $('tip').classList.remove('on'); view.draw(game, 0, { snap: false });
  banner('Cross the lake', 'Pale ice is thick. Dark ice is thin.', 3600);
  setTimeout(() => S.mode === 'in' && !S.paused && tip('walk', touch ? 'Hold and drag to walk. Go past the circle to run.' : 'Use the arrow keys or hold the mouse button to walk. Hold Shift to run.', 6500), 500);
}
const mode = (m) => { S.mode = m; document.body.classList.remove('dark', 'wet'); for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
const side = (x) => Math.max(-1, Math.min(1, (x - game.x) / 7));
let singAt = 3;
const happen = {
  step({ run, land, snow }) { sfx.step(run, land, snow); if (snow && !land) view.bits(game.x, game.z, run ? 5 : 2, 1.1, 0.8, 3); if (run && !land) { view.shake(0.22); tip('run', 'Running cracks all the ice around you.', 4000); } },
  creak() { sfx.creak(); buzz(15); tip('creak', 'It creaks before it breaks. Keep moving.', 4000); },
  give() { sfx.give(); view.shake(0.5); buzz([30, 30, 40]); tip('give', 'It’s going! Step off, fast.', 3000); },
  break({ p, near }) { if (near < 15) { sfx.shatter(Math.max(0.12, 1 - near / 13), side(p.x)); if (near < 9) view.bits(p.x, p.z, near < 4 ? 7 : 3, 2.4, 1.2, 7); } },
  plunge({ last }) { sfx.plunge(); view.bits(game.x, game.z, 40, 4.2, 2, 7); view.shake(0.9); buzz(200); hud(); if (last) { S.endAt = 0.001; sfx.end(); document.body.classList.add('dark'); $('tip').classList.remove('on'); } },
  out() { sfx.out(); hud(); banner('Soaked', 'Fall in again before the next fire and it’s over.', 3200); },
  island({ n }) { sfx.island(); banner(n === 1 ? 'First island' : 'Island ' + n, NEWS[n] || LATER[n % LATER.length], 4200); hud(); tip('rest', 'You’re safe here, and the fire dries you off.', 5000); },
  knock({ n, x, z }) { sfx.knock(n, side(x)); view.knock(x, z, game.at(x, z)?.snow); view.shake(0.18 + n * 0.06); buzz(25); tip('knock', 'It knocks where you’re heading. Don’t be there.', 4500); },
  smash({ x, z }) { sfx.smash(side(x)); view.bits(x, z, 50, 5, 2.4, 9); view.shake(1); buzz(120); },
};
function frame(dt) {
  if (S.mode === 'in' && !S.paused) {
    steer(); for (let left = dt; left > 0; left -= 1 / 60) game.step(Math.min(left, 1 / 60));
    const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    if (!S.endAt) {
      hud(); const h = game.hand, close = Math.max(0, 1 - (game.z - game.front) / 9);
      if (close > 0.45 && !game.land) tip('behind', 'The ice behind you is breaking up. Don’t wait for it.', 4500);
      if (game.stage === TUNE.snow && game.on?.snow) tip('snow', 'You can’t see cracks under snow. Listen for the creak.', 4500);
      sfx.air(game.land ? 0 : close, h && !h.up ? 1 : 0, game.stage >= TUNE.storm && game.stage % 2 ? 1 : 0);
      if ((singAt -= dt) < 0) { singAt = 3 + Math.random() * 7; sfx.sing(0.05 + Math.random() * 0.06, Math.random() * 2 - 1); }
    } else { S.endAt += dt; if (S.endAt > 3.1) finish(); }
  } else if (S.mode === 'home') game.t += dt;
  view.draw(game, dt, { low: S.mode === 'home' ? 1 : 0, plain: S.mode === 'home' });
}
let last = 0, ticking = false, resting = false, restTimer = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick);
  const ms = now - last;
  if (S.mode === 'home' && ms < 30) return; // the title is calm enough for half the frames
  last = now;
  if (S.mode === 'in') view.pace(ms);
  if (location.hash === '#fps') { fps.push(ms); if (fps.length > 60) { document.title = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps'; $('tip').textContent = document.title + ', sharpness ' + view.ratio.toFixed(2); $('tip').classList.add('on'); fps = []; } }
  frame(Math.min(ms / 1000, 0.1));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the picture stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
function resize() { view.size(); if (game && !ticking) view.draw(game, 0, { low: S.mode === 'home' ? 1 : 0, plain: S.mode === 'home' }); }
new ResizeObserver(resize).observe($('stage'));

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on; finger = null; keys.clear(); pad();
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
  const run = { m: game.metres, how: game.how, isle: game.stage }, fresh = !S.practice && run.m > best;
  if (fresh) store.set('best', (best = run.m));
  mode('over'); finger = null; pad(); sfx.air(0, 0, 0); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(
    `<h2>The lake took you</h2><p>${run.how === 'hand' ? 'It got tired of knocking.' : 'The ice gave way, and you were already soaked.'}</p><p class="num">${metres(run.m)}</p>
     ${run.isle ? `<p class="pts">${run.isle === 1 ? '1 island' : run.isle + ' islands'} reached</p>` : ''}
     ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is ${metres(best)}.</p>` : ''}
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.m ? '' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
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
        await board.post(name, run.m);
        if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.m });
      } catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
    };
}
function again() { shut(); play(); }
function welcome(now) {
  mode('home'); Object.assign(S, { endAt: 0, paused: false });
  let q = 20270; game = new Game({ rnd: () => (q = (q * 16807) % 2147483647) / 2147483647 }); game.z = 9; game.x = -0.3; game.need(); game.face = 0.25;
  for (const [x, z, v] of [[0.6, 12.2, 0.8], [-1.8, 11.4, 0.55], [-0.4, 9.4, 0.5], [1.9, 14.5, 0.6]]) { const p = game.at(x, z); if (p?.hp) { p.dmg = p.hp * v; p.ox = x; p.oz = z; } }
  $('line').textContent = best ? `Your best: ${metres(best)}` : 'Cross the lake. Listen to the ice.';
  view.draw(game, 0, { low: 1, plain: true, snap: !!now }); if (ac?.state === 'suspended') ac.resume(); sfx.air(0, 0, 0); stir();
}
function toStart() { shut(); welcome(true); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    list.hidden = !rows.length;
    msg.textContent = rows.length ? (board.online ? 'Furthest across the ice' : 'Furthest across the ice, on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && r.score >= mine.score).length >= 5 ? `${mine.name} already has 5 better runs here.` : `${metres(mine.score)} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => {
      const li = document.createElement('li'); if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, metres(r.score)]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
/* How to play: small pictures of what you see in the game, and what to do about it */
const pic = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const PICS = {
  goal: pic('<path d="M4 38q20-14 40 0v6H4Z" fill="#dbe8f0"/><path d="M14 31V19h14v12Z" fill="#6b4226"/><path d="M11 20 21 10l10 10Z" fill="#dbe8f0"/><path d="M18 22h6v5h-6Z" fill="#ffc061"/><path d="M37 33q-5-5 0-12 5 7 0 12Z" fill="#ff8a3a"/>'),
  walk: pic('<circle cx="24" cy="11" r="6" fill="#c8281c"/><path d="M17 18h14l3 14H14Z" fill="#c8281c"/><path d="m20 32-4 11M28 32l4 11" stroke="#eef6fb" stroke-width="4" stroke-linecap="round"/><path d="M37 20v9" stroke="#eef6fb" stroke-width="2"/><circle cx="37" cy="33" r="4" fill="#ffc061"/>'),
  ice: pic('<path d="M3 24 14 8l15 3-3 20-16 5Z" fill="#a9c6d8"/><path d="m32 12 13 6-2 17-14 4-1-9Z" fill="#0c3346" stroke="#4a6579"/>'),
  still: pic('<path d="M5 15 22 5l21 9 1 20-20 10L6 35Z" fill="#7fa3b8"/><path d="M24 24 14 9M24 24l17-7M24 24l9 17M24 24 7 29M24 24 12 39M32 21l3-9M17 26l-2 7" stroke="#fff" stroke-width="2" fill="none"/>'),
  snow: pic('<path d="M5 15 22 5l21 9 1 20-20 10L6 35Z" fill="#dbe8f0"/><path d="M14 20h1M24 14h1M33 21h1M20 30h1M30 33h1" stroke="#8fa9bb" stroke-width="3" stroke-linecap="round"/>'),
  knock: pic('<circle cx="24" cy="26" r="20" fill="none" stroke="#7fd8c8" stroke-width="2" opacity=".6"/><circle cx="24" cy="26" r="14" fill="none" stroke="#7fd8c8" stroke-width="2"/><path d="M19 38V27l-4-9M22 26l-1-12M26 26l1-12M29 27l4-9v20Z" stroke="#9fb8a8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="#9fb8a8"/>'),
  wet: pic('<path d="M24 4q14 18 14 27a14 14 0 0 1-28 0Q10 22 24 4Z" fill="#9fe0ff"/><path d="M17 31a7 7 0 0 0 6 7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'),
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['goal', 'The goal', 'Walk as far across the frozen lake as you can. Your score is the distance in metres. Islands are safe: rest as long as you like.'],
    ['walk', 'Controls', touch ? 'Hold anywhere and a circle appears. Drag the way you want to go: inside the circle you walk, past its edge you run. Let go to stop.' : 'Walk with the arrow keys or WASD, and hold Shift to run. Or hold the mouse button to walk toward the pointer: close by to walk, far away to run.'],
    ['ice', 'Pale is thick, dark is thin', 'Look a few steps ahead and plan a way over the pale plates. Black water is a hole.'],
    ['still', 'Walk. Don’t stop, don’t run', 'Standing still wears through the plate under you, faster every second. Running cracks every plate around you, so save it for emergencies. When a plate shakes, step off it at once.<br><b>You can’t go back.</b> The ice behind you breaks up and keeps coming.'],
    ['snow', 'Snow hides the cracks', 'After the first island you can’t always see how thick the ice is. It always creaks before it breaks, so listen and move on.'],
    ['knock', 'Something knocks', 'From the second island on, three knocks mean a hand is about to come up through the ice. It aims where you’re heading: turn, stop, or run past. Running and standing still bring it sooner.'],
    ['wet', 'Falling in', 'You climb out of the water once, soaked. Fall in again before you reach an island and the run is over. The fire there dries you.'],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div>
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input ---------- */
/* A finger drags from wherever it lands, so it never has to cover the ice ahead. A mouse points at the place to walk to */
let finger = null; const keys = new Set(); let shift = false;
const ARROWS = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] }, name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
function steer() {
  let x = 0, z = 0, run = false;
  for (const k of keys) { x += ARROWS[k][0]; z += ARROWS[k][1]; }
  if (x || z) run = shift;
  else if (finger) {
    if (finger.mouse) { const [mx, my] = view.at(game.x, game.z, 0.3), dx = finger.x - mx, dy = (my - finger.y) * 1.45, l = Math.hypot(dx, dy); if (l > 16) { x = dx; z = dy; run = shift || (finger.run = l > innerHeight * (finger.run ? 0.46 : 0.52)); } }
    else { const dx = finger.x - finger.ox, dy = finger.oy - finger.y, l = Math.hypot(dx, dy); if (l > 9) { x = dx; z = dy; finger.run = run = l > (finger.run ? RIM - 8 : RIM); } }
  }
  game.move = { x, z, run }; pad();
}
/* The circle stays where the finger landed: inside it you walk, past its edge you run */
const RIM = 62;
function pad() {
  const f = finger && !finger.mouse && S.mode === 'in' && !S.paused && !S.endAt ? finger : null, el = $('pad'); el.hidden = !f; if (!f) return;
  const dx = f.x - f.ox, dy = f.y - f.oy, k = Math.min(1, RIM / (Math.hypot(dx, dy) || 1));
  el.style.transform = `translate(${f.ox}px,${f.oy}px)`; el.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; el.classList.toggle('run', !!f.run);
}
$('stage').addEventListener('pointerdown', (e) => { if (S.mode !== 'in' || S.paused || e.target.closest('button') || e.button || finger) return; finger = { id: e.pointerId, mouse: e.pointerType === 'mouse', x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY }; });
addEventListener('pointermove', (e) => { if (finger?.id === e.pointerId) { finger.x = e.clientX; finger.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (finger?.id === e.pointerId) finger = null; });
addEventListener('blur', () => { finger = null; keys.clear(); shift = false; });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
addEventListener('keyup', (e) => { keys.delete(name(e)); shift = e.shiftKey; });
addEventListener('keydown', (e) => {
  shift = e.shiftKey; const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (hit && e.target.closest?.('button,a')) { if (e.repeat) e.preventDefault(); return; }
  if (S.mode === 'in') { if (ARROWS[name(e)]) { e.preventDefault(); keys.add(name(e)); } else if (e.key === 'Escape' || name(e) === 'p') pause(true); }
  else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) {
  muted = m; store.set('mute', m); sfx.mute();
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#island-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.min(70, +m[1]) : 0; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(muted); readHash(); view.size(); welcome(true);
Promise.all(['200 80px Title', '500 44px Num'].map((f) => document.fonts.load(f))).catch(() => {}).then(() => { view.warm(); $('go').disabled = false; $('go').textContent = 'Step onto the ice'; go(); });
if (location.hash === '#test') Object.assign(window, { S, view, play, getGame: () => game });
