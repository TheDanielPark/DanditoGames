/* Showdown: things that happen in town during the stare, only to make you jump. None of them means DRAW!!
   Each is a small picture drawn once and then slid around by the browser, which keeps it cheap. */
const Tricks = (() => {
  const RIM = () => palette().light.edge;
  /* A picture of w by h centimetres, seen from z metres away. (ax, ay) is the point that sits on the spot it's moved to. */
  function prop(layer, w, h, ax, ay, z, draw) {
    const s = View.f / z / 100, dpr = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'), g = c.getContext('2d'), box = document.createElement('i');
    c.width = Math.ceil(w * s * dpr); c.height = Math.ceil(h * s * dpr);
    c.style.cssText = `width:${w * s}px;height:${h * s}px;left:${-ax * s}px;top:${-ay * s}px;transform-origin:${ax * s}px ${ay * s}px`;
    g.scale(s * dpr, s * dpr); draw(g);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = palette().light.veil; g.fillRect(0, 0, w, h);
    box.append(c); $(layer).append(box);
    return box;
  }
  const at = (x, y, z, more = '') => { const p = P(x, y, z); return `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) ${more}`; };
  function go(box, frames, ms, done) {
    const a = box.animate(frames, { duration: ms, fill: 'both' });
    a.onfinish = () => { box.remove(); done?.(); };
  }
  const either = () => (Math.random() < 0.5 ? -1 : 1);
  const edge = (z) => (View.W / 2 / View.f) * z + 0.7; // just off the side of the screen
  /* glass flying from a point */
  function shards(x, y, n, size, color, push = 0) {
    for (let i = 0; i < n; i++) {
      const b = document.createElement('i'), a = size * (0.25 + Math.random() * 0.6), dx = (Math.random() - 0.5 + push) * size * 9, up = Math.random() * size * 5, turn = Math.random() * 900 - 450;
      b.className = 'shard'; b.style.cssText = `width:${a}px;height:${a * 1.4}px;background:${i % 3 ? color : '#fff6dc'}`;
      $('front').append(b);
      go(b, [
        { transform: `translate(${x}px,${y}px)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.6,1)' },
        { transform: `translate(${x + dx * 0.55}px,${y - up}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.4,0,.9,.6)' },
        { transform: `translate(${x + dx}px,${y + size * (3 + Math.random() * 3)}px) rotate(${turn}deg)`, opacity: 0 },
      ], 650 + Math.random() * 350);
    }
  }
  const all = {
    rat() {
      Sound.rat();
      const d = either(), z = 4.6 + Math.random() * 1.6, e = edge(z), stop = (Math.random() - 0.5) * 1.6;
      const b = prop('front', 70, 30, 35, 28, z, (g) => {
        g.globalAlpha = 0.35; oval(g, '#120805', 36, 27, 24, 2.500); g.globalAlpha = 1;
        line(g, '#8a5a50', 1.800, 'M16 21Q4 24 2 14');
        fill(g, '#3a2d26', 'M14 24Q14 9 32 9Q44 8 50 14L63 20Q64 23 58 24Z');
        fill(g, '#241b17', 'M14 24Q18 20 34 21Q50 22 63 21Q64 23 58 24Z');
        oval(g, '#6b4c44', 47, 11, 4, 4.500); oval(g, '#070404', 55, 17, 1.3, 1.3); oval(g, '#b87a70', 63, 20, 1.4, 1.4);
        line(g, '#6b4c44', 2.200, 'M22 23l-5 4M28 24l3 3M46 23l-4 4M52 23l5 4');
        line(g, RIM(), 1, 'M15 18Q18 9 32 9');
      });
      const f = `scaleX(${d})`;
      b.firstChild.animate([{ transform: 'rotate(-5deg)' }, { transform: 'translateY(-9%) rotate(5deg)' }], { duration: 75, iterations: Infinity, direction: 'alternate' });
      go(b, [{ transform: at(-d * e, 0, z, f) }, { transform: at(stop, 0, z, f), offset: 0.42 }, { transform: at(stop, 0, z, f), offset: 0.55 }, { transform: at(d * e, 0, z, f) }], 1500);
    },
    bottle() {
      Sound.whoosh();
      const right = Math.random() < 0.6, from = right ? [View.X - 1.2, 4.2, View.base * 1.6] : [-View.X + 1, 2.4, View.base * 1.3], to = [(Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.5), 0, 6.8];
      const b = prop('front', 14, 36, 7, 18, 4.4, (g) => {
        fill(g, '#5d3414', 'M4 34H10Q13 34 13 30V17Q13 13 9 11V2H5V11Q1 13 1 17V30Q1 34 4 34Z');
        fill(g, '#e2cf9f', 'M1 19H13V28H1Z'); line(g, '#c98a48', 1.500, 'M3 17V32');
      });
      const steps = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, m = (k) => from[k] + (to[k] - from[k]) * t; steps.push({ transform: at(m(0), m(1) + 4 * 1.1 * t * (1 - t), m(2), `rotate(${t * 800}deg)`) }); }
      go(b, steps, 700, () => { Sound.glass(0.8); const p = P(...to); shards(p[0], p[1], 20, View.H * 0.026, '#9a5f2a'); });
    },
    window() {
      const { W, H } = View, seen = View.panes.map((p) => ({ ...p, c: [[p.z, p.y], [p.z, p.y + p.t], [p.z + p.w, p.y + p.t], [p.z + p.w, p.y]].map(([z, y]) => P(p.x, y, z)) }))
        .filter(({ c }) => c.every((q) => q[0] > W * 0.02 && q[0] < W * 0.98 && q[1] > H * 0.08) && Math.abs(c[0][1] - c[1][1]) > H * 0.03
          // not the ones behind a hanging sign
          && !View.signs.some(([a, b]) => Math.max(c[0][0], c[2][0]) > a[0] && Math.min(c[0][0], c[2][0]) < b[0] && Math.max(c[0][1], c[3][1]) > a[1] && Math.min(c[1][1], c[2][1]) < b[1]));
      seen.sort((a, b) => Math.abs(b.c[0][1] - b.c[1][1]) - Math.abs(a.c[0][1] - a.c[1][1])).splice(6); // the big ones
      if (!seen.length) return all.bottle();
      Sound.glass(1);
      const { c } = seen[Math.floor(Math.random() * seen.length)], xs = c.map((q) => q[0]), ys = c.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
      const hole = document.createElement('i'), pts = [];
      for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = (i % 2 ? 0.5 : 0.24 + Math.random() * 0.12); pts.push(`${50 + Math.cos(a) * r * 100}% ${50 + Math.sin(a) * r * 100}%`); }
      hole.className = 'shard'; hole.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#070404;clip-path:polygon(${pts})`;
      $('holes').append(hole);
      shards(x + w / 2, y + h / 2, 22, Math.max(H * 0.024, h * 0.16), '#cfd6cf', x < W / 2 ? 0.25 : -0.25);
    },
    runner() {
      Sound.run();
      const d = either(), top = ['#7a3a2c', '#3e4a52', '#8a7650'][Math.floor(Math.random() * 3)], c = palette(), k = (h, m = 1) => dim(h, m * Math.max(0.6, c.lum));
      const z0 = 8.8, x0 = Math.min(View.X - 1, (edge(z0) - 0.7) * 0.8), b = prop('back', 110, 200, 55, 196, z0, (g) => { // seen from behind, arms in the air
        g.translate(55, 196);
        line(g, k('#3a3230'), 15, 'M-7-86L-10-44L-13-6'); line(g, k('#2c2625'), 15, 'M7-86L12-52L10-30');
        fill(g, k(top), 'M-20-144Q0-152 20-144L18-82H-18Z'); fill(g, k(top, 0.65), 'M4-148L20-144L18-82H4Z');
        line(g, k(top, 0.85), 10, 'M-19-138L-36-152L-34-176M19-138L38-128L32-108');
        oval(g, k('#c08a68'), -34, -182, 5, 5); oval(g, k('#c08a68'), 31, -103, 5, 5); oval(g, k('#4a3426'), 0, -158, 9, 12);
        fill(g, k('#5c4632'), 'M-22-164Q0-158 22-164L10-168L8-182Q0-178-8-182L-10-168Z');
        line(g, RIM(), 2, 'M-20-143L-18-88');
      });
      b.firstChild.animate([{ transform: 'scaleX(1)', easing: 'step-end' }, { transform: 'scaleX(-1)', easing: 'step-end' }, { transform: 'scaleX(1)' }], { duration: 300, iterations: Infinity });
      const steps = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, z = z0 + (48 - z0) * t * t, x = d * (x0 * (1 - t) + 0.95 * t); steps.push({ transform: at(x, i % 2 ? 0.12 : 0, z, `scale(${(z0 / z).toFixed(3)})`), opacity: i === 16 ? 0 : 1 }); }
      go(b, steps, 2700);
    },
    crows() {
      Sound.crow();
      const d = either(), { W, H } = View;
      for (let i = 0; i < 4; i++) {
        const b = prop('back', 90, 50, 45, 25, 9 + i, (g) => { fill(g, '#0d0b0d', 'M36 26Q24 6 2 10Q16 16 22 28Q30 34 45 34Q60 34 68 28Q74 16 88 10Q66 6 54 26L60 24L72 27L58 31Q45 38 32 30Z'); oval(g, '#0d0b0d', 45, 28, 15, 6.500); oval(g, '#0d0b0d', d > 0 ? 60 : 30, 26, 5, 4); });
        b.firstChild.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(-.5)' }], { duration: 110 + i * 12, iterations: Infinity, direction: 'alternate' });
        const y = H * (0.3 + i * 0.045), x0 = W / 2 - d * (W * 0.3 + i * 14);
        go(b, [{ transform: `translate(${x0}px,${y + H * 0.1}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x0 + d * W * 0.1}px,${y}px) scale(.8)`, opacity: 1, offset: 0.12 }, { transform: `translate(${W / 2 + d * (W * 0.62 + 40)}px,${H * (0.05 + i * 0.05)}px) scale(1.7)`, opacity: 1 }], 1500 + i * 130);
      }
    },
    barrel() {
      Sound.barrel();
      const d = either(), z = 6.2, e = edge(z);
      const b = prop('front', 76, 76, 38, 38, z, (g) => { // end on, so you see it turn
        oval(g, '#2c1a0f', 38, 38, 37, 37); oval(g, '#7a4f2c', 38, 38, 32, 32);
        g.save(); g.beginPath(); g.arc(38, 38, 32, 0, 7); g.clip(); fill(g, '#8f6238', 'M6 0H22V76H6ZM38 0H54V76H38Z'); line(g, '#4a2e18', 2, 'M22 0V76M38 0V76M54 0V76'); g.restore();
        oval(g, '#1c100a', 50, 28, 4.500, 4.500);
      });
      b.firstChild.animate([{ transform: 'none' }, { transform: `rotate(${d * 360}deg)` }], { duration: 620, iterations: Infinity });
      go(b, [0, 0.2, 0.32, 0.6, 0.72, 1].map((t, i) => ({ transform: at(-d * e + 2 * d * e * t, 0.38 + (i % 2 ? 0.14 : 0), z), offset: t })), 1900);
    },
  };
  const SOUND = { rat: 'rat', bottle: 'glass', window: 'glass', runner: 'run', crows: 'crow', barrel: 'barrel' };
  return {
    kinds: Object.keys(all),
    // people who ask for less motion only hear them
    run: (kind) => (calm.matches ? Sound[SOUND[kind]](1) : all[kind]()),
    clear: () => { $('holes').replaceChildren(); $('back').replaceChildren(); $('front').replaceChildren(); },
  };
})();
