/* Showdown: the game itself. Rules and tuning are in engine.js, the drawings in people.js and scene.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-showdown-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-showdown-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('showdown'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const S = {
  mode: 'home', // home, stare (meeting the rival), wait (don't shoot yet), draw (shoot!), shown (how it went), over
  level: 1, points: 0, warned: 0, spec: null, shownAt: 0, mine: null, won: false, early: false, fastest: 0,
  practice: 0, // a run started from a #level-12 link: its score isn't kept
};
let best = store.get('best', 0), quick = store.get('quick', 0), timers = [], raf = 0, play3 = 0, guard = 0, lastTrick = '';
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function hush() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); Sound.heart(false); }

/* ---------- the picture ---------- */
const pose = { aim: 0, fall: 0, twitch: 0 };
const crowdNow = () => (S.mode === 'home' ? 9 : crowdSize(S.level));
let drawn = '';
const palette = () => HOURS[hourOf(S.level)];
function canvas(id, w, h, dpr) {
  const c = $(id), g = c.getContext('2d');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}
/* Everything that stays still. Skipped when nothing about it changed. */
function paint(force) {
  const W = $('stage').clientWidth, H = $('stage').clientHeight, pal = palette(), n = crowdNow(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!W || !H) return;
  const size = `${W} ${H} ${dpr} ${hourOf(S.level)}`, all = size + ' ' + n;
  if (all === drawn && !force) return;
  const same = !force && drawn.startsWith(size + ' ');
  drawn = all;
  setView(W, H);
  if (!same) {
    drawTown(canvas('town', W, H, dpr), pal);
    const g = canvas('gun', H * 0.36, H * 0.36, dpr); g.scale(H * 0.0012, H * 0.0012); drawGun(g, pal);
    $('gun').style.left = W / 2 - H * 0.09 + 'px';
    Object.assign($('smoke').style, { left: W / 2 + H * 0.045 + 'px', top: H * 0.7 + 'px' });
    $('weed').style.top = H * 0.86 + 'px';
  }
  const layers = ['crowd1', 'crowd2'].map((id) => canvas(id, W, H * 0.88, dpr));
  drawCrowd(layers, n, pal);
  rival();
}
function rival() {
  const { W, H, f } = View, u = f / FAR / 100, dpr = Math.min(2, devicePixelRatio || 1), w = 480 * u, h = 330 * u, feet = P(0, 0, FAR);
  const c = $('rival'), g = c.width === Math.round(w * dpr) ? c.getContext('2d') : canvas('rival', w, h, dpr);
  c.style.left = W / 2 - 200 * u + 'px'; c.style.top = feet[1] - 225 * u + 'px';
  g.setTransform(dpr * u, 0, 0, dpr * u, dpr * u * 200, dpr * u * 225);
  g.clearRect(-200, -225, 480, 330);
  const pal = palette();
  drawRival(g, rivalOf(S.level), pal.light, pose);
  g.globalCompositeOperation = 'destination-over'; // his long shadow, reaching toward you
  g.globalAlpha = 0.45 * (1 - pose.fall);
  fill(g, '#140805', 'M-26-2L26-2L74 72Q80 96 60 98H22Q8 90 2 76Z');
  g.globalAlpha = 0.4; oval(g, '#140805', pose.fall * 80, 3, 34 + pose.fall * 70, 7);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
/* Moves the rival from one pose to another, and only draws while he moves */
function move(to, ms, ease = (t) => t) {
  cancelAnimationFrame(play3);
  const from = { ...pose }, t0 = performance.now();
  const step = () => {
    const t = Math.min(1, (performance.now() - t0) / ms);
    for (const k in to) pose[k] = from[k] + (to[k] - from[k]) * ease(t);
    rival();
    if (t < 1) play3 = requestAnimationFrame(step);
  };
  step();
}
function flash() { // the light at the end of his barrel
  const { f } = View, g = $('rival').getContext('2d'), u = (f / FAR) * 0.01, dpr = Math.min(2, devicePixelRatio || 1);
  g.setTransform(dpr * u, 0, 0, dpr * u, dpr * u * 200, dpr * u * 225);
  const s = g.createRadialGradient(-15, -146, 0, -15, -146, 52);
  s.addColorStop(0, '#fff'); s.addColorStop(0.25, '#ffe9a0'); s.addColorStop(0.5, 'rgba(255,150,50,.7)'); s.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = s; g.fillRect(-80, -210, 130, 130);
}
const look3 = (...on) => { for (const c of ['home', 'live', 'fired', 'dead', 'over']) document.body.classList.toggle(c, on.includes(c)); };
function say(text, label) { $('say').textContent = text; $('say').hidden = !text; $('go').hidden = !label; if (label) $('go').textContent = label; }
const people = (n) => (n === 1 ? '1 person watching' : n + ' watching');
function hud() {
  $('level').textContent = 'Level ' + S.level;
  $('watch').textContent = people(crowdSize(S.level));
  $('score').textContent = S.points.toLocaleString('en') + (S.points === 1 ? ' point' : ' points');
}
function clean() {
  hush(); cancelAnimationFrame(play3); Tricks.clear();
  $('call').classList.remove('now'); $('verdict').hidden = true; $('stare').hidden = true;
  $('crowd1').classList.remove('cheer'); $('crowd2').classList.remove('cheer'); $('weed').classList.remove('roll');
  Object.assign(pose, { aim: 0, fall: 0, twitch: 0 });
}

/* ---------- the duel ---------- */
function play() {
  Object.assign(S, { level: S.practice || 1, points: 0, warned: 0, fastest: 0 });
  Sound.wake();
  stare();
}
/* Meet the rival. Nothing starts until you say you're ready. */
function stare(note) {
  clean();
  S.mode = 'stare'; S.early = S.lost = false;
  S.spec = duelSpec(S.level);
  look3();
  hud(); paint(); rival();
  const L = rivalOf(S.level), g = $('eyes').getContext('2d');
  $('eyes').width = 1350; $('eyes').height = 450; g.scale(1.5, 1.5);
  drawStare(g, L, palette());
  $('who').textContent = L.name;
  $('fast').textContent = `Shoots in about ${(rivalSpeed(S.level) / 1000).toFixed(2)} s`;
  $('stare').hidden = false;
  say(note || (S.level === 1 ? 'Wait for DRAW!! Then tap or click anywhere.' : S.level === TRICKS.from ? 'The town gets restless from here. Only DRAW!! counts.' : S.warned ? 'You’ve had your warning. Don’t draw early.' : ''), 'I’m ready');
  if (S.level === 1 || hourOf(S.level) !== hourOf(S.level - 1)) Sound.theme(); else Sound.step();
  Sound.breeze(true);
}
function wait() {
  S.mode = 'wait';
  S.mine = null;
  guard = performance.now() + 350; // so a double tap on the button isn't a shot
  $('stare').hidden = true;
  look3('live');
  say('Wait for it…');
  Sound.bell(); Sound.heart(true); Sound.murmur(crowdSize(S.level));
  if (Math.random() < 0.4) later(() => $('weed').classList.add('roll'), 300 + Math.random() * 900);
  let kinds = [];
  for (const t of trickTimes(S.level, S.spec.wait)) {
    if (!kinds.length) kinds = Tricks.kinds.filter((k) => k !== lastTrick).sort(() => Math.random() - 0.5);
    const kind = (lastTrick = kinds.pop());
    later(() => Tricks.run(kind), t);
  }
  // his fingers move now and then. It tells you nothing.
  const fidget = () => { move({ twitch: 3 }, 90); later(() => move({ twitch: 0 }, 160), 130); later(fidget, 900 + Math.random() * 2200); };
  later(fidget, 500 + Math.random() * 1500);
  const at = performance.now() + S.spec.wait;
  later(() => { // the last stretch goes frame by frame
    const near = () => (performance.now() >= at ? call() : (raf = requestAnimationFrame(near)));
    near();
  }, S.spec.wait - 60);
}
function call() {
  hush(); cancelAnimationFrame(play3);
  S.mode = 'draw';
  S.shownAt = Infinity;
  $('call').classList.add('now');
  Sound.draw();
  // the word is on the screen by the next frame, and that's when the clock starts
  raf = requestAnimationFrame((t) => {
    S.shownAt = t;
    const left = t + S.spec.rival - performance.now();
    later(() => move({ aim: 1, twitch: 0 }, 110), Math.max(0, left - 90));
    // a tap made just in time may still be on its way, so he holds off a moment
    later(() => shotBy(null), left + 45);
  });
}
/* You pulled the trigger at this moment */
function shoot(at) {
  if (S.mode === 'wait') { if (at > guard) early(); return; }
  if (S.mode === 'draw') {
    if (S.lost && S.mine !== null) return; // one late shot is enough
    const ms = Math.round(at - S.shownAt);
    if (ms < RULES.human) return early(ms > 0);
    if (ms <= S.spec.rival) shotBy(ms);
    else { S.mine = ms; if (!S.lost) shotBy(null); else fire(true); } // too late, but your time still counts for the record
  }
}
function fire(wide) { look3('live', 'fired', ...(document.body.classList.contains('dead') ? ['dead'] : [])); Sound.shot(0, 0.9); if (wide) Sound.wide(); }
function shotBy(ms) {
  say('');
  hush(); cancelAnimationFrame(play3);
  const n = crowdSize(S.level);
  $('call').classList.remove('now');
  if (ms !== null) {
    S.mode = 'shown'; S.won = true; S.mine = ms;
    fire();
    move({ fall: 1, aim: 0.4 }, 850, (t) => t * t * (2 - t));
    later(Sound.fall, 620);
    later(() => { Sound.cheer(n); $('crowd1').classList.add('cheer'); $('crowd2').classList.add('cheer'); }, 500);
    S.points += pointsFor(ms);
    if (!S.fastest || ms < S.fastest) S.fastest = ms;
    if (!S.practice && (!quick || ms < quick)) store.set('quick', (quick = ms));
    later(verdict, 950);
  } else {
    S.lost = true; S.won = false;
    pose.aim = 1; rival(); flash();
    Sound.shot(); Sound.gasp(n);
    later(rival, 90);
    // you go down, but a late shot is still timed
    look3('live', 'dead');
    later(() => { S.mode = 'shown'; S.lost = false; Sound.fall(); verdict(); }, 1000);
  }
}
/* Drew before the word */
function early(guess) {
  hush(); cancelAnimationFrame(play3);
  S.mode = 'shown'; S.won = false; S.early = true;
  $('call').classList.remove('now');
  const last = S.warned >= RULES.warnings;
  fire(true); Sound.gasp(crowdSize(S.level));
  Object.assign(pose, { aim: 0, twitch: 0 }); rival();
  const how = guess ? 'Faster than anyone can react. That was a guess.' : 'You drew before the word.';
  if (!last) {
    S.warned++;
    say('');
    later(() => { stare(`${how} That’s your one warning.`); }, 1300);
  } else {
    later(() => { move({ aim: 1 }, 110); }, 450);
    later(() => { pose.aim = 1; rival(); flash(); Sound.shot(); look3('dead'); }, 600);
    later(() => { rival(); }, 700);
    later(() => { Sound.fall(); verdict(how); }, 1600);
  }
}
/* Both times, each on its own side: the rival's up the street, yours down here */
function verdict(how) {
  const r = S.spec.rival, L = rivalOf(S.level), put = (id, name, text, won) => { $(id).querySelector('span').textContent = name; $(id).querySelector('b').textContent = text; $(id).classList.toggle('won', won); };
  put('his', L.name, S.early ? 'Waited' : secs(r) + ' s', !S.won);
  put('mine', 'You', S.early ? 'Too early' : S.mine === null ? 'No shot' : secs(S.mine) + ' s', S.won);
  $('what').textContent = S.won ? 'You win' : 'You lose';
  $('by').textContent = S.early ? '' : S.mine === null ? 'You never got a shot off' : S.won ? (S.mine === r ? 'By a hair' : `${secs(r - S.mine)} s faster`) : `${secs(S.mine - r)} s too slow`;
  $('verdict').hidden = false;
  guard = performance.now() + 450;
  if (S.won) {
    Sound.win();
    $('score').textContent = S.points.toLocaleString('en') + ' points';
    say(`${pointsFor(S.mine)} points. ${crowdSize(S.level + 1)} people will watch the next one.`, 'Next duel');
  } else {
    Sound.lose();
    S.how = how || (S.mine === null ? `${L.name} shot in ${secs(r)} s and you never fired.` : `${L.name} was ${secs(S.mine - r)} s faster.`);
    say(how || '', 'Continue');
  }
}
function next() {
  if (S.won) { S.level++; stare(); }
  else finish();
}
function finish() {
  S.mode = 'over'; S.early = false;
  Sound.breeze(false);
  const fresh = !S.practice && S.level > best;
  if (fresh) store.set('best', (best = S.level));
  $('verdict').hidden = true;
  look3('over', 'dead');
  say('', 'Play');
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
  mustWait = performance.now() + 450; // so a late shot can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  open(
    `<h2>You reached level</h2><p class="num">${S.level}</p><p class="pts">${S.points.toLocaleString('en')} points</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${S.how}${S.fastest ? ` Your fastest shot this run was ${secs(S.fastest)} s.` : ''}${fresh || S.practice || !best ? '' : ` Your best is level ${best}.`}</p>
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !S.points ? '<p class="note">Win a duel to get on the leaderboard.</p>' : saved ? '<p>Score sent.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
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
        await board.post(name, S.points, S.level);
        if (btn.isConnected) showBoard(() => showResult(fresh, true), { name, score: S.points, level: S.level });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with */
function welcome() {
  clean();
  Object.assign(S, { mode: 'home', level: 1, points: 0, early: false, lost: false });
  look3('home');
  $('record').textContent = best ? `Best: level ${best}${quick ? `. Fastest shot: ${secs(quick)} s` : ''}` : '';
  say('Wait for DRAW!! Then shoot first.', 'Play');
  Sound.breeze(false);
  paint(); rival();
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
    msg.textContent = rows.length ? (board.online ? 'Highest level first, then points' : 'Highest level first, on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && r.name.toLowerCase() === mine.name.toLowerCase()) : -1;
    if (mine && mark < 0) {
      const full = rows.filter((r) => r.name.toLowerCase() === mine.name.toLowerCase() && (r.level > mine.level || (r.level === mine.level && r.score >= mine.score))).length >= 5;
      msg.textContent = full ? `${mine.name} already has 5 better runs here.` : `Level ${mine.level} didn’t make the top 20 this time.`;
    }
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, 'Level ' + r.level]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: r.score.toLocaleString('en') + ' points' }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Outdraw as many rivals as you can. Each one is faster than the last, and one lost duel ends the run.</p>
     <p><b>Controls</b>Wait for DRAW!! in the middle of the screen, then tap, click or press Space.</p>
     <p><b>Don’t guess</b>Draw before the word and you get one warning. The second time, you lose.</p>
     <p><b>Watch the middle</b>From level ${TRICKS.from}, things happen in town to make you jump. Hold your fire. Only DRAW!! counts.</p>
     <p><b>Points</b>Faster shots earn more: 1,000 less your time in thousandths of a second. The leaderboard goes by level, and points break ties.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  on('ok', close);
}
/* Opening a card in the middle of a stare-down goes back to meeting the rival, with a new wait */
function look(show) {
  if (isOpen() || S.mode === 'draw' || (S.mode === 'shown' && $('go').hidden)) return;
  if (S.mode === 'wait') stare('You looked away. Ready again?');
  show(shut);
}

/* ---------- input ---------- */
/* The moment of the press itself, not of the frame that notices it */
function moment(e) {
  const now = performance.now();
  return e.timeStamp > 0 && now - e.timeStamp >= 0 && now - e.timeStamp < 500 ? e.timeStamp : now;
}
const live = () => S.mode === 'wait' || S.mode === 'draw';
function press(e) {
  if (isOpen()) return;
  if (live()) return shoot(moment(e));
  if ($('go').hidden || performance.now() < guard) return;
  if (S.mode === 'stare') wait();
  else if (S.mode === 'shown') next();
  else if (S.mode === 'home' || S.mode === 'over') play();
}
addEventListener('pointerdown', (e) => {
  if (e.button || !live() || e.target.closest?.('nav')) return;
  e.preventDefault(); // anywhere on the screen is the trigger
  press(e);
});
let shotAt = 0;
addEventListener('pointerdown', () => { shotAt = live() ? performance.now() : 0; }, true);
$('go').addEventListener('click', (e) => { if (!shotAt || e.detail === 0) press(e); });
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (!hit || e.target.closest?.('nav') && !live()) return;
  e.preventDefault();
  if (!e.repeat) press(e);
});
addEventListener('contextmenu', (e) => live() && e.preventDefault());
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
  // once the word is up there's no ducking out
  if (S.mode === 'wait' || (S.mode === 'draw' && S.shownAt === Infinity)) stare('You looked away. Ready again?');
});
function readHash() {
  const m = /^#level-(\d{1,3})$/.exec(location.hash);
  S.practice = m ? Math.max(1, +m[1]) : 0;
}
addEventListener('hashchange', readHash);

new ResizeObserver(() => paint()).observe($('stage'));

/* ---------- start ---------- */
setMute(store.get('mute', false));
readHash();
welcome();
document.fonts.load('20px Holtwood').then(() => paint(true), () => {}); // the signs in town use it
