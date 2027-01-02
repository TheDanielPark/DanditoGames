/* The six stations. Each draws itself on the one canvas and is worked by touch. Sizes are in a space 360 wide.
   kitchen gives them: out(dish) puts a finished dish on the counter and returns false when that's full, say(text), sound */
const FONT = '"Kitchen Text", system-ui, sans-serif';
const label = (x, s, a, b, size = 15, color = '#fff6e4', align = 'center') => { x.font = `600 ${size}px ${FONT}`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(s, a, b); };
const tag = (x, s, a, b, color = '#1b1512', ink = '#fff6e4', size = 15) => { x.font = `600 ${size}px ${FONT}`; const w = x.measureText(s).width + 16; box(x, a - w / 2, b - 11, w, 22, 6); x.fillStyle = color; x.fill(); label(x, s, a, b + .5, size, ink); };
// a bar with a part for every state, and a mark for where it is now
function gauge(x, a, b, w, at, zones) { // zones: [[from, to, color]], everything from 0 to 1
  box(x, a - w / 2 - 2, b - 2, w + 4, 13, 6); x.fillStyle = '#17110f'; x.fill(); x.save(); box(x, a - w / 2, b, w, 9, 4.5); x.clip(); x.fillStyle = '#4a4038'; x.fillRect(a - w / 2, b, w, 9);
  for (const [p, q, c] of zones) { x.fillStyle = c; x.fillRect(a - w / 2 + p * w, b, (q - p) * w, 9); } x.restore();
  const m = a - w / 2 + Math.min(1, at) * w; x.fillStyle = '#fff'; x.strokeStyle = '#17110f'; x.lineWidth = 2; x.beginPath(); x.moveTo(m, b + 11); x.lineTo(m - 7, b - 6); x.lineTo(m + 7, b - 6); x.closePath(); x.fill(); x.stroke();
}
const steel = (x, w, h, a = '#a9afb0', b = '#7b8284') => { x.fillStyle = down(x, 0, h, a, b); x.fillRect(0, 0, w, h); const r = dice(12); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '20,30,35'},${r() * .07})`; x.fillRect(0, r() * h, w, .6 + r()); } };
const STEAM = (x, a, b, t, n = 3, k = 1) => { for (let i = 0; i < n; i++) { const p = (t * .5 + i / n) % 1; x.fillStyle = `rgba(255,255,255,${.15 * Math.sin(p * Math.PI)})`; circle(x, a + Math.sin(t * 1.7 + i * 2.4) * 9 * k + (i - (n - 1) / 2) * 15 * k, b - p * 44 * k, (7 + p * 13) * k); x.fill(); } };

class Station {
  constructor(kitchen, s) { this.k = kitchen; this.s = s; this.time = 0; this.back = null; this.touch = null; this.reset(); }
  get info() { return STATIONS[this.s]; }
  size(W, H) { this.W = W; this.H = H; this.back = null; }
  reset() {}
  get used() { return false; }        // there's something to throw away
  ready() { return null; }            // the dish as it is now, if it can go on the counter
  bad() { return null; }              // why it can only be thrown away
  word() { return this.info.how; }    // the line under the picture
  calls() { return false; }           // something here needs a hand soon
  live() { return false; }            // something moves
  heat() { return 0; }                // how loud it sizzles
  update() {} press() {} move() {} let() {}
  paint(x) {
    if (!this.back) { const k = x.getTransform().a; this.back = canvasOf(this.W * k, this.H * k); const b = this.back.getContext('2d'); b.scale(k, k); this.scene(b, this.W, this.H); }
    x.drawImage(this.back, 0, 0, this.W, this.H); this.draw(x, this.W, this.H);
  }
  /* the steel pans of food along the bottom */
  get bins() { return this.info.kinds; }
  get binY() { return this.H - 42; }
  binX(i) { const n = this.bins.length, w = this.W / n; return [w * (i + .5), w - 10]; }
  paintBins(x, art, names = this.bins) {
    names.forEach((name, i) => {
      const [a, w] = this.binX(i), y = this.binY; box(x, a - w / 2, y - 36, w, 74, 9); x.fillStyle = down(x, y - 36, y + 38, '#e6eaea', '#8d9597'); x.fill(); x.strokeStyle = 'rgba(25,35,38,.55)'; x.lineWidth = 1.5; x.stroke();
      box(x, a - w / 2 + 5, y - 31, w - 10, 45, 6); x.fillStyle = down(x, y - 31, y + 14, '#3c4447', '#616b6e'); x.fill(); x.save(); x.clip(); x.translate(a, y - 8); art(x, i, w); x.restore();
      label(x, name[0].toUpperCase() + name.slice(1), a, y + 26.500, 15, '#1e1714');
    });
  }
  binAt(a, b) { if (b < this.binY - 38) return -1; return Math.max(0, Math.min(this.bins.length - 1, Math.floor(a / (this.W / this.bins.length)))); }
}

class Grill extends Station {
  reset() { this.slots = [null, null]; this.flips = [0, 0]; }
  get mid() { return (this.binY - 40) / 2 + 8; }
  slotX(i) { return this.W / 2 + (i ? 1 : -1) * Math.min(95, this.W * .24); }
  live() { return this.slots.some(Boolean); }
  heat() { return this.slots.filter(Boolean).length * .5; }
  state(o) { const g = TUNE.grill; if (o.burnt) return 4; if (!o.side) return 0; return o.t < g.rare ? 0 : o.t < g.medium ? 1 : o.t < g.well ? 2 : 3; }
  calls() { const g = TUNE.grill; return this.slots.some((o) => o && !o.burnt && (o.side ? o.t > g.well + .8 : o.t > g.flip)); }
  update(dt) { const g = TUNE.grill; this.slots.forEach((o, i) => { if (!o) return; o.t += dt; o.turn = Math.max(0, (o.turn || 0) - dt * 4); if (!o.burnt && o.t > (o.side ? g.burnt : g.char)) { o.burnt = true; this.k.sound.burn(); this.k.burnt(); } }); }
  press(a, b) {
    const i = this.binAt(a, b);
    if (i >= 0) { const s = this.slots.indexOf(null); if (s < 0) return this.k.say('The grill is full'); this.slots[s] = { kind: i, side: 0, t: 0 }; this.k.sound.sizzle(); return; }
    const s = a < this.W / 2 ? 0 : 1, o = this.slots[s]; if (!o) return this.k.say('Pick something from the pans below');
    if (o.burnt) { this.slots[s] = null; this.k.sound.bin(); return; }
    if (!o.side) { if (o.t < TUNE.grill.flip) return this.k.say('Not yet. Flip it when it says so'); o.side = 1; o.t = 0; o.turn = 1; this.k.sound.sizzle(); return; }
    const d = this.state(o); if (!d) return this.k.say('Still raw');
    if (this.k.out(dish(0, o.kind, d - 1))) this.slots[s] = null;
  }
  scene(x, W, H) {
    steel(x, W, H, '#6a7072', '#3e4446'); const y = 8, h = this.binY - 52; box(x, 10, y, W - 20, h, 12); x.fillStyle = '#0d0a09'; x.fill(); x.save(); x.clip();
    const r = dice(77); for (let i = 0; i < 170; i++) { const a = 10 + r() * (W - 20), b = y + r() * h, s = 7 + r() * 12, hot = r(); soft(x, Array.from({ length: 7 }, (_, j) => [a + Math.cos(j / 7 * TAU) * s * (.7 + r() * .5), b + Math.sin(j / 7 * TAU) * s * (.6 + r() * .4)])); x.fillStyle = radial(x, a, b, s * 1.1, hot > .45 ? '#ffb13d' : '#6b2a18', hot > .45 ? '#e2430f' : '#2e1610', '#140c0a'); x.fill(); }
    x.fillStyle = 'rgba(10,4,2,.28)'; x.fillRect(0, 0, W, H);
    for (let a = 20; a < W - 10; a += 16) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(a + 2, y, 7, h); const g = x.createLinearGradient(a, 0, a + 7, 0); g.addColorStop(0, '#5f5b57'); g.addColorStop(.4, '#3a3633'); g.addColorStop(1, '#171412'); x.fillStyle = g; x.fillRect(a, y, 7, h); }
    for (const b of [y + 12, y + h - 20]) { x.fillStyle = down(x, b, b + 8, '#6b6661', '#1b1816'); x.fillRect(10, b, W - 20, 8); } x.restore(); x.strokeStyle = '#1a1c1d'; x.lineWidth = 4; box(x, 10, y, W - 20, h, 12); x.stroke();
    this.paintBins(x, (x, i, w) => { const k = this.bins[i]; x.scale(.62, .62); for (const d of [-44, 44, 0]) { x.save(); x.translate(d, d ? -2 : 6); FOOD[k](x, 0); x.restore(); } });
  }
  draw(x) {
    const g = TUNE.grill, y = this.mid, k = Math.min(1.25, Math.max(.8, (this.binY - 60) / 125));
    this.slots.forEach((o, i) => {
      const a = this.slotX(i); if (!o) { x.setLineDash([7, 7]); x.strokeStyle = 'rgba(255,240,215,.4)'; x.lineWidth = 2; box(x, a - 52, y - 30, 104, 62, 14); x.stroke(); x.setLineDash([]); return; }
      let d = o.burnt ? 4 : o.side ? Math.min(3.4, .5 + o.t / g.well * 2.5) : 0; d = Math.round(d * 5) / 5;
      const turn = o.turn || 0, s = sprite(`g${o.kind}:${d}`, 126, 100, (x) => FOOD[this.bins[o.kind]](x, d)); x.save(); x.translate(a, y - turn * (1 - turn) * 90); x.scale(1, Math.max(.08, Math.abs(1 - 2 * turn) || .08)); put(x, s, 0, 0, k); x.restore();
      STEAM(x, a, y - 14, this.time + i, 3, o.burnt ? 1.4 : .9);
      const word = ['Raw', 'Rare', 'Medium', 'Well done', 'Burnt'][this.state(o)];
      if (o.burnt) tag(x, 'Burnt. Tap to bin it', a, y + 47 * k, '#8f1d12');
      else if (!o.side) { if (o.t < g.flip) { gauge(x, a, y + 44 * k, 104, o.t / g.char, [[g.flip / g.char, 1, '#eeb33b']]); } else if (o.t % .6 < .42) tag(x, 'Flip!', a, y + 47 * k, '#eeb33b', '#231a12', 18); }
      else { gauge(x, a, y + 38 * k, 116, o.t / g.burnt, [[g.rare / g.burnt, g.medium / g.burnt, '#e06a6a'], [g.medium / g.burnt, g.well / g.burnt, '#b9774a'], [g.well / g.burnt, 1, '#6b4128']]); tag(x, word, a, y - 46 * k); }
    });
  }
}

class Fryer extends Station {
  get used() { return this.load >= 0; }
  reset() { this.load = -1; this.t = 0; this.dip = 0; this.holding = false; }
  get mid() { return (this.binY - 40) / 2 + 2; }
  live() { return this.load >= 0 && (this.holding || this.dip > .01); }
  heat() { return this.holding && this.load >= 0 ? 1 : 0; }
  get d() { const f = TUNE.fryer; return this.t < f.golden ? this.t / f.golden * .8 : this.t < f.crispy ? 1 : this.t < f.burnt ? 2 : 3; }
  ready() { const d = this.d; return this.load < 0 || this.holding || d < 1 || d > 2 ? null : dish(1, this.load, d - 1); }
  bad() { return this.load >= 0 && this.d === 3 ? 'Burnt' : null; }
  word() { if (this.load < 0) return 'Pick something from the pans'; if (this.d === 3) return 'Burnt. Bin it'; return this.holding ? 'Let go when it’s right' : this.d < 1 ? 'Hold the basket down in the oil' : 'Put it on the counter, or fry it longer'; }
  update(dt) { const to = this.holding ? 1 : 0; this.dip += (to - this.dip) * Math.min(1, dt * 14); if (this.holding && this.load >= 0) { const was = this.d; this.t += dt; if (was < 3 && this.d === 3) { this.k.sound.burn(); this.k.burnt(); } } }
  press(a, b) { const i = this.binAt(a, b); if (i >= 0) { if (this.load >= 0 && this.t) return this.k.say('Empty the basket first'); this.load = i; this.t = 0; this.k.sound.drop(); return; } if (this.load < 0) return this.k.say('The basket is empty. Pick from the pans'); this.holding = true; this.k.sound.sizzle(); }
  let() { this.holding = false; }
  clear() { this.load = -1; this.t = 0; this.holding = false; }
  scene(x, W, H) {
    steel(x, W, H); const w = Math.min(300, W - 40), h = this.binY - 66, y = 12; box(x, W / 2 - w / 2 - 9, y - 6, w + 18, h + 12, 16); x.fillStyle = down(x, 0, h, '#eef2f2', '#6d7577'); x.fill(); box(x, W / 2 - w / 2, y, w, h, 11); x.fillStyle = '#1d1208'; x.fill(); x.save(); x.clip();
    x.fillStyle = radial(x, W / 2, y + h / 2, w * .62, '#eaa62c', '#b36a12', '#4d2606'); x.fillRect(0, 0, W, H); const r = dice(5); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(255,225,140,${r() * .25})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(W / 2 + (r() - .5) * w, y + r() * h, 8 + r() * 24, 3 + r() * 7, 0, r() * 6, r() * 6 + 2); x.stroke(); } x.restore();
    const raw = [(x) => FOOD.fries(x, 0), (x) => FOOD.rings(x, 0), (x) => FOOD.shrimp(x, 0)]; this.paintBins(x, (x, i) => { x.scale(.7, .7); for (const d of [-40, 40, 0]) { x.save(); x.translate(d, 2); x.rotate(d); raw[i](x); x.restore(); } });
  }
  draw(x, W) {
    const y = this.mid, h = Math.min(104, this.binY - 84), p = this.dip, f = TUNE.fryer, k = 1 - p * .07;
    x.save(); x.translate(W / 2, y + 2 - (1 - p) * 4); x.scale(k, k); const bw = 190;
    x.save(); lift(x, 14 * (1 - p) + 2, 14 * (1 - p) + 1, .55); box(x, -bw / 2, -h / 2, bw, h, 12); x.fillStyle = `rgba(70,52,30,${.5 - p * .3})`; x.fill(); x.restore();
    if (this.load >= 0) { const d = Math.round(Math.min(3, this.d + (this.d === 1 ? (this.t - f.golden) / (f.crispy - f.golden) * .5 : 0)) * 6) / 6, name = ['fries', 'rings', 'shrimp'][this.load], s = sprite(`f${name}:${d}`, 130, 110, (x) => FOOD[name](x, d)); for (const [a, t] of [[-46, 0], [46, 2.6], [0, 1.2]]) put(x, s, a, 0, h / 100 * .95, t); }
    if (p > .1) { x.fillStyle = `rgba(190,115,20,${p * .28})`; box(x, -bw / 2, -h / 2, bw, h, 12); x.fill(); }
    x.save(); box(x, -bw / 2, -h / 2, bw, h, 12); x.clip(); x.strokeStyle = 'rgba(225,232,232,.34)'; x.lineWidth = 1.3; x.beginPath(); for (let i = -bw; i < bw; i += 13) { x.moveTo(i, -h / 2); x.lineTo(i + h, h / 2); x.moveTo(i + h, -h / 2); x.lineTo(i, h / 2); } x.stroke(); x.restore();
    x.strokeStyle = '#d9dedf'; x.lineWidth = 5; box(x, -bw / 2, -h / 2, bw, h, 12); x.stroke(); x.strokeStyle = 'rgba(40,50,52,.5)'; x.lineWidth = 1.4; x.stroke();
    x.lineCap = 'round'; line(x, '#c4cacb', 8, bw / 2, 0, bw / 2 + 24, 0); line(x, '#1b1716', 15, bw / 2 + 26, 0, bw / 2 + 74, 0); line(x, 'rgba(255,255,255,.22)', 3, bw / 2 + 26, -4, bw / 2 + 70, -4); x.restore();
    if (this.holding && this.load >= 0) { const r = dice(Math.floor(this.time * 9)); for (let i = 0; i < 34; i++) { const a = W / 2 + (r() - .5) * 206, b = y + (r() - .5) * (h + 14), s = 1.5 + r() * 5; x.strokeStyle = 'rgba(255,240,190,.75)'; x.lineWidth = 1.3; circle(x, a, b, s); x.stroke(); x.fillStyle = 'rgba(255,235,170,.25)'; x.fill(); } STEAM(x, W / 2, y - 20, this.time, 4, 1.3); }
    if (this.load >= 0) { gauge(x, W / 2, this.binY - 62, 190, this.t / f.burnt, [[f.golden / f.burnt, f.crispy / f.burnt, '#f0b73f'], [f.crispy / f.burnt, .97, '#a95f1d']]); const d = this.d; tag(x, d < 1 ? (this.holding ? 'Pale' : 'Hold to fry') : ['', 'Golden', 'Extra crispy', 'Burnt'][d], W / 2, 24, d === 3 ? '#8f1d12' : d ? '#1b1512' : 'rgba(27,21,18,.8)', '#fff6e4', 17); }
  }
}

class Prep extends Station {
  get used() { return this.on >= 0; }
  reset() { this.on = -1; this.c = 0; this.knife = 0; this.cry = 0; }
  get mid() { return (this.binY - 40) / 2 + 2; }
  live() { return this.knife > 0; }
  ready() { const p = TUNE.prep; return this.on < 0 || this.c < p.sliced || this.c >= p.mush || (this.c > p.sliced && this.c < p.diced) ? null : dish(2, this.on, this.c >= p.diced ? 1 : 0); }
  bad() { return this.c >= TUNE.prep.mush ? 'Mush' : null; }
  word() { const p = TUNE.prep; if (this.on < 0) return 'Pick something from the pans'; if (this.c >= p.mush) return 'That’s mush. Bin it'; if (this.c >= p.diced) return 'Diced. Stop chopping!'; return this.c === p.sliced ? 'Put it on the counter, or keep chopping to dice it' : 'Tap the board to chop'; }
  update(dt) { this.knife = Math.max(0, this.knife - dt * 7); }
  press(a, b) {
    const i = this.binAt(a, b), p = TUNE.prep; if (i >= 0) { if (this.on >= 0 && this.c) return this.k.say('Clear the board first'); this.on = i; this.c = 0; this.k.sound.drop(); return; }
    if (this.on < 0) return this.k.say('The board is empty. Pick from the pans'); if (this.c >= p.mush) return;
    this.c++; this.knife = 1; this.k.sound.chop(); if (this.on === 2 && (this.c === 3 || this.c === 8)) this.k.cry(); if (this.c === p.sliced || this.c === p.diced) this.k.sound.ok(); if (this.c === p.mush) { this.k.burnt(); this.k.sound.burn(); }
  }
  clear() { this.on = -1; this.c = 0; }
  scene(x, W, H) {
    steel(x, W, H, '#8fa39c', '#5d706a'); const h = this.binY - 58; x.save(); lift(x, 12, 7, .5); box(x, 16, 9, W - 32, h, 14); x.fillStyle = '#c98b4b'; x.fill(); x.restore(); x.save(); box(x, 16, 9, W - 32, h, 14); x.clip();
    const r = dice(31), n = 6; for (let i = 0; i < n; i++) { const y = 9 + i * h / n; x.fillStyle = ['#d49a5a', '#c48546', '#dba866', '#bd7c3f', '#cf9454', '#c78a4a'][i]; x.fillRect(16, y, W, h / n + 1); for (let j = 0; j < 9; j++) { const b = y + r() * h / n; x.strokeStyle = `rgba(90,45,12,${.08 + r() * .2})`; x.lineWidth = .7 + r() * 1.2; x.beginPath(); x.moveTo(16, b); x.bezierCurveTo(W * .3, b + (r() - .5) * 9, W * .7, b + (r() - .5) * 9, W, b + (r() - .5) * 5); x.stroke(); } line(x, 'rgba(70,32,8,.4)', 1.2, 16, y, W, y); }
    for (let i = 0; i < 26; i++) { const a = 50 + r() * (W - 100), b = 20 + r() * (h - 20); line(x, `rgba(255,232,190,${.1 + r() * .25})`, 1, a, b, a + (r() - .5) * 20, b + 14 + r() * 22); } x.strokeStyle = 'rgba(255,235,200,.45)'; x.lineWidth = 3; box(x, 18, 11, W - 36, h - 4, 12); x.stroke(); x.restore();
    this.paintBins(x, (x, i) => { x.scale(.56, .56); for (const d of this.bins[i] === 'cucumber' ? [-26, 26] : [-62, 62, 0]) { x.save(); x.translate(this.bins[i] === 'cucumber' ? d * .4 : d, this.bins[i] === 'cucumber' ? d * .6 : 4); FOOD[this.bins[i]](x); x.restore(); } });
  }
  draw(x, W) {
    const y = this.mid, k = Math.min(1.35, (this.binY - 66) / 96); if (this.on < 0) return label(x, 'Nothing on the board', W / 2, y, 17, 'rgba(70,32,8,.75)');
    const p = TUNE.prep, c = Math.min(10, this.c), mush = this.c >= p.mush, s = sprite(`v${this.on}:${c}`, 150, 116, (x) => veg(x, this.bins[this.on], c));
    x.save(); x.translate(W / 2 - 8, y + 2); x.scale(k, mush ? k * .55 : k); if (mush) x.filter = 'saturate(.6) brightness(.8)'; put(x, s, 0, 0); x.restore();
    if (c < 10) { const at = c < 5 ? [52 - c * 20 - 10, 0] : [0, -24 + (c - 5) * 12], dy = (1 - Math.abs(this.knife * 2 - 1)) * -20 * (this.knife > 0); x.save(); x.translate(W / 2 - 8 + at[0] * k, y + at[1] * k + dy); if (c >= 5) x.rotate(Math.PI / 2); lift(x, 5, 4, .45); x.beginPath(); x.moveTo(-2, 46); x.lineTo(20, 46); x.quadraticCurveTo(23, -22, -2, -48); x.closePath(); const g = x.createLinearGradient(-2, 0, 21, 0); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#cfd6d8'); g.addColorStop(1, '#8b9496'); x.fillStyle = g; x.fill(); box(x, 4, 46, 15, 44, 6); x.fillStyle = '#231814'; x.fill(); flat(x); x.fillStyle = '#b7bdbf'; for (const q of [56, 68, 80]) { circle(x, 11.5, q, 2); x.fill(); } x.restore(); }
    const word = mush ? 'Mush' : this.c >= p.diced ? 'Diced' : this.c > p.sliced ? 'Half diced' : this.c === p.sliced ? 'Sliced' : this.c ? 'Keep going' : 'Tap to chop'; tag(x, word, W / 2, 26, mush ? '#8f1d12' : '#1b1512', '#fff6e4', 17);
  }
}

class Stove extends Station {
  get bins() { return [...this.info.kinds, 'chili']; }
  get used() { return this.pot >= 0; }
  reset() { this.pot = -1; this.hot = 0; this.turns = 0; this.angle = 0; this.last = null; this.swirl = 0; this.spin = 0; }
  get mid() { return (this.binY - 40) / 2 + 1; }
  get r() { return Math.min(74, (this.binY - 64) / 2); }
  live() { return this.pot >= 0; }
  heat() { return this.pot >= 0 ? .35 : 0; }
  get done() { return this.turns >= TUNE.stove.turns; }
  ready() { return this.pot >= 0 && this.done && this.hot && this.hot <= 3 ? dish(3, this.pot, this.hot - 1) : null; }
  bad() { return this.hot > 3 ? 'Too hot' : null; }
  word() { if (this.pot < 0) return 'Pick what goes in the pot'; if (this.hot > 3) return 'Nobody can eat that. Bin it'; if (!this.hot) return 'Add 1 to 3 chilies: mild, hot or flaming'; return this.done ? 'Done. Put it on the counter' : 'Stir in circles with your finger'; }
  update(dt) { this.spin *= Math.exp(-dt * 2); this.swirl += this.spin * dt; }
  press(a, b) {
    const i = this.binAt(a, b); if (i === 3) { if (this.pot < 0) return this.k.say('Put something in the pot first'); if (this.hot > 3) return; this.hot++; this.k.sound.drop(); if (this.hot > 3) { this.k.burnt(); this.k.sound.burn(); } return; }
    if (i >= 0) { if (this.pot >= 0 && (this.turns > .1 || this.hot)) return this.k.say('Empty the pot first'); this.pot = i; this.turns = 0; this.hot = 0; this.k.sound.splash(); return; }
    if (this.pot < 0) return this.k.say('The pot is empty. Pick from the pans'); this.last = Math.atan2(b - this.mid, a - this.W / 2); this.at = [a, b];
  }
  move(a, b) { if (this.last === null) return; const t = Math.atan2(b - this.mid, a - this.W / 2); let d = t - this.last; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.last = t; this.at = [a, b]; if (Math.hypot(a - this.W / 2, b - this.mid) < 8) return; const was = this.done; this.turns += Math.min(.5, Math.abs(d)) / TAU; this.spin += (d * 6 - this.spin) * .2; this.swirl += d * .5; if (!was && this.done) this.k.sound.ok(); }
  let() { this.last = null; }
  clear() { this.reset(); }
  scene(x, W, H) {
    x.fillStyle = down(x, 0, H, '#30363a', '#16191b'); x.fillRect(0, 0, W, H); const y = this.mid, r = this.r, q = dice(4); for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(255,255,255,${q() * .05})`; x.fillRect(q() * W, q() * H, 1.5, 1.5); }
    for (let i = 0; i < 28; i++) { x.save(); x.translate(W / 2, y); x.rotate(i / 28 * TAU); const g = x.createLinearGradient(r - 2, 0, r + 24, 0); g.addColorStop(0, '#9fe0ff'); g.addColorStop(.4, 'rgba(60,140,255,.85)'); g.addColorStop(1, 'rgba(40,70,220,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(r - 4, -6); x.quadraticCurveTo(r + 14, -4, r + 20 + q() * 7, 0); x.quadraticCurveTo(r + 14, 4, r - 4, 6); x.fill(); x.restore(); }
    for (let i = 0; i < 4; i++) { x.save(); x.translate(W / 2, y); x.rotate(i * TAU / 4 + .785); box(x, r - 10, -6, 44, 12, 4); x.fillStyle = '#0c0d0e'; x.fill(); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(r - 8, -5, 40, 2.5); x.restore(); }
    for (const s of [-1, 1]) { box(x, W / 2 + s * (r + 12) - 15, y - 17, 30, 34, 9); x.fillStyle = '#aeb5b7'; x.fill(); box(x, W / 2 + s * (r + 13) - 7, y - 10, 14, 20, 5); x.fillStyle = '#16191b'; x.fill(); }
    x.save(); lift(x, 12, 6, .6); circle(x, W / 2, y, r + 7); x.fillStyle = radial(x, W / 2, y, r + 8, '#f6f8f8', '#b5bcbe', '#6a7275'); x.fill(); x.restore(); circle(x, W / 2, y, r); x.fillStyle = radial(x, W / 2, y, r, '#4b5255', '#33393c', '#14181a'); x.fill();
    const liquids = [0, 1, 2]; this.paintBins(x, (x, i, w) => { if (i < 3) { x.save(); x.scale(1.25, .75); broth(x, liquids[i], 42); x.restore(); } else for (const [a, b, t] of [[-16, -9, .4], [14, -10, 2], [-4, 2, 1], [18, 8, .2], [-20, 9, 2.8]]) chili(x, a, b, t, 1.15); });
  }
  draw(x, W) {
    if (this.pot < 0) return; const y = this.mid, r = this.r - 3, s = sprite('b' + this.pot, 130, 130, (x) => broth(x, this.pot, 60));
    put(x, s, W / 2, y, r / 60, this.swirl);
    for (let i = 0; i < this.hot; i++) { const t = this.swirl * 1.1 + i * 1.57; chili(x, W / 2 + Math.cos(t) * r * .55, y + Math.sin(t) * r * .55, t + 1, 1.25); }
    const [a, b] = this.last !== null ? this.at : [W / 2 + Math.cos(this.swirl) * r * .6, y + Math.sin(this.swirl) * r * .6], d = Math.hypot(a - W / 2, b - y), m = Math.min(1, r * .78 / (d || 1)), px = W / 2 + (a - W / 2) * m, py = y + (b - y) * m;
    x.save(); lift(x, 5, 5, .4); x.lineCap = 'round'; line(x, '#8a5a2e', 10, px, py, px + 62, py - 52); line(x, '#c08a50', 5, px + 1, py - 3, px + 61, py - 54); x.fillStyle = '#9c6836'; x.beginPath(); x.ellipse(px, py, 14, 11, -.7, 0, TAU); x.fill(); x.restore();
    x.lineCap = 'round'; x.lineWidth = 9; x.strokeStyle = 'rgba(15,12,10,.75)'; circle(x, W / 2, y, r + 8); x.stroke(); x.strokeStyle = this.done ? '#6cc06a' : '#eeb33b'; x.lineWidth = 6; x.beginPath(); x.arc(W / 2, y, r + 8, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.turns / TUNE.stove.turns) * TAU); x.stroke();
    STEAM(x, W / 2, y - 16, this.time, 3, 1.2);
    tag(x, this.hot > 3 ? 'Way too hot' : this.hot ? this.info.ways[this.hot - 1] : 'No chili yet', 62, 22, this.hot > 3 ? '#8f1d12' : '#1b1512', '#fff6e4', 16); tag(x, this.done ? 'Stirred' : 'Stir', W - 44, 22, this.done ? '#2f6e38' : '#1b1512', '#fff6e4', 16);
  }
}

class Oven extends Station {
  get bins() { return TOPS; }
  reset() { this.on = []; this.slots = [null, null]; }
  get mouth() { const h = (this.binY - 44) * .5; return [10, h]; }
  get doughY() { const [t, h] = this.mouth; return t + h + (this.binY - 40 - t - h) / 2 + 1; }
  get doughR() { const [t, h] = this.mouth; return Math.min(50, (this.binY - 42 - t - h) / 2); }
  slotX(i) { return this.W / 2 + (i ? 1 : -1) * Math.min(78, this.W * .2); }
  live() { return this.slots.some(Boolean); }
  heat() { return this.slots.some(Boolean) ? .25 : 0; }
  calls() { return this.slots.some((o) => o && !o.burnt && o.t > TUNE.oven.done); }
  word() { if (this.slots.some((o) => o?.burnt)) return 'Burnt. Tap it to bin it'; if (this.calls()) return 'Tap the pizza to take it out'; return this.on.length < 2 ? 'Pick two toppings' : 'Tap the pizza to bake it'; }
  update(dt) { const v = TUNE.oven; for (const o of this.slots) if (o) { const was = o.t; o.t += dt; if (was < v.done && o.t >= v.done) this.k.sound.ding(); if (!o.burnt && o.t > v.burnt) { o.burnt = true; this.k.burnt(); this.k.sound.burn(); } } }
  press(a, b) {
    const i = this.binAt(a, b), [top, h] = this.mouth;
    if (i >= 0) { const at = this.on.indexOf(i); if (at >= 0) this.on.splice(at, 1); else if (this.on.length > 1) return this.k.say('Two toppings is the limit. Tap one again to take it off'); else this.on.push(i); this.k.sound.drop(); return; }
    if (b > top + h) { if (this.on.length < 2) return this.k.say('It needs two toppings'); const s = this.slots.indexOf(null); if (s < 0) return this.k.say('The oven is full'); this.slots[s] = { tops: [...this.on].sort(), t: 0 }; this.on = []; this.k.sound.slide(); return; }
    const s = a < this.W / 2 ? 0 : 1, o = this.slots[s]; if (!o) return; if (o.burnt) { this.slots[s] = null; this.k.sound.bin(); return; } if (o.t < TUNE.oven.done) return this.k.say('Not done yet');
    if (this.k.out(dish(4, PAIRS.findIndex((p) => p[0] === o.tops[0] && p[1] === o.tops[1]), 0))) this.slots[s] = null;
  }
  scene(x, W, H) {
    const [t, h] = this.mouth, r = dice(21); x.fillStyle = '#6d4636'; x.fillRect(0, 0, W, t + h + 8);
    for (let j = 0, y = -4; y < t + h + 8; y += 15, j++) for (let a = j % 2 ? -18 : 0; a < W; a += 36) { const c = r(); x.fillStyle = c > .66 ? '#a65a40' : c > .33 ? '#93492f' : '#b46a4c'; box(x, a + 1, y + 1, 34, 13, 2); x.fill(); x.fillStyle = 'rgba(255,220,190,.13)'; x.fillRect(a + 2, y + 2, 32, 2); }
    const w = Math.min(330, W - 26); const arch = (d) => { x.beginPath(); x.moveTo(W / 2 - w / 2 - d, t + h + d * .2); x.lineTo(W / 2 - w / 2 - d, t + h * .5); x.quadraticCurveTo(W / 2 - w / 2 - d, t - d, W / 2 - w / 2 + 44, t - d); x.lineTo(W / 2 + w / 2 - 44, t - d); x.quadraticCurveTo(W / 2 + w / 2 + d, t - d, W / 2 + w / 2 + d, t + h * .5); x.lineTo(W / 2 + w / 2 + d, t + h + d * .2); x.closePath(); };
    arch(7); x.fillStyle = '#4a2c20'; x.fill(); arch(0); x.fillStyle = '#170a05'; x.fill(); x.save(); x.clip(); const g = x.createRadialGradient(W / 2, t + 4, 6, W / 2, t + 10, w * .56); g.addColorStop(0, '#ffc04a'); g.addColorStop(.35, '#dd5a14'); g.addColorStop(1, 'rgba(60,16,4,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) { const a = W / 2 + (r() - .5) * w * .9, f = 12 + r() * 18; x.fillStyle = ['rgba(255,170,40,.55)', 'rgba(255,225,120,.5)', 'rgba(240,90,20,.5)'][i % 3]; x.beginPath(); x.moveTo(a - 7, t + 24); x.quadraticCurveTo(a - 5, t + 12, a, t + 24 - f); x.quadraticCurveTo(a + 7, t + 12, a + 7, t + 24); x.fill(); } x.fillStyle = down(x, t + h * .6, t + h, 'rgba(120,60,30,0)', 'rgba(150,90,55,.8)'); x.fillRect(0, t, W, h); x.restore();
    x.save(); x.beginPath(); x.rect(0, t + h + 6, W, H); x.clip(); x.fillStyle = down(x, t + h, H, '#e9e5de', '#b9b2a8'); x.fillRect(0, t + h + 6, W, H); for (let i = 0; i < 9; i++) { x.strokeStyle = `rgba(90,85,90,${.08 + r() * .16})`; x.lineWidth = .8 + r() * 2; x.beginPath(); let a = r() * W, b = t + h; x.moveTo(a, b); for (let j = 0; j < 5; j++) x.lineTo(a += (r() - .3) * 50, b += 24); x.stroke(); } x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, t + h + 6, W, 4); x.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 90; i++) { circle(x, W / 2 + (r() - .5) * 210, this.doughY + (r() - .5) * 74, r() * 1.8); x.fill(); } x.restore();
    this.paintBins(x, (x, i) => { const q = dice(i + 50); x.scale(1.45, 1.45); for (let j = 0; j < 13; j++) { x.save(); x.translate((q() - .5) * 56, (q() - .5) * 28); x.rotate(q() * 5); lift(x, 1.5, 1, .4); TOP_ART[i](x); x.restore(); } });
  }
  draw(x, W) {
    const v = TUNE.oven, [t, h] = this.mouth, d = [...this.on].sort(), R = this.doughR;
    put(x, sprite('p' + d + ':0', 128, 128, (x) => pizza(x, d, 0, 54)), W / 2, this.doughY, R / 54);
    this.on.forEach(() => 0); for (const i of this.on) { const [a, w] = this.binX(i), y = this.binY; x.strokeStyle = '#eeb33b'; x.lineWidth = 4; box(x, a - w / 2, y - 36, w, 74, 9); x.stroke(); }
    if (this.on.length === 2) tag(x, 'Tap to bake', W / 2 + R + 54, this.doughY, '#eeb33b', '#231a12', 16); else label(x, this.on.length ? 'One more' : 'Two toppings', W / 2 + R + 50, this.doughY, 15, '#3a2c24');
    this.slots.forEach((o, i) => {
      const a = this.slotX(i), y = t + h * .6; if (!o) return; const b = o.burnt ? 2 : Math.round(Math.min(1.5, o.t < v.done ? o.t / v.done : 1 + Math.max(0, o.t - v.done - 1.5) / (v.burnt - v.done) * .5) * 8) / 8;
      x.save(); x.translate(a, y); x.scale(1, .72); put(x, sprite(`p${o.tops}:${b}`, 128, 128, (x) => pizza(x, o.tops, b, 54)), 0, 0, h / 88); x.restore(); STEAM(x, a, y - 6, this.time + i, 2, .8);
      if (o.burnt) tag(x, 'Burnt', a, t + h - 6, '#8f1d12'); else if (o.t < v.done) gauge(x, a, t + h - 12, 84, o.t / v.done, [[0, Math.min(1, o.t / v.done), '#eeb33b']]); else if (this.time % .7 < .5 || o.t < v.done + 2) tag(x, 'Take it out!', a, t + h - 6, '#2f6e38');
    });
  }
}

class Bar extends Station {
  get used() { return this.full > 0; }
  reset() { this.kind = -1; this.full = 0; this.pour = -1; this.foam = 0; this.x = null; this.mixed = false; }
  get foot() { return this.H - 16; }
  get tall() { return Math.min(150, this.H - 118); }
  tapX(i) { return this.W / 2 + (i - 1) * Math.min(118, this.W * .31); }
  live() { return this.pour >= 0 || this.foam > .02 || (this.x !== null && Math.abs(this.x - this.tapX(Math.max(0, this.kind))) > .5); }
  get over() { return this.full > 1; }
  ready() { const b = TUNE.bar, f = this.full; if (this.kind < 0 || this.pour >= 0 || this.mixed || this.over) return null; return f >= b.small[0] && f <= b.small[1] ? dish(5, this.kind, 0) : f >= b.large[0] ? dish(5, this.kind, 1) : null; }
  bad() { return this.mixed ? 'Mixed up' : this.over ? 'Spilled' : null; }
  word() { const b = TUNE.bar, f = this.full; if (this.mixed) return 'Two drinks in one glass. Bin it'; if (this.over) return 'Spilled. Bin it'; if (!f) return 'Hold a tap to pour'; if (this.pour >= 0) return 'Let go at the line'; if (this.ready() !== null) return 'Right on the line'; return f > b.small[1] ? 'Too much for a small. Fill it to the top line' : 'Pour a little more'; }
  update(dt) {
    const to = this.tapX(Math.max(0, this.kind)); this.x = this.x === null ? to : this.x + (to - this.x) * Math.min(1, dt * 16);
    if (this.pour >= 0 && !this.over) { this.full += TUNE.bar.rate * dt; this.foam = Math.min(1, this.foam + dt * 2); if (this.over) { this.full = 1.02; this.pour = -1; this.k.burnt(); this.k.sound.splash(); this.k.sound.burn(); } } else this.foam = Math.max(0, this.foam - dt * 1.4);
  }
  press(a) { let i = 0; for (const j of [1, 2]) if (Math.abs(a - this.tapX(j)) < Math.abs(a - this.tapX(i))) i = j; if (this.over || this.mixed) return; if (this.full && this.kind !== i) { this.mixed = true; this.k.burnt(); this.k.sound.burn(); return; } this.kind = i; this.pour = i; this.k.sound.pour(true); }
  let() { if (this.pour >= 0) this.k.sound.pour(false); this.pour = -1; }
  clear() { const was = this.kind; this.reset(); if (was >= 0) this.x = this.tapX(0); }
  scene(x, W, H) {
    x.fillStyle = down(x, 0, H, '#3b2419', '#5a3825'); x.fillRect(0, 0, W, H); const r = dice(61); for (let i = 0; i < W; i += 30) { x.fillStyle = `rgba(0,0,0,${.05 + r() * .16})`; x.fillRect(i, 0, 29, H); for (let j = 0; j < 5; j++) { const a = i + r() * 28; line(x, 'rgba(20,8,2,.22)', .8, a, 0, a + (r() - .5) * 5, H); } }
    const y = this.foot; x.fillStyle = down(x, y - 6, H, '#9ca4a6', '#4b5355'); x.fillRect(0, y - 6, W, H); for (let a = 6; a < W; a += 11) { x.fillStyle = 'rgba(10,14,16,.55)'; box(x, a, y, 6, 9, 2); x.fill(); } x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(0, y - 6, W, 2);
    box(x, 8, 46, W - 16, 24, 12); x.save(); lift(x, 7, 5, .5); x.fillStyle = down(x, 46, 70, '#f4f7f7', '#a5adaf', '#596163'); x.fill(); x.restore();
    for (let i = 0; i < 3; i++) { const a = this.tapX(i); box(x, a - 6, 66, 12, 24, 3); x.fillStyle = '#b9c0c2'; x.fill(); box(x, a - 8.500, 86, 17, 7, 3); x.fillStyle = '#7d8688'; x.fill(); box(x, a - 44, 8, 88, 36, 9); x.save(); lift(x, 5, 3, .5); x.fillStyle = [down(x, 8, 44, '#7a3d1e', '#35150a'), down(x, 8, 44, '#ffe26b', '#dca21c'), down(x, 8, 44, '#ea5589', '#971d55')][i]; x.fill(); x.restore(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.6; box(x, a - 42, 10, 84, 32, 7); x.stroke(); label(x, ['Cola', 'Lemonade', 'Berry soda'][i], a, 26.500, 16, i === 1 ? '#3a2606' : '#fff8ea'); }
  }
  draw(x, W) {
    const h = this.tall, y = this.foot - 2, a = this.x ?? this.tapX(0), b = TUNE.bar, k = h / 112;
    if (this.pour >= 0) { const [c] = DRINK[this.pour]; x.fillStyle = c; x.globalAlpha = .9; x.fillRect(this.tapX(this.pour) - 3.5 + Math.sin(this.time * 40), 92, 7, y - 92 - this.full * h); x.globalAlpha = 1; }
    x.save(); x.translate(a, y); x.scale(k, k); glass(x, this.mixed ? 0 : Math.max(0, this.kind), Math.min(1, this.full), this.foam); x.restore();
    const right = a < W * .6 ? 1 : -1; for (const [n, [lo, hi]] of [['Small', b.small], ['Large', b.large]]) { const s = a + right * 36 * k, top = y - hi * h, low = y - lo * h; x.fillStyle = 'rgba(108,192,106,.4)'; x.fillRect(a - 30 * k, top, 60 * k, low - top); x.fillStyle = '#a5e39f'; x.fillRect(Math.min(s, s + right * 14), top, 14, low - top); label(x, n, s + right * 20, (top + low) / 2, 16, '#fff6e4', right > 0 ? 'left' : 'right'); }
    if (this.bad()) tag(x, this.bad(), a, y - h * .5, '#8f1d12', '#fff6e4', 17);
  }
}
const MAKERS = [Grill, Fryer, Prep, Stove, Oven, Bar];
