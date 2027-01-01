/* Everything that is drawn once and then only moved. All sizes are in table units (400 by 540); k is pixels per unit */
import { THINGS } from './engine.js?v=5151dafd';
const TAU = Math.PI * 2, INK = '#2b1216';
export function sheet(el, w, h, k, draw) {
  el.width = Math.ceil(w * k); el.height = Math.ceil(h * k); el.style.width = w + 'px'; el.style.height = h + 'px';
  const c = el.getContext('2d'); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; draw(c); return el;
}
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const P = (d) => new Path2D(d);
const circle = (c, x, y, r, fill, stroke, lw = 3) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
const shape = (c, d, fill, stroke = INK, lw = 3) => { const p = typeof d === 'string' ? P(d) : d; if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(p); } };

/* ---------- the cabin floor, wider than the screen so that it can tilt ---------- */
export function cabin(c, w, h, cx, cy, s) {
  const R = seeded(77), pw = 62 * s;
  for (let x = (cx % pw) - pw, i = 0; x < w; x += pw, i++) {
    c.fillStyle = ['#63301f', '#5a2a1c', '#6b3523', '#562819'][i % 4]; c.fillRect(x, 0, pw + 1, h);
    c.strokeStyle = '#3a1810'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    c.strokeStyle = '#3a181055'; c.lineWidth = 1.5 * s; for (let k = 0; k < 4; k++) { const a = x + (0.15 + R() * 0.7) * pw, y = R() * h, l = (60 + R() * 160) * s; c.beginPath(); c.moveTo(a, y); c.quadraticCurveTo(a + (R() - 0.5) * 14 * s, y + l / 2, a, y + l); c.stroke(); }
    const y = (R() * 0.8 + 0.1) * h; c.strokeStyle = '#3a1810'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + pw, y); c.stroke();
    for (const q of [-9, 9]) for (const a of [0.2, 0.8]) circle(c, x + pw * a, y + q * s, 2.4 * s, '#2a100a');
  }
  c.save(); c.translate(cx, cy); c.scale(s, s); // the middle of the table is 0,0 from here
  // things standing around, seen on wide screens
  const barrel = (x, y, r) => { circle(c, x + 6, y + 9, r, '#0005'); circle(c, x, y, r, '#8a4c27', INK, 5); circle(c, x, y, r * 0.8, '#a4602f', '#5a2f1a', 4); for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(x + i * r * 0.28, y - r * 0.7); c.lineTo(x + i * r * 0.28, y + r * 0.7); c.strokeStyle = '#7a4222'; c.lineWidth = 2.5; c.stroke(); } circle(c, x + r * 0.1, y + r * 0.3, r * 0.13, '#3a1810'); };
  barrel(-390, 190, 74); barrel(-500, 80, 62); barrel(372, -190, 66);
  // an open book of surgery
  c.save(); c.translate(400, 60); c.rotate(0.16); c.fillStyle = '#0005'; c.fillRect(-86, -56, 184, 130); shape(c, 'M-92-62H92V66H-92Z', '#7c2230', INK, 4); shape(c, 'M0-52Q-40-64-84-54V56Q-40 46 0 58Q40 46 84 56V-54Q40-64 0-52Z', '#f4e3bf', INK, 3); shape(c, 'M0-52V58', null, '#a98a5c', 3);
  c.strokeStyle = '#a98a5c'; c.lineWidth = 2.5; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-72, -36 + i * 13); c.lineTo(-14 - (i % 3) * 9, -36 + i * 13); c.stroke(); }
  circle(c, 42, -26, 11, null, '#8a2f35', 3); shape(c, 'M42-15V18M42-6L24 6M42-6L60 6M42 18L30 40M42 18L54 40', null, '#8a2f35', 3); c.restore();
  // a saw
  c.save(); c.translate(390, 235); c.rotate(-0.5); shape(c, 'M-90 0H40V26L-80 14Z', '#b9c2c0', INK, 4); c.beginPath(); for (let i = 0; i < 14; i++) c.lineTo(-76 + i * 8.5, (i % 2 ? 24 : 16) + i * 0.7); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); shape(c, 'M40-8H76Q92-8 90 12T70 36H40Z', '#9c5a2b', INK, 4); circle(c, 64, 14, 9, '#5a2a1c', INK, 3); c.restore();
  barrel(-372, -215, 58);
  // the table
  c.fillStyle = '#0006'; c.fillRect(-196, -262, 412, 560);
  const t = (x, y, w2, h2, r, f, l) => { c.beginPath(); c.roundRect(x, y, w2, h2, r); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = l; c.stroke(); };
  t(-202, -276, 404, 556, 16, '#8f5028', 5); t(-192, -266, 384, 500, 10, '#e9dcbd', 4);
  c.strokeStyle = '#c9b78f'; c.lineWidth = 3; for (const [a, b, d, e] of [[-180, -200, -150, 30], [184, -180, 160, 60], [-186, 60, -165, 200], [180, 110, 168, 215], [-120, -250, -60, -240], [70, -250, 130, -236]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2 + 8, (b + e) / 2, d, e); c.stroke(); }
  t(-96, -264, 192, 128, 26, '#fbf3dd', 4); c.strokeStyle = '#d9c9a2'; c.lineWidth = 3; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 84, -250); c.quadraticCurveTo(q * 66, -226, q * 78, -200); c.stroke(); }
  t(-202, 236, 404, 44, 10, '#a4602f', 5); c.strokeStyle = '#7a4222'; c.lineWidth = 2; c.beginPath(); c.moveTo(-180, 262); c.lineTo(90, 265); c.moveTo(-60, 249); c.lineTo(180, 251); c.stroke();
  c.restore();
}

/* ---------- patients ---------- */
export const CREW = [
  { name: 'Deckhand Pike', skin: '#eab088', hair: '#b5532a', hat: 'bandana', hatC: '#c5372a', shirt: '#f4e3bf', stripe: '#2c6a86', chest: 'anchor', lines: ['Is it meant to be that color?', 'I told them the mast was loose.', 'My mother said be a baker.', 'I had soup earlier. Is that bad?'] },
  { name: 'Cook Barnaby', skin: '#f0c09c', hair: '#5b3a26', hat: 'cook', beard: 'moustache', shirt: '#fbf3dd', stripe: '#d8c6a0', lines: ['Who’s watching the stew?', 'It was like that when I got here.', 'You’d make a fine butcher, Doc.', 'The secret is more salt.'] },
  { name: 'Gunner Nell', skin: '#a9683f', hair: '#26150f', hat: 'bun', patch: 1, shirt: '#7c2230', stripe: '#50131f', chest: 'scar', lines: ['You should see the other ship.', 'I lost the eye at cards.', 'Mind the tattoo.', 'Louder! I fire cannons!'] },
  { name: 'Old Tobias', skin: '#e2a581', hair: '#e8e4da', beard: 'full', bald: 1, shirt: '#2f6f66', stripe: '#1f4f4a', chest: 'hair', lines: ['In my day we used a spoon.', 'I’ve swallowed worse.', 'Did I tell you about the whale?', 'Is this the same knee as last time?'] },
  { name: 'The Captain', skin: '#eab595', hair: '#2b2a33', hat: 'tricorn', beard: 'goatee', shirt: '#22406b', stripe: '#d9a441', lines: ['Who is steering?', 'This stays between us, Doctor.', 'I meant to hit that rock.', 'Are we sinking? Just a little?'] },
  { name: 'Harpooner Inga', skin: '#f3c9a8', hair: '#e3b04b', hat: 'braids', shirt: '#6b4a2f', stripe: '#4b3220', chest: 'whale', lines: ['I dropped it on myself.', 'The whale was very polite.', 'Ha! That tickles!', 'Can I keep it after?'] },
  { name: 'Navigator Osei', skin: '#7b4a30', hair: '#1c100c', beard: 'short', glasses: 1, shirt: '#d98d2b', stripe: '#a8621a', lines: ['Technically, we are lost.', 'That wave is taller than my chart.', 'Left a bit. No, my left.', 'I have read about this. Badly.'] },
  { name: 'Bosun Grubb', skin: '#d99370', hair: '#3a221a', hat: 'cap', beard: 'stubble', shirt: '#f4e3bf', stripe: '#a5342c', chest: 'heart', lines: ['Don’t tell them I cried.', 'I can hold my breath, want to see?', 'Something in there is moving.', 'Oh good, another wave.'] },
];
const mix = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

export function body(c, who, wounds) {
  const { skin } = who, dark = mix(skin, 0.78), lite = mix(skin, 1.09);
  // arms, then the open shirt, then the chest and belly
  for (const q of [-1, 1]) {
    c.save(); c.translate(200, 0); c.scale(q, 1);
    shape(c, 'M150 128Q190 140 192 210L190 400Q192 440 176 452Q158 452 156 430L150 260Z', skin, INK, 4);
    shape(c, 'M140 118Q192 128 194 206L192 262H150Z', who.shirt, INK, 4);
    c.save(); c.clip(P('M140 118Q192 128 194 206L192 262H150Z')); c.fillStyle = who.stripe; for (let y = 140; y < 270; y += 24) c.fillRect(130, y, 70, 10); c.restore(); shape(c, 'M140 118Q192 128 194 206L192 262H150Z', null, INK, 4);
    c.restore();
  }
  const torso = P('M150 104Q200 120 250 104Q330 108 352 140Q362 300 346 420Q342 470 340 520H60Q58 470 54 420Q38 300 48 140Q70 108 150 104Z');
  const g = c.createLinearGradient(40, 0, 360, 0); g.addColorStop(0, dark); g.addColorStop(0.16, skin); g.addColorStop(0.5, lite); g.addColorStop(0.84, skin); g.addColorStop(1, dark);
  c.fillStyle = g; c.fill(torso); c.save(); c.clip(torso);
  for (const q of [-1, 1]) { c.save(); c.translate(200, 0); c.scale(q, 1); const flap = P('M50 96H170V530H146Q160 400 148 300T128 140Z'); c.fillStyle = who.shirt; c.fill(flap); c.save(); c.clip(flap); c.fillStyle = who.stripe; for (let y = 112; y < 530; y += 24) c.fillRect(40, y, 140, 10); c.restore(); shape(c, flap, null, INK, 3.5); c.restore(); }
  c.strokeStyle = dark; c.lineWidth = 4; c.beginPath(); c.moveTo(130, 128); c.quadraticCurveTo(165, 138, 190, 128); c.moveTo(270, 128); c.quadraticCurveTo(235, 138, 210, 128); c.stroke(); // collarbones
  c.fillStyle = '#39414a'; c.fillRect(30, 484, 340, 60); shape(c, 'M30 484H370', null, INK, 4); c.fillStyle = '#6b3a20'; c.fillRect(30, 488, 340, 16); c.restore(); shape(c, torso, null, INK, 5);
  shape(c, 'M184 482H216V508H184Z', '#e2b04a', INK, 3); shape(c, 'M193 490H207V500H193Z', '#6b3a20', INK, 2);
  // marks on the skin, under the wounds
  c.globalAlpha = 0.55;
  if (who.chest === 'anchor') shape(c, 'M200 255V325M182 272H218M168 300Q172 330 200 330T232 300', null, '#2c5a78', 6);
  if (who.chest === 'heart') shape(c, 'M200 320Q160 290 170 268Q185 250 200 270Q215 250 230 268Q240 290 200 320Z', '#b5392f', '#7c2230', 4);
  if (who.chest === 'whale') shape(c, 'M150 300Q160 260 210 266Q246 272 250 292L268 276L264 304Q240 322 200 322Q160 322 150 300Z', '#2c5a78', '#1f4259', 3);
  if (who.chest === 'scar') shape(c, 'M150 250L250 330M170 250L160 272M200 272L190 296M230 296L220 320', null, '#6b3522', 5);
  if (who.chest === 'hair') { const R = seeded(9); for (let i = 0; i < 60; i++) { const x = 140 + R() * 120, y = 150 + R() * 150; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5, y + 4, x + (R() - 0.5) * 12, y + 11); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); } }
  c.globalAlpha = 1;
  for (const w of wounds) wound(c, w, dark);
}
function wound(c, w, dark) {
  const P2 = w.path, tube = (grow, col, from = 0) => { c.fillStyle = c.strokeStyle = col; for (let i = from; i < P2.length; i++) { c.beginPath(); c.arc(P2[i].x, P2[i].y, Math.max(1, P2[i].w + grow), 0, TAU); c.fill(); if (i > from) { c.lineWidth = Math.min(P2[i].w, P2[i - 1].w) * 2 + grow * 2; c.beginPath(); c.moveTo(P2[i - 1].x, P2[i - 1].y); c.lineTo(P2[i].x, P2[i].y); c.stroke(); } } };
  c.lineCap = 'butt'; tube(9, dark); tube(5, INK); tube(1.5, '#f2606a'); tube(0, '#8f1f35'); c.save(); c.translate(0, 3); tube(-4, '#a92a41'); c.restore(); c.lineCap = 'round';
  const m = P2[0], n = P2[2], a = Math.atan2(n.y - m.y, n.x - m.x); // the way in
  c.save(); c.translate(m.x, m.y); c.rotate(a); c.setLineDash([6, 6]); c.beginPath(); c.arc(0, 0, m.w + 1, Math.PI * 0.55, Math.PI * 1.45); c.strokeStyle = '#ffd368'; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
  shape(c, 'M-7-8L3 0L-7 8', null, '#ffd368', 4); c.restore();
}
/* mood: calm, talk, ow, shh, happy, gone. The picture is 150 by 154 with the middle of the head at 75,76 */
export function face(c, who, mood) {
  const { skin, hair } = who, dark = mix(skin, 0.75); c.translate(75, 78);
  if (who.hat === 'braids') for (const q of [-1, 1]) { c.save(); c.scale(q, 1); shape(c, 'M38-10Q62 6 52 30Q64 44 50 60Q40 50 42 30Q34 10 38-10Z', hair, INK, 3.5); shape(c, 'M44 48L58 50', null, '#c5372a', 6); c.restore(); }
  if (who.hat === 'bun') circle(c, 0, -52, 19, hair, INK, 3.5);
  if (!who.bald) shape(c, 'M-50 6Q-56-52 0-54T50 6Z', hair, INK, 3.5);
  for (const q of [-1, 1]) circle(c, q * 47, 4, 10, skin, INK, 3.5);
  shape(c, 'M-46-8Q-44-46 0-46T46-8Q48 50 0 54T-46-8Z', skin, INK, 4);
  if (who.beard === 'full') shape(c, 'M-46 2Q-50 60 0 68T46 2Q34 16 18 14H-18Q-34 16-46 2Z', hair, INK, 3.5);
  if (who.beard === 'short' || who.beard === 'stubble') { c.globalAlpha = who.beard === 'short' ? 1 : 0.35; shape(c, 'M-45 6Q-42 50 0 53T45 6Q36 18 20 18H-20Q-36 18-45 6Z', hair, null); c.globalAlpha = 1; }
  if (!who.hat && !who.bald || who.hat === 'bun' || who.hat === 'braids') shape(c, 'M-47-8Q-46-50 0-50T47-8Q30-32 2-32T-47-8Z', hair, INK, 3.5);
  const eye = (x) => {
    if (mood === 'ow') return shape(c, x < 0 ? `M${x - 9}-16L${x + 6}-9L${x - 9}-2` : `M${x + 9}-16L${x - 6}-9L${x + 9}-2`, null, INK, 4.5);
    if (mood === 'happy') return shape(c, `M${x - 10}-6Q${x}-20 ${x + 10}-6`, null, INK, 4.5);
    if (mood === 'gone') return shape(c, `M${x - 7}-15L${x + 7}-2M${x + 7}-15L${x - 7}-2`, null, INK, 4.5);
    c.beginPath(); c.ellipse(x, -8, 11, 12, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); circle(c, x, mood === 'talk' ? -11 : -3, 5, INK);
  };
  eye(-19); if (who.patch) { shape(c, 'M-44-30L46-14', null, INK, 4); shape(c, 'M6-20H33Q34 6 19 6T6-20Z', INK, INK, 2); } else eye(19);
  if (who.glasses) { for (const x of [-19, 19]) circle(c, x, -8, 16, null, '#e2b04a', 4); shape(c, 'M-4-10H4', null, '#e2b04a', 4); }
  const up = mood === 'ow' ? 5 : mood === 'talk' ? -5 : 0, b = mix(hair, 0.8); shape(c, `M-31${-25 - up}L-9${-25 + up}M31${-25 - up}L9${-25 + up}`, null, b, 6);
  c.beginPath(); c.ellipse(0, 9, 8, 9, 0, 0, TAU); c.fillStyle = mix(skin, 0.9); c.fill(); c.strokeStyle = dark; c.lineWidth = 3; c.stroke();
  const beardy = who.beard === 'moustache' || who.beard === 'goatee'; if (who.beard === 'goatee') shape(c, 'M-10 42Q0 76 10 42Z', hair, INK, 3);
  if (mood === 'ow') { shape(c, 'M-17 24H17Q19 46 0 46T-17 24Z', '#6b1526', INK, 3.5); shape(c, 'M-13 26H13V31H-13Z', '#fff', null); }
  else if (mood === 'talk') { shape(c, 'M-13 25Q0 20 13 25Q14 41 0 42T-13 25Z', '#6b1526', INK, 3.5); shape(c, 'M-7 38Q0 31 7 38Z', '#e8707a', null); }
  else if (mood === 'happy') shape(c, 'M-20 24H20Q16 44 0 44T-20 24Z', '#fff', INK, 3.5);
  else if (mood === 'shh') shape(c, 'M-6 31H6', null, INK, 4.5);
  else if (mood === 'gone') shape(c, 'M-10 34Q0 26 10 34', null, INK, 4);
  else shape(c, 'M-13 31Q-6 26 0 31T13 31', null, INK, 4);
  if (beardy) shape(c, 'M0 18Q-12 14-28 24Q-16 32 0 24Q16 32 28 24Q12 14 0 18Z', hair, INK, 3);
  if (who.hat === 'bandana') { shape(c, 'M-50-14Q-50-58 0-58T50-14Q0-34-50-14Z', who.hatC, INK, 4); shape(c, 'M46-22Q66-30 70-14Q58-12 48-16Z', who.hatC, INK, 3.5); for (const [x, y] of [[-24, -40], [4, -47], [28, -37]]) circle(c, x, y, 3.5, '#fbf3dd'); }
  if (who.hat === 'cook') { shape(c, 'M-40-30Q-64-44-46-60Q-38-76-16-68Q0-80 18-68Q40-76 48-58Q60-42 40-30Z', '#fffaf0', INK, 4); shape(c, 'M-42-36Q0-48 42-36V-22Q0-34-42-22Z', '#fffaf0', INK, 4); }
  if (who.hat === 'tricorn') { shape(c, 'M-34-32Q-30-72 0-72T34-32Z', '#22283a', INK, 4); shape(c, 'M-70-34Q-34-22 0-40Q34-22 70-34Q46-14 0-22Q-46-14-70-34Z', '#22283a', INK, 4); shape(c, 'M-62-33Q-32-20 0-35Q32-20 62-33', null, '#e2b04a', 3.5); circle(c, 0, -52, 7, '#e2b04a', INK, 2.5); }
  if (who.hat === 'cap') { shape(c, 'M-46-20Q-48-62 0-62T46-20Z', '#27405c', INK, 4); shape(c, 'M-50-26Q0-44 50-26V-12Q0-30-50-12Z', '#1c2f45', INK, 4); }
}

/* ---------- what comes out of them: 48 by 48, middle at 24,24 ---------- */
export function thing(c, kind, flip) {
  c.translate(24, 24); const r = THINGS[kind].r;
  if (kind === 'splinter') { c.rotate(-0.7); shape(c, 'M-19 2L-8-4L16-3L20 0L8 4L-10 5Z', '#e0a75c', INK, 2.5); shape(c, 'M-10 1L10 0', null, '#a86d30', 2); }
  if (kind === 'bullet') { circle(c, 0, 0, r, '#8f989d', INK, 3); circle(c, -2.5, -3, 2.6, '#e6ecee'); }
  if (kind === 'coin') { circle(c, 0, 0, r, '#f0bb3d', INK, 3); circle(c, 0, 0, r - 4, null, '#a8751a', 2); shape(c, 'M0-3V3M-3 0H3', null, '#a8751a', 2.5); }
  if (kind === 'ball') { circle(c, 0, 0, r, '#33363f', INK, 3.5); circle(c, -5, -5, 4, '#8b919c'); }
  if (kind === 'tooth') { shape(c, 'M0 12Q-10 0-11-9Q-4-5 0-9Q4-5 11-9Q10 0 0 12Z', '#fbf7ea', INK, 3); }
  if (kind === 'hook') { shape(c, 'M4-13V4Q4 11-3 11T-10 4V-1', null, INK, 7); shape(c, 'M4-13V4Q4 11-3 11T-10 4V-1', null, '#c9d3d6', 3.5); shape(c, 'M-10-3L-5 2', null, INK, 3); circle(c, 4, -12, 3.5, null, '#c9d3d6', 2.5); }
  if (kind === 'teeth') { shape(c, 'M-13-7Q0-14 13-7V8Q0 13-13 8Z', '#e8707a', INK, 3); shape(c, 'M-10-4Q0-8 10-4V0H-10ZM-10 2H10V5Q0 9-10 5Z', '#fffaf0', INK, 1.8); shape(c, 'M-4-6V6M1-6V6M6-5V6', null, INK, 1.3); }
  if (kind === 'crab') {
    const u = flip ? -5 : 0; for (const q of [-1, 1]) { shape(c, `M${q * 8} 4L${q * 16} 9M${q * 7} 7L${q * 13} 14`, null, INK, 4.5); shape(c, `M${q * 8} 4L${q * 16} 9M${q * 7} 7L${q * 13} 14`, null, '#ef6a35', 2); shape(c, `M${q * 9} ${-2}L${q * 15} ${-8 + u}`, null, INK, 5); circle(c, q * 16, -11 + u, 5.5, '#ef6a35', INK, 2.5); shape(c, `M${q * 16} ${-12 + u}L${q * 18} ${-18 + u}`, null, INK, 3); }
    shape(c, 'M-12 0Q-12-9 0-9T12 0Q12 9 0 9T-12 0Z', '#ef6a35', INK, 3); for (const q of [-1, 1]) { circle(c, q * 4.5, -8, 3.8, '#fff', INK, 2); circle(c, q * 4.5 + 1, -7.5, 1.6, INK); } shape(c, 'M-3 4Q0 2 3 4', null, INK, 2);
  }
}
/* The forceps, tip at 20,14, drawn hanging straight down */
export function tool(c, shut) {
  c.translate(20, 14); const g = shut ? 2 : 6;
  for (const q of [-1, 1]) {
    const d = `M0 0Q${q * (g + 2)} 16 ${q * (g - 1)} 62L${q * -7} 118`; c.save(); if (!shut) c.translate(q * 2.5, 0);
    shape(c, d, null, INK, 8.5); shape(c, d, null, '#c3cfd1', 4.8); shape(c, d, null, '#fff9', 1.5); c.restore();
    circle(c, q * 10, 130, 10, null, INK, 8); circle(c, q * 10, 130, 10, null, '#c3cfd1', 4);
  }
  circle(c, 0, 64, 5, '#e2b04a', INK, 2.5);
}
/* "In" and an arrow, 64 by 64, pointing along angle a */
export const way = (c, a) => { c.translate(32, 32); c.save(); c.rotate(a); shape(c, 'M-12-9H6V-20L29 0L6 20V9H-12Z', '#ffd368', INK, 4); c.restore(); const x = Math.cos(a) * -14, y = Math.sin(a) * -14; c.font = '700 21px Bold,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText('IN', x, y); c.fillStyle = '#fff6e0'; c.fillText('IN', x, y); };
export const shade = (c) => { c.translate(20, 14); c.globalAlpha = 0.3; for (const q of [-1, 1]) { shape(c, `M0 0Q${q * 8} 16 ${q * 5} 62L${q * -7} 118`, null, '#1b0d0a', 8); circle(c, q * 10, 130, 10, null, '#1b0d0a', 7); } };
export const bowl = (c) => { c.translate(44, 24); c.beginPath(); c.ellipse(0, 3, 41, 19, 0, 0, TAU); c.fillStyle = '#0005'; c.fill(); c.beginPath(); c.ellipse(0, 0, 40, 18, 0, 0, TAU); c.fillStyle = '#c3cfd1'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.beginPath(); c.ellipse(0, 1, 31, 12, 0, 0, TAU); c.fillStyle = '#7f9093'; c.fill(); };
export const bottle = (c) => { c.translate(4, 16); shape(c, 'M0-11H38Q48-11 52-5H66V5H52Q48 11 38 11H0Q-2 0 0-11Z', '#2f7a58', INK, 3.5); shape(c, 'M66-5H74V5H66Z', '#c98d4e', INK, 3); shape(c, 'M9-9H32V9H9Z', '#f4e3bf', INK, 2); shape(c, 'M15-4L26 5M26-4L15 5', null, '#a5342c', 3); shape(c, 'M4-7H7', null, '#bfe8d0', 3); };
export const zap = (c) => { c.translate(40, 40); c.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 16 : 36 - (i % 3) * 5, a = i * Math.PI / 10; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffe14d'; c.fill(); c.strokeStyle = '#e02020'; c.lineWidth = 4; c.stroke(); };
export const ghost = (c) => { c.translate(50, 54); c.globalAlpha = 0.9; shape(c, 'M-32 44V-8Q-32-42 0-42T32-8V44L20 34L10 46L0 34L-10 46L-20 34Z', '#eafff6', '#2a5f58', 4); c.globalAlpha = 1; circle(c, -11, -8, 5, INK); circle(c, 11, -8, 5, INK); shape(c, 'M-8 12Q0 5 8 12', null, INK, 4); c.beginPath(); c.ellipse(0, -48, 17, 4, 0, 0, TAU); c.strokeStyle = '#f0bb3d'; c.lineWidth = 4; c.stroke(); };
/* Hanging lantern: 60 by 130, hook at 30,0 */
export const lamp = (c) => { c.translate(30, 0); shape(c, 'M0-4V62', null, INK, 5); shape(c, 'M0-4V62', null, '#8a5a3c', 2); const g = c.createRadialGradient(0, 94, 2, 0, 94, 30); g.addColorStop(0, '#ffe9a0aa'); g.addColorStop(1, '#ffb84000'); c.fillStyle = g; c.fillRect(-30, 64, 60, 62); shape(c, 'M-12 76H12L15 110H-15Z', '#ffcf5e', INK, 3.5); shape(c, 'M0 84Q8 95 5 101Q0 107-5 101Q-8 95 0 84Z', '#fff6d8', null); shape(c, 'M-14 76Q0 54 14 76ZM-18 110H18V118H-18Z', '#b0702c', INK, 3.5); };
/* Darkness with a hole of light in the middle; small, and stretched over the room */
export function dark(el) { el.width = el.height = 512; const c = el.getContext("2d"), g = c.createRadialGradient(256, 256, 8, 256, 256, 128); g.addColorStop(0, 'rgba(255,180,80,.05)'); g.addColorStop(0.13, 'rgba(60,20,10,.06)'); g.addColorStop(0.26, 'rgba(18,8,16,.86)'); g.addColorStop(0.5, 'rgba(12,6,14,.95)'); g.addColorStop(1, 'rgba(12,6,14,.95)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); }
