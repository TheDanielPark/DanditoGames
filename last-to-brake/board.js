/* Top runs for one game, ranked by level first, then points. All Dandito Games share the game_scores table; `game` says whose score it is.
   const board = scoreBoard('heat-check');  board.top() -> [{ name, level, score, created_at }]  board.post(name, score, level) */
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
  // the higher level wins, points break a tie, and after that whoever got there first; runs saved before levels were kept go last
  const rank = (a, b) => (b.level || 0) - (a.level || 0) || b.score - a.score || (a.created_at < b.created_at ? -1 : 1);
  // a name can hold up to 5 places, with its best runs
  const best = rows => { const seen = {}; return rows.filter(r => { const k = '=' + String(r.name).trim().toLowerCase(); return (seen[k] = (seen[k] || 0) + 1) <= 5; }).slice(0, size); };
  return {
    online,
    get name() { return read('inside-man-team'); },
    clean: s => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim(),
    async top() { return best(online ? await call(`game_scores?select=name,score,level,created_at&game=eq.${game}&order=level.desc.nullslast,score.desc,created_at.asc&limit=300`) : saved().sort(rank)); },
    async post(name, score, level) {
      if (online) await call('game_scores', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ game, name, score, level }) });
      else write(game + '-board', JSON.stringify([...saved(), { name, score, level, created_at: new Date().toISOString() }].sort(rank).slice(0, 100)));
      write('inside-man-team', name);
    }
  };
};
