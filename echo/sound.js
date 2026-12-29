/* Echo: sound. Everything is made on the spot. Noises in the maze come from the side they are on, and duller from far off. */
const Sound = (() => {
  let ac = null, out = null, room = null, hiss = null, muted = false, hum = null;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 0.9;
        const press = ac.createDynamicsCompressor(); out.connect(press).connect(ac.destination);
        hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
        // a stone room to clap in: a few early bounces and a long dark tail
        const len = ac.sampleRate * 2.2, tail = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let low = 0; for (let i = 0; i < len; i++) { const t = i / ac.sampleRate; low += (Math.random() * 2 - 1 - low) * (0.05 + 0.6 * Math.exp(-t * 4)); d[i] = low * Math.exp(-t * 3) * 0.6; } for (const [t, v] of [[0.09, 0.8], [0.19, 0.55], [0.31, 0.4], [0.47, 0.28], [0.66, 0.18]]) for (let i = 0; i < 90; i++) d[Math.floor((t + c * 0.007) * ac.sampleRate) + i] += v * (1 - i / 90) * (Math.random() * 2 - 1); }
        const conv = ac.createConvolver(); conv.buffer = tail; room = ac.createGain(); room.connect(conv).connect(out); room.connect(out);
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  const off = () => !ac || ac.state !== 'running' || muted, now = () => (ac ? ac.currentTime : 0);
  /* somewhere in the maze: d cells off, to the left (-1) or right (1) */
  function place(d = 0, pan = 0) {
    const g = ac.createGain(), l = ac.createBiquadFilter(); g.gain.value = 1 / (1 + d * 0.22 + d * d * 0.02); l.frequency.value = Math.max(260, 9000 / (1 + d * 0.8));
    let end = g.connect(l); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan * 0.9; end = end.connect(p); } end.connect(room); return g;
  }
  function tone(f, t, d, type, vol, to, dest) {
    const n = ac.createOscillator(), v = ac.createGain(); n.type = type; n.frequency.setValueAtTime(f, t); if (to) n.frequency.exponentialRampToValueAtTime(to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, d / 4)); v.gain.exponentialRampToValueAtTime(0.0005, t + d); n.connect(v).connect(dest); n.start(t); n.stop(t + d);
  }
  function noise(f, t, d, vol, to, q, dest, rise = 0.003) {
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); n.buffer = hiss; n.loop = true; l.type = 'bandpass'; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to || f, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + rise); v.gain.exponentialRampToValueAtTime(0.0005, t + d); n.connect(l).connect(v).connect(dest); n.start(t, Math.random()); n.stop(t + d);
  }
  const HOW = {
    clap: (t, p) => { for (const [k, v] of [[0, 0.7], [0.011, 0.5], [0.021, 1.3]]) noise(1250, t + k, k > 0.02 ? 0.12 : 0.015, v, 900, 1.1, p); tone(240, t + 0.02, 0.06, 'triangle', 0.25, 120, p); },
    slam: (t, p) => { noise(180, t, 0.35, 1.6, 70, 0.7, p); tone(74, t, 0.5, 'sine', 0.8, 38, p); noise(1900, t + 0.03, 0.08, 0.2, 900, 2, p); },
    stone: (t, p) => { for (const [k, v] of [[0, 1], [0.13, 0.5], [0.21, 0.28], [0.27, 0.15]]) { noise(2300 - k * 900, t + k, 0.05, v, 1500, 5, p); tone(880 - k * 500, t + k, 0.05, 'triangle', v * 0.3, 500, p); } },
    step: (t, p) => { noise(340, t, 0.08, 0.35, 160, 1.2, p); },
    drip: (t, p) => { tone(420 + Math.random() * 200, t, 0.11, 'sine', 0.16, 1100, p); noise(1400, t, 0.12, 0.1, 700, 1.5, p); },
    splash: (t, p) => { noise(900, t, 0.3, 0.55, 2200, 0.8, p, 0.03); tone(320, t + 0.05, 0.13, 'sine', 0.2, 900, p); },
    crystal: (t, p) => { [1, 1.5, 2.25, 3.01].forEach((k, i) => tone(622 * k, t + i * 0.06, 1.7 - i * 0.25, 'sine', 0.2 / (i + 1), null, p)); },
    scream: (t, p) => { for (const [f, v] of [[880, 0.3], [1330, 0.2], [1790, 0.12]]) tone(f, t, 1.1, 'sawtooth', v, f * 1.35, p); noise(2400, t, 1.1, 0.6, 3200, 1.5, p, 0.05); },
    thump: (t, p) => { tone(66, t, 0.24, 'sine', 1.1, 36, p); noise(210, t, 0.09, 0.5, 90, 1, p); noise(3100, t + 0.05, 0.02, 0.12, 2400, 6, p); },
    call: (t, p) => { for (let i = 0; i < 9; i++) noise(500 + i * 55, t + i * 0.045 * (1 - i * 0.03), 0.035, 0.9, 380, 7, p); tone(92, t, 0.8, 'sawtooth', 0.3, 52, p); }, // a rattle that speeds up
    snore: (t, p) => { noise(190, t, 1.1, 0.7, 120, 3, p, 0.5); },
  };
  let brushed = 0;
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.9; },
    wake, sleep: () => ac && ac.suspend(),
    /* one low note you feel more than hear */
    hum(on) { if (hum) { const h = hum; hum = null; try { h.v.gain.setTargetAtTime(0, now(), 0.3); h.n.forEach((n) => n.stop(now() + 2)); } catch {} } if (!on || !ac) return; const v = ac.createGain(); v.gain.value = 0; v.gain.setTargetAtTime(0.05, now(), 1.5); v.connect(out); const n = [55, 55.4, 82.3].map((f) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(v); o.start(); return o; }); hum = { v, n }; },
    at(what, d, pan) { if (off() || !HOW[what]) return; HOW[what](now() + 0.001, place(d, pan)); },
    brush() { if (off() || now() - brushed < 0.16) return; brushed = now(); noise(2600, now(), 0.12, 0.035, 1700, 0.8, out, 0.04); },
    door(open) { if (off()) return; const p = place(2, 0), t = now(); noise(open ? 300 : 500, t, 0.5, 0.6, open ? 620 : 200, 2, p, 0.1); if (!open) tone(90, t + 0.45, 0.25, 'sine', 0.6, 45, p); },
    pick() { if (off()) return; const t = now(); tone(700, t, 0.07, 'triangle', 0.2, 500, room); tone(960, t + 0.07, 0.09, 'triangle', 0.18, 760, room); },
    throwing() { if (off()) return; noise(700, now(), 0.2, 0.2, 1900, 1.5, out, 0.08); },
    out() { if (off()) return; const t = now(); [392, 523, 659, 784, 1046].forEach((f, i) => { tone(f, t + i * 0.1, 1.5, 'sine', 0.17, null, room); tone(f * 2, t + i * 0.1, 0.7, 'triangle', 0.04, null, room); }); },
    caught() { if (off()) return; const t = now(); HOW.call(t, place(0, 0)); tone(130, t, 1.9, 'sawtooth', 0.35, 28, room); noise(260, t + 0.1, 1.5, 1, 60, 0.8, room, 0.05); },
  };
})();
