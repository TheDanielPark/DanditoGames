/* Dead Quiet: the pictures. Flat cut paper, like an old heist film's poster.
   Everything is drawn once per safe; after that only the dial, the guard and the door move, as whole layers. */
const INK = '#150e0c', PAPER = '#f6e7c8', BRASS = '#e9b44c', LAMP = '#ffe9a3';
/* enamel, its lit facet, its shadow side, the wall behind */
const PAINT = [['#c0342b', '#d6493a', '#8f201f', '#3a1a1c'], ['#1f7a5c', '#2e9370', '#12543f', '#152c26'], ['#e0982f', '#efb04d', '#b06f17', '#3a2413'], ['#3b5aa8', '#5271c2', '#263d7c', '#191f38'], ['#d8cbb0', '#ebe0c8', '#ab9c7e', '#2f2925'], ['#8a3d78', '#a65292', '#622755', '#2c1629'], ['#2f2b2a', '#45403d', '#1a1716', '#4a1c18']];
const LOOT = [['gold', 'Gold. A classic.'], ['duck', 'A rubber duck. Guarded day and night.'], ['diamond', 'A diamond the size of a potato.'], ['sandwich', 'Somebody’s lunch.'], ['eevee', 'Eevee. How long have you been in there?'], ['cash', 'Cash. It’s still warm.'], ['crown', 'A crown. It fits.'], ['safe', 'Another safe. Of course.'], ['dog', 'Sydney. Worst guard dog ever.']];
const View = (() => {
  const PICS = {}; for (const k of ['eevee', 'dog']) { PICS[k] = new Image(); PICS[k].src = k + '.webp'; }
  const px = () => Math.min(3, devicePixelRatio || 1);
  function sheet(c, w, h) { const s = px(); c.width = Math.round(w * s); c.height = Math.round(h * s); c.style.width = w + 'px'; c.style.height = h + 'px'; const x = c.getContext('2d'); x.scale(s, s); return x; }
  const poly = (x, fill, ...p) => { x.fillStyle = fill; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
  const disc = (x, fill, a, b, r) => { x.fillStyle = fill; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  const box = (x, fill, a, b, w, h, r = 0) => { x.fillStyle = fill; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };

  function room(c, W, H, paint, s) { // s: the safe's place
    const x = sheet(c, W, H), wall = paint[3], floor = s.y + s.h - Math.min(26, s.h * 0.05);
    box(x, wall, 0, 0, W, H);
    x.fillStyle = '#ffffff09'; for (let i = W / 2 - Math.ceil(W / 88) * 44; i < W; i += 44) x.fillRect(i, 0, 22, floor);
    box(x, INK, 0, floor, W, H - floor); box(x, '#00000055', 0, floor - 12, W, 12);
    const side = s.x;
    if (side > 150) {
      const u = Math.min(1.25, side / 300), l = side * 0.5, r = W - side * 0.5;
      x.save(); x.translate(l, floor - 400 * u); x.scale(u, u); x.rotate(-0.07); // the painting that hid the safe
      box(x, '#00000055', -84, -100, 184, 224); box(x, BRASS, -92, -112, 184, 224); box(x, '#26343a', -74, -94, 148, 188);
      poly(x, '#3f5a5c', -74, 94, -74, 20, -30, -14, 20, 24, 74, -6, 74, 94); disc(x, PAPER, 34, -48, 17); poly(x, '#17262a', -74, 94, -74, 58, 0, 40, 74, 66, 74, 94);
      x.restore();
      x.save(); x.translate(r, floor); x.scale(u, u); // a desk with a lamp nobody left on
      box(x, INK, -130, -150, 260, 16); box(x, INK, -112, -140, 62, 140); box(x, INK, 96, -140, 14, 140); disc(x, BRASS, -81, -104, 4); disc(x, BRASS, -81, -62, 4);
      box(x, INK, 32, -160, 58, 12, 5); x.strokeStyle = INK; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.moveTo(60, -156); x.lineTo(84, -226); x.lineTo(20, -272); x.stroke(); poly(x, INK, 36, -290, 50, -262, 0, -214, -34, -266);
      box(x, PAPER, -96, -160, 74, 9); box(x, paint[1], -90, -170, 70, 9); box(x, PAPER, -98, -179, 66, 8);
      x.restore();
    }
  }
  function door(c, w, h, paint, d) { // d: the dial's place on the door
    const x = sheet(c, w, h), [base, lit, dark] = paint;
    box(x, dark, 0, 0, w, h, 16); x.save(); x.beginPath(); x.roundRect(7, 7, w - 14, h - 14, 11); x.clip();
    box(x, base, 0, 0, w, h); poly(x, lit, 0, 0, w * 0.62, 0, 0, h * 0.7); x.restore();
    x.strokeStyle = dark; x.lineWidth = 3; x.beginPath(); x.roundRect(17, 17, w - 34, h - 34, 7); x.stroke();
    for (const [a, b] of [[17, 17], [w - 17, 17], [17, h - 17], [w - 17, h - 17]]) { disc(x, dark, a, b, 9); disc(x, BRASS, a, b, 5.5); }
    x.save(); x.beginPath(); x.roundRect(7, 7, w - 14, h - 14, 11); x.clip(); // the dial's long flat shadow
    const R = d.r + 9, q = R * 0.7071; x.globalAlpha = 0.5; poly(x, dark, d.x + q, d.y - q, d.x + q + w, d.y - q + w, d.x - q + w, d.y + q + w, d.x - q, d.y + q); x.restore();
    disc(x, INK, d.x, d.y, R); disc(x, BRASS, d.x, d.y, R - 3); disc(x, INK, d.x, d.y, R - 7);
  }
  function dial(c, r, N) {
    const x = sheet(c, r * 2, r * 2); x.translate(r, r);
    x.fillStyle = '#2b211d'; x.beginPath(); const teeth = 72; for (let i = 0; i < teeth * 2; i++) { const a = (i * Math.PI) / teeth, q = i % 2 ? r - 1 : r - 4; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill();
    disc(x, '#0e0908', 0, 0, r * 0.95);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = x.strokeStyle = PAPER; x.font = `900 ${Math.round(r * 0.155)}px Title,sans-serif`;
    for (let i = 0; i < N; i++) {
      const big = i % 5 === 0; x.save(); x.rotate((i * 2 * Math.PI) / N); x.lineWidth = big ? Math.max(3, r * 0.022) : Math.max(1.6, r * 0.011);
      x.beginPath(); x.moveTo(0, -r * 0.93); x.lineTo(0, -r * (big ? 0.81 : 0.86)); x.stroke(); if (big) x.fillText(i, 0, -r * 0.7); x.restore();
    }
    disc(x, '#a7a198', 0, 0, r * 0.57); x.save(); x.beginPath(); x.arc(0, 0, r * 0.57, 0, 7); x.clip(); poly(x, '#d3cdc1', -r, -r, r * 0.5, -r, -r, r * 0.5); x.restore();
    for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3 - Math.PI / 2; disc(x, '#0e0908', Math.cos(a) * r * 0.53, Math.sin(a) * r * 0.53, r * 0.085); }
  }
  const ITEMS = { // each about 200 wide, standing on y = 0
    gold(x) { const bar = (a, b) => { poly(x, '#c98a1e', a, b, a + 92, b, a + 78, b - 36, a + 14, b - 36); poly(x, '#ffd257', a + 14, b - 36, a + 78, b - 36, a + 70, b - 46, a + 24, b - 46); poly(x, '#f0b232', a, b, a + 50, b, a + 40, b - 36, a + 14, b - 36); }; bar(-142, 0); bar(-46, 0); bar(50, 0); bar(-94, -46); bar(2, -46); bar(-46, -92); },
    duck(x) { disc(x, '#ffcf33', 34, -108, 42); x.fillStyle = '#ffcf33'; x.beginPath(); x.moveTo(-96, -76); x.quadraticCurveTo(-60, -48, 0, -74); x.lineTo(66, -84); x.quadraticCurveTo(100, 0, 8, 0); x.quadraticCurveTo(-84, 0, -96, -76); x.fill(); poly(x, '#f07a22', 68, -118, 110, -102, 68, -92); disc(x, INK, 48, -118, 6); x.fillStyle = '#e9ab17'; x.beginPath(); x.moveTo(-46, -50); x.quadraticCurveTo(-20, -6, 36, -40); x.quadraticCurveTo(0, -60, -46, -50); x.fill(); },
    diamond(x) { poly(x, '#8fe3ea', -96, -110, -56, -158, 56, -158, 96, -110, 0, 0); poly(x, '#d3f8f6', -56, -158, -96, -110, -34, -110); poly(x, '#58bccb', 34, -110, 96, -110, 0, 0); poly(x, '#f2fffd', -34, -110, 0, -158, 34, -110); poly(x, '#74d3dd', 56, -158, 34, -110, 96, -110); },
    sandwich(x) { box(x, PAPER, -130, -14, 260, 14, 7); poly(x, '#d79b52', -104, -14, 104, -14, 104, -36, -104, -36); poly(x, '#e0564a', -110, -36, 110, -36, 104, -50, -104, -50); x.fillStyle = '#6fb04a'; x.beginPath(); x.moveTo(-116, -50); for (let i = 0; i < 8; i++) x.quadraticCurveTo(-101 + i * 29, -32, -87 + i * 29, -50); x.lineTo(112, -62); x.lineTo(-112, -62); x.fill(); poly(x, '#ffd257', -108, -62, 108, -62, 60, -44, 10, -62); x.fillStyle = '#eab56c'; x.beginPath(); x.moveTo(-106, -62); x.quadraticCurveTo(-104, -124, 0, -124); x.quadraticCurveTo(104, -124, 106, -62); x.fill(); x.fillStyle = PAPER; for (const [a, b] of [[-50, -96], [-10, -108], [36, -98], [66, -80], [6, -86], [-76, -78]]) { x.beginPath(); x.ellipse(a, b, 6, 3, 0.5, 0, 7); x.fill(); } },
    cash(x) { const wad = (a, b) => { box(x, '#2c6e4a', a, b - 34, 110, 34, 3); box(x, '#69b585', a, b - 34, 110, 9, 3); box(x, PAPER, a + 42, b - 34, 26, 34); }; wad(-124, 0); wad(8, 0); wad(-62, -36); wad(-130, -36); wad(44, -36); wad(-50, -72); wad(-10, -108); },
    crown(x) { poly(x, '#f0b232', -100, -24, -114, -124, -56, -74, 0, -146, 56, -74, 114, -124, 100, -24); poly(x, '#ffd257', -100, -24, -114, -124, -56, -74, 0, -146, 0, -24); box(x, '#c98a1e', -102, -28, 204, 28, 5); for (const [a, b] of [[-114, -126], [0, -150], [114, -126]]) disc(x, '#e0564a', a, b, 12); disc(x, '#8fe3ea', 0, -14, 9); disc(x, '#e0564a', -52, -14, 7); disc(x, '#e0564a', 52, -14, 7); },
    safe(x) { box(x, '#1a1716', -84, -10, 30, 10); box(x, '#1a1716', 54, -10, 30, 10); box(x, '#8f201f', -100, -166, 200, 158, 10); box(x, '#c0342b', -92, -158, 184, 142, 7); poly(x, '#d6493a', -92, -158, 20, -158, -92, -50); disc(x, BRASS, 0, -88, 49); disc(x, INK, 0, -88, 45); x.strokeStyle = PAPER; x.lineWidth = 3; for (let i = 0; i < 20; i++) { const a = i * 0.314; x.beginPath(); x.moveTo(Math.cos(a) * 40, -88 + Math.sin(a) * 40); x.lineTo(Math.cos(a) * 33, -88 + Math.sin(a) * 33); x.stroke(); } disc(x, '#d3cdc1', 0, -88, 20); },
    eevee(x) { const p = PICS.eevee; if (p.complete && p.naturalWidth) x.drawImage(p, -112, -206, 224, 206); },
    dog(x) { const p = PICS.dog; if (p.complete && p.naturalWidth) x.drawImage(p, -105, -215, 210, 215); },
  };
  function inside(c, w, h, what) {
    const x = sheet(c, w, h); box(x, '#55504a', 0, 0, w, h, 16); box(x, '#0e0908', 15, 15, w - 30, h - 30, 7);
    x.save(); x.beginPath(); x.roundRect(15, 15, w - 30, h - 30, 7); x.clip();
    const fl = h * 0.72; poly(x, '#2e1f19', 15, 15, w - 15, 15, w * 0.85, h * 0.12, w * 0.15, h * 0.12); poly(x, '#4b3021', 15, h, w - 15, h, w * 0.85, fl, w * 0.15, fl); box(x, '#1f1512', w * 0.15, h * 0.12, w * 0.7, fl - h * 0.12);
    poly(x, '#ffe9a324', w * 0.32, 0, w * 0.68, 0, w * 1.05, h, -w * 0.05, h);
    const s = Math.min(w / 380, h / 330); x.translate(w / 2, h * 0.8); x.scale(s, s); x.fillStyle = '#00000055'; x.beginPath(); x.ellipse(0, 0, 150, 15, 0, 0, 7); x.fill(); ITEMS[what](x); x.restore();
    for (const b of [0.25, 0.5, 0.75]) box(x, '#a7a198', w - 15, h * b - 15, 15, 30, 3);
  }
  return { room, door, dial, inside };
})();
