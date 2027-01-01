/* Thirty Second Castle: the rules, the junk and the physics. No drawing here. Lengths are in metres, y goes up. */
const RULES = {
  build: [30, 25, 20, 15, 10], // seconds to build in each round
  wins: 3, // rounds to win a match, so the best of 5
  side: 11, // each castle stands this far from the middle
  half: 3.8, // half the width of a castle's stone floor
  floor: 0.7, // height of that floor
  cat: 5.7, // the catapults stand this far from the middle
  hand: 2.3, // height a shot leaves the catapult at
  slow: 8, fast: 19.5, // speed of the weakest and the strongest shot
  wind: 1.7, // strongest wind, as a push in m/s²
  tip: 1.0, // a king leaning more than this (radians) has fallen
  angry: 5, // from each player’s 6th shot on, every shot hits harder
  punch: 3, // a thrown thing weighs this much more than it does in a castle
  tiles: 14,
};
/* parts: boxes [x, y, half width, half height] or circles [x, y, r]. d is density. */
const KINDS = {
  brick: { name: 'brick', a: 'a brick', parts: [[0, 0, 0.6, 0.3]], d: 1.9, snd: 'stone' },
  block: { name: 'stone', a: 'a stone', parts: [[0, 0, 0.45, 0.45]], d: 2.2, snd: 'stone' },
  plank: { name: 'plank', a: 'a plank', parts: [[0, 0, 1.6, 0.14]], d: 1, snd: 'wood' },
  table: { name: 'table', a: 'the table', parts: [[0, 0.76, 1.3, 0.12], [-1.12, -0.12, 0.11, 0.76], [1.12, -0.12, 0.11, 0.76]], d: 1.2, snd: 'wood' },
  tub: { name: 'bathtub', a: 'the bathtub', parts: [[0, -0.33, 0.85, 0.14], [-0.98, 0.02, 0.13, 0.45], [0.98, 0.02, 0.13, 0.45]], d: 2, snd: 'metal' },
  piano: { name: 'piano', a: 'the piano', parts: [[0, 0, 0.95, 0.68]], d: 1.6, snd: 'piano' },
  fridge: { name: 'fridge', a: 'the fridge', parts: [[0, 0, 0.48, 0.95]], d: 1.1, snd: 'metal' },
  sofa: { name: 'sofa', a: 'the sofa', parts: [[0, 0, 1.1, 0.46]], d: 0.7, snd: 'soft' },
  barrel: { name: 'barrel', a: 'the barrel', parts: [[0, 0, 0.42, 0.55]], d: 1, snd: 'wood' },
  tyre: { name: 'tire', a: 'the tire', parts: [[0, 0, 0.48]], d: 0.9, snd: 'soft', bounce: 0.45 },
  clock: { name: 'grandfather clock', a: 'the grandfather clock', parts: [[0, 0, 0.35, 1.1]], d: 1, snd: 'clock' },
  arcade: { name: 'arcade machine', a: 'the arcade machine', parts: [[0, 0, 0.48, 0.95]], d: 1.2, snd: 'arcade' },
  tv: { name: 'TV', a: 'the TV', parts: [[0, 0, 0.55, 0.42]], d: 1, snd: 'metal' },
  cow: { name: 'plastic cow', a: 'the plastic cow', parts: [[0, 0, 0.95, 0.6]], d: 0.8, snd: 'cow' },
  turnip: { name: 'turnip', a: 'a turnip', parts: [[0, 0, 0.36]], d: 1.5, snd: 'soft' },
};
const ALWAYS = ['table', 'plank', 'plank', 'brick', 'brick', 'brick', 'brick', 'block', 'block'];
const BIG = ['tub', 'piano', 'fridge', 'sofa', 'barrel', 'tyre', 'clock', 'arcade', 'tv', 'cow'];
const LIST = Object.keys(KINDS);
/* Numbers that look random but are the same on both phones */
function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const newSeed = () => Math.floor(Math.random() * 4294967296);
/* Both players get the same pile */
function pileOf(seed) {
  const big = [...BIG], rnd = dice(seed);
  for (let i = big.length; i > 1; ) { const j = Math.floor(rnd() * i--); [big[i], big[j]] = [big[j], big[i]]; }
  return [...ALWAYS, ...big.slice(0, RULES.tiles - ALWAYS.length)];
}
const windOf = (seed, turn) => Math.round((dice(seed + turn * 7919)() * 2 - 1) * RULES.wind * 10) / 10;
/* How much harder a player's nth shot (from 0) hits */
const anger = (n) => (RULES.punch * (n < RULES.angry ? 1 : 1.5 + (n - RULES.angry) * 0.4));

/* ---------- shapes, for finding a free spot while building ---------- */
function shapesOf(kind, x, y, a) {
  const c = Math.cos(a), s = Math.sin(a), at = (px, py) => [x + px * c - py * s, y + px * s + py * c];
  return KINDS[kind].parts.map((p) => (p.length === 3 ? { r: p[2], c: at(p[0], p[1]) } : boxShape(p, at)));
}
const boxShape = ([px, py, w, h], at) => ({ v: [at(px - w, py - h), at(px + w, py - h), at(px + w, py + h), at(px - w, py + h)] });
const plain = (x, y, w, h) => boxShape([x, y, w, h], (a, b) => [a, b]);
const dot = (p, ax) => p[0] * ax[0] + p[1] * ax[1];
function reach(s, ax) {
  if (s.r) { const m = dot(s.c, ax); return [m - s.r, m + s.r]; }
  let lo = Infinity, hi = -Infinity;
  for (const p of s.v) { const m = dot(p, ax); if (m < lo) lo = m; if (m > hi) hi = m; }
  return [lo, hi];
}
function touching(A, B) {
  const axes = [[1, 0], [0, 1]];
  for (const s of [A, B]) if (s.v) for (const i of [0, 1]) { const dx = s.v[i + 1][0] - s.v[i][0], dy = s.v[i + 1][1] - s.v[i][1], l = Math.hypot(dx, dy); axes.push([dy / l, -dx / l]); }
  for (const [r, o] of [[A, B], [B, A]]) if (r.r) {
    const pts = o.v || [o.c]; let best = null, d0 = Infinity;
    for (const p of pts) { const d = Math.hypot(p[0] - r.c[0], p[1] - r.c[1]); if (d < d0) { d0 = d; best = p; } }
    if (d0 > 1e-6) axes.push([(best[0] - r.c[0]) / d0, (best[1] - r.c[1]) / d0]);
  }
  for (const ax of axes) { const a = reach(A, ax), b = reach(B, ax); if (a[1] <= b[0] + 0.012 || b[1] <= a[0] + 0.012) return false; }
  return true;
}

/* ---------- the field ---------- */
const KING = { w: 0.42, h: 0.75 };
class Field {
  /* state: { P: [[owner, kind, x, y, angle]...] in millimetres and thousandths, K: [[x, y, angle] for each king], A: [[ammo], [ammo]], fell } */
  constructor(state) {
    this.world = new planck.World({ gravity: { x: 0, y: -10 }, allowSleep: true });
    this.pieces = []; this.kings = []; this.shot = null; this.onHit = null;
    const ground = this.world.createBody();
    ground.createFixture({ shape: new planck.Box(60, 1, { x: 0, y: -1 }, 0), friction: 0.8 });
    for (const i of [0, 1]) {
      ground.createFixture({ shape: new planck.Box(RULES.half, RULES.floor / 2, { x: this.cx(i), y: RULES.floor / 2 }, 0), friction: 0.9 });
      const b = this.world.createBody({ type: 'static', position: { x: this.cx(i), y: RULES.floor + KING.h }, angularDamping: 0.6 });
      const at = state?.K?.[i]; if (at) b.setTransform({ x: at[0] / 1000, y: at[1] / 1000 }, at[2] / 1000);
      // heavy at the feet, so a nudge doesn't topple him
      b.createFixture({ shape: new planck.Box(KING.w, KING.h * 0.35, { x: 0, y: -KING.h * 0.65 }, 0), density: 3.4, friction: 0.8 });
      b.createFixture({ shape: new planck.Box(KING.w * 0.8, KING.h * 0.65, { x: 0, y: KING.h * 0.35 }, 0), density: 0.7, friction: 0.5 });
      this.kings.push({ king: true, owner: i, body: b, fallen: false }); b.setUserData(this.kings[i]);
    }
    this.world.on('post-solve', (c, imp) => {
      const n = Math.max(0, ...imp.normalImpulses);
      if (n < 0.7) return;
      const a = c.getFixtureA().getBody().getUserData(), b = c.getFixtureB().getBody().getUserData();
      if (this.shot && (a === this.shot || b === this.shot) && !this.shot.hit) this.shot.hit = this.steps;
      this.onHit?.(a, b, n);
    });
    this.steps = 0; this.fell = -1; this.gone = 0;
    for (const [owner, k, x, y, a] of state?.P || []) this.place(LIST[k], x / 1000, y / 1000, a / 1000, owner, true);
  }
  get time() { return this.steps / 60; }
  /* The castles as plain whole numbers. Every shot starts from these, so both phones start it from exactly the same place. */
  castle(owner) { return this.pieces.filter((o) => o.owner === owner).map((o) => { const p = o.body.getPosition(); return [owner, LIST.indexOf(o.kind), Math.round(p.x * 1000), Math.round(p.y * 1000), Math.round(o.body.getAngle() * 1000)]; }); }
  kingsNow() { return this.kings.map(({ body }) => { const p = body.getPosition(); return [Math.round(p.x * 1000), Math.round(p.y * 1000), Math.round(body.getAngle() * 1000)]; }); }
  cx(i) { return i ? RULES.side : -RULES.side; }
  add(kind, x, y, a, owner, heavy = 1, bullet = false, asleep = false) {
    const K = KINDS[kind], body = this.world.createBody({ type: 'dynamic', position: { x, y }, angle: a, bullet, awake: !asleep, angularDamping: K.parts[0].length === 3 ? 1.6 : 0.15 });
    for (const p of K.parts)
      body.createFixture({ shape: p.length === 3 ? new planck.Circle({ x: p[0], y: p[1] }, p[2]) : new planck.Box(p[2], p[3], { x: p[0], y: p[1] }, 0), density: K.d * heavy, friction: 0.75, restitution: K.bounce || 0.05 });
    const o = { kind, owner, body };
    body.setUserData(o);
    return o;
  }
  place(kind, x, y, a, owner, asleep = false) { const o = this.add(kind, x, y, a, owner, 1, false, asleep); this.pieces.push(o); return o; }
  remove(o) { this.world.destroyBody(o.body); this.pieces = this.pieces.filter((p) => p !== o); }
  /* The piece under a point, with some room for a finger */
  at(x, y, owner, near = 0.25) {
    let best = null, d0 = near;
    for (const o of this.pieces) {
      if (o.owner !== owner) continue;
      const q = o.body.getLocalPoint({ x, y });
      for (const p of KINDS[o.kind].parts) {
        const d = p.length === 3 ? Math.hypot(q.x - p[0], q.y - p[1]) - p[2] : Math.max(Math.abs(q.x - p[0]) - p[2], Math.abs(q.y - p[1]) - p[3]);
        if (d < d0) { d0 = d; best = o; }
      }
    }
    return best;
  }
  /* Where a held piece would come to rest if let go here: up out of anything it overlaps, then straight down */
  landing(kind, x, y, a, owner) {
    const cx = this.cx(owner), lim = RULES.half - 0.35, others = [plain(cx, RULES.floor - 1, 60, 1), plain(cx, RULES.floor + KING.h, KING.w, KING.h)];
    for (const o of this.pieces) if (o.owner === owner) { const p = o.body.getPosition(); others.push(...shapesOf(o.kind, p.x, p.y, o.body.getAngle())); }
    const clash = (px, py) => { const mine = shapesOf(kind, px, py, a); return others.some((o) => mine.some((m) => touching(m, o))); };
    x = Math.max(cx - lim, Math.min(cx + lim, x)); y = Math.max(RULES.floor, Math.min(7.5, y));
    let px = x;
    if (clash(x, y)) {
      up: for (let k = 0; k < 160; k++) for (const dx of [0, 0.1, -0.1, 0.2, -0.2])
        if (!clash(x + dx, y + k * 0.07)) { px = x + dx; y += k * 0.07; break up; }
    }
    for (let k = 0; k < 160 && !clash(px, y - 0.08); k++) y -= 0.08;
    for (let k = 0; k < 8 && !clash(px, y - 0.01); k++) y -= 0.01;
    return { x: px, y };
  }
  fire(owner, kind, speed, angle, wind, heavy) {
    const dir = owner ? -1 : 1;
    this.shot = this.add(kind, dir * -RULES.cat, RULES.hand, 0, -1, heavy, true);
    Object.assign(this.shot, { shot: true, hit: 0, wind, by: owner, start: this.steps });
    this.shot.body.setLinearVelocity({ x: dir * Math.cos(angle) * speed, y: Math.sin(angle) * speed });
    this.shot.body.setAngularVelocity(-dir * 2.2);
  }
  /* Where a thing was one step ago. The picture is drawn in between the two, since screens and steps never quite keep time */
  mark(o) { const p = o.body.getPosition(); o.x0 = p.x; o.y0 = p.y; o.a0 = o.body.getAngle(); }
  seen(o, part) { const p = o.body.getPosition(), a = o.body.getAngle(); return o.x0 === undefined || part >= 1 ? { x: p.x, y: p.y, a } : { x: o.x0 + (p.x - o.x0) * part, y: o.y0 + (p.y - o.y0) * part, a: o.a0 + (a - o.a0) * part }; }
  endShot() { if (this.shot) { this.world.destroyBody(this.shot.body); this.shot = null; } }
  step(dt = 1 / 60) {
    for (const o of this.pieces) this.mark(o); for (const o of this.kings) this.mark(o); if (this.shot) this.mark(this.shot);
    this.steps++;
    if (this.shot) {
      const b = this.shot.body, p = b.getPosition();
      if (!this.shot.hit) b.applyForceToCenter({ x: this.shot.wind * b.getMass(), y: 0 }, true);
      // a king stands firm until something is coming at him
      for (const k of this.kings) if (k.body.isStatic() && Math.abs(p.x - this.cx(k.owner)) < RULES.half + 1.6) k.body.setType('dynamic');
    }
    this.world.step(dt, 10, 6);
    for (const k of this.kings) if (!k.fallen && !k.body.isStatic()) {
      const p = k.body.getPosition();
      if (Math.abs(k.body.getAngle()) > RULES.tip || p.y < RULES.floor + 0.25 || Math.abs(p.x - this.cx(k.owner)) > RULES.half + 0.3) { k.fallen = this.steps; if (this.fell < 0) this.fell = k.owner; }
    }
  }
  /* One step of a shot being played. Says 'crumble' when the thrown piece breaks up and 'done' when everything has come to rest. Counted in steps, never in seconds, so it goes the same on both phones */
  play() {
    this.step();
    const s = this.shot;
    if (s) {
      const p = s.body.getPosition();
      if (s.hit ? this.steps - s.hit > 96 : Math.abs(p.x) > 30 || this.steps - s.start > 600) { this.spent = { kind: s.kind, x: p.x, y: p.y }; this.endShot(); this.gone = this.steps; return 'crumble'; }
      return '';
    }
    const t = this.steps - this.gone;
    return (t > 20 && this.still()) || t > 480 ? 'done' : '';
  }
  still(limit = 0.12) {
    return [...this.pieces, ...this.kings].every(({ body: b }) => { if (b.isStatic() || !b.isAwake()) return true; const v = b.getLinearVelocity(); return Math.hypot(v.x, v.y) < limit && Math.abs(b.getAngularVelocity()) < limit * 1.5; });
  }
  /* Everything that is no longer on its castle's stone floor */
  loose(owner) {
    return this.pieces.filter((o) => { if (o.owner !== owner) return false; const p = o.body.getPosition(); return p.y < RULES.floor + 0.08 || Math.abs(p.x - this.cx(owner)) > RULES.half + 0.15; });
  }
}
/* The path of a shot, for the dots and for tests */
function flight(owner, speed, angle, wind, t) {
  const dir = owner ? -1 : 1;
  return { x: dir * (-RULES.cat + Math.cos(angle) * speed * t) + (wind * t * t) / 2, y: RULES.hand + Math.sin(angle) * speed * t - 5 * t * t };
}
