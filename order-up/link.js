/* Links 2 to 6 phones by a short code, through Supabase Realtime broadcast. Nothing is stored on the server.
   Made from last-to-brake/party.js, with a hard limit on messages for a busy game.

   The phone that made the code is the host. Each phone owns one small record (`mine`) and only the host writes the shared game (`g`).
   Every message carries the sender's whole record, and the host's also the game, so a lost message fixes itself with the next one.

   const party = new Party({ game, code, host: true, id, onchange, validMine, validGame });
   party.set({ ... })           change this phone's own record        party.mine
   party.setGame(g)             host only: replace the shared game    party.g
   party.others                 Map of id -> { mine, heard, gone }    party.here(id): is that phone with us right now
   party.now()                  the host's clock, the same on every phone to a few hundredths of a second; party.timed says it's known
   party.refuse(id)             host only: no room for this phone
   party.status                 'connecting' | 'waiting' | 'linked' | 'away' | 'lost' | 'left' (a guest: about the host) | 'full' | 'moved'

   THE LIMIT. The free plan allows 100 messages a second for the whole project, and one message to a room of n phones counts n times.
   So each phone waits at least n * n / ROOM seconds between two messages, and a change made while it waits goes out with the next one.
   Nothing is lost by that, because every message has the whole record. However fast everybody taps, or if all come back at once,
   a room can't send more than about ROOM a second, and never much more than that in any one second. A change after a quiet moment still goes out at once. */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells anything
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % 20]).join('');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');

class Party {
  static PING = 4000;     // a phone that had nothing to say for this long says it's there
  static ROOM = 30;       // the most messages a second for the whole room, counted the way the server does
  static SILENT = 10500;   // no word for this long: that phone is gone

  constructor({ game, code, host, id, mine = {}, v = 0, g = null, gv = 0, onchange, validMine = () => true, validGame = () => true }) {
    Object.assign(this, { code, host, id, mine, v, g, gv, onchange, validMine, validGame });
    this.topic = `realtime:${game}-party-${code}`;
    this.born = Date.now(); this.inst = newId(); this.others = new Map(); this.hostId = null;
    this.status = 'connecting'; this.joined = this.closed = false; this.tries = this.ref = this.pinged = this.quick = 0; this.clocks = [];
    this.stop = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.stop.signal });
    on(document, 'visibilitychange', () => document.hidden ? this.say('away') : this.wake());
    on(window, 'pageshow', (e) => e.persisted && this.wake());
    on(window, 'offline', () => this.drop());
    on(window, 'online', () => { this.tries = 0; this.open(); });
    this.sent = 0; this.held = null; this.waiting = {}; this.beatEvery = Party.PING;
    this.timer = setInterval(() => this.tick(), 500);
    this.open();
  }

  /* ---- the line to the server ---- */
  open() {
    if (this.closed) return;
    this.drop(); clearTimeout(this.retry);
    const { url, key } = window.ONLINE;
    let ws;
    try { ws = new WebSocket(`${url.replace('https', 'wss')}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`); } catch { return this.again(); }
    this.ws = ws; this.opened = Date.now();
    ws.onopen = () => {
      this.beat = Date.now(); this.asked = 0; this.join = String(++this.ref);
      this.raw('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }, this.topic, this.join);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      this.asked = 0; // any word at all shows that the line is alive
      if (m.topic === 'phoenix') return;
      if (m.event === 'phx_reply' && m.ref === this.join) {
        if (m.payload?.status !== 'ok') return this.lineLost();
        this.joined = true; this.tries = 0; this.ping(true); this.change();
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
  lineLost() { this.drop(); this.again(); }
  again() { clearTimeout(this.retry); if (!this.closed) this.retry = setTimeout(() => this.open(), [300, 1000, 2000, 4000, 8000][Math.min(this.tries++, 4)] * (.6 + Math.random() * .8)); }
  raw(event, payload, topic = this.topic, ref = String(++this.ref)) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: topic === 'phoenix' ? null : this.join })); }
  // how long this phone has to wait between two messages
  get gap() { let n = 1; for (const o of this.others.values()) if (Date.now() - o.heard < 15000) n++; return Math.max(250, n * n * 1000 / Party.ROOM); }
  say(t, more) { // everything but a goodbye goes through the limit
    if (!this.joined) return;
    if (t === 'bye' || t === 'away') return this.send(t);
    Object.assign(this.waiting, more);
    if (this.held) return;
    const wait = this.sent + this.gap - Date.now();
    if (wait <= 0) this.send(t); else this.held = setTimeout(() => { this.held = null; this.send(t); }, wait);
  }
  send(t) {
    if (!this.joined) return;
    const more = this.waiting; this.waiting = {}; clearTimeout(this.held); this.held = null;
    this.sent = this.pinged = Date.now(); this.beatEvery = Party.PING * (.85 + Math.random() * .3);
    const now = Date.now(), payload = { t, id: this.id, inst: this.inst, born: this.born, host: this.host, mine: this.mine, v: this.v, s: now, ...more };
    if (this.host) { // the game, and for each phone when its last word came, so that it can work out this clock
      Object.assign(payload, { g: this.g, gv: this.gv });
      payload.heard = {}; for (const [id, o] of this.others) if (now - o.at < 15000) payload.heard[id] = [o.s, now - o.at];
    }
    this.raw('broadcast', { type: 'broadcast', event: 'm', payload });
  }
  // `quick` asks the host for an answer now
  ping(quick = false) { this.say('ping', quick && !this.host ? { q: 1 } : null); }

  /* ---- the other phones ---- */
  hear(m) {
    if (!m || typeof m !== 'object' || this.closed || typeof m.id !== 'string' || m.id.length > 40) return;
    const now = Date.now();
    if (m.id === this.id) { if (m.inst !== this.inst && m.born > this.born) this.end('moved'); return; } // the same player in a second tab: the newer one goes on
    if (m.host && this.host) return;
    if (!this.others.has(m.id) && this.others.size > 30) return;
    const o = this.others.get(m.id) || { mine: {}, v: -1 };
    this.others.set(m.id, o);
    o.heard = o.at = now; o.s = m.s; o.gone = m.t === 'bye' ? 'left' : m.t === 'away' ? 'away' : null;
    if (Number.isSafeInteger(m.v) && m.v > o.v && this.validMine(m.mine)) { o.v = m.v; o.mine = m.mine; }
    if (m.host) {
      this.hostId = m.id;
      if (m.full === this.id) return this.end('full');
      if (Number.isSafeInteger(m.gv) && m.gv > this.gv && this.validGame(m.g)) { this.gv = m.gv; this.g = m.g; }
      const [s, held] = m.heard?.[this.id] || [];
      if (Number.isFinite(s) && Number.isFinite(held) && Number.isFinite(m.s)) { const took = now - s - held; if (took >= 0 && took < 3000) { this.clocks.push({ took, ahead: m.s - (now - took / 2) }); if (this.clocks.length > 12) this.clocks.shift(); } }
    }
    if (this.host && m.q) this.ping();
    this.change();
  }
  here(id) { const o = this.others.get(id); return id === this.id || (!!o && !o.gone && Date.now() - o.heard < Party.SILENT); }
  // seconds since a phone was last heard, or since this page opened; a phone that said goodbye has been gone for ever
  silence(id) { const o = this.others.get(id); return id === this.id ? 0 : o?.gone === 'left' ? Infinity : (Date.now() - (o ? o.heard : this.born)) / 1000; }
  refuse(id) { this.say('ping', { full: id }); this.others.delete(id); }
  get timed() { return this.host || this.clocks.length > 0; }
  now() { return Date.now() + (this.host || !this.clocks.length ? 0 : this.clocks.reduce((a, b) => b.took < a.took ? b : a).ahead); }

  /* ---- what's shared ---- */
  set(more) { this.mine = { ...this.mine, ...more }; this.v = Math.max(this.v + 1, Date.now()); this.say('set'); this.change(); }
  setGame(g) { if (!this.host) return; this.g = g; this.gv = Math.max(this.gv + 1, Date.now()); this.say('set'); this.change(); }

  /* ---- time and sleep ---- */
  wake() {
    if (this.closed) return;
    this.tries = 0;
    // after a lock the line often looks open but is dead, so ask, and open a new one if there's no quick answer
    for (const o of this.others.values()) o.heard = Math.max(o.heard, Date.now() - Party.SILENT + 3000);
    if (this.joined) { this.beat = this.asked = Date.now(); this.quick = Date.now() + 5000; this.raw('heartbeat', {}, 'phoenix'); this.ping(true); this.change(); } else this.open();
  }
  tick() {
    const now = Date.now();
    if (this.closed || document.hidden) return;
    if (this.ws && !this.joined && now - this.opened > 6000) return this.lineLost();
    if (this.joined) {
      if (this.asked && now - this.asked > (now < this.quick ? 1500 : 4000)) return this.open();
      if (now - this.beat > 15000) { this.beat = this.asked = now; this.raw('heartbeat', {}, 'phoenix'); }
      const first = !this.host && this.clocks.length < 4; // a new phone asks a few times in a row to learn the clock
      if (now - this.pinged >= (first ? 900 : this.beatEvery)) this.ping(first);
    }
    this.change();
  }
  change() {
    if (this.closed) return;
    const h = this.others.get(this.hostId);
    this.status = !this.joined ? 'connecting' : this.host ? 'linked' : !h ? 'waiting' : h.gone ? h.gone : Date.now() - h.heard > Party.SILENT ? 'lost' : 'linked';
    this.onchange?.(this);
  }
  end(status) {
    if (status === 'left') this.say('bye');
    this.closed = true; this.drop(); this.status = status;
    clearInterval(this.timer); clearTimeout(this.retry); clearTimeout(this.held); this.stop.abort();
    this.onchange?.(this);
  }
}
