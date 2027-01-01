/* The table, the glasses and the two guests. Nothing here knows the rules */
const $ = id => document.getElementById(id);
const INK = '#2b0914';
const eyes = (x1, x2, y, r) => `<g class="eye"><ellipse cx="${x1}" cy="${y}" rx="${r}" ry="${r + 2}" fill="#fff" stroke="${INK}" stroke-width="1.5"/><ellipse cx="${x2}" cy="${y}" rx="${r}" ry="${r + 2}" fill="#fff" stroke="${INK}" stroke-width="1.5"/><g class="pup"><circle cx="${x1}" cy="${y}" r="${r * .52}" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="${r * .52}" fill="${INK}"/></g></g>
<g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path class="lid" d="M${x1 - r} ${y + 2}q${r}-9 ${2 * r} 0M${x2 - r} ${y + 2}q${r}-9 ${2 * r} 0"/><path class="x" d="M${x1 - 7} ${y - 7}l14 14m0-14l-14 14M${x2 - 7} ${y - 7}l14 14m0-14l-14 14"/></g>`;
const drops = pts => `<g fill="#8fdcff" stroke="#1b6fa5" stroke-width="1.500">${pts.map(([x, y]) => `<path class="drop" d="M${x} ${y}q-7 10 0 13q7-3 0-13Z"/>`).join('')}</g>`;
const ART = [
  { mouth: [80, 124], arm: '#1c1c26', svg: `
    <path d="M6 205q2-50 46-60h56q44 10 46 60Z" fill="#1c1c26"/><path d="M56 144h48l-24 61Z" fill="#fff"/><path d="M80 158l-20-10v22ZM80 158l20-10v22Z" fill="#b6f03c"/><circle cx="80" cy="159" r="5" fill="#7fb31c"/>
    <path d="M30 78L22 14 66 48ZM130 78l8-64-44 34Z" fill="#d9531e"/><path d="M34 60l-4-32 22 20ZM126 60l4-32-22 20Z" fill="${INK}"/>
    <path d="M80 38q46 0 58 52q-14 36-58 58q-44-22-58-58q12-52 58-52Z" fill="#ee6c2c"/>
    <path d="M22 90q26 2 40 18q12 6 18 6q6 0 18-6q14-16 40-18q-14 36-58 58q-44-22-58-58Z" fill="#fff3e0"/>
    <path d="M70 108q10-6 20 0q-2 10-10 11q-8-1-10-11Z" fill="${INK}"/>
    <path class="mouth" fill="${INK}" stroke="${INK}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>
    ${eyes(56, 104, 84, 11)}<circle cx="104" cy="84" r="17" fill="none" stroke="#ffd768" stroke-width="3.500"/><path d="M120 90q8 30-4 58" fill="none" stroke="#ffd768" stroke-width="2"/>
    <g class="brow" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"><path d="M44 66q10-6 20-1M96 63q10-5 20 1"/></g>${drops([[40, 62], [122, 58], [80, 44]])}`,
    say: { calm: 'M70 128q10 5 20 0', grin: 'M62 124q18 20 36 0Z', wait: 'M75 129a5 5 0 1 0 10 0a5 5 0 1 0-10 0', dead: 'M66 133q14-12 28 0', shut: 'M72 129h16' } },
  { mouth: [80, 92], arm: '#f4f1ea', svg: `
    <path d="M4 205q4-46 50-52h52q46 6 50 52Z" fill="#13727c"/><path d="M58 206q-6-66 2-110h40q8 44 2 110Z" fill="#fffdf6"/>
    <path d="M36 176q44 34 88 0l6 30H30Z" fill="#0d5a63"/>
    <g fill="#fff" stroke="#c9b9a4" stroke-width="1.500">${[[56, 143], [65, 149], [75, 152], [85, 152], [95, 149], [104, 143]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join('')}</g>
    <ellipse cx="80" cy="70" rx="39" ry="40" fill="#fffdf6"/>
    <path d="M36 44q44-24 88 0l-4 7q-40-16-80 0Z" fill="${INK}"/><path d="M52 38q4-28 30-28q24 0 26 28q-28-10-56 0Z" fill="#1d93a0"/><path d="M102 32q26-6 24-30q-24 2-28 26Z" fill="#b6f03c"/>
    <path d="M56 86q24-18 48 0q-6 12-24 13q-18-1-24-13Z" fill="#f59a1f"/><path class="mouth" fill="#8c3a0a" stroke="#8c3a0a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="74" cy="84" r="1.800" fill="#8c3a0a"/><circle cx="86" cy="84" r="1.800" fill="#8c3a0a"/>
    ${eyes(62, 98, 66, 9)}<g class="brow" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M52 53q8-5 17-1M91 52q9-4 17 1"/></g>${drops([[46, 58], [112, 56], [116, 74]])}`,
    say: { calm: 'M64 90q16 5 32 0', grin: 'M62 88q18 16 36 0Z', wait: 'M73 92q7-6 14 0q-7 8-14 0Z', dead: 'M64 95q16-10 32 0', shut: 'M66 91h28' } }
];
const GLASS = `<svg viewBox="0 0 60 88" aria-hidden="true"><ellipse class="ring" cx="30" cy="82" rx="28" ry="8" fill="#b6f03c" stroke="#74182c" stroke-width="2.500"/><ellipse cx="30" cy="82" rx="17" ry="4.500" fill="#dfe9ee" stroke="#7d8d99" stroke-width="2"/><path d="M30 50v31" stroke="#7d8d99" stroke-width="4"/><path d="M12 4h36q6 44-18 48Q6 48 12 4Z" fill="#eef6f9" stroke="#7d8d99" stroke-width="2.500"/><path d="M12.500 20h35q0 27-17.500 29Q12.500 47 12.500 20Z" fill="#a3122f"/><ellipse cx="30" cy="20" rx="17.500" ry="3.500" fill="#cf2f4c"/><path d="M18 27q0 10 5 15" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/></svg>`;
const SKULL = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M13 2q10 0 10 10q0 5-4 7v5H7v-5q-4-2-4-7Q3 2 13 2Z" fill="currentColor"/><g fill="#b6f03c"><circle cx="9" cy="12" r="2.800"/><circle cx="17" cy="12" r="2.800"/><path d="M13 15l2 3h-4Z"/></g></svg>';
const DROP = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M13 2q-14 19 0 22q14-3 0-22Z" fill="currentColor"/></svg>';
const HANDS = ['<svg viewBox="0 0 44 42"><rect x="2" y="6" width="10" height="30" rx="4" fill="#fff"/><path d="M10 9q26-8 32 8q-4 5-10 4q8 6 2 12q-14 6-24 0Z" fill="#ee6c2c" stroke="#a83d10" stroke-width="2"/></svg>',
  '<svg viewBox="0 0 44 42"><path d="M4 6q30-6 38 8q-6 4-10 3q8 5 4 10q-6 2-9 0q4 5 0 9q-14 2-23-2Z" fill="#fffdf6" stroke="#b9ab95" stroke-width="2"/></svg>'];
$('cast').innerHTML = `<svg id="candles" style="position:absolute;overflow:visible" width="72" height="130" viewBox="0 0 72 130" aria-hidden="true"><g fill="none" stroke="#d9a62e" stroke-width="6" stroke-linecap="round"><path d="M36 48v78M12 52q0 26 24 26q24 0 24-26M18 128h36"/></g><g fill="#fff6e6"><path d="M7 26h10v26H7ZM31 16h10v34H31ZM55 26h10v26H55Z"/></g><g id="flames" fill="#ffd768"><path d="M12 4q-9 15 0 20q9-5 0-20ZM36-6q-9 15 0 20q9-5 0-20ZM60 4q-9 15 0 20q9-5 0-20Z"/></g></svg>` +
  ART.map((a, i) => `<svg class="who" id="w${i}" style="position:absolute" viewBox="0 0 160 200" aria-hidden="true">${a.svg}</svg>`).join('');

/* ---------- where things stand ---------- */
let W = 390, H = 520, S = 1, edge = 240, dx = 117, glasses = [], hand = null;
const cx = p => W / 2 + (p ? 1 : -1) * Math.min(dx * 1.02, W / 2 - 78);
const spot = n => { const row = n / 3 | 0, k = [.84, .93, 1.03][row]; return { x: W / 2 + (n % 3 - 1) * dx * [.92, 1, 1.08][row], y: edge + (H - edge) * [.38, .67, .97][row], k }; };
const at = (g, x, y, k, r = 0) => { g.el.style.transform = `translate(${x - 30}px,${y - 88}px) rotate(${r}deg) scale(${k})`; };
const put = g => { const s = spot(g.spot); g.el.style.zIndex = 5 + (g.spot / 3 | 0); at(g, s.x, s.y, s.k); };
const sink = [0, 0];
function layout() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight;
  if (!w || !h) return;
  S = Math.min(w / 390, h / 520); W = w / S; H = h / S;
  edge = 240 + (H - 520) * .4; dx = Math.min(150, W * .3);
  Object.assign($('world').style, { width: W + 'px', height: H + 'px', transform: `scale(${S})` });
  const t = n => W / 2 + n * dx * .82, b = n => W / 2 + n * dx * 1.14, far = Math.min(1.62, W / 2 / (dx * .82));
  $('cloth').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="M0 ${edge}H${W}V${H}H0Z" fill="#fffaf0"/><path d="M${t(-far)} ${edge}H${t(-.5)}L${b(-.5)} ${H}H${b(-far)}Z" fill="#ffd9bd"/><path d="M${t(.5)} ${edge}H${t(far)}L${b(far)} ${H}H${b(.5)}Z" fill="#c3e6e6"/><path d="M0 ${edge}H${W}v5H0Z" fill="#d9c7ad"/></svg>`;
  Object.assign($('candles').style, { left: W / 2 - 36 + 'px', top: edge - 126 + 'px' });
  for (const p of [0, 1]) {
    Object.assign($('w' + p).style, { left: cx(p) - 80 + 'px', top: edge - 196 + 'px' }); pose(p);
    const plate = $('p' + p); plate.style.left = Math.max(6, Math.min(W - plate.offsetWidth - 6, cx(p) - plate.offsetWidth / 2)) + 'px'; plate.style.top = edge - 13 + 'px';
  }
  glasses.forEach(g => g.alive && g !== hand?.up && put(g));
  if (hand?.g) aim(hand.p, hand.g);
}
const pose = p => { $('w' + p).style.transform = sink[p] ? `translateY(130px) rotate(${p ? 16 : -16}deg)` : ''; };
function face(p, m) { const w = $('w' + p); w.dataset.m = m; w.querySelector('.mouth').setAttribute('d', ART[p].say[m]); sink[p] = m === 'dead'; pose(p); }
function look(p, x, y) { const a = Math.atan2(y - (edge - 110), x - cx(p)); $('w' + p).querySelector('.pup').style.transform = `translate(${Math.cos(a) * 4}px,${Math.sin(a) * 5}px)`; }
const lookAt = g => { const s = spot(g.spot); look(0, s.x, s.y - 50); look(1, s.x, s.y - 50); };
const eachOther = () => { look(0, W, edge - 110); look(1, 0, edge - 110); };
function sweat(p, on) { const c = $('w' + p).classList; c.remove('sweat'); if (on) { $('w' + p).getBoundingClientRect(); c.add('sweat'); } }
function aim(p, g) {
  const s = spot(g.spot), ox = cx(p), oy = edge - 16, x = s.x - ox, y = s.y - 48 * s.k - oy;
  Object.assign($('arm').style, { transform: `translate(${ox}px,${oy - 14}px) rotate(${Math.atan2(y, x)}rad)`, width: Math.max(10, Math.hypot(x, y) - 22) + 'px' });
}
function extend(p, g) {
  const a = $('arm'); a.style.background = ART[p].arm; a.innerHTML = HANDS[p]; a.style.transition = 'none'; hand = { p, g };
  aim(p, g); a.style.width = '0px'; a.style.visibility = 'visible'; a.getBoundingClientRect(); a.style.transition = ''; aim(p, g);
}
function retract() { $('arm').style.width = '0px'; hand = null; setTimeout(() => { if (!hand?.g) $('arm').style.visibility = 'hidden'; }, 380); }

