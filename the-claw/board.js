/* Top scores for one game. All Dandito Games share the game_scores table; `game` says whose score it is.
   const board = scoreBoard('heat-check');  board.top() -> [{ name, score, created_at }]  board.post(name, score) */
const scoreBoard = (game, size = 20) => {
  const cfg = window.LEADERBOARD || {}, url = String(cfg.url || '').trim().replace(/\/+$/, ''), key = String(cfg.key || '').trim();
  const online = /^https:\/\//.test(url) && !!key && !key.startsWith('sb_secret_');
  const read = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const saved = () => { try { return JSON.parse(read(game + '-board')) || []; } catch { return []; } };
  async function call(path, opt = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try {
      const r = await fetch(`${url}/rest/v1/${path}`, { ...opt, signal: stop.signal, headers: { apikey: key, 'Content-Type': 'application/json', ...opt.headers } });
      if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200));
      return opt.method == 'POST' ? null : await r.json();
    } finally { clearTimeout(t); }
  }
  // a name can hold up to PER_NAME places, with its best runs. Rows arrive best first
  const PER_NAME = 5;
  const capped = (rows, most) => { const held = {}; return rows.filter(r => { const k = '@' + String(r.name).trim().toLowerCase(); return (held[k] = (held[k] || 0) + 1) <= PER_NAME; }).slice(0, most); };
  return {
    online,
    get name() { return read('dandito-name'); },
    clean: s => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim(),
    async top() { return capped(online ? await call(`game_scores?select=name,score,created_at&game=eq.${game}&order=score.desc,created_at.asc&limit=300`) : saved(), size); },
    async post(name, score) {
      if (online) await call('game_scores', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ game, name, score }) });
      else write(game + '-board', JSON.stringify(capped([...saved(), { name, score, created_at: new Date().toISOString() }].sort((a, b) => b.score - a.score), 100)));
      write('dandito-name', name);
    }
  };
};
