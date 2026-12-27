/* Nobody's Home: the rules and every number worth tuning. No page code, so it can be simulated on its own. */
const RULES = {
  safeTurns: 3,        // the first turns can't go wrong
  first: 0.92,         // how likely a turn is safe right after that
  step: 0.03,          // how much worse it gets with every level
  floor: 1 / 3,        // and the worst it ever gets: one safe way out of three
};
/* The chance that the way you pick is safe, leaving this level */
const safeChance = (level) => (level <= RULES.safeTurns ? 1 : Math.max(RULES.floor, RULES.first - RULES.step * (level - RULES.safeTurns - 1)));
/* Getting caught halves the levels, rounded down */
const caughtLevel = (level) => Math.max(1, Math.floor(level / 2));

/* name, points, how common, place on the picture sheet. Points only break ties between runs on the same level. */
const LOOT = [
  ['Silver candlestick', 10, 22, 0], ['Handful of old coins', 15, 20, 5], ['Jeweled goblet', 25, 16, 1],
  ['Gold pocket watch', 40, 12, 2], ['Pearl necklace', 60, 9, 3], ['Ruby ring', 100, 5.5, 4],
  ['Music box of jewels', 180, 2.6, 6], ['Golden idol', 350, 1, 8], ['The lost crown', 1000, 0.22, 7],
].map(([name, points, weight, pic]) => ({ name, points, weight, pic }));
const SCARES = ['lamp', 'vase', 'rat', 'lightning', 'door', 'portrait', 'torch', 'ball'];

const roll = Math.random, anyOf = (a) => a[Math.floor(roll() * a.length)];
const mix = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function findOne() {
  let r = roll() * LOOT.reduce((s, l) => s + l.weight, 0);
  return LOOT.find((l) => (r -= l.weight) < 0) || LOOT[0];
}
/* The safe halls always hold something. After that a hall can be empty, or hold two. */
const lootAt = (level) => {
  const r = roll(), n = level <= RULES.safeTurns + 1 ? 1 : r < 0.14 ? 0 : r < 0.3 ? 2 : 1;
  return Array.from({ length: n }, findOne);
};
/* The ways on from a level, settled before you choose. Every way has the same chance of being safe,
   and at least one of them always is. */
function fork(level, lastScare = '') {
  const p = safeChance(level);
  const ways = p < 0.5 || roll() < 0.45 ? ['left', 'straight', 'right'] : anyOf([['left', 'right'], ['left', 'straight'], ['straight', 'right']]);
  const exact = ways.length * p + 1e-9, safe = Math.floor(exact) + (roll() < exact % 1 ? 1 : 0);
  const good = mix(ways).slice(0, safe), scares = mix(SCARES.filter((s) => s !== lastScare)), out = {};
  ways.forEach((w, i) => { out[w] = { ghost: !good.includes(w), loot: lootAt(level + 1), scare: roll() < (level < 2 ? 0.35 : 0.62) ? scares[i] : '' }; });
  return out;
}
const firstHall = () => ({ loot: lootAt(1), scare: '', ghost: false });
if (typeof module !== 'undefined') module.exports = { RULES, safeChance, caughtLevel, fork, lootAt, LOOT };
