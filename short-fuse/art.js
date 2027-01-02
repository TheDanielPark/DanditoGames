/* Printed like an old matchbox label: a few flat inks, thick black lines and hatching */
const INK = '#1c1512', PAPER = '#f7e8c6';
const HEADS = ['#e8432a', '#ffc12e', '#3fa9d6', '#62b45a', '#f487a8', '#8f67c7', '#f58a2c', '#f4ead2', '#23a393', '#a8693f'];
const ink = (d, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const dot = (x, y, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
// what makes each match somebody: [face, drawn over the head]
const FACES = [
  dot(38, 42) + dot(60, 42) + ink('M31 34l11 3M67 34l-11 3') + `<path d="M34 54q7-7 15-1 8-6 15 1-7 7-15 2-8 5-15-2Z" fill="${INK}"/>`, // mustache
  ink('M31 41h-4M71 41h4M46 41h6') + `<circle cx="38.500" cy="42" r="8" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><circle cx="59.500" cy="42" r="8" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>` + dot(40, 42, 2.8) + dot(58, 42, 2.8) + ink('M42 58q7 5 14 0'), // glasses
  ink('M33 42q5-6 10 0M55 42q5-6 10 0') + `<path d="M37 52h24q-2 12-12 12t-12-12Z" fill="${INK}"/><path d="M41 52h16v4H41Z" fill="${PAPER}"/>`, // big grin
  `<path d="M28 36l44-7v5l-6 2q1 13-8 12-8-1-7-10l-23 3Z" fill="${INK}"/>` + dot(37, 45) + ink('M42 58q8 3 14-3'), // eyepatch
  dot(38, 43) + dot(60, 43) + ink('M33 38l-5-3M35 35l-3-5M65 38l5-3M63 35l3-5', 2.6) + `<path d="M43 55q6-4 12 0-6 8-12 0Z" fill="${INK}"/><circle cx="30" cy="51" r="4" fill="#d9486f"/><circle cx="68" cy="51" r="4" fill="#d9486f"/>`, // lashes
  ink('M32 39h12M54 39h12', 4) + dot(39, 44) + dot(61, 44) + ink('M42 58h14'), // unimpressed
  `<path d="M27 37h19l-2 11H31ZM52 37h19l-4 11H54Z" fill="${INK}"/>` + ink('M44 39h10') + ink('M31 40l4 5M56 40l4 5', 1.8).replaceAll(INK, PAPER) + ink('M41 58q9 5 15-3'), // sunglasses
  `<circle cx="61" cy="42" r="9" fill="none" stroke="${INK}" stroke-width="3"/>` + ink('M69 47q5 9 2 18', 2) + dot(38, 42) + dot(61, 42) + ink('M32 33q6-4 11 0') + ink('M43 58q6 3 11-1'), // monocle
  dot(38, 42) + dot(60, 42) + ink('M40 55q9 7 18 0') + `<path d="M44 57.500h10v8H44Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.400"/>` + ink('M49 58v7', 1.8) + [[30, 50], [34, 53], [68, 50], [64, 53]].map(([x, y]) => dot(x, y, 1.3)).join(''), // buck teeth
  dot(38, 42) + dot(60, 42) + `<path d="M29 50q20 7 40 0 2 22-20 23-22-1-20-23Z" fill="${INK}"/><path d="M42 58q7 5 14 0Z" fill="${PAPER}"/>` // beard
];
const FLAME = `<g class="flame"><path d="M49 24C34 20 34 6 45-3c0 6 4 6 5 2 1-5-2-9 1-15 3 9 16 15 15 28-1 8-9 12-17 12Z" fill="#ffc12e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M50 22c-7-2-8-9-2-14 1 4 4 3 5 0 4 4 6 12-3 14Z" fill="#f7f0d8"/></g>`;
// a player: how = 'hot' (has the bomb), 'out' (burnt) or nothing
function match(c, how = '') {
  const out = how === 'out', wood = out ? '#3a302b' : '#eec98b', head = out ? '#4a403b' : HEADS[c];
  return `<svg class="match ${how}" viewBox="${how === 'hot' ? '8 -20 82 128' : out ? '12 -18 74 124' : '12 8 74 100'}" aria-hidden="true">${how === 'hot' ? FLAME : ''}
    <path d="M39 64h20v${out ? '20l-6 3-3-5-5 4-6-3' : 41}${out ? '' : 'H39'}Z" fill="${wood}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>${out ? '' : ink('M45 82v17M52 78v13', 1.6)}
    <path d="M49 14c18 0 29 12 29 30S67 75 49 75 20 62 20 44s11-30 29-30Z" fill="${head}" stroke="${INK}" stroke-width="3.500"/>
    ${out ? ink('M33 37l9 9M42 37l-9 9M56 37l9 9M65 37l-9 9', 3.4) + ink('M42 60q7-6 14 0') + `<path d="M50 10q-9-6-2-13t-1-12" fill="none" stroke="#8d8079" stroke-width="4" stroke-linecap="round" class="smoke"/>`
      : ink('M29 30q6-9 15-10M28 37v-1', 3.2).replace(INK, '#fff8') + FACES[c]}
    ${how === 'hot' ? '<path d="M15 26q-6 8 0 11 6-3 0-11ZM84 22q-6 8 0 11 6-3 0-11Z" fill="#bfe9f5" stroke="#1c1512" stroke-width="2.400"/>' : ''}</svg>`;
}
const star = (x, y, a, b, n, turn = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const t = Math.PI * i / n + turn, r = i % 2 ? b : a * (i % 4 ? .8 : 1); return `${(x + Math.sin(t) * r).toFixed(1)} ${(y - Math.cos(t) * r).toFixed(1)}`; }).join('L') + 'Z';
const SPARK = `<g class="spark"><path d="${star(162, 24, 25, 9, 8)}" fill="#ffc12e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${star(162, 24, 11, 5, 6)}" fill="#fff6dc"/></g>`;
const HATCH = Array.from({ length: 11 }, (_, i) => { const a = .25 + i * .14, r = 69, x = 92 + Math.cos(a) * r, y = 122 + Math.sin(a) * r, k = 1 - .2 - .11 * Math.sin(i / 10 * Math.PI) * 2; return `M${x.toFixed(1)} ${y.toFixed(1)}L${(92 + Math.cos(a - .1) * r * k).toFixed(1)} ${(122 + Math.sin(a - .1) * r * k).toFixed(1)}`; }).join('');
const BOMB = `<svg class="bomb" viewBox="0 0 196 204" aria-hidden="true">
  <path d="M118 52C124 26 142 44 160 26" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M118 52C124 26 142 44 160 26" fill="none" stroke="${PAPER}" stroke-width="7" stroke-linecap="round"/><path d="M118 52C124 26 142 44 160 26" fill="none" stroke="#b5813f" stroke-width="7" stroke-dasharray="3 5"/>
  <circle cx="92" cy="122" r="76" fill="${INK}"/><path d="M91 49 129 41l8 27-38 12Z" fill="#4b3d36" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="m99 56 22-5" stroke="#9c8b7d" stroke-width="4" stroke-linecap="round"/>
  <path d="M36 126c-3-34 19-56 44-59-21 11-33 29-34 56-1 8-9 10-10 3Z" fill="${PAPER}"/><circle cx="43" cy="144" r="5.500" fill="${PAPER}"/><path d="${HATCH}" stroke="#8b7a6c" stroke-width="3.200" stroke-linecap="round"/>
  ${SPARK}</svg>`;
const BOOM = `<svg class="burst" viewBox="0 -45 400 390" aria-hidden="true"><path d="${star(200, 150, 192, 104, 15)}" fill="${INK}" transform="translate(5 7)"/><path d="${star(200, 150, 192, 104, 15)}" fill="#ffc12e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${star(200, 150, 142, 82, 13, .2)}" fill="#f0532b"/><path d="${star(200, 150, 104, 70, 11, .1)}" fill="${PAPER}"/></svg>`;
const HERO = `<svg viewBox="0 0 340 214" aria-hidden="true"><g stroke="#ffc12e" stroke-opacity=".28" stroke-width="13">${Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1.03 + i * .094); return `<path d="M${170 + Math.cos(a) * 96} ${170 + Math.sin(a) * 96}L${170 + Math.cos(a) * 205} ${170 + Math.sin(a) * 205}"/>`; }).join('')}</g>
  <svg x="2" y="96" width="84" height="114" viewBox="0 0 84 114">${match(1)}</svg><svg x="252" y="96" width="84" height="114" viewBox="0 0 84 114">${match(4)}</svg><svg x="76" y="4" width="196" height="204" viewBox="0 0 196 204">${BOMB}</svg></svg>`;
const MINI = (on) => `<svg class="life ${on ? '' : 'used'}" viewBox="0 0 14 26" aria-hidden="true"><path d="M5 10h4v15H5Z" fill="${on ? '#eec98b' : 'none'}" stroke="currentColor" stroke-width="1.600"/><ellipse cx="7" cy="7" rx="5" ry="6" fill="${on ? '#e8432a' : 'none'}" stroke="currentColor" stroke-width="1.600"/></svg>`;
