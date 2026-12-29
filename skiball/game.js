{
/* ---------- the swipe ----------
   The throw is read from the last WINDOW ms of the swipe. SCREEN: the height in pixels that counts as one screen, kept in a
   range so that the same flick works on a phone and on a big monitor. */
const WINDOW = 110, SCREEN = [640, 900], SLOWEST = .12, STEEPEST = 1.1;

const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const store = { get: k => { try { return localStorage.getItem('skiball-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('skiball-' + k, v); } catch {} } };
const rand = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.random() * list.length | 0];

let mode = 'menu';            // menu, intro, aim, roll, wait, over
let paused = false, practice = 0, timer = 0, then = null, round = Engine.level(1), ball = null, swipe = null, got = [], history = [];
let score = 0, points = 0, U = 1, W = 0, H = 0, dpr = 1, sparks = [];
Sound.muted = store.get('muted') == '1';
const board = scoreBoard('skiball');
// the best run is the highest level, then the most points. Older saves have points only, so they count as level 1
let best = { level: +store.get('best-level') || 1, score: +store.get('best') || 0 };
const thisRun = () => ({ level: round.n, score }), beaten = () => !practice && score > 0 && board.order(thisRun(), best) < 0;
const still = $('still').getContext('2d'), live = $('live').getContext('2d');
const HOME = { x: 0, y: Engine.BALL, z: 0, k: 1, spin: .6, phase: 'rest' };

/* ---------- layout ---------- */
const screen = (x, y) => [W / 2 + (x - 200) * U, H - (Art.FLOOR - y) * U];
const place = (el, x, y) => { const p = screen(x, y); el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; };
let liveX = 0;                // the moving canvas only covers the machine, so big windows cost no more than small ones
function layout() {
  W = innerWidth; H = innerHeight; if (!W || !H) return;
  U = Math.max(.35, Math.min(W / 384, (H - 97) / (Art.FLOOR - Art.TOPY), 1.5)); dpr = Math.min(2, devicePixelRatio || 1);
  root.style.setProperty('--u', U + 'px');
  const w = Math.min(W, 420 * U), l = $('live'); liveX = (W - w) / 2; l.style.left = liveX + 'px'; l.style.width = w + 'px'; l.style.height = H + 'px'; l.width = w * dpr; l.height = H * dpr;
  place($('gull'), 26, 304); place($('power'), 371, 300); place($('hint'), 200, 540); $('hint').style.left = '50%';
  drawMachine(); draw();
}
function drawMachine() {
  const c = $('still'); c.width = W * dpr; c.height = H * dpr; const k = U * dpr, left = 200 - W / U / 2, top = Art.FLOOR - H / U;
  still.setTransform(k, 0, 0, k, -left * k, -top * k); Art.machine(still, round, [left, top, W / U, H / U]);
  const at = v => Math.max(0, Math.min(100, (Math.log(Engine.speedFor(v, round.ramp)) - LOW) / (HIGH - LOW) * 100)), a = at(round.top.v - round.top.rim), b = at(round.top.v + round.top.rim);
  $('goal').style.bottom = (a + b) / 2 + '%'; $('goal').style.height = b - a + '%';
}
const LOW = Math.log(.42), HIGH = Math.log(5);
function draw() {
  const k = U * dpr; live.setTransform(1, 0, 0, 1, 0, 0); live.clearRect(0, 0, live.canvas.width, live.canvas.height);
  live.setTransform(k, 0, 0, k, (W / 2 - 200 * U - liveX) * dpr, (H - Art.FLOOR * U) * dpr);
  if (round.top.swing) Art.cup(live, Engine.topX(round), round.top);
  const b = ball || (mode == 'aim' || mode == 'intro' || mode == 'menu' ? { ...HOME, ...held() } : null), crabFirst = b && b.z < Engine.CRAB_Z;
  if (swipe && mode == 'aim') { const s = reading(performance.now()); if (s.up > 14) Art.aim(live, s.tan); }
  if (round.crab && crabFirst) Art.crab(live, Engine.crabX(round), round.t);
  if (b) { Art.shadow(live, b); Art.ball(live, b, round); }
  if (round.crab && !crabFirst) Art.crab(live, Engine.crabX(round), round.t);
  for (const p of sparks) { live.fillStyle = p.c; live.beginPath(); live.arc(p.x, p.y, p.r * Math.min(1, p.l * 1.6), 0, 7); live.fill(); }
}

/* ---------- swiping ---------- */
const held = () => { if (!swipe) return {}; const p = swipe.pts.at(-1); return { x: Math.max(-14, Math.min(14, (p.x - swipe.x) / U / 9)), z: Math.max(-6, Math.min(12, (swipe.y - p.y) / U / 9)) }; };
function reading(now) {
  const pts = swipe.pts, z = pts.at(-1); let a = z; for (let i = pts.length - 2; i >= 0 && z.t - pts[i].t <= WINDOW; i--) a = pts[i];
  const up = a.y - z.y, side = z.x - a.x, secs = Math.max(.012, (z.t - a.t) / 1000), unit = Math.max(SCREEN[0], Math.min(SCREEN[1], H));
  // aim comes from a longer piece of the swipe, which is steadier than its last moment
  let f = z; for (let i = pts.length - 2; i >= 0 && z.t - pts[i].t <= WINDOW * 2; i--) f = pts[i];
  const rise = Math.max(1, f.y - z.y);
  return { up, held: now - z.t, speed: Math.hypot(up, side) / secs / unit, tan: Math.max(-STEEPEST, Math.min(STEEPEST, (z.x - f.x) / rise)) };
}
function addPoint(e) { for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = swipe.pts.at(-1), t = p.timeStamp || e.timeStamp; if (p.clientX != q.x || p.clientY != q.y) swipe.pts.push({ x: p.clientX, y: p.clientY, t }); } if (swipe.pts.length > 400) swipe.pts.splice(0, 200); }
$('world').addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || mode != 'aim' || paused) return;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, pts: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] }; try { $('world').setPointerCapture(e.pointerId); } catch {}
});
$('world').addEventListener('pointermove', e => { if (swipe?.id == e.pointerId) { addPoint(e); run(); } });
$('world').addEventListener('pointerup', e => {
  if (swipe?.id != e.pointerId) return; addPoint(e); const s = reading(e.timeStamp), from = held(); swipe = null; run();
  if (mode != 'aim' || paused) return;
  if (s.up < 12 || s.held > 130 || s.speed < SLOWEST) return hint(s.held > 130 && s.up > 30 ? 'Let go while you’re still swiping' : 'Swipe up to roll');
  roll(s.speed, s.tan, { x: 0, z: 0, ...from });
});
$('world').addEventListener('pointercancel', () => { swipe = null; run(); });
const hint = text => { $('hint').textContent = text; $('hint').classList.remove('off'); };

/* ---------- a throw ---------- */
function roll(speed, tan, from) {
  $('hint').classList.add('off'); mode = 'roll'; ball = Engine.toss(round, speed, tan, from, event); Sound.roll(.5);
  $('needle').style.visibility = 'visible'; $('needle').style.bottom = Math.max(1, Math.min(99, (Math.log(speed) - LOW) / (HIGH - LOW) * 100)) + '%'; hud(); run();
}
function event(name, d) {
  if (name == 'back') { ball = null; mode = 'aim'; hint('A little harder. Try that one again'); }
  else if (name == 'done') scored(d); else Sound[name]?.(d);
}
function scored({ pts, top, why }) {
  const p = pts ? Art.project(ball.x, ball.y, ball.z) : [Math.max(110, Math.min(290, Art.project(ball.x, ball.y, ball.z)[0])), 330];
  const before = points; got.push({ pts, top }); points += pts; score += pts; ball = null; mode = 'wait';
  floatText(pts ? '+' + pts : why, p[0], p[1] - 14, pts ? top ? 'top' : '' : 'miss');
  if (pts) { replay($('score'), 'pop'); top ? Sound.top(got.filter(g => g.top).length) : Sound.hole(pts); } else Sound.miss();
  if (top) { burst(p[0], p[1], 22, ['#ffc533', '#fff4dc', '#f2543d']); react('yay'); } else if (!pts) react('no');
  const passed = points > round.goal;
  if (got.length < round.balls) {
    if (passed && before <= round.goal) { Sound.best(); react('yay'); banner('Level passed!', 'Keep rolling for more points'); timer = 1.4; then = () => banner(''); }
    mode = 'aim'; hud(); return;
  }
  history.push({ round, points }); hud(); timer = passed ? .7 : 1.1; then = passed ? cheer : results;
}
function cheer() {
  Sound.perfect(); react('yay'); for (const x of [90, 200, 310]) burst(x, 250, 34, ['#ffc533', '#fff', '#f2543d', '#7a3fc4'], 380);
  banner(got.every(g => g.top) ? 'Perfect!' : `Level ${round.n} done`, `${points} points`); mode = 'wait'; timer = 1.6; then = () => begin(round.n + 1);
}
function begin(n) {
  round = Engine.level(n); got = []; points = 0; ball = swipe = null; $('needle').style.visibility = 'hidden'; drawMachine(); hud(); mode = 'intro';
  banner(round.name, `Score more than ${round.goal}<br>${round.tip}`); timer = 2;
  if (n > 1) { Sound.start(); if (!calm) $('cam').animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
  then = () => { banner(''); mode = 'aim'; hint('Swipe up to roll'); };
}

/* ---------- the loop. It stops whenever nothing on screen is moving ---------- */
let last = 0, running = false;
const busy = () => !paused && (sparks.length || ['intro', 'roll', 'wait'].includes(mode) || timer > 0 || mode == 'aim' && (swipe || round.top.swing || round.crab));
function tick(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  if (mode != 'over' && mode != 'menu') round.t += dt;
  if (ball) ball.step(dt);
  if (timer > 0 && (timer -= dt) <= 0) { const f = then; then = null; f?.(); }
  if (sparks.length) { sparks = sparks.filter(p => (p.l -= p.d * dt) > 0); for (const p of sparks) { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
  draw();
}
function frame(now) { tick(now); if (busy()) requestAnimationFrame(frame); else { running = false; draw(); } }
function run() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
// music keeps its own slow clock, so it plays while the picture rests
setInterval(() => { if (!paused && !document.hidden && ['intro', 'aim', 'roll'].includes(mode)) Sound.music(.05, round.n % 2 == 0); }, 50);

/* ---------- scoreboard and effects ---------- */
const shown = {}, put = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
const replay = (el, cls) => { el.classList.remove(cls); el.getBoundingClientRect(); el.classList.add(cls); };
const react = cls => { const g = $('gull'); g.classList.remove('yay', 'no'); replay(g, cls); };
function hud() {
  put('score', String(score)); const top = beaten() ? thisRun() : best; put('best', String(top.score)); put('bestat', top.score ? `Best, level ${top.level}` : 'Best'); put('round', (practice ? 'Practice level ' : 'Level ') + round.n); put('left', `${points} / ${round.goal}`);
  $('left').classList.toggle('done', points > round.goal);
  $('pips').innerHTML = Array.from({ length: round.balls }, (_, i) => { const g = got[i]; return g ? `<i class="on${g.top ? ' top' : ''}">${g.pts}</i>` : `<i${i == got.length ? ' class="now"' : ''}></i>`; }).join('');
}
function banner(big, small = '') { const b = $('banner'); b.innerHTML = big && `${big}<small>${small}</small>`; if (big) replay(b, 'in'); }
function floatText(text, x, y, cls) { const e = document.createElement('div'); e.className = 'pts ' + cls; e.textContent = text; place(e, x, y); $('world').append(e); setTimeout(() => e.remove(), 1000); }
function burst(x, y, n, colors, v = 240) { if (calm) return; for (let i = 0; i < n; i++) { const a = rand(0, 6.3), s = v * rand(.3, 1.2); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, l: 1, d: rand(1.3, 2.4), r: rand(2.5, 6), c: pick(colors) }); } }

/* ---------- cards ---------- */
let mainAction = null, opened = 0;
function card(html, action) { $('card').innerHTML = html; $('over').classList.add('show'); $('over').scrollTop = 0; opened = performance.now(); mainAction = action; $('card').querySelector('.go').onclick = act; }
// a tap left over from the last throw must not press the button on a card that just opened
const act = () => { if (performance.now() - opened > 350) mainAction?.(); };
function closeCard() { $('over').classList.remove('show'); mainAction = null; }
function start() {
  closeCard(); paused = false; root.classList.remove('idle'); score = 0; history = []; sparks = []; timer = 0; practice = +(/^#level-(\d{1,2})$/.exec(location.hash)?.[1] || 0);
  begin(practice || 1); Sound.start(); run();
}
function menu() {
  mode = 'menu'; root.classList.add('idle');
  card(`<h1>Skiball</h1><div class="pic">${Art.GULL}</div><p>${touch ? 'Swipe up with your finger' : 'Hold the mouse button, flick up and let go'} to roll the ball. Faster goes farther.</p>
<div class="rows"><div><span>Pass level 1<small>Nine balls, 10 to 100 points each</small></span><b>Over 100</b></div><div><span>Then keep climbing<small>Higher goals, new ramps, moving holes</small></span><b>Up to 800</b></div></div>
<p>Miss a goal and the run is over. Top scores rank by level, then by total points.</p>
<button class="go">Play</button><div class="pair"><button class="alt" id="how">How to play</button><button class="alt" id="top">Top scores</button></div>${ALL_GAMES}`, start);
  $('how').onclick = () => showHelp(menu); $('top').onclick = () => scores();
}
/* How to play: from the ? button, the start card and the pause card. Closing it goes back to where it was opened */
function showHelp(back) {
  card(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Score more than the goal at the top with your nine balls to pass the level. Miss it and the run is over.</p>
     <p><b>Controls</b>${touch ? 'Swipe up with your finger' : 'Hold the mouse button, flick up and let go'} to roll. Faster goes farther, and the angle of your swipe steers it. A ball that rolls back to you is yours to throw again.</p>
     <p><b>Find your speed</b>The Power bar on the side shows how hard your last ball was thrown. The gold band is how hard the best hole needs.</p>
     <p><b>Go for gold</b>The gold hole is the one to aim for. On the first levels the two small corner holes pay 100, but they’re easy to miss.</p>
     <p><b>Every level changes</b>Goals go up, ramps throw farther or shorter, holes slide and a crab gets in the way. Read the tip as each level starts.</p>
     <p><b>Leaderboard</b>It goes by level, then by total points.</p></div><button class="go">Got it</button>`, back);
}
function results() {
  mode = 'over'; banner(''); hint(''); root.classList.add('idle');
  const record = beaten(), reached = round.n;
  if (record) { best = thisRun(); store.set('best', best.score); store.set('best-level', best.level); } record ? Sound.best() : Sound.over(); if (record) { for (const x of [90, 200, 310]) burst(x, 200, 36, ['#ffc533', '#fff', '#f2543d', '#7a3fc4'], 400); run(); }
  card(`<h2>${practice ? 'Practice over' : `You reached level ${reached}`}</h2><div class="huge">${score}</div>${record ? '<div class="new">New best run!</div>' : practice ? '<p>Practice scores aren’t saved.</p>' : `<p>Total points. Your best run is level ${best.level} with ${best.score}.</p>`}
<div class="rows levels">${history.map(h => `<div><span>Level ${h.round.n}<small>${h.round.name.replace('!', '')}</small></span><b>${h.points} / ${h.round.goal}</b></div>`).reverse().join('')}</div>
${score && !practice ? `<form id="post"><label for="name">Post it to the top scores</label><input id="name" maxlength="16" autocomplete="nickname" placeholder="Your nickname"><button id="send">Post</button><p id="note" role="status"></p></form>` : ''}
<button class="go">Play again</button><div class="pair"><button class="alt" id="home">Start screen</button><button class="alt" id="top">Top scores</button></div>${ALL_GAMES}`, start);
  $('home').onclick = toStart; $('top').onclick = () => scores(); if (!$('post')) return;
  $('name').value = board.name; const mine = score, level = reached;
  $('post').onsubmit = async e => {
    e.preventDefault(); const name = board.clean($('name').value), send = $('send'), note = $('note');
    if (!name) { note.textContent = 'Add a nickname first.'; $('name').focus(); return; }
    send.disabled = true; send.textContent = 'Posting'; note.textContent = '';
    try { await board.post(name, mine, level); if (send.isConnected) scores({ name, score: mine, level }); }
    catch (err) { console.warn('Top scores:', err); send.disabled = false; send.textContent = 'Try again'; note.textContent = /too many scores/i.test(err.message) ? 'The board is busy. Wait a minute and try again.' : 'That didn’t post. Check your connection and try again.'; }
  };
}
// back to the screen the game opens with
function toStart() { if (performance.now() - opened < 350) return; banner(''); hint(''); score = points = 0; got = []; history = []; ball = null; round = Engine.level(1); drawMachine(); hud(); menu(); run(); }
async function scores(mine) {
  card(`<h2>Top scores</h2><p id="note" role="status">Loading scores...</p><ol id="list"></ol><button class="go">${mine ? 'Play again' : 'Play'}</button><button class="alt" id="home">Start screen</button>${mine ? ALL_GAMES : ''}`, start);
  $('home').onclick = toStart;
  const list = $('list'), note = $('note'), named = r => r.name.trim().toLowerCase() == mine.name.toLowerCase(), same = r => mine && named(r) && r.score == mine.score && (r.level || 1) == mine.level;
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    note.textContent = rows.length ? '' : 'No scores yet. Be the first.';
    rows.forEach((r, i) => { const li = document.createElement('li'); for (const [tag, text] of [['i', i + 1], ['span', r.name], ['b', 'Level ' + (r.level || 1)], ['small', r.score + ' pts']]) { const e = document.createElement(tag); e.textContent = text; li.append(e); } list.append(li); });
    if (mine) {
      const me = list.children[rows.map(same).lastIndexOf(true)]; if (me) { me.className = 'me'; me.scrollIntoView({ block: 'nearest' }); }
      else note.textContent = rows.filter(named).length >= board.each ? `${mine.name} already has ${board.each} better runs up, so this one isn’t shown.` : `Your level ${mine.level} run didn’t make the top ${rows.length}.`;
    }
    if (!board.online && !note.textContent) note.textContent = 'Saved in this browser only.';
  } catch (err) { console.warn('Top scores:', err); if (note.isConnected) note.textContent = 'The top scores aren’t answering right now. Try again in a minute.'; }
}
function pause() {
  if (paused || !['intro', 'aim', 'roll', 'wait'].includes(mode)) return; paused = true; swipe = null; pauseCard();
}
function pauseCard() {
  card('<h2>Paused</h2><p>Your balls are waiting.</p><button class="go">Keep playing</button><div class="pair"><button class="alt" id="how">How to play</button><button class="alt" id="again">Start over</button></div>' + ALL_GAMES, () => { paused = false; closeCard(); run(); });
  $('how').onclick = () => showHelp(pauseCard); $('again').onclick = start;
}

/* ---------- controls ---------- */
addEventListener('keydown', e => {
  if (document.activeElement?.matches('input')) return;
  if (e.key == 'Escape' || e.key == 'p') return paused ? act() : pause();
  if (e.code != 'Space' && e.key != 'Enter' || document.activeElement?.matches('button:focus-visible') || !mainAction) return;
  e.preventDefault(); if (!e.repeat) act();
});
$('help').onclick = () => { $('help').blur(); pause(); if (paused) showHelp(pauseCard); };
$('pause').onclick = () => { $('pause').blur(); pause(); };
const drawMute = () => { $('waves').setAttribute('d', Sound.muted ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { Sound.muted = !Sound.muted; store.set('muted', Sound.muted ? 1 : 0); drawMute(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.sleep(); } else Sound.wake(); });
addEventListener('resize', layout);

$('gull').innerHTML = Art.GULL; drawMute(); hud(); layout(); menu();
document.fonts.load('30px DISP').then(layout, () => {});   // the numbers on the machine are drawn, so draw them again once their font is in
}
