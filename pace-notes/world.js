/* Pace Notes: the land beside and under the road. Tiles of ground, a ribbon of gravel on top,
   trees that turn into flat pictures far away, grass, signs and the water of the fords. */
import * as T from './three.js?v=94707d39';
import { U, wire, FOG_PARS } from './sky.js?v=16063409';
import { smooth, random } from './engine.js?v=c1851881';
import { NOISE } from './textures.js?v=0ed388e1';

const TILE = 96, CHUNK = 32, KINDS = ['spruce', 'young', 'birch', 'pine'], TALL = [18, 9, 16, 20];
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* The file trees.bin and cockpit.bin: a list of parts, each with its points */
export async function parts(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n;
  return head.map((p) => {
    const g = new T.BufferGeometry(), a = p.at, get = (C, k) => new C(b, at + a[k][0], a[k][1]);
    const pos = new Float32Array(get(Int16Array, 'p')), s = 1 / p.scale; for (let i = 0; i < pos.length; i++) pos[i] *= s;
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(get(Int8Array, 'n'), 3, true));
    if (a.uv) g.setAttribute('uv', new T.BufferAttribute(get(Uint16Array, 'uv'), 2, true));
    g.setAttribute('ao', new T.BufferAttribute(get(Uint8Array, 'ao'), 1, true));
    g.setIndex(new T.BufferAttribute(get(Uint16Array, 'i'), 1));
    return { ...p, geometry: g };
  });
}

const LEAFY = /* glsl */ `
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
varying vec3 vViewPosition;
// light wraps around soft leaves, and with the sun behind them it shines through
void RE_Direct_Leaf( const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial m, inout ReflectedLight r ) {
  float w=saturate((dot(n,l.direction)+.35)/1.35), t=pow(saturate(dot(-v,l.direction)),3.)*.9+.16;
  r.directDiffuse+=l.color*m.diffuseColor*.3183*(w*.95*vAo+THROUGH*t*vAo*vec3(1.25,1.15,.55)); }
void RE_IndirectDiffuse_Leaf( const in vec3 i, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in LambertMaterial m, inout ReflectedLight r ) { r.indirectDiffuse+=i*.3183*m.diffuseColor; }
#define RE_Direct RE_Direct_Leaf
#define RE_IndirectDiffuse RE_IndirectDiffuse_Leaf
`;
function leafy(name, map, through, vert, far, extra = {}) {
  const m = new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.02, alphaToCoverage: true });
  m.name = name;
  return wire(m, extra, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float ao; varying float vAo; varying float vFar; varying float vTint; uniform float uTime; ${name === 'grass' ? 'attribute vec4 tuft;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vAo=ao; vFar=0.; vTint=fract(instanceMatrix[3].x*3.7+instanceMatrix[3].z*1.3); ${vert}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n ${name === 'grass' ? 'vMapUv=(uv+vec2(mod(tuft.w,2.),1.-floor(tuft.w/2.)))*.5;' : ''}`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>').replace('vRel=mvPosition', `${far} vRel=mvPosition`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#define THROUGH ${through}\n#define TINT ${name === 'leaf' ? 'mix(vec3(.62,.66,.60),vec3(.86,.80,.62),vTint)' : 'vec3(.9)'}\n#include <common>\nvarying float vAo,vFar,vTint;`)
      .replace('#include <lights_lambert_pars_fragment>', LEAFY)
      .replace('#include <map_fragment>', 'vec4 leaf=texture2D(map,vMapUv); leaf.a=clamp((leaf.a-.42)/max(fwidth(leaf.a),.08)+.5,0.,1.)*(1.-vFar); diffuseColor=vec4(diffuseColor.rgb*leaf.rgb*TINT,leaf.a);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_maps>', 'irradiance+=mix(uAmbLow,uAmb,(normal*mat3(viewMatrix)).y*.5+.5)*3.1416*vAo;');
  });
}

export class World {
  constructor(scene, tex, geo, surf, q, sky) {
    this.scene = scene; this.q = q; this.sky = sky; this.tiles = new Map(); this.chunks = new Map(); this.job = null; this.reach = q.reach;
    this.root = new T.Group(); scene.add(this.root);
    const R = (this.near = q.near), far = { uNear: { value: R } };
    /* ground and road: one material, the road fades in where it is close */
    this.ground = wire(Object.assign(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 }), { name: 'ground' }),
      { gC: { value: surf.gravel.color }, gN: { value: surf.gravel.normal }, pC: { value: surf.packed.color }, pN: { value: surf.packed.normal }, fC: { value: surf.forest.color }, fN: { value: surf.forest.normal } }, (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 road; varying vec4 vRoad; varying vec2 vW; varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRoad=road; vW=position.xz; vNw=normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform sampler2D gC,gN,pC,pN,fC,fN; varying vec4 vRoad; varying vec2 vW; varying vec3 vNw; float gRough,gAo; vec3 gNorm;`)
          .replace('#include <map_fragment>', /* glsl */ `
          { float big=vn(vW*.125,256.),mid=vn(vW*.6+5.,256.); float lat=abs(vRoad.x)-vRoad.z; 
            vec4 fc=texture2D(fC,vW*.25),fn=texture2D(fN,vW*.25); vec3 col=fc.rgb*fc.rgb*(.72+.56*big); col=mix(col,col*vec3(1.35,1.2,.62)+vec3(.02,.016,.002),smoothstep(.45,.8,mid)*.55);
            float ro=fc.a,ao=fn.a; vec2 nn=(fn.xy-.5)*2.; float st=1.;
            float on=smoothstep(.30,-.35,lat+(mid-.5)*1.1+(fn.z-.4)*.7);
            if(on>0.){ float x=abs(vRoad.x); float wob=(vn(vec2(vRoad.y*.11,3.),4096.)-.5)*.35; float rut=exp(-pow((x-.80+wob*.4)/.36,2.)); float worn=smoothstep(.30,.72,rut+(mid-.5)*.5);
              vec4 a=texture2D(gC,vW/2.4),an=texture2D(gN,vW/2.4),b=texture2D(pC,vW/3.),bn=texture2D(pN,vW/3.);
              float k=smoothstep(.0,1.,worn+(bn.z-an.z)*1.1); vec3 rc=mix(a.rgb*a.rgb,b.rgb*b.rgb,k); float rr=mix(a.a,b.a,k),ra=mix(an.a,bn.a,k); vec2 rn=(mix(an.xy,bn.xy,k)-.5)*2.; float rs=mix(1.15,.8,k);
              rc*=(.80+.42*big); rc=mix(rc,rc*vec3(.86,.84,.86),worn*.6);
              // damp earth, and standing water in the ruts
              float lk=vn(vW*.42+11.,256.),wet=smoothstep(.52,.80,vn(vW*.09+40.,256.)*.75+.30*rut); rc*=1.-.42*wet; rr=mix(rr,.52,wet*.8);
              float pool=smoothstep(.70,.76,wet*(.12+.42*rut)+lk*.62-an.z*.22-bn.z*.12)*smoothstep(-.3,-.9,lat); rc=mix(rc,rc*.35,pool); rr=mix(rr,.045,pool); rn*=1.-.97*pool; ra=mix(ra,1.,pool);
              col=mix(col,rc,on); ro=mix(ro,rr,on); ao=mix(ao,ra,on); nn=mix(nn,rn,on); st=mix(st,rs,on); }
            float d=length(vRel); col=mix(col,vec3(.052,.056,.022)*(.6+.8*mid),(1.-vRoad.w)*1.45*smoothstep(50.,150.,d)); st*=1.-.55*smoothstep(15.,90.,d);
            diffuseColor.rgb=col; gRough=ro; gAo=ao*vRoad.w; gNorm=normalize(vNw+vec3(nn.x,0.,nn.y)*st*1.15); }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
          .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNorm,0.)).xyz);')
          .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAo; reflectedLight.indirectSpecular*=gAo*gAo; reflectedLight.directDiffuse*=.55+.45*min(1.,gAo*1.3);')
          .replace('varying vec3 vRel;', '').replace('#include <common>', 'varying vec3 vRel;\n#include <common>');
      });
    /* trees up close */
    const get = (n) => geo.find((p) => p.name === n).geometry, D = 'float dd=length(mvPosition.xz); vFar=smoothstep(uNear-2.,uNear+2.,dd);';
    const sway = 'float ph=instanceMatrix[3].x+instanceMatrix[3].z; transformed+=vec3(sin(uTime*1.3+ph+position.y*.4),sin(uTime*2.1+ph+position.x*3.)*.5,cos(uTime*1.1+ph))*.012*length(position.xz)*(1.+position.y*.08);';
    const leaf = leafy('leaf', tex.boughs, '.62', sway, D, far), bark = leafy('bark', tex.bark, '0.', '', D, far);
    leaf.vertexShader = bark.vertexShader = undefined;
    for (const m of [leaf, bark]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.vertexShader = 'uniform float uNear;\n' + s.vertexShader; if (m === bark) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.y*=8.; vMapUv.x*=8.;'); }; }
    tex.bark.wrapS = tex.bark.wrapT = T.RepeatWrapping;
    const cast = new T.MeshDepthMaterial({ map: tex.boughs, alphaTest: 0.4, side: T.DoubleSide });
    this.close = KINDS.map((k, i) => ['leaf', 'bark'].map((p) => {
      const m = new T.InstancedMesh(get(`${k}-${p}`), p === 'leaf' ? leaf : bark, q.trees[i]);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = q.leafShadow && p === 'bark';
      if (p === 'leaf') m.customDepthMaterial = cast;
      m.renderOrder = 2; scene.add(m); return m;
    }));
    /* trees far away: a picture with its own normals, always turned to the camera */
    this.card = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.farMat = new T.ShaderMaterial({
      uniforms: { ...U, map: { value: tex.trees }, nor: { value: tex.treesN }, ...far }, alphaToCoverage: true,
      vertexShader: `attribute vec4 spot; attribute vec2 kind; uniform float uNear; varying vec2 vUv,vL; varying vec3 vRel,vR,vF; varying float vT,vN;
        void main(){ vec3 b=(modelMatrix*vec4(spot.xyz,1.)).xyz-cameraPosition; float d=length(b.xz); vec2 f=b.xz/max(d,.01); vR=vec3(-f.y,0.,f.x); vF=vec3(-f.x,0.,-f.y); float fl=kind.y>.5?-1.:1.;
          vec3 p=b+vR*position.x*spot.w*.5+vec3(0.,position.y*spot.w-.1,0.); vRel=p; vL=vec2(position.x*fl,position.y); vUv=vec2((kind.x+.5+position.x*fl*.992)*.25,position.y); vR*=fl; vT=fract(kind.y*2.); vN=smoothstep(uNear-2.,uNear+2.,d);
          gl_Position=vN<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D map,nor; ${FOG_PARS} varying vec2 vUv,vL; varying vec3 vRel,vR,vF; varying float vT,vN;
        void main(){ vec4 t=texture2D(map,vUv); float a=clamp((t.a-.40)/max(fwidth(t.a),.08)+.5,0.,1.)*vN; if(a<.03)discard; vec3 c=t.rgb*t.rgb*mix(vec3(.62,.66,.60),vec3(.88,.80,.62),vT);
          vec3 n=texture2D(nor,vUv).xyz*2.-1.; n=normalize(vR*n.x*1.15+vec3(0.,n.y,0.)+vF*n.z); vec3 v=normalize(vRel);
          float w=clamp((dot(n,uSun)+.35)/1.35,0.,1.),back=pow(max(dot(v,uSun),0.),3.),rim=smoothstep(.05,.42,abs(vL.x))*.7+smoothstep(.55,1.,vL.y)*.5, low=smoothstep(-.05,.62,vL.y);
          vec3 l=mix(uAmbLow,uAmb,n.y*.5+.5)*(.35+.65*low)+uSunCol*.3183*(w*.85*(.18+.82*low)+(back*.8+.10)*rim*vec3(1.25,1.15,.55)*(.3+.7*low));
          l+=lamps(vRel)*.3183*1.1; gl_FragColor=vec4(fogged(c*l,vRel),a); }`,
    });
    /* grass, bracken */
    const g = new T.BufferGeometry(), P = [], N = [], V = [], A = [], I = [];
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = i * 4; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x * c, y, x * s); N.push(x * c * 0.6, 0.8, x * s * 0.6); V.push(0.012 + (x * 0.5 + 0.5) * 0.976, 0.012 + y * 0.976); A.push(0.42 + 0.58 * y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); g.setAttribute('ao', new T.Float32BufferAttribute(A, 1)); g.setIndex(I);
    this.tuft = g;
    this.grass = leafy('grass', tex.grass, '.75', `{ float c=cos(tuft.z),s=sin(tuft.z); transformed=vec3(transformed.x*c-transformed.z*s,transformed.y,transformed.x*s+transformed.z*c)*vec3(tuft.x,tuft.y,tuft.x); vec3 at=instanceMatrix[3].xyz; float w=sin(uTime*1.7+at.x*.7+at.z*.5)+.5*sin(uTime*4.3+at.x*2.); transformed.xz+=w*.05*tuft.y*position.y*position.y; vAo*=.86+.14*fract(tuft.z*7.); }`, `vFar=smoothstep(${(q.grassFar - 14).toFixed(1)},${q.grassFar.toFixed(1)},length(mvPosition.xz));`);
    this.props(tex); this.makeWater(q);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._v = new T.Vector3(); this._s = new T.Vector3(); this._up = new T.Vector3(0, 1, 0);
  }

  /* ---------- the shape of the ground ---------- */
  begin(stage) {
    for (const t of this.tiles.values()) this.drop(t);
    for (const c of this.chunks.values()) this.drop(c);
    this.tiles.clear(); this.chunks.clear(); this.job = null; this.full = null; this.stage = stage; this.cells = new Map(); this.done = 0; this.treeT = 0;
    this.pads = [];
  }
  drop(t) { for (const m of t.list || []) { this.root.remove(m); if (m.geometry !== this.tuft && m.geometry !== this.card) m.geometry.dispose(); m.dispose?.(); } t.gone = true; }
  /* remember where the road runs, by 48 m squares */
  index() {
    const g = this.stage;
    for (; this.done < g.length; this.done += 2) {
      const i = this.done, k = Math.floor(g.x[i] / 48) + ',' + Math.floor(g.z[i] / 48);
      (this.cells.get(k) || this.cells.set(k, []).get(k)).push(i);
    }
  }
  roadNear(x0, z0, x1, z1, pad) {
    const out = [];
    for (let a = Math.floor((x0 - pad) / 48); a <= Math.floor((x1 + pad) / 48); a++) for (let b = Math.floor((z0 - pad) / 48); b <= Math.floor((z1 + pad) / 48); b++) { const c = this.cells.get(a + ',' + b); if (c) out.push(...c); }
    return out;
  }
  /* height of the ground at a point, given the pieces of road that could matter */
  height(x, z, near, o) {
    const g = this.stage, n = g.noise; let best = 1e9, bi = -1, sw = 0, sy = 0;
    for (let j = 0; j < near.length; j++) { const i = near[j], dx = x - g.x[i], dz = z - g.z[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } const w = 1 / (d + 1.5), w3 = w * w * w; sw += w3; sy += w3 * g.y[i]; }
    let d = bi < 0 ? 999 : Math.sqrt(best);
    if (bi >= 0 && d < 12) d = Math.min(d, Math.abs((x - g.x[bi]) * Math.cos(g.h[bi]) + (z - g.z[bi]) * Math.sin(g.h[bi])) + (d > 6 ? (d - 6) * 0.2 : 0));
    const e = d - (bi < 0 ? 3 : g.w[bi]);
    let H = g.hill(x, z) + n(x / 21, z / 21 + 9) * 1.3 + n(x / 6.5, z / 6.5) * 0.28;
    H += smooth(70, 420, d) * (n(x / 330 + 70, z / 330) * 0.5 + 0.62) * 46;
    if (bi >= 0) {
      const y = sy / sw, room = Math.max(0, e - 2.2) * 0.62; H = Math.max(y - room - 0.25, Math.min(y + room + 0.1, H));
      const t = smooth(2.4, 30, e); H = y - 0.24 + (H - y + 0.24) * t - 0.34 * smooth(1.9, 2.8, e) * (1 - smooth(3.4, 6, e)) + n(x / 2.6, z / 2.6) * 0.12 * smooth(2, 5, e);
      if (e < 2.1) H = y - 0.42 - Math.max(0, 1 - e) * 0.1;
    }
    for (const f of g.fords) { // a stream bed, wide enough to see
      const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > 3600) continue;
      const al = dx * Math.sin(f.h) - dz * Math.cos(f.h), la = Math.abs(dx * Math.cos(f.h) + dz * Math.sin(f.h)), b = al + Math.sin(la * 0.09) * 5 * smooth(6, 30, la);
      H += (Math.min(H, f.y - 0.75) - H) * (1 - smooth(5, 12.5, Math.abs(b))) * (1 - smooth(34, 58, la)) * smooth(1.2, 3, e);
    }
    if (o) { o.d = d; o.e = e; }
    return H;
  }
  woods(x, z) { return smooth(-0.55, -0.12, this.stage.noise(x / 120 + 200, z / 120) + 0.4 * this.stage.noise(x / 40, z / 40 + 50)); }

  /* ---------- a tile of ground with its trees ----------
     tile and chunk stop at every yield, so the work can be spread over many frames */
  *tile(tx, tz) {
    const x0 = tx * TILE, z0 = tz * TILE, near = this.roadNear(x0, z0, x0 + TILE, z0 + TILE, 60), g = this.stage;
    let dm = 1e9; const cx = x0 + TILE / 2, cz = z0 + TILE / 2;
    for (const i of near) dm = Math.min(dm, Math.max(Math.abs(g.x[i] - cx), Math.abs(g.z[i] - cz)) - TILE / 2);
    const n = dm < 14 ? 36 : dm < 60 ? 16 : 8, s = TILE / n, W = n + 3, P = new Float32Array(W * W * 3), N = new Float32Array(W * W * 3), R = new Float32Array(W * W * 4), h = new Float32Array(W * W), o = {};
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = x0 + (i - 1) * s, z = z0 + (j - 1) * s; h[k] = this.height(x, z, near, o);
      P[k * 3] = (i - 1) * s; P[k * 3 + 2] = (j - 1) * s; R[k * 4] = 99; R[k * 4 + 2] = 3; const wd = this.woods(x, z) * smooth(1.5, 9, o.e); R[k * 4 + 3] = 1 - 0.62 * wd;
      if (i === W - 1) yield;
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, a = h[j * W + Math.max(0, i - 1)], b = h[j * W + Math.min(W - 1, i + 1)], c = h[Math.max(0, j - 1) * W + i], d = h[Math.min(W - 1, j + 1) * W + i], nx = a - b, nz = c - d, l = Math.hypot(nx, 2 * s, nz);
      N[k * 3] = nx / l; N[k * 3 + 1] = (2 * s) / l; N[k * 3 + 2] = nz / l;
      const edge = i === 0 || j === 0 || i === W - 1 || j === W - 1; // the outer ring folds down and hides the seams
      P[k * 3 + 1] = h[k];
      if (edge) { const I = Math.max(1, Math.min(W - 2, i)), J = Math.max(1, Math.min(W - 2, j)); P[k * 3] = (I - 1) * s; P[k * 3 + 2] = (J - 1) * s; P[k * 3 + 1] = h[J * W + I] - 2.5; }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setAttribute('road', new T.BufferAttribute(R, 4)); geo.setIndex(this.grid(W));
    const m = new T.Mesh(geo, this.ground); m.position.set(x0, 0, z0); m.receiveShadow = n === 36; m.renderOrder = 4; m.updateMatrixWorld(); m.matrixAutoUpdate = false;
    const t = { list: [m], trees: [] };
    // trees, closer together where the road passes
    const step = n === 36 ? 5 : n === 16 ? 6.6 : 9.5, spots = [], kinds = [], c = Math.floor(TILE / step);
    for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
      if (i === 0) yield;
      const r = (q) => hash(tx * 1000 + i, tz * 1000 + j, q), x = x0 + (i + r(1)) * step, z = z0 + (j + r(2)) * step;
      if (r(3) > this.woods(x, z) * 0.95) continue;
      const y = this.height(x, z, near, o); if (o.e < 3.3 + r(4) * 1.8) continue;
      let wet = false; for (const f of g.fords) if (Math.hypot(x - f.x, z - f.z) < 46 && y < f.y + 0.25) wet = true; if (wet) continue;
      const mix = this.stage.noise(x / 70 + 11, z / 70 + 5) + (o.e < 13 ? 0.22 : 0), a = r(5); let k = a < 0.24 + mix * 0.75 ? 2 : a > 0.86 ? 3 : o.e < 9 && r(6) < 0.45 ? 1 : r(6) < 0.2 ? 1 : 0;
      const sc = 0.74 + 0.5 * r(7);
      spots.push(x - x0, y, z - z0, TALL[k] * sc); kinds.push(k, r(8)); t.trees.push({ x, y, z, k, s: sc, a: r(9) * 6.283 });
    }
    if (kinds.length) {
      const ig = new T.InstancedBufferGeometry(); ig.index = this.card.index; ig.attributes.position = this.card.attributes.position;
      ig.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(spots), 4)); ig.setAttribute('kind', new T.InstancedBufferAttribute(new Float32Array(kinds), 2)); ig.instanceCount = kinds.length / 2;
      let lo = 1e9, hi = -1e9; for (let i = 1; i < spots.length; i += 4) { lo = Math.min(lo, spots[i]); hi = Math.max(hi, spots[i] + 24); }
      ig.boundingSphere = new T.Sphere(new T.Vector3(TILE / 2, (lo + hi) / 2, TILE / 2), Math.hypot(TILE * 0.71, (hi - lo) / 2) + 5);
      const im = new T.Mesh(ig, this.farMat); im.position.copy(m.position); im.renderOrder = 3; im.updateMatrixWorld(); im.matrixAutoUpdate = false; t.list.push(im);
    }
    return t;
  }
  grid(W) {
    this.grids ||= {}; if (this.grids[W]) return this.grids[W];
    const I = []; for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; I.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    return (this.grids[W] = new T.BufferAttribute(new Uint16Array(I), 1));
  }
  /* height of the road's own surface at a side offset */
  static bed(x, half) { const a = Math.abs(x), e = a - half; return 0.07 * (1 - Math.min(1, (a / half) ** 2)) - 0.045 * Math.exp(-(((a - 0.8) / 0.3) ** 2)) + (e > 0 ? -0.05 * e + 0.05 * Math.sin(Math.min(1, e / 1.2) * Math.PI) : 0) - (e > 2 ? (e - 2) * 0.7 : 0); }
  /* 32 metres of road, with the grass beside it */
  *chunk(n) {
    const g = this.stage, s0 = n * CHUNK, ox = Math.round(g.x[s0] / 48) * 48, oz = Math.round(g.z[s0] / 48) * 48, X = [-1, -0.93, -0.72, -0.5, -0.36, -0.26, -0.13, 0, 0.13, 0.26, 0.36, 0.5, 0.72, 0.93, 1], C = X.length + 6, L = CHUNK + 1, P = new Float32Array(C * L * 3), N = new Float32Array(C * L * 3), R = new Float32Array(C * L * 4);
    for (let j = 0; j < L; j++) {
      const i = Math.min(g.length - 2, s0 + j), c = Math.cos(g.h[i]), s = Math.sin(g.h[i]), w = g.w[i], up = g.y[i + 1] - g.y[Math.max(0, i - 1)], span = i > 0 ? 2 : 1;
      for (let q = 0; q < C; q++) {
        const x = q < 3 ? -w - [2.7, 1.8, 0.8][q] : q >= C - 3 ? w + [0.8, 1.8, 2.7][q - C + 3] : X[q - 3] * w, k = j * C + q, y = World.bed(x, w), sl = (World.bed(x + 0.05, w) - World.bed(x - 0.05, w)) / 0.1;
        P[k * 3] = g.x[i] + c * x - ox; P[k * 3 + 1] = g.y[i] + y; P[k * 3 + 2] = g.z[i] + s * x - oz;
        const f = -up / span, nx = -sl * c + f * s, nz = -sl * s - f * c, l = Math.hypot(nx, 1, nz); N[k * 3] = nx / l; N[k * 3 + 1] = 1 / l; N[k * 3 + 2] = nz / l;
        R[k * 4] = x; R[k * 4 + 1] = i; R[k * 4 + 2] = w; R[k * 4 + 3] = 0.92;
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setAttribute('road', new T.BufferAttribute(R, 4));
    const I = []; for (let j = 0; j < L - 1; j++) for (let q = 0; q < C - 1; q++) { const a = j * C + q; I.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); } geo.setIndex(I);
    const m = new T.Mesh(geo, this.ground); m.position.set(ox, 0, oz); m.receiveShadow = true; m.renderOrder = 1; m.updateMatrixWorld(); m.matrixAutoUpdate = false;
    const t = { list: [m], s: s0, trees: [] }, near = this.roadNear(g.x[s0] - 40, g.z[s0] - 40, g.x[s0] + 40, g.z[s0] + 40, 30), num = this.q.grass, tf = [], at = [], o = {};
    for (let j = 0; j < CHUNK; j++) for (let q = 0; q < num; q++) {
      if (q === 0 && !(j & 1)) yield;
      const r = (z) => hash(s0 + j, q, z + 20), i = s0 + j, side = r(1) < 0.5 ? -1 : 1, e = q < num * 0.55 ? 0.25 + r(2) * 2.0 : 2 + r(2) ** 1.6 * 13, x = side * (g.w[i] + e), wx = g.x[i] + Math.cos(g.h[i]) * x + Math.sin(g.h[i]) * r(3), wz = g.z[i] + Math.sin(g.h[i]) * x - Math.cos(g.h[i]) * r(3);
      if (g.noise(wx / 9 + 30, wz / 9) < -0.42 + (e < 0.7 ? 0.35 : 0)) continue;
      const y = e < 2.1 ? g.y[i] + World.bed(x, g.w[i]) : this.height(wx, wz, near, o); if (e >= 2.1 && o.e < 2) continue;
      if (g.fords.some((f) => i > f.from - 3 && i < f.to + 3 && y < f.y)) continue;
      const fern = e > 3 && r(4) < 0.45, kind = fern ? (r(5) < 0.6 ? 2 : 3) : r(5) < 0.55 + 0.4 * g.noise(wx / 25, wz / 25) ? 1 : 0, sz = fern ? 0.8 + 0.7 * r(6) : (0.34 + 0.55 * r(6)) * (0.62 + 0.38 * smooth(0.3, 1.8, e));
      at.push(wx - ox, y - 0.05, wz - oz); tf.push(sz * (fern ? 1.15 : 1.25), sz, r(7) * 6.28, kind);
    }
    if (at.length) {
      const c = at.length / 3, ge = this.tuft.clone(); ge.setAttribute('tuft', new T.InstancedBufferAttribute(new Float32Array(tf), 4));
      const im = new T.InstancedMesh(ge, this.grass, c); for (let i = 0; i < c; i++) im.setMatrixAt(i, this._m.makeTranslation(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]));
      im.position.set(ox, 0, oz); im.receiveShadow = true; im.renderOrder = 2; im.updateMatrixWorld(); im.matrixAutoUpdate = false; im.computeBoundingSphere(); im.boundingSphere.radius += 2; t.list.push(im); t.grass = im;
    }
    return t;
  }

  /* ---------- signs and the start ---------- */
  props(tex) {
    const cv = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const std = (o) => wire(new T.MeshStandardMaterial({ roughness: 0.75, ...o }));
    const wood = std({ color: 0x5d4a35, roughness: 0.95 }), arrow = std({ roughness: 0.5, map: cv(256, 128, (c) => { c.fillStyle = '#c3121b'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#eee9df'; for (const x of [18, 96, 174]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 30, 14); c.lineTo(x + 66, 64); c.lineTo(x + 30, 114); c.lineTo(x, 114); c.lineTo(x + 36, 64); c.fill(); } c.fillStyle = 'rgba(70,50,30,.28)'; for (let i = 0; i < 240; i++) c.fillRect(Math.random() * 256, 128 - Math.random() ** 2 * 70, 1 + Math.random() * 3, 1 + Math.random() * 2); }) });
    const back = std({ color: 0x8b8b86, metalness: 0.4, roughness: 0.6 });
    this.boards = Array.from({ length: 12 }, () => {
      const o = new T.Group(), b = new T.Mesh(new T.BoxGeometry(1.25, 0.62, 0.03), [back, back, back, back, arrow, back]); b.position.y = 1.0; b.castShadow = true; b.receiveShadow = true;
      for (const x of [-0.45, 0.45]) { const p = new T.Mesh(new T.BoxGeometry(0.06, 1.5, 0.05), wood); p.position.set(x, 0.5, -0.045); p.castShadow = true; o.add(p); }
      o.add(b); o.visible = false; this.scene.add(o); return o;
    });
    // the start: a frame over the road
    const s = (this.start = new T.Group()), dark = std({ color: 0x17191d, roughness: 0.6, metalness: 0.3 }), ban = std({ roughness: 0.65, map: cv(1024, 160, (c) => { c.fillStyle = '#d7331f'; c.fillRect(0, 0, 1024, 160); c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 210, 160); c.fillRect(0, 146, 1024, 14); c.font = '800 118px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#16181c'; c.textAlign = 'center'; c.fillText('SS1', 105, 78); c.fillStyle = '#f3efe6'; c.fillText('DANDITO RALLY', 620, 78); }) });
    for (const x of [-5.3, 5.3]) { const p = new T.Mesh(new T.BoxGeometry(0.42, 5.2, 0.42), dark); p.position.set(x, 2.5, 0); p.castShadow = true; s.add(p); const f = new T.Mesh(new T.BoxGeometry(1.1, 0.25, 1.3), dark); f.position.set(x, 0, 0); s.add(f); }
    const b = new T.Mesh(new T.BoxGeometry(11.2, 1.45, 0.3), [dark, dark, dark, dark, ban, dark]); b.position.y = 5.1; b.castShadow = true; s.add(b); s.visible = false; this.scene.add(s);
  }
  place(car) {
    const g = this.stage; let n = 0;
    for (const c of g.notes) {
      if (n >= this.boards.length || c.s > car.s + 260) break;
      if (c.kind !== 'corner' || c.end < car.s - 8 || c.grade > 3) continue;
      const cnt = c.grade <= 1 ? 3 : 2;
      for (let j = 0; j < cnt && n < this.boards.length; j++) {
        const i = Math.round(c.s + (c.end - c.s) * (0.42 + j * 0.13)), x = -c.dir * (g.w[i] + 1.75), b = this.boards[n++];
        b.position.set(g.x[i] + Math.cos(g.h[i]) * x, g.y[i] - 0.1, g.z[i] + Math.sin(g.h[i]) * x); b.rotation.y = -g.h[i] + c.dir * (0.75 + j * 0.1) * 0 - (c.dir * -0.62); b.children[2].scale.x = c.dir; b.visible = true;
        b.children[2].material[4].side = T.DoubleSide;
      }
    }
    for (; n < this.boards.length; n++) this.boards[n].visible = false;
    this.start.visible = car.s < 60;
    if (this.start.visible) { const i = 20; this.start.position.set(g.x[i], g.y[i], g.z[i]); this.start.rotation.y = -g.h[i]; }
  }

  /* ---------- water that mirrors the trees ---------- */
  makeWater(q) {
    this.mirror = q.mirror ? new T.WebGLRenderTarget(q.mirror, q.mirror / 2, { type: T.HalfFloatType }) : null;
    this.mcam = new T.PerspectiveCamera();
    const mat = new T.ShaderMaterial({
      transparent: true, uniforms: { ...U, mir: { value: this.mirror?.texture || null }, view: this.sky.seen, on: { value: 0 }, mvp: { value: new T.Matrix4() }, hit: { value: new T.Vector4(0, 0, -99, 0) } },
      vertexShader: 'varying vec3 vRel,vP; varying vec4 vM; uniform mat4 mvp; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vRel=w.xyz-cameraPosition; vM=mvp*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `${NOISE} uniform sampler2D mir,view; uniform float on; uniform vec4 hit; varying vec3 vRel,vP; varying vec4 vM; ${FOG_PARS}
        float wv(vec2 p){ return vn(p*vec2(1.2,3.)+vec2(uTime*1.1,0.),256.)*.5+vn(p*vec2(3.1,7.)+vec2(uTime*2.1,3.),256.)*.28+vn(p*9.+vec2(uTime*2.6,0.),256.)*.16; }
        void main(){ vec2 p=vP.xz; float e=.05,h=wv(p); float d=length(vRel); vec2 g=vec2(wv(p+vec2(e,0))-h,wv(p+vec2(0,e))-h)/e*.055; float r=length(p-hit.xy),age=uTime-hit.z; g+=normalize(p-hit.xy+.001)*sin(r*7.-age*16.)*.16*exp(-age*1.4)*smoothstep(age*3.4+.4,age*3.4-.8,r)*step(0.,hit.w);
          vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(-vRel); float f=.025+.975*pow(1.-max(dot(n,v),0.),5.); vec3 R=reflect(-v,n); R.y=abs(R.y);
          vec3 sk=textureLod(view,vec2(atan(R.x,-R.z)/6.2831853+.5,asin(R.y)/3.14159265+.5),0.).rgb; vec3 c=sk*.55; if(on>.5){ vec2 u=vM.xy/vM.w*.5+.5+g*vec2(.35,.5)*min(1.,6./d); c=texture2D(mir,clamp(u,.002,.998)).rgb; }
          float s=pow(max(dot(R,uSun),0.),900.)*30.; vec3 deep=vec3(.055,.045,.028)*(uAmb*1.6+uSunCol*.18)+lamps(vRel)*vec3(.05,.045,.03); float foam=smoothstep(.78,.95,h+.35*smoothstep(3.,.5,r)*exp(-age));
          c=mix(deep,c,f)+uSunCol*s*f+foam*.10*(uAmb+uSunCol*.3); gl_FragColor=vec4(fogged(c,vRel),mix(.62,1.,f)); }`,
    });
    this.water = new T.Mesh(new T.PlaneGeometry(90, 26, 1, 1).rotateX(-Math.PI / 2), mat); this.water.visible = false; this.water.renderOrder = 6; this.scene.add(this.water);
  }
  reflect(renderer, cam, car) {
    const f = this.stage.fords.find((f) => f.to > car.s - 12 && f.from < car.s + 230), w = this.water, u = w.material.uniforms;
    w.visible = !!f; this.ford = f; if (!f) return;
    w.position.set(f.x, f.y, f.z); w.rotation.y = -f.h; w.updateMatrixWorld(); u.on.value = 0;
    if (!this.mirror || f.from > car.s + 130 || f.to < car.s) return;
    const m = this.mcam; cam.updateMatrixWorld(); m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const e = this._v.setFromMatrixPosition(cam.matrixWorld), y = 2 * f.y - e.y; // the camera, upside down under the water
    const d = new T.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new T.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    m.position.set(e.x, y, e.z); m.up.set(-up.x, up.y, -up.z); m.lookAt(e.x + d.x, y - d.y, e.z + d.z); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    // cut away everything under the water
    const pl = new T.Plane(new T.Vector3(0, 1, 0), -f.y + 0.05).applyMatrix4(m.matrixWorldInverse), P = m.projectionMatrix.elements, c = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = new T.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    if (this.q.mirrorSkip && (this.turn = !this.turn) && this.mirrored === f) { u.on.value = 1; return; } this.mirrored = f;
    u.mvp.value.copy(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const hide = [...(this.hide || []), ...[...this.chunks.values()].filter((c) => c.grass?.visible).map((c) => c.grass)]; w.visible = false; for (const h of hide) h.visible = false;
    const was = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.mirror); renderer.clear(); renderer.render(this.scene, m); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = was;
    w.visible = true; for (const h of hide) h.visible = true; u.on.value = 1;
  }
  splash(x, z) { const p = this.water.worldToLocal(new T.Vector3(x, 0, z)); this.water.material.uniforms.hit.value.set(p.x, p.z, U.uTime.value, 1); }

  /* ---------- keep the land around the car ready ---------- */
  /* the nearest piece that is still missing */
  pick(car, px, pz, r) {
    let best = null, near = 1e9;
    for (let a = Math.floor((px - r) / TILE); a <= Math.floor((px + r) / TILE); a++) for (let b = Math.floor((pz - r) / TILE); b <= Math.floor((pz + r) / TILE); b++) {
      const x = (a + 0.5) * TILE, z = (b + 0.5) * TILE; if (Math.hypot(x - px, z - pz) > r + TILE * 0.4 || this.tiles.has(a + ',' + b)) continue;
      const d = Math.hypot(x - car.x, z - car.z); if (d < near) { near = d; best = { a, b, x, z, soon: d < 150 }; }
    }
    const n0 = Math.floor(car.s / CHUNK) - 1, far = Math.ceil((this.reach * 0.95) / CHUNK);
    for (let n = Math.max(0, n0); n < n0 + far && (n + 1) * CHUNK + 2 < this.stage.length; n++) if (!this.chunks.has(n)) { const d = (n - n0) * CHUNK * 0.6; if (d < near) { near = d; best = { n, soon: (n - n0) * CHUNK < 130 }; } break; }
    if (best) { best.work = best.n === undefined ? this.tile(best.a, best.b) : this.chunk(best.n); }
    return best;
  }
  build(car, px, pz, r, all) {
    const start = performance.now();
    do {
      if (!this.job) {
        if (!all && this.full && Math.hypot(px - this.full.x, pz - this.full.z) < 3) return; // nothing was missing a moment ago
        this.job = this.pick(car, px, pz, r); if (!this.job) { this.full = { x: px, z: pz }; return; } this.full = null;
      }
      const j = this.job, w = j.work.next(); if (!w.done) continue;
      const t = w.value; this.job = null; this.add(t); this.fresh = true;
      if (j.n === undefined) { t.x = j.x; t.z = j.z; this.tiles.set(j.a + ',' + j.b, t); } else this.chunks.set(j.n, t);
    } while (all || performance.now() - start < (this.job?.soon ? 5 : 1.8));
  }
  update(car, all = false) {
    this.index();
    const px = car.x + Math.sin(car.h) * this.reach * 0.42, pz = car.z - Math.cos(car.h) * this.reach * 0.42, r = this.reach * 0.78, n0 = Math.floor(car.s / CHUNK) - 1;
    this.build(car, px, pz, r, all);
    for (const [k, t] of this.tiles) if (Math.hypot(t.x - px, t.z - pz) > r + TILE * 1.6) { this.drop(t); this.tiles.delete(k); }
    for (const [n, t] of this.chunks) { if (n < n0 - 1) { this.drop(t); this.chunks.delete(n); } else if (t.grass) t.grass.visible = t.s < car.s + this.q.grassFar + 10; }
    // the trees close enough to be real ones
    if (all || this.fresh || Math.hypot(car.x - (this.tx ?? 1e9), car.z - this.tz) > 1.5) {
      this.fresh = false; this.tx = car.x; this.tz = car.z; const R = this.near + 4, n = [0, 0, 0, 0];
      for (const t of this.tiles.values()) { if (Math.hypot(t.x - car.x, t.z - car.z) > R + TILE * 0.71) continue;
        for (const e of t.trees) { const dx = e.x - car.x, dz = e.z - car.z, d = dx * dx + dz * dz; if (d > R * R || (d > 260 && dx * Math.sin(car.h) - dz * Math.cos(car.h) < -9)) continue; const L = this.close[e.k]; if (n[e.k] >= L[0].instanceMatrix.count) continue;
          this._m.compose(this._v.set(e.x, e.y, e.z), this._q.setFromAxisAngle(this._up, e.a), this._s.setScalar(e.s)); L[0].setMatrixAt(n[e.k], this._m); L[1].setMatrixAt(n[e.k]++, this._m); } }
      this.close.forEach((L, k) => { for (const m of L) { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; } });
      this.place(car);
    }
  }
  add(t) { for (const m of t.list) this.root.add(m); }
}
