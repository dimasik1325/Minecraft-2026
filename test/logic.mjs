import assert from 'node:assert/strict';
import { World, H, key, moveBody } from '../src/world.js';
import { B, RECIPES, itemOf, OP, EMIT } from '../src/blocks.js';
const w = new World(2026); const t0 = performance.now();
for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) w.addChunk(x, z);
console.log('49 чанков, мс:', (performance.now() - t0) | 0);
// Эталон: полный пересчёт света должен совпасть с инкрементальным.
function check(label) {
  let bad = 0;
  for (let x = -40; x < 56; x++) for (let z = -40; z < 56; z++) for (let y = 1; y < H - 1; y++) {
    const o = OP[w.get(x, y, z)], n = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    let sky = 0, blk = EMIT[w.get(x, y, z)];
    if (o < 15) for (const [a, b, c] of n) {
      const s = w.lit(1, x + a, y + b, z + c), l = w.lit(0, x + a, y + b, z + c);
      sky = Math.max(sky, b > 0 && s === 15 ? 15 - o : s - Math.max(1, o)); blk = Math.max(blk, l - Math.max(1, o));
    }
    if (sky !== w.lit(1, x, y, z) || blk !== w.lit(0, x, y, z)) bad++;
  }
  assert.equal(bad, 0, label + ': неверный свет в ' + bad + ' клетках');
}
check('генерация');
const s = w.spawn(); const sx = Math.floor(s.x), sz = Math.floor(s.z), g = Math.floor(s.y) - 1; let seed = 1; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const ids = [0, 0, B.SLATE, B.LAMP, B.GLASS, B.CORAL, B.WICK, B.PLANK];
for (let i = 0; i < 1500; i++) w.set(sx - 6 + (r() * 12 | 0), g - 8 + (r() * 14 | 0), sz - 6 + (r() * 12 | 0), ids[r() * ids.length | 0]);
check('правки'); for (let i = 0; i < 20; i++) w.stepWater(); check('вода');
const again = new World(2026, JSON.parse(JSON.stringify(w.serialize())));
for (const c of w.chunks.values()) { const d = again.generate(c.cx, c.cz); assert.deepEqual(d.blocks, c.blocks); }
for (const c of RECIPES) { assert.ok(itemOf(c.out)?.n); for (const [a] of c.in) for (const id of a) assert.ok(itemOf(id)?.n && !itemOf(id).air); }
const b = { x: s.x, y: H - 10, z: s.z, vx: 3, vy: 0, vz: 1, w: .6, h: 1.75 };
for (let i = 0; i < 400; i++) { b.vy -= 26 / 60; moveBody(w, b, 1 / 60); } assert.ok(b.ground && b.y > 2, 'тело должно упасть на землю');
for (let sd = 1; sd < 40; sd++) { const q = new World(sd * 7919), p = q.spawn(); assert.ok(p.y < 60); assert.equal(q.obelisks.length, 3); }
// руды достижимы
const cnt = {}; for (const c of w.chunks.values()) for (const v of c.blocks) cnt[v] = (cnt[v] || 0) + 1;
for (const id of [B.HEAT, B.COPPER, B.MOON, B.CLUSTER]) { console.log(itemOf(id).n, cnt[id]); assert.ok(cnt[id] > 40); }
console.log('OK');
