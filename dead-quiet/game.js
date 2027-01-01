/* Dead Quiet: the game itself. Rules and tuning are in engine.js, the pictures in view.js, the clicks in sound.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-dead-quiet-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-dead-quiet-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('dead-quiet');
/* The leaderboard ranks by safes (level), then by score, so the score is what is left of an hour, in tenths of a second */
const HOUR = 36000, toScore = (secs) => Math.max(1, HOUR - Math.round(secs * 10)), fromScore = (s) => (HOUR - s) / 10;
const clockText = (s) => { const t = Math.round(s * 10) / 10; return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; };
const many = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;
let mode = 'home'; // home, live, done (a safe just opened), dying, paused, over
let G = newSafe(1), time = 0, opened = 0, openedAt = 0, ended = 0, practice = 0, eye = false, best = store.get('best', null), touch = matchMedia('(pointer: coarse)').matches, news = 0;
const NEWS = { 1: 'Two numbers. Take your time.', 2: 'Three numbers, and a fake. The lower clink is the real one.', 3: 'It’s raining, and there are more fakes.', 4: 'That’s a loud clock.', 5: 'This lock only clinks one way. Follow the arrow.', 6: 'Someone’s having a party. The guard is extra careful.', 7: 'The guard might turn back.', 10: 'Five numbers.' };

/* ---------- fitting the safe on the page ---------- */
let D = { x: 0, y: 0, r: 1 }, guardW = 1, stageW = 1;
function put(el, x, y, w, h) { Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); }
function fit() {
  const W = $('stage').clientWidth, H = $('stage').clientHeight; if (!W || !H) return; // turned sideways for a moment: keep the last size
  const home = mode === 'home', bars = document.body.classList.contains('eye') ? 46 : 0, flat = H < 430 && W > H * 1.25;
  let w, h, r, d;
  if (flat) {
    h = H - 12 - bars; r = h / 2 - 18; w = Math.min(W - 20, r * 2 + 360); d = { x: w - r - 26, y: h / 2, r };
    const c = w - r * 2 - 66; put($('name'), 22, 0, c, h * 0.55); put($('menu'), 22, h * 0.52, c, h * 0.42); put($('slots'), 22, h * 0.14, c, 66); put($('low'), 22, h * 0.52, c, h * 0.3);
  } else {
    const top = home ? 104 : 92, low = home ? 84 : 62, all = H - 16 - bars, wide = Math.min(W - 16, 620);
    r = Math.max(60, Math.min((wide - 48) / 2, (all - top - low - 22) / 2, 250)); w = Math.min(W - 16, Math.max(r * 2 + 96, 340)); h = Math.min(all, top + low + r * 2 + 44);
    d = { x: w / 2, y: top + (h - top - low) / 2, r };
    put($('name'), 0, 18, w, top - 18); put($('slots'), 0, 24, w, 66); put($('menu'), 0, h - low - 6, w, low - 8); put($('low'), 0, h - low + 2, w, low - 20);
  }
  const x = (W - w) / 2, y = bars + (H - bars - h) * (flat ? 0.5 : 0.42), paint = PAINT[(G.n - 1) % PAINT.length];
  D = d; put($('safe'), x, y, w, h); document.documentElement.style.setProperty('--wall', paint[3]);
  $('name').firstChild.style.fontSize = Math.min(72, (flat ? w - r * 2 - 66 : w - 60) / (flat ? 3.1 : 4.7)) + 'px';
  View.room($('room'), W, H, paint, { x, y, w, h }); View.door($('front'), w, h, paint, d); View.dial($('dial'), r, G.N); View.inside($('inside'), w, h, LOOT[(G.n - 1) % LOOT.length][0]);
  $('dial').style.left = d.x - r + 'px'; $('dial').style.top = d.y - r + 'px';
  $('mark').style.left = d.x + 'px'; $('mark').style.top = d.y - r - 13 + 'px';
  const k = r * 0.68; put($('set'), d.x - k / 2, d.y - k / 2, k, k); $('set').style.fontSize = k * 0.42 + 'px';
  stageW = W; const gh = Math.min(H * 0.86, 620); guardW = gh * 0.54; $('guard').style.width = guardW + 'px'; $('guard').style.height = gh + 'px';
  paintDial(); paintGuard();
}
const paintDial = () => { $('dial').style.transform = `rotate(${(-G.pos * 360) / G.N}deg)`; };
let guardShown = -1;
function paintGuard() {
  const g = G.guard, far = Math.abs(g.x), show = mode !== 'home' && g.on ? between((0.66 - far) / 0.24, 0, 1) : 0;
  if (!show && !guardShown) return; // nothing to move while the corridor is empty
  guardShown = show; $('guard').style.opacity = show; $('guard').style.transform = `translateX(${(stageW / 2 + (g.x * (Math.min(stageW, 700) + guardW)) / 1.25 - guardW / 2).toFixed(1)}px)`;
  if (eye) $('bars').firstElementChild.style.transform = `scaleX(${g.on ? 1 - far : 0})`;
}

/* ---------- a run ---------- */
let raf = 0, then = 0, pend = 0, rattles = 0;
const look = (m) => { mode = m; document.body.classList.toggle('home', m === 'home'); document.body.classList.toggle('live', m !== 'home'); };
function start() {
  time = 0; opened = practice ? practice - 1 : 0; openedAt = 0; eye = false; Sound.wake(); sight(); begin(opened + 1);
}
function begin(n) {
  shut(); look('live'); letGo(); G = newSafe(n, Math.random, mod(G.at, 40)); ended = 0;
  $('safe').classList.remove('open'); $('stage').classList.remove('alarm'); $('guard').className = ''; fit(); hud(); slots();
  Sound.ambience(G.R.room, G.R.loud);
  const b = $('banner'); b.children[0].textContent = 'Safe ' + n; b.children[1].textContent = NEWS[n] || ''; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  hush(); news = rattles = 0; if (n === 1) setTimeout(() => mode === 'live' && G.n === 1 && !G.got && !G.guard.on && tip('Turn slowly and listen. One number clinks.', 5000), 2500);
  go();
}
function go() { cancelAnimationFrame(raf); then = performance.now(); raf = requestAnimationFrame(frame); }
function frame(now) {
  if (mode !== 'live' && mode !== 'done' && mode !== 'dying') return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now;
  if (mode === 'live') {
    time += dt; const at = G.at, d = pend + held(dt); pend = 0;
    if (d) { turn(G, d); paintDial(); }
    step(G, dt); if (G.at !== at) slots(); paintGuard(); react(); if (mode === 'live') hud();
  } else {
    ended += dt;
    if (mode === 'done' && ended > 3.6) begin(G.n + 1);
    else if (mode === 'dying' && ended > 2.3) finish();
  }
}
const coach = () => G.n === 1 && store.get('runs', 0) < 4;
function react() {
  let rattle = false;
  for (const e of G.events) {
    if (e.type === 'tick') {
      if (e.kind !== 'blur' || !rattle) { Sound.click(e.kind, G.R.diff); if (eye) bar(e.kind); } rattle ||= e.kind === 'blur';
      if (e.kind === 'true' && coach() && !(news & 1)) { news |= 1; const got = G.got; setTimeout(() => mode === 'live' && G.got === got && !close(G) && tip('Hear that clink? Go back to it and press Set.', 4500), 700); }
      if (e.kind === 'blur' && !(news & 2) && ++rattles > 5) { news |= 2; tip('Too fast. You can’t hear a clink in all that rattle, and the guard can hear you.', 3200); }
    } else if (e.type === 'foot') Sound.foot(e.d, e.pan);
    else if (e.type === 'walk') { if (coach()) tip('Footsteps. Hold still when they get close.', 3000); }
    else if (e.type === 'near') { if (G.n < 3) tip('Freeze!', 9000, true); }
    else if (e.type === 'past') { $('guard').className = ''; if ($('tip').classList.contains('hot')) hush(); }
    else if (e.type === 'heard') { $('guard').className = 'hm'; if (e.first) Sound.hm(); tip('The guard heard that. Don’t move.', 9000, true); }
    else if (e.type === 'set') { Sound.set(); slots(); buzz(30); }
    else if (e.type === 'wrong') { Sound.wrong(); slots(); buzz([40, 40, 40]); tip(G.strikes === TUNE.tries - 1 ? 'Wrong number. One more and the alarm goes off.' : 'Wrong number, and that was loud.', 2600); }
    else if (e.type === 'open') { mode = 'done'; ended = 0; opened = G.n; openedAt = time; letGo(); hud(); slots(); Sound.ambience(''); Sound.open(); $('banner').classList.remove('on'); $('guard').style.opacity = guardShown = 0; $('safe').classList.add('open'); tip(LOOT[(G.n - 1) % LOOT.length][1], 9000); buzz(60); }
    else if (e.type === 'caught' || e.type === 'alarm') { mode = 'dying'; ended = 0; letGo(); hush(); slots(); $('banner').classList.remove('on'); Sound.ambience(''); Sound[e.type](); if (e.type === 'alarm') $('stage').classList.add('alarm'); else { $('guard').className = 'got'; $('guard').lastElementChild.textContent = '!'; } buzz(200); }
  }
  G.events.length = 0; if (mode !== 'dying') $('guard').lastElementChild.textContent = '?';
}
/* More safes win, then less time */
const better = (a, b) => !b || a.safes > b.safes || (a.safes === b.safes && a.secs < b.secs);
function finish() {
  cancelAnimationFrame(raf); mode = 'over';
  const kept = !practice && !eye, run = { safes: opened, secs: openedAt, how: G.over }, fresh = kept && opened > 0 && better(run, best);
  store.set('runs', store.get('runs', 0) + 1); if (fresh) store.set('best', (best = run));
  showResult(run, fresh, kept);
}
const ARROW = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"${d > 0 ? '' : ' style="transform:scaleX(-1)"'}><path d="M19 16A8 8 0 1 0 6 18M6 11.500V18.500H-.500" transform="translate(1 0)" fill="none" stroke="#e9b44c" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const write = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function hud() {
  if (mode === 'home') { write($('level'), ''); write($('points'), best ? `Best: ${many(best.safes, 'safe')} in ${clockText(best.secs)}` : ''); return; }
  write($('level'), 'Safe ' + G.n); write($('points'), `${practice ? 'Practice ' : ''}${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`);
}
function slots() {
  const box = $('slots'); while (box.children.length > G.R.count) box.lastChild.remove(); while (box.children.length < G.R.count) box.append(document.createElement('span'));
  [...box.children].forEach((s, i) => { s.className = i < G.got ? 'done' : i === G.got ? 'now' : ''; write(s, i < G.got ? String(G.nums[i]) : i === G.got ? String(mod(G.at, G.N)) : ''); });
  const key = `${G.strikes} ${G.got} ${G.n}`; if (slots.key === key) return; slots.key = key;
  $('tries').innerHTML = [0, 1, 2].map((i) => `<i${i < TUNE.tries - G.strikes ? '' : ' class="out"'}></i>`).join(''); $('tries').setAttribute('aria-label', many(TUNE.tries - G.strikes, 'try').replace('trys', 'tries') + ' left');
  const w = G.over ? 0 : wanted(G); $('way').innerHTML = w ? ARROW(w) + (w > 0 ? 'Turn left' : 'Turn right') : '';
}
let tipTimer = 0;
function tip(text, ms, hot = false) { clearTimeout(tipTimer); write($('tip'), text); $('tip').className = hot ? 'on hot' : 'on'; tipTimer = setTimeout(hush, ms); }
function hush() { clearTimeout(tipTimer); $('tip').classList.remove('on'); }
const buzz = (ms) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch {} };
/* With the sound off, clicks and footsteps are drawn as bars, and the run isn't kept */
function sight() { const was = document.body.classList.contains('eye'); if (Sound.muted && mode !== 'home') eye = true; document.body.classList.toggle('eye', Sound.muted); if (was !== Sound.muted) fit(); }
function bar(kind) { const k = G.R.diff, b = document.createElement('u'); b.style.height = { plain: 12, blur: 5, true: 22, fake: 23 + 7 * k }[kind] + 'px'; $('bars').append(b); while ($('bars').children.length > 28) $('bars').children[1].remove(); }

/* ---------- turning the dial ---------- */
let finger = null, wheel = 0;
const keys = new Map(), speed = () => 0.9 / G.R.slow; // numbers per second with a key held: just slow enough to hear
function letGo() { finger = null; keys.clear(); pend = 0; }
function held(dt) {
  let d = 0;
  for (const [k, t] of keys) { const left = t - dt; keys.set(k, left); if (left <= 0) d += (k === 'ArrowRight' || k === 'KeyD' ? 1 : -1) * speed() * dt; }
  return d;
}
function spin(d) { if (mode === 'live') pend += d; else if (mode === 'home') { const at = (G.at = Math.round(G.pos)); G.pos += d; if (Math.round(G.pos) !== at) { G.at = Math.round(G.pos); Sound.click('plain'); } paintDial(); } }
function angle(e) { const r = $('safe').getBoundingClientRect(); return { a: Math.atan2(e.clientY - r.top - D.y, e.clientX - r.left - D.x), q: Math.hypot(e.clientY - r.top - D.y, e.clientX - r.left - D.x) }; }
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || e.button) return;
  if (mode === 'done') { if (ended > 1.3) begin(G.n + 1); return; }
  if (finger || (mode !== 'live' && mode !== 'home')) return;
  finger = { id: e.pointerId, ...angle(e) }; try { $('stage').setPointerCapture(e.pointerId); } catch {}
});
addEventListener('pointermove', (e) => {
  if (!finger || e.pointerId !== finger.id) return;
  const p = angle(e); if (p.q > D.r * 0.22) spin(-(Math.atan2(Math.sin(p.a - finger.a), Math.cos(p.a - finger.a)) * G.N) / (2 * Math.PI)); // near the middle a small move would be a big turn
  finger.a = p.a;
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (finger && e.pointerId === finger.id) finger = null; });
$('stage').addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
$('stage').addEventListener('wheel', (e) => { e.preventDefault(); wheel += e.deltaY * (e.deltaMode ? 30 : 1); while (Math.abs(wheel) >= 50) { const s = Math.sign(wheel); wheel -= s * 50; spin(s); } }, { passive: false });
const press = () => { if (mode === 'live') { if (pend) { turn(G, pend); pend = 0; } setNumber(G); } };
$('set').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); }); // on press: a phone sends no click while another finger is on the dial
$('set').onclick = (e) => { if (!e.detail) press(); $('set').blur(); };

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
  mode = 'paused'; letGo(); Sound.ambience('');
  open(`<h2>Paused</h2><p>Safe ${G.n}</p><button id="ok" class="main">Keep going</button><button id="again">Start over</button><button id="start">Start screen</button>${ALL_GAMES}`, resume);
  on('ok', resume); on('again', again); on('start', toStart);
}
function resume() { shut(); mode = 'live'; Sound.wake(); Sound.ambience(G.R.room, G.R.loud); go(); }
function showResult(run, fresh, kept, saved) {
  const n = run.safes;
  open(
    `<h2>${run.how === 'alarm' ? 'The alarm went off' : 'The guard got you'}</h2><p class="num">${practice ? 'Practice' : n ? many(n, 'safe') : 'No safes'}</p>${fresh ? '<p class="fresh">New best!</p>' : ''}
     ${kept && n ? `<p>Opened in ${clockText(run.secs)}.${fresh || !best ? '' : ` Your best is ${many(best.safes, 'safe')} in ${clockText(best.secs)}.`}</p>` : ''}
     ${practice ? '<p>Practice runs aren’t kept.</p>' : !kept ? '<p>The sound was off for part of this run, so it isn’t kept.</p>' : !n ? '<p>Open one safe to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="who" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`, again, 500);
  on('again', again); on('start', toStart); on('list', () => showBoard(() => showResult(run, fresh, kept, saved)));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault();
    const name = board.clean($('who').value), btn = $('save').querySelector('button'), oops = $('oops'); if (btn.disabled) return;
    const tell = (t) => { oops.hidden = false; oops.textContent = t; }; if (!name) return tell('Type a name first.');
    btn.disabled = true;
    try { await board.post(name, toScore(run.secs), n); if (btn.isConnected) showBoard(() => showResult(run, fresh, kept, true), { name, level: n, score: toScore(run.secs) }); }
    catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
function again() { shut(); start(); }
function toStart() {
  shut(); letGo(); hush(); Sound.ambience(''); look('home'); G = newSafe(1); eye = false;
  $('safe').classList.remove('open'); $('stage').classList.remove('alarm'); $('banner').classList.remove('on'); $('guard').className = ''; hud(); fit();
}
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on('again', again); on('start', toStart); } else on('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top(); if (!list.isConnected) return;
    msg.textContent = rows.length ? 'Most safes first, then the fastest time' + (board.online ? '' : ', on this device') : 'No scores yet. Be the first!';
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter(same).length >= 5 ? `${mine.name} already has 5 better runs here.` : 'That run didn’t make the top 20 this time.';
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === mark) li.className = 'me'; for (const t of [i + 1, r.name, many(r.level, 'safe'), clockText(fromScore(r.score))]) li.append(Object.assign(document.createElement('span'), { textContent: t })); list.append(li); });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
/* The lesson: ordinary clicks, the same with a clink in fourth place, and a real clink (second) against a fake (fifth) */
const EARS = '<div class="ears">' + [['plain', 'Ordinary clicks'], ['true', 'The right number'], ['fake', 'The right one, then a fake']].map(([k, t]) => `<button class="${k}" data-ear="${k}"><span>${t}</span><span class="dots">${'<i></i>'.repeat(6)}</span></button>`).join('') + '</div><p id="deaf" role="alert" hidden>The sound is off. Turn it on with the speaker button first.</p>';
let busy = 0;
$('over').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ear]'); if (!b || performance.now() < busy) return;
  Sound.wake(); setTimeout(() => { const ok = Sound.lesson(b.dataset.ear); if ($('deaf')) $('deaf').hidden = ok; if (!ok) return; busy = performance.now() + 2100; b.querySelectorAll('i').forEach((d, i) => { setTimeout(() => d.classList.add('hit'), 50 + i * 340); setTimeout(() => d.classList.remove('hit'), 250 + i * 340); }); }, 60);
});
function showEars(close) { open(`<h2>Hear the clicks</h2><p>The right number clinks. A fake clinks too, but a little higher.</p>${EARS}<p>The two clinks get closer with every safe. When you’re not sure, compare the clinks and take the lowest one. Headphones help a lot.</p><button id="ok" class="main">Got it</button>`, close); on('ok', close); }
function showHelp(close, label = 'Got it') {
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Open as many safes as you can. The leaderboard goes by safes opened, then by the fastest time.</p>
    <p><b>Controls</b>${touch ? 'Drag around the dial to turn it. Press Set in the middle to try the number under the red arrow.' : 'Drag around the dial, hold the left and right arrow keys, or use the mouse wheel. Click Set or press Space to try the number under the red arrow.'}</p>
    <p><b>Listen</b>Most numbers click. The one you need clinks. From safe 2 there are fakes that clink a little higher, so the lowest clink is the real one.</p>${EARS}
    <p><b>Go slowly</b>Spin the dial and all you get is a rattle with no clinks in it. Rattling also brings the guard sooner.</p>
    <p><b>Freeze</b>When the footsteps get close, stop turning. The guard may forgive a click or two, but keep moving and you’re caught. That ends the run.</p>
    <p><b>Three tries</b>The lamps under the dial are your tries on this safe. A wrong number uses one up and brings the guard. At zero, the alarm ends the run.</p>
    <p><b>Later on</b>More numbers, more fakes, noisy rooms and a faster guard. From safe 5, the clink only sounds when you turn the way the arrow shows.</p></div><button id="ok" class="main">${label}</button>${ALL_GAMES}`, close);
  on('ok', close);
}

/* ---------- buttons and keys ---------- */
$('go').onclick = () => mode === 'home' && start();
$('hearit').onclick = () => showEars(shut);
$('pause').onclick = pause;
$('scores').onclick = () => !isOpen() && showBoard(shut);
$('help').onclick = () => { if (isOpen()) return; if (mode === 'live') { pause(); showHelp(resume, 'Keep going'); } else if (mode === 'home') showHelp(shut); $('help').blur(); };
const TURNS = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) { if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose(); return; }
  if (e.target.closest?.('button,a') && hit && mode !== 'live') return;
  if (TURNS.includes(e.code) && (mode === 'live' || mode === 'home')) {
    e.preventDefault(); touch = false; if (mode === 'home') return spin(e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1);
    if (!e.repeat && !keys.has(e.code)) { keys.set(e.code, 0.26); pend += e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1; } return; // one number for a tap, then a steady turn
  }
  if (mode === 'live') {
    if (e.key === 'Escape' || e.code === 'KeyP') return pause();
    if (hit) { e.preventDefault(); if (!e.repeat) press(); }
  } else if (hit && !e.repeat) { if (mode === 'done' && ended > 1.3) { e.preventDefault(); begin(G.n + 1); } else if (mode === 'home') { e.preventDefault(); start(); } }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { letGo(); pause(); });
addEventListener('contextmenu', (e) => mode !== 'home' && e.preventDefault());
/* Typing a name can leave a phone's page pushed up, with the top bar out of sight */
addEventListener('focusout', () => setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0); }, 150));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.sleep(); } else Sound.wake(); });
function setMute(m) { Sound.muted = m; store.set('mute', m); $('waves').style.opacity = m ? 0 : 1; $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!Sound.muted); sight(); if (Sound.muted && mode === 'live') tip('Clicks show as bars now, so this run won’t be kept.', 3500); $('mute').blur(); };
/* #safe-5 at the end of the link starts practice runs at that safe; they aren't kept */
const readHash = () => { const m = /^#safe-(\d{1,2})$/.exec(location.hash); practice = m ? Math.max(1, +m[1]) : 0; };
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(store.get('mute', false)); readHash(); hud(); sight(); fit();
new ResizeObserver(fit).observe($('stage'));
document.fonts?.load('20px Title', '0').then(fit, () => {});
