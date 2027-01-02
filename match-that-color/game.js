/* Match That Color: a famous picture has lost one color. Everybody mixes it from memory, and the closest wins.

   The shared state (see party/room.js, party/crowd.js and who-wrote-this/quiet.js), from which every phone works out its own screen:
     open         true once the room exists
     of, clock    how many pictures; 0 quick, 1 normal, 2 no clock
     live         1: the picture fills in while you pick, 0: it stays blank
     from         0 famous characters, 1 the players' own pictures, 2 everything, 3 the game's drawings, 4 Dandito Customs (cloud.js)
     keep         the drawings this room already had, while everybody is in the lobby
     p:<id>       a player { name, at (order of joining), gone, bot }
     m:<id>       how many pictures of their own a player has on their phone
     round        { r, n, of, clock, live, from, who, src, custom, used, took, scores, at }
                  src: number of the drawing, or the player whose own picture is up. custom: it's one of Dandito Customs, and src is who fetches it. took: how many of each player's were up already
     pic          { r, at, end, q } or { r, at, end, photo }     what to look at. With a player's own, their phone sends it
     g:<id>       { r, c }          a color
     show         { r, in, i, at }  whose colors count. This ends the picking. i is 1 after the last picture, for who won
     n:<id>       { r, on }         a vote to move on
   Bots send nothing: every phone works out the same color for them from the round's id and the bot's name (see guessed).
   No finger movement is ever sent, only the color somebody hands in. */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, HEX = /^[0-9a-f]{6}$/, MOST = 10, KEEP = 6 * 3600e3, KEY = 'match-that-color-4'; // a new number whenever old and new pages can't play together
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const TIMES = [20e3, 45e3, 0];
const GRACE = 3600;   // after the clock runs out, this long for everybody's color to arrive
const DRUM = 1900;    // your own color is up this long before the real one
const PATIENCE = 9000; // a phone that doesn't send its picture by then is passed over
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const any = (a) => a[random(a.length)];
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const pct = (n) => (n / 10).toFixed(1);

const bitsOk = (s) => typeof s === 'string' && /^[0-9a-f]{1,200}$/.test(s);
const when = (n) => Number.isSafeInteger(n) && n >= 0;
function valid(key, v) {
  if (key === 'open') return v === true;
  if (key === 'of') return [3, 5, 8].includes(v);
  if (key === 'clock') return int(v, 0, 2);
  if (key === 'from') return int(v, 0, 4);
  if (key === 'live') return int(v, 0, 1);
  if (key === 'keep') return bitsOk(v);
  if (/^m:[0-9a-f]{16}$/.test(key)) return int(v, 0, 999);
  if (key === 'round' && v === null) return true; // back in the lobby
  if (!v || typeof v !== 'object') return false;
  if (/^p:[0-9a-f]{16}$/.test(key)) return typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && (v.bot === undefined || v.bot === true);
  const ids = (a) => Array.isArray(a) && a.length <= MOST && a.every((i) => ID.test(i)) && new Set(a).size === a.length;
  const sums = (o, most) => !!o && typeof o === 'object' && Object.keys(o).length <= 60 && Object.entries(o).every(([i, n]) => ID.test(i) && int(n, 0, most));
  if (!ID.test(v.r)) return false;
  if (key === 'round') return [3, 5, 8].includes(v.of) && int(v.n, 1, v.of) && int(v.clock, 0, 2) && int(v.live, 0, 1) && int(v.from, 0, 4) && (v.custom === undefined || v.custom === true) && ids(v.who) && v.who.length > 0 && (int(v.src, 0, PICS.length - 1) || ID.test(v.src)) && bitsOk(v.used) && sums(v.took, 999) && sums(v.scores, 1e4) && when(v.at);
  if (key === 'pic') return when(v.at) && when(v.end) && (int(v.q, 0, PICS.length - 1) || photoOk(v.photo));
  if (key === 'show') return ids(v.in) && int(v.i, 0, 1) && when(v.at);
  if (/^g:[0-9a-f]{16}$/.test(key)) return HEX.test(v.c);
  if (/^n:[0-9a-f]{16}$/.test(key)) return /^(pick|show)$/.test(v.on);
  return false;
}

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const person = (id) => room.get('p:' + id);
const players = () => Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, MOST);
const isBot = (id) => !!person(id)?.bot;
const people = () => players().filter((p) => !p.bot);
const nameOf = (id) => person(id)?.name ?? 'Someone';
const tag = (id) => isBot(id) ? ' <i class="tag">bot</i>' : '';
const You = (id) => id === me ? 'You' : esc(nameOf(id));
const solo = () => room?.code === 'SOLO';
const least = () => solo() ? 1 : 2;
const alone = () => solo() && players().length < 2;

/* ---------- bots ---------- */
const BOTS = { Beige: 1.25, Mauve: .6, Khaki: 1, Sepia: .8, Teal: .45, Taupe: 1.1, Ochre: .7, Puce: 1.4, Umber: .9 }; // how far off each one tends to be
const LAST_BOT = (all) => all.filter((p) => p.bot).at(-1);
function guessed(r, name, hex) { // what a bot hands in: remembered a bit wrong, now and then a lot. Only plain sums, so it comes out the same on every phone
  let h = 2166136261; for (const c of r + name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const roll = () => { h = h + 0x6d2b79f5 >>> 0; let t = Math.imul(h ^ h >>> 15, h | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const about = () => roll() + roll() + roll() - 1.5, off = (BOTS[name] || 1) * (roll() < .12 ? 2.2 : 1), fit = (n) => Math.min(1, Math.max(0, n));
  const [a, b, c] = toHsv(fromHex(hex));
  return toHex(toRgb([(a + about() * 20 * off + 360) % 360, b < .06 ? b : fit(b + (about() * .26 + .03) * off), fit(c + about() * .24 * off)]));
}
function setBots(more) {
  const last = LAST_BOT(players());
  if (!more) return stand().stage === 'lobby' && last && room.put({ ['p:' + last.id]: { ...person(last.id), gone: true } });
  const all = players(), free = Object.keys(BOTS).filter((n) => !all.some((p) => p.name === n));
  if (stand().stage === 'lobby' && all.length < MOST && free.length) room.put({ ['p:' + newId()]: { name: any(free), at: lastAt() + 1, bot: true } });
}
const lastAt = () => Math.max(-1, ...Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => room.get(k).at));

function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = (key) => { const v = room.get(key); return v?.r === round.r ? v : null; };
  const here = (id) => !!person(id) && !person(id).gone;
  const pic = now('pic'), show = pic && now('show'), colors = {}, s = { round, pic, show, colors, here };
  if (!pic) return { ...s, stage: 'load', at: round.at };
  Object.assign(s, pic.photo ? { name: pic.photo.name.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase()) || 'This picture', hex: pic.photo.hex, line: pic.photo.shared ? '' : 'From ' + nameOf(round.src), photo: pic.photo } : { name: PICS[pic.q][0], hex: PICS[pic.q][2].slice(1), line: PICS[pic.q][3], q: pic.q, star: pic.q >= DRAWINGS });
  for (const id of round.who) { const g = now('g:' + id); if (g) colors[id] = g.c; else if (isBot(id)) colors[id] = guessed(round.r, nameOf(id), s.hex); }
  if (!show) { s.waiting = round.who.filter((id) => !colors[id] && here(id)); return { ...s, stage: 'pick', end: pic.end, at: pic.at, due: !s.waiting.length || (!!pic.end && room.timed && room.now() > pic.end + GRACE) }; }
  s.gain = {}; s.scores = { ...round.scores };
  for (const id of round.who) { s.gain[id] = show.in.includes(id) && colors[id] ? accuracy(colors[id], s.hex) : 0; s.scores[id] = (round.scores[id] || 0) + s.gain[id]; }
  return { ...s, stage: show.i ? 'over' : 'show', known: room.now() >= show.at + DRUM, last: round.n === round.of };
}

/* ---------- which picture: nobody in the room should get one twice ---------- */
const bit = (i) => 1n << BigInt(i);
const seen = () => { const h = read(localStorage, 'color-seen-2'); return bitsOk(h) ? BigInt('0x' + h) : 0n; };
function note(q) { const s = seen() | bit(q); write(localStorage, 'color-seen-2', s.toString(16)); }
function drawing(used, from) { // not used here yet, and if possible not seen on this phone either
  const all = PICS.map((_, i) => i).filter((i) => from === 2 || (i < DRAWINGS) === (from === 3)), old = BigInt('0x' + used), mine = seen();
  for (const from of [all.filter((i) => !((old | mine) & bit(i))), all.filter((i) => !(old & bit(i))), all]) if (from.length) return any(from);
}
const own = (id) => id === me ? ALBUM.all.length : room.get('m:' + id) || 0;
const pool = () => players().reduce((n, p) => n + own(p.id), 0);
const time = (ms) => ms ? Math.round(room.now()) + ms : 0;
const rounds = () => room.get('of') ?? 5, clock = () => room.get('clock') ?? 1, live = () => room.get('live') ?? 0, from = () => { const v = room.get('from') ?? (LONE && pool() ? 1 : LONE ? 0 : 4); return v === 1 && !pool() ? LONE ? 0 : 4 : v; }; // nobody has uploads anymore: customs
let added = false; // somebody who just added a picture wants to play with it

function deal({ used, took, custom, ...round }) {
  const ours = () => players().filter((p) => room.awake(p.id)).flatMap((p) => Array(Math.max(0, own(p.id) - (took[p.id] || 0))).fill(p.id)); // everybody's pictures have the same chance
  let have = ours(); if (!have.length && round.n === 1) { took = {}; have = ours(); } // all were played in earlier games: from the top
  const kind = round.from === 4 ? 'custom' : round.from === 1 ? have.length ? 'ours' : LONE ? 'drawn' : 'custom' // customs fill in when the uploads run out
    : round.from === 2 ? any([...(LONE ? [] : ['custom', 'custom']), ...(have.length ? ['ours'] : []), 'drawn']) : 'drawn';
  const r = newId(), next = { ...round, r, who: players().map((p) => p.id), at: time(1), used, took };
  if (kind === 'custom') return { round: { ...next, src: me, custom: true } };
  const src = kind === 'ours' ? any(have) : drawing(used, round.from);
  if (kind === 'ours') return { round: { ...next, src, took: { ...took, [src]: (took[src] || 0) + 1 } } };
  return { round: { ...next, src, used: (BigInt('0x' + used) | bit(src)).toString(16) }, pic: look(r, round.clock, { q: src }) };
}
const look = (r, clock, what) => ({ r, at: time(1), end: time(TIMES[clock]), ...what });
function startGame() {
  const old = room.get('round');
  if (players().length >= least()) { room.put(deal({ n: 1, of: rounds(), clock: clock(), live: live(), from: from(), scores: {}, used: old?.used ?? room.get('keep') ?? '0', took: old?.took ?? {} })); }
}
const sent = new Set(read(localStorage, 'color-sent') || []); // ids of players' pictures that were up in any room this phone was in. Friends can hold the same ones
const told = (id) => { sent.add(id); write(localStorage, 'color-sent', [...sent].slice(-600)); };
async function bring(s) { // it's this phone's turn to show one of its own, or to fetch a custom
  const all = ALBUM.all, key = s.round.r + s.round.at; let p;
  if (s.round.custom) {
    try { p = await CLOUD.custom(sent); } catch {}
    if (!p) await new Promise((go) => setTimeout(go, 2000));
    if (!room) return;
    const now = stand(); if ( now.round?.r + now.round?.at !== key || now.stage !== 'load') return;
    if (!p) { bring.none = key; return changed(); } // another phone tries, or this one again
  } else {
    if (all.every((p) => sent.has(p.id))) for (const p of all) sent.delete(p.id);
    const left = all.filter((p) => !sent.has(p.id)); p = any(left.length ? left : all);
  }
  if (!p) return;
  const { keep, cloud, customs, stamp, ...photo } = p; told(p.id);
  room.put({ pic: look(s.round.r, s.round.clock, { photo: customs || s.round.custom ? { ...photo, shared: true } : photo }) });
}

/* ---------- handing in ---------- */
const toShow = (s, who) => ({ show: { r: s.round.r, in: s.round.who.filter((id) => who.includes(id)), i: 0, at: time(1) } });
function pick(r, c) {
  const s = stand();
  if (s.stage === 'pick' && s.round.r === r && !s.colors[me]) room.put({ ['g:' + me]: { r, c }, ...(s.waiting.every((w) => w === me) && toShow(s, [...Object.keys(s.colors), me])) }); // the last one in also starts the next part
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

/* The color being mixed, kept through a reload, and how this phone did so far */
const FIRST = [0, 0, 1];
let draft = { r: '', hsv: FIRST, rgb: null, done: false, past: [] };
const drafted = (s) => { if (draft.r !== s.round.r) { draft = { r: s.round.r, hsv: FIRST, rgb: null, done: false, past: s.round.n === 1 ? [] : draft.past }; } return draft; };
const keepDraft = () => write(sessionStorage, KEY + '-draft', draft);
const mixed = (d) => toHex(d.rgb || toRgb(d.hsv));
function submit(s) { const d = drafted(s), r = s.round.r, c = mixed(d); hand('g', s, () => pick(r, c)); }

/* Moving on takes more than half of everybody whose phone is awake */
function votes(s) {
  const all = people().map((p) => p.id), up = all.filter((id) => room.awake(id)), yes = up.filter((id) => { const v = room.get('n:' + id); return v?.r === s.round.r && v.on === s.stage; });
  const need = solo() ? 1 : Math.floor(up.length / 2) + 1, mine = yes.includes(me) || handed(s, 'n' + s.stage);
  return { all, yes, need, mine, count: yes.length + (mine && !yes.includes(me) ? 1 : 0), enough: yes.length >= need };
}
const onward = (s) => s.stage === 'pick' ? toShow(s, Object.keys(s.colors)) : s.last ? { show: { ...s.show, i: 1 } } : deal({ ...s.round, n: s.round.n + 1, scores: s.scores });
const slow = (s) => s.stage === 'pick' && !s.end && room.now() - s.at > 30000 && Object.keys(s.colors).some((id) => !isBot(id));
const open = (s) => s.stage === 'show' ? s.known : slow(s);
function vote() {
  const s = stand(), v = open(s) && votes(s), r = s.round?.r, on = s.stage;
  if (!v || v.mine) return;
  hand('n' + on, s, () => { // the vote that decides it also moves everybody on, in the same message
    const now = stand(); if (now.round?.r !== r || now.stage !== on) return;
    const w = votes(now); if (!w.yes.includes(me)) room.put({ ['n:' + me]: { r, on }, ...(w.yes.length + 1 >= w.need && onward(now)) });
  }, v.all);
  draw();
}
const ballot = (s, label) => { const v = votes(s); return `${button('vote', v.mine ? 'You’re ready' : label, v.mine ? 'disabled' : '', s.stage === 'show' ? '' : 'plain')}${solo() ? '' : `<p class="small" role="status">${Math.min(v.count, v.need)} of ${v.need} votes to move on</p>`}`; };

/* Things nobody presses: the phones take turns, so that the first one that's awake does it and the others hear of it in time */
function steer(s) {
  const r = s.round.r, stage = s.stage;
  if (stage === 'load' && s.round.src === me && ALBUM.ready && bring.r !== r + s.round.at) { bring.r = r + s.round.at; bring(s); return; }
  if (stage === 'pick' && s.end && room.timed && room.now() >= s.end && s.round.who.includes(me) && !s.colors[me] && !handed(s, 'g') && drafted(s).done) submit(s);
  const ready = (s) => s.stage === 'load' ? room.now() - s.at > PATIENCE || !s.here(s.round.src) || (s.round.src === me && (s.round.custom ? bring.none === r + s.round.at : !ALBUM.all.length)) : s.due || (open(s) && votes(s).enough);
  if (!ready(s) || room.timers?.lead) return;
  const line = s.round.who.filter((id) => s.here(id) && !isBot(id) && room.awake(id)), at = line.indexOf(me);
  room.later('lead', 250 + 600 * (at < 0 ? line.length : at), () => {
    const now = stand();
    if (now.round?.r !== r || now.stage !== stage || !ready(now)) return;
    if (stage !== 'load') return room.put(onward(now));
    const { custom, ...round } = now.round;
    if (!LONE && (round.from === 4 || round.from === 1)) return room.put({ round: { ...round, custom: true, src: line[(line.indexOf(round.src) + 1) % line.length] || me, at: time(1) } }); // never anything but pictures here
    const q = drawing(round.used, round.from); // a drawing steps in for a picture that never came
    room.put({ round: { ...round, src: q, used: (BigInt('0x' + now.round.used) | bit(q)).toString(16) }, pic: look(r, now.round.clock, { q }) });
  }, false);
}

/* ---------- the room ---------- */
const seated = () => me && players().some((p) => p.id === me);
function sit() {
  const now = players(), full = now.length >= MOST, bot = LAST_BOT(now);
  if (full && !bot) return;
  const used = now.map((p) => p.name.toLowerCase());
  let name = clean(read(localStorage, 'party-name')) || 'Guest';
  for (let n = 2, base = name; used.includes(name.toLowerCase()); n++) name = clean(base.slice(0, 9)) + ' ' + n;
  room.put({ ['p:' + me]: { name, at: lastAt() + 1 }, ...(full && { ['p:' + bot.id]: { ...person(bot.id), gone: true } }), // a bot makes room for a person
    ...(own(me) && { ['m:' + me]: own(me) }) });
  SFX.join();
}
const tell = () => { if (room && seated() && own(me) !== (room.get('m:' + me) || 0)) room.spread('album', 600, () => room && own(me) !== (room.get('m:' + me) || 0) && room.put({ ['m:' + me]: Math.min(999, own(me)) })); };
let saved = '', opened = 0, removed = false, beaten = false;
function enter(code, { state = {}, id, ahead = null, make } = {}) {
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; was = ''; out = null;
  draft = read(sessionStorage, KEY + '-draft') || draft;
  if (make) { state = { open: [true, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0 }, 2, me], ['m:' + me]: [Math.min(999, ALBUM.all.length), 3, me], ...(added && { from: [1, 4, me] }) }; ahead = 0; }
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
      else if (room.joined && room.synced && people().length < MOST) room.polite('sit', Math.random() * 900, () => { if (!seated() && !removed) sit(); });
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

/* ---------- pictures on the screen ---------- */
const drawn = (i, c, label = '') => { const [, back, , , art] = PICS[i]; return `<svg class="art" viewBox="0 0 400 400" role="img" aria-label="${label || PICS[i][0]}"${c ? ` style="--c:#${c}"` : ''}><path class="n" d="M0 0H400V400H0Z" fill="${back}"/>${art}</svg>`; };
const shot = (s, c, wide = '') => s.photo ? `<canvas class="art" data-fill="${c}" data-wide="${wide}" role="img" aria-label="${esc(s.name)}"></canvas>` : drawn(s.q, c);
const loaded = new Map(); // photos ready to paint, the last few
function ready(p) { const key = p.img.length + p.img.slice(-60) + JSON.stringify([p.seeds, p.tol, p.near, p.hex]); let x = loaded.get(key); if (!x) { loaded.set(key, x = Photo.load(p)); if (loaded.size > 3) loaded.delete(loaded.keys().next().value); } return x; }
async function develop(p, root = $('main')) { // paints every canvas of this picture that isn't yet
  try { const x = await ready(p); develop.now = x; for (const c of root.querySelectorAll('canvas[data-fill]')) if (c.done !== c.dataset.fill) { c.done = c.dataset.fill; x.paint(c, c.dataset.fill); } } catch {}
}

/* ---------- the wheel and the sliders ---------- */
const MODES = { hsv: [['Hue', 360], ['Strength', 100], ['Brightness', 100]], rgb: [['Red', 255], ['Green', 255], ['Blue', 255]] };
let mode = read(localStorage, 'color-mode') === 'rgb' ? 'rgb' : 'hsv';
const sliders = () => MODES[mode].map(([name, max], i) => `<label class="slide"><span>${name}</span><input type="range" data-i="${i}" min="0" max="${max}" step="${mode === 'rgb' ? 1 : .5}"></label>`).join('');
const mixer = () => `<div class="wheel" aria-hidden="true"><i class="dark"></i><i class="dot"></i></div>`;
const desk = () => `<div class="desk"><div class="slides">${sliders()}</div><div class="modes" role="group" aria-label="Sliders">${Object.keys(MODES).map((m) => `<button type="button" data-do="mode" data-v="${m}" aria-pressed="${m === mode}">${m === 'hsv' ? 'Hue' : 'RGB'}</button>`).join('')}</div></div>`;
/* Makes the wheel and the sliders inside root change d.hsv and d.rgb. moved(touched) is called after every change */
function wire(root, d, moved) {
  const wheel = root.querySelector('.wheel'), dot = root.querySelector('.dot'), dark = root.querySelector('.dark');
  const put = (touched) => {
    const [h, s, v] = d.hsv, rgb = d.rgb || toRgb(d.hsv), a = h * Math.PI / 180, css = (c) => `rgb(${c.map(Math.round)})`;
    dot.style.left = 50 + Math.sin(a) * s * 50 + '%'; dot.style.top = 50 - Math.cos(a) * s * 50 + '%'; dot.style.background = css(rgb); dark.style.opacity = 1 - v;
    const at = mode === 'rgb' ? rgb : [h, s * 100, v * 100];
    for (const el of root.querySelectorAll('.slide input')) {
      const i = +el.dataset.i; if (document.activeElement !== el || !touched || Math.abs(el.value - at[i]) > 1) el.value = at[i];
      const end = (x) => css(mode === 'rgb' ? rgb.map((c, k) => k === i ? x * 255 : c) : toRgb(i === 1 ? [h, x, v] : [h, s, x]));
      el.style.setProperty('--track', mode === 'hsv' && !i ? 'linear-gradient(90deg,red,#ff0,lime,cyan,blue,#f0f,red)' : `linear-gradient(90deg,${end(0)},${end(1)})`);
    }
    moved(touched);
  };
  wheel.onpointerdown = wheel.onpointermove = (e) => {
    if (e.type === 'pointerdown') { if (e.button) return; try { wheel.setPointerCapture(e.pointerId); } catch {} wheel.held = e.pointerId; } else if (wheel.held !== e.pointerId) return;
    const b = wheel.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1;
    d.hsv = [(Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, Math.min(1, Math.hypot(x, y)), d.hsv[2] || 1]; d.rgb = null; put(true);
  };
  wheel.onpointerup = wheel.onpointercancel = () => { wheel.held = null; };
  root.oninput = (e) => {
    const el = e.target; if (el.type !== 'range' || !el.dataset.i) return;
    const i = +el.dataset.i, n = +el.value;
    if (mode === 'rgb') { d.rgb = (d.rgb || toRgb(d.hsv)).map((c, k) => k === i ? n : Math.round(c)); d.hsv = toHsv(d.rgb, d.hsv); }
    else { d.hsv = d.hsv.map((c, k) => k === i ? (i ? n / 100 : n % 360) : c); d.rgb = null; }
    put(true);
  };
  root.put = put; put(false);
}
const tint = (hex) => document.documentElement.style.setProperty('--you', '#' + hex); // the page has no color of its own, only yours

/* ---------- sounds ---------- */
const drum = () => { for (let i = 0; i < 17; i++) tone(92, i * .1, .09, .05 + i * .007, 'triangle', 60); };
const chime = (n) => { const top = n >= 950 ? 5 : n >= 850 ? 4 : n >= 700 ? 3 : n >= 500 ? 2 : 1; for (let i = 0; i < top; i++) tone([392, 494, 587, 784, 1175][i], i * .09, .35, .1, 'triangle'); };
const cheer = () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, i * .12, .35, .1, 'triangle'); };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

/* ---------- screens ---------- */
function view(name, html, step = '') { // only what changed is drawn again. A new step starts from the top of the page
  const main = $('main');
  if (view.last === html) return false;
  const same = view.now === name + step, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.now = name + step;
  main.innerHTML = html; main.className = name; main.oninput = null;
  if (!same) { scrollTo(0, 0); void main.offsetWidth; main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  return true;
}
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const title = '<h1>Match that <em>color</em></h1>';
const COVER = PICS.findIndex((p) => p[0] === 'The Frog Prince');
const hero = { hsv: FIRST, rgb: null };
const albumLink = () => `<button class="link" data-do="album">Your own pictures${ALBUM.all.length ? ` (${ALBUM.all.length})` : ''}</button>`;
function heroOn() { const root = document.querySelector('.hero'); if (root) wire(root, hero, () => tint(mixed(hero))); }
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; was = '';
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title}<div class="hero">${drawn(COVER, '', 'A frog prince without its green')}${mixer()}</div><p class="pitch">What color is Mario’s cap, exactly? Mix it from memory. The closest wins.</p><p id="msg" role="alert">${esc(msg)}</p>
    ${back ? button('back', `Go back to ${esc(old.code)}`) : ''}${LONE ? '' : nameField()}
    ${LONE ? button('solo', 'Play') + '<p class="small">This private copy can’t link phones, so here you play alone.</p>'
    : button('open', 'Start a room', '', back ? 'plain' : '') + `<form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>
    <p class="small">2 to 10 players, each on their own phone.</p>${plain('solo', 'Play alone')}`}${albumLink()}`);
  heroOn();
  const form = document.querySelector('.join');
  if (form) form.onsubmit = (e) => { e.preventDefault(); const c = $('typed').value.trim().toUpperCase(); if (!CODE.test(c)) return say('A code is four letters, like KRTB. It never has vowels.'); if (named()) enter(c); };
}
function invited(code) { view('home', `${title}<div class="hero">${drawn(COVER, '', 'A frog prince without its green')}${mixer()}</div><p id="msg" role="alert"></p>${nameField()}${button('enter', `Join ${code}`, `data-v="${code}"`)}${plain('home', 'Start my own room')}`); heroOn(); }
const say = (text) => { const m = $('msg'); if (m) m.textContent = text; };
function named() {
  const name = clean($('name').value);
  if (!name) { say('Type your name first, so the others know who you are.'); $('name').focus(); return false; }
  write(localStorage, 'party-name', name); return true;
}
const wait = (head, text, more) => view('wait', `<h2>${head}</h2><p>${text}</p>${more}`);

let was = '', timer = 0;
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').innerHTML = solo() ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 8000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return people().length < MOST ? wait(`Joining ${room.code}`, 'One moment.', plain('leave', 'Cancel')) : wait(`${room.code} is full`, 'Ten is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand(), now = s.round ? s.round.r + s.stage : 'lobby', t = room.now();
  clearTimeout(timer);
  const next = [s.end, s.end && s.end + GRACE + 5, s.stage === 'show' && s.show.at + DRUM].filter((x) => x && x > t);
  if (next.length) timer = setTimeout(draw, Math.min(...next) - t + 5);
  if (now !== was) {
    const news = was !== ''; was = now;
    if (!$('over').hidden && !['help', 'room'].includes($('over').dataset.kind)) close();
    if (s.stage === 'pick') { if (s.q !== undefined) note(s.q); else if (/^[0-9a-f]{16}$/.test(s.photo?.id)) told(s.photo.id); tint(mixed(drafted(s))); if (news) { SFX.deal(); buzz(60); } }
    if (s.stage === 'show' && news && !s.known) drum();
    if (s.stage === 'over' && news && (alone() || winners(s).includes(me))) cheer();
  }
  ({ lobby, load: loading, pick: picking, show: showing, over: ended })[s.stage](s);
  const c = $('clock');
  if (c) { const left = Math.max(0, Math.ceil((s.end - t) / 1000)), text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (c.textContent !== text) { c.textContent = text; c.classList.toggle('low', left < 11); if (left > 0 && left < 6) tone(700, 0, .06, .08, 'square'); } }
  if (s.round) steer(s);
}

const seats = () => players().map((p) => `<li><b>${esc(p.name)}</b>${p.id === me ? '<i>you</i>' : p.bot ? `<i>bot</i>${stand().stage === 'lobby' ? `<button class="out" data-do="out" data-v="${p.id}">Take out</button>` : ''}` : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}${own(p.id) ? `<small>${many(own(p.id), 'picture')}</small>` : ''}</li>`).join('');
const choice = (act, now, all, name) => `<h2>${name}</h2><div class="opts" role="group" aria-label="${name}" style="--n:${all.filter(([v]) => v !== 4).length}">${all.map(([v, text]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${now === v}">${text}</button>`).join('')}</div>`;
function lobby() {
  const n = players().length, left = least() - n, bots = n - people().length;
  view('lobby', `${solo() ? `<h2 class="alone">Playing ${n > 1 ? 'with bots' : 'alone'}</h2>` : `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}<ul class="seats">${seats()}${left > 0 ? '<li class="free"><b>Waiting for one more</b></li>' : ''}</ul>`}${solo() && n > 1 ? `<ul class="seats">${seats()}</ul>` : ''}
    <div class="bots" role="group" aria-label="Bots"><h2>Bots</h2><button data-do="bot" data-v="-1" aria-label="One bot less" ${bots ? '' : 'disabled'}>−</button><b role="status">${bots}</b><button data-do="bot" data-v="1" aria-label="One bot more" ${n < MOST && bots < Object.keys(BOTS).length ? '' : 'disabled'}>+</button></div>
    ${choice('of', rounds(), [[3, '3'], [5, '5'], [8, '8']], 'How many')}
    ${choice('from', from(), [...(LONE ? [] : [[4, 'Dandito Customs']]), ...(pool() ? [[1, solo() ? 'My uploads' : 'Our uploads']] : []), [0, 'Names only'], [3, 'Drawings'], [2, 'Mix']], 'Which ones')}${albumLink()}
    ${choice('clock', clock(), [[0, '20 s'], [1, '45 s'], [2, 'No clock']], 'Time to mix')}
    ${choice('live', live(), [[0, 'Stays blank'], [1, 'Fills in']], 'The picture while you mix')}
    ${button('start', left > 0 ? 'Waiting for one more' : solo() ? 'Start' : `Start with ${n}`, left > 0 ? 'disabled' : '')}${solo() ? '' : '<p class="small">Anyone can start. Up to 10 can play.</p>'}`);
}
const bar = (s) => `<div class="bar"><span>Round ${s.round.n} of ${s.round.of}</span>${s.end ? '<b id="clock" role="timer"></b>' : ''}</div>`;
const queue = (s) => { const w = s.waiting.filter((id) => id !== me); return `<p class="lead" role="status">${w.length ? (w.length > 3 ? `${w.length} are still mixing` : `${names(w.map((id) => esc(nameOf(id))))} ${w.length === 1 ? 'is' : 'are'} still mixing`) : 'That’s everyone'}</p>${slow(s) && w.length ? ballot(s, 'Go on without them') : ''}`; };
const head = (s) => `<h2>${esc(s.name)}</h2>${s.star ? `<p class="part">${esc(s.line)}</p>` : ''}`;
const find = (s) => `<a class="link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?udm=2&q=${encodeURIComponent(s.name)}">See real pictures</a>`;
const loading = (s) => view('load', `${bar(s)}<h2>${s.round.custom ? 'Here comes the next one' : s.round.src === me ? 'Sending your picture' : `${esc(nameOf(s.round.src))} is sending a picture`}</h2><div class="easel blank"></div>${s.round.custom && bring.none?.startsWith(s.round.r) ? '<p class="lead" role="status">The pictures can’t be reached. Check your connection, the game keeps trying.</p>' : ''}`);

function picking(s) {
  const d = drafted(s), sentIt = s.colors[me] ?? (handed(s, 'g') ? mixed(d) : null);
  if (sentIt || !s.round.who.includes(me)) {
    if (view('pick sent', `${bar(s)}${head(s)}<div class="easel">${shot(s, sentIt && s.round.live ? sentIt : '')}</div>${sentIt ? `<div class="chip" style="--c:#${sentIt}"><b>Your color</b></div>` : '<p class="lead">You’re in from the next picture.</p>'}${queue(s)}`, s.round.r) && s.photo) develop(s.photo);
    else if (s.photo) develop(s.photo);
    return;
  }
  if (!view('pick', `${bar(s)}${head(s)}<div class="easel">${shot(s, '')}</div><div class="mix">${mixer()}<div class="side"><div class="chip"><b>Your color</b></div>${button('send', 'Hand it in', 'disabled')}</div></div>${desk()}`, s.round.r)) return;
  const main = $('main'), art = main.querySelector('.easel .art'); let frame = 0;
  if (s.photo) develop(s.photo).then(() => d.done && s.round.live && art.isConnected && main.put(false));
  wire(main, d, (touched) => {
    if (touched) d.done = true;
    const hex = mixed(d); tint(hex); if (touched) keepDraft();
    main.querySelector('[data-do=send]').disabled = !d.done;
    if (!s.round.live || !d.done) return;
    if (!s.photo) art.style.setProperty('--c', '#' + hex);
    else if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (art.isConnected) develop.now?.paint(art, mixed(d)); });
  });
}

const verdict = (n) => n >= 990 ? 'Perfect eye' : n >= 950 ? 'So close' : n >= 870 ? 'Really good' : n >= 750 ? 'Not bad' : n >= 550 ? 'Somewhere near' : n >= 300 ? 'Way off' : 'What was that?';
let peek = {}; // whose color is up, if not your own
function showing(s) {
  const mine = s.colors[me], key = s.round.r, order = s.round.who.filter((id) => s.show.in.includes(id)).sort((a, b) => s.gain[b] - s.gain[a]), none = s.round.who.filter((id) => !s.show.in.includes(id) && s.here(id));
  if (!s.known) { if (view('result', `${bar(s)}${head(s)}<div class="easel">${shot(s, mine || '')}</div><div class="pair wait"><div class="chip" style="--c:#${mine || 'dedede'}"><b>${mine ? 'Your color' : 'No color from you'}</b></div><div class="chip none"><b>The real one</b></div></div><p class="score" aria-hidden="true">&nbsp;</p>`, key) && s.photo) develop(s.photo); return; }
  if (showing.key !== key) {
    showing.key = key;
    if (s.round.who.includes(me)) { draft.past[s.round.n - 1] = { name: s.name, hex: s.hex, mine: mine || null, n: s.gain[me] }; keepDraft(); }
    if (room.now() - s.show.at < DRUM + 1500 && mine) { chime(s.gain[me]); if (s.gain[me] >= 950) buzz(80); }
  }
  const real = s.photo ? 'real' : s.hex, who = peek.r === key && s.colors[peek.id] && s.show.in.includes(peek.id) ? peek.id : me, theirs = s.colors[who], whose = who === me ? 'Your color' : `${esc(nameOf(who))}’s color`, now = key + who;
  if (view('result known', `${bar(s)}${head(s)}<div class="easel"><div class="under">${shot(s, theirs || '')}</div><div class="wipe">${shot(s, real)}</div></div>
    <div class="pair"><div class="chip" style="--c:#${theirs || 'dedede'}"><b>${theirs ? whose : 'No color from you'}</b>${theirs ? `<small>#${theirs.toUpperCase()}</small>` : ''}</div><div class="chip" style="--c:#${s.hex}"><b>The real one</b><small>#${s.hex.toUpperCase()}</small></div></div>
    <p class="score" role="status">${theirs ? `<b>${pct(s.gain[who])}%</b> ${verdict(s.gain[who])}` : 'Nothing handed in'}</p>${s.star ? find(s) : s.line ? `<p class="small">${esc(s.line)}</p>` : ''}
    ${alone() ? '' : `<p class="lead tip">Tap a score to see that color</p><ol class="ranks">${order.map((id) => `<li class="${id === me ? 'me' : ''}"><button data-do="peek" data-v="${id}" aria-pressed="${id === who}"><span>${1 + order.filter((x) => s.gain[x] > s.gain[id]).length}</span><div class="mini">${shot(s, s.colors[id], 120)}</div><b>${You(id)}${tag(id)}</b><em>${pct(s.gain[id])}%</em></button></li>`).join('')}${none.map((id) => `<li class="no"><span></span><div class="mini">${shot(s, '', 120)}</div><b>${You(id)}</b><em>0%</em></li>`).join('')}</ol>`}
    ${ballot(s, s.last ? alone() ? 'See how you did' : 'Who won?' : 'Next picture')}`, key + 'known')) {
    if (showing.seen === now) document.querySelector('.easel').classList.add('still'); // drawn again for a vote: no second wipe
    showing.seen = now;
    if (s.photo) develop(s.photo);
  }
}

const order = (s) => Object.keys(s.scores).filter((id) => s.here(id) || s.scores[id]).sort((a, b) => s.scores[b] - s.scores[a] || (nameOf(a) < nameOf(b) ? -1 : 1));
const winners = (s) => { const o = order(s); return o.filter((id) => s.scores[id] && s.scores[id] === s.scores[o[0]]); };
function ended(s) {
  const o = order(s), w = winners(s), average = (id) => Math.round(s.scores[id] / s.round.of), past = draft.past.filter(Boolean);
  let best = '';
  if (alone()) {
    const key = 'color-best-' + s.round.of, old = read(localStorage, key) || 0, n = average(me);
    if (ended.r !== s.round.r) { ended.r = s.round.r; ended.old = old; if (n > old) write(localStorage, key, n); }
    best = n > ended.old ? (ended.old ? `<p class="lead">A new best. Before it was ${pct(ended.old)}%.</p>` : '') : `<p class="lead">Your best over ${s.round.of} rounds is ${pct(ended.old)}%.</p>`;
  }
  view('over', `${alone() ? `<p class="lead">Your accuracy</p><h1>${pct(average(me))}%</h1>${best}` : `<h1>${!w.length ? 'Nobody wins' : w.length === 1 && w[0] === me ? 'You win!' : `${names(w.map(You))} ${w.length === 1 ? 'wins' : 'win'}!`}</h1><p class="small">Average over ${s.round.of} rounds</p>
    <ol class="ranks">${o.map((id) => `<li class="${id === me ? 'me' : ''}"><span>${1 + o.filter((x) => s.scores[x] > s.scores[id]).length}</span><b>${You(id)}${tag(id)}</b><em>${pct(average(id))}%</em></li>`).join('')}</ol>`}
    ${past.length ? `<h2>Your colors</h2><ul class="past">${past.map((p) => `<li><div><i style="--c:${p.mine ? '#' + p.mine : 'var(--none-flat)'}"></i><i style="--c:#${p.hex}"></i></div><b>${esc(p.name)}</b><em>${pct(p.n)}%</em></li>`).join('')}</ul><p class="small">Yours on the left, the real one on the right.</p>` : ''}
    ${players().length >= least() ? button('again', 'Play again') : ''}${plain('lobby', solo() ? 'Change the game' : 'Back to the room')}`);
}

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; editing = null; }
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>You get a famous character, or a picture that has lost one color. Mix the exact color from memory. The closest wins.</p>
  <h3>Mixing</h3><p>Drag around the wheel. Around the edge are the colors, and toward the middle they get paler. Then fine-tune with the sliders, and set how dark it is with Brightness. RGB gives you red, green and blue sliders instead.</p>
  <h3>Handing in</h3><p>Once you hand it in, it’s final. If time runs out, the color you have is handed in for you.</p>
  <h3>Points</h3><p>100% is the exact same color. It’s measured the way eyes see it, so being a little too dark costs less than being the wrong color. The best average over all the pictures wins.</p>
  <h3>Names only</h3><p>You see the name, which part to match, and an ordinary thing that fills with the color. Colors change a little from show to show, so the usual one counts. Afterwards a link finds real pictures of them.</p>
  ${LONE ? '' : '<h3>Dandito Customs</h3><p>Pictures of famous characters that Dandito picked, each with one color taken out. This is a fan game: the characters belong to the companies that made them, who have nothing to do with it.</p>'}<h3>Uploads</h3><p>Load any picture from your phone and tap the color to take out. It only goes to the people in your room while it’s being played, and it’s gone when you close the page, unless you tick the box to keep it.${LONE ? '' : ' If there are fewer uploads than rounds, Dandito Customs fill in.'}</p>
  <h3>Bots</h3><p>Pick how many before you start. They mix from memory too, so they’re sometimes close and sometimes way off. Teal and Mauve have the best eyes, Puce the worst. A bot leaves if a person needs its place.</p>
  <h3>Moving on</h3><p>The next picture comes up once more than half of you tap Next.</p>
  <h3>Tips</h3><p>The parts that are still there help. Compare your color with them: is it darker than the outline, brighter than the background? Most people remember colors stronger than they are.</p>${button('close', 'Got it')}`);
const menu = () => sheet('room', `${solo() ? '<h2>Menu</h2>' : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul><p class="small">Someone new joins from the next picture.</p>${button('share', 'Send invite link')}`}${plain('leave', solo() ? 'Stop playing' : 'Leave the room')}${plain('close', 'Close')}`);

/* ---------- your own pictures ---------- */
let editing = null, line = [];
function album(msg = '') {
  editing = null;
  sheet('album', `<h2>Your own pictures</h2><p>${ALBUM.all.length ? 'Tap one to change it.' : 'Add pictures of any character you like, then tap the color to take out.'}</p>
    ${ALBUM.all.length ? `<ul class="album">${ALBUM.all.map((p, i) => `<li><button data-do="edit" data-v="${i}"><canvas class="art" data-fill="" data-wide="200"></canvas><b>${esc(p.name || 'No name')}</b><small>${p.cloud ? p.customs ? 'In Customs' : 'Saved' : p.keep ? 'On this device' : 'Just for now'}</small></button></li>`).join('')}</ul>` : ''}
    <p id="note" role="alert">${esc(msg)}</p><label class="b file">Add pictures<input type="file" id="file" accept="image/*" multiple></label>${plain('close', 'Done')}
    <p class="small">${CLOUD.code ? 'Saved ones are on every device where you open your link. Everyone can play with the ones in Dandito Customs, the others are only yours.' : 'They stay in this browser.'} In a room, a picture goes to the other phones only while it’s being played.</p>`);
  $('file').onchange = (e) => add([...e.target.files]);
  (async () => { for (const [i, c] of [...document.querySelectorAll('.album canvas')].entries()) { const p = ALBUM.all[i]; try { const x = await Photo.load(p); if (!c.isConnected) return; x.paint(c, ''); } catch {} } })();
}
async function add(files) {
  files = files.filter((f) => f.type.startsWith('image/') || !f.type).slice(0, 40); if (!files.length) return;
  const note = $('note'); if (note) note.textContent = 'Loading';
  const made = []; let bad = 0;
  for (const f of files) try { made.push({ id: newId(), name: /^(img|image|dsc|screenshot|photo|unnamed|download|pxl)[\W_\d]/i.test(f.name + '_') ? '' : label(f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ')), img: await shrink(f), seeds: [], tol: 35, near: false, hex: '000000' }); } catch { bad++; }
  if ($('over').hidden) return;
  line = made; if (made.length) edit(line.shift()); else album(bad === 1 ? 'That file couldn’t be opened as a picture.' : 'Those files couldn’t be opened as pictures.');
}
async function edit(p) {
  const old = ALBUM.all.some((x) => x.id === p.id), e = editing = { p: { ...p, seeds: [...p.seeds] }, x: null };
  sheet('edit', `<h2>Tap the color to take out</h2><div class="easel"><canvas class="art tap"></canvas></div><p id="note" class="small" role="status"></p>
    <label class="slide"><span>How much</span><input type="range" id="tol" min="0" max="100" value="${p.tol}"></label>
    <label class="check"><input type="checkbox" id="near" ${p.near ? 'checked' : ''}><span>Only the patch I tap, not everywhere</span></label>
    <div class="answer"><span>The color to guess</span><i></i></div>
    <label class="field"><span>Who or what is it?</span><input id="who" maxlength="28" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(p.name)}" placeholder="Name of the character"></label>
    <label class="check"><input type="checkbox" id="keep" ${p.keep && (p.cloud || !CLOUD.code) ? 'checked' : ''}><span>${CLOUD.code ? 'Save to my collection' : 'Keep it on this device'}<small>Otherwise it’s gone when this page closes.</small></span></label>${CLOUD.code ? `
    <label class="check"><input type="checkbox" id="customs" ${p.customs ? 'checked' : ''}><span>Put in Dandito Customs<small>Everyone who plays can get it.</small></span></label>` : ''}
    <div class="two">${plain('undo', 'Undo tap')}${button('save', line.length ? `Use it, ${line.length} to go` : 'Use it')}</div>${plain('drop', old ? 'Delete picture' : 'Skip picture')}`);
  const c = document.querySelector('.tap');
  try { e.x = await Photo.load({ ...e.p, hex: '000000' }); } catch { return album('That picture couldn’t be opened.'); }
  if (editing !== e) return;
  c.onclick = (ev) => {
    if (e.p.seeds.length >= 12) return;
    const b = c.getBoundingClientRect(), x = Math.round(Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)) * 1000), y = Math.round(Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height)) * 1000);
    e.p.seeds.push([x, y, e.x.spot(x, y)]); cutOut();
  };
  $('tol').oninput = (ev) => { e.p.tol = +ev.target.value; cancelAnimationFrame(e.frame); e.frame = requestAnimationFrame(cutOut); };
  $('near').onchange = (ev) => { e.p.near = ev.target.checked; cutOut(); };
  if ($('customs')) { $('customs').onchange = (ev) => { if (ev.target.checked) $('keep').checked = true; }; $('keep').onchange = (ev) => { if (!ev.target.checked) $('customs').checked = false; }; }
  $('who').oninput = (ev) => { e.p.name = label(ev.target.value); };
  cutOut();
}
function cutOut() {
  const e = editing; if (!e?.x) return;
  const c = document.querySelector('.tap'), any = e.p.seeds.length;
  if (any) { e.x.choose(e.p); e.p.hex = e.x.usual() || e.p.seeds[0][2]; e.x.hex = e.p.hex; }
  e.x.paint(c, any ? '' : 'real');
  document.querySelector('.answer i').style.setProperty('--c', any ? '#' + e.p.hex : 'transparent');
  document.querySelector('[data-do=undo]').disabled = document.querySelector('[data-do=save]').disabled = !any;
  $('note').textContent = !any ? 'Everything in that color will go blank.' : e.x.share() > .9 ? 'Almost everything is gone. Try less with the slider.' : 'Missed a part? Tap it too, or move the slider.';
}

/* ---------- taps ---------- */
const setting = (key) => (v) => room.soon(key, () => { if (stand().stage === 'lobby' && room.get(key) !== +v) room.put({ [key]: +v }); });
const nextEdit = () => line.length ? edit(line.shift()) : album();
const changedAlbum = () => { tell(); if (room) draw(); else document.querySelector('.home [data-do=album]')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: albumLink() }).firstChild); };
const DO = {
  bot: (v) => setBots(+v > 0), // at once, so that three quick taps are three bots
  open: () => named() && enter(newCode(), { make: true }),
  solo: () => { if ($('name')) write(localStorage, 'party-name', clean($('name').value) || null); enter('SOLO', { make: true }); },
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, KEY) || read(localStorage, KEY), state = {}; for (const [k, e] of Object.entries(old.state || {})) if (Array.isArray(e) && valid(k, e[0])) state[k] = e; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  home: () => home(), leave: () => { close(); leave(); }, close, album: () => album(), sit: () => { removed = false; sit(); draw(); },
  out: (id) => { const may = () => isBot(id) ? stand().stage === 'lobby' : !room.awake(id); if (person(id) && may()) room.soon('out' + id, () => { if (!person(id).gone && may()) room.put({ ['p:' + id]: { ...person(id), gone: true } }); if (!$('over').hidden) menu(); }); },
  share: async (_, b) => {
    const url = location.origin + location.pathname + '#' + room.code, word = b.textContent, tell = (w) => { b.textContent = w; setTimeout(() => { b.textContent = word; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  of: setting('of'), clock: setting('clock'), live: setting('live'), from: setting('from'),
  start: () => room.soon('start', () => stand().stage === 'lobby' && startGame(), 100),
  again: () => { const r = stand().round?.r; room.soon('start', () => { const s = stand(); if (s.stage === 'over' && s.round.r === r) startGame(); }, 100); },
  lobby: () => room.soon('start', () => { const s = stand(); if (s.stage === 'over') room.put({ round: null, keep: s.round.used }); }, 100),
  mode: (v) => { mode = v; write(localStorage, 'color-mode', v); const m = $('main'); m.querySelector('.slides').innerHTML = sliders(); for (const b of m.querySelectorAll('.modes button')) b.setAttribute('aria-pressed', b.dataset.v === v); m.put(false); },
  send: () => { const s = stand(); if (s.stage === 'pick' && !s.colors[me] && !handed(s, 'g') && drafted(s).done) { submit(s); draw(); } },
  vote,
  peek: (id) => { const s = stand(); if (s.stage !== 'show' || !s.known) return; peek = { r: s.round.r, id }; showing.seen = ''; draw(); const e = document.querySelector('.easel'); if (e.getBoundingClientRect().top < 0) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },
  edit: (v) => edit(ALBUM.all[+v]),
  undo: () => { editing.p.seeds.pop(); cutOut(); },
  save: async (_, b) => {
    const e = editing, p = { ...e.p, keep: $('keep').checked }; b.disabled = true;
    if ($('customs')?.checked) p.customs = true; else delete p.customs;
    let bad = '';
    if (CLOUD.code) try {
      if (p.keep) { b.textContent = 'Saving'; p.cloud = await CLOUD.save(p); } else if (p.cloud) { await CLOUD.drop(p.id); delete p.cloud; }
    } catch (err) { bad = /full/.test(err.message) ? 'Your collection is full. Delete some first.' : 'That didn’t reach your collection. Check the connection and try again.'; }
    if (editing !== e) return;
    if (bad) { b.disabled = false; b.textContent = 'Try again'; $('note').textContent = bad; return; }
    const fresh = !p.customs && !ALBUM.all.some((x) => x.id === p.id);
    ALBUM.save(p); changedAlbum(); nextEdit();
    if (fresh) { if (!room) added = true; else if (stand().stage === 'lobby' && from() !== 1) room.put({ from: 1 }); }
  },
  drop: async (_, b) => {
    const e = editing; b.disabled = true;
    if (e.p.cloud && CLOUD.code) try { await CLOUD.drop(e.p.id); } catch { if (editing === e) { b.disabled = false; $('note').textContent = 'It couldn’t be deleted. Check the connection and try again.'; } return; }
    if (editing !== e) return;
    ALBUM.drop(e.p.id); changedAlbum(); nextEdit();
  }
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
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
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length && !$('over').hidden && $('over').dataset.kind === 'album') { e.preventDefault(); add(f); } });

$('help').onclick = help;
$('code').onclick = () => room?.get('open') && seated() && menu();
{
  const show = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  $('mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} show(); }; show();
  const code = location.hash.slice(1).toUpperCase(), old = read(sessionStorage, KEY);
  const mine = CLOUD.open();
  ALBUM.open().then(async () => {
    ALBUM.ready = true; changedAlbum();
    if (mine) album(CLOUD.code ? 'Loading the pictures' : '');
    let note = mine ? 'Your collection is open on this device.' : '';
    try { await CLOUD.sync(); if (mine && !CLOUD.code) note = 'That link doesn’t work anymore.'; } catch { note = 'The saved pictures couldn’t be reached. Try again later.'; }
    changedAlbum();
    if (!$('over').hidden && $('over').dataset.kind === 'album') album(note);
  });
  if (old && CODE.test(code) && old.code === code && Date.now() - old.at < KEEP) DO.back(); // a reload keeps the place
  else CODE.test(code) && !LONE ? invited(code) : home();
}
addEventListener('hashchange', () => { if (/^#(mine|pics)-/.test(location.hash)) return location.reload(); const code = location.hash.slice(1).toUpperCase(); if (!room && CODE.test(code) && !LONE) invited(code); });
