/* The picture: ice, water, shores, sky and the walker. It only reads the game (engine.js), it never changes it. The game's z runs forward, the screen's runs back */
import * as T from './three.js?v=2759d2f2';
import { TUNE } from './engine.js?v=89386b75';
import { U, MOON, shader } from './light.js?v=caab6268';
import { walker, hand, hut, logs, pine, LIT } from './models.js?v=ff25c14c';

const COLS = 13, ROWS = 44, TRI = 10, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
/* ---------- plates ---------- */
/* Each plate is a fan of wedges. Its state is in a small texture: (damage, time in state, where it was hit) and (place, turn, state) */
const ICE = shader(/* glsl */`uniform sampler2D uState; attribute vec4 wedge, info; varying vec3 vW; varying vec2 vP, vO; varying vec4 vI, vD;
void main(){
  ivec2 at = ivec2(int(info.w) % ${COLS}, int(info.w) / ${COLS} * 2); vec4 a = texelFetch(uState, at, 0), b = texelFetch(uState, at + ivec2(0, 1), 0);
  vI = info; vP = b.xy + position.xz; vec3 p = position; float t = a.y; vO = vP - a.zw; vD = vec4(a.x, t, b.z, b.w);
  if (b.w > 2.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float tx = sin(b.z * 5.) , tz = cos(b.z * 3.);
  if (b.w > .5 && b.w < 1.5) { float k = smoothstep(0., .42, t); p.y += (p.x * tx + p.z * tz) * .13 * k - k * .07 + sin(uT * 60. + b.z) * .012; }
  if (b.w > 1.5) { // broken up: the pieces drift, tip and go under
    vec2 away = b.xy + wedge.xy - a.zw; float k = 1. - exp(-t * 2.2), r = wedge.z;
    vec3 q = p - vec3(wedge.x, 0., wedge.y); q.xz *= .93 - k * .1; float s = sin(r * 40.) * .5 * k, c = cos(r * 23.) * .5 * k; q.y += q.x * s + q.z * c; float y = sin(k * 1.2 * (r - .5)), x = sqrt(1. - y * y); q.xz = mat2(x, y, -y, x) * q.xz;
    p = vec3(wedge.x, 0., wedge.y) + q; p.xz += normalize(away + .001) * k * (.1 + r * .3); p.y += -.1 - k * .03 + sin(uT * 2.2 + r * 30.) * .025 + .22 * exp(-t * 7.) * sin(t * 20. + r * 9.) - smoothstep(1. + r * 2.5, 4.5 + r * 3., t) * .6;
  }
  vW = vec3(b.x + p.x, p.y, -(b.y + p.z)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`, /* glsl */`
uniform vec4 uHand; uniform float uPress; varying vec3 vW; varying vec2 vP, vO; varying vec4 vI, vD;
float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float palm(vec2 p){ // a hand pressed flat against the underside
  float d = length(p * vec2(1., .9)) - .42; d = min(d, seg(p, vec2(0., -.3), vec2(.1, -1.7), .2));
  for (int i = 0; i < 4; i++) { float x = float(i) - 1.5; d = min(d, seg(p, vec2(x * .22, .25), vec2(x * .4, 1.02 - x * x * .09), .085)); }
  return min(d, seg(p, vec2(.3, -.1), vec2(.85, .35), .09));
}
void main(){
  float thick = vI.x, snow = vI.y, edge = vI.z, dmg = vD.x, top = step(.5, vI.w - floor(vI.w) + .5);
  vec3 v = normalize(cameraPosition - vW); bool side = vI.z < -.5;
  vec4 a = texture2D(uNoise, vP * .07), b = texture2D(uNoise, vP * .31), c = texture2D(uNoise, (vP - v.xz * .25) * .19), e = texture2D(uNoise, (vP - v.xz * .6) * .9);
  float k = clamp(thick + (a.r - .5) * .22, 0., 1.);
  vec3 deep = vec3(.002, .016, .026) + vec3(.004, .034, .044) * c.r, pale = mix(vec3(.26, .38, .47), vec3(.46, .58, .67), b.g);
  vec3 col = mix(deep, pale, smoothstep(.15, .85, k) * (.66 + .34 * a.g));
  col += vec3(.12, .2, .24) * c.b * (.3 + .6 * k) + vec3(.2, .3, .34) * e.a * (1. - k) * .55; // healed cracks and frozen bubbles, a little below the surface
  float s = sin(vD.z), co = cos(vD.z); vec2 uv = mat2(co, s, -s, co) * vO / 4.4 + .5; vec4 cr = texture2D(uCracks, uv), cs = texture2D(uCracks, uv + vec2(.006, .004));
  float grown = clamp(dmg, 0., 1.) * 1.06, line = cr.r * smoothstep(grown, grown - .07, cr.g), dark = cs.r * smoothstep(grown, grown - .07, cs.g);
  float rim = smoothstep(.1, .0, edge) * (.25 + .75 * smoothstep(.1, .9, dmg));
  if (uHand.w > .01) { vec2 q = vP - uHand.xy; float hs = sin(uHand.z), hc = cos(uHand.z); float d = palm(mat2(hc, hs, -hs, hc) * q * 1.05); float see = uHand.w * (1. - snow) * (1. - k * .3);
    col = mix(col, mix(vec3(.3, .46, .4), vec3(.04, .1, .1), step(.5, k)) * (.75 + b.g * .5), smoothstep(.16 * (1.6 - uPress), -.05, d) * see * (.35 + .65 * uPress)); }
  float sn = snow * smoothstep(.0, .22, edge + (b.g - .5) * .3);
  vec3 white = vec3(.5, .6, .7) * (.72 + .4 * a.g + .12 * b.g);
  col = mix(col, white, sn); line *= 1. - sn * .72 * smoothstep(1., .5, dmg); dark *= 1. - sn * .5; rim *= 1. - sn * .6;
  col *= 1. - dark * .55 - rim * .55;
  vec3 n = normalize(vec3((b.r - .5) * .22 * (1. - sn), 1., (b.g - .5) * .22 * (1. - sn)));
  float spec = pow(max(0., dot(n, normalize(MOON * vec3(1., 1., -1.) + v))), 70.) * (1. - sn) * (.1 + .16 * b.g), fres = pow(1. - max(0., dot(n, v)), 4.) * (1. - sn);
  vec3 g = glow(vW), lit = col * (MOONC * .5 + g * 1.5);
  lit += MOONC * spec * 1.3 + vec3(.05, .13, .15) * fres + line * (vec3(.42, .6, .7) + g * .9) * (1. + step(.5, vD.w) * .8);
  vec3 l = uLan - vW; lit += WARM * uLanI * pow(max(0., dot(n, normalize(normalize(l) + v))), 130.) * (1. - sn) * 1.1;
  lit += sn * e.a * (MOONC * .3 + g) * .6;
  if (side) lit = vec3(.16, .34, .42) * (MOONC * .7 + g) * (1. + vI.x);
  gl_FragColor = vec4(finish(haze(lit, vW)), 1.);
}`, { side: T.DoubleSide }, { uState: { value: null }, uHand: { value: new T.Vector4() }, uPress: { value: 0 } });

const WATER = shader('varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', /* glsl */`varying vec3 vW;
void main(){
  vec2 p = vW.xz; vec4 a = texture2D(uNoise, p * .13 + vec2(uT * .013, uT * .008)), b = texture2D(uNoise, p * .33 - vec2(uT * .02, uT * .011));
  vec3 n = normalize(vec3((a.r + b.g - 1.) * .9, 1., (a.g + b.r - 1.) * .9)), v = normalize(cameraPosition - vW);
  vec3 c = vec3(.002, .008, .013) + vec3(.02, .06, .075) * pow(1. - max(0., dot(n, v)), 3.);
  c += MOONC * pow(max(0., dot(n, normalize(MOON * vec3(1., 1., -1.) + v))), 90.) * .28 * smoothstep(.45, .7, a.g) + WARM * uLanI * pow(max(0., dot(n, normalize(normalize(uLan - vW) + v))), 60.) * .7;
  gl_FragColor = vec4(finish(haze(c, vW)), 1.);
}`);
/* ---------- shores and islands ---------- */
const SNOWY = /* glsl */`
varying vec3 vW, vN;
void main(){ vec4 a = texture2D(uNoise, vW.xz * .09), b = texture2D(uNoise, vW.xz * .4); vec3 n = normalize(vN + vec3(b.r - .5, 0., b.g - .5) * .35);
  vec3 c = vec3(.5, .6, .7) * (.75 + .3 * a.g + .15 * b.g), g = glow(vW); float up = max(0., dot(n, MOON * vec3(1., 1., -1.)));
  c *= MOONC * (.28 + .75 * up) + g; c += b.a * (MOONC * .12 + g * .4);
  gl_FragColor = vec4(finish(haze(c, vW)), 1.); }`;
const HILL = 'float shore(float z){ return 7.35 + .5 * sin(z * .33) + .35 * sin(z * .81 + 1.); } float bank(vec2 p){ float d = abs(p.x) - shore(p.y * sign(p.x)); return d < 0. ? d * .6 : 1.1 * (1. - exp(-d * .8)) + d * .16 + sin(p.y * .5 + p.x) * .22 * min(1., d * .4); }';
const BANK = shader(HILL + /* glsl */`varying vec3 vW, vN; uniform float uZ;
void main(){ vec3 p = position; p.z += uZ; float h = bank(p.xz), e = .2; vW = vec3(p.x, h, p.z); vN = normalize(vec3(h - bank(p.xz + vec2(e, 0.)), e, h - bank(p.xz + vec2(0., e)))); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, SNOWY, { side: T.DoubleSide }, { uZ: { value: 0 } });
const TREES = shader(HILL + /* glsl */`attribute vec3 tint; attribute vec4 spot; varying vec3 vW, vN, vC; uniform float uZ;
void main(){ vec3 p = position * spot.w; float z = mod(spot.y - uZ + 40., 52.) - 40. + uZ; p.x += sin(uT * .7 + spot.z * 9.) * .012 * p.y * p.y * .2; float c = cos(spot.z * 6.), s = sin(spot.z * 6.); p.xz = mat2(c, s, -s, c) * p.xz;
  float x = sign(spot.x) * (shore(z * sign(spot.x)) + abs(spot.x)); p += vec3(x, bank(vec2(x, z)) - .15, z); vW = p; vN = normal; vN.xz = mat2(c, s, -s, c) * vN.xz; vC = tint; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, LIT + 'varying vec3 vW, vN, vC; void main(){ gl_FragColor = vec4(finish(haze(light(vC, normalize(vN), vW, normalize(cameraPosition - vW)), vW)), 1.); }', {}, { uZ: BANK.uniforms.uZ });
const mound = (x, d, z) => { const k = 2.5 + 0.5 * Math.sin(x * 0.9 + z) + 0.25 * Math.sin(x * 2.3 + z * 2) - Math.abs(d); return k < 0 ? k * 0.35 : 0.5 * (1 - Math.exp(-k * 1.5)) + 0.05 * Math.sin(x * 1.7 + d * 2); };
const ISLE = shader('varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }', SNOWY);
const FLAME = shader(/* glsl */`varying vec2 vU; uniform vec3 uAt; uniform vec2 uSize; void main(){ vU = uv; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); gl_Position = projectionMatrix * viewMatrix * vec4(uAt + r * position.x * uSize.x + vec3(0., (position.y + .5) * uSize.y, 0.), 1.); }`, /* glsl */`varying vec2 vU;
void main(){ vec2 p = vec2(vU.x * 2. - 1., vU.y); float n = texture2D(uNoise, vec2(p.x * .12, p.y * .2 - uT * .55)).g - .5; p.x += n * p.y * 1.5; float w = (1. - p.y) * .62 * smoothstep(-.05, .2, p.y); float k = smoothstep(w, w * .15, abs(p.x)) * smoothstep(1., .6, p.y); gl_FragColor = vec4(mix(vec3(1., .22, .03), vec3(1., .85, .4), k * (1. - p.y)) * k * 1.4, 1.); }`, { ...additive });
const HALO = shader('varying vec2 vU; uniform vec2 uSize; void main(){ vU = uv; vec4 p = viewMatrix * vec4(uLan, 1.); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }', 'varying vec2 vU; uniform float uI; void main(){ float d = length(vU * 2. - 1.); gl_FragColor = vec4(WARM * pow(max(0., 1. - d), 2.6) * uI, 1.); }', { ...additive, depthTest: false });
/* ---------- sky and snowfall ---------- */
const SKY = shader('varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }', /* glsl */`varying vec3 vD;
void main(){
  vec3 d = normalize(vD); d.z = -d.z; float az = atan(d.x, d.z), h = d.y; vec3 c = mix(HAZE, vec3(.006, .016, .045), smoothstep(0., .45, h));
  float m = acos(clamp(dot(d, MOON), -1., 1.)); vec2 q = vec2(az - ${Math.atan2(MOON[0], MOON[2]).toFixed(3)}, h); float disc = smoothstep(.088, .083, m);
  float t = uT * .02, band = 0.; for (int i = 0; i < 2; i++) { float f = float(i), w = texture2D(uNoise, vec2(az * .16 + f * .37 + t * .1, t * .3 + f * .2)).r, y = .2 + f * .11 + (w - .5) * .5; float ray = .55 + .75 * texture2D(uNoise, vec2(az * 1.1 + w * .6, t + f * .5)).g; band += smoothstep(y - .015, y + .02, h) * exp(-(max(0., h - y)) * 7.) * ray * (.75 - f * .25); }
  c += mix(vec3(.02, .36, .24), vec3(.14, .1, .36), smoothstep(.15, .5, h)) * band * .8;
  vec4 s = texture2D(uNoise, vec2(az * 1.9, h * 2.1)); c += vec3(.7, .8, 1.) * smoothstep(.45, 1., s.a) * (.5 + .5 * sin(uT * 2. + s.r * 60.)) * smoothstep(.02, .2, h) * .8;
  c = mix(c, vec3(.86, .9, .82) * (.82 + .3 * texture2D(uNoise, q * 2.).r), disc); c += vec3(.28, .4, .5) * exp(-m * 7.) * .6;
  float peak = .035 + .1 * texture2D(uNoise, vec2(az * .21 + .3, .31)).r + .05 * texture2D(uNoise, vec2(az * .8, .7)).g; c = mix(c, mix(vec3(.025, .05, .08), HAZE, smoothstep(peak, 0., h)) + vec3(.06, .09, .12) * smoothstep(peak - .02, peak, h), smoothstep(peak + .004, peak - .004, h));
  c = mix(c, vec3(.085, .115, .145), uStorm * .93); gl_FragColor = vec4(finish(c), 1.);
}`, { side: T.DoubleSide, depthWrite: false });
const FLAKES = shader(/* glsl */`attribute vec4 drop; varying vec2 vU; varying vec3 vC; uniform float uMany;
void main(){ vU = uv * 2. - 1.; float sp = .5 + drop.w * .7 + uStorm * 2.; vec3 p = vec3(drop.x * 18., fract(drop.z - uT * sp * .13) * 7., drop.y * 18.); p.x += sin(uT * (.5 + drop.w) + drop.z * 40.) * .35 - uT * uStorm * 3.5; p.xz = mod(p.xz - uMe.xz + 9., 18.) - 9. + uMe.xz; p.z -= 3.;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = (.014 + .02 * drop.w) * step(drop.w * drop.x, uMany); vec3 k = MOONC * .35 + glow(p) * 1.2; vC = k; gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * position.x * (1. + uStorm * 2.5) + u * position.y) * s * 2., 1.); }`, 'varying vec2 vU; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * smoothstep(1., .2, length(vU)), 1.); }', additive, { uMany: { value: 0.35 } });
/* Chips of ice, splashes and puffs of snow: thrown once, then the graphics card does the falling */
const BITS = shader(/* glsl */`attribute vec4 from, go; varying vec3 vC; varying vec2 vU; void main(){ float t = uT - from.w, l = fract(go.w), sz = floor(go.w) * .01; vec3 p = from.xyz + go.xyz * t; p.y -= 4.6 * t * t; float a = uT * 7. + l * 40., c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * position.xy * sz * step(0., t) * step(t, 1.3) * smoothstep(1.3, .8, t);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); p += r * q.x + u * q.y; vU = uv * 2. - 1.; vC = vec3(.45, .6, .7) * (MOONC * .8 + glow(p)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, 'varying vec3 vC; varying vec2 vU; void main(){ if (abs(vU.x) + abs(vU.y) > 1.) discard; gl_FragColor = vec4(finish(vC), 1.); }', { side: T.DoubleSide });
const RING = shader('varying vec2 vU; void main(){ vU = uv * 2. - 1.; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; }', 'varying vec2 vU; uniform float uK; void main(){ float d = length(vU); float k = smoothstep(.09, 0., abs(d - uK)) * (1. - uK) + smoothstep(.05, 0., abs(d - uK * .6)) * (1. - uK) * .5; gl_FragColor = vec4(vec3(.5, .85, .8) * k, 1.); }', { ...additive, depthTest: false }, { uK: { value: 1 } });

export function View(canvas, calm) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, 0.1, 120), R = Math.random;
  const add = (geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const plane = new T.PlaneGeometry(1, 1), flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const inst = (base, attrs, n) => { const g = new T.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = n; return g; };

  add(new T.SphereGeometry(50, 32, 24), SKY, -5);
  const water = add(flat, WATER); water.scale.set(40, 1, 90);
  const side = (s) => { const g = new T.PlaneGeometry(13, 62, 16, 62).rotateX(-Math.PI / 2); g.translate(s * 13.2, 0, -16); return g; }; add(side(-1), BANK); add(side(1), BANK);
  const N = 84, spots = new Float32Array(N * 4); for (let i = 0; i < N; i++) spots.set([(i & 1 ? 1 : -1) * (1.1 + R() ** 1.3 * 7.5), i / N * 52, R(), 0.55 + R() * 0.6], i * 4); add(inst(pine(), { spot: new T.InstancedBufferAttribute(spots, 4) }, N), TREES);
  const drops = new Float32Array(260 * 4).map(R); add(inst(plane, { drop: new T.InstancedBufferAttribute(drops, 4) }, 260), FLAKES, 6);
  const MANY = 160, bf = new T.InstancedBufferAttribute(new Float32Array(MANY * 4).fill(-99), 4), bg = new T.InstancedBufferAttribute(new Float32Array(MANY * 4), 4); add(inst(plane, { from: bf, go: bg }, MANY), BITS, 3); let bit = 0;
  const throwBits = (x, z, n, up, out, size) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, k = R() * out; bf.array.set([x + Math.cos(a) * 0.25, 0.05, -z + Math.sin(a) * 0.25, U.uT.value], bit * 4); bg.array.set([Math.cos(a) * k, up * (0.4 + R() * 0.6), Math.sin(a) * k, Math.floor(size * (0.5 + R())) + R() * 0.99], bit * 4); bit = (bit + 1) % MANY; } bf.needsUpdate = bg.needsUpdate = true; };

  /* islands: two are ever in sight */
  const isles = [0, 1].map((k) => {
    const g = new T.Group(), geo = new T.PlaneGeometry(18, 7.6, 60, 30).rotateX(-Math.PI / 2), m = new T.Mesh(geo, ISLE), h = hut(), l = logs(); g.add(m, h, l); scene.add(g); m.frustumCulled = false;
    const fire = new T.Mesh(plane, new T.ShaderMaterial({ uniforms: { ...U, uAt: { value: new T.Vector3() }, uSize: { value: new T.Vector2(0.85, 1.25) } }, vertexShader: FLAME.vertexShader, fragmentShader: FLAME.fragmentShader, ...additive })); fire.frustumCulled = false; fire.renderOrder = 4; scene.add(fire);
    return { g, m, h, l, fire, z: null, at: U[k ? 'uFire2' : 'uFire'].value };
  });
  function setIsle(s, i) {
    if (s.z === i.z) return; s.z = i.z; const p = s.m.geometry.attributes.position, n = s.m.geometry.attributes.normal;
    for (let q = 0; q < p.count; q++) { const x = p.getX(q), d = -p.getZ(q), e = 0.1, h = mound(x, d, i.z); p.setY(q, h); const a = mound(x - e, d, i.z) - mound(x + e, d, i.z), b = mound(x, d + e, i.z) - mound(x, d - e, i.z), l = Math.hypot(a, 2 * e, b); n.setXYZ(q, a / l, 2 * e / l, b / l); }
    p.needsUpdate = n.needsUpdate = true; s.g.position.z = -i.z;
    const w = i.n % 2 ? 1 : -1, hx = w * 3.6, fx = w * 1.5; s.h.position.set(hx, mound(hx, 0.5, i.z) - 0.1, -0.5); s.h.rotation.y = -w * 0.45; s.l.position.set(fx, mound(fx, 0.2, i.z) - 0.02, -0.2); s.at.set(fx, 1, -i.z - 0.2); s.fire.material.uniforms.uAt.value.set(fx, mound(fx, 0.2, i.z) + 0.12, -i.z - 0.2);
  }
  /* the ice: one mesh for each row, used again further on */
  const state = new Float32Array(COLS * ROWS * 2 * 4), tex = new T.DataTexture(state, COLS, ROWS * 2, T.RGBAFormat, 1015); tex.needsUpdate = true; ICE.uniforms.uState.value = tex;
  const V = COLS * TRI * 9, spare = [], used = new Map();
  for (let i = 0; i < ROWS; i++) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('wedge', new T.Float32BufferAttribute(new Float32Array(V * 4), 4)); g.setAttribute('info', new T.Float32BufferAttribute(new Float32Array(V * 4), 4)); const m = add(g, ICE, 1); m.visible = false; m.block = i; spare.push(m); }
  function laid(j, row) {
    const m = spare.pop(); if (!m) return; used.set(j, m); m.visible = true;
    const P = m.geometry.attributes.position, W = m.geometry.attributes.wedge, I = m.geometry.attributes.info; let n = 0; P.array.fill(0);
    row.forEach((p, c) => {
      const id = m.block * COLS + c, L = p.poly.length, ox = (R() - 0.5) * 0.35, oz = (R() - 0.5) * 0.35; p.spin = R() * 6.28; let r = R();
      const put = (x, y, z, w, e) => { P.array.set([x, y, z], n * 3); W.array.set(w, n * 4); I.array.set([p.thick, p.state === 'land' ? 1 : p.snow, e, id], n * 4); n++; }, deep = -0.07 - p.thick * 0.16;
      for (let q = 0; q < Math.min(L, TRI); q++) {
        const a = p.poly[q], b = p.poly[(q + 1) % L], ax = a.x - p.x, az = a.z - p.z, bx = b.x - p.x, bz = b.z - p.z; r = R();
        const w = [(ax + bx + ox) / 3, (az + bz + oz) / 3, r, 0], lift = p.snow ? 0.045 : 0;
        put(ox, lift, oz, w, 1); put(ax, 0, az, w, 0); put(bx, 0, bz, w, 0);
        put(ax, 0, az, w, -1); put(ax, deep, az, w, -1); put(bx, deep, bz, w, -1); put(ax, 0, az, w, -1); put(bx, deep, bz, w, -1); put(bx, 0, bz, w, -1);
      }
    });
    m.geometry.setDrawRange(0, n); P.needsUpdate = W.needsUpdate = I.needsUpdate = true;
  }
  function plates(g) {
    for (const [j, m] of used) if (g.rows.get(j)?.[0].mesh !== m) { m.visible = false; spare.push(m); used.delete(j); }
    for (const [j, row] of g.rows) {
      if (!row[0].mesh) { laid(j, row); row[0].mesh = used.get(j); }
      const m = row[0].mesh; if (!m) continue;
      row.forEach((p, c) => { const a = (m.block * 2 * COLS + c) * 4, b = a + COLS * 4, s = p.state === 'ok' ? 0 : p.state === 'give' ? 1 : p.state === 'land' ? 0 : p.hp && p.dmg >= p.hp || p.ox !== p.x ? 2 : 3; state[a] = p.hp ? p.dmg / p.hp : 0; state[a + 1] = p.t; state[a + 2] = p.ox; state[a + 3] = p.oz; state[b] = p.x; state[b + 1] = p.z; state[b + 2] = p.spin; state[b + 3] = s; });
    }
    g.fresh.length = g.dropped.length = 0; tex.needsUpdate = true;
  }
  /* people and things */
  const me = walker(); scene.add(me); const claw = hand(); claw.visible = false; scene.add(claw);
  const halo = add(plane, HALO, 5); Object.assign(HALO.uniforms, { uSize: { value: new T.Vector2(2.6, 2.6) }, uI: { value: 0.5 } });
  const rings = [0, 1, 2].map(() => { const m = add(flat, new T.ShaderMaterial({ vertexShader: RING.vertexShader, fragmentShader: RING.fragmentShader, uniforms: { ...U, uK: { value: 1 } }, ...additive }), 4); m.visible = false; m.scale.set(4.6, 1, 4.6); return m; }); let ring = 0;
  const look = { x: 0, z: 0, low: 0, shake: 0, storm: 0 }; let tall = true;
  const self = {
    ratio: 1, programs: 0,
    size() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; self.ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * sharp;
      gl.setPixelRatio(self.ratio); gl.setSize(w, h, false); cam.aspect = w / h; tall = w / h < 0.9; cam.fov = tall ? 62 : 46; cam.updateProjectionMatrix();
    },
    pace(ms) { slow = slow * 0.95 + ms * 0.05; if (slow > 24 && sharp > 0.55 && ++waits > 90) { sharp *= 0.84; waits = 0; self.size(); } else if (slow < 20) waits = 0; },
    shake(v) { if (!calm) look.shake = Math.max(look.shake, v); },
    bits: throwBits,
    knock(x, z, snow) { const m = rings[ring = (ring + 1) % 3]; m.visible = true; m.position.set(x, 0.06, -z); m.material.uniforms.uK.value = 0.05; if (snow) throwBits(x, z, 14, 2, 1.6, 5); else throwBits(x, z, 6, 1.4, 1.2, 4); },
    at(x, z, y = 0) { const v = new T.Vector3(x, y, -z).project(cam); return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight]; },
    draw(g, dt, o = {}) {
      U.uT.value += dt; const t = U.uT.value, snap = o.snap, k = snap ? 1 : 1 - Math.exp(-dt * 5);
      plates(g);
      const near = g.islands.filter((i) => i.z > g.z - 14).slice(0, 2); near.forEach((i) => setIsle(isles[i.n % 2], i));
      /* the walker */
      const v = Math.hypot(g.vx, g.vz), sw = Math.sin(g.stride * Math.PI), amp = clamp(v / 2, 0, 1.45), i0 = near[0], hm = Math.max(...near.map((i) => Math.abs(g.z - i.z) < 4 ? mound(g.x, g.z - i.z, i.z) : 0), 0), run = v > 2.6;
      let y = hm + Math.abs(Math.cos(g.stride * Math.PI)) * 0.045 * amp, lean = run ? 0.28 : 0.07, arms = 0; me.visible = true;
      if (g.down || g.over) { // in the water, holding on to the edge; or not
        const q = g.over ? clamp(g.t - (self.sunk ??= g.t), 0, 9) : TUNE.haul - g.down; y = g.over ? -0.95 - q * 0.75 + Math.exp(-q * 3) * Math.sin(q * 9) * 0.25 : mix(-1.05, -0.45, ease(clamp(q / TUNE.haul, 0, 1))) + Math.sin(q * 9) * 0.06; arms = g.over ? Math.max(0, 2.9 - q * 0.4) : 1.9 + Math.sin(q * 11) * 0.35; lean = g.over ? 0 : 0.45; if (q > 2.6 && g.over) me.visible = false;
      } else self.sunk = undefined;
      me.position.set(g.x, y, -g.z); me.rotation.set(-lean, -g.face, 0, 'YXZ');
      if (g.down && g.to) { const q = ease(clamp(1 - g.down / TUNE.haul, 0, 1)); me.position.x = mix(g.x, g.to.x, q * q); me.position.z = -mix(g.z, g.to.z, q * q); me.position.y = mix(-1.05, 0, q * q); }
      const give = g.on?.state === 'give' && !g.down ? 1 : 0;
      me.legs[0].rotation.x = sw * 0.6 * amp; me.legs[1].rotation.x = -sw * 0.6 * amp; me.arms[0].rotation.x = arms || -sw * 0.5 * amp; me.arms[0].rotation.z = -0.16 - give * 1.3; me.arms[1].rotation.x = arms || 0.75 + sw * 0.16 * amp; me.arms[1].rotation.z = 0.2 + give * 0.9; me.head.rotation.y = g.hand && !g.hand.up ? 0.5 * Math.sin(t * 5) : 0; me.body.rotation.y = sw * 0.07 * amp;
      me.body.scale.setScalar(1 + (v < 0.3 ? Math.sin(t * 2.4) * 0.012 : 0));
      me.updateMatrixWorld(); U.uLan.value.set(0, -0.68, 0).applyMatrix4(me.arms[1].matrixWorld);
      const fl = 0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3), under = U.uLan.value.y < -0.1; U.uLanI.value = mix(U.uLanI.value, (g.over || under ? 0.05 : g.wet ? 0.55 : 1) * fl, snap ? 1 : Math.min(1, dt * 7)); HALO.uniforms.uI.value = 0.62 * U.uLanI.value;
      U.uMe.value.set(g.x, 0, -g.z); look.storm = mix(look.storm, o.plain ? 0 : g.stage >= TUNE.storm && g.stage % 2 ? 1 : 0, snap ? 1 : 1 - Math.exp(-dt * 0.4)); U.uStorm.value = look.storm * (0.72 + 0.16 * Math.sin(t * 0.5)); FLAKES.uniforms.uMany.value = 0.3 + look.storm * 0.7;
      /* the hand */
      const h = g.hand, H = ICE.uniforms.uHand.value; claw.visible = false;
      if (h) {
        const beat = h.knocks ? h.t - TUNE.knockAt[h.knocks - 1] : 1; H.set(h.x, h.z, h.turn, h.up ? 0 : clamp(h.t * 3 + 0.3, 0, 1)); ICE.uniforms.uPress.value = h.up ? 0 : 0.35 + 0.65 * Math.exp(-beat * 5) + clamp((h.t - 1.4) * 2, 0, 0.6);
        if (h.up) { const q = h.t - TUNE.smash, up = q < 0.16 ? ease(q / 0.16) : q < 1 ? 1 : 1 - ease(clamp((q - 1) / 0.85, 0, 1)), grip = clamp((q - 0.22) * 4, 0, 1); claw.visible = true; claw.position.set(h.x, mix(-2.4, 1.05, up), -h.z); claw.rotation.set(-0.25 * grip, h.turn, Math.sin(q * 7) * 0.06); claw.scale.setScalar(1.25); for (const f of claw.fingers) { f.low.rotation.x = 0.5 - grip * 1.45; f.tip.rotation.x = 0.1 - grip * 1.25; } }
      } else H.w = 0;
      for (const m of rings) if (m.visible) { const u = m.material.uniforms.uK; u.value += dt * 1.5; if (u.value > 1) m.visible = false; }
      /* the camera */
      const tx = me.position.x * (tall ? 0.8 : 0.55), tz = -me.position.z; if (snap) { look.x = tx; look.z = tz; } look.x = mix(look.x, tx, k); look.z = mix(look.z, tz, snap ? 1 : 1 - Math.exp(-dt * 7)); look.low = mix(look.low, o.low || 0, snap ? 1 : 1 - Math.exp(-dt * 1.6)); look.shake = Math.max(0, look.shake - dt * 1.4);
      const L = ease(look.low), b = tall ? 6.9 : 7, hi = tall ? 7 : 5.6, ah = tall ? 5.6 : 4.8, s = look.shake ** 2 * 0.3, jx = Math.sin(t * 61) * s, jy = Math.sin(t * 73) * s;
      cam.position.set(mix(look.x, look.x + (tall ? 0.5 : 1.3), L) + jx, mix(hi, 1.75, L) + jy, -look.z + mix(b, tall ? 5.4 : 4.6, L)); cam.lookAt(mix(look.x, look.x + (tall ? 0.25 : -1.1), L) + jx, mix(0, tall ? 2.35 : 1.45, L), -look.z - mix(ah, 3, L));
      water.position.set(0, -0.13, -g.z - 20); BANK.uniforms.uZ.value = -Math.round(g.z);
      gl.render(scene, cam); self.programs = gl.info.programs.length; self.calls = gl.info.render.calls; self.tris = gl.info.render.triangles;
    },
    warm() { claw.visible = true; for (const m of rings) m.visible = true; gl.compile(scene, cam); for (const m of rings) m.visible = false; },
  };
  let slow = 16, sharp = 1, waits = 0;
  return self;
}
