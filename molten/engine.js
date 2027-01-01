/* Molten: the glass and the orders. No drawing in here.
   The glass is a row of radii along the pipe's axis (x, in units of about a hand's width), closed by a round tip.
   It bends under its own weight in its own frame, so a turning piece gets pulled every way at once and stays straight */
export const N = 64, NECK = 0.15;
export const TUNE = {
  lives: 3, winBack: 0.95,
  blow: [0.13, 0.5], spread: 0.3, pressure: 1.35, // growth a second from soft to full breath, how wide a breath swells the glass, seconds to full breath
  safe: 0.72, strain: 3.6, relax: 1.3,             // past this pressure the glass strains
  maxR: 0.98, squeeze: 7, tool: 2.1,
  sag: 0.088, centre: 0.15, drop: 1.15, friction: 0.34, maxSpin: 20,
  close: 0.016, closeWords: 0.06,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export { clamp, smooth };

/* A smooth line through [t, r] points that never swings past them */
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
  for (let i = 0; i < n; i++) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return Float32Array.from({ length: N + 1 }, (_, k) => {
    const t = k / N; let i = 0; while (i < n - 2 && t > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], u = (t - pts[i][0]) / h, v = 1 - u;
    return (1 + 2 * u) * v * v * pts[i][1] + u * v * v * h * m[i] + u * u * (3 - 2 * u) * pts[i + 1][1] + u * u * (u - 1) * h * m[i + 1];
  });
}
export const cap = (b, L) => Math.min(0.75 * b[N], 0.5 * L);
export function radius(b, L, x) {
  if (x < 0 || x >= L) return 0;
  const f = x / L * N, i = Math.min(N - 1, f | 0), r = b[i] + (b[i + 1] - b[i]) * (f - i), c = cap(b, L), e = (x - L + c) / c;
  return e > 0 ? r * Math.sqrt(Math.max(0, 1 - e * e)) : r;
}

export class Glass {
  constructor(part, heatTime) {
    this.part = part; this.L = part.L0 || part.L; this.time = heatTime; this.heat = 1; this.awake = false; this.wait = 0;
    const blob = Math.min(0.25, 0.2 + 0.05 * (1.7 / this.L));
    this.b = curve([[0, NECK], [0.12, 0.2], [0.55, blob], [1, blob * 0.9]]);
    this.d = Float32Array.from(this.b); this.v = new Float32Array(N + 1); this.dL = this.L; this.vL = 0;
    this.bz = 0; this.by = 0; this.th = 0; this.om = 5;
    this.p = 0; this.hold = 0; this.strain = 0; this.touch = null; this.dead = ''; this.grown = 0; this.fixed = false;
  }
  get soft() { return this.heat <= 0 ? 0 : 0.3 + 0.7 * smooth(0, 0.65, this.heat); }
  get bend() { return Math.hypot(this.bz, this.by); }
  get droop() { return this.bz * Math.sin(this.th) + this.by * Math.cos(this.th); } // how far down the tip hangs right now
  get(x) { return radius(this.b, this.L, x); }
  /* touch: { kind: 'blow' | 'squeeze' | 'pull', x, y (from the axis there), vy } or null */
  step(dt) {
    const { b } = this, soft = this.soft, t = this.touch;
    if (t && !this.awake) this.awake = true;
    if (!this.awake && (this.wait += dt) > 5) this.awake = true;
    if (this.awake && !this.fixed) this.heat = Math.max(0, this.heat - dt / this.time);
    /* turning: the finger rolls the front of the glass along with it */
    if (t && t.kind !== 'squeeze' && Math.abs(t.vy) > 0.25) {
      const want = clamp(t.vy / Math.max(0.24, this.get(clamp(t.x, 0.1, this.L * 0.85))), -TUNE.maxSpin, TUNE.maxSpin);
      if (want * this.om >= 0 ? Math.abs(want) > Math.abs(this.om) : Math.abs(this.om) < 2.5) /* the stroke back doesn't brake it */ this.om += (want - this.om) * (1 - Math.exp(-dt * 14));
    }
    this.om *= Math.exp(-dt * TUNE.friction); this.th = (this.th + this.om * dt) % (Math.PI * 2);
    /* breath */
    const blowing = t?.kind === 'blow' && soft > 0;
    if (blowing) {
      this.hold += dt; this.p = Math.min(1, this.p + dt / TUNE.pressure);
      const rate = (TUNE.blow[0] + TUNE.blow[1] * this.p) * soft * smooth(0.05, 0.22, this.hold), x0 = clamp(t.x, 0.1, this.L - 0.04); let top = 0;
      for (let i = 0; i <= N; i++) { const q = (i / N * this.L - x0) / TUNE.spread, add = rate * Math.exp(-(Math.abs(q) ** 2.6) * 0.8) * dt; b[i] += add; this.v[i] += add * 2.2; }
      for (let i = 0; i <= N; i++) top = Math.max(top, b[i]);
      this.grown += rate * dt; this.spot = x0;
      if (this.p > TUNE.safe) this.strain += dt * (this.p - TUNE.safe) * TUNE.strain * (this.heat < 0.3 ? 1.5 : 1);
      if (top > TUNE.maxR) this.strain += dt * 2;
    } else { this.hold = 0; this.p = Math.max(0, this.p - dt * 4); this.strain = Math.max(0, this.strain - dt * TUNE.relax); }
    if (this.strain >= 1) this.dead ||= 'burst';
    /* squeezing: a round wooden tool, pressed in from outside. Slow where the glass is stiff */
    this.press = 0;
    if (t?.kind === 'squeeze' && soft > 0) {
      const room = Math.max(0.09, Math.abs(t.y)), k = 1 - Math.exp(-dt * TUNE.squeeze * soft);
      for (let i = 0; i <= N; i++) { const dx = i / N * this.L - t.x, most = room + dx * dx * TUNE.tool; if (b[i] > most && Math.abs(dx) < 0.5) { const go = (b[i] - most) * k; b[i] -= go; this.v[i] -= go * 1.5; this.press = Math.max(this.press, go / dt); } }
      if (t.x > this.L && t.x < this.L + 0.3) this.press = 0;
    }
    if (t?.kind === 'pull' && soft > 0) {
      const to = clamp(t.x - t.grab, 0.8, 2.6), go = clamp((to - this.L) * 6, -0.8, 0.8) * soft * dt, was = this.L;
      this.L += go; const thin = (was / this.L) ** 0.35; for (let i = 0; i <= N; i++) b[i] = NECK + (b[i] - NECK) * (i / N < 0.1 ? 1 : thin);
    }
    /* skin: evens out the small bumps, and the glass stays as narrow as the pipe where it holds on */
    const k = Math.min(0.24, dt * soft * 2.4); let prev = b[0];
    for (let i = 1; i < N; i++) { const own = b[i]; b[i] += k * (prev + b[i + 1] - 2 * own); prev = own; }
    b[N] += k * (b[N - 1] - b[N]);
    for (let i = 0; i <= N; i++) b[i] = clamp(b[i], 0.07, NECK + i / N * this.L * 3.2);
    /* weight */
    const g = TUNE.sag * soft * (1 + 1.9 * this.bend) * (this.part.droop ? 1.6 : 1) * dt * (this.awake ? 1 : 0), c = Math.exp(-dt * TUNE.centre * Math.abs(this.om) * soft);
    this.bz = (this.bz + g * Math.sin(this.th)) * c; this.by = (this.by + g * Math.cos(this.th)) * c;
    if (this.bend > TUNE.drop) this.dead ||= 'drop';
    this.jelly(dt);
  }
  /* What is drawn runs after the real shape on springs, so the glass wobbles like something liquid */
  jelly(dt) {
    const { b, d, v } = this, stiff = 190 + 900 * (1 - this.soft), damp = Math.exp(-dt * (9 + 16 * (1 - this.soft)));
    for (let s = 0; s < 2; s++) {
      const h = dt / 2; let prev = d[0] - b[0];
      for (let i = 1; i <= N; i++) { const off = d[i] - b[i], next = i < N ? d[i + 1] - b[i + 1] : off; v[i] += (-stiff * off + 2600 * (prev + next - 2 * off) * 0.5) * h; prev = off; }
      for (let i = 1; i <= N; i++) d[i] = Math.max(0.05, d[i] + v[i] * h);
    }
    for (let i = 0; i <= N; i++) v[i] *= damp;
    d[0] = b[0]; this.vL = (this.vL + (this.L - this.dL) * stiff * dt) * damp; this.dL += this.vL * dt;
  }
}

/* How much of the two outlines is shared, from 0 to 1, and which stretches of the wanted outline are right (for lighting it up) */
export function compare(g, words) {
  const P = g.part, n = 80, X = Math.max(g.L, P.L), slack = words ? TUNE.closeWords : TUNE.close, off = Math.abs(g.bend - (P.droop || 0)) * (P.droop ? 0.6 : 1), hit = new Uint8Array(n); let err = 0, all = 0;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * X; if (x < (P.cut || 0)) { hit[i] = 2; continue; }
    const r = g.get(x), R = radius(P.b, P.L, x), side = Math.min(off * (x / X) ** 2, 0.3), e = Math.max(0, Math.abs(r - R) - slack) + Math.max(0, side - 0.02);
    err += e; all += Math.max(r, R); hit[i] = R && e < 0.03 + R * 0.03 ? 1 : 0;
  }
  return { match: clamp(1 - err / all, 0, 1), hit, X };
}

/* ---------- the orders ---------- */
const part = (L, pts, more = {}) => {
  const b = curve(pts); for (let k = 0; k < 40; k++) { let was = b[0]; for (let i = 1; i < N; i++) { const own = b[i]; b[i] += 0.25 * (was + b[i + 1] - 2 * own); was = own; } } // no corners that glass can't make
  return { L, pts, b, ...more };
};
const C = { aqua: [0.25, 0.8, 0.78], ruby: [0.9, 0.13, 0.2], amber: [0.96, 0.58, 0.1], cobalt: [0.16, 0.32, 0.92], green: [0.2, 0.68, 0.3], violet: [0.56, 0.26, 0.86], clear: [0.8, 0.92, 0.95], pink: [0.98, 0.45, 0.6], white: [1, 0.98, 0.93] };
const LIST = [
  { name: 'A simple bowl', say: 'For soup. Nothing fancy.', time: 32, bar: 65, color: C.aqua, band: C.white, parts: [part(1.3, [[0, 0.15], [0.12, 0.36], [0.32, 0.7], [0.55, 0.74], [0.8, 0.68], [1, 0.56]], { cut: 0.42 })] },
  { name: 'An ornament', say: 'Round as you can make it.', time: 28, bar: 70, color: C.ruby, band: C.amber, parts: [part(1.55, [[0, 0.15], [0.2, 0.18], [0.42, 0.56], [0.64, 0.72], [0.84, 0.72], [1, 0.7]], { cut: 0.08 })], ring: 1 },
  { name: 'A tumbler', say: 'Straight sides, please.', time: 26, bar: 74, color: C.cobalt, band: C.clear, parts: [part(1.75, [[0, 0.15], [0.12, 0.34], [0.26, 0.48], [0.5, 0.5], [0.8, 0.49], [1, 0.46]], { cut: 0.42 })] },
  { name: 'A vase', say: 'Slim neck, big belly.', time: 26, bar: 76, color: C.violet, band: C.pink, parts: [part(2, [[0, 0.15], [0.1, 0.36], [0.22, 0.44], [0.42, 0.22], [0.68, 0.62], [0.85, 0.55], [1, 0.38]], { cut: 0.34 })] },
  { name: 'A bottle', say: 'Tall. Pull it out long.', time: 26, bar: 78, color: C.green, band: C.green, parts: [part(2.3, [[0, 0.15], [0.15, 0.16], [0.34, 0.18], [0.52, 0.4], [0.72, 0.46], [1, 0.44]], { cut: 0.1, L0: 1.65 })] },
  { name: 'A decanter', say: 'You get one good look at the drawing.', time: 23, bar: 74, mode: 'fade', color: C.clear, band: C.amber, parts: [part(2.05, [[0, 0.15], [0.2, 0.2], [0.42, 0.24], [0.62, 0.52], [0.84, 0.8], [1, 0.72]], { cut: 0.1 })] },
  { name: 'A swan', say: 'Body first, then a neck with a bend in it.', time: 22, bar: 76, color: C.white, band: C.pink, scene: 'swan', parts: [part(1.75, [[0, 0.15], [0.2, 0.36], [0.48, 0.58], [0.74, 0.44], [1, 0.16]], { say: 'The body' }), part(2.1, [[0, 0.15], [0.3, 0.17], [0.66, 0.13], [0.88, 0.25], [1, 0.22]], { say: 'The neck. Stop turning it and let it hang.', droop: 0.62, L0: 1.6, time: 20, bar: 72 })] },
  { name: 'No drawing', say: '“Like a pear. Slim at the pipe, medium in the middle, fat near the end.”', time: 23, bar: 68, mode: 'words', color: C.green, band: C.amber, parts: [part(1.8, [[0, 0.15], [0.14, 0.24], [0.45, 0.42], [0.76, 0.72], [1, 0.56]])] },
  { name: 'A gourd', say: 'Two bellies, one waist.', time: 21, bar: 82, color: C.amber, band: C.ruby, parts: [part(2, [[0, 0.15], [0.14, 0.38], [0.28, 0.48], [0.46, 0.22], [0.7, 0.68], [0.86, 0.64], [1, 0.46]], { cut: 0.06 })] },
  { name: 'A chandelier', say: 'Three drops, and they have to match.', time: 14, bar: 82, color: C.clear, band: C.cobalt, scene: 'chandelier', parts: ['First drop', 'Second drop', 'Last drop'].map((say) => part(1.45, [[0, 0.15], [0.25, 0.2], [0.5, 0.42], [0.74, 0.54], [1, 0.3]], { say })) },
];
export const SIZES = [['slim', 0.22], ['medium', 0.45], ['fat', 0.72]];
const NAMES = ['A tall thing', 'A lumpy one', 'A strange jar', 'A lamp', 'A genie’s house', 'A perfume bottle', 'A museum piece', 'A trophy', 'A potion bottle', 'Something odd'], SAYS = ['My aunt collects these.', 'Don’t ask what it’s for.', 'It’s a gift.', 'The last one fell.', 'I saw it in a dream.', 'Same as the one I broke.'];
/* After the ten set orders: new shapes, less time and a stricter eye */
export function order(n, rnd = Math.random) {
  if (n <= LIST.length) return { n, mode: 'line', ...LIST[n - 1] };
  const pick = (a) => a[rnd() * a.length | 0], k = n - LIST.length, mode = k % 5 === 3 ? 'words' : k % 5 === 1 ? 'fade' : 'line', L = mode === 'words' ? 1.9 : 1.6 + rnd() * 0.65; let z;
  do z = [rnd() * 3 | 0, rnd() * 3 | 0, rnd() * 3 | 0]; while (z[0] === z[1] && z[1] === z[2]);
  const r = z.map((i) => SIZES[i][1] * (mode === 'words' ? 1 : 0.88 + rnd() * 0.2)), cols = Object.values(C);
  return {
    n, mode, name: mode === 'words' ? 'No drawing' : pick(NAMES), say: mode === 'words' ? `“${SIZES[z[0]][0][0].toUpperCase() + SIZES[z[0]][0].slice(1)} by the pipe, ${SIZES[z[1]][0]} in the middle, ${SIZES[z[2]][0]} near the end.”` : pick(SAYS),
    time: Math.max(10, 20 - k * 0.6), bar: mode === 'words' ? 72 : Math.min(93, 82 + k * 0.8) | 0, color: pick(cols), band: pick(cols),
    parts: [part(L, [[0, 0.15], [0.2, r[0]], [0.5, r[1]], [0.8, r[2]], [1, r[2] * 0.75]], { L0: mode === 'line' && k % 2 === 0 ? L - 0.45 : L })],
  };
}
