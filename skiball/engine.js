/* Skiball engine: the machine's shape, the rounds and the ball's movement. No drawing here.
   x is left and right, y is up, z runs away from the player. The target board leans back, and v measures up along it. */
const Engine = (() => {
  /* ---------- the machine ---------- */
  const BALL = 4.4, LANE = 46, RAMP = 70, LIP = 82, BOARD = 55, BOARD_Z = 96, BOARD_Y = 12, LEAN = 50 * Math.PI / 180, TOP = 126;
  const onBoard = (x, v, up = 0) => [x, BOARD_Y + v * Math.sin(LEAN) + up * Math.cos(LEAN), BOARD_Z + v * Math.cos(LEAN) - up * Math.sin(LEAN)];
  const RING = { x: 0, v: 58, R: 44 };                                    // the big ring, all the way around
  const BOWLS = [{ x: 0, v: 62, R: 33 }, { x: 0, v: 66, R: 21 }];         // open at the top, so balls roll down to their hole
  const HOLES = [{ x: 0, v: 22, r: 7, pts: 10 }, { x: 0, v: 37, r: 7, pts: 20 }, { x: 0, v: 53, r: 7, pts: 30 }, { x: 0, v: 70, r: 7.5, pts: 40, rim: 9.5 }];

  /* ---------- how a swipe turns into a throw ----------
     speed is in screens per second. SOFT only just reaches the board; RANGE is how much faster (as a natural log) the back net is.
     TURN is how far sideways the ball lands for the tangent of the swipe's angle. */
  const SOFT = .33, RANGE = 2.6, TURN = 112;
  const landing = (speed, ramp) => -12 + 150 * Math.log(Math.max(.01, speed * ramp.boost) / SOFT) / RANGE;
  const speedFor = (v, ramp) => SOFT * Math.exp((v + 12) / 150 * RANGE) / ramp.boost;

  /* ---------- the levels ----------
     Every level is nine balls, and the points have to beat `goal` to pass. The goal climbs until only one ball can miss.
     top: the hole worth the most aim, in gold. swing and secs make it slide. corners: small 100 holes, with no aim help.
     ramp: h height, w half its width, boost how far it throws the ball. assist: how much a near miss of the top hole is pulled in.
     crab: seconds for the crab to cross the lane and come back. */
  const RAMPS = { normal: { h: 11, w: LANE, boost: 1 }, tall: { h: 21, w: LANE, boost: 1.4 }, low: { h: 5, w: LANE, boost: .72 }, slim: { h: 11, w: 18, boost: 1 } };
  const BALLS = 9, CORNERS = [-38, 38].map(x => ({ x, v: 110, rim: 7.5, pts: 100 })), FIFTY = { x: 0, v: 90, rim: 9.5, pts: 50 };
  const LEVELS = [
    { goal: 100, name: 'Classic', tip: 'Faster swipes go farther', ramp: RAMPS.normal, top: FIFTY, corners: CORNERS, assist: .3 },
    { goal: 150, name: 'Tall ramp', tip: 'It throws farther, so swipe softer', ramp: RAMPS.tall, top: FIFTY, corners: CORNERS, assist: .3 },
    { goal: 200, name: 'Low ramp', tip: 'It throws shorter, so swipe harder', ramp: RAMPS.low, top: FIFTY, corners: CORNERS, assist: .3 },
    { goal: 300, name: 'It moved!', tip: 'One 100 hole, over to the right', ramp: RAMPS.normal, top: { x: 22, v: 89, rim: 9.5, pts: 100 }, assist: .28 },
    { goal: 400, name: 'On the move', tip: 'The 100 hole slides, so aim ahead', ramp: RAMPS.normal, top: { x: 0, v: 91, rim: 9.5, pts: 100, swing: 18, secs: 5.5 }, assist: .25 },
    { goal: 450, name: 'Crab crossing', tip: 'Wait for the crab to pass', ramp: RAMPS.normal, top: { x: -35.5, v: 110, rim: 9.5, pts: 100 }, crab: 4.2, assist: .25 },
    { goal: 500, name: 'Skinny ramp', tip: 'Cross it at an angle to reach the 100', ramp: RAMPS.slim, top: { x: -22, v: 89, rim: 9, pts: 100 }, assist: .25 }
  ];
  const SPOTS = [[22, 89], [-22, 89], [35.5, 110], [-35.5, 110], [0, 91], [26, 78], [-26, 78]];
  const pick = list => list[Math.random() * list.length | 0];
  function level(n) {
    let b = LEVELS[n - 1];
    if (!b) {                                  // past the last one, mix them up, a little harder every time
      const k = n - LEVELS.length, kind = pick(['tall', 'low', 'slim', 'normal']), slides = kind == 'normal' || Math.random() < .4;
      const [x, v] = slides ? [0, 91] : pick(SPOTS.filter(s => kind != 'slim' || s[0] && Math.abs(s[0]) < 24));
      b = { goal: Math.min(800, 500 + k * 50), name: { tall: 'Tall ramp', low: 'Low ramp', slim: 'Skinny ramp', normal: 'Fast mover' }[kind], tip: slides ? 'The 100 hole is sliding' : 'The 100 hole is smaller', ramp: RAMPS[kind],
        top: { x, v, pts: 100, rim: Math.max(6.4, 8.8 - k * .3), ...(slides && { swing: 18, secs: Math.max(2.6, 4.8 - k * .25) }) }, crab: Math.random() < .45 ? Math.max(2.6, 4.2 - k * .2) : 0, assist: Math.max(.08, .24 - k * .02) };
      if (b.crab) b.tip += ', with a crab';
    }
    return { ...b, n, t: 0, balls: BALLS };
  }
  const topX = (r, t = r.t) => r.top.x + (r.top.swing ? r.top.swing * Math.sin(t / r.top.secs * Math.PI * 2) : 0);
  const CRAB_Z = 42, crabX = (r, t = r.t) => { const q = (t / r.crab + .25) % 1; return 34 * (q < .5 ? 4 * q - 1 : 3 - 4 * q); };

  /* ---------- the ball ---------- */
  const HURRY = 2.4;                           // how much faster than real a ball rolls down the board once it has landed, so a miss is over quickly
  const fold = (x, w) => { const p = 4 * w, m = (((x + w) % p) + p) % p; return m < 2 * w ? m - w : 3 * w - m; };
  const rampY = (z, h) => z <= RAMP ? 0 : h * ((z - RAMP) / (LIP - RAMP)) ** 2;

  /* step(dt) moves the ball and calls say(event, data):
     lip, bank, land, bounce, net, then exactly one of: back (rolled back, throw again), or done { pts, top, why } */
  function toss(r, speed, tan, from, say) {
    // phases: roll, fly, board, sink (into a hole), then gutter, pit (beside a skinny ramp) or knocked (by the crab)
    const v0 = landing(speed, r.ramp), b = { x: from.x, y: BALL, z: from.z, k: 1, spin: 0, phase: 'roll', over: false };
    const back = v0 < -8, landZ = onBoard(0, Math.max(0, Math.min(TOP, v0)))[2], slope = tan * TURN / landZ;
    const rollT = Math.min(.95, Math.max(.34, .95 / Math.sqrt(speed * 1.3))), raw = z => from.x * (1 - z / LIP) + slope * z, wall = LANE - BALL;
    let t = 0, side = 0, dir = 1, start, goal, pv, pu, vu, vv, sunk, still = 0, lost = '';
    const end = (pts, top, why) => { b.over = true; say('done', { pts, top, why }); };
    const missed = (why, x, y, z, how) => { b.phase = how || 'drop'; t = 0; start = [b.x, b.y, b.z]; goal = [x, y, z]; lost = why; };

    function bump(cx, cv, R, open) {          // a round wall, hit from inside or outside
      const dx = pu - cx, dv = pv - cv, d = Math.hypot(dx, dv) || .001, gap = d - R;
      if (Math.abs(gap) >= BALL || open && dv > R * .17) return;
      const s = gap < 0 ? -1 : 1, nx = dx / d * s, nv = dv / d * s, push = BALL - Math.abs(gap), into = vu * nx + vv * nv;
      pu += nx * push; pv += nv * push;
      if (into < 0) { const lift = into < -25 ? 1.42 : 1; vu -= lift * into * nx; vv -= lift * into * nv; if (into < -25) { vu += (Math.random() - .5) * 8; say('bounce', -into); } }
    }
    function physics(h) {
      vv -= 150 * h; vu *= 1 - .5 * h; vv *= 1 - .5 * h; pu += vu * h; pv += vv * h;
      if (Math.abs(pu) > BOARD - BALL) { pu = Math.sign(pu) * (BOARD - BALL); vu *= -.5; }
      if (pv > TOP - BALL) { pv = TOP - BALL; vv = -Math.abs(vv) * .4; }
      const tx = topX(r), top = r.top, holes = [...HOLES, { x: tx, v: top.v, r: top.rim - 2, pts: top.pts, top: true }, ...(r.corners || []).map(c => ({ ...c, r: c.rim - 2, top: true, corner: true }))];
      bump(RING.x, RING.v, RING.R); for (const c of BOWLS) bump(c.x, c.v, c.R, true);
      for (const c of HOLES) if (c.rim) bump(c.x, c.v, c.rim);
      bump(tx, top.v, top.rim); for (const c of r.corners || []) bump(c.x, c.v, c.rim);
      for (const c of holes) if (Math.hypot(pu - c.x, pv - c.v) < c.r * .8) { sunk = c; b.phase = 'sink'; t = 0; return; }
      if (Math.hypot(vu, vv) < 6) { if ((still += h) > .25) { vu += (Math.random() < .5 ? -1 : 1) * 24; vv += 14; still = 0; } } else still = 0;
      if (pv < 1) missed(lost || 'In the gutter', pu, -34, BOARD_Z - 8, 'gutter');
    }
    b.step = dt => {
      if (b.over) return; t += dt; b.spin += dt * 9;
      if (b.phase == 'roll') {
        const q = Math.min(1, t / rollT), high = LIP * Math.max(.35, Math.min(.97, 1 + (v0 + 8) / 60));
        if (back) { const q2 = Math.min(1, t / .95); b.z = high * Math.sin(q2 * Math.PI); b.x = fold(raw(b.z), wall); b.y = BALL + rampY(b.z, r.ramp.h); if (q2 == 1) { b.over = true; say('back'); } return; }
        b.z = from.z + (LIP - from.z) * q; const x = raw(b.z); b.x = fold(x, wall); b.y = BALL + rampY(b.z, r.ramp.h);
        const s = Math.round(x / (2 * wall)); if (s != side) { side = s; say('bank'); }
        if (r.crab && !b.past && b.z > CRAB_Z - 4) { if (Math.abs(b.x - crabX(r)) < 11) { say('crab'); missed('The crab got it', Math.max(-wall, Math.min(wall, b.x + (b.x < crabX(r) ? -16 : 16))), BALL, -62, 'knocked'); return; } if (b.z > CRAB_Z + 4) b.past = true; }
        if (Math.abs(b.x) > r.ramp.w && b.z > RAMP - BALL) { say('bounce', 90); missed('Missed the ramp', b.x, -40, RAMP - 1, 'pit'); return; }
        if (q < 1) return;
        dir = Math.abs(Math.round(x / (2 * wall))) % 2 ? -1 : 1; b.phase = 'fly'; t -= rollT; start = [b.x, b.y, b.z]; say('lip');
        pu = fold(b.x + dir * slope * (landZ - LIP), BOARD - BALL); pv = Math.min(v0, TOP - BALL);
        if (v0 < 3) goal = [pu, BOARD_Y + 3, BOARD_Z - 3]; else { b.T = .4 + r.ramp.h * .006; pull(b.T - t); goal = onBoard(pu, pv, BALL); }
        b.T ||= .3;
      }
      if (b.phase == 'fly') {
        const q = Math.min(1, t / b.T); for (const [i, a] of ['x', 'y', 'z'].entries()) b[a] = start[i] + (goal[i] - start[i]) * q;
        b.y += (8 + r.ramp.h * .9) * 4 * q * (1 - q); if (q < 1) return;
        if (v0 < 3) return missed('Too soft', b.x, -34, BOARD_Z - 8, 'gutter');
        const far = v0 > r.top.v + 9; lost = far ? 'Too hard' : v0 < r.top.v - 40 ? 'Too soft' : 'Off to the side';
        b.phase = 'board'; vu = dir * slope * 14; vv = v0 > TOP - BALL ? -45 : 12; t -= b.T; say(v0 > TOP - BALL ? 'net' : 'land');
      }
      if (b.phase == 'board') {
        b.rolled = (b.rolled || 0) + t; let left = Math.min(t, .05) * (b.rolled < .12 ? 1 : HURRY); t = 0;
        while (left > 0 && b.phase == 'board') { const h = Math.min(left, 1 / 240); physics(h); left -= h; }
        if (b.phase == 'board') [b.x, b.y, b.z] = onBoard(pu, pv, BALL);
      }
      if (b.phase == 'sink') {                 // slide over the hole, then fall away inside it
        const over = Math.min(1, t / .09), q = Math.max(0, Math.min(1, (t - .09) / .24)); b.hole = { x: sunk.top && !sunk.corner ? topX(r) : sunk.x, v: sunk.v, r: sunk.r }; b.deep = q;
        [b.x, b.y, b.z] = onBoard(pu + (b.hole.x - pu) * over, pv + (sunk.v - pv) * over, BALL * (1 - over)); if (q == 1) end(sunk.pts, !!sunk.top, '');
      }
      if (['gutter', 'pit', 'knocked'].includes(b.phase)) {
        const q = Math.min(1, t / (b.phase == 'knocked' ? .5 : .22)); b.x = start[0] + (goal[0] - start[0]) * Math.min(1, q * 1.5); b.y = start[1] + (goal[1] - start[1]) * q * q; b.z = start[2] + (goal[2] - start[2]) * q; if (q == 1) end(0, false, lost);
      }
    };
    function pull(after) {                     // near misses of the top hole get a little help
      const tx = topX(r, r.t + after), d = Math.hypot(pu - tx, pv - r.top.v);
      if (d < r.top.rim + 7) { pu += (tx - pu) * r.assist; pv += (r.top.v - pv) * r.assist; }
    }
    return b;
  }
  return { BALL, LANE, RAMP, LIP, BOARD, BOARD_Z, BOARD_Y, TOP, RING, BOWLS, HOLES, CRAB_Z, RAMPS, LEVELS, TURN, onBoard, rampY, landing, speedFor, level, topX, crabX, toss };
})();
if (typeof module != 'undefined') module.exports = Engine;
