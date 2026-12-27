/* Crosswind: the rules and all the tuning. Nothing here touches the page.
   Distances on screen are in units: a phone is about 390 units wide and (0, 0) is the middle of the target. */
const RINGS = [ // outer edge as a share of the target's size, and what it's worth
  { r: 0.08, pts: 15, name: 'Dead centre!' },
  { r: 0.24, pts: 10, name: 'Bullseye!' },
  { r: 0.43, pts: 8, name: 'Red ring' },
  { r: 0.62, pts: 6, name: 'Blue ring' },
  { r: 0.81, pts: 4, name: 'Black ring' },
  { r: 1, pts: 2, name: 'White ring' },
];
const ARROWS = 3; // arrows you can lose in one run
const DRAW = 0.45; // seconds to pull the string all the way back; letting go sooner puts the arrow away
const BEND = 1.5; // how much the wind bends the arrow's flight; 0 turns it off
const LEASH = { x: 175, y: 190 }; // how far the crosshair can wander from the middle

function levelSpec(n, rnd = Math.random) {
  const k = n - 1;
  const dist = Math.round(20 + 4 * Math.min(k, 15) + 2 * Math.max(0, k - 15)); // metres
  const mph = k ? Math.round(Math.min(45, 3 + 1.7 * k) * (0.85 + rnd() * 0.3)) : 0;
  // early winds blow sideways, then on a slant, then from anywhere
  const slant = n < 4 ? 0 : n < 8 ? Math.PI / 4 : Math.PI / 2;
  const angle = (rnd() < 0.5 ? 0 : Math.PI) + (rnd() * 2 - 1) * slant;
  // how far the wind carries an arrow by the time it lands: more in strong wind, more on a long shot
  const bend = BEND * Math.sqrt(mph * dist);
  return {
    level: n,
    dist,
    R: 118 * (20 / dist) ** 0.55, // the target's size on screen
    secs: Math.max(5, 15 - 0.6 * k), // time for each arrow
    mph,
    angle, // the way the wind blows: 0 is right, a quarter turn is down
    push: mph * 1.6, // how fast it carries the crosshair, units a second
    bend: { x: Math.cos(angle) * bend, y: Math.sin(angle) * bend },
    gust: n < 6 ? 0 : Math.min(0.6, 0.15 + 0.03 * (n - 6)), // how much the strength comes and goes
    sway: 8 + Math.min(16, 0.7 * k), // how far your arms wobble
    pace: 1.2 + Math.min(1, 0.045 * k), // and how quickly
  };
}

/* The crosshair while the bow is drawn. move() is the player's hand; step() is the wind and the wobble. */
class Aim {
  constructor(spec, rnd = Math.random) {
    this.spec = spec;
    this.t = 0;
    this.phase = [0, 0, 0, 0, 0].map(() => rnd() * 7);
    // it never starts on the gold, or on the spot upwind that would hit the gold
    do {
      const a = rnd() * Math.PI * 2, far = 85 + rnd() * 35;
      this.bx = Math.cos(a) * far;
      this.by = Math.sin(a) * far;
    } while (Math.hypot(this.bx + spec.bend.x, this.by + spec.bend.y) < 70);
    this.place();
  }
  move(dx, dy) {
    this.bx = Math.max(-LEASH.x, Math.min(LEASH.x, this.bx + dx));
    this.by = Math.max(-LEASH.y, Math.min(LEASH.y, this.by + dy));
  }
  step(dt) {
    const s = this.spec;
    this.t += dt;
    const v = s.push * (1 + s.gust * Math.sin(this.t * 1.7 + this.phase[4])) * dt;
    this.move(Math.cos(s.angle) * v, Math.sin(s.angle) * v);
    this.place();
  }
  place() {
    const s = this.spec, p = this.phase, w = this.t * s.pace;
    const a = s.sway * (1 + 1.2 * Math.max(0, 1 - this.t / 0.9)); // shaky while the string comes back
    this.x = this.bx + a * (0.7 * Math.sin(w + p[0]) + 0.3 * Math.sin(2.3 * w + p[1]));
    this.y = this.by + a * (0.7 * Math.sin(1.13 * w + p[2]) + 0.3 * Math.sin(2.1 * w + p[3]));
  }
}

/* Where an arrow lands when it's let go with the crosshair at (x, y) */
const landing = (spec, x, y) => ({ x: x + spec.bend.x, y: y + spec.bend.y });

/* What an arrow that lands at (x, y) scores */
function judge(spec, x, y) {
  const far = Math.hypot(x, y) / spec.R, ring = RINGS.find((g) => far <= g.r);
  return { pts: ring ? ring.pts : 0, name: ring ? ring.name : 'Missed!', bull: far <= RINGS[1].r, dead: far <= RINGS[0].r };
}
if (typeof module === 'object') module.exports = { levelSpec, Aim, landing, judge, RINGS, ARROWS, DRAW };
