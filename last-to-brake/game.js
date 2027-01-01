import { spare, TUNE, DRIVERS, newSeed, makeRound, gapOf, planFor, free, carAt, luck } from './engine.js?v=963dc0b8';
import { sound } from './sound.js?v=23275ee8';
import { stage, size, shoot, moveBirds, spot, paint, cars, skids, floats, view, W, H, SEA, LANE } from './scene.js?v=3a5cb296';

const $ = (id) => document.getElementById(id), body = document.body, over = $('over'), board = scoreBoard('last-to-brake');
const COUNT = 2100; // three beats of 0.7 s before Go
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const metres = (m) => m < 10 ? m.toFixed(2) + ' m' : m.toFixed(1) + ' m';
const say = (words, ...small) => { const b = $('big'); b.className = ''; b.textContent = words || ''; for (const s of small) if (s) b.append(Object.assign(document.createElement('small'), { textContent: s })); };

/* ---------- the match, the same for one phone, two phones and the computer ---------- */
let mode = 'home'; // 'pair' on one phone, 'cpu', or 'net' on two phones
let phase = 'home', driver = null, me = 0, round = null, wins = [0, 0], horns = [1, 1], hornsBefore = [1, 1], armed = [false, false], run = [{}, {}];
let toldAt = 0, t0 = 0, countAt = 0, countShown = 0, clock = 0, best = null, brain = null, tEnd = 0, homeT = 0, matchDone = false;
const names = () => mode === 'net' ? (me ? ['They', 'You'] : ['You', 'They']) : mode === 'cpu' ? ['You', driver.name] : ['Red', 'Blue'];
const wins_ = (i) => `${names()[i]} ${mode === 'pair' || (mode === 'cpu' && i) ? 'wins' : 'win'}`;
const mine = (i) => mode === 'pair' || i === me; // a car driven by someone on this phone
function paintHud() {
  names().forEach((n, i) => {
    text($('n' + i), n === 'They' ? 'Them' : n);
    $('p' + i).innerHTML = Array.from({ length: TUNE.wins }, (_, k) => `<i class="${k < wins[i] ? 'on' : ''}"></i>`).join('');
    $('p' + i).setAttribute('role', 'img'); $('p' + i).setAttribute('aria-label', `${wins[i]} of ${TUNE.wins} rounds`);
    $('h' + i).classList.toggle('used', !horns[i]); text($('h' + i), horns[i] ? 'Honk' : 'Honk used');
  });
  body.classList.toggle('solo', mode !== 'pair'); body.classList.toggle('guest', mode === 'net' && me === 1);
}
function padText() {
  for (const i of [0, 1]) {
    const b = $('b' + i), braked = phase === 'run' && run[i].tb != null;
    b.classList.toggle('down', armed[i] && !braked); b.classList.toggle('off', braked);
    text(b.firstElementChild, phase === 'run' ? (braked ? 'Braking' : 'Let go to brake') : armed[i] ? 'Keep holding' : 'Hold to drive');
    text(b.lastElementChild, mode === 'pair' ? (i ? 'Key L, honk with K' : 'Key A, honk with S') : 'Space bar, honk with S');
  }
}
function askHold() {
  if (phase !== 'wait') return;
  const head = 'Round ' + round.n;
  if (mode === 'net') { const they = holding(other(link.role)); say(head, armed[me] ? 'Waiting for them to hold' : they ? 'They’re ready. Hold to start' : 'Both hold to start', round.tip); }
  else if (mode === 'cpu') say(head, 'Hold the red pad to start', round.tip);
  else say(head, armed[0] ? 'Waiting for Blue' : armed[1] ? 'Waiting for Red' : 'Both hold your pads to start', round.tip);
}
function goHome() {
  mode = phase = 'home'; matchDone = false; armed = [false, false]; body.className = 'home'; say(''); hideTags(); sound.stop(); shut(); $('wait').hidden = true;
  const r = makeRound(1, newSeed()); stage({ ...r, edge: 640, hints: [100, 190, 300, 390].map((d) => ({ kind: 'sheep', d })) }); homeT = 0; showRecord(); wake();
}
async function showRecord() { let top = null; try { [top] = await board.top(); } catch {} text($('record'), top ? `Closest stop: ${metres((100000 - top.score) / 1000)} by ${top.name}` : 'There’s a cliff somewhere in the fog'); }
function newMatch(how, who = null) { mode = how; driver = who; me = 0; wins = [0, 0]; horns = [1, 1]; best = null; matchDone = false; shut(); body.className = 'play'; ready(1, newSeed()); }
function ready(n, seed) {
  round = makeRound(n, seed); stage(round); phase = 'wait'; body.classList.remove('shown'); armed = [false, false]; run = [{}, {}]; hornsBefore = [...horns]; clock = t0 = 0;
  sound.stop(); hideTags(); paintHud(); padText(); askHold(); wake();
}
function startCount(at) { phase = 'count'; countAt = at; countShown = 0; sound.start(); padText(); wake(); }
function press(i) {
  if (phase === 'home' || armed[i] || !mine(i) || (mode === 'cpu' && i)) return;
  if (phase === 'done' && matchDone) return;
  armed[i] = true;
  const all = () => mode === 'pair' ? armed[0] && armed[1] : armed[me];
  if (mode === 'net') pressNet();
  else {
    if (phase === 'done' && all()) { const keep = [...armed]; ready(round.n + 1, newSeed()); armed = keep; }
    if (phase === 'wait' && all()) startCount(performance.now());
  }
  padText(); askHold(); wake();
}
function release(i, ts) {
  if (!armed[i]) return;
  armed[i] = false; const at = Math.min(ts || Infinity, performance.now());
  if (phase === 'count' && at >= countAt + COUNT) begin();
  if (phase === 'count') {
    phase = 'wait'; sound.stop(); if (mode === 'net') setHold(false);
    say('Too soon', mode === 'pair' ? `${names()[i]} let go before Go. Both hold again` : 'Hold until after Go');
  } else if (phase === 'wait') { if (mode === 'net') setHold(false); askHold(); }
  else if (phase === 'run' && run[i].tb == null && !run[i].fell) brake(i, Math.max(0, (at - t0) / 1000));
  padText();
}
function brake(i, t) {
  const r = run[i]; r.tb = t;
  const s = free(round.v, t); r.from = s.d; sound.skid(Math.max(.15, s.v / TUNE.brake));
  if (mode === 'net' && i === me) link.set('tb-' + link.role, [netT0, t]);
  if (mode === 'cpu' && !i && run[1].tb == null && Math.random() < .9) brain.tb = Math.min(brain.tb, t + driver.react * luck(.8, 1.5));
  padText();
}
function honk(i) {
  if (phase !== 'run' || !horns[i] || run[i].tb != null || run[i].fell) return;
  horns[i] = 0; run[i].fake = clock + .5; sound.horn(i); paintHud();
  if (mode === 'net' && i === me) link.set('honk-' + link.role, [link.get('g').m, netT0]);
  if (mode === 'cpu' && !i && run[1].tb == null && free(round.v, clock).d > round.edge * .45 && Math.random() < driver.scare) brain.tb = Math.min(brain.tb, clock + driver.react * luck(.8, 1.3));
}
function begin() {
  phase = 'run'; toldAt = 0; t0 = countAt + COUNT; clock = 0; run = [{}, {}];
  if (mode === 'cpu') { const tb = planFor(round, driver); brain = { tb, honk: horns[1] && Math.random() < .4 ? tb * luck(.45, .85) : Infinity }; }
  sound.beep(true); say('Go!'); padText();
  const at = round; setTimeout(() => { if (phase === 'run' && round === at && $('big').textContent === 'Go!') say(''); }, 700);
}
/* a round that can't go on starts again from the line, with a new cliff */
function abort() {
  if (phase !== 'count' && phase !== 'run') return;
  if (mode === 'net') { if (run[me].tb != null || run[me].fell) return; armed[me] = false; phase = 'wait'; sound.stop(); setHold(false); askHold(); padText(); return; }
  horns = [...hornsBefore]; ready(round.n, newSeed());
}

/* ---------- every frame ---------- */
const stopped = (r) => r.end != null;
function drive(i, dt, now) {
  const g = cars[i], r = run[i], was = r.d || 0, theirs = mode === 'net' && i !== me;
  if (!r.fell) {
    const s = carAt(round.v, clock, r.tb); r.v = s.v;
    if (theirs && r.tb != null && r.err === undefined) r.err = was ? was - s.d : 0; // their brake arrives a moment late, so the car eases to where it really is
    if (r.err) r.err *= Math.exp(-dt * 7);
    if (s.d >= round.edge) {
      if (theirs && r.tb == null && !r.never) { r.d = round.edge - .1; r.v = 0; } // over the edge, unless word of a brake is still on its way
      else { r.d = round.edge; r.fell = true; r.vy = r.y = r.pitch = 0; r.v = Math.max(s.v, 3.5); sound.fall(); if (mode === 'net' && !theirs && r.tb == null) link.set('tb-' + link.role, [netT0, -1]); }
    } else {
      r.d = s.d + (r.err || 0);
      if (r.tb != null && s.v <= 1e-4 && !stopped(r)) { r.end = clock; r.gap = gapOf(round, r.tb); }
    }
  } else if (!r.sunk) {
    r.d += r.v * dt; r.pitch += dt * (r.d - round.edge > 1 ? 1.5 : .5);
    if (r.d - round.edge > 1.9) { r.vy += 17 * dt; r.y -= r.vy * dt; }
    if (r.y < SEA - 1) { r.sunk = true; r.end = clock; g.visible = false; floats[i].visible = true; floats[i].position.set(LANE[i] * 1.5, SEA + .1, -(round.edge + 6 + i * 1.5)); sound.splash(); }
  }
  g.position.set(LANE[i], r.y || 0, -r.d); g.rotation.x = -(r.pitch || 0); g.shade.visible = g.pool.visible = !r.fell;
  const fake = r.fake > clock; g.lamp.color.set(r.tb != null || fake ? 0xff2a14 : 0x5c0f0a);
  const dip = r.fell ? 0 : (r.tb != null && r.v > .5) || fake ? -.05 : clock < TUNE.ramp && !stopped(r) ? .035 : 0; g.tilt.rotation.x += (dip - g.tilt.rotation.x) * Math.min(1, dt * 12);
  if (r.tb == null) g.wheels.forEach((w) => { w.rotation.x -= (r.d - was) / .34; });
  else { const to = Math.min(r.d, round.edge - .2) - 3.1, len = to - (r.from - 3.1), s = skids[i]; s.visible = len > .1; if (s.visible) { s.position.set(LANE[i], 0, -to); s.scale.z = len; } }
  sound.rev(i, r.fell ? 0 : r.v, r.tb == null && !r.fell);
}
/* in the first two rounds the game says what each hint means as it comes up */
const MEANS = { sign: ['Warning sign', 'The edge is coming'], rail: ['Broken rail', 'Getting close'], gravel: ['Loose gravel', 'Very close now'], cracks: ['Brake!', 'Cracks mean the edge is right there'] };
function teach(front) {
  if (round.n > 2 || !run.some((r, i) => mine(i) && !(mode === 'cpu' && i) && r.tb == null && !r.fell)) { if (toldAt) { toldAt = 0; say(''); } return; }
  for (const h of round.hints) if (!h.told && MEANS[h.kind] && front > h.d - round.v * (h.kind === 'cracks' ? .45 : .9)) { h.told = true; toldAt = clock; say(...MEANS[h.kind]); $('big').className = h.kind === 'cracks' ? 'now' : ''; if (h.kind === 'cracks') sound.beep(true); else sound.beep(); }
}
function tick(now, dt) { // returns whether anything still moves
  if (phase === 'home') {
    homeT += dt; const d = 40 + (homeT * 24) % 480;
    cars.forEach((g, i) => { g.position.z = -(d + (i ? Math.sin(homeT * .7) * .9 : 0)); g.wheels.forEach((w) => { w.rotation.x -= 24 * dt / .34; }); g.tilt.position.y = Math.sin(homeT * 23 + i) * .008; });
    shoot(d, dt); return true;
  }
  if (phase === 'count') { const k = Math.floor((now - countAt) / 700); if (k >= 3) begin(); else if (k + 1 !== countShown) { countShown = k + 1; if (k < 0) say('Ready'); else { say(3 - k); sound.beep(); } } }
  if (phase === 'run') clock = Math.max(0, (now - t0) / 1000);
  if (phase === 'run' && mode === 'cpu') { if (run[1].tb == null && !run[1].fell && clock >= brain.tb) brake(1, brain.tb); if (clock >= brain.honk) { brain.honk = Infinity; honk(1); } }
  if (phase === 'run' || phase === 'settle') { clock = Math.max(0, (now - t0) / 1000); drive(0, dt, now); drive(1, dt, now); }
  const front = Math.max(...run.map((r) => r.fell ? round.edge - 2 : r.d || 0));
  if (phase === 'run' && run.every(stopped)) { phase = 'settle'; tEnd = now; sound.stop(); padText(); }
  if (phase === 'settle' && now - tEnd > 550) finish();
  const s = now / 1000;
  floats.forEach((f, i) => { if (!f.visible) return; f.position.y = SEA + .15 + Math.sin(s * 2 + i) * .18; f.arms.forEach((a, k) => { a.rotation.z = (k ? -1 : 1) * (.5 + Math.sin(s * 9) * .35); }); f.foam.scale.setScalar(1.3 + (s * .8 % 1) * 2.2); });
  if (phase === 'run') teach(front);
  moveBirds(front, dt, phase === 'run');
  const gaps = run.filter((r) => r.gap != null).map((r) => r.gap + 3);
  shoot(front, dt, Math.min(60, Math.max(9, ...gaps)), run.some((r) => r.fell));
  if (phase === 'done') { if (view.mix > .75) tags(); if (view.mix >= 1 && !floats.some((f) => f.visible)) return false; }
  return phase !== 'wait';
}
// -1 when nobody wins: both went over
const winnerOf = (a, b) => a == null && b == null ? -1 : a == null ? 1 : b == null ? 0 : a <= b ? 0 : 1;
function finish() {
  phase = 'done'; body.classList.add('shown'); view.mode = 'reveal'; armed = [false, false];
  const gaps = run.map((r) => r.gap ?? null), w = winnerOf(...gaps), n = names(), at = round;
  gaps.forEach((gap, i) => { if (gap != null && (mode === 'pair' || i === me) && (!best || gap < best.gap)) best = { gap, i }; });
  if (w >= 0) wins[w]++;
  matchDone = Math.max(...wins) >= TUNE.wins;
  if (mode === 'net' && link.role === 'host') advance();
  setTimeout(() => {
    if (phase !== 'done' || round !== at) return;
    const why = w < 0 ? 'No point for anyone' : gaps[1 - w] == null ? `${n[1 - w]} went over the edge` : `${metres(Math.abs(gaps[0] - gaps[1]))} closer to the edge`;
    say(w < 0 ? 'Both went over!' : `${wins_(w)} the round`, matchDone ? why : `${why}. ${mode === 'cpu' ? 'Hold' : 'Both hold'} for the next round`);
    if (w >= 0) sound.win(); paintHud(); padText();
  }, 900);
  if (matchDone) setTimeout(() => { if (phase === 'done' && round === at) endCard(); }, 4200);
  padText();
}
function hideTags() { $('tag0').hidden = $('tag1').hidden = true; }
// what to do better next time
function timing(r) { if (r.tb == null) return 'Never braked'; const s = spare(round, r.tb); return Math.abs(s) < .05 ? 'Perfect timing' : `${Math.abs(s).toFixed(1)} s too ${s > 0 ? 'early' : 'late'}`; }
function tags() {
  const top = $('score').getBoundingClientRect().bottom + 6;
  const pos = run.map((r, i) => r.fell ? spot(floats[i].position.x, SEA + 2.4, floats[i].position.z) : spot(LANE[i], 2.1, -(r.d - 1.5)));
  const high = $('tag0').offsetHeight || 62; for (const q of pos) q.y = Math.max(q.y, top + high);
  run.forEach((r, i) => {
    const t = $('tag' + i); if (t.hidden) { t.hidden = false; t.innerHTML = '<span></span><b></b><i></i>'; t.firstChild.textContent = $('n' + i).textContent; t.children[1].textContent = r.fell ? 'Splash!' : metres(r.gap); t.lastChild.textContent = timing(r); }
    const w = t.offsetWidth, h = t.offsetHeight, o = 1 - i; let x = pos[i].x - w / 2; const y = pos[i].y - h;
    if (Math.abs(pos[i].x - pos[o].x) < w + 10 && Math.abs(pos[i].y - pos[o].y) < h + 4) x = (pos[0].x + pos[1].x) / 2 + (pos[i].x > pos[o].x ? 5 : -w - 5);
    t.style.transform = `translate(${Math.max(6, Math.min(W - w - 6, x))}px,${Math.max(top, Math.min(H - h - 6, y))}px)`;
  });
}

/* ---------- two phones. `g` is the match: which round, its road, when it starts, who won how many.
   Each phone drives its own car and sends the exact moment it braked, so both work out the same result ---------- */
const KEY = 'last-to-brake', KEEP = 2 * 3600e3;
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const good = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));
const clean = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const other = (role) => role === 'host' ? 'guest' : 'host';
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b, U32 = 4294967295, moment = (v) => whole(v, 0, 1e14);
const valid = (key, v) => {
  if (key === 'g') return !!v && typeof v === 'object' && whole(v.m, 1, 1e6) && whole(v.k, 1, 1e6) && whole(v.n, 1, 999) && whole(v.seed, 0, U32) && moment(v.t0) && whole(v.h0, 0, U32) && whole(v.h1, 0, U32) && whole(v.w0, 0, TUNE.wins) && whole(v.w1, 0, TUNE.wins);
  if (/^hold-(host|guest)$/.test(key)) return Array.isArray(v) && v.length === 2 && whole(v[0], 0, 1e6) && whole(v[1], 0, U32);
  if (/^tb-(host|guest)$/.test(key)) return Array.isArray(v) && v.length === 2 && moment(v[0]) && Number.isFinite(v[1]) && v[1] >= -1 && v[1] < 100;
  if (/^honk-(host|guest)$/.test(key)) return Array.isArray(v) && v.length === 2 && whole(v[0], 1, 1e6) && moment(v[1]);
  return /^again-(host|guest)$/.test(key) && whole(v, 0, 1e6);
};
const ROLES = ['host', 'guest'];
let link = null, netT0 = 0, curM = 0, curK = 0, saved = '', lock = null;
const fresh = (m, k) => ({ m, k, n: 1, seed: newSeed(), t0: 0, h0: 0, h1: 0, w0: 0, w1: 0 });
const holding = (role) => { const g = link.get('g'), h = link.get('hold-' + role); return h && g && h[0] === g.k ? h[1] : 0; };
const brakeOf = (role, at) => { const b = link.get('tb-' + role); return b && b[0] === at ? b[1] : null; };
const isOver = (g) => Math.max(g.w0, g.w1) >= TUNE.wins;
function setHold(on) { const g = link.get('g'), was = link.get('hold-' + link.role); if (!g || (!on && !was?.[1])) return; link.set('hold-' + link.role, [g.k, on ? newSeed() || 1 : 0]); }
function enter({ code, role, id = newId(), peer = null, state = {} }) {
  const safe = {}; for (const [k, e] of Object.entries(state)) if (Array.isArray(e) && valid(k, e[0])) safe[k] = e;
  mode = 'net'; saved = ''; curM = curK = netT0 = 0;
  link = new Link({ code, role, id, peer, state: safe, valid }); link.onchange = sync;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  write(sessionStorage, KEY, { code, role, id, peer, state: safe, at: Date.now() });
  setHold(false); awake(); sync(link);
}
function leave(note = '') { link = null; lock?.release().catch(() => {}); lock = null; write(sessionStorage, KEY, null); goHome(); if (note) phonesCard(note); }
const WORDS = {
  connecting: () => 'Connecting…',
  waiting: (l) => l.role === 'host' ? 'Waiting for the other phone' : `Looking for ${l.code}. Check the code, and ask the other player to keep the game open.`,
  away: () => 'The other phone is locked or in another app.',
  lost: () => 'Lost the other phone. Waiting for it to come back.',
  left: () => 'The other player left the game.',
};
function advance() { // the first phone counts the round and sets up the next one
  const g = link.get('g'); if (!g.t0 || g.t0 !== (phase === 'wait' ? g.t0 : netT0)) return;
  const r = makeRound(g.n, g.seed), w = winnerOf(...ROLES.map((role) => { const b = brakeOf(role, g.t0); return b == null || b < 0 ? null : gapOf(r, b); }));
  const next = { ...g, k: g.k + 1, n: g.n + 1, seed: newSeed(), t0: 0, h0: 0, h1: 0 }; if (w >= 0) next['w' + w]++;
  link.set('g', next);
}
function lead(g) {
  if (isOver(g)) { if (ROLES.every((r) => link.get('again-' + r) === g.m)) link.set('g', fresh(g.m + 1, g.k + 1)); return; }
  const h = ROLES.map(holding), braked = ROLES.map((r) => brakeOf(r, g.t0) != null);
  if (!g.t0) { if (h[0] && h[1] && link.status === 'linked') link.set('g', { ...g, t0: Math.round(link.now()) + COUNT + 400, h0: h[0], h1: h[1] }); return; }
  if (braked[0] && braked[1]) { if (phase === 'wait') advance(); return; }
  if ((h[0] !== g.h0 && !braked[0]) || (h[1] !== g.h1 && !braked[1])) link.set('g', { ...g, seed: newSeed(), t0: 0, h0: 0, h1: 0 }); // someone let go too soon or went away
}
function adopt(g, why) { // show the round that the shared match says is next
  const early = phase === 'count' && why; curK = g.k; wins = [g.w0, g.w1]; horns = ROLES.map((r) => link.get('honk-' + r)?.[0] === g.m ? 0 : 1); netT0 = 0;
  ready(g.n, g.seed); if (holding(link.role)) setHold(false); // a thumb still down from before has to come up first
  if (early) say('Too soon', 'They let go before Go. Both hold again');
}
let busy = false, again = false;
function sync(l) { // setting something in here calls back at once, so take turns
  if (l !== link) return;
  if (busy) { again = true; return; }
  busy = true; try { do { again = false; look(l); } while (again && l === link); } finally { busy = false; }
}
function look(l) {
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has two players.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  if (l.role === 'host' && l.status === 'linked' && !l.get('g')) l.set('g', fresh(1, 1));
  let g = l.get('g');
  if (!l.peer || !g) { if (phase !== 'home') { link = null; goHome(); link = l; mode = 'net'; curM = 0; } return inviteCard(); }
  if (l.role === 'host') { lead(g); g = l.get('g'); }
  if (g.m !== curM) {
    curM = g.m; me = l.role === 'host' ? 0 : 1; best = null; matchDone = false; shut(); body.className = 'play'; adopt(g);
    if (isOver(g)) { matchDone = true; phase = 'done'; endCard(); }
  }
  const live = phase === 'count' || phase === 'run' || phase === 'settle';
  if (g.k === curK) {
    if (live && !g.t0) adopt(g, true);
    else if (phase === 'wait') {
      if (round.seed !== g.seed) { const msg = $('big').cloneNode(true); adopt(g); if (/soon/.test(msg.textContent)) $('big').replaceChildren(...msg.childNodes); }
      else if (g.t0 && armed[me] && l.get('hold-' + l.role)?.[1] === g['h' + me]) { netT0 = g.t0; startCount(g.t0 - (l.now() - performance.now()) - COUNT); }
      else { if (!armed[me] && holding(l.role)) setHold(false); if (!/soon/.test($('big').textContent)) askHold(); }
    }
  } else if (phase === 'wait' || phase === 'count' || (phase === 'done' && armed[me] && !matchDone)) { const held = armed[me]; adopt(g); if (held) { armed[me] = true; setHold(true); padText(); askHold(); } }
  if (phase === 'run' || phase === 'settle') {
    const o = 1 - me, r = run[o], b = brakeOf(ROLES[o], netT0), h = l.get('honk-' + ROLES[o]);
    if (b != null && r.tb == null && !r.never) { if (b < 0) r.never = true; else brake(o, b); }
    if (h && h[0] === g.m && h[1] === netT0 && horns[o]) { horns[o] = 0; r.fake = clock + .5; sound.horn(o); paintHud(); }
  }
  const trouble = l.status !== 'linked' ? (WORDS[l.status] || WORDS.connecting)(l) : ''; $('wait').hidden = !trouble; text($('waitword'), trouble);
  if ($('foot')) text($('foot'), trouble ? '' : l.get('again-' + l.role) === g.m ? 'Waiting for the other player' : l.get('again-' + other(l.role)) === g.m ? 'The other player wants a rematch' : '');
  const now = JSON.stringify([l.peer, l.state]);
  if (now !== saved) { saved = now; const game = { code: l.code, role: l.role, id: l.id, peer: l.peer, state: l.state, at: Date.now() }; write(sessionStorage, KEY, game); write(localStorage, KEY, game); }
  wake();
}
function pressNet() { const g = link.get('g'); if (phase === 'done' && g && g.k !== curK) { adopt(g); armed[me] = true; } if (phase === 'wait') setHold(true); }
async function awake() { try { if (link && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- loop: nothing is drawn while nothing moves ---------- */
let raf = 0, last = 0;
function loop(now) {
  raf = 0;
  if (phase === 'home' ? now - last < 30 : now - last < 7) { raf = requestAnimationFrame(loop); return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const more = tick(now, dt); paint();
  if (more && !document.hidden && (over.hidden || (phase !== 'home' && phase !== 'done'))) raf = requestAnimationFrame(loop);
}
function wake() { if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(loop); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) abort(); else { awake(); wake(); } });
addEventListener('resize', () => { size(); wake(); });

/* ---------- cards ---------- */
let card = '', opened = 0;
function panel(name, html) { card = name; opened = performance.now(); over.innerHTML = `<div class="panel">${html}</div>`; over.hidden = false; over.scrollTop = 0; over.focus({ preventScroll: true }); }
function shut() { card = ''; over.hidden = true; over.innerHTML = ''; }
function closeCard() { shut(); if (phase === 'done' && matchDone) return endCard(); if (link && phase === 'home') return sync(link); wake(); }
const quit = () => link ? link.end('left') : goHome();
function phonesCard(note = '') {
  const old = read(localStorage, KEY), back = old && good(old.code) && Date.now() - old.at < KEEP;
  panel('phones', `<h2>Two phones</h2><p>Each of you drives on your own phone. One starts and reads out the code, the other joins.</p>
    <button id="host" class="main">Start and get a code</button>
    <form id="join"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Got a code?" aria-label="Code, 4 letters"><button>Join</button></form>
    <p id="msg" class="note bad" role="alert"></p>${back ? `<button id="resume">Go back to game ${old.code}</button>` : ''}<button id="shut">Back</button>`);
  $('msg').textContent = note;
  $('host').onclick = () => { sound.wake(); enter({ code: newCode(), role: 'host' }); };
  $('join').onsubmit = (e) => { e.preventDefault(); sound.wake(); const code = clean($('code').value); if (!good(code)) { $('msg').textContent = 'That isn’t a code. Codes are 4 letters, with no vowels and no Y.'; return; } join(code); };
  if (back) $('resume').onclick = () => enter(old);
  $('shut').onclick = closeCard;
}
function join(code) { const old = read(localStorage, KEY); enter(old?.code === code && old.role === 'guest' ? old : { code, role: 'guest' }); }
function inviteCard() {
  if (card === 'help' || card === 'board') return;
  const host = link.role === 'host', name = 'invite' + link.code;
  if (card !== name) {
    panel(name, host ? `<p>Your code</p><div class="num" id="shown">${link.code}</div><p id="state" role="status"></p><p class="note">Read it out to the other player, or send a link that joins by itself.</p><button id="share" class="main">Send invite link</button><button id="cancel">Cancel</button>` : '<h2>Joining</h2><p id="state" role="status"></p><button id="cancel">Cancel</button>');
    $('cancel').onclick = quit;
    if (host) $('share').onclick = async () => {
      const url = location.origin + location.pathname + '#' + link.code, tell = (w) => { if ($('share')) { $('share').textContent = w; setTimeout(() => { if ($('share')) $('share').textContent = 'Send invite link'; }, 2000); } };
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} } else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
    };
  }
  text($('state'), (WORDS[link.status] || (() => 'Linked'))(link));
}
function endCard() {
  const w = wins[0] > wins[1] ? 0 : 1;
  panel('end', `<h2 class="${w ? 'blue' : 'red'}">${wins_(w)} the match, ${wins[w]} to ${wins[1 - w]}</h2>
    ${best ? `<p>${mode !== 'pair' ? 'Your' : best.i ? 'Blue’s' : 'Red’s'} closest stop</p><div class="num">${metres(best.gap)}</div>
    ${best.saved ? '<p class="note">Saved to the closest stops.</p>' : '<form id="save"><input id="name" maxlength="16" placeholder="Name" aria-label="Name for the leaderboard" autocomplete="off" enterkeyhint="done"><button>Save</button></form><p class="note" id="msg"></p>'}` : '<p>No stop to save this time. Every try went over the edge.</p>'}
    <button id="again" class="main">Rematch</button>${mode === 'net' ? '<p class="note" id="foot" role="status"></p>' : ''}<div class="row"><button id="tostart">${mode === 'net' ? 'Leave' : 'Start screen'}</button>${ALL_GAMES}</div>`);
  $('again').onclick = () => { if (performance.now() - opened < 400) return; if (mode !== 'net') return newMatch(mode, driver); $('again').disabled = true; link.set('again-' + link.role, link.get('g').m); };
  if (mode === 'net') $('again').disabled = link.get('again-' + link.role) === link.get('g').m;
  $('tostart').onclick = quit;
  if ($('save')) {
    $('name').value = board.name;
    $('save').onsubmit = async (e) => {
      e.preventDefault(); const name = board.clean($('name').value), m = $('msg'), b = e.target.querySelector('button'), stop = best; if (!name) { m.textContent = 'Type a name first.'; return; }
      b.disabled = true; m.className = 'note'; m.textContent = 'Saving';
      try { await board.post(name, 100000 - Math.round(stop.gap * 1000)); stop.saved = true; if (card === 'end' && m.isConnected) { e.target.remove(); m.textContent = 'Saved to the closest stops.'; } } catch { b.disabled = false; m.className = 'note bad'; m.textContent = 'That didn’t save. Try again.'; }
    };
  }
  if (link) sync(link);
}
async function boardCard() {
  abort(); panel('board', '<h2>Closest stops</h2><p class="note" id="msg">Loading</p><ol id="rows"></ol><button id="shut" class="main">Back</button>'); $('shut').onclick = closeCard;
  try {
    const rows = await board.top(); if (!$('rows')) return;
    $('msg').textContent = rows.length ? 'Meters left before the edge' + (board.online ? '' : ', saved on this phone for now') : 'No stops saved yet. Finish a match to save yours.';
    rows.forEach((r, i) => { const li = document.createElement('li'); [i + 1, r.name, metres((100000 - r.score) / 1000)].forEach((t) => li.append(Object.assign(document.createElement('span'), { textContent: t }))); $('rows').append(li); });
  } catch { if ($('msg')) $('msg').textContent = 'The list can’t be reached right now.'; }
}
function helpCard() {
  abort(); panel('help', `<h2>How to play</h2><div class="how">
    <p><b>The goal</b>A cliff is hidden in the fog, in a new place every round. Stop closer to the edge than the other car. Go over and you lose the round. First to ${TUNE.wins} rounds wins.</p>
    <p><b>Controls</b>Hold your pad to drive. Let go to brake, and there is no second try. On a keyboard, hold the space bar. With two players on one keyboard, Red holds A and Blue holds L.</p>
    <p><b>Honk</b>Once per match you can honk with another finger. Your brake lights flash as if you had seen the edge, so the other player may panic and brake. On a keyboard it’s S, or K for Blue.</p>
    <p><b>When to brake</b>The road falls apart toward the edge, always in this order: a warning sign, a broken rail, loose gravel, then cracks. If you brake as the cracks reach your car, you stop just short. Wait a moment longer to get closer, if you dare.</p>
    <p><b>It gets harder</b>In the first two rounds the game tells you what each hint means. From round 4 some hints can be missing, and from round 5 one can be a false alarm. Gulls fly up somewhere near the edge too. Sheep mean nothing.</p>
    <p><b>Learn from each round</b>When the fog clears, you see how many seconds too early or too late you braked. The cars get faster every round, so they need more room to stop.</p>
    <p><b>Two phones</b>Pick Two phones and share the code. You both see the same road, and each of you drives your own car.</p>
    </div><div class="row"><button id="shut" class="main">Got it</button>${phase === 'home' ? '' : `<button id="quit">${link ? 'Leave this game' : 'Start screen'}</button>`}</div>`);
  $('shut').onclick = closeCard; if ($('quit')) $('quit').onclick = quit;
}
$('phones').onclick = () => { sound.wake(); phonesCard(); };
$('pair').onclick = () => { sound.wake(); newMatch('pair'); };
$('cpu').onclick = () => {
  sound.wake(); panel('drivers', `<h2>Pick a driver to beat</h2>${DRIVERS.map((d, i) => `<button class="driver" data-i="${i}">${d.name}<small>${d.says}</small></button>`).join('')}<button id="shut">Back</button>`);
  $('shut').onclick = closeCard; over.querySelectorAll('.driver').forEach((b) => { b.onclick = () => newMatch('cpu', DRIVERS[b.dataset.i]); });
};
$('scores').onclick = boardCard; $('help').onclick = () => card === 'help' ? closeCard() : helpCard(); $('waitleave').onclick = quit;
const paintMute = () => { $('waves').style.display = sound.off ? 'none' : ''; $('mute').setAttribute('aria-label', sound.off ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { sound.wake(); sound.toggle(); paintMute(); }; paintMute();

/* ---------- thumbs and keys ---------- */
for (const i of [0, 1]) {
  const pad = $('b' + i); let finger = null;
  pad.addEventListener('pointerdown', (e) => { if (finger != null || e.button > 0) return; finger = e.pointerId; try { pad.setPointerCapture(finger); } catch {} sound.wake(); press(i); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, (e) => { if (e.pointerId !== finger) return; finger = null; release(i, e.timeStamp); sound.wake(); });
  $('h' + i).addEventListener('pointerdown', () => { sound.wake(); honk(i); });
}
addEventListener('contextmenu', (e) => { if (e.target.closest('#pads,#view')) e.preventDefault(); });
const padKey = (e) => mode === 'pair' ? { KeyA: 0, KeyL: 1 }[e.code] : { Space: me, KeyA: me, KeyL: me }[e.code];
const hornKey = (e) => mode === 'pair' ? { KeyS: 0, KeyK: 1 }[e.code] : { KeyS: me, KeyK: me }[e.code];
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !over.hidden) return $('shut')?.click();
  if (!over.hidden || phase === 'home' || e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT') return;
  const p = padKey(e), h = hornKey(e); if (p === undefined && h === undefined) return;
  e.preventDefault(); if (e.repeat) return; sound.wake(); if (p !== undefined) press(p); else honk(h);
});
addEventListener('keyup', (e) => { const p = padKey(e); if (p === undefined || phase === 'home') return; if (over.hidden) e.preventDefault(); release(p, e.timeStamp); });
addEventListener('blur', () => { if (phase === 'run' || phase === 'count') abort(); else for (const i of [0, 1]) release(i); });

function open() { // an invite link joins at once, and a page that reloaded goes on where it was
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); } else if (!link && old && good(old.code)) enter(old);
}
addEventListener('hashchange', open);
size(); goHome(); open();
