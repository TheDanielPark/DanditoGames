/* Skiball sound. Everything is made on the spot, so there are no sound files to load. */
const Sound = (() => {
  let ac, noiseBuf, muted = false, beat = 0, wait = 0;
  const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state != 'running' && !document.hidden) ac.resume(); } catch {} };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, true);
  const live = () => ac && ac.state == 'running' && !muted;
  const fade = (v, s, d, vol) => { v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.001, s + d); };
  function tone(f, t = 0, d = .15, type = 'triangle', vol = .1, to) {
    if (!live()) return; const o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d); fade(v, s, d, vol); o.connect(v).connect(ac.destination); o.start(s); o.stop(s + d);
  }
  function noise(t = 0, d = .3, f = 800, vol = .2, to = f) {
    if (!live()) return;
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = noiseBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
    const n = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(), s = ac.currentTime + t;
    n.buffer = noiseBuf; n.loop = true; q.type = 'bandpass'; q.frequency.setValueAtTime(f, s); q.frequency.exponentialRampToValueAtTime(to, s + d); fade(v, s, d, vol); n.connect(q).connect(v).connect(ac.destination); n.start(s); n.stop(s + d);
  }
  const note = n => 262 * 2 ** (n / 12);
  const pluck = (n, t = 0, v = .12) => { tone(note(n), t, .28, 'triangle', v); tone(note(n + 12), t, .08, 'square', v * .12); };
  const knock = (t = 0, v = .25) => { tone(210, t, .09, 'sine', v, 120); noise(t, .03, 1500, v * .6); };
  // a boardwalk waltz, played while a round is on
  const TUNE = [7,-1,9, 7,4,-1, 0,-1,4, 7,-1,-1, 5,-1,7, 5,2,-1, -1,-1,2, 5,-1,-1, 4,-1,5, 7,-1,9, 12,-1,9, 7,-1,-1, 5,7,9, 7,5,2, 0,-1,4, 0,-1,-1], BASS = [0,0,-5,-5,0,0,5,0], CHORD = [[4,7],[4,7],[5,11],[5,11],[4,7],[4,7],[5,9],[4,7]];
  function music(dt, bonus) {
    if ((wait -= dt) > 0) return; wait = Math.max(0, wait + (bonus ? .165 : .2)); const n = TUNE[beat % 48], bar = (beat / 6 | 0) % 8;
    if (n != -1) pluck(n + (bonus ? 5 : 0), 0, .045); if (beat % 3 == 0) tone(note(BASS[bar] - 12 + (bonus ? 5 : 0)), 0, .22, 'triangle', .1); else for (const k of CHORD[bar]) tone(note(k - 12 + (bonus ? 5 : 0)), 0, .08, 'triangle', .035); beat++;
  }
  return {
    music, get muted() { return muted; }, set muted(m) { muted = m; }, sleep: () => ac?.suspend(), wake,
    roll: d => { noise(0, d + .1, 240, .4, 420); tone(70, 0, d, 'sine', .12, 95); }, lip: () => knock(0, .25), bank: () => knock(0, .3), land: () => knock(0, .3), bounce: v => knock(0, Math.min(.28, .06 + v / 500)), net: () => noise(0, .25, 1800, .2, 500),
    hole: pts => { knock(0, .3); [0, 4, 7].slice(0, 1 + pts / 20 | 0).forEach((k, i) => pluck(k + pts / 10, .04 + i * .07, .13)); },
    top: n => { knock(0, .3); [0, 4, 7, 12].forEach((k, i) => pluck(5 + Math.min(n, 9) + k, .03 + i * .06, .14)); },
    miss: () => { tone(300, 0, .16, 'triangle', .1, 220); tone(220, .16, .28, 'triangle', .1, 140); }, crab: () => { knock(0, .3); tone(700, .03, .08, 'square', .04); tone(560, .13, .1, 'square', .04); },
    perfect: () => { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => pluck(n + 3, i * .1, .16)); [0, .3, .6].forEach(t => knock(t, .25)); }, start: () => [0, 4, 7, 12].forEach((n, i) => pluck(n + 5, i * .07, .13)), over: () => [12, 7, 4, 0].forEach((n, i) => pluck(n, i * .14, .13)), best: () => [0, 4, 7, 12, 16, 19].forEach((n, i) => pluck(n + 5, i * .09, .15))
  };
})();
