/* Echo: the rules, with no drawing and no sound. Distances are in maze cells, times in seconds.
   The sound is a real wave, worked out on a fine grid: it bends around corners, bounces and dies away. */
const FINE = 16; // grid points to a maze cell
const TUNE = {
  sneak: 1.9, run: 3.3,           // your speed; sneaking makes no noise
  body: 0.17, beast: 0.25,        // sizes
  wave: 7.5,                      // how fast sound travels
  rest: 0.45,                     // shortest time between claps
  steps: 3.4, splash: 7, drip: 3.5, stone: 16, crystal: 8, // how far each noise carries
  throwFar: 6, pockets: 3,
  door: 6,                        // how long a door stays open
  stun: 3.5,
  fooled: 7,                      // at most this long, a stone is all it listens to
};
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
/* What a level is made of. Something new turns up on most of the early ones. */
function recipe(n) {
  return {
    cells: Math.min(126, 20 + 9 * n),
    beasts: n < 2 ? 0 : n < 7 ? 1 : n < 13 ? 2 : 3,
    asleep: n < 4,
    stones: n < 3 ? 0 : n < 9 ? 2 : 1,
    water: n < 4 ? 0 : Math.min(9, n - 1),
    doors: n < 5 ? 0 : Math.min(3, 1 + Math.floor((n - 5) / 4)),
    moss: n < 6 ? 0 : 1 + (n % 3 === 0),
    crystals: n < 8 ? 0 : Math.min(3, 1 + Math.floor((n - 8) / 3)),
    hears: Math.min(20, 7 + n * 0.8),       // how far off it hears a clap
    roam: Math.min(1.5, 0.75 + n * 0.05),
    hunt: Math.min(3.25, 1.85 + n * 0.09),
    glow: Math.max(0.75, 1.25 - n * 0.04),  // how long walls stay lit
  };
}
const NEWS = {
  1: 'Get to the gold way out', 2: 'Something in here can hear you', 3: 'Throw a stone to send it the wrong way', 4: 'Water splashes, however softly you walk',
  5: 'Some doors only open to a loud noise', 6: 'Moss swallows sound', 7: 'There are two of them now', 8: 'Crystals sing back', 13: 'Now there are three',
};
const levelPoints = (claps) => Math.max(100, 1000 - 100 * claps);

/* ---------- the waves ---------- */
class Field {
  constructor(w, h, wall, damp) {
    this.w = w; this.h = h; const n = w * h;
    this.wall = wall; this.damp = damp || new Float32Array(n).fill(0.99);
    // two sounds side by side: yours and theirs
    this.waves = [0, 1].map(() => ({ now: new Float32Array(n), was: new Float32Array(n), peak: new Float32Array(n), lit: new Float32Array(n), on: false, glow: false }));
    this.near = new Int32Array(n * 4); this.data = new Float32Array(n * 4); this.owed = 0; this.dirty = true;
    this.build();
  }
  build() {
    const { w, h, wall, near } = this, open = [], solid = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (wall[i]) { // a wall is lit from whichever side the sound came
        const from = [];
        for (let r = 1; r < 3 && !from.length; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && !wall[Y * w + X]) from.push(Y * w + X); }
        solid.push(i, from[0] ?? i, from[from.length >> 1] ?? i, from[from.length - 1] ?? i);
        for (const v of this.waves) v.now[i] = v.was[i] = 0;
        continue;
      }
      open.push(i);
      const at = (X, Y) => (X < 0 || Y < 0 || X >= w || Y >= h || wall[Y * w + X] ? i : Y * w + X);
      near[i * 4] = at(x + 1, y); near[i * 4 + 1] = at(x - 1, y); near[i * 4 + 2] = at(x, y + 1); near[i * 4 + 3] = at(x, y - 1);
    }
    this.open = Int32Array.from(open); this.solid = Int32Array.from(solid);
  }
  /* A noise at this grid point. It adds up to nothing, so no hum is left behind. */
  emit(which, x, y, amp, wide = 2.3) {
    const { w, h, wall } = this, v = this.waves[which], cx = Math.round(clampTo(x, 1, w - 2)), cy = Math.round(clampTo(y, 1, h - 2)), far = wide * 3.4;
    const todo = [cy * w + cx], seen = new Set(todo);
    while (todo.length) {
      const i = todo.pop(), X = i % w, Y = (i - X) / w; if (wall[i]) continue;
      const q = ((X - x) ** 2 + (Y - y) ** 2) / (2 * wide * wide), a = amp * (1 - q) * Math.exp(-q);
      v.now[i] += a; v.was[i] += a;
      for (const j of [i + 1, i - 1, i + w, i - w]) if (j >= 0 && j < w * h && !seen.has(j) && Math.hypot((j % w) - x, Math.floor(j / w) - y) < far) { seen.add(j); todo.push(j); }
    }
    v.on = true;
  }
  /* Lights up the walls around a point without any sound: your hand on the wall */
  touch(x, y, r, level) {
    const { w, h } = this, L = this.waves[0].lit;
    for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(h - 1, y + r); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(w - 1, x + r); X++) { const d = Math.hypot(X - x, Y - y) / r, k = Y * w + X; if (d < 1) L[k] = Math.max(L[k], level * (1 - d * d)); }
    this.waves[0].glow = true;
  }
  step(dt, glow = 1) {
    this.owed += dt * TUNE.wave * FINE / 0.6;
    let n = Math.min(12, Math.floor(this.owed)); this.owed -= Math.floor(this.owed);
    const { open, near, damp, solid } = this, fade = Math.exp(-dt / glow);
    for (const v of this.waves) {
      if (v.on) for (let k = 0; k < n; k++) {
        const p = v.now, q = v.was, peak = v.peak;
        for (let o = 0; o < open.length; o++) {
          const i = open[o], j = i * 4, c = p[i];
          q[i] = (c + (c - q[i]) * damp[i] + 0.36 * (p[near[j]] + p[near[j + 1]] + p[near[j + 2]] + p[near[j + 3]] - 4 * c)) * 0.9996;
        }
        v.now = q; v.was = p;
        for (let o = 0; o < open.length; o++) { const i = open[o], a = q[i] < 0 ? -q[i] : q[i]; if (a > peak[i]) peak[i] = a; }
      }
      if (!v.on && !v.glow) continue;
      const lit = v.lit, peak = v.peak; let top = 0, bright = 0;
      for (let o = 0; o < open.length; o++) {
        const i = open[o], a = peak[i]; if (a > top) top = a; peak[i] = 0;
        let l = lit[i] * fade; if (a > 0.004) { const b = Math.min(1, Math.sqrt((a - 0.004) * 9)); if (b > l) l = b; }
        lit[i] = l; if (l > bright) bright = l;
      }
      for (let o = 0; o < solid.length; o += 4) lit[solid[o]] = Math.max(lit[solid[o + 1]], lit[solid[o + 2]], lit[solid[o + 3]], lit[solid[o]] * fade);
      if (n && top < 0.0025 && v.on) { v.on = false; v.now.fill(0); v.was.fill(0); }
      v.glow = bright > 0.004; if (!v.glow) lit.fill(0);
      this.dirty = true;
    }
  }
  pack() {
    const d = this.data, [a, b] = this.waves;
    for (let i = 0, j = 0; i < a.now.length; i++, j += 4) { d[j] = a.now[i]; d[j + 1] = b.now[i]; d[j + 2] = a.lit[i]; d[j + 3] = b.lit[i]; }
    this.dirty = false; return d;
  }
}

/* ---------- a level ---------- */
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const cellOf = (G, x, y) => clampTo(Math.floor(y), 0, G.rows - 1) * G.cols + clampTo(Math.floor(x), 0, G.cols - 1);
const midX = (G, c) => (c % G.cols) + 0.5, midY = (G, c) => Math.floor(c / G.cols) + 0.5;
const grid = (v) => v * FINE + 1; // from cells to grid points
const beside = (G, c, d) => c + DX[d] + DY[d] * G.cols;
/* Steps from one cell to all others. shut: closed doors block the way. not: a cell to stay out of. */
function reach(G, from, shut = false, not = -1) {
  const far = new Int16Array(G.cols * G.rows).fill(-1), list = [from]; far[from] = 0;
  for (let k = 0; k < list.length; k++) for (let d = 0; d < 4; d++) { const c = list[k], l = G.link[c * 4 + d]; if (!l || (shut && l === 2)) continue; const e = beside(G, c, d); if (far[e] < 0 && e !== not) { far[e] = far[c] + 1; list.push(e); } }
  return far;
}
function route(G, from, to, shut = true) {
  const far = reach(G, to, shut); let c = from;
  if (far[from] < 0) { // shut in: go as near as it can
    const mine = reach(G, from, shut); let best = 1e9, goal = from;
    for (let i = 0; i < mine.length; i++) if (mine[i] >= 0) { const d = Math.hypot(midX(G, i) - midX(G, to), midY(G, i) - midY(G, to)); if (d < best) { best = d; goal = i; } }
    return goal === from ? [] : route(G, from, goal, shut);
  }
  const path = [];
  while (c !== to) { for (let d = 0; d < 4; d++) { const l = G.link[c * 4 + d]; if (!l || (shut && l === 2)) continue; const e = beside(G, c, d); if (far[e] >= 0 && far[e] < far[c]) { c = e; break; } } path.push(c); }
  return path;
}
function newLevel(n, aspect = 0.6, rand = Math.random, extra = {}) {
  const R = recipe(n), pick = (a) => a[Math.floor(rand() * a.length)];
  const shape = clampTo(aspect, 0.55, 1.8), cols = Math.max(4, Math.round(Math.sqrt(R.cells * shape))), rows = Math.max(4, Math.round(R.cells / cols)), N = cols * rows;
  const G = { n, R, cols, rows, link: new Uint8Array(N * 4), t: 0, claps: 0, wait: 0, stones: 0, voice: true, events: [], due: [], flying: [], trail: [], over: null, safe: 0, foot: 0, face: -Math.PI / 2, going: 0, running: false, idle: 0, ...extra };
  const join = (c, d, v = 1) => { G.link[c * 4 + d] = v; G.link[beside(G, c, d) * 4 + ((d + 2) % 4)] = v; };
  const can = (c, d) => { const x = (c % cols) + DX[d], y = Math.floor(c / cols) + DY[d]; return x >= 0 && y >= 0 && x < cols && y < rows; };
  G.join = join;
  // carve a maze
  const seen = new Uint8Array(N), stack = [Math.floor(rand() * N)]; seen[stack[0]] = 1;
  while (stack.length) { const c = stack[rand() < 0.85 ? stack.length - 1 : Math.floor(rand() * stack.length)], ways = [0, 1, 2, 3].filter((d) => can(c, d) && !seen[beside(G, c, d)]); if (!ways.length) { stack.splice(stack.indexOf(c), 1); continue; } const d = pick(ways); join(c, d); seen[beside(G, c, d)] = 1; stack.push(beside(G, c, d)); }
  // open up most dead ends, so there is a way around, and a few small halls
  const ways = (c) => [0, 1, 2, 3].filter((d) => G.link[c * 4 + d]).length;
  for (let c = 0; c < N; c++) if (ways(c) === 1 && rand() < 0.7) join(c, pick([0, 1, 2, 3].filter((d) => can(c, d) && !G.link[c * 4 + d])));
  for (let k = Math.round(N / 22); k--;) { const c = Math.floor(rand() * (rows - 1)) * cols + Math.floor(rand() * (cols - 1)); join(c, 0); join(c, 1); join(c + 1, 1); join(c + cols, 0); }
  // you start at one end, the way out is far off
  const ends = [0, cols - 1, N - cols, N - 1], start = pick(ends), from = reach(G, start), top = Math.max(...from);
  G.exit = pick([...from.keys()].filter((c) => from[c] >= top * 0.86));
  G.x = midX(G, start); G.y = midY(G, start); G.start = start;
  const way = route(G, start, G.exit), used = new Set([start, G.exit]);
  const spot = (ok, tries = 80) => { for (let i = 0; i < tries; i++) { const c = Math.floor(rand() * N); if (!used.has(c) && ok(c)) { used.add(c); return c; } } return -1; };
  const cells = (many, ok) => Array.from({ length: many }, () => spot(ok)).filter((c) => c >= 0);
  // moss: a few cells side by side, off to the side of the start
  G.moss = new Uint8Array(N);
  for (let k = 0; k < R.moss; k++) { let c = spot((c) => from[c] > 2); if (c < 0) continue; for (let j = 0; j < 4; j++) { if (c !== G.exit && c !== start) { G.moss[c] = 1; used.add(c); } const d = pick([0, 1, 2, 3].filter((d) => G.link[c * 4 + d])); c = beside(G, c, d); } }
  G.water = new Uint8Array(N); for (const c of cells(R.water, (c) => from[c] > 1)) G.water[c] = 1;
  G.crystals = cells(R.crystals, (c) => from[c] > 2).map((c) => ({ c, x: midX(G, c), y: midY(G, c), wait: 0, ring: 0 }));
  G.drops = cells(R.stones, (c) => from[c] > 1 && from[c] < top * 0.7).map((c) => ({ x: midX(G, c), y: midY(G, c) }));
  // doors: across the way out
  G.doors = [];
  for (let k = 0; k < R.doors; k++) {
    const i = Math.round(((k + 0.6 + rand() * 0.5) / (R.doors + 0.3)) * (way.length - 2)), a = i ? way[i - 1] : start, b = way[i], d = [0, 1, 2, 3].find((d) => can(a, d) && beside(G, a, d) === b);
    if (d === undefined || G.link[a * 4 + d] === 2) continue;
    join(a, d, 2); G.doors.push({ a, b, d, open: 0, x: (midX(G, a) + midX(G, b)) / 2, y: (midY(G, a) + midY(G, b)) / 2 });
  }
  // the ones that listen
  G.beasts = [];
  for (let k = 0; k < R.beasts; k++) {
    let c = spot((c) => from[c] >= Math.max(4, top * 0.45) && (!R.asleep || (!way.includes(c) && reach(G, start, false, c)[G.exit] >= 0)), 300);
    if (c < 0) c = way[Math.floor(way.length * 0.7)];
    G.beasts.push({ x: midX(G, c), y: midY(G, c), state: R.asleep ? 'sleep' : 'roam', path: [], aim: null, t: 0, foot: k * 0.4, face: rand() * 6.28, looks: 0, trail: [], speed: 0 });
  }
  // the fine grid
  const w = cols * FINE + 3, h = rows * FINE + 3, damp = new Float32Array(w * h).fill(0.99);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (G.moss[cellOf(G, (x - 1) / FINE, (y - 1) / FINE)]) damp[y * w + x] = 0.86;
  G.field = new Field(w, h, walls(G), damp); G.rand = rand;
  return G;
}
function walls(G) {
  const w = G.cols * FINE + 3, h = G.rows * FINE + 3, m = new Uint8Array(w * h);
  for (const [x1, y1, x2, y2] of segments(G, true)) for (let y = y1 * FINE; y <= y2 * FINE + 2; y++) for (let x = x1 * FINE; x <= x2 * FINE + 2; x++) m[y * w + x] = 1;
  return m;
}
/* Every piece of wall, as lines between the corners of cells */
function segments(G, doors = false) {
  const list = [], solid = (l) => !l || (doors && l === 2);
  for (let y = 0; y <= G.rows; y++) for (let x = 0; x < G.cols; x++) if (y === G.rows ? true : solid(G.link[(y * G.cols + x) * 4 + 3])) list.push([x, y, x + 1, y]);
  for (let x = 0; x <= G.cols; x++) for (let y = 0; y < G.rows; y++) if (x === G.cols ? true : solid(G.link[(y * G.cols + x) * 4 + 2])) list.push([x, y, x, y + 1]);
  return list;
}

/* ---------- noise ---------- */
/* what: clap, stone, step, splash, crystal, scream, slam (yours) or thump, call, snore (theirs) */
function noise(G, what, x, y, far, amp) {
  const theirs = what === 'thump' || what === 'call' || what === 'snore', c = cellOf(G, x, y);
  if (G.moss[c] && what !== 'scream') { far *= 0.35; amp *= 0.6; }
  G.field.emit(theirs ? 1 : 0, grid(x), grid(y), amp);
  const dist = reach(G, c), me = cellOf(G, G.x, G.y), d = Math.max(Math.hypot(x - G.x, y - G.y), dist[me] * 0.85);
  // which side it comes from: the way the sound took to reach you
  let from = x - G.x; for (let k = 0; k < 4; k++) if (dist[me] > 1 && G.link[me * 4 + k] && dist[beside(G, me, k)] < dist[me]) from = DX[k] * 2 + (x - G.x) * 0.2;
  G.events.push({ type: 'noise', what, x, y, d, pan: clampTo(from / 3, -1, 1) });
  if (theirs || what === 'slam') return;
  const loud = what !== 'step' && what !== 'drip' && what !== 'scream';
  for (const b of G.beasts) { const k = dist[cellOf(G, b.x, b.y)]; if (k <= far) G.due.push({ t: G.t + k / TUNE.wave, b, x, y, what }); }
  if (loud) for (const q of G.crystals) { const k = dist[q.c]; if (k > 0 && k <= Math.min(far, 7) && q.wait <= 0) { q.wait = 5; G.due.push({ t: G.t + k / TUNE.wave + 0.45, sing: q }); } }
  if (loud || what === 'scream') for (const q of G.doors) { const k = Math.min(dist[q.a], dist[q.b]); if (k <= 4) G.due.push({ t: G.t + (k + 0.5) / TUNE.wave, door: q }); }
}
function clap(G) {
  if (G.over || G.wait > 0) return false;
  G.wait = TUNE.rest; G.claps++; G.clapped = 0.35; noise(G, 'clap', G.x, G.y, G.R.hears, 1.5); return true;
}
/* The slam of the way in behind you: a first look around, for free, that nothing comes for */
const slam = (G) => noise(G, 'slam', G.x, G.y, 0, 1.6);
function throwStone(G, tx, ty) {
  if (G.over || !G.stones) return false;
  const a = Math.atan2(ty - G.y, tx - G.x), far = clampTo(Math.hypot(tx - G.x, ty - G.y), 0.6, TUNE.throwFar); G.stones--;
  G.flying.push({ x: G.x, y: G.y, vx: Math.cos(a), vy: Math.sin(a), left: far, all: far }); G.events.push({ type: 'throw' }); return true;
}
const blocked = (G, x, y) => { const f = G.field, X = Math.round(grid(x)), Y = Math.round(grid(y)); return X < 1 || Y < 1 || X > f.w - 2 || Y > f.h - 2 || f.wall[Y * f.w + X]; };
function setDoor(G, q, open) { G.join(q.a, q.d, open ? 3 : 2); G.field.wall.set(walls(G)); G.field.build(); G.events.push({ type: 'door', open }); }

/* ---------- time ---------- */
function step(G, dt, input = {}) {
  G.t += dt; G.wait = Math.max(0, G.wait - dt); G.safe = Math.max(0, G.safe - dt); G.clapped = Math.max(0, (G.clapped || 0) - dt); if (G.thud && (G.thud.t -= dt) <= 0) G.thud = null;
  if (!G.over) { walk(G, dt, input); for (const b of G.beasts) prowl(G, b, dt); }
  for (let i = G.due.length; i--;) if (G.due[i].t <= G.t) { const e = G.due[i]; G.due.splice(i, 1); if (G.over) continue; if (e.b) heard(G, e.b, e); else if (e.sing) { e.sing.ring = 1; noise(G, 'crystal', e.sing.x, e.sing.y, TUNE.crystal, 1.1); } else if (e.door) { if (!e.door.open) setDoor(G, e.door, true); e.door.open = TUNE.door; } }
  for (const q of G.crystals) { q.wait -= dt; q.ring = Math.max(0, q.ring - dt * 0.8); }
  for (const q of G.doors) if (q.open > 0 && (q.open -= dt) <= 0) { if ([G, ...G.beasts].some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 0.6)) q.open = 0.4; else { q.open = 0; setDoor(G, q, false); } }
  for (let i = G.flying.length; i--;) { const s = G.flying[i], go = Math.min(s.left, 9 * dt), x = s.x + s.vx * go, y = s.y + s.vy * go; s.left -= go; s.x = clampTo(x, 0.3, G.cols - 0.3); s.y = clampTo(y, 0.3, G.rows - 0.3); /* over the walls */ if (s.left <= 0.001) { G.flying.splice(i, 1); keepOut(G, s); G.thud = { x: s.x, y: s.y, t: 1.6 }; if (!G.over) noise(G, 'stone', s.x, s.y, TUNE.stone, 1.3); } }
  G.field.step(dt, G.R.glow);
}
function walk(G, dt, { mx = 0, my = 0, run = false }) {
  const size = Math.hypot(mx, my), c = cellOf(G, G.x, G.y);
  G.idle += dt; G.going = size > 0.05 ? 1 : 0; G.running = run && G.going > 0;
  if (G.going) {
    const v = run ? TUNE.run : TUNE.sneak * Math.min(1, size), go = Math.min(v * dt, 0.09); G.face = Math.atan2(my, mx);
    const [ux, uy] = steer(G, c, mx / size, my / size); G.x += ux * go; G.y += uy * go;
    const hit = keepOut(G, G); if (hit) { G.field.touch(grid(hit.x), grid(hit.y), 9, 0.55); G.events.push({ type: 'brush' }); }
    G.foot += go;
    const wet = G.water[c], long = run ? 0.62 : wet ? 0.5 : 0.45;
    if (G.foot > long) {
      G.foot = 0; const [f, a] = wet ? (run ? [TUNE.splash, 0.8] : [TUNE.drip, 0.4]) : run ? [TUNE.steps, 0.4] : [0, 0];
      if (f && (wet || !G.moss[c])) noise(G, wet && run ? 'splash' : wet ? 'drip' : 'step', G.x, G.y, f, a); else G.field.touch(grid(G.x), grid(G.y), 9, 0.3);
    }
  }
  const last = G.trail[G.trail.length - 1]; if (!last || Math.hypot(last[0] - G.x, last[1] - G.y) > 0.2) G.trail.push([G.x, G.y]);
  for (let i = G.drops.length; i--;) if (G.stones < TUNE.pockets && Math.hypot(G.drops[i].x - G.x, G.drops[i].y - G.y) < 0.42) { G.drops.splice(i, 1); G.stones++; G.events.push({ type: 'pick' }); }
  if (Math.hypot(midX(G, G.exit) - G.x, midY(G, G.exit) - G.y) < 0.36) { G.over = 'out'; G.events.push({ type: 'out' }); }
}
/* A little help in the dark: you keep to the middle of a corridor, and slip into an opening you nearly hit */
function steer(G, c, ux, uy) {
  const flat = Math.abs(ux) > Math.abs(uy), d = flat ? (ux > 0 ? 0 : 2) : uy > 0 ? 1 : 3, open = (e, k) => { const l = G.link[e * 4 + k]; return l === 1 || l === 3; };
  const off = flat ? G.y - midY(G, c) : G.x - midX(G, c), sides = flat ? [3, 1] : [2, 0];
  let to = null;
  if (open(c, d)) { const e = beside(G, c, d); if (sides.some((k) => !open(c, k) || !open(e, k))) to = -off; } // the middle of this way
  else { const k = sides[off > 0 ? 1 : 0]; if (Math.abs(off) > 0.12 && open(c, k) && open(beside(G, c, k), d)) to = Math.sign(off) * (1 - Math.abs(off)); } // blocked, but the next cell along is open
  if (to === null || Math.abs(to) < 0.02) return [ux, uy];
  const across = flat ? uy : ux; if (Math.abs(across) > 0.6 && Math.sign(across) !== Math.sign(to)) return [ux, uy]; // clearly heading elsewhere
  const pull = Math.sign(to) * Math.min(0.75, Math.abs(to) * 5), along = Math.sqrt(1 - pull * pull) * Math.sign(flat ? ux : uy);
  return flat ? [along, pull] : [pull, along];
}
/* Pushes a round body out of the walls. Returns the place it touched. */
function keepOut(G, o, r = TUNE.body) {
  let hit = null; const thick = 1.6 / FINE;
  for (let k = 0; k < 2; k++) {
    const cx = clampTo(Math.floor(o.x), 0, G.cols - 1), cy = clampTo(Math.floor(o.y), 0, G.rows - 1);
    for (let y = Math.max(0, cy - 1); y <= Math.min(G.rows - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(G.cols - 1, cx + 1); x++) for (let d = 0; d < 4; d++) {
      const l = G.link[(y * G.cols + x) * 4 + d]; if (l === 1 || l === 3) continue;
      const x1 = x + (d === 0 ? 1 : 0), y1 = y + (d === 1 ? 1 : 0), px = d % 2 ? clampTo(o.x, x, x + 1) : x1, py = d % 2 ? y1 : clampTo(o.y, y, y + 1), dx = o.x - px, dy = o.y - py, q = Math.hypot(dx, dy);
      if (q < r + thick && q > 1e-6) { o.x = px + (dx / q) * (r + thick); o.y = py + (dy / q) * (r + thick); hit = { x: px, y: py }; }
    }
  }
  return hit;
}
/* It has ears and nothing else */
function heard(G, b, e) {
  if (b.state === 'stun') return;
  // a stone drowns out your footsteps until it has gone to look. Only a clap or a splash wins it back.
  const decoy = e.what === 'stone' || e.what === 'crystal', quiet = e.what === 'step' || e.what === 'drip';
  if (quiet && b.fooled > 0) return;
  if (e.what === 'stone') G.events.push({ type: 'fooled' });
  const loud = e.what !== 'step' && e.what !== 'drip';
  if (b.state === 'sleep') { if (!loud) return; b.state = 'wake'; b.t = 1.1; b.aim = e; G.events.push({ type: 'woke' }); noise(G, 'call', b.x, b.y, 0, 0.9); return; }
  if (b.state === 'wake') { b.aim = e; return; }
  b.fooled = decoy ? TUNE.fooled : 0;
  if (loud && (e.what === 'stone' || b.state !== 'hunt' || G.t - (b.called || -9) > 2.5)) { b.called = G.t; noise(G, 'call', b.x, b.y, 0, 0.9); }
  b.state = 'hunt'; b.aim = e; b.path = route(G, cellOf(G, b.x, b.y), cellOf(G, e.x, e.y)); b.looks = 2 + Math.floor(G.rand() * 2);
}
function prowl(G, b, dt) {
  const R = G.R, here = cellOf(G, b.x, b.y), d = Math.hypot(b.x - G.x, b.y - G.y);
  b.t -= dt; b.fooled = Math.max(0, (b.fooled || 0) - dt);
  const last = b.trail[b.trail.length - 1]; if (!last || Math.hypot(last[0] - b.x, last[1] - b.y) > 0.25) b.trail.push([b.x, b.y]);
  if (b.state === 'sleep') { b.speed = 0; if ((b.foot -= dt) < 0) { b.foot = 2.6; noise(G, 'snore', b.x, b.y, 0, 0.45); } }
  else if (b.state === 'wake') { if (b.t <= 0) { b.state = 'roam'; heard(G, b, b.aim); } }
  else if (b.state === 'stun') { b.speed = 0; if (b.t <= 0) { b.state = 'roam'; b.path = route(G, here, farFrom(G, here)); } }
  else {
    const hunting = b.state === 'hunt'; let v = hunting ? R.hunt : b.state === 'search' ? R.roam * 1.3 : R.roam;
    // so close that it hears you breathe, if you move
    if (d < 0.95 && G.going && !b.fooled && !G.safe && !between(G, b, G)) { b.state = 'hunt'; b.aim = { x: G.x, y: G.y }; b.path = []; b.looks = 2; v = R.hunt; }
    let to = b.path.length ? { x: midX(G, b.path[0]), y: midY(G, b.path[0]) } : b.state === 'hunt' && b.aim ? b.aim : null;
    if (b.path.length && doorAhead(G, here, b.path[0])) { b.path = []; to = null; }
    if (!to) next(G, b, here);
    else {
      const dx = to.x - b.x, dy = to.y - b.y, q = Math.hypot(dx, dy), go = v * dt;
      if (q <= go + 0.02) { b.x = to.x; b.y = to.y; if (b.path.length) b.path.shift(); else { b.aim = null; b.fooled = Math.min(b.fooled, 1.5); next(G, b, here); } }
      else { b.x += (dx / q) * go; b.y += (dy / q) * go; const a = Math.atan2(dy, dx); b.face += Math.atan2(Math.sin(a - b.face), Math.cos(a - b.face)) * Math.min(1, dt * 9); }
      b.foot += go; b.speed = v; if (b.foot > (hunting ? 0.85 : 0.95)) { b.foot = 0; noise(G, 'thump', b.x, b.y, 0, hunting ? 0.46 : 0.3); }
    }
  }
  if (b.state !== 'stun' && !G.safe && !G.over && d < TUNE.body + TUNE.beast && !between(G, b, G)) caught(G, b);
}
const doorAhead = (G, c, e) => { for (let d = 0; d < 4; d++) if (G.link[c * 4 + d] === 2 && beside(G, c, d) === e) return true; return false; };
/* A wall right between the two of them */
const between = (G, a, b) => { for (let i = 1; i < 8; i++) if (blocked(G, a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8)) return true; return false; };
const farFrom = (G, c) => { const far = reach(G, c, true), top = Math.max(...far), l = [...far.keys()].filter((i) => far[i] > top * 0.6); return l[Math.floor(G.rand() * l.length)] ?? c; };
/* Where to now? First it feels around the place of the noise. Then it wanders, and comes nearer if you take your time. */
function next(G, b, here) {
  const far = reach(G, here, true);
  if (b.looks > 0) { b.looks--; b.state = 'search'; const l = [...far.keys()].filter((i) => far[i] > 0 && far[i] <= 2); if (l.length) { b.path = route(G, here, l[Math.floor(G.rand() * l.length)]); return; } }
  b.state = 'roam';
  const near = G.rand() < Math.min(0.75, G.t / 90), me = reach(G, cellOf(G, G.x, G.y)), l = [...far.keys()].filter((i) => far[i] > 0 && i !== here && (!near || me[i] <= 5) && i !== G.exit);
  if (l.length) b.path = route(G, here, l[Math.floor(G.rand() * l.length)]); else b.path = [];
}
/* The first time, you scream, and it can't stand that. The second time is the end. */
function caught(G, b) {
  if (G.voice) {
    G.voice = false; G.safe = TUNE.stun; noise(G, 'scream', G.x, G.y, 0, 4); G.events.push({ type: 'scream' });
    for (const o of G.beasts) { o.state = 'stun'; o.t = TUNE.stun + 0.5; o.path = []; o.aim = null; o.looks = 0; }
    return;
  }
  G.over = 'caught'; G.by = b; G.events.push({ type: 'caught' }); noise(G, 'call', b.x, b.y, 0, 3);
}
if (typeof module !== 'undefined') module.exports = { steer, FINE, TUNE, NEWS, recipe, levelPoints, Field, newLevel, step, clap, slam, throwStone, reach, route, cellOf, midX, midY, segments, between, grid };
