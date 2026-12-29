/* Brainrot Boxing: the game itself. Rules and tuning are in engine.js, the ring in art.js, fighters in fighters.js, sound in sound.js. */
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('dandito-boxing-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('dandito-boxing-' + k, JSON.stringify(v)); } catch {} },
};
const board = scoreBoard('brainrot-boxing'); // shared by all Dandito Games, see board.js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ring = $('ring');
const any = (a) => a[Math.floor(Math.random() * a.length)];

const S = {
  mode: 'home', // home, intro (the rival walks in, then Ready), fight, done (somebody fell), over
  me: Math.min(CAST.length - 1, Math.max(0, store.get('fighter', 0) | 0)),
  foe: 0, level: 1, hearts: HEARTS, score: 0, punches: 0, dodges: 0, fight: null, why: '',
  practice: 0, // a run started from a #level-6 link: its score isn't kept
};
const WALK = 1150, READY = 600; // how long the rival's name and Ready show
let best = store.get('best', { level: 0, score: 0 });
let raf = 0, last = 0, timers = [];
const after = (ms, fn) => timers.push(setTimeout(fn, ms));
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
const first = (i) => CAST[i].name.split(' ')[0];
/* rivals come in a fixed order, skipping your own fighter. After all 13, they come back with gold gloves */
const rivals = () => CAST.map((_, i) => i).filter((i) => i !== S.me);
const rivalFor = (level) => rivals()[(level - 1) % (CAST.length - 1)];
const isChamp = (level) => level > CAST.length - 1;

/* ---------- laying it out. Places in the ring are measured in u from the middle, and up from the floor ---------- */
let W = 0, H = 0, cx = 0, floor = 0, u = 1;
function layout() {
  const b = ring.getBoundingClientRect();
  W = b.width; H = b.height;
  u = Math.max(0.45, Math.min(1.9, W / 390, H / 350));
  cx = W / 2; floor = H * BASE;
  document.documentElement.style.setProperty('--u', u + 'px');
  paint(b.top);
  pose();
}
function paint(top = ring.getBoundingClientRect().top) {
  const foe = CAST[S.mode === 'home' ? S.me : S.foe], a = [innerWidth, innerHeight, top + floor, u, foe];
  $('wallart').innerHTML = wallArt(...a);
  $('ringart').innerHTML = ringArt(...a);
  $('crowd').innerHTML = crowdArt(a[0], a[2], u, foe);
}
const X = (x) => cx + x * u, Y = (y) => floor - y * u;
/* move something to a place over `ms`; a new move picks up from wherever it is */
function put(el, x, y, half, { s = 1, r = 0, ms = 0, ease = 'ease-out' } = {}) {
  el.style.transition = ms ? `transform ${ms}ms ${ease}` : 'none';
  el.style.transform = `translate(${X(x) - half * u}px,${Y(y) - half * u}px) rotate(${r}deg) scale(${s})`;
}
function stand(el, x, { y = 0, r = 0, s = 1, sy = 1, ms = 0, ease = 'ease-out' } = {}) {
  el.style.transition = ms ? `transform ${ms}ms ${ease}` : 'none';
  el.style.transform = `translate(${X(x) - 103 * u}px,${Y(y) - 190 * u}px) rotate(${r}deg) scale(${s},${s * sy})`;
}
const ME = -92, FOE = 92;
const G = { m1: [-38, 78], m2: [-66, 58], f1: [38, 78], f2: [66, 58] }; // where the gloves rest
const glovesHome = (ids, ms = 0) => ids.forEach((g) => put($(g), ...G[g], 33, { ms }));
function pose() {
  if (S.mode === 'home') { stand($('me'), 0, { s: 1.25 }); return; }
  if (S.mode === 'done') return;
  stand($('me'), ME); stand($('foe'), FOE);
  glovesHome(['m1', 'm2', 'f1', 'f2']);
  put($('bang'), 92, 214, 39);
  $('dizzy').style.transform = `translate(${X(FOE) - 55 * u}px,${Y(196)}px)`;
}
const face = (id, c = '') => $(id).querySelector('.ch')?.setAttribute('class', 'ch ' + c);
const nudge = (id, frames, ms) => $(id).querySelector('.rc').animate(frames, { duration: ms, easing: 'ease-out' });
const show = (id, on) => $(id).classList.toggle('on', on);

/* ---------- what the panel says ---------- */
let shown = {};
function hud() {
  const f = S.fight, hearts = f ? f.hearts : S.hearts;
  if (shown.hearts !== hearts) {
    $('hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<svg viewBox="0 0 30 29" class="${i < hearts ? '' : i === hearts && shown.hearts > hearts ? 'gone new' : 'gone'}">${HEART}</svg>`).join('');
    $('hearts').setAttribute('aria-label', `${hearts} of ${HEARTS} hearts left`);
  }
  const part = f ? f.hp / f.spec.hp : 1, secs = f ? Math.ceil(f.left / 1000) : CLOCK / 1000, pts = S.score + (f ? f.points : 0), times = f ? f.times : 1;
  if (shown.part !== part) { $('bar').style.transform = $('lag').style.transform = `scaleX(${part})`; $('hp').classList.toggle('low', part < 0.3); }
  if (shown.secs !== secs) { $('secs').textContent = secs; $('secs').classList.toggle('low', secs <= 8); if (secs <= 5 && secs && S.mode === 'fight') Sound.tick(); }
  if (shown.pts !== pts) $('score').firstElementChild.textContent = pts.toLocaleString('en-US');
  if (shown.times !== times) { $('score').lastElementChild.textContent = times > 1 ? `Streak ×${times}` : ''; if (times > (shown.times || 1)) Sound.level(times); }
  shown = { hearts, part, secs, pts, times };
}
let popping = 0;
function pop(big, { small = '', cls = '', ms = 0 } = {}) {
  clearTimeout(popping);
  $('pop').className = cls;
  $('pop').innerHTML = big ? `<span>${big}${small ? `<small>${small}</small>` : ''}</span>` : '';
  if (ms) popping = setTimeout(pop, ms, '');
}
const hint = (t) => ($('hint').innerHTML = t ? `<span>${t}</span>` : '');

/* ---------- a run ---------- */
function play() {
  stopTimers();
  Object.assign(S, { level: S.practice || 1, hearts: HEARTS, score: 0, punches: 0, dodges: 0, why: '' });
  Sound.bell();
  nextFight();
}
const NEWS = {
  slow: 'New trick: a glove pulled back can wait. Only the ! means now.',
  guard: 'New trick: gloves up is a guard. Stop punching, or you’ll get countered!',
  two: 'New trick: two punches in a row. Dodge twice!',
  fake: 'New trick: some swings are fakes. No !, no punch.',
  three: 'New trick: three in a row!',
};
const touchy = matchMedia('(pointer: coarse)').matches;
function nextFight() {
  S.mode = 'intro';
  S.foe = rivalFor(S.level);
  S.fight = null;
  G.f1 = [38, 78]; G.f2 = [66, 58];
  document.body.classList.remove('home', 'party');
  layout();
  $('me').querySelector('.bob').innerHTML = fighter(S.me);
  $('foe').querySelector('.bob').innerHTML = fighter(S.foe);
  for (const id of ['me', 'foe']) $(id).classList.remove('out');
  for (const g of ['m1', 'm2']) $(g).innerHTML = MY_GLOVE;
  for (const g of ['f1', 'f2']) { $(g).innerHTML = isChamp(S.level) ? GOLD_GLOVE : FOE_GLOVE; $(g).classList.remove('shake'); }
  show('bang', false); show('dizzy', false);
  $('myname').textContent = first(S.me); $('foename').textContent = first(S.foe); $('level').textContent = 'Level ' + S.level;
  shown = {}; hud();
  const news = fightSpec(S.level).news;
  hint(S.level === 1 ? (touchy ? 'Tap Punch as fast as you can. When you see the !, tap Dodge.' : 'Hammer Punch: click, or press J. When you see the !, dodge: right-click, or press F.') : news ? NEWS[news] : '');
  stand($('foe'), 330); glovesHome(['f1', 'f2']);
  for (const g of ['f1', 'f2']) put($(g), G[g][0] + 240, G[g][1], 33);
  void $('foe').getBoundingClientRect();
  stand($('foe'), FOE, { ms: 420 }); glovesHome(['f1', 'f2'], 420);
  pop(first(S.foe), { small: `${CAST[S.foe].name.split(' ').slice(1).join(' ')}${isChamp(S.level) ? ', back with gold gloves' : ''}` });
  Sound.voice(CAST[S.foe].name + '!');
  after(WALK, () => { pop('Ready'); Sound.ready(); });
  after(WALK + READY, startFight);
}
function startFight() {
  S.mode = 'fight';
  S.fight = new Fight(fightSpec(S.level), S.hearts);
  pop('Fight!', { cls: 'gold', ms: 500 });
  Sound.bell();
  Sound.voice('Combattete!');
  Sound.music(Math.max(88, 116 - S.level * 2));
  hud();
  run();
}
function run() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
function frame(now) {
  if (S.mode !== 'fight') return;
  const dt = Math.min(50, Math.max(0, now - last));
  last = now;
  for (const e of S.fight.step(dt)) on[e.what](e);
  hud();
  if (S.fight.over) return end();
  raf = requestAnimationFrame(frame);
}

/* ---------- what each thing in the fight looks like ---------- */
let mitt = 0, foeMitt = 'f1';
const on = {
  pull() { windUp('f1', 260); Sound.pull(); },
  warn() {
    const inRow = S.fight.hits < ({ two: 2, three: 3 }[S.fight.kind] || 1);
    if (inRow) windUp(foeMitt === 'f1' ? 'f2' : 'f1', 150);
    else {
      if (S.fight.kind === 'counter') { lower(); pop('Counter!', { cls: 'side', ms: 450 }); hint(''); }
      windUp('f1', 160);
    }
    show('bang', true);
    $('bang').animate([{ scale: 0.3 }, { scale: 1.25, offset: 0.6 }, { scale: 1 }], 140);
    $('dodge').classList.add('now');
    Sound.warn();
  },
  swing({ ms }) { // the glove flies at your fighter's head
    $(foeMitt).classList.remove('shake');
    put($(foeMitt), ME + 14, 104, 33, { s: 1.55, r: 0, ms, ease: 'ease-in' });
    stand($('foe'), FOE - 22, { r: -8, ms });
    Sound.swing();
  },
  duck() {
    stand($('me'), ME - 34, { r: -30, sy: 0.86, ms: 80 });
    put($('m1'), -112, 60, 33, { ms: 80 }); put($('m2'), -134, 38, 33, { ms: 80 });
    Sound.duck();
  },
  up() { stand($('me'), ME, { ms: 110 }); glovesHome(['m1', 'm2'], 110); },
  dodged({ perfect, pts, more }) {
    calmDown();
    Sound.dodged(perfect);
    float(perfect ? `Perfect! +${pts}` : `+${pts}`, ME, 176);
    put($(foeMitt), ME - 30, 118, 33, { s: 1.4, ms: 70, ease: 'linear' }); // it sails past
    if (more) after(80, () => S.mode === 'fight' && glovesHome([foeMitt], 120));
  },
  open() {
    show('dizzy', true);
    face('foe', 'sad');
    stand($('foe'), FOE - 14, { r: -12, ms: 120 });
    after(90, () => S.mode === 'fight' && S.fight.open && (put($('f1'), 62, 26, 33, { ms: 160 }), put($('f2'), 100, 22, 33, { ms: 160 })));
    pop('Open! ×2', { cls: 'gold side', ms: S.fight.spec.open });
    hint('');
  },
  closed() { show('dizzy', false); face('foe'); stand($('foe'), FOE, { ms: 140 }); glovesHome(['f1', 'f2'], 140); },
  guard() {
    G.f1 = [48, 112]; G.f2 = [70, 98]; // both gloves in front of the face
    glovesHome(['f1', 'f2'], 90);
    stand($('foe'), FOE + 6, { sy: 0.95, ms: 90 });
    pop('Guard!', { cls: 'side' });
    Sound.guard();
  },
  lowered() { hint(''); pop(''); lower(); },
  fake() {
    hint('');
    $(foeMitt).classList.remove('shake');
    glovesHome([foeMitt], 200); stand($('foe'), FOE, { ms: 200 });
    pop('Fake!', { cls: 'side', ms: 600 });
    Sound.fake();
  },
  hit() {
    calmDown();
    Sound.hit();
    if (S.fight.hearts) Sound.voice(any(['Ahia!', 'Che dolore!', 'Povera nonna!', 'Mamma mia!']));
    face('me', 'hurt');
    pow(ME + 10, 104, 1.7);
    stand($('me'), ME - 26, { r: -20, ms: 70 });
    stand($('foe'), FOE, { ms: 260 });
    after(110, () => glovesHome(['f1', 'f2'], 180));
    after(STUN - 60, () => S.mode === 'fight' && !S.fight.ducking && (face('me'), stand($('me'), ME, { ms: 120 })));
    after(STUN, () => S.mode === 'fight' && face('me'));
    pop('Ouch!', { ms: 500 });
    shakeRing(9);
  },
};
function lower() { G.f1 = [38, 78]; G.f2 = [66, 58]; glovesHome(['f1', 'f2'], 130); stand($('foe'), FOE, { ms: 130 }); }
function windUp(g, ms) {
  foeMitt = g;
  $(g).classList.add('shake');
  put($(g), 128, 128, 33, { s: 1.6, r: 20, ms });
  stand($('foe'), FOE + 12, { r: 9, ms });
}
function calmDown() { show('bang', false); $('dodge').classList.remove('now'); for (const g of ['f1', 'f2']) $(g).classList.remove('shake'); }
function shakeRing(a) {
  if (!calm.matches) ring.animate([...Array(7)].map((_, i) => ({ transform: `translate(${(i % 2 ? 1 : -1) * a * (1 - i / 6)}px,${((i % 3) - 1) * a * 0.5 * (1 - i / 6)}px)` })), 300);
}
/* bursts are reused, so fast punching never piles up new elements */
const pows = Array.from({ length: 4 }, () => { const e = document.createElement('div'); e.className = 'bit pow'; e.innerHTML = POW; ring.insertBefore(e, $('bang')); return e; });
let nPow = 0;
function pow(x, y, s) {
  const e = pows[nPow++ % pows.length], at = `translate(${X(x) - 42 * u}px,${Y(y) - 42 * u}px) rotate(${Math.random() * 90}deg)`;
  e.getAnimations().forEach((a) => a.cancel());
  e.animate([{ transform: `${at} scale(${s * 0.5})`, opacity: 1 }, { transform: `${at} scale(${s})`, opacity: 1, offset: 0.5 }, { transform: `${at} scale(${s * 1.1})`, opacity: 0 }], 190);
}
function float(t, x, y) {
  const e = document.createElement('b');
  e.className = 'bitty';
  e.textContent = t;
  e.style.cssText = `left:${Math.max(6, X(x) - 60 * u)}px;top:${Y(y)}px;font:${22 * u}px/1 Lucky,sans-serif;color:#ffd23c;-webkit-text-stroke:5px #1d1230;paint-order:stroke fill;white-space:nowrap`;
  ring.append(e);
  e.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-26 * u}px)`, opacity: 1, offset: 0.7 }, { transform: `translateY(${-32 * u}px)`, opacity: 0 }], 800).onfinish = () => e.remove();
}
function confetti(n) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i'), x = Math.random() * W, drift = (Math.random() - 0.5) * 90;
    b.className = 'bitty';
    b.style.cssText = `left:${x}px;top:-14px;width:9px;height:14px;border-radius:2px;background:${['#ffd23c', '#e2304a', '#fffaf0', '#2f86e8'][i % 4]}`;
    ring.append(b);
    b.animate([{ transform: 'none' }, { transform: `translate(${drift}px,${H * 0.95}px) rotate(${400 + Math.random() * 500}deg)` }], { duration: 900 + Math.random() * 700, delay: Math.random() * 250, easing: 'ease-in', fill: 'backwards' }).onfinish = () => b.remove();
  }
}

/* ---------- the two buttons ---------- */
function punch() {
  if (S.mode !== 'fight' || isOpen()) return;
  const got = S.fight.punch();
  if (!got) return;
  if (!got.blocked) S.punches++;
  const id = mitt++ % 2 ? 'm2' : 'm1', g = $(id), [x, y] = G[id], ty = 70 + Math.random() * 56;
  const at = (a, b, s) => `translate(${X(a) - 33 * u}px,${Y(b) - 33 * u}px) rotate(0deg) scale(${s})`;
  const far = got.blocked ? FOE - 74 : FOE - 34; // a guard stops the glove short
  g.getAnimations().forEach((a) => a.cancel());
  g.animate([{ transform: at(x, y, 1) }, { transform: at(far, ty, 1.3), offset: 0.35 }, { transform: at(x, y, 1) }], { duration: 170, easing: 'ease-out' });
  if (got.blocked) Sound.block();
  else {
    pow(FOE - 12, ty + 4, got.hard ? 1.25 : 0.8);
    Sound.punch(got.hard);
  }
  if (!got.blocked) nudge('foe', [{ transform: 'none' }, { transform: `translateX(${(got.hard ? 13 : 7) * u}px) rotate(${got.hard ? 6 : 3}deg)`, offset: 0.35 }, { transform: 'none' }], 150);
  nudge('me', [{ transform: 'none' }, { transform: `translateX(${7 * u}px) rotate(3deg)`, offset: 0.35 }, { transform: 'none' }], 150);
  hud();
  if (S.fight.over) end();
}
function dodge() { if (S.mode === 'fight' && !isOpen()) S.fight.dodge(); }

/* ---------- somebody won ---------- */
function end() {
  const f = S.fight, won = f.over === 'won';
  S.mode = 'done';
  cancelAnimationFrame(raf);
  stopTimers();
  Sound.music(0);
  calmDown(); show('dizzy', false); hint(''); hud();
  S.dodges += f.dodges;
  S.score += f.points;
  S.hearts = f.hearts;
  S.fight = null;
  const down = won ? 'foe' : 'me', side = won ? 1 : -1;
  if (f.over !== 'bell') {
    face(down, 'ko');
    $(down).classList.add('out');
    stand($(down), side * 60, { y: 60, r: side * 40, ms: 170 });
    after(170, () => stand($(down), side * 14, { y: 8, r: side * 84, ms: 260, ease: 'ease-in' }));
    for (const g of won ? ['f1', 'f2'] : ['m1', 'm2']) put($(g), side * (g.endsWith('1') ? -22 : 150), g.endsWith('1') ? 0 : -14, 33, { r: side * 60, ms: 430, ease: 'ease-in' });
    const up = won ? 'me' : 'foe';
    face(up, 'cheer');
    stand($(up), won ? ME : FOE, { ms: 150 });
    (won ? ['m1', 'm2'] : ['f1', 'f2']).forEach((g, i) => put($(g), -side * (i ? 142 : 42), 160, 33, { ms: 220, r: 0 }));
    shakeRing(12);
  }
  shown = { ...shown, pts: S.score };
  $('score').firstElementChild.textContent = S.score.toLocaleString('en-US');
  if (won) {
    Sound.ko();
    Sound.voice(any(['Al tappeto!', 'Che botta!', 'Incredibile!', 'Bellissimo!', 'Santo cielo!']));
    document.body.classList.add('party');
    confetti(36);
    pop('Knockout!', { cls: 'gold', small: `+${f.quick} for time left${f.clean ? `<br>+${f.clean} untouched` : ''}` });
    S.level++;
    after(1700, nextFight);
    return;
  }
  Sound.over();
  if (f.over === 'lost') Sound.voice('Al tappeto!');
  pop(f.over === 'bell' ? 'Time’s up!' : 'Knocked out!');
  S.why = f.over === 'bell' ? `The bell rang with ${first(S.foe)} still standing.` : `${CAST[S.foe].name} knocked you out.`;
  after(1500, finish);
}
function finish() {
  S.mode = 'over';
  const fresh = !S.practice && S.score > 0 && (S.level > best.level || (S.level === best.level && S.score > best.score));
  if (fresh) store.set('best', (best = { level: S.level, score: S.score }));
  pop('');
  showResult(fresh);
}

/* ---------- start screen ---------- */
function home() {
  stopTimers();
  S.mode = 'home';
  document.body.classList.remove('party');
  document.body.classList.add('home');
  $('me').classList.remove('out');
  pop(''); hint('');
  $('cast').innerHTML = CAST.map((c, i) => `<button aria-label="${c.name}" style="background:linear-gradient(${c.bg})">${fighter(i)}</button>`).join('');
  choose(S.me);
}
function choose(i, loud) {
  S.me = i;
  store.set('fighter', i);
  [...$('cast').children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
  $('who').innerHTML = `<b>${CAST[i].name}</b><span>${LORE[CAST[i].id]}</span>`;
  $('me').querySelector('.bob').innerHTML = fighter(i, loud ? 'cheer' : '');
  layout();
  if (loud) { Sound.pick(i); Sound.voice(CAST[i].name + '!'); stopTimers(); after(900, () => S.mode === 'home' && face('me')); }
}
$('cast').onclick = (e) => { const b = e.target.closest('button'); if (b) choose([...$('cast').children].indexOf(b), true); };
$('go').onclick = play;

/* ---------- cards ---------- */
let mustWait = 0, onClose = null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const many = (n, one, more = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
function open(html, close) {
  $('over').innerHTML = `<div class="card">${html}</div>`;
  $('over').hidden = false;
  $('over').scrollTop = 0;
  $('over').focus();
  document.body.classList.add('still');
  onClose = close;
  mustWait = performance.now() + 450; // so a late tap can't press something here
}
const isOpen = () => !$('over').hidden;
function closeCard() {
  $('over').hidden = true;
  $('over').innerHTML = '';
  onClose = null;
  document.body.classList.remove('still');
}
const press = (id, fn) => ($(id).onclick = () => performance.now() > mustWait && fn());

function showResult(fresh, saved) {
  const keep = !S.practice && S.score > 0;
  open(
    `<h2>You reached</h2><p class="num">Level ${S.level}</p><p class="pts">${many(S.score, 'point')}</p>
     ${fresh ? '<p class="fresh">New best!</p>' : ''}
     <p>${S.why} You landed ${many(S.punches, 'punch', 'punches')} and dodged ${S.dodges}.${fresh || S.practice || !best.level ? '' : ` Your best is level ${best.level} with ${many(best.score, 'point')}.`}</p>
     ${S.practice ? '<p class="note">Practice run, so this score isn’t kept.</p>' : saved ? '<p>Score saved.</p>' : keep ? `<form id="save"><input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" autocomplete="nickname" value="${esc(board.name)}"><button>Save score</button></form><p class="note" id="oops" role="alert" hidden></p>` : ''}
     <button id="again" class="main">Fight again</button><button id="start">Start screen</button><button id="list">Leaderboard</button>${ALL_GAMES}`,
    again,
  );
  press('again', again);
  press('start', toStart);
  press('list', () => showBoard(() => showResult(fresh, saved)));
  if ($('save'))
    $('save').onsubmit = async (e) => {
      e.preventDefault();
      const name = board.clean($('name').value), btn = $('save').querySelector('button'), oops = $('oops');
      if (btn.disabled) return;
      const tell = (t) => { oops.hidden = false; oops.textContent = t; };
      if (!name) return tell('Type a name first.');
      btn.disabled = true;
      try {
        await board.post(name, S.score, S.level);
        if (btn.isConnected) showBoard(() => showResult(fresh, true), { name, level: S.level, score: S.score });
      } catch (err) {
        btn.disabled = false;
        tell(/too many/.test(err.message) ? 'Lots of scores right now. Try again in a minute.' : 'That didn’t save. Try again.');
      }
    };
}
function again() { closeCard(); play(); }
function toStart() { closeCard(); home(); }
async function showBoard(backTo, mine) {
  open('<h2>Leaderboard</h2><p id="msg">Loading scores…</p><ol id="rows"></ol>' + (mine ? '<button id="again" class="main">Fight again</button><button id="start">Start screen</button>' + ALL_GAMES : '<button id="ok" class="main">Done</button>'), backTo);
  if (mine) { press('again', again); press('start', toStart); } // after saving a run
  else press('ok', backTo);
  const list = $('rows'), msg = $('msg');
  try {
    const rows = await board.top();
    if (!list.isConnected) return;
    msg.textContent = rows.length ? (board.online ? 'Highest level first, then points' : 'Highest level first, then points, on this device') : 'No scores yet. Be the first!';
    // mark the run that was just saved: the newest one that matches
    const me = rows.findLastIndex((r) => mine && r.name.toLowerCase() === mine.name.toLowerCase() && r.level === mine.level && r.score === mine.score);
    if (mine && me < 0) msg.textContent += '. This run didn’t make the list.';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (i === me) li.className = 'me';
      for (const t of [i + 1, r.name, 'Level ' + r.level]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      li.lastChild.append(Object.assign(document.createElement('small'), { textContent: many(r.score, 'point') }));
      list.append(li);
    });
    list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  } catch {
    if (list.isConnected) msg.textContent = 'Couldn’t load the scores. Try again in a minute.';
  }
}
function showHelp(close) {
  open(
    `<h2>How to play</h2><div class="how"><p><b>The goal</b>Knock out as many rivals as you can. Empty their bar before the 30-second bell and you move up a level. You have three hearts for the whole run, and they never come back.</p>
     <p><b>Controls</b>Tap Punch as fast as you can. When the red ! shows, hit Dodge. On a computer, click or J punches and right-click or F dodges. The right and left arrow keys work too.</p>
     <p><b>Hit back after a dodge</b>Your rival is wide open for a moment, and punches count double. That’s how you beat the clock.</p>
     <p><b>Stop when both gloves go up</b>That’s a guard. Your punches bounce off, your streak ends, and the third one brings a counter.</p>
     <p><b>Don’t dodge early</b>Later rivals wait, fake or throw a few in a row. No !, no punch.</p>
     <p><b>Points</b>A punch is 10. Every 20 in a row without being hit raises the streak, up to ×5. Dodges, time left and an untouched win add more. The leaderboard goes by level, then points.</p></div>
     <button id="ok" class="main">Got it</button>${ALL_GAMES}`,
    close,
  );
  press('ok', close);
}
function showPaused(close) {
  open('<h2>Paused</h2><p>The fight waits until you come back.</p><button id="ok" class="main">Keep fighting</button>' + ALL_GAMES, close);
  press('ok', close);
}
/* Cards open on the start screen or during a fight. The fight stops, and picks up after a short Ready */
function look(show) {
  if (isOpen() || !['home', 'fight', 'over'].includes(S.mode)) return;
  const fighting = S.mode === 'fight';
  cancelAnimationFrame(raf);
  Sound.music(0);
  show(() => {
    closeCard();
    if (!fighting) return;
    pop('Ready');
    Sound.ready();
    clearTimeout(look.t);
    look.t = setTimeout(() => {
      if (isOpen() || S.mode !== 'fight') return;
      pop('');
      Sound.music(Math.max(88, 116 - S.level * 2));
      run();
    }, READY);
  });
}

/* ---------- input: the buttons, the ring itself, the mouse buttons and the keyboard ---------- */
const flash = (id) => { const b = $(id); b.classList.add('down'); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove('down'), 80); };
const act = { punch: () => { flash('punch'); punch(); }, dodge: () => { flash('dodge'); dodge(); } };
for (const id of ['punch', 'dodge']) {
  $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); act[e.button === 2 ? 'dodge' : id](); });
  $(id).addEventListener('click', (e) => e.detail === 0 && act[id]()); // screen readers and switches
}
ring.addEventListener('pointerdown', (e) => {
  if (S.mode === 'home' || S.mode === 'over') return;
  e.preventDefault();
  if (e.pointerType === 'mouse') { if (e.button === 0) act.punch(); else if (e.button === 2) act.dodge(); } else act[e.clientX < innerWidth / 2 ? 'dodge' : 'punch']();
});
for (const el of [ring, $('pads')]) el.addEventListener('touchstart', (e) => S.mode !== 'home' && e.preventDefault(), { passive: false });
const KEYS = { KeyJ: 'punch', ArrowRight: 'punch', Space: 'punch', KeyF: 'dodge', ArrowLeft: 'dodge', ArrowDown: 'dodge' };
addEventListener('keydown', (e) => {
  if (isOpen()) {
    if (e.key === 'Escape' && onClose && performance.now() > mustWait) onClose();
    else if (/^( |Enter)$/.test(e.key) && e.repeat) e.preventDefault();
    else if (e.key === 'Enter' && e.target === $('over')) $('over').querySelector('.main')?.click();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (S.mode === 'home') {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); choose((S.me + step + CAST.length) % CAST.length, true); }
    else if (/^( |Enter)$/.test(e.key) && !e.repeat && !e.target.closest?.('button')) { e.preventDefault(); play(); }
    return;
  }
  const what = KEYS[e.code];
  if (!what) return;
  e.preventDefault();
  if (!e.repeat) act[what]();
});
addEventListener('keyup', (e) => S.mode !== 'home' && !isOpen() && e.code === 'Space' && e.preventDefault());
addEventListener('contextmenu', (e) => S.mode !== 'home' && !isOpen() && e.preventDefault());
$('scores').onclick = () => look(showBoard);
$('help').onclick = () => look(showHelp);
function setMute(m) {
  Sound.muted = m;
  store.set('mute', m);
  $('waves').style.opacity = m ? 0 : 1;
  $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}
function setQuiet(q) {
  Sound.quiet = q;
  store.set('quiet', q);
  $('vox').classList.toggle('off', q);
  $('vox').setAttribute('aria-label', q ? 'Turn the announcer on' : 'Turn the announcer off');
}
$('mute').onclick = () => setMute(!Sound.muted);
$('vox').onclick = () => setQuiet(!Sound.quiet);
for (const id of ['scores', 'help', 'vox', 'mute']) $(id).addEventListener('pointerup', () => $(id).blur());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return Sound.wake();
  Sound.sleep();
  if (S.mode === 'fight') look(showPaused);
});
function readHash() {
  const m = /^#level-(\d{1,3})$/.exec(location.hash);
  S.practice = m ? Math.max(1, +m[1]) : 0;
}
addEventListener('hashchange', readHash);

/* ---------- start ---------- */
$('punch').innerHTML = MY_GLOVE + 'Punch<small>J or click</small>';
$('dodge').innerHTML = DODGE_ICON + 'Dodge<small>F or right-click</small>';
setMute(store.get('mute', false));
setQuiet(store.get('quiet', false));
readHash();
home();
let sizing = 0;
new ResizeObserver(() => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(layout); }).observe(ring);
