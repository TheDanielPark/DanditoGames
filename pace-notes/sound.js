/* Pace Notes: all sound. The engine, gravel and knocks are made from numbers while the game loads.
   The co-driver's calls are one recording, voice.mp3, cut up by the times in CALLS. Voice made with the open Kokoro model. */
export const CALLS = { left1: [0.0, 0.827], left2: [0.947, 0.813], left3: [1.881, 0.875], left4: [2.875, 0.843], left5: [3.838, 0.88], left6: [4.838, 0.813], left0: [5.771, 1.013], right1: [6.904, 0.732], right2: [7.756, 0.785], right3: [8.661, 0.855], right4: [9.636, 0.788], right5: [10.544, 0.868], right6: [11.532, 0.815], right0: [12.467, 0.968], tightens1: [13.555, 0.943], tightens2: [14.618, 1.001], tightens3: [15.739, 1.016], tightens4: [16.874, 0.979], tightens5: [17.974, 1.01], long: [19.104, 0.633], crest: [19.857, 0.846], cut: [20.823, 0.692], into: [21.635, 0.47], crestonly: [22.225, 0.643], jump: [22.988, 0.658], water: [23.766, 1.461], d30: [25.347, 0.645], d50: [26.112, 0.694], d70: [26.927, 0.763], d100: [27.81, 0.827], d150: [28.757, 0.93], easy: [32.259, 2.316], good: [34.695, 1.346], push: [36.162, 1.976], flat: [38.257, 1.98], lights: [40.357, 1.654], best: [42.132, 2.274], wide: [44.526, 0.722], grass: [45.368, 1.092], back: [46.581, 1.21], hurt: [47.91, 2.284], off1: [50.315, 1.14], off2: [51.575, 1.17], done1: [52.864, 1.394], done2: [54.378, 2.325], dead: [56.823, 1.783], c3: [58.727, 0.652], c2: [59.499, 0.61], c1: [60.228, 0.606], go: [60.954, 0.683], caution: [61.757, 0.676] };

const RATE = 44100;
export function RallySound(getCtx, isMuted) {
  let ac = null, out, bus, vbus, N = {}, B = {}, voice = null, voiceEnd = 0, ready = false, popT = 0, tickT = 0, thrWas = 0;
  fetch('voice.mp3?v=0f4b0e0a').then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b, (v) => { voice = v; }, () => {})).catch(() => {});
  const buffer = (sec, f) => { const n = Math.round(sec * RATE), b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: RATE }), d = b.getChannelData(0); f(d, n, RATE); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < n; i++) d[i] /= m; return b; };
  /* one second of a four cylinder engine at 3960 rpm: 132 firings, each a little different */
  const engine = (load) => buffer(1, (d, n, sr) => {
    const F = 132, cyl = [1, 0.82, 0.94, 0.74], ring = load ? [[118, 26, 1], [236, 40, 0.75], [410, 70, 0.55], [905, 130, 0.3], [1720, 260, 0.16]] : [[104, 20, 1], [196, 34, 0.6], [350, 66, 0.25]];
    for (let k = 0; k < F; k++) {
      const at = ((k + (Math.random() - 0.5) * (load ? 0.02 : 0.10)) / F) * sr, a = cyl[k % 4] * (0.92 + Math.random() * 0.16), len = Math.round(sr * 0.045);
      for (let i = 0; i < len; i++) { const t = i / sr; let s = 0; for (const [f, q, g] of ring) s += Math.sin(6.2832 * f * t) * Math.exp(-t * q * 2.4) * g; if (load) s += (Math.random() - 0.5) * Math.exp(-t * 260) * 0.8; d[(((at | 0) + i) % n + n) % n] += s * a; }
    }
    if (load) for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.5);
  });
  const loop = (b, g = 0, ...fx) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const v = ac.createGain(); v.gain.value = g; let x = s; for (const f of fx) { x.connect(f); x = f; } x.connect(v); v.connect(bus); s.start(0, Math.random() * 0.5); return { s, v, g: v.gain, r: s.playbackRate }; };
  const filt = (type, f, q = 0.7, gain = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
  /* every sound is worked out while the page loads, one at a time, so the first tap doesn't have to wait */
  async function make(step) {
    B.on = engine(true); await step(); B.off = engine(false); await step();
    B.noise = buffer(2.2, (d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }); await step();
    B.gravel = buffer(2.6, (d, n, sr) => { let b = 0; for (let i = 0; i < n; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.10; d[i] = b * 0.7; } for (let k = 0; k < 900; k++) { const at = (Math.random() * n) | 0, a = Math.random() ** 3 * 0.9, f = 700 + Math.random() * 2600, l = 0.004 + Math.random() * 0.010; for (let i = 0; i < sr * l * 4; i++) { const t = i / sr; d[(at + i) % n] += Math.sin(6.2832 * f * t) * Math.exp(-t / l) * a * 0.5; } } }); await step();
  }
  function build() {
    out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; N.master = ac.createGain(); N.master.gain.value = isMuted() ? 0 : 0.9; out.connect(N.master); N.master.connect(ac.destination);
    bus = ac.createGain(); bus.gain.value = 0; bus.connect(out); vbus = ac.createGain(); vbus.gain.value = 1.15;
    const hp = filt('highpass', 330), lp = filt('lowpass', 3500), mid = filt('peaking', 1700, 0.9, 5), sh = ac.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.1) / 1.05; } sh.curve = c; vbus.connect(hp); hp.connect(sh); sh.connect(mid); mid.connect(lp); lp.connect(out);
    N.onLp = filt('lowpass', 2600); N.on = loop(B.on, 0, filt('peaking', 240, 0.8, 5), N.onLp); N.off = loop(B.off, 0, filt('lowpass', 1300));
    N.gravel = loop(B.gravel, 0, filt('peaking', 320, 0.7, 4), (N.gLp = filt('lowpass', 2600))); N.wind = loop(B.noise, 0, (N.wLp = filt('bandpass', 500, 0.5))); N.slide = loop(B.noise, 0, filt('bandpass', 1500, 0.6)); N.grass = loop(B.noise, 0, filt('lowpass', 420));
    const osc = (type, f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { f: o.frequency, g: g.gain }; };
    N.whine = osc('triangle', 400); N.whine2 = osc('sine', 800); N.turbo = osc('sine', 3000);
    ready = true;
  }
  const on = () => { ac = getCtx(); if (!ac || ac.state !== 'running') return false; if (!B.gravel) return false; if (!ready) build(); return true; };
  const to = (p, v, t = 0.04) => p.setTargetAtTime(v, ac.currentTime, t);
  function burst({ f = 900, type = 'bandpass', q = 0.7, len = 0.25, gain = 0.5, at = 0, sweep = 1, attack = 0.004 }) {
    if (!on() || isMuted()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = filt(type, f, q), g = ac.createGain(); s.buffer = B.noise; s.connect(b); b.connect(g); g.connect(out);
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f * sweep), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  function thump(f, len, gain, at = 0) { if (!on() || isMuted()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.4, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02); }
  const api = {
    make,
    /* every frame while driving. rpm and thr from 0 to 1, v in m/s */
    drive({ rpm, thr, v, slip, off, air, boost }) {
      if (!on()) return;
      const r = 0.24 + rpm * 1.62; to(N.on.r, r, 0.03); to(N.off.r, r, 0.03); to(N.on.g, (0.10 + 0.40 * thr) * (0.55 + 0.45 * rpm)); to(N.off.g, 0.36 * (1 - thr * 0.75) * (1.1 - 0.4 * rpm)); to(N.onLp.frequency, 700 + 2600 * thr * (0.4 + 0.6 * rpm));
      const k = Math.min(1, v / 42), gr = air ? 0.02 : 1; to(N.gravel.g, 0.62 * k ** 0.8 * gr, 0.03); to(N.gravel.r, 0.7 + 0.6 * k, 0.1); to(N.gLp.frequency, 900 + 2600 * k); to(N.wind.g, 0.10 * k * k, 0.1); to(N.wLp.frequency, 300 + 700 * k, 0.1); to(N.slide.g, Math.min(0.24, Math.abs(slip) * 1.7) * k * gr); to(N.grass.g, off * 0.7 * k * gr);
      to(N.whine.f, 60 + v * 31); to(N.whine.g, 0.030 * thr * k + 0.004); to(N.whine2.f, 120 + v * 62.6); to(N.whine2.g, 0.018 * k); to(N.turbo.f, 2100 + 3600 * boost * rpm); to(N.turbo.g, 0.010 * boost * thr);
      const now = ac.currentTime;
      if (thrWas > 0.6 && thr < 0.2 && rpm > 0.45) { burst({ f: 3800, len: 0.24, gain: 0.10, sweep: 0.35, q: 1.2 }); popT = now + 0.08; }
      if (thr < 0.2 && rpm > 0.4 && now > popT && popT) { burst({ f: 320 + Math.random() * 300, len: 0.05 + Math.random() * 0.04, gain: 0.28 + Math.random() * 0.25, q: 0.9 }); popT = now + 0.07 + Math.random() * 0.25; if (Math.random() < 0.25) popT = 0; }
      if (now > tickT && !air) { burst({ f: 1400 + Math.random() * 2600, len: 0.02 + Math.random() * 0.03, gain: (0.03 + 0.15 * Math.random() ** 2) * k, q: 3 }); tickT = now + (0.02 + Math.random() * 0.22) / (0.3 + k); }
      thrWas = thr;
    },
    engine(level, time = 0.3) { if (on()) to(bus.gain, isMuted() ? 0 : level, time); },
    shift() { burst({ f: 1500, len: 0.05, gain: 0.22, q: 1.4 }); thump(130, 0.06, 0.25); burst({ f: 420, len: 0.07, gain: 0.35, at: 0.03 }); },
    land(hard) { thump(70, 0.28, 0.5 + 0.5 * hard); burst({ f: 260, type: 'lowpass', len: 0.3, gain: 0.5 + 0.5 * hard }); burst({ f: 2400, len: 0.18, gain: 0.18 * hard, at: 0.02 }); },
    splash() { burst({ f: 900, type: 'lowpass', len: 0.9, gain: 1.0, sweep: 2.2, attack: 0.03 }); burst({ f: 3600, len: 1.3, gain: 0.35, sweep: 0.4, at: 0.05, attack: 0.05 }); thump(60, 0.35, 0.6); },
    wiper() { burst({ f: 700, len: 0.35, gain: 0.05, sweep: 1.7, attack: 0.1, q: 2 }); },
    scrape() { burst({ f: 520, len: 0.22, gain: 0.35 }); thump(85, 0.12, 0.35); },
    crash() { thump(58, 0.7, 1.2); thump(110, 0.25, 0.9, 0.02); burst({ f: 500, type: 'lowpass', len: 0.8, gain: 1.3 }); burst({ f: 2600, len: 0.5, gain: 0.7, at: 0.02, q: 0.5 }); for (let i = 0; i < 16; i++) burst({ f: 3500 + Math.random() * 4500, len: 0.06 + Math.random() * 0.12, gain: 0.16 * Math.random(), q: 9, at: 0.05 + Math.random() ** 2 * 1.1 }); burst({ f: 380, len: 0.4, gain: 0.6, at: 0.32 }); thump(75, 0.3, 0.6, 0.3); burst({ f: 5200, len: 2.6, gain: 0.05, at: 0.8, attack: 0.5, q: 0.6 }); },
    click() { burst({ f: 1800, len: 0.03, gain: 0.12, q: 2 }); },
    /* say clips one after another; returns when they start and end, in seconds from now */
    say(list, rate = 1, soon = 0) {
      const t0 = performance.now() / 1000; if (!on()) { const l = list.reduce((a, k) => a + (CALLS[k]?.[1] || 0.7) / rate, 0); api.fake = Math.max(api.fake || 0, t0 + soon); const s = api.fake - t0; api.fake += l + 0.06; return { from: s, to: s + l }; }
      const now = ac.currentTime; let t = Math.max(now + 0.01 + soon, voiceEnd); const from = t - now;
      for (const k of list) { const c = CALLS[k]; if (!c) continue; if (voice && !isMuted()) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = voice; s.playbackRate.value = rate; s.connect(g); g.connect(vbus); s.start(t, c[0], c[1]); (api.playing ||= new Set()).add(s); s.onended = () => api.playing.delete(s); } t += c[1] / rate + 0.015; }
      voiceEnd = t + 0.05; return { from, to: t - now };
    },
    get busy() { return on() ? Math.max(0, voiceEnd - ac.currentTime) : Math.max(0, (api.fake || 0) - performance.now() / 1000); },
    hush() { for (const s of api.playing || []) try { s.stop(); } catch {} voiceEnd = 0; api.fake = 0; },
    mute() { if (ready) to(N.master.gain, isMuted() ? 0 : 0.9, 0.03); },
  };
  return api;
}
