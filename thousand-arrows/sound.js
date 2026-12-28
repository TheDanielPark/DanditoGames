/* Thousand Arrows: sound. Everything is made on the spot, so there are no sound files to load. */
const Sound = (() => {
  let ac = null, out = null, room = null, hiss = null, muted = false, song = 0, next = 0, beat = 0, heat = 0, wail = 0;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 0.9;
        const press = ac.createDynamicsCompressor(); out.connect(press).connect(ac.destination);
        room = ac.createGain();
        const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
        d.delayTime.value = 0.19; fb.gain.value = 0.3; lp.frequency.value = 1800;
        room.connect(out); room.connect(d); d.connect(lp).connect(fb); fb.connect(d); fb.connect(out);
        hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  const off = () => !ac || ac.state !== 'running' || muted;
  function tone(f, t, d, type, vol, to, dest = out) {
    if (off()) return;
    const n = ac.createOscillator(), v = ac.createGain(), s = Math.max(ac.currentTime, t);
    n.type = type; n.frequency.setValueAtTime(f, s); if (to) n.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(v).connect(dest); n.start(s); n.stop(s + d);
  }
  function noise(f, t, d, vol, to = f, q = 1, rise = 0.02, type = 'bandpass', dest = out) {
    if (off()) return;
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(), s = Math.max(ac.currentTime, t);
    n.buffer = hiss; n.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(0.001, s); v.gain.exponentialRampToValueAtTime(vol, s + d * rise); v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(l).connect(v).connect(dest); n.start(s, Math.random()); n.stop(s + d);
  }
  const now = () => (ac ? ac.currentTime : 0);
  const drum = (t, v, f = 78) => { tone(f * 1.7, t, 0.42, 'sine', v, f * 0.62); noise(420, t, 0.09, v * 0.7, 120, 0.7, 0.02, 'lowpass'); };
  const rim = (t, v) => { noise(1900, t, 0.045, v, 1300, 3); tone(820, t, 0.04, 'triangle', v * 0.5); };
  /* a plucked string, in an old Japanese scale */
  const SCALE = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20], note = (n) => 220 * 2 ** (n / 12);
  const pluck = (f, t, v) => { tone(f, t, 0.9, 'triangle', v, f * 0.997, room); tone(f * 2.003, t, 0.35, 'sawtooth', v * 0.16, null, room); noise(f * 5, t, 0.02, v * 0.6, f * 4, 2); };
  let at = 4;
  /* sixteen beats, written a little ahead of time; more drums and a quicker beat as the day goes on */
  function play() {
    if (off()) { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + 0.06;
    while (next < ac.currentTime + 0.25) {
      const b = beat % 16, h = heat;
      if (b === 0) drum(next, 0.55, 66); else if (b === 10 || (b === 6 && h > 0)) drum(next, 0.34);
      if (h > 1 && (b === 3 || b === 13)) drum(next, 0.24, 96);
      if (h > 2 && b % 2 === 0) drum(next, 0.15, 118);
      if ([4, 12].includes(b) || (h > 0 && [7, 14, 15].includes(b)) || (h > 2 && b % 2)) rim(next, 0.1);
      if (Math.random() < [0.4, 0.45, 0.5, 0.5, 0.62][h] && (b % 2 === 0 || h > 2)) { at = Math.max(0, Math.min(9, at + Math.floor(Math.random() * 5) - 2)); pluck(note(SCALE[at]), next, 0.1); }
      if (b === 0) pluck(note([0, 0, -4, -5][(beat >> 4) % 4]) / 2, next, 0.16);
      next += [0.17, 0.155, 0.142, 0.13, 0.118][h]; beat++;
    }
  }
  const last = {};
  const seldom = (k, gap) => { const n = now(); if (n - (last[k] || -9) < gap) return true; last[k] = n; return false; };
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.9; },
    wake, sleep: () => ac && ac.suspend(),
    music(on, h = 0) { clearInterval(song); song = 0; heat = h; if (on) { next = 0; beat = 0; play(); song = setInterval(play, 80); } },
    set heat(h) { heat = h; },
    loose: (bolt) => { if (seldom('loose', 0.05)) return; const t = now(); tone(bolt ? 420 : 250 + Math.random() * 60, t, 0.09, 'triangle', 0.11, 110); noise(bolt ? 2600 : 1500, t, bolt ? 0.3 : 0.2, bolt ? 0.16 : 0.07, 700, 2, 0.2); },
    close: () => { if (seldom('close', 0.07)) return; noise(3200, now(), 0.16, 0.22, 1100, 4, 0.3); },
    land: (fire) => { if (seldom('land', 0.04)) return; const t = now(); tone(190, t, 0.07, 'triangle', 0.22, 90); noise(900, t, 0.06, 0.16, 300); if (fire) noise(500, t, 0.5, 0.2, 1400, 0.8, 0.2); },
    kite: () => { if (seldom('kite', 0.18)) return; wail ^= 1; tone(wail ? 640 : 560, now(), 0.08, 'triangle', 0.05, 420); },
    hat: () => { const t = now(); noise(1300, t, 0.2, 0.7, 300, 0.8); tone(520, t, 0.25, 'square', 0.09, 150); drum(t, 0.6, 60); },
    dead: () => { const t = now(); noise(700, t, 0.25, 0.8, 120, 0.7, 0.01, 'lowpass'); drum(t, 0.9, 50); [7, 3, 2, 0, -5].forEach((n, i) => pluck(note(n) / 2, t + 0.35 + i * 0.24, 0.2)); drum(t + 1.6, 0.6, 44); },
    ready: () => { const t = now(); [12, 19, 24].forEach((n, i) => tone(note(n), t + i * 0.06, 0.25, 'square', 0.05)); },
    slash: () => { const t = now(); noise(1800, t, 0.34, 0.8, 6500, 1.4, 0.3); noise(5200, t + 0.03, 0.5, 0.25, 7800, 7, 0.1); tone(2350, t + 0.05, 0.7, 'triangle', 0.08, 2300, room); drum(t, 0.6, 70); },
    cut: () => { if (seldom('cut', 0.035)) return; const t = now(); noise(2600, t, 0.05, 0.3, 1500, 3); tone(500 + Math.random() * 300, t, 0.05, 'square', 0.05, 200); },
    stage: () => { const t = now(); for (const [k, v] of [[1, 0.2], [2.4, 0.08], [3.8, 0.04]]) tone(196 * k, t, 2.2, 'sine', v, null, room); [0, 0.1, 0.18, 0.25].forEach((d, i) => drum(t + d, 0.3 + i * 0.1)); },
    go: () => { const t = now(); [0, 0.16, 0.32].forEach((d) => rim(t + d, 0.3)); drum(t + 0.5, 0.8, 60); },
    best: () => { const t = now(); [7, 12, 15, 19].forEach((n, i) => pluck(note(n), t + i * 0.09, 0.2)); },
  };
})();
