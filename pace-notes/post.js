/* Pace Notes: what the camera does to the picture. Motion blur, glow, sun shafts through the trees,
   water and cracks on the windscreen, and the film look at the end. */
import * as T from './three.js?v=94707d39';
import { paint, NOISE } from './textures.js?v=0ed388e1';
import { U } from './sky.js?v=16063409';

export class Lens {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    this.full = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: q.samples, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    const small = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.a = small(); this.b = small(); this.c = small(); this.d = small(); this.e = small(); this.film = small();
    const mat = (frag, uniforms, defines = {}) => new T.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; varying vec2 v;' + frag, uniforms, defines, depthTest: false, depthWrite: false });
    const t = (v = null) => ({ value: v });
    this.bright = mat(`uniform sampler2D map,dep; uniform vec2 px; void main(){ vec3 c=vec3(0); for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2),float(i/2))*2.-1.; c+=min(texture2D(map,v+o*px).rgb,vec3(14.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); 
      float sky=step(.99999,texture2D(dep,v).r); gl_FragColor=vec4(c*smoothstep(.9,2.6,l),sky*min(l,3.)); }`, { map: t(this.full.texture), dep: t(this.full.depthTexture), px: t(new T.Vector2()) });
    this.blur = mat('uniform sampler2D map; uniform vec2 dir; void main(){ vec4 c=texture2D(map,v)*.2270; c+=(texture2D(map,v+dir*1.385)+texture2D(map,v-dir*1.385))*.3162; c+=(texture2D(map,v+dir*3.231)+texture2D(map,v-dir*3.231))*.0703; gl_FragColor=c; }', { map: t(), dir: t(new T.Vector2()) });
    this.rays = mat(`uniform sampler2D map; uniform vec2 sun; uniform float len; float n(vec2 p){ return fract(52.98*fract(dot(p,vec2(.0671,.00584)))); }
      void main(){ vec2 d=(sun-v)*len/14.,p=v+d*n(gl_FragCoord.xy); float s=0.,w=1.; for(int i=0;i<14;i++){ s+=texture2D(map,p).a*w*step(0.,p.x)*step(p.x,1.)*step(p.y,1.); p+=d; w*=.93; } gl_FragColor=vec4(s/9.); }`, { map: t(), sun: t(new T.Vector2()), len: t(0.8) });
    this.last = mat(/* glsl */ `
      uniform sampler2D map,dep,glow,wide,shaft,film_; uniform mat4 back; uniform vec2 px,asp; uniform vec3 rayCol; uniform float amt,exposure,wet,wetAge,crack,seed,time,grey,dark,near,far,flash,grain; ${NOISE}
      float lin(float z){ return near*far/(far-z*(far-near)); }
      // drops on the glass: xy bends the view, z is how much water is here
      vec3 drops(vec2 p,float n,float fill){ vec2 q=p*n; q.y+=0.; vec2 i=floor(q); vec3 r=vec3(0); vec2 o=h2(i+seed),f=fract(q)-.5; float on=step(h1(i*1.7+seed),fill); vec2 d=f-(o-.5)*.55; d.y*=.82; float R=.10+.24*h1(i+3.3),l=length(d); float m=smoothstep(R,R*.55,l)*on; return vec3(d/R*m,m); }
      float cracks(vec2 p,out vec2 off){ vec2 q=p-vec2(.52+.1*sin(seed),.10); float r=length(q),a=atan(q.y,q.x); float c=0.; off=vec2(0);
        float n=17.; float k=a/6.2831853*n+seed; float i=floor(k); float j=(h1(vec2(mod(i,n),seed))-.5)*.6; float rr=r*11.,ri=floor(rr); float w=(mix(h1(vec2(ri,mod(i,n)+seed)),h1(vec2(ri+1.,mod(i,n)+seed)),fract(rr))-.5)*.30; float l=abs(fract(k)-.5-j*.5-w)*r*6.28/n; float long_=.18+1.1*h1(vec2(mod(i,n)+3.,seed));
        c=smoothstep(.0021,.0004,l)*step(r,long_*crack); for(int z=1;z<5;z++){ float R=.05*float(z*z)*.55+.05+.030*(abs(fract(a*1.6+float(z)*.37)-.5)-.25); c=max(c,smoothstep(.0018,.0004,abs(r-R))*step(.38,h1(vec2(floor(k),float(z)+seed)))*step(R,crack*.8)); }
        c=max(c,smoothstep(.05,.0,r)*.7*step(.01,crack)); off=vec2(h1(vec2(i,1.))-.5,h1(vec2(i,2.))-.5)*.012*step(.01,crack)*step(r,long_*crack); return c; }
      vec3 film(vec3 x){ x*=.62; vec3 a=x*(x*2.51+.03),b=x*(x*2.43+.59)+.14; return clamp(a/b,0.,1.); }
      void main(){ vec2 u=v; float z=texture2D(dep,v).r,l=lin(z); float glass=smoothstep(1.9,2.6,l); vec3 add=vec3(0); float cr=0.;
        if(glass>.5&&wet>.003){ vec2 p=v*asp; p.y+=0.; vec3 a=drops(p+vec2(0.,wetAge*.015),16.,wet*.75),b=drops(p*1.+7.3,34.,wet*.9),c=drops(p+3.1,70.,wet); vec3 s=a; if(b.z>s.z)s=b; if(c.z>s.z)s=vec3(c.xy*.6,c.z*.8);
          float sheet=max(0.,wet-.72)*2.4; vec2 f=vec2(vn(p*vec2(14.,5.)+vec2(0.,wetAge*5.),512.)-.5,vn(p*vec2(12.,6.)+vec2(9.,wetAge*6.),512.)-.5); u-=s.xy*.055+f*sheet*.09; add+=.05*s.z*max(0.,s.y+.2)*exposure*0.6; }
        if(glass>.5&&crack>0.){ vec2 o; cr=cracks((v-vec2(.5,.45))*asp+vec2(.5,.2),o); u+=o; }
        vec3 c; 
        #if TAPS > 0
        vec2 mv=vec2(0); if(l>2.2){ vec4 p=back*vec4(v*2.-1.,z*2.-1.,1.); mv=(v-(p.xy/p.w*.5+.5))*amt; float m=length(mv*asp); mv*=min(1.,.075/max(m,1e-5)); }
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec4 sum=vec4(texture2D(map,u).rgb,1.);
        for(int i=0;i<TAPS;i++){ vec2 q=u+mv*((float(i)+.5+j)/float(TAPS)-.5); float dz=lin(texture2D(dep,q).r); float w=step(2.2,dz); sum+=vec4(min(texture2D(map,q).rgb,vec3(20.)),1.)*w; } c=l>2.2?sum.rgb/sum.a:texture2D(map,u).rgb;
        #else
        c=texture2D(map,u).rgb;
        #endif
        c+=add; vec4 fl=texture2D(film_,v); c=mix(c,fl.rgb,fl.a*glass); c=mix(c,vec3(dot(c,vec3(.3)))+.45,cr*.85);
        c+=texture2D(glow,v).rgb*.16+texture2D(wide,v).rgb*.13; c+=rayCol*texture2D(shaft,v).r*mix(.45,1.,glass);
        c*=exposure; vec2 q=(v-.5)*vec2(1.,.82); c*=1.-.5*pow(length(q)*1.18,3.2);
        c=film(c); // grade: cool shadows, warm lights, a little more contrast
        float y=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,c*vec3(.93,1.0,1.10)+vec3(.0,.003,.010),(1.-smoothstep(.0,.42,y))*.75); c=mix(c,c*vec3(1.045,1.0,.93),smoothstep(.35,.95,y)); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.04*(1.-grey)); c=mix(c,c*c*(3.-2.*c),.16);
        c=mix(c*1.055*pow(max(c,1e-5),vec3(1./2.4-1.))-.055,c*12.92,step(c,vec3(.0031308)));
        c+=(h1(gl_FragCoord.xy+fract(time)*91.)-.5)*grain; c*=1.-dark; c+=flash; gl_FragColor=vec4(c,1.); }`,
      { map: t(this.full.texture), dep: t(this.full.depthTexture), glow: t(this.a.texture), wide: t(this.c.texture), shaft: t(this.e.texture), film_: t(this.film.texture), back: t(new T.Matrix4()), px: t(new T.Vector2()), asp: t(new T.Vector2(1, 1)), rayCol: t(new T.Color()), amt: t(0), exposure: t(1), wet: t(0), wetAge: t(0), crack: t(0), seed: t(1), time: U.uTime, grey: t(0), dark: t(0), near: t(0.05), far: t(900), flash: t(0), grain: t(0.022) }, { TAPS: q.taps });
    this.was = new T.Matrix4(); this.now = new T.Matrix4(); this.eye = new T.Vector3(); this.first = true;
  }
  size(w, h) {
    this.full.setSize(w, h); const s = (t, k) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)));
    s(this.a, 4); s(this.b, 4); s(this.c, 12); s(this.d, 12); s(this.e, 4); s(this.film, 2); this.w = w; this.h = h;
    this.bright.uniforms.px.value.set(1 / w, 1 / h); const u = this.last.uniforms; u.px.value.set(1 / w, 1 / h); u.asp.value.set(w / h, 1); this.first = true;
  }
  /* every step once, so nothing has to be prepared during a run */
  warm(scene, cam, pane) { this.draw(scene, cam, 1 / 60, pane); this.rays.uniforms.map.value = this.a.texture; paint(this.r, this.e, this.rays); this.first = true; }
  draw(scene, cam, dt, pane) {
    const r = this.r, u = this.last.uniforms;
    r.setRenderTarget(this.full); r.clear(); r.render(scene, cam);
    if (pane) { r.setRenderTarget(this.film); r.setClearColor(0, 0); r.clear(); r.render(pane, cam); }
    r.setRenderTarget(null);
    // glow
    paint(r, this.a, this.bright);
    const sun = U.uSun.value.clone().multiplyScalar(500).add(cam.position).project(cam), f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(U.uSun.value);
    this.rays.uniforms.map.value = this.a.texture; this.rays.uniforms.sun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
    const k = f > 0.15 ? Math.min(1, (f - 0.15) * 2.2) : 0; if (k > 0) paint(r, this.e, this.rays);
    u.rayCol.value.copy(U.uFogSun.value).multiplyScalar(0.2 * k);
    const pass = (from, to, x, y) => { this.blur.uniforms.map.value = from.texture; this.blur.uniforms.dir.value.set(x / to.width, y / to.height); paint(r, to, this.blur); };
    pass(this.a, this.b, 1, 0); pass(this.b, this.a, 0, 1); pass(this.a, this.d, 1, 0); pass(this.d, this.c, 0, 1); pass(this.c, this.d, 2, 0); pass(this.d, this.c, 0, 2);
    // where each point was one frame ago, for the motion blur. Measured from the camera, so far-off numbers stay exact
    const m = cam.matrixWorld.elements, shift = new T.Matrix4().makeTranslation(m[12] - this.eye.x, m[13] - this.eye.y, m[14] - this.eye.z), rot = cam.matrixWorld.clone().setPosition(0, 0, 0), inv = rot.clone().multiply(cam.projectionMatrixInverse);
    this.now.copy(cam.projectionMatrix).multiply(rot.clone().invert());
    if (this.first) { this.was.copy(this.now); shift.identity(); this.first = false; }
    u.back.value.copy(this.was).multiply(shift).multiply(inv); this.was.copy(this.now); this.eye.set(m[12], m[13], m[14]);
    u.amt.value = Math.min(2.2, (1 / 60 / Math.max(dt, 0.004)) * 0.62); u.near.value = cam.near; u.far.value = cam.far;
    paint(r, null, this.last);
  }
}
