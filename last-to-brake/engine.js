/* ---------- engine: every position comes straight from the clock, so a stop is exact to the millimetre ---------- */
const TUNE = { learn: [20, 24, 28], speed: 30, faster: 1.6, top: 40, ramp: 1.6, brake: 31, near: 165, far: 480, farEarly: 290, wins: 3 };
// every draw of a round comes from its seed, so two phones build the same road
const dice = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (next) => (a, b) => a + next() * (b - a);
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const speedOf = (round) => TUNE.learn[round - 1] || Math.min(TUNE.top, TUNE.speed + TUNE.faster * (round - 4));
const stopLen = (v) => v * v / (2 * TUNE.brake);
const free = (v, t) => t <= 0 ? { d: 0, v: 0 } : t < TUNE.ramp ? { d: v * t * t / (2 * TUNE.ramp), v: v * t / TUNE.ramp } : { d: v * (t - TUNE.ramp / 2), v };
const carAt = (v, t, tb) => {
  if (tb == null || t < tb) return { ...free(v, t), on: true };
  const s = free(v, tb), u = Math.min(t - tb, s.v / TUNE.brake);
  return { d: s.d + s.v * u - TUNE.brake * u * u / 2, v: s.v - TUNE.brake * u, on: false };
};
const timeFor = (v, d) => d / v + TUNE.ramp / 2;
/* Where each hint stands, in meters before the last spot where braking still saves you. So the meaning stays the same at any speed:
   whoever brakes as the cracks reach the car stops just short of the edge. The first range is for the three learning rounds */
const HINTS = { sign: [[95, 115], [65, 140]], rail: [[55, 68], [35, 90]], gravel: [[28, 36], [18, 50]], cracks: [[4, 9], [1, 14]], gulls: [null, [40, 110]] };
const TIPS = ['Cracks in the road mean brake!', 'The same hints, but faster', 'No more tips on the road. Cracks still mean brake', 'From now on, some hints can be missing', 'Careful. From now on, a hint can lie'];
function makeRound(n, seed) {
  const next = dice(seed), rnd = between(next), early = n <= TUNE.learn.length, v = speedOf(n), edge = rnd(TUNE.near, early ? TUNE.farEarly : TUNE.far), last = edge - stopLen(v);
  const all = early ? ['sign', 'rail', 'gravel', 'cracks'] : ['sign', 'rail', 'gravel', 'gulls', 'cracks'];
  if (!early) for (let gone = next() < .5 ? 1 : 2; gone; gone--) all.splice(Math.floor(next() * all.length), 1);
  const hints = all.map((kind) => ({ kind, d: Math.max(6, last - rnd(...HINTS[kind][early ? 0 : 1])) }));
  if (n > 4 && next() < .4 && edge > 280) hints.push({ kind: ['cracks', 'gravel', 'rail'][Math.floor(next() * 3)], d: rnd(80, edge - 170), fake: true }); // a hint that lies
  if (n > 2) for (let i = 0; i < 2; i++) hints.push({ kind: 'sheep', d: rnd(60, edge - 12) });
  // how far ahead of the car the fog ends. In the first rounds the edge itself shows up just in time
  const sight = stopLen(v) + ([15, 10, 6][n - 1] ?? 4);
  return { n, seed, v, edge, last, hints, sight, tip: TIPS[n - 1] || '', rnd };
}
// how long before (or, below zero, after) the last possible moment a car braked, in seconds
const spare = (r, tb) => timeFor(r.v, r.last) - tb;
// where a car ends up: metres left before the edge, or null when it goes over. tb is when it braked, in seconds, or null for never
const gapOf = (r, tb) => { if (tb == null) return null; const s = free(r.v, tb), gap = r.edge - s.d - stopLen(s.v); return gap > 0 ? gap : null; };
const DRIVERS = [
  { name: 'Carol', says: 'Careful. Brakes early and scares easily.', gap: 21, over: .04, scare: .8, react: .5 },
  { name: 'Eddie', says: 'Steady. Waits to see what you do.', gap: 11, over: .11, scare: .5, react: .38 },
  { name: 'Nate', says: 'Fearless. Almost never brakes first.', gap: 6, over: .26, scare: .22, react: .28 },
];
// the bots that can take a seat among real players: the three drivers and two more
const BOTS = [...DRIVERS, { name: 'Rosa', gap: 8, over: .13, scare: .35, react: .34 }, { name: 'Hank', gap: 15, over: .07, scare: .65, react: .45 }];
const luck = between(Math.random);
const planFor = (r, who) => timeFor(r.v, r.edge - (Math.random() < who.over ? -luck(1, 8) : who.gap * Math.exp(luck(-.8, .8))) - stopLen(r.v));

// when a bot means to brake. Without cracks to go by it's less sure, and a hint that lies can fool it
function botPlan(r, who) {
  const fake = r.hints.find((h) => h.fake), sure = r.hints.some((h) => h.kind === 'cracks' && !h.fake);
  if (fake && Math.random() < who.scare * (fake.kind === 'cracks' ? .8 : .3)) return timeFor(r.v, fake.d + r.v * luck(.1, .7));
  const gap = Math.random() < who.over * (sure ? 1 : 1.7) ? -luck(.5, 9) : who.gap * Math.exp(luck(-1, .8)) * (sure ? 1 : luck(.6, 2.2));
  return timeFor(r.v, r.last - gap);
}
export { BOTS, botPlan, spare, TUNE, HINTS, DRIVERS, newSeed, makeRound, gapOf, planFor, timeFor, stopLen, speedOf, free, carAt, luck };
