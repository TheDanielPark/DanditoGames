/* No Rope: runs, touch, buttons and cards. Rules are in engine.js, the picture in view.js */
import { Game, TUNE, ZONES } from './engine.js?v=390ed522';
import { View } from './view.js?v=5a6d2049';
import { ClimbSound } from './sound.js?v=f6e38405';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-no-rope-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-no-rope-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('no-rope', 20); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const metres = (n) => n.toLocaleString('en') + ' m';
const S = { mode: 'home', endAt: 0, practice: 0, paused: false, freeze: '', beaten: false };
let best = store.get('best2', 0), muted = store.get('mute', false), ac = null, game = null, taught = store.get('taught2', {});

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); } catch {} };
const sfx = ClimbSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const buzz = (p) => { if (navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(p); } catch {} };

/* ---------- the picture ---------- */
const view = View($('cliff'), calm);
function text(el, t) { if (el.textContent !== t) el.textContent = t; }
const shown = { f: -1, hot: null };
function hud() {
  text($('metres'), metres(game.metres));
  const b = game.holds.find((h) => h.kind === 'beam' && h.y > game.y), far = b ? Math.ceil(b.y - game.y + 1.15) : 99;
  text($('next'), S.practice ? 'Practice' : game.standing && !game.on.ground ? 'Rest here' : far < 45 ? `Bridge in ${far} m` : '');
  const f = Math.min(game.flow, TUNE.blaze); if (f !== shown.f || game.blaze !== shown.hot) { shown.f = f; shown.hot = game.blaze; [...$('flow').children].forEach((d, i) => d.classList.toggle('on', i < f)); $('flow').className = game.blaze ? 'hot' : ''; $('flow').style.opacity = f ? 1 : 0; }
}
function banner(title, line, ms) {
  const el = $('banner'); text(el.querySelector('b'), title); text(el.querySelector('span'), line); el.querySelector('span').hidden = !line;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0, transform: calm ? 'none' : 'translateY(14px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: ms });
}
/* A short word over the climber: what to do, or how it went */
function call(t, bad, ms = 750) { const el = $('call'); el.textContent = t; el.className = bad ? 'bad' : ''; el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: calm ? 'none' : 'scale(.6)' }, { opacity: 1, transform: calm ? 'none' : 'scale(1.08)', offset: 0.14 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'none' }], { duration: ms }); }
let tipTimer = 0;
/* Each tip shows in one run only */
function tip(key, line, ms = 4500) {
  if (taught[key]) return false;
  taught[key] = 1; store.set('taught2', taught);
  $('tip').textContent = line; $('tip').classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms); return true;
}

/* ---------- a run ---------- */
function play() {
  document.activeElement?.blur();
  game = new Game({ start: S.practice });
  Object.assign(S, { endAt: 0, paused: false, freeze: '', beaten: false });
  mode('in'); wakeSound(); sfx.home(); view.reset(); view.draw(game, 0, { snap: true }); hud(); finger = null; stir();
  $('tip').classList.remove('on'); clearTimeout(tipTimer); $('call').getAnimations().forEach((a) => a.cancel());
  if (!taught.leap) { $('tip').textContent = touch ? 'Drag toward the next hold, then let go' : 'Hold the mouse, drag toward the next hold, then let go'; $('tip').classList.add('on'); $('ghost').hidden = false; }
  else banner(ZONES[game.zone].name, S.practice ? `Practice from ${S.practice} m` : '', 1500);
}
const mode = (m) => { S.mode = m; $('ghost').hidden = true; for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
const pan = (x) => Math.max(-1, Math.min(1, x / 3));
/* The first slip stops the world until the player swipes, so the dash teaches itself */
function freeze(key, line) { if (taught[key] || S.practice) return; S.freeze = key; clearTimeout(tipTimer); $('tip').textContent = line; $('tip').classList.add('on'); }
const SAY = ['', 'Springy branches throw you far.', 'The wind bends every leap.', 'Leave the red stripe before lightning strikes.', 'Cranes will carry you up.', 'Ice slips right out of your hand.', 'How are you still up here?'];
const happen = {
  leap({ kind }) { sfx.leap(kind === 'spring'); if (kind === 'spring') { view.burst(game.x, game.y, 10, 'leaf', { v: 3.5 }); view.shake(0.35); } else if (kind !== 'beam') view.burst(game.x, game.y, 5, 'white', { v: 1.3, r: 0.06 }); view.squash(0); if (!taught.leap) { taught.leap = 1; store.set('taught2', taught); $('tip').classList.remove('on'); $('ghost').hidden = true; } },
  dash({ dx, dy }) { sfx.dash(); view.pulse(game.x, game.y - 0.5, 0.7, 'white'); view.burst(game.x, game.y - 0.5, 9, 'white', { v: 1, vx: -dx * 4, vy: -dy * 4, g: 0, t: 0.35, r: 0.06 }); },
  no() { sfx.no(); },
  catch({ h, late, up }) {
    view.squash(late ? 1.6 : 1); buzz(late ? 25 : 10); const soft = h.kind === 'beam';
    if (soft) { sfx.ledge(); view.burst(game.x, h.y + 0.05, 10, 'white', { v: 1.8, r: 0.06 }); tip('beam', 'A bridge! Catch your breath, but it won’t hold for long.', 3800); }
    else { sfx.take(h.kind, game.flow); view.burst(game.x, game.y, 7, 'white', { v: 1.7, r: 0.07 }); view.pulse(game.x, game.y, game.blaze ? 1 : 0.6, game.blaze ? 'gold' : 'white'); }
    if (late) { view.shake(0.45); call('Got it!'); } else if (h.kind === 'crumbly') { sfx.crack(); tip('crumbly', 'Cracked holds break in a second. Go!', 2500); } else if (h.kind === 'bird') { sfx.bird(pan(h.x)); tip('bird', 'Hang on, this crane is going up!', 3000); }
    if (up && game.leaps > 3) tip('grip', 'The ring around your hand is your grip. Leap before it runs out.', 4500);
    if (game.flow === 3) tip('flow', 'Keep leaping without a pause. Six in a row sets your scarf on fire!', 4500);
    if (!S.beaten && !S.practice && best && game.metres > best) { S.beaten = true; sfx.best(); call('New best!'); }
  },
  blaze() { sfx.blaze(); view.flash(0.8); view.shake(0.5); view.pulse(game.x, game.y, 2.2, 'gold'); view.burst(game.x, game.y, 24, 'gold', { v: 4, add: true }); call('On fire!'); tip('blaze', 'While you burn, you leap farther and smash right through rocks.', 4500); },
  cool() { sfx.cool(); },
  zone({ z }) { banner(ZONES[z].name, SAY[z], 2600); sfx.zone(); view.flash(0.35); },
  gust({ dir }) { sfx.gust(-dir); call(dir > 0 ? 'Wind →' : '← Wind', true, 900); },
  warn({ kind, x }) { sfx.rock(pan(x), kind); tip('rock', 'Something’s coming down the red stripe. Leap out of the way!', 3500); },
  launch({ o }) { if (o.kind === 'bolt') { sfx.bolt(); view.flash(1); view.shake(0.7); } },
  close() { sfx.close(); call('Close!', false, 600); },
  smash({ o }) { sfx.broke(); view.shake(0.8); view.burst(o.x, o.y, 20, o.kind === 'icicle' ? 'ice' : 'wood', { v: 5, hard: true, r: 0.09 }); view.burst(o.x, o.y, 12, 'gold', { v: 4, add: true }); call('Smash!'); },
  hit({ kind }) { sfx.hit(kind); view.shake(1); view.flash(0.6); buzz(90); view.burst(game.x, game.y - 0.4, 16, kind === 'thorns' ? 'thorn2' : kind === 'icicle' ? 'ice' : 'white', { v: 4, hard: kind !== 'bolt', r: 0.07 }); call('Ouch!', true); fell(); },
  bump() { sfx.bump(); }, tired() { sfx.bird(0); call('Let go!', true, 800); },
  creak() { sfx.crack(); call('It’s giving way!', true, 1000); view.shake(0.3); },
  broke({ h }) { sfx.broke(); view.burst(h.kind === 'beam' ? game.x : h.x, h.y, 16, 'wood', { v: 3, hard: true, r: 0.08 }); view.shake(0.4); },
  slip({ why }) { sfx.slip(); fell(); if (why === 'grip') call('Slipped!', true); },
  fall() { S.endAt = 0.001; sfx.fall(); sfx.hushed(); buzz(200); $('tip').classList.remove('on'); $('call').getAnimations().forEach((a) => a.cancel()); },
};
const fell = () => { aimEnd(); };
let tuneAt = 0;
function frame(dt) {
  if (S.mode === 'in' && !S.paused) {
    if (!S.freeze && !taught.dash && game.state === 'air' && !game.over && !game.dashed && game.stun <= 0 && game.vy < -6.5 && game.y < game.peak - 1.4) freeze('dash', touch ? 'You missed! Swipe again, in the air, toward a hold.' : 'You missed! Drag again, in the air, toward a hold.');
    if (!S.freeze) for (let left = dt; left > 1e-5; left -= 1 / 90) game.step(Math.min(left, 1 / 90));
    const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    hud(); const o = aiming();
    if (!S.endAt) { if ((tuneAt -= dt) < 0) { tuneAt = 0.05; sfx.tune(Math.min(6, game.zone + (game.blaze ? 2 : 0)), game.state === 'hang' && !game.standing && game.grip < 0.3, game.aiming); sfx.wind(Math.min(0.4, 0.02 + Math.abs(game.gust) * 0.03 + (game.state === 'air' ? Math.max(0, -game.vy) * 0.012 : 0))); } }
    else { S.endAt += dt; if (S.endAt > 1.1) finish(); }
    view.draw(game, S.freeze ? dt * 0.1 : dt * (game.slow < 1 ? 0.5 : 1), o);
  } else if (S.mode === 'home') { game.t += dt; view.draw(game, dt, titleShot()); }
}
function titleShot() { const wide = innerWidth > innerHeight; return { title: wide ? { x: -2.4, y: -0.55, zoom: 1.45 } : { x: 0.25, y: -0.35, zoom: 1.5 } }; }
let last = 0, ticking = false, resting = false, restTimer = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick);
  const ms = now - last;
  if (S.mode === 'home' && ms < 30) return; // the title is calm enough for half the frames
  last = now;
  if (S.mode === 'in') view.pace(ms);
  if (location.hash === '#fps') { fps.push(ms); if (fps.length > 60) { $('tip').textContent = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps, sharpness ' + view.ratio.toFixed(2); $('tip').classList.add('on'); fps = []; } }
  frame(Math.min(ms / 1000, 0.05));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the picture stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
function resize() { view.size(); if (game && !ticking) view.draw(game, 0, S.mode === 'home' ? { ...titleShot(), snap: true } : { snap: true }); }
new ResizeObserver(resize).observe($('stage'));

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on; aimEnd();
  if (on) { ac?.suspend(); if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><p class="pts">${metres(game.metres)} up</p><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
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
  const run = { m: game.metres, why: game.why, zone: game.zone, flow: game.bestFlow }, fresh = !S.practice && run.m > best;
  if (fresh) store.set('best2', (best = run.m));
  mode('over'); showResult(run, fresh);
}
const HOW = { grip: 'Your grip ran out.', crumbly: 'The hold broke off.', ice: 'The ice slipped out of your hand.', beam: 'The bridge gave way.', bird: 'The crane got tired of you.', boulder: 'A boulder knocked you off.', icicle: 'An icicle knocked you off.', bolt: 'Lightning got you.', thorns: 'You leaped into the thorns.' };
function showResult(run, fresh, saved) {
  open(
    `<h2>You fell</h2><p class="num">${metres(run.m)}</p><p>${HOW[run.why] || 'You missed the next hold.'} You made it to ${ZONES[run.zone].name}${run.flow > 2 ? `, with ${run.flow} quick leaps in a row` : ''}.</p>
     ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is ${metres(best)}.</p>` : ''}
     ${S.practice ? '<p class="note">Practice climb, so this height isn’t kept.</p>' : !run.m ? '' : saved ? '<p>Height saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save height</button></form><p class="note" id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Climb again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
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
/* The screen the game opens with: hanging around, high up */
function welcome() {
  mode('home'); Object.assign(S, { endAt: 0, paused: false, freeze: '' }); finger = null;
  let q = 4321; game = new Game({ rnd: () => (q = (q * 16807) % 2147483647) / 2147483647, start: 30 }); game.top = 30; game.zone = 0; game.holds = []; game.things = [];
  game.on = game.put(0.75, 36, 'rock'); game.put(-1.9, 37.1, 'rock'); game.put(-1.85, 34.1, 'crumbly'); game.put(1.9, 33.2, 'rock'); game.x = 0.75; game.y = game.peak = 36; game.grip = 1;
  $('line').textContent = best ? `Your best: ${metres(best)}` : 'Leap. Catch. Don’t look down.';
  sfx.hushed(); view.reset(); view.face(-1); view.draw(game, 0, { ...titleShot(), snap: true }); for (let i = 0; i < 40; i++) view.draw(game, 0.03, titleShot()); if (ac?.state === 'suspended') ac.resume(); stir();
}
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Climb again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    list.hidden = !rows.length;
    msg.textContent = rows.length ? (board.online ? 'Highest climb first' : 'Highest climb first, on this device') : 'Nobody has climbed yet. Be the first!';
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
const hold = (c, r, x = 24, y = 24) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.2}" ry="${r * 0.85}" fill="${c}" stroke="#261733" stroke-width="2.500"/>`, arrow = (d) => `<path d="${d}" fill="none" stroke="#e8402c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const PICS = {
  goal: pic('<path d="M3 46V4l8 5-3 9 7 6-5 10 6 12ZM45 46V4l-8 5 3 9-7 6 5 10-6 12Z" fill="#c9604c" stroke="#261733" stroke-width="2.500" stroke-linejoin="round"/>' + arrow('M24 42V10m-6 7 6-7 6 7')),
  leap: pic('<path d="M7 40Q18 2 41 16" fill="none" stroke="#261733" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/>' + hold('#c9604c', 6, 40, 17) + '<circle cx="8" cy="40" r="6" fill="#ffb427" stroke="#261733" stroke-width="2.500"/>'),
  ring: pic('<circle cx="24" cy="24" r="17" fill="none" stroke="#dccbb8" stroke-width="6"/><path d="M24 7a17 17 0 1 1-17 17" fill="none" stroke="#e8402c" stroke-width="6" stroke-linecap="round"/><circle cx="24" cy="24" r="6" fill="#c98258" stroke="#261733" stroke-width="2.500"/>'),
  dash: pic('<path d="M5 30h12M3 21h9M8 39h8" stroke="#3f9fd8" stroke-width="4" stroke-linecap="round"/><circle cx="25" cy="28" r="7" fill="#ffb427" stroke="#261733" stroke-width="2.500"/>' + arrow('M34 23l9-9m-9-1 10 0 0 10')),
  holds: pic(hold('#c9604c', 7, 13, 13) + '<path d="M28 20Q38 20 44 8" fill="none" stroke="#2f9a55" stroke-width="5" stroke-linecap="round"/>' + hold('#e9c4b4', 7, 13, 36) + '<path d="m8 33 5 3 1 6m-1-6 6-3" fill="none" stroke="#261733" stroke-width="2"/><rect x="30" y="28" width="12" height="15" rx="6" fill="#ff5a36" stroke="#261733" stroke-width="2.500"/>'),
  rock: pic('<path d="M12 2h24v44H12Z" fill="#e8402c" opacity=".3"/><path d="M17 16l5-7 9 2 3 8-5 8-9-1Z" fill="#7a4a38" stroke="#261733" stroke-width="2.500" stroke-linejoin="round"/>' + arrow('M24 33v9m-5-4 5 5 5-5')),
  fire: pic('<path d="M24 3q3 9 10 15t4 16q-4 11-14 11T10 34q-2-9 6-15 1 5 4 6 0-12 4-22Z" fill="#ff6a2b" stroke="#261733" stroke-width="2.500" stroke-linejoin="round"/><path d="M24 25q7 6 5 12-2 4-5 4t-6-4q-1-6 6-12Z" fill="#ffd34a"/>'),
  bridge: pic('<path d="M2 20h44v7H2Z" fill="#8a5638" stroke="#261733" stroke-width="2.500"/><path d="M8 27h8l-4 9ZM20 27h8l-4 9ZM32 27h8l-4 9Z" fill="#ffb427" stroke="#261733" stroke-width="2" stroke-linejoin="round"/>'),
};
function showHelp(close, done = 'Got it') {
  const d = touch ? 'Drag' : 'Hold the mouse button and drag', rows = [
    ['goal', 'The goal', 'Climb as high as you can. Your score is your height in meters. Fall too far and the climb is over.'],
    ['leap', 'Leap', `${d} toward where you want to go, and let go. The dots show your path, and a ring means you’ll catch that hold. A longer drag is a bigger leap. A quick flick works too.`],
    ['dash', 'Dash', 'In the air you can swipe once more, in any direction. Use it to save a missed leap or to dodge. You get it back when you catch a hold.'],
    ['ring', 'Your grip', 'The ring around your hand shows how long you can hang on. Time slows down while you aim, but your hand still gets tired.'],
    ['rock', 'Falling things', 'A red stripe shows where a boulder, an icicle or lightning is about to come down. Leap out of it.'],
    ['fire', 'On fire', 'Six quick leaps upward in a row set your scarf on fire. You leap farther and smash right through rocks, until you stop or get hit.'],
    ['holds', 'The holds', 'Green branches throw you far. Cracked ones break in about a second. Lanterns swing, cranes carry you up, and ice slips. Stay away from purple thorns.'],
    ['bridge', 'Bridges', 'You can stand here and rest your hands for a few seconds.'],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, h, t]) => `<section>${PICS[p]}<div><h3>${h}</h3><p>${t}</p></div></section>`).join('')}</div>${touch ? '' : '<p class="note">On a keyboard, left, right and up leap that way. In the air they dash, and so does down.</p>'}
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input ---------- */
/* One finger: drag toward where you want to go, let go to leap. The drag can start anywhere, so the finger never covers the climb */
let finger = null; const FULL = touch ? 115 : 170, SMALL = 14;
const can = () => S.mode === 'in' && !S.paused && !S.endAt;
function aimEnd() { finger = null; game.aiming = false; }
function pull() { const d = Math.hypot(finger.mx, finger.my); return d < SMALL ? null : { dx: finger.mx / d, dy: -finger.my / d, len: Math.min(1, (d - SMALL) / (FULL - SMALL)) }; }
/* What the picture needs to know about the aim: its direction and the path the leap would take */
function aiming() {
  game.aiming = !!finger && !!pull() && can(); if (!game.aiming) return {}; const p = pull(); let { dx, dy } = p; if (game.state !== 'hang') return { aim: null };
  if (game.standing && dy < 0) dy = 0.15; const [vx, vy] = game.speed(dx, dy, p.len), see = Math.max(0.55, 1.3 - game.metres / 450), r = game.plan(vx, vy, see); return { aim: [dx, dy, p.len], path: r.pts, target: r.hit };
}
function swipe(dx, dy, len) { if (!can()) return; if (S.freeze) { taught[S.freeze] = 1; store.set('taught2', taught); S.freeze = ''; $('tip').classList.remove('on'); } game.swipe(dx, dy, len); }
$('stage').addEventListener('pointerdown', (e) => { if (!can() || e.target.closest('button') || e.button) return; e.preventDefault(); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: 0, my: 0, t: performance.now() }; });
addEventListener('pointermove', (e) => {
  if (finger?.id !== e.pointerId) return; finger.mx = e.clientX - finger.x; finger.my = e.clientY - finger.y;
  // in the air there's no time to let go: the swipe itself is the dash
  if (can() && game.state === 'air' && Math.hypot(finger.mx, finger.my) > 30) { const p = pull(); finger = null; game.aiming = false; swipe(p.dx, p.dy, p.len); }
});
addEventListener('pointerup', (e) => { if (finger?.id !== e.pointerId) return; const p = pull(), quick = performance.now() - finger.t < 170; finger = null; game.aiming = false; if (p) swipe(p.dx, p.dy, quick ? Math.max(0.75, p.len) : p.len); });
addEventListener('pointercancel', (e) => { if (finger?.id === e.pointerId) aimEnd(); });
$('stage').addEventListener('touchmove', (e) => S.mode === 'in' && e.preventDefault(), { passive: false });
addEventListener('blur', () => { if (game) aimEnd(); });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
const KEYS = { ArrowLeft: [-0.62, 1], a: [-0.62, 1], ArrowRight: [0.62, 1], d: [0.62, 1], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] }, name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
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
  const k = name(e);
  if (S.mode === 'in') { if (k in KEYS) { e.preventDefault(); const air = game.state === 'air'; if (!e.repeat && (air || KEYS[k][1] > 0)) swipe(air && KEYS[k][0] ? KEYS[k][0] * 2 : KEYS[k][0], KEYS[k][1], 1); } else if (e.key === 'Escape' || k === 'p') pause(true); }
  else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) {
  muted = m; store.set('mute', m);
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#from-(\d{1,4})$/.exec(location.hash); S.practice = m ? +m[1] : 0; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(muted); readHash(); view.size();
Promise.all(['400 80px Title', '700 20px Body'].map((f) => document.fonts.load(f))).catch(() => {}).then(() => { welcome(); $('go').disabled = false; $('go').textContent = 'Climb'; go(); });
if (location.hash === '#test') Object.assign(window, { S, view, play, frame, getGame: () => game });
