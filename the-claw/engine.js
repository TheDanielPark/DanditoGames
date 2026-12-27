/* The Claw: the rules, with no drawing in here.
   Distances are in "machine units": the glass is always 400 wide, on every screen, so every player gets the same game. */
const WIDTH = 400;
const NEEDS = 0.6; // share of the orb that must be under the claw. The same on every level, with no luck involved

const FALL = 0.4; // seconds from the tap to the claw reaching the orbs, on every level and every screen. The belt keeps going

const between = (rnd, a, b) => a + rnd() * (b - a);

/* How the belt can move. Each call returns the next stretch: [speed, seconds, snap].
   Speed is a multiple of the level's pace (negative runs backwards) and snap is how sharply it gets there. */
const MOVES = {
  steady: () => [1, 9, 6],
  wave: (rnd, i) => (i % 2 ? [1.6, between(rnd, 1, 1.6), 4] : [0.6, between(rnd, 0.9, 1.5), 4]),
  stop: (rnd, i) => (i % 2 ? [0, between(rnd, 0.3, 0.6), 12] : [1.2, between(rnd, 0.6, 1.7), 8]),
  turn: (rnd, i) => [i % 2 ? -1 : 1, between(rnd, 0.9, 2.2), 6],
  sprint: (rnd, i) => (i % 2 ? [2.1, between(rnd, 0.5, 0.9), 5] : [0.95, between(rnd, 0.9, 1.9), 6]),
  fake: (rnd, i) => [[1.1, between(rnd, 0.6, 1.4), 6], [0.12, between(rnd, 0.25, 0.4), 9], [2, between(rnd, 0.4, 0.7), 9]][i % 3],
  wild: (rnd) => {
    const kind = rnd();
    if (kind < 0.22) return [0, between(rnd, 0.3, 0.6), 8];
    return [(rnd() < 0.35 ? -1 : 1) * between(rnd, 0.6, 1.6), between(rnd, 0.9, 1.8), 6];
  },
};

/* The first levels each teach one thing. r is the orb's size and slide is how far orbs drift on their own. */
const INTRO = [
  { move: 'steady', say: 'Drop a little early' },
  { move: 'steady', say: 'A little faster' },
  { move: 'wave', say: 'Speeds up, slows down' },
  { move: 'stop', say: 'Stop and go' },
  { move: 'steady', say: 'Catch the golden orb', gold: true },
  { move: 'turn', say: 'It changes direction' },
  { move: 'steady', say: 'The orbs slide around', slide: 26 },
  { move: 'sprint', say: 'Sudden sprints' },
  { move: 'wave', say: 'Smaller orbs', r: 25 },
  { move: 'stop', say: 'Golden orb, stop and go', gold: true },
  { move: 'fake', say: 'Don’t trust the stops' },
];
const LATER = [
  { move: 'turn', say: 'Sliding both ways', slide: 24 },
  { move: 'sprint', say: 'Small and sudden', r: 25 },
  { move: 'stop', say: 'Stop, go and slide', slide: 26 },
  { move: 'fake', say: 'Small orbs, fake stops', r: 25 },
  { move: 'wild', say: 'Anything goes' },
  { move: 'wave', say: 'Tiny orbs', r: 21 },
  { move: 'wild', say: 'Anything goes, and it slides', slide: 22 },
];
const GOLD = ['turn', 'wave', 'fake', 'wild'];

/* How long an orb stays catchable as it passes at the level's pace, in seconds. This is the difficulty curve. */
const windowFor = (n) => 0.16 + 0.33 * Math.exp(-(n - 1) / 9);

function levelSpec(n) {
  let s;
  if (n <= INTRO.length) s = INTRO[n - 1];
  else if (n % 5 === 0) s = { move: GOLD[(n / 5 - 3) % GOLD.length], say: 'Golden orb', gold: true };
  else s = LATER[(n - 12 - Math.floor((n - 11) / 5)) % LATER.length];
  const r = s.r || 31;
  return {
    n,
    move: s.move,
    say: s.say,
    gold: !!s.gold,
    r,
    slide: s.slide || 0,
    gap: s.gold ? 340 : 190 + (s.slide || 0),
    pace: (1.6 * r) / windowFor(n),
    time: Math.max(8, 15 - n * 0.4),
  };
}

/* The belt for one level. Call step(seconds), then read orbs(). */
function makeBelt(spec, rnd = Math.random) {
  const heading = rnd() < 0.5 ? -1 : 1;
  const b = { spec, x: 0, v: 0, t: 0, held: false };
  let i = Math.floor(rnd() * 6), left = 0, target = 0, snap = 6;
  b.x = spec.gap * rnd();

  b.step = (dt) => {
    for (let rest = Math.min(dt, 0.1); rest > 1e-6; ) {
      const h = Math.min(rest, 1 / 240);
      rest -= h;
      if (!b.held) left -= h;
      if (left <= 0) {
        const [speed, secs, sharp] = MOVES[spec.move](rnd, i++);
        target = speed * spec.pace * heading;
        left = secs;
        snap = sharp;
      }
      if (!b.held) b.v += (target - b.v) * Math.min(1, snap * h);
      b.x += b.v * h;
      b.t += h;
    }
  };
  /* The claw is on its way down. The belt rolls on at the speed it had, so a well judged drop never misses by bad luck.
     A belt that has stopped or nearly stopped is the exception: it can take off again at any time. */
  b.drop = () => (b.held = Math.abs(b.v) > spec.pace * 0.45);
  b.landed = () => (b.held = false);
  const drift = (k) => (spec.slide ? spec.slide * Math.sin(b.t * (1.5 + spec.n * 0.02) + k * 2.4) : 0);
  b.at = (k) => k * spec.gap + b.x + drift(k); // where orb k is, measured from the claw
  // every orb on the glass
  b.orbs = (reach = WIDTH / 2 + 60) => {
    const out = [];
    for (let k = Math.ceil((-reach - b.x) / spec.gap); k * spec.gap + b.x <= reach; k++) out.push({ k, x: b.at(k) });
    return out;
  };
  // a level opens with the belt already going, somewhere in the middle of its moves
  for (let warm = between(rnd, 2, 6); warm > 0; warm -= 0.1) b.step(0.1);
  return b;
}

/* What the claw gets if it closes now */
function judge(belt) {
  let best = null;
  for (const orb of belt.orbs()) if (!best || Math.abs(orb.x) < Math.abs(best.x)) best = orb;
  const cover = best ? Math.max(0, 1 - Math.abs(best.x) / (belt.spec.r * 2)) : 0;
  return { orb: best, cover, hit: cover >= NEEDS, perfect: cover >= 0.93, touch: cover >= 0.2 };
}

if (typeof module !== 'undefined') module.exports = { FALL, levelSpec, makeBelt, judge, windowFor };
