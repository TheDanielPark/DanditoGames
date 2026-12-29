/* Pull Late: the light and the air, shared by everything that is drawn. No post effects, so phones stay cool:
   each material lights itself, adds the haze and does its own final colors. */
import * as T from './three.js?v=14dc3b25';
export const U = {
  uSun: { value: new T.Vector3(0.26, 1, 0.35).normalize() }, uSunCol: { value: new T.Color() }, uAmb: { value: new T.Color() }, uLow: { value: new T.Color() },
  uFog: { value: new T.Color() }, uFogSun: { value: new T.Color() }, uDen: { value: 0.0002 }, uSlab: { value: new T.Vector3(-9999, 0, 0) }, uSlabCol: { value: new T.Color() },
  uFlash: { value: 0 }, uTime: { value: 0 }, uExp: { value: 1 }, uGlow: { value: 0 }, uN: { value: null },
};
export const AIR = /* glsl */ `
uniform vec3 uSun,uSunCol,uAmb,uLow,uFog,uFogSun,uSlab,uSlabCol; uniform float uDen,uFlash,uTime,uExp,uGlow; uniform sampler2D uN;
vec3 lit(vec3 alb,vec3 n,float sh,float ao){ float d=max(dot(n,uSun),0.); vec3 amb=mix(uLow,uAmb,n.y*.5+.5); return alb*(uSunCol*d*sh+amb*ao+uFlash*vec3(1.5,1.7,2.1)*(.35+.65*d)); }
vec3 air(vec3 c,vec3 wp){ vec3 rel=wp-cameraPosition; float l=length(rel); vec3 d=rel/l; float s=pow(max(dot(d,uSun),0.),6.);
  c=mix(mix(uFog,uFogSun,s)+uFlash*vec3(.10,.12,.17),c,exp(-l*uDen*exp(-max(0.,min(wp.y,cameraPosition.y))*.0006)));
  if(uSlab.y>0.){ float a=cameraPosition.y,b=wp.y,t=uSlab.x; vec2 e=a>t&&b<t?cameraPosition.xz+rel.xz*(a-t)/(a-b):cameraPosition.xz; float w=texture2D(uN,e*.0013+uTime*.0015).r*.6+texture2D(uN,e*.0061-uTime*.002).a*.4; t+=(w-.5)*46.;
    float lo=min(a,b),hi=max(a,b),k=clamp((min(hi,t)-lo)/max(hi-lo,.01),0.,1.); float tau=l*k*uSlab.y; c=mix(uSlabCol*(.36+1.15*w)+uSunCol*.05*s,c,exp(-tau)); }
  return c; }
vec3 film(vec3 x){ x*=uExp*.62; vec3 c=clamp((x*(x*2.51+.03))/(x*(x*2.43+.59)+.14),0.,1.); float y=dot(c,vec3(.21,.72,.07)); c=mix(vec3(y),c,1.12); return pow(max(c,0.),vec3(1./2.2)); }`;
const VERT = /* glsl */ `varying vec3 vW,vN,vC; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
#ifdef USE_COLOR
vC=color;
#endif
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
vC*=instanceColor;
#endif
MORE
p=modelMatrix*p; vW=p.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*p; }`;
/* the plain material: colors come from the shape and the instance */
export const solid = (o = {}) => new T.ShaderMaterial({
  uniforms: { ...U, shine: { value: o.shine || 0 }, glow: { value: o.glow || 0 }, ...(o.uniforms || {}) }, vertexColors: o.colors !== false, side: o.side ?? T.FrontSide,
  vertexShader: (o.pars || '') + VERT.replace('MORE', o.vert || ''),
  fragmentShader: `varying vec3 vW,vN,vC; uniform float shine,glow; ${AIR} void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; vec3 v=normalize(cameraPosition-vW); vec3 c=lit(vC,n,1.,1.); float f=pow(1.-max(dot(n,v),0.),4.);
    c+=shine*(pow(max(dot(reflect(-uSun,n),v),0.),40.)*uSunCol*.7+f*uAmb*.5)+uAmb*f*.10+vC*glow; ${o.frag || ''} vec3 e=air(c,vW); ${o.clear ? 'e=mix(c,e,.22);' : ''} gl_FragColor=vec4(film(e),1.); }`,
});
/* a flat dark shape that darkens each spot only once, however many parts cover it */
export const shade = (o = {}) => new T.ShaderMaterial({ uniforms: { ...U, dark: { value: new T.Color(0.1, 0.12, 0.16) }, k: { value: 1 } }, transparent: true, depthWrite: false, depthTest: o.test ?? false, blending: T.CustomBlending, blendEquation: T.MinEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
  vertexShader: 'varying vec3 vW; void main(){ vec4 p=vec4(position,1.); p=modelMatrix*p; vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 vW; uniform vec3 dark; uniform float k; ${AIR} void main(){ gl_FragColor=vec4(mix(vec3(1.),film(air(dark,vW)),k),1.); }` });
/* soft round puffs and clouds that always face the camera. p: where, s: size, turn, see-through */
export const puffs = (n, frag, more = {}) => {
  const g = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { ...U, ...more }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 q; attribute vec4 tint; varying vec2 v; varying vec3 vW; varying vec4 vT; varying float vD,vR; void main(){ v=uv*2.-1.; vT=tint; vR=q.x; vec3 c=instanceMatrix[3].xyz; float s=length(instanceMatrix[0].xyz); float a=q.x; vec2 o=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*vec2(1.,q.y)*s;
      vec4 m=viewMatrix*vec4(c,1.); vD=-m.z; m.xy+=o; vW=c+(inverse(viewMatrix)*vec4(o,0.,0.)).xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 v; varying vec3 vW; varying vec4 vT; varying float vD,vR; ${AIR} ${frag}` }), n);
  const q = new Float32Array(n * 4), tint = new Float32Array(n * 4); g.geometry.setAttribute('q', new T.InstancedBufferAttribute(q, 4)); g.geometry.setAttribute('tint', new T.InstancedBufferAttribute(tint, 4)); g.frustumCulled = false; g.q = q; g.tint = tint; return g;
};
export const CLOUD = `void main(){ float r=length(v); vec2 u=v*.21+vR*3.7; float n=texture2D(uN,u).r*.65+texture2D(uN,u*2.7).a*.35; float a=smoothstep(1.,.25,r+(.5-n)*1.5)*vT.a*smoothstep(8.,55.,vD); if(a<.01)discard; float up=clamp(v.y*.5+.5+(n-.5)*.9,0.,1.); vec3 c=mix(uAmb*.75+uFog*.2,uSunCol*.34+uAmb*.62,up)+uFlash*vec3(.8,.9,1.1); gl_FragColor=vec4(film(air(c,vW)),a); }`;
export const PUFF = `void main(){ float r=length(v); float n=texture2D(uN,v*.15+vR).r; float a=smoothstep(1.,.35,r+(.5-n)*1.1)*vT.a; if(a<.01)discard; vec3 c=vT.rgb*(uSunCol*.45+uAmb*.8+uFlash); gl_FragColor=vec4(film(air(c,vW)),a); }`;
/* one small picture of noise that every shader reads instead of working noise out per pixel */
export function noiseMap() {
  const S = 256, d = new Uint8Array(S * S * 4); let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 16777216;
  const lay = (first, oct, fall) => { const o = new Float32Array(S * S); let a = 1, sum = 0;
    for (let k = 0, c = first; k < oct; k++, c *= 2, a *= fall) { sum += a; const g = Float32Array.from({ length: c * c }, rnd), st = S / c; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / st, w = y / st, i = u | 0, j = w | 0; let f = u - i, h = w - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const p = (m, n) => g[((n % c) * c) + (m % c)]; o[y * S + x] += a * ((p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - h) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * h); } }
    let lo = 9, hi = -9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } return o.map((v) => (v - lo) / (hi - lo)); };
  [lay(4, 6, 0.55), lay(32, 3, 0.8), lay(16, 4, 0.7), lay(8, 5, 0.6)].forEach((l, c) => l.forEach((v, i) => { d[i * 4 + c] = v * 255; }));
  const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
