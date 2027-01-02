/* Color sums. A color is [r, g, b], 0 to 255, or 'rrggbb' where it's stored */
const toHex = (c) => c.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
const fromHex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
function toRgb([h, s, v]) { const f = (n) => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)]; } // hue 0 to 360, the rest 0 to 1
function toHsv([r, g, b], was = [0, 0, 0]) { // a gray has no hue, so it keeps the one it had
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  if (!v) return [was[0], was[1], 0];
  if (!d) return [was[0], 0, v / 255];
  const h = v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return [(h * 60 + 360) % 360, d / v, v / 255];
}
function toLab(c) {
  const [r, g, b] = c.map((n) => (n /= 255) > .04045 ? ((n + .055) / 1.055) ** 2.4 : n / 12.92), f = (t) => t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116;
  const x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047), y = f(.2126729 * r + .7151522 * g + .072175 * b), z = f((.0193339 * r + .119192 * g + .9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/* How different two colors look to people: CIEDE2000, the paint and print trade's formula. 0 is the same, 2 can just be seen */
function apart(one, two) {
  const [L1, a1, b1] = one, [L2, a2, b2] = two, rad = Math.PI / 180, p7 = (c) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const G = .5 * (1 - p7((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2)), x1 = a1 * (1 + G), x2 = a2 * (1 + G), C1 = Math.hypot(x1, b1), C2 = Math.hypot(x2, b2);
  const hue = (x, b) => x || b ? (Math.atan2(b, x) / rad + 360) % 360 : 0, h1 = hue(x1, b1), h2 = hue(x2, b2), gray = !(C1 * C2);
  let dh = gray ? 0 : h2 - h1; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
  const H = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * rad), L = (L1 + L2) / 2, C = (C1 + C2) / 2;
  const h = gray ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  const T = 1 - .17 * Math.cos((h - 30) * rad) + .24 * Math.cos(2 * h * rad) + .32 * Math.cos((3 * h + 6) * rad) - .2 * Math.cos((4 * h - 63) * rad);
  const l = (L2 - L1) / (1 + .015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2)), c = (C2 - C1) / (1 + .045 * C), k = H / (1 + .015 * C * T);
  return Math.sqrt(l * l + c * c + k * k - Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad) * 2 * p7(C) * c * k);
}
/* Accuracy in tenths of a percent: 100 for the very same color, about 98 when it takes a close look, 75 to 85 for the wrong red, near 20 for the wrong color */
const accuracy = (a, b) => Math.round(1000 / (1 + (apart(toLab(fromHex(a)), toLab(fromHex(b))) / 24) ** 1.5));
