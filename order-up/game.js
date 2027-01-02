/* Order Up. The host's phone runs the week (which night, when it starts, who won), see lead().
   What is ordered and what goes wrong follows from the seed on every phone (rules.js), so during a night the phones
   only tell each other three things, all in their own small record: food sent to someone, orders served or lost, and trouble dealt with. */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'order-up', KEEP = 3 * 3600e3, SEATS = 6, INTRO = 3600;
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, v) => { try { v === null ? store.removeItem(key) : store.setItem(key, JSON.stringify(v)); } catch {} };
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const good = (c) => /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(c);
const list = (names) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const html = (el, s) => { if (el.kept !== s) { el.kept = s; el.innerHTML = s; return true; } return false; };
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const button = (act, label, more = '') => `<button class="b" data-do="${act}" ${more}>${label}</button>`;

/* ---------- what the phones share. Everything that comes in is checked ---------- */
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b, isId = (v) => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v), ids = (v) => Array.isArray(v) && v.length <= 12 && v.every((i) => whole(i, 0, 20));
const validMine = (r) => !!r && typeof r === 'object' && typeof r.n === 'string' && r.n === clean(r.n) && whole(r.k, 0, 1e6) && whole(r.go, 0, 1e6) && whole(r.rd, 0, 1e6) && ids(r.fix) && ids(r.hit)
  && Array.isArray(r.s) && r.s.length === 6 && r.s.every((v) => whole(v, 0, 1e5)) && Array.isArray(r.out) && r.out.length <= 10 && r.out.every((o) => Array.isArray(o) && whole(o[0], 1, 1e9) && whole(o[1], 0, 1e6) && whole(o[2], 0, SEATS - 1) && isDish(o[3]));
const validGame = (g) => !!g && typeof g === 'object' && ['lobby', 'prep', 'play', 'done'].includes(g.stage) && whole(g.k, 1, 1e6) && whole(g.week, 1, 99) && whole(g.night, 1, 7) && whole(g.tries, 0, 1e4) && whole(g.bank, 0, 1e7) && whole(g.seed, 0, 4294967295) && whole(g.t0, 0, 1e14) && whole(g.paused, 0, 1e14)
  && Array.isArray(g.seats) && g.seats.length === SEATS && g.seats.every((v) => v === null || isId(v)) && Array.isArray(g.cast) && g.cast.length <= SEATS && g.cast.every((v) => whole(v, 0, SEATS - 1))
  && (g.res === null || (typeof g.res.win === 'boolean' && whole(g.res.stars, 0, 3) && whole(g.res.hits, 0, 20) && Array.isArray(g.res.rows) && g.res.rows.length <= SEATS && g.res.rows.every((r) => Array.isArray(r) && r.length === 6 && r.every((v) => whole(v, 0, 1e5)))));
const blank = (n) => ({ n, k: 0, go: 0, rd: 0, s: [0, 0, 0, 0, 0, 0], out: [], fix: [], hit: [] }); // go and rd: the night they want to go on from, and the one they're ready for. s: served, missed, tips, all orders dealt with, burnt, cooked
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const fresh = (seats, night = 1) => ({ k: 1, stage: 'lobby', week: 1, night, tries: 0, bank: 0, seed: newSeed(), t0: 0, paused: 0, seats, cast: [], res: null });

/* net is the room: a real one over the internet, or the practice kitchen with Gus */
let net = null, S = null, page = '';
const taken = (g) => g.seats.flatMap((id, s) => id ? [s] : []);
const mySeat = () => net.solo ? 0 : net.g ? net.g.seats.indexOf(net.id) : -1;
const recordOf = (seat) => { const id = net.g?.seats[seat]; return !id ? null : id === net.id ? net.mine : net.solo ? net.gus : net.others.get(id)?.mine || null; };
const nameOf = (seat) => recordOf(seat)?.n || ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Pink'][seat];
const awake = (seat) => net.solo || net.here(net.g.seats[seat]);
const records = (g) => g.cast.map(recordOf).map((r) => r && r.k === g.k ? r : null);
const planOf = (g) => makePlan(g.seed, g.week, g.night, g.cast, g.tries);
const missed = (g) => { const r = records(g), hits = new Set(r.flatMap((r) => r ? r.hit : [])); return { lost: r.reduce((n, r) => n + (r ? r.s[1] : 0), 0) + hits.size, hits: hits.size, done: r.every((r) => r?.s[3]), served: r.reduce((n, r) => n + (r ? r.s[0] : 0), 0) }; };

/* ---------- the host's phone runs the week: lobby, then for each night prep (lessons, until everyone is ready), play and done ---------- */
function begin(g, cast, more = {}) { net.setGame({ ...g, ...more, k: g.k + 1, stage: 'prep', cast, t0: 0, paused: 0, res: null }); }
function onward(g) { // after a night: the next one, or the same one again
  const cast = taken(g); if (cast.length < 2) return;
  if (!g.res.win) return begin(g, cast, { tries: g.tries + 1 });
  begin(g, cast, g.night < 7 ? { night: g.night + 1, tries: 0 } : { night: 1, week: g.week + 1, tries: 0 });
}
let plan0 = null, plan0Key = '';
function lead() {
  const g = net.g, now = Math.round(net.now());
  if (!g) return net.setGame(fresh(net.solo ? [net.id, 'gus', null, null, null, null] : [net.id, null, null, null, null, null], net.start || 1));
  if (!net.solo) { // who comes and who goes. A cook who comes during a night waits for the next one
    const seats = [...g.seats]; let changed = false;
    seats.forEach((id, s) => { const gone = net.others.get(id)?.gone === 'left', busy = ['prep', 'play'].includes(g.stage) && g.cast.includes(s); if (id && id !== net.id && (gone || (!busy && net.silence(id) > 40))) { seats[s] = null; changed = true; } });
    for (const id of net.others.keys()) if (isId(id) && net.here(id) && !seats.includes(id)) { const s = seats.indexOf(null); if (s < 0) { net.refuse(id); continue; } seats[s] = id; changed = true; }
    if (changed) { const next = { ...g, seats }; return ['prep', 'play'].includes(g.stage) && g.cast.some((s) => !seats[s]) ? without(next) : net.setGame(next); }
  }
  if (g.stage === 'prep') { if (g.cast.every((s) => readyOf(g, s) && awake(s))) net.setGame({ ...g, stage: 'play', t0: now + INTRO }); return; }
  if (g.stage === 'play') {
    const away = !net.solo && (!net.joined || document.hidden || g.cast.some((s) => !awake(s)));
    if (away && !g.paused) return net.setGame({ ...g, paused: now });
    if (!away && g.paused) return net.setGame({ ...g, paused: 0, t0: g.t0 + now - g.paused + 1500 });
    if (g.paused) return;
    if (plan0Key !== g.seed + ':' + g.k) { plan0 = planOf(g); plan0Key = g.seed + ':' + g.k; }
    const m = missed(g), lose = m.lost >= plan0.hearts; if (!lose && !m.done) return;
    const rows = g.cast.map((s) => { const r = recordOf(s); return [s, ...(r?.k === g.k ? [r.s[0], r.s[1], r.s[2], r.s[4], r.s[5]] : [0, 0, 0, 0, 0])]; });
    return net.setGame({ ...g, stage: 'done', res: { win: !lose, hits: m.hits, rows, stars: lose ? 0 : !m.lost ? 3 : m.lost <= plan0.hearts / 3 ? 2 : 1 }, bank: g.bank + (lose ? 0 : rows.reduce((a, r) => a + r[3], 0)) });
  }
  const cast = taken(g), ready = cast.some((s) => recordOf(s)?.go === g.k);
  if (g.stage === 'done' && ready) onward(g);
}
function without(g) { const cast = taken(g); if (cast.length < 2) return net.setGame({ ...g, k: g.k + 1, stage: 'lobby', paused: 0, cast: [], res: null }); begin(g, cast, { tries: g.tries + 1 }); }

/* ---------- the practice kitchen: the same game with a helper, and nothing sent anywhere ---------- */
class Solo {
  constructor(old) { this.solo = this.host = this.joined = true; this.code = ''; this.id = 'a000000000000000'; this.status = 'linked'; this.g = old?.g || null; this.mine = blank('You'); this.gus = blank('Gus'); this.start = old?.night || 1; this.todo = []; this.asked = new Set(); this.timer = setInterval(() => changed(this), 500); }
  now() { return Date.now(); }
  set(more) { this.mine = { ...this.mine, ...more }; changed(this); }
  setGame(g) { if (g.k !== this.g?.k) { this.todo = []; this.asked.clear(); this.rail = null; this.busy = 0; this.gus = { ...blank('Gus'), k: g.k }; if (g.stage !== 'lobby') this.rail = new Rail(planOf(g), 1); } this.g = g; changed(this); }
  end() { clearInterval(this.timer); this.closed = true; }
  ask(ticket, i) { const key = ticket.id + ':' + i; if (this.asked.has(key)) return; this.asked.add(key); this.todo.push({ c: ticket.items[i], key }); sound.tap(); S.dirty = true; }
  lost(code) { for (const t of S.rail.open(S.T)) t.items.forEach((c, i) => { if (c === code && !S.rail.st[t.id]?.got.includes(i)) this.asked.delete(t.id + ':' + i); }); } // it was stolen, so it can be asked for again
  tell(s) { Object.assign(this.gus, s); this.gus = { ...this.gus }; }
  tick(T, dt) {
    const r = this.rail; if (!r) return; for (const [what] of r.tick(T)) if (what === 'new') { sound.order(); S.dirty = true; }
    if (this.todo.length) { this.busy += dt; if (this.busy > 4.2) { this.busy = 0; const { c } = this.todo.shift(); this.seq = (this.seq || 0) + 1; this.tell({ out: [...this.gus.out, [this.seq, this.g.k, 0, c]].slice(-8) }); } }
    for (const t of r.open(T)) if (r.full(t)) { t.wait0 ??= T + .9; if (T > t.wait0) { r.serve(t.id, T); sound.bell(); S.dirty = true; } }
    const s = [r.served, r.missed, r.tips, +r.done, 0, r.served]; if (s.join() !== this.gus.s.join()) { this.tell({ s }); S.dirty = true; }
  }
  get needs() { return this.rail ? this.rail.open(S.T).flatMap((t) => t.items.filter((c, i) => this.rail.st[t.id] && !this.rail.st[t.id].got.includes(i)).map((c) => [c, this.rail.left(t, S.T) / t.wait])) : []; }
}

/* ---------- one night on this phone ---------- */
const FIRE = ['M0 100Q-4 62 14 40 14 62 26 66 22 30 44 0 46 34 62 46 66 30 62 16 92 44 84 78 82 96 74 100Z'];
function openNight(g, old) {
  clearInterval($('rat')?.run); $('rat')?.remove();
  const plan = planOf(g), me = mySeat();
  S = { k: g.k, plan, me, rail: new Rail(plan, me, old?.rail), T: -99, counter: old?.counter || [], pick: 0, seen: old?.seen || {}, burnt: old?.burnt || 0, cooked: old?.cooked || 0, trouble: {}, tab: 0, swapped: false, posts: [], stations: [], held: new Map(), fire: 0, dirty: true, told: '' };
  for (const t of plan.troubles) S.trouble[t.id] = { on: false, over: false, taps: 0 };
  man(plan.posts[me]); net.mine.k !== g.k && net.set({ k: g.k, s: [0, 0, 0, 0, 0, 0], fix: [], hit: [] });
}
const kitchen = {
  sound, say: (s) => say(s), burnt() { S.burnt++; S.dirty = true; try { navigator.vibrate?.(60); } catch {} },
  out(code) { // from a station to the counter, or straight onto an own order that needs it
    if (S.rail.need(code, S.T)) { S.cooked++; arrive(code, null); return true; }
    if (S.counter.length >= TUNE.counter) { say('The counter is full. Send something first'); sound.wrong(); return false; }
    S.cooked++; S.counter.push(code); S.pick = S.counter.length - 1; sound.ok(); S.dirty = true; keep(); return true;
  },
  cry() { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; $('rail').classList.add('cry'); clearTimeout(kitchen.dry); kitchen.dry = setTimeout(() => $('rail').classList.remove('cry'), 2600); say('The onion makes you cry'); },
};
function man(posts) { for (const s of S.stations) s.let(); S.posts = posts; S.stations = posts.map((s) => new MAKERS[s](kitchen, s)); S.tab = 0; fit(); S.dirty = true; }
const station = () => S.stations[S.tab];
let sayTimer = 0;
function say(s, ms = 1900) { const el = $('say'); el.textContent = s; el.classList.add('on'); clearTimeout(sayTimer); sayTimer = setTimeout(() => el.classList.remove('on'), ms); }

function arrive(code, from) { // food that came to this phone
  const t = S.rail.take(code, S.T); S.dirty = true;
  if (t) { sound.get(); S.flash = t.id; keep(); return; }
  sound.wrong(); say(from === null ? '' : `${nameOf(from)} sent you ${dishName(code).toLowerCase()}. Nobody on your orders wants it`, 2600);
  S.counter.push(code); if (S.counter.length > TUNE.counter) S.counter.shift(); S.pick = Math.min(S.pick, S.counter.length - 1); keep();
}
let seq = 0;
function send(seat, el) {
  if (busy()) return;
  if (!S.counter.length) { const s = station(), code = s.ready(); if (code === null) { say('The counter is empty. Cook something first'); return; } if (!kitchen.out(code)) return; s.clear(); if (!S.counter.length) return; }
  const code = S.counter.splice(S.pick, 1)[0]; S.pick = Math.max(0, Math.min(S.pick, S.counter.length - 1));
  const r = el.getBoundingClientRect(), from = $('counter').getBoundingClientRect(), fly = iconEl(code, 46); fly.className = 'fly'; fly.style.left = from.left + 20 + 'px'; fly.style.top = from.top + 'px'; document.body.append(fly);
  fly.animate([{ transform: 'none' }, { transform: `translate(${r.left + r.width / 2 - from.left - 43}px,${r.top - from.top}px) scale(.5) rotate(200deg)`, opacity: .6 }], { duration: 330, easing: 'ease-in' }).onfinish = () => fly.remove();
  sound.send(); S.dirty = true;
  if (net.solo) { const t = net.rail.take(code, S.T); if (!t) say('Gus didn’t order that'); }
  else { seq = Math.max(seq, ...net.mine.out.map((o) => o[0])) + 1; net.set({ out: [...net.mine.out, [seq, S.k, seat, code]].slice(-10) }); }
  keep();
}
function serve(id) {
  if (busy()) return; const t = S.rail.list.find((t) => t.id === id), tip = S.rail.serve(id, S.T); if (!tip) return; sound.bell(); S.dirty = true;
  say(t.critic ? 'The critic is taking notes. Good ones!' : `Table ${t.table} is happy. $${tip} tip`); keep();
}
// nothing can be touched: paused, the intro, or the fire
const busy = () => !S || S.T < 0 || !!net.g?.paused || !!S.stop;
function keep() { S && (S.save = true); }

/* ---- trouble ---- */
const fixed = (id) => records(net.g).some((r) => r?.fix.includes(id));
const fix = (id) => { if (!net.mine.fix.includes(id)) net.set({ fix: [...net.mine.fix, id] }); };
function panel(name, make) { const el = $('trouble'); if (el.dataset.on === name) return; el.dataset.on = name; el.innerHTML = name ? make() : ''; el.hidden = !name; el.className = 'tb ' + name.split(':')[0]; }
function alarm(s, kind = '') { const el = $('alarm'); text(el, s); el.hidden = !s; el.className = kind; }
function troubles(T) {
  const tonight = S;
  let box = '', word = '', kind = '', dark = false; S.stop = S.freeze = false; S.fireOn = false;
  for (const t of S.plan.troubles) {
    const o = S.trouble[t.id], p = T - t.at; if (p < 0 || o.over) continue;
    if (t.kind === 'rat') {
      const i = Math.floor(p / TUNE.rat), mine = t.seats.indexOf(S.me);
      if (i === mine && !o.hit) { if (!o.on) { o.on = true; o.taps = 0; sound.squeak(); ratIn(t.id); } word ||= 'A rat! Tap it three times'; kind ||= 'bad'; }
      else if (o.on && !o.hit && i > mine) { o.on = false; o.hit = true; ratOut(); steal(); }
      if (i >= t.seats.length) o.over = true;
    } else if (t.kind === 'dark') {
      if (fixed(t.id) || p > TUNE.dark) { o.over = true; if (o.on) { sound.on(); say('Let there be light'); } continue; }
      if (net.solo && t.seats[0] === 1 && p > 7) { net.tell({ fix: [...net.gus.fix, t.id] }); continue; }
      if (!o.on) { o.on = true; sound.out(); } dark = true;
      if (t.seats[0] === S.me) { box = 'fuse:' + t.id; word = 'You have the fuse box! Flip 1, 2, 3, 4'; S.stop = true; panel(box, () => fuseBox(t.id)); } else word ||= 'Lights out! Who has the fuse box?';
      kind ||= 'bad';
    } else if (t.kind === 'fire') {
      const left = S.plan && net.g.cast.filter((s) => !(recordOf(s)?.k === S.k && recordOf(s).fix.includes(t.id)));
      if (!left.length || p > TUNE.fireMost) { o.over = true; say('The fire is out'); sound.on(); continue; }
      if (net.solo && p > 4 && left.includes(1)) { net.tell({ fix: [...net.gus.fix, t.id] }); continue; }
      if (!o.on) { o.on = true; sound.alarm(); S.fire = 0; } S.stop = S.fireOn = true; kind = 'bad'; const mine = left.includes(S.me); S.fireId = t.id;
      box = mine ? 'fire' : 'fireout'; word = mine ? 'Grease fire! Tap to put it out' : `Your side is out. Hurry up, ${list(left.map(nameOf))}!`;
      panel(box, () => mine ? `<button data-do="spray" aria-label="Put the fire out">${flames()}<b>Tap! Tap! Tap!</b></button>` : '<b>Waiting for the others</b>');
    } else if (t.kind === 'look') {
      const a = TUNE.notice, b = a + TUNE.freeze;
      if (p > b) { o.over = true; const hit = records(net.g).findIndex((r) => r?.hit.includes(t.id)); hit >= 0 ? (say(`${net.g.cast[hit] === S.me ? 'You' : nameOf(net.g.cast[hit])} touched something. That costs a heart`, 3000), sound.left()) : (say('The inspector saw nothing wrong'), sound.ok()); continue; }
      if (!o.on) { o.on = true; sound.knock(); }
      if (p < a) { word = 'The inspector is coming! Hands off in ' + Math.ceil(a - p); kind = 'bad'; }
      else { box = 'look'; word = 'Don’t touch anything!'; kind = 'bad'; S.stop = S.freeze = true; S.lookId = t.id; panel(box, () => INSPECTOR); if (p > a + .5 && S.held.size) caught(); }
    }
  }
  if (S !== tonight) return;
  if (S.plan.swapAt - T < 4 && !S.swapped) { if (T >= S.plan.swapAt) { S.swapped = true; man(S.plan.swapped[S.me]); S.held.clear(); sound.alarm(); say(`You’re on ${list(S.posts.map((s) => STATIONS[s].name.toLowerCase()))} now`, 2600); } else if (!word) { word = `Everyone swaps stations in ${Math.ceil(S.plan.swapAt - T)}`; kind = 'note'; } }
  if (box !== 'look' && !box) panel('', null); alarm(word, kind); $('dark').hidden = !dark; $('game').classList.toggle('fuse', box.startsWith('fuse'));
}
const INSPECTOR = `<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M10 200q6-58 60-66h60q54 8 60 66Z" fill="#39424e"/><path d="M78 132l22 26 22-26 8 4-30 50-30-50Z" fill="#f3efe6"/><path d="M95 152h10l6 40-11 10-11-10Z" fill="#8f1d12"/><path d="M62 64q38-14 76 0v34q-5 38-38 40-33-2-38-40Z" fill="#e5b795"/><path d="M118 60q20 2 20 8v30q-5 38-38 40 26-14 24-44Z" fill="rgba(70,20,0,.17)"/><path d="M58 66q-4-36 42-38 46 2 42 38-10-14-42-14T58 66Z" fill="#7c7f86"/><circle cx="100" cy="26" r="15" fill="#7c7f86"/><g fill="rgba(255,255,255,.55)" stroke="#1c1512" stroke-width="5"><path d="M68 74h28l-4 20H76Z"/><path d="M104 74h28l-8 20h-16Z"/></g><circle class="eye" cx="84" cy="83" r="4.5" fill="#1c1512"/><circle class="eye" cx="118" cy="83" r="4.5" fill="#1c1512"/><path d="M66 66l28 4M134 66l-28 4" stroke="#55585e" stroke-width="5" stroke-linecap="round"/><path d="M86 118q14-7 28 0" stroke="#1c1512" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M100 88q7 12-2 14" stroke="#1c1512" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/><g transform="rotate(8 160 168)"><rect x="134" y="134" width="50" height="64" rx="5" fill="#b57a42"/><rect x="139" y="142" width="40" height="52" fill="#fffaf0"/><path d="M145 152h26M145 162h20M145 172h24" stroke="#8a8378" stroke-width="3"/><rect x="149" y="130" width="20" height="9" rx="3" fill="#a9afb0"/></g></svg><b>Hands off</b>`;
function caught() { const id = S.lookId; if (S.touched === id) return; S.touched = id; if (records(net.g).some((r) => r?.hit.includes(id))) return; net.set({ hit: [...net.mine.hit, id] }); sound.wrong(); $('game').classList.add('shake'); setTimeout(() => $('game').classList.remove('shake'), 400); }
function fuseBox(id) { const order = mix([1, 2, 3, 4], dice(net.g.seed + id)); S.fuse = { id, next: 1 }; return `<div>${order.map((n) => `<button data-do="fuse" data-v="${n}" aria-label="Switch ${n}"><i></i><b>${n}</b></button>`).join('')}</div>`; }
function ratIn(id) { const el = Object.assign(document.createElement('button'), { id: 'rat', innerHTML: RAT }); el.setAttribute('aria-label', 'Rat'); el.dataset.do = 'whack'; el.dataset.v = id; $('rat')?.remove(); $('game').append(el); let left = true; const run = () => { if (!el.isConnected) return; left = !left; const g = $('game').getBoundingClientRect(); el.style.left = (left ? 6 : 52) + Math.random() * 20 + '%'; el.style.top = g.height * (.3 + Math.random() * .38) + 'px'; el.classList.toggle('back', left); }; el.run = setInterval(run, 900); el.style.left = '-130px'; el.style.top = '45%'; el.offsetWidth; run(); }
function ratOut() { const el = $('rat'); if (!el) return; clearInterval(el.run); el.disabled = true; el.style.left = '120%'; setTimeout(() => el.remove(), 700); }
function steal() {
  sound.squeak(); const open = S.rail.open(S.T).filter((t) => S.rail.st[t.id]?.got.length);
  if (S.counter.length) say(`The rat took your ${dishName(S.counter.splice(0, 1)[0]).toLowerCase()}!`, 2600);
  else if (open.length) { const code = open[0].items[S.rail.st[open[0].id].got.pop()]; say(`The rat ate the ${dishName(code).toLowerCase()} off your order!`, 2600); net.solo && net.lost(code); }
  else say('The rat found nothing and left'); S.pick = 0; S.dirty = true; keep();
}

/* ---- every moment ---- */
let raf = 0, timer = 0, last = 0;
function wake() { clearTimeout(timer); timer = 0; if (!raf && S && page === 'game') raf = requestAnimationFrame(loop); }
function loop() {
  raf = 0; if (!S || page !== 'game' || document.hidden) return;
  const g = net.g, now = performance.now(), real = Math.min(.25, (now - last) / 1000); last = now;
  const away = !net.solo && net.status !== 'linked', clock = away ? S.T : ((g.paused || net.now()) - g.t0) / 1000;
  const was = S.T; S.T = Math.max(S.T, clock); const dt = was === -99 ? 0 : Math.min(1, S.T - was); // the clock never runs back
  const moving = dt > 0 && S.T > 0;
  if (moving) {
    troubles(S.T); if (!S) return; // the host's own touch or last order can end the night right here
    for (const s of S.stations) { s.time += dt; if (!S.freeze && !S.fireOn) s.update(dt); }
    for (const [what, t] of S.rail.tick(S.T)) {
      S.dirty = true; keep();
      if (what === 'new') { sound.order(); for (let i = S.counter.length; i--;) if (S.rail.need(S.counter[i], S.T)) { arrive(S.counter.splice(i, 1)[0], null); S.pick = 0; } }
      else { sound.left(); say(t.critic ? 'The critic walked out' : `Table ${t.table} walked out`, 2400); try { navigator.vibrate?.([80, 60, 80]); } catch {} }
    }
    if (net.solo) net.tick(S.T, dt);
  }
  hear(); report(); if (!S) return; sound.heat(moving && !S.freeze ? Math.min(1, S.stations.reduce((a, s) => a + s.heat(), 0)) : 0);
  const live = moving && !S.stop && station()?.live(); if (live || S.dirty || S.paint) paintStation(); S.paint = false;
  if (S.dirty || now - (S.drawn || 0) > 240) { S.drawn = now; S.dirty = false; paintGame(); }
  if (S.save) { S.save = false; store(); }
  if (live) raf = requestAnimationFrame(loop); else timer = setTimeout(() => { timer = 0; raf = requestAnimationFrame(loop); }, 90);
}
function hear() { // food that the others sent
  if (net.solo ? !net.gus : false) return;
  for (const seat of net.g.cast) if (seat !== S.me) for (const [n, k, to, code] of recordOf(seat)?.out || []) if (k === S.k && n > (S.seen[seat] || 0)) { S.seen[seat] = n; if (to === S.me) arrive(code, seat); keep(); }
}
function report() { const r = S.rail, s = [r.served, r.missed, r.tips, +r.done, S.burnt, S.cooked]; if (net.mine.k === S.k && s.join() !== net.mine.s.join()) net.set({ s }); }

/* ---- drawing ---- */
function fit() {
  const el = $('stage'), c = $('view'), w = el.clientWidth, h = el.clientHeight; if (!w || !h || !S) return;
  c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); S.scale = Math.min(w / 360, h / 236, 1.9); for (const s of S.stations) s.size(w / S.scale, h / S.scale); S.paint = true;
}
function paintStation() { const c = $('view'), s = station(); if (!s?.W || !c.width) return; const x = c.getContext('2d'), k = S.scale * DPR; x.setTransform(k, 0, 0, k, 0, 0); s.paint(x); }
function paintTicket(t) {
  const st = S.rail.st[t.id], full = S.rail.full(t); let el = document.getElementById('t' + t.id);
  if (!el) { el = Object.assign(document.createElement('article'), { id: 't' + t.id, className: 'ticket' + (t.critic ? ' critic' : '') }); el.innerHTML = `<h3>${t.critic ? 'The critic' : 'Table ' + t.table}</h3><div class="time"><i></i></div><ul></ul>`; t.items.forEach((code, i) => { const li = document.createElement(net.solo ? 'button' : 'li'); li.className = 'it'; if (net.solo) { li.dataset.do = 'ask'; li.dataset.v = t.id + ':' + i; } li.append(iconEl(code, 34), Object.assign(document.createElement('b'), { textContent: dishName(code) })); el.querySelector('ul').append(li); }); el.insertAdjacentHTML('beforeend', `<button class="serve" data-do="serve" data-v="${t.id}">Serve</button>`); $('rail').append(el); }
  [...el.querySelectorAll('.it')].forEach((li, i) => { li.classList.toggle('got', st.got.includes(i)); if (net.solo) li.classList.toggle('asked', net.asked.has(t.id + ':' + i)); });
  const p = Math.max(0, S.rail.left(t, S.T) / t.wait); el.querySelector('i').style.transform = `scaleX(${p.toFixed(3)})`; el.classList.toggle('full', full); el.classList.toggle('late', p < .3);
}
function paintGame() {
  const g = net.g, { plan } = S, open = S.rail.open(S.T).filter((t) => S.rail.st[t.id]), m = missed(g), hearts = Math.max(0, plan.hearts - m.lost);
  for (const el of [...$('rail').querySelectorAll('.ticket')]) if (!open.some((t) => 't' + t.id === el.id)) { const ok = S.rail.st[+el.id.slice(1)]?.end === 'ok'; el.id = ''; el.classList.add(ok ? 'gone' : 'torn'); setTimeout(() => el.remove(), 420); }
  open.forEach(paintTicket); $('rail').dataset.n = open.length;
  const idle = S.rail.done ? 'All your orders are done. Help the others!' : 'No orders right now. Listen for the others'; if (!$('idle')) $('rail').insertAdjacentHTML('afterbegin', '<p id="idle"></p>'); text($('idle'), open.length ? '' : idle); $('idle').hidden = open.length > 0;
  text($('day'), NIGHTS[g.night - 1][0]); $('bar').firstChild.style.transform = `scaleX(${Math.min(1, (m.served + m.lost) / plan.total).toFixed(3)})`;
  if (S.hearts !== undefined && hearts < S.hearts) { $('hud').classList.remove('hurt'); $('hud').offsetWidth; $('hud').classList.add('hurt'); } S.hearts = hearts;
  html($('hearts'), `<svg viewBox="0 0 24 22" width="20" aria-hidden="true"><path d="M12 21C-6 9 4-3 12 5c8-8 18 4 0 16Z" fill="currentColor"/></svg><b>${hearts}</b>`); $('hearts').setAttribute('aria-label', `${hearts} walkouts left`);
  html($('tabs'), S.stations.length > 1 ? S.stations.map((s, i) => `<button data-do="tab" data-v="${i}" aria-pressed="${i === S.tab}" class="${i !== S.tab && s.calls() ? 'calls' : ''}">${s.info.name}</button>`).join('') : `<p>Your station: <b>${S.stations[0].info.name}</b></p>`);
  const s = station(), ready = s.ready(); text($('word'), s.word()); $('done').hidden = ready === null; $('bin').hidden = !s.used || ready !== null && !s.bad(); $('bin').classList.toggle('hot', !!s.bad());
  const c = $('counter'), key = S.counter.join() + '|' + S.pick; if (c.key !== key) { c.key = key; c.replaceChildren(...S.counter.map((code, i) => { const b = document.createElement('button'); b.dataset.do = 'pick'; b.dataset.v = i; b.setAttribute('aria-pressed', i === S.pick); b.append(iconEl(code, 38), Object.assign(document.createElement('span'), { textContent: dishName(code) })); return b; })); if (!S.counter.length) c.innerHTML = '<p>Finished food lands here</p>'; else c.insertAdjacentHTML('beforeend', '<button id="toss" data-do="toss" aria-label="Throw the picked dish away"><svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'); }
  const mates = g.cast.filter((x) => x !== S.me); $('mates').classList.toggle('on', S.counter.length > 0);
  html($('mates'), mates.map((x) => `<button data-do="send" data-v="${x}" style="--c:${COOKS[x]}" aria-label="Send to ${esc(nameOf(x))}">${cook(x)}<b>${esc(nameOf(x))}</b></button>`).join('') + (net.solo ? `<p class="bubble">${net.needs.slice(0, 3).map(([c, p]) => `<span class="${p < .35 ? 'late' : ''}">${dishName(c)}!</span>`).join('') || '<span>All good here</span>'}</p>` : ''));
}

/* ---------- rooms ---------- */
function enter(code, old = {}) {
  write(localStorage, 'party-name', old.mine?.n || myName()); net = null;
  const link = new Party({ game: KEY, code, host: !!old.host, id: old.id || newId(), validMine, validGame, onchange: changed, mine: validMine(old.mine) ? old.mine : blank(myName()), v: old.v || Date.now(), g: validGame(old.g) ? old.g : null, gv: old.gv || 0 });
  link.start = old.night || 1; link.since = Date.now(); net = link; S = null; kept0 = old.night0 || null; taught = new Set(Array.isArray(old.taught) ? old.taught : []); L = null; history.replaceState(null, '', location.pathname + location.search + '#' + code); stayOn(); changed(link);
}
let kept0 = null, turn = false, again = false;
function store() {
  if (!net || net.solo || !net.g) return;
  const v = { code: net.code, host: net.host, id: net.id, mine: net.mine, v: net.v, g: net.g, gv: net.gv, at: Date.now(), taught: [...taught], night0: S ? { k: S.k, rail: S.rail.keep, counter: S.counter, seen: S.seen, burnt: S.burnt, cooked: S.cooked } : null };
  write(sessionStorage, KEY, v); write(localStorage, KEY, v);
}
function changed(from) { // setting something in here calls back at once, so take turns
  if (from !== net) return; if (turn) { again = true; return; }
  turn = true; try { do { again = false; look(); } while (again && net === from); } finally { turn = false; }
}
function look() {
  if (net.closed) { const why = { full: 'That kitchen already has six cooks.', moved: 'The kitchen is open in another tab now.' }[net.status] || ''; net = null; return home(why); }
  if (net.host) lead(); const g = net.g, me = mySeat();
  if (net.status === 'left') { const who = g ? nameOf(0) : 'The host'; leave(); return text($('msg'), `${who} closed the kitchen, so this one is over.`); }
  $('line').hidden = net.solo || net.joined || Date.now() - net.since < 3000;
  if (g?.stage === 'play' && g.cast.includes(me)) {
    if (!S || S.k !== g.k) { openNight(g, kept0?.k === g.k ? kept0 : null); kept0 = null; net.mine.k === g.k || net.set({ k: g.k }); show('intro'); intro(g); store(); }
    const T = (net.now() - g.t0) / 1000;
    if (page === 'intro' && (T >= 0 || S.T > 0)) { show('game'); fit(); last = performance.now(); wake(); }
    if (page === 'intro') { text($('count'), g.paused ? 'Waiting' : String(Math.max(1, Math.ceil(-T)))); }
    return hold(g);
  }
  if (S) { const over = S.k === g?.k && g.stage === 'done'; if (over && page === 'game') { g.res.win ? sound.win() : sound.lose(); if (g.res.win) { const best = read(localStorage, KEY + '-best') || {}, n = (g.week - 1) * 7 + g.night; if (n > (best.n || 0) || (n === best.n && g.bank > best.bank)) write(localStorage, KEY + '-best', { n, bank: g.bank }); } } S = null; sound.heat(0); sound.pour(false); $('rat')?.remove(); hold(null); }
  if (g?.stage === 'prep' && g.cast.includes(me)) return prep(g);
  if (L) { L = null; sound.heat(0); sound.pour(false); }
  if (!g || me < 0) return wait(); if (g.stage === 'lobby') return lobby(g); if (g.stage === 'done') return result(g); wait();
}
function hold(g) { // the card while somebody's phone is away
  const on = $('over').dataset.kind === 'hold' && !$('over').hidden; if (!g || net.solo) { if (on) close(); return; }
  const gone = g.cast.filter((s) => s !== S?.me && !awake(s)), lost = net.status !== 'linked';
  if (!g.paused && !lost) { if (on) close(); return; } if ($('over').dataset.kind === 'help' && !$('over').hidden) return;
  const who = !net.joined ? 'Your phone lost its line. Trying again.' : lost ? `The phone that started the kitchen (${esc(nameOf(0))}) is away. Ask them to open it again.` : gone.length ? `${esc(list(gone.map(nameOf)))} ${gone.length > 1 ? 'are' : 'is'} away from the phone.` : 'Back in a moment.';
  sheet('hold', `<h2>Kitchen on hold</h2><p>${who}</p>${net.host && gone.length ? button('without', `Go on without ${esc(list(gone.map(nameOf)))}`) : ''}${button('leave', 'Leave').replace('"b"', '"b plain"')}`);
}
function leave() { const n = net; net = null; S = null; L = null; sound.pour(false); sound.heat(0); for (const s of [sessionStorage, localStorage]) write(s, KEY, null); $('rat')?.remove(); close(); if (n) n.end('left'); home(); }
let lock = null;
async function stayOn() { try { if (net && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- screens ---------- */
function show(name) { if (page === name) return; page = name; const play = name === 'game'; $('game').hidden = !play; $('main').hidden = play; $('hud').hidden = !play; $('code').hidden = play || !net || net.solo; document.body.className = name; $('main').className = name; scrollTo(0, 0); }
function view(name, s) { show(name); if (net && !net.solo) text($('code').querySelector('b'), net.code); const m = $('main'), f = m.contains(document.activeElement) && document.activeElement.dataset.do; if (html(m, s) && f) m.querySelector(`[data-do="${f}"]`)?.focus({ preventScroll: true }); }
const myName = () => clean(read(localStorage, 'party-name')) || 'Chef';
const HERO = () => `<div class="hero">${[3, 0, 5, 1].map((c) => cook(c)).join('')}</div>`;
function home(note = '') {
  net = null; S = null; if (location.hash) history.replaceState(null, '', location.pathname + location.search); $('line').hidden = true;
  const old = read(sessionStorage, KEY) || read(localStorage, KEY), back = old && good(old.code) && Date.now() - old.at < KEEP, best = read(localStorage, KEY + '-best'), online = !!window.ONLINE?.url;
  view('home', `${HERO()}<h1>Order Up</h1><p class="pitch">One kitchen, 2 to 6 cooks. The food on your orders is cooked on someone else’s phone, so start shouting.</p><p id="msg" role="alert">${esc(note)}</p>
    ${online ? `${back ? button('back', `Go back to ${esc(old.code)}`) : ''}<label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>${button('open', 'Open a kitchen')}
    <form class="join"><label class="field"><span>Or join with a code</span><input id="typed" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label><button class="b plain">Join</button></form>` : '<p class="small">This copy can’t link phones. Practice works here.</p>'}
    ${button('solo', 'Practice with Gus').replace('"b"', online ? '"b plain"' : '"b"')}${best ? `<p class="small">Best so far: ${NIGHTS[(best.n - 1) % 7][0]} of week ${Math.ceil(best.n / 7)}, $${best.bank} in tips</p>` : ''}`);
  const f = document.querySelector('.join'); if (f) f.onsubmit = (e) => { e.preventDefault(); const c = $('typed').value.trim().toUpperCase(); if (!good(c)) return text($('msg'), 'A code is four letters, like KRTB. It never has vowels.'); if (named()) join(c); };
}
function named() { const n = clean($('name').value); if (!n) { text($('msg'), 'Type your name first, so the others know who you are.'); $('name').focus(); return false; } write(localStorage, 'party-name', n); return true; }
function join(code) { const old = read(localStorage, KEY); if (old?.code === code) enter(code, { ...old, mine: { ...old.mine, n: myName() } }); else enter(code); }
function invited(code) { view('home', `${HERO()}<h1>Order Up</h1><p class="pitch">You’re invited to kitchen ${code}.</p><p id="msg" role="alert"></p><label class="field"><span>Your name</span><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(clean(read(localStorage, 'party-name')))}"></label>${button('enter', `Join ${code}`, `data-v="${code}"`)}${button('home', 'Start screen').replace('"b"', '"b plain"')}`); }
function wait() { const g = net.g, s = net.status; view('wait', `${HERO()}<h2>${!g ? `Looking for ${net.code}` : 'Dinner is being served'}</h2><p>${!g ? (Date.now() - net.since > 7000 ? 'No answer yet. Check the code, and ask whoever opened the kitchen to keep it open on their phone.' : 'One moment.') : s !== 'linked' ? 'Waiting for the phone that opened the kitchen.' : 'You join them for the next dinner.'}</p>${button('leave', 'Leave').replace('"b"', '"b plain"')}`); }
const crew = (g, more = () => '') => `<ul class="crew">${taken(g).map((s) => `<li style="--c:${COOKS[s]}">${cook(s)}<b>${esc(nameOf(s))}</b>${more(s)}</li>`).join('')}</ul>`;
const most = () => Math.min(7, ((read(localStorage, KEY + '-best') || {}).n || 0) + 1);
function lobby(g) {
  if (net.solo) return begin(g, [0, 1]); const n = taken(g).length, top = most();
  view('lobby', `<p class="lead">Your code</p><p class="big">${net.code}</p>${button('share', 'Send invite link').replace('"b"', '"b plain"')}${crew(g)}
    ${net.host ? `${top > 1 ? `<div class="nights"><button data-do="night" data-v="-1" aria-label="Earlier night" ${g.night < 2 ? 'disabled' : ''}>−</button><p>Start on <b>${NIGHTS[g.night - 1][0]}</b></p><button data-do="night" data-v="1" aria-label="Later night" ${g.night >= top ? 'disabled' : ''}>+</button></div>` : ''}${button('start', n < 2 ? 'Waiting for another cook' : `Open for dinner with ${n}`, n < 2 ? 'disabled' : '')}` : `<p class="lead">${esc(nameOf(0))} starts when everyone is here</p>`}
    <p class="small">Play in the same room or on a call. You have to hear each other.</p>`);
}
function intro(g) {
  L = null; const [day, title] = NIGHTS[g.night - 1], posts = S.plan.posts[S.me];
  view('intro', `<p class="lead">${g.week > 1 ? `Week ${g.week}, ` : ''}${day}</p><h2 class="huge">${title}</h2>
    <div class="posts">${posts.map((s) => `<div><canvas data-s="${s}"></canvas><p>You’re on <b>${STATIONS[s].name}</b></p></div>`).join('')}</div><p class="count" id="count"></p>`);
  postPictures();
}
function result(g) {
  const { res } = g, day = NIGHTS[g.night - 1][0], served = res.rows.reduce((a, r) => a + r[1], 0), lost = res.rows.reduce((a, r) => a + r[2], 0), tips = res.rows.reduce((a, r) => a + r[3], 0), rows = [...res.rows].sort((a, b) => b[5] - a[5]), burnt = [...res.rows].sort((a, b) => b[4] - a[4])[0], went = net.mine.go === g.k, n = taken(g).length, week = res.win && g.night === 7;
  const next = !res.win ? `Try ${day} again` : week ? `Start week ${g.week + 1}` : `On to ${NIGHTS[g.night][0]}`;
  const title = (seat) => seat === rows[0][0] && rows[0][5] ? 'Cook of the night' : seat === burnt[0] && burnt[4] > 1 ? 'Burnt the most' : '';
  view('done', `<p class="lead">${day}${g.week > 1 ? `, week ${g.week}` : ''}</p><h2 class="huge">${week ? 'You survived the week!' : res.win ? 'Dinner is served' : 'Dinner is ruined'}</h2><div class="stars" role="img" aria-label="${res.stars} of 3 stars">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < res.stars ? 'on' : ''}" style="--i:${i}"><path d="M12 1.500l3.200 7 7.600.800-5.700 5.100 1.600 7.500L12 18.100l-6.700 3.800 1.600-7.500L1.200 9.300l7.600-.800Z"/></svg>`).join('')}</div>
    <p class="pitch">${served} served, ${lost} walked out${res.hits ? `, ${res.hits} caught by the inspector` : ''}. ${res.win ? `$${tips} in tips, $${g.bank} this run.` : 'No tips tonight.'}</p>
    <ul class="rows">${rows.map(([s, ok, bad, , burn, made]) => `<li style="--c:${COOKS[s]}">${cook(s, res.win ? '' : 'sad')}<div><b>${esc(nameOf(s))}</b><em>${title(s)}</em><small>Cooked ${made}, served ${ok}${bad ? `, lost ${bad}` : ''}${burn ? `, burnt ${burn}` : ''}</small></div></li>`).join('')}</ul>
    ${n < 2 ? '<p class="lead">You need at least two cooks</p>' : button('next', went ? 'Starting' : next, went ? 'disabled' : '')}${button(net.solo ? 'leave' : 'room', net.solo ? 'Start screen' : 'The room').replace('"b"', '"b plain"')}`);
}

/* ---------- cards ---------- */
function sheet(kind, s) { const o = $('over'); o.dataset.kind = kind; if (html(o, `<div class="sheet">${s}</div>`) || o.hidden) { const was = o.hidden; o.hidden = false; if (was) { o.scrollTop = 0; o.focus({ preventScroll: true }); } } }
function close() { $('over').hidden = true; $('over').dataset.kind = ''; html($('over'), ''); if (net) changed(net); wake(); }
const ALL = '<a class="all" href="../">All games</a>';
const help = () => sheet('help', `<h2>How to play</h2>
  <h3>The goal</h3><p>You run one kitchen together. Get the orders out before people walk out. Lose too many tables and dinner is ruined for everyone. Get through Monday to Sunday.</p>
  <h3>Your orders</h3><p>The paper tickets at the top are yours, but the food on them is cooked on the other phones. Read them out loud: “I need a medium steak!” When everything has come, tap Serve.</p>
  <h3>Your station</h3><p>Below is your station. Listen for what the others need, cook it, put it on the counter, then tap the cook who asked for it. Food sent to the wrong cook lands on their counter, and they can pass it on.</p>
  <h3>The stations</h3>${STATIONS.map((s) => `<p><b>${s.name}:</b> ${s.how}.</p>`).join('')}
  <h3>Trouble</h3><p>From Wednesday on, things go wrong: a rat, a power cut, a fire, an inspector. Read the red bar and shout.</p>
  <h3>Tips</h3><p>Say your name with your order, so the cook knows who it’s for. Serving fast gives bigger tips. You can cook one thing while another is on the grill or in the oven.</p>${net && !net.solo && net.g?.stage === 'play' ? '' : '<p>Before each night you can try everything that’s new on your phone.</p>'}${button('close', 'Got it')}`);
const room = () => sheet('room', `<h2>Kitchen ${net.code}</h2>${net.g ? crew(net.g) : ''}${button('share', 'Send invite link')}${button('close', 'Back').replace('"b"', '"b plain"')}${button('leave', 'Leave the kitchen').replace('"b"', '"b plain"')}${ALL}`);

/* ---------- touch ---------- */
const DO = {
  ...DO_LESSON,
  open: () => named() && enter(newCode(), { host: true }), back: () => { const o = read(sessionStorage, KEY) || read(localStorage, KEY); if (o) enter(o.code, o); }, enter: (v) => named() && join(v), home: () => home(),
  solo: () => { net = new Solo({ night: 1 }); taught = new Set(); L = null; stayOn(); changed(net); }, start: () => { const g = net.g; if (net.host && g.stage === 'lobby' && taken(g).length > 1) begin(g, taken(g)); },
  night: (v) => { const g = net.g; if (net.host && g.stage === 'lobby') net.setGame({ ...g, night: Math.max(1, Math.min(most(), g.night + +v)) }); }, next: () => net.set({ go: net.g.k }), without: () => { const g = net.g, seats = g.seats.map((id, s) => g.cast.includes(s) && s !== mySeat() && !awake(s) ? null : id); for (const id of g.seats) if (id && !seats.includes(id)) net.others.delete(id); close(); without({ ...g, seats }); },
  leave, room, close, share: async (v, b) => { const url = location.origin + location.pathname + '#' + net.code, was = b.textContent; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; setTimeout(() => { b.textContent = was; }, 1800); } } catch {} },
  tab: (v) => { if (S.held.size) lift0(); S.tab = +v; S.paint = S.dirty = true; sound.tap(); }, pick: (v) => { S.pick = +v; S.dirty = true; sound.tap(); }, toss: () => { S.counter.splice(S.pick, 1); S.pick = 0; S.dirty = true; sound.bin(); keep(); },
  send: (v, b) => send(+v, b), serve: (v) => serve(+v), ask: (v) => { if (busy()) return; const [t, i] = v.split(':').map(Number), k = S.rail.list.find((x) => x.id === t); if (k && !S.rail.st[t].got.includes(i)) net.ask(k, i); },
  whack: (v, b) => { const o = S.trouble[v]; if (o.hit) return; o.taps++; sound.whack(); b.classList.remove('ouch'); b.offsetWidth; b.classList.add('ouch'); if (o.taps >= 3) { o.hit = true; ratOut(); say('Got it! It ran off'); } },
  spray: (v, b) => { S.fire++; sound.spray(); b.style.setProperty('--f', Math.max(.15, 1 - S.fire / TUNE.fire)); if (S.fire >= TUNE.fire) fix(S.fireId); },
  fuse: (v, b) => { if (+v !== S.fuse.next) { S.fuse.next = 1; for (const x of b.parentElement.children) x.classList.remove('up'); sound.wrong(); return; } b.classList.add('up'); sound.click(); if (++S.fuse.next > 4) fix(S.fuse.id); },
};
// in the kitchen everything answers to the first touch, elsewhere to a full tap
const quick = new Set(['tab', 'pick', 'toss', 'send', 'serve', 'ask', 'whack', 'spray', 'fuse']);
const act = (b) => { if (!b || b.disabled) return; if (quick.has(b.dataset.do) && !S) return; if (!['whack', 'spray', 'fuse'].includes(b.dataset.do) && quick.has(b.dataset.do) && busy() && b.dataset.do !== 'tab') return; DO[b.dataset.do]?.(b.dataset.v, b); wake(); };
const spotOf = (e) => { const r = $('view').getBoundingClientRect(); return [(e.clientX - r.left) / S.scale, (e.clientY - r.top) / S.scale]; };
function lift0() { S.held.clear(); for (const s of S.stations) s.let(); S.dirty = true; }
addEventListener('pointerdown', (e) => {
  const d = $('dark'); d.style.setProperty('--x', e.clientX + 'px'); d.style.setProperty('--y', e.clientY + 'px');
  if (!S || page !== 'game' || !$('over').hidden || e.target.closest('header')) return; wakeSound();
  if (S.freeze) { caught(); e.preventDefault(); return; }
  const b = e.target.closest('[data-do]'); if (b && quick.has(b.dataset.do)) { b.pressed = performance.now(); return act(b); }
  if (e.target.id !== 'view' || busy() || S.held.size) return; e.target.setPointerCapture?.(e.pointerId); S.held.set(e.pointerId, 1); station().press(...spotOf(e)); S.dirty = true; wake();
});
addEventListener('pointermove', (e) => { const d = $('dark'); if (!d.hidden) { d.style.setProperty('--x', e.clientX + 'px'); d.style.setProperty('--y', e.clientY + 'px'); } if (S?.held.has(e.pointerId) && !busy()) { station().move(...spotOf(e)); S.paint = true; } });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (!S?.held.has(e.pointerId)) return; S.held.delete(e.pointerId); station().let(); S.dirty = true; wake(); });
addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || (b.pressed && performance.now() - b.pressed < 800 && e.detail)) return; if (S?.freeze) return caught(); if (!quick.has(b.dataset.do)) { wakeSound(); sound.tap(); } act(b); });
$('done').onclick = () => { if (busy()) return; const s = station(), code = s.ready(); if (code !== null && kitchen.out(code)) { s.clear(); S.dirty = true; wake(); } };
$('bin').onclick = () => { if (busy()) return; station().clear(); sound.bin(); S.dirty = true; wake(); };
$('help').onclick = help; $('code').onclick = () => net && room(); $('hud').onclick = () => { if (net?.solo) sheet('room', `<h2>Practice</h2><p>Gus keeps cooking while you read this.</p>${button('close', 'Keep cooking')}${button('leave', 'Start screen').replace('"b"', '"b plain"')}`); else if (net) room(); };
const showMute = () => { $('waves').style.display = muted ? 'none' : ''; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { muted = !muted; try { localStorage.setItem('party-mute', muted ? '1' : '0'); } catch {} showMute(); if (muted) { sound.heat(0); sound.pour(false); } };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && ['help', 'room'].includes($('over').dataset.kind)) close(); });
addEventListener('contextmenu', (e) => { if (e.target.closest('#game')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S) { lift0(); sound.heat(0); } if (net?.host && !net.solo) changed(net); store(); } // the host says it's on hold before its goodbye goes out
  else { stayOn(); last = performance.now(); if (net) changed(net); wake(); } });
addEventListener('pagehide', store); addEventListener('blur', () => S && lift0());
new ResizeObserver(() => { fit(); wake(); }).observe($('stage'));
showMute(); document.fonts?.load('600 15px "Kitchen Text"').then(() => { if (S) { for (const s of S.stations) s.back = null; S.paint = true; } });
function arriveByLink() { const code = location.hash.slice(1).toUpperCase(), old = read(sessionStorage, KEY); if (net?.code === code && code) return; if (net) { net.end('left'); net = null; } if (old && good(old.code) && (!code || old.code === code) && Date.now() - old.at < KEEP) enter(old.code, old); else if (good(code) && window.ONLINE?.url) invited(code); else home(); }
addEventListener('hashchange', arriveByLink); arriveByLink();
