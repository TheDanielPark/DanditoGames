/* Links 3 to 6 phones by a short code, through Supabase Realtime broadcast, for slow games where people mostly talk.
   Nothing is stored on the server and no phone is in charge: every phone keeps the whole shared state, so anyone's
   phone can lock, reload or leave and the others go on. A phone that was away gets everything back when it returns.

   const room = new Room({ game, code, id, state, ahead, valid, onchange });
   room.set(key, value)   shared state, the last change wins; `valid` must accept every key and value that comes in
   room.get(key)
   room.now()             a clock that is the same on every phone; room.timed says it's known
   room.synced            true once another phone had the very same state
   room.awake(id)         whether that phone was heard from lately
   room.status            'connecting' | 'on' | 'moved' (opened in another tab) | 'left'

   Messages: one for each change, and a small "still here" from each phone every 8 seconds or so, which carries a
   fingerprint of its state. Only when two fingerprints differ does somebody send the whole state.
   Six phones come to about 5 messages a second in the free plan's count (sent and received, limit 100 for the project). */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells anything
const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const newCode = () => Array.from({ length: 4 }, () => LETTERS[random(20)]).join('');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');

class Room {
  static PING = 8000;
  static SILENT = 21000;

  constructor({ game, code, id, state = {}, ahead = null, valid, onchange }) {
    Object.assign(this, { code, id, state, ahead, valid, onchange });
    this.topic = `realtime:${game}-${code}`;
    this.inst = newId(); this.born = Date.now();
    this.status = 'connecting'; this.joined = this.closed = false;
    this.tries = this.ref = this.wholeAt = 0; this.wholeMark = '';
    this.heard = new Map();
    this.stop = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.stop.signal });
    on(document, 'visibilitychange', () => document.hidden ? this.say('away') : this.wake());
    on(window, 'pageshow', (e) => e.persisted && this.wake());
    on(window, 'offline', () => this.drop());
    on(window, 'online', () => { this.tries = 0; this.open(); });
    this.timer = setInterval(() => this.tick(), 1000);
    this.open();
  }

  /* ---- the line to the server ---- */
  open() {
    if (this.closed) return;
    this.drop();
    clearTimeout(this.retry);
    const { url, key } = window.ONLINE;
    let ws;
    try { ws = new WebSocket(`${url.replace('https', 'wss')}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`); } catch { return this.again(); }
    this.ws = ws; this.opened = Date.now();
    ws.onopen = () => {
      this.beat = Date.now(); this.beatAsked = 0;
      this.join = String(++this.ref);
      this.raw('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }, this.topic, this.join);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      this.beatAsked = 0; // any word at all shows that the line is alive
      if (m.topic === 'phoenix') return;
      if (m.event === 'phx_reply' && m.ref === this.join) {
        if (m.payload?.status !== 'ok') return this.lineLost();
        this.joined = true; this.tries = 0; this.status = 'on'; this.ping(); this.change();
      } else if (m.event === 'phx_error' || m.event === 'phx_close') this.lineLost();
      else if (m.event === 'broadcast' && m.payload?.event === 'm') this.hear(m.payload.payload);
    };
    ws.onclose = ws.onerror = () => this.lineLost();
  }
  drop() {
    const ws = this.ws; this.ws = null; this.joined = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch {} }
    if (!this.closed && this.status !== 'connecting') { this.status = 'connecting'; this.change(); }
  }
  lineLost() { this.drop(); this.again(); }
  again() {
    clearTimeout(this.retry);
    if (!this.closed) this.retry = setTimeout(() => this.open(), [300, 1000, 2000, 4000, 8000][Math.min(this.tries++, 4)]);
  }
  raw(event, payload, topic = this.topic, ref = String(++this.ref)) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: topic === 'phoenix' ? null : this.join }));
  }
  say(t, more) {
    if (!this.joined) return;
    this.raw('broadcast', { type: 'broadcast', event: 'm', payload: { t, id: this.id, inst: this.inst, born: this.born, mark: this.mark(), ...(this.timed && { now: this.now() }), ...more } });
  }

  /* ---- the other phones ---- */
  mark() { // a fingerprint of the state: the same on two phones only when they agree
    let h = 5381;
    for (const key of Object.keys(this.state).sort()) for (const c of `${key}:${this.state[key][1]}:${this.state[key][2]};`) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
    return h.toString(36);
  }
  ping() { this.next = Date.now() + Room.PING * (.8 + Math.random() * .4); this.say('ping'); }
  hear(m) {
    if (this.closed || !m || typeof m !== 'object' || typeof m.id !== 'string') return;
    if (m.id === this.id) { // the same player in a second tab: the newer one goes on
      if (m.inst !== this.inst && m.born > this.born) this.end('moved');
      return;
    }
    if (m.t === 'away') this.heard.set(m.id, 0);
    else this.heard.set(m.id, Date.now());
    if (!this.timed && Number.isFinite(m.now)) this.ahead = m.now - Date.now();
    if (m.state) this.merge(m.state);
    const mine = this.mark();
    if (m.mark === mine) { this.synced = true; clearTimeout(this.whole); this.whole = null; } // somebody already sent what was missing
    else if (!this.whole && !(this.wholeMark === mine && Date.now() - this.wholeAt < 2500))
      this.whole = setTimeout(() => { this.whole = null; this.wholeAt = Date.now(); this.wholeMark = this.mark(); this.say('all', { state: this.state }); }, 40 + Math.random() * 360);
    this.change();
  }
  awake(id) { return id === this.id || Date.now() - (this.heard.get(id) ?? this.born) < Room.SILENT; }
  get timed() { return this.ahead !== null; }
  now() { return Date.now() + (this.ahead || 0); }

  /* ---- shared state: key -> [value, version, who], the higher version wins ---- */
  get(key) { return this.state[key]?.[0]; }
  set(key, value) {
    const version = Math.max(0, ...Object.values(this.state).map((e) => e[1])) + 1;
    this.state[key] = [value, version, this.id];
    this.say('set', { state: { [key]: this.state[key] } });
    this.change();
  }
  merge(theirs) {
    if (typeof theirs !== 'object') return;
    for (const [key, e] of Object.entries(theirs)) {
      if (!Array.isArray(e) || !Number.isSafeInteger(e[1]) || e[1] > 1e9 || !/^[0-9a-f]{16}$/.test(e[2]) || !this.valid(key, e[0])) continue;
      const mine = Object.hasOwn(this.state, key) && this.state[key];
      if (!mine || e[1] > mine[1] || (e[1] === mine[1] && e[2] > mine[2])) this.state[key] = [e[0], e[1], e[2]];
    }
  }

  /* ---- time and sleep ---- */
  wake() {
    if (this.closed) return;
    this.tries = 0;
    // after a lock the line often looks open but is dead, so ask, and open a new one if there's no quick answer
    if (this.joined) { this.beat = this.beatAsked = Date.now(); this.quick = this.beat + 5000; this.raw('heartbeat', {}, 'phoenix'); this.ping(); this.change(); }
    else this.open();
  }
  tick() {
    const now = Date.now();
    if (this.closed || document.hidden) return;
    if (this.ws && !this.joined && now - this.opened > 7000) return this.lineLost();
    if (this.joined) {
      if (this.beatAsked && now - this.beatAsked > (now < this.quick ? 1500 : 5000)) return this.open();
      if (now - this.beat > 20000) { this.beat = this.beatAsked = now; this.raw('heartbeat', {}, 'phoenix'); }
      if (now >= this.next) this.ping();
    }
    this.change();
  }
  change() { if (!this.closed) this.onchange?.(this); }
  end(status) {
    this.closed = true; this.drop(); this.status = status;
    clearInterval(this.timer); clearTimeout(this.retry); clearTimeout(this.whole); this.stop.abort();
    this.onchange?.(this);
  }
}
