/* Molten: orders, hands, buttons and cards. The glass itself is in engine.js, the picture in view.js */
import { Glass, TUNE, SIZES, order, compare, clamp, smooth } from './engine.js?v=59c596e3';
import { View } from './view.js?v=f08a37ad';
import { GlassSound } from './sound.js?v=3f8788e4';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-molten-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-molten-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('molten'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
const num = (n) => n.toLocaleString('en'), points = (n) => `${num(n)} ${n === 1 ? 'point' : 'points'}`, pct = (m) => Math.round(m * 100);
const S = { mode: 'home', phase: '', t: 0, paused: false, practice: 0, n: 1, lives: 3, points: 0, order: null, part: 0, pieces: [], marks: [], photos: [], slide: 1 };
let best = store.get('best', null), muted = store.get('mute', false), ac = null, taught = store.get('taught', {}), g = null, cmp = null, last3 = 0;

/* ---------- sound ---------- */
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden && !S.paused) ac.resume(); sfx.start(); } catch {} };
const sfx = GlassSound(() => ac, () => muted);
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
const buzz = (ms) => { if (navigator.vibrate) try { navigator.vibrate(ms); } catch {} };

/* ---------- the picture ---------- */
const view = View($('room'), $('glass'), $('lines'), calm);
const BLOB = '<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M10.500 0h3v8h-3Z" fill="#a9b8b8"/><path d="M12 6c6 0 9 5 9 10s-4 9-9 9-9-4-9-9 3-10 9-10Z" fill="#ff8a1f"/><path d="M8 12q-2 3-1 6" stroke="#fff0b8" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>';
function hud() {
  $('lives').innerHTML = Array.from({ length: TUNE.lives }, (_, i) => BLOB.replace('<svg', `<svg class="${i < S.lives ? '' : 'out'}"`)).join('');
  $('lives').setAttribute('aria-label', `${Math.max(0, S.lives)} of ${TUNE.lives} blobs left`);
  $('order').textContent = 'Order ' + S.n; $('points').textContent = points(S.points);
}
function banner(title, text, kind = '') { const el = $('banner'); el.className = 'on ' + kind; el.querySelector('b').textContent = title; el.querySelector('span').textContent = text; }
const unbanner = () => $('banner').classList.remove('on');
const ask = (title, text) => { $('ask').querySelector('b').textContent = title; $('ask').querySelector('span').textContent = text; };
let tipNow = '';
const tip = (text) => { if (text === tipNow) return; tipNow = text; if (text) $('tip').textContent = text; $('tip').classList.toggle('on', !!text); };
const learnt = (k) => { if (!taught[k]) { taught[k] = 1; store.set('taught', taught); } };

/* ---------- a run ---------- */
const mode = (m) => { S.mode = m; for (const c of ['home', 'in']) document.body.classList.toggle(c, c === m); document.body.classList.remove('show'); };
function play() {
  document.activeElement?.blur(); wakeSound();
  Object.assign(S, { n: S.practice || 1, lives: TUNE.lives, points: 0, paused: false, photos: [], sum: 0, count: 0 });
  mode('in'); startOrder();
}
function startOrder() { S.order = order(S.n); S.part = 0; S.pieces = []; S.marks = []; startPart(); }
function startPart() {
  const o = S.order, p = o.parts[S.part]; hand = null; keyHand = null;
  g = new Glass(p, p.time || o.time); S.bar = p.bar || o.bar; S.seed = Math.random() * 6; S.hits = 0; S.worst = 0; S.turned = 0; S.still = 0;
  cmp = compare(g, o.mode === 'words'); Object.assign(S, { phase: 'blow', t: 0, slide: calm ? 1 : 0 });
  document.body.classList.remove('show'); unbanner(); tip(''); hud();
  ask(o.parts.length > 1 ? `${o.name}: ${S.part + 1} of ${o.parts.length}` : o.name, p.say && (S.part || o.scene === 'chandelier') ? p.say : o.say);
  $('mark').style.left = S.bar + '%'; $('done').classList.toggle('blind', o.mode === 'words'); sfx.gather(); shownAt = -1;
}
/* The glass has set, or the player is happy with it */
function finish() {
  if (S.phase !== 'blow' || !g.awake) return;
  hand = keyHand = null; g.touch = null; g.fixed = true; tip(''); sfx.blow(0, 0.3, 0);
  cmp = compare(g, S.order.mode === 'words'); S.mark = cmp.match; S.ok = pct(cmp.match) >= S.bar; S.from = g.heat;
  Object.assign(S, { phase: 'reveal', t: 0, cracked: false, told: false }); document.body.classList.add('show');
  if (S.ok) { S.marks.push(S.mark); S.pieces.push({ b: Float32Array.from(g.b), L: g.L, bend: g.bend, cut: g.part.cut || 0, seed: S.seed }); }
}
const PRAISE = [[0.97, 'Flawless'], [0.92, 'Gorgeous'], [0.85, 'Beautiful'], [0, 'Sold']];
function tell() {
  S.told = true; const o = S.order, whole = S.pieces.length === o.parts.length;
  if (!S.ok) { S.lives--; hud(); banner('Not quite', `${pct(S.mark)}% match, and it needed ${S.bar}%.`, 'bad'); sfx.bad(); return; }
  const m = whole && o.parts.length > 1 ? S.marks.reduce((a, b) => a + b, 0) / S.marks.length : S.mark, word = PRAISE.find(([v]) => m >= v)[1];
  if (!whole) { banner(word, `${pct(m)}% match. Now the next piece.`, 'good'); sfx.good(m); return; }
  const earned = Math.round(m * 1000), back = m >= TUNE.winBack && S.lives < TUNE.lives; S.points += earned; if (back) S.lives++; hud();
  banner(word, `${pct(m)}% match, +${num(earned)}${back ? '. You won a blob back' : ''}`, 'good'); sfx.good(m); S.sum += m; S.count++;
  if (!calm) view.spark(view.W / 2, view.oy, 26, 260, false, '#6dffd8');
}
function lose(how) {
  hand = keyHand = null; sfx.blow(0, 0.3, 0); tip(''); S.lives--; hud(); S.phase = 'broke'; S.t = 0; document.body.classList.add('show'); buzz(how === 'burst' ? [30, 40, 60] : 40);
  for (let i = 1; i < 8; i++) { const x = i / 8 * g.L; view.spark(view.sx(x), view.sy(g.droop * (x / g.L) ** 2), how === 'burst' ? 14 : 6, how === 'burst' ? 520 : 160, how === 'burst', how === 'burst' ? (i % 2 ? '#ffb13c' : '#ff6a1c') : ''); }
  sfx[how](); banner(how === 'burst' ? 'It burst' : 'It fell off', how === 'burst' ? 'Let go before the glass turns white.' : 'Keep the glass turning, or it sags.', 'bad');
}
function next() {
  if (S.lives <= 0) return over();
  if (S.phase === 'broke' || !S.ok) return startPart();
  if (S.pieces.length < S.order.parts.length) { S.part++; return startPart(); }
  S.n++; startOrder();
}

/* ---------- each frame ---------- */
let hand = null, keyHand = null, shownAt = -1, lastNote = 0; const keys = {};
/* Where a finger is, seen from the glass */
function reach(h, dt) {
  const u = view.u, x = (h.px - view.ox) / u, line = g.droop * clamp(x / g.L, 0, 1) ** 2, y = (h.py - view.oy) / u - line;
  const raw = clamp((h.py - h.was) / u / Math.max(dt, 0.004), -14, 14); h.was = h.py; h.vy = (h.vy || 0) + (raw - (h.vy || 0)) * (1 - Math.exp(-dt * 30));
  if (h.kind === 'squeeze') { const lift = h.touch ? 30 / u : 0; return { kind: 'squeeze', x, y: Math.max(0, Math.abs(y) * (Math.sign(y) === h.side ? 1 : 0) - lift), vy: 0, side: h.side, line }; }
  return { kind: h.kind, x, y, vy: h.vy, grab: h.grab };
}
function grip(px, py, isTouch) { // what a press does depends on where it starts
  const u = view.u, x = (px - view.ox) / u, xx = clamp(x, 0.02, g.L - 0.02), y = (py - view.oy) / u - g.droop * clamp(x / g.L, 0, 1) ** 2, r = g.get(xx), near = (isTouch ? 24 : 12) / u, h = { px, py, was: py, touch: isTouch };
  if (x > g.L + 0.02 && x < g.L + 0.95 && Math.abs(y) < 0.42) return { ...h, kind: 'pull', grab: x - g.L };
  if (x < g.L + 0.05 && Math.abs(y) < Math.max(r + near, 0.3)) return { ...h, kind: 'blow' };
  return { ...h, kind: 'squeeze', side: Math.sign(y) || 1 };
}
function keyTouch(dt) {
  if (!keyHand) return null; const k = keyHand; k.x = clamp(k.x + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 1.1, 0.1, g.L - 0.05);
  if (keys.ArrowUp) g.om = Math.min(14, g.om + dt * 22);
  if (keys.ArrowDown) { k.y = Math.max(0.1, (k.y ?? g.get(k.x)) - dt * 0.55); return { kind: 'squeeze', x: k.x, y: k.y, vy: 0, side: -1, line: 0 }; } k.y = null;
  if (keys[']'] || keys['[']) { k.pull = (k.pull ?? g.L) + (keys[']'] ? 1 : -1) * dt * 0.7; return { kind: 'pull', x: k.pull, grab: 0, y: 0, vy: 0 }; } k.pull = null;
  return keys[' '] ? { kind: 'blow', x: k.x, y: 0, vy: 0 } : null;
}
function work(dt) {
  const home = S.mode === 'home', tch = hand ? reach(hand, dt) : keyTouch(dt); g.touch = tch; if (home) g.heat = 0.86;
  for (let left = dt; left > 1e-5; left -= 1 / 90) g.step(Math.min(left, 1 / 90));
  sfx.blow(tch?.kind === 'blow' ? Math.max(0.15, g.p) : 0, g.get(clamp(tch?.x || 0.5, 0.1, g.L * 0.9)), clamp(g.strain, 0, 1));
  if (g.press > 0.25 && performance.now() - lastNote > 130) { lastNote = performance.now(); sfx.squeeze(); }
  if (home) { if (g.dead) { view.spark(view.sx(g.L / 2), view.oy, 60, 480, true, '#ff9a2c'); sfx[g.dead](); buzz(40); hand = null; g = lump(); } return; }
  if (g.dead) return lose(g.dead);
  const o = S.order, words = o.mode === 'words'; cmp = compare(g, words);
  const on = cmp.hit.reduce((a, h) => a + (h === 1), 0); // each newly matched stretch rings a little higher
  if (!words && on > S.hits + 6 && performance.now() - lastNote > 110) { S.hits = on; lastNote = performance.now(); sfx.note(Math.floor(on / 7)); } else if (on < S.hits - 9) S.hits = on;
  if (g.heat < 0.22 && Math.random() < dt * 5) sfx.tick();
  const now = pct(cmp.match); if (now !== shownAt) { shownAt = now; $('word').textContent = words ? 'Finish' : `Finish at ${now}%`; $('fill').style.transform = `scaleX(${words ? 0 : now / 100})`; $('done').classList.toggle('ok', !words && now >= S.bar); }
  $('heat').firstChild.style.width = g.heat * 100 + '%';
  coach(dt); if (g.heat <= 0) finish();
}
/* One hint at a time, and only until the player has done the thing once */
function coach(dt) {
  if (Math.abs(g.om) > 7) S.turned += dt; if (!hand && Math.abs(g.om) < 1.2) S.still += dt; else S.still = 0;
  let s = '';
  if (g.part.droop) s = g.bend < 0.2 && g.heat > 0.6 ? 'Shape it first, then leave it still to hang' : g.bend > g.part.droop - 0.08 ? 'Finish now!' : '';
  else if (g.strain > 0.25) s = 'Let go!';
  else if (!taught.blow) { s = touch ? 'Hold your finger on the glass to blow' : 'Hold the mouse button on the glass to blow'; if (g.grown > 0.16) learnt('blow'); }
  else if (!taught.spin) { s = 'Slide up and down on it to keep it turning'; if (S.turned > 0.8) learnt('spin'); }
  else if (!taught.spot && S.n <= 2) { s = 'It swells where you press. Fill the outline'; if (cmp.match > 0.66) learnt('spot'); }
  else if (g.bend > 0.16 && S.still > 0.6) s = 'It’s sagging. Turn it!';
  else if (!taught.squeeze && S.n >= 2 && (S.n === 4 || tooFat())) { s = 'Too fat? Press in from outside the glass'; if (g.press > 0.15) S.pressed = (S.pressed || 0) + dt; if (S.pressed > 0.4) learnt('squeeze'); }
  else if (!taught.pull && g.part.L - g.L > 0.2) s = 'Grab the arrow at the end and pull';
  else if (!taught.done && S.n === 1 && pct(cmp.match) >= 85) s = 'Looks good. Press Finish, or keep going';
  if (g.part.L0 && g.L > g.part.L0 + 0.15) learnt('pull');
  tip(s);
}
const tooFat = () => { for (let x = 0.2; x < g.L; x += 0.1) { const R = target(x); if (R && g.get(x) > R + 0.1) return true; } return false; };
const target = (x) => { const P = g.part; return x < P.L * 0.9 ? P.b[Math.round(x / P.L * 64)] : 0; };

const ease = (v) => smooth(0, 1, v), mix = (a, b, k) => a + (b - a) * k;
/* Things that don't belong to one piece of glass: the swan's beak, the chandelier's brass, the light on the bench */
function poolOfLight(c, x, y, w, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.scale(1, 0.16); const gr = c.createRadialGradient(0, 0, 0, 0, 0, w); gr.addColorStop(0, `rgb(${col.map((v) => v * 255 | 0).join(' ')} / ${a})`); gr.addColorStop(1, '#0000'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, w, 0, 7); c.fill(); c.restore(); }
function scene(o, pcs, k, c) {
  const u = view.u, X = view.W / 2, Y = view.oy + 12, look = { color: o.color, band: o.band, heat: 0, th: 0.7 };
  if (o.scene === 'swan') {
    const round = (p) => ({ ...p, b: p.b.map((v, i) => v * Math.sqrt(1 - (1 - Math.min(1, (i / 64 * p.L + 0.005) / 0.22)) ** 2)) }), s = u * 0.84, [a, b] = pcs.map(round), bx = X + a.L * s * 0.36, by = Y + s * 0.45;
    poolOfLight(c, X, by + s * 0.62, s * 1.5, [0.7, 0.95, 1], 0.5 * k);
    view.glass({ ...look, ...b, x: bx - s * 0.24, y: by + s * 0.06, scale: s, rot: -Math.PI / 2 - 0.14 });
    view.glass({ ...look, ...a, cut: -1, x: bx, y: by, scale: s, rot: Math.PI + 0.24 });
    const ro = -Math.PI / 2 - 0.14, hx = bx - s * 0.24 + (b.L * 0.96 * Math.cos(ro) - b.bend * 0.94 * Math.sin(ro)) * s, hy = by + s * 0.06 + (b.L * 0.96 * Math.sin(ro) + b.bend * 0.94 * Math.cos(ro)) * s;
    c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(hx + s * 0.1, hy - s * 0.07); c.quadraticCurveTo(hx + s * 0.34, hy + s * 0.02, hx + s * 0.4, hy + s * 0.14); c.quadraticCurveTo(hx + s * 0.2, hy + s * 0.16, hx + s * 0.07, hy + s * 0.1); c.fill();
    c.fillStyle = '#10201f'; c.beginPath(); c.arc(hx + s * 0.06, hy - s * 0.02, s * 0.034, 0, 7); c.fill();
  } else {
    const s = u * 0.78, top = Y - s * 0.55; c.strokeStyle = '#c98d3a'; c.lineCap = 'round'; c.lineWidth = s * 0.07;
    poolOfLight(c, X, Y + s * 1.35, s * 1.9, [1, 0.85, 0.55], 0.45 * k);
    c.beginPath(); c.moveTo(X, top - s * 1.1); c.lineTo(X, top + s * 0.1); for (const d of [-1, 1]) { c.moveTo(X, top - s * 0.15); c.bezierCurveTo(X + d * s * 0.4, top + s * 0.25, X + d * s * 0.95, top - s * 0.1, X + d * s * 1.02, top + s * 0.06); } c.stroke();
    c.fillStyle = '#f2c063'; c.beginPath(); c.arc(X, top - s * 0.15, s * 0.11, 0, 7); c.fill();
    pcs.forEach((p, i) => { const x = X + [-1, 0, 1][i] * s * 1.02, y = top + s * (i === 1 ? 0.16 : 0.12); view.glass({ ...look, ...p, cut: -1, x, y, scale: s, rot: Math.PI / 2, th: i }); c.fillStyle = '#f2c063'; c.fillRect(x - s * 0.17, y - s * 0.06, s * 0.34, s * 0.12); poolOfLight(c, x, y + s * 0.9, s * 0.3, [1, 0.9, 0.6], 0.5 * k); });
  }
}
function draw(dt) {
  const o = S.order, u = view.u, P = g?.part; view.clear(); const c = view.pen();
  if (S.slide < 1) S.slide = Math.min(1, S.slide + dt / 0.45); const out = (1 - ease(S.slide)) * (view.ox + u * 2.6);
  if (S.phase === 'blow' || S.mode === 'home') {
    const sh = g.strain > 0.05 && !calm ? g.strain * 2.5 : 0, jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    view.glass({ b: g.d, L: g.dL, bend: g.droop, x: view.ox - out + jx, y: view.oy + jy, scale: u, th: g.th, heat: g.heat, strain: g.strain * 1.1 + Math.max(0, g.p - 0.5) * 0.25, spot: g.spot, puff: g.p, color: o?.color || [0.25, 0.8, 0.78], band: o?.band || [1, 1, 1], seed: S.seed || 0 });
    view.pipe(out, g.th);
    if (S.mode === 'in') {
      if (o.mode === 'words') view.rulers(SIZES); else { const a = o.mode === 'fade' ? 1 - smooth(4, 6, S.t) : 1; view.outline(P, a < 1 ? null : cmp, a); }
      if (S.slide === 1 && P.L0 && P.L - g.L > 0.1) view.handle(g.L, view.oy + g.droop * u, 0.65 + 0.35 * Math.sin(S.t * 5));
    }
    const t = g.touch;
    if (t?.kind === 'blow') { const px = hand ? hand.px : view.sx(t.x), py = hand ? hand.py : view.oy; view.ring(px, py, g.p, g.strain); if (Math.random() < g.p * dt * 20) view.spark(view.sx(g.L), view.oy, 1, 90); }
    if (t?.kind === 'squeeze' && (hand || keys.ArrowDown)) { view.paddle(view.sx(t.x), view.oy + (t.line + t.side * t.y) * u, t.side < 0, clamp(g.press * 2, 0, 0.9)); if (g.press > 0.2 && Math.random() < dt * 25) view.spark(view.sx(t.x), view.oy + t.side * t.y * u, 1, 120); }
    else if (keyHand && !hand) { c.fillStyle = '#fff3d6'; const x = view.sx(keyHand.x), y = view.oy - g.get(keyHand.x) * u - 12; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8, y - 13); c.lineTo(x + 8, y - 13); c.fill(); }
  } else if (S.phase === 'reveal') {
    const t = S.t, whole = S.ok && S.pieces.length === o.parts.length, two = o.scene && whole, cool = 1 - ease((t - 0.25) / 1.1), turn = S.ok && !o.scene ? ease((t - 0.95) / 0.75) : 0, cut = P.cut || 0;
    if (!S.cracked && t > 0.95) { S.cracked = true; sfx.crack(); if (S.ok) view.spark(view.sx(cut), view.oy, 14, 200, true, '#dffcf4'); }
    if (!S.told && t > (two ? 1.9 : 1.35)) tell();
    const swap = two ? ease((t - 1.3) / 0.5) : 0;
    if (!two || t < 1.55) {
      const sc = mix(u, Math.min(u * 1.15, view.H * 0.4 / (g.L - cut)), turn), rot = turn * Math.PI / 2, mx = (cut + g.L) / 2 * turn, x = mix(view.ox, view.W / 2, turn) - (mx * Math.cos(rot)) * sc + (turn ? 0 : 0), y = view.oy + 24 * turn - mx * Math.sin(rot) * sc, off = swap * view.W;
      if (turn > 0) poolOfLight(c, view.W / 2, view.oy + 24 + (g.L - cut) / 2 * sc, sc * 0.95, o.color, 0.6 * turn);
      view.glass({ b: g.d, L: g.dL, bend: mix(g.droop, turn && !P.droop ? g.bend : g.droop, turn), x: x - off, y, scale: sc, rot, th: g.th, heat: S.from * cool, color: o.color, band: o.band, seed: S.seed, cut: S.cracked && S.ok && !o.scene ? cut : -1 });
      if (turn > 0.01) { // the open rim
        const r = g.get(cut + 0.001) * sc, k = ease(turn * 1.5 - 0.5), cy = y + cut * sc * Math.sin(rot), [a, b, d] = o.color.map((v) => 120 + v * 135 | 0); if (k > 0) { c.save(); c.globalAlpha = k; c.beginPath(); c.ellipse(view.W / 2, cy, r, r * 0.2, 0, 0, 7); c.fillStyle = `rgb(${o.color.map((v) => v * 90 | 0).join(' ')} / .55)`; c.fill(); c.lineWidth = Math.max(2.5, sc * 0.035); c.strokeStyle = `rgb(${a} ${b} ${d})`; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.beginPath(); c.ellipse(view.W / 2, cy, r, r * 0.2, 0, 3.5, 4.6); c.stroke();
          if (o.ring) { c.fillStyle = '#e8b04a'; c.fillRect(view.W / 2 - r * 1.25, cy - r * 0.7, r * 2.5, r * 1.1); c.strokeStyle = '#e8b04a'; c.lineWidth = 4; c.beginPath(); c.arc(view.W / 2, cy - r * 1.5, r * 0.8, 0, 7); c.stroke(); } c.restore(); }
      } else view.outline(P, cmp, o.scene && t > 1.2 ? 1 - swap : 1 - ease((t - 0.7) / 0.25) * (S.ok && !o.scene ? 1 : 0), false);
      view.pipe((S.cracked && S.ok ? ease((t - 0.95) / 0.6) : 0) * (view.ox + u) + off, g.th);
    } else scene(o, S.pieces, ease((t - 1.55) / 0.5), c);
    if (whole && !S.shot && t > 2.15) { S.shot = true; S.photos.push({ src: view.photo(), n: S.n }); if (S.photos.length > 60) S.photos.shift(); }
    if (!whole || t < 2) S.shot = false;
  } else if (S.phase === 'broke') { view.pipe(0, 0); }
  view.flyBits(dt);
}
const LENGTH = () => (S.phase === 'broke' ? 2 : !S.ok ? 3 : S.pieces.length < S.order.parts.length ? 2.5 : S.order.scene ? 4.4 : 3.6);
function frame(dt) {
  S.t += dt;
  if (S.mode === 'home' || S.phase === 'blow') { if (S.slide >= 1 || S.mode === 'home') work(dt); }
  else if (S.t > LENGTH()) next();
  if (S.mode !== 'over') draw(dt);
}
let last = 0, ticking = false, resting = false, restTimer = 0, fps = [];
function tick(now) {
  if (document.hidden || S.paused || S.mode === 'over' || resting) { ticking = false; return; }
  requestAnimationFrame(tick);
  const ms = now - last; if (S.mode === 'home' && !hand && ms < 30) return; // the title is calm enough for half the frames
  last = now; if (S.mode === 'in') view.pace(ms);
  if (location.hash === '#fps') { fps.push(ms); if (fps.length > 60) { $('points').textContent = Math.round(60000 / fps.reduce((a, b) => a + b, 0)) + ' fps, sharpness ' + view.ratio.toFixed(2); fps = []; } }
  frame(Math.min(ms / 1000, 0.1));
}
function go() { if (!ticking && view.ok) { ticking = true; last = performance.now(); requestAnimationFrame(tick); } }
/* Left alone on the title, the picture stops to save battery */
function stir() { clearTimeout(restTimer); restTimer = setTimeout(() => { if (S.mode === 'home') resting = true; }, 40000); resting = false; go(); }
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, stir, { passive: true });
function resize() { hand = null; view.size(); if (!ticking && g && view.ok) draw(0); }
new ResizeObserver(resize).observe($('stage')); view.onBack = () => { if (!ticking && g) draw(0); };

function pause(on, help) {
  if (S.mode !== 'in' || S.paused === on) return;
  S.paused = on;
  if (on) { hand = keyHand = null; sfx.blow(0, 0.3, 0); ac?.suspend(); if (help) return showHelp(() => pause(false), 'Keep going'); open(`<h2>Paused</h2><button id="ok" class="main">Keep going</button><button id="start">Start screen</button>${ALL_GAMES}`, () => pause(false)); on_('ok', () => pause(false)); on_('start', toStart); }
  else { shut(); ac?.resume(); go(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); ac?.suspend(); } else { if (!S.paused) ac?.resume(); go(); } });

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function open(html, close) {
  $('over').innerHTML = `<div class="card">${html}</div>`;
  $('over').hidden = false; $('over').scrollTop = 0; $('over').focus();
  onClose = close; mustWait = performance.now() + 450; // so a late tap can't press something here
}
const isOpen = () => !$('over').hidden;
function shut() { $('over').hidden = true; $('over').innerHTML = ''; onClose = null; }
const on_ = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());
function over() {
  const run = { level: S.n, points: S.points, match: S.count ? S.sum / S.count : 0, photos: S.photos.slice(-12) };
  const fresh = !S.practice && run.points > 0 && (!best || run.level > best.level || (run.level === best.level && run.points > best.points));
  if (fresh) store.set('best', (best = { level: run.level, points: run.points }));
  unbanner(); mode('over'); sfx.end(); showResult(run, fresh);
}
function showResult(run, fresh, saved) {
  open(
    `<h2>Out of glass</h2><p class="num">Order ${run.level}</p><p class="pts">${points(run.points)}</p>${run.match ? `<p>${pct(run.match)}% match on average.</p>` : ''}
     ${run.photos.length ? `<div class="shelf" aria-label="What you made">${run.photos.map((p) => `<img src="${p.src}" alt="Order ${p.n}" width="75" height="90">`).join('')}</div>` : ''}
     ${fresh ? '<p class="fresh">New best!</p>' : !S.practice && best ? `<p class="note">Your best is order ${best.level} with ${points(best.points)}.</p>` : ''}
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : !run.points ? '<p class="note">Finish an order to get on the leaderboard.</p>' : saved ? '<p>Score saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>`}
     <button id="again" class="main">Play again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
    again,
  );
  on_('again', again); on_('start', toStart); on_('list', () => showBoard(() => showResult(run, fresh, saved)));
  if ($('save'))
    $('save').onsubmit = async (e) => {
      e.preventDefault();
      const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops');
      if (btn.disabled) return;
      const say = (t) => { oops.hidden = false; oops.textContent = t; };
      if (!name) return say('Type a name first.');
      btn.disabled = true;
      try {
        await board.post(name, run.points, run.level);
        if (btn.isConnected) showBoard(() => showResult(run, fresh, true), { name, score: run.points, level: run.level });
      } catch (err) { btn.disabled = false; say(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.'); }
    };
}
function again() { shut(); play(); }
const lump = () => { const l = new Glass({ L: 2 }, 99); S.seed = Math.random() * 6; for (let i = 0; i < l.b.length; i++) l.b[i] += 0.16 * Math.exp(-(((i / 64 - 0.62) / 0.24) ** 2)); l.awake = true; l.om = 3; return l; };
/* The screen the game opens with: a blob to play with */
function welcome() {
  mode('home'); Object.assign(S, { phase: '', t: 0, paused: false, order: null, slide: 1 }); hand = keyHand = null; unbanner(); g = lump();
  $('line').textContent = best ? `Your best: order ${best.level}, ${points(best.points)}` : 'Blow it into shape before it cools.';
  if (ac?.state === 'suspended') ac.resume(); stir();
}
function toStart() { shut(); welcome(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Play again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { on_('again', again); on_('start', toStart); } else on_('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    list.hidden = !rows.length;
    msg.textContent = rows.length ? (board.online ? 'Furthest order first, then points' : 'Furthest order first, on this device') : 'No scores yet. Be the first!';
    // a name can be listed several times, so only the run just saved is marked: the newest one that matches
    const same = (r) => r.name.toLowerCase() === mine.name.toLowerCase(), mark = mine ? rows.findLastIndex((r) => r.score === mine.score && r.level === mine.level && same(r)) : -1;
    if (mine && mark < 0) msg.textContent = rows.filter((r) => same(r) && (r.level > mine.level || (r.level === mine.level && r.score >= mine.score))).length >= 5 ? `${mine.name} already has 5 better runs here.` : `Order ${mine.level} didn’t make the top 20 this time.`;
    rows.forEach((r, i) => {
      const li = document.createElement('li'); if (i === mark) li.className = 'me';
      for (const t of [i + 1, r.name, 'Order ' + r.level]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: points(r.score) })); list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch { if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.'; }
}
/* How to play: small pictures of what you see in the game, and what to do about it */
const pic = (inner) => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const PIPE = '<path d="M0 22h13v4H0Z" fill="#a9b8b8"/>', BUB = '<path d="M12 21c4 0 5-9 15-9s15 6 15 12-5 12-15 12-11-9-15-9Z" fill="#ff8a1f"/>';
const PICS = {
  goal: pic(PIPE + '<path d="M12 22c6 0 6-5 14-5s10 4 10 7-2 7-10 7-8-5-14-5Z" fill="#ff8a1f"/><path d="M12 20c4 0 5-11 16-11s17 8 17 15-6 15-17 15-12-11-16-11" fill="none" stroke="#fff3d6" stroke-width="2.500"/>'),
  blow: pic(PIPE + BUB + '<circle cx="27" cy="24" r="6" fill="#fff3d6"/><path d="M27 24m-11 0a11 11 0 0 1 11-11" fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round"/>'),
  spin: pic(PIPE + BUB + '<path d="M27 5v38M21 11l6-7 6 7M21 37l6 7 6-7" fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  tool: pic(PIPE + '<path d="M12 21c4 0 4-7 9-7s4 6 8 6 4-6 9-6 7 5 7 10-2 10-7 10-5-6-9-6-3 6-8 6-5-7-9-7Z" fill="#ff8a1f"/><path d="M24 7h10v6q-5 7-10 0ZM27.500 0h3v8h-3Z" fill="#b9793f"/>'),
  pull: pic(PIPE + '<path d="M12 21c4 0 5-5 12-5s8 4 8 8-2 8-8 8-8-5-12-5Z" fill="#ff8a1f"/><path d="M34 24h11M39 18l7 6-7 6" fill="none" stroke="#fff3d6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  heat: pic('<rect x="3" y="18" width="42" height="12" rx="6" fill="#a81e0c"/><rect x="3" y="18" width="26" height="12" rx="6" fill="#ffb52e"/>'),
  blob: pic('<g transform="translate(10 8) scale(1.200)">' + BLOB.replace(/<\/?svg[^>]*>/g, '') + '</g>'),
  words: pic('<path d="M5 8h38v24H22l-9 9v-9H5Z" fill="#fff3d6"/><path d="M12 16h24M12 23h16" stroke="#06201f" stroke-width="3" stroke-linecap="round"/>'),
};
function showHelp(close, done = 'Got it') {
  const rows = [
    ['goal', 'The goal', 'Fill the outline before the glass cools. Parts that fit turn mint green. The line on the Finish button shows how close you need to be.'],
    ['blow', 'Hold on the glass to blow', `It swells where your ${touch ? 'finger' : 'mouse'} is, and you can slide along it while you blow.<br><b>Use short breaths.</b> The glass turns white when you blow too hard. Let go, or it bursts.`],
    ['spin', 'Slide up and down to turn it', 'Left still, the glass sags and then falls off the pipe. One quick flick keeps it turning for a few seconds.'],
    ['tool', 'Press in from outside to squeeze', 'Start beside the glass and push toward it. This makes a waist, and it also fixes a spot you blew too big.'],
    ['pull', 'Pull the end to stretch', 'When an arrow shows at the end of the glass, drag it out. Longer glass gets a little thinner.'],
    ['heat', 'Work while it’s hot', 'The bar shows the heat that’s left. Cold glass moves slowly, so blow the big shapes first and fix small things after. Press Finish whenever you’re happy.'],
    ['words', 'Some orders have tricks', 'A drawing can fade away, or there’s no drawing at all and you go by the customer’s words. One part of the swan has to hang, so stop turning it.'],
    ['blob', 'Three blobs of glass', `A burst or a bad match uses one up. A match of ${TUNE.winBack * 100}% or more wins one back. The leaderboard goes by order reached, then by points for how well you matched.`],
  ];
  open(`<h2>How to play</h2><div class="how">${rows.map(([p, t, d]) => `<section>${PICS[p]}<div><h3>${t}</h3><p>${d}</p></div></section>`).join('')}</div>${touch ? '' : '<p class="note">On a keyboard: arrows left and right to aim, Space to blow, up to turn, down to squeeze, [ and ] to change the length, Enter to finish.</p>'}
     <button id="ok" class="main">${done}</button>${ALL_GAMES}`, close);
  on_('ok', close);
}

/* ---------- input ---------- */
const busy = () => S.paused || isOpen() || (S.mode === 'in' ? S.phase !== 'blow' || S.slide < 0.6 : S.mode !== 'home');
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || e.button > 0) return;
  if (S.mode === 'in' && S.phase !== 'blow' && !S.paused && S.t > 2.1) return next(); // a tap hurries along the last look
  if (busy() || hand) return; keyHand = null; hand = { ...grip(e.clientX, e.clientY, e.pointerType !== 'mouse'), id: e.pointerId }; try { $('stage').setPointerCapture(e.pointerId); } catch {}
});
addEventListener('pointermove', (e) => { if (hand && e.pointerId === hand.id) { hand.px = e.clientX; hand.py = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (hand && e.pointerId === hand.id) { if (hand.kind !== 'squeeze' && g && Math.abs(hand.vy || 0) > 0.3) g.touch = reach(hand, 0.016); hand = null; } });
addEventListener('blur', () => { hand = null; for (const k in keys) keys[k] = 0; });
addEventListener('contextmenu', (e) => { if (S.mode !== 'over') e.preventDefault(); });
$('done').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); wakeSound(); if (S.mode === 'in' && !S.paused) { learnt('done'); finish(); } });
$('go').onclick = play;
$('pause').onclick = () => pause(true);
const look = (show) => { if (S.mode === 'home' && !isOpen()) show(() => shut()); };
$('scores').onclick = () => look(showBoard); $('help').onclick = () => (S.mode === 'in' ? pause(true, true) : look(showHelp));
const PLAY = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', '[', ']'];
addEventListener('keyup', (e) => { keys[e.key] = 0; });
addEventListener('keydown', (e) => {
  const hit = e.key === ' ' || e.key === 'Enter';
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (hit && e.repeat) e.preventDefault();
    else if (hit && !['INPUT', 'BUTTON', 'A'].includes(e.target.tagName)) { e.preventDefault(); $('over').querySelector('.main')?.click(); }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (hit && e.target.closest?.('button,a')) { if (e.repeat) e.preventDefault(); return; }
  if (S.mode === 'in') {
    if (PLAY.includes(e.key)) { e.preventDefault(); keys[e.key] = 1; if (!busy()) keyHand ||= { x: g.L * 0.55 }; } else if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); if (S.phase === 'blow') { learnt('done'); finish(); } else if (S.t > 2.1) next(); } else if (e.key === 'Escape' || e.key === 'p') pause(true);
  } else if (S.mode === 'home' && hit && !e.repeat && !$('go').disabled) { e.preventDefault(); play(); }
});
function setMute(m) {
  muted = m; store.set('mute', m); sfx.mute();
  $('waves').setAttribute('d', m ? 'M14 6l6 8M20 6l-6 8' : 'M14 6q3 4 0 8M17 3q6 7 0 14'); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => { setMute(!muted); $('mute').blur(); };
function readHash() { const m = /^#order-(\d{1,2})$/.exec(location.hash); S.practice = m ? Math.max(1, +m[1]) : 0; }
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
setMute(muted); readHash(); view.size(); welcome();
if (view.ok) { const ready = () => { $('go').disabled = false; $('go').textContent = 'Take an order'; go(); }; Promise.race([Promise.all([document.fonts.load('400 84px Title'), document.fonts.load('700 20px Body')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(ready); }
else { $('line').textContent = 'This browser can’t draw the glass. Try a newer one.'; $('go').hidden = true; }
if (location.hash.startsWith('#test')) Object.assign(window, { S, view, play, keysOf: keys, getGlass: () => g, startOrder, getCmp: () => cmp });
