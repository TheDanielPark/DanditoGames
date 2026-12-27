/* On the Dot: the rules. No drawing here, so the difficulty can be simulated on its own.
   All tuning is in this file. */

/* How far from zero a stop may land, in seconds: 0.40, 0.35, 0.30, then a little less every level or two */
const marginOf = (level) => (level < 3 ? [0.4, 0.35][level - 1] : Math.max(0.1, Math.round(30 * 0.975 ** (level - 3)) / 100));
/* Every 5th level the clock stays in full view, but the margin is tiny */
const sharpMargin = (level) => Math.max(0.05, Math.round(100 * (0.11 - level * 0.002)) / 100);

/* What one level asks for.
   secs: where the countdown starts (5 to 15). seen: how long the numbers stay before they are gone.
   whole: no decimals. sway: the clock rocks. odd: it ticks at the wrong speed in the dark. */
function levelSpec(level, random = Math.random) {
  const sharp = level % 5 === 0;
  const lo = Math.min(10, 5 + Math.floor(level / 6)), hi = Math.min(15, Math.floor(6 + level * 0.6));
  const step = level > 10 ? 0.5 : 1; // later countdowns can start on a half second
  let secs = lo + Math.floor(random() * ((hi - lo) / step + 1)) * step;
  if (level === 1) secs = 5;
  const spec = { level, secs, margin: sharp ? sharpMargin(level) : marginOf(level), seen: Infinity, sharp, whole: false, sway: false, odd: 0 };
  if (sharp || level === 1) return spec;
  const hidden = Math.min(0.9, 0.2 + 0.04 * Math.max(0, level - 3)); // the share of the countdown spent in the dark
  spec.seen = Math.max(1.2, Math.round(secs * (1 - hidden) * 10) / 10);
  const turn = level % 5;
  spec.sway = level > 5 && (turn === 1 || level > 15);
  spec.whole = level > 5 && (turn === 2 || level > 20);
  if (level > 3 && (turn > 2 || level > 15)) spec.odd = random() < 0.5 ? 0.72 : 1.35;
  return spec;
}

/* error: seconds after zero (below 0 is early). Judged on the same hundredths the player is shown. */
function judge(spec, error) {
  const off = Math.round(error * 100) / 100 || 0, size = Math.abs(off);
  return { off, ok: size <= spec.margin, dot: size <= 0.03, close: size <= spec.margin + 0.08 };
}
if (typeof module !== 'undefined') module.exports = { levelSpec, judge, marginOf };
