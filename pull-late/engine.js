/* Pull Late: the places, the fall and the rules, with no drawing. Everything that decides how hard the game is
   sits in TUNE and LEVELS. Metres and seconds. y is up, the red X lies at 0,0 and the floor there is at height 0. */
export const TUNE = {
  gravity: 14, // a little quicker than real, so the first seconds don't drag
  steer: 24, grip: 3.4, // sideways speed in m/s, and how quickly it is reached
  hold: 1.2, // seconds after leaving the plane before the handle works
  pilot: 0.2, open: 0.85, bend: 1.6, float: 6, // the small chute, then the big one opening, and the speed under it
  brush: 16, // touching the ground slower than this counts as 0 m, not as a crash
  half: 10, // open this high for half of the 1000 points
  cross: 12, // how close to the middle of the X doubles the points
  near: 50, // points for a near miss
  back: 5, chutes: 3, // open this low or lower to win a chute back
  spin: 1.1, // seconds of tumbling after a hit
};
export const pointsFor = (h) => Math.round(1000 / (1 + Math.max(0, h) / TUNE.half));

/* alt: how the altimeter behaves. ok, crazy (spins), stuck, rim (zero is the edge of the hole), dead */
export const LEVELS = [
  { place: 'farm', name: 'First jump', say: 'Fall, wait, then pull. The lower you open, the more it pays.', line: 150, from: 900, top: 54, alt: 'ok' },
  { place: 'lake', name: 'Goose season', say: 'Geese cross your path. A goose sends you spinning.', line: 130, from: 1150, top: 55, alt: 'ok', birds: 5 },
  { place: 'canyon', name: 'The slot', say: 'Get into the canyon, around the rock bridges and down to the floor.', line: 115, from: 1150, top: 55, alt: 'ok' },
  { place: 'dunes', name: 'Broken altimeter', say: 'The needle is lying. Watch your shadow: it grows as the ground comes.', line: 115, from: 1050, top: 56, alt: 'crazy' },
  { place: 'pines', name: 'Under the fog', say: 'You won’t see the ground at all. This time, trust the needle.', line: 100, from: 1150, top: 56, alt: 'ok' },
  { place: 'city', name: 'Downtown', say: 'Drop between the towers and into the square.', line: 95, from: 1000, top: 57, alt: 'ok' },
  { place: 'savanna', name: 'The plane is coming too', say: 'It broke up behind you. Dodge the pieces.', line: 90, from: 1450, top: 57, alt: 'stuck', junk: 22 },
  { place: 'sinkhole', name: 'Sinkhole', say: 'Zero on the needle is only the edge. The floor is far below it.', line: 85, from: 1150, top: 58, alt: 'rim', birds: 4, bats: true },
  { place: 'storm', name: 'Lightning', say: 'No altimeter and no light, except when it strikes.', line: 85, from: 1150, top: 58, alt: 'dead', bolts: true },
  { place: 'snow', name: 'Edge of space', say: 'Thin air: you fall almost twice as fast. The snow gives nothing away.', line: 105, from: 2200, top: 95, alt: 'ok' },
];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* After level 10 the places come back with troubles mixed together, and the line keeps dropping */
export function levelAt(n, rnd = Math.random) {
  if (n <= LEVELS.length) return { ...LEVELS[n - 1], n };
  const pick = (a) => a[Math.floor(rnd() * a.length)], over = n - LEVELS.length, base = pick(LEVELS.slice(1)), L = { ...base, n };
  L.line = Math.max(36, 84 - over * 6); L.top = Math.min(90, 59 + over * 2); L.from = Math.max(1150, base.from === 2200 ? 1500 : base.from);
  L.name = 'Bad idea ' + over; const say = [];
  const shaft = PLACES[L.place].shaft, two = over > 3 ? 2 : 1;
  const extra = ['needle', 'birds', 'junk', 'bolts'].filter((k) => !(k === 'birds' && L.birds) && !(k === 'junk' && (L.junk || shaft)) && !(k === 'bolts' && (L.bolts || L.place === 'pines' || L.place === 'city')) && !(k === 'needle' && (L.alt !== 'ok' || L.place === 'pines')));
  for (let i = 0; i < two && extra.length; i++) {
    const k = extra.splice(Math.floor(rnd() * extra.length), 1)[0];
    if (k === 'needle') { L.alt = pick(['crazy', 'stuck', 'dead']); say.push('a broken altimeter'); }
    if (k === 'birds') { L.birds = 5; say.push('geese'); }
    if (k === 'junk') { L.junk = 18; say.push('falling wreckage'); }
    if (k === 'bolts') { L.bolts = true; say.push('no light but lightning'); }
  }
  const where = { lake: 'The lake', canyon: 'The slot', dunes: 'The dunes', pines: 'The fog', city: 'Downtown', savanna: 'The savanna', sinkhole: 'The sinkhole', storm: 'The storm', snow: 'The ice' }[L.place];
  L.say = where + ' again' + (say.length ? ', now with ' + say.join(' and ') : ', faster and lower') + '.';
  return L;
}

/* ---------- the land ---------- */
const hash = (x, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, z); x = x * 2.03 + 17; z = z * 2.03 + 9; a *= 0.5; } return s; };
const ridge = (x, z) => { let s = 0, a = 0.55; for (let i = 0; i < 4; i++) { const r = 1 - Math.abs(noise(x, z) * 2 - 1); s += a * r * r; x = x * 2.1 + 5; z = z * 2.1 + 3; a *= 0.45; } return s; };
const far = (x, z) => Math.hypot(x, z);

/* A hole in the ground: the middle wanders with depth, a and b are its half widths. wall() is the same shape
   for hitting it here and for drawing it in land.js */
const lip = (t) => 1 + 0.07 * Math.sin(3 * t + 1) + 0.045 * Math.sin(7 * t + 2);
export function wall(S, t, y) {
  const deep = smooth(0, 40, S.top - y); // the edge itself is a clean curve
  const step = Math.floor(y / 26 + 0.8 * Math.sin(t * 2)), ledge = (hash(step, 7) - 0.5) * 0.13;
  return lip(t) + deep * (ledge + 0.05 * Math.sin(t * 13 + y * 0.03) + 0.04 * Math.sin(t * 5 - y * 0.05));
}
export const inside = (S, x, y, z) => { const u = (x - S.cx(y)) / S.a(y), v = (z - S.cz(y)) / S.b(y); return { r: Math.hypot(u, v), w: wall(S, Math.atan2(v, u), y) }; };
const canyon = {
  top: 600, cx: (y) => 21 * Math.sin((Math.min(y, 600) / 600) * 6.9), cz: (y) => 16 * Math.sin((Math.min(y, 600) / 600) * 4.2),
  a: (y) => 34 + 22 * smooth(430, 600, y) + 4 * smooth(90, 0, y), b: (y) => 78 + 60 * smooth(380, 600, y),
};
const bridge = (y, dz, r, lean = 0) => { const cx = canyon.cx(y), z = canyon.cz(y) + dz; return { ax: cx - 56, ay: y - lean, az: z - 6, bx: cx + 56, by: y + lean, bz: z + 6, r }; };
const sink = { top: 520, cx: () => 0, cz: () => 0, a: (y) => 62 + 20 * smooth(480, 300, y), b: (y) => 62 + 20 * smooth(480, 300, y) };

function towers() {
  const r = random(41), out = [], pitch = 78;
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    if (Math.abs(i) <= 0 && Math.abs(j) <= 0) continue; // the square
    const d = Math.hypot(i, j), tall = 265 * Math.exp(-d * 0.2) * (0.62 + 0.6 * r());
    if (r() < 0.07 && d > 2) continue; // a park
    const cx = i * pitch, cz = j * pitch;
    if (r() < 0.45 || d < 1.5) { const w = 38 + r() * 14, e = 38 + r() * 14; out.push({ x: cx, z: cz, w, d: e, h: tall + 18 }); if (r() < 0.6) out.push({ x: cx, z: cz, w: w * 0.62, d: e * 0.62, h: (tall + 18) * 1.16 }); }
    else for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push({ x: cx + a * 14, z: cz + b * 14, w: 23, d: 23, h: (tall * (0.35 + 0.6 * r()) + 12) });
  }
  // footbridges over the square
  out.push({ x: 0, z: -13, w: 78, d: 7, h: 172, low: 165, bridge: 1 }, { x: 15, z: 0, w: 7, d: 78, h: 122, low: 115, bridge: 1 }, { x: 0, z: 17, w: 78, d: 7, h: 76, low: 69, bridge: 1 });
  return out;
}
/* sun: where the light comes from. It also places your shadow, the same way for every jump in a place */
export const PLACES = {
  farm: { height: (x, z) => { const d = far(x, z); return smooth(160, 700, d) * (fbm(x / 420, z / 420) - 0.35) * 70 + smooth(1800, 3800, d) * ridge(x / 1500, z / 1500) * 620; } },
  lake: { height: (x, z) => { const d = far(x, z); return smooth(120, 600, d) * (fbm(x / 380 + 9, z / 380) - 0.42) * 120 + smooth(1500, 3600, d) * ridge(x / 1300 + 4, z / 1300) * 900; }, water: -4 },
  storm: { height: (x, z) => PLACES.farm.height(x + 0.001, z) },
  canyon: { shaft: canyon, start: 60, height: (x, z) => { const d = far(x, z); return 600 + smooth(190, 700, d) * (Math.floor(fbm(x / 500, z / 500) * 7) / 7 - 0.3) * 160 + smooth(1500, 3200, d) * ridge(x / 1200, z / 1200) * 420; }, rods: [bridge(478, 26, 7, 4), bridge(372, -30, 6, -6), bridge(275, 14, 7, 5), bridge(178, -16, 6, -3)] },
  dunes: { height: (x, z) => { const d = far(x, z), w = x * 0.8 + z * 0.35 + 60 * noise(x / 210, z / 210), k = (((w / 130) % 1) + 1) % 1; return smooth(50, 260, d) * (k < 0.72 ? smooth(0, 0.72, k) : smooth(1, 0.72, k)) * (12 + 26 * noise(x / 300 + 5, z / 300)) + smooth(1800, 3800, d) * ridge(x / 1400 + 8, z / 1400) * 300; } },
  pines: { fog: 150, height: (x, z) => { const d = far(x, z); return smooth(110, 900, d) * fbm(x / 520 + 3, z / 520) * 330 + smooth(1200, 3300, d) * ridge(x / 1300 + 2, z / 1300) * 900; }, rods: [{ ax: 34, ay: 0, az: -22, bx: 34, by: 232, bz: -22, r: 2.2, mast: 1 }] },
  city: { height: (x, z) => smooth(2400, 4600, far(x, z)) * ridge(x / 1500 + 6, z / 1500) * 420, boxes: towers(), start: 45 },
  savanna: { height: (x, z) => { const d = far(x, z); return smooth(150, 900, d) * (fbm(x / 600 + 1, z / 600) - 0.4) * 60 + smooth(1500, 3400, d) * ridge(x / 1200 + 9, z / 1200) * 520; } },
  sinkhole: { shaft: sink, start: 60, height: (x, z) => { const d = far(x, z); return 520 + smooth(75, 500, d) * (fbm(x / 260 + 4, z / 260) - 0.3) * 150 + smooth(1200, 3200, d) * ridge(x / 1100, z / 1100) * 700; } },
  snow: { height: (x, z) => { const d = far(x, z); return smooth(140, 1200, d) * fbm(x / 500 + 7, z / 500) * 160 + smooth(900, 3400, d) * ridge(x / 1000 + 5, z / 1000) * 1300; } },
};

/* ---------- one jump ---------- */
export class Jump {
  constructor(level, seed = 1) {
    const r = (this.rnd = random(seed)), P = (this.place = PLACES[level.place]), a = r() * Math.PI * 2, d = (P.start || 85) * (0.7 + 0.6 * r());
    Object.assign(this, { level, state: 'plane', t: 0, x: Math.cos(a) * d, z: Math.sin(a) * d, y: level.from * (0.93 + 0.14 * r()), vx: 0, vz: 0, vy: 0, spin: 0, side: 1, pulled: -1, opened: 0, close: 0, events: [], bolt: 0, nextBolt: 1.4, bolts: 0, h: 0 });
    if (P.shaft) { this.x += P.shaft.cx(P.shaft.top); this.z += P.shaft.cz(P.shaft.top); }
    this.start = this.y; this.h = this.above();
    // the way down never changes, so it's known when each height will be reached
    this.when = []; for (let y = this.y, v = 0, t = 0; y > -10; t += 1 / 60) { this.when.push(y); v += TUNE.gravity * (1 - (v / level.top) ** 2) / 60; y -= v / 60; }
    this.flocks = []; this.junk = [];
    const low = P.shaft ? P.shaft.top - 60 : this.y - 330, n = level.birds || 0;
    for (let i = 0; i < n; i++) {
      const y = level.bats ? 440 - i * 85 : low - ((low - 190) * (i + 0.5)) / n, dir = r() < 0.5 ? -1 : 1, birds = [];
      if (level.bats) for (let k = 0; k < 9; k++) birds.push({ k, a: (k / 9) * 2.6 + r() * 0.1, r: 14 + ((k * 7) % 5) * 9, y: y + (r() - 0.5) * 16, bat: 1 });
      else for (let k = -4; k <= 4; k++) birds.push({ dx: -Math.abs(k) * 4.4 + (r() - 0.5), dz: k * 5.2 + (r() - 0.5), y: y + (r() - 0.5) * 3 });
      this.flocks.push({ y, at: this.time(y), dir, birds, x: 0, z: 0, set: false, turn: r() * 6 });
    }
    for (let i = 0; i < (level.junk || 0); i++) {
      const y = this.y - 260 - ((this.y - 260 - 150) * (i + r() * 0.6)) / level.junk;
      this.junk.push({ y, at: this.time(y), fall: level.top - 15 - r() * 9, kind: i % 4, vx: (r() - 0.5) * 7, vz: (r() - 0.5) * 7, off: i % 3 ? 5 + r() * 16 : r() * 2, dir: r() * 6.28, turn: r() * 6, r: [1.5, 0.9, 1.1, 2.4][i % 4], on: false, x: 0, z: 0, py: y });
    }
  }
  time(y) { let i = this.when.findIndex((v) => v <= y); return (i < 0 ? this.when.length : i) / 60; }
  /* the ground, or the roof, straight below a point */
  floor(x = this.x, y = this.y, z = this.z) {
    const P = this.place, S = P.shaft;
    if (S) { if (y < S.top - 2) return 0; const q = inside(S, x, S.top, z); if (q.r < q.w) return 0; }
    let f = Math.max(P.height(x, z), P.water ?? -1e9);
    if (P.boxes) for (const b of P.boxes) if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2 && b.h > f && y > b.h - 3) f = b.h;
    return f;
  }
  above() { return this.y - this.floor(); }
  /* what the altimeter says. null is a dead one */
  dial() {
    const h = Math.max(0, this.h), t = this.t, a = this.level.alt;
    if (a === 'dead') return null;
    if (a === 'rim') return this.y - this.place.shaft.top;
    if (a === 'stuck') return Math.max(h, 640);
    if (a === 'crazy' && this.y < this.start - 200) return Math.abs((h * 0.6 + 420 * Math.sin(t * 2.3) + 300 * Math.sin(t * 5.1 + 1)) % 990);
    return h;
  }
  jump() { if (this.state === 'plane') { this.state = 'fall'; this.t = 0; } }
  pull() {
    if (this.state !== 'fall' || this.t < TUNE.hold || this.spin > 0) return false;
    this.state = 'open'; this.pulled = this.t; this.pullHeight = this.h; this.v0 = this.vy; this.events.push({ kind: 'pull' }); return true;
  }
  end(state, more = {}) { this.state = state; this.events.push({ kind: state }); Object.assign(this, more); }
  hit(o, what) { if (this.spin > 0 || o.done) return; o.done = 1; this.spin = TUNE.spin; this.side = this.rnd() < 0.5 ? -1 : 1; this.events.push({ kind: 'hit', what }); }
  step(dt, sx, sz) {
    if (this.state !== 'fall' && this.state !== 'open') { this.t += dt; this.fly(); return; }
    const T = TUNE, L = this.level, P = this.place; this.t += dt; this.spin = Math.max(0, this.spin - dt);
    const m = Math.hypot(sx, sz); if (m > 1) { sx /= m; sz /= m; }
    const free = this.spin > 0 ? 0 : this.state === 'open' ? 0.25 : smooth(0, 1.2, this.t), k = Math.min(1, T.grip * dt * (this.spin > 0 ? 0.3 : 1));
    this.vx += (sx * T.steer * free - this.vx) * k; this.vz += (sz * T.steer * free - this.vz) * k;
    if (this.state === 'fall') this.vy += T.gravity * (1 - (this.vy / L.top) ** 2) * dt;
    else {
      const s = clamp((this.t - this.pulled - T.pilot) / T.open, 0, 1); this.opened = s;
      if (s > 0) this.vy = T.float + (this.v0 - T.float) * Math.pow(1 - s, T.bend);
    }
    this.x += this.vx * dt; this.z += this.vz * dt; this.y -= this.vy * dt;
    this.fly();
    const S = P.shaft;
    if (S && this.y < S.top) {
      const q = inside(S, this.x, this.y, this.z);
      if (this.y > S.top - 3 && q.r > q.w) { /* on the edge, the ground below catches it */ }
      else if (q.r > q.w - 1.2 / S.a(this.y)) return this.end('wall');
    }
    if (P.boxes) for (const b of P.boxes) if (this.y < b.h - 1.5 && this.y > (b.low ?? -9) - 1 && Math.abs(this.x - b.x) < b.w / 2 + 0.9 && Math.abs(this.z - b.z) < b.d / 2 + 0.9) return this.end('wall');
    if (P.rods) for (const c of P.rods) {
      const ux = c.bx - c.ax, uy = c.by - c.ay, uz = c.bz - c.az, f = clamp(((this.x - c.ax) * ux + (this.y - c.ay) * uy + (this.z - c.az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
      const d = Math.hypot(this.x - c.ax - ux * f, this.y - c.ay - uy * f, this.z - c.az - uz * f) - c.r;
      if (d < 0.9) return this.end('wall'); if (d < 4.5) this.brushed(c);
    }
    if (this.state === 'fall') {
      for (const f of this.flocks) for (const b of f.birds) { if (b.px === undefined) continue; const d = Math.hypot(b.px - this.x, b.y - this.y, b.pz - this.z); if (d < 1.9) this.hit(b, f.birds[0].bat ? 'bat' : 'goose'); else if (d < 3.6) this.brushed(b); }
      for (const j of this.junk) if (j.on) { const d = Math.hypot(j.x - this.x, j.py - this.y, j.z - this.z); if (d < j.r + 1) this.hit(j, 'junk'); else if (d < j.r + 3) this.brushed(j); }
    }
    this.h = this.above();
    if (L.bolts) { this.bolt = Math.max(0, this.bolt - dt); if (this.t > this.nextBolt) { this.bolt = 0.42; this.bolts++; this.nextBolt = this.t + 1.15 + this.rnd() * 0.9; this.events.push({ kind: 'bolt' }); } }
    if (this.h <= 0) {
      this.h = 0; this.y -= this.above();
      if (this.state === 'open' && this.vy < T.brush) this.safe(0); else this.end('splat');
    } else if (this.state === 'open' && this.opened >= 1) this.safe(this.h);
  }
  brushed(o) { if (o.near || o.done || this.spin > 0 || this.state !== 'fall') return; o.near = 1; this.close++; this.events.push({ kind: 'near' }); }
  safe(h) {
    h = Math.round(h * 10) / 10; const S = this.place.shaft, missed = S && this.y > S.top - 5, high = h > this.level.line;
    if (missed || high) return this.end('high', { result: { h, missed } });
    const base = pointsFor(h), onX = Math.hypot(this.x, this.z) < TUNE.cross && this.y < h + 5, near = this.close * TUNE.near;
    this.end('safe', { result: { h, base, onX, near, pts: base * (onX ? 2 : 1) + near, back: h <= TUNE.back } });
  }
  /* birds and wreckage. Both take aim at where you are a moment before they meet you, so staying still is a bad plan */
  fly() {
    for (const f of this.flocks) {
      const left = f.at - this.t;
      if (!f.set && left < 2.7) { f.set = true; f.x = this.x + this.vx * 0.5; f.z = this.z + this.vz * 0.5; }
      if (!f.set && this.state !== 'plane') { f.x = this.x; f.z = this.z; }
      for (const b of f.birds) if (b.bat) { const a = f.turn + b.a + this.t * f.dir * 0.75; b.px = Math.cos(a) * b.r * 1.25; b.pz = Math.sin(a) * b.r * 1.25; b.head = a + (f.dir > 0 ? 0 : Math.PI); }
      else { b.px = f.x + f.dir * (b.dx - left * 17); b.pz = f.z + b.dz; b.head = f.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    }
    for (const j of this.junk) {
      const left = j.at - this.t;
      if (!j.on && left < 3.6 && this.state === 'fall') { j.on = true; j.mx = this.x + Math.cos(j.dir) * j.off; j.mz = this.z + Math.sin(j.dir) * j.off; j.born = this.t; }
      if (j.on) { j.x = j.mx - j.vx * left; j.z = j.mz - j.vz * left; j.py = j.y + j.fall * left; }
    }
  }
}
