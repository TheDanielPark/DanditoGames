/* The owner's collection: pictures kept in the database, so they're on every device the owner opens the private link on.
   Only that link opens it: nobody else can list, see, add or delete anything there. Other people only ever get the one
   picture that is being played in a room with the owner, straight from the owner's phone.
   A picture is fetched once for each device and then kept in the album there. */
const CLOUD = {
  code: null, KEY: 'match-that-color-mine',
  open() { // the private link is  ...#mine-<code>  and the code leaves the address at once
    const m = /^#mine-([0-9a-f]{32})$/.exec(location.hash);
    try { if (m) localStorage.setItem(this.KEY, m[1]); this.code = m ? m[1] : localStorage.getItem(this.KEY); } catch { this.code = m?.[1] ?? null; }
    if (m) history.replaceState(null, '', location.pathname);
    if (!window.ONLINE?.url) this.code = null;
    return !!m;
  },
  async call(name, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch(`${ONLINE.url}/rest/v1/rpc/${name}`, { method: 'POST', signal: stop.signal, headers: { apikey: ONLINE.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ code: this.code, ...body }) });
      if (!r.ok) throw new Error((await r.text()).slice(0, 200));
      return r.status === 204 ? null : await r.json();
    } finally { clearTimeout(t); }
  },
  async sync() { // brings this device's album up to date
    if (!this.code) return;
    const list = await this.call('match_list');
    if (!list) { this.code = null; try { localStorage.removeItem(this.KEY); } catch {} return; } // not the right link
    const there = new Map(list);
    for (const p of ALBUM.all.filter((p) => p.cloud && !there.has(p.id))) ALBUM.drop(p.id);
    const want = list.filter(([id, stamp]) => ALBUM.all.find((p) => p.id === id)?.cloud !== stamp).map(([id]) => id);
    for (let i = 0; i < want.length; i += 10)
      for (const { stamp, ...p } of await this.call('match_get', { ids: want.slice(i, i + 10) })) if (photoOk(p)) ALBUM.save({ ...p, keep: true, cloud: stamp });
  },
  async save(p) { const { id, keep, cloud, ...pic } = p; return this.call('match_save', { pic_id: id, pic }); },
  drop(id) { return this.call('match_drop', { pic_id: id }); }
};
