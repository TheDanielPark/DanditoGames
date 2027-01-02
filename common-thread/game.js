/* Common Thread: everyone solves the same sixteen words, each on their own phone, then compares.

   The shared state (see party/room.js), from which every phone works out its own screen:
     open         true once the room exists
     p:<id>       a player { name, at (order of joining), c (color), gone }
     h:<id>       which of the game's own puzzles this player has had, as bits in hex
     own          { by, n }       puzzles come from a list on this player's phone
     up           { k, p }        the next puzzle from that list, kept ready so that anyone can start it
     round        { r, n, k, p, o, who, wins }    p: four of [title, [four words]], easiest first; o: where the words lie
     d:<id>       { r, g, q }     a player's guesses, each four word numbers in hex (group * 4 + place); q: gave up
     x:<id>       { r }           the others went on without this player
     n:<id>       { r }           ready for the next puzzle, which starts once everyone is */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, MOST = 6, WRONG = 4, KEEP = 24 * 3600e3, KEY = 'common-thread';
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
const mix = (a) => { for (let i = a.length; i-- > 1;) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const still = matchMedia('(prefers-reduced-motion:reduce)');

const puzzleOk = (p) => Array.isArray(p) && p.length === 4 && p.every((g) => Array.isArray(g) && typeof g[0] === 'string' && g[0] && g[0].length <= 160 && Array.isArray(g[1]) && g[1].length === 4 && g[1].every((w) => typeof w === 'string' && w && w.length <= 60)) && new Set(p.flatMap((g) => g[1])).size === 16;
function valid(key, v) {
  if (key === 'open') return v === true;
  if (v === null) return ['round', 'own', 'up'].includes(key);
  const [kind, id] = key.split(':');
  if (id !== undefined && !ID.test(id)) return false;
  if (kind === 'h') return !!id && typeof v === 'string' && /^[0-9a-f]{1,200}$/.test(v);
  if (!v || typeof v !== 'object') return false;
  if (kind === 'p') return !!id && typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && int(v.c, 0, 5);
  if (key === 'own') return ID.test(v.by) && int(v.n, 1, 1e5);
  if (key === 'up') return typeof v.k === 'string' && v.k.length < 40 && puzzleOk(v.p);
  if (key === 'round') return ID.test(v.r) && int(v.n, 1, 1e5) && typeof v.k === 'string' && v.k.length < 40 && puzzleOk(v.p) && Array.isArray(v.o) && v.o.length === 16 && new Set(v.o).size === 16 && v.o.every((i) => int(i, 0, 15))
    && Array.isArray(v.who) && int(v.who.length, 1, MOST) && v.who.every((i) => ID.test(i)) && !!v.wins && typeof v.wins === 'object' && Object.entries(v.wins).every(([i, n]) => ID.test(i) && int(n, 0, 1e5));
  if (!id || !ID.test(v.r)) return false;
  return kind === 'x' || kind === 'n' || (kind === 'd' && Array.isArray(v.g) && v.g.length <= 7 && v.g.every((g) => /^[0-9a-f]{4}$/.test(g) && new Set(g).size === 4));
}

/* ---------- pictures ---------- */
const THREADS = [['#e5484d', '#a32429'], ['#19a796', '#0c6b60'], ['#f27fb2', '#b94a7e'], ['#8a63d2', '#573a93'], ['#f08c2e', '#a9590f'], ['#5b6478', '#333a4a']];
const spool = (c) => `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M7 2h26l-4 8H11ZM11 36h18l4 8H7Z" fill="#d9a86a"/><path d="M7 2h26l-1.500 3h-23ZM8.500 41h23L33 44H7Z" fill="#b07f43"/><rect x="8" y="10" width="24" height="26" rx="3" fill="${THREADS[c][0]}"/><path d="m8 17 24-3M8 23l24-3M8 29l24-3M8 35l24-3" stroke="${THREADS[c][1]}" stroke-width="1.800"/></svg>`;
const BUTTON = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#f6f3ea"/><circle cx="13" cy="13" r="8.500" fill="none" stroke="#b9b3a0" stroke-width="1.500"/><path d="m10 10 6 6m0-6-6 6" stroke="#f0943a" stroke-width="2"/><g fill="#16203c"><circle cx="10" cy="10" r="1.700"/><circle cx="16" cy="10" r="1.700"/><circle cx="10" cy="16" r="1.700"/><circle cx="16" cy="16" r="1.700"/></g></svg>';
// four name tapes that one thread runs through
const HERO = `<svg viewBox="0 0 320 132" aria-hidden="true">${[['#f6cf46', 6, 20, -5], ['#7cc86c', 86, 46, 4], ['#74b3f0', 166, 18, -3], ['#c394ea', 242, 50, 6]].map(([c, x, y, a]) => `<g transform="rotate(${a} ${x + 35} ${y + 26})"><rect x="${x}" y="${y + 4}" width="70" height="52" rx="5" fill="#16203c"/><rect x="${x}" y="${y}" width="70" height="52" rx="5" fill="${c}"/><rect x="${x + 5}" y="${y + 5}" width="60" height="42" rx="2" fill="none" stroke="#16203c" stroke-opacity=".5" stroke-width="1.800" stroke-dasharray="5 4"/></g>`).join('')}<path d="M0 88C22 60 30 40 44 46s18 34 40 42 26-12 40-16 20 22 42 12 18-42 36-40 14 40 36 44 26-10 40-12 24 8 20 22-20 20-34 14" fill="none" stroke="#f0943a" stroke-width="4.500" stroke-linecap="round"/><path d="m266 104-34 20" stroke="#dfe5f2" stroke-width="4" stroke-linecap="round"/></svg>`;

/* ---------- puzzles ---------- */
let list = null; // this phone's own list: { name, p: [puzzle, ...] }
const loadList = () => { const l = read(localStorage, 'thread-list'); return l && Array.isArray(l.p) && l.p.length ? l : null; };
const keyOf = (p) => { let h = 5381; for (const c of p.flatMap((g) => g[1]).join()) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return 'own' + h.toString(36); };
/* A list is text with four lines for each puzzle, like "Yellow Group: TITLE: ONE, TWO, THREE, FOUR". Other lines are skipped */
function parse(text) {
  const all = []; let now = [], missed = 0;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(yellow|green|blue|purple)(?:\s+group)?\s*:\s*(.+)$/i);
    if (!m) continue;
    const c = ['yellow', 'green', 'blue', 'purple'].indexOf(m[1].toLowerCase()), cut = m[2].lastIndexOf(': ');
    if (c === 0) { if (now.length) missed++; now = []; } // the one before it never got its last line
    now[c] = [m[2].slice(0, Math.max(0, cut)).trim(), m[2].slice(cut + 2).split(',').map((w) => w.trim())];
    if (c === 3) { puzzleOk(now) ? all.push(now) : missed++; now = []; }
  }
  return { all, missed };
}
function takeFile(file) {
  const r = new FileReader();
  r.onerror = () => toast('That file didn’t open');
  r.onload = () => takeText(String(r.result), file.name.slice(0, 60));
  r.readAsText(file);
}
function takeText(text, name) {
  const { all, missed } = parse(text);
  if (!all.length) return toast('No puzzles found in that');
  list = { name, p: all };
  const kept = write(localStorage, 'thread-list', list);
  room.set('up', null); room.set('own', { by: me, n: all.length }); ready();
  close(); draw();
  toast(`${many(all.length, 'puzzle')} loaded${missed ? `, ${missed} skipped` : ''}${kept ? '' : '. This phone can’t keep them, so load them again next time'}`, 2600);
}
const had = (key) => { const v = read(localStorage, key); return Array.isArray(v) ? v : []; };
const note = (k) => { // this phone has now had puzzle k; the newest is last
  const key = k.startsWith('own') ? 'thread-had-own' : 'thread-had', was = had(key);
  if (was.at(-1) !== k) write(localStorage, key, [...was.filter((x) => x !== k), k]);
};
const bits = () => { let b = 0n; for (const k of had('thread-had')) if (int(+k, 0, PUZZLES.length - 1)) b |= 1n << BigInt(k); return b.toString(16); };
const seenBy = (id) => { const h = room.get('h:' + id); return h ? BigInt('0x' + h) : 0n; };
const fresh = () => { const all = players().map((p) => seenBy(p.id)); return PUZZLES.filter((_, i) => !all.some((b) => b >> BigInt(i) & 1n)).length; };
function choose(now) { // one that the fewest people here have had
  const all = players().map((p) => seenBy(p.id)), count = PUZZLES.map((_, i) => String(i) === now ? 99 : all.filter((b) => b >> BigInt(i) & 1n).length), least = Math.min(...count);
  const i = mix(count.flatMap((n, i) => n === least ? [i] : []))[0];
  return { k: String(i), p: PUZZLES[i] };
}
function ready() { // this phone holds the list, so it keeps the next puzzle waiting in the room
  const own = room.get('own');
  if (own?.by !== me) return;
  list ||= loadList();
  if (!list) { room.set('own', null); return; }
  const up = room.get('up'), now = room.get('round')?.k;
  if (up && up.k !== now) return;
  const was = had('thread-had-own'), all = list.p.map((p) => ({ k: keyOf(p), p })).filter((x) => x.k !== now);
  const unseen = all.filter((x) => !was.includes(x.k));
  const pick = unseen.length ? unseen[random(unseen.length)] : all.sort((a, b) => was.indexOf(a.k) - was.indexOf(b.k))[0];
  if (pick) room.set('up', pick);
}
const ownOn = () => { const own = room.get('own'); return own && person(own.by) && !person(own.by).gone ? own : null; };

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const person = (id) => room.get('p:' + id);
function players() { // everyone in the room, in the order they joined, each with a color of their own
  const free = [0, 1, 2, 3, 4, 5];
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, MOST);
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => person(id)?.name ?? 'Someone';
const face = (id) => spool(players().find((p) => p.id === id)?.color ?? person(id)?.c ?? 0);
const groupsIn = (g) => [...g].map((h) => parseInt(h, 16) >> 2);
const solves = (g) => new Set(groupsIn(g)).size === 1;
function progress(id, round) {
  const d = room.get('d:' + id), now = d?.r === round.r ? d : null, g = now?.g ?? [], found = [...new Set(g.filter(solves).map((x) => groupsIn(x)[0]))], wrong = g.filter((x) => !solves(x)).length;
  return { in: !!now || round.who.includes(id), g, found, wrong, quit: !!now?.q, done: found.length === 4 || wrong >= WRONG || !!now?.q };
}
function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const ids = [...new Set([...round.who, ...Object.keys(room.state).filter((k) => k.startsWith('d:')).map((k) => k.slice(2))])];
  const all = ids.map((id) => ({ id, ...progress(id, round), out: room.get('x:' + id)?.r === round.r, gone: !person(id) || !!person(id).gone })).filter((p) => p.in);
  const waiting = all.filter((p) => !p.done && !p.out && !p.gone);
  // most groups found, then fewest wrong guesses; the same on both is a shared win
  const ended = all.filter((p) => p.done && !p.out), rank = (p) => p.found.length * 10 - p.wrong, top = Math.max(...ended.map(rank));
  const best = ended.length > 1 ? ended.filter((p) => p.found.length && rank(p) === top).map((p) => p.id) : [];
  return { stage: waiting.length ? 'play' : 'done', round, all: all.sort((a, b) => b.done - a.done || rank(b) - rank(a)), waiting, best, mine: all.find((p) => p.id === me) };
}
function start(over) {
  const s = stand(), who = players().map((p) => p.id), wins = {}, own = ownOn();
  if (s.round && !over) for (const id of who) wins[id] = (s.round.wins[id] || 0) + (s.best.includes(id) ? 1 : 0);
  let next = null;
  if (own) {
    const up = room.get('up');
    if (up && up.k !== s.round?.k) next = up;
    else if (room.awake(own.by)) return toast(`Getting the next puzzle from ${nameOf(own.by)}’s phone. Try again in a moment.`, 2200);
  }
  next ||= choose(s.round?.k);
  room.set('round', { r: newId(), n: s.round && !over ? s.round.n + 1 : 1, k: next.k, p: next.p, o: mix([...Array(16).keys()]), who, wins });
}

const unready = (s) => players().filter((p) => room.get('n:' + p.id)?.r !== s.round.r).map((p) => p.id);
function goOn() { // everyone pressed Next, and the first phone that's awake deals
  const s = stand();
  if (s.stage === 'done' && !unready(s).length && players().find((p) => room.awake(p.id))?.id === me) start(false);
}

/* ---------- the room ---------- */
const seated = () => me && players().some((p) => p.id === me);
function sit() {
  const now = players(), old = person(me);
  if (now.length >= MOST) return;
  const taken = new Set(now.map((p) => p.c)), all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => room.get(k)), used = now.map((p) => p.name.toLowerCase());
  let name = clean(read(localStorage, 'party-name')) || 'Guest';
  for (let n = 2, base = name; used.includes(name.toLowerCase()); n++) name = clean(base.slice(0, 10)) + ' ' + n;
  const c = old && !taken.has(old.c) ? old.c : [0, 1, 2, 3, 4, 5].find((c) => !taken.has(c));
  room.set('p:' + me, { name, at: Math.max(-1, ...all.map((p) => p.at)) + 1, c });
  SFX.join();
}
let saved = '', opened = 0, removed = false, beaten = false, sitting = 0;
function enter(code, { state = {}, id, ahead = null, make } = {}) {
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; B = null;
  if (make) { state = { open: [true, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0, c: random(6) }, 2, me] }; ahead = 0; }
  if (!LONE) history.replaceState(null, '', '#' + code);
  room = new Room({ game: KEY, code, id: me, state, ahead, valid, onchange: changed });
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
      else if (mine && !mine.gone) { beaten = true; return room.set('p:' + me, { ...mine, gone: true }); } // two came for the last place, and the other was first
      else if (room.joined && room.synced && Date.now() > sitting) { sitting = Date.now() + 300; return sit(); }
    }
    if (seated()) {
      const now = bits();
      if (room.get('h:' + me) !== now && (now !== '0' || room.get('h:' + me))) return room.set('h:' + me, now);
      ready(); goOn();
    }
    const mark = room.mark();
    if (mark !== saved) {
      saved = mark;
      const game = { code: room.code, id: me, state: room.state, ahead: room.ahead, at: Date.now() };
      write(sessionStorage, KEY, game); write(localStorage, KEY, game);
    }
  }
  draw();
}
function leave() {
  if (room.get('own')?.by === me) room.set('own', null);
  if (seated()) room.set('p:' + me, { ...person(me), gone: true });
  const r = room; room = null; setTimeout(() => r.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(KEY); } catch {}
  home();
}
async function stayOn() { try { if (room && !document.hidden) await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);

/* ---------- screens ---------- */
function view(name, html) { // only what changed is drawn again
  const main = $('main');
  if (view.last === html) return false;
  const same = view.now === name, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.now = name;
  main.innerHTML = html; main.className = name;
  if (!same) { scrollTo(0, 0); main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  return true;
}
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const title = `<div class="hero">${HERO}</div><h1>Common Thread</h1><p class="pitch">Sixteen words, four hidden groups. Everyone gets the same puzzle on their own phone.</p>`;
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; B = null;
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title}<p id="msg" role="alert">${esc(msg)}</p>${back ? button('back', LONE ? 'Go back to your game' : `Go back to ${esc(old.code)}`) : ''}${nameField()}
    ${button('open', LONE ? 'Play alone' : 'Start a room', '', back ? 'plain' : '')}${LONE ? '<p class="small">This private copy can’t link phones, so it only plays alone. Everything else works as it will online.</p>'
    : '<p class="small">2 to 6 players. You can also start alone and let the others join later.</p><form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>'}`);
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

function draw() {
  if (!room || room.closed) return;
  $('code').hidden = LONE && !room.get('round'); $('code').innerHTML = LONE ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = LONE || room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 7000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return wait(`${room.code} is full`, 'Six is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand();
  if (s.stage === 'lobby') { B = null; return lobby(); }
  if (!s.mine && s.stage === 'play') return wait('They’ve already started', `${esc(names(s.waiting.map((p) => nameOf(p.id))))} ${s.waiting.length > 1 ? 'are' : 'is'} working on a puzzle. There’s no time limit, so you can still do the same one.`, button('joinin', 'Play this one too'));
  play(s);
}
const seats = () => players().map((p) => `<li>${spool(p.color)}<b>${esc(p.name)}</b>${p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}</li>`).join('');
function source() {
  const own = ownOn(), left = fresh();
  return `<h2>Puzzles</h2><div class="pick" role="group" aria-label="Which puzzles"><button data-do="ours" aria-pressed="${!own}">The game’s own</button><button data-do="list" aria-pressed="${!!own}">${own ? `${own.by === me ? 'Your' : esc(nameOf(own.by)) + '’s'} list` : 'Your own list'}</button></div>
    <p class="small">${own ? `${many(own.n, 'puzzle')}, kept on ${own.by === me ? 'your' : esc(nameOf(own.by)) + '’s'} phone.` : left ? `${left} of ${PUZZLES.length} are new to everyone here.` : `Someone here has had each of the ${PUZZLES.length}, so some will come back.`}</p>`;
}
function lobby() {
  const now = players();
  view('lobby', `${LONE ? '' : `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}<ul class="seats">${seats()}${now.length < 2 ? '<li class="free"><b>Waiting for someone</b></li>' : ''}</ul>`}${source()}
    ${button('start', now.length > 1 ? `Start with ${now.length} players` : LONE ? 'Start' : 'Start alone for now')}${LONE ? '' : '<p class="small">Anyone can start. Up to 6 can play, and latecomers can still join a puzzle.</p>'}`);
}

/* ---------- the puzzle ---------- */
let B = null; // what this phone shows of the round: { r, order, sel, shown, busy, over }
const word = (i) => B.p[i >> 2][1][i & 3];
function play(s) {
  if (B?.r !== s.round.r || view.now !== 'play') {
    const fresh = !!B && B.r !== s.round.r || view.now === 'lobby', mine = s.mine ?? { found: [0, 1, 2, 3], done: true }, rest = mine.done ? [0, 1, 2, 3].filter((g) => !mine.found.includes(g)) : [];
    B = { r: s.round.r, p: s.round.p, shown: [...mine.found, ...rest], sel: new Set(), busy: false, over: mine.done };
    B.order = s.round.o.filter((i) => !B.shown.includes(i >> 2));
    view.last = null;
    view('play', `<ul id="others" aria-label="The others"></ul><div id="grid"><div id="cells"></div></div><div id="under"></div>`);
    cells(); play.under = play.strip = '';
    if (!$('over').hidden && $('over').dataset.kind !== 'help') close();
    note(s.round.k);
    if (fresh) { SFX.deal(); try { navigator.vibrate?.(60); } catch {} }
  }
  const others = s.all.filter((p) => p.id !== me), strip = B.over ? '' : others.sort((a, b) => a.id < b.id ? -1 : 1).filter((p) => !p.gone).map((p) => `<li class="${room.awake(p.id) || p.done ? '' : 'asleep'}">${face(p.id)}<div>${esc(nameOf(p.id))}${p.done ? (p.found.length === 4 ? ': all 4' : ': finished') : ''}<div class="bits" role="img" aria-label="${many(p.found.length, 'group')} found">${[0, 1, 2, 3].map((i) => `<i class="${i in p.found ? 'c' + p.found[i] : ''}"></i>`).join('')}</div></div></li>`).join('');
  if (play.strip !== strip) $('others').innerHTML = play.strip = strip;
  $('cells').className = B.over ? 'over' : '';
  const html = B.over ? ending(s) : `<p id="left" aria-label="${WRONG - s.mine.wrong} wrong guesses left"><span>Guesses left</span></p><div class="acts">${plain('shuffle', 'Shuffle')}${plain('clear', 'Clear')}${button('guess', 'Submit')}</div>`;
  if (play.under !== (B.over ? html : 'playing')) { // the buttons stay put while playing, so a tap never lands on a new one
    play.under = B.over ? html : 'playing'; $('under').innerHTML = html;
    if (!B.over) for (let i = 0; i < WRONG; i++) $('left').insertAdjacentHTML('beforeend', BUTTON);
  }
  if (!B.over) { [...$('left').querySelectorAll('svg')].forEach((b, i) => b.classList.toggle('off', i >= WRONG - s.mine.wrong)); $('left').setAttribute('aria-label', `${WRONG - s.mine.wrong} wrong guesses left`); picks(); }
}
const fit = (w) => Math.max(4, ...w.split(/[\s-]+/).map((x) => [...x].length), [...w].length / 2.7).toFixed(1);
function cells() {
  const band = (g) => { const [t, w] = B.p[g], long = w.join(', ').length > 38 || t.length > 34; return `<div class="band c${g} ${long ? 'tight' : ''}" data-g="${g}"><b>${esc(t)}</b><span>${esc(w.join(', '))}</span></div>`; };
  $('cells').innerHTML = B.shown.map(band).join('') + B.order.map((i) => `<button class="w" data-do="word" data-v="${i}" style="--n:${fit(word(i))}" aria-pressed="${B.sel.has(i)}">${esc(word(i))}</button>`).join('');
}
function picks() {
  for (const b of $('cells').querySelectorAll('.w')) b.setAttribute('aria-pressed', B.sel.has(+b.dataset.v));
  const set = (act, off) => { const b = $('under').querySelector(`[data-do=${act}]`); if (b && b.disabled !== off) b.disabled = off; };
  set('guess', B.sel.size !== 4 || B.busy); set('clear', !B.sel.size || B.busy); set('shuffle', B.busy);
}
const tile = (i) => $('cells').querySelector(`[data-v="${i}"]`);
async function move(order) { // the words slide to their new places
  const was = new Map(B.order.map((i) => [i, tile(i).getBoundingClientRect()])), focus = document.activeElement?.dataset?.v;
  B.order = order;
  for (const i of order) $('cells').append(tile(i));
  if (focus) tile(focus)?.focus({ preventScroll: true });
  if (still.matches) return;
  await Promise.all(order.map((i) => { const a = was.get(i), b = tile(i).getBoundingClientRect(); return tile(i).animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, {}], { duration: 340, easing: 'cubic-bezier(.3,.9,.3,1)' }).finished; }));
}
const reveal = async (g) => { // four words go to the top and become one band
  const now = B, four = B.order.filter((i) => i >> 2 === g);
  await move([...four, ...B.order.filter((i) => i >> 2 !== g)]);
  if (B !== now || view.now !== 'play') return false;
  B.order = B.order.filter((i) => i >> 2 !== g); B.shown.push(g); B.sel.clear(); cells();
  if (!still.matches) $('cells').querySelector(`[data-g="${g}"]`).animate([{ transform: 'scale(1.06)', filter: 'brightness(1.3)' }, { transform: 'none', filter: 'none' }], { duration: 320, easing: 'ease-out' });
  for (const [i, f] of [440, 550, 660].entries()) tone(f * (1 + g * .12), i * .07, .22, .09, 'triangle');
  return true;
};
async function submit() {
  const s = stand(), now = B;
  if (!s.mine || s.mine.done || B.busy || B.sel.size !== 4) return;
  const four = [...B.sel].sort((a, b) => a - b), g = four.map((i) => i.toString(16)).join('');
  if (s.mine.g.includes(g)) return toast('You already tried those four');
  const count = [0, 0, 0, 0]; for (const i of four) count[i >> 2]++;
  const most = Math.max(...count);
  B.busy = true;
  room.set('d:' + me, { r: s.round.r, g: [...s.mine.g, g] });
  const gone = () => B !== now || view.now !== 'play';
  if (!still.matches) { four.sort((a, b) => B.order.indexOf(a) - B.order.indexOf(b)).forEach((i, k) => tile(i).animate([{ translate: '0' }, { translate: '0 -9px' }, { translate: '0' }], { duration: 240, delay: k * 80 })); await pause(520); if (gone()) return; }
  if (most === 4) { if (!await reveal(four[0] >> 2)) return; }
  else {
    tone(220, 0, .18, .12, 'triangle', 170); tone(165, .14, .28, .12, 'triangle', 120);
    if (!still.matches) for (const i of four) tile(i).animate([0, -6, 6, -5, 5, 0].map((x) => ({ translate: x + 'px' })), { duration: 340 });
    toast(most === 3 ? 'One away...' : s.mine.wrong + 1 < WRONG ? 'Not a group' : 'Out of guesses');
  }
  await finish(now);
}
async function finish(now) {
  const mine = stand().mine;
  if (mine?.done) {
    const lost = mine.found.length < 4;
    if (lost) { B.sel.clear(); picks(); await pause(1300); for (const g of [0, 1, 2, 3].filter((g) => !mine.found.includes(g))) { if (B !== now || view.now !== 'play' || !await reveal(g)) return; await pause(450); } }
    else { toast(['No mistakes!', 'You got them all!', 'You got them all!', 'Just made it!'][mine.wrong]); for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, .15 + i * .1, .35, .1, 'triangle'); }
    if (B !== now) return;
    B.over = true;
  }
  B.busy = false; draw();
}
function ending(s) {
  const wins = (id) => (s.round.wins[id] || 0) + (s.stage === 'done' && s.best.includes(id) ? 1 : 0), group = s.all.length > 1;
  const rows = s.all.map((p) => {
    const text = p.out && !p.done ? 'Sitting this one out' : p.gone && !p.done ? 'Left the room' : !p.done ? `${p.found.length} of 4 groups so far` : `${p.found.length === 4 ? 'All 4 groups' : many(p.found.length, 'group')}, ${p.quit ? 'then gave up' : p.wrong ? many(p.wrong, 'wrong guess', 'wrong guesses') : 'no wrong guesses'}`;
    return `<li class="${s.stage === 'done' && s.best.includes(p.id) ? 'won' : ''}">${face(p.id)}<div><b>${esc(nameOf(p.id))}</b><small>${text}</small>${group && wins(p.id) ? `<small>${many(wins(p.id), 'win')} in this room</small>` : ''}</div>${p.done ? `<div class="cloth" aria-hidden="true">${p.g.map((g) => `<div>${groupsIn(g).map((c) => `<i class="c${c}"></i>`).join('')}</div>`).join('')}</div>` : ''}</li>`;
  }).join('');
  const head = s.stage !== 'done' ? `Waiting for ${esc(names(s.waiting.map((p) => nameOf(p.id))))}` : !group ? (s.mine?.found.length === 4 ? 'You got them all' : 'That was the answer') : !s.best.length ? 'Nobody wins this one'
    : s.best.length > 1 ? `${esc(names(s.best.map((id) => id === me ? 'you' : nameOf(id)).sort((a, b) => (a === 'you') - (b === 'you'))))} tie`.replace(/^you/, 'You') : s.best[0] === me ? 'You win this one!' : `${esc(nameOf(s.best[0]))} wins this one`;
  const left = s.stage === 'done' ? unready(s) : [], asleep = left.filter((id) => !room.awake(id));
  const next = () => players().length < 2 ? button('next', 'Next puzzle') + plain('lobby', LONE ? 'Change puzzles' : 'Back to the room')
    : (left.includes(me) ? button('next', 'Next puzzle') : button('next', 'You’re ready', 'disabled')) + `<p class="small" role="status">${left.length === players().length ? 'The next puzzle starts when everyone has pressed Next.' : left.length === 1 && left[0] === me ? 'Everyone else is ready.' : `Waiting for ${esc(names(left.map((id) => id === me ? 'you' : nameOf(id)).sort((a, b) => (a === 'you') - (b === 'you'))))} to press Next.`}</p>`
      + asleep.filter((id) => id !== me).map((id) => `<p class="small">${esc(nameOf(id))}’s phone looks asleep. <button class="link" data-do="nextfor" data-v="${id}">Go on without ${esc(nameOf(id))}</button></p>`).join('');
  return `<h2>${head}</h2><ul class="ends">${rows}</ul>${s.stage === 'done' ? next() : s.waiting.filter((p) => !room.awake(p.id)).map((p) => `<p class="small">${esc(nameOf(p.id))}’s phone looks asleep. <button class="link" data-do="skip" data-v="${p.id}">Go on without ${esc(nameOf(p.id))}</button></p>`).join('')}`;
}

/* ---------- pop-ups ---------- */
function toast(text, ms = 1700) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>The 16 words make four groups of four, and something links the words in each group. Find all four groups.</p>
  <h3>Playing</h3><p>Tap four words and press Submit. A right group moves to the top with its name. If three of your four belong together, you’ll see “One away...”.</p><p>You can be wrong four times, and the fourth ends your puzzle. Right groups don’t cost anything, and there’s no time limit.</p>
  <h3>The colors</h3><p>Yellow is the easiest, then green, then blue. Purple is the hardest, and often plays with the words themselves: how they sound, what’s hidden in them, or what comes before or after them.</p>
  <h3>Together</h3><p>Everyone gets the same words on their own phone. The little squares show how many groups the others have. Most groups wins, then fewest wrong guesses. If that’s the same, you both win.</p><p>The next puzzle starts once everyone has pressed Next.</p>
  <h3>Tips</h3><p>Some words fit two groups. If five words fit, leave that group and find another first. Shuffle helps you see the words with fresh eyes.</p>${button('close', 'Got it')}`);
function menu() {
  const s = stand(), busy = s.mine && !s.mine.done;
  sheet('room', `${LONE ? '<h2>Menu</h2>' : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul>${button('share', 'Send invite link')}`}${s.stage === 'lobby' ? '' : source()}
    ${busy ? plain('quit', 'Give up on this puzzle') : ''}${plain('leave', LONE ? 'Stop playing' : 'Leave the room')}${plain('close', 'Close')}`);
}
const listSheet = () => { list ||= loadList(); sheet('list', `<h2>Your own list</h2><p>Pick a text file with your own puzzles, or paste the text. It stays on this phone, and only the puzzle being played is sent to the others.</p>
  ${list ? button('mine', `Use ${esc(list.name)}, ${many(list.p.length, 'puzzle')}`) : ''}<label class="b ${list ? 'plain' : ''}">${list ? 'Pick another file' : 'Pick a file'}<input id="file" type="file" accept=".txt,text/plain"></label>
  <label class="field"><span>Or paste it here</span><textarea id="pasted" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>${plain('paste', 'Use what I pasted')}
  <p class="small">Each puzzle is four lines, in this order:<br>Yellow Group: FRUIT: FIG, PEAR, LIME, PLUM<br>Green Group: ...<br>Blue Group: ...<br>Purple Group: ...</p>${list ? plain('forget', 'Delete it from this phone') : ''}${plain('close', 'Close')}`); };

/* ---------- taps ---------- */
const DO = {
  open: () => named() && enter(newCode(), { make: true }),
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, KEY) || read(localStorage, KEY), state = {}; for (const [k, e] of Object.entries(old.state || {})) if (Array.isArray(e) && valid(k, e[0])) state[k] = e; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  home: () => home(), leave, close, sit: () => { removed = false; sit(); draw(); },
  out: (id) => { if (person(id) && !room.awake(id)) room.set('p:' + id, { ...person(id), gone: true }); if (!$('over').hidden) menu(); },
  share: async (_, b) => {
    const url = location.origin + location.pathname + '#' + room.code, was = b.textContent, tell = (w) => { b.textContent = w; setTimeout(() => { b.textContent = was; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  ours: () => { room.set('own', null); if (!$('over').hidden) menu(); }, list: () => (!ownOn() || ownOn().by === me) ? listSheet() : toast(`${nameOf(ownOn().by)}’s list is on`),
  mine: () => { room.set('own', { by: me, n: list.p.length }); ready(); close(); },
  paste: () => $('pasted').value.trim() ? takeText($('pasted').value, 'the pasted list') : toast('Paste your list in the box first'),
  forget: () => { list = null; try { localStorage.removeItem('thread-list'); } catch {} if (room.get('own')?.by === me) room.set('own', null); listSheet(); },
  start: () => stand().stage === 'lobby' && start(true),
  next: () => { const s = stand(); if (s.stage === 'done' && seated()) room.set('n:' + me, { r: s.round.r }); },
  nextfor: (id) => { const s = stand(); if (s.stage === 'done' && person(id) && !room.awake(id)) room.set('n:' + id, { r: s.round.r }); },
  lobby: () => stand().stage === 'done' && room.set('round', null),
  joinin: () => { const s = stand(); if (s.stage === 'play' && !s.mine) room.set('d:' + me, { r: s.round.r, g: [] }); },
  skip: (id) => { const s = stand(); if (s.waiting?.some((p) => p.id === id)) room.set('x:' + id, { r: s.round.r }); },
  word: (v) => { const i = +v; if (B.busy || B.over) return; if (B.sel.has(i)) B.sel.delete(i); else if (B.sel.size < 4) B.sel.add(i); picks(); },
  clear: () => { B.sel.clear(); picks(); },
  shuffle: async () => { const now = B; B.busy = true; picks(); await move(mix([...B.order])); now.busy = false; if (B === now && view.now === 'play' && !B.over) picks(); },
  guess: submit,
  quit: () => sheet('quit', `<h2>Give up on this one?</h2><p>You’ll see the answer, and the groups you found still count.</p>${button('quityes', 'Show me the answer')}${plain('close', 'Keep trying')}`),
  quityes: async () => { close(); const s = stand(), now = B; if (!s.mine || s.mine.done || !B || B.busy) return; B.busy = true; room.set('d:' + me, { r: s.round.r, g: s.mine.g, q: true }); await finish(now); }
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
  SFX.tap(); DO[b.dataset.do](b.dataset.v, b);
});
addEventListener('change', (e) => { if (e.target.id === 'file' && e.target.files[0]) takeFile(e.target.files[0]); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('over').hidden) return close();
  if (e.key === 'Tab' && !$('over').hidden) { // stay inside the open card
    const all = [...$('over').querySelectorAll('button:not(:disabled),input,textarea')], i = all.indexOf(document.activeElement);
    if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  }
});

$('help').onclick = help;
$('code').onclick = () => room?.get('open') && seated() && menu();
{
  const show = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  $('mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} show(); }; show();
  const code = location.hash.slice(1).toUpperCase(), old = read(sessionStorage, KEY);
  if (old && (LONE || old.code === code) && Date.now() - old.at < KEEP) DO.back(); // a reload keeps the place
  else CODE.test(code) && !LONE ? invited(code) : home();
}
addEventListener('hashchange', () => { const code = location.hash.slice(1).toUpperCase(); if (!room && CODE.test(code) && !LONE) invited(code); });
