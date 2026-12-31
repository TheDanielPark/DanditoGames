const $ = (id) => document.getElementById(id);
const read = (store, key) => { try { return JSON.parse(store.getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { value ? store.setItem(key, JSON.stringify(value)) : store.removeItem(key); } catch {} };
const KEY = 'two-phones', KEEP = 2 * 3600e3; // a game can be gone back to for two hours
const clean = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const good = (s) => s.length === 4 && [...s].every((c) => LETTERS.includes(c));
const lights = [...document.querySelectorAll('#board button')];
let link = null, saved = '';

/* what the other phone may send: lights are on in a color or off, the rest are notes for the results */
const valid = (key, v) => /^l[0-8]$/.test(key) ? ['', 'host', 'guest'].includes(v)
  : /^(move|tap)-(host|guest)$/.test(key) ? v === 1
  : /^(delay-(host|guest)|away|off)$/.test(key) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);

function enter({ code, role, id = newId(), peer = null, state = {} }) {
  saved = '';
  link = new Link({ code, role, id, peer, state, valid, onpos: (x, y) => place('them', x, y) });
  link.onchange = show;
  link.onback = (name, gone, took) => { if (gone >= 3000) link.set(name, [gone, took]); };
  $('note').textContent = ''; $('start').hidden = true; $('room').hidden = false;
  $('shown').textContent = code;
  $('me').className = 'dot ' + role; $('them').className = 'dot ' + (role === 'host' ? 'guest' : 'host'); $('them').hidden = true;
  place('me', role === 'host' ? .3 : .7, .5);
  link.at = { x: spots.me[0], y: spots.me[1] };
  if (location.hash) history.replaceState(null, '', location.pathname);
  awake(); show(link);
}
function leave(note = '') {
  link = null; lock?.release().catch(() => {}); lock = null;
  write(sessionStorage, KEY, null);
  $('room').hidden = true; $('start').hidden = false; $('note').textContent = note;
  offer();
}
function offer() {
  const old = read(localStorage, KEY), fresh = old && good(old.code) && Date.now() - old.at < KEEP;
  $('resume').hidden = !fresh;
  if (fresh) { $('resume').textContent = 'Go back to ' + old.code; $('resume').onclick = () => enter(old); }
}

const WORDS = {
  connecting: () => 'Connecting…',
  waiting: (l) => l.role === 'host' ? 'Waiting for the other phone' : `Looking for ${l.code}. Check the code, and have them open this page on their phone.`,
  linked: () => 'Linked',
  away: () => 'Their phone is locked or in another app',
  lost: () => 'Lost the other phone, waiting for it',
  left: () => 'The other player left',
};
const secs = (ms) => (ms / 1000).toFixed(1) + ' s';
const gap = (v) => v ? `Gone ${secs(v[0])}, back in ${secs(v[1])}` : '';
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

function show(l) {
  if (l !== link) return;
  if (l.closed) return leave(l.status === 'full' ? `${l.code} already has two phones.` : l.status === 'moved' ? 'This game is now open in another tab.' : '');
  const room = $('room'), alone = !l.peer;
  room.dataset.status = l.status; room.classList.toggle('alone', alone);
  $('invite').hidden = !alone || l.role !== 'host'; $('play').hidden = alone;
  text($('status'), WORDS[l.status](l));
  lights.forEach((b, i) => { const v = l.get('l' + i) || ''; if (b.className !== v) b.className = v; b.setAttribute('aria-pressed', !!v); });
  text($('delay'), l.delay === null ? '…' : l.delay + ' ms'); text($('worst'), l.delay === null ? '…' : l.worst + ' ms');
  const both = (k) => l.get(k + '-host') && l.get(k + '-guest');
  const step = (id, done, note = '') => { $(id).classList.toggle('done', !!done); text($(id).querySelector('span'), note); };
  step('s-move', both('move')); step('s-tap', both('tap'));
  step('s-lock', l.get('away'), gap(l.get('away'))); step('s-off', l.get('off'), gap(l.get('off')));
  const mine = l.get('delay-' + l.role);
  if (l.delays.length >= 5 && (!mine || Math.abs(mine[0] - l.delay) > 15 || mine[1] !== l.worst)) return l.set('delay-' + l.role, [l.delay, l.worst]);
  const now = JSON.stringify([l.peer, l.state]);
  if (now !== saved) {
    saved = now;
    const game = { code: l.code, role: l.role, id: l.id, peer: l.peer, state: l.state, at: Date.now() };
    write(sessionStorage, KEY, game); write(localStorage, KEY, game);
  }
}

/* ---- the board: a drag moves your dot, a tap also switches the light under it ---- */
const spots = { me: [.5, .5], them: [.5, .5] };
function place(who, x, y) {
  spots[who] = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))];
  const el = $(who); el.hidden = false; draw(who);
}
const draw = (who) => { const s = $('board').clientWidth; $(who).style.transform = `translate(${spots[who][0] * s}px,${spots[who][1] * s}px)`; };
new ResizeObserver(() => { draw('me'); draw('them'); }).observe($('board'));
const once = (key) => { if (!link.get(key + '-' + link.role)) link.set(key + '-' + link.role, 1); };
const toggle = (i) => { link.set('l' + i, link.get('l' + i) ? '' : link.role); once('tap'); };
let drag = null;
const move = (e) => {
  const r = $('board').getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  place('me', x, y); link.pos(...spots.me);
};
$('board').addEventListener('pointerdown', (e) => {
  if (drag || !link || e.button) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false, light: lights.indexOf(e.target) };
  $('board').setPointerCapture(e.pointerId); move(e);
});
$('board').addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag?.id || !link) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10 && !drag.far) { drag.far = true; once('move'); }
  if (drag.far) move(e);
});
$('board').addEventListener('pointerup', (e) => { if (e.pointerId !== drag?.id) return; if (!drag.far && drag.light >= 0 && link) toggle(drag.light); drag = null; });
$('board').addEventListener('pointercancel', () => { drag = null; });
lights.forEach((b, i) => { b.onclick = (e) => { if (e.detail === 0 && link) toggle(i); }; }); // from a keyboard

/* ---- buttons ---- */
$('host').onclick = () => enter({ code: newCode(), role: 'host' });
function join(code) {
  const old = read(localStorage, KEY);
  enter(old?.code === code && old.role === 'guest' ? old : { code, role: 'guest' });
}
$('join').onsubmit = (e) => {
  e.preventDefault();
  const code = clean($('code').value);
  if (!good(code)) { $('note').textContent = 'That isn’t a code. Codes are 4 letters, with no vowels and no Y.'; return; }
  $('code').value = ''; $('code').blur(); join(code);
};
$('leave').onclick = () => link.end('left');
const say = (button, words) => { const was = button.dataset.was ??= button.textContent; button.textContent = words; setTimeout(() => { button.textContent = was; }, 2000); };
const copy = async (button, words) => { try { await navigator.clipboard.writeText(words); say(button, 'Copied'); } catch { say(button, 'Copying didn’t work'); } };
$('share').onclick = async () => {
  const url = location.origin + location.pathname + '#' + link.code;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url }); } catch {} } else copy($('share'), url);
};
$('copy').onclick = () => {
  const l = link, d = (r) => { const v = l.get('delay-' + r); return v ? `${v[0]} ms, slowest ${v[1]} ms` : 'not measured'; };
  copy($('copy'), ['Two phone test',
    `Delay on phone 1: ${d('host')}`, `Delay on phone 2: ${d('guest')}`,
    `Both dragged: ${l.get('move-host') && l.get('move-guest') ? 'yes' : 'no'}`, `Both tapped: ${l.get('tap-host') && l.get('tap-guest') ? 'yes' : 'no'}`,
    `Phone locked: ${gap(l.get('away')) || 'not tried'}`, `Airplane mode: ${gap(l.get('off')) || 'not tried'}`].join('\n'));
};

/* ---- keep the screen on while linked up ---- */
let lock = null;
async function awake() { try { if (link && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', awake);

/* An iPhone turned on its side and back can leave the page pushed up: a scroll of one pixel and back makes it settle */
let wide = innerWidth > innerHeight;
addEventListener('resize', () => {
  if (innerWidth > innerHeight === wide) return;
  wide = !wide;
  const y = scrollY;
  for (const ms of [0, 300, 800]) setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT' && y < 2) { scrollTo(0, 1); scrollTo(0, 0); } }, ms);
});

/* ---- an invite link joins at once, and a page that reloaded goes on where it was ---- */
function begin() {
  const code = clean(location.hash), old = read(sessionStorage, KEY);
  if (good(code)) { if (link && link.code !== code) link.end('left'); if (!link) join(code); }
  else if (!link && old && good(old.code)) enter(old);
  else if (!link) offer();
}
addEventListener('hashchange', begin);
begin();
