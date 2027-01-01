/* Walk the Pack: runs, buttons and cards. Rules are in engine.js, the picture in view.js */
import { Game, TUNE, DOGS } from './engine.js?v=6ac0140a';
import { zoneAt } from './world.js?v=6d1079de';
import { LEAD, View } from './view.js?v=cc43ba13';
import { WalkSound } from './sound.js?v=fe6900d3';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-walk-the-pack-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-walk-the-pack-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('walk-the-pack'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const metres = (n) => n.toLocaleString('en') + ' m';
const S = { mode: 'home', endAt: 0, practice: 0, paused: false };
let best = store.get('best', 0), muted = store.get('mute', false), ac = null, game = null, taught = store.get('taught', {});

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = WalkSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const buzz = (p) => { if (navigator.vibrate) try { navigator.vibrate(p); } catch {} };

/* ---------- the picture ---------- */
const view = View($('street'), calm);
function text(el, t) { if (el.textContent !== t) el.textContent = t; }
function hud() {
  text($('metres'), metres(game.metres)); treats();
  const j = game.waiting[0], far = j ? Math.ceil(j.at - game.z) : 99; text($('next'), far < 40 && far > 0 ? `${j.name} joins in ${far} m` : '');
}
/* Calling a dog costs one of these */
const BONE = '<svg viewBox="0 0 28 18" class="CLS"><path d="M7.500 2a3.700 3.700 0 0 1 3.300 4.600h6.400A3.700 3.700 0 1 1 23.500 9a3.700 3.700 0 1 1-6.300 2.400h-6.400A3.700 3.700 0 1 1 4.500 9a3.700 3.700 0 0 1 3-7Z"/></svg>';
function treats(n = game.treats) { const el = $('treats'); if (el.n === n) return; el.n = n; el.innerHTML = Array.from({ length: TUNE.most }, (_, i) => BONE.replace('CLS', i < n ? 'has' : '')).join(''); el.setAttribute('aria-label', `${n} treats`); document.body.classList.toggle('empty', !n); }
/* One button per dog, in the order they walk, left to right */
let faces = {}, slots = new Map();
function buttons() {
  const box = $('dogs'); box.innerHTML = ''; slots = new Map();
  game.dogs.forEach((d, i) => {
    const b = document.createElement('button'); b.className = 'dog'; b.tabIndex = -1; b.style.setProperty('--lead', LEAD[d.id]); b.setAttribute('aria-label', `Call ${d.name}`);
    b.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" pathLength="100"/></svg><img alt="" src="${faces[d.id] || ''}"><span>${d.name}</span>${touch ? '' : `<kbd>${i + 1}</kbd>`}`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); wakeSound(); if (S.mode === 'in' && !S.paused) game.call(d); });
    box.append(b); slots.set(d, { b, ring: b.querySelector('circle'), s: -1, c: '' });
  });
  $('stage').style.setProperty('--n', game.dogs.length);
}
function strains() {
  for (const [d, o] of slots) {
    const s = Math.round(Math.min(1, d.strain) * 50) * 2, c = game.called === d ? 'on' : d.strain > 0.5 ? 'bad' : d.knots.size || (d.bends.length && d.taut) ? 'caught' : d.goal ? 'want' : '';
    if (s !== o.s) { o.s = s; o.ring.style.strokeDashoffset = 100 - s; } if (c !== o.c) { o.c = c; o.b.className = 'dog ' + c; }
  }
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
const PLACES = ['Maple Street', 'The park', 'Downtown', 'Boardwalk'];
function play() {
  document.activeElement?.blur();
  game = new Game({ start: S.practice }); S.zone = zoneAt(game.z);
  Object.assign(S, { mode: 'in', endAt: 0, paused: false });
  mode('in'); wakeSound(); hud(); stir(); keys.clear(); finger = null;
  $('tip').classList.remove('on'); $('treats').n = -1; buttons(); strains(); treats(); view.draw(game, 0, { snap: true });
  banner(PLACES[S.zone], 'Don’t lose a single dog.', 3000);
  setTimeout(() => S.mode === 'in' && !S.paused && tip('walk', touch ? 'Drag left and right to steer. Keep the pack on one side of every pole.' : 'Steer with the left and right arrows, or hold the mouse and drag.', 6500), 600);
}
const mode = (m) => { S.mode = m; document.body.classList.remove('dark'); for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
const side = (x) => Math.max(-1, Math.min(1, (x - game.x) / 7));
let birdAt = 2, tuneAt = 0;
const WANT = { squirrel: 'saw a squirrel', cat: 'saw Eevee', food: 'smells hot dogs', person: 'wants to say hi', sniff: 'wants a sniff' };
const callHow = touch ? 'Tap the dog, or its picture, to call it back.' : 'Click the dog, or press its number, to call it back.';
const happen = {
  want({ dog, what }) { if (performance.now() - (S.barkAt || 0) > 500) { S.barkAt = performance.now(); sfx.want(dog.id, side(dog.x)); } if (game.metres > 12) tip('want', `${dog.name} ${WANT[what]}. ${callHow}`, 6000); },
  wrap({ dog }) { sfx.wrap(side(dog.x)); buzz(25); tip('wrap', `${dog.name}’s leash is caught! Steer to the dog’s side of the pole, or call it with a treat.`, 7500); },
  knot({ dog }) { sfx.knot(side(dog.x)); buzz([20, 30, 20]); tip('knot', `Two leashes are in a knot. Steer so the dogs swap back, or call one with a treat.`, 6000); },
  strain({ dog }) { sfx.strain(side(dog.x)); buzz(30); tip('strain', 'When the ring is full, the leash snaps.', 5000); },
  call() { sfx.call(); tip('good', 'Every call costs a treat. Walk over the bones to get more.', 6000); }, good({ dog, free }) { sfx.good(free); if (free) view.puff(dog.x, dog.z, 3); },
  treat({ thing }) { sfx.treat(); view.puff(thing.x, thing.z, 2, 0.4); }, loose() { sfx.loose(); tip('loose', 'The dogs walked in order again, so the knot fell open.', 5000); },
  empty() { sfx.empty(); const el = $('treats'); el.classList.remove('none'); void el.offsetWidth; el.classList.add('none'); clearTimeout(S.noneT); S.noneT = setTimeout(() => el.classList.remove('none'), 700); tip('empty', 'No treats left! Walk over a bone, or steer the leash free.', 6000); },
  squirrel({ thing }) { sfx.squirrel(side(thing.x)); }, cat({ thing }) { sfx.cat(side(thing.x)); tip('cat', 'That’s Eevee. She’s only here to cause trouble.', 5000); }, prowl({ thing }) { sfx.cat(side(thing.x)); },
  skater({ thing }) { sfx.skater(side(thing.x)); S.warn = thing; tip('skater', 'Skateboarder! Keep your leashes out of the way.', 4500); }, crash({ thing }) { sfx.crash(side(thing.x)); view.shake(0.9); view.puff(thing.x, thing.z, 7); buzz(90); },
  hey({ thing }) { sfx.hey(side(thing.x)); }, bump({ thing }) { sfx.bump(); view.shake(0.45); view.puff(thing.x, thing.z - 0.3, 2, 0.5); },
  sit({ dog }) { sfx.sit(side(dog.x)); tip('sit', `${dog.name} sat down. Call him, or wait a moment.`, 5000); },
  join({ dog }) { buttons(); sfx.join(dog.id); banner(`${dog.name} joins!`, `${dog.name} ${dog.is}.`, 2600); view.puff(dog.x, dog.z, 4); },
  snap({ dog }) { S.endAt = 0.001; sfx.snap(dog.id); view.shake(1); buzz(200); view.puff(dog.x, dog.z, 8); document.body.classList.add('dark'); $('tip').classList.remove('on'); banner('Snap!', `${dog.name} is off.`, 2400); },
};
function warn() { // an arrow at the edge of the picture while a skateboarder is still out of sight
  const t = S.warn, el = $('warn'); let on = false;
  if (t && !t.fell && !t.gone && !game.over) { const [x, y] = view.at(t.x, 0.5, t.z); const back = t.back; on = back ? y > innerHeight - 90 : y < 70; if (!on && (back ? t.z > game.z : t.z < game.z + 5)) S.warn = null; if (on) { el.className = back ? 'back' : ''; el.style.left = Math.max(40, Math.min(innerWidth - 40, back ? view.at(t.x, 0, game.z)[0] : x)) + 'px'; } }
  el.hidden = !on;
}
function frame(dt) {
  if (S.mode === 'in' && !S.paused) {
    steer(dt); for (let left = dt; left > 0; left -= 1 / 60) game.step(Math.min(left, 1 / 60));
    const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    strains(); warn();
    if (!S.endAt) {
      hud(); const z = zoneAt(game.z); if (z !== S.zone) { S.zone = z; banner(PLACES[z], `${game.metres} meters, nobody lost`, 2000); sfx.bell(); }
      if ((tuneAt -= dt) < 0) { tuneAt = 0.05; sfx.tune(game.v); }
      if ((birdAt -= dt) < 0) { birdAt = 2 + Math.random() * 6; sfx.bird(); }
    } else { S.endAt += dt; if (S.endAt > 2.7) finish(); }
  } else if (S.mode === 'home') game.t += dt;
  view.draw(game, dt, { title: S.mode === 'home' });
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
function resize() { view.size(); if (game && !ticking) view.draw(game, 0, { title: S.mode === 'home', snap: true }); }
new ResizeObserver(resize).observe($('stage'));

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on; finger = null; keys.clear();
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
  const run = { m: game.metres, how: game.how, dog: game.lost.name, n: game.dogs.length }, fresh = !S.practice && run.m > best;
  if (fresh) store.set('best', (best = run.m));
  mode('over'); showResult(run, fresh);
}
const HOW = { knot: 'Two leashes were in a knot for too long.', pole: 'The leash was around a pole for too long.', tree: 'The leash was around a tree for too long.', hydrant: 'The leash was around a fire hydrant for too long.', bin: 'The leash was around a trash can for too long.', stroller: 'The leash was caught on a stroller.', cart: 'The leash was caught on the hot dog cart.', skater: 'The skateboarder was the last straw.', sit: 'Somebody sat down and wouldn’t get up.' };
function showResult(run, fresh, saved) {
  open(
    `<h2>${run.dog} got away</h2><p>${HOW[run.how] || 'The leash had enough.'}</p><p class="num">${metres(run.m)}</p><p class="pts">with ${run.n} dogs</p>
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
/* The screen the game opens with: everyone's posing, and Eevee is on the wall */
function welcome() {
  mode('home'); Object.assign(S, { endAt: 0, paused: false, warn: null });
  let q = 4242; game = new Game({ rnd: () => (q = (q * 16807) % 2147483647) / 2147483647 }); game.events = []; game.things = []; game.lures = []; game.waiting = []; game.dogs = []; game.z = 4;
  for (const [i, x, z, face, sit] of [[0, -0.35, 2.5, -0.35, 1], [1, -1.35, 2, -0.1, 0], [2, 0.75, 2.4, -0.7, 0], [3, 1.25, 1.1, -0.45, 0], [4, -2.1, 1.1, -0.5, 1]]) { const d = game.join(DOGS[i], x, game.z + z); d.vx = Math.sin(face) * 0.001; d.goal = { on: { x: x + Math.sin(face) * 5, z: d.z + Math.cos(face) * 5 } }; d.sit = sit; d.len = 3; }
  const tall = innerHeight > innerWidth; game.put('cat', tall ? -1 : -1.9, tall ? 0.9 : 2.2, { side: -1, up: 1, stare: 0.15, spot: tall ? -1 : -1.9 });
  $('line').textContent = best ? `Your best: ${metres(best)}` : 'One hand, five dogs, and a cat with bad intentions.';
  view.draw(game, 0.3, { title: true, snap: true }); if (ac?.state === 'suspended') ac.resume(); stir();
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
    msg.textContent = rows.length ? (board.online ? 'Longest walk without losing a dog' : 'Longest walk, on this device') : 'No scores yet. Be the first!';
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
const face = (id) => `<img alt="" src="${faces[id] || ''}">`, LEASH = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.500" stroke-linecap="round"/>`;
const PICS = {
  steer: pic('<circle cx="24" cy="14" r="8" fill="#e5342b"/><path d="M14 40q0-16 10-16t10 16Z" fill="#ffb21e"/><path d="M9 20 3 26l6 6M39 20l6 6-6 6" fill="none" stroke="#2a211e" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>'),
  wrap: pic('<path d="M21 4h6v40h-6Z" fill="#8a929a"/><path d="M15 44h18" stroke="#8a929a" stroke-width="4" stroke-linecap="round"/>' + LEASH('M8 44Q10 26 24 24q9 0 9 5t-12 4q-6 6-6 11', '#e5342b')),
  knot: pic(LEASH('M8 42Q34 34 32 20t-16-8q-8 10 6 18t20 12', '#2f8cff') + LEASH('M40 42Q14 34 16 20t16-8', '#e5342b')),
  ring: pic('<circle cx="24" cy="24" r="19" fill="#fff3da" stroke="#e2d3b4" stroke-width="5"/><path d="M24 5a19 19 0 1 1-18 13" fill="none" stroke="#e5342b" stroke-width="5" stroke-linecap="round"/><path d="M24 14v13" stroke="#e5342b" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="34" r="3" fill="#e5342b"/>'),
  skater: pic('<path d="M6 36h36" stroke="#ff8a3a" stroke-width="5" stroke-linecap="round"/><circle cx="14" cy="42" r="3.500" fill="#2a211e"/><circle cx="34" cy="42" r="3.500" fill="#2a211e"/><circle cx="26" cy="9" r="6" fill="#1fb58f"/><path d="M24 16 20 26l8 4v5M20 26l-8 6M12 18l24 2" fill="none" stroke="#7a4fd0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  cat: pic('<path d="M9 22V5l10 8h10L39 5v17q3 20-15 20T9 22Z" fill="#8f8d8a"/><circle cx="17" cy="23" r="4" fill="#1b1a18"/><circle cx="31" cy="23" r="4" fill="#1b1a18"/><path d="M21 30h6l-3 3Z" fill="#b9776b"/><path d="M21 35h6v3a3 3 0 0 1-6 0Z" fill="#f2788c"/>'),
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['ring', 'The goal', 'Walk as far as you can without losing a dog. Your score is the distance in meters, and the first leash that snaps ends the walk.'],
    ['steer', 'Steer', `${touch ? 'Drag left and right anywhere.' : 'Use the left and right arrow keys, or hold the mouse button and drag.'} You walk forward by yourself. Pick a side of every pole early, so the whole pack passes it on the same side as you.`],
    ['call', 'Call a dog', `${touch ? 'Tap a dog, or its picture at the bottom.' : 'Click a dog or its picture, or press its number.'} It runs back to you, and that undoes any tangle it’s in. Every call costs a treat, so save them for real trouble.`],
    ['treat', 'Treats', `You start with ${TUNE.treats} and can hold ${TUNE.most}. Walk over the bones on the path to get more. The dogs can pick them up too.`],
    ['wrap', 'Caught on something', 'If a dog passes a pole on one side and you on the other, the leash catches and you can’t walk on. Steer to the dog’s side and you step back around the pole. That’s free.'],
    ['knot', 'Crossed leashes', 'Two dogs that swap places cross their leashes. After a moment that’s a knot. Steer until the dogs are back in order and it falls open, or call one of them.'],
    ['ring', 'Watch the ring', 'The ring around a dog’s picture fills while its leash is stuck, and the leash turns red. Help the fullest ring first.'],
    ['want', 'Read the bubbles', 'A bubble shows what a dog is about to run after. Call it right then and it stays, and behaves for about two seconds.'],
    ['cat', 'Eevee', 'She sits on walls to drive the dogs wild, and later she walks right through your leashes.'],
    ['skater', 'Skateboarders', 'A red arrow shows where one is coming from. Move the pack to the other side: a leash they ride into takes a big hit.'],
  ];
  PICS.treat = BONE.replace('class="CLS"', 'style="fill:#d8942f"'); PICS.call = face('sydney'); PICS.want = face('turbo');
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div><h3 class="who">The dogs</h3><div class="pack">${DOGS.map((d) => `<div>${face(d.id)}<p><b>${d.name}</b> ${d.is}${d.at ? `. Joins at ${d.at} m` : ''}.</p></div>`).join('')}</div>
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input ---------- */
/* Dragging moves you by as much as the finger moves, from wherever it lands. A short tap calls the dog under it */
let finger = null; const keys = new Set();
const ARROWS = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }, name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
const perMetre = () => Math.max(20, view.at(game.x + 1, 0, game.z)[0] - view.at(game.x, 0, game.z)[0]);
function steer(dt) { let k = 0; for (const n of keys) k += ARROWS[n]; if (k) game.want = Math.max(-TUNE.half, Math.min(TUNE.half, game.x + k * 0.9)); else if (S.keyed) game.want = game.x; S.keyed = !!k; }
function dogAt(x, y) { let hit = null, d0 = touch ? 62 : 54; for (const d of game.dogs) { const [a, b] = view.at(d.x, 0.45, d.z), l = Math.hypot(a - x, b - y) - (d.knots.size || d.bends.length ? 12 : 0); if (l < d0) { d0 = l; hit = d; } } return hit; }
$('stage').addEventListener('pointerdown', (e) => { if (S.mode !== 'in' || S.paused || e.target.closest('button') || e.button) return; if (finger) { game.call(dogAt(e.clientX, e.clientY)); return; } finger = { id: e.pointerId, x: e.clientX, y: e.clientY, want: game.want, far: 0, t: e.timeStamp, dog: dogAt(e.clientX, e.clientY) }; });
addEventListener('pointermove', (e) => { if (finger?.id !== e.pointerId || S.mode !== 'in') return; const dx = e.clientX - finger.x; finger.far = Math.max(finger.far, Math.hypot(dx, e.clientY - finger.y)); if (finger.far < 9) return; const w = finger.want + dx / perMetre() * 1.25, c = Math.max(-TUNE.half, Math.min(TUNE.half, w)); finger.want += c - w; game.want = c; });
addEventListener('pointerup', (e) => { if (finger?.id !== e.pointerId) return; if (finger.far < 12 && e.timeStamp - finger.t < 450 && S.mode === 'in' && !S.paused) game.call(finger.dog || dogAt(e.clientX, e.clientY)); finger = null; });
addEventListener('pointercancel', (e) => { if (finger?.id === e.pointerId) finger = null; });
addEventListener('blur', () => { finger = null; keys.clear(); });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
addEventListener('keyup', (e) => { keys.delete(name(e)); });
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
  if (S.mode === 'in') { if (ARROWS[name(e)]) { e.preventDefault(); keys.add(name(e)); } else if (/^[1-7]$/.test(e.key)) { if (!e.repeat) game.call(game.dogs[e.key - 1]); } else if (e.key === 'Escape' || name(e) === 'p') pause(true); }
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
setMute(muted); readHash(); view.size(); welcome();
Promise.all(['400 80px Title', '700 20px Body'].map((f) => document.fonts.load(f))).catch(() => {}).then(() => { faces = view.faces(); view.warm(); welcome(); $('go').disabled = false; $('go').textContent = 'Grab the leashes'; go(); });
if (location.hash === '#test') Object.assign(window, { S, view, play, getGame: () => game });
