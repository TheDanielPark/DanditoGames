/* The murder as a little film: a list of shots, each [seconds, picture, caption, sound]. Where it stands follows the shared clock, so a
   reload or a phone that was locked comes back in at the right moment. Movement is all CSS (style.css, "the film") */
function noise(t = 0, d = 1, v = .2, low = 400, to = low) {
  if (muted || !ac || ac.state !== 'running') return;
  const n = ac.sampleRate * d, buf = ac.createBuffer(1, n, ac.sampleRate), a = buf.getChannelData(0), src = ac.createBufferSource(), flt = ac.createBiquadFilter(), vol = ac.createGain(), at = ac.currentTime + t;
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 1.600;
  flt.type = 'lowpass'; flt.frequency.setValueAtTime(low, at); flt.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + d); vol.gain.value = v;
  src.buffer = buf; src.connect(flt).connect(vol).connect(ac.destination); src.start(at);
}
const SOUND = { // in one room everybody hears everybody's phone, so a sound never says more than the screen of the others does
  thunder: () => { noise(0, 2.600, .55, 300, 60); noise(.35, 1.600, .3, 700, 80); },
  heart: () => { for (let i = 0; i < 4; i++) { tone(58, i * .95, .16, .4, 'sine', 42); tone(52, i * .95 + .22, .2, .28, 'sine', 38); } },
  creak: () => tone(150, .2, 1.300, .05, 'sawtooth', 205),
  strings: () => { for (const [i, h] of [110, 116.500, 164, 174].entries()) tone(h, i * .07, 2.200, .05, 'sawtooth', h * 1.030); },
  strike: () => { for (let i = 0; i < 4; i++) for (const h of [1180, 1250, 932]) tone(h, i * .21, .18, .07, 'sawtooth', h * .97); noise(0, .5, .4, 900, 90); tone(70, .9, 1.800, .4, 'triangle', 30); },
  flash: () => { noise(0, .2, .3, 3000, 400); tone(220, 0, 1.400, .07, 'sawtooth', 233); tone(311, .05, 1.400, .05, 'sawtooth', 300); },
  knock: (n) => { for (let i = 0; i < n; i++) { noise(i * .42, .09, .7, 500, 120); tone(130, i * .42, .1, .45, 'triangle', 70); } },
  whisper: () => { tone(523, 0, .5, .05, 'sine', 494); tone(784, .12, .6, .035, 'sine', 740); },
  sting: () => { for (const h of [98, 147, 196, 233]) tone(h, 0, 1.800, .08, 'sawtooth', h * .99); noise(0, .7, .25, 500, 80); }
};

const person2 = (g, cls) => `<div class="walk ${cls}">${guest(g[0], g[1])}</div>`; // g: [character, sleeve]
const shadow = (cls = '') => `<svg class="shadow ${cls}" viewBox="-60 -154 120 156" aria-hidden="true">${cloak()}</svg>`;
const inHand = (inner, cls = '') => `<div class="inhand ${cls}">${inner}<svg class="grip" viewBox="-24 -18 48 140" aria-hidden="true">${glove()}</svg></div>`;
const back = (place, room, cls = '') => `<div class="scene ${cls}">${roomArt(place, room)}</div>`;
const MOMENT_ART = {
  storm: () => '<div class="bolt"></div><div class="rain"></div>',
  dark: () => '<div class="out"></div><svg class="eyes" viewBox="0 0 60 20" aria-hidden="true"><ellipse cx="16" cy="10" rx="9" ry="7" fill="#fff"/><ellipse cx="44" cy="10" rx="9" ry="7" fill="#fff"/><circle cx="19" cy="10" r="4"/><circle cx="47" cy="10" r="4"/></svg>',
  toast: () => ['lft', 'rgt'].map((k) => `<svg class="glass ${k}" viewBox="0 0 60 120" aria-hidden="true">${f('M10 6H50Q52 56 30 60Q8 56 10 6Z', '#ffffffaa') + f('M12 26H48Q48 54 30 57Q12 54 12 26Z', '#b3122b') + f('M27 60H33V104H27Z', '#ffffffaa') + f('M14 104H46V110H14Z', '#ffffffaa')}</svg>`).join(''),
  dance: () => `<svg class="disc" viewBox="0 0 100 100" aria-hidden="true">${b(50, 50, 46, '#17090f') + [38, 31, 24].map((n) => `<circle cx="50" cy="50" r="${n}" fill="none" stroke="#4a2c38" stroke-width="2"/>`).join('') + b(50, 50, 15, RE) + b(50, 50, 3, WH) + g('M50 10A40 40 0 0 1 84 30', 3, '#8d6a78')}</svg>`,
  behind: () => `<div class="drape l"></div><div class="drape r"></div>${shadow('peek')}`,
  midnight: () => `<svg class="disc dial" viewBox="0 0 100 100" aria-hidden="true">${b(50, 50, 46, '#fff6ea', 5) + row(12, (i) => `<path d="M50 9V16" stroke="${K}" stroke-width="4" transform="rotate(${i * 30} 50 50)"/>`)}<path class="min" d="M50 54V14" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path class="hour" d="M50 54V27" stroke="${RE}" stroke-width="6" stroke-linecap="round"/></svg>`
};
const clockTime = { storm: '11:12 at night', dark: '10:40 at night', toast: '9:55 in the evening', dance: '11:30 at night', behind: '11:47 at night', midnight: 'A minute to midnight' };
function strike(type, art) { // the blow itself is over in a blink, and mostly shadow
  const how = { hit: 'swing', stab: 'stab', shoot: 'aim', poison: 'pour', choke: 'close', drop: 'fall', shock: 'zap' }[type];
  const held = ['hit', 'stab', 'shoot'].includes(type);
  return `<div class="blow ${how}">${held ? inHand(art) : `<div class="inhand free">${art}</div>`}</div><div class="red"></div>`;
}
const DARK = 42; // how long the murder takes, for everybody
/* what the victim sees. c: the case (see theCase in game.js) */
function murderFilm(c) {
  const place = PLACES[c.loc], p = c.plan, room = place.rooms[p.room][0], [name, type] = WEAPONS[place.weapons[p.weapon]], [key, , line] = MOMENTS[p.moment], art = thing(WEAPON_ART, place.weapons[p.weapon]), hide = place.hides[p.hide], why = MOTIVES[c.motives[p.why]], v = c.guests[p.v];
  return [
    [4.500, `<div class="scene zoom">${outside(c.loc)}</div><div class="rain"></div><h2 class="titlecard">${place.name}</h2>`, clockTime[key], 'thunder'],
    [5, back(c.loc, p.room, 'pan') + person2([v.c, v.t[1]], 'in'), `You, alone. ${room}.`, 'creak'],
    [5, back(c.loc, p.room) + MOMENT_ART[key](), line, key === 'storm' ? 'thunder' : 'heart'],
    [4.500, back(c.loc, p.room, 'dim') + shadow('rise'), 'Somebody was behind you.', 'strings'],
    [6, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div><div class="offer">${thing(MOTIVE_ART, why[0])}</div>${shadow('near')}`, `They showed you something. ${why[2]}.`, 'heart'],
    [5.500, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div><div class="raise">${['hit', 'stab', 'shoot'].includes(type) ? inHand(art) : art}</div>`, p.say ? `They whispered: “${p.say}”` : `Then you saw it. ${name}.`, 'heart'],
    [3.500, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div>` + strike(type, art), name, 'strike'],
    [5.500, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div><div class="stash"><div class="slip-in">${art}</div>${thing(HIDE_ART, hide, 'hideout')}</div>`, `The last thing you saw: they hid it. ${HIDES[hide][0]}.`, 'creak'],
    [2.500, '<h2 class="titlecard end">You’re dead</h2>', '', '']
  ];
}
/* a piece of it, for whoever had the answer right. v: what shows, one of the three in TRAITS[q] */
function flashFilm(c, q, v) {
  const p = c.plan, place = PLACES[c.loc], trait = TRAITS[q][1][v], art = traitArt(q, v), floor = `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div>`, old = '<div class="grain"></div>';
  const shot = [
    () => `<div class="scene floor">${roomArt(c.loc, p.room, { props: false })}</div><div class="steps">${[0, 1, 2, 3].map((i) => `<i class="print ${trait[0]}" style="--i:${i}"></i>`).join('')}<div class="shoe lft">${art}</div><div class="shoe rgt">${art}</div></div>`,
    () => floor + `<div class="arm">${sleeveArm(trait[0], thing(WEAPON_ART, place.weapons[p.weapon]))}</div>`,
    () => floor + shadow('pass') + `<div class="drop">${art}</div>`,
    () => floor + `<div class="lay"><div class="what">${thing(MOTIVE_ART, MOTIVES[c.motives[p.why]][0])}</div><div class="palm">${art}</div></div>`
  ][q]();
  return [[5.500, shot + old, trait[2], 'flash']];
}
const sleeveArm = (key, art) => { const [def, fill] = cloth(key); return `<svg viewBox="0 0 120 190" aria-hidden="true"><defs>${def}</defs><g transform="translate(60 74)"><path d="M-26 130L-20 34H20L30 130Z" fill="${fill}" stroke="${K}" stroke-width="3"/><path d="M-22 26H22V40H-22Z" fill="${WH}" stroke="${K}" stroke-width="3"/><path d="M-15 4Q-16-16 0-16Q16-16 16 4V27H-15Z" fill="#160a10"/><path d="M-14-4H15M-14 4H15M-13 11H15" stroke="#4a2634" stroke-width="2"/></g></svg>${art}`; };

/* what really happened, for everybody at the end */
function truthFilm(c, accused) {
  const p = c.plan, place = PLACES[c.loc], killer = c.guests[c.k], v = c.guests[p.v], [name] = WEAPONS[place.weapons[p.weapon]], art = thing(WEAPON_ART, place.weapons[p.weapon]), liar = p.trait >= 0 ? TRAITS[p.trait] : null;
  const list = [
    [4, `<div class="scene dim">${outside(c.loc)}</div><div class="blamed">${accused.slice(0, 4).map(([id, n]) => `<figure>${guest(c.guests[c.who.indexOf(id)].c, c.guests[c.who.indexOf(id)].t[1])}<figcaption>${esc(nameOf(id))}<b>${n}</b></figcaption></figure>`).join('')}</div>`, accused.length ? 'This is who you accused.' : 'Nobody was accused.', 'strings'],
    [5, back(c.loc, p.room, 'pan') + person2([v.c, v.t[1]], 'in') + shadow('rise far'), `The killer ${MOMENTS[p.moment][3]} and found ${esc(nameOf(c.victim))} ${at(place.rooms[p.room][0])}.`, 'heart'],
    [5, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div><div class="stash"><div class="slip-in">${art}</div>${thing(HIDE_ART, place.hides[p.hide], 'hideout')}</div>`, `The weapon was ${an(name)}. Afterwards it was hidden ${low(HIDES[place.hides[p.hide]][0])}.`, 'creak']
  ];
  if (liar) list.push([5.500, `<div class="scene dim">${roomArt(c.loc, p.room, { props: false })}</div><div class="planted">${traitArt(p.trait, c.guests[p.frame].t[p.trait])}<b>Planted</b></div>`, `One clue was a lie. The ${clue(p.trait, c.left[p.trait])} there to frame ${esc(nameOf(c.who[p.frame]))}.`, 'strings']);
  else list.push([4, `<div class="scene dim">${outside(c.loc)}</div>${shadow('mid')}`, 'Every clue was true. The killer left them all.', 'strings']);
  list.push([5, `<div class="beam"></div>${shadow('mid')}`, 'And under the hood…', 'drum'], [4, `<div class="beam hot"></div><div class="unmask">${guest(killer.c, killer.t[1])}</div>`, `${esc(nameOf(c.who[c.k]))}!`, 'sting']);
  return list;
}
const the = (s) => s === 'Room 13' ? s : 'the ' + low(s);
const at = (s) => (/deck|floor|stage|dock|Bridge|Beach|terrace|line|Trapeze/.test(s) ? 'on ' : /pool|table|lookout|vats|press/.test(s) ? 'at ' : /^Rows/.test(s) ? 'between ' : 'in ') + the(s);
const clue = (q, v) => q === 1 ? ['plaid', 'striped', 'dotted'][v] + ' sleeve was' : low(TRAITS[q][1][v][1]) + (q === 0 || q === 3 && v === 2 ? ' were' : ' was');
const low = (s) => /^(Dr|St)\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const an = (s) => /^(Scissors|Mummy|Poisoned tea)/.test(s) ? low(s) : (/^[AEIOU]/.test(s) && !/^A /.test(s) ? 'an ' : /^A /.test(s) ? '' : 'a ') + low(s);
const lengthOf = (shots) => shots.reduce((a, x) => a + x[0], 0) * 1000;

/* plays shots into a .film box, in step with the shared clock */
let reel = null;
function play(box, key, shots, at, now, loud = true) {
  if (reel?.key === key && reel.box === box) return;
  stopFilm();
  const mine = reel = { key, box, shots };
  box.innerHTML = '<div class="screen"></div><p class="caption" aria-live="polite"></p>';
  const go = () => {
    if (reel !== mine) return;
    let t = (now() - at) / 1000, i = 0;
    while (i < shots.length - 1 && t >= shots[i][0]) t -= shots[i++][0];
    const [d, art, text, sound] = shots[i];
    if (mine.i !== i) {
      mine.i = i; box.firstChild.innerHTML = `<div class="shot" style="--d:${d}s">${art}</div>`; box.lastChild.innerHTML = text;
      if (loud && t < 1) sound === 'drum' ? SFX.drum() : SOUND[sound]?.();
    }
    if (i < shots.length - 1) mine.timer = setTimeout(go, Math.max(30, (d - t) * 1000 + 10));
  };
  go();
}
function stopFilm() { if (reel) { clearTimeout(reel.timer); reel = null; } }
