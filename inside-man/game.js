const $ = (id) => document.getElementById(id);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const KEY = 'inside-man', KEEP = 2 * 3600e3; // a game can be gone back to for two hours
const board = scoreBoard('inside-man');
const clean = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const good = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));
const other = (role) => role === 'host' ? 'guest' : 'host';
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---- what the two phones share. `g` is the whole game: which room, how many lives, whose turn. Only rare moments change it;
   everything that moves is worked out from the clock, and the thief's phone says which tile the thief walks to ---- */
const WHYS = ['', 'camera', 'guard', 'laser', 'time', 'loot', 'switch'], CAUGHT = ['camera', 'guard', 'laser', 'time'];
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b, clock = (v) => Number.isFinite(v) && v >= 0 && v < 1e14;
const valid = (key, v) => {
  if (key === 'g') return !!v && typeof v === 'object' && whole(v.k, 1, 1e6) && ['ready', 'play', 'over'].includes(v.phase) && whole(v.n, 1, 999) && whole(v.seed, -1, 4294967295) && whole(v.ease, 0, 9) && whole(v.limit, 0, 999)
    && ['host', 'guest'].includes(v.first) && whole(v.got, 0, 1) && [v.t0, v.end, v.safe, v.at].every(clock) && whole(v.lives, 0, LIVES) && whole(v.pts, 0, 1e7) && whole(v.hits, 0, 99) && WHYS.includes(v.why) && whole(v.gain, 0, 1e5) && whole(v.bonus, 0, 1);
  if (/^(rdy|hold)-(host|guest)$/.test(key)) return whole(v, 0, 1e6);
  return key === 'team' && Array.isArray(v) && whole(v[0], 1, 1e6) && typeof v[1] === 'string' && v[1].length <= 16;
};
let link = null, saved = '', room = null, roomKey = '', momentKey = '', finding = 0, card = '', posted = 0;
let me = null, held = null, tap = null, keys = [], heat = 0, lost = 0, last = 0, feed = 0, pad = null, scored = 0, counted = 9, bootsAt = 0;
const G = () => link?.get('g');
const thiefIs = (g) => { const first = g.n % 2 ? g.first : other(g.first); return g.got && recipe(g.n).twists.includes('switch') ? other(first) : first; };
const iAmThief = (g) => thiefIs(g) === link.role;
const change = (more) => link.set('g', { ...G(), ...more });
const fresh = (k, first) => ({ k, phase: 'ready', n: 1, seed: -1, ease: 0, limit: 0, first, got: 0, t0: 0, end: 0, safe: 0, lives: LIVES, pts: 0, hits: 0, why: '', at: 0, gain: 0, bonus: 0 });
const paused = () => link.status !== 'linked' || !link.timed || link.get('hold-host') > 0 || link.get('hold-guest') > 0;

/* ---- linking up ---- */
function enter({ code, role, id = newId(), peer = null, state = {} }) {
  saved = ''; room = null; roomKey = momentKey = card = ''; me = null; lost = 0; scored = 0;
  const safe = {}; for (const [k, e] of Object.entries(state)) if (Array.isArray(e) && valid(k, e[0])) safe[k] = e;
  link = new Link({ code, role, id, peer, state: safe, valid, onpos: heard });
  link.onchange = sync;
  $('note').textContent = ''; $('shown').textContent = code;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  write(sessionStorage, KEY, { code, role, id, peer, state: safe, at: Date.now() }); // a reload right away still comes back as the same player
  if (link.get('hold-' + role)) link.set('hold-' + role, 0);
  awake(); sync(link); run();
}
function leave(note = '') {
  link = null; lock?.release().catch(() => {}); lock = null; room = null;
  write(sessionStorage, KEY, null); shut_(); screen('home'); $('note').textContent = note; offer();
}
function offer() {
  const old = read(localStorage, KEY), ok = old && good(old.code) && Date.now() - old.at < KEEP;
  $('resume').hidden = !ok;
  if (ok) { $('resume').textContent = 'Go back to game ' + old.code; $('resume').onclick = () => enter(old); }
}
const screen = (s) => { if (document.body.dataset.screen !== s) { document.body.dataset.screen = s; fit(); } };
const WORDS = {
  connecting: () => 'Connecting…',
  waiting: (l) => l.role === 'host' ? 'Waiting for your partner' : `Looking for ${l.code}. Check the code, and ask your partner to keep the game open.`,
  away: () => 'Your partner’s phone is locked or in another app. The clock is stopped.',
  lost: () => 'Lost your partner’s phone. The clock is stopped until it’s back.',
  left: () => 'Your partner left the game.',
};
function sync(l) {
  if (l !== link) return;
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has two players.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  let g = G();
  if (!l.peer || !g) {
    if (document.body.dataset.screen === 'play') shut_(); // the partner left: back to the code, so someone can join
    screen('invite'); $('invite').classList.toggle('guest', l.role === 'guest'); text($('state'), (WORDS[l.status] || (() => 'Linked'))(l));
    if (l.role === 'host' && l.status === 'linked' && !g) l.set('g', fresh(1, 'host'));
    return;
  }
  screen('play');
  if (l.role === 'host') lead(g);
  g = G();
  const moment = [g.k, g.phase, g.got, g.at].join();
  if (g.seed >= 0 && roomKey !== [g.n, g.seed, g.ease].join()) { roomKey = [g.n, g.seed, g.ease].join(); room = makeRoom(g.n, g.seed, g.ease); }
  if (moment !== momentKey && (g.phase !== 'play' || room)) { const before = momentKey; momentKey = moment; happen(g, before === ''); }
  show(g);
  const team = l.get('team');
  if (team && team[0] === g.k && g.phase === 'over' && posted !== g.k && !board.online) { posted = g.k; board.post(board.clean(team[1]) || 'No name', g.pts, g.n - 1).then(() => { card = ''; show(G()); }); }
  const now = JSON.stringify([l.peer, l.state]);
  if (now !== saved) { saved = now; const game = { code: l.code, role: l.role, id: l.id, peer: l.peer, state: l.state, at: Date.now() }; write(sessionStorage, KEY, game); write(localStorage, KEY, game); }
}
function lead(g) { // the first phone finds the rooms and starts them
  if (g.phase === 'ready' && g.seed < 0 && finding !== g.k) {
    finding = g.k; const hunt = findRoom(g.n, crypto.getRandomValues(new Uint32Array(1))[0]), l = link;
    const look = () => { if (link !== l || G()?.k !== g.k) { finding = 0; return; } const r = hunt.next(); if (!r.done) return setTimeout(look, 8); finding = 0; const { seed, ease, limit } = r.value; change({ seed, ease, limit }); };
    setTimeout(look, 30);
  }
  const both = link.get('rdy-host') === g.k && link.get('rdy-guest') === g.k;
  if (!both || paused()) return;
  if (g.phase === 'ready' && g.seed >= 0) { const t0 = Math.round(link.now()) + 3600; change({ phase: 'play', t0, end: t0 + g.limit * 1000, safe: t0, at: 0, why: '' }); }
  if (g.phase === 'over') link.set('g', fresh(g.k + 1, other(g.first)));
}
function happen(g, quiet) { // something big changed: a new room, an alarm, the loot
  heat = 0; pad = null; held = tap = null;
  if (g.phase === 'play') {
    const c = g.got ? room.loot : room.start, x = c % room.W + .5, y = (c / room.W | 0) + .5;
    me = { x, y, x0: x, y0: y, x1: x, y1: y, at: 1, cell: c };
    if (iAmThief(g)) link.pos(c % room.W, c / room.W | 0); else { link.at = null; link.next = null; }
    if (!g.at) { counted = 9; feed = 0; }
    if (quiet) return;
    if (CAUGHT.includes(g.why)) { sound.alarm(); banner({ camera: 'Caught on camera', guard: 'A guard saw you', laser: 'Hit a laser', time: 'Out of time' }[g.why], g.lives === 1 ? 'One more alarm and the police come' : `${g.lives} chances left`, 'bad'); if (iAmThief(g)) navigator.vibrate?.(200); }
    if (g.why === 'loot') { sound.loot(); banner('Got it!', room.fake ? 'Now get out. The feeds were reset, so check again which one is live' : 'Now find the way out'); }
    if (g.why === 'switch') { sound.swap(); banner('Switch!', iAmThief(g) ? 'You’re the thief now. Get out with the loot' : 'You’re the lookout now. Get them out'); }
  } else if (!quiet && g.phase === 'ready' && g.n > 1) sound.win();
  else if (!quiet && g.phase === 'over') { sound.alarm(); setTimeout(sound.over, 1200); }
}

/* ---- the thief ---- */
function caught(why) {
  const g = G(), now = Math.round(link.now()), lives = g.lives - 1;
  if (!lives) return change({ phase: 'over', lives, why, at: now, k: g.k + 1 });
  change({ lives, why, at: now, hits: g.hits + 1, safe: now + 4000, end: why === 'time' ? now + 3500 + g.limit * 1000 : g.end + 3500 });
}
function grab() {
  const g = G(), now = Math.round(link.now()), swap = room.twists.includes('switch');
  change({ got: 1, why: swap ? 'switch' : 'loot', at: now, safe: now + (swap ? 6000 : 1500), end: g.end + (swap ? 5000 : 0) });
}
function clear() {
  const g = G(), gain = 500 + 10 * Math.max(0, Math.ceil((g.end - link.now()) / 1000)) + (g.hits ? 0 : 300), bonus = g.n % 5 === 0 && g.lives < LIVES ? 1 : 0;
  change({ k: g.k + 1, phase: 'ready', n: g.n + 1, seed: -1, got: 0, at: 0, why: '', hits: 0, pts: g.pts + gain, gain, bonus, lives: g.lives + bonus });
}
function wish() { // the ways to go, the most wanted first
  if (keys.length) return [keys[keys.length - 1]];
  const p = held || tap; if (!p) return [];
  if (p.way !== undefined) return [p.way];
  const dx = p.x - vw / 2, dy = p.y - vh / 2, big = Math.max(Math.abs(dx), Math.abs(dy)), small = Math.min(Math.abs(dx), Math.abs(dy));
  if (big < scale * .4) return [];
  const h = dx > 0 ? 0 : 2, v = dy > 0 ? 1 : 3, [a, b] = Math.abs(dx) > Math.abs(dy) ? [h, v] : [v, h];
  return small > big * .35 && small > scale * .4 ? [a, b] : [a];
}
function stepOn(dt, T, now, g) {
  if (me.at < 1) {
    const was = me.at; me.at = Math.min(1, me.at + dt / 1000 / STEP);
    me.x = me.x0 + (me.x1 - me.x0) * me.at; me.y = me.y0 + (me.y1 - me.y0) * me.at;
    if (now > g.safe && me.at > .3 && was < .7 && beamAt(room, me.from, me.cell, T)) return caught('laser');
    if (me.at < 1) return;
    if (me.cell === room.loot && !g.got) { if (!room.order) return grab(); pad = []; held = null; show(g); }
    else if (pad) { pad = null; show(g); }
    if (me.cell === room.exit) { if (g.got) return clear(); banner('The way out', 'You need the loot first'); }
  }
  if (now < g.at + 1800 && CAUGHT.includes(g.why)) { tap = null; return; }
  const ways = wish(); tap = null;
  for (const i of ways) {
    const b = near(room, me.cell, i);
    if (!open(room, me.cell, b, T)) continue;
    me.from = me.cell; me.cell = b; me.x0 = me.x; me.y0 = me.y; me.x1 = b % room.W + .5; me.y1 = (b / room.W | 0) + .5; me.at = 0;
    link.pos(b % room.W, b / room.W | 0); sound.step(); return;
  }
  if (ways.length && now > (me.bumped || 0) + 400) { me.bumped = now; sound.bump(); }
}
function heard(x, y) { // the other phone says where the thief is walking
  const g = G(); if (!g || g.phase !== 'play' || !room || !me || iAmThief(g) || !whole(x, 0, room.W - 1) || !whole(y, 0, room.H - 1)) return;
  const x1 = x + .5, y1 = y + .5; if (x1 === me.x1 && y1 === me.y1) return;
  Object.assign(me, { x0: me.x, y0: me.y, x1, y1, at: 0, cell: y * room.W + x });
  if (Math.hypot(x1 - me.x, y1 - me.y) > 2.2) Object.assign(me, { x: x1, y: y1, at: 1 });
}

/* ---- every frame ---- */
let frame = 0;
const run = () => { cancelAnimationFrame(frame); last = performance.now(); frame = requestAnimationFrame(tick); };
function tick(t) {
  if (!link) return;
  frame = requestAnimationFrame(tick);
  const g = G(), dt = t - last;
  if (dt < (g?.phase === 'play' ? 14 : 200)) return; // a fast screen needs no more than 60 pictures a second
  last = t;
  if (g?.phase !== 'play' || !room || !me) return;
  const now = link.now(), T = (now - g.t0) / 1000, thief = iAmThief(g);
  const stop = paused();
  if (stop) lost += dt;
  else if (thief) {
    if (dt > 1000) lost += dt;
    if (lost > 400) { change({ end: g.end + Math.round(lost), safe: Math.max(g.safe, Math.round(now) + 2000) }); lost = 0; return; }
    lost = 0;
    if (T < 0) tap = null;
    else {
      stepOn(Math.min(dt, 60), T, now, g);
      if (G() !== g) return;
      if (now > g.safe) {
        const s = spotted(room, me.x, me.y, T);
        if (s === 'touch') return caught('guard');
        heat = s ? heat + dt / 1000 : Math.max(0, heat - dt / 500);
        if (heat >= NOTICE) return caught(s);
      } else heat = 0;
      if (now > g.end) return caught('time');
    }
  } else {
    lost = 0;
    if (me.at < 1) { me.at = Math.min(1, me.at + dt / 1000 / (STEP * .95)); me.x = me.x0 + (me.x1 - me.x0) * me.at; me.y = me.y0 + (me.y1 - me.y0) * me.at; }
  }
  const clockT = Math.max(0, T);
  if (thief) {
    drawDark(room, clockT, { spot: me, walking: me.at < 1, got: g.got, now: t, heat: heat / NOTICE, shield: now < g.safe && T > 0 });
    if (t > bootsAt) { bootsAt = t + 425; const d = Math.min(9, ...room.guards.map((m) => guardAt(room, m, clockT)).filter((m) => !m.resting).map((m) => Math.hypot(m.x - me.x, m.y - me.y))); if (d < 4.5 && !stop && T > 0) sound.boots(Math.pow(1 - d / 4.5, 1.5)); }
  } else drawPlan(room.fake && feed !== room.real[g.got] ? room.fake : room, clockT, { spot: room.twists.includes('dark') ? null : me, walking: me.at < 1, got: g.got, now: t });
  if (!stop) { const left = Math.max(0, Math.ceil((g.end - Math.max(now, g.t0)) / 1000)); text($('clock'), `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`); $('clock').classList.toggle('low', left <= 20); }
  const count = T < 0 ? Math.ceil(-T) : 0;
  if (count !== counted) { if (counted !== 9 || count) sound.count(!count); counted = count; }
  text($('count'), count && count < 4 ? String(count) : '');
}

/* ---- words on the screen ---- */
let bannerOff = 0;
function banner(big, small = '', kind = '') { const b = $('banner'); b.className = ''; void b.offsetWidth; b.className = 'on ' + kind; b.firstElementChild.textContent = big; b.lastElementChild.textContent = small; clearTimeout(bannerOff); bannerOff = setTimeout(() => { b.className = ''; }, 2400); }
const NEWS = {
  1: ['Lasers', 'It’s dark and you can’t see the beams. Your partner can. Walk with the arrows: a tap is one tile, holding keeps you walking.', 'You see the whole floor. Red beams blink on and off, and the little dial shows how long until they change. Say which way to go, and when.'],
  2: ['Cameras', 'Cameras turn left and right. If the screen’s edge goes red, one has you, so get out of its sight at once.', 'Cameras sweep their red light from side to side. Send your partner past while it looks away.'],
  3: ['Guards', 'You hear a guard’s boots when he’s close. Ask your partner which way he’s heading.', 'Guards walk up and down the same way, and see what’s in their orange light. Keep your partner behind them.'],
  pad: ['A locked case', 'The case has six signs on it. Describe them, and your partner knows which to press, in what order.', 'The case opens with the signs under your plan, pressed from left to right. Your partner sees six, and some look almost the same.'],
  switch: ['Switch jobs', 'The moment you grab the loot, you two switch jobs, right where you stand.', 'The moment they grab the loot, you’re the thief, standing right there. Look at the way out before that.'],
  walls: ['Moving walls', 'Purple walls slide open and shut. A way in may not be a way back.', 'Purple walls take turns: half are shut while the others are open. Their dials show when they change.'],
  feeds: ['Fake feed', 'Your partner has two feeds and one is fake. Say what stands around you, so they can tell which is live.', 'You get feed A and feed B, and one is fake. Ask what stands next to your partner, and trust the feed that matches. After the loot, check again.'],
  dark: ['No tracker', 'Your partner can’t see where you are. Count your steps and say what stands around you.', 'Their tracker is dead, so they’re not on your plan. They come in at IN. Ask what they pass and keep track.'],
};
const newsFor = (n) => n < 4 ? [n] : recipe(n).twists;
function show(g) {
  const thief = iAmThief(g), play = g.phase === 'play';
  document.body.classList.toggle('thief', play && thief); document.body.classList.toggle('plan', play && !thief);
  text($('level'), 'Room ' + g.n); text($('points'), g.pts.toLocaleString('en-US') + ' points');
  const lives = '●'.repeat(g.lives) + '○'.repeat(LIVES - g.lives); if ($('lives').dataset.v !== lives) { $('lives').dataset.v = lives; $('lives').innerHTML = Array.from({ length: LIVES }, (_, i) => `<i class="${i < g.lives ? '' : 'gone'}"></i>`).join(''); $('lives').setAttribute('aria-label', g.lives + ' chances left'); }
  // the line under the floor
  if (play && room) {
    const loot = LOOT_ART[g.n % LOOT_ART.length][0], signs = room.order && !g.got;
    text($('line'), thief ? (pad ? 'Ask your partner which signs to press' : g.got ? 'Find the way out' : `Find ${loot}`) : g.got ? 'Get them to OUT' : signs ? 'The signs to press, left to right:' : `Get them to ${loot}`);
    $('feeds').hidden = thief || !room.fake; for (const [i, b] of [...$('feeds').children].entries()) b.setAttribute('aria-pressed', feed === i);
    $('signs').hidden = thief || !signs; $('pad').hidden = !(thief && pad);
    const sk = roomKey + signs; if (room.order && $('signs').dataset.v !== sk) { $('signs').dataset.v = sk; $('signs').innerHTML = room.order.map((i) => `<span>${glyph(i)}</span>`).join(''); $('pad').innerHTML = room.keys.map((i, n) => `<button data-sign="${i}" aria-label="Sign ${n + 1}">${glyph(i)}</button>`).join(''); }
    if (pad) for (const b of $('pad').children) b.classList.toggle('on', pad.includes(+b.dataset.sign));
  }
  const holdMine = link.get('hold-' + link.role) > 0, holdTheirs = link.get('hold-' + other(link.role)) > 0;
  const wait = link.status !== 'linked' ? (WORDS[link.status] || WORDS.connecting)(link) : holdTheirs ? 'Your partner is reading how to play. The clock is stopped.' : !link.timed ? 'Connecting…' : '';
  $('wait').hidden = !wait || !play || holdMine; text($('waitword'), wait);
  if (holdMine) return;
  // the cards between rooms
  if (play) { if (card) shut_(); return; }
  const mine = link.get('rdy-' + link.role) === g.k, theirs = link.get('rdy-' + other(link.role)) === g.k;
  const foot = link.status === 'left' ? 'Your partner left the game.' : link.status !== 'linked' ? (WORDS[link.status] || WORDS.connecting)(link).replace(' The clock is stopped.', '').replace(' The clock is stopped until it’s back.', '') : mine && theirs ? 'Here we go' : mine ? 'Waiting for your partner' : theirs ? 'Your partner is ready' : '';
  const want = [g.k, g.phase, mine, link.role, posted === g.k].join();
  if (card !== want) { const typing = document.activeElement?.id === 'name' && card.split(',')[0] === want.split(',')[0] ? $('name').value : null; card = want; g.phase === 'ready' ? brief(g, mine) : ended(g, mine); if (typing !== null && $('name')) { $('name').value = typing; $('name').focus(); } }
  if ($('foot')) text($('foot'), foot);
}
let opened = 0;
function put(html, label) { opened = performance.now(); $('over').innerHTML = `<div class="card">${html}</div>`; $('over').hidden = false; $('over').scrollTop = 0; $('over').setAttribute('aria-label', label); $('over').focus({ preventScroll: true }); }
function shut_() { card = ''; $('over').hidden = true; $('over').innerHTML = ''; }
const readyButton = (mine, words) => `<button class="main" data-do="ready" ${mine ? 'disabled' : ''}>${mine ? 'Ready' : words}</button><p id="foot" role="status"></p>`;
function brief(g, mine) {
  const thief = iAmThief(g), i = thief ? 1 : 2, loot = LOOT_ART[g.n % LOOT_ART.length];
  const won = g.n > 1 ? `<p class="won">Room ${g.n - 1} cleared, +${g.gain.toLocaleString('en-US')}${g.bonus ? '<br>One alarm forgiven' : ''}</p>` : '';
  put(`${won}<div class="job ${thief ? 'dark' : ''}">${svg(thief ? PEOPLE_ART.thief : '<path fill="#fff" d="M4 12l18-6 20 6 18-6v46l-18 6-20-6-18 6Z"/><path fill="#aab6ec" d="M22 6l20 6v46l-20-6Z"/><path fill="none" stroke="#ff1f3d" stroke-width="4" stroke-linecap="round" d="M10 26h20M36 40h16"/><path fill="#ffc62e" d="M46 18a6 6 0 1 0 .1 0Z"/>')}<div><small>Room ${g.n}</small><h2>You’re the ${thief ? 'thief' : 'lookout'}</h2></div></div>
    <p class="goal">${svg(loot[1])}<span>${thief ? `Steal ${loot[0]} and get out. Your partner knows where it is.` : `Guide your partner to ${loot[0]}, then to the way out.`}</span></p>
    ${newsFor(g.n).map((k) => `<div class="news"><b>${NEWS[k][0]}</b><p>${NEWS[k][i]}</p></div>`).join('')}
    ${readyButton(mine, 'I’m ready')}<button data-do="leave">Leave this game</button>`, 'Room ' + g.n);
}
function ended(g, mine) {
  const rooms = g.n - 1, why = { camera: 'A camera caught the thief', guard: 'A guard caught the thief', laser: 'The thief hit a laser', time: 'The two of you ran out of time' }[g.why];
  put(`<h2>The police are here</h2><p>${why} in room ${g.n}.</p><p class="num">${rooms}</p><p>${rooms === 1 ? 'room' : 'rooms'} cleared together, ${g.pts.toLocaleString('en-US')} points</p>
    ${!rooms ? '' : posted === g.k ? '<p class="fresh">Score saved</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Team name" aria-label="Team name" autocomplete="off" enterkeyhint="done" value="${esc(board.name)}"><button>Save</button></form>`}
    ${readyButton(mine, 'Play again')}<button data-do="scores">Leaderboard</button><button data-do="leave">Start screen</button>${ALL_GAMES}`, 'Game over');
}
const HOW = `<h2>How to play</h2><div class="how">
  <p><b>The goal</b>Rob a museum together, one room after another. Grab the loot, then reach the way out. Every room is a new floor plan.</p>
  <p><b>Two phones, two jobs</b>The thief walks through the dark and sees only what’s close. The lookout sees the floor plan with every laser, camera and guard, but can’t touch anything. Talk to each other, in the same room or on a call, and don’t show your screens. You trade jobs every room.</p>
  <p><b>Walking</b>Use the arrows. A tap walks one tile, and holding one keeps you walking. You can also hold your finger on the floor where you want to go. The top of the screen is always the top of the lookout’s plan.</p>
  <p><b>The dials</b>Each laser and moving wall has a dial that runs down until it changes. Green means the laser is off.</p>
  <p><b>Getting caught</b>A laser or bumping into a guard sets off the alarm at once. A camera or a guard’s light takes a moment, so you can still jump back. You start again from the door, or from where the loot was. The third alarm ends the run. Every fifth room takes one alarm back.</p>
  <p><b>Playing well</b>Lookouts: count down, as in “three, two, one, go”, and give tiles, as in “two up, one left”. Thieves: say what stands around you, and stop when you’re told to.</p>
  <p><b>Points</b>500 a room, 10 for every second left, and 300 more with no alarm. Teams are ranked by rooms cleared, and points break ties.</p></div>`;
function help() { if (link && G()) link.set('hold-' + link.role, 1); put(`${HOW}<button class="main" data-do="close">${link ? 'Back to the game' : 'Got it'}</button>${link ? '<button data-do="leave">Leave this game</button>' : ''}`, 'How to play'); }
async function scores() {
  put('<h2>Best teams</h2><div id="list"><p>Loading…</p></div><button class="main" data-do="close">Back</button>', 'Leaderboard');
  let rows = null; try { rows = await board.top(); } catch {}
  if ($('list')) $('list').innerHTML = !rows ? '<p>The leaderboard didn’t load. Try again in a moment.</p>' : rows.length ? `<ol>${rows.map((r, i) => `<li><span>${i + 1}</span><span>${esc(r.name)}</span><span>${r.level} ${r.level === 1 ? 'room' : 'rooms'}</span><span>${(+r.score).toLocaleString('en-US')}</span></li>`).join('')}</ol>${board.online ? '' : '<p>Saved on this phone for now.</p>'}` : '<p>No team yet. Be the first.</p>';
}
function close() { shut_(); if (link) { if (link.get('hold-' + link.role)) link.set('hold-' + link.role, 0); const g = G(); if (g) show(g); } }

/* ---- fingers and keys ---- */
$('over').addEventListener('click', (e) => {
  const act = e.target.closest('[data-do]')?.dataset.do; if (!act || performance.now() - opened < 350) return;
  if (act === 'ready') { sound.ready(); link.set('rdy-' + link.role, G().k); }
  if (act === 'scores') scores();
  if (act === 'close') close();
  if (act === 'leave') link ? link.end('left') : close();
});
$('over').addEventListener('submit', (e) => { e.preventDefault(); const g = G(), name = board.clean($('name').value); if (!name) return $('name').focus(); if (posted === g.k) return; posted = g.k; board.post(name, g.pts, g.n - 1).then(() => { link?.set('team', [g.k, name]); }, () => { posted = 0; const b = $('save')?.querySelector('button'); if (b) b.textContent = 'Try again'; }); });
$('help').onclick = () => { if ($('over').getAttribute('aria-label') === 'How to play' && !$('over').hidden) close(); else help(); };
$('scores').onclick = scores;
const muteLook = () => { $('mute').classList.toggle('off', sound.off); $('mute').setAttribute('aria-label', sound.off ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { sound.toggle(); muteLook(); }; muteLook();
const spotAt = (e) => { const r = cv.getBoundingClientRect(); return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }; };
$('stage').addEventListener('pointerdown', (e) => { if (e.button || held || e.target.closest('button')) return; held = tap = spotAt(e); try { $('stage').setPointerCapture(e.pointerId); } catch {} });
$('stage').addEventListener('pointermove', (e) => { if (held?.id === e.pointerId) held = spotAt(e); });
for (const t of ['pointerup', 'pointercancel']) $('stage').addEventListener(t, (e) => { if (held?.id === e.pointerId) held = null; });
$('stage').addEventListener('contextmenu', (e) => e.preventDefault());
/* the arrows under the thief's view: a tap walks one tile, holding walks on, and a finger can slide from one to the next */
let arrow = null;
const press_ = (way) => { if (arrow.way === way) return; if (arrow.way !== null) keys = keys.filter((k) => k !== arrow.way); arrow.way = way; if (way !== null) { keys = keys.filter((k) => k !== way); keys.push(way); } arrowLook(); };
const arrowLook = () => { for (const b of $('keys').children) b.classList.toggle('on', arrow?.way === +b.dataset.way); };
const arrowAt = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#keys button'); return b ? +b.dataset.way : null; };
$('keys').addEventListener('pointerdown', (e) => { const way = arrowAt(e); if (e.button || way === null) return; e.preventDefault(); if (arrow) press_(null); arrow = { id: e.pointerId, way: null }; try { $('keys').setPointerCapture(e.pointerId); } catch {} tap = { way }; press_(way); });
$('keys').addEventListener('pointermove', (e) => { if (arrow?.id !== e.pointerId) return; const way = arrowAt(e); if (way !== null) press_(way); });
for (const t of ['pointerup', 'pointercancel']) $('keys').addEventListener(t, (e) => { if (arrow?.id !== e.pointerId) return; press_(null); arrow = null; });
$('keys').addEventListener('contextmenu', (e) => e.preventDefault());
const KEYS = { ArrowRight: 0, d: 0, ArrowDown: 1, s: 1, ArrowLeft: 2, a: 2, ArrowUp: 3, w: 3 };
const keyOf = (e) => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
addEventListener('keydown', (e) => { const k = keyOf(e); if (k === undefined || e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || !$('over').hidden) return; e.preventDefault(); if (!e.repeat && !keys.includes(k)) keys.push(k); });
addEventListener('keyup', (e) => { const k = keyOf(e); keys = keys.filter((x) => x !== k); });
addEventListener('blur', () => { keys = []; held = null; });
$('feeds').onclick = (e) => { const b = e.target.closest('button'); if (b) { feed = [...$('feeds').children].indexOf(b); show(G()); } };
$('pad').addEventListener('pointerdown', (e) => press(e)); $('pad').addEventListener('click', (e) => { if (e.detail === 0) press(e); });
function press(e) {
  const b = e.target.closest('button'), g = G(); if (!b || !pad || paused()) return;
  const i = +b.dataset.sign; if (pad.includes(i)) return;
  if (room.order[pad.length] !== i) { pad = []; sound.wrong(); change({ end: g.end - 10000 }); banner('Wrong sign', '10 seconds lost. Start again from the first one', 'bad'); return; }
  pad.push(i); sound.key(pad.length); if (pad.length === room.order.length) grab(); else show(g);
}

/* ---- the start screen ---- */
$('host').onclick = () => enter({ code: newCode(), role: 'host' });
function join(code) { const old = read(localStorage, KEY); enter(old?.code === code && old.role === 'guest' ? old : { code, role: 'guest' }); }
$('join').onsubmit = (e) => { e.preventDefault(); const code = clean($('code').value); if (!good(code)) { $('note').textContent = 'That isn’t a code. Codes are 4 letters, with no vowels and no Y.'; return; } $('code').value = ''; $('code').blur(); join(code); };
$('leave').onclick = () => link.end('left'); $('waitleave').onclick = () => link.end('left');
$('share').onclick = async () => {
  const url = location.origin + location.pathname + '#' + link.code, say = (w) => { $('share').textContent = w; setTimeout(() => { $('share').textContent = 'Send invite link'; }, 2000); };
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} } else try { await navigator.clipboard.writeText(url); say('Link copied'); } catch { say('Copying didn’t work'); }
};
let lock = null;
async function awake() { try { if (link && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { held = null; keys = []; awake(); });
Promise.all([...PICS.shows, ...PICS.loot, PICS.thief, PICS.guard].map((p) => p.decode().catch(() => {}))).then(() => { PICS.ready = 1; });
document.fonts?.load('700 20px Text').then(() => { planKey = ''; });
function begin() { // an invite link joins at once, and a page that reloaded goes on where it was
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); }
  else if (!link && old && good(old.code)) enter(old);
  else if (!link) { screen('home'); offer(); }
}
addEventListener('hashchange', begin);
begin();
