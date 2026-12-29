/* On the Dot: the game itself. Rules and tuning are in engine.js, drawings in art.js, sound in sound.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-dot-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-dot-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('on-the-dot'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FADE = 0.9; // seconds the numbers take to fade away

const S = {
  mode: 'home', // home, ready (waiting for Start), run (counting down), shown (how the stop went), over
  level: 1, spec: null, began: 0, beat: 0, dots: 0, late: '',
  practice: 0, // a run started from a #level-12 link: its score isn't kept
};
let best = store.get('best', 0), timer = 0, raf = 0, guard = 0;

/* ---------- what is on screen ---------- */
const mood = (face) => ($('clock').dataset.face = face);
const pose = (name) => { // rock, ring, hop or nothing
  $('clock').classList.remove('rock', 'ring', 'hop');
  if (name) { void $('clock').getBoundingClientRect(); $('clock').classList.add(name); }
};
const lights = (on) => document.body.classList.toggle('night', !on);
function sign(title, say) { $('title').textContent = title; $('say').textContent = say; }
function button(label, off) {
  $('go').textContent = label;
  $('go').disabled = !!off;
  $('go').classList.toggle('stop', label === 'Stop');
}
function hud() { $('best').textContent = best; $('dots').textContent = S.dots; }
/* the bar on the note runs from half a second early to half a second late */
function gauge(margin, off) {
  $('zone').style.width = margin * 200 + '%';
  $('leeway').textContent = `Within ${margin.toFixed(2)} s`;
  $('mark').hidden = off === undefined;
  if (off !== undefined) $('mark').style.left = 50 + Math.max(-1, Math.min(1, off * 2)) * 49 + '%';
}
const clockText = (left, whole) => {
  if (whole) return String(Math.max(0, Math.ceil(left)));
  const n = Math.round(left * 100) / 100 || 0;
  return (n < 0 ? '−' : '') + Math.abs(n).toFixed(2);
};
const secs = (n) => n + (n === 1 ? ' second' : ' seconds');

/* What to warn the player about, newest trick first */
function advice(s) {
  if (s.level === 1) return 'Stop the clock at zero.';
  if (s.sharp) return 'The numbers stay, but you have to be very exact.';
  if (s.level === 2) return `The numbers fade away after ${secs(s.seen)}. Keep counting!`;
  const gone = `Numbers gone after ${secs(s.seen)}.`;
  if (s.level > 15) return `${gone} Trust yourself, not the clock.`;
  if (s.odd) return `${gone} Ignore the ticking after that. It’s wrong.`;
  if (s.whole) return `${gone} No decimals this time.`;
  if (s.sway && !calm.matches) return `${gone} The clock won’t sit still.`;
  return `${gone} Keep counting!`;
}

/* ---------- playing ---------- */
/* Wait for Start. Coming back from a pause lands here too, with the same countdown, so pausing gains nothing. */
function ready(fresh = true) {
  stopClock();
  if (fresh) S.spec = levelSpec(S.level);
  const s = S.spec;
  S.mode = 'ready';
  document.body.dataset.room = Math.floor((S.level - 1) / 5) % 6;
  lights(true); mood('awake'); pose('');
  Digits.color('#ffe9a8'); Digits.fade(1); Digits.show(clockText(s.secs, s.whole));
  sign(`Level ${S.level}: ${s.secs} seconds`, advice(s));
  gauge(s.margin);
  button('Start');
  hud();
}
function play() {
  S.level = S.practice || 1;
  S.dots = 0;
  ready();
}
function start(at) {
  S.mode = 'run';
  S.began = at;
  S.beat = 0;
  guard = at + 350; // so a double tap on Start isn't a stop
  Sound.wake();
  Sound.start();
  pose(S.spec.sway ? 'rock' : '');
  button('Stop');
  tick();
}
function stopClock() {
  cancelAnimationFrame(raf);
  clearTimeout(timer);
}
function tick() {
  if (S.mode !== 'run') return;
  const s = S.spec, t = (performance.now() - S.began) / 1000, gone = t >= s.seen;
  // a stop pressed just now may still be on its way, so the alarm waits a moment longer
  if (t - s.secs > s.margin + 0.06) return stopped(t - s.secs, true);
  const night = document.body.classList.contains('night');
  if (!night && t > s.seen - 0.5) { lights(false); Sound.dark(); }
  if (gone) mood('asleep');
  else Digits.show(clockText(s.secs - t, s.whole));
  Digits.fade(s.seen === Infinity ? 1 : Math.max(0, Math.min(1, (s.seen - t) / FADE)).toFixed(2));
  // it ticks each second while you can see it, then goes quiet, or carries on at the wrong speed
  const beat = gone ? (s.odd ? 1000 + Math.floor((t - s.seen) / s.odd) : S.beat) : Math.floor(t);
  if (beat !== S.beat) {
    S.beat = beat;
    Sound.tick(gone);
    $('clock').classList.remove('tock');
    if (!s.sway) { void $('clock').getBoundingClientRect(); $('clock').classList.add('tock'); }
  }
  // nothing to draw in the dark, so it checks in less often to save battery
  if (gone) timer = setTimeout(tick, 30);
  else raf = requestAnimationFrame(tick);
}
function stopped(error, slept) {
  stopClock();
  const s = S.spec, got = judge(s, error), size = Math.abs(got.off).toFixed(2);
  S.mode = 'shown';
  lights(true);
  Digits.fade(1);
  Digits.show(clockText(-got.off));
  Digits.color(got.ok ? '#7dffb0' : '#ff9d8a');
  gauge(s.margin, got.off);
  const how = got.off ? `${size} s ${got.off < 0 ? 'early' : 'late'}` : 'Exactly zero';
  if (got.ok) {
    Sound.stop();
    mood('happy'); pose('hop');
    if (got.dot) { S.dots++; Sound.dot(); } else Sound.win();
    sign(got.dot ? 'On the dot!' : 'Got it!', `${how}. On to level ${S.level + 1}.`);
    S.level++;
    hud();
    button('Next', true);
    timer = setTimeout(() => ready(), got.dot ? 1900 : 1600);
  } else {
    S.late = slept ? 'You never pressed Stop.' : `${how}. You needed to be within ${s.margin.toFixed(2)} s.`;
    mood('upset'); pose('ring');
    Sound.stop(); Sound.ring();
    sign(slept ? 'Overslept!' : got.close ? 'So close!' : got.off < 0 ? 'Too early!' : 'Too late!', slept ? 'Zero came and went.' : `${how}.`);
    button('Stop', true);
    timer = setTimeout(() => { pose(''); timer = setTimeout(finish, 700); }, 1200);
  }
}
function finish() {
  S.mode = 'over';
  Sound.over();
  const fresh = !S.practice && S.level > best;
  if (fresh) store.set('best', (best = S.level));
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
  mustWait = performance.now() + 450; // so a late tap on Stop can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  open(
    `<h2>You reached level</h2><p class="num">${S.level}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${S.late}${fresh || S.practice || !best ? '' : ` Your best is level ${best}.`}</p>
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : saved ? '<p>Score sent.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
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
        await board.post(name, S.level);
        if (btn.isConnected) showBoard(() => showResult(fresh, true), { name, score: S.level });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with */
const WELCOME = [$('title').textContent, $('say').textContent];
function welcome() {
  stopClock();
  Object.assign(S, { mode: 'home', level: 1, dots: 0 });
  document.body.dataset.room = 0;
  lights(true); mood('awake'); pose('');
  Digits.color('#ffe9a8'); Digits.fade(1); Digits.show('0.00');
  sign(...WELCOME);
  gauge(marginOf(1));
  button('Play');
  hud();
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
    msg.textContent = rows.length ? (board.online ? 'Highest level reached' : 'Highest level reached on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.name.toLowerCase() === mine.name.toLowerCase()) : -1;
    if (mine && mark < 0) {
      const full = rows.filter((r) => r.name.toLowerCase() === mine.name.toLowerCase() && r.score >= mine.score).length >= 5;
      msg.textContent = full ? `${mine.name} already has 5 better runs here.` : `Level ${mine.score} didn’t make the top 20 this time.`;
    }
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, 'Level ' + r.score]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Stop the clock as close to 0.00 as you can. Land in the green zone and you go up a level. One miss ends the run.</p>
     <p><b>Controls</b>Press Start to begin the countdown, then Stop. While it runs you can also tap anywhere or press Space.</p>
     <p><b>Keep counting</b>From level 2 the numbers fade away before zero, and sooner each level. Catch the beat while you can see them, and keep counting in your head.</p>
     <p><b>It gets harder</b>The green zone shrinks as you climb. The bar shows how early or late you were.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  on('ok', close);
}
function showPaused(close) {
  open('<h2>Paused</h2><p>This level starts over when you come back.</p><button id="ok" class="main">Keep going</button>' + ALL_GAMES, close);
  on('ok', close);
}
/* Opening a card while the clock runs puts the level back to its start */
function look(show) {
  if (S.mode === 'shown' || isOpen()) return;
  if (S.mode === 'run') ready(false);
  show(shut);
}

/* ---------- input ---------- */
/* The moment of the press itself, not of the frame that notices it */
function moment(e) {
  const now = performance.now();
  return e.timeStamp > 0 && now - e.timeStamp >= 0 && now - e.timeStamp < 500 ? e.timeStamp : now;
}
function press(e) {
  if (isOpen()) return;
  const at = moment(e);
  if (S.mode === 'run') { if (at > guard) stopped((at - S.began) / 1000 - S.spec.secs); }
  else if (S.mode === 'ready') start(performance.now());
  else if (S.mode === 'home' || S.mode === 'over') play();
}
document.querySelector('main').addEventListener('pointerdown', (e) => {
  if (e.button) return;
  // anywhere stops the clock, but only the button starts it
  if (S.mode === 'run' || e.target === $('go')) { e.preventDefault(); press(e); }
});
$('go').addEventListener('click', (e) => e.detail === 0 && press(e)); // for screen readers and switches
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (!hit || e.target.closest?.('nav') && S.mode !== 'run') return;
  e.preventDefault();
  if (!e.repeat) { $('go').classList.add('down'); press(e); }
});
addEventListener('keyup', () => $('go').classList.remove('down'));
addEventListener('contextmenu', (e) => S.mode === 'run' && e.preventDefault());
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
  if (S.mode === 'run') look(showPaused);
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
