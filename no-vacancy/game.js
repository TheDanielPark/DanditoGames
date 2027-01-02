const $ = (s) => document.querySelector(s), main = $('#main'), over = $('#over'), foot = $('#foot'), sect = $('#game');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), cash = (n) => '$' + n, count = (n, x) => `${n} ${n === 1 ? x.unit.replace(/s$/, '') : x.unit}`;
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem('nv-' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('nv-' + k, JSON.stringify(v)); } catch {} } };
const kept = { get: () => { try { return JSON.parse(sessionStorage.getItem('nv')); } catch { return null; } }, set: (v) => { try { v ? sessionStorage.setItem('nv', JSON.stringify(v)) : sessionStorage.removeItem('nv'); } catch {} } };
let room = null, name = store.get('name') || '', look = store.get('look') ?? Math.floor(Math.random() * 48), msg = '', seen = new Set(store.get('seen') || []);
let trying = null, sheet = null, free = null; // trying: a practice run; free: practice from the front page
const stage = new Stage($('#view'));

/* ---- putting a screen on the page: only what changed is touched ---- */
function morph(el, next) {
  const a = [...el.childNodes], b = [...next.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) return el.append(n);
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || o.id !== n.id) return o.replaceWith(n);
    if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (o.nodeName === 'INPUT') return;
    for (const { name: k, value } of n.attributes) if (o.getAttribute(k) !== value) o.setAttribute(k, value);
    for (const { name: k } of [...o.attributes]) if (!n.hasAttribute(k)) o.removeAttribute(k);
    if (!o.classList?.contains('pic') && o.nodeName !== 'svg') morph(o, n);
  });
  a.slice(b.length).forEach((n) => n.remove());
}
function put(el, html, kind) {
  if (el.html === html) return; const fresh = el.kind !== kind; el.html = html; el.kind = kind;
  if (fresh) { el.innerHTML = html; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } else { const t = document.createElement('template'); t.innerHTML = html; morph(el, t.content); }
  for (const p of el.querySelectorAll('.pic')) if (p.shown !== p.dataset.l) { p.shown = p.dataset.l; p.innerHTML = portrait(+p.dataset.l); }
}

/* ---- who and where ---- */
const G = () => room?.g, me = () => room?.me, who = (i) => G().p.find((p) => p.i === i), mine = (k) => Array.isArray(room.mine[k]) && room.mine[k][0] === G().r ? room.mine[k][1] : undefined;
const game = (g = G()) => GAMES[g.list[g.r]], boss = () => { const g = G(), b = g.p.find((p) => p.i === g.boss); return g.boss === room.id || !b?.a; };
const cmd = (...c) => room.set({ cmd: [(room.mine.cmd?.[0] || 0) + 1, ...c] }), first = (i) => i === room.id ? 'You' : esc(who(i)?.n || 'Somebody');
const mins = (n) => Math.round(n * 1.5), people = (l) => l.filter((p) => !p.b), nm = (p) => `${esc(p.n)}${p.b ? ' <span class="bot">Bot</span>' : ''}`;
const rich = (g) => [...g.p].sort((a, b) => b.m - a.m || a.s - b.s), rank = (g, p) => g.p.filter((q) => q.m > p.m).length + 1;

function enter(code, { id = newId(), record, v = 0, g = null } = {}) {
  leave(true); msg = ''; free = null; trying = null;
  room = new Link({ code, id, v, g, mine: record || { n: name, l: look }, onchange: changed, ontick: (r) => { if (desk(r, GAMES) < 9) r.change(); } });
  history.replaceState(null, '', code === 'SOLO' ? location.pathname : '#' + code); awake(); changed();
}
function leave(quiet) { stage.stop(); playing = null; trying = null; if (room) { const r = room; room = null; r.onchange = null; r.end('left'); } kept.set(null); if (!quiet) { history.replaceState(null, '', location.pathname); changed(); } }
let saved = 0;
function changed() {
  if (room && ['full', 'moved', 'left'].includes(room.status) && room.closed) { const s = room.status; room = null; kept.set(null); stage.stop(); msg = s === 'full' ? 'That hotel is full. It holds 40 guests.' : s === 'moved' ? 'This game is open in another tab.' : ''; }
  if (room?.out) { msg = 'You were taken off the guest list.'; return leave(); }
  if (room && room.code !== 'SOLO' && me() && Date.now() - saved > 700) { saved = Date.now(); kept.set({ code: room.code, id: room.id, record: room.mine, v: room.v, g: room.g, at: Date.now() }); }
  render();
}
let lock = null;
async function awake() { try { if (room && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });

/* ---- screens ---- */
const b = (act, text, more = '') => `<button class="b ${more}" data-do="${act}">${text}</button>`;
const SCREEN = {
  home() {
    const back = kept.get(), ok = back && Date.now() - back.at < 3 * 36e5, typed = location.hash.slice(1, 5).toUpperCase();
    return [`<div class="hero">${hotel([0, 1, 2, 4, 5, 3, 7, 8, 9, 10, 11])}</div><div class="front"><h1 class="hide">No Vacancy</h1><p class="lead">Forty guests. One room left.</p><p>Play quick hotel games in teams that change every time. Then vote on who gets sabotaged. The richest guest gets the room.</p>
      <p class="msg" role="status">${esc(msg)}</p>
      <label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" value="${esc(name)}" placeholder="Name on the booking"></label>
      ${ok ? b('back', `Go back to ${back.code}`, 'alt') : ''}${typed.length === 4 ? b('join', `Check in to ${esc(typed)}`) : ''}
      ${b('open', 'Start a new game', typed.length === 4 ? 'plain' : '')}
      <div class="join"><label class="field"><span>Got a code?</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(typed)}" placeholder="ABCD"></label>${b('join', 'Join', 'plain')}</div>
      <div class="two">${b('solo', 'Try it alone', 'plain')}${b('arcade', 'Practice games', 'plain')}</div></div>`, 'home'];
  },
  wait() { const t = room.heardHost ? 'Checking you in...' : Date.now() - room.born > 9000 ? 'Nobody answers at that code. Is it right, and is the game still open?' : 'Ringing the front desk...'; return [`<div class="mid"><h2>${room.code}</h2><p>${t}</p>${b('leave', 'Back', 'plain')}</div>`, 'wait']; },
  lobby(g) {
    const on = g.p.filter((p) => p.a).length, can = boss(), bots = g.p.filter((p) => p.b).length, solo = room.code === 'SOLO';
    return [`${solo ? '<h2>You against the bots</h2>' : `<div class="code"><p>Room code<strong>${room.code}</strong></p>${b('invite', 'Send the invite link', 'alt')}</div>`}
      <section class="box"><h2>How long do you want to play?</h2><div class="pick">${ROUNDS.map((n) => `<button data-do="of" data-v="${n}" aria-pressed="${g.of === n}" ${can ? '' : 'disabled'}>${n} games<small>about ${mins(n)} min</small></button>`).join('')}</div></section>
      <section class="box row"><div><h2>Bots</h2><p>Pretend guests that play along</p></div><div class="step"><button data-do="bots" data-v="-1" aria-label="One bot less" ${can && bots ? '' : 'disabled'}>−</button><b>${bots}</b><button data-do="bots" data-v="1" aria-label="One bot more" ${can && g.p.length < CAP ? '' : 'disabled'}>+</button></div></section>
      <h2>Guest book <small>${g.p.length} of ${CAP}</small></h2>
      <ul class="book">${[...g.p].sort((x, y) => (x.b || 0) - (y.b || 0)).map((p) => `<li class="${p.a ? '' : 'off'} ${p.i === room.id ? 'me' : ''}">${pic(p.l)}<b>${nm(p)}</b>${p.i === room.id ? '<button class="mini" data-do="look">Change</button>' : can && !p.b ? `<button class="mini" data-do="out" data-v="${p.i}" aria-label="Remove ${esc(p.n)}">Remove</button>` : ''}</li>`).join('')}</ul>`, 'lobby',
      can ? `${b('start', on < LEAST ? `Waiting for ${LEAST - on} more` : 'Start the game', on < LEAST ? 'off' : '')}<p class="hint">${on < LEAST ? 'Or add bots to fill up' : `${g.of} games, about ${mins(g.of)} minutes`}</p>` : `<p class="hint">${esc(g.p.find((p) => p.i === g.boss)?.n || 'The host')} starts the game: ${g.of} games, about ${mins(g.of)} minutes</p>`];
  },
  intro(g) {
    const p = me(), x = game(g), mates = inGame(g).filter((q) => q.tm === p.tm), curse = myCurse(), wait = g.p.filter((q) => q.tm !== null && q.a && !q.b && !q.r && q.i !== room.id), ready = mine('rd') !== undefined || room.mine.rd === g.r, known = seen.has(g.list[g.r]), n = people(inGame(g)).filter((q) => q.a);
    if (p.tm === null) return late(g);
    const team = `<section class="team" style="--t:${TEAMS[p.tm].c};--d:${TEAMS[p.tm].d}"><h3>Team ${TEAMS[p.tm].name}</h3><div class="faces${mates.length > 6 ? ' many' : ''}">${mates.map((q) => `<span class="${q.a ? '' : 'off'}">${pic(q.l, p.tm)}<b>${q.i === room.id ? 'You' : nm(q)}</b></span>`).join('')}</div></section>`, rules = `<ol class="rules">${x.rules.map((r) => `<li>${r}</li>`).join('')}</ol>`; // in a big team the faces take up the screen, so the rules come first
    return [`<p class="eyebrow">Game ${g.r + 1} of ${g.of}${g.r === g.of - 1 ? ', double money' : ''}</p><h2 class="huge">${x.name}</h2><p class="place">${x.place}</p>
      ${curse ? `<div class="sabo"><b>You got sabotaged: ${CURSES[curse].name}</b><span>${CURSES[curse].text}</span></div>` : ''}
      ${mates.length > 6 ? rules + team : team + rules}
      ${g.hit.filter(([i]) => i !== room.id).map(([i, c]) => `<p class="hint">${first(i)} ${who(i)?.a ? 'is' : 'was'} sabotaged: ${CURSES[c].name}</p>`).join('')}`, 'intro' + g.r,
      ready ? `<p class="hint" role="status">${wait.length ? `Waiting for ${wait.length <= 3 ? wait.map((q) => esc(q.n)).join(', ') : wait.length + ' guests'}` : 'Here we go'}</p>${b('try', 'Practice while you wait', 'plain')}` : `<div class="two">${known ? b('try', 'Practice', 'plain') + b('ready', 'I’m ready') : b('ready', 'Skip, I’m ready', 'plain') + b('try', 'Practice')}</div><p class="hint">${n.filter((q) => q.r).length} of ${n.length} ready</p>`];
  },
  counting(g) {
    const d = mine('dn'), x = game(g);
    return [`<div class="mid"><h2 class="huge">Time!</h2>${d === undefined || x.judge ? '' : `<p class="big">${count(d, x)}</p>`}<p>Adding up everybody’s score...</p></div>${bars(g)}`, 'count' + g.r];
  },
  show(g) {
    const r = g.res, x = game(g), p = me(), got = r.gain[p.i], on = people(g.p).filter((q) => q.a), T = r.order.length;
    return [`<p class="eyebrow">${x.name}</p><h2 class="huge">${r.avg[r.order[0]] > 0 ? (r.place[r.order[1]] === 0 ? 'It’s a tie!' : `Team ${TEAMS[r.order[0]].name} wins!`) : 'Nobody scored'}</h2>
      ${p.tm === null ? '' : `<div class="purse"><b>${got ? '+' + cash(got) : cash(0)}</b><span>You got ${count(p.sc ?? 0, x)}. That makes ${cash(p.m)}.</span></div>`}
      ${r.top.length ? `<h3>MVPs</h3><ul class="best">${r.top.slice(0, 3).map(([i, at]) => who(i) ? `<li>${pic(who(i).l, who(i).tm)}<b>${first(i)}</b><span>${count(who(i).sc, x)}</span><strong>+${cash(TOP[at] * r.x)}</strong></li>` : '').join('')}</ul>` : ''}
      <ol class="table">${r.order.map((t) => { const mates = inGame(g).filter((q) => q.tm === t); return `<li style="--t:${TEAMS[t].c};--d:${TEAMS[t].d}"><div><b>${TEAMS[t].name}</b><em>${r.avg[t]} on average</em><strong>${r.avg[t] > 0 && PRIZE[T][r.place[t]] ? '+' + cash(PRIZE[T][r.place[t]] * r.x) : ''}</strong></div><ul>${[...mates].sort((x, y) => (y.sc ?? -1) - (x.sc ?? -1)).map((q) => `<li class="${q.i === room.id ? 'me' : ''}">${pic(q.l, t)}<b>${q.i === room.id ? 'You' : nm(q)}</b>${r.top.some(([i]) => i === q.i) ? '<u>MVP</u>' : ''}<i>${q.sc ?? 'Away'}</i></li>`).join('')}</ul></li>`; }).join('')}</ol>
      ${r.sport.map((i) => `<p class="hint">${first(i)} won while sabotaged: +${cash(SPORT * r.x)}</p>`).join('')}`, 'show' + g.r,
      room.mine.nx === g.r ? `<p class="hint">${on.filter((q) => q.r).length} of ${on.length} want to move on</p>` : b('next', g.r === g.of - 1 ? 'Who gets the room?' : 'Next') + `<p class="hint">Moves on when more than half press it</p>`];
  },
  vote(g) {
    const vt = mine('vt'), left = Math.max(0, Math.ceil((g.to - room.now()) / 1000)), on = people(g.p).filter((p) => p.a);
    return [`<p class="eyebrow">Complaint box <span class="clock">${left}</span></p><h2 class="huge">Who gets sabotaged?</h2><p>${g.p.length > SLOW ? 'The guests with the most complaints suffer' : 'The guest with the most complaints suffers'} in the next game. Nobody sees who you picked.</p>
      <ul class="stand">${rich(g).map((p) => { const no = p.i === room.id ? 'You' : g.last.includes(p.i) ? 'Had it last game' : ''; return `<li><button data-do="vote" data-v="${p.i}" aria-pressed="${vt === p.i}" ${no ? 'disabled' : ''}><i>${rank(g, p)}</i>${pic(p.l)}<b>${nm(p)}${no ? `<small>${no}</small>` : ''}</b><strong>${cash(p.m)}</strong></button></li>`; }).join('')}</ul>`, 'vote' + g.r,
      `<p class="hint" role="status">${vt ? `Complaint filed about ${first(vt)}. ` : 'Tap a guest. '}${on.filter((p) => p.r).length} of ${on.length} voted</p>`];
  },
  curse(g) {
    const next = GAMES[g.list[g.r + 1]];
    return [g.hit.length ? `<p class="eyebrow">The manager has read your complaints</p><div class="${g.hit.length > 1 ? 'several' : ''}">${g.hit.map(([i, c], k) => who(i) ? `<div class="victim" style="animation-delay:${.8 + k * 1.2}s">${pic(who(i).l)}<div><h2>${first(i)}</h2><p>${(g.tally.find((t) => t[0] === i) || [0, 1])[1]} complaint${(g.tally.find((t) => t[0] === i) || [0, 1])[1] === 1 ? '' : 's'}</p></div><div class="stamp"><b>${CURSES[c].name}</b><span>${CURSES[c].text}</span></div></div>` : '').join('')}</div><p class="hint late">Next up: ${next.name}. New teams.</p>` : `<div class="mid"><h2 class="huge">No complaints</h2><p>Everybody is suspiciously happy. Nobody gets sabotaged.</p></div>`, 'curse' + g.r];
  },
  end(g) {
    const l = rich(g), win = l.filter((p) => p.m === l[0].m);
    return [`<p class="eyebrow">Checking in</p><h2 class="huge">${win.length > 1 ? 'They share the room!' : win[0].i === room.id ? 'You get the room!' : `${esc(win[0].n)} gets the room!`}</h2><div class="room">${win.slice(0, 3).map((p) => pic(p.l)).join('')}<svg viewBox="0 0 320 110" aria-hidden="true"><path d="M20 20Q20 4 36 4H284Q300 4 300 20V60H20Z" fill="#7d2f43"/><rect x="42" y="30" width="108" height="40" rx="16" fill="#fff"/><rect x="170" y="30" width="108" height="40" rx="16" fill="#f3ead9"/><path d="M8 62Q160 44 312 62V104H8Z" fill="#1f9e9a"/><path d="M8 62Q160 44 312 62V74Q160 56 8 74Z" fill="#f7dcb4"/><path d="M14 104h16v6H14zM290 104h16v6h-16z" fill="#3a1630"/></svg></div><p class="sleep">${win.length > 1 ? '' : `${cash(win[0].m)}. Everybody else sleeps in the lobby.`}</p>
      <ul class="stand">${l.map((p) => `<li><div><i>${rank(g, p)}</i>${pic(p.l)}<b>${p.i === room.id ? 'You' : nm(p)}</b><strong>${cash(p.m)}</strong></div></li>`).join('')}</ul>`, 'end',
      boss() ? b('again', 'Play again') : `<p class="hint">${esc(g.p.find((p) => p.i === g.boss)?.n || 'The host')} can start another night</p>`];
  },
  arcade() { return [`<h2 class="huge">Practice games</h2><p>Try any of them, with a sabotage if you dare. Nothing counts here.</p><label class="field"><span>Sabotage</span><select id="with"><option value="">None</option>${Object.entries(CURSES).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join('')}</select></label><ul class="menu">${Object.entries(GAMES).map(([k, x]) => `<li><button data-do="free" data-v="${k}"><b>${x.name}</b><span>${x.place}</span></button></li>`).join('')}</ul>`, 'arcade', b('home', 'Back', 'plain')]; }
};
const late = (g) => [`<div class="mid"><h2 class="huge">You’re in</h2><p>A game is going on. You join a team when the next one starts.</p></div>${bars(g)}`, 'late' + g.r];
const myCurse = () => G().hit.find(([i]) => i === room.id)?.[1];

/* ---- the live feed: how the others are doing, a few seconds late ---- */
const teamsOf = (g) => { const ps = inGame(g), T = Math.max(-1, ...ps.map((p) => p.tm)) + 1; return Array.from({ length: T }, (_, t) => { const l = ps.filter((p) => p.tm === t && (p.a || p.pg)); return { t, avg: l.reduce((a, p) => a + (p.i === room.id && playing ? Math.max(p.pg, stage.game?.score ?? p.sc ?? 0) : p.pg), 0) / Math.max(1, l.length), set: l.filter((p) => p.pk).length, n: l.length }; }); };
function bars(g) { const x = game(g); if (x.judge) return ''; const l = teamsOf(g), top = Math.max(1, ...l.map((t) => t.avg)) * 1.08; return `<div class="bars">${l.map((t) => `<div style="--t:${TEAMS[t.t].c};--w:${(t.avg / top).toFixed(3)}"><b>${TEAMS[t.t].name}</b><i></i><em>${t.avg.toFixed(t.avg < 10 ? 1 : 0)}</em></div>`).join('')}</div>`; }
let feedAt = 0, feedN = 0;
function feed(g) {
  const x = game(g), l = teamsOf(g); let line = '';
  if (x.judge) put($('#bars'), `<div class="plans">${l.map((t) => `<span style="--t:${TEAMS[t.t].c}">${TEAMS[t.t].name} ${t.set}/${t.n} ready</span>`).join('')}</div>`, 'plans'); else put($('#bars'), bars(g), 'bars');
  if (x.judge || Date.now() - feedAt < 2400) return; feedAt = Date.now();
  const o = inGame(g).filter((p) => p.i !== room.id && p.pg > 0).sort((a, b) => b.pg - a.pg); if (!o.length) return;
  const p = o[feedN++ % 2 ? Math.floor(Math.random() * o.length) : 0], sick = g.hit.some(([i]) => i === p.i);
  line = `${pic(p.l, p.tm)}<span><b>${esc(p.n)}</b> ${sick ? 'is sabotaged, and still has' : p === o[0] ? (p.pg > (stage.game?.score ?? 0) ? 'leads with' : 'is right behind you with') : 'has'} ${count(p.pg, x)}</span>`;
  put($('#line2'), line, 'f' + feedN);
}

/* ---- playing ---- */
let playing = null, told = null;
const envFor = (g, over_ = {}) => ({ g, get me() { return this.player(); }, player() { return this.g.p.find((p) => p.i === room?.id) || this.g.p[0]; }, rng: rngOf(seedFor(g, 400)), bits: new Bits(), pick: () => {}, ...over_ });
function startGame(g) {
  const key = g.r + '|' + g.at + '|' + g.sd; if (playing === key) return; playing = key; told = null; trying = null; closeSheet();
  if (mine('dn') !== undefined) { stage.stop(); return; }
  seen.add(g.list[g.r]); store.set('seen', [...seen]);
  const env = envFor(g, { get g() { return G() || g; }, pick: (s) => room?.set({ pk: [g.r, s] }) });
  stage.play(game(g), env, { clock: () => room ? (room.now() - G().at) / 1000 : 0, dur: g.dur, curse: myCurse(), over: (s) => { room.set({ dn: [g.r, s] }); render(); } });
  put($('#line2'), '', 'none'); put($('#bars'), '', 'none');
}
function practice(id, curse) { // the same game with pretend guests, at double speed for the ones with waiting in them
  const x = GAMES[id], names = ['Goose', 'Eevee', 'Sydney', 'Waffles', 'Big Tony'], g = { sd: Math.floor(Math.random() * 1e9), r: 0, n: 6, hit: [], p: [] }; for (let i = 0; i < 6; i++) { const p = person(i ? 'bot' + i : room?.id || 'me', i ? names[i - 1] : name || 'You', i ? (look + i * 5) % 48 : me()?.l ?? look, i, i ? 1 : 0); p.tm = i % 2; g.p.push(p); } for (const p of g.p) if (p.b && x.picks) p.pk = x.picks(rngOf(g.sd + p.s), g);
  const env = envFor(g, { player: () => g.p[0] }), t0 = performance.now() + 1600, dur = x.dur(6), grow = setInterval(() => { if (trying?.grow !== grow) return clearInterval(grow); const t = (performance.now() - t0) / 1000; for (const p of g.p) if (p.b && t > 0) p.pg = Math.round((40 + p.s * 6) * t / dur); }, 1500);
  trying = { id, grow, curse, score: null, r: G()?.r }; seen.add(id); store.set('seen', [...seen]); put($('#line2'), '', 'none');
  stage.play(x, env, { clock: () => (performance.now() - t0) / 1000, dur, curse, over: (s) => { if (trying) { trying.score = s; render(); } } }); render();
}
setInterval(() => { // my progress, now and then
  const g = G(); if (!g || g.ph !== 'play' || !playing || !stage.live) return; const s = stage.game.score, x = game(g);
  if (!x.judge && mine('pg') !== s && mine('dn') === undefined) room.soft({ pg: [g.r, s] });
}, 1000);

let shownHud = '';
function hud() {
  if (sect.hidden || !stage.game) return; const t = stage.clock(), s = `${Math.max(0, Math.ceil(stage.dur - Math.max(0, t)))}|${stage.game.score}`; if (s === shownHud) return; shownHud = s; const [a, c] = s.split('|'), x = trying ? GAMES[trying.id] : game(); $('#time').textContent = a; $('#time').style.visibility = x.judge ? 'hidden' : ''; // these two have their own clock
   $('#time').classList.toggle('low', a <= 5); $('#score').textContent = count(+c, x);
}
setInterval(hud, 200);

/* ---- drawing it all ---- */
function render() {
  const g = G(), h = location.hash; let out, scr = 'home';
  if (trying && g && !['intro'].includes(g.ph)) { trying = null; stage.stop(); }
  if (trying && g && trying.r !== g.r) { trying = null; stage.stop(); }
  if (!room) { scr = trying ? 'try' : free ? 'arcade' : 'home'; } else if (!me()) scr = 'wait'; else scr = g.ph;
  if (g && scr === 'play') { if (me().tm === null) { out = late(g); stage.stop(); playing = null; } else { startGame(g); const t = (room.now() - g.at) / 1000; if (mine('dn') !== undefined || t > g.dur) out = SCREEN.counting(g); } }
  else if (playing) { playing = null; if (!trying) stage.stop(); }
  if (trying) scr = 'try';
  const canvas = (scr === 'play' && !out) || scr === 'try';
  sect.hidden = !canvas; main.hidden = canvas; document.body.dataset.s = scr;
  if (canvas) {
    const id = trying ? trying.id : g.list[g.r], x = GAMES[id]; $('#what').textContent = trying ? 'Practice' : x.name; sect.style.setProperty('--t', g && !trying ? TEAMS[me().tm].c : '#1f9e9a'); stage.size();
    if (trying) { put($('#bars'), `<p class="tip">${x.rules[0]}</p>`, 'tip'); const done = trying.score !== null; put(foot, done ? `<p class="hint">Practice over: ${count(trying.score, x)}</p><div class="two">${b('again1', 'Again', 'plain')}${g ? (room.mine.rd === g.r ? b('untry', 'Done') : b('ready', 'I’m ready')) : b('untry', 'Done')}</div>` : g ? (room.mine.rd === g.r ? b('untry', 'Stop practicing', 'plain') : b('ready', 'Skip, I’m ready')) : b('untry', 'Stop', 'plain'), 'try'); foot.hidden = false; }
    else { feed(g); foot.hidden = true; }
    hud();
  } else {
    out ||= (SCREEN[scr] || SCREEN.home)(g); put(main, out[0], out[1]); main.className = scr + (main.classList.contains('in') ? ' in' : ''); foot.hidden = !out[2]; if (out[2]) put(foot, out[2], out[1]);
    if (out[1] !== render.last) { render.last = out[1]; scrollTo(0, 0); sing(scr, g); }
  }
  $('#code').hidden = !room || room.code === 'SOLO'; if (room) $('#code b').textContent = room.code; const p = me(); $('#purse').hidden = !p || !isBusy(g); if (p) $('#purse').textContent = cash(p.m);
  $('#lost').hidden = !room || room.solo || !me() || room.status === 'on';
  if (sheet) drawSheet();
}
function sing(scr, g) { if (scr === 'show') g.res.gain[room.id] > 0 ? SFX.good() : SFX.deal(); if (scr === 'curse') SFX.drum(); if (scr === 'intro') SFX.deal(); if (scr === 'end') SFX.good(); if (scr === 'vote') SFX.vote(); }
setInterval(() => { if (G()?.ph === 'vote') render(); }, 500);

/* ---- sheets ---- */
function openSheet(kind) { sheet = kind; over.hidden = false; drawSheet(); over.focus({ preventScroll: true }); }
function closeSheet() { sheet = null; over.hidden = true; }
function drawSheet() {
  const g = G(); let h = '';
  if (sheet === 'help') h = `<h2>How to play</h2><h3>The goal</h3><p>Be the richest guest after the last game. Only one of you gets the room.</p><h3>Every game</h3><p>The hotel deals new teams. Everybody plays the same mini game on their own phone at the same time, for about half a minute. The team with the best average wins, so small teams aren’t worse off.</p><h3>The money</h3><p>Everybody on the winning team gets $100. With three or four teams, second and third get some too. The three best guests are the MVPs: they get $50, $30 and $20 more, even if their team lost. The last game pays double.</p><h3>Sabotage</h3><p>After each game everybody complains about one guest. The guest with the most complaints plays the next game with something wrong: upside down, in the dark, with a seagull. If it’s a tie, the richer guest gets it. With more than 12 guests, more than one is picked. Nobody gets it twice in a row, and winning while sabotaged pays $50 extra.</p><h3>Practice</h3><p>Before each game you can practice. The game starts when everybody is ready, or after half a minute once more than half are.</p><h3>Bots</h3><p>Whoever opens the room can add bots before the start. They play, win money and can be sabotaged, but they never vote when two or more people play, and they never hurry you along.</p><h3>On your phones</h3><p>3 to 40 guests, bots included. Everybody uses their own phone. You can join halfway: you start level with the poorest guest. If the phone that opened the room leaves, another one takes over.</p>`;
  else if (sheet === 'room' && g) h = `<h2>Room ${room.code}</h2><p>${people(g.p).filter((p) => p.a).length} people are here.</p>${b('invite', 'Send the invite link')}${b('leave', 'Leave the hotel', 'plain')}`;
  else if (sheet === 'look') h = `<h2>Pick your guest</h2><div class="looks">${[...Array(LOOKS).keys()].map((l) => { const o = g?.p.find((p) => p.l === l && p.i !== room.id); return `<button data-do="wear" data-v="${l}" aria-label="${lookName(l)}" aria-pressed="${me()?.l === l}" ${o ? 'disabled' : ''}>${pic(l)}</button>`; }).join('')}</div>`;
  put(over, `<div class="sheet"><button class="x" data-do="close" aria-label="Close">✕</button>${h}</div>`, 'sheet-' + sheet);
}

/* ---- buttons ---- */
const readName = () => { name = ($('#name')?.value || '').replace(/\s+/g, ' ').trim().slice(0, 12); if (!name) { msg = 'Write your name first.'; render(); $('#name')?.focus(); return false; } store.set('name', name); return true; };
const DO = {
  open() { if (!readName()) return; const id = newId(); enter(newCode(), { id, g: newGame(id, name, look) }); },
  join() { const c = ($('#typed').value || '').toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { msg = 'The code has four letters.'; return render(); } if (readName()) enter(c); },
  back() { const k = kept.get(); if (k) enter(k.code, k); },
  solo() { name ||= 'You'; const typed = $('#name')?.value.trim(); if (typed) readName(); const id = newId(), g = newGame(id, name, look); g.of = 3; setBots(g, 7); enter('SOLO', { id, g }); },
  arcade() { free = 1; render(); }, home() { free = null; render(); }, free(v) { free = $('#with').value || 1; practice(v, $('#with').value || null); },
  untry() { trying = null; stage.stop(); render(); }, again1() { practice(trying.id, trying.curse); }, try() { const g = G(); practice(g.list[g.r], myCurse()); },
  ready() { if (trying) { trying = null; stage.stop(); } room.set({ rd: G().r }); }, next() { room.set({ nx: G().r }); }, vote(v) { room.set({ vt: [G().r, v] }); SFX.tap(); },
  of(v) { cmd('of', +v); }, bots(v) { cmd('bots', G().p.filter((p) => p.b).length + +v); }, start() { if (G().p.filter((p) => p.a).length >= LEAST) { room.mine = { n: room.mine.n, l: room.mine.l, cmd: room.mine.cmd }; cmd('start'); } }, again() { cmd('lobby'); }, out(v) { cmd('out', v); },
  look() { openSheet('look'); }, wear(v) { look = +v; store.set('look', look); room.set({ l: look }); closeSheet(); }, close: closeSheet, leave() { closeSheet(); leave(); },
  async invite(_, el) { const url = location.origin + location.pathname + '#' + room.code; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: 'No Vacancy', text: `Check in with the code ${room.code}`, url }); await navigator.clipboard.writeText(url); el.textContent = 'Link copied'; setTimeout(() => { el.textContent = 'Send the invite link'; }, 1800); } catch {} }
};
document.addEventListener('click', (e) => { const el = e.target.closest('[data-do]'); if (el && !el.disabled) { DO[el.dataset.do]?.(el.dataset.v, el); } else if (e.target === over) closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); if (e.key === 'Enter' && e.target.id === 'typed') DO.join(); if (e.key === 'Enter' && e.target.id === 'name') (location.hash.length === 5 ? DO.join : DO.open)(); });
$('#help').onclick = () => openSheet('help'); $('#code').onclick = () => openSheet('room');
const showMute = () => { $('#waves').style.display = muted ? 'none' : ''; $('#mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
$('#mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} showMute(); }; showMute();
addEventListener('hashchange', () => { if (!room) { main.html = null; main.kind = ''; render(); } });
{ const k = kept.get(), nav = performance.getEntriesByType('navigation')[0]?.type; if (k && nav === 'reload' && Date.now() - k.at < 36e5) enter(k.code, k); else render(); } // a reload goes straight back
