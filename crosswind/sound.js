/* Crosswind: sound. Everything is made on the spot, so there are no sound files to load. */
const Sound = (() => {
  let ac = null, out = null, muted = false;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain();
        out.gain.value = muted ? 0 : 1;
        out.connect(ac.destination);
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  function tone(f, t = 0, d = 0.15, type = 'triangle', vol = 0.1, to) {
    if (!ac || ac.state !== 'running' || muted) return;
    const n = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    n.type = type;
    n.frequency.setValueAtTime(f, s);
    if (to) n.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(vol, s);
    v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(v).connect(out);
    n.start(s);
    n.stop(s + d);
  }
  const pluck = (n, t = 0, v = 0.13) => {
    const f = 262 * 2 ** (n / 12);
    tone(f, t, 0.28, 'triangle', v);
    tone(f * 2, t, 0.06, 'square', v * 0.14);
  };
  /* a burst of filtered noise: the string, the arrow in the air, the wind */
  let hiss = null;
  function noise(f, t, d, vol, to = f, q = 1) {
    if (!ac || ac.state !== 'running' || muted) return;
    if (!hiss) {
      hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const b = hiss.getChannelData(0);
      for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
    n.buffer = hiss; n.loop = true;
    l.type = 'bandpass'; l.Q.value = q;
    l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(0.001, s);
    v.gain.exponentialRampToValueAtTime(vol, s + d * 0.3);
    v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(l).connect(v).connect(out);
    n.start(s, Math.random()); n.stop(s + d);
  }
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    sleep: () => ac && ac.suspend(),
    wake,
    start: () => [0, 7, 12].forEach((k, i) => pluck(k, i * 0.08)),
    wind: (mph) => mph && noise(260 + mph * 8, 0, 1.6, Math.min(0.5, 0.08 + mph * 0.012), 420 + mph * 16, 2),
    draw: () => { for (let i = 0; i < 6; i++) tone(120 + i * 16, i * 0.07, 0.05, 'sawtooth', 0.025); noise(700, 0, 0.45, 0.06, 1500, 3); },
    ready: () => pluck(0, 0, 0.1),
    go: () => pluck(12, 0, 0.14),
    beep: () => tone(880, 0, 0.07, 'triangle', 0.09),
    loose: () => { tone(210, 0, 0.22, 'triangle', 0.22, 90); noise(2600, 0.02, 0.32, 0.2, 700, 1.2); },
    thud: () => { tone(150, 0, 0.16, 'sine', 0.45, 55); noise(900, 0, 0.09, 0.4, 300); },
    miss: () => { noise(1400, 0, 0.4, 0.14, 300); tone(260, 0.1, 0.3, 'triangle', 0.1, 130); },
    ok: () => [4, 2].forEach((k, i) => pluck(k, 0.1 + i * 0.12)),
    bull: () => [0, 4, 7, 12].forEach((k, i) => pluck(k + 7, 0.08 + i * 0.07)),
    dead: () => [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => pluck(k + 5, 0.08 + i * 0.06)),
    over: () => [7, 4, 0, -5].forEach((k, i) => pluck(k, i * 0.16)),
  };
})();
