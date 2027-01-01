/* Everything is made on the spot: birds, paws, barks, a squeaky cart and a soft walking tune */
export function WalkSound(get, off) {
  let ac = null, out, nb, tune = null, next = 0, beat = 0; const R = Math.random;
  function ready() {
    const a = get(); if (!a) return false;
    if (ac !== a) { ac = a; out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
    return !off();
  }
  const route = (g, pan) => { if (!pan) return g.connect(out); const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(out); };
  const env = (v, s, a, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + a + d); return g; };
  function tone(f, { t = 0, a = 0.005, d = 0.2, v = 0.15, type = 'sine', to, lp, pan = 0 } = {}) {
    if (!ready()) return; const s = ac.currentTime + t, o = ac.createOscillator(), g = env(v, s, a, d); o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + a + d);
    let n = o; if (lp) { n = ac.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = lp; o.connect(n); } n.connect(g); route(g, pan); o.start(s); o.stop(s + a + d + 0.05);
  }
  function hiss(f, { t = 0, a = 0.004, d = 0.1, v = 0.2, to, q = 1, type = 'bandpass', pan = 0 } = {}) {
    if (!ready()) return; const s = ac.currentTime + t, n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(v, s, a, d); n.buffer = nb; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + a + d); n.connect(b).connect(g); route(g, pan); n.start(s, R()); n.stop(s + a + d + 0.05);
  }
  /* size: 1 a big low bark, 2.4 a small sharp one */
  function bark(size = 1.5, pan = 0, v = 0.2, t = 0) { const f = 190 * size; tone(f * 1.1, { t, a: 0.012, d: 0.1, v, type: 'sawtooth', to: f * 0.6, lp: 900 + 500 * size, pan }); tone(f * 1.9, { t, a: 0.01, d: 0.07, v: v * 0.3, type: 'triangle', to: f, pan }); hiss(700 * size, { t, d: 0.07, v: v * 0.5, q: 1.5, pan }); }
  const SIZE = { sydney: 1.35, biscuit: 1.6, pickle: 2, moose: 0.8, turbo: 2.3, duchess: 2.1, noodle: 1.2 };
  const CHORDS = [[0, 4, 7, 9], [5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 9, 12]], LEADS = [[12, 0, 16, 19, 0, 16, 0, 14], [17, 0, 21, 0, 19, 17, 0, 0], [14, 0, 19, 0, 23, 0, 19, 16], [16, 0, 12, 0, 0, 0, 0, 0]];
  return {
    /* call often while walking; speed also hurries the tune */
    tune(speed) {
      if (!ready()) { next = 0; return; } const now = ac.currentTime; if (next < now) next = now + 0.05; const step = 0.235 / (0.85 + speed * 0.075);
      while (next < now + 0.12) {
        const bar = Math.floor(beat / 8) % 4, i = beat % 8, t = next - now, c = CHORDS[bar], n = (k) => 196 * 2 ** (k / 12);
        if (i % 4 === 0) tone(n(c[0] - 12 + (i ? 7 : 0)), { t, d: 0.22, v: 0.085, type: 'triangle' }); if (i % 4 === 2) for (const k of c.slice(1)) tone(n(k), { t, d: 0.09, v: 0.018, type: 'triangle' });
        const l = LEADS[bar][i]; if (l && beat % 64 < 40) tone(n(l + 12), { t, a: 0.02, d: 0.16, v: 0.026 }); if (i % 2) hiss(6500, { t, d: 0.025, v: 0.014, type: 'highpass' }); beat++; next += step;
      }
    },
    bird() { const p = R() * 1.6 - 0.8, f = 2400 + R() * 1400; for (let i = 0, n = 2 + Math.floor(R() * 4); i < n; i++) tone(f * (1 + R() * 0.15), { t: i * 0.11, a: 0.02, d: 0.06, v: 0.018, to: f * 1.25, pan: p }); },
    want(id, pan) { bark(SIZE[id], pan, 0.13); if (SIZE[id] > 1.5) bark(SIZE[id] * 1.05, pan, 0.11, 0.17); },
    treat() { for (const [i, n] of [12, 19].entries()) tone(523 * 2 ** (n / 12), { t: i * 0.07, d: 0.14, v: 0.08, type: 'triangle' }); hiss(3200, { t: 0.05, d: 0.04, v: 0.1 }); },
    empty() { tone(240, { d: 0.1, v: 0.14, type: 'triangle', to: 200 }); tone(190, { t: 0.12, d: 0.16, v: 0.14, type: 'triangle', to: 150 }); },
    loose() { tone(392, { d: 0.1, v: 0.07, type: 'triangle' }); tone(587, { t: 0.08, d: 0.16, v: 0.07, type: 'triangle' }); },
    call() { tone(1500, { a: 0.02, d: 0.09, v: 0.1, to: 2100 }); tone(1900, { t: 0.13, a: 0.02, d: 0.13, v: 0.1, to: 2500 }); },
    good(free) { for (const [i, n] of (free ? [0, 4, 7, 12] : [7, 12]).entries()) tone(523 * 2 ** (n / 12), { t: i * 0.06, d: 0.16, v: 0.07, type: 'triangle' }); },
    wrap(pan) { hiss(1800, { d: 0.09, v: 0.16, to: 500, pan }); tone(210, { d: 0.16, v: 0.16, to: 130, type: 'triangle', pan }); },
    knot(pan) { tone(330, { d: 0.1, v: 0.11, to: 280, type: 'square', lp: 1200, pan }); tone(247, { t: 0.11, d: 0.16, v: 0.11, to: 200, type: 'square', lp: 1000, pan }); },
    strain(pan) { for (let i = 0; i < 3; i++) tone(620 + i * 90, { t: i * 0.1, d: 0.07, v: 0.08, type: 'sawtooth', lp: 1700, pan }); },
    squirrel(pan) { for (let i = 0; i < 5; i++) tone(3100 + R() * 700, { t: i * 0.06, d: 0.03, v: 0.035, type: 'square', lp: 5000, pan }); },
    cat(pan) { tone(640, { a: 0.09, d: 0.4, v: 0.1, type: 'sawtooth', lp: 1700, to: 430, pan }); tone(960, { a: 0.07, d: 0.3, v: 0.05, to: 660, pan }); },
    skater(pan) { hiss(420, { a: 0.7, d: 1.5, v: 0.3, q: 0.8, pan }); for (let i = 0; i < 2; i++) tone(880, { t: i * 0.2, d: 0.1, v: 0.09, type: 'square', lp: 2200 }); },
    crash(pan) { hiss(900, { d: 0.3, v: 0.45, to: 200, q: 0.6, pan }); tone(140, { d: 0.25, v: 0.3, to: 60, pan }); for (let i = 0; i < 4; i++) tone(500 + R() * 400, { t: 0.15 + i * 0.09, d: 0.04, v: 0.08, type: 'triangle', pan }); },
    hey(pan) { tone(300, { a: 0.03, d: 0.13, v: 0.13, type: 'sawtooth', to: 390, lp: 1300, pan }); tone(380, { t: 0.15, a: 0.03, d: 0.2, v: 0.13, type: 'sawtooth', to: 270, lp: 1100, pan }); },
    bump() { tone(120, { d: 0.12, v: 0.25, to: 70 }); hiss(500, { d: 0.05, v: 0.2 }); },
    sit(pan) { tone(300, { a: 0.1, d: 0.5, v: 0.06, type: 'sawtooth', to: 170, lp: 700, pan }); },
    join(id) { this.good(true); bark(SIZE[id], -0.6, 0.15, 0.4); },
    bell() { [0, 7, 12].forEach((n, i) => tone(784 * 2 ** (n / 12), { t: i * 0.08, d: 0.35, v: 0.05 })); },
    snap(id) { hiss(2600, { d: 0.07, v: 0.6, to: 700, q: 0.7 }); tone(900, { d: 0.3, v: 0.16, to: 110, type: 'triangle' }); for (let i = 0; i < 4; i++) bark(SIZE[id], 0, 0.15 - i * 0.03, 0.4 + i * 0.24); [7, 4, 0].forEach((n, i) => tone(262 * 2 ** (n / 12), { t: 1 + i * 0.22, d: 0.35, v: 0.08, type: 'triangle' })); },
  };
}
