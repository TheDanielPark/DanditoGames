/* The museum: rooms, and everything in them that moves. A room is made from its number and a seed, and lasers,
   cameras, guards and walls follow the shared clock, so both phones see the same room and send none of it.
   Cells are numbered y * W + x. An edge is cell * 2 for its right side and cell * 2 + 1 for its bottom side. */
const STEP = .3;            // seconds to walk one tile
const NOTICE = .35;         // seconds a camera or a guard needs to notice you
const LIVES = 3;
const TWISTS = ['pad', 'switch', 'walls', 'feeds', 'dark'];
const FACING = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const dice = (seed) => { // whole numbers only, so every browser rolls the same
  let a = seed >>> 0;
  return (n) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
};
const shuffle = (list, roll) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* what each room number holds: one new thing at a time up to room 8, then mixes */
function recipe(n) {
  const more = (a, by, most) => Math.min(most, a + Math.floor(n / by));
  const size = n < 2 ? [6, 8] : n < 4 ? [7, 9] : n < 7 ? [8, 10] : n < 10 ? [8, 11] : [9, 12];
  const first = { 1: [2, 0, 0], 2: [1, 2, 0], 3: [1, 0, 1], 4: [2, 1, 0], 5: [2, 1, 0], 6: [1, 1, 1], 7: [2, 1, 0], 8: [2, 1, 0] }[n];
  const [lasers, cams, guards] = first || [more(1, 5, 5), more(0, 5, 4), more(0, 8, 3)];
  const twists = n < 4 ? [] : n < 9 ? [TWISTS[n - 4]] : shuffle(TWISTS, dice(n * 7919)).slice(0, n < 14 ? 2 : 3);
  return { size, lasers, cams, guards, twists,
    off: Math.round(Math.max(2, 3.5 - n * .1) * 1000), on: Math.round(Math.min(3.2, 2 + n * .08) * 1000),
    slack: Math.max(.35, .75 - n * .025) };
}

function makeRoom(n, seed, ease = 0) {
  const r = recipe(n), roll = dice(seed), [W, H] = r.size, N = W * H;
  const room = { n, seed, W, H, N, ...r, wall: new Uint8Array(N * 2), solid: new Uint8Array(N), slides: [], slider: new Uint8Array(N * 2), doors: [], halls: [] };
  for (let y = 0; y < H; y++) room.wall[(y * W + W - 1) * 2] = 1;
  for (let x = 0; x < W; x++) room.wall[((H - 1) * W + x) * 2 + 1] = 1;
  // split the floor into galleries, each split with a doorway or two
  const split = (x, y, w, h) => {
    const tall = h > w || (h === w && roll(2)), long = tall ? h : w, wide = tall ? w : h;
    if (long < 4 || (long * wide <= 9 && roll(2))) { room.halls.push([x, y, w, h]); return; }
    const at = 2 + roll(long - 3), open = new Set([roll(wide)]);
    if (wide > 3) open.add(roll(wide));
    for (let i = 0; i < wide; i++) {
      const e = tall ? ((y + at - 1) * W + x + i) * 2 + 1 : ((y + i) * W + x + at - 1) * 2;
      if (open.has(i)) room.doors.push(e); else room.wall[e] = 1;
    }
    if (tall) { split(x, y, w, at); split(x, y + at, w, h - at); } else { split(x, y, at, h); split(x + at, y, w - at, h); }
  };
  split(0, 0, W, H);
  const inner = []; for (let e = 0; e < N * 2; e++) if (room.wall[e] && across(room, e) >= 0) inner.push(e);
  for (const e of shuffle(inner, roll).slice(0, 2 + (n > 5))) { room.wall[e] = 0; room.doors.push(e); }

  room.start = (H - 1) * W + roll(W);
  const from = distances(room, room.start), far = Math.max(...from);
  const cells = shuffle([...Array(N).keys()], roll);
  room.loot = cells.find((c) => from[c] >= far * .7);
  const back = distances(room, room.loot), rim = (c) => c % W === 0 || c % W === W - 1 || c < W || c >= N - W;
  room.exit = cells.filter((c) => rim(c) && c !== room.start && from[c] > 2).sort((a, b) => Math.min(back[b], far) - Math.min(back[a], far))[roll(4)];

  // exhibits stand where nobody gets cut off, and never in a doorway
  const keep = new Set([room.start, room.loot, room.exit]);
  for (const e of room.doors) { keep.add(e >> 1); keep.add(across(room, e)); }
  room.shows = [];
  const kinds = shuffle([...Array(SHOWS).keys()], roll);
  for (const c of cells) {
    if (room.shows.length >= Math.min(SHOWS, Math.round(N / 10) + 1)) break;
    if (keep.has(c)) continue;
    room.solid[c] = 1;
    if (distances(room, room.start).some((d, i) => d < 0 && !room.solid[i])) room.solid[c] = 0;
    else room.shows.push({ c, kind: kinds[room.shows.length] });
  }
  room.way = [walk(room, room.start, room.loot), walk(room, room.loot, room.exit)];
  if (r.twists.includes('walls')) {
    const path = new Set(room.way.flatMap((w) => w.slice(1).map((c, i) => between(room, w[i], c))));
    const doors = shuffle(room.doors, roll).sort((a, b) => path.has(b) - path.has(a)).slice(0, 6);
    room.slides = doors.map((e, i) => ({ e, g: i % 2 }));
    for (const s of room.slides) room.slider[s.e] = s.g + 1;
    room.half = 5500;
  }
  Object.assign(room, hazards(room, roll, ease));
  if (r.twists.includes('pad')) {
    const all = shuffle([...Array(GLYPHS).keys()], roll), long = n < 9 ? 4 : 5;
    room.order = all.slice(0, long); room.keys = shuffle(all.slice(0, 6), roll);
  }
  if (r.twists.includes('feeds')) { // the same floor plan, but everything on it is wrong
    const other = dice(seed ^ 0x5bd1e995), turn = 1 + other(room.shows.length - 1);
    room.fake = { ...room, shows: room.shows.map((s, i) => ({ c: s.c, kind: room.shows[(i + turn) % room.shows.length].kind })), ...hazards(room, other, ease) };
    room.real = [other(2), other(2)]; // which feed is the live one, before and after the loot
  }
  return room;
}

function hazards(room, roll, ease) {
  const { W } = room, many = recipe(room.n), ways = room.way.map((w) => w.slice(1).map((c, i) => between(room, w[i], c)));
  const lasers = [], cams = [], guards = [], sliding = new Set(room.slides.map((s) => s.e)), used = new Set();
  const spots = [shuffle(ways[0], roll), shuffle(ways[1], roll)];
  for (let i = 0; lasers.length < many.lasers && i < 40; i++) {
    const e = spots[i % 2].pop();
    if (e === undefined || used.has(e) || sliding.has(e)) continue;
    const beam = beamThrough(room, e);
    if (beam.length > 5 || beam.some((b) => sliding.has(b))) continue;
    beam.forEach((b) => { used.add(b); });
    const off = room.off + ease * 300;
    lasers.push({ edges: beam, on: room.on, per: room.on + off, ph: roll(room.on + off) });
  }
  const onWay = new Set(room.way.flat());
  const halls = shuffle(room.halls.filter(([, , w, h]) => w * h > 3), roll)
    .sort((a, b) => hits(b) - hits(a));
  function hits([x, y, w, h]) { let k = 0; for (const c of onWay) if (c % W >= x && c % W < x + w && c >= y * W && c < (y + h) * W) k++; return Math.min(k, 3); }
  for (const [x, y, w, h] of halls.slice(0, many.cams)) {
    const right = roll(2), low = roll(2);
    cams.push({ x: right ? x + w - .14 : x + .14, y: low ? y + h - .14 : y + .14, base: [[45, 315], [135, 225]][right][low], swing: 38, fov: 19, reach: 3.3, per: 6500 + roll(2500), ph: roll(9000) });
  }
  const mids = shuffle([...room.way[0].slice(3, -3), ...room.way[1].slice(3, -3)], roll);
  for (let i = 0; guards.length < many.guards && i < mids.length; i++) {
    const d = distances(room, mids[i], sliding), ends = shuffle([...d.keys()], roll).filter((c) => d[c] >= 3 && d[c] <= 6);
    if (!ends.length) continue;
    const one = walk(room, mids[i], ends[0], sliding), tail = ends.find((c) => { const w = walk(room, mids[i], c, sliding); return w[1] !== one[1]; });
    const path = tail === undefined ? one : [...walk(room, mids[i], tail, sliding).reverse(), ...one.slice(1)];
    guards.push({ path: path.slice(0, 9), leg: 850, wait: 1400, ph: roll(20000), fov: 27, reach: 2.6 });
  }
  return { lasers, cams, guards };
}

/* ---- the floor ---- */
const across = (room, e) => { // the cell on the far side of an edge, or -1 for the outer wall
  const c = e >> 1;
  return e & 1 ? (c + room.W < room.N ? c + room.W : -1) : (c % room.W < room.W - 1 ? c + 1 : -1);
};
const between = (room, a, b) => b === a + 1 ? a * 2 : b === a - 1 ? b * 2 : b === a + room.W ? a * 2 + 1 : b * 2 + 1;
const near = (room, c, i) => { const x = c % room.W + FACING[i][0], y = (c / room.W | 0) + FACING[i][1]; return x < 0 || y < 0 || x >= room.W || y >= room.H ? -1 : y * room.W + x; };
const shut = (room, e, T) => room.wall[e] === 1 || (room.slider[e] > 0 && Math.floor(T * 1000 / room.half) % 2 === room.slider[e] - 1);
const slideShut = (room, s, T) => Math.floor(T * 1000 / room.half) % 2 === s.g;
const open = (room, a, b, T) => b >= 0 && !room.solid[b] && !shut(room, between(room, a, b), T);

function flood(room, from, avoid) { // with sliding walls taken as open, unless they are to be avoided
  const d = new Array(room.N).fill(-1), via = [], line = [from]; d[from] = 0;
  for (const c of line) for (let i = 0; i < 4; i++) {
    const b = near(room, c, i);
    if (b < 0 || d[b] >= 0 || room.solid[b] || room.wall[between(room, c, b)] || avoid?.has(between(room, c, b))) continue;
    d[b] = d[c] + 1; via[b] = c; line.push(b);
  }
  return [d, via];
}
const distances = (room, from, avoid) => flood(room, from, avoid)[0];
function walk(room, from, to, avoid) { const via = flood(room, from, avoid)[1], w = [to]; while (w[0] !== from) { if (via[w[0]] === undefined) return [from]; w.unshift(via[w[0]]); } return w; }

function beamThrough(room, e) { // a beam runs along the line between tiles until a wall stops it
  const { W, wall } = room, beam = [e], flat = e & 1, by = flat ? 1 : W;
  for (const way of [1, -1]) for (let at = e >> 1; ;) {
    const next = at + by * way, low = Math.min(at, next);
    if (next < 0 || next >= room.N || (flat && (next / W | 0) !== (at / W | 0))) break;
    const side = flat ? low * 2 : low * 2 + 1, twin = flat ? (low + W) * 2 : (low + 1) * 2 + 1;
    if (wall[side] || wall[twin] || wall[next * 2 + flat]) break;
    beam.push(next * 2 + flat); at = next;
  }
  return beam;
}

/* ---- what moves, T seconds after the room began ---- */
const laserOn = (l, T) => (T * 1000 + l.ph) % l.per < l.on;
const laserLeft = (l, T) => { const p = (T * 1000 + l.ph) % l.per; return p < l.on ? (l.on - p) / l.on : (l.per - p) / (l.per - l.on); }; // share of this phase still to go
const camAim = (c, T) => c.base + c.swing * Math.sin((T * 1000 + c.ph) / c.per * 2 * Math.PI);
function guardAt(room, g, T) {
  const L = g.path.length - 1, half = L * g.leg + g.wait, t = (T * 1000 + g.ph) % (2 * half), back = t >= half, u = t % half;
  const at = Math.min(L, u / g.leg), i = Math.min(L - 1, Math.floor(at)), k = at - i, order = (j) => g.path[back ? L - j : j];
  const a = order(i), b = order(i + 1), ax = a % room.W, ay = a / room.W | 0, dx = b % room.W - ax, dy = (b / room.W | 0) - ay;
  let aim = Math.atan2(dy, dx) * 180 / Math.PI;
  const resting = u > L * g.leg;
  if (resting && u > L * g.leg + g.wait / 2) aim += 180; // turns around halfway through the rest
  return { x: ax + .5 + dx * k, y: ay + .5 + dy * k, aim, resting, fov: g.fov, reach: g.reach };
}
function cast(room, x, y, angle, reach, T) { // how far a line of sight goes, and the wall that stops it
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let cx = Math.floor(x), cy = Math.floor(y);
  const sx = Math.sign(dx), sy = Math.sign(dy), ix = Math.abs(1 / dx), iy = Math.abs(1 / dy);
  let tx = sx > 0 ? (cx + 1 - x) * ix : sx < 0 ? (x - cx) * ix : Infinity, ty = sy > 0 ? (cy + 1 - y) * iy : sy < 0 ? (y - cy) * iy : Infinity;
  for (;;) {
    const t = Math.min(tx, ty);
    if (t >= reach) return { d: reach, e: -1 };
    const c = cy * room.W + cx, side = tx < ty;
    if (side ? cx + sx < 0 || cx + sx >= room.W : cy + sy < 0 || cy + sy >= room.H) return { d: t, e: -1 };
    const e = side ? (sx > 0 ? c : c - 1) * 2 : (sy > 0 ? c : c - room.W) * 2 + 1;
    if (shut(room, e, T)) return { d: t, e };
    if (side) { cx += sx; tx += ix; } else { cy += sy; ty += iy; }
  }
}
function sees(room, eye, x, y, T) {
  const dx = x - eye.x, dy = y - eye.y, d = Math.hypot(dx, dy);
  if (d > eye.reach) return false;
  if (d < .01) return true;
  const a = Math.atan2(dy, dx), off = Math.abs(((a * 180 / Math.PI - eye.aim) % 360 + 540) % 360 - 180);
  return off <= eye.fov && cast(room, eye.x, eye.y, a, d, T).d >= d - .001;
}
const camEye = (c, T) => ({ x: c.x, y: c.y, aim: camAim(c, T), fov: c.fov, reach: c.reach });
function spotted(room, x, y, T) { // 'touch' is at once, the others take a moment
  for (const g of room.guards) { const p = guardAt(room, g, T); if (Math.hypot(p.x - x, p.y - y) < .55) return 'touch'; if (sees(room, p, x, y, T)) return 'guard'; }
  for (const c of room.cams) if (sees(room, camEye(c, T), x, y, T)) return 'camera';
  return null;
}
const beamAt = (room, a, b, T) => { const e = between(room, a, b); return room.lasers.some((l) => l.edges.includes(e) && laserOn(l, T)); };

/* ---- can it be done? Tries every way through at once, with time to spare for talking ---- */
function danger(room, seconds) {
  const ticks = Math.ceil(seconds / STEP), raw = [], wide = Math.ceil(room.slack / STEP);
  for (let i = 0; i < ticks; i++) { const row = new Uint8Array(room.N); for (let c = 0; c < room.N; c++) if (!room.solid[c]) row[c] = spotted(room, c % room.W + .5, (c / room.W | 0) + .5, i * STEP) ? 1 : 0; raw.push(row); }
  const bad = raw.map((row, i) => { const b = row.slice(); for (let k = 1; k <= wide; k++) for (const o of [raw[i - k], raw[i + k]]) if (o) for (let c = 0; c < b.length; c++) b[c] |= o[c]; return b; });
  return { raw, bad };
}
function solve(room, bad, from, to, tick, route) {
  const s = room.slack; let here = new Set([from]); const came = [];
  const clear = (a, b, i) => { for (const t of [i * STEP - s, i * STEP, (i + 1) * STEP, (i + 1) * STEP + s]) if (t >= 0 && (!open(room, a, b, t) || beamAt(room, a, b, t))) return false; return true; };
  for (let i = tick; i + 1 < bad.length; i++) {
    const next = new Set(), via = new Map();
    for (const c of here) for (let k = -1; k < 4; k++) {
      const b = k < 0 ? c : near(room, c, k);
      if (b < 0 || next.has(b) || bad[i + 1][b] && b !== from || (k >= 0 && !clear(c, b, i))) continue;
      next.add(b); via.set(b, c);
    }
    if (route) came.push(via);
    if (next.has(to)) { if (!route) return i + 1; const w = [to]; for (let j = came.length - 1; j >= 0; j--) w.unshift(came[j].get(w[0])); return w; }
    here = next;
  }
  return null;
}
function judge(room) { // seconds the quickest safe way takes, or null if the room is unfair or dull
  const tick = (s) => Math.round(s / STEP), r = recipe(room.n), at = (c, t) => spotted(room, c % room.W + .5, (c / room.W | 0) + .5, t);
  if (room.start === room.loot || room.exit === undefined || room.way.some((w) => w.length < 5) || room.lasers.length < Math.min(2, r.lasers) || room.cams.length < Math.min(1, r.cams) || room.guards.length < Math.min(1, r.guards)) return null;
  for (let t = 0; t < 40; t += STEP) if (at(room.start, t) || at(room.loot, t)) return null;
  // walking straight there without listening has to go wrong most of the time
  let hit = 0, tries = 0;
  for (const way of room.way) for (let t = 0; t < 6; t++) {
    tries++;
    if (way.some((c, i) => { const now = t * 1.7 + i * STEP; return at(c, now) || (i && (beamAt(room, way[i - 1], c, now - STEP / 2) || shut(room, between(room, way[i - 1], c), now - STEP))); })) hit++;
  }
  if (hit / tries < .6) return null;
  const { raw, bad } = danger(room, 90);
  if (raw.some((row) => row[room.start] || row[room.loot])) return null;
  const one = [0, 14].map((t) => solve(room, bad, room.start, room.loot, tick(t)));
  if (one.includes(null) || one[0] * STEP > 24) return null;
  const two = [2, 13].map((t) => solve(room, bad, room.loot, room.exit, one[0] + tick(t)));
  if (two.includes(null)) return null;
  const quick = (two[0] - tick(2)) * STEP;
  return quick < 45 ? quick : null;
}
function* findRoom(n, seed) { // tries seeds until a room is fair; after a while the lasers rest a little longer
  for (let i = 0; ; i++) {
    const s = (seed + i * 7919) >>> 0, ease = Math.min(9, Math.floor(i / 25)), room = makeRoom(n, s, ease), quick = judge(room);
    if (quick) return { seed: s, ease, limit: Math.round((50 + quick * (n < 9 ? 4.5 : 3.8) + (room.order ? 25 : 0) + (room.fake ? 20 : 0)) / 10) * 10, tries: i + 1 };
    yield;
  }
}
