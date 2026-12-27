/* Showdown: the rules and every number worth tuning. */
const RULES = {
  first: 450,       // how fast the level 1 rival shoots, in thousandths of a second after DRAW!!
  floor: 190,       // no rival is ever faster than about this
  keep: 0.87,       // each level keeps this much of the gap between the two
  wobble: 10,       // a rival can be this much quicker or slower than expected
  wait: [2000, 7500], // how long the stare lasts
  human: 100,       // a shot sooner than this after DRAW!! was a guess, so it counts as early
  warnings: 1,      // early shots forgiven in a run
};
/* How fast the rival of a level usually is */
const rivalSpeed = (level) => Math.round(RULES.floor + (RULES.first - RULES.floor) * RULES.keep ** (level - 1));
/* How many people have come to watch */
const crowdSize = (level) => Math.min(66, Math.round(2 + (level - 1) * 3.6));
/* From level 7 the town won't keep still: a rat, a thrown bottle, a breaking window. None of it means DRAW!! */
const TRICKS = { from: 7, two: 10, three: 14, apart: 800 };
const trickCount = (level) => (level < TRICKS.from ? 0 : level < TRICKS.two ? 1 : level < TRICKS.three ? 2 : 3);
/* When they happen, in thousandths of a second into the stare. Any moment is as likely as another,
   so they never give away when the word is coming. Short stares may not fit them all. */
function trickTimes(level, wait, rnd = Math.random) {
  const times = [];
  for (let i = trickCount(level) * 4; i && times.length < trickCount(level); i--) {
    const t = 500 + rnd() * (wait - 550);
    if (times.every((o) => Math.abs(o - t) > TRICKS.apart)) times.push(t);
  }
  return times.sort((a, b) => a - b);
}
/* Everything about one duel that is left to chance */
function duelSpec(level, rnd = Math.random) {
  const [a, b] = RULES.wait;
  return {
    level,
    rival: rivalSpeed(level) + Math.round((rnd() * 2 - 1) * RULES.wobble),
    // mostly 2 to 5 seconds, now and then much longer
    wait: a + (b - a) * rnd() ** 1.5,
  };
}
/* A win pays more the faster you were: 1000 less your time in thousandths */
const pointsFor = (ms) => Math.max(0, 1000 - ms);
const secs = (ms) => (ms / 1000).toFixed(3);
/* The light goes as a run gets longer */
const hourOf = (level) => (level < 5 ? 0 : level < 9 ? 1 : level < 13 ? 2 : 3);
