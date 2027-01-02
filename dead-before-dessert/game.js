/* Dead Before Dessert: one guest is secretly the killer and writes the murder. The victim watches it happen, then answers from
   beyond in single words. Whoever works out a part of it sees a flash of the killer, and in the end everybody accuses.

   The shared state (see party/room.js and party/crowd.js), from which every phone works out its own screen:
     open         true once the room exists
     loc          the place, or -1 for a surprise. clock: 0 quick, 1 normal, 2 no clock. as: alone only, 0 any, 1 guest, 2 killer, 3 victim
     seed         while everybody is in the lobby: what the next case's id is made from
     p:<id>       a player { name, at (order of joining), c (character), gone }
     round        { r, n, loc, who, c, k, clock, scores, played, at, end }     one case. c: everyone's character. k: the killer, a place in who.
                  Everything else that's drawn by lot (clothes, motives, finds) comes out of r, the same on every phone
     s:<id>       { r, t }       the two scandals a guest spread
     plan         { r, v, room, weapon, moment, why, hide, frame, trait, say }   the murder. frame: who is blamed, or -1. trait: which clue lies
     step         { r, i, at, end }   how far the case is. Without it: the evening. 1 the murder, 2 + 2q question q, 3 + 2q its flash, 10 accusing, 11 the truth
     ghost        { r, w, k }    what the victim said: for each question up to two words, and 0, 1 (yes) or 2 (no) knocks
     a:<id>       { r, a }       a guest's answers so far, each 0 to 5, or -1
     v:<id>       { r, on }      who they accuse
     n:<id>       { r, on, p }   a vote to move on. p: the place they'd like next
   All of it is on everyone's phone from the start, just never on the screen of somebody who mustn't see it. */
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, LEAST = 4, MOST = 10, KEEP = 6 * 3600e3, KEY = 'dead-before-dessert-1'; // a new number whenever old and new pages can't play together
const LONE = !window.ONLINE?.url; // a private copy can't link phones
const GRACE = 3600, SAY = 60, SCANDAL = 90;
const EVENING = [75, 120, 0], ASK = [45, 80, 0], ACCUSE = [60, 120, 0];
const QS = [['Where did it happen?', 'room', 'Room'], ['What was the weapon?', 'weapon', 'Weapon'], ['Where is the weapon now?', 'hide', 'Hidden'], ['Why did they do it?', 'why', 'Motive']];
const ESCAPE = 4, CAUGHT = 3;
const int = (n, a, z) => Number.isInteger(n) && n >= a && n <= z;
const clean = (t) => String(t ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const tidy = (t, n) => [...String(t ?? '').replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cs}\p{Co}\u061c\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu, '').trim()].slice(0, n).join('').trim();
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const names = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const when = (n) => Number.isSafeInteger(n) && n >= 0;

/* chance that comes out the same on every phone */
const made = (from) => {
  let h = 5381, id = '';
  for (let i = 0; i < 2; i++) { for (const x of from + i) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; id += h.toString(16).padStart(8, '0'); }
  return id;
};
const dice = (from) => { let a = parseInt(made(from).slice(0, 8), 16); return (n) => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; }; };
const mix = (list, roll) => { const a = [...list]; for (let i = a.length; i-- > 1;) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const upTo = (n) => [...Array(n).keys()];

function valid(key, v) {
  if (key === 'open') return v === true;
  if (key === 'loc') return int(v, -1, PLACES.length - 1);
  if (key === 'clock') return int(v, 0, 2);
  if (key === 'as') return int(v, 0, 3);
  if (key === 'seed') return ID.test(v);
  if (key === 'round' && v === null) return true; // back in the lobby
  if (!v || typeof v !== 'object') return false;
  if (/^p:[0-9a-f]{16}$/.test(key)) return typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && int(v.at, 0, 1e6) && int(v.c, 0, MOST - 1);
  if (!ID.test(v.r)) return false;
  const text = (t, n) => typeof t === 'string' && t === tidy(t, n);
  if (key === 'round') { const n = v.who?.length;
    return Array.isArray(v.who) && int(n, LEAST, MOST) && v.who.every((i) => ID.test(i)) && new Set(v.who).size === n && Array.isArray(v.c) && v.c.length === n && v.c.every((x) => int(x, 0, MOST - 1)) && int(v.k, 0, n - 1)
      && int(v.n, 1, 999) && int(v.loc, 0, PLACES.length - 1) && int(v.clock, 0, 2) && when(v.at) && when(v.end) && Array.isArray(v.played) && v.played.length <= PLACES.length && v.played.every((x) => int(x, 0, PLACES.length - 1))
      && !!v.scores && typeof v.scores === 'object' && Object.keys(v.scores).length <= 60 && Object.entries(v.scores).every(([i, x]) => ID.test(i) && int(x, 0, 9999)); }
  if (key === 'plan') return int(v.v, 0, MOST - 1) && ['room', 'weapon', 'moment', 'why', 'hide'].every((x) => int(v[x], 0, 5)) && int(v.frame, -1, MOST - 1) && int(v.trait, -1, 3) && (v.frame < 0) === (v.trait < 0) && text(v.say, SAY);
  if (key === 'step') return int(v.i, 1, 11) && when(v.at) && when(v.end);
  if (key === 'ghost') return Array.isArray(v.w) && v.w.length === 4 && v.w.every((x) => Array.isArray(x) && x.length <= 2 && x.every((y) => int(y, 0, WORDS.length - 1))) && Array.isArray(v.k) && v.k.length === 4 && v.k.every((x) => int(x, 0, 2));
  if (!/^[savn]:[0-9a-f]{16}$/.test(key)) return false;
  if (key[0] === 's') return Array.isArray(v.t) && v.t.length === 2 && v.t.every((t) => text(t, SCANDAL));
  if (key[0] === 'a') return Array.isArray(v.a) && v.a.length <= 4 && v.a.every((x) => int(x, -1, 5));
  if (key[0] === 'v') return ID.test(v.on);
  return typeof v.on === 'string' && /^[a-z]{1,6}\d{0,2}$/.test(v.on) && int(v.p, -1, PLACES.length - 1);
}

/* ---------- what the shared state means ---------- */
let room = null, me = null;
const solo = () => room?.code === 'SOLO';
const person = (id) => room.get('p:' + id);
function players() { // everyone in the room, in the order they joined, each with a character of their own
  const free = upTo(MOST);
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, z) => a.at - z.at || (a.id < z.id ? -1 : 1)).slice(0, MOST);
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => person(id)?.name ?? 'Someone';
const You = (id) => id === me ? 'You' : esc(nameOf(id));
const you = (id) => id === me ? 'you' : esc(nameOf(id));

/* Everyone's shoes, sleeve, pocket and hand. Whoever the killer is, a few others should be nearly the same, so that one false
   clue is enough to hide behind, and every clue should still say something: many tries, and the best one counts */
const apart = (a, z) => a.reduce((n, x, i) => n + (x !== z[i]), 0);
function clothes(n, roll) {
  let best = null, top = -1e9;
  for (let t = 0; t < 160; t++) {
    const all = [upTo(4).map(() => roll(3))];
    while (all.length < n) { const a = [...all[roll(all.length)]]; for (let i = 1 + roll(2); i--;) a[roll(4)] = roll(3); all.push(a); }
    let score = 0;
    for (const a of all) { const d = all.map((z) => apart(a, z)); if (d.filter((x) => !x).length > 1) score -= 50; const near = d.filter((x) => x === 1 || x === 2).length; score += Math.min(near, 3) * 2 + (d.some((x) => x === 1) ? 2 : 0); }
    for (let i = 0; i < 4; i++) { const count = [0, 0, 0]; for (const a of all) count[a[i]]++; score -= Math.max(0, Math.max(...count) - Math.ceil(n * .55)) * 5 + (count.filter(Boolean).length < 2 ? 30 : 0) + count.filter((x) => !x).length; }
    if (score > top) { top = score; best = all; }
  }
  return best;
}
let lastCase = null;
function theCase(round, plan) { // the case as everybody's phone knows it
  const key = JSON.stringify([round, plan]);
  if (lastCase?.key === key) return lastCase;
  const roll = dice(round.r + 'case'), n = round.who.length, t = mix(clothes(n, roll), roll), motives = mix(upTo(MOTIVES.length), roll).slice(0, 6);
  const c = { key, r: round.r, loc: round.loc, k: round.k, who: round.who, killer: round.who[round.k], motives, guests: round.who.map((id, i) => ({ id, c: round.c[i], t: t[i] })) };
  c.about = (i) => [1, 2].map((d) => (i + d) % n); // who this guest spreads a scandal about
  c.rumors = (i, d) => mix(upTo(SCANDALS.length), dice(round.r + 'rumor' + i)).slice(d * 3, d * 3 + 3); // three to choose from
  c.chance = () => { const go = dice(round.r + 'plan'), v = mix(upTo(n).filter((i) => i !== round.k), go), trait = go(4); return { v: v[0], room: go(6), weapon: go(6), moment: go(6), why: go(6), hide: go(6), frame: v[1], trait, say: '' }; };
  if (plan) {
    c.plan = plan; c.victim = round.who[plan.v];
    c.left = upTo(4).map((i) => i === plan.trait ? c.guests[plan.frame].t[i] : c.guests[round.k].t[i]); // the clues, one of them perhaps planted
    c.living = round.who.filter((id) => id !== c.victim);
    const wrong = ['room', 'weapon', 'hide'].map((x) => mix(upTo(6).filter((i) => i !== plan[x]), dice(round.r + x)).slice(0, 3)); // never more than three are ruled out
    c.finds = (id) => { const i = Math.max(0, c.living.indexOf(id)); return wrong.map((w, x) => w[(i * (x + 1) + x) % 3]); };
  }
  return lastCase = c;
}
const option = (c, q, i) => q === 0 ? PLACES[c.loc].rooms[i][0] : q === 1 ? WEAPONS[PLACES[c.loc].weapons[i]][0] : q === 2 ? HIDES[PLACES[c.loc].hides[i]][0] : MOTIVES[c.motives[i]][1];
const picture = (c, q, i) => q === 0 ? roomArt(c.loc, i) : q === 1 ? thing(WEAPON_ART, PLACES[c.loc].weapons[i]) : q === 2 ? thing(HIDE_ART, PLACES[c.loc].hides[i]) : thing(MOTIVE_ART, MOTIVES[c.motives[i]][0]);
const fits = (c, q, i) => (q === 0 ? PLACES[c.loc].rooms[i][3] : q === 1 ? WEAPONS[PLACES[c.loc].weapons[i]][2] : q === 2 ? HIDES[PLACES[c.loc].hides[i]][1] : MOTIVES[c.motives[i]][3]).split(' ').map((w) => WORDS.indexOf(w));
const truth = (c, q) => c.plan[QS[q][1]];

function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = (key) => { const v = room.get(key); return v?.r === round.r ? v : null; };
  const here = (id) => !!person(id) && !person(id).gone;
  const step = now('step'), plan = now('plan'), c = theCase(round, plan?.v < round.who.length && plan.v !== round.k && plan.frame < round.who.length && plan.frame !== round.k && plan.frame !== plan.v ? plan : step ? theCase(round).chance() : null), i = step?.i ?? 0;
  const base = { round, c, i, here, now, at: step?.at ?? round.at, end: step ? step.end : round.end, mine: round.who.indexOf(me), plan };
  const late = (end) => !!end && room.timed && room.now() > end + GRACE, living = (c.living ?? round.who).filter(here);
  if (i < 11 && (!here(c.killer) || living.length < 3)) return { ...base, stage: 'void', end: 0 };
  if (!i) { const waiting = round.who.filter((id) => here(id) && !(id === c.killer ? plan : now('s:' + id))); return { ...base, stage: 'evening', waiting, due: !waiting.length || late(round.end) }; }
  Object.assign(base, { ghost: now('ghost') ?? { w: [[], [], [], []], k: [0, 0, 0, 0] }, dead: c.victim === me, living });
  base.answers = Object.fromEntries(c.living.map((id) => [id, now('a:' + id)?.a ?? []]));
  base.right = (q) => c.living.filter((id) => base.answers[id][q] === truth(c, q));
  if (i === 1) return { ...base, stage: 'dark', end: 0, due: room.now() > step.at + DARK * 1000 };
  if (i < 10) {
    const q = i - 2 >> 1;
    if (i % 2) return { ...base, stage: 'flash', q, end: 0 };
    const waiting = living.filter((id) => base.answers[id][q] === undefined);
    return { ...base, stage: 'ask', q, waiting, due: !waiting.length || late(step.end) };
  }
  const votes = {};
  for (const id of round.who) { const on = now('v:' + id)?.on; if (on && on !== id && c.living.includes(on)) votes[id] = on; }
  if (i === 10) { const waiting = round.who.filter((id) => here(id) && !votes[id]); return { ...base, stage: 'accuse', votes, waiting, due: !waiting.length || late(step.end) }; }
  const count = {}; for (const on of Object.values(votes)) count[on] = (count[on] || 0) + 1;
  const accused = Object.entries(count).sort((a, z) => z[1] - a[1]), caught = accused[0]?.[0] === c.killer && (accused.length < 2 || accused[0][1] > accused[1][1]);
  // points
  const gain = Object.fromEntries(round.who.map((id) => [id, 0])), honest = c.living.filter((id) => id !== c.killer);
  for (let q = 0; q < 4; q++) { const ok = base.right(q).filter((id) => id !== c.killer); for (const id of ok) gain[id]++; if (ok.length * 2 >= honest.length) gain[c.victim]++; }
  for (const [id, on] of Object.entries(votes)) if (id !== c.killer && on === c.killer) gain[id] += CAUGHT;
  if (!caught) gain[c.killer] += ESCAPE;
  if (c.plan.frame >= 0) gain[c.killer] += count[c.who[c.plan.frame]] || 0;
  const scores = { ...round.scores }; for (const id of round.who) scores[id] = (round.scores[id] || 0) + gain[id];
  return { ...base, stage: 'truth', end: 0, votes, accused, caught, gain, scores };
}

/* ---------- starting a case ---------- */
const time = (ms) => ms ? Math.round(room.now()) + ms : 0;
const clock = () => room.get('clock') ?? 1;
function newCase(from, loc, before) { // several people may start at once: every phone makes the very same case
  const r = made(from), roll = dice(r + 'new'), all = players(), who = all.map((p) => p.id).sort(), played = before?.played ?? [];
  let fresh = upTo(PLACES.length).filter((i) => !played.includes(i)); if (!fresh.length) fresh = upTo(PLACES.length);
  if (!(loc >= 0)) loc = fresh[roll(fresh.length)];
  let k = roll(who.length); // the last killer is killer again half as often
  if (before && who[k] === before.who[before.k]) k = roll(who.length);
  const as = solo() ? room.get('as') || 0 : 0;
  if (as === 2) k = who.indexOf(me); else if (as && who[k] === me) k = (k + 1) % who.length;
  const scores = before ? Object.fromEntries(who.map((id) => [id, before.scores[id] || 0])) : {};
  return { round: { r, n: (before?.n ?? 0) + 1, loc, who, c: who.map((id) => all.find((p) => p.id === id).color), k, clock: clock(), scores, played: [...played.filter((x) => x !== loc), loc].slice(-12), at: time(1), end: time(EVENING[clock()] * 1000) } };
}
const startGame = () => players().length >= LEAST && room.put(newCase(room.get('seed'), room.get('loc') ?? -1));

/* ---------- handing in ---------- */
/* What this phone has handed in goes out when its turn comes, at most three seconds later. On the screen it counts at once */
let out = null, outTimer = 0;
function handIn(kind, s, fn, who = s.round.who) {
  flush(); out = { key: s.round.r + kind, fn };
  clearTimeout(outTimer); outTimer = setTimeout(flush, room.slot(who.length, Math.max(0, who.indexOf(me))));
}
function flush() { clearTimeout(outTimer); if (out?.fn && room) { const fn = out.fn; out.fn = null; fn(); } }
const handed = (s, kind) => out?.key === s.round.r + kind;
document.addEventListener('visibilitychange', () => document.hidden && flush(), true);
addEventListener('pagehide', flush);

/* What isn't handed in yet, and what only this phone knows, kept through a reload */
const BLANK_DRAFT = (r) => ({ r, at: 0, plan: { frame: -1, trait: -1, say: '' }, t: ['', ''], a: [], found: [], notes: [[], [], [], []], out: [], v: null, told: [] });
let draft = BLANK_DRAFT('');
const drafted = (s) => { if (draft.r !== s.round.r) draft = BLANK_DRAFT(s.round.r); return draft; };
const keepDraft = () => write(sessionStorage, KEY + '-draft', draft);
const edit = (fn) => { const s = stand(); if (s.round) { fn(drafted(s), s); keepDraft(); draw(); } };

function sendPlan(s) {
  const d = drafted(s).plan, lucky = s.c.chance(), plan = { ...lucky, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)), r: s.round.r, say: tidy(d.say, SAY) };
  if (!(plan.frame >= 0) || plan.frame === plan.v || plan.trait < 0) plan.frame = plan.trait = -1;
  handIn('plan', s, () => { const n = stand(); if (n.stage === 'evening' && n.round.r === s.round.r && !n.plan) room.put({ plan }); });
}
function sendScandals(s) { const t = drafted(s).t.map((x) => tidy(x, SCANDAL)), r = s.round.r; handIn('s', s, () => { const n = stand(); if (n.stage === 'evening' && n.round.r === r) room.put({ ['s:' + me]: { r, t } }); }); }
function sendAnswer(s, id = me, pick = drafted(s).a[s.q]) {
  const r = s.round.r, q = s.q, go = () => { const n = stand(); if (n.stage !== 'ask' || n.q !== q || n.round.r !== r || n.answers[id][q] !== undefined) return; const a = [...n.answers[id]]; while (a.length < q) a.push(-1); room.put({ ['a:' + id]: { r, a: [...a, pick ?? -1] } }); };
  id === me ? handIn('a' + q, s, go) : go();
}
function sendVote(s) { const r = s.round.r, on = drafted(s).v; handIn('v', s, () => { const n = stand(); if (n.stage === 'accuse' && n.round.r === r && !n.votes[me]) room.put({ ['v:' + me]: { r, on } }); }); }
function haunt(change) { // the victim's phone is the only one that writes this
  const s = stand(); if (s.stage !== 'ask' || !s.dead) return;
  const g2 = { r: s.round.r, w: s.ghost.w.map((x) => [...x]), k: [...s.ghost.k] }; change(g2, s.q, s); room.put({ ghost: g2 }); draw();
}

/* Moving on takes more than half of everybody whose phone is awake, so that nobody is rushed and a locked phone holds nobody up */
const topic = (s) => s.stage === 'evening' ? 'eve' : s.stage === 'ask' ? 'ask' + s.q : s.stage === 'flash' ? 'flash' + s.q : s.stage === 'accuse' ? 'accuse' : s.stage === 'void' ? 'void' : 'next';
function votes(s) {
  const on = topic(s), all = players().map((p) => p.id), up = all.filter((id) => room.awake(id)), cast = {};
  for (const id of up) { const v = room.get('n:' + id); if (v?.r === s.round.r && v.on === on) cast[id] = v.p; }
  const yes = Object.keys(cast), need = solo() ? 1 : Math.floor(up.length / 2) + 1, mine = yes.includes(me) || handed(s, 'n' + on);
  return { on, all, cast, need, mine, count: yes.length + (mine && !yes.includes(me) ? 1 : 0), enough: yes.length >= need };
}
const slow = (s) => !s.end && room.now() - s.at > 45000 && s.waiting?.length && s.waiting.length * 2 <= (s.stage === 'evening' ? s.round.who : s.living).length;
const filmOver = (s) => room.now() >= s.at + lengthOf(truthFilm(s.c, s.accused)) + 400;
const open = (s) => s.stage === 'flash' ? room.now() > s.at + 2500 : s.stage === 'void' || (s.stage === 'truth' ? filmOver(s) : ['evening', 'ask', 'accuse'].includes(s.stage) && slow(s));
function onward(s) {
  const r = s.round.r, to = (i, ms, more) => ({ step: { r, i, at: time(1), end: time(ms * 1000) }, ...more });
  if (s.stage === 'evening') return to(1, 0, !s.plan && { plan: { r, ...s.c.chance() } });
  if (s.stage === 'void' || s.stage === 'truth') {
    const cast = Object.values(votes(s).cast).filter((x) => x >= 0), n = (x) => cast.filter((y) => y === x).length;
    return newCase(r, cast.sort((a, z) => n(z) - n(a) || a - z)[0] ?? -1, { ...s.round, scores: s.scores ?? s.round.scores });
  }
  const i = s.i + 1;
  return to(i, i < 10 && i % 2 === 0 ? ASK[s.round.clock] : i === 10 ? ACCUSE[s.round.clock] : 0);
}
function vote(pick = -1) {
  const s = stand(), v = open(s) && votes(s), r = s.round?.r;
  if (!v || v.mine) return;
  handIn('n' + v.on, s, () => { const n = stand(); if (n.round?.r === r && topic(n) === v.on) room.put({ ['n:' + me]: { r, on: v.on, p: pick } }); }, v.all);
  draw();
}
const ballot = (s, label, cls = '') => { const v = votes(s); return `${button('vote', v.mine ? 'You’re ready' : label, v.mine ? 'disabled' : '', cls)}${tally(v)}`; };
const tally = (v) => solo() ? '' : `<p class="small" role="status">${Math.min(v.count, v.need)} of ${v.need} votes to move on</p>`;

/* Things nobody presses: the phones take turns, so that the first one that's awake does it and the others hear of it in time */
function steer(s) {
  const r = s.round.r, over = s.end && room.timed && room.now() >= s.end;
  if (over && s.mine >= 0 && s.waiting?.includes(me)) {
    if (s.stage === 'evening' && !handed(s, 'plan') && !handed(s, 's')) me === s.c.killer ? sendPlan(s) : sendScandals(s);
    if (s.stage === 'ask' && !handed(s, 'a' + s.q)) sendAnswer(s);
    if (s.stage === 'accuse' && drafted(s).v && !handed(s, 'v')) sendVote(s);
  }
  const ready = (x) => x.due || (open(x) && votes(x).enough && (!['void', 'truth'].includes(x.stage) || players().length >= LEAST)), on = topic(s), i = s.i;
  if (!ready(s) || room.timers?.lead) return;
  const line = players().map((p) => p.id).filter((id) => room.awake(id)), at = line.indexOf(me);
  room.later('lead', 250 + 600 * (at < 0 ? line.length : at), () => {
    const n = stand();
    if (n.round?.r === r && topic(n) === on && n.i === i && ready(n)) room.put(onward(n));
  }, false);
}

/* ---------- pretend players, for trying it alone ---------- */
const heard = (c, q, id, crowd) => { // what a pretend player says they saw in the flash. The killer lies now and then, but not in front of a crowd
  const roll = dice(c.r + 'says' + q + id);
  return id === c.killer && crowd < 4 && roll(3) ? (c.left[q] + 1 + roll(2)) % 3 : c.left[q];
};
const claims = (s, q) => s.right(q).filter((id) => id !== me).map((id) => [id, heard(s.c, q, id, s.right(q).length)]);
function pretend() {
  if (!solo() || document.hidden) return;
  const s = stand(), { c } = s;
  if (!['evening', 'ask', 'accuse'].includes(s.stage)) return;
  const key = s.round.r + s.i;
  if (pretend.key !== key) { pretend.key = key; pretend.due = {}; s.round.who.forEach((id, i) => { pretend.due[id] = Date.now() + (s.stage === 'evening' ? 3000 : 9000) + i * 1500 + random(4000); }); pretend.ghost = Date.now() + 2500; }
  if (s.stage === 'ask' && !s.dead && Date.now() > pretend.ghost && s.ghost.w[s.q].length < 2) {
    pretend.ghost = Date.now() + 4500;
    const had = s.ghost.w.flat(), good = fits(c, s.q, truth(c, s.q)).filter((w) => !had.includes(w)), g2 = { r: c.r, w: s.ghost.w.map((x) => [...x]), k: [...s.ghost.k] };
    g2.w[s.q].push(good[random(good.length)] ?? random(WORDS.length)); return room.put({ ghost: g2 });
  }
  const id = s.waiting.find((id) => id !== me && Date.now() > pretend.due[id]);
  if (!id) return;
  const roll = dice(c.r + s.i + id);
  if (s.stage === 'evening') {
    if (id !== c.killer) return room.put({ ['s:' + id]: { r: c.r, t: c.about(s.round.who.indexOf(id)).map((_, d) => c.rumors(s.round.who.indexOf(id), d)[0]).map((n) => SCANDALS[n]) } });
    const plan = { r: c.r, ...c.chance(), say: ['Dessert is cancelled.', 'You should have shared the cake.', 'Nothing personal. Well, a little.', 'I always hated this carpet.'][roll(4)] }, mine = s.round.who.indexOf(me);
    if (room.get('as') === 3) { if (plan.frame === mine) plan.frame = plan.v; plan.v = mine; } else if (room.get('as') === 1 && plan.v === mine) [plan.v, plan.frame] = [plan.frame, plan.v];
    return room.put({ plan });
  }
  if (s.stage === 'ask') { // they listen to the victim's words, rule out what was found and then guess
    const words = s.ghost.w[s.q], ruled = s.q < 3 ? c.living.filter((x) => x !== c.killer).map((x) => c.finds(x)[s.q]) : [];
    const score = (i) => words.filter((w) => fits(c, s.q, i).includes(w)).length * 3 - (ruled.includes(i) ? 3 : 0) + roll(40) / 10;
    return sendAnswer(s, id, upTo(6).map((i) => [score(i), i]).sort((a, z) => z[0] - a[0])[0][1]);
  }
  const belief = upTo(4).map((q) => { const n = [0, 0, 0]; for (const [, v] of claims(s, q)) n[v]++; if (drafted(s).told[q] >= 0) n[drafted(s).told[q]] += 1.500; return Math.max(...n) ? n.indexOf(Math.max(...n)) : -1; });
  const rate = (x) => { const t = c.guests[s.round.who.indexOf(x)].t; return belief.reduce((n, v, q) => n + (v === t[q] ? 1 : 0), 0) + roll(15) / 10; };
  const on = id === c.killer && c.plan.frame >= 0 && s.here(c.who[c.plan.frame]) ? c.who[c.plan.frame] : s.living.filter((x) => x !== id).map((x) => [rate(x), x]).sort((a, z) => z[0] - a[0])[0][1];
  room.put({ ['v:' + id]: { r: c.r, on } });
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
  const free = upTo(MOST).filter((x) => !taken.has(x));
  room.put({ ['p:' + me]: { name, at: Math.max(-1, ...all.map((p) => p.at)) + 1, c: old && !taken.has(old.c) ? old.c : free[random(free.length)] } });
  SFX.join();
}
let saved = '', opened = 0, removed = false, beaten = false;
function enter(code, { state = {}, id, ahead = null, make } = {}) {
  me = id || newId(); removed = beaten = false; saved = ''; opened = Date.now(); view.last = null; was = ''; out = null;
  draft = read(sessionStorage, KEY + '-draft') || draft;
  if (make) { state = { open: [true, 1, me], seed: [newId(), 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0, c: random(MOST) }, 2, me] }; ahead = 0; }
  if (make && code === 'SOLO') { const free = mix(upTo(MOST).filter((x) => x !== state['p:' + me][0].c), random); ['Eevee', 'Sydney', 'Goose', 'Waffles', 'Big Tony'].forEach((name, i) => { state['p:' + newId()] = [{ name, at: i + 1, c: free[i] }, 3 + i, me]; }); }
  if (!LONE) history.replaceState(null, '', code === 'SOLO' ? location.pathname : '#' + code);
  room = new Quiet({ game: KEY, code, id: me, state, ahead, valid, onchange: changed });
  room.live = () => ['flash', 'truth'].includes(stand().stage); // a phone that locks now must not hold up the vote
  stayOn(); draw();
}
function changed(from) {
  if (from !== room) return;
  if (room.status === 'moved') { const x = room; room = null; return home(`You opened ${x.code} in another tab, so this one stopped.`); }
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
  const x = room; room = null; out = null; setTimeout(() => x.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(KEY); } catch {}
  home();
}
async function stayOn() { try { if (room && !document.hidden) await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);
const buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };

/* ---------- screens ---------- */
function view(name, html, step = '') { // only what changed is drawn again. A new step starts from the top of the page
  const main = $('main'), plainly = html.replace(/\b[gc]\d+\b/g, ''); // every drawing gets a new number for its colors, which is no change
  if (view.now === name + step && (view.last === plainly || document.activeElement?.id === 'own')) return false; // and nobody is interrupted while typing
  const same = view.now === name + step, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  const film = same && reel?.box.isConnected && html.includes('id="film"') ? reel.box : null; // a film that's running stays where it is, and only what's around it changes
  view.last = plainly; view.now = name + step; release();
  if (film) {
    const fresh = document.createElement('template'); fresh.innerHTML = html;
    for (const x of [...main.childNodes]) if (x !== film) x.remove();
    let after = false; for (const x of [...fresh.content.childNodes]) { if (x.id === 'film') after = true; else after ? main.append(x) : film.before(x); }
  } else { stopFilm(); main.innerHTML = html; }
  main.className = name; document.body.dataset.stage = name;
  if (!same) { scrollTo(0, 0); void main.offsetWidth; main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
  return true;
}
const button = (act, label, more = '', cls = '') => `<button class="b ${cls}" data-do="${act}" ${more}>${label}</button>`;
const plain = (act, label, more = '') => button(act, label, more, 'plain');
const nameField = () => `<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>`;
const title = `<div class="hero">${HERO}</div><h1>Dead Before Dessert</h1><p class="pitch">One of you writes the murder. One of you dies and sees it all. Everyone else has to work out whodunit.</p>`;
function home(msg = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = $('over').hidden = $('line').hidden = true; view.last = null; was = '';
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), again = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `${title}<p id="msg" role="alert">${esc(msg)}</p>${again ? button('back', `Go back to ${esc(old.code)}`) : ''}${showMe('New here? See how it works')}${nameField()}
    ${LONE ? button('solo', 'Play with pretend guests') + '<p class="small">This private copy can’t link phones, so five pretend guests come to dinner.</p>'
    : button('open', 'Start a room', '', again ? 'plain' : '') + `<form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>
    <p class="small">4 to 10 players, each on their own phone, in one room or on a call.</p><button class="link" data-do="solo">Try it alone with pretend guests</button>`}`);
  const form = document.querySelector('.join');
  if (form) form.onsubmit = (x) => { x.preventDefault(); const code = $('typed').value.trim().toUpperCase(); if (!CODE.test(code)) return say('A code is four letters, like KRTB. It never has vowels.'); if (named()) enter(code); };
}
function invited(code) { view('home', `${title}<p id="msg" role="alert"></p>${nameField()}${button('enter', `Join ${code}`, `data-v="${code}"`)}${showMe('New here? See how it works')}${plain('home', 'Start my own room')}`); }
const say = (text) => { const m = $('msg'); if (m) m.textContent = text; };
function named() {
  const name = clean($('name').value);
  if (!name) { say('Type your name first, so the others know who you are.'); $('name').focus(); return false; }
  write(localStorage, 'party-name', name); return true;
}
const wait = (head, text, more) => view('wait', `<div class="hero">${HERO}</div><h2>${head}</h2><p>${text}</p>${more}`);

let was = '', timer = 0;
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').innerHTML = solo() ? 'Menu' : `Room <b>${room.code}</b>`;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('open')) return wait(`Looking for ${room.code}`, Date.now() - opened > 8000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.', plain('leave', 'Cancel'));
  if (removed) return wait(`You’re out of ${room.code}`, 'The others took you out while your phone was away.', button('sit', 'Join again') + plain('leave', 'Leave'));
  if (!seated()) return players().length < MOST ? wait(`Joining ${room.code}`, 'One moment.', plain('leave', 'Cancel')) : wait(`${room.code} is full`, 'Ten is the most. If someone leaves, you’ll join by yourself.', plain('leave', 'Cancel'));
  const s = stand(), now = s.round ? s.round.r + s.stage + s.i : 'lobby', t = room.now();
  clearTimeout(timer);
  const next = [s.end, s.end && s.end + GRACE + 5, s.stage === 'dark' && s.at + DARK * 1000 + 5, s.stage === 'dark' && s.at + LIGHTS, s.stage === 'flash' && s.at + 2510, s.stage === 'truth' && s.at + lengthOf(truthFilm(s.c, s.accused)) + 410].filter((x) => x && x > t);
  if (next.length) timer = setTimeout(draw, Math.min(...next) - t + 5);
  if (now !== was) {
    const news = was !== ''; was = now;
    if (!$('over').hidden && !['help', 'room', 'tour'].includes($('over').dataset.kind)) close();
    if (news && ['evening', 'ask', 'accuse'].includes(s.stage)) { s.stage === 'evening' ? SFX.deal() : s.stage === 'ask' ? SOUND.whisper() : SFX.vote(); buzz(60); }
  }
  if (s.round && s.mine < 0 && !['truth', 'void'].includes(s.stage)) view('wait', `<div class="hero">${outside(s.c.loc)}</div><h2>A murder is on</h2><p>${names(s.round.who.filter(s.here).map((id) => esc(nameOf(id))))} are at ${PLACES[s.c.loc].name}. You’re in from the next case.</p>`, s.round.r);
  else ({ lobby, evening, dark, ask, flash, accuse, truth: ending, void: called })[s.stage](s);
  const box = $('clock');
  if (box) { const left = Math.max(0, Math.ceil((s.end - t) / 1000)), text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (box.textContent !== text) { box.textContent = text; box.classList.toggle('low', left < 11); if (left > 0 && left < 6) tone(700, 0, .06, .08, 'square'); } }
  heardGhost(s);
  if (s.round) steer(s);
}
let ghostly = '';
function heardGhost(s) { // knocks and words can be heard on every phone
  if (s.stage !== 'ask') { ghostly = ''; return; }
  const key = [s.round.r, s.q, s.ghost.w[s.q].length, s.ghost.k[s.q]], old = ghostly; ghostly = key.join();
  if (!old || old === ghostly || !old.startsWith(key.slice(0, 2).join())) return;
  const [, , w, k] = old.split(',').map(Number);
  if (key[3] !== k) { SOUND.knock(key[3]); buzz(key[3] === 1 ? 120 : [120, 180, 120]); } else if (key[2] !== w) SOUND.whisper();
}

const PATH = ['Plan', 'Murder', 'Questions', 'Accuse'];
const path = (s) => { const at = s.i ? s.i === 1 ? 1 : s.i < 10 ? 2 : 3 : 0; return `<ol class="path" aria-label="Part ${at + 1} of 4, ${PATH[at]}">${PATH.map((x, i) => `<li class="${i === at ? 'on' : i < at ? 'past' : ''}">${x}</li>`).join('')}</ol>`; };
const bar = (s, text) => `${path(s)}<div class="bar"><span>${text}</span>${s.end ? '<b id="clock" role="timer"></b>' : ''}</div>`;
const seats = () => players().map((p) => `<li>${guest(p.color, p.color % 3)}<div><b>${esc(p.name)}</b><small>${CAST[p.color]}</small></div>${p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`}</li>`).join('');
const choice = (act, now, all, name) => `<div class="pick" role="group" aria-label="${name}" style="--n:${all.length}">${all.map(([v, text]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${now === v}">${text}</button>`).join('')}</div>`;
const placeCard = (i, act = 'places', more = '', cls = '') => i < 0
  ? `<button class="place any ${cls}" data-do="${act}" data-v="-1" ${more}><span class="q" aria-hidden="true">?</span><b>Surprise us</b><small>Any of the ${PLACES.length} places</small></button>`
  : `<button class="place ${cls}" data-do="${act}" data-v="${i}" ${more}>${outside(i)}<b>${PLACES[i].name}</b><small>${PLACES[i].text}</small></button>`;
function lobby() {
  const n = players().length, left = LEAST - n, loc = room.get('loc') ?? -1;
  view('lobby', `${solo() ? '<h2>Dinner with pretend guests</h2>' : `<p class="lead">Your code</p><p class="big">${room.code}</p>${plain('share', 'Send invite link')}`}
    <ul class="seats">${seats()}${left > 0 ? `<li class="free"><b>Waiting for ${left} more</b></li>` : ''}</ul>
    ${showMe()}<h2>Where is dinner?</h2>${placeCard(loc)}<button class="link" data-do="places">See all ${PLACES.length} places</button>
    ${solo() ? `<h2>You play</h2>${choice('as', room.get('as') ?? 0, [[1, 'Guest'], [2, 'Killer'], [3, 'Victim'], [0, 'Any']], 'You play')}` : ''}
    <h2>Time to think</h2>${choice('clock', clock(), [[0, 'Quick'], [1, 'Normal'], [2, 'No clock']], 'Time to think')}
    ${button('start', left > 0 ? `Waiting for ${left} more` : 'Ring the dinner bell', left > 0 ? 'disabled' : '')}${solo() ? '' : '<p class="small">Anyone can start. 4 to 10 can play, and more is merrier.</p>'}`);
}

/* the secret card: face down until it's held. It looks the same on every phone, so holding it gives nobody away */
const secret = (top, big, note) => `<button class="card-secret" data-hold aria-label="Hold to read your secret"><span class="down"><b>Hold for your secret</b><small>Keep your screen to yourself</small></span><span class="up" aria-hidden="true"><small>${top}</small><b>${big}</b><small>${note}</small></span></button>`;
const traitRow = (t, cls = '') => `<ul class="traits ${cls}">${t.map((v, i) => `<li>${traitArt(i, v)}<small>${TRAITS[i][1][v][1]}</small></li>`).join('')}</ul>`;
const grid = (act, items, now, cls = '') => `<ul class="options ${cls}">${items.map(([v, art, text, more = '', note = '']) => `<li><button data-do="${act}" data-v="${v}" aria-pressed="${now === v}" ${more}>${art}<b>${text}</b>${note ? `<small>${note}</small>` : ''}</button></li>`).join('')}</ul>`;
const todo = (text, why = '') => `<div class="todo"><b>${text}</b>${why ? `<span>${why}</span>` : ''}</div>`; // on every screen: what to do now, and what for
const tip = (text) => solo() ? `<p class="tip">${text}</p>` : '';
function queue(s, busy, who = s.round.who) { // who the others are waiting for
  const w = s.waiting.filter((id) => id !== me);
  return `<ul class="crowd">${who.filter(s.here).map((id) => `<li class="${s.waiting.includes(id) && id !== me ? 'busy' : ''}">${guest(s.round.c[s.round.who.indexOf(id)], s.c.guests[s.round.who.indexOf(id)].t[1])}<b>${You(id)}</b></li>`).join('')}</ul>
    <p class="lead" role="status">${w.length ? (w.length > 3 ? `${w.length} are still ${busy}` : `${names(w.map((id) => esc(nameOf(id))))} ${w.length === 1 ? 'is' : 'are'} still ${busy}`) : 'That’s everyone'}</p>${slow(s) && w.length ? ballot(s, 'Go on without them', 'plain') : ''}`;
}

/* ---------- the evening: the killer writes the murder while the others spread scandals. Both look much the same from the side ---------- */
const PLAN = ['v', 'room', 'weapon', 'moment', 'why', 'hide', 'frame', 'say'];
const dots = (at, n) => `<div class="dots-row" aria-hidden="true">${upTo(n).map((i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div>`;
function evening(s) {
  const { c } = s, d = drafted(s), i = s.mine, mine = c.guests[i], killer = me === c.killer, place = PLACES[c.loc], done = !s.waiting.includes(me) || handed(s, killer ? 'plan' : 's');
  const head = bar(s, done ? place.name : 'The evening');
  if (done) return view('evening', `${head}<div class="frame-art">${outside(c.loc)}</div><h2>Something is about to happen</h2>${todo('Wait for the others.', 'The killer is planning. One of these rooms and one of these weapons will be used, so have a look.')}${gallery(c)}${queue(s, 'busy')}`, s.round.r + 'done');
  const key = s.round.r + d.at;
  if (d.at === 0) return view('evening', `${head}<div class="frame-art">${outside(c.loc)}</div><div><h2>${place.name}</h2><p>${place.text}.</p></div>
    <div class="you">${guest(mine.c, mine.t[1])}<div><small>Tonight you are</small><h2>${CAST[mine.c]}</h2><p>${ROLE[mine.c]}.</p></div></div>${todo('Hold the black card to see if you’re the killer.', 'Don’t let anyone see it. Then tap Go on.')}
    ${killer ? secret('Nobody may know', 'You are the killer', 'Plan a murder, then act innocent') : secret('You did nothing wrong', 'You are innocent', 'One of the others is a killer')}
    ${button('go', 'Go on', 'data-v="1"')}<h3>What you wear tonight</h3>${traitRow(mine.t)}<p class="small">Everybody can look this up. The killer gets caught by things like these.</p>`, key);
  const nav = (next) => `<div class="two">${plain('go', 'Back', 'data-v="-1"')}${next}</div>`, steps = killer ? PLAN.length : 2;
  if (!killer) {
    const k = d.at - 1, whoId = s.round.who[c.about(i)[k]], opts = c.rumors(i, k).map((n) => SCANDALS[n]), now = d.t[k], own = now && !opts.includes(now);
    if (view('evening', `${head}${dots(k, 2)}<h2>Spread a scandal about ${esc(nameOf(whoId))}</h2>${todo('Pick a rumor or write one.', 'It’s only for fun. It keeps everybody tapping, so nobody can tell who is planning the murder.')}
      <ul class="lines">${opts.map((t, n) => `<li><button data-do="rumor" data-v="${n}" aria-pressed="${now === t}">${esc(t.replaceAll('{}', nameOf(whoId)))}</button></li>`).join('')}</ul>
      <label class="field"><span>Or write your own</span><input id="own" maxlength="${SCANDAL}" autocomplete="off" enterkeyhint="done" placeholder="${esc(nameOf(whoId))} once…" value="${own ? esc(now) : ''}"></label>
      ${nav(k ? button('gossip', 'Done') : button('go', 'Next', 'data-v="1"'))}`, key)) $('own').oninput = () => { drafted(s).t[k] = $('own').value; keepDraft(); document.querySelectorAll('[data-do=rumor]').forEach((x) => x.setAttribute('aria-pressed', 'false')); };
    return;
  }
  const k = d.at - 1, part = PLAN[k], p = d.plan, others = upTo(s.round.who.length).filter((x) => x !== i && s.here(s.round.who[x])), face = (x) => guest(c.guests[x].c, c.guests[x].t[1]), nm = (x) => esc(nameOf(s.round.who[x]));
  const guessed = 'The others will have to work this out later.';
  const body = {
    v: () => `<h2>Who won’t make it to dessert?</h2>${todo('You’re the killer. Pick your victim.', 'They’ll see the murder, but only your shadow. After that they help the others find you.')}${grid('set', others.map((x) => [x, face(x), nm(x)]), p.v, 'people')}`,
    room: () => `<h2>Where do you do it?</h2>${todo('Pick a room.', guessed)}${grid('set', upTo(6).map((x) => [x, picture(c, 0, x), option(c, 0, x)]), p.room, 'wide')}`,
    weapon: () => `<h2>With what?</h2>${todo('Pick a weapon.', guessed)}${grid('set', upTo(6).map((x) => [x, picture(c, 1, x), option(c, 1, x)]), p.weapon)}`,
    moment: () => `<h2>At what moment?</h2>${todo('Pick how it starts.', 'Only for show. It changes what the victim sees.')}<ul class="lines">${MOMENTS.map((m, x) => `<li><button data-do="set" data-v="${x}" aria-pressed="${p.moment === x}"><b>${m[1]}</b></button></li>`).join('')}</ul>`,
    why: () => `<h2>Why?</h2>${todo('Pick your reason.', guessed)}${grid('set', upTo(6).map((x) => [x, picture(c, 3, x), option(c, 3, x)]), p.why)}`,
    hide: () => `<h2>Where does the weapon go?</h2>${todo('Pick a hiding place.', guessed)}${grid('set', upTo(6).map((x) => [x, picture(c, 2, x), option(c, 2, x)]), p.hide)}`,
    frame: () => p.frame >= 0 && p.frame !== p.v && p.picked ? `<h2>Plant which clue on ${nm(p.frame)}?</h2>${todo('Pick one thing of theirs to leave behind.', 'The others will see it in place of yours.')}${grid('lie', upTo(4).map((x) => { const same = c.guests[p.frame].t[x] === mine.t[x]; return [x, traitArt(x, c.guests[p.frame].t[x]), TRAITS[x][1][c.guests[p.frame].t[x]][1], same ? 'disabled' : '', same ? 'Same as yours' : `Yours: ${low(TRAITS[x][1][mine.t[x]][1])}`]; }), p.trait, 'half')}<button class="link" data-do="set" data-v="-1">Frame somebody else</button>`
      : `<h2>Who takes the blame?</h2>${todo('Pick someone to frame.', 'The others can find out your shoes, sleeve, pocket and hand. One of the four can be somebody else’s, so that they look guilty.')}${grid('blame', others.filter((x) => x !== p.v).map((x) => [x, face(x), nm(x)]), p.frame, 'people')}${plain('honest', 'Nobody. Leave my real clues')}`,
    say: () => `<h2>Any last words for ${p.v >= 0 ? nm(p.v) : 'them'}?</h2>${todo('Check your plan, then tap Do it.', 'From then on, act as if you know nothing.')}<label class="field"><span>What you whisper. You can leave it empty</span><input id="own" maxlength="${SAY}" autocomplete="off" enterkeyhint="done" placeholder="Dessert is cancelled." value="${esc(p.say || '')}"></label>
      <div class="letter"><p>${CAST[mine.c]} waits. ${MOMENTS[p.moment ?? 0][1]}, <b>${at(option(c, 0, p.room ?? 0))}</b>, <b>${p.v >= 0 ? nm(p.v) : 'somebody'}</b> meets ${an(option(c, 1, p.weapon ?? 0)).replace(low(option(c, 1, p.weapon ?? 0)), `<b>${low(option(c, 1, p.weapon ?? 0))}</b>`)}. It ends up <b>${low(option(c, 2, p.hide ?? 0))}</b>. ${p.trait >= 0 ? `And <b>${nm(p.frame)}</b> looks guilty.` : 'Nobody is framed.'}</p></div>`
  }[part]();
  const ok = part === 'say' || (part === 'frame' ? p.frame === -1 ? p.picked === false : p.trait >= 0 && p.frame !== p.v : p[part] >= 0);
  if (view('evening', `${head}${dots(k, steps)}${body}${nav(part === 'say' ? button('murder', 'Do it') : button('go', ok ? 'Next' : 'Pick one', ok ? 'data-v="1"' : 'disabled'))}${part === 'v' ? '<p class="small">If time runs out, whatever you didn’t pick is left to fate.</p>' : ''}`, key) && part === 'say') $('own').oninput = () => { drafted(s).plan.say = $('own').value; keepDraft(); };
}
const gallery = (c) => `<h3>Rooms</h3>${grid('none', upTo(6).map((x) => [x, picture(c, 0, x), option(c, 0, x), 'disabled']), -1, 'wide look')}<h3>Things that could kill</h3>${grid('none', upTo(6).map((x) => [x, picture(c, 1, x), option(c, 1, x), 'disabled']), -1, 'look')}`;

/* ---------- the murder: the victim watches, everybody else is in the dark with a flashlight ---------- */
const LIGHTS = 33000; // when the lights come back
const SPOT = [[24, 30], [70, 24], [30, 70], [74, 66], [50, 46], [16, 52]];
function dark(s) {
  const { c } = s, d = drafted(s), key = s.round.r, now = room.now();
  if (s.dead) { view('dark', `<div class="film" id="film"></div>${todo('You’re the victim. Watch, and don’t say a word.', 'Remember the room, the weapon, the reason and the hiding place. You’ll give hints about them.')}`, key); return play($('film'), key, murderFilm(c), s.at, () => room.now()); }
  if (now >= s.at + LIGHTS) {
    const v = c.guests[c.plan.v];
    if (view('dark', `<div class="body">${guest(v.c, v.t[1])}<h2>${esc(nameOf(c.victim))} is dead</h2><p>${CAST[v.c]} was found ${clockTime[MOMENTS[c.plan.moment][0]] ? `dead at ${low(clockTime[MOMENTS[c.plan.moment][0]])}` : ''}. Somebody moved the body, so nobody knows where it happened.</p></div>${todo('Remember what you can rule out:', `Next come four questions about the murder. ${esc(nameOf(c.victim))} saw it all and will give you hints.`)}${findList(s)}`, key + 'body')) SOUND.sting();
    return;
  }
  const [r0, w0, h0] = c.finds(me), roll = dice(c.r + 'torch' + me), spot = mix(SPOT, roll);
  if (view('dark', `<h2>The lights are out</h2>${todo(`${matchMedia('(pointer:fine)').matches ? 'Move the mouse' : 'Drag your finger'} to shine your flashlight. Find 2 things.`, 'Somebody is being killed right now. Each thing you find is one the killer did <b>not</b> use, so you can rule it out.')}<div class="torch" id="torch" role="img" aria-label="A dark room. Drag to move your flashlight">${roomArt(c.loc, r0)}${[[1, w0], [2, h0]].map(([q, x], n) => `<div class="find" data-n="${n}" style="left:${spot[n][0]}%;top:${spot[n][1]}%">${picture(c, q, x)}</div>`).join('')}<div class="night"></div></div><p class="lead" id="found" role="status"></p>`, key + 'torch')) {
    torch(s, [[1, w0], [2, h0]]); if (now - s.at < 2500) SOUND.thunder();
    for (const [at, fn] of [[9, 'creak'], [14, 'heart'], [20, 'heart'], [28.500, 'strike']]) if (s.at + at * 1000 > now) setTimeout(() => room && stand().stage === 'dark' && SOUND[fn](), s.at + at * 1000 - now);
  }
}
const found = (c, q, x) => q === 1 ? `The ${low(option(c, 1, x)).replace(/^a /, '')} is here, clean as a whistle.` : q === 2 ? `You checked: nothing hidden ${low(option(c, 2, x))}.` : `You were ${at(option(c, 0, x))}. It didn’t happen there.`;
function torch(s, items) {
  const box = $('torch'), night = box.querySelector('.night'), d = drafted(s), over = [0, 0];
  let at = [50, 92], last = 0, busy = false;
  const tell = () => { const n = d.found.length; $('found').innerHTML = `${n} of 2 found${n === 2 ? '. Wait for the lights' : ''}` + d.found.map((k) => `<br><small>${found(s.c, items[k][0], items[k][1])}</small>`).join(''); box.querySelectorAll('.find').forEach((x, k) => x.classList.toggle('got', d.found.includes(k))); $('found').dataset.n = n; };
  const go = (x) => {
    const r1 = box.getBoundingClientRect(); const edge = (v) => Math.min(100, Math.max(0, v));
    at = [edge((x.clientX - r1.left) / r1.width * 100), edge((x.clientY - (x.pointerType === 'touch' ? 46 : 0) - r1.top) / r1.height * 100)]; // above the finger, which would hide it
    if (!busy) { busy = true; requestAnimationFrame(look2); }
  };
  const look2 = (t) => {
    busy = false; if (!box.isConnected) return;
    night.style.setProperty('--x', at[0] + '%'); night.style.setProperty('--y', at[1] + '%');
    box.querySelectorAll('.find').forEach((el, k) => { const dx = (parseFloat(el.style.left) - at[0]) * box.clientWidth / 100, dy = (parseFloat(el.style.top) - at[1]) * box.clientHeight / 100; over[k] = Math.hypot(dx, dy) < 58 ? over[k] || t : 0; if (over[k] && !d.found.includes(k)) { d.found.push(k); keepDraft(); SFX.join(); buzz(40); tell(); } });
  };
  box.addEventListener('pointerdown', (x) => { try { box.setPointerCapture(x.pointerId); } catch {} go(x); }); box.addEventListener('pointermove', go);
  box.tabIndex = 0; box.onkeydown = (x) => { const m = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[x.key]; if (m) { x.preventDefault(); at = [Math.min(100, Math.max(0, at[0] + m[0])), Math.min(100, Math.max(0, at[1] + m[1]))]; requestAnimationFrame(look2); } };
  night.style.setProperty('--x', '50%'); night.style.setProperty('--y', '92%'); tell();
}
const myFinds = (s) => { const f0 = s.c.finds(me), d = drafted(s); return [[0, f0[0]], ...d.found.map((k) => [k + 1, f0[k + 1]])]; };
const findList = (s) => `<ul class="finds">${myFinds(s).map(([q, x]) => `<li>${q === 0 ? `<span class="mini-room">${picture(s.c, 0, x)}</span>` : picture(s.c, q, x)}<span>${found(s.c, q, x)}</span></li>`).join('')}</ul>`;

/* ---------- the questions ---------- */
const beyond = (s, q) => { const w = s.ghost.w[q], k = s.ghost.k[q]; return `<div class="beyond"><small>${esc(nameOf(s.c.victim))}, from beyond</small><div class="words">${[0, 1].map((i) => w[i] === undefined ? '<span class="none">…</span>' : `<span>${WORDS[w[i]]}</span>`).join('')}</div><p>${k ? k === 1 ? 'One knock. Yes.' : 'Two knocks. No.' : 'No knock yet'}</p></div>`; };
const killerNote = (s, q) => { const { c } = s; if (me !== c.killer) return secret('You did nothing wrong', 'You are innocent', 'Find the killer');
  if (q === undefined) { const fr = c.plan.frame; return secret('You are the killer', fr >= 0 ? `Blame ${esc(nameOf(c.who[fr]))}` : 'Blame anyone', `You left: ${c.left.map((v, i) => low(TRAITS[i][1][v][1])).join(', ')}`); }
  const v = c.left[q], who = c.living.filter((id) => id !== me && c.guests[c.who.indexOf(id)].t[q] === v).map((id) => esc(nameOf(id)));
  return secret(`The flash shows: ${low(TRAITS[q][1][v][1])}`, who.length ? `Like ${names(who)}` : 'Only you', c.plan.trait === q ? 'This is the one you planted' : 'This one is really yours'); };
function ask(s) {
  const { c, q } = s, head = bar(s, `Question ${q + 1} of 4`), d = drafted(s);
  if (s.dead) {
    const mine = s.ghost.w[q], k = s.ghost.k[q];
    return view('ask', `${head}<div class="answer-is">${q === 0 ? `<span class="mini-room">${picture(c, 0, truth(c, 0))}</span>` : picture(c, q, truth(c, q))}<div><small>${QS[q][0]}</small><h2>${option(c, q, truth(c, q))}</h2></div></div>
      ${todo('Tap two words that hint at this answer.', 'You’re dead, so you can’t speak. You want the others to get it right.')}
      <ul class="tray">${tray(c, q).map((w) => `<li><button data-do="word" data-v="${w}" aria-pressed="${mine.includes(w)}" ${mine.length > 1 && !mine.includes(w) ? 'disabled' : ''}>${WORDS[w]}</button></li>`).join('')}</ul>
      <p>They may ask you one yes or no question out loud. ${k ? `You knocked ${k === 1 ? 'once: yes' : 'twice: no'}.` : ''}</p>
      <div class="two">${button('knock', 'Knock once: yes', `data-v="1" ${k ? 'disabled' : ''}`)}${button('knock', 'Knock twice: no', `data-v="2" ${k ? 'disabled' : ''}`)}</div>${queue(s, 'thinking', c.living)}`, s.round.r + s.i);
  }
  const sent = s.answers[me][q] !== undefined ? s.answers[me][q] : handed(s, 'a' + q) ? d.a[q] ?? -1 : null, finds = myFinds(s), clean1 = finds.filter((x) => x[0] === q).map((x) => x[1]);
  if (sent !== null) return view('ask', `${head}<h2>${QS[q][0]}</h2>${beyond(s, q)}<p class="lead">${sent >= 0 ? `You said: ${low(option(c, q, sent))}` : 'You didn’t answer'}</p>${queue(s, 'thinking', c.living)}${plain('file', 'Case file')}`, s.round.r + s.i + 'sent');
  view('ask', `${head}<h2>${QS[q][0]}</h2>${todo('Talk it over, pick one and lock it in.', `If you’re right, you see a clue about the killer. ${esc(nameOf(c.victim))} knows the answer and hints with two words. ${s.ghost.k[q] ? '' : 'You can also ask one yes or no question out loud.'}`)}${beyond(s, q)}${solo() ? q === 0 ? tip('With real friends you’d all talk now, and ask the victim one yes or no question out loud.') : '' : ''}
    ${grid('pick', upTo(6).map((x) => [x, picture(c, q, x), option(c, q, x), '', clean1.includes(x) ? q === 0 ? 'You were there' : 'You checked' : '']), d.a[q], (q === 0 ? 'wide' : '') + ' ' + clean1.map((x) => 'no' + x).join(' '))}
    ${solo() && q < 3 ? bubbles(c.living.filter((id) => id !== me).map((id) => { const x = c.finds(id)[q]; return [id, q === 0 ? `I was ${at(option(c, 0, x))}. Not there.` : q === 1 ? `I saw the ${low(option(c, 1, x)).replace(/^a /, '')}. Not that.` : `I looked ${low(option(c, 2, x))}. Nothing.`]; }), c) : ''}
    ${button('lock', d.a[q] >= 0 ? `Say it was: ${low(option(c, q, d.a[q]))}` : 'Talk it over, then pick one', d.a[q] >= 0 ? '' : 'disabled')}${plain('file', 'Case file')}${killerNote(s, q)}`, s.round.r + s.i);
}
const tray = (c, q) => { // 12 words: some that fit, some that fit something else, and some that fit nothing
  const roll = dice(c.r + 'tray' + q), take = new Set(mix(fits(c, q, truth(c, q)), roll).slice(0, 3));
  for (const i of mix(upTo(6).filter((x) => x !== truth(c, q)), roll).slice(0, 4)) take.add(fits(c, q, i)[roll(4)]);
  while (take.size < 12) take.add(roll(WORDS.length));
  return mix([...take], roll);
};
const bubbles = (list, c) => `<ul class="bubbles">${list.map(([id, text]) => `<li>${guest(c.guests[c.who.indexOf(id)].c, c.guests[c.who.indexOf(id)].t[1])}<p><b>${esc(nameOf(id))}</b>${text}</p></li>`).join('')}</ul>`;

/* ---------- a flash of the murder ---------- */
function flash(s) {
  const { c, q } = s, ok = s.right(q), saw = ok.includes(me), ans = truth(c, q), d = drafted(s), key = s.round.r + s.i, list = ok.map((id) => You(id)), last = q === 3;
  const top = bar(s, `${QS[q][2]}: ${low(option(c, q, ans))}`);
  const others = ok.filter((id) => id !== me).map((id) => esc(nameOf(id)));
  const middle = saw ? '<div class="film" id="film"></div>' : `<div class="missed"><div class="static"></div><h2>${s.dead ? 'Only the living see this' : 'You see nothing'}</h2></div>`;
  const text = saw ? `<p class="lead">${others.length ? `${names(['You', ...others])} saw this.` : 'Only you saw this.'} </p>${todo('Tell the others what you saw.', `The killer has this, unless it’s the one clue that was planted. ${others.length ? 'If somebody saw something else, one of you is lying.' : 'Nobody else saw it, so they have to trust you.'}`)}` : `<p class="lead">${ok.length ? `${names(list)} had it right and saw a clue about the killer.` : 'Nobody had it right, so this clue is lost.'}</p>${ok.length ? todo(s.dead ? 'Listen to what they say they saw.' : 'Ask them what they saw.', 'The killer may be one of them, and lie about it.') : todo('Move on to the next question.')}`;
  const spoken = solo() && ok.some((id) => id !== me) ? bubbles(claims(s, q).map(([id, v]) => [id, `I saw ${q && !(q === 3 && v === 2) ? 'a ' : ''}${clue(q, v).replace(/ (was|were)$/, '')}.`]), c) : '';
  const tell = solo() && saw ? `<h3>What do you tell them?</h3>${choice('told', d.told[q] ?? -1, TRAITS[q][1].map((t, v) => [v, t[1]]), 'What you tell them')}` : '';
  view('flash', `${top}${middle}${text}${spoken}${tell}${open(s) ? ballot(s, last ? 'Gather everyone' : 'Next question') : ''}${s.dead ? '' : plain('file', 'Case file') + killerNote(s, q)}`, key);
  if (saw) play($('film'), key, flashFilm(c, q, c.left[q]), s.at, () => room.now());
}

/* ---------- the case file, and accusing ---------- */
const noted = (s) => { const d = drafted(s), n = d.notes.map((x) => [...x]); if (!s.dead) upTo(4).forEach((q) => { if (s.i >= 3 + 2 * q && s.right(q).includes(me) && !d.seen?.includes(q)) { (d.seen ||= []).push(q); d.notes[q] = [s.c.left[q]]; n[q] = d.notes[q]; keepDraft(); } }); return n; };
const notes = (s) => { const n = noted(s); return `<div class="notes">${TRAITS.map(([name, all], q) => `<div><small>${name}</small>${all.map((t, v) => `<button data-do="note" data-v="${q}${v}" aria-pressed="${n[q].includes(v)}" aria-label="${t[1]}">${traitArt(q, v)}</button>`).join('')}</div>`).join('')}</div>`; };
function suspects(s, act) {
  const { c } = s, n = noted(s), d = drafted(s), set = n.filter((x) => x.length).length;
  return `<ul class="suspects">${c.living.filter(s.here).map((id) => { const t = c.guests[c.who.indexOf(id)], hit = t.t.map((v, q) => n[q].includes(v)), tag = act ? 'button' : 'div';
    return `<li><${tag} ${act ? `data-do="${act}" data-v="${id}" aria-pressed="${d.v === id}" ${id === me ? 'disabled' : ''}` : ''} class="sus">${guest(t.c, t.t[1])}<span><b>${You(id)}</b><small>${CAST[t.c]}</small></span>${set ? `<em>${hit.filter(Boolean).length} of ${set}</em>` : ''}<span class="has">${t.t.map((v, q) => `<i class="${hit[q] ? 'hit' : ''}">${traitArt(q, v)}</i>`).join('')}</span></${tag}></li>`; }).join('')}</ul>`;
}
const scandalsOn = (s, i) => { // what was written about this guest, by the two sitting before. The killer wrote none, so the house makes one up
  const n = s.round.who.length; return [1, 2].map((d) => { const w = (i - d + n) % n, by = s.round.who[w], t = s.now('s:' + by)?.t[d - 1]; return [by, t || SCANDALS[s.c.rumors(w, d - 1)[1]]]; }).map(([, t]) => esc(t.replaceAll('{}', nameOf(s.round.who[i])))); };
function caseFile(s) {
  const { c } = s, solved = upTo(4).filter((q) => s.i >= 3 + 2 * q);
  return `<h2>Case file</h2><p class="small">The killer left four clues. One of them may be a lie.</p>
    ${solved.length ? `<ul class="facts">${solved.map((q) => `<li>${q === 0 ? `<span class="mini-room">${picture(c, 0, truth(c, 0))}</span>` : picture(c, q, truth(c, q))}<small>${QS[q][2]}</small><b>${option(c, q, truth(c, q))}</b></li>`).join('')}</ul>` : ''}
    <h3>What do you believe?</h3><p class="small">Tap the clues you trust. Nobody else sees this.</p>${notes(s)}<h3>Suspects</h3>${suspects(s)}
    ${s.dead ? '' : `<h3>What you found</h3>${findList(s)}`}<h3>Scandals</h3><ul class="gossip">${c.who.map((id, i) => scandalsOn(s, i).map((t) => `<li>${t}</li>`).join('')).join('')}</ul>${button('close', 'Close')}`;
}
function accuse(s) {
  const d = drafted(s), sent = s.votes[me] ?? (handed(s, 'v') ? d.v : null), head = bar(s, 'Nobody leaves this room');
  if (sent) return view('accuse', `${head}<h2>You accused ${esc(nameOf(sent))}</h2>${queue(s, 'deciding')}${plain('file', 'Case file')}`, s.round.r + 'sent');
  view('accuse', `${head}<h2>Who is the killer?</h2>${todo('Tap the clues you believe, then the guest they fit best.', `The killer matches all four clues, or three if one was planted. ${s.dead ? 'You still can’t speak, but your vote counts.' : 'The most votes decide. In a tie the killer gets away.'}`)}${notes(s)}${suspects(s, 'suspect')}
    ${button('point', d.v ? `Accuse ${esc(nameOf(d.v))}` : 'Tap a suspect', d.v ? '' : 'disabled')}${plain('file', 'Case file')}${s.dead ? '' : killerNote(s)}`, s.round.r);
}

/* ---------- the truth ---------- */
function story(s) {
  const { c } = s, p = c.plan, k = esc(nameOf(c.killer)), v = esc(nameOf(c.victim)), place = PLACES[c.loc];
  return `${k} ${MOMENTS[p.moment][3]}, found ${v} ${at(option(c, 0, p.room))} and used ${an(option(c, 1, p.weapon))}. The motive: ${low(option(c, 3, p.why))}. The weapon went ${low(option(c, 2, p.hide))}.${p.trait >= 0 ? ` The ${clue(p.trait, c.left[p.trait])} planted to frame ${esc(nameOf(c.who[p.frame]))}.` : ' Every clue was true.'}${p.say ? ` The last thing ${v} heard was “${esc(p.say)}”` : ''}`;
}
function ending(s) {
  const { c } = s, film = truthFilm(c, s.accused), key = s.round.r + 'truth';
  if (!filmOver(s)) { view('truth', '<div class="film tall" id="film"></div>', key); return play($('film'), key, film, s.at, () => room.now()); }
  const k = c.guests[c.k], rank = [...s.round.who].sort((a, z) => s.scores[z] - s.scores[a] || s.gain[z] - s.gain[a]), v = votes(s), short = players().length < LEAST, roll = dice(c.r + 'where');
  let fresh = upTo(PLACES.length).filter((i) => !s.round.played.includes(i)); const next = mix(fresh, roll).slice(0, 3), my = drafted(s).next;
  const why = (id) => id === c.killer ? s.caught ? 'Killer, caught' : 'Killer, got away' : id === c.victim ? 'Victim' + (s.votes[id] === c.killer ? ', knew it' : '') : s.votes[id] ? `Accused ${s.votes[id] === me ? 'you' : esc(nameOf(s.votes[id]))}` : 'Accused nobody';
  view('truth', `<div class="verdict ${s.caught ? 'caught' : 'free'}">${guest(k.c, k.t[1])}<div><h2>${s.caught ? `${c.killer === me ? 'They caught you' : `You caught ${esc(nameOf(c.killer))}`}` : `${You(c.killer)} got away with it`}</h2><p>${CAST[k.c]}</p></div></div>
    <article class="crumb"><h3>The Evening Crumb</h3><h4>Murder at ${PLACES[c.loc].name}</h4><p>${story(s)}</p></article>
    <ol class="ranks">${rank.map((id, i) => `<li class="${id === me ? 'me' : ''}"><span>${i + 1}</span>${guest(s.round.c[s.round.who.indexOf(id)], c.guests[s.round.who.indexOf(id)].t[1])}<div><b>${You(id)}</b><small>${why(id)}</small></div><em>${s.scores[id]}<small>${s.gain[id] ? '+' + s.gain[id] : '0'}</small></em></li>`).join('')}</ol>
    ${short ? '<p class="lead">You need four for the next case.</p>' : `<h2>Where next?</h2><div class="nexts">${next.map((i) => placeCard(i, 'next', `${v.mine ? 'disabled' : ''} aria-pressed="${my === i}"`, 'small-place')).join('')}</div>${solo() ? '' : `<p class="small" role="status">${Math.min(v.count, v.need)} of ${v.need} votes. The place with the most wins.</p>`}`}
    ${plain('lobby', 'Back to the room')}`, key + 'end');
}
function called(s) { view('wait', `<div class="hero">${outside(s.c.loc)}</div><h2>The case is closed early</h2><p>${!s.here(s.c.killer) ? `${esc(nameOf(s.c.killer))} left, and was the killer all along.` : 'Too few guests are left to solve it.'} Nobody gets points.</p>${players().length >= LEAST ? ballot(s, 'Next case') : ''}${plain('lobby', 'Back to the room')}`, s.round.r); }

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const x = $('over'); x.dataset.kind = kind; x.innerHTML = `<div class="sheet">${html}</div>`; x.hidden = false; x.scrollTop = 0; x.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
/* The tutorial: one picture and two sentences at a time. It can be skipped, and opened again from anywhere */
const WHO = [[0, 0], [4, 1], [6, 2], [8, 0]]; // character and sleeve
const TOUR = [
  ['One of you is the killer', 'You’re all guests at a dinner. The game secretly makes one of you the killer. <b>Guests win by finding the killer. The killer wins by not getting picked.</b>', () => `<div class="lineup">${guest(4, 1)}${guest(0, 0)}<svg viewBox="-60 -154 120 156" aria-hidden="true">${cloak()}</svg>${guest(6, 2)}${guest(8, 0)}</div>`],
  ['Everyone wears four things', 'Shoes, a sleeve, something in a pocket and something on a hand. Everybody can look them up. <b>That’s how the killer gets caught.</b>', () => `<div class="lineup one">${guest(4, 2)}</div>${traitRow([1, 2, 1, 0])}`],
  ['The killer plans a murder', 'On their own phone, the killer picks who dies, in which room, with what, why, and where the weapon is hidden. The others make up gossip meanwhile, so nobody can tell who’s planning.', () => `<div class="trio">${thing(WEAPON_ART, 'candlestick')}${roomArt(0, 0)}${thing(HIDE_ART, 'piano')}</div>`],
  ['One player dies and sees it all', 'The victim watches the murder, but the killer is only a shadow. Everyone else searches a dark room with a flashlight and finds things that were <b>not</b> used.', () => `<div class="scene-pic">${roomArt(0, 3)}<svg viewBox="-60 -154 120 156" aria-hidden="true">${cloak()}</svg></div>`],
  ['Answer four questions', 'Which room? What weapon? Where is it now? Why? Talk about it out loud. The victim knows, but can’t speak. They give <b>two words</b>, and knock once for yes or twice for no.', () => '<div class="beyond"><small>Waffles, from beyond</small><div class="words"><span>Books</span><span>Quiet</span></div><p>It could be the library</p></div>'],
  ['A right answer shows you a clue', 'You see one thing the killer wears, such as boots. Only those who were right see it, so tell the others. <b>Careful: the killer may lie, and may have planted one false clue to frame somebody.</b>', () => `<div class="trio">${traitArt(0, 1)}${traitArt(1, 2)}${traitArt(2, 1)}</div>`],
  ['Pick the killer', 'After four questions, compare the clues with what everyone wears. Here they fit Goose best. Then everybody votes, and the hood comes off.', () => `<div class="match">${[[4, [1, 2, 1, 0], 'Goose', '3 of 3'], [0, [0, 0, 1, 2], 'Sydney', '1 of 3']].map(([x, t, name, n]) => `<div class="sus">${guest(x, t[1])}<span><b>${name}</b></span><em>${n}</em><span class="has">${t.map((v, q) => `<i class="${q < 3 && v === [1, 2, 1][q] ? 'hit' : ''}">${traitArt(q, v)}</i>`).join('')}</span></div>`).join('')}</div>`]
];
let tourAt = 0;
function tour(at = 0) {
  tourAt = Math.min(TOUR.length - 1, Math.max(0, at));
  const [head, text, art] = TOUR[tourAt], last = tourAt === TOUR.length - 1, free = !room;
  sheet('tour', `<div class="tour-top"><span>${tourAt + 1} of ${TOUR.length}</span>${last ? '' : '<button class="link" data-do="close">Skip</button>'}</div><div class="tour-art">${art()}</div><h2>${head}</h2><p>${text}</p>
    ${last ? (free ? button('practice', 'Play a practice round alone') : '') + button('close', free ? 'Close' : 'Got it', '', free ? 'plain' : '') : tourAt ? '' : button('tour', 'Next', 'data-v="1"')}${last ? plain('tour', 'Back', `data-v="${tourAt - 1}"`) : tourAt ? `<div class="two">${plain('tour', 'Back', `data-v="${tourAt - 1}"`)}${button('tour', 'Next', `data-v="${tourAt + 1}"`)}</div>` : ''}`);
}
const showMe = (label = 'How does this work?') => plain('tour', label, 'data-v="0"');
const help = () => sheet('help', `<h2>How to play</h2>${button('tour', 'Show me step by step', 'data-v="0"')}
  <h3>The goal</h3><p>One of you is secretly the killer. Find out who before the night is over. The killer wants somebody else to take the blame.</p>
  <h3>The evening</h3><p>The killer picks a victim, a room, a weapon, a moment, a motive and a hiding place, and can plant one false clue on somebody. The others spread scandals meanwhile, so nobody knows who is plotting.</p>
  <h3>The murder</h3><p>The victim watches the whole thing, but the killer is only a shadow. Everybody else is in the dark with a flashlight. Move it to find two things that rule something out.</p>
  <h3>Four questions</h3><p>Where, with what, where is the weapon now, and why. Talk it over out loud. The victim can’t speak, but gives you two words for each question and may knock once: one knock is yes, two is no.</p>
  <h3>Flashes</h3><p>Whoever has the answer right sees a flash of the killer: shoes, sleeve, something from a pocket or a hand. Everybody else has to ask them. The killer can get it right too, and lie about it.</p>
  <h3>Accusing</h3><p>Compare the clues with what everybody wears and carries. One clue may be planted, so the guest who fits best may be the one who was framed. The most votes decide. In a tie the killer gets away.</p>
  <h3>Points</h3><p>Guests: 1 for each right answer and ${CAUGHT} for accusing the killer. Victim: 1 each time at least half of the guests get it right, and ${CAUGHT} for accusing the killer. Killer: ${ESCAPE} for getting away, and 1 for each vote against the one they framed.</p>${button('close', 'Got it')}`);
const menu = () => sheet('room', `${solo() ? '<h2>Menu</h2>' : `<h2>Room ${room.code}</h2><ul class="seats">${seats()}</ul><p class="small">Someone new joins from the next case.</p>${button('share', 'Send invite link')}`}${plain('leave', solo() ? 'Stop playing' : 'Leave the room')}${plain('close', 'Close')}`);
const places = () => sheet('places', `<h2>Where is dinner?</h2><div class="all-places">${[-1, ...upTo(PLACES.length)].map((i) => placeCard(i, 'loc', `aria-pressed="${(room.get('loc') ?? -1) === i}"`, 'small-place')).join('')}</div>${plain('close', 'Close')}`);

/* ---------- taps ---------- */
const setting = (key) => (v) => room.soon(key, () => { if (stand().stage === 'lobby' && room.get(key) !== +v) room.put({ [key]: +v }); });
const inEvening = (s) => s.stage === 'evening' && s.waiting.includes(me) && !handed(s, 'plan') && !handed(s, 's');
const planning = (fn) => edit((d, s) => { if (inEvening(s) && me === s.c.killer) fn(d, d.plan, s); });
const DO = {
  open: () => named() && enter(newCode(), { make: true }),
  solo: () => { if (!clean($('name').value)) $('name').value = 'You'; if (named()) enter('SOLO', { make: true }); },
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, KEY) || read(localStorage, KEY), state = {}; for (const [k, x] of Object.entries(old.state || {})) if (Array.isArray(x) && valid(k, x[0])) state[k] = x; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  tour: (v) => tour(+v), practice: () => { close(); if (!clean($('name').value)) $('name').value = 'You'; if (named()) { enter('SOLO', { make: true }); room.put({ as: 1, clock: 2 }); startGame(); } },
  home: () => home(), leave, close, places, none: () => {}, sit: () => { removed = false; sit(); draw(); },
  out: (id) => { if (person(id) && !room.awake(id)) room.soon('out' + id, () => { if (!person(id).gone && !room.awake(id)) room.put({ ['p:' + id]: { ...person(id), gone: true } }); if (!$('over').hidden) menu(); }); },
  share: async (_, x) => {
    const url = location.origin + location.pathname + '#' + room.code, word = x.textContent, tell = (w) => { x.textContent = w; setTimeout(() => { x.textContent = word; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  clock: setting('clock'), as: setting('as'), loc: (v) => { setting('loc')(v); close(); },
  start: () => room.soon('start', () => stand().stage === 'lobby' && startGame(), 100),
  lobby: () => room.soon('start', () => { const s = stand(); if (s.stage === 'truth' || s.stage === 'void') room.put({ round: null, seed: made(s.round.r + 'lobby') }); }, 100),
  go: (v) => edit((d, s) => { if (inEvening(s)) { d.at = Math.min(Math.max(0, d.at + +v), me === s.c.killer ? PLAN.length : 2); } }),
  rumor: (v) => edit((d, s) => { if (inEvening(s)) d.t[d.at - 1] = SCANDALS[s.c.rumors(s.mine, d.at - 1)[+v]]; }),
  gossip: () => { const s = stand(); if (inEvening(s)) { sendScandals(s); draw(); } },
  set: (v) => planning((d, p) => { const part = PLAN[d.at - 1]; if (part === 'frame') { p.frame = p.trait = -1; p.picked = undefined; return; } p[part] = +v; if (part === 'v' && p.frame === p.v) { p.frame = p.trait = -1; p.picked = undefined; } d.at++; }),
  blame: (v) => planning((d, p) => { p.frame = +v; p.trait = -1; p.picked = true; }),
  honest: () => planning((d, p) => { p.frame = p.trait = -1; p.picked = false; d.at++; }),
  lie: (v) => planning((d, p) => { p.trait = +v; d.at++; }),
  murder: () => { const s = stand(); if (inEvening(s) && me === s.c.killer) { sendPlan(s); draw(); } },
  word: (v) => haunt((g2, q) => { if (g2.w[q].length < 2 && !g2.w[q].includes(+v)) g2.w[q].push(+v); }),
  knock: (v) => haunt((g2, q) => { if (!g2.k[q]) g2.k[q] = +v; }),
  pick: (v) => edit((d, s) => { if (s.stage === 'ask') d.a[s.q] = d.a[s.q] === +v ? undefined : +v; }),
  lock: () => { const s = stand(); if (s.stage === 'ask' && s.waiting.includes(me) && !handed(s, 'a' + s.q) && drafted(s).a[s.q] >= 0) { sendAnswer(s); SFX.vote(); draw(); } },
  told: (v) => edit((d, s) => { if (s.stage === 'flash') d.told[s.q] = +v; }),
  note: (v) => { edit((d) => { const [q, x] = [...v].map(Number), n = d.notes[q]; n.includes(x) ? n.splice(n.indexOf(x), 1) : n.push(x); }); if (!$('over').hidden) { const at = $('over').scrollTop; $('over').firstChild.innerHTML = caseFile(stand()); $('over').scrollTop = at; $('over').querySelector(`[data-v="${v}"][data-do=note]`)?.focus({ preventScroll: true }); } },
  file: () => { const s = stand(); if (s.c?.plan) sheet('file', caseFile(s)); },
  suspect: (v) => edit((d, s) => { if (s.stage === 'accuse' && v !== me) d.v = v; }),
  point: () => { const s = stand(); if (s.stage === 'accuse' && s.waiting.includes(me) && drafted(s).v && !handed(s, 'v')) { sendVote(s); SFX.vote(); draw(); } },
  vote: () => vote(), next: (v) => { edit((d) => { d.next = +v; }); vote(+v); }
};
addEventListener('click', (x) => {
  if (x.target.closest('#main [data-do]') && document.activeElement?.id === 'own') document.activeElement.blur(); // phones keep a text box selected after a tap elsewhere
  const el = x.target.closest?.('[data-do]');
  if (!el || el.disabled || (el.type === 'submit' && el.form)) return;
  SFX.tap(); DO[el.dataset.do](el.dataset.v, el);
});
// holding the secret card: by finger, mouse or keyboard
let held = null;
const hold = (el) => { held = el; el.classList.add('held'); el.querySelector('.up').removeAttribute('aria-hidden'); };
function release() { if (held) { held.classList.remove('held'); held.querySelector('.up').setAttribute('aria-hidden', 'true'); held = null; } }
addEventListener('pointerdown', (x) => { const el = x.target.closest?.('[data-hold]'); if (el) hold(el); });
for (const type of ['pointerup', 'pointercancel', 'blur', 'keyup']) addEventListener(type, release);
document.addEventListener('visibilitychange', release);
addEventListener('contextmenu', (x) => x.target.closest?.('[data-hold],.torch') && x.preventDefault());
addEventListener('keydown', (x) => {
  if (x.key === 'Escape' && !$('over').hidden) return close();
  const el = x.target.closest?.('[data-hold]');
  if (el && (x.key === ' ' || x.key === 'Enter')) { x.preventDefault(); if (!x.repeat) hold(el); }
  if (x.key === 'Enter' && x.target.id === 'own') x.target.blur();
  if (x.key === 'Tab' && !$('over').hidden) { // stay inside the open card
    const all = [...$('over').querySelectorAll('button:not(:disabled),input')], i = all.indexOf(document.activeElement);
    if (all.length && (x.shiftKey ? i <= 0 : i === all.length - 1)) { x.preventDefault(); all.at(x.shiftKey ? -1 : 0).focus(); }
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
