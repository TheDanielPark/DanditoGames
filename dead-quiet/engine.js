/* Dead Quiet: the rules. No sound or drawing in here, so a simulated player can run it too.
   Positions are counted in numbers on the dial; S.at is the number under the pointer (it keeps counting past a full turn). */
const TUNE = {
  tries: 3,          // wrong numbers allowed on one safe; the last one sets off the alarm
  rattle: 0.3,       // every click of a rattle brings the guard this much sooner (seconds)
  zone: 0.36,        // how much of the guard's walk is right outside the door
  set: 0.8,          // the same for pressing Set
  hold: 1.4,         // how long the guard stops to listen
  calm: 0.35,        // suspicion lost per second once the guard has moved on
};
const mod = (a, n) => ((a % n) + n) % n;
const between = (v, a, b) => Math.max(a, Math.min(b, v));

/* What safe n is like. Everything that gets harder is here */
function recipe(n) {
  const k = between((n - 1) / 13, 0, 1);
  return {
    count: n < 2 ? 2 : n < 5 ? 3 : n < 10 ? 4 : 5,
    size: n < 4 ? 40 : n < 8 ? 50 : 60,
    diff: Math.max(0.36, 1 - (n - 1) * 0.06),                // how different the right click sounds
    slow: 0.15 + 0.07 * k,                                   // clicks closer together than this (seconds) are only a rattle
    fakes: Math.min(7, n - 1),                               // fake clicks around the dial, for each number
    oneWay: n >= 5,                                          // the right click is only heard turning one way
    dur: 9 - 4.6 * k,                                        // seconds the guard takes to walk past
    gap: [11 - 6 * k, 16 - 8.5 * k],                         // seconds between walks
    sharp: n < 6 ? 0.36 : 0.52,                              // what one click adds to the guard's suspicion; 1 is caught
    stop: n < 6 ? 0 : Math.min(0.4, 0.15 + (n - 6) * 0.04),  // chance the guard stops at the door
    back: n < 7 ? 0 : Math.min(0.4, 0.15 + (n - 7) * 0.04),  // chance of turning round for another look
    room: n < 3 ? '' : ['rain', 'clock', 'vent', 'party'][(n - 3) % 4],
    loud: n < 3 ? 0 : Math.min(1, 0.4 + (n - 3) * 0.06),
  };
}

function newSafe(n, rnd = Math.random, at = 0) {
  const R = recipe(n), N = R.size, S = { n, R, N, rnd, pos: at, at, nums: [], fakes: [], got: 0, strikes: 0, clock: 0, last: -9, before: -9, setAt: -9, ear: 0, over: '', events: [], guard: { on: false, near: false, x: 0, hold: 0, wait: R.gap[0] + rnd() * (R.gap[1] - R.gap[0]) } };
  const apart = (a, b) => { const d = mod(a - b, N); return Math.min(d, N - d); };
  let was = mod(at, N);
  for (let i = 0; i < R.count; i++) {
    let v; do v = Math.floor(rnd() * N); while (apart(v, was) < N / 6);
    const f = new Set(); while (f.size < R.fakes) { const q = Math.floor(rnd() * N); if (apart(q, v) > 2) f.add(q); }
    S.nums.push(v); S.fakes.push(f); was = v;
  }
  return S;
}
/* 1: numbers going up. -1: going down. 0: either way */
const wanted = (S) => (S.R.oneWay ? (S.got % 2 ? -1 : 1) : 0);
const close = (S) => S.guard.on && Math.abs(S.guard.x) < TUNE.zone;

function hear(S, much) {
  const g = S.guard, first = S.ear === 0;
  S.ear += much; g.hold = Math.max(g.hold, TUNE.hold);
  if (S.ear >= 1) { S.over = 'caught'; S.events.push({ type: 'caught' }); } else S.events.push({ type: 'heard', first });
}

function turn(S, d) {
  if (S.over) return;
  S.pos += d;
  let same = 0;
  while (Math.abs(S.pos - S.at) > 0.6 && !S.over) { // a little past halfway, so a still finger can't make it chatter
    const dir = S.pos > S.at ? 1 : -1, v = mod((S.at += dir), S.N), w = wanted(S);
    const blur = same++ > 0 || (S.clock - S.last < S.R.slow && S.clock - S.before < S.R.slow * 2); S.before = S.last; S.last = S.clock; // one uneven step is forgiven
    if (blur && !S.guard.on) S.guard.wait -= TUNE.rattle;
    S.events.push({ type: 'tick', kind: blur ? 'blur' : v === S.nums[S.got] && (!w || w === dir) ? 'true' : S.fakes[S.got].has(v) ? 'fake' : 'plain' });
    if (close(S)) hear(S, S.R.sharp);
  }
}

function setNumber(S) {
  if (S.over || S.clock - S.setAt < 0.35) return;
  S.setAt = S.clock;
  if (close(S)) { hear(S, TUNE.set); if (S.over) return; }
  if (mod(S.at, S.N) === S.nums[S.got]) {
    S.got++; if (S.got === S.R.count) S.over = 'open';
    S.events.push({ type: S.over ? 'open' : 'set' });
  } else {
    S.strikes++; if (S.strikes >= TUNE.tries) S.over = 'alarm';
    else if (!S.guard.on) S.guard.wait = Math.min(S.guard.wait, 1.2); // the clunk brings the guard
    S.events.push({ type: S.over ? 'alarm' : 'wrong' });
  }
}

function step(S, dt) {
  if (S.over) return;
  S.clock += dt;
  const g = S.guard, R = S.R;
  if (!close(S)) S.ear = Math.max(0, S.ear - dt * TUNE.calm);
  if (!g.on) {
    if ((g.wait -= dt) > 0) return;
    Object.assign(g, { on: true, way: S.rnd() < 0.5 ? 1 : -1, hold: 0, foot: 0, stop: S.rnd() < R.stop, back: S.rnd() < R.back }); g.x = -g.way;
    S.events.push({ type: 'walk' });
  }
  if (g.hold > 0) { g.hold -= dt; return; }
  const was = g.x; g.x += (g.way * 2 * dt) / R.dur;
  if (g.stop && was * g.x <= 0) { g.stop = false; g.hold = 0.9 + S.rnd() * 1.4; }
  if (g.back && g.x * g.way > TUNE.zone + 0.22) { g.back = false; g.way *= -1; g.hold = 0.5; }
  if ((g.foot -= dt) <= 0) { g.foot = 0.3 + R.dur * 0.025; S.events.push({ type: 'foot', d: Math.abs(g.x), pan: g.x }); }
  if (close(S) !== g.near) { g.near = !g.near; S.events.push({ type: g.near ? 'near' : 'past' }); }
  if (g.x * g.way >= 1) { g.on = false; g.wait = R.gap[0] + S.rnd() * (R.gap[1] - R.gap[0]); }
}
if (typeof module !== 'undefined') module.exports = { TUNE, recipe, newSafe, turn, setNumber, step, close, wanted, mod };
