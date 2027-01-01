/* Sleepwalker: everyone knows the place and who they are there, except the sleepwalker.
   Ask each other questions until the clock runs out, then vote. The rest is in ../party/table.js */
const GAME = {
  key: 'sleepwalker-2', name: 'Sleepwalker', early: true,
  minutes: (n) => n + 2,
  pitch: 'Everyone knows where you are. One of you just woke up there.',
  ask: 'Who’s the sleepwalker?', innocent: 'wide awake', theOdd: 'the sleepwalker',
  hero: bedroom, odd: walker, face: (c) => sleeper(CAPS[c]),
  cardBack: '',
  help: `<h3>The goal</h3><p>Everyone is at the same place and knows it, except the sleepwalker. The others try to find out who that is. The sleepwalker tries to work out the place.</p>
    <h3>Before you start</h3><p>Pick how long to talk, 1 to 30 minutes, and one of five lists of places. You can change both between rounds: tap the room code.</p>
    <h3>Each round</h3><p>Hold your card to see the place and who you are there, or to find out that you’re the sleepwalker. Keep it hidden.</p>
    <p>One player asks anyone a question, like “Would you bring your kids here?” Whoever answers asks the next one, but not the person who just asked them. Everything is out loud.</p>
    <h3>Good questions</h3><p>Show that you know the place without naming it. If you’re the sleepwalker, answer with confidence and listen. The list on your screen has every place it could be, and a tap crosses one off, only on your phone.</p>
    <h3>The vote</h3><p>It starts when the clock runs out, or earlier if someone taps Vote now. Most votes is accused.</p>
    <h3>Points</h3><p>Catch the sleepwalker, and everyone else gets 1 point. Catch nobody, or the wrong person, and the sleepwalker gets 2. Voting for the sleepwalker always gets you 1 extra.</p>
    <p>Before the vote, the sleepwalker can stop the round and name the place: 3 points if it’s right, but 1 for everyone else if it’s wrong. First to 5 wins.</p>
    <h3>Playing</h3><p>3 to 6 players, each on their own phone, in one room or on a call. It’s fine if your phone locks.</p>`,
  lists: LISTS.map(([name, places]) => [name, places.map(([p]) => p)]),
  deal(_, last) { // the same place doesn't come back until the rest of its list was used
    const from = (room.get('list') ?? 0) * 16, places = Array.from({ length: 16 }, (_, i) => from + i);
    let used = last?.used || [], left = places.filter((i) => !used.includes(i));
    if (!left.length) { const before = last.places[last.pick]; used = used.filter((i) => !places.includes(i) || i === before); left = places.filter((i) => i !== before); }
    const at = left[random(left.length)];
    return { places, pick: at - from, jobs: shuffle([0, 1, 2, 3, 4, 5]), used: [...used, at] };
  },
  valid: (d) => Array.isArray(d.places) && d.places.length === 16 && d.places.every((i) => whole(i, 0, PLACES.length - 1)) && whole(d.pick, 0, 15) && Array.isArray(d.jobs) && d.jobs.length === 6 && d.jobs.every((i) => whole(i, 0, 5)) && Array.isArray(d.used) && d.used.length <= PLACES.length && d.used.every((i) => whole(i, 0, PLACES.length - 1)),
  pickName: (round, i) => PLACES[round.deal.places[i]][0],
  secret: (round, id) => id === round.odd ? ['You are the', 'Sleepwalker', 'Work out where you are'] : ['You are at:', GAME.pickName(round, round.deal.pick), PLACES[round.deal.places[round.deal.pick]][1][round.deal.jobs[round.who.indexOf(id)]]],
  was: (round) => `The place was: <b>${esc(GAME.pickName(round, round.deal.pick))}</b>.`,
  board: (round, on) => `<ul class="board two">${round.deal.places.map((p, i) => `<li><button data-do="word" data-v="${i}" class="${on === undefined && noted.has(i) ? 'noted' : ''}" aria-pressed="${on === i}">${esc(PLACES[p][0])}</button></li>`).join('')}</ul>`,
  talk: ({ round }, card) => `<div class="top"><p id="clock" role="timer"></p><p>${round.who[round.first] === me ? 'You ask' : `${esc(nameOf(round.who[round.first]))} asks`} the first question.</p></div>${card}${GAME.board(round)}`
};
begin();
