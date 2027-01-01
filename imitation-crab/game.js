/* Imitation Crab: everyone sees 15 words and knows the secret one, except the imitation.
   One clue each, then a vote. A caught imitation gets one guess at the word. The rest is in ../party/table.js */
const GAME = {
  key: 'imitation-crab', name: 'Imitation Crab', lastGuess: true,
  pitch: 'Everyone knows the secret word except one. Sniff out the fake.',
  ask: 'Who’s the imitation?', innocent: 'real crab', theOdd: 'the imitation crab',
  hero: lineup, odd: stick, face: (c) => crab(SHELLS[c]),
  cardBack: '',
  help: `<h3>The goal</h3><p>One of you is the imitation crab and doesn’t know the secret word. The real crabs try to find out who. The imitation tries to fit in.</p>
    <h3>Each round</h3><p>Everyone sees the same 15 words. Hold your card to see which one is secret, or to find out that you’re the imitation. Keep it hidden.</p>
    <p>Then go round once, out loud: each player says one word that hints at the secret word. Talk it over, and vote on your phones.</p>
    <h3>Good clues</h3><p>Too clear, and the imitation works out the word. Too vague, and the others think it’s you. If you’re the imitation, listen to the others and say something that fits.</p>
    <h3>Points</h3><p>If you catch the imitation, they still get one guess at the word. Wrong, and every real crab gets 1 point. Right, and the imitation gets 1. If you catch nobody, or the wrong crab, the imitation gets 2.</p><p>A real crab who voted for the imitation always gets 1 extra. First to 5 wins.</p>
    <h3>Playing</h3><p>3 to 6 players, each on their own phone, in one room or on a call. It’s fine if your phone locks. Tap a word to cross it off, only on your phone.</p>`,
  deal(_, last) { // no board comes back until all of them were used
    let used = last?.used || [];
    if (used.length >= TOPICS.length) used = used.slice(-1);
    const left = TOPICS.map((_, i) => i).filter((i) => !used.includes(i)), topic = left[random(left.length)];
    return { topic, pick: random(15), used: [...used, topic] };
  },
  valid: (d) => whole(d.topic, 0, TOPICS.length - 1) && whole(d.pick, 0, 14) && Array.isArray(d.used) && d.used.length <= TOPICS.length && d.used.every((i) => whole(i, 0, TOPICS.length - 1)),
  pickName: (round, i) => TOPICS[round.deal.topic][1][i],
  secret: (round, id) => id === round.odd ? ['You are the', 'Imitation crab', 'Blend in, and work out the word'] : ['The secret word is', GAME.pickName(round, round.deal.pick), 'Say one word that hints at it'],
  was: (round) => `The word was <b>${esc(GAME.pickName(round, round.deal.pick))}</b>.`,
  board: (round, on) => `<ul class="board">${TOPICS[round.deal.topic][1].map((w, i) => `<li><button data-do="word" data-v="${i}" class="${w.split(' ').some((p) => p.length > 9) ? 'long' : ''} ${on === undefined && noted.has(i) ? 'noted' : ''}" aria-pressed="${on === i}">${esc(w)}</button></li>`).join('')}</ul>`,
  talk: ({ round }, card) => `<h2 class="sign">${esc(TOPICS[round.deal.topic][0])}</h2>${GAME.board(round)}${card}
    <ol class="order" aria-label="Who says a clue, in this order">${order(round).map((id) => `<li>${face(id)}<b>${esc(nameOf(id))}</b></li>`).join('')}</ol>
    <p>${round.who[round.first] === me ? 'You go' : `${esc(nameOf(round.who[round.first]))} goes`} first. One word each.</p>`
};
begin();
