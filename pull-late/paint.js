/* Pull Late: the ground seen from above, painted once per place. outer covers a big square of land, inner covers
   the 200 m around the red X and only holds what lies on top (see-through elsewhere). Up on the picture is -z. */
import { random, noise } from './engine.js?v=41d29b13';
const TAU = Math.PI * 2;
const pick = (r, a) => a[Math.floor(r() * a.length)];
const shift = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
/* soft blotches of color, so nothing large is flat */
function blotch(c, S, r, cols, n, big) { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, R = (0.3 + r()) * big, g = c.createRadialGradient(x, y, 0, x, y, R), k = pick(r, cols); g.addColorStop(0, k); g.addColorStop(1, k.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); } }
function road(c, pts, w, col, edge) { c.lineJoin = c.lineCap = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (edge) { c.strokeStyle = edge; c.lineWidth = w * 1.7; c.stroke(); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
const wavy = (S, r, y0, amp, n = 40) => { const p1 = r() * 9, p2 = r() * 9; return Array.from({ length: n + 1 }, (_, i) => [(i / n) * S * 1.1 - S * 0.05, y0 + amp * Math.sin((i / n) * 7 + p1) + amp * 0.4 * Math.sin((i / n) * 17 + p2)]); };

/* farmland: a rectangle split again and again, each part a field with its own crop and rows */
function fields(c, S, r, crops, k, hedge) {
  c.fillStyle = crops[0]; c.fillRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2); c.rotate(-0.22);
  const cut = (x, y, w, h, d) => {
    if (d > 0 && (w > 230 * k || h > 230 * k || (d > 2 && r() < 0.7)) && Math.max(w, h) > 90 * k) { const f = 0.34 + r() * 0.32; if (w > h) { cut(x, y, w * f, h, d - 1); cut(x + w * f, y, w * (1 - f), h, d - 1); } else { cut(x, y, w, h * f, d - 1); cut(x, y + h * f, w, h * (1 - f), d - 1); } return; }
    if (Math.abs(x + w / 2) < w / 2 + 25 * k && Math.abs(y + h / 2) < h / 2 + 25 * k) return; // the middle stays grass
    const col = pick(r, crops); c.fillStyle = shift(col, 0.86 + r() * 0.26); c.fillRect(x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    const across = r() < 0.5, gap = (4 + r() * 5) * k; c.strokeStyle = shift(col, r() < 0.5 ? 0.72 : 1.22); c.globalAlpha = 0.42; c.lineWidth = Math.max(0.8, gap * 0.36); c.beginPath();
    if (across) for (let i = x; i < x + w; i += gap) { c.moveTo(i, y); c.lineTo(i, y + h); } else for (let i = y; i < y + h; i += gap) { c.moveTo(x, i); c.lineTo(x + w, i); } c.stroke();
    if (r() < 0.3) { c.globalAlpha = 0.5; c.fillStyle = shift(col, 0.7); c.beginPath(); c.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.46, 0, TAU); c.fill(); } c.restore();
    c.strokeStyle = hedge; c.lineWidth = 2.6 * k; c.setLineDash([5 * k, 2.4 * k, 9 * k, 3 * k]); c.strokeRect(x, y, w, h); c.setLineDash([]);
  };
  cut(-S * 0.75, -S * 0.75, S * 1.5, S * 1.5, 11); c.restore();
}
/* the red X. Boards of cloth, pegged down */
function cross(c, S, k, a = '#ff3b1f', b = '#fff6ea') {
  c.save(); c.translate(S / 2, S / 2);
  c.strokeStyle = b; c.lineWidth = 1.1 * k; c.beginPath(); c.arc(0, 0, 12 * k, 0, TAU); c.stroke();
  for (const t of [0.785, 2.356]) { c.save(); c.rotate(t); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 0.8 * k; c.shadowOffsetY = 0.35 * k; c.fillStyle = b; c.fillRect(-9.6 * k, -2 * k, 19.2 * k, 4 * k); c.shadowColor = 'transparent'; c.fillStyle = a; c.fillRect(-9.2 * k, -1.6 * k, 18.4 * k, 3.2 * k); c.strokeStyle = 'rgba(90,0,0,.3)'; c.lineWidth = 0.09 * k; for (let i = -8; i <= 8; i += 2) { c.beginPath(); c.moveTo(i * k, -1.6 * k); c.lineTo(i * k, 1.6 * k); c.stroke(); } c.restore(); }
  c.restore();
}
/* small things near the X, whose size gives the height away: tufts, stones, flowers */
function crumbs(c, S, r, cols, n, k, lo, hi) { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, s = (lo + r() * r() * (hi - lo)) * k; c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x + s * 0.4, y - s * 0.3, s, s * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = pick(r, cols); c.beginPath(); c.ellipse(x, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, TAU); c.fill(); } }
function tracks(c, S, r, k, col, n) { for (let i = 0; i < n; i++) { const pts = wavy(S, r, S * (0.1 + 0.8 * r()), S * 0.09); c.save(); c.translate(S / 2, S / 2); c.rotate(r() * 6); c.translate(-S / 2, -S / 2); c.globalAlpha = 0.55; for (const o of [-0.9, 0.9]) road(c, pts.map((p) => [p[0], p[1] + o * k]), 0.45 * k, col); c.restore(); } }

const farm = (crops, hedge, lake) => ({
  size: 1700,
  outer(c, S, k) { const r = random(lake ? 23 : 11); fields(c, S, r, crops, k, hedge); road(c, wavy(S, r, S * 0.27, S * 0.07), 7 * k, '#b9ad94', '#6f7a4c'); road(c, wavy(S, r, S * 0.72, S * 0.05).map((p) => [p[1], p[0]]), 6 * k, '#b3a88f', '#6f7a4c'); if (!lake) road(c, wavy(S, r, S * 0.63, S * 0.045), 26 * k, '#3b6b78', '#8a8a62'); },
  inner(c, S, k) { const r = random(5); blotch(c, S, r, ['rgba(60,84,24,.35)', 'rgba(150,160,70,.3)'], 60, 16 * k); c.save(); c.globalAlpha = 0.16; for (let i = 0; i < S; i += 6 * k) { c.fillStyle = (i / (6 * k)) % 2 < 1 ? '#d9e58a' : '#1d3508'; c.fillRect(i, S * 0.12, 6 * k, S * 0.76); } c.restore(); tracks(c, S, r, k, '#6d5a38', 3); crumbs(c, S, r, ['#6f8a34', '#89a047', '#4e6b22'], 2600, k, 0.12, 0.5); crumbs(c, S, r, ['#fff4c8', '#f3d34a', '#ffffff', '#e56b5a'], 1500, k, 0.05, 0.13); cross(c, S, k); },
});
export const PAINT = {
  farm: farm(['#6f8f3a', '#86a344', '#c9b45a', '#d8c878', '#5c7d34', '#a5843f', '#93ad57', '#e0d06a'], '#33491d'),
  lake: farm(['#8c8a3c', '#c98f3e', '#a9742f', '#b9a653', '#7f8a3d', '#d6b064', '#8f5a2c', '#c5b46a'], '#5a4a1e', true),
  storm: farm(['#5f7d3c', '#6d8a44', '#8f8a50', '#a89c62', '#4f6d34', '#80703c'], '#26361a'),
  canyon: { size: 1500,
    outer(c, S, k) { const r = random(3); c.fillStyle = '#b4633a'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(214,140,88,.5)', 'rgba(140,62,36,.5)', 'rgba(226,170,120,.35)', 'rgba(120,96,60,.35)'], 260, 90 * k); for (let i = 0; i < 26; i++) road(c, wavy(S, r, r() * S, 40 * k), (1 + r() * 4) * k, 'rgba(238,196,150,.4)'); crumbs(c, S, r, ['#7c8450', '#5f6b3c', '#94703f'], 5200, k, 0.7, 2.2); },
    inner(c, S, k) { const r = random(8); c.fillStyle = '#cf8a58'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(236,184,132,.6)', 'rgba(150,76,44,.5)'], 90, 18 * k); road(c, wavy(S, r, S * 0.42, S * 0.03).map((p) => [p[1], p[0]]), 7 * k, '#3f8f8c', '#e2b98a'); crumbs(c, S, r, ['#b06a40', '#e0a878', '#8d4c2c'], 2600, k, 0.12, 0.9); crumbs(c, S, r, ['#7a8a48', '#5d7038'], 500, k, 0.3, 0.8); cross(c, S, k); } },
  dunes: { size: 1500,
    outer(c, S, k) { const r = random(4); c.fillStyle = '#d8b083'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(240,206,160,.5)', 'rgba(190,130,86,.4)'], 160, 110 * k); },
    inner(c, S, k) { const r = random(9); c.lineWidth = 0.5 * k; for (let y = 0; y < S; y += 1.7 * k) { c.strokeStyle = 'rgba(150,88,44,.33)'; c.beginPath(); for (let x = 0; x <= S; x += 4) c.lineTo(x, y + 2.6 * k * noise(x / (13 * k), y / (19 * k)) + Math.sin(x / (9 * k)) * k); c.stroke(); } crumbs(c, S, r, ['#a9713e', '#8a5a33', '#e9c08a'], 240, k, 0.1, 0.55); c.fillStyle = 'rgba(110,62,30,.55)'; for (let i = 0; i < 90; i++) { const x = S * 0.2 + i * 1.35 * k, y = S * 0.71 - i * 0.6 * k + Math.sin(i / 9) * 5 * k; c.beginPath(); c.ellipse(x, y + (i % 2) * 0.5 * k, 0.24 * k, 0.15 * k, -0.4, 0, TAU); c.fill(); } cross(c, S, k); } },
  pines: { size: 1500,
    outer(c, S, k) { const r = random(6); c.fillStyle = '#3f5a34'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(40,62,36,.7)', 'rgba(104,112,58,.5)', 'rgba(130,104,56,.3)'], 300, 60 * k); road(c, wavy(S, r, S * 0.4, S * 0.05), 14 * k, '#6f9aa0', '#8d8c74'); },
    inner(c, S, k) { const r = random(7); blotch(c, S, r, ['rgba(120,130,70,.5)', 'rgba(60,84,44,.5)'], 60, 20 * k); tracks(c, S, r, k, '#5f4d34', 2); crumbs(c, S, r, ['#6d7f42', '#8a7a44', '#4b6032', '#8f8f86'], 3000, k, 0.12, 0.6); cross(c, S, k); } },
  savanna: { size: 1700,
    outer(c, S, k) { const r = random(14); c.fillStyle = '#b07a4c'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(166,130,62,.6)', 'rgba(206,176,98,.5)', 'rgba(112,118,58,.6)', 'rgba(164,84,48,.6)'], 320, 80 * k); for (let i = 0; i < 9; i++) road(c, wavy(S, r, r() * S, 60 * k), 1.6 * k, 'rgba(230,200,140,.6)'); crumbs(c, S, r, ['#7d7a3a', '#8f8440', '#5f6630'], 4200, k, 0.8, 2.4); c.fillStyle = '#5a7f7c'; c.strokeStyle = '#8a6a3c'; c.lineWidth = 8 * k; for (const [x, y, a] of [[0.38, 0.4, 34], [0.63, 0.58, 24], [0.52, 0.25, 40]]) { c.beginPath(); c.ellipse(S * x, S * y, a * k, a * 0.66 * k, 0.5, 0, TAU); c.stroke(); c.fill(); } },
    inner(c, S, k) { const r = random(15); blotch(c, S, r, ['rgba(120,92,40,.45)', 'rgba(236,206,124,.4)'], 70, 15 * k); tracks(c, S, r, k, '#8a6238', 3); crumbs(c, S, r, ['#d9bb66', '#a8873c', '#8b8040'], 4200, k, 0.12, 0.55); crumbs(c, S, r, ['#8b5e3c', '#a4764c'], 200, k, 0.3, 1); cross(c, S, k); } },
  sinkhole: { size: 1500,
    outer(c, S, k) { const r = random(16); c.fillStyle = '#2c5a26'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(24,70,30,.7)', 'rgba(86,130,44,.5)', 'rgba(50,104,40,.6)'], 340, 50 * k); crumbs(c, S, r, ['#3f7a2e', '#2a5c25', '#5c9438', '#76a544'], 15000, k, 1.6, 4.4); road(c, wavy(S, r, S * 0.3, S * 0.06), 16 * k, '#6d8f76', '#1f431d'); },
    inner(c, S, k) { const r = random(17); c.fillStyle = '#5d7440'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(150,160,88,.5)', 'rgba(44,84,44,.6)', 'rgba(120,104,70,.4)'], 90, 18 * k); c.fillStyle = '#3f9a94'; c.strokeStyle = '#a9b088'; c.lineWidth = 3 * k; c.beginPath(); c.ellipse(S * 0.33, S * 0.4, 21 * k, 13 * k, 0.7, 0, TAU); c.stroke(); c.fill(); crumbs(c, S, r, ['#78923e', '#4a7a34', '#93a04c'], 3200, k, 0.15, 0.9); crumbs(c, S, r, ['#8f8d7c', '#6e6d60'], 300, k, 0.4, 1.6); cross(c, S, k); } },
  snow: { size: 1500,
    outer(c, S, k) { const r = random(18); c.fillStyle = '#e3ebf3'; c.fillRect(0, 0, S, S); blotch(c, S, r, ['rgba(255,255,255,.6)', 'rgba(188,208,228,.45)'], 200, 110 * k); for (let i = 0; i < 34; i++) { const y = r() * S; if (Math.abs(y / S - 0.5) < 0.07) continue; road(c, wavy(S, r, y, 26 * k), (0.8 + r() * 3) * k, 'rgba(70,128,170,.6)', 'rgba(255,255,255,.7)'); } },
    inner(c, S, k) { const r = random(19); blotch(c, S, r, ['rgba(196,214,232,.35)', 'rgba(255,255,255,.4)'], 50, 22 * k); c.lineWidth = 0.35 * k; c.strokeStyle = 'rgba(150,178,206,.4)'; for (let y = 0; y < S; y += 3.4 * k) { c.beginPath(); for (let x = 0; x <= S; x += 6) c.lineTo(x, y + 6 * k * noise(x / (22 * k), y / (30 * k) + 4)); c.stroke(); } crumbs(c, S, r, ['#c4d2df', '#aebfcf'], 170, k, 0.1, 0.5); cross(c, S, k); } },
  city: { size: 78 * 19,
    outer(c, S, k) {
      const r = random(20), P = 78 * k, mid = S / 2; c.fillStyle = '#12151f'; c.fillRect(0, 0, S, S);
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { c.fillStyle = r() < 0.08 ? '#16301f' : pick(r, ['#1a1e2a', '#171a24', '#1e2230']); c.fillRect(mid + i * P - P * 0.39, mid + j * P - P * 0.39, P * 0.78, P * 0.78); }
      for (let i = -9; i <= 9; i++) { const at = mid + (i + 0.5) * P; for (const v of [0, 1]) { c.save(); if (v) { c.translate(0, S); c.rotate(-Math.PI / 2); }
        const g = c.createLinearGradient(at - 9 * k, 0, at + 9 * k, 0); g.addColorStop(0, 'rgba(255,150,60,0)'); g.addColorStop(0.5, 'rgba(255,160,70,.5)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(at - 9 * k, 0, 18 * k, S);
        for (let y = 0; y < S; y += 19.5 * k) for (const o of [-7, 7]) { c.fillStyle = 'rgba(255,190,110,.35)'; c.beginPath(); c.arc(at + o * k, y, 4.6 * k, 0, TAU); c.fill(); c.fillStyle = '#ffe2b0'; c.beginPath(); c.arc(at + o * k, y, 1.2 * k, 0, TAU); c.fill(); }
        for (let y = 0; y < S; y += (6 + r() * 16) * k) { const o = r() < 0.5; c.fillStyle = o ? '#fff3d6' : '#ff4030'; c.fillRect(at + (o ? 2 : -3.4) * k, y, 1.5 * k, 2.6 * k); } c.restore(); } } },
    inner(c, S, k) {
      const r = random(21), m = S / 2, h = 33 * k; c.fillStyle = '#2c3040'; c.fillRect(m - h, m - h, h * 2, h * 2);
      c.strokeStyle = 'rgba(150,160,190,.25)'; c.lineWidth = 0.25 * k; for (let i = -33; i <= 33; i += 3) { c.beginPath(); c.moveTo(m + i * k, m - h); c.lineTo(m + i * k, m + h); c.moveTo(m - h, m + i * k); c.lineTo(m + h, m + i * k); c.stroke(); }
      for (let a = 0; a < 16; a++) { const x = m + Math.cos((a / 16) * TAU) * 25 * k, y = m + Math.sin((a / 16) * TAU) * 25 * k, g = c.createRadialGradient(x, y, 0, x, y, 8 * k); g.addColorStop(0, 'rgba(255,214,150,.95)'); g.addColorStop(0.1, 'rgba(255,190,110,.6)'); g.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = g; c.fillRect(x - 8 * k, y - 8 * k, 16 * k, 16 * k); }
      for (const [x, y] of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) { c.fillStyle = '#1f4a2c'; c.fillRect(m + (x - 5) * k, m + (y - 5) * k, 10 * k, 10 * k); }
      const g = c.createRadialGradient(m, m, 0, m, m, 20 * k); g.addColorStop(0, 'rgba(190,200,230,.75)'); g.addColorStop(1, 'rgba(150,170,220,0)'); c.fillStyle = g; c.fillRect(m - h, m - h, h * 2, h * 2); cross(c, S, k, '#ff4a2a', '#ffffff'); } },
};
