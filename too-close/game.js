/* Too Close: runs, buttons and cards. The rules are in engine.js, the picture in view.js, the animals in animals.js */
import { Game, TUNE, ANIMALS } from './engine.js?v=edcebd03';
import { View } from './view.js?v=39281f4c';
import { FieldSound } from './sound.js?v=5f611124';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-too-close-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-too-close-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('too-close'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const num = (n) => n.toLocaleString('en'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const S = { mode: 'home', paused: false, practice: -1, roll: [], last: null, why: '' };
let best = store.get('best', 0), album = store.get('album', {}), muted = store.get('mute', false), taught = store.get('taught', {}), ac = null, game = null, timers = [];
const later = (ms, fn) => timers.push({ left: ms / 1000, fn }); // these stop while the game is paused

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); if (!S.bed) { S.bed = 1; sfx.place(game.a.id); } } catch {} };
const sfx = FieldSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);

/* ---------- on the screen while playing ---------- */
const view = View($('view'), calm);
const TAGS = { moment: 'Perfect moment ×2', eye: 'Eye contact ×1.5', blur: 'Blurry, hold still', grass: 'Grass in the way' };
function film() { $('film').innerHTML = Array.from({ length: TUNE.film }, (_, i) => `<i class="${i < game.film ? '' : 'out'}"></i>`).join(''); $('shoot').classList.toggle('none', !game.film); }
function keep() { $('leave').classList.toggle('none', !game.best); if (game.best) { $('thumb').src = game.best.img; $('bank').textContent = '+' + num(game.best.points); } }
const shown = {}; const put = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
const WHY = { seen: 'It sees you', noise: 'It hears you', smell: 'It smells you', near: 'Too close' };
let whyAt = 0, whyNow = '', hudAt = 0;
function hud(dt) {
  const g = game, [x, y] = view.head(), W = innerWidth, H = innerHeight;
  $('eye').style.transform = `translate(${clamp(x, 60, W - 60).toFixed(1)}px,${clamp(y, 150, H * 0.62).toFixed(1)}px)`;
  const a = clamp(g.alarm), open = g.mode === 'graze' ? 0 : g.mode === 'tell' ? 0.35 : 1; $('ring').style.strokeDasharray = `${(a * 100).toFixed(1)} 200`;
  const k = (12 * open).toFixed(1); if (shown.lid !== k) { shown.lid = k; $('lid').setAttribute('d', `M-15 0Q0 ${-k * 1.2} 15 0Q0 ${open ? k * 1.2 : 7} -15 0`); $('pupil').style.opacity = open > 0.9 ? 1 : 0; }
  $('eye').className = (g.mode === 'look' ? 'seen ' : '') + (a > 0.66 ? 'hot' : '');
  if (g.why) { whyNow = g.why; whyAt = 0.5; } else whyAt -= dt; put('why', whyAt > 0 ? WHY[whyNow] : '');
  const f = Math.min(view.frame, W - 24, H - 40); if (shown.f !== f) { shown.f = f; $('frame').style.width = $('frame').style.height = f + 'px'; }
  if ((hudAt -= dt) < 0) { hudAt = 0.1; const w = g.worth(); put('worth', num(w.points)); $('worth').className = w.tags.includes('moment') || w.tags.includes('eye') ? 'hot' : ''; put('who', `${g.a.name}, ${g.dist < 10 ? g.dist.toFixed(1) : Math.round(g.dist)} m`); put('score', num(g.score)); $('wind').hidden = !g.a.wind; if (g.a.wind) { $('blow').setAttribute('transform', `rotate(${(((g.wind - Math.atan2(g.ax - g.x, g.az - g.z)) * 180) / Math.PI).toFixed(1)})`); $('wind').className = g.smelt ? 'bad' : ''; } $('sun').firstChild.style.left = clamp(g.left / g.a.time) * 100 + '%'; $('sun').classList.toggle('late', g.left < 10); }
}
let tipLeft = 0;
function tip(key, text, s = 4.5) { if (taught[key] || S.mode !== 'in') return false; taught[key] = 1; store.set('taught', taught); $('tip').textContent = text; $('tip').classList.add('on'); tipLeft = s; return true; }
function pop(shot) { // the photo just taken, in the corner
  const el = document.createElement('div'); el.className = 'shot'; el.innerHTML = `<img src="${shot.img}" alt=""><b>${num(shot.points)}</b><small>${shot.tags.length ? shot.tags.map((t) => TAGS[t]).join('<br>') : shot.d.toFixed(1) + ' m away'}</small>`; $('print').replaceChildren(el);
  el.animate([{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.88 }, { opacity: 0, transform: 'translateY(50px) scale(.7)' }], { duration: 2300 }).onfinish = () => el.remove();
}
const flash = (o = 0.85, ms = 260) => $('flash').animate([{ opacity: calm ? o * 0.4 : o }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });

/* ---------- a run ---------- */
const mode = (m) => { S.mode = m; document.body.classList.remove('home', 'in', 'chased'); if (m !== 'over') document.body.classList.add(m === 'home' ? 'home' : 'in'); };
function play() {
  document.activeElement?.blur(); timers = []; game = new Game({ from: Math.max(0, S.practice) }); game.events = []; Object.assign(S, { paused: false, roll: [], last: null, why: '' });
  mode('in'); wakeSound(); arrive();
}
/* A dark card with the name while the next place is being made */
function arrive() {
  S.mode = 'cut'; drop(); const a = game.a, [h, at, news] = $('cut').querySelectorAll('h2,.at,.news'); h.textContent = a.name; at.textContent = a.place; news.textContent = a.news; $('cut').classList.add('on'); $('tip').classList.remove('on'); $('print').replaceChildren();
  later(420, () => { view.build(game); sfx.place(a.id); film(); keep(); hud(1); put('score', num(game.score)); });
  later(game.n ? 1900 : 2300, () => { S.mode = 'in'; $('cut').classList.remove('on'); S.heart = 0; if (!game.n) later(500, () => tip('walk', touch ? 'Drag up to creep closer. Let go to freeze.' : 'Hold W or the up arrow to creep closer. Let go to freeze.', 6)); });
}
function shoot() {
  if (S.mode !== 'in' || S.paused) return; if (!game.film) return sfx.empty();
  const shot = game.shoot(); shot.img = view.snap(game, { blur: shot.tags.includes('blur') }); sfx.click(); flash(); sfx.good(shot.tags.includes('moment') ? 4 : shot.tags.includes('eye') ? 3 : shot.points > 500 * game.a.value ? 2 : 0); pop(shot); film(); keep();
  if (navigator.vibrate) try { navigator.vibrate(20); } catch {}
  if (!game.film) { S.auto = game.n; later(1500, () => S.mode === 'in' && S.auto === game.n && leave()); } else tip('leave', 'A photo only counts once you leave. Or take one more step.', 6);
}
const leave = () => { if (S.mode === 'in' && !S.paused) game.leave(); };
const ENDS = { seen: 'It saw you move.', noise: 'It heard you coming.', smell: 'It caught your smell on the wind.', near: 'You were too close.', '': 'It didn’t like the click of your camera.' };
const happen = {
  tell() { sfx.tell(); tip('look', 'It’s about to look. Freeze!', 3); }, look() { sfx.look(); }, act() { sfx.act(); tip('act', 'A perfect moment. Take the photo!', 3); },
  warn() { sfx.warn(); tip('warn', 'That’s a warning. Freeze or leave.', 4); }, gust() { sfx.wind(); },
  dark() { S.dark = 1; },
  left({ shot, dark }) {
    S.mode = 'left'; drop(); if (shot) { sfx.bank(); S.roll.push(shot); const old = album[shot.id]; if (!old || shot.points > old.points) { album[shot.id] = { points: shot.points, d: shot.d, img: shot.img }; store.set('album', album); shot.fresh = !old; } put('score', num(game.score)); }
    $('tip').textContent = dark ? (shot ? 'It got too dark, so you left with your best photo.' : 'It got too dark, and you had no photo.') : `${num(shot.points)} points for your ${game.a.name.toLowerCase()} photo`; $('tip').classList.add('on'); tipLeft = 9; $('leave').classList.add('none');
    later(dark ? 2000 : 1300, () => { game.next(); game.events = []; arrive(); });
  },
  charge({ why }) {
    S.mode = 'chase'; drop(); S.why = why; document.body.classList.add('chased'); sfx.roar(); const ms = view.lunge(game); if (navigator.vibrate) try { navigator.vibrate([60, 60, 200]); } catch {}
    later(ms - 40, () => { S.last = view.snap(game, { tilt: 0.16 }); flash(1, 700); sfx.end(); }); later(ms + 260, () => { $('cut').querySelectorAll('h2,p').forEach((e) => (e.textContent = '')); $('cut').classList.add('on'); }); later(ms + 900, finish);
  },
};
let steps = 0;
function frame(dt) {
  for (const t of [...timers]) if ((t.left -= dt) <= 0) { timers.splice(timers.indexOf(t), 1); t.fn(); }
  if (S.mode === 'in') {
    push(); game.step(dt); const list = game.events; game.events = []; for (const e of list) happen[e.type]?.(e);
    const v = game.speed; if (v > 0.15 && (steps += v * dt) > 0.62) { steps = 0; game.leaf ? sfx.crunch(v, ['polar', 'nessie', 'dragon'].includes(game.a.id)) : sfx.step(v); } if (game.leaf && v > 0.3) tip('leaf', 'These are loud. Go slowly, or step around them.', 3.5); if (game.smelt) tip('wind', 'It can smell you. Move sideways, out of the wind.', 4); if (game.hidden) tip('grass', 'In tall grass it can hardly see you.', 3.5);
    const fear = clamp(Math.max(game.alarm * 1.15, (4.5 - game.dist) / 5)); if (fear > 0.25 && (S.heart -= dt) < 0) { S.heart = 1.05 - fear * 0.6; sfx.beat(fear); } sfx.life(dt, game.alarm);
    if (S.mode === 'in') hud(dt);
  } else if (S.mode === 'home') { const t = (S.t = (S.t || 0) + dt) % 11; game.lift = t > 2.5 && t < 9 ? 1 : 0; game.act = t > 5.5 && t < 7.6 ? 1 : 0; }
  if (tipLeft > 0 && (tipLeft -= dt) <= 0) $('tip').classList.remove('on');
  if (S.mode !== 'over' && S.ready) view.draw(game, dt, { home: S.mode === 'home' });
}
let last = 0, ticking = false, resting = false, rest = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick); const ms = now - last; if (S.mode === 'home' && ms < 30) return; last = now; // the title is calm enough for half the frames
  if (S.mode === 'in') view.pace(ms);
  if (location.hash === '#fps' && S.mode === 'in') { fps.push(ms); if (fps.length > 60) { $('tip').textContent = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps, sharpness ' + view.ratio; $('tip').classList.add('on'); fps = []; } }
  frame(Math.min(ms / 1000, 0.05));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
function stir() { clearTimeout(rest); rest = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); } // left alone, the title picture stops to save battery
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
new ResizeObserver(() => { view.size(); shown.f = 0; if (!ticking && S.ready && S.mode !== 'over') view.draw(game, 0, { home: S.mode === 'home' }); }).observe($('stage'));
function pause(on, help) {
  if (!['in', 'cut', 'left'].includes(S.mode) || S.paused === on) return; S.paused = on; drop();
  if (on) { ac?.suspend(); if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
  else { shut(); ac?.resume(); go(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); ac?.suspend(); } else { if (!S.paused) ac?.resume(); go(); } });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close) { $('over').innerHTML = `<div class="card">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').focus(); onClose = close; mustWait = performance.now() + 450; } // so a late tap can't press something here
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on_ = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function finish() {
  const run = { score: game.score, name: game.a.name }, fresh = S.practice < 0 && run.score > best; if (fresh) store.set('best', (best = run.score));
  timers = []; mode('over'); $('cut').classList.remove('on'); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(
    `<div class="duo"><div><h2>The ${run.name.toLowerCase()} chased you off</h2>${S.last ? `<div class="shot last"><img src="${S.last}" alt="The last thing your camera saw">The last photo on your camera</div>` : ''}<p>${ENDS[S.why] ?? ''}${game.best ? ` You lost a photo worth ${num(game.best.points)}.` : ''}</p></div><div>
     <p class="num">${num(run.score)}</p>${S.roll.length ? `<div class="roll">${S.roll.map((s) => `<div class="shot"><img src="${s.img}" alt="">${num(s.points)}</div>`).join('')}</div>` : ''}
     ${fresh ? '<p class="fresh">New best!</p>' : S.practice < 0 && best ? `<p class="note">Your best is ${num(best)}.</p>` : ''}
     ${S.practice >= 0 ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.score ? '<p class="note">Take a photo and leave in time to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><div class="pair"><button id="list">Leaderboard</button><button id="book">Album</button></div>${ALL_GAMES}</div></div>`, again);
  const back = () => showResult(run, fresh, saved); on_('again', again); on_('start', toStart); on_('list', () => showBoard(back)); on_('book', () => showAlbum(back));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault(); const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops'); if (btn.disabled) return;
    const tell = (t) => { oops.hidden = false; oops.textContent = t; }; if (!name) return tell('Type a name first.'); btn.disabled = true;
    try { await board.post(name, run.score); if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.score }); } catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
function again() { shut(); play(); }
/* The screen the game opens with: a bear that has noticed you */
function welcome() { timers = []; mode('home'); S.paused = false; S.t = 0; $('cut').classList.remove('on'); $('tip').classList.remove('on'); game = new Game({ seed: 8, from: 2 }); game.events = []; game.spots = []; game.z = game.az - 4.6; view.build(game); S.ready = 1; S.bed = 0; $('line').textContent = best ? `Your best: ${num(best)}` : 'The best photo is the closest one.'; if (ac?.state === 'suspended') ac.resume(); stir(); }
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top(); if (!list.isConnected) return; list.hidden = !rows.length; msg.textContent = rows.length ? (board.online ? 'Total photo score in one run' : 'Total photo score, on this device') : 'No scores yet. Be the first!';
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && r.score >= mine.score).length >= 5 ? `${mine.name} already has 5 better runs here.` : `${num(mine.score)} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === mark) li.className = 'me'; for (const t of [i + 1, r.name, num(r.score)]) li.append(Object.assign(document.createElement('span'), { textContent: t })); list.append(li); }); list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
function showAlbum(back) {
  const have = ANIMALS.filter((a) => album[a.id]).length;
  open(`<h2>Your album</h2><p>${have === ANIMALS.length ? 'Every animal found. Now get closer.' : have ? `${have} of ${ANIMALS.length} animals, with your best photo of each` : 'Your best photo of each animal goes here.'}</p><div class="book">${ANIMALS.map((a) => { const p = album[a.id]; return p ? `<button class="shot" data-id="${a.id}"><img src="${p.img}" alt="Your ${a.name.toLowerCase()} photo">${a.name}<small>${num(p.points)}</small></button>` : `<div class="shot none"><div>?</div>${a.place}<small>Not found yet</small></div>`; }).join('')}</div><button id="ok" class="main">Done</button>`, back);
  on_('ok', back); $('over').querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => { const a = ANIMALS.find((x) => x.id === b.dataset.id), p = album[a.id], up = () => showAlbum(back); open(`<h2>${a.name}</h2><div class="shot big"><img src="${p.img}" alt="">${a.place}, ${p.d.toFixed(1)} m away</div><p class="num">${num(p.points)}</p><button id="ok" class="main">Back to the album</button>`, up); on_('ok', up); }));
}
function showHelp(close, done = 'Got it') {
  const rows = [
    ['The goal', 'Get as close as you dare, take a photo, and leave before the animal chases you off. Closer photos are worth much more, and your score is all your photos added up.'],
    ['Controls', touch ? 'Drag anywhere to move: up creeps closer, sideways steps aside, down backs away. Let go to freeze. The red button takes the photo.' : 'Move with W A S D, the arrow keys, or by dragging the mouse. Let go to freeze. Space takes the photo and Enter leaves. Hold Shift to walk faster, which is louder.'],
    ['Freeze when it looks', 'The eye above the animal opens when it looks at you. It snorts just before that. Moving while it watches fills the ring, and a full ring means it charges.'],
    ['Leave or one more step?', 'You get 3 shots per animal and only the best one counts, once you press Leave. If it charges first, you lose that photo and the run ends.'],
    ['Better photos', `Looking right at you pays ×${TUNE.eye}. When it roars, rears up or spreads its wings, the photo pays ×${TUNE.moment}. Moving makes it blurry. The click is loud, so it often looks up right after.`],
    ['Noise and hiding', 'Dry leaves, cracked ice and bones are loud, so step around them. In tall grass it can hardly see you, but the grass gets in the photo.'],
    ['The wind', 'From the bear on, green puffs show where the wind carries your smell. If they reach the animal it gets nervous, even when you’re still. Step sideways until they miss it. The small dial helps: you’re the red dot, the animal is the white one.'],
    ['Daylight', 'The sun at the top left is your time. When it’s dark you leave with the best photo you have.'],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([t, d]) => `<section><h3>${t}</h3><p>${d}</p></section>`).join('')}</div><button id="ok" class="main">${done}</button>${ALL_GAMES}`, close); on_('ok', close);
}

/* ---------- input ---------- */
const held = new Set(); let finger = null, from = [0, 0], to = [0, 0];
const KEYS = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
function push() {
  let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0); const k = held.has('fast') ? 1 : 0.66; x *= k; y *= k;
  if (finger !== null) { x = (to[0] - from[0]) / 58; y = (from[1] - to[1]) / 58; const r = Math.hypot(x, y); if (r < 0.14) x = y = 0; }
  game.push = { x, y };
}
function drop() { finger = null; held.clear(); if (game) game.push = { x: 0, y: 0 }; $('stick').classList.remove('on'); }
function knob() { let x = to[0] - from[0], y = to[1] - from[1]; const r = Math.hypot(x, y); if (r > 58) { from = [to[0] - (x / r) * 58, to[1] - (y / r) * 58]; x *= 58 / r; y *= 58 / r; } $('stick').style.transform = `translate(${from[0]}px,${from[1]}px)`; $('stick').firstChild.style.transform = `translate(${x}px,${y}px)`; }
$('stage').addEventListener('pointerdown', (e) => { if (S.mode !== 'in' || S.paused || finger !== null || e.target.closest('button') || e.button) return; finger = e.pointerId; from = [e.clientX, e.clientY]; to = [...from]; knob(); $('stick').classList.add('on'); });
addEventListener('pointermove', (e) => { if (e.pointerId === finger) { to = [e.clientX, e.clientY]; knob(); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === finger) { finger = null; $('stick').classList.remove('on'); } });
addEventListener('blur', drop);
addEventListener('contextmenu', (e) => { if (S.mode !== 'home' && !isOpen()) e.preventDefault(); });
$('shoot').addEventListener('pointerdown', (e) => { e.preventDefault(); wakeSound(); shoot(); });
$('leave').addEventListener('pointerdown', (e) => { e.preventDefault(); wakeSound(); leave(); });
$('go').onclick = play; $('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('album').onclick = () => look(showAlbum); $('help').onclick = () => (S.mode === 'home' ? look(showHelp) : pause(true, true));
addEventListener('keyup', (e) => { held.delete(KEYS[e.key] || KEYS[e.key.toLowerCase()]); if (e.key === 'Shift') held.delete('fast'); });
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose(); else if (hit && e.repeat) e.preventDefault();
    else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); } return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Shift') held.add('fast');
  if (hit && e.target.closest?.('button,a')) { if (e.repeat) e.preventDefault(); return; }
  const way = KEYS[e.key] || KEYS[e.key.toLowerCase()];
  if (S.mode === 'in') { if (way) { e.preventDefault(); held.add(way); } else if (hit) { e.preventDefault(); if (!e.repeat) e.key === ' ' ? shoot() : leave(); } else if (e.key === 'Escape' || e.key === 'p') pause(true); }
  else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) { muted = m; store.set('mute', m); sfx.mute(); $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#animal-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.max(0, m[1] - 1) : -1; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
document.body.classList.toggle('pub', !!ALL_GAMES); setMute(muted); readHash(); view.size(); welcome();
document.fonts.load('400 84px Title').catch(() => {}).then(() => { $('go').disabled = false; $('go').textContent = 'Start sneaking'; go(); });
if (location.hash === '#test') Object.assign(window, { S, view, play, shoot, leave, showAlbum, getGame: () => game, held });
