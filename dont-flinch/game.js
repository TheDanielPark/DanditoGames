/* game.js: runs, input and cards */
{
const $ = (id) => document.getElementById(id), stage = $('stage');
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-dont-flinch-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dandito-dont-flinch-' + k, JSON.stringify(v)); } catch {} } };
const board = scoreBoard('dont-flinch'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const pts = (n) => `${n.toLocaleString('en')} ${n === 1 ? 'point' : 'points'}`;
const S = { mode: 'home', paused: false, practice: 0, endAt: 0, how: '' };
let act, fluff = [], mood = 'calm', moodTimer = 0, L = { W: 1, H: 1, cx: 0, cy: 0, R: 1 }, aim = { x: 60, y: 0 }, keys = new Set(), best = store.get('best', null), muted = store.get('mute', false), seeing = store.get('see', false), touch = matchMedia('(pointer:coarse)').matches, ac = null;
document.body.classList.toggle('touch', touch);
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = TentSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);

/* ---------- the picture ---------- */
function layout() {
  const W = stage.clientWidth, H = stage.clientHeight; if (W < 50 || H < 50) return;
  const side = W >= H, R = side ? Math.min(W * 0.28, (H - 84) / 2.16) : Math.min(W * 0.425, (H - 168 - 160) / 2.16), cx = W / 2, cy = side ? H / 2 - 14 : 166 + ((H - 166 - 156) / 2);
  L = { W, H, cx, cy, R }; paintTent($('bg'), W, H, cx, cy, R);
  const h = side ? 92 : 128, size = side ? 44 : 40; paintCrowd($('back'), W, h, '#5b1c46', size, 0.4); paintCrowd($('front'), W, h * 0.72, '#3a1230', size * 1.15, 0.1);
  for (const [el, r] of [[$('wheel'), R * 1.1], [$('rim'), R]]) Object.assign(el.style, { width: r * 2 + 'px', height: r * 2 + 'px' });
  Object.assign($('rim').style, { left: cx - R + 'px', top: cy - R + 'px' });
  paint(); place();
}
const paint = () => paintWheel($('face'), L.R, act, fluff, mood);
const feel = (m, ms) => { clearTimeout(moodTimer); if (mood !== m) { mood = m; paint(); } if (ms) moodTimer = setTimeout(() => { mood = 'calm'; paint(); }, ms); };
const px = (x, y) => [L.cx + x * L.R / 100, L.cy + y * L.R / 100];
function place() {
  const r = L.R * 1.1, [wx, wy] = px(act.x, 0); $('wheel').style.transform = `translate(${wx - r}px,${wy - r}px) rotate(${act.angle}rad)`;
  const [ax, ay] = px(aim.x, aim.y); $('aim').style.transform = `translate(${ax}px,${ay}px)`;
  const f = act.fly, k = $('knife'); k.style.visibility = f && !act.show.blind ? 'visible' : 'hidden';
  if (f) { const u = Math.min(1, f.t / TUNE.flight), [tx, ty] = px(f.x, f.y), sx = L.cx, sy = L.H + 50; k.style.transform = `translate(${sx + (tx - sx) * u}px,${sy + (ty - sy) * u - Math.sin(u * Math.PI) * 40}px) rotate(${(u - 1) * 700}deg) scale(${1.7 - u * 1.25})`; }
}
function mark() {
  // two copies of the outline: ink under gold, just outside the fluff
  const shapes = act.body.filter((s) => s.part === act.called), grow = (w) => shapes.map((s) => `<path d="M${s.a}L${s.b[0] + 0.01} ${s.b[1]}" stroke-width="${(s.r + w) * 2}"/>`).join('');
  $('mark').innerHTML = act.state === 'play' ? `<defs><mask id="hole" maskUnits="userSpaceOnUse" x="-110" y="-110" width="220" height="220"><path d="M-110-110h220v220h-220Z" fill="#fff"/><g stroke="#000" stroke-linecap="round">${grow(6.2)}</g></mask></defs><g mask="url(#hole)" stroke-linecap="round"><g stroke="${INK}">${grow(10)}</g><g stroke="#fff">${grow(9)}</g></g>` : '';
}
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C-4 10 5 0 12 6.500 19 0 28 10 12 21Z" fill="#ff5a5f" stroke="#2a0d22" stroke-width="1.800"/></svg>', KNIFE = '<svg viewBox="0 0 15 36"><path d="M4 20V8l3.500-7L11 8v12Z" fill="#eef3f6"/><path d="M1 20h13v3H1Z" fill="#ffc93c"/><path d="M5 23h5v12H5Z" fill="#d5302c"/></svg>';
const row = (svg, n, of) => Array.from({ length: of }, (_, i) => (i < n ? svg : svg.replace('<svg', '<svg class="out"'))).join('');
function hud() {
  $('hearts').innerHTML = row(HEART, act.lives, TUNE.lives); $('hearts').setAttribute('aria-label', `${Math.max(0, act.lives)} hearts left`);
  $('left').innerHTML = row(KNIFE, act.knives, TUNE.knives); $('left').setAttribute('aria-label', `${act.knives} knives left`);
  $('show').textContent = 'Show ' + act.n; $('points').textContent = pts(act.points); $('deaf').hidden = !act.show.blind; $('deaf').textContent = seeing ? 'Hide the ring' : 'Can’t hear it?';
}
function banner(title, text, ms) {
  const el = $('banner'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = text; el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: ms });
}
function pop(big, small, bad) {
  const el = $('pop'), [x, y] = px(aim.x, aim.y); el.querySelector('b').textContent = big; el.querySelector('span').textContent = small; el.className = bad ? 'bad' : '';
  const w = el.offsetWidth * 0.55 + 10; el.style.left = Math.max(w, Math.min(L.W - w, x)) + 'px'; el.style.top = Math.max(150, y - 84) + 'px'; el.getAnimations().forEach((a) => a.cancel());
  const at = 'translateX(-50%)'; el.animate([{ opacity: 0, transform: at + ' scale(.6)' }, { opacity: 1, transform: at + ' scale(1.1)', offset: 0.1 }, { opacity: 1, transform: at, offset: 0.7 }, { opacity: 0, transform: at + ' translateY(-18px)' }], { duration: 1500 });
}
function hop(k) { if (!calm) ['back', 'front'].forEach((id, i) => $(id).animate([{ transform: 'none' }, { transform: `translateY(${-16 * k}px)` }, { transform: 'none' }], { duration: 300 + i * 50, iterations: Math.round(1 + k * 3), easing: 'ease-in-out' })); }
function shed(u, v) {
  let n = 0; const [x, y] = px(aim.x, aim.y);
  for (const f of fluff) if (!f.gone && Math.hypot(f.x - u, f.y - v) < 6.5) { f.gone = true; n++; }
  if (!calm) for (let i = 0; i < Math.min(n + 3, 9); i++) { const b = document.createElement('i'), dx = (Math.random() - 0.5) * 90; b.style.cssText = `left:${x}px;top:${y}px`; $('bits').append(b); b.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.7}px,${-20 - Math.random() * 30}px)`, offset: 0.3 }, { transform: `translate(${dx}px,${110 + Math.random() * 50}px)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'ease-in' }).onfinish = () => b.remove(); }
}

/* ---------- a run ---------- */
const NEWS = { 1: 'Throw close to the glowing part. Don’t hit Lou.', 2: 'The crowd gets bored while you wait.', 3: 'The wheel changes direction tonight.', 4: 'Something is wrong with the lights.', 5: 'The wheel is loose on its rail.', 6: 'Blindfold! Sound on. The higher the note, the closer the throw.', 7: 'The lights again, and the wheel turns both ways.', 8: 'It stops, then it starts.', 9: 'The blindfold is back, and it’s faster.' };
const PART = { head: 'head', hand0: 'hand', hand1: 'hand', foot0: 'foot', foot1: 'foot' };
const WORDS = { trim: 'Trimmed the fluff!', close: 'Close shave!', nice: 'Not bad', safe: 'Too safe', dull: 'Yawn', wrong: 'Close, but wrong spot', off: 'Missed the wheel' };
const happen = {
  show({ n }) {
    fluff = fluffOf(act.body); act.plasters = []; mood = 'calm'; paint(); hud();
    if (S.mode === 'in') { banner('Show ' + n, NEWS[n] || (act.show.blind ? 'Blindfold on. Listen for the high note.' : act.show.dark ? 'Mind the lights.' : 'Faster. They want more.'), act.show.blind ? 3200 : 2500); act.show.blind ? sfx.drums() : sfx.fanfare(); }
  },
  call({ part }) { $('call').innerHTML = `${act.show.blind ? 'Listen for the' : 'Aim near the glowing'} <b>${PART[part]}</b>`; mark(); },
  throw() { sfx.whoosh(); feel('scared'); hud(); },
  land(e) {
    const cm = Math.max(0, e.part).toFixed(1) + ' cm', plus = e.points ? ` +${e.points}` : '';
    if (e.kind === 'hit') { act.plasters.push([e.u, e.v]); pop('Ouch!', 'You hit Lou', true); sfx.ouch(); feel('ouch', 1100); if (!calm) stage.animate([{ transform: 'none' }, { transform: 'translate(7px,-4px)' }, { transform: 'translate(-6px,4px)' }, { transform: 'none' }], 260); try { navigator.vibrate?.(80); } catch {} }
    else if (e.kind === 'off') { pop('Clank', WORDS.off, true); sfx.clank(); feel('calm'); }
    else {
      sfx.thunk(); pop(cm, WORDS[e.kind] + plus, e.kind === 'dull' || e.kind === 'safe');
      if (e.all <= TUNE.trim) { shed(e.u, e.v); sfx.snip(); }
      if (e.kind === 'trim') { sfx.cheer(1); hop(1); feel('scared', 900); } else if (e.kind === 'close') { sfx.cheer(0.6); hop(0.5); feel('happy', 900); } else if (e.kind === 'nice') { sfx.cheer(0.25); feel('calm'); } else { if (e.kind !== 'wrong') sfx.yawn(); feel('calm'); }
    }
    paint(); hud();
  },
  clear({ spare, back }) { mark(); hud(); $('call').textContent = 'What a show!'; feel('happy'); sfx.cheer(1.5); hop(1); setTimeout(() => S.mode === 'in' && !S.paused && act.state === 'clear' && banner('They loved it!', [spare ? `+${spare} for the knives you saved.` : '', back ? 'No hits, so you get a heart back.' : ''].filter(Boolean).join(' ') || 'On to the next show.', 2200), 700); },
  again({ free }) { sfx.boo(); hud(); paint(); setTimeout(() => S.mode === 'in' && !S.paused && act.state === 'play' && banner(free ? 'Out of knives' : 'The crowd is bored', free ? 'Here are six more.' : 'That costs a heart. Here are six more knives.', 2200), 700); },
  over({ how }) { mark(); hud(); $('call').textContent = ''; S.how = how; S.endAt = 0.001; feel(how === 'hit' ? 'ouch' : 'calm'); sfx.sad(); setTimeout(() => S.mode === 'in' && banner(how === 'hit' ? '“I quit!”' : 'Boo!', how === 'hit' ? 'Lou has had enough of you.' : 'The crowd walked out.', 2300), 700); },
};
const mode = (m) => { S.mode = m; for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
function tell() { const list = act.events; act.events = []; for (const e of list) happen[e.type]?.(e); }
function play() {
  document.activeElement?.blur(); Object.assign(S, { endAt: 0, how: '', paused: false }); mode('in'); wakeSound();
  act = new Act(S.practice || 1); aim = { x: 60, y: 0 }; tell(); go();
}
function hurl() { if (S.mode === 'in' && !S.paused && act.throw(aim.x, aim.y)) tell(); }
function frame(dt) {
  if (S.mode === 'in') {
    const v = 75 * dt; for (const [k, dx, dy] of [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]]) if (keys.has(k)) moveAim(aim.x + dx * v, aim.y + dy * v);
    for (let left = dt; left > 0.0001; left -= 1 / 120) act.step(Math.min(left, 1 / 120));
    tell();
    if (S.endAt && (S.endAt += dt) > 3.2) return finish();
    $('fill').style.transform = `scaleX(${act.meter / act.show.goal})`;
    const blind = act.covered; $('cloth').classList.toggle('on', blind); $('dark').classList.toggle('on', act.lightsOut);
    const m = blind && !act.fly ? act.hear(aim.x, aim.y) : null; sfx.hum(m);
    const ring = $('ring'); if (m && (seeing || muted)) { const near = Math.max(0, 1 - Math.max(0, m.part) / 60); ring.style.opacity = 1; ring.style.transform = `scale(${2.6 - near * 1.7})`; ring.style.borderColor = m.all < 0 ? '#ff4030' : m.part <= TUNE.close ? '#ffc93c' : '#ff7ab0'; } else ring.style.opacity = 0;
  } else act.angle += dt * 0.25;
  place();
}
let last = 0, ticking = false, resting = false, restTimer = 0;
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick); const ms = now - last; if (S.mode === 'home' && ms < 30) return;
  last = now; frame(Math.min(ms / 1000, 0.1));
}
function go() { if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the wheel stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
new ResizeObserver(layout).observe(stage);
function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on || (on && S.endAt)) return;
  S.paused = on; keys.clear();
  if (on) { sfx.hum(null); ac?.suspend(); if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
  else { shut(); ac?.resume(); go(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); ac?.suspend(); } else { if (!S.paused) ac?.resume(); go(); } });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close) { $('over').innerHTML = `<div class="card">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').focus(); onClose = close; mustWait = performance.now() + 450; }
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on_ = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function finish() {
  const run = { level: act.n, points: act.points }, fresh = !S.practice && run.points > 0 && (!best || run.level > best.level || (run.level === best.level && run.points > best.points));
  if (fresh) store.set('best', (best = run));
  sfx.hum(null); mode('over'); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(`<h2>${S.how === 'hit' ? 'Lou quit' : 'The crowd walked out'}</h2><p class="num">Show ${run.level}</p><p class="pts">${pts(run.points)}</p>
    ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is show ${best.level} with ${pts(best.points)}.</p>` : ''}
    ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.points ? '<p class="note">Score a point to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
    <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`, again);
  on_('again', again); on_('start', toStart); on_('list', () => showBoard(() => showResult(run, fresh, saved)));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault(); const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops'), say = (t) => { oops.hidden = false; oops.textContent = t; };
    if (btn.disabled) return; if (!name) return say('Type a name first.');
    btn.disabled = true;
    try { await board.post(name, run.points, run.level); if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.points, level: run.level }); }
    catch (err) { btn.disabled = false; say(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
function again() { shut(); play(); }
function welcome() {
  mode('home'); Object.assign(S, { endAt: 0, paused: false }); act = new Act(1); act.angle = -0.15; tell();
  for (const id of ['cloth', 'dark']) $(id).classList.remove('on');
  $('line').textContent = best ? `Your best: show ${best.level}, ${pts(best.points)}` : 'You throw. Lou spins. Get as close as you dare.'; if (ac?.state === 'suspended') ac.resume(); stir();
}
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    list.hidden = !rows.length; msg.textContent = rows.length ? (board.online ? 'Highest show first, then points' : 'Highest show first, on this device') : 'No scores yet. Be the first!';
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), at = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && same(r)) : -1;
    if (mine && at < 0) msg.textContent = rows.filter((r) => same(r) && (r.level > mine.level || (r.level === mine.level && r.score >= mine.score))).length >= 5 ? `${mine.name} already has 5 better runs here.` : `Show ${mine.level} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === at) li.className = 'me'; for (const t of [i + 1, r.name, 'Show ' + r.level]) li.append(Object.assign(document.createElement('span'), { textContent: t })); li.lastChild.append(Object.assign(document.createElement('small'), { textContent: pts(r.score) })); list.append(li); });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
const pic = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const PICS = {
  goal: pic('<circle cx="24" cy="24" r="22" fill="#a31f1d"/><circle cx="24" cy="24" r="18" fill="#ffe7b0"/><circle cx="24" cy="24" r="8" fill="#ff7ab0"/><circle cx="24" cy="24" r="5" fill="#ffd9b5"/>'),
  aim: pic('<path d="M24 5v12M24 43V31M5 24h12M43 24H31" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="24" r="4" fill="#ffc93c"/>'),
  lead: pic('<path d="M8 32a18 18 0 1 1 30 4" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><path d="M28 35h14V21Z" fill="#ffc93c"/>'),
  crowd: pic('<rect x="3" y="17" width="42" height="14" rx="7" fill="#5b1c46" stroke="#fff1d2" stroke-width="3"/><rect x="6" y="20" width="24" height="8" rx="4" fill="#ffc93c"/>'),
  heart: HEART, ear: pic('<path d="M6 32q6-20 12 0t12 0 12-14" fill="none" stroke="#ff7ab0" stroke-width="5" stroke-linecap="round"/>'),
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['goal', 'The goal', 'Throw knives as close to Lou as you can without a hit. A glowing outline shows which part the crowd wants you to throw at. Landing in the pink fluff is the best throw there is.'],
    ['aim', 'Controls', touch ? 'Drag anywhere to move the crosshair, and tap Throw. Use one thumb for each.' : 'Move the mouse to aim and click to throw. On a keyboard, use the arrow keys and Space.'],
    ['lead', 'The wheel keeps turning', 'A knife takes a moment to get there. Put the crosshair where the gap beside Lou is about to be, then wait for the wheel to bring it around.'],
    ['crowd', 'Fill the crowd bar', 'You have six knives to fill it. Closer throws fill it faster, close throws in a row are worth extra, and waiting too long lets it drop. Knives you don’t need score 30 points each.'],
    ['heart', 'Three hearts', 'You lose one when you hit Lou, and one when you run out of knives before the bar is full. A show with no hits and no extra knives gives one back.'],
    ['ear', 'The blindfold', 'From show 6 you sometimes throw by sound. The note gets higher as the glowing part comes close to your crosshair. A low buzz means you would hit Lou, so throw just before or just after it.'],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div><button id="ok" class="main">${done}</button>${ALL_GAMES}`, close); on_('ok', close);
}

/* ---------- input ---------- */
function moveAim(x, y) { const d = Math.hypot(x, y), k = d > 112 ? 112 / d : 1; aim.x = x * k; aim.y = y * k; }
const cm = (e) => [(e.clientX - L.cx) * 100 / L.R, (e.clientY - L.cy) * 100 / L.R];
let finger = null;
const setTouch = (on) => { if (touch !== on) { touch = on; document.body.classList.toggle('touch', on); } };
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || S.mode !== 'in' || S.paused) return;
  if (e.pointerType === 'mouse') { setTouch(false); if (e.button) return; const [x, y] = cm(e); if (Math.hypot(x, y) > 125) return; moveAim(x, y); hurl(); }
  else { setTouch(true); if (!finger) finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
});
addEventListener('pointermove', (e) => {
  if (S.mode !== 'in' || S.paused) return;
  if (e.pointerType === 'mouse') { setTouch(false); moveAim(...cm(e)); }
  else if (finger?.id === e.pointerId) { const k = 115 / L.R; moveAim(aim.x + (e.clientX - finger.x) * k, aim.y + (e.clientY - finger.y) * k); finger.x = e.clientX; finger.y = e.clientY; }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (finger?.id === e.pointerId) finger = null; });
addEventListener('blur', () => { finger = null; keys.clear(); });
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
$('throw').addEventListener('pointerdown', (e) => { e.preventDefault(); wakeSound(); hurl(); });
$('deaf').onclick = () => { store.set('see', (seeing = !seeing)); hud(); $('deaf').blur(); };
$('go').onclick = play; $('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
addEventListener('keyup', (e) => keys.delete(e.key));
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
  if (S.mode === 'in') { if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); } else if (hit) { e.preventDefault(); if (!e.repeat) hurl(); } else if (e.key === 'Escape' || e.key === 'p') pause(true); }
  else if (S.mode === 'home' && hit && !e.repeat) { e.preventDefault(); play(); }
});
function setMute(m) { muted = m; store.set('mute', m); sfx.mute(); $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
/* #show-6 on the link starts a practice run at that show */
function readHash() { const m = /^#show-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.max(1, +m[1]) : 0; }
addEventListener('hashchange', readHash);
setMute(muted); readHash(); welcome(); layout();
if (location.hash === '#test') Object.assign(window, { S, play, moveAim, hurl, getAct: () => act, getAim: () => aim });
}
