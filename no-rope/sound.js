/* No Rope: sound. Everything is made on the spot: hands on rock, falling stones, crows, wind and a drum that climbs along */
export function ClimbSound(get, off) {
  let ac = null, out, nb, next = 0, beat = 0, air = null; const R = Math.random;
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
  const n = (k) => 146.83 * 2 ** (k / 12), SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], BASS = [0, 0, -4, -2];
  let steps = 0;
  return {
    /* the wind never quite stops; it gets louder higher up and in a gust. Call often */
    wind(v) {
      if (!ready()) { if (air) air.g.gain.value = 0; return; }
      if (!air || air.ac !== ac) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = 420; b.Q.value = 0.9; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); air = { ac, b, g }; }
      air.g.gain.setTargetAtTime(v, ac.currentTime, 0.18); air.b.frequency.setTargetAtTime(320 + v * 2600 + Math.sin(ac.currentTime * 0.9) * 90, ac.currentTime, 0.3);
    },
    hushed() { if (air) air.g.gain.value = 0; next = 0; },
    /* drums and a low string; more of it the higher you are and the weaker the grip. Aiming slows the beat down with the world */
    tune(heat, weak, aim) {
      if (!ready()) { next = 0; return; } const now = ac.currentTime; if (next < now) next = now + 0.05; const step = (0.165 - heat * 0.007) * (aim ? 1.6 : 1);
      while (next < now + 0.14) {
        const i = beat % 16, bar = (beat >> 4) % 4, t = next - now, r = n(BASS[bar] - 12);
        if (i % 8 === 0) tone(110, { t, d: 0.17, v: 0.2, to: 48 }); if (i % 8 === 4 || (heat > 1 && i === 14)) { hiss(1500, { t, d: 0.07, v: 0.06 }); tone(210, { t, d: 0.06, v: 0.06, to: 150, type: 'triangle' }); }
        if (i % 2 === 0 || heat > 3) hiss(7000, { t, d: 0.025, v: i % 4 === 2 ? 0.022 : 0.011, type: 'highpass' });
        if ([0, 3, 6, 10, 12].includes(i)) tone(r, { t, d: 0.2, v: 0.085, type: 'sawtooth', lp: 420 }); if (heat > 2 && [2, 5, 9, 13].includes(i)) tone(r * 2, { t, d: 0.1, v: 0.03, type: 'square', lp: 900 });
        if (weak && i % 4 === 0) { tone(64, { t, d: 0.13, v: 0.34, to: 40 }); tone(58, { t: t + 0.13, d: 0.11, v: 0.22, to: 38 }); }
        beat++; next += step;
      }
    },
    /* every quick catch plays the next note, so a good climb makes a melody */
    take(kind, flow) { const k = SCALE[flow % SCALE.length] + (flow >= SCALE.length ? 12 : 0); hiss(900, { d: 0.05, v: 0.22, to: 400 }); tone(130, { d: 0.07, v: 0.16, to: 80 }); tone(n(Math.min(k, 30) + 12), { d: 0.26, v: 0.085, type: 'triangle' }); tone(n(Math.min(k, 30) + 24), { d: 0.14, v: 0.025 }); if (kind === 'lantern') tone(1400, { d: 0.3, v: 0.03 }); },
    home() { steps = 0; },
    leap(big) { hiss(450, { a: 0.05, d: 0.26, v: 0.24, to: 2100, q: 1.1 }); tone(210, { a: 0.02, d: 0.12, v: 0.08, type: 'triangle', to: 420 }); if (big) { tone(160, { d: 0.3, v: 0.2, type: 'triangle', to: 640 }); tone(320, { t: 0.05, d: 0.25, v: 0.07, to: 1200 }); } },
    dash() { hiss(1100, { a: 0.015, d: 0.22, v: 0.32, to: 3200, q: 0.9 }); tone(520, { a: 0.01, d: 0.13, v: 0.07, type: 'triangle', to: 1040 }); },
    ledge() { tone(95, { d: 0.14, v: 0.24, to: 60 }); hiss(300, { d: 0.12, v: 0.2 }); for (const [i, c] of [0, 7, 12, 16].entries()) tone(n(c + 12), { t: i * 0.07, d: 0.34, v: 0.06, type: 'triangle' }); },
    close() { hiss(1400, { a: 0.03, d: 0.16, v: 0.2, to: 500 }); tone(n(31), { d: 0.14, v: 0.05, type: 'triangle' }); },
    blaze() { hiss(300, { a: 0.1, d: 0.6, v: 0.36, to: 2600, q: 0.6 }); for (const [i, c] of [12, 19, 24, 31].entries()) tone(n(c + 12), { t: i * 0.05, d: 0.4, v: 0.08, type: 'triangle' }); },
    cool() { hiss(3000, { d: 0.4, v: 0.1, to: 500 }); },
    bump() { tone(110, { d: 0.09, v: 0.2, to: 60 }); hiss(500, { d: 0.06, v: 0.16 }); },
    gust(p) { hiss(350, { a: 0.5, d: 0.9, v: 0.28, to: 1100, q: 0.8, pan: p }); },
    bolt() { hiss(2500, { d: 0.12, v: 0.5, to: 700, q: 0.5 }); hiss(180, { t: 0.05, d: 1.1, v: 0.5, to: 60, q: 0.5 }); tone(70, { t: 0.04, d: 0.6, v: 0.35, to: 34 }); },
    rock(pan, kind) { if (kind === 'bolt') { for (let i = 0; i < 5; i++) tone(1700 + i * 130, { t: i * 0.07, d: 0.04, v: 0.04, type: 'square', lp: 3000, pan }); return; } if (kind === 'icicle') { for (let i = 0; i < 4; i++) tone(2300 - i * 200, { t: i * 0.06, d: 0.08, v: 0.05, pan }); return; } for (let i = 0; i < 5; i++) hiss(300, { t: i * 0.08, d: 0.1, v: 0.26, pan, q: 0.8 }); tone(90, { a: 0.03, d: 0.5, v: 0.24, to: 42, pan }); },
    bird(pan) { for (let i = 0; i < 3; i++) tone(740 + i * 60, { t: i * 0.16, a: 0.02, d: 0.12, v: 0.09, type: 'sawtooth', to: 620, lp: 2200, pan }); },
    hit(kind) { tone(150, { d: 0.2, v: 0.4, to: 48 }); hiss(600, { d: 0.17, v: 0.4, to: 160, q: 0.6 }); tone(330, { t: 0.05, a: 0.02, d: 0.16, v: 0.12, type: 'sawtooth', to: 200, lp: 1000 }); if (kind === 'icicle') for (let i = 0; i < 5; i++) tone(1800 + R() * 1800, { t: i * 0.035, d: 0.07, v: 0.04 }); },
    crack() { for (let i = 0; i < 4; i++) hiss(2100 + R() * 1400, { t: i * 0.06 + R() * 0.03, d: 0.02, v: 0.2, q: 2 }); },
    broke() { hiss(700, { d: 0.25, v: 0.35, to: 200, q: 0.6 }); for (let i = 0; i < 4; i++) tone(260 + R() * 200, { t: 0.08 + i * 0.07, d: 0.04, v: 0.06, type: 'triangle' }); },
    slip() { tone(620, { a: 0.02, d: 0.5, v: 0.1, to: 260 }); hiss(1600, { d: 0.16, v: 0.16, to: 500 }); },
    fall() { tone(900, { a: 0.03, d: 0.85, v: 0.12, to: 120 }); tone(90, { t: 0.95, d: 0.3, v: 0.4, to: 38 }); hiss(250, { t: 0.95, d: 0.3, v: 0.3 }); },
    zone() { for (const [i, c] of [0, 7, 12, 15, 19].entries()) tone(n(c), { t: i * 0.09, a: 0.02, d: 0.7, v: 0.06, type: 'triangle' }); },
    best() { for (const [i, c] of [12, 15, 19, 24, 27].entries()) tone(n(c + 12), { t: i * 0.08, d: 0.25, v: 0.07, type: 'triangle' }); },
    no() { tone(170, { d: 0.07, v: 0.07, type: 'triangle', to: 130 }); },
  };
}
