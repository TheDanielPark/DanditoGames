/* Bad Witness: one player sees a suspect for a few seconds and describes the face out loud. Everybody else builds it.

   The shared state (see party/room.js, party/crowd.js and quiet.js), from which every phone works out its own screen:
     open       true once the room exists
     look, time seconds the witness gets to look, and everybody gets to build. Picked in the lobby
     keep       { wins }   what stays when everybody goes back to the lobby
     p:<id>     a player { name, at (order of joining), c (color), gone }
     round      { r, n, wit, had, face, points, wins, look, time }   wit: the witness, null when playing alone.
                had: who was the witness before in this game. points: from before this round
     go         { r, at }        when the look starts, on the shared clock, once the witness is ready
     s:<id>     { r, f }         a finished sketch: 13 small numbers
     n:<id>     r                this player wants to go on from round r
   Nothing is sent while people build, only one small message for each finished sketch. */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, MOST = 8, KEEP = 6 * 3600e3, KEY = 'bad-witness';
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const LOOKS = [3, 5, 8], TIMES = [60, 90, 120];
const COUNT = 3200;  // from the witness's tap until the face shows
const GRACE = 5000;  // how long the last sketches may take to arrive
const COLORS = ['#e8b21c', '#4a9fd8', '#e5603c', '#58b368', '#b184e0', '#e88fb2', '#3fb8b0', '#c9a27a'];
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const still = matchMedia('(prefers-reduced-motion:reduce)');

const counts = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length <= 60 && Object.entries(o).every(([i, n]) => ID.test(i) && int(n, 0, 1e5));
function valid(key, v) {
  if (key === 'open') return v === true;
  if (key === 'look') return LOOKS.includes(v);
  if (key === 'time') return TIMES.includes(v);
  if (key === 'round' && v === null) return true; // back in the lobby
  if (/^n:[0-9a-f]{16}$/.test(key)) return ID.test(v);
  if (!v || typeof v !== 'object') return false;
  if (key === 'keep') return counts(v.wins);
  if (/^p:[0-9a-f]{16}$/.test(key)) return typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && int(v.c, 0, MOST - 1);
  if (key === 'round') return ID.test(v.r) && int(v.n, 1, 1e5) && (v.wit === null || ID.test(v.wit)) && Array.isArray(v.had) && v.had.length <= 60 && v.had.every((i) => ID.test(i)) && faceOk(v.face) && counts(v.points) && counts(v.wins) && LOOKS.includes(v.look) && TIMES.includes(v.time);
  if (key === 'go') return ID.test(v.r) && Number.isSafeInteger(v.at);
  if (/^s:[0-9a-f]{16}$/.test(key)) return ID.test(v.r) && faceOk(v.f);
  return false;
}

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const person = (id) => room.get('p:' + id);
const solo = () => room?.code === 'SOLO';
function players() { // everyone in the room, in the order they joined, each with a color of their own
  const free = [...Array(MOST).keys()];
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, MOST);
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => person(id)?.name ?? 'Someone';
const badge = (id) => { const c = players().find((p) => p.id === id)?.color ?? person(id)?.c ?? 0; return `<i class="badge" style="--c:${COLORS[c]}">${esc([...nameOf(id)][0].toUpperCase())}</i>`; };
function pointsFor(round, sketches) { // id -> points: a sketch scores its match, the closest gets 20 more, the witness the average
  const list = Object.entries(sketches).map(([id, f]) => ({ id, is: match(round.face, f) })).sort((a, b) => b.is - a.is || (a.id < b.id ? -1 : 1));
  const top = list[0]?.is, got = {};
  for (const e of list) { e.best = list.length > 1 && e.is === top; got[e.id] = e.is + (e.best ? 20 : 0); }
  if (round.wit && list.length) { const mean = list.reduce((n, e) => n + e.is, 0) / list.length; got[round.wit] = Math.round(list.length > 1 ? mean : mean / 2); }
  return { list, got };
}
function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = room.now(), all = players(), here = new Set(all.map((p) => p.id)), g = room.get('go'), go = g?.r === round.r ? g.at : null;
  const s = { round, go, here, all, witness: round.wit };
  if (go === null) return { ...s, stage: 'brief' };
  s.look = go + round.look * 1000; s.end = s.look + round.time * 1000;
  if (now < go) return { ...s, stage: 'count' };
  if (now < s.look) return { ...s, stage: 'look' };
  s.sketches = {};
  for (const k of Object.keys(room.state)) if (k.startsWith('s:') && room.get(k).r === round.r && k.slice(2) !== round.wit) s.sketches[k.slice(2)] = room.get(k).f;
  s.missing = all.filter((p) => p.id !== round.wit && !s.sketches[p.id]).map((p) => p.id);
  const waiting = s.missing.filter((id) => room.awake(id) || now < s.end);
  if (now < s.end && waiting.length) return { ...s, stage: 'draw' };
  if (waiting.length && now < s.end + GRACE) return { ...s, stage: 'hand' };
  const { list, got } = pointsFor(round, s.sketches);
  s.list = list; s.got = got; s.points = { ...round.points };
  for (const [id, n] of Object.entries(got)) s.points[id] = (s.points[id] || 0) + n;
  // after this round: who still has to be the witness
  s.had = round.wit ? [...new Set([...round.had, round.wit])] : []; s.left = all.filter((p) => !s.had.includes(p.id)).map((p) => p.id);
  s.last = !!round.wit && (!s.left.length || all.length < 2);
  s.want = all.filter((p) => room.get('n:' + p.id) === round.r).map((p) => p.id);
  const voters = all.filter((p) => room.awake(p.id)).length; s.need = Math.floor(voters / 2) + 1;
  if (s.last) {
    const order = [...new Set([...all.map((p) => p.id), ...Object.keys(s.points)])].filter((id) => person(id)).sort((a, b) => (s.points[b] || 0) - (s.points[a] || 0));
    const top = s.points[order[0]] || 0; s.order = order; s.won = top ? order.filter((id) => (s.points[id] || 0) === top) : [];
    s.wins = { ...round.wins }; for (const id of s.won) s.wins[id] = (s.wins[id] || 0) + 1;
  }
  return { ...s, stage: 'show' };
}
const lookFor = () => room.get('look') ?? 5, timeFor = () => room.get('time') ?? 90;
function newRound(n, all, had, points, wins) {
  const left = all.filter((id) => !had.includes(id)), up = left.filter((id) => room.awake(id)), from = up.length ? up : left.length ? left : all;
  return { r: newId(), n, wit: solo() ? null : from[random(from.length)], had, face: suspect(), points, wins, look: lookFor(), time: timeFor() };
}
const fresh = (wins) => newRound(1, players().map((p) => p.id), [], {}, wins);
function startGame() { if (players().length > 1 || solo()) room.put({ round: fresh(room.get('keep')?.wins ?? {}) }); }
function following(s) { // the round that comes after this one
  if (s.last) return { round: null, keep: { wins: s.wins } }; // the game is over: back to the room
  return { round: newRound(s.round.n + 1, s.all.map((p) => p.id), s.had, s.points, s.round.wins) };
}
function onward() { // more than half wants to go on. Whoever completes the majority already sent the next round along, so this is only for votes that crossed
  const s = stand();
  if (s.stage === 'show' && s.want.length >= s.need) room.put(following(s));
}
function skip() { // a witness who left or whose phone is asleep
  const s = stand();
  if (s.stage === 'brief' && (!s.here.has(s.witness) || !room.awake(s.witness)) && s.all.length > 1) room.put({ round: newRound(s.round.n, s.all.map((p) => p.id), [...new Set([...s.round.had, s.witness])], s.round.points, s.round.wins) });
}

/* ---------- the room ---------- */
const seated = () => me && players().some((p) => p.id === me);
function sit() {
  const now = players(), old = person(me);
  if (now.length >= MOST) return;
  const taken = new Set(now.map((p) => p.c)), all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => room.get(k)), used = now.map((p) => p.name.toLowerCase());
  let name = clean(read(localStorage, 'party-name')) || 'Guest';
  for (let n = 2, base = name; used.includes(name.toLowerCase()); n++) name = clean(base.slice(0, 9)) + ' ' + n;
  const free = [...Array(MOST).keys()].filter((c) => !taken.has(c));
  room.put({ ['p:' + me]: { name, at: Math.max(-1, ...all.map((p) => p.at)) + 1, c: old && !taken.has(old.c) ? old.c : free[random(free.length)] } });
  SFX.join();
}
let saved = '', opened = 0, removed = false, beaten = false;
function enter(code, { state = {}, id, ahead = null, make } = {}) {
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; was = '';
  if (make) { state = { open: [true, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'You', at: 0, c: random(MOST) }, 2, me] }; ahead = 0; }
  if (!LONE) history.replaceState(null, '', code === 'SOLO' ? location.pathname : '#' + code);
  room = new Quiet({ game: KEY, code, id: me, state, ahead, valid, onchange: changed });
  room.live = () => ['brief', 'count', 'look', 'draw', 'hand'].includes(stand().stage);
  stock(); stayOn(); if (make && code === 'SOLO') startGame(); draw();
}
function changed(from) {
  if (from !== room) return;
  if (room.status === 'moved') { const r = room; room = null; return home(`You opened ${r.code} in another tab, so this one stopped.`); }
  if (room.status === 'left') return;
  if (room.get('open')) {
    if (!seated() && !removed) {
      const mine = person(me);
      if (mine?.gone && !beaten) removed = true; // the others took this phone out while it was asleep
      else if (mine && !mine.gone) { beaten = true; return room.put({ ['p:' + me]: { ...mine, gone: true } }); } // two came for the last place, and the other was first
      else if (room.joined && room.synced && players().length < MOST) room.polite('sit', Math.random() * 1800, () => { if (room && !seated() && !removed) sit(); });
    }
    const now = room.mark();
    if (now !== saved) {
      saved = now;
      const game = { code: room.code, id: me, state: room.state, ahead: room.ahead, at: Date.now() };
      write(sessionStorage, KEY, game); if (!solo()) write(localStorage, KEY, game);
    }
  }
  draw();
}
function leave() {
  if (seated()) room.put({ ['p:' + me]: { ...person(me), gone: true } });
  const r = room; room = null; setTimeout(() => r.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(KEY); } catch {}
  home();
}
async function stayOn() { try { if (room && !document.hidden) await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);

/* ---------- sounds ---------- */
function noise(t, d, v, f, type = 'highpass') {
  if (muted || !ac || ac.state !== 'running') return;
  const a = ac.currentTime + t, buf = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; q.type = type; q.frequency.value = f; g.gain.value = v; src.connect(q).connect(g).connect(ac.destination); src.start(a);
}
const flashbulb = () => { noise(0, .05, .5, 2500); noise(.09, .05, .35, 1800); tone(5200, .1, .9, .012, 'sine', 9800); };
const stamp = () => { noise(0, .14, .6, 500, 'lowpass'); tone(110, 0, .14, .25, 'sine', 55); };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

/* ---------- this phone's own sketch ---------- */
let sketch = null; // { r, f, tab, sent }
function mySketch(r) {
  if (sketch?.r !== r) { const old = read(sessionStorage, KEY + '-sketch'); sketch = old?.r === r && faceOk(old.f) ? { r, f: old.f, tab: int(old.tab, 0, LISTS.length - 1) ? old.tab : 0 } : { r, f: [...PLAIN], tab: 0 }; }
  return sketch;
}
const keepSketch = () => write(sessionStorage, KEY + '-sketch', { r: sketch.r, f: sketch.f, tab: sketch.tab });
function handIn() {
  const s = stand(), k = sketch;
  if (!k || k.r !== s.round?.r || !['draw', 'hand'].includes(s.stage) || s.witness === me || room.get('s:' + me)?.r === k.r) return;
  room.put({ ['s:' + me]: { r: k.r, f: k.f } });
}
/* Eight phones may finish or vote in the same second, so each one speaks in its own quarter of a second. The screen shows it right away */
const inTurn = (name, fn) => { const all = players(); if (!room.timers?.[name]) room.later(name, room.slot(all.length, all.findIndex((p) => p.id === me)), fn, false); };

/* ---------- screens ---------- */
function view(name, html) { // only what changed is drawn again
  const main = $('main');
  if (view.last === html) return false;
  const same = view.now === name, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.now = name;
  main.innerHTML = html; main.className = name; document.documentElement.dataset.mood = name;
  if (!same) { scrollTo(0, 0); main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  faces(main);
  return true;
}
function faces(where) { for (const c of where.querySelectorAll('canvas[data-f]')) paint(c, c.dataset.f.split(',').map(Number), +c.dataset.s || .5); }
const mug = (face, s = .5, more = '') => `<canvas class="mug" data-f="${face}" data-s="${s}" width="${WIDE * s}" height="${HIGH * s}" role="img" ${more}></canvas>`;
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const LINEUP = [suspect(), suspect(), suspect()];
const title = () => `<div class="lineup" aria-hidden="true">${LINEUP.map((f) => mug(f, .5)).join('')}</div><h1>Bad Witness</h1><p class="pitch">One of you sees the suspect for a few seconds and describes the face out loud. Everyone else builds it.</p>`;
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; was = '';
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title()}<p id="msg" role="alert">${esc(msg)}</p>${back ? button('back', `Go back to ${esc(old.code)}`) : ''}${LONE ? '' : nameField()}
    ${LONE ? button('solo', 'Practice from memory') + '<p class="small">This private copy can’t link phones. In practice you see the face yourself, then build it from memory.</p>'
    : button('open', 'Start a room', '', back ? 'plain' : '') + `<form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>
    <p class="small">2 to 8 players, each on their own phone, in one room or on a call. <button class="link" data-do="solo">Practice alone from memory</button></p>`}`);
  const form = document.querySelector('.join');
  if (form) form.onsubmit = (e) => { e.preventDefault(); const c = $('typed').value.trim().toUpperCase(); if (!CODE.test(c)) return say('A code is four letters, like KRTB. It never has vowels.'); if (named()) enter(c); };
}
function invited(code) { view('home', `${title()}<p id="msg" role="alert"></p>${nameField()}${button('enter', `Join ${code}`, `data-v="${code}"`)}${plain('home', 'Start my own room')}`); }
const say = (text) => { const m = $('msg'); if (m) m.textContent = text; };
function named() {
  const name = clean($('name')?.value);
  if (!name) { say('Type your name first, so the others know who you are.'); $('name').focus(); return false; }
  write(localStorage, 'party-name', name); return true;
}
const wait = (head, text, more) => view('wait', `<h2>${head}</h2><p>${text}</p>${more}`);

let was = '', timer = 0, sawLive = '';
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').innerHTML = solo() ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 7000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return players().length < MOST ? wait(`Joining ${room.code}`, 'One moment.', plain('leave', 'Cancel')) : wait(`${room.code} is full`, 'Eight is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand(), now = s.round ? s.round.r + s.stage : 'lobby';
  clearTimeout(timer);
  if (s.round) { // the next moment something happens by itself
    const t = room.now(), next = [s.go - 2000, s.go - 1000, s.go, s.look, s.end, s.end + GRACE + 5].filter((x) => x > t);
    if (next.length) timer = setTimeout(draw, Math.min(...next) - t + 5);
  }
  if (now !== was) {
    const news = was !== ''; was = now;
    if (s.stage !== 'lobby' && !$('over').hidden && $('over').dataset.kind !== 'help') close();
    if (s.stage === 'brief' && news) SFX.deal();
    if (s.round && (s.witness === me || !s.witness)) ready(s.round.face); // have it loaded before the look starts
    if (s.stage === 'look' && news) { flashbulb(); buzz(60); }
    if (s.stage === 'draw' && news) { SFX.vote(); buzz([60, 60, 60]); }
    if (['draw', 'hand', 'look'].includes(s.stage)) sawLive = s.round.r;
    if (s.stage === 'show') reveal(s, sawLive === s.round.r);
  }
  if (s.stage === 'hand' && s.witness !== me && !s.sketches[me]) { mySketch(s.round.r); inTurn('hand', handIn); }
  if (s.stage === 'show' && !solo() && s.want.length >= s.need) room.spread('onward', 1500, onward);
  ({ lobby, brief, count: counting, look: looking, draw: drawing, hand: handing, show: shown })[s.stage](s);
  clock();
}

const wins = (id) => { const n = (room.get('round')?.wins ?? room.get('keep')?.wins)?.[id]; return n ? `<small>${many(n, 'win')}</small>` : ''; };
const seats = () => players().map((p) => `<li>${badge(p.id)}<b>${esc(p.name)}${wins(p.id)}</b>${p.id === me ? '<span>you</span>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}</li>`).join('');
const choice = (act, now, all, name) => `<div class="pick" role="group" aria-label="${name}" style="--n:${all.length}">${all.map(([v, text]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${now === v}">${text}</button>`).join('')}</div>`;
const settings = () => `<h2>The witness looks for</h2>${choice('look', lookFor(), LOOKS.map((n) => [n, `${n} sec`]), 'How long the witness looks')}<h2>Time to build the face</h2>${choice('time', timeFor(), TIMES.map((n) => [n, n < 90 ? '1 min' : n === 90 ? '1½ min' : '2 min']), 'Time to build')}`;
function lobby() {
  const n = players().length;
  view('lobby', `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}
    <ul class="seats">${seats()}${n < 2 ? '<li class="free"><b>Waiting for someone</b></li>' : ''}</ul>${settings()}
    ${button('start', n > 1 ? `Start with ${n}` : 'Waiting for one more', n > 1 ? '' : 'disabled')}<p class="small">Anyone can start. Everyone gets to be the witness once. Up to 8 can play.</p>`);
}
const file = (round) => { const a = parseInt(round.r.slice(0, 6), 16), b = parseInt(round.r.slice(6, 12), 16); return [SUSPECTS[a % SUSPECTS.length], CRIMES[b % CRIMES.length]]; };
const wanted = (round) => { const [who, what] = file(round); return `<div class="folder"><small>Case ${round.n}</small><h2>${esc(who)}</h2><p>Wanted for ${esc(what)}.</p></div>`; };
function brief(s) {
  const mine = s.witness === me, name = esc(nameOf(s.witness)), away = s.witness && (!s.here.has(s.witness) || !room.awake(s.witness));
  if (!s.witness) return view('brief', `${wanted(s.round)}<p class="lead">You get ${s.round.look} seconds to look. Then build the face from memory.</p>${button('ready', 'Show me the face')}`);
  view('brief', `${wanted(s.round)}${mine ? `<h1>You’re the witness</h1><p class="lead">You get ${s.round.look} seconds to look. Then describe the face out loud, and don’t show your phone to anyone.</p>${button('ready', 'Show me the face')}`
    : `<div class="wit">${badge(s.witness)}<h1>${name} is the witness</h1></div><p class="lead">${away ? `${name}’s phone is away.` : `${name} will describe the face. You build it, and you can ask questions.`}</p>${away ? button('skip', 'Pick another witness') : '<p class="small">Waiting until they’re ready to look.</p>'}`}`);
}
function counting(s) {
  const n = Math.max(1, Math.ceil((s.go - room.now()) / 1000)), mine = !s.witness || s.witness === me;
  if (counting.n !== s.round.r + n) { counting.n = s.round.r + n; tone(520, 0, .12, .12, 'square', 500); }
  view('count', `<p class="lead">${mine ? 'Remember everything' : `${esc(nameOf(s.witness))} is about to look`}</p><p class="number" role="status">${Math.min(3, n)}</p>`);
}
function looking(s) {
  const mine = !s.witness || s.witness === me;
  if (mine) return view('look', `<div class="bar" style="--d:${s.round.look}s;--a:${(room.now() - s.go) / 1000 | 0}s"></div>${mug(s.round.face, 1, 'aria-label="The suspect"')}`);
  view('watch', `<h1>${esc(nameOf(s.witness))} is looking</h1><p class="lead">Get ready to build.</p>`);
}
const clockBar = '<p class="clock" role="timer"><b></b></p>';
const TALK = ['Face shape and skin', 'Hairstyle and color', 'Beard or mustache', 'Eyebrows and eyes', 'Nose and mouth', 'Scars, tattoos, glasses', 'Freckles or wrinkles'];
function drawing(s) {
  const r = s.round.r, all = s.all.length - (s.witness && s.here.has(s.witness) ? 1 : 0), inn = Object.keys(s.sketches).filter((id) => s.here.has(id)).length;
  if (s.witness === me) return view('talk', `${clockBar}<h1>Describe the face</h1><p class="lead">Out loud, as well as you remember. Answer their questions too.</p><ul class="talk">${TALK.map((t) => `<li>${t}</li>`).join('')}</ul><p role="status">${inn ? `${inn} of ${all} finished` : 'They’re building it now'}</p>`);
  const mineIn = s.sketches[me] || (sketch?.r === r && sketch.sent && sketch.f);
  if (mineIn) return view('sent', `${clockBar}${mug(mineIn, .5, 'aria-label="Your sketch"')}<h2>Your sketch is in</h2><p class="lead" role="status">${inn} of ${all} finished</p>`);
  const k = mySketch(r);
  if (view('build', `<div class="left">${clockBar}<canvas id="sketch" width="${WIDE}" height="${HIGH}" role="img" aria-label="Your sketch"></canvas></div><div class="right"><div class="tabs" role="group" aria-label="Part of the face">${LISTS.map((l, i) => `<button data-do="tab" data-v="${i}">${l.name}</button>`).join('')}</div><div id="picks"></div>${button('done', 'Hand it in')}</div><p class="hid" role="status"></p>`)) { paint($('sketch'), k.f, 1); tab(k.tab, true); }
}
function tab(i, quiet) {
  const l = LISTS[i], k = sketch; k.tab = i; keepSketch();
  for (const b of document.querySelectorAll('.tabs button')) { const on = +b.dataset.v === i; b.setAttribute('aria-pressed', on); if (on) { const t = b.parentNode; t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: quiet || still.matches ? 'auto' : 'smooth' }); } }
  const look = (v) => l.key === 'tone' ? `<i class="dab" style="--c:${['#f3d3bd', '#e0b294', '#c98f68', '#ad724a', '#7d4a2c', '#4b2a1a'][v]}"></i>` : l.key === 'dye' ? `<i class="dab" style="--c:rgb(${DYES[l.all[v][0]][1]})"></i>` : `<i class="thumb" style="background-image:url(thumbs/${l.key}.webp);background-position:${v / (l.all.length - 1) * 100}% 0;background-size:${l.all.length * 100}% 100%"></i>`;
  $('picks').innerHTML = `<div class="grid ${l.key}">${l.all.map(([, name], v) => `<button data-do="pick" data-v="${v}" aria-pressed="${k.f[i] === v}">${look(v)}<span>${name}</span></button>`).join('')}</div>`;
  $('picks').scrollTop = 0;
}
function choose(v) {
  const i = sketch.tab; sketch.f[i] = v; keepSketch();
  for (const b of document.querySelectorAll('#picks button')) b.setAttribute('aria-pressed', +b.dataset.v === v);
  paint($('sketch'), sketch.f, 1);
}
function handing(s) { view('hand', `<h1>Time’s up</h1><p class="lead">Collecting the last sketches.</p>`); }
function clock() { // the seconds, without drawing the screen again
  clearTimeout(clock.t);
  const c = document.querySelector('.clock'); if (!c || !room) return;
  const s = stand(); if (s.stage !== 'draw') return;
  const left = Math.max(0, Math.ceil((s.end - room.now()) / 1000)), text = `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`;
  if (c.firstChild.textContent !== text) { c.firstChild.textContent = text; c.style.setProperty('--p', left / s.round.time); c.classList.toggle('hurry', left <= 10); if (left <= 10 && left) tone(left < 4 ? 880 : 660, 0, .06, .09, 'square'); }
  clock.t = setTimeout(clock, 250);
}

/* ---------- the reveal: the suspect first, then the sketches from worst to best. Each phone runs it by itself ---------- */
let step = 99, stepper = 0, stepOf = '', voted = '';
function reveal(s, live) {
  clearInterval(stepper); stepOf = s.round.r; step = live && !still.matches ? 0 : 99;
  if (step) return;
  const all = s.list.length;
  stepper = setInterval(() => {
    if (!room || stand().round?.r !== stepOf) return clearInterval(stepper);
    step++; if (step === 1) flashbulb(); else if (step <= all + 1) stamp();
    if (step > all + 1) { clearInterval(stepper); step = 99; const now = stand(); if (now.list?.find((e) => e.best)?.id === me || (now.last && now.won.includes(me))) for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, i * .12, .35, .1, 'triangle'); }
    draw();
  }, all > 5 ? 950 : 1250);
}
function shown(s) {
  const n = s.list.length, [who, what] = file(s.round), over = step > n + 1;
  const rows = s.list.map((e, i) => ({ ...e, open: step >= n - i + 1, at: n - i + 1 }));
  const cards = rows.map((e) => `<li class="${e.best && e.open && over ? 'best' : ''} ${e.open ? 'open' : ''} ${e.at === step ? 'new' : ''}"><button data-do="compare" data-v="${e.id}" ${e.open ? '' : 'disabled'} aria-label="${e.open ? `Compare ${esc(nameOf(e.id))}’s sketch, ${e.is} percent` : 'Not shown yet'}">${e.open ? mug(s.sketches[e.id], .5) : '<span class="mug blank"></span>'}<b>${e.id === me ? 'You' : esc(nameOf(e.id))}</b><em>${e.open ? e.is + '%' : ''}</em></button></li>`).join('');
  const best = s.list.filter((e) => e.best), did = voted === s.round.r || s.want.includes(me);
  const line = !n ? 'Nobody handed in a sketch.' : n === 1 ? `${s.list[0].id === me ? 'You' : esc(nameOf(s.list[0].id))} got ${s.list[0].is}% of the face.` : `${esc(names(best.map((e) => e.id === me ? 'You' : nameOf(e.id))))} came closest.`;
  const order = s.last ? s.order : s.all.map((p) => p.id).sort((a, b) => (s.points[b] || 0) - (s.points[a] || 0));
  const table = solo() ? '' : `<ol class="ends">${order.map((id) => `<li class="${s.last && s.won.includes(id) ? 'won' : ''}">${badge(id)}<b>${id === me ? 'You' : esc(nameOf(id))}${id === s.witness ? '<small>witness</small>' : ''}</b><span>${s.got[id] ? '+' + s.got[id] : ''}</span><strong>${s.points[id] || 0}</strong></li>`).join('')}</ol>`;
  const go = solo() ? button('next', 'Next suspect') : `${button('next', did ? 'Waiting for the others' : s.last ? 'Back to the room' : 'Next witness', did ? 'disabled' : '')}<p class="small" role="status">${s.want.length ? `${s.want.length} of ${s.need} votes to go on` : `It goes on when ${many(s.need, 'player')} ${s.need === 1 ? 'has' : 'have'} pressed it.`}</p>`;
  view('show', `<div class="suspect">${step ? mug(s.round.face, 1, 'aria-label="The real suspect"') : '<span class="mug blank"></span>'}<div class="plate"><b>${esc(who)}</b><span>${esc(what)}</span></div></div>
    <div class="rest">${over && s.last ? `<h1>${s.won.length ? `${esc(names(s.won.map((id) => id === me ? 'You' : nameOf(id))))} ${s.won.length > 1 || s.won[0] === me ? 'win' : 'wins'}` : 'Nobody wins'}</h1>` : `<h2>${over ? line : step ? 'The sketches' : 'The real suspect is'}</h2>`}${over && s.last ? `<p class="lead">${line}</p>` : ''}
    <ul class="sketches ${n === 1 ? 'one' : n > 4 ? 'lots' : ''}">${cards}</ul>${over ? `${n ? '<p class="small">Tap a sketch to compare it.</p>' : ''}${table}${go}` : ''}</div>`);
}
function compare(id) {
  const s = stand(); if (s.stage !== 'show' || !s.sketches[id]) return;
  const f = s.sketches[id], face = s.round.face;
  const rows = LISTS.map((l, i) => ({ l, i, n: near(i, face[i], f[i]) })).filter(({ i }) => !unseen(face, i)).filter(({ l, i, n }) => !(l.blank && n === 1 && l.all[face[i]][0] === l.blank)).sort((a, b) => b.n - a.n || b.l.w - a.l.w);
  sheet('compare', `<div class="pair"><figure>${mug(face, .5)}<figcaption>The suspect</figcaption></figure><figure>${mug(f, .5)}<figcaption>${id === me ? 'You' : esc(nameOf(id))}, ${match(face, f)}%</figcaption></figure></div>
    <ul class="parts">${rows.map(({ l, i, n }) => `<li class="${n === 1 ? 'yes' : n ? 'near' : 'no'}"><span>${n === 1 ? '✓' : n ? '~' : '✗'}</span><b>${l.name}</b><p>${n === 1 ? nameFor(i, face[i]) : `${nameFor(i, f[i])}, but it was ${nameFor(i, face[i]).replace(/^(?!MOM)./, (c) => c.toLowerCase())}`}</p></li>`).join('')}</ul>${button('close', 'Close')}`);
  faces($('over'));
}

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>Build the suspect’s face as close as you can, from nothing but what the witness says.</p>
  <h3>The witness</h3><p>You see the face for a few seconds, and then it’s gone. Describe it out loud, and don’t show your phone. If you forgot something, guess or admit it.</p>
  <h3>Everyone else</h3><p>Tap a part of the face, then tap the one that fits. Ask questions. Changing your mind is free until you hand it in or time runs out.</p>
  <h3>Points</h3><p>Your sketch scores how much of the face it got right, up to 100. A close pick, like dark brown hair instead of black, still gives some. The closest sketch gets 20 more.</p><p>The witness gets the average of all the sketches, so describe it well. With two players, the witness gets half.</p>
  <h3>Winning</h3><p>Everyone is the witness once. Then the most points wins. The next round starts once more than half of you have pressed the button.</p>
  <h3>Tips</h3><p>As the witness, say the big things first: hair, beard, glasses and scars. They’re worth the most. Names help too. “Comb-over” says more than “weird hair”.</p>${button('close', 'Got it')}`);
const menu = () => { sheet('room', `${solo() ? `<h2>Practice</h2>${settings()}<p class="small">A change counts from the next suspect.</p>` : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul><p class="small">Someone new joins right away.</p>${button('share', 'Send invite link')}`}${plain('leave', solo() ? 'Stop practicing' : 'Leave the room')}${plain('close', 'Close')}`); };

/* ---------- taps ---------- */
const set = (key, v) => room.soon(key, () => { if ((solo() || stand().stage === 'lobby') && room.get(key) !== +v) room.put({ [key]: +v }); if (!$('over').hidden && solo()) menu(); });
const DO = {
  open: () => named() && enter(newCode(), { make: true }),
  solo: () => enter('SOLO', { make: true }),
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, KEY) || read(localStorage, KEY), state = {}; for (const [k, e] of Object.entries(old.state || {})) if (Array.isArray(e) && valid(k, e[0])) state[k] = e; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  home: () => home(), leave, close, sit: () => { removed = false; sit(); draw(); },
  out: (id) => { if (person(id) && !room.awake(id)) room.soon('out' + id, () => { if (!person(id).gone && !room.awake(id)) room.put({ ['p:' + id]: { ...person(id), gone: true } }); if (!$('over').hidden) menu(); }); },
  share: async (_, b) => {
    const url = location.origin + location.pathname + '#' + room.code, word = b.textContent, tell = (w) => { b.textContent = w; setTimeout(() => { b.textContent = word; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  look: (v) => set('look', v), time: (v) => set('time', v),
  start: () => room.soon('start', () => stand().stage === 'lobby' && startGame(), 100),
  ready: async (_, b) => {
    const r = stand().round?.r; b.disabled = true; b.textContent = 'Getting the file';
    await Promise.race([ready(stand().round.face).then(() => portrait(stand().round.face, 1)), new Promise((d) => setTimeout(d, 9000))]).catch(() => {});
    const s = room && stand(); if (s?.stage === 'brief' && s.round.r === r && (!s.witness || s.witness === me)) room.put({ go: { r, at: Math.round(room.now()) + COUNT } });
  },
  skip: () => room.soon('skip', skip, 100),
  tab: (v) => tab(+v), pick: (v) => choose(+v), done: () => { sketch.sent = true; inTurn('hand', handIn); draw(); },
  compare,
  next: () => { // the vote that completes the majority brings the next round along, in one message
    const r = stand().round?.r; voted = r;
    inTurn('vote', () => {
      const s = stand(); if (s.stage !== 'show' || s.round.r !== r || s.want.includes(me)) return;
      const vote = { ['n:' + me]: r };
      room.put(s.want.length + 1 >= s.need || solo() ? { ...vote, ...following(s) } : vote);
    });
    draw();
  }
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
  if (b.type === 'submit' && b.form) return; // the form sends it
  SFX.tap(); DO[b.dataset.do](b.dataset.v, b);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('over').hidden) return close();
  if (e.key === 'Tab' && !$('over').hidden) { // stay inside the open card
    const all = [...$('over').querySelectorAll('button:not(:disabled),input')], i = all.indexOf(document.activeElement);
    if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  }
});

$('help').onclick = help;
$('code').onclick = () => room?.get('open') && seated() && menu();
{
  const show = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  $('mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} show(); }; show();
  const code = location.hash.slice(1).toUpperCase(), old = read(sessionStorage, KEY);
  if (old && CODE.test(code) && old.code === code && Date.now() - old.at < KEEP) DO.back(); // a reload keeps the place
  else CODE.test(code) && !LONE ? invited(code) : home();
}
addEventListener('hashchange', () => { const code = location.hash.slice(1).toUpperCase(); if (!room && CODE.test(code) && !LONE) invited(code); });
