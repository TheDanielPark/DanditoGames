/* The storm, made on the spot: sea, wind and rain underneath, everything else on top with a little echo off the cliffs */
export function StormSound(get, off) {
  let ac = null, out, wet, nb, bed = null, dread = null;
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
      loop(260, 0.5, 0.26, 'lowpass', 0.11, 90, 0.45); loop(900, 0.6, 0.05, 'bandpass', 0.17, 300, 0.7); loop(430, 6, 0.05, 'bandpass', 0.07, 170, 0.6); loop(5200, 0.4, 0.016, 'highpass', 0.05, 300, 0.2);
      dread = ac.createGain(); dread.gain.value = 0; dread.connect(out);
      for (const f of [36.7, 38.2, 55.4]) { const o = ac.createOscillator(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 170; o.connect(b).connect(dread); o.start(); }
      this.mute();
    },
    mute() { if (bed) bed.gain.setTargetAtTime(off() ? 0.0001 : 1, ac.currentTime, off() ? 0.1 : 0.8); if (off()) this.dread(0); },
    dread(v) { if (dread) dread.gain.setTargetAtTime(off() ? 0 : v * 0.16, ac.currentTime, 0.4); },
    thunder() { const t = 0.5 + R() * 0.9; hiss(900, { t, a: 0.02, d: 0.6, v: 0.24, q: 0.4, to: 160, type: 'lowpass' }); hiss(140, { t, a: 0.15, d: 3.4, v: 0.6, q: 0.4, to: 45, type: 'lowpass', echo: 0.8 }); },
    horn() { for (const [f, v] of [[92.5, 0.3], [93.4, 0.24], [138.6, 0.12], [185, 0.09]]) { tone(f, { a: 0.09, d: 1.5, v, type: 'sawtooth', lp: 620, echo: 1.1 }); tone(f * 0.79, { t: 1.05, a: 0.1, d: 2, v: v * 0.95, type: 'sawtooth', lp: 520, echo: 1.1 }); } },
    home(kind, pan) { const n = kind === 'liner' ? 4 : kind === 'ferry' ? 3 : 2; for (let i = 0; i < n; i++) bell(kind === 'liner' ? 523 : kind === 'ferry' ? 622 : 784, i * 0.17, 0.09, pan); },
    found(pan) { tone(660, { d: 0.22, v: 0.045, pan, type: 'triangle' }); tone(990, { t: 0.06, d: 0.3, v: 0.04, pan, type: 'triangle' }); },
    lost(pan) { tone(300, { d: 0.22, v: 0.06, to: 210, pan, type: 'triangle' }); tone(230, { t: 0.18, d: 0.3, v: 0.06, to: 160, pan, type: 'triangle' }); },
    wreck(pan) { hiss(420, { d: 0.5, v: 0.75, q: 0.5, to: 120, pan }); tone(78, { d: 0.6, v: 0.6, to: 30, pan }); for (let i = 0; i < 9; i++) hiss(900 + R() * 1400, { t: 0.08 + R() * 0.7, d: 0.05 + R() * 0.09, v: 0.24 * (1 - i / 12), q: 4, pan }); hiss(500, { t: 0.5, a: 0.4, d: 1.6, v: 0.18, q: 0.6, pan }); },
    eaten(pan) { this.wreck(pan); this.groan(1.2, pan); },
    groan(v = 0.6, pan = 0) { for (const [f, k] of [[58, 0.3], [87, 0.18], [131, 0.09], [205, 0.05]]) tone(f, { a: 0.5, d: 2.1, v: k * v, to: f * 0.52, type: 'sawtooth', lp: 480, echo: 1.2, pan, shake: 0.035 }); hiss(210, { a: 0.4, d: 1.8, v: 0.22 * v, q: 3, to: 90, echo: 1, pan }); },
    ghost(pan) { for (const [f, t] of [[587, 0], [622, 0.12], [440, 0.5]]) tone(f, { t, a: 0.35, d: 1.5, v: 0.03, to: f * 0.94, echo: 1.6, pan, shake: 0.012 }); },
    lampOut() { hiss(3000, { d: 0.12, v: 0.16, q: 1.2 }); tone(420, { d: 0.35, v: 0.1, to: 110, type: 'triangle' }); },
    dawn() { [0, 4, 7, 11, 14].forEach((n, i) => tone(196 * 2 ** (n / 12), { t: i * 0.16, a: 0.5, d: 2.6, v: 0.05, type: 'triangle', echo: 1 })); for (let i = 0; i < 4; i++) tone(1900 + R() * 500, { t: 1 + i * 0.33 + R() * 0.1, a: 0.03, d: 0.16, v: 0.02, to: 1300, pan: R() - 0.5 }); },
    end() { this.groan(1.3); tone(55, { t: 0.2, a: 0.3, d: 3, v: 0.5, to: 27 }); [0, 1, 6].forEach((n) => tone(147 * 2 ** (n / 12), { t: 0.5, a: 0.8, d: 3, v: 0.05, type: 'sawtooth', lp: 900, echo: 1.2 })); },
    ready() { bell(988, 0, 0.05, 0); },
  };
}
