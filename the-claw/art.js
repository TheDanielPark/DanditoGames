/* The Claw: every drawing. Plushies and orbs are SVG, painted once into small canvases and then reused. */
const INK = '#2a1238';
const o = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eyes = (a, b, y, r = 2.8) => `<circle cx="${a}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${b}" cy="${y}" r="${r}" fill="${INK}"/>`;
const cheeks = (a, b, y) => `<circle cx="${a}" cy="${y}" r="3.4" fill="#ff8fb0" opacity=".85"/><circle cx="${b}" cy="${y}" r="3.4" fill="#ff8fb0" opacity=".85"/>`;
const smile = (y) => `<path d="M26 ${y}q4 4 8 0" fill="none" ${o} stroke-width="2.2"/>`;

const PLUSH = {
  unicorn: `<path d="M26 18 32 0l5 17Z" fill="#ffd23c" ${o}/><path d="M12 20 14 7l11 8ZM48 20 46 7l-10 8Z" fill="#fff" ${o}/><path d="M7 36Q7 14 30 14t23 22q0 20-23 20T7 36Z" fill="#fff" ${o}/><path d="M22 15q-13 0-15 14-6-2-4-9 3-10 15-10Z" fill="#7fd8ff" ${o} stroke-width="2.400"/><path d="M24 14q8-6 17 1-2 6-9 5-6 0-8-6Z" fill="#c77dff" ${o} stroke-width="2.400"/>${eyes(20,40,34)}${cheeks(14,46,42)}<ellipse cx="30" cy="45" rx="11" ry="7" fill="#ffd3e4"/>${smile(45)}`,
  robot: `<path d="M30 12V4" ${o}/><circle cx="30" cy="4" r="3.500" fill="#ff4f64" ${o} stroke-width="2.200"/><path d="M4 28h7v14H4ZM49 28h7v14h-7Z" fill="#7a8bb5" ${o}/><rect x="9" y="12" width="42" height="42" rx="12" fill="#9db4e8" ${o}/><rect x="15" y="20" width="30" height="17" rx="8" fill="#243056" ${o} stroke-width="2.400"/><circle cx="23" cy="28" r="4" fill="#7dffd9"/><circle cx="37" cy="28" r="4" fill="#7dffd9"/><path d="M21 45h18M26 42v6M34 42v6" ${o} stroke-width="2.400"/>`,
  dino: `<path d="M10 22 6 10l11 5ZM24 12l4-11 7 10ZM41 14l9-8 1 13Z" fill="#ffd23c" ${o}/><path d="M7 36Q7 11 30 11t23 25q0 19-23 19T7 36Z" fill="#58cf7a" ${o}/>${eyes(20,40,30,3)}${cheeks(13,47,39)}<path d="M19 40q11 10 22 0" fill="#fff" ${o} stroke-width="2.400"/><path d="M24 43v3M30 44v3M36 43v3" ${o} stroke-width="1.800"/><circle cx="27" cy="21" r="2" fill="#2f9a4e"/><circle cx="34" cy="19" r="2" fill="#2f9a4e"/>`,
  frog: `<circle cx="17" cy="16" r="10" fill="#b4e04a" ${o}/><circle cx="43" cy="16" r="10" fill="#b4e04a" ${o}/><path d="M5 37Q5 17 30 17t25 20q0 18-25 18T5 37Z" fill="#b4e04a" ${o}/><circle cx="17" cy="16" r="5.500" fill="#fff"/><circle cx="43" cy="16" r="5.500" fill="#fff"/>${eyes(18,42,17)}<path d="M15 36q15 12 30 0" fill="none" ${o}/>${cheeks(12,48,34)}`,
  penguin: `<path d="M6 36Q6 7 30 7t24 29q0 20-24 20T6 36Z" fill="#3a4f8f" ${o}/><path d="M13 36q-2-17 9-17 6 0 8 5 2-5 8-5 11 0 9 17 0 16-17 16T13 36Z" fill="#fff"/>${eyes(22,38,31)}<path d="M25 37h10l-5 7Z" fill="#ff9d2e" ${o} stroke-width="2.200"/>${cheeks(17,43,40)}<path d="M26 8q-2-6 3-6M32 8q0-5 5-5" ${o} fill="none"/>`,
  octopus: `<path d="M9 40q-6 10-1 14 6 1 7-6 1 9 8 9 5-1 5-8h4q0 7 5 8 7 0 8-9 1 7 7 6 5-4-1-14Z" fill="#ff7a5c" ${o}/><path d="M7 30Q7 5 30 5t23 25q0 17-23 17T7 30Z" fill="#ff7a5c" ${o}/>${eyes(21,39,28,3.200)}${cheeks(14,46,35)}${smile(35)}<circle cx="20" cy="15" r="2.600" fill="#ffc2a8"/><circle cx="29" cy="11" r="2" fill="#ffc2a8"/>`,
  duck: `<path d="M28 9q-4-7 2-7 1 3 0 6 3-5 7-3 0 4-6 6" fill="#ffd62e" ${o} stroke-width="2.400"/><circle cx="30" cy="33" r="23" fill="#ffd62e" ${o}/>${eyes(21,39,29,3)}<path d="M20 36q10-6 20 0-4 8-10 8t-10-8Z" fill="#ff8a1f" ${o} stroke-width="2.400"/><path d="M21 37q9 2 18 0" fill="none" ${o} stroke-width="1.800"/>${cheeks(13,47,37)}`,
};
const NAMES = Object.keys(PLUSH);
const COLORS = ['#ff5a7a', '#ffb52e', '#3fbf6a', '#3a9bff', '#b765f5', '#ff8a3c', '#16b8b0'];
const PETS = { eevee: { src: 'eevee.webp', ratio: 0.92 }, sydney: { src: 'dog.webp', ratio: 1.02 } };

const wrap = (body, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 60 60">${body}</svg>`;
const load = (src) =>
  new Promise((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  });
const loadSvg = (body, px = 240) => load('data:image/svg+xml,' + encodeURIComponent(wrap(body, px)));

/* Later parts of an attribute list can't repeat a name in strict SVG, so the last stroke-width wins here */
const strict = (body) =>
  body.replace(/<[^>]+>/g, (tag) => {
    const all = tag.match(/ stroke-width="[^"]*"/g);
    if (!all || all.length < 2) return tag;
    let n = 0;
    return tag.replace(/ stroke-width="[^"]*"/g, (m) => (++n === all.length ? m : ''));
  });

const BACK = (c) => `<circle cx="30" cy="30" r="27.5" fill="${c}"/><circle cx="30" cy="30" r="27.5" fill="#fff" opacity=".72"/>`;
const FRONT = (c) =>
  `<path d="M2.500 32a27.500 27.500 0 0 0 55 0q-27.500 9-55 0Z" fill="${c}"/><path d="M2.500 32q27.500 9 55 0" fill="none" ${o}/><circle cx="30" cy="30" r="27.500" fill="none" ${o}/><path d="M10 23q3-9 11-13" stroke="#fff" stroke-width="4.500" stroke-linecap="round" fill="none"/>`;

const CLAW_BODY = `<path d="M28 44q0-20 32-20t32 20v14q0 14-32 14T28 58Z" fill="#ff3f8e" ${o}/><path d="M40 6h40v20H40Z" fill="#8d9ac0" ${o}/><circle cx="48" cy="47" r="5.500" fill="#fff"/><circle cx="72" cy="47" r="5.500" fill="#fff"/>`;

const Art = { plush: {}, pets: {}, orbs: {}, gold: {}, claw: null };

async function loadArt() {
  const jobs = NAMES.map(async (n) => (Art.plush[n] = await loadSvg(strict(PLUSH[n]))));
  for (const p in PETS) jobs.push(load(PETS[p].src).then((i) => (Art.pets[p] = i)));
  const parts = {};
  [...COLORS, '#ffc21f'].forEach((c) => {
    jobs.push(loadSvg(BACK(c)).then((i) => ((parts[c] ||= {}).back = i)));
    jobs.push(loadSvg(FRONT(c)).then((i) => ((parts[c] ||= {}).front = i)));
  });
  jobs.push(
    load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="560" viewBox="0 0 120 140">${CLAW_BODY.replaceAll('stroke-width="3"', 'stroke-width="5"')}</svg>`)).then((i) => (Art.claw = i)),
  );
  await Promise.all(jobs);
  const make = (c, paint) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 200;
    const g = cv.getContext('2d');
    if (parts[c].back) g.drawImage(parts[c].back, 0, 0, 200, 200);
    paint(g);
    if (parts[c].front) g.drawImage(parts[c].front, 0, 0, 200, 200);
    return cv;
  };
  NAMES.forEach((n, i) => (Art.orbs[n] = make(COLORS[i], (g) => Art.plush[n] && g.drawImage(Art.plush[n], 38, 32, 124, 124))));
  for (const p in PETS)
    Art.gold[p] = make('#ffc21f', (g) => {
      const h = 136, w = h / PETS[p].ratio;
      if (Art.pets[p]) g.drawImage(Art.pets[p], 100 - w / 2, 22, w, h);
    });
}

/* The claw, drawn so that (x, y) is the middle of whatever it is holding. spread is the angle of the arms. */
const ARM_L = new Path2D('M46 62q-26 14-16 46l14 12');
const ARM_R = new Path2D('M74 62q26 14 16 46l-14 12');
const CLAW_SCALE = 1.05;
function clawBehind(g, x, y) {
  g.save();
  g.translate(x, y);
  g.scale(CLAW_SCALE, CLAW_SCALE);
  g.translate(-60, -95);
  g.lineCap = 'round';
  g.fillStyle = INK;
  g.fillRect(55.5, -900, 9, 920);
  for (const [w, c] of [[15, INK], [8, '#e8edf9']]) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.beginPath();
    g.moveTo(60, 66);
    g.lineTo(60, 80);
    g.stroke();
  }
  g.restore();
}
function clawFront(g, x, y, spread, mood) {
  g.save();
  g.translate(x, y);
  g.scale(CLAW_SCALE, CLAW_SCALE);
  g.translate(-60, -95);
  g.lineCap = g.lineJoin = 'round';
  for (const [px, turn, path] of [[46, spread, ARM_L], [74, -spread, ARM_R]]) {
    g.save();
    g.translate(px, 62);
    g.rotate((turn * Math.PI) / 180);
    g.translate(-px, -62);
    g.lineWidth = 16;
    g.strokeStyle = INK;
    g.stroke(path);
    g.lineWidth = 9;
    g.strokeStyle = '#c9d2ea';
    g.stroke(path);
    g.restore();
  }
  if (Art.claw) g.drawImage(Art.claw, 0, 0, 120, 140);
  // the face: pupils follow the action and the mouth shows how it went
  g.fillStyle = INK;
  for (const ex of [48, 72]) {
    g.beginPath();
    g.arc(ex + mood.look * 2, 48 + mood.down * 1.6, 3.1, 0, 7);
    g.fill();
  }
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.beginPath();
  if (mood.face === 'sad') {
    g.moveTo(54, 62);
    g.quadraticCurveTo(60, 56, 66, 62);
  } else {
    g.moveTo(53, 57);
    g.quadraticCurveTo(60, mood.face === 'happy' ? 68 : 62, 67, 57);
  }
  g.stroke();
  g.restore();
}
