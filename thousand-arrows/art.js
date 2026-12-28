/* Thousand Arrows: the drawings, all pixel art. Everything is drawn on a small canvas, one dot to a pixel, and the page blows it up. */
const SKIES = [
  { sand: '#f3d5c3', low: '#dcae9d', high: '#ffeadd', moss: '#7f9150', lush: '#a3b364', deep: '#55663a', rock: '#8d7f8c', lit: '#cdbcc0', shade: '#a5716f', leaf: '#d8352a', shaft: '#2b1518', rim: '#fffaf2' },
  { sand: '#ecdfbf', low: '#cdb98f', high: '#fff8e0', moss: '#5f9440', lush: '#8fbf4f', deep: '#3c652f', rock: '#7d8a94', lit: '#c5d0d0', shade: '#8f8560', leaf: '#d8352a', shaft: '#2b1518', rim: '#ffffff' },
  { sand: '#f2a05c', low: '#cf7440', high: '#ffc583', moss: '#82742f', lush: '#b0963a', deep: '#54471f', rock: '#7d5660', lit: '#dd9a70', shade: '#9c4238', leaf: '#a81c28', shaft: '#2a0f16', rim: '#ffecc9' },
  { sand: '#2b3c74', low: '#1f2d5c', high: '#3d5191', moss: '#1f4c5c', lush: '#2f6d72', deep: '#132f42', rock: '#3c4a78', lit: '#8a9bcb', shade: '#121b40', leaf: '#8f3a68', shaft: '#fff3d6', rim: '#0c1230', mark: '#ff8a5c', line: '#5fd8ff' },
  { sand: '#6b1626', low: '#4d0d1b', high: '#8c2a38', moss: '#43182f', lush: '#6a2440', deep: '#280b1c', rock: '#4c1c30', lit: '#c4565a', shade: '#2c0613', leaf: '#d9583f', shaft: '#fff3e2', rim: '#22030b', mark: '#ffc46b', line: '#7fe0ff', flight: '#ff8a3c' },
];
const RED = '#e0301e', INK = '#1b1230', FLAME = '#ffb52e';
const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---------- pictures typed out by hand, a letter to a dot ---------- */
const DOTS = {
  K: INK, k: '#3b2f5c', Y: '#f0c767', y: '#c58f3a', O: '#8f5f24', S: '#f8cba0', s: '#dc9c74', p: '#ee8f7c', R: RED, r: '#a51f18', B: '#3a66d0', b: '#27449a', W: '#fffaf0', w: '#cfc6d8',
  H: '#33264a', h: '#5a4678', G: '#f2c14a', F: '#ffb52e', f: '#ff7a1f', c: '#fff3bf',
};
function picture(rows, swap = {}) {
  const c = sheet(rows[0].length, rows.length), g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = swap[ch] || DOTS[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
  return c;
}
const flipped = (pic) => { const c = sheet(pic.width, pic.height), g = c.getContext('2d'); g.scale(-1, 1); g.drawImage(pic, -pic.width, 0); return c; };
const HAT = [
  '...........KK...........',
  '..........KyYK..........',
  '.........KyYYYK.........',
  '.......KKyyYyYYKK.......',
  '.....KKyyyYYyYYYYKK.....',
  '...KKyyyyYYYYyYYYYYKK...',
  '..KyyyyyYYYYYyYYYYYYYK..',
  '.KOyyyyYYYYYYYyYYYYYYYK.',
  '.KKKOOOOOOyyyyyyyyyyKKK.',
];
const HAIR = [
  '........................',
  '........................',
  '........KKK.............',
  '.......KHhHK............',
  '........KHHK............',
  '.......KKRRKKKK.........',
  '......KHHHHHhhHK........',
  '......KHHHHHHHHHK.......',
  '......KHHHKSKHHSK.......',
];
const FACE = [
  '......KsSSSSSSSSK.......',
  '......KsSSSKSSKSK.......',
  '......KsSSSKSSKSK.......',
  '......KsppSSSSSSK.......',
  '.....KRRRsSSSSRRRK......',
];
const HURT = [
  '......KsSSSSSSSSK.......',
  '......KsSSSSSSSSK.......',
  '......KsSSKKSKKSK.......',
  '......KsppSSSSSSK.......',
  '.....KRRRsSSSSRRRK......',
];
const BODY = [
  '....KKrRRRRRRRRRrKK.....',
  '...KbBBKrRRRRRrKBBBK....',
  '..KbbBKBBBWWWBBBKBBK....',
  '..KbbBKBBBBWBBBBKBBK....',
  '..KbbKKbBBBBBBBBKKSSK...',
  '...KKrKbBBBBBBBBK.KK....',
  '..KrrK.KrRRRRRRRK.......',
  'KrrKK..KrrRRGRRRK.......',
  'KKK...KHHHHHhhhhK.......',
];
const LEGS = [
  ['......KHHHHKhhhhK.......', '......KHHHHKhhhhK.......', '.......KWWK.KWWK........', '.......KKKK.KKKK........'],
  ['.....KHHHHKKhhhhhK......', '....KHHHKK..KKhhhK......', '....KWWK......KWWK......', '....KKK........KKK......'],
  ['.......KhhhKHHK.........', '.......KhhhHHHK.........', '........KhKWWK..........', '.........KKKKK..........'],
];
/* The crest sits at dot (12, 16) of every samurai picture */
const CREST = picture(['..WWW..', '.WRRRW.', 'WRRRRRW', 'WRRRRRW', 'WRRRRRW', '.WRRRW.', '..WWW..']);
const HERO = {};
for (const hat of [true, false]) for (const face of ['up', 'hurt']) for (let step = 0; step < 3; step++) {
  const pic = picture([...(hat ? HAT : HAIR), ...(face === 'hurt' ? HURT : FACE), ...BODY, ...LEGS[step]]);
  HERO[`${hat}${face}${step}`] = [pic, flipped(pic)];
}
const hero = (hat, face, step, left) => HERO[`${hat}${face}${step}`][left ? 1 : 0];
const HATPIC = [picture(HAT), flipped(picture(HAT))];
const LEAF = ['..R..', 'R.R.R', '.RRR.', 'RRRRR', '..R..'];
const FIRES = [
  ['.....f.....', '....ff.....', '....fFf..f.', '.f..fFff.f.', '.ffffFFfff.', '.fFFfFcFff.', 'ffFccFcFFff', 'fFFcccccFFf', 'fFccccccFff', '.fFFccFFff.', '..fffffff..'],
  ['......f....', '..f...ff...', '..f..fFf...', '..ff.fFff..', '.fFfffFFf..', '.fFFfFcFff.', 'ffFcFFcFFff', 'fFFcccccFFf', 'ffFcccccFFf', '.ffFFccFFf.', '..fffffff..'],
  ['....f......', '...ff...f..', '...fFf..f..', '..ffFf.ff..', '..fFFfffFf.', '.ffFcFfFFf.', 'ffFFcFccFff', 'fFFcccccFFf', 'fFFccccccFf', '.fFFccFFff.', '..fffffff..'],
].map((r) => picture(r));
const KITE = (() => { // half of it; the other half is its mirror
  const half = ['............K', '...........KR', '..........KRR', '.........KRRR', '........KRRRR', '.......KRRRRR', '......KRRRRRR', '.....KRRRRRRR', '....KRRRRRRRR', '...KRKKRRRRRR', '..KWWWKKKRRRW', '.KWWWWKWKKRWW', 'KWWWWWKKKWWWW', '.KWWWWWWWWWWW', '..KWWWWWWWWWK', '...KWWWWWWWKK', '...KWWWWWWKKW', '....KWWWWWWWW', '.....KWWWWWWW', '......KWWWWWW', '......KWWWWWR', '.......KWWWRR', '........KWRRR', '.........KRRR', '..........KRR', '...........KR', '............K'];
  return picture(half.map((r) => r + [...r.slice(0, -1)].reverse().join('')));
})();

/* ---------- arrows, turned to 64 directions ---------- */
const TURNS = 64, BOX = 48;
/* What an arrow is made of at `u` dots behind its tip and `v` to the side */
function arrowDot(u, v) {
  const a = Math.abs(v);
  if (u >= -0.4 && u < 5 && a <= u * 0.5 + 0.45) return 1;
  if (u >= 14.5 && u < 21.5) { if (a < 0.6) return 1; if (a < 2.6 && u - a > 13.6 && u - a < 19.6) return 2; }
  return u >= 4 && u < 21 && a < 0.75 ? 1 : 0;
}
const SHAPES = Array.from({ length: TURNS }, (_, n) => {
  const a = (n / TURNS) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), m = new Uint8Array(BOX * BOX), h = BOX / 2;
  for (let y = 0; y < BOX; y++) for (let x = 0; x < BOX; x++) { const dx = x - h, dy = y - h; m[y * BOX + x] = arrowDot(-(dx * c + dy * s), dy * c - dx * s); }
  const edge = m.slice();
  for (let y = 1; y < BOX - 1; y++) for (let x = 1; x < BOX - 1; x++) { const i = y * BOX + x; if (!m[i] && (m[i - 1] || m[i + 1] || m[i - BOX] || m[i + BOX])) edge[i] = 3; }
  return edge;
});
function arrowSheet(shaft, flight, rim) {
  const c = sheet(TURNS * BOX, BOX), g = c.getContext('2d'), img = g.createImageData(c.width, BOX), cols = [null, rgb(shaft), rgb(flight), rim && rgb(rim)];
  SHAPES.forEach((m, n) => m.forEach((v, i) => { const col = cols[v]; if (col) { const o = ((i / BOX | 0) * c.width + n * BOX + (i % BOX)) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255; } }));
  g.putImageData(img, 0, 0); return c;
}
const ARROWS = SKIES.map((c) => ({ arrow: arrowSheet(c.shaft, c.flight || RED, c.rim), bolt: arrowSheet(c.shaft, '#3fc6ff', c.rim), fire: arrowSheet(c.shaft, FLAME, '#e8431f'), shadow: arrowSheet(c.shade, c.shade) }));
const turn = (ang) => ((Math.round((ang / (2 * Math.PI)) * TURNS) % TURNS) + TURNS) % TURNS;

/* ---------- the garden ---------- */
/* Raked gravel: circles in the middle, straight furrows around them, moss and stones along the edge */
function garden(w, h, c, zoom = 1) {
  const img = new ImageData(w, h), d = img.data, rnd = seeded(77), col = {};
  for (const k in c) col[k] = rgb(c[k]);
  col.ink = rgb(INK); col.fallen = col.leaf.map((v, i) => Math.round(v * 0.45 + col.sand[i] * 0.55)); // pale, so that nobody dodges a leaf
  const set = (x, y, k) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const o = (y * w + x) * 4, v = col[k]; d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = 255; };
  // shadow of a maple outside, a cloud of leaves
  const shade = new Uint8Array(w * h);
  for (let i = 0; i < 52; i++) {
    const a = Math.PI * (0.5 + 0.5 * rnd()), l = (0.1 + rnd() * 0.9) * Math.min(130, h * 0.42) * zoom, x0 = Math.round(w + Math.cos(a) * l), y0 = Math.round(Math.sin(a) * l * 0.8), r = 3 + Math.floor(rnd() * 4);
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r + (x * y ? 0 : 2) && x0 + x >= 0 && x0 + x < w && y0 + y >= 0 && y0 + y < h) shade[(y0 + y) * w + x0 + x] = 1;
  }
  const bump = Array.from({ length: 400 }, () => rnd()), wave = (t) => { const i = Math.floor(t / 6), f = t / 6 - i; return (bump[i % 400] * (1 - f) + bump[(i + 1) % 400] * f) * 4; };
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), R = Math.floor((Math.min(w, h) * 0.37) / 5) * 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - cx, y - cy), ph = r < R ? Math.floor(r) % 5 : r < R + 2 ? 4 : (y + 40 + Math.round(Math.sin(x * 0.028 + y * 0.012) * 2)) % 5, n = rnd();
    let k = ph === 0 ? 'low' : ph === 1 ? 'high' : 'sand';
    if (n < 0.05) k = 'sand'; else if (n > 0.985) k = 'low'; else if (n > 0.972) k = 'high';
    if (shade[y * w + x] && (x + y) % 2 === 0) k = k === 'low' ? 'shade' : 'low';
    // how far in the moss reaches here
    const e = Math.min(x, y, w - 1 - x, h - 1 - y), along = e === y ? x : e === x ? y + 300 : e === h - 1 - y ? x + 700 : y + 1100;
    const corner = Math.max(0, 15 - Math.hypot(Math.min(x, w - 1 - x), Math.min(y, h - 1 - y)) * 0.75), m = 4.2 + wave(along) + corner;
    if (e < m) k = e > m - 1.3 ? 'deep' : n < 0.16 ? 'lush' : n < 0.3 ? 'deep' : 'moss';
    else if (e < m + 1.6) k = 'shade'; else if (e < m + 3 && (x + y) % 2) k = 'low';
    set(x, y, k);
  }
  const stone = (x0, y0, rx, ry) => {
    for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
      const q = (x / rx) ** 2 + (y / ry) ** 2; if (q > 1.25) { if (q < 1.9 && y > 0) set(x0 + x + 1, y0 + y, 'deep'); continue; }
      const l = -(x / rx) * 0.6 - (y / ry) * 0.9 + (rnd() - 0.5) * 0.3; set(x0 + x, y0 + y, q > 0.82 ? 'ink' : l > 0.3 ? 'lit' : l > -0.45 ? 'rock' : 'shade');
    }
  };
  for (const [x, y, rx, ry] of [[7, 8, 7, 6], [17, 4, 4, 3], [w - 8, h - 8, 7, 6], [w - 19, h - 4, 4, 3], [w - 4, h - 19, 3, 3], [5, h - 6, 5, 4], [w - 6, 5, 5, 4]]) stone(x, y, rx, ry);
  for (let i = 0; i < (w + h) / 45; i++) { const f = 0.12 + 0.76 * rnd(), s = i % 4, r = 2 + Math.floor(rnd() * 2); stone(s % 2 ? (s === 1 ? w - 2 : 2) : Math.round(f * w), s % 2 ? Math.round(f * h) : s ? h - 2 : 2, r + 1, r); }
  for (let i = 0; i < 8 + w / 24; i++) { // fallen leaves
    const x = Math.round(w - 10 - rnd() ** 2 * w * 0.85), y = Math.round(9 + rnd() ** 1.5 * (h - 20));
    LEAF.forEach((row, j) => [...row].forEach((ch, k) => { if (ch === 'R' && (zoom > 1 || (j < 4 && k < 4))) set(x + k, y + j, 'fallen'); }));
  }
  return img;
}
/* One garden melting into the next, dot by dot. f runs from 0 to 1. */
const MELT = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function melt(from, to, f) {
  const a = new Uint32Array(from.data.buffer), b = new Uint32Array(to.data.buffer), out = new ImageData(from.width, from.height), o = new Uint32Array(out.data.buffer), w = from.width, n = f * 16;
  for (let i = 0; i < a.length; i++) o[i] = MELT[((((i / w) | 0) & 3) << 2) | (i % w & 3)] < n ? b[i] : a[i];
  return out;
}
/* A ring or a disc without soft edges */
function disc(r, squash, ring) {
  const c = sheet(2 * r + 3, 2 * r + 3), g = c.getContext('2d'); g.fillStyle = ring.col;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const q = Math.hypot(x, y / squash); if (q <= r + 0.3 && (ring.fill ? !ring.dots || (x + y) % 2 === 0 : q > r - ring.wide)) g.fillRect(x + r + 1, y + r + 1, 1, 1); }
  return c;
}
