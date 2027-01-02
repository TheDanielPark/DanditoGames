/* No Vacancy: who plays with whom, what a game is worth, who gets sabotaged. Only the host's phone runs desk(); every phone has the same rules */
const CAP = 40, LEAST = 3;
const ROUNDS = [3, 5, 8, 12, 16, 20];
const TEAMS = [
  { name: 'Pool', c: '#1f9e9a', d: '#0c5558' },
  { name: 'Lobby Bar', c: '#e4573d', d: '#7d2319' },
  { name: 'Rooftop', c: '#e3a021', d: '#74480a' },
  { name: 'Laundry', c: '#7a6bd1', d: '#382e77' }
];
const CURSES = {
  flip: { name: 'Upside-Down Room', text: 'The whole game is upside down.' },
  mirror: { name: 'The Mirror Suite', text: 'Left is right and right is left.' },
  tiny: { name: 'The Broom Closet', text: 'The whole game is half the size.' },
  dark: { name: 'Blown Fuse', text: 'The lights are out. You only see around your finger.' },
  steam: { name: 'Steam Bath', text: 'Thick steam drifts across everything.' },
  quake: { name: 'Noisy Neighbors', text: 'They are moving furniture. All of it.' },
  cards: { name: 'Room Service!', text: 'The door keeps knocking. Send them away to see again.' },
  gull: { name: 'The Seagull', text: 'It got in. It sits where you need to look. Tap it to shoo it.' },
  late: { name: 'No Wake-Up Call', text: 'You start six seconds after everybody else.' }
};
const SLOW = 12; // one guest is sabotaged for every 12 players or part of them

function rngOf(seed) { // the same numbers on every phone
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const seedFor = (g, more = 0) => (g.sd + g.r * 7919 + more * 104729) >>> 0;
const teamCount = (n) => n < 12 ? 2 : n < 20 ? 3 : 4;
const PRIZE = { 2: [100, 0], 3: [100, 40, 0], 4: [100, 60, 30, 0] }, TOP = [50, 30, 20], SPORT = 50;
const most = (ps) => { const l = ps.filter((p) => !p.b); return l.filter((p) => p.r).length > l.length / 2; }; // bots never decide for people
const BOTS = ['Goose', 'Eevee', 'Sydney', 'Waffles', 'Big Tony', 'Maxine', 'Jo', 'Pickles', 'Gerald', 'Noodle', 'Aunt Carol', 'Biscuit', 'Steve', 'Mango', 'Lady Ham', 'Turnip', 'Kevin', 'Pudding', 'Olga', 'Dumpling', 'Mr. Fish', 'Peaches', 'Bruno', 'Tofu', 'Gladys', 'Meatball', 'Rico', 'Beans', 'Doris', 'Nacho', 'Captain Jim', 'Muffin', 'Vlad', 'Sprout', 'Brenda', 'Moose', 'Pepper', 'Hank', 'Olive'];
const inGame = (g) => g.p.filter((p) => p.tm !== null);
const isBusy = (g) => ['intro', 'play', 'show', 'vote', 'curse'].includes(g.ph);

function newGame(id, name, look) { return { t: 1, h: id, boss: id, v: 0, ph: 'lobby', at: 0, to: 0, r: 0, of: 8, sd: 0, list: [], p: [person(id, name, look, 0)], hit: [], last: [], res: null }; }
function person(i, n, l, s, b = 0) { return { i, n, l, s, m: 0, a: 1, k: -1, b, tm: null, r: 0, sc: null, pg: 0, pk: null, c: 0 }; }

/* What a round paid. Teams are compared by their average, so a smaller team isn't worse off */
function pay(g) {
  const last = g.r === g.of - 1, x = last ? 2 : 1, ps = inGame(g), T = Math.max(...ps.map((p) => p.tm)) + 1, gain = {};
  const avg = Array.from({ length: T }, (_, t) => { const l = ps.filter((p) => p.tm === t && p.sc !== null); return l.length ? l.reduce((a, p) => a + p.sc, 0) / l.length : 0; });
  const order = avg.map((_, t) => t).sort((a, b) => avg[b] - avg[a]);
  const prize = PRIZE[T] || [100], place = {};
  for (const t of order) place[t] = avg.filter((a) => a > avg[t] + 1e-9).length; // equal teams share the better place
  for (const p of ps) gain[p.i] = p.sc === null ? 0 : (avg[p.tm] > 0 ? prize[place[p.tm]] : 0) * x;
  const best = ps.filter((p) => p.sc > 0).sort((a, b) => b.sc - a.sc), top = [];
  for (const p of best) { const at = best.filter((o) => o.sc > p.sc).length; if (at < 3) { gain[p.i] += TOP[at] * x; top.push([p.i, at]); } }
  const sport = [];
  for (const [i] of g.hit) { const p = ps.find((q) => q.i === i); if (p && p.sc !== null && place[p.tm] === 0 && avg[p.tm] > 0) { gain[i] += SPORT * x; sport.push(i); } }
  return { avg: avg.map((a) => Math.round(a * 10) / 10), order, place, gain, top: top.slice(0, 8), sport, x };
}

/* Everybody's complaint -> who gets it. Equal numbers: the richer guest */
function verdict(g, votes) {
  const tally = {}; for (const to of votes) tally[to] = (tally[to] || 0) + 1;
  const rng = rngOf(seedFor(g, 5)), luck = {}; for (const p of g.p) luck[p.i] = rng();
  const many = Math.ceil(g.p.filter((p) => p.a || p.tm !== null).length / SLOW), who = (i) => g.p.find((p) => p.i === i);
  const list = Object.keys(tally).filter((i) => who(i) && !g.last.includes(i)).sort((a, b) => tally[b] - tally[a] || who(b).m - who(a).m || luck[a] - luck[b]);
  return { hit: list.slice(0, many), tally: list.slice(0, 5).map((i) => [i, tally[i]]) };
}

/* ---- the front desk: the host calls this all the time; it reads the phones' records and moves the game on ---- */
function desk(room, games) {
  const g = room.g, now = room.now(), rec = (p) => p.i === room.id ? room.mine : room.recs.get(p.i)?.mine || {};
  const str = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  let soon = 9; const tell = (how) => { soon = Math.min(soon, how); };

  // who is here
  for (const [i, o] of room.recs) {
    let p = g.p.find((q) => q.i === i);
    if (!p && !o.bye && o.mine.n !== undefined) {
      const used = new Set(g.p.map((q) => q.s)); let s = 0; while (used.has(s)) s++;
      if (g.p.length >= CAP && g.ph === 'lobby') g.p.splice(g.p.findLastIndex((q) => q.b), g.p.some((q) => q.b) ? 1 : 0); // people go before bots
      if (g.p.length >= CAP) { if (!room.refused.includes(i)) room.refused.push(i); room.recs.delete(i); tell(0); continue; }
      p = person(i, freeName(g, str(o.mine.n, 12) || 'Guest', i), 0, s); p.l = freeLook(g, o.mine.l);
      if (g.ph !== 'lobby') p.m = Math.min(...g.p.map((q) => q.m)); // latecomers start level with the poorest guest
      g.p.push(p); tell(0);
    }
    if (p && o.bye && (g.ph === 'lobby' || p.tm === null)) { g.p = g.p.filter((q) => q !== p); room.recs.delete(i); tell(0); }
  }
  for (const p of g.p) {
    const a = p.b || room.awake(p.i) ? 1 : 0, m = rec(p);
    if (a !== p.a) { p.a = a; tell(1); }
    if (g.ph === 'lobby' && !p.b && m.n !== undefined) {
      const n = str(m.n, 12); if (n && n !== p.raw) { p.raw = n; const f = freeName(g, n, p.i); if (f !== p.n) { p.n = f; tell(1); } }
      if (Number.isInteger(m.l) && m.l !== p.ask) { p.ask = m.l; const l = freeLook(g, m.l, p); if (l !== p.l) { p.l = l; tell(1); } }
    }
  }
  if (g.ph === 'lobby') for (const p of [...g.p]) if (!p.a && !p.b && p.i !== room.id && Date.now() - (room.recs.get(p.i)?.heard || 0) > 120000) { g.p = g.p.filter((q) => q !== p); room.recs.delete(p.i); tell(1); }

  // the one who opened the room decides; if that phone is asleep or gone, anybody does
  const boss = g.p.find((p) => p.i === g.boss);
  for (const p of g.p) {
    const c = rec(p).cmd; if (!Array.isArray(c) || !(c[0] > p.c)) continue;
    p.c = c[0];
    if (p.i !== g.boss && boss?.a) continue;
    if (c[1] === 'of' && ROUNDS.includes(c[2]) && g.ph === 'lobby') { g.of = c[2]; tell(0); }
    if (c[1] === 'bots' && Number.isInteger(c[2]) && g.ph === 'lobby') { setBots(g, c[2]); tell(0); }
    if (c[1] === 'start' && g.ph === 'lobby' && g.p.filter((q) => q.a).length >= LEAST) { begin(g, games, now, Math.floor(Math.random() * 2 ** 31)); tell(0); }
    if (c[1] === 'lobby' && g.ph === 'end') { g.ph = 'lobby'; g.p = g.p.filter((q) => q.a || q.i === room.id); for (const q of g.p) Object.assign(q, { m: 0, tm: null, sc: null, r: 0 }); g.hit = []; g.last = []; g.res = null; tell(0); }
    if (c[1] === 'out' && g.ph === 'lobby' && c[2] !== room.id) { g.p = g.p.filter((q) => q.i !== c[2]); room.recs.delete(c[2]); tell(0); }
  }

  const team = inGame(g), awake = team.filter((p) => p.a), bot = (p, k) => rngOf(seedFor(g, 50 + p.s * 7 + k))();
  const flag = (test) => { let all = true; for (const p of g.p) { const r = test(p) ? 1 : 0; if (p.r !== r) { p.r = r; tell(2); if (!p.b) tell(1); } if (p.a && !r && (p.tm !== null || g.ph !== 'intro')) all = false; } return all; };

  if (g.ph === 'intro') {
    // everybody has to be ready. After half a minute more than half is enough, so one guest in the shower can't hold up forty
    const all = flag((p) => p.b ? now - g.at > 1200 + bot(p, 1) * 3500 : rec(p).rd === g.r);
    if (awake.length && now - g.at > 1500 && (all || now - g.at > 30000 && most(awake))) { play(g, games, now); tell(0); }
  } else if (g.ph === 'play') {
    const game = games[g.list[g.r]];
    for (const p of team) {
      const m = rec(p), t = (now - g.at) / 1000;
      if (p.b) {
        const end = Math.round(game.bot(rngOf(seedFor(g, 90 + p.s)), g) * (g.hit.some(([i]) => i === p.i) ? .6 : 1)), f = Math.max(0, Math.min(1, t / g.dur));
        const pg = Math.round(end * f); if (pg !== p.pg) { p.pg = pg; tell(2); }
        if (t > g.dur && p.sc === null) { p.sc = end; tell(2); }
        if (game.picks && !p.pk) { p.pk = game.picks(rngOf(seedFor(g, 70 + p.s)), g); tell(1); }
        continue;
      }
      if (Array.isArray(m.pk) && m.pk[0] === g.r && typeof m.pk[1] === 'string' && m.pk[1].length < 24 && m.pk[1] !== p.pk) { p.pk = m.pk[1]; tell(1); }
      if (Array.isArray(m.pg) && m.pg[0] === g.r && Number.isFinite(m.pg[1]) && m.pg[1] !== p.pg) { p.pg = Math.max(0, Math.min(game.max, m.pg[1])); tell(2); }
      if (Array.isArray(m.dn) && m.dn[0] === g.r && Number.isFinite(m.dn[1]) && p.sc === null) { p.sc = p.pg = Math.max(0, Math.min(game.max, m.dn[1])); tell(2); }
    }
    const over = now - g.to;
    if (over > 0 && (awake.every((p) => p.sc !== null) && over > 400 || over > 3500 + team.length * 120)) {
      for (const p of team) { if (game.judge) p.sc = p.pk || p.a ? game.judge(g, p) : null; else if (p.sc === null && p.pg > 0) p.sc = p.pg; }
      g.res = pay(g); for (const p of team) p.m += g.res.gain[p.i];
      Object.assign(g, { ph: 'show', at: now, to: now + 25000 }); for (const p of g.p) p.r = 0; tell(0);
    }
  } else if (g.ph === 'show') {
    flag((p) => p.b ? now - g.at > 3000 + bot(p, 4) * 6000 : rec(p).nx === g.r); // more than half of the guests can move on early
    if (now > g.to || now - g.at > 2500 && most(g.p.filter((p) => p.a))) { Object.assign(g, g.r === g.of - 1 ? { ph: 'end', at: now, to: 0 } : { ph: 'vote', at: now, to: now + 35000 }); g.last = g.hit.map((h) => h[0]); for (const p of g.p) p.r = 0; tell(0); }
  } else if (g.ph === 'vote') {
    const ok = (p, to) => to !== p.i && !g.last.includes(to) && g.p.some((q) => q.i === to);
    const botVote = (p) => { const l = g.p.filter((q) => ok(p, q.i)).sort((a, b) => b.m - a.m); return l[Math.floor(bot(p, 3) ** 2 * l.length)]?.i; };
    const vote = (p) => { const m = rec(p).vt; return p.b ? (now - g.at > 2000 + bot(p, 2) * 6000 ? botVote(p) : null) : Array.isArray(m) && m[0] === g.r && ok(p, m[1]) ? m[1] : null; };
    const people = g.p.filter((p) => !p.b && p.a).length, all = flag((p) => p.b && people > 1 ? 1 : vote(p));
    if (now > g.to || (all && now - g.at > 2500)) {
      const v = verdict(g, g.p.filter((p) => !p.b || people < 2).map(vote).filter(Boolean)), next = games[g.list[g.r + 1]], rng = rngOf(seedFor(g, 6));
      const old = new Set(g.hit.map((h) => h[1])); let fit = shuffle(next.curses, rng); fit = [...new Set([...fit.filter((c) => !old.has(c)), ...fit])];
      g.hit = v.hit.map((i, k) => [i, fit[k % fit.length]]); g.tally = v.tally;
      Object.assign(g, { ph: 'curse', at: now, to: now + 6500 + g.hit.length * 1200 }); for (const p of g.p) p.r = 0; tell(0);
    }
  } else if (g.ph === 'curse' && now > g.to) { g.r++; deal(g, games, now); tell(0); }
  if (soon < 9) room.push(soon);
  return soon;
}
function freeName(g, n, i) { let name = n, k = 2; while (g.p.some((p) => p.i !== i && p.n.toLowerCase() === name.toLowerCase())) name = `${n.slice(0, 10)} ${k++}`; return name; }
function freeLook(g, want, me) { const used = new Set(g.p.filter((p) => p !== me).map((p) => p.l)), from = Number.isInteger(want) && want >= 0 && want < 48 ? want : 0; for (let k = 0; k < 48; k++) if (!used.has((from + k) % 48)) return (from + k) % 48; return from; }

function setBots(g, want) {
  const people = g.p.filter((p) => !p.b).length, n = Math.max(0, Math.min(want, CAP - people)); let have = g.p.filter((p) => p.b);
  while (have.length > n) { const last = have.pop(); g.p = g.p.filter((p) => p !== last); }
  for (let k = 0; have.length < n; k++) { if (g.p.some((p) => p.i === 'bot' + k)) continue; const used = new Set(g.p.map((p) => p.s)); let s = 0; while (used.has(s)) s++; const p = person('bot' + k, freeName(g, BOTS[k % BOTS.length]), 0, s, 1); p.l = freeLook(g, (k * 7 + 10) % 48); g.p.push(p); have.push(p); }
}
function begin(g, games, now, seed) {
  const rng = rngOf(seed); g.sd = seed; g.r = 0; g.hit = []; g.last = []; g.res = null;
  let list = []; while (list.length < g.of) { let more = shuffle(Object.keys(games), rng); const old = g.list.slice(0, 3); if (!list.length) more = [...more.filter((x) => !old.includes(x)), ...more.filter((x) => old.includes(x))]; list.push(...more); } // the next night doesn't open with the same games
  g.list = list.slice(0, g.of);
  for (const p of g.p) p.m = 0;
  deal(g, games, now);
}
/* New teams for every game: shuffled, then the deal that splits up the most old teammates out of a few tries */
function deal(g, games, now) {
  const ps = g.p.filter((p) => p.a), T = teamCount(ps.length), was = new Map(ps.map((p) => [p.i, p.tm])); let best = null, least = Infinity;
  for (let k = 0; k < 12; k++) {
    const a = shuffle(ps, rngOf(seedFor(g, 11 + k))); let same = 0;
    for (let i = 0; i < a.length; i++) for (let j = i + T; j < a.length; j += T) if (was.get(a[i].i) !== null && was.get(a[i].i) === was.get(a[j].i)) same++;
    if (same < least) { least = same; best = a; }
  }
  const sizes = Math.floor(rngOf(seedFor(g, 10))() * T);
  for (const p of g.p) Object.assign(p, { tm: null, sc: null, pg: 0, pk: null, r: 0 });
  best.forEach((p, i) => { p.tm = (i + sizes) % T; });
  const game = games[g.list[g.r]];
  Object.assign(g, { ph: 'intro', at: now, to: 0, n: ps.length, dur: game.dur(ps.length), res: null });
}
function play(g, games, now) { const at = now + 4000 + g.n * 50; Object.assign(g, { ph: 'play', at, to: at + g.dur * 1000 }); for (const p of g.p) Object.assign(p, { r: 0, sc: null, pg: 0, pk: null }); }
if (typeof module !== 'undefined') module.exports = { CAP, LEAST, TEAMS, CURSES, rngOf, shuffle, seedFor, teamCount, pay, verdict, desk, newGame, person, setBots, inGame, deal, begin };
