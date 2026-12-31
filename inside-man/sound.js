/* Every sound is made here, there are no files */
const sound = (() => {
  let ac = null, out = null, off = false;
  try { off = localStorage.getItem('dandito-mute') === '1'; } catch {}
  const wake = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ac.createGain(); out.gain.value = off ? 0 : .5; out.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); } catch {} };
  for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, wake, true);
  const tone = (f, at, len, vol, type = 'sine', to = f) => { if (!ac || off || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); };
  let hiss = null;
  const puff = (at, len, vol, freq) => { if (!ac || off || ac.state !== 'running') return; if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len); };
  const tune = (notes, gap, vol, type) => notes.forEach((f, i) => tone(f, i * gap, .22, vol, type));
  return {
    get off() { return off; },
    toggle() { off = !off; if (out) out.gain.value = off ? 0 : .5; try { localStorage.setItem('dandito-mute', off ? '1' : ''); } catch {} },
    step: () => puff(0, .05, .16, 700), bump: () => tone(110, 0, .08, .25, 'sine', 70),
    boots: (v) => { puff(0, .09, .75 * v, 420); tone(75, 0, .1, .5 * v, 'sine', 50); },
    alarm: () => { for (let i = 0; i < 4; i++) { tone(740, i * .3, .15, .22, 'square'); tone(520, i * .3 + .15, .15, .22, 'square'); } },
    key: (i) => tone(420 + i * 90, 0, .14, .3, 'triangle'), wrong: () => tone(170, 0, .35, .3, 'sawtooth', 110),
    loot: () => tune([660, 880, 1100, 1320], .07, .28, 'triangle'), swap: () => tune([523, 392, 784], .13, .3, 'triangle'),
    win: () => tune([523, 659, 784, 1047, 784, 1047], .11, .28, 'triangle'), over: () => tune([392, 330, 262, 196], .2, .28, 'triangle'),
    count: (last) => tone(last ? 880 : 440, 0, last ? .4 : .14, .28, 'triangle'), ready: () => tone(600, 0, .12, .25, 'triangle', 800),
  };
})();
