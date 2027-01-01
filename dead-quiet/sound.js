/* Dead Quiet: sound. Everything is made on the spot. The clicks are the game, so nothing may cover them by accident. */
const Sound = (() => {
  let ac = null, out = null, room = null, tap = null, hiss = null, muted = false, around = null, want = ['', 0];
  const wake = () => {
    try {
      if (!ac) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // or an iPhone's silent switch mutes the whole game
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 1;
        const press = ac.createDynamicsCompressor(); out.connect(press).connect(ac.destination);
        tap = ac.createGain(); tap.gain.value = 3.2; tap.connect(out); // the clicks have to beat the room
        hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
        // an empty office at night
        const len = Math.floor(ac.sampleRate * 1.1), tail = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let low = 0; for (let i = 0; i < len; i++) { const t = i / ac.sampleRate; low += (Math.random() * 2 - 1 - low) * (0.08 + 0.5 * Math.exp(-t * 8)); d[i] = low * Math.exp(-t * 6) * 0.5; } }
        const conv = ac.createConvolver(); conv.buffer = tail; room = ac.createGain(); room.connect(conv).connect(out); room.connect(out);
        if (want[0]) ambience(...want);
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  const off = () => !ac || ac.state !== 'running' || muted, now = () => ac.currentTime + 0.001;
  function place(d, pan) { // d: 0 at the door, 1 at the far end of the corridor
    const g = ac.createGain(), l = ac.createBiquadFilter(); g.gain.value = 0.12 + 1.9 * (1 - d) ** 2; l.frequency.value = 500 + 3800 * (1 - d) ** 2;
    let end = g.connect(l); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan * 0.9; end = end.connect(p); } end.connect(room); return g;
  }
  function tone(f, t, d, type, vol, to, dest) {
    const n = ac.createOscillator(), v = ac.createGain(); n.type = type; n.frequency.setValueAtTime(f, t); if (to) n.frequency.exponentialRampToValueAtTime(to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, d / 5)); v.gain.exponentialRampToValueAtTime(0.0005, t + d); n.connect(v).connect(dest); n.start(t); n.stop(t + d);
  }
  function noise(f, t, d, vol, to, q, dest, rise = 0.002) {
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); n.buffer = hiss; n.loop = true; l.type = 'bandpass'; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to || f, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + rise); v.gain.exponentialRampToValueAtTime(0.0005, t + d); n.connect(l).connect(v).connect(dest); n.start(t, Math.random()); n.stop(t + d);
  }
  /* k: how plain the special clicks are, 1 on the first safe and less later on.
     The right number clinks, like a glass. A fake clinks too, a little higher, and the gap between them shrinks */
  const higher = (k) => 1.05 + 0.2 * k;
  function click(kind, k = 1, t = now()) {
    const w = 0.97 + Math.random() * 0.06;
    if (kind === 'blur') return noise(2100 * w, t, 0.022, 0.5, 1500, 1.2, tap);
    noise(2300 * w, t, 0.026, kind === 'plain' ? 1 : 0.8, 1500, 3, tap); tone(1100 * w, t, 0.026, 'triangle', 0.2, 700, tap);
    if (kind === 'plain') return;
    const f = 2050 * (kind === 'fake' ? higher(k) : 1), v = 0.07 + 0.09 * k;
    for (const [m, a, d] of [[1, 1, 0.3], [2.76, 0.4, 0.14], [5.4, 0.12, 0.06]]) tone(f * m, t + 0.002, d, 'sine', v * a, null, tap);
  }
  /* The room: a loop worked out once */
  const LOOPS = {
    rain: [3, 0.15, (d, r) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a += (w - a) * 0.35; b += (a - b) * 0.06; d[i] = (a - b) * 0.55; } for (let n = 0; n < 60; n++) { const s = Math.floor(Math.random() * (d.length - r * 0.03)), f = 900 + Math.random() * 1800, v = 0.15 + Math.random() * 0.35; for (let i = 0; i < r * 0.02; i++) d[s + i] += Math.sin((i / r) * f * 6.283) * v * Math.exp(-i / (r * 0.004)); } }],
    clock: [2, 0.5, (d, r) => { for (const [at, f, v] of [[0.2, 1150, 0.8], [1.2, 820, 0.8]]) for (let i = 0; i < r * 0.09; i++) { const t = i / r; d[Math.floor(at * r) + i] = (Math.sin(t * f * 6.283) * 0.6 + (Math.random() * 2 - 1) * 0.5 * Math.exp(-t * 260)) * v * Math.exp(-t * 55); } }],
    vent: [4, 0.5, (d, r) => { let a = 0; for (let i = 0; i < d.length; i++) { const t = i / r; a += (Math.random() * 2 - 1 - a) * 0.05; d[i] = a * 0.9 * (1 + 0.25 * Math.sin(t * 3.1416)) + Math.sin(t * 120 * 6.283) * 0.1 + Math.sin(t * 240 * 6.283) * 0.05; } for (let n = 0; n < 12; n++) { const s = Math.floor(r * (0.1 + n * 0.32)); for (let i = 0; i < r * 0.02; i++) d[s + i] += (Math.random() * 2 - 1) * 0.28 * Math.exp(-i / (r * 0.005)); } }],
    party: [4, 0.3, (d, r) => { const bass = [98, 98, 117, 98, 131, 131, 117, 87]; for (let n = 0; n < 8; n++) { const s = Math.floor(n * 0.5 * r); for (let i = 0; i < r * 0.22; i++) { const t = i / r; d[s + i] += Math.sin(6.283 * (62 * t + 5 * (1 - Math.exp(-t * 30)))) * 0.8 * Math.exp(-t * 14); } for (let i = 0; i < r * 0.2; i++) { const t = i / r, o = s + Math.floor(r * 0.25) + i; if (o < d.length) d[o] += (Math.sin(6.283 * bass[n] * t) + 0.5 * Math.sin(12.566 * bass[n] * t) + 0.25 * Math.sin(25.13 * bass[n] * t)) * 0.4 * Math.min(1, t * 90) * (1 - t / 0.2); } } let a = 0; for (let i = 0; i < d.length; i++) { a += (Math.random() * 2 - 1 - a) * 0.09; d[i] += a * 0.35 * (0.7 + 0.3 * Math.sin((i / r) * 6.283)); } }],
  };
  function ambience(kind, loud = 0) {
    want = [kind, loud];
    if (around) { const a = around; around = null; try { a.v.gain.setTargetAtTime(0, now(), 0.25); a.n.stop(now() + 1.5); } catch {} }
    if (!ac || !kind) return;
    const [secs, vol, make] = LOOPS[kind], buf = ac.createBuffer(1, secs * ac.sampleRate, ac.sampleRate), n = ac.createBufferSource(), v = ac.createGain();
    make(buf.getChannelData(0), ac.sampleRate); n.buffer = buf; n.loop = true; v.gain.value = 0; v.gain.setTargetAtTime(vol * loud, now(), 0.5); n.connect(v).connect(out); n.start(); around = { n, v };
  }
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    wake, sleep: () => ac && ac.suspend(), ambience,
    click(kind, k) { if (!off()) click(kind, k); },
    /* the lesson on the start screen: a row of clicks with a clink in it, or the real clink and then a fake */
    lesson(kind) { if (off()) return false; const t = now() + 0.05; for (let i = 0; i < 6; i++) click(kind === 'fake' ? (i === 1 ? 'true' : i === 4 ? 'fake' : 'plain') : i === 3 ? kind : 'plain', 1, t + i * 0.34); return true; },
    foot(d, pan) { if (off()) return; const p = place(d, pan), t = now(); tone(150, t, 0.13, 'triangle', 0.9, 70, p); noise(420, t, 0.07, 1, 200, 1, p); noise(1500, t + 0.01, 0.025, 0.5, 1000, 2, p); noise(900, t + 0.11, 0.05, 0.3, 500, 1.5, p); },
    hm() { if (off()) return; const t = now(), p = place(0.1, 0); for (const k of [1, 2, 3]) tone(118 * k, t + 0.12, 0.34, 'sawtooth', 0.16 / k, 172 * k, p); },
    set() { if (off()) return; const t = now(); noise(700, t, 0.06, 1, 300, 1.2, room); tone(190, t, 0.22, 'triangle', 0.7, 80, room); [784, 1175].forEach((f, i) => tone(f, t + 0.07 + i * 0.07, 0.5, 'sine', 0.13, null, room)); },
    wrong() { if (off()) return; const t = now(); for (const k of [0, 0.09, 0.17]) { noise(900, t + k, 0.05, 1, 500, 2, room); tone(230, t + k, 0.08, 'square', 0.16, 150, room); } },
    open() { if (off()) return; const t = now(); noise(300, t, 0.3, 1.2, 90, 0.8, room); tone(95, t, 0.5, 'triangle', 0.8, 45, room); for (let i = 0; i < 9; i++) tone(310 + Math.sin(i) * 60 + i * 12, t + 0.3 + i * 0.07, 0.06, 'sawtooth', 0.035, null, room); [392, 494, 587, 784, 988].forEach((f, i) => { tone(f, t + 0.55 + i * 0.09, 1.4, 'triangle', 0.15, null, room); }); },
    caught() { if (off()) return; const t = now(); noise(260, t, 0.35, 1.3, 90, 0.8, room); for (const s of [0.35, 0.95]) for (let i = 0; i < 9; i++) { tone(2250 + (i % 2) * 190, t + s + i * 0.05, 0.055, 'square', 0.07, null, room); } },
    alarm() { if (off()) return; const t = now(); for (let i = 0; i < 26; i++) { const s = t + i * 0.075; tone(1480, s, 0.11, 'square', 0.07, null, room); tone(2217, s, 0.09, 'sine', 0.09, null, room); noise(3600, s, 0.02, 0.3, 3000, 3, room); } },
  };
})();
