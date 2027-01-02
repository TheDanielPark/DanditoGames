/* The owner's collection: pictures kept in the database, so they're on every device the owner opens the private link on.
   Only that link can add, change or delete any, and the database checks that. The ones the owner ticks for it
   (customs: true) are Dandito Customs, which anybody can play with; nobody else can see the rest.
   On the owner's devices a picture is fetched once and then kept in the album. Customs are fetched one at a time, by the
   phone whose turn it is, which sends it to the room like a picture of its own. */
const CLOUD = {
  code: null, KEY: 'match-that-color-mine',
  open() { // the private link is  ...#mine-<code>  and the code leaves the address at once
    const m = /^#(mine|pics)-([0-9a-f]{32})$/.exec(location.hash), mine = m?.[1] === 'mine'; // #pics- is an old link for friends, from before the customs
    try { if (mine) localStorage.setItem(this.KEY, m[2]); this.code = mine ? m[2] : localStorage.getItem(this.KEY); } catch { this.code = mine ? m[2] : null; }
    if (m) history.replaceState(null, '', location.pathname);
    if (!window.ONLINE?.url) this.code = null;
    return mine;
  },
  async call(name, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch(`${ONLINE.url}/rest/v1/rpc/${name}`, { method: 'POST', signal: stop.signal, headers: { apikey: ONLINE.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.text()).slice(0, 200));
      return r.status === 204 ? null : await r.json();
    } finally { clearTimeout(t); }
  },
  async sync() { // brings this device's album up to date
    if (!this.code) return;
    const list = await this.call('match_list', { code: this.code });
    if (!list) { this.code = null; try { localStorage.removeItem(this.KEY); } catch {} for (const p of ALBUM.all.filter((p) => p.cloud)) ALBUM.drop(p.id); return; } // not the right link
    const there = new Map(list);
    for (const p of ALBUM.all.filter((p) => p.cloud && !there.has(p.id))) ALBUM.drop(p.id);
    const want = list.filter(([id, stamp]) => ALBUM.all.find((p) => p.id === id)?.cloud !== stamp).map(([id]) => id);
    for (let i = 0; i < want.length; i += 10)
      for (const { stamp, ...p } of await this.call('match_get', { code: this.code, ids: want.slice(i, i + 10) })) if (photoOk(p)) ALBUM.save({ ...p, keep: true, cloud: stamp });
  },
  async save(p) { const { id, keep, cloud, ...pic } = p; return this.call('match_save', { code: this.code, pic_id: id, pic }); },
  drop(id) { return this.call('match_drop', { code: this.code, pic_id: id }); },
  async custom(not) { // one of Dandito Customs, if possible none of these
    this.ids ??= await this.call('match_customs', {});
    if (this.ids.length && this.ids.every((id) => not.has(id))) for (const id of this.ids) not.delete(id);
    for (let left; (left = this.ids.filter((id) => !not.has(id))).length;) {
      const id = any(left), p = await this.call('match_custom', { pic_id: id });
      if (p && photoOk(p)) return p;
      this.ids = this.ids.filter((x) => x !== id); // it was taken out since
    }
    this.ids = null; return null;
  }
};
