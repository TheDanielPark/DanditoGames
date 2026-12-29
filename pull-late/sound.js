/* Pull Late: every sound is made here, with no files. */
export function AirSound(ctx, quiet) {
  let on = null;
  const boot = () => {
    const c = ctx(); if (!c || on) return on; const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const out = c.createGain(); out.gain.value = 0.8; const lim = c.createDynamicsCompressor(); out.connect(lim).connect(c.destination);
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
    const wind = loop('bandpass', 500, 0.5), hiss = loop('highpass', 2600, 0.3), roar = loop('lowpass', 120, 0.8), eng = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; eng.gain.value = 0;
    for (const f of [61, 62.7, 92]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); } lp.connect(eng).connect(out);
    return (on = { c, buf, out, wind, hiss, roar, eng });
  };
  const to = (p, v, t = 0.08) => p.setTargetAtTime(v, on.c.currentTime, t);
  const burst = (type, f0, f1, vol, dur, q = 0.7, when = 0) => { if (quiet() || !boot()) return; const { c, buf, out } = on, t = c.currentTime + when, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
  const tone = (type, f0, f1, vol, dur, when = 0) => { if (quiet() || !boot()) return; const { c, out } = on, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05); };
  return {
    /* speed 0 to 1, low 0 to 1 as the ground comes near, engine 0 to 1 */
    air(speed, low, engine) { if (!on) { if (!ctx() || (!speed && !engine)) return; boot(); } const q = quiet() ? 0 : 1; to(on.wind.g.gain, q * speed * speed * 0.55); to(on.wind.b.frequency, 260 + speed * 760); to(on.hiss.g.gain, q * speed ** 3 * 0.10); to(on.roar.g.gain, q * low * low * 0.9); to(on.roar.b.frequency, 90 + low * 170); to(on.eng.gain, q * engine * 0.10, 0.25); },
    hush() { if (on) { to(on.wind.g.gain, 0); to(on.hiss.g.gain, 0); to(on.roar.g.gain, 0); to(on.eng.gain, 0); } },
    jump() { burst('bandpass', 300, 1100, 0.5, 0.6); }, beep() { tone('square', 1950, 1950, 0.09, 0.07); tone('square', 1950, 1950, 0.09, 0.07, 0.11); },
    pull() { burst('highpass', 1800, 5000, 0.35, 0.09); burst('bandpass', 700, 1700, 0.5, 0.22, 0.8, 0.05); }, open() { burst('lowpass', 1300, 120, 1.3, 0.5); tone('sine', 130, 42, 0.8, 0.35); for (let i = 0; i < 6; i++) burst('bandpass', 900, 500, 0.28 / (1 + i * 0.4), 0.07, 1.2, 0.12 + i * 0.085); },
    splat() { tone('sine', 150, 30, 1.2, 0.4); burst('lowpass', 900, 70, 1.4, 0.55); burst('highpass', 2500, 900, 0.18, 0.9, 0.5, 0.12); }, thumb() { tone('triangle', 420, 900, 0.25, 0.13); tone('triangle', 900, 1250, 0.2, 0.12, 0.14); },
    near() { burst('bandpass', 2200, 420, 0.55, 0.28, 1.4); }, goose() { tone('sawtooth', 420, 300, 0.16, 0.14); tone('sawtooth', 520, 330, 0.2, 0.2, 0.17); burst('highpass', 1500, 900, 0.4, 0.25); }, bat() { tone('square', 3400, 2200, 0.08, 0.12); burst('highpass', 1500, 900, 0.4, 0.25); }, clang() { tone('square', 230, 170, 0.2, 0.3); tone('triangle', 610, 540, 0.3, 0.4); burst('bandpass', 1500, 500, 0.6, 0.15); },
    thunder() { burst('highpass', 1400, 500, 0.5, 0.18); burst('lowpass', 420, 50, 1.2, 1.7, 0.6, 0.06); }, count(k) { tone('triangle', 500 + 500 * k, 520 + 500 * k, 0.12, 0.05); }, good(k) { [0, 4, 7, 12].slice(0, 2 + k).forEach((n, i) => tone('triangle', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), 0.26, 0.28, i * 0.09)); }, bad() { tone('triangle', 330, 290, 0.25, 0.25); tone('triangle', 247, 200, 0.25, 0.4, 0.2); }, tap() { tone('triangle', 660, 700, 0.14, 0.06); },
  };
}
