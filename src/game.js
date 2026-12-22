import * as THREE from 'three';
import { B, BLOCKS, ITEMS, KIND, QUESTS, H, SEA, T_SOLID } from './blocks.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Inventory, ARMOR } from './inventory.js';
import { Entities, geos } from './entities.js';
import { Generator, BIOMES } from './gen.js';
import { rng, hash2 } from './noise.js';
import { U, matSky, matDepth, entityMaterial } from './shaders.js';
import { TILE_CANVAS, crackCanvas } from './textures.js';
import { iconCanvas } from './icons.js';
import { settings, kvGet, kvSetMany, loadEdits } from './save.js';
import { play, matSound, setMood } from './audio.js';
import { $ } from './ui.js';
const V3 = THREE.Vector3, DAY = 900, fl = Math.floor;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const plain = o => { const m = entityMaterial(o); m.uniforms.uView.value = 1; return m; };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; };
const bounds = id => BLOCKS[id].kind === KIND.CROSS ? [.15, 0, .15, .85, .85, .85] : BLOCKS[id].boxes?.[0] || [0, 0, 0, 1, 1, 1];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Предмет в руке — отдельная сцена поверх мира
class View {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, .01, 10); this.root = new THREE.Group(); this.scene.add(this.root); this.sw = 0; this.eq = 0; this.cache = {};
    const m = plain(), b = (x, y, z) => new THREE.BoxGeometry(x, y, z); this.mats = [m];
    this.root.add(new THREE.Mesh(geos([[b(.13, .13, .5), '#2f877f', [0, 0, .25]], [b(.15, .15, .06), '#ffbf4f', [0, 0, .02]], [b(.11, .11, .2), '#e6b08e', [0, 0, -.1]]]), m));
  }
  set(id) { if (this.obj) this.root.remove(this.obj); this.obj = null; this.eq = 1; if (id) this.root.add(this.obj = this.cache[id] ||= this.make(id)); }
  make(id) {
    const it = ITEMS[id], b = it.block && BLOCKS[it.block], g = new THREE.Group();
    const mt = c => { const m = plain({ side: THREE.DoubleSide }); m.uniforms.uMap.value = tex(c); m.uniforms.uHasMap.value = 1; if (b?.light > 3) m.uniforms.uEm.value = .5; this.mats.push(m); return m; };
    const one = q => { q.setAttribute('aCol', new THREE.Float32BufferAttribute(new Array(q.attributes.position.count * 3).fill(1), 3)); return q; };
    if (b && b.kind !== KIND.CROSS && !['door', 'ladder'].includes(id)) {
      const x = bounds(it.block), s = mt(TILE_CANVAS[b.tiles[1]]), k = .22, m = new THREE.Mesh(one(new THREE.BoxGeometry((x[3] - x[0]) * k, (x[4] - x[1]) * k, (x[5] - x[2]) * k)), [s, s, mt(TILE_CANVAS[b.tiles[0]]), s, s, s]);
      m.rotation.y = .75; g.add(m); g.position.set(-.03, .1, -.24); return g;
    }
    const m = mt(iconCanvas(id)), pg = one(new THREE.PlaneGeometry(.44, .44)), tool = it.tool || id === 'sparkbow'; for (let i = 0; i < 7; i++) { const q = new THREE.Mesh(pg, m); q.position.z = i * .005; g.add(q); }
    g.position.set(-.04, tool ? .24 : .14, -.24); g.rotation.set(-.15, tool ? -1.15 : -.55, tool ? .1 : 0); return g;
  }
  update(dt, p, swing, sky, blk) {
    this.eq = Math.max(0, this.eq - dt * 5); this.sw = swing && this.sw <= 0 ? 1 : Math.max(0, this.sw - dt * 4.2); const a = Math.sin(this.sw * Math.PI), b = p.ground ? 1 : 0;
    this.root.position.set(.44 + Math.cos(p.bob * 1.6) * .012 * b - a * .12, -.34 - this.eq * .4 - Math.abs(Math.sin(p.bob * 1.6)) * .016 * b + a * .05, -.62 - a * .12); this.root.rotation.set(.12 - a * .95, .18 + a * .35, a * .1); for (const m of this.mats) m.uniforms.uL.value.set(sky, blk);
  }
}

export class Game {
  constructor(app, meta) {
    this.app = app; this.meta = meta; this.creative = meta.mode === 'creative'; this.peaceful = meta.peaceful; this.renderer = app.renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(settings.fov, 1, .06, 900);
    this.keys = {}; this.t = 0; this.mouse = 0; this.mine = null; this.cool = 0; this.state = 'load'; this.tf = this.ts = 0; this.bb = 0;
  }
  async load() {
    let d = null, ed = new Map(); try { d = await kvGet('data:' + this.meta.id); ed = await loadEdits(this.meta.id); } catch (e) { console.warn(e); }
    this.gen = new Generator(this.meta.seed); this.world = new World(this.meta.id, this.meta.seed, ed, this.scene); this.inv = new Inventory(d?.inv); this.player = new Player(this, d?.player);
    this.time = d?.time ?? .05; this.day = d?.day || 1; this.done = new Set(d?.done || []); this.be = new Map(d?.be || []); this.won = d?.won;
    if (!d) { this.player.pos.set(...this.findSpawn()); this.player.yaw = 2.4; if (this.creative) ['turf', 'slatebrick', 'amberplank', 'glass', 'lantern', 'brick', 'door', 'sparkbow'].forEach(k => this.inv.add(k, ITEMS[k].max)); }
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), matSky); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.ents = new Entities(this); for (const m of d?.mobs || []) this.ents.spawn(...m); for (const [k, n, x, y, z, q] of d?.items || []) this.ents.drop(k, n, new V3(x, y, z), new V3(), q); this.world.onBreakPlant = (x, y, z, b) => this.dropBlock(b, x, y, z); this.view = new View();
    const box = new THREE.BoxGeometry(1, 1, 1); this.sel = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: .7 }));
    this.crack = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.cracks = Array.from({ length: 6 }, (_, i) => tex(crackCanvas(i))); this.crack.material.map = this.cracks[0]; this.crack.renderOrder = 4; this.sel.visible = this.crack.visible = false; this.scene.add(this.sel, this.crack);
    this.shT = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) }); this.shC = new THREE.OrthographicCamera(-60, 60, 60, -60, 1, 260); this.shC.layers.set(1); U.uShadow.value = this.shT.depthTexture; this.applySettings(); this.resize();
  }
  findSpawn() {
    for (let r = 0; r < 60; r++) for (let a = 0; a < 8; a++) { const x = Math.round(Math.cos(a * .785) * r * 14), z = Math.round(Math.sin(a * .785) * r * 14), h = this.gen.height(x, z), b = this.gen.biome(x, z, h); if (h > SEA + 3 && h < 72 && b < 2 && !this.gen.carved(x, h, z, h)) return [x + .5, h + 1.05, z + .5]; }
    return [.5, 110, .5];
  }
  applySettings() { this.cam.fov = settings.fov; this.cam.updateProjectionMatrix(); const f = settings.dist * 16 - 6; U.uFog.value.set(f * .62, f); U.uShOn.value = settings.shadows ? 1 : 0; U.uGamma.value = settings.bright; }
  resize() { this.cam.aspect = this.view.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); this.view.cam.updateProjectionMatrix(); }
  get night() { return Math.sin(this.time * 6.2832) < -.06; }
  get boss() { return this.ents?.boss; }

  // ---------- состояния ----------
  start() { this.app.ui.hud(this); this.resume(); const p = this.player.pos; this.app.ui.toast(`День ${this.day}. ${BIOMES[this.gen.biome(p.x, p.z, p.y)]}`, 1); if (this.player.hp <= 0) this.revive(); }
  resume() { this.state = 'play'; this.app.ui.hideMenu(); this.app.lock(); }
  stop(state) { this.state = state; this.keys = {}; this.mouse = 0; this.mine = null; this.app.unlock(); }
  pause() { if (this.state !== 'play') return; this.stop('pause'); this.app.ui.pause(this); this.save(); }
  openInv(mode, chest) { this.stop('inv'); this.app.ui.openInv(this, mode, chest); }
  closeInv() { this.app.ui.closeInv(); this.state = 'play'; this.app.lock(); }
  die(why) {
    if (this.app.ui.open) this.app.ui.closeInv(); this.stop('dead'); play('die'); const p = this.player.pos.clone().setY(Math.max(2, this.player.pos.y + .6));
    this.inv.s.forEach((s, i) => { if (s) this.ents.drop(s.id, s.n, p, null, s.d); this.inv.s[i] = null; }); this.inv.on();
    if (this.boss) { this.ents.remove(this.boss); this.app.ui.toast('Владыка Мглы отступил. Зажгите Маяк снова'); } this.app.ui.death(this, why);
  }
  revive() { const p = this.player; p.dead = false; p.hp = 100; p.food = Math.max(60, p.food); p.air = 100; p.vel.set(0, 0, 0); p.fall = 0; p.pos.set(...(p.spawn || this.findSpawn())); p.inv = 3; this.settle = true; }
  respawn() { this.revive(); this.resume(); this.save(); }
  event(e) {
    if (e === 'kill:boss') { this.won = true; setTimeout(() => { if (this.state === 'play') { this.stop('pause'); this.app.ui.victory(this); } }, 2500); }
    for (const [id, t, ev] of QUESTS) if (!this.done.has(id) && ev.includes(e)) { this.done.add(id); if (!this.creative) { play('quest'); this.app.ui.toast(`<small>Выполнено</small>${t}`, 1); } }
  }
  async save() {
    if (this.state === 'load') return; this.meta.played = Date.now(); this.meta.day = this.day; const { mobs, items } = this.ents, r = a => a.pos.toArray();
    try {
      await kvSetMany([['meta:' + this.meta.id, { ...this.meta }], ['data:' + this.meta.id, { inv: this.inv.s, player: this.player.data(), time: this.time, day: this.day, done: [...this.done], be: [...this.be], won: this.won, mobs: mobs.filter(m => !m.d.bad && !m.dead).map(m => [m.type, ...r(m), m.hp]), items: items.slice(-150).map(q => [q.key, q.n, ...r(q), q.d]) }]]); await this.world.save();
    } catch (e) { if (!this.warned) { this.warned = true; this.app.ui.toast('Не удалось сохранить мир: ' + e.message); } }
  }
  dispose() { this.world.dispose(); this.ents.dispose(); this.shT.dispose(); U.uShadow.value = null; U.uCave.value = U.uMist.value = 0; }

  // ---------- действия ----------
  dropBlock(b, x, y, z) {
    if (this.creative) return; const p = new V3(x + .5, y + .35, z + .5), r = Math.random(), give = (k, n = 1) => this.ents.drop(k, n, p);
    if (b.leaf) { if (r < .09) give(b.leaf); else if (r < .15) give('stick'); else if (r < .20) give('berry'); } else if (b.key === 'blades') { if (r < .1) give('berry'); }
    else if (b.drop) give(b.drop, b.dropN ? b.dropN[0] + fl(r * (b.dropN[1] - b.dropN[0] + 1)) : 1);
  }
  twin(x, y, z, id) { for (const d of [1, -1]) if (this.world.get(x, y + d, z) === id) return y + d; return null; } // вторая половина двери
  breakBlock({ x, y, z, id }) {
    const b = BLOCKS[id], held = this.inv.held, it = held && ITEMS[held.id], cv = TILE_CANVAS[b.tiles[1]].getContext('2d'), c = new V3(x + .5, y + .5, z + .5);
    const col = [[20, 20], [40, 30], [30, 44]].map(([a, q]) => { const d = cv.getImageData(a, q, 1, 1).data; return d[3] < 99 ? '#6fd1a2' : `rgb(${d[0]},${d[1]},${d[2]})`; }); this.ents.burst(c, col, 16, 3, .11, .7); matSound(b.snd, .45);
    if (b.use === 'chest') { for (const s of this.chest(x, y, z).items) if (s) this.ents.drop(s.id, s.n, c, null, s.d); this.be.delete(`${x},${y},${z}`); }
    const tw = b.use === 'door' ? this.twin(x, y, z, id) : null; this.world.set(x, y, z, 0); if (tw !== null) this.world.set(x, tw, z, 0);
    if (b.tier <= (it?.tool === b.tool ? it.tier : 0)) this.dropBlock(b, x, y, z); if (this.creative) return; this.player.food -= .03; if (it?.tool && b.hard > .1 && this.inv.wear(this.inv.sel)) { play('brk'); this.app.ui.toast('Инструмент сломался'); }
  }
  chest(x, y, z) {
    const k = `${x},${y},${z}`; let c = this.be.get(k); if (c) return c; c = { items: Array(24).fill(null) }; const r = rng(fl(hash2(x * 31 + y, z, this.meta.seed) * 4e9)); // сундук руин: добыча по зерну
    for (const [id, p, a, b] of [['torch', .8, 3, 9], ['coal', .7, 3, 9], ['berry', .7, 3, 8], ['copper', .6, 2, 7], ['iron', .45, 2, 5], ['spark', .5, 6, 18], ['crystal_amber', .5, 1, 4], ['lunite', .22, 1, 3], ['iskrit', .1, 1, 2], ['pie', .25, 1, 2], ['pick_copper', .2, 1, 1], ['blade_copper', .2, 1, 1], ['pinesprout', .3, 1, 3]]) { const go = r() < p, i = fl(r() * 24), n = a + fl(r() * (b - a + 1)); if (go) c.items[i] = { id, n, ...(ITEMS[id].dur && { d: ITEMS[id].dur }) }; }
    this.be.set(k, c); this.event('ruin'); return c;
  }
  spend(rep) { if (this.creative) return; const i = this.inv, s = i.held; if (rep && s.n === 1) i.s[i.sel] = { id: rep, n: 1 }; else if (!--s.n) i.s[i.sel] = null; i.on(); }
  useBlock(h, b) {
    const p = this.player, w = this.world, say = t => this.app.ui.toast(t); this.cool = .4;
    if (b.use === 'workbench' || b.use === 'furnace') return this.openInv(b.use);
    if (b.use === 'chest') { play('door'); return this.openInv('chest', this.chest(h.x, h.y, h.z)); }
    if (b.use === 'door') { const nid = h.id === B.door ? B.doorx : B.door, t = this.twin(h.x, h.y, h.z, h.id); w.set(h.x, h.y, h.z, nid); if (t !== null) w.set(h.x, t, h.z, nid); return play('door'); }
    if (b.use === 'bed') {
      p.spawn = [h.x + .5, h.y + .35, h.z + .5]; if (!this.night) return say('Место возрождения сохранено. Спать можно ночью'); if (this.ents.mobs.some(m => m.d.bad && m.pos.distanceTo(p.pos) < 12)) return say('Рядом враги — не уснуть');
      if (this.time > .5) this.day++; this.time = .02; p.hp = Math.min(100, p.hp + 40); this.event('sleep'); this.app.ui.toast(`День ${this.day}. Мгла отступила`, 1); $('#fade').classList.add('on'); setTimeout(() => $('#fade').classList.remove('on'), 700); return this.save();
    }
    if (b.use === 'beacon' && !this.boss) { this.ents.spawn('boss', h.x + 14, h.y + 14, h.z + 14); play('boss'); this.app.ui.toast('Маяк вспыхнул. Владыка Мглы пробудился!', 1); }
  }
  use() { // ПКМ
    const p = this.player, w = this.world, h = this.hit, s = this.inv.held, it = s && ITEMS[s.id]; if (h && !this.keys.KeyC && BLOCKS[h.id].use) return this.useBlock(h, BLOCKS[h.id]); if (!it) return;
    const soilHit = h && ['turf', 'soil', 'mycel'].includes(BLOCKS[h.id].key) && h.n[1] === 1;
    if (it.food && !(it.plant && soilHit)) { this.cool = .55; if (p.food > 97 && !(it.heal && p.hp < 100)) return; p.food = Math.min(100, p.food + it.food); p.hp = Math.min(100, p.hp + (it.heal || 0)); play('eat'); this.view.sw = .6; return this.spend(); }
    if (s.id === 'bucket') { const q = w.ray(this.eyePos(), p.dir(), 5, true); this.cool = .3; if (q?.id === B.water) { w.set(q.x, q.y, q.z, 0); play('splash'); this.spend('waterbucket'); } return; }
    if (it.armor) { const i = this.inv; [i.s[ARMOR], i.s[i.sel]] = [s, i.s[ARMOR]]; i.on(); play('craft'); this.cool = .3; return; }
    if (!h) return; let { x, y, z } = h; if (!(BLOCKS[h.id].plant && h.id !== B.bush)) { x += h.n[0]; y += h.n[1]; z += h.n[2]; }
    const at = w.get(x, y, z); if ((at && BLOCKS[at].kind !== KIND.LIQUID && !BLOCKS[at].plant) || y >= H - 1) return; let id = s.id === 'waterbucket' ? B.water : it.plant ? B[it.plant] : it.block; if (!id) return;
    const b = BLOCKS[id], under = w.get(x, y - 1, z); if ((b.kind === KIND.CROSS || b.torch || b.key === 'bedroll') && !T_SOLID[under]) { this.cool = .4; return this.app.ui.toast('Нужна твёрдая опора снизу'); }
    if (b.plant && b.key !== 'glowcap' && !['turf', 'soil', 'mycel', 'snowturf', 'sand'].includes(BLOCKS[under].key)) return;
    if (id === B.door) { if (w.get(x, y + 1, z) || !T_SOLID[under]) return; if (Math.abs(Math.sin(p.yaw)) > .7) id = B.doorx; }
    if (b.solid) { const q = [...bounds(id)]; if (b.use === 'door') q[4] = 2; for (const e of [p, ...this.ents.mobs]) if (e.pos.x + e.w > x + q[0] + .001 && e.pos.x - e.w < x + q[3] - .001 && e.pos.z + e.w > z + q[2] + .001 && e.pos.z - e.w < z + q[5] - .001 && e.pos.y + e.h > y + q[1] + .001 && e.pos.y < y + q[4] - .02) return; }
    w.set(x, y, z, id); if (b.use === 'door') w.set(x, y + 1, z, id); if (b.use === 'chest') this.be.set(`${x},${y},${z}`, { items: Array(24).fill(null) }); matSound(b.snd, .4); this.view.sw = .7; this.cool = .22; this.spend(s.id === 'waterbucket' ? 'bucket' : null);
  }
  eyePos() { return this.player.pos.clone().setY(this.player.pos.y + this.player.eye); }
  attack() {
    const s = this.inv.held, it = s && ITEMS[s.id], p = this.player, o = this.eyePos(), d = p.dir();
    if (s?.id === 'sparkbow') {
      this.cool = .32; if (!this.creative) { if (!this.inv.count('spark')) { this.app.ui.toast('Нет искровых зарядов'); this.cool = .8; return true; } this.inv.take('spark', 1); if (this.inv.wear(this.inv.sel)) play('brk'); }
      this.ents.shoot(o.addScaledVector(d, .6).add(new V3(0, -.12, 0)), d, 34, 26, false, '#ffbd45'); play('spark'); this.view.sw = .5; return true;
    }
    const q = this.ents.rayMob(o, d, 3.8); if (!q || (this.hit && q.t > this.hit.t)) return false; const crit = p.vel.y < -1 && !p.ground;
    this.ents.hurt(q.m, (it?.dmg || 5) * (crit ? 1.5 : 1), d.setY(0).normalize()); this.cool = it?.tool === 'blade' ? .36 : .5; this.view.sw = 1; if (it?.tool && !this.creative && this.inv.wear(this.inv.sel)) play('brk'); return true;
  }
  interact(dt) {
    const p = this.player; this.cool -= dt; const h = this.hit = this.world.ray(this.eyePos(), p.dir(), this.creative ? 7 : 5); this.sel.visible = !!h && !this.hideUI;
    if (h) { const q = bounds(h.id); for (const o of [this.sel, this.crack]) { o.position.set(h.x + (q[0] + q[3]) / 2, h.y + (q[1] + q[4]) / 2, h.z + (q[2] + q[5]) / 2); o.scale.set(q[3] - q[0] + .006, q[4] - q[1] + .006, q[5] - q[2] + .006); } }
    this.swing = false; const L = this.mouse & 1, held = this.inv.held, it = held && ITEMS[held.id], gun = held?.id === 'sparkbow';
    if (L && this.cool <= 0 && (this.fresh || gun) && this.attack()) this.mine = null;
    else if (L && h && !gun) {
      const b = BLOCKS[h.id], k = `${h.x},${h.y},${h.z}`; this.swing = true;
      if (this.creative) { if (this.cool <= 0) { this.breakBlock(h); this.cool = .2; } }
      else if (b.hard < Infinity && this.cool <= 0) {
        if (this.mine?.k !== k) this.mine = { k, p: 0, s: 0 }; const right = it?.tool && it.tool === b.tool; let t = b.hard / (right ? it.speed : 1); if (b.tier > (right ? it.tier : 0)) t *= 2.2; if (p.under) t *= 2; this.mine.p += dt / t;
        if ((this.mine.s -= dt) < 0) { this.mine.s = .24; matSound(b.snd, .16); this.ents.burst(new V3(h.x + .5 + h.n[0] * .55, h.y + .5 + h.n[1] * .55, h.z + .5 + h.n[2] * .55), ['#d8c8e8', '#a89ac0'], 2, 1.5, .06, .4); }
        if (this.mine.p >= 1) { this.breakBlock(h); this.mine = null; this.cool = .08; }
      }
    } else { this.mine = null; if (L && this.fresh) { this.swing = true; play('swing'); } }
    this.fresh = false; this.crack.visible = !!this.mine; if (this.mine) this.crack.material.map = this.cracks[Math.min(5, fl(this.mine.p * 6))]; if (this.mouse & 2 && this.cool <= 0) this.use();
  }
  randomTicks() { // рост растений и дёрна
    const p = this.player.pos, w = this.world;
    for (let i = 0; i < 160; i++) {
      const x = fl(p.x + (Math.random() - .5) * 52), y = fl(p.y + (Math.random() - .5) * 26), z = fl(p.z + (Math.random() - .5) * 52), id = w.get(x, y, z), lit = q => Math.max(...w.light(x, q, z)) > 8;
      if (id === B.bush0) { if (Math.random() < .5) w.set(x, y, z, B.bush); }
      else if (id === B.ambersprout || id === B.pinesprout) { if (Math.random() < .5 && lit(y)) { w.set(x, y, z, 0, true); this.gen.tree((a, b, c, t) => { const o = w.get(a, b, c); if (!o || BLOCKS[o].plant) w.set(a, b, c, t, true); }, x, y, z, id === B.pinesprout ? 1 : 0, Math.random()); } }
      else if (id === B.soil && !w.get(x, y + 1, z) && lit(y + 1)) { const n = SIDES.flatMap(([a, b]) => [0, 1, -1].map(c => w.get(x + a, y + c, z + b))).find(q => q === B.turf || q === B.mycel); if (n) w.set(x, y, z, n, true); }
    }
  }

  // ---------- кадр ----------
  update(dt) {
    const p = this.player, w = this.world; w.update(p.pos.x, p.pos.z, settings.dist); if (this.state === 'load') return;
    if (this.settle && w.ready(p.pos.x, p.pos.z)) { this.settle = false; for (let k = 0; k < 120 && !w.free(p.pos, p.w, p.h); k++) p.pos.y = fl(p.pos.y) + 1.02; }
    if (this.state !== 'pause') {
      this.t += dt; const was = this.time; this.time += dt / DAY; if (this.time >= 1) { this.time -= 1; this.day++; this.app.ui.toast(`День ${this.day}`, 1); } if (was < .51 && this.time >= .51 && !this.peaceful && !this.creative) this.app.ui.toast('Опускается Мгла. Держитесь света');
      p.update(dt, this.state === 'play' ? this.keys : {}); if (this.state === 'play') this.interact(dt); else this.sel.visible = this.crack.visible = false; this.ents.update(dt);
      if ((this.tf += dt) > .22) { this.tf = 0; w.fluidTick(); this.randomTicks(); } if ((this.ts += dt) > 20) { this.ts = 0; this.save(); }
      if (this.night && Math.random() < dt * 9) { const a = Math.random() * 6.3, r = 3 + Math.random() * 14, x = p.pos.x + Math.cos(a) * r, z = p.pos.z + Math.sin(a) * r, y = w.surface(fl(x), fl(z)) + 1.5; if (Math.abs(y - p.pos.y) < 9) this.ents.burst(new V3(x, y, z), ['#ffd77a', '#9ff0e0'], 1, .7, .06, 4, -.1); }
    }
    this.light(dt); this.app.ui.tick(this); this.camera(dt); this.view.update(dt, p, this.swing, this.lx / 15, this.bx / 15); if (this.showDbg) this.debug(dt);
  }
  light(dt) {
    const p = this.player, a = this.time * 6.28318, s = Math.sin(a), [sk, bl] = this.world.light(p.pos.x, p.pos.y + 1.5, p.pos.z), to = (u, v, k) => { u.value += (v - u.value) * Math.min(1, dt * k); };
    U.uSun.value.set(Math.cos(a), s, .32).normalize(); const day = ss(-.16, .22, s), glow = Math.exp(-((s - .02) ** 2) / .045); U.uTime.value = this.t; U.uDay.value = day; U.uGlow.value = glow; this.lx = (this.lx ?? sk) + (sk - (this.lx ?? sk)) * Math.min(1, dt * 2.5); this.bx = (this.bx ?? bl) + (bl - (this.bx ?? bl)) * Math.min(1, dt * 6);
    const deep = p.pos.y < this.world.surface(fl(p.pos.x), fl(p.pos.z)) - 6 ? 1 : 0; to(U.uCave, (1 - ss(1, 8, this.lx)) * deep, 2); to(U.uMist, this.boss ? 1 : 0, 1); U.uUnder.value = p.under ? 1 : 0; const hid = this.inv.held && ITEMS[this.inv.held.id].block; U.uHand.value = hid ? BLOCKS[hid].light / 15 * .95 : 0;
    const q = Math.round(a * 400) / 400, up = s > -.02 ? 1 : -1; U.uLightDir.value.set(Math.cos(q) * up, Math.max(.16, Math.sin(q) * up), .32 * up).normalize(); const g = Math.min(1, Math.abs(s + .02) * 5) * (1 - U.uMist.value * .7);
    if (up > 0) U.uSunCol.value.setRGB(1.5 * g, (1.27 - glow * .45) * g, (1.04 - glow * .55) * g); else U.uSunCol.value.setRGB(.16 * g, .2 * g, .42 * g); U.uAmb.value.setRGB(.10 + .42 * day + glow * .10, .11 + .50 * day + glow * .03, .24 + .46 * day); setMood(this.boss ? 'boss' : U.uCave.value > .5 ? 'cave' : this.night ? 'night' : 'day');
  }
  camera(dt) {
    const p = this.player, c = this.cam; c.position.copy(this.eyePos()); this.bb += ((p.ground ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 4) : 0) - this.bb) * Math.min(1, dt * 8); c.position.y += Math.abs(Math.sin(p.bob * 1.6)) * .055 * this.bb; c.rotation.set(p.pitch, p.yaw, Math.cos(p.bob * 1.6) * .0035 * this.bb + p.hurtT * .05, 'YXZ');
    const f = settings.fov + (p.sprint ? 7 : 0) - (p.under ? 6 : 0); if (Math.abs(c.fov - f) > .1) { c.fov += (f - c.fov) * Math.min(1, dt * 8); c.updateProjectionMatrix(); }
  }
  debug(dt) { this.fps = (this.fps || 60) * .95 + .05 / Math.max(dt, .001); const p = this.player.pos, m = fl((this.time * 24 + 6) % 24 * 60), z2 = v => String(v).padStart(2, '0'); $('#dbg').textContent = `${this.fps.toFixed(0)} к/с\nx ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  z ${p.z.toFixed(1)}\n${BIOMES[this.gen.biome(fl(p.x), fl(p.z), this.gen.height(fl(p.x), fl(p.z)))]}\nдень ${this.day}, ${z2(fl(m / 60))}:${z2(m % 60)}\nчанков ${this.world.chunks.size}, существ ${this.ents.mobs.length}\nзерно ${this.meta.seed}`; }
  shadows() {
    const c = this.shC, d = U.uLightDir.value, tx = 120 / 2048, r = this.renderer; c.position.set(0, 0, 0); c.lookAt(-d.x, -d.y, -d.z); c.updateMatrixWorld();
    const rot = c.matrixWorld.clone(), v = this.cam.position.clone().applyMatrix4(rot.clone().invert()); v.x = Math.round(v.x / tx) * tx; v.y = Math.round(v.y / tx) * tx; v.z = Math.round(v.z); c.position.copy(v.applyMatrix4(rot)).addScaledVector(d, 130); c.updateMatrixWorld(); U.uShMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    this.scene.overrideMaterial = matDepth; U.uShadow.value = null; r.setRenderTarget(this.shT); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); this.scene.overrideMaterial = null; U.uShadow.value = this.shT.depthTexture;
  }
  render() { const r = this.renderer; r.autoClear = false; U.uCam.value.copy(this.cam.position); if (settings.shadows && this.lx > .4) this.shadows(); r.clear(); r.render(this.scene, this.cam); if (!this.hideUI && this.state !== 'dead') { r.clearDepth(); r.render(this.view.scene, this.view.cam); } }
}
