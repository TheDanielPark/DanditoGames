/* Brainrot Boxing: sound. The effects and the tune are made on the spot. The announcer's lines are in voice.js. */
const Sound = (() => {
  let ac = null, out = null, muted = false, quiet = false, hiss = null, tune = 0;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain();
        out.gain.value = muted ? 0 : 1;
        out.connect(ac.destination);
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch {}
  };
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, wake, true));
  const on = () => ac && ac.state === 'running' && !muted;
  function tone(f, t = 0, d = 0.15, type = 'triangle', vol = 0.1, to) {
    if (!on()) return;
    const n = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    n.type = type;
    n.frequency.setValueAtTime(f, s);
    if (to) n.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(vol, s);
    v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(v).connect(out);
    n.start(s); n.stop(s + d);
  }
  function noise(t, d, f, vol, to = f) {
    if (!on()) return;
    if (!hiss) {
      hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const b = hiss.getChannelData(0);
      for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    const n = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
    n.buffer = hiss; n.loop = true;
    l.type = 'bandpass';
    l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(to, s + d);
    v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(0.001, s + d);
    n.connect(l).connect(v).connect(out);
    n.start(s, Math.random() * 0.5); n.stop(s + d);
  }
  const st = (n) => 262 * 2 ** (n / 12);
  const pluck = (n, t = 0, v = 0.12) => { tone(st(n), t, 0.26, 'triangle', v); tone(st(n + 12), t, 0.06, 'square', v * 0.14); };
  const thud = (t = 0, v = 0.3) => { tone(130, t, 0.2, 'sine', v, 58); noise(t, 0.04, 500, v * 0.5); };

  /* the fight tune from Brainrot Brawl. _ is a rest */
  const _ = null;
  const T = [0, _, 0, 3, 0, _, -2, _, 0, _, 0, 5, 3, _, 2, _, 0, _, 0, 3, 0, _, -2, _, 7, 6, 5, 3, 2, 0, -2, _], B = [0, 0, _, 0, 0, _, 0, _, -2, -2, _, -2, -4, _, -2, _];
  function music(ms) {
    clearInterval(tune); tune = 0;
    if (!ms) return;
    let i = 0;
    tune = setInterval(() => {
      const n = T[i % T.length], b = B[i % B.length];
      if (n !== _) pluck(n + 5, 0, 0.045);
      if (b !== _) tone(st(b - 7), 0, 0.2, 'triangle', 0.1);
      if (i % 4 === 0) thud(0, 0.1);
      i++;
    }, ms);
  }

  /* the announcer: one line at a time, a new line cuts off the old one */
  const bufs = {};
  let playing = null, turn = 0;
  const hush = () => { turn++; try { playing?.stop(); } catch {} playing = null; };
  async function voice(line) {
    if (!on() || quiet || typeof CLIPS === 'undefined' || !CLIPS[line]) return;
    hush();
    const mine = turn;
    try {
      const b = await (bufs[line] ??= ac.decodeAudioData(Uint8Array.from(atob(CLIPS[line]), (c) => c.charCodeAt(0)).buffer));
      if (mine !== turn || !on() || quiet) return;
      playing = ac.createBufferSource();
      const v = ac.createGain();
      v.gain.value = 0.76;
      playing.buffer = b;
      playing.connect(v).connect(out);
      playing.start();
    } catch {}
  }
  return {
    get muted() { return muted; },
    set muted(m) { muted = m; if (out) out.gain.value = m ? 0 : 1; },
    get quiet() { return quiet; },
    set quiet(q) { quiet = q; if (q) hush(); },
    sleep: () => ac && ac.suspend(),
    wake, voice, music, hush,
    pick: (n) => { noise(0, 0.06, 1500, 0.2, 600); tone(300 + n * 25, 0, 0.12, 'triangle', 0.12, 420 + n * 25); },
    ready: () => pluck(0, 0, 0.1),
    bell: () => { tone(1320, 0, 0.6, 'triangle', 0.15); tone(1985, 0, 0.4, 'sine', 0.06); },
    punch: (hard) => { noise(0, hard ? 0.12 : 0.07, hard ? 520 : 800, hard ? 0.4 : 0.26, 150); tone(hard ? 230 : 190 + Math.random() * 50, 0, 0.1, 'square', 0.06, 70); },
    level: (n) => pluck(7 + n * 3, 0, 0.12),
    pull: () => tone(150, 0, 0.3, 'triangle', 0.1, 230),
    warn: () => { tone(880, 0, 0.09, 'triangle', 0.2); tone(1175, 0.07, 0.1, 'triangle', 0.18); },
    swing: () => noise(0, 0.16, 800, 0.22, 2600),
    duck: () => noise(0, 0.12, 1800, 0.1, 700),
    dodged: (perfect) => (perfect ? [12, 16, 19] : [12, 16]).forEach((k, i) => pluck(k, i * 0.05, 0.12)),
    guard: () => { tone(420, 0, 0.12, 'square', 0.05, 300); noise(0, 0.08, 600, 0.25, 300); },
    block: () => { noise(0, 0.05, 340, 0.4, 200); tone(120, 0, 0.09, 'triangle', 0.22, 90); },
    fake: () => { tone(330, 0, 0.12, 'triangle', 0.1, 262); tone(262, 0.13, 0.18, 'triangle', 0.1, 180); },
    hit: () => { noise(0, 0.22, 420, 0.6, 110); tone(170, 0, 0.26, 'square', 0.1, 55); tone(90, 0.02, 0.3, 'sine', 0.3, 40); },
    tick: () => tone(760, 0, 0.05, 'triangle', 0.1),
    ko: () => { noise(0, 0.7, 260, 0.5, 70); tone(95, 0, 0.55, 'sine', 0.5, 36); [0, 7, 12, 16, 19].forEach((k, i) => pluck(k + 5, 0.16 + i * 0.07, 0.15)); },
    over: () => [7, 4, 0, -5].forEach((k, i) => pluck(k, 0.2 + i * 0.16)),
  };
})();
