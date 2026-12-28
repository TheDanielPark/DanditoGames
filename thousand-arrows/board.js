/* Top scores for one game. All Dandito Games share the game_scores table; `game` says whose score it is.
   The table keeps each game's top 100 runs, at most 5 for one name. A game shows as many of them as it likes.
   const board = scoreBoard('heat-check');  board.top() -> [{ name, score, created_at }]  board.post(name, score) */
const scoreBoard = (game, size = 100, each = 5) => {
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
  // rows come in ranked, so this keeps each name's best few
  const best = rows => { const seen = {}; return rows.filter(r => { const k = '@' + String(r.name).trim().toLowerCase(); return (seen[k] = (seen[k] || 0) + 1) <= each; }).slice(0, size); };
  return {
    online,
    get name() { return read('dandito-name'); },
    clean: s => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim(),
    async top() { return best(online ? await call(`game_scores?select=name,score,created_at&game=eq.${game}&order=score.desc,created_at.asc&limit=${size}`) : saved()); },
    async post(name, score) {
      if (online) await call('game_scores', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ game, name, score }) });
      else write(game + '-board', JSON.stringify(best([...saved(), { name, score, created_at: new Date().toISOString() }].sort((a, b) => b.score - a.score))));
      write('dandito-name', name);
    }
  };
};
