/* The night on the lake, made on the spot: wind underneath, and ice that sings, creaks and breaks with a long echo off the hills */
export function IceSound(get, off) {
  let ac = null, out, wet, nb, bed = null, dread = null, rumble = null, gale = null;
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
  /* The falling "pew" a frozen lake makes when it moves */
  const sing = (v, pan, f = 1400) => { tone(f * (0.8 + R() * 0.5), { a: 0.002, d: 0.5 + R() * 0.5, v, to: 130 + R() * 90, echo: 1.5, pan }); tone(f * 1.7, { a: 0.001, d: 0.16, v: v * 0.5, to: 300, echo: 1.5, pan }); };
  const snap = (v, pan, t = 0) => { hiss(2600 + R() * 2600, { t, a: 0.001, d: 0.035 + R() * 0.04, v, q: 1.6, pan, echo: 0.8 }); hiss(700, { t, a: 0.001, d: 0.06, v: v * 0.8, q: 1.2, pan }); };
  return {
    start() {
      if (bed || !ready(true)) return;
      bed = ac.createGain(); bed.gain.value = 0.0001; bed.connect(out);
      loop(240, 0.6, 0.1, 'lowpass', 0.09, 80, 0.5); loop(620, 5, 0.03, 'bandpass', 0.06, 240, 0.7); loop(1150, 8, 0.01, 'bandpass', 0.045, 350, 0.8);
      const noisy = (f, q, type) => { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; n.connect(b).connect(g).connect(out); n.start(0, R() * 2); return g; };
      rumble = noisy(95, 0.8, 'lowpass'); gale = noisy(760, 0.8, 'bandpass');
      dread = ac.createGain(); dread.gain.value = 0; dread.connect(out);
      for (const f of [41.2, 43.7, 61.7]) { const o = ac.createOscillator(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 180; o.connect(b).connect(dread); o.start(); }
      this.mute();
    },
    mute() { if (bed) bed.gain.setTargetAtTime(off() ? 0.0001 : 1, ac.currentTime, off() ? 0.1 : 0.8); if (off()) this.air(0, 0, 0); },
    /* how close the break-up is, how near the hand is, how hard it blows: each 0 to 1 */
    air(near, fear, storm) { if (!dread) return; const q = off() ? 0 : 1, t = ac.currentTime; rumble.gain.setTargetAtTime(q * near * near * 0.9, t, 0.3); dread.gain.setTargetAtTime(q * fear * 0.17, t, 0.3); gale.gain.setTargetAtTime(q * storm * 0.14, t, 1); },
    step(run, land, snow) { const v = run ? 1.5 : 1; if (land || snow) { hiss(1500 + R() * 500, { a: 0.02, d: 0.1, v: 0.1 * v, q: 0.8, echo: 0.1 }); hiss(3800, { t: 0.03, a: 0.01, d: 0.07, v: 0.04 * v, q: 1, echo: 0.1 }); } else { hiss(900 + R() * 400, { a: 0.003, d: 0.05, v: 0.11 * v, q: 1.5, echo: 0.5 }); tone(150 + R() * 30, { d: 0.07, v: 0.09 * v, to: 80, echo: 0.6 }); } },
    creak(v = 1) { const f = 240 + R() * 160; for (let i = 0; i < 6; i++) tone(f * (1 + i * 0.05 + R() * 0.05), { t: i * 0.035 + R() * 0.02, a: 0.003, d: 0.05, v: 0.07 * v, type: 'sawtooth', lp: 1500, echo: 0.9 }); snap(0.14 * v, 0, 0.12); },
    give() { for (let i = 0; i < 7; i++) snap(0.34, R() - 0.5, i * 0.045 + R() * 0.02); tone(190, { d: 0.35, v: 0.24, to: 70, type: 'triangle' }); },
    sing(v, pan) { sing(v, pan); },
    shatter(v, pan) { snap(0.3 * v, pan); snap(0.22 * v, pan, 0.05); tone(110, { d: 0.22, v: 0.24 * v, to: 46, pan }); hiss(420, { t: 0.1, a: 0.05, d: 0.5, v: 0.14 * v, q: 0.7, pan }); },
    plunge() { hiss(700, { a: 0.01, d: 0.6, v: 0.7, q: 0.5, to: 200 }); hiss(300, { t: 0.1, a: 0.1, d: 1.1, v: 0.4, q: 0.6, to: 90 }); tone(90, { d: 0.5, v: 0.5, to: 35 }); for (let i = 0; i < 9; i++) tone(260 + R() * 420, { t: 0.35 + i * 0.09 + R() * 0.05, a: 0.01, d: 0.07, v: 0.05, to: 700 + R() * 500 }); },
    out() { hiss(1300, { a: 0.1, d: 0.4, v: 0.16, q: 0.7 }); hiss(1100, { t: 0.35, a: 0.16, d: 0.35, v: 0.07, q: 2.5, echo: 0.1 }); hiss(800, { t: 0.95, a: 0.2, d: 0.4, v: 0.06, q: 2.5, echo: 0.1 }); },
    knock(n, pan) { for (const [f, v] of [[92, 0.75], [178, 0.28], [61, 0.5]]) tone(f, { a: 0.002, d: 0.2, v: v * (0.8 + n * 0.12), to: f * 0.72, pan, echo: 1.3 }); hiss(420, { a: 0.001, d: 0.05, v: 0.4, q: 1.4, pan, echo: 1.2 }); },
    smash(pan) { for (let i = 0; i < 10; i++) snap(0.4, pan, i * 0.03 + R() * 0.02); hiss(380, { a: 0.005, d: 0.9, v: 0.85, q: 0.5, to: 90, pan }); tone(72, { d: 0.8, v: 0.75, to: 26, pan }); for (const [f, k] of [[66, 0.2], [99, 0.12], [157, 0.06]]) tone(f, { t: 0.15, a: 0.3, d: 1.5, v: k, to: f * 0.55, type: 'sawtooth', lp: 520, echo: 1.2, pan, shake: 0.04 }); },
    island() { [0, 7, 12, 16, 19].forEach((n, i) => tone(196 * 2 ** (n / 12), { t: i * 0.13, a: 0.03, d: 1.8, v: 0.065, type: 'triangle', echo: 1 })); for (let i = 0; i < 12; i++) snap(0.05, -0.3, 0.6 + R() * 2.4); },
    end() { tone(49, { t: 0.2, a: 0.3, d: 3.2, v: 0.5, to: 25 }); [0, 1, 6].forEach((n) => tone(131 * 2 ** (n / 12), { t: 0.5, a: 0.8, d: 3, v: 0.05, type: 'sawtooth', lp: 800, echo: 1.2 })); },
  };
}
