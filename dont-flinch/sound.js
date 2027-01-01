/* sound.js: the big top, made on the spot */
function TentSound(get, off) {
  let ac = null, out, nb, bed = null, hum = null; const R = Math.random;
  function ready(quiet) {
    const a = get(); if (!a) return false;
    if (ac !== a) {
      ac = a; out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
      nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    return quiet || !off();
  }
  const env = (v, t, a, d) => { const g = ac.createGain(), s = ac.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + a + d); g.connect(out); return g; };
  function tone(f, { t = 0, a = 0.005, d = 0.3, v = 0.2, type = 'sine', to, lp } = {}) {
    if (!ready()) return;
    const o = ac.createOscillator(), g = env(v, t, a, d), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + a + d);
    let n = o; if (lp) { n = ac.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = lp; o.connect(n); }
    n.connect(g); o.start(s); o.stop(s + a + d + 0.05);
  }
  function hiss(f, { t = 0, a = 0.004, d = 0.2, v = 0.3, to, q = 1, type = 'bandpass' } = {}) {
    if (!ready()) return;
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(v, t, a, d), s = ac.currentTime + t; n.buffer = nb; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + a + d);
    n.connect(b).connect(g); n.start(s, R()); n.stop(s + a + d + 0.05);
  }
  const claps = (n, v, len) => { for (let i = 0; i < n; i++) hiss(1100 + R() * 1200, { t: 0.1 + R() * len, d: 0.05, v: v * (0.5 + R()), q: 1.6 }); };
  const voices = (from, to, d, v, t = 0) => { for (let i = 0; i < 6; i++) { const k = 0.75 + R() * 0.7; tone(from * k, { t: t + R() * 0.12, a: 0.12, d: d * (0.8 + R() * 0.4), v, to: to * k, type: 'sawtooth', lp: 900 }); } };
  return {
    start() {
      if (bed || !ready(true)) return;
      bed = ac.createGain(); bed.gain.value = 0; bed.connect(out);
      for (const [f, q, v] of [[420, 0.8, 0.05], [850, 1.4, 0.025]]) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); n.buffer = nb; n.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; l.frequency.value = 0.23 + R() * 0.2; lg.gain.value = v * 0.4; l.connect(lg).connect(g.gain); n.connect(b).connect(g).connect(bed); n.start(); l.start(); }
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 220; g.gain.value = 0; o.connect(g).connect(out); o.start();
      const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'square'; o2.frequency.value = 70; g2.gain.value = 0; o2.connect(g2).connect(out); o2.start(); hum = { o, g, g2 };
      this.mute();
    },
    mute() { bed?.gain.setTargetAtTime(off() ? 0 : 1, ac.currentTime, 0.2); if (off()) this.hum(null); },
    /* The blindfold's guide: higher and louder as a throw would land closer, a buzz where it would hit. null stops it */
    hum(m) {
      if (!hum) return; const now = ac.currentTime, on = m && !off(), hit = on && m.all < 0;
      const near = on ? Math.max(0, 1 - Math.max(0, m.part) / 60) : 0;
      if (on) hum.o.frequency.setTargetAtTime(180 * 2 ** (near * near * 2.6), now, 0.012);
      hum.g.gain.setTargetAtTime(on && !hit ? 0.03 + 0.2 * near * near : 0, now, 0.012); hum.g2.gain.setTargetAtTime(hit ? 0.09 : 0, now, 0.012);
    },
    whoosh() { hiss(700, { a: 0.05, d: 0.24, v: 0.3, to: 2600, q: 1.5 }); },
    thunk() { tone(170, { d: 0.13, v: 0.55, to: 62 }); hiss(1900, { d: 0.05, v: 0.4 }); for (let i = 0; i < 4; i++) tone(340 - i * 14, { t: 0.03 + i * 0.045, d: 0.05, v: 0.07 / (i + 1), type: 'triangle' }); },
    clank() { for (const f of [1240, 1870, 2630]) tone(f, { d: 0.35, v: 0.07, type: 'triangle' }); },
    ouch() { tone(420, { d: 0.12, v: 0.4, to: 130, type: 'triangle' }); tone(700, { t: 0.08, a: 0.03, d: 0.34, v: 0.14, to: 330, type: 'sawtooth', lp: 1500 }); voices(330, 250, 0.7, 0.03, 0.12); },
    snip() { hiss(5200, { t: 0.02, d: 0.05, v: 0.25, type: 'highpass' }); hiss(6000, { t: 0.1, d: 0.05, v: 0.2, type: 'highpass' }); },
    cheer(k) { hiss(1000, { a: 0.18, d: 0.5 + k, v: 0.16 * k, q: 0.6 }); claps(Math.round(14 + 34 * k), 0.1, 0.5 + k); if (k > 0.8) { voices(300, 470, 0.7, 0.03); tone(1500, { t: 0.2, a: 0.05, d: 0.25, v: 0.05, to: 2500 }); } },
    yawn() { voices(260, 130, 0.9, 0.018); },
    boo() { voices(190, 150, 1.4, 0.05); },
    fanfare() { [[392, 0], [392, 0.13], [392, 0.26], [523, 0.39], [659, 0.6]].forEach(([f, t], i) => { for (const k of [1, 1.5]) tone(f * k, { t, a: 0.015, d: i === 4 ? 0.7 : 0.11, v: 0.09, type: 'sawtooth', lp: 1900 }); }); },
    drums() { for (let i = 0; i < 22; i++) hiss(260, { t: i * 0.05, d: 0.05, v: 0.08 + i * 0.01, q: 0.8 }); hiss(4500, { t: 1.12, d: 0.7, v: 0.16, type: 'highpass' }); },
    sad() { [392, 370, 349, 330].forEach((f, i) => tone(f / 2, { t: 0.3 + i * 0.32, a: 0.03, d: i === 3 ? 1.1 : 0.26, v: 0.16, to: i === 3 ? 140 : undefined, type: 'sawtooth', lp: 1000 })); },
  };
}
