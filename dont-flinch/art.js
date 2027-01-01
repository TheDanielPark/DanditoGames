/* art.js: one still picture of the tent, and a wheel that is painted only when something on it changes */
const INK = '#2a0d22';
function sizeCanvas(c, w, h) { const k = Math.min(2, devicePixelRatio || 1); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return g; }
function paintTent(c, W, H, cx, cy, R) {
  const g = sizeCanvas(c, W, H), floor = Math.min(H - 60, cy + R * 0.98), top = -H * 0.35, n = 18, span = Math.max(W, H) * 1.5;
  g.fillStyle = '#b3241f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f3dcb4';
  for (let i = 0; i < n; i += 2) { g.beginPath(); g.moveTo(cx, top); g.lineTo(cx - span + i / n * span * 2, floor); g.lineTo(cx - span + (i + 1) / n * span * 2, floor); g.fill(); }
  let s = g.createLinearGradient(0, 0, 0, floor); s.addColorStop(0, '#2a0d22f5'); s.addColorStop(0.55, '#2a0d2299'); s.addColorStop(1, '#2a0d2266'); g.fillStyle = s; g.fillRect(0, 0, W, floor);
  g.fillStyle = '#0c5c5b'; g.fillRect(0, floor, W, H - floor);
  g.fillStyle = '#0f7f7c'; g.beginPath(); g.ellipse(cx, floor + 34, Math.max(W * 0.6, R * 1.5), 62, 0, 0, 7); g.fill();
  g.fillStyle = '#ffc93c'; for (let x = cx % 34 - 34; x < W + 34; x += 34) { g.beginPath(); g.arc(x, floor, 17, 0, Math.PI); g.fill(); }
  s = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.75); s.addColorStop(0, '#fff0c4d0'); s.addColorStop(0.62, '#ffe2a866'); s.addColorStop(1, '#ffe2a800'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  // the rail the wheel slides along, and its two posts
  g.lineCap = 'round'; for (const [col, w] of [[INK, 15], ['#8c5a2b', 9]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(cx - R * 0.75, floor + 16); g.lineTo(cx - R * 0.45, cy); g.moveTo(cx + R * 0.75, floor + 16); g.lineTo(cx + R * 0.45, cy); g.moveTo(cx - R * 1.24, cy); g.lineTo(cx + R * 1.24, cy); g.stroke(); }
}
function paintCrowd(c, W, h, col, size, seed) {
  c.style.height = h + 'px'; const g = sizeCanvas(c, W, h); let x = -size * seed, i = 0; g.fillStyle = col;
  while (x < W + size) {
    const r = size * (0.42 + 0.1 * Math.sin(i * 7.3 + seed)), y = h * 0.42 + Math.sin(i * 4.7 + seed * 3) * size * 0.16;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + r * 2.6, r * 1.7, r * 1.9, 0, 0, 7); g.fill();
    if (i % 5 === 1) { g.fillRect(x - r * 1.3, y - r * 0.8, r * 2.6, r * 0.25); g.fillRect(x - r * 0.75, y - r * 1.9, r * 1.5, r * 1.2); } // a top hat
    if (i % 5 === 3) { g.beginPath(); g.arc(x - r * 0.9, y - r * 0.7, r * 0.45, 0, 7); g.arc(x + r * 0.9, y - r * 0.7, r * 0.45, 0, 7); g.fill(); }
    x += size * 1.25; i++;
  }
}
/* The pink fluff around head, hands and boots. It reaches as far out as a hair-trimming throw does */
function fluffOf(body) {
  const list = [];
  for (const s of body) if (s.part) {
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], len = Math.hypot(dx, dy), out = s.r + 1.9, put = (x, y) => { if (body.every((o) => gap(o, x, y) > 1.5) && !list.some((f) => Math.hypot(f.x - x, f.y - y) < 2.2)) list.push({ x, y, r: 2.7 + (list.length * 7 % 5) * 0.12 }); };
    if (!len) for (let a = 0; a < 6.28; a += 2.9 / out) put(s.a[0] + Math.cos(a) * out, s.a[1] + Math.sin(a) * out);
    else for (let k = 0; k <= len; k += 2.9) for (const w of [-1, 1]) put(s.a[0] + dx * k / len - dy / len * out * w, s.a[1] + dy * k / len + dx / len * out * w);
  }
  return list;
}
function paintWheel(c, R, act, fluff, mood) {
  const size = R * 2.2, g = sizeCanvas(c, size, size), k = R / 100, line = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.translate(size / 2, size / 2); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  dot(0, 0, 108.500, INK); dot(0, 0, 107, '#a31f1d'); dot(0, 0, 100, INK);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffe7b0' : '#f6b23c'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 99, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill(); }
  g.strokeStyle = '#0f7f7c'; g.lineWidth = 2.4; for (const r of [94, 30]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; dot(Math.cos(a) * 103.5, Math.sin(a) * 103.5, 2.5, i % 2 ? '#fff6d8' : '#ffc93c'); }
  for (const f of fluff) if (!f.gone) dot(f.x, f.y, f.r + 0.55, '#a02a62');
  for (const f of fluff) if (!f.gone) dot(f.x, f.y, f.r, '#ff7ab0');
  // limbs: an ink edge, then the color, then stripes across it
  const pose = POSES[act.show.pose], striped = (pts, w, col) => { g.strokeStyle = INK; g.lineWidth = w; line(pts); g.strokeStyle = col; g.lineWidth = w - 1.8; line(pts); g.lineCap = 'butt'; g.setLineDash([3.2, 5]); g.strokeStyle = '#f4fbf5'; line(pts); g.setLineDash([]); g.lineCap = 'round'; };
  pose.legs.forEach(([kn, f], i) => striped([[i ? 6 : -6, 11], kn, f], 13, '#0f7f7c'));
  pose.arms.forEach(([e, h], i) => striped([[i ? 9 : -9, -25], e, h], 10, '#0f7f7c'));
  striped([[0, -22], [0, 8]], 24, '#0f7f7c');
  dot(0, -9, 6.4, INK); g.fillStyle = '#ffc93c'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.4 : 5.6; g.lineTo(Math.cos(a) * r, -9 + Math.sin(a) * r); } g.fill();
  pose.legs.forEach(([, f]) => { dot(f[0], f[1], 8, INK); dot(f[0], f[1], 6.9, '#3c2a7a'); dot(f[0] - 2, f[1] - 2, 1.9, '#8d7bd6'); });
  pose.arms.forEach(([, h]) => { dot(h[0], h[1], 6.5, INK); dot(h[0], h[1], 5.5, '#ffd9b5'); });
  g.strokeStyle = '#6b3b1c'; g.lineWidth = 3.4; // straps
  for (const [e, h] of [...pose.arms, ...pose.legs]) { const d = Math.hypot(h[0] - e[0], h[1] - e[1]), ux = (h[0] - e[0]) / d, uy = (h[1] - e[1]) / d, x = e[0] + ux * d * 0.5, y = e[1] + uy * d * 0.5; line([[x - uy * 7, y + ux * 7], [x + uy * 7, y - ux * 7]]); }
  line([[-13, 5], [13, 5]]);
  // the face
  g.save(); g.translate(...pose.head); dot(0, 0, 11, INK); dot(0, 0, 9.9, '#ffd9b5'); dot(-6, 3.4, 2.1, '#ff9f8f'); dot(6, 3.4, 2.1, '#ff9f8f');
  const wide = mood === 'scared' ? 3.7 : 2.9; g.strokeStyle = INK; g.lineWidth = 1.2;
  if (mood === 'ouch') { line([[-6, -4], [-2.5, -1.8], [-6, 0.2]]); line([[6, -4], [2.5, -1.8], [6, 0.2]]); }
  else if (mood === 'happy') { g.beginPath(); g.arc(-4, -1, 2.3, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(4, -1, 2.3, Math.PI, 0); g.stroke(); }
  else for (const x of [-4, 4]) { dot(x, -2, wide + 0.5, INK); dot(x, -2, wide, '#fff'); dot(x, -1.6, mood === 'scared' ? 1 : 1.5, INK); }
  line(mood === 'scared' ? [[-7, -8], [-3, -7.4]] : [[-6.5, -6.4], [-2.5, -7]]); line(mood === 'scared' ? [[7, -8], [3, -7.4]] : [[6.5, -6.4], [2.5, -7]]);
  dot(0, 1.8, 1.7, '#d5302c'); g.beginPath();
  if (mood === 'happy') g.arc(0, 4, 3.4, 0.2, Math.PI - 0.2); else if (mood === 'ouch' || mood === 'scared') { g.ellipse(0, 6.4, 2.2, mood === 'ouch' ? 2.4 : 1.5, 0, 0, 7); g.fillStyle = '#7a1730'; g.fill(); } else { g.moveTo(-2.6, 6); g.lineTo(2.6, 6); }
  g.stroke(); g.restore();
  for (const [x, y] of act.plasters || []) { g.save(); g.translate(x, y); for (const a of [0.8, -0.8]) { g.save(); g.rotate(a); g.fillStyle = INK; g.fillRect(-5.6, -2.1, 11.2, 4.2); g.fillStyle = '#f0b98a'; g.fillRect(-5, -1.5, 10, 3); g.restore(); } g.restore(); }
  // knives: the tip is exactly where it landed, and the handle leans away from Lou
  for (const s of act.stuck) if (!s.hit) {
    const d = (x, y) => Math.min(...act.body.map((o) => gap(o, x, y))), a = Math.atan2(d(s.u, s.v + 0.5) - d(s.u, s.v - 0.5), d(s.u + 0.5, s.v) - d(s.u - 0.5, s.v));
    g.save(); g.translate(s.u, s.v); g.rotate(a); g.fillStyle = '#2a0d2255'; g.fillRect(2, 2, 20, 4);
    g.fillStyle = INK; g.beginPath(); g.moveTo(-0.6, 0); g.lineTo(4, -2.9); g.lineTo(11, -2.9); g.lineTo(11, 2.9); g.lineTo(4, 2.9); g.fill(); g.fillStyle = '#eef3f6'; g.beginPath(); g.moveTo(0.4, 0); g.lineTo(4.4, -2); g.lineTo(11, -2); g.lineTo(11, 2); g.lineTo(4.4, 2); g.fill();
    g.fillStyle = INK; g.fillRect(9.6, -4.4, 3.8, 8.8); g.fillRect(12, -2.8, 11.6, 5.6); g.fillStyle = '#ffc93c'; g.fillRect(10.4, -3.6, 2.2, 7.2); g.fillStyle = '#d5302c'; g.fillRect(13.4, -2, 9.4, 4); g.restore();
  }
}
