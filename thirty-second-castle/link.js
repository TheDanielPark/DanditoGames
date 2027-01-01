/* Links two phones by a short code, through Supabase Realtime broadcast. Nothing is stored on the server:
   both phones keep the whole shared state, send it along with every ping, and merge what they get,
   so a lost message or a phone that was away fixes itself with the next ping.

   const link = new Link({ code, role: 'host' | 'guest', id, onchange, onpos });
   link.set(key, value)   shared state, the last change wins
   link.pos(x, y)         a position, sent often and never repeated
   link.now()             the first phone's clock, the same on both phones to a few hundredths of a second; link.timed says it's known
   link.status            'connecting' | 'waiting' | 'linked' | 'away' | 'lost' | 'left' | 'full' | 'moved'
   Free plan limits, for the whole project: 200 phones at once and 100 messages a second, sent and received both counted. */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells anything
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % 20]).join('');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');

class Link {
  static PING = 2000;     // how often each phone checks on the other
  static SILENT = 4600;   // no word for this long: the other phone is gone
  static POS = 300;       // at most 3 positions a second

  constructor({ code, role, id, peer = null, state = {}, valid = () => true, onchange, onpos }) {
    Object.assign(this, { code, role, id, peer, state, valid, onchange, onpos });
    this.topic = 'realtime:sixty-second-castle-2-' + code;
    this.born = Date.now(); this.inst = newId();
    this.status = 'connecting'; this.joined = false; this.closed = false;
    this.heard = 0; this.clocks = []; this.tries = 0; this.ref = 0; this.delays = []; this.worst = 0;
    this.away = null; this.off = null; this.fresh = 0; this.quick = 0;
    this.stop = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.stop.signal });
    on(document, 'visibilitychange', () => document.hidden ? this.sleep() : this.wake());
    on(window, 'pageshow', (e) => e.persisted && this.wake());
    on(window, 'offline', () => { this.cut(); this.drop(); });
    on(window, 'online', () => { if (this.off) this.off.on = Date.now(); this.tries = 0; this.open(); });
    this.timer = setInterval(() => this.tick(), 500);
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
        this.joined = true; this.tries = 0; this.fresh = Date.now(); this.ping(); this.change();
      } else if (m.event === 'phx_error' || m.event === 'phx_close') this.lineLost();
      else if (m.event === 'broadcast' && m.payload?.event === 'm') this.hear(m.payload.payload);
    };
    ws.onclose = ws.onerror = () => this.lineLost();
  }
  drop() {
    const ws = this.ws; this.ws = null; this.joined = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch {} }
    this.change();
  }
  lineLost() { if (!document.hidden) this.cut(); this.drop(); this.again(); }
  again() {
    clearTimeout(this.retry);
    if (!this.closed) this.retry = setTimeout(() => this.open(), [300, 1000, 2000, 4000, 5000][Math.min(this.tries++, 4)]);
  }
  raw(event, payload, topic = this.topic, ref = String(++this.ref)) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: topic === 'phoenix' ? null : this.join }));
  }
  say(t, more) {
    if (this.joined) this.raw('broadcast', { type: 'broadcast', event: 'm', payload: { t, id: this.id, inst: this.inst, born: this.born, role: this.role, peer: this.peer, ...more } });
  }

  /* ---- the other phone ---- */
  ping() { this.pinged = Date.now(); this.say('ping', { s: this.pinged, state: this.state, x: this.at?.x, y: this.at?.y }); }
  hear(m) {
    if (!m || typeof m !== 'object' || this.closed) return;
    if (m.id === this.id) { // the same player in a second tab: the newer one goes on
      if (m.inst !== this.inst && m.born > this.born) { this.end('moved'); }
      return;
    }
    if (m.role === this.role || typeof m.id !== 'string') return;
    const now = Date.now();
    if (this.role === 'host') {
      if (m.id !== this.peer) {
        if (m.t !== 'ping') return;
        // the place is free, or the other phone has been gone a while
        if (this.peer && now - this.heard < 15000) return this.say('full', { to: m.id });
        this.peer = m.id; this.delays = [];
      }
    } else {
      if (m.t === 'full') { if (m.to === this.id) this.end('full'); return; }
      if (m.peer !== this.id) return;
      this.peer = m.id;
    }
    if (m.t === 'bye') { this.gone = 'left'; this.heard = now; if (this.role === 'host') this.peer = null; return this.change(); }
    this.heard = now; this.gone = m.t === 'away' ? 'away' : null;
    if (m.t === 'ping') this.say('pong', { s: m.s, n: now, state: this.state });
    if (m.t === 'pong' && Number.isFinite(m.s) && m.s <= now) {
      if (Number.isFinite(m.n) && now - m.s < 3000) { this.clocks.push({ took: now - m.s, ahead: m.n - (m.s + now) / 2 }); if (this.clocks.length > 12) this.clocks.shift(); }
      this.measure(now - m.s, m.s, now);
    }
    if (m.state) this.merge(m.state);
    if (Number.isFinite(m.x) && Number.isFinite(m.y)) this.onpos?.(m.x, m.y);
    this.change();
  }
  // the quickest answer tells the other phone's clock best
  get timed() { return this.role === 'host' || this.clocks.length > 0; }
  now() { return Date.now() + (this.role === 'host' || !this.clocks.length ? 0 : this.clocks.reduce((a, b) => b.took < a.took ? b : a).ahead); }
  measure(round, sent, now) {
    // only an answer to a ping sent after coming back proves that the phone is back
    for (const [name, from, to] of [['away', 'at', 'back'], ['off', 'at', 'on']]) {
      const gap = this[name];
      if (!gap?.[to] || sent < gap[to]) continue;
      this[name] = null;
      this.onback?.(name, gap[to] - gap[from], now - gap[to]);
    }
    if (sent < this.fresh) return; // asked before a pause: that wait is no delay
    const one = Math.round(round / 2);
    this.delays.push(one); if (this.delays.length > 15) this.delays.shift();
    this.worst = Math.max(this.worst, one);
  }
  get delay() { const d = [...this.delays].sort((a, b) => a - b); return d.length ? d[d.length >> 1] : null; }

  /* ---- shared state: key -> [value, version, role], the higher version wins ---- */
  get(key) { return this.state[key]?.[0]; }
  set(key, value) {
    const version = Math.max(0, ...Object.values(this.state).map((e) => e[1])) + 1;
    this.state[key] = [value, version, this.role];
    this.say('set', { state: { [key]: this.state[key] } });
    this.change();
  }
  merge(theirs) {
    if (typeof theirs !== 'object') return;
    for (const [key, e] of Object.entries(theirs)) {
      if (!Array.isArray(e) || !Number.isSafeInteger(e[1]) || !['host', 'guest'].includes(e[2]) || !this.valid(key, e[0])) continue;
      const mine = this.state[key];
      if (!mine || e[1] > mine[1] || (e[1] === mine[1] && e[2] > mine[2])) this.state[key] = [e[0], e[1], e[2]];
    }
  }
  pos(x, y) {
    this.next = this.at = { x, y };
    if (this.posTimer) return;
    const send = () => {
      this.posTimer = null;
      if (!this.next) return;
      this.say('pos', this.next); this.next = null;
      this.posTimer = setTimeout(send, Link.POS);
    };
    send();
  }

  /* ---- time, sleep and signal ---- */
  cut() { if (!(Date.now() < this.quick)) this.off ??= { at: Date.now() }; } // just after a lock, a dead line is no lost signal
  sleep() { this.away = { at: Date.now() }; this.say('away'); }
  wake() {
    if (this.closed) return;
    if (this.away) this.away.back = Date.now();
    this.tries = 0; this.fresh = Date.now(); this.quick = this.fresh + 5000;
    // after a lock the line often looks open but is dead, so ask, and open a new one if there's no quick answer
    if (this.joined) { this.beat = this.beatAsked = Date.now(); this.raw('heartbeat', {}, 'phoenix'); this.ping(); this.change(); }
    else this.open();
  }
  tick() {
    const now = Date.now();
    if (this.closed || document.hidden) return;
    if (this.ws && !this.joined && now - this.opened > 6000) return this.lineLost();
    if (this.joined) {
      if (this.beatAsked && now - this.beatAsked > (now < this.quick ? 1500 : 4000)) { this.cut(); return this.open(); }
      if (now - this.beat > 15000) { this.beat = this.beatAsked = now; this.raw('heartbeat', {}, 'phoenix'); }
      if (now - this.pinged >= (this.status === 'linked' ? Link.PING : 1000) - 100) this.ping();
      // the line is back, though the phone never said so
      if (this.off && !this.off.on) this.off.on = this.pinged;
    }
    this.change();
  }
  change() {
    if (this.closed) return;
    const linked = this.peer && this.heard;
    this.status = !this.joined ? 'connecting' : this.gone === 'left' ? 'left' : !linked ? 'waiting'
      : this.gone ? this.gone : Date.now() - this.heard > Link.SILENT ? 'lost' : 'linked';
    this.onchange?.(this);
  }
  end(status) {
    if (status === 'left') this.say('bye');
    this.drop(); this.closed = true; this.status = status;
    clearInterval(this.timer); clearTimeout(this.retry); clearTimeout(this.posTimer); this.stop.abort();
    this.onchange?.(this);
  }
}
