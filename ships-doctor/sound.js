/* The sick bay, made on the spot: sea and creaking timber underneath, everything else on top with a little echo */
export function SickbaySound(get, off) {
  let ac = null, out, wet, nb, bed = null;
  const R = Math.random;
  function ready(quiet) {
    const a = get(); if (!a) return false;
    if (ac !== a) {
      ac = a; out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination);
      wet = ac.createGain(); wet.gain.value = 0.5; const c = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate);
      for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3; }
      c.buffer = ir; wet.connect(c).connect(out);
      nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    return quiet || !off();
  }
  const route = (g, echo, pan) => { let n = g; if (pan) { n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(n); } n.connect(out); const w = ac.createGain(); w.gain.value = echo; n.connect(w).connect(wet); };
  const env = (v, t, a, d) => { const g = ac.createGain(), s = ac.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + a + d); return g; };
  function tone(f, { t = 0, a = 0.005, d = 0.3, v = 0.2, type = 'sine', to, echo = 0.4, lp, pan = 0, shake = 0 } = {}) {
    if (!ready()) return;
    const o = ac.createOscillator(), g = env(v, t, a, d), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + a + d);
    if (shake) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 7; lg.gain.value = f * shake; l.connect(lg).connect(o.frequency); l.start(s); l.stop(s + a + d); }
    let n = o; if (lp) { n = ac.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = lp; o.connect(n); }
    n.connect(g); route(g, echo, pan); o.start(s); o.stop(s + a + d + 0.05);
  }
  function hiss(f, { t = 0, a = 0.004, d = 0.2, v = 0.3, to, q = 1, type = 'bandpass', echo = 0.4, pan = 0 } = {}) {
    if (!ready()) return;
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(v, t, a, d), s = ac.currentTime + t; n.buffer = nb; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + a + d);
    n.connect(b).connect(g); route(g, echo, pan); n.start(s, R() * 2); n.stop(s + a + d + 0.05);
  }
  function loop(f, q, v, type, rate, depth, sway) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lf = ac.createGain(), lg = ac.createGain(); n.buffer = nb; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v;
    l.frequency.value = rate; lf.gain.value = depth; lg.gain.value = v * sway; l.connect(lf).connect(b.frequency); l.connect(lg).connect(g.gain); n.connect(b).connect(g).connect(bed); n.start(0, R() * 2); l.start();
  }
  const bell = (f, t, v, pan) => { for (const [k, a, d] of [[1, 1, 1.5], [2.01, 0.5, 1], [2.99, 0.32, 0.6], [4.2, 0.18, 0.35]]) tone(f * k, { t, d, v: v * a, pan, echo: 0.7 }); };
  return {
    start() {
      if (bed || !ready(true)) return;
      bed = ac.createGain(); bed.gain.value = 0.0001; bed.connect(out);
      loop(240, 0.5, 0.2, 'lowpass', 0.11, 90, 0.45); loop(900, 0.6, 0.05, 'bandpass', 0.17, 300, 0.7); loop(430, 6, 0.05, 'bandpass', 0.07, 170, 0.6); 
      this.mute();
    },
    mute() { if (bed) bed.gain.setTargetAtTime(off() ? 0.0001 : 1, ac.currentTime, off() ? 0.1 : 0.8); },
    wave(size, pan) { hiss(300, { a: 0.7, d: 1.5, v: 0.28 * size, q: 0.5, to: 700, type: 'lowpass', echo: 0.6, pan }); for (let i = 0; i < 3; i++) tone(95 + R() * 50, { t: 0.3 + i * 0.35 + R() * 0.15, a: 0.08, d: 0.3, v: 0.07 * size, to: 150 + R() * 60, type: 'sawtooth', lp: 620, pan: -pan, shake: 0.05 }); },
    enter() { hiss(700, { d: 0.09, v: 0.1, q: 2, to: 380 }); },
    grab() { tone(1900, { d: 0.05, v: 0.08, type: 'triangle' }); tone(2500, { t: 0.05, d: 0.08, v: 0.07, type: 'triangle' }); hiss(600, { d: 0.12, v: 0.14, q: 3, to: 1300 }); },
    touch(high) { tone(118, { d: 0.28, v: 0.24, type: 'square', lp: 1500, echo: 0.1 }); const f = high ? 620 : 390; tone(f, { t: 0.05, a: 0.03, d: 0.32, v: 0.13, to: f * 0.62, type: 'sawtooth', lp: 1300, shake: 0.03 }); tone(f * 2, { t: 0.05, a: 0.03, d: 0.25, v: 0.04, to: f * 1.25, type: 'triangle' }); },
    pulled(big) { hiss(900, { d: 0.1, v: 0.25, q: 2, to: 2400 }); const f = big ? 620 : 1250; for (const [k, v] of [[1, 0.13], [2.3, 0.07], [3.9, 0.04]]) tone(f * k, { t: 0.42, d: big ? 0.9 : 0.55, v, echo: 0.7 }); if (big) tone(90, { t: 0.42, d: 0.35, v: 0.4, to: 50 }); },
    saved(clean) { [0, 4, 7, 12, ...(clean ? [16, 19] : [])].forEach((n, i) => { tone(392 * 2 ** (n / 12), { t: 0.5 + i * 0.1, a: 0.02, d: 0.3, v: 0.07, type: 'sawtooth', lp: 1700 }); tone(196 * 2 ** (n / 12), { t: 0.5 + i * 0.1, a: 0.02, d: 0.3, v: 0.05, type: 'square', lp: 900 }); }); },
    lost() { [7, 5, 4, 0].forEach((n, i) => tone(196 * 2 ** (n / 12), { t: 0.15 + i * 0.27, a: 0.04, d: i === 3 ? 1.1 : 0.3, v: 0.1, type: 'sawtooth', lp: 900, shake: 0.015 })); tone(520, { t: 0.7, a: 0.5, d: 1.3, v: 0.04, to: 1150, echo: 1.4, shake: 0.02 }); },
    talk(high, n) { const b = high ? 265 : 128; for (let i = 0; i < n; i++) { const f = b * (0.88 + R() * 0.35); tone(f, { t: i * 0.15 + R() * 0.03, a: 0.02, d: 0.1, v: 0.055, to: f * (0.85 + R() * 0.25), type: 'sawtooth', lp: 800 + R() * 900, echo: 0.15 }); } },
    shush() { hiss(4800, { a: 0.05, d: 0.45, v: 0.2, q: 0.8, echo: 0.2 }); },
    pinch() { for (const t of [0, 0.11]) { hiss(3200, { t, d: 0.03, v: 0.3, q: 3 }); tone(900, { t, d: 0.03, v: 0.1, type: 'square' }); } },
    beat() { tone(66, { d: 0.14, v: 0.45, to: 42, echo: 0.1 }); tone(60, { t: 0.19, d: 0.14, v: 0.3, to: 38, echo: 0.1 }); },
    life() { bell(784, 0.3, 0.08, 0); bell(988, 0.5, 0.08, 0); },
    end() { for (let i = 0; i < 3; i++) bell(311, 0.3 + i * 0.95, 0.14, 0); },
  };
}
