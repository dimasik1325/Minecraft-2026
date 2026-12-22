// Освещение (заливка по области 3x3 чанка) и построение геометрии чанка.
import { H, KIND, T_KIND, T_OCC, T_ATT, T_LIGHT, T_SELF, T_SWAY, T_TILE, BLOCKS, liquidHeight } from './blocks.js';
const W = 48, A = W * W, N = A * H;
const V = new Uint8Array(N), SKY = new Uint8Array(N), BLK = new Uint8Array(N), QN = 1 << 21, Q = new Int32Array(QN), top = new Int16Array(A);
export const FACES = [
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], STEP = [1, W, A];
// смещения соседей для сглаженного света: грань -> угол -> [s1, s2, c]
const CORN = FACES.map(([n, cs]) => {
  const ax = [0, 1, 2].filter(a => !n[a]);
  return cs.map(c => { const s1 = (c[ax[0]] * 2 - 1) * STEP[ax[0]], s2 = (c[ax[1]] * 2 - 1) * STEP[ax[1]]; return [s1, s2, s1 + s2]; });
});
const FOFF = FACES.map(([n]) => n[0] + n[2] * W + n[1] * A);

class Buf {
  constructor() { this.cap = 32768; this.pos = new Float32Array(this.cap * 3); this.uvl = new Float32Array(this.cap * 3); this.lit = new Uint8Array(this.cap * 4); this.nrm = new Int8Array(this.cap * 4); this.idx = new Uint32Array(this.cap * 1.5); this.reset(); }
  reset() { this.n = 0; this.k = 0; }
  grow() { this.cap *= 2; for (const [f, m] of [['pos', 3], ['uvl', 3], ['lit', 4], ['nrm', 4], ['idx', 1.5]]) { const o = this[f], q = new o.constructor(this.cap * m); q.set(o); this[f] = q; } }
  v(x, y, z, u, v, l, sky, blk, ao, em, nx, ny, nz, sw) {
    const i = this.n++, a = i * 3, b = i * 4;
    this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z; this.uvl[a] = u; this.uvl[a + 1] = v; this.uvl[a + 2] = l;
    this.lit[b] = sky; this.lit[b + 1] = blk; this.lit[b + 2] = ao; this.lit[b + 3] = em;
    this.nrm[b] = nx * 127; this.nrm[b + 1] = ny * 127; this.nrm[b + 2] = nz * 127; this.nrm[b + 3] = sw;
  }
  quad(flip) {
    if (this.n + 8 > this.cap) this.grow();
    const s = this.n - 4, d = this.idx, k = this.k; this.k += 6;
    if (flip) { d[k] = s + 1; d[k + 1] = s + 2; d[k + 2] = s + 3; d[k + 3] = s + 1; d[k + 4] = s + 3; d[k + 5] = s; }
    else { d[k] = s; d[k + 1] = s + 1; d[k + 2] = s + 2; d[k + 3] = s; d[k + 4] = s + 2; d[k + 5] = s + 3; }
  }
  out() { return this.n ? { pos: this.pos.slice(0, this.n * 3), uvl: this.uvl.slice(0, this.n * 3), lit: this.lit.slice(0, this.n * 4), nrm: this.nrm.slice(0, this.n * 4), idx: this.idx.slice(0, this.k) } : null; }
}
const S = new Buf(), L = new Buf();

function flood(F, qt, maxI) {
  let qh = 0;
  while (qh < qt) {
    const i = Q[qh++ & (QN - 1)], l = F[i]; if (l < 2) continue;
    const x = i % W, z = ((i / W) | 0) % W;
    for (let d = 0; d < 6; d++) {
      if ((d === 0 && x === W - 1) || (d === 1 && x === 0) || (d === 4 && z === W - 1) || (d === 5 && z === 0)) continue;
      const j = i + FOFF[d]; if (j < 0 || j >= maxI) continue;
      const at = T_ATT[V[j]]; if (at === 15) continue;
      const nl = l - 1 - at; if (nl > F[j]) { F[j] = nl; Q[qt++ & (QN - 1)] = j; }
    }
  }
}

export function mesh(chunks) { // chunks: 9 массивов, порядок z*3+x
  let maxY = 0;
  for (let c = 0; c < 9; c++) { const d = chunks[c]; let i = d.length - 1; while (i > 0 && d[i] === 0) i--; maxY = Math.max(maxY, i >> 8); }
  maxY = Math.min(H - 1, maxY + 2);
  const maxI = (maxY + 1) * A;
  for (let c = 0; c < 9; c++) {
    const d = chunks[c], ox = (c % 3) * 16, oz = ((c / 3) | 0) * 16;
    for (let y = 0; y <= maxY; y++) for (let z = 0; z < 16; z++) { const s = z * 16 + y * 256; V.set(d.subarray(s, s + 16), ox + (oz + z) * W + y * A); }
  }
  SKY.fill(0, 0, maxI); BLK.fill(0, 0, maxI);
  for (let c = 0; c < A; c++) {
    let y = maxY, l = 15; top[c] = maxY + 1;
    for (; y >= 0; y--) { const i = c + y * A, at = T_ATT[V[i]]; if (at === 15) break; l -= at; if (l <= 0) break; SKY[i] = l; if (l === 15) top[c] = y; }
  }
  let qt = 0;
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const c = x + z * W; let m = top[c];
    if (x) m = Math.max(m, top[c - 1]); if (x < W - 1) m = Math.max(m, top[c + 1]); if (z) m = Math.max(m, top[c - W]); if (z < W - 1) m = Math.max(m, top[c + W]);
    for (let y = Math.max(0, top[c] - 4); y < m && y <= maxY; y++) if (SKY[c + y * A] > 1) Q[qt++] = c + y * A;
    if (m === top[c] && top[c] <= maxY) Q[qt++] = c + top[c] * A;
  }
  flood(SKY, qt, maxI);
  qt = 0;
  for (let i = 0; i < maxI; i++) { const l = T_LIGHT[V[i]]; if (l) { BLK[i] = l; Q[qt++] = i; } }
  flood(BLK, qt, maxI);

  S.reset(); L.reset();
  const light = new Uint8Array(256 * H).fill(0xf0);
  for (let y = 0; y <= maxY; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = x + 16 + (z + 16) * W + y * A, id = V[i];
    light[x + z * 16 + y * 256] = SKY[i] << 4 | BLK[i];
    if (!id) continue;
    const kind = T_KIND[id], sway = T_SWAY[id], em = T_LIGHT[id] * 17;
    if (kind === KIND.CUBE) {
      for (let f = 0; f < 6; f++) {
        const j = i + FOFF[f]; if (j < 0) continue;
        const nb = j < maxI ? V[j] : 0; if (T_OCC[nb] || (T_SELF[id] && nb === id)) continue;
        const [nm, cs] = FACES[f], tile = T_TILE[id * 3 + (f === 2 ? 0 : f === 3 ? 2 : 1)], aos = [0, 0, 0, 0];
        for (let v = 0; v < 4; v++) {
          let s = 0, b = 0, n = 0, occ = 0; const co = CORN[f][v];
          const add = q => { if (q < 0 || q >= maxI) { s += 15; n++; return 0; } const t = V[q]; if (T_ATT[t] < 15) { s += SKY[q]; b += BLK[q]; n++; } return T_OCC[t]; };
          add(j); const o1 = add(j + co[0]), o2 = add(j + co[1]);
          if (o1 && o2) occ = 3; else occ = o1 + o2 + add(j + co[2]);
          aos[v] = 3 - occ; n = Math.max(1, n);
          const c = cs[v];
          S.v(x + c[0], y + c[1], z + c[2], UV[v][0], UV[v][1], tile, s / n * 17, b / n * 17, 120 + aos[v] * 45, em, nm[0], nm[1], nm[2], sway);
        }
        S.quad(aos[0] + aos[2] < aos[1] + aos[3]);
      }
    } else if (kind === KIND.CROSS) {
      const s = SKY[i] * 17, b = BLK[i] * 17, t = T_TILE[id * 3 + 1], h = ((x * 7 + z * 13 + y) % 5) * .03 - .06;
      for (const [x0, z0, x1, z1] of [[.1, .1, .9, .9], [.9, .9, .1, .1], [.1, .9, .9, .1], [.9, .1, .1, .9]]) {
        S.v(x + x0 + h, y, z + z0 - h, 0, 0, t, s, b, 200, em, 0, 1, 0, 0); S.v(x + x1 + h, y, z + z1 - h, 1, 0, t, s, b, 200, em, 0, 1, 0, 0);
        S.v(x + x1 + h, y + 1, z + z1 - h, 1, 1, t, s, b, 255, em, 0, 1, 0, sway * 2); S.v(x + x0 + h, y + 1, z + z0 - h, 0, 1, t, s, b, 255, em, 0, 1, 0, sway * 2); S.quad(false);
      }
    } else if (kind === KIND.BOXES) {
      const s = SKY[i] * 17, b = BLK[i] * 17;
      for (const bx of BLOCKS[id].boxes) for (let f = 0; f < 6; f++) {
        const [nm, cs] = FACES[f], ax = f >> 1, edge = f % 2 ? bx[[0, 1, 2][ax]] === 0 : bx[3 + ax] === 1;
        if (edge) { const j = i + FOFF[f]; if (j >= 0 && j < maxI && (T_OCC[V[j]] || (V[j] === id && ax === 1))) continue; }
        const t = T_TILE[id * 3 + (f === 2 ? 0 : f === 3 ? 2 : 1)];
        for (let v = 0; v < 4; v++) {
          const c = cs[v], px = c[0] ? bx[3] : bx[0], py = c[1] ? bx[4] : bx[1], pz = c[2] ? bx[5] : bx[2];
          const u = ax === 0 ? (f === 0 ? 1 - pz : pz) : ax === 2 ? (f === 4 ? px : 1 - px) : px, w = ax === 1 ? (f === 2 ? 1 - pz : pz) : py;
          S.v(x + px, y + py, z + pz, u, w, t, s, b, py > .3 ? 255 : 210, em, nm[0], nm[1], nm[2], 0);
        }
        S.quad(false);
      }
    } else {
      const wat = !T_LIGHT[id], O = wat ? L : S, t = T_TILE[id * 3], same = q => q >= 0 && q < maxI && T_KIND[V[q]] === KIND.LIQUID && (!T_LIGHT[V[q]]) === wat;
      const hof = q => same(q + A) ? 1 : liquidHeight(BLOCKS[V[q]].level), h = hof(i), s = SKY[i] * 17, b = BLK[i] * 17;
      for (let f = 0; f < 6; f++) {
        const j = i + FOFF[f]; if (j < 0) continue;
        let lo = 0; const nb = j < maxI ? V[j] : 0;
        if (same(j)) { if (f === 2 || f === 3) continue; lo = hof(j); if (lo >= h - .001) continue; }
        else if (T_OCC[nb] && !(f === 2 && h < 1)) continue;
        const [nm, cs] = FACES[f], sj = j < maxI ? Math.max(s, SKY[j] * 17) : 255, bj = j < maxI ? Math.max(b, BLK[j] * 17) : b;
        for (let v = 0; v < 4; v++) { const c = cs[v]; O.v(x + c[0], y + (c[1] ? h : lo), z + c[2], UV[v][0], UV[v][1], t, sj, bj, 255, em, nm[0], nm[1], nm[2], 0); }
        O.quad(false);
      }
    }
  }
  return { solid: S.out(), liquid: L.out(), light, maxY };
}
