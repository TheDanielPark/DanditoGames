/* The rules. A round is a list of moves that both phones play back, so they always agree.
   Moves: s12 swap glasses 1 and 2 | g3 reach for glass 3 | a1 the rival sweats, a0 stays calm | b pull back | d drink | t toast */
const RULES = { glasses: 9, swaps: 2, toasts: 1, wins: 2, fakes: 2, holds: 1, watch: 3200 };
const MOVE = /^(s[0-8][0-8]|g[0-8]|a[01]|[bdt])$/;

const newRound = (first, picks) => ({
  spot: [...Array(RULES.glasses).keys()], live: Array(RULES.glasses).fill(true), picks, turn: first, phase: 'reach',
  reach: -1, hot: false, forced: false, swapped: false, pulled: false, loser: -1,
  swaps: [RULES.swaps, RULES.swaps], toast: [RULES.toasts, RULES.toasts], fakes: [RULES.fakes, RULES.fakes], holds: [RULES.holds, RULES.holds],
  // what anyone at the table could suspect: how likely each glass is to hold this player's poison
  hunch: [0, 1].map(p => Array.from({ length: RULES.glasses }, (_, i) => i % 3 === (p ? 2 : 0) ? .4 : 1))
});
const living = s => s.live.flatMap((ok, i) => ok ? [i] : []);
// each side reaches its own column and the middle one, and across the table once those are empty
const reachable = (s, p = s.turn) => { const all = living(s), near = all.filter(i => s.spot[i] % 3 !== (p ? 0 : 2)); return near.length ? near : all; };
// whose move it is: the rival answers every reach, -1 when the round is over
const actor = s => s.phase === 'over' ? -1 : s.phase === 'watch' ? 1 - s.turn : s.turn;
const canPull = s => s.phase === 'decide' && !s.pulled && (reachable(s).length > 1 || (!s.forced && s.toast[s.turn] > 0));
const canSwap = s => s.phase === 'reach' && !s.forced && !s.swapped && !s.pulled && s.swaps[s.turn] > 0 && living(s).length > 1;
const canToast = s => s.phase === 'reach' && !s.forced && s.toast[s.turn] > 0;

/* plays one move. Returns false, and changes nothing, when the rules don't allow it */
function step(s, m) {
  const p = s.turn, q = 1 - p, k = m[0], a = +m[1], b = +m[2];
  if (k === 's') {
    if (!canSwap(s) || a === b || !s.live[a] || !s.live[b]) return false;
    for (const i of [a, b]) if (s.spot[i] % 3 === (p ? 2 : 0)) s.hunch[p][i] *= 1.6; // pushed toward the rival
    [s.spot[a], s.spot[b]] = [s.spot[b], s.spot[a]]; s.swaps[p]--; s.swapped = true;
  } else if (k === 'g') {
    if (s.phase !== 'reach' || !reachable(s).includes(a)) return false;
    s.reach = a; s.phase = 'watch';
  } else if (k === 'a') {
    if (s.phase !== 'watch') return false;
    const real = s.picks[q] === s.reach;
    if (a && !real) { if (!s.fakes[q]) return false; s.fakes[q]--; }
    if (!a && real) { if (!s.holds[q]) return false; s.holds[q]--; }
    s.hot = !!a; s.hunch[q][s.reach] *= a ? 3 : .45; s.phase = 'decide';
  } else if (k === 'b') {
    if (!canPull(s)) return false;
    s.pulled = true; s.reach = -1; s.hot = false; s.phase = 'reach';
  } else if (k === 'd') {
    if (s.phase !== 'decide') return false;
    s.live[s.reach] = false;
    if (s.picks.includes(s.reach)) { s.loser = p; s.phase = 'over'; } else next(s, false);
  } else if (k === 't') {
    if (!canToast(s)) return false;
    s.toast[p]--; next(s, true);
  } else return false;
  return true;
}
function next(s, forced) { Object.assign(s, { turn: 1 - s.turn, phase: 'reach', reach: -1, hot: false, forced, swapped: false, pulled: false }); }
function replay(first, picks, moves) { const s = newRound(first, picks); for (const m of moves) step(s, m); return s; }

/* ---------- the practice rival. It only uses what a person across the table could see ---------- */
const botPick = p => { const cols = p ? [0, 0, 0, 1, 1, 1, 2] : [2, 2, 2, 1, 1, 1, 0]; return cols[Math.random() * 7 | 0] + 3 * (Math.random() * 3 | 0); };
function botMove(s, p) {
  const q = 1 - p, mine = s.picks[p], chance = Math.random;
  if (s.phase === 'watch') {
    const real = mine === s.reach;
    return real ? (s.holds[p] && chance() < .5 ? 'a0' : 'a1') : (s.fakes[p] && chance() < .35 ? 'a1' : 'a0');
  }
  const w = i => i === mine ? 99 : s.hunch[q][i], total = living(s).filter(i => i !== mine).reduce((n, i) => n + w(i), 0);
  const near = reachable(s).map(i => [i, w(i) * (.85 + chance() * .3)]).sort((a, b) => a[1] - b[1]).map(e => e[0]), risk = i => i === mine ? 1 : w(i) / total;
  if (s.phase === 'decide') {
    const other = near.find(i => i !== s.reach);
    return canPull(s) && (s.reach === mine || (other !== undefined ? w(other) < w(s.reach) * .8 : risk(s.reach) > .3)) ? 'b' : 'd';
  }
  if (canSwap(s)) {
    const col = i => s.spot[i] % 3, home = p ? 0 : 2, far = living(s).filter(i => col(i) === home).sort((a, b) => w(a) - w(b))[0], bad = near.filter(i => i !== mine && w(i) >= 2)[0];
    if (far !== undefined && far !== mine) {
      if (s.live[mine] && col(mine) !== home && chance() < .35) return `s${mine}${far}`;
      if (bad !== undefined && bad !== far && w(far) < w(bad) && chance() < .5) return `s${bad}${far}`;
      if (near[0] !== mine && near[0] !== far && chance() < .12) return `s${near[0]}${far}`;
    }
  }
  if (canToast(s) && risk(near[0]) > .26) return 't';
  // now and then it reaches for its own poison, to look innocent
  return 'g' + (!s.pulled && near.includes(mine) && near.length > 2 && chance() < .08 ? mine : near[0]);
}
