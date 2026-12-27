/* Brainrot Boxing rules. No page code in here, so it can be simulated on its own. Times are in milliseconds.
   The one rule to learn: when the ! shows, a punch is coming. Dodge it. The rest of the time, punch.
   A rival can also pull a glove back and wait, throw two or three in a row, or fake it (no !, no punch).
   And a rival can guard: gloves up, punches bounce off, and hitting the guard too often brings a quick counter. */
const HEARTS = 3; // for the whole run: they never come back
const CLOCK = 30000; // knock them out before the bell
const PUNCH_GAP = 90; // the fastest anyone can punch
const SWING = 110; // the last part of the warning, when the glove is flying
const REST = 180; // after a dodge that dodged nothing, before the next one
const BLOCKS = 3; // punches into a guard before the counter comes
const STUN = 450; // after taking a punch
const fade = (from, to, level, over) => to + (from - to) * Math.exp(-(level - 1) / over); // starts at `from`, closes in on `to`

function fightSpec(level) {
  return {
    level,
    hp: Math.min(196, 70 + (level - 1) * 8), // punches it takes, before doubles
    warn: fade(800, 370, level, 5) - Math.min(70, Math.max(0, level - 15) * 5), // from the ! to the punch landing
    again: fade(660, 400, level, 7), // from one punch to the next in a combination
    duck: fade(660, 400, level, 4), // how long a dodge lasts
    gap: fade(1700, 600, level, 6), // average wait between attacks
    open: fade(1000, 600, level, 6), // how long they're wide open after a dodge
    guard: 700 + Math.min(500, level * 40), // how long a guard stays up
    odds: { slow: level < 2 ? 0 : 0.2, guard: level < 3 ? 0 : 0.24, two: level < 4 ? 0 : 0.2, fake: level < 6 ? 0 : 0.14, three: level < 8 ? 0 : 0.14 },
    news: { 2: 'slow', 3: 'guard', 4: 'two', 6: 'fake', 8: 'three' }[level], // the first attack shows off the new trick
  };
}

class Fight {
  constructor(spec, hearts = HEARTS, rnd = Math.random) {
    Object.assign(this, { spec, rnd, t: 0, hp: spec.hp, hearts, came: hearts, left: CLOCK, over: '', punches: 0, combo: 0, points: 0, dodges: 0 });
    this.state = 'wait'; // wait, pull (glove back, no ! yet), warn (! showing), open, guard
    this.until = 1100 + rnd() * 500;
    this.first = true;
    this.duckUntil = this.duckReady = this.stunUntil = 0;
    this.last = this.want = -1e9;
    this.out = [];
  }
  get ducking() { return this.t < this.duckUntil; }
  get open() { return this.state === 'open'; }
  get times() { return Math.min(5, 1 + Math.floor(this.combo / 20)); } // every 20 punches without being hit
  say(what, more) { this.out.push({ what, ...more }); }
  punch() {
    if (this.over || this.ducking || this.t < this.stunUntil || this.t - this.last < PUNCH_GAP) return null;
    this.last = this.t;
    if (this.state === 'guard') {
      this.combo = 0;
      if (++this.blocks >= BLOCKS) { // here comes the counter
        this.kind = 'counter';
        this.hits = 1;
        this.warn(this.spec.warn * 0.9);
      }
      return { blocked: true, pts: 0 };
    }
    this.punches++;
    const hard = this.open, pts = 10 * this.times * (hard ? 2 : 1);
    this.combo++;
    this.points += pts;
    this.hp = Math.max(0, this.hp - (hard ? 2 : 1));
    if (!this.hp) {
      this.over = 'won';
      this.quick = Math.ceil(this.left / 1000) * 20;
      this.clean = this.hearts === this.came ? 300 : 0;
      this.points += this.quick + this.clean;
    }
    return { hard, pts };
  }
  dodge() {
    if (this.over || this.ducking) return;
    if (this.t < this.duckReady || this.t < this.stunUntil) { this.want = this.t; return; } // a touch early: it happens as soon as it can
    this.want = -1e9;
    this.duckUntil = this.t + this.spec.duck;
    this.duckReady = this.duckUntil + REST;
    this.duckAt = this.t;
    this.wasDucking = true;
    this.say('duck');
  }
  attack() {
    let r = this.rnd(), kind = 'one';
    for (const [k, odds] of Object.entries(this.spec.odds)) { if (r < odds) { kind = k; break; } r -= odds; }
    if (this.first && this.spec.news) kind = this.spec.news;
    this.first = false;
    this.kind = kind;
    this.hits = { two: 2, three: 3 }[kind] || 1;
    if (kind === 'guard') {
      this.blocks = 0;
      this.go('guard', this.spec.guard * (0.8 + this.rnd() * 0.5));
      this.say('guard');
    } else if (kind === 'slow' || kind === 'fake') {
      const ms = 350 + this.rnd() * 650;
      this.go('pull', ms);
      this.say('pull', { ms });
    } else this.warn(this.spec.warn);
  }
  warn(ms) { this.go('warn', ms); this.swung = false; this.say('warn', { ms }); }
  go(state, ms) { this.state = state; this.until = this.t + ms; }
  wait(k = 1) { this.go('wait', this.spec.gap * k * (0.5 + this.rnd())); }
  /* move time on. Gives back what happened, in order */
  step(ms) {
    if (!this.over) {
      this.t += ms;
      this.left -= ms;
      if (this.wasDucking && !this.ducking) { this.wasDucking = false; this.say('up'); }
      if (this.t - this.want < 220 && this.t >= this.duckReady && this.t >= this.stunUntil) this.dodge();
      if (this.state === 'warn' && !this.swung && this.until - this.t <= SWING) { this.swung = true; this.say('swing', { ms: Math.max(30, this.until - this.t) }); }
      if (this.t >= this.until) this.next();
      if (!this.over && this.left <= 0) { this.left = 0; this.over = 'bell'; }
    }
    return this.out.splice(0);
  }
  next() {
    if (this.state === 'wait') return this.attack();
    if (this.state === 'open') { this.say('closed'); return this.wait(); }
    if (this.state === 'guard') { this.say('lowered'); return this.wait(0.6); }
    if (this.state === 'pull') {
      if (this.kind !== 'fake') return this.warn(this.spec.warn);
      this.say('fake');
      return this.wait(0.6);
    }
    this.hits--;
    if (this.ducking) {
      const perfect = this.t - this.duckAt < 170, pts = perfect ? 100 : 50;
      this.dodges++;
      this.points += pts;
      this.duckUntil = this.duckReady = Math.min(this.duckUntil, this.t + 90); // straight back to punching
      this.say('dodged', { perfect, pts, more: this.hits });
      if (this.hits) return this.warn(this.spec.again);
      this.go('open', this.spec.open);
      this.say('open');
      return;
    }
    this.hearts--;
    this.combo = 0;
    this.stunUntil = this.t + STUN;
    this.say('hit');
    if (!this.hearts) this.over = 'lost';
    else this.wait(1.1);
  }
}
if (typeof module !== 'undefined') module.exports = { fightSpec, Fight, HEARTS, CLOCK };
