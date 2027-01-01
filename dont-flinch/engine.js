/* engine.js: the rules, with no picture. Lengths are centimeters from the wheel's middle, y points down, the wheel is 100 across its radius */
const TUNE = { knives: 6, lives: 3, flight: 0.3, peek: 3.2, reveal: 0.8, trim: 5, close: 11, nice: 20, safe: 34 };
/* How Lou is strapped on: head, then each elbow and hand, then each knee and foot */
const POSES = [
  { head: [0, -44], arms: [[[-32, -38], [-54, -56]], [[32, -38], [54, -56]]], legs: [[[-20, 40], [-33, 70]], [[20, 40], [33, 70]]] },
  { head: [0, -44], arms: [[[-32, -14], [-60, -4]], [[32, -14], [60, -4]]], legs: [[[-13, 42], [-17, 74]], [[13, 42], [17, 74]]] },
  { head: [0, -44], arms: [[[-27, -46], [-33, -74]], [[34, -26], [64, -24]]], legs: [[[-14, 42], [-19, 76]], [[32, 28], [60, 42]]] },
];
function bodyOf(pose) {
  const list = [{ a: [0, -22], b: [0, 8], r: 12 }, { a: pose.head, b: pose.head, r: 11, part: 'head' }];
  pose.arms.forEach(([e, h], i) => { list.push({ a: [i ? 9 : -9, -25], b: e, r: 5 }, { a: e, b: h, r: 5, part: 'hand' + i }, { a: h, b: h, r: 6.5, part: 'hand' + i }); });
  pose.legs.forEach(([k, f], i) => { list.push({ a: [i ? 6 : -6, 11], b: k, r: 6.5 }, { a: k, b: f, r: 6.5, part: 'foot' + i }, { a: f, b: f, r: 8, part: 'foot' + i }); });
  return list;
}
const gap = (s, x, y) => {
  const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], len = dx * dx + dy * dy, k = len ? Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / len)) : 0;
  return Math.hypot(x - s.a[0] - dx * k, y - s.a[1] - dy * k) - s.r;
};
/* What each show is like */
function showOf(n) {
  const blind = n >= 6 && n % 3 === 0, dark = n >= 4 && n % 3 === 1;
  return {
    blind, dark, pose: (n - 1) % 3,
    speed: blind ? Math.min(23 + (n - 6) * 1.8, 50) : Math.min(20 + (n - 1) * 4, 80),
    turn: blind || n < 3 || n === 4 ? 'steady' : n === 3 ? 'flip' : n === 5 ? 'swing' : ['lurch', 'flip', 'swing', 'flip'][n % 4],
    drift: blind || n < 5 ? 0 : Math.min(3 + (n - 5) * 0.8, 10),
    goal: Math.min(200 + (n - 1) * 32, 520) * (blind ? 0.6 : 1),
    drain: n < 2 ? 0 : blind ? 2 : Math.min(1.5 + n * 0.5, 8),
  };
}
class Act {
  constructor(n = 1, rnd = Math.random) { this.rnd = rnd; this.lives = TUNE.lives; this.points = 0; this.angle = 0; this.events = []; this.start(n); }
  say(type, more) { this.events.push({ type, ...more }); }
  start(n) {
    Object.assign(this, { n, show: showOf(n), t: 0, state: 'play', wait: 0, knives: TUNE.knives, meter: 0, streak: 0, stuck: [], fly: null, reveal: 0, begun: false, clean: true, x: 0, way: this.rnd() < 0.5 ? -1 : 1, called: '' });
    this.body = bodyOf(POSES[this.show.pose]); this.call(); this.say('show', { n });
  }
  call() { const all = ['head', 'hand0', 'hand1', 'foot0', 'foot1'].filter((p) => p !== this.called); this.called = all[Math.floor(this.rnd() * all.length)]; this.say('call', { part: this.called }); }
  /* Turning speed right now, in radians a second */
  spin(t = this.t) {
    const s = this.show.speed * Math.PI / 180 * this.way;
    if (this.show.turn === 'swing') return s * (1 + 0.6 * Math.sin(t * 0.9));
    if (this.show.turn === 'flip') return s * 1.1 * Math.max(-1, Math.min(1, 4 * Math.sin((t + 1.2) * Math.PI / 5)));
    if (this.show.turn === 'lurch') { const u = t % 3; return s * 1.5 * Math.min(1, Math.max(0, u / 0.3), Math.max(0, (2.1 - u) / 0.3)); }
    return s;
  }
  get lightsOut() { if (!this.show.dark || this.state !== 'play') return false; const u = this.t % 2.9; return this.t > 2.9 && u > 1.5 && u < 1.5 + Math.min(0.75 + (this.n - 4) * 0.05, 1.2); }
  get covered() { return this.show.blind && this.state === 'play' && this.t > TUNE.peek && !this.reveal; }
  get ready() { return this.state === 'play' && !this.fly && this.knives > 0 && !this.reveal && !(this.show.blind && this.t < TUNE.peek + 0.3); }
  local(x, y, angle = this.angle) { const c = Math.cos(angle), s = Math.sin(angle), u = x - this.x; return [u * c + y * s, y * c - u * s]; }
  measure(x, y) {
    let all = 1e9, part = 1e9;
    for (const s of this.body) { const g = gap(s, x, y); all = Math.min(all, g); if (s.part === this.called) part = Math.min(part, g); }
    return { all, part };
  }
  /* What a knife thrown right now would come close to: the blindfold's sound */
  hear(x, y) { return this.measure(...this.local(x, y, this.angle + this.spin() * TUNE.flight)); }
  throw(x, y) { if (!this.ready) return false; this.fly = { x, y, t: 0 }; this.knives--; this.begun = true; this.say('throw'); return true; }
  land() {
    const { x, y } = this.fly, [u, v] = this.local(x, y), { all, part } = this.measure(u, v); this.fly = null;
    if (this.show.blind) this.reveal = TUNE.reveal;
    const e = { u, v, all, part, points: 0, called: this.called };
    if (Math.hypot(u, v) > 104) e.kind = 'off';
    else if (all < 0) { e.kind = 'hit'; this.lives--; this.clean = false; }
    else {
      e.kind = part <= TUNE.trim ? 'trim' : part <= TUNE.close ? 'close' : part <= TUNE.nice ? 'nice' : part <= TUNE.safe ? 'safe' : all <= TUNE.close ? 'wrong' : 'dull';
      if (e.kind === 'wrong') e.points = 20; else if (e.kind !== 'dull') e.points = Math.round(100 * (1 - part / TUNE.safe)) + (e.kind === 'trim' ? 50 : 0);
    }
    this.streak = e.kind === 'trim' || e.kind === 'close' ? this.streak + 1 : 0; e.streak = this.streak;
    if (this.streak > 1) e.points += Math.min(50, (this.streak - 1) * 10);
    if (e.kind !== 'off') this.stuck.push({ u, v, hit: e.kind === 'hit' });
    this.points += e.points; this.meter = Math.min(this.show.goal, this.meter + e.points); this.say('land', e);
    if (this.lives <= 0) return this.finish('hit');
    if (this.meter >= this.show.goal) {
      const spare = this.knives * 30, back = this.clean && this.lives < TUNE.lives; this.points += spare; if (back) this.lives++;
      this.state = 'clear'; this.wait = 3.2; this.knivesLeft = this.knives; return this.say('clear', { spare, back });
    }
    if (!this.knives) {
      const free = e.kind === 'hit'; if (!free) this.lives--; this.clean = false;
      if (this.lives <= 0) return this.finish('bored');
      this.knives = TUNE.knives; this.meter *= 0.5; this.streak = 0; this.stuck = []; this.say('again', { free });
    }
    this.call();
  }
  finish(how) { this.state = 'over'; this.say('over', { how }); }
  step(dt) {
    this.t += dt; if (this.state !== 'over') this.angle += this.spin() * dt;
    this.x = this.show.drift * Math.sin(this.t * 0.8);
    this.reveal = Math.max(0, this.reveal - dt);
    if (this.fly) { this.fly.t += dt; if (this.fly.t >= TUNE.flight) this.land(); }
    else if (this.state === 'play' && this.begun && !this.reveal) this.meter = Math.max(0, this.meter - this.show.drain * dt);
    if (this.state === 'clear' && (this.wait -= dt) <= 0) this.start(this.n + 1);
  }
}
