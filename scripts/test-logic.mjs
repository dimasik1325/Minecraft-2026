// Быстрые проверки данных и генератора без браузера.
import assert from 'node:assert';
import { ITEMS, RECIPES, GROUPS, QUESTS, BLOCKS, B, H, SEA } from '../src/blocks.js';
import { Generator } from '../src/gen.js';
import { mesh } from '../src/mesher.js';
for (const r of RECIPES) { assert(ITEMS[r.out], r.out); for (const k in r.ins) assert(ITEMS[k] || GROUPS[k], `${r.out}: ${k}`); }
for (const b of BLOCKS) if (b?.drop) assert(ITEMS[b.drop], b.key);
assert(BLOCKS.length < 256);
// все предметы для пути к финалу достижимы: замыкание по рецептам
const have = new Set(BLOCKS.filter(b => b?.drop).map(b => b.drop).concat(['fluff', 'meat', 'slime', 'mist', 'shell', 'ambersprout', 'pinesprout', 'waterbucket']));
const craftedOnly = new Set(['workbench', 'furnace', 'chest', 'beacon', 'torch', 'lantern', 'glass', 'brick', 'door', 'bedroll', 'ladder', 'copperblock', 'ironblock', 'luniteblock', 'iskritblock', 'slatebrick', 'plankslab', 'slateslab', 'amberplank', 'pineplank', 'slate', 'fluffwhite', 'fluffember', 'fluffteal', 'fluffdusk']);
craftedOnly.forEach(k => have.delete(k));
for (let ch = true; ch;) { ch = false; for (const r of RECIPES) if (!have.has(r.out) && Object.keys(r.ins).every(k => have.has(k) || GROUPS[k]?.items.some(i => have.has(i)))) { have.add(r.out); ch = true; } }
const creative = new Set(['turf', 'snowturf', 'mycel', 'amberleaf', 'pineleaf', 'blades', 'bush', 'rootstone', 'ore_coal', 'ore_copper', 'ore_iron', 'ore_lunite', 'ore_iskrit']);
for (const k of Object.keys(ITEMS)) if (!creative.has(k)) assert(have.has(k), 'недостижим предмет ' + k);
const g = new Generator(12345), cnt = {}, biomes = {}, R = 7; const map = new Map();
let t = performance.now();
for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) map.set(x + ',' + z, g.chunk(x, z));
const tg = (performance.now() - t) / (2 * R + 1) ** 2;
for (const d of map.values()) for (const i of d) cnt[i] = (cnt[i] || 0) + 1;
for (let x = -3000; x < 3000; x += 40) for (let z = -3000; z < 3000; z += 40) { const h = g.height(x, z), b = h < SEA ? 'вода' : g.biome(x, z, h); biomes[b] = (biomes[b] || 0) + 1; }
assert.deepEqual(new Generator(12345).chunk(2, 3), map.get('2,3'));
for (const o of ['ore_coal', 'ore_copper', 'ore_iron', 'ore_lunite', 'ore_iskrit', 'crystal_cyan', 'crystal_amber']) assert(cnt[B[o]] > 20, o);
t = performance.now(); let tri = 0, n = 0;
for (let z = -R + 1; z < R; z++) for (let x = -R + 1; x < R; x++) { const c = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) c.push(map.get(`${x + b},${z + a}`)); const r = mesh(c); tri += r.solid.idx.length / 3; n++; }
console.log('ген мс/чанк', tg.toFixed(1), 'меш мс/чанк', ((performance.now() - t) / n).toFixed(1), 'треуг/чанк', tri / n | 0);
console.log(Object.fromEntries(Object.entries(cnt).map(([k, v]) => [BLOCKS[k]?.key || 'air', v]).sort((a, b) => b[1] - a[1]))); console.log('биомы', biomes);
let sites = 0; for (let a = -10; a < 10; a++) for (let b = -10; b < 10; b++) if (g.site(a, b)) sites++; console.log('структур на 400 ячеек', sites);
console.log('OK');
