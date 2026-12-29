/* Nobody's Home: the game itself. Rules and odds are in engine.js, the 3D halls in house.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-nobodys-home-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-nobodys-home-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('nobodys-home'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const S = {
  mode: 'warn', // warn, home, in (inside the house), over
  level: 1, points: 0, bag: [], caught: false, spot: 1, safeWay: '',
  practice: 0, // a run started from a #level-8 link: its score isn't kept
};
let best = store.get('best', 0), muted = store.get('mute', false), ac = null, choose = null, held = false, busy = false;

/* ---------- sound and the 3D view ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden) ac.resume(); } catch {} };
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const sfx = HouseSound(() => ac, () => muted || document.hidden), view = House($('house'), sfx, calm);
document.addEventListener('visibilitychange', () => { hurry(false); if (document.hidden) ac?.suspend(); else { ac?.resume(); sfx.mute(); stir(); } });
/* Left alone at a fork or on the title, the picture stops moving to save battery. house.js looks at `resting`. */
let resting = false, restTimer = 0;
function stir() {
  clearTimeout(restTimer);
  restTimer = setTimeout(() => { resting = true; }, 30000);
  if (resting) { resting = false; dispatchEvent(new Event('wakeup')); }
}
for (const e of ['pointerdown', 'pointermove', 'keydown', 'resize']) addEventListener(e, stir, { passive: true });

/* ---------- small pieces ---------- */
const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const mode = (m) => { S.mode = m; for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); };
const picture = (l) => `<i class="loot" style="background-image:url(${TEX.sheet});background-position:${((l.pic % 4) / 3) * 100}% ${((l.pic >> 2) / 3) * 100}%"></i>`;
const move = (el, frames, opt) => (calm ? Promise.resolve() : el.animate(frames, opt).finished.catch(() => {}));
const nod = (el) => move(el, [{ transform: 'none' }, { transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 320 });
function hud() { $('level').textContent = 'Level ' + S.level; $('points').textContent = plural(S.points, 'point'); }
function cry(text, red, ms = 1500) {
  const el = $('cry');
  el.textContent = text; el.className = red ? 'red' : '';
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0, transform: calm ? 'none' : 'scale(1.5)' }, { opacity: 1, transform: 'none', offset: 0.18 }, { opacity: 1, transform: 'none', offset: 0.65 }, { opacity: 0, transform: 'none' }], { duration: ms });
}
/* Holding down walks faster. The scares keep their own time. */
function hurry(on) { held = on && S.mode === 'in'; view.pace(held ? 2.4 : 1); if (held) { $('hint').classList.remove('on'); store.set('hurried', true); } }

/* ---------- a run ---------- */
const themeOf = (level) => (level <= 3 ? 0 : level <= 7 ? 1 : level <= 12 ? 2 : Math.floor(level / 3) % 3);
async function play() {
  if (busy) return;
  busy = true;
  document.activeElement?.blur();
  Object.assign(S, { level: S.practice || 1, points: 0, bag: [], caught: false, safeWay: '' });
  mode('in'); hud(); wakeSound(); stir();
  $('ask').innerHTML = '';
  let here = firstHall(), next = fork(S.level);
  const spec = () => ({ loot: here.loot.map((l) => l.pic), scare: here.scare, theme: themeOf(S.level), ways: Object.keys(next) });
  sfx.stop();
  await view.open(spec());
  if (!store.get('hurried', false)) { $('hint').classList.add('on'); setTimeout(() => $('hint').classList.remove('on'), 6000); }
  for (;;) {
    await view.toTable((n) => pickUp(here.loot[n]));
    await view.toFork();
    const way = await pickWay(Object.keys(next));
    if (way === 'run') break;
    if (next[way].ghost) {
      S.caught = true;
      S.safeWay = Object.keys(next).find((w) => !next[w].ghost) || '';
      await view.caught(way);
      break;
    }
    const last = here.scare;
    here = next[way];
    S.level++;
    next = fork(S.level, last);
    await view.take(way, spec());
    hud(); nod($('level')); cry('Level ' + S.level, false, 1300);
  }
  if (S.caught) { sfx.stop(); await wait(900); }
  else {
    cry('Run!', true, 1900);
    await view.escape(themeOf(S.level), S.level >= 6); // from this deep, she comes after you. You still make it
    await wait(500);
    sfx.stop();
  }
  finish();
}
/* Lift a treasure into the light, name it, and put it in the bag */
async function pickUp(l) {
  const el = $('find');
  S.points += l.points; S.bag.push(l);
  el.innerHTML = `${picture(l)}<b>${l.name}</b><strong>${plural(l.points, 'point')}</strong>`;
  el.style.opacity = 1;
  await move(el, [{ opacity: 0, transform: 'translateY(60px) scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
  await wait(l.points >= 180 ? 1500 : held ? 250 : 800);
  const a = el.firstChild.getBoundingClientRect(), b = $('points').getBoundingClientRect();
  for (const t of el.querySelectorAll('b,strong')) t.style.opacity = 0;
  await move(el.firstChild, [{ transform: 'none' }, { transform: `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.y - a.y - a.height / 2}px) scale(.12)`, opacity: 0.5 }], { duration: 360, easing: 'ease-in' });
  el.style.opacity = 0; el.innerHTML = '';
  hud(); nod($('points'));
}
const ARROW = { left: 'M26 16H7M14 8l-8 8 8 8', straight: 'M16 26V7M8 14l8-8 8 8', right: 'M6 16h19M18 8l8 8-8 8' };
const NAMES = { left: 'Left', straight: 'Straight', right: 'Right' };
function pickWay(ways) {
  const ask = $('ask'); // the odds are never shown: finding them out is part of the game
  ask.innerHTML = `<p id="which">Which way?</p>
    ${S.level > 1 ? `<p class="note">If she catches you, you drop to level ${caughtLevel(S.level)}.</p>` : ''}
    <div class="ways">${Object.keys(ARROW).map((w) => (ways.includes(w) ? `<button data-w="${w}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${ARROW[w]}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>${NAMES[w]}</button>` : '<span></span>')).join('')}</div>
    <button class="flee" data-w="run">Run out and keep level ${S.level}</button>`;
  hurry(false);
  ask.classList.add('on');
  view.idle(true); view.glance(ways); stir();
  const since = performance.now();
  return new Promise((done) => {
    choose = (w) => { // the short wait is so that a tap meant for the walk can't pick a way
      if (performance.now() - since < 400 || (!ways.includes(w) && w !== 'run')) return;
      choose = null;
      ask.classList.remove('on');
      document.activeElement?.blur();
      view.idle(false);
      done(w);
    };
  });
}
function finish() {
  S.spot = S.caught ? caughtLevel(S.level) : S.level;
  const fresh = !S.practice && S.spot > best;
  if (fresh) store.set('best', (best = S.spot));
  hurry(false);
  mode('over');
  busy = false;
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
  mustWait = performance.now() + 450; // so a late tap can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  const bag = [...S.bag].sort((a, b) => b.points - a.points), shown = bag.slice(0, 12);
  open(
    `<h2 class="${S.caught ? 'red' : ''}">${S.caught ? 'She caught you' : 'You got out'}</h2>
     <p>${S.caught ? `You made it to level ${S.level}. Getting caught cuts that in half.` : 'You keep every level.'}</p>
     <p class="num">${S.caught ? `<s aria-label="Level ${S.level}">${S.level}</s>` : ''}<span aria-label="Level ${S.spot}">${S.spot}</span></p>
     <p class="pts">Level ${S.spot}, ${plural(S.points, 'point')}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     ${shown.length ? `<div class="bag" role="img" aria-label="${plural(bag.length, 'item')} in your bag">${shown.map(picture).join('')}</div>${bag.length > 12 ? `<p class="note">and ${bag.length - 12} more</p>` : ''}` : ''}
     ${S.caught && S.safeWay ? `<p class="note">${NAMES[S.safeWay]} was safe.</p>` : ''}
     ${fresh || S.practice || !best ? '' : `<p class="note">Your best is level ${best}.</p>`}
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !S.points ? '<p class="note">Find an item to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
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
        await board.post(name, S.points, S.spot);
        if (btn.isConnected) showBoard(() => showResult(fresh, true), { name, score: S.points, level: S.spot });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() { shut(); play(); }
/* The screen the game opens with */
function welcome() {
  mode('home');
  $('record').textContent = best ? `Your best: level ${best}` : 'How deep will you go?';
  stir();
  view.title();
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
    list.hidden = !rows.length;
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
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: plural(r.score, 'point') }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Get as deep into the house as you dare, then get out. Each turn you survive is one more level.</p>
     <p><b>Controls</b>Tap a way at every fork, or run out. Hold down anywhere to walk faster. On a keyboard, the arrow keys turn, the down arrow runs out and Space hurries.</p>
     <p><b>Know when to run</b>A ghost is somewhere in here, and the deeper you go, the more likely she is waiting around the corner. Run out and you keep every level. If she catches you, your levels are cut in half.</p>
     <p><b>Treasure</b>Items are worth points, and you keep them either way. The leaderboard goes by level, and points break ties.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  on('ok', close);
}

/* ---------- input ---------- */
$('go').onclick = play;
$('ask').onclick = (e) => { const b = e.target.closest('[data-w]'); if (b) choose?.(b.dataset.w); };
$('house').addEventListener('pointerdown', (e) => { if (!e.button && !choose && !e.target.closest('button')) hurry(true); });
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, () => held && hurry(false));
addEventListener('contextmenu', (e) => { if (S.mode === 'in') e.preventDefault(); });
addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') held && hurry(false); });
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (S.mode === 'warn') return;
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (hit && e.target.closest?.('button,a')) { if (e.repeat) e.preventDefault(); return; }
  if (S.mode === 'in') {
    const w = { ArrowLeft: 'left', ArrowUp: 'straight', ArrowRight: 'right', ArrowDown: 'run' }[e.key];
    if (w || hit) e.preventDefault();
    if (e.repeat) return;
    if (choose) { if (w) choose(w); } else if (hit) hurry(true);
  } else if (hit && !e.repeat) { e.preventDefault(); play(); }
});
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(shut); };
$('scores').onclick = () => look(showBoard);
$('help').onclick = () => look(showHelp);
function setMute(m) {
  muted = m;
  store.set('mute', m);
  sfx.mute();
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14');
  $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => setMute(!muted);
function readHash() {
  const m = /^#level-(\d{1,3})$/.exec(location.hash);
  S.practice = m ? Math.max(1, +m[1]) : 0;
}
addEventListener('hashchange', readHash);

/* ---------- start: the warning comes first, every time ---------- */
setMute(muted);
readHash();
if (ALL_GAMES) $('warn').firstElementChild.append(Object.assign(document.createElement('a'), { href: '../', textContent: 'Not for you? Back to all games' }));
$('enter').disabled = false; // it says Loading until every file has arrived
$('enter').textContent = 'I understand, let me in';
$('enter').onclick = () => { $('warn').remove(); welcome(); };
