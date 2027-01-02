/* Who Wrote This: everybody secretly answers the same question, then works out who wrote what.

   The shared state (see party/room.js and party/crowd.js), from which every phone works out its own screen:
     open         true once the room exists
     of           how many questions in a game, once somebody picked it
     clock        0 quick, 1 normal, 2 no clock, once somebody picked it
     keep         { used, seed, then }   while everybody is in the lobby: the questions this room already had, what the next round's
                  id is made from, and the question it starts with
     p:<id>       a player { name, at (order of joining), c (tool), gone }
     round        { r, n, of, clock, who, q, on, by, scores, used, then, at, end }
                  q: number of the question, or its words. on: who it's about. scores: [fooled, right, hearts] before this round.
                  then: the first question of the next game, known ahead so that everybody who taps Start starts the same one
     a:<id>       { r, t }          an answer
     list         { r, ids, at, end }     whose answers are in, shuffled. This ends the writing
     g:<id>       { r, g, f }       guesses: for each answer in the list a place in the list, or -1. f: the favorite
     show         { r, in, i, at }  whose guesses count, and which answer is being shown. This ends the guessing
     n:<id>       { r, on }         a vote to move on, from the answer being shown or from people who take too long
   Who the answers and guesses belong to is in everyone's phone from the start, just never on the screen before its time. */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, LEAST = 3, MOST = 10, KEEP = 6 * 3600e3, KEY = 'who-wrote-this-2'; // a new number whenever old and new pages can't play together
const GHOST = '0000000000000000', SMALL = 5; // in rooms up to this size the ghost writer slips in an answer too
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const LONG = 90;      // letters in an answer
const GRACE = 3600;   // after the clock runs out, this long for everybody's half-finished answer to arrive
const DRUM = 2600;    // from an answer appearing to its writer
const PICKER = 15000; // the winner of a round has this long to pick, then anyone can
const HEARTS = 2;     // points for being somebody's favorite
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const tidy = (s) => [...String(s ?? '').replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cs}\p{Co}\u061c\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu, '').trim()].slice(0, LONG).join('').trim();
const neat = (s) => { s = tidy(s); s = s.replace(/^\p{Ll}/u, (c) => c.toUpperCase()); return /[^.]\.$/.test(s) ? s.slice(0, -1) : s; }; // so that typing habits give nobody away
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const any = (a) => a[random(a.length)];
const shuffle = (a) => { for (let i = a.length; i-- > 1;) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const still = matchMedia('(prefers-reduced-motion:reduce)');

const bitsOk = (s) => typeof s === 'string' && /^[0-9a-f]{1,200}$/.test(s);
const when = (n) => Number.isSafeInteger(n) && n >= 0;
function valid(key, v) {
  if (key === 'open') return v === true;
  if (key === 'of') return [3, 5, 8].includes(v);
  if (key === 'clock') return int(v, 0, 2);
  if (key === 'round' && v === null) return true; // back in the lobby
  if (!v || typeof v !== 'object') return false;
  if (/^p:[0-9a-f]{16}$/.test(key)) return typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && int(v.c, 0, MOST - 1);
  const ids = (a, n) => Array.isArray(a) && a.length <= n && a.every((i) => ID.test(i)) && new Set(a).size === a.length;
  if (key === 'keep') return bitsOk(v.used) && ID.test(v.seed) && int(v.then, 0, QUESTIONS.length - 1);
  if (!ID.test(v.r)) return false;
  if (key === 'round') return [3, 5, 8].includes(v.of) && int(v.n, 1, v.of) && int(v.clock, 0, 2) && ids(v.who, MOST) && v.who.length >= LEAST && (v.on === null || ID.test(v.on)) && (v.by === null || ID.test(v.by))
    && (int(v.q, 0, QUESTIONS.length - 1) || (typeof v.q === 'string' && v.q !== '' && v.q === tidy(v.q))) && bitsOk(v.used) && int(v.then, 0, QUESTIONS.length - 1) && when(v.at) && when(v.end)
    && !!v.scores && typeof v.scores === 'object' && Object.keys(v.scores).length <= 60 && Object.entries(v.scores).every(([i, a]) => ID.test(i) && Array.isArray(a) && a.length === 3 && a.every((n) => int(n, 0, 1e4)));
  if (key === 'list') return ids(v.ids, MOST + 1) && when(v.at) && when(v.end);
  if (key === 'show') return ids(v.in, MOST) && int(v.i, 0, MOST + 1) && when(v.at);
  if (/^a:[0-9a-f]{16}$/.test(key)) return typeof v.t === 'string' && v.t !== '' && v.t === tidy(v.t);
  if (/^n:[0-9a-f]{16}$/.test(key)) return /^(write|guess|show\d{1,2})$/.test(v.on);
  if (/^g:[0-9a-f]{16}$/.test(key)) return Array.isArray(v.g) && v.g.length <= MOST + 1 && v.g.every((n) => int(n, -1, MOST)) && int(v.f, -1, MOST);
  return false;
}

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const person = (id) => room.get('p:' + id);
function players() { // everyone in the room, in the order they joined, each as a tool of their own
  const free = [...Array(MOST).keys()];
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, MOST);
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => id === GHOST ? 'Ghost writer' : person(id)?.name ?? 'Someone';
const you = (id) => id === me ? 'you' : esc(nameOf(id));
const You = (id) => id === me ? 'You' : esc(nameOf(id));
const face = (id) => id === GHOST ? GHOST_FACE : writer(players().find((p) => p.id === id)?.color ?? person(id)?.c ?? 0);
const ask = (q, on) => typeof q === 'number' ? QUESTIONS[q][0].replace('{}', () => on ? nameOf(on) : 'someone') : q;
const total = (a) => a ? a[0] + a[1] + a[2] * HEARTS : 0;

function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = (key) => { const v = room.get(key); return v?.r === round.r ? v : null; };
  const here = (id) => !!person(id) && !person(id).gone;
  const list = now('list'), show = list && now('show'), texts = {}, s = { round, list, show, texts, here };
  for (const id of round.who) { const a = now('a:' + id); if (a) texts[id] = a.t; }
  const late = (end) => !!end && room.timed && room.now() > end + GRACE;
  if (!list) { s.waiting = round.who.filter((id) => !texts[id] && here(id)); return { ...s, stage: 'write', end: round.end, at: round.at, due: !s.waiting.length || late(round.end) }; }
  const ids = list.ids;
  if (ids.includes(GHOST)) texts[GHOST] = neat(typeof round.q === 'number' ? QUESTIONS[round.q][1] : 'Boo');
  if (ids.length < 2) return { ...s, stage: round.n === round.of && round.n > 1 ? 'over' : 'score', flop: true, scores: round.scores, gain: {} };
  const guesses = {}; s.guesses = guesses;
  for (const id of round.who) { const g = now('g:' + id); if (g) guesses[id] = g; }
  if (!show) { s.waiting = round.who.filter((id) => !guesses[id] && here(id)); return { ...s, stage: 'guess', end: list.end, at: list.at, due: !s.waiting.length || late(list.end) }; }
  // who got what right. Two people who wrote the very same thing can't be told apart, so either name counts
  const same = (a, b) => a === b || (texts[a] ?? a).toLowerCase() === (texts[b] ?? b).toLowerCase(), gain = Object.fromEntries(round.who.map((id) => [id, [0, 0, 0]]));
  s.answers = ids.map((by, k) => {
    const a = { by, text: texts[by] ?? '', said: [], knew: [], fooled: [], hearts: [] };
    for (const id of show.in) {
      const g = guesses[id]; if (!g || id === by) continue;
      const guess = ids[g.g[k]];
      if (guess) { a.said.push([id, guess]); (same(guess, by) ? a.knew : a.fooled).push(id); }
      if (g.f === k) a.hearts.push(id);
    }
    for (const id of a.knew) gain[id][1]++;
    if (gain[by]) { gain[by][0] += a.fooled.length; gain[by][2] += a.hearts.length; }
    return a;
  });
  if (show.i < ids.length) return { ...s, stage: 'show', answer: s.answers[show.i], known: room.now() >= show.at + DRUM };
  const scores = { ...round.scores };
  for (const id of round.who) scores[id] = gain[id].map((n, i) => n + (round.scores[id]?.[i] || 0));
  return { ...s, stage: round.n === round.of ? 'over' : 'score', gain, scores };
}
const best = (s) => { // who picks the next question: the best of this round who is still here
  const all = s.round.who.filter(s.here);
  return all.sort((a, b) => total(s.gain[b]) - total(s.gain[a]) || total(s.scores[a]) - total(s.scores[b]))[0] ?? null;
};

/* ---------- questions: nobody in the room should get one twice ---------- */
const solo = () => room?.code === 'SOLO';
const bit = (i) => 1n << BigInt(i);
const seen = () => { const h = read(localStorage, 'wrote-seen'); return bitsOk(h) ? BigInt('0x' + h) : 0n; };
const mark = (used, q) => typeof q === 'number' ? (BigInt('0x' + used) | bit(q)).toString(16) : used;
function note(q) { if (typeof q === 'number' && !solo()) write(localStorage, 'wrote-seen', (seen() | bit(q)).toString(16)); }
function fresh(used, n) { // [question, who it's about], not used here yet, and if possible not seen on this phone either
  const all = solo() ? Object.keys(DEMO).map(Number) : QUESTIONS.map((_, i) => i), old = BigInt('0x' + used), mine = solo() ? 0n : seen();
  let from = all.filter((i) => !((old | mine) & bit(i)));
  if (from.length < n) from = all.filter((i) => !(old & bit(i)));
  if (from.length < n) from = all;
  return shuffle([...from]).slice(0, n).map((q) => [q, QUESTIONS[q][0].includes('{}') ? any(players()).id : null]);
}

const firstEver = () => { const all = QUESTIONS.map((_, i) => i), mine = seen(), from = all.filter((i) => !(mine & bit(i))); return any(from.length ? from : all); };
const rounds = (n) => room.get('of') ?? (n > 6 ? 3 : 5), clock = () => room.get('clock') ?? 1;
const time = (ms) => ms ? Math.round(room.now()) + ms : 0;
function deal(round, [q, on]) {
  return { round: { ...round, r: newId(), who: players().map((p) => p.id), q, on, used: mark(round.used, q), at: time(1), end: time([45e3, 90e3, 0][round.clock]) } };
}
/* Several people often tap Start at the same moment. Each of their phones works out the very same round, id and question
   included, so whichever one counts in the end, nothing changes on the screen and nobody loses what they're typing */
const made = (from) => { // an id that comes out the same on every phone
  let h = 5381, id = '';
  for (let i = 0; i < 2; i++) { for (const c of from + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; id += h.toString(16).padStart(8, '0'); }
  return id;
};
const resting = () => { const round = room.get('round'); return round ? { used: round.used, seed: round.r, then: round.then } : room.get('keep'); };
function startGame() {
  const who = players().map((p) => p.id), { used, seed, then: q } = resting();
  if (who.length < LEAST) return;
  const r = made(seed), on = QUESTIONS[q][0].includes('{}') ? [...who].sort()[parseInt(r.slice(0, 6), 16) % who.length] : null, had = mark(used, q);
  const { round } = deal({ n: 1, of: rounds(who.length), clock: clock(), by: null, scores: {}, used, then: fresh(had, 1)[0][0] }, [q, on]);
  room.put({ round: { ...round, r } });
}
function nextRound(pick, by) {
  const s = stand();
  if (s.stage === 'score' && players().length >= LEAST) room.put(deal({ n: s.flop ? s.round.n : s.round.n + 1, of: s.round.of, clock: s.round.clock, by, scores: s.scores, used: s.round.used, then: s.round.then }, pick));
}

/* ---------- answers and guesses ---------- */
function toGuess(s, texts) { // the writing is over
  const ids = s.round.who.filter((id) => texts[id]);
  if (ids.length > 1 && s.round.who.length <= SMALL && typeof s.round.q === 'number') ids.push(GHOST);
  return { list: { r: s.round.r, ids: shuffle(ids), at: time(1), end: time([8e3 + 5e3 * ids.length, 15e3 + 9e3 * ids.length, 0][s.round.clock]) } };
}
const toShow = (s, who) => ({ show: { r: s.round.r, in: s.round.who.filter((id) => who.includes(id)), i: 0, at: time(1) } });
const last = (s, id) => s.waiting.every((w) => w === id); // the last one in also starts the next part, in the same message
function answer(id, r, t) {
  const s = stand();
  if (s.stage === 'write' && s.round.r === r && !s.texts[id]) room.put({ ['a:' + id]: { r, t }, ...(last(s, id) && toGuess(s, { ...s.texts, [id]: t })) });
}
function guess(id, r, g, f) {
  const s = stand();
  if (s.stage === 'guess' && s.round.r === r && !s.guesses[id]) room.put({ ['g:' + id]: { r, g, f }, ...(last(s, id) && toShow(s, [...Object.keys(s.guesses), id])) });
}
/* What this phone has handed in goes out when its turn comes, at most three seconds later. On the screen it counts at once */
let out = null, outTimer = 0;
function hand(kind, s, fn, who = s.round.who) {
  out = { key: s.round.r + kind, fn };
  clearTimeout(outTimer); outTimer = setTimeout(flush, room.slot(who.length, Math.max(0, who.indexOf(me))));
}
function flush() { clearTimeout(outTimer); if (out?.fn && room) { const fn = out.fn; out.fn = null; fn(); } }
const handed = (s, kind) => out?.key === s.round.r + kind;
document.addEventListener('visibilitychange', () => document.hidden && flush(), true);
addEventListener('pagehide', flush);

/* What isn't handed in yet, kept through a reload */
let draft = { r: '', t: '', g: [], f: -1, at: 0 };
const drafted = (s) => { if (draft.r !== s.round.r) draft = { r: s.round.r, t: '', g: [], f: -1, at: 0 }; return draft; };
const keepDraft = () => write(sessionStorage, KEY + '-draft', draft);
function submit(s) { const t = neat(drafted(s).t), r = s.round.r; if (t) hand('a', s, () => answer(me, r, t)); return !!t; }
function lockIn(s) { const d = drafted(s), r = s.round.r, g = s.list.ids.map((id, k) => id === me ? -1 : d.g[k] ?? -1), f = d.f; hand('g', s, () => guess(me, r, g, f)); }

/* Moving on takes more than half of everybody whose phone is awake, so that nobody is rushed and a locked phone holds nobody up */
const topic = (s) => s.stage === 'show' ? 'show' + s.show.i : s.stage;
function votes(s) {
  const on = topic(s), all = players().map((p) => p.id), up = all.filter((id) => room.awake(id));
  const yes = up.filter((id) => { const v = room.get('n:' + id); return v?.r === s.round.r && v.on === on; }), need = solo() ? 1 : Math.floor(up.length / 2) + 1;
  const mine = yes.includes(me) || handed(s, 'n' + on);
  return { on, all, yes, need, mine, count: yes.length + (mine && !yes.includes(me) ? 1 : 0), enough: yes.length >= need };
}
const onward = (s) => s.stage === 'write' ? toGuess(s, s.texts) : s.stage === 'guess' ? toShow(s, Object.keys(s.guesses)) : { show: { ...s.show, i: s.show.i + 1, at: time(1) } };
const open = (s) => s.stage === 'show' ? s.known : (s.stage === 'write' || s.stage === 'guess') && slow(s);
function vote() {
  const s = stand(), v = open(s) && votes(s), r = s.round?.r;
  if (!v || v.mine) return;
  hand('n' + v.on, s, () => { // the vote that decides it also moves everybody on, in the same message
    const now = stand(); if (now.round?.r !== r || topic(now) !== v.on) return;
    const w = votes(now); if (!w.yes.includes(me)) room.put({ ['n:' + me]: { r, on: v.on }, ...(w.yes.length + 1 >= w.need && onward(now)) });
  }, v.all);
  draw();
}
const ballot = (s, label) => { const v = votes(s); return `${button('vote', v.mine ? 'You’re ready' : label, v.mine ? 'disabled' : '', s.stage === 'show' ? '' : 'plain')}${solo() ? '' : `<p class="small" role="status">${Math.min(v.count, v.need)} of ${v.need} votes to move on</p>`}`; };

/* Things nobody presses: the phones take turns, so that the first one that's awake does it and the others hear of it in time */
function steer(s) {
  const r = s.round.r, mine = s.round.who.includes(me), over = s.end && room.timed && room.now() >= s.end;
  if (mine && over && s.stage === 'write' && !s.texts[me] && !handed(s, 'a')) submit(s);
  if (mine && over && s.stage === 'guess' && !s.guesses[me] && !handed(s, 'g') && drafted(s).g.some((n) => n >= 0)) lockIn(s);
  const ready = (s) => s.due || (open(s) && votes(s).enough), on = topic(s);
  if (!ready(s) || room.timers?.lead) return;
  const line = s.round.who.filter((id) => s.here(id) && room.awake(id)), at = line.indexOf(me);
  room.later('lead', 250 + 600 * (at < 0 ? line.length : at), () => {
    const now = stand();
    if (now.round?.r === r && topic(now) === on && ready(now)) room.put(onward(now));
  }, false);
}

/* ---------- pretend players, for trying it alone ---------- */
function pretend() {
  if (!solo() || document.hidden) return;
  const s = stand();
  if (s.stage !== 'write' && s.stage !== 'guess') return;
  const key = s.round.r + s.stage;
  if (pretend.key !== key) { pretend.key = key; pretend.due = {}; s.round.who.forEach((id, i) => { pretend.due[id] = Date.now() + 2500 + i * 1500 + random(2500); }); }
  const id = s.waiting.find((id) => id !== me && Date.now() > pretend.due[id]);
  if (!id) return;
  if (s.stage === 'write') return answer(id, s.round.r, neat(DEMO[s.round.q]?.[s.round.who.filter((i) => i !== me).indexOf(id)] ?? 'No comment'));
  const ids = s.list.ids, own = ids.indexOf(id), rest = shuffle(ids.map((_, k) => k).filter((k) => k !== own));
  const g = ids.map((_, k) => k === own ? -1 : random(4) ? rest.pop() : k);
  guess(id, s.round.r, g.map((n) => n ?? -1), any(ids.map((_, k) => k).filter((k) => k !== own)));
}
setInterval(pretend, 300);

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
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; was = ''; out = null;
  draft = read(sessionStorage, KEY + '-draft') || draft;
  if (make) { state = { open: [true, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0, c: random(MOST) }, 2, me] }; ahead = 0; }
  if (make) state.keep = [{ used: '0', seed: newId(), then: code === 'SOLO' ? +any(Object.keys(DEMO)) : firstEver() }, 20, me];
  if (make && code === 'SOLO') ['Eevee', 'Sydney', 'Goose', 'Waffles', 'Big Tony'].forEach((name, i) => { state['p:' + newId()] = [{ name, at: i + 1, c: (state['p:' + me][0].c + 1 + i * 2 + (i > 3)) % MOST }, 3 + i, me]; });
  if (!LONE) history.replaceState(null, '', code === 'SOLO' ? location.pathname : '#' + code);
  room = new Quiet({ game: KEY, code, id: me, state, ahead, valid, onchange: changed });
  room.live = () => stand().stage === 'show'; // a phone that locks now must not hold up the vote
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
      else if (room.joined && room.synced && players().length < MOST) room.polite('sit', Math.random() * 1300, () => { if (!seated() && !removed) sit(); });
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
  const r = room; room = null; out = null; setTimeout(() => r.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(KEY); } catch {}
  home();
}
async function stayOn() { try { if (room && !document.hidden) await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);

/* ---------- sounds ---------- */
const stamp = () => { tone(170, 0, .16, .4, 'triangle', 55); tone(90, .01, .2, .3, 'square', 40); };
const drum = () => { for (let i = 0; i < 24; i++) tone(92, .1 + i * .1, .09, .05 + i * .006, 'triangle', 60); };
const cheer = () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, i * .12, .35, .1, 'triangle'); };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

/* ---------- screens ---------- */
function view(name, html, step = '') { // only what changed is drawn again. A new step starts from the top of the page
  const main = $('main');
  if (view.last === html) return false;
  const same = view.now === name + step, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.now = name + step;
  main.innerHTML = html; main.className = name;
  if (!same) { scrollTo(0, 0); void main.offsetWidth; main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  return true;
}
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const title = `${NAME}${LINEUP([8, 0, 4, 9, 2, 5])}<p class="pitch">Everyone secretly answers the same ridiculous question. Then you work out who wrote what.</p>`;
const size = (t) => t.length > 64 ? .74 : t.length > 42 ? .86 : 1;
const question = (r, cls = '') => { const t = ask(r.q, r.on); return `<h2 class="ask ${cls}" style="--k:${size(t)}">${esc(t)}</h2>`; };
const slip = (t, cls = '') => `<blockquote class="slip ${cls}" style="--k:${size(t)}"><p>${esc(t)}</p></blockquote>`;
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; was = '';
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title}<p id="msg" role="alert">${esc(msg)}</p>${back ? button('back', `Go back to ${esc(old.code)}`) : ''}${nameField()}
    ${LONE ? button('solo', 'Try it with pretend players') + '<p class="small">This private copy can’t link phones, so five pretend players take the other seats.</p>'
    : button('open', 'Start a room', '', back ? 'plain' : '') + `<form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>
    <p class="small">3 to 10 players, each on their own phone, in one room or on a call.</p><button class="link" data-do="solo">Try it alone with pretend players</button>`}`);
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
const wait = (head, text, more) => view('wait', `${LINEUP([3, 6, 7])}<h2>${head}</h2><p>${text}</p>${more}`);

let was = '', timer = 0;
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').innerHTML = solo() ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 8000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return players().length < MOST ? wait(`Joining ${room.code}`, 'One moment.', plain('leave', 'Cancel')) : wait(`${room.code} is full`, 'Ten is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand(), now = s.round ? s.round.r + s.stage + (s.stage === 'show' ? s.show.i : '') : 'lobby', t = room.now();
  clearTimeout(timer);
  const next = [s.end, s.end && s.end + GRACE + 5, s.stage === 'show' && s.show.at + DRUM].filter((x) => x && x > t);
  if (next.length) timer = setTimeout(draw, Math.min(...next) - t + 5);
  if (now !== was) {
    const news = was !== ''; was = now;
    if (!$('over').hidden && !['help', 'room'].includes($('over').dataset.kind)) close();
    if (s.stage === 'write') { note(s.round.q); if (news) { SFX.deal(); buzz(60); } }
    if (s.stage === 'guess' && news) { SFX.vote(); buzz(60); }
    if (s.stage === 'show' && news && !s.known) drum();
    if (s.stage === 'over' && news && winners(s).includes(me)) cheer();
  }
  ({ lobby, write: writing, guess: guessing, show: showing, score: scoring, over: ended })[s.stage](s);
  const c = $('clock');
  if (c) { const left = Math.max(0, Math.ceil((s.end - t) / 1000)), text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (c.textContent !== text) { c.textContent = text; c.classList.toggle('low', left < 11); if (left > 0 && left < 6) tone(700, 0, .06, .08, 'square'); } }
  if (s.round) steer(s);
}

const seats = () => players().map((p) => `<li>${writer(p.color)}<b>${esc(p.name)}</b>${p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}</li>`).join('');
const choice = (act, now, all, name) => `<div class="pick" role="group" aria-label="${name}" style="--n:${all.length}">${all.map(([v, text]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${now === v}">${text}</button>`).join('')}</div>`;
function lobby() {
  const n = players().length, left = LEAST - n;
  view('lobby', `${solo() ? '<h2>Trying it alone</h2>' : `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}`}
    <ul class="seats">${seats()}${left > 0 ? `<li class="free"><b>Waiting for ${left} more</b></li>` : ''}</ul>
    <h2>Questions</h2>${choice('of', rounds(n), [[3, '3'], [5, '5'], [8, '8']], 'Questions')}
    <h2>Time to answer</h2>${choice('clock', clock(), [[0, 'Quick'], [1, 'Normal'], [2, 'No clock']], 'Time to answer')}
    ${button('start', left > 0 ? `Waiting for ${left} more` : `Start with ${n}`, left > 0 ? 'disabled' : '')}${solo() ? '' : '<p class="small">Anyone can start. 3 to 10 can play.</p>'}`);
}
const bar = (s, text) => `<div class="bar"><span>${text}</span>${s.end ? '<b id="clock" role="timer"></b>' : ''}</div>`;
const numbered = (s) => `Question ${s.round.n} of ${s.round.of}`;
const slow = (s) => !s.end && room.now() - s.at > 30000 && Object.keys(s.stage === 'write' ? s.texts : s.guesses).length > 1;
function queue(s, busy) { // who the others are waiting for
  const w = s.waiting.filter((id) => id !== me);
  return `<ul class="crowd">${s.round.who.map((id) => `<li class="${s.waiting.includes(id) && !(id === me && s.round.who.includes(me)) ? 'busy' : ''}">${face(id)}<b>${You(id)}</b></li>`).join('')}</ul>
    <p class="lead" role="status">${w.length ? (w.length > 3 ? `${w.length} are still ${busy}` : `${names(w.map((id) => esc(nameOf(id))))} ${w.length === 1 ? 'is' : 'are'} still ${busy}`) : 'That’s everyone'}</p>${slow(s) && w.length ? ballot(s, 'Go on without them') : ''}`;
}
const later = '<p class="lead">You’re in from the next question.</p>';
function writing(s) {
  if (!s.round.who.includes(me)) return view('write', bar(s, numbered(s)) + question(s.round) + later + queue(s, 'writing'));
  const mine = s.texts[me] ?? (handed(s, 'a') ? neat(drafted(s).t) : null);
  if (mine) return view('write', bar(s, numbered(s)) + question(s.round) + slip(mine) + queue(s, 'writing'), 'sent');
  const by = s.round.by, d = drafted(s);
  if (view('write', `${bar(s, numbered(s))}${question(s.round, 'grand')}${by ? `<p class="small">${You(by)} picked this one.</p>` : ''}
    <form id="answer"><label><span class="off">Your answer</span><textarea id="text" maxlength="${LONG}" rows="3" enterkeyhint="send" placeholder="Type your answer"></textarea></label>${button('send', 'Hand it in')}</form>
    <p class="small">Nobody sees your name on it. Write like someone else to fool them.</p>`, s.round.r)) {
    const box = $('text'), form = $('answer'); box.value = d.t;
    box.oninput = () => { drafted(s).t = box.value; keepDraft(); };
    box.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = (e) => { e.preventDefault(); const now = stand(); if (now.stage === 'write' && now.round.r === s.round.r && submit(now)) { box.blur(); stamp(); draw(); } else box.focus(); };
    if (matchMedia('(pointer:fine)').matches) box.focus();
  }
}

/* Guessing: one answer at a time, then all of them at once to change something and to pick a favorite */
const others = (s) => s.list.ids.map((id, k) => k).filter((k) => s.list.ids[k] !== me);
function guessing(s) {
  if (!s.round.who.includes(me)) return view('guess', bar(s, 'Who wrote what?') + question(s.round, 'small-ask') + later + queue(s, 'guessing'));
  if (s.guesses[me] || handed(s, 'g')) return view('guess', bar(s, 'Who wrote what?') + question(s.round, 'small-ask') + '<p class="lead">Your guesses are in.</p>' + queue(s, 'guessing'), 'sent');
  const d = drafted(s), all = others(s), ids = s.list.ids, done = all.every((k) => d.g[k] >= 0);
  if (d.at < all.length) {
    const k = all[d.at], t = s.texts[ids[k]] ?? '', by = [...all].sort((a, b) => (ids[a] === GHOST) - (ids[b] === GHOST) || nameOf(ids[a]).localeCompare(nameOf(ids[b])));
    return view('guess', `${bar(s, `Answer ${d.at + 1} of ${all.length}`)}${question(s.round, 'small-ask')}${slip(t)}<h2>Who wrote this?</h2>
      <ul class="who">${by.map((n) => { const on = all.findIndex((a) => d.g[a] === n); return `<li><button data-do="guess" data-v="${n}" aria-pressed="${d.g[k] === n}" class="${on >= 0 && all[on] !== k ? 'used' : ''}">${face(ids[n])}<b>${esc(nameOf(ids[n]))}</b>${on >= 0 && all[on] !== k ? `<i aria-label="already on answer ${on + 1}">${on + 1}</i>` : ''}</button></li>`; }).join('')}</ul>
      <div class="two">${d.at ? plain('at', 'Back', `data-v="${d.at - 1}"`) : ''}${plain('at', done ? 'See all' : 'Not sure yet', `data-v="${done ? all.length : d.at + 1}"`)}</div>`, 'at' + d.at);
  }
  const open = all.filter((k) => !(d.g[k] >= 0)).length, ready = !open && d.f >= 0;
  view('guess', `${bar(s, 'Your guesses')}${question(s.round, 'small-ask')}<p class="lead">${open ? 'Tap an answer to say who wrote it.' : 'Give a heart to your favorite.'}</p>
    <ol class="mine">${all.map((k, i) => `<li><button data-do="at" data-v="${i}">${d.g[k] >= 0 ? face(ids[d.g[k]]) : '<em>?</em>'}<span><q>${esc(s.texts[ids[k]] ?? '')}</q><b>${d.g[k] >= 0 ? esc(nameOf(ids[d.g[k]])) : 'Who?'}</b></span></button><button class="love" data-do="love" data-v="${k}" aria-pressed="${d.f === k}" aria-label="Favorite">${HEART}</button></li>`).join('')}</ol>
    ${button('lock', open ? `${many(open, 'answer')} left` : ready ? 'Lock in my guesses' : 'Pick a favorite first', ready ? '' : 'disabled')}`, 'all');
}

function showing(s) {
  const a = s.answer, n = s.list.ids.length, tally = {}, key = s.round.r + s.show.i;
  for (const [, on] of a.said) tally[on] = (tally[on] || 0) + 1;
  const rows = Object.entries(tally).sort((x, y) => y[1] - x[1]), mine = a.said.find(([id]) => id === me)?.[1];
  const said = rows.length ? `<ul class="tally">${rows.map(([id, k]) => `<li class="${s.known ? (id === a.by ? 'yes' : 'no') : ''}">${face(id)}<b>${esc(nameOf(id))}</b><i>${k}</i></li>`).join('')}</ul>` : '<p>Nobody made a guess.</p>';
  let text = '';
  if (s.known) {
    if (showing.key !== key) { showing.key = key; if (room.now() - s.show.at < DRUM + 1500) { stamp(); if (a.by === me || a.knew.includes(me)) cheer(); if (a.by === me) buzz(80); } }
    const knew = a.knew.map((id) => id === me ? 'you' : esc(nameOf(id))), f = a.fooled.length;
    text = !a.said.length ? '' : !knew.length ? (f === 1 ? 'The only guess was wrong.' : 'Fooled every single one of you.') : !f ? 'Everybody knew.' : `Fooled ${f}. ${knew.length < 4 ? `${knew.length < f ? `Only ${names(knew)}` : names(knew).replace(/^y/, 'Y')} knew.` : `${knew.length} knew.`}`;
  }
  const h = a.hearts.length;
  view('reveal', `<div class="bar"><span>Answer ${s.show.i + 1} of ${n}</span></div>${question(s.round, 'small-ask')}${slip(a.text, 'big-slip')}
    ${s.known ? `<div class="by">${face(a.by)}<h2 role="status">${a.by === me ? 'You wrote this' : `${esc(nameOf(a.by))} wrote this`}</h2></div>` : '<div class="by drum"><h2>Who wrote this?</h2></div>'}
    <p class="lead sum">${text}${h && s.known ? ` <span class="hearts">${HEART}${h}</span>` : ''}</p>
    <h3>${s.known && mine && a.by !== me ? (a.knew.includes(me) ? 'You got it' : `You said ${esc(nameOf(mine))}`) : 'What everybody guessed'}</h3>${said}
    ${s.known ? ballot(s, s.show.i + 1 < n ? 'Next answer' : s.round.n === s.round.of ? 'Who won?' : 'See the scores') : ''}`, key);
}

const order = (s) => Object.keys(s.scores).filter((id) => s.here(id) || total(s.scores[id])).sort((a, b) => total(s.scores[b]) - total(s.scores[a]) || (nameOf(a) < nameOf(b) ? -1 : 1));
const winners = (s) => { const o = order(s); return o.filter((id) => total(s.scores[id]) && total(s.scores[id]) === total(s.scores[o[0]])); };
function table(s) {
  const o = order(s);
  return `<ol class="ranks">${o.map((id) => { const g = s.gain[id] ?? [0, 0, 0], why = [g[0] && `fooled ${g[0]}`, g[1] && `got ${g[1]} right`, g[2] && many(g[2], 'heart')].filter(Boolean);
    return `<li class="${id === me ? 'me' : ''}"><span>${1 + o.filter((x) => total(s.scores[x]) > total(s.scores[id])).length}</span>${face(id)}<div><b>${You(id)}</b><small>${s.flop ? '' : why.length ? why.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Nothing this time'}</small></div><em>${total(s.scores[id])}${total(g) ? `<small>+${total(g)}</small>` : ''}</em></li>`; }).join('')}</ol>`;
}
const cards = (s) => { if (cards.r !== s.round.r) { cards.r = s.round.r; cards.all = fresh(mark(s.round.used, s.round.then), 3); } return cards.all; };
const mayPick = (s = stand()) => { if (s.stage !== 'score') return false; const b = best(s); if (arrived.r !== s.round.r) arrived = { r: s.round.r, at: Date.now() }; return solo() || b === me || !s.here(b) || !room.awake(b) || Date.now() - arrived.at > PICKER; };
let arrived = {};
function scoring(s) {
  const b = best(s), ok = mayPick(s), few = players().length < LEAST;
  const pick = few ? `<p class="lead">You need at least three players to go on.</p>${plain('lobby', 'Back to the room')}`
    : ok ? `<h2>${b === me || solo() ? 'Pick the next question' : `Pick one for ${esc(nameOf(b))}`}</h2><div class="cards">${cards(s).map(([q, on], i) => `<button data-do="ask" data-v="${i}">${esc(ask(q, on))}</button>`).join('')}</div>${solo() ? '' : plain('own', 'Write your own')}`
    : `<p class="lead">${esc(nameOf(b))} ${s.flop ? '' : 'did best, and '}picks the next question.</p>`;
  const html = s.flop ? `<h2>Not enough answers</h2><p>Nothing to guess this time. Here comes another question.</p>${pick}` : `<div class="bar"><span>After question ${s.round.n} of ${s.round.of}</span></div><h2>Scores</h2>${table(s)}${pick}`;
  view('score', html);
}
function ended(s) {
  const w = winners(s), top = (i) => { const n = Math.max(0, ...Object.values(s.scores).map((a) => a[i])); return n ? [names(Object.keys(s.scores).filter((id) => s.scores[id][i] === n).map(you)).replace(/^you/, 'You'), n] : null; };
  const prize = (name, t, what) => t ? `<li><b>${name}</b><span>${t[0]}</span><small>${what(t[1])}</small></li>` : '';
  view('over', `<div class="champ" aria-hidden="true">${w.slice(0, 3).map(face).join('')}</div><h1>${!w.length ? 'Nobody wins' : w.length === 1 && w[0] === me ? 'You win!' : `${names(w.map(You))} ${w.length === 1 ? 'wins' : w.includes(me) || w.length > 1 ? 'win' : 'wins'}!`}</h1>
    ${table(s)}<ul class="prizes">${prize('Best liar', top(0), (n) => `fooled people ${many(n, 'time')}`)}${prize('Best detective', top(1), (n) => `${many(n, 'right guess', 'right guesses')}`)}${prize('Crowd favorite', top(2), (n) => many(n, 'heart'))}</ul>
    ${players().length >= LEAST ? button('again', 'Play again') : ''}${plain('lobby', 'Back to the room')}`);
}

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>Write answers nobody can pin on you, and work out who wrote the rest.</p>
  <h3>Write</h3><p>Everyone gets the same question and answers in secret. If time runs out, whatever you’ve typed is handed in.</p>
  <h3>Guess</h3><p>You see all the other answers. Tap who you think wrote each one. Every name goes on one answer, and you can change your mind until you lock in. Then give a heart to your favorite.</p>
  <h3>Points</h3><p>1 for each person your answer fools, 1 for each writer you get right, and ${HEARTS} for each heart you get.</p>
  <h3>The ghost writer</h3><p>With 3 to 5 players, one of the answers was written by the game, unless somebody wrote the question. Nobody gets points for fooling you with that one, but you do for spotting it.</p>
  <h3>Moving on</h3><p>The next answer comes up once more than half of you tap Next.</p>
  <h3>Next question</h3><p>Whoever did best picks it from three, or writes their own.</p>
  <h3>Tips</h3><p>Write the way a friend would. Capitals at the start and the last period are fixed for you, so they don’t give you away.</p>${button('close', 'Got it')}`);
const menu = () => sheet('room', `${solo() ? '<h2>Menu</h2>' : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul><p class="small">Someone new joins from the next question.</p>${button('share', 'Send invite link')}`}${plain('leave', solo() ? 'Stop playing' : 'Leave the room')}${plain('close', 'Close')}`);
const ownSheet = () => {
  sheet('own', `<h2>Your question</h2><form id="write"><label class="field"><span>Ask them anything</span><input id="own" maxlength="${LONG}" autocomplete="off" enterkeyhint="go" placeholder="What would Goose never eat?"></label>${button('use', 'Ask this one')}</form>${plain('close', 'Back to the three')}`);
  $('own').focus(); $('write').onsubmit = (e) => { e.preventDefault(); const t = tidy($('own').value); if (!t) return $('own').focus(); if (mayPick()) choose([t, null]); close(); };
};

/* ---------- taps ---------- */
function choose(pick) { // the winner's phone is the only one that answers, so it goes at once. When the others step in, one of them is enough
  const s = stand(), r = s.round?.r, go = () => { const now = stand(); if (now.round?.r === r && now.stage === 'score') nextRound(pick, me); };
  if (mayPick(s)) best(s) === me || solo() ? go() : room.later('next', room.slot(MOST, Math.max(0, players().findIndex((p) => p.id === me))), go, false);
}
const setting = (key) => (v) => room.soon(key, () => { if (stand().stage === 'lobby' && room.get(key) !== +v) room.put({ [key]: +v }); });
const guessNow = (fn) => { const s = stand(); if (s.stage === 'guess' && !s.guesses[me] && !handed(s, 'g')) { fn(drafted(s), others(s), s); keepDraft(); draw(); } };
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
  of: setting('of'), clock: setting('clock'),
  start: () => room.soon('start', () => stand().stage === 'lobby' && startGame(), 100),
  again: () => { const r = stand().round?.r; room.soon('start', () => { const s = stand(); if (s.stage === 'over' && s.round.r === r) startGame(); }, 100); },
  lobby: () => room.soon('start', () => { const s = stand(); if (s.stage === 'over' || s.stage === 'score') room.put({ round: null, keep: resting() }); }, 100),
  guess: (v) => guessNow((d, all, s) => {
    const k = all[d.at], n = +v;
    for (const a of all) if (d.g[a] === n) d.g[a] = -1; // a name is on one answer only
    d.g[k] = n;
    const open = all.filter((a) => !(d.g[a] >= 0)), free = all.filter((a) => !all.some((b) => d.g[b] === a));
    if (open.length === 1 && free.length === 1) { d.g[open[0]] = free[0]; open.pop(); } // only one name left for the last one
    const next = open.find((a) => a > k) ?? open[0];
    d.at = next === undefined ? all.length : all.indexOf(next);
  }),
  at: (v) => guessNow((d) => { d.at = +v; }),
  love: (v) => guessNow((d) => { d.f = +v; }),
  lock: () => guessNow((d, all, s) => { if (d.f >= 0 && all.every((k) => d.g[k] >= 0)) { lockIn(s); stamp(); } }),
  vote,
  ask: (v) => { const s = stand(); if (s.stage === 'score') choose(cards(s)[+v]); }
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
  if (b.type === 'submit' && b.form) return; // the form sends it
  SFX.tap();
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
