/* Order Up: what can be cooked, and what happens on each night. Everything here follows from the seed and who is playing,
   so every phone works out the same orders and the same trouble without sending them. */
const TUNE = {
  load: [.058, .072, .08, .086, .091, .095, .1], // things each cook has to make a second, by night
  wait: [24, 22, 21, 20, 19, 19, 18],               // an order's patience in seconds: this, plus the next line for each thing on it
  each: [12, 11, 10.5, 10, 9.5, 9.5, 9],
  length: [62, 74, 80, 84, 86, 90, 96],             // orders keep coming for this long
  grill: { flip: 2.2, char: 7, rare: 1.3, medium: 3.1, well: 5, burnt: 7.4 },
  fryer: { golden: 1.5, crispy: 2.9, burnt: 4.6 },
  prep: { sliced: 5, diced: 10, mush: 15 },
  stove: { turns: 3, most: 3 },
  oven: { done: 3, burnt: 8 },
  bar: { rate: .42, small: [.4, .56], large: [.82, .97] },
  rat: 6, notice: 3, freeze: 3.5, fire: 14, fireMost: 14, dark: 25, counter: 4
};
const TOPS = ['Mushroom', 'Olive', 'Pepperoni', 'Pepper'], PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const STATIONS = [
  { id: 'grill', name: 'Grill', kinds: ['steak', 'burger', 'salmon'], ways: ['Rare', 'Medium', 'Well done'], how: 'Tap food to start, tap it to flip, tap again to take it off' },
  { id: 'fryer', name: 'Fryer', kinds: ['fries', 'onion rings', 'shrimp'], ways: ['Golden', 'Extra crispy'], how: 'Fill the basket, then hold it down in the oil' },
  { id: 'prep', name: 'Chopping', kinds: ['tomato', 'cucumber', 'onion'], ways: ['Sliced', 'Diced'], how: 'Pick something and tap it to chop' },
  { id: 'stove', name: 'Stove', kinds: ['soup', 'curry', 'noodles'], ways: ['Mild', 'Hot', 'Flaming'], how: 'Fill the pot, add 1 to 3 chilies, and stir in circles' },
  { id: 'oven', name: 'Pizza', kinds: PAIRS.map((p) => p.map((i) => TOPS[i].toLowerCase()).join(' and ')), ways: ['Pizza'], how: 'Two toppings, tap the pizza to bake, tap it again when done' },
  { id: 'bar', name: 'Drinks', kinds: ['cola', 'lemonade', 'berry soda'], ways: ['Small', 'Large'], how: 'Hold a tap to pour, and let go at the line' },
];
// a dish is one number: station, kind and way
const dish = (s, k, v) => s * 100 + k * 10 + v, parts = (c) => [Math.floor(c / 100), Math.floor(c / 10) % 10, c % 10];
const isDish = (c) => { if (!Number.isInteger(c) || c < 0) return false; const [s, k, v] = parts(c), S = STATIONS[s]; return !!S && k < S.kinds.length && v < S.ways.length; };
const dishName = (c) => { const [s, k, v] = parts(c), S = STATIONS[s]; if (s !== 4) return `${S.ways[v]} ${S.kinds[k]}`; const [a, b] = PAIRS[k].map((i) => TOPS[i]); return `${a} and ${b.toLowerCase()} pizza`; };

const NIGHTS = [
  ['Monday', 'Soft opening', 'One station each. Read your orders out loud, and listen for yours.'],
  ['Tuesday', 'Full menu', 'Bigger orders tonight.'],
  ['Wednesday', 'The rat', 'Something is living behind the fridge. Tap it three times, or it takes your food.'],
  ['Thursday', 'Bad wiring', 'When the lights go out, only one of you can see the fuse box.'],
  ['Friday', 'Grease fire', 'When it catches fire, everyone has to put it out.'],
  ['Saturday', 'Inspection', 'When the inspector looks in, nobody touches anything. And halfway through, you swap stations.'],
  ['Sunday', 'The critic', 'Everything goes wrong at once, and the last order is for the critic.'],
];
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (list, rnd) => { const a = [...list]; for (let i = a.length; i-- > 1;) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* seats: the ones who play, like [0, 1, 4]. week 1 is the first. night 1 to 7 */
function makePlan(seed, week, night, seats, tries = 0) {
  const n = seats.length, d = night - 1, rnd = dice(seed + week * 1009 + night * 7919 + n * 31 + tries * 104729);
  const per = (week === 1 && night === 1) || n > 3 ? 1 : 2, order = mix([0, 1, 2, 3, 4, 5], dice(seed));
  // everyone moves on to another station each night
  const posts = Object.fromEntries(seats.map((s, i) => [s, Array.from({ length: per }, (_, j) => order[((d + week - 1) * per + i * per + j) % 6])]));
  const swapped = Object.fromEntries(seats.map((s, i) => [s, posts[seats[(i + 1) % n]]]));
  const hard = Math.min(1.5, 1 + (week - 1) * .1), length = TUNE.length[d], load = TUNE.load[d] * hard * (per === 2 ? .94 : 1);
  const all = night >= 7 || week > 1, troubles = [], swapAt = night === 6 || night === 7 ? length * .52 : Infinity;
  const trouble = (kind, part) => troubles.push({ id: troubles.length, kind, at: Math.round(length * part * 10) / 10, seats: kind === 'rat' ? mix(seats, rnd).slice(0, 3) : [seats[Math.floor(rnd() * n)]] });
  if (night === 3) { trouble('rat', .22); trouble('rat', .62); }
  else if (night === 4) { trouble('dark', .2); trouble('rat', .48); trouble('dark', .74); }
  else if (night === 5) { trouble('fire', .25); trouble('rat', .5); trouble('fire', .78); }
  else if (night === 6) { trouble('look', .2); trouble('rat', .36); trouble('look', .76); }
  else if (night === 7) { trouble('dark', .14); trouble('rat', .3); trouble('fire', .42); trouble('look', .66); trouble('dark', .84); }
  else if (all) { const kinds = mix(['rat', 'dark', 'fire', 'look'], rnd); trouble(kinds[0], .25); trouble(kinds[1], .5); trouble(kinds[2], .78); }

  const tickets = [], used = [0, 0, 0, 0, 0, 0], sizes = week > 1 ? [2, 2, 3] : [[1], [1, 2], [1, 2, 2], [1, 2, 2], [2, 2, 3], [1, 2, 3], [2, 2, 3]][d];
  const add = (seat, at, size, critic) => {
    const now = at >= swapAt - 4 ? swapped : posts, free = seats.filter((s) => s !== seat).flatMap((s) => now[s]), items = [];
    while (items.length < size && free.length) { // the station that has had the least to do comes first
      let best = 0, low = Infinity; free.forEach((s, i) => { const v = used[s] + rnd() * 1.4; if (v < low) { low = v; best = i; } });
      const [s] = free.splice(best, 1); used[s]++;
      items.push(dish(s, Math.floor(rnd() * STATIONS[s].kinds.length), Math.floor(rnd() * STATIONS[s].ways.length)));
    }
    tickets.push({ id: tickets.length, seat, at, items, critic, table: 1 + Math.floor(rnd() * 24), wait: (TUNE.wait[d] + TUNE.each[d] * items.length) * (critic ? 1.25 : 1) / Math.sqrt(hard) });
  };
  mix(seats, rnd).forEach((seat, i) => {
    for (let at = 1 + i * Math.min(2.5, 9 / n); at < length;) {
      let size = sizes[Math.floor(rnd() * sizes.length)]; size = Math.min(size, (n - 1) * per);
      add(seat, Math.round(at * 10) / 10, size, false); at += size / load * (.85 + rnd() * .3);
    }
    if (night === 7) add(seat, length + 4, Math.min(3, (n - 1) * per), true);
  });
  return { n, per, posts, swapped, swapAt, tickets, troubles, hearts: Math.max(3, Math.ceil(tickets.length * .2)), length, total: tickets.length };
}
const postsAt = (plan, seat, t) => (t >= plan.swapAt ? plan.swapped : plan.posts)[seat] || [];

/* One cook's own orders. got holds which things have come, by their place on the order */
class Rail {
  constructor(plan, seat, old) { this.plan = plan; this.seat = seat; this.list = plan.tickets.filter((t) => t.seat === seat); this.st = {}; this.served = this.missed = this.tips = 0; if (old) Object.assign(this, old); }
  get keep() { return { st: this.st, served: this.served, missed: this.missed, tips: this.tips }; }
  get done() { return this.list.every((t) => this.st[t.id]?.end); }
  left(t, now) { return t.at + t.wait - now; }
  open(now) { return this.list.filter((t) => now >= t.at && !this.st[t.id]?.end); }
  tick(now, spare) { // what happened since the last look: orders that came in, and people who walked out
    const news = [];
    for (const t of this.open(now)) {
      if (!this.st[t.id]) { this.st[t.id] = { got: [] }; news.push(['new', t]); }
      if (this.left(t, now) <= 0) { this.st[t.id].end = 'left'; this.missed += t.critic ? 2 : 1; news.push(['left', t]); }
    }
    return news;
  }
  full(t) { return this.st[t.id]?.got.length === t.items.length; }
  need(code, now) { return this.open(now).filter((t) => this.st[t.id] && t.items.some((c, i) => c === code && !this.st[t.id].got.includes(i))).sort((a, b) => this.left(a, now) - this.left(b, now))[0]; }
  take(code, now) { const t = this.need(code, now); if (!t) return null; const s = this.st[t.id]; s.got.push(t.items.findIndex((c, i) => c === code && !s.got.includes(i))); return t; }
  serve(id, now) { const t = this.list.find((t) => t.id === id), s = this.st[id]; if (!t || !s || s.end || !this.full(t)) return 0; s.end = 'ok'; this.served++; const tip = (4 * t.items.length + Math.round(8 * Math.max(0, this.left(t, now) / t.wait))) * (t.critic ? 3 : 1); this.tips += tip; return tip; }
}
if (typeof module !== 'undefined') module.exports = { TUNE, STATIONS, NIGHTS, makePlan, postsAt, Rail, dishName, parts, isDish };
