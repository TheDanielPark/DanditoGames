/* Crosswind: the game itself. Rules and tuning are in engine.js, drawings in art.js, sound in sound.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-wind-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-wind-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('crosswind'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const range = $('range');

const S = {
  mode: 'home', // home, walk (Ready: the target moves back), aim (bow down, clock running), draw, fly, shown, over
  level: 1, spec: levelSpec(1), arrows: ARROWS, score: 0,
  left: 0, // seconds left for this arrow
  free: false, // the very first arrow waits for the player, so there's time to look around
  aim: null, why: '',
  practice: 0, // a run started from a #level-12 link: its score isn't kept
};
const READY = 600; // how long Ready shows, in milliseconds
// your best run: the highest level, then the most points; an older save holds only points, so any new run beats it
let best = store.get('best', 0);
if (typeof best !== 'object') best = { level: 0, score: best };
let raf = 0, last = 0, timer = 0, beeped = 0;
let W = 0, H = 0, cx = 0, cy = 0, u = 1, scene = -1; // the range in pixels; (cx, cy) is the middle of the target

/* ---------- laying it out ---------- */
function layout() {
  const box = range.getBoundingClientRect();
  W = box.width; H = box.height;
  u = Math.max(0.5, Math.min(1.45, W / 390, H / 540));
  cx = W / 2;
  cy = Math.round(Math.max(132 * u, H * 0.37));
  range.style.setProperty('--u', u + 'px');
  $('mill').style.width = $('mill').style.height = 100 * u + 'px';
  $('mill').style.left = millX(innerWidth, u) - box.left - 50 * u + 'px';
  $('mill').style.top = cy - 116 * u + 'px';
  $('sock').style.width = 70 * u + 'px';
  $('sock').style.transform = `translate(${cx - Math.min(W * 0.41, 190 * u) - 35 * u}px,${cy - 12 * u}px)`;
  $('cross').style.width = 76 * u + 'px';
  $('shot').style.width = 24 * u + 'px';
  const bow = $('bow'), d = Math.min(2, devicePixelRatio || 1);
  bow.width = BOW.w * u * d; bow.height = BOW.h * u * d;
  bow.style.width = BOW.w * u + 'px'; bow.style.height = BOW.h * u + 'px';
  bow.style.transformOrigin = `50% ${BOW.h * u}px`;
  $('pop').style.top = Math.max(4, cy - 128 * u) + 'px';
  scene = -1;
  paint();
  placeTarget(true);
  holdBow();
  placeCross();
}
function paint() {
  const n = Math.floor((S.level - 1) / 5) % SCENES.length;
  if (n === scene) return;
  scene = n;
  paintScene($('scene'), innerWidth, innerHeight, range.getBoundingClientRect().top + cy, u, SCENES[n]);
}
/* the target is drawn 300 wide with a radius of 100 */
function placeTarget(now) {
  const k = (S.spec.R * u) / 100, t = $('target');
  if (now) t.style.transition = 'none';
  t.style.width = '300px';
  t.style.transform = `translate(${cx - 150 * k}px,${cy - 150 * k}px) scale(${k})`;
  if (now) { void t.getBoundingClientRect(); t.style.transition = ''; }
}
let pulled = 0, loaded = true;
function holdBow() {
  const x = S.mode === 'draw' ? S.aim.x : 0, y = S.mode === 'draw' ? S.aim.y : 0;
  const lean = Math.atan2(x * u, H - cy - y * u) * 0.7;
  $('bow').style.transform = `translate(${cx - (BOW.w / 2) * u + x * 0.12 * u}px,${H - BOW.h * u}px) rotate(${lean}rad)`;
}
const drawBow = () => paintBow($('bow'), u, pulled, loaded);
function placeCross() {
  const on = S.mode === 'draw';
  $('cross').style.visibility = on ? '' : 'hidden';
  if (on) $('cross').style.transform = `translate(${cx + S.aim.x * u - 38 * u}px,${cy + S.aim.y * u - 38 * u}px)`;
}

/* ---------- what the panel says ---------- */
function hud() {
  $('level').textContent = 'Level ' + S.level;
  $('dist').textContent = S.spec.dist + ' m away';
  $('score').textContent = S.score;
  $('quiver').innerHTML = Array.from({ length: ARROWS }, (_, i) => `<svg viewBox="-12 -4 24 128" class="${i < S.arrows ? '' : 'gone'}">${ARROW.replaceAll(INK, '#fffaf0')}</svg>`).join('');
  $('quiver').setAttribute('aria-label', `${S.arrows} of ${ARROWS} arrows left`);
}
function windy() {
  const s = S.spec, deg = (s.angle * 180) / Math.PI, cosy = Math.cos(s.angle);
  $('mph').textContent = s.mph;
  $('needle').style.transform = `rotate(${deg}deg)`;
  $('needle').style.opacity = s.mph ? 1 : 0;
  // the sock hangs down in light wind and stands out straight in a strong one
  const droop = Math.max(0, 1 - s.mph / 18) * 70, lean = s.mph ? deg + (cosy < 0 ? -1 : 1) * droop : 88;
  $('tube').style.transform = `rotate(${lean}deg)`;
  $('mill').style.setProperty('--spin', Math.max(1.6, 16 / (1 + s.mph * 0.25)) + 's');
  const n = s.mph ? Math.min(9, 3 + Math.floor(s.mph / 5)) : 0, t = Math.max(0.8, 3.2 - s.mph * 0.07);
  $('gusts').innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${((i * 37 + 12) % 96)}%;top:${4 + ((i * 29) % 62)}%;--w:${34 + (i % 3) * 20}px;--a:${deg}deg;--t:${t}s;--d:${(-i * t * 0.37).toFixed(2)}s"></i>`).join('');
}
let lastLeft = '';
function clock() {
  const part = S.free ? 1 : Math.max(0, S.left / S.spec.secs), txt = part.toFixed(3);
  if (txt === lastLeft) return;
  lastLeft = txt;
  $('time').firstElementChild.style.transform = `scaleX(${txt})`;
  $('cross').querySelector('.run').style.strokeDashoffset = 1 - txt;
  const low = S.left < 3 && !S.free;
  $('time').classList.toggle('low', low);
  $('cross').classList.toggle('low', low);
}
let popping = 0;
function pop(big, small = '') { clearTimeout(popping); $('pop').innerHTML = big ? `<span>${big}<small>${small}</small></span>` : ''; }
function hint(t) { $('hint').innerHTML = t ? `<span>${t}</span>` : ''; }
function classes() {
  range.classList.toggle('home', S.mode === 'home' || S.mode === 'over');
  range.classList.toggle('aiming', S.mode === 'aim');
  range.classList.toggle('drawn', S.mode === 'draw');
}

/* ---------- playing ---------- */
function play() {
  Object.assign(S, { level: S.practice || 1, arrows: ARROWS, score: 0, why: '' });
  Sound.start();
  nextLevel(true);
}
function nextLevel(first) {
  S.mode = 'walk';
  S.spec = levelSpec(S.level);
  S.free = !!first;
  $('stuck').innerHTML = $('aimed').innerHTML = '';
  paint(); placeTarget(); hud(); windy();
  hint(S.level === 1 ? 'Hold to draw the bow. Drag to steady your aim, then let go.' : S.level === 2 && !first ? 'Now there’s wind. It bends the arrow, so aim upwind of the gold.' : S.level === 6 ? 'The wind comes in gusts from here on.' : '');
  Sound.wind(S.spec.mph);
  ready();
}
/* Ready, Go: on Go you can draw, and the clock starts. Holding through Ready draws the bow right on Go. */
function ready() {
  S.mode = 'walk';
  S.left = S.spec.secs;
  loaded = true; pulled = 0;
  classes(); clock(); drawBow(); holdBow();
  pop('Ready');
  Sound.ready();
  timer = setTimeout(takeAim, READY);
}
function takeAim() {
  S.mode = 'aim';
  beeped = 0;
  classes();
  pop('Go!');
  popping = setTimeout(pop, 450, '');
  Sound.go();
  run();
  if (hold.on) draw(); // already holding: draw straight away
}
function run() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
function frame(now) {
  if (S.mode !== 'aim' && S.mode !== 'draw') return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!S.free) S.left -= dt;
  if (S.mode === 'draw') {
    keysMove(dt);
    S.aim.step(dt);
    const p = Math.min(1, S.aim.t / DRAW), q = 1 - (1 - p) ** 2;
    if (q !== pulled) { pulled = q; drawBow(); }
    placeCross(); holdBow();
  }
  clock();
  if (S.left < 3 && Math.ceil(S.left) !== beeped && S.left > 0) { beeped = Math.ceil(S.left); Sound.beep(); }
  if (S.left <= 0) return timeUp();
  raf = requestAnimationFrame(frame);
}
function draw() {
  S.mode = 'draw';
  S.free = false;
  S.aim = new Aim(S.spec);
  classes(); placeCross(); holdBow();
  if (S.level > 1) hint('');
  Sound.draw();
}
function lower() { // let go too soon, or something got in the way: the arrow goes back and the clock keeps going
  if (S.mode !== 'draw') return;
  S.mode = 'aim';
  pulled = 0;
  classes(); placeCross(); drawBow(); holdBow();
}
function release() {
  if (S.mode !== 'draw') return;
  if (S.aim.t < DRAW) { lower(); hint('Hold a little longer to pull the string all the way back.'); return; }
  loose();
}
function timeUp() {
  if (S.mode === 'draw' && S.aim.t >= DRAW) return loose(); // out of time: the arrow goes wherever it's pointing
  S.mode = 'shown';
  pulled = 0; loaded = false;
  classes(); placeCross(); drawBow(); holdBow();
  Sound.miss();
  pop('Too slow!', 'That cost an arrow');
  lose('You ran out of time.');
}
function loose() {
  const from = S.aim, { x, y } = landing(S.spec, from.x, from.y), got = judge(S.spec, x, y);
  cancelAnimationFrame(raf);
  holdBow();
  S.mode = 'fly';
  hint('');
  classes(); placeCross();
  pulled = 0; loaded = false; drawBow();
  Sound.loose();
  // the arrow sets off for the crosshair and shrinks away, and the wind carries it more the longer it flies
  const px = cx + from.x * u, py = cy + from.y * u, sx = cx + from.x * 0.12 * u, sy = H - 150 * u, k = (S.spec.R / 118) * 0.3;
  const turn = Math.atan2(px - sx, sy - py), ms = 300 + S.spec.dist * 4;
  const path = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20, p = 1 - (1 - t) ** 2, side = t ** 2.2; // p: how far along it looks, side: how much wind it has felt
    const X = sx + (px - sx) * p + S.spec.bend.x * u * side, Y = sy + (py - sy) * p + S.spec.bend.y * u * side, s = 1.15 + (k - 1.15) * p;
    return { transform: `translate(${X}px,${Y}px) rotate(${turn + (S.spec.bend.x / 130) * t}rad) scale(${s}) translate(${-12 * u}px,${-4 * u}px)` };
  });
  const shot = $('shot');
  shot.style.visibility = '';
  shot.animate(path, { duration: ms, fill: 'forwards' });
  timer = setTimeout(() => land(x, y, got, from), ms);
}
function land(x, y, got, from) {
  S.mode = 'shown';
  $('shot').style.visibility = 'hidden';
  const p = got.pts;
  S.score += p;
  const out = 100 / S.spec.R;
  if (S.spec.mph) $('aimed').innerHTML = aimMark(from.x * out, from.y * out, out);
  if (p) {
    Sound.thud();
    $('stuck').innerHTML = $('stuck').innerHTML.replace(/class="new"/g, '') + stuckArrow((x / S.spec.R) * 100, (y / S.spec.R) * 100, true);
    kick('target', 'thud');
  }
  if (got.bull) {
    const back = got.dead && S.arrows < ARROWS;
    if (back) S.arrows++;
    got.dead ? Sound.dead() : Sound.bull();
    pop(got.name, `+${p}${back ? ' and an arrow back' : ''}`);
    burst(cx + x * u, cy + y * u, got.dead ? 22 : 12);
    S.level++;
    timer = setTimeout(nextLevel, 1000);
    $('score').textContent = S.score;
    if (back) hud();
    return;
  }
  p ? Sound.ok() : Sound.miss();
  pop(got.name, p ? `+${p}, but that cost an arrow` : 'That cost an arrow');
  lose(p ? 'Your last arrow missed the bullseye.' : 'Your last arrow missed the target.');
}
function lose(why) {
  S.arrows--;
  hud();
  // the first time the wind takes an arrow, say what the dashed ring means
  const tell = S.arrows === ARROWS - 1 && $('aimed').innerHTML;
  if (S.arrows > 0) timer = setTimeout(() => { if (tell) hint('The dashed ring is where you aimed. The wind did the rest.'); ready(); }, 900);
  else { S.why = why; timer = setTimeout(finish, 1500); }
}
function kick(id, name) { const e = $(id); e.classList.remove(name); void e.getBoundingClientRect(); e.classList.add(name); }
function burst(x, y, n) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i'), a = (i / n) * 6.28 + Math.random() * 0.3, far = (60 + Math.random() * 70) * u;
    b.style.cssText = `left:${x - 5}px;top:${y - 5}px;width:10px;height:10px;border-radius:${i % 2 * 50}%;background:${['#ffcf33', '#e2362f', '#fffaf0', '#2f8fd8'][i % 4]}`;
    range.append(b);
    b.animate([{ transform: 'scale(1)' }, { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far}px) rotate(300deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * far * 1.1}px,${Math.sin(a) * far + 50 * u}px) rotate(500deg)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => b.remove();
  }
}
function finish() {
  S.mode = 'over';
  Sound.over();
  const fresh = !S.practice && S.score > 0 && (S.level > best.level || (S.level === best.level && S.score > best.score));
  if (fresh) store.set('best', (best = { level: S.level, score: S.score }));
  classes(); pop(''); hint('');
  showResult(fresh);
}

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close) {
  $('over').innerHTML = `<div class="card">${html}</div>`;
  $('over').hidden = false;
  $('over').scrollTop = 0;
  $('over').focus();
  range.classList.add('still');
  onClose = close;
  mustWait = performance.now() + 450; // so a late tap can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() {
  $('over').hidden = true;
  $('over').innerHTML = '';
  onClose = null;
  range.classList.remove('still');
  if (S.mode === 'aim') run(); // the clock picks up where it stopped
}
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  const keep = !S.practice && S.score > 0;
  open(
    `<h2>You reached</h2><p class="num">Level ${S.level}</p><p class="pts">${S.score} ${S.score === 1 ? 'point' : 'points'}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${S.why}${fresh || S.practice || !best.level ? '' : ` Your best is level ${best.level} with ${best.score} points.`}</p>
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : saved ? '<p>Score saved.</p>' : keep ? `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>` : ''}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
    again,
  );
  on('again', again);
  on('start', toStart);
  on('list', () => showBoard(() => showResult(fresh, saved)));
  if ($('save'))
    $('save').onsubmit = async (e) => {
      e.preventDefault();
      const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops');
      if (btn.disabled) return;
      const tell = (t) => { oops.hidden = false; oops.textContent = t; };
      if (!name) return tell('Type a name first.');
      btn.disabled = true;
      try {
        await board.post(name, S.score, S.level);
        if (btn.isConnected) showBoard(() => showResult(fresh, true), { name, level: S.level, score: S.score });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with */
function welcome() {
  clearTimeout(timer);
  Object.assign(S, { mode: 'home', level: 1, spec: levelSpec(1), arrows: ARROWS, score: 0, free: true, why: '' });
  $('stuck').innerHTML = $('aimed').innerHTML = '';
  $('shot').style.visibility = 'hidden';
  loaded = true; pulled = 0;
  classes(); hud(); windy(); clock(); pop('');
  layout();
  drawBow();
  hint('Hold to draw, steady your aim, let go to shoot.');
}
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on('again', again); on('start', toStart); } // after saving a run
  else on('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    msg.textContent = rows.length ? (board.online ? 'Highest level first, then points' : 'Highest level first, then points, on this device') : 'No scores yet. Be the first!';
    // mark the run that was just saved: the newest one that matches
    const same = (r) => mine && r.name.toLowerCase() === mine.name.toLowerCase() && r.level === mine.level && r.score === mine.score;
    const me = rows.findLastIndex(same);
    if (mine && me < 0) msg.textContent += '. This run didn’t make the list.';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === me) li.className = 'me';
      const pts = r.score + (r.score === 1 ? ' point' : ' points');
      for (const t of [i + 1, r.name, r.level ? 'Level ' + r.level : pts]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      if (r.level) li.lastChild.append(Object.assign(document.createElement('small'), { textContent: pts }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Hit the gold bullseye to go up a level. Every level moves the target back, changes the wind and gives you less time.</p>
     <p><b>Controls</b>Hold your finger, the left mouse button or Space to draw the bow. Drag or move the mouse to steady the crosshair, then let go to shoot. If time runs out, the arrow fires by itself.</p>
     <p><b>Aim into the wind</b>The blue dial points where the wind blows, and the arrow bends that way in flight. If it points right, aim left of the gold. Stronger wind and longer shots need more.</p>
     <p><b>Learn from a miss</b>A dashed ring shows where you aimed. See where the arrow landed next to it, and shift your aim by that much.</p>
     <p><b>Arrows and points</b>Every arrow outside the gold costs one of your 3, but still scores 2 to 8. A bullseye is 10. Dead centre is 15 and wins an arrow back. The leaderboard goes by level, then points.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  on('ok', close);
}
function showPaused(close) {
  open('<h2>Paused</h2><p>The clock waits until you come back.</p><button id="ok" class="main">Keep going</button>' + ALL_GAMES, close);
  on('ok', close);
}
/* Cards open while waiting to shoot, never in the middle of an arrow's flight */
function look(show) {
  if (isOpen() || !['home', 'aim', 'draw', 'over'].includes(S.mode)) return;
  lower();
  hold.on = null;
  cancelAnimationFrame(raf);
  show(shut);
}

/* ---------- input ---------- */
/* One thing holds the string at a time: a finger, the mouse button or Space. Only its movement counts,
   not where it is, so a finger never has to cover the target. */
const hold = { on: null, x: 0, y: 0 };
const mouse = { x: null, y: null };
const keys = new Set();
function grab(what) {
  if (hold.on || isOpen() || !['walk', 'aim', 'shown', 'fly'].includes(S.mode)) return;
  hold.on = what;
  if (S.mode === 'aim') draw();
}
function letGo(what) {
  if (hold.on !== what) return;
  hold.on = null;
  release();
}
function nudge(dx, dy) { if (S.mode === 'draw' && !isOpen()) S.aim.move(dx / u, dy / u); }
range.addEventListener('pointerdown', (e) => {
  if (e.target === $('go') || e.button || hold.on) return;
  if (S.mode !== 'home' && S.mode !== 'over') e.preventDefault();
  hold.x = e.clientX; hold.y = e.clientY;
  grab(e.pointerId);
  try { range.setPointerCapture(e.pointerId); } catch {}
});
addEventListener('pointermove', (e) => {
  const mine = hold.on === e.pointerId;
  if (mine) {
    const more = e.pointerType === 'touch' ? 1.25 : 1; // so a thumb doesn't run out of screen
    nudge((e.clientX - hold.x) * more, (e.clientY - hold.y) * more);
    hold.x = e.clientX; hold.y = e.clientY;
  } else if (hold.on === 'space' && e.pointerType === 'mouse' && mouse.x !== null) nudge(e.clientX - mouse.x, e.clientY - mouse.y);
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; }
});
addEventListener('pointerup', (e) => letGo(e.pointerId));
addEventListener('pointercancel', (e) => { if (hold.on === e.pointerId) { hold.on = null; lower(); } });
range.addEventListener('touchstart', (e) => S.mode !== 'home' && S.mode !== 'over' && e.preventDefault(), { passive: false });
$('go').onclick = () => play();
function keysMove(dt) { // arrow keys work too
  const v = 190 * dt, k = (a) => (keys.has(a) ? 1 : 0);
  S.aim.move((k('ArrowRight') - k('ArrowLeft')) * v, (k('ArrowDown') - k('ArrowUp')) * v);
}
addEventListener('keydown', (e) => {
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (/^( |Enter)$/.test(e.key) && e.repeat) e.preventDefault();
    else if (e.key === 'Enter' && e.target === $('over')) $('over').querySelector('.main')?.click();
    return;
  }
  if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); }
  if (e.key !== ' ') return;
  const button = e.target.closest?.('button');
  if (S.mode === 'home' || S.mode === 'over') { if (!button) { e.preventDefault(); if (!e.repeat) play(); } return; }
  e.preventDefault();
  if (!e.repeat) grab('space');
});
addEventListener('keyup', (e) => {
  keys.delete(e.key);
  if (e.key === ' ') { if (S.mode !== 'home' && !isOpen()) e.preventDefault(); letGo('space'); }
});
addEventListener('blur', () => { keys.clear(); if (hold.on) { hold.on = null; lower(); } });
addEventListener('contextmenu', (e) => S.mode !== 'home' && !isOpen() && e.preventDefault());
$('scores').onclick = () => look(showBoard);
$('help').onclick = () => look(showHelp);
function setMute(m) {
  Sound.muted = m;
  store.set('mute', m);
  $('waves').style.opacity = m ? 0 : 1;
  $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => setMute(!Sound.muted);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return Sound.wake();
  Sound.sleep();
  if (S.mode === 'aim' || S.mode === 'draw') look(showPaused);
});
function readHash() {
  const m = /^#level-(\d{1,3})$/.exec(location.hash);
  S.practice = m ? Math.max(1, +m[1]) : 0;
}
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(store.get('mute', false));
readHash();
welcome();
let sizing = 0;
new ResizeObserver(() => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => { layout(); drawBow(); }); }).observe(range);
