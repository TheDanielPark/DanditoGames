/* Every sound, made on the spot: the place, your steps, the camera, and the animal */
const AIR = { goose: [500, 0.05, 'birds'], moose: [420, 0.08, 'birds'], bear: [1100, 0.13, 'birds'], croc: [300, 0.05, 'bugs'], tiger: [650, 0.06, 'bugs'], polar: [330, 0.2, ''], bigfoot: [350, 0.07, 'birds'], nessie: [480, 0.14, ''], mothman: [240, 0.07, 'bugs'], dragon: [110, 0.34, ''] };
/* how each one sounds: pitch, where it slides to, roughness, length */
const VOICE = { goose: [330, 250, 0.1, 0.28], moose: [115, 88, 0.05, 1.2], bear: [92, 62, 0.16, 1.2], croc: [58, 40, 0.2, 1.1], tiger: [120, 66, 0.18, 1.1], polar: [84, 55, 0.16, 1.2], bigfoot: [150, 84, 0.12, 1.3], nessie: [190, 92, 0.05, 1.7], mothman: [900, 420, 0.16, 0.9], dragon: [62, 34, 0.2, 1.9] };
export function FieldSound(get, off) {
  let ac = null, out, wet, nb, bed = null, bedG, bf, lively = '', next = 0, kind = 'goose';
  const R = Math.random;
  function ready(quiet) {
    const a = get(); if (!a) return false;
    if (ac !== a) {
      ac = a; out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination);
      wet = ac.createGain(); wet.gain.value = 0.35; const c = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate);
      for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3; }
      c.buffer = ir; wet.connect(c).connect(out); nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    return quiet || !off();
  }
  const route = (g, echo, pan) => { let n = g; if (pan && ac.createStereoPanner) { n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(n); } n.connect(out); const w = ac.createGain(); w.gain.value = echo; n.connect(w).connect(wet); };
  const env = (v, t, a, d) => { const g = ac.createGain(), s = ac.currentTime + t; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + a + d); return g; };
  function tone(f, { t = 0, a = 0.005, d = 0.3, v = 0.2, type = 'sine', to, echo = 0.4, lp, pan = 0, shake = 0, rate = 27 } = {}) {
    if (!ready()) return; const o = ac.createOscillator(), g = env(v, t, a, d), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + a + d);
    if (shake) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rate; lg.gain.value = f * shake; l.connect(lg).connect(o.frequency); l.start(s); l.stop(s + a + d); }
    let n = o; if (lp) { n = ac.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = lp; o.connect(n); } n.connect(g); route(g, echo, pan); o.start(s); o.stop(s + a + d + 0.05);
  }
  function hiss(f, { t = 0, a = 0.004, d = 0.2, v = 0.3, to, q = 1, type = 'bandpass', echo = 0.3, pan = 0 } = {}) {
    if (!ready()) return; const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(v, t, a, d), s = ac.currentTime + t; n.buffer = nb; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + a + d);
    n.connect(b).connect(g); route(g, echo, pan); n.start(s, R() * 2); n.stop(s + a + d + 0.05);
  }
  const voice = (v, t = 0) => { const [f, to, rough, d] = VOICE[kind]; for (const [k, a] of [[1, 0.3], [1.5, 0.16], [2.02, 0.14], [3.1, 0.07]]) tone(f * k, { t, a: d * 0.12, d, v: a * v, to: to * k, type: 'sawtooth', lp: Math.max(500, f * 7), shake: rough, echo: 0.7 }); hiss(f * 5, { t, a: d * 0.12, d, v: 0.28 * v, q: 0.8, to: to * 4, echo: 0.6 }); if (kind === 'goose') for (const k of [0.3, 0.55]) tone(f * 1.05, { t: t + k, d: 0.18, v: 0.24 * v, to, type: 'sawtooth', lp: 2200, shake: 0.08 }); };
  return {
    place(id) { kind = id; const [f, v, l] = AIR[id]; lively = l; if (!ready(true)) return; if (!bed) { bed = ac.createBufferSource(); bed.buffer = nb; bed.loop = true; bf = ac.createBiquadFilter(); bf.type = 'lowpass'; bedG = ac.createGain(); bedG.gain.value = 0.0001; bed.connect(bf).connect(bedG).connect(out); bed.start(); } bf.frequency.setTargetAtTime(f, ac.currentTime, 0.3); this.level = v; this.mute(); },
    level: 0.1, mute() { if (bedG) bedG.gain.setTargetAtTime(off() ? 0.0001 : this.level, ac.currentTime, 0.3); },
    /* birds and insects now and then; they stop when the animal is nervous */
    life(dt, alarm) { if (!ac || off() || alarm > 0.3 || (next -= dt) > 0) return; next = 1.2 + R() * 3.5; const pan = R() * 1.6 - 0.8; if (lively === 'birds') { const f = 2200 + R() * 1800; for (let i = 0; i < 2 + R() * 3; i++) tone(f * (1 + R() * 0.2), { t: i * 0.13, a: 0.02, d: 0.09, v: 0.018, to: f * 0.75, pan }); } else if (lively === 'bugs') for (let i = 0; i < 7; i++) tone(4300, { t: i * 0.05, a: 0.01, d: 0.025, v: 0.01, pan }); },
    step(v) { hiss(260, { d: 0.09, v: 0.06 + v * 0.07, q: 0.7, to: 120, echo: 0.05 }); },
    crunch(v, shard) { for (let i = 0; i < 5; i++) hiss((shard ? 3800 : 1900) + R() * 2200, { t: i * 0.022 + R() * 0.02, d: 0.035, v: 0.1 + v * 0.16, q: 2.2, echo: 0.2 }); },
    tell() { hiss(700, { a: 0.03, d: 0.16, v: 0.13, q: 1.4, to: 320 }); hiss(620, { t: 0.2, a: 0.02, d: 0.13, v: 0.09, q: 1.4, to: 300 }); },
    look() { tone(196, { a: 0.02, d: 0.5, v: 0.06, type: 'triangle' }); tone(208, { a: 0.02, d: 0.5, v: 0.06, type: 'triangle' }); },
    act() { voice(0.55); }, warn() { voice(0.45); tone(70, { a: 0.02, d: 0.6, v: 0.2, to: 50 }); }, roar() { voice(1); tone(52, { a: 0.05, d: 1.4, v: 0.4, to: 30 }); },
    beat(v) { tone(58, { d: 0.11, v: 0.34 * v, to: 40, echo: 0.05 }); tone(52, { t: 0.17, d: 0.13, v: 0.26 * v, to: 36, echo: 0.05 }); },
    click() { hiss(3200, { d: 0.028, v: 0.4, q: 1.2, echo: 0.1 }); hiss(1700, { t: 0.055, d: 0.04, v: 0.34, q: 1.5, echo: 0.1 }); tone(340, { t: 0.13, a: 0.02, d: 0.34, v: 0.035, to: 540, type: 'sawtooth', lp: 1200, echo: 0.1 }); },
    good(n) { for (let i = 0; i < n; i++) tone([784, 988, 1175, 1568][i], { t: 0.05 + i * 0.09, d: 0.4, v: 0.06, type: 'triangle' }); },
    bank() { [392, 523, 659, 784].forEach((f, i) => tone(f, { t: i * 0.08, d: 0.6, v: 0.09, type: 'triangle' })); },
    wind() { hiss(500, { a: 0.5, d: 1.3, v: 0.16, q: 0.7, to: 900 }); }, empty() { hiss(2400, { d: 0.02, v: 0.14, q: 2 }); },
    end() { hiss(200, { d: 0.5, v: 0.8, q: 0.5, to: 60, type: 'lowpass' }); tone(60, { d: 0.9, v: 0.5, to: 28 }); hiss(3000, { t: 0.1, d: 0.03, v: 0.3 }); },
  };
}
