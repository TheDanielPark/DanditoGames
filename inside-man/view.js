/* The two screens. The thief stands in the dark and sees a few tiles around them, never a beam.
   The lookout has the floor plan with everything on it, and nothing to press. */
const cv = document.getElementById('floor'), cx = cv.getContext('2d');
const TAU = Math.PI * 2, LIGHT = 2.5, INK = '#1b1f5e', RED = '#ff1f3d';
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let vw = 0, vh = 0, dpr = 1, plan = null, planKey = '';
function fit() {
  const r = cv.parentElement.getBoundingClientRect();
  if (!r.width || !r.height) return;
  dpr = Math.min(2.5, devicePixelRatio || 1); vw = r.width; vh = r.height;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); planKey = '';
}
new ResizeObserver(fit).observe(cv.parentElement); fit();
const edgeLine = (room, e) => { const c = e >> 1, x = c % room.W, y = c / room.W | 0; return e & 1 ? [x, y + 1, x + 1, y + 1] : [x + 1, y, x + 1, y + 1]; };
function stroke(c, lines, color, width, cap = 'round') { c.strokeStyle = color; c.lineWidth = width; c.lineCap = cap; c.beginPath(); for (const [a, b, d, e] of lines) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke(); }
const pic = (c, img, x, y, size) => { if (img.complete && img.naturalWidth) c.drawImage(img, x - size / 2, y - size / 2, size, size); };
function person(c, img, x, y, size, walking, now, flip) { const hop = walking && !still ? Math.abs(Math.sin(now / 95)) * .07 : 0; c.save(); c.translate(x, y - hop); if (flip) c.scale(-1, 1); if (walking && !still) c.rotate(Math.sin(now / 95) * .06); pic(c, img, 0, 0, size); c.restore(); }
function fan(c, room, eye, T, color) { // what a camera or a guard sees
  c.beginPath(); c.moveTo(eye.x, eye.y);
  for (let a = -eye.fov; a <= eye.fov + .01; a += eye.fov / 9) { const r = (eye.aim + a) * Math.PI / 180, d = cast(room, eye.x, eye.y, r, eye.reach, T).d; c.lineTo(eye.x + Math.cos(r) * d, eye.y + Math.sin(r) * d); }
  c.closePath(); c.fillStyle = color; c.fill();
}
function gap(c, room, cell, color) { // a door in the outer wall
  const x = cell % room.W, y = cell / room.W | 0;
  const l = y === room.H - 1 ? [x + .15, room.H, x + .85, room.H] : y === 0 ? [x + .15, 0, x + .85, 0] : x === 0 ? [0, y + .15, 0, y + .85] : [room.W, y + .15, room.W, y + .85];
  stroke(c, [l], color, .2, 'butt');
}
function word(c, text, x, y, size, color) { c.fillStyle = color; c.font = `700 ${size}px Text,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y); }

/* ---- the lookout's plan ---- */
function drawPlan(room, T, { spot, walking, got, now, home }) {
  const s = Math.min((vw - 24) / room.W, (vh - 24) / room.H), ox = (vw - s * room.W) / 2, oy = (vh - s * room.H) / 2;
  const key = [room.seed, room.n, room.shows[0]?.kind, got, vw, vh, PICS.ready].join();
  if (key !== planKey) { // all that stands still is drawn once
    planKey = key; plan ??= document.createElement('canvas'); plan.width = cv.width; plan.height = cv.height;
    const c = plan.getContext('2d');
    c.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
    for (let i = 0; i < room.N; i++) { c.fillStyle = (i % room.W + (i / room.W | 0)) % 2 ? '#e9edff' : '#dbe1fb'; c.fillRect(i % room.W, i / room.W | 0, 1.01, 1.01); }
    for (const h of room.shows) { const x = h.c % room.W, y = h.c / room.W | 0; c.fillStyle = '#aab6ec'; c.beginPath(); c.roundRect(x + .06, y + .06, .88, .88, .16); c.fill(); pic(c, PICS.shows[h.kind], x + .5, y + .5, .76); }
    stroke(c, [[0, 0, room.W, 0], [0, 0, 0, room.H], [room.W, 0, room.W, room.H], [0, room.H, room.W, room.H]], INK, .16);
    const walls = []; for (let e = 0; e < room.N * 2; e++) if (room.wall[e] && across(room, e) >= 0) walls.push(edgeLine(room, e));
    stroke(c, walls, INK, .14);
    gap(c, room, room.start, '#fff'); gap(c, room, room.exit, got ? '#00c26a' : '#7fcfa5');
    word(c, 'IN', room.start % room.W + .5, room.H - .5, .34, '#6a74b8');
  }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(plan, 0, 0);
  cx.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
  const beat = still ? 0 : Math.sin(now / 260) * .04;
  // the way out, and the loot until it's gone
  const ex = room.exit % room.W + .5, ey = (room.exit / room.W | 0) + .5;
  cx.fillStyle = got ? '#00c26a' : '#7fcfa5'; cx.beginPath(); cx.roundRect(ex - .43 - (got ? beat : 0), ey - .24 - (got ? beat : 0), .86 + (got ? beat * 2 : 0), .48 + (got ? beat * 2 : 0), .12); cx.fill();
  word(cx, 'OUT', ex, ey + .02, .34, got ? '#fff' : INK);
  if (!got) { const x = room.loot % room.W + .5, y = (room.loot / room.W | 0) + .5; cx.fillStyle = '#ffc62e'; cx.beginPath(); cx.arc(x, y, .47 + beat, 0, TAU); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, .4, 0, TAU); cx.fill(); pic(cx, PICS.loot[room.n % LOOT_ART.length], x, y, .6); }
  // walls that slide
  const p = T * 1000 / room.half, left = 1 - (p - Math.floor(p));
  for (const w of room.slides) {
    const l = edgeLine(room, w.e), is = slideShut(room, w, T), soon = left * room.half < 1200, mx = (l[0] + l[2]) / 2, my = (l[1] + l[3]) / 2;
    if (is) stroke(cx, [l], soon && Math.floor(now / 130) % 2 ? '#8a5cff' : '#5a2be0', .2, 'butt');
    else { cx.setLineDash([.12, .12]); stroke(cx, [l], soon && Math.floor(now / 130) % 2 ? '#5a2be0' : '#a78cf0', .1, 'butt'); cx.setLineDash([]); }
    dial(mx, my, left, is ? '#5a2be0' : '#8a6be8');
  }
  for (const c of room.cams) fan(cx, room, camEye(c, T), T, 'rgba(255,31,61,.3)');
  const men = room.guards.map((g) => guardAt(room, g, T));
  for (const g of men) fan(cx, room, g, T, 'rgba(255,122,0,.42)');
  for (const l of room.lasers) {
    const lines = l.edges.map((e) => edgeLine(room, e)), on = laserOn(l, T), k = laserLeft(l, T);
    if (on) { stroke(cx, lines, 'rgba(255,31,61,.28)', .3, 'butt'); stroke(cx, lines, RED, .11, 'butt'); }
    else { cx.setLineDash([.07, .13]); stroke(cx, lines, '#ff8494', .06, 'butt'); cx.setLineDash([]); }
    const [a, b, d, e] = lines[0]; dial((a + d) / 2, (b + e) / 2, k, on ? RED : '#00a35a');
  }
  for (const c of room.cams) camera(cx, c.x, c.y, camAim(c, T), INK);
  for (const [i, g] of men.entries()) person(cx, PICS.guard, g.x, g.y - .06, .86, !g.resting, now + i * 40, Math.abs(g.aim) > 100 && Math.abs(g.aim) < 260);
  if (spot) {
    cx.strokeStyle = '#fff'; cx.lineWidth = .16; cx.beginPath(); cx.arc(spot.x, spot.y, .46, 0, TAU); cx.stroke();
    cx.strokeStyle = home ? '#00a35a' : INK; cx.lineWidth = .07; cx.stroke();
    person(cx, PICS.thief, spot.x, spot.y - .04, .84, walking, now);
  }
}
function dial(x, y, left, color) { // how long until it changes
  cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, .2, 0, TAU); cx.fill();
  cx.fillStyle = color; cx.beginPath(); cx.moveTo(x, y); cx.arc(x, y, .16, -TAU / 4, -TAU / 4 + TAU * left); cx.closePath(); cx.fill();
}
function camera(c, x, y, aim, color) { c.save(); c.translate(x, y); c.rotate(aim * Math.PI / 180); c.fillStyle = color; c.beginPath(); c.roundRect(-.16, -.12, .32, .24, .05); c.fill(); c.fillStyle = RED; c.fillRect(.13, -.08, .08, .16); c.restore(); }

/* ---- the thief's torch ---- */
let scale = 60;
const scaleNow = () => Math.min(vw / 5.6, vh / 5.8, 120);
function drawDark(room, T, { spot, walking, got, now, heat, shield }) {
  scale = scaleNow(); const { x, y } = spot, S = scale * dpr;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#07081a'; cx.fillRect(0, 0, cv.width, cv.height);
  cx.setTransform(S, 0, 0, S, cv.width / 2 - x * S, cv.height / 2 - y * S);
  // the light stops at walls
  const seen = new Set(), rays = 150; const rim = new Path2D();
  for (let i = 0; i < rays; i++) { const a = i / rays * TAU + .0013, r = cast(room, x, y, a, LIGHT, T); if (r.e >= 0) seen.add(r.e); const px = x + Math.cos(a) * (r.d + .03), py = y + Math.sin(a) * (r.d + .03); i ? rim.lineTo(px, py) : rim.moveTo(px, py); }
  rim.closePath();
  cx.save(); cx.clip(rim);
  const x0 = Math.max(0, Math.floor(x - LIGHT)), x1 = Math.min(room.W - 1, Math.floor(x + LIGHT)), y0 = Math.max(0, Math.floor(y - LIGHT)), y1 = Math.min(room.H - 1, Math.floor(y + LIGHT));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { cx.fillStyle = (i + j) % 2 ? '#f0c98a' : '#dfae69'; cx.fillRect(i, j, 1.01, 1.01); }
  const inView = (c) => { const a = c % room.W, b = c / room.W | 0; return a >= x0 && a <= x1 && b >= y0 && b <= y1; };
  for (const h of room.shows) if (inView(h.c)) { const a = h.c % room.W, b = h.c / room.W | 0; cx.fillStyle = '#7a1230'; cx.beginPath(); cx.roundRect(a + .05, b + .05, .9, .9, .12); cx.fill(); cx.fillStyle = '#a51d43'; cx.beginPath(); cx.roundRect(a + .11, b + .11, .78, .78, .08); cx.fill(); pic(cx, PICS.shows[h.kind], a + .5, b + .48, .78); }
  if (inView(room.loot)) { const a = room.loot % room.W + .5, b = (room.loot / room.W | 0) + .5; cx.fillStyle = '#fff3cf'; cx.beginPath(); cx.arc(a, b, .44, 0, TAU); cx.fill(); if (!got) pic(cx, PICS.loot[room.n % LOOT_ART.length], a, b, .66); }
  if (inView(room.exit)) word(cx, 'OUT', room.exit % room.W + .5, (room.exit / room.W | 0) + .5, .36, '#0a7a46');
  const men = room.guards.map((g) => guardAt(room, g, T));
  for (const g of men) if (Math.hypot(g.x - x, g.y - y) < LIGHT + 1) { fan(cx, room, g, T, 'rgba(255,255,220,.4)'); person(cx, PICS.guard, g.x, g.y - .06, .9, !g.resting, now); }
  cx.restore();
  // walls the light falls on
  const lines = [...seen].map((e) => [edgeLine(room, e), room.slider[e]]);
  stroke(cx, lines.filter((l) => !l[1]).map((l) => l[0]), '#fff3df', .15); stroke(cx, lines.filter((l) => l[1]).map((l) => l[0]), '#a98bff', .2, 'butt');
  const near2 = (a, b) => Math.hypot(a - x, b - y) < LIGHT;
  const outer = []; for (let j = y0; j <= y1; j++) { if (x0 === 0) outer.push([0, j, 0, j + 1]); if (x1 === room.W - 1) outer.push([room.W, j, room.W, j + 1]); } for (let i = x0; i <= x1; i++) { if (y0 === 0) outer.push([i, 0, i + 1, 0]); if (y1 === room.H - 1) outer.push([i, room.H, i + 1, room.H]); }
  const lit = outer.filter(([a, b, d, e]) => { const mx = (a + d) / 2, my = (b + e) / 2, dist = Math.hypot(mx - x, my - y); return dist < LIGHT && cast(room, x, y, Math.atan2(my - y, mx - x), dist, T).d > dist - .1; });
  stroke(cx, lit, '#fff3df', .17); if (near2(room.exit % room.W + .5, (room.exit / room.W | 0) + .5)) gap(cx, room, room.exit, '#00c26a');
  // the boxes that beams come from can be seen, the beams can't
  const clear = (a, b) => { const d = Math.hypot(a - x, b - y); return d < LIGHT - .1 && (d < .3 || cast(room, x, y, Math.atan2(b - y, a - x), d, T).d > d - .2); };
  for (const l of room.lasers) { const pts = l.edges.flatMap((e) => { const q = edgeLine(room, e); return [[q[0], q[1]], [q[2], q[3]]]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [a, b] of [pts[0], pts[pts.length - 1]]) if (clear(a, b)) { cx.fillStyle = '#1b1f2e'; cx.beginPath(); cx.arc(a, b, .15, 0, TAU); cx.fill(); cx.fillStyle = '#ff6b7f'; cx.beginPath(); cx.arc(a, b, .07, 0, TAU); cx.fill(); } }
  for (const c of room.cams) if (clear(c.x, c.y)) camera(cx, c.x, c.y, camAim(c, T), '#2a2d44');
  // fades to black
  const g = cx.createRadialGradient(x, y, .5, x, y, LIGHT); g.addColorStop(0, 'rgba(7,8,26,0)'); g.addColorStop(.55, 'rgba(7,8,26,.18)'); g.addColorStop(1, 'rgba(7,8,26,.97)');
  cx.fillStyle = g; cx.fillRect(x - LIGHT - .3, y - LIGHT - .3, LIGHT * 2 + .6, LIGHT * 2 + .6);
  if (!shield || Math.floor(now / 160) % 2 || still) person(cx, PICS.thief, x, y - .06, .86, walking, now);
  if (heat > 0) { cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.strokeStyle = `rgba(255,31,61,${Math.min(1, heat)})`; cx.lineWidth = 26; cx.strokeRect(0, 0, vw, vh); word(cx, '!', vw / 2, vh / 2 - scale * .85, scale * .7, RED); }
}
