/* Crosswind: the drawings. The countryside is painted once per scene; only small pieces move. */
const SCENES = [ // the scene changes every 5 levels
  { name: 'morning', sky: ['#58b8ea', '#d9f3f2'], sun: '#fff3b0', far: '#7fc3a8', mid: '#57aa62', near: '#3f9447', lane: ['#8fd05a', '#7fc24d'], tree: '#2f7f45', cloud: '#ffffff' },
  { name: 'autumn', sky: ['#f59a4c', '#ffe3a8'], sun: '#fff0b8', far: '#d98a5a', mid: '#c86a35', near: '#a9572c', lane: ['#e3b64f', '#d6a640'], tree: '#b8402a', cloud: '#fff0dc' },
  { name: 'snow', sky: ['#6fa9d8', '#e8f3fa'], sun: '#ffffff', far: '#b9d3e8', mid: '#d4e4f0', near: '#a9c7dd', lane: ['#ffffff', '#ecf4fa'], tree: '#2f6b6a', cloud: '#ffffff', snow: 1 },
  { name: 'sunset', sky: ['#6d3f9c', '#ff9a76'], sun: '#ffd76b', far: '#a4538f', mid: '#7d3f7c', near: '#5e2f68', lane: ['#c0647a', '#b3586f'], tree: '#4a2459', cloud: '#ffb9a0' },
  { name: 'night', sky: ['#0f1b4d', '#3f5fa8'], sun: '#f4f1d6', far: '#2f4f8a', mid: '#23407a', near: '#1a3263', lane: ['#3a7a78', '#32706e'], tree: '#12264f', cloud: '#5c7abf', night: 1 },
];
/* the same "random" numbers every time, so a scene never jumps when the window changes size */
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function paintScene(cv, W, H, horizon, u, sc) {
  const d = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d');
  cv.width = W * d; cv.height = H * d;
  c.scale(d, d);
  const rnd = seeded(77), blob = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  let g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, sc.sky[0]); g.addColorStop(1, sc.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, horizon + 40);
  if (sc.night) for (let i = 0; i < 90; i++) { c.fillStyle = '#fff'; c.globalAlpha = 0.3 + rnd() * 0.7; blob(rnd() * W, rnd() * horizon, 0.6 + rnd() * 1.3); }
  c.globalAlpha = 1;
  // sun or moon
  const sx = W * 0.17, sy = horizon - 118 * u;
  c.fillStyle = sc.sun; c.globalAlpha = 0.25; blob(sx, sy, 46 * u); c.globalAlpha = 1; blob(sx, sy, 32 * u);
  // clouds
  c.fillStyle = sc.cloud;
  for (let x = W * 0.3, i = 0; x < W + 100; x += (210 + rnd() * 90) * u, i++) {
    const y = horizon - (150 + (i % 2) * 70) * u, k = (0.7 + rnd() * 0.5) * u;
    c.globalAlpha = sc.night ? 0.35 : 0.85;
    c.beginPath();
    for (const [a, b, r] of [[-34, 0, 15], [-12, -10, 21], [15, -5, 18], [36, 2, 12]]) { c.moveTo(x + (a + r) * k, y + b * k); c.arc(x + a * k, y + b * k, r * k, 0, 7); }
    c.fill(); c.fillRect(x - 36 * k, y + 0 * k, 74 * k, 14 * k);
  }
  c.globalAlpha = 1;
  // hills, far to near
  const hills = (col, base, size, wave, off) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, horizon + 60 * u);
    for (let x = 0; x <= W + 8; x += 8) { const q = (x - W / 2) / (wave * u) + off; c.lineTo(x, horizon + base * u - size * u * (0.5 + 0.35 * Math.sin(q) + 0.15 * Math.sin(q * 2.3 + 1))); }
    c.lineTo(W, horizon + 60 * u); c.fill();
  };
  hills(sc.far, 14, 88, 150, 0.6);
  hills(sc.mid, 26, 62, 105, 3.4);
  // mill tower, under the turning sails
  const mx = millX(W, u), my = horizon - 62 * u;
  c.fillStyle = sc.night ? '#c9cfe6' : '#fff4e0';
  c.beginPath(); c.moveTo(mx - 9 * u, my); c.lineTo(mx + 9 * u, my); c.lineTo(mx + 15 * u, horizon + 6 * u); c.lineTo(mx - 15 * u, horizon + 6 * u); c.fill();
  c.fillStyle = '#c8402f'; c.beginPath(); c.moveTo(mx - 12 * u, my + 1); c.lineTo(mx, my - 15 * u); c.lineTo(mx + 12 * u, my + 1); c.fill();
  c.fillStyle = '#5b3a2a'; c.fillRect(mx - 4 * u, horizon - 12 * u, 8 * u, 18 * u);
  // the tree line leaves a gap behind the target
  for (let x = -20; x < W + 30; x += (17 + rnd() * 16) * u) {
    const gap = Math.abs(x - W / 2) / u; if (gap < 60 || Math.abs(x - mx) < 24 * u) { rnd(); continue; }
    const s = (15 + rnd() * 15) * u, y = horizon + 24 * u;
    c.fillStyle = sc.tree;
    if (sc.snow || sc.night) {
      c.beginPath(); c.moveTo(x, y - s * 2.6); c.lineTo(x + s * 0.8, y); c.lineTo(x - s * 0.8, y); c.fill();
      if (sc.snow) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - s * 2.6); c.lineTo(x + s * 0.32, y - s * 1.55); c.lineTo(x, y - s * 1.75); c.lineTo(x - s * 0.32, y - s * 1.55); c.fill(); }
    } else { c.fillRect(x - 2 * u, y - s, 4 * u, s); blob(x, y - s * 1.35, s * 0.8); blob(x + s * 0.5, y - s, s * 0.55); blob(x - s * 0.5, y - s, s * 0.55); }
  }
  // the ground, then the mown lane running to the target
  const top = horizon + 20 * u;
  c.fillStyle = sc.near; c.fillRect(0, top, W, H - top);
  const deep = H - top, wide = (y) => (34 + 190 * ((y - top) / (420 * u))) * u;
  for (let i = 0; i < 12; i++) {
    const a = top + deep * (i / 12) ** 1.9, b = top + deep * ((i + 1) / 12) ** 1.9;
    c.fillStyle = sc.lane[i % 2]; c.beginPath();
    c.moveTo(W / 2 - wide(a), a); c.lineTo(W / 2 + wide(a), a); c.lineTo(W / 2 + wide(b) + 1, b + 1); c.lineTo(W / 2 - wide(b) - 1, b + 1); c.fill();
  }
  // tufts and flowers beside the lane
  for (let i = 0; i < 150; i++) {
    const q = rnd() ** 0.7, y = top + 12 * u + (deep - 12 * u) * q, side = rnd() < 0.5 ? -1 : 1, x = W / 2 + side * (wide(y) + (12 + rnd() * W / 2)), s = (2 + 6 * q) * u;
    c.strokeStyle = sc.lane[1]; c.lineWidth = Math.max(1, s * 0.3); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 0.7, y - s * 1.5); c.moveTo(x, y); c.lineTo(x + s * 0.1, y - s * 1.9); c.moveTo(x, y); c.lineTo(x + s * 0.8, y - s * 1.4); c.stroke();
    if (i % 4 === 0 && !sc.snow) { c.fillStyle = ['#fff', '#ffcf33', '#ff7a8a'][i % 3]; blob(x + s * 0.1, y - s * 2, s * 0.45); }
  }
}
const millX = (W, u) => W / 2 + Math.min(W * 0.36, 260 * u);

/* ---------- pieces that move ---------- */
const INK = '#16283f';
document.getElementById('mill').innerHTML = [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><path d="M0 0V-52" stroke="#5b3a2a" stroke-width="4"/><path d="M1-14H17V-52H1Z" fill="#fffaf0" stroke="#5b3a2a" stroke-width="2.500"/><path d="M1-27H17M1-40H17" stroke="#5b3a2a" stroke-width="1.500"/></g>`).join('') + '<circle r="6" fill="#5b3a2a"/>';
document.getElementById('sock').innerHTML = `<path d="M0 0V108" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
  <g id="tube"><g><path d="M0-13 62-6V6L0 13Z" fill="#fffaf0"/><path d="M0-13 13-11.500V11.500L0 13ZM26-10 38-8.700V8.700L26 10ZM50-7.300 62-6V6L50 7.300Z" fill="#e2362f"/><path d="M0-13 62-6V6L0 13Z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g></g><circle r="5" fill="${INK}"/>`;
document.getElementById('target').innerHTML = `<ellipse cy="196" rx="112" ry="13" fill="#0003"/>
  <path d="M-38 60-78 196M38 60 78 196M0 60V182" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="M-38 60-78 196M38 60 78 196M0 60V182" stroke="#a5683a" stroke-width="10" stroke-linecap="round"/>
  <g id="face"><circle r="113" fill="#e6bf6b" stroke="${INK}" stroke-width="5"/><circle r="106" fill="none" stroke="#c99a45" stroke-width="3" stroke-dasharray="9 5"/>
  ${[['#fffaf0', 100], ['#26374d', 81], ['#2f8fd8', 62], ['#e2362f', 43], ['#ffcf33', 24]].map(([f, r]) => `<circle r="${r}" fill="${f}" stroke="${INK}" stroke-width="1.500"/>`).join('')}
  <circle r="8" fill="#fff3b0" stroke="${INK}" stroke-width="1.500"/><g id="stuck"></g></g><g id="aimed"></g>`;
document.getElementById('cross').innerHTML = `<circle r="40" fill="none" stroke="${INK}" stroke-width="12"/><circle r="40" fill="none" stroke="#fffaf0" stroke-width="7"/><circle class="run" r="40" pathLength="1" stroke-dasharray="1 1" transform="rotate(-90)"/>
  <path d="M0-33V-10M0 33V10M-33 0H-10M33 0H10" stroke="${INK}" stroke-width="7"/><path d="M0-34V-11M0 34V11M-34 0H-11M34 0H11" stroke="#fffaf0" stroke-width="3.200"/><circle r="4" fill="#e2362f" stroke="#fffaf0" stroke-width="1.500"/>`;
const ARROW = `<path d="M0 8V118" stroke="${INK}" stroke-width="6"/><path d="M0 8V118" stroke="#e9b872" stroke-width="3"/><path d="M0-3 6 11H-6Z" fill="#dfe7ee" stroke="${INK}" stroke-width="2"/><path d="M0 88-9 98V120L0 112 9 120V98Z" fill="#e2362f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
document.getElementById('shot').innerHTML = ARROW;
/* an arrow in the target, seen from behind; x and y are out of 100 */
const stuckArrow = (x, y, fresh) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(x / 8).toFixed(1)})"><g class="${fresh ? 'new' : ''}"><circle r="3.500" fill="${INK}"/><path d="M0 0 2 26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M0 0 2 26" stroke="#e9b872" stroke-width="3" stroke-linecap="round"/><path d="M1 13-7 18-6 33 2 27 10 33 9 18Z" fill="#e2362f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></g></g>`;

/* where the last arrow was aimed, so you can see how far the wind took it; k keeps it the same size at any distance */
const aimMark = (x, y, k) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})"><circle r="11" fill="none" stroke="${INK}" stroke-width="6"/><circle r="11" fill="none" stroke="#fffaf0" stroke-width="3" stroke-dasharray="5 3.640"/><circle r="3" fill="#fffaf0" stroke="${INK}" stroke-width="1.500"/></g>`;

/* The bow, held flat in front of you. pull goes from 0 (at rest) to 1 (all the way back). */
const BOW = { w: 330, h: 190 };
function paintBow(cv, u, pull, loaded) {
  const d = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d'), k = u * d;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(k, 0, 0, k, (BOW.w / 2) * k, BOW.h * k);
  c.lineCap = c.lineJoin = 'round';
  const tx = 146 - 20 * pull, ty = -62 + 26 * pull, ny = -62 + 66 * pull, gy = -122;
  const line = (col, w, f) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); f(); c.stroke(); };
  const string = () => { c.moveTo(-tx, ty); c.lineTo(0, ny); c.lineTo(tx, ty); };
  line(INK, 4, string); line('#fffaf0', 2, string);
  if (loaded) {
    const tip = ny - 118;
    line(INK, 9, () => { c.moveTo(0, ny); c.lineTo(0, tip); });
    line('#e9b872', 5, () => { c.moveTo(0, ny); c.lineTo(0, tip); });
    c.fillStyle = '#dfe7ee'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, tip - 17); c.lineTo(8, tip + 3); c.lineTo(-8, tip + 3); c.closePath(); c.stroke(); c.fill();
    c.fillStyle = '#e2362f';
    c.beginPath(); c.moveTo(0, ny - 36); c.lineTo(-12, ny - 24); c.lineTo(-12, ny + 2); c.lineTo(0, ny - 8); c.lineTo(12, ny + 2); c.lineTo(12, ny - 24); c.closePath(); c.stroke(); c.fill();
  }
  const limbs = () => { for (const s of [-1, 1]) { c.moveTo(s * 20, gy); c.bezierCurveTo(s * 66, gy - 16, s * (tx - 24), gy + 8, s * (tx - 4), ty - 6); c.quadraticCurveTo(s * tx, ty + 4, s * (tx + 10), ty - 4); } };
  line(INK, 17, limbs); line('#b5622b', 10, limbs); line('#e39a52', 3, limbs);
  const grip = () => { c.moveTo(-26, gy - 1); c.quadraticCurveTo(0, gy + 9, 26, gy - 1); };
  line(INK, 25, grip); line('#7a2f2a', 17, grip);
  line('#ffcf33', 4, () => { for (const x of [-27, 27]) { c.moveTo(x, gy - 9); c.lineTo(x, gy + 7); } });
}
