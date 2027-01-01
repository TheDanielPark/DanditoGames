/* The game on one phone. Everything that matters is in the shared state, so both phones see the same round:
   g = which match and round, log = the moves played so far, pick-* = who poisoned what. Practice uses the same with a pretend link */
const over = $('over'), board = scoreBoard('one-is-poison');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const text = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };
const GUESTS = ['Fox', 'Goose'], ROLES = ['host', 'guest'];

/* ---------- the shared state ---------- */
const KEY = 'one-is-poison', KEEP = 2 * 3600e3;
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const good = s => typeof s === 'string' && s.length === 4 && [...s].every(c => LETTERS.includes(c));
const clean = s => s.toUpperCase().replace(/[^A-Z]/g, '');
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
const valid = (key, v) => {
  if (key === 'g') return !!v && typeof v === 'object' && whole(v.m, 1, 1e6) && whole(v.k, 1, 1e6) && whole(v.n, 1, 99) && whole(v.f, 0, 1) && whole(v.w0, 0, RULES.wins) && whole(v.w1, 0, RULES.wins);
  if (key === 'log') return Array.isArray(v) && v.length === 2 && whole(v[0], 1, 1e6) && Array.isArray(v[1]) && v[1].length <= 90 && v[1].every(m => typeof m === 'string' && MOVE.test(m));
  if (/^pick-(host|guest)$/.test(key)) return Array.isArray(v) && v.length === 2 && whole(v[0], 1, 1e6) && whole(v[1], 0, RULES.glasses - 1);
  if (/^name-(host|guest)$/.test(key)) return typeof v === 'string' && v.length <= 16 && board.clean(v) === v;
  return /^(next|again)-(host|guest)$/.test(key) && whole(v, 1, 1e6);
};
/* practice: the same shared state, with the computer in the other chair */
class Practice {
  role = 'host'; status = 'linked'; solo = true; peer = 'bot'; code = ''; state = {}; closed = false;
  get(key) { return this.state[key]; }
  set(key, v) { this.state[key] = v; this.onchange(this); }
  end(status) { this.closed = true; this.status = status; clearTimeout(this.timer); this.onchange(this); }
  think(what, ms, fn) { if (this.busy === what) return; this.busy = what; clearTimeout(this.timer); this.timer = setTimeout(fn, ms); }
}
let link = null, me = 0, saved = '', lock = null;
const fresh = (m, k) => ({ m, k, n: 1, f: Math.random() * 2 | 0, w0: 0, w1: 0 });
const picksOf = g => ROLES.map(r => { const p = link.get('pick-' + r); return p?.[0] === g.k ? p[1] : null; });
const movesOf = g => { const l = link.get('log'); return l?.[0] === g.k ? l[1] : []; };
const both = (key, v) => ROLES.every(r => link.get(key + r) === v);
const winsNow = (g, s) => [0, 1].map(p => g['w' + p] + (s?.phase === 'over' && s.loser === 1 - p ? 1 : 0));
const matchOver = w => Math.max(...w) >= RULES.wins;
const rival = () => link?.solo ? 'Goose' : link?.get('name-' + ROLES[1 - me]) || GUESTS[1 - me];
const who = p => p === me ? 'You' : rival();
const does = (p, you, they) => p === me ? 'You ' + you : `${rival()} ${they}`;

function enter({ code, role, id = newId(), peer = null, state = {} }) {
  const safe = {}; for (const [k, e] of Object.entries(state)) if (Array.isArray(e) && valid(k, e[0])) safe[k] = e;
  saved = '';
  const l = link = new Link({ code, role, id, peer, state: safe, valid });
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  write(sessionStorage, KEY, { code, role, id, peer, state: safe, at: Date.now() });
  const name = board.clean(read(localStorage, KEY + '-name') || '');
  if (l.get('name-' + role) !== name) l.set('name-' + role, name);
  seat(); l.onchange = sync; awake(); sync(l);
}
function practice() { link = new Practice(); link.onchange = sync; seat(); sync(link); }
function seat() { run++; pumping = false; shut(); me = link.role === 'host' ? 0 : 1; curK = 0; view = null; asked = ''; }
function leave(note = '') {
  const solo = link?.solo; link = null; lock?.release().catch(() => {}); lock = null;
  if (!solo) write(sessionStorage, KEY, null);
  home(); if (note) phonesCard(note);
}
const quit = () => { shut(); link ? link.end('left') : home(); };
async function awake() { try { if (link && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && !link?.solo) awake(); });

const WORDS = {
  connecting: () => 'Connecting…',
  waiting: l => l.role === 'host' ? 'Waiting for the other phone' : `Looking for ${l.code}. Check the code, and ask the other player to keep the game open.`,
  away: () => `${rival()}’s phone is locked or in another app.`,
  lost: () => `Lost ${rival()}’s phone. Waiting for it to come back.`,
  left: () => `${rival()} left the table.`
};
/* the first phone sets up each round */
function lead(g) {
  const picks = picksOf(g); if (picks.includes(null)) return;
  const s = replay(g.f, picks, movesOf(g)); if (s.phase !== 'over') return;
  const w = winsNow(g, s);
  if (matchOver(w)) { if (both('again-', g.m)) link.set('g', fresh(g.m + 1, g.k + 1)); }
  else if (both('next-', g.k)) link.set('g', { ...g, k: g.k + 1, n: g.n + 1, f: 1 - g.f, w0: w[0], w1: w[1] });
}
let turnBusy = false, turnAgain = false;
function sync(l) { // setting something in here calls back at once, so take turns
  if (l !== link) return;
  if (turnBusy) { turnAgain = true; return; }
  turnBusy = true; try { do { turnAgain = false; check(l); } while (turnAgain && l === link); } finally { turnBusy = false; }
}
function check(l) {
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has two players.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  if (l.role === 'host' && l.status === 'linked' && !l.get('g')) l.set('g', fresh(1, 1));
  if (!l.solo) {
    const now = JSON.stringify([l.peer, l.state]);
    if (now !== saved) { saved = now; const game = { code: l.code, role: l.role, id: l.id, peer: l.peer, state: l.state, at: Date.now() }; write(sessionStorage, KEY, game); write(localStorage, KEY, game); }
  }
  const g = l.get('g');
  if (!l.peer || !g) return inviteCard();
  if (l.role === 'host') lead(g);
  if (card.startsWith('invite')) shut();
  const trouble = l.status === 'linked' ? '' : (WORDS[l.status] || WORDS.connecting)(l);
  $('wait').hidden = !trouble; text($('waitword'), trouble);
  if (l.solo) bot(l.get('g'));
  foot(); pump();
}
function bot(g) {
  const k = g.k, picks = picksOf(g), moves = movesOf(g), set = (key, v) => () => link?.solo && link.set(key, v);
  if (picks[1] === null) return link.think('pick' + k, 900, set('pick-guest', [k, botPick(1)]));
  if (picks[0] === null) return;
  const s = replay(g.f, picks, moves);
  if (s.phase === 'over') { if (link.get('next-guest') !== k) set('next-guest', k)(); if (link.get('again-guest') !== g.m) set('again-guest', g.m)(); return; }
  if (actor(s) !== 1 || shown !== moves.length || pumping || curK !== k) return; // it waits until everything has been shown
  link.think('move' + k + ':' + moves.length, s.phase === 'watch' ? RULES.watch : 1500, () => { if (link?.solo) link.set('log', [k, [...moves, botMove(s, 1)]]); });
}

/* ---------- showing it: moves are played one after the other, then whoever is next is asked ---------- */
let run = 0, curK = 0, shown = 0, view = null, pumping = false, asked = '', dealt = false, answer = null, react = 0;
const sleep = ms => { const at = run; return new Promise(r => setTimeout(() => at === run && r(), ms)); };
function plates(turn = -1) {
  const g = link?.get('g'), w = g ? winsNow(g, view) : null;
  for (const p of [0, 1]) {
    const e = $('p' + p), html = `<span>${esc(link && g ? who(p) : GUESTS[p])}</span>` + (w ? Array.from({ length: RULES.wins }, (_, i) => `<i class="${i < w[p] ? 'w' : ''}"></i>`).join('') : '');
    if (e.innerHTML !== html) e.innerHTML = html;
    e.classList.toggle('on', p === turn);
  }
  layout();
}
function say(title, words = '', btns = [], extra = '') {
  answer = null; table([]);
  $('panel').innerHTML = `<h2>${esc(title)}</h2>${words ? `<p>${esc(words)}</p>` : ''}${extra}${btns.length ? `<div class="row">${btns.map(([id, l, c = '']) => `<button class="b ${c}" data-id="${id}">${esc(l)}</button>`).join('')}</div>` : ''}`;
}
function table(list) { glasses.forEach(g => { const ok = list.includes(g.id); g.el.classList.toggle('can', ok); g.el.classList.toggle('far', !!list.length && !ok && !g.el.classList.contains('sel')); g.el.tabIndex = ok ? 0 : -1; }); }
/* shows a choice. The answer is a button's name or a glass's number */
function ask(title, words, btns, list, then, extra) { say(title, words, btns, extra); table(list); answer = { list, then }; }
function reply(v) { const a = answer; if (!a) return; SFX.tap(); a.then(v); }
$('panel').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) reply(b.dataset.id); });
$('world').addEventListener('click', e => { const g = glasses.find(x => x.el === e.target.closest('.glass')); if (g && answer?.list.includes(g.id)) reply(g.id); });
const mark = (id, p) => { const e = glasses[id].el; if (!e.querySelector('.o' + p)) e.insertAdjacentHTML('beforeend', `<span class="tag p o${p}">${SKULL}</span>`); };

function lay() {
  glasses.forEach(g => g.el.remove());
  glasses = Array.from({ length: RULES.glasses }, (_, i) => {
    const el = document.createElement('button'); el.className = 'glass'; el.tabIndex = -1; el.innerHTML = GLASS; el.dataset.glass = i;
    $('world').append(el); return { id: i, spot: i, alive: true, el };
  });
  named(); retract(); for (const p of [0, 1]) { face(p, 'calm'); sweat(p, false); } eachOther();
}
const named = () => glasses.forEach(g => g.el.setAttribute('aria-label', `Glass in row ${(g.spot / 3 | 0) + 1}, ${['left', 'middle', 'right'][g.spot % 3]}`));
function act(move) {
  const g = link?.get('g'); if (!g || !view || actor(view) !== me || movesOf(g).length !== shown) return;
  answer = null; table([]); link.set('log', [g.k, [...movesOf(g), move]]);
}
async function pump() {
  if (pumping || !link) return;
  pumping = true; const at = run;
  try {
    for (;;) {
      const g = link.get('g'), picks = picksOf(g), moves = movesOf(g);
      if (g.k !== curK) { // a new round, or a page that was opened again in the middle of one
        curK = g.k; shown = 0; view = null; asked = ''; dealt = moves.length > 0; if (card === 'end') shut(); lay(); plates();
        if (dealt && !picks.includes(null)) { view = newRound(g.f, picks); for (const m of moves) { step(view, m); shown++; } still(); }
      }
      if (picks[me] !== null) mark(picks[me], me);
      if (picks.includes(null)) { askPick(g, picks); break; }
      view ||= newRound(g.f, picks);
      if (!dealt) { dealt = true; asked = ''; for (const p of [0, 1]) face(p, 'calm'); say('Dinner is served', does(g.f, 'drink first.', 'drinks first.')); SFX.toast(); await sleep(2000); continue; }
      if (shown < moves.length) { await show(moves[shown]); shown++; asked = ''; continue; }
      prompt(g); break;
    }
  } finally { if (at === run) { pumping = false; if (link?.solo && link.get('g')) bot(link.get('g')); } }
}
/* puts the table in the state of `view` at once */
function still() {
  glasses.forEach(g => { g.spot = view.spot[g.id]; g.alive = view.live[g.id]; g.el.classList.toggle('gone', !g.alive); });
  named(); layout();
  if (view.phase === 'watch' || view.phase === 'decide') { const g = glasses[view.reach]; g.el.classList.add('sel'); lookAt(g); extend(view.turn, g); sweat(1 - view.turn, view.hot); }
  if (view.phase === 'over') reveal();
}
function reveal() { face(view.loser, 'dead'); face(1 - view.loser, 'grin'); [0, 1].forEach(p => view.live[view.picks[p]] && mark(view.picks[p], p)); }
function letGo(g, q) { g.el.classList.remove('sel'); retract(); sweat(q, false); eachOther(); }

async function show(m) {
  const p = view.turn, q = 1 - p, k = m[0], before = view.reach;
  if (!step(view, m)) return;
  if (k === 's') {
    const a = glasses[+m[1]], b = glasses[+m[2]];
    say(does(p, 'swap two glasses', 'swaps two glasses'), p === me ? '' : 'A trap, or a bluff?');
    for (const g of [a, b]) { g.spot = view.spot[g.id]; g.el.style.transitionDuration = '.9s'; put(g); g.el.style.zIndex = 15; }
    SFX.slide(); lookAt(a); await sleep(1100);
    for (const g of [a, b]) { g.el.style.transitionDuration = ''; put(g); } named(); await sleep(p === me ? 100 : 700);
  } else if (k === 'g') {
    const g = glasses[view.reach]; say(does(p, 'reach out…', 'reaches out…'));
    plates(p); lookAt(g); g.el.classList.add('sel'); extend(p, g); SFX.clink(); await sleep(600);
  } else if (k === 'a') { sweat(q, view.hot); if (view.hot) SFX.drip(); await sleep(250);
  } else if (k === 'b') { say(does(p, 'pull back', 'pulls back')); letGo(glasses[before], q); await sleep(p === me ? 400 : 1100);
  } else if (k === 't') {
    say(does(p, 'raise a toast', 'raises a toast'), does(q, 'have to drink now.', 'has to drink now.')); face(p, 'grin'); SFX.toast(); await sleep(1900); face(p, 'calm');
  } else await drink(p, glasses[before]);
}
async function drink(p, g) {
  const q = 1 - p, [, my] = ART[p].mouth, side = p ? 1 : -1, X = cx(p) - side * 24, Y = edge - 196 + my + 60;
  say(does(p, 'drink…', 'drinks…')); g.el.classList.remove('sel'); sweat(q, false); retract(); hand = { up: g }; g.el.style.zIndex = 25;
  at(g, X, Y, .9); await sleep(520);
  at(g, X + side * 8, Y - 6, .9, side * 38); SFX.gulp(); await sleep(900);
  g.alive = false; g.el.classList.add('gone'); hand = null; face(p, 'wait'); eachOther(); say('…');
  const left = living(view).length, beats = Math.min(4, 1 + (RULES.glasses - left >> 1));
  for (let i = 0; i < beats; i++) { SFX.heart(); await sleep(620); }
  if (view.phase === 'over') { reveal(); SFX.dead(); plates(); say(does(p, 'are out!', 'is out!'), cause()); await sleep(1700); }
  else { face(p, 'grin'); SFX.safe(); say('Just wine', `${left} glasses left.`); await sleep(1200); face(p, 'calm'); }
}
function cause() {
  const l = view.loser, own = view.picks[l] === view.reach, theirs = view.picks[1 - l] === view.reach;
  return own && theirs ? 'You both poisoned the same glass.' : own ? (l === me ? 'That was your own poison.' : `${rival()} drank their own poison.`) : l === me ? `That was ${rival()}’s poison.` : 'That was your poison.';
}

let choice = null;
function once(name) { if (asked === name) return false; asked = name; clearTimeout(react); return true; }
function askPick(g, picks) {
  const q = 1 - me;
  face(q, picks[q] === null ? 'shut' : 'calm');
  if (picks[me] !== null) { if (once('picked' + g.k)) { SFX.clink(); say('Your poison is in', `Waiting for ${rival()} to choose a glass.`); } return; }
  if (!once('pick' + g.k)) return;
  choice = null; plates(); pickNow(g, q);
}
function pickNow(g, q) {
  const list = glasses.map(x => x.id);
  ask(choice === null ? 'Poison one glass' : 'This one?', choice === null ? `Only you can see it. ${rival()} reaches the ${q ? 'right' : 'left'} and middle columns.` : 'Tap another glass to change your mind.', choice === null ? [] : [['ok', 'Poison it', 'risk']], list, v => {
    if (v === 'ok') { link.set('pick-' + link.role, [g.k, choice]); return; }
    if (choice !== null) { const e = glasses[choice].el; e.querySelector('.tag')?.remove(); e.classList.remove('sel'); }
    choice = v; mark(v, me); glasses[v].el.classList.add('sel'); pickNow(g, q);
  });
}
function prompt(g) {
  const s = view, p = s.turn, q = 1 - p, mine = p === me, name = `${g.k}:${shown}`;
  if (!once(name)) return;
  glasses.forEach(x => x.el.classList.toggle('sel', x.id === s.reach && s.phase !== 'over'));
  if (s.phase === 'over') { plates(); return ending(g); }
  plates(p);
  if (s.phase === 'reach') {
    if (mine) return askReach();
    return say(s.pulled ? `${rival()} picks again` : s.forced ? `${rival()} must drink` : `${rival()}’s turn`, s.pulled ? 'They have to drink the next one.' : s.forced ? 'You raised a toast.' : 'Watch which glass they reach for.');
  }
  if (s.phase === 'watch') {
    if (mine) return say(`Watch ${rival()}’s face…`, 'They might be faking it.', [], fuse());
    const real = s.picks[me] === s.reach; let on = false;
    const draw = () => {
      const left = real ? s.holds[me] : s.fakes[me];
      const btn = !left ? [] : [['do', on ? (real ? 'Holding your nerve' : 'Faking a sweat') : real ? 'Hold your nerve' : 'Fake a sweat', on ? 'held' : 'main']];
      if (!$('panel').querySelector('.fuse')) ask(real ? `${rival()} reaches for your poison!` : `${rival()} reaches for a clean glass`,
        real ? (left ? `You’re about to sweat. You can hold it back ${left === 1 ? 'once' : left + ' times'} a round.` : 'You can’t hold it back again. You sweat.') : (left ? `Scare them off with a fake? ${left} left this round.` : 'No fakes left. You stay calm.'), btn, [], () => { on = !on; draw(); }, fuse());
      else { const b = $('panel').querySelector('.b'); b.textContent = btn[0][1]; b.className = 'b ' + btn[0][2]; }
    };
    draw();
    const at = run; react = setTimeout(() => { if (at === run) act(real ? (on ? 'a0' : 'a1') : (on ? 'a1' : 'a0')); }, RULES.watch);
    return;
  }
  const free = canPull(s);
  if (mine) ask(s.hot ? `${rival()} is sweating` : `${rival()} stays calm`, free ? (s.hot ? 'Poison, or faking it?' : 'Clean, or holding their nerve?') : 'There’s no pulling back this time.', [['d', 'Drink it', 'risk'], ...(free ? [['b', 'Pull back']] : [])], [], v => act(v));
  else say(s.hot ? 'You’re sweating' : 'You stay calm', `${rival()} decides…`);
}
const fuse = () => `<div class="fuse" style="--t:${RULES.watch}ms"></div>`;
function askReach() {
  const s = view, btns = [];
  if (canSwap(s)) btns.push(['swap', `Swap two (${s.swaps[me]} left)`]);
  if (canToast(s)) btns.push(['toast', 'Make a toast']);
  ask(s.pulled ? 'Reach again' : s.forced ? 'You must drink' : 'Reach for a glass', s.pulled ? 'You have to drink this one.' : s.forced ? `${rival()} raised a toast to you. No swap, no toast.` : 'You can still pull back once.', btns, reachable(s), v => {
    if (v === 'toast') return act('t');
    if (v !== 'swap') return act('g' + v);
    ask('Swap which glass?', `Any two on the table. ${rival()} will see it.`, [['no', 'Never mind']], living(s), a => {
      if (a === 'no') return askReach();
      glasses[a].el.classList.add('sel');
      ask('With which one?', 'They trade places.', [['no', 'Never mind']], living(s).filter(i => i !== a), b => {
        glasses[a].el.classList.remove('sel');
        b === 'no' ? askReach() : act(`s${a}${b}`);
      });
    });
  });
}

/* ---------- the end of a round and of a dinner ---------- */
function ending(g) {
  const w = winsNow(g, view), done = matchOver(w), l = view.loser;
  if (done) score(g, w);
  const sent = !done && link.get('next-' + link.role) === g.k;
  ask(does(l, 'are out!', 'is out!'), cause(), [['go', done ? 'See the result' : 'Next round', 'main']], [], () => {
    if (done) return endCard();
    link.set('next-' + link.role, g.k); waiting();
  });
  if (sent) waiting();
}
function waiting() { const g = link?.get('g'); if (!g || g.k !== curK || view?.phase !== 'over' || both('next-', g.k)) return; const b = $('panel').querySelector('.b'); if (b) { b.disabled = true; b.textContent = `Waiting for ${rival()}`; } }
/* dinners won in a row, kept on this phone whoever you play. Each dinner counts once, also after a reload */
const streak = () => { const s = read(localStorage, KEY + '-streak'); return s && whole(s.n, 0, 1e5) && whole(s.ended, 0, 1e5) ? s : { id: '', n: 0, ended: 0, won: false }; };
function score(g, w) {
  if (link.solo) return;
  const id = `${link.code}:${link.id}:${g.m}`, s = streak(), won = w[me] >= RULES.wins; if (s.id === id) return;
  write(localStorage, KEY + '-streak', won ? { id, n: s.n + 1, ended: 0, won } : { id, n: 0, ended: s.n, won });
}
function endCard() {
  const g = link.get('g'), w = winsNow(g, view), won = w[me] > w[1 - me], s = streak(), solo = link.solo, n = won ? s.n : s.ended;
  const line = solo ? 'Practice doesn’t count for the leaderboard.' : won ? (s.n > 1 ? `That’s ${s.n} dinners in a row.` : 'That’s the start of a streak.') : s.ended ? `Your streak ends at ${s.ended}.` : '';
  panel('end', `<h2>${does(won ? me : 1 - me, 'win the dinner', 'wins the dinner')}</h2><p class="mid">${w[me]} to ${w[1 - me]}. ${line}</p>
    <button class="b main" id="again">Play again</button><p class="note" id="foot" role="status"></p>
    ${!solo && n ? `<form id="save"><label>${won ? 'Or stop here and save your streak' : 'Save your streak'}<span class="pair"><input id="name" maxlength="16" autocomplete="off" placeholder="Name" enterkeyhint="done"><button class="b">Save ${n}</button></span></label></form><p class="note" id="msg" role="status"></p>` : ''}
    <div class="row"><button class="b" id="tostart">${solo ? 'Start screen' : 'Leave'}</button></div>${ALL_GAMES}`);
  SFX[won ? 'win' : 'tap']();
  $('again').onclick = () => { if (performance.now() - opened > 400) { link.set('again-' + link.role, g.m); foot(); } };
  $('tostart').onclick = quit;
  if ($('save')) {
    $('name').value = board.name || read(localStorage, KEY + '-name') || '';
    $('save').onsubmit = async e => {
      e.preventDefault(); const name = board.clean($('name').value), m = $('msg'), b = e.target.querySelector('button'); if (!name) { m.textContent = 'Type a name first.'; return; }
      b.disabled = true; m.textContent = 'Saving';
      try { await board.post(name, n); write(localStorage, KEY + '-streak', { ...s, n: 0, ended: 0 }); e.target.remove(); m.textContent = 'Saved to the leaderboard.'; }
      catch { b.disabled = false; m.textContent = 'That didn’t save. Try again.'; }
    };
  }
  foot();
}
function foot() {
  if (!$('foot') || card !== 'end' || !link) return;
  const g = link.get('g'), mine = link.get('again-' + link.role) === g.m, theirs = link.get('again-' + ROLES[1 - me]) === g.m;
  $('again').disabled = mine; text($('foot'), link.solo ? '' : mine ? `Waiting for ${rival()}` : theirs ? `${rival()} wants to play again` : '');
}

/* ---------- cards ---------- */
let card = '', opened = 0;
function panel(name, html) { card = name; opened = performance.now(); over.innerHTML = `<div class="card">${html}</div>`; over.hidden = false; over.scrollTop = 0; over.focus({ preventScroll: true }); }
function shut() { card = ''; over.hidden = true; over.innerHTML = ''; }
function closeCard() { // back to whatever was open underneath
  shut(); if (!link) return;
  const g = link.get('g'); if (!link.peer || !g) return sync(link);
  if (reopen === 'end' && view?.phase === 'over' && g.k === curK) endCard();
}
let reopen = '';
const cover = () => { if (!['help', 'board'].includes(card)) reopen = card; };
function phonesCard(note = '') {
  const old = read(localStorage, KEY), back = old && good(old.code) && Date.now() - old.at < KEEP;
  panel('phones', `<h2>Two phones</h2><p class="mid">Each of you plays on your own phone. One starts and reads out the code, the other joins.</p>
    <label>Your name<input id="myname" maxlength="16" autocomplete="off" placeholder="So your rival knows who to blame"></label>
    <button id="host" class="b main">Start and get a code</button>
    <form id="join"><label>Got a code?<span class="pair"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="4 letters"><button class="b">Join</button></span></label></form>
    <p id="msg" class="note bad" role="alert"></p>${back ? `<button id="resume" class="b">Go back to game ${old.code}</button>` : ''}<button id="shut" class="b">Back</button>`);
  $('msg').textContent = note; $('myname').value = board.clean(read(localStorage, KEY + '-name') || board.name || '');
  const keep = () => { wake(); write(localStorage, KEY + '-name', board.clean($('myname').value)); };
  $('host').onclick = () => { keep(); enter({ code: newCode(), role: 'host' }); };
  $('join').onsubmit = e => { e.preventDefault(); keep(); const code = clean($('code').value); if (!good(code)) { $('msg').textContent = 'That isn’t a code. Codes are 4 letters, with no vowels and no Y.'; return; } join(code); };
  if (back) $('resume').onclick = () => { keep(); enter(old); };
  $('shut').onclick = closeCard;
}
function join(code) { const old = read(localStorage, KEY); enter(old?.code === code && old.role === 'guest' ? old : { code, role: 'guest' }); }
function inviteCard() {
  if (card === 'help' || card === 'board') return;
  const host = link.role === 'host', name = 'invite' + link.code;
  if (card !== name) {
    panel(name, host ? `<p class="mid">Your code</p><div class="num" id="shown">${link.code}</div><p id="state" class="mid" role="status"></p><p class="mid">Read it out to the other player, or send a link that joins by itself.</p><button id="share" class="b main">Send invite link</button><button id="cancel" class="b">Cancel</button>` : '<h2>Joining</h2><p id="state" class="mid" role="status"></p><button id="cancel" class="b">Cancel</button>');
    $('cancel').onclick = quit;
    if (host) $('share').onclick = async () => {
      const url = location.origin + location.pathname + '#' + link.code, tell = w => { if ($('share')) { $('share').textContent = w; setTimeout(() => text($('share'), 'Send invite link'), 2000); } };
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} } else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
    };
  }
  text($('state'), (WORDS[link.status] || (() => 'Linked'))(link));
}
async function boardCard() {
  cover(); panel('board', '<h2>Longest streaks</h2><p class="mid" id="msg">Loading</p><ol id="rows"></ol><button id="shut" class="b main">Back</button>'); $('shut').onclick = closeCard;
  try {
    const rows = await board.top(); if (!$('rows')) return;
    $('msg').textContent = rows.length ? 'Dinners won in a row' + (board.online ? '' : ', saved on this phone for now') : 'Nobody yet. Win a dinner on two phones to be first.';
    rows.forEach((r, i) => { const li = document.createElement('li'); [['b', i + 1], ['span', r.name], ['strong', r.score]].forEach(([t, v]) => li.append(Object.assign(document.createElement(t), { textContent: v }))); $('rows').append(li); });
  } catch { if ($('msg')) $('msg').textContent = 'The list can’t be reached right now.'; }
}
function helpCard() {
  cover(); panel('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>Don’t drink poison. You each secretly poison one of the nine glasses, then take turns drinking until somebody drops. First to ${RULES.wins} rounds wins the dinner.</p>
  <h3>Your turn</h3><p>Reach for a glass in your own column or the middle one and watch your rival’s face. Then drink it, or pull back once and pick again. When those columns are empty you can reach across.</p>
  <h3>The sweat</h3><p>When your rival reaches for your poison, you sweat and they see it. Once a round you can hold your nerve and stay calm. When they reach for a clean glass, you can fake a sweat, ${RULES.fakes} times a round.</p>
  <h3>Swap and toast</h3><p>Before you reach you can swap any two glasses, ${RULES.swaps} times a round. Once a round you can make a toast instead of drinking, and your rival has to drink.</p>
  <h3>Playing well</h3><p>Your own poison kills you too. It’s marked on your phone only. Swap a clean glass toward your rival now and then, so they can’t tell a trap from a bluff, and save your toast for when few glasses are left.</p>
  <h3>Two phones</h3><p>Pick Two phones and share the code. Every dinner you win in a row adds to your streak, and the longest streaks make the leaderboard.</p>
  <button id="shut" class="b main">Got it</button>${link ? '<button id="quit" class="b">Leave the table</button>' : ''}`);
  $('shut').onclick = closeCard; if ($('quit')) $('quit').onclick = quit;
}
$('help').onclick = () => card === 'help' ? closeCard() : helpCard();
$('scores').onclick = boardCard; $('waitleave').onclick = quit;
addEventListener('keydown', e => { if (e.key === 'Escape' && !over.hidden) $('shut')?.click(); });
const showMute = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { muted = !muted; try { localStorage.setItem('one-is-poison-mute', muted ? '1' : '0'); } catch {} showMute(); }; showMute();

function home() {
  run++; pumping = false; clearTimeout(react); view = null; curK = 0; asked = ''; $('wait').hidden = true; shut(); lay(); plates();
  ask('One Is Poison', 'Nine glasses, two poisoners. Don’t believe the sweat.', [['two', 'Two phones', 'main'], ['solo', 'Practice alone']], [], v => { wake(); v === 'solo' ? practice() : phonesCard(); });
  const h = $('panel').querySelector('h2'), h1 = document.createElement('h1'); h1.textContent = h.textContent; h.replaceWith(h1);
}
function open() { // an invite link joins at once, and a page that reloaded goes on where it was
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); } else if (!link && old && good(old.code)) enter(old);
}
addEventListener('hashchange', open);
new ResizeObserver(layout).observe($('stage')); document.fonts?.ready.then(layout);
home(); open();
