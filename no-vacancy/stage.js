/* Where every mini game is played: one canvas that's 360 by 500 on every phone, so nobody sees more than anybody else.
   A game is { name, place, dur(n), unit, max, rules, curses, bot(rng, g), start(env) } and start() gives
   { step(dt, t), draw(c, t), down(x, y), move(x, y), up(x, y), key(k, on), score }. The sabotages sit on top of any game */
const W = 360, H = 500;
const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } };
const oval = (c, x, y, a, b, f) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); if (f) { c.fillStyle = f; c.fill(); } };
const poly = (c, pts, f) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } };
const line = (c, pts, s, w = 2) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = s; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
const write = (c, text, x, y, size, f, { font = 'Title', align = 'center', edge, weight = '' } = {}) => { c.font = `${weight} ${size}px ${font},Figtree,sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineWidth = size / 5; c.lineJoin = 'round'; c.strokeStyle = edge; c.strokeText(text, x, y); } c.fillStyle = f; c.fillText(text, x, y); };
const guest = (c, l, x, y, s) => { const im = picture(l); if (im.complete && im.naturalWidth) c.drawImage(im, x - s / 2, y - s / 2, s, s * 1.04); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const scene = (draw, w = W, h = H) => { const k = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k); draw(c); return (to, x = 0, y = 0) => to.drawImage(cv, x, y, w, h); }; // painted once, then only copied

/* little words and crumbs that fly up */
class Bits {
  list = [];
  word(text, x, y, f = '#fff', size = 20) { this.list.push({ text, x, y, f, size, t: 0, d: .9 }); }
  burst(x, y, f, n = 8, v = 120) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = v * (.4 + Math.random() * .8); this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, f, r: 2 + Math.random() * 3, t: 0, d: .5 + Math.random() * .3 }); } }
  step(dt) { for (const b of this.list) { b.t += dt; if (b.text) b.y -= 40 * dt; else { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; } } this.list = this.list.filter((b) => b.t < b.d); }
  draw(c) { for (const b of this.list) { c.globalAlpha = Math.min(1, (b.d - b.t) * 4); if (b.text) write(c, b.text, b.x, b.y, b.size, b.f, { edge: '#1b1230' }); else oval(c, b.x, b.y, b.r, b.r, b.f); } c.globalAlpha = 1; }
}
const beep = { good: () => { tone(660, 0, .09, .08, 'triangle'); tone(880, .07, .14, .08, 'triangle'); }, bad: () => tone(190, 0, .25, .1, 'sawtooth', 90), tick: () => tone(500, 0, .05, .05, 'triangle'), thud: () => tone(130, 0, .14, .16, 'sine', 60), go: () => tone(880, 0, .4, .1, 'triangle'), gull: () => { tone(1100, 0, .18, .05, 'sawtooth', 700); tone(1200, .2, .22, .05, 'sawtooth', 650); }, knock: () => { for (const t of [0, .13, .26]) tone(170, t, .06, .2, 'square', 90); } };

/* ---- the sabotages ---- */
const TINY = .5;
const CURSE = {
  steam: () => {
    const puff = scene((c) => { const g = c.createRadialGradient(100, 100, 10, 100, 100, 98); g.addColorStop(0, 'rgba(240,246,248,.97)'); g.addColorStop(.6, 'rgba(232,240,244,.86)'); g.addColorStop(1, 'rgba(232,240,244,0)'); c.fillStyle = g; c.fillRect(0, 0, 200, 200); }, 200, 200);
    const l = [...Array(7).keys()].map((i) => ({ x: i * 77 % 360, y: 40 + i * 71, v: (i % 2 ? 1 : -1) * (26 + i * 5) }));
    return { step: (dt) => { for (const p of l) { p.x += p.v * dt; if (p.x > 470) p.x = -110; if (p.x < -110) p.x = 470; } }, draw: (c) => { for (const p of l) puff(c, p.x - 100, p.y - 100); } };
  },
  dark: () => { let x = W / 2, y = H / 2; return { see: (a, b) => { x = a; y = b; }, draw: (c) => { const g = c.createRadialGradient(x, y, 46, x, y, 96); g.addColorStop(0, 'rgba(8,5,20,0)'); g.addColorStop(1, 'rgba(8,5,20,.985)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } }; },
  quake: () => { let t = 0; return { step: (dt) => { t += dt; if (t % 2.1 < dt) beep.thud(); }, shift: () => { const k = Math.max(.35, 1 - t % 2.1 * .8); return [Math.sin(t * 47) * 11 * k, Math.cos(t * 39) * 13 * k, Math.sin(t * 31) * .035 * k]; } }; },
  cards: () => {
    let next = 2.5, on = null; const WHO = [['Room service!', 'You ordered 14 eggs?'], ['Housekeeping!', 'Is this your sock?'], ['Front desk!', 'Your car is in the pool.'], ['Room service!', 'One warm shrimp.'], ['Hello!', 'Wrong room. Sorry. Hi.'], ['Maintenance!', 'Did you hear dripping?']]; let k = 0;
    return {
      step: (dt) => { if (on) return; next -= dt; if (next < 0) { on = { x: 30 + Math.random() * 180, k: k++ % WHO.length, s: 0 }; beep.knock(); } },
      draw: (c, dt) => {
        if (!on) return; on.s = Math.min(1, on.s + .09); const y = mix(520, 90, 1 - (1 - on.s) ** 3);
        rr(c, 18, y, 324, 320, 16, '#fbf1d9'); rr(c, 18, y, 324, 54, 16, '#b3202f'); write(c, WHO[on.k][0], W / 2, y + 28, 22, '#fff'); guest(c, on.k % 2 ? 11 : 23, W / 2, y + 130, 140);
        write(c, WHO[on.k][1], W / 2, y + 222, 19, '#2b1838', { font: 'Figtree', weight: 700 }); rr(c, on.x, y + 250, 120, 50, 25, '#1f9e9a'); write(c, 'No thanks', on.x + 60, y + 275, 17, '#fff', { font: 'Figtree', weight: 800 });
      },
      hit: (x, y) => { if (!on) return false; if (x > on.x - 8 && x < on.x + 128 && y > 332 && y < 400 && on.s > .8) { on = null; next = 3.5 + Math.random() * 2; beep.tick(); } return true; }
    };
  },
  gull: () => {
    const g = { x: -80, y: 200, tx: 180, ty: 250, sit: 0, hits: 0, flap: 0, away: 0 }; beep.gull();
    return {
      step: (dt) => { g.flap += dt * (g.sit ? 2 : 13); if (g.away) { g.x += 380 * dt; g.y -= 160 * dt; if (g.x > 460) { g.away = 0; g.x = -90; g.y = 60 + Math.random() * 300; g.tx = 90 + Math.random() * 180; g.ty = 130 + Math.random() * 230; } return; } const d = Math.hypot(g.tx - g.x, g.ty - g.y); if (d > 4) { g.sit = 0; g.x += (g.tx - g.x) / d * 210 * dt; g.y += (g.ty - g.y) / d * 210 * dt; } else { g.sit = 1; } },
      draw: (c) => {
        c.save(); c.translate(g.x, g.y); const f = Math.sin(g.flap);
        if (g.sit) { line(c, [[-10, 66], [-12, 96], [-24, 98]], '#e8862c', 5); line(c, [[14, 66], [14, 96], [2, 98]], '#e8862c', 5); }
        poly(c, [[-60, 20], [-118, 44], [-64, 50]], '#3b4252'); oval(c, 0, 24, 76, 50, '#fbfaf6'); oval(c, 8, 38, 64, 34, '#dfe3ea');
        c.save(); c.translate(-8, 10); c.rotate(g.sit ? .12 + f * .03 : f * .8); c.beginPath(); c.moveTo(34, -6); c.quadraticCurveTo(-30, -44, -92, 20); c.quadraticCurveTo(-30, 46, 34, 24); c.closePath(); c.fillStyle = '#a9b3c4'; c.fill(); poly(c, [[-60, 2], [-96, 20], [-50, 26]], '#3b4252'); c.restore();
        oval(c, 56, -38, 34, 32, '#fbfaf6'); poly(c, [[34, -24], [78, -16], [60, 20], [20, 14]], '#fbfaf6'); c.beginPath(); c.moveTo(84, -46); c.quadraticCurveTo(128, -44, 126, -24); c.quadraticCurveTo(104, -26, 84, -28); c.closePath(); c.fillStyle = '#f0a52c'; c.fill(); oval(c, 118, -30, 4, 4, '#c8321f'); oval(c, 66, -46, 8, 8, '#ffe27a'); oval(c, 68, -46, 4, 4, '#14101c'); line(c, [[52, -58], [76, -53]], '#3b4252', 3.5);
        c.restore();
      },
      hit: (x, y) => { if (g.away || Math.hypot((x - g.x) / 1.15, y - g.y) > 78) return false; g.away = 1; beep.gull(); return true; }
    };
  }
};

/* ---- runs one game on the canvas ---- */
class Stage {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.keys = new Set(); this.held = false;
    // in the mirror a touch is not turned around: you press left and go right
    const at = (e) => { const b = canvas.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; if (this.curse === 'flip') { x = 1 - x; y = 1 - y; } return [x * W, y * H]; };
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.finger !== undefined && this.finger !== e.pointerId && this.held) return; this.finger = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch {} const [x, y] = at(e); this.held = true; this.top?.see?.(x, y); if (!this.live) return; if (this.top?.hit?.(x, y)) { this.held = false; return; } this.game.down?.(x, y); });
    canvas.addEventListener('pointermove', (e) => { const [x, y] = at(e); this.top?.see?.(x, y); if (this.live && (this.held ? e.pointerId === this.finger : e.pointerType === 'mouse')) this.game.move?.(x, y, this.held); });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => { if (e.pointerId !== this.finger) return; this.finger = undefined; if (!this.held) return; this.held = false; const [x, y] = at(e); if (this.live) this.game.up?.(x, y); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    const press = (e) => { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'space' }[e.key]; if (!k || !this.live || e.repeat || e.target.closest?.('button,input,a') || !document.getElementById('over').hidden) return; e.preventDefault(); this.game.key?.(k, e.type === 'keydown'); };
    addEventListener('keydown', press); addEventListener('keyup', press);
  }
  size() { const b = this.cv.clientWidth || W, k = Math.min(2, devicePixelRatio || 1), w = Math.round(Math.max(200, Math.min(620, b)) * k); if (this.cv.width !== w) { this.cv.width = w; this.cv.height = Math.round(w * H / W); } this.k = this.cv.width / W; }
  /* clock(): seconds into the game, below 0 while counting down. over(score) comes once */
  play(game, env, { clock, dur, curse = null, over }) {
    this.stop(); this.curse = curse; this.top = CURSE[curse]?.() || null; this.game = game.start(env); this.env = env; this.clock = clock; this.dur = dur; this.done = over; this.held = false; this.finger = undefined;
    this.cv.dataset.curse = curse || ''; this.size(); this.last = null; this.count = null; this.at = 0;
    const frame = () => { this.raf = requestAnimationFrame(frame); this.frame(); }; this.raf = requestAnimationFrame(frame);
  }
  get live() { return !!this.game && this.on; }
  frame() {
    const t0 = this.clock(), lag = this.curse === 'late' ? 6 : 0, t = t0 - lag, c = this.c, now = performance.now();
    let dt = this.last === null ? 0 : Math.min(.05, (now - this.last) / 1000); this.last = now;
    this.on = t >= 0 && t0 < this.dur; this.size();
    if (this.on) { this.at = t; this.game.step?.(dt, t, this.dur - t0); this.top?.step?.(dt); this.env.bits.step(dt); }
    c.setTransform(this.k, 0, 0, this.k, 0, 0); c.save();
    const s = this.on && this.top?.shift?.(); if (s) { c.fillStyle = '#1b1230'; c.fillRect(0, 0, W, H); c.translate(W / 2 + s[0], H / 2 + s[1]); c.rotate(s[2]); c.translate(-W / 2, -H / 2); }
    this.game.draw(c, Math.max(0, t), dt); this.env.bits.draw(c); c.restore();
    if (this.on) this.top?.draw?.(c, dt);
    if (t < 0) {
      c.fillStyle = 'rgba(20,10,34,.5)'; c.fillRect(0, 0, W, H); const n = Math.ceil(-t);
      if (n !== this.count) { this.count = n; if (n <= 3) beep.tick(); }
      if (lag && t0 >= 0) { write(c, 'Still asleep', W / 2, H / 2 - 50, 32, '#ffd98a'); write(c, 'No wake-up call', W / 2, H / 2 - 14, 18, '#fff', { font: 'Figtree', weight: 700 }); write(c, n, W / 2, H / 2 + 50, 60, '#fff'); }
      else if (n <= 3) write(c, n, W / 2, H / 2, 120, '#ffd98a', { edge: '#1b1230' }); else write(c, 'Get ready', W / 2, H / 2, 40, '#fff');
    } else if (this.count) { this.count = 0; beep.go(); }
    if (t0 >= this.dur && this.done) { const d = this.done; this.done = null; this.held = false; d(this.game.score); }
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.game = null; this.top = null; this.on = false; }
}
