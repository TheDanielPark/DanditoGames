/* Cut-paper drawings, used on both screens. Each fits a 64 by 64 square */
const SHOW_ART = [
  // dinosaur skull
  '<path fill="#f3ead2" d="M6 30Q8 13 28 12q18-1 27 9l3 9-10 5H33l-2 7-16-2Q5 38 6 30Z"/><path fill="#f3ead2" d="M12 45l20 2 22-6 2 6-20 8H18Z"/><path fill="#1b1f5e" d="M17 22a5 5 0 1 0 .1 0ZM46 21l6 3-6 2ZM34 37l3 6 3-6 3 6 3-6 3 5 3-6Z"/>',
  // vase
  '<path fill="#1f8f86" d="M24 6h16l-3 9q15 8 14 22-2 15-12 21H25Q15 52 13 37q-1-14 14-22Z"/><path fill="#ffd25a" d="M13 32h38l1 7H13ZM24 6h16l-1 4H25Z"/><path fill="none" stroke="#0e4b52" stroke-width="3" d="M15 45l5-4 6 4 6-4 6 4 6-4 5 4"/>',
  // mummy case
  '<path fill="#e2a52b" d="M32 3q12 0 13 13l6 7-6 33q-13 8-26 0l-6-33 6-7Q20 3 32 3Z"/><path fill="#2a56c6" d="M22 17l-3 13h7ZM42 17l3 13h-7ZM18 37h28l-1 5H19ZM20 48h24l-1 5H21Z"/><path fill="#7a3d13" d="M25 11h14v11q-7 8-14 0Z"/><path fill="#fff" d="M27 15h4v2h-4ZM33 15h4v2h-4Z"/>',
  // knight helmet
  '<path fill="#8d9bb5" d="M13 56V30Q14 9 32 9t19 21v26Q32 63 13 56Z"/><path fill="#c9d3e4" d="M13 30Q14 9 32 9v50q-11 0-19-3Z"/><path fill="#1b1f5e" d="M16 27h32v6H16ZM35 39h3v3h-3ZM41 39h3v3h-3ZM35 46h3v3h-3ZM41 46h3v3h-3Z"/><path fill="#e0342b" d="M30 10Q33-1 48 3q-7 2-8 9Z"/>',
  // globe
  '<path fill="#7a4420" d="M28 48h8v7h10v5H18v-5h10Z"/><circle cx="32" cy="28" r="21" fill="#3e9fe0"/><path fill="#5cc26a" d="M18 13q9-7 16-5l-2 8-7 3 1 7-7 5-6-4q0-9 5-14ZM35 24l12-3 5 9-6 12-7 3-1-9-5-5Z"/>',
  // sailing ship
  '<path fill="#7a4420" d="M5 43h54q-3 14-12 15H17Q8 56 5 43Z"/><path fill="#4b2710" d="M30 6h4v38h-4Z"/><path fill="#fff6e0" d="M29 9v30H9Q24 29 29 9ZM36 13q3 17 18 26H36Z"/><path fill="#e0342b" d="M34 3l12 4-12 4Z"/>',
  // marble head
  '<path fill="#f1f3fa" d="M22 41q-9-8-6-21Q20 6 34 7q14 2 14 16l4 8-5 2q1 10-9 10v5q9 3 11 11H14q1-10 9-12Z"/><path fill="#b9c1da" d="M16 20Q20 6 34 7q10 1 13 9-10-3-13 3-3 5-1 9-7-2-9 4-7-4-8-12ZM14 59q1-10 9-12l2 12Z"/><circle cx="42" cy="25" r="2.500" fill="#1b1f5e"/>',
  // stone giant
  '<path fill="#76808f" d="M18 59l-2-33Q15 5 32 5t16 21l-2 33Z"/><path fill="#4a5263" d="M18 21h28l-2 6H36l2 14H26l2-14h-8ZM24 47h16v4H24Z"/>',
  // meteorite
  '<path fill="#5b4a72" d="M10 38l6-20 17-9 16 7 7 18-9 18-19 5-14-7Z"/><path fill="#8b75a8" d="M16 18l17-9 16 7-12 5-13 3Z"/><path fill="#33264a" d="M23 34a5 5 0 1 0 .1 0ZM41 28a4 4 0 1 0 .1 0ZM38 43a3 3 0 1 0 .1 0Z"/><path fill="#ffb53d" d="M30 27l3 6-4 5 5 7-9-6 4-5Z"/>',
  // violin
  '<path fill="#33190b" d="M30 2h5v34h-5Z"/><path fill="#c4581b" d="M32 24q12 0 11 9-1 4-4 6 7 3 7 11 0 11-14 11T18 50q0-8 7-11-3-2-4-6-1-9 11-9Z"/><path fill="#33190b" d="M30 24h5v22h-5ZM25 50h15v3H25ZM23 38l3 7h-2ZM42 38l-3 7h2Z"/>',
  // penguin
  '<path fill="#20264d" d="M32 4q14 0 15 17l6 21-6-3q0 17-15 18-15-1-15-18l-6 3 6-21Q18 4 32 4Z"/><path fill="#fff" d="M32 20q11-7 10 6 1 26-10 27-11-1-10-27-1-13 10-6Z"/><path fill="#ff9a1f" d="M28 22h8l-4 7ZM20 56h11v4H17ZM33 56h11l3 4H33Z"/><path fill="#20264d" d="M25 18h3v4h-3ZM36 18h3v4h-3Z"/>',
  // teapot
  '<path fill="#e5507f" d="M16 26h30q9 24-6 30H22Q7 50 16 26Z"/><path fill="none" stroke="#e5507f" stroke-width="5" d="M46 30q14-3 11 9-2 8-12 8"/><path fill="#e5507f" d="M15 42Q8 40 7 24l-4-3 9-1q2 12 6 13Z"/><path fill="#fff" d="M27 34a5 5 0 1 0 .1 0ZM38 42a4 4 0 1 0 .1 0ZM15 23h32v4H15Z"/><path fill="#8b1f48" d="M20 22q11-9 22 0ZM29 11h5v6h-5Z"/>',
  // pyramid
  '<path fill="#f0bd4c" d="M32 7L3 56h38Z"/><path fill="#a9721b" d="M32 7l29 41-20 8Z"/><path fill="none" stroke="#c98f2a" stroke-width="2.500" d="M23 23h12M16 34h21M9 46h30"/>',
  // grandfather clock
  '<path fill="#6d2f1c" d="M16 6l16-5 16 5v17h-4v32h5v6H15v-6h5V23h-4Z"/><circle cx="32" cy="15" r="9" fill="#fff6e0"/><path fill="none" stroke="#1b1f5e" stroke-width="2.500" d="M32 9v6l4 3"/><path fill="#2b0f08" d="M25 29h14v23H25Z"/><path fill="#ffd25a" d="M31 29h2v12h-2ZM32 39a5 5 0 1 0 .1 0Z"/>',
  // rocket
  '<path fill="#e0342b" d="M20 36L9 48v9l13-8ZM44 36l11 12v9l-13-8Z"/><path fill="#f1f3fa" d="M32 2q15 13 13 31l-4 18H23l-4-18Q17 15 32 2Z"/><path fill="#e0342b" d="M32 2q8 7 11 15H21Q24 9 32 2Z"/><circle cx="32" cy="28" r="6" fill="#3e9fe0"/><path fill="#ffb53d" d="M26 52h12l-6 11Z"/>',
  // cactus
  '<path fill="#2f9150" d="M26 48V12q0-7 6-7t6 7v18h5v-9q0-4 4-4t4 4v11q0 7-6 7h-7v9ZM26 34h-7q-6 0-6-6v-7q0-4 4-4t4 4v5h5Z"/><path fill="#e2703a" d="M17 45h30l-4 16H21Z"/><path fill="#ff7bb0" d="M27 3h10l-3 6h-4Z"/>',
];
const SHOWS = SHOW_ART.length;
const LOOT_ART = [
  ['the Moon Diamond', '<path fill="#8fe9ff" d="M16 12h32l12 15-28 32L4 27Z"/><path fill="#d9f8ff" d="M16 12h16l-10 15H4ZM32 12h16l-6 15H22Z"/><path fill="#3cb9e6" d="M42 27h18L32 59Z"/>'],
  ['the Tiny King’s crown', '<path fill="#ffc62e" d="M6 18l13 13L32 9l13 22 13-13-5 36H11Z"/><path fill="#d98a10" d="M11 46h42l-1 8H12Z"/><path fill="#e0342b" d="M32 33a5 5 0 1 0 .1 0Z"/><path fill="#fff" d="M6 14a3.500 3.500 0 1 0 .1 0ZM32 5a3.500 3.500 0 1 0 .1 0ZM58 14a3.500 3.500 0 1 0 .1 0Z"/>'],
  ['the Golden Duck', '<path fill="#ffc62e" d="M40 8q13 1 12 14-1 6-5 9 9 1 13-4-1 27-26 28Q10 55 7 35q14 5 21-3 1-3 0-9 1-15 12-15Z"/><path fill="#ff7a1f" d="M51 17l11 4-10 5Z"/><circle cx="43" cy="18" r="2.800" fill="#1b1f5e"/><path fill="#e09a12" d="M23 39q14 7 25-2-3 12-14 12-8 0-11-10Z"/>'],
  ['the Oldest Cheese', '<path fill="#ffd23c" d="M4 34L48 12q12 6 12 20v22H4Z"/><path fill="#ffe991" d="M4 34L48 12q12 6 12 20Z"/><path fill="#d99a10" d="M18 42a5 5 0 1 0 .1 0ZM38 38a4 4 0 1 0 .1 0ZM48 45a4.500 4.500 0 1 0 .1 0Z"/>'],
  ['the Emperor’s Egg', '<path fill="#e5347b" d="M32 4q18 14 18 33T32 58Q14 56 14 37T32 4Z"/><path fill="none" stroke="#ffd25a" stroke-width="4" d="M15 34l8 6 9-7 9 7 8-6M18 22h28"/><path fill="#ffd25a" d="M22 56h20l3 5H19Z"/><path fill="#fff" d="M32 43a3 3 0 1 0 .1 0Z"/>'],
  ['the Weeping Portrait', '<path fill="#d99a10" d="M8 4h48v56H8Z"/><path fill="#2b5b63" d="M14 10h36v44H14Z"/><path fill="#f3c9a5" d="M32 16q10 0 10 13T32 44 22 29t10-13Z"/><path fill="#33190b" d="M21 34q-3-21 11-21t11 21q-3-13-11-14-8 1-11 14ZM16 54q3-10 16-10t16 10Z"/><path fill="#5fd0ff" d="M27 30l2 6h-4ZM37 30l2 6h-4Z"/>'],
];
const PEOPLE_ART = {
  thief: '<path fill="#11131f" d="M20 57h10v5H18ZM34 57h10l2 5H34Z"/><path fill="#fff" d="M17 36q15-7 30 0l1 22H16Z"/><path fill="#11131f" d="M16 40h32v5H16ZM16 50h32v5H16Z"/><circle cx="32" cy="22" r="15" fill="#f6c79f"/><path fill="#11131f" d="M17 19h30v8q-7 4-12 0h-6q-5 4-12 0Z"/><path fill="#fff" d="M22 21h6v4h-6ZM36 21h6v4h-6Z"/><path fill="#11131f" d="M17 17Q17 3 32 3t15 14Z"/>',
  guard: '<path fill="#0e1b4d" d="M19 57h10v5H17ZM35 57h10l2 5H35Z"/><path fill="#2a49c4" d="M15 37q17-8 34 0l1 21H14Z"/><path fill="#ffd25a" d="M22 43l3 2 3-2-1 4 1 3h-6l1-3ZM31 37h3v20h-3Z"/><circle cx="32" cy="24" r="14" fill="#c98a62"/><path fill="#0e1b4d" d="M14 17q1-13 18-13t18 13l-3 3H17Z"/><path fill="#ffd25a" d="M29 8h6v6h-6Z"/><path fill="#33190b" d="M22 30q10-6 20 0-10 5-20 0Z"/><path fill="#11131f" d="M25 23h3v3h-3ZM36 23h3v3h-3Z"/>',
};
/* Signs for the locked case. Many are close to each other, so they have to be described well. Lines in a 40 by 40 square */
const GLYPH_ART = [
  'M20 6a14 14 0 1 0 .1 0M20 17v6', 'M20 6a14 14 0 1 0 .1 0M14 20h12', 'M20 6a14 14 0 1 0 .1 0M14 14l12 12M26 14L14 26',
  'M28 7a14 14 0 1 0 0 26a11 11 0 0 1 0-26', 'M12 7a14 14 0 1 1 0 26a11 11 0 0 0 0-26', 'M28 7a14 14 0 1 0 0 26a11 11 0 0 1 0-26M31 20h.1',
  'M20 6l15 27H5Z', 'M20 34L5 7h30Z', 'M20 6l15 27H5ZM20 19v6',
  'M20 5v30M8 14l12-9 12 9', 'M20 5v30M8 26l12 9 12-9', 'M20 5v30M9 12h22M13 24h14',
  'M4 20q16-20 32 0-16 20-32 0M20 17v6', 'M4 20q16-20 32 0-16 20-32 0M10 34h20',
  'M6 12l7 8 7-8 7 8 7-8M6 26l7 8 7-8 7 8 7-8', 'M6 20l7 8 7-8 7 8 7-8',
];
const GLYPHS = GLYPH_ART.length;
const svg = (inner, size = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 3}" height="${size * 3}">${inner}</svg>`;
const glyph = (i) => svg(`<path d="${GLYPH_ART[i]}" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>`, 40);
const picture = (inner) => { const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(svg(inner)); return img; };
const PICS = { shows: SHOW_ART.map(picture), loot: LOOT_ART.map((l) => picture(l[1])), thief: picture(PEOPLE_ART.thief), guard: picture(PEOPLE_ART.guard) };
