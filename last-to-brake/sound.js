/* ---------- sound ---------- */
export const sound = (() => {
  let ac, out, noise, motors = [], off = false;
  try { off = localStorage.getItem('last-to-brake-mute') === '1'; } catch {}
  const wake = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = off ? 0 : .8; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
  };
  const tone = (type, f, at, len, vol, to) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); };
  const hiss = (f, q, len, vol, to) => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
  return {
    wake, get off() { return off; },
    toggle() { off = !off; if (out) out.gain.value = off ? 0 : .8; try { localStorage.setItem('last-to-brake-mute', off ? '1' : '0'); } catch {} },
    start(n = 2) { this.stop(); if (!ac) return; motors = Array.from({ length: n }, (_, i) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 44 + i * 5; f.type = 'lowpass'; f.frequency.value = 330; g.gain.value = .1; o.connect(f).connect(g).connect(out); o.start(); return { o, f, g, i }; }); },
    rev(i, v, on) { const m = motors[i]; if (!m) return; const t = ac.currentTime; m.o.frequency.setTargetAtTime(44 + m.i * 5 + v * 2.6, t, .06); m.f.frequency.setTargetAtTime(330 + v * 14, t, .06); m.g.gain.setTargetAtTime((on ? .12 : .03) * Math.sqrt(2 / motors.length), t, .08); },
    stop() { for (const m of motors) { m.g.gain.setTargetAtTime(0, ac.currentTime, .08); m.o.stop(ac.currentTime + .5); } motors = []; },
    beep(go) { tone('square', go ? 880 : 440, 0, go ? .4 : .14, .12); },
    skid(len) { hiss(1500, 5, len, .5, 900); },
    horn(i) { for (const f of [[370, 466], [311, 392], [415, 523], [277, 349], [330, 494], [247, 311]][i]) tone('sawtooth', f, 0, .55, .13); hiss(1500, 5, .3, .25, 1000); },
    gulls() { for (const a of [0, .28, .62]) tone('triangle', 1500, a, .2, .09, 900); },
    fall() { tone('sine', 900, 0, 1, .12, 180); },
    splash() { hiss(700, .6, 1.1, .8, 180); },
    win() { [523, 659, 784].forEach((f, i) => tone('triangle', f, i * .11, .26, .2)); },
  };
})();

