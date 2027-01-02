/* Players' own pictures. A picture is { id, name, img, seeds, tol, near, hex }:
     img    a small JPEG as a data address
     seeds  [[x, y, 'rrggbb'], ...]  where the player tapped (0 to 1000 each way), and the color there
     tol    how far a color may be from the tapped ones to go too, 0 to 100
     near   true: only the patch that was tapped, not everywhere in the picture
     hex    the color to guess
   Every phone works out by itself which dots lose their color, so only the picture and the taps are ever sent.
   They go nowhere, except to the phones in the same room while that picture is being played, and to the owner's collection (cloud.js). */
const BIG = 560, HEAVY = 110000;
const photoOk = (p) => !!p && typeof p === 'object' && typeof p.img === 'string' && p.img.length <= HEAVY && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.img) && typeof p.name === 'string' && p.name === label(p.name)
  && Array.isArray(p.seeds) && p.seeds.length > 0 && p.seeds.length <= 12 && p.seeds.every((s) => Array.isArray(s) && int(s[0], 0, 1000) && int(s[1], 0, 1000) && HEX.test(s[2])) && int(p.tol, 0, 100) && typeof p.near === 'boolean' && HEX.test(p.hex);
const label = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’&!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 28);
const sight = (r, g, b) => .299 * r + .587 * g + .114 * b;
const picture = (src) => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
function board(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }

async function shrink(file) { // any picture file to a small JPEG on white
  const src = await new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = no; r.readAsDataURL(file); }), i = await picture(src);
  for (let big = BIG; big > 200; big *= .8) for (const q of [.88, .78, .66]) {
    const k = Math.min(1, big / Math.max(i.naturalWidth, i.naturalHeight)), [c, g] = board(Math.max(1, Math.round(i.naturalWidth * k)), Math.max(1, Math.round(i.naturalHeight * k)));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    const img = c.toDataURL('image/jpeg', q); if (img.length <= HEAVY) return img;
  }
  throw new Error('too big');
}

class Photo {
  static async load(p) {
    const i = await picture(p.img), k = Math.min(1, BIG / Math.max(i.naturalWidth, i.naturalHeight)), me = new Photo();
    me.w = Math.max(1, Math.round(i.naturalWidth * k)); me.h = Math.max(1, Math.round(i.naturalHeight * k));
    [me.board, me.g] = board(me.w, me.h); me.g.drawImage(i, 0, 0, me.w, me.h);
    me.was = me.g.getImageData(0, 0, me.w, me.h).data; me.out = me.g.createImageData(me.w, me.h);
    me.choose(p); return me;
  }
  spot(x, y) { // the usual color around a dot, from 0 to 1000 each way
    const px = Math.round(x / 1000 * (this.w - 1)), py = Math.round(y / 1000 * (this.h - 1)), all = [[], [], []];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const n = 4 * (Math.min(this.h - 1, Math.max(0, py + j)) * this.w + Math.min(this.w - 1, Math.max(0, px + i))); all.forEach((a, c) => a.push(this.was[n + c])); }
    return toHex(all.map((a) => a.sort((x, y) => x - y)[12]));
  }
  choose({ seeds, tol, near, hex }) { // which dots lose their color. full: 1 to 12, all of it (by seed). edge: how much of it is mixed in there
    const { w, h, was } = this, size = w * h, full = this.full = new Uint8Array(size), edge = this.edge = new Uint8Array(size), by = this.by = new Uint8Array(size);
    this.seeds = seeds.map((s) => fromHex(s[2])); this.hex = hex;
    const turn = Math.sin((7 + tol * .33) * Math.PI / 180), least = .78 - tol * .0055, far = 14 + tol * .9, darkest = .6 - tol * .004, lightest = .25 + tol * .006;
    this.seeds.forEach(([tr, tg, tb], k) => {
      const ty = sight(tr, tg, tb), tu = tb - ty, tv = tr - ty, tt = tu * tu + tv * tv, color = tt > 380, mine = new Uint8Array(size), some = new Uint8Array(size);
      for (let i = 0, n = 0; i < size; i++, n += 4) {
        const r = was[n], g = was[n + 1], b = was[n + 2], y = sight(r, g, b), u = b - y, v = r - y;
        if (color) {
          const s = (u * tu + v * tv) / tt, len = Math.sqrt((u * u + v * v) * tt), off = len ? Math.abs(u * tv - v * tu) / len : 1;
          if (s > 0) { if (s > least && off < turn && y > ty * darkest && y < ty + (255 - ty) * lightest) mine[i] = 1; if (off < .6) some[i] = Math.min(1, s) * 255; }
        } else { const d = Math.hypot(r - tr, g - tg, b - tb); if (d < far) mine[i] = 1; some[i] = Math.max(0, 1 - d / (far * 2.5)) * 255; }
      }
      const core = new Uint8Array(size); // soft rims of other colors can look like this one: leave out whatever is thinner than three dots
      for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) if (mine[i] && mine[i - 1] && mine[i + 1] && mine[i - w] && mine[i + w] && mine[i - w - 1] && mine[i - w + 1] && mine[i + w - 1] && mine[i + w + 1]) for (const j of [i - w, i, i + w]) core[j - 1] = core[j] = core[j + 1] = 1;
      mine.set(core);
      if (near) { // only what hangs together with the tap
        const go = [], keep = new Uint8Array(size), x = Math.round(seeds[k][0] / 1000 * (w - 1)), y = Math.round(seeds[k][1] / 1000 * (h - 1));
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h && mine[b * w + a] && !keep[b * w + a]) { keep[b * w + a] = 1; go.push(b * w + a); } }
        while (go.length) { const i = go.pop(), a = i % w; for (const j of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < size && mine[j] && !keep[j]) { keep[j] = 1; go.push(j); } }
        mine.set(keep);
      }
      for (let i = 0; i < size; i++) if (mine[i] && !full[i]) full[i] = k + 1;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (!mine[i] && some[i] > edge[i]) { // the soft rim, two dots wide
        let by2 = false;
        for (let j = -2; j <= 2 && !by2; j++) for (let a = -2; a <= 2; a++) { const X = x + a, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && mine[Y * w + X]) { by2 = true; break; } }
        if (by2) { edge[i] = some[i]; by[i] = k; }
      }
    });
  }
  share() { let n = 0; for (const f of this.full) if (f) n++; return n / this.full.length; }
  usual() { // the color most of the chosen part has
    const bins = new Map(), { was, full } = this; let top = null;
    for (let i = 0, n = 0; i < full.length; i++, n += 4) if (full[i]) {
      const key = (was[n] >> 3) << 10 | (was[n + 1] >> 3) << 5 | was[n + 2] >> 3; let b = bins.get(key); if (!b) bins.set(key, b = [0, 0, 0, 0]);
      b[0]++; b[1] += was[n]; b[2] += was[n + 1]; b[3] += was[n + 2]; if (!top || b[0] > top[0]) top = b;
    }
    return top && toHex([top[1] / top[0], top[2] / top[0], top[3] / top[0]]);
  }
  paint(canvas, hex) { // hex: a color, '' for blank, 'real' for the picture as it is
    const { w, h, was, out, full, edge, by, seeds } = this, to = out.data, c = canvas.getContext('2d');
    const wide = Math.min(w, +canvas.dataset.wide || w), high = Math.max(1, Math.round(h * wide / w));
    if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
    to.set(was);
    if (hex !== 'real') {
      const real = fromHex(this.hex), ry = Math.max(8, sight(...real)), fill = hex ? fromHex(hex) : null;
      for (let i = 0, n = 0; i < full.length; i++, n += 4) {
        const f = full[i], e = edge[i]; if (!f && !e) continue;
        const x = i % w, y = (i - x) / w, no = (x + y) % 22 < 6 ? 186 : 222, R = fill ? fill[0] : no, G = fill ? fill[1] : no, B = fill ? fill[2] : no;
        if (f) { // all of it: the new color, as light or dark as the old one was here
          const l = sight(was[n], was[n + 1], was[n + 2]);
          if (l <= ry) { const k = l / ry; to[n] = R * k; to[n + 1] = G * k; to[n + 2] = B * k; }
          else { const k = (l - ry) / Math.max(40, 255 - ry); to[n] = R + (255 - R) * k; to[n + 1] = G + (255 - G) * k; to[n + 2] = B + (255 - B) * k; }
        } else { // the rim is part old color, part something else: swap only the old color's part
          const s = seeds[by[i]], k = e / 255, j = sight(...s) / ry;
          to[n] = was[n] + k * (R * j - s[0]); to[n + 1] = was[n + 1] + k * (G * j - s[1]); to[n + 2] = was[n + 2] + k * (B * j - s[2]);
        }
      }
    }
    this.g.putImageData(out, 0, 0); c.drawImage(this.board, 0, 0, wide, high);
  }
}

/* The player's pictures. One with keep is there next time too, the others only until the page closes */
const ALBUM = {
  all: [], db: null,
  async open() {
    try {
      this.db = await new Promise((yes, no) => { const r = indexedDB.open('match-that-color', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics', { keyPath: 'id' }); r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = no; });
      this.all = (await new Promise((yes, no) => { const r = this.db.transaction('pics').objectStore('pics').getAll(); r.onsuccess = () => yes(r.result); r.onerror = no; })).filter(photoOk).map((p) => ({ ...p, keep: true }));
    } catch { this.db = null; } // then they last until the page closes
  },
  write(fn) { try { fn(this.db?.transaction('pics', 'readwrite').objectStore('pics')); } catch {} },
  save(p) { const i = this.all.findIndex((x) => x.id === p.id); i < 0 ? this.all.push(p) : this.all[i] = p; this.write((s) => p.keep ? s?.put(p) : s?.delete(p.id)); },
  drop(id) { this.all = this.all.filter((p) => p.id !== id); this.write((s) => s?.delete(id)); }
};
