/* The workshop, made on the spot: a furnace rumbling, breath in the pipe, and glass that rings */
export function GlassSound(get, off) {
  let ac = null, out, wet, nb, bed = null;
  const R = Math.random;
  function ready(quiet) {
    const a = get(); if (!a) return false;
    if (ac !== a) {
      ac = a; out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination);
      wet = ac.createGain(); wet.gain.value = 0.5; const c = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate);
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
  const bell = (f, t, v, pan) => { for (const [k, a, d] of [[1, 1, 1.5], [2.01, 0.5, 1], [2.99, 0.32, 0.6], [4.2, 0.18, 0.35]]) tone(f * k, { t, d, v: v * a, pan, echo: 0.7 }); };
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  let breath = null, hum = null;
  return {
    start() {
      if (bed || !ready(true)) return;
      bed = ac.createGain(); bed.gain.value = 0.0001; bed.connect(out);
      const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); n.buffer = nb; n.loop = true; b.type = 'lowpass'; b.frequency.value = 130; g.gain.value = 0.3; l.frequency.value = 0.23; lg.gain.value = 0.08; l.connect(lg).connect(g.gain); n.connect(b).connect(g).connect(bed); n.start(); l.start();
      const bn = ac.createBufferSource(), bf = ac.createBiquadFilter(), bg = ac.createGain(); bn.buffer = nb; bn.loop = true; bf.type = 'bandpass'; bf.Q.value = 1.6; bg.gain.value = 0; bn.connect(bf).connect(bg).connect(bed); bn.start(0, 1); breath = { bf, bg };
      const o = ac.createOscillator(), hg = ac.createGain(); o.type = 'sine'; hg.gain.value = 0; o.connect(hg).connect(bed); o.start(); hum = { o, hg };
      this.mute();
    },
    mute() { if (bed) bed.gain.setTargetAtTime(off() ? 0.0001 : 1, ac.currentTime, 0.1); },
    /* p: how hard, r: how wide the glass is there (wider rings lower), strain: how close it is to bursting */
    blow(p, r, strain) {
      if (!breath) return; const t = ac.currentTime;
      breath.bg.gain.setTargetAtTime(p * 0.34, t, 0.05); breath.bf.frequency.setTargetAtTime(420 + p * 900 + strain * 900, t, 0.06);
      hum.hg.gain.setTargetAtTime(p * 0.035 + strain * 0.05, t, 0.06); hum.o.frequency.setTargetAtTime((150 - r * 70) * (1 + p * 0.5 + strain * 0.9), t, 0.06);
    },
    note(i) { bell(523 * 2 ** (NOTES[Math.min(i, NOTES.length - 1)] / 12), 0, 0.05, 0); },
    squeeze() { hiss(700 + R() * 300, { d: 0.14, v: 0.05, q: 0.8, lp: 900 }); },
    tick() { tone(2600 + R() * 1800, { d: 0.04, v: 0.03, echo: 0.9 }); },
    gather() { hiss(300, { d: 0.5, v: 0.3, to: 900, q: 0.6 }); tone(95, { d: 0.4, v: 0.25, to: 60 }); },
    crack() { hiss(5200, { d: 0.05, v: 0.3, q: 2 }); tone(3100, { d: 0.25, v: 0.09 }); tone(4370, { t: 0.02, d: 0.4, v: 0.06 }); },
    good(m) { const n = m > 0.96 ? 6 : m > 0.9 ? 5 : m > 0.82 ? 4 : 3; for (let i = 0; i < n; i++) bell(392 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12), i * 0.11, 0.1, 0); },
    bad() { tone(294, { d: 0.35, v: 0.14, to: 262, type: 'triangle' }); tone(220, { t: 0.22, d: 0.6, v: 0.14, to: 185, type: 'triangle' }); },
    burst() { hiss(1800, { d: 0.35, v: 0.7, q: 0.5, to: 500 }); tone(120, { d: 0.3, v: 0.5, to: 45 }); for (let i = 0; i < 22; i++) tone(1700 + R() * 4200, { t: 0.05 + R() * R() * 1.1, d: 0.1 + R() * 0.3, v: 0.05, pan: R() * 1.6 - 0.8, echo: 0.8 }); },
    drop() { hiss(260, { d: 0.5, v: 0.5, q: 0.6, to: 90 }); tone(90, { d: 0.35, v: 0.5, to: 38 }); hiss(6000, { t: 0.15, a: 0.1, d: 1.1, v: 0.07, type: 'highpass' }); },
    end() { [7, 4, 0].forEach((n, i) => bell(262 * 2 ** (n / 12), i * 0.3, 0.1, 0)); },
  };
}
