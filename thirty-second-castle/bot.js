/* The computer player: how it builds and how it aims. Also used to test the rules. */
const STEADY = (kind, a) => { const p = KINDS[kind].parts; return p.length > 1 || p[0].length === 3 ? 0 : a; };
/* Steps of a build: [kind, how far from the king, turned by 90 degrees or not] */
/* How many pieces it gets done: about what a person manages in that time */
const botPace = (seconds) => Math.round(seconds * 0.4);
function* botPlan(pile, rnd) {
  const left = [...pile], take = (...want) => { for (const k of want) { const i = left.indexOf(k); if (i >= 0) return left.splice(i, 1)[0]; } return null; };
  const side = rnd() < 0.5 ? 1 : -1, R = Math.PI / 2;
  yield [take('table'), 0, 0];
  for (const d of [1, -1]) { const k = take('fridge', 'arcade', 'clock', 'piano', 'sofa', 'block'); yield [k, d * (1.5 + KINDS[k].parts[0][2] + rnd() * 0.15), 0]; }
  for (const d of [side, -side]) yield [take('block', 'brick'), d * (0.35 + rnd() * 0.4), 0];
  yield [take('plank'), rnd() * 0.4 - 0.2, 0];
  for (const d of [side, -side, 0]) yield [take('brick'), d * (0.9 + rnd() * 0.3), 0];
  for (const k of ['tub', 'sofa', 'piano', 'tv', 'barrel', 'cow']) if (left.includes(k) && rnd() < 0.55) yield [take(k), (rnd() < 0.5 ? 1 : -1) * (0.3 + rnd() * 2.4), rnd() < 0.15 ? STEADY(k, R) : 0];
}
/* Looks for the throw that gets closest to the king, then misses by about as much as a person would */
function botAim(field, owner, kind, wind, skill, rnd) {
  const k = field.kings[1 - owner].body.getPosition(), v0 = RULES.fast - rnd() * 6, aimY = k.y + 0.2 + rnd() * 1.6;
  let best = null, d0 = Infinity;
  for (let v = v0; v >= 9 && d0 > 0.5; v -= 1.5) for (let a = 0.05; a < 1.45; a += 0.02) for (let t = 0.4; t < 4; t += 0.04) {
    const p = flight(owner, v, a, wind, t), d = Math.hypot(p.x - k.x, p.y - aimY);
    if (d < d0) { d0 = d; best = { v, a }; }
    if (p.y < 0) break;
  }
  const g = () => rnd() + rnd() + rnd() - 1.5;
  return { kind, v: Math.max(RULES.slow, Math.min(RULES.fast, best.v * (1 + g() * skill * 0.09))), a: Math.max(0, Math.min(1.5, best.a + g() * skill * 0.1)) };
}
const botPick = (ammo, rnd) => { const heavy = ['piano', 'tub', 'block', 'arcade', 'fridge', 'brick', 'clock', 'table']; for (const k of heavy) if (ammo.includes(k) && rnd() < 0.75) return k; return ammo[0] || 'turnip'; };
