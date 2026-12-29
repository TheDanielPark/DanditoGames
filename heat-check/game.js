{
/* ---------- the rules ----------
   The meter is a ring just below the hoop with the green at the top. The marker runs clockwise and starts somewhere new for every shot.
   green and yellow are shares of the whole ring. Green always goes in, yellow goes in `chance` of the time, red never does.
   loop: seconds for the marker to go all the way around. reload: seconds from one shot to the next marker. */
const SPOTS = [
  { name: 'Free throw',    pts: 2, secs: 30, z: 19,   green: .090, yellow: .220, chance: .5, loop: 1.10, reload: .60, flight: .72 },
  { name: 'Three-pointer', pts: 3, secs: 30, z: 29.5, green: .062, yellow: .180, chance: .4, loop: 1.00, reload: .50, flight: .82 },
  { name: 'Half court',    pts: 4, secs: 15, z: 47.5, green: .042, yellow: .135, chance: .3, loop: .88,  reload: .26, flight: .92, hyper: true },
  { name: 'Full court',    pts: 5, secs: 15, z: 88,   green: .035, yellow: 0,    chance: 0,  loop: .82,  reload: .36, flight: 1.1, bonus: true }
];
// Full court opens when the score reaches OPENS in the first three spots. Misses don't matter.
const FULL = 3, OPENS = 125;
const START = [.25, .85];      // how far before the green a marker may start, as a share of the ring
const HAND = { x: 200, y: 420, size: 1.3 }, RING = { x: 304, y: 292, r: 62, band: 20 }, TOP = -14, FLOOR = 596; // the slice of the scene that must fit: top of the backboard to the floor
const HOT = 3;                // this many makes in a row catch fire, and every HOT-th make in a row is worth 1 more point

const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: k => { try { return localStorage.getItem('heatcheck-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('heatcheck-' + k, v); } catch {} } };
const rand = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.random() * list.length | 0];

let mode = 'menu';            // menu, count, play, settle, step, end, over
let paused = false, spot = 0, left = 0, timer = 0, score = 0, streak = 0, bestStreak = 0, extra = 0, practice = false, stats = [];
let best = +store.get('best') || 0, muted = store.get('muted') == '1';
let mark = { on: false, t: 0, pos: 0, wait: 0 }, flying = [], U = 1, W = 0, H = 0, hoop = hoopAt(SPOTS[0].z);

/* ---------- sound ---------- */
let ac, noiseBuf;
const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state != 'running') ac.resume(); } catch {} };
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wake, true);
function tone(f, t = 0, d = .15, type = 'triangle', vol = .1, to) {
  if (muted || !ac) return;
  const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.001, s + d);
  o.connect(v).connect(ac.destination); o.start(s); o.stop(s + d);
}
function noise(t = 0, d = .3, f = 800, vol = .2, to = f) {
  if (muted || !ac) return;
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = noiseBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
  const n = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
  n.buffer = noiseBuf; n.loop = true; q.type = 'bandpass'; q.frequency.setValueAtTime(f, s); q.frequency.exponentialRampToValueAtTime(to, s + d);
  v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.001, s + d);
  n.connect(q).connect(v).connect(ac.destination); n.start(s); n.stop(s + d);
}
const note = n => 262 * 2 ** (n / 12);
const pluck = (n, t = 0, v = .12) => tone(note(n), t, .26, 'triangle', v);
const thud = (t = 0, v = .3) => { tone(130, t, .2, 'sine', v, 58); noise(t, .04, 500, v * .5); };
const sound = {
  throw: () => noise(0, .2, 500, .1, 1800),
  swish: () => { noise(0, .24, 4200, .32, 1500); [0, 4, 7].forEach((k, i) => pluck(7 + Math.min(streak, 8) + k, .03 + i * .05, .11)); },
  rim: () => { tone(420, 0, .16, 'triangle', .13, 300); thud(0, .2); },
  board: () => thud(0, .34),
  count: n => tone(n ? 520 : 1040, 0, n ? .12 : .35, 'triangle', .16),
  buzzer: () => { tone(196, 0, .7, 'triangle', .2); tone(233, 0, .7, 'triangle', .14); },
  step: () => noise(0, .4, 400, .16, 2600),
  best: () => [0, 4, 7, 12, 16, 19].forEach((n, i) => pluck(n + 5, i * .09, .15)),
  done: () => [0, 4, 7, 12].forEach((n, i) => pluck(n, i * .1, .13))
};
const TUNE = { n: [0,-1,0,-1,3,-1,-1,5,-1,3,-1,0,-1,-2,-1,-1,0,-1,0,-1,7,-1,-1,5,3,-1,5,-1,3,0,-1,-1], b: [0,-1,-1,0,-1,-1,5,-1,3,-1,-1,3,-1,-1,-2,-1] };
let beat = 0, beatIn = 0;
function music(dt) {
  if ((beatIn -= dt) > 0) return;
  beatIn += spot > 1 ? .098 : .128; if (beatIn < 0) beatIn = 0;
  const n = TUNE.n[beat % 32], b = TUNE.b[beat % 16], up = [-9, -7, -4, -2][spot];
  if (n != -1) pluck(n + up, 0, .05);
  if (b != -1) tone(note(b + up - 3), 0, .18, 'triangle', .11);
  if (beat % 8 == 0) thud(0, .13);
  if (beat % 8 == 4) noise(0, .05, 2400, .08);
  beat++;
}

/* ---------- layout ---------- */
const place = (el, x, y) => { el.style.left = (W / 2 + (x - 200) * U) + 'px'; el.style.top = (H - (FLOOR - y) * U) + 'px'; };
const screen = (x, y) => [W / 2 + (x - 200) * U, H - (FLOOR - y) * U];
function layout() {
  W = innerWidth; H = innerHeight;
  U = Math.max(.4, Math.min(W / 372, (H - 94) / (FLOOR - TOP), 1.5));
  root.style.setProperty('--u', U + 'px');
  drawSpot();
  place($('hero'), 57, 388);
  $('meter').classList.toggle('tiny', U < .8);
  sizeFx();
  $('banner').style.top = screen(0, 366)[1] + 'px';
  drawMark(); drawHand();
}
function drawSpot() {
  const s = SPOTS[spot]; hoop = hoopAt(s.z);
  $('court').innerHTML = courtSVG(s.z, 200 - W / U / 2, FLOOR - H / U, W / U, H / U);
  for (const id of ['board', 'net']) { const e = $(id); place(e, hoop.x - 60 * hoop.unit, hoop.y - 67 * hoop.unit); e.style.width = 120 * hoop.unit * U + 'px'; e.style.height = 110 * hoop.unit * U + 'px'; }
  for (const e of document.querySelectorAll('.fans')) { const k = crowdSize(s.z); place(e, -17 * k, fansTop(s.z) - 17 * k); e.style.width = 204 * k * U + 'px'; e.style.height = 46 * k * U + 'px'; }
  const [hx, hy] = screen(hoop.x, hoop.y); $('cam').style.transformOrigin = `${hx}px ${hy}px`;
  drawRing(s);
}
function drawRing(s) {
  const size = RING.r * 2 + RING.band + 10, c = size / 2, m = $('meter');
  const circle = (color, w, share = 1) => `<circle cx="${c}" cy="${c}" r="${RING.r}" fill="none" stroke="${color}" stroke-width="${w}"${share < 1 ? ` pathLength="1" stroke-dasharray="${share} 1" transform="rotate(${-90 - share * 180} ${c} ${c})"` : ''}/>`;
  $('ring').innerHTML = svg(`<circle cx="${c}" cy="${c}" r="${RING.r}" fill="${INK}"/>` + circle(INK, RING.band + 8) + circle('var(--red)', RING.band) + (s.yellow ? circle('var(--yellow)', RING.band, s.yellow) : '') + circle('var(--green)', RING.band, s.green) + `${s.yellow ? `<text x="${c}" y="${c - 7}" font-size="14">Yellow</text><text x="${c}" y="${c + 18}" font-size="25" class="big">${s.chance * 100}%</text>` : `<text x="${c}" y="${c - 5}" font-size="21" class="big lime">Green</text><text x="${c}" y="${c + 18}" font-size="21" class="big lime">only</text>`}`, `0 0 ${size} ${size}`);
  place(m, RING.x - c, RING.y - c); m.style.width = m.style.height = size * U + 'px';
}
const drawMark = () => { $('mark').style.transform = `rotate(${mark.pos}turn)`; $('mark').style.visibility = mark.on ? '' : 'hidden'; };
function drawHand() {
  const [x, y] = screen(HAND.x, HAND.y), show = mode != 'play' || !mark.wait, bob = mode == 'play' && !calm ? Math.sin(mark.t * 7) * 3 : 0;
  $('hand').style.transform = `translate(${x}px,${y + bob * U}px) scale(${show ? HAND.size : 0})`;
}

/* ---------- scoreboard ---------- */
const shown = {};
const put = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
const move = (el, frames, ms, o) => { if (!calm) el.animate(frames, { duration: ms, ...o }); }; // runs on the graphics card, so the court isn't redrawn
function hud() {
  const secs = Math.ceil(left - 1e-6);
  put('score', String(score)); put('best', String(practice ? best : Math.max(best, score))); put('spot', SPOTS[spot].name); put('clock', `0:${String(secs).padStart(2, '0')}`);
  put('streak', mode == 'step' || mode == 'end' ? '' : streak >= HOT ? `On fire! ${streak} in a row` : streak == 2 ? '2 in a row' : '');
  root.classList.toggle('late', mode == 'play' && secs <= 5);
  [...$('stages').children].forEach((e, i) => { const p = (i < spot ? 1 : i == spot ? 1 - left / SPOTS[i].secs : 0).toFixed(2); if (e.p !== p) { e.p = p; e.firstChild.style.transform = `scaleX(${p})`; } });
  const three = score < OPENS && spot < FULL; if (shown.three !== three) $('stages').classList.toggle('three', shown.three = three);
}
function setStreak(n) {
  streak = n; bestStreak = Math.max(bestStreak, n);
  const hot = n >= HOT; if (root.classList.contains('fire') != hot) { root.classList.toggle('fire', hot); }
}
function banner(big, small = '') { const b = $('banner'); b.innerHTML = big && `${big}<small>${small}</small>`; if (big) move(b, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(.93)', opacity: 1, offset: .6 }, { transform: 'none' }], 300); }
function floatText(text, side) {
  const e = document.createElement('div'); e.className = 'pts' + (side ? ' side ' + side : ''); e.textContent = text;
  place(e, side ? 108 : hoop.x, side == 'open' ? 226 : side ? 258 : hoop.y - 36 * hoop.unit);
  $('world').append(e); setTimeout(() => e.remove(), side == 'open' ? 1800 : 900);
}

/* ---------- sparks ---------- */
const fx = $('fx'), cx = fx.getContext('2d'), FX = { x: 60, y: 40, w: 280, h: 270 }; let sparks = []; // the canvas only covers the hoop area, in scene units
function sizeFx() {
  const d = U; place(fx, FX.x, FX.y); fx.style.width = FX.w * U + 'px'; fx.style.height = FX.h * U + 'px';
  fx.width = FX.w * d; fx.height = FX.h * d; cx.setTransform(d, 0, 0, d, -FX.x * d, -FX.y * d);
}
function burst(x, y, n, colors, v = 250) {
  if (calm) return;
  for (let i = 0; i < n && sparks.length < 160; i++) { const a = rand(0, 6.3), s = v * rand(.3, 1.2); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, l: 1, d: rand(1.3, 2.4), r: rand(2.5, 6), c: pick(colors) }); }
}
function drawSparks(dt) {
  if (!sparks.length) return;
  cx.clearRect(FX.x, FX.y, FX.w, FX.h); sparks = sparks.filter(p => (p.l -= p.d * dt) > 0);
  for (const p of sparks) { p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r * Math.min(1, p.l * 1.6), 0, 7); cx.fill(); }
}

/* ---------- shooting ---------- */
function newMark() { mark = { on: true, t: 0, pos: 1 - rand(...START), wait: 0 }; $('mark').className = ''; }
function moveMark(dt) {
  if (mark.wait) { if ((mark.wait -= dt) <= 0) newMark(); return; }
  mark.t += dt; mark.pos = (mark.pos + dt / SPOTS[spot].loop) % 1;
}
// pos 0 is the middle of the green, at the top of the ring
const zoneOf = (pos, s) => { const off = Math.min(pos, 1 - pos) * 2; return off <= s.green ? 'g' : off <= s.yellow ? 'y' : 'r'; };
function shoot() {
  if (mode != 'play' || paused) return;
  tick(performance.now());             // bring the marker up to the exact moment of the tap
  if (mode != 'play' || !mark.on || mark.wait) return;
  const s = SPOTS[spot], zone = zoneOf(mark.pos, s), made = zone == 'g' || zone == 'y' && Math.random() < s.chance;
  $('mark').className = zone; drawMark(); mark.wait = s.reload;
  const st = stats[spot]; st.shots++; if (zone == 'g') st.green++;
  move($('hero'), [{ transform: 'none' }, { transform: 'translateY(-9%) scale(.97,1.04)', offset: .4 }, { transform: 'scale(1.04,.96)', offset: .8 }, { transform: 'none' }], 300); sound.throw(); launch(s, zone, made, mark.pos > .5 ? -1 : 1); drawHand();
}
// balls are made once and reused
const spare = [], shelve = el => { el.style.visibility = 'hidden'; spare.push(el); };
function newBall() { const el = document.createElement('div'); el.className = 'ball'; el.innerHTML = BALL; $('cam').append(el); return el; }
/* a shot is a list of hops: d seconds, to x,y, how high it arcs, ball size at the end, behind the rim or in front, what happens on arrival */
function launch(s, zone, made, side) {
  const h = hoop, u = h.unit, size = 25 * u / 46, el = spare.pop() || newBall();
  const at = (d, x, y, arc, front, then) => ({ d, x: h.x + x * u, y: h.y + y * u, arc, front, then });
  const through = [at(.13, 0, 10, 0, false, () => score_(s, zone)), at(.2, rand(-3, 3), 44, 0, false), at(.3, rand(-8, 8), 88, 0, false)];
  const arc = 128 + s.z * .9; let hops;
  if (zone == 'g') hops = [at(s.flight, 0, -13, arc, true), ...through];
  else if (made) hops = [at(s.flight, side * 19, -15, arc, true, sound.rim), at(.3, -side * 14, -14, 26 * u, true, sound.rim), at(.2, 0, -13, 9 * u, true), ...through];
  else if (zone == 'y') hops = [at(s.flight, side * 19, -15, arc, true, sound.rim), at(.26, side * 25, -14, 20 * u, true, () => { sound.rim(); miss('Rimmed out'); }), at(.5, side * 80, 85, 34 * u, true)];
  else if (side < 0) hops = [at(s.flight, -34, -2, arc, true, () => { sound.rim(); miss('Too soon'); }), at(.55, -90, 90, 30 * u, true)];
  else hops = [at(s.flight, 37, -34, arc, true, () => { sound.board(); miss('Too late'); }), at(.55, 95, 90, 14 * u, true)];
  el.style.visibility = ''; flying.push({ el, hops, i: 0, t: 0, x: HAND.x, y: HAND.y, k: HAND.size, size, turn: 0 });
}
function score_(s, zone) {
  stats[SPOTS.indexOf(s)].made++; setStreak(streak + 1);
  const hot = streak % HOT == 0 ? 1 : 0, was = score; score += s.pts + hot; extra += hot; if (hot) floatText('Streak +1', 'hot'); sound.swish(); move($('score'), [{ transform: 'none' }, { transform: 'scale(1.35)' }, { transform: 'none' }], 220); floatText('+' + s.pts); if (spot < FULL && was < OPENS && score >= OPENS) { floatText('Full court open!', 'open'); sound.best(); }
  burst(hoop.x, hoop.y + 20 * hoop.unit, zone == 'g' ? 16 : 9, streak >= HOT ? ['#ffd23c', '#ff7a1f', '#ff3b1f'] : ['#ff8a2b', '#ffd23c', '#fff']);
  if (!calm) $('net').animate([{ transform: 'none' }, { transform: 'scale(.9,1.22)' }, { transform: 'scale(1.06,.92)' }, { transform: 'none' }], { duration: 320 });
  if (streak % HOT == 0 || spot > 1) document.querySelectorAll('.fans').forEach((e, i) => move(e, [{ transform: 'none', visibility: 'visible' }, { transform: `translateY(${-9 * U}px)`, visibility: 'visible' }], 260, { iterations: 4, direction: 'alternate', easing: 'ease-in-out', delay: i * 120 }));
}
function miss(text) { setStreak(0); floatText(text, 'miss'); }
function moveBalls(dt) {
  for (const b of flying) {
    b.t += dt;
    while (b.i < b.hops.length && b.t >= b.hops[b.i].d) { const p = b.hops[b.i]; b.t -= p.d; b.x = p.x; b.y = p.y; b.k = b.size; b.i++; p.then?.(); }
    const p = b.hops[b.i]; if (!p) { shelve(b.el); b.gone = true; continue; }
    const q = b.t / p.d, x = b.x + (p.x - b.x) * q, y = b.y + (p.y - b.y) * q - p.arc * 4 * q * (1 - q), k = b.k + (b.size - b.k) * q, [sx, sy] = screen(x, y);
    b.turn += dt * 420; b.el.style.transform = `translate(${sx}px,${sy}px) rotate(${b.turn}deg) scale(${k})`;
    if (b.front !== p.front) { b.front = p.front; b.el.style.zIndex = p.front ? 3 : 1; }
    b.el.style.opacity = b.i == b.hops.length - 1 ? Math.min(1, (1 - q) * 3) : 1;
  }
  flying = flying.filter(b => !b.gone);
}

/* ---------- the game, one step at a time ---------- */
let last = 0, shownAt = 0, running = false;
function tick(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = Math.max(last, now); if (!dt) return;
  moveBalls(dt); drawSparks(dt);
  if (mode == 'count') {
    const was = Math.ceil(timer / .65); timer -= dt; const n = Math.ceil(timer / .65);
    if (timer <= 0) { banner(''); sound.count(0); startClock(); } else if (n != was) { banner(n); sound.count(n); }
  } else if (mode == 'play') {
    const was = Math.ceil(left); left = Math.max(0, left - dt); moveMark(dt); music(dt);
    if (Math.ceil(left) != was && left > 0 && left <= 3) sound.count(1);
    if (!left) { mode = 'settle'; mark.on = false; sound.buzzer(); }  // a ball already in the air still counts
  } else if (mode == 'settle') { if (!flying.length) spot < 2 || spot == 2 && score >= OPENS ? stepBack() : theEnd(); }
  else if (mode == 'step') { if ((timer -= dt) <= 0) { banner(''); startClock(); } }
  else if (mode == 'end' && (timer -= dt) <= 0) results();
  drawMark(); drawHand(); hud();
}
/* Adding #fps to the page's link shows how smoothly it runs, and what is doing the drawing */
let meter = null;
function fps(ms) {
  if (!meter) { if (location.hash != '#fps') return; let gpu = '?'; try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'); gpu = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch { gpu = 'no graphics card in use'; } const el = document.createElement('div'); el.id = 'fps'; document.body.append(el); meter = { el, gpu, n: 0, t: 0, worst: 0, late: 0 }; }
  const m = meter; m.n++; m.t += ms; m.worst = Math.max(m.worst, ms); if (ms > 34) m.late++;
  if (m.t > 1000) { m.el.textContent = `${Math.round(m.n * 1000 / m.t)} frames a second, slowest ${Math.round(m.worst)} ms, ${m.late} stutters. ${innerWidth}x${innerHeight} at ${devicePixelRatio}. ${m.gpu}`; m.n = m.t = m.worst = 0; }
}
function frame(now) { if (paused || mode == 'over' && !sparks.length || mode == 'menu') { running = false; return; } fps(now - shownAt); shownAt = now; tick(now); requestAnimationFrame(frame); }
function run() { last = shownAt = performance.now(); if (!running) { running = true; requestAnimationFrame(frame); } }
function startClock() { mode = 'play'; newMark(); }
function stepBack() {
  spot++; left = SPOTS[spot].secs; mark = { on: false, t: 0, pos: 0, wait: 0 }; $('mark').className = ''; mode = 'step'; timer = SPOTS[spot].bonus ? 2.6 : 1.7; drawSpot(); SPOTS[spot].bonus ? sound.best() : sound.step();
  const s = SPOTS[spot]; banner(s.bonus ? `${score} points!` : s.hyper ? 'Hyper round!' : 'Step back!', `${s.bonus ? 'Full court bonus' : s.name}, ${s.pts} points`);
  if (!calm) $('cam').animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' });
}
function theEnd() { mode = 'end'; timer = 1.3; banner('Final buzzer!'); }
function start() {
  closeCard(); root.classList.remove('idle'); flying.forEach(b => shelve(b.el)); flying = [];
  practice = location.hash == '#full-court'; spot = practice ? FULL : 0; left = SPOTS[spot].secs; score = 0; bestStreak = 0; extra = 0; setStreak(0); stats = SPOTS.map(() => ({ shots: 0, made: 0, green: 0 })); beat = beatIn = 0;
  mark = { on: false, t: 0, pos: 0, wait: 0 }; $('mark').className = ''; drawSpot(); mode = 'count'; timer = 1.95; banner(3); sound.count(3); hud(); run();
}

/* ---------- cards ---------- */
const board = scoreBoard('heat-check'), SHOWN = 20; // 100 are kept, 20 are listed
let mainAction = null, opened = 0;
function card(html, action) { $('card').innerHTML = html; $('over').classList.add('show'); $('over').scrollTop = 0; opened = performance.now(); mainAction = action; $('card').querySelector('.go').onclick = act; }
// a tap left over from the last shot must not press the button on a card that just opened
const act = () => { if (performance.now() - opened > 350) mainAction?.(); };
function closeCard() { $('over').classList.remove('show'); mainAction = null; }
const touch = matchMedia('(pointer:coarse)').matches;
function menu() {
  root.classList.add('idle');
  card(`<h1>Heat Check</h1><div class="pic">${HERO()}</div><p>${touch ? 'Tap anywhere' : 'Click or press Space'} to shoot when the marker is in the green.</p>
<div class="zones"><span>Green<br>goes in</span><span>Yellow<br>might</span><span>Red<br>misses</span></div>
<div class="rows">${SPOTS.map(s => `<div><span>${s.name}<small>${s.bonus ? `Bonus at ${OPENS} points` : s.secs + ' seconds' + (s.hyper ? ', hyper round' : '')}</small></span><b>${s.pts} points</b></div>`).join('')}</div>
<p>Every 3 in a row: 1 extra point</p>
<button class="go">Play</button><div class="pair"><button class="alt" id="how">How to play</button><button class="alt" id="top">Top scores</button></div>${ALL_GAMES}`, start);
  $('how').onclick = () => showHelp(menu); $('top').onclick = () => scores();
}
/* How to play: from the ? button, the start card and the pause card. Closing it goes back to where it was opened */
function showHelp(back) {
  card(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Score as many points as you can before the clock runs out. You shoot from farther away as you go, and farther shots are worth more.</p>
     <p><b>Controls</b>${touch ? 'Tap anywhere' : 'Click or press Space'} to shoot. A marker runs around the small ring by the hoop, and where it is when you shoot decides the shot.</p>
     <p><b>Green, yellow, red</b>Green always goes in. Yellow goes in some of the time, less from farther out. Red always misses.</p>
     <p><b>Keep a streak</b>Every 3 makes in a row are worth 1 extra point.</p>
     <p><b>Don’t wait too long</b>The marker keeps going around, so if you miss the green, take the next pass. More good shots beat a few perfect ones.</p>
     <p><b>Full court</b>Reach ${OPENS} points in the first three spots and you get a bonus round. Only green goes in there.</p></div><button class="go">Got it</button>`, back);
}
function results() {
  mode = 'over'; banner(''); root.classList.add('idle'); const record = !practice && score > best, wide = spot == FULL; if (record) { best = score; store.set('best', best); }
  record ? sound.best() : sound.done(); if (record) for (const x of [90, 200, 310]) burst(x, 200, 40, ['#ff8a2b', '#ffd23c', '#ff4470', '#fff'], 420);
  card(`<h2>${practice ? 'Practice' : 'Final score'}</h2><div class="huge">${score}</div>${record ? '<div class="new">New best!</div>' : `<p>Your best is ${best}</p>`}<p>Best streak ${bestStreak}, streak points ${extra}</p>
<div class="rows">${SPOTS.map((s, i) => (i == FULL ? !wide : practice) ? '' : `<div><span>${s.name}<small>${stats[i].made} of ${stats[i].shots} made, ${stats[i].green} green</small></span><b>${stats[i].made * s.pts}</b></div>`).join('')}</div>
${practice ? '<p>Practice scores aren’t kept.</p>' : !wide ? `<p>${OPENS - score} more ${OPENS - score == 1 ? 'point' : 'points'} would have opened full court.</p>` : ''}${score && !practice ? `<form id="post"><label for="name">Post it to the top scores</label><input id="name" maxlength="16" autocomplete="nickname" placeholder="Your nickname"><button id="send">Post</button><p id="note" role="status"></p></form>` : ''}
<button class="go">Play again</button><div class="pair"><button class="alt" id="home">Start screen</button><button class="alt" id="top">Top scores</button></div>${ALL_GAMES}`, start);
  $('home').onclick = toStart; $('top').onclick = () => scores(); if (!score || practice) return;
  $('name').value = board.name; const mine = score;
  $('post').onsubmit = async e => {
    e.preventDefault(); const name = board.clean($('name').value), send = $('send'), note = $('note');
    if (!name) { note.textContent = 'Add a nickname first.'; $('name').focus(); return; }
    send.disabled = true; send.textContent = 'Posting'; note.textContent = '';
    try { await board.post(name, mine); if (send.isConnected) scores({ name, score: mine }); }
    catch (err) { console.warn('Top scores:', err); send.disabled = false; send.textContent = 'Try again'; note.textContent = /too many scores/i.test(err.message) ? 'The board is busy. Wait a minute and try again.' : 'That didn’t post. Check your connection and try again.'; }
  };
}
// back to the screen the game opens with
function toStart() { if (performance.now() - opened < 350) return; spot = 0; left = SPOTS[0].secs; score = 0; practice = false; setStreak(0); mark.on = false; $('mark').className = ''; drawSpot(); hud(); menu(); }
async function scores(mine) {
  card(`<h2>Top scores</h2><p id="note" role="status">Loading scores...</p><ol id="list"></ol><button class="go">${mine ? 'Play again' : 'Play'}</button><button class="alt" id="home">Start screen</button>${mine ? ALL_GAMES : ''}`, start);
  $('home').onclick = toStart;
  const list = $('list'), note = $('note'), same = r => r.name.trim().toLowerCase() == mine.name.toLowerCase();
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    note.textContent = rows.length ? '' : 'No scores yet. Be the first.';
    const at = mine ? rows.findLastIndex(r => same(r) && r.score == mine.score) : -1; // the run just posted: ties go to the older run, so it is the last match
    rows.slice(0, SHOWN).forEach((r, i) => { const li = document.createElement('li'); for (const [tag, text] of [['i', i + 1], ['span', r.name], ['b', r.score]]) { const e = document.createElement(tag); e.textContent = text; li.append(e); } if (i == at) li.className = 'me'; list.append(li); });
    if (mine) { note.textContent = at < 0 ? rows.filter(same).length >= 5 ? `${mine.name} already has 5 better runs saved, so ${mine.score} wasn’t added.` : `Your ${mine.score} didn’t make the top 100 this time.` : at >= SHOWN ? `You’re number ${at + 1}. The top ${SHOWN} are listed here.` : ''; list.querySelector('.me')?.scrollIntoView({ block: 'nearest' }); }
    if (!board.online && !note.textContent) note.textContent = 'Saved in this browser only.';
  } catch (err) { console.warn('Top scores:', err); if (note.isConnected) note.textContent = 'The top scores aren’t answering right now. Try again in a minute.'; }
}
function pause() {
  if (paused || !['count', 'play', 'settle', 'step', 'end'].includes(mode)) return; paused = true; pauseCard();
}
function pauseCard() {
  card('<h2>Paused</h2><p>The clock is stopped.</p><button class="go">Keep playing</button><div class="pair"><button class="alt" id="how">How to play</button><button class="alt" id="again">Start over</button></div>' + ALL_GAMES, () => { paused = false; closeCard(); run(); });
  $('how').onclick = () => showHelp(pauseCard); $('again').onclick = () => { paused = false; start(); };
}

/* ---------- controls ---------- */
$('world').addEventListener('pointerdown', e => { if (e.isPrimary && e.button == 0) shoot(); });
addEventListener('keydown', e => {
  if (document.activeElement?.matches('input')) return;
  if (e.key == 'Escape' || e.key == 'p') return paused ? act() : pause();
  if (e.code != 'Space' && e.key != 'Enter') return;
  if (document.activeElement?.matches('button:focus-visible')) return;
  e.preventDefault(); if (e.repeat) return; mainAction ? act() : shoot();
});
$('help').onclick = () => { $('help').blur(); pause(); if (paused) showHelp(pauseCard); };
$('pause').onclick = () => { $('pause').blur(); pause(); };
const drawMute = () => { $('waves').setAttribute('d', muted ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { muted = !muted; store.set('muted', muted ? 1 : 0); drawMute(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); ac?.suspend(); } else ac?.resume(); });
addEventListener('resize', layout);

$('board').innerHTML = BOARD; $('net').innerHTML = NET; $('hero').innerHTML = HERO(); for (let i = 0; i < 6; i++) shelve(newBall()); $('hand').innerHTML = BALL; document.querySelectorAll('.fans').forEach((e, i) => { e.innerHTML = JUMPERS[i]; }); $('stages').innerHTML = '<i><u></u></i>'.repeat(4);
left = SPOTS[0].secs; drawMute(); layout(); hud(); menu();
}
