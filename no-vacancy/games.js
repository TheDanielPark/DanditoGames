/* The twenty mini games. Each runs on its own phone from the same seed, so everybody gets the same game */
const around = (rng, mean, spread) => Math.max(0, Math.round(mean + (rng() + rng() + rng() - 1.5) * spread));
const ALL = ['flip', 'tiny', 'dark', 'steam', 'quake', 'cards', 'gull', 'late'];
const wallpaper = (c, a, b, step = 36) => { c.fillStyle = a; c.fillRect(0, 0, W, H); c.fillStyle = b; for (let x = 0; x < W; x += step * 2) c.fillRect(x, 0, step, H); };
const glow = (c, x, y, r, f) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, f); g.addColorStop(1, f.replace(/[^,]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const GAMES = {};

/* ---------- 1. Bag Drop: stack suitcases ---------- */
const BAGS = [['#b5462f', '#7f2b20'], ['#1f7f86', '#12525a'], ['#d99a2b', '#966314'], ['#6b4a8f', '#452c63'], ['#4f7d45', '#31532b'], ['#c95f86', '#8c3a5b'], ['#8a5a35', '#5b3820']];
const suitcase = (c, x, y, w, k) => {
  const [a, b] = BAGS[k % BAGS.length], h = 34; rr(c, x - 14, y - 7, 28, 12, 5); c.lineWidth = 4; c.strokeStyle = '#2b1838'; c.stroke();
  rr(c, x - w / 2, y, w, h, 6, a); c.fillStyle = b; c.fillRect(x - w / 2, y + h - 9, w, 5); rr(c, x - w / 2 + 3, y + 3, w - 6, 5, 3, 'rgba(255,255,255,.25)');
  if (k % 3 === 0) { c.fillStyle = '#e8c27a'; c.fillRect(x - w * .3, y, 7, h); c.fillRect(x + w * .3 - 7, y, 7, h); rr(c, x - w * .3 - 1, y + 13, 9, 8, 2, '#8a5a24'); rr(c, x + w * .3 - 8, y + 13, 9, 8, 2, '#8a5a24'); }
  else if (k % 3 === 1) { c.save(); c.translate(x - w * .22, y + 17); c.rotate(-.2); rr(c, -11, -8, 22, 16, 2, '#f6e6c4'); oval(c, 0, 0, 5, 5, '#c8453a'); c.restore(); c.save(); c.translate(x + w * .25, y + 18); c.rotate(.25); rr(c, -9, -7, 18, 14, 7, '#8fd3ea'); c.restore(); }
  else { c.fillStyle = b; for (let i = 1; i < 6; i++) c.fillRect(x - w / 2 + i * w / 6 - 1, y + 2, 2, h - 4); }
  for (const s of [-1, 1]) { rr(c, x + s * (w / 2 - 5) - 5, y + h - 8, 10, 8, 2, '#e3b341'); rr(c, x + s * (w / 2 - 5) - 5, y, 10, 7, 2, '#e3b341'); }
};
GAMES.bags = {
  name: 'Bag Drop', place: 'The lobby', dur: () => 28, unit: 'bags', max: 120, curses: ALL,
  rules: ['Tap to drop the swinging suitcase.', 'If it lands mostly off the pile, it falls and costs you time.', 'Dead center counts twice.'],
  bot: (rng) => around(rng, 20, 10),
  start({ rng, bits }) {
    const back = scene((c) => { wallpaper(c, '#8f2f45', '#862a40'); glow(c, 180, 90, 230, 'rgba(255,200,120,.45)'); for (const x of [30, 330]) { c.fillStyle = '#e8b878'; c.fillRect(x - 16, 0, 32, H); c.fillStyle = '#c98f58'; c.fillRect(x + 4, 0, 12, H); } c.fillStyle = '#5a1832'; c.fillRect(0, 400, W, 20); });
    const bag = (i) => ({ w: 92 + Math.floor(rng() * 50), k: i + Math.floor(rng() * 3) });
    const pile = []; let n = 0, now = bag(0), a = rng() * 6, fall = null, wait = 0, cam = 0, score = 0; const top = () => pile.length ? pile[pile.length - 1] : { x: 180, w: 150 }, yOf = (i) => 404 - (i + 1) * 34;
    const drop = () => { if (fall || wait > 0) return; fall = { x: 180 + Math.sin(a) * 118, y: 60, v: 0 }; };
    return {
      get score() { return score; }, down: drop, key: (k, on) => on && k === 'space' && drop(),
      step(dt) {
        a += dt * (1.9 + Math.min(1.9, n * .07)); wait -= dt;
        const aim = Math.max(0, pile.length * 34 - 170); cam += (aim - cam) * Math.min(1, dt * 6);
        if (!fall) return;
        fall.v += 2600 * dt; fall.y += fall.v * dt;
        if (fall.miss) { fall.x += fall.miss * 120 * dt; fall.r = (fall.r || 0) + fall.miss * 4 * dt; if (fall.y > 640) { fall = null; now = bag(++n); wait = .45; } return; }
        const y = yOf(pile.length) + cam;
        if (fall.y >= y) {
          const t = top(), off = fall.x - t.x, room = Math.min(t.w, now.w) / 2 + Math.abs(t.w - now.w) * .1;
          if (Math.abs(off) > room * .86) { fall.miss = Math.sign(off); fall.v = -150; beep.bad(); bits.word('Oops', clamp(fall.x, 60, 300), y, '#ffb3a6'); return; }
          const neat = Math.abs(off) < 7; score += neat ? 2 : 1; pile.push({ x: neat ? t.x : fall.x, w: now.w, k: now.k }); bits.word(neat ? '+2' : '+1', fall.x, y - 20, neat ? '#ffe27a' : '#fff', neat ? 30 : 22); if (neat) { bits.burst(fall.x, y + 30, '#ffe27a'); beep.good(); } else beep.thud();
          fall = null; now = bag(++n);
        }
      },
      draw(c) {
        back(c); const y0 = cam; c.save(); c.translate(0, y0);
        c.fillStyle = '#4a1428'; c.fillRect(0, 440, W, 400); c.fillStyle = '#6b1f38'; c.fillRect(0, 440, W, 8); rr(c, 92, 404, 176, 10, 5, '#e3b341'); for (const x of [112, 248]) { oval(c, x, 428, 12, 12, '#2b1838'); oval(c, x, 428, 5, 5, '#e3b341'); } line(c, [[96, 404], [96, 260]], '#c98f2c', 6); line(c, [[264, 404], [264, 260]], '#c98f2c', 6);
        pile.forEach((b, i) => { const y = yOf(i); if (y + cam < 540) suitcase(c, b.x, y, b.w, b.k); }); c.restore();
        const x = 180 + Math.sin(a) * 118; c.fillStyle = '#e3b341'; c.fillRect(0, 14, W, 8); c.fillStyle = '#a8741c'; c.fillRect(0, 19, W, 3);
        if (fall) { c.save(); c.translate(fall.x, fall.y + 17); c.rotate(fall.r || 0); suitcase(c, 0, -17, now.w, now.k); c.restore(); line(c, [[x, 20], [x, 44]], '#f6e6c4', 3); }
        else { line(c, [[x, 20], [x, 54]], '#f6e6c4', 3); if (wait <= 0) suitcase(c, x, 60, now.w, now.k); }
        rr(c, x - 13, 8, 26, 18, 5, '#2b1838');
      }
    };
  }
};

/* ---------- 2. Key Rack: remember the keys ---------- */
GAMES.keys = {
  name: 'Key Rack', place: 'The front desk', dur: () => 38, unit: 'keys', max: 200, curses: ALL.filter((x) => x !== 'dark'),
  rules: ['Watch which keys light up, and in what order.', 'Tap them in the same order.', 'Every key you get right is a point, and the list grows.'],
  bot: (rng) => around(rng, 23, 14),
  start({ rng, bits }) {
    const at = (i) => [75 + i % 3 * 105, 104 + Math.floor(i / 3) * 104], back = scene((c) => {
      c.fillStyle = '#4b2a1c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? '#53301f' : '#47271a'; c.fillRect(0, i * 28, W, 27); } rr(c, 14, 40, 332, 430, 12, '#6e4029'); rr(c, 20, 46, 320, 418, 9, '#3a1e16'); glow(c, 180, 60, 220, 'rgba(255,190,100,.3)');
      for (let i = 0; i < 12; i++) { const [x, y] = at(i); rr(c, x - 48, y - 46, 96, 96, 7, '#5b3322'); rr(c, x - 43, y - 41, 86, 86, 5, '#2b1512'); rr(c, x - 19, y - 41, 38, 15, 3, '#e3b341'); write(c, 201 + i, x, y - 33, 12, '#3a1e16', { font: 'Figtree', weight: 800 }); oval(c, x, y - 18, 4, 4, '#f0d28a'); } });
    let len = 3, seq = [], t = 0, mode = 'show', at_ = 0, score = 0, lit = -1, flash = 0, bad = -1; const fresh = () => { seq = []; while (seq.length < len) { const k = Math.floor(rng() * 12); if (k !== seq[seq.length - 1]) seq.push(k); } mode = 'show'; t = -.5; at_ = 0; }; fresh();
    return {
      get score() { return score; },
      step(dt) { t += dt; flash -= dt; if (mode === 'show') { const k = Math.max(.34, .58 - len * .025), i = Math.floor(t / k), on = t >= 0 && t % k < k * .78 && i < len ? seq[i] : -1; if (on !== lit && on >= 0) tone(330 + on * 45, 0, .16, .09, 'triangle'); lit = on; if (i >= len) { mode = 'tap'; lit = -1; } } else if (mode === 'wait' && t > .6) fresh(); },
      down(x, y) {
        if (mode !== 'tap') return; const k = [...Array(12).keys()].find((i) => { const [a, b] = at(i); return Math.abs(x - a) < 51 && Math.abs(y - b - 2) < 51; }); if (k === undefined) return;
        if (k === seq[at_]) { score++; at_++; lit = k; flash = .18; tone(330 + k * 45, 0, .14, .09, 'triangle'); const [a, b] = at(k); bits.word('+1', a, b - 30, '#ffe27a'); if (at_ === len) { len++; mode = 'wait'; t = 0; beep.good(); } }
        else { bad = k; flash = .5; mode = 'wait'; t = -.3; len = Math.max(3, len - 1); beep.bad(); }
      },
      draw(c) {
        back(c); if (mode === 'tap' && flash <= 0) lit = -1;
        for (let i = 0; i < 12; i++) { const [x, y] = at(i), on = i === lit, no = i === bad && flash > 0; if (on) glow(c, x, y, 70, 'rgba(255,214,110,.9)'); c.save(); c.translate(x, y - 16); c.rotate(on ? Math.sin(t * 30) * .12 : 0); c.lineWidth = 3.5; c.strokeStyle = on ? '#fff3c4' : '#c9a24a'; oval(c, 0, 8, 6, 6); c.stroke(); poly(c, [[-12, 18], [0, 12], [12, 18], [15, 52], [-15, 52]], no ? '#ff4a3d' : on ? '#ffd23c' : ['#b3202f', '#1f7f86', '#7a4a8f'][i % 3]); write(c, 201 + i, 0, 38, 12, on ? '#3a1e16' : '#fff', { font: 'Figtree', weight: 800 }); c.restore(); }
        write(c, mode === 'show' ? 'Watch' : mode === 'tap' ? 'Your turn' : bad >= 0 && flash > 0 ? 'Wrong key' : 'Right', 180, 22, 20, mode === 'tap' ? '#ffe27a' : '#f6e6c4'); for (let i = 0; i < len; i++) oval(c, 180 + (i - (len - 1) / 2) * 15, 484, 4.5, 4.5, i < at_ ? '#ffe27a' : '#8a5a3c'); if (flash <= 0) bad = -1;
      }
    };
  }
};

/* ---------- 3. Late Checkout: run down the corridor ---------- */
GAMES.run = {
  name: 'Late Checkout', place: 'The third floor', dur: () => 32, unit: 'points', max: 300, swaps: true, curses: ['mirror', 'mirror', ...ALL],
  rules: ['You are riding a luggage cart. Tap the left or right side to change lanes.', 'Grab the coins, 1 point each.', 'Hitting something costs 3 points and slows you down.'],
  bot: (rng) => around(rng, 54, 30),
  start({ rng, bits, me }) {
    const back = scene((c) => {
      c.fillStyle = '#16323a'; c.fillRect(0, 0, W, H); const V = [180, 132];
      poly(c, [[0, 0], [360, 0], [214, 110], [146, 110]], '#f0d9a8'); poly(c, [[0, 0], [146, 110], [146, 154], [0, 500]], '#1f7f7c'); poly(c, [[360, 0], [214, 110], [214, 154], [360, 500]], '#176663'); rr(c, 146, 110, 68, 46, 0, '#ffcf6b'); rr(c, 162, 118, 36, 38, 0, '#7d2f43'); oval(c, 180, 126, 5, 5, '#ffe7a6');
      for (const s of [-1, 1]) for (const [a, b] of [[34, 50], [60, 84], [106, 154]]) { const x = (d) => 180 + s * d, top = (d) => V[1] - d * .52, bot = (d) => V[1] + d * 1.55; poly(c, [[x(a), top(a)], [x(b), top(b)], [x(b), bot(b)], [x(a), bot(a)]], s < 0 ? '#8c3f45' : '#6e2f3a'); const m = mix(a, b, s < 0 ? .84 : .84); oval(c, x(m), V[1] + m * .58, 2 + m * .02, 2 + m * .03, '#e3b341'); glow(c, x(b + 6), V[1] - b * .3, 20 + b * .4, 'rgba(255,214,130,.6)'); }
      poly(c, [[146, 154], [214, 154], [420, 500], [-60, 500]], '#8f2438'); });
    const X = (lane, k) => 180 + lane * (22 + 104 * k), Y = (k) => 152 + 316 * k, per = (z) => 1 / (1 + z * 5.2); // z: 0 here, 1 at the far end
    let lane = 0, x = 0, things = [], next = .3, v = .52, slow = 0, score = 0, roll = 0, hurt = 0, row = 0;
    const go = (d) => { const to = clamp(lane + d, -1, 1); if (to !== lane) { lane = to; beep.tick(); } };
    return {
      get score() { return score; }, down: (px) => go(px < 180 ? -1 : 1), key: (k, on) => on && (k === 'left' ? go(-1) : k === 'right' && go(1)),
      step(dt, t) {
        slow = Math.max(0, slow - dt); hurt -= dt; const s = (v + t * .0125) * (slow ? .35 : 1); roll += s * dt; x += (lane - x) * Math.min(1, dt * 14); next -= s * dt;
        if (next < 0) { next = .3; row++; const block = Math.floor(rng() * 3) - 1, two = rng() < Math.min(.55, row * .022), free = [-1, 0, 1].filter((l) => l !== block), b2 = free[Math.floor(rng() * 2)], coin = two ? free.find((l) => l !== b2) : b2; things.push({ l: block, z: 1, k: Math.floor(rng() * 3) }); if (two) things.push({ l: b2, z: 1, k: Math.floor(rng() * 3) }); for (let i = 0; i < 2; i++) things.push({ l: coin, z: 1 + i * .09, coin: 1 }); }
        for (const o of things) { const was = o.z; o.z -= s * dt; if (was > .015 && o.z <= .015 && Math.abs(x - o.l) < .55) { if (o.coin) { o.got = 1; score++; tone(900, 0, .08, .05, 'triangle', 1300); bits.word('+1', X(x, 1), 380, '#ffe27a', 18); } else if (hurt <= 0) { o.got = 1; const d = Math.min(3, score); score -= d; slow = 1; hurt = 1.2; beep.bad(); bits.burst(X(x, 1), 430, '#fff', 12); bits.word(d ? '-' + d : 'Crash', X(x, 1), 370, '#ffb3a6', 26); } } }
        things = things.filter((o) => o.z > -.06 && !o.got);
      },
      draw(c, t) {
        back(c); c.save(); c.beginPath(); c.moveTo(146, 154); c.lineTo(214, 154); c.lineTo(420, 500); c.lineTo(-60, 500); c.clip();
        for (let i = 9; i >= 0; i--) { const z = i / 8 - roll % .125, a = per(Math.max(0, z)), b = per(Math.max(0, z + .05)); if (z < -.05) continue; for (const l of [-.5, .5]) poly(c, [[X(l, a) - 4 * a, Y(a)], [X(l, a) + 4 * a, Y(a)], [X(l, b) + 4 * b, Y(b)], [X(l, b) - 4 * b, Y(b)]], '#e3b341'); } c.restore();
        line(c, [[146, 154], [-60, 500]], '#e3b341', 3); line(c, [[214, 154], [420, 500]], '#e3b341', 3);
        for (const o of [...things].sort((a, b) => b.z - a.z)) {
          if (o.z > 1) continue; const k = per(Math.max(-.02, o.z)), px = X(o.l, k), py = Y(k), s = k; c.save(); c.translate(px, py); c.scale(s, s); oval(c, 0, 2, 44, 9, 'rgba(20,0,20,.35)');
          if (o.coin) { const f = Math.abs(Math.cos(t * 5 + o.z * 9)); oval(c, 0, -34, 17 * f + 3, 19, '#b87a14'); oval(c, 0, -36, 15 * f + 2, 17, '#ffd23c'); if (f > .5) write(c, '$', 0, -35, 19, '#a86a0c'); }
          else if (o.k === 0) { rr(c, -42, -78, 84, 70, 6, '#e9e4da'); rr(c, -42, -78, 84, 12, 5, '#fff'); for (const [i, f] of ['#8fd3ea', '#f3a7b5', '#fff'].entries()) { rr(c, -36, -60 + i * 15, 46, 12, 4, f); } rr(c, 14, -60, 24, 46, 8, '#3a78b5'); for (const q of [-30, 30]) oval(c, q, -4, 8, 8, '#2b1838'); rr(c, -30, -96, 16, 20, 4, '#1f9e9a'); rr(c, -8, -92, 12, 16, 4, '#e57b2c'); }
          else if (o.k === 1) { poly(c, [[-30, 0], [-12, -74], [12, -74], [30, 0]], '#ffd23c'); poly(c, [[12, -74], [30, 0], [38, -6], [18, -72]], '#c98f14'); poly(c, [[-15, -22], [0, -54], [15, -22]], '#2b1838'); write(c, '!', 0, -33, 18, '#ffd23c'); }
          else { rr(c, -34, -36, 68, 8, 4, '#c9ced8'); oval(c, 0, -38, 30, 26, '#dfe4ec'); c.fillStyle = '#c9ced8'; c.fillRect(-34, -38, 68, 8); oval(c, 0, -64, 5, 5, '#f4f7fb'); oval(c, -10, -52, 6, 9, '#fff'); for (const q of [-22, 22]) line(c, [[q, -30], [q * 1.1, 0]], '#8c93a3', 5); }
          c.restore();
        }
        const px = X(x, 1), tilt = (lane - x) * .25; c.save(); c.translate(px, 462); c.rotate(tilt + (hurt > .6 ? Math.sin(t * 50) * .12 : 0)); oval(c, 0, 22, 46, 9, 'rgba(20,0,20,.4)'); guest(c, me.l, 0, -46, 88); rr(c, -42, 2, 84, 13, 6, '#e3b341'); rr(c, -42, 9, 84, 6, 3, '#a8741c'); line(c, [[-40, 4], [-40, -74], [-20, -98], [20, -98], [40, -74], [40, 4]], '#e3b341', 5); for (const q of [-30, 30]) { oval(c, q, 22, 8, 8, '#2b1838'); oval(c, q, 22, 3, 3, '#e3b341'); } c.restore();
      }
    };
  }
};

/* ---------- 4. Pest Control ---------- */
GAMES.pests = {
  name: 'Pest Control', place: 'The kitchen', dur: () => 26, unit: 'points', max: 300, curses: ALL,
  rules: ['Squash the roaches before they get away. 1 point each.', 'The golden ones are fast and worth 4.', 'Leave the chef’s lobster alone. Hitting it costs 5.'],
  bot: (rng) => around(rng, 34, 24),
  start({ rng, bits }) {
    const back = scene((c) => { for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#e9ddc2' : '#2f7f7a'; c.fillRect(x * 45, y * 50, 45, 50); c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(x * 45 + 3, y * 50 + 3, 39, 3); } const g = c.createRadialGradient(150, 180, 60, 180, 250, 340); g.addColorStop(0, 'rgba(255,240,200,.25)'); g.addColorStop(1, 'rgba(20,0,40,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    let list = [], marks = [], next = .2, score = 0, n = 0;
    const add = () => { const side = Math.floor(rng() * 4), r = rng(), kind = ++n % 9 === 0 ? 'gold' : n % 5 === 0 ? 'lobster' : 'roach', x = side === 0 ? -24 : side === 1 ? 384 : 30 + r * 300, y = side === 2 ? -24 : side === 3 ? 524 : 50 + r * 400; list.push({ kind, x, y, a: Math.atan2(250 + (rng() - .5) * 240 - y, 180 + (rng() - .5) * 180 - x), v: kind === 'gold' ? 250 : kind === 'lobster' ? 75 : 95 + n * 1.6 + rng() * 50, turn: .5, w: rng() * 6, t: 0 }); };
    return {
      get score() { return score; },
      step(dt, t) { next -= dt; if (next < 0) { add(); if (t > 9) add(); next = Math.max(.24, .5 - t * .012); } for (const b of list) { b.t += dt; b.turn -= dt; if (b.turn < 0) { b.a += (rng() - .5) * (b.kind === 'lobster' ? .8 : 2); b.turn = .25 + rng() * .5; } b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; } list = list.filter((b) => b.x > -40 && b.x < 400 && b.y > -40 && b.y < 540); marks = marks.filter((m) => (m.t -= dt) > 0); },
      down(x, y) {
        const near = list.map((b) => [Math.hypot(b.x - x, b.y - y) - (b.kind === 'lobster' ? -8 : 0), b]).sort((a, b) => a[0] - b[0])[0]; if (!near || near[0] > 38) { marks.push({ x, y, t: .2, miss: 1 }); return; } const b = near[1]; list = list.filter((o) => o !== b);
        if (b.kind === 'lobster') { const d = Math.min(5, score); score -= d; beep.bad(); bits.word('-' + d, b.x, b.y, '#ffb3a6', 30); } else { const d = b.kind === 'gold' ? 4 : 1; score += d; beep.thud(); if (d > 1) beep.good(); bits.word('+' + d, b.x, b.y - 10, d > 1 ? '#ffe27a' : '#fff', d > 1 ? 30 : 20); bits.burst(b.x, b.y, d > 1 ? '#ffd23c' : '#8fae3c', 6, 90); marks.push({ x: b.x, y: b.y, t: 2.5 }); }
      },
      draw(c, t) {
        back(c); for (const m of marks) { c.globalAlpha = Math.min(1, m.t * 2); if (m.miss) { c.lineWidth = 3; c.strokeStyle = '#fff'; oval(c, m.x, m.y, 20 - m.t * 50, 20 - m.t * 50); c.stroke(); } else { oval(c, m.x, m.y, 15, 11, '#6f8a2c'); oval(c, m.x + 12, m.y + 8, 5, 4, '#6f8a2c'); oval(c, m.x - 13, m.y + 4, 4, 5, '#6f8a2c'); } } c.globalAlpha = 1;
        for (const b of list) {
          c.save(); c.translate(b.x, b.y); c.rotate(b.a); const k = Math.sin(b.t * 32 + b.w) * 4; oval(c, 2, 6, 24, 13, 'rgba(20,0,30,.3)');
          if (b.kind === 'lobster') { c.rotate(Math.PI); for (const s of [-1, 1]) { line(c, [[-22, s * 8], [-38, s * 20], [-46, s * 14]], '#a8231c', 6); oval(c, -50, s * 15, 13, 9, '#d8392c'); poly(c, [[-64, s * 15], [-50, s * 12], [-50, s * 19]], '#5a1018'); for (const q of [-6, 4, 14]) line(c, [[q, s * 9], [q + k * .5, s * 22]], '#a8231c', 3); line(c, [[-24, s * 3], [-60, s * 34]], '#a8231c', 1.5); } oval(c, 0, 0, 26, 14, '#d8392c'); for (const q of [4, 12, 20]) line(c, [[q, -11], [q + 3, 0], [q, 11]], '#a8231c', 2); oval(c, 30, 0, 9, 6, '#d8392c'); poly(c, [[34, 0], [48, -12], [48, 12]], '#c22a22'); oval(c, -19, -6, 3, 3, '#14101c'); oval(c, -19, 6, 3, 3, '#14101c'); oval(c, -4, -6, 12, 3, 'rgba(255,255,255,.3)'); }
          else { const g = b.kind === 'gold', A = g ? '#ffd23c' : '#6b3418', B = g ? '#c98a10' : '#43200f'; for (const s of [-1, 1]) { for (const [i, q] of [-9, 0, 9].entries()) line(c, [[q, s * 7], [q + (i % 2 ? k : -k), s * 17], [q - 5 + (i % 2 ? k : -k), s * 21]], B, 2.5); line(c, [[17, s * 3], [32, s * 11 + k * .4]], B, 1.5); } oval(c, -2, 0, 19, 10.5, A); oval(c, 15, 0, 7, 7, B); line(c, [[10, 0], [-20, 0]], B, 1.5); oval(c, -3, -5, 11, 2.5, 'rgba(255,255,255,.35)'); if (g) { c.globalAlpha = .6 + Math.sin(t * 14) * .4; write(c, '✦', -2, -16, 12, '#fff'); c.globalAlpha = 1; } }
          c.restore();
        }
      }
    };
  }
};

/* ---------- 5. Elevator Operator ---------- */
GAMES.lift = {
  name: 'Going Up', place: 'The old elevator', dur: () => 34, unit: 'stops', max: 80, curses: ALL,
  rules: ['Hold the top half to go up, the bottom half to go down. Let go to brake.', 'Stop level with the lit floor to open the doors.', 'The elevator is old. It slides.'],
  bot: (rng) => around(rng, 11, 6),
  start({ rng, bits }) {
    const F = 8, h = 58, fy = (f) => 478 - f * h, looks = shuffle([...Array(48).keys()], rng);
    const back = scene((c) => { c.fillStyle = '#241536'; c.fillRect(0, 0, W, H); for (let f = 0; f < F; f++) { const y = fy(f); c.fillStyle = ['#8f3f4c', '#2c6f72', '#a8732c', '#5b4687'][f % 4]; c.fillRect(0, y - h + 6, 128, h - 6); c.fillRect(232, y - h + 6, 128, h - 6); c.fillStyle = 'rgba(0,0,0,.18)'; for (const x of [10, 50, 90, 250, 290, 330]) c.fillRect(x, y - h + 6, 18, h - 6); c.fillStyle = '#f0d9a8'; c.fillRect(0, y, 128, 6); c.fillRect(232, y, 128, 6); glow(c, 60, y - 48, 50, 'rgba(255,220,140,.4)'); rr(c, 300, y - 42, 28, 42, 2, '#3a1630'); oval(c, 322, y - 20, 2, 2, '#e3b341'); write(c, f + 1, 268, y - 26, 20, 'rgba(255,255,255,.55)'); } c.fillStyle = '#120b1f'; c.fillRect(128, 0, 104, H); for (let y = 0; y < H; y += 20) { c.fillStyle = '#2a1d3e'; c.fillRect(134, y, 5, 12); c.fillRect(221, y, 5, 12); } });
    let y = fy(0), v = 0, press = 0, stay = 0, score = 0, k = 0, rider = null, from = 0, to = 0, doors = 0, hum = 0;
    const next = (f) => { let n; do n = Math.floor(rng() * F); while (Math.abs(n - f) < 2); return n; }; let wait = { f: next(0), l: looks[0] }; to = wait.f;
    return {
      get score() { return score; }, down: (px, py) => { press = py < 250 ? -1 : 1; }, move: (px, py, held) => { if (held) press = py < 250 ? -1 : 1; }, up: () => { press = 0; }, key: (q, on) => { if (q === 'up' || q === 'down') press = on ? (q === 'up' ? -1 : 1) : 0; },
      step(dt) {
        if (doors > 0) { doors -= dt; return; } v += press * 620 * dt; if (!press) v *= Math.exp(-2.7 * dt); v = clamp(v, -400, 400); y += v * dt; if (y < fy(F - 1)) { y = fy(F - 1); v = 0; } if (y > fy(0)) { y = fy(0); v = 0; } hum += dt;
        if (Math.abs(y - fy(to)) < 9 && Math.abs(v) < 30) stay += dt; else stay = 0;
        if (stay > .22) { stay = 0; v = 0; y = fy(to); doors = .55; score++; bits.word('+1', 180, y - 60, '#ffe27a', 26); tone(988, 0, .3, .08, 'sine'); tone(784, .16, .4, .07, 'sine'); if (rider === null) { rider = wait.l; from = to; to = next(from); wait = null; } else { rider = null; const f = next(to); wait = { f, l: looks[++k % 48] }; to = f; } }
      },
      draw(c, t) {
        back(c); const ty = fy(to), on = .55 + Math.sin(t * 7) * .25; c.globalAlpha = on; c.lineWidth = 5; c.strokeStyle = '#ffd23c'; c.strokeRect(130, ty - h + 7, 100, h - 4); c.globalAlpha = 1; poly(c, [[122, ty - 24], [106, ty - 34], [106, ty - 14]], '#ffd23c'); poly(c, [[238, ty - 24], [254, ty - 34], [254, ty - 14]], '#ffd23c');
        if (wait) { guest(c, wait.l, 70, fy(wait.f) - 24, 48); rr(c, 20, fy(wait.f) - 48, 30, 24, 8, '#fff'); write(c, 'Up?', 35, fy(wait.f) - 36, 10, '#2b1838', { font: 'Figtree', weight: 800 }); }
        line(c, [[180, 0], [180, y - h]], '#8c93a3', 3); rr(c, 138, y - h + 8, 84, h - 6, 5, '#c98f2c'); rr(c, 144, y - h + 14, 72, h - 18, 3, '#ffe7b0'); if (rider !== null) { guest(c, rider, 180, y - 20, 44); rr(c, 196, y - 49, 22, 20, 7, '#fff'); write(c, to + 1, 207, y - 38, 13, '#b3202f'); } const d = doors > 0 ? 6 : 24; c.globalAlpha = .55; c.fillStyle = '#a8741c'; for (const q of [0, 1, 2, 3]) { c.fillRect(144 + q * d * .32, y - h + 14, 2, h - 18); c.fillRect(214 - q * d * .32, y - h + 14, 2, h - 18); } c.globalAlpha = 1; c.fillStyle = '#7a4f10'; c.fillRect(138, y + 1, 84, 3);
        for (const [s, py] of [[-1, 30], [1, 470]]) { oval(c, 334, py, 20, 20, press === s ? '#ffd23c' : 'rgba(20,10,34,.7)'); poly(c, [[334, py + s * 9], [325, py - s * 5], [343, py - s * 5]], press === s ? '#2b1838' : '#ffd23c'); }
      }
    };
  }
};

/* ---------- 6. Lost Guest: find the face ---------- */
GAMES.find = {
  name: 'Lost Guest', place: 'The ballroom', dur: () => 32, unit: 'found', max: 100, curses: ALL,
  rules: ['Find the guest on the poster in the crowd and tap them.', 'Careful: some guests have a twin in other colors.', 'A wrong tap freezes you for a moment.'],
  bot: (rng) => around(rng, 12, 7),
  start({ rng, bits }) {
    const back = scene((c) => { wallpaper(c, '#3a2a6b', '#352662', 30); glow(c, 180, 200, 300, 'rgba(255,170,120,.4)'); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#7a4a2a' : '#6b3f24'; c.fillRect(0, 440 + i * 8, W, 8); } });
    let crowd = [], want = 0, score = 0, n = 0, ice = 0, t0 = 0, now = 0;
    const fresh = () => { const many = Math.min(26, 8 + n * 2), all = shuffle([...Array(48).keys()], rng); want = all[0]; const twin = (want + 24) % 48, l = [want, twin, ...all.slice(1).filter((x) => x !== twin)].slice(0, many), cols = many < 13 ? 3 : many < 21 ? 4 : 5, rows = Math.ceil(many / cols), size = Math.min(372 / cols * 1.06, 380 / rows * 1.18), spots = shuffle([...Array(cols * rows).keys()], rng); crowd = l.map((k, i) => { const s = spots[i]; return { k, s: size, x: (s % cols + .5) * W / cols + (rng() - .5) * 20, y: 128 + (Math.floor(s / cols) + .5) * 366 / rows + (rng() - .5) * 20, w: rng() * 6, v: n > 5 ? (rng() - .5) * 60 : 0 }; }).sort((a, b) => a.y - b.y); t0 = now; n++; }; fresh();
    return {
      get score() { return score; }, step(dt, t) { now = t; ice -= dt; for (const g of crowd) { g.x += g.v * dt; if (g.x < 24 || g.x > 336) g.v = -Math.sign(g.x - 180) * Math.abs(g.v); } },
      down(x, y) { if (ice > 0 || y < 104) return; const g = [...crowd].reverse().find((o) => Math.abs(x - o.x) < o.s * .42 && Math.abs(y - o.y) < o.s * .48); if (!g) return; if (g.k === want) { score++; beep.good(); bits.word('+1', g.x, g.y - 20, '#ffe27a', 30); bits.burst(g.x, g.y, '#ffe27a', 12); fresh(); } else { ice = 1.1; beep.bad(); bits.word('Not me', clamp(g.x, 60, 300), g.y, '#ffb3a6'); } },
      draw(c, t) {
        back(c); for (const g of crowd) { oval(c, g.x, g.y + g.s * .5, g.s * .4, g.s * .08, 'rgba(10,0,30,.35)'); guest(c, g.k, g.x, g.y + Math.sin(t * 3 + g.w) * 3, g.s); }
        rr(c, 0, 0, W, 104, 0, '#1b1230'); c.save(); c.translate(98, 52); c.rotate(-.04); rr(c, -42, -48, 84, 98, 3, '#f6e6c4'); guest(c, want, 0, 4, 82); oval(c, 0, -46, 5, 5, '#c8321f'); c.restore(); write(c, 'Seen this', 232, 38, 20, '#ffd98a'); write(c, 'guest?', 232, 62, 20, '#ffd98a');
        if (ice > 0) { c.fillStyle = 'rgba(150,20,40,.35)'; c.fillRect(0, 104, W, 396); }
      }
    };
  }
};

/* ---------- 7. Pillow Fight: one against one ---------- */
const MOVES = [{ name: 'Swing', c: '#e4573d', p: 3, beats: 1 }, { name: 'Grab', c: '#e3a021', p: 2, beats: 2 }, { name: 'Duck', c: '#1f9e9a', p: 1, beats: 0 }];
const waitFor = (n) => 1.8 + n * .12; // long enough for everybody's plan to reach everybody
const foeOf = (g, p) => { // someone from another team, the same pairs on every phone; if the teams don't match up, some guests fight two
  const ps = inGame(g).sort((a, b) => a.s - b.s), T = Math.max(...ps.map((q) => q.tm)) + 1, by = Array.from({ length: T }, (_, t) => ps.filter((q) => q.tm === t)), pairs = {}; let left = by.map((l) => [...l]);
  for (;;) { const o = left.map((l, t) => t).filter((t) => left[t].length).sort((a, b) => left[b].length - left[a].length); if (o.length < 2) break; const a = left[o[0]].shift(), b = left[o[1]].shift(); pairs[a.i] = b; pairs[b.i] = a; }
  for (const q of left.flat()) { const o = ps.filter((x) => x.tm !== q.tm); pairs[q.i] = o[q.s % o.length]; } return pairs[p.i];
};
const plan = (g, p, k) => { const s = p.pk?.split('|')[k]; if (/^[0-2]{3}$/.test(s || '')) return [...s].map(Number); const r = rngOf(seedFor(g, 200 + p.s * 2 + k)); return [0, 0, 0].map(() => Math.floor(r() * 3)); }; // no plan: fighting half asleep
const bout = (a, b) => a === b ? 0 : MOVES[a].beats === b ? MOVES[a].p : 0;
GAMES.pillow = {
  name: 'Pillow Fight', place: 'Room 217', dur: (n) => Math.round(36 + waitFor(n) * 2), unit: 'points', max: 18, curses: ['flip', 'tiny', 'steam', 'quake', 'cards', 'gull', 'late'], picks: (rng) => [0, 1].map(() => [0, 0, 0].map(() => Math.floor(rng() * 3)).join('')).join('|'),
  rules: ['One against one. Plan three moves in secret, then watch them happen. Two rounds.', 'Swing beats Grab, 3 points. Grab beats Duck, 2 points. Duck beats Swing, 1 point.', 'The same move twice is nothing for both.'],
  bot: () => 0, judge: (g, p) => { const f = foeOf(g, p); if (!f) return 0; let s = 0; for (const k of [0, 1]) { const a = plan(g, p, k), b = plan(g, f, k); for (let i = 0; i < 3; i++) s += bout(a[i], b[i]); } return s; },
  start(env) {
    const { bits } = env, w = waitFor(env.g.n), T = [[0, 10], [10, 10 + w], [10 + w, 18 + w], [18 + w, 27 + w], [27 + w, 27 + 2 * w], [27 + 2 * w, 35 + 2 * w]]; // plan, wait, fight, plan, wait, fight
    const back = scene((c) => { wallpaper(c, '#a8556b', '#a04f66', 24); glow(c, 50, 90, 150, 'rgba(255,220,150,.75)'); glow(c, 310, 90, 150, 'rgba(255,220,150,.75)'); for (const x of [50, 310]) { poly(c, [[x - 24, 96], [x - 13, 60], [x + 13, 60], [x + 24, 96]], '#ffe7a6'); c.fillStyle = '#6e3722'; c.fillRect(x - 3, 96, 6, 60); } rr(c, 70, 90, 220, 150, 20, '#6e3722'); rr(c, 80, 100, 200, 130, 14, '#8a4a2c'); rr(c, 0, 230, W, 90, 0, '#f6ead6'); rr(c, 0, 262, W, 80, 0, '#2f7f8c'); for (let x = -20; x < 380; x += 40) poly(c, [[x, 302], [x + 20, 282], [x + 40, 302], [x + 20, 322]], '#3f98a5'); c.fillStyle = '#2b1838'; c.fillRect(0, 342, W, 158); });
    const mine = ['', '']; let score = 0, shown = -1, slot = [[], []], swing = 0, res = null, last = null;
    const phase = (t) => { const i = T.findIndex(([a, b]) => t >= a && t < b); return i < 0 ? 5 : i; }, me = () => env.player(), foe = () => foeOf(env.g, me()); let now = 0;
    const send = () => env.pick(mine.join('|')), full = (k) => { while (slot[k].length < 3) slot[k].push(Math.floor(env.rng() * 3)); mine[k] = slot[k].join(''); send(); };
    const pillow = (c, x, y, r, f) => { c.save(); c.translate(x, y); c.rotate(r); rr(c, -34, -24, 68, 48, 18, f); rr(c, -28, -19, 56, 12, 8, 'rgba(255,255,255,.5)'); for (const [a, b] of [[-32, -20], [32, -20], [-32, 20], [32, 20]]) oval(c, a, b, 5, 5, f); c.restore(); };
    return {
      get score() { return score; },
      down(x, y) { const p = phase(now), k = p === 0 ? 0 : p === 3 ? 1 : -1; if (k < 0 || slot[k].length > 2) { return; } if (y > 410 && y < 492) { const m = Math.floor(x / 120); slot[k].push(clamp(m, 0, 2)); beep.tick(); if (slot[k].length === 3) full(k); } else if (y > 350 && y <= 410 && slot[k].length) { slot[k].pop(); beep.tick(); } },
      step(dt, t) {
        now = t; const p = phase(t); swing = Math.max(0, swing - dt * 1.3); for (const k of [0, 1]) if (t > T[k * 3][1] && slot[k].length < 3) full(k);
        if (p === 2 || p === 5) { const k = p === 2 ? 0 : 1, i = Math.floor((t - T[p][0]) / 2.6), id = k * 3 + i; if (i < 3 && id !== shown && t - T[p][0] - i * 2.6 > .7) { shown = id; const a = slot[k][i], b = plan(env.g, foe(), k)[i], won = bout(a, b), lost = bout(b, a); score += won; swing = 1; res = { a, b, won, lost }; last = id; beep.thud(); if (won) { beep.good(); bits.word('+' + won, 100, 150, '#ffe27a', 40); bits.burst(262, 190, '#fff', 22, 180); } else if (lost) { bits.word('+' + lost, 262, 150, '#fff', 30); bits.burst(98, 190, '#fff', 22, 180); } else bits.word('Same', 180, 130, '#fff', 24); } }
        else if (p === 1 || p === 4 || p === 3) res = null;
      },
      draw(c, t) {
        back(c); const p = phase(t), a = me(), b = foe(); if (!b) return; const fight = p === 2 || p === 5, hit = Math.sin(swing * Math.PI), bob = Math.sin(t * 4) * 3, A = res?.a, B = res?.b, du = (m) => swing > .2 && m === 2 ? 36 : 0;
        oval(c, 98, 252, 62, 10, 'rgba(20,0,40,.25)'); oval(c, 262, 252, 62, 10, 'rgba(20,0,40,.25)'); guest(c, a.l, 98 + (A === 1 ? hit * 50 : 0) - (res?.lost ? hit * 18 : 0), 196 + bob + du(A), 122); guest(c, b.l, 262 - (B === 1 ? hit * 50 : 0) + (res?.won ? hit * 18 : 0), 196 - bob + du(B), 122);
        pillow(c, 120 + (A === 0 ? hit * 120 : 0), 236 - (A === 0 ? hit * 40 : 0) + du(A), -.3 + (A === 0 ? hit * 1.4 : 0), TEAMS[a.tm].c); pillow(c, 240 - (B === 0 ? hit * 120 : 0), 236 - (B === 0 ? hit * 40 : 0) + du(B), .3 - (B === 0 ? hit * 1.4 : 0), TEAMS[b.tm].c);
        for (const [q, x] of [[a, 98], [b, 262]]) { rr(c, x - 62, 106, 124, 22, 11, TEAMS[q.tm].d); write(c, q === a ? 'You' : q.n, x, 118, 14, '#fff', { font: 'Figtree', weight: 800 }); }
        write(c, p === 0 ? 'Plan your first three' : p === 3 ? 'Plan your last three' : fight ? 'Fight!' : 'Lights out...', 180, 34, 24, '#fff', { edge: '#5a1832' }); if (!fight && p !== 1 && p !== 4) write(c, Math.max(0, Math.ceil(T[p][1] - t)), 180, 64, 22, '#ffe27a', { edge: '#5a1832' });
        const k = p < 3 ? 0 : 1; for (let i = 0; i < 3; i++) { const m = slot[k][i], x = 180 + (i - 1) * 62, on = fight && last === k * 3 + i; rr(c, x - 27, 352, 54, 50, 10, m === undefined ? '#4a3560' : MOVES[m].c); if (on) { c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); } if (m !== undefined) write(c, MOVES[m].name, x, 377, 14, '#fff', { font: 'Figtree', weight: 800 }); else write(c, i + 1, x, 377, 20, '#8a72a8'); if (fight && last >= k * 3 + i) { const f = plan(env.g, b, k)[i]; rr(c, x - 27, 322, 54, 24, 8, MOVES[f].c); write(c, MOVES[f].name, x, 334, 12, '#fff', { font: 'Figtree', weight: 800 }); } }
        if (!fight) MOVES.forEach((m, i) => { const on = (p === 0 || p === 3) && slot[k].length < 3; c.globalAlpha = on ? 1 : .35; rr(c, 8 + i * 117, 412, 110, 78, 14, m.c); write(c, m.name, 63 + i * 117, 436, 20, '#fff'); write(c, 'beats ' + MOVES[m.beats].name, 63 + i * 117, 458, 12.5, '#fff', { font: 'Figtree', weight: 700 }); write(c, `${m.p} point${m.p > 1 ? 's' : ''}`, 63 + i * 117, 475, 12.5, '#fff', { font: 'Figtree', weight: 700 }); c.globalAlpha = 1; });
        else if (res) write(c, res.won ? 'You got them' : res.lost ? 'Ouch' : 'Nothing', 180, 446, 28, res.won ? '#ffe27a' : '#fff'); else write(c, `${score} point${score === 1 ? '' : 's'}`, 180, 446, 24, '#fff');
      }
    };
  }
};

/* ---------- 8. Towels Down: claim a sunbed nobody else wants ---------- */
const bedsOf = (g) => { const n = clamp(Math.ceil(g.n * .6) + 2, 6, 12), r = rngOf(seedFor(g, 300)); return [0, 1, 2].map(() => shuffle([...Array(n).keys()].map((i) => i < 2 ? 60 - i * 10 : i < 5 ? 40 - (i - 2) * 5 : Math.max(10, 25 - (i - 5) * 5)), r)); };
const towels = (g, p) => { const a = (p.pk || '').split('.'); return [0, 1, 2].map((d) => /^\d+$/.test(a[d] || '') ? +a[d] : -1); };
const sunny = (g, p, d) => { const beds = bedsOf(g), b = towels(g, p)[d]; if (!(b in beds[d])) return 0; return Math.floor(beds[d][b] / inGame(g).filter((q) => towels(g, q)[d] === b).length); };
GAMES.beds = {
  name: 'Towels Down', place: 'The pool', dur: (n) => Math.round(18 + waitFor(n) + 13), unit: 'sun', max: 180, curses: ['flip', 'tiny', 'steam', 'quake', 'cards', 'gull', 'late'],
  rules: ['Put your towel on a sunbed, for three mornings in a row.', 'Sunny beds are worth more, but guests who pick the same bed split its points.', 'Everybody picks in secret. Where will nobody else go?'],
  bot: () => 0, picks: (rng, g) => bedsOf(g).map((b) => { const s = b.map((v) => Math.sqrt(v) * (.15 + rng())); return s.indexOf(Math.max(...s)); }).join('.'), judge: (g, p) => [0, 1, 2].reduce((a, d) => a + sunny(g, p, d), 0),
  start(env) {
    const { bits } = env, beds = bedsOf(env.g), n = beds[0].length, cols = n > 9 ? 4 : 3, rows = Math.ceil(n / cols), my = [-1, -1, -1], R = 18 + waitFor(env.g.n), at = (i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols); return [180 + (i % cols - (inRow - 1) / 2) * (340 / cols), 128 + (r + .5) * 330 / rows]; };
    const bw = 300 / cols, bh = Math.min(112, 300 / rows); let now = 0, d = 0, shown = -1, score = 0;
    const back = scene((c) => { c.fillStyle = '#e9c08a'; c.fillRect(0, 0, W, H); for (let y = 0; y < 13; y++) for (let x = 0; x < 9; x++) { c.fillStyle = (x + y) % 2 ? '#e5b87f' : '#eac594'; c.fillRect(x * 42 - 8, 110 + y * 32, 40, 30); } rr(c, -20, -40, 400, 130, 40, '#f6ead6'); rr(c, -12, -40, 384, 120, 34, '#1fa3ad'); for (const [x, y] of [[40, 24], [120, 52], [210, 18], [300, 48], [250, 66]]) line(c, [[x, y], [x + 12, y - 5], [x + 24, y], [x + 36, y - 5]], 'rgba(255,255,255,.5)', 2.5); });
    return {
      get score() { return score; },
      down(x, y) { if (now > 18) return; for (const k of [0, 1, 2]) if (y > 462 && Math.abs(x - 180 - (k - 1) * 110) < 54) { d = k; beep.tick(); return; } for (let i = 0; i < n; i++) { const [a, b] = at(i); if (Math.abs(x - a) < bw / 2 + 4 && Math.abs(y - b) < bh / 2 + 3) { my[d] = i; beep.thud(); env.pick(my.map((m) => m < 0 ? 'x' : m).join('.')); const e = my.indexOf(-1); if (e >= 0) d = e; return; } } },
      step(dt, t) { now = t; if (t > R) { const k = Math.min(2, Math.floor((t - R) / 4.2)); d = k; if (k !== shown) { shown = k; const me = { ...env.player(), pk: my.map((m) => m < 0 ? 'x' : m).join('.') }, g = { ...env.g, p: env.g.p.map((q) => q.i === me.i ? me : q) }, got = sunny(g, me, k); score += got; if (my[k] >= 0) { const [a, b] = at(my[k]); bits.word('+' + got, a, b - 10, '#ffe27a', 34); } got >= 20 ? beep.good() : beep.thud(); } } },
      draw(c, t) {
        back(c); const open = t > R, me = env.player(), all = inGame(env.g);
        for (let i = 0; i < n; i++) {
          const [x, y] = at(i), v = beds[d][i], mine = my[d] === i; c.save(); c.translate(x, y); rr(c, -bw / 2 + 3, -bh / 2 + 6, bw, bh, 10, 'rgba(90,30,30,.25)'); rr(c, -bw / 2, -bh / 2, bw, bh, 10, '#fbf7ee'); rr(c, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh * .26, 7, '#e9dcc4');
          if (mine) { rr(c, -bw / 2 + 7, -bh / 2 + 6, bw - 14, bh - 12, 5, TEAMS[me.tm].c); c.fillStyle = 'rgba(255,255,255,.35)'; for (const q of [.2, .8]) c.fillRect(-bw / 2 + 7, -bh / 2 + bh * q, bw - 14, 5); }
          if (open) { const l = all.filter((q) => (q.i === me.i ? my[d] : towels(env.g, q)[d]) === i), s = Math.min(bw * .5, bh * .5, 46); l.slice(0, 5).forEach((q, k) => guest(c, q.l, (k - (Math.min(5, l.length) - 1) / 2) * Math.min(s * .8, (bw - s) / Math.max(1, Math.min(5, l.length) - 1)), 8, s)); if (l.length > 5) write(c, '+' + (l.length - 5), bw / 2 - 12, bh / 2 - 12, 15, '#b3202f'); }
          else { glow(c, 0, 8, 16 + v * .62, `rgba(255,190,40,${.25 + v / 90})`); }
          write(c, v, 0, open ? -bh / 2 + 15 : 8, open ? 15 : 14 + v * .22, mine && !open ? '#fff' : '#a8430f', mine && !open ? { edge: '#5a1832' } : {}); c.restore();
        }
        write(c, open ? ['First morning', 'Second morning', 'Last morning'][d] : t > 18 ? 'The sun is coming up...' : 'Where do you put your towel?', 180, 32, open ? 24 : 17, '#fff', { edge: '#0c5558' }); if (t <= 18) write(c, Math.ceil(18 - t), 180, 62, 22, '#ffe27a', { edge: '#0c5558' }); else if (open) write(c, `${score} sun`, 180, 62, 20, '#ffe27a', { edge: '#0c5558' });
        if (!open) for (const k of [0, 1, 2]) { const x = 180 + (k - 1) * 110; rr(c, x - 51, 462, 102, 32, 16, k === d ? '#5a1832' : '#fbf1d9'); write(c, `Day ${k + 1}${my[k] >= 0 ? ' ✓' : ''}`, x, 479, 15, k === d ? '#fff' : '#5a1832', { font: 'Figtree', weight: 800 }); }
      }
    };
  }
};

/* ---------- 9. Pedal Boats: keep the rhythm, the whole team moves the boat ---------- */
GAMES.row = {
  name: 'Pedal Boats', place: 'The lagoon', dur: () => 34, unit: 'strokes', max: 200, swaps: true, curses: ['mirror', 'mirror', ...ALL].filter((x) => x !== 'cards'),
  rules: ['Your team shares one boat. Tap the left or right pedal when its ring closes.', 'Perfect is 2, good is 1. A wrong tap costs 1.', 'It gets faster. Watch the boats race above.'],
  bot: (rng) => around(rng, 88, 34),
  start(env) {
    const { rng, bits } = env, notes = []; let t = 1.2, side = 0; while (t < 33) { side = rng() < .72 ? 1 - side : side; notes.push({ t, s: side }); t += Math.max(.36, .78 - t * .0145); }
    const back = scene((c) => { c.fillStyle = '#f0a06b'; c.fillRect(0, 0, W, 40); oval(c, 290, 40, 26, 26, '#ffe27a'); poly(c, [[0, 44], [40, 20], [90, 36], [150, 14], [210, 40], [360, 26], [360, 60], [0, 60]], '#1f5a4e'); c.fillStyle = '#1d7f8c'; c.fillRect(0, 44, W, 214); for (let i = 0; i < 26; i++) line(c, [[(i * 71) % 350, 60 + i * 7.5], [(i * 71) % 350 + 18, 60 + i * 7.5]], 'rgba(255,255,255,.2)', 2); c.fillStyle = '#123f4f'; c.fillRect(0, 258, W, 242); rr(c, 20, 276, 320, 214, 30, '#f2c14b'); rr(c, 28, 284, 304, 198, 24, '#d8392f'); for (let y = 52; y < 256; y += 12) { c.fillStyle = (y / 12 | 0) % 2 ? '#fff' : '#2b1838'; c.fillRect(338, y, 6, 12); } });
    const T = Math.max(...inGame(env.g).map((p) => p.tm)) + 1, at = Array(T).fill(0); let score = 0, now = 0, k = 0, push = [0, 0], streak = 0;
    const hit = (s) => { push[s] = 1; const o = notes.find((q) => !q.done && Math.abs(q.t - now) < .2); if (!o || o.s !== s) { if (score) score--; streak = 0; beep.bad(); bits.word(o ? 'Other foot' : 'Too soon', s ? 255 : 105, 330, '#ffb3a6', 18); return; } o.done = 1; const d = Math.abs(o.t - now), p = d < .085; score += p ? 2 : 1; streak++; tone(s ? 392 : 330, 0, .12, .1, 'triangle'); bits.word(p ? 'Perfect' : 'Good', s ? 255 : 105, 330, p ? '#ffe27a' : '#fff', p ? 22 : 18); };
    return {
      get score() { return score; }, down: (x) => hit(x < 180 ? 0 : 1), key: (q, on) => on && (q === 'left' ? hit(0) : q === 'right' && hit(1)),
      step(dt, t) { now = t; push = push.map((p) => Math.max(0, p - dt * 5)); for (const o of notes) if (!o.done && t - o.t > .2) { o.done = 1; streak = 0; } const me = env.player(); for (let i = 0; i < T; i++) { const l = inGame(env.g).filter((p) => p.tm === i), avg = l.reduce((a, p) => a + (p.i === me.i ? score : p.pg || 0), 0) / Math.max(1, l.length); at[i] += (avg - at[i]) * Math.min(1, dt * .8); } },
      draw(c, t) {
        back(c); const me = env.player(), gap = 200 / T; for (let i = 0; i < T; i++) { const y = 62 + gap * (i + .5), x = 46 + Math.min(1, at[i] / 130) * 250, b = Math.sin(t * 3 + i) * 2, l = inGame(env.g).filter((p) => p.tm === i), s = Math.min(38, gap * .8); c.save(); c.translate(x, y + b); oval(c, -8, 16, 42, 6, 'rgba(255,255,255,.35)'); l.slice(0, 2).forEach((p, q) => guest(c, (q === 0 && i === me.tm ? me : p).l, -14 + q * 26, -s * .32, s)); c.beginPath(); c.moveTo(-38, 2); c.lineTo(32, 2); c.quadraticCurveTo(28, 19, 12, 19); c.lineTo(-26, 19); c.quadraticCurveTo(-38, 16, -38, 2); c.fillStyle = TEAMS[i].c; c.fill(); rr(c, -38, 1, 70, 5, 2, 'rgba(255,255,255,.4)'); if (i === me.tm) poly(c, [[-5, -s * .9 - 8], [-12, -s * .9 - 18], [2, -s * .9 - 18]], '#ffe27a'); c.restore(); }
        for (const s of [0, 1]) { const x = s ? 255 : 105, y = 388, p = push[s]; oval(c, x, y + 6, 56, 56, '#8c1f1c'); oval(c, x, y + p * 5, 56, 56, '#2b1838'); oval(c, x, y + p * 5, 47, 47, p > .3 ? '#ffe27a' : '#4a3560'); for (const q of [-22, 0, 22]) rr(c, x - 28, y + q - 4 + p * 5, 56, 8, 4, 'rgba(255,255,255,.22)'); write(c, s ? 'Right' : 'Left', x, y + p * 5, 17, p > .3 ? '#2b1838' : '#fff'); }
        for (const o of notes) { const d = o.t - t; if (o.done || d > 1.05 || d < -.2) continue; const x = o.s ? 255 : 105; c.globalAlpha = Math.min(1, (1.05 - d) * 3); c.lineWidth = Math.abs(d) < .085 ? 9 : 6; c.strokeStyle = Math.abs(d) < .085 ? '#fff' : '#ffe27a'; oval(c, x, 388, 56 + Math.max(0, d) * 72, 56 + Math.max(0, d) * 72); c.stroke(); c.globalAlpha = 1; }
        if (streak > 7) write(c, `${streak} in a row`, 180, 300, 16, '#ffe27a');
      }
    };
  }
};

/* ---------- 10. Crazy Golf ---------- */
GAMES.golf = {
  name: 'Crazy Golf', place: 'The garden', dur: () => 42, unit: 'points', max: 200, curses: ALL,
  rules: ['Pull back from the ball and let go to putt.', 'In with one shot is 10 points, two is 6, three is 4, after that 2.', 'New hole every time. Play as many as you can.'],
  bot: (rng) => around(rng, 17, 16),
  start({ rng, bits }) {
    const B = { x0: 22, x1: 338, y0: 30, y1: 478 }; let hole, ball, walls, mill, pull = null, shots = 0, score = 0, still = true, n = 0, sink = 0, lost = 0, bg;
    const fresh = () => {
      const k = n++ % 5, s = rng() < .5 ? -1 : 1; hole = { x: 180 + s * (30 + rng() * 90), y: 76 + rng() * 40 }; ball = { x: 180 - s * rng() * 80, y: 420, vx: 0, vy: 0 }; shots = 0; still = true; sink = 0; mill = null; walls = [];
      if (k === 0) walls.push([180 - 55, 250, 110, 18]); if (k === 1) walls.push(s > 0 ? [22, 290, 190, 18] : [148, 290, 190, 18], s > 0 ? [150, 180, 188, 18] : [22, 180, 188, 18]); if (k === 2) { mill = { x: 180, y: 255, a: rng() * 3, v: 1.5 * s, l: 78 }; walls.push([22, 246, 62, 18], [276, 246, 62, 18]); } if (k === 3) walls.push([hole.x - 62, 130, 18, 90], [hole.x + 44, 130, 18, 90], [180 - 30, 310, 60, 18]); if (k === 4) { mill = { x: 180, y: 320, a: 0, v: -2.1 * s, l: 70 }; walls.push([22, 200, 120, 18], [218, 200, 120, 18]); }
      bg = scene((c) => { c.fillStyle = '#1f5a3c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) oval(c, (i * 97) % 360, (i * 53) % 500, 12, 9, i % 2 ? '#256b47' : '#1a4f35'); rr(c, 12, 20, 336, 468, 22, '#a8632f'); rr(c, 12, 20, 336, 460, 22, '#c97f43'); rr(c, 22, 30, 316, 448, 14, '#5fae5a'); for (let y = 0; y < 8; y++) { c.fillStyle = 'rgba(255,255,255,.07)'; if (y % 2) c.fillRect(22, 30 + y * 56, 316, 56); } for (const [x, y, w, h] of walls) { rr(c, x + 3, y + 7, w, h, 5, 'rgba(10,40,20,.35)'); rr(c, x, y, w, h, 5, '#8c3f45'); rr(c, x, y - 4, w, h - 3, 5, '#e4573d'); } oval(c, hole.x, hole.y, 15, 14, '#3f8a42'); oval(c, hole.x, hole.y + 1, 12, 11, '#0f2418'); });
    }; fresh();
    const bounce = (x, y, w, h) => { const px = clamp(ball.x, x, x + w), py = clamp(ball.y, y, y + h), dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy); if (d >= 8 || d === 0) return; const nx = dx / d, ny = dy / d, v = ball.vx * nx + ball.vy * ny; ball.x = px + nx * 8; ball.y = py + ny * 8; if (v < 0) { ball.vx -= 1.75 * v * nx; ball.vy -= 1.75 * v * ny; if (v < -60) beep.tick(); } };
    return {
      get score() { return score; },
      down(x, y) { if (still && !sink) pull = { x, y, x0: x, y0: y }; }, move(x, y, held) { if (pull && held) { pull.x = x; pull.y = y; } },
      up() { if (!pull) return; const dx = pull.x0 - pull.x, dy = pull.y0 - pull.y, d = Math.hypot(dx, dy); pull = null; if (d < 12) return; const v = Math.min(130, d) * 6.2; ball.vx = dx / d * v; ball.vy = dy / d * v; still = false; shots++; beep.thud(); },
      step(dt) {
        if (mill) mill.a += mill.v * dt; if (sink) { sink -= dt; if (sink <= 0) fresh(); return; } if (still) return;
        for (let i = 0; i < 4; i++) {
          const h = dt / 4; ball.x += ball.vx * h; ball.y += ball.vy * h; if (ball.x < B.x0 + 8) { ball.x = B.x0 + 8; ball.vx = Math.abs(ball.vx) * .78; beep.tick(); } if (ball.x > B.x1 - 8) { ball.x = B.x1 - 8; ball.vx = -Math.abs(ball.vx) * .78; beep.tick(); } if (ball.y < B.y0 + 8) { ball.y = B.y0 + 8; ball.vy = Math.abs(ball.vy) * .78; beep.tick(); } if (ball.y > B.y1 - 8) { ball.y = B.y1 - 8; ball.vy = -Math.abs(ball.vy) * .78; } for (const w of walls) bounce(...w);
          if (mill) for (const q of [0, Math.PI / 2]) { const a = mill.a + q, ux = Math.cos(a), uy = Math.sin(a), along = clamp((ball.x - mill.x) * ux + (ball.y - mill.y) * uy, -mill.l, mill.l), px = mill.x + ux * along, py = mill.y + uy * along, dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy); if (d < 13 && d > 0) { const nx = dx / d, ny = dy / d, wx = -uy * along * mill.v, wy = ux * along * mill.v, v = (ball.vx - wx) * nx + (ball.vy - wy) * ny; ball.x = px + nx * 13; ball.y = py + ny * 13; if (v < 0) { ball.vx -= 1.7 * v * nx; ball.vy -= 1.7 * v * ny; beep.tick(); } } }
          const s = Math.hypot(ball.vx, ball.vy), d = Math.hypot(ball.x - hole.x, ball.y - hole.y); if (d < 24 && s < 420) { ball.vx += (hole.x - ball.x) * 26 * h; ball.vy += (hole.y - ball.y) * 26 * h; }
          if (d < 10 && s < 470) { const p = [10, 6, 4][shots - 1] || 2; score += p; sink = .7; beep.good(); bits.word(shots === 1 ? 'Hole in one +10' : '+' + p, clamp(hole.x, 110, 250), hole.y + 30, '#ffe27a', shots === 1 ? 24 : 30); bits.burst(hole.x, hole.y, '#ffe27a', 14); ball.x = hole.x; ball.y = hole.y; return; }
        }
        const f = Math.exp(-1.15 * dt); ball.vx *= f; ball.vy *= f; if (Math.hypot(ball.vx, ball.vy) < 14 + (mill && Math.hypot(ball.x - mill.x, ball.y - mill.y) < mill.l + 16 ? -99 : 0)) { ball.vx = ball.vy = 0; still = true; }
      },
      draw(c, t) {
        bg(c); if (mill) { oval(c, mill.x + 4, mill.y + 8, 16, 14, 'rgba(10,40,20,.35)'); for (const q of [0, Math.PI / 2]) { const a = mill.a + q, x = Math.cos(a) * mill.l, y = Math.sin(a) * mill.l; line(c, [[mill.x - x + 3, mill.y - y + 7], [mill.x + x + 3, mill.y + y + 7]], 'rgba(10,40,20,.3)', 11); line(c, [[mill.x - x, mill.y - y], [mill.x + x, mill.y + y]], q ? '#f2c14b' : '#fbf1d9', 11); } oval(c, mill.x, mill.y, 13, 13, '#b3202f'); oval(c, mill.x - 3, mill.y - 3, 5, 5, '#e88a72'); }
        if (pull) { const dx = pull.x0 - pull.x, dy = pull.y0 - pull.y, d = Math.hypot(dx, dy), m = Math.min(130, d); if (d > 12) { for (let i = 1; i < 9; i++) oval(c, ball.x + dx / d * m * i * .2, ball.y + dy / d * m * i * .2, 4.5 - i * .3, 4.5 - i * .3, m > 105 ? '#ffb3a6' : '#fff'); line(c, [[ball.x, ball.y], [ball.x - dx / d * m * .55, ball.y - dy / d * m * .55]], 'rgba(40,10,40,.5)', 5); } } else if (still && !sink) { c.globalAlpha = .5 + Math.sin(t * 6) * .4; c.lineWidth = 2.5; c.strokeStyle = '#fff'; oval(c, ball.x, ball.y, 15, 15); c.stroke(); c.globalAlpha = 1; }
        line(c, [[hole.x, hole.y], [hole.x, hole.y - 46]], '#fbf7ee', 3); poly(c, [[hole.x + 1, hole.y - 46], [hole.x + 26, hole.y - 38 + Math.sin(t * 5) * 2], [hole.x + 1, hole.y - 29]], '#d8392f');
        const s = sink ? Math.max(.3, sink / .7) : 1; oval(c, ball.x + 2, ball.y + 4, 8 * s, 6 * s, 'rgba(10,40,20,.4)'); oval(c, ball.x, ball.y, 8 * s, 8 * s, '#fff'); oval(c, ball.x + 2, ball.y + 2, 5 * s, 5 * s, '#dfe3ea'); oval(c, ball.x - 2, ball.y - 2, 3 * s, 3 * s, '#fff'); if (shots && !sink) write(c, `Shot ${shots + (still ? 1 : 0)}`, 180, 494, 11, '#ffe7b0', { font: 'Figtree', weight: 800 });
      }
    };
  }
};

/* ---------- 11. Room Service: balance the tray ---------- */
GAMES.tray = {
  name: 'Room Service', place: 'The back stairs', dur: () => 32, unit: 'steps', max: 300, swaps: true, curses: ['mirror', 'mirror', ...ALL].filter((x) => x !== 'cards'),
  rules: ['Slide your finger left and right to keep the tower of glasses standing.', 'The longer it stands, the faster you walk, and every step is a point.', 'If it falls, you start slow again.'],
  bot: (rng) => around(rng, 62, 50),
  start({ rng, bits }) {
    const back = scene((c, w = 720) => { for (let i = 0; i < 4; i++) { const x = i * 180; c.fillStyle = i % 2 ? '#22525a' : '#265c64'; c.fillRect(x, 0, 180, H); rr(c, x + 48, 150, 84, 240, 4, '#7d2f43'); rr(c, x + 56, 160, 68, 96, 3, '#94394f'); rr(c, x + 56, 268, 68, 104, 3, '#94394f'); oval(c, x + 120, 276, 4, 4, '#e3b341'); rr(c, x + 74, 126, 32, 18, 3, '#e3b341'); glow(c, x, 120, 90, 'rgba(255,214,130,.55)'); rr(c, x - 7, 104, 14, 26, 4, '#ffe7a6'); } c.fillStyle = '#f0d9a8'; c.fillRect(0, 388, w, 8); c.fillStyle = '#5a1832'; c.fillRect(0, 396, w, 104); for (let i = 0; i < 24; i++) poly(c, [[i * 30, 448], [i * 30 + 15, 434], [i * 30 + 30, 448], [i * 30 + 15, 462]], '#74233f'); }, 720, H);
    let x = 180, to = 180, vx = 0, a = .02, va = 0, run = 0, way = 0, score = 0, down = 0, bump = 2.5, kick = 0, keys = 0, last = null; // dragging counts, not where the finger is, and the waiter strolls back to the middle by himself
    return {
      get score() { return Math.floor(score); }, down: (px) => { last = px; }, move: (px) => { to = clamp(to + (px - (last ?? px)) * 1.2, 20, 340); last = px; }, key: (k, on) => { if (k === 'left' || k === 'right') keys = on ? (k === 'left' ? -1 : 1) : 0; },
      step(dt, t) {
        if (down > 0) { down -= dt; if (down <= 0) { a = (rng() - .5) * .06; va = 0; run = 0; x = to = 180; vx = 0; } return; }
        if (keys) to = clamp(to + keys * 420 * dt, 40, 320); const old = vx, aim = clamp(to, 40, 320); vx = clamp((aim - x) * 13, -760, 760); x += vx * dt; { const s = (180 - x) * 1.1 * dt; x += s; to += s; }
        bump -= dt; if (bump < 0) { kick = (rng() < .5 ? -1 : 1) * (.35 + Math.min(1, t * .03) * .5); va += kick; bump = 1.7 + rng() * 1.4; beep.tick(); } va += (a * (2.6 + Math.min(3, run * .13))) * dt - (vx - old) * .0042; va *= Math.exp(-.7 * dt); a += va * dt; run += dt; const v = Math.min(7, 1.6 + run * .42); way += v * 34 * dt; score += v * dt;
        if (Math.abs(a) > .78) { down = 1.1; beep.bad(); tone(2100, .05, .3, .06, 'triangle', 1500); tone(2600, .12, .3, .05, 'triangle', 1900); bits.word('Crash', x, 180, '#ffb3a6', 30); for (let i = 0; i < 4; i++) bits.burst(x + Math.sin(a) * i * 50, 300 - i * 40, '#bfe9f2', 7, 190); }
      },
      draw(c, t) {
        back(c, -(way % 360), 0); const fast = Math.min(1, run / 12); if (down <= 0) for (let i = 0; i < 5; i++) { c.globalAlpha = fast * .35; line(c, [[360 - (way * 3 + i * 90) % 420, 90 + i * 70], [360 - (way * 3 + i * 90) % 420 + 50, 90 + i * 70]], '#fff', 2); } c.globalAlpha = 1;
        const y = 372 + Math.abs(Math.sin(way / 26)) * -5; rr(c, x - 24, y + 24, 48, 200, 12, '#fdfaf3'); rr(c, x + 6, y + 24, 18, 200, 10, '#ddd6cc'); rr(c, x - 26, y + 62, 52, 200, 12, '#1a1420'); rr(c, x - 27, y + 52, 54, 14, 5, '#fff'); oval(c, x, y + 62, 3, 3, '#e3b341'); rr(c, x - 20, y + 6, 40, 26, 12, '#f2ede2'); for (const q of [-13, -4, 5, 14]) rr(c, x + q - 4, y, 8, 18, 4, '#fff');
        c.save(); c.translate(x, y); c.rotate(down > 0 ? a * 1.3 : a); rr(c, -62, -8, 124, 9, 5, '#dfe4ec'); rr(c, -62, -4, 124, 5, 3, '#9aa3b5');
        if (down <= 0) { const glass = (gx, gy, f) => { c.save(); c.translate(gx, gy); rr(c, -11, -2, 22, 3, 1.5, '#cfeaf2'); c.fillStyle = '#cfeaf2'; c.fillRect(-1.5, -14, 3, 13); c.beginPath(); c.moveTo(-14, -34); c.quadraticCurveTo(-13, -14, 0, -13); c.quadraticCurveTo(13, -14, 14, -34); c.closePath(); c.fillStyle = 'rgba(207,234,242,.55)'; c.fill(); c.beginPath(); c.moveTo(-12.5, -27); c.quadraticCurveTo(-11, -15, 0, -14); c.quadraticCurveTo(11, -15, 12.5, -27); c.closePath(); c.fillStyle = f; c.fill(); rr(c, -10, -32, 3, 13, 1.5, 'rgba(255,255,255,.8)'); c.restore(); }; const F = ['#e4573d', '#f2c14b', '#c95f86']; for (let i = 0; i < 4; i++) { const w = 3 - Math.min(2, i); for (let j = 0; j < (i === 0 ? 3 : w); j++) { const m = i === 0 ? 3 : w; glass((j - (m - 1) / 2) * 32, -8 - i * 40, F[(i + j) % 3]); } if (i < 3) rr(c, -50 + i * 14, -8 - i * 40 - 39, 100 - i * 28, 4, 2, '#eef3f7'); } } c.restore();
        write(c, `${Math.floor(score)} steps`, 180, 482, 20, '#ffe7b0');
      }
    };
  }
};

/* ---------- 12. Minibar Raid: take it while nobody looks ---------- */
GAMES.raid = {
  name: 'Minibar Raid', place: 'Somebody else’s room', dur: () => 34, unit: 'snacks', max: 200, curses: ALL,
  rules: ['Hold anywhere to grab snacks. The longer you hold, the faster it goes.', 'When you hear footsteps, let go before the door opens.', 'Caught with your hand in the fridge? You lose 12.'],
  bot: (rng) => around(rng, 66, 34),
  start({ rng, bits }) {
    const visits = []; let v = 2.6 + rng() * 2; while (v < 33) { const warn = Math.max(.38, 1 - visits.length * .1), fake = visits.length > 1 && rng() < .28; visits.push({ t: v, warn, fake, stay: 1 + rng() * .8 }); v += warn + 3.2 + rng() * 2.6; }
    const back = scene((c) => { c.fillStyle = '#1b2440'; c.fillRect(0, 0, W, H); for (let x = 0; x < 360; x += 30) { c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(x, 0, 15, 330); } c.fillStyle = '#3b2146'; c.fillRect(0, 330, W, 170); c.fillStyle = '#5d3560'; c.fillRect(0, 326, W, 6); rr(c, 20, 60, 126, 268, 4, '#0f1526'); rr(c, 186, 120, 160, 300, 10, '#0c1120'); rr(c, 190, 116, 152, 296, 10, '#8c93a3'); rr(c, 198, 126, 136, 276, 5, '#eaf6ff'); });
    const SNACK = ['#e4573d', '#f2c14b', '#5fae5a', '#c95f86', '#8a5a35', '#1f9e9a'], item = (c, x, y, k) => { const f = SNACK[k % 6]; if (k % 3 === 0) { rr(c, x - 7, y - 26, 14, 26, 4, f); rr(c, x - 4, y - 36, 8, 12, 2, f); rr(c, x - 7, y - 17, 14, 9, 0, '#fff'); } else if (k % 3 === 1) { rr(c, x - 9, y - 24, 18, 24, 3, f); rr(c, x - 9, y - 24, 18, 4, 2, '#dfe3ea'); oval(c, x, y - 11, 5, 5, '#fff'); } else { poly(c, [[x - 12, y], [x - 9, y - 22], [x + 9, y - 22], [x + 12, y]], f); rr(c, x - 8, y - 15, 16, 7, 2, '#fff'); } };
    let on = false, hold = 0, score = 0, part = 0, caught = 0, flies = [], step = 0, now = 0, k = 0; const cur = () => visits.find((q) => now > q.t && now < q.t + q.warn + (q.fake ? .5 : q.stay));
    return {
      get score() { return score; }, down: () => { on = true; }, up: () => { on = false; }, key: (q, d) => { if (q === 'space') on = d; },
      step(dt, t) {
        now = t; caught -= dt; const q = cur(), open = q && !q.fake && t > q.t + q.warn; if (q && t < q.t + q.warn && (step -= dt) < 0) { step = q.warn / 3.2; tone(95, 0, .1, .22, 'sine', 55); } if (!q) step = 0;
        if (caught > 0 || !on) { hold = 0; part = 0; } else if (open) { if (t > q.t + q.warn + .06) { const d = Math.min(12, score); score -= d; caught = 2; on = false; beep.bad(); bits.word(d ? 'Caught -' + d : 'Caught', 180, 200, '#ffb3a6', 32); } }
        else { hold += dt; part += dt * (1.6 + Math.min(3.6, hold * 1.3)); while (part > 1) { part--; score++; k++; tone(600 + Math.min(700, hold * 200), 0, .05, .05, 'triangle'); flies.push({ x: 215 + k * 37 % 110, y: 190 + k * 71 % 190, t: 0, k }); } } for (const f of flies) f.t += dt * 2.6; flies = flies.filter((f) => f.t < 1);
      },
      draw(c, t) {
        back(c); now = t; const q = cur(), open = q && !q.fake && t > q.t + q.warn, k0 = open ? Math.min(1, (t - q.t - q.warn) * 9) : 0;
        rr(c, 26, 66, 114, 262, 2, open ? '#ffdf94' : '#0f1526'); if (open) { guest(c, 11, 84, 210, 128); rr(c, 46, 272, 76, 60, 8, '#b3202f'); } c.fillStyle = '#7a4a35'; poly(c, [[26, 66], [140 - k0 * 92, 66 - k0 * 10], [140 - k0 * 92, 328 + k0 * 18], [26, 328]], '#7a4a35'); poly(c, [[36, 80], [130 - k0 * 84, 80 - k0 * 8], [130 - k0 * 84, 190], [36, 190]], '#8f5a42'); poly(c, [[36, 204], [130 - k0 * 84, 204], [130 - k0 * 84, 314 + k0 * 14], [36, 314]], '#8f5a42'); oval(c, 128 - k0 * 82, 204, 5, 5, '#e3b341');
        if (q && !open) { const w = clamp((t - q.t) / q.warn, 0, 1), sx = q.fake ? mix(-10, 180, w) : mix(-10, 83, w); c.save(); c.beginPath(); c.rect(26, 318, 114, 12); c.clip(); c.fillStyle = '#ffdf94'; c.fillRect(26, 322, 114, 6); oval(c, sx - 12, 325, 10, 6, '#0f1526'); oval(c, sx + 12, 325, 10, 6, '#0f1526'); c.restore(); } else if (!open) { c.fillStyle = '#ffdf94'; c.fillRect(26, 323, 114, 4); }
        if (open) { c.fillStyle = 'rgba(255,223,148,.2)'; poly(c, [[26, 66], [140, 66], [360, 500], [0, 500]], 'rgba(255,223,148,.2)'); }
        for (let r = 0; r < 4; r++) { c.fillStyle = '#b9cbdc'; c.fillRect(198, 186 + r * 68, 136, 4); for (let i = 0; i < 5; i++) item(c, 214 + i * 26, 186 + r * 68, r * 5 + i + (score >> 3)); } glow(c, 266, 260, 190, 'rgba(190,230,255,.28)');
        for (const f of flies) { const e = f.t; item(c, mix(f.x, 130, e), mix(f.y, 452, e) - Math.sin(e * 3) * 60, f.k); }
        poly(c, [[70, 440], [190, 440], [204, 500], [56, 500]], '#c95f86'); poly(c, [[70, 440], [190, 440], [194, 452], [67, 452]], '#a3406a'); line(c, [[100, 440], [112, 418], [148, 418], [160, 440]], '#a3406a', 6); write(c, score, 130, 478, 26, '#fff');
        const r = on && caught <= 0; c.save(); c.translate(r ? 250 + Math.sin(t * 22) * 16 : 300, r ? 330 + Math.cos(t * 17) * 24 : 452); line(c, [[0, 0], [80, 110]], '#2b1838', 40); line(c, [[0, 0], [20, 27]], SK[0], 30); oval(c, -4, -6, 20, 18, SK[0]); for (const [a, b] of [[-22, -12], [-14, -22], [-1, -26], [-24, 4]]) line(c, [[-4, -4], r ? [a * .8, b * .8] : [a, b]], SK[0], 9); c.restore();
        write(c, open ? 'Don’t move!' : q ? 'Footsteps...' : r ? 'Grabbing' : 'Hold to grab', 250, 78, 17, open ? '#ffb3a6' : q ? '#ffe27a' : '#dfe9ff');
      }
    };
  }
};
/* ---------- 13. High Dive: hold to spin, land straight ---------- */
GAMES.dive = {
  name: 'High Dive', place: 'The rooftop pool', dur: () => 38, unit: 'points', max: 150, curses: ALL,
  rules: ['Tap to jump. In the air, hold to curl up and spin, let go to stretch out.', 'Hit the water straight, head or feet first. Every half turn is a point, and a clean splash is 2 more.', 'A belly flop is worth nothing. And it hurts.'],
  bot: (rng) => around(rng, 33, 18),
  start({ rng, bits, me }) {
    const back = scene((c) => { const g = c.createLinearGradient(0, 0, 0, 430); g.addColorStop(0, '#2a2450'); g.addColorStop(.55, '#a8445f'); g.addColorStop(1, '#f0a06b'); c.fillStyle = g; c.fillRect(0, 0, W, H); oval(c, 270, 330, 40, 40, '#ffd98a'); for (let i = 0; i < 9; i++) { const h = 60 + (i * 53) % 110, x = i * 42 - 8; c.fillStyle = i % 2 ? '#4a2756' : '#3b2049'; c.fillRect(x, 420 - h, 40, h); for (let k = 0; k < h / 18 - 1; k++) { c.fillStyle = (i + k) % 3 ? '#ffcf6b' : '#5d3560'; c.fillRect(x + 7, 430 - h + k * 18, 8, 9); c.fillRect(x + 24, 430 - h + k * 18, 8, 9); } } c.fillStyle = '#e6a987'; c.fillRect(0, 84, 34, 350); c.fillStyle = '#cf8674'; c.fillRect(24, 84, 10, 350); for (let y = 100; y < 420; y += 16) line(c, [[4, y], [24, y]], '#8c93a3', 3); rr(c, 0, 416, W, 84, 0, '#f7dcb4'); rr(c, 52, 424, 300, 76, 14, '#1d8f9c'); rr(c, 52, 424, 300, 12, 6, '#5fd0d6'); });
    let mode = 'wait', t0 = 0, x = 84, y = 62, vy = 0, a = 0, tuck = 0, held = false, score = 0, splash = 0, sx = 0, power = 1, flex = 0;
    const next = () => { mode = 'wait'; x = 84; y = 62; a = 0; tuck = 0; power = .86 + rng() * .5; t0 = 0; };
    next(); const press = () => { held = true; if (mode === 'wait' && t0 > .25) { mode = 'air'; vy = -250 * power; flex = 1; held = false; beep.thud(); } }, let_ = () => { held = false; };
    return {
      get score() { return score; }, down: press, up: let_, key: (k, on) => k === 'space' && (on ? press() : let_()),
      step(dt) {
        t0 += dt; splash -= dt; flex *= Math.exp(-5 * dt);
        if (mode === 'air') { vy += 340 * dt; y += vy * dt; x += 62 * dt; tuck += ((held ? 1 : 0) - tuck) * Math.min(1, dt * 14); a += mix(1, 9.6, tuck) * dt; if (y > 408) { const half = a / Math.PI, off = Math.abs(half - Math.round(half)) * 180, turns = Math.round(half); sx = x; splash = 1; mode = 'out'; t0 = 0; bits.burst(x, 424, '#bfe9f2', off < 50 ? 12 : 30, off < 50 ? 120 : 240); if (off < 16) { score += turns + 2; beep.good(); bits.word('Clean! +' + (turns + 2), clamp(x, 100, 260), 380, '#ffe27a', 28); } else if (off < 42) { score += turns; beep.thud(); bits.word(turns ? '+' + turns : 'Nice step', clamp(x, 100, 260), 380, '#fff', 24); } else { beep.bad(); bits.word('Belly flop', clamp(x, 100, 260), 380, '#ffb3a6', 26); } } }
        else if (mode === 'out' && t0 > .75) next();
      },
      draw(c, t) {
        back(c); const bend = mode === 'wait' ? 3 + Math.sin(t * 6) * 2 : Math.sin(t0 * 26) * 12 * flex; c.beginPath(); c.moveTo(20, 84); c.quadraticCurveTo(70, 84, 112, 88 + bend); c.strokeStyle = '#1f9e9a'; c.lineWidth = 8; c.lineCap = 'round'; c.stroke(); rr(c, 14, 84, 40, 9, 3, '#3a1630');
        if (mode !== 'out') { c.save(); c.translate(x, y + (mode === 'wait' ? bend : 0)); c.rotate(a); const k = mix(1, .45, tuck), cl = TEAMS[me.tm ?? 0].c; for (const s of [-1, 1]) { line(c, [[s * 5, 14 * k], [s * 5 + tuck * 13, 32 * k + 2], [s * 5 - tuck * 2, 50 * k]], SK[0], 8); line(c, [[s * 11, -4], [s * (11 + 4 * (1 - tuck)) + tuck * 8, 12], [s * 12 * (1 - tuck) + tuck * 12, 26 * k]], SK[0], 6); } rr(c, -13, -12, 26, 34 * k + 6, 9, cl); rr(c, -13, 2, 26, 5, 2, 'rgba(255,255,255,.5)'); guest(c, me.l, 0, -28 + tuck * 10, 44); c.restore(); }
        if (splash > 0) { const k = 1 - splash; c.lineWidth = 4 * splash; c.strokeStyle = '#fff'; oval(c, sx, 432, 20 + k * 70, 5 + k * 12); c.stroke(); guest(c, me.l, sx, 424 + Math.max(0, .5 - k) * 60, 40); c.fillStyle = '#1d8f9c'; c.fillRect(52, 440, 300, 50); }
        if (mode === 'wait') write(c, 'Tap to jump', 230, 62, 20, '#fff'); else if (mode === 'air') write(c, held ? 'Spinning' : 'Hold to spin', 250, 62, 17, held ? '#ffe27a' : '#fff');
      }
    };
  }
};

/* ---------- 14. Wrong Number: the switchboard ---------- */
GAMES.calls = {
  name: 'Wrong Number', place: 'The switchboard', dur: () => 34, unit: 'calls', max: 120, curses: ALL,
  rules: ['Guests at the bottom ask for a room. Drag a cord from the guest to that room’s socket.', 'Every call you connect is a point. A wrong room costs 1.', 'Nobody waits forever. They hang up.'],
  bot: (rng) => around(rng, 17, 10),
  start({ rng, bits }) {
    const rooms = shuffle([...Array(12).keys()], rng).map((i) => 11 + i * 7 + Math.floor(rng() * 6)), jack = (i) => [54 + i % 4 * 84, 76 + Math.floor(i / 4) * 92], seat = (i) => [66 + i * 114, 442], ports = shuffle([...Array(48).keys()], rng);
    const back = scene((c) => { c.fillStyle = '#3a2018'; c.fillRect(0, 0, W, H); rr(c, 8, 10, 344, 314, 12, '#7a4a2e'); rr(c, 15, 17, 330, 300, 8, '#2a211f'); for (let i = 0; i < 12; i++) { const [x, y] = jack(i); rr(c, x - 34, y - 38, 68, 26, 5, '#f6e6c4'); write(c, rooms[i], x, y - 24, 20, '#7d1f2b'); oval(c, x, y + 14, 19, 19, '#c9a24a'); oval(c, x, y + 14, 14, 14, '#7c5a1d'); oval(c, x, y + 14, 9, 9, '#0d0807'); } rr(c, 0, 334, W, 166, 0, '#5b3322'); rr(c, 0, 334, W, 8, 0, '#8a5638'); });
    let n = 0, score = 0, pull = null, done = [], calls = [null, null, null], gap = [0, .7, 1.4], mx = 0, my = 0, age = 0;
    const call = () => ({ r: Math.floor(rng() * 12), l: ports[n++ % 48], t: 0, d: Math.max(4.2, 8 - age * .09) });
    return {
      get score() { return score; },
      down(x, y) { const i = [0, 1, 2].find((k) => calls[k] && Math.abs(x - seat(k)[0]) < 54 && y > 350); if (i !== undefined) { pull = i; mx = x; my = y; beep.tick(); } }, move(x, y, held) { if (held) { mx = x; my = y; } },
      up(x, y) { if (pull === null) return; const q = calls[pull], i = pull; pull = null; if (!q) return; const j = [...Array(12).keys()].map((k) => [Math.hypot(jack(k)[0] - x, jack(k)[1] + 6 - y), k]).sort((a, b) => a[0] - b[0])[0]; if (j[0] > 50) return; const [a, b] = jack(j[1]); if (j[1] === q.r) { score++; beep.good(); bits.word('+1', a, b - 10, '#ffe27a', 28); done.push({ i, j: j[1], t: .6 }); } else { if (score) score--; beep.bad(); bits.word('Wrong number', clamp(a, 90, 270), b, '#ffb3a6', 20); } calls[i] = null; gap[i] = .45; },
      step(dt, t) { age = t; done = done.filter((d) => (d.t -= dt) > 0); for (const i of [0, 1, 2]) { if (calls[i]) { calls[i].t += dt; if (calls[i].t > calls[i].d) { calls[i] = null; gap[i] = .5; if (pull === i) pull = null; bits.word('Hung up', seat(i)[0], 400, '#ffb3a6', 17); beep.thud(); } } else if ((gap[i] -= dt) < 0) { calls[i] = call(); tone(1180, 0, .07, .05, 'square'); tone(1180, .11, .07, .05, 'square'); } } },
      draw(c, t) {
        back(c); const cord = (a, b, x, y, f) => { c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a, b + 50, x, y + 90, x, y); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 9; c.lineCap = 'round'; c.stroke(); c.strokeStyle = f; c.lineWidth = 6; c.stroke(); rr(c, x - 7, y - 16, 14, 26, 4, '#e3b341'); rr(c, x - 3, y - 25, 6, 11, 2, '#fff3c4'); }, C = ['#e4573d', '#1f9e9a', '#e3a021'];
        for (const i of [0, 1, 2]) { const q = calls[i], [x, y] = seat(i); rr(c, x - 52, 350, 104, 142, 12, q ? '#8a5638' : '#4a2a1c'); if (!q) continue; const left = 1 - q.t / q.d; rr(c, x - 44, 480, 88, 6, 3, '#3a2018'); rr(c, x - 44, 480, 88 * left, 6, 3, left < .3 ? '#ff5b4a' : '#ffe27a'); guest(c, q.l, x + (left < .3 ? Math.sin(t * 40) * 2 : 0), y, 70); rr(c, x - 40, 355, 80, 40, 11, '#fff'); poly(c, [[x - 7, 393], [x + 7, 393], [x, 403]], '#fff'); write(c, rooms[q.r], x, 376, 26, '#7d1f2b'); }
        for (const d of done) cord(...seat(d.i), jack(d.j)[0], jack(d.j)[1] + 14, C[d.i]); if (pull !== null && calls[pull]) cord(seat(pull)[0], 440, mx, my - 8, C[pull]);
      }
    };
  }
};

/* ---------- 15. Last Call: fill to the line ---------- */
const GLASS = [[[-26, 0], [-30, 130]], [[-16, 0], [-48, 120]], [[-34, 0], [-34, 96]], [[-44, 0], [-20, 120]], [[-20, 0], [-24, 158]]]; // half widths: bottom, top and height
GAMES.pour = {
  name: 'Last Call', place: 'The bar', dur: () => 32, unit: 'points', max: 150, curses: ALL,
  rules: ['Hold to pour, let go at the line.', 'Right on it is 3 points, close is 2, near is 1.', 'Every glass fills at its own speed, and too much is a mess.'],
  bot: (rng) => around(rng, 23, 14),
  start({ rng, bits }) {
    const back = scene((c) => { wallpaper(c, '#1d3b40', '#1a363b', 30); for (const y of [92, 176]) { rr(c, 0, y, W, 10, 0, '#8a5638'); c.fillStyle = '#5b3322'; c.fillRect(0, y + 10, W, 4); for (let i = 0; i < 11; i++) { if (Math.abs(i * 34 + 10 - 180) < 40) continue; const h = 40 + (i * 37 + y) % 26, f = ['#8c3f45', '#2f7f5a', '#c98f2c', '#4b4a8f', '#a8552c'][(i + y) % 5], x = i * 34 + 10; rr(c, x - 10, y - h, 20, h, 5, f); rr(c, x - 4, y - h - 16, 8, 20, 2, f); rr(c, x - 10, y - h * .6, 20, 14, 0, '#f6e6c4'); rr(c, x - 7, y - h + 4, 3, h - 10, 1, 'rgba(255,255,255,.35)'); } } glow(c, 180, 120, 200, 'rgba(255,200,120,.35)'); rr(c, 0, 410, W, 90, 0, '#6e3722'); rr(c, 0, 410, W, 12, 0, '#a8633c'); rr(c, 120, 404, 120, 10, 4, '#2b1838'); });
    const DRINK = ['#f2b632', '#e4573d', '#c95f86', '#7fc96b', '#e88a2c'];
    let glass, level, on = false, score = 0, wait = 0, n = 0, spill = 0, slide = 0; const fresh = () => { const k = Math.floor(rng() * 5); glass = { k, aim: .42 + rng() * .46, v: .34 + rng() * .36 + Math.min(.25, n * .016), f: DRINK[Math.floor(rng() * 5)] }; level = 0; on = false; n++; slide = 1; }; fresh();
    const stop = () => { if (!on || wait > 0) return; on = false; const d = Math.abs(level - glass.aim), p = d < .022 ? 3 : d < .055 ? 2 : d < .11 ? 1 : 0; score += p; wait = .6; p > 1 ? beep.good() : p ? beep.tick() : beep.bad(); bits.word(p === 3 ? 'Perfect +3' : p ? '+' + p : level < glass.aim ? 'Too little' : 'Too much', 180, 250, p === 3 ? '#ffe27a' : p ? '#fff' : '#ffb3a6', p === 3 ? 28 : 24); }, pour = () => { if (wait <= 0 && slide < .25) on = true; };
    return {
      get score() { return score; }, down: pour, up: stop, key: (k, d) => k === 'space' && (d ? pour() : stop()),
      step(dt) { slide = Math.max(0, slide - dt * 4); if (wait > 0) { wait -= dt; spill *= Math.exp(-2 * dt); if (wait <= 0) fresh(); return; } if (on) { const [[a], [b]] = GLASS[glass.k], w = mix(-a, -b, level), mid = (-a - b) / 2; level += glass.v * mid / w * dt; if (Math.random() < dt * 9) tone(300 + level * 500, 0, .06, .025); if (level >= 1) { level = 1; on = false; wait = .9; spill = 1; beep.bad(); bits.word('Spilled', 180, 240, '#ffb3a6', 28); bits.burst(180, 290, glass.f, 20, 170); } } },
      draw(c, t) {
        back(c); const [[a], [b, h]] = GLASS[glass.k], X = 180 + slide * slide * 260 - (wait > 0 && wait < .2 ? (1 - wait / .2) * 260 : 0), B = 402, half = (k) => mix(-a, -b, k), y = (k) => B - 8 - k * h;
        rr(c, 166, 0, 28, 150, 6, '#8c93a3'); rr(c, 172, 0, 6, 150, 3, '#dfe4ec'); rr(c, 158, 140, 44, 22, 7, '#e3b341'); rr(c, 173, 160, 14, 24, 4, '#c98f2c'); if (on) { rr(c, 175, 182, 10, y(level) - 180, 4, glass.f); oval(c, 180 + Math.sin(t * 40) * 2, y(level), 15, 4, '#fff8'); }
        c.save(); c.translate(X, 0); if (spill > .02) oval(c, 0, 408, 80 * Math.min(1, spill + .4), 7, glass.f); poly(c, [[-half(0), y(0)], [half(0), y(0)], [half(level), y(level)], [-half(level), y(level)]], glass.f); if (level > .02) { oval(c, 0, y(level), half(level), 5, '#fff3d6'); for (let i = 0; i < 5; i++) { const k = ((t * .5 + i * .21) % 1) * level; oval(c, Math.sin(i * 9) * half(k) * .6, y(k), 2, 2, 'rgba(255,255,255,.6)'); } }
        poly(c, [[-half(0) - 5, B], [half(0) + 5, B], [half(0) + 2, B - 9], [-half(0) - 2, B - 9]], 'rgba(210,235,245,.9)'); line(c, [[-half(1) - 2, y(1.03)], [-half(0) - 2, y(0)]], 'rgba(220,240,250,.85)', 4); line(c, [[half(1) + 2, y(1.03)], [half(0) + 2, y(0)]], 'rgba(220,240,250,.85)', 4); line(c, [[-half(.9) * .7, y(.9)], [-half(.3) * .7, y(.3)]], 'rgba(255,255,255,.4)', 4);
        const ay = y(glass.aim), w = half(glass.aim); c.setLineDash([7, 5]); line(c, [[-w - 4, ay], [w + 4, ay]], '#fff', 3.5); c.setLineDash([]); poly(c, [[w + 10, ay], [w + 27, ay - 10], [w + 27, ay + 10]], '#ff5b4a'); poly(c, [[-w - 10, ay], [-w - 27, ay - 10], [-w - 27, ay + 10]], '#ff5b4a'); c.restore(); write(c, on ? 'Pouring' : 'Hold to pour', 180, 460, 20, '#ffe7b0');
      }
    };
  }
};

/* ---------- 16. Laundry Day: sort left and right ---------- */
const SORTS = [['Whites', 'Colors', (o) => !o.f], ['Socks', 'Shirts', (o) => !o.shirt], ['Stripes', 'Plain', (o) => o.st], ['Clean', 'Stained', (o) => !o.dirt]];
GAMES.wash = {
  name: 'Laundry Day', place: 'The laundry room', dur: () => 30, unit: 'pieces', max: 200, swaps: true, curses: ['mirror', 'mirror', ...ALL],
  rules: ['Swipe each piece into the left or right basket, or tap that side.', 'Read the signs: what goes where keeps changing.', 'A wrong basket costs 2.'],
  bot: (rng) => around(rng, 24, 16),
  start({ rng, bits }) {
    const C = ['#d8392f', '#2f7fc1', '#2f9e5e', '#8f5ab8', '#e38a21'], back = scene((c) => { c.fillStyle = '#8fc0c5'; c.fillRect(0, 0, W, H); for (let y = 0; y < 18; y++) for (let x = -1; x < 9; x++) { rr(c, x * 42 - 8 + (y % 2) * 21, y * 28, 40, 26, 3, (x * 3 + y) % 5 ? '#b9dfe0' : '#a6d2d6'); } for (const x of [92, 268]) { rr(c, x - 62, 80, 124, 148, 12, '#f4f6f8'); rr(c, x - 62, 80, 124, 26, 12, '#d5dbe3'); oval(c, x, 162, 46, 46, '#9aa3b5'); oval(c, x, 162, 37, 37, '#24506a'); oval(c, x - 8, 152, 20, 16, '#3f7c9a'); oval(c, x + 44, 93, 6, 6, '#e4573d'); } rr(c, 0, 400, W, 100, 0, '#5d7f8a'); });
    const item = (c, o, s) => { const A = o.f || '#ffffff', E2 = o.f ? 'rgba(0,0,0,.25)' : '#b6c0cf', S = o.f ? '#fff' : '#8fa3bd'; c.save(); c.scale(s, s); c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); if (o.shirt) { for (const [i, p] of [[-22, -50], [-58, -30], [-46, -2], [-32, -10], [-32, 52], [32, 52], [32, -10], [46, -2], [58, -30], [22, -50]].entries()) i ? c.lineTo(...p) : c.moveTo(...p); c.quadraticCurveTo(0, -30, -22, -50); } else { c.moveTo(-26, -54); c.lineTo(16, -54); c.lineTo(16, 10); c.quadraticCurveTo(20, 22, 44, 28); c.quadraticCurveTo(60, 50, 34, 54); c.lineTo(-6, 52); c.quadraticCurveTo(-28, 44, -26, 20); c.closePath(); } c.fillStyle = A; c.fill(); c.save(); c.clip(); if (o.st) { c.fillStyle = S; for (let y = -46; y < 56; y += 20) c.fillRect(-60, y, 120, 8); } if (o.dirt) for (const [x, y, r] of [[-6, 6, 15], [9, 16, 10], [-16, 18, 7], [6, -6, 6]]) oval(c, x, y, r, r * .85, '#6b4522'); c.restore(); c.strokeStyle = E2; c.stroke(); c.restore(); };
    let sort = 0, left = 8, now, score = 0, gone = [], ice = 0, flash = 0, px = null, dx = 0, turned = false; const make = () => ({ f: rng() < .5 ? null : C[Math.floor(rng() * 5)], shirt: rng() < .5, st: rng() < .5, dirt: rng() < .35 }), names = () => { const [a, b] = SORTS[sort]; return turned ? [b, a] : [a, b]; }; now = make();
    const go = (s) => { dx = 0; if (ice > 0) return; const l = SORTS[sort][2](now) !== turned, ok = (s < 0) === l; gone.push({ o: now, s, t: 0 }); if (ok) { score++; tone(520 + (score % 8) * 40, 0, .07, .07, 'triangle'); bits.word('+1', 180 + s * 110, 400, '#ffe27a'); } else { const d = Math.min(2, score); score -= d; ice = .6; beep.bad(); bits.word(d ? '-' + d : 'Wrong', 180 + s * 110, 400, '#ffb3a6', 26); } now = make(); if (--left === 0) { left = 6 + Math.floor(rng() * 4); const was = sort; sort = Math.floor(rng() * 4); turned = rng() < .5 ? !turned : turned; if (was === sort) turned = !turned; flash = 1; ice = Math.max(ice, .35); beep.go(); } };
    return {
      get score() { return score; }, down: (x) => { px = x; dx = 0; }, move: (x, y, held) => { if (held && px !== null) dx = x - px; }, up: (x) => { if (px === null) return; const d = x - px; px = null; go(Math.abs(d) > 22 ? Math.sign(d) : x < 180 ? -1 : 1); }, key: (k, on) => on && (k === 'left' ? go(-1) : k === 'right' && go(1)),
      step(dt) { ice -= dt; flash -= dt * .8; for (const g of gone) g.t += dt * 4; gone = gone.filter((g) => g.t < 1); },
      draw(c, t) {
        back(c); const [a, b] = names(); for (const [s, n] of [[-1, a], [1, b]]) { const x = 180 + s * 94; poly(c, [[x - 76, 410], [x + 76, 410], [x + 62, 494], [x - 62, 494]], '#d9a860'); for (let i = 0; i < 4; i++) line(c, [[x - 72 + i * 4, 424 + i * 19], [x + 72 - i * 4, 424 + i * 19]], '#b5823c', 3); rr(c, x - 80, 402, 160, 14, 7, '#e8c080'); rr(c, x - 82, 18, 164, 50, 12, flash > 0 && Math.sin(t * 26) > 0 ? '#ffe27a' : '#2b1838'); write(c, n, x, 44, 23, flash > 0 && Math.sin(t * 26) > 0 ? '#2b1838' : '#fff'); poly(c, [[x + s * 2 - 10, 56 + 14], [x + s * 2 + 10, 70], [x + s * 2, 80]], '#2b1838'); }
        for (const g of gone) { c.save(); c.translate(180 + g.s * 94 * g.t, 300 + g.t * 110 - Math.sin(g.t * 3) * 50); c.rotate(g.s * g.t * 2); item(c, g.o, 1.15 * (1 - g.t * .5)); c.restore(); } c.save(); c.translate(180 + dx * .6, 306 + Math.sin(t * 5) * 3); c.rotate(dx * .003); c.globalAlpha = ice > 0 ? .45 : 1; oval(c, 0, 74, 46, 7, 'rgba(20,30,60,.25)'); item(c, now, 1.25); c.restore(); c.globalAlpha = 1;
      }
    };
  }
};

/* ---------- 17. Balcony Bounce: up the front of the hotel ---------- */
GAMES.bounce = {
  name: 'Balcony Bounce', place: 'The front wall', dur: () => 36, unit: 'floors', max: 200, swaps: true, curses: ['mirror', 'mirror', ...ALL],
  rules: ['You bounce by yourself. Slide your finger left and right to land on the awnings.', 'Every new floor is a point. Gold awnings throw you higher.', 'If you fall, you start again from a little lower.'],
  bot: (rng) => around(rng, 42, 24),
  start({ rng, bits, me }) {
    const tile = scene((c) => { c.fillStyle = '#e6a987'; c.fillRect(0, 0, W, 240); for (let y = 0; y < 2; y++) { c.fillStyle = '#d99a7c'; c.fillRect(0, y * 120 + 112, W, 5); for (const x of [50, 180, 310]) { rr(c, x - 25, y * 120 + 24, 50, 64, 4, '#8c3f45'); rr(c, x - 20, y * 120 + 29, 40, 54, 2, (x / 10 + y) % 2 ? '#ffcf6b' : '#1c3a4c'); c.fillStyle = '#8c3f45'; c.fillRect(x - 1, y * 120 + 29, 2, 54); } } }, W, 240);
    const pads = [{ x: 180, y: 0, w: 200 }]; let top = 0, x = 180, to = 180, y = 60, vy = 400, cam = 0, score = 0, last = null, out = 0, keys = 0, squash = 0, safe = pads[0], fallen = 0; // y grows upward here
    const more = () => { while (top < cam + 760) { const k = pads.length, lvl = Math.min(1, k / 60); top += 52 + rng() * (26 + lvl * 26); pads.push({ x: 45 + rng() * 270, y: top, w: 92 - lvl * 34, v: k > 6 && rng() < .2 + lvl * .25 ? (rng() < .5 ? -1 : 1) * (40 + lvl * 50) : 0, gold: k > 3 && rng() < .1, k }); } }; more();
    return {
      get score() { return score; }, down: (px) => { last = px; }, move: (px) => { to = clamp(to + (px - (last ?? px)) * 1.5, 14, 346); last = px; }, key: (k, on) => { if (k === 'left' || k === 'right') keys = on ? (k === 'left' ? -1 : 1) : 0; },
      step(dt) {
        for (const p of pads) if (p.v) { p.x += p.v * dt; if (p.x < 45 || p.x > 315) p.v = -p.v * 1; p.x = clamp(p.x, 45, 315); } squash *= Math.exp(-8 * dt);
        if (out > 0) { out -= dt; if (out <= 0) { x = to = safe.x; y = safe.y + 30; vy = 420; } return; }
        if (keys) to = clamp(to + keys * 430 * dt, 14, 346); x += (to - x) * Math.min(1, dt * 16); const old = y; vy -= 900 * dt; y += vy * dt;
        if (vy < 0) for (const p of pads) if (old >= p.y && y < p.y && Math.abs(x - p.x) < p.w / 2 + 11) { y = p.y; vy = p.gold ? 720 : 430; squash = 1; p.hit = .2; if (p.gold) { beep.good(); bits.burst(x, 470 - (y - cam), '#ffe27a', 10); } else tone(260 + (p.k || 0) % 12 * 22, 0, .1, .08, 'triangle', 420); safe = p; const f = Math.floor(p.y / 60); if (f > score) { bits.word('+' + (f - score), x, 440 - (y - cam), '#ffe27a'); score = f; } break; }
        const aim = y - 190; if (aim > cam) cam += (aim - cam) * Math.min(1, dt * 7); more();
        if (y < cam - 46) { out = 1; beep.bad(); bits.word('Whoops', clamp(x, 70, 290), 440, '#ffb3a6', 30); safe = pads.filter((p) => p.y >= cam + 20 && !p.v)[0] || pads.find((p) => p.y > cam); }
      },
      draw(c, t) {
        const s = cam % 240; for (let i = -1; i < 3; i++) tile(c, 0, s + i * 240); const Y = (q) => 470 - (q - cam);
        for (const p of pads) { const py = Y(p.y); if (py < -30 || py > 530) continue; const w = p.w, d = p.hit > 0 ? 5 : 0; if (p.hit) p.hit -= .016; rr(c, p.x - w / 2 + 3, py + 6, w, 16, 4, 'rgba(70,20,40,.25)'); const n = 6; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fff6e2' : p.gold ? '#f0ac1f' : p.v ? '#7a6bd1' : '#1f9e9a'; c.beginPath(); c.moveTo(p.x - w / 2 + i * w / n, py + d); c.lineTo(p.x - w / 2 + (i + 1) * w / n, py + d); c.lineTo(p.x - w / 2 + (i + 1) * w / n, py + 13 + d); c.arc(p.x - w / 2 + (i + .5) * w / n, py + 13 + d, w / n / 2, 0, Math.PI); c.closePath(); c.fill(); } rr(c, p.x - w / 2 - 2, py - 3 + d, w + 4, 6, 3, p.gold ? '#ffe27a' : '#3a1630'); }
        if (out <= 0) { c.save(); c.translate(x, Y(y)); c.scale(1 + squash * .22, 1 - squash * .25); c.rotate((to - x) * .006); guest(c, me.l, 0, -27, 58); c.restore(); }
      }
    };
  }
};

/* ---------- 18. Exact Change ---------- */
GAMES.change = {
  name: 'Exact Change', place: 'The gift shop', dur: () => 40, unit: 'points', max: 150, curses: ALL,
  rules: ['Tap the bills that add up to exactly the price. Tap again to put one back.', 'Easy prices are 2 points, harder ones 3.', 'Stuck? Skip it. It costs you nothing but time.'],
  bot: (rng) => around(rng, 12, 9),
  start({ rng, bits }) {
    const SHOP = ['Snow globe', 'Rubber duck', 'Ugly postcard', 'Hotel bathrobe', 'Tiny Eiffel Tower', 'Left sock', 'Seashell lamp', 'Used sunscreen', 'Lobster hat', 'Framed napkin'], F = ['#5b8f4e', '#3f7f9e', '#b0683a', '#84589c', '#b5475f', '#3f8f86'], at = (i) => [66 + i % 3 * 114, 290 + Math.floor(i / 3) * 84];
    const back = scene((c) => { wallpaper(c, '#f0c9a4', '#ecc198', 20); rr(c, 0, 70, W, 8, 0, '#8a5638'); rr(c, 0, 226, W, 274, 0, '#6e3722'); rr(c, 0, 226, W, 12, 0, '#a8633c'); for (let i = 0; i < 8; i++) { const x = 22 + i * 46; if (i % 3 === 0) { oval(c, x, 52, 16, 16, '#9fd3e0'); rr(c, x - 13, 62, 26, 9, 3, '#7d2f43'); poly(c, [[x - 6, 60], [x, 44], [x + 6, 60]], '#2f7f5a'); } else if (i % 3 === 1) { oval(c, x, 60, 13, 10, '#ffd23c'); oval(c, x + 7, 47, 8, 8, '#ffd23c'); poly(c, [[x + 13, 46], [x + 22, 49], [x + 13, 51]], '#e8862c'); oval(c, x + 9, 45, 1.5, 1.5, '#111'); } else { rr(c, x - 12, 40, 24, 30, 3, '#fff'); rr(c, x - 9, 43, 18, 14, 1, '#1f9e9a'); rr(c, x - 9, 57, 18, 5, 0, '#f2c14b'); } } });
    let n = 0, want, cards, on, score = 0, wait = 0, pts = 2; const fresh = () => { const hard = n > 2 ? Math.min(.75, n * .07) : 0, many = rng() < hard ? 4 : n > 1 ? 3 : 2; cards = []; while (cards.length < 6) { const v = 1 + Math.floor(rng() * (n < 2 ? 12 : 19)); if (!cards.includes(v)) cards.push(v); } want = cards.slice(0, many).reduce((a, b) => a + b, 0); pts = many > 3 ? 3 : 2; cards = shuffle(cards, rng); on = new Set(); n++; }; fresh(); const sum = () => [...on].reduce((a, i) => a + cards[i], 0);
    return {
      get score() { return score; }, step(dt) { if (wait > 0 && (wait -= dt) <= 0) fresh(); },
      down(x, y) { if (wait > 0) return; if (y > 448 && Math.abs(x - 180) < 70) { beep.tick(); fresh(); return; } const i = cards.findIndex((_, k) => Math.abs(x - at(k)[0]) < 55 && Math.abs(y - at(k)[1]) < 40); if (i < 0) return; on.has(i) ? on.delete(i) : on.add(i); beep.tick(); if (sum() === want) { score += pts; wait = .4; beep.good(); bits.word('+' + pts, 180, 250, '#ffe27a', 36); bits.burst(180, 180, '#ffe27a', 12); } },
      draw(c) {
        back(c); rr(c, 52, 94, 256, 118, 10, '#fffaf0'); rr(c, 52, 94, 256, 30, 10, '#b3202f'); write(c, SHOP[(n * 3) % 10], 180, 110, 16, '#fff', { font: 'Figtree', weight: 800 }); write(c, '$' + want, 180, 154, 46, '#2b1838'); const s = sum(); write(c, s > want ? `$${s} is too much` : `You have $${s}`, 180, 194, 18, s > want ? '#c8321f' : '#5a4a68', { font: 'Figtree', weight: 800 });
        cards.forEach((v, i) => { const [x, y0] = at(i), y = y0 - (on.has(i) ? 7 : 0); rr(c, x - 51, y0 - 32, 102, 70, 8, 'rgba(20,0,20,.35)'); rr(c, x - 51, y - 35, 102, 68, 8, on.has(i) ? '#ffe27a' : '#e9f0df'); rr(c, x - 46, y - 30, 92, 58, 5, F[i]); oval(c, x, y - 1, 25, 25, on.has(i) ? '#ffe27a' : '#e9f0df'); write(c, v, x, y, 25, F[i]); for (const q of [-1, 1]) write(c, '$', x + q * 36, y - q * 17, 12, '#fff'); }); rr(c, 112, 456, 136, 36, 18, '#2b1838'); write(c, 'Skip', 180, 475, 17, '#ffe7b0');
      }
    };
  }
};

/* ---------- 19. Conga Line ---------- */
GAMES.conga = {
  name: 'Conga Line', place: 'The dance floor', dur: () => 36, unit: 'dancers', max: 120, curses: ALL,
  rules: ['You lead the conga. Hold or slide your finger where you want to go.', 'Dance past the guests and they join the line. Every dancer is a point.', 'Don’t run into your own line: you lose the last 4.'],
  bot: (rng) => around(rng, 24, 14),
  start({ rng, bits, me }) {
    const back = scene((c) => { c.fillStyle = '#1b1038'; c.fillRect(0, 0, W, H); for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) { const v = (x * 5 + y * 3) % 7; rr(c, x * 45 + 1, y * 50 + 1, 43, 48, 4, ['#3d1f63', '#4a2472', '#2f2a72', '#5b2468', '#35205a', '#44306f', '#3a1c58'][v]); } glow(c, 180, 250, 260, 'rgba(255,120,180,.28)'); });
    const ports = shuffle([...Array(48).keys()].filter((l) => l !== me.l), rng), path = [], GAP = 27; let x = 180, y = 380, a = -Math.PI / 2, to = null, line_ = [], free = [], n = 0, safe = 0, key = null, lights = 0;
    const put = () => { let p; for (let k = 0; k < 30; k++) { p = { x: 34 + rng() * 292, y: 40 + rng() * 420, l: ports[n % ports.length], w: rng() * 6 }; if (Math.hypot(p.x - x, p.y - y) > 90) break; } n++; free.push(p); }; put(); put(); put();
    const spot = (i) => path[Math.min(path.length - 1, Math.round((i + 1) * GAP / 2))] || { x, y };
    return {
      get score() { return line_.length; }, down: (px, py) => { to = [px, py]; }, move: (px, py) => { to = [px, py]; }, key: (k, on) => { if (on) { key = { left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2 }[k] ?? key; to = null; } },
      step(dt, t) {
        lights = t; safe -= dt; const v = 118 + Math.min(70, t * 1.5 + line_.length); let w = a; if (to) { if (Math.hypot(to[0] - x, to[1] - y) > 12) w = Math.atan2(to[1] - y, to[0] - x); } else if (key !== null) w = key; let d = Math.atan2(Math.sin(w - a), Math.cos(w - a)); a += clamp(d, -5.4 * dt, 5.4 * dt); let nx = x + Math.cos(a) * v * dt, ny = y + Math.sin(a) * v * dt; if (nx < 20 || nx > 340) { a = Math.PI - a; nx = clamp(nx, 20, 340); } if (ny < 24 || ny > 476) { a = -a; ny = clamp(ny, 24, 476); }
        let left = Math.hypot(nx - x, ny - y); while (left > 0) { const l = path[0] || { x, y }, q = Math.hypot(nx - l.x, ny - l.y); if (q < 2) break; path.unshift({ x: l.x + (nx - l.x) / q * 2, y: l.y + (ny - l.y) / q * 2 }); left -= 2; } path.length = Math.min(path.length, (line_.length + 3) * GAP); x = nx; y = ny;
        const g = free.findIndex((p) => Math.hypot(p.x - x, p.y - y) < 32); if (g >= 0) { const p = free.splice(g, 1)[0]; line_.push(p.l); tone(440 + line_.length % 8 * 55, 0, .12, .09, 'triangle'); bits.word('+1', p.x, p.y - 20, '#ffe27a'); put(); if (free.length < 4 && line_.length % 6 === 0) put(); }
        if (safe <= 0) for (let i = 2; i < line_.length; i++) { const s = spot(i); if (Math.hypot(s.x - x, s.y - y) < 18) { const k = Math.min(4, line_.length); line_.length -= k; safe = 1.5; beep.bad(); bits.word('-' + k, x, y - 24, '#ffb3a6', 32); break; } }
      },
      draw(c, t) {
        back(c); for (let i = 0; i < 5; i++) { const q = Math.floor(t * 2 + i * 7); c.globalAlpha = .28; rr(c, (q * 3 + i) % 8 * 45 + 1, (q * 7 + i * 3) % 10 * 50 + 1, 43, 48, 4, ['#ff5b9a', '#35d0c5', '#ffc94f'][i % 3]); } c.globalAlpha = 1;
        for (const p of free) { const k = Math.abs(Math.sin(t * 5 + p.w)) * 5; c.globalAlpha = .9; c.lineWidth = 3; c.strokeStyle = '#ffe27a'; oval(c, p.x, p.y + 4, 24, 24); c.stroke(); c.globalAlpha = 1; oval(c, p.x, p.y + 22, 15, 4, 'rgba(0,0,20,.4)'); guest(c, p.l, p.x, p.y - k, 40); }
        for (let i = line_.length - 1; i >= 0; i--) { const s = spot(i); oval(c, s.x, s.y + 17, 13, 4, 'rgba(0,0,20,.4)'); guest(c, line_[i], s.x, s.y - Math.abs(Math.sin(t * 9 - i * .7)) * 5, 35); }
        if (safe > 0 && Math.sin(t * 40) > 0) c.globalAlpha = .4; oval(c, x, y + 24, 20, 5, 'rgba(0,0,20,.45)'); guest(c, me.l, x, y - Math.abs(Math.sin(t * 9)) * 5, 52); c.globalAlpha = 1; if (to) { c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; oval(c, to[0], to[1], 10, 10); c.stroke(); }
      }
    };
  }
};

/* ---------- 20. Majority Rules: think like everybody else ---------- */
const POLL = [['Best thing at the breakfast buffet?', 'Pancakes', 'Bacon', 'Waffles', 'Fruit'], ['What do guests steal the most?', 'Towels', 'Shampoo', 'Bathrobes', 'Pens'], ['Worst neighbor to have?', 'A snorer', 'A crying baby', 'A drummer', 'Newlyweds'], ['First thing you do in a hotel room?', 'Jump on the bed', 'Check the view', 'Check the bathroom', 'Find the wifi'], ['Worst thing to find in the pool?', 'A bandage', 'A shark', 'Your ex', 'Hair'], ['Best place for a nap?', 'The beach', 'The couch', 'The plane', 'The bathtub'], ['Which animal would run the best hotel?', 'Cat', 'Dog', 'Penguin', 'Horse'], ['Best pizza topping?', 'Pepperoni', 'Mushrooms', 'Pineapple', 'Extra cheese'], ['What do you always forget to pack?', 'Toothbrush', 'Charger', 'Socks', 'Sunscreen'], ['Worst job in the hotel?', 'Toilet cleaner', 'Night shift', 'Lifeguard', 'Manager'], ['Which superpower?', 'Flying', 'Invisible', 'Time travel', 'Mind reading'], ['What goes best with coffee?', 'Cake', 'Silence', 'A cookie', 'More coffee'], ['Best seat on a plane?', 'Window', 'Aisle', 'Middle', 'The pilot’s'], ['What’s under the hotel bed?', 'Dust', 'A monster', 'One sock', 'Money'], ['Best ice cream flavor?', 'Chocolate', 'Vanilla', 'Strawberry', 'Mint'], ['Who would win a fight?', 'A bear', 'A gorilla', 'A crocodile', 'Grandma'], ['What time is checkout, really?', '10', '11', 'Noon', 'Never'], ['Best way to get to the lobby?', 'Elevator', 'Stairs', 'Slide', 'Window'], ['What ruins a vacation fastest?', 'Rain', 'Sunburn', 'Family', 'Food poisoning'], ['Pick a room number', '7', '13', '69', '217'], ['Best midnight snack?', 'Cold pizza', 'Cereal', 'Cheese', 'Chips'], ['What do you do with the tiny soap?', 'Use it', 'Take it', 'Eat it', 'Ignore it'], ['Worst karaoke song?', 'A sad one', 'A rap', 'A love song', 'The national anthem'], ['Where would you hide from the manager?', 'Closet', 'Under the bed', 'Behind a plant', 'In the pool'], ['Best season for a trip?', 'Spring', 'Summer', 'Fall', 'Winter'], ['What’s the scariest sound at night?', 'Footsteps', 'A mosquito', 'Scratching', 'Laughing']];
const pollOf = (g) => shuffle([...Array(POLL.length).keys()], rngOf(seedFor(g, 310))).slice(0, 5), votes = (p) => { const a = (p.pk || '').split('.'); return [0, 1, 2, 3, 4].map((k) => /^[0-3]$/.test(a[k] || '') ? +a[k] : -1); };
const agree = (g, p, k) => { const v = votes(p)[k], o = inGame(g).filter((q) => q.i !== p.i); return v < 0 || !o.length ? 0 : Math.round(10 * o.filter((q) => votes(q)[k] === v).length / o.length); };
GAMES.poll = {
  name: 'Majority Rules', place: 'The breakfast room', dur: (n) => Math.round(28 + waitFor(n) + 15), unit: 'points', max: 50, curses: ['flip', 'tiny', 'steam', 'quake', 'cards', 'gull', 'late'],
  rules: ['Five questions. Don’t pick what you think, pick what most guests will pick.', 'The more guests who picked the same as you, the more points: up to 10 each.', 'You have 28 seconds for all five.'],
  bot: () => 0, picks: (rng) => [0, 1, 2, 3, 4].map(() => Math.floor(rng() ** 1.8 * 4)).join('.'), judge: (g, p) => [0, 1, 2, 3, 4].reduce((a, k) => a + agree(g, p, k), 0),
  start(env) {
    const { bits } = env, Q = pollOf(env.g), my = [-1, -1, -1, -1, -1], R = 28 + waitFor(env.g.n), C = ['#e4573d', '#1f9e9a', '#e3a021', '#7a6bd1']; let q = 0, now = 0, shown = -1, score = 0;
    const back = scene((c) => { for (let y = 0; y < 13; y++) for (let x = 0; x < 9; x++) { c.fillStyle = (x + y) % 2 ? '#f6e2c0' : '#f2d8ae'; c.fillRect(x * 40, y * 40, 40, 40); } oval(c, 40, 470, 54, 54, '#fff'); oval(c, 40, 470, 38, 38, '#e9eef2'); oval(c, 30, 464, 18, 15, '#fffdf7'); oval(c, 30, 464, 8, 8, '#f6b52c'); oval(c, 330, 30, 40, 40, '#fff'); oval(c, 330, 30, 27, 27, '#6b3f24'); });
    const wrap = (c, s, y, size) => { c.font = `${size}px Title,Figtree,sans-serif`; const l = ['']; for (const w of s.split(' ')) { const n = (l.at(-1) + ' ' + w).trim(); if (c.measureText(n).width > 300 && l.at(-1)) l.push(w); else l[l.length - 1] = n; } l.forEach((w, i) => write(c, w, 180, y + (i - (l.length - 1) / 2) * size * 1.12, size, '#5a1832')); };
    return {
      get score() { return score; }, down(x, y) { if (now > 28) return; const i = Math.floor((y - 190) / 64); if (i < 0 || i > 3 || y > 446) { const k = Math.floor((x - 80) / 40); if (y > 452 && k >= 0 && k < 5) { q = k; beep.tick(); } return; } my[q] = i; beep.thud(); env.pick(my.map((v) => v < 0 ? 'x' : v).join('.')); const e = my.indexOf(-1); if (e >= 0) q = e; },
      step(dt, t) { now = t; if (t > R) { const k = Math.min(4, Math.floor((t - R) / 3)); q = k; if (k !== shown) { shown = k; const me = { ...env.player(), pk: my.map((v) => v < 0 ? 'x' : v).join('.') }, got = agree({ ...env.g, p: env.g.p.map((p) => p.i === me.i ? me : p) }, me, k); score += got; if (my[k] >= 0) bits.word('+' + got, 300, 214 + my[k] * 64, '#ffe27a', 32); got > 4 ? beep.good() : beep.thud(); } } },
      draw(c, t) {
        back(c); const open = t > R, o = POLL[Q[q]], all = inGame(env.g), me = env.player(); rr(c, 14, 76, 332, 98, 14, '#fffaf0'); wrap(c, o[0], 126, 22); write(c, open ? `${score} points` : t > 28 ? 'Counting the votes...' : `Question ${q + 1} of 5`, 180, 32, 19, '#5a1832'); if (t <= 28) write(c, Math.ceil(28 - t), 180, 58, 20, '#c8321f');
        for (let i = 0; i < 4; i++) { const y = 190 + i * 64, mine = my[q] === i; rr(c, 18, y + 4, 324, 56, 12, 'rgba(90,30,30,.25)'); rr(c, 18, y, 324, 56, 12, mine ? '#2b1838' : C[i]); if (mine) { c.lineWidth = 4; c.strokeStyle = C[i]; c.stroke(); } if (!open) write(c, o[i + 1], 180, y + 29, 20, '#fff', { font: 'Figtree', weight: 800 }); else { const l = all.filter((p) => (p.i === me.i ? my[q] : votes(p)[q]) === i); write(c, o[i + 1], 32, y + 17, 16, '#fff', { font: 'Figtree', weight: 800, align: 'left' }); l.slice(0, 9).forEach((p, k) => guest(c, p.l, 42 + k * 26, y + 40, 29)); write(c, l.length, 316, y + 29, 24, '#fff'); } }
        for (let k = 0; k < 5; k++) { oval(c, 100 + k * 40, 474, 16, 16, k === q ? '#5a1832' : my[k] >= 0 ? '#1f9e9a' : '#fff'); write(c, k + 1, 100 + k * 40, 475, 15, k === q || my[k] >= 0 ? '#fff' : '#5a1832'); }
      }
    };
  }
};
if (typeof module !== 'undefined') module.exports = GAMES;
