const sound = (() => {
  let ac, out, noise, off = false, last = {};
  try { off = localStorage.getItem('sixty-second-castle-mute') === '1'; } catch {}
  const wake = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = off ? 0 : 0.8; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
  };
  // a note that is struck and dies away
  const note = (type, f, at, len, vol, to) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); };
  const hiss = (f, q, len, vol, to) => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len); };
  const HITS = {
    stone: (v) => { note('sine', 120, 0, 0.18, v * 0.9, 55); hiss(700, 1, 0.09, v * 0.7); },
    wood: (v) => { note('triangle', 210, 0, 0.12, v * 0.7, 120); hiss(900, 3, 0.07, v * 0.6); },
    metal: (v) => { for (const f of [523, 831, 1240]) note('sine', f, 0, 0.5, v * 0.16); hiss(2400, 2, 0.05, v * 0.4); },
    soft: (v) => note('sine', 130, 0, 0.16, v * 0.8, 60),
    piano: (v) => { for (const f of [110, 131, 156, 233, 370, 392]) note('triangle', f * (0.98 + Math.random() * 0.04), Math.random() * 0.05, 1.3, v * 0.2); },
    clock: (v) => { note('sine', 392, 0, 1.2, v * 0.4); note('sine', 988, 0, 0.7, v * 0.12); hiss(900, 3, 0.07, v * 0.4); },
    arcade: (v) => { [660, 520, 390, 780].forEach((f, i) => note('square', f, i * 0.06, 0.07, v * 0.09)); HITS.wood(v); },
    cow: (v) => { note('sawtooth', 190, 0, 0.6, v * 0.16, 130); note('sine', 190, 0, 0.6, v * 0.3, 130); },
  };
  return {
    wake, get off() { return off; },
    toggle() { off = !off; if (out) out.gain.value = off ? 0 : 0.8; try { localStorage.setItem('sixty-second-castle-mute', off ? '1' : '0'); } catch {} },
    hit(kind, force) { if (!ac || ac.currentTime - (last[kind] ?? -9) < 0.09) return; last[kind] = ac.currentTime; HITS[kind]?.(Math.min(0.7, 0.05 + force / 90)); },
    put(kind) { HITS[kind]?.(0.22); },
    turn() { note('triangle', 440, 0, 0.08, 0.15, 620); },
    fling() { note('sawtooth', 90, 0, 0.35, 0.25, 210); hiss(500, 1, 0.5, 0.5, 1800); },
    tick(n) { note('square', n <= 3 ? 880 : 620, 0, 0.09, 0.09); },
    horn() { [[262, 0], [392, 0.16], [392, 0.3], [523, 0.44]].forEach(([f, t]) => { note('sawtooth', f, t, 0.42, 0.11); note('triangle', f / 2, t, 0.42, 0.16); }); },
    yours() { note('triangle', 523, 0, 0.3, 0.2); note('triangle', 784, 0.12, 0.45, 0.2); },
    gasp() { hiss(600, 1.2, 0.7, 0.35, 1300); },
    won() { [392, 523, 659, 784, 1047].forEach((f, i) => { note('sawtooth', f, i * 0.13, 0.6, 0.09); note('triangle', f, i * 0.13, 0.6, 0.16); }); },
    lost() { [392, 349, 311, 233].forEach((f, i) => note('triangle', f, i * 0.24, 0.6, 0.22)); },
  };
})();
