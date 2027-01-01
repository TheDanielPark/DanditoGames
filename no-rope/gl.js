/* A tiny painter for WebGL: soft round shapes, flat shapes and the canyon walls, in meters */
const VS = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec2 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;layout(location=4) in vec2 e;uniform vec4 cam;out vec2 uv;out vec4 col;flat out vec4 p;flat out vec2 q;
void main(){uv=b;col=c;p=d;q=e;gl_Position=vec4((a-cam.xy)*cam.zw,0.,1.);}`;
/* kinds: 0 flat, 1 a limb with two round ends, 2 a glow, 3 a ring that empties. Colors with no alpha are added as light */
const FS = `#version 300 es
precision highp float;in vec2 uv;in vec4 col;flat in vec4 p;flat in vec2 q;uniform vec3 rim;out vec4 o;
void main(){if(p.x<.5){o=col;return;}
if(p.x<1.5){float x=clamp(uv.x,0.,p.y),r=mix(p.z,p.w,p.y>0.?x/p.y:0.);vec2 n=(uv-vec2(x,0.))/r;float l=length(n),f=max(fwidth(l),1e-4),a=clamp((1.-l)/f+.5,0.,1.);float s=dot(n,q);vec3 k=col.rgb*(1.+.3*clamp(s,-1.,1.))+rim*col.a*smoothstep(.45,1.,l)*max(s,0.)*.55;o=vec4(min(k,vec3(1.)),col.a)*a;return;}
if(p.x<2.5){float g=max(0.,1.-length(uv));o=col*g*g;return;}
float l=length(uv),f=fwidth(l),a=clamp((1.-l)/f+.5,0.,1.)*clamp((l-p.y)/f+.5,0.,1.),t=atan(uv.x,uv.y)/6.2831853;if(t<0.)t+=1.;o=col*a*(t<p.z?1.:p.w);}`;
const WV = `#version 300 es
layout(location=0) in vec2 a;uniform vec4 cam,box,tx;out vec2 uv;out float h;void main(){vec2 w=box.xy+a*box.zw;uv=tx.xy+a*tx.zw;vec2 s=(w-cam.xy)*cam.zw;h=s.y*.5+.5;gl_Position=vec4(s,0.,1.);}`;
const WF = `#version 300 es
precision highp float;in vec2 uv;in float h;uniform sampler2D t;uniform vec3 lo,hi,rim,fog;uniform float mist;out vec4 o;
void main(){vec3 m=texture(t,uv).rgb;float a=smoothstep(.3,.7,m.b);vec3 c=mix(lo,hi,m.r)*(1.-.5*smoothstep(.35,1.1,uv.x))+rim*m.g*.85;c=mix(c,lo*.55,smoothstep(.8,.99,uv.x)*(1.-mist));c=mix(c,fog,clamp(mist+(1.-mist)*.38*smoothstep(.32,-.1,h),0.,1.));o=vec4(c,1.)*a;}`;
const SF = `#version 300 es
precision highp float;in vec2 uv;in float h;uniform vec3 top,mid,low,sun;uniform vec4 s;uniform vec2 asp;uniform float star,time;out vec4 o;
float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 c=mix(low,mid,smoothstep(.08,.5,h));c=mix(c,top,smoothstep(.45,1.05,h));vec2 d=(vec2(uv.x,h)-s.xy)*asp;float r=length(d);c+=sun*(.42*exp(-r*3.2)+.3*exp(-r*9.));
float cl=N(vec2(uv.x*asp.x*2.2+time*.012,h*7.))*.65+N(vec2(uv.x*asp.x*5.+time*.02,h*16.))*.35;c=mix(c,mix(low,sun,.35),smoothstep(.55,.85,cl)*.3*(1.-star*.6));
c=mix(c,mix(vec3(1.),sun,.25),smoothstep(s.z+.0025,s.z-.0025,r));
if(star>0.){vec2 g=vec2(uv.x*asp.x,h)*26.;vec2 i=floor(g);float q=H(i);vec2 e=fract(g)-.5-(vec2(H(i+7.),H(i+3.))-.5)*.7;c+=star*step(.72,q)*smoothstep(.09*q,0.,length(e))*(.65+.35*sin(time*2.+q*90.))*smoothstep(.15,.6,h);c+=star*s.w*vec3(.15,.75,.55)*exp(-abs(h-.72-.09*sin(uv.x*5.+time*.15)-.04*sin(uv.x*13.-time*.2))*11.)*.5;}
o=vec4(c,1.);}`;

export function Painter(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', depth: false, stencil: false });
  const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const S = make(VS, FS), Wl = make(WV, WF), Sk = make(WV, SF), N = 14, MAX = 24000, A = new Float32Array(MAX * N); let n = 0, calls = 0, cam = [0, 0, 1, 1], rim = [1, 1, 1];
  const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, A.byteLength, gl.DYNAMIC_DRAW); [[2, 0], [2, 2], [4, 4], [4, 8], [2, 12]].forEach(([c, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, N * 4, o * 4); });
  const qv = gl.createVertexArray(), qb = gl.createBuffer(); gl.bindVertexArray(qv); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const V = (x, y, u, v, c, a, t, p1, p2, p3, q0, q1) => { let i = n++ * N; const k = a < 0 ? -a : a; A[i++] = x; A[i++] = y; A[i++] = u; A[i++] = v; A[i++] = c[0] * k; A[i++] = c[1] * k; A[i++] = c[2] * k; A[i++] = a < 0 ? 0 : a; A[i++] = t; A[i++] = p1; A[i++] = p2; A[i++] = p3; A[i++] = q0; A[i] = q1; };
  function flush() { if (!n) return; gl.useProgram(S.p); gl.uniform4fv(S.u.cam, cam); gl.uniform3fv(S.u.rim, rim); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * N); gl.drawArrays(gl.TRIANGLES, 0, n); n = 0; calls++; }
  const room = (k) => { if (n + k > MAX) flush(); }, LX = -0.5, LY = 0.87;
  const P = {
    gl, flush, get calls() { return calls; },
    begin(c, r, w, h) { cam = c; rim = r; calls = 0; gl.viewport(0, 0, w, h); },
    /* negative alpha adds light instead of covering */
    limb(x0, y0, x1, y1, r0, r1, c, a = 1) { room(6); let dx = x1 - x0, dy = y1 - y0; const L = Math.hypot(dx, dy); if (L > 1e-5) { dx /= L; dy /= L; } else { dx = 1; dy = 0; } const R = Math.max(r0, r1) * 1.06 + 0.01, q0 = LX * dx + LY * dy, q1 = -LX * dy + LY * dx, w = (u, v) => V(x0 + dx * u - dy * v, y0 + dy * u + dx * v, u, v, c, a, 1, L, r0, r1, q0, q1); w(-R, -R); w(L + R, -R); w(-R, R); w(-R, R); w(L + R, -R); w(L + R, R); },
    ball(x, y, r, c, a = 1) { P.limb(x, y, x, y, r, r, c, a); },
    glow(x, y, r, c, a = -1, ry = r) { room(6); const w = (u, v) => V(x + u * r, y + v * ry, u, v, c, a, 2, 0, 0, 0, 0, 0); w(-1, -1); w(1, -1); w(-1, 1); w(-1, 1); w(1, -1); w(1, 1); },
    ring(x, y, r, thick, c, a = 1, part = 1, rest = 0) { room(6); const w = (u, v) => V(x + u * r, y + v * r, u, v, c, a, 3, 1 - thick / r, part, rest, 0, 0); w(-1, -1); w(1, -1); w(-1, 1); w(-1, 1); w(1, -1); w(1, 1); },
    tri(x0, y0, x1, y1, x2, y2, c0, c1 = c0, c2 = c0, a0 = 1, a1 = a0, a2 = a0) { room(3); V(x0, y0, 0, 0, c0, a0, 0, 0, 0, 0, 0, 0); V(x1, y1, 0, 0, c1, a1, 0, 0, 0, 0, 0, 0); V(x2, y2, 0, 0, c2, a2, 0, 0, 0, 0, 0, 0); },
    /* a shape with corners, moved, turned and scaled; lit from above */
    poly(pts, x, y, rot, sx, sy, c, c2 = c, a = 1) { const C = Math.cos(rot), D = Math.sin(rot), T = (i) => { const u = pts[i * 2] * sx, v = pts[i * 2 + 1] * sy; return [x + u * C - v * D, y + u * D + v * C, pts[i * 2 + 1] > 0 ? c2 : c]; }; const o = T(0); let p = T(1); for (let i = 2; i < pts.length / 2; i++) { const q = T(i); P.tri(o[0], o[1], p[0], p[1], q[0], q[1], o[2], p[2], q[2], a); p = q; } },
    texture(cv) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); return t; },
    wall(t, c, box, tx, o) { flush(); gl.useProgram(Wl.p); gl.bindVertexArray(qv); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform4fv(Wl.u.cam, c); gl.uniform4fv(Wl.u.box, box); gl.uniform4fv(Wl.u.tx, tx); gl.uniform3fv(Wl.u.lo, o.lo); gl.uniform3fv(Wl.u.hi, o.hi); gl.uniform3fv(Wl.u.rim, o.rim); gl.uniform3fv(Wl.u.fog, o.fog); gl.uniform1f(Wl.u.mist, o.mist); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; },
    sky(o, asp, time) { flush(); gl.useProgram(Sk.p); gl.bindVertexArray(qv); gl.uniform4f(Sk.u.cam, 0, 0, 1, 1); gl.uniform4f(Sk.u.box, -1, -1, 2, 2); gl.uniform4f(Sk.u.tx, 0, 0, 1, 1); gl.uniform3fv(Sk.u.top, o.top); gl.uniform3fv(Sk.u.mid, o.mid); gl.uniform3fv(Sk.u.low, o.low); gl.uniform3fv(Sk.u.sun, o.sun); gl.uniform4f(Sk.u.s, o.sx, o.sy, o.sr, o.aurora); gl.uniform2f(Sk.u.asp, asp, 1); gl.uniform1f(Sk.u.star, o.star); gl.uniform1f(Sk.u.time, time); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); calls++; },
  };
  return P;
}
