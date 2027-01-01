/* Everything is stitched: shapes are filled with rows of wool, then outlined with a thicker thread.
   Each thing is stitched once into a small picture and then only moved around. Drawn in centimetres, y goes down. */
const WOOL = { linen: '#eadfc4', ink: '#2a2338', red: '#b5342b', blue: '#28597d', gold: '#d9a02b', green: '#56794d', sea: '#3f8a86', rust: '#c8693a', brown: '#7d5234', bone: '#f6eed9', grey: '#8d8f8c', pink: '#dc9a86' };
const TEAM = [WOOL.red, WOOL.blue];
const tone = (hex, by) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + by)).toString(16).padStart(2, '0')).join('');
function wool(g, color, d, { line = 7, turn = 0, edge = WOOL.ink } = {}) {
  const p = new Path2D(d);
  g.save(); g.fillStyle = color; g.fill(p); g.clip(p); g.rotate(turn); g.lineWidth = 2.2; g.setLineDash([13, 2.5]);
  for (let y = -260, i = 0; y < 260; y += 4.4, i++) { g.strokeStyle = tone(color, i % 2 ? 17 : -15); g.lineDashOffset = (i * 7) % 15; g.beginPath(); g.moveTo(-260, y); g.lineTo(260, y); g.stroke(); }
  g.restore();
  if (line) { g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = edge; g.lineWidth = line; g.stroke(p); g.strokeStyle = tone(edge, 46); g.lineWidth = line * 0.32; g.setLineDash([6, 6]); g.stroke(p); g.restore(); }
}
function thread(g, color, d, w = 5) { g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); g.restore(); }
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const DRAW = {
  brick(g) { wool(g, WOOL.rust, box(-57, -27, 114, 54)); thread(g, WOOL.linen, 'M-54 0H54M-18-24V0M22-24V0M0 0V24M-38 0V24M38 0V24', 4); },
  block(g) { wool(g, WOOL.grey, 'M-42-36L-34-42H36L42-34V36L35 42H-36L-42 35Z', { turn: 0.5 }); thread(g, tone(WOOL.grey, -45), 'M-22-16L-6-22M8 14L24 8M-20 20L-10 16', 5); },
  plank(g) { wool(g, WOOL.gold, box(-157, -11, 314, 22), { line: 6 }); thread(g, WOOL.brown, 'M-120-2H-40M-10 4H70M100-3H138', 3); },
  table(g) { for (const x of [-123, 101]) wool(g, WOOL.brown, box(x, -66, 22, 151), { turn: 1.57 }); wool(g, WOOL.red, 'M-128-86H128V-64L107-50 85-64 64-50 43-64 21-50 0-64-21-50-43-64-64-50-85-64-107-50-128-64Z'); thread(g, WOOL.gold, 'M-122-72H122', 5); },
  tub(g) { wool(g, WOOL.bone, 'M-108-42H-88Q-86 18-66 18H66Q86 18 88-42H108Q112 46 70 46H-70Q-112 46-108-42Z'); thread(g, WOOL.sea, 'M-76 32H76', 5); thread(g, WOOL.gold, 'M96-30V-38M-96-30V-38', 8); },
  piano(g) { wool(g, WOOL.brown, 'M-92-65H92V65H-92Z'); wool(g, tone(WOOL.brown, -26), box(-80, -52, 160, 44), { line: 4 }); wool(g, WOOL.bone, box(-92, 2, 184, 20), { line: 5 }); thread(g, WOOL.ink, 'M-76 4V13M-62 4V13M-38 4V13M-24 4V13M-10 4V13M14 4V13M28 4V13M52 4V13M66 4V13', 7); thread(g, WOOL.gold, 'M-58-30q14-16 28 0t28 0 28 0 28 0', 5); },
  fridge(g) { wool(g, WOOL.sea, 'M-45-82Q-45-92-35-92H35Q45-92 45-82V92H-45Z', { turn: 1.57 }); thread(g, WOOL.ink, 'M-45-32H45', 6); thread(g, WOOL.bone, 'M30-76V-50M30-16V30', 8); wool(g, WOOL.gold, box(-30, -14, 22, 26), { line: 3 }); wool(g, WOOL.pink, disc(-14, 44, 9), { line: 3 }); },
  sofa(g) { wool(g, WOOL.green, 'M-84-43H84V14H-84Z'); wool(g, tone(WOOL.green, 18), 'M-76-2H-2V26H-76ZM2-2H76V26H2Z', { line: 5 }); wool(g, WOOL.green, 'M-107-16Q-107-28-94-28T-78-16V43H-107ZM107-16Q107-28 94-28T78-16V43H107Z'); wool(g, WOOL.green, box(-78, 25, 156, 18), { line: 5 }); thread(g, WOOL.gold, 'M-40-34V-10M0-34V-10M40-34V-10', 4); },
  barrel(g) { wool(g, WOOL.brown, 'M-32-52H32Q48 0 32 52H-32Q-48 0-32-52Z', { turn: 1.57 }); thread(g, WOOL.ink, 'M-13-50Q-19 0-13 50M13-50Q19 0 13 50', 3); thread(g, WOOL.gold, 'M-36-28H36M-36 28H36', 9); },
  tyre(g) { wool(g, WOOL.ink, disc(0, 0, 45), { edge: '#191424' }); wool(g, WOOL.linen, disc(0, 0, 20), { line: 5 }); thread(g, WOOL.grey, 'M0-38V-29M0 38V29M-38 0H-29M38 0H29M-27-27L-20-20M27 27L20 20M-27 27L-20 20M27-27L20-20', 5); },
  clock(g) { wool(g, WOOL.brown, 'M-32-88L0-107 32-88V107H-32Z', { turn: 1.57 }); wool(g, WOOL.bone, disc(0, -58, 21), { line: 5 }); thread(g, WOOL.ink, 'M0-58V-72M0-58L9-53', 5); wool(g, tone(WOOL.brown, -32), box(-17, -22, 34, 92), { line: 4 }); thread(g, WOOL.gold, 'M0-20V38', 4); wool(g, WOOL.gold, disc(0, 42, 10), { line: 3 }); },
  arcade(g) { wool(g, WOOL.red, 'M-45-92H34L45-66 28-20 45 6V92H-45Z', { turn: 1.57 }); wool(g, WOOL.gold, box(-38, -85, 66, 18), { line: 4 }); wool(g, WOOL.ink, box(-38, -58, 64, 44), { line: 4 }); thread(g, WOOL.pink, 'M-26-30h10M-10-40h10M6-30h10M-10-24h10', 7); wool(g, WOOL.bone, box(-38, 2, 72, 15), { line: 4 }); thread(g, WOOL.blue, 'M-24 8V-4M4 9h1M20 9h1', 9); thread(g, WOOL.gold, 'M-20 40L0 56 20 40M-20 62L0 78 20 62', 5); },
  tv(g) { wool(g, WOOL.brown, 'M-52-39H52V39H-52Z'); wool(g, WOOL.sea, 'M-42-22Q-42-29-34-29H14Q22-29 22-22V20Q22 28 14 28H-34Q-42 28-42 20Z', { line: 5 }); thread(g, WOOL.bone, 'M-32-14L-22-20M-32 0L-10-16', 4); thread(g, WOOL.gold, 'M37-17h1M37 3h1', 13); },
  cow(g) { wool(g, WOOL.bone, 'M-92-48L-78-56-64-50-50-34H62Q82-34 82-12V0L92 30 84 32 76 6V57H56V22H-22V57H-42V16L-60-4-78-8Q-94-16-88-34Z'); wool(g, WOOL.ink, 'M-20-34H14Q18-12-4-10T-20-34ZM40-32H66Q80-20 66-8T42-16Z', { line: 0 }); thread(g, WOOL.ink, 'M-78-34h1M-76-56L-82-66M-62-50L-56-62', 7); wool(g, WOOL.pink, 'M30 20H52Q52 36 41 36T30 20Z', { line: 4 }); },
  turnip(g) { thread(g, WOOL.green, 'M0-26Q-4-40-16-44M0-26V-48M0-26Q6-40 18-42', 8); wool(g, WOOL.bone, 'M0-27Q34-27 33-2T0 35Q-33 24-33-2T0-27Z'); wool(g, '#9a4a74', 'M0-27Q34-27 33-4H-33Q-34-27 0-27Z', { line: 0 }); thread(g, WOOL.ink, 'M-10 14L2 18', 4); },
};
/* mood: calm, worried, fallen */
function drawKing(g, who, mood) {
  const robe = TEAM[who], beard = who ? '#8a5a3a' : WOOL.gold, eye = mood === 'fallen' ? 'M-15-37l7 7M-8-37l-7 7M8-37l7 7M15-37l-7 7' : 'M-11-34h1M11-34h1';
  wool(g, robe, 'M-20-14H20L39 73H-39Z', { turn: 1.57 }); wool(g, WOOL.gold, 'M-7-8H7L9 73H-9Z', { line: 4 }); thread(g, WOOL.bone, 'M-34 62H-14M14 62H34', 6);
  if (mood === 'calm') { wool(g, robe, 'M-20-10L-38 24-26 30-12 8Z', { line: 5 }); wool(g, robe, 'M20-10L38 24 26 30 12 8Z', { line: 5 }); wool(g, WOOL.pink, disc(-31, 30, 7), { line: 4 }); wool(g, WOOL.pink, disc(31, 30, 7), { line: 4 }); }
  else { wool(g, robe, 'M-20-10L-41-26-36-38-10-12Z', { line: 5 }); wool(g, robe, 'M20-10L41-26 36-38 10-12Z', { line: 5 }); wool(g, WOOL.pink, disc(-36, -38, 7), { line: 4 }); wool(g, WOOL.pink, disc(36, -38, 7), { line: 4 }); }
  wool(g, WOOL.pink, disc(0, -32, 22), { line: 5 }); wool(g, beard, 'M-21-30Q-10-22 0-24T21-30Q22 2 0 8T-21-30Z', { line: 5, turn: 1.57 });
  thread(g, WOOL.ink, eye, mood === 'fallen' ? 4 : mood === 'worried' ? 9 : 6); if (mood !== 'calm') wool(g, WOOL.ink, disc(0, -15, 6), { line: 0 }); else thread(g, WOOL.ink, 'M-6-16Q0-12 6-16', 4);
  wool(g, WOOL.gold, 'M-22-46L-25-74-11-60 0-77 11-60 25-74 22-46Z', { line: 5 }); thread(g, WOOL.red, 'M0-53h1', 8);
}
/* Two sizes of each picture, so small ones stay clean */
const pics = new Map();
function pic(name, draw, w, h, scale) {
  const big = scale > 30, key = name + big; let c = pics.get(key);
  if (!c) {
    const k = big ? 1.3 : 0.45; c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const g = c.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); draw(g); c.w = w / 100; c.h = h / 100; pics.set(key, c);
  }
  return c;
}
const SIZE = { brick: [132, 76], block: [104, 104], plank: [336, 44], table: [280, 196], tub: [240, 116], piano: [206, 150], fridge: [112, 206], sofa: [236, 110], barrel: [104, 126], tyre: [112, 112], clock: [88, 234], arcade: [112, 206], tv: [126, 100], cow: [214, 150], turnip: [90, 116] };
const pieceImg = (kind, scale) => pic(kind, DRAW[kind], ...SIZE[kind], scale);
const kingImg = (who, mood, scale) => pic('king' + who + mood, (g) => drawKing(g, who, mood), 104, 172, scale);
/* A piece as a button picture, fitted into a square */
function icon(kind, size) {
  const c = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1), [w, h] = SIZE[kind], k = Math.min(size / w, size / h, size / 130) * d;
  c.width = c.height = size * d; c.style.width = c.style.height = size + 'px';
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(k, k); DRAW[kind](g); return c;
}

/* ---------- the field ---------- */
/* One canvas. view: { x, y, s } puts metre (x, y) at the middle of the canvas, s pixels to a metre */
function paintWorld(g, W, H, view, scene) {
  const { s } = view, X = (x) => W / 2 + (x - view.x) * s, Y = (y) => H / 2 - (y - view.y) * s;
  g.clearRect(0, 0, W, H);
  const put = (img, x, y, a = 0, flip = 1, al = 1) => { g.save(); g.globalAlpha = al; g.translate(X(x), Y(y)); g.rotate(-a); g.scale(flip, 1); g.drawImage(img, (-img.w * s) / 2, (-img.h * s) / 2, img.w * s, img.h * s); g.restore(); };
  // sky: a sun and clouds, far away so they move less than the castles
  const far = (x) => W / 2 + (x - view.x * 0.35) * s * 0.8, top = Math.max(H > 420 ? 215 : 130, Y(0) - Math.min(H * 0.6, 15 * s));
  const sun = pic('sun', drawSun, 400, 400, 99), cloud = pic('cloud', drawCloud, 420, 190, 99), u = Math.min(30, Math.max(s, 9));
  const sky = (img, x, y, k) => g.drawImage(img, x - (img.w * u * k) / 2, y - (img.h * u * k) / 2, img.w * u * k, img.h * u * k);
  if (!scene.near) { sky(sun, far(9.5), top, 1); sky(cloud, far(-9), top + u * 2.6, 1); sky(cloud, far(13.5), top + u * 4.2, 0.8); }
  hill(g, W, X, Y, 2.4, 0.16, 1, '#a9b88a', s); hill(g, W, X, Y, 1.3, 0.27, 4, '#86a077', s);
  // the ground, with a border of triangles like the edge of a wall hanging
  const gy = Y(0); g.fillStyle = WOOL.green; g.fillRect(0, gy, W, H - gy); g.fillStyle = WOOL.ink; g.fillRect(0, gy - 1.5, W, 3);
  const bw = Math.max(13, s * 0.55), by = gy + Math.max(6, s * 0.28); g.fillStyle = WOOL.linen; g.fillRect(0, by, W, H - by);
  const from = Math.floor((view.x * s - W / 2) / bw) - 1;
  for (const [k, step, color] of [[0, 4, WOOL.red], [1, 2, WOOL.gold], [2, 4, WOOL.blue]]) { // one shape for each color
    g.fillStyle = color; g.beginPath(); for (let i = from + ((((k - from) % step) + step) % step), x; (x = i * bw - view.x * s + W / 2) < W + bw; i += step) { g.moveTo(x, by + bw); g.lineTo(x + bw / 2, by + 3); g.lineTo(x + bw, by + bw); } g.fill();
  }
  g.fillStyle = WOOL.ink; g.fillRect(0, by, W, 2); g.fillRect(0, by + bw, W, 2.5);
  const floor = pic('floor', drawFloor, 780, 90, s);
  for (const i of [0, 1]) { const x = i ? RULES.side : -RULES.side; put(floor, x, RULES.floor / 2); flag(g, X(x + (i ? 1 : -1) * 4.5), gy, s, TEAM[i], scene.wind || 0); }
  for (const t of scene.trails || []) { g.fillStyle = t.color; for (const p of t.dots) { g.globalAlpha = t.al ?? 1; g.beginPath(); g.arc(X(p.x), Y(p.y), p.r || 2, 0, 7); g.fill(); } g.globalAlpha = 1; }
  for (const c of scene.cats || []) catapult(g, X, Y, s, c);
  for (const k of scene.kings || []) put(kingImg(k.who, k.mood, s), k.x - Math.sin(k.a) * 0.03, k.y + 0.03, k.a);
  for (const o of scene.things || []) put(pieceImg(o.kind, s), o.x, o.y, o.a, 1, o.al ?? 1);
  for (const b of scene.bits || []) { g.globalAlpha = Math.min(1, b.life * 2); g.fillStyle = b.color; const r = b.r * s; g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(b.a); g.fillRect(-r, -r * 0.4, r * 2, r * 0.8); g.restore(); } g.globalAlpha = 1;
}
function hill(g, W, X, Y, high, f, off, color, s) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, Y(0));
  for (let x = 0; x <= W + 12; x += 12) { const m = (x - X(0)) / s; g.lineTo(x, Y(high + Math.sin(m * f + off) * high * 0.55 + Math.sin(m * f * 2.3 + off) * 0.3)); }
  g.lineTo(W + 12, Y(0)); g.fill(); g.strokeStyle = tone(color, -34); g.lineWidth = 2; g.stroke();
}
function drawSun(g) { let d = ''; for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7, b = a + 0.16, c = a - 0.16; d += `M${Math.cos(c) * 100} ${Math.sin(c) * 100}L${Math.cos(a) * (i % 2 ? 150 : 182)} ${Math.sin(a) * (i % 2 ? 150 : 182)}L${Math.cos(b) * 100} ${Math.sin(b) * 100}Z`; } wool(g, WOOL.rust, d, { line: 5 }); wool(g, WOOL.gold, disc(0, 0, 88), { line: 7 }); thread(g, WOOL.ink, 'M-34-16q10-9 20 0M14-16q10-9 20 0M-26 24Q0 48 26 24M0-6L-8 12H2', 6); }
function drawCloud(g) { wool(g, WOOL.bone, 'M-170 50Q-200 0-140-10-130-60-70-50-30-90 24-56 70-80 100-34 180-40 176 20 190 50 160 54Z', { edge: WOOL.sea }); thread(g, WOOL.sea, 'M-110 16q24-26 48 0t48 0 48 0 48 0', 5); }
function drawFloor(g) { wool(g, WOOL.grey, 'M-380-35H380V35H-380Z'); let d = 'M-380 0H380'; for (let x = -330; x < 380; x += 100) d += `M${x}-35V0M${x + 50} 0V35`; thread(g, tone(WOOL.grey, -55), d, 5); }
function flag(g, x, y, s, color, wind) {
  const h = 3.4 * s, l = s * (0.35 + Math.abs(wind) * 0.85), d = Math.sign(wind) || 1, drop = s * 0.55 * (1 - Math.min(1, Math.abs(wind) / 1.2));
  g.strokeStyle = WOOL.ink; g.lineWidth = Math.max(2, s * 0.09); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
  g.fillStyle = color; g.lineWidth = Math.max(1.2, s * 0.05); g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + (d * l) / 2, y - h - s * 0.12 + drop / 2, x + d * l, y - h + s * 0.4 + drop); g.lineTo(x, y - h + s * 0.85); g.closePath(); g.fill(); g.stroke();
}
/* c: { who, arm (0 at rest, 1 pulled all the way down), load } */
function catapult(g, X, Y, s, c) {
  const d = c.who ? -1 : 1, x0 = -d * RULES.cat, P = (x, y) => [X(x0 + d * x), Y(y)], line = (w, col, ...p) => { g.strokeStyle = col; g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...P(...q))); g.stroke(); };
  const a = 0.35 + c.arm * 1.15, tip = [0.1 - Math.sin(a) * 1.75, 0.75 + Math.cos(a) * 1.75];
  for (const [w, col] of [[0.3, WOOL.ink], [0.17, WOOL.brown]]) { line(w, col, [-1.05, 0.35], [0.95, 0.35]); line(w, col, [0.55, 0.35], [0.15, 1.75], [-0.25, 0.35]); }
  for (const [w, col] of [[0.3, WOOL.ink], [0.17, WOOL.gold]]) line(w, col, [0.1, 0.75], tip);
  for (const x of [-0.8, 0.75]) { g.fillStyle = TEAM[c.who]; g.strokeStyle = WOOL.ink; g.lineWidth = s * 0.09; g.beginPath(); g.arc(...P(x, 0.3), 0.3 * s, 0, 7); g.fill(); g.stroke(); }
  if (c.load) { const i = pieceImg(c.load, s), k = Math.min(1, 1.5 / Math.max(i.w, i.h)); const [x, y] = P(tip[0], tip[1] + 0.3); g.drawImage(i, x - (i.w * k * s) / 2, y - (i.h * k * s) / 2, i.w * k * s, i.h * k * s); }
}
/* The cloth everything is stitched on */
function cloth() {
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), r = dice(7); g.fillStyle = WOOL.linen; g.fillRect(0, 0, 48, 48);
  for (let y = 0; y < 48; y += 2) for (let x = 0; x < 48; x += 2) { g.fillStyle = `rgba(${(x + y) % 4 ? '120,90,40' : '255,255,245'},${0.05 + r() * 0.1})`; g.fillRect(x, y, 2, 1 + ((x + y) % 4 ? 1 : 0)); }
  return c.toDataURL();
}
