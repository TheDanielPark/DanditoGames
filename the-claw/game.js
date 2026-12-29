/* The Claw: the game itself. The rules are in engine.js, drawings in art.js, sound in sound.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-claw-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-claw-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('the-claw'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => tween(ms, () => {});

/* ---------- state ---------- */
const S = {
  mode: 'load', // load, home, ready (the claw is getting into place), aim (the player can drop), busy (the claw is working), over
  level: 1,
  belt: null,
  clock: 0, // seconds left to drop
  caught: [], // plushies won this run
  perfects: 0,
  practice: 0, // a run started from a #level-12 link: its score isn't kept
  paused: false,
};
let best = store.get('best', 0);
const claw = { y: 0, spread: 26, face: 'calm' };
let held = null; // the orb in the claw, or one knocked loose: {k, x, y, turn, art}
let prize = null; // the plushie coming out of its orb
let words = null; // big text over the glass
let bits = []; // confetti
let shakeFor = 0;

/* ---------- the picture ---------- */
const view = $('view'), g = view.getContext('2d');
const back = document.createElement('canvas');
let H = 500, scale = 1; // the glass is WIDTH across and H tall, in machine units
const WALLS = [['#bfeef8', '#a6e3f1'], ['#ffd9b8', '#ffc99c'], ['#d9f2b4', '#c8e89a'], ['#ffd0e2', '#ffbbd5'], ['#ffeaa0', '#ffdf7a'], ['#cfd0ff', '#bcbdfb'], ['#4a2a80', '#563292']];
const wall = () => WALLS[Math.floor((S.level - 1) / 5) % WALLS.length];
const beltY = () => H - 100;
const restY = () => 124;
const orbY = () => beltY() - S.belt.spec.r;

function resize() {
  const box = $('glass').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (box.width < 10 || box.height < 10) return;
  const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
  // a very short glass shows the same 400 units, just smaller and centered
  scale = Math.min(w / WIDTH, h / 330);
  H = h / scale;
  view.width = back.width = w;
  view.height = back.height = h;
  if (S.mode === 'home' || S.mode === 'aim') claw.y = restY();
  paintBack();
  draw();
}
const left = () => (view.width / scale - WIDTH) / 2; // spare room at each side, in units

function binSpot(i) {
  const row = Math.floor(i / 9);
  return { x: 27 + (i % 9) * 43 + (row % 2) * 6, y: H - 24 - (row % 3) * 17, turn: Math.sin(i * 7.3) * 0.35 };
}
/* Everything that only changes when a level or a prize does is painted once, here */
function paintBack() {
  const b = back.getContext('2d'), [c1, c2] = wall(), W = back.width / scale, pad = left();
  b.setTransform(scale, 0, 0, scale, 0, 0);
  b.fillStyle = c1;
  b.fillRect(0, 0, W, H);
  b.fillStyle = c2;
  for (let x = pad % 80 - 80; x < W; x += 80) b.fillRect(x, 0, 40, H);
  // the prize bin under the belt
  b.fillStyle = '#7a2fb0';
  b.fillRect(0, beltY(), W, H);
  b.fillStyle = '#64239a';
  b.fillRect(0, beltY(), W, 34);
  b.translate(pad, 0);
  const from = Math.max(0, S.caught.length - 27);
  for (let i = from; i < S.caught.length; i++) paintToy(b, S.caught[i], { ...binSpot(i), size: 46 });
}
function paintToy(c, name, { x, y, turn = 0, size }) {
  const pet = Art.pets[name], pic = pet || Art.plush[name];
  if (!pic) return;
  const w = pet ? size / PETS[name].ratio : size;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.drawImage(pic, -w / 2, -size / 2, w, size);
  c.restore();
}
const toyOf = (k) => {
  k += S.belt.mix; // so a level doesn't always open on the same plushie
  if (S.belt.spec.gold) return Math.abs(k) % 2 ? 'sydney' : 'eevee';
  return NAMES[(((k * 5) % NAMES.length) + NAMES.length) % NAMES.length];
};
const orbPic = (toy) => (PETS[toy] ? Art.gold[toy] : Art.orbs[toy]);

function text(str, x, y, size, color, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.font = `${size}px Sniglet, Fredoka, sans-serif`;
  const w = g.measureText(str).width;
  if (w > WIDTH - 24) g.font = `${(size * (WIDTH - 24)) / w}px Sniglet, Fredoka, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = INK;
  g.strokeText(str, x, y);
  g.fillStyle = color;
  g.fillText(str, x, y);
  g.restore();
}

function draw() {
  if (!S.belt) return;
  const { r, time } = S.belt.spec, mid = WIDTH / 2, by = beltY(), W = view.width / scale, pad = left();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(back, 0, 0);
  g.setTransform(scale, 0, 0, scale, pad * scale, 0);
  if (shakeFor > 0 && !calm.matches) g.translate(Math.sin(shakeFor * 90) * shakeFor * 14, 0);

  // where the claw will land
  if (S.mode === 'aim' || S.mode === 'ready' || S.mode === 'home') {
    g.setLineDash([7, 8]);
    g.lineWidth = 3;
    g.strokeStyle = S.level > 30 && Math.floor((S.level - 1) / 5) % WALLS.length === 6 ? '#ffffffb0' : '#2a123880';
    g.beginPath();
    g.moveTo(mid, claw.y + 34);
    g.lineTo(mid, by);
    g.stroke();
    g.setLineDash([]);
  }

  clawBehind(g, mid, claw.y);

  // the belt, its stripes rolling with the orbs
  g.fillStyle = INK;
  g.fillRect(-pad - 20, by - 1, W + 40, 21);
  g.fillStyle = '#ffd23c';
  const roll = (((S.belt.x % 36) + 36) % 36) - 72 - Math.ceil(pad / 36) * 36;
  for (let x = roll; x < WIDTH + pad + 36; x += 36) {
    g.beginPath();
    g.moveTo(x + 8, by + 3);
    g.lineTo(x + 26, by + 3);
    g.lineTo(x + 18, by + 16);
    g.lineTo(x, by + 16);
    g.fill();
  }

  const orb = (toy, x, y, turn) => {
    const pic = orbPic(toy), size = r * 2 * (60 / 58);
    if (!pic) return;
    g.save();
    g.translate(x, y);
    if (turn) g.rotate(turn);
    g.drawImage(pic, -size / 2, -size / 2, size, size);
    g.restore();
  };
  for (const q of S.belt.orbs(mid + pad + 60)) if (!held || q.k !== held.k) orb(toyOf(q.k), mid + q.x, by - r);
  if (held && !held.gone) orb(held.toy, held.x, held.y, held.turn);
  clawFront(g, mid, claw.y, claw.spread, { face: claw.face, look: S.mode === 'aim' || S.mode === 'ready' ? -Math.max(-1, Math.min(1, S.belt.v / 200)) : 0, down: S.mode === 'busy' ? 0 : 1 });

  if (S.mode === 'aim' || S.mode === 'ready') {
    const share = Math.max(0, S.clock / time), hurry = S.clock < 4;
    g.fillStyle = INK;
    g.beginPath();
    g.roundRect(12, 10, WIDTH - 24, 14, 7);
    g.fill();
    g.fillStyle = hurry ? '#ff4545' : '#ffd23c';
    g.beginPath();
    g.roundRect(15, 13, Math.max(8, (WIDTH - 30) * share), 8, 4);
    g.fill();
  }
  if (prize) {
    if (prize.glow) {
      g.save();
      g.translate(prize.x, prize.y);
      g.rotate(prize.spin || 0);
      g.globalAlpha = prize.glow;
      g.fillStyle = '#fff';
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-17, -118);
        g.lineTo(17, -118);
        g.fill();
      }
      g.restore();
    }
    paintToy(g, prize.toy, prize);
  }
  for (const b of bits) {
    g.save();
    g.globalAlpha = Math.min(1, b.life * 2);
    g.translate(b.x, b.y);
    g.rotate(b.turn);
    g.fillStyle = b.color;
    g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.6);
    g.restore();
  }
  if (words) text(words.str, mid, words.y, words.size, words.color, words.alpha);
}

/* ---------- time ---------- */
let tweens = [], raf = 0, last = 0, rush = 1;
const EASE = {
  line: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) ** 3,
  both: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  bounce: (t) => (t < 0.55 ? (t / 0.55) ** 2 : t < 0.82 ? 1 - 0.16 * (1 - ((t - 0.685) / 0.135) ** 2) : 1 - 0.04 * (1 - ((t - 0.91) / 0.09) ** 2)),
};
function tween(ms, step, ease = 'line') {
  return new Promise((done) => {
    tweens.push({ t: 0, ms, step, ease: EASE[ease], done });
    run();
  });
}
const run = () => {
  if (!raf && !S.paused && !document.hidden) raf = requestAnimationFrame(frame);
};
function frame(now) {
  raf = 0;
  const gap = last ? now - last : 16;
  // nothing to play for on the start screen, so it runs at half the frames to save battery
  if (S.mode === 'home' && last && gap < 30) {
    raf = requestAnimationFrame(frame);
    return;
  }
  last = now;
  const dt = Math.min(gap, 60) / 1000;
  if (S.mode !== 'over') S.belt.step(dt);
  if (S.mode === 'aim') {
    const was = S.clock;
    S.clock -= dt;
    if (S.clock < 3 && Math.ceil(S.clock) !== Math.ceil(was) && S.clock > 0) Sound.hurry();
  }
  for (const w of [...tweens]) {
    w.t = Math.min(1, w.t + (dt * 1000 * rush) / w.ms);
    w.step(w.ease(w.t));
    if (w.t === 1) {
      tweens.splice(tweens.indexOf(w), 1);
      w.done();
    }
  }
  shakeFor = Math.max(0, shakeFor - dt);
  for (const b of bits) {
    b.life -= dt;
    b.vy += 620 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.turn += b.spin * dt;
  }
  bits = bits.filter((b) => b.life > 0);
  draw();
  if (S.mode === 'aim' && S.clock <= 0) drop(true);
  if (S.mode !== 'over' || tweens.length || bits.length) run();
  else last = 0;
}
function confetti(x, y, n, colors) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 80 + Math.random() * 260;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, turn: a, spin: (Math.random() - 0.5) * 14, size: 6 + Math.random() * 7, life: 0.7 + Math.random() * 0.5, color: colors[i % colors.length] });
  }
}
async function shout(str, color = '#fff', stay = 700, size = 46) {
  const mine = (words = { str, color, size: size * 0.6, y: H * 0.4, alpha: 1 });
  await tween(220, (t) => (mine.size = size * (0.6 + 0.4 * t)), 'back');
  await wait(stay);
  await tween(200, (t) => (mine.alpha = 1 - t));
  if (words === mine) words = null;
}

/* ---------- playing ---------- */
function sign(a, b) {
  $('level').textContent = a;
  $('say').textContent = b;
}
function hud() {
  $('best').textContent = best;
  $('perfect').textContent = S.perfects;
}
function button(label, off) {
  $('drop').textContent = label;
  $('drop').disabled = !!off;
}
const WELCOME = [$('level').textContent, $('say').textContent];
/* Set up the belt for the current level and let it roll */
function setLevel() {
  const spec = levelSpec(S.level);
  S.belt = makeBelt(spec);
  S.belt.mix = Math.floor(Math.random() * 14);
  S.clock = spec.time;
  held = prize = words = null;
  claw.y = restY();
  claw.spread = 26;
  claw.face = 'calm';
  rush = 1;
  sign('Level ' + S.level, spec.say);
  paintBack();
}
function play() {
  S.level = S.practice || 1;
  S.caught = [];
  S.perfects = 0;
  bits = [];
  words = null;
  tweens = [];
  hud();
  setLevel();
  Sound.wake();
  Sound.start();
  getReady();
}
/* The belt runs for a moment before the claw can drop, so a fast tap can't skip what the level does */
const READY_MS = 1100;
async function getReady() {
  S.mode = 'ready';
  button('Ready...', true);
  Sound.music(S.level);
  Sound.ready();
  const belt = S.belt, to = restY();
  const y = Math.min(H * 0.45, beltY() - 100); // clear of the orbs
  words = { str: 'Ready...', color: '#fff', size: 50, y, alpha: 1 };
  await tween(READY_MS, (t) => (claw.y = to - 46 * (1 - t) ** 2));
  if (S.mode !== 'ready' || S.belt !== belt) return; // the level was started over
  S.mode = 'aim';
  button('Drop');
  Sound.go();
  const go = (words = { str: 'GO!', color: '#ffd23c', size: 50, y, alpha: 1 });
  await tween(160, (t) => (go.size = 50 + 26 * t), 'back');
  await wait(240);
  await tween(180, (t) => (go.alpha = 1 - t));
  if (words === go) words = null;
}
const grip = (r) => 6 - (31 - r) * 1.3; // how far the arms close around an orb

async function drop(late) {
  if (S.mode !== 'aim') return;
  S.mode = 'busy';
  button('Drop', true);
  const { r, gold } = S.belt.spec, mid = WIDTH / 2, down = orbY(), up = restY();
  const colors = gold ? ['#ffd23c', '#fff', '#ff9d2e'] : ['#ff5a7a', '#ffd23c', '#3a9bff', '#fff'];
  Sound.music(0);
  if (late) shout('Time’s up!', '#fff', 300, 40);
  Sound.drop();
  // the belt keeps rolling while the claw falls, so what counts is the orb under it when it lands
  S.belt.drop();
  await tween(FALL * 1000, (t) => (claw.y = up + (down - up) * t));
  const got = judge(S.belt);
  S.belt.landed();
  if (got.hit) held = { k: got.orb.k, toy: toyOf(got.orb.k), x: mid + got.orb.x, y: down, turn: 0 };
  Sound.clamp();
  shakeFor = 0.18;
  await tween(150, (t) => (claw.spread = 26 + (grip(r) - 26) * t), 'out');

  if (got.hit) {
    const { x: x0, toy } = held;
    claw.face = 'happy';
    Sound.lift();
    // the claw pulls the orb to its middle on the way up
    const top = Math.max(up + 6, H * 0.3);
    await tween(700, (t) => {
      claw.y = held.y = down + (top - down) * t;
      held.x = x0 + (mid - x0) * Math.min(1, t * 2);
      held.turn = Math.sin(t * 9) * 0.07 * (1 - t);
    }, 'both');
    held.gone = true;
    prize = { toy, x: mid, y: top, size: 40, glow: 0, spin: 0 };
    confetti(mid, top, gold ? 70 : 30, colors);
    Sound.pop(S.level);
    if (got.perfect) {
      S.perfects++;
      Sound.perfect();
    }
    if (gold) Sound.gold();
    claw.spread = 26;
    hud();
    const size = Math.min(gold ? 170 : 124, H * 0.36), y = Math.max(H * 0.42 - (gold ? 20 : 0), size / 2 + 12);
    words = { str: gold ? (toy === 'eevee' ? 'You got Eevee!' : 'You got Sydney!') : got.perfect ? 'Dead center!' : 'Got it!', color: gold || got.perfect ? '#ffd23c' : '#fff', size: 42, y: Math.min(H - 60, y + size / 2 + 34), alpha: 1 };
    tween(320, (t) => (claw.y = top + (up - top) * t), 'out');
    await tween(340, (t) => {
      prize.size = 40 + (size - 40) * t;
      prize.y = top + (y - top) * t;
      prize.glow = Math.min(0.55, Math.max(0, t) * 0.55);
    }, 'back');
    await tween(gold ? 1300 : 520, (t) => (prize.spin = t * (gold ? 0.9 : 0.35)));
    words = null;
    const spot = binSpot(S.caught.length), p0 = { ...prize };
    await tween(330, (t) => {
      prize.x = p0.x + (spot.x - p0.x) * t;
      prize.y = p0.y + (spot.y - p0.y) * t - Math.sin(t * Math.PI) * 26;
      prize.size = p0.size + (46 - p0.size) * t;
      prize.turn = spot.turn * t;
      prize.glow = 0;
    }, 'in');
    Sound.land();
    S.caught.push(toy);
    S.level++;
    setLevel();
    getReady();
    return;
  }

  // one miss ends the run
  claw.face = 'sad';
  let said;
  if (got.touch) {
    // it had an edge: the orb gets tugged up, slips out and rides away on the belt
    const { k, x } = got.orb, side = Math.sign(x) || 1, rise = 24 + got.cover * 90;
    held = { k, toy: toyOf(k), x: mid + x, y: down, turn: 0 };
    const ride = () => (held.x = mid + S.belt.at(k));
    Sound.slip();
    said = shout(got.cover > 0.4 ? 'So close!' : 'It slipped!', '#fff', 800);
    tween(620, (t) => (claw.y = down + (up - down) * t), 'out');
    await tween(230, (t) => {
      held.y = down - rise * t;
      held.turn = side * 0.3 * t;
      ride();
    }, 'out');
    claw.spread = 26;
    await tween(480, (t) => {
      held.y = down - rise + rise * t;
      held.turn = side * 0.3 * (1 - t);
      ride();
    }, 'bounce');
    held = null;
    Sound.clamp();
  } else {
    Sound.miss();
    said = shout('Missed!', '#fff', 700);
    await tween(600, (t) => (claw.y = down + (up - down) * t), 'out');
  }
  await said;
  finish();
}

function finish() {
  S.mode = 'over';
  Sound.over();
  const fresh = !S.practice && S.level > best;
  if (fresh) {
    best = S.level;
    store.set('best', best);
  }
  hud();
  button('Play');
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
  onClose = close;
  mustWait = performance.now() + 450; // so a late tap on Drop can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() {
  $('over').hidden = true;
  $('over').innerHTML = '';
  onClose = null;
}
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  const n = S.caught.length;
  open(
    `<h2>You reached level</h2><p class="num">${S.level}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${n} plushie${n === 1 ? '' : 's'} won, ${S.perfects} dead center${S.practice || !best ? '' : `. Your best is level ${best}`}.</p>
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
    again,
  );
  on('again', again);
  on('start', toStart);
  on('list', () => showBoard(() => showResult(fresh, saved)));
  if ($('save'))
    $('save').onsubmit = async (e) => {
      e.preventDefault();
      const name = board.clean($('name').value), btn = $('save').querySelector('button');
      if (btn.disabled) return;
      const tell = (t) => { $('oops').hidden = false; $('oops').textContent = t; };
      if (!name) return tell('Type a name first.');
      btn.disabled = true;
      try {
        await board.post(name, S.level);
        showBoard(() => showResult(fresh, true), { name, score: S.level });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() {
  shut();
  play();
}
/* Back to the screen the game opens with */
function toStart() {
  shut();
  Object.assign(S, { mode: 'home', level: 1, caught: [], perfects: 0 });
  bits = [];
  tweens = [];
  setLevel();
  S.belt.mix = 0;
  sign(...WELCOME);
  hud();
  button('Play');
  run();
}
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on('again', again); on('start', toStart); } // after saving a run
  else on('ok', backTo);
  const list = $('rows');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    $('msg').textContent = rows.length ? (board.online ? 'Highest level reached' : 'Highest level reached on this device') : 'No scores yet. Be the first!';
    // equal scores keep the older one first, so the run just saved is the last match
    const same = (r) => mine && r.score === mine.score && r.name.toLowerCase() === mine.name.toLowerCase();
    const mineAt = rows.map(same).lastIndexOf(true);
    if (mine && mineAt < 0) {
      const own = rows.filter((r) => r.name.toLowerCase() === mine.name.toLowerCase()).length;
      $('msg').textContent += own >= 5 ? '. You already have 5 runs as good or better.' : `. This run didn’t make the top ${rows.length}.`;
    }
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === mineAt) li.className = 'me';
      for (const t of [i + 1, r.name, 'Level ' + r.score]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) $('msg').textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
/* Looking at a card mid-run pauses it. The level starts over afterwards, so a pause can't be used to line up a grab. */
function pause(show) {
  if (S.mode === 'busy' || S.mode === 'load' || isOpen()) return;
  S.paused = true;
  Sound.music(0);
  show(resume);
}
function resume() {
  shut();
  S.paused = false;
  if (S.mode === 'aim' || S.mode === 'ready') {
    tweens = [];
    setLevel();
    getReady();
  }
  run();
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Grab one orb to go up a level. One miss and it’s game over. Your score is the level you were on.</p>
     <p><b>Controls</b>Tap Drop, tap the glass or press Space, and the claw falls straight down.</p>
     <p><b>Drop early</b>The orbs keep rolling while the claw falls, so let go a little before one gets there. If you only get an edge, it slips out.</p>
     <p><b>Watch the belt first</b>Each level moves the orbs in a trickier way. Take a moment to see how, but drop before the bar at the top runs out, or the claw drops by itself.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  on('ok', close);
}
function showPaused(close) {
  open('<h2>Paused</h2><p>This level starts over when you come back.</p><button id="ok" class="main">Keep going</button>' + ALL_GAMES, close);
  on('ok', close);
}

/* ---------- input ---------- */
function press() {
  if (isOpen()) return;
  if (S.mode === 'aim') drop();
  else if (S.mode === 'busy' && prize && !S.belt.spec.gold) rush = 2.2; // already won, so a tap hurries things along
  else if (S.mode === 'home' || S.mode === 'over') play();
}
for (const id of ['drop', 'glass'])
  $(id).addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    // on the start screen only the button starts a run
    if (id === 'drop' || S.mode !== 'home') press();
  });
$('drop').addEventListener('click', (e) => e.detail === 0 && press()); // for screen readers and switches
addEventListener('keydown', (e) => {
  if (e.repeat && (e.key === ' ' || e.key === 'Enter')) return e.preventDefault();
  const typing = e.target.tagName === 'INPUT';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if ((e.key === ' ' || e.key === 'Enter') && !typing && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      $('over').querySelector('.main')?.click();
    }
    return;
  }
  if (e.key !== ' ' && e.key !== 'Enter') return;
  if (e.target.closest?.('nav')) return;
  e.preventDefault();
  press();
});
$('scores').onclick = () => pause(showBoard);
$('help').onclick = () => pause(showHelp);
function setMute(m) {
  Sound.muted = m;
  store.set('mute', m);
  $('waves').style.opacity = m ? 0 : 1;
  $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => setMute(!Sound.muted);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
    Sound.sleep();
    if (S.mode === 'aim' || S.mode === 'ready') pause(showPaused);
  } else {
    Sound.wake();
    run();
  }
});
new ResizeObserver(resize).observe($('glass'));
function readHash() {
  const m = /^#level-(\d{1,3})$/.exec(location.hash);
  S.practice = m ? Math.max(1, +m[1]) : 0;
}
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
(async () => {
  setMute(store.get('mute', false));
  readHash();
  hud();
  S.belt = makeBelt(levelSpec(1));
  S.belt.mix = 0;
  await Promise.all([loadArt(), document.fonts?.load('40px Sniglet').catch(() => {})]);
  S.mode = 'home';
  resize();
  run();
})();
