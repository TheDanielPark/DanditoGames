/* Showdown: sound. Everything is made on the spot, so there are no sound files to load. */
const Sound = (() => {
  let ac = null, out = null, room = null, muted = false, wind = null, hiss = null, beat = 0;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination);
        // an empty street answers back
        room = ac.createGain();
        const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
        d.delayTime.value = 0.27; fb.gain.value = 0.42; lp.frequency.value = 1500;
        room.connect(out); room.connect(d); d.connect(lp).connect(fb); fb.connect(d); fb.connect(out);
        hiss = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
        const b = hiss.getChannelData(0);
        for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  const off = () => !ac || ac.state !== 'running' || muted;
  function tone(f, t, d, type, vol, to, dest = out) {
    if (off()) return;
    const n = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    n.type = type; n.frequency.setValueAtTime(f, s);
    if (to) n.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(v).connect(dest); n.start(s); n.stop(s + d);
  }
  function noise(f, t, d, vol, to = f, q = 1, rise = 0.02, type = 'bandpass', dest = out) {
    if (off()) return;
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
    n.buffer = hiss; n.loop = true; l.type = type; l.Q.value = q;
    l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(0.001, s); v.gain.exponentialRampToValueAtTime(vol, s + d * rise); v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(l).connect(v).connect(dest); n.start(s, Math.random() * 2); n.stop(s + d);
  }
  /* a lonely whistle */
  function whistle(f, t, d, vol = 0.09) {
    if (off()) return;
    const n = ac.createOscillator(), w = ac.createOscillator(), wg = ac.createGain(), v = ac.createGain(), s = ac.currentTime + t;
    n.frequency.setValueAtTime(f * 0.96, s); n.frequency.exponentialRampToValueAtTime(f, s + 0.07);
    w.frequency.value = 5.6; wg.gain.setValueAtTime(0, s); wg.gain.linearRampToValueAtTime(f * 0.014, s + d * 0.7); w.connect(wg).connect(n.frequency);
    v.gain.setValueAtTime(0.0001, s); v.gain.linearRampToValueAtTime(vol, s + 0.06); v.gain.setValueAtTime(vol, s + d * 0.7); v.gain.linearRampToValueAtTime(0.0001, s + d);
    n.connect(v).connect(room); n.start(s); w.start(s); n.stop(s + d); w.stop(s + d);
    noise(f, t, d, vol * 0.25, f, 12, 0.2, 'bandpass', room);
  }
  const note = (n) => 587.33 * 2 ** (n / 12);
  const shot = (t = 0, vol = 1) => {
    noise(5200, t, 0.09, 0.9 * vol, 1600, 0.5, 0.02, 'lowpass', room);
    noise(1500, t, 0.55, 0.8 * vol, 160, 0.4, 0.01, 'lowpass', room);
    tone(170, t, 0.3, 'sine', 0.8 * vol, 38, room);
  };
  function breeze(on) {
    if (!ac) return;
    if (!on) { if (wind) { const w = wind; wind = null; w.v.gain.setTargetAtTime(0, ac.currentTime, 0.15); w.n.stop(ac.currentTime + 1); w.lfo.stop(ac.currentTime + 1); } return; }
    if (wind) return;
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    n.buffer = hiss; n.loop = true; l.type = 'bandpass'; l.frequency.value = 480; l.Q.value = 3.500;
    lfo.frequency.value = 0.16; lg.gain.value = 190; lfo.connect(lg).connect(l.frequency);
    v.gain.value = 0; v.gain.setTargetAtTime(0.2, ac.currentTime, 0.6);
    n.connect(l).connect(v).connect(out); n.start(); lfo.start();
    wind = { n, v, lfo };
  }
  /* people: a low murmur made of many short voices */
  const voices = (count, t, d, vol, up) => { for (let i = 0; i < Math.min(16, 3 + count / 4); i++) noise(420 + Math.random() * 900, t + Math.random() * 0.18, d * (0.6 + Math.random() * 0.5), vol, (420 + Math.random() * 900) * up, 5, 0.25); };
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    sleep: () => ac && ac.suspend(),
    wake, breeze,
    theme: () => { [[0, 0, 0.32], [5, 0.34, 0.32], [0, 0.68, 0.3], [7, 1.02, 0.95], [5, 2.05, 0.32], [3, 2.38, 0.34], [-2, 2.74, 1.3]].forEach(([n, t, d]) => whistle(note(n), t, d)); [0, 1.02, 2.05, 2.74].forEach((t, i) => tone([73.4, 87.3, 98, 65.4][i], t, 1, 'triangle', 0.16)); },
    step: () => { for (const t of [0, 0.42]) { noise(700, t, 0.12, 0.3, 200); tone(3900, t + 0.05, 0.12, 'triangle', 0.02, 4300); } },
    bell: () => { for (const [k, v, d] of [[1, 0.2, 2.6], [2.02, 0.09, 1.7], [2.76, 0.06, 1.1], [0.5, 0.11, 2.8]]) tone(311 * k, 0, d, 'sine', v, null, room); },
    heart(on) { clearInterval(beat); if (on) { const go = () => { tone(62, 0, 0.16, 'sine', 0.42, 40); tone(56, 0.2, 0.18, 'sine', 0.3, 36); }; go(); beat = setInterval(go, 950); } },
    murmur: (n) => voices(n, 0, 1.2, 0.018, 0.9),
    draw: () => { tone(220, 0, 0.5, 'sawtooth', 0.12, 208, room); tone(330, 0, 0.5, 'sawtooth', 0.1, 311, room); noise(2400, 0, 0.12, 0.3, 900); },
    shot,
    wide: () => { tone(2600, 0.06, 0.5, 'sine', 0.06, 700, room); },
    fall: () => { noise(500, 0, 0.3, 0.7, 90, 0.7, 0.03, 'lowpass'); tone(80, 0, 0.2, 'sine', 0.4, 36); },
    cheer: (n) => voices(n, 0, 1.5, 0.05 + n * 0.0006, 1.5),
    gasp: (n) => voices(n, 0, 0.7, 0.045, 0.6),
    /* what goes wrong in town, see tricks.js */
    rat: () => { for (let i = 0; i < 7; i++) { const t = i * 0.11 + Math.random() * 0.05; tone(2500 + Math.random() * 900, t, 0.07, 'triangle', 0.16, 3900); } },
    whoosh: () => noise(500, 0, 0.6, 0.25, 1700, 2, 0.5),
    glass: (v) => { noise(5200, 0, 0.28, 0.9 * v, 3000, 0.6, 0.01, 'highpass', room); for (let i = 0; i < 12; i++) tone(1900 + Math.random() * 4600, Math.random() ** 2 * 0.45, 0.12 + Math.random() * 0.25, 'sine', 0.09 * v, null, room); },
    run: () => { tone(520, 0, 0.35, 'triangle', 0.2, 880, room); tone(1040, 0, 0.3, 'sine', 0.07, 1760, room); for (let i = 0; i < 11; i++) noise(480, 0.1 + i * 0.15, 0.09, 0.5 * (1 - i / 13), 160, 0.8, 0.05, 'lowpass'); },
    crow: () => { for (const t of [0, 0.3, 0.72]) { noise(1500, t, 0.22, 0.6, 1000, 5, 0.15, 'bandpass', room); tone(540, t, 0.2, 'sawtooth', 0.09, 400, room); } },
    barrel: () => { noise(190, 0, 1.8, 0.7, 120, 1, 0.15, 'lowpass'); for (let i = 0; i < 6; i++) tone(150 + Math.random() * 60, i * 0.3 + Math.random() * 0.06, 0.12, 'triangle', 0.4, 70); },
    click: () => { tone(1500, 0, 0.03, 'square', 0.06); noise(3000, 0, 0.05, 0.25); tone(1100, 0.09, 0.03, 'square', 0.05); },
    win: () => [[0, 0.1, 0.3], [7, 0.4, 0.9]].forEach(([n, t, d]) => whistle(note(n), t, d, 0.08)),
    lose: () => [[3, 0, 0.5], [2, 0.5, 0.5], [-5, 1, 1.6]].forEach(([n, t, d]) => whistle(note(n) / 2, t, d, 0.1)),
  };
})();
