/* Showdown: the rivals, up close and in the street, the people watching, and your own gun. */
const RIVALS = [
  { name: 'Amos Pike', hat: 'flat', hatC: '#5b4630', coat: 'vest', coatC: '#4a3b2c', shirt: '#a08a68', legs: '#4b4438', scarf: '#8a7a5a', skin: '#c08a62', hair: '#6b4a2c', beard: 'stubble', eye: '#6d7f58' },
  { name: 'Silas Crowe', hat: 'tall', hatC: '#2b2522', coat: 'duster', coatC: '#5e4d3a', shirt: '#6d6a62', legs: '#35302b', scarf: '#7c2a20', skin: '#b98262', hair: '#2a211c', beard: 'mous', eye: '#5f7d8c' },
  { name: 'Ruth Calloway', hat: 'flat', hatC: '#6d4a2c', coat: 'duster', coatC: '#4b2f27', shirt: '#cdbb98', legs: '#3c3430', scarf: '#39525a', skin: '#c89472', hair: '#7a3b1e', beard: '', long: 1, eye: '#4d7a5c' },
  { name: 'Ezra Boone', hat: 'slouch', hatC: '#6a5a45', coat: 'poncho', coatC: '#6e5636', shirt: '#8a7a60', legs: '#463d33', scarf: '#6e5636', skin: '#a96f4c', hair: '#a59a8a', beard: 'full', eye: '#6b5636' },
  { name: 'Deacon Vance', hat: 'round', hatC: '#17161a', coat: 'suit', coatC: '#1f1f25', shirt: '#d8d0c0', legs: '#1c1b20', scarf: '#121115', skin: '#c7a083', hair: '#1a1718', beard: 'goatee', eye: '#7f97a8' },
  { name: 'Josiah Hale', hat: 'tall', hatC: '#4a3527', coat: 'duster', coatC: '#39424a', shirt: '#7c5a40', legs: '#2f2c2e', scarf: '#b08a4a', skin: '#6f4530', hair: '#17110e', beard: 'mous', eye: '#5a3a22' },
  { name: 'Cole Maddox', hat: 'slouch', hatC: '#332a22', coat: 'duster', coatC: '#6c2c20', shirt: '#4c463f', legs: '#2e2925', scarf: '#2a2522', skin: '#bd8763', hair: '#3b2a1e', beard: 'mask', eye: '#8a9a6a' },
  { name: 'Mercy Dunn', hat: 'round', hatC: '#29221f', coat: 'suit', coatC: '#4a2330', shirt: '#c8b89a', legs: '#2a2226', scarf: '#1d1a1c', skin: '#8f5d42', hair: '#120e0d', beard: '', long: 1, eye: '#4a3020' },
  { name: 'Old Tom Garrick', hat: 'flat', hatC: '#8a7a62', coat: 'vest', coatC: '#38322c', shirt: '#7a2f24', legs: '#4a4a4c', scarf: '#c0b090', skin: '#c79678', hair: '#d8d2c6', beard: 'full', eye: '#7fa0b4' },
  { name: 'Isaac Thorne', hat: 'tall', hatC: '#1c1a1b', coat: 'duster', coatC: '#24211f', shirt: '#54504a', legs: '#1f1c1b', scarf: '#5a5148', skin: '#b58566', hair: '#4d4640', beard: 'stubble', patch: 1, eye: '#8aa0a8' },
  { name: 'Vera Slade', hat: 'flat', hatC: '#15130f', coat: 'poncho', coatC: '#2c3a38', shirt: '#4a3a2c', legs: '#241f1c', scarf: '#a8402a', skin: '#d0a184', hair: '#c49a58', beard: '', long: 1, eye: '#5a8494' },
  { name: 'The Undertaker', hat: 'pipe', hatC: '#0f0e10', coat: 'suit', coatC: '#141317', shirt: '#b8b2a6', legs: '#111013', scarf: '#0c0b0d', skin: '#c9b49c', hair: '#8d8880', beard: 'mous', eye: '#a8b8bc' },
];
/* Past the last one they come back, one by one, faster than before */
const rivalOf = (level) => RIVALS[(level - 1) % RIVALS.length];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const dim = (a, k) => hex(rgb(a).map((v) => v * k));
const fill = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const line = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const oval = (g, c, x, y, a, b, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- the rival in the street, in centimetres, feet at 0,0 ---------- */
/* p.aim 0 to 1 raises the gun, p.fall 0 to 1 goes down, p.twitch moves the fingers */
function drawRival(g, L, light, p) {
  const { aim = 0, fall = 0, twitch = 0 } = p, coat = L.coatC, dark = dim(coat, 0.6), long = L.coat === 'duster' || L.coat === 'suit';
  g.save();
  if (fall) { // the knees give first, then the whole body goes over
    const k = Math.min(1, fall / 0.4), o = Math.max(0, (fall - 0.3) / 0.7);
    g.translate(o * 18, -o * 13);
    g.rotate(o * o * 1.5);
    g.scale(1, 1 - 0.14 * k * (1 - o));
  }
  if (long) fill(g, dim(coat, 0.42), 'M-25-150Q-32-90-41-26L41-26Q32-90 25-150Z');
  if (L.long) fill(g, L.hair, 'M-13-172Q-20-150-16-132L16-132Q20-150 13-172Z');
  // legs and boots
  const leg = L.legs, boot = '#2a1c14';
  fill(g, leg, 'M-19-96L-30-20L-14-20L-2-78L-1-96Z');
  fill(g, dim(leg, 0.75), 'M19-96L30-20L14-20L2-78L1-96Z');
  fill(g, boot, 'M-31-34L-13-34L-13-6Q-14 1-22 1L-35 1Q-37-4-31-8Z');
  fill(g, dim(boot, 0.8), 'M31-34L13-34L13-6Q14 1 22 1L35 1Q37-4 31-8Z');
  line(g, '#c8b98a', 1.2, 'M-33-6l-3 1M33-6l3 1');
  // body
  fill(g, L.shirt, 'M-24-150L24-150L21-92L-21-92Z');
  if (L.coat === 'vest' || L.coat === 'suit') {
    fill(g, L.coat === 'suit' ? '#4a3c30' : coat, 'M-22-150L-7-150L0-128L7-150L22-150L20-92L-20-92Z');
    line(g, '#c9a961', 1.1, 'M2-116Q9-108 15-114');
  }
  // gun belt and holster
  line(g, '#3d2415', 6.5, 'M-21-95L21-91');
  line(g, '#c9a24e', 1.6, 'M8-93v0M12-93v0M16-92v0M-8-94v0M-12-94.500v0');
  fill(g, '#d2b266', 'M-4-97h8v7h-8Z');
  fill(g, '#4a2c19', 'M-29-95L-17-95L-19-64L-27-64Z');
  if (aim < 0.15) line(g, '#8a5a32', 4, 'M-24-96L-27-103');
  // coat
  if (long) {
    fill(g, coat, 'M-27-150L-8-150L-13-96Q-20-58-23-24L-45-24Q-36-88-31-138Z');
    fill(g, dark, 'M27-150L8-150L13-96Q20-58 23-24L45-24Q36-88 31-138Z');
    fill(g, dim(coat, 0.8), 'M-10-150L-3-150L-12-118Z');
    fill(g, dim(coat, 0.5), 'M10-150L3-150L12-118Z');
    if (aim < 0.15) line(g, '#8a5a32', 4, 'M-27-97L-30-104');
  }
  // arms: his gun hand is on your left
  const sleeve = L.coat === 'vest' ? L.shirt : coat;
  const el = [lerp(-43, -38, aim), lerp(-119, -122, aim)], ha = [lerp(-37, -15, aim) - twitch, lerp(-93, -139, aim)];
  line(g, dim(sleeve, 0.7), 12, 'M25-143L40-118L38-97');
  line(g, L.skin, 7, 'M38-91l-1 4');
  line(g, L.skin, 2.4, 'M35-86l-1 6M38-85v6M41-86l1 5');
  if (L.coat !== 'poncho' || aim) {
    line(g, sleeve, 13, `M-25-143L${el}L${lerp(el[0], ha[0], 0.75)} ${lerp(el[1], ha[1], 0.75)}`);
  } else line(g, L.shirt, 10, `M${el}L${lerp(el[0], ha[0], 0.7)} ${lerp(el[1], ha[1], 0.7)}`);
  if (L.coat === 'poncho') {
    const lift = aim * 26;
    fill(g, coat, `M-10-154Q-32-150-46-${108 + lift}L-30-${100 + lift}L0-84L30-100L46-108Q32-150 10-154Z`);
    line(g, dim(coat, 1.5), 3, `M-41-${116 + lift * 0.9}L0-94L41-116`);
    line(g, dark, 2, 'M-34-128L0-108L34-128');
  }
  oval(g, L.skin, ha[0], ha[1], 5.4, 5);
  if (aim < 0.5) line(g, L.skin, 2.5, `M${ha[0] - 3} ${ha[1] + 2}l${-3 - twitch} 7M${ha[0]} ${ha[1] + 3}l${-1 - twitch} 8M${ha[0] + 3} ${ha[1] + 2}l1 7`);
  if (aim > 0.15) { // looking down the barrel
    const [x, y] = [ha[0], ha[1] - 5];
    line(g, '#6b4326', 4.500, `M${x} ${y + 4}l-1 7`);
    oval(g, '#33353a', x, y - 1, 5.4, 5.4);
    oval(g, '#6d7178', x, y - 4, 3.3, 3.3);
    oval(g, '#050505', x, y - 4, 1.7, 1.7);
  }
  // neck, head
  fill(g, dim(L.skin, 0.7), 'M-6-160H6V-146H-6Z');
  oval(g, L.skin, 0, -166, 10.500, 13.500);
  fill(g, dim(L.skin, 0.72), 'M2-178Q12-172 10-162Q7-153 2-152.500Z');
  if (L.beard === 'full') fill(g, L.hair, 'M-10.500-166Q-12-148 0-142Q12-148 10.500-166Q5-160 0-161Q-5-160-10.500-166Z');
  if (L.beard === 'goatee') fill(g, L.hair, 'M-4-158H4L2-149H-2Z');
  if (L.beard === 'mous' || L.beard === 'goatee') fill(g, L.hair, 'M0-162Q-7-162-8-154Q-3-158 0-159Q3-158 8-154Q7-162 0-162Z');
  if (L.beard === 'stubble') { g.globalAlpha = 0.45; fill(g, L.hair, 'M-10-163Q-9-152 0-152Q9-152 10-163Q0-157-10-163Z'); g.globalAlpha = 1; }
  if (!/full|mous|mask|goatee/.test(L.beard)) line(g, dim(L.skin, 0.5), 1.1, 'M-3-158.500H3');
  fill(g, L.scarf, L.beard === 'mask' ? 'M-11-166Q0-161 11-166L9-150L0-138L-9-150Z' : 'M-11-154Q0-147 11-154L10-147L2-143L0-134L-3-143L-10-147Z');
  if (L.coat === 'suit') fill(g, L.scarf, 'M-6-150L0-147L6-150L6-143L0-146L-6-143Z');
  oval(g, '#120b08', -4, -168.500, 1.9, 1.1); oval(g, '#120b08', 4, -168.500, 1.9, 1.1);
  if (L.patch) { oval(g, '#0c0908', 4, -168.500, 3.6, 3.2); line(g, '#0c0908', 1, 'M-10-174L10-166'); }
  // hat: it comes off when he goes down
  g.save();
  if (fall > 0.3) { const o = (fall - 0.3) / 0.7; g.translate(14 * o, -20 * Math.sin(o * 3.1)); g.rotate(o * 0.5); }
  g.globalAlpha = 0.45; fill(g, '#0a0604', 'M-11-178H11V-169Q0-165-11-169Z'); g.globalAlpha = 1;
  hat(g, L);
  g.restore();
  g.restore();
  // low sun from behind: a warm edge on the left, shade on the right
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const s = g.createLinearGradient(-46, 0, 46, 0);
  s.addColorStop(0, light.rim); s.addColorStop(0.3, 'transparent'); s.addColorStop(0.55, 'transparent'); s.addColorStop(1, light.shade);
  if (!fall) { g.fillStyle = s; g.fillRect(-300, -260, 600, 300); }
  g.fillStyle = light.veil; g.fillRect(-300, -260, 600, 400);
  g.restore();
}
function hat(g, L) {
  const c = L.hatC, d = dim(c, 0.65), band = L.hat === 'pipe' ? '#5a1c18' : dim(c, 0.4);
  const [brim, top] = {
    flat: ['M-27-177Q0-171 27-177Q27-181 0-181Q-27-181-27-177Z', 'M-12-179L-11-192Q0-194 11-192L12-179Z'],
    tall: ['M-28-181Q-20-174 0-174Q20-174 28-181Q20-183 0-182Q-20-183-28-181Z', 'M-12-179Q-14-196-6-198Q0-194 6-198Q14-196 12-179Z'],
    slouch: ['M-27-174Q-14-178 0-175Q14-172 28-179Q16-184 0-182Q-18-183-27-174Z', 'M-12-179Q-13-192-7-195Q2-191 9-195Q13-191 12-179Z'],
    round: ['M-20-177Q0-172 20-177Q22-182 18-181Q0-179-18-181Q-22-182-20-177Z', 'M-12-179Q-13-196 0-196Q13-196 12-179Z'],
    pipe: ['M-19-178Q0-173 19-178Q19-182 0-181Q-19-182-19-178Z', 'M-11-179L-12-208Q0-210 12-208L11-179Z'],
  }[L.hat];
  fill(g, d, brim); fill(g, c, top);
  fill(g, band, 'M-12-179.500Q0-177 12-179.500V-184Q0-181.500-12-184Z');
}
/* ---------- the stare: a rival's eyes, 900 by 300 ---------- */
function drawStare(g, L, pal) {
  const s = g.createLinearGradient(0, 0, 900, 0);
  s.addColorStop(0, pal.sky[2]); s.addColorStop(1, dim(pal.sky[1], 0.55));
  g.fillStyle = s; g.fillRect(0, 0, 900, 300);
  g.globalAlpha = 0.5; fill(g, dim(pal.haze, 0.6), 'M0 300V190L60 190V130L150 130V210L230 210V300ZM900 300V110L800 110V170L700 170V300Z'); g.globalAlpha = 1;
  const k = L.skin, d1 = dim(k, 0.78), d2 = dim(k, 0.55), d3 = dim(k, 0.33), ink = '#140b07';
  // hair, collar, face
  if (L.long) fill(g, L.hair, 'M232 60Q190 190 215 300H685Q710 190 668 60Z');
  else fill(g, dim(L.hair, 0.8), 'M246 60Q238 150 250 215L290 215V60ZM654 60Q662 150 650 215L610 215V60Z');
  fill(g, k, 'M258 40Q246 150 268 226Q284 280 300 300H600Q616 280 632 226Q654 150 642 40Z');
  fill(g, d1, 'M470 40H642Q654 150 632 226Q616 280 600 300H500Q520 240 478 200Z');
  fill(g, d2, 'M590 60H642Q654 150 632 226Q616 280 600 300H566Q612 230 590 60Z');
  // cheekbones and hollows
  g.globalAlpha = 0.55;
  fill(g, d2, 'M276 236Q330 226 372 258Q340 262 322 300H300Q284 280 276 236Z');
  fill(g, d3, 'M624 236Q570 226 528 258Q560 262 578 300H600Q616 280 624 236Z');
  g.globalAlpha = 1;
  // nose
  fill(g, d1, 'M446 150Q470 160 474 210Q500 250 488 272Q470 292 446 288Z');
  fill(g, d2, 'M470 176Q474 220 496 246Q504 268 486 278Q474 262 470 176Z');
  fill(g, mix(k, '#ffe2b8', 0.35), 'M436 150Q444 200 438 244Q430 262 440 268Q450 262 450 240Q452 190 448 150Z');
  fill(g, d3, 'M412 274Q424 266 434 280Q424 288 412 274ZM466 280Q478 266 490 274Q480 288 466 280Z');
  line(g, d2, 4, 'M404 262Q398 280 412 288');
  // eyes, narrowed against the sun
  for (const [x, m] of [[362, 1], [538, -1]]) {
    g.save(); g.translate(x, 168); g.scale(m, 1);
    if (m < 0 && L.patch) {
      g.restore();
      line(g, '#0d0907', 9, 'M250 90L660 176');
      fill(g, '#15100d', 'M482 140Q538 120 594 142Q596 200 540 214Q484 202 482 140Z');
      line(g, '#3a2a20', 3, 'M490 146Q538 128 586 147Q588 194 540 206Q492 196 490 146Z');
      continue;
    }
    g.globalAlpha = 0.6; fill(g, m > 0 ? d2 : d3, 'M-62-14Q0-44 60-6Q58 22 0 26Q-54 24-62-14Z'); g.globalAlpha = 1;
    const eye = new Path2D('M-46 4Q-20-13 12-11Q34-8 48 8Q22 17-6 16Q-30 15-46 4Z');
    g.save(); g.clip(eye);
    g.fillStyle = m > 0 ? '#e9dcc4' : '#b9a88f'; g.fillRect(-60, -30, 120, 60);
    oval(g, dim(L.eye, 0.5), 2, 0, 17, 17); oval(g, L.eye, 2, 0, 14, 14); oval(g, '#050303', 2, 0, 6.500, 6.500); oval(g, '#fff6df', -3, -4, 2.6, 2.6);
    g.globalAlpha = 0.5; fill(g, ink, 'M-60-30H60V-4Q0-12-60 2Z');
    g.restore(); g.globalAlpha = 1;
    line(g, ink, L.long ? 7 : 5, 'M-47 4Q-20-14 12-12Q34-9 49 8');
    line(g, d3, 2.500, 'M-42 9Q-10 21 30 14M-50-6Q-18-24 24-18');
    line(g, d2, 2.500, 'M-36 26Q-4 36 30 26M-60 2L-82-6M-60 8L-84 10M-58 14L-78 24');
    fill(g, L.hair, L.long ? 'M-58-24Q-20-46 46-22Q-10-34-58-24Z' : 'M-60-22Q-26-50 30-34Q52-26 56-12Q20-24-14-27Q-40-28-60-22Z');
    g.restore();
  }
  line(g, d3, 3, 'M440 146Q436 130 442 118M462 146Q466 130 460 118');
  // whatever is on the lower half of the face
  if (L.beard === 'mask') { fill(g, L.scarf, 'M256 222Q360 246 440 236Q540 246 644 222L630 300H270Z'); line(g, dim(L.scarf, 1.8), 4, 'M262 236Q360 258 440 248Q540 258 638 236'); line(g, dim(L.scarf, 0.5), 3, 'M330 262Q380 280 400 300M560 262Q520 280 506 300'); }
  if (L.beard === 'full') fill(g, L.hair, 'M256 190Q270 262 330 270Q400 280 446 292Q500 280 566 270Q628 262 644 190L632 300H268Z');
  if (/mous|full|goatee/.test(L.beard)) { fill(g, dim(L.hair, 0.8), 'M446 290Q390 276 340 300H560Q506 276 446 290Z'); line(g, dim(L.hair, 1.3), 2.500, 'M430 293L396 300M410 290L372 300'); }
  if (L.beard === 'stubble') { const r = seeded(5); g.fillStyle = L.hair; g.globalAlpha = 0.6; for (let i = 0; i < 520; i++) { const x = 272 + r() * 356, y = 246 + r() * 54; if (Math.abs(x - 450) > 60 || y > 290) g.fillRect(x, y, 2, 4); } g.globalAlpha = 1; }
  if (L.scarf && L.name === 'Isaac Thorne') line(g, mix(k, '#ffd9c0', 0.4), 4, 'M330 210L352 262');
  // hat and the shadow under it
  const sh = g.createLinearGradient(0, 60, 0, 190);
  sh.addColorStop(0, 'rgba(10,5,3,.85)'); sh.addColorStop(1, 'rgba(10,5,3,0)');
  g.fillStyle = sh; g.save(); g.clip(new Path2D('M258 40Q246 150 268 226H632Q654 150 642 40Z')); g.fillRect(200, 40, 500, 160); g.restore();
  const wide = { round: 'M196 70Q450 128 704 70L690 0H210Z', pipe: 'M200 66Q450 120 700 66L690 0H210Z', slouch: 'M60 128Q240 84 450 100Q660 116 850 40L700 0H200Z' }[L.hat] || 'M50 74Q450 142 850 74Q700 30 660 0H240Q200 30 50 74Z';
  fill(g, dim(L.hatC, 0.55), wide);
  g.save(); g.clip(new Path2D(wide)); g.globalAlpha = 0.9; fill(g, L.hatC, 'M0 0H900V60Q450 112 0 60Z'); fill(g, dim(L.hatC, 0.4), 'M236 0H664V34Q450 70 236 34Z'); g.restore(); g.globalAlpha = 1;
  // light from the left
  const l = g.createLinearGradient(220, 0, 700, 0);
  l.addColorStop(0, pal.light.rim); l.addColorStop(0.35, 'transparent'); l.addColorStop(1, 'rgba(8,4,6,.55)');
  g.fillStyle = l; g.fillRect(0, 0, 900, 300);
}
/* ---------- someone in the crowd: x,y is where they stand, u is pixels in a metre ---------- */
function drawWatcher(g, x, y, u, r, pal, z) {
  const pick = (a) => a[Math.floor(r() * a.length)], fog = (c, k = 1) => mix(dim(c, k * pal.lum), pal.haze, Math.min(0.55, z / 90));
  const kind = pick('mmmmwwwbc'.split('')), tall = kind === 'c' ? 0.68 : 0.92 + r() * 0.13;
  const top = pick(['#6b4a35', '#3e4a52', '#7a3a2c', '#4a3d30', '#8a7650', '#2e2a2c', '#5a5c48']), low = pick(['#3a3230', '#4c4238', '#2f3338', '#5a4a38']);
  const skin = pick(['#c89a78', '#b07c5a', '#8a5a40', '#6a4330', '#d4aa8a']), lid = pick(['#4a3626', '#2a2422', '#7a6446', '#5c5246']);
  g.save(); g.translate(x, y); g.scale((u * tall) / 100, (u * tall) / 100);
  g.globalAlpha = 0.35; oval(g, '#120a06', 8, 0, 30, 5); g.globalAlpha = 1;
  if (kind === 'w') {
    fill(g, fog(top), 'M-15-142Q0-150 15-142L11-100Q26-50 29 0H-29Q-26-50-11-100Z');
    fill(g, fog(top, 0.65), 'M4-146L15-142L11-100Q26-50 29 0H6Z');
    line(g, fog(top, 0.85), 8, 'M-15-136L-20-112L-4-100M15-136L20-112L4-100');
    oval(g, fog(skin), 0, -156, 9, 11);
    fill(g, fog(lid), 'M-13-150Q-16-174 0-174Q16-174 13-150Q9-166 0-166Q-9-166-13-150Z');
  } else {
    fill(g, fog(low), 'M-15-92H15L17 0H3L0-70L-3 0H-17Z');
    fill(g, fog(top), 'M-20-144Q0-152 20-144L17-84H-17Z');
    fill(g, fog(top, 0.62), 'M4-148L20-144L17-84H4Z');
    if (r() < 0.5) line(g, fog(top, 0.8), 9, 'M-20-138L-25-112L-20-88M20-138L25-112L20-88');
    else line(g, fog(top, 0.8), 9, 'M-20-138L-23-116L6-112M20-138L23-114L-4-118');
    oval(g, fog(skin), 0, -158, 9, 12);
    fill(g, fog(skin, 0.65), 'M3-169Q10-164 8-152L3-146Z');
    if (kind === 'b') fill(g, fog(lid), 'M-15-163Q0-159 15-163L11-166Q12-181 0-181Q-12-181-11-166Z');
    else fill(g, fog(lid), 'M-22-164Q0-158 22-164Q10-168 10-168L8-182Q0-178-8-182L-10-168Q-10-168-22-164Z');
  }
  line(g, pal.light.edge, 1.8, kind === 'w' ? 'M-15-142L-11-100Q-26-50-29-4' : 'M-20-143L-18-88');
  g.restore();
}
/* ---------- your gun, up and pointing at him, 300 by 300 ---------- */
function drawGun(g, pal) {
  const sk = '#a8714e', edge = pal.light.edge;
  fill(g, '#33261d', 'M170 218L236 190Q300 250 320 340H190Z');
  fill(g, '#241a14', 'M214 200L236 190Q300 250 320 340H262Q246 260 214 200Z');
  fill(g, '#b7a88c', 'M160 222L230 184L240 200L172 240Z');
  // barrel, sight, frame, cylinder
  fill(g, '#2f3237', 'M104 58Q112 52 120 58L130 132H98Z');
  fill(g, '#5b6068', 'M104 58Q107 55 111 55L112 132H98Z');
  fill(g, '#1a1b1e', 'M109 44H115L117 62H107Z');
  fill(g, '#3d4046', 'M84 122Q114 108 146 122L150 166Q116 182 80 166Z');
  fill(g, '#747982', 'M86 124Q92 118 99 117L97 172Q88 170 80 166Z');
  line(g, '#17181a', 3, 'M106 118V174M124 118V174M140 122V168');
  fill(g, '#2a2c31', 'M96 160H136L140 206H94Z');
  fill(g, '#4c5058', 'M96 160H106L104 206H94Z');
  fill(g, '#6b7078', 'M108 148Q115 142 123 148L125 172L132 178L100 178L107 172Z');
  fill(g, '#141517', 'M112 146h7v8h-7Z');
  // grip and fist
  fill(g, '#6a3f22', 'M98 200H138L152 262Q130 274 108 262Z');
  fill(g, sk, 'M132 192Q168 186 186 208Q192 236 170 250L120 268Q92 268 90 250Q88 210 100 200Q112 214 136 210Z');
  line(g, dim(sk, 1.08), 15, 'M98 214Q92 222 104 226L132 228M98 232Q94 240 106 243L134 244M102 250Q100 256 112 258L136 258');
  line(g, dim(sk, 0.5), 2, 'M96 222Q112 236 136 236M96 240Q112 252 138 251');
  line(g, sk, 14, 'M150 204Q136 186 128 184');
  line(g, edge, 2.500, 'M103 58L97 118M84 124L80 164M92 206Q86 226 91 252');
}
