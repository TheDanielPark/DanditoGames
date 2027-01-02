/* Every sound is made here, no files */
let ac, muted = false, hiss = null, flow = null;
try { muted = localStorage.getItem('party-mute') === '1'; } catch {}
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} };
addEventListener('pointerup', wakeSound); addEventListener('keydown', wakeSound);
const loud = () => !muted && ac && ac.state === 'running';
function tone(f, t = 0, d = .3, v = .12, type = 'sine', to = f) {
  if (!loud()) return;
  const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .008); g.gain.exponentialRampToValueAtTime(.0001, a + d);
  o.connect(g).connect(ac.destination); o.start(a); o.stop(a + d + .02);
}
let grain;
const noise = () => { if (!grain) { grain = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = grain.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() > .985 ? 1 : .35); } const n = ac.createBufferSource(); n.buffer = grain; n.loop = true; return n; };
function rush(f, t, d, v, q = 1, to = f) { // a short breath of noise
  if (!loud()) return; const n = noise(), b = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime + t;
  b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, a); b.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .01); g.gain.exponentialRampToValueAtTime(.0001, a + d); n.connect(b).connect(g).connect(ac.destination); n.start(a, Math.random()); n.stop(a + d + .02);
}
const steady = (f, q) => { const n = noise(), b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; n.connect(b).connect(g).connect(ac.destination); n.start(); return { g, n }; };
const sound = {
  // how loud the kitchen sizzles, 0 to 1. Nothing runs while it's quiet
  heat(v) { if (!loud()) v = 0; if (!ac) return; if (!v) { if (hiss) { const h = hiss; hiss = null; h.g.gain.setTargetAtTime(0, ac.currentTime, .08); h.n.stop(ac.currentTime + .5); } return; } hiss ||= steady(5200, .6); hiss.g.gain.setTargetAtTime(.05 * v, ac.currentTime, .1); },
  pour(on) { if (on && loud()) { flow ||= steady(900, 2.5); flow.g.gain.setTargetAtTime(.14, ac.currentTime, .04); } else if (flow) { const f = flow; flow = null; f.g.gain.setTargetAtTime(0, ac.currentTime, .03); f.n.stop(ac.currentTime + .3); } },
  tap: () => tone(520, 0, .07, .05, 'triangle'),
  join: () => { tone(440, 0, .12, .08, 'triangle'); tone(660, .1, .2, .08, 'triangle'); },
  sizzle: () => rush(5200, 0, .7, .16, .6, 3200), drop: () => { rush(700, 0, .09, .2, 1); tone(150, 0, .08, .12, 'triangle', 90); }, slide: () => rush(1400, 0, .3, .14, 1, 500), splash: () => rush(900, 0, .4, .2, .8, 300),
  chop: () => { tone(190, 0, .07, .22, 'triangle', 90); rush(2600, 0, .04, .2, 1); },
  ok: () => tone(880, 0, .16, .07, 'triangle'), ding: () => { tone(1568, 0, .5, .08); tone(2093, .01, .4, .04); },
  burn: () => { rush(1800, 0, .5, .14, .7, 400); tone(160, 0, .4, .1, 'sawtooth', 80); }, bin: () => { rush(500, 0, .18, .25, .8); tone(110, .02, .16, .14, 'triangle', 60); },
  order: () => { for (let i = 0; i < 5; i++) rush(3400, i * .055, .035, .12, 3); tone(1175, .3, .25, .08, 'triangle'); }, // the ticket printer
  send: () => rush(700, 0, .22, .16, 1.4, 2600), get: () => { tone(587, 0, .1, .08, 'triangle'); tone(880, .08, .2, .09, 'triangle'); }, wrong: () => { tone(300, 0, .12, .08, 'square', 280); tone(220, .12, .2, .08, 'square', 200); },
  bell: () => { for (const t of [0, .16]) { tone(2093, t, .9, .1); tone(4186, t, .4, .03); tone(3140, t, .5, .03); } },
  left: () => { tone(392, 0, .2, .1, 'sawtooth', 370); tone(262, .2, .5, .1, 'sawtooth', 220); },
  squeak: () => { for (const t of [0, .13, .22]) tone(2300, t, .07, .06, 'sine', 3100); }, whack: () => { tone(260, 0, .12, .2, 'square', 70); rush(1200, 0, .08, .25, 1); },
  out: () => { tone(300, 0, .8, .13, 'sawtooth', 30); rush(300, 0, .2, .2, 1); }, on: () => { tone(60, 0, .5, .12, 'sawtooth', 240); tone(660, .3, .2, .06); }, click: () => { rush(2000, 0, .03, .3, 1); tone(300, 0, .05, .1, 'square'); },
  alarm: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 740 : 980, i * .16, .15, .1, 'square'); }, spray: () => rush(2400, 0, .16, .2, .5), knock: () => { for (const t of [0, .2, .4]) tone(130, t, .1, .25, 'triangle', 70); },
  win: () => { for (const [i, f] of [523, 659, 784, 1047, 784, 1047].entries()) tone(f, i * .13, .35, .1, 'triangle'); }, lose: () => { for (const [i, f] of [392, 370, 349, 233].entries()) tone(f, i * .22, i === 3 ? .9 : .24, .09, 'sawtooth', f * .97); },
};
