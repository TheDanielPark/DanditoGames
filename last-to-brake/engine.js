/* ---------- engine: every position comes straight from the clock, so a stop is exact to the millimetre ---------- */
const TUNE = { speed: 29, faster: 1.6, top: 40, ramp: 1.6, brake: 31, near: 165, far: 480, wins: 3 };
// every draw of a round comes from its seed, so two phones build the same road
const dice = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (next) => (a, b) => a + next() * (b - a);
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const speedOf = (round) => Math.min(TUNE.top, TUNE.speed + TUNE.faster * (round - 1));
const stopLen = (v) => v * v / (2 * TUNE.brake);
const free = (v, t) => t <= 0 ? { d: 0, v: 0 } : t < TUNE.ramp ? { d: v * t * t / (2 * TUNE.ramp), v: v * t / TUNE.ramp } : { d: v * (t - TUNE.ramp / 2), v };
const carAt = (v, t, tb) => {
  if (tb == null || t < tb) return { ...free(v, t), on: true };
  const s = free(v, tb), u = Math.min(t - tb, s.v / TUNE.brake);
  return { d: s.d + s.v * u - TUNE.brake * u * u / 2, v: s.v - TUNE.brake * u, on: false };
};
const timeFor = (v, d) => d / v + TUNE.ramp / 2;
// how far before the edge each true hint may stand
const HINTS = { sign: [70, 145], gulls: [50, 115], rail: [34, 84], gravel: [28, 66], crack: [24, 52] };
function makeRound(n, seed) {
  const next = dice(seed), rnd = between(next), edge = rnd(TUNE.near, TUNE.far), names = Object.keys(HINTS);
  for (let i = names.length - 1; i; i--) { const j = Math.floor(next() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const hints = names.slice(0, next() < .5 ? 2 : 3).map((kind) => ({ kind, d: edge - rnd(...HINTS[kind]) }));
  if (next() < .35 && edge > 280) hints.push({ kind: names[4], d: rnd(80, edge - 170) }); // a hint that lies
  for (let i = 0; i < 2; i++) hints.push({ kind: 'sheep', d: rnd(60, edge - 12) });
  return { n, seed, v: speedOf(n), edge, hints, rnd };
}
// where a car ends up: metres left before the edge, or null when it goes over. tb is when it braked, in seconds, or null for never
const gapOf = (r, tb) => { if (tb == null) return null; const s = free(r.v, tb), gap = r.edge - s.d - stopLen(s.v); return gap > 0 ? gap : null; };
const DRIVERS = [
  { name: 'Carol', says: 'Careful. Brakes early and scares easily.', gap: 21, over: .04, scare: .8, react: .5 },
  { name: 'Eddie', says: 'Steady. Waits to see what you do.', gap: 11, over: .11, scare: .5, react: .38 },
  { name: 'Nate', says: 'Fearless. Almost never brakes first.', gap: 6, over: .26, scare: .22, react: .28 },
];
const luck = between(Math.random);
const planFor = (r, who) => timeFor(r.v, r.edge - (Math.random() < who.over ? -luck(1, 8) : who.gap * Math.exp(luck(-.8, .8))) - stopLen(r.v));

export { TUNE, HINTS, DRIVERS, newSeed, makeRound, gapOf, planFor, timeFor, stopLen, speedOf, free, carAt, luck };
