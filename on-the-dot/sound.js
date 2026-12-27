/* On the Dot: sound. Everything is made on the spot, so there are no sound files to load.
   There is no music on purpose, because a beat would help people count. */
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
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    sleep: () => ac && ac.suspend(),
    wake,
    start: () => { tone(300, 0, 0.09, 'square', 0.05, 520); pluck(12, 0.02, 0.1); },
    tick: (odd) => tone(odd ? 1500 : 2000, 0, 0.035, 'square', 0.07, 900),
    dark: () => tone(420, 0, 0.6, 'sine', 0.09, 130),
    stop: () => { tone(190, 0, 0.13, 'sine', 0.35, 70); tone(1400, 0, 0.03, 'square', 0.07); },
    win: () => [0, 4, 7].forEach((k, i) => pluck(k + 7, 0.08 + i * 0.07)),
    dot: () => [0, 4, 7, 12, 16, 19].forEach((k, i) => pluck(k + 7, 0.08 + i * 0.065)),
    ring: () => { for (let i = 0; i < 26; i++) tone(i % 2 ? 1180 : 1420, i * 0.045, 0.07, 'triangle', 0.11); },
    over: () => [7, 4, 0, -5].forEach((k, i) => pluck(k, i * 0.16)),
  };
})();
