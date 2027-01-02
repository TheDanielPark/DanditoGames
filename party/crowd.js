/* The room from room.js, made to stay cheap with up to 10 phones. Load room.js first, then this file.

   const room = new Crowd({ ...the same as Room });
   room.put({ key: value, ... })   several changes in one message
   room.soon(name, fn)             for buttons that everybody may tap at once: waits a moment, so that one phone's tap
                                   reaches the others first. fn must check again whether it's still needed
   room.spread(name, ms, fn)       for what every phone does by itself: some time within ms, and only while the room is calm
   room.live = () => bool          true while the others must know at once that this phone was locked
   The code SOLO, or a page without a server address, links nobody: everything stays on this phone

   A broadcast costs 1 for the sender and 1 for each phone that hears it, so 10 in a room of 10. The free plan allows
   100 a second for the whole project, and cuts everybody off above that. So here:
     - "still here" comes every 20 seconds from each phone, about 5 a second in all
     - phones that come back at the same moment wait a little, and keep quiet if somebody else already said the same thing
     - whoever has to send the whole state first waits longer in a bigger room, so that mostly only one phone does
     - all of that waits while the room is busy. Only real changes go out at once */
const BLANK = (5381).toString(36); // the fingerprint of a phone that knows nothing yet
class Crowd extends Room {
  static EVERY = 20000;
  static LOST = 50000;

  get alone() { return this.code === 'SOLO' || !window.ONLINE?.url; }
  get many() { return [...this.heard].filter(([, at]) => Date.now() - at < Crowd.LOST).length + 1; }
  open() { if (!this.alone) return super.open(); this.joined = true; this.synced = true; this.status = 'on'; }
  busy() { const t = Date.now(); this.lately = (this.lately || []).filter((at) => t - at < 1000); return this.lately.length >= 3; }
  sent() { (this.lately ||= []).push(Date.now()); }
  later(name, wait, fn, patient = true) { // one timer for each name; patient ones also wait until the room is calm
    this.timers ||= {};
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(() => {
      if (this.closed) return;
      if (patient && this.busy()) return this.later(name, 150 + Math.random() * 200 * this.many, fn);
      delete this.timers[name]; fn();
    }, wait);
  }
  cancel(name) { if (this.timers?.[name]) { clearTimeout(this.timers[name]); delete this.timers[name]; } }
  soon(name, fn, spread = 60) { if (!this.timers?.[name]) this.later(name, this.many < 3 ? 0 : Math.random() * spread * this.many, fn, false); }
  spread(name, ms, fn) { if (!this.timers?.[name]) this.later(name, Math.random() * ms, fn); }

  say(t, more) {
    if (this.alone || !this.joined || (t === 'away' && !this.live?.())) return;
    this.cancel('hello'); this.cancel('still'); // whatever this phone says also shows that it's here
    this.next = Date.now() + (Object.keys(this.state).length ? Crowd.EVERY * (.8 + Math.random() * .4) : 2500);
    this.sent(); super.say(t, more);
  }
  ping() { // after joining or waking up. The regular ones come from tick
    const blank = !Object.keys(this.state).length;
    this.next = Date.now() + (blank ? 2500 : 4000 + Math.random() * 16000);
    this.later('hello', blank ? 40 + Math.random() * 700 : Math.random() * (this.live?.() ? 700 : 2500), () => this.say('ping'), !blank);
  }
  tick() {
    if (!this.closed && !document.hidden && this.joined && !this.alone && Date.now() >= this.next) {
      this.next = Date.now() + Crowd.EVERY;
      this.later('still', 0, () => this.say('ping'));
    }
    if (this.alone) { if (!document.hidden) this.change(); } else super.tick();
  }
  hear(m) {
    if (this.closed || !m || typeof m !== 'object' || typeof m.id !== 'string') return;
    this.sent();
    if (m.id === this.id) { if (m.inst !== this.inst && m.born > this.born) this.end('moved'); return; }
    if (this.heard.size > 60 && !this.heard.has(m.id)) return;
    this.heard.set(m.id, m.t === 'away' ? 0 : Date.now());
    if (!this.timed && Number.isFinite(m.now)) this.ahead = m.now - Date.now();
    if (m.state) this.merge(m.state);
    const mine = this.mark();
    this.theirs = m.mark;
    if (m.mark === mine) { this.synced = true; this.cancel('whole'); this.cancel('hello'); }
    else if (Object.keys(this.state).length && !this.timers?.whole) // a new phone gets its answer soon; two changes that crossed mostly sort themselves out
      this.later('whole', m.mark === BLANK ? 40 + Math.random() * 130 * this.many : 700 + Math.random() * 250 * this.many, () => { if (this.theirs !== this.mark()) this.say('all', { state: this.state }); });
    this.change();
  }
  awake(id) { return this.alone || id === this.id || Date.now() - (this.heard.get(id) ?? this.born) < Crowd.LOST; }
  put(changes) {
    const state = {};
    let version = Math.max(0, ...Object.values(this.state).map((e) => e[1]));
    for (const [key, value] of Object.entries(changes)) state[key] = this.state[key] = [value, ++version, this.id];
    this.say('set', { state });
    this.change();
  }
  end(status) { for (const name of Object.keys(this.timers || {})) this.cancel(name); super.end(status); }
}
