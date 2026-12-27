/* Brainrot Boxing: the ring, the crowd and the gloves. The fighters themselves are in fighters.js. */
const BASE = 0.86; // how far down the ring area the fighters' feet are

/* a glove that points right, drawn 100 x 100 around its middle */
const glove = (main, dark, cuff) => `<svg viewBox="-50 -50 100 100" aria-hidden="true">
${pa('M-44-19H-24V23H-44Q-49 2-44-19Z', cuff, 4)}${li('M-37-17V21', '#0003', 4)}
${pa('M-27-24Q-20-42 8-41 44-40 46-6 47 28 14 33-10 36-27 25-32 0-27-24Z', main, 4.5)}
${pa('M-12-18Q-13-30 0-30 16-30 24-21 28-10 17-6 0-5-12-18Z', dark, 4)}
${li('M4 24Q28 24 35 6', dark, 5)}${li('M14-33q15 2 21 13', '#fff', 5)}</svg>`;
const MY_GLOVE = glove('#e2304a', '#a81531', '#fffaf0');
const FOE_GLOVE = glove('#2f86e8', '#1a549f', '#fffaf0');
const GOLD_GLOVE = glove('#ffc72e', '#d18a0a', '#fffaf0');

const POW = `<svg viewBox="-50 -50 100 100" aria-hidden="true">${pa('M0-46L11-22 34-34 28-10 48 0 28 11 35 33 11 24 0 47-11 24-35 33-28 11-48 0-28-10-34-34-11-22Z', '#ffd23c', 4)}${pa('M0-24L6-10 20-14 14-1 24 6 9 9 7 24-3 12-17 18-13 4-24-4-10-8-10-22Z', '#fff', 0)}</svg>`;
const HEART = pa('M15 27Q0 17 1 8 3 0 10 2q4 1 5 6 1-5 5-6 8-2 9 6Q30 17 15 27Z', 'currentColor', 2.6);
const DIZZY = `<svg viewBox="-60 -20 120 40" aria-hidden="true">${[[-42, 2], [0, 10], [42, 2], [-20, -9], [22, -9]].map(([x, y]) => pa(`M${x} ${y - 10}l3 7 7 0-5 5 2 7-7-4-7 4 2-7-5-5 7 0Z`, '#ffd23c', 2.4)).join('')}</svg>`;
const DODGE_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true">${li('M41 11Q20 6 12 27', 'currentColor', 7)}${`<path d="M2 22L13 40 25 24Z" fill="currentColor"/>`}</svg>`;

/* three still pictures fill the window: the wall and lights, then the crowd, then the ring. Nothing in them is redrawn
   during a fight. `floor` is where the feet are */
function wallArt(W, H, floor, u, foe) {
  const cx = W / 2, back = floor - 46 * u;
  const beam = (x, to, w) => `<path d="M${x - 14 * u} -10H${x + 14 * u}L${to + w} ${floor + 20 * u}H${to - w}Z" fill="#fff" opacity=".13"/>`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><radialGradient id="wall" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${back - 60 * u}" r="${Math.max(W, H) * 0.62}"><stop offset="0" stop-color="${foe.bg[0]}"/><stop offset=".55" stop-color="${foe.bg[1]}"/><stop offset="1" stop-color="${INK}"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#wall)"/>${beam(cx - 210 * u, cx - 80 * u, 110 * u)}${beam(cx + 210 * u, cx + 80 * u, 110 * u)}</svg>`;
}
function ringArt(W, H, floor, u, foe) {
  const deep = foe.bg[1], back = floor - 46 * u, edge = Math.min(W / 2, 330 * u), cx = W / 2;
  const top = back - 150 * u, post = (x, s) => `<g transform="translate(${x} 0)">${`<rect x="${-8 * u}" y="${top - 14 * u}" width="${16 * u}" height="${back - top + 24 * u}" rx="${4 * u}" fill="#e9edf5" stroke="${INK}" stroke-width="${3 * u}"/>`}
    ${[0, 1, 2].map((i) => `<rect x="${(s < 0 ? -4 : -14) * u}" y="${top + (8 + i * 46) * u}" width="${18 * u}" height="${26 * u}" rx="${6 * u}" fill="${['#e2304a', '#fffaf0', '#2f86e8'][i]}" stroke="${INK}" stroke-width="${3 * u}"/>`).join('')}</g>`;
  const lx = cx - edge + 14 * u, rx = cx + edge - 14 * u;
  const rope = (i, c) => { const y = top + (21 + i * 46) * u, d = `M${lx} ${y}Q${cx} ${y + 7 * u} ${rx} ${y}M${lx} ${y}L-20 ${y + 60 * u}M${rx} ${y}L${W + 20} ${y + 60 * u}`; return li(d, INK, 9 * u) + li(d, c, 5 * u); };
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="mat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dfb8"/><stop offset="1" stop-color="#fff3d8"/></linearGradient></defs>
    <path d="M${cx - edge} ${back}H${cx + edge}L${cx + edge + 90 * u} ${floor + 34 * u}H${cx - edge - 90 * u}Z" fill="url(#mat)" stroke="${INK}" stroke-width="${4 * u}"/>
    <ellipse cx="${cx}" cy="${floor - 4 * u}" rx="${Math.min(170 * u, W * 0.4)}" ry="${20 * u}" fill="${deep}" opacity=".28"/>
    <rect x="-5" y="${floor + 34 * u}" width="${W + 10}" height="${H}" fill="${foe.cab}" stroke="${INK}" stroke-width="${4 * u}"/>
    <rect x="-5" y="${floor + 34 * u}" width="${W + 10}" height="${12 * u}" fill="${foe.acc}" stroke="${INK}" stroke-width="${4 * u}"/>
    ${rope(0, '#e2304a')}${rope(1, '#fffaf0')}${rope(2, '#2f86e8')}${post(lx, -1)}${post(rx, 1)}</svg>`;
}
/* the crowd is its own picture, so it can jump without redrawing the rest */
function crowdArt(W, floor, u, foe) {
  const back = floor - 46 * u, rows = [[back - 78 * u, 0.55, 15], [back - 40 * u, 0.72, 18], [back - 2 * u, 0.9, 21]];
  const hats = ['M-12-14L-7-27-1-18ZM12-14L7-27 1-18Z', 'M-9-16Q-14-34-6-36-1-28-2-18ZM9-16Q14-34 6-36 1-28 2-18Z', 'M-13-12Q0-40 13-12Z', '', 'M-15-13h30l-6-5v-9h-18v9Z', 'M-3-16Q-6-30 0-34 6-30 3-16Z'];
  let out = '';
  rows.forEach(([y, a, r], n) => {
    const s = (r / 17) * u, step = 43 * s;
    for (let i = -1; i * step < W + step; i++) {
      const k = (i * 7 + n * 3 + 60) % 6, x = i * step + (n % 2) * step * 0.5, dy = ((i * 13 + n * 5 + 90) % 5) * 2 * u;
      out += `<path transform="translate(${x.toFixed(1)} ${(y + dy).toFixed(1)}) scale(${s.toFixed(2)})" opacity="${a}" d="M-23 60V28Q-22 14-10 13-18 6-17-3-15-18 0-18 15-18 17-3 18 6 10 13 22 14 23 28V60Z${hats[k]}"/>`;
    }
  });
  return `<svg width="${W}" height="${back + 84 * u}" viewBox="0 0 ${W} ${back + 84 * u}" fill="${INK}" aria-hidden="true">${out}<rect y="${back + 34 * u}" width="${W}" height="${60 * u}"/></svg>`;
}
