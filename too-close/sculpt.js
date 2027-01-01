/* Animals are modeled as soft clay: round shapes that melt into each other, turned into one smooth mesh when the animal is needed */
import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute, Color } from './three.js?v=eba1dcc8';
const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rgb = {}; const hex = (h) => (rgb[h] ||= new Color(h).toArray()); // linear
const flip = (p) => [-p[0], p[1], p[2]];
/* A list of shapes. egg: center, three radii, tilt (radians around x, then z). rod: from a to b, with a radius at each end. Both options: k how softly it melts in, fur 0..1, bone. m... makes a left and a right one */
export class Clay {
  constructor(k = 0.06) { this.k = k; this.list = []; this.bone = 0; this.fur = 1; }
  egg(color, c, r, { tilt = 0, roll = 0, k = this.k, fur = this.fur, bone = this.bone } = {}) { this.list.push({ egg: 1, c, r, tilt, roll, col: hex(color), k, fur, bone, R: Math.max(...r), m: c }); return this; }
  rod(color, a, b, ra, rb = ra, { k = this.k, fur = this.fur, bone = this.bone } = {}) { const m = a.map((v, i) => (v + b[i]) / 2); this.list.push({ a, b, ra, rb, col: hex(color), k, fur, bone, m, R: Math.hypot(...V(a, m)) + Math.max(ra, rb) }); return this; }
  megg(color, c, r, o = {}) { const B = o.bone; return this.egg(color, c, r, { ...o, bone: B?.[0] ?? B }).egg(color, flip(c), r, { ...o, roll: -(o.roll || 0), bone: B?.[1] ?? B }); }
  mrod(color, a, b, ra, rb, o = {}) { const B = o.bone; return this.rod(color, a, b, ra, rb, { ...o, bone: B?.[0] ?? B }).rod(color, flip(a), flip(b), ra, rb, { ...o, bone: B?.[1] ?? B }); }
  /* several rods in a row through points [x, y, z, radius] */
  path(color, pts, o) { for (let i = 1; i < pts.length; i++) this.rod(color, pts[i - 1].slice(0, 3), pts[i].slice(0, 3), pts[i - 1][3], pts[i][3], o); return this; }
  mpath(color, pts, o = {}) { const B = o.bone; this.path(color, pts, { ...o, bone: B?.[0] ?? B }); return this.path(color, pts.map((p) => [-p[0], p[1], p[2], p[3]]), { ...o, bone: B?.[1] ?? B }); }
}
function sd(s, x, y, z) {
  if (s.egg) {
    let X = x - s.c[0], Y = y - s.c[1], Z = z - s.c[2];
    if (s.roll) { const c = Math.cos(s.roll), n = Math.sin(s.roll), t = X * c + Y * n; Y = Y * c - X * n; X = t; }
    if (s.tilt) { const c = Math.cos(s.tilt), n = Math.sin(s.tilt), t = Y * c + Z * n; Z = Z * c - Y * n; Y = t; }
    const a = X / s.r[0], b = Y / s.r[1], c = Z / s.r[2], k0 = Math.sqrt(a * a + b * b + c * c), A = a / s.r[0], B = b / s.r[1], C = c / s.r[2], k1 = Math.sqrt(A * A + B * B + C * C);
    return k1 < 1e-9 ? -Math.min(...s.r) : (k0 * (k0 - 1)) / k1;
  }
  const bx = s.b[0] - s.a[0], by = s.b[1] - s.a[1], bz = s.b[2] - s.a[2], px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (s.ra + (s.rb - s.ra) * h);
}
/* clay -> geometry. cell: size of the detail; paint(x, y, z, color) can change the color of a point */
export function bake(clay, cell, paint) {
  const L = clay.list, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of L) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], s.m[i] - s.R); hi[i] = Math.max(hi[i], s.m[i] + s.R); }
  const B = 4, n = lo.map((l, i) => Math.ceil((hi[i] - l + cell * 4) / cell / B) * B + 1), o = lo.map((l) => l - cell * 2), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const F = new Float32Array(nx * ny * nz).fill(9), field = (list, x, y, z) => { let d = 9; for (const s of list) { const e = sd(s, x, y, z), k = s.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
  const span = B * cell, live = new Map();
  for (let K = 0; K < nz - 1; K += B) for (let J = 0; J < ny - 1; J += B) for (let I = 0; I < nx - 1; I += B) { // only blocks close to the surface are looked at closely
    const x = o[0] + (I + B / 2) * cell, y = o[1] + (J + B / 2) * cell, z = o[2] + (K + B / 2) * cell, near = L.filter((s) => Math.hypot(x - s.m[0], y - s.m[1], z - s.m[2]) < s.R + span * 1.6 + s.k);
    if (!near.length) continue;
    const d = field(near, x, y, z); if (d > span * 1.5) continue;
    if (d < -span * 1.5) { for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const q = at(I + i, J + j, K + k); if (F[q] === 9) F[q] = -1; } continue; }
    live.set(at(I, J, K), [I, J, K, near]);
    for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const q = at(I + i, J + j, K + k); if (F[q] === 9 || F[q] === -1) F[q] = field(near, o[0] + (I + i) * cell, o[1] + (J + j) * cell, o[2] + (K + k) * cell); }
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], C = [], U = [], SI = [], SW = [], T = [], e = cell * 0.5;
  for (const [I, J, K, near] of live.values()) for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
    let c = 0, x = 0, y = 0, z = 0; const q = at(i, j, k);
    for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) if (!(a & b)) { // the twelve edges of a cell
      const f = F[q + (a & 1) + ((a >> 1) & 1) * nx + (a >> 2) * nx * ny], w = a | b, g = F[q + (w & 1) + ((w >> 1) & 1) * nx + (w >> 2) * nx * ny];
      if (f < 0 !== g < 0) { const t = f / (f - g); x += (a & 1) + (b === 1 ? t : 0); y += ((a >> 1) & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); c++; }
    }
    if (!c) continue;
    x = o[0] + (i + x / c) * cell; y = o[1] + (j + y / c) * cell; z = o[2] + (k + z / c) * cell;
    id[q] = P.length / 3; P.push(x, y, z);
    let gx = field(near, x + e, y, z) - field(near, x - e, y, z), gy = field(near, x, y + e, z) - field(near, x, y - e, z), gz = field(near, x, y, z + e) - field(near, x, y, z - e); const g = Math.hypot(gx, gy, gz) || 1; N.push(gx / g, gy / g, gz / g);
    const col = [0, 0, 0], bones = {}; let sum = 0, fur = 0;
    for (const s of near) { const d = Math.max(0, sd(s, x, y, z)), w = Math.exp(-d / (s.k * 0.16)), w2 = Math.exp(-d / (s.k * 0.55)); sum += w; fur += w * s.fur; for (let a = 0; a < 3; a++) col[a] += w * s.col[a]; bones[s.bone] = (bones[s.bone] || 0) + w2; }
    for (let a = 0; a < 3; a++) col[a] /= sum || 1; paint?.(x, y, z, col, N.slice(-3)); C.push(...col); U.push(fur / (sum || 1));
    const top = Object.entries(bones).sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((a, b) => a + b[1], 0) || 1; for (let a = 0; a < 4; a++) { SI.push(+(top[a]?.[0] ?? 0)); SW.push(top[a] ? top[a][1] / all : 0); }
  }
  for (const [I, J, K] of live.values()) for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
    const q = at(i, j, k), f = F[q] < 0, quad = (d, u, v) => { if (F[q + d] < 0 === f) return; const a = id[q], b = id[q - u], c = id[q - u - v], e = id[q - v]; if (a < 0 || b < 0 || c < 0 || e < 0) return; f ? T.push(a, b, c, a, c, e) : T.push(a, c, b, a, e, c); };
    if (i && j && k) { quad(1, nx, nx * ny); quad(nx, nx * ny, 1); quad(nx * ny, 1, nx); }
  }
  const G = new BufferGeometry(); G.setAttribute('position', new Float32BufferAttribute(P, 3)); G.setAttribute('normal', new Float32BufferAttribute(N, 3)); G.setAttribute('color', new Float32BufferAttribute(C, 3)); G.setAttribute('fur', new Float32BufferAttribute(U, 1));
  G.setAttribute('skinIndex', new Uint16BufferAttribute(SI, 4)); G.setAttribute('skinWeight', new Float32BufferAttribute(SW, 4)); G.setIndex(P.length / 3 > 65535 ? new Uint32BufferAttribute(T, 1) : new Uint16BufferAttribute(T, 1));
  return G;
}
