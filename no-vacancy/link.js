/* A room for very many phones (up to 40 or so), through Supabase Realtime. Nothing is stored on the server.

   WHY IT'S CHEAP. One phone, the host, runs the game. Everybody else listens to one channel ("down") that only the host
   speaks on, and sends its own small record to a second channel ("up") that only the host listens to, over plain web
   requests. So a word from a player costs 2 messages (sent, received) instead of one for each phone in the room, and the
   host gathers many of them into one answer. Cost grows with the players, not with their square.

   THE LIMIT. The free plan allows 100 messages a second for the whole project. Here each phone has its own tenth of a
   second in turn on the shared clock (never more than 10 players speak in a second: 20 messages), and the host waits
   n * 40 ms between two answers (25 a second). However fast everybody taps, a seated room can't go much above 45 a second.

   const room = new Link({ code, id, mine, g, onchange, ontick });
   room.set({...})        change this phone's record; it goes out at this phone's next turn. Resent until the host has it
   room.soft({...})       the same for progress that may wait: at most every 2.5 seconds
   room.g                 the game as the host tells it. room.hosting: this phone runs it
   room.push(how)         host: tell everybody. how: 0 now, 1 soon, 2 whenever (progress)
   room.recs              host: Map of id -> { mine, v, heard, away }
   room.now()             the host's clock
   room.status            'connecting' | 'waiting' (no host heard yet) | 'on' | 'lost' | 'full' | 'moved' | 'left'

   IF THE HOST GOES (locks the phone, leaves, loses signal) the next player's phone takes over: everybody has the whole
   game. g.t is the term, one higher for each new host; the higher one is right, and an old host that comes back gives way. */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells anything
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % 20]).join('');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => n.toString(16).padStart(2, '0')).join('');

class Link {
  static TURN = 100;      // ms of each phone's turn
  static STILL = 15000;   // a phone with nothing to say
  static SILENT = 42000;  // no word for this long: that phone is away
  static BEAT = [6000, 2500]; // the host says at least something this often: waiting, playing

  constructor({ code, id, mine = {}, v = 0, g = null, onchange, ontick }) {
    Object.assign(this, { code, id, mine, v, g, onchange, ontick });
    this.solo = code === 'SOLO';
    this.inst = newId(); this.born = this.woke = Date.now();
    this.recs = new Map(); this.refused = [];
    this.status = 'connecting'; this.joined = this.closed = false;
    this.tries = this.ref = 0; this.ahead = null; this.term = -1;
    this.heardHost = 0; this.saidAt = 0; this.toldAt = 0; this.dirty = false; this.softly = false; this.pend = 9;
    this.stop = new AbortController();
    if (this.solo) { this.joined = true; this.status = 'on'; }
    else {
      const on = (target, type, fn) => target?.addEventListener?.(type, fn, { signal: this.stop.signal });
      on(globalThis.document, 'visibilitychange', () => document.hidden ? this.sleep() : this.wake());
      if (globalThis.document) {
        on(window, 'pageshow', (e) => e.persisted && this.wake());
        on(window, 'offline', () => this.drop());
        on(window, 'online', () => { this.tries = 0; this.open(); });
      }
      this.open();
    }
    this.timer = setInterval(() => this.tick(), 100);
  }
  get hosting() { return !!this.g && this.g.h === this.id; }
  now() { return this.hosting || this.ahead === null ? Date.now() + (this.keep || 0) : Date.now() + this.ahead; }

  /* ---- the line: everybody hears "down", the host also hears "up" ---- */
  topic(way) { return `no-vacancy2-${way}-${this.code}`; }
  open() {
    if (this.closed || this.solo) return;
    this.drop(); clearTimeout(this.retry);
    const { url, key } = globalThis.ONLINE;
    let ws;
    try { ws = new WebSocket(`${url.replace('https', 'wss')}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`); } catch { return this.again(); }
    this.ws = ws; this.opened = Date.now(); this.upRef = null; this.upOn = false;
    ws.onopen = () => { this.beat = Date.now(); this.asked = 0; this.join = this.enter('down'); if (this.hosting) this.upRef = this.enter('up'); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      this.asked = 0; // any word at all shows that the line is alive
      if (m.topic === 'phoenix') return;
      if (m.event === 'phx_reply' && (m.ref === this.join || m.ref === this.upRef)) {
        if (m.payload?.status !== 'ok') return this.lineLost();
        if (m.ref === this.upRef) { this.upOn = true; this.push(0); }
        else { this.joined = true; this.tries = 0; if (!this.hosting) this.hello(); }
        this.change();
      } else if (m.event === 'phx_error' || m.event === 'phx_close') { if (!m.topic.includes('-up-') || this.hosting) this.lineLost(); }
      else if (m.event === 'broadcast' && m.payload?.event === 'm') m.topic.includes('-up-') ? this.hearUp(m.payload.payload) : this.hearDown(m.payload.payload);
    };
    ws.onclose = ws.onerror = () => this.lineLost();
  }
  enter(way) {
    const ref = String(++this.ref), topic = 'realtime:' + this.topic(way);
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ topic, event: 'phx_join', ref, join_ref: ref, payload: { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } } }));
    return ref;
  }
  exit(way) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ topic: 'realtime:' + this.topic(way), event: 'phx_leave', ref: String(++this.ref), payload: {} })); }
  drop() {
    const ws = this.ws; this.ws = null; this.joined = false; this.upOn = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch {} }
  }
  lineLost() { this.drop(); this.again(); this.change(); }
  again() { clearTimeout(this.retry); if (!this.closed) this.retry = setTimeout(() => this.open(), [400, 1200, 2500, 5000, 9000][Math.min(this.tries++, 4)] * (.5 + Math.random())); }

  /* ---- a player's word, over a web request ---- */
  sendUp(more) {
    if (this.solo || this.closed) return;
    this.saidAt = Date.now(); this.dirty = this.softly = false;
    const { url, key } = globalThis.ONLINE, payload = { id: this.id, inst: this.inst, born: this.born, v: this.v, mine: this.mine, ...more };
    fetch(url + '/realtime/v1/api/broadcast', { method: 'POST', keepalive: true, headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ topic: this.topic('up'), event: 'm', payload }] }) }).catch(() => { this.dirty = true; });
  }
  hello() { clearTimeout(this.greet); this.greet = setTimeout(() => !this.hosting && this.joined && this.sendUp({ q: 1 }), this.me ? this.turn() : 50 + Math.random() * (this.tries ? 3500 : 2400)); }
  get me() { return this.g?.p.find((p) => p.i === this.id); }
  get crowd() { return Math.max(1, this.g ? this.g.p.filter((p) => !p.b).length : 1); }
  turn() { // ms until this phone's turn
    const round = Math.max(600, this.crowd * Link.TURN), seat = this.me?.s ?? Math.floor(Math.random() * this.crowd), t = this.now(), mine = Math.floor(t / round) * round + (seat * Link.TURN) % round;
    return mine >= t ? mine - t : mine + round - t;
  }
  set(more) { this.mine = { ...this.mine, ...more }; this.v++; this.dirty = true; this.due = Date.now() + this.turn(); if (this.hosting) this.ontick?.(this); this.change(); }
  soft(more) { this.mine = { ...this.mine, ...more }; if (!this.hosting) { this.v++; this.softly = true; } }

  /* ---- the host ---- */
  hearUp(m) {
    if (!this.hosting || !m || typeof m.id !== 'string' || !/^[0-9a-f]{10}$/.test(m.id) || typeof m.mine !== 'object' || !m.mine || !Number.isSafeInteger(m.v)) return;
    if (m.id === this.id) { if (m.inst !== this.inst && m.born > this.born) this.end('moved'); return; }
    if (this.recs.size > 120 && !this.recs.has(m.id)) return;
    if (!this.recs.has(m.id)) this.rush = [...(this.rush || []).filter((t) => Date.now() - t < 3000), Date.now()];
    const o = this.recs.get(m.id) || { v: -1, mine: {} };
    this.recs.set(m.id, o);
    o.heard = Date.now(); o.away = m.away ? 1 : 0; o.bye = m.bye ? 1 : 0;
    if (m.v >= o.v || m.inst !== o.inst) { o.v = m.v; o.mine = m.mine; o.inst = m.inst; }
    if (m.q) this.push(0);
    this.ontick?.(this, m.id);
  }
  awake(id) { const o = this.recs.get(id); return id === this.id || (!!o && !o.away && !o.bye && Date.now() - o.heard < Link.SILENT); }
  push(how = 1) { this.pend = Math.min(this.pend, how); }
  tell(more) {
    if (!this.g) return;
    this.toldAt = Date.now(); this.pend = 9; this.g.v++;
    for (const p of this.g.p) if (!p.b) p.k = p.i === this.id ? this.v : this.recs.get(p.i)?.v ?? p.k;
    if (this.solo || this.ws?.readyState !== 1) return;
    this.ws.send(JSON.stringify({ topic: 'realtime:' + this.topic('down'), event: 'broadcast', ref: String(++this.ref), join_ref: this.join, payload: { type: 'broadcast', event: 'm', payload: { g: this.g, now: this.now(), no: this.refused, ...more } } }));
    this.refused = [];
  }
  take() { // this phone becomes the host
    this.keep = (this.ahead ?? 0); this.recs.clear();
    for (const p of this.g.p) if (!p.b) this.recs.set(p.i, { v: p.k ?? -1, mine: {}, heard: Date.now(), away: p.i === this.g.h ? 1 : 0 });
    this.g = { ...this.g, t: this.g.t + 1, h: this.id, v: 0 };
    if (this.g.to) this.g.to = Math.max(this.g.to, this.now() + (this.g.ph === 'vote' ? 8000 : 0)); // everybody gets time to tell this phone what the old one knew
    this.upRef = this.enter('up'); this.push(0); this.ontick?.(this); this.change();
  }

  /* ---- what the host says ---- */
  hearDown(m) {
    if (!m?.g || this.closed || typeof m.g !== 'object' || !Array.isArray(m.g.p)) return;
    const g = m.g, mine = this.g;
    if (mine && (g.t < mine.t || (g.t === mine.t && g.h !== mine.h && g.h > mine.h))) { if (this.hosting) this.push(0); return; }
    if (mine && g.t === mine.t && g.h === mine.h && g.v <= mine.v) return;
    if (this.hosting && g.h !== this.id) { this.exit('up'); this.upOn = false; this.dirty = true; }
    if (m.no?.includes(this.id)) return this.end('full');
    const fresh = this.term !== g.t || !mine;
    if (fresh) { this.term = g.t; this.ahead = null; }
    this.heardHost = Date.now(); this.hostGone = !!m.gone;
    this.ahead = Math.max(this.ahead ?? -Infinity, m.now - Date.now()); // the quickest message has the best clock
    this.g = g;
    if (fresh && mine && g.h !== this.id) { this.dirty = true; this.due = Date.now() + this.turn(); } // a new host knows nobody's record yet
    const me = this.me;
    if (me && me.k < this.v && !this.dirty && !this.softly && Date.now() - this.saidAt > 2500 + this.crowd * 100) { this.dirty = true; this.due = Date.now() + this.turn(); } // it never arrived
    if (!me && this.was && g.h !== this.id) this.out = true;
    if (me) this.was = true;
    this.change();
  }

  /* ---- time and sleep ---- */
  sleep() { if (this.hosting) { if (this.g.p.filter((p) => !p.b && p.a).length > 1) this.tell({ gone: 1 }); } else this.sendUp({ away: 1 }); }
  wake() {
    if (this.closed || this.solo) return;
    this.tries = 0; this.woke = Date.now();
    for (const o of this.recs.values()) o.heard = Math.max(o.heard || 0, Date.now() - Link.SILENT + 20000);
    // after a lock the line often looks open but is dead, so ask, and open a new one if there's no quick answer
    if (this.joined && this.ws?.readyState === 1) { this.beat = this.asked = Date.now(); this.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++this.ref) })); this.hosting ? this.sendUp({ q: 1 }) : this.hello(); }
    else this.open();
  }
  tick() {
    const now = Date.now();
    if (this.closed || globalThis.document?.hidden) return;
    if (!this.solo) {
      if (this.ws && !this.joined && now - this.opened > 7000) return this.lineLost();
      if (this.joined) {
        if (this.asked && now - this.asked > (now - this.woke < 6000 ? 1800 : 6000)) { this.asked = 0; return this.open(); }
        if (now - this.beat > 20000) { this.beat = this.asked = now; this.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++this.ref) })); }
      }
    }
    if (this.hosting) {
      if (this.solo || (now - this.woke > 2200 || this.g.v === 0)) this.ontick?.(this); // after a lock: first listen whether somebody took over
      if (this.joined && (this.solo || this.upOn) && (now - this.woke > 2200 || this.pend === 0)) {
        const n = this.crowd, gap = [Math.max(this.rush?.length > 5 && now - this.rush.at(-1) < 2500 ? 1500 : this.g.ph === 'lobby' && n > 1 ? 1000 : 250, n * 40), Math.max(700, n * 75), Link.BEAT[1], Link.BEAT[this.g.ph === 'play' ? 1 : 0]][Math.min(3, this.pend)];
        if (now - this.toldAt >= gap) this.tell();
      }
    } else if (this.joined) {
      if (this.dirty && now >= (this.due || 0)) this.sendUp();
      else if (this.softly && now - this.saidAt > 2500) { this.softly = false; this.dirty = true; this.due = now + this.turn(); }
      else if (this.me && now - this.saidAt > Link.STILL) { this.saidAt = now; this.dirty = true; this.due = now + this.turn(); }
      else if (!this.me && !this.out && now - this.saidAt > 4500 + Math.random() * 3000 && this.saidAt) this.sendUp({ q: 1 });
      if (this.g && this.me) { // has the host gone? the next one awake takes over, the others wait longer
        const line = this.g.p.filter((p) => !p.b && p.a && p.i !== this.g.h).sort((a, b) => a.s - b.s), place = line.findIndex((p) => p.i === this.id);
        const quiet = now - Math.max(this.heardHost, this.woke, this.opened || 0);
        if (place >= 0 && quiet > (this.hostGone ? 500 : 14000) + place * 5000) this.take();
      }
    }
    const was = this.status;
    this.status = this.solo || this.hosting ? (this.joined ? 'on' : 'connecting') : !this.joined ? 'connecting' : !this.heardHost ? 'waiting' : now - this.heardHost > 11000 ? 'lost' : 'on';
    if (was !== this.status) this.change();
  }
  change() { if (!this.closed) this.onchange?.(this); }
  end(status) {
    if (this.closed) return;
    if (status === 'left' && !this.solo) this.hosting ? this.g.p.filter((p) => !p.b).length > 1 && this.tell({ gone: 1 }) : this.sendUp({ bye: 1 });
    this.closed = true; this.drop(); this.status = status;
    clearInterval(this.timer); clearTimeout(this.retry); clearTimeout(this.greet); this.stop.abort();
    this.onchange?.(this);
  }
}
if (typeof module !== 'undefined') module.exports = { Link, newCode, newId };
