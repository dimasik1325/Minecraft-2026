// Генерация мира. Чанк зависит только от зерна и координат, поэтому швов нет.
import { B, H, SEA, cidx } from './blocks.js';
import { Noise, hash2, rng } from './noise.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const BIOMES = ['Янтарные луга', 'Синебор', 'Розовые пески', 'Светогрибье', 'Снежные зубцы'];

export class Generator {
  constructor(seed) {
    this.seed = seed; this.a = new Noise(seed); this.b = new Noise(seed ^ 0x51ab3); this.c = new Noise(seed ^ 0x9e377);
  }
  height(x, z) {
    const { a, b } = this;
    const land = a.fbm(x / 230, z / 230, 4);
    const m = ss(.02, .38, b.fbm(x / 380 + 9, z / 380 - 4, 2));
    const r = 1 - Math.abs(b.n2(x / 95, z / 95)); const ridge = r * r * r;
    let h = SEA + 6 + land * 26 + a.n2(x / 34, z / 34) * 2.6 + m * (ridge * 50 + 5);
    const rv = Math.abs(a.n2(x / 270 + 50, z / 270 + 50)); // реки
    h += (SEA - 5 - h) * (1 - ss(.018, .085, rv)) * (1 - m * .75);
    return Math.max(8, Math.min(H - 14, Math.floor(h)));
  }
  biome(x, z, h) {
    if (h > 84 + this.a.n2(x / 20, z / 20) * 5) return 4;
    const t = this.c.fbm(x / 330, z / 330, 2), w = this.c.fbm(x / 290 + 70, z / 290 - 30, 2);
    if (t > .17) return 2;
    if (w > .19) return 3;
    if (t < -.08) return 1;
    return 0;
  }
  carved(x, y, z, h) {
    if (y < 5 || y > h) return false;
    if (h <= SEA + 1 && y > h - 6) return false;
    const n1 = this.a.n3(x / 34, y / 22, z / 34), n2 = this.b.n3(x / 34, y / 22, z / 34);
    const lim = y > h - 5 ? .006 : .0125;
    if (n1 * n1 + n2 * n2 < lim) return true;
    return y < 40 && y < h - 8 && this.c.n3(x / 42, y / 18, z / 42) > .47;
  }
  // точка структуры в ячейке сетки (или null)
  site(gx, gz) {
    const S = 88, s = this.seed + 777;
    if (hash2(gx, gz, s) > .72) return null;
    const x = gx * S + 12 + Math.floor(hash2(gx, gz, s + 1) * (S - 24)), z = gz * S + 12 + Math.floor(hash2(gx, gz, s + 2) * (S - 24));
    const h = this.height(x, z), under = hash2(gx, gz, s + 3) < .4;
    if (!under && h <= SEA + 1) return null;
    return { x, z, y: under ? 16 + Math.floor(hash2(gx, gz, s + 4) * 16) : h, under };
  }
  chunk(cx, cz) {
    const d = new Uint8Array(16 * 16 * H), X0 = cx * 16, Z0 = cz * 16, M = 3, W = 16 + M * 2;
    const hs = new Int16Array(W * W), bs = new Uint8Array(W * W);
    for (let z = -M; z < 16 + M; z++) for (let x = -M; x < 16 + M; x++) {
      const i = x + M + (z + M) * W; hs[i] = this.height(X0 + x, Z0 + z); bs[i] = this.biome(X0 + x, Z0 + z, hs[i]);
    }
    const set = (x, y, z, id, soft) => {
      if (x < 0 || z < 0 || x > 15 || z > 15 || y < 0 || y >= H) return;
      const i = cidx(x, y, z); if (soft && d[i] !== 0 && d[i] !== B.blades) return; d[i] = id;
    };
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = X0 + x, wz = Z0 + z, i = x + M + (z + M) * W, h = hs[i], bi = bs[i];
      const depth = 3 + Math.floor(hash2(wx, wz, this.seed) * 2), beach = h <= SEA + 1;
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id = 0;
        if (y === 0 || (y < 3 && hash2(wx + y * 31, wz, this.seed + 5) < .5)) id = B.rootstone;
        else if (y > h) id = y === SEA && bi === 4 ? B.ice : B.water;
        else if (y > h - depth) {
          if (beach) id = h < SEA - 2 && this.b.n2(wx / 9, wz / 9) > .3 ? B.clay : B.sand;
          else if (bi === 2) id = y > h - 3 ? B.sand : B.sandstone;
          else if (bi === 4) id = y === h ? B.snowturf : h > 92 ? B.slate : B.soil;
          else id = y === h ? (bi === 3 ? B.mycel : B.turf) : B.soil;
        } else id = bi === 2 && y > h - 9 ? B.sandstone : B.slate;
        if (id !== B.rootstone && id !== B.water && id !== B.ice && this.carved(wx, y, wz, h)) id = y <= 10 ? B.magma : 0;
        d[cidx(x, y, z)] = id;
      }
    }
    // руды
    const r = rng(Math.floor(hash2(cx, cz, this.seed + 11) * 4294967295));
    const vein = (id, count, size, y0, y1) => {
      for (let k = 0; k < count; k++) {
        let x = Math.floor(r() * 16), z = Math.floor(r() * 16), y = y0 + Math.floor(r() * (y1 - y0));
        for (let j = 0; j < size; j++) {
          if (x >= 0 && z >= 0 && x < 16 && z < 16 && y > 0 && y < H && d[cidx(x, y, z)] === B.slate) d[cidx(x, y, z)] = id;
          const q = Math.floor(r() * 6); if (q < 2) x += q ? 1 : -1; else if (q < 4) y += q - 2 ? 1 : -1; else z += q - 4 ? 1 : -1;
        }
      }
    };
    vein(B.ore_coal, 13, 12, 12, 100); vein(B.ore_copper, 9, 9, 14, 72); vein(B.ore_iron, 8, 7, 6, 50);
    vein(B.ore_lunite, 4, 6, 4, 32); vein(B.ore_iskrit, 2, 4, 3, 15);
    // кристаллы и грибы в пещерах
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(r() * 16), z = Math.floor(r() * 16), h = hs[x + M + (z + M) * W]; let y = 6 + Math.floor(r() * 50);
      if (y > h - 6 || d[cidx(x, y, z)] !== 0) continue;
      while (y > 5 && d[cidx(x, y - 1, z)] === 0) y--;
      if (d[cidx(x, y - 1, z)] === B.slate) d[cidx(x, y, z)] = r() < .42 ? B.crystal_cyan : r() < .5 ? B.crystal_amber : B.glowcap;
    }
    // руины и кельи рядом с чанком
    const gx = Math.floor(X0 / 88), gz = Math.floor(Z0 / 88), sites = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = this.site(gx + a, gz + b); if (q && Math.abs(q.x - X0 - 8) < 22 && Math.abs(q.z - Z0 - 8) < 22) sites.push(q); }
    // растительность
    for (let z = -M; z < 16 + M; z++) for (let x = -M; x < 16 + M; x++) {
      const wx = X0 + x, wz = Z0 + z, i = x + M + (z + M) * W, h = hs[i], bi = bs[i];
      if (h <= SEA + 1) continue;
      const v = hash2(wx, wz, this.seed + 21), grove = this.b.n2(wx / 48, wz / 48);
      const dens = [.010 + Math.max(0, grove) * .05, .045, .012, .02, h < 92 ? .008 : 0][bi];
      if (v < dens && !sites.some(q => !q.under && Math.hypot(q.x - wx, q.z - wz) < 10)) {
        let ok = true; // не ставим деревья вплотную
        for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2; dx++) if ((dx || dz) && hash2(wx + dx, wz + dz, this.seed + 21) < v) { ok = false; break; }
        if (ok && !this.carved(wx, h, wz, h) && !this.carved(wx, h - 1, wz, h)) this.tree(set, x, h + 1, z, bi, hash2(wx, wz, this.seed + 22));
      } else if (x >= 0 && z >= 0 && x < 16 && z < 16 && d[cidx(x, h + 1, z)] === 0) {
        const g = d[cidx(x, h, z)]; if (g !== B.turf && g !== B.mycel) continue;
        const p = hash2(wx, wz, this.seed + 23), patch = this.a.n2(wx / 13, wz / 13); let id = 0;
        if (bi === 3) id = p < .05 ? B.glowcap : p < .08 ? B.duskbell : p < .2 ? B.blades : 0;
        else if (p < .16 + patch * .3) id = B.blades;
        else if (p > .985 - Math.max(0, patch) * .05) id = bi === 1 ? B.duskbell : patch > .2 ? B.emberbell : B.duskbell;
        else if (p > .975 && patch < 0) id = B.bush;
        if (id) d[cidx(x, h + 1, z)] = id;
      }
    }
    for (const q of sites) this.ruin(set, q, q.x - X0, q.z - Z0);
    return d;
  }
  tree(set, x, y, z, bi, r) {
    if (bi === 2) { const h = 2 + Math.floor(r * 3); for (let i = 0; i < h; i++) set(x, y + i, z, B.coralstem, true); return; }
    if (bi === 3) {
      const h = 4 + Math.floor(r * 4); for (let i = 0; i < h; i++) set(x, y + i, z, B.stem);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        const m = Math.max(Math.abs(dx), Math.abs(dz)), c = Math.abs(dx) + Math.abs(dz);
        if (m < 2) set(x + dx, y + h, z + dz, B.cap, true); else if (c < 4) set(x + dx, y + h - 1, z + dz, B.cap, true);
      }
      return;
    }
    if (bi === 1 || bi === 4) {
      const h = 7 + Math.floor(r * 5);
      for (let i = 0; i < h; i++) set(x, y + i, z, B.pinelog);
      for (let i = 2; i <= h + 1; i++) {
        const R = i > h - 1 ? 0 : i % 2 ? 1 : Math.min(3, 1 + Math.ceil((h - i) / 3.2));
        for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) if (Math.abs(dx) + Math.abs(dz) <= R + (R > 1 ? 1 : 0)) set(x + dx, y + i, z + dz, B.pineleaf, true);
      }
      return;
    }
    const h = 5 + Math.floor(r * 3); // янтарник: широкая слоистая крона
    for (let i = 0; i < h; i++) set(x, y + i, z, B.amberlog);
    const R = r > .5 ? 3 : 2.5;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const q = dx * dx + dz * dz + dy * dy * 2.2; if (q <= R * R + (hash2(x + dx * 7, z + dz * 5 + dy, 3) - .5) * 2.4) set(x + dx, y + h - 1 + dy, z + dz, B.amberleaf, true);
    }
  }
  ruin(set, s, x, z) {
    const y = s.y, R = 5;
    if (s.under) {
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) for (let dy = 0; dy <= 6; dy++) {
        const wall = Math.abs(dx) === R || Math.abs(dz) === R || dy === 0 || dy === 6;
        const gap = (dx === 0 || dz === 0) && dy > 0 && dy < 4 && (Math.abs(dx) === R || Math.abs(dz) === R);
        set(x + dx, y + dy, z + dz, wall && !gap ? (hash2(dx + s.x, dz + dy * 9, 4) < .14 ? B.runeglyph : B.runestone) : 0);
      }
      for (const [a, b] of [[-3, -3], [3, 3], [-3, 3], [3, -3]]) for (let dy = 1; dy < 6; dy++) set(x + a, y + dy, z + b, dy === 3 ? B.runeglyph : B.runestone);
      set(x + 2, y + 1, z, B.crystal_amber); set(x - 2, y + 1, z, B.crystal_cyan); set(x, y + 1, z, B.chest);
      return;
    }
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const q = Math.sqrt(dx * dx + dz * dz); if (q > R + .4) continue;
      for (let dy = 1; dy < 8; dy++) set(x + dx, y + dy, z + dz, 0);
      for (let dy = -4; dy <= 0; dy++) set(x + dx, y + dy, z + dz, B.runestone);
    }
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, px = Math.round(Math.cos(a) * 4.4), pz = Math.round(Math.sin(a) * 4.4), ph = 2 + Math.floor(hash2(s.x + k, s.z, 8) * 5);
      for (let i = 1; i <= ph; i++) set(x + px, y + i, z + pz, i === 2 ? B.runeglyph : B.runestone);
    }
    set(x, y + 1, z, B.chest); set(x + 1, y + 1, z + 1, B.crystal_amber); set(x - 1, y + 1, z - 1, B.crystal_cyan);
  }
}
