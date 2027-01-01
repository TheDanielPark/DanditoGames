/* Every sound is made here, no files */
let ac, muted = false;
try { muted = localStorage.getItem('one-is-poison-mute') === '1'; } catch {}
const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} };
addEventListener('pointerup', wake); addEventListener('keydown', wake);
function tone(f, t = 0, d = .3, v = .12, type = 'sine', to = f) {
  if (muted || !ac || ac.state !== 'running') return;
  const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + d);
  g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.0001, a + d);
  o.connect(g).connect(ac.destination); o.start(a); o.stop(a + d + .02);
}
const SFX = {
  tap: () => tone(520, 0, .07, .05, 'triangle'),
  clink: () => { tone(2100, 0, .5, .06); tone(3170, .01, .4, .04); },
  toast: () => { for (const [i, f] of [1560, 2080, 2640].entries()) { tone(f, i * .09, .8, .06); tone(f * 1.51, i * .09, .5, .025); } },
  slide: () => { tone(260, 0, .45, .06, 'triangle', 420); tone(1900, .42, .25, .04); },
  gulp: () => { for (const t of [0, .28, .56]) tone(210, t, .13, .2, 'sine', 90); },
  heart: () => { tone(62, 0, .16, .4, 'sine', 42); tone(56, .2, .18, .3, 'sine', 38); },
  drip: () => tone(900, 0, .12, .07, 'sine', 420),
  safe: () => { tone(523, 0, .16, .09, 'triangle'); tone(784, .12, .3, .09, 'triangle'); },
  dead: () => { for (const [i, f] of [392, 370, 349, 233].entries()) tone(f, i * .2, i === 3 ? 1 : .22, .1, 'sawtooth', f * .97); tone(90, .85, .4, .5, 'sine', 40); },
  win: () => { for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, i * .12, .35, .1, 'triangle'); }
};

