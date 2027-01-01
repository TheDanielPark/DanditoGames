/* Everything the talking games share: the room, the secret card, the vote, the scores.
   Each game's game.js gives GAME (its words, its art and its rules) and then calls begin().

   The shared state, so that every phone works out the same screen by itself:
     size         how many can play, 3 to 6
     minutes      the length of the clock, 1 to 30, once somebody changed it
     list         which of GAME.lists is played, from 0
     p:<id>       a player { name, at (order of joining), c (color), gone }
     round        { r, n, who, odd, first, deal, scores, end }
     phase        { r, vote }     somebody called the vote, or took it back
     v:<id>       { r, on }       a vote
     x:<id>       { r }           the others went on without this player's vote
     g            { r, pick }     the odd one's guess */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f]{16}$/, CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, WIN = 5, KEEP = 4 * 3600e3;
const whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch {} };
const shuffle = (a) => { for (let i = a.length; i-- > 1;) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const list = (names) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

function valid(key, v) {
  if (key === 'size') return whole(v, 3, 6);
  if (key === 'list') return !!GAME.lists && whole(v, 0, GAME.lists.length - 1);
  if (key === 'minutes') return whole(v, 1, 30);
  if (key === 'round' && v === null) return true; // back in the lobby
  if (!v || typeof v !== 'object') return false;
  const [kind, id] = key.split(':');
  if (id !== undefined && !ID.test(id)) return false;
  if (kind === 'p') return !!id && typeof v.name === 'string' && v.name !== '' && v.name === clean(v.name) && whole(v.at, 0, 1e6) && whole(v.c, 0, 5);
  if (key === 'round') return ID.test(v.r) && whole(v.n, 1, 1e5) && Array.isArray(v.who) && whole(v.who.length, 3, 6) && v.who.every((i) => ID.test(i)) && v.who.includes(v.odd) && whole(v.first, 0, v.who.length - 1)
    && v.scores && typeof v.scores === 'object' && Object.entries(v.scores).every(([i, n]) => ID.test(i) && whole(n, 0, 99)) && (v.end === 0 || Number.isFinite(v.end)) && !!v.deal && GAME.valid(v.deal, v.who.length);
  if (!ID.test(v.r)) return false;
  if (key === 'phase') return typeof v.vote === 'boolean';
  if (key === 'g') return whole(v.pick, -1, 99);
  return !!id && (kind === 'x' || (kind === 'v' && ID.test(v.on)));
}

/* ---------- what the shared state means ---------- */
let room = null, me = null, picked = null, noted = new Set(), lookedAt = 0;
const person = (id) => room.get('p:' + id);
function players() { // everyone in the room, in the order they joined, each with a color of their own
  const free = [0, 1, 2, 3, 4, 5];
  const all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => ({ id: k.slice(2), ...room.get(k) })).filter((p) => !p.gone)
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(0, room.get('size'));
  for (const p of all) { const i = Math.max(0, free.indexOf(p.c)); p.color = free.splice(i, 1)[0]; }
  return all;
}
const nameOf = (id) => person(id)?.name ?? 'Someone';
const face = (id) => GAME.face(players().find((p) => p.id === id)?.color ?? person(id)?.c ?? 0);

/* Where a round stands. Votes that were cast keep counting when somebody leaves, so a result never changes afterwards */
function stand() {
  const round = room.get('round');
  if (!round) return { stage: 'lobby' };
  const now = (key) => { const v = room.get(key); return v?.r === round.r ? v : null; };
  const votes = {}, waiting = [];
  for (const id of round.who) {
    const on = now('v:' + id)?.on;
    if (on && on !== id && round.who.includes(on)) votes[id] = on;
    else if (!person(id)?.gone && !now('x:' + id)) waiting.push(id);
  }
  const s = { round, votes, waiting, guess: now('g')?.pick ?? null, cast: Object.keys(votes).length };
  const give = (pts) => ({ ...s, stage: 'done', pts, scores: Object.fromEntries(round.who.map((id) => [id, (round.scores[id] || 0) + (pts[id] || 0)])) });
  const others = round.who.filter((id) => id !== round.odd), each = (list, n, pts = {}) => { for (const id of list) pts[id] = (pts[id] || 0) + n; return pts; };
  if (GAME.early && s.guess !== null) { // the odd one guessed while the others were still talking
    s.right = s.guess === round.deal.pick; s.early = true;
    return give(s.right ? { [round.odd]: 3 } : each(others, 1));
  }
  if (waiting.length || !s.cast) {
    const here = round.who.filter((id) => !person(id)?.gone);
    if (here.length < 3 || !here.includes(round.odd) || !waiting.length) return { ...s, stage: 'void', left: here.includes(round.odd) ? null : round.odd };
    const late = round.end && room.timed && room.now() >= round.end;
    return { ...s, late, stage: s.cast || late || now('phase')?.vote ? 'vote' : 'talk' };
  }
  s.count = {};
  for (const on of Object.values(votes)) s.count[on] = (s.count[on] || 0) + 1;
  const top = Math.max(...Object.values(s.count)), most = Object.keys(s.count).filter((id) => s.count[id] === top);
  s.accused = most.length === 1 ? most[0] : null;
  s.caught = s.accused === round.odd;
  const sharp = each(others.filter((id) => votes[id] === round.odd), 1);
  if (!s.caught) return give({ ...sharp, [round.odd]: 2 });
  if (GAME.lastGuess) {
    if (s.guess === null && !person(round.odd)?.gone) return { ...s, stage: 'guess' };
    s.right = s.guess === round.deal.pick;
    if (s.right) return give({ ...sharp, [round.odd]: 1 });
  }
  return give(each(others, 1, sharp));
}

const minutes = (n) => room.get('minutes') ?? GAME.minutes(n); // somebody's pick, or what suits the number of players
function start(again) {
  const before = stand(), who = players().map((p) => p.id);
  if (who.length < 3) return;
  const odd = who[random(who.length)];
  let first = random(who.length);
  if (who[first] === odd) first = random(who.length); // going first is hardest for the odd one, so it happens half as often
  const scores = {};
  if (!again && before.scores) for (const id of who) scores[id] = before.scores[id] || 0;
  else if (!again && before.round) for (const id of who) scores[id] = before.round.scores[id] || 0;
  room.set('round', { r: newId(), n: again || !before.round ? 1 : before.round.n + 1, who, odd, first, scores,
    deal: GAME.deal(who.length, before.round?.deal), end: GAME.minutes ? room.now() + minutes(who.length) * 60e3 : 0 });
}

/* ---------- the room ---------- */
const seated = () => me && players().some((p) => p.id === me);
function sit() { // take a free place, once the room is known
  const now = players(), old = person(me);
  if (now.length >= room.get('size')) return;
  const taken = new Set(now.map((p) => p.c)), all = Object.keys(room.state).filter((k) => k.startsWith('p:')).map((k) => room.get(k));
  const names = now.map((p) => p.name.toLowerCase());
  let name = clean(read(localStorage, 'party-name')) || 'Guest';
  for (let n = 2, base = name; names.includes(name.toLowerCase()); n++) name = clean(base.slice(0, 10)) + ' ' + n;
  const c = old && !taken.has(old.c) ? old.c : [0, 1, 2, 3, 4, 5].find((c) => !taken.has(c));
  room.set('p:' + me, { name, at: Math.max(-1, ...all.map((p) => p.at)) + 1, c });
}
function enter(code, { state = {}, id, ahead = null, size } = {}) {
  me = id || newId(); picked = null; removed = beaten = false; noted.clear(); opened = Date.now(); view.last = null;
  if (size) { state = { size: [size, 1, me], ['p:' + me]: [{ name: clean(read(localStorage, 'party-name')) || 'Guest', at: 0, c: random(6) }, 2, me] }; ahead = 0; }
  history.replaceState(null, '', '#' + code);
  room = new Room({ game: GAME.key, code, id: me, state, ahead, valid, onchange: changed });
  stayOn(); draw();
}
let saved = '', opened = 0, removed = false, beaten = false, sitting = 0;
function changed(from) {
  if (from !== room) return;
  if (room.status === 'moved') { const r = room; room = null; return home(`You opened ${r.code} in another tab, so this one stopped.`); }
  if (room.status === 'left') return;
  const mark = room.mark();
  if (mark !== saved && room.get('size')) {
    saved = mark;
    const game = { code: room.code, id: me, state: room.state, ahead: room.ahead, at: Date.now() };
    write(sessionStorage, GAME.key, game); write(localStorage, GAME.key, game);
  }
  if (room.get('size') && !seated() && !removed) {
    const mine = person(me);
    if (mine?.gone && !beaten) removed = true; // the others took this phone out while it was asleep
    else if (mine && !mine.gone) { beaten = true; room.set('p:' + me, { ...mine, gone: true }); } // two came for the last place, and the other was first
    else if (room.joined && room.synced && Date.now() > sitting) { sitting = Date.now() + 300; sit(); }
  }
  draw();
}
function leave() {
  if (seated()) room.set('p:' + me, { ...person(me), gone: true });
  const r = room; room = null; setTimeout(() => r.end('left'), 150);
  for (const store of [sessionStorage, localStorage]) try { store.removeItem(GAME.key); } catch {}
  home();
}
let lock = null;
async function stayOn() { try { if (room && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', stayOn);

/* ---------- screens ---------- */
function view(name, html) { // only what changed is drawn again, and never while the secret card is held
  const main = $('main');
  if (view.last === html) return;
  const same = view.name === name, at = document.activeElement?.closest?.('#main [data-do]');
  const focus = at && `[data-do="${at.dataset.do}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '');
  view.last = html; view.name = name;
  main.innerHTML = html; main.className = name;
  if (!same) { scrollTo(0, 0); main.classList.add('in'); }
  if (same && focus) main.querySelector(focus)?.focus({ preventScroll: true });
}
const button = (act, label, more = '') => `<button class="b" data-do="${act}" ${more}>${label}</button>`;
const sizes = (now, least, act) => `<div class="sizes" role="group" aria-label="How many players">${[3, 4, 5, 6].map((n) => `<button data-do="${act}" data-v="${n}" aria-pressed="${n === now}" ${n < least ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;

const listPicker = () => {
  if (!GAME.lists) return '';
  const now = room.get('list') ?? 0, [name, all] = GAME.lists[now];
  return `<h2>List of places</h2><div class="sizes five" role="group" aria-label="List of places">${GAME.lists.map(([n], i) => `<button data-do="list" data-v="${i}" aria-pressed="${i === now}" aria-label="List ${i + 1}, ${n}">${i + 1}</button>`).join('')}</div><p class="small"><b>${esc(name)}:</b> ${esc(all.slice(0, 3).join(', '))} and ${all.length - 3} more</p>`;
};
const clockPicker = () => {
  if (!GAME.minutes) return '';
  const now = minutes(room.get('size')), step = (by, label) => `<button data-do="minutes" data-v="${by}" aria-label="${Math.abs(by)} ${Math.abs(by) === 1 ? 'minute' : 'minutes'} ${by < 0 ? 'less' : 'more'}" ${now === (by < 0 ? 1 : 30) ? 'disabled' : ''}>${label}</button>`;
  return `<h2>Time to talk</h2><div class="sizes time" role="group" aria-label="Time to talk">${step(-5, '−5')}${step(-1, '−1')}<p role="status"><b>${now}</b> min</p>${step(1, '+1')}${step(5, '+5')}</div>`;
};

let want = 4;
function home(note = '') {
  history.replaceState(null, '', location.pathname);
  $('code').hidden = true; $('over').hidden = true; $('line').hidden = true;
  view.last = null;
  const old = read(sessionStorage, GAME.key) || read(localStorage, GAME.key), back = old && CODE.test(old.code) && Date.now() - old.at < KEEP;
  view('home', `<div class="hero">${GAME.hero}</div><h1>${GAME.name}</h1><p class="pitch">${GAME.pitch}</p>
    <p id="msg" role="alert">${esc(note)}</p>
    ${back ? button('back', `Go back to ${esc(old.code)}`, 'style="--n:1"') : ''}
    <label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>
    <section class="start"><h2>How many are playing?</h2>${sizes(want, 3, 'want')}${button('open', 'Start a room')}</section>
    <form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>`);
  document.querySelector('.join').onsubmit = (e) => { e.preventDefault(); const c = $('typed').value.trim().toUpperCase(); if (!CODE.test(c)) return say('A code is four letters, like KRTB. It never has vowels.'); if (named()) enter(c); };
}
function invited(code) {
  view('home', `<div class="hero">${GAME.hero}</div><h1>${GAME.name}</h1><p class="pitch">${GAME.pitch}</p><p id="msg" role="alert"></p>
    <label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>
    ${button('enter', `Join ${code}`, `data-v="${code}"`)}${button('home', 'Start my own room').replace('"b"', '"b plain"')}`);
}
const say = (text) => { const m = $('msg'); if (m) m.textContent = text; };
function named() {
  const name = clean($('name').value);
  if (!name) { say('Type your name first, so the others know who you are.'); $('name').focus(); return false; }
  write(localStorage, 'party-name', name); return true;
}

const seat = (id, more = '', cls = '') => `<li class="${cls}">${face(id)}<b>${esc(nameOf(id))}</b>${more}</li>`;
let stageWas = '';
function draw() {
  if (!room || room.closed) return;
  $('code').hidden = false; $('code').querySelector('b').textContent = room.code;
  $('line').hidden = room.joined || Date.now() - opened < 2500 || !(Date.now() - room.opened > 1500 || room.tries > 1);
  if (!room.get('size')) return view('wait', `<div class="hero">${GAME.hero}</div><h2>Looking for ${room.code}</h2><p>${Date.now() - opened > 7000 ? 'No answer yet. Check the code, and ask someone in the room to open the game on their phone.' : 'One moment.'}</p>${button('leave', 'Cancel').replace('"b"', '"b plain"')}`);
  if (removed) return view('wait', `<h2>You’re out of ${room.code}</h2><p>The others took you out while your phone was away.</p>${button('sit', 'Join again')}${button('leave', 'Leave').replace('"b"', '"b plain"')}`);
  if (!seated()) return view('wait', `<div class="hero">${GAME.hero}</div><h2>${room.code} is full</h2><p>It’s set for ${room.get('size')} players. Someone in the room can tap the code at the top and pick a bigger number, and you’ll join by yourself.</p>${button('leave', 'Cancel').replace('"b"', '"b plain"')}`);
  const s = stand(), round = s.round, now = round ? round.r + s.stage : 'lobby';
  if (now !== stageWas) {
    const fresh = stageWas !== '';
    stageWas = now; picked = null;
    if (s.stage === 'talk') noted.clear();
    if (s.stage !== 'lobby' && !$('over').hidden && $('over').dataset.kind !== 'help') close();
    lookedAt = Date.now();
    if (fresh) {
      const mine = (s.pts?.[me] || 0) > 0;
      ({ talk: SFX.deal, vote: SFX.vote, guess: () => { SFX.drum(); SFX.good(); }, done: () => { if (!GAME.lastGuess || !s.caught) SFX.drum(); mine ? SFX.good() : SFX.bad(); } })[s.stage]?.();
      if (s.stage === 'vote' || s.stage === 'talk') try { navigator.vibrate?.(120); } catch {}
    }
  }
  if (s.stage === 'lobby') return lobby();
  if (!round.who.includes(me) && !['done', 'void'].includes(s.stage)) return view('wait', `<div class="hero">${GAME.hero}</div><h2>A round is on</h2><p>${esc(list(round.who.map(nameOf)))} are playing. You’re in from the next round.</p>`);
  ({ talk, vote, guess, done: result, void: nobody })[s.stage](s);
  const clock = $('clock');
  if (clock) { const left = Math.max(0, Math.ceil((round.end - room.now()) / 1000)); clock.textContent = `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`; clock.classList.toggle('low', left <= 30); }
}

function lobby() {
  const now = players(), size = room.get('size'), short = size - now.length;
  view('lobby', `<p class="lead">Your code</p><p class="big">${room.code}</p>${button('share', 'Send invite link').replace('"b"', '"b plain"')}
    <ul class="seats">${now.map((p) => seat(p.id, p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`)).join('')}${'<li class="free"><b>Free place</b></li>'.repeat(short)}</ul>
    <h2>Players</h2>${sizes(size, now.length, 'size')}${clockPicker()}${listPicker()}
    ${button('start', short ? `Waiting for ${short} more` : 'Deal the cards', short ? 'disabled' : '')}
    <p class="small">${short && now.length >= 3 ? `To play with ${now.length}, pick ${now.length} above.` : 'Anyone can start once every place is taken.'}</p>`);
}

/* the secret card: face down until it's held, so nobody reads it over a shoulder */
const card = (s) => { const [small, big, note] = GAME.secret(s.round, me); return `<button class="card" data-hold aria-label="Hold to see your secret card"><span class="down">${GAME.cardBack}<b>Hold to look</b></span><span class="up" aria-hidden="true"><small>${esc(small)}</small><b>${esc(big)}</b><small>${esc(note)}</small></span></button>`; };
const order = (round) => round.who.map((_, i) => round.who[(round.first + i) % round.who.length]);
function talk(s) { view('talk', GAME.talk(s, card(s)) + `<div class="foot">${GAME.early ? button('know', 'I know where we are').replace('"b"', '"b plain"') : ''}${button('call', GAME.early ? 'Vote now' : 'Everyone’s had a turn: vote')}</div>`); }

const sleepy = (ids, act, what) => ids.filter((id) => id !== me && !room.awake(id)).map((id) => `<p class="small">${esc(nameOf(id))}’s phone looks asleep. <button class="link" data-do="${act}" data-v="${id}">${what} ${esc(nameOf(id))}</button></p>`).join('');
function vote(s) {
  const mine = s.votes[me], can = !mine && s.waiting.includes(me);
  view('vote', `<h2>${can ? GAME.ask : 'Your vote is in'}</h2>${s.late && can ? '<p>Time’s up.</p>' : ''}
    <ul class="faces">${s.round.who.filter((id) => id !== me).map((id) => `<li><button data-do="pick" data-v="${id}" aria-pressed="${id === (mine || picked)}" ${can ? '' : 'disabled'}>${face(id)}<b>${esc(nameOf(id))}</b></button></li>`).join('')}</ul>
    ${can ? button('lock', picked ? `Vote for ${esc(nameOf(picked))}` : 'Tap someone', picked ? '' : 'disabled') : `<p class="lead">Waiting for ${esc(list(s.waiting.map(nameOf)))}</p>`}
    ${!s.cast && !s.late ? button('uncall', 'Back to talking').replace('"b"', '"b plain"') : ''}
    ${sleepy(s.waiting, 'skip', 'Count the votes without')}<p class="small">If it’s a tie, nobody is caught.</p>`);
}
function guess(s) {
  const mine = s.round.odd === me, odd = esc(nameOf(s.round.odd));
  view('guess', `<div class="show caught">${GAME.odd}</div><h2>${mine ? 'They caught you!' : `You caught ${odd}!`}</h2>
    <p>${mine ? 'Guess the secret word and you still get a point.' : `${odd} gets one guess at the secret word. Don’t say it.`}</p>
    ${mine ? GAME.board(s.round, picked) + button('guess', picked === null ? 'Tap a word' : `Guess ${esc(GAME.pickName(s.round, picked))}`, picked === null ? 'disabled' : '') : sleepy([s.round.odd], 'noguess', 'Go on without')}`);
}
const points = (n) => `${n} point${n === 1 ? '' : 's'}`;
function result(s) {
  const { round } = s, odd = esc(nameOf(round.odd)), top = Math.max(...Object.values(s.scores)), over = top >= WIN;
  const winners = round.who.filter((id) => s.scores[id] === top), you = round.odd === me;
  const head = s.early ? (s.right ? `${odd} woke up and knew!` : `${odd} woke up and guessed wrong`) : s.caught ? (GAME.lastGuess ? (s.right ? `${odd} guessed it!` : `${odd} didn’t know it`) : `You caught ${odd}!`) : `${odd} got away!`;
  const why = s.early ? `The guess was ${esc(GAME.pickName(round, s.guess))}.` : s.caught ? (GAME.lastGuess ? (s.guess >= 0 && s.guess !== null ? `The guess was ${esc(GAME.pickName(round, s.guess))}.` : 'There was no guess.') : '') : s.accused ? `${esc(nameOf(s.accused))} got the most votes, and was ${GAME.innocent}.` : 'The vote was a tie.';
  const rows = [...round.who].sort((a, b) => s.scores[b] - s.scores[a]).map((id) => seat(id, `${s.pts[id] ? `<em>+${s.pts[id]}</em>` : ''}<span class="dots" role="img" aria-label="${points(s.scores[id])}">${Array.from({ length: WIN }, (_, i) => `<i class="${i < s.scores[id] ? 'on' : ''}"></i>`).join('')}</span><small>${s.votes[id] && !s.early ? 'voted for ' + esc(nameOf(s.votes[id])) : ''}</small>`, id === round.odd ? 'odd' : '')).join('');
  view('result', `<div class="show ${s.caught && GAME.lastGuess ? '' : 'slow'}"><div class="pop">${GAME.odd}</div><h2>${head}</h2><p>${why} ${GAME.was(round)}</p></div>
    <ul class="scores">${rows}</ul>
    ${over ? `<p class="lead win">${winners.includes(me) && winners.length === 1 ? 'You win the game!' : `${esc(list(winners.map(nameOf)))} ${winners.length > 1 ? 'win' : 'wins'} the game!`}</p>` : `<p class="small">First to ${WIN} points wins.</p>`}
    ${players().length < 3 ? button('lobby', 'Back to the room') : button(over ? 'again' : 'next', over ? 'Play again' : 'Next round')}
    ${over ? button('lobby', 'Change who’s playing').replace('"b"', '"b plain"') : ''}`);
}
function nobody(s) { view('wait', `<div class="hero">${GAME.hero}</div><h2>This round is off</h2><p>${s.left ? `${esc(nameOf(s.left))} left, and was ${GAME.theOdd}.` : 'Too few players are left in it.'} Nobody gets a point.</p>${players().length < 3 ? button('lobby', 'Back to the room') : button('next', 'Next round')}`); }

/* ---------- cards on top ---------- */
let before = null;
function sheet(kind, html) { before ??= document.activeElement; const o = $('over'); o.dataset.kind = kind; o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false; o.scrollTop = 0; o.focus(); }
function close() { $('over').hidden = true; $('over').innerHTML = ''; before?.focus?.({ preventScroll: true }); before = null; }
const help = () => sheet('help', `<h2>How to play</h2>${GAME.help}${button('close', 'Got it')}`);
function people() {
  const now = players();
  sheet('room', `<h2>Room ${room.code}</h2><ul class="seats">${now.map((p) => seat(p.id, p.id === me ? '<i>you</i>' : room.awake(p.id) ? '' : `<button class="out" data-do="out" data-v="${p.id}">Take out</button>`)).join('')}</ul>
    <h3>Players</h3>${sizes(room.get('size') || 3, now.length, 'size')}${clockPicker()}${listPicker()}<p class="small">${GAME.minutes ? 'New players, a new time and a new list count from the next round.' : 'Someone new joins from the next round.'}</p>
    ${button('share', 'Send invite link')}${button('leave', 'Leave the room').replace('"b"', '"b plain"')}${button('close', 'Close').replace('"b"', '"b plain"')}`);
}
function know(s) {
  if (s.round.odd !== me) return sheet('know', `<h2>You already know</h2><p>This button is for ${GAME.theOdd}, who can stop the round by naming the place. Everyone has it, so nobody can tell who is who.</p>${button('close', 'Back to talking')}`);
  sheet('know', `<h2>Where are you?</h2><p>One try. Right is worth 3 points. Wrong, and everyone else gets one.</p>${GAME.board(s.round, picked)}${button('guess', picked === null ? 'Tap a place' : `We’re at: ${esc(GAME.pickName(s.round, picked))}`, picked === null ? 'disabled' : '')}${button('close', 'Keep talking').replace('"b"', '"b plain"')}`);
}

/* ---------- taps ---------- */
function again(act, v) { // the room's card shows the new pick, and the tapped button keeps its place
  if ($('over').hidden) return;
  const at = $('over').scrollTop; people(); $('over').scrollTop = at;
  $('over').querySelector(`[data-do=${act}][data-v="${v}"]:not(:disabled)`)?.focus({ preventScroll: true });
}
const DO = {
  want: (v) => { const name = $('name').value, typed = $('typed').value; want = +v; home(); $('name').value = name; $('typed').value = typed; document.querySelector(`[data-do=want][data-v="${v}"]`).focus(); },
  open: () => named() && enter(newCode(), { size: want }),
  enter: (v) => named() && enter(v),
  back: () => { const old = read(sessionStorage, GAME.key) || read(localStorage, GAME.key); const state = {}; for (const [k, e] of Object.entries(old.state || {})) if (Array.isArray(e) && valid(k, e[0])) state[k] = e; enter(old.code, { id: old.id, ahead: old.ahead, state }); },
  home: () => home(), leave, close, sit: () => { removed = false; sit(); draw(); },
  size: (v) => { if (+v >= players().length) room.set('size', +v); if (!$('over').hidden) people(); },
  minutes: (by) => {
    room.set('minutes', Math.min(30, Math.max(1, minutes(room.get('size')) + +by)));
    again('minutes', by);
  },
  list: (v) => { room.set('list', +v); again('list', v); },
  out: (id) => { if (person(id) && !room.awake(id)) room.set('p:' + id, { ...person(id), gone: true }); if (!$('over').hidden) people(); },
  share: async (_, b) => {
    const url = location.origin + location.pathname + '#' + room.code, word = b.textContent, tell = (w) => { b.textContent = w; setTimeout(() => { b.textContent = word; }, 2000); };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} }
    else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
  },
  start: () => players().length === room.get('size') && start(true),
  // a second tap just after somebody else's would skip a screen nobody has read
  next: (_, b, s) => (s.stage === 'void' || Date.now() - lookedAt > 1500) && start(false), again: () => Date.now() - lookedAt > 1500 && start(true),
  lobby: () => { room.state.round && room.set('round', null); },
  call: (_, b, s) => s.stage === 'talk' && room.set('phase', { r: s.round.r, vote: true }),
  uncall: (_, b, s) => s.stage === 'vote' && !s.cast && room.set('phase', { r: s.round.r, vote: false }),
  pick: (id) => { picked = id; draw(); },
  lock: (_, b, s) => s.stage === 'vote' && picked && s.waiting.includes(me) && room.set('v:' + me, { r: s.round.r, on: picked }),
  skip: (id, b, s) => s.stage === 'vote' && s.waiting.includes(id) && room.set('x:' + id, { r: s.round.r }),
  know: (_, b, s) => { picked = null; know(s); },
  word: (v, b, s) => { // on the talk screen a tap crosses a word off, for this phone only; on a guess it picks it
    const i = +v;
    if (s.stage === 'guess') { picked = i; draw(); }
    else if (b.closest('#over')) { picked = i; const at = $('over').scrollTop; know(s); $('over').scrollTop = at; }
    else { noted.has(i) ? noted.delete(i) : noted.add(i); draw(); }
  },
  guess: (_, b, s) => picked !== null && s.round.odd === me && (s.stage === 'guess' || (GAME.early && s.stage === 'talk')) && room.set('g', { r: s.round.r, pick: picked }),
  noguess: (_, b, s) => s.stage === 'guess' && room.set('g', { r: s.round.r, pick: -1 })
};
addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-do]');
  if (!b || b.disabled) return;
  SFX.tap(); DO[b.dataset.do](b.dataset.v, b, room && room.get('size') ? stand() : null);
});
// holding the card: by finger, mouse or keyboard
let held = null;
const hold = (b) => { held = b; b.classList.add('held'); b.querySelector('.up').removeAttribute('aria-hidden'); };
const release = () => { if (held) { held.classList.remove('held'); held.querySelector('.up').setAttribute('aria-hidden', 'true'); held = null; } };
addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-hold]'); if (b) hold(b); });
for (const type of ['pointerup', 'pointercancel', 'blur', 'keyup']) addEventListener(type, release);
document.addEventListener('visibilitychange', release);
addEventListener('contextmenu', (e) => e.target.closest?.('[data-hold]') && e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('over').hidden) return close();
  const b = e.target.closest?.('[data-hold]');
  if (b && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) hold(b); }
  if (e.key === 'Tab' && !$('over').hidden) { // stay inside the open card
    const all = [...$('over').querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
    if (all.length && (e.shiftKey ? i <= 0 : i === all.length - 1)) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  }
});

function begin() {
  $('help').onclick = help;
  $('code').onclick = () => room?.get('size') && people();
  const show = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  $('mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} show(); }; show();
  const code = location.hash.slice(1).toUpperCase(), old = read(sessionStorage, GAME.key);
  if (old && old.code === code && Date.now() - old.at < KEEP) DO.back(); // a reload keeps the place
  else CODE.test(code) ? invited(code) : home();
}
addEventListener('hashchange', () => { const code = location.hash.slice(1).toUpperCase(); if (!room && CODE.test(code)) invited(code); });
