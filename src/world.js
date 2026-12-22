import { B, BLOCKS, OP, EMIT, SOLID } from './blocks.js';
import { Noise, hash, rng } from './noise.js';
export const CS = 16, H = 96, SEA = 32;
export const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const SOILS = new Set([B.TURF, B.VTURF, B.SOIL, B.SNOW, B.SAND]);

export class World {
  constructor(seed, edits = {}) {
    this.seed = seed | 0; this.chunks = new Map(); this.edits = new Map(); this.flow = [];
    for (const k in edits) { const m = new Map(), a = edits[k]; for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]); this.edits.set(k, m); }
    this.a = new Noise(this.seed); this.b = new Noise(this.seed + 101); this.c = new Noise(this.seed + 202);
    const r = rng(this.seed + 5), a0 = r() * 6.28;
    this.obelisks = [80, 130, 180].map((d, i) => {
      // ищем сушу рядом с намеченным местом
      let best = null;
      for (let k = 0; k < 24; k++) {
        const an = a0 + i * 2.094 + k * .11, x = Math.round(Math.cos(an) * (d + k)), z = Math.round(Math.sin(an) * (d + k)), h = this.height(x, z);
        const score = Math.abs(h - 38); if (!best || score < best.score) best = { x, z, y: Math.max(h, SEA) + 1, score };
      }
      return { x: best.x, y: best.y, z: best.z };
    });
  }
  // ---- генерация ----
  climate(x, z) { return [this.b.fbm(x / 260, z / 260, 2) * 1.6, this.c.fbm(x / 210 + 50, z / 210, 2) * 1.6]; }
  biome(x, z) { const [t, m] = this.climate(x, z); return t < -.32 ? 'frost' : t > .3 && m < .15 ? 'dunes' : m > .1 ? 'dusk' : 'meadow'; }
  height(x, z) {
    const c = this.a.fbm(x / 230, z / 230, 3), hill = this.b.fbm(x / 64, z / 64, 3);
    const mt = Math.max(0, this.c.fbm(x / 190, z / 190, 2) + .02), ridge = 1 - Math.abs(this.a.fbm(x / 80 + 9, z / 80, 3)) * 2.2;
    const h = 37 + c * 24 + hill * 9 + mt * mt * 190 * Math.max(0, ridge);
    return Math.max(8, Math.min(H - 16, Math.round(h)));
  }
  cave(x, y, z) {
    const a = this.a.n3(x / 21, y / 14, z / 21); if (Math.abs(a) > .13) return false;
    return Math.abs(this.b.n3(x / 23, y / 16, z / 23)) < .13;
  }
  generate(cx, cz) {
    const bl = new Uint8Array(CS * CS * H), X0 = cx * CS, Z0 = cz * CS, hs = new Int16Array(256), s = this.seed;
    const put = (x, y, z, id, soft) => {
      x -= X0; z -= Z0; if (x < 0 || z < 0 || x > 15 || z > 15 || y < 1 || y >= H - 1) return;
      const i = x | z << 4 | y << 8; if (!soft || !bl[i] || BLOCKS[bl[i]].cross) bl[i] = id;
    };
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = X0 + x, wz = Z0 + z, h = this.height(wx, wz), bio = this.biome(wx, wz); hs[x | z << 4] = h;
      const beach = h <= SEA + 1 || bio === 'dunes', cold = bio === 'frost' || h > 66;
      const top = beach ? B.SAND : cold ? B.SNOW : bio === 'dusk' ? B.VTURF : B.TURF;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id = y > h ? B.WATER : y === h ? top : y > h - 4 ? (beach ? B.SAND : h > 70 ? B.SLATE : B.SOIL) : B.SLATE;
        if (y === 0) id = B.CORE;
        else if (y <= h && y > 1 && (h > SEA + 2 || y < h - 6) && this.cave(wx, y, wz)) id = 0;
        bl[x | z << 4 | y << 8] = id;
      }
    }
    const r = rng(hash(cx, 1, cz, s) * 1e9);
    const vein = (id, tries, lo, hi, size) => {
      for (let i = 0; i < tries; i++) {
        let x = r() * 16 | 0, y = lo + r() * (hi - lo) | 0, z = r() * 16 | 0;
        for (let k = 0; k < size; k++) {
          const j = x | z << 4 | y << 8; if (bl[j] === B.SLATE) bl[j] = id;
          x = Math.min(15, Math.max(0, x + (r() * 3 | 0) - 1)); y = Math.max(2, y + (r() * 3 | 0) - 1); z = Math.min(15, Math.max(0, z + (r() * 3 | 0) - 1));
        }
      }
    };
    vein(B.HEAT, 11, 6, 70, 9); vein(B.COPPER, 7, 4, 46, 7); vein(B.MOON, 3, 2, 18, 5);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const h = hs[x | z << 4], wx = X0 + x, wz = Z0 + z;
      for (let y = 2; y < h - 5; y++) { // самосветы растут на полу пещер
        const i = x | z << 4 | y << 8;
        if (!bl[i] && bl[i - 256] === B.SLATE && hash(wx, y, wz, s + 3) < .022) bl[i] = B.CLUSTER;
      }
      const i = x | z << 4 | (h + 1) << 8, g = bl[i - 256];
      if ((g === B.TURF || g === B.VTURF) && !bl[i]) {
        const q = hash(wx, 5, wz, s), patch = this.c.n2(wx / 11, wz / 11);
        if (q < .10 + patch * .22) bl[i] = B.REED; else if (q > .985) bl[i] = B.GLOWER; else if (q > .977) bl[i] = B.BUSH;
      }
    }
    for (let z = Z0 - 4; z < Z0 + 20; z++) for (let x = X0 - 4; x < X0 + 20; x++) {
      const q = hash(x, 9, z, s); if (q > .02) continue;
      const bio = this.biome(x, z); if (q > { meadow: .006, dusk: .017, frost: .005, dunes: 0 }[bio]) continue;
      const h = this.height(x, z); if (h <= SEA + 1 || h > 64 || this.cave(x, h, z)) continue;
      if (this.obelisks.some(o => Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9)) continue;
      const k = hash(x, 11, z, s);
      if (bio === 'meadow') this.umbrella(put, x, h, z, k); else this.spire(put, x, h, z, k);
    }
    for (const o of this.obelisks) this.shrine(put, o);
    const e = this.edits.get(cx + ',' + cz); if (e) for (const [i, id] of e) bl[i] = id;
    return { cx, cz, blocks: bl, light: new Uint8Array(CS * CS * H), dirty: true, mesh: null, top: 0 };
  }
  umbrella(put, x, h, z, k) { // зонтичное дерево: слои-диски
    const n = 5 + (k * 4 | 0);
    for (let i = 1; i <= n; i++) put(x, h + i, z, B.AMBER);
    const disc = (y, r) => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b <= r * r + .6) put(x + a, y, z + b, B.CORAL, true); };
    disc(h + n, 3.4); disc(h + n + 1, 2.2); if (k > .4) disc(h + n - 3, 1.5);
    for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) put(x + a, h + n - 1, z + b, B.CORAL, true);
  }
  spire(put, x, h, z, k) { // спиральное дерево-шпиль
    const n = 8 + (k * 6 | 0);
    for (let i = 1; i <= n; i++) put(x, h + i, z, B.VTRUNK);
    for (let i = 3; i <= n + 2; i++) {
      const r = (1 - (i - 3) / n) * 2.6 + .5, an = i * 1.1 + k * 6;
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
        const d = Math.hypot(a, b); if (d < 1.2 && i > 3 || d <= r && Math.cos(Math.atan2(b, a) - an) > -.15) put(x + a, h + i, z + b, B.VIOLET, true);
      }
    }
  }
  shrine(put, o) {
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const d = Math.hypot(a, b); if (d > 4.4) continue;
      for (let y = 0; y < 11; y++) put(o.x + a, o.y + y, o.z + b, 0);
      for (let y = 1; y < 7; y++) put(o.x + a, o.y - y, o.z + b, y === 1 ? (d > 3.5 ? B.BRICK : B.POLISH) : B.SLATE);
    }
    for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) {
      for (let y = 0; y < 6; y++) put(o.x + a, o.y + y, o.z + b, y === 3 ? B.COPPERB : B.BRICK);
      put(o.x + a, o.y + 6, o.z + b, B.GEMB);
    }
    put(o.x, o.y, o.z, B.POLISH); put(o.x, o.y + 1, o.z, B.OBE);
  }
  // ---- доступ ----
  chunkAt(x, z) { return this.chunks.get(key(x >> 4, z >> 4)); }
  get(x, y, z) { if (y < 0) return B.CORE; if (y >= H) return 0; const c = this.chunkAt(x, z); return c ? c.blocks[(x & 15) | (z & 15) << 4 | y << 8] : 0; }
  solid(x, y, z) { if (!this.chunkAt(x, z)) return true; return SOLID[this.get(x, y, z)] === 1; }
  lightAt(x, y, z) { if (y < 0) return 0; if (y >= H) return 240; const c = this.chunkAt(x, z); return c ? c.light[(x & 15) | (z & 15) << 4 | y << 8] : 240; }
  lit(ch, x, y, z) { const l = this.lightAt(x, y, z); return ch ? l >> 4 : l & 15; }
  setLit(ch, x, y, z, v) {
    const c = this.chunkAt(x, z); if (!c) return; const lx = x & 15, lz = z & 15, i = lx | lz << 4 | y << 8;
    c.light[i] = ch ? c.light[i] & 15 | v << 4 : c.light[i] & 240 | v; this.touch(c, lx, lz);
  }
  touch(c, lx, lz) {
    c.dirty = true;
    const dx = lx === 0 ? -1 : lx === 15 ? 1 : 0, dz = lz === 0 ? -1 : lz === 15 ? 1 : 0;
    const m = (a, b) => { const n = this.chunks.get(key(c.cx + a, c.cz + b)); if (n) n.dirty = true; };
    if (dx) m(dx, 0); if (dz) m(0, dz); if (dx && dz) m(dx, dz);
  }
  addChunk(cx, cz) {
    const c = this.generate(cx, cz), { blocks: bl, light: lt } = c; this.chunks.set(key(cx, cz), c);
    const hs = new Uint8Array(256); let mx = 0; const sq = [], bq = [];
    for (let i = 0; i < 256; i++) {
      let l = 15, h = 0;
      for (let y = H - 1; y >= 0; y--) {
        const j = i | y << 8; l = Math.max(0, l - (l < 15 ? Math.max(1, OP[bl[j]]) : OP[bl[j]])); if (l < 15 && !h) h = y + 1; if (bl[j] && !c.top) c.top = y; if (bl[j] && y > c.top) c.top = y;
        lt[j] = l << 4 | EMIT[bl[j]]; if (EMIT[bl[j]]) bq.push(cx * 16 + (i & 15), y, cz * 16 + (i >> 4));
      }
      hs[i] = h; if (h > mx) mx = h;
    }
    for (let i = 0; i < 256; i++) {
      const x = i & 15, z = i >> 4; let m = 0;
      if (x) m = Math.max(m, hs[i - 1]); if (x < 15) m = Math.max(m, hs[i + 1]); if (z) m = Math.max(m, hs[i - 16]); if (z < 15) m = Math.max(m, hs[i + 16]);
      for (let y = 0; y < m; y++) if (lt[i | y << 8] >> 4 > 1) sq.push(cx * 16 + x, y, cz * 16 + z);
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mx = Math.max(mx, (this.chunks.get(key(cx + a, cz + b))?.top ?? 0) + 2);
    const edge = (x, z) => { for (let y = 0; y < Math.min(H, mx); y++) { const l = this.lightAt(x, y, z); if (l >> 4 > 1) sq.push(x, y, z); if ((l & 15) > 1) bq.push(x, y, z); } };
    const X = cx * 16, Z = cz * 16, has = (a, b) => this.chunks.has(key(cx + a, cz + b));
    for (let i = 0; i < 16; i++) {
      if (has(-1, 0)) { edge(X, Z + i); edge(X - 1, Z + i); } if (has(1, 0)) { edge(X + 15, Z + i); edge(X + 16, Z + i); }
      if (has(0, -1)) { edge(X + i, Z); edge(X + i, Z - 1); } if (has(0, 1)) { edge(X + i, Z + 15); edge(X + i, Z + 16); }
    }
    this.spread(1, sq); this.spread(0, bq);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const n = this.chunks.get(key(cx + a, cz + b)); if (n) n.dirty = true; }
    return c;
  }
  spread(ch, q) {
    for (let i = 0; i < q.length; i += 3) {
      const x = q[i], y = q[i + 1], z = q[i + 2], l = this.lit(ch, x, y, z); if (l < 2) continue;
      for (const [a, b, c] of DIRS) {
        const X = x + a, Y = y + b, Z = z + c; if (Y < 0 || Y >= H || !this.chunkAt(X, Z)) continue;
        const o = OP[this.get(X, Y, Z)]; if (o > 14) continue;
        const v = ch && b < 0 && l === 15 && !o ? 15 : l - Math.max(1, o);
        if (v > this.lit(ch, X, Y, Z)) { this.setLit(ch, X, Y, Z, v); q.push(X, Y, Z); }
      }
    }
  }
  relight(ch, x, y, z) {
    const q = [x, y, z, this.lit(ch, x, y, z)], add = []; this.setLit(ch, x, y, z, 0);
    for (let i = 0; i < q.length; i += 4) {
      const X = q[i], Y = q[i + 1], Z = q[i + 2], l = q[i + 3];
      if (!ch) { const e = EMIT[this.get(X, Y, Z)]; if (e) { this.setLit(0, X, Y, Z, e); add.push(X, Y, Z); } }
      else if (Y === H - 1) { this.setLit(1, X, Y, Z, 15); add.push(X, Y, Z); }
      for (const [a, b, c] of DIRS) {
        const nx = X + a, ny = Y + b, nz = Z + c; if (ny < 0 || ny >= H || !this.chunkAt(nx, nz)) continue;
        const n = this.lit(ch, nx, ny, nz); if (!n) continue;
        if (n < l || ch && b < 0 && l === 15 && n === 15) { this.setLit(ch, nx, ny, nz, 0); q.push(nx, ny, nz, n); } else add.push(nx, ny, nz);
      }
    }
    this.spread(ch, add);
  }
  set(x, y, z, id) {
    if (y < 1 || y >= H - 1) return false; const c = this.chunkAt(x, z); if (!c) return false;
    const lx = x & 15, lz = z & 15, i = lx | lz << 4 | y << 8; if (c.blocks[i] === id) return false;
    c.blocks[i] = id; if (id && y > c.top) c.top = y; this.touch(c, lx, lz);
    const k = c.cx + ',' + c.cz; let e = this.edits.get(k); if (!e) this.edits.set(k, e = new Map()); e.set(i, id);
    this.relight(1, x, y, z); this.relight(0, x, y, z);
    const up = this.get(x, y + 1, z); if (BLOCKS[up].cross && !this.supports(up, id)) this.set(x, y + 1, z, 0);
    if (!id) this.flow.push([x, y, z, 7]);
    return true;
  }
  supports(plant, ground) { return BLOCKS[plant].need === 'soil' ? SOILS.has(ground) && ground !== B.SAND : !!SOLID[ground]; }
  stepWater() { // вода затекает в открытые полости, но не дальше семи блоков
    const q = this.flow; this.flow = [];
    for (const [x, y, z, n] of q) {
      const cur = this.get(x, y, z); if (cur || !this.chunkAt(x, z)) continue;
      if (![[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => this.get(x + a, y + b, z + c) === B.WATER)) continue;
      this.set(x, y, z, B.WATER); if (n < 1) continue;
      for (const [a, b, c] of DIRS) if (b <= 0 && !this.get(x + a, y + b, z + c)) this.flow.push([x + a, y + b, z + c, n - 1]);
    }
  }
  raycast(o, d, max) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z), n = [0, 0, 0], t = 0;
    const s = [Math.sign(d.x), Math.sign(d.y), Math.sign(d.z)], dl = [Math.abs(1 / d.x), Math.abs(1 / d.y), Math.abs(1 / d.z)];
    const m = [s[0] > 0 ? x + 1 - o.x : o.x - x, s[1] > 0 ? y + 1 - o.y : o.y - y, s[2] > 0 ? z + 1 - o.z : o.z - z].map((v, i) => s[i] ? v * dl[i] : Infinity);
    while (t <= max) {
      const id = this.get(x, y, z); if (id && id !== B.WATER) return { x, y, z, id, n, t };
      const i = m[0] < m[1] ? (m[0] < m[2] ? 0 : 2) : m[1] < m[2] ? 1 : 2;
      t = m[i]; m[i] += dl[i]; n = [0, 0, 0]; n[i] = -s[i]; if (i === 0) x += s[0]; else if (i === 1) y += s[1]; else z += s[2];
    }
    return null;
  }
  spawn() {
    for (let r = 0; r < 300; r += 3) for (let k = 0; k < 12; k++) {
      const x = Math.round(Math.cos(k * .524) * r), z = Math.round(Math.sin(k * .524) * r), h = this.height(x, z);
      const bio = this.biome(x, z);
      if (h > SEA + 2 && h < 52 && (bio === 'meadow' || bio === 'dusk') && !this.cave(x, h, z)) return { x: x + .5, y: h + 1.01, z: z + .5 };
    }
    return { x: .5, y: H - 10, z: .5 };
  }
  serialize() { const o = {}; for (const [k, m] of this.edits) { const a = []; for (const [i, id] of m) a.push(i, id); o[k] = a; } return o; }
}
// AABB-физика, общая для игрока и существ. e: {x,y,z,vx,vy,vz,w,h}
export function moveBody(w, e, dt) {
  const hit = (x, y, z) => {
    const r = e.w / 2;
    for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) for (let b = Math.floor(y); b <= Math.floor(y + e.h); b++) for (let c = Math.floor(z - r); c <= Math.floor(z + r); c++)
      if (w.solid(a, b, c)) return true;
    return false;
  };
  e.ground = e.wall = false;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / .2)), d = dt / n;
  for (let i = 0; i < n; i++) {
    const edge = e.sneak && e.onGround;
    let nx = e.x + e.vx * d; if (hit(nx, e.y, e.z)) { e.vx = 0; e.wall = true; } else if (edge && !hit(nx, e.y - .6, e.z)) e.vx = 0; else e.x = nx;
    let nz = e.z + e.vz * d; if (hit(e.x, e.y, nz)) { e.vz = 0; e.wall = true; } else if (edge && !hit(e.x, e.y - .6, nz)) e.vz = 0; else e.z = nz;
    const ny = e.y + e.vy * d;
    if (hit(e.x, ny, e.z)) {
      if (e.vy <= 0) { e.ground = true; const f = Math.floor(ny) + 1.001; if (f <= e.y + .01 && !hit(e.x, f, e.z)) e.y = f; }
      e.vy = 0;
    } else e.y = ny;
  }
  e.onGround = e.ground;
}
