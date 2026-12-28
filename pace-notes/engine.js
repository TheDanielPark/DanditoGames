/* Pace Notes: the stage and the car, with no drawing. Everything that decides how hard the game is sits in TUNE.
   Metres, seconds, radians. Heading 0 looks along -z, and a right turn is positive. */
export const TUNE = {
  // the driver's pace: the car works the pedals by itself, faster and faster
  pace: (t) => 13.5 + 29 * (1 - Math.exp(-t / 105)) + t * 0.012, // top speed in m/s after t seconds
  grip: (t) => 4.4 + 7.4 * (1 - Math.exp(-t / 120)) + t * 0.004, // how hard it corners, in m/s2
  steady: (t) => 0.1 + 0.55 * Math.exp(-t / 40), // how much the car straightens itself, a little help early on
  brake: 8.5, push: 5.2,
  half: (s) => 3.7 - 0.75 * Math.min(1, s / 6000), // half the road's width
  verge: 1.75, // grass beside the road: past it are the trees
  wear: 30, // percent of the car lost per second with a side fully on the grass
  maxK: 0.098, bend: 2, // the steering: curvature = maxK * wheel^bend
  hands: 3.4, // full turns of the wheel's range per second
};
/* Corners by rally grade: 1 is slow and tight, 6 is nearly flat out, 0 is a hairpin */
export const RADIUS = [12.5, 21, 32, 50, 78, 118, 175];
const ANGLE = [[2.2, 2.75], [1.2, 1.9], [0.95, 1.7], [0.65, 1.4], [0.45, 1.15], [0.35, 0.9], [0.28, 0.65]];
const LIMIT = 1.42; // the road never points further than this from straight ahead, so it can't cross itself
export const wheelFor = (k) => Math.sign(k) * Math.pow(Math.min(1, Math.abs(k) / TUNE.maxK), 1 / TUNE.bend);

export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export { smooth };

/* Smooth noise over the ground, about -1 to 1 */
export function noiseField(seed) {
  const r = random(seed), p = new Uint8Array(512), g = new Float32Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) { p[i + 256] = p[i]; g[i] = g[i + 256] = r() * 2 - 1; }
  return (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, X = xi & 255, Z = zi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = g[p[X] + Z], b = g[p[X + 1] + Z], c = g[p[X] + Z + 1], d = g[p[X + 1] + Z + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

export class Stage {
  constructor(seed) {
    this.seed = seed;
    this.rnd = random(seed);
    this.noise = noiseField(seed ^ 0x5bd1);
    this.x = []; this.z = []; this.h = []; this.k = []; this.y = []; this.w = [];
    this.notes = []; this.fords = [];
    this.at = { x: 0, z: 0, h: 0, y: 0, g: 0 };
    this.last = 0; this.sinceFord = 0; this.sinceCrest = 0;
    this.at.y = this.hill(0, 0);
    this.straight(150);
  }
  get length() { return this.x.length; }
  /* The big shapes of the land, before the road is cut into it */
  hill(x, z) { return this.noise(x / 420, z / 420) * 26 + this.noise(x / 150 + 40, z / 150) * 8; }
  /* Add one metre of road. lift is a crest or a dip on top of the slope */
  metre(k, lift = 0, level = false) {
    const a = this.at;
    a.h += k; a.x += Math.sin(a.h); a.z -= Math.cos(a.h);
    const want = level ? 0 : Math.max(-0.1, Math.min(0.1, (this.hill(a.x + Math.sin(a.h) * 45, a.z - Math.cos(a.h) * 45) - a.y) / 45));
    a.g += (want - a.g) * (level ? 0.12 : 0.045);
    if (level) a.g *= 0.9;
    a.y += a.g;
    this.x.push(a.x); this.z.push(a.z); this.h.push(a.h); this.k.push(k); this.y.push(a.y + lift); this.w.push(TUNE.half(this.x.length));
  }
  straight(n) { for (let i = 0; i < n; i++) this.metre(0); }
  crest(high, half) { // a hump over which a fast car goes light, or flies
    const s = this.length;
    for (let i = 0; i < half * 2; i++) this.metre(0, high * (0.5 - 0.5 * Math.cos((Math.PI * i) / half)));
    return s;
  }
  ford() {
    for (let i = 0; i < 22; i++) this.metre(0, 0, true);
    const s = this.length, deep = 0.5;
    for (let i = 0; i < 34; i++) this.metre(0, -deep * smooth(0, 10, i) * (1 - smooth(23, 33, i)), true);
    const mid = s + 16;
    this.fords.push({ s: mid, from: s + 6, to: s + 27, x: this.x[mid], z: this.z[mid], h: this.h[mid], y: this.y[mid] + 0.16 });
    this.notes.push({ s: s + 5, end: s + 28, kind: 'water', mods: [] });
    this.sinceFord = 0;
    for (let i = 0; i < 14; i++) this.metre(0, 0, true);
  }
  corner() {
    const r = this.rnd, s = this.length, hard = Math.min(1, s / 5200);
    // early corners are gentle, tight ones come in bit by bit
    const odds = s < 420 ? [0, 0, 0, 0, 2, 4, 3] : s < 1100 ? [0, 0, 1, 3, 4, 3, 2] : [0.5 + hard, 1 + hard, 2 + hard, 3, 3, 2.5, 2];
    let pick = r() * odds.reduce((a, b) => a + b), grade = 0;
    while ((pick -= odds[grade]) > 0 && grade < 6) grade++;
    const h = this.at.h;
    let dir = r() < 0.5 + h * 0.42 ? -1 : 1;
    if (this.last && r() < 0.35) dir = -this.last;
    if (grade === 0) { if (Math.abs(h) < 0.75) grade = 2; else dir = -Math.sign(h); }
    let [lo, hi] = ANGLE[grade], turn = lo + (hi - lo) * r();
    let room = LIMIT - dir * h;
    if (room < lo) { dir = -dir; room = LIMIT - dir * h; }
    turn = Math.min(turn, room);
    const mods = [], R = RADIUS[grade] * (0.94 + r() * 0.12);
    let R2 = R, g2 = 0;
    if (s > 1300 && grade >= 3 && turn > 0.75 && r() < 0.16 + 0.16 * hard) { g2 = grade - (hard > 0.5 && grade > 3 && r() < 0.4 ? 2 : 1); R2 = RADIUS[g2]; mods.push('tightens'); }
    else if (grade > 1 && turn > (lo + hi) * 0.62) mods.push('long');
    const ease = Math.max(9, Math.min(26, R * 0.32)), half = turn / 2;
    // ease in, hold, ease out: the two eases turn half as much as the same length held
    let t1 = Math.max(0, half - ease / R / 2), t2 = Math.max(0, half - ease / R2 / 2), k = 1;
    const plain = t1 + t2 + ease / R / 2 + ease / R2 / 2;
    if (plain > turn) k = turn / plain;
    const over = s > 700 && grade >= 4 && this.sinceCrest > 260 && r() < 0.2;
    const n1 = Math.round(ease), n2 = Math.round(t1 * R), nt = R2 === R ? 0 : 14, n3 = Math.round(t2 * R2), n = n1 * 2 + n2 + nt + n3;
    const lift = (i) => (over ? 1.15 * (0.5 - 0.5 * Math.cos(2 * Math.PI * Math.min(1, i / Math.min(n, 52)))) : 0);
    if (over) { mods.push('crest'); this.sinceCrest = 0; }
    if (s > 900 && grade <= 4 && grade > 0 && r() < 0.16) mods.push('cut');
    let i = 0;
    const put = (c) => this.metre(c * dir * k, lift(i++));
    for (let j = 0; j < n1; j++) put(smooth(0, n1, j + 0.5) / R);
    for (let j = 0; j < n2; j++) put(1 / R);
    for (let j = 0; j < nt; j++) put(1 / R + (1 / R2 - 1 / R) * ((j + 0.5) / nt));
    for (let j = 0; j < n3; j++) put(1 / R2);
    for (let j = 0; j < n1; j++) put((1 - smooth(0, n1, j + 0.5)) / R2);
    this.notes.push({ s, end: this.length, apex: s + (n >> 1), kind: 'corner', dir, grade, tight: g2, mods, k: dir / Math.min(R, R2) });
    this.last = dir;
  }
  /* Build at least up to `to` metres */
  grow(to) {
    while (this.length < to) {
      const from = this.length, r = this.rnd, hard = Math.min(1, from / 5200);
      this.corner();
      const roll = r();
      if (from > 520 && this.sinceFord > 900 && r() < 0.4) this.ford();
      else if (from > 450 && this.sinceCrest > 420 && r() < 0.42) {
        this.straight(12);
        const big = from > 1500 && r() < 0.45, s = this.crest(big ? 1.9 : 1.25, big ? 20 : 22);
        this.notes.push({ s, end: this.length, kind: big ? 'jump' : 'crest', mods: [] });
        this.sinceCrest = 0;
        this.straight(big ? 34 : 20);
      } else if (roll < 0.22 + 0.33 * hard) this.straight(Math.round(4 + r() * 10));
      else this.straight(Math.round((34 + r() * 105) * (1 - 0.42 * hard)));
      this.sinceFord += this.length - from; this.sinceCrest += this.length - from;
    }
  }
  /* The road at a distance that isn't a whole metre */
  get(s, out = {}) {
    s = Math.max(0, Math.min(this.length - 1.001, s));
    const i = s | 0, f = s - i, m = (a) => a[i] + (a[i + 1] - a[i]) * f;
    out.x = m(this.x); out.z = m(this.z); out.h = m(this.h); out.k = m(this.k); out.y = m(this.y); out.w = m(this.w);
    return out;
  }
}

export class Car {
  constructor(stage) {
    Object.assign(this, { stage, t: 0, s: 6, d: 0, v: 0, wheel: 0, turn: 0, slip: 0, lat: 0, acc: 0, y: 0, vy: 0, air: 0, flying: false, health: 100, off: 0, out: false, thr: 0, top: 0, hit: 0 });
    const p = stage.get(6);
    this.x = p.x; this.z = p.z; this.h = p.h; this.y = p.y;
    this.p = p; this.events = [];
  }
  /* want is the wheel the player asks for, -1 to 1 */
  step(dt, want) {
    const g = this.stage, T = TUNE, p = this.p;
    this.t += dt;
    g.grow(this.s + 700);
    // pedals: as fast as the pace allows, braking in time for what's ahead
    const grip = T.grip(this.t);
    let goal = Math.min(T.pace(this.t), 4 + this.t * 6);
    for (let i = 0; i < 130; i += 3) {
      const k = Math.abs(g.k[(this.s + i) | 0]);
      if (k > 0.002) goal = Math.min(goal, Math.sqrt(grip / k + 2 * T.brake * 0.8 * Math.max(0, i - 3)));
    }
    const gap = goal - this.v, push = T.push * (1 - 0.55 * Math.min(1, this.v / 50));
    const acc = this.flying ? 0 : Math.max(-T.brake, Math.min(push, gap * 3));
    this.acc += (acc - this.acc) * Math.min(1, dt * 9);
    this.v = Math.max(0, this.v + this.acc * dt);
    this.thr = gap > 0.15 ? Math.min(1, 0.35 + gap * 0.4) : gap < -0.8 ? 0 : 0.35;
    this.top = Math.max(this.top, this.v);
    // steering: the hands need time, and past the grip the car runs wide
    const go = T.hands * dt;
    this.wheel += Math.max(-go, Math.min(go, Math.max(-1, Math.min(1, want)) - this.wheel));
    const k = Math.sign(this.wheel) * T.maxK * Math.pow(Math.abs(this.wheel), T.bend), most = grip * 1.5, pull = this.v * this.v * k;
    const lat = this.flying ? 0 : pull / Math.pow(1 + Math.pow(Math.abs(pull) / most, 4), 0.25);
    this.lat += (lat - this.lat) * Math.min(1, dt * 11);
    if (!this.flying) {
      this.h += (this.lat / Math.max(3, this.v)) * dt;
      this.h -= Math.sin(this.h - p.h) * T.steady(this.t) * (1 - Math.min(1, Math.abs(this.wheel) * 3)) * Math.min(1, this.v / 8) * dt;
    }
    const slip = Math.max(-0.2, Math.min(0.2, this.lat * 0.0135 + (lat - this.lat) * 0.012));
    this.slip += (slip - this.slip) * Math.min(1, dt * 5);
    this.x += Math.sin(this.h) * this.v * dt; this.z -= Math.cos(this.h) * this.v * dt;
    // where that is along the road
    for (let n = 0; n < 2; n++) { g.get(this.s, p); this.s += (this.x - p.x) * Math.sin(p.h) - (this.z - p.z) * Math.cos(p.h); }
    g.get(this.s, p);
    this.d = (this.x - p.x) * Math.cos(p.h) + (this.z - p.z) * Math.sin(p.h);
    // up and down: over a crest the ground can fall away faster than the car does
    const was = this.y;
    this.vy -= 9.81 * dt; this.y += this.vy * dt;
    if (this.y <= p.y) {
      const climb = (p.y - (this.ground ?? p.y)) / dt, bang = climb - this.vy;
      if (this.flying && this.air > 0.12) this.events.push({ kind: 'land', hard: Math.min(1, Math.abs(bang) / 5), air: this.air });
      this.y = p.y; this.vy = climb; this.flying = false; this.air = 0;
    } else if (this.y - p.y > 0.03) { this.flying = true; this.air += dt; }
    this.ground = p.y; this.rise = (this.y - was) / dt;
    // off the road: the grass wears the car down, and past it the stage is over
    const over = Math.abs(this.d) + 0.85 - p.w;
    this.off = Math.max(0, Math.min(1, over / T.verge));
    if (this.off > 0 && !this.flying) this.health -= T.wear * (0.25 + 0.75 * this.off) * dt * Math.min(1, this.v / 10);
    if (over > T.verge + 0.55 || this.health <= 0) { this.health = Math.max(0, this.health); this.out = true; this.hit = this.health > 0 ? Math.sign(this.d) : 0; }
  }
}
