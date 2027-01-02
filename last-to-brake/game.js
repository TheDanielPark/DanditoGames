import { spare, TUNE, DRIVERS, newSeed, makeRound, gapOf, planFor, timeFor, BOTS, botPlan, free, carAt, luck } from './engine.js?v=6e239d4a';
import { sound } from './sound.js?v=b4b21589';
import { stage, size, shoot, moveBirds, spot, paint, cars, skids, floats, view, W, H, SEA, LANE } from './scene.js?v=60523c4d';

const $ = (id) => document.getElementById(id), body = document.body, over = $('over'), board = scoreBoard('last-to-brake');
const COUNT = 2100; // three beats of 0.7 s before Go
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const metres = (m) => m < 10 ? m.toFixed(2) + ' m' : m.toFixed(1) + ' m';
const say = (words, ...small) => { const b = $('big'); b.className = ''; b.textContent = words || ''; for (const s of small) if (s) b.append(Object.assign(document.createElement('small'), { textContent: s })); };

/* ---------- the match, the same for one phone, two phones and the computer ---------- */
let mode = 'home'; // 'pair' on one phone, 'cpu', or 'net' on two phones
const WHO = ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Pink'];
let slots = [0, 1], seatIds = []; // the color of each car on the road, and on two or more phones the id of who drives it
let phase = 'home', driver = null, me = 0, round = null, wins = [0, 0], horns = [1, 1], hornsBefore = [1, 1], armed = [false, false], run = [{}, {}];
let toldAt = 0, t0 = 0, countAt = 0, countShown = 0, clock = 0, best = null, brains = [], tEnd = 0, homeT = 0, matchDone = false;
const names = () => mode === 'cpu' ? ['You', driver.name] : slots.map((s, i) => mode === 'net' ? (i === me ? 'You' : nameOf(seatIds[i], s)) : WHO[s]);
const wins_ = (i) => `${names()[i]} ${names()[i] === 'You' ? 'win' : 'wins'}`;
// a seat whose player is a bot holds 'bot-<which one>-<anything>' in place of a phone's id
const botOf = (id) => { const m = /^bot-(\d)-/.exec(id || ''); return m ? BOTS[m[1]] || null : null; };
const nameOf = (id, s) => botOf(id)?.name || WHO[s];
const BOT_ICON = '<svg class="bot" viewBox="0 0 16 16" role="img" aria-label="Bot"><path fill="currentColor" fill-rule="evenodd" d="M7 0h2v3h4q2 0 2 2v8q0 2-2 2H3q-2 0-2-2V5q0-2 2-2h4ZM4 6.500v3h2.500v-3Zm5.500 0v3H12v-3ZM5 11.500V13h6v-1.500Z"/></svg>';
const iconOf = (i) => mode === 'net' && botOf(seatIds[i]) ? BOT_ICON : '';
const mineToDrive = (i) => mode !== 'net' || i === me || (link.host && !!botOf(seatIds[i])); // the host's phone drives the bots
const carOf = (p) => mode === 'pair' ? p : me; // which car a pad drives
const mine = (i) => mode === 'pair' || i === me; // a car driven by someone on this phone
function paintHud() {
  const html = names().map((n, i) => `<div class="side c${slots[i]}"><b>${iconOf(i)}${n}</b><span class="pips" role="img" aria-label="${wins[i]} of ${TUNE.wins} rounds">${Array.from({ length: TUNE.wins }, (_, k) => `<i class="${k < wins[i] ? 'on' : ''}"></i>`).join('')}</span></div>`).join('');
  if (scoreHtml !== html) $('score').innerHTML = scoreHtml = html;
  for (const p of [0, 1]) { const i = carOf(p); $('h' + p).classList.toggle('used', !horns[i]); text($('h' + p), horns[i] ? 'Honk' : 'Honk used'); $('b' + p).className = 'pad c' + slots[i]; }
  body.classList.toggle('solo', mode !== 'pair'); body.classList.toggle('many', slots.length > 2);
}
let scoreHtml = '';
function padText() {
  for (const p of [0, 1]) {
    const i = carOf(p), b = $('b' + p), braked = phase === 'run' && run[i].tb != null;
    b.classList.toggle('down', !!armed[i] && !braked); b.classList.toggle('off', braked);
    text(b.firstElementChild, phase === 'run' ? (braked ? 'Braking' : 'Let go to brake') : armed[i] ? 'Keep holding' : 'Hold to drive');
    text(b.lastElementChild, mode === 'pair' ? (p ? 'Key L, honk with K' : 'Key A, honk with S') : 'Space bar, honk with S');
  }
}
function askHold() {
  if (phase !== 'wait') return;
  const head = 'Round ' + round.n;
  if (mode === 'net') { const waits = slots.filter((s, i) => i !== me && !holding(link.g.seats[s])); say(head, armed[me] ? `Waiting for ${listed(waits.map((s) => WHO[s]))}` : waits.length ? 'Everyone hold to start' : 'The others are ready. Hold to start', round.tip); }
  else if (mode === 'cpu') say(head, 'Hold the red pad to start', round.tip);
  else say(head, armed[0] ? 'Waiting for Blue' : armed[1] ? 'Waiting for Red' : 'Both hold your pads to start', round.tip);
}
function goHome() {
  mode = phase = 'home'; slots = [0, 1]; me = 0; matchDone = false; armed = [false, false]; body.className = 'home'; say(''); hideTags(); sound.stop(); shut(); $('wait').hidden = true;
  const r = makeRound(1, newSeed()); stage({ ...r, edge: 640, hints: [100, 190, 300, 390].map((d) => ({ kind: 'sheep', d })) }); homeT = 0; showRecord(); wake();
}
async function showRecord() { let top = null; try { [top] = await board.top(); } catch {} text($('record'), top ? `Closest stop: ${metres((100000 - top.score) / 1000)} by ${top.name}` : 'There’s a cliff somewhere in the fog'); }
function newMatch(how, who = null) { mode = how; driver = who; slots = [0, 1]; me = 0; wins = [0, 0]; horns = [1, 1]; best = null; matchDone = false; shut(); body.className = 'play'; ready(1, newSeed()); }
function ready(n, seed) {
  round = makeRound(n, seed); stage(round, slots); if (link) seatIds = slots.map((s) => link.g.seats[s]); phase = 'wait'; body.classList.remove('shown'); armed = slots.map(() => false); run = slots.map(() => ({})); hornsBefore = [...horns]; clock = t0 = 0;
  sound.stop(); hideTags(); paintHud(); padText(); askHold(); wake();
}
function startCount(at) { phase = 'count'; countAt = at; countShown = 0; sound.start(slots.length); padText(); wake(); }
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
  if (mode === 'net' && i === me) link.set({ brake: [netT0, t] }); else if (mode === 'net' && mineToDrive(i)) tellBot(i, t);
  startle(i, t, 'brake');
  padText();
}
function honk(i) {
  if (phase !== 'run' || !horns[i] || run[i].tb != null || run[i].fell) return;
  horns[i] = 0; run[i].fake = clock + .5; sound.horn(slots[i]); paintHud();
  if (mode === 'net' && i === me) link.set({ honk: [link.g.m, netT0] });
  else if (mode === 'net' && mineToDrive(i)) link.set({ botHonks: (link.mine.botHonks || SIX(null)).map((h, s) => s === slots[i] ? [link.g.m, netT0] : h) });
  startle(i, clock, 'honk');
}
/* The computer's drivers, alone or as bots among real players. Each one has a moment in mind, and may brake sooner when another car brakes or honks */
function startle(from, t, what) {
  const near = mode === 'cpu' ? what === 'brake' || free(round.v, clock).d > round.edge * .45 : round.hints.some((h) => h.kind !== 'sheep' && h.kind !== 'sign' && h.d < free(round.v, t).d + 8);
  if (!near) return;
  brains.forEach((b, i) => {
    if (!b || i === from || run[i].tb != null || run[i].fell) return;
    const chance = what === 'honk' ? b.who.scare * (mode === 'cpu' ? 1 : .6) : mode === 'cpu' ? .9 : .4;
    if (Math.random() < chance) b.tb = Math.min(b.tb, t + b.who.react * luck(.8, 1.6));
  });
}
function tellBot(i, t) { // one small message with every bot's brake so far
  const b = link.mine.bots, brakes = b?.[0] === netT0 ? [...b[1]] : SIX(null); brakes[slots[i]] = t; link.set({ bots: [netT0, brakes] });
}
function think() {
  brains.forEach((b, i) => { if (!b) return; const r = run[i]; if (r.tb == null && !r.fell && clock >= b.tb) brake(i, b.tb); if (clock >= b.honk) { b.honk = Infinity; honk(i); } });
}
function begin() {
  phase = 'run'; toldAt = 0; t0 = countAt + COUNT; clock = 0; run = slots.map(() => ({}));
  brains = slots.map((_, i) => {
    const who = mode === 'cpu' ? (i ? driver : null) : mode === 'net' && link.host ? botOf(seatIds[i]) : null; if (!who) return null;
    const tb = mode === 'cpu' ? planFor(round, who) : botPlan(round, who);
    return { who, tb, honk: horns[i] && Math.random() < (mode === 'cpu' ? .4 : .15) ? tb * luck(.45, .85) : Infinity };
  });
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
  if (run[i].out) { if (run[i].end == null) { run[i].end = clock; run[i].v = 0; cars[i].visible = false; sound.rev(i, 0, false); } return; }
  const g = cars[i], r = run[i], was = r.d || 0, theirs = !mineToDrive(i);
  if (!r.fell) {
    const s = carAt(round.v, clock, r.tb); r.v = s.v;
    if (theirs && r.tb != null && r.err === undefined) r.err = was ? was - s.d : 0; // their brake arrives a moment late, so the car eases to where it really is
    if (r.err) r.err *= Math.exp(-dt * 7);
    if (s.d >= round.edge) {
      if (theirs && r.tb == null && !r.never) { r.d = round.edge - .1; r.v = 0; } // over the edge, unless word of a brake is still on its way
      else { r.d = round.edge; r.fell = true; r.vy = r.y = r.pitch = 0; r.v = Math.max(s.v, 3.5); sound.fall(); if (mode === 'net' && !theirs && r.tb == null) { if (i === me) link.set({ brake: [netT0, -1] }); else tellBot(i, -1); } }
    } else {
      r.d = s.d + (r.err || 0);
      if (r.tb != null && s.v <= 1e-4 && !stopped(r)) { r.end = clock; r.gap = gapOf(round, r.tb); }
    }
  } else if (!r.sunk) {
    r.d += r.v * dt; r.pitch += dt * (r.d - round.edge > 1 ? 1.5 : .5);
    if (r.d - round.edge > 1.9) { r.vy += 17 * dt; r.y -= r.vy * dt; }
    if (r.y < SEA - 1) { r.sunk = true; r.end = clock; g.visible = false; floats[i].visible = true; floats[i].position.set(LANE[i] * 1.4, SEA + .1, -(round.edge + 6 + i % 2 * 1.5)); sound.splash(); }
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
  if (phase === 'run') think();
  if (phase === 'run' || phase === 'settle') { clock = Math.max(0, (now - t0) / 1000); slots.forEach((_, i) => drive(i, dt, now)); }
  const front = Math.max(...run.map((r) => r.out ? 0 : r.fell ? round.edge - 2 : r.d || 0));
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
// -1 when nobody wins: everyone went over
const winnerOf = (gaps) => gaps.reduce((w, gap, i) => gap != null && (w < 0 || gap < gaps[w]) ? i : w, -1);
function finish() {
  phase = 'done'; body.classList.add('shown'); view.mode = 'reveal'; armed = slots.map(() => false);
  const gaps = run.map((r) => r.gap ?? null), w = winnerOf(gaps), n = names(), at = round;
  gaps.forEach((gap, i) => { if (gap != null && (mode === 'pair' || i === me) && (!best || gap < best.gap)) best = { gap, i }; });
  if (w >= 0) wins[w]++;
  matchDone = Math.max(...wins) >= TUNE.wins;
  if (mode === 'net' && link.host && link.g.t0 === netT0) advance(link.g);
  setTimeout(() => {
    if (phase !== 'done' || round !== at) return;
    const many = slots.length > 2, why = many ? '' : w < 0 ? 'No point for anyone' : run[1 - w].out ? `${n[1 - w]} dropped out` : gaps[1 - w] == null ? `${n[1 - w]} went over the edge` : `${metres(Math.abs(gaps[0] - gaps[1]))} closer to the edge`;
    const go = `${mode === 'cpu' || (mode === 'net' && seatIds.every((id, i) => i === me || botOf(id))) ? 'Hold' : many ? 'Everyone hold' : 'Both hold'} for the next round`;
    say(w < 0 ? (many ? 'Everyone went over!' : 'Both went over!') : `${wins_(w)} the round`, matchDone ? why : why ? `${why}. ${go}` : go);
    if (many) $('big').insertBefore(results(gaps, n), $('big').children[0] || null);
    if (w >= 0) sound.win(); paintHud(); padText();
  }, 900);
  if (matchDone) setTimeout(() => { if (phase === 'done' && round === at) endCard(); }, 4200);
  padText();
}
// with three cars or more, a list from the closest stop to the swimmers
function results(gaps, n) {
  const ol = document.createElement('ol'), order = slots.map((_, i) => i).sort((a, b) => (gaps[a] ?? 1e9) - (gaps[b] ?? 1e9));
  for (const i of order) { const li = document.createElement('li'); li.className = 'c' + slots[i]; li.innerHTML = `<span>${iconOf(i)}${n[i]}</span>`; for (const t of [run[i].out ? 'Left' : gaps[i] == null ? 'Splash!' : metres(gaps[i]), run[i].out ? '' : timing(run[i])]) li.append(Object.assign(document.createElement('span'), { textContent: t })); ol.append(li); }
  return ol;
}
function hideTags() { $('tag0').hidden = $('tag1').hidden = true; }
// what to do better next time
function timing(r) { if (r.tb == null) return 'Never braked'; const s = spare(round, r.tb); return s < 0 && s > -.05 ? 'A hair too late' : Math.abs(s) < .05 ? 'Perfect timing' : `${Math.abs(s).toFixed(1)} s too ${s > 0 ? 'early' : 'late'}`; }
function tags() {
  if (slots.length > 2 || run.some((r) => r.out)) return;
  const top = $('score').getBoundingClientRect().bottom + 6;
  const pos = run.map((r, i) => r.fell ? spot(floats[i].position.x, SEA + 2.4, floats[i].position.z) : spot(LANE[i], 2.1, -(r.d - 1.5)));
  const high = $('tag0').offsetHeight || 62; for (const q of pos) q.y = Math.max(q.y, top + high);
  run.forEach((r, i) => {
    const t = $('tag' + i); if (t.hidden) { t.hidden = false; t.innerHTML = '<span></span><b></b><i></i>'; t.className = 'tag c' + slots[i]; t.firstChild.innerHTML = iconOf(i) + names()[i]; t.children[1].textContent = r.fell ? 'Splash!' : metres(r.gap); t.lastChild.textContent = timing(r); }
    const w = t.offsetWidth, h = t.offsetHeight, o = 1 - i; let x = pos[i].x - w / 2; const y = pos[i].y - h;
    if (Math.abs(pos[i].x - pos[o].x) < w + 10 && Math.abs(pos[i].y - pos[o].y) < h + 4) x = (pos[0].x + pos[1].x) / 2 + (pos[i].x > pos[o].x ? 5 : -w - 5);
    t.style.transform = `translate(${Math.max(6, Math.min(W - w - 6, x))}px,${Math.max(top, Math.min(H - h - 6, y))}px)`;
  });
}

/* ---------- 2 to 6 phones. `g` is the game, written by the host's phone only: who sits where, which round, its road, when it starts, who won how many.
   Each phone drives its own car and tells the others the exact moment it braked, so all of them work out the same result ---------- */
const KEY = 'last-to-brake', KEEP = 2 * 3600e3, SEATS = 6;
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const good = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));
const clean = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b, U32 = 4294967295, moment = (v) => whole(v, 0, 1e14);
const list = (v, test) => Array.isArray(v) && v.length === SEATS && v.every(test), pairOf = (v, a, b) => Array.isArray(v) && v.length === 2 && a(v[0]) && b(v[1]);
const isBrake = (v) => Number.isFinite(v) && v >= -1 && v < 100, count = (v) => whole(v, 0, 1e6);
// seats, holds, wins and out go by seat, which is also the color. last: how the round before ended, for a phone that missed it
const validGame = (g) => !!g && typeof g === 'object' && [g.m, g.k, g.n].every((v) => whole(v, 1, 1e6)) && whole(g.seed, 0, U32) && moment(g.t0) && whole(g.lobby, 0, 1) && whole(g.early, -1, SEATS - 1)
  && list(g.seats, (v) => v === null || (typeof v === 'string' && v.length <= 40)) && list(g.holds, (v) => whole(v, 0, U32)) && list(g.wins, (v) => whole(v, 0, TUNE.wins)) && list(g.out, (v) => whole(v, 0, 1))
  && !!g.last && count(g.last.k) && list(g.last.brakes, (v) => v === null || isBrake(v));
const validMine = (r) => !!r && typeof r === 'object' && (!r.hold || pairOf(r.hold, count, (v) => whole(v, 0, U32))) && (!r.brake || pairOf(r.brake, moment, isBrake)) && (!r.honk || pairOf(r.honk, count, moment)) && (!r.again || count(r.again))
  && (!r.bots || pairOf(r.bots, moment, (b) => list(b, (v) => v === null || isBrake(v)))) && (!r.botHonks || list(r.botHonks, (h) => h === null || pairOf(h, count, moment)));
const SIX = (v) => Array(SEATS).fill(v), EMPTY = { k: 0, brakes: SIX(null) };
let link = null, netT0 = 0, curM = 0, curKey = '', saved = '', lock = null;
const fresh = (m, k, seats, lobby) => ({ m, k, n: 1, seed: newSeed(), t0: 0, lobby, early: -1, seats, holds: SIX(0), wins: SIX(0), out: SIX(0), last: EMPTY });
// a bot has no phone: its brakes and honks are in the host's record, and it's always ready
function botRecord(id) {
  const g = link.g, s = g.seats.indexOf(id), h = (link.host ? link.mine : link.others.get(link.hostId)?.mine) || {}, b = h.bots?.[1][s];
  return { hold: [g.k, 1], again: g.m, brake: b == null ? null : [h.bots[0], b], honk: h.botHonks?.[s] };
}
const silence = (id) => botOf(id) ? 0 : link.silence(id);
const recordOf = (id) => botOf(id) ? botRecord(id) : id === link.id ? link.mine : link.others.get(id)?.mine || {};
const taken = (g) => g.seats.map((id, s) => id ? s : -1).filter((s) => s >= 0);
const holding = (id) => { const h = recordOf(id).hold; return h && h[0] === link.g.k ? h[1] : 0; };
const brakeOf = (id, at) => { const b = recordOf(id).brake; return b && b[0] === at ? b[1] : null; };
const isOver = (g) => Math.max(...g.wins) >= TUNE.wins;
const keyOf = (g) => [g.k, g.seed, taken(g)].join();
const listed = (words) => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
function setHold(on) { if (!link.g || (!on && !link.mine.hold?.[1])) return; link.set({ hold: [link.g.k, on ? newSeed() || 1 : 0] }); }
function enter(old) {
  mode = 'net'; saved = ''; curM = netT0 = 0; curKey = '';
  link = new Party({ game: 'last-to-brake', validMine, validGame, onchange: sync, code: old.code, host: !!old.host, id: old.id || newId(), g: validGame(old.g) ? old.g : null, gv: old.gv || 0, v: old.v || 0, mine: validMine(old.mine) ? old.mine : {} });
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  setHold(false); awake(); sync(link);
}
function leave(note = '') { link = null; lock?.release().catch(() => {}); lock = null; write(sessionStorage, KEY, null); goHome(); if (note) phonesCard(note); }
const WORDS = {
  connecting: () => 'Connecting…',
  waiting: (l) => `Looking for ${l.code}. Check the code, and ask whoever started the game to keep it open.`,
  away: () => 'The phone that started the game is locked or in another app.',
  lost: () => 'Lost the phone that started the game. Waiting for it to come back.',
  left: () => 'The player who started the game has left, so it’s over.',
};

/* ---- the host's phone runs the game ---- */
function seat(g) { // who comes and who goes, only ever between rounds. Returns the new seats, or null when nothing changed
  const seats = [...g.seats]; let changed = false;
  seats.forEach((id, s) => { if (id && silence(id) > 12) { seats[s] = null; changed = true; } });
  for (const id of link.others.keys()) if (link.here(id) && !seats.includes(id)) { let s = seats.indexOf(null); if (s < 0) s = seats.findLastIndex((x) => botOf(x)); if (s < 0) { link.refuse(id); continue; } seats[s] = id; changed = true; }
  return changed ? seats : null;
}
function advance(g) { // count the round and set up the next one
  const r = makeRound(g.n, g.seed), brakes = g.seats.map((id, s) => id && !g.out[s] ? brakeOf(id, g.t0) : null), all = taken(g);
  const w = winnerOf(all.map((s) => brakes[s] == null || brakes[s] < 0 ? null : gapOf(r, brakes[s]))), wins = [...g.wins]; if (w >= 0) wins[all[w]]++;
  link.setGame({ ...g, k: g.k + 1, n: g.n + 1, seed: newSeed(), t0: 0, early: -1, holds: SIX(0), wins, out: SIX(0), last: { k: g.k, brakes } });
}
function lead() {
  const g = link.g;
  if (!g) return link.setGame(fresh(1, 1, [link.id, null, null, null, null, null], 1));
  if (!g.t0) {
    const seats = seat(g);
    if (seats) { // an empty seat loses its wins; with nobody left to race, back to the code
      const next = { ...g, seats, wins: g.wins.map((w, s) => seats[s] === g.seats[s] ? w : 0) }, over = isOver(g);
      return link.setGame(taken(next).length < 2 && !g.lobby ? fresh(g.m + 1, g.k + 1, seats, 1) : over ? { ...next, wins: g.wins } : next);
    }
    if (g.lobby) return;
    const all = taken(g);
    if (isOver(g)) { if (all.every((s) => recordOf(g.seats[s]).again === g.m)) link.setGame(fresh(g.m + 1, g.k + 1, g.seats, 0)); return; }
    if (all.every((s) => holding(g.seats[s]))) link.setGame({ ...g, early: -1, t0: Math.round(link.now()) + COUNT + 400, holds: g.seats.map((id) => id ? holding(id) : 0) });
    return;
  }
  const late = link.now() > g.t0 + 400, out = [...g.out];
  if (phase === 'wait' && late) { // this phone reloaded in the middle of a round: its bots still brake when they would have
    const r = makeRound(g.n, g.seed), b = link.mine.bots, brakes = b?.[0] === g.t0 ? [...b[1]] : SIX(null), t = (link.now() - g.t0) / 1000; let more = false;
    g.seats.forEach((id, s) => { const who = botOf(id); if (!who || brakes[s] != null) return; const at = timeFor(r.v, r.last - who.gap); if (t >= at) { brakes[s] = at; more = true; } });
    if (more) return link.set({ bots: [g.t0, brakes] });
  }
  for (const s of taken(g)) {
    const id = g.seats[s]; if (out[s] || brakeOf(id, g.t0) != null) continue;
    const known = id === link.id || botOf(id) || link.others.has(id), quit = known && holding(id) !== g.holds[s]; // after a reload, wait to hear from each phone first
    if (quit && !late) return link.setGame({ ...g, seed: newSeed(), t0: 0, early: s, holds: SIX(0), out: SIX(0) }); // let go before Go: everyone starts again
    if (quit || silence(id) > 8) out[s] = 1; // locked the phone, left or lost the line: the others race on
  }
  const racing = taken(g).filter((s) => !out[s]);
  if (racing.length < 2) return link.setGame({ ...g, seed: newSeed(), t0: 0, early: -1, holds: SIX(0), out: SIX(0) });
  if (out.some((v, s) => v !== g.out[s])) return link.setGame({ ...g, out });
  if (phase === 'wait' && racing.every((s) => brakeOf(g.seats[s], g.t0) != null)) advance(g); // this phone reloaded after the last brake
}

/* ---- every phone follows it ---- */
function adopt(g) { // show the round that the game says is next
  const early = phase === 'count' || phase === 'run'; curKey = keyOf(g); netT0 = 0; slots = taken(g); me = slots.indexOf(g.seats.indexOf(link.id));
  wins = slots.map((s) => g.wins[s]); horns = slots.map((s) => recordOf(g.seats[s]).honk?.[0] === g.m ? 0 : 1);
  ready(g.n, g.seed); if (holding(link.id)) setHold(false); // a thumb still down from before has to come up first
  if (g.early >= 0) say('Too soon', `${g.seats[g.early] === link.id ? 'You' : WHO[g.early]} let go before Go. Everyone hold again`);
  else if (early) say('Once more', 'Hold to start again');
}
let busy = false, again = false;
function sync(l) { // setting something in here calls back at once, so take turns
  if (l !== link) return;
  if (busy) { again = true; return; }
  busy = true; try { do { again = false; look(l); } while (again && l === link); } finally { busy = false; }
}
function backstage() { if (phase !== 'home') { const l = link; link = null; goHome(); link = l; mode = 'net'; curM = 0; curKey = ''; } } // the start picture, still linked
function look(l) {
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has ${SEATS} players.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  if (l.host) lead();
  const g = l.g, mySeat = g ? g.seats.indexOf(l.id) : -1;
  save(l);
  if (!g || g.lobby || mySeat < 0) { backstage(); return lobbyCard(g, mySeat); }
  if (g.m !== curM) {
    curM = g.m; best = null; matchDone = false; shut(); body.className = 'play'; phase = 'wait'; adopt(g);
    if (isOver(g)) { matchDone = true; phase = 'done'; endCard(); }
  }
  const live = phase === 'count' || phase === 'run' || phase === 'settle', same = keyOf(g) === curKey;
  if (phase === 'done' && matchDone) { if (!same && isOver(g)) curKey = keyOf(g); }
  else if (live && g.k === +curKey.split(',')[0]) { if (!g.t0) adopt(g); }
  else if (same && phase === 'wait') {
    if (g.t0 && armed[me] && l.mine.hold?.[1] === g.holds[mySeat]) { netT0 = g.t0; startCount(g.t0 - (l.now() - performance.now()) - COUNT); }
    else { if (!armed[me] && holding(l.id)) setHold(false); if (!/soon|more$/.test($('big').firstChild?.data || '')) askHold(); }
  } else if (!same && (phase === 'wait' || phase === 'count' || (phase === 'done' && armed[me]))) { const held = armed[me]; adopt(g); if (held && !g.t0) { armed[me] = true; setHold(true); padText(); askHold(); } }
  if (phase === 'run' || phase === 'settle') {
    const at = +curKey.split(',')[0], now = g.k === at, gone = g.last.k === at;
    slots.forEach((s, i) => {
      if (mineToDrive(i)) { if (now && g.out[s] && run[i].tb == null) run[i].out = true; return; }
      const r = run[i], rec = recordOf(seatIds[i]), b = rec.brake?.[0] === netT0 ? rec.brake[1] : gone ? g.last.brakes[s] : null;
      if (b != null && r.tb == null && !r.never) { if (b < 0) r.never = true; else brake(i, b); }
      else if (b == null && ((now && g.out[s]) || gone)) r.out = true;
      if (rec.honk?.[0] === g.m && rec.honk[1] === netT0 && horns[i]) { horns[i] = 0; r.fake = clock + .5; sound.horn(s); paintHud(); }
    });
  }
  const trouble = l.status !== 'linked' ? (WORDS[l.status] || WORDS.connecting)(l) : ''; $('wait').hidden = !trouble; text($('waitword'), trouble);
  if ($('foot')) { const waits = taken(g).filter((s) => recordOf(g.seats[s]).again !== g.m); text($('foot'), trouble ? '' : l.mine.again === g.m ? `Waiting for ${listed(waits.map((s) => WHO[s]))}` : taken(g).some((s) => !botOf(g.seats[s]) && !waits.includes(s)) ? 'Others want a rematch' : ''); }
  wake();
}
function save(l) {
  const now = JSON.stringify([l.g, l.mine]); if (now === saved) return;
  saved = now; const game = { code: l.code, host: l.host, id: l.id, g: l.g, gv: l.gv, mine: l.mine, v: l.v, at: Date.now() }; write(sessionStorage, KEY, game); if (l.g?.seats.includes(l.id)) write(localStorage, KEY, game);
}
function pressNet() { const g = link.g; if (phase === 'done' && g && keyOf(g) !== curKey) { adopt(g); armed[me] = true; } if (phase === 'wait') setHold(true); }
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
  panel('phones', `<h2>2 to 6 phones</h2><p>Everyone drives on their own phone. One of you starts and reads out the code, the others join.</p>
    <button id="host" class="main">Start and get a code</button>
    <form id="join"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Got a code?" aria-label="Code, 4 letters"><button>Join</button></form>
    <p id="msg" class="note bad" role="alert"></p>${back ? `<button id="resume">Go back to game ${old.code}</button>` : ''}<button id="shut">Back</button>`);
  $('msg').textContent = note;
  $('host').onclick = () => { sound.wake(); enter({ code: newCode(), host: true }); };
  $('join').onsubmit = (e) => { e.preventDefault(); sound.wake(); const code = clean($('code').value); if (!good(code)) { $('msg').textContent = 'That isn’t a code. Codes are 4 letters, with no vowels and no Y.'; return; } join(code); };
  if (back) $('resume').onclick = () => enter(old);
  $('shut').onclick = closeCard;
}
function join(code) { const old = read(localStorage, KEY); enter(old?.code === code ? old : { code }); }
function setBots(by) { // the host picks how many of the empty seats are bots
  const g = link.g; if (!g?.lobby) return;
  const seats = [...g.seats], used = seats.map(botOf), left = BOTS.map((_, i) => i).filter((i) => !used.includes(BOTS[i])), s = by > 0 ? seats.indexOf(null) : seats.findLastIndex((id) => botOf(id));
  if (s < 0 || (by > 0 && !left.length)) return;
  seats[s] = by > 0 ? `bot-${left[Math.floor(Math.random() * left.length)]}-${newId()}` : null; link.setGame({ ...g, seats });
}
let peopleHtml = '';
function lobbyCard(g, mySeat) { // the code, who's here, and for the host the button that starts the race
  if (card === 'help' || card === 'board') return;
  const name = 'lobby' + link.code, inside = mySeat >= 0;
  if (card !== name) {
    panel(name, `<p>${link.host ? 'Your code' : 'Code'}</p><div class="num" id="shown">${link.code}</div><ul id="people"></ul><p id="state" role="status"></p>
      ${link.host ? '<button id="begin" class="main">Start the race</button><div id="bots" role="group" aria-label="Number of bots"><span>Bots</span><button id="fewer" aria-label="One bot fewer">−</button><b id="botcount" role="status">0</b><button id="morebots" aria-label="One more bot">+</button></div>' : ''}<div class="row"><button id="share">Send invite link</button><button id="cancel">Leave</button></div>`);
    $('cancel').onclick = quit;
    if (link.host) $('begin').onclick = () => { const now = link.g; if (now?.lobby && taken(now).length > 1) link.setGame({ ...now, lobby: 0 }); };
    if (link.host) {
      $('fewer').onclick = () => setBots(-1); $('morebots').onclick = () => setBots(1);
    }
    $('share').onclick = async () => {
      const url = location.origin + location.pathname + '#' + link.code, tell = (w) => { if ($('share')) { $('share').textContent = w; setTimeout(() => { if ($('share')) $('share').textContent = 'Send invite link'; }, 2000); } };
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} } else try { await navigator.clipboard.writeText(url); tell('Link copied'); } catch { tell('Copying didn’t work'); }
    };
  }
  const here = g ? taken(g) : [], html = here.map((s) => { const id = g.seats[s], bot = botOf(id), name = id === link.id ? 'You' : nameOf(id, s); return `<li class="c${s}">${bot ? BOT_ICON : ''}${name}</li>`; }).join('');
  if (peopleHtml !== html || !$('people').childElementCount) $('people').innerHTML = peopleHtml = html;
  if ($('botcount')) { const n = here.filter((s) => botOf(g.seats[s])).length; text($('botcount'), String(n)); $('fewer').disabled = !n; $('morebots').disabled = here.length >= SEATS; }
  if ($('begin')) $('begin').disabled = here.length < 2;
  text($('state'), link.status !== 'linked' ? (WORDS[link.status] || WORDS.connecting)(link) : link.host ? (here.length < 2 ? (window.ONLINE ? 'Read out the code, or pick some bots. Up to 6 can play.' : 'This private copy can’t link phones. Pick some bots to try them.') : (here.some((s) => botOf(g.seats[s])) ? 'Start when everyone’s here. If the game is full, a bot gives its seat to a real player.' : `${here.length} players are in. Start when everyone’s here.`)) : inside ? 'You’re in. Waiting for the start.' : g && !g.lobby ? 'They’re racing. You join at the next round.' : 'Joining');
}
function endCard() {
  const w = wins.indexOf(Math.max(...wins)), many = slots.length > 2;
  panel('end', `<h2>${wins_(w)} the match${many ? '' : `, ${wins[w]} to ${wins[1 - w]}`}</h2>${many ? `<ul id="people">${slots.map((s, i) => [wins[i], `<li class="c${s}">${iconOf(i)}${names()[i]} ${wins[i]}</li>`]).sort((a, b) => b[0] - a[0]).map((x) => x[1]).join('')}</ul>` : ''}
    ${best ? `<p>${mode !== 'pair' ? 'Your' : best.i ? 'Blue’s' : 'Red’s'} closest stop</p><div class="num">${metres(best.gap)}</div>
    ${best.saved ? '<p class="note">Saved to the closest stops.</p>' : '<form id="save"><input id="name" maxlength="16" placeholder="Name" aria-label="Name for the leaderboard" autocomplete="off" enterkeyhint="done"><button>Save</button></form><p class="note" id="msg"></p>'}` : '<p>No stop to save this time. Every try went over the edge.</p>'}
    <button id="again" class="main">Rematch</button>${mode === 'net' ? '<p class="note" id="foot" role="status"></p>' : ''}<div class="row">${mode === 'net' && link.host ? '<button id="tolobby">Change players</button>' : ''}<button id="tostart">${mode === 'net' ? 'Leave' : 'Start screen'}</button>${ALL_GAMES}</div>`);
  $('again').onclick = () => { if (performance.now() - opened < 400) return; if (mode !== 'net') return newMatch(mode, driver); $('again').disabled = true; link.set({ again: link.g.m }); };
  if (mode === 'net') $('again').disabled = link.mine.again === link.g.m;
  $('tostart').onclick = quit;
  if ($('tolobby')) $('tolobby').onclick = () => { const now = link.g; link.setGame(fresh(now.m + 1, now.k + 1, now.seats, 1)); };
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
    <p><b>The goal</b>A cliff is hidden in the fog, in a new place every round. Stop closer to the edge than everyone else. Go over and you lose the round. First to ${TUNE.wins} rounds wins.</p>
    <p><b>Controls</b>Hold your pad to drive. Let go to brake, and there is no second try. On a keyboard, hold the space bar. With two players on one keyboard, Red holds A and Blue holds L.</p>
    <p><b>Honk</b>Once per match you can honk with another finger. Your brake lights flash as if you had seen the edge, so the others may panic and brake. On a keyboard it’s S, or K for Blue.</p>
    <p><b>When to brake</b>The road falls apart toward the edge, always in this order: a warning sign, a broken rail, loose gravel, then cracks. If you brake as the cracks reach your car, you stop just short. Wait a moment longer to get closer, if you dare.</p>
    <p><b>It gets harder</b>In the first two rounds the game tells you what each hint means. From round 4 some hints can be missing, and from round 5 one can be a false alarm. Gulls fly up somewhere near the edge too. Sheep mean nothing.</p>
    <p><b>Learn from each round</b>When the fog clears, you see how many seconds too early or too late you braked. The cars get faster every round, so they need more room to stop.</p>
    <p><b>2 to 6 phones</b>One player starts a game and shares the code. You all see the same road, and each of you drives your own car. The closest stop wins the round. Someone who joins late starts at the next round.</p>
    <p><b>Bots</b>Whoever starts the game picks how many bots play, from none to five. They have a small robot face by their name. Some are careful and some are bold, and your honk can scare them. If the game is full, a bot gives its seat to a real player.</p>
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
  pad.addEventListener('pointerdown', (e) => { if (finger != null || e.button > 0) return; finger = e.pointerId; try { pad.setPointerCapture(finger); } catch {} sound.wake(); press(carOf(i)); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, (e) => { if (e.pointerId !== finger) return; finger = null; release(carOf(i), e.timeStamp); sound.wake(); });
  $('h' + i).addEventListener('pointerdown', () => { sound.wake(); honk(carOf(i)); });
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
addEventListener('blur', () => { if (phase === 'run' || phase === 'count') abort(); else armed.forEach((_, i) => release(i)); });

function open() { // an invite link joins at once, and a page that reloaded goes on where it was
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); } else if (!link && old && good(old.code)) enter(old);
}
addEventListener('hashchange', open);
size(); goHome(); open();
