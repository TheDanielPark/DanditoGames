/* Too Close: the rules, with no picture. Meters and seconds. The player starts at z = 0 and the animal stands at z = start */
export const TUNE = {
  speed: 1.9, side: 1.7, back: 1.3, lane: 4, nearest: 1.3, // how you move
  film: 3, points: 9000, eye: 1.5, moment: 2, blur: 0.5, grass: 0.6,
  react: 0.3, // seconds after its head is up before it really sees you
  seen: 0.55, calm: 0.075, smell: 0.2, shutter: 0.07,
};
/* value: what a photo is worth; graze/look: seconds with its head down/up; tell: seconds of warning before it looks; fake: how often it looks again at once */
export const ANIMALS = [
  { id: 'goose', name: 'Goose', place: 'The city park', start: 15, value: 1, graze: [3, 5], look: [1.4, 2.2], tell: 1, fake: 0, sense: 0.62, time: 50, leaves: 0, grass: 1, wind: 0, news: 'Creep closer while its head is down. Freeze when it looks up.' },
  { id: 'moose', name: 'Moose', place: 'Birch woods', start: 24, value: 1.3, graze: [2.8, 4.8], look: [1.5, 2.4], tell: 0.9, fake: 0, sense: 0.72, time: 55, leaves: 5, grass: 1, wind: 0, news: 'Dry leaves crunch. Step around them.' },
  { id: 'bear', name: 'Bear', place: 'Salmon river', start: 26, value: 1.6, graze: [2.6, 4.6], look: [1.5, 2.6], tell: 0.85, fake: 0.1, sense: 0.8, time: 55, leaves: 3, grass: 2, wind: 1, news: 'The wind carries your smell. Keep the green trail off the bear.' },
  { id: 'croc', name: 'Crocodile', place: 'The mangroves', start: 22, value: 1.9, graze: [2.6, 5], look: [1.8, 3.2], tell: 0.65, fake: 0.15, sense: 0.88, time: 55, leaves: 5, grass: 2, wind: 0.6, news: 'It hardly moves. Watch its eyes.' },
  { id: 'tiger', name: 'Tiger', place: 'Bamboo forest', start: 28, value: 2.2, graze: [2.3, 4.2], look: [1.4, 2.6], tell: 0.65, fake: 0.3, sense: 0.92, time: 55, leaves: 6, grass: 3, wind: 0.8, news: 'It pretends to look away. Wait a little longer.' },
  { id: 'polar', name: 'Polar bear', place: 'Sea ice', start: 30, value: 2.5, graze: [2.3, 4], look: [1.4, 2.6], tell: 0.6, fake: 0.25, sense: 0.98, time: 55, leaves: 8, grass: 1, wind: 1.3, news: 'Cracked ice is loud, and there’s nowhere to hide.' },
  { id: 'bigfoot', name: 'Bigfoot', place: 'The old redwoods', start: 30, value: 3, graze: [2.1, 3.8], look: [1.3, 2.6], tell: 0.55, fake: 0.35, sense: 1, time: 50, leaves: 7, grass: 3, wind: 1, news: 'Nobody will believe you without a photo.' },
  { id: 'nessie', name: 'Loch monster', place: 'The loch', start: 28, value: 3.4, graze: [2, 3.6], look: [1.4, 2.8], tell: 0.5, fake: 0.35, sense: 1.05, time: 50, leaves: 7, grass: 2, wind: 1.3, news: 'Everyone else’s photo of it was blurry.' },
  { id: 'mothman', name: 'Mothman', place: 'The old bridge road', start: 30, value: 3.9, graze: [1.9, 3.4], look: [1.3, 2.6], tell: 0.45, fake: 0.4, sense: 1.1, time: 48, leaves: 8, grass: 2, wind: 1.3, news: 'The red eyes are the bad sign.' },
  { id: 'dragon', name: 'Dragon', place: 'Inside the volcano', start: 30, value: 4.5, graze: [1.8, 3.2], look: [1.4, 2.8], tell: 0.45, fake: 0.4, sense: 1.15, time: 48, leaves: 9, grass: 2, wind: 1.5, news: 'This isn’t supposed to exist. Get closer.' },
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Game {
  constructor({ seed = (Math.random() * 1e9) | 0, from = 0 } = {}) {
    this.seed = seed; this.score = 0; this.events = []; this.over = false; this.shots = []; this.go(from);
  }
  rnd() { let t = (this.seed = (this.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range([a, b]) { return a + (b - a) * this.rnd(); }
  say(type, more) { this.events.push({ type, ...more }); }
  /* The next animal. After the tenth they come back in any order, warier and worth more */
  go(n) {
    const again = Math.max(0, n - ANIMALS.length + 1);
    let k = n; if (again) do k = (this.rnd() * ANIMALS.length) | 0; while (k === this.kindNo);
    this.kindNo = k; const a = ANIMALS[k], A = (this.a = { ...a });
    if (again) Object.assign(A, { value: Math.max(4, a.value) + again * 0.3, sense: 1.15 + again * 0.1, fake: 0.4, tell: Math.max(0.35, a.tell * 0.75), leaves: Math.max(7, a.leaves), wind: Math.max(1.2, a.wind), graze: [1.8, 3.2], time: 46, news: 'It remembers you.' });
    this.n = n; this.x = 0; this.z = 0; this.vx = this.vz = 0; this.push = { x: 0, y: 0 }; this.ax = 0; this.az = A.start;
    this.alarm = 0; this.film = TUNE.film; this.best = null; this.left = A.time; this.t = 0; this.done = false; this.warned = false; this.hidden = false; this.leaf = false; this.smelt = false;
    this.mode = 'graze'; this.lift = 0; this.clock = this.range(A.graze) + 0.6; this.act = 0; this.actAt = 9 + this.rnd() * 7; this.looked = 0;
    this.wind = (this.rnd() < 0.5 ? -1 : 1) * (0.7 + this.rnd() * 0.3); this.windTo = this.wind; this.windAt = 7 + this.rnd() * 5;
    this.spots = []; // dry leaves and tall grass, with a way around each
    const put = (kind, count) => { for (let i = 0; i < count; i++) for (let tries = 0; tries < 30; tries++) {
      const s = { kind, x: kind === 'leaves' ? (this.rnd() * 2 - 1) * 3.1 : (this.rnd() < 0.5 ? -1 : 1) * (1.5 + this.rnd() * 1.5), z: 2.6 + (kind === 'leaves' ? this.rnd() : (i + 0.3 + this.rnd() * 0.5) / count) * (A.start - 5.5), r: kind === 'leaves' ? 0.75 + this.rnd() * 0.65 : 1.05, seed: this.rnd() };
      if (this.spots.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > o.r + s.r + 0.55)) { this.spots.push(s); break; }
    } };
    put('grass', A.grass); put('leaves', A.leaves);
    this.say('animal', { n });
  }
  get dist() { return Math.hypot(this.ax - this.x, this.az - this.z); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get near() { return 1 - this.dist / (this.dist + 4); } // 0.12 at 30 m, 0.5 at 4 m, 0.75 at 1.3 m
  get watching() { return this.mode === 'look' && this.clockUp > TUNE.react; }
  /* How far the animal is off the line your smell drifts along; under 1 and it smells you */
  offSmell(x = this.x, z = this.z, w = this.wind) {
    if (!this.a.wind) return 9;
    const dx = this.ax - x, dz = this.az - z, along = dx * Math.sin(w) + dz * Math.cos(w);
    return along < 0 ? 9 : Math.abs(dx * Math.cos(w) - dz * Math.sin(w)) / (0.75 + along * 0.05);
  }
  step(dt) {
    if (this.done || this.over) return;
    const A = this.a, T = TUNE; this.t += dt; this.left -= dt;
    /* you */
    const p = Math.hypot(this.push.x, this.push.y), k = p > 1 ? 1 / p : 1, ease = Math.min(1, dt * (p > 0.05 ? 7 : 14));
    this.vx += (this.push.x * k * T.side - this.vx) * ease; this.vz += (this.push.y * k * (this.push.y > 0 ? T.speed : T.back) - this.vz) * ease;
    this.x = clamp(this.x + this.vx * dt, -T.lane, T.lane); this.z = Math.max(-2, this.z + this.vz * dt);
    const d0 = this.dist; if (d0 < T.nearest) { const s = T.nearest / d0; this.x = this.ax - (this.ax - this.x) * s; this.z = this.az - (this.az - this.z) * s; }
    const v = this.speed, c = this.near, at = (kind) => this.spots.some((s) => s.kind === kind && Math.hypot(s.x - this.x, s.z - this.z) < s.r);
    this.hidden = at('grass'); this.leaf = at('leaves');
    /* the wind swings round to a new direction now and then */
    if (A.wind) {
      if ((this.windAt -= dt) < 0) { this.windAt = (9 + this.rnd() * 6) / A.wind; const s = this.rnd() < 0.72 ? -Math.sign(this.windTo) : Math.sign(this.windTo); this.windTo = s * (0.06 + this.rnd() * 0.85); this.say('gust'); }
      this.wind += clamp(this.windTo - this.wind, -dt * 0.22, dt * 0.22);
    }
    /* the animal */
    this.clock -= dt; this.act = Math.max(0, this.act - dt); this.actAt -= dt;
    if (this.mode === 'graze' && this.clock < 0) { this.mode = 'tell'; this.clock = A.tell; this.say('tell'); }
    else if (this.mode === 'tell' && this.clock < 0) { this.mode = 'look'; this.clockUp = 0; this.clock = this.range(A.look); if (this.actAt < 0) { this.act = 2.1; this.actAt = 11 + this.rnd() * 7; this.clock = Math.max(this.clock, 2.3); this.say('act'); } this.say('look'); }
    else if (this.mode === 'look' && this.clock < 0) { const fake = this.rnd() < A.fake && !this.faked; this.faked = fake; this.mode = 'graze'; this.clock = fake ? 0.45 : this.range(A.graze); this.say(fake ? 'fake' : 'down'); }
    if (this.mode === 'look') this.clockUp += dt;
    this.lift += ((this.mode === 'look' ? 1 : this.mode === 'tell' ? 0.22 : 0) - this.lift) * Math.min(1, dt * (this.mode === 'look' ? 11 : 6));
    /* how nervous it is */
    let up = 0; const moving = v > 0.12; this.why = '';
    const add = (n, why) => { if (n > 0) { up += n; if (n > 0.05) this.why = why; } };
    if (this.leaf) add(v * (0.16 + 0.75 * c), 'noise'); else add((v - 1.25) * 1.1 * c, 'noise');
    if (this.watching && moving) add((T.seen + 1.7 * c) * Math.min(1, 0.35 + v / 1.2) * (this.hidden ? 0.12 : 1), 'seen');
    this.smelt = this.offSmell() < 1; if (this.smelt) add(T.smell * (0.35 + 1.6 * c), 'smell');
    add((c - 0.5) * (this.mode === 'look' ? 0.75 : 0.3) * (this.hidden ? 0.5 : 1), 'near'); // closer than 4 m, just being there is too much
    this.alarm = Math.max(0, this.alarm + (up ? up * A.sense : -T.calm * (this.mode === 'look' ? 0.5 : 1.3)) * dt);
    if (this.alarm > 0.35 && this.mode === 'graze' && up > 0.12 && this.clock > 0.35) this.clock = 0.35; // it heard something
    if (this.alarm > 0.66 && !this.warned) { this.warned = true; this.say('warn'); } else if (this.alarm < 0.4) this.warned = false;
    if (this.alarm >= 1) { this.over = true; this.say('charge', { why: this.why, lost: this.best }); return; }
    if (this.left <= 0) { this.say('dark'); this.leave(true); }
  }
  worth() {
    const T = TUNE, d = this.dist, tags = []; let p = (T.points / (d + 2) ** 1.5) * this.a.value;
    if (this.act > 0.15 && this.lift > 0.6) { p *= T.moment; tags.push('moment'); } else if (this.lift > 0.75) { p *= T.eye; tags.push('eye'); }
    if (this.speed > 0.45) { p *= T.blur; tags.push('blur'); }
    if (this.hidden && d > 2) { p *= T.grass; tags.push('grass'); }
    return { points: Math.round(p / 5) * 5, d, tags };
  }
  shoot() {
    if (this.done || this.over || !this.film) return null;
    const shot = { ...this.worth(), id: this.a.id, n: this.n }; this.film--;
    shot.better = !this.best || shot.points > this.best.points; if (shot.better) this.best = shot;
    this.alarm += (TUNE.shutter + 0.16 * this.near) * this.a.sense;
    if (this.mode === 'graze') this.clock = Math.min(this.clock, 0.5); // it heard the click
    this.say('shot', { shot }); return shot;
  }
  leave(dark) {
    if (this.done || this.over || (!this.best && !dark)) return false;
    this.done = true; if (this.best) { this.score += this.best.points; this.shots.push(this.best); }
    this.say('left', { shot: this.best, dark }); return true;
  }
  next() { this.go(this.n + 1); }
}
