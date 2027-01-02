/* The twelve mini games. Each runs on its own phone from the same seed, so everybody gets the same game */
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
if (typeof module !== 'undefined') module.exports = GAMES;
