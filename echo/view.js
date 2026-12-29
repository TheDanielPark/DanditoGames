/* Echo: the picture. The waves and the walls they light are drawn on the graphics card; the few things that move sit on a layer above. */
const View = (() => {
  const gl0 = document.getElementById('waves-view'), top = document.getElementById('things'), c2 = top.getContext('2d');
  let gl = null, prog, u, fieldTex, wallTex, field = null, box = null, art = null, stale = true;
  const VERT = `#version 300 es
in vec2 a;out vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}`;
  const FRAG = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D F,W;uniform vec2 at,span,size;uniform float all;uniform vec3 deep;
vec4 soft(vec2 g){ // smooth curves between grid points
  g-=.5;vec2 i=floor(g),f=g-i,f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
  vec2 s0=w0+w1,s1=w2+w3,p0=(i-.5+w1/s0)/size,p1=(i+1.5+w3/s1)/size;
  return (texture(F,p0)*s0.x+texture(F,vec2(p1.x,p0.y))*s1.x)*s0.y+(texture(F,vec2(p0.x,p1.y))*s0.x+texture(F,p1)*s1.x)*s1.y;
}
float grain(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5);}
void main(){
  vec2 g=at+v*span;vec4 s=soft(g);
  vec4 sx=soft(g+vec2(.9,0)),sy=soft(g+vec2(0,.9));
  vec2 n=vec2(sx.r-s.r,sy.r-s.r),m=vec2(sx.g-s.g,sy.g-s.g);
  vec2 past=max(max(-g,g-size),0.);s*=exp(-length(past)*.7); // nothing beyond the outer wall but its glow
  vec4 w=texture(W,v);
  // your sound shines like oil on water: the colour follows the height and the slope of the wave
  float h=s.r,b=1.-exp(-pow(abs(h)*10.,1.35)),edge=1.-exp(-pow(length(n)*27.,1.4));
  vec3 oil=.56+.44*cos(6.2832*(vec3(0.,.31,.64)+h*2.2+dot(n,vec2(5.,-7.))+.12*sin(g.x*.05+g.y*.04)));
  vec3 col=oil*(b*.6+edge*.7);
  col+=vec3(1.,.97,.9)*pow(clamp(dot(n,vec2(-7.,-11.)),0.,1.),1.6)*.9;
  // theirs is one colour
  float r=1.-exp(-abs(s.g)*17.),re=1.-exp(-length(m)*42.);
  col+=vec3(1.,.15,.04)*(r*.5+re*.6);
  // walls and floor, as far as the sound got
  float lit=pow(clamp(s.b,0.,1.),1.25),red=pow(clamp(s.a,0.,1.),1.4);
  float dust=.55+.9*grain(g*3.)*grain(g*1.3+9.);
  col+=vec3(.95,.93,1.)*lit*lit*.075*dust+vec3(1.,.1,.03)*red*red*.09*dust;
  vec3 ivory=mix(vec3(1.,.965,.89),oil,.22);
  col+=(w.r*1.05+w.g*.42)*(ivory*max(lit,all*.8)+vec3(1.,.16,.05)*red*1.1);
  col+=deep*(1.-smoothstep(0.,.9,length(v-.5)));
  o=vec4(col,1.);
}`;
  function boot() {
    gl = gl0.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const make = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(x)); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['F', 'W', 'at', 'span', 'size', 'all', 'deep'].map((k) => [k, gl.getUniformLocation(prog, k)]));
    const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w); return t; };
    fieldTex = tex(0); wallTex = tex(1); gl.uniform1i(u.F, 0); gl.uniform1i(u.W, 1);
    return true;
  }
  gl0.addEventListener('webglcontextlost', (e) => e.preventDefault());
  gl0.addEventListener('webglcontextrestored', () => { boot(); if (field) setup(field, box, art); });
  /* f: the waves. b: where on the page { x, y, w, h } and which part of the grid { gx, gy, gw, gh }. draw: draws the walls, in grid points */
  function setup(f, b, draw) {
    field = f; box = b; art = draw;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = Math.max(1, Math.round(b.w * dpr)), H = Math.max(1, Math.round(b.h * dpr));
    for (const c of [gl0, top]) { c.width = W; c.height = H; Object.assign(c.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); }
    b.px = W / b.gw; stale = true;
    if (!gl) return;
    const w = document.createElement('canvas'), x = w.getContext('2d'); w.width = W; w.height = H;
    x.scale(b.px, b.px); x.translate(-b.gx, -b.gy); x.globalCompositeOperation = 'lighter';
    draw(x, b.px);
    gl.viewport(0, 0, W, H);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); // or faint halos would arrive at full strength
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, w);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); // but never the waves, whose fourth number is no alpha
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, f.w, f.h, 0, gl.RGBA, gl.FLOAT, f.pack());
    gl.uniform2f(u.at, b.gx, b.gy); gl.uniform2f(u.span, b.gw, b.gh); gl.uniform2f(u.size, f.w, f.h);
  }
  let was = '';
  function waves(all = 0, deep = [0, 0, 0]) {
    if (!gl || !field || gl.isContextLost()) return;
    const now = all.toFixed(3) + deep.map((v) => v.toFixed(3));
    if (!field.dirty && !stale && now === was) return; // nothing to hear, nothing to draw
    was = now; stale = false;
    if (field.dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, field.w, field.h, gl.RGBA, gl.FLOAT, field.pack());
    gl.uniform1f(u.all, all); gl.uniform3f(u.deep, ...deep); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- the things in the maze, in cells ---------- */
  const TAU = Math.PI * 2, ring = (x, y, r) => { c2.beginPath(); c2.arc(x, y, r, 0, TAU); };
  const lit = (x, y, which = 0) => { const X = Math.round(grid(x)), Y = Math.round(grid(y)); return X < 0 || Y < 0 || X >= field.w || Y >= field.h ? 0 : Math.min(1, field.waves[which].lit[Y * field.w + X] * 1.25); };
  const feet = new WeakMap();
  function beast(b, a, t) {
    const n = 8, reachOut = 0.52; let f = feet.get(b);
    if (!f) { f = Array.from({ length: n }, (_, i) => ({ a: ((i + 0.5) / n) * TAU, x: b.x, y: b.y, from: null, k: 1 })); feet.set(b, f); }
    const down = b.state === 'sleep' ? 0.55 : 1;
    f.forEach((l, i) => { // each foot stays put until the body has moved on, then steps
      const an = b.face + l.a, hx = b.x + Math.cos(an) * reachOut * down + Math.cos(b.face) * (b.speed ? 0.1 : 0), hy = b.y + Math.sin(an) * reachOut * down + Math.sin(b.face) * (b.speed ? 0.1 : 0);
      if (l.k >= 1 && Math.hypot(hx - l.x, hy - l.y) > 0.2 + (i % 2) * 0.05) { l.from = [l.x, l.y]; l.k = 0; }
      if (l.k < 1) { l.k = Math.min(1, l.k + 0.17); l.x = l.from[0] + (hx - l.from[0]) * l.k; l.y = l.from[1] + (hy - l.from[1]) * l.k; }
      if (Math.hypot(l.x - b.x, l.y - b.y) > 0.8) { l.x = hx; l.y = hy; }
    });
    if (a < 0.02) return;
    c2.save(); c2.globalAlpha = a; c2.lineCap = c2.lineJoin = 'round';
    for (const pass of [['#2a0502', 0.085], ['#ff4a26', 0.034]]) { // thin legs, bent like a spider's
      c2.strokeStyle = pass[0]; c2.lineWidth = pass[1]; c2.beginPath();
      f.forEach((l, i) => { const dx = l.x - b.x, dy = l.y - b.y, s = i % 2 ? 0.2 : -0.2; c2.moveTo(b.x + dx * 0.25, b.y + dy * 0.25); c2.quadraticCurveTo(b.x + dx * 0.6 - dy * s * 2, b.y + dy * 0.6 + dx * s * 2, l.x, l.y); });
      c2.stroke();
    }
    c2.translate(b.x, b.y); c2.rotate(b.face);
    const puff = 1 + 0.05 * Math.sin(t * (b.state === 'sleep' ? 2.4 : 9));
    c2.scale(puff * 1.06, puff * 0.94); c2.fillStyle = '#3a0905'; c2.strokeStyle = '#ff5a30'; c2.lineWidth = 0.035; ring(0, 0, 0.235); c2.fill(); c2.stroke();
    // no eyes and no mouth, only the inside of an ear
    c2.beginPath(); for (let i = 0; i <= 60; i++) { const k = i / 60, an = k * TAU * 2.4, r = 0.18 * (1 - k * 0.92); c2[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); }
    c2.strokeStyle = '#ffb08a'; c2.lineWidth = 0.034; c2.stroke();
    c2.restore();
  }
  function you(G, t) {
    const hand = G.clapped > 0.2 ? 0.02 : 0.1, step = G.going ? Math.sin(t * (G.running ? 17 : 10)) : 0, hurt = G.over === 'caught';
    c2.save(); c2.translate(G.x, G.y); c2.rotate(G.face);
    if (G.safe > 0 && Math.floor(t * 8) % 2) c2.globalAlpha = 0.55;
    if (hurt) c2.globalAlpha = Math.max(0, 1 - (G.gone || 0) * 1.5);
    const oval = (x, y, w, h, col) => { c2.fillStyle = col; c2.beginPath(); c2.ellipse(x, y, w, h, 0, 0, TAU); c2.fill(); };
    oval(0, 0, 0.2, 0.25, '#000');
    for (const s of [-1, 1]) oval(0.09 * s * step, s * 0.08, 0.1, 0.05, '#8a5a35'); // boots
    c2.lineCap = 'round'; c2.strokeStyle = '#2f8fd0'; c2.lineWidth = 0.085; // sleeves
    for (const s of [-1, 1]) { c2.beginPath(); c2.moveTo(0, s * 0.15); c2.lineTo(0.15, s * (hand + 0.015)); c2.stroke(); }
    for (const s of [-1, 1]) oval(0.19, s * hand, 0.042, 0.042, '#ffd9bd'); // hands
    oval(-0.02, 0, 0.105, 0.2, '#58b7ee'); // a raincoat
    oval(0.045, 0, 0.09, 0.09, '#ffd9bd'); oval(-0.005, 0, 0.115, 0.12, '#7a4a2a'); // a face, and hair
    c2.strokeStyle = '#a06a40'; c2.lineWidth = 0.022; for (const s of [-0.05, 0, 0.05]) { c2.beginPath(); c2.moveTo(-0.08, s * 0.8); c2.lineTo(0.07, s * 1.3); c2.stroke(); }
    c2.restore();
  }
  function things(G, t, all = 0) {
    c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, top.width, top.height);
    const k = box.px * FINE; c2.setTransform(k, 0, 0, k, (1.5 - box.gx) * box.px, (1.5 - box.gy) * box.px);
    const see = (x, y) => Math.max(all, lit(x, y), lit(x, y, 1) * 0.6);
    for (let c = 0; c < G.water.length; c++) {
      const x = midX(G, c), y = midY(G, c), a = G.water[c] || G.moss[c] ? see(x, y) : 0; if (a < 0.03) continue;
      if (G.water[c]) { // a puddle: a few round pools run together, with a glint
        const pool = (g) => { c2.beginPath(); for (let i = 0; i < 4; i++) { const p = c * 1.7 + i * 1.9, X = x + Math.cos(p) * 0.13, Y = y + Math.sin(p) * 0.12, R = 0.17 + ((c * 13 + i * 7) % 5) * 0.014 + g; c2.moveTo(X + R, Y); c2.arc(X, Y, R, 0, TAU); } c2.fill(); };
        c2.globalAlpha = a; c2.fillStyle = '#4fa6e0'; pool(0.02); c2.fillStyle = '#0b3558'; pool(-0.012);
        c2.strokeStyle = '#a9ddff'; c2.lineWidth = 0.025; c2.lineCap = 'round'; c2.beginPath(); c2.arc(x, y, 0.17, 3.5, 4.6); c2.stroke();
      }
      else { c2.globalAlpha = a * 0.85; for (let i = 0; i < 22; i++) { const p = (c * 7.3 + i * 2.39996) , r = 0.4 * Math.sqrt((i + 0.5) / 22); c2.fillStyle = i % 3 ? '#2f5a24' : '#5f8f3a'; ring(x + Math.cos(p) * r, y + Math.sin(p) * r, 0.075); c2.fill(); } }
    }
    { // the way out: gold stairs going down
      const x = midX(G, G.exit), y = midY(G, G.exit), a = G.over === 'out' ? 1 : see(x, y);
      if (a > 0.02) { c2.globalAlpha = a; for (let i = 0; i < 4; i++) { c2.strokeStyle = ['#ffd257', '#e0a32c', '#a86f14', '#6b420a'][i]; c2.lineWidth = 0.05; ring(x, y, 0.33 - i * 0.075); c2.stroke(); } const r = 0.33 + ((t * 0.5) % 1) * 0.14; c2.globalAlpha = a * (1 - ((t * 0.5) % 1)) * 0.7; c2.strokeStyle = '#ffd257'; c2.lineWidth = 0.025; ring(x, y, r); c2.stroke(); }
    }
    for (const q of G.doors) {
      const a = Math.max(see(q.x + 0.15, q.y + 0.15), see(q.x - 0.15, q.y - 0.15)); if (a < 0.03) continue;
      c2.save(); c2.globalAlpha = a; c2.translate(q.x, q.y); if (q.d % 2) c2.rotate(Math.PI / 2);
      const gap = q.open > 0 ? 0.31 : 0; c2.fillStyle = '#35d6b4';
      for (const s of [-1, 1]) { const y0 = s < 0 ? -0.42 - gap * 0.2 : 0.02 + gap; c2.fillRect(-0.055, y0, 0.11, 0.4 - gap * 0.8); }
      if (!gap) { c2.fillStyle = '#063d33'; for (const s of [-0.24, 0, 0.24]) { ring(0, s, 0.03); c2.fill(); } }
      c2.restore();
    }
    for (const q of G.crystals) { const a = Math.max(see(q.x, q.y), q.ring); if (a < 0.03) continue; c2.globalAlpha = a; for (const [dx, h, col] of [[-0.12, 0.2, '#8a5cff'], [0.11, 0.24, '#a983ff'], [0, 0.34, '#d9c6ff']]) { c2.fillStyle = col; c2.beginPath(); c2.moveTo(q.x + dx, q.y + 0.18 - h - 0.06); c2.lineTo(q.x + dx + 0.075, q.y + 0.18 - h + 0.06); c2.lineTo(q.x + dx + 0.05, q.y + 0.18); c2.lineTo(q.x + dx - 0.05, q.y + 0.18); c2.lineTo(q.x + dx - 0.075, q.y + 0.18 - h + 0.06); c2.fill(); } if (q.ring) { c2.strokeStyle = '#c9b0ff'; c2.lineWidth = 0.03; c2.globalAlpha = q.ring; ring(q.x, q.y, 0.3 + (1 - q.ring) * 0.2); c2.stroke(); } }
    const pebble = (x, y, a) => { c2.globalAlpha = a; c2.fillStyle = '#cfc8ba'; c2.beginPath(); c2.ellipse(x, y, 0.1, 0.08, 0.5, 0, TAU); c2.fill(); c2.fillStyle = '#8d8678'; c2.beginPath(); c2.ellipse(x + 0.02, y + 0.03, 0.07, 0.04, 0.5, 0, TAU); c2.fill(); };
    for (const s of G.drops) { const a = see(s.x, s.y); if (a > 0.03) { pebble(s.x, s.y, a); c2.strokeStyle = '#fff'; c2.lineWidth = 0.02; c2.globalAlpha = a * 0.6; ring(s.x, s.y, 0.19); c2.stroke(); } }
    if (G.thud) { const k = 1 - G.thud.t / 1.6; pebble(G.thud.x, G.thud.y, 1 - k); c2.strokeStyle = '#ffc83d'; c2.lineWidth = 0.05; for (const o of [0, 0.3]) { c2.globalAlpha = (1 - k) * 0.9; ring(G.thud.x, G.thud.y, 0.2 + ((k * 2 + o) % 1) * 0.5); c2.stroke(); } }
    for (const s of G.flying) pebble(s.x, s.y - Math.sin((1 - s.left / s.all) * Math.PI) * 0.18, 1);
    c2.globalAlpha = 1;
    if (all > 0) { // afterwards: where everyone went
      const walk = (list, col, wide) => { if (list.length < 2) return; c2.strokeStyle = col; c2.lineWidth = wide; c2.lineJoin = c2.lineCap = 'round'; c2.beginPath(); list.forEach(([x, y], i) => c2[i ? 'lineTo' : 'moveTo'](x, y)); c2.stroke(); };
      c2.globalAlpha = all * 0.55; for (const b of G.beasts) walk(b.trail, '#ff3b1f', 0.05); c2.globalAlpha = all * 0.9; walk(G.trail, '#7fd0ff', 0.07); c2.globalAlpha = 1;
    }
    for (const b of G.beasts) beast(b, G.over === 'caught' && b === G.by ? 1 : Math.max(all, lit(b.x, b.y), b.state === 'stun' ? 0.7 : 0), t);
    you(G, t);
  }
  const clear = () => { c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, top.width, top.height); };
  return { ok: boot(), setup, waves, things, clear, get box() { return box; } };
})();
/* Lines for walls: a clean stroke in one colour channel, a soft halo in another */
function strokes(x, path) {
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (let w = 13; w > 2.5; w -= 0.75) { x.strokeStyle = `rgba(0,255,0,${(0.012 + 0.0065 * (13 - w)).toFixed(3)})`; x.lineWidth = w; x.stroke(path); }
  x.strokeStyle = '#f00'; x.lineWidth = 2.5; x.stroke(path);
}
