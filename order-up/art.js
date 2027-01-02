/* Every picture is painted here. Food is drawn around 0,0, about 100 wide, and kept as a small picture so it's only painted once */
const DPR = Math.min(2, window.devicePixelRatio || 1);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blend = (stops, t) => { // stops: [[0, '#...'], [1, '#...']]
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, c] = stops[i - 1], [b, d] = stops[i], k = (t - a) / (b - a), p = rgb(c), q = rgb(d); return `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * k)).join()})`; }
  return stops.at(-1)[1];
};
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
const kept = new Map();
function sprite(key, w, h, paint, k = 2) { // kept pictures, with 0,0 in the middle
  let s = kept.get(key);
  if (!s) { const c = canvasOf(w * k, h * k), x = c.getContext('2d'); x.scale(k, k); x.translate(w / 2, h / 2); paint(x); s = { c, w, h }; if (kept.size > 400) kept.clear(); kept.set(key, s); }
  return s;
}
const put = (x, s, px, py, k = 1, turn = 0) => { x.save(); x.translate(px, py); if (turn) x.rotate(turn); x.drawImage(s.c, -s.w / 2 * k, -s.h / 2 * k, s.w * k, s.h * k); x.restore(); };
const TAU = Math.PI * 2;
const circle = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); };
const box = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const line = (x, color, w, ...p) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
const radial = (x, a, b, r, ...c) => { const g = x.createRadialGradient(a - r * .25, b - r * .35, r * .08, a, b, r); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };
const down = (x, y0, y1, ...c) => { const g = x.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };
// a closed, soft shape through points
const soft = (x, pts) => { x.beginPath(); const n = pts.length, m = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]; x.moveTo(...m(0)); for (let i = 1; i <= n; i++) x.quadraticCurveTo(...pts[i % n], ...m(i)); x.closePath(); };
const specks = (x, n, seed, w, h, paint) => { const r = dice(seed); for (let i = 0; i < n; i++) paint((r() - .5) * w, (r() - .5) * h, r, i); };
const lift = (x, blur = 8, y = 5, a = .45) => { x.shadowColor = `rgba(0,0,0,${a})`; x.shadowBlur = blur * DPR; x.shadowOffsetY = y * DPR; };
const flat = (x) => { x.shadowColor = 'transparent'; };

/* ---------- meat: d is how far it's cooked, 0 raw, 1 rare, 2 medium, 3 well done, 4 burnt ---------- */
const MEAT = [[0, '#c2414a'], [1, '#a4553f'], [2, '#87512f'], [3, '#5d3620'], [4, '#1f1712']], EDGE = [[0, '#f0d6c0'], [1, '#e9c495'], [2, '#d7a266'], [3, '#9c6a38'], [4, '#2a1f17']], FISH = [[0, '#f4835a'], [1, '#f39a72'], [2, '#eaa06c'], [3, '#bf743e'], [4, '#2c1d15']];
const DARK = [[0, 'rgba(60,10,10,.25)'], [4, 'rgba(0,0,0,.6)']];
const sear = (x, d) => { if (d < .6) return; x.save(); x.rotate(-.5); x.lineCap = 'round'; for (let i = -3; i < 4; i++) { line(x, `rgba(30,14,8,${Math.min(.72, .2 + d * .17)})`, 6, i * 17, -60, i * 17, 60); line(x, 'rgba(255,190,120,.13)', 1.5, i * 17 + 4.5, -60, i * 17 + 4.5, 60); } x.restore(); };
const FOOD = {
  steak(x, d) {
    const shape = [[-48, -6], [-38, -32], [-8, -36], [22, -33], [46, -20], [50, 4], [34, 20], [14, 22], [2, 34], [-22, 36], [-44, 22]];
    lift(x); soft(x, shape); x.fillStyle = blend(EDGE, d); x.fill(); flat(x); x.save(); soft(x, shape); x.clip();
    soft(x, shape.map(([a, b]) => [a * .88 + 1, b * .85])); x.fillStyle = blend(MEAT, d); x.fill();
    x.fillStyle = radial(x, 0, 0, 62, 'rgba(255,220,190,.28)', 'rgba(255,200,170,0)', 'rgba(20,0,0,.42)'); x.fillRect(-60, -60, 120, 120);
    x.lineCap = 'round'; specks(x, 15, 7, 78, 54, (a, b, r) => { const t = r() * 3; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * 8, b + Math.sin(t) * 6, a + Math.cos(t + .7) * 15, b + Math.sin(t + .7) * 9); x.strokeStyle = `rgba(255,226,205,${Math.max(.08, .55 - d * .16)})`; x.lineWidth = 1 + r() * 1.8; x.stroke(); });
    x.fillStyle = blend(EDGE, d); soft(x, [[6, -4], [14, -12], [26, -8], [20, 2], [10, 5]]); x.fill();
    sear(x, d); specks(x, 60, 3, 100, 74, (a, b, r) => { x.fillStyle = r() > .5 ? 'rgba(0,0,0,.16)' : 'rgba(255,230,200,.1)'; circle(x, a, b, .6 + r()); x.fill(); });
    x.restore(); x.save(); x.globalAlpha = .5 - d * .06; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(-16, 4, 36, 3.6, 4.5); x.stroke(); x.restore();
  },
  burger(x, d) {
    const r0 = dice(5), shape = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = 41 + r0() * 6; return [Math.cos(a) * r, Math.sin(a) * r * .92]; });
    lift(x); soft(x, shape); x.fillStyle = blend([[0, '#b34a4e'], ...MEAT.slice(1)], d); x.fill(); flat(x); x.save(); soft(x, shape); x.clip();
    specks(x, 130, 9, 92, 88, (a, b, r) => { x.fillStyle = r() > .45 ? blend(DARK, d) : `rgba(255,205,180,${.3 - d * .05})`; x.beginPath(); x.ellipse(a, b, 1.5 + r() * 4, 1 + r() * 2.4, r() * 3, 0, TAU); x.fill(); });
    sear(x, d); x.fillStyle = radial(x, 0, 0, 50, 'rgba(255,230,200,.24)', 'rgba(0,0,0,0)', 'rgba(10,0,0,.5)'); x.fillRect(-60, -60, 120, 120); x.restore();
  },
  salmon(x, d) {
    const shape = [[-52, -4], [-44, -24], [-14, -28], [22, -27], [48, -16], [54, 2], [44, 18], [10, 26], [-26, 25], [-48, 14]];
    lift(x); soft(x, shape); x.fillStyle = blend(FISH, d); x.fill(); flat(x); x.save(); soft(x, shape); x.clip();
    for (let i = -5; i < 7; i++) { x.beginPath(); x.moveTo(i * 12 - 8, -32); x.quadraticCurveTo(i * 12 + 9, 0, i * 12 - 8, 32); x.strokeStyle = `rgba(255,236,216,${Math.max(.1, .72 - d * .15)})`; x.lineWidth = 2.6; x.stroke(); }
    sear(x, d * .8); x.fillStyle = down(x, -30, 30, 'rgba(255,255,255,.26)', 'rgba(255,255,255,0)', 'rgba(70,15,0,.45)'); x.fillRect(-60, -40, 120, 80); x.restore();
  },
  /* ---------- fried: d 0 pale, 1 golden, 2 extra crispy, 3 burnt ---------- */
  fries(x, d) {
    const c = [[0, '#f0dfa4'], [1, '#f0b73f'], [2, '#bf7420'], [3, '#2b1c12']], r = dice(11);
    for (let i = 0; i < 26; i++) { x.save(); x.translate((r() - .5) * 62, (r() - .5) * 46); x.rotate(r() * 3.1); lift(x, 2, 1.5, .4); const l = 36 + r() * 26; x.fillStyle = blend(c, d - .15 + r() * .3); box(x, -l / 2, -4, l, 8, 2); x.fill(); flat(x); x.fillStyle = 'rgba(255,250,210,.38)'; x.fillRect(-l / 2 + 1, -3.4, l - 2, 2.2); x.fillStyle = 'rgba(90,40,0,.22)'; x.fillRect(-l / 2 + 1, 2, l - 2, 2); x.restore(); }
  },
  rings(x, d) {
    const c = [[0, '#f1e0b6'], [1, '#e3a23b'], [2, '#a95f1d'], [3, '#271a11']], dark = [[0, '#d4bd8a'], [1, '#b06f1c'], [2, '#6d3810'], [3, '#120c08']];
    [[-25, -13, 21], [23, -16, 20], [0, 15, 24], [-34, 20, 15], [36, 16, 17]].forEach(([a, b, r], i) => {
      x.save(); x.translate(a, b); lift(x, 3, 2, .45); x.strokeStyle = blend(dark, d); x.lineWidth = 12; circle(x, 0, 0, r - 5); x.stroke(); flat(x); x.strokeStyle = blend(c, d); x.lineWidth = 8.5; circle(x, -.6, -1, r - 5); x.stroke();
      specks(x, 30, i + 20, 1, 1, (_, __, q) => { const t = q() * TAU, k = r - 5 + (q() - .5) * 8; x.fillStyle = q() > .5 ? 'rgba(255,244,205,.5)' : 'rgba(90,40,0,.35)'; circle(x, Math.cos(t) * k, Math.sin(t) * k, 1 + q()); x.fill(); }); x.restore();
    });
  },
  shrimp(x, d) {
    const c = [[0, '#c9c2b8'], [1, '#f08a55'], [2, '#c4602a'], [3, '#2a1a12']];
    [[-24, -10, .2], [24, -12, 2.3], [-4, 18, -1], [34, 22, 1.1]].forEach(([a, b, t]) => {
      x.save(); x.translate(a, b); x.rotate(t); lift(x, 3, 2, .4); x.lineCap = 'round'; x.lineJoin = 'round';
      for (let i = 0; i < 9; i++) { const k = i / 8, an = -2.6 + k * 3.9, r = 15; x.fillStyle = blend(c, d + (i % 2 ? .12 : -.12)); circle(x, Math.cos(an) * r, Math.sin(an) * r, 9.5 - k * 5); x.fill(); flat(x); x.strokeStyle = 'rgba(120,40,10,.3)'; x.lineWidth = 1; x.stroke(); }
      x.fillStyle = blend([[0, '#8f8a86'], [1, '#e2502f'], [3, '#1a100b']], d); for (const s of [-.35, .35]) { x.save(); x.translate(Math.cos(1.3) * 15, Math.sin(1.3) * 15); x.rotate(2.4 + s); x.beginPath(); x.ellipse(7, 0, 8, 3.2, 0, 0, TAU); x.fill(); x.restore(); }
      x.restore();
    });
  },
  /* ---------- whole vegetables, which the board cuts up ---------- */
  tomato(x) {
    lift(x); circle(x, 0, 2, 40); x.fillStyle = radial(x, 0, 2, 42, '#ff8a68', '#e23a28', '#8f1410'); x.fill(); flat(x);
    for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * TAU / 5); x.strokeStyle = 'rgba(110,10,5,.28)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -8); x.quadraticCurveTo(7, -22, 3, -36); x.stroke(); x.restore(); }
    x.fillStyle = '#4c8a2e'; for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * TAU / 6 + .3); x.beginPath(); x.moveTo(-3, 0); x.quadraticCurveTo(-3, -14, 1, -21); x.quadraticCurveTo(5, -12, 3, 0); x.fill(); x.restore(); }
    x.fillStyle = '#2f5f1e'; circle(x, 0, 0, 4); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-17, -15, 9, 5, -.7, 0, TAU); x.fill();
  },
  cucumber(x) {
    lift(x); box(x, -56, -19, 112, 38, 19); x.fillStyle = down(x, -19, 19, '#7fb45a', '#3d7d35', '#1c4a22'); x.fill(); flat(x); x.save(); x.clip();
    for (let i = 0; i < 5; i++) line(x, 'rgba(190,225,140,.32)', 1.6, -52, -12 + i * 6, 52, -12 + i * 6); specks(x, 34, 4, 104, 30, (a, b, r) => { x.fillStyle = 'rgba(205,235,160,.6)'; circle(x, a, b, .8 + r()); x.fill(); });
    x.fillStyle = 'rgba(255,255,255,.28)'; box(x, -46, -14, 86, 5, 3); x.fill(); x.restore();
  },
  onion(x) {
    lift(x); soft(x, [[-44, 0], [-34, -28], [-8, -36], [0, -50], [8, -36], [34, -28], [44, 0], [34, 30], [0, 42], [-34, 30]]); x.fillStyle = radial(x, 0, 2, 48, '#f5c987', '#c67c38', '#6d3714'); x.fill(); flat(x); x.save(); x.clip();
    for (let i = -4; i < 5; i++) { x.beginPath(); x.moveTo(0, -46); x.quadraticCurveTo(i * 20, 0, 0, 44); x.strokeStyle = 'rgba(95,42,12,.4)'; x.lineWidth = 1.6; x.stroke(); } x.fillStyle = 'rgba(255,245,220,.5)'; x.beginPath(); x.ellipse(-16, -12, 7, 14, .5, 0, TAU); x.fill(); x.restore();
  },
};
const CUT = { tomato: ['#e8503a', '#f8b08c'], cucumber: ['#d9ecb4', '#3d7d35'], onion: ['#fbf6ec', '#d8b6d4'] };
/* vegetables after c cuts: 5 make slices, 10 make dice */
function veg(x, kind, c) {
  if (!c) return FOOD[kind](x);
  const [flesh, rind] = CUT[kind], r = dice(3);
  if (c < 10) { // the part not cut yet, then slices leaning on each other
    const long = kind === 'cucumber' ? 19 : 36, n = Math.min(5, c);
    if (n < 5) { x.save(); x.beginPath(); x.rect(-70 + 0, -60, 70 + 52 - n * 21, 120); x.clip(); FOOD[kind](x); x.restore(); }
    for (let i = 0; i < n + (n === 5 ? 1 : 0); i++) slice(x, kind, 52 - i * 20, 0, long * (kind === 'cucumber' ? 1 : .78 + .22 * Math.sin((i + .5) / 6 * Math.PI)));
    for (let i = 0; i < c - 5; i++) line(x, 'rgba(60,30,15,.75)', 2.4, -60, -24 + i * 12, 64, -24 + i * 12);
    return;
  }
  for (let i = 0; i < 44; i++) { x.save(); x.translate((r() - .5) * 104, (r() - .5) * 62); x.rotate(r() * 3); lift(x, 2, 2, .35); x.fillStyle = r() > .3 ? flesh : rind; box(x, -6, -6, 12, 12, 2.5); x.fill(); flat(x); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-5, -5, 10, 3); x.fillStyle = 'rgba(80,20,0,.16)'; x.fillRect(-5, 3, 10, 3); x.restore(); }
}
function slice(x, kind, a, b, r) {
  x.save(); x.translate(a, b); x.scale(.78, 1); lift(x, 3, 2, .4);
  if (kind === 'tomato') { circle(x, 0, 0, r); x.fillStyle = '#c8281b'; x.fill(); flat(x); circle(x, 0, 0, r - 3.5); x.fillStyle = '#ef6149'; x.fill(); for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * TAU / 5); x.fillStyle = '#c93a22'; x.beginPath(); x.ellipse(0, -r * .54, r * .2, r * .27, 0, 0, TAU); x.fill(); x.fillStyle = '#ffdf9a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * r * .08, -r * .54, 1.5, 2.8, 0, 0, TAU); x.fill(); } x.restore(); } }
  else if (kind === 'cucumber') { circle(x, 0, 0, r + 2); x.fillStyle = '#2f6b2c'; x.fill(); flat(x); circle(x, 0, 0, r); x.fillStyle = radial(x, 0, 0, r, '#f3fad9', '#dcefb2', '#a9cf76'); x.fill(); for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * TAU / 9); x.fillStyle = 'rgba(245,250,215,.95)'; x.beginPath(); x.ellipse(0, -r * .5, 1.6, 4, 0, 0, TAU); x.fill(); x.restore(); } }
  else { circle(x, 0, 0, r); x.fillStyle = '#c88bbd'; x.fill(); flat(x); for (let k = 1; k > .15; k -= .2) { circle(x, 0, 0, r * k - 2); x.fillStyle = k * 10 % 4 < 2 ? '#fdf8f2' : '#efe2ea'; x.fill(); x.strokeStyle = '#cfa3c8'; x.lineWidth = 1.2; x.stroke(); } }
  x.restore();
}
/* ---------- pots and bowls ---------- */
const BROTH = [['#f0764a', '#c93f1f', '#8b2410'], ['#f4c04b', '#cf8a1c', '#8a4f0d'], ['#f0d9a0', '#c99a52', '#7c5224']];
function chili(x, a, b, t, k = 1) {
  x.save(); x.translate(a, b); x.rotate(t); x.scale(k, k); lift(x, 2, 1.5, .4); x.beginPath(); x.moveTo(-11, -4); x.quadraticCurveTo(4, -7, 15, 5); x.quadraticCurveTo(1, 5, -11, 4); x.closePath(); x.fillStyle = '#d81e1a'; x.fill(); flat(x); x.strokeStyle = 'rgba(255,190,170,.85)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(-8, -2); x.quadraticCurveTo(2, -4, 8, 0); x.stroke(); x.strokeStyle = '#3f8a2c'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(-11, 0); x.lineTo(-16, -3); x.stroke(); x.restore();
}
function broth(x, kind, r, turn = 0) { // what's in the pot, seen from above
  const [a, b, c] = BROTH[kind]; circle(x, 0, 0, r); x.fillStyle = radial(x, 0, 0, r, a, b, c); x.fill(); x.save(); x.clip(); x.rotate(turn);
  x.lineCap = 'round';
  if (kind === 2) for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * .7); for (const [w, s] of [[5.5, 'rgba(120,70,20,.4)'], [3.6, '#fbe7ae']]) { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.arc(r * .22, 0, r * (.3 + i % 4 * .13), 0, 3.6); x.stroke(); } x.restore(); }
  else for (let i = 0; i < 3; i++) { x.rotate(TAU / 3); x.strokeStyle = kind ? 'rgba(255,232,160,.5)' : 'rgba(255,215,180,.55)'; x.lineWidth = r * .07; x.beginPath(); x.moveTo(r * .1, 0); x.bezierCurveTo(r * .4, r * .1, r * .6, r * .5, r * .3, r * .74); x.stroke(); }
  const q = dice(kind + 40);
  for (let i = 0; i < 13; i++) { const t = q() * TAU, d = Math.sqrt(q()) * r * .8; x.save(); x.translate(Math.cos(t) * d, Math.sin(t) * d); x.rotate(q() * 3); const s = r / 60; if (kind === 1) { x.fillStyle = i % 2 ? '#e9862a' : '#f7e3a4'; box(x, -6 * s, -5 * s, 12 * s, 10 * s, 3 * s); } else if (kind === 2 && i < 4) { x.fillStyle = '#fff6df'; circle(x, 0, 0, 10 * s); x.fill(); x.fillStyle = '#f5a623'; circle(x, 0, 0, 5 * s); } else { x.fillStyle = '#3f8f35'; x.beginPath(); x.ellipse(0, 0, 5 * s, 2.4 * s, 0, 0, TAU); } x.fill(); x.restore(); }
  x.restore(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = r * .07; circle(x, 0, 0, r * .97); x.stroke();
}
/* ---------- pizza: brown 0 raw, 1 done, 2 burnt ---------- */
const TOP_ART = [
  (x) => { x.fillStyle = '#8b6a4c'; x.beginPath(); x.arc(0, 0, 9, Math.PI, 0); x.quadraticCurveTo(9, 4, 3.5, 3); x.lineTo(4, 10); x.lineTo(-4, 10); x.lineTo(-3.5, 3); x.quadraticCurveTo(-9, 4, -9, 0); x.fill(); x.fillStyle = '#f0e0c6'; x.beginPath(); x.arc(0, 0, 6.5, Math.PI, 0); x.lineTo(2, 1); x.lineTo(2.4, 8); x.lineTo(-2.4, 8); x.lineTo(-2, 1); x.fill(); },
  (x) => { x.strokeStyle = '#1f1a22'; x.lineWidth = 5.5; circle(x, 0, 0, 5.6); x.stroke(); x.strokeStyle = 'rgba(190,180,215,.5)'; x.lineWidth = 1.3; x.beginPath(); x.arc(0, 0, 7, 3.4, 4.9); x.stroke(); },
  (x) => { circle(x, 0, 0, 10.5); x.fillStyle = radial(x, 0, 0, 11, '#e8583c', '#c0301f', '#7d1710'); x.fill(); specks(x, 9, 2, 14, 14, (a, b) => { x.fillStyle = 'rgba(255,196,160,.75)'; circle(x, a, b, 1.1); x.fill(); }); },
  (x) => { x.lineCap = 'round'; x.strokeStyle = '#2f8238'; x.lineWidth = 5; x.beginPath(); x.arc(0, 4, 10, 3.5, 5.9); x.stroke(); x.strokeStyle = 'rgba(190,240,150,.75)'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 4, 11, 3.7, 5.6); x.stroke(); },
];
function pizza(x, tops, brown, r = 48) {
  const k = r / 48; x.save(); x.scale(k, k); const q = dice(8), edge = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU, d = 49 + q() * 4; return [Math.cos(a) * d, Math.sin(a) * d]; });
  lift(x, 6, 4); soft(x, edge); x.fillStyle = radial(x, 0, 0, 54, '#fff', blend([[0, '#f3e3bf'], [1, '#e0a54f'], [2, '#33231a']], brown), blend([[0, '#d9c08d'], [1, '#a8641f'], [2, '#120c09']], brown)); x.fill(); flat(x);
  if (brown > .5) specks(x, 15, 5, 1, 1, (_, __, r2) => { const t = r2() * TAU; x.fillStyle = `rgba(80,35,8,${.2 + r2() * .3})`; circle(x, Math.cos(t) * 46, Math.sin(t) * 46, 2 + r2() * 3); x.fill(); });
  circle(x, 0, 0, 41); x.fillStyle = blend([[0, '#cf3c22'], [1, '#b12e17'], [2, '#1d120d']], brown); x.fill();
  specks(x, 42, 6, 1, 1, (_, __, r2) => { const t = r2() * TAU, d = Math.sqrt(r2()) * 36; x.fillStyle = blend([[0, '#fff1cb'], [1, '#f7cf6c'], [2, '#3a281b']], brown + (r2() - .5) * .3); x.beginPath(); x.ellipse(Math.cos(t) * d, Math.sin(t) * d, 4 + r2() * 7, 3 + r2() * 5, t, 0, TAU); x.fill(); });
  tops.forEach((top, j) => { for (let i = 0; i < 7; i++) { const t = i / 6 * TAU + j * .52, d = i === 6 ? j * 9 : 25 + (i + j) % 2 * 5; x.save(); x.translate(Math.cos(t) * d, Math.sin(t) * d); x.rotate(t * 2.1); x.scale(.86, .86); lift(x, 1.5, 1, .4); TOP_ART[top](x); x.restore(); } });
  if (brown > 1.1) { x.globalAlpha = Math.min(.8, (brown - 1.1) * 1.3); x.fillStyle = '#120c09'; circle(x, 0, 0, 50); x.fill(); }
  x.restore();
}
/* ---------- drinks: a glass from the side, 0,0 is the middle of its foot ---------- */
const DRINK = [['#7a3a17', '#2c1008'], ['#fbe88a', '#eebf35'], ['#e3497f', '#8f1750']];
function glass(x, kind, full, foam = 0, h = 112) {
  const w = (y) => 25 + y / h * 9; // half the width at height y
  const side = (top) => { x.beginPath(); x.moveTo(-w(top), -top); x.lineTo(-w(4), -5); x.quadraticCurveTo(-w(0), 0, -w(0) + 6, 0); x.lineTo(w(0) - 6, 0); x.quadraticCurveTo(w(0), 0, w(4), -5); x.lineTo(w(top), -top); };
  side(h); x.closePath(); x.fillStyle = 'rgba(215,240,245,.16)'; x.fill();
  if (full > .01) {
    const y = full * h; x.save(); side(y); x.closePath(); const g = x.createLinearGradient(0, -y, 0, 0); g.addColorStop(0, DRINK[kind][0]); g.addColorStop(1, DRINK[kind][1]); x.fillStyle = g; x.fill(); x.clip();
    if (y > 24) for (const [a, b, t] of [[-10, 14, .3], [12, 20, -.4], [-4, 36, .9]]) { x.save(); x.translate(a, Math.min(-10, -y + b)); x.rotate(t); x.fillStyle = 'rgba(255,255,255,.32)'; box(x, -9, -9, 18, 18, 4); x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.2; x.stroke(); x.restore(); }
    specks(x, 16, kind + 2, 46, y, (a, b, r) => { x.fillStyle = 'rgba(255,255,255,.42)'; circle(x, a, b - y / 2, .8 + r() * 1.3); x.fill(); }); x.restore();
    x.fillStyle = blend([[0, DRINK[kind][0]], [1, '#fff4dd']], .35 + foam * .5); x.beginPath(); x.ellipse(0, -y, w(y) - 1, 4.5 + foam * 2, 0, 0, TAU); x.fill();
  }
  side(h); x.strokeStyle = 'rgba(235,250,252,.75)'; x.lineWidth = 2.2; x.stroke(); x.fillStyle = 'rgba(255,255,255,.3)'; box(x, -24, -h + 10, 5, h - 28, 3); x.fill();
}
/* ---------- the finished dish, for orders and the counter ---------- */
const KEYS = { 'onion rings': 'rings' };
function plate(x, rim = '#f6efe2') { lift(x, 6, 3, .4); circle(x, 0, 0, 58); x.fillStyle = radial(x, 0, 0, 60, '#fff', rim, '#c9bda8'); x.fill(); flat(x); x.strokeStyle = 'rgba(120,100,70,.28)'; x.lineWidth = 2; circle(x, 0, 0, 44); x.stroke(); }
function dishArt(x, code) {
  const [s, k, v] = parts(code), kind = STATIONS[s].kinds[k];
  if (s === 0) { plate(x); x.scale(.86, .86); FOOD[kind](x, v + 1); }
  else if (s === 1) { plate(x, '#f3d9b0'); x.scale(.86, .86); FOOD[KEYS[kind] || kind](x, v + 1); }
  else if (s === 2) { plate(x, '#dfe9d8'); x.scale(.8, .8); x.translate(3, 0); veg(x, kind, v ? 10 : 5); }
  else if (s === 3) { lift(x, 6, 3, .4); circle(x, 0, 0, 57); x.fillStyle = radial(x, 0, 0, 60, '#4b7f93', '#2e5566', '#152c37'); x.fill(); flat(x); broth(x, k, 47); for (let i = 0; i <= v; i++) chili(x, (i - v / 2) * 27, 2 + (i % 2) * 6, .5, 1.35); }
  else if (s === 4) pizza(x, PAIRS[k], 1, 54);
  else { x.translate(0, v ? 56 : 44); glass(x, k, v ? .9 : .84, .4, v ? 112 : 66); }
}
const icon = (code) => sprite('dish' + code, 126, 126, (x) => dishArt(x, code));
function iconEl(code, size) { const s = icon(code), c = canvasOf(size * DPR, size * DPR), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.c, 0, 0, c.width, c.height); c.style.width = c.style.height = size + 'px'; return c; }

/* ---------- the cooks, one for each color ---------- */
const COOKS = ['#d8402b', '#2f7fc4', '#e5a51f', '#3f9a54', '#8a5bc0', '#e0679a'];
const cook = (c, mood = '') => {
  const skin = ['#f0c39a', '#8d5a3a', '#f4d3b2', '#c98d5e', '#5f3b28', '#e8b48a'][c], hair = ['#3a2217', '#17110e', '#c9c4bd', '#1d1512', '#2a1a14', '#a5421f'][c], ink = '#24160f';
  const shade = 'rgba(70,20,0,.18)';
  const look = [ // what makes each of them someone
    `<path d="M32 62q9-9 18-2 9-7 18 2 7 3 11-2-2 12-14 11-9 0-15-6-6 6-15 6-12 1-14-11 4 5 11 2Z" fill="${hair}"/>`,
    `<path d="M26 50q0 32 24 34 24-2 24-34-3 9-8 10-16-5-32 0-5-1-8-10Z" fill="${hair}"/><path d="M42 69q8 5 16 0" stroke="#e9b9a0" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    `<g fill="rgba(255,255,255,.35)" stroke="${ink}" stroke-width="2.6"><circle cx="39" cy="52" r="9"/><circle cx="61" cy="52" r="9"/><path d="M48 52q2-2 4 0M30 51l-5-2M70 51l5-2" fill="none"/></g><path d="M40 71q10 6 20 0" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    `<path d="M27 46q-7 18 0 30M73 46q7 18 0 30" stroke="${hair}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M41 69q9 9 18 0Z" fill="#fff" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>`,
    `<circle cx="27" cy="60" r="4" fill="none" stroke="#f0c23c" stroke-width="2.6"/><circle cx="73" cy="60" r="4" fill="none" stroke="#f0c23c" stroke-width="2.6"/><path d="M41 70q10 6 19-2" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M56 39l10 2" stroke="${hair}" stroke-width="3.6" stroke-linecap="round"/>`,
    `<path d="M26 44q-10 8-6 22 3 8-2 14 12 0 12-14l-1-20ZM74 44q10 8 6 22-3 8 2 14-12 0-12-14l1-20Z" fill="${hair}"/><g fill="#b96a45"><circle cx="35" cy="61" r="1.6"/><circle cx="40" cy="63" r="1.6"/><circle cx="60" cy="63" r="1.600"/><circle cx="65" cy="61" r="1.600"/></g><path d="M42 69q8 7 16 0" stroke="${ink}" stroke-width="2.600" fill="none" stroke-linecap="round"/>`][c];
  return `<svg class="cook" viewBox="0 0 100 100" aria-hidden="true"><path d="M12 100q2-20 26-22h24q24 2 26 22Z" fill="#f4efe4"/><path d="M38 78l12 12 12-12 4 3-16 19-16-19Z" fill="${COOKS[c]}"/><circle cx="50" cy="96" r="2.200" fill="${ink}"/>
  <path d="M42 70h16v11l-8 7-8-7Z" fill="${skin}"/><path d="M42 74h16v4q-8 6-16 0Z" fill="${shade}"/><ellipse cx="27" cy="56" rx="5" ry="6.500" fill="${skin}"/><ellipse cx="73" cy="56" rx="5" ry="6.500" fill="${skin}"/><path d="M27 42q23-9 46 0v17q-3 20-23 21-20-1-23-21Z" fill="${skin}"/><path d="M62 39q11 2 11 6v14q-3 20-23 21 15-8 15-24Z" fill="${shade}"/>
  <path d="M26 50q-2-10 2-13h44q4 3 2 13l-5-8H31Z" fill="${hair}"/><g fill="${ink}">${mood === 'sad' ? '<path d="M34 54q5-5 10 0M56 54q5-5 10 0" stroke="#24160f" stroke-width="2.800" fill="none" stroke-linecap="round"/>' : '<ellipse cx="39" cy="52" rx="2.900" ry="3.700"/><ellipse cx="61" cy="52" rx="2.900" ry="3.700"/>'}</g><path d="M50 54q5 6-1 8" stroke="${ink}" stroke-opacity=".55" stroke-width="2.200" fill="none" stroke-linecap="round"/>${look}
  <path d="M29 40q-15-3-12-17 4-11 16-8Q40 2 53 5q9 2 12 9 13-2 17 8 3 15-12 18v4q-20-6-41 0Z" fill="#fffaf0"/><path d="M65 14q13-2 17 8 3 15-12 18v4l-6-1.500Q76 28 65 14Z" fill="rgba(60,60,90,.16)"/><path d="M36 34q-1-8-5-11M50 32V21M63 34q1-7 4-10" stroke="rgba(60,50,60,.3)" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M29 38q21-6 41 0v6q-20-6-41 0Z" fill="${COOKS[c]}"/></svg>`;
};
const RAT = '<svg viewBox="0 0 120 70" aria-hidden="true"><path d="M20 48Q-2 52 6 30q4-10 12-6" fill="none" stroke="#d99a92" stroke-width="5" stroke-linecap="round"/><path d="M18 50q2-30 40-32 28-1 42 16 10 9 14 12 2 5-8 7-6 3-20 3H34q-16 0-16-6Z" fill="#6e6259"/><path d="M26 50q20 8 62 4 12-1 20-3-6 7-22 7H36q-12 0-10-8Z" fill="#968a7f"/><circle cx="80" cy="21" r="11" fill="#6e6259"/><circle cx="81" cy="21" r="6.500" fill="#d99a92"/><circle cx="96" cy="36" r="3.600" fill="#120c0a"/><circle cx="97.200" cy="34.800" r="1.100" fill="#fff"/><circle cx="114" cy="45" r="3.400" fill="#e58f88"/><path d="M104 47l12-6M104 49h14M103 51l11 5" stroke="#d8cfc4" stroke-width="1.200"/><path d="M40 56v9h8M78 56v9h8" stroke="#d99a92" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
