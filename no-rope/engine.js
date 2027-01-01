/* No Rope: the rules. No drawing in here, so simulated players can climb too.
   Meters, x to the right, y up. The climber is the point where the hand is: it hangs, leaps, flies and catches. */
export const TUNE = {
  wall: 2.4,               // from the middle of the canyon to the rock
  g: 18, leap: 11.3,       // full power goes up about 3.5 m
  weak: 0.5,               // the shortest swipe still has this much of it
  dash: 8.6,               // the one swipe in the air
  catch: 0.6, rising: 4,  // how near a hand must come, and how fast it may still be going up
  aimSlow: 0.3, airSlow: 0.45, airAim: 0.55,
  hold: [5, 2.3],          // seconds a hand lasts, at the bottom and high up
  crumbly: 1.2, ice: 1.5, beam: 7,
  flowTime: 1.5, blaze: 6, // catches in a row, each within this time, set the scarf on fire
  drop: 8.5,               // this far under your highest hold there's no way back
};
export const ZONES = [
  { at: 0, name: 'Sunrise Canyon' }, { at: 45, name: 'The Green Gap' }, { at: 95, name: 'Lantern Pass' }, { at: 155, name: 'Thunderhead' },
  { at: 225, name: 'Moonlight' }, { at: 305, name: 'The Ice' }, { at: 400, name: 'Above Everything' },
];
export const zoneAt = (y) => { let i = ZONES.length - 1; while (i && y < ZONES[i].at) i--; return i; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), W = TUNE.wall;

export class Game {
  constructor({ rnd = Math.random, start = 0 } = {}) {
    Object.assign(this, { rnd, t: 0, events: [], over: false, holds: [], things: [], ids: 1, state: 'hang', vx: 0, vy: 0, grip: 1, hung: 0, flow: 0, bestFlow: 0, blaze: false, dashed: false, stun: 0, air: 0, gust: 0, gustT: 0, gustIn: 6, rest: 5, leaps: 0, hits: 0, aiming: false, airAim: 0 });
    this.on = this.put(0, start, 'beam'); this.on.ground = !start; this.x = -0.5; this.y = start + 1.15; this.peak = this.y; this.top = start; this.base = start; this.lastY = this.y; this.zone = zoneAt(start); this.from = null;
    this.path = { x: -0.5, y: start + 1.15 }; this.nextBeam = start + 24; this.fresh = true; this.grow();
  }
  say(type, o) { this.events.push({ type, ...o }); }
  get metres() { return Math.max(0, Math.floor(this.top)); }
  get standing() { return this.state === 'hang' && this.on?.kind === 'beam'; }
  /* ---------- the canyon ---------- */
  put(x, y, kind, o) { const h = { id: this.ids++, x0: x, y0: y, x, y, kind, t: 0, ph: this.rnd() * 6.28, ...o }; this.holds.push(h); return h; }
  /* where a hold is at this moment; lanterns swing and birds circle */
  at(h, t) {
    if (h.kind === 'lantern') return [h.x0 + Math.sin(t * 1.9 + h.ph) * h.w, h.y0 - Math.abs(Math.cos(t * 1.9 + h.ph)) * 0.12 * h.w];
    if (h.kind === 'bird' && !h.t) return [h.x0 + Math.sin(t * 1.25 + h.ph) * h.w, h.y0 + Math.sin(t * 2.5 + h.ph) * 0.25];
    return h.kind === 'bird' ? [h.x, h.y] : [h.x0, h.y0];
  }
  grow() {
    const P = this.path, R = this.rnd;
    while (P.y < this.y + 20) {
      const y = P.y;
      if (y > this.nextBeam - 1) { this.put(0, y + 1.9, 'beam'); P.y = y + 1.9 + 1.15; P.x = (R() - 0.5) * 2; this.nextBeam = P.y + clamp(22 + y / 20, 22, 42); this.fresh = true; continue; }
      const hard = clamp(y / 320, 0, 1), dy = 1.55 + R() * 0.7 + hard * 0.5; let x;
      do x = R() < 0.62 ? (R() < 0.5 ? -1 : 1) * (1.5 + R() * 0.45) : (R() * 2 - 1) * 1.2; while (Math.abs(x - P.x) < 0.9 || Math.abs(x - P.x) > 3.5);
      if (this.fresh) { x = (R() < 0.5 ? -1 : 1) * (0.3 + R() * 0.7); this.put(-Math.sign(x) * 1.7, y + dy - 0.1, 'rock'); } let kind = 'rock', o = {}; const r = R(), z = zoneAt(y);
      const list = [['rock', 6]]; if (y > 14) list.push(['crumbly', 1 + hard * 1.5]); if (y > 20) list.push(['spring', z === 1 ? 2.6 : 1]); if (y > 34) list.push(['bird', z === 4 ? 1.6 : 0.8]); if (y > 70) list.push(['lantern', z === 2 ? 4 : 1.6]); if (y > 300) list.push(['ice', z === 5 ? 4 : 1.5]);
      let n = r * list.reduce((a, l) => a + l[1], 0); kind = list.find((l) => (n -= l[1]) <= 0)[0];
      if (this.fresh) { this.fresh = false; kind = 'rock'; } if (kind === this.lastKind && kind !== 'rock') kind = 'rock'; this.lastKind = kind;
      if (kind === 'lantern') { x = clamp(x, -1, 1); o.w = 0.7 + R() * 0.5; } if (kind === 'bird') { x = clamp(x, -0.5, 0.5); o.w = 1.3; } if (kind === 'spring') x = Math.sign(x || 1) * 1.55;
      P.x = x; P.y = y + dy; this.put(x, P.y, kind, o); if (kind === 'spring' || kind === 'bird') P.y += kind === 'bird' ? 2.2 : 1.5; // these take you further
      // a second way, and things to keep away from
      if (R() < 0.5 - hard * 0.25) { const s = x > 0 ? -1 : 1; this.put(s * (1.45 + R() * 0.5), y + dy + (R() - 0.3) * 0.9, R() < 0.3 && y > 14 ? 'crumbly' : 'rock'); }
      if (y > 28 && R() < 0.16 + hard * 0.2) { const s = x > 0 ? -1 : 1, ty = P.y - 0.3; if (this.holds.every((h) => h.kind === 'beam' ? Math.abs(h.y - ty) > 1.3 : Math.abs(h.y - ty) > 1.15 || h.x * s < 0.2)) this.things.push({ kind: 'thorns', x: s * (W - 0.12), y: ty, r: 0.5, side: s }); }
    }
  }
  /* ---------- what the player does ---------- */
  /* A swipe (dx, dy up) of this length, 0 to 1, as a speed */
  speed(dx, dy, len) { const d = Math.hypot(dx, dy) || 1, v = TUNE.leap * (TUNE.weak + (1 - TUNE.weak) * clamp(len, 0, 1)) * (this.blaze ? 1.07 : 1) * (this.on?.kind === 'spring' ? 1.3 : 1); return [(dx / d) * v, (dy / d) * v]; }
  /* Flies ahead: the points along the way, and the hold at the end of it */
  plan(vx, vy, time = 1.5) {
    let x = this.x, y = this.y, t = 0, hit = null; const dt = 1 / 60, pts = [], near = this.holds.filter((h) => !h.gone && h !== this.on && Math.abs(h.y0 - y) < 7);
    while (t < time && !hit) { t += dt; vy -= TUNE.g * dt; vx += this.gust * dt; x += vx * dt; y += vy * dt; if (Math.abs(x) > W - 0.2) { x = Math.sign(x) * (W - 0.2); vx *= -0.35; } pts.push(x, y); hit = this.touching(near, x, y, vy, this.t + t, t); }
    return { pts, hit, t };
  }
  touching(list, x, y, vy, t, air) {
    let best = null, d0 = TUNE.catch + (this.blaze ? 0.12 : 0);
    for (const h of list) {
      if (h.gone || (h === this.from && air < 0.45)) continue;
      if (h.kind === 'beam') { if (vy < TUNE.rising && y > h.y0 + 0.2 && y < h.y0 + 1.3 && (vy <= 0 || y > h.y0 + 0.9)) return h; continue; }
      if (vy > TUNE.rising) continue; const [hx, hy] = this.at(h, t), d = Math.hypot(hx - x, hy - y); if (d < d0) { d0 = d; best = h; }
    }
    return best;
  }
  /* One swipe: a leap from a hold, or the one dash in the air */
  swipe(dx, dy, len) {
    if (this.over) return false; this.aiming = false;
    if (this.state === 'hang') {
      if (this.standing && dy < 0) dy = 0.15; [this.vx, this.vy] = this.speed(dx, dy, len); const h = this.on, quick = this.hung < TUNE.flowTime;
      if (!quick) this.calm(); this.quick = quick; if (h.kind === 'bird') { h.leaving = true; h.vx = Math.sign(h.x || 1) * 3; }
      this.state = 'air'; this.air = 0; this.from = h; this.on = null; this.dashed = false; this.airAim = 0; this.leaps++; this.say('leap', { kind: h.kind, power: len }); return true;
    }
    if (this.dashed || this.stun > 0) { this.say('no', {}); return false; }
    const d = Math.hypot(dx, dy) || 1; this.dashed = true; this.vx = (dx / d) * TUNE.dash; this.vy = Math.max((dy / d) * TUNE.dash, dy > 0 ? 2.5 : -9) + (dy >= 0 ? 1.6 : 0); this.say('dash', { dx: dx / d, dy: dy / d }); return true;
  }
  calm() { if (this.blaze) this.say('cool', {}); this.flow = 0; this.blaze = false; }
  grabbed(h) {
    const speed = Math.hypot(this.vx, this.vy), late = this.vy < -7; this.state = 'hang'; this.on = h; this.hung = 0; this.grip = 1; this.dashed = false; this.swing = this.vx; h.held = true;
    if (h.kind === 'beam') { this.x = clamp(this.x, -W + 0.5, W - 0.5); this.y = h.y0 + 1.15; } else [this.x, this.y] = this.at(h, this.t);
    const up = this.y > this.lastY + 0.6; if (up && this.quick) { this.flow++; this.bestFlow = Math.max(this.bestFlow, this.flow); if (this.flow >= TUNE.blaze && !this.blaze) { this.blaze = true; this.say('blaze', {}); } } else if (!up) this.calm();
    this.lastY = this.y; this.vx = this.vy = 0; this.peak = Math.max(this.peak, this.y); const m = this.top; this.top = Math.max(this.top, h.kind === 'beam' ? h.y0 : this.y - 1.15);
    this.say('catch', { h, speed, late, up }); if (this.top > m) { const z = zoneAt(this.top); if (z !== this.zone) { this.zone = z; this.say('zone', { z }); } }
    this.grow(); this.holds = this.holds.filter((o) => o === h || o.y0 > this.y - 13); this.things = this.things.filter((o) => o.y > this.y - 13);
  }
  letGo(why) { this.why = why; this.from = this.on; this.on = null; this.state = 'air'; this.air = 0; this.vx = 0; this.vy = -0.5; this.airAim = 0; this.aiming = false; this.calm(); this.say('slip', { why }); }
  knock(o) {
    this.hits++; this.why = o.kind; if (this.on) this.from = this.on; this.on = null; this.state = 'air'; this.air = 0; this.stun = 0.38; this.vx = (Math.sign(this.x - o.x) || (this.x > 0 ? -1 : 1)) * 2.6; if (o.kind === 'thorns') this.vx = -o.side * 3.4; this.vy = Math.min(this.vy, 1); this.aiming = false; this.airAim = 0; this.calm(); this.say('hit', { kind: o.kind, x: o.x, y: o.y });
  }
  /* ---------- time ---------- */
  /* real is the player's time. The world slows down while a finger aims */
  step(real) {
    const aim = this.aiming && !this.over, air = this.state === 'air'; if (aim && air) this.airAim += real;
    this.slow = aim ? (air ? (this.airAim < TUNE.airAim && !this.dashed ? TUNE.airSlow : 1) : TUNE.aimSlow) : 1; const dt = real * this.slow; this.t += dt;
    for (const h of this.holds) { if (h.leaving) { h.x += h.vx * dt; h.y += 2.4 * dt; h.x0 = h.x; h.y0 = h.y; if (Math.abs(h.x) > 7) h.gone = true; } else [h.x, h.y] = this.at(h, this.t); }
    this.stun = Math.max(0, this.stun - dt);
    if (this.state === 'hang') this.hang(dt, real); else this.fly(dt);
    if (!this.over) this.trouble(dt);
  }
  hang(dt, real) {
    const h = this.on, hard = clamp(this.top / 400, 0, 1); this.hung += real; h.t += dt; const worn = dt * 0.4 + real * 0.6;
    if (this.hung > TUNE.flowTime * 1.6 && this.flow) this.calm();
    if (h.kind === 'beam') { if (!h.ground) { h.wear = (h.wear || 0) + worn; if (h.wear > TUNE.beam - 2 && !h.warned) { h.warned = true; this.say('creak', { h }); } if (h.wear > TUNE.beam) { h.gone = true; this.say('broke', { h }); this.letGo('beam'); } } return; }
    if (h.kind === 'bird') { if (h.t < 1.5) { h.y += 3 * dt; h.x += (0 - h.x) * dt * 1.5; } else if (!h.tired) { h.tired = true; this.say('tired', {}); } h.x0 = h.x; h.y0 = h.y; }
    if (h.kind === 'ice') h.y0 -= 0.55 * dt;
    [this.x, this.y] = h.kind === 'bird' ? [h.x, h.y] : this.at(h, this.t); this.peak = Math.max(this.peak, this.y); this.top = Math.max(this.top, this.y - 1.15);
    const life = h.kind === 'crumbly' ? TUNE.crumbly : h.kind === 'ice' ? TUNE.ice : h.kind === 'bird' ? 2.9 : TUNE.hold[0] + (TUNE.hold[1] - TUNE.hold[0]) * hard; this.grip -= worn / life;
    if (this.grip <= 0) { if (h.kind === 'crumbly') { h.gone = true; this.say('broke', { h }); } if (h.kind === 'bird') { h.leaving = true; h.vx = 3; } this.letGo(h.kind === 'rock' || h.kind === 'spring' || h.kind === 'lantern' ? 'grip' : h.kind); }
  }
  fly(dt) {
    this.air += dt; this.vy = Math.max(-17, this.vy - TUNE.g * dt); this.vx += this.gust * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.abs(this.x) > W - 0.2) { this.x = Math.sign(this.x) * (W - 0.2); if (Math.abs(this.vx) > 2) this.say('bump', { side: Math.sign(this.x) }); this.vx *= -0.35; }
    if (this.over) return;
    if (this.stun <= 0) { const h = this.touching(this.holds, this.x, this.y, this.vy, this.t, this.air); if (h) return this.grabbed(h); }
    if (this.y < this.peak - TUNE.drop || this.y < this.base - 1) { this.over = true; this.say('fall', { m: this.metres }); }
  }
  trouble(dt) {
    const y = this.top, R = this.rnd, hard = clamp(y / 350, 0, 1);
    // the wind bends every leap
    if (y > 95) { if (this.gustT > 0) { this.gustT -= dt; const want = this.gustDir * (4 + hard * 3); this.gust += ((this.gustT > 0.3 ? want : 0) - this.gust) * Math.min(1, dt * 4); if (this.gustT <= 0) { this.gust = 0; this.gustIn = 5 + R() * 7; } } else if ((this.gustIn -= dt) < 0) { this.gustT = 3 + R() * 2; this.gustDir = R() < 0.5 ? -1 : 1; this.say('gust', { dir: this.gustDir }); } }
    if (y - this.base > 24 && (this.rest -= dt) < 0) {
      this.rest = (3.9 - hard * 1.9) * (0.7 + R() * 0.6); const warn = 1.05 - hard * 0.3, kind = this.zone === 3 && R() < 0.5 ? 'bolt' : this.zone === 5 ? 'icicle' : 'boulder';
      this.things.push({ kind, x: clamp(this.x + (R() - 0.5) * 0.5, -1.9, 1.9), y: this.y + 14, t: warn, full: warn, r: kind === 'icicle' ? 0.34 : kind === 'bolt' ? 0.4 : 0.48, v: 10 + hard * 4, falls: true }); this.say('warn', { kind, x: this.things.at(-1).x });
    }
    for (const o of this.things) {
      if (o.done) continue;
      if (o.falls) { if (o.t > 0) { o.t -= dt; if (o.t <= 0) { this.say('launch', { o }); if (o.kind === 'bolt') o.left = 0.28; } continue; } if (o.kind === 'bolt') { o.left -= dt; if (o.left <= 0) { o.done = true; continue; } } else { o.y -= o.v * dt; if (o.y < this.y - 10) { o.done = true; continue; } } }
      const dx = Math.abs(o.x - this.x), dy = Math.abs(o.y - (this.y - 0.5)), near = o.kind === 'bolt' ? dx < o.r + 0.2 : o.kind === 'thorns' ? dx < o.r && Math.abs(o.y - this.y) < 0.62 : dx < o.r + 0.26 && dy < o.r + 0.6;
      if (near && !o.hit && this.stun <= 0) { o.hit = true; if (this.blaze && o.kind !== 'bolt') { o.done = true; this.say('smash', { o }); } else this.knock(o); }
      else if (o.falls && !o.hit && !o.close && dy < 0.7 && dx < 1.3 && o.kind !== 'bolt') { o.close = true; this.say('close', { o }); }
    }
    this.things = this.things.filter((o) => !o.done);
  }
}
