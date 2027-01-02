/* The faces. Nobody in here is real: every part was rendered in 3D for this game, on the free base head of MakeHuman (CC0), and a face is a list of 13 picks,
   one from each list below, in this order. paint() stacks the small pictures from face/ into one portrait.

   w: how much a part counts. like: pairs that look alike and how much of the points they still give */
const LISTS = [
  { key: 'head', name: 'Face', ask: 'Face shape', w: 10, all: [['oval', 'Oval'], ['round', 'Round'], ['square', 'Square jaw'], ['pointed', 'Pointy chin'], ['gaunt', 'Skinny'], ['longchin', 'Big chin']], like: { 'oval-square': .3, 'oval-gaunt': .3, 'pointed-gaunt': .4, 'round-square': .3, 'oval-pointed': .25, 'square-longchin': .3 } },
  { key: 'tone', name: 'Skin', ask: 'Skin tone', w: 10, all: [['0', 'Very pale'], ['1', 'Fair'], ['2', 'Medium'], ['3', 'Tan'], ['4', 'Brown'], ['5', 'Dark']] },
  { key: 'hair', name: 'Hair', ask: 'Hairstyle', w: 18, all: [['bald', 'Bald'], ['buzz', 'Buzz cut'], ['crop', 'Short crop'], ['sidepart', 'Side part'], ['slick', 'Slicked back'], ['spikes', 'Spikes'], ['mohawk', 'Mohawk'], ['receding', 'Comb-over'], ['curls', 'Curly'], ['afro', 'Afro'], ['mullet', 'Mullet'], ['bun', 'Top bun'], ['bob', 'Bob, bangs'], ['long', 'Long'], ['waves', 'Long wavy']],
    like: { 'bald-receding': .4, 'bald-buzz': .5, 'buzz-crop': .5, 'buzz-receding': .25, 'crop-sidepart': .4, 'sidepart-slick': .4, 'slick-bun': .5, 'slick-buzz': .25, 'curls-afro': .55, 'long-waves': .65, 'long-bob': .45, 'waves-bob': .4, 'mullet-long': .35, 'mullet-waves': .4, 'mullet-crop': .35, 'spikes-mohawk': .4, 'spikes-crop': .4, 'curls-crop': .3, 'mohawk-buzz': .25, 'curls-waves': .3 } },
  { key: 'dye', name: 'Hair color', ask: 'Hair color', w: 12, all: [['black', 'Black'], ['dark', 'Dark brown'], ['brown', 'Light brown'], ['blond', 'Blond'], ['red', 'Red'], ['grey', 'Gray'], ['pink', 'Pink'], ['green', 'Green']], like: { 'black-dark': .6, 'dark-brown': .6, 'brown-blond': .4, 'brown-red': .35, 'blond-grey': .35, 'red-pink': .2 } },
  { key: 'brow', name: 'Eyebrows', ask: 'Eyebrows', w: 8, all: [['normal', 'Regular'], ['bushy', 'Bushy'], ['arched', 'Thin arches'], ['unibrow', 'Unibrow'], ['angry', 'Angry'], ['worried', 'Worried'], ['flat', 'Flat']], like: { 'bushy-unibrow': .5, 'normal-flat': .6, 'normal-bushy': .45, 'flat-unibrow': .4, 'normal-arched': .3, 'angry-flat': .25 } },
  { key: 'eye', name: 'Eyes', ask: 'Eyes', w: 9, all: [['normal', 'Regular'], ['big', 'Huge'], ['narrow', 'Squinting'], ['droopy', 'Droopy'], ['cat', 'Upturned'], ['sleepy', 'Sleepy'], ['close', 'Close together'], ['apart', 'Far apart']], like: { 'narrow-sleepy': .55, 'normal-droopy': .4, 'normal-cat': .4, 'droopy-sleepy': .45 } },
  { key: 'iris', name: 'Eye color', ask: 'Eye color', w: 4, all: [['brown', 'Brown'], ['blue', 'Blue'], ['green', 'Green']], like: { 'blue-green': .5 } },
  { key: 'nose', name: 'Nose', ask: 'Nose', w: 10, all: [['normal', 'Regular'], ['button', 'Tiny'], ['wide', 'Wide'], ['long', 'Long'], ['hooked', 'Hooked'], ['bulb', 'Bulbous'], ['crooked', 'Broken'], ['upturned', 'Upturned'], ['thin', 'Thin']], like: { 'long-hooked': .6, 'button-upturned': .5, 'wide-bulb': .5, 'normal-bulb': .35, 'normal-button': .35, 'long-thin': .35, 'button-thin': .3, 'wide-upturned': .35 } },
  { key: 'mouth', name: 'Mouth', ask: 'Mouth', w: 8, all: [['normal', 'Regular'], ['full', 'Full lips'], ['thin', 'Thin lips'], ['wide', 'Wide'], ['small', 'Tiny'], ['smirk', 'Smirk'], ['frown', 'Frown'], ['grin', 'Grin']], like: { 'normal-wide': .45, 'normal-thin': .4, 'normal-full': .4, 'full-wide': .4, 'smirk-grin': .35, 'normal-small': .35 } },
  { key: 'beard', name: 'Beard', ask: 'Beard or mustache', w: 12, blank: 'none', all: [['none', 'None'], ['stubble', 'Stubble'], ['pencil', 'Thin mustache'], ['moustache', 'Mustache'], ['handlebar', 'Handlebar'], ['goatee', 'Goatee'], ['chops', 'Sideburns'], ['full', 'Full beard'], ['longbeard', 'Long beard']], like: { 'none-stubble': .4, 'none-pencil': .3, 'pencil-moustache': .5, 'moustache-handlebar': .6, 'full-longbeard': .6, 'goatee-full': .4, 'goatee-moustache': .35, 'stubble-full': .3, 'chops-full': .35 } },
  { key: 'skin', name: 'Details', ask: 'Freckles, wrinkles or spots', w: 6, blank: 'clear', all: [['clear', 'Clear'], ['freckles', 'Freckles'], ['wrinkles', 'Wrinkles'], ['pocked', 'Spotty']], like: { 'freckles-pocked': .3 } },
  { key: 'mark', name: 'Marks', ask: 'Scars, tattoos or marks', w: 10, blank: 'none', all: [['none', 'None'], ['scar', 'Stitched scar'], ['eyescar', 'Eye scar'], ['mole', 'Mole'], ['tear', 'Teardrop'], ['mom', 'MOM tattoo'], ['blackeye', 'Black eye'], ['bandaid', 'Bandage']], like: { 'scar-eyescar': .5, 'mole-tear': .3, 'tear-mom': .3, 'scar-bandaid': .2 } },
  { key: 'extra', name: 'Extras', ask: 'Glasses or anything else worn', w: 12, blank: 'none', all: [['none', 'None'], ['round', 'Round glasses'], ['thick', 'Thick glasses'], ['shades', 'Sunglasses'], ['eyepatch', 'Eye patch'], ['hoops', 'Earrings']], like: { 'round-thick': .6, 'round-shades': .45, 'thick-shades': .4 } }
];
const AT = Object.fromEntries(LISTS.map((l, i) => [l.key, i]));
const pick = (face, key) => LISTS[AT[key]].all[face[AT[key]]][0];
const nameFor = (i, v) => LISTS[i].all[v][1];
const faceOk = (f) => Array.isArray(f) && f.length === LISTS.length && f.every((v, i) => Number.isInteger(v) && v >= 0 && v < LISTS[i].all.length);
const PLAIN = LISTS.map((l) => l.key === 'tone' ? 2 : l.key === 'dye' ? 1 : 0);

/* how close one part is, 0 to 1 */
function near(i, a, b) {
  if (a === b) return 1;
  const l = LISTS[i];
  if (l.key === 'tone') return [0, .6, .2][Math.abs(a - b)] || 0;
  const x = l.all[a][0], y = l.all[b][0];
  return l.like?.[`${x}-${y}`] ?? l.like?.[`${y}-${x}`] ?? 0;
}
const unseen = (face, i) => (pick(face, 'extra') === 'shades' && ['eye', 'iris'].includes(LISTS[i].key)) || (['full', 'longbeard'].includes(pick(face, 'beard')) && LISTS[i].key === 'mouth'); // behind sunglasses or a beard
/* how close a whole sketch is, 0 to 100. Leaving something out that isn't there only counts for a little */
function match(face, sketch) {
  let got = 0, all = 0;
  LISTS.forEach((l, i) => {
    if (unseen(face, i)) return;
    const empty = l.blank && l.all[face[i]][0] === l.blank && face[i] === sketch[i];
    const w = l.w * (empty ? .35 : 1); all += w; got += w * near(i, face[i], sketch[i]);
  });
  return Math.round(100 * got / all);
}
function suspect(r = random) { // a new face: always with something to remember it by
  const any = (key, ...odds) => { // odds for each pick in order; the rest share what's given last
    const all = LISTS[AT[key]].all, w = all.map((_, i) => odds[Math.min(i, odds.length - 1)]); let n = r(w.reduce((a, b) => a + b, 0)); return w.findIndex((x) => (n -= x) < 0);
  };
  const f = LISTS.map((l) => any(l.key, 1)), hair = pick(f, 'hair');
  f[AT.dye] = any('dye', 6, 6, 5, 6, 6, 5, 3, 3); f[AT.brow] = any('brow', 2, 3); f[AT.eye] = any('eye', 2, 3); f[AT.nose] = any('nose', 1, 3); f[AT.mouth] = any('mouth', 1, 3); f[AT.iris] = any('iris', 2, 1);
  f[AT.beard] = any('beard', ['bob', 'long', 'waves', 'bun'].includes(hair) ? 32 : 6, 1); f[AT.skin] = any('skin', 6, 2);
  f[AT.mark] = any('mark', 6, 1); f[AT.extra] = any('extra', 5, 1);
  if (!f[AT.mark] && !f[AT.extra]) { if (r(2)) f[AT.mark] = 1 + r(LISTS[AT.mark].all.length - 1); else f[AT.extra] = 1 + r(LISTS[AT.extra].all.length - 1); }
  const mark = pick(f, 'mark'), extra = pick(f, 'extra'); // nothing may cover the mark
  if ((extra === 'eyepatch' && ['eyescar', 'tear'].includes(mark)) || (extra === 'shades' && ['eyescar', 'blackeye', 'tear'].includes(mark))) f[AT.mark] = 0;
  return f;
}

/* ---------- painting ---------- */
const WIDE = 720, HIGH = 900;
const pictures = new Map();
function picture(name) { // the promise of a loaded picture, or null where there is none
  if (!PARTS[name]) return Promise.resolve(null);
  if (!pictures.has(name)) pictures.set(name, new Promise((done) => {
    const load = (left) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => left ? setTimeout(load, 900, left - 1) : (pictures.delete(name), done(null)); i.src = `face/${name}.webp`; };
    load(3);
  }));
  return pictures.get(name);
}
// hair is rendered in gray and dyed here: dark, middle and light color of each dye
const DYES = { black: [[5, 4, 5], [32, 29, 30], [128, 122, 122]], dark: [[10, 5, 3], [66, 42, 27], [176, 134, 98]], brown: [[24, 12, 5], [118, 78, 46], [222, 180, 130]], blond: [[62, 38, 14], [196, 152, 84], [255, 238, 188]], red: [[38, 9, 2], [162, 62, 20], [250, 168, 98]], grey: [[36, 37, 40], [142, 144, 148], [246, 247, 250]], pink: [[60, 6, 34], [216, 62, 132], [255, 190, 220]], green: [[6, 34, 14], [46, 142, 66], [176, 240, 150]] };
// skin is rendered once and turned lighter or darker here: power and strength for red, green and blue
const TONES = [[.84, 1.04, .8, 1.08, .74, 1.1], [.95, 1.01, .92, 1.02, .88, 1.03], null, [1.06, .91, 1.1, .85, 1.16, .78], [1.1, .79, 1.18, .7, 1.24, .63], [1.16, .65, 1.22, .56, 1.24, .52]];
const table = (fn) => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = fn(i / 255) * 255; return t; };
const dyeTables = {}, toneTables = [];
const dyeTable = (d) => dyeTables[d] ||= [0, 1, 2].map((c) => table((v) => { const x = Math.min(1, v * 1.55), [a, b, e] = DYES[d].map((q) => q[c] / 255); return x < .42 ? a + (b - a) * x / .42 : b + (e - b) * ((x - .42) / .58) ** 1.15; }));
const toneTable = (n) => TONES[n] && (toneTables[n] ||= [0, 1, 2].map((c) => table((v) => v ** TONES[n][c * 2] * TONES[n][c * 2 + 1])));
const sheetOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const keep = (map, key, value, most) => { map.set(key, value); if (map.size > most) map.delete(map.keys().next().value); return value; };
const dyed = new Map(), skins = new Map(), done = new Map();

async function dye(name, color, s) {
  const key = [name, color, s].join(), old = dyed.get(key); if (old) return old;
  const img = await picture(name); if (!img) return null;
  const [, , w, h] = PARTS[name], half = name.startsWith('back') ? .5 : 1, k = Math.min(s, half), c = sheetOf(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, [r, e, b] = dyeTable(color);
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const v = p[i]; p[i] = r[v]; p[i + 1] = e[v]; p[i + 2] = b[v]; }
  g.putImageData(d, 0, 0);
  return keep(dyed, key, c, 24);
}
const put = (g, img, name, s) => { if (!img) return; const [x, y, w, h] = PARTS[name]; g.drawImage(img, x * s, y * s, w * s, h * s); };
async function skin(face, s) { // the head with its features, marks and shadows, in the right tone
  const v = (k) => pick(face, k), key = ['head', 'tone', 'hair', 'eye', 'nose', 'mouth', 'skin', 'mark', 'extra'].map(v).join() + s, old = skins.get(key); if (old) return old;
  const names = ['head_' + v('head'), 'mouth_' + v('mouth'), 'nose_' + v('nose'), 'eye_' + v('eye')], paints = ['paint_' + v('skin'), 'paint_' + v('mark')], shades = ['shade_' + v('hair'), 'xshade_' + v('extra')];
  const got = await Promise.all([...names, ...paints, ...shades].map(picture));
  const c = sheetOf(WIDE * s, HIGH * s), g = c.getContext('2d', { willReadFrequently: true });
  names.forEach((n, i) => { if (i) g.globalCompositeOperation = 'source-atop'; put(g, got[i], n, s); });
  shades.forEach((n, i) => put(g, got[6 + i], n, s));
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  paints.forEach((n, i) => { // these hold how much lighter or darker the skin gets: 128 is no change
    const img = got[4 + i]; if (!img) return;
    const [x, y, w, h] = PARTS[n], X = Math.round(x * s), Y = Math.round(y * s), q = sheetOf(w * s, h * s), e = q.getContext('2d', { willReadFrequently: true });
    e.drawImage(img, 0, 0, q.width, q.height); const m = e.getImageData(0, 0, q.width, q.height).data;
    for (let b = 0, j = 0; b < q.height; b++) for (let a = 0; a < q.width; a++, j += 4) {
      const o = m[j + 3]; if (!o) continue;
      const t = ((b + Y) * c.width + a + X) * 4, f = o / 255; for (let k = 0; k < 3; k++) p[t + k] *= 1 + (m[j + k] / 127.5 - 1) * f;
    }
  });
  const T = toneTable(+v('tone'));
  if (T) for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { p[i] = T[0][p[i]]; p[i + 1] = T[1][p[i + 1]]; p[i + 2] = T[2][p[i + 2]]; }
  g.putImageData(d, 0, 0);
  return keep(skins, key, c, 6);
}
function wall(g, s) { // the wall at the police station, with the height lines
  const W = WIDE * s, H = HIGH * s, l = g.createRadialGradient(W * .45, H * .36, W * .1, W * .5, H * .5, W * .95);
  l.addColorStop(0, '#d3d6c9'); l.addColorStop(1, '#8f9689'); g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c342f'; g.font = `700 ${26 * s}px Figtree,sans-serif`; g.textBaseline = 'bottom';
  for (let i = 0; i < 9; i++) { const y = (64 + i * 104) * s, big = i % 2 === 0; g.globalAlpha = big ? .6 : .3; g.fillRect(0, y, W, (big ? 3 : 2) * s); if (big) for (const x of [14, 664]) g.fillText(`${6 - (i >> 2)}'${i % 4 ? 3 : 9}"`.replace(`${6 - (i >> 2)}'9`, `${6 - (i >> 2)}'6`).replace(`'3`, `'0`), x * s, y - 2 * s); }
  g.globalAlpha = 1;
}
async function portrait(face, s = 1) { // the finished picture, as a canvas
  const key = face.join() + '/' + s, old = done.get(key); if (old) return old;
  const v = (k) => pick(face, k), c = sheetOf(WIDE * s, HIGH * s), g = c.getContext('2d');
  const ball = `ball_${v('eye')}_${v('iris')}`, shirt = 'shirt_' + v('head'), extra = 'extra_' + v('extra'), aid = 'extra_' + (v('mark') === 'bandaid' ? 'bandaid' : '-'), hair = 'hair_' + v('hair'), brow = 'brow_' + v('brow'), beard = `beard_${v('beard')}_${v('head')}`, back = 'back_' + v('hair'), grin = v('mouth') === 'grin' ? 'teeth' : '';
  const [body, e, t, sh, x, a, h, w, b, k] = await Promise.all([skin(face, s), picture(ball), picture(grin), picture(shirt), picture(extra), picture(aid), dye(hair, v('dye'), s), dye(brow, v('dye'), s), dye(beard, v('dye'), s), dye(back, v('dye'), s)]);
  wall(g, s);
  put(g, k, back, s); g.drawImage(body, 0, 0); put(g, t, 'teeth', s); put(g, e, ball, s); put(g, sh, shirt, s); put(g, a, 'extra_bandaid', s); put(g, w, brow, s); put(g, b, beard, s); put(g, x, extra, s); put(g, h, hair, s);
  return keep(done, key, c, 14);
}
/* puts a face on a canvas in the page; a newer call for the same canvas wins */
async function paint(canvas, face, s = 1) {
  const turn = canvas.turn = (canvas.turn || 0) + 1, old = done.get(face.join() + '/' + s), c = old || await portrait(face, s);
  if (canvas.turn !== turn) return;
  if (canvas.width !== c.width) { canvas.width = c.width; canvas.height = c.height; }
  canvas.getContext('2d').drawImage(c, 0, 0);
  canvas.classList.add('on'); if (!old) canvas.classList.add('dev');
}
const needs = (face) => { const v = (k) => pick(face, k); return ['head_' + v('head'), 'shirt_' + v('head'), 'mouth_' + v('mouth'), 'nose_' + v('nose'), 'eye_' + v('eye'), `ball_${v('eye')}_${v('iris')}`, 'hair_' + v('hair'), 'shade_' + v('hair'), 'back_' + v('hair'), 'brow_' + v('brow'), `beard_${v('beard')}_${v('head')}`, 'paint_' + v('skin'), 'paint_' + v('mark'), 'extra_' + v('extra'), 'xshade_' + v('extra'), 'extra_bandaid', 'teeth']; };
const ready = (face) => Promise.all(needs(face).map(picture));
async function stock() { // while people wait in the room, get the rest a few at a time
  if (stock.on) return; stock.on = true;
  const all = Object.keys(PARTS).filter((n) => !/^beard_/.test(n) || /_oval$/.test(n)).concat(Object.keys(PARTS).filter((n) => /^beard_/.test(n) && !/_oval$/.test(n)));
  for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(picture));
}
