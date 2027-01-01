/* Ship's Doctor: the rules, with no drawing. The table is 400 wide and 540 high; all distances are in those units.
   The forceps are where the hand holds them, plus how far the ship throws them, minus how far the patient shakes. */
export const TUNE = {
  lives: 3, lifeEvery: 5, tip: 5, touch: 0.15, again: 1, // a touch costs this much strength, at most once per `again` seconds
  throw: 50, // how far a full wave pushes the forceps
  relief: 0.1, calm: 7, // strength back per thing taken out; seconds a shushed patient stays quiet
  talkFrom: 4, darkFrom: 6,
};
/* r: size, heavy: how much harder the ship pulls on it */
export const THINGS = {
  splinter: { r: 5, heavy: 1, pts: 10, from: 1, name: 'Splinter' }, bullet: { r: 8, heavy: 1.2, pts: 15, from: 2, name: 'Bullet' }, crab: { r: 12, heavy: 1, pts: 30, from: 3, name: 'One crab' },
  hook: { r: 9, heavy: 1, pts: 15, from: 4, name: 'Fish hook' }, tooth: { r: 9, heavy: 1, pts: 20, from: 5, name: 'Shark tooth' }, coin: { r: 10, heavy: 1.1, pts: 25, from: 6, name: 'Gold coin' },
  teeth: { r: 12, heavy: 1, pts: 25, from: 7, name: 'Someone else’s teeth' }, ball: { r: 14, heavy: 1.5, pts: 40, from: 9, name: 'Cannonball' },
};
const ramp = (n, a, b, from, to) => a + (b - a) * Math.max(0, Math.min(1, (n - from) / (to - from)));
/* What patient number n is like */
export function level(n) {
  return {
    amp: n === 1 ? 0.22 : ramp(n, 0.36, 1, 2, 15), gap: ramp(n, 3.8, 1.7, 1, 16), clear: ramp(n, 17, 9, 1, 15),
    time: ramp(n, 1, 0.72, 4, 20), talk: n >= TUNE.talkFrom && (n === TUNE.talkFrom || n % 3 !== 2), shake: ramp(n, 3.5, 7, 4, 16), dark: n < TUNE.darkFrom ? 0 : ramp(n, 0.45, 1, TUNE.darkFrom, 14),
  };
}
const SHAPES = [
  { pts: [[0.5, 0], [0.42, 0.35], [0.58, 0.7], [0.5, 1]], easy: 1 }, { pts: [[0.15, 0], [0.2, 0.25], [0.85, 0.42], [0.85, 0.62], [0.2, 0.78], [0.2, 1]] }, { pts: [[0.05, 0], [0.05, 0.6], [0.5, 1], [0.95, 0.65], [0.95, 0.2]] },
  { pts: [[0, 0], [0.95, 0.2], [0.05, 0.5], [0.95, 0.8], [0.3, 1]] }, { pts: [[0, 0], [0.02, 0.9], [1, 0.95]], easy: 1 }, { pts: [[0, 0.1], [0.9, 0], [1, 0.6], [0.75, 1], [0.1, 0.95]] },
  { pts: [[0, 1], [0.1, 0.15], [0.5, 0.1], [0.55, 0.9], [0.95, 0.9], [1, 0.1]] }, { pts: [[0, 0.5], [0.3, 0.05], [0.65, 0.95], [1, 0.45]], easy: 1 }, { pts: [[0.5, 0], [0.05, 0.3], [0.5, 0.55], [0.95, 0.75], [0.5, 1]] },
];
const SLOTS = { 1: [[[70, 150, 260, 300]]], 2: [[[58, 145, 134, 325], [208, 145, 134, 325]], [[62, 140, 276, 155], [62, 318, 276, 155]]], 3: [[[56, 140, 138, 165], [206, 140, 138, 165], [64, 325, 272, 148]], [[64, 140, 272, 148], [56, 308, 138, 165], [206, 308, 138, 165]]] };
const near = 6; // samples are this far apart

function smooth(pts) { // a round line through the points, in even steps
  const out = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  out.push(pts.at(-1));
  const line = [out[0]]; let left = near;
  for (let i = 1; i < out.length; i++) { let [x, y] = out[i - 1]; const [u, v] = out[i]; let d = Math.hypot(u - x, v - y); while (d >= left) { x += (u - x) * left / d; y += (v - y) * left / d; line.push([x, y]); d -= left; left = near; } left -= d; }
  return line;
}
function carve(slot, kind, clear, easy, R) {
  const r = THINGS[kind].r, w = r + clear, [X, Y, W, H] = slot, m = w + 6;
  for (let tries = 0; tries < 80; tries++) {
    const s = SHAPES[Math.floor(R() * SHAPES.length)]; if ((easy || tries > 60) && !s.easy) continue;
    const fx = R() < 0.5, fy = !easy && R() < 0.35;
    const line = smooth(s.pts.map(([x, y], i) => [X + m + (W - 2 * m) * Math.max(0, Math.min(1, (fx ? 1 - x : x) + (i ? R() - 0.5 : 0) * 0.08)), Y + m + (H - 2 * m) * Math.max(0, Math.min(1, (fy ? 1 - y : y)))]));
    const n = line.length, wide = n > 30 ? Math.floor(n * (0.4 + R() * 0.25)) : -99;
    const path = line.map(([x, y], i) => ({ x, y, w: w + Math.max(0, 7 - i * 1.4) + Math.max(0, 6 - (n - 1 - i) * 1.5) + 8 * Math.exp(-(((i - wide) / 3.2) ** 2)) }));
    let ok = n > 14; // no two bends may run into each other
    for (let i = 0; i < n && ok; i += 2) for (let j = i + Math.ceil((w * 2 + 14) / near * 1.45); j < n; j += 2) if (Math.hypot(path[i].x - path[j].x, path[i].y - path[j].y) < path[i].w + path[j].w + 5) { ok = false; break; }
    if (ok || (tries > 78 && n > 8)) return { kind, path, at: n - 1, out: false, face: 1, rest: 1, seed: R() };
  }
  const [x, y] = [X + W / 2, Y + m], k = Math.max(9, Math.floor((H - 2 * m) / near)); // always fits
  return { kind, path: Array.from({ length: k }, (_, i) => ({ x, y: y + i * near, w: w + Math.max(0, 7 - i * 1.4) })), at: k - 1, out: false, face: 1, rest: 1, seed: R() };
}

export class Game {
  constructor({ patient = 1, rnd = Math.random } = {}) {
    Object.assign(this, { R: rnd, t: 0, lives: TUNE.lives, saved: 0, points: 0, events: [], over: false, waves: [], hand: [310, 122], tip: [310, 122], n: patient - 1, last: '' });
    this.admit();
  }
  say(type, data = {}) { this.events.push({ type, ...data }); }
  admit() {
    this.n++; const n = this.n, L = (this.L = level(n)), R = this.R;
    const pool = Object.keys(THINGS).filter((k) => THINGS[k].from <= n), k = n === 1 ? 1 : n < 5 ? 2 : n < 10 ? (R() < 0.4 ? 3 : 2) : R() < 0.65 ? 3 : 2;
    const fresh = pool.find((p) => THINGS[p].from === n), list = fresh ? [fresh] : [];
    while (list.length < k) { const p = pool[Math.floor(R() * pool.length)]; if (!list.includes(p) || (pool.length < k)) list.push(p); }
    if (k === 3) list.sort((a, b) => THINGS[a].r - THINGS[b].r); // the big one gets the big space
    const sets = SLOTS[k], pick = Math.floor(R() * sets.length), slots = k === 3 && pick === 1 ? [sets[1][1], sets[1][2], sets[1][0]] : sets[pick];
    this.wounds = list.map((kind, i) => carve(slots[i], kind, L.clear, n < 3, R));
    const len = this.wounds.reduce((a, w) => a + w.path.length * near, 0);
    this.time = (11 + k * 7 + len / 26) * L.time * (n < 3 ? 1.5 : 1);
    Object.assign(this, { phase: 'in', clock: 0, hp: 1, hurtAt: -9, touches: 0, hand: [310, 122], tip: [310, 122], hit: false, where: null, idx: 0, held: null, lock: 0, talking: 0, quiet: 3 + R() * 3, tug: null, tugIn: 2, shakeX: 0, shakeY: 0 });
    this.waves = this.waves.filter((w) => w.t < this.t); this.sea(); this.say('admit', { n });
  }
  /* Waves are made ahead of time, so the sea can be shown before it arrives */
  sea() {
    while (!this.waves.length || this.waves.at(-1).t < this.t + 9) {
      const l = this.waves.at(-1), L = this.L, R = this.R;
      this.waves.push({ t: (l ? Math.max(l.t + l.d, this.t) : this.t + 1) + L.gap * (0.75 + R() * 0.5), d: 2.1 + R() * 0.7, a: L.amp * (0.7 + R() * 0.3) * (R() < 0.18 ? 1.2 : 1), s: R() < 0.5 ? -1 : 1 });
    }
    while (this.waves[0].t + this.waves[0].d < this.t - 2) this.waves.shift();
  }
  roll(t = this.t) { let a = 0.05 * Math.sin(t * 1.1); for (const w of this.waves) { const u = (t - w.t) / w.d; if (u > 0 && u < 1) a += w.a * w.s * 1.3 * Math.sin(u * 2 * Math.PI) * Math.sin(u * Math.PI); } return a; }
  height(t) { let h = 0; for (const w of this.waves) { const u = (t - w.t) / w.d; if (u > 0 && u < 1) h += w.a * Math.sin(u * Math.PI) ** 2; } return h; }
  get push() { // everything that moves the forceps without the player
    const k = this.held ? THINGS[this.held.kind].heavy : 1, a = this.roll(); let x = a * TUNE.throw * k, y = Math.abs(a) * 7;
    if (this.tug && this.tug.t > 0) x += this.tug.s * this.L.clear * 0.95 * Math.sin(Math.min(1, this.tug.t / 0.55) * Math.PI);
    return [x - this.shakeX, y - this.shakeY];
  }
  /* The nearest place inside the wound, looking only along the stretch the forceps are in */
  keep(x, y) {
    if (!this.where) return [Math.max(24, Math.min(376, x)), Math.max(118, Math.min(505, y)), false];
    const P = this.where.path, r = this.held ? THINGS[this.held.kind].r : TUNE.tip; let best = 1e9, bi = 0, dn = 1e9, ni = 0;
    for (let i = Math.max(0, this.idx - 5); i <= Math.min(P.length - 1, this.idx + 5); i++) { const d = Math.hypot(x - P[i].x, y - P[i].y), o = d - (P[i].w - r); if (o < best) { best = o; bi = i; } if (d < dn) { dn = d; ni = i; } }
    this.idx = ni; if (best <= 0) return [x, y, false];
    const p = P[bi], d = Math.hypot(x - p.x, y - p.y), m = p.w - r; return [p.x + (x - p.x) * m / d, p.y + (y - p.y) * m / d, true];
  }
  travel(x, y) { // in small steps, stopping at the first wall
    const [a, b] = this.tip, d = Math.hypot(x - a, y - b), n = Math.max(1, Math.ceil(d / 4)); let hit = false;
    for (let i = 1; i <= n && !hit; i++) { const u = a + (x - a) * i / n, v = b + (y - b) * i / n; let q = this.keep(u, v); if (q[2] && this.atMouth()) { this.leave(); q = this.keep(u, v); q[2] = false; } this.tip = [q[0], q[1]]; hit = q[2]; this.gate(); }
    if (hit) this.touch(); this.hit = hit; return hit;
  }
  /* The mouth is open: with empty forceps, bumping its edge only means stepping out again */
  atMouth() { const m = this.where?.path[0]; return !!m && !this.held && this.idx <= 2 && Math.hypot(this.tip[0] - m.x, this.tip[1] - m.y) < m.w; }
  leave() { this.where = null; this.lock = this.t + 0.15; this.say('leave'); }
  gate() {
    const [x, y] = this.tip;
    if (!this.where) { if (this.t > this.lock) for (const w of this.wounds) if (!w.out && Math.hypot(x - w.path[0].x, y - w.path[0].y) < w.path[0].w - 10) { this.where = w; this.idx = 0; this.hurtAt = Math.max(this.hurtAt, this.t - TUNE.again + 0.4); this.say('enter', { w }); break; } return; }
    const w = this.where, P = w.path;
    if (!this.held) {
      const o = this.crabAt(w); if (Math.hypot(x - o[0], y - o[1]) < THINGS[w.kind].r + 7) { this.held = w; this.tug = null; this.tugIn = 1.4; this.say('grab', { w }); }
    } else if (this.idx <= 1 && Math.hypot(x - P[0].x, y - P[0].y) < P[0].w * 0.75) {
      w.out = true; this.where = this.held = this.tug = null; this.lock = this.t + 0.5; this.hp = Math.min(1, this.hp + TUNE.relief); this.points += THINGS[w.kind].pts; this.say('pulled', { w });
      if (this.wounds.every((v) => v.out)) this.finish(true);
    }
  }
  touch() {
    if (this.phase !== 'op' || this.t - this.hurtAt < TUNE.again) return;
    this.hurtAt = this.t; this.hp -= TUNE.touch; this.touches++; this.say('touch', { x: this.tip[0], y: this.tip[1] });
  }
  finish(ok) {
    if (this.phase !== 'op') return;
    this.phase = 'out'; this.clock = 0; this.talking = 0; this.saidOk = ok;
    if (ok) { const clean = !this.touches, more = Math.ceil(this.hp * 50) + (clean ? 25 : 0); this.saved++; this.points += more; const life = this.saved % TUNE.lifeEvery === 0 && this.lives < TUNE.lives; if (life) this.lives++; this.say('saved', { clean, more, life }); }
    else { this.hp = 0; this.held = this.where = null; this.lives--; this.say('lost'); if (this.lives <= 0) { this.over = true; this.say('over'); } }
  }
  drag(dx, dy) {
    if (this.phase !== 'op') return;
    this.travel(this.tip[0] + dx, this.tip[1] + dy); const [a, b] = this.push; this.hand = [this.tip[0] - a, this.tip[1] - b];
  }
  shush() { if (!(this.talking > 0)) return false; this.talking = 0; this.quiet = TUNE.calm + this.R() * 3; this.say('shush'); return true; }
  step(dt) {
    this.t += dt; this.clock += dt; this.sea();
    if (this.phase === 'in') { if (this.clock > 1) { this.phase = 'op'; this.say('ready'); } return; }
    if (this.phase === 'out') { if (this.clock > 2.3 && !this.over) this.admit(); return; }
    const L = this.L, R = this.R;
    this.hp -= dt / this.time; if (this.hp <= 0) return this.finish(false);
    if (L.talk) {
      if (this.talking > 0) { this.talking -= dt; if (this.talking <= 0) { this.quiet = 2.5 + R() * 3; this.say('hush'); } } else if ((this.quiet -= dt) <= 0) { this.talking = 4.5; this.say('talk'); }
    }
    const a = this.talking > 0 ? L.shake * Math.min(1, (4.5 - this.talking) * 2.5) : 0; this.shakeX = a * Math.sin(this.t * 15); this.shakeY = a * 0.7 * Math.sin(this.t * 19.5);
    for (const w of this.wounds) if (w.kind === 'crab' && !w.out && w !== this.held) { // it can't make up its mind
      if ((w.rest -= dt) < 0) { w.at += w.face * dt * 5; const lo = w.path.length * 0.55, hi = w.path.length - 1; if (w.at > hi || w.at < lo || w.rest < -1.1) { w.at = Math.max(lo, Math.min(hi, w.at)); w.rest = 0.6 + R(); w.face = w.at >= hi ? -1 : w.at <= lo ? 1 : R() < 0.5 ? 1 : -1; } }
    }
    if (this.held?.kind === 'crab') { if (this.tug) { this.tug.t += dt; if (this.tug.t > 0.55) { this.tug = null; this.tugIn = 1.1 + R() * 1.2; } } else if ((this.tugIn -= dt) < 0) { this.tug = { t: -0.5, s: R() < 0.5 ? -1 : 1 }; this.say('pinch'); } }
    const [x, y] = this.push; this.travel(this.hand[0] + x, this.hand[1] + y);
  }
}
// the crab walks between samples
Object.defineProperty(Game.prototype, 'crabAt', { value: (w) => { const i = Math.floor(w.at), f = w.at - i, a = w.path[i], b = w.path[Math.min(w.path.length - 1, i + 1)]; return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]; } });
