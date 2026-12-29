/* Last Light: runs, buttons and cards. Rules are in engine.js, the picture in view.js */
import { Game, TUNE, SHIPS, angleOf } from './engine.js?v=a7535356';
import { View } from './view.js?v=0a7a40df';
import { StormSound } from './sound.js?v=5542753b';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-last-light-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-last-light-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('last-light'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`, folk = (n) => plural(n, 'person', 'people');
const S = { mode: 'home', dawn: 0, dawnAt: 0, end: 0, endAt: 0, practice: 0, how: '', paused: false };
let best = store.get('best', null), muted = store.get('mute', false), ac = null, game = null, keys = 0, taught = store.get('taught', {});

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = StormSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);

/* ---------- the picture ---------- */
const view = View($('sea'), calm);
view.onThunder = () => sfx.thunder();
const LAMP = '<svg viewBox="0 0 22 29"><path d="M7 5q0-4 4-4t4 4M3.500 27.500h15M5 9h12l1.500 15h-15Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M6 6h10v3H6Z" fill="currentColor"/><path class="lit" d="M11 11q5 6 3.500 9-1 3-3.500 3t-3.500-3q-1.500-3 3.500-9Z" fill="#ffd368"/></svg>';
function hud() {
  $('lamps').innerHTML = Array.from({ length: TUNE.lamps }, (_, i) => LAMP.replace('<svg', `<svg class="${i < game.lamps ? '' : 'out'}"`)).join('');
  $('lamps').setAttribute('aria-label', `${plural(Math.max(0, game.lamps), 'lamp')} left`);
  $('night').textContent = 'Night ' + game.night; $('people').textContent = `${folk(game.people)} home`;
}
function hornBar() {
  const left = TUNE.horn - Math.round(game.horn * TUNE.horn), full = left <= 0, word = game.quiet > 0 ? 'Horn' : full ? 'Sound the horn' : `Horn in ${plural(left, 'ship')}`;
  $('fill').style.transform = `scaleX(${game.horn})`; $('horn').classList.toggle('full', full); if ($('word').textContent !== word) $('word').textContent = word;
}
function banner(title, text, ms) {
  const el = $('banner'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = text;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0, transform: calm ? 'none' : 'translateY(14px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: ms });
}
function pop(text, s, bad) {
  const [x, y] = view.at(s.x, s.z), el = document.createElement('b'), W = innerWidth;
  el.textContent = text; if (bad) el.className = 'bad'; el.style.left = Math.max(70, Math.min(W - 70, x)) + 'px'; el.style.top = y - 34 + 'px'; $('pops').append(el);
  el.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'translateY(-22px)', offset: 0.7 }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: 1700 }).onfinish = () => el.remove();
}
let tipTimer = 0;
/* Each tip shows in one run only */
function tip(key, text, ms = 4500) {
  if (taught[key]) return;
  taught[key] = 1; store.set('taught', taught);
  $('tip').textContent = text; $('tip').classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms);
}

/* ---------- a run ---------- */
const NEWS = {
  1: 'Sweep the light over a ship and it finds its way home.', 2: 'Big ships need the light for longer.', 3: 'Something is following the light. Keep it moving.', 4: 'Fog is rolling in.',
  5: 'One of these ships has nobody on it. Don’t light it home.', 6: 'A liner is out there, with 240 people on it.', 7: 'Fog again, and it’s still hungry.', 10: 'There are two of them.',
};
const LATER = ['The storm is getting worse.', 'More ships than ever tonight.', 'You can’t save them all.', 'It knows this light by now.'];
/* The corners with the lamps, the buttons and the horn: ships don't appear under them */
function covered() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight, X = (x) => x / w * 2 - 1, Y = (y) => 1 - y / h * 2, wide = w / h >= 1.2;
  return [[-2, Y(130), X(150), 2], [X(w - (ALL_GAMES ? 235 : 180)), Y(105), 2, 2], ...(wide ? [[X(w - 300), -2, 2, Y(h - 100)]] : [])];
}
function play() {
  document.activeElement?.blur();
  game = new Game({ aspect: view.aspect, covered: covered(), night: S.practice || 1 });
  Object.assign(S, { mode: 'in', dawn: 0, dawnAt: 0, end: 0, endAt: 0, how: '', paused: false });
  mode('in'); wakeSound(); hud(); hornBar(); view.low(0); stir();
  $('pops').innerHTML = ''; $('tip').classList.remove('on');
}
const mode = (m) => { S.mode = m; document.body.classList.remove('dark'); for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
const side = (s) => { const [x] = view.at(s.x, s.z); return (x / innerWidth - 0.5) * 1.4; };
const happen = {
  night({ night }) { hud(); hornBar(); banner('Night ' + night, NEWS[night] || LATER[night % LATER.length], night < 7 ? 4200 : 3000); if (night === 1) setTimeout(() => S.mode === 'in' && tip('drag', touch ? 'Drag anywhere to swing the light' : 'Move the mouse to swing the light', 6000), 1800); if (TUNE.things(night) && night > 2) setTimeout(() => S.mode === 'in' && sfx.groan(0.7), 1500); },
  found({ ship }) { sfx.found(side(ship)); tip('ring', 'The gold ring shows how long it remembers the way.', 5500); },
  lost({ ship }) { sfx.lost(side(ship)); tip('lost', 'A red ring means it’s lost. Light it again.', 5000); },
  home({ ship, ready }) { pop('+' + ship.people, ship); sfx.home(ship.kind, side(ship)); if (ready) sfx.ready(); hud(); },
  wreck({ ship }) { pop(`${folk(ship.people)} lost`, ship, true); sfx.wreck(side(ship)); sfx.lampOut(); hud(); dim(); },
  eaten({ ship }) { pop(`${folk(ship.people)} lost`, ship, true); sfx.eaten(side(ship)); sfx.lampOut(); hud(); dim(); tip('lure', 'It goes where the light rests. Sweep, don’t hold.', 5500); },
  curse({ ship }) { pop('Nobody on board', ship, true); sfx.ghost(0); sfx.lampOut(); hud(); dim(); },
  ghost({ ship }) { sfx.ghost(side(ship)); },
  horn() { sfx.horn(); if (navigator.vibrate) try { navigator.vibrate(60); } catch {} },
  rise({ thing }) { sfx.groan(0.6, side(thing)); },
  dawn({ home, lost, relit }) { S.dawnAt = 0.001; sfx.dawn(); banner('Dawn', `${plural(home, 'ship')} home${lost ? `, ${lost} lost` : ', none lost'}.${relit ? ' One lamp is lit again.' : ''}`, 3600); hud(); },
  over({ how }) { S.how = how; S.endAt = 0.001; sfx.end(); view.low(1); document.body.classList.add('dark'); $('tip').classList.remove('on'); },
};
let flicker = 0;
const dim = () => { flicker = 0.9; };
function frame(dt) {
  if (S.mode === 'in' && !S.paused) {
    if (keys) game.want = game.aim + keys * 0.7;
    for (let left = dt; left > 0; left -= 1 / 60) game.step(Math.min(left, 1 / 60));
    if (game.quiet > 0 || game.horn !== S.horn) { S.horn = game.horn; hornBar(); }
    const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    if (S.dawnAt) { // the sun looks in for a moment, then the next night starts
      S.dawnAt += dt; const a = S.dawnAt; S.dawn = Math.min(1, a / 1.3, Math.max(0, (4.6 - a) / 1.4));
      if (a > 4 && game.done) game.startNight(game.night + 1);
      if (a > 4.7) S.dawnAt = S.dawn = 0;
    }
    if (S.endAt) { S.endAt += dt; if (game.things.length) S.end = Math.min(1, Math.max(0, (S.endAt - 0.8) / 2.2)); if (S.endAt > 1.3 && !S.lit) { S.lit = 1; view.flash(1); sfx.thunder(); } if (S.endAt > 4.3) { S.lit = 0; finish(); } }
    let near = 0; if (!game.over) for (const t of game.things) if (t.up > 0.3) for (const s of game.ships) if (s.state === 'sail' && s.people) near = Math.max(near, 1 - Math.hypot(s.x - t.x, s.z - t.z) / 5);
    sfx.dread(near);
  } else if (S.mode === 'home') { game.aim = (game.aim + dt * 0.42) % (Math.PI * 2); for (const s of game.ships) { s.x += Math.sin(s.heading) * dt * 0.05; s.z -= Math.cos(s.heading) * dt * 0.05; } }
  flicker = Math.max(0, flicker - dt);
  const on = game.over ? 0 : flicker > 0 && Math.sin(flicker * 40) > 0.1 ? 0.15 : 1;
  view.draw(game, dt, { dawn: S.dawn, lampOn: on, end: S.end, plain: S.mode !== 'in' || game.over });
}
let last = 0, ticking = false, resting = false, restTimer = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick);
  const ms = now - last;
  if (S.mode === 'home' && ms < 30) return; // the title is calm enough for half the frames
  last = now;
  if (S.mode === 'in') view.pace(ms);
  if (location.hash === '#fps') { fps.push(ms); if (fps.length > 60) { $('people').textContent = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps, sharpness ' + view.ratio.toFixed(2); fps = []; } }
  frame(Math.min(ms / 1000, 0.1));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the picture stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
function resize() { view.size(); if (game) { game.setShape(view.aspect, covered()); if (!ticking) view.draw(game, 0, { dawn: S.dawn, lampOn: game.over ? 0 : 1, end: S.end, plain: S.mode !== 'in' }); } }
new ResizeObserver(resize).observe($('stage'));

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on;
  if (on) { sfx.dread(0); ac?.suspend(); keys = 0; if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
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
const ENDS = { wreck: 'The rocks took the last ship.', eaten: 'It took the last ship.', curse: 'You lit an empty ship home.' };
function finish() {
  const run = { night: game.night, people: game.people };
  const fresh = !S.practice && run.people > 0 && (!best || run.night > best.night || (run.night === best.night && run.people > best.people));
  if (fresh) store.set('best', (best = run));
  mode('over'); sfx.dread(0); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(
    `<h2>Your light went out</h2><p>${ENDS[S.how] || ''}</p><p class="num">Night ${run.night}</p><p class="pts">${folk(run.people)} home</p>
     ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is night ${best.night} with ${folk(best.people)}.</p>` : ''}
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.people ? '<p class="note">Bring a ship home to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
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
        await board.post(name, run.people, run.night);
        if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.people, level: run.night });
      } catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with: the lighthouse from the water */
function welcome(now) {
  mode('home'); Object.assign(S, { dawn: 0, dawnAt: 0, end: 0, endAt: 0, paused: false });
  game = new Game({ aspect: view.aspect, night: 1 }); game.events = [];
  const ship = (kind, x, z, heading) => ({ kind, ...SHIPS[kind], x, z, heading, state: 'sail', know: 1, full: 1, learnt: 0, danger: 0, lit: 0.4, id: x });
  game.rocks = [{ x: -4.6, z: -3.2, r: 0.8, seed: 3 }, { x: 3.7, z: -6.5, r: 0.7, seed: 9 }, { x: -7.5, z: -9, r: 0.9, seed: 5 }, { x: 4.4, z: 1.4, r: 0.5, seed: 2 }];
  game.ships = [ship('liner', 2.4, -11, -1.9), ship('sail', -3, 0.8, 1.2)]; game.aim = 2.2; // it swings past the viewer soon after
  $('line').textContent = best ? `Your best: night ${best.night}, ${folk(best.people)} home` : 'Guide the ships home. Watch what follows the light.';
  view.low(1, now); if (ac?.state === 'suspended') ac.resume(); sfx.dread(0); stir();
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
    msg.textContent = rows.length ? (board.online ? 'Most nights first, then people' : 'Most nights first, on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && (r.level > mine.level || (r.level === mine.level && r.score >= mine.score))).length >= 5 ? `${mine.name} already has 5 better runs here.` : `Night ${mine.level} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => {
      const li = document.createElement('li'); if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, 'Night ' + r.level]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: folk(r.score) })); list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
/* How to play: small pictures of what you see in the game, and what to do about it */
const pic = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const HULL = '<path d="M14 25h20l-4 7H18Z" fill="#fff0cf"/><path d="M20 18h8v6h-8Z" fill="#c5372a"/>';
const PICS = {
  home: pic('<path d="M12 44 16 18h9l4 26Z" fill="#fff0cf"/><path d="M15 26h11l1 8H14ZM14 12l6.500-7 6.500 7Z" fill="#c5372a"/><path d="M16 12h9v6h-9Z" fill="#ffd368"/><path d="M5 44h38" stroke="#3fae9b" stroke-width="4" stroke-linecap="round"/>'),
  beam: pic('<path d="M10 40 34 3l12 15Z" fill="#fff0cf" opacity=".75"/><path d="M6 45l2-15h7l2 15Z" fill="#c5372a"/><circle cx="11.500" cy="27" r="4" fill="#ffd368"/>'),
  gold: pic('<circle cx="24" cy="24" r="20" fill="none" stroke="#ffd368" stroke-opacity=".25" stroke-width="4"/><path d="M24 4a20 20 0 1 1-20 20" fill="none" stroke="#ffd368" stroke-width="4"/>' + HULL),
  red: pic('<circle cx="24" cy="24" r="20" fill="none" stroke="#ff5a45" stroke-width="4" stroke-dasharray="8 4.570"/>' + HULL),
  thing: pic('<path d="M14 26q-6 8-3 18M20 29q-3 8-1 16M28 29q3 8 1 16M34 26q6 8 3 18" fill="none" stroke="#3fae9b" stroke-width="3" stroke-linecap="round"/><ellipse cx="24" cy="18" rx="15" ry="14" fill="#6b3a48"/><ellipse cx="24" cy="17" rx="8" ry="6" fill="#ffd368"/><path d="M20 17h8" stroke="#10201f" stroke-width="3" stroke-linecap="round"/>'),
  horn: pic('<path d="M6 19h10L34 8v32L16 29H6Z" fill="#ffd368"/><path d="M39 17q4 7 0 14M43 12q7 12 0 24" fill="none" stroke="#ffd368" stroke-width="3" stroke-linecap="round"/>'),
  ghost: pic('<path d="M9 33h30l-5 8H14Z" fill="#7fe0c0" opacity=".8"/><path d="M23 6v26M21 9 9 28h12ZM26 12l11 16H26Z" fill="#7fe0c0" stroke="#7fe0c0" opacity=".6"/>'),
  lamp: LAMP,
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['home', 'The goal', 'Get every ship past the rocks and home to your lighthouse, and last as many nights as you can. The leaderboard goes by night, then by people brought home.'],
    ['beam', 'Controls', `${touch ? 'Drag anywhere to swing the light, and tap the button to sound the horn.' : 'Move the mouse to swing the light, and click the button to sound the horn. On a keyboard, use the left and right arrows and Space.'} A ship you light up sails home by itself, around the rocks.`],
    ['gold', 'Gold ring: it knows the way', 'The ring runs down like a timer. Flick the light over a ship until its ring is gold, then move on to the next one.'],
    ['red', 'Red ring: it’s lost', 'It drifts onto a rock unless you light it again. Go to red rings first, then to gold rings that are nearly empty. Big ships need the light for longer.'],
    ['thing', 'The monster follows your light', 'It comes from night 3 and sinks any ship it touches. It swims to where the light rests, but it’s slow to notice.<br><b>Keep the light moving.</b> When it gets near a ship, rest the light on empty water on the other side to pull it away. Your ships keep sailing while their rings are gold.'],
    ['horn', 'The horn is your way out', `Sound it when things go wrong. The monster dives for ${TUNE.hornTime} seconds and every ship learns the way. Bring ${TUNE.horn} ships home to fill it again.`],
    ['ghost', 'Don’t light the ghost ships', 'From night 5, pale green ships with no ring and no number are empty. One that gets home costs you a lamp. Keep the light off them and they fade away.'],
    ['lamp', 'Three lamps', 'Every ship lost puts one out, and with none left the run is over. Every dawn lights one again.'],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div>
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input ---------- */
let finger = null;
const point = (e) => { if (S.mode === 'in' && !S.paused) { const [x, z] = view.aim(e.clientX, e.clientY); if (Math.hypot(x, z) > 0.35) game.want = angleOf(x, z); } };
$('stage').addEventListener('pointerdown', (e) => { if (e.target.closest('button') || (finger !== null && e.pointerType !== 'mouse')) return; finger = e.pointerId; point(e); });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.pointerId === finger) point(e); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === finger) finger = null; });
addEventListener('blur', () => { finger = null; keys = 0; });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
const blow = () => { if (S.mode === 'in' && !S.paused && game.blowHorn()) hornBar(); };
$('horn').addEventListener('pointerdown', (e) => { e.preventDefault(); wakeSound(); blow(); });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
const ARROWS = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
addEventListener('keyup', (e) => { if (ARROWS[e.key] === keys) keys = 0; });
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
    if (ARROWS[e.key]) { e.preventDefault(); keys = ARROWS[e.key]; } else if (hit) { e.preventDefault(); if (!e.repeat) blow(); } else if (e.key === 'Escape' || e.key === 'p') pause(true);
  } else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) {
  muted = m; store.set('mute', m); sfx.mute();
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#night-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.max(1, +m[1]) : 0; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(muted); readHash(); view.size(); welcome(true);
document.fonts.load('700 84px Bold').catch(() => {}).then(() => { view.warm(); $('go').disabled = false; $('go').textContent = 'Light the lamp'; go(); });
if (location.hash === '#test') Object.assign(window, { S, view, play, get game() { return game; }, getGame: () => game });
