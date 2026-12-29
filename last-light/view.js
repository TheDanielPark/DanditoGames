/* The picture: sea, storm, beam, ships and the thing. It only reads the game (engine.js), it never changes it. */
import * as T from './three.js?v=2759d2f2';
import { TUNE, lens, onScreen, wrap } from './engine.js?v=a7535356';
import { U, LAMP, shader, wave } from './light.js?v=31a408cc';
import { MODELS, PROP, GHOST, LANTERN } from './models.js?v=41ac408a';

const mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FLAT = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const FLAT_V = 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv * 2. - 1.; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const clear = { transparent: true, depthWrite: false }, bright = { ...clear, blending: T.AdditiveBlending };

/* ---------- the sea ---------- */
const SEA = shader(/* glsl */`varying vec3 vW; varying float vH;
void main(){ vec3 p = position; vH = wave(p.xz); p.y += vH * smoothstep(60., 20., length(p.xz)); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, /* glsl */`
varying vec3 vW; varying float vH;
void main(){
  vec2 p = vW.xz; float r = length(p), t = uT;
  vec4 a = texture2D(uNoise, p * .11 + vec2(t * .012, -t * .02)), b = texture2D(uNoise, p * .27 + vec2(-t * .03, t * .014)), c = texture2D(uNoise, p * .05 + vec2(t * .006, t * .009));
  vec2 s = (a.rg - .5) * 1.5 + (b.rg - .5) * 1.1 + (c.rg - .5) * 1.1;
  float e = .25; s += vec2(wave(p + vec2(e, 0.)) - vH, wave(p + vec2(0., e)) - vH) / e * .9;
  vec3 n = normalize(vec3(-s.x, 1., -s.y)), v = normalize(cameraPosition - vW);
  float far = smoothstep(18., 48., r);
  float fres = .03 + .97 * pow(1. - max(0., dot(n, v)), 5.);
  vec3 deep = mix(vec3(.004, .016, .021), vec3(.012, .05, .056), clamp(vH * 2.6 + .45 + (c.a - .5), 0., 1.));
  vec3 col = deep * (.62 + uDawn * 3.4) + sky() * fres * .8;
  vec3 m = normalize(vec3(-.42, .62, -.66)); // the moon behind the clouds, the sun at dawn
  col += mix(vec3(.12, .17, .2), vec3(.62, .36, .2), uDawn) * pow(max(0., dot(n, normalize(m + v))), 45.) * (.2 + uDawn * .5 + uFlash * 3.);
  col += vec3(.1, .15, .19) * uFlash * (.3 + n.x * .6 + vH);
  vec4 f = texture2D(uNoise, p * .19 + vec2(t * .01, -t * .017) + (a.rg - .5) * .12);
  float crest = smoothstep(.5, .86, f.b * .8 + a.b * .25 + vH * 1.1 - .02) * smoothstep(-.02, .15, vH), lace = smoothstep(.5, .8, f.b) * .1;
  float foam = crest + lace;
  col += foam * sky() * .6;
  float w = beam(p);
  if (w > .003) {
    float k = w * shade(p); vec3 l = normalize(vec3(0., ${LAMP.toFixed(2)}, 0.) - vW);
    float face = clamp(dot(n, normalize(l + vec3(0., .25, 0.))), 0., 1.);
    col += k * (vec3(.1, .235, .205) * (.12 + 1.55 * face * face) + deep * 5.);
    col += k * WARM * (foam * .75 + .9 * pow(max(0., dot(n, normalize(l + v))), 44.));
  }
  vec3 haze = mix(vec3(.022, .034, .042) + vec3(.2, .25, .32) * uFlash, vec3(.6, .38, .3), uDawn);
  col = mix(col, haze, far);
  gl_FragColor = vec4(finish(col), 1.);
}`);
/* ---------- rain, fog and the shaft of light ---------- */
/* thin sheets of light from the lamp down to the sea, each reaching farther out than the last: position is (side -1..1, how far down 0..1, reach) */
const SHAFT = shader(/* glsl */`varying vec3 vW, vS; uniform vec3 uFrom;
void main(){ float a = uAim + position.x * W * 1.12; vec3 p = mix(uFrom, vec3(sin(a) * position.z, .05, -cos(a) * position.z), position.y); vW = p; vS = position; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, /* glsl */`
varying vec3 vW, vS;
void main(){
  float d = vS.y * vS.z, dust = texture2D(uNoise, vW.xz * .09 + vec2(uT * .05, -uT * .03)).a * .8 + texture2D(uNoise, vW.xz * .3 + uT * .06).b * .35;
  float k = pow(max(0., 1. - vS.x * vS.x), 1.3) * (.024 + .22 / (1. + d * .7)) * smoothstep(1., .55, vS.y) * (.45 + dust) * uLamp * (1. - uDawn * .8) * (1. + uFog * .7);
  gl_FragColor = vec4(WARM * k, 1.);
}`, { ...bright, side: T.DoubleSide }, { uFrom: { value: new T.Vector3(...LANTERN) } });
const RAIN = shader(/* glsl */`attribute vec4 drop; varying float vA; uniform vec3 uMid; uniform float uWet;
void main(){
  float fall = fract(drop.z - uT * (1.1 + drop.w * .5)); vec3 p = vec3((drop.x - .5) * 26., fall * 9., (drop.y - .5) * 26.);
  p.xz = mod(p.xz - uMid.xz + 13., 26.) - 13. + uMid.xz; p += vec3(-.09, .5, .05) * position.y * (.7 + drop.w * .6); p.x -= fall * 1.6;
  float b = beam(p.xz) * smoothstep(5.5, 1., p.y + length(p.xz) * .12);
  vA = (.05 + b * .5 + uFlash * .25) * uWet * (1. - uDawn);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`, 'varying float vA; void main(){ gl_FragColor = vec4(mix(vec3(.6, .75, .8), WARM, .6) * vA, 1.); }', bright, { uMid: { value: new T.Vector3() }, uWet: { value: 1 } });
const FOG = shader(FLAT_V, /* glsl */`varying vec2 vU; varying vec3 vW;
void main(){
  vec2 p = vW.xz; float a = texture2D(uNoise, p * .035 + vec2(uT * .006, uT * .003)).a, b = texture2D(uNoise, p * .09 - vec2(uT * .009, 0.)).a, w = beam(p);
  float k = smoothstep(.3, .75, a * .65 + b * .4) * smoothstep(1.8, 4.2, length(p)) * smoothstep(26., 14., length(p));
  vec3 c = vec3(.075, .1, .11) + vec3(.3, .36, .42) * uFlash + WARM * w * .13 + vec3(.5, .34, .28) * uDawn;
  gl_FragColor = vec4(finish(c), k * uFog * (.86 - .62 * min(1., w)));
}`, clear);
const SKY = shader('varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', /* glsl */`varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float up = max(0., d.y); vec2 q = d.xz / (up + .16);
  float c = texture2D(uNoise, q * .06 + uT * .0022).a * .6 + texture2D(uNoise, q * .15 - uT * .003).a * .4;
  vec3 col = mix(vec3(.022, .034, .042), vec3(.008, .013, .02), smoothstep(0., .5, up));
  col += vec3(.07, .09, .1) * smoothstep(.42, .72, c) * smoothstep(0., .16, up);
  vec3 m = normalize(vec3(-.36, .33, -.87)); float moon = max(0., dot(d, m));
  col += vec3(.5, .55, .5) * (smoothstep(.99935, .9996, moon) * .9 + pow(moon, 60.) * .16 + pow(moon, 900.) * .35) * (1. - smoothstep(.45, .74, c) * .8);
  col += vec3(.5, .6, .8) * uFlash * (.25 + smoothstep(.4, .7, c));
  col = mix(col, mix(vec3(.62, .38, .29), vec3(.12, .2, .26), smoothstep(0., .5, up)) + .12 * c, uDawn);
  gl_FragColor = vec4(finish(col), 1.);
}`, { side: T.BackSide, depthWrite: false });

/* ---------- what lies on the water ---------- */
const FOAM = shader(FLAT_V, /* glsl */`varying vec2 vU; varying vec3 vW; uniform float uSize, uSeed, uPower;
void main(){ // white water around something round
  float r = length(vU), a = atan(vU.y, vU.x), g = texture2D(uNoise, vec2(a * .4775 + uSeed, r * .35 - uT * .035)).b, s = .5 + .5 * sin(uT * 1.1 + uSeed * 7. + a * 2.);
  float e = (r - uSize) / (.95 - uSize), g2 = texture2D(uNoise, vW.xz * .8 + uT * .02).b;
  float k = smoothstep(.12 + s * .1, 0., abs(e - .12 - s * .12)) * .75 + smoothstep(1., .1, e) * smoothstep(.42 + e * .22, .62 + e * .22, g * .45 + g2 * .55) * .8; k *= smoothstep(1., .75, r);
  vec3 c = sky() * 1.9 + WARM * beam(vW.xz) * .8;
  gl_FragColor = vec4(finish(c), k * uPower);
}`, clear, { uSize: { value: 0.5 }, uSeed: { value: 0 }, uPower: { value: 1 } });
const WAKE = shader(FLAT_V, /* glsl */`varying vec2 vU; varying vec3 vW; uniform float uGo;
void main(){ // the bow is at vU.y = 1
  float d = (1. - vU.y) * .5, edge = abs(vU.x) - d * .85, g = texture2D(uNoise, vW.xz * .7).b;
  float k = (smoothstep(.13, 0., abs(edge)) + .45 * smoothstep(.22, 0., abs(vU.x)) * step(.4, d)) * smoothstep(1., .25, d) * smoothstep(0., .06, d) * smoothstep(.25, .6, g);
  gl_FragColor = vec4(finish(sky() * 1.4 + WARM * beam(vW.xz) * .7), k * uGo);
}`, clear, { uGo: { value: 1 } });
const RING = shader(FLAT_V, /* glsl */`varying vec2 vU; uniform float uKnow, uLearn, uDanger, uShow;
void main(){ // gold: how long it still knows the way. red dashes: it is lost
  float r = length(vU), px = fwidth(r) * 1.2, a = atan(vU.x, vU.y) / 6.2831853; a = a < 0. ? a + 1. : a;
  float band = smoothstep(.98, .98 - px, r) * smoothstep(.83 - px, .83, r); vec3 c; float k;
  if (uKnow > 0.) { c = mix(vec3(1., .5, .2), vec3(1., .83, .4), smoothstep(.15, .45, uKnow)); k = a < uKnow ? 1. : .16; }
  else { float beat = .5 + .5 * sin(uT * (5. + uDanger * 9.)); c = mix(vec3(1., .24, .16), vec3(1., .5, .4), beat * .4); k = step(.4, fract(a * 14.)) * (.55 + .45 * beat) + .12; if (a < uLearn) { c = vec3(1.); k = 1.; } }
  gl_FragColor = vec4(c, band * k * uShow);
}`, { ...clear, depthTest: false }, { uKnow: { value: 0 }, uLearn: { value: 0 }, uDanger: { value: 0 }, uShow: { value: 1 } });
const GLOW = shader(/* glsl */`varying vec2 vU; uniform float uBig; void main(){ vU = uv * 2. - 1.; vec4 c = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uBig; gl_Position = projectionMatrix * c; }`,
  'varying vec2 vU; uniform vec3 uTint; uniform float uHot; void main(){ float r = length(vU); gl_FragColor = vec4(uTint * uHot * (pow(max(0., 1. - r), 3.) + .8 * smoothstep(.16, .04, r)), 1.); }', bright, { uBig: { value: 1 }, uTint: { value: new T.Color(1, 0.75, 0.4) }, uHot: { value: 1 } });
const TAG = shader(/* glsl */`varying vec2 vU; uniform float uBig; void main(){ vU = uv; vec4 c = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(2., 1.) * uBig; gl_Position = projectionMatrix * c; }`,
  'varying vec2 vU; uniform sampler2D uPic; uniform float uShow; void main(){ vec4 c = texture2D(uPic, vU); gl_FragColor = vec4(c.rgb, c.a * uShow); }', { ...clear, depthTest: false }, { uBig: { value: 0.5 }, uPic: { value: null }, uShow: { value: 1 } });

/* ---------- the thing ---------- */
const BODY = shader(FLAT_V, /* glsl */`varying vec2 vU; varying vec3 vW; uniform float uUp, uSeen, uBite, uSeed; uniform vec2 uLook;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
void main(){ // seen from above, its head toward vU.y = 1
  vec2 p = vec2(vU.x, vU.y); float t = uT * .8 + uSeed;
  float body = length((p - vec2(0., .28)) / vec2(.27, .38)) - 1.; body *= .27;
  float arms = 1.;
  for (int i = 0; i < 7; i++) { float f = float(i) - 3., y = .12 - p.y; if (y < -.05) break;
    float x = f * (.055 + y * .13) + sin(y * 5.5 - t * 2.2 + f * 1.7) * .07 * y * 1.6; arms = min(arms, abs(p.x - x) - .042 * (1. - y * .85)); }
  arms = max(arms, -p.y - .92);
  float d = min(body, arms), n = texture2D(uNoise, p * .5 + uSeed).a, m = texture2D(uNoise, p * 1.6 + uSeed).b;
  float shape = smoothstep(.035, -.03, d + (n - .5) * .03), halo = smoothstep(.16, 0., d);
  float w = beam(vW.xz) , up = uUp;
  vec3 c = vec3(.002, .007, .01) + vec3(.06, .085, .1) * uFlash * m;
  c += w * vec3(.13, .07, .085) * (.4 + m * 1.1) * smoothstep(.02, -.12, d);
  c += w * vec3(.3, .2, .2) * smoothstep(.02, 0., abs(d + .012)) * .5; // wet edge
  // cold lights along its back and arms
  vec2 g = p * vec2(17., 13.); g.x += step(1., mod(g.y, 2.)) * .5; float spot = smoothstep(.34, .05, length(fract(g) - .5)) * step(.52, texture2D(uNoise, floor(g) * .137 + uSeed).b);
  float run = .35 + .65 * pow(.5 + .5 * sin(p.y * 7. - uT * 2.6), 3.);
  vec3 cold = vec3(.1, .85, .72); c += cold * spot * shape * run * .85 * (1. - uDawn);
  c += cold * .10 * smoothstep(.03, 0., abs(d)) * run;
  // one eye, and it opens for the light
  vec2 q = (p - vec2(0., .4)) / .125; float lid = mix(.13, .92, uSeen), eye = smoothstep(1.02, .94, length(q)) * smoothstep(lid + .06, lid - .04, abs(q.y) + q.x * q.x * .35 * (1. - uSeen));
  vec2 o = q - uLook * .3; float ir = length(o); vec3 e = mix(vec3(.95, .8, .3), vec3(.75, .28, .05), smoothstep(.2, .62, ir)) * (.75 + .5 * texture2D(uNoise, vec2(atan(o.y, o.x) * .48, ir * .2)).b);
  e = mix(vec3(.55, .5, .38), e, smoothstep(.68, .6, ir)); e *= 1. - smoothstep(.06, .03, max(abs(o.y) - .06, abs(o.x) * .3)) ; e *= .35 + uSeen * 1.5;
  c = mix(c, e, eye); shape = max(shape, eye);
  c += vec3(1., .75, .35) * uSeen * .22 * smoothstep(3.2, .6, length(q)) * shape;
  float a = max(shape * mix(.72, .93, w), halo * .4) * up * (1. - uFog * .25);
  gl_FragColor = vec4(finish(c), a);
}`, clear, { uUp: { value: 0 }, uSeen: { value: 0 }, uBite: { value: 0 }, uSeed: { value: 0 }, uLook: { value: new T.Vector2() } });
const ARM = shader(/* glsl */`uniform float uRise, uPhase, uCurl; uniform vec2 uLean; varying vec3 vW; varying float vS, vA;
vec3 line(float s){ float h = s * uRise, k = s * s; vec2 sway = vec2(sin(uT * 1.5 + uPhase + s * 2.6), cos(uT * 1.2 + uPhase * 1.7 + s * 2.2)) * .26 * s * uRise;
  return vec3(uLean.x * k + sway.x, h * (1. - .28 * uCurl * k) - .25, uLean.y * k + sway.y) + vec3(sin(s * 7. + uPhase), 0., cos(s * 7. + uPhase)) * .13 * uCurl * k * uRise; }
void main(){ float s = position.y, a = position.x; vec3 c = line(s), f = normalize(line(s + .02) - c), x = normalize(cross(f, vec3(.3, .1, 1.))), y = cross(x, f);
  float r = .15 * pow(1. - s, .75) * (.55 + .45 * min(1.6, uRise)); vec3 p = c + (x * cos(a) + y * sin(a)) * r; vS = s; vA = a; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */`
varying vec3 vW; varying float vS, vA;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n;
  vec3 l = normalize(vec3(0., ${LAMP.toFixed(2)}, 0.) - vW); float b = beam(vW.xz), cup = smoothstep(.4, .15, length(vec2(abs(sin(vA)) - .5, fract(vS * 15.) - .5))) * step(0., cos(vA));
  vec3 skin = mix(vec3(.13, .05, .07), vec3(.5, .32, .3), cup * .8);
  vec3 c = skin * (sky() * 1.2 + WARM * b * (.35 + 1.3 * max(0., dot(n, l)))) + vec3(.5, .6, .6) * pow(max(0., dot(n, normalize(v + vec3(-.4, .7, -.4)))), 24.) * (.12 + b * .5 + uFlash);
  c += vec3(.05, .5, .42) * cup * .12;
  gl_FragColor = vec4(finish(c), 1.);
}`, { side: T.DoubleSide }, { uRise: { value: 0 }, uPhase: { value: 0 }, uCurl: { value: 0 }, uLean: { value: new T.Vector2() } });
function tubeGeometry() { // x is the way around, y is the way along: the shader bends it
  const g = new T.PlaneGeometry(Math.PI * 2, 1, 9, 26); g.translate(0, 0.5, 0); g.boundingSphere = new T.Sphere(new T.Vector3(), 99); return g;
}

/* own copies of a material's settings, sharing the compiled shader and the common values */
function own(material) {
  const m = material.clone();
  for (const k in material.uniforms) m.uniforms[k] = U[k] || { value: material.uniforms[k].value?.clone && !material.uniforms[k].value.isTexture ? material.uniforms[k].value.clone() : material.uniforms[k].value };
  return m;
}

export function View(canvas, calm) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  gl.toneMapping = T.NoToneMapping; gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setClearColor(0x05090b, 1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 0.3, 200);
  const put = (geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };
  put(new T.SphereGeometry(100, 24, 16), SKY, -2);
  put(new T.PlaneGeometry(130, 130, 170, 170).rotateX(-Math.PI / 2), SEA, -1);
  put(MODELS.lighthouse, PROP);
  const shore = put(FLAT, own(FOAM), 2); shore.scale.setScalar(4.6); shore.position.y = 0.13; shore.material.uniforms.uSize.value = 0.62;
  const REACHES = [2.6, 3.6, 4.8, 6.4, 8.6, 11.5], sheets = new T.BufferGeometry(), q = [];
  for (const far of REACHES) for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) { const a = i / 4 - 1, b = a + 0.25, c = k / 6, d = c + 1 / 6; q.push(a, c, far, b, c, far, b, d, far, a, c, far, b, d, far, a, d, far); }
  sheets.setAttribute('position', new T.Float32BufferAttribute(q, 3));
  const shaft = put(sheets, SHAFT, 12);
  const lamp = put(new T.PlaneGeometry(1, 1), own(GLOW), 13); lamp.position.set(...LANTERN); lamp.material.uniforms.uTint.value = new T.Color(1, 0.8, 0.5);
  const drops = 620, rain = new T.InstancedBufferGeometry(); rain.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
  rain.setAttribute('drop', new T.InstancedBufferAttribute(Float32Array.from({ length: drops * 4 }, Math.random), 4)); rain.instanceCount = drops;
  const wet = new T.LineSegments(rain, RAIN); wet.frustumCulled = false; wet.renderOrder = 14; scene.add(wet);
  const fog = put(FLAT, FOG, 9); fog.scale.setScalar(56); fog.position.y = 0.85;

  const rocks = Array.from({ length: 10 }, (_, i) => { const m = put(MODELS.rocks[i % 3], PROP), f = put(FLAT, own(FOAM), 2); f.position.y = 0.15; return { m, f }; });
  const tube = tubeGeometry();
  const things = [0, 1].map((i) => {
    const m = put(FLAT, own(BODY), 3); m.scale.set(4.3, 1, 4.3); m.position.y = 0.17; m.material.uniforms.uSeed.value = i * 3.7 + 0.4;
    const arms = Array.from({ length: 6 }, (_, j) => { const a = put(tube, own(ARM)); a.material.uniforms.uPhase.value = j * 2.1 + i * 5; a.visible = false; return a; });
    m.visible = false;
    return { m, arms, rise: 0, ship: null, u: m.material.uniforms };
  });

  /* ---------- ships: made once, then reused ---------- */
  const tags = {};
  function tag(kind, people) {
    if (tags[kind]) return tags[kind];
    const c = document.createElement('canvas'); c.width = 192; c.height = 96;  const x = c.getContext('2d');
    x.scale(0.75, 0.75); x.font = '700 104px Bold, sans-serif'; x.textBaseline = 'middle'; const w = x.measureText(people).width, s = (256 - w - 56) / 2;
    x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#04090bd9'; x.fillStyle = '#fff3d6';
    const man = () => { x.beginPath(); x.arc(s + 20, 34, 16, 0, 7); x.closePath(); x.moveTo(s, 100); x.quadraticCurveTo(s - 2, 56, s + 20, 56); x.quadraticCurveTo(s + 42, 56, s + 40, 100); x.closePath(); };
    man(); x.stroke(); x.strokeText(people, s + 56, 66); man(); x.fill(); x.fillText(people, s + 56, 66);
    const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return (tags[kind] = t);
  }
  const SIZE = { boat: 1, sail: 1, ferry: 1, liner: 1, ghost: 1 }, TOP = { boat: 1, sail: 1.75, ferry: 1.1, liner: 1.45, ghost: 1 }, LONG = { boat: 1.25, sail: 1.4, ferry: 1.85, liner: 3, ghost: 1.7 };
  const spare = { boat: [], sail: [], ferry: [], liner: [], ghost: [] }, live = new Map();
  function build(kind) {
    const g = new T.Group(), solid = new T.Mesh(MODELS[kind], kind === 'ghost' ? own(GHOST) : PROP); solid.frustumCulled = false; g.add(solid);
    if (kind === 'ghost') solid.renderOrder = 6;
    const light = put(new T.PlaneGeometry(1, 1), own(GLOW), 7), wake = put(FLAT, own(WAKE), 2), ring = put(FLAT, own(RING), 5), burst = put(FLAT, own(FOAM), 4), label = put(new T.PlaneGeometry(1, 1), own(TAG), 20);
    if (kind === 'ghost') light.material.uniforms.uTint.value = new T.Color(0.25, 1, 0.7);
    scene.add(g);
    return { g, solid, light, wake, ring, burst, label, kind, all: [g, light, wake, ring, burst, label] };
  }
  const show = (o, on) => { for (const m of o.all) m.visible = on; };
  for (const [k, n] of Object.entries({ boat: 6, sail: 6, ferry: 4, liner: 3, ghost: 3 })) for (let i = 0; i < n; i++) { const o = build(k); show(o, false); spare[k].push(o); }

  function drawShip(s, t, dt, plain) {
    let o = live.get(s);
    if (!o) { o = spare[s.kind].pop() || build(s.kind); live.set(s, o); show(o, true); o.roll = 0; if (s.people) o.label.material.uniforms.uPic.value = tag(s.kind, s.people); }
    const id = s.id || 0, gone = s.gone || 0, L = LONG[s.kind], y = wave(s.x, s.z, t);
    const down = s.state === 'wreck' ? ease(clamp((gone - 0.4) / 3, 0, 1)) : s.state === 'eaten' ? ease(clamp((gone - 0.5) / 1.7, 0, 1)) : 0;
    const away = s.state === 'home' ? ease(clamp(gone / 1.7, 0, 1)) : s.state === 'fade' || s.state === 'curse' ? clamp(gone / 1.2, 0, 1) : 0;
    const born = clamp((s.age ?? 9) / 0.8, 0, 1), k = SIZE[s.kind] * (s.state === 'home' ? 1 - away * 0.85 : 1);
    o.g.position.set(s.x, y * 0.9 - down * (L * 0.55 + 0.5), s.z);
    o.g.rotation.order = 'YXZ';
    o.g.rotation.set(Math.sin(t * 1.1 + id) * 0.05 + down * (s.state === 'eaten' ? 1.25 : 0.5), -s.heading, Math.sin(t * 1.4 + id * 2) * 0.07 + down * 0.9);
    o.g.scale.setScalar(Math.max(0.01, k * (0.4 + 0.6 * born)));
    o.g.visible = down < 0.99 && away < 0.99;
    const lost = s.state === 'sail' && s.know <= 0, u = o.ring.material.uniforms, ghost = s.kind === 'ghost', sailing = s.state === 'sail';
    o.light.position.set(s.x, o.g.position.y + 0.55, s.z);
    o.light.material.uniforms.uBig.value = ghost ? 2.2 : 1.5; o.light.material.uniforms.uHot.value = (1 - down) * (1 - away) * born * (ghost ? 0.22 + (s.lit || 0) * 0.35 : 0.42 + (s.lit || 0) * 0.3) * (1 - U.uDawn.value * 0.7) * (down > 0 ? 0.4 : 1);
    if (ghost) o.solid.material.uniforms.uFade.value = born * (1 - away) * clamp((s.life ?? 9) / 2, 0, 1) * (0.55 + 0.45 * (s.lit || 0));
    o.wake.visible = sailing && !ghost; o.wake.position.set(s.x - Math.sin(s.heading) * L * 0.42, 0.14, s.z + Math.cos(s.heading) * L * 0.42); o.wake.rotation.y = -s.heading; o.wake.scale.set(L * 0.95, 1, L * 1.75); o.wake.material.uniforms.uGo.value = born * (lost ? 0.35 : 0.75);
    o.ring.visible = !plain && sailing && !ghost; o.ring.position.set(s.x, 0.2, s.z); o.ring.scale.setScalar(L * 0.95 + 0.75);
    u.uKnow.value = clamp(s.know / s.full, 0, 1); u.uLearn.value = clamp(s.learnt / s.learn, 0, 1); u.uDanger.value = s.danger; u.uShow.value = born * 0.95;
    o.label.visible = !plain && sailing && !ghost; o.label.position.set(s.x, TOP[s.kind] + 0.2, s.z); o.label.material.uniforms.uBig.value = unit; o.label.material.uniforms.uShow.value = born;
    o.burst.visible = down > 0; if (down > 0) { o.burst.position.set(s.x, 0.18, s.z); o.burst.scale.setScalar(L * 1.2 + gone * 1.1); const b = o.burst.material.uniforms; b.uSize.value = 0.55; b.uSeed.value = id; b.uPower.value = clamp(gone * 3, 0, 1) * clamp((4 - gone) / 2, 0, 1); }
  }
  function drawThing(o, th, game, t, dt, end) {
    o.m.visible = !!th && (th.up > 0.01 || end > 0);
    if (!th) { for (const a of o.arms) a.visible = false; return; }
    o.m.position.x = th.x; o.m.position.z = th.z; o.m.rotation.y = -th.heading;
    // the drawing's head is 0.35 of its size ahead of the middle: shift it back so the head is where it bites
    o.m.position.x -= Math.sin(th.heading) * 0.75; o.m.position.z += Math.cos(th.heading) * 0.75;
    o.u.uUp.value = Math.max(th.up, end); o.u.uSeen.value = th.seen; o.u.uBite.value = th.bite;
    const c = Math.cos(th.heading), s = Math.sin(th.heading), l = Math.hypot(th.x, th.z) || 1, lx = -th.x / l, lz = -th.z / l; o.u.uLook.value.set(lx * c + lz * s, lx * s - lz * c);
    const victim = th.bite > 0 ? game.ships.find((x) => x.thing === th && x.state === 'eaten') : null;
    const rise = end > 0 ? 3.4 * end : victim ? 2.1 : 0.45 * th.up; o.rise += (rise - o.rise) * Math.min(1, dt * (victim ? 5 : 1.6));
    o.arms.forEach((a, i) => {
      a.visible = o.rise > 0.03; const u = a.material.uniforms, q = i / 6 * Math.PI * 2 + 0.4;
      if (end > 0) { a.position.set(Math.sin(q) * 2, 0, Math.cos(q) * 2); u.uLean.value.set(-Math.sin(q) * 1.7 * end, -Math.cos(q) * 1.7 * end); u.uCurl.value = end; }
      else if (victim) { a.position.set(victim.x + Math.sin(q) * 0.8, 0, victim.z + Math.cos(q) * 0.8); u.uLean.value.set(-Math.sin(q) * 0.75, -Math.cos(q) * 0.75); u.uCurl.value = 0.8; }
      else { const out = 0.85 + (i % 3) * 0.3, h = th.heading + Math.PI + (i - 2.5) * 0.42; a.position.set(th.x + Math.sin(h) * out, 0, th.z - Math.cos(h) * out); u.uLean.value.set(Math.sin(h) * 0.3, -Math.cos(h) * 0.3); u.uCurl.value = 0.35; }
      u.uRise.value = o.rise * (0.75 + 0.25 * Math.sin(i * 2.3 + t * 0.7));
    });
  }

  /* ---------- the camera ---------- */
  let w = 1, h = 1, ratio = 1, unit = 0.5, low = 1, lowWant = 1, shape = lens(1);
  const A = new T.Vector3(), B = new T.Vector3();
  function size() {
    w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight); gl.setPixelRatio(ratio); gl.setSize(w, h, false);
    shape = lens(w / h); cam.aspect = w / h;
    const px = (2 * shape.half * shape.far) / h; unit = px * clamp(Math.min(w, h) * 0.09, 34, 46); // labels keep one size on screen
  }
  function look() {
    const k = ease(low), tall = w < h;
    A.set(0, mix(shape.y, tall ? 1.7 : 1.5, k), mix(shape.z, tall ? 13.5 : 10.5, k)); B.set(mix(0, tall ? 0 : -2.6, k), mix(0, tall ? 2.6 : 2.1, k), 0); A.x = mix(0, tall ? 1.2 : 0.6, k);
    cam.fov = mix(shape.fov, tall ? 46 : 38, k); cam.position.copy(A); cam.lookAt(B); cam.updateProjectionMatrix();
  }
  let stones = null, grow = 1;
  let slow = 0, seen = 0, flash = 0, nextFlash = 6;
  ratio = Math.min(devicePixelRatio || 1, 2); const least = ratio > 1 ? 1 : 0.75;
  const api = {
    size, flash(v = 1) { if (!calm) flash = v; }, onThunder: null,
    get aspect() { return w / h; }, get ratio() { return ratio; }, get programs() { return gl.info.programs.length; },
    /* the title and the end look across the water, a run looks down on it */
    low(v, now) { lowWant = v; if (now) low = v; },
    /* where a finger on the picture points, as a direction from the lighthouse */
    aim(px, py) { const s = Math.sin(shape.pitch), c = Math.cos(shape.pitch), X = (px / w * 2 - 1) * shape.half * shape.aspect, Y = Math.min(0.95, 1 - py / h * 2) * shape.half; const dy = -s + Y * c, dz = -c - Y * s, k = -shape.y / dy; return [X * k, shape.z + dz * k]; },
    at(x, z) { const [u, v] = onScreen(shape, x, z); return [(u + 1) / 2 * w, (1 - v) / 2 * h]; },
    draw(game, dt, { dawn = 0, lampOn = 1, end = 0, plain = false } = {}) {
      const t = (U.uT.value += dt);
      if (!calm) { nextFlash -= dt; if (nextFlash < 0) { nextFlash = 9 + Math.random() * 13; flash = 0.75; api.onThunder?.(); } }
      flash = Math.max(0, flash - dt * 1.5); U.uFlash.value = flash * flash * (0.75 + 0.25 * Math.sin(t * 55)) * (1 - dawn);
      U.uAim.value = game.aim; U.uDawn.value = dawn; U.uLamp.value += (lampOn - U.uLamp.value) * Math.min(1, dt * 6); U.uFog.value += ((game.fog ? 1 : 0) * (1 - dawn) - U.uFog.value) * Math.min(1, dt * 0.9);
      fog.visible = U.uFog.value > 0.01; RAIN.uniforms.uWet.value = 1;
      if (!stones || (plain && stones !== game.rocks)) { stones = game.rocks; grow = 1; } // between nights the old rocks go under and the new ones come up
      if (stones !== game.rocks) { grow -= dt * 2.2; if (grow <= 0) { stones = game.rocks; grow = 0; } } else grow = Math.min(1, grow + dt * 1.6);
      stones.forEach((r, i) => U.uRocks.value[i].set(r.x, r.z, r.r * grow, 1));
      rocks.forEach((o, i) => { const r = stones[i]; o.m.visible = o.f.visible = !!r; if (!r) { U.uRocks.value[i].set(0, 0, 0, 0); return; } o.m.position.set(r.x, -1.3 * (1 - ease(grow)), r.z); o.m.rotation.y = r.seed; o.m.scale.set(r.r * 1.15, r.r * 1.35, r.r * 1.15); o.f.position.x = r.x; o.f.position.z = r.z; o.f.scale.setScalar(r.r * 4.4); o.f.material.uniforms.uSize.value = 0.42; o.f.material.uniforms.uSeed.value = r.seed; o.f.material.uniforms.uPower.value = grow; });
      for (const s of game.ships) drawShip(s, t, dt, plain);
      for (const [s, o] of live) if (!game.ships.includes(s)) { show(o, false); spare[s.kind].push(o); live.delete(s); }
      things.forEach((o, i) => drawThing(o, game.things[i], game, t, dt, i ? 0 : end));
      shaft.visible = U.uLamp.value > 0.02;
      if (low !== lowWant) { const d = dt / 1.7; low += clamp(lowWant - low, -d, d); }
      look();
      const face = Math.max(0, Math.cos(wrap(game.aim - Math.atan2(cam.position.x, -cam.position.z)))) ** 24 * ease(low); // the beam sweeps past the viewer
      lamp.material.uniforms.uBig.value = 2.6 + face * 7; lamp.material.uniforms.uHot.value = U.uLamp.value * (0.85 + face * 0.5) * (1 - dawn * 0.6);
      gl.render(scene, cam);
    },
    /* frames that keep coming late make the picture a little less sharp */
    pace(ms) { if (ms > 200) return; slow += (ms > 21 ? 1 : -0.5); slow = Math.max(0, slow); if (++seen > 60 && slow > 40 && ratio > least) { ratio = Math.max(least, ratio * 0.82); slow = 0; seen = 0; size(); } },
    /* build every shader once, before the first run, so nothing stops mid-game */
    warm() { const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); for (const k in spare) for (const o of spare[k]) if (!o.label.material.uniforms.uPic.value) o.label.material.uniforms.uPic.value = tag('boat', 4); U.uFog.value = 0.5; look(); gl.render(scene, cam); U.uFog.value = 0; for (const o of hidden) o.visible = false; },
  };
  return api;
}
