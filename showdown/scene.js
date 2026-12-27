/* Showdown: the town. One still picture, drawn again only when the size or the hour changes. */
const seeded = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const HOURS = [
  { sky: ['#8d8468', '#d9b478', '#f7dfa6'], sun: '#fff3cf', glow: '255,226,150', haze: '#dcb782', ground: ['#d3a368', '#7d5430'], lum: 1, lit: 0.1, sunAt: [0.34, 0.2],
    light: { rim: 'rgba(255,222,150,.55)', edge: 'rgba(255,222,150,.6)', shade: 'rgba(30,14,8,.5)', veil: 'rgba(120,70,30,.1)' } },
  { sky: ['#5e3a3c', '#c8643a', '#f8b45c'], sun: '#ffe2a0', glow: '255,160,70', haze: '#d07c48', ground: ['#bd6f3d', '#57301f'], lum: 0.84, lit: 0.45, sunAt: [0.36, 0.11],
    light: { rim: 'rgba(255,176,90,.6)', edge: 'rgba(255,176,90,.6)', shade: 'rgba(30,8,14,.55)', veil: 'rgba(110,40,20,.16)' } },
  { sky: ['#1f2038', '#5c3a56', '#d2694c'], sun: '#ff9a5c', glow: '230,100,70', haze: '#6e4454', ground: ['#74494a', '#2a1c22'], lum: 0.6, lit: 0.85, sunAt: [0.38, 0.03],
    light: { rim: 'rgba(240,120,84,.5)', edge: 'rgba(240,130,90,.5)', shade: 'rgba(12,8,26,.6)', veil: 'rgba(50,24,50,.28)' } },
  { sky: ['#070c18', '#15233a', '#35506a'], sun: '#eef2ea', glow: '170,200,225', haze: '#253a50', ground: ['#3c4c5a', '#111820'], lum: 0.42, lit: 1, sunAt: [0.3, 0.5], moon: 1,
    light: { rim: 'rgba(170,205,235,.5)', edge: 'rgba(170,205,235,.45)', shade: 'rgba(2,6,16,.6)', veil: 'rgba(10,22,44,.36)' } },
];
const CAM = 1, FAR = 8; // the camera is at the hip, one metre up; the rival stands 8 metres off
const View = {};
function setView(W, H) {
  const f = H * 1.15, X = Math.max(3.4, Math.min(5.2, 3.4 + (W / H - 0.55) * 1.4));
  Object.assign(View, { W, H, f, X, hy: H * 0.66, base: (f * X) / (W / 2) });
}
const P = (x, y, z) => [View.W / 2 + (View.f * x) / z, View.hy - (View.f * (y - CAM)) / z];

function drawTown(g, pal) {
  const { W, H, X, hy, base } = View, r = seeded(7);
  View.panes = []; View.signs = []; // where the windows are, for when one breaks
  const tone = (c, k, z) => mix(dim(c, k * pal.lum), pal.haze, Math.min(0.75, 1 - Math.exp(-z / 75)));
  const shape = (c, ...pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(...p))); g.closePath(); g.fill(); };
  const stick = (c, w, a, b) => { g.strokeStyle = c; g.lineWidth = Math.max(0.6, (View.f * w) / a[2]); g.lineCap = 'butt'; g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.stroke(); };
  // sky
  let s = g.createLinearGradient(0, 0, 0, hy);
  s.addColorStop(0, pal.sky[0]); s.addColorStop(0.55, pal.sky[1]); s.addColorStop(1, pal.sky[2]);
  g.fillStyle = s; g.fillRect(0, 0, W, hy + 2);
  if (pal.lum < 0.7) for (let i = 0; i < 90; i++) { g.globalAlpha = r() * (pal.moon ? 0.9 : 0.4); g.fillStyle = '#fff'; const a = 0.6 + r() * 1.3; g.fillRect(r() * W, r() * hy * 0.6, a, a); }
  g.globalAlpha = 1;
  const sx = W / 2 + Math.min(W, H * 0.9) * (pal.sunAt[0] - 0.5), sy = hy - H * pal.sunAt[1], R = H * 0.5;
  s = g.createRadialGradient(sx, sy, 0, sx, sy, R);
  s.addColorStop(0, `rgba(${pal.glow},.95)`); s.addColorStop(0.25, `rgba(${pal.glow},.4)`); s.addColorStop(1, `rgba(${pal.glow},0)`);
  g.globalAlpha = pal.moon ? 0.45 : 1; g.fillStyle = s; g.fillRect(0, 0, W, hy + 2); g.globalAlpha = 1;
  // long thin clouds, lit from below
  for (let i = 0; i < 11; i++) {
    const x = r() * W, y = hy * (0.08 + r() * 0.62), a = H * (0.16 + r() * 0.3), b = H * (0.004 + r() * 0.012);
    g.globalAlpha = pal.moon ? 0.22 : 0.4;
    oval(g, dim(pal.sky[1], 0.8), x, y, a, b); oval(g, pal.sky[2], x - a * 0.1, y + b * 0.7, a * 0.8, b * 0.5);
    oval(g, dim(pal.sky[1], 0.85), x + a * 0.4, y - b * 1.6, a * 0.5, b * 0.8);
  }
  g.globalAlpha = 1;
  oval(g, pal.sun, sx, sy, H * (pal.moon ? 0.034 : 0.042), H * (pal.moon ? 0.034 : 0.042));
  if (pal.moon) { oval(g, '#ccd6d6', sx + H * 0.008, sy - H * 0.006, H * 0.009, H * 0.007); oval(g, '#d6dedb', sx - H * 0.011, sy + H * 0.01, H * 0.007, H * 0.006); }
  // mesas
  const mesa = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(W / 2 - H, hy + 2); pts.forEach(([x, y]) => g.lineTo(W / 2 + x * H, hy - y * H)); g.lineTo(W / 2 + H, hy + 2); g.fill(); };
  mesa(mix(pal.haze, pal.sky[2], 0.45), [[-1, 0.05], [-0.5, 0.06], [-0.3, 0.05], [-0.22, 0.12], [-0.21, 0.135], [-0.09, 0.133], [-0.08, 0.11], [-0.02, 0.05], [0.04, 0.045], [0.075, 0.1], [0.08, 0.118], [0.115, 0.118], [0.12, 0.09], [0.17, 0.045], [0.6, 0.07], [1, 0.05]]);
  mesa(mix(dim(pal.haze, 0.72), pal.sky[2], 0.15), [[-1, 0.03], [-0.16, 0.035], [-0.1, 0.03], [-0.02, 0.018], [0.05, 0.02], [0.1, 0.055], [0.11, 0.07], [0.2, 0.068], [0.23, 0.04], [1, 0.03]]);
  // ground
  s = g.createLinearGradient(0, hy, 0, H);
  s.addColorStop(0, mix(pal.ground[0], pal.haze, 0.5)); s.addColorStop(0.25, pal.ground[0]); s.addColorStop(1, pal.ground[1]);
  g.fillStyle = s; g.fillRect(0, hy, W, H - hy);
  // the church at the end of the street
  const cz = 62, cw = tone('#cdbb9c', 0.8, cz), cd = tone('#7a6650', 0.7, cz), cx = 1.7;
  shape(cd, [cx + 2.6, 0, cz], [cx + 2.6, 5, cz], [cx + 6, 5, cz], [cx + 6, 0, cz]);
  shape(cw, [cx - 2.6, 0, cz], [cx - 2.6, 5, cz], [cx, 8, cz], [cx + 2.6, 5, cz], [cx + 2.6, 0, cz]);
  shape(dim(cw, 0.9), [cx - 1, 5, cz], [cx - 1, 10.500, cz], [cx + 1, 10.500, cz], [cx + 1, 5, cz]);
  shape(cd, [cx - 1.3, 10.500, cz], [cx, 14.500, cz], [cx + 1.3, 10.500, cz]);
  shape(dim(cd, 0.6), [cx - 0.5, 8, cz], [cx - 0.5, 9.800, cz], [cx + 0.5, 9.800, cz], [cx + 0.5, 8, cz]);
  shape(dim(cd, 0.6), [cx - 0.7, 0, cz], [cx - 0.7, 2.800, cz], [cx + 0.7, 2.800, cz], [cx + 0.7, 0, cz]);
  stick(cd, 0.18, [cx, 14.300, cz], [cx, 16.200, cz]); stick(cd, 0.18, [cx - 0.6, 15.500, cz], [cx + 0.6, 15.500, cz]);
  // water tower behind the left side
  const wz = base + 20, wx = -X - 1.2, wc = tone('#5a4230', 0.7, wz);
  for (const d of [-1.3, -0.4, 0.4, 1.3]) stick(wc, 0.2, [wx + d * 1.15, 0, wz], [wx + d, 8.500, wz]);
  stick(wc, 0.12, [wx - 1.4, 5, wz], [wx + 1.4, 7.500, wz]); stick(wc, 0.12, [wx + 1.4, 5, wz], [wx - 1.4, 7.500, wz]);
  shape(tone('#7a5a3e', 0.8, wz), [wx - 1.8, 8.500, wz], [wx - 1.7, 11.500, wz], [wx + 1.7, 11.500, wz], [wx + 1.8, 8.500, wz]);
  shape(tone('#7a5a3e', 0.5, wz), [wx + 0.5, 8.500, wz], [wx + 0.5, 11.500, wz], [wx + 1.7, 11.500, wz], [wx + 1.8, 8.500, wz]);
  shape(wc, [wx - 2, 11.500, wz], [wx, 13, wz], [wx + 2, 11.500, wz]);

  /* one side of the street, seen at a slant */
  const word = (side, txt, z1, z2, y1, y2, c, x) => {
    g.font = '100px Holtwood, serif'; g.fillStyle = c; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const all = g.measureText(txt).width, run = (k) => (side < 0 ? z1 + (z2 - z1) * k : z2 - (z2 - z1) * k);
    let at = 0;
    for (const ch of txt) {
      const w = g.measureText(ch).width, A = P(side * x, y1, run(at / all)), B = P(side * x, y1, run((at + w) / all)), T = P(side * x, y2, run((at + w / 2) / all)), M = P(side * x, y1, run((at + w / 2) / all));
      g.save(); g.transform((B[0] - A[0]) / w, (B[1] - A[1]) / w, 0, (M[1] - T[1]) / 74, A[0], A[1]); g.fillText(ch, 0, 0); g.restore();
      at += w;
    }
  };
  const boardSign = (side, txt, z, y, w, h, c, ink) => { // hangs out over the walk, facing you
    const x1 = side < 0 ? -X : X - w, a = P(x1, y + h, z), b = P(x1 + w, y, z);
    View.signs.push([a, b]);
    stick(tone('#2a1c12', 1, z), 0.06, [side * X, y + h + 0.25, z], [side * (X - w), y + h + 0.25, z]);
    g.fillStyle = tone('#2a1c12', 1, z); g.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2);
    g.fillStyle = tone(c, 1, z); g.fillRect(a[0] + 1, a[1] + 1, b[0] - a[0] - 2, b[1] - a[1] - 2);
    g.font = '100px Holtwood, serif'; const k = Math.min(((b[0] - a[0]) * 0.86) / g.measureText(txt).width, ((b[1] - a[1]) * 0.62) / 74);
    g.save(); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 37 * k); g.scale(k, k); g.textAlign = 'center'; g.fillStyle = ink; g.fillText(txt, 0, 0); g.restore();
  };
  function house(side, b) {
    const z1 = base * 0.86 + b.at, z2 = z1 + b.len, h = b.h, k = side < 0 ? 0.62 : 0.95, x = side * X, q = (c, za, zb, ya, yb, out = 0) => shape(c, [side * (X - out), ya, za], [side * (X - out), yb, za], [side * (X - out), yb, zb], [side * (X - out), ya, zb]);
    const zm = (z1 + z2) / 2, wall = (m) => tone(b.c, k * m, zm), dark = tone('#1a100b', 1, zm);
    // the wall that faces you
    shape(tone(b.c, 0.5, z1), [x, 0, z1], [x, h - 0.9, z1], [side * (X + 9), h - 0.9, z1], [side * (X + 9), 0, z1]);
    for (let y = 0.4; y < h - 0.9; y += 0.4) stick(tone(b.c, 0.4, z1), 0.03, [x, y, z1], [side * (X + 9), y, z1]);
    // the front, plank by plank
    q(wall(1), z1, z2, 0, h);
    for (let y = 0.35; y < h; y += 0.35) q(wall(0.72 + r() * 0.12), z1, z2, y, y + 0.045);
    for (let i = 0; i < 16; i++) { const z = z1 + r() * b.len, y = r() * h; g.globalAlpha = 0.3; q(wall(r() < 0.5 ? 0.6 : 1.2), z, Math.min(z2, z + 0.5 + r()), y, y + 0.3); }
    g.globalAlpha = 1;
    q(wall(1.25), z1 - 0.1, z2 + 0.1, h - 0.22, h + 0.05, 0.12); q(wall(0.5), z1, z2, h - 0.34, h - 0.22, 0.08);
    // windows and doors
    const pane = (z, y, w, t) => {
      const lit = r() < pal.lit;
      View.panes.push({ x: side * (X - 0.05), z, w, y, t });
      q(wall(1.35), z - 0.14, z + w + 0.14, y - 0.14, y + t + 0.14, 0.03);
      q(lit ? mix('#ffc45e', pal.haze, 0.15) : tone('#2b2622', 1.1, zm), z, z + w, y, y + t, 0.05);
      if (!lit) { g.globalAlpha = 0.35; q(pal.sky[2], z, z + w * 0.5, y + t * 0.4, y + t, 0.05); g.globalAlpha = 1; }
      q(wall(1.2), z + w / 2 - 0.04, z + w / 2 + 0.04, y, y + t, 0.06); q(wall(1.2), z, z + w, y + t / 2 - 0.04, y + t / 2 + 0.04, 0.06);
    };
    const n = Math.max(2, Math.round(b.len / 2.4)), step = b.len / n, door = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
      const z = z1 + step * i + step * 0.22, w = step * 0.52;
      if (i === door) {
        q(wall(1.3), z - 0.12, z + w + 0.12, 0.25, 2.75, 0.03);
        q(b.saloon ? mix('#e79a3c', pal.haze, pal.lum > 0.9 ? 0.25 : 0) : dark, z, z + w, 0.25, 2.62, 0.05);
        if (b.saloon) { q(tone('#6d3f22', 1, zm), z, z + w * 0.47, 0.8, 1.9, 0.12); q(tone('#54301a', 1, zm), z + w * 0.53, z + w, 0.8, 1.9, 0.12); }
      } else pane(z, 1.1, w, 1.35);
      if (h > 6) pane(z, 4.1, w, 1.35);
    }
    if (b.word) {
      const y = h > 6.500 ? h - 1.15 : h - 1.25;
      q(tone(b.saloon ? '#7a1f16' : '#e0cda4', k * 0.95, zm), z1 + b.len * 0.06, z2 - b.len * 0.06, y - 0.16, y + 0.86, 0.06);
      word(side, b.word, z1 + b.len * 0.12, z2 - b.len * 0.12, y, y + 0.7, b.saloon ? tone('#f4dca0', 1.1, zm) : tone('#33200f', 1, zm), X - 0.07);
    }
    // the raised walk, its roof and posts
    const o = 1.7, wood = '#8a6a48';
    shape(tone(wood, k * 1.05, zm), [x, 0.25, z1], [side * (X - o), 0.25, z1], [side * (X - o), 0.25, z2], [x, 0.25, z2]);
    q(tone(wood, 0.45, zm), z1, z2, 0, 0.25, o);
    shape(tone(wood, 0.4, z1), [x, 0, z1], [x, 0.25, z1], [side * (X - o), 0.25, z1], [side * (X - o), 0, z1]);
    const lid = b.saloon ? 3.3 : 3;
    shape(tone(b.saloon ? '#4a2c1a' : '#5a4632', 0.75, zm), [x, lid + (b.saloon ? 0 : 0.5), z1], [side * (X - o), lid, z1], [side * (X - o), lid, z2], [x, lid + (b.saloon ? 0 : 0.5), z2]);
    q(tone(wood, k * 1.1, zm), z1, z2, lid - 0.22, lid + 0.04, o);
    for (let i = 0; i <= n; i++) { const z = z1 + 0.05 + (b.len - 0.1) * (i / n); stick(tone(wood, k * 0.9, z), 0.15, [side * (X - o), 0.2, z], [side * (X - o), lid, z]); if (b.saloon) stick(tone(wood, k, z), 0.12, [side * (X - o), lid, z], [side * (X - o), lid + 1.1, z]); }
    if (b.saloon) {
      q(tone('#c9a878', k, zm), z1, z2, lid + 1, lid + 1.1, o);
      for (let z = z1; z < z2; z += 0.36) stick(tone('#c9a878', k * 0.8, z), 0.05, [side * (X - o), lid, z], [side * (X - o), lid + 1, z]);
      boardSign(side, 'SALOON', base * 1.1, 2.75, Math.min(2.2, X * 0.5), 0.72, '#7a1f16', mix('#ffe2a0', pal.haze, 0.1));
    } else if (b.hang) boardSign(side, b.hang, Math.max(z1 + 0.3, base * 1.1), 2.1, 1.7, 0.55, '#d8c396', '#2c1a0c');
  }
  const LEFT = [{ at: 0, len: 7, h: 5.600, c: '#8d7350', word: 'SHERIFF', hang: 'JAIL' }, { at: 7.600, len: 6, h: 6.900, c: '#a08a6c', word: 'BANK' }, { at: 14, len: 8, h: 5.200, c: '#7a5b40', word: 'GENERAL STORE' }, { at: 23, len: 7, h: 6.600, c: '#93806a', word: 'HOTEL' }, { at: 31, len: 9, h: 5, c: '#6e5642' }];
  const RIGHT = [{ at: 0, len: 11, h: 8.200, c: '#a3794e', saloon: 1, word: 'SALOON' }, { at: 11.600, len: 6, h: 5.400, c: '#80664a', word: 'BARBER', hang: 'SHAVE' }, { at: 18.500, len: 7, h: 6.700, c: '#8c6e5a', word: 'ASSAY OFFICE' }, { at: 26.500, len: 8, h: 5, c: '#7d6a50', word: 'LIVERY' }, { at: 36, len: 8, h: 5.600, c: '#6a5444' }];
  [...LEFT].reverse().forEach((b) => house(-1, b));
  [...RIGHT].reverse().forEach((b) => house(1, b));
  // the long shadow of the left side, wheel ruts, stones
  g.globalAlpha = 0.36; g.fillStyle = '#1c0d0a'; g.beginPath();
  g.moveTo(...P(-X + 1.7, 0, 50)); [[40, 0.2], [27, 0.5], [24, 0.25], [18, 0.5], [12, 0.38], [6, 0.5], [1.500, 0.6]].forEach(([z, x]) => g.lineTo(...P(-X + 1.7 + x, 0, z)));
  g.lineTo(-W, H * 2); g.lineTo(...P(-X + 1.7, 0, 5)); g.fill();
  for (const x of [-1.05, -0.8, 0.75, 1]) { g.globalAlpha = 0.16; shape('#1c0d0a', [x, 0, 55], [x + 0.13, 0, 55], [x * 1.12 + 0.13, 0, 1.6], [x * 1.12, 0, 1.6]); }
  for (let i = 0; i < 260; i++) {
    const z = 1.8 + r() ** 1.6 * 34, x = (r() * 2 - 1) * (X - 1.8), p = P(x, 0, z), a = (View.f * (0.015 + r() * 0.05)) / z;
    g.globalAlpha = 0.3; oval(g, '#1c0d0a', p[0] + a * 0.4, p[1] + a * 0.2, a * 1.3, a * 0.4);
    g.globalAlpha = 0.45; oval(g, mix(pal.ground[0], '#ffe9c0', pal.moon ? 0.1 : 0.3), p[0], p[1], a, a * 0.4);
  }
  g.globalAlpha = 1;
  // dust in the air, and darker corners
  s = g.createLinearGradient(0, hy - H * 0.12, 0, hy + H * 0.12);
  const hz = rgb(pal.haze).join(); s.addColorStop(0, `rgba(${hz},0)`); s.addColorStop(0.5, `rgba(${hz},.42)`); s.addColorStop(1, `rgba(${hz},0)`);
  g.fillStyle = s; g.fillRect(0, hy - H * 0.12, W, H * 0.24);
  s = g.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.35, W / 2, H * 0.52, Math.hypot(W, H) * 0.6);
  s.addColorStop(0, 'rgba(12,5,3,0)'); s.addColorStop(1, 'rgba(12,5,3,.72)');
  g.fillStyle = s; g.fillRect(0, 0, W, H);
}
/* ---------- where the crowd stands, in the order people turn up ---------- */
function crowdSpots() {
  const { X, base } = View, z0 = base * 0.86, r = seeded(21), out = [];
  const walk = [], up = [], street = [];
  for (let i = 0; i < 34; i++) walk.push([(i % 2 ? -1 : 1) * (X - 0.55 - r() * 0.8), 0.25, z0 + 2.2 + ((i * 0.618) % 1) * 22]);
  for (let i = 0; i < 10; i++) up.push([X - 1.15 - r() * 0.2, 3.32, base * 1.55 + ((i * 0.618) % 1) * (z0 + 10.7 - base * 1.55)]);
  for (let i = 0; i < 22; i++) street.push([(i % 2 ? -1 : 1) * (X - 1.95 - r() * 0.2), 0, z0 + 3 + ((i * 0.618 + 0.3) % 1) * 13]);
  while (walk.length || up.length || street.length) {
    if (walk.length) out.push(walk.shift());
    if (walk.length) out.push(walk.shift());
    if (out.length > 5 && up.length) out.push(up.shift());
    if (out.length > 14 && street.length) out.push(street.shift(), ...street.splice(0, 1));
  }
  return out;
}
/* Two layers, so that when they cheer they don't all jump at once */
function drawCrowd(layers, count, pal) {
  crowdSpots().slice(0, count).map((s, i) => ({ s, i })).sort((a, b) => b.s[2] - a.s[2])
    .forEach(({ s, i }) => drawWatcher(layers[(i >> 1) % 2], ...P(...s), View.f / s[2], seeded(i * 97 + 3), pal, s[2]));
}
