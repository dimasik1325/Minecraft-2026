import * as THREE from 'three';
import { B, BLOCKS, H, KIND, T_KIND, T_OCC, T_SOLID, T_WATER, cidx } from './blocks.js';
import { matSolid, matWater } from './shaders.js';
import { kvSetMany } from './save.js';
import workerSrc from 'worker:./worker.js';
const key = (x, z) => x + ',' + z;

export class World {
  constructor(id, seed, edits, scene) {
    Object.assign(this, { id, seed, edits, scene }); this.chunks = new Map(); this.dirtyEdits = new Set(); this.fluid = new Map(); this.time = 0; this.onBreakPlant = null;
    this.jobs = new Map(); this.jid = 0; this.workers = []; this.group = new THREE.Group(); scene.add(this.group);
    const url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
    for (let i = 0; i < Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)); i++) {
      const w = new Worker(url); w.load = 0; w.onmessage = e => { w.load--; const f = this.jobs.get(e.data.job); this.jobs.delete(e.data.job); if (!this.dead) f(e.data); }; w.onerror = e => console.error('worker', e.message); this.workers.push(w);
    }
  }
  dispose() { this.dead = true; this.workers.forEach(w => w.terminate()); for (const c of this.chunks.values()) this.drop(c); this.scene.remove(this.group); }
  drop(c) { for (const k of ['m0', 'm1']) if (c[k]) { this.group.remove(c[k]); c[k].geometry.dispose(); c[k] = null; } }
  worker() { let b = null; for (const w of this.workers) if (w.load < 2 && (!b || w.load < b.load)) b = w; return b; }
  post(w, m, cb) { m.job = ++this.jid; this.jobs.set(m.job, cb); w.load++; w.postMessage(m); }
  chunkAt(x, z) { return this.chunks.get(key(x >> 4, z >> 4)); }
  get(x, y, z) {
    if (y < 0) return B.rootstone; if (y >= H) return 0;
    const cx = x >> 4, cz = z >> 4; let c = this.last; if (!c || c.cx !== cx || c.cz !== cz) { c = this.chunks.get(key(cx, cz)); if (!c?.blocks) return 0; this.last = c; }
    return c.blocks[cidx(x & 15, y, z & 15)];
  }
  ready(x, z) { return !!this.chunkAt(Math.floor(x), Math.floor(z))?.blocks; }
  light(x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (y >= H) return [15, 0]; const c = this.chunkAt(x, z); if (!c?.light || y < 0) return [y < 0 ? 0 : 15, 0]; const v = c.light[cidx(x & 15, y, z & 15)]; return [v >> 4, v & 15]; }
  surface(x, z) { for (let y = H - 1; y > 0; y--) { const b = this.get(x, y, z); if (T_SOLID[b] || T_KIND[b] === KIND.LIQUID) return y; } return 0; }
  set(x, y, z, id, quiet) {
    if (y < 1 || y >= H) return false; const c = this.chunkAt(x, z); if (!c?.blocks) return false;
    const i = cidx(x & 15, y, z & 15), old = c.blocks[i]; if (old === id) return false; c.blocks[i] = id;
    const k = key(c.cx, c.cz); let e = this.edits.get(k); if (!e) this.edits.set(k, e = new Map()); e.set(i, id); this.dirtyEdits.add(k);
    const lx = x & 15, lz = z & 15;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = this.chunks.get(key(c.cx + dx, c.cz + dz)); if (!n) continue;
      const near = (dx === 0 || (dx < 0 ? lx === 0 : lx === 15)) && (dz === 0 || (dz < 0 ? lz === 0 : lz === 15)); n.dirty = Math.max(n.dirty, near ? 3 : 2);
    }
    if (!quiet) this.touched(x, y, z);
    return true;
  }
  // реакция соседей: песок падает, растения отваливаются, вода течёт
  touched(x, y, z) {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const X = x + dx, Y = y + dy, Z = z + dz, id = this.get(X, Y, Z), b = BLOCKS[id];
      if (b?.falls && !T_SOLID[this.get(X, Y - 1, Z)] && Y > 1) { let q = Y - 1; while (q > 1 && !T_SOLID[this.get(X, q - 1, Z)]) q--; this.set(X, Y, Z, 0, true); this.set(X, q, Z, id, true); this.touched(X, Y, Z); this.touched(X, q, Z); }
      else if (b && (b.kind === KIND.CROSS || b.torch || b.key === 'bedroll') && !T_SOLID[this.get(X, Y - 1, Z)]) { this.set(X, Y, Z, 0, true); this.onBreakPlant?.(X, Y, Z, b); this.touched(X, Y, Z); }
      if (T_WATER[id] || id === 0 || b?.plant) this.fluid.set(X + ',' + Y + ',' + Z, [X, Y, Z]);
    }
  }
  fluidTick() {
    if (!this.fluid.size) return; const q = [...this.fluid.values()].slice(0, 400); for (const [x, y, z] of q) this.fluid.delete(x + ',' + y + ',' + z);
    const set = [];
    for (const [x, y, z] of q) {
      const id = this.get(x, y, z); if (id === B.water || (id && !T_WATER[id] && !BLOCKS[id].plant)) continue;
      let lv = 99, src = 0; if (T_WATER[this.get(x, y + 1, z)]) lv = 1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.get(x + dx, y, z + dz); if (!T_WATER[n]) continue; const l = BLOCKS[n].level; if (l === 0) src++; const un = this.get(x + dx, y - 1, z + dz); if (l === 0 || T_SOLID[un]) lv = Math.min(lv, l + 1); }
      const below = this.get(x, y - 1, z); let nw = lv <= 6 ? B['water' + lv] : 0; if (src >= 2 && (T_SOLID[below] || below === B.water)) nw = B.water;
      if (!nw && id && !T_WATER[id]) continue; if (nw !== id) set.push([x, y, z, nw]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.get(x + dx, y, z + dz) === B.magma && nw) set.push([x + dx, y, z + dz, B.runestone]);
    }
    for (const s of set) this.set(...s);
  }
  // подгрузка чанков вокруг игрока
  update(px, pz, R) {
    const cx = Math.floor(px) >> 4, cz = Math.floor(pz) >> 4;
    if (this.R !== R) { this.R = R; this.ring = []; for (let z = -R - 1; z <= R + 1; z++) for (let x = -R - 1; x <= R + 1; x++) this.ring.push([x, z, Math.hypot(x, z)]); this.ring.sort((a, b) => a[2] - b[2]); }
    for (const pr of [3, 2, 1]) for (const [x, z, d] of this.ring) {
      const c = this.chunks.get(key(cx + x, cz + z));
      if (!c) {
        if (pr > 1) continue; const w = this.worker(); if (!w) return; const n = { cx: cx + x, cz: cz + z, blocks: null, dirty: 1 }; this.chunks.set(key(n.cx, n.cz), n);
        this.post(w, { t: 'gen', cx: n.cx, cz: n.cz, seed: this.seed }, m => { n.blocks = m.blocks; const e = this.edits.get(key(n.cx, n.cz)); if (e) for (const [i, v] of e) n.blocks[i] = v; });
      } else if (c.blocks && c.dirty === pr && !c.busy && Math.max(Math.abs(x), Math.abs(z)) <= R) {
        const nb = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = this.chunks.get(key(c.cx + a, c.cz + b)); if (n?.blocks) nb.push(n.blocks); } if (nb.length < 9) continue;
        const w = this.worker(); if (!w) return; c.dirty = 0; c.busy = true;
        this.post(w, { t: 'mesh', chunks: nb }, m => { c.busy = false; if (this.chunks.get(key(c.cx, c.cz)) === c) this.apply(c, m.r); });
      }
    }
    if ((this.tick = (this.tick || 0) + 1) % 60 === 0) for (const [k, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > R + 3 && !c.busy && c.blocks) { this.drop(c); this.chunks.delete(k); if (this.last === c) this.last = null; }
  }
  apply(c, r) {
    c.light = r.light;
    for (const [k, g, mat] of [['m0', r.solid, matSolid], ['m1', r.liquid, matWater]]) {
      if (c[k]) { this.group.remove(c[k]); c[k].geometry.dispose(); c[k] = null; } if (!g) continue;
      const q = new THREE.BufferGeometry(), A = THREE.BufferAttribute; q.setAttribute('position', new A(g.pos, 3)); q.setAttribute('aUvl', new A(g.uvl, 3)); q.setAttribute('aLit', new A(g.lit, 4, true)); q.setAttribute('aNrm', new A(g.nrm, 4, true)); q.setIndex(new A(g.idx, 1));
      q.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, r.maxY / 2, 8), Math.hypot(12, 12, r.maxY / 2)); const m = new THREE.Mesh(q, mat); m.position.set(c.cx * 16, 0, c.cz * 16); m.matrixAutoUpdate = false; m.updateMatrix(); if (k === 'm0') m.layers.enable(1); else m.renderOrder = 5; this.group.add(m); c[k] = m;
    }
  }
  progress(px, pz, r) { const cx = Math.floor(px) >> 4, cz = Math.floor(pz) >> 4; let n = 0, t = 0; for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { t++; if (this.chunks.get(key(cx + x, cz + z))?.light) n++; } return n / t; }
  async save() { const l = [...this.dirtyEdits]; this.dirtyEdits.clear(); if (l.length) await kvSetMany(l.map(k => [`ed:${this.id}:${k}`, [...this.edits.get(k)]])); }

  // ---------- физика ----------
  boxesNear(x0, y0, z0, x1, y1, z1) {
    const o = [];
    for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
      const id = this.get(x, y, z); if (!T_SOLID[id]) continue; const bs = BLOCKS[id].boxes; if (!bs) o.push([x, y, z, x + 1, y + 1, z + 1]); else for (const b of bs) o.push([x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]);
    } return o;
  }
  free(p, w, h) { const e = 1e-4; return !this.boxesNear(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w).some(b => p.x + w > b[0] + e && p.x - w < b[3] - e && p.y + h > b[1] + e && p.y < b[4] - e && p.z + w > b[2] + e && p.z - w < b[5] - e); }
  // двигает тело e {pos, vel, w, h, step}; возвращает столкновения в e.ground / e.wall
  move(e, dt) {
    const steps = Math.ceil(Math.max(Math.abs(e.vel.x), Math.abs(e.vel.y), Math.abs(e.vel.z)) * dt / .4) || 1; e.ground = e.wall = false; const s = dt / steps;
    for (let i = 0; i < steps; i++) {
      for (const [a, k] of [['y', 1], ['x', 0], ['z', 2]]) {
        const d = e.vel[a] * s; if (!d) continue; const p = e.pos, w = e.w, h = e.h, E = 1e-4; p[a] += d;
        const hit = this.boxesNear(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w).filter(b => p.x + w > b[0] + E && p.x - w < b[3] - E && p.y + h > b[1] + E && p.y < b[4] - E && p.z + w > b[2] + E && p.z - w < b[5] - E); if (!hit.length) continue;
        if (a === 'y') { if (d < 0) { p.y = Math.max(...hit.map(b => b[4])); e.ground = true; } else p.y = Math.min(...hit.map(b => b[1])) - h; e.vel.y = 0; }
        else {
          const top = Math.max(...hit.map(b => b[4])), up = top - p.y;
          if (up > 0 && up <= (e.step || 0) + .001 && (e.ground || e.wasGround)) { const oy = p.y; p.y = top + E; if (this.free(p, w, h)) continue; p.y = oy; }
          p[a] = d > 0 ? Math.min(...hit.map(b => b[k])) - w - E : Math.max(...hit.map(b => b[k + 3])) + w + E; e.vel[a] = 0; e.wall = true;
        }
      }
    } e.wasGround = e.ground;
  }
  liquidAt(x, y, z) { const id = this.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (T_KIND[id] !== KIND.LIQUID) return 0; const f = y - Math.floor(y); if (f > .9 && T_KIND[this.get(Math.floor(x), Math.floor(y) + 1, Math.floor(z))] !== KIND.LIQUID) return 0; return id === B.magma ? 2 : 1; }
  ray(o, d, max, liquids) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z), dx = Math.abs(1 / d.x), dy = Math.abs(1 / d.y), dz = Math.abs(1 / d.z);
    let tx = d.x ? ((sx > 0 ? x + 1 - o.x : o.x - x) * dx) : Infinity, ty = d.y ? ((sy > 0 ? y + 1 - o.y : o.y - y) * dy) : Infinity, tz = d.z ? ((sz > 0 ? z + 1 - o.z : o.z - z) * dz) : Infinity, t = 0, n = [0, 1, 0];
    while (t <= max) {
      const id = this.get(x, y, z), k = T_KIND[id];
      if (id && (k !== KIND.LIQUID || (liquids && id === B.water))) {
        if (k === KIND.CUBE || k === KIND.LIQUID) return { x, y, z, id, n, t };
        const bs = k === KIND.CROSS ? [[.15, 0, .15, .85, .85, .85]] : BLOCKS[id].boxes;
        for (const b of bs) { // луч против коробки
          let a = 0, c = max, nn = n; const lo = [x + b[0], y + b[1], z + b[2]], hi = [x + b[3], y + b[4], z + b[5]], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z]; let ok = true;
          for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-9) { if (O[i] < lo[i] || O[i] > hi[i]) ok = false; continue; } let p = (lo[i] - O[i]) / D[i], q = (hi[i] - O[i]) / D[i]; const s = p < q ? -1 : 1; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; nn = [0, 0, 0]; nn[i] = s; } c = Math.min(c, q); if (a > c) ok = false; }
          if (ok) return { x, y, z, id, n: nn, t: a };
        }
      }
      if (tx < ty && tx < tz) { t = tx; tx += dx; x += sx; n = [-sx, 0, 0]; } else if (ty < tz) { t = ty; ty += dy; y += sy; n = [0, -sy, 0]; } else { t = tz; tz += dz; z += sz; n = [0, 0, -sz]; }
    } return null;
  }
}
