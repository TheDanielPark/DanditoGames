/* Every sound is made here, no files */
let ac, muted = false;
try { muted = localStorage.getItem('party-mute') === '1'; } catch {}
const wakeSound = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} };
addEventListener('pointerup', wakeSound); addEventListener('keydown', wakeSound);
function tone(f, t = 0, d = .3, v = .12, type = 'sine', to = f) {
  if (muted || !ac || ac.state !== 'running') return;
  const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.0001, a + d);
  o.connect(g).connect(ac.destination); o.start(a); o.stop(a + d + .02);
}
const SFX = {
  tap: () => tone(520, 0, .07, .05, 'triangle'),
  join: () => { tone(440, 0, .12, .08, 'triangle'); tone(660, .1, .2, .08, 'triangle'); },
  deal: () => { for (const [i, f] of [392, 494, 587].entries()) tone(f, i * .1, .25, .09, 'triangle'); },
  vote: () => { for (const t of [0, .22, .44]) tone(330, t, .16, .14, 'square', 325); },
  drum: () => { for (let i = 0; i < 16; i++) tone(96, i * .09, .09, .1 + i * .012, 'triangle', 60); },
  good: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, 1.6 + i * .12, .35, .1, 'triangle'); },
  bad: () => { for (const [i, f] of [392, 370, 349, 233].entries()) tone(f, 1.6 + i * .18, i === 3 ? .9 : .2, .08, 'sawtooth', f * .97); }
};
