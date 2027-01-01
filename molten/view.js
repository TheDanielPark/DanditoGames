/* Molten: the picture. A still workshop behind, the glass drawn by the graphics card in the middle, lines and sparks on top */
import { N, radius, cap, clamp, smooth } from './engine.js?v=59c596e3';

const VERT = `#version 300 es
in vec2 a; uniform vec4 box; uniform vec2 size; void main(){ vec2 p = mix(box.xy, box.zw, a); gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0, 1); }`;
const GLASS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 size, at, rot; uniform float px, scale, L, bend, th, heat, cut, strain, hollow, seed; uniform vec2 spot; uniform vec3 tint, band; uniform sampler2D prof, room;
out vec4 o;
vec3 glow(float t){ vec3 c = mix(vec3(.2,.012,.02), vec3(.8,.09,.03), smoothstep(.0,.3,t)); c = mix(c, vec3(1.,.36,.05), smoothstep(.25,.58,t)); c = mix(c, vec3(1.,.69,.2), smoothstep(.55,.85,t)); return mix(c, vec3(1.,.93,.66), smoothstep(.82,1.12,t)); }
void main(){
  vec2 s = vec2(gl_FragCoord.x, size.y * px - gl_FragCoord.y) / px, q = (s - at) / scale, l = vec2(q.x * rot.x + q.y * rot.y, -q.x * rot.y + q.y * rot.x);
  float t = l.x / L, sl = 2. * bend * t / L, st = sqrt(1. + sl * sl), y = (l.y - bend * t * t) / st, x = l.x, one = scale * px;
  if (x < -.02 || x > L + .05) discard;
  float f = clamp(t, 0., 1.) * 255.; int i = int(min(f, 254.)); vec2 r = mix(texelFetch(prof, ivec2(i, 0), 0).rg, texelFetch(prof, ivec2(i + 1, 0), 0).rg, f - float(i));
  if (x > L) r.x += (x - L) * r.y * 2.;
  float cov = clamp((r.x - y * y) / (2. * sqrt(r.y * r.y + y * y) + 1e-3) * one + .5, 0., 1.) * clamp((x - cut) * one + .5, 0., 1.);
  if (cov <= 0.) discard;
  float z = sqrt(max(r.x - y * y, 0.)), R = sqrt(max(r.x, 1e-5)); vec3 n = normalize(vec3(-r.y, y, z + 1e-4)); float ny = n.y + sl * .6 * n.x;
  vec3 m = vec3(n.x * rot.x - ny * rot.y, n.x * rot.y + ny * rot.x, n.z);
  float a = atan(y, z) - th, a2 = atan(y, -z) - th;
  float str = sin(3. * a + 3.2 * x + 1.5 * sin(2. * a - 2.3 * x + seed)) * .5 + .5, fine = sin(9. * a - 5. * x + 2. * str) * .5 + .5;
  float rib = smoothstep(.62, .8, sin(3. * a + 4.5 * x + seed)), ribBack = smoothstep(.62, .8, sin(3. * a2 + 4.5 * x + seed));
  float edge = 1. - m.z, hot = heat + spot.y * exp(-pow((x - spot.x) / .24, 2.)) * .22;
  /* molten: a solid blob glows from its middle, a thin bubble from its rim. Cooler streaks show it turning */
  float T = hot * (1. - .2 * edge) - .13 * str * (.5 + .5 * m.z) - .05 * fine - rib * .1 + .05;
  vec3 mol = glow(T) * mix(.78 + .32 * m.z, .74 + .5 * edge * edge, hollow);
  mol += vec3(1., .5, .2) * pow(edge, 4.) * .3 * heat;
  mol = mix(mol, vec3(1., .97, .9), clamp(strain, 0., 1.) * .75 * exp(-pow((x - spot.x) / .28, 2.)));
  /* cold: the room bends through it, and it tints more where it is thicker */
  vec2 uv = (s + m.xy * (-.55 * R * scale * (.35 + edge))) / size; vec3 back = texture(room, clamp(uv, .002, .998)).rgb;
  float thick = .55 + 1.5 * pow(edge, 1.6); vec3 ink = mix(mix(tint, band, ribBack * .3), band, rib * .7);
  vec3 cold = (back * 1.25 + .13 + .1 * (.5 - m.y)) * pow(ink + .03, vec3(thick)) + ink * (.19 + .2 * smoothstep(-.2, .9, m.y) + .1 * rib) + ink * pow(edge, 3.) * .5;
  float pane = smoothstep(.0, .05, .2 - abs(m.x + .42)) * smoothstep(.0, .05, .24 - abs(m.y + .5)) * (.35 + .65 * smoothstep(.0, .03, abs(m.x + .42) - .012)) * smoothstep(.0, .03, abs(m.y + .5) - .012);
  float low = smoothstep(.5, 1., dot(m, normalize(vec3(.62, .6, .4)))), soft = pow(max(dot(m, normalize(vec3(-.4, -.6, .75))), 0.), 24.);
  cold += vec3(.9, 1., 1.) * pane * .75 + vec3(1., .6, .28) * low * .26 + pow(edge, 5.) * .35;
  mol += vec3(1., .95, .85) * (pane * .2 + soft * .14);
  float clear = smoothstep(.42, .0, heat); vec3 c = mix(mol, cold, clear);
  o = vec4(min(c, 1.) * cov, cov);
}`;
/* The light around hot glass, added to whatever is behind it */
const HALO = `#version 300 es
precision highp float; uniform vec2 size; uniform float px, heat; uniform vec3 dots[6]; out vec4 o;
void main(){ vec2 s = vec2(gl_FragCoord.x, size.y * px - gl_FragCoord.y) / px; float g = 0., h = 0.;
  for (int i = 0; i < 6; i++) { vec2 d = s - dots[i].xy; float k = dot(d, d) / (dots[i].z * dots[i].z); g += exp(-k * .55); h += 1. / (1. + k * .35) / (1. + k * .12); }
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) / 255.;
  o = vec4(vec3(1., .36, .08) * (g * .075 + h * .034) * heat * heat + n * heat, 0.); }`;

export function View(back, mid, top, calm) {
  const c2 = top.getContext('2d'), bx = back.getContext('2d'), gl = mid.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'default' });
  const V = { ok: !!gl, W: 0, H: 0, u: 100, ox: 0, oy: 0, ratio: 1, parts: [] };
  let progs, room, most = 2, slow = 0, quick = 0;
  function build() {
    const make = (fs) => {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); } return { p, u };
    };
    progs = { glass: make(GLASS), halo: make(HALO) };
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    room = tex(gl.LINEAR); V.prof = tex(gl.NEAREST); if (V.W) upRoom();
  }
  const tex = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const upRoom = () => { const s = document.createElement('canvas'); s.width = 512; s.height = Math.max(64, Math.round(512 * V.H / V.W)); const c = s.getContext('2d'); c.drawImage(back, 0, 0, s.width, s.height); gl.bindTexture(gl.TEXTURE_2D, room); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); };
  mid.addEventListener('webglcontextlost', (e) => e.preventDefault()); mid.addEventListener('webglcontextrestored', () => { build(); V.onBack?.(); });

  /* ---------- the workshop, painted once ---------- */
  function paint() {
    const { W, H } = V, k = Math.min(devicePixelRatio || 1, 2); back.width = W * k; back.height = H * k; const c = bx; c.setTransform(k, 0, 0, k, 0, 0);
    let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#0c3236'; c.fillRect(0, 0, W, H);
    const tw = clamp(W / 11, 44, 84), h = tw * 0.5, floor = H * 0.8;
    for (let y = 0, j = 0; y < floor; y += h, j++) for (let x = -tw * (j % 2 ? 0.5 : 0); x < W; x += tw) { c.fillStyle = `hsl(${184 + R() * 8} ${52 + R() * 12}% ${12.5 + R() * 4}%)`; c.beginPath(); c.roundRect(x + 1.2, y + 1.2, tw - 2.4, h - 2.4, 4); c.fill(); c.fillStyle = '#ffffff0b'; c.fillRect(x + 5, y + 3, tw - 10, 1.5); }
    // the shelf with yesterday's work
    const sy = clamp(H * 0.27, 120, 300), big = clamp(W / 9, 40, 92);
    const jar = (x, w, hh, hue, kind) => {
      const g = c.createLinearGradient(x - w, 0, x + w, 0); for (const [p, l, a] of [[0, 62, 0.9], [0.25, 34, 0.75], [0.7, 24, 0.75], [1, 55, 0.9]]) g.addColorStop(p, `hsl(${hue} 70% ${l}% / ${a})`);
      c.fillStyle = g; c.beginPath(); const b = sy, t = sy - hh;
      if (kind === 0) { c.moveTo(x - w * 0.22, t); c.bezierCurveTo(x - w * 0.22, t + hh * 0.45, x - w, t + hh * 0.35, x - w * 0.8, b); c.lineTo(x + w * 0.8, b); c.bezierCurveTo(x + w, t + hh * 0.35, x + w * 0.22, t + hh * 0.45, x + w * 0.22, t); }
      else if (kind === 1) { c.moveTo(x - w * 0.8, t); c.bezierCurveTo(x - w * 0.1, t + hh * 0.4, x - w * 1.2, t + hh * 0.5, x - w * 0.5, b); c.lineTo(x + w * 0.5, b); c.bezierCurveTo(x + w * 1.2, t + hh * 0.5, x + w * 0.1, t + hh * 0.4, x + w * 0.8, t); }
      else { c.ellipse(x, b - hh * 0.42, w, hh * 0.42, 0, 0, 7); c.rect(x - w * 0.2, t, w * 0.4, hh * 0.3); }
      c.fill(); c.fillStyle = '#ffffff66'; c.beginPath(); c.ellipse(x - w * 0.42, b - hh * 0.42, w * 0.08, hh * 0.18, 0.1, 0, 7); c.fill();
    };
    const hues = [188, 350, 38, 265, 140, 215, 20, 320, 175, 50];
    for (let x = big * 0.7, i = 0; x < W; x += big * (1.05 + R() * 0.35), i++) jar(x, big * (0.24 + R() * 0.14), big * (0.75 + R() * 0.7), hues[i % 10], i % 3);
    c.fillStyle = '#4a2a17'; c.fillRect(0, sy, W, 11); c.fillStyle = '#774622'; c.fillRect(0, sy, W, 3); c.fillStyle = '#0006'; c.fillRect(0, sy + 11, W, 9);
    // the furnace
    const fw = Math.min(clamp(W * 0.3, 130, 330), H * 0.42), fx = W > H ? W * 0.86 : W * 0.78, fy = floor + 4;
    c.fillStyle = '#5a2c1c'; c.beginPath(); c.moveTo(fx - fw * 0.8, fy); c.lineTo(fx - fw * 0.8, fy - fw * 0.55); c.arc(fx, fy - fw * 0.55, fw * 0.8, Math.PI, 0); c.lineTo(fx + fw * 0.8, fy); c.fill();
    c.strokeStyle = '#2c130c'; c.lineWidth = 2; for (let a = 0; a <= 12; a++) { const q = Math.PI * (1 + a / 12); c.beginPath(); c.moveTo(fx + Math.cos(q) * fw * 0.56, fy - fw * 0.55 + Math.sin(q) * fw * 0.56); c.lineTo(fx + Math.cos(q) * fw * 0.8, fy - fw * 0.55 + Math.sin(q) * fw * 0.8); c.stroke(); }
    for (const d of [-1, 1]) for (let y = fy - fw * 0.55; y < fy; y += fw * 0.14) { c.beginPath(); c.moveTo(fx + d * fw * 0.5, y); c.lineTo(fx + d * fw * 0.8, y); c.stroke(); }
    // the bench
    c.fillStyle = '#2b150d'; c.fillRect(0, floor, W, H - floor); c.fillStyle = '#6b3a1d'; c.fillRect(0, floor, W, 7); for (let y = floor + 7, i = 0; y < H; y += (H - floor) / 4, i++) { c.fillStyle = i % 2 ? '#32190e' : '#3a1e11'; c.fillRect(0, y, W, (H - floor) / 4 - 2); }
    // everything but the middle falls into shade
    const v = c.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.25, W / 2, H * 0.48, Math.hypot(W, H) * 0.58); v.addColorStop(0, '#04141600'); v.addColorStop(1, '#031012e0'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    const mouth = c.createRadialGradient(fx, fy - fw * 0.25, 4, fx, fy - fw * 0.3, fw * 0.62); mouth.addColorStop(0, '#fff3c4'); mouth.addColorStop(0.35, '#ffc04d'); mouth.addColorStop(0.75, '#f2640f'); mouth.addColorStop(1, '#9c2a08');
    c.fillStyle = mouth; c.beginPath(); c.moveTo(fx - fw * 0.5, fy); c.lineTo(fx - fw * 0.5, fy - fw * 0.52); c.arc(fx, fy - fw * 0.52, fw * 0.5, Math.PI, 0); c.lineTo(fx + fw * 0.5, fy); c.fill();
    c.globalCompositeOperation = 'lighter'; const heat = c.createRadialGradient(fx, fy - fw * 0.3, fw * 0.2, fx, fy - fw * 0.3, fw * 2.4); heat.addColorStop(0, '#ff7a2250'); heat.addColorStop(0.4, '#c8430f1e'); heat.addColorStop(1, '#0000'); c.fillStyle = heat; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    const d = c.createLinearGradient(0, 0, 0, H * 0.3); d.addColorStop(0, '#041416e0'); d.addColorStop(0.6, '#04141688'); d.addColorStop(1, '#04141600'); c.fillStyle = d; c.fillRect(0, 0, W, H);
  }
  V.size = () => {
    const W = mid.clientWidth, H = mid.clientHeight; if (!W || !H) return; const moved = W !== V.W || H !== V.H; V.W = W; V.H = H;
    V.ratio = Math.min(devicePixelRatio || 1, most); const k = Math.min(devicePixelRatio || 1, 2);
    mid.width = Math.round(W * V.ratio); mid.height = Math.round(H * V.ratio); top.width = Math.round(W * k); top.height = Math.round(H * k); V.k = k;
    const tall = H > W * 1.1; V.u = tall ? Math.min(W * 0.84 / 2.45, H * 0.17) : Math.min(W * 0.62 / 2.45, (H - 130) / 2.5, 270); V.ox = tall ? Math.max(W * 0.1, (W - V.u * 2.45) / 2) : (W - V.u * 2.1) / 2; V.oy = tall ? H * 0.485 : H * 0.49;
    if (moved) { paint(); if (gl) upRoom(); }
  };
  /* When frames come slowly, the glass is drawn in fewer dots */
  V.pace = (ms) => { if (ms > 24) { slow++; quick = 0; } else if (++quick > 40) slow = 0; if (slow > 25 && most > 0.75 && ms < 200) { most = Math.max(0.75, Math.min(most, V.ratio) * 0.8); slow = 0; V.size(); } };

  /* ---------- glass ---------- */
  const buf = new Float32Array(512);
  function profile(b, L) {
    const r2 = (x) => { const r = radius(b, L, x); return r * r; }, c = cap(b, L), at = (i) => b[clamp(i, 0, N)];
    for (let i = 0; i < 256; i++) {
      const t = i / 255, f = t * N, j = Math.min(N - 1, f | 0), w = f - j, p0 = at(j - 1), p1 = at(j), p2 = at(j + 1), p3 = at(j + 2);
      const r = p1 + 0.5 * w * (p2 - p0 + w * (2 * p0 - 5 * p1 + 4 * p2 - p3 + w * (3 * (p1 - p2) + p3 - p0))), dr = 0.5 * (p2 - p0 + 2 * w * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * w * w * (3 * (p1 - p2) + p3 - p0)) * N / L, e = Math.max(0, (t * L - L + c) / c), m = 1 - e * e;
      buf[i * 2] = r * r * m; buf[i * 2 + 1] = r * dr * m - r * r * e / c;
    }
    return buf;
  }
  V.clear = () => { gl.viewport(0, 0, mid.width, mid.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  /* p: { b, L, bend, x, y, scale, rot, th, heat, cut, strain, spot, puff, color, band, seed } in page pixels */
  V.glass = (p) => {
    const ca = Math.cos(p.rot || 0), sa = Math.sin(p.rot || 0), to = (x, y) => [p.x + (x * ca - y * sa) * p.scale, p.y + (x * sa + y * ca) * p.scale];
    let fat = 0, sum = 0; for (let i = 0; i <= N; i++) { fat = Math.max(fat, p.b[i]); sum += p.b[i]; }
    if (p.heat > 0.02) {
      const { p: pr, u } = progs.halo, d = []; for (let i = 0; i < 6; i++) { const t = (i + 0.6) / 6.4; d.push(...to(t * p.L, p.bend * t * t), (p.b[Math.round(t * N)] + 0.12) * p.scale); }
      gl.useProgram(pr); gl.uniform4f(u.box, 0, 0, V.W, V.H); gl.uniform2f(u.size, V.W, V.H); gl.uniform1f(u.px, V.ratio); gl.uniform1f(u.heat, Math.min(1, p.heat)); gl.uniform3fv(u.dots, d); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const lo = Math.min(0, p.bend) - fat * 1.5, hi = Math.max(0, p.bend) + fat * 1.5, cs = [to(-0.02, lo), to(-0.02, hi), to(p.L + 0.04, lo), to(p.L + 0.04, hi)], xs = cs.map((q) => q[0]), ys = cs.map((q) => q[1]);
    const { p: pr, u } = progs.glass; gl.useProgram(pr);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, V.prof); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 256, 1, 0, gl.RG, gl.FLOAT, profile(p.b, p.L)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, room); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.prof, 0); gl.uniform1i(u.room, 1); gl.uniform4f(u.box, Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2); gl.uniform2f(u.size, V.W, V.H); gl.uniform2f(u.at, p.x, p.y); gl.uniform2f(u.rot, ca, sa);
    for (const [k, v] of Object.entries({ px: V.ratio, scale: p.scale, L: p.L, bend: p.bend, th: p.th, heat: p.heat, cut: p.cut ?? -1, strain: p.strain || 0, hollow: smooth(0.24, 0.5, sum / N), seed: p.seed || 0 })) gl.uniform1f(u[k], v);
    gl.uniform2f(u.spot, p.spot || 0, p.puff || 0); gl.uniform3fv(u.tint, p.color); gl.uniform3fv(u.band, p.band); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  /* ---------- lines, tools and sparks ---------- */
  V.pen = () => { c2.setTransform(V.k, 0, 0, V.k, 0, 0); c2.clearRect(0, 0, V.W, V.H); return c2; };
  V.sx = (x) => V.ox + x * V.u; V.sy = (y) => V.oy + y * V.u;
  V.pipe = (out = 0, th = 0) => {
    const c = c2, w = V.u * 0.085, x1 = V.sx(0.045) - out, y = V.oy; if (x1 < 0) return;
    const g = c.createLinearGradient(0, y - w, 0, y + w); g.addColorStop(0, '#39454a'); g.addColorStop(0.3, '#d5e0e0'); g.addColorStop(0.55, '#7d8b90'); g.addColorStop(1, '#1b2427'); c.fillStyle = g; c.fillRect(-5, y - w, x1 + 5, w * 2);
    const h = c.createLinearGradient(x1 - V.u * 0.5, 0, x1, 0); h.addColorStop(0, '#ff6a0000'); h.addColorStop(1, '#ff7a1ee6'); c.fillStyle = h; c.fillRect(x1 - V.u * 0.5, y - w, V.u * 0.5, w * 2);
    c.fillStyle = '#6b2208'; c.beginPath(); c.roundRect(x1 - w * 0.9, y - V.u * 0.172, w * 1.1, V.u * 0.344, w * 0.4); c.fill(); c.fillStyle = '#ff9a3c'; c.fillRect(x1 - w * 0.25, y - V.u * 0.14, w * 0.25, V.u * 0.28);
    c.fillStyle = '#2a1108'; for (let i = 0; i < 4; i++) { const a = th + i * Math.PI / 2, yy = Math.sin(a) * w; const x0 = Math.max(-5, x1 - V.u * 1.05), x2 = x1 - V.u * 0.16; if (Math.cos(a) > 0 && x2 > x0) c.fillRect(x0, y + yy - 1.5, Math.min(V.u * 0.45, x2 - x0), 3 * Math.cos(a)); }
  };
  const lines = new WeakMap();
  function outline(P) {
    if (lines.has(P)) return lines.get(P); const c = cap(P.b, P.L), a = [], x0 = P.cut || 0.02;
    for (let i = 0; i <= 60; i++) a.push(x0 + (P.L - c - x0) * i / 60); for (let i = 1; i <= 22; i++) a.push(P.L - c + c * Math.sin(i / 22 * Math.PI / 2));
    const pts = a.map((x) => [x, i2(radius(P.b, P.L, Math.min(x, P.L - 1e-4))), (P.droop || 0) * (x / P.L) ** 2, 2 * (P.droop || 0) * x / P.L ** 2]); pts[pts.length - 1][1] = 0; lines.set(P, pts); return pts;
  }
  const i2 = (v) => v;
  /* The wanted shape. Stretches that are right turn mint and thicker */
  V.outline = (P, cmp, alpha = 1, all = false) => {
    if (alpha <= 0) return; const c = c2, pts = outline(P), seg = [[], []];
    const at = (p, d) => { const s = Math.hypot(1, p[3]); return [V.sx(p[0] - d * p[1] * p[3] / s * 0), V.sy(p[2] + d * p[1] * s)]; };
    c.save(); c.globalAlpha = alpha; c.lineJoin = c.lineCap = 'round'; const whole = new Path2D(), good = new Path2D(); let open = false;
    [...pts].forEach((p, i) => whole[i ? 'lineTo' : 'moveTo'](...at(p, -1))); [...pts].reverse().forEach((p) => whole.lineTo(...at(p, 1)));
    for (const d of [-1, 1]) { open = false; pts.forEach((p) => { const ok = cmp && (all || cmp.hit[Math.min(79, p[0] / cmp.X * 80 | 0)] === 1); if (ok) good[open ? 'lineTo' : 'moveTo'](...at(p, d)); open = ok; }); }
    c.strokeStyle = '#04181acc'; c.lineWidth = 6; c.stroke(whole); c.strokeStyle = '#fff3d6'; c.lineWidth = 2.5; c.stroke(whole); c.strokeStyle = '#04181acc'; c.lineWidth = 8; c.stroke(good); c.strokeStyle = '#6dffd8'; c.lineWidth = 4.5; c.stroke(good);
    if (P.cut) { const a = at(pts[0], -1), b = at(pts[0], 1); c.setLineDash([5, 7]); c.strokeStyle = '#fff3d6'; c.lineWidth = 2; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
    c.restore();
  };
  V.rulers = (sizes) => { const c = c2; c.save(); c.font = '700 15px Body,sans-serif'; c.textAlign = 'right'; c.setLineDash([3, 8]); c.lineWidth = 2; for (const [name, r] of sizes) { c.strokeStyle = '#fff3d699'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(V.sx(0.15), V.sy(r * d)); c.lineTo(V.sx(2.05), V.sy(r * d)); c.stroke(); } c.lineWidth = 5; c.strokeStyle = '#06201f'; const x = Math.min(V.W - 8, V.sx(2.1) + 52); c.setLineDash([]); c.strokeText(name, x, V.sy(-r) + 5); c.fillStyle = '#fff3d6'; c.fillText(name, x, V.sy(-r) + 5); c.setLineDash([3, 8]); c.lineWidth = 2; } c.restore(); };
  V.ring = (x, y, p, strain) => { const c = c2, r = 46; c.save(); c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = '#04181a99'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.lineWidth = 5; c.strokeStyle = strain > 0 ? `hsl(${14 - strain * 14} 100% ${62 - strain * 6}%)` : '#fff3d6'; c.beginPath(); c.arc(x, y, r + strain * 4 * Math.sin(performance.now() / 18), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke(); c.restore(); };
  V.paddle = (x, y, up, hot) => { const c = c2, w = V.u * 0.3; c.save(); c.translate(x, y); if (!up) c.scale(1, -1); c.fillStyle = '#241007'; c.beginPath(); c.roundRect(-w / 2 - 2, -w * 0.62 - 2, w + 4, w * 0.62 + 4, [w * 0.15, w * 0.15, w * 0.48, w * 0.48]); c.fill(); c.fillStyle = '#b9793f'; c.beginPath(); c.roundRect(-w / 2, -w * 0.62, w, w * 0.62, [w * 0.13, w * 0.13, w * 0.46, w * 0.46]); c.fill(); c.fillStyle = '#8a5226'; c.fillRect(-w * 0.11, -w * 1.9, w * 0.22, w * 1.3); c.fillStyle = `rgb(255 120 30 / ${hot})`; c.beginPath(); c.ellipse(0, -w * 0.06, w * 0.36, w * 0.1, 0, 0, 7); c.fill(); c.restore(); };
  V.handle = (x, y, a) => { const c = c2; c.save(); c.globalAlpha = a; c.translate(V.sx(x) + 24, y); c.strokeStyle = '#04181acc'; c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[9, '#04181acc'], [4, '#fff3d6']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(0, 0); c.lineTo(26, 0); c.moveTo(17, -9); c.lineTo(27, 0); c.lineTo(17, 9); c.stroke(); } c.restore(); };
  const bits = []; V.bits = bits;
  V.spark = (x, y, n, sp, glass, color) => { if (calm) n = Math.min(n, 6); for (let i = 0; i < n && bits.length < 130; i++) { const a = Math.random() * 6.3, v = sp * (0.25 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, t: 0, life: 0.5 + Math.random() * (glass ? 1.1 : 0.6), a, s: glass ? 5 + Math.random() * 13 : 1.5 + Math.random() * 2, glass, color, w: (Math.random() - 0.5) * 12 }); } };
  V.flyBits = (dt) => { const c = c2; for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } b.vy += dt * (b.glass ? 900 : 260); b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; const k = 1 - b.t / b.life; c.globalAlpha = Math.min(1, k * 2); c.fillStyle = b.color || (k > 0.6 ? '#fff0b8' : k > 0.3 ? '#ffae3c' : '#e8501a'); if (b.glass) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.beginPath(); c.moveTo(-b.s, -b.s * 0.3); c.lineTo(b.s * 0.8, -b.s * 0.5); c.lineTo(b.s * 0.2, b.s * 0.7); c.fill(); c.restore(); } else c.fillRect(b.x, b.y, b.s, b.s); } c.globalAlpha = 1; };
  V.photo = (w = 150, h = 180, cx = V.W / 2, cy = V.oy, tall = V.u * 2.75) => { const s = document.createElement('canvas'); s.width = w; s.height = h; const c = s.getContext('2d'), wide = tall * w / h, f = (im, k) => c.drawImage(im, (cx - wide / 2) * k, (cy - tall / 2) * k, wide * k, tall * k, 0, 0, w, h); c.fillStyle = '#0c3236'; c.fillRect(0, 0, w, h); f(back, back.width / V.W); f(mid, mid.width / V.W); f(top, V.k); return s.toDataURL('image/jpeg', 0.82); };
  if (gl) build();
  return V;
}
