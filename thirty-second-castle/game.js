/* Thirty Second Castle: the game itself. Rules, junk and physics are in engine.js, the drawings in art.js.
   Both phones play every shot themselves, from the same numbers, so only the shot is sent. The phone that fired
   then sends how the castles ended up, and the next shot starts from that on both. */
// wins saved on this phone under the game's first name move along
try { const was = localStorage.getItem('sixty-second-castle-board'); if (was && !localStorage.getItem('thirty-second-castle-board')) localStorage.setItem('thirty-second-castle-board', was); } catch {}
const $ = (id) => document.getElementById(id), body = document.body, over = $('over'), board = scoreBoard('thirty-second-castle');
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const say = (words = '', small = '') => { const b = $('big'); b.textContent = words; if (small) b.append(Object.assign(document.createElement('small'), { textContent: small })); };
const ROLES = ['host', 'guest'], LEAD = 3200;
const HOME = { P: [[0,3,-10996,1595,0],[0,11,-9009,1665,0],[0,5,-13538,1395,0],[0,1,-10270,2940,0],[0,1,-11410,2941,3],[0,2,-11198,3547,4],[0,0,-9895,4008,4],[0,0,-12098,3998,4],[0,0,-11003,4618,4],[0,13,-13594,3042,1571],[1,3,10998,1595,0],[1,5,13575,1395,0],[1,7,8288,1175,0],[1,1,10630,2942,5],[1,1,12299,2989,-2014],[1,2,10996,3630,105],[1,0,10051,3988,105],[1,0,12153,4209,105],[1,0,10971,4703,105],[1,8,7859,2201,3138]], fell: -1 };

let mode = 'home'; // home, net (two phones) or cpu
let phase = 'home'; // home, build, built (waiting for the other castle), aim, shot, held (shot done, waiting for word of it), over
let me = 0, G = null, R = null, field = new Field(HOME), left = [], turned = [], mine = null, botCastle = null;
let hold = null, pull = null, pick = 'turnip', arm = [0, 0], armSeen = 0, flash = null, lastPath = [[], []], path = [], bits = [], fading = [], timers = [];
let view = { x: 0, y: 4, s: 12 }, aimAt = null, W = 0, H = 0, acc = 0, ticked = 0, endAt = null;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const names = () => (mode === 'cpu' ? ['You', 'Computer'] : me ? ['Them', 'You'] : ['You', 'Them']);
const turnOf = (n) => (G.first + n) % 2;
const clockNow = () => (mode === 'net' ? link.now() : Date.now());
const shotsBy = (who, n) => { let c = 0; for (let i = 0; i < n; i++) if (turnOf(i) === who) c++; return c; };
/* A match is the best of five rounds. w: rounds won in this match, s: shots fired in it, W: matches won, S: shots those took.
   The round just finished is counted in */
function tally() {
  const w = [...G.w], s = [...G.s], W = [...G.W], S = [...G.S]; let champ = -1;
  if (R && R.fell >= 0) { const v = 1 - R.fell; w[v]++; for (const i of [0, 1]) s[i] += shotsBy(i, R.n); if (w[v] >= RULES.wins) { champ = v; W[v]++; S[v] += s[v]; } }
  return { w, s, W, S, champ };
}
const roundNo = () => G.w[0] + G.w[1] + 1, seconds = () => RULES.build[Math.min(RULES.build.length, roundNo()) - 1];
/* The next round, or the first of a new match. Whoever lost the last round shoots first */
function nextRound(t0) { const t = tally(), fresh = t.champ >= 0; return { m: G.m + 1, seed: newSeed(), t0, first: R.fell, w: fresh ? [0, 0] : t.w, s: fresh ? [0, 0] : t.s, W: t.W, S: t.S }; }

/* ---------- building ---------- */
function startBuild(g, m) {
  timers.forEach(clearTimeout); timers = []; G = g; me = m; R = null; mine = null; botCastle = null; shut(); body.className = 'play'; phase = 'build';
  hold = pull = null; lastPath = [[], []]; path = []; bits = []; fading = []; arm = [0, 0]; endAt = null; ticked = 99; savedFor = null; $('wait').hidden = true;
  const old = mode === 'net' ? read(sessionStorage, KEY + '-build') : null, same = old && old.seed === g.seed && old.me === me && goodRows(old.P, 14);
  field = new Field(same ? { P: old.P } : undefined); field.onHit = thud;
  for (const o of field.pieces) o.body.setAwake(true);
  left = same ? old.left.filter((k) => KINDS[k]) : pileOf(g.seed); turned = left.map(() => 0);
  text($('hint'), 'Drag junk up around your king. Tap a piece to turn it.'); hud(); tray(); say(); aimAt = frame(); view = { ...aimAt }; wake();
  if (mode === 'cpu') setTimeout(() => { if (phase !== 'home') botCastle = botBuild(g.seed, botPace(seconds())); }, 400);
}
const builtFor = () => clockNow() - G.t0;
function botBuild(seed, most) {
  const f = new Field(), rnd = dice(seed + 1), pile = pileOf(seed), rest = [...pile];
  for (const [k, dx, a] of botPlan(pile, rnd)) { if (!k) continue; if (most-- <= 0) break; const l = f.landing(k, f.cx(1) + dx, 5, a, 1); f.place(k, l.x, l.y, a, 1); rest.splice(rest.indexOf(k), 1); for (let i = 0; i < 40; i++) f.step(); }
  for (let i = 0; i < 120; i++) f.step();
  return pack(f, 1, rest);
}
/* A finished castle: its pieces, and the junk that was left out, which is the first ammo */
function pack(f, owner, rest) { const spare = [...rest]; for (const o of f.loose(owner)) { spare.push(o.kind); f.remove(o); } return { P: f.castle(owner), A: spare.map((k) => LIST.indexOf(k)) }; }
function finishBuild() {
  if (phase !== 'build') return;
  if (hold) drop();
  phase = 'built'; $('spin').hidden = true; $('done').hidden = true; $('tray').innerHTML = ''; $('clock').hidden = true;
  let n = 0; const ready = () => { mine = pack(field, me, left); text($('hint'), mine.A.length ? `Your first ammo: ${listed(mine.A.map((k) => LIST[k]))}.` : 'You used everything, so you start with turnips.'); if (mode === 'net') { link.set('c-' + link.role, [G.m, mine.P.map((r) => r.slice(1)), mine.A]); write(sessionStorage, KEY + '-build', null); } else if (botCastle) war({ n: 0, P: [...mine.P, ...botCastle.P], K: null, A: [mine.A, botCastle.A], fell: -1 }); };
  // the last piece gets a moment to settle
  const settle = () => { if (phase !== 'built' || mine) return; if (++n > 14 || (n > 3 && field.still())) ready(); else later(settle, 150); };
  later(settle, 150); say('Castle finished', mode === 'net' ? 'Waiting for theirs' : ''); wake();
}
function keepBuild() { if (mode === 'net' && phase === 'build') write(sessionStorage, KEY + '-build', { seed: G.seed, me, P: field.castle(me), left }); }
const listed = (kinds) => { const c = {}; for (const k of kinds) c[k] = (c[k] || 0) + 1; const w = Object.entries(c).map(([k, n]) => (n > 1 ? `${n} ${KINDS[k].name}s` : KINDS[k].a)); return w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w.at(-1) : w[0] || ''; };

/* ---------- holding a piece ---------- */
const where = (e) => { const r = $('view').getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
const world = (px, py) => ({ x: view.x + (px - W / 2) / view.s, y: view.y - (py - H / 2) / view.s });
function grab(kind, a, e, from) {
  const p = where(e), touch = e.pointerType !== 'mouse';
  hold = { kind, a, id: e.pointerId, ...from, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, lift: touch ? 62 : 0, dx: from.dx || 0, dy: from.dy || 0 };
  Object.assign(hold, world(p.px + hold.dx, p.py + hold.dy)); wake();
}
function moveHold(e) {
  const p = where(e), far = Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy);
  if (!hold.moved && far < 9) return;
  if (!hold.moved) { hold.moved = true; $('spin').hidden = false; if (hold.slot != null) tray(); }
  const w = world(p.px + hold.dx, p.py + hold.dy - hold.lift); hold.x = w.x; hold.y = w.y; hold.out = p.py > H + 8;
  hold.land = hold.out ? null : field.landing(hold.kind, hold.x, hold.y, hold.a, me); wake();
}
function turnHold() { if (!hold) return; hold.a = hold.a ? 0 : Math.PI / 2; if (hold.land) hold.land = field.landing(hold.kind, hold.x, hold.y, hold.a, me); sound.turn(); wake(); }
function putDown(kind, x, y, a, from) {
  const l = field.landing(kind, x, y, a, me), o = field.place(kind, l.x, l.y, a, me);
  if (from) o.glide = { x: from.x - l.x, y: from.y - l.y };
  sound.put(KINDS[kind].snd); keepBuild(); return o;
}
function drop() {
  const h = hold; hold = null; $('spin').hidden = true;
  if (!h) return;
  if (!h.moved) { // a tap turns the piece
    sound.turn();
    if (h.slot != null) turned[h.slot] = turned[h.slot] ? 0 : Math.PI / 2; else putDown(h.kind, h.x, h.y, h.a ? 0 : Math.PI / 2);
  } else if (h.out) { if (h.slot == null) { left.push(h.kind); turned.push(0); keepBuild(); } } // back to the pile
  else { if (h.slot != null) { left.splice(h.slot, 1); turned.splice(h.slot, 1); } putDown(h.kind, h.x, h.y, h.a, h); }
  tray(); wake();
}
function tray() {
  const t = $('tray'); t.innerHTML = '';
  $('done').hidden = phase !== 'build' || field.pieces.length < 3;
  const add = (kind, n, label, on) => { const b = document.createElement('button'), size = innerWidth >= 760 ? 50 : 43; b.append(icon(kind, size)); if (n) b.append(Object.assign(document.createElement('i'), { textContent: n })); b.setAttribute('aria-label', label); if (on) b.className = 'on'; t.append(b); return b; };
  if (phase === 'build') left.forEach((kind, i) => {
    const b = add(kind, '', KINDS[kind].name); b.classList.toggle('held', !!hold && hold.slot === i); b.firstChild.style.transform = turned[i] ? 'rotate(-90deg)' : '';
    b.onpointerdown = (e) => { if (e.button || hold || phase !== 'build') return; e.preventDefault(); sound.wake(); grab(kind, turned[i], e, { slot: i }); };
  });
  else if (phase === 'aim' && turnOf(R.n) === me) {
    const c = {}; for (const k of R.A[me]) c[LIST[k]] = (c[LIST[k]] || 0) + 1;
    for (const k of [...Object.keys(c), 'turnip']) add(k, c[k] > 1 ? c[k] : '', KINDS[k].name, k === pick).onclick = () => { pick = k; tray(); hint(); wake(); };
  }
}

/* ---------- the war ---------- */
function war(r) { // both castles stand
  const first = !R; R = r; phase = 'aim'; pull = null; path = []; field = new Field(R); field.onHit = thud; hold = null; $('clock').hidden = $('done').hidden = $('spin').hidden = true;
  if (R.fell >= 0) return ended();
  const who = turnOf(R.n), A = R.A[me].map((k) => LIST[k]); if (!A.includes(pick)) pick = heaviest(A);
  aimAt = frame(); hud(); tray(); hint(); stitchAhead();
  const hard = shotsBy(who, R.n) === RULES.angry && turnOf(R.n) === G.first ? 'From now on every shot hits harder' : '';
  if (who === me) { say('Your shot', hard || (R.n < 2 ? 'Pull back anywhere, then let go' : '')); if (!first) sound.yours(); } else { say(mode === 'cpu' ? 'The computer aims' : 'They’re aiming', hard); if (mode === 'cpu') botTurn(); }
  if (first) sound.horn(); wake();
}
const heaviest = (A) => A.reduce((best, k) => (bulk(k) > bulk(best) ? k : best), 'turnip');
const bulk = (k) => KINDS[k].d * KINDS[k].parts.reduce((s, p) => s + (p.length === 3 ? Math.PI * p[2] ** 2 : 4 * p[2] * p[3]), 0);
function hint() { text($('hint'), phase === 'aim' && turnOf(R.n) === me ? `Loaded: ${KINDS[pick].a}. Heavy things hit harder.` : got); }
let got = '';
function botTurn() {
  const n = R.n, rnd = dice(G.seed + n * 31 + 9), kind = botPick(R.A[1].map((k) => LIST[k]), rnd), s = botAim(field, 1, kind, windOf(G.seed, n), 1.7, rnd); arm = [0, 0]; botLoad = kind;
  const t0 = performance.now(), wind = () => { if (phase !== 'aim' || R.n !== n || mode !== 'cpu') return; const t = Math.min(1, (performance.now() - t0 - 700) / 900); arm[1] = Math.max(0, t) * ((s.v - RULES.slow) / (RULES.fast - RULES.slow)); wake(); if (t < 1) later(wind, 30); else later(() => { if (phase === 'aim' && R.n === n) shoot(shotOf(s.kind, s.v, s.a)); }, 250); };
  wind();
}
let botLoad = 'turnip', theirLoad = 'turnip';
const shotOf = (kind, v, a) => ({ m: G.m, n: R.n, k: LIST.indexOf(kind), v: Math.round(v * 1000), a: Math.round(a * 10000) });
function fire() {
  const p = pull; pull = null; arm[me] = 0;
  if (!p || p.power < 0.04 || phase !== 'aim' || turnOf(R.n) !== me) return wake();
  const f = shotOf(pick, RULES.slow + p.power * (RULES.fast - RULES.slow), p.angle);
  if (mode === 'net') link.set('f', f); if (phase === 'aim') shoot(f);
}
function shoot(f) {
  const who = turnOf(f.n), kind = LIST[f.k]; phase = 'shot'; flash = f; arm = [0, 0]; acc = 0; path = []; field = new Field(R); field.onHit = thud; got = '';
  field.fire(who, kind, f.v / 1000, f.a / 10000, windOf(G.seed, f.n), anger(shotsBy(who, f.n))); field.cry = false; sound.fling(); say(); $('tray').innerHTML = ''; text($('hint'), `${who === me ? 'You' : mode === 'cpu' ? 'The computer' : 'They'} threw ${KINDS[kind].a}.`); hud(); wake();
}
/* The shot has played out here. What came off a castle is its owner's ammo now */
function settled() {
  const who = turnOf(R.n), A = R.A.map((a) => [...a]), used = A[who].indexOf(flash.k), came = [[], []]; if (used >= 0) A[who].splice(used, 1);
  for (const i of [0, 1]) for (const o of field.loose(i)) { const p = o.body.getPosition(); fading.push({ kind: o.kind, x: p.x, y: p.y, a: o.body.getAngle(), t: 0 }); came[i].push(o.kind); A[i].push(LIST.indexOf(o.kind)); field.remove(o); }
  lastPath[who] = path; path = [];
  const mineNow = listed(came[me]), theirs = listed(came[1 - me]); got = mineNow ? `You can now throw ${mineNow}.` : theirs ? `${mode === 'cpu' ? 'The computer' : 'They'} can now throw ${theirs}.` : 'Nothing came off.';
  const r = { m: G.m, n: R.n + 1, P: [...field.castle(0), ...field.castle(1)], K: field.kingsNow(), A, fell: field.fell };
  if (mode === 'cpu') war(r); else if (who === me) { link.set('r', r); if (phase === 'shot') war(r); } else { phase = 'held'; sync(link); }
}
function ended() {
  phase = 'over'; const t = tally(); hud(); $('tray').innerHTML = ''; text($('hint'), ''); aimAt = fallenView(); const won = R.fell !== me;
  say(won ? 'Their king has fallen!' : 'Your king has fallen!', t.champ >= 0 ? '' : `${won ? 'You win' : mode === 'cpu' ? 'The computer wins' : 'They win'} round ${roundNo()}`); won ? sound.won() : sound.lost(); wake();
  const at = R; later(() => { if (phase !== 'over' || R !== at) return; if (t.champ >= 0) endCard(); else onward(); }, t.champ >= 0 ? 2600 : 3800);
}
/* On to the next round by itself. On two phones, once both have seen this one end */
function onward() { if (mode === 'cpu') cpuGame(nextRound(Date.now() + LEAD)); else if (link && link.get('again-' + link.role) !== G.m) link.set('again-' + link.role, G.m); }

/* ---------- what you see ---------- */
const frame = () => {
  if (phase === 'build' || phase === 'built') { const s = Math.min(W / 8.8, H / 8.6); return { x: field.cx(me), y: H / 2 / s - 1.5, s }; }
  if (phase === 'home') { const s = Math.max(Math.min(W / 30.5, H / 12), W / 30.5); return { x: 0, y: s * 12 > H ? H / 2 / s - 1.4 : (0.14 * H) / s, s }; }
  const s = Math.min(W / 31, H / 11); return { x: 0, y: Math.min((0.37 * H) / s, H / 2 / s - 1.4), s };
};
const close = (i) => { const s = Math.min(W / 11, H / 9.5); return { x: field.cx(i), y: Math.max(H / 2 / s - 2.4, 1), s }; };
/* The fallen king, wherever he ended up, with his castle still in sight */
const fallenView = () => { const c = close(R.fell), x = R.K[R.fell][0] / 1000; return { ...c, x: Math.max(Math.min(c.x, x + 4), x - 4) }; };
const tall = () => H > W * 1.05 && (phase === 'aim' || phase === 'held');
/* How far the screen is between two steps of the physics */
const part = () => (phase === 'shot' || phase === 'build' || phase === 'built' ? Math.min(1, acc * 60) : 1);
function scene() {
  const now = part();
  const shot = field.shot, things = [], cats = [];
  for (const o of field.pieces) { if (phase === 'build' && o.owner !== me) continue; const p = field.seen(o, now), g = o.glide; things.push({ kind: o.kind, x: g ? p.x + g.x : p.x, y: g ? p.y + g.y : p.y, a: p.a }); }
  if (shot) things.push({ kind: shot.kind, ...field.seen(shot, now) });
  for (const f of fading) things.push({ ...f, y: f.y + f.t * 1.6, al: 1 - f.t });
  if (hold && hold.moved) { if (hold.land) things.push({ kind: hold.kind, x: hold.land.x, y: hold.land.y, a: hold.a, al: 0.5 }); things.push({ kind: hold.kind, x: hold.x, y: hold.y, a: hold.a, al: 0.95 }); }
  else if (hold && hold.slot == null) things.push({ kind: hold.kind, x: hold.x, y: hold.y, a: hold.a });
  const kings = field.kings.map((k, i) => { const { x, y, a } = field.seen(k, now); const danger = Math.abs(a) > 0.12 || (shot && !shot.hit && shot.by !== i && (i ? shot.body.getPosition().x > 0 : shot.body.getPosition().x < 0)); return { who: i, x, y, a, mood: k.fallen || Math.abs(a) > RULES.tip ? 'fallen' : danger ? 'worried' : 'calm' }; });
  if (phase !== 'build' && phase !== 'built') for (const i of [0, 1]) { const up = phase === 'aim' && turnOf(R.n) === i; cats.push({ who: i, arm: up ? 0.35 + (i === me ? arm[i] : armSeen) * 0.65 : 0, load: up ? (i === me ? pick : mode === 'cpu' ? botLoad : theirLoad) : null }); }
  const trails = []; if (path.length) trails.push({ dots: path, color: WOOL.ink, al: 0.45 });
  if (phase === 'aim' && turnOf(R.n) === me) {
    if (lastPath[me].length) trails.push({ dots: lastPath[me], color: TEAM[me], al: 0.4 });
    if (pull && pull.power >= 0.04) { const v = RULES.slow + pull.power * (RULES.fast - RULES.slow), dots = []; for (let t = 0.06; t < 0.85; t += 0.075) dots.push({ ...flight(me, v, pull.angle, windOf(G.seed, R.n), t), r: 4.6 - t * 3 }); trails.push({ dots, color: WOOL.ink }); }
  }
  return { things, kings, cats, bits, trails, wind: G && R ? windOf(G.seed, R.n) : 0.9 };
}
function paint() {
  const c = $('view'), d = Math.min(sharp, devicePixelRatio || 1); if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
  const g = c.getContext('2d'), sc = scene(); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingQuality = 'medium'; paintWorld(g, W, H, view, sc);
  if (tall() && view.s < W / 26) { // on a phone held upright there's room above for a closer look at the castle to hit
    const i = 1 - turnOf(R.n), top = $('big').offsetTop + $('big').offsetHeight + 12, h = Math.min(W * 0.58, H / 2 - (6.5 - view.y) * view.s - top), w = Math.min(W - 28, h * 1.45), s = Math.min(w / 9, h / 6.2);
    // it makes room when the dots of a steep throw would run behind it
    const aimed = sc.trails.at(-1), hidden = pull && pull.power >= 0.04 && aimed.dots.some((p) => H / 2 - (p.y - view.y) * view.s < top + h + 4);
    if (h > 90 && !hidden) { g.save(); g.translate((W - w) / 2, top); g.beginPath(); g.rect(0, 0, w, h); g.clip(); paintWorld(g, w, h, { x: field.cx(i), y: h / 2 / s - 0.9, s }, { ...sc, cats: [], trails: [], near: true }); g.restore(); g.strokeStyle = TEAM[i]; g.lineWidth = 4; g.strokeRect((W - w) / 2, top, w, h); }
  }
  if (pull && pull.power >= 0.02) { g.strokeStyle = WOOL.ink; g.lineWidth = 3; g.setLineDash([2, 7]); g.lineCap = 'round'; g.beginPath(); g.moveTo(pull.x0, pull.y0); g.lineTo(pull.x, pull.y); g.stroke(); g.setLineDash([]); g.fillStyle = TEAM[me]; g.beginPath(); g.arc(pull.x0, pull.y0, 7, 0, 7); g.arc(pull.x, pull.y, 11, 0, 7); g.fill(); }
}
function hud() {
  const t = G ? tally().w : [0, 0], n = names(), now = phase === 'aim' || phase === 'shot' ? turnOf(R.n) : -1;
  for (const i of [0, 1]) { text($('n' + i), n[i]); const p = $('w' + i); p.innerHTML = Array.from({ length: RULES.wins }, (_, k) => `<i class="${k < t[i] ? 'on' : ''}"></i>`).join(''); p.setAttribute('role', 'img'); p.setAttribute('aria-label', `${t[i]} of ${RULES.wins} rounds`); $('n' + i).parentNode.classList.toggle('now', now === i); }
  $('clock').hidden = phase !== 'build'; $('wind').hidden = phase !== 'aim' && phase !== 'shot';
  if (R) { const w = windOf(G.seed, R.n), l = 6 + (Math.abs(w) / RULES.wind) * 20, d = w < 0 ? -1 : 1; $('wind').querySelector('path').setAttribute('d', Math.abs(w) < 0.15 ? 'M24 10h12' : `M${30 - d * l} 10H${30 + d * l}M${30 + d * (l - 7)} 3L${30 + d * l} 10 ${30 + d * (l - 7)} 17`); }
}
function burst(x, y, colors, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 3.14, v = 2 + Math.random() * 5; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, r: 0.06 + Math.random() * 0.12, life: 0.5 + Math.random() * 0.5, color: colors[i % colors.length] }); } }
function thud(a, b, n) { for (const o of [a, b]) if (o?.kind && n > 2.5) sound.hit(KINDS[o.kind].snd, n); if (phase === 'shot' && field.shot && !field.cry && (a === field.shot || b === field.shot)) { field.cry = true; const p = field.shot.body.getPosition(); burst(p.x, p.y, [WOOL.gold, WOOL.bone, WOOL.rust], 12); } }

/* ---------- every frame, and none while nothing moves ---------- */
function tick(dt) {
  let more = false;
  if (phase === 'build') {
    const t = builtFor(), all = seconds(), s = Math.ceil(all - t / 1000); more = true;
    if (t < 0) say(`Round ${roundNo()}: ${all} seconds`, `Build a castle around your king, in ${Math.ceil(-t / 1000)}`); else if (ticked === 99) { say(); ticked = 98; }
    text($('clock'), String(Math.max(0, Math.min(all, s)))); $('clock').classList.toggle('late', s <= 5);
    if (s <= 5 && s > 0 && s < ticked) { ticked = s; sound.tick(s); }
    if (t >= all * 1000) finishBuild();
  }
  if (phase === 'build' || phase === 'built') {
    acc = Math.min(0.1, acc + dt); for (; acc >= 1 / 60; acc -= 1 / 60) field.step();
    if (phase === 'built' && !mine) more = true;
    for (const o of field.pieces) if (o.glide) { const k = Math.exp(-dt * 28); o.glide.x *= k; o.glide.y *= k; if (Math.abs(o.glide.x) + Math.abs(o.glide.y) < 0.01) o.glide = null; }
    if (phase === 'build') { const off = field.loose(me).filter((o) => { o.off = (o.off || 0) + dt; return o.off > 0.9; }); for (const o of off) { field.remove(o); left.push(o.kind); turned.push(0); } if (off.length) { tray(); keepBuild(); } }
  }
  if (phase === 'shot') {
    more = true; const lean = field.kings.some((k) => !k.fallen && !k.body.isStatic() && Math.abs(k.body.getAngle()) > 0.28), slow = lean ? 0.35 : 1;
    if (lean && !field.gasped) { field.gasped = true; sound.gasp(); }
    acc = Math.min(0.1, acc + dt * slow); const s = field.shot;
    for (; acc >= 1 / 60 && phase === 'shot'; acc -= 1 / 60) {
      const did = field.play(); if (field.shot && !field.shot.hit && field.steps % 5 === 0) { const p = field.shot.body.getPosition(); path.push({ x: p.x, y: p.y, r: 1.8 }); }
      if (did === 'crumble') { const p = field.spent; if (Math.abs(p.x) < 30) { burst(p.x, p.y, [WOOL.brown, WOOL.bone, WOOL.gold], 14); sound.put('wood'); } } else if (did === 'done') { settled(); break; }
    }
    if (phase === 'shot') { const p = s?.body.getPosition() && field.seen(s, part()); aimAt = s && field.shot && !s.hit ? (() => { const k = Math.min(W / 17, H / 11); return { x: p.x, y: Math.max(p.y, H / 2 / k - 2.4), s: k }; })() : close(field.fell >= 0 ? field.fell : p ? (p.x > 0 ? 1 : 0) : view.x > 0 ? 1 : 0); }
  }
  if (phase === 'aim') { const gap = arm[1 - me] - armSeen; if (Math.abs(gap) > 0.004) { armSeen += gap * (1 - Math.exp(-dt * 9)); more = true; } else armSeen = arm[1 - me]; } else armSeen = 0;
  bits = bits.filter((b) => { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 12 * dt; b.a += dt * 6; return b.life > 0; }); fading = fading.filter((f) => (f.t += dt * 1.3) < 1);
  if (aimAt) { const k = 1 - Math.exp(-dt * (phase === 'shot' ? 5 : 4)); for (const q of ['x', 'y', 's']) view[q] += (aimAt[q] - view[q]) * k; if (Math.abs(aimAt.x - view.x) * view.s < 0.4 && Math.abs(aimAt.y - view.y) * view.s < 0.4 && Math.abs(aimAt.s / view.s - 1) < 0.002) { view = { ...aimAt }; aimAt = null; } else more = true; }
  return more || bits.length || fading.length || field.pieces.some((o) => o.glide);
}
/* Stitches every picture the next shot can need, a few at a time while someone aims, so none is made in mid-flight */
let ahead = 0;
function stitchAhead() {
  clearTimeout(ahead); const jobs = [];
  for (const big of [99, 1]) {
    for (const k of new Set(['turnip', ...R.P.map((r) => LIST[r[1]]), ...R.A.flat().map((n) => LIST[n])])) jobs.push(() => pieceImg(k, big));
    for (const i of [0, 1]) for (const mood of ['calm', 'worried', 'fallen']) jobs.push(() => kingImg(i, mood, big));
    jobs.push(() => pic('floor', drawFloor, 780, 90, big));
  }
  const some = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 5) jobs.shift()(); if (jobs.length) ahead = setTimeout(some, 30); };
  ahead = setTimeout(some, 60);
}
/* A phone that can't keep up gets a slightly coarser picture instead of a stuttering one */
let sharp = 2, slowFrames = 0, countedFrames = 0;
function watchSpeed(gap) {
  if (phase !== 'shot' || gap > 250) return;
  countedFrames++; if (gap > 24) slowFrames++;
  if (countedFrames >= 45) { if (slowFrames > 14 && sharp > 1) sharp -= 0.5; countedFrames = slowFrames = 0; }
}
let raf = 0, last = 0;
function loop(now) { raf = 0; watchSpeed(now - last); const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; const more = tick(dt); paint(); if (more && !document.hidden) wake(true); }
function wake(on) { if (raf) return; if (!on) last = performance.now() - 16; raf = requestAnimationFrame(loop); }
function size() { W = $('stage').clientWidth; H = $('stage').clientHeight; if (!W || !H) return; if (phase !== 'shot') { view = phase === 'over' ? fallenView() : frame(); aimAt = null; } wake(); }
new ResizeObserver(size).observe($('stage'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); wake(); } else if (hold) { hold.moved = hold.moved && !hold.out; drop(); } });

/* ---------- touch, mouse and keys ---------- */
$('view').addEventListener('pointerdown', (e) => {
  if (e.button === 2 && hold) return turnHold(); if (e.button || !over.hidden || !$('wait').hidden) return; sound.wake(); const p = where(e);
  if (phase === 'build' && !hold) {
    const w = world(p.px, p.py), o = field.at(w.x, w.y, me); if (!o) return; const at = o.body.getPosition(), a = Math.abs(Math.round(o.body.getAngle() / (Math.PI / 2))) % 2 ? Math.PI / 2 : 0;
    field.remove(o); for (const q of field.pieces) q.body.setAwake(true); grab(o.kind, a, e, { dx: (at.x - w.x) * view.s, dy: -(at.y - w.y) * view.s }); hold.lift = e.pointerType === 'mouse' ? 0 : 40;
  } else if (phase === 'aim' && turnOf(R.n) === me && !pull) { pull = { id: e.pointerId, x0: p.px, y0: p.py, x: p.px, y: p.py, power: 0, angle: 0.7 }; wake(); }
});
function movePull(e) {
  const p = where(e), dir = me ? -1 : 1, dx = (pull.x0 - p.px) * dir, dy = p.py - pull.y0, len = Math.hypot(dx, dy), full = Math.max(110, Math.min(W, H) * 0.36); pull.x = p.px; pull.y = p.py;
  pull.power = Math.min(1, Math.max(0, (len - 12) / full)); pull.angle = Math.max(0, Math.min(1.5, dx < 0 && dy <= 0 ? 0 : Math.atan2(dy, dx))); if (dx < 0 && dy <= 0) pull.power = 0;
  told();
}
function told() { arm[me] = pull.power; if (mode === 'net') link.pos(pull.power, LIST.indexOf(pick) / 20); wake(); }
addEventListener('pointermove', (e) => { if (hold?.id === e.pointerId) moveHold(e); else if (pull?.id === e.pointerId) movePull(e); });
addEventListener('pointerup', (e) => { if (hold?.id === e.pointerId) drop(); else if (pull?.id === e.pointerId) fire(); });
addEventListener('pointercancel', (e) => { if (hold?.id === e.pointerId) drop(); else if (pull?.id === e.pointerId) { pull = null; arm[me] = 0; wake(); } });
addEventListener('contextmenu', (e) => { if (phase !== 'home') e.preventDefault(); });
$('spin').onpointerdown = (e) => { e.preventDefault(); turnHold(); };
addEventListener('keydown', (e) => {
  if (!over.hidden) { if (e.key === 'Escape' && $('shut')) closeCard(); return; }
  if (e.target.tagName === 'INPUT') return;
  if (phase === 'build' && hold && (e.key === 'r' || e.key === 'R' || e.key === ' ')) { e.preventDefault(); return turnHold(); }
  if (phase !== 'aim' || turnOf(R.n) !== me || !/^Arrow|^Enter$|^ $/.test(e.key) || e.target.tagName === 'BUTTON' && !/^Arrow/.test(e.key) || !$('wait').hidden) return;
  e.preventDefault(); sound.wake();
  if (!pull) pull = { id: 'keys', x0: W / 2, y0: H / 2, x: W / 2, y: H / 2, power: 0.6, angle: 0.8 }; else if (e.key === 'Enter' || e.key === ' ') return e.repeat ? 0 : fire();
  const dir = me ? -1 : 1; if (e.key === 'ArrowUp') pull.angle += 0.02; if (e.key === 'ArrowDown') pull.angle -= 0.02; if (e.key === 'ArrowRight') pull.power += 0.015; if (e.key === 'ArrowLeft') pull.power -= 0.015;
  pull.angle = Math.max(0, Math.min(1.5, pull.angle)); pull.power = Math.max(0.05, Math.min(1, pull.power)); const l = 12 + pull.power * Math.max(110, Math.min(W, H) * 0.36); pull.x = pull.x0 - dir * Math.cos(pull.angle) * l; pull.y = pull.y0 + Math.sin(pull.angle) * l; told();
});

/* ---------- two phones ---------- */
const KEY = 'sixty-second-castle-2', KEEP = 2 * 3600e3;
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const good = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));
const clean = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const other = (role) => (role === 'host' ? 'guest' : 'host');
const whole = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b, kindNo = (v) => whole(v, 0, LIST.length - 1);
const spot = (x, y, a) => whole(x, -60000, 60000) && whole(y, -5000, 60000) && whole(a, -1e6, 1e6);
function goodRows(P, max) { return Array.isArray(P) && P.length <= max && P.every((r) => Array.isArray(r) && r.length === 5 && whole(r[0], 0, 1) && kindNo(r[1]) && spot(r[2], r[3], r[4])); }
const goodAmmo = (A) => Array.isArray(A) && A.length <= 28 && A.every(kindNo), two = (v, max) => Array.isArray(v) && v.length === 2 && v.every((n) => whole(n, 0, max)), isM = (m) => whole(m, 1, 1e6);
const valid = (key, v) => {
  if (key === 'g') return !!v && isM(v.m) && whole(v.seed, 0, 4294967295) && whole(v.t0, 0, 1e14) && whole(v.first, 0, 1) && two(v.w, RULES.wins - 1) && two(v.s, 1e6) && two(v.W, 1e5) && two(v.S, 1e6);
  if (/^c-(host|guest)$/.test(key)) return Array.isArray(v) && v.length === 3 && isM(v[0]) && Array.isArray(v[1]) && goodRows(v[1].map((r) => (Array.isArray(r) ? [0, ...r] : 0)), 14) && goodAmmo(v[2]);
  if (key === 'f') return !!v && isM(v.m) && whole(v.n, 0, 1e4) && kindNo(v.k) && whole(v.v, RULES.slow * 1000, RULES.fast * 1000) && whole(v.a, 0, 15000);
  if (key === 'r') return !!v && isM(v.m) && whole(v.n, 1, 1e4) && goodRows(v.P, 28) && Array.isArray(v.K) && v.K.length === 2 && v.K.every((k) => Array.isArray(k) && spot(...k)) && Array.isArray(v.A) && v.A.length === 2 && v.A.every(goodAmmo) && whole(v.fell, -1, 1);
  return /^again-(host|guest)$/.test(key) && whole(v, 0, 1e6);
};
let link = null, curM = 0, saved = '', lock = null;
function enter({ code, role, id = newId(), peer = null, state = {} }) {
  const safe = {}; for (const [k, e] of Object.entries(state)) if (Array.isArray(e) && valid(k, e[0])) safe[k] = e;
  mode = 'net'; saved = ''; curM = 0;
  link = new Link({ code, role, id, peer, state: safe, valid, onpos: (x, y) => { if (phase === 'aim' && turnOf(R.n) !== me) { arm[1 - me] = Math.max(0, Math.min(1, x)); const k = LIST[Math.round(y * 20)]; if (k) theirLoad = k; wake(); } } });
  link.onchange = sync;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  write(sessionStorage, KEY, { code, role, id, peer, state: safe, at: Date.now() }); awake(); sync(link);
}
function goHome() {
  timers.forEach(clearTimeout); timers = []; mode = phase = 'home'; G = R = hold = pull = null; path = []; lastPath = [[], []]; bits = []; fading = []; body.className = 'home'; say(); shut(); $('wait').hidden = true; $('spin').hidden = true;
  field = new Field(HOME); size(); showRecord();
}
async function showRecord() { let top = null; try { [top] = await board.top(); } catch {} text($('record'), top ? `Most wins: ${top.name}, ${top.level}` : '30 seconds, one pile of junk, one king'); }
function leave(note = '') { link = null; lock?.release().catch(() => {}); lock = null; write(sessionStorage, KEY, null); write(sessionStorage, KEY + '-build', null); goHome(); if (note) phonesCard(note); }
const WORDS = {
  connecting: () => 'Connecting…',
  waiting: (l) => (l.role === 'host' ? 'Waiting for the other phone' : `Looking for ${l.code}. Check the code, and ask the other player to keep the game open.`),
  away: () => 'The other phone is locked or in another app.',
  lost: () => 'Lost the other phone. Waiting for it to come back.',
  left: () => 'The other player left the game.',
};
let busy = false, again = false;
function sync(l) { // setting something in here calls back at once, so take turns
  if (l !== link) return;
  if (busy) { again = true; return; }
  busy = true; try { do { again = false; look(l); } while (again && l === link); } finally { busy = false; }
}
function look(l) {
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has two players.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  const host = l.role === 'host', t0 = Math.round(l.now()) + LEAD;
  if (host && l.status === 'linked' && !l.get('g')) l.set('g', firstRound(t0));
  let g = l.get('g');
  if (!l.peer || !g || !l.timed) { if (phase !== 'home') { link = null; goHome(); link = l; mode = 'net'; curM = 0; } return inviteCard(); }
  if (host && phase === 'over' && curM === g.m && ROLES.every((r) => l.get('again-' + r) === g.m)) { l.set('g', nextRound(t0)); g = l.get('g'); }
  if (g.m !== curM) {
    curM = g.m; const c = l.get('c-' + l.role), done = c && c[0] === g.m; startBuild(g, host ? 0 : 1);
    if (done) { phase = 'built'; mine = {}; $('done').hidden = $('clock').hidden = true; $('tray').innerHTML = ''; field = new Field({ P: c[1].map((r) => [me, ...r]) }); say('Castle finished', 'Waiting for theirs'); text($('hint'), ''); }
  }
  const r = l.get('r'), f = l.get('f'), now = r && r.m === g.m ? r : null;
  if (phase === 'built' && mine) {
    const C = ROLES.map((q) => l.get('c-' + q));
    if (now) war(now); else if (C.every((c) => c && c[0] === g.m)) war({ n: 0, P: C.flatMap((c, i) => c[1].map((row) => [i, ...row])), K: null, A: C.map((c) => c[2]), fell: -1 });
  }
  if (phase === 'held' && now && now.n > R.n) war(now);
  if (phase === 'aim') {
    if (f && f.m === g.m && f.n === R.n) { if (!pull || turnOf(R.n) !== me) shoot(f); } else if (now && now.n > R.n) war(now);
  }
  const trouble = l.status !== 'linked' ? (WORDS[l.status] || WORDS.connecting)(l) : ''; $('wait').hidden = !trouble; text($('waitword'), trouble);
  if ($('foot')) text($('foot'), trouble ? '' : l.get('again-' + l.role) === g.m ? 'Waiting for the other player' : l.get('again-' + other(l.role)) === g.m ? 'The other player wants a rematch' : '');
  const all = JSON.stringify([l.peer, l.state]);
  if (all !== saved) { saved = all; saveSoon ||= setTimeout(keepGame, 400); }
}
/* Saving can hold up the picture for a moment, so never right when a shot is fired */
let saveSoon = 0;
function keepGame() { clearTimeout(saveSoon); saveSoon = 0; const l = link; if (!l || l.closed) return; const game = { code: l.code, role: l.role, id: l.id, peer: l.peer, state: l.state, at: Date.now() }; write(sessionStorage, KEY, game); write(localStorage, KEY, game); }
addEventListener('pagehide', () => saveSoon && keepGame());
async function awake() { try { if (mode !== 'home' && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- cards ---------- */
let card = '', opened = 0;
function panel(name, html) { card = name; opened = performance.now(); over.innerHTML = `<div class="panel">${html}</div>`; over.hidden = false; over.scrollTop = 0; over.focus({ preventScroll: true }); }
function shut() { card = ''; over.hidden = true; over.innerHTML = ''; }
function closeCard() { shut(); if (phase === 'over' && tally().champ >= 0) return endCard(); if (link && phase === 'home') return sync(link); wake(); }
const quit = () => (link ? link.end('left') : goHome());
const firstRound = (t0) => ({ m: 1, seed: newSeed(), t0, first: newSeed() % 2, w: [0, 0], s: [0, 0], W: [0, 0], S: [0, 0] });
const cpuGame = (g) => { mode = 'cpu'; startBuild(g, 0); };
function phonesCard(note = '') {
  const old = read(localStorage, KEY), back = old && good(old.code) && Date.now() - old.at < KEEP;
  panel('phones', `<h2>Two phones</h2><p>Each of you builds and shoots on your own phone. One starts and reads out the code, the other joins.</p>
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
const wins = (n) => (n === 1 ? '1 win' : `${n} wins`), shots = (n) => (n === 1 ? '1 shot' : `${n} shots`);
let savedFor = null;
function endCard() {
  const v = 1 - R.fell, t = tally(), won = v === me, own = t.W[me], keep = mode === 'net' && won;
  panel('end', `<h2 class="${v ? 'blue' : 'red'}">${won ? 'You win' : mode === 'cpu' ? 'The computer wins' : 'They win'} the match, ${t.w[v]} to ${t.w[1 - v]}</h2>
    <p>${won ? 'Long live your king.' : 'Your king is face down in the grass.'} ${won ? 'You' : mode === 'cpu' ? 'The computer' : 'They'} fired ${shots(t.s[v])}. Matches won: you ${own}, ${mode === 'cpu' ? 'the computer' : 'them'} ${t.W[1 - me]}.</p>
    ${keep ? (savedFor === R ? '<p class="note">Saved.</p>' : `<form id="save"><input id="name" maxlength="16" placeholder="Name" aria-label="Name for the leaderboard" autocomplete="off" enterkeyhint="done"><button>Save ${wins(own)}</button></form><p class="note" id="msg"></p>`) : ''}
    <button id="again" class="main">Rematch</button>${mode === 'net' ? '<p class="note" id="foot" role="status"></p>' : ''}<div class="row"><button id="tostart">${mode === 'net' ? 'Leave' : 'Start screen'}</button>${ALL_GAMES}</div>`);
  $('again').onclick = () => { if (performance.now() - opened < 400) return; if (mode === 'cpu') return cpuGame(nextRound(Date.now() + LEAD)); $('again').disabled = true; link.set('again-' + link.role, G.m); };
  if (mode === 'net') $('again').disabled = link.get('again-' + link.role) === G.m;
  $('tostart').onclick = quit;
  if ($('save')) {
    $('name').value = board.name; const at = R;
    $('save').onsubmit = async (e) => {
      e.preventDefault(); const name = board.clean($('name').value), m = $('msg'), b = e.target.querySelector('button'); if (!name) { m.textContent = 'Type a name first.'; return; }
      b.disabled = true; m.className = 'note'; m.textContent = 'Saving';
      try { await board.post(name, Math.max(1, 1000 - t.S[me]), own); savedFor = at; if (m.isConnected) { e.target.remove(); m.textContent = 'Saved.'; } } catch { b.disabled = false; m.className = 'note bad'; m.textContent = 'That didn’t save. Try again.'; }
    };
  }
  if (link) sync(link);
}
async function boardCard() {
  panel('board', '<h2>Most wins</h2><p class="note" id="msg">Loading</p><ol id="rows"></ol><button id="shut" class="main">Back</button>'); $('shut').onclick = closeCard;
  try {
    const rows = await board.top(); if (!$('rows')) return;
    $('msg').textContent = rows.length ? 'Matches won against one friend in one sitting. Fewer shots break ties' + (board.online ? '.' : '. Saved on this phone for now.') : 'No wins saved yet. Beat a friend on two phones to save yours.';
    rows.forEach((r, i) => { const li = document.createElement('li'); [i + 1, r.name, `${wins(r.level)}, ${shots(1000 - r.score)}`].forEach((w) => li.append(Object.assign(document.createElement('span'), { textContent: w }))); $('rows').append(li); });
  } catch { if ($('msg')) $('msg').textContent = 'The list can’t be reached right now.'; }
}
function helpCard() {
  panel('help', `<h2>How to play</h2><div class="how">
    <p><b>The goal</b>Knock over the other king before they knock over yours. A king falls when he tips over or gets pushed off his stone floor. That wins the round, and the first to ${RULES.wins} rounds wins the match.</p>
    <p><b>Build fast</b>You get ${RULES.build[0]} seconds in round 1, then ${RULES.build.slice(1, -1).join(', ')} and ${RULES.build.at(-1)}. You both get the same pile of junk. Drag pieces up around your king. The faint copy shows where a piece will land. Tap a piece to turn it, or use the Turn button while you hold it. Drag it back down to take it out.</p>
    <p><b>Shoot</b>Take turns. Pull back anywhere on the screen, like a slingshot, and let go. Pull further for more power. The dots show how it starts, and the faint line is your last shot. Check the wind, it changes every turn.</p>
    <p><b>Ammo</b>Junk you left out is your first ammo. Whatever gets knocked off your castle becomes your ammo too, so a hit arms the other player. Turnips never run out, but they’re light.</p>
    <p><b>Play it well</b>The table fits over the king. A king wedged in tight is hard to tip, so clear the junk around him first. After ${RULES.angry} shots each, every shot hits harder.</p>
    <p><b>On a computer</b>Use the mouse, and R to turn a piece you hold. You can also aim with the arrow keys and shoot with Enter.</p>
    </div>${phase === 'build' ? '<p class="note">The clock keeps running while you read this.</p>' : ''}<div class="row"><button id="shut" class="main">Got it</button>${phase === 'home' ? '' : `<button id="quit">${link ? 'Leave this game' : 'Start screen'}</button>`}</div>`);
  $('shut').onclick = closeCard; if ($('quit')) $('quit').onclick = quit;
}
$('phones').onclick = () => { sound.wake(); phonesCard(); };
$('cpu').onclick = () => { sound.wake(); cpuGame(firstRound(Date.now() + LEAD)); };
$('done').onclick = () => { if (phase === 'build' && builtFor() > 0) finishBuild(); };
$('scores').onclick = boardCard; $('help').onclick = () => (card === 'help' ? closeCard() : helpCard()); $('waitleave').onclick = quit;
const paintMute = () => { $('waves').style.display = sound.off ? 'none' : ''; $('mute').setAttribute('aria-label', sound.off ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { sound.wake(); sound.toggle(); paintMute(); };

function open() { // an invite link joins at once, and a page that reloaded goes on where it was
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); } else if (!link && old && good(old.code)) enter(old);
}
addEventListener('hashchange', open);
$('stage').style.backgroundImage = `url(${cloth()})`; paintMute(); goHome(); open();
