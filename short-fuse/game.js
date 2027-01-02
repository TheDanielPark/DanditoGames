/* Short Fuse: a bomb jumps from phone to phone. Say something that fits the category, out loud, and pass it on.

   The shared state (see party/room.js and party/crowd.js), from which every phone works out its own screen:
     open         true once the room exists
     lives        how often a player can blow up, 1 to 3, once somebody picked it
     aim          true: whoever has the bomb picks who gets it next
     keep         { wins, used }   what stays when everybody goes back to the lobby
     p:<id>       a player { name, at (order of joining), c (match), gone }
     round        { r, n, who, left, max, outs, wins, used, cat, by, first, go, fuse }
                  left: lives before this round. go: when it starts, on the shared clock. fuse: how long it burns, never shown
     bomb         { r, i, on, at, from, no, h, over, back }
                  i: how many passes. on: who has it, since when, from whom. no: who already sent it back this round.
                  h: how often each player had it. over: passes after the fuse ran out. back: who sent it back, if somebody did
   When it blows isn't sent: every phone knows the moment, and whoever has the bomb then is out a life. */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, MOST = 10, KEEP = 6 * 3600e3, KEY = 'short-fuse';
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const READY = 4600;  // time to read the category and count down
const ARM = 700;     // a new bomb can't be passed on sooner, so a double tap never throws it twice
const CALL = 7000;   // this long after a pass the others can still say it didn't count
const HELD = 2500;   // it never blows up sooner than this after landing somewhere
const LATE = 450;    // the others wait this long for a pass that is still on its way
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const tidy = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .,'’"“”&!?:()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const any = (a) => a[random(a.length)];
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const still = matchMedia('(prefers-reduced-motion:reduce)');

const counts = (o, max) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length <= 60 && Object.entries(o).every(([i, n]) => ID.test(i) && int(n, 0, max));
const bitsOk = (s) => typeof s === 'string' && /^[0-9a-f]{1,200}$/.test(s);
function valid(key, v) {
  if (key === 'open') return v === true;
  if (key === 'lives') return int(v, 1, 3);
  if (key === 'aim') return typeof v === 'boolean';
  if (key === 'round' && v === null) return true; // back in the lobby
  if (!v || typeof v !== 'object') return false;
  if (key === 'keep') return counts(v.wins, 1e5) && bitsOk(v.used);
  if (/^p:[0-9a-f]{16}$/.test(key)) return typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && int(v.c, 0, MOST - 1);
  const ids = (a, n) => Array.isArray(a) && a.length <= n && a.every((i) => ID.test(i)) && new Set(a).size === a.length;
  if (key === 'round') return ID.test(v.r) && int(v.n, 1, 1e5) && ids(v.who, MOST) && v.who.length > 1 && counts(v.left, 3) && v.who.every((i) => i in v.left) && int(v.max, 1, 3) && ids(v.outs, MOST) && counts(v.wins, 1e5) && bitsOk(v.used)
    && (int(v.cat, 0, CATEGORIES.length - 1) || (typeof v.cat === 'string' && v.cat !== '' && v.cat === tidy(v.cat))) && (v.by === null || ID.test(v.by)) && v.who.includes(v.first) && Number.isSafeInteger(v.go) && int(v.fuse, 5000, 120000);
  if (key === 'bomb') return ID.test(v.r) && int(v.i, 1, 1e5) && ID.test(v.on) && ID.test(v.from) && Number.isSafeInteger(v.at) && ids(v.no, 40) && Array.isArray(v.h) && v.h.length <= MOST && v.h.every((n) => int(n, 0, 1e5)) && int(v.over, 0, 1e5) && (v.back === null || ID.test(v.back));
  return false;
}

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const person = (id) => room.get('p:' + id);
function players() { // everyone in the room, in the order they joined, each as a match of their own
  const free = [...Array(MOST).keys()];
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, MOST);
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => person(id)?.name ?? 'Someone';
const face = (id, how) => match(players().find((p) => p.id === id)?.color ?? person(id)?.c ?? 0, how);
const category = (cat) => typeof cat === 'number' ? CATEGORIES[cat] : cat;
const blows = (round, b) => { const end = round.go + round.fuse; return b.at < end ? Math.max(end, b.i ? b.at + HELD : 0) : b.at + Math.max(900, HELD - 500 * b.over); };

function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = room.now(), got = room.get('bomb');
  const bomb = got?.r === round.r && round.who.includes(got.on) ? got : { r: round.r, i: 0, on: round.first, at: round.go, from: null, no: [], h: round.who.map((id) => +(id === round.first)), over: 0, back: null };
  const here = (id) => !!person(id) && !person(id).gone;
  const s = { round, bomb, here, left: round.left, outs: round.outs, alive: round.who.filter((id) => round.left[id] > 0 && here(id)), at: blows(round, bomb) };
  const ended = (more) => { const won = s.alive.length === 1 ? s.alive[0] : null; return { ...s, ...more, stage: 'over', won, wins: won ? { ...round.wins, [won]: (round.wins[won] || 0) + 1 } : round.wins }; };
  if (now < s.at + (bomb.on === me ? 0 : LATE)) {
    if (s.alive.length < 2) return ended({ victim: null }); // the others left
    return { ...s, stage: now < round.go ? 'ready' : 'live' };
  }
  s.victim = bomb.on;
  s.left = { ...round.left, [s.victim]: Math.max(0, round.left[s.victim] - 1) };
  if (!s.left[s.victim]) s.outs = [...round.outs.filter((id) => id !== s.victim), s.victim];
  s.alive = s.alive.filter((id) => s.left[id] > 0);
  return s.alive.length < 2 ? ended() : { ...s, stage: 'boom', wins: round.wins };
}

/* ---------- categories: nobody in the room should get one twice ---------- */
const bit = (i) => 1n << BigInt(i);
const seen = () => { const h = read(localStorage, 'fuse-seen'); return bitsOk(h) ? BigInt('0x' + h) : 0n; };
function note(cat) { if (typeof cat === 'number') write(localStorage, 'fuse-seen', (seen() | bit(cat)).toString(16)); }
function fresh(used, n) { // a few that weren't used here yet, and if possible not seen on this phone either
  const all = CATEGORIES.map((_, i) => i), old = BigInt('0x' + used), mine = seen();
  let from = all.filter((i) => !((old | mine) & bit(i)));
  if (from.length < n) from = all.filter((i) => !(old & bit(i)));
  if (from.length < n) from = all;
  const picks = [];
  while (picks.length < n) { const i = any(from); if (!picks.includes(i)) picks.push(i); }
  return picks;
}

const livesFor = (n) => room.get('lives') ?? (n < 4 ? 3 : n < 7 ? 2 : 1);
const fuse = (n) => 12000 + random(22000 + 2200 * n);
function startGame() { // from the lobby, or again after a game
  const s = stand(), who = players().map((p) => p.id), keep = room.get('keep');
  if (who.length < 2) return;
  const max = livesFor(who.length), old = s.round ? { wins: s.wins, used: s.round.used } : keep ?? { wins: {}, used: '0' }, [cat] = fresh(old.used, 1);
  room.put({ round: { r: newId(), n: 1, who, left: Object.fromEntries(who.map((id) => [id, max])), max, outs: [], wins: old.wins, used: mark(old.used, cat), cat, by: null, first: any(who), go: Math.round(room.now()) + READY, fuse: fuse(who.length) } });
}
const mark = (used, cat) => typeof cat === 'number' ? (BigInt('0x' + used) | bit(cat)).toString(16) : used;
function nextRound(cat, by) { // whoever blew up picks the category, and somebody else starts
  const s = stand();
  if (s.stage !== 'boom') return;
  const others = s.alive.filter((id) => id !== s.victim), up = others.filter((id) => room.awake(id));
  room.put({ round: { ...s.round, r: newId(), n: s.round.n + 1, left: s.left, outs: s.outs, used: mark(s.round.used, cat), cat, by, first: any(up.length ? up : others), go: Math.round(room.now()) + READY, fuse: fuse(s.alive.length) } });
}

/* ---------- the bomb ---------- */
function targets(s, from) {
  const all = s.alive.filter((id) => id !== from), up = all.filter((id) => room.awake(id));
  return up.length ? up : all;
}
function move(s, more, at = Math.max(Math.round(room.now()), s.bomb.at + 1)) {
  const h = [...s.bomb.h], i = s.round.who.indexOf(more.on); h[i]++;
  return { ...s.bomb, i: s.bomb.i + 1, at, from: s.bomb.on, h, over: s.bomb.over + (at >= s.round.go + s.round.fuse ? 1 : 0), back: null, ...more };
}
function pass(by, to) { // returns the new bomb, if it could still be passed
  const s = stand();
  if (s.stage !== 'live' || s.bomb.on !== by || room.now() - s.bomb.at < ARM || room.now() >= s.at) return null;
  let all = targets(s, by);
  if (!to) { // anybody, but not straight back, and sooner somebody who had it less often
    if (all.length > 2) all = all.filter((id) => id !== s.bomb.from);
    const had = (id) => s.bomb.h[s.round.who.indexOf(id)], least = Math.min(...all.map(had));
    to = any(all.filter((id) => had(id) <= least + 1));
  }
  return all.includes(to) || s.alive.includes(to) ? move(s, { on: to }) : null;
}
/* One player can send each pass back once a round. Whoever has the bomb can't, or everybody would use it to get rid of it; with two players there is nobody else */
const canCall = (s, id) => s.stage === 'live' && s.bomb.i > 0 && !s.bomb.back && s.bomb.from !== id && (s.bomb.on !== id || s.alive.length === 2) && !s.bomb.no.includes(id) && s.alive.includes(s.bomb.from) && room.now() - s.bomb.at < CALL;
function call(by, i) {
  const s = stand();
  return s.bomb?.i === i && canCall(s, by) ? move(s, { on: s.bomb.from, back: by, no: [...s.bomb.no, by] }) : null;
}

/* ---------- pretend players, for trying it alone ---------- */
const solo = () => room?.code === 'SOLO';
function pretend() {
  if (!solo() || document.hidden) return;
  const s = stand(), key = s.round && s.round.r + s.stage + s.bomb.i;
  if (!s.round) return;
  if (pretend.key !== key) { pretend.key = key; pretend.wait = s.stage === 'boom' ? 3200 + random(1500) : 1300 + random(3600); pretend.fussy = random(14) === 0; pretend.since = Date.now(); }
  const due = Date.now() - pretend.since > pretend.wait;
  if (s.stage === 'live' && s.bomb.on !== me && due) { const b = pass(s.bomb.on); if (b) room.put({ bomb: b }); }
  else if (s.stage === 'live' && s.bomb.from === me && pretend.fussy && Date.now() - pretend.since > 900) { const who = s.round.who.find((id) => id !== me && canCall(s, id)), b = who && call(who, s.bomb.i); if (b) room.put({ bomb: b }); }
  else if (s.stage === 'boom' && s.victim !== me && due) nextRound(fresh(s.round.used, 1)[0], s.victim);
}
setInterval(pretend, 250);

/* ---------- the room ---------- */
const seated = () => me && players().some((p) => p.id === me);
function sit() {
  const now = players(), old = person(me);
  if (now.length >= MOST) return;
  const taken = new Set(now.map((p) => p.c)), all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => room.get(k)), used = now.map((p) => p.name.toLowerCase());
  let name = clean(read(localStorage, 'party-name')) || 'Guest';
  for (let n = 2, base = name; used.includes(name.toLowerCase()); n++) name = clean(base.slice(0, 9)) + ' ' + n;
  const free = [...Array(MOST).keys()].filter((c) => !taken.has(c));
  room.put({ ['p:' + me]: { name, at: Math.max(-1, ...all.map((p) => p.at)) + 1, c: old && !taken.has(old.c) ? old.c : any(free) } });
  SFX.join();
}
let saved = '', opened = 0, removed = false, beaten = false;
function enter(code, { state = {}, id, ahead = null, make } = {}) {
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; was = '';
  if (make) { state = { open: [true, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0, c: random(MOST) }, 2, me] }; ahead = 0; }
  if (make && code === 'SOLO') ['Eevee', 'Sydney', 'Goose', 'Waffles', 'Big Tony'].forEach((name, i) => { state['p:' + newId()] = [{ name, at: i + 1, c: (state['p:' + me][0].c + 1 + i * 2 + (i > 3)) % MOST }, 3 + i, me]; });
  if (!LONE) history.replaceState(null, '', code === 'SOLO' ? location.pathname : '#' + code);
  room = new Crowd({ game: KEY, code, id: me, state, ahead, valid, onchange: changed });
  room.live = () => { const s = stand(); return s.stage === 'live' || s.stage === 'ready'; };
  stayOn(); draw();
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
      else if (room.joined && room.synced && players().length < MOST) room.spread('sit', 1800, () => { if (!seated() && !removed) sit(); });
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
  if (seated()) { // never walk off with the bomb
    const b = pass(me);
    room.put({ ...(b && { bomb: b }), ['p:' + me]: { ...person(me), gone: true } });
  }
  const r = room; room = null; setTimeout(() => r.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(KEY); } catch {}
  home();
}
async function stayOn() { try { if (room && !document.hidden) await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);

/* ---------- sounds ---------- */
function noise(t, d, v, from, to) {
  if (muted || !ac || ac.state !== 'running') return;
  const a = ac.currentTime + t, buf = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(), low = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; low.type = 'lowpass'; low.frequency.setValueAtTime(from, a); low.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.0001, a + d);
  src.connect(low).connect(g).connect(ac.destination); src.start(a);
}
const boom = (near) => { noise(0, near ? 1.5 : .9, near ? .9 : .4, 2600, 60); tone(150, 0, .9, near ? .5 : .2, 'sine', 32); if (near) tone(90, .05, 1.1, .3, 'triangle', 28); };
const arrive = () => { noise(0, .16, .2, 900, 3000); for (const t of [.05, .17]) tone(880, t, .11, .2, 'square', 870); };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
/* Only the phone with the bomb ticks, so you hear where it is. It speeds up with the round and not with the fuse, which would give the moment away */
let ticking = 0;
function tick() {
  ticking = 0;
  if (!room || room.closed || document.hidden) return;
  const s = stand();
  if (s.stage !== 'live' || s.bomb.on !== me) return;
  tick.odd = !tick.odd;
  tone(tick.odd ? 1250 : 940, 0, .045, .2, 'square', tick.odd ? 1100 : 800);
  const b = document.querySelector('.hot .bomb');
  if (b && !still.matches) b.animate([{ transform: 'none' }, { transform: `scale(1.045) rotate(${tick.odd ? 2 : -2}deg)` }, { transform: 'none' }], { duration: 150 });
  ticking = setTimeout(tick, 620 - 360 * Math.min(1, (room.now() - s.round.go) / 45000) + random(50));
}

/* ---------- screens ---------- */
function view(name, html) { // only what changed is drawn again
  const main = $('main');
  if (view.last === html) return false;
  const same = view.now === name, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.now = name;
  main.innerHTML = html; main.className = name; document.documentElement.dataset.mood = name;
  if (!same) { scrollTo(0, 0); if (name !== 'hot' && name !== 'cool') main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  return true;
}
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const title = `<div class="hero">${HERO}</div><h1>Short Fuse</h1><p class="pitch">The bomb jumps from phone to phone. Name something that fits, out loud, and get rid of it.</p>`;
const label = (cat, cls = '') => { const t = category(cat); return `<div class="label ${cls}"><p style="--k:${t.length > 44 ? .66 : t.length > 30 ? .8 : t.length > 18 ? .92 : 1.12}">${esc(t)}</p></div>`; };
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; was = '';
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title}<p id="msg" role="alert">${esc(msg)}</p>${back ? button('back', `Go back to ${esc(old.code)}`) : ''}${nameField()}
    ${LONE ? button('solo', 'Try it with pretend players') + '<p class="small">This private copy can’t link phones, so five pretend players take the other seats.</p>'
    : button('open', 'Start a room', '', back ? 'plain' : '') + `<form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>
    <p class="small">2 to 10 players, each on their own phone, in one room or on a call. <button class="link" data-do="solo">Try it alone with pretend players</button></p>`}`);
  const form = document.querySelector('.join');
  if (form) form.onsubmit = (e) => { e.preventDefault(); const c = $('typed').value.trim().toUpperCase(); if (!CODE.test(c)) return say('A code is four letters, like KRTB. It never has vowels.'); if (named()) enter(c); };
}
function invited(code) { view('home', `${title}<p id="msg" role="alert"></p>${nameField()}${button('enter', `Join ${code}`, `data-v="${code}"`)}${plain('home', 'Start my own room')}`); }
const say = (text) => { const m = $('msg'); if (m) m.textContent = text; };
function named() {
  const name = clean($('name').value);
  if (!name) { say('Type your name first, so the others know who you are.'); $('name').focus(); return false; }
  write(localStorage, 'party-name', name); return true;
}
const wait = (head, text, more) => view('wait', `<div class="hero">${HERO}</div><h2>${head}</h2><p>${text}</p>${more}`);

let was = '', had = '', timer = 0, sentAt = 0;
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').innerHTML = solo() ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 7000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return players().length < MOST ? wait(`Joining ${room.code}`, 'One moment.', plain('leave', 'Cancel')) : wait(`${room.code} is full`, 'Ten is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand(), now = s.round ? s.round.r + s.stage : 'lobby';
  clearTimeout(timer);
  if (s.round) { // the next moment something happens by itself
    const t = room.now(), next = [s.round.go - 3000, s.round.go - 2000, s.round.go - 1000, s.round.go, s.at, s.at + LATE, s.bomb.at + CALL, s.at + 12000].filter((x) => x > t);
    if (next.length) timer = setTimeout(draw, Math.min(...next) - t + 5);
  }
  if (now !== was) {
    const news = was !== '', before = was; was = now;
    if (s.stage !== 'lobby' && !$('over').hidden && $('over').dataset.kind !== 'help') close();
    if (s.stage === 'ready') { note(s.round.cat); if (news) SFX.deal(); }
    if ((s.stage === 'boom' || s.stage === 'over') && s.victim && before === s.round.r + 'live') {
      const near = s.victim === me; boom(near); if (near) buzz([500, 80, 300]);
      if (!still.matches) { $('flash').className = ''; void $('flash').offsetWidth; $('flash').className = 'go'; }
    }
    if (s.stage === 'over' && news) setTimeout(() => s.won === me ? SFX.good() : 0, 200);
  }
  const mine = s.stage === 'live' && s.bomb.on === me, hold = mine ? s.round.r + s.bomb.i : '';
  if (hold !== had) { had = hold; if (mine) { arrive(); buzz([180, 60, 180]); } }
  if (mine && !ticking) ticking = setTimeout(tick, 380);
  ({ lobby, ready, live: mine ? hot : cool, boom: blown, over: ended })[s.stage](s);
}

const seats = () => players().map((p) => `<li>${match(p.color)}<b>${esc(p.name)}</b>${p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}</li>`).join('');
const choice = (act, now, all, name) => `<div class="pick" role="group" aria-label="${name}" style="--n:${all.length}">${all.map(([v, text]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${String(now) === String(v)}">${text}</button>`).join('')}</div>`;
function lobby() {
  const now = players(), n = now.length, aim = !!room.get('aim');
  view('lobby', `${solo() ? '<h2>Trying it alone</h2>' : `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}`}
    <ul class="seats">${seats()}${n < 2 ? '<li class="free"><b>Waiting for someone</b></li>' : ''}</ul>
    <h2>Lives</h2>${choice('lives', livesFor(Math.max(2, n)), [[1, '1'], [2, '2'], [3, '3']], 'Lives')}
    <h2>Who gets the bomb next</h2>${choice('aim', aim, [[false, 'Surprise'], [true, 'You choose']], 'Who gets the bomb next')}
    ${button('start', n > 1 ? `Light the fuse with ${n}` : 'Waiting for one more', n > 1 ? '' : 'disabled')}${solo() ? '' : '<p class="small">Anyone can start. Up to 10 can play.</p>'}`);
}
const strip = (s, on) => `<ul class="strip" aria-label="Players">${s.round.who.map((id) => `<li class="${id === on ? 'on' : ''} ${s.left[id] && s.here(id) ? '' : 'dead'}">${face(id, s.left[id] && s.here(id) ? '' : 'out')}<b>${esc(id === me ? 'You' : nameOf(id))}</b>${s.round.max > 1 ? `<span class="lives" role="img" aria-label="${many(s.left[id], 'life', 'lives')} left">${Array.from({ length: s.round.max }, (_, i) => MINI(i < s.left[id])).join('')}</span>` : ''}</li>`).join('')}</ul>`;
const starter = (s) => s.round.first === me ? 'You start' : `${esc(nameOf(s.round.first))} starts`;
function ready(s) {
  const n = Math.ceil((s.round.go - room.now()) / 1000);
  if (n < 4 && ready.n !== s.round.r + n) { ready.n = s.round.r + n; tone(520, 0, .12, .14, 'square', 500); }
  view('ready', `<p class="lead">${s.round.by ? `${s.round.by === me ? 'You' : esc(nameOf(s.round.by))} picked` : 'The first category'}</p>${label(s.round.cat, 'grand')}
    <div class="first">${face(s.round.first, 'hot')}<h2>${starter(s)}</h2></div><p class="count" role="status">${n > 3 ? '' : Math.max(1, n)}</p>`);
}
function hot(s) {
  const aim = !!room.get('aim') && s.alive.length > 2, to = targets(s, me);
  const back = s.bomb.back ? `${esc(nameOf(s.bomb.back))} says that didn’t count. Say another one!` : '';
  const undo = canCall(s, me) ? plain('call', `${esc(nameOf(s.bomb.from))}’s didn’t count`, `data-v="${s.bomb.i}"`) : '';
  const html = `${label(s.round.cat)}${back ? `<p class="lead back-note" role="alert">${back}</p>` : ''}
    ${aim ? `<div class="held">${BOMB}</div><p class="lead">Say it, then throw it to</p><ul class="aims" style="--many:${to.length}">${to.map((id) => `<li><button data-do="pass" data-v="${id}">${face(id)}<b>${esc(nameOf(id))}</b></button></li>`).join('')}</ul>`
      : `<button class="throw" data-do="pass">${BOMB}<span class="b">Said it? Pass it!</span></button>`}<div class="under">${undo}</div>`;
  const main = $('main'), fresh = hot.i !== s.round.r + s.bomb.i; hot.i = s.round.r + s.bomb.i;
  if (view('hot', html) && fresh && !still.matches) main.querySelector('.bomb').parentNode.animate([{ transform: 'translateY(-70vh) rotate(-50deg)' }, { transform: 'translateY(14px) rotate(6deg)', offset: .75 }, { transform: 'none' }], { duration: 330, easing: 'ease-out' });
}
function cool(s) {
  const on = s.bomb.on, can = canCall(s, me), me2 = s.round.who.includes(me) && s.left[me];
  const text = s.bomb.back ? `${esc(nameOf(s.bomb.back))} sent it back` : s.bomb.from === me ? 'Nice. It’s gone, for now' : s.bomb.from ? `from ${esc(nameOf(s.bomb.from))}` : 'has to go first';
  view('cool', `${label(s.round.cat)}<div class="holder" data-i="${s.bomb.i}">${face(on, 'hot')}${BOMB}</div><h2 role="status">${esc(nameOf(on))} has it</h2><p class="lead">${text}</p>
    <div class="under">${can ? plain('call', `${esc(nameOf(s.bomb.from))}’s didn’t count`, `data-v="${s.bomb.i}"`) : ''}</div>${strip(s, on)}
    ${me2 ? '' : `<p class="small">${s.round.who.includes(me) ? 'You’re out, but you still judge the answers.' : 'You’re in from the next game. Help judge the answers.'}</p>`}`);
}
const cards = (s) => { if (cards.r !== s.round.r) { cards.r = s.round.r; cards.all = fresh(s.round.used, 3); } return cards.all; };
function blown(s) {
  const mine = s.victim === me, name = esc(nameOf(s.victim)), left = s.left[s.victim], slow = !mine && (room.now() > s.at + 12000 || !s.here(s.victim));
  const picks = mine || slow ? `<h2 class="next">${mine ? 'Pick the next category' : `Pick one for ${name}`}</h2><div class="cards">${cards(s).map((i) => `<button data-do="cat" data-v="${i}">${esc(CATEGORIES[i])}</button>`).join('')}</div>${plain('own', 'Write your own')}`
    : `<p class="lead">${name} picks the next category</p>`;
  view('boom', `<div class="bang">${BOOM}${face(s.victim, 'out')}</div><h1>${mine ? 'You blew up!' : `${name} blew up!`}</h1>
    <p>${left ? `${many(left, 'life', 'lives')} left.` : mine ? 'You’re out, but you still judge the answers.' : 'Out of the game.'}</p>${picks}${strip(s, '')}`);
}
function ended(s) {
  const last = s.won ? [s.won] : [], order = [...last, ...[...s.outs].reverse().filter((id) => id !== s.won)], rest = s.round.who.filter((id) => !order.includes(id));
  const rows = [...order, ...rest].map((id, i) => `<li class="${id === s.won ? 'won' : ''}"><span>${i + 1}</span>${face(id, id === s.won ? '' : 'out')}<b>${esc(nameOf(id))}</b><small>${s.wins[id] ? many(s.wins[id], 'win') : ''}</small></li>`).join('');
  view('over', `<div class="bang champ">${BOOM}${s.won ? face(s.won) : ''}</div><h1>${!s.won ? 'Nobody’s left' : s.won === me ? 'You win!' : `${esc(nameOf(s.won))} wins!`}</h1>
    <p>${s.victim ? `${s.victim === me ? 'You' : esc(nameOf(s.victim))} blew up last.` : 'Everyone else left.'}</p><ol class="ends">${rows}</ol>
    ${players().length > 1 ? button('again', 'Play again') : ''}${plain('lobby', 'Back to the room')}`);
}

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>Don’t be the one holding the bomb when it goes off. Last one left wins.</p>
  <h3>Playing</h3><p>Everyone sees the same category. When the bomb lands on your phone, it turns red and starts ticking. Say something that fits, out loud, then tap to pass it on. No repeats.</p><p>The fuse is different every time, and nobody can see it. The ticking speeds up, but that doesn’t mean it’s about to blow.</p>
  <h3>That didn’t count</h3><p>If someone says nothing, repeats one, or says something silly, tap the button to send the bomb back to them. You can do that once a round. Whoever has the bomb can’t, unless only two of you are left.</p>
  <h3>Boom</h3><p>You lose a life, and pick the next category or write your own. Somebody else starts. Players who are out keep judging the answers.</p>
  <h3>Before you start</h3><p>Pick 1 to 3 lives. With Surprise, the bomb jumps to anyone. With You choose, you tap who gets it.</p>
  <h3>Tips</h3><p>Think of your next answer while someone else has the bomb. Keep the sound on, so everyone hears where it is.</p>${button('close', 'Got it')}`);
const menu = () => sheet('room', `${solo() ? '<h2>Menu</h2>' : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul><p class="small">Someone new joins from the next game.</p>${button('share', 'Send invite link')}`}${plain('leave', solo() ? 'Stop playing' : 'Leave the room')}${plain('close', 'Close')}`);
const ownSheet = () => {
  sheet('own', `<h2>Your category</h2><form id="write"><label class="field"><span>Name...</span><input id="own" maxlength="60" autocomplete="off" enterkeyhint="go" placeholder="Things Goose would eat"></label>${button('use', 'Play this one')}</form>${plain('close', 'Back to the three')}`);
  $('own').focus(); $('write').onsubmit = (e) => { e.preventDefault(); DO.use(); };
};

/* ---------- taps ---------- */
const mayPick = () => { const s = stand(); return s.stage === 'boom' && (s.victim === me || room.now() > s.at + 12000 || !s.here(s.victim)); };
function choose(cat) { // only the victim's phone answers, so it goes at once. When the others step in, one of them is enough
  if (!mayPick()) return;
  const s = stand(), r = s.round.r, go = () => { if (stand().round?.r === r) nextRound(cat, me); };
  s.victim === me ? go() : room.soon('next', go, 100);
}
const DO = {
  open: () => named() && enter(newCode(), { make: true }),
  solo: () => { if (!clean($('name').value)) $('name').value = 'You'; if (named()) enter('SOLO', { make: true }); },
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, KEY) || read(localStorage, KEY), state = {}; for (const [k, e] of Object.entries(old.state || {})) if (Array.isArray(e) && valid(k, e[0])) state[k] = e; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  home: () => home(), leave, close, own: ownSheet, sit: () => { removed = false; sit(); draw(); },
  out: (id) => { if (person(id) && !room.awake(id)) room.soon('out' + id, () => { if (!person(id).gone && !room.awake(id)) room.put({ ['p:' + id]: { ...person(id), gone: true } }); if (!$('over').hidden) menu(); }); },
  share: async (_, b) => {
    const url = location.origin + location.pathname + '#' + room.code, word = b.textContent, tell = (w) => { b.textContent = w; setTimeout(() => { b.textContent = word; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  lives: (v) => room.soon('lives', () => { if (stand().stage === 'lobby' && room.get('lives') !== +v) room.put({ lives: +v }); }),
  aim: (v) => room.soon('aim', () => { if (stand().stage === 'lobby' && !!room.get('aim') !== (v === 'true')) room.put({ aim: v === 'true' }); }),
  start: () => room.soon('start', () => stand().stage === 'lobby' && startGame(), 100),
  again: () => { const r = stand().round?.r; room.soon('start', () => { const s = stand(); if (s.stage === 'over' && s.round.r === r) startGame(); }, 100); },
  lobby: () => room.soon('start', () => { const s = stand(); if (s.stage === 'over') room.put({ round: null, keep: { wins: s.wins, used: s.round.used } }); }),
  pass: (to) => { const b = pass(me, to); if (b) { noise(0, .22, .25, 3000, 500); buzz(40); room.put({ bomb: b }); } },
  call: (i) => room.soon('call', () => { const b = call(me, +i); if (b) room.put({ bomb: b }); }),
  cat: (v) => choose(+v),
  use: () => { const t = tidy($('own').value); if (!t) return $('own').focus(); if (mayPick()) { choose(t); close(); } }
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
  if (b.type === 'submit' && b.form) return; // the form sends it
  if (b.dataset.do !== 'pass') SFX.tap();
  DO[b.dataset.do](b.dataset.v, b);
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
