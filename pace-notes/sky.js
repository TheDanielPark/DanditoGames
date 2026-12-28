/* Pace Notes: the sky and the light. One function gives every color for a moment of the evening,
   the sky is painted into a high dynamic range picture, and that picture lights everything. */
import * as T from './three.js?v=94707d39';
import { NOISE, paint, screen } from './textures.js?v=0ed388e1';

/* Shared by every material, so one change reaches all of them */
export const U = {
  uSun: { value: new T.Vector3(0, 0.4, -1).normalize() }, uSunCol: { value: new T.Color() }, uAmb: { value: new T.Color() }, uAmbLow: { value: new T.Color() },
  uFog: { value: new T.Color() }, uFogSun: { value: new T.Color() }, uFogDen: { value: 0.0042 }, uTime: { value: 0 },
  uHead: { value: 0 }, uHeadPos: { value: new T.Vector3() }, uHeadDir: { value: new T.Vector3(0, 0, -1) },
};
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
/* now: 0 late afternoon, 1 sunset, 2 dusk, 3 night */
const HOURS = [
  { up: 0.36, sun: [5.4, 4.1, 2.75], top: [0.13, 0.26, 0.56], low: [0.62, 0.72, 0.84], glow: [1.5, 1.05, 0.6], cloud: [1.25, 1.12, 0.98], dark: [0.42, 0.47, 0.56], amb: [0.66, 0.73, 0.84], fog: [0.50, 0.58, 0.66], fogSun: [1.55, 1.15, 0.72], den: 0.0037, exp: 1.12, head: 0 },
  { up: 0.15, sun: [5.6, 2.75, 1.05], top: [0.13, 0.20, 0.42], low: [0.95, 0.62, 0.40], glow: [2.4, 1.05, 0.35], cloud: [1.55, 0.80, 0.46], dark: [0.30, 0.27, 0.36], amb: [0.48, 0.47, 0.60], fog: [0.52, 0.42, 0.40], fogSun: [2.0, 0.95, 0.42], den: 0.0046, exp: 1.15, head: 0.12 },
  { up: 0.055, sun: [0.55, 0.22, 0.12], top: [0.035, 0.065, 0.16], low: [0.30, 0.20, 0.20], glow: [0.62, 0.22, 0.10], cloud: [0.20, 0.13, 0.15], dark: [0.055, 0.06, 0.09], amb: [0.13, 0.155, 0.24], fog: [0.105, 0.105, 0.135], fogSun: [0.34, 0.16, 0.10], den: 0.0060, exp: 1.6, head: 0.8 },
  { up: 0.30, sun: [0.055, 0.075, 0.12], top: [0.006, 0.010, 0.024], low: [0.020, 0.027, 0.046], glow: [0.03, 0.036, 0.05], cloud: [0.028, 0.034, 0.05], dark: [0.008, 0.010, 0.016], amb: [0.022, 0.030, 0.052], fog: [0.012, 0.016, 0.026], fogSun: [0.02, 0.026, 0.038], den: 0.0065, exp: 2.0, head: 1 },
];
export function light(now) {
  const i = Math.min(2, Math.floor(now)), f = Math.min(1, now - i), a = HOURS[i], b = HOURS[i + 1], o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? mix(a[k], b[k], f) : a[k] + (b[k] - a[k]) * f;
  return o;
}
const SKY = /* glsl */ `precision highp float; varying vec2 v; ${NOISE}
uniform vec3 sunDir,top,low,glow,cloud,dark,sunCol; uniform float stars,trees; 
float cl(vec2 p){ float q=fbm(p*1.1,512.); return smoothstep(.47,.80,fbm(p+q*1.4,512.)*.82+.22*fbm(p*4.3+9.,512.)); }
void main(){ float a=(v.x-.5)*6.2831853,e=(v.y-.5)*3.14159265; vec3 d=vec3(cos(e)*sin(a),sin(e),-cos(e)*cos(a)); // the middle of the picture looks along -z
  float u=max(d.y,0.),s=max(dot(d,sunDir),0.);
  vec3 c=mix(low,top,pow(smoothstep(-.02,.75,u),.52)); c+=glow*(pow(s,6.)*.28+pow(s,40.)*.55+pow(s,400.)*1.6)*(1.-.35*u);
  if(d.y>.012){ vec2 p=d.xz/(d.y+.11)*1.15+31.; float k=cl(p),k2=cl(p+sunDir.xz*.22); float lit=clamp(1.-(k2-.25*k)*1.05,0.,1.);
    vec3 cc=mix(dark,cloud,lit)+glow*pow(s,9.)*.7*(1.-k*.55); float hi=smoothstep(.5,.78,fbm(vec2(p.x*.9+p.y*.35,p.y*.28)*1.3+77.,512.))*.42;
    c=mix(c,cloud*.95+glow*pow(s,5.)*.4,hi*smoothstep(.02,.2,d.y)); c=mix(c,cc,k*smoothstep(.012,.16,d.y)*.93); }
  if(stars>0.&&d.y>0.){ vec2 q=v*vec2(900.,450.); vec2 i=floor(q); float r=h1(i); vec2 o=fract(q)-.5; c+=stars*step(.988,r)*smoothstep(.25,.0,length(o))*vec3(.5,.55,.7)*(r-.985)*60.*smoothstep(.05,.3,d.y); }
  if(trees>0.){ // for lighting only: a dark treeline and the ground
    float line=.20+.10*fbm(vec2(v.x*30.,1.),30.)+.10*vn(vec2(v.x*160.,2.),160.); float t=smoothstep(line+.02,line-.02,d.y); vec3 g=mix(low,top,.4); 
    c=mix(c,g*vec3(.10,.12,.055)*(1.+1.2*s)+sunCol*.006,t); c=mix(c,g*vec3(.26,.21,.15)+sunCol*vec3(.032,.026,.018),smoothstep(.0,-.12,d.y)); }
  else c=mix(c,low*.8,smoothstep(.0,-.05,d.y));
  gl_FragColor=vec4(max(c,0.),1.); }`;

const STRIPS = 8;
export class Sky {
  constructor(renderer, scene, size) {
    this.r = renderer; this.scene = scene; this.asked = -1; this.side = -0.42;
    const rt = (w) => new T.WebGLRenderTarget(w, w / 2, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearFilter });
    this.views = [rt(size), rt(size)]; this.mat = screen(SKY, Object.fromEntries(['sunDir', 'top', 'low', 'glow', 'cloud', 'dark', 'sunCol'].map((k) => [k, { value: new T.Vector3() }]).concat([['stars', { value: 0 }], ['trees', { value: 0 }]]))); this.env = rt(256); this.env.texture.mapping = T.EquirectangularReflectionMapping;
    this.pm = new T.PMREMGenerator(renderer);
    this.dome = new T.Mesh(new T.SphereGeometry(800, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { map: (this.seen = { value: this.views[0].texture }), ...U },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D map; uniform vec3 uSun,uSunCol,uFog,uFogSun; varying vec3 d; void main(){ vec3 n=normalize(d); float a=atan(n.x,-n.z)/6.2831853+.5; 
        vec3 c=textureLod(map,vec2(a,asin(clamp(n.y,-1.,1.))/3.14159265+.5),0.).rgb; float s=dot(n,uSun); c+=uSunCol*smoothstep(.99965,.9999,s)*14.;
        c=mix(c,mix(uFog,uFogSun,pow(max(s,0.),8.)),smoothstep(.16,.0,n.y)*.8); gl_FragColor=vec4(min(c,vec3(60.)),1.); }`,
    }));
    this.dome.renderOrder = 5; this.dome.frustumCulled = false; scene.add(this.dome);
    this.sun = new T.DirectionalLight(0xffffff, 1); scene.add(this.sun, this.sun.target);
  }
  /* The colors of the light change every frame, which costs nothing */
  tint(now) {
    const L = (this.L = light(now)), side = this.side; // side is where the sun stands, left or right of straight ahead
    U.uSun.value.set(Math.sin(side), Math.tan(L.up), -Math.cos(side)).normalize(); U.uSunCol.value.setRGB(...L.sun); U.uAmb.value.setRGB(...L.amb); U.uAmbLow.value.setRGB(L.amb[0] * 0.34 + L.sun[0] * 0.022, L.amb[1] * 0.3 + L.sun[1] * 0.018, L.amb[2] * 0.2 + L.sun[2] * 0.012);
    U.uFog.value.setRGB(...L.fog); U.uFogSun.value.setRGB(...L.fogSun); U.uFogDen.value = L.den; U.uHead.value = L.head;
    this.sun.color.setRGB(...L.sun); this.sun.intensity = 1;
  }
  /* Painting the sky again is real work, so it goes a strip a frame onto a spare picture, which then takes over.
     The shader is made once: making it again each time stopped the game for a moment */
  queue(now) { if (Math.abs(now - this.asked) < 0.012) return; this.asked = now; this.jobs = Array.from({ length: STRIPS + 2 }, (_, i) => i); }
  work() {
    if (!this.jobs?.length) return;
    const job = this.jobs.shift(), L = light(this.asked), u = this.mat.uniforms;
    u.sunDir.value.set(Math.sin(this.side), Math.tan(L.up), -Math.cos(this.side)).normalize(); for (const k of ['top', 'low', 'glow', 'cloud', 'dark']) u[k].value.set(...L[k]); u.sunCol.value.set(...L.sun);
    u.stars.value = Math.max(0, this.asked - 1.8); u.trees.value = job < STRIPS ? 0 : 1;
    if (job < STRIPS) {
      const v = this.views[1], h = v.height / STRIPS; v.scissorTest = true; v.scissor.set(0, job * h, v.width, h); paint(this.r, v, this.mat);
      if (job === STRIPS - 1) { this.views.reverse(); this.seen.value = this.views[0].texture; }
    } else if (job === STRIPS) paint(this.r, this.env, this.mat);
    else { this.made = this.pm.fromEquirectangular(this.env.texture, this.made); this.scene.environment = this.made.texture; }
  }
  set(now) { this.tint(now); this.queue(now); while (this.jobs?.length) this.work(); }
}

/* ---------- pieces every shader shares ---------- */
export const FOG_PARS = /* glsl */ `
uniform vec3 uSun,uSunCol,uAmb,uAmbLow,uFog,uFogSun,uHeadPos,uHeadDir; uniform float uFogDen,uHead,uTime;
vec3 fogged(vec3 c,vec3 rel){ float l=length(rel); vec3 d=rel/l; float low=exp(-max(0.,rel.y)*.012); float f=1.-exp(-pow(l*uFogDen,1.35)*low); float s=pow(max(dot(d,uSun),0.),7.); return mix(c,mix(uFog,uFogSun,s),f); }
// the car's lamps: a wide low beam and a long one. at and dir are in the world, measured from the camera
vec3 lamps(vec3 rel){ if(uHead<=0.)return vec3(0); vec3 q=rel-uHeadPos; float l=length(q); vec3 d=q/l; float a=dot(d,uHeadDir); vec3 r=normalize(cross(uHeadDir,vec3(0,1,0))); float x=dot(d,r),y=d.y-uHeadDir.y;
  float wide=exp(-x*x*3.6-y*y*26.)*smoothstep(.10,-.02,y),spot=exp(-(x*x+y*y*1.6)*70.); return a<=0.?vec3(0):vec3(1.,.95,.86)*uHead*(wide*1400./(l*l+240.)+spot*17000./(l*l+900.)); }`;
export const wire = (mat, more = {}, edit) => {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, more);
    s.vertexShader = s.vertexShader.replace('#include <fog_pars_vertex>', 'varying vec3 vRel;').replace('#include <fog_vertex>', 'vRel=mvPosition.xyz*mat3(viewMatrix);');
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', 'varying vec3 vRel;' + FOG_PARS).replace('#include <fog_fragment>', 'gl_FragColor.rgb=fogged(gl_FragColor.rgb,vRel);')
      .replace('#include <lights_fragment_end>', `{ float hn=max(dot(normal,normalize((viewMatrix*vec4(uHeadPos-vRel,0.)).xyz)),0.); reflectedLight.directDiffuse+=lamps(vRel)*(.25+.75*hn)*diffuseColor.rgb*.3183; }
      #include <lights_fragment_end>`);
    edit?.(s);
  };
  mat.customProgramCacheKey = () => (mat.name || '') + (edit ? edit.toString().length : 0);
  return mat;
};
