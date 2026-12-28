/* Pace Notes: the inside of the car. The shapes come from cockpit.bin, everything that moves is posed here. */
import * as T from './three.js?v=94707d39';
import { U, wire } from './sky.js?v=16063409';
import { NOISE } from './textures.js?v=0ed388e1';

/* Each material: color, roughness, metalness, and a fine pattern in the surface */
const LOOK = {
  flock: [0x1b1b1d, 0.97, 0, 'fuzz'], plastic: [0x141517, 0.55, 0, 'grain'], carbon: [0x1c1d20, 0.32, 0.1, 'weave'], metal: [0x9a9ca0, 0.32, 0.95, ''], red: [0xb3140f, 0.42, 0, ''], button: [0x2a62b8, 0.4, 0, ''],
  cage: [0xb9bab6, 0.38, 0, 'dust'], foam: [0x18191b, 0.9, 0, 'fuzz'], door: [0x24262a, 0.7, 0, 'grain'], roof: [0x6e6f70, 0.75, 0, 'dust'], paint: [0xffffff, 0.24, 0, 'paint'], floor: [0x1a1b1d, 0.9, 0.2, 'dust'],
  suede: [0x222226, 0.95, 0, 'fuzz'], mark: [0xe8b80c, 0.8, 0, 'fuzz'], glove: [0x3a3d44, 0.82, 0, 'glove'], suit: [0x25344e, 0.88, 0, 'cloth'], helmet: [0xe9e7e2, 0.2, 0, 'helmet'], strap: [0xa8171a, 0.8, 0, 'cloth'], seat: [0x202125, 0.92, 0, 'seat'],
};
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function livery() {
  const c = canvas(1024, 768), g = c.getContext('2d');
  g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, 1024, 768);
  g.fillStyle = '#14264d'; g.beginPath(); g.moveTo(0, 768); g.lineTo(0, 250); g.lineTo(330, 768); g.fill(); g.beginPath(); g.moveTo(1024, 768); g.lineTo(1024, 250); g.lineTo(694, 768); g.fill();
  g.fillStyle = '#d7331f'; g.beginPath(); g.moveTo(0, 250); g.lineTo(0, 130); g.lineTo(410, 768); g.lineTo(330, 768); g.fill(); g.beginPath(); g.moveTo(1024, 250); g.lineTo(1024, 130); g.lineTo(614, 768); g.lineTo(694, 768); g.fill();
  g.save(); g.translate(512, 210); g.rotate(Math.PI); g.fillStyle = '#14264d'; g.font = '600 118px Num,"Arial Narrow",sans-serif'; g.textAlign = 'center'; g.fillText('DANDITO', 0, 36); g.restore();
  for (let i = 0; i < 5200; i++) { const y = Math.random() ** 1.7 * 768, r = Math.random() ** 3 * 4 + 0.4; g.fillStyle = `rgba(${96 + Math.random() * 40},${74 + Math.random() * 30},50,${0.12 + Math.random() * 0.5})`; g.beginPath(); g.ellipse(Math.random() * 1024, y, r, r * (1 + Math.random() * 1.5), 0, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const PATTERN = {
  fuzz: 'gRo=1.; bump(520.,.55); diffuseColor.rgb*=.8+.4*vn(q*300.,4096.);', grain: 'bump(700.,.22); gRo=.9+.2*vn(q*60.,4096.); dust(.10);',
  weave: 'vec2 w=q*260.; vec2 i=floor(w); float od=mod(i.x+floor(i.y*.5)*1.+i.y,2.); vec2 f=fract(w)-.5; tilt=od<1.?vec2(f.x*.9,0.):vec2(0.,f.y*.9); diffuseColor.rgb*=od<1.?1.5:.7; dust(.06);',
  dust: 'gRo=.85+.4*vn(q*40.,4096.); diffuseColor.rgb*=.86+.2*vn(q*14.,4096.); dust(.16); bump(300.,.08);',
  paint: 'if(vP.y<1.03&&vP.z<-1.){ vec3 a=texture2D(livery,vec2((vP.x+.85)/1.7,1.-(vP.z+2.2)/1.2)).rgb; diffuseColor.rgb=a; } else { diffuseColor.rgb=vec3(.014,.026,.075); if(vNo.z>.7){ diffuseColor.rgb=vec3(.30,.33,.36); gRo=.25; } } gRo*=.9+.9*vn(q*30.,4096.)*vn(q*7.,4096.); bump(40.,.012);',
  glove: `bump(640.,.35); { float palm=smoothstep(.2,.6,vn(vP.xy*42.,4096.)); diffuseColor.rgb*=.8+.45*vn(q*90.,4096.); } dust(.10);`,
  cloth: 'vec2 w=q*900.; tilt=vec2(sin(w.x),sin(w.y))*.16; diffuseColor.rgb*=.82+.36*vn(q*70.,4096.); dust(.12); bump(60.,.10);',
  seat: 'vec2 w=q*700.; tilt=vec2(sin(w.x),sin(w.y))*.22; diffuseColor.rgb*=.8+.4*vn(q*50.,4096.); dust(.08);',
  helmet: 'float s=vP.x-SX; diffuseColor.rgb=abs(s)<.022?vec3(.62,.03,.02):abs(s)<.034?vec3(.01,.025,.09):diffuseColor.rgb; if(vP.y<1.205)diffuseColor.rgb=vec3(.012,.026,.085); bump(30.,.01); gRo=.9+.8*vn(q*50.,4096.)*vn(q*9.,4096.);', '': 'gRo=.8+.5*vn(q*80.,4096.); dust(.05);',
};
export class Cockpit {
  constructor(scene, geo, small) {
    this.group = new T.Group(); scene.add(this.group);
    const cab = { uCab: { value: 0 }, livery: { value: livery() } }; this.cab = cab;
    const mats = {}, mat = (name, sx = 0) => (mats[name + sx] ||= (() => {
      const [color, roughness, metalness, pat] = LOOK[name], m = new T.MeshStandardMaterial({ color, roughness, metalness, side: ['door', 'roof', 'paint'].includes(name) ? T.DoubleSide : T.FrontSide, envMapIntensity: name === 'paint' ? 1 : 0.85 }); m.name = name + sx; m.shadowSide = T.DoubleSide;
      wire(m, cab, (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo; varying vec3 vP,vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo=ao; vP=position; vNo=normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define SX ${sx.toFixed(2)}\n${NOISE} varying float vAo; varying vec3 vP,vNo; uniform float uCab; uniform sampler2D livery; float gRo; vec2 tilt; vec2 q; vec3 gDust;
          void bump(float f,float s){ float e=.35/f; float a=vn(q*f,4096.); tilt+=vec2(a-vn(q*f+vec2(e*f,0.),4096.),a-vn(q*f+vec2(0.,e*f),4096.))*s*2.; }
          void dust(float k){ gDust=vec3(k*(.35+.65*vn(q*22.,4096.))*smoothstep(.1,.95,vNo.y)); }`)
          .replace('#include <map_fragment>', `gRo=1.; tilt=vec2(0); gDust=vec3(0); vec3 an=abs(vNo); q=(an.y>an.x&&an.y>an.z?vP.xz:an.x>an.z?vP.zy:vP.xy)+20.; ${PATTERN[pat]} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.16,.115),gDust);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*gRo+gDust.x*1.5,.05,1.);')
          .replace('#include <normal_fragment_maps>', '{ vec3 up=abs(normal.y)<.95?vec3(0,1,0):vec3(1,0,0); vec3 t=normalize(cross(up,normal)),b=cross(normal,t); normal=normalize(normal+t*tilt.x+b*tilt.y); }')
          .replace('#include <aomap_fragment>', `{ float a=vAo*vAo; reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*a*1.25+diffuseColor.rgb*(uAmb*.22+uSunCol*.012)*vAo; reflectedLight.indirectSpecular*=a*min(1.,vAo+.2); reflectedLight.directDiffuse*=.4+.6*vAo; vec3 g=vP-vec3(-.36,1.01,-.42); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,.75,1.)*uCab*vAo*.05/(dot(g,g)+.02); }`)
          .replace('reflectedLight.directDiffuse+=lamps(vRel)*(.25+.75*hn)*diffuseColor.rgb*.3183;', '');
      });
      return m;
    })());
    const by = (pre, to, sx = 0, cast = true) => geo.filter((p) => p.name.startsWith(pre + '-')).map((p) => { const n = p.name.slice(pre.length + 1), m = new T.Mesh(p.geometry, mat(n, n === 'helmet' ? sx : 0)); m.castShadow = cast && !['floor', 'red', 'metal'].includes(n); m.receiveShadow = true; to.add(m); return m; });
    const G = (x = 0, y = 0, z = 0, to = this.group) => { const g = new T.Group(); g.position.set(x, y, z); to.add(g); return g; };
    by('car', this.group);
    this.lever = G(0.02, 0.56, -0.12); by('lever', this.lever); const hb = G(0.115, 0.56, -0.1); by('lever', hb); hb.scale.set(0.85, 0.9, 0.85); hb.rotation.x = 0.12; this.brake = hb;
    this.navigator = G(0.38); by('body', this.navigator); by('nav', this.navigator); this.driver = G(-0.37); by('body', this.driver);
    // the steering wheel leans back, and the hands go round with it
    this.column = G(-0.36, 0.905, -0.15); this.column.rotation.x = -0.36; this.spin = G(0, 0, 0, this.column); by('wheel', this.spin); this.grip = G(0, 0, 0, this.column);
    const L = G(-0.17, 0, 0, this.grip), R = G(0.17, 0, 0, this.grip); by('hand', L); by('hand', R); R.scale.x = -1; this.hands = [L, R];
    this.sleeves = [0, 1].map(() => { const g = G(); by('sleeve', g); return g; });
    this.wrist = new T.Vector3(-0.052, -0.05, 0.082); this.rest = [new T.Vector3(-0.67, 0.70, 0.19), new T.Vector3(-0.07, 0.69, 0.21)]; this.home = null;
    // the co-driver's book, with the notes that are really coming
    const book = (this.book = G(0.305, 0.866, -0.215)); book.rotation.set(0.52, -0.16, 0);
    const paper = canvas(512, 384); this.page = paper.getContext('2d'); this.pageTex = new T.CanvasTexture(paper); this.pageTex.colorSpace = T.SRGBColorSpace; this.pageTex.anisotropy = 8;
    const sheet = new T.PlaneGeometry(0.215, 0.158, 12, 4).rotateX(-Math.PI / 2), sp = sheet.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, 0.006 + 0.010 * Math.sin(((sp.getX(i) + 0.1075) / 0.215) * Math.PI) * 0.5); sheet.computeVertexNormals();
    const pm = wire(new T.MeshStandardMaterial({ map: this.pageTex, roughness: 0.92, envMapIntensity: 0.6, side: T.DoubleSide }), cab, (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCab;').replace('#include <aomap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.62)*uCab*.10;'); }); pm.name = 'page';
    const pg = new T.Mesh(sheet, pm); pg.receiveShadow = true; book.add(pg);
    const cover = new T.Mesh(new T.BoxGeometry(0.222, 0.008, 0.165), wire(new T.MeshStandardMaterial({ color: 0x101215, roughness: 0.6 }))); cover.castShadow = true; book.add(cover);
    const coil = new T.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.9, roughness: 0.3 }); wire(coil); for (let i = 0; i < 17; i++) { const c = new T.Mesh(this.coil || (this.coil = new T.TorusGeometry(0.0062, 0.0011, 5, 10)), coil); c.position.set(-0.098 + i * 0.01225, 0.006, -0.079); c.rotation.y = Math.PI / 2; book.add(c); }
    // screens, with fewer points on a phone, because they are drawn again and again
    const fine = small ? 0.5 : 1;
    const screen = (w, h, x, y, z, rx, ry, sw, sh) => { const c = canvas(w * fine, h * fine), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(sw, sh), wire(new T.MeshBasicMaterial({ map: t }))); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); this.group.add(m); const g = c.getContext('2d'); g.scale(fine, fine); return { g, t, m }; };
    this.dash = screen(640, 224, -0.36, 1.0055, -0.4488, -0.18, 0, 0.196, 0.0686); this.trip = screen(320, 128, 0.332, 1.0205, -0.4755, -0.25, -0.25, 0.146, 0.0584);
    // windscreen: a film of dirt that shows when the sun is on it, clean where the wipers go
    const gl = new T.BufferGeometry(), A = [], V = []; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 12; i++) { const t = j / 8, u = i / 12, w = 0.745 + (0.585 - 0.745) * t, b = 0.05 * (1 - (2 * u - 1) ** 2); A.push(-w + 2 * w * u, 0.985 + 0.42 * t + b * 0.25, -1 + 0.7 * t - b); V.push(u, t); } const I = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { const a = j * 13 + i; I.push(a, a + 1, a + 13, a + 1, a + 14, a + 13); }
    gl.setAttribute('position', new T.Float32BufferAttribute(A, 3)); gl.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); gl.setIndex(I);
    this.glass = new T.Mesh(gl, new T.ShaderMaterial({ blending: T.NoBlending, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, dirt: { value: 0.35 } },
      vertexShader: 'varying vec2 v; varying vec3 vW; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `${NOISE} uniform vec3 uSun,uSunCol,uAmb; uniform float dirt; varying vec2 v; varying vec3 vW; void main(){ vec2 p=v*vec2(1.45,.82); vec3 d=normalize(vW); float s=pow(max(dot(d,uSun),0.),6.);
        float w=0.; for(int i=0;i<2;i++){ vec2 c=vec2(i==0?.34:.98,-.03); float r=length(p-c); w=max(w,smoothstep(.55,.535,r)*smoothstep(.10,.12,r)); } w*=smoothstep(.0,.03,p.y);
        float a=fbm(p*9.,512.)*.6+.4*fbm(p*vec2(40.,14.),512.); float k=smoothstep(.35,.8,a)*.55+.45*smoothstep(.80,.86,vn(p*95.,4096.)); k*=mix(1.,.20,w); float edge=smoothstep(.02,.0,abs(length(p-vec2(p.x<.66?.34:.98,-.03))-.545))*step(.05,p.y)*.6; k=max(k,edge*a);
        k*=dirt; vec3 c=(uAmb*.42+uSunCol*(.05+.85*s))*vec3(.86,.72,.55); gl_FragColor=vec4(c,clamp(k*(.16+.8*s),0.,.7)); }` }));
    this.glass.renderOrder = 8; this.pane = new T.Scene(); this.pane.add(this.glass); this.glass.matrixAutoUpdate = false; // drawn on its own, so the motion blur leaves it alone
    // wipers
    const rub = mat('plastic'); this.wipers = [-0.36, 0.30].map((x) => { const g = new T.Group(); g.position.set(x, 0.998, -1.0); const base = new T.Group(); base.rotation.x = -(Math.PI / 2 - 1.03); g.add(base); const arm = new T.Group(); base.add(arm); const B = (w, h, d, y, z) => { const ge = new T.BoxGeometry(w, h, d); ge.setAttribute('ao', new T.BufferAttribute(new Float32Array(ge.attributes.position.count).fill(1), 1)); const m = new T.Mesh(ge, rub); m.position.set(0, y, z); arm.add(m); }; B(0.012, 0.34, 0.012, 0.17, -0.03); B(0.012, 0.44, 0.022, 0.33, -0.022); this.group.add(g); return arm; });
    this.sweep = 0; this.wiping = 0; this.gearWas = 0; this.shownT = 0; this.kick = 0; this.shown = '';
    this.pose(0); this.wipe(0);
  }
  /* wheel in radians, clockwise */
  pose(turn, dt = 0) {
    this.spin.rotation.z = -turn; this.grip.rotation.z = -Math.max(-1.85, Math.min(1.85, turn));
    this.column.updateMatrix(); this.grip.updateMatrix();
    const v = new T.Vector3(), d = new T.Vector3(), z = new T.Vector3(0, 0, 1);
    this.hands.forEach((h, i) => {
      h.updateMatrix(); v.copy(this.wrist).applyMatrix4(h.matrix).applyMatrix4(this.grip.matrix).applyMatrix4(this.column.matrix); this.home ||= []; this.home[i] ||= v.clone();
      const e = this.rest[i].clone().addScaledVector(d.copy(v).sub(this.home[i]), 0.55); d.copy(e).sub(v); const l = d.length(), s = this.sleeves[i]; s.position.copy(v); s.quaternion.setFromUnitVectors(z, d.divideScalar(l)); s.scale.set(1, 1, Math.max(0.8, l / 0.3));
    });
  }
  wipe(dt) { if (this.wiping > 0 || this.sweep > 0.02) { this.sweep += dt * 5.4; if (this.sweep > Math.PI * 2) { this.sweep -= Math.PI * 2; if (--this.wiping <= 0) { this.wiping = 0; this.sweep = 0; } } } const a = 1.50 - (1 - Math.cos(this.sweep)) * 0.5 * 2.75; for (const w of this.wipers) w.rotation.z = a; }
  /* what the screens say. rpm from 0 to 1 */
  show(gear, kmh, rpm, dist, time) {
    const key = [gear, Math.round(kmh), Math.round(rpm * 20)].join(), now = performance.now(); if (key === this.shown || (now - this.shownT < 90 && gear === this.gearWas)) return; this.shown = key; this.shownT = now; this.gearWas = gear;
    const { g, t } = this.dash; g.fillStyle = '#04070a'; g.fillRect(0, 0, 640, 224); const n = 20;
    for (let i = 0; i < n; i++) { const on = i / n < rpm; g.fillStyle = on ? (i < 11 ? '#2fd06a' : i < 16 ? '#f2b51c' : '#ff3322') : '#141a1f'; g.fillRect(14 + i * 30.8, 12, 25, 34); }
    g.textBaseline = 'alphabetic'; g.fillStyle = '#f4f7f8'; g.textAlign = 'center'; g.font = '600 178px Num,"Arial Narrow",sans-serif'; g.fillText(gear || 'N', 320, 204);
    g.font = '600 104px Num,"Arial Narrow",sans-serif'; g.textAlign = 'right'; g.fillText(Math.round(kmh), 210, 158); g.textAlign = 'left'; g.fillText((dist / 1000).toFixed(1), 430, 158); g.fillStyle = '#7f929c'; g.font = '600 34px Num,sans-serif'; g.textAlign = 'right'; g.fillText('km/h', 210, 200); g.textAlign = 'left'; g.fillText('km', 432, 200); t.needsUpdate = true;
    const far = (dist / 1000).toFixed(2); if (far === this.far) return; this.far = far;
    const b = this.trip.g; b.fillStyle = '#170a02'; b.fillRect(0, 0, 320, 128); b.fillStyle = '#ff9a2e'; b.font = '600 92px Num,"Arial Narrow",sans-serif'; b.textAlign = 'right'; b.fillText(far, 300, 96); this.trip.t.needsUpdate = true;
  }
  /* lines: [{ text, sub, now }] written in the book */
  write(lines) {
    const g = this.page; g.fillStyle = '#efe9d6'; g.fillRect(0, 0, 512, 384); g.strokeStyle = 'rgba(70,110,170,.28)'; g.lineWidth = 2; for (let y = 70; y < 384; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    lines.slice(0, 5).forEach((l, i) => { const y = 60 + i * 62; if (l.now) { g.fillStyle = 'rgba(245,205,50,.55)'; g.fillRect(16, y - 42, 470, 52); } g.fillStyle = l.red ? '#b3201a' : '#1b2a55'; g.font = '700 58px Hand,cursive'; g.fillText(l.text, 26, y); });
    this.pageTex.needsUpdate = true;
  }
}
