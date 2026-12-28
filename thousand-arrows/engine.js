/* Thousand Arrows: the rules and every number worth tuning. No page code, so it can be simulated on its own.
   The garden always has the same area, whatever the shape of the screen, so phones and computers play the same game.
   Distances are in garden units (the samurai is about 36 tall), times in seconds. */
const TUNE = {
  area: 200000, wall: 18,          // size of the garden, and how close to its edge you can get
  body: 4.5, shaft: 18, point: 1.6, // the size of the red crest that can be hit, and how much of an arrow can hit it
  keys: 245, slow: 115, drag: 460, // top speed with keys, with Shift held, and following a finger or a mouse
  stage: 25,                       // seconds from one time of day to the next
  calm: 1.3,                       // quiet moment at the start and at each new time of day
  warn: 0.62,                      // an arrow shows at the edge this long before it flies
  hat: 1.7,                        // seconds nothing can hurt you after losing the hat
  close: 13,                       // an arrow this near is a close call
  charge: 15, longer: 3,           // the slash: seconds to fill the bar the first time, and how many more after every use
  reach: 88, swing: 0.3,           // how far it cuts, and how long it lasts
  land: 12, burn: 15, burning: 3.6, // reach of an arrow from above, of a fire, and how long it burns
};
const STAGES = ['Dawn', 'Midday', 'Sunset', 'Night', 'Red moon'];
const stageAt = (t) => Math.min(STAGES.length - 1, Math.floor(t / TUNE.stage));
/* How fast arrows fly, how often a lone archer shoots, and how long the big attacks wait for each other. None of them ever stops getting worse. */
const flight = (t) => 128 + 1.25 * Math.min(t, 100) + 0.6 * Math.max(0, t - 100);
const loner = (t) => 0.95 / (1 + t / 38);
const pace = (t) => 1 / (1 + t / 75);

/* The big attacks: when each one joins in, how common it is, and the pause after it */
const ATTACKS = {
  volley: { from: 5, odds: 3, rest: 2.0 },   // a handful of archers, one after another
  rain: { from: 10, odds: 3, rest: 2.0 },    // arrows from above, marked on the ground
  wall: { from: 16, odds: 3, rest: 2.9 },    // a row of arrows with one gap
  fan: { from: 22, odds: 3, rest: 1.9 },     // one archer, many arrows
  sweep: { from: 32, odds: 2.5, rest: 2.6 }, // a row that starts at one end
  ring: { from: 42, odds: 2.5, rest: 2.6 },  // from all sides, around the clock
  kite: { from: 52, odds: 2, rest: 4.2 },    // a kite that throws spirals
  cross: { from: 64, odds: 2.5, rest: 3.2 }, // two rows at once
  bolt: { from: 76, odds: 2.5, rest: 1.8 },  // very fast, along a line you can see
  fire: { from: 76, odds: 2.5, rest: 2.4 },  // from above, and the ground burns
};

function newRun(aspect, t = 0, rnd = Math.random) {
  const w = Math.sqrt(TUNE.area * aspect);
  return {
    w, h: TUNE.area / w, t, rnd, x: w / 2, y: (TUNE.area / w) * 0.56, vx: 0, vy: 0,
    hat: true, safe: 0, dead: false, close: 0, dodged: 0, cut: 0,
    slashes: 0, power: 0, swing: 0, // how full the slash bar is, from 0 to 1, and how much of a slash is left
    arrows: [], marks: [], fires: [], stuck: [], kites: [], events: [],
    lone: t + TUNE.calm, big: t + TUNE.calm + 2, calm: 0, stage: stageAt(t), last: '',
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- arrows ---------- */
/* An arrow whose point peeks over the edge, waits, then flies. `track` keeps it turning toward you until just before it goes. */
function nock(G, x, y, ang, speed, wait, kind = 'arrow', track = 0) {
  if (G.arrows.length > 420) return;
  G.arrows.push({ x, y, ang, dx: Math.cos(ang), dy: Math.sin(ang), speed, wait, kind, track, close: false, full: wait });
}
/* A place on the edge. Sides: 0 top, 1 right, 2 bottom, 3 left; `at` runs from 0 to 1 along it. */
const edge = (G, side, at, inset = 7) => (side === 0 ? [at * G.w, inset] : side === 1 ? [G.w - inset, at * G.h] : side === 2 ? [at * G.w, G.h - inset] : [inset, at * G.h]);
const INTO = [Math.PI / 2, Math.PI, -Math.PI / 2, 0];
function anySide(G) { const r = G.rnd() * 2 * (G.w + G.h); return r < G.w ? 0 : r < G.w + G.h ? 1 : r < 2 * G.w + G.h ? 2 : 3; }
/* An edge point that isn't right next to you */
function post(G, far = 120) {
  let p;
  for (let i = 0; i < 12; i++) { const s = anySide(G); p = edge(G, s, 0.04 + G.rnd() * 0.92); if (Math.hypot(p[0] - G.x, p[1] - G.y) > far) break; }
  return p;
}
const toward = (G, x, y) => Math.atan2(G.y - y, G.x - x);
function archer(G, wait, speed, lead = 0) {
  const [x, y] = post(G);
  nock(G, x, y, toward(G, x, y), speed, wait, 'arrow', lead ? 2 : 1);
}
/* A row of arrows straight across. `each` gives the extra wait of every arrow; the gap is somewhere you can reach. */
function row(G, side, space, gap, speed, each) {
  const across = side % 2 ? G.h : G.w, me = side % 2 ? G.y : G.x, n = Math.floor((across - 12) / space), start = (across - (n - 1) * space) / 2;
  const hole = clamp(me + (G.rnd() - 0.5) * 230, TUNE.wall + gap / 2, across - TUNE.wall - gap / 2);
  for (let i = 0; i < n; i++) {
    const at = start + i * space;
    if (gap && Math.abs(at - hole) < gap / 2) continue;
    const [x, y] = edge(G, side, at / across);
    nock(G, x, y, INTO[side], speed, TUNE.warn + 0.12 + each(i / (n - 1)));
  }
}
/* The side with the most room between it and you */
function farSide(G, not = -1) {
  const room = [G.y, G.w - G.x, G.h - G.y, G.x].map((d, i) => (i === not || i === (not + 2) % 4 && not >= 0 ? -1 : d + G.rnd() * 90));
  return room.indexOf(Math.max(...room));
}
const spot = (G, near) => {
  const a = G.rnd() * 7, d = near * Math.sqrt(G.rnd());
  return [clamp(G.x + Math.cos(a) * d, TUNE.wall, G.w - TUNE.wall), clamp(G.y + Math.sin(a) * d, TUNE.wall, G.h - TUNE.wall)];
};
const shoot = {
  volley(G) { const n = 3 + Math.floor(G.t / 22), v = flight(G.t); for (let i = 0; i < Math.min(n, 10); i++) archer(G, TUNE.warn + i * 0.13, v, G.rnd() < 0.35 && G.t > 30); },
  rain(G, fire) {
    const n = fire ? Math.min(3 + Math.floor((G.t - 60) / 30), 8) : Math.min(5 + Math.floor(G.t / 9), 24);
    for (let i = 0; i < n; i++) { const [x, y] = i ? spot(G, 150) : [G.x, G.y], t = 1.05 + i * (fire ? 0.16 : 0.07); G.marks.push({ x, y, t, full: t, fire: !!fire }); }
  },
  wall(G) { row(G, farSide(G), 21, Math.max(50, 96 - G.t * 0.35), flight(G.t) * 0.92, () => 0); },
  fan(G) {
    const [x, y] = post(G, 170), n = Math.min(5 + 2 * Math.floor(G.t / 40), 13), a = toward(G, x, y), step = 0.15;
    for (let k = 0; k < (G.t > 90 ? 2 : 1); k++) for (let i = 0; i < n; i++) nock(G, x, y, a + (i - (n - 1) / 2 + (k ? 0.5 : 0)) * step, flight(G.t), TUNE.warn + 0.1 + k * 0.42);
  },
  sweep(G) { const back = G.rnd() < 0.5; row(G, farSide(G), 25, Math.max(52, 92 - G.t * 0.3), flight(G.t) * 1.05, (f) => (back ? 1 - f : f) * 0.95); },
  ring(G) {
    const n = Math.min(12 + Math.floor(G.t / 14), 26), from = G.rnd() * 7, way = G.rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = from + (way * i * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), k = Math.min((G.w / 2 - 7) / Math.abs(c || 1e-6), (G.h / 2 - 7) / Math.abs(s || 1e-6));
      const x = G.w / 2 + c * k, y = G.h / 2 + s * k;
      if (Math.hypot(x - G.x, y - G.y) > 90) nock(G, x, y, toward(G, x, y), flight(G.t) * 0.95, TUNE.warn + 0.1 + i * 0.075, 'arrow', 1);
    }
  },
  kite(G) {
    if (G.kites.length > (G.t > 120 ? 1 : 0)) return shoot.volley(G);
    const left = G.x > G.w / 2, up = G.y > G.h / 2;
    const tx = G.w * (left ? 0.28 : 0.72), ty = G.h * (up ? 0.25 : 0.75);
    G.kites.push({ x: left ? -40 : G.w + 40, y: ty - 60, tx, ty, t: 0, life: 6, next: 1.5, rot: G.rnd() * 7, way: G.rnd() < 0.5 ? 1 : -1, arms: G.t < 85 ? 3 : G.t < 130 ? 4 : 5 });
  },
  cross(G) {
    const a = farSide(G), b = farSide(G, a), v = flight(G.t) * 0.85, s = Math.max(44, 62 - G.t * 0.08);
    row(G, a, s, 0, v, () => 0); row(G, b, s, 0, v, () => 0.35);
  },
  bolt(G) { const n = Math.min(1 + Math.floor((G.t - 50) / 28), 6); for (let i = 0; i < n; i++) { const [x, y] = post(G, 140); nock(G, x, y, toward(G, x, y), 640, 0.85 + i * 0.3, 'bolt', 1); } },
  fire(G) { shoot.rain(G, true); },
};
function attack(G) {
  const open = Object.keys(ATTACKS).filter((k) => G.t >= ATTACKS[k].from && k !== G.last);
  if (!open.length) { G.big = G.t + 0.5; return; }
  let r = G.rnd() * open.reduce((s, k) => s + ATTACKS[k].odds, 0);
  const kind = open.find((k) => (r -= ATTACKS[k].odds) < 0) || open[0];
  G.last = kind;
  shoot[kind](G);
  G.big = G.t + ATTACKS[kind].rest * pace(G.t) + 0.25;
}

/* Seconds to fill the bar this time */
const chargeTime = (G) => TUNE.charge + TUNE.longer * G.slashes;
/* The slash: everything within reach is cut down, and nothing can hurt you while the sword goes around */
function slash(G) {
  if (G.dead || G.power < 1) return false;
  G.power = 0; G.slashes++; G.swing = TUNE.swing; G.safe = Math.max(G.safe, TUNE.swing + 0.1);
  G.events.push({ type: 'slash' });
  return true;
}
function cut(G) {
  const near = (o, r = TUNE.reach) => Math.hypot(o.x - G.x, o.y - G.y) < r;
  const chop = (o, what) => { o.gone = true; G.cut++; G.events.push({ type: 'cut', what, x: o.x, y: o.y, ang: o.ang ?? Math.PI / 2, kind: o.fire ? 'fire' : o.kind || 'arrow' }); };
  for (const a of G.arrows) if (near(a) || near({ x: a.x - a.dx * 30, y: a.y - a.dy * 30 })) chop(a, 'arrow');
  for (const m of G.marks) if (m.t < TUNE.swing + 0.15 && near(m)) chop(m, 'arrow');
  for (const f of G.fires) if (near(f)) f.gone = true;
  for (const k of G.kites) if (near(k, TUNE.reach + 14)) chop(k, 'kite');
  for (const l of ['arrows', 'marks', 'fires', 'kites']) G[l] = G[l].filter((o) => !o.gone);
}

/* ---------- one step of time ---------- */
/* input: { mx, my, slow } for keys, or { tx, ty } for the place a finger or a mouse wants you to be */
function step(G, dt, input) {
  const say = (type, o) => G.events.push({ type, ...o });
  if (!G.dead) {
    G.t += dt;
    G.safe = Math.max(0, G.safe - dt);
    if (G.power < 1 && !G.swing && (G.power = Math.min(1, G.power + dt / chargeTime(G))) === 1) say('ready');
    const stage = stageAt(G.t);
    if (stage !== G.stage) { G.stage = stage; G.lone = Math.max(G.lone, G.t + TUNE.calm); G.big = Math.max(G.big, G.t + TUNE.calm); say('stage', { stage }); }
    let vx = 0, vy = 0;
    if (input.tx !== undefined) {
      const dx = input.tx - G.x, dy = input.ty - G.y, d = Math.hypot(dx, dy), v = Math.min(TUNE.drag, d / dt);
      if (d > 0.01) { vx = (dx / d) * v; vy = (dy / d) * v; }
    } else if (input.mx || input.my) {
      const d = Math.hypot(input.mx, input.my), v = input.slow ? TUNE.slow : TUNE.keys;
      vx = (input.mx / d) * v; vy = (input.my / d) * v;
    }
    const x = clamp(G.x + vx * dt, TUNE.wall, G.w - TUNE.wall), y = clamp(G.y + vy * dt, TUNE.wall, G.h - TUNE.wall);
    G.vx = (x - G.x) / dt; G.vy = (y - G.y) / dt; G.x = x; G.y = y;

    if (G.t >= G.lone) { archer(G, TUNE.warn, flight(G.t) * (0.9 + G.rnd() * 0.25), G.t > 20 && G.rnd() < 0.3); G.lone = G.t + loner(G.t) * (0.75 + G.rnd() * 0.5); }
    if (G.t >= G.big) attack(G);
  }
  const hurt = (o) => {
    if (G.dead || G.safe > 0) return false;
    if (G.hat) { G.hat = false; G.safe = TUNE.hat; say('hat', o); } else { G.dead = true; say('dead', o); }
    return true;
  };

  for (const k of G.kites) {
    k.t += dt;
    const out = k.t > k.life, ease = 1 - Math.exp(-dt * (out ? 1.2 : 2.6));
    k.x += ((out ? (k.tx < G.w / 2 ? -90 : G.w + 90) : k.tx) - k.x) * ease;
    k.y += ((out ? -90 : k.ty + Math.sin(k.t * 2) * 8) - k.y) * ease;
    if (!out && !G.dead && k.t >= k.next) {
      k.next += Math.max(0.11, 0.2 - G.t * 0.0005); k.rot += 0.21 * k.way;
      for (let i = 0; i < k.arms; i++) nock(G, k.x, k.y, k.rot + (i * 2 * Math.PI) / k.arms, 105 + G.t * 0.35, 0);
      say('spit', k);
    }
  }
  G.kites = G.kites.filter((k) => k.t < k.life + 3);

  for (const a of G.arrows) {
    if (a.wait > 0) {
      a.wait -= dt;
      if (a.track && a.wait > (a.kind === 'bolt' ? 0.42 : 0.16)) {
        let tx = G.x, ty = G.y;
        if (a.track === 2) { const f = Math.min(0.7, Math.hypot(tx - a.x, ty - a.y) / a.speed) * 0.7; tx = clamp(tx + G.vx * f, 0, G.w); ty = clamp(ty + G.vy * f, 0, G.h); }
        a.ang = Math.atan2(ty - a.y, tx - a.x); a.dx = Math.cos(a.ang); a.dy = Math.sin(a.ang);
      }
      if (a.wait <= 0) say('loose', a);
      continue;
    }
    const go = a.speed * dt;
    a.x += a.dx * go; a.y += a.dy * go;
    if (a.x < -60 || a.y < -60 || a.x > G.w + 60 || a.y > G.h + 60) { a.gone = true; if (!G.dead) G.dodged++; continue; }
    if (G.dead) continue;
    // how far you are from the shaft, counting everything it passed over in this step
    const rx = G.x - a.x, ry = G.y - a.y, along = clamp(-(rx * a.dx + ry * a.dy), 0, TUNE.shaft + go), d = Math.hypot(rx + a.dx * along, ry + a.dy * along);
    if (d < TUNE.body + TUNE.point) { if (hurt(a)) a.gone = true; }
    else if (!a.close && d < TUNE.close && !G.safe) { a.close = true; G.close++; say('close', a); }
  }
  G.arrows = G.arrows.filter((a) => !a.gone);
  if (G.swing > 0) { G.swing = Math.max(0, G.swing - dt); cut(G); }

  for (const m of G.marks) {
    m.t -= dt;
    if (m.t > 0) continue;
    m.gone = true;
    if (!G.dead) G.dodged++;
    say('land', m);
    if (Math.hypot(G.x - m.x, G.y - m.y) < TUNE.land) hurt(m);
    if (m.fire) G.fires.push({ x: m.x, y: m.y, t: TUNE.burning });
    G.stuck.push({ x: m.x, y: m.y, t: m.fire ? TUNE.burning : 1.6, fire: m.fire });
  }
  G.marks = G.marks.filter((m) => !m.gone);
  for (const f of G.fires) { f.t -= dt; if (f.t > 0.3 && Math.hypot(G.x - f.x, G.y - f.y) < TUNE.burn) hurt(f); }
  G.fires = G.fires.filter((f) => f.t > 0);
  for (const s of G.stuck) s.t -= dt;
  G.stuck = G.stuck.filter((s) => s.t > 0);
}
const clock = (t) => { const c = Math.floor(t * 100 + 1e-6); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
