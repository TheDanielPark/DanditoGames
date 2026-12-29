/* Pull Late: builds one place to fall into: the ground, the hole in it, the trees and towers, the sky and the air. */
import * as T from './three.js?v=14dc3b25';
import { PLACES, wall, smooth, random, fbm } from './engine.js?v=41d29b13';
import { PAINT } from './paint.js?v=d727127f';
import { U, AIR, solid, puffs, CLOUD } from './shaders.js?v=a7001b19';

const C = (h, k = 1) => new T.Color(h).multiplyScalar(k);
/* The light of each place. sun: where it comes from; rock and rock2: what steep ground is made of */
const DAY = { sun: [0.26, 1, 0.4], sunCol: ['#fff0d4', 2.9], amb: ['#9fc4ee', 0.95], low: ['#6f7550', 0.6], fog: ['#a9c8e6', 0.95], fogSun: ['#fff0d0', 1.1], den: 0.00022, sky: ['#1f62b8', 0.75], hori: ['#b5d3ea', 1], exp: 1.02, grain: 0.42, rock: '#6d7048', rock2: '#8a8260', clouds: 26, dark: '#1b2a18' };
const LOOK = {
  farm: { ...DAY },
  lake: { ...DAY, sun: [0.3, 1, 0.46], sunCol: ['#ffdfae', 3.1], amb: ['#a8bfe0', 0.85], hori: ['#f0d6b4', 0.95], fog: ['#c8c8cc', 0.85], fogSun: ['#ffdfae', 1.2], rock: '#7a6a45', water: '#123c4c' },
  canyon: { ...DAY, sun: [0.24, 1, 0.33], sunCol: ['#ffe6c0', 3.2], amb: ['#a7bbe0', 0.8], low: ['#a85c36', 0.7], hori: ['#ecd2b4', 0.95], fog: ['#dcb898', 0.8], sky: ['#2a6cc0', 0.7], rock: '#a04c28', rock2: '#e0a070', wall: ['#9c5638', '#c98258', '#e6bd96'], clouds: 10, dark: '#3a1a12' },
  dunes: { ...DAY, sun: [0.34, 1, 0.52], sunCol: ['#ffdcb4', 3.0], amb: ['#a9b0d8', 0.8], low: ['#b0703c', 0.6], hori: ['#f4cd9a', 1], fog: ['#e6bd92', 0.9], fogSun: ['#ffd9a0', 1.2], sky: ['#3c74b4', 0.7], rock: '#cf9456', rock2: '#dca868', grain: 0.3, clouds: 0, dark: '#4a2a22' },
  pines: { ...DAY, sun: [0.3, 1, 0.5], sunCol: ['#ffe2bc', 2.7], amb: ['#a6bcdc', 0.95], hori: ['#dfe0e6', 0.95], fog: ['#b9c6d6', 0.9], sky: ['#3b74b8', 0.7], rock: '#57584a', rock2: '#7a786a', slab: [142, 0.05, 0], slabCol: ['#e6ecf4', 1.25], clouds: 0, dark: '#16221c' },
  city: { ...DAY, sun: [0.3, 1, 0.42], sunCol: ['#8fa6e0', 0.34], amb: ['#3a4a86', 0.36], low: ['#8a5a3a', 0.22], hori: ['#4a3f6c', 0.42], fog: ['#2c2a50', 0.32], fogSun: ['#4a4470', 0.4], den: 0.0008, sky: ['#070b20', 0.5], exp: 1.25, grain: 0.2, rock: '#22242e', rock2: '#2c2e3a', glow: 2.6, clouds: 8, dark: '#07080e', stars: 1 },
  savanna: { ...DAY, sun: [0.32, 1, 0.48], sunCol: ['#ffd9a0', 3.1], amb: ['#a4b2d8', 0.8], low: ['#a07038', 0.6], hori: ['#f2d3a6', 1], fog: ['#dcc0a0', 0.85], fogSun: ['#ffdca8', 1.2], sky: ['#3f78b8', 0.7], rock: '#8c6a3c', rock2: '#ab8450', clouds: 14, dark: '#33220f' },
  sinkhole: { ...DAY, sun: [0.22, 1, 0.32], amb: ['#a4c8dc', 0.95], hori: ['#cfe2dc', 0.95], fog: ['#a8c8be', 0.8], rock: '#4a5438', rock2: '#7a7c62', wall: ['#4b4d3c', '#857f66', '#b4ab8a'], moss: 1, clouds: 16, dark: '#0f2014' },
  storm: { ...DAY, sun: [0.26, 1, 0.4], sunCol: ['#8ea6d8', 0.1], amb: ['#5a6ea4', 0.2], low: ['#28324a', 0.1], hori: ['#2c3854', 0.12], fog: ['#1c2438', 0.16], fogSun: ['#28324a', 0.1], den: 0.0006, sky: ['#0a0e1a', 0.2], exp: 1.35, clouds: 26, dark: '#020306', rain: 1 },
  snow: { ...DAY, sun: [0.32, 1, 0.5], sunCol: ['#fff2dc', 2.0], amb: ['#a0c0f0', 0.85], low: ['#a0b8d8', 0.7], hori: ['#8fb8ec', 0.9], fog: ['#b4cdee', 0.9], den: 0.00012, sky: ['#02040e', 0.5], exp: 0.92, grain: 0.09, rock: '#5a6478', rock2: '#8792a6', clouds: 12, dark: '#2c4468', stars: 1, space: 1 },
};

const lips = 'float lip(float t){ return 1.+.07*sin(3.*t+1.)+.045*sin(7.*t+2.); }';
const groundMat = (o) => new T.ShaderMaterial({
  uniforms: { ...U, ...o.uniforms }, defines: o.defines, side: o.side ?? T.FrontSide,
  vertexShader: 'attribute vec2 more; varying vec3 vW,vN; varying vec2 vM; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; vN=normal; vM=more; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 vW,vN; varying vec2 vM; uniform sampler2D outer,inner; uniform float size,isize,grain,sided; uniform vec3 rock,rock2,wA,wB,wC,water; uniform vec4 mouth; ${lips} ${AIR}
  void main(){ vec3 n=normalize(vN); vec3 col; float ao=1.,sh=vM.x; vec2 xz=vW.xz; vec2 L=uSun.xz*.35;
  #ifdef WALL
    vec2 q=vec2(vM.x*.011,vW.y*.0045); float wv=(texture2D(uN,vec2(vM.x*.0028,vW.y*.0016)).r-.5)*.04+(texture2D(uN,vec2(vM.x*.017,vW.y*.009)).a-.5)*.018,sy=vW.y*.0062+wv; float a=texture2D(uN,vec2(.37,sy*1.7)).r,b=texture2D(uN,vec2(.61,sy*6.3)).a,g=texture2D(uN,vec2(vM.x*.06,vW.y*.05)).g,g2=texture2D(uN,vec2(vM.x*.021,vW.y*.004)).b;
    col=mix(wA,wB,smoothstep(.3,.62,a)); col=mix(col,wC,smoothstep(.55,.8,b)*.75); col*=(.68+.64*g)*(.72+.5*g2);
    #ifdef MOSS
      col=mix(col,vec3(.035,.10,.02)*(.6+g),smoothstep(.42,.7,g2+.25*b)*.85);
    #endif
    float crack=texture2D(uN,vec2(vM.x*.021+.006,vW.y*.004)).b-g2; n=normalize(n+vec3(0.,1.,0.)*(texture2D(uN,vec2(.61,sy*6.3+.03)).a-b)*1.3); ao=vM.y*(1.-clamp(crack*3.,-.2,.35)); sh=vM.y;
    col*=1.; 
  #else
    #ifdef MOUTH
      vec2 e=(xz-mouth.xy)/mouth.zw; if(length(e)<lip(atan(e.y,e.x)))discard;
    #endif
    #ifdef FLOOR
      col=rock;
    #else
      col=texture2D(outer,xz/size+.5).rgb;
    #endif
    vec2 iq=xz/isize; float edge=smoothstep(.5,.4,max(abs(iq.x),abs(iq.y)));
    #ifdef INNER
      vec4 i=texture2D(inner,iq+.5); col=mix(col,i.rgb,i.a*edge);
    #endif
    float n1=texture2D(uN,xz*.0023).r,n2=texture2D(uN,xz*.021).a,n2l=texture2D(uN,(xz+L*4.)*.021).a,n3=texture2D(uN,xz*.13).g,n3l=texture2D(uN,(xz+L)*.13).g,n4=texture2D(uN,xz*.71).g;
    col*=1.+grain*((n1-.5)*.7+(n2-.5)*.9+(n3-.5)*.8+(n4-.5)*.7); sh*=1.+grain*((n2-n2l)*2.4+(n3-n3l)*2.);
    float st=smoothstep(.10,.34,1.-n.y); vec3 rk=mix(rock,rock2,texture2D(uN,vec2((xz.x+xz.y)*.002,vW.y*.012)).r)*(.65+.7*n3); col=mix(col,rk,st);
    #ifdef WATER
      if(vM.y>0.){ vec2 w=xz*.05; float r1=texture2D(uN,w+uTime*.01).g,r2=texture2D(uN,w*1.7-uTime*.013).g; vec3 wn=normalize(vec3((r1-.5)*.3,1.,(r2-.5)*.3)); vec3 v=normalize(cameraPosition-vW); float f=.04+.96*pow(1.-max(dot(wn,v),0.),5.); float dp=smoothstep(0.,7.,vM.y);
        col=mix(col*.8,water,dp); n=wn; vec3 c=lit(col,n,1.,1.)*(1.-f)+uAmb*f*1.1+uSunCol*pow(max(dot(reflect(-uSun,wn),v),0.),220.)*1.5; c=mix(c,vec3(.8),smoothstep(.55,.0,vM.y)*.35*r1); gl_FragColor=vec4(film(air(c,vW)),1.); return; }
    #endif
    ao=.55+.45*sh; ao=mix(1.,ao,.6);
    #ifdef FLOOR
      ao*=vM.y; sh=mix(sh,1.,.0)*vM.y;
    #endif
  #endif
  vec3 c=lit(col,n,clamp(sh,0.,1.6),ao)+col*uGlow; gl_FragColor=vec4(film(air(c,vW)),1.); }`,
});

/* ---------- small models ---------- */
export const paintGeo = (g, hex, k = 1) => { const n = g.index ? g.toNonIndexed() : g, c = C(hex, k), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } n.setAttribute('color', new T.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n; };
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s)));
export const join = (a) => T.mergeGeometries(a);
const lumpy = (g, k, seed) => { const p = g.attributes.position, key = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500)).join()); for (let i = 0; i < p.count; i++) { const f = 1 + k * (fbm(p.getX(i) * 1.7 + seed, p.getZ(i) * 1.7 + p.getY(i) * 1.3) - 0.47) * 2; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } g.computeVertexNormals(); const n = g.attributes.normal, sum = {}; key.forEach((q, i) => { const s = (sum[q] ||= [0, 0, 0]); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); }); key.forEach((q, i) => { const s = sum[q], l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }); return g; }; // shared corners get one normal, so it looks round
const shadeUp = (g, lo, hi) => { const p = g.attributes.position, c = g.attributes.color; g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < p.count; i++) { const k = lo + ((hi - lo) * (p.getY(i) - min.y)) / (max.y - min.y); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g; };
const MODEL = {
  round: () => join([shadeUp(paintGeo(lumpy(at(new T.IcosahedronGeometry(1, 2), 0, 2.1, 0), 0.4, 2), '#5f8a36'), 0.45, 1.25), paintGeo(at(new T.CylinderGeometry(0.12, 0.2, 1.5, 6), 0, 0.7, 0), '#5a4028')]),
  autumn: () => join([shadeUp(paintGeo(lumpy(at(new T.IcosahedronGeometry(1, 2), 0, 2.1, 0), 0.4, 5), '#c9772a'), 0.45, 1.25), paintGeo(at(new T.CylinderGeometry(0.12, 0.2, 1.5, 6), 0, 0.7, 0), '#5a4028')]),
  pine: () => join([0, 1, 2, 3].map((i) => shadeUp(paintGeo(at(new T.ConeGeometry(1.15 - i * 0.25, 1.7, 9, 1), 0, 1.3 + i * 0.95, 0, 0, i), i % 2 ? '#3f6138' : '#34552f'), 0.4, 1.25)).concat(paintGeo(at(new T.CylinderGeometry(0.14, 0.2, 1, 6), 0, 0.4, 0), '#4a3826'))),
  acacia: () => join([shadeUp(paintGeo(lumpy(at(new T.IcosahedronGeometry(1, 2), 0, 2.4, 0, 0, 0, 0, [1.7, 0.36, 1.5]), 0.3, 3), '#6f7c36'), 0.4, 1.2), paintGeo(at(new T.CylinderGeometry(0.1, 0.17, 2.3, 6), 0, 1.1, 0, 0, 0, 0.12), '#6a5038')]),
  palm: () => join([...Array.from({ length: 9 }, (_, i) => shadeUp(paintGeo(at(at(new T.ConeGeometry(0.28, 2, 4), 0, 1, 0, 0, 0, 0, [1, 1, 0.3]), 0, 3.4, 0, 0, i * 0.7, -1.75 + (i % 3) * 0.18), '#4d8a34'), 0.7, 1.15)), paintGeo(at(new T.CylinderGeometry(0.09, 0.15, 3.4, 6), 0, 1.7, 0), '#7a6248')]),
  rock: () => paintGeo(lumpy(at(new T.IcosahedronGeometry(1, 1), 0, 0.3, 0, 0, 0, 0, [1.2, 0.8, 1]), 0.7, 8), '#ffffff'),
  bush: () => shadeUp(paintGeo(lumpy(at(new T.IcosahedronGeometry(1, 1), 0, 0.5, 0, 0, 0, 0, [1, 0.8, 1]), 0.5, 4), '#7d8448'), 0.5, 1.2),
  bale: () => paintGeo(at(new T.CylinderGeometry(0.75, 0.75, 1.3, 14), 0, 0.75, 0, 0, 0, Math.PI / 2), '#e2bf62'),
  barn: () => join([paintGeo(at(new T.BoxGeometry(9, 5, 15), 0, 2.5, 0), '#a8392a'), paintGeo(at(new T.CylinderGeometry(6.2, 6.2, 16, 3, 1), 0, 6.1, 0, Math.PI / 2, 0, 0, [1, 0.62, 1]), '#d9d3c4'), paintGeo(at(new T.BoxGeometry(3.4, 3.6, 0.2), 0, 1.8, 7.6), '#f0e8d8'), paintGeo(at(new T.CylinderGeometry(2, 2, 11, 12), 8, 5.5, -3), '#c4c8ca'), paintGeo(at(new T.SphereGeometry(2, 12, 6), 8, 11, -3), '#a9b0b6')]),
  hut: () => join([paintGeo(at(new T.BoxGeometry(7, 3.2, 5.4), 0, 1.6, 0), '#8c6844'), paintGeo(at(new T.CylinderGeometry(4, 4, 8, 3, 1), 0, 4, 0, Math.PI / 2, Math.PI / 2, 0, [1, 0.62, 1]), '#5a3f30'), paintGeo(at(new T.BoxGeometry(0.9, 3, 0.9), 2, 5.4, 0), '#8a8078')]),
};
const anywhere = () => true;
/* what stands where: model, how many, from and to which distance, size, tint */
const STAND = {
  farm: [['round', 900, 48, 1500, 3.4, 7], ['bale', 40, 26, 160, 1, 1.15], ['barn', 9, 75, 700, 1, 1.2], ['bush', 90, 20, 200, 0.5, 1.4]],
  lake: [['autumn', 700, 46, 1500, 3.4, 7], ['pine', 500, 90, 1600, 3, 5.5], ['bale', 26, 26, 150, 1, 1.15], ['barn', 6, 80, 700, 1, 1.2]],
  canyon: [['bush', 700, 70, 1300, 0.8, 2.2, '#c8c078'], ['rock', 260, 80, 1300, 1, 7, '#a4532e']],
  dunes: [['rock', 60, 30, 700, 0.3, 2.6, '#8f5c38'], ['bush', 26, 24, 220, 0.4, 1, '#b8a068']],
  pines: [['pine', 1700, 30, 1700, 3, 6.6], ['rock', 120, 24, 500, 0.4, 3, '#8a8a80'], ['hut', 5, 52, 260, 1, 1.1]],
  savanna: [['acacia', 420, 34, 1500, 2.6, 5], ['bush', 500, 18, 900, 0.5, 1.7], ['rock', 90, 24, 700, 0.4, 3, '#a8703f'], ['hut', 7, 60, 220, 0.9, 1.1]],
  sinkhole: [['palm', 420, 92, 700, 3, 4.6], ['round', 1000, 90, 1500, 5, 10]],
  storm: [['round', 800, 48, 1500, 3.4, 7], ['bale', 40, 26, 160, 1, 1.15], ['barn', 9, 75, 700, 1, 1.2]],
  snow: [['pine', 260, 60, 1300, 2.6, 5, '#b8d0dc'], ['rock', 130, 20, 900, 0.4, 3.4, '#8794a8']],
};
/* on the floor of a hole */
const BELOW = { canyon: [['rock', 70, 0.5, 2.6, '#c47a4c'], ['bush', 60, 0.4, 1.3, '#d8d890']], sinkhole: [['palm', 46, 2.2, 3.6], ['bush', 90, 0.6, 1.9, '#90c070'], ['rock', 30, 0.5, 2.4, '#8f8d7c']] };

const wait = () => new Promise((r) => setTimeout(r, 0));
export class Land {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.name = ''; this.group = new T.Group(); scene.add(this.group); this.fall = { value: 0 }; this.pace = { value: 0 }; this.streak = { value: 0 };
    this.models = {}; this.props = solid(); this.look = LOOK.farm;
    this.sky = new T.Mesh(new T.SphereGeometry(9000, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, top: { value: new T.Color() }, hori: { value: new T.Color() }, stars: { value: 0 }, space: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,hori; uniform float stars,space; ${AIR} void main(){ vec3 n=normalize(d); float u=max(n.y,0.),s=max(dot(n,uSun),0.); float high=space*smoothstep(600.,2100.,cameraPosition.y); vec3 day=mix(hori,mix(top,vec3(.10,.30,.68),space*(1.-high)),pow(smoothstep(-.02,mix(.75,.30,high),u),mix(.55,.45,high)));
        vec2 p=n.xz/(u+.16)*.10; float c=texture2D(uN,p*.8+uTime*.0006).r*.7+texture2D(uN,p*2.6).a*.3; day=mix(day,uSunCol*.24+uAmb*.62,smoothstep(.52,.82,c)*smoothstep(.0,.25,u)*.75*(1.-high)); day+=uFogSun*(pow(s,8.)*.25+pow(s,300.)*2.)+uSunCol*smoothstep(.9994,.9998,s)*9.;
        if(stars>0.){ vec2 q=vec2(atan(n.x,n.z)*60.,n.y*70.); vec2 i=floor(q); float h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5); day+=step(.965,h)*smoothstep(.32,.0,length(fract(q)-.5))*(h-.96)*22.*smoothstep(.1,.5,u)*mix(1.,high,space); }
        day=mix(day,uFog,smoothstep(.02,-.05,n.y)); day+=uFlash*vec3(.35,.4,.55)*(.4+c); gl_FragColor=vec4(film(day),1.); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -5; scene.add(this.sky);
    this.clouds = puffs(34, CLOUD); this.clouds.renderOrder = 8; scene.add(this.clouds);
    // wind: thin threads of air (and rain) rushing up past you
    const n = q.phone ? 60 : 90, g = new T.PlaneGeometry(1, 1), s = new Float32Array(n * 4), r = random(2); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 2.6 + r() * 11; s.set([Math.cos(a) * d, r(), Math.sin(a) * d, r()], i * 4); }
    this.wind = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, fall: this.fall, k: this.streak, rain: (this.rain = { value: 0 }) }, 
      vertexShader: `attribute vec4 s; uniform float fall,k,rain; varying float a; varying vec2 v; void main(){ v=uv; float H=46.; float y=mod(s.y*H+fall*(.55+.3*s.w),H)-H*.72; vec3 c=cameraPosition+vec3(s.x,y,s.z-4.); float len=mix(1.2,4.6,k)*(.6+.8*s.w); vec3 e=normalize(cross(vec3(0,1,0),c-cameraPosition)); vec3 w=c+e*position.x*mix(.022,.03,rain)+vec3(0,1,0)*position.y*len; a=k*smoothstep(-H*.72,-H*.5,y)*(.25+.5*s.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float a; varying vec2 v; uniform float rain; ${AIR} void main(){ float f=a*smoothstep(0.,.5,v.y)*smoothstep(1.,.5,v.y); gl_FragColor=vec4(film(uAmb*.5+uSunCol*.3+uFlash+rain*vec3(.10,.12,.16)),f*mix(.62,.8,rain)); }` }), n);
    g.setAttribute('s', new T.InstancedBufferAttribute(s, 4)); this.wind.frustumCulled = false; this.wind.renderOrder = 9; scene.add(this.wind);
  }
  model(k) { return (this.models[k] ||= MODEL[k]()); }
  /* the place's light, set at once */
  light(L) {
    this.look = L; const col = (u, v) => u.value.copy(C(v[0], v[1])); U.uSun.value.set(...L.sun).normalize(); col(U.uSunCol, L.sunCol); col(U.uAmb, L.amb); col(U.uLow, L.low); col(U.uFog, L.fog); col(U.uFogSun, L.fogSun);
    U.uDen.value = L.den; U.uExp.value = L.exp; U.uGlow.value = L.glow || 0; U.uSlab.value.set(...(L.slab || [-9999, 0, 0])); if (L.slabCol) col(U.uSlabCol, L.slabCol);
    const s = this.sky.material.uniforms; s.top.value.copy(C(L.sky[0], L.sky[1])); s.hori.value.copy(C(L.hori[0], L.hori[1])); s.stars.value = L.stars || 0; s.space.value = L.space || 0; this.rain.value = L.rain || 0;
  }
  drop(g) { g.traverse((o) => { if (o.userData.own) { o.geometry.dispose(); if (o.material !== this.props) o.material.dispose(); } o.dispose?.(); }); }
  picture(fn, metres, px) {
    const c = document.createElement('canvas'); c.width = c.height = px; fn(c.getContext('2d'), px, px / metres);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.anisotropy = this.q.sharp; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
  }
  async build(name, dark) {
    const L = { ...LOOK[name] }; if (dark) { const S = LOOK.storm; for (const k of ['sunCol', 'amb', 'low', 'fog', 'fogSun', 'hori', 'sky', 'den', 'exp', 'rain']) L[k] = S[k]; }
    const key = name + (dark ? '!' : ''); if (this.key === key) return; this.key = key;
    this.drop(this.group); for (const t of this.maps || []) t.dispose(); this.group.clear(); this.light(L); this.name = name;
    const P = PLACES[name], S = P.shaft, A = PAINT[name], G = this.group, own = (m) => { m.userData.own = 1; G.add(m); return m; };
    const outer = this.picture((c, s, k) => A.outer(c, s, k), A.size, this.q.map); await wait();
    const inner = this.picture((c, s, k) => A.inner(c, s, k), 200, this.q.map); inner.wrapS = inner.wrapT = T.ClampToEdgeWrapping; this.maps = [outer, inner]; await wait();
    const w = L.wall || ['#888888', '#888888', '#888888'], V = (v) => ({ value: v });
    const uniforms = () => ({ outer: V(outer), inner: V(inner), size: V(A.size), isize: V(200), grain: V(L.grain), rock: V(C(L.rock)), rock2: V(C(L.rock2)), wA: V(C(w[0])), wB: V(C(w[1])), wC: V(C(w[2])), water: V(C(L.water || '#123c4c')), mouth: V(new T.Vector4(0, 0, 1, 1)), sided: V(0) });
    // the ground: a square net, fine in the middle and coarse far away
    const N = this.q.net, R = 5200, side = N + 1, pos = new Float32Array(side * side * 3), more = new Float32Array(side * side * 2), nor = new Float32Array(side * side * 3), idx = [];
    const mx = S ? S.cx(S.top) : 0, mz = S ? S.cz(S.top) : 0, spread = (t) => Math.sign(t) * R * (0.028 * Math.abs(t) + 0.972 * Math.abs(t) ** 4), H = (x, z) => P.height(x, z), sun = U.uSun.value, long = ['dunes', 'pines', 'snow', 'canyon', 'savanna', 'lake'].includes(name);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      const x = mx + spread((i / N) * 2 - 1), z = mz + spread((j / N) * 2 - 1), k = j * side + i, raw = H(x, z), y = Math.max(raw, P.water ?? -1e9), d = Math.max(1.5, 0.02 * Math.hypot(x, z)), nx = H(x - d, z) - H(x + d, z), nz = H(x, z - d) - H(x, z + d), l = Math.hypot(nx, 2 * d, nz);
      let sh = 1; if (long) for (let s = 1; s < 7; s++) { const e = s * s * 3; sh = Math.min(sh, 1 - smooth(-1, 5, H(x + sun.x * e, z + sun.z * e) - raw - sun.y * e)); }
      pos.set([x, y, z], k * 3); nor.set([nx / l, (2 * d) / l, nz / l], k * 3); more.set([sh, P.water === undefined ? 0 : P.water - raw], k * 2);
      if (i < N && j < N) idx.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
    }
    const net = (p, n, m, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('more', new T.BufferAttribute(m, 2)); g.setIndex(ix); return g; };
    const u = uniforms(); const defs = S ? { MOUTH: 1 } : { INNER: 1 }; if (P.water !== undefined) defs.WATER = 1;
    const um = groundMat({ uniforms: u, defines: defs }); if (S) um.uniforms.mouth.value = new T.Vector4(mx, mz, S.a(S.top), S.b(S.top));
    const land = own(new T.Mesh(net(pos, nor, more, idx), um)); land.frustumCulled = false; await wait();
    if (S) this.hole(S, name, L, uniforms, net, own);
    if (P.boxes) this.city(P.boxes, own);
    if (P.rods) this.rods(P.rods, name, own, uniforms);
    await wait(); this.stand(P, S, name, own, L);
    this.airy(L, P); 
  }
  hole(S, name, L, uniforms, net, own) {
    const A = this.q.phone ? 110 : 160, B = this.q.phone ? 90 : 130, n = (A + 1) * (B + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), more = new Float32Array(n * 2), idx = [];
    const pt = (t, y) => { const w = wall(S, t, y); return [S.cx(y) + Math.cos(t) * S.a(y) * w, y, S.cz(y) + Math.sin(t) * S.b(y) * w]; };
    for (let j = 0; j <= B; j++) { const y = S.top * (1 - j / B) - (j === B ? 3 : 0); let arc = 0, last = null;
      for (let i = 0; i <= A; i++) { const t = (i / A) * Math.PI * 2 - Math.PI, k = j * (A + 1) + i, p = pt(t, y), a = pt(t + 0.03, y), b = pt(t, y - 2.5); if (last) arc += Math.hypot(p[0] - last[0], p[2] - last[2]); last = p;
        const ux = a[0] - p[0], uy = a[1] - p[1], uz = a[2] - p[2], vx = b[0] - p[0], vy = b[1] - p[1], vz = b[2] - p[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (nx * Math.cos(t) + nz * Math.sin(t) > 0) l = -l;
        pos.set(p, k * 3); nor.set([nx / l, ny / l, nz / l], k * 3); more.set([arc, 0.42 + 0.58 * smooth(S.top * 0.1, S.top, y)], k * 2); if (i < A && j < B) idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } }
    const d = { WALL: 1 }; if (L.moss) d.MOSS = 1; const m = own(new T.Mesh(net(pos, nor, more, idx), groundMat({ uniforms: uniforms(), defines: d, side: T.DoubleSide }))); m.frustumCulled = false;
    const F = 40, g = 26, fp = [], fn = [], fm = [], fi = []; for (let j = 0; j <= g; j++) for (let i = 0; i <= F; i++) { const t = (i / F) * Math.PI * 2, f = (j / g) * 1.3; fp.push(Math.cos(t) * S.a(0) * f, 0, Math.sin(t) * S.b(0) * f); fn.push(0, 1, 0); fm.push(1, 0.92 - 0.42 * smooth(0.55, 1.05, f)); if (i < F && j < g) { const k = j * (F + 1) + i; fi.push(k, k + 1, k + F + 1, k + 1, k + F + 2, k + F + 1); } }
    own(new T.Mesh(net(new Float32Array(fp), new Float32Array(fn), new Float32Array(fm), fi), groundMat({ uniforms: uniforms(), defines: { FLOOR: 1, INNER: 1 }, side: T.DoubleSide }))).frustumCulled = false;
  }
  rods(rods, name, own, uniforms) {
    for (const c of rods) {
      const a = new T.Vector3(c.ax, c.ay, c.az), b = new T.Vector3(c.bx, c.by, c.bz), mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b), turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      if (c.mast) { const parts = []; for (let i = 0; i < 16; i++) parts.push(paintGeo(at(new T.CylinderGeometry(2.2 - i * 0.07, 2.27 - i * 0.07, len / 16, 8), 0, (i + 0.5) * (len / 16) - len / 2, 0), i % 2 ? '#f4efe6' : '#d8301c')); const m = own(new T.Mesh(join(parts), this.props)); m.position.copy(mid); m.quaternion.copy(turn); continue; }
      const g = new T.CylinderGeometry(c.r, c.r, len, 18, 26, true), p = g.attributes.position, m = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.32 * Math.abs(y / (len / 2)) ** 2 + 0.3 * (fbm(p.getX(i) * 0.3 + c.ay, y * 0.14 + p.getZ(i) * 0.3) - 0.47); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); m[i * 2] = y; m[i * 2 + 1] = 0.85; }
      g.computeVertexNormals(); g.setAttribute('more', new T.BufferAttribute(m, 2)); g.applyQuaternion(turn); g.translate(mid.x, mid.y, mid.z); own(new T.Mesh(g, groundMat({ uniforms: uniforms(), defines: { WALL: 1 } })));
    }
  }
  city(boxes, own) {
    const g = new T.BoxGeometry(1, 1, 1), m = new T.InstancedMesh(g, solid({ colors: false, pars: 'varying vec3 vL,vS,vO; varying float vK;', vert: 'vO=normal; vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vL=(position+.5)*vS; vK=fract(instanceMatrix[3].x*.317+instanceMatrix[3].z*.713);',
      frag: '' }), boxes.length);
    m.material.fragmentShader = m.material.fragmentShader.replace('varying vec3 vW', 'varying vec3 vL,vS,vO; varying float vK; float hh(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } varying vec3 vW').replace('vec3 c=lit(vC,n,1.,1.);', `vec3 c; if(abs(vO.y)>.5){ vec2 e=min(vL.xz,vS.xz-vL.xz); float rim=step(min(e.x,e.y),.7); float ac=step(.74,hh(floor(vL.xz/5.)+vK*9.))*step(.18,fract(vL.x/5.))*step(.18,fract(vL.z/5.)); c=lit(mix(vec3(.05,.055,.075),vec3(.16),max(rim,ac)),n,1.,1.)+vec3(.012,.013,.02); if(vS.y<9.)c+=vec3(.08,.06,.03); }
      else { float w=abs(vO.x)>.5?vL.z:vL.x; vec2 q=vec2(w/2.9,vL.y/3.7),i=floor(q),f=fract(q); vec2 fw=fwidth(q); float r=hh(i+vK*50.+vO.xz*7.); float row=hh(vec2(i.y,vK*31.)); float on=step(.60+.22*vK-.30*step(.86,row),r); float win=smoothstep(.10,.16,f.x)*smoothstep(.92,.86,f.x)*smoothstep(.16,.24,f.y)*smoothstep(.86,.78,f.y); float far=clamp(max(fw.x,fw.y)*1.5-.25,0.,1.); win=mix(win,.5,far); on=mix(on,.34,far*.85);
      vec3 warm=mix(vec3(1.,.62,.28),vec3(.62,.80,1.),step(.62,fract(vK*7.3+step(.93,row)*.4))); c=lit(mix(vec3(.035,.04,.06),vec3(.09,.09,.11),vK),n,1.,1.); c+=win*(on*warm*(.35+.9*hh(i+3.))+vec3(.012,.016,.03)); c+=vec3(1.,.55,.22)*.16*exp(-vL.y*.06); if(vS.y<9.)c+=vec3(.9,.6,.3)*.3; }`);
    const o = new T.Object3D(); boxes.forEach((b, i) => { const low = b.low ?? 0; o.position.set(b.x, (b.h + low) / 2, b.z); o.scale.set(b.w, b.h - low, b.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.userData.own = 1; m.frustumCulled = false; own(m);
    // red lamps on the tallest roofs and the bridges
    const tall = boxes.filter((b) => b.h > 150 || b.bridge), l = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), solid({ colors: false, frag: 'c=vec3(3.,.25,.12)*(.35+.65*step(.45,fract(uTime*.7+vW.x*.01)));' }), tall.length); tall.forEach((b, i) => { o.position.set(b.x + b.w / 2 - 1, b.h + 1.2, b.z + b.d / 2 - 1); o.scale.setScalar(0.9); o.updateMatrix(); l.setMatrixAt(i, o.matrix); }); l.frustumCulled = false; own(l);
  }
  stand(P, S, name, own, L) {
    const r = random(77), o = new T.Object3D(), less = this.q.phone ? 0.62 : 1, col = new T.Color(), sun = U.uSun.value, shadows = [];
    const put = (kind, spots, tint) => { if (!spots.length) return; const m = new T.InstancedMesh(this.model(kind), this.props, spots.length); spots.forEach((s, i) => { o.position.set(s[0], s[1] - 0.05 * s[3], s[2]); o.rotation.set(0, s[4], 0); o.scale.set(s[3] * (0.85 + 0.3 * s[5]), s[3], s[3] * (0.85 + 0.3 * s[5])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.copy(C(tint || '#ffffff')).multiplyScalar(0.72 + 0.5 * s[5])); }); m.frustumCulled = false; G.add(m); };
    const G = this.group, wide = { barn: 7, hut: 4.5, bale: 0.9, acacia: 1.7, palm: 1.2 }, high = { barn: 9, hut: 5, bale: 1.4, rock: 0.9, bush: 0.9, round: 2.8, autumn: 2.8, pine: 4.4, acacia: 2.6, palm: 3.6 };
    for (const [kind, n, lo, hi, s0, s1, tint] of STAND[name] || []) {
      const spots = []; for (let i = 0; i < n * less; i++) { const t = r(), d = lo + (hi - lo) * t ** 1.9, a = r() * 6.283, x = (S ? S.cx(S.top) : 0) + Math.cos(a) * d * (S && name === 'canyon' ? 0.8 : 1), z = (S ? S.cz(S.top) : 0) + Math.sin(a) * d * (S && name === 'canyon' ? 1.6 : 1), y = P.height(x, z); if (P.water !== undefined && y < P.water + 1) continue; if ((kind === 'round' || kind === 'autumn') && !S && d > 130 && fbm(x / 160, z / 160) < 0.45 && r() < 0.8) continue; const s = s0 + (s1 - s0) * r(); spots.push([x, y, z, s, r() * 6.28, r()]); if (d < 900 || r() < 0.3) shadows.push([x, y, z, (wide[kind] || 1) * s, (high[kind] || 2) * s]); }
      put(kind, spots, tint);
    }
    for (const [kind, n, s0, s1, tint] of BELOW[name] || []) { const spots = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 0.42 + 0.5 * Math.sqrt(r()), x = Math.cos(a) * S.a(0) * d, z = Math.sin(a) * S.b(0) * d; if (Math.hypot(x, z) < 19) continue; const s = s0 + (s1 - s0) * r(); spots.push([x, 0, z, s, r() * 6.28, r()]); shadows.push([x, 0, z, (wide[kind] || 1) * s, (high[kind] || 2) * s]); } put(kind, spots, tint); }
    if (!shadows.length) return;
    const m = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor,
      vertexShader: 'varying vec2 v; varying vec3 vW; void main(){ v=uv*2.-1.; vec4 p=instanceMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec2 v; varying vec3 vW; ${AIR} void main(){ float n=texture2D(uN,vW.xz*.09).g; float a=smoothstep(1.,.62,length(v)+(n-.5)*.35)*.52*min(1.,uSunCol.r*.5+uFlash); a*=exp(-length(vW-cameraPosition)*uDen*1.4); if(uSlab.y>0.)a*=exp(-max(0.,uSlab.x-vW.y)*uSlab.y*.7); gl_FragColor=vec4(vec3(1.-a)*vec3(1.,1.02,1.08),1.); }` }), shadows.length);
    const ex = -sun.x / sun.y, ez = -sun.z / sun.y, el = Math.hypot(ex, ez), dir = Math.atan2(-ez, ex);
    shadows.forEach((s, i) => { const len = (s[4] * el) / 2, slope = [P.height(s[0] + 2, s[2]) - P.height(s[0] - 2, s[2]), P.height(s[0], s[2] + 2) - P.height(s[0], s[2] - 2)]; const flat = S && s[1] === 0; o.position.set(s[0] + ex * s[4] * 0.55, s[1] + 0.25 + (flat ? 0 : (slope[0] * ex + slope[1] * ez) * s[4] * 0.55 / 4), s[2] + ez * s[4] * 0.55); o.rotation.set(flat ? 0 : Math.atan(slope[1] / 4), 0, flat ? 0 : -Math.atan(slope[0] / 4)); o.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), dir)); o.scale.set(s[3] + len, 1, s[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.renderOrder = 1; m.frustumCulled = false; own(m);
  }
  /* clouds hang between the plane and the ground; you fall through some of them */
  airy(L, P) {
    const c = this.clouds, r = random(31), o = new T.Object3D(), base = P.shaft ? P.shaft.top + 190 : L.space ? 1500 : L.rain ? 520 : this.name === 'city' ? 560 : 430, tall = L.space ? 700 : L.rain ? 420 : 260; c.count = L.clouds;
    for (let i = 0; i < L.clouds; i++) { const g = Math.floor(i / 4), rr = random(g + 40), a = g * 2.4 + rr(), d = (g < 2 ? 60 : 160) + rr() * 620, s = (90 + r() * 130) * (g < 2 ? 0.7 : 1.3); o.position.set(Math.cos(a) * d + (r() - 0.5) * 120, base + rr() * tall + r() * 30, Math.sin(a) * d + (r() - 0.5) * 120); o.scale.setScalar(s); o.updateMatrix(); c.setMatrixAt(i, o.matrix); c.q.set([r() * 6, 0.62, 0, 0], i * 4); c.tint.set([1, 1, 1, L.rain ? 0.75 : 0.9], i * 4); }
    c.instanceMatrix.needsUpdate = true; c.geometry.attributes.q.needsUpdate = c.geometry.attributes.tint.needsUpdate = true;
  }
}
