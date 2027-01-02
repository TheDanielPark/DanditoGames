/* Order Up: the lessons before a night. Each one is done by hand on the real station, and shown once in each kitchen.
   L is the lesson that's open: { list, i, kind, ... }. taught holds the ones this phone has had in this kitchen. */
let L = null, taught = new Set();
const TEACH = [ // for every station the dish to make, the pans that may be used, and what to do now: [words, x, y of the ring]
  { goal: dish(0, 0, 1), pans: () => [0], more: 'Take it off sooner for rare, later for well done. You can cook two things at once.',
    now(s) { const i = s.slots.findIndex(Boolean), o = s.slots[i], g = TUNE.grill; if (!o) return ['Tap Steak to put it on the grill', s.binX(0)[0], s.binY]; const at = [s.slotX(i), s.mid];
      if (o.burnt) return ['Burnt! Tap it to bin it, then try again', ...at]; if (!o.side) return o.t < g.flip ? ['Wait until it says Flip'] : ['Now tap the steak to flip it', ...at];
      const d = s.state(o); return d < 2 ? ['Wait until it says Medium'] : d === 2 ? ['Medium! Tap it to take it off', ...at] : ['Too long. Take it off and try another', ...at]; } },
  { goal: dish(1, 0, 0), pans: () => [0], more: 'Hold it longer for extra crispy, but not too long, or it burns.',
    now(s) { const at = [s.W / 2, s.mid]; if (s.load < 0) return ['Tap Fries to fill the basket', s.binX(0)[0], s.binY]; if (s.d === 3) return ['Burnt! Press Bin it and try again']; if (s.d === 2) return s.holding ? ['That’s extra crispy. Let go'] : ['We need golden this time. Press Bin it']; return s.holding ? [s.d < 1 ? 'Keep holding until it says Golden' : 'Golden! Let go'] : s.d < 1 ? ['Press the basket and keep holding', ...at] : ['Just right. Press Done']; } },
  { goal: dish(2, 0, 0), pans: () => [0], more: 'Five chops make slices, ten make dice. Keep going after that and it turns to mush.',
    now(s) { const p = TUNE.prep; if (s.on < 0) return ['Tap Tomato to put it on the board', s.binX(0)[0], s.binY]; if (s.c < p.sliced) return [`Tap the board to chop. ${p.sliced - s.c} to go`, s.W / 2, s.mid]; return s.c === p.sliced ? ['Sliced! Press Done'] : ['We need slices, not dice. Press Bin it']; } },
  { goal: dish(3, 2, 1), pans: (s) => s.pot < 0 ? [2] : s.hot < 2 ? [3] : [], stop: (s) => s.hot === 2 ? 'Two chilies is right for hot' : 'Noodles this time', more: 'One chili is mild, two is hot, three is flaming. Four is too much for anyone.',
    now(s) { if (s.pot < 0) return ['Tap Noodles to fill the pot', s.binX(2)[0], s.binY]; if (s.hot < 2) return [s.hot ? 'One more chili makes it hot' : 'Tap Chili. We need two for hot', s.binX(3)[0], s.binY]; return s.done ? ['Stirred! Press Done'] : ['Stir: draw circles in the pot with your finger', s.W / 2, s.mid, s.r * .7]; } },
  { goal: dish(4, 1, 0), pans: (s) => [0, 2].filter((i) => !s.on.includes(i)), stop: () => 'Mushroom and pepperoni this time', more: 'Two pizzas fit in the oven. Don’t forget them, or they burn.',
    now(s) { const i = s.slots.findIndex(Boolean), o = s.slots[i], [t, h] = s.mouth; if (o) { const at = [s.slotX(i), t + h * .6]; return o.burnt ? ['Burnt! Tap it to bin it, then try again', ...at] : o.t < TUNE.oven.done ? ['Wait until it’s baked'] : ['Done! Tap it to take it out', ...at]; }
      if (!s.on.includes(0)) return ['Tap Mushroom', s.binX(0)[0], s.binY]; if (!s.on.includes(2)) return ['Now tap Pepperoni', s.binX(2)[0], s.binY]; return ['Tap the pizza to bake it', s.W / 2, s.doughY]; } },
  { goal: dish(5, 0, 0), pans: () => [0], stop: () => 'Cola this time', more: 'For a large, fill it to the top line. Pour past that and it spills.',
    now(s) { const b = TUNE.bar; if (s.bad()) return ['Spilled! Press Bin it and try again']; if (s.pour >= 0) return [s.full < b.small[0] ? 'Keep holding until it reaches Small' : 'Let go!']; if (s.full > b.small[1]) return ['Too much for a small. Press Bin it']; return s.ready() === null ? ['Press Cola and keep holding', s.tapX(0), 26] : ['Right on the line. Press Done']; } },
];
const WORDS = {
  two: ['Two stations', 'You run two stations. Switch with the two buttons above your station. Food keeps cooking while you’re away, and a red button means something there needs you.'],
  look: ['The inspector', 'When the red bar says the inspector is coming, finish up fast. Then nobody touches their screen until they’ve gone. One touch costs all of you a heart.'],
  swap: ['Swapping stations', 'Halfway through tonight, everyone swaps stations. You get a warning a few seconds before. Anything still cooking is lost, so send it first.'],
  critic: ['The critic', 'The last order on every phone is for the critic. It pays three times the tips, and losing it costs two hearts.'],
  rat: ['The rat', 'Tap the rat three times to chase it off. If you don’t, it takes food from you.'],
  dark: ['Lights out', 'In the dark, hold your finger on the screen to see around it. Only one phone has the fuse box. If it’s yours, flip the switches in order, 1 to 4.'],
  fire: ['Grease fire', 'Everyone taps their own flames until they’re out. Nobody can cook until the last one is done, so shout at whoever is slow.'],
};
const lessonName = (key) => key[0] === 's' && key[1] >= 0 ? STATIONS[+key[1]].name : key === 'basics' ? 'Sending and serving' : WORDS[key][0];
function lessonsFor(g) {
  const plan = planOf(g), me = mySeat(), all = plan.posts[me].map((s) => 's' + s); all.splice(1, 0, 'basics'); if (plan.per === 2) all.push('two');
  all.push(...plan.troubles.map((t) => t.kind)); if (plan.swapAt < Infinity) all.push('swap', ...plan.swapped[me].map((s) => 's' + s)); if (g.night === 7) all.push('critic');
  return [...new Set(all)];
}

/* ---------- the card before a night ---------- */
const readyOf = (g, s) => s === mySeat() ? net.mine.rd === g.k : net.solo || recordOf(s)?.rd === g.k;
const markReady = () => { const g = net.g; if (g?.stage !== 'prep') return; for (const k of lessonsFor(g)) taught.add(k); net.set({ rd: g.k }); store(); };
function prep(g) {
  if (L && L.k === g.k) return; L = null;
  const [day, title, tip] = NIGHTS[g.night - 1], me = mySeat(), plan = planOf(g), fresh = lessonsFor(g).filter((k) => !taught.has(k)), ok = readyOf(g, me), slow = g.cast.filter((s) => !readyOf(g, s)), gone = net.solo ? [] : slow.filter((s) => s !== me && !awake(s));
  view('prep', `<p class="lead">${g.week > 1 ? `Week ${g.week}, ` : ''}${day}</p><h2 class="huge">${title}</h2><p class="pitch">${g.week > 1 && g.night < 3 ? 'Faster than last week, and anything can go wrong.' : net.solo && g.night === 1 ? 'Tap the food on your orders to ask Gus for it. Cook what he calls out, then tap him.' : tip}</p>
    <div class="posts">${plan.posts[me].map((s) => `<div><canvas data-s="${s}"></canvas><p>You’re on <b>${STATIONS[s].name}</b></p></div>`).join('')}</div>
    ${ok ? `<p class="lead" role="status">${net.status !== 'linked' ? 'Waiting for the phone that opened the kitchen' : slow.length ? `Waiting for ${esc(list(slow.map(nameOf)))}` : 'Here we go'}</p>${net.solo ? '' : crew(g, (s) => !g.cast.includes(s) ? '<em>next time</em>' : readyOf(g, s) ? '<em class="yes">ready</em>' : '<em>getting ready</em>')}`
      : fresh.length ? `<p class="small">New tonight: ${esc(fresh.map(lessonName).join(', '))}</p>${button('learn', 'Show me how')}${button('ready', 'Skip, I’m ready').replace('"b"', '"b plain"')}` : `${button('ready', 'I’m ready')}${button('learn', 'Show me how again').replace('"b"', '"b plain"')}`}
    ${!ok && !net.solo && slow.length < g.cast.length ? `<p class="small" role="status">${esc(list(g.cast.filter((s) => readyOf(g, s)).map(nameOf)))} ${g.cast.length - slow.length > 1 ? 'are' : 'is'} ready</p>` : ''}
    ${net.host && gone.length ? button('without', `Go on without ${esc(list(gone.map(nameOf)))}`).replace('"b"', '"b plain"') : ''}<p class="small">Lose ${plan.hearts} tables and dinner is ruined.</p>`);
  postPictures();
}
const PICS = [dish(0, 0, 1), dish(1, 0, 0), dish(2, 0, 0), dish(3, 2, 1), dish(4, 1, 0), dish(5, 2, 1)];
function postPictures() { for (const c of document.querySelectorAll('#main .posts canvas:not([style])')) { const pic = iconEl(PICS[+c.dataset.s], 96); pic.dataset.s = c.dataset.s; c.replaceWith(pic); } }

/* ---------- a lesson ---------- */
function learn() { const g = net.g, all = lessonsFor(g), fresh = all.filter((k) => !taught.has(k)); L = { k: g.k, list: fresh.length ? fresh : all, i: 0, said: '' }; lesson(); }
function lessonEnd() { sound.heat(0); sound.pour(false); L = null; if (net) changed(net); }
function lesson() {
  const key = L.list[L.i]; if (!key) return lessonEnd();
  const mate = net.g.cast.find((s) => s !== mySeat()); sound.heat(0); sound.pour(false); Object.assign(L, { key, mate, st: null, done: false, step: 0, hold: null, n: 0 });
  const later = key[1] >= 0 && !planOf(net.g).posts[mySeat()].includes(+key[1]);
  const head = `<p class="small">${L.i + 1} of ${L.list.length}${later ? '. Yours after the swap' : ''}</p><h2>${lessonName(key)}</h2>`, foot = `<button class="b" data-do="lnext" id="lnext" hidden>${L.i + 1 < L.list.length ? 'Next' : 'That’s it'}</button>${button('lskip', 'Skip the lessons').replace('"b"', '"b plain"')}`;
  const shout = (code) => `<div class="shout" style="--c:${COOKS[mate]}">${cook(mate)}<p><b>${esc(nameOf(mate))}</b>“${dishName(code)}, please!”</p></div>`;
  $('main').kept = null;
  if (key[1] >= 0) {
    L.at = +key[1]; L.t = TEACH[L.at]; view('teach', `${head}${shout(L.t.goal)}<p class="tell" id="tell" role="status"></p><div class="tstage" id="tstage"><canvas id="tview" aria-label="${lessonName(key)}"></canvas></div><div class="tact"><button id="tbin" data-do="tbin" hidden>Bin it</button><button id="tdone" data-do="tdone" hidden>Done</button></div>${foot}`);
    L.st = new MAKERS[L.at]({ sound, burnt() {}, cry() {}, say: (s) => tell(s, 1600), out: (code) => { if (code === L.t.goal) { learned(`${dishName(code)}, just right!`, L.t.more); return true; } sound.wrong(); tell(`That’s ${dishName(code).toLowerCase()}. Try again for ${dishName(L.t.goal).toLowerCase()}`, 2400); return true; } }, L.at);
    lessonFit(); lessonRun();
  } else if (key === 'basics') { view('teach', `${head}<p class="tell" id="tell" role="status"></p><div class="desk" id="desk"></div>${foot}`); basics(); }
  else {
    const play = { rat: `<button class="trat" data-do="lrat" aria-label="Rat">${RAT}</button>`, dark: `<div class="tb fuse"><div>${[3, 1, 4, 2].map((n) => `<button data-do="lfuse" data-v="${n}" aria-label="Switch ${n}"><i></i><b>${n}</b></button>`).join('')}</div></div>`, fire: `<div class="tb fire"><button data-do="lfire" aria-label="Put the fire out">${flames()}<b>Tap! Tap! Tap!</b></button></div>`, look: `<div class="tb look">${INSPECTOR}</div>` }[key];
    view('teach', `${head}<p class="tell" id="tell" role="status">${WORDS[key][1]}</p>${play ? `<div class="tstage">${play}</div>` : ''}${foot}`); if (!play || key === 'look') learned();
  }
  scrollTo(0, 0);
}
const flames = () => [0, 1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 92 100" style="--i:${i}" aria-hidden="true"><path d="${FIRE[0]}" fill="#f2551b"/><path d="${FIRE[0]}" fill="#ffc23a" transform="translate(18 38) scale(.6)"/></svg>`).join('');
function tell(s, ms = 0) { const el = $('tell'); if (!el) return; text(el, s); if (ms) L.hush = performance.now() + ms; }
function learned(...words) { taught.add(L.key); store(); L.done = true; if (words.length) { sound.get(); html($('tell'), `<b>${esc(words[0])}</b> ${esc(words[1] || '')}`); } for (const id of ['tbin', 'tdone']) if ($(id)) $(id).hidden = true; $('lnext').hidden = false; }
/* sending food, then an own order: read it out, get the food, serve it */
function basics() {
  const { mate } = L, name = esc(nameOf(mate)), mine = dish(5, 1, 1), sent = TEACH[+(L.list.find((k) => k[1] >= 0) || 's0')[1]].goal, code = L.step ? mine : sent;
  const order = (got, full) => `<article class="ticket${full ? ' full' : ''}"><h3>Table 7</h3><div class="time"><i style="transform:scaleX(.8)"></i></div><ul><li class="it${got ? ' got' : ''}"><canvas data-c="${code}"></canvas><b>${dishName(code)}</b></li></ul>${full ? '<button class="serve" data-do="lserve">Serve</button>' : ''}</article>`;
  const [words, s] = [
    [`Finished food waits on your counter. ${nameOf(mate)} asked for this, so tap ${nameOf(mate)} to send it.`, `<div class="tcount"><canvas data-c="${code}"></canvas>${dishName(code)}</div><button class="tmate" data-do="lsend" style="--c:${COOKS[mate]}">${cook(mate)}<b>${name}</b></button>`],
    [net.solo ? 'This is one of your orders. Gus cooks it. With friends you read it out loud, here you tap the food.' : `This is one of your orders. Somebody else has the drinks, so say it out loud: “I need a ${dishName(mine).toLowerCase()}!”`, order(0, 0) + button('lsaid', net.solo ? 'Ask Gus' : 'I said it')],
    ['They heard you. It’s on the way.', order(0, 0)], ['It’s here! When everything on an order has come, tap Serve.', order(1, 1)],
  ][L.step];
  tell(words); html($('desk'), s); for (const c of $('desk').querySelectorAll('canvas[data-c]')) c.replaceWith(iconEl(+c.dataset.c, 40));
}
const step = (n) => { L.step = n; basics(); };
const DO_LESSON = {
  learn, ready: markReady, lskip: () => { for (const k of L.list) taught.add(k); store(); lessonEnd(); }, lnext: () => { L.i++; lesson(); },
  tdone: () => { const s = L.st, code = s?.ready(); if (code === null || code === undefined) return; s.k.out(code); s.clear(); }, tbin: () => { L.st?.clear(); sound.bin(); },
  lsend: () => { sound.send(); step(1); }, lsaid: () => { const at = L; step(2); setTimeout(() => { if (L === at && L.key === 'basics' && L.step === 2) { sound.get(); step(3); } }, 1300); },
  lserve: () => { sound.bell(); html($('desk'), ''); learned('Table 7 is happy!', 'The green bar on an order is their patience. When it runs out they leave, and you all lose a heart.'); },
  lrat: (v, b) => { if (L.done) return; L.n++; sound.whack(); b.classList.remove('ouch'); b.offsetWidth; b.classList.add('ouch'); if (L.n > 2) { b.style.left = '120%'; learned('It ran off!'); } else b.style.left = L.n === 1 ? '58%' : '8%'; },
  lfuse: (v, b) => { if (L.done) return; if (+v !== L.n + 1) { L.n = 0; for (const x of b.parentElement.children) x.classList.remove('up'); return sound.wrong(); } b.classList.add('up'); sound.click(); if (++L.n > 3) { sound.on(); learned('The lights are back on!'); } },
  lfire: (v, b) => { if (L.done) return; L.n++; sound.spray(); b.style.setProperty('--f', Math.max(0, 1 - L.n / TUNE.fire)); if (L.n >= TUNE.fire) { b.hidden = true; learned('Your side is out!'); } },
};
/* the station in a lesson: the real one, with a ring around what to touch */
function lessonFit() { const c = $('tview'), el = $('tstage'); if (!c || !L?.st) return; const w = el.clientWidth, h = el.clientHeight; c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); L.scale = Math.min(w / 360, h / 236, 1.9); L.st.size(w / L.scale, h / L.scale); }
let lraf = 0, lwas = 0;
function lessonRun() { if (!lraf) { lwas = performance.now(); lraf = requestAnimationFrame(lessonLoop); } }
function lessonLoop(now) {
  lraf = 0; const s = L?.st, c = $('tview'); if (!s || !c || page !== 'teach' || document.hidden) return; const dt = Math.min(.05, Math.max(0, (now - lwas) / 1000)); lwas = now;
  if ($('over').hidden) { s.time += dt; if (!L.done) s.update(dt); }
  const x = c.getContext('2d'), k = L.scale * DPR; x.setTransform(k, 0, 0, k, 0, 0); s.paint(x);
  if (!L.done) {
    const [words, a, b, r = 34] = L.t.now(s); if (!(L.hush > now)) tell(words);
    if (a !== undefined) { const p = 1 + Math.sin(now / 160) * .08; x.lineWidth = 9; x.strokeStyle = 'rgba(20,12,8,.6)'; circle(x, a, b, r * p); x.stroke(); x.lineWidth = 5; x.strokeStyle = '#ffd95a'; x.stroke(); }
    const bad = !!s.bad(), ready = s.ready(); $('tdone').hidden = ready !== L.t.goal; $('tbin').hidden = !(bad || (ready !== null && ready !== L.t.goal) || (L.at === 5 && s.full > TUNE.bar.small[1] && s.pour < 0) || (L.at === 2 && s.c > TUNE.prep.sliced)); sound.heat(s.heat());
  } else sound.heat(0);
  if (!L.done || s.live()) lraf = requestAnimationFrame(lessonLoop);
}
const lessonSpot = (e) => { const r = $('tview').getBoundingClientRect(); return [(e.clientX - r.left) / L.scale, (e.clientY - r.top) / L.scale]; };
addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'tview' || !L?.st || L.done || L.hold !== null) return; wakeSound(); const [a, b] = lessonSpot(e), s = L.st, i = L.at === 5 ? [0, 1, 2].sort((p, q) => Math.abs(a - s.tapX(p)) - Math.abs(a - s.tapX(q)))[0] : s.binAt(a, b);
  if (i >= 0 && !L.t.pans(s).includes(i)) { sound.wrong(); return tell(L.t.stop?.(s) || `${s.bins[L.t.pans(s)[0]].replace(/^./, (c) => c.toUpperCase())} this time`, 1500); }
  e.target.setPointerCapture?.(e.pointerId); L.hold = e.pointerId; L.hush = 0; s.press(a, b);
});
addEventListener('pointermove', (e) => { if (L?.st && L.hold === e.pointerId) L.st.move(...lessonSpot(e)); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (L && L.hold === e.pointerId) { L.hold = null; L.st?.let(); } });
addEventListener('blur', () => { if (L) { L.hold = null; L.st?.let(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && L?.st) lessonRun(); else sound.heat(0); });
addEventListener('resize', lessonFit);
