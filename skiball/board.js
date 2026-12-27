/* Top scores for one game, ranked by level reached, with points as the tie breaker. All Dandito Games share the game_scores table; `game` says whose score it is.
   const board = scoreBoard('heat-check');  board.top() -> [{ name, score, level, created_at }]  board.post(name, score, level) */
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
  // which of two runs is better: a higher level first, then more points
  const order = (a, b) => (b.level || 0) - (a.level || 0) || b.score - a.score;
  // a name can be on the board up to EACH times, with its best runs. rows come in best first
  const EACH = 5, whose = r => String(r.name).trim().toLowerCase();
  const best = (rows, n = size) => { const seen = Object.create(null); return rows.filter(r => (seen[whose(r)] = (seen[whose(r)] || 0) + 1) <= EACH).slice(0, n); };
  return {
    online, order, each: EACH,
    get name() { return read('dandito-name'); },
    clean: s => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim(),
    async top() { return best(online ? await call(`game_scores?select=name,score,level,created_at&game=eq.${game}&order=level.desc.nullslast,score.desc,created_at.asc&limit=300`) : saved().sort(order)); },
    async post(name, score, level) {
      if (online) await call('game_scores', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ game, name, score, level }) });
      else write(game + '-board', JSON.stringify(best([...saved(), { name, score, level, created_at: new Date().toISOString() }].sort(order), 100)));
      write('dandito-name', name);
    }
  };
};
