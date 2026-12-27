/* The Claw: sound. Everything is made on the spot, so there are no sound files to load. */
const Sound = (() => {
  let ac = null, out = null, noiseBuf = null, muted = false, seq = 0;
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
  const env = (v, s, d, vol) => {
    v.gain.setValueAtTime(vol, s);
    v.gain.exponentialRampToValueAtTime(0.001, s + d);
  };
  const live = () => ac && ac.state === 'running' && !muted;
  function tone(f, t = 0, d = 0.15, type = 'triangle', vol = 0.1, to) {
    if (!live()) return;
    const n = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    n.type = type;
    n.frequency.setValueAtTime(f, s);
    if (to) n.frequency.exponentialRampToValueAtTime(to, s + d);
    env(v, s, d, vol);
    n.connect(v).connect(out);
    n.start(s);
    n.stop(s + d);
  }
  function noise(t = 0, d = 0.3, f = 800, vol = 0.2, to = f) {
    if (!live()) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const b = noiseBuf.getChannelData(0);
      for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    const n = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
    n.buffer = noiseBuf;
    n.loop = true;
    q.type = 'bandpass';
    q.frequency.setValueAtTime(f, s);
    q.frequency.exponentialRampToValueAtTime(to, s + d);
    env(v, s, d, vol);
    n.connect(q).connect(v).connect(out);
    n.start(s);
    n.stop(s + d);
  }
  const note = (n) => 262 * 2 ** (n / 12);
  const pluck = (n, t = 0, v = 0.12) => {
    tone(note(n), t, 0.26, 'triangle', v);
    tone(note(n + 12), t, 0.06, 'square', v * 0.14);
  };
  const thud = (t = 0, v = 0.3) => {
    tone(130, t, 0.2, 'sine', v, 58);
    noise(t, 0.04, 500, v * 0.5);
  };
  const tick = (t = 0, v = 0.18) => noise(t, 0.04, 2600, v);

  const TUNE = [0, 4, 7, 12, -1, 9, 7, -1, 5, 9, 12, 14, -1, 12, 9, -1, 2, 5, 9, 12, -1, 9, 5, -1, 7, 11, 14, 11, 7, -1, 5, 4];
  const BASS = [0, -1, 7, -1, 0, -1, 7, -1, 5, -1, 12, -1, 5, -1, 12, -1, 2, -1, 9, -1, 2, -1, 9, -1, 7, -1, 2, -1, 7, -1, 5, -1];
  function music(level) {
    clearInterval(seq);
    seq = 0;
    if (!level) return;
    let i = 0;
    seq = setInterval(() => {
      if (document.hidden) return;
      const n = TUNE[i % 32], b = BASS[i % 32];
      if (n !== -1) pluck(n, 0, 0.055);
      if (b !== -1) tone(note(b - 12), 0, 0.2, 'triangle', 0.13);
      if (i % 8 === 0) thud(0, 0.1);
      if (i % 8 === 4) tick(0, 0.07);
      i++;
    }, Math.max(108, 156 - level * 2));
  }
  return {
    music,
    get muted() { return muted; },
    set muted(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : 1;
    },
    sleep: () => ac && ac.suspend(),
    wake,
    start: () => [0, 4, 7, 12].forEach((n, i) => pluck(n + 5, i * 0.07, 0.13)),
    ready: () => tone(note(7), 0, 0.22, 'triangle', 0.14),
    go: () => { tone(note(19), 0, 0.3, 'triangle', 0.16); tone(note(12), 0, 0.3, 'sine', 0.1); },
    drop: () => noise(0, 0.38, 2600, 0.16, 500),
    clamp: () => { thud(0, 0.3); tick(0.02, 0.12); },
    lift: () => { for (let i = 0; i < 7; i++) i % 3 ? tick(i / 10, 0.06 + i * 0.005) : thud(i / 10, 0.1); },
    pop: (n) => { tone(500, 0, 0.09, 'sine', 0.16, 900); [0, 4, 7].forEach((k, i) => pluck(7 + (n % 6) + k, i * 0.06, 0.14)); },
    perfect: () => [12, 16, 19, 24].forEach((k, i) => pluck(k, 0.18 + i * 0.07, 0.11)),
    gold: () => { [0, 4, 7, 9, 12, 16, 19].forEach((n, i) => pluck(n + 3, i * 0.09, 0.15)); [0, 0.27, 0.54].forEach((t) => thud(t, 0.22)); },
    land: () => tone(900, 0, 0.12, 'sine', 0.08, 500),
    slip: () => tone(420, 0, 0.4, 'triangle', 0.12, 150),
    miss: () => { tone(330, 0, 0.18, 'triangle', 0.1, 240); tone(240, 0.18, 0.3, 'triangle', 0.1, 150); },
    over: () => [7, 4, 0, -5].forEach((k, i) => pluck(k - 3, i * 0.16, 0.13)),
    hurry: () => tone(880, 0, 0.07, 'sine', 0.09),
  };
})();
