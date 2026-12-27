/* Heat Check art. Everything is drawn in "scene units": 400 wide, 640 tall, floor at the bottom. */
const INK = '#1b1022';
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (inner, box = '0 0 60 60') => `<svg viewBox="${box}" aria-hidden="true">${inner}</svg>`;

const ballShape = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 20})"><circle r="20" fill="#ff8a2b" ${LINE}/><path d="M-20 0h40M0-20v40M-14-14q9 14 0 28M14-14q-9 14 0 28" fill="none" stroke="${INK}" stroke-width="2.4"/></g>`;
const BALL = svg(`<g class="flame"><path d="M30 -8q4 13 16 20 15 11 14 26Q56 62 30 62T0 38q0-11 9-19 1 7 6 9Q13 8 30-8Z" fill="#ffd23c" ${LINE}/><path d="M30 8q14 12 20 28 0 20-20 20T10 36Q16 20 30 8Z" fill="#ff5a1f"/></g>${ballShape(30, 33, 23)}`);

// the pigeon who can ball
const HERO = () => svg(`<path d="M8 104q-10 8-4 20 20-2 30-16Z" fill="#5d6c93" ${LINE}/><path d="M46 122v14M70 122v14" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M46 122v14M70 122v14" stroke="#ff8a5c" stroke-width="4" stroke-linecap="round"/><path d="M36 139q1-9 11-7l5 7ZM61 139q1-9 11-7l5 7Z" fill="#fff" ${LINE}/><path d="M22 100Q20 58 58 56q36 2 36 40 0 30-36 30-32 0-36-26Z" fill="#8a9cc6" ${LINE}/><path d="M34 82q24 14 50 0l4 24q-28 14-58 0Z" fill="#ff4470" ${LINE}/><text x="59" y="107" text-anchor="middle" font-size="20" fill="#fff" class="tx">00</text><path d="M32 70Q22 18 58 14q34 4 28 54-26 14-54 2Z" fill="#8a9cc6" ${LINE}/><path d="M34 68q24 12 52 0l-1 9q-24 11-50 0Z" fill="#4fd1a5"/><path d="M31 34q28-11 55 0v9q-28-10-55 0Z" fill="#fff" ${LINE}/><circle cx="47" cy="50" r="9" fill="#fff" ${LINE}/><circle cx="72" cy="50" r="9" fill="#fff" ${LINE}/><circle cx="49" cy="51" r="4.5" fill="${INK}"/><circle cx="70" cy="51" r="4.5" fill="${INK}"/><path class="brow" d="M38 41l14 6M81 41l-14 6" ${LINE}/><path d="M52 59q8-6 15 0l-7 12Z" fill="#ffb03c" ${LINE}/><path d="M90 90q20-6 18-30" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="M90 90q20-6 18-30" fill="none" stroke="#6e7fab" stroke-width="10" stroke-linecap="round"/>`, '-2 6 130 136');

const BOARD = svg(`<path d="M20 4h80v56H20Z" fill="#fff" ${LINE}/><rect x="44" y="24" width="32" height="24" fill="none" stroke="#ff5a1f" stroke-width="4"/><path d="M56 60h8v8h-8Z" fill="#888" ${LINE}/>`, '0 0 120 110');
const NET = svg(`<path d="M38 68h44l-8 34H46Z" fill="#ffffff30"/><path d="M38 68l12 34M50 68l8 34M62 68l-2 34M72 68l-8 34M82 68 70 102M42 80h36M45 91h30" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M34 67h52" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M35 67h50" stroke="#ff5a1f" stroke-width="5" stroke-linecap="round"/>`, '0 0 120 110');

/* A real perspective view, in feet. The camera stands CAM_BACK feet behind the shooter.
   x: left or right of the hoop, z: distance from the baseline, y: height. */
const FOCAL = 900, EYE = 5.5, HORIZON = 270, CAM_BACK = 16;
const project = (shooterZ, x, z, y = 0) => {
  const d = CAM_BACK + shooterZ - z;
  return [200 + x * FOCAL / d, HORIZON + (EYE - y) * FOCAL / d];
};
// where the hoop is on screen, for a spot this many feet from the baseline. unit: size of one unit of the hoop art
const hoopAt = shooterZ => {
  const d = CAM_BACK + shooterZ - 5.25;
  return { x: 200, y: project(shooterZ, 0, 5.25, 10)[1], unit: 6 * FOCAL / d / 80 };
};

const FANS = ['#8a9cc6', '#b9a3d8', '#6e7fab', '#e6d9ee', '#c98fb0'];
// i: place in the row, k: size. From full court everyone is smaller
const crowdSize = shooterZ => shooterZ > 60 ? .6 : 1;
const fan = (x, y, n, i = Math.round(x / 34), k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-13 34V2Q-13-14 0-14T13 2V34Z" fill="${FANS[Math.abs((i * 7 + n) % 5)]}" stroke="${INK}" stroke-width="2.5"/><circle cx="-5" r="3.6" fill="#fff"/><circle cx="5" r="3.6" fill="#fff"/><circle cx="-5" cy=".6" r="1.8" fill="${INK}"/><circle cx="5" cy=".6" r="1.8" fill="${INK}"/><path d="M-3 5h6l-3 5Z" fill="#ffb03c"/></g>`;
// front-row fans left of the pole, who jump up over their seated selves. They end where the rail begins
const fansTop = shooterZ => project(shooterZ, 0, -5)[1] - 50 * crowdSize(shooterZ);
const JUMPERS = [0, 1].map(k => svg([0, 1, 2].map(i => fan(34 * (i * 2 + k), 17, 0)).join('').replaceAll('M-13 34V2', 'M-13 17V2').replaceAll('V34Z', 'V17'), '-17 0 204 46'));

// the still part of the picture, drawn once per spot: sky, city, crowd and floor
function courtSVG(shooterZ, left, top, width, height) {
  const right = left + width, bottom = top + height;
  const near = shooterZ + CAM_BACK - 9; // nothing closer than 9 feet to the camera is drawn
  const pt = (x, z, y) => project(shooterZ, x, Math.min(z, near), y).map(n => n.toFixed(1)).join(' ');
  const path = pts => 'M' + pts.map(([x, z]) => pt(x, z)).join('L');
  const arc = (cz, r, from, to) => Array.from({ length: 41 }, (_, i) => { const a = from + (to - from) * i / 40; return [Math.sin(a) * r, cz + Math.cos(a) * r]; });
  const white = 'stroke="#fff3df" stroke-width="3.5" fill="none" stroke-linejoin="round"';
  const wall = project(shooterZ, 0, -5)[1], size = crowdSize(shooterZ), rail = wall - 30 * size, base = project(shooterZ, 0, 0)[1];

  let city = '';
  const start = Math.floor(left / 74) - 1, end = Math.ceil(right / 74);
  for (let i = start; i <= end; i++) {
    const k = ((i % 7) + 7) % 7, x = i * 74, h = [150, 235, 110, 190, 265, 130, 205][k], w = [70, 62, 74, 66, 58, 74, 70][k];
    city += `<path d="M${x} ${wall}V${wall - h - 50}h${w}V${wall}Z" fill="${k % 2 ? '#2c1f63' : '#382877'}"/>`;
    for (let j = 0; j < h / 34 - 1; j++) for (const c of [12, 38]) if ((k * 3 + j * 5 + c) % 4) city += `<path d="M${x + c} ${wall - h - 34 + j * 34}h10v14h-10Z" fill="#ffcf5a" opacity="${(k + j + c) % 3 ? .75 : .3}"/>`;
  }
  // fans behind the rail: more pigeons
  const row = (y, shift, n) => {
    let s = '';
    for (let i = Math.floor((left - 20) / 34 / size); i * 34 * size < right + 20; i++) s += fan((i * 34 + shift) * size, y, n, i, size);
    return s;
  };
  let signs = '';
  for (let i = Math.floor((left - 200) / 240 / size) - 1; i <= (right - 200) / 240 / size; i++) signs += `<text x="${200 + (i * 240 + 120) * size}" y="${rail + 22 * size}" text-anchor="middle" font-size="${19 * size}" fill="#ffd23c" font-family="DISP">Dandito Games</text>`;
  let bulbs = '', wire = '';
  for (let x = Math.floor(left / 200) * 200 - 100; x < right + 100; x += 200) {
    wire += `M${x} 30q100 70 200 0`;
    for (const t of [.1, .3, .5, .7, .9]) bulbs += `<circle cx="${x + 200 * t}" cy="${30 + 140 * t * (1 - t) + 5}" r="4.5" fill="#ffe59a"/>`;
  }
  let boards = '';
  for (let z = 3; z < near; z += 4) boards += `M${left} ${project(shooterZ, 0, z)[1].toFixed(1)}H${right}`;

  const paint = [[-8, 0], [-8, 19], [8, 19], [8, 0]];
  const angle = Math.acos(8.75 / 23.75); // where the three-point arc meets the straight corner lines
  const three = [[-22, 0], ...arc(5.25, 23.75, -angle, angle), [22, 0]];
  return `<svg viewBox="${left} ${top} ${width} ${height}" preserveAspectRatio="none"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a4a"/><stop offset=".6" stop-color="#4a2a7e"/><stop offset="1" stop-color="#b0487a"/></linearGradient></defs>
<path d="M${left} ${top}H${right}V${wall}H${left}Z" fill="url(#sky)"/><circle cx="${Math.min(right - 60, 520)}" cy="${Math.max(top + 150, 40)}" r="30" fill="#fff0c2"/>
${city}<path d="${wire}" fill="none" stroke="${INK}" stroke-width="2"/>${bulbs}
${row(wall - 76 * size, 17, 2)}${row(wall - 50 * size, 0, 0)}
<path d="M${left} ${rail}H${right}V${wall}H${left}Z" fill="#5a2296"/><path d="M${left} ${rail}H${right}" stroke="${INK}" stroke-width="5"/>${signs}
<path d="M${left} ${wall}H${right}V${bottom}H${left}Z" fill="#a8412a"/>
<path d="M${pt(-25, 0)}L${pt(25, 0)}L${pt(25, near)}L${pt(-25, near)}Z" fill="#e08a4c"/><path d="${boards}" stroke="${INK}" stroke-width="1.5" opacity=".12"/>
<path d="${path(paint)}Z" fill="#7b3fd0"/><path d="${path(paint)}" ${white}/><path d="${path(arc(19, 6, 0, Math.PI * 2))}" ${white}/>
<path d="${path(three)}" ${white}/>${shooterZ > 40 ? `<path d="${path(arc(47, 6, 0, Math.PI * 2))}Z" fill="#7b3fd0" ${white.replace('fill="none"', '')}/><path d="${path([[-25, 47], [25, 47]])}" ${white}/>` : ''}
${shooterZ > 60 ? `<path d="${path([[-8, 94], [-8, 75], [8, 75], [8, 94]])}Z" fill="#7b3fd0" ${white.replace('fill="none"', '')}/><path d="${path(arc(75, 6, 0, Math.PI * 2))}" ${white}/><path d="${path(three.map(([x, z]) => [x, 94 - z]))}" ${white}/>` : ''}
<path d="${path([[-25, near], [-25, 0], [25, 0], [25, near]])}" ${white}/>
<path d="M${200 - 7 * size} ${base}V${hoopAt(shooterZ).y - 20 * hoopAt(shooterZ).unit}h${14 * size}V${base}Z" fill="#3a2f55" ${LINE}/></svg>`;
}
