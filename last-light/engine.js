/* Last Light: the rules, with no drawing in here. Tuning is in TUNE and SHIPS.
   The lighthouse stands at 0,0. Ships come from the edge of the picture. A ship that has seen the light knows the way
   for a while and sails around the rocks. Once it forgets, it drifts onto one. The thing swims to whatever the light is on. */
export const TUNE = {
  beam: 0.21,          // half the width of the light, in radians
  swing: 3.3,          // the fastest the lamp can turn, radians a second
  home: 2.25,          // this close to the lighthouse, a ship is safe
  lamps: 3,            // wrecks a run can take. Every dawn lights one again
  horn: 4,             // ships brought home to fill the horn
  hornTime: 7,         // seconds the horn keeps the thing under
  lost: 0.55,          // speed of a ship that has forgotten the way
  doom: 9,           // a new ship never reaches its rock faster than this, in seconds
  ships: (n) => Math.min(3 + Math.floor(n * 1.25), 20),
  gap: (n) => Math.max(0.8, 6.3 - n * 0.53),      // seconds between ships
  atOnce: (n) => Math.min(2 + Math.floor(n * 0.75), 15),
  rocks: (n) => Math.min(5 + Math.floor(n / 2), 10),
  pace: (n) => Math.min(1 + (n - 1) * 0.05, 2.2), // how much faster everything sails
  memory: (n) => Math.max(0.2, 1 - (n - 1) * 0.068),
  things: (n) => (n < 3 ? 0 : n < 10 ? 1 : 2),
  thingSpeed: (n) => Math.min(0.55 + (n - 3) * 0.19, 3.4),
  fog: (n) => (n >= 4 && n % 3 === 1 ? 1 : 0),
  ghosts: (n) => (n < 5 ? 0 : Math.min(1 + Math.floor((n - 5) / 2), 4)),
};
/* people: what a ship is worth. learn: seconds of light it needs. know: seconds it then remembers the way */
export const SHIPS = {
  boat:  { people: 4,   speed: 0.95, learn: 0.32, know: 8, size: 0.42, turn: 2.2 },
  sail:  { people: 12,  speed: 1.3,  learn: 0.28, know: 6.2, size: 0.46, turn: 2.4 },
  ferry: { people: 60,  speed: 0.82, learn: 0.55,  know: 9, size: 0.62, turn: 1.6 },
  liner: { people: 240, speed: 0.66, learn: 0.9, know: 10,   size: 0.85, turn: 1.3 },
  ghost: { people: 0,   speed: 1.15, learn: 0.3,  know: 0,   size: 0.5,  turn: 2 },
};
const MIX = (n) => [['boat', 5], ['sail', n > 1 ? 4 : 0], ['ferry', n > 1 ? 2 + n * 0.2 : 0], ['liner', n > 5 ? 1 + n * 0.1 : 0]];

export const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (a, b, most) => a + clamp(wrap(b - a), -most, most);
/* Angles: 0 is up the picture (away from the camera, -z), growing clockwise */
export const angleOf = (x, z) => Math.atan2(x, -z);

/* The camera for a picture of this shape. Every shape shows about the same amount of sea. */
export function lens(aspect) {
  const fov = 34, pitch = 0.98, half = Math.tan((fov / 2) * Math.PI / 180);
  const tall = Math.sqrt(208 / clamp(aspect, 0.42, 2.4)), far = tall / 2 / half;
  return { fov, pitch, far, aspect, half, y: Math.sin(pitch) * far, z: Math.cos(pitch) * far };
}
/* Where a spot on the sea is in the picture, from -1 to 1 both ways */
export function onScreen(c, x, z) {
  const s = Math.sin(c.pitch), k = Math.cos(c.pitch), dz = z - c.z, dy = -c.y;
  const depth = -dz * k - dy * s, up = -dz * s + dy * k;
  return [x / (depth * c.half * c.aspect), up / (depth * c.half)];
}
/* How far out the sea is visible in a direction. top and bottom leave room for the buttons, and covered lists the
   corners under them: [left, bottom, right, top] */
export function reach(c, a, top = 0.8, bottom = c.aspect < 1.2 ? 0.72 : 0.84, covered = []) {
  let r = 3;
  for (; r < 12.5; r += 0.1) { const [u, v] = onScreen(c, Math.sin(a) * r, -Math.cos(a) * r); if (Math.abs(u) > 0.88 || v > top || v < -bottom || covered.some(([l, b, r2, t]) => u > l && u < r2 && v > b && v < t)) break; }
  return r;
}

export class Game {
  constructor({ aspect = 0.55, covered = [], night = 1, random = Math.random } = {}) {
    this.rnd = random; this.setShape(aspect, covered);
    this.aim = this.want = 0; this.spin = 0;
    this.lamps = TUNE.lamps; this.people = 0; this.saved = 0; this.horn = 1; this.quiet = 0;
    this.time = 0; this.events = []; this.over = false; this.ships = []; this.things = [];
    this.startNight(night);
  }
  setShape(aspect, covered) { this.cam = lens(aspect); this.reach = Array.from({ length: 72 }, (_, i) => reach(this.cam, i * Math.PI / 36, undefined, undefined, covered)); }
  reachAt(a) { return this.reach[((Math.round(a / (Math.PI / 36)) % 72) + 72) % 72]; }
  say(type, more) { this.events.push({ type, ...more }); }
  startNight(n) {
    const r = this.rnd;
    Object.assign(this, { night: n, ships: [], things: [], clock: 0, wait: 1.2, lostTonight: 0, homeTonight: 0, done: false, fog: TUNE.fog(n) });
    // what sails tonight, big ones spread out
    const mix = MIX(n), sum = mix.reduce((t, m) => t + m[1], 0);
    this.queue = Array.from({ length: TUNE.ships(n) }, () => { let v = r() * sum; return (mix.find((m) => (v -= m[1]) < 0) || mix[0])[0]; });
    if (n === 2 && !this.queue.includes('ferry')) this.queue[2] = 'ferry';
    if (n === 6 && !this.queue.includes('liner')) this.queue[3] = 'liner';
    for (let i = 0; i < TUNE.ghosts(n); i++) this.queue.splice(2 + Math.floor(r() * (this.queue.length - 2)), 0, 'ghost');
    this.total = this.queue.length;
    this.rocks = this.placeRocks(TUNE.rocks(n));
    for (let i = 0; i < TUNE.things(n); i++) this.things.push(this.newThing(i));
    this.say('night', { night: n });
  }
  placeRocks(count) {
    const rocks = [], r = this.rnd;
    for (let tries = 0; rocks.length < count && tries < 900; tries++) {
      const a = r() * Math.PI * 2, size = 0.42 + r() * 0.4, far = this.reachAt(a) - 0.7;
      if (far < 3.7) continue;
      const d = 3.7 + r() * (far - 3.7), x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (rocks.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + size + 1.9)) rocks.push({ x, z, r: size, seed: r() * 100 });
    }
    return rocks;
  }
  newThing(i) {
    const a = this.aim + Math.PI + (i ? 1.4 : 0), d = Math.max(5, this.reachAt(a));
    return { x: Math.sin(a) * d, z: -Math.cos(a) * d, vx: 0, vz: 0, up: 0, stay: 2.5 + i * 3, seen: 0, bite: 0, heading: a };
  }
  spawn(kind) {
    const s = SHIPS[kind], r = this.rnd, n = this.night;
    let best = null;
    for (let i = 0; i < 14; i++) { // an open bit of edge, away from the others and from the thing
      const a = r() * Math.PI * 2, d = this.reachAt(a) + 0.25, x = Math.sin(a) * d, z = -Math.cos(a) * d;
      let room = Math.min(d * 0.55, 5) + r();
      for (const o of this.ships) room = Math.min(room, Math.hypot(o.x - x, o.z - z));
      for (const o of this.things) room = Math.min(room, Math.hypot(o.x - x, o.z - z) - 1.2);
      for (const o of this.rocks) room = Math.min(room, (Math.hypot(o.x - x, o.z - z) - o.r) * 1.3);
      if (!best || room > best.room) best = { room, a, d, x, z };
    }
    // sides of the picture are nearer than its ends, so ships from there sail slower: every trip takes about as long
    const speed = s.speed * TUNE.pace(n) * clamp(best.d / 9, 0.55, 1.2);
    const ship = { kind, ...s, x: best.x, z: best.z, speed, know: 0, full: s.know * TUNE.memory(n), learnt: 0, heading: angleOf(-best.x, -best.z), state: 'sail', age: 0, lit: 0, side: 0, rock: null, danger: 0, id: (this.ids = (this.ids || 0) + 1) };
    if (kind === 'ghost') { ship.life = 17; ship.drift = r() < 0.5 ? 1 : -1; }
    else this.lose(ship, true);
    this.ships.push(ship);
    this.say('ship', { ship });
  }
  /* The way is forgotten: pick the rock it will drift onto */
  lose(s, fresh) {
    let best = null, score = 1e9;
    const least = fresh ? TUNE.doom : 5;
    for (const o of this.rocks) {
      const d = Math.hypot(o.x - s.x, o.z - s.z) - o.r, t = d / (s.speed * TUNE.lost), off = Math.abs(wrap(angleOf(o.x - s.x, o.z - s.z) - s.heading));
      const v = (t < least ? 40 + (least - t) * 10 : t) + off * 2.5;
      if (v < score) { score = v; best = o; }
    }
    s.rock = best; s.side = 0;
  }
  litBy(x, z) { return Math.max(0, 1 - Math.abs(wrap(angleOf(x, z) - this.aim)) / TUNE.beam); }
  blowHorn() {
    if (this.horn < 1 || this.over || this.done) return false;
    this.horn = 0; this.quiet = TUNE.hornTime;
    for (const s of this.ships) if (s.state === 'sail' && s.kind !== 'ghost') { s.know = s.full; s.rock = null; }
    this.say('horn');
    return true;
  }
  step(dt) {
    if (this.over) return;
    this.time += dt; this.clock += dt;
    // the lamp is heavy: it speeds up and slows down
    const gap = wrap(this.want - this.aim), speed = clamp(gap * 9, -TUNE.swing, TUNE.swing);
    this.spin += clamp(speed - this.spin, -22 * dt, 22 * dt);
    this.aim = wrap(this.aim + this.spin * dt);
    this.quiet = Math.max(0, this.quiet - dt);
    if (this.done) return;
    this.wait -= dt;
    const sailing = this.ships.filter((s) => s.state === 'sail').length;
    if (this.queue.length && (this.wait <= 0 && sailing < TUNE.atOnce(this.night) || (!sailing && this.wait < TUNE.gap(this.night) - 1.2))) {
      this.spawn(this.queue.shift()); this.wait = TUNE.gap(this.night) * (0.8 + this.rnd() * 0.4);
    }
    for (const s of this.ships) this.sail(s, dt);
    for (const t of this.things) this.swim(t, dt);
    this.ships = this.ships.filter((s) => s.state === 'sail' || (s.gone += dt) < 4);
    if (!this.over && !this.queue.length && !this.ships.some((s) => s.state === 'sail')) {
      this.done = true;
      const relit = this.lamps < TUNE.lamps;
      if (relit) this.lamps++;
      this.say('dawn', { home: this.homeTonight, lost: this.lostTonight, relit });
    }
  }
  sail(s, dt) {
    if (s.state !== 'sail') { // coming into harbour, or going down
      if (s.state === 'home') { const d = Math.hypot(s.x, s.z), k = Math.max(0, 1 - s.gone / 1.6); s.x -= (s.x / d) * s.speed * k * dt; s.z -= (s.z / d) * s.speed * k * dt; }
      return;
    }
    s.age += dt;
    const lit = this.litBy(s.x, s.z), d = Math.hypot(s.x, s.z), home = angleOf(-s.x, -s.z);
    s.held = lit > 0 ? (s.held || 0) + dt : 0;
    s.lit += ((lit > 0 ? 1 : 0) - s.lit) * Math.min(1, dt * 10);
    if (s.kind === 'ghost') {
      s.life -= dt;
      if (s.life <= 0) { s.state = 'fade'; s.gone = 0; return; }
      if (lit > 0) { s.heading = toward(s.heading, home, 3 * dt); this.move(s, s.speed, dt); if (!s.told) { s.told = true; this.say('ghost', { ship: s }); } }
      else { s.heading = toward(s.heading, home + s.drift * 1.6, 1 * dt); this.move(s, s.speed * 0.3, dt); }
      for (const o of this.rocks) this.keepOff(s, o, 0);
      if (Math.hypot(s.x, s.z) < TUNE.home) { s.state = 'curse'; s.gone = 0; this.loseLamp(s, 'curse'); }
      return;
    }
    if (lit > 0) { // light teaches the way, a big ship takes longer to turn around
      s.learnt += dt;
      if (s.learnt >= s.learn) { if (s.know <= 0) this.say('found', { ship: s }); s.know = s.full; s.rock = null; }
    } else {
      s.learnt = Math.max(0, s.learnt - dt * 0.6);
      if (s.know > 0 && (s.know -= dt) <= 0) { s.know = 0; this.lose(s); this.say('lost', { ship: s }); }
    }
    if (s.know > 0) {
      s.danger = 0;
      s.heading = toward(s.heading, this.wayHome(s, home), s.turn * dt);
      this.move(s, s.speed, dt);
      for (const o of this.rocks) this.keepOff(s, o, 0.12);
    } else {
      const o = s.rock, slow = s.speed * TUNE.lost * (lit > 0 ? 0.4 : 1); // it slows down while it reads the light
      s.heading = toward(s.heading, angleOf(o.x - s.x, o.z - s.z), s.turn * 0.55 * dt);
      this.move(s, slow, dt);
      const away = Math.min(...this.rocks.map((k) => Math.hypot(k.x - s.x, k.z - s.z) - k.r - s.size * 0.55));
      s.danger = clamp(1 - away / (s.speed * TUNE.lost) / 4.5, 0, 1);
      if (away <= 0) return this.wreck(s, 'rocks');
    }
    if (d < TUNE.home) {
      s.state = 'home'; s.gone = 0;
      this.people += s.people; this.saved++; this.homeTonight++;
      const was = this.horn; this.horn = Math.min(1, this.horn + 1 / TUNE.horn);
      if (this.horn > 0.999) this.horn = 1;
      this.say('home', { ship: s, ready: was < 1 && this.horn === 1 });
    }
  }
  move(s, v, dt) { s.x += Math.sin(s.heading) * v * dt; s.z -= Math.cos(s.heading) * v * dt; }
  /* Straight for the lighthouse, around any rock in between */
  wayHome(s, home) {
    const hx = Math.sin(home), hz = -Math.cos(home);
    let near = 1e9, way = home, side = 0;
    for (const o of this.rocks) {
      const dx = o.x - s.x, dz = o.z - s.z, ahead = dx * hx + dz * hz, across = dx * -hz + dz * hx, need = o.r + s.size * 0.6 + 0.45, dist = Math.hypot(dx, dz);
      if (ahead < 0 || ahead > 4 || Math.abs(across) > need || dist > near) continue;
      near = dist; side = s.side || (across > 0 ? -1 : 1);
      way = angleOf(dx, dz) + side * Math.asin(Math.min(1, need / dist)) * 1.05;
    }
    s.side = side;
    return way;
  }
  keepOff(s, o, room) {
    const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz), need = o.r + s.size * 0.55 + room;
    if (d < need && d > 0) { s.x += (dx / d) * (need - d) * 0.3; s.z += (dz / d) * (need - d) * 0.3; }
  }
  wreck(s, by) { s.state = by === 'rocks' ? 'wreck' : 'eaten'; s.gone = 0; this.lostTonight++; this.loseLamp(s, s.state); }
  loseLamp(ship, how) {
    this.lamps--;
    this.say(how, { ship });
    if (this.lamps <= 0) { this.over = true; this.say('over', { how, ship }); }
  }
  swim(t, dt) {
    t.stay -= dt; t.bite = Math.max(0, t.bite - dt);
    const hidden = this.quiet > 0 || t.stay > 0 || t.bite > 0;
    if (this.quiet > 0 && !t.fled) { t.fled = true; }
    if (t.fled && this.quiet <= 0) { t.fled = false; const f = this.newThing(this.things.indexOf(t)); t.x = f.x; t.z = f.z; t.vx = t.vz = 0; this.say('rise', { thing: t }); }
    t.up += ((hidden && t.bite <= 0 ? 0 : 1) - t.up) * Math.min(1, dt * (hidden ? 2.4 : 1.1));
    const lit = this.litBy(t.x, t.z);
    t.seen += ((lit > 0 ? 1 : 0) - t.seen) * Math.min(1, dt * 6);
    if (hidden) { t.vx *= 1 - dt * 2; t.vz *= 1 - dt * 2; t.x += t.vx * dt; t.z += t.vz * dt; return; }
    // it is slow to notice: it goes for a ship the light rests on, or else for where the light has settled. Quick sweeps don't draw it
    t.eye = toward(t.eye ?? this.aim, this.aim, 1.1 * dt);
    const d = Math.hypot(t.x, t.z), k = clamp(d, 4.2, Math.max(4.3, this.reachAt(t.eye) - 1.4));
    let gx = Math.sin(t.eye) * k, gz = -Math.cos(t.eye) * k, near = 1e9;
    for (const s of this.ships) if (s.state === 'sail' && s.kind !== 'ghost' && s.held > 0.8) { const e = Math.hypot(s.x - t.x, s.z - t.z); if (e < near) { near = e; gx = s.x; gz = s.z; } }
    const v = TUNE.thingSpeed(this.night), dx = gx - t.x, dz = gz - t.z, e = Math.hypot(dx, dz) || 1, go = Math.min(v, e * 1.6);
    let ax = (dx / e) * go - t.vx, az = (dz / e) * go - t.vz; const al = Math.hypot(ax, az), most = v * 1.25 * dt;
    if (al > most) { ax *= most / al; az *= most / al; }
    t.vx += ax; t.vz += az;
    t.x += t.vx * dt; t.z += t.vz * dt;
    const r = Math.hypot(t.x, t.z); // it can't come ashore, so it circles the island
    if (r < 3.6) { t.x *= 3.6 / r; t.z *= 3.6 / r; const side = Math.sign(wrap(t.eye - angleOf(t.x, t.z))) || 1; t.vx += -t.z / 3.6 * side * v * dt * 2; t.vz += t.x / 3.6 * side * v * dt * 2; }
    for (const o of this.things) if (o !== t) { const x = t.x - o.x, z = t.z - o.z, q = Math.hypot(x, z) || 1; if (q < 3) { t.x += (x / q) * (3 - q) * dt; t.z += (z / q) * (3 - q) * dt; } }
    if (Math.hypot(t.vx, t.vz) > 0.1) t.heading = toward(t.heading, angleOf(t.vx, t.vz), 2.2 * dt);
    for (const s of this.ships) if (s.state === 'sail' && s.kind !== 'ghost' && s.age > 1.5 && Math.hypot(s.x - t.x, s.z - t.z) < 0.45 + s.size * 0.3) {
      t.bite = 2.6; t.stay = Math.max(2, 11 - this.night); // fed, it stays under for a while
       t.vx *= 0.2; t.vz *= 0.2; s.thing = t; this.wreck(s, 'thing'); break;
    }
  }
}
