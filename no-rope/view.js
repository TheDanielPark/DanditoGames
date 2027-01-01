/* No Rope: the picture. A canyon of painted rock with the sky behind it, and one climber with a long red scarf */
import { Painter } from './gl.js?v=c61dd48b';
import { TUNE, zoneAt } from './engine.js?v=390ed522';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, TAU = Math.PI * 2;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), blend = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const WALL = TUNE.wall;
/* sky from top to bottom, sun, rock in the shade and in the light, its bright edge, plants; where the sun is, how big, stars, northern lights */
const LOOK = [
  ['#4f6cc0', '#f39a86', '#ffe3a6', '#ffd98a', '#43203f', '#c9604c', '#ffcf8a', '#8a5a3c', [0.5, 0.36, 0.075, 0, 0]],
  ['#1f8894', '#8cd8b4', '#f6f8c8', '#fff3b0', '#0d3640', '#2f8c6c', '#dcff9c', '#4fc26a', [0.56, 0.62, 0.05, 0, 0]],
  ['#2a1e62', '#b9487e', '#ff9c58', '#ffb45e', '#231140', '#80396f', '#ffae6c', '#c2476a', [0.44, 0.3, 0.1, 0.35, 0]],
  ['#182536', '#41607a', '#a3c6c8', '#b8d4dc', '#0f1b29', '#3f6076', '#cfe8ee', '#4f7f78', [0.5, 0.8, 0.0, 0, 0]],
  ['#060a28', '#1d2f78', '#6486d8', '#cfdcff', '#090c2a', '#2d4090', '#bcd0ff', '#3f6fb0', [0.56, 0.68, 0.062, 1, 0]],
  ['#3f86cc', '#9ad2ec', '#d6eef8', '#ffe2b0', '#275688', '#8ccdec', '#ffffff', '#d8f4ff', [0.45, 0.5, 0.05, 0, 0]],
  ['#10042c', '#652a8c', '#ff8ca6', '#ffc0cc', '#1b0a38', '#7c4cac', '#ffd0f0', '#b06ae0', [0.5, 0.42, 0.12, 1, 1]],
].map(([a, b, c, d, e, f, g, h, n]) => ({ c: [a, b, c, d, e, f, g, h].map(rgb), n }));
const K = Object.fromEntries(Object.entries({ white: '#ffffff', skin: '#d98b5f', skin2: '#b96f49', coat: '#ffb427', coat2: '#e08a14', legs: '#26506a', legs2: '#1a3a50', shoe: '#fff1dc', hair: '#33182a', red: '#ff3b30', red2: '#c81e2b', gold: '#ffd34a', wood: '#8a5638', wood2: '#5c3526', leaf: '#62cf5a', leaf2: '#2f9a55', ink: '#241227', ice: '#aef0ff', lamp: '#ff5a36', thorn: '#8f1f5c', thorn2: '#ff4f8a', warn: '#ff4a2e', bird: '#ffffff', bird2: '#c9d6ea', beak: '#ffa32e' }).map(([k, v]) => [k, rgb(v)]));

/* The rock is painted once: red is light and shade, green the sunlit edge, blue where there is rock. It repeats every 16 meters */
const TW = 6, TH = 16;
function paintRock() {
  const w = 768, h = 2048, q = w / TW, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineJoin = 'round';
  x.fillStyle = 'rgb(70,0,255)'; x.fillRect(0.42 * q, 0, w, h);
  const block = (bx, by, bw, bh, tone) => { // a boulder with a lit top, a rough face and a dark foot
    const pts = [], n = 9; for (let i = 0; i <= n; i++) pts.push([bx + (i / n) * bw, by + (i === 0 || i === n ? 0.16 : 0) * bh + (R() - 0.5) * 0.13 * bh]); const left = [[bx - 0.06 * bw + R() * 0.1, by + bh * 0.45], [bx + 0.02 * bw, by + bh * 0.8], [bx + 0.16 * bw, by + bh]];
    for (const oy of [-TH, 0, TH]) {
      const P = (p) => [p[0] * q, (p[1] + oy) * q]; if ((by + oy + bh + 1) < 0 || by + oy - 1 > TH) continue;
      const path = () => { x.beginPath(); x.moveTo(...P(left[0])); pts.forEach((p) => x.lineTo(...P(p))); x.lineTo(...P([bx + bw * 1.02, by + bh])); x.lineTo(...P(left[2])); x.lineTo(...P(left[1])); x.closePath(); };
      x.save(); x.translate(0.05 * q, 0.14 * q); path(); x.fillStyle = 'rgba(14,0,255,.5)'; x.fill(); x.restore();
      const g = x.createLinearGradient(0, (by + oy) * q, 0, (by + oy + bh) * q); g.addColorStop(0, `rgb(${tone + 52},0,255)`); g.addColorStop(0.35, `rgb(${tone},0,255)`); g.addColorStop(1, `rgb(${tone * 0.42},0,255)`); path(); x.fillStyle = g; x.fill();
      x.save(); path(); x.clip();
      for (let i = 0; i < 7; i++) { const cy = by + bh * (0.25 + hash(i, bx * 9 + by) * 0.7), cx = bx + bw * hash(i, by + 3); x.fillStyle = `rgba(${hash(i, by) > 0.5 ? tone + 46 : tone * 0.5},0,255,.5)`; x.beginPath(); x.moveTo(...P([cx, cy])); x.lineTo(...P([cx + bw * 0.34, cy - 0.05])); x.lineTo(...P([cx + bw * 0.28, cy + bh * 0.13])); x.lineTo(...P([cx + bw * 0.06, cy + bh * 0.1])); x.fill(); }
      x.strokeStyle = 'rgba(20,0,255,.65)'; x.lineWidth = 0.022 * q; x.beginPath(); let cx = bx + bw * (0.2 + hash(by, 4) * 0.6), cy = by + bh * 0.1; x.moveTo(...P([cx, cy])); for (let i = 0; i < 4; i++) { cx += (hash(i, by * 3) - 0.5) * 0.3 * bw; cy += bh * 0.2; x.lineTo(...P([cx, cy])); } x.stroke();
      x.globalCompositeOperation = 'lighter'; for (const [lw, a] of [[0.34, 26], [0.2, 44], [0.09, 95]]) { x.strokeStyle = `rgb(0,${Math.round(a * Math.max(0.12, 1 - bx * 0.42))},0)`; x.lineWidth = lw * q; x.beginPath(); x.moveTo(...P(left[1])); x.lineTo(...P(left[0])); pts.forEach((p, i) => i < n - 1 && x.lineTo(...P(p))); x.stroke(); } x.restore();
    }
  };
  const list = []; for (let y = 0; y < TH; y += 0.62) for (let i = 0; i < 5; i++) { const bx = 0.55 + i * 1.15 + R() * 0.6; list.push([bx, y + R() * 0.5, 0.9 + R() * 1.6, 0.6 + R() * 1.1, 62 + R() * 62]); }
  for (let y = 0; y < TH; y += 0.78) list.push([0.13 + R() * 0.3, y + R() * 0.3, 0.9 + R() * 1.1, 0.75 + R() * 0.75, 92 + R() * 60]);
  list.sort((a, b) => b[0] - a[0]); for (const b of list) block(...b); return cv;
}

export function View(canvas, calm) {
  const P = Painter(canvas), rock = P.texture(paintRock());
  const now = { c: LOOK[0].c.map((c) => [...c]), n: [...LOOK[0].n] };
  let W0 = 1, H0 = 1, ratio = 1, top = 2, k = 70, vw = 5, vh = 10, cx = 0, cy = 0, T = 0, rockT = 0, zoom = 1, slow = 0, edge = 0, flash = 0, asp = 1;
  /* ---------- the climber's body: points that hang on each other ---------- */
  const pt = () => ({ x: 0, y: 0, px: 0, py: 0 }), B = { sh: pt(), hip: pt(), f0: pt(), f1: pt(), hand: pt() }, scarf = Array.from({ length: 15 }, pt), ALL = [...Object.values(B), ...scarf]; let face = 1, squash = 0, acc = 0, turn = 0, blink = 2;
  const pull = (p, x, y, f) => { p.x += (x - p.x) * f; p.y += (y - p.y) * f; }, tie = (a, b, len, m = 0) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, f = (d - len) / d; b.x -= dx * f * (1 - m); b.y -= dy * f * (1 - m); if (m) { a.x += dx * f * m; a.y += dy * f * m; } };
  const ARM = 0.66, TORSO = 0.5, LEG = 0.72;
  function settle(G) { const o = G.standing ? 0.42 : 0; B.sh.x = G.x; B.sh.y = G.y - ARM + o; B.hip.x = G.x; B.hip.y = B.sh.y - TORSO; for (const [f, s] of [[B.f0, -1], [B.f1, 1]]) { f.x = G.x + s * 0.14; f.y = B.hip.y - LEG + 0.05; } B.hand.x = G.x + 0.3; B.hand.y = B.hip.y; scarf.forEach((p, i) => { p.x = B.sh.x - i * 0.1; p.y = B.sh.y - i * 0.02; }); for (const p of ALL) { p.px = p.x; p.py = p.y; } }
  function body(G, dt, o) {
    acc = Math.min(acc + dt, 0.05); const s = 1 / 120;
    while (acc > s) {
      acc -= s; const air = G.state === 'air', stand = G.standing, aim = o.aim;
      const go = (p, g, drag, wx = 0) => { const vx = (p.x - p.px) * drag, vy = (p.y - p.py) * drag; p.px = p.x; p.py = p.y; p.x += vx + wx * s * s; p.y += vy - g * s * s; };
      const wind = (G.gust || 0) * 3; go(B.sh, air ? 2 : 22, 0.985, wind); go(B.hip, air ? 3 : 24, 0.985, wind); go(B.f0, air ? 5 : 22, 0.975, wind); go(B.f1, air ? 7 : 22, 0.975, wind); go(B.hand, 14, 0.96, wind);
      if (stand) { const crouch = aim ? 0.2 : squash * 0.25, gy = G.on.y0 + 0.07; pull(B.sh, G.x, gy + LEG * 0.96 + TORSO - crouch, 0.3); pull(B.hip, G.x - (aim ? aim[0] * 0.16 : 0), gy + LEG * 0.96 - crouch * 1.1, 0.3); B.f0.x = B.f0.px = G.x - 0.17; B.f1.x = B.f1.px = G.x + 0.19; B.f0.y = B.f0.py = B.f1.y = B.f1.py = gy; pull(B.hand, G.x + face * 0.34, B.hip.y + 0.12 + Math.sin(T * 2) * 0.03, 0.2); }
      else {
        if (!air && aim) { const bx = -aim[0], by = -aim[1]; pull(B.hip, G.x + bx * 0.62, G.y - 0.5 + by * 0.5, 0.1); pull(B.f0, G.x + bx * 0.35 - 0.16, G.y - 0.85 + by * 0.25, 0.1); pull(B.f1, G.x + bx * 0.35 + 0.16, G.y - 0.98 + by * 0.25, 0.1); }
        if (air && G.stun <= 0 && !G.over) { const v = Math.hypot(G.vx, G.vy) || 1, ux = G.vx / v, uy = G.vy / v, f = clamp(v / 9, 0, 1) * 0.1; if (G.vy > -3) { pull(B.sh, G.x - ux * ARM, G.y - uy * ARM, f); pull(B.hip, B.sh.x - ux * TORSO, B.sh.y - uy * TORSO - 0.05, f); pull(B.f0, B.hip.x - ux * 0.66 - uy * 0.15, B.hip.y - uy * 0.66, f * 0.8); pull(B.f1, B.hip.x - ux * 0.2 + uy * 0.2, B.hip.y - uy * 0.34, f * 0.8); } else { const w = Math.sin(T * 16) * 0.2; pull(B.f0, B.hip.x - 0.3, B.hip.y - 0.45 + w, 0.07); pull(B.f1, B.hip.x + 0.3, B.hip.y - 0.45 - w, 0.07); pull(B.sh, G.x, G.y - ARM * 0.9, 0.06); } }
        for (let i = 0; i < 3; i++) { const P0 = { x: G.x, y: G.y }; tie(P0, B.sh, ARM * (1 + squash * 0.18)); tie(B.sh, B.hip, TORSO, 0.3); for (const f of [B.f0, B.f1]) { const d = Math.hypot(f.x - B.hip.x, f.y - B.hip.y); if (d > LEG) tie(B.hip, f, LEG, 0.15); else if (d < 0.34) tie(B.hip, f, 0.34); } const d = Math.hypot(B.f0.x - B.f1.x, B.f0.y - B.f1.y); if (d < 0.2) { const m = (B.f0.x < B.f1.x ? -1 : 1) * 0.02; B.f0.x += m; B.f1.x -= m; } }
        if (!stand) pull(B.hand, air ? B.sh.x - (G.vx > 0 ? 1 : -1) * 0.4 : aim ? B.sh.x + aim[0] * 0.55 : B.hip.x + face * 0.26, air ? B.sh.y - 0.1 + (G.vy < -3 ? 0.45 : 0) : aim ? B.sh.y + aim[1] * 0.55 : B.hip.y + 0.08, aim ? 0.2 : 0.08);
      }
      tie(B.sh, B.hand, 0.62);
      const neck = scarf[0]; neck.px = neck.x; neck.py = neck.y; neck.x = B.sh.x; neck.y = B.sh.y + 0.08; const seg = 0.095 + Math.min(G.flow, 8) * 0.009;
      for (let i = 1; i < scarf.length; i++) { const p = scarf[i]; go(p, 3.6, 0.955, (G.gust ? 0 : -face * 17) + wind * 2.5 + Math.sin(T * 4.2 + i * 0.6) * 4); p.y += Math.sin(T * 6 - i * 0.55) * 0.00022; }
      for (let i = 1; i < scarf.length; i++) { tie(scarf[i - 1], scarf[i], seg); if (i > 1) { const a = scarf[i - 2], b = scarf[i]; if (Math.hypot(b.x - a.x, b.y - a.y) < seg * 1.75) tie(a, b, seg * 1.75); } }
    }
  }
  /* a joint between two points, bent to one side */
  const joint = (a, bx, by, l, side) => { const dx = bx - a.x, dy = by - a.y, d = Math.hypot(dx, dy) || 0.001, h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * side; return [a.x + dx / 2 - (dy / d) * h, a.y + dy / 2 + (dx / d) * h]; };
  function climber(G, o) {
    const sh = B.sh, hip = B.hip, air = G.state === 'air', stand = G.standing, hot = G.blaze, want = o.aim ? Math.sign(o.aim[0]) : air && Math.abs(G.vx) > 1 ? Math.sign(G.vx) : stand ? face : G.x > 0.4 ? -1 : G.x < -0.4 ? 1 : face; face = want || face; turn += (face - turn) * 0.2;
    // the scarf
    const n = scarf.length; for (const pass of [0, 1]) for (let i = 1; i < n; i++) { const a = scarf[i - 1], b = scarf[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = i / n, w0 = 0.105 * (1 - (i - 1) / n * 0.35), w1 = 0.105 * (1 - f * 0.35), nx = -dy / d, ny = dx / d, c = hot ? blend(K.gold, K.red, f) : blend(K.red, K.red2, 0.5 + 0.5 * Math.sin(i * 0.9 - T * 5)); if (!pass) { if (hot) P.glow(b.x, b.y, 0.34, K.warn, -0.3); continue; } P.limb(a.x, a.y, b.x, b.y, w0, w1, c); } for (let i = 2; i < n; i++) { const a = scarf[i - 1], b = scarf[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, w = 0.05; P.limb(a.x - (dy / d) * w, a.y + (dx / d) * w, b.x - (dy / d) * w, b.y + (dx / d) * w, 0.016, 0.016, hot ? K.white : K.gold, 0.75); }
    const limb2 = (a, bx, by, l, side, r0, r1, r2, c, c2 = c) => { const j = joint(a, bx, by, l, side); P.limb(a.x, a.y, j[0], j[1], r0, r1, c); P.limb(j[0], j[1], bx, by, r1, r2, c2); return j; };
    const ux = sh.x - hip.x, uy = sh.y - hip.y, ul = Math.hypot(ux, uy) || 1, vx = ux / ul, vy = uy / ul;
    // the far side: one arm, one leg
    limb2({ x: sh.x - turn * 0.06, y: sh.y - 0.02 }, B.hand.x, B.hand.y, 0.33, -face, 0.088, 0.075, 0.062, K.coat2); P.ball(B.hand.x, B.hand.y, 0.07, K.skin2);
    const shoe = (f, j, c) => { const dx = stand ? face : clamp((f.x - j[0]) * 2 + face * 0.7, -1, 1), dy = stand ? 0 : -0.25; P.limb(f.x - dx * 0.03, f.y, f.x + dx * 0.11, f.y + dy * 0.12, 0.072, 0.058, c); };
    let j = limb2(hip, B.f0.x, B.f0.y, 0.385, face, 0.125, 0.095, 0.068, K.legs2); shoe(B.f0, j, blend(K.shoe, K.ink, 0.25));
    j = limb2(hip, B.f1.x, B.f1.y, 0.385, face, 0.13, 0.1, 0.07, K.legs); shoe(B.f1, j, K.shoe);
    P.limb(hip.x, hip.y, sh.x, sh.y - 0.02, 0.15, 0.185, K.coat); P.limb(hip.x - vy * 0.13, hip.y + vx * 0.13, hip.x + vy * 0.13, hip.y - vx * 0.13, 0.05, 0.05, K.legs2); P.ball(hip.x - turn * 0.16 - vx * 0.02, hip.y - 0.02, 0.085, K.red2); P.ball(hip.x - turn * 0.16, hip.y + 0.045, 0.06, K.white);
    // the head, which looks where it's going
    const tx = o.aim ? o.aim[0] : air ? clamp(G.vx / 6, -1, 1) : turn * 0.7, ty = o.aim ? o.aim[1] : air ? clamp(G.vy / 7, -1, 1) : stand ? 0.1 : 0.35, hx = sh.x + vx * 0.27 + turn * 0.07, hy = sh.y + Math.max(0.16, vy * 0.29), fear = G.over || G.stun > 0 || (air && G.vy < -7);
    P.limb(sh.x - 0.09, sh.y + 0.08, sh.x + 0.09, sh.y + 0.08, 0.082, 0.082, hot ? K.gold : K.red);
    for (const [ax, ay, r] of [[-0.14, 0.05, 0.16], [-0.06, 0.15, 0.15], [0.07, 0.16, 0.13], [-0.17, -0.07, 0.12]]) P.ball(hx + ax * (turn || 1), hy + ay, r, K.hair);
    P.ball(hx + turn * 0.03, hy, 0.19, K.skin); for (const [ax, ay, r] of [[-0.1, 0.1, 0.13], [0.02, 0.15, 0.1], [0.12, 0.13, 0.075]]) P.ball(hx + ax * (turn || 1), hy + ay, r, K.hair);
    blink -= 1 / 60; if (blink < -0.1) blink = 2 + Math.random() * 3; const ex = hx + turn * 0.085 + tx * 0.035, ey = hy - 0.01 + ty * 0.04, er = fear ? 0.052 : 0.041;
    for (const s of [-1, 1]) { const x = ex + s * 0.062; if (blink < 0 && !fear) P.limb(x - 0.025, ey, x + 0.025, ey, 0.01, 0.01, K.ink); else { P.ball(x, ey, er, K.white); P.ball(x + tx * 0.014, ey + ty * 0.014, fear ? 0.018 : 0.027, K.ink); } }
    if (fear) P.ball(ex, ey - 0.1, 0.034, K.ink); else P.limb(ex - 0.03, ey - 0.085, ex + 0.035, ey - 0.078, 0.01, 0.01, K.ink);
    // the arm that holds on
    if (!stand) { const s2 = { x: sh.x + turn * 0.07, y: sh.y }; limb2(s2, G.x, G.y - 0.02, 0.345, -face, 0.095, 0.08, 0.066, K.coat); P.ball(G.x, G.y, 0.085, K.skin); P.limb(G.x - 0.05, G.y + 0.05, G.x + 0.05, G.y + 0.05, 0.032, 0.032, K.skin); }
    else { const a = o.aim || [face * 0.4, -0.9]; limb2({ x: sh.x + turn * 0.07, y: sh.y }, sh.x + a[0] * 0.5, sh.y + a[1] * 0.5, 0.33, -face, 0.095, 0.08, 0.066, K.coat); P.ball(sh.x + a[0] * 0.52, sh.y + a[1] * 0.52, 0.08, K.skin); }
  }

  /* ---------- bits that fly around ---------- */
  const bits = []; function burst(x, y, n, c, o = {}) { for (let i = 0; i < n && bits.length < 220; i++) { const a = Math.random() * TAU, v = (o.v || 2) * (0.3 + Math.random() * 0.8); bits.push({ x, y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0), t: (o.t || 0.5) * (0.6 + Math.random() * 0.7), full: o.t || 0.5, r: (o.r || 0.07) * (0.5 + Math.random()), c: typeof c === 'string' ? K[c] : c, g: o.g ?? 6, add: o.add, hard: o.hard }); } }
  const rings = [], pulse = (x, y, r, c) => rings.push({ x, y, r, c: K[c] || c, t: 0 });

  /* ---------- holds and dangers ---------- */
  const ROCK = [0, 0.14, 0.12, 0.17, 0.34, 0.12, 0.44, -0.04, 0.3, -0.2, 0.02, -0.3, -0.2, -0.2, -0.24, 0.02], STONE = [0.1, 1, 0.75, 0.72, 1, 0.1, 0.8, -0.65, 0.2, -1, -0.5, -0.86, -1, -0.15, -0.82, 0.6, -0.3, 0.95];
  const leafy = (x, y, a, s, c) => P.poly([0, 0, 0.35, 0.16, 1, 0, 0.35, -0.16], x, y, a, s, s, c, blend(c, K.white, 0.2));
  const chalk = (x, y, a = 0.75) => { P.limb(x - 0.07, y + 0.03, x + 0.08, y + 0.05, 0.05, 0.045, K.white, a); P.ball(x + 0.02, y - 0.05, 0.04, K.white, a * 0.7); };
  function hold(h, G, o) {
    const c = now.c, lit = blend(c[5], c[6], 0.28), dark = c[4], x = h.x, y = h.y, s = Math.sign(h.x0) || 1, W = WALL + 0.35, shake = h.held && h.kind === 'crumbly' && G.on === h ? Math.sin(T * 70) * 0.03 : 0;
    if (h.kind === 'beam') {
      const wob = h.warned ? Math.sin(T * 50) * 0.025 : 0; if (h.ground) { P.limb(-W - 1, y - 0.28, W + 1, y - 0.28, 0.36, 0.36, blend(dark, lit, 0.55)); for (let i = 0; i < 26; i++) { const gx = -WALL + hash(i, 2) * WALL * 2; leafy(gx, y + 0.02, 1.2 + hash(i, 3) * 0.8 + Math.sin(T * 1.5 + i) * 0.08, 0.16 + hash(i, 4) * 0.16, blend(c[7], c[6], hash(i, 5) * 0.5)); } return; }
      P.limb(-W, y - 0.1 + wob, W, y - 0.06 + wob, 0.15, 0.13, K.wood); P.limb(-W, y - 0.03 + wob, W, y + 0.01 + wob, 0.045, 0.04, blend(K.wood, c[6], 0.45)); for (let i = -4; i < 5; i++) P.limb(i * 0.55 + hash(i, h.id) * 0.2, y - 0.16 + wob, i * 0.55 + 0.22 + hash(i, h.id) * 0.2, y - 0.15 + wob, 0.012, 0.012, K.wood2);
      const F = [K.red, K.gold, rgb('#4fb3e8'), K.leaf, K.white]; for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, fx = -WALL + u * WALL * 2, sag = Math.sin(u * Math.PI) * 0.28, fy = y - 0.2 - sag + wob, sw = Math.sin(T * 3 + i) * 0.05 + (G.gust || 0) * 0.03; P.tri(fx - 0.11, fy, fx + 0.11, fy, fx + sw, fy - 0.24, F[i % 5]); } return;
    }
    if (h.kind === 'bird') { const f = Math.sin(T * (G.on === h ? 15 : 8) + h.ph), d = h.leaving ? Math.sign(h.vx) : G.on === h ? face : Math.cos(G.t * 1.25 + h.ph) > 0 ? 1 : -1, by = y + 0.3 - f * 0.06; for (const q of [-1, 1]) { const wx = x + q * 0.1, tip = by + 0.16 + f * 0.62, mid = by + 0.22 + f * 0.25; P.tri(wx, by + 0.16, x + q * 0.66, mid + 0.1, x + q * 0.6, mid - 0.2, K.bird, K.bird, K.bird2); P.tri(wx, by + 0.16, x + q * 0.6, mid - 0.2, wx, by - 0.1, K.bird, K.bird2, K.bird2); P.tri(x + q * 0.66, mid + 0.1, x + q * 1.28, tip, x + q * 0.6, mid - 0.2, K.bird, K.ink, K.bird2); } P.limb(x - d * 0.25, by - 0.02, x + d * 0.14, by + 0.07, 0.13, 0.15, K.bird); P.limb(x + d * 0.16, by + 0.1, x + d * 0.34, by + 0.25, 0.08, 0.07, K.bird); P.ball(x + d * 0.38, by + 0.29, 0.095, K.bird); P.tri(x + d * 0.45, by + 0.33, x + d * 0.45, by + 0.24, x + d * 0.7, by + 0.26, K.beak); P.ball(x + d * 0.41, by + 0.31, 0.02, K.ink); for (const q of [-0.05, 0.05]) P.limb(x + q, by - 0.1, x + q, y - 0.02, 0.016, 0.016, K.beak); return; }
    if (h.kind === 'lantern') { const tx = h.x0, ty = h.y0 + 6; P.limb(tx, ty, x, y + 0.1, 0.014, 0.014, K.ink, 0.85); P.glow(x, y - 0.25, 1.15, K.lamp, -0.5 - 0.06 * Math.sin(T * 7 + h.id)); P.limb(x - 0.1, y - 0.02, x + 0.1, y - 0.02, 0.045, 0.045, K.gold); P.limb(x, y - 0.17, x, y - 0.36, 0.2, 0.2, K.lamp); P.glow(x, y - 0.26, 0.26, K.gold, -0.9); P.limb(x - 0.08, y - 0.56, x + 0.08, y - 0.56, 0.035, 0.035, K.gold); for (const q of [-0.05, 0, 0.05]) P.limb(x + q, y - 0.58, x + q + (h.x0 - x) * 0.05, y - 0.78, 0.011, 0.011, K.red); return; }
    if (h.kind === 'spring') { const on = G.on === h, b = on ? 0.28 + (o.aim ? 0.35 * o.aim[2] : 0) : Math.sin(T * 1.3 + h.ph) * 0.04; h.bend = (h.bend || 0) + (b - (h.bend || 0)) * 0.3; const bx = s * W; let px = bx, py = y - 0.75; for (let i = 1; i <= 6; i++) { const f = i / 6, nx = mix(bx, x, f), ny = y - 0.75 * (1 - f) ** 2 + Math.sin(f * Math.PI) * 0.34; P.limb(px, py, nx, ny, 0.075 - f * 0.03, 0.072 - f * 0.033, blend(K.leaf2, K.leaf, f)); if (i > 1) { leafy(nx, ny, (s > 0 ? 2.3 : 0.8) + Math.sin(T * 2 + i) * 0.1, 0.38, K.leaf); leafy(nx, ny, (s > 0 ? -2.2 : -0.9) + Math.sin(T * 2 + i) * 0.1, 0.3, K.leaf2); } px = nx; py = ny; } P.ring(x, y, 0.15, 0.05, K.leaf); leafy(x, y + 0.1, 1.57, 0.3, K.leaf); return; }
    const ax = Math.abs(h.x0), long = W - ax, fx = x + shake;
    if (h.kind === 'ice') { P.limb(s * W, y - 0.02, fx, y, 0.2, 0.1, K.ice, 0.95); P.limb(s * W, y + 0.08, fx, y + 0.06, 0.05, 0.03, K.white, 0.9); for (let i = 0; i < 4; i++) { const ix = mix(fx, s * W, i / 4 + 0.1); P.tri(ix - 0.06, y - 0.08, ix + 0.06, y - 0.08, ix, y - 0.3 - hash(i, h.id) * 0.3, K.ice, K.ice, K.white); } P.glow(fx, y, 0.35, K.ice, -0.35); return; }
    if (long > 1.15) { // an old branch, out from the wall
      const wood = h.kind === 'crumbly' ? blend(K.wood, K.white, 0.35) : blend(K.wood, lit, 0.25), y1 = y - 0.35 - hash(h.id, 1) * 0.3; const mx = mix(s * W, fx, 0.55), my = mix(y1, y, 0.35); P.limb(s * W, y1, mx, my, 0.16, 0.11, wood); P.limb(mx, my, fx, y - 0.02, 0.11, 0.075, wood); P.limb(mx, my, mx - s * 0.3, my + 0.42, 0.05, 0.016, wood); P.limb(mx - s * 0.17, my + 0.24, mx - s * 0.02, my + 0.46, 0.028, 0.012, wood); if (h.kind !== 'crumbly') for (let i = 0; i < 4; i++) leafy(mx - s * (0.3 - i * 0.09), my + 0.42 - i * 0.05, 1.2 + i * 0.7 + Math.sin(T * 1.6 + i + h.id) * 0.12, 0.2, blend(c[7], c[6], 0.15 * i)); P.ball(fx, y - 0.02, 0.09, wood);
      if (h.kind === 'crumbly') for (const q of [0.15, 0.35, 0.6]) P.limb(fx + s * q, y + 0.04 - q * 0.2, fx + s * (q + 0.05), y - 0.13 - q * 0.2, 0.013, 0.013, K.ink);
    } else {
      const cr = h.kind === 'crumbly', c1 = cr ? blend(dark, K.white, 0.38) : blend(dark, lit, 0.45), c2 = cr ? blend(lit, K.white, 0.55) : blend(lit, c[6], 0.35); const N = 3 + Math.round(long * 2); for (let i = 0; i < N; i++) { const q = i / (N - 1), e = 0.25 + (1 - q) * 0.26 + hash(h.id, i) * 0.05, bx = mix(s * (W - 0.1), fx + s * 0.06, q), by = y - 0.06 - (1 - q) * 0.1 + (hash(i, h.id) - 0.5) * 0.06 * (1 - q), a = (hash(h.id, i + 5) - 0.5) * 0.9, m = blend(c1, c2, 0.15 + hash(i, h.id + 3) * 0.3); P.poly(STONE, bx + 0.01, by - 0.05, a, e * 1.06, e * 0.84, blend(c1, K.ink, 0.5)); P.poly(STONE, bx, by, a, e, e * 0.74, blend(c1, K.ink, 0.12), m); P.poly(STONE, bx - 0.02, by + e * 0.2, a, e * 0.74, e * 0.42, m, c2); P.limb(bx - e * 0.45, by + e * 0.52, bx + e * 0.3, by + e * 0.56, 0.022, 0.014, c[6], 0.75); }
      if (cr) { P.limb(fx - 0.14, y + 0.08, fx, y - 0.07, 0.014, 0.012, K.ink); P.limb(fx, y - 0.07, fx + 0.14, y - 0.02, 0.012, 0.01, K.ink); P.limb(fx, y - 0.07, fx - 0.05, y - 0.22, 0.012, 0.008, K.ink); } else for (let i = 0; i < 4; i++) leafy(fx + s * (0.1 + i * 0.13), y + 0.13 + i * 0.03, 1.57 + (hash(h.id, i) - 0.5) * 1.6 + Math.sin(T * 1.7 + i) * 0.1, 0.13 + hash(i, h.id) * 0.14, blend(c[7], c[6], hash(i, h.id) * 0.5));
    }
    if (G.on !== h) chalk(fx, y);
  }
  function danger(o, G, y0, y1) {
    if (o.kind === 'thorns') { const s = o.side; for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6 + Math.PI * (s > 0 ? 1 : 0), l = 0.42 + hash(i, o.y) * 0.26, x = o.x + s * 0.1, y = o.y + (i / 8 - 0.5) * 0.7 * (s > 0 ? -1 : 1); P.poly([0, 0.07, 1, 0, 0, -0.07], x, y, a, l, 1.3, K.thorn, K.thorn2); } P.limb(o.x + s * 0.12, o.y - 0.42, o.x + s * 0.12, o.y + 0.42, 0.13, 0.13, K.thorn); return; }
    const warn = o.t > 0, f = warn ? 1 - o.t / o.full : 1, blinkA = 0.5 + 0.5 * Math.sin(T * 22);
    if (warn || (o.kind !== 'bolt' && !o.hit && !o.close)) { const a = warn ? 0.1 + f * 0.16 : 0.16, w = o.r, e = warn ? y1 : Math.min(y1, o.y); P.tri(o.x - w, e, o.x + w, e, o.x - w * 0.6, y0, K.warn, K.warn, K.warn, a, a, 0); P.tri(o.x + w, e, o.x + w * 0.6, y0, o.x - w * 0.6, y0, K.warn, K.warn, K.warn, a, 0, 0); }
    if (warn) { const ty = y1 - 1.15; P.glow(o.x, ty, 0.9, K.warn, -0.5 * blinkA); P.poly([0, -0.46, 0.5, 0.36, -0.5, 0.36], o.x, ty, 0, 0.95, 0.95, K.white); P.poly([0, -0.33, 0.38, 0.28, -0.38, 0.28], o.x, ty, 0, 0.95, 0.95, K.warn); P.limb(o.x, ty + 0.17, o.x, ty - 0.03, 0.045, 0.035, K.white); P.ball(o.x, ty - 0.14, 0.038, K.white); return; }
    if (o.kind === 'bolt') { let px = o.x, py = y1; const a = clamp(o.left / 0.2, 0, 1); for (let i = 1; i <= 9; i++) { const ny = mix(y1, y0, i / 9), nx = o.x + (hash(i, Math.floor(T * 30)) - 0.5) * 0.7; P.limb(px, py, nx, ny, 0.2, 0.2, K.ice, 0.55 * a); P.limb(px, py, nx, ny, 0.07, 0.07, K.white, a); px = nx; py = ny; } return; }
    if (o.kind === 'icicle') { P.poly([0, -1.1, 0.34, 0.45, 0.1, 0.62, -0.24, 0.5, -0.32, 0.4], o.x, o.y, 0, 1.2, 1.1, blend(K.ink, rgb('#2f7fd0'), 0.8)); P.poly([0, -1.1, 0.34, 0.45, 0.1, 0.62, -0.24, 0.5, -0.32, 0.4], o.x, o.y, 0, 0.9, 0.95, rgb('#58c4f5'), K.white); P.glow(o.x, o.y, 0.8, K.ice, -0.3); for (let i = 1; i < 5; i++) P.glow(o.x, o.y + i * 0.4, 0.3, K.white, -0.12); return; }
    for (let i = 1; i < 6; i++) P.glow(o.x + Math.sin(i * 9 + T * 9) * 0.1, o.y + i * 0.36, 0.6 - i * 0.07, blend(now.c[5], K.white, 0.5), 0.26 - i * 0.04); const c = blend(now.c[4], now.c[5], 0.55); P.poly(STONE, o.x, o.y, T * 5, o.r * 1.15, o.r * 1.15, blend(now.c[4], K.ink, 0.3)); P.poly(STONE, o.x - 0.03, o.y + 0.05, T * 5, o.r * 0.92, o.r * 0.92, c, blend(c, now.c[6], 0.35));
  }

  /* ---------- a frame ---------- */
  function size() { const w = canvas.parentElement.clientWidth, h = canvas.parentElement.clientHeight; if (!w || !h) return; W0 = w; H0 = h; ratio = Math.min(devicePixelRatio || 1, top); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); asp = w / h; vh = Math.max(9.6, 5.5 / asp); vw = vh * asp; k = h / vh; }
  const near = (c) => [c, cy, 2 / (vw / zoom), 2 / (vh / zoom)];
  function draw(G, dt, o = {}) {
    T += dt; const z = zoneAt(G.top), L = LOOK[z], f = o.snap ? 1 : 1 - Math.exp(-dt * 1.3); now.c.forEach((c, i) => { for (let j = 0; j < 3; j++) c[j] += (L.c[i][j] - c[j]) * f; }); now.n.forEach((_, i) => (now.n[i] += (L.n[i] - now.n[i]) * f));
    const aim = o.aim, tz = o.title ? o.title.zoom : aim ? 1.05 : 1, tcx = o.title ? o.title.x : clamp(G.x * 0.12, -0.25, 0.25), tcy = o.title ? G.y + o.title.y : Math.max(G.y, G.peak - 4.6) + vh * (G.state === 'air' && G.vy < -5 ? 0.06 : 0.15) - 0.4, cf = o.snap ? 1 : 1 - Math.exp(-dt * (G.state === 'air' ? 6.5 : 4)); zoom += (tz - zoom) * (o.snap ? 1 : 1 - Math.exp(-dt * 7)); cx += (tcx - cx) * cf; cy += (tcy - cy) * cf; if (o.snap) settle(G);
    squash = Math.max(0, squash - dt * 4.5); rockT = Math.max(0, rockT - dt * 2.6); flash = Math.max(0, flash - dt * 3); const sh = calm ? 0 : rockT * rockT * 0.2, sx = Math.sin(T * 61) * sh, sy = Math.cos(T * 53) * sh; edge += ((G.blaze ? 1 : 0) - edge) * (1 - Math.exp(-dt * 5));
    if (dt) body(G, Math.min(dt, 0.04), o);
    const C = now.c, n = now.n, cam = near(cx); cam[0] += sx; cam[1] += sy; const hw = vw / zoom / 2, hh = vh / zoom / 2, y0 = cy - hh, y1 = cy + hh; P.begin(cam, C[6], canvas.width, canvas.height);
    P.sky({ top: C[0], mid: C[1], low: C[2], sun: C[3], sx: n[0], sy: n[1] + 0.05 * Math.sin(cy * 0.02), sr: n[2], star: n[3], aurora: n[4] }, asp, calm ? 0 : T);
    // the canyon goes on behind: three pairs of walls, each paler and slower
    const layer = (scale, half, par, mist, off) => { const vc = [cx * par, cy * par, cam[2], cam[3]], S = scale, e = half - 0.42 * S, out = hw + Math.abs(cx * par) + 1, wy = cy * par - hh - 0.5, wh = hh * 2 + 1, fog = blend(C[2], C[1], 0.35), q = { lo: blend(C[4], C[1], mist * 0.3), hi: C[5], rim: blend(C[6], C[6], 0).map((v) => v * (1 - mist * 0.6)), fog, mist }; const wide = Math.max(0.1, out - e + 0.5); for (const s of [-1, 1]) P.wall(rock, vc, [s * e, wy, s * wide, wh], [0, -(wy / S + off + (s > 0 ? 7.3 : 0)) / TH, wide / (TW * S), -wh / S / TH], q); };
    layer(0.42, 0.95, 0.22, 0.72, 3); layer(0.62, 1.6, 0.45, 0.5, 9);
    // light falls in from the sun's side, and mist lies in between
    if (!calm) for (let i = 0; i < 3; i++) { const bx = cx + (i - 1) * 1.5 + Math.sin(T * 0.13 + i) * 0.5, a = (0.05 + 0.025 * Math.sin(T * 0.4 + i * 2)) * (z === 3 ? 0.3 : 1); P.tri(bx + 1.2, y1, bx + 1.9, y1, bx - 1.9, y0, C[3], C[3], C[3], -a, -a, -0.001); P.tri(bx + 1.9, y1, bx - 0.5, y0, bx - 1.9, y0, C[3], C[3], C[3], -a, -0.001, -0.001); }
    for (let i = 0; i < 5; i++) { const yy = y0 + ((hash(i, 8) * 14 - cy * 0.55 + 1e4) % (hh * 2 + 5)) - 2.5; P.glow(Math.sin(T * 0.1 + i * 2) * 1.4, yy, 2.6, C[2], 0.16, 0.75); }
    P.begin(cam, C[6], canvas.width, canvas.height);
    for (const h of G.holds) if (!h.gone && h.y > y0 - 1 && h.y < y1 + (h.kind === 'lantern' ? 1 : 1.2)) { if (o.target === h) { P.glow(h.x, h.y, 0.85, K.white, -0.55); } hold(h, G, o); }
    for (const t of G.things) if (!t.falls && t.y > y0 - 1 && t.y < y1 + 1) danger(t, G, y0, y1);
    layer(1, WALL + 0.14, 1, 0, 0);
    for (const t of G.things) if (t.falls) danger(t, G, y0, y1);
    // where the leap will go
    if (o.path) { const p = o.path, m = p.length / 2, c = o.target ? [1.4, 1.4, 1.4] : [1.35, 0.85, 0.6]; for (let i = 3; i < m; i += 4) { const a = 1 - (i / m) * 0.55; P.ball(p[i * 2], p[i * 2 + 1], 0.066 * (1 - (i / m) * 0.35) + 0.026, K.ink, 0.8 * a); P.ball(p[i * 2], p[i * 2 + 1], 0.066 * (1 - (i / m) * 0.35), c, a); } if (o.target) { const h = o.target, tx = h.kind === 'beam' ? p[p.length - 2] : h.x, ty = h.kind === 'beam' ? h.y + 0.2 : h.y, r = 0.33 + 0.03 * Math.sin(T * 14); P.ring(tx, ty, r + 0.02, 0.085, K.ink, 0.4); P.ring(tx, ty, r, 0.05, K.white); } }
    climber(G, o);
    // how long this hand still holds
    if (G.state === 'hang' && !G.standing && !o.title) { const g = clamp(G.grip, 0, 1), c = g < 0.35 ? K.warn : g < 0.65 ? K.gold : K.white, r = 0.29 + (g < 0.35 ? 0.03 * Math.sin(T * 24) : 0); P.ring(G.x, G.y, r + 0.025, 0.11, K.ink, 0.45); P.ring(G.x, G.y, r, 0.06, c, 1, g, 0.15); }
    for (const b of bits) { b.t -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t <= 0) continue; const q = Math.min(1, (b.t / b.full) * 1.6); if (b.hard) P.ball(b.x, b.y, b.r * q, b.c); else P.glow(b.x, b.y, b.r * 2.6 * (1.6 - q * 0.6), b.c, b.add ? -q : q * 0.8); } for (let i = bits.length; i--;) if (bits[i].t <= 0) bits.splice(i, 1);
    for (const r of rings) { r.t += dt * 3; if (r.t < 1) P.ring(r.x, r.y, 0.15 + r.r * (1 - (1 - r.t) ** 2), 0.07 * (1 - r.t) + 0.005, r.c, 1 - r.t); } for (let i = rings.length; i--;) if (rings[i].t >= 1) rings.splice(i, 1);
    if (G.blaze && !calm && Math.random() < dt * 40) burst(scarf[6].x, scarf[6].y, 1, 'gold', { v: 0.8, t: 0.6, r: 0.05, g: -2, add: true });
    weather(G, z, y0, hh, hw);
    // rock close to the eye slides past, and the depth below fades away
    const low = blend(C[2], C[1], 0.5); P.tri(cx - hw - 1, y0 - 1, cx + hw + 1, y0 - 1, cx - hw - 1, y0 + 1.9, low, low, low, 0.62, 0.62, 0); P.tri(cx + hw + 1, y0 - 1, cx + hw + 1, y0 + 1.9, cx - hw - 1, y0 + 1.9, low, low, low, 0.62, 0, 0);
    if (edge > 0.02) for (const s of [-1, 1]) P.glow(cx + s * hw, cy, 1.5, K.warn, -0.5 * edge * (0.85 + 0.15 * Math.sin(T * 9)), hh * 1.3); if (flash > 0) P.glow(cx, cy, hh * 3, K.white, -flash * 0.5);
    P.flush();
  }
  function weather(G, z, y0, hh, hw) {
    const gust = G.gust || 0, H = hh * 2 + 1, W = Math.min(hw, 4) * 2; const fall = (i, v, vx) => { const s = 0.7 + hash(i, 41) * 0.6, y = y0 + ((((hash(i, 42) * H - T * v * s - cy * 0.9) % H) + H) % H), x = cx - W / 2 + ((((hash(i, 43) * W + T * vx * s + Math.sin(T + i) * 0.2) % W) + W) % W); return [x, y, s]; };
    if (Math.abs(gust) > 0.4) for (let i = 0; i < 16; i++) { const [x, y] = fall(i + 50, 0.3, gust * 3.2), l = 0.14 * gust; P.limb(x - l, y, x + l, y + 0.02, 0.012, 0.012, K.white, 0.5); }
    if (z === 3) for (let i = 0; i < 46; i++) { const [x, y, s] = fall(i, 15, gust - 1.5); P.limb(x, y, x + 0.05 - gust * 0.03, y + 0.42 * s, 0.009, 0.006, K.white, 0.38); }
    else if (z === 5) for (let i = 0; i < 40; i++) { const [x, y, s] = fall(i, 1.1, gust + 0.3); P.glow(x, y, 0.075 * s, K.white, 0.9); }
    else if (z === 4 || z === 6) for (let i = 0; i < 16; i++) { const [x, y, s] = fall(i, -0.35, 0.15 + gust); P.glow(x, y, 0.11 * s, z === 4 ? K.gold : K.white, -(0.4 + 0.4 * Math.sin(T * 2 + i * 2))); }
    else for (let i = 0; i < 12; i++) { const [x, y, s] = fall(i, 0.55, 0.5 + gust); leafy(x, y, T * s * 1.6 + i, 0.13, blend(now.c[7], now.c[6], hash(i, 44) * 0.7)); }
  }
  return {
    size, draw, burst, pulse, face(d) { face = d; }, squash(n) { squash = n; }, shake(n) { rockT = Math.max(rockT, n); }, flash(n) { flash = n; },
    at(x, y) { return [((x - cx) / (vw / zoom) + 0.5) * W0, (0.5 - (y - cy) / (vh / zoom)) * H0]; },
    get ratio() { return ratio; }, get calls() { return P.calls; }, get ground() { return cy - vh / 2; },
    reset() { bits.length = rings.length = 0; rockT = flash = edge = squash = 0; },
    /* a phone that can't keep up gets a less sharp picture */
    pace(ms) { if (ms > 250) return; slow = ms > 21 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 40 && top > 1) { top = Math.max(1, top - 0.35); slow = 0; size(); } },
  };
}
