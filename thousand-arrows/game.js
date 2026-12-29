/* Thousand Arrows: the game itself. Rules and tuning are in engine.js, the drawings in art.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-arrows-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-arrows-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('thousand-arrows', 20); // shared by all Dandito Games, see board.js
const calmly = matchMedia('(prefers-reduced-motion: reduce)');
const KANJI = ['朝', '昼', '夕', '夜', '月']; // morning, noon, evening, night, moon
let mode = 'home'; // home, live, paused, dying, over
let G = newRun(1), best = store.get('best', 0), practice = 0, beaten = false;

/* ---------- the picture ---------- */
/* The garden in page pixels, its size in dots, dots to a garden unit, and page pixels to a dot */
const V = { w: 0, h: 0, dw: 0, dh: 0, q: 1, cell: 1, home: false };
const ground = $('ground').getContext('2d'), ctx = $('play').getContext('2d');
let grounds = [], shown = 0, fading = null, marks = [];
function size() {
  const W = $('stage').clientWidth, H = $('stage').clientHeight, home = mode === 'home';
  if (!W || !H) return;
  const aspect = clamp(W / H, 0.5, 2), w = Math.min(W, H * aspect), h = Math.min(H, W / aspect);
  if (w === V.w && h === V.h && home === V.home && V.ratio === devicePixelRatio) return;
  const n = newRun(w / h), fx = n.w / G.w, fy = n.h / G.h, moved = Math.abs(fx - 1) > 0.001;
  // a dot is always a whole number of screen pixels. The start screen looks closer, so its dots are bigger.
  const dpr = devicePixelRatio || 1, want = home ? Math.min(w / 74, h / (w > h ? 74 : 100)) : (w / n.w) * 1.6, cell = Math.max(1, Math.round(want * dpr)) / dpr;
  Object.assign(V, { w, h, home, ratio: devicePixelRatio, cell, dw: Math.ceil(w / cell), dh: Math.ceil(h / cell), q: w / cell / n.w });
  Object.assign($('yard').style, { width: w + 'px', height: h + 'px', left: Math.round((W - w) / 2) + 'px', top: Math.round((H - h) / 2) + 'px' });
  for (const id of ['ground', 'play']) { $(id).width = V.dw; $(id).height = V.dh; $(id).style.width = V.dw * cell + 'px'; $(id).style.height = V.dh * cell + 'px'; }
  // the garden keeps its area, so a turned phone gets a garden of the new shape, with everything in it moved along
  if (moved) for (const o of [G, ...G.arrows, ...G.marks, ...G.fires, ...G.stuck, ...G.kites, ...tail, ...prints, ...bits]) { o.x *= fx; o.y *= fy; if (o.tx !== undefined) { o.tx *= fx; o.ty *= fy; } }
  G.w = n.w; G.h = n.h;
  aim = null; fading = null;
  grounds = SKIES.slice(0, home ? 1 : 5).map((c) => garden(V.dw, V.dh, c, home ? 1.4 : 1));
  const r = Math.round(TUNE.land * V.q), burn = Math.round(TUNE.burn * V.q);
  marks = SKIES.map((c) => ({ hit: rings(r, c.mark || RED), fire: rings(r, '#ff7a1a'), burnt: disc(burn, 0.85, { fill: true, dots: true, col: '#3a0a08' }), shade: disc(7, 0.36, { fill: true, col: c.shade }) }));
  scene(home ? 0 : G.stage);
  if (mode === 'live' && moved) pause(); else draw(0);
}
/* The mark where an arrow will land: a ring that fills up */
const rings = (r, col) => Array.from({ length: 6 }, (_, i) => { const c = disc(r, 0.86, { wide: 1.1, col }); if (i) { const f = disc(Math.max(1, Math.round((r * i) / 5) - 1), 0.86, { fill: true, dots: i < 5, col }); c.getContext('2d').drawImage(f, (c.width - f.width) / 2, (c.height - f.height) / 2); } return c; });
/* Shows a time of day at once, or melts into it */
function scene(stage) { fading = null; shown = stage; ground.putImageData(grounds[stage], 0, 0); }
function fade(stage) { if (calmly.matches || !grounds[stage]) return scene(stage); fading = { from: grounds[shown], to: grounds[stage], t: 0, at: -1 }; shown = stage; }
function melting(dt) {
  if (!fading) return;
  fading.t += dt / 1.1; const at = Math.floor(Math.min(1, fading.t) * 16);
  if (at !== fading.at) { fading.at = at; ground.putImageData(melt(fading.from, fading.to, at / 16), 0, 0); }
  if (fading.t >= 1) fading = null;
}

const pose = { face: 1, run: 0, go: 0, fall: 0 };
const tail = Array.from({ length: 9 }, () => ({ x: G.x, y: G.y })), prints = [], bits = [], halves = [];
let shake = 0, flash = 0, walked = 0, hatOff = null, wall = 0, swept = 0;
const dot = (v) => Math.round(v * V.q);
const pic = (p, x, y) => ctx.drawImage(p, Math.round(x - p.width / 2), Math.round(y - p.height / 2));
/* an arrow with its tip at this place, in dots */
const put = (list, x, y, ang) => ctx.drawImage(list, turn(ang) * BOX, 0, BOX, BOX, Math.round(x) - BOX / 2, Math.round(y) - BOX / 2, BOX, BOX);
/* one standing in the ground, its point out of sight */
const plant = (list, x, y, ang) => ctx.drawImage(list, turn(ang) * BOX, 0, BOX, BOX / 2 - 6, Math.round(x) - BOX / 2, Math.round(y) - BOX / 2 + 6, BOX, BOX / 2 - 6);
const box = (col, x, y, w, h = w) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
/* a scarf that drags behind */
function pull(dt) {
  tail[0].x = G.x - pose.face * 8; tail[0].y = G.y - 5;
  for (let i = 1; i < tail.length; i++) {
    const a = tail[i - 1], b = tail[i]; b.x -= pose.face * 30 * dt; b.y += (Math.sin(wall * 7 - i * 0.9) * 14 + 6) * dt;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, len = 3.2; if (d > len) { b.x = a.x + (dx / d) * len; b.y = a.y + (dy / d) * len; }
  }
}
function scarf(pts) { // in dots
  pts.forEach(([x, y], i) => box(INK, x - 2, y - 2, i > pts.length - 2 ? 4 : 5));
  pts.forEach(([x, y], i) => { box(RED, x - 1, y - 1, i > pts.length - 2 ? 2 : 3); if (i % 2) box('#a51f18', x - 1, y + 1, 2, 1); });
}
function burst(x, y, n, col, speed, life = 0.4, big = 1) { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 7, v = speed * (0.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life, full: life, col, size: Math.random() < 0.5 ? big : big + 1 }); } }

function draw(dt) {
  const c = SKIES[G.stage], p = ARROWS[G.stage], m = marks[G.stage];
  if (!m) return;
  wall += dt; melting(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, V.dw, V.dh);
  if (V.home) return drawHome(c, p);
  const X = dot(G.x), Y = dot(G.y);
  // footprints in the gravel
  for (const f of prints) { f.t -= dt; if (f.t > 0) { box(c.low, dot(f.x), dot(f.y), 2, 1); if (f.t > 2) box(c.shade, dot(f.x), dot(f.y) + 1, 2, 1); } }
  while (prints.length && prints[0].t <= 0) prints.shift();
  for (const k of G.marks) pic((k.fire ? m.fire : m.hit)[clamp(Math.floor((1 - k.t / k.full) * 6), 0, 5)], dot(k.x), dot(k.y));
  for (const f of G.fires) pic(m.burnt, dot(f.x), dot(f.y));
  // the line a fast one will take
  for (const a of G.arrows) if (a.kind === 'bolt' && a.wait > 0) {
    const f = 1 - a.wait / a.full, x = a.x * V.q, y = a.y * V.q, wide = f > 0.6 ? 2 : 1; ctx.fillStyle = c.line || '#1579c0';
    for (let i = Math.floor(wall * 60) % 6; i < V.dw + V.dh; i += 6) { const px = x + a.dx * i, py = y + a.dy * i; if (px < 0 || py < 0 || px > V.dw || py > V.dh) break; ctx.fillRect(Math.round(px), Math.round(py), wide + 1, wide + 1); }
  }
  ctx.globalAlpha = 0.45;
  for (const a of G.arrows) if (a.wait <= 0) put(p.shadow, a.x * V.q + 2, a.y * V.q + 6, a.ang);
  for (const k of G.kites) pic(m.shade, dot(k.x) + 5, dot(k.y) + 22);
  pic(m.shade, X, Y + 10);
  ctx.globalAlpha = 1;
  for (const s of G.stuck) if (s.t > 0.35 || Math.floor(s.t * 20) % 2) { ctx.globalAlpha = 0.6; plant(s.fire ? p.fire : p.arrow, dot(s.x), dot(s.y), Math.PI / 2 - 0.1); }
  ctx.globalAlpha = 1;

  // the samurai
  const cutting = G.swing > 0, spin = swept + (1 - G.swing / TUNE.swing) * 2 * Math.PI, left = cutting ? Math.cos(spin) < 0 : pose.face < 0;
  if (cutting) sweep(X, Y, spin);
  if (!(G.safe > 0 && !G.dead && !cutting) || calmly.matches || Math.floor(wall * 16) % 2) {
    scarf(tail.map((t) => [dot(t.x), dot(t.y)]));
    const step = pose.go > 0.25 ? 1 + (Math.floor(pose.run / 1.6) % 2) : 0, up = step === 2 ? -1 : 0;
    if (cutting) blade(X, Y, spin);
    ctx.drawImage(hero(G.hat, G.dead ? 'hurt' : 'up', G.dead ? 1 : step, left), X - (left ? 11 : 12), Y - 16 + up + Math.round(pose.fall * 3));
  }
  if (G.dead && death) { put(p[death.kind] || p.arrow, X + 2 * Math.cos(death.a), Y + 3 + 2 * Math.sin(death.a), death.a); for (const e of death.more) if (e.t <= 0) plant(p.arrow, dot(e.x), dot(e.y), e.a); }
  else pic(CREST, X, Y);
  if (hatOff) { const h = hatOff; h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 260 * dt; if (h.t > 0.9) hatOff = null; else pic(HATPIC[Math.floor(h.t * 9) % 2], dot(h.x), dot(h.y)); }
  for (const f of G.fires) if (f.t > 0.4 || Math.floor(f.t * 20) % 2) pic(FIRES[Math.floor(wall * 9 + f.x) % 3], dot(f.x), dot(f.y) - 3);
  // arrows: the ones waiting at the edge tremble on the string
  for (const a of G.arrows) {
    let x = a.x * V.q, y = a.y * V.q;
    if (a.wait > 0) { const back = 2 + 3 * (1 - a.wait / a.full) + (calmly.matches ? 0 : Math.floor(wall * 20 + a.x) % 2); x -= a.dx * back; y -= a.dy * back; }
    put(p[a.kind], x, y, a.ang);
  }
  for (const k of G.marks) if (k.t < 0.26) put(k.fire ? p.fire : p.arrow, dot(k.x + k.t * 60), dot(k.y - k.t * 900), Math.PI / 2 + 0.07);
  for (const k of G.kites) { const x = dot(k.x), y = dot(k.y); for (let i = 0; i < 7; i++) { const tx = x + Math.round(Math.sin(wall * 6 - i * 0.8) * i * 0.7); box(INK, tx - 2, y + 13 + i * 3, 4); box(i % 2 ? '#fffaf0' : RED, tx - 1, y + 14 + i * 3, 2); } pic(KITE, x, y + Math.round(Math.sin(k.t * 5))); }
  // arrows cut in two
  for (const h of halves) { h.t -= dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vx *= 1 - 3 * dt; h.vy *= 1 - 3 * dt; h.ang += h.turn * dt; if (h.t < 0.15 && Math.floor(h.t * 40) % 2) continue; const x = dot(h.x), y = dot(h.y), dx = Math.cos(h.ang), dy = Math.sin(h.ang); for (let i = -4; i < 5; i++) box(c.rim, x + dx * i - 1, y + dy * i - 1, 3); for (let i = -4; i < 5; i++) box(i < -1 && h.end ? h.col : c.shaft, x + dx * i, y + dy * i, i < -1 && h.end ? 2 : 1); }
  for (let i = halves.length; i--;) if (halves[i].t <= 0) halves.splice(i, 1);
  for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; if (b.t > 0) box(b.col, dot(b.x), dot(b.y), b.t < b.full * 0.4 ? 1 : b.size); }
  for (let i = bits.length; i--;) if (bits[i].t <= 0) bits.splice(i, 1);
  if (flash > 0) { flash -= dt * 3.5; ctx.globalAlpha = flash > 0.4 ? 0.45 : 0.2; box(RED, 0, 0, V.dw, V.dh); ctx.globalAlpha = 1; }
  if (shake > 0) { shake = Math.max(0, shake - dt * 3); const s = Math.round(shake * 2) * V.cell; $('yard').style.transform = s && !calmly.matches ? `translate(${Math.floor(wall * 40) % 2 ? s : -s}px,${Math.floor(wall * 31) % 2 ? s : -s}px)` : ''; }
}
/* The slash: a bright edge that runs once around, thinning out behind the sword */
function sweep(x, y, spin) {
  const R = TUNE.reach * V.q, done = spin - swept, last = Math.min(done, 4.4);
  for (let a = 0; a < last; a += 0.9 / R) {
    const f = 1 - a / 4.4, c = Math.cos(spin - a), s = Math.sin(spin - a), thick = 1 + 15 * f * f;
    for (let i = 0; i < thick; i += 1) { ctx.fillStyle = i < 2 || f > 0.93 ? '#ffffff' : i < thick * 0.45 ? '#bdeeff' : '#58b8f0'; const px = Math.round(x + c * (R - i)), py = Math.round(y + s * (R - i)); if (i < thick * 0.6 || (px + py) % 2) ctx.fillRect(px, py, 1, 1); }
  }
}
function blade(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 5; i < 25; i++) box(INK, x + c * i - 1, y + s * i - 1, 4);
  for (let i = 5; i < 25; i++) box(i < 9 ? '#c3281c' : i < 11 ? '#f2c14a' : '#ffffff', x + c * i, y + s * i, 2);
}
/* The title picture: the samurai up close, in the middle of what missed */
function drawHome(c, p) {
  const wide = V.dw > V.dh, x = Math.round(V.dw / 2), y = Math.round(V.dh * (wide ? 0.6 : 0.56)), r = seeded(9), spots = [];
  for (let i = 0; i < 500 && spots.length < 30; i++) { // spread out, clear of the samurai, the title and the button
    const q = [10 + r() * (V.dw - 20), V.dh * (wide ? 0.42 : 0.4) + r() * V.dh * (wide ? 0.52 : 0.55), r()], ax = Math.abs(q[0] - x);
    if ((q[0] < x - 27 || q[0] > x + 16 || q[1] < y - 18 && ax > 16) && q[1] < V.dh - 7 && ax < V.dw / 2 - 9 && (q[1] < V.dh * 0.82 || ax > 30) && spots.every((o) => Math.hypot(o[0] - q[0], (o[1] - q[1]) * 0.8) > 12)) spots.push(q);
  }
  spots.sort((a, b) => a[1] - b[1]);
  const stand = (list) => { for (const [ax, ay, n] of list) { for (let i = 0; i < 8; i++) box(c.shade, ax + i, ay + i * 0.35, 1); plant(p.arrow, ax, ay, Math.PI / 2 + (n - 0.5) * 0.6); } };
  stand(spots.filter((q) => q[1] <= y + 10));
  ctx.globalAlpha = 0.5; pic(marks[0].shade, x + 1, y + 10); ctx.globalAlpha = 1;
  const t = calmly.matches ? 0 : wall;
  scarf(Array.from({ length: 9 }, (_, i) => [x - 6 - i * 1.7, y - 2 + i * 0.25 + Math.sin(i * 0.8 - t * 5) * i * 0.3]));
  ctx.drawImage(hero(true, t % 3.4 < 0.14 && t ? 'hurt' : 'up', 0, false), x - 12, y - 16);
  pic(CREST, x, y);
  stand(spots.filter((q) => q[1] > y + 10));
}

/* ---------- a run ---------- */
let raf = 0, then = 0, death = null, slow = 1, lastText = '';
function showTime(t) {
  const text = clock(t).slice(0, -1); // tenths are enough to read while running
  if (text === lastText) return;
  if (text.length !== lastText.length) $('time').innerHTML = [...text].map((ch) => `<i${/\d/.test(ch) ? '' : ' class="dot"'}></i>`).join('');
  [...text].forEach((ch, i) => { if (ch !== lastText[i] || text.length !== lastText.length) $('time').children[i].textContent = ch; });
  lastText = text;
}
const showBest = () => { $('best').textContent = practice && mode !== 'home' ? 'Practice' : best ? 'Best ' + clock(best / 100) : ''; };
function banner(stage) { const b = $('banner'); b.children[0].textContent = KANJI[stage]; b.children[1].textContent = STAGES[stage]; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
let tipTimer = 0;
function tip(text, ms) { clearTimeout(tipTimer); $('tip').firstChild.textContent = text; $('tip').classList.add('on'); tipTimer = setTimeout(() => $('tip').classList.remove('on'), ms); }
const look = (m) => { mode = m; for (const c of ['home', 'live']) document.body.classList.toggle(c, c === (m === 'dying' ? 'live' : m)); };
function start() {
  G = newRun(V.w / V.h, practice);
  Object.assign(pose, { face: 1, run: 0, go: 0, fall: 0 });
  prints.length = bits.length = halves.length = 0; hatOff = death = null; shake = flash = walked = 0; slow = 1; beaten = false; aim = null; keys.clear();
  for (const q of tail) { q.x = G.x; q.y = G.y; }
  $('yard').style.transform = '';
  look('live'); size(); scene(G.stage); power(); showTime(G.t); showBest();
  Sound.wake(); Sound.go(); Sound.music(true, G.stage);
  if (practice) banner(G.stage);
  if (store.get('runs', 0) < 3) tip(touch ? 'Drag anywhere to move. Only the red crest can be hit.' : 'Move the mouse, or use the arrow keys or WASD. Only the red crest can be hit.', 4200);
  store.set('runs', store.get('runs', 0) + 1);
  go();
}
function go() { cancelAnimationFrame(raf); then = performance.now(); raf = requestAnimationFrame(frame); }
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now;
  if (mode === 'live' || mode === 'dying') {
    for (let left = dt * slow; left > 1e-5;) { const s = Math.min(left, 1 / 90); step(G, s, input()); left -= s; if (G.events.length) hear(); if (mode === 'paused') break; }
    if (mode === 'live') { showTime(G.t); power(); }
    if (mode === 'dying') { slow = Math.max(0.12, slow - dt * 1.2); dying(dt); }
    animate(dt);
  }
  draw(mode === 'dying' ? dt * Math.max(slow, 0.3) : dt);
  if (mode === 'live' || mode === 'dying') raf = requestAnimationFrame(frame);
}
function animate(dt) {
  const v = Math.hypot(G.vx, G.vy), go = G.dead ? 0 : Math.min(1, v / 130);
  pose.go += (go - pose.go) * Math.min(1, dt * 14);
  if (!G.dead) {
    if (Math.abs(G.vx) > 25) pose.face = G.vx > 0 ? 1 : -1;
    pose.run += Math.min(v, 300) * dt * 0.085; walked += v * dt;
    if (walked > 13) { walked = 0; const side = (pose.step = -(pose.step || 1)); prints.push({ x: G.x + side * 3, y: G.y + 15 + side, a: Math.atan2(G.vy, G.vx), t: 5 }); }
  } else pose.fall = Math.min(1, pose.fall + dt * 3);
  pull(dt);
}
function hear() {
  for (const e of G.events) {
    if (e.type === 'loose') Sound.loose(e.kind === 'bolt');
    else if (e.type === 'spit') Sound.kite();
    else if (e.type === 'close') { Sound.close(); burst(G.x - e.dy * 7, G.y + e.dx * 7, 4, '#ffffff', 90, 0.3); }
    else if (e.type === 'land') { Sound.land(e.fire); burst(e.x, e.y, 5, SKIES[G.stage].high, 60, 0.35); }
    else if (e.type === 'stage') { fade(e.stage); banner(e.stage); Sound.stage(); Sound.heat = e.stage; }
    else if (e.type === 'hat') { Sound.hat(); shake = 1; flash = 0.8; hatOff = { x: G.x, y: G.y - 18, vx: (e.dx || 0.3) * 120, vy: -130, t: 0, way: e.dx < 0 ? -1 : 1 }; burst(G.x, G.y - 16, 12, '#f0c767', 130, 0.5, 2); tip('Your hat saved you. The next hit ends it.', 2200); buzz(60); }
    else if (e.type === 'ready') { Sound.ready(); burst(G.x, G.y, 10, '#8fe0ff', 110, 0.45); if (store.get('slashes', 0) < 2) tip(touch ? 'Slash is ready! Tap the bar, or tap with a second finger.' : 'Slash is ready! Press Space or click.', 3500); }
    else if (e.type === 'slash') { swept = pose.face > 0 ? -0.6 : Math.PI + 0.6; Sound.slash(); shake = 0.7; buzz(40); $('tip').classList.remove('on'); store.set('slashes', store.get('slashes', 0) + 1); }
    else if (e.type === 'cut') chopped(e);
    else if (e.type === 'dead') fall(e);
  }
  G.events.length = 0;
  if (!beaten && !practice && best && mode === 'live' && G.t * 100 > best) { beaten = true; Sound.best(); $('best').textContent = 'New best!'; }
}
/* A cut arrow falls apart; a cut kite bursts into paper */
function chopped(e) {
  Sound.cut();
  if (e.what === 'kite') { burst(e.x, e.y, 22, RED, 150, 0.7, 2); burst(e.x, e.y, 16, '#fffaf0', 130, 0.7, 2); return; }
  const col = e.kind === 'bolt' ? '#3fc6ff' : e.kind === 'fire' ? FLAME : SKIES[G.stage].flight || RED, dx = Math.cos(e.ang), dy = Math.sin(e.ang), out = Math.atan2(e.y - G.y, e.x - G.x);
  for (const end of [0, 1]) if (halves.length < 90) { const a = out + (end ? 0.6 : -0.6) + (Math.random() - 0.5) * 0.6, v = 90 + Math.random() * 90; halves.push({ x: e.x - dx * (end ? 26 : 8), y: e.y - dy * (end ? 26 : 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, ang: e.ang, turn: (Math.random() - 0.5) * 26, t: 0.45 + Math.random() * 0.25, end, col }); }
}
/* The bar that fills up until you can slash. It's also the button. */
let filled = '';
function power() {
  const n = G.power >= 1 ? 20 : Math.floor(G.power * 20);
  const left = Math.ceil((1 - G.power) * chargeTime(G)), now = n + ' ' + left;
  if (now === filled) return;
  filled = now; $('fill').style.width = n * 5 + '%'; $('slash').classList.toggle('full', n === 20); $('word').textContent = n === 20 ? (touch ? 'Slash!' : 'Slash! Space or click') : `Slash in ${left}`;
}
const strike = () => mode === 'live' && slash(G);
const buzz = (ms) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch {} };
function fall(e) {
  look('dying'); shake = 1.3; flash = 1; Sound.music(false); Sound.dead(); buzz([80, 60, 160]);
  $('banner').classList.remove('on'); $('tip').classList.remove('on');
  showTime(G.t);
  // the rest of them land all around
  const more = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283 + Math.random() * 0.4, d = 26 + Math.random() * 40; return { x: G.x + Math.cos(a) * d, y: G.y + 12 + Math.sin(a) * d * 0.8, a: Math.PI / 2 + (Math.random() - 0.5) * 0.6, t: 0.5 + i * 0.06 }; });
  death = { a: e.ang ?? Math.PI / 2, kind: e.fire ? 'fire' : e.kind, more, t: 0 };
}
function dying(dt) {
  death.t += dt;
  for (const m of death.more) if (m.t > 0 && (m.t -= dt) <= 0) { Sound.land(); burst(m.x, m.y, 4, SKIES[G.stage].high, 50, 0.35); }
  if (death.t < 1.75) return;
  look('over'); shake = 0; $('yard').style.transform = '';
  const score = Math.floor(G.t * 100 + 1e-6), fresh = !practice && score > best;
  if (fresh) store.set('best', (best = score));
  showBest(); showResult(score, fresh);
}

/* ---------- moving ---------- */
let aim = null, finger = null, touch = matchMedia('(pointer: coarse)').matches;
const keys = new Set();
const WAYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
function input() {
  let mx = 0, my = 0;
  for (const k of keys) if (WAYS[k]) { mx += Math.sign(WAYS[k][0]); my += Math.sign(WAYS[k][1]); }
  mx = Math.sign(mx); my = Math.sign(my);
  if (mx || my) { aim = null; return { mx, my, slow: keys.has('ShiftLeft') || keys.has('ShiftRight') }; }
  return aim ? { tx: aim.x, ty: aim.y } : {};
}
const inside = (p) => { p.x = clamp(p.x, TUNE.wall, G.w - TUNE.wall); p.y = clamp(p.y, TUNE.wall, G.h - TUNE.wall); return p; };
const perUnit = () => V.w / G.w;
$('stage').addEventListener('pointerdown', (e) => {
  if (mode !== 'live') return;
  if (e.pointerType === 'mouse') { if (!e.button) strike(); return; }
  e.preventDefault(); touch = true;
  if (finger) return strike(); // a second finger anywhere
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; aim = { x: G.x, y: G.y };
  try { $('stage').setPointerCapture(e.pointerId); } catch {}
});
addEventListener('pointermove', (e) => {
  if (mode !== 'live') return;
  if (e.pointerType === 'mouse') { // runs to the cursor
    if (!e.movementX && !e.movementY) return;
    const r = $('yard').getBoundingClientRect(); aim = inside({ x: (e.clientX - r.left) / perUnit(), y: (e.clientY - r.top) / perUnit() });
  } else if (finger && e.pointerId === finger.id && aim) { // moves as the finger moves, wherever it is, so it never covers the samurai
    const gain = 1.25 / perUnit();
    aim.x += (e.clientX - finger.x) * gain; aim.y += (e.clientY - finger.y) * gain; finger.x = e.clientX; finger.y = e.clientY; inside(aim);
    const dx = aim.x - G.x, dy = aim.y - G.y, d = Math.hypot(dx, dy); if (d > 45) { aim.x = G.x + (dx / d) * 45; aim.y = G.y + (dy / d) * 45; }
  }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (finger && e.pointerId === finger.id) { finger = null; aim = null; } });
$('stage').addEventListener('touchmove', (e) => mode === 'live' && e.preventDefault(), { passive: false });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close, hold = 350) {
  $('over').innerHTML = `<div class="card">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').focus();
  onClose = close; mustWait = performance.now() + hold; // so a finger still dodging can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function pause() {
  if (mode !== 'live') return;
  mode = 'paused'; keys.clear(); finger = aim = null; Sound.music(false);
  draw(0); paused();
}
function paused() {
  open(`<h2>Paused</h2><p class="num">${clock(G.t)}</p><button id="ok" class="main">Keep going</button><button id="how">How to play</button><button id="again">Start over</button><button id="start">Start screen</button>${ALL_GAMES}`, resume);
  on('how', () => showHelp(paused));
  on('ok', resume); on('again', again); on('start', toStart);
}
/* A short count, so nobody comes back to an arrow in the face */
function resume() {
  let n = 3;
  const tick = () => {
    if (mode !== 'paused') return;
    if (!n) { shut(); mode = 'live'; Sound.music(true, G.stage); return go(); }
    open(`<p class="num" id="count">${n--}</p>`, null); $('over').style.background = 'none'; Sound.wake(); setTimeout(() => { $('over').style.background = ''; tick(); }, 600);
  };
  tick();
}
const placed = (stage) => ['at dawn', 'at midday', 'at sunset', 'at night', 'under the red moon'][stage];
const many = (n, what) => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;
function showResult(score, fresh, saved) {
  open(
    `<h2>You lasted</h2><p class="num">${clock(score / 100)}</p>${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>You fell ${placed(G.stage)}. ${many(Math.max(G.dodged, G.close), 'arrow')} missed you${G.close ? `, with ${many(G.close, 'close call')}` : ''}.${G.cut ? ` You cut down ${G.cut.toLocaleString('en')}.` : ''}${fresh || practice || !best ? '' : ` Your best is ${clock(best / 100)}.`}</p>
     ${practice ? '<p>Practice run, so this time isn’t kept.</p>' : saved ? '<p>Time saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save time</button></form><p id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`, again, 500);
  on('again', again); on('start', toStart); on('list', () => showBoard(() => showResult(score, fresh, saved)));
  if ($('save')) $('save').onsubmit = async (e) => {
    e.preventDefault();
    const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops');
    if (btn.disabled) return;
    const tell = (t) => { oops.hidden = false; oops.textContent = t; };
    if (!name) return tell('Type a name first.');
    btn.disabled = true;
    try { await board.post(name, score); if (btn.isConnected) showBoard(() => showResult(score, fresh, true), { name, score }); }
    catch (err) { btn.disabled = false; tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
  };
}
function again() { shut(); start(); }
/* The screen the game opens with */
function toStart() { shut(); Sound.music(false); look('home'); G = newRun(V.w / V.h); size(); $('yard').style.transform = ''; $('banner').classList.remove('on'); scene(0); showTime(0); showBest(); idle(); }
/* On the start screen only the scarf moves, so half the frames will do */
function idle() { cancelAnimationFrame(raf); let past = performance.now(); const f = (n) => { if (mode !== 'home') return; if (n - past > 30) { draw(Math.min(0.1, (n - past) / 1000)); past = n; } if (!calmly.matches) raf = requestAnimationFrame(f); }; draw(0); raf = requestAnimationFrame(f); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading times…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on('again', again); on('start', toStart); } else on('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    msg.textContent = rows.length ? (board.online ? 'Longest time first' : 'Longest time first, on this device') : 'No times yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && r.score >= mine.score).length >= 5 ? `${mine.name} already has 5 better runs here.` : `${clock(mine.score / 100)} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => { const li = document.createElement('li'); if (i === mark) li.className = 'me'; for (const t of [i + 1, r.name, clock(r.score / 100)]) li.append(Object.assign(document.createElement('span'), { textContent: t })); list.append(li); });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the times. Try again in a minute.'; }
}
function showHelp(close) {
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Stay alive as long as you can. The longer you last, the more arrows come and the faster they fly. The leaderboard goes by time.</p>
     <p><b>Controls</b>On a phone, drag anywhere to move. On a computer, move the mouse, or use the arrow keys or WASD. Hold Shift for small steps.</p>
     <p><b>What can hit you</b>Only the red crest on your chest, so you can slip through tight gaps. Your straw hat takes the first hit. The second one ends the run.</p>
     <p><b>Slash when you’re boxed in</b>A full bar lets you cut down everything around you. On a phone, tap the bar or tap with a second finger. On a computer, press Space or click. It takes ${TUNE.charge} seconds to fill, and ${TUNE.longer} longer after every slash, so save it.</p>
     <p><b>Read the warnings</b>Arrows show at the edge just before they fly. Red circles mark where arrows will land from above.</p></div><button id="ok" class="main">Got it</button>${ALL_GAMES}`, close);
  on('ok', close);
}

/* ---------- buttons and keys ---------- */
$('slash').addEventListener('pointerdown', (e) => { if (mode === 'live' && !e.button) { e.preventDefault(); if (e.pointerType !== 'mouse') touch = true; strike(); } });
$('go').onclick = () => mode === 'home' && start();
$('pause').onclick = pause;
$('scores').onclick = () => !isOpen() && showBoard(shut);
$('help').onclick = () => !isOpen() && showHelp(shut);
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (mode === 'live') {
    if (e.code === 'Escape' || e.code === 'KeyP') return pause();
    if (e.key === ' ' && !e.repeat && e.target.tagName !== 'BUTTON') strike();
    if (WAYS[e.code] || e.code.startsWith('Shift') || e.key === ' ') { if (e.target.tagName !== 'BUTTON' || e.key !== ' ') e.preventDefault(); keys.add(e.code); }
  } else if (mode === 'home' && hit && !e.repeat && !e.target.closest?.('nav,a')) { e.preventDefault(); start(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pause(); });
addEventListener('contextmenu', (e) => mode === 'live' && e.preventDefault());
/* Typing a name can leave a phone's page pushed up, with the top bar out of sight */
addEventListener('focusout', () => setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0); }, 150));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.sleep(); } else Sound.wake(); });
function setMute(m) { Sound.muted = m; store.set('mute', m); $('waves').style.opacity = m ? 0 : 1; $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('mute').onclick = () => { setMute(!Sound.muted); $('mute').blur(); };
/* #from-60 at the end of the link starts practice runs a minute in; their times aren't kept */
const readHash = () => { const m = /^#from-(\d{1,3})$/.exec(location.hash); practice = m ? +m[1] : 0; };
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(store.get('mute', false));
readHash();
new ResizeObserver(size).observe($('stage'));
size(); showTime(0); showBest(); idle();
if (touch) $('word').textContent = 'Slash';
