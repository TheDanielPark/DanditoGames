/* ---------- the rules: every number worth tuning is here ---------- */
/* len: how far it slides out. safe: the fastest it can move unnoticed (both in scene units, a person's head is 124 wide) */
const ITEMS = {
  purse:  { name: 'Coin purse',   value: 25,  len: 110, safe: 105 },
  wallet: { name: 'Wallet',       value: 60,  len: 130, safe: 90 },
  phone:  { name: 'Phone',        value: 110, len: 150, safe: 74 },
  watch:  { name: 'Pocket watch', value: 300, len: 190, safe: 48 },
  pearls: { name: 'Pearls',       value: 450, len: 230, safe: 44 },
  gem:    { name: 'Diamond',      value: 900, len: 160, safe: 25 },
};
const PEOPLE = {
  sleepy:  { name: 'Sleepy commuter',  calm: 1.35, tell: 1.25, feel: 1.2 },
  plain:   { name: 'Commuter',         calm: 1,    tell: 1,    feel: 1 },
  loud:    { name: 'Music fan',        calm: 1.05, tell: 1,    feel: 1.5 },
  nervous: { name: 'Nervous tourist',  calm: 0.62, tell: 0.9,  feel: 0.9 },
};
const TUNE = { hardAt: 18, lateAt: 24, late: 0.32, tell: [0.8, 0.38], calmMin: [2, 0.8], calmMax: [4.4, 2.5], paperFrom: 5, rivalFrom: 4, copFrom: 8, fakeFrom: 6, trainBoost: 2.2, cut: 0.2, goodEye: 50 };
const mix = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0];
const hard = (n) => Math.min(1, n / TUNE.hardAt);
const warning = (n) => mix(...TUNE.tell, hard(n)) * (1 - TUNE.late * clamp((n - TUNE.hardAt) / TUNE.lateAt, 0, 1)); // seconds between the ? and the !
const LOOKS = { coat: ['#b5432f', '#2d4f8f', '#d19a2a', '#5b3f78', '#3e6b4a', '#8a5a3a', '#c25d7c', '#39424f'], hair: ['#2a1c18', '#5a3420', '#b8742c', '#d9d2c6', '#17151c', '#8c3b1e'], skin: ['#f2c6a0', '#d99e72', '#a86d45', '#6f4429', '#f6d5bb'], hat: ['none', 'none', 'cap', 'beanie', 'bowler', 'bun'] };

function makeMark(n) {
  const h = hard(n), r = Math.random();
  const kind = n < 2 ? 'sleepy' : r < 0.18 ? 'sleepy' : r < 0.36 ? 'loud' : r < 0.42 + 0.33 * h ? 'nervous' : 'plain';
  const bag = n === 0 ? ['wallet'] : n < 3 ? ['purse', 'wallet', 'phone'] : n < 7 ? ['wallet', 'phone', 'phone', 'watch'] : n < 14 ? ['wallet', 'phone', 'watch', 'watch', 'pearls'] : ['phone', 'watch', 'watch', 'pearls', 'pearls', 'gem'];
  const cop = n >= TUNE.copFrom && Math.random() < 0.17, item = cop ? pick(['watch', 'pearls', 'gem']) : pick(bag), I = ITEMS[item];
  return { n, kind, cop, clue: n > 16 ? pick(['ear', 'cuffs']) : 'both', item, // later on, a cop shows only one of the two
    out: 0, feel: 0, v: 0, turn: 0, state: 'calm', left: n === 0 ? 4 : nextCalm(n, kind), stay: 0, max: 17 + (I.len / I.safe) * 2.2, x: 1, act: 'enter', bob: rnd(0, 6),
    coat: cop ? '#4a4e58' : pick(LOOKS.coat), hair: cop ? '#2a1c18' : pick(LOOKS.hair), skin: pick(LOOKS.skin), hat: cop ? 'none' : kind === 'loud' ? 'none' : kind === 'nervous' ? 'sun' : pick(LOOKS.hat) };
}
const nextCalm = (n, kind) => rnd(mix(...TUNE.calmMin, hard(n)), mix(...TUNE.calmMax, hard(n))) * PEOPLE[kind].calm;

/* ---------- state ---------- */
const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-light-fingers-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dandito-light-fingers-' + k, JSON.stringify(v)); } catch {} } };
const calmMotion = matchMedia('(prefers-reduced-motion:reduce)').matches, money = (n) => '$' + Math.round(n).toLocaleString('en-US');
/* mode: home, play, caught, over */
const S = { mode: 'home', paused: false, t: 0, n: 0, cash: 0, streak: 0, got: 0, top: null, mark: null, paper: null, rival: null, train: null, nextTrain: 9, hold: null, fly: [], why: '', shake: 0, shown: 0 };
let best = store.get('best', 0), muted = store.get('mute', false);

/* ---------- sound, made here with no files ---------- */
let ac = null, hum = null, noise = null;
const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running' && !document.hidden) ac.resume(); } catch {} };
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, wake, true);
const quiet = () => muted || !ac || document.hidden;
const hiss = () => { if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
const tone = (type, f0, f1, vol, dur, when = 0) => { if (quiet()) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05); };
const burst = (type, f0, f1, vol, dur, when = 0) => { if (quiet()) return; const t = ac.currentTime + when, s = hiss(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(ac.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
const rumble = (v) => { if (!ac) return; if (!hum) { if (!v) return; const s = hiss(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'lowpass'; b.frequency.value = 170; g.gain.value = 0; s.connect(b).connect(g).connect(ac.destination); s.start(); hum = g; } hum.gain.setTargetAtTime(quiet() ? 0 : v, ac.currentTime, 0.15); };
const sfx = {
  tap() { tone('triangle', 620, 680, 0.12, 0.06); }, tell() { tone('triangle', 300, 470, 0.2, 0.16); }, paper() { burst('highpass', 2400, 4200, 0.16, 0.22); burst('highpass', 2800, 3600, 0.12, 0.12, 0.16); },
  got(k) { [0, 4, 7, 12, 16].slice(0, 3 + (k > 200) + (k > 500)).forEach((n, i) => tone('triangle', 520 * 2 ** (n / 12), 520 * 2 ** (n / 12), 0.2, 0.22, i * 0.06)); burst('highpass', 5000, 7000, 0.08, 0.1); },
  slap() { burst('bandpass', 1500, 500, 0.7, 0.09); tone('square', 420, 190, 0.08, 0.16, 0.05); }, lost() { tone('sawtooth', 300, 130, 0.12, 0.35); },
  caught() { for (let i = 0; i < 7; i++) tone('square', i % 2 ? 2300 : 2050, i % 2 ? 2250 : 2100, 0.07, 0.08, i * 0.07); burst('lowpass', 500, 80, 0.6, 0.3); }, horn() { tone('sawtooth', 311, 308, 0.07, 0.7); tone('sawtooth', 370, 367, 0.07, 0.7); },
};

/* ---------- a run ---------- */
const setMode = (m) => { S.mode = m; document.body.classList.toggle('home', m === 'home'); document.body.classList.toggle('run', m === 'play' || m === 'caught'); };
function home() { shut(); S.paused = false; Object.assign(S, { n: 0, cash: 0, streak: 0, rival: null, paper: null, train: null, hold: null, fly: [] }); setMode('home'); S.mark = makeMark(1); S.mark.x = 0; S.mark.act = 'stand'; station(0); $('record').textContent = best ? `Your best haul: ${money(best)}` : 'Hold, slide it out slowly, and let go before they turn around.'; }
function start() { shut(); S.paused = false; Object.assign(S, { n: 0, cash: 0, streak: 0, got: 0, top: null, rival: null, paper: null, train: null, nextTrain: 11, hold: null, fly: [], shake: 0, shown: 0 }); setMode('play'); station(0); nextMark(); }
function nextMark() {
  const n = S.n++; if (n && n % 6 === 0) { station(n / 6); pop(STATIONS[(n / 6) % 4].name, '#fff'); }
  const m = S.mark = makeMark(n), h = hard(n), I = ITEMS[m.item];
  S.paper = n >= TUNE.paperFrom && Math.random() < 0.42 + 0.3 * h ? { state: 'hide', left: rnd(2.5, 5), up: 0 } : null;
  S.rival = n >= TUNE.rivalFrom && Math.random() < 0.34 + 0.2 * h ? { wait: rnd(2, 5), k: 0, time: mix(3, 1.9, h), hit: 0 } : null;
  $('what').innerHTML = `${PEOPLE[m.kind].name}. ${I.name} <b>${money(I.value)}</b>`; hud();
  if (n === 0) tip('Hold anywhere and slide up slowly to pull the wallet out.', 6000);
  if (n === 1) tip('Let go as soon as the head starts to turn.', 5000);
  if (n === TUNE.copFrom) tip('Some of them are cops. Look for the earpiece and handcuffs, and let them pass.', 6000);
  if (S.paper && !S.sawPaper) { S.sawPaper = true; tip('That newspaper has eyes. Let go when it drops.', 5500); }
}
function leave(m) { m.act = 'leave'; S.rival = S.rival?.k > 0 ? S.rival : null; }
function hud() { $('cash').textContent = money(S.cash); $('streak').textContent = S.streak > 0 ? `Streak ${S.streak}, pays ×${(1 + Math.min(10, S.streak) / 10).toFixed(1)}` : ''; }
function take(m) {
  const pay = Math.round(ITEMS[m.item].value * (1 + Math.min(10, S.streak) / 10)); S.cash += pay; S.streak++; S.got++; if (!S.top || ITEMS[m.item].value > ITEMS[S.top].value) S.top = m.item;
  S.fly.push({ item: m.item, k: 0, y: POCKET.y - m.out }); m.taken = true; S.hold = null; pop('+' + money(pay), '#ffd45c'); sfx.got(pay); hud(); leave(m);
}
function pass() {
  const m = S.mark; if (S.mode !== 'play' || S.paused || m.act !== 'stand') return; S.hold = null;
  if (m.cop) { S.cash += TUNE.goodEye; pop('Good eye! +' + money(TUNE.goodEye), '#8ef0b0'); sfx.got(0); } else { S.streak = 0; sfx.tap(); } hud(); leave(m);
}
function caught(why) { if (S.mode !== 'play') return; S.why = why; S.hold = null; S.shake = 1; setMode('caught'); pop('Caught!', '#ff8a7a'); tip(''); sfx.caught(); try { navigator.vibrate?.([60, 40, 120]); } catch {} S.end = 1.5; }
function slap() { const r = S.rival; if (!r || r.wait > 0 || r.hit) return false; r.hit = 0.001; sfx.slap(); pop('Hands off!', '#fff'); return true; }

/* ---------- one step of time ---------- */
let drag = 0; const keys = {}; let keyFor = 0;
function tick(dt) {
  S.t += dt; S.shake = Math.max(0, S.shake - dt * 2); const m = S.mark; m.bob += dt;
  for (const f of S.fly) f.k += dt * 1.7; S.fly = S.fly.filter((f) => f.k < 1);
  if (S.train) { S.train.k += dt / 5; if (S.train.k >= 1) S.train = null; }
  rumble(S.train && S.mode !== 'over' ? 0.5 * Math.sin(Math.PI * S.train.k) : S.mode === 'play' ? 0.035 : 0);
  if (S.mode === 'home') { m.turn = clamp(Math.sin(S.t * 0.7) * 2 - 1, 0, 1); return; }
  if (S.mode === 'caught') { m.turn = Math.min(1, m.turn + dt * 7); if (S.paper) S.paper.up = Math.min(1, S.paper.up + dt * 6); if ((S.end -= dt) <= 0) over(); return; }
  if (S.mode !== 'play') return;
  const h = hard(m.n), P = PEOPLE[m.kind], I = ITEMS[m.item];
  if ((S.nextTrain -= dt) <= 0) { S.train = { k: 0 }; S.nextTrain = rnd(17, 28); sfx.horn(); if (!S.sawTrain) { S.sawTrain = true; tip('Train! The noise lets you pull faster.', 3500); } }

  if (m.act === 'enter') { m.x -= dt / 0.65; if (m.x <= 0) { m.x = 0; m.act = 'stand'; } }
  if (m.act === 'leave') { m.x -= dt / 0.6; m.turn = Math.max(0, m.turn - dt * 6); if (m.x <= -1) { drag = 0; nextMark(); return; } }
  const live = m.act === 'stand';

  // the pull: the item follows your finger, but never faster than a snatch
  const loud = S.train && S.train.k > 0.1 && S.train.k < 0.9 ? TUNE.trainBoost : 1, safe = I.safe * P.feel * loud;
  if (keys.pull) { keyFor += dt; drag += safe * mix(0.55, 1.6, Math.min(1, keyFor / 2.6)) * dt; } else keyFor = 0;
  let move = 0;
  if (S.hold !== null && live) { move = m.felt ? 0 : clamp(drag, -safe * 3 * dt, safe * 1.7 * dt); // once they feel it, it's stuck: a quick snatch never works
    const speed = Math.max(0, drag) / dt; m.v += (speed - m.v) * Math.min(1, dt * 11); m.out = clamp(m.out + move, 0, I.len); }
  else { m.v = 0; if (live) m.out = Math.max(0, m.out - 9 * dt); }
  drag = 0; const over_ = m.v / safe - 1; m.feel = clamp(m.feel + (over_ > 0 ? Math.min(over_, 4) * 1.7 : -0.55) * dt, 0, 1);
  S.safe = safe;
  if (live && m.cop && m.out > 7 && !m.radio) { m.radio = true; burst('bandpass', 1700, 2300, 0.3, 0.12); burst('bandpass', 2100, 1500, 0.25, 0.16, 0.16); pop('Kssht!', '#fff'); } // the radio gives one last warning
  if (live && m.cop && m.out > 42) { m.badge = true; return caught('That one was an undercover cop. An earpiece or handcuffs give them away.'); }
  if (live && m.out >= I.len) return take(m);

  // the person: calm, then a warning, then a look over the shoulder
  if (live) {
    if (m.feel >= 1 && (m.state === 'calm' || m.state === 'fake')) { m.state = 'tell'; m.left = m.tell = Math.max(0.32, warning(m.n) * 0.75); m.feel = 0.6; m.felt = true; sfx.tell(); }
    m.left -= dt;
    if (m.state === 'calm') { m.turn = Math.max(0, m.turn - dt * 5); if (m.left <= 0) { const fake = m.n >= TUNE.fakeFrom && Math.random() < 0.1 + 0.2 * h; m.state = fake ? 'fake' : 'tell'; m.left = m.tell = fake ? 0.42 : warning(m.n) * P.tell; m.felt = false; sfx.tell(); } }
    else if (m.state === 'fake') { m.turn = 0.4 * Math.sin(Math.PI * clamp(m.left / m.tell, 0, 1)); if (m.left <= 0) { m.state = 'calm'; m.left = nextCalm(m.n, m.kind); } }
    else if (m.state === 'tell') { m.turn += (0.52 - m.turn) * Math.min(1, dt * 12); if (m.left <= 0) { m.state = 'look'; m.left = rnd(0.8, 1.5); m.seen = 0; } }
    else if (m.state === 'look') { m.turn = Math.min(1, m.turn + dt * 7); m.seen += dt; if (m.seen > 0.09 && S.hold !== null) return caught(m.felt ? 'You pulled too fast, and they felt it.' : 'They turned around with your hand in their pocket.'); if (m.left <= 0) { if (m.felt) m.out *= 0.6; m.felt = false; m.feel = 0; m.state = 'calm'; m.left = nextCalm(m.n, m.kind); } }
    m.stay += dt; if (m.stay > m.max && m.state === 'calm') { S.hold = null; S.streak = 0; pop('They left', '#fff'); hud(); leave(m); }
    $('time').firstChild.style.transform = `scaleX(${clamp(1 - m.stay / m.max, 0, 1).toFixed(3)})`;
  }
  // the newspaper
  const p = S.paper; if (p && live) {
    p.left -= dt;
    if (p.state === 'hide') { p.up = Math.max(0, p.up - dt * 6); if (p.left <= 0) { p.state = 'shake'; p.left = mix(0.85, 0.5, h); sfx.paper(); } }
    else if (p.state === 'shake') { if (p.left <= 0) { p.state = 'look'; p.left = rnd(0.9, 1.6); p.seen = 0; } }
    else { p.up = Math.min(1, p.up + dt * 8); p.seen += dt; if (p.seen > 0.12 && S.hold !== null) return caught('The cop behind the newspaper was watching.'); if (p.left <= 0) { p.state = 'hide'; p.left = rnd(mix(4, 2.6, h), mix(7, 5, h)); } }
  }
  // the rival thief goes for your bag
  const r = S.rival; if (r) {
    if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) { sfx.lost(); if (!S.sawRival) { S.sawRival = true; tip('Another thief is after your bag. Tap the hand!', 3500); } } }
    else if (r.hit) { r.hit += dt; r.k = Math.max(0, r.k - dt * 4); if (r.k <= 0) S.rival = null; }
    else if ((r.k += dt / r.time) >= 1) { const lost = Math.min(S.cash, Math.max(10, Math.round(S.cash * TUNE.cut))); S.cash -= lost; pop('−' + money(lost), '#ff8a7a'); sfx.lost(); hud(); r.hit = 0.001; }
  }
}

/* ---------- the picture ---------- */
const bg = $('back').getContext('2d'), c = $('view').getContext('2d'), POCKET = { x: 62, y: 545 };
let sharp = 1, slow = 16; // a device that can't keep up gets a slightly softer picture instead of a jerky one
let W = 1, H = 1, D = 1, s = 1, top_ = 0, stop = 0;
const STATIONS = [
  { name: 'Mill Street', crowd: ['#39505c', '#47616b'], wall: '#e9dfc3', tile: '#d6c9a6', band: '#1f6b6e', dark: '#123b40', floor: '#8d8794' },
  { name: 'Old Harbour', crowd: ['#4d4454', '#5d5363'], wall: '#b9d3cf', tile: '#9dbdb9', band: '#a5372c', dark: '#3b1d22', floor: '#7f8790' },
  { name: 'Museum', crowd: ['#4a4672', '#595584'], wall: '#efc75e', tile: '#dcb047', band: '#2f3f8c', dark: '#1c2145', floor: '#8a7f86' },
  { name: 'Night Line', crowd: ['#2a2847', '#343158'], wall: '#4b4a78', tile: '#3f3d68', band: '#e2743c', dark: '#17152c', floor: '#55526b' },
];
function resize() {
  if (document.activeElement?.tagName === 'INPUT' && matchMedia('(pointer:coarse)').matches) return;
  W = innerWidth; H = innerHeight; if (!W || !H) return; D = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H))) * sharp);
  for (const el of [$('back'), $('view')]) { el.width = Math.round(W * D); el.height = Math.round(H * D); }
  s = Math.max(Math.min(H / 820, W / 400), 0.62); top_ = H / s >= 820 ? 0 : Math.min(105, 820 - H / s); station(stop); if (S.mark) draw();
}
const shift = () => (S.mode === 'home' && W > H ? W * 0.17 : 0); // the title needs the left side
const frameOf = (g) => g.setTransform(D * s, 0, 0, D * s, (W / 2 + (g === c ? shift() : 0)) * D, -top_ * s * D);
const box = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const blob = (g, x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); };
function station(i) {
  stop = i; const L = STATIONS[i % 4], g = bg, w = W / s / 2 + 4, low = top_ + H / s + 4; frameOf(g);
  g.fillStyle = L.wall; g.fillRect(-w, 0, w * 2, 560); g.fillStyle = L.tile;
  for (let y = 96, r = 0; y < 520; y += 26, r++) { g.fillRect(-w, y, w * 2, 2); for (let x = Math.ceil(-w / 52) * 52 + (r % 2) * 26; x < w; x += 52) g.fillRect(x, y, 2, 26); }
  g.fillStyle = L.dark; g.fillRect(-w, 0, w * 2, 74); g.fillStyle = L.band; g.fillRect(-w, 74, w * 2, 16); g.fillRect(-w, 430, w * 2, 22);
  for (let x = Math.ceil(-w / 340) * 340; x < w; x += 340) { box(g, x - 80, 40, 160, 12, 6, '#fff6d8'); const a = g.createLinearGradient(0, 52, 0, 330); a.addColorStop(0, 'rgba(255,246,210,.34)'); a.addColorStop(1, 'rgba(255,246,210,0)'); g.fillStyle = a; g.beginPath(); g.moveTo(x - 80, 52); g.lineTo(x + 80, 52); g.lineTo(x + 190, 330); g.lineTo(x - 190, 330); g.fill(); }
  // the enamel sign and the posters
  for (const x of w > 500 ? [-400, 400] : [0]) { box(g, x - 150, 116, 300, 62, 8, L.band); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x - 143, 123, 286, 48); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 38px "Passion One",sans-serif'; g.fillText(L.name, x, 160); }
  for (let x = 230, k = 0; x < w; x += 190, k++) for (const d of [-1, 1]) { const X = d * x; box(g, X - 56, 220, 112, 160, 3, '#2a2434'); box(g, X - 50, 226, 100, 148, 1, ['#e8b23a', '#d4553f', '#5a9c8f'][k % 3]); blob(g, X, 285, 30, 30, ['#c2402f', '#f3dfae', '#22354f'][k % 3]); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X - 36, 334, 72, 8); g.fillRect(X - 26, 350, 52, 6); }
  g.fillStyle = L.dark; g.fillRect(-w, 505, w * 2, 100); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(-w, 566, w * 2, 5);
  g.fillStyle = L.floor; g.fillRect(-w, 600, w * 2, low - 600); g.fillStyle = '#ffd23c'; g.fillRect(-w, 612, w * 2, 13); g.fillStyle = 'rgba(0,0,0,.13)'; for (let x = Math.ceil(-w / 120) * 120; x < w; x += 120) { g.beginPath(); g.moveTo(x, 625); g.lineTo(x + 3, 625); g.lineTo(x * 1.5 + 5, low); g.lineTo(x * 1.5, low); g.fill(); }
}
function train(k) {
  const w = W / s / 2, len = 2600, x = mix(w + 60, -w - len - 60, k); box(c, x, 214, len, 356, [60, 12, 6, 6], '#c9ced6'); c.fillStyle = '#b8362c'; c.fillRect(x + 6, 440, len - 12, 42);
  for (let i = 0; i < 13; i++) { const X = x + 50 + i * 196; if (X > w || X < -w - 190) continue; box(c, X, 256, 124, 118, 12, '#fff0b8'); blob(c, X + 40, 340, 15, 18, '#54465c'); blob(c, X + 40, 376, 27, 24, '#54465c'); c.fillStyle = '#9aa1ad'; c.fillRect(X + 150, 236, 5, 320); c.fillStyle = '#c9ced6'; c.fillRect(X, 374, 124, 40); }
  c.fillStyle = '#23212f'; c.fillRect(x + 20, 566, len - 40, 24);
}
function crowd() {
  const w = W / s / 2, sway = calmMotion ? 0 : 1, tint = STATIONS[stop % 4].crowd;
  [-0.95, -0.74, 0.7, 0.93, 0.5, -0.5].forEach((f, i) => { c.fillStyle = tint[i % 2]; const x = f * Math.max(w, 215); if (w < 300 && i > 3) return; if (S.paper && x < -110 && x > -270) return; const y = 318 + (i * 37) % 48, b = Math.sin(S.t * 0.8 + i * 2) * 1.6 * sway; c.beginPath(); c.ellipse(x + b, y, 25, 30, 0, 0, 7); c.roundRect(x - 44, y + 32, 88, 220, 34); c.roundRect(x - 32, y + 200, 27, 180, 6); c.roundRect(x + 5, y + 200, 27, 180, 6); c.fill(); });
}
const PAPER = () => Math.max(-W / s / 2 + 62, -250);
function paper(p) {
  const x = PAPER(), sh = p.state === 'shake' ? Math.sin(S.t * 62) * 4 : 0, drop = p.up * 52; box(c, x - 70, 560, 140, 14, 4, '#6b4326'); box(c, x - 58, 574, 10, 96, 2, '#4d2f1b'); box(c, x + 48, 574, 10, 96, 2, '#4d2f1b');
  blob(c, x, 408, 30, 34, '#d99e72'); box(c, x - 36, 372, 72, 16, 8, '#3d3a46'); box(c, x - 24, 350, 48, 28, 10, '#3d3a46'); // the fedora
  if (p.up > 0.3) { for (const e of [-11, 11]) { blob(c, x + e, 404, 8, 8, '#fff'); blob(c, x + e + 3, 405, 3.6, 3.6, '#1c1a2b'); } c.fillStyle = '#2a1c18'; c.fillRect(x - 20, 392, 15, 4); c.fillRect(x + 5, 392, 15, 4); }
  box(c, x - 40, 450, 80, 116, 20, '#8b7350'); box(c, x - 36, 556, 30, 116, 6, '#39424f'); box(c, x + 6, 556, 30, 116, 6, '#39424f');
  c.save(); c.translate(x + sh, 392 + drop); box(c, -58, 0, 116, 104, 2, '#f4efe2'); c.fillStyle = '#c9c2b0'; c.fillRect(-1, 0, 2, 104); c.fillStyle = '#3a3644'; c.fillRect(-50, 9, 42, 9); c.fillRect(8, 9, 42, 9); c.fillStyle = '#b1aa9a'; for (let i = 0; i < 6; i++) { c.fillRect(-50, 28 + i * 11, 42, 4); c.fillRect(8, 28 + i * 11, 42, 4); } for (const e of [-14, 14]) blob(c, e, 23, 5, 5, '#1c1a2b'); blob(c, -58, 60, 9, 13, '#d99e72'); blob(c, 58, 60, 9, 13, '#d99e72'); c.restore();
  if (p.state !== 'hide') sign(x, 330, p.state === 'look');
}
function sign(x, y, bad) { blob(c, x, y, 23, 23, bad ? '#d8342b' : '#ffd23c'); c.fillStyle = bad ? '#fff' : '#1c1a2b'; c.font = '700 38px "Passion One",sans-serif'; c.textAlign = 'center'; c.fillText(bad ? '!' : '?', x, y + 13); }
/* an item, its top middle at 0,0 */
function thing(name) {
  if (name === 'purse') { box(c, -26, 8, 52, 46, 18, '#b04a76'); box(c, -24, 4, 48, 10, 5, '#e6c04a'); blob(c, -5, 2, 5, 5, '#e6c04a'); blob(c, 5, 2, 5, 5, '#e6c04a'); }
  if (name === 'wallet') { box(c, -28, 0, 56, 74, 6, '#6d3d20'); box(c, -22, -5, 44, 12, 2, '#7fb77a'); box(c, -28, 3, 56, 71, 6, '#7d4826'); c.strokeStyle = '#c08a55'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.strokeRect(-23, 9, 46, 60); c.setLineDash([]); }
  if (name === 'phone') { box(c, -23, 0, 46, 90, 9, '#1b1d2a'); box(c, -19, 5, 38, 80, 5, '#58b4e8'); box(c, -12, 16, 24, 6, 3, '#fff'); box(c, -12, 27, 17, 5, 2, '#d5effc'); }
  if (name === 'watch') { c.strokeStyle = '#d9a52c'; c.lineWidth = 5; c.beginPath(); c.arc(0, 4, 8, 0, 7); c.stroke(); blob(c, 0, 42, 31, 31, '#d9a52c'); blob(c, 0, 42, 25, 25, '#fff8e4'); c.strokeStyle = '#2a2434'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 26); c.lineTo(0, 42); c.lineTo(11, 48); c.stroke(); c.strokeStyle = '#d9a52c'; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(0, 73); c.lineTo(0, 210); c.stroke(); c.setLineDash([]); }
  if (name === 'pearls') for (let i = 0; i < 17; i++) { const x = Math.sin(i * 0.9) * 12, y = 5 + i * 14; blob(c, x, y, 9.5, 9.5, '#d8cbd2'); blob(c, x - 1.5, y - 1.5, 7, 7, '#fff7f4'); }
  if (name === 'gem') { const f = (p, col) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fillStyle = col; c.fill(); }; f([[-20, 0], [20, 0], [34, 18], [0, 62], [-34, 18]], '#7fdcf2'); f([[-20, 0], [20, 0], [12, 18], [-12, 18]], '#e4fbff'); f([[-12, 18], [12, 18], [0, 62]], '#b5eefa'); f([[12, 18], [34, 18], [0, 62]], '#4fb9d8'); }
}
function hand(x, y, a, glove, sleeve) { // reaches up from below; the fingertips meet at 0,0
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.roundRect(-34, 104, 68, 420, 10); c.fillStyle = sleeve[0]; c.fill(); c.fillStyle = sleeve[1]; for (let i = 0; i < 9; i++) c.fillRect(-34, 118 + i * 44, 68, 20);
  box(c, -30, 92, 60, 22, 9, '#17151f'); box(c, -29, 40, 58, 66, 22, glove); c.lineCap = 'round'; c.strokeStyle = glove; c.lineWidth = 19; c.beginPath(); c.moveTo(-18, 62); c.quadraticCurveTo(-30, 22, -5, 4); c.moveTo(18, 60); c.quadraticCurveTo(26, 26, 8, 4); c.stroke(); c.lineWidth = 16; c.beginPath(); c.moveTo(24, 66); c.quadraticCurveTo(44, 44, 34, 26); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 72); c.quadraticCurveTo(0, 80, 14, 72); c.stroke(); c.restore();
}
function person(m) {
  const w = W / s / 2 + 230, walk = m.act !== 'stand', step = walk ? Math.abs(Math.sin(m.x * 14)) * 12 : Math.sin(m.bob * 1.5) * 1.5, up = m.state === 'tell' || m.state === 'fake' ? 5 : 0, dark = 'rgba(16,12,34,.2)'; const R = 62, hx = 0, hy = 196 - step - up * 0.6;
  c.save(); c.translate(m.x * w, 0);
  blob(c, 0, 812, 130, 16, 'rgba(0,0,0,.24)');
  const leg = walk ? Math.sin(m.x * 14) * 16 : 0; box(c, -70 + leg, 590, 62, 226, 10, '#2e2c3d'); box(c, 8 - leg, 590, 62, 226, 10, '#353346');
  c.translate(0, -step);
  // coat, arms, collar
  c.beginPath(); c.moveTo(-52, 262 - up); c.quadraticCurveTo(-112, 272 - up, -116, 330); c.lineTo(-104, 640); c.quadraticCurveTo(0, 662, 106, 640); c.lineTo(116, 330); c.quadraticCurveTo(112, 272 - up, 52, 262 - up); c.closePath(); c.fillStyle = m.coat; c.fill();
  c.strokeStyle = dark; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 300); c.lineTo(0, 646); c.stroke(); box(c, -52, 470, 104, 15, 6, dark);
  for (const d of [-1, 1]) { c.save(); c.translate(d * 106, 318 - up); c.rotate(d * -0.05); box(c, -25, -34, 50, 236, 25, m.coat); c.lineWidth = 4; c.strokeStyle = dark; c.beginPath(); c.moveTo(-d * 24, 6); c.lineTo(-d * 24, 178); c.stroke(); blob(c, 0, 208, 18, 22, m.skin); c.restore(); }
  if (m.kind === 'nervous') { box(c, -66, 306, 100, 118, 24, '#e0a43a'); box(c, -52, 356, 72, 52, 12, '#c4862a'); }
  if (m.cop && m.clue !== 'ear') { c.strokeStyle = '#dfe4ec'; c.lineWidth = 5; for (const x of [-52, -28]) { c.beginPath(); c.arc(x, 636, 13, 0, 7); c.stroke(); } box(c, -96, 608, 190, 13, 4, '#1b1a24'); }
  // head: the face slides round from the far side as the person turns
  box(c, -24, 236, 48, 40, 8, m.skin); const fx = hx + R * (1.95 - 1.5 * m.turn); blob(c, hx - 60 + m.turn * 26, hy + 8, 10, 15, m.skin); if (m.turn < 0.35) blob(c, hx + 60, hy + 8, 10, 15, m.skin);
  c.save(); c.beginPath(); c.ellipse(hx, hy, R, 68, 0, 0, 7); c.fillStyle = m.hair; c.fill(); c.clip(); blob(c, hx, hy + 78, 60, 32, m.skin); blob(c, fx, hy + 12, R * 0.92, 62, m.skin);
  const ang = m.state === 'look' || S.mode === 'caught'; for (const e of [-0.3, 0.3]) { const x = fx + e * R; blob(c, x, hy + 4, 11, ang ? 12 : 9, '#fff'); blob(c, x + 3, hy + 6, 5, 5, '#1c1a2b'); c.strokeStyle = m.hair === '#d9d2c6' ? '#8c857a' : m.hair; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 12, hy - (ang && e < 0 ? 17 : 11) ); c.lineTo(x + 12, hy - (ang && e > 0 ? 17 : 11)); c.stroke(); }
  c.strokeStyle = '#7a2f2a'; c.lineWidth = 4; c.beginPath(); if (S.mode === 'caught') c.ellipse(fx + 4, hy + 42, 11, 9, 0, 0, 7); else { c.moveTo(fx - 10, hy + 42); c.lineTo(fx + 14, hy + 40); } c.stroke(); c.restore();
  if (m.turn > 0.42) { const nx = Math.min(fx + 9, hx + R - 2); blob(c, nx, hy + 22, 10, 8, m.skin); c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.arc(nx, hy + 22, 8, 0.3, 2.4); c.stroke(); }
  if (m.hat === 'cap') { c.beginPath(); c.ellipse(hx, hy - 16, 65, 55, 0, Math.PI, 0); c.fillStyle = '#c23b2e'; c.fill(); box(c, hx + mix(-30, 20, m.turn), hy - 22, 78, 12, 6, '#8f2820'); }
  if (m.hat === 'beanie') { c.beginPath(); c.ellipse(hx, hy - 14, 66, 62, 0, Math.PI, 0); c.fillStyle = '#2f7f79'; c.fill(); box(c, hx - 68, hy - 28, 136, 20, 9, '#215d59'); blob(c, hx, hy - 78, 14, 14, '#f0e3c2'); }
  if (m.hat === 'bowler') { c.beginPath(); c.ellipse(hx, hy - 26, 56, 52, 0, Math.PI, 0); c.fillStyle = '#26222f'; c.fill(); box(c, hx - 84, hy - 34, 168, 14, 7, '#26222f'); box(c, hx - 56, hy - 44, 112, 10, 0, '#8a3b34'); }
  if (m.hat === 'sun') { c.beginPath(); c.ellipse(hx, hy - 28, 54, 44, 0, Math.PI, 0); c.fillStyle = '#ecd59b'; c.fill(); blob(c, hx, hy - 28, 96, 15, '#ecd59b'); box(c, hx - 54, hy - 44, 108, 11, 0, '#c8553d'); }
  if (m.hat === 'bun') blob(c, hx, hy - 70, 25, 23, m.hair);
  if (m.kind === 'loud') { c.strokeStyle = '#f04f8b'; c.lineWidth = 11; c.beginPath(); c.arc(hx, hy - 4, 68, Math.PI, 0); c.stroke(); box(c, hx - 78, hy - 14, 22, 46, 10, '#f04f8b'); box(c, hx + 56, hy - 14, 22, 46, 10, '#f04f8b'); }
  if (m.cop && m.clue !== 'cuffs') { blob(c, hx - 57 + m.turn * 26, hy + 12, 7, 8, '#fff'); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 24; i++) c.lineTo(hx - 56 + m.turn * 22 + i * 0.7 + Math.sin(i * 1.6) * 5, hy + 18 + i * 3); c.stroke(); }
  if (m.kind === 'sleepy' && m.act === 'stand' && m.state === 'calm' && S.mode !== 'home') { c.fillStyle = '#fff'; c.font = '700 30px "Passion One",sans-serif'; const f = (S.t * 0.5) % 1; c.globalAlpha = 1 - f; c.fillText('z', 84 + f * 16, 150 - f * 40); c.globalAlpha = 1; }
  if (m.act === 'stand' && S.mode === 'play' && m.state !== 'calm') sign(hx - 92, hy - 40, m.state === 'look');
  // the pocket, and what sticks out of it
  const px = POCKET.x, py = POCKET.y; box(c, px - 40, py - 4, 80, 12, 5, 'rgba(16,12,34,.55)');
  if (!m.taken) { c.save(); c.beginPath(); c.rect(px - 90, py - 420, 180, 424); c.clip(); c.translate(px, py - 16 - m.out); thing(m.item); c.restore(); }
  c.beginPath(); c.roundRect(px - 42, py + 2, 84, 84, [3, 3, 16, 16]); c.fillStyle = m.coat; c.fill(); c.strokeStyle = 'rgba(16,12,34,.34)'; c.lineWidth = 3.500; c.stroke();
  if (m.badge) { c.save(); c.translate(-70, 330); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 - 1.571, r = i % 2 ? 19 : 42; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffd23c'; c.fill(); c.restore(); }
  c.restore();
}
const BAG = () => ({ x: 52, y: H - 50 }); // in screen pixels
const rivalAt = (r) => { const b = BAG(), k = clamp(r.k, 0, 1); return { x: mix(b.x + Math.min(190, W * 0.34), b.x + 26, k), y: mix(H + 70, b.y - 26, Math.min(1, k * 1.25)) }; };
let reach = 0;
function draw() {
  const m = S.mark; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); frameOf(c); if (S.shake && !calmMotion) c.translate(Math.sin(S.t * 70) * 9 * S.shake, 0); if (S.train && !calmMotion) c.translate(0, Math.sin(S.t * 55) * 0.9);
  if (S.train) train(S.train.k); crowd(); if (S.paper) paper(S.paper); person(m);
  const px = POCKET.x, y = POCKET.y - 16 - m.out;
  if (S.mode === 'home') hand(px + 14, POCKET.y - 20 + Math.sin(S.t * 1.4) * 6, -1, '#33303f', ['#f3ead6', '#2b2838']);
  else if (S.mode === 'play' && m.act === 'stand') {
    hand(px + 16 + (1 - reach) * 230, y + 4 + (1 - reach) * 150, -1, '#33303f', ['#f3ead6', '#2b2838']);
    // the small ring: how fast you pull. In the red, they start to feel it
    const rx = px - 88, ry = y + 6, f = S.hold !== null ? clamp(m.v / S.safe / 2, 0, 1) : 0, A = 2.36, full = 4.71; c.lineCap = 'round'; c.lineWidth = 9; blob(c, rx, ry, 31, 31, 'rgba(20,18,34,.86)');
    c.strokeStyle = '#3ecf7a'; c.beginPath(); c.arc(rx, ry, 23, A, A + full / 2); c.stroke(); c.strokeStyle = '#e5443a'; c.beginPath(); c.arc(rx, ry, 23, A + full / 2 + 0.3, A + full); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(A + full * f) * 19, ry + Math.sin(A + full * f) * 19); c.stroke();
    if (m.feel > 0.02) { c.strokeStyle = '#ffd23c'; c.lineWidth = 5; c.beginPath(); c.arc(rx, ry, 35, -1.571, -1.571 + 6.283 * m.feel); c.stroke(); }
  }
  // your bag, the loot on its way there, and the other thief's hand
  c.setTransform(D, 0, 0, D, 0, 0); if (S.mode === 'home') return; const b = BAG(), fat = Math.min(1.35, 1 + S.cash / 9000);
  c.save(); c.translate(b.x, b.y + 34); c.scale(fat * 0.82, fat * 0.82); c.beginPath(); c.moveTo(-14, -66); c.quadraticCurveTo(-56, -30, -42, 0); c.quadraticCurveTo(0, 14, 42, 0); c.quadraticCurveTo(56, -30, 14, -66); c.closePath(); c.fillStyle = '#a9773f'; c.fill(); c.strokeStyle = '#1c1a2b'; c.lineWidth = 3; c.stroke(); box(c, -19, -73, 38, 10, 5, '#d8342b'); c.fillStyle = '#ffe9b0'; c.font = '700 40px "Passion One",sans-serif'; c.textAlign = 'center'; c.fillText('$', 0, -16); c.restore();
  for (const f of S.fly) { const k = f.k * f.k * (3 - 2 * f.k), x0 = W / 2 + px * s, y0 = (f.y - top_) * s; c.save(); c.translate(mix(x0, b.x, k), mix(y0, b.y - 20, k) - Math.sin(k * Math.PI) * 90); c.rotate(k * -5); const z = s * mix(1, 0.4, k); c.scale(z, z); thing(f.item); c.restore(); }
  const r = S.rival; if (r && r.wait <= 0) { const p = rivalAt(r); c.save(); c.translate(p.x, p.y); c.scale(0.82, 0.82); hand(0, 0, -0.55, r.hit ? '#e5443a' : '#c9973c', ['#5c7d3a', '#435c29']); c.restore(); }
}

/* ---------- time ---------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden || S.paused || S.mode === 'over') { last = now; return; }
  if (S.mode === 'home' && (!$('over').hidden || now - last < 32)) return; // half the frames on the start screen
  const raw = now - last, dt = clamp(raw / 1000, 0.001, 0.05); last = now;
  if (S.mode === 'play' && raw < 200) { slow += (raw - slow) * 0.03; if (slow > 23 && sharp > 0.75 && D > 1) { sharp *= 0.85; slow = 16; resize(); } }
  reach += ((S.hold !== null ? 1 : 0) - reach) * Math.min(1, dt * 18); tick(dt); if (S.mark) draw();
}
const pop = (text, color) => { const el = $('pop'); el.textContent = text; el.style.color = color; el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: calmMotion ? 'none' : 'scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: 1000 }); };
let tipT = 0; const tip = (text, ms) => { clearTimeout(tipT); const el = $('tip'); if (text) el.textContent = text; el.classList.toggle('on', !!text); if (text) tipT = setTimeout(() => el.classList.remove('on'), ms); };

/* ---------- playing ---------- */
let lastY = 0;
$('view').addEventListener('pointerdown', (e) => {
  if (S.mode !== 'play' || S.paused || (e.pointerType === 'mouse' && e.button)) return; const r = S.rival;
  if (r && r.wait <= 0 && !r.hit) { const p = rivalAt(r); if (Math.hypot(e.clientX - p.x, e.clientY - p.y - 30) < 84) { slap(); return; } }
  if (S.hold === null) { S.hold = e.pointerId; lastY = e.clientY; drag = 0; }
});
addEventListener('pointermove', (e) => { if (e.pointerId !== S.hold) return; drag += (lastY - e.clientY) / s; lastY = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === S.hold) { S.hold = null; drag = 0; } });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (e.repeat) return; if (S.paused && $('carry')) resume(); else if (S.mode === 'play') pause(); else if (!$('over').hidden && $('close')) $('close').click(); return; }
  if (!$('over').hidden) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') { if (S.mode === 'home' && e.target.tagName === 'BUTTON') return; e.preventDefault(); if (e.repeat) return; if (S.mode === 'home') start(); else if (S.mode === 'play' && S.hold === null) { S.hold = 'key'; keys.pull = true; } }
  if (e.repeat) return; if (e.code === 'KeyS') slap(); if (e.code === 'KeyN') pass();
});
const letGo = () => { keys.pull = false; if (S.hold === 'key') S.hold = null; };
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') { if (keys.pull) e.preventDefault(); letGo(); } });
addEventListener('blur', () => { letGo(); S.hold = null; });
$('pass').onclick = () => { $('pass').blur(); pass(); }; $('go').onclick = () => { sfx.tap(); $('go').blur(); start(); };

/* ---------- cards ---------- */
const board = scoreBoard('light-fingers'); // shared by all Dandito Games, see board.js
const esc = (t) => String(t).replace(/[&<>"]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]);
const on = (id, fn) => { const b = $(id); if (b) b.onclick = () => { sfx.tap(); fn(); }; };
function open(html) { const o = $('over'); o.innerHTML = `<div class="panel">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus({ preventScroll: true }); }
function shut() { $('over').hidden = true; $('over').innerHTML = ''; }
function freeze() { S.paused = true; letGo(); S.hold = null; rumble(0); }
function pause() { if (S.paused || S.mode !== 'play') return; freeze(); open(`<h2>Paused</h2><p>You have ${money(S.cash)}.</p><div class="row"><button id="carry" class="main">Carry on</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`); on('carry', resume); on('quit', home); }
function resume() { shut(); S.paused = false; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { rumble(0); pause(); } }); $('pause').onclick = pause;
function over() {
  setMode('over'); rumble(0); const better = S.cash > best; if (better) { best = S.cash; store.set('best', best); }
  open(`<h2>${better ? 'Your best haul yet' : 'Caught'}</h2><div class="num">${money(S.cash)}</div><p>${S.why}</p><div class="facts"><span>Pockets picked<b>${S.got}</b></span><span>Best find<b>${S.top ? ITEMS[S.top].name : 'None'}</b></span>${best && !better ? `<span>Your best<b>${money(best)}</b></span>` : ''}</div>
  ${S.cash > 0 ? `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button class="main">Save</button></form><p id="said" class="note">Save this run to the leaderboard.</p>` : ''}<div class="row"><button id="again" class="main">Play again</button><button id="board">Leaderboard</button><button id="quit">Start screen</button>${ALL_GAMES}</div>`);
  on('again', start); on('quit', home); on('board', () => scores(null, over));
  const f = $('save'); if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const name = board.clean($('name').value), said = $('said'), b = f.querySelector('button'), score = S.cash; if (!name) { said.textContent = 'Type a name first.'; said.classList.add('bad'); return; }
    $('name').blur(); b.disabled = true; said.classList.remove('bad'); said.textContent = 'Saving';
    try { await board.post(name, score); if (S.mode === 'over') scores({ name, score }); } catch { b.disabled = false; said.classList.add('bad'); said.textContent = 'It didn’t save. Check your connection and try again.'; }
  };
}
async function scores(mine, back) {
  open(`<h2>Leaderboard</h2><p id="wait" class="note">Loading</p><ol id="rows"></ol><div class="row">${mine ? `<button id="again" class="main">Play again</button><button id="quit">Start screen</button>${ALL_GAMES}` : '<button id="close" class="main">Back</button>'}</div>`);
  on('again', start); on('quit', home); on('close', back || shut);
  try {
    const rows = await board.top(); if (!$('rows')) return; const note = rows.length ? (board.online ? '' : 'Saved in this browser only.') : 'No runs yet. Be the first.'; if (note) $('wait').textContent = note; else $('wait').remove();
    let hit = false; $('rows').innerHTML = rows.map((r, i) => { const me = mine && !hit && r.name === mine.name && r.score === mine.score; if (me) hit = true; return `<li class="${me ? 'me' : ''}"><span>${i + 1}</span><span>${esc(r.name)}</span><span>${money(Number(r.score) || 0)}</span></li>`; }).join('');
  } catch { if ($('wait')) $('wait').textContent = 'The leaderboard didn’t load. Try again in a moment.'; }
}
$('scores').onclick = () => { sfx.tap(); scores(); };
$('help').onclick = () => {
  if (S.paused || S.mode === 'caught' || S.mode === 'over') return; sfx.tap(); const mid = S.mode === 'play'; if (mid) freeze();
  open(`<h2>How to play</h2><div class="how"><p><b>The goal</b>Steal as much as you can. The run ends the first time you’re caught.</p><p><b>Controls</b>Hold your finger or the mouse down anywhere and slide up to pull the item out. You can let go and grab again. On a keyboard, hold Space, press S to slap and N to let someone pass.</p><p><b>Pull slowly</b>Keep the small dial in the green. In the red, the yellow ring fills, and when it’s full they turn around.</p><p><b>Let go in time</b>A yellow ? means the head is turning. Let go before it becomes a red !, or you’re caught.</p><p><b>What it’s worth</b>A watch pays five times a wallet, but it takes much longer. Each steal in a row pays more. The streak ends if you let someone pass or they leave.</p><p><b>Trains</b>While one roars past, you can pull about twice as fast.</p><p><b>Cops</b>Let go when the newspaper drops. If the person in front of you has an earpiece or handcuffs, tap Let them pass for a ${money(TUNE.goodEye)} bonus.</p><p><b>Other thieves</b>Tap the hand that reaches for your bag, or it takes a fifth of your money.</p></div><div class="row"><button id="${mid ? 'carry' : 'close'}" class="main">${mid ? 'Back to the game' : 'Got it'}</button>${ALL_GAMES}</div>`); on('close', shut); on('carry', resume);
};
const showMute = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); }; $('mute').onclick = () => { muted = !muted; store.set('mute', muted); showMute(); }; showMute();

addEventListener('resize', resize); document.addEventListener('focusout', () => setTimeout(resize, 250)); // all.js settles the page after a phone is turned
if (location.hostname === 'localhost') window.LF = { S, station, over, caught, tick, draw, start, slap, pass, ITEMS, TUNE, makeMark, pull: (d) => { drag += d; } };
resize(); home(); document.fonts?.ready.then(() => station(stop)); requestAnimationFrame(frame);
