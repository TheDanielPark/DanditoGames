/* Echo: the game itself. Rules and tuning are in engine.js, the drawings in view.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-echo-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-echo-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('echo');
let mode = 'home'; // home, live, done (a level just finished), dying, paused, over
let G = null, points = 0, claps = 0, best = store.get('best', null), practice = 0, clock = 0, ended = 0, title = null;
const many = (n, what) => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;

/* ---------- fitting the maze on the page ---------- */
const PAD = 7; // grid points of dark around the maze, so the outer walls can glow
function fit() {
  const W = $('stage').clientWidth, H = $('stage').clientHeight; if (!W || !H) return;
  if (mode === 'home') return setTitle(W, H);
  if (!G) return;
  const f = G.field, gw = f.w + PAD * 2, gh = f.h + PAD * 2, s = Math.min(W / gw, H / gh, 90 / FINE), w = gw * s, h = gh * s, lines = segments(G);
  View.setup(f, { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h, gx: -PAD, gy: -PAD, gw, gh }, (x) => {
    const p = new Path2D(); for (const [a, b, c, d] of lines) { p.moveTo(a * FINE + 1.5, b * FINE + 1.5); p.lineTo(c * FINE + 1.5, d * FINE + 1.5); } strokes(x, p);
  });
  if (mode !== 'live') paint(0);
}
/* A place on the page, in cells */
function spot(e) { const b = View.box, r = $('stage').getBoundingClientRect(), s = b.w / b.gw; return { x: ((e.clientX - r.left - b.x) / s + b.gx - 1.5) / FINE, y: ((e.clientY - r.top - b.y) / s + b.gy - 1.5) / FINE }; }

/* ---------- the start screen: the name is a maze of its own, and you can clap in it ---------- */
function setTitle(W, H) {
  const wide = W > H * 1.1, short = 150, k = wide ? short / H : short / W, gw = Math.min(480, Math.round(W * k)), gh = Math.min(480, Math.round(H * k)), sx = W / gw;
  const lw = wide ? Math.min(gw * 0.2, 62) : 56, lh = wide ? 84 : 74, gap = wide ? lw * 0.24 : 13, per = wide ? 4 : 2, all = per * lw + (per - 1) * gap, x0 = (gw - all) / 2;
  const y0 = wide ? Math.max(8, (gh * 0.72 - lh) / 2) : Math.max(8, (gh * 0.76 - lh * 2 - 16) / 2), r = 22;
  const path = new Path2D();
  [...'ECHO'].forEach((ch, i) => {
    const x = x0 + (i % per) * (lw + gap) + 8, y = y0 + Math.floor(i / per) * (lh + 16) + 8, w = lw - 16, h = lh - 16, a = (dx, dy) => [x + dx * w, y + dy * h];
    if (ch === 'E') { path.moveTo(...a(1.12, 0)); path.lineTo(...a(0, 0)); path.lineTo(...a(0, 1)); path.lineTo(...a(1.12, 1)); path.moveTo(...a(0, 0.5)); path.lineTo(...a(1, 0.5)); }
    if (ch === 'H') { path.moveTo(...a(0, -0.12)); path.lineTo(...a(0, 1.12)); path.moveTo(...a(1, -0.12)); path.lineTo(...a(1, 1.12)); path.moveTo(...a(0, 0.5)); path.lineTo(...a(1, 0.5)); }
    if (ch === 'C') { path.moveTo(...a(1.12, 0)); path.lineTo(x + r, y); path.quadraticCurveTo(x, y, x, y + r); path.lineTo(x, y + h - r); path.quadraticCurveTo(x, y + h, x + r, y + h); path.lineTo(...a(1.12, 1)); }
    if (ch === 'O') { path.moveTo(x + w, y + h * 0.42); path.lineTo(x + w, y + r); path.quadraticCurveTo(x + w, y, x + w - r, y); path.lineTo(x + r, y); path.quadraticCurveTo(x, y, x, y + r); path.lineTo(x, y + h - r); path.quadraticCurveTo(x, y + h, x + r, y + h); path.lineTo(x + w - r, y + h); path.quadraticCurveTo(x + w, y + h, x + w, y + h - r); path.lineTo(x + w, y + h * 0.58); }
  });
  /* three lines to a letter, with sound running between them */
  const letters = (px) => {
    const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(gw * px); c.height = Math.ceil(gh * px); q.scale(px, px); q.lineCap = 'butt'; q.lineJoin = 'round';
    for (const [w, op] of [[17, 'source-over'], [12.4, 'destination-out'], [2.3, 'source-over']]) { q.globalCompositeOperation = op; q.lineWidth = w; q.strokeStyle = '#f00'; q.stroke(path); }
    return c;
  };
  const small = letters(1).getContext('2d').getImageData(0, 0, gw, gh).data, wall = new Uint8Array(gw * gh); for (let i = 0; i < wall.length; i++) wall[i] = small[i * 4 + 3] > 105 ? 1 : 0;
  const damp = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const e = Math.min(x, y, gw - 1 - x, gh - 1 - y); damp[y * gw + x] = e < 10 ? 0.8 + e * 0.019 : 0.9945; } // open at the edges
  title = { f: new Field(gw, gh, wall, damp), sx, wait: 0.25, n: 0, red: 6 };
  View.setup(title.f, { x: 0, y: 0, w: W, h: H, gx: 0, gy: 0, gw, gh }, (x, px) => { // the halo first, then the lines
    const c = letters(px); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(c, 0, 0);
    const g = document.createElement('canvas'), q = g.getContext('2d'); g.width = c.width; g.height = c.height; q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#0f0'; q.fillRect(0, 0, g.width, g.height);
    x.globalAlpha = 0.07; for (let i = 0; i < 12; i++) x.drawImage(g, Math.cos(i * 0.5236) * px * 1.8, Math.sin(i * 0.5236) * px * 1.8);
  });
  View.clear();
}
function idle(dt) {
  const T = title, f = T.f; if (!T) return;
  if ((T.wait -= dt) < 0) { const [x, y] = T.n++ ? [Math.random(), Math.random()] : [0.5, 0.42]; f.emit(0, f.w * (0.08 + 0.84 * x), f.h * (0.08 + 0.7 * y), 2.6, 2.8); T.wait = 2.9; }
  if ((T.red -= dt) < 0) { f.emit(1, f.w * Math.random(), f.h * Math.random() * 0.8, 1.3, 2.8); T.beat = (T.beat || 0) + 1; T.red = T.beat % 2 ? 0.5 : 7; }
  f.step(dt, 1.8); View.waves(0);
}

/* ---------- a run ---------- */
let raf = 0, then = 0;
const look = (m) => { mode = m; document.body.classList.toggle('home', m === 'home'); document.body.classList.toggle('live', m !== 'home'); };
function start() {
  points = claps = 0; Sound.wake(); Sound.hum(true); look('live'); begin(practice || 1, { voice: true, stones: 0 });
}
function begin(n, extra) {
  shut(); look('live'); keys.clear(); finger = null; arm(false);
  if (n % 5 === 1) extra.voice = true; // your voice comes back every five levels
  G = newLevel(n, $('stage').clientWidth / $('stage').clientHeight, Math.random, extra); clock = 0;
  fit(); hud(); slam(G);
  const b = $('banner'); b.children[0].textContent = 'Level ' + n; b.children[1].textContent = NEWS[n] || ''; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  $('tip').classList.remove('on');
  if (n === 1 && store.get('runs', 0) < 4) setTimeout(() => mode === 'live' && G.n === 1 && tip(touch ? 'Tap the maze to clap. Hold the round pad to walk.' : 'Space or click to clap. Arrow keys or WASD to walk.', 6000), 2600);
  if (n === 3 && store.get('stone', 0) < 1) setTimeout(() => mode === 'live' && G.n === 3 && tip(touch ? 'Being chased? Tap the stone button, then a spot behind it.' : 'Being chased? Press E to throw a stone at your pointer, behind it.', 5000), 3400);
  go();
}
function go() { cancelAnimationFrame(raf); then = performance.now(); raf = requestAnimationFrame(frame); }
let half = 0;
function frame(now) {
  if (mode === 'paused' || mode === 'over') return;
  raf = requestAnimationFrame(frame);
  if (mode === 'home' && (half ^= 1) && now - then < 25) return; // the start screen needs only half the frames
  const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now; clock += dt;
  if (mode === 'home') return idle(dt);
  if (mode === 'live' || mode === 'done' || mode === 'dying') {
    for (let left = dt; left > 1e-5;) { const s = Math.min(left, 1 / 50); step(G, s, input()); left -= s; hear(); }
    if (mode !== 'live') ending(dt);
  }
  paint(dt);
}
let bare = 0;
function paint(dt) {
  if (!G) return;
  const want = mode === 'live' || mode === 'paused' ? 0 : mode === 'dying' && ended < 0.9 ? 0 : 1; bare += (want - bare) * Math.min(1, dt * 5); if (want === 0 && mode !== 'dying') bare = 0;
  const e = mode === 'dying' || mode === 'over' ? Math.min(1, ended * 2) * 0.12 : 0, o = G.over === 'out' ? Math.max(0, 0.22 - ended * 0.1) : 0;
  View.waves(bare, [e + o, o * 0.75, o * 0.2]); View.things(G, clock, bare);
}
function hear() {
  for (const e of G.events) {
    if (e.type === 'noise') { Sound.at(e.what, e.d, e.pan); if (e.what === 'clap') hud(); }
    else if (e.type === 'brush') Sound.brush();
    else if (e.type === 'door') Sound.door(e.open);
    else if (e.type === 'pick') { Sound.pick(); hud(); if (store.get('stone', 0) < 1) tip(touch ? 'A decoy! Tap Throw stone, then the far side of the creature.' : 'A decoy! Point at the far side of the creature and press E.', 5000); }
    else if (e.type === 'throw') { Sound.throwing(); store.set('stone', 1); hud(); }
    else if (e.type === 'fooled') tip('It’s going for the stone.', 1800);
    else if (e.type === 'woke') tip('It’s awake.', 2000);
    else if (e.type === 'scream') { buzz([60, 40, 120]); hud(); tip('You screamed, and it let go. Now your voice is gone.', 3400); }
    else if (e.type === 'out') { ended = 0; mode = 'done'; claps += G.claps; const p = levelPoints(G.claps); points += p; Sound.out(); hud(); $('banner').classList.remove('on'); tip(`${G.claps ? many(G.claps, 'clap') : 'Not one clap'}. ${p.toLocaleString('en')} points.`, 9000); }
    else if (e.type === 'caught') { ended = 0; mode = 'dying'; claps += G.claps; G.gone = 0; Sound.hum(false); Sound.caught(); buzz([200]); $('banner').classList.remove('on'); $('tip').classList.remove('on'); }
  }
  G.events.length = 0;
}
function ending(dt) {
  ended += dt; if (mode === 'dying') G.gone = ended;
  if (mode === 'done' && ended > 3) return onward();
  if (mode === 'dying' && ended > 2.9) finish();
}
const onward = () => begin(G.n + 1, { voice: G.voice, stones: G.stones });
const higher = (a, b) => !b || a.level > b.level || (a.level === b.level && a.points > b.points);
function finish() {
  letGo();
  cancelAnimationFrame(raf); mode = 'over'; paint(1); // the maze stays in view behind the card
  const run = { level: G.n, points }, fresh = !practice && higher(run, best); if (!practice) store.set('runs', store.get('runs', 0) + 1);
  if (fresh) store.set('best', (best = run));
  showResult(run, fresh);
}
function hud() {
  if (mode === 'home') { $('level').textContent = ''; $('points').textContent = best ? `Best: level ${best.level}, ${many(best.points, 'point')}` : ''; return; }
  $('level').textContent = 'Level ' + G.n; $('points').textContent = `${practice ? 'Practice' : many(points, 'point')} · ${many(G.claps, 'clap')}`;
  $('stone').disabled = !G.stones; $('stone').textContent = G.stones ? (aiming ? 'Tap a spot' : `Throw stone (${G.stones})`) : 'No stones';
  $('voice').textContent = G.voice ? 'One scream left' : 'No scream left'; $('voice').classList.toggle('on', G.voice);
}
let tipTimer = 0;
function tip(text, ms) { clearTimeout(tipTimer); $('tip').textContent = text; $('tip').classList.add('on'); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms); }
const buzz = (ms) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch {} };

/* ---------- moving and clapping ---------- */
let finger = null, mouse = null, touch = matchMedia('(pointer: coarse)').matches, aiming = false;
const keys = new Set(), WAYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const RUN = 62; // drag this far, in page pixels, to run
function input() {
  let mx = 0, my = 0;
  for (const k of keys) if (WAYS[k]) { mx += WAYS[k][0]; my += WAYS[k][1]; }
  if (mx || my) { const q = Math.hypot(mx, my); return { mx: mx / q, my: my / q, run: keys.has('ShiftLeft') || keys.has('ShiftRight') }; }
  if (pad) { const q = Math.hypot(pad.x, pad.y); return q > 9 ? { mx: pad.x / q, my: pad.y / q, run: q > EDGE } : {}; }
  if (finger?.walking) { const dx = finger.x - finger.ox, dy = finger.y - finger.oy, q = Math.hypot(dx, dy); if (q > 5) return { mx: dx / q, my: dy / q, run: q > RUN }; }
  return {};
}
function arm(on) { aiming = on && G?.stones > 0; $('stone').classList.toggle('armed', aiming); if (G && mode !== 'home') hud(); }
function tapped(e) {
  if (mode === 'done') { if (ended > 0.7) onward(); return; }
  if (mode !== 'live') return;
  if (aiming) { const p = spot(e); throwStone(G, p.x, p.y); return arm(false); }
  clap(G);
}
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  if (mode === 'home') { const r = $('stage').getBoundingClientRect(); if (title) { title.f.emit(0, (e.clientX - r.left) / title.sx, (e.clientY - r.top) / title.sx, 3, 2.8); title.wait = 3.2; Sound.at('clap', 0, 0); } return; }
  if (e.pointerType === 'mouse') { if (!e.button) tapped(e); return; }
  e.preventDefault(); setTouch(true);
  if (finger) return tapped(e); // a second finger claps while you walk
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: performance.now(), walking: false };
  try { $('stage').setPointerCapture(e.pointerId); } catch {}
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouse = e; return; }
  if (!finger || e.pointerId !== finger.id) return;
  const f = finger; f.x = e.clientX; f.y = e.clientY;
  const dx = f.x - f.ox, dy = f.y - f.oy, q = Math.hypot(dx, dy); if (q > 14) f.walking = true;
  if (q > 84) { f.ox = f.x - (dx / q) * 84; f.oy = f.y - (dy / q) * 84; } // the middle follows, so turning back is quick
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (!finger || e.pointerId !== finger.id) return; const f = finger; finger = null; if (t === 'pointerup' && !f.walking && performance.now() - f.t < 600) tapped(e); });
$('stage').addEventListener('touchmove', (e) => mode !== 'home' && e.preventDefault(), { passive: false });
// on press, not click: a phone sends no click while another finger is still walking
$('stone').addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'live') arm(!aiming); });
$('stone').onclick = () => $('stone').blur();

/* The walking pad: hold it and lean the way you want to go. Past its edge you run. */
let pad = null; const EDGE = 74;
function lean(e) {
  const r = $('pad').getBoundingClientRect(); pad = { id: pad?.id ?? e.pointerId, x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  const q = Math.hypot(pad.x, pad.y) || 1, k = Math.min(1, 38 / q); $('knob').style.transform = `translate(${pad.x * k}px,${pad.y * k}px)`; $('pad').classList.toggle('run', q > EDGE); $('pad').classList.add('held');
}
function letGo() { pad = null; $('knob').style.transform = ''; $('pad').classList.remove('run', 'held'); }
$('pad').addEventListener('pointerdown', (e) => { e.preventDefault(); if (pad || mode === 'home') return; try { $('pad').setPointerCapture(e.pointerId); } catch {} lean(e); });
$('pad').addEventListener('pointermove', (e) => { if (pad && e.pointerId === pad.id) lean(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('pad').addEventListener(t, (e) => { if (pad && e.pointerId === pad.id) letGo(); });
$('pad').addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
const setTouch = (v) => { touch = v; document.body.classList.toggle('touch', v); };
setTouch(touch);

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close, hold = 350) {
  $('over').innerHTML = `<div class="card">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').focus();
  onClose = close; mustWait = performance.now() + hold; // so a finger still playing can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function pause() {
  if (mode !== 'live') return;
  mode = 'paused'; keys.clear(); finger = null; letGo(); Sound.hum(false); arm(false);
  open(`<h2>Paused</h2><p>Level ${G.n}, ${many(points, 'point')}</p><button id="ok" class="main">Keep going</button><button id="again">Start over</button><button id="start">Start screen</button>${ALL_GAMES}`, resume);
  on('ok', resume); on('again', again); on('start', toStart);
}
function resume() { shut(); mode = 'live'; Sound.wake(); Sound.hum(true); go(); }
function showResult(run, fresh, saved) {
  open(
    `<h2>It heard you</h2><p class="num">Level ${run.level}</p>${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${many(run.points, 'point')}, ${many(claps, 'clap')}.${fresh || practice || !best ? '' : ` Your best is level ${best.level} with ${many(best.points, 'point')}.`}</p>
     ${practice ? '<p>Practice run, so this score isn’t kept.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`, again, 500);
  on('again', again); on('start', toStart); on('list', () => showBoard(() => showResult(run, fresh, saved)));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault();
    const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops'); if (btn.disabled) return;
    const tell = (t) => { oops.hidden = false; oops.textContent = t; }; if (!name) return tell('Type a name first.');
    btn.disabled = true;
    try { await board.post(name, run.points, run.level); if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, ...run }); }
    catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
function again() { shut(); start(); }
function toStart() { shut(); Sound.hum(false); look('home'); G = null; $('banner').classList.remove('on'); $('tip').classList.remove('on'); hud(); fit(); go(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on('again', again); on('start', toStart); } else on('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    msg.textContent = rows.length ? 'Highest level first, then points' + (board.online ? '' : ', on this device') : 'No scores yet. Be the first!';
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.points && r.level === mine.level && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter(same).length >= 5 ? `${mine.name} already has 5 better runs here.` : 'That run didn’t make the top 20 this time.';
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === mark) li.className = 'me'; for (const t of [i + 1, r.name, 'Level ' + r.level, r.score.toLocaleString('en')]) li.append(Object.assign(document.createElement('span'), { textContent: t })); list.append(li); });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
function showHelp(close, label = 'Got it') {
  // small pictures: a clap lighting a wall, and which side of the creature a stone belongs on
  const me = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#58b7ee"/><circle cx="${x}" cy="${y}" r="5" fill="#7a4a2a"/>`, words = (x, y, t, c = '#f4efe6') => `<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-size="14" font-weight="600">${t}</text>`;
  const it = (x, y) => `<g stroke="#ff4a26" stroke-width="2.500" fill="none" stroke-linecap="round">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const n = (i + 0.5) * 0.785; return `<path d="M${x} ${y}L${(x + 19 * Math.cos(n)).toFixed(1)} ${(y + 19 * Math.sin(n)).toFixed(1)}"/>`; }).join('')}<circle cx="${x}" cy="${y}" r="9" fill="#3a0905"/><circle cx="${x}" cy="${y}" r="3.500"/></g>`;
  const stonePic = `<svg viewBox="0 0 300 92" role="img" aria-label="You run one way. The stone lands on the far side of the creature, and it turns back for it."><path d="M4 14h292M4 66h292" stroke="#f4efe6" stroke-width="4" stroke-linecap="round"/>${me(62, 40)}<path d="M44 40H20m7-6-7 6 7 6" stroke="#58b7ee" stroke-width="3" fill="none" stroke-linecap="round"/>${it(146, 40)}<path d="M176 40h32m-7-6 7 6-7 6" stroke="#ff4a26" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="246" cy="40" rx="7" ry="5.500" fill="#cfc8ba"/><circle cx="246" cy="40" r="14" stroke="#ffc83d" stroke-width="2.500" fill="none"/>${words(62, 86, 'You')}${words(146, 86, 'It', '#ff7a5c')}${words(246, 86, 'Stone', '#ffc83d')}</svg>`;
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Find the gold stairs in the dark, level after level. A level is worth 1,000 points, less 100 for each clap. The leaderboard goes by level, then points.</p>
    <p><b>Controls</b>${touch ? 'Tap the maze to clap. Hold the round pad and lean your thumb to walk. Push past its edge to run.' : 'Press Space or click to clap. Walk with the arrow keys or WASD, and hold Shift to run.'} A clap lights the walls for a moment.</p>
    <p><b>Clap, then move away</b>From level 2, something blind goes to every noise it hears. Walking is silent. Running and splashing in water are not. Its red ripples show you where it is, and light the walls for free.</p>
    <p><b>Stones are decoys</b>A stone doesn’t hurt it. It makes a noise somewhere else, so the creature goes there instead of to you.</p>${stonePic}
    <p>Walk over a stone to pick it up. ${touch ? 'Tap Throw stone, then tap the far side of the creature.' : 'Point at the far side of the creature and press E.'} Never throw it ahead of you, or the creature comes through you. You get up to 7 seconds. A clap or a splash brings it back.</p>
    <p><b>If it grabs you</b>Once, you scream and it lets go. The next grab ends the run. Your scream comes back every five levels.</p>
    <p><b>Later on</b>Green doors open to a loud noise close by. Moss muffles any sound made on it. Crystals repeat your noise, and the creature goes to them.</p></div><button id="ok" class="main">${label}</button>${ALL_GAMES}`, close);
  on('ok', close);
}

/* ---------- buttons and keys ---------- */
$('go').onclick = () => mode === 'home' && start();
$('pause').onclick = pause;
$('scores').onclick = () => !isOpen() && showBoard(shut);
$('help').onclick = () => { if (isOpen()) return; if (mode === 'live') { pause(); showHelp(resume, 'Keep going'); } else if (mode === 'home') showHelp(shut); $('help').blur(); };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) { if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose(); return; }
  if (e.target.closest?.('button,a') && hit && mode !== 'live') return;
  if (mode === 'live') {
    if (e.key === 'Escape' || e.code === 'KeyP') return pause();
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { arm(false); clap(G); } return; }
    if (e.code === 'KeyE' && !e.repeat) { const p = mouse ? spot(mouse) : { x: G.x + Math.cos(G.face) * 6, y: G.y + Math.sin(G.face) * 6 }; throwStone(G, p.x, p.y); return arm(false); }
    if (WAYS[e.code] || e.code.startsWith('Shift')) { e.preventDefault(); setTouch(false); keys.add(e.code); }
  } else if (mode === 'done' && hit && !e.repeat) { e.preventDefault(); tapped(e); }
  else if (mode === 'home' && hit && !e.repeat) { e.preventDefault(); start(); }
  else if (mode === 'done' && WAYS[e.code]) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pause(); });
addEventListener('contextmenu', (e) => mode !== 'home' && e.preventDefault());
/* Typing a name can leave a phone's page pushed up, with the top bar out of sight */
addEventListener('focusout', () => setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0); }, 150));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.sleep(); } else Sound.wake(); });
function setMute(m) { Sound.muted = m; store.set('mute', m); $('waves').style.opacity = m ? 0 : 1; $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!Sound.muted); $('mute').blur(); };
/* #level-5 at the end of the link starts practice runs at that level; their scores aren't kept */
const readHash = () => { const m = /^#level-(\d{1,2})$/.exec(location.hash); practice = m ? Math.max(1, +m[1]) : 0; };
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(store.get('mute', false)); readHash(); hud();
if (View.ok) { new ResizeObserver(fit).observe($('stage')); fit(); go(); }
else { $('title').querySelector('p').textContent = 'Echo needs a newer browser to draw its sound waves.'; $('go').hidden = true; }
