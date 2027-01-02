/* Paper cut-outs on a pink cutting mat. Every player is something you can write with */
const INK = '#25121b', PAPER = '#fffdf6';
const line = (d, w = 2.6, more = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const fill = (d, c, w = 2.6) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const dot = (x, y, r = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>`;
// each tool: [outline of the whole shape, what is drawn on it]
const TOOLS = [
  ['M16 30 30 4l14 26v46H16Z', // pencil
    fill('M16 30h28v46H16Z', '#ffcf2e') + fill('M16 30 30 4l14 26-5 4-4.500-4-4.500 4-4.500-4-5 4Z', '#f3cd9c') + fill('M25.700 12 30 4l4.300 8Z', INK) + fill('M16 66h28v10H16Z', '#f2738f') + dot(25, 44) + dot(36, 44) + line('M25 53q5.500 5 11 0')],
  ['M21 20 24 5h12l3 15h6v56H15V20Z', // crayon
    fill('M21 20 24 5h12l3 15Z', '#2f7be0') + fill('M15 20h30v56H15Z', '#4d97f5') + line('M15 27h30M15 69h30', 2.2) + line('M22 41h7M33 41h7', 3) + dot(26, 45) + dot(37, 45) + line('M27 55h9')],
  ['M44 3C20 6 10 26 17 50l6 8-5 18 4 1 7-17c17-6 24-34 15-57Z', // quill
    line('M23 56 19 77', 4) + fill('M44 3C20 6 10 26 17 50l7 9c20-3 29-32 20-56Z', '#f7f1e2') + line('M40 11Q24 30 23 58M17 40l7 2M44 27l-9 3M41 39l-9 2', 1.6) + eye(25, 30) + eye(37, 30) + dot(26, 31, 2) + dot(36, 31, 2) + line('M28 42q4-3 8 0')],
  ['M21 17V5h16v12q9 3 9 12v47H14V29q0-9 7-12Z', // spray can
    fill('M22 5h14v12H22Z', '#fff') + dot(33, 10, 2) + fill('M14 29q0-12 16-12t16 12Z', '#c9ced6') + fill('M14 29h32v47H14Z', '#ff8a2b') + fill('M19 38h10l-1 7h-8ZM31 38h10l-1 7h-8Z', INK, 1.5) + line('M28 39h4') + line('M24 54q7 6 13-1') + line('M14 67h32', 2.2)],
  ['M21 32V14L37 4v28h4v44H17V32Z', // lipstick
    fill('M21 34V14L37 4v30Z', '#e0246b') + fill('M18 32h22v14H18Z', '#f4c64a') + fill('M15 46h28v30H15Z', '#3b2431') + `<g fill="none" stroke="${PAPER}" stroke-width="2.400" stroke-linecap="round"><path d="M20 56q3.500 4 7 0M31 56q3.500 4 7 0"/></g><path d="M24 65q5-4 5 0 0-4 5 0-5 6-10 0Z" fill="#ff6fa5"/>`],
  ['M22 18 24 5l13 4-1 9 8 8v50H14V26Z', // highlighter
    fill('M23 18 24 5l13 4-1 9Z', '#e9ff5a') + fill('M14 27l9-9h13l8 9v49H14Z', '#8fd630') + line('M14 64h30', 2.2) + eye(23, 40) + eye(36, 40) + dot(23, 41) + dot(36, 41) + `<path d="M23 51h13q-1 8-6.500 8T23 51Z" fill="${INK}"/>`],
  ['M30 3 46 42l-7 15v19H21V57l-7-15Z', // pen nib
    fill('M21 55h18v21H21Z', '#262c63') + fill('M30 3 46 42l-7 15H21l-7-15Z', '#b9c6dc') + line('M30 4v20', 1.8) + dot(30, 26, 2.4) + dot(24, 39) + dot(36, 39) + line('M20 34l7 2M40 34l-7 2') + line('M26 49q4-3 8 0')],
  ['M30 3q17 15 14 33l-7 8 3 32H20l3-32-7-8Q13 18 30 3Z', // paintbrush
    fill('M24 50h12l3 26H21Z', '#c98a4b') + fill('M21 42h18v10H21Z', '#cfd4db') + fill('M30 3q17 15 14 33l-5 7H21l-5-7Q13 18 30 3Z', '#8a5bd6') + dot(25, 26) + dot(36, 26) + line('M22 20q3-2 5 0M34 20q3-2 5 0', 2) + `<circle cx="30.500" cy="35" r="3" fill="${INK}"/>`],
  ['M26 18 28 4h5l2 14q11 5 11 17v41H14V35q0-12 12-17Z', // ketchup
    fill('M25 19 28 4h5l3 15Z', '#fff') + fill('M14 35q0-12 11-17h11q10 5 10 17v41H14Z', '#e3382b') + fill('M18 52h24v17H18Z', PAPER, 2) + line('M21 32l7 3M39 32l-7 3') + dot(25, 39) + dot(36, 39) + line('M25 62q5.500-5 11 0', 2.4)],
  ['M13 27V5h34v22l7 9v36H6V36Z', // typewriter
    fill('M14 5h32v28H14Z', PAPER) + line('M20 12h20M20 18h14', 1.8) + fill('M6 36l7-9h34l7 9v36H6Z', '#1fa394') + fill('M3 29h54v7H3Z', INK, 1) + dot(23, 45) + dot(37, 45) + `<path d="M14 54h32v11H14Z" fill="${INK}"/><path d="M17.500 57.500h25M19 61.500h22" stroke="${PAPER}" stroke-width="2.400" stroke-dasharray="2.600 2.200"/>`]
];
const SPOOK = ['M8 74V32Q8 6 30 6t22 26v42l-7-6-7 6-8-6-8 6-7-6Z', fill('M8 74V32Q8 6 30 6t22 26v42l-7-6-7 6-8-6-8 6-7-6Z', '#eef3ff') + dot(23, 32, 3.6) + dot(38, 32, 3.6) + `<ellipse cx="30.500" cy="44" rx="4" ry="5.500" fill="${INK}"/>` + `<g transform="rotate(24 50 26)">${fill('M46 10h7v24l-3.500 7-3.500-7Z', '#ffcf2e', 2)}</g>`];
const tool = ([shape, more]) => `<svg class="tool" viewBox="-4 -2 68 84" aria-hidden="true"><path d="${shape}" fill="${PAPER}" stroke="${PAPER}" stroke-width="9" stroke-linejoin="round"/>${more}</svg>`;
const writer = (c) => tool(TOOLS[c]);
const GHOST_FACE = tool(SPOOK);
const HEART = '<svg class="heart" viewBox="0 0 26 24" aria-hidden="true"><path d="M13 22C-6 9 4-2 13 5c9-7 19 4 0 17Z" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round"/></svg>';
// the name of the game, cut out of magazines: [letter, lettering, paper, ink, turn]
const CUT = [[['W', 1, '#ffe14a', INK, -5], ['H', 3, INK, '#fff', 3], ['O', 2, '#fff', '#d4204f', -3]],
  [['W', 2, '#2f62d9', '#fff', 3], ['R', 1, '#fff', INK, -4], ['O', 3, '#d4204f', '#fff', 5], ['T', 1, INK, '#ffe14a', -2], ['E', 2, '#ffe14a', INK, 4]],
  [['T', 3, '#fff', '#2f62d9', -4], ['H', 2, '#d4204f', '#fff', 3], ['I', 1, '#fff', INK, -3], ['S', 3, '#ffe14a', INK, 4], ['?', 1, INK, '#fff', 9]]];
const NAME = `<h1 class="cut" aria-label="Who Wrote This">${CUT.map((w) => `<span aria-hidden="true">${w.map(([l, f, bg, c, r]) => `<i class="c${f}" style="background:${bg};color:${c};rotate:${r}deg">${l}</i>`).join('')}</span>`).join('')}</h1>`;
const LINEUP = (all) => `<div class="lineup" aria-hidden="true">${all.map(writer).join('')}</div>`;
