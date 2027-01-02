/* crowd.js made calmer still, for a game where ten phones answer in the same few seconds.

   room.polite(name, wait, fn)   listens before it talks: if anybody spoke a moment ago, it waits a little and tries again.
                                 For joining and for coming back, when nobody knows yet who else is about to speak
   room.slot(n, i)               how many milliseconds until phone i of n may speak. The shared clock gives each phone its
                                 own quarter of a second in turn, so n phones never send more than four or so messages a second */
class Quiet extends Crowd {
  static GAP = 260;
  sent() { super.sent(); this.spoke = Date.now(); }
  busy() { super.busy(); return this.lately.length >= 2; }
  polite(name, wait, fn) {
    if (this.timers?.[name]) return;
    this.later(name, wait, () => Date.now() - (this.spoke || 0) < 350 ? this.polite(name, 200 + Math.random() * 1700, fn) : fn(), false);
  }
  slot(n, i) {
    if (this.alone || n < 2) return 0;
    const turn = n * Quiet.GAP, t = this.now(), mine = Math.floor(t / turn) * turn + i * Quiet.GAP;
    return mine >= t ? mine - t : mine + turn - t;
  }
  /* A message can get lost on the way. Whoever changed something last says "still here" once it has gone quiet, and a phone
     that missed the change notices by the fingerprint and gets it, after about four seconds and not after twenty */
  put(changes) { super.put(changes); this.later('echo', 2000 + Math.random() * 500, () => this.say('ping')); }
  hear(m) { if (m?.t === 'set') this.cancel('echo'); super.hear(m); }
  ping() {
    const blank = !Object.keys(this.state).length;
    this.next = Date.now() + (blank ? 3500 : 4000 + Math.random() * 16000);
    this.polite('hello', blank ? 40 + Math.random() * 1300 : Math.random() * 1500, () => this.say('ping'));
  }
}
