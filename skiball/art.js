/* Skiball art. The machine is drawn in real perspective into "scene units" 400 wide, on canvas.
   Art.machine draws everything that stands still, once per round. Art.live draws only what moves. */
const Art = (() => {
  const E = Engine, INK = '#12303d', COS = Math.cos(28 * Math.PI / 180), SIN = Math.sin(28 * Math.PI / 180);
  const CORAL = '#f2543d', DEEP = '#b9322a', GOLD = '#ffc533', CREAM = '#fff4dc', SEA = '#0f7f94';
  const TOPY = 56, FLOOR = 684;                      // the slice of the scene that has to fit the window
  // x right, y up, z away from the player -> [screen x, screen y, size of one unit]
  const project = (x, y, z) => { const dz = z + 95, dy = y - 120, d = dz * COS - dy * SIN; return [200 + 560 * x / d, 396 - 560 * (dz * SIN + dy * COS) / d, 560 / d]; };
  const face = (x, v, up) => project(...E.onBoard(x, v, up));
  const poly = (c, pts, fill, line = 3) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } };
  const boxOf = (x0, x1, y0, y1, z0, z1) => ({ top: [project(x0, y1, z0), project(x1, y1, z0), project(x1, y1, z1), project(x0, y1, z1)], front: [project(x0, y0, z0), project(x1, y0, z0), project(x1, y1, z0), project(x0, y1, z0)], left: [project(x0, y0, z0), project(x0, y0, z1), project(x0, y1, z1), project(x0, y1, z0)], right: [project(x1, y0, z0), project(x1, y0, z1), project(x1, y1, z1), project(x1, y1, z0)] });
  const arc = (o, R, up, a = 0, b = 360) => Array.from({ length: 61 }, (_, i) => { const t = (a + (b - a) * i / 60) * Math.PI / 180; return face(o.x + Math.cos(t) * R, o.v + Math.sin(t) * R, up); });
  const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };

  function wall(c, o, R, color, a, b) {              // a round wall standing on the board
    c.lineCap = c.lineJoin = 'round';
    for (const [up, w, s] of [[0, 9, INK], [1.5, 8.5, INK], [3, 8.5, INK], [1, 4, DEEP], [2, 4, DEEP], [3, 4.5, color]]) { trace(c, arc(o, R, up, a, b)); c.lineWidth = w; c.strokeStyle = s; c.stroke(); }
  }
  function hole(c, o, r, text, gold) {
    poly(c, arc(o, r, 0), '#0a1c25', 2.5); trace(c, arc({ x: o.x, v: o.v - .9 }, r - 1.2, 0, 190, 350)); c.lineWidth = 2; c.strokeStyle = '#2f5566'; c.stroke();
    const [x, y, k] = face(o.x, o.v, 0); c.font = `${(text > 99 ? 6.6 : 8) * k * (r / 7.5)}px DISP`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = gold ? GOLD : CREAM; c.fillText(text, x - .5, y + 1);
  }
  function cup(c, x, top) {                          // the top hole, gold so it is easy to find
    const o = { x, v: top.v }; poly(c, arc(o, top.rim + 2.6, 0), '#fff', 2.5); poly(c, arc(o, top.rim, 0), GOLD, 0); hole(c, o, top.rim - 2, top.pts, true); wall(c, o, top.rim, GOLD);
  }

  function seaside(c, L, T, W, H) {
    const R = L + W, B = T + H, shore = 366, horizon = 150;
    let g = c.createLinearGradient(0, Math.min(T, -60), 0, horizon); g.addColorStop(0, '#2bb3d6'); g.addColorStop(1, '#ffe3b0'); c.fillStyle = g; c.fillRect(L, T, W, horizon - T + 1);
    const wide = W > 520, sx = wide ? 640 : 352, sy = wide ? 62 : 70;
    c.fillStyle = '#fff6cf66'; c.beginPath(); c.arc(sx, sy, 50, 0, 7); c.fill(); c.fillStyle = '#fff6cf'; c.beginPath(); c.arc(sx, sy, 34, 0, 7); c.fill();
    c.fillStyle = '#ffffffd9'; for (const [x, y, s] of [[40, 34, .8], [-170, 60, 1.3], [560, 10, 1.2], [860, 76, 1], [-420, 20, 1], [330, -50, 1], [90, -110, 1.2]]) { c.beginPath(); for (const [a, b, r] of [[0, 0, 22], [24, -10, 26], [52, 0, 20], [26, 6, 22]]) { c.moveTo(x + a * s + r * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, 7); } c.fill(); }
    g = c.createLinearGradient(0, horizon, 0, shore); g.addColorStop(0, '#1a93ad'); g.addColorStop(1, '#3fd0c9'); c.fillStyle = g; c.fillRect(L, horizon, W, shore - horizon);
    c.strokeStyle = '#ffffff99'; c.lineCap = 'round';
    for (let i = 0; i < W / 9; i++) { const q = (i * 37 % 97) / 97, y = horizon + 8 + q * q * (shore - horizon - 26), x = L + (i * 131.7) % W, w = 8 + q * 26; c.lineWidth = 1.2 + q * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 4 * q - 1, x + w, y); c.stroke(); }
    const boat = (x, y, s, col) => { c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = INK; for (const [d, f] of [['M0 0V-62L34-10H0', '#fff'], ['M-5-4V-52L-28-8Z', col], ['M-34 0H38L26 16H-22Z', DEEP]]) { const p = new Path2D(d); c.fillStyle = f; c.fill(p); c.stroke(p); } c.restore(); };
    boat(24, 176, .55, GOLD); if (wide) { boat(-300, 214, 1.1, CORAL); boat(700, 190, .8, GOLD); }
    // the boardwalk
    c.fillStyle = '#d99a5b'; c.fillRect(L, shore, W, B - shore);
    c.strokeStyle = '#8a532c'; for (let i = 0, y = shore; y < B; i++, y += 9 + i * 3.4) { c.lineWidth = 1 + i * .22; c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke(); for (let x = L - (i * 83 % 170); x < R; x += 190 + i * 16) { c.beginPath(); c.moveTo(x, y); c.lineTo(200 + (x - 200) * 1.05, y + 9 + i * 3.4); c.stroke(); } }
    // railing
    c.lineCap = 'butt'; for (let x = 200 - Math.ceil((200 - L) / 58) * 58; x < R + 20; x += 58) { c.fillStyle = INK; c.fillRect(x - 6, shore - 62, 12, 72); c.fillStyle = CREAM; c.fillRect(x - 3.5, shore - 59.5, 7, 67); }
    for (const y of [shore - 64, shore - 32]) { c.fillStyle = INK; c.fillRect(L, y - 2.5, W, 13); c.fillStyle = CREAM; c.fillRect(L, y, W, 8); }
    if (wide) { stand(c, -140, 480, CORAL, 'Ice cream'); stand(c, 545, 480, SEA, 'Prizes'); }
  }
  function stand(c, x, y, color, name) {             // a little striped stall, on wide screens
    c.lineWidth = 3.5; c.strokeStyle = INK; c.lineJoin = 'round';
    const box = (a, b, w, h, f) => { c.fillStyle = f; c.beginPath(); c.rect(x + a, y + b, w, h); c.fill(); c.stroke(); };
    box(-74, -210, 148, 210, '#2c4a57'); box(-80, -96, 160, 96, CREAM); for (let i = 0; i < 5; i++) { c.fillStyle = color; c.fillRect(x - 70 + i * 30, y - 80, 16, 78); } box(-90, -104, 180, 15, '#e8b26f');
    if (color == SEA) for (let i = 0; i < 4; i++) { const px = x - 51 + i * 34; c.fillStyle = [GOLD, CORAL, '#8fd3e0', '#f6a6b8'][i]; c.beginPath(); c.arc(px, y - 122, 15, 0, 7); c.moveTo(px - 4, y - 139); c.arc(px - 10, y - 139, 6, 0, 7); c.moveTo(px + 16, y - 139); c.arc(px + 10, y - 139, 6, 0, 7); c.stroke(); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(px - 5, y - 124, 2.2, 0, 7); c.arc(px + 5, y - 124, 2.2, 0, 7); c.fill(); }
    else for (let i = 0; i < 4; i++) { const px = x - 51 + i * 34; c.fillStyle = '#e8b26f'; c.beginPath(); c.moveTo(px - 10, y - 130); c.lineTo(px + 10, y - 130); c.lineTo(px, y - 105); c.closePath(); c.fill(); c.stroke(); c.fillStyle = ['#ffc9d4', CREAM, '#b8ecd2', '#c98a5a'][i]; c.beginPath(); c.arc(px, y - 137, 12, 0, 7); c.fill(); c.stroke(); }
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? CREAM : color; c.beginPath(); c.moveTo(x - 72 + i * 24, y - 234); c.lineTo(x - 48 + i * 24, y - 234); c.lineTo(x - 64 + i * 32, y - 188); c.arc(x - 80 + i * 32, y - 188, 16, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); }
    c.font = '21px DISP'; c.textAlign = 'center'; c.textBaseline = 'middle'; box(-62, -272, 124, 36, CREAM); c.fillStyle = color == SEA ? SEA : DEEP; c.fillText(name, x, y - 253);
  }

  // what never moves. box is the visible part of the scene: left, top, width, height
  function machine(c, r, [L, T, W, H]) {
    seaside(c, L, T, W, H);
    const { LANE, RAMP, LIP, BOARD, TOP } = E, near = -40;
    c.fillStyle = '#12303d40'; poly(c, [project(-74, -40, near), project(74, -40, near), project(74, -40, 200), project(-74, -40, 200)], '#12303d40', 0);
    // back net, then the cabinet around the board
    const a = face(-BOARD - 5, TOP, 0), b = face(BOARD + 5, TOP, 0), peak = a[1] - 28;
    poly(c, [[a[0], a[1]], [a[0], peak], [b[0], peak], [b[0], b[1]]], '#0b4a59');
    c.strokeStyle = '#ffffff50'; c.lineWidth = 1.2; c.beginPath(); for (let x = a[0]; x < b[0]; x += 11) { c.moveTo(x, peak); c.lineTo(Math.min(x + 22, b[0]), a[1]); c.moveTo(Math.min(x + 22, b[0]), peak); c.lineTo(x, a[1]); } c.stroke();
    for (const s of [-1, 1]) poly(c, [face(s * BOARD, -8, 0), face(s * (BOARD + 7), -8, 6), face(s * (BOARD + 7), TOP, 6), face(s * BOARD, TOP, 0)], CORAL);
    poly(c, [face(-BOARD, -8, 0), face(BOARD, -8, 0), face(BOARD, TOP, 0), face(-BOARD, TOP, 0)], SEA);
    for (let i = 0; i < 12; i++) { const x = -48 + i * 96 / 11, up = 118 + 3 * Math.sin(i * 2); if ([r.top, ...(r.corners || [])].every(o => Math.abs(x - o.x) > 15 || o.v < 104) || !(i % 2)) star(c, face(x, i % 2 ? up : 6, 0), 5, '#ffffff38'); }
    // the target
    poly(c, arc(E.RING, E.RING.R, 0), CREAM); poly(c, arc(E.BOWLS[0], E.BOWLS[0].R, 0), '#35b7b5', 0); poly(c, arc(E.BOWLS[1], E.BOWLS[1].R, 0), CORAL, 0);
    wall(c, E.RING, E.RING.R, CREAM); for (const o of E.BOWLS) wall(c, o, o.R, CREAM, 170, 370);
    for (const o of E.HOLES) { if (o.rim) poly(c, arc(o, o.rim, 0), SEA, 0); hole(c, o, o.r, o.pts); if (o.rim) wall(c, o, o.rim, CREAM); }
    if (!r.top.swing) cup(c, r.top.x, r.top); for (const o of r.corners || []) cup(c, o.x, o);
    // the sign
    const w = 128, sy = peak - 40; c.lineJoin = 'round'; c.beginPath(); c.moveTo(200 - w, peak + 6); c.lineTo(200 - w, sy + 14); c.quadraticCurveTo(200, sy - 28, 200 + w, sy + 14); c.lineTo(200 + w, peak + 6); c.closePath(); c.fillStyle = CORAL; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.font = '33px DISP'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeText('Skiball', 200, sy + 27); c.fillStyle = CREAM; c.fillText('Skiball', 200, sy + 27);
    for (let i = 0; i < 15; i++) { const q = i / 14, x = 200 - w + 9 + q * (w * 2 - 18); c.fillStyle = i % 2 ? '#fff3b8' : GOLD; c.beginPath(); c.arc(x, sy + 21 - 84 * q * (1 - q), 3.4, 0, 7); c.fill(); c.lineWidth = 1.5; c.stroke(); }
    // gutter, ramp and lane
    poly(c, [project(-LANE - 6, -14, LIP), project(LANE + 6, -14, LIP), project(BOARD, E.BOARD_Y - 4, E.BOARD_Z), project(-BOARD, E.BOARD_Y - 4, E.BOARD_Z)], '#0a1c25');
    if (r.ramp.w < LANE) poly(c, [project(-LANE, -14, RAMP - 9), project(LANE, -14, RAMP - 9), project(LANE, -14, LIP + 6), project(-LANE, -14, LIP + 6)], '#0a1c25', 0);
    const rw = r.ramp.w, rows = Array.from({ length: 9 }, (_, i) => RAMP + (LIP - RAMP) * i / 8), y = z => E.rampY(z, r.ramp.h);
    poly(c, [project(-rw, -14, LIP), project(rw, -14, LIP), project(rw, y(LIP), LIP), project(-rw, y(LIP), LIP)], DEEP);
    poly(c, [...rows.map(z => project(-rw, y(z), z)), ...rows.reverse().map(z => project(rw, y(z), z))], '#ffd27a');
    c.fillStyle = CORAL; for (const x of [-.6, 0, .6]) { const p = z => project(x * rw, y(z), z), m = p(RAMP + 3), t = p(LIP - 2), d = rw * .16 * m[2]; c.beginPath(); c.moveTo(m[0] - d, m[1]); c.lineTo(t[0], t[1]); c.lineTo(m[0] + d, m[1]); c.closePath(); c.fill(); }
    const far = rw < LANE ? RAMP - 9 : RAMP;
    if (rw < LANE) poly(c, [project(-rw, 0, far), project(rw, 0, far), project(rw, 0, RAMP), project(-rw, 0, RAMP)], '#f0b566', 2);
    poly(c, [project(-LANE, 0, near), project(LANE, 0, near), project(LANE, 0, far), project(-LANE, 0, far)], '#f0b566');
    for (let i = 1; i < 10; i++) { const x = -LANE + i * LANE * 2 / 10, p = project(x, 0, near), q = project(x, 0, far); c.strokeStyle = '#a8642f66'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
    c.fillStyle = '#b9702f'; for (const [x, z] of [[0, 44], [-15, 38], [15, 38], [-30, 32], [30, 32]]) poly(c, [project(x - 2.6, 0, z - 6), project(x, 0, z + 5), project(x + 2.6, 0, z - 6)], '#b9702f', 0);
    trace(c, [project(-LANE, 0, 10), project(LANE, 0, 10)]); c.lineWidth = 3; c.strokeStyle = CREAM; c.stroke();
    for (const s of [-1, 1]) { const o = boxOf(Math.min(s * LANE, s * (LANE + 8)), Math.max(s * LANE, s * (LANE + 8)), -14, 10, near, LIP + 4); poly(c, s < 0 ? o.right : o.left, DEEP); poly(c, o.top, CORAL); const m = project(s * (LANE + 4), 10, 0); for (let z = -20; z < LIP; z += 13) { const p = project(s * (LANE + 4), 10, z); c.fillStyle = CREAM; c.beginPath(); c.arc(p[0], p[1], 1.5 * p[2], 0, 7); c.fill(); } }
  }
  function star(c, [x, y], r, f) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }

  // the ball goes behind whatever is in front of it: the hole's edge, the ramp's lip or the end of the lane
  function hide(c, b, r) {
    if (b.phase == 'sink' && b.deep > 0) { trace(c, arc(b.hole, b.hole.r, 0)); c.closePath(); c.clip(); return; }
    if (b.phase == 'roll' || b.phase == 'knocked' || b.phase == 'rest') return;
    const edge = b.phase == 'pit' ? project(0, 0, E.RAMP - 9)[1] : Math.abs(b.x) < r.ramp.w ? project(0, r.ramp.h, E.LIP)[1] : project(0, 0, E.RAMP - 9)[1];
    if (b.phase == 'fly' && b.z < E.BOARD_Z - 6) return; c.beginPath(); c.rect(-400, -400, 1200, 400 + edge); c.clip();
  }
  function ball(c, b, round) {
    let [x, y, k] = project(b.x, b.y, b.z); const deep = b.deep || 0; if (deep) poly(c, arc(b.hole, b.hole.r - .6, 0), '#0a1c25', 0); c.save(); hide(c, b, round);
    if (deep) { const h = b.hole, low = face(h.x, h.v - h.r - E.BALL * 1.1, 0)[1]; y += (low - y) * deep * deep; k *= 1 - deep * .14; }   // drops past the lower edge of the hole
    const r = E.BALL * k;
    c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = '#7a3fc4'; c.fill(); c.lineWidth = Math.max(2, r * .16); c.strokeStyle = INK; c.stroke(); c.clip();
    c.strokeStyle = GOLD; c.lineWidth = r * .32; const s = Math.sin(b.spin); if (Math.cos(b.spin) > -.3) { c.beginPath(); c.ellipse(0, -s * r * .5, r * 1.02, r * .35 * Math.abs(s) + .1, 0, 0, Math.PI, s > 0); c.stroke(); }
    c.fillStyle = '#ffffff99'; c.beginPath(); c.ellipse(-r * .36, -r * .42, r * .26, r * .18, -.7, 0, 7); c.fill();
    if (deep) { c.fillStyle = `rgba(10,28,37,${.75 * deep})`; c.fillRect(-r * 2, -r * 2, r * 4, r * 4); } c.restore(); c.restore();
  }
  function shadow(c, b) {
    let p, s = 1; if (['board', 'sink', 'gutter', 'pit'].includes(b.phase)) return;
    if (b.z < E.LIP) p = project(b.x, b.y - E.BALL, b.z); else if (b.z > E.BOARD_Z) { const v = (b.z - E.BOARD_Z) / Math.cos(50 * Math.PI / 180); p = face(b.x, v, 0); s = .8; } else return;
    c.fillStyle = '#12303d55'; c.beginPath(); c.ellipse(p[0] + 2, p[1], E.BALL * p[2] * s, E.BALL * p[2] * .42 * s, 0, 0, 7); c.fill();
  }
  function crab(c, x, t) {
    const [px, py, k] = project(x, 0, E.CRAB_Z), s = k / 4.6, leg = Math.sin(t * 22) * 4; c.save(); c.translate(px, py - 12 * s); c.scale(s, s); c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
    c.beginPath(); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { c.moveTo(d * 16, 2 + i * 3); c.lineTo(d * (31 + i), 4 + i * 5 + (i % 2 ? leg : -leg)); } c.stroke();
    c.fillStyle = CORAL; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 20, -4); c.lineTo(d * 30, -14); c.stroke(); c.beginPath(); c.arc(d * 33, -20 + leg * .4, 9, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(d * 33, -20 + leg * .4); c.lineTo(d * 36, -30 + leg * .4); c.stroke(); }
    c.beginPath(); c.ellipse(0, 0, 25, 16, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; for (const d of [-8, 8]) { c.beginPath(); c.arc(d, -16, 7, 0, 7); c.fill(); c.stroke(); } c.fillStyle = INK; for (const d of [-7, 7]) { c.beginPath(); c.arc(d, -15, 3, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 1, 7, .3, 2.8); c.stroke(); c.restore();
  }
  // dotted line up the lane, showing where a swipe is pointing
  function aim(c, tan) {
    const land = E.onBoard(0, 90)[2]; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2;
    for (let i = 1; i < 7; i++) { const z = i * 10.5, x = tan * E.TURN * z / land; if (Math.abs(x) > E.LANE - 3) break; const p = project(x, .5, z); c.beginPath(); c.ellipse(p[0], p[1], 1.5 * p[2], .9 * p[2], 0, 0, 7); c.fill(); c.stroke(); }
  }
  const GULL = `<svg viewBox="0 0 96 92" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M40 72v14M54 72v14" stroke-width="7"/><path d="M40 72v14M54 72v14" stroke="#ffa62b" stroke-width="3"/><path d="M6 58Q20 34 48 36q34 0 32 24-2 18-34 18Q22 78 6 58Z" fill="#fff"/><path class="wing" d="M14 58q12-18 38-12 6 16-14 20-14 2-24-8Z" fill="#b9c9d2"/><path d="M46 44Q42 10 66 8q22 0 20 24-2 20-22 24Z" fill="#fff"/><path d="M82 26l14 5-3 6-13 1Z" fill="#ffa62b"/><circle cx="72" cy="25" r="4" fill="${INK}"/><path d="M47 17Q66 2 87 17v-5Q66-8 47 12Z" fill="${CORAL}"/><path d="M80 15q14-2 16 4l-14 1Z" fill="${DEEP}"/></g></svg>`;
  return { project, face, machine, cup, ball, shadow, crab, aim, GULL, TOPY, FLOOR, INK, GOLD, CORAL };
})();
