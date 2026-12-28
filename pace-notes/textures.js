/* Pace Notes: every surface is drawn by the graphics card while the game loads, from noise.
   Each surface gives two pictures: color with roughness, and normal with ambient occlusion and height. */
import * as T from './three.js?v=94707d39';

export const NOISE = /* glsl */ `
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); 
  return mix(mix(h1(mod(i,n)),h1(mod(i+vec2(1,0),n)),f.x),mix(h1(mod(i+vec2(0,1),n)),h1(mod(i+vec2(1,1),n)),f.x),f.y); }
float fbm(vec2 p,float n){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p,n); p*=2.; n*=2.; a*=.5; p+=17.; } return s; }
// stones: x height of the stone here, y its own random number, z how near its middle
vec3 stones(vec2 p,float n,float fill){ vec2 i=floor(p),f=fract(p); float best=0.; vec3 r=vec3(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,n),o=h2(c+3.1); float q=h1(c+9.7); if(q>fill)continue;
    vec2 d=g+.15+.7*o-f; float a=h1(c+5.3)*6.283; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; d.x*=1.+.7*h1(c+1.7);
    float R=.22+.30*h1(c+7.9),l=(abs(d.x)+abs(d.y))*.35+length(d)*.65,h=R*sqrt(max(0.,1.-l*l/(R*R))); if(h>best){best=h;r=vec3(h,h1(c+2.3),1.-l/R);} }
  return r; }
`;
/* each surface: float height(vec2 p) and vec4 paint(vec2 p, float h, float ao), p from 0 to 1 */
const SURF = {
  gravel: /* glsl */ `
    float height(vec2 p){ float s=stones(p*14.,14.,.5).x*.95, m=stones(p*30.+.3,30.,.85).x*.62, t=stones(p*66.,66.,.95).x*.34;
      return max(max(s,m),t)+fbm(p*8.,8.)*.16+vn(p*200.,200.)*.03; }
    vec4 paint(vec2 p,float h,float ao){ vec3 s=stones(p*14.,14.,.5),m=stones(p*30.+.3,30.,.85); m.x*=.62; s.x*=.95; vec3 k=s.x>m.x?s:m;
      float on=smoothstep(.08,.2,k.x); vec3 dirt=mix(vec3(.235,.185,.135),vec3(.34,.275,.205),fbm(p*10.,10.))*(.8+.4*vn(p*180.,180.));
      vec3 rock=mix(mix(vec3(.28,.265,.25),vec3(.46,.43,.39),k.y),vec3(.36,.26,.19),step(.78,fract(k.y*7.3)))*(.78+.4*vn(p*90.,90.));
      return vec4(mix(dirt,rock,on*.85)*(.45+.55*ao),mix(.93,.74,on)); }`,
  packed: /* glsl */ `
    float height(vec2 p){ return stones(p*40.,40.,.32).x*.30+stones(p*90.,90.,.5).x*.13+fbm(p*6.,6.)*.30+vn(p*vec2(120.,120.),120.)*.04; }
    vec4 paint(vec2 p,float h,float ao){ vec3 k=stones(p*40.,40.,.32); float on=smoothstep(.1,.22,k.x);
      vec3 dirt=mix(vec3(.225,.175,.125),vec3(.335,.27,.20),fbm(p*6.,6.))*(.86+.28*vn(p*160.,160.));
      return vec4(mix(dirt,mix(vec3(.30,.27,.24),vec3(.44,.41,.37),k.y),on*.7)*(.6+.4*ao),mix(.88,.72,on)); }`,
  forest: /* glsl */ `
    float needles(vec2 p){ float s=0.; for(int i=0;i<4;i++){ float a=float(i)*.83+.4; vec2 d=vec2(cos(a),sin(a)); // short strokes, laid every way
      vec2 q=p*24.+float(i)*7.; vec2 c=floor(q),f=fract(q)-.5; float b=h1(mod(c,24.)+float(i))*6.283; f=mat2(cos(b),sin(b),-sin(b),cos(b))*f; s=max(s,smoothstep(.09,.0,abs(f.x))*smoothstep(.5,.3,abs(f.y))*(.5+.5*h1(mod(c,24.)+4.))); } return s; }
    float moss(vec2 p){ return smoothstep(.42,.62,fbm(p*4.+3.,4.)); }
    float height(vec2 p){ float m=moss(p); return fbm(p*7.,7.)*.55+mix(needles(p)*.12+stones(p*9.,9.,.12).x*.7,.18+.34*vn(p*48.,48.)+.16*vn(p*110.,110.),m); }
    vec4 paint(vec2 p,float h,float ao){ float m=moss(p),n=needles(p),t=vn(p*48.,48.);
      vec3 soil=mix(vec3(.10,.068,.042),vec3(.19,.125,.072),fbm(p*16.,16.)); soil=mix(soil,vec3(.33,.20,.10),n*.75);
      float lf=stones(p*17.+.5,17.,.16).x; vec2 q=h2(mod(floor(p*17.+.5),17.)); soil=mix(soil,mix(vec3(.52,.30,.07),vec3(.36,.16,.05),q.x),smoothstep(.05,.12,lf));
      vec3 g=mix(vec3(.075,.095,.026),vec3(.20,.215,.062),t*.7+.3*vn(p*110.,110.));
      return vec4(mix(soil,g,m)*(.4+.6*ao),mix(.92,.97,m)); }`,
};
const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
let quad, cam, scene;
/* a material that fills a picture; keep it and paint with it as often as needed */
export const screen = (frag, uniforms = {}) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
export function paint(renderer, target, frag, uniforms = {}) {
  if (!quad) { quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene = new T.Scene(); scene.add(quad); }
  const mat = typeof frag === 'string' ? screen(frag, uniforms) : frag;
  quad.material = mat;
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(was);
  if (typeof frag === 'string') mat.dispose();
}
/* step is waited for after each picture, so the loading bar can move */
export async function surfaces(renderer, size, sharp, step) {
  const out = {};
  for (const [name, code] of Object.entries(SURF)) {
    const make = (main) => {
      const rt = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: sharp });
      paint(renderer, rt, `precision highp float; varying vec2 v; ${NOISE} ${code}
        void main(){ float e=1.5/${size.toFixed(1)}, h=height(v), hx=height(v+vec2(e,0)), hy=height(v+vec2(0,e)), hX=height(v-vec2(e,0)), hY=height(v-vec2(0,e)); float w=6./${size.toFixed(1)};
          float around=(height(v+vec2(w,w))+height(v+vec2(-w,w))+height(v+vec2(w,-w))+height(v+vec2(-w,-w)))*.25; float ao=clamp(1.-(around-h)*1.7,.15,1.);
          ${main} }`);
      return rt.texture;
    };
    // colors are stored as square roots, so dark ones keep their detail
    const color = make('vec4 c=paint(v,h,ao); gl_FragColor=vec4(sqrt(c.rgb),c.a);'); await step(); out[name] = { color, normal: make('vec2 n=vec2(hX-hx,hY-hy)*2.2; gl_FragColor=vec4(n/sqrt(1.+dot(n,n))*.5+.5,h*.8,ao);') }; await step();
  }
  return out;
}
