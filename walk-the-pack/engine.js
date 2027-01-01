/* Walk the Pack: the rules. No drawing here. x is across the path, z is how far you've walked, both in metres.
   A leash runs from your hand to a dog. When it sweeps over something upright (a "peg") it bends around it,
   and when it swings back it comes free. Two leashes cross when their dogs are out of order, and after a moment that's a knot. */
export const TUNE = {
  half: 2.65, edge: 3.3,        // how far you and the dogs can go sideways
  speed: 2.5, fast: 4.3, ramp: 900, // walking speed at the start, at most, and the meters it takes
  steer: 5.2, back: 3,          // how fast you step sideways, and back around a pole
  leash: 3.4,
  grace: 1.05, loose: 0.35,      // seconds two leashes can cross before they knot, and in order before the knot falls open
  wrap: 0.25, knot: 0.15, sit: 0.04, ease: 0.085, // strain per second, and how slowly a leash recovers
  hit: 0.42,                    // what a skateboarder adds
  heel: 2.2,                    // seconds a dog behaves after being called
  treats: 3, most: 5, every: [16, 21], // calling a dog costs one: how many you start with, can hold, and the meters between them on the path
  gap: [12.5, 9], full: 800,    // meters between things on the way, at the start and from `full` on
  from: { squirrel: 40, cat: 75, stroller: 120, cart: 180, skater: 260, prowl: 300, pair: 380 },
};
/* slot: where it likes to walk, seen from you. likes: how likely it goes for each thing. obey: how fast it comes back */
export const DOGS = [
  { id: 'sydney', name: 'Sydney', slot: [0, 2.6], speed: 5, weight: 0.3, obey: 6, likes: { squirrel: 0.45, cat: 0.7, food: 0.7, person: 0.5, sniff: 0.1 }, is: 'loves everyone' },
  { id: 'biscuit', name: 'Biscuit', slot: [-0.85, 2.2], speed: 4.4, weight: 0.22, obey: 4.3, likes: { squirrel: 0.5, cat: 0.6, food: 1, person: 0.2, sniff: 0.4 }, is: 'follows his nose' },
  { id: 'pickle', name: 'Pickle', slot: [0.85, 1.7], speed: 3.5, weight: 0.16, obey: 3.6, likes: { squirrel: 0.3, cat: 0.6, food: 0.6, person: 0.1, sniff: 0.9 }, is: 'has to sniff every pole' },
  { id: 'moose', name: 'Moose', slot: [1.35, 2.9], speed: 4, weight: 0.5, obey: 3.9, sits: 15, likes: { squirrel: 0.15, cat: 0.5, food: 0.7, person: 0.3, sniff: 0.1 }, is: 'sits down whenever he feels like it', at: 80 },
  { id: 'turbo', name: 'Turbo', slot: [-1.4, 3], speed: 7, weight: 0.2, obey: 6.5, likes: { squirrel: 1, cat: 0.95, food: 0.4, person: 0.2, sniff: 0 }, is: 'chases anything that runs', at: 170 },
  { id: 'duchess', name: 'Duchess', slot: [-1.85, 1.9], speed: 4.6, weight: 0.22, obey: 4.6, picky: true, likes: { squirrel: 0.1, cat: 0.5, food: 0.3, person: 0.2, sniff: 0.3 }, is: 'can’t stand other dogs', at: 290 },
  { id: 'noodle', name: 'Noodle', slot: [1.85, 2.1], speed: 5.6, weight: 0.3, obey: 4.2, likes: { squirrel: 0.7, cat: 0.8, food: 0.8, person: 1, sniff: 0.3 }, is: 'has to say hi to everybody', at: 430 },
];
const PEG = { pole: 0.13, tree: 0.3, hydrant: 0.2, bin: 0.3, stroller: 0.42, cart: 0.75 };
const PULL = { squirrel: [7, 3], cat: [6.2, 3.2], food: [7.5, 3.6], person: [4.5, 2.2], sniff: [3.4, 2.2] }; // [from how far, for how long]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2, near = (a) => a - TAU * Math.round(a / TAU);
const cross = (ax, az, bx, bz) => ax * bz - az * bx;

export class Game {
  constructor({ rnd = Math.random, start = 0, lazy = false } = {}) {
    this.rnd = rnd; this.t = 0; this.x = 0; this.z = this.start = start; this.vx = 0; this.v = 0; this.want = 0; this.events = [];
    this.things = []; this.lures = []; this.dogs = []; this.pairs = new Map(); this.called = null; this.over = false; this.stun = 0; this.id = 0; this.bag = [];
    this.next = start + 10; this.treats = TUNE.treats; this.snack = start + 14; this.far = start; this.lazy = lazy; this.waiting = DOGS.filter((d) => d.at && d.at > start);
    for (const d of DOGS) if (!d.at || d.at <= start) this.join(d, this.x + d.slot[0], this.z + d.slot[1]);
    for (const d of this.waiting) this.put('owner', -3.1, d.at, { dog: d });
    this.need(); this.snacks();
  }
  get metres() { return Math.max(0, Math.floor(this.far - this.start)); }
  get pace() { return TUNE.speed + (TUNE.fast - TUNE.speed) * Math.min(1, this.z / TUNE.ramp); }
  get hard() { return Math.min(1, this.z / TUNE.full); }
  tell(type, more) { this.events.push({ type, ...more }); }
  join(spec, x, z) {
    const d = { ...spec, spec, x, z, vx: 0, vz: 0, face: 0, bends: [], strain: 0, taut: false, knots: new Set(), good: 0, goal: null, goalT: 0, sit: 0, sitIn: spec.sits ? 6 + this.rnd() * 6 : 0, seen: new Set(), wob: this.rnd() * 9, L: TUNE.leash + spec.slot[1] * 0.18, px: x, pz: z, why: '' };
    this.dogs.push(d); this.dogs.sort((a, b) => a.slot[0] - b.slot[0]); return d;
  }
  put(kind, x, z, more) { const t = { id: ++this.id, kind, x, z, px: x, pz: z, vx: 0, vz: 0, r: PEG[kind] || 0.3, peg: kind in PEG, t: 0, ...more }; this.things.push(t); return t; }
  lure(type, on, more) { this.lures.push({ type, on, id: ++this.id, ...more }); }

  /* ---------- what's on the way ---------- */
  need() {
    while (this.next < this.z + 34) {
      const z = this.next, R = this.rnd; this.encounter(z);
      const g = Math.min(1, z / TUNE.full); this.next += (TUNE.gap[0] + (TUNE.gap[1] - TUNE.gap[0]) * g) * (0.8 + R() * 0.4);
    }
  }
  snacks() {
    while (this.snack < this.z + 34) { const z = this.snack, [a, b] = TUNE.every; if (!this.things.some((t) => t.peg && Math.abs(t.z - z) < 1.4) ) this.put('treat', (this.rnd() * 2 - 1) * 2.3, z); this.snack += (a + (b - a) * Math.min(1, z / TUNE.full)) * (0.75 + this.rnd() * 0.5); }
  }
  pick(z) { // a shuffled bag, so nothing stays away for long
    if (!this.bag.length) {
      const F = TUNE.from, b = ['pole', 'pole', 'tree', 'hydrant']; if (z > 120) b.push('bin');
      for (const k of ['squirrel', 'cat', 'stroller', 'cart', 'skater', 'pair']) if (z >= F[k]) b.push(k);
      if (z > 250) b.push('squirrel', 'stroller', 'cat'); if (z > 500) b.push('pair', 'skater');
      for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
      this.bag = b;
    }
    return this.bag.pop();
  }
  encounter(z) {
    if (this.waiting.some((d) => Math.abs(d.at - z) < 5)) return;
    const R = this.rnd, s = R() < 0.5 ? -1 : 1, kind = z < 16 ? 'pole' : this.pick(z), mid = () => s * (0.1 + R() * 1.5);
    const sniff = (t) => this.lure('sniff', t);
    if (kind === 'pole' || kind === 'bin') { const t = this.put(kind, mid(), z); if (kind === 'pole') sniff(t); }
    else if (kind === 'tree' || kind === 'hydrant') sniff(this.put(kind, kind === 'tree' ? s * (0.8 + R() * 1.1) : mid(), z));
    else if (kind === 'pair') { const x = 1.25 + R() * 0.5; sniff(this.put('pole', -x, z)); this.put('pole', x, z + 1); }
    else if (kind === 'squirrel') { const t = this.put('squirrel', s * 3.5, z, { dir: -s, wait: true }); sniff(this.put('tree', s * 2.2, z + 1.2)); this.lure('squirrel', t); }
    else if (kind === 'cat') { const side = R() < 0.6 ? -1 : 1, t = this.put('cat', side * 3.75, z, { side, up: 1, prowl: z > TUNE.from.prowl && R() < 0.65 }); this.lure('cat', t); if (z > 150) sniff(this.put('pole', -side * (0.3 + R() * 1.2), z + 2.5)); }
    else if (kind === 'stroller') { const t = this.put('stroller', mid(), z + 6, { vz: -0.9 }); this.lure('person', t); }
    else if (kind === 'cart') { const t = this.put('cart', s * 2.2, z); this.lure('food', t); this.put(R() < 0.5 ? 'hydrant' : 'pole', -s * (0.2 + R()), z + 3.5); }
    else if (kind === 'skater') { const back = R() < 0.4; this.put('skater', s * (1 + R() * 1.1), z, { back, wait: true, peg: false, sway: R() * 9 }); }
  }

  /* ---------- you ---------- */
  /* A called dog comes for a treat. No treats, no dog */
  call(dog) {
    if (this.over || !dog || this.called === dog) return false;
    if (this.treats < 1) { this.tell('empty', { dog }); return false; }
    this.treats--;
    if (Math.hypot(dog.x - this.x, dog.z - this.z) < 1 && !dog.knots.size && !dog.bends.length) { dog.good = 0.3; }
    dog.bribe = !dog.goal && !dog.knots.size && !dog.bends.length && dog.sit <= 0; // called for nothing: it takes the treat and learns nothing
    this.called = dog; dog.goal = null; dog.sit = 0; dog.callT = 0; this.tell('call', { dog }); return true;
  }
  step(dt) {
    this.t += dt;
    if (this.over) { for (const d of this.dogs) this.after(d, dt); this.move(dt); return; }
    this.move(dt); this.pull(dt);
    // walking: a caught leash holds you back
    let hold = this.stun > 0 ? 0 : 1, side = 0; this.stun -= dt;
    for (const d of this.dogs) if (d.taut) { if (d.bends.length) hold = 0; else { const dz = d.z - this.z; if (dz < 0.6) hold *= 1 - d.weight * (d.sit > 0 ? 1.3 : 0.7); if (d.goal) side += Math.sign(d.x - this.x) * d.weight * 1.7; } }
    this.px = this.x; this.pz = this.z;
    this.v += (this.pace * Math.max(0, hold) - this.v) * Math.min(1, dt * (hold ? 4 : 12));
    const aim = clamp((this.want - this.x) * 7, -TUNE.steer, TUNE.steer) * (this.stun > 0 ? 0.2 : 1) + side;
    // a leash caught on something: steer to the dog's side and you step back around it
    let back = null; for (const d of this.dogs) if (d.bends.length && d.taut && this.called !== d) { const p = d.bends[0].p; if (this.stun <= 0 && this.z > p.z - p.r - 0.4 && (this.want - p.x) * (this.x - p.x) < 0) back = p; }
    if (back) { const p = back, low = p.z - p.r - 0.5, tx = this.z > low + 0.25 ? p.x + Math.sign(this.x - p.x) * (p.r + 0.42) : this.want, dx = clamp((tx - this.x) * 6, -TUNE.back, TUNE.back); this.v += (-TUNE.back - this.v) * Math.min(1, dt * 14); this.vx = dx; this.x = clamp(this.x + dx * dt, -TUNE.half, TUNE.half); this.z += this.v * dt; }
    else {
    this.vx += (aim - this.vx) * Math.min(1, dt * 11); this.x = clamp(this.x + this.vx * dt, -TUNE.half, TUNE.half); this.z += this.v * dt; }
    this.far = Math.max(this.far, this.z);
    for (const p of this.things) if (p.peg) { const dx = this.x - p.x, dz = this.z - p.z, r = p.r + 0.3, l = Math.hypot(dx, dz); if (l < r) { const k = l || 1, nx = Math.abs(dx) < 0.05 ? 0.3 * (p.x > 0 ? -1 : 1) : dx / k; if (dz < -r * 0.4) { // walk around it, on the side with room
        const w = r + 0.12; let s = Math.sign(dx) || 1; if (Math.abs(p.x + s * w) > TUNE.half) s = -s; if (!back && (this.want - p.x) * s < w) this.want = p.x + s * w;
        this.z = p.z - Math.sqrt(Math.max(0, r * r - dx * dx)); this.x += s * dt * 1.6;
      } else { this.x += nx * (r - l); this.z += (dz / k) * (r - l); }
      if (!p.bumped) { p.bumped = true; this.tell('bump', { thing: p }); } } }
    this.x = clamp(this.x, -TUNE.half, TUNE.half);
    for (const d of this.dogs) this.dog(d, dt);
    for (const d of this.dogs) this.rope(d, dt);
    for (const p of this.things) { p.px = p.x; p.pz = p.z; }
    this.knot(dt); this.tension(dt); this.need(); this.snacks();
    if (this.waiting[0] && this.z > this.waiting[0].at - 0.5) { const s = this.waiting.shift(), o = this.things.find((t) => t.dog === s); if (o) o.gave = true; const d = this.join(s, -2.5, s.at + 0.3); d.good = 1.5; this.tell('join', { dog: d }); }
    this.things = this.things.filter((t) => t.z > this.z - 13 && !t.gone); this.lures = this.lures.filter((l) => l.on.z > this.z - 9 && !l.on.gone);
  }
  /* Things that move by themselves */
  move(dt) {
    for (const t of this.things) {
      const ahead = t.z - this.z; t.t += dt;
      if (t.kind === 'treat') { if (!this.over && Math.abs(ahead) < 5) for (const o of [this, ...this.dogs]) if (Math.hypot(o.x - t.x, o.z - t.z) < (o === this ? 0.75 : 0.55)) { t.gone = true; if (this.treats < TUNE.most) this.treats++; this.tell('treat', { thing: t }); break; } }
      else if (t.kind === 'squirrel') {
        if (t.wait && ahead < 6.5) { t.wait = false; t.t = 0; this.tell('squirrel', { thing: t }); }
        if (!t.wait) { const stop = t.t > 0.55 && t.t < 1.1; t.x += stop ? 0 : t.dir * 4.4 * dt; t.z += stop ? 0 : dt * 0.9; t.stop = stop; if (Math.abs(t.x) > 5) t.gone = true; }
      } else if (t.kind === 'cat') {
        if (!t.told && ahead < 7) { t.told = true; this.tell('cat', { thing: t }); }
        if (t.prowl && ahead < 4.6 && !t.down) { t.down = true; t.t = 0; this.tell('prowl', { thing: t }); }
        if (t.down) { t.up = Math.max(0, 1 - t.t * 2.6); t.x -= t.side * (t.t < 0.4 ? 1.4 : 1.55) * dt; t.z += dt * 0.5; if (Math.abs(t.x) > 3.75 && Math.sign(t.x) !== t.side) { t.x = -t.side * 3.75; t.up = 1; t.down = false; t.prowl = false; } }
      } else if (t.kind === 'stroller') {
        const held = this.dogs.some((d) => d.bends.some((b) => b.p === t)); if (held && !t.held) this.tell('hey', { thing: t }); t.held = held;
        t.v = (t.v ?? 0.9) + ((held || Math.hypot(t.x - this.x, t.z - this.z) < 0.95 ? 0 : 0.9) - (t.v ?? 0.9)) * Math.min(1, dt * 6); t.z -= t.v * dt;
      } else if (t.kind === 'skater') {
        if (t.wait && ahead < (t.back ? 2 : 17)) { t.wait = false; t.t = 0; if (t.back) t.z = this.z - 12; t.vz = t.back ? 7.4 : -5.2; t.x0 = t.x; this.tell('skater', { thing: t }); }
        if (!t.wait) {
          if (t.fell) { t.vz *= Math.exp(-dt * 3.5); t.fell += dt; } else t.x = t.x0 + Math.sin(t.t * 2.2 + t.sway) * 0.16;
          t.z += t.vz * dt; if (ahead > 24 || ahead < -12.5) t.gone = true;
          if (!t.fell && !this.over) {
            for (const d of this.dogs) for (const [a, b] of this.lines(d)) { const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz || 1, u = clamp(((t.x - a.x) * vx + (t.z - a.z) * vz) / l2, 0, 1); if (u > 0.12 && Math.hypot(a.x + vx * u - t.x, a.z + vz * u - t.z) < 0.26) { d.strain += TUNE.hit; d.why = 'skater'; t.fell = 0.001; } }
            if (Math.hypot(t.x - this.x, t.z - this.z) < 0.55) { t.fell = 0.001; this.stun = 0.9; for (const d of this.dogs) { d.strain += 0.12; d.why = 'skater'; } }
            if (t.fell) this.tell('crash', { thing: t });
          }
        }
      }
    }
  }
  lines(d) { const pts = [this, ...d.bends.map((b) => b.p), d], out = []; for (let i = 1; i < pts.length; i++) out.push([pts[i - 1], pts[i]]); return out; }
  /* Who goes for what */
  pull() {
    for (const l of this.lures) {
      const o = l.on, [far, time] = PULL[l.type]; if (o.wait) continue;
      for (const d of this.dogs) {
        if (d.seen.has(l.id) || this.called === d || d.sit > 0) continue;
        if (Math.hypot(o.x - d.x, o.z - d.z) > far || o.z < this.z - 1) continue;
        d.seen.add(l.id); if (d.good > 0 || this.rnd() > d.likes[l.type] * (0.8 + 0.3 * this.hard)) continue;
        d.goal = { on: o, type: l.type }; d.goalT = time * (0.8 + this.rnd() * 0.4); d.alert = 0.5; this.tell('want', { dog: d, what: l.type });
      }
    }
  }
  dog(d, dt) {
    d.px = d.x; d.pz = d.z; d.good -= dt;
    let gx, gz, max = d.speed + this.v * 0.45; const was = d.sit;
    if (d.sits && this.called !== d && !d.bends.length) { d.sitIn -= dt; if (d.sitIn < 0 && !d.goal) { d.sit = 2.6; d.sitIn = d.sits * (0.7 + this.rnd() * 0.6); this.tell('sit', { dog: d }); } }
    d.sit -= dt; if (was > 0 && d.sit <= 0) d.good = 1;
    if (this.called === d) { // back along its own leash, around whatever it's caught on
      d.callT += dt; max = d.obey * (d.callT < 0.18 ? 0.2 : 1) + this.v * 0.5; const b = d.bends[d.bends.length - 1]; if (d.callT > 3) return this.arrive(d); // never let one get stuck
      if (b) { const dx = d.x - b.p.x, dz = d.z - b.p.z, l = Math.hypot(dx, dz) || 1, r = b.p.r + 0.42, k = -Math.sign(b.w || b.k); // circle the peg the way that unwinds
        if (l > r + 0.5) { gx = b.p.x; gz = b.p.z; } else { const a = Math.atan2(dx, dz) - k * 0.9; gx = b.p.x + Math.sin(a) * r; gz = b.p.z + Math.cos(a) * r; } }
      else { gx = this.x; gz = this.z + 0.45; if (Math.hypot(d.x - gx, d.z - gz) < 0.62) this.arrive(d); }
    } else if (d.goal && (d.alert -= dt) < 0) { // it stares for half a second first, which is your chance
      d.goalT -= dt; const o = d.goal.on, s = Math.sign(d.x - o.x) || 1, off = o.peg ? o.r + 0.4 : 0.25; gx = o.x + s * off; gz = o.z - 0.15; if (o.kind === 'cat' && o.up > 0.5) gx = Math.sign(o.x) * 3.1;
      if (d.goalT < 0 || o.gone) { d.goal = null; if (d.goalT > -5) this.tell('bored', { dog: d }); }
    } else if (d.sit > 0) { gx = d.x; gz = d.z; max = 0; }
    else {
      let sx = d.slot[0], sz = d.slot[1]; if (d.good > 0) { sx *= 0.75; sz *= 0.72; }
      const n = this.dogs.length; gx = this.x + sx * (n < 5 ? 0.95 : 1.05) + Math.sin(this.t * 0.9 + d.wob) * 0.22; gz = this.z + sz + Math.sin(this.t * 0.7 + d.wob * 2) * 0.25;
      if (d.picky) for (const o of this.dogs) if (o !== d && Math.hypot(o.x - d.x, o.z - d.z) < 1.3) gx += (d.x - o.x) * 0.9;
      // a dog that's about level with a pole goes around it on your side
      for (const p of this.things) if (p.peg && p.z > d.z - 0.2 && p.z < d.z + 2.2 && Math.abs(p.x - d.x) < p.r + 0.3) gx = p.x + (Math.sign(this.x - p.x) || 1) * (p.r + 0.5);
      // and one that has just been told off stays on your side of everything
      if (d.good > 0) for (const p of this.things) if (p.peg && p.z > this.z - 0.4 && p.z < this.z + 4 && p.z > d.z - 0.3) { const s = Math.sign(this.x - p.x) || 1; if ((gx - p.x) * s < p.r + 0.35) gx = p.x + s * (p.r + 0.35); }
      max = Math.min(max, 1.4 + this.v + Math.hypot(gx - d.x, gz - d.z) * 2.2);
    }
    const dx = gx - d.x, dz = gz - d.z, l = Math.hypot(dx, dz), v = Math.min(max, l * 6); let ax = l ? dx / l * v : 0, az = l ? dz / l * v : 0;
    const k = Math.min(1, dt * (this.called === d ? 14 : 8)); d.vx += (ax - d.vx) * k; d.vz += (az - d.vz) * k;
    d.x += d.vx * dt; d.z += d.vz * dt;
    if (this.called !== d) for (const o of this.dogs) if (o !== d && o !== this.called) { const ex = d.x - o.x, ez = d.z - o.z, e = Math.hypot(ex, ez); if (e < 0.62 && e > 0.001) { const f = (0.62 - e) * 0.25; d.x += ex / e * f; d.z += ez / e * f; } }
    for (const p of this.things) if (p.peg) { const ex = d.x - p.x, ez = d.z - p.z, e = Math.hypot(ex, ez), r = p.r + 0.24; if (e < r) { const nx = e > 0.01 ? ex / e : 1, nz = e > 0.01 ? ez / e : 0; d.x = p.x + nx * r; d.z = p.z + nz * r; } }
    d.x = clamp(d.x, -TUNE.edge, TUNE.edge);
  }
  arrive(d) {
    const free = d.knots.size || d.bends.length; for (const o of d.knots) o.knots.delete(d); d.knots.clear();
    for (const o of this.dogs) this.pairs.delete(this.key(d, o));
    d.bends.length = 0; d.strain = Math.max(0, d.strain - 0.15); d.good = d.bribe ? 0.3 : TUNE.heel; this.called = null; this.tell('good', { dog: d, free });
  }
  /* The leash: new bends, lost bends, and its length */
  rope(d) {
    for (let guard = 0; guard < 3; guard++) {
      const b = d.bends, P = (i) => (i < 0 ? this : i < b.length ? b[i].p : d); let hooked = false;
      for (let i = 0; i <= b.length && !hooked; i++) {
        const A = P(i - 1), B = P(i);
        for (const p of this.things) {
          if (!p.peg || p === A || p === B || Math.abs(p.z - this.z) > 9 || b.length > 3) continue;
          const o = cross(B.px - A.px, B.pz - A.pz, p.px - A.px, p.pz - A.pz), n = cross(B.x - A.x, B.z - A.z, p.x - A.x, p.z - A.z); if (o * n > 0 || o === n) continue;
          const vx = B.x - A.x, vz = B.z - A.z, u = ((p.x - A.x) * vx + (p.z - A.z) * vz) / (vx * vx + vz * vz || 1); if (u <= 0.02 || u >= 0.98) continue;
          const w = cross(p.x - A.x, p.z - A.z, B.x - p.x, B.z - p.z); b.splice(i, 0, { p, k: Math.sign(w) || 1, w: 0.02 * (Math.sign(w) || 1) }); hooked = true; if (b.length === 1 && this.t - (d.wrapT ?? -9) > 1.2) this.tell('wrap', { dog: d, thing: p }); d.wrapT = this.t; break;
        }
      }
      if (!hooked) break;
    }
    for (let i = 0; i < d.bends.length; i++) { // how far it turns around each peg, kept continuous, so more than half a turn still counts
      const b = d.bends[i], A = i ? d.bends[i - 1].p : this, B = i + 1 < d.bends.length ? d.bends[i + 1].p : d, ax = b.p.x - A.x, az = b.p.z - A.z, bx = B.x - b.p.x, bz = B.z - b.p.z;
      const w = Math.atan2(cross(ax, az, bx, bz), ax * bx + az * bz); b.w += near(w - b.w);
      if (b.w * b.k <= 0) { d.bends.splice(i--, 1); if (!d.bends.length) this.tell('unwrap', { dog: d }); }
    }
    let L = d.L; for (const o of d.knots) L = Math.min(L, 2.5);
    let len = 0; for (const [a, b] of this.lines(d)) len += Math.hypot(b.x - a.x, b.z - a.z);
    d.len = len; d.taut = len > L - 0.06; let over = len - L;
    if (over > 0) {
      const from = d.bends.length ? d.bends[d.bends.length - 1].p : this, ex = from.x - d.x, ez = from.z - d.z, e = Math.hypot(ex, ez) || 1, can = Math.max(0, e - (d.bends.length ? from.r + 0.26 : 0.5)), m = Math.min(over, can);
      d.x += ex / e * m; d.z += ez / e * m; over -= m;
      if (over > 0 && d.bends.length) { const f = d.bends[0].p, hx = f.x - this.x, hz = f.z - this.z, h = Math.hypot(hx, hz) || 1, g = Math.min(over, 0.12); this.x += hx / h * g; this.z += hz / h * g; }
    }
  }
  key(a, b) { return a.id < b.id ? a.id + b.id : b.id + a.id; }
  /* Dogs out of order means their leashes cross. Give it a moment and it's a knot */
  knot(dt) {
    const D = this.dogs;
    for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) {
      const a = D[i], b = D[j], k = this.key(a, b), tied = a.knots.has(b);
      const ra = Math.hypot(a.x - this.x, a.z - this.z), rb = Math.hypot(b.x - this.x, b.z - this.z);
      const out = ra > 1 && rb > 1 && !a.bends.length && !b.bends.length && this.called !== a && this.called !== b ? near(Math.atan2(a.x - this.x, a.z - this.z) - Math.atan2(b.x - this.x, b.z - this.z)) : 0;
      let t = this.pairs.get(k) || 0;
      if (tied) { t = out < 0.02 && ra > 0.8 && rb > 0.8 ? t + dt : 0; if (t > TUNE.loose) { t = 0; a.knots.delete(b); b.knots.delete(a); this.tell('loose', { dog: a, other: b }); } if (t) this.pairs.set(k, t); else this.pairs.delete(k); continue; }
      t = out > 0.14 && out < 2.4 ? t + dt : Math.max(0, t - dt * 2);
      if (t > TUNE.grace) { t = 0; a.knots.add(b); b.knots.add(a); this.tell('knot', { dog: a, other: b }); }
      if (t) this.pairs.set(k, t); else this.pairs.delete(k);
    }
  }
  tension(dt) {
    const k = 0.8 + this.hard * 0.5 + Math.max(0, this.z - TUNE.full) / 1600;
    for (const d of this.dogs) {
      let s = 0;
      if (d.bends.length && d.taut) { s = TUNE.wrap; d.why = d.bends[0].p.kind; }
      if (d.knots.size) { if (TUNE.knot > s) d.why = 'knot'; s = Math.max(s, TUNE.knot) + (d.knots.size - 1) * 0.04; }
      if (!s && d.sit > 0 && d.taut) { s = TUNE.sit; d.why = 'sit'; }
      if (this.called === d) s *= 0.15; // it's on its way
      d.strain = s ? d.strain + s * k * dt : Math.max(0, d.strain - TUNE.ease * dt);
      if (d.strain > 0.5 && !d.warned) { d.warned = true; this.tell('strain', { dog: d }); } else if (d.strain < 0.3) d.warned = false;
      if (d.strain >= 1 && !this.over) { d.strain = 1; this.over = true; this.lost = d; this.how = d.why; d.bends.length = 0; for (const o of d.knots) o.knots.delete(d); d.knots.clear(); this.called = null; this.tell('snap', { dog: d }); }
    }
  }
  /* The leash is broken: one dog runs for it, the rest sit and watch */
  after(d, dt) {
    const far = d === this.lost ? 1 : 0, tx = far ? Math.sin(this.t * 2) * 1.5 - d.x : 0; d.px = d.x; d.pz = d.z;
    d.vx += (far * tx - d.vx) * Math.min(1, dt * 5); d.vz += (far * 6.5 - d.vz) * Math.min(1, dt * 5); d.x += d.vx * dt; d.z += d.vz * dt; if (!far) d.sit = 1; this.v = 0;
  }
}
