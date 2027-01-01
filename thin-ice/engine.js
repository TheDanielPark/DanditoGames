/* Thin Ice: the rules. Metres and seconds; x is across the lake, z is how far you've come. No drawing and no sound in here */
export const TUNE = {
  half: 7, size: 1.55,            // half the lake's width, and about how wide a plate of ice is
  walk: 2, run: 3.7,
  wear: { walk: 0.3, run: 1.1, stand: 0.3, longer: 0.28 }, // how fast the plate under you wears; standing gets worse by the second
  stomp: 0.15, stompR: 2.5,       // what one running step does to every plate around
  spent: 0.3,                     // plates you have left keep failing
  shock: 0.13,                    // a plate that breaks weakens the ones it touches
  give: 0.42,                     // the moment between giving way and being gone
  front: [0.85, 1.9, 420], gap: 13, // the break-up behind you: first speed, last speed, metres to get half way there; never further back than gap
  island: [60, 80, 90, 100],      // metres between islands, the last one repeats
  snow: 1, knock: 2, storm: 3,    // after which island each one starts
  knockAt: [0, 0.55, 1.1], smash: 1.8, reach: 1.75, lead: 1,
  haul: 1.5,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

export class Game {
  constructor({ start = 0, rnd = Math.random } = {}) {
    Object.assign(this, { rnd, x: 0, z: 0, vx: 0, vz: 0, face: 0, move: { x: 0, z: 0, run: false }, t: 0, still: 0, stride: 0, y: 0, wet: false, down: 0, over: false, best: 0, events: [], rows: new Map(), fresh: [], dropped: [], first: -9, stage: 0, heard: 0, calm: 6, hand: null, wait: [] });
    this.ph = [rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9];
    this.islands = [{ z: 0, n: 0 }]; let z = 0; for (let n = 1; n < 80; n++) this.islands.push({ z: (z += TUNE.island[Math.min(n - 1, TUNE.island.length - 1)]), n });
    this.from = this.islands[start].z; this.z = this.from; this.stage = start; this.next = -99; this.front = this.from - 3; this.best = this.z;
    this.need(); this.on = this.at(this.x, this.z); this.land = true;
  }
  /* ---------- the ice ---------- */
  isle(x, z) { const s = Math.round; let best = -9; for (const i of this.near(z)) best = Math.max(best, 2.5 + 0.5 * Math.sin(x * 0.9 + i.z) + 0.25 * Math.sin(x * 2.3 + i.z * 2) - Math.abs(z - i.z)); return best; } // above 0 is land
  near(z) { return this.islands.filter((i) => Math.abs(i.z - z) < 8); }
  stageAt(z) { let n = 0; while (this.islands[n + 1].z <= z) n++; return n; }
  rough(x, z) { const p = this.ph; return Math.sin(x * 0.83 + p[0] + Math.sin(z * 0.51 + p[1])) * Math.sin(z * 0.67 + p[2] + Math.sin(x * 0.37)) * 0.6 + Math.sin(x * 1.9 + z * 1.3 + p[3]) * 0.4; }
  vein(z) { const p = this.ph; return 3.9 * Math.sin(z * 0.115 + p[3]) + 1.5 * Math.sin(z * 0.29 + p[4]); } // the thickest ice wanders from side to side
  site(i, j) {
    const row = this.sites ||= new Map(), k = j * 64 + i; let s = row.get(k);
    if (!s) { const S = TUNE.size, r = this.rnd; s = { x: (i + (j & 1) * 0.5 - 0.25) * S + (r() - 0.5) * 0.7 * S, z: j * S * 0.94 + (r() - 0.5) * 0.66 * S, i, j, k }; row.set(k, s); }
    return s;
  }
  plate(i, j) {
    const s = this.site(i, j), S = TUNE.size; let poly = [[-2 * S, -2 * S], [2 * S, -2 * S], [2 * S, 2 * S], [-2 * S, 2 * S]].map(([x, z]) => ({ x: s.x + x, z: s.z + z, n: null }));
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (!a && !b) continue;
      const o = this.site(i + a, j + b), mx = (s.x + o.x) / 2, mz = (s.z + o.z) / 2, nx = o.x - s.x, nz = o.z - s.z, side = (p) => (p.x - mx) * nx + (p.z - mz) * nz, out = [];
      poly.forEach((p, q) => { // each corner also remembers which plate lies across the edge that starts there
        const e = poly[(q + 1) % poly.length], u = side(p), v = side(e);
        if (u <= 0) out.push(p);
        if (u <= 0 !== v <= 0) { const k = u / (u - v); out.push({ x: p.x + (e.x - p.x) * k, z: p.z + (e.z - p.z) * k, n: u <= 0 ? o.k : p.n }); }
      });
      poly = out;
    }
    const d = s.z, stage = this.stageAt(d), hard = d / (d + 330), c = this.vein(d), wide = 2.6 - hard * 1.1;
    let thick = clamp(1 - Math.max(0, Math.abs(s.x - c) - wide * 0.5) / wide * 0.62 + this.rough(s.x, d) * 0.3 - 0.08, 0, 1);
    const land = this.isle(s.x, d) > 0, p = { ...s, poly, thick, dmg: 0, snow: 0, state: 'ok', ox: s.x, oz: s.z, stepped: false, t: 0, id: -1 };
    if (land) p.state = 'land';
    else {
      const lee = this.isle(s.x, d) > -3; // kind ice right beside an island
      if (!lee && thick < 0.08 + hard * 0.14 && this.rnd() < 0.25 + hard * 0.5) p.state = 'gone';
      if (lee) thick = p.thick = Math.max(thick, 0.6);
      p.hp = mix(0.3, 1.45, thick) * (1.12 - hard * 0.42);
      if (stage >= TUNE.snow) { const k = Math.sin(s.x * 0.55 + this.ph[1] * 3 + d * 0.21) + Math.sin(d * 0.37 + this.ph[2] * 5 - s.x * 0.3) + (this.rnd() - 0.5) * 0.5; if (k > 1.15 - Math.min(1, (stage - TUNE.snow) * 0.22)) { p.snow = 1; p.hp = Math.max(p.hp, 0.42); } } // what's under snow always lasts long enough to creak first
    }
    return p;
  }
  need() {
    const S = TUNE.size * 0.94, a = Math.floor((this.z - 12) / S), b = Math.ceil((this.z + 34) / S);
    for (let j = Math.max(a, this.next); j <= b; j++) if (!this.rows.has(j)) { const row = []; for (let i = -6; i <= 6; i++) { const p = this.plate(i, j); row.push(p); } this.rows.set(j, row); this.fresh.push(...row); this.next = j; }
    for (const [j, row] of this.rows) if (j < a) { this.rows.delete(j); this.dropped.push(...row); for (let i = -9; i <= 9; i++) this.sites.delete((j - 3) * 64 + i); }
  }
  *all(x, z, r) { const S = TUNE.size * 0.94; for (let j = Math.floor((z - r) / S) - 1; j <= Math.ceil((z + r) / S) + 1; j++) for (const p of this.rows.get(j) || []) if (Math.hypot(p.x - x, p.z - z) < r) yield p; }
  byKey(k) { const j = Math.round(k / 64); return (this.rows.get(j) || [])[k - j * 64 + 6]; }
  at(x, z) { let best = null, d = 1e9; for (const p of this.all(x, z, 3.2)) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; best = p; } } return best; }
  /* The plate that carries you: toes over an edge don't count as a fall */
  hold(x, z) {
    const p = this.at(x, z); if (!p || p.state !== 'gone') return p;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2; let near = null, gap = 0.28;
    for (const q of this.all(x, z, 3.2)) if (q.state !== 'gone') { const k = ((q.x - x) ** 2 + (q.z - z) ** 2 - d) / (2 * Math.hypot(q.x - p.x, q.z - p.z)); if (k < gap) { gap = k; near = q; } }
    return near || p;
  }
  hurt(p, v, x, z) {
    if (!p || p.state !== 'ok') return;
    if (p.dmg < 0.02 && x !== undefined) { p.ox = mix(p.x, x, 0.85); p.oz = mix(p.z, z, 0.85); } // cracks start where it was hit
    const was = p.dmg / p.hp; p.dmg += v; const now = p.dmg / p.hp;
    if (was < 0.5 && now >= 0.5 && p === this.on) this.events.push({ type: 'creak', p });
    if (now >= 1) { p.state = 'give'; p.t = 0; if (p === this.on) this.events.push({ type: 'give', p }); }
  }
  /* ---------- time ---------- */
  step(dt) {
    if (this.over) { this.t += dt; this.fall(dt); return; }
    this.t += dt; const M = TUNE;
    if (this.down) { this.down -= dt; if (this.down <= 0) this.out(); }
    else this.go(dt);
    this.fall(dt); this.behind(dt); this.under(dt); this.need();
    if (!this.down && !this.over) {
      const p = (this.on = this.hold(this.x, this.z)); this.land = p?.state === 'land';
      if (!p || p.state === 'gone') this.plunge('ice');
      else if (!this.land) {
        const sp = Math.hypot(this.vx, this.vz), W = M.wear; this.still = sp < 0.5 ? this.still + dt : 0;
        p.stepped = true; this.hurt(p, dt * (sp > 2.6 ? W.run : sp > 0.5 ? W.walk : W.stand + W.longer * this.still), this.x, this.z);
      } else { this.still = 0; this.rest(); }
    }
    this.best = Math.max(this.best, this.z);
  }
  go(dt) {
    const m = this.move, l = Math.hypot(m.x, m.z), M = TUNE, sp = l > 0.01 ? (m.run ? M.run : M.walk) : 0, k = 1 - Math.exp(-dt * (sp ? 9 : 13));
    this.vx += ((l ? m.x / l : 0) * sp - this.vx) * k; this.vz += ((l ? m.z / l : 0) * sp - this.vz) * k;
    const ox = this.x; this.x = clamp(this.x + this.vx * dt, -M.half, M.half); this.z = Math.max(this.z + this.vz * dt, this.from - 1.5); if (this.x === ox && Math.abs(ox) === M.half) this.vx = 0;
    const v = Math.hypot(this.vx, this.vz);
    if (v > 0.3) { const a = Math.atan2(this.vx, this.vz); let d = a - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * Math.min(1, dt * 11); }
    const was = Math.floor(this.stride); this.stride += v * dt / (v > 2.6 ? 1.05 : 0.72);
    if (Math.floor(this.stride) !== was) {
      const run = v > 2.6; this.events.push({ type: 'step', run, land: this.land, snow: this.on?.snow });
      if (run && !this.land) for (const p of this.all(this.x + this.vx * 0.3, this.z + this.vz * 0.3, M.stompR)) if (p !== this.on) this.hurt(p, M.stomp, this.x, this.z);
    }
  }
  /* Plates that are giving way, and the cracks they send on */
  fall(dt) {
    for (const row of this.rows.values()) for (const p of row) {
      if (p.state === 'gone' || p.state === 'land') { p.t += dt; continue; }
      if (p.state === 'give') { p.t += dt; if (p.t > TUNE.give) { p.state = 'gone'; p.t = 0; this.events.push({ type: 'break', p, near: Math.hypot(p.x - this.x, p.z - this.z) }); for (const e of p.poly) { const q = this.byKey(e.n ?? -1e6); if (q) this.wait.push({ q, at: this.t + 0.1 + this.rnd() * 0.25, v: TUNE.shock * (q.z > this.z ? 0.6 : 1.5), x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }); } } }
      else if (p.stepped && p !== this.on) this.hurt(p, TUNE.spent * dt);
    }
    this.wait = this.wait.filter((w) => w.at > this.t || (this.hurt(w.q, w.v, w.x, w.z), false));
  }
  behind(dt) {
    const M = TUNE, [a, b, h] = M.front;
    if (this.land || this.down) return; // it waits while you rest
    this.front = Math.max(this.front + dt * mix(a, b, this.z / (this.z + h)), this.z - M.gap);
    for (const row of this.rows.values()) for (const p of row) if (p.state === 'ok' && p.z < this.front + Math.sin(p.x * 1.7 + p.j) * 0.7) this.hurt(p, dt * 1.6, p.x, p.z - 0.6);
  }
  rest() {
    const n = this.stageAt(this.z + 2); let near = this.islands[n]; if (Math.abs(near.z - this.z) > 4) return;
    if (this.wet && !near.used) { near.used = true; this.wet = false; } // each fire dries you once
    this.front = Math.min(this.front, near.z - 3.5); if (this.z > near.z) this.front = Math.max(this.front, near.z - 3.5);
    if (n > this.stage) { this.stage = n; this.wet = false; near.used = true; this.heard = 0; this.calm = 5; this.hand = null; this.events.push({ type: 'island', n, z: near.z }); }
  }
  /* ---------- what's underneath ---------- */
  under(dt) {
    const M = TUNE, h = this.hand;
    if (this.stage < M.knock) return;
    if (h) {
      h.t += dt * h.pace;
      if (h.knocks < 3 && h.t >= M.knockAt[h.knocks]) { h.knocks++; this.events.push({ type: 'knock', n: h.knocks, x: h.x, z: h.z }); for (const p of this.all(h.x, h.z, 1.5)) this.hurt(p, 0.05, h.x, h.z); }
      if (!h.up && h.t >= M.smash) {
        h.up = true; const hit = !this.down && Math.hypot(this.x - h.x, this.z - h.z) < M.reach;
        for (const p of this.all(h.x, h.z, M.reach + 0.25)) if (p.state === 'ok' || p.state === 'give') { p.state = 'give'; p.t = M.give - 0.04; p.ox = h.x; p.oz = h.z; }
        this.events.push({ type: 'smash', x: h.x, z: h.z, hit }); if (hit && !this.land) this.plunge('hand');
      }
      if (h.t > M.smash + 1.9) this.hand = null;
      return;
    }
    if (this.land || this.down) return;
    this.calm -= dt; const v = Math.hypot(this.vx, this.vz), more = 1 + Math.min(1, (this.stage - M.knock) * 0.2);
    this.heard = Math.min(1, this.heard + dt * more * (v > 2.6 ? 0.24 : v > 0.5 ? 0.045 : 0.11));
    if (this.heard >= 1 && this.calm <= 0) {
      const x = clamp(this.x + this.vx * M.lead, -M.half, M.half), z = this.z + this.vz * M.lead;
      if (this.isle(x, z) > -2) return; // never beside an island
      this.hand = { x, z, t: 0, knocks: 0, up: false, turn: this.rnd() * 0.8 - 0.4, pace: 1 + Math.min(0.4, (this.stage - M.knock) * 0.08) }; this.heard = 0; this.calm = 4.5;
    }
  }
  /* ---------- in the water ---------- */
  plunge(how) {
    this.vx = this.vz = 0; this.events.push({ type: 'plunge', how, last: this.wet });
    if (this.wet) { this.over = true; this.how = how; return; }
    this.wet = true; this.down = TUNE.haul; this.front -= 4;
    let best = null, top = -9;
    for (const p of this.all(this.x, this.z + 0.8, 4.2)) if (Math.abs(p.x) < TUNE.half && (p.state === 'ok' || (p.state === 'land' && p.z > this.z))) { const v = (p.state === 'land' ? 2 : p.hp - p.dmg) - Math.hypot(p.x - this.x, p.z - this.z) * 0.5 + Math.min(0.5, (p.z - this.z) * 0.15); if (v > top) { top = v; best = p; } }
    if (!best) { best = this.at(this.x, this.z + 2); best.state = 'ok'; best.t = 0; }
    if (best.state === 'ok') { best.dmg = 0; best.hp = Math.max(best.hp, 1); best.stepped = false; }
    this.to = best;
  }
  out() { this.down = 0; this.x = this.to.x; this.z = this.to.z; this.still = 0; this.on = this.to; this.calm = Math.max(this.calm, 3); this.events.push({ type: 'out' }); }
  get metres() { return Math.floor(this.best - this.from); }
}
