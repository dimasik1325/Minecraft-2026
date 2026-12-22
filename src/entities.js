import * as THREE from 'three';
import { B, BLOCKS, ITEMS, SEA, T_SOLID, T_KIND, KIND } from './blocks.js';
import { entityMaterial } from './shaders.js';
import { iconCanvas } from './icons.js';
import { play } from './audio.js';
const V3 = THREE.Vector3;
// ---------- конструктор моделей: примитивы с цветом в вершинах ----------
export const geos = (list) => {
  const pos = [], nor = [], col = [], uv = [];
  for (const [g0, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of list) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()); g.applyMatrix4(new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s))); g.computeVertexNormals();
    const k = new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(k.r, k.g, k.b); uv.push(0, 0); }
  }
  const o = new THREE.BufferGeometry(); for (const [n, a, q] of [['position', pos, 3], ['normal', nor, 3], ['aCol', col, 3], ['uv', uv, 2]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, q)); return o;
};
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n);
const EYE = '#1d1233';
const MODELS = {
  puff: () => ({ // Пушень — круглый пуховый зверёк с ушами-листьями
    body: [geos([[ball(.42), '#f7ece0', [0, .5, 0], [0, 0, 0], [1, .92, 1.08]], [ball(.2), '#fff8ef', [0, .62, .34]], [ball(.045, 0), EYE, [.13, .68, .5]], [ball(.045, 0), EYE, [-.13, .68, .5]], [ball(.04, 0), '#ff8a83', [0, .59, .55]], [ball(.15), '#ffd2a8', [0, .5, -.48]]]), [0, 0, 0]],
    earL: [geos([[cone(.13, .5, 4), '#3fae97', [0, .24, 0], [0, .8, 0], [1, 1, .45]]]), [.17, .82, .15], [.1, 0, -.5]], earR: [geos([[cone(.13, .5, 4), '#3fae97', [0, .24, 0], [0, .8, 0], [1, 1, .45]]]), [-.17, .82, .15], [.1, 0, .5]],
    legA: [geos([[box(.14, .2, .2), '#d99a78', [.2, -.08, .2]], [box(.14, .2, .2), '#d99a78', [-.2, -.08, -.2]]]), [0, .18, 0]], legB: [geos([[box(.14, .2, .2), '#d99a78', [-.2, -.08, .2]], [box(.14, .2, .2), '#d99a78', [.2, -.08, -.2]]]), [0, .18, 0]],
  }),
  snail: () => ({ // Улитень — улитка с кристальной раковиной
    body: [geos([[ball(.3), '#6fc9a8', [0, .18, 0], [0, 0, 0], [1, .6, 2.1]], [ball(.22), '#8fe0bd', [0, .36, .58]], [box(.05, .3, .05), '#6fc9a8', [.1, .62, .68], [.3, 0, -.2]], [box(.05, .3, .05), '#6fc9a8', [-.1, .62, .68], [.3, 0, .2]], [ball(.06), EYE, [.13, .79, .73]], [ball(.06), EYE, [-.13, .79, .73]]]), [0, 0, 0]],
    shell: [geos([[new THREE.DodecahedronGeometry(.42), '#8d7bc4', [0, .1, 0]], [cone(.14, .6), '#6fe8f2', [0, .55, 0]], [cone(.1, .42), '#a4f4f8', [.24, .4, -.05], [0, 0, -.6]], [cone(.1, .42), '#6fe8f2', [-.24, .4, .05], [0, 0, .6]], [cone(.09, .36), '#ffbf4f', [0, .36, -.28], [-.8, 0, 0]]]), [0, .5, -.12]],
  }),
  ray: () => ({ // Скат-облачник — парит высоко, мирный
    body: [geos([[ball(.6, 0), '#8fb4e8', [0, 0, 0], [0, 0, 0], [1, .35, 1.6]], [box(.08, .06, 1.8), '#6f8fd0', [0, 0, -1.6]], [ball(.07), EYE, [.3, .12, .8]], [ball(.07), EYE, [-.3, .12, .8]]]), [0, 0, 0]],
    wingL: [geos([[cone(1, 2.2, 3), '#a8c8f2', [1.1, 0, 0], [0, 0, -1.57], [.75, 1, .14]]]), [.3, 0, 0], [0, 0, 0]], wingR: [geos([[cone(1, 2.2, 3), '#a8c8f2', [-1.1, 0, 0], [0, 0, 1.57], [.75, 1, .14]]]), [-.3, 0, 0]],
  }),
  mglik: () => { const o = { // Мглик — фонарь-медуза
    body: [geos([[new THREE.SphereGeometry(.42, 8, 4, 0, 6.3, 0, 1.7), '#8a6cf0'], [ball(.2, 0), '#ffd77a', [0, .06, 0]], [box(.12, .05, .04), '#fff6d0', [.14, .02, .41], [0, .3, -.4]], [box(.12, .05, .04), '#fff6d0', [-.14, .02, .41], [0, -.3, .4]], [cone(.09, .24), '#c3aeff', [0, .5, 0]]]), [0, .9, 0]] };
    for (let i = 0; i < 6; i++) o['t' + i] = [geos([[box(.07, .34, .07), '#a48bf0', [0, -.17, 0]], [box(.05, .34, .05), '#6fd8f2', [0, -.48, 0]]]), [Math.cos(i * 1.047) * .27, .84, Math.sin(i * 1.047) * .27]]; return o; },
  crab: () => { const o = { // Каменец — живой камень на лапах
    body: [geos([[new THREE.DodecahedronGeometry(.5), '#5e6f8c', [0, .5, 0], [.3, .4, 0], [1.25, .75, 1]], [new THREE.DodecahedronGeometry(.25), '#7c8fa8', [.25, .8, -.1]], [cone(.12, .4), '#ffbf4f', [-.15, .95, -.1], [0, 0, .3]], [ball(.07), '#ff6b3d', [.16, .52, .5]], [ball(.07), '#ff6b3d', [-.16, .52, .5]]]), [0, 0, 0]],
    clawL: [geos([[box(.16, .16, .45), '#4d5c78', [0, 0, .2]], [new THREE.DodecahedronGeometry(.2), '#8fa3ba', [0, 0, .5]]]), [.55, .42, .25], [0, -.2, 0]], clawR: [geos([[box(.16, .16, .45), '#4d5c78', [0, 0, .2]], [new THREE.DodecahedronGeometry(.2), '#8fa3ba', [0, 0, .5]]]), [-.55, .42, .25], [0, .2, 0]] };
    for (let i = 0; i < 6; i++) { const s = i < 3 ? 1 : -1; o['leg' + i] = [geos([[box(.42, .1, .1), '#4d5c78', [s * .2, .05, 0], [0, 0, s * -.5]], [box(.09, .34, .09), '#3f4c66', [s * .4, -.18, 0]]]), [s * .42, .34, (i % 3 - 1) * .3]]; } return o; },
  spore: () => ({ // Спорник — бродячий гриб-плевун
    body: [geos([[new THREE.CylinderGeometry(.2, .3, .8, 7), '#d9d2ee', [0, .55, 0]], [ball(.05), EYE, [.1, .72, .23]], [ball(.05), EYE, [-.1, .72, .23]], [box(.1, .07, .05), '#7b3f73', [0, .57, .26]]]), [0, 0, 0]],
    cap: [geos([[new THREE.SphereGeometry(.56, 8, 4, 0, 6.3, 0, 1.5), '#c43fa0', [0, 0, 0], [0, 0, 0], [1, .8, 1]], [ball(.1), '#d6ff8a', [.25, .34, .15]], [ball(.08), '#d6ff8a', [-.2, .36, .2]], [ball(.09), '#d6ff8a', [0, .38, -.24]]]), [0, .9, 0]],
    legA: [geos([[box(.17, .22, .22), '#b3a9d4', [.15, -.1, 0]]]), [0, .2, 0]], legB: [geos([[box(.17, .22, .22), '#b3a9d4', [-.15, -.1, 0]]]), [0, .2, 0]],
  }),
  boss: () => { const o = MODELS.mglik(); o.body = [geos([[new THREE.SphereGeometry(.44, 10, 5, 0, 6.3, 0, 1.75), '#4a2a8c'], [ball(.21, 0), '#ff6b3d', [0, .04, 0]], [box(.17, .05, .05), '#ffcf73', [.15, .06, .42], [0, .3, -.6]], [box(.17, .05, .05), '#ffcf73', [-.15, .06, .42], [0, -.3, .6]], ...[0, 1, 2, 3, 4, 5, 6].map(i => [cone(.06, .32, 4), '#ffbd45', [Math.cos(i * .9) * .3, .42, Math.sin(i * .9) * .3], [Math.sin(i * .9) * .5, 0, -Math.cos(i * .9) * .5]])]), [0, .9, 0]]; return o; },
};
export const MOBS = {
  puff: { name: 'Пушень', hp: 24, w: .38, h: .95, sp: 2, drops: [['fluff', 1, 3], ['meat', 1, 2]], snd: 'chirp' },
  snail: { name: 'Улитень', hp: 34, w: .45, h: .95, sp: .7, drops: [['slime', 1, 3], ['meat', 0, 1], ['crystal_cyan', 0, 1]], snd: null },
  ray: { name: 'Скат-облачник', hp: 30, w: .8, h: .5, sp: 4, fly: true, drops: [['fluff', 2, 4]], snd: null },
  mglik: { name: 'Мглик', hp: 34, w: .4, h: 1.2, sp: 3.1, fly: true, bad: true, dmg: 12, em: .35, drops: [['mist', 1, 2]], snd: 'ghost' },
  crab: { name: 'Каменец', hp: 50, w: .55, h: .95, sp: 3.4, bad: true, dmg: 16, drops: [['shell', 1, 2], ['rubble', 0, 3], ['rawcopper', 0, 2]], snd: 'crab' },
  spore: { name: 'Спорник', hp: 38, w: .4, h: 1.4, sp: 2, bad: true, dmg: 10, ranged: true, em: .1, drops: [['glowcap', 1, 2], ['slime', 0, 2]], snd: 'spore' },
  boss: { name: 'Владыка Мглы', hp: 620, w: 1.7, h: 5, sp: 3.6, fly: true, bad: true, dmg: 24, em: .4, scale: 4.2, drops: [['iskrit', 12, 16], ['mist', 6, 9]], snd: 'boss' },
};
const cache = {};
const irnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export class Entities {
  constructor(game) { this.g = game; this.world = game.world; this.mobs = []; this.items = []; this.shots = []; this.parts = []; this.group = new THREE.Group(); game.scene.add(this.group); this.spawnT = 2;
    this.pm = new THREE.InstancedMesh((() => { const g = geos([[box(1, 1, 1), '#ffffff']]); return g; })(), this.pmat = entityMaterial(), 500); this.pm.frustumCulled = false; this.pcol = new THREE.InstancedBufferAttribute(new Float32Array(1500), 3); this.pm.count = 0; this.group.add(this.pm);
    // цвет частицы и её матрица — через отдельный вершинный шейдер
    this.pm.geometry.setAttribute('iCol', this.pcol); this.pmat.vertexShader = `in vec3 aCol,iCol; out vec3 vC,vW,vN; out vec2 vUv; void main(){vC=aCol*iCol;vUv=uv;vec4 w=instanceMatrix*vec4(position,1.);vW=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
  }
  dispose() { for (const m of [...this.mobs, ...this.items, ...this.shots]) m.obj?.removeFromParent(); this.group.removeFromParent(); }
  remove(m) { const i = this.mobs.indexOf(m); if (i >= 0) this.mobs.splice(i, 1); m.obj.removeFromParent(); m.mat.dispose(); if (this.boss === m) this.boss = null; }
  spawn(type, x, y, z, hp) {
    const d = MOBS[type], parts = cache[type] ||= MODELS[type](), obj = new THREE.Group(), mat = entityMaterial(), limbs = {}; mat.uniforms.uEm.value = d.em || 0;
    for (const k in parts) { const [g, p, r = [0, 0, 0]] = parts[k], m = new THREE.Mesh(g, mat); m.position.set(...p); m.rotation.set(...r); m.userData.r = r; m.layers.enable(1); obj.add(m); limbs[k] = m; }
    obj.scale.setScalar(d.scale || 1); obj.position.set(x, y, z); this.group.add(obj);
    const m = { type, d, obj, mat, limbs, pos: new V3(x, y, z), vel: new V3(), w: d.w, h: d.h, step: d.fly ? 0 : 1.01, hp: hp ?? d.hp, yaw: Math.random() * 6.3, t: Math.random() * 9, ai: 0, cd: 1, hit: 0, tgt: null, dead: 0 }; this.mobs.push(m); return m;
  }
  drop(key, n, pos, vel, d) {
    if (n <= 0) return; const tx = cache['i_' + key] ||= (() => { const t = new THREE.CanvasTexture(iconCanvas(key)); t.colorSpace = THREE.NoColorSpace; return t; })();
    const mat = entityMaterial({ side: THREE.DoubleSide }); mat.uniforms.uMap.value = tx; mat.uniforms.uHasMap.value = 1; const pg = cache.plane ||= (() => { const g = new THREE.PlaneGeometry(.42, .42).toNonIndexed(); g.setAttribute('aCol', new THREE.Float32BufferAttribute(new Array(18).fill(1), 3)); return g; })();
    const obj = new THREE.Mesh(pg, mat); this.group.add(obj); this.items.push({ key, n, d, obj, mat, pos: pos.clone(), vel: vel || new V3((Math.random() - .5) * 3, 3, (Math.random() - .5) * 3), w: .12, h: .3, t: 0 });
  }
  burst(pos, col, n, sp = 3, size = .1, life = .7, up = 2) { for (let i = 0; i < n && this.parts.length < 500; i++) this.parts.push({ p: new V3(pos.x + (Math.random() - .5) * .7, pos.y + (Math.random() - .5) * .7, pos.z + (Math.random() - .5) * .7), v: new V3((Math.random() - .5) * sp, Math.random() * up, (Math.random() - .5) * sp), c: col[i % col.length], s: size * (.5 + Math.random()), l: life * (.5 + Math.random() * .5), g: up >= 0 ? 9 : 0 }); }
  shoot(from, dir, sp, dmg, bad, color) { const mat = entityMaterial(); mat.uniforms.uEm.value = 1.6; const o = new THREE.Mesh(cache['s' + color] ||= geos([[new THREE.OctahedronGeometry(.16), color]]), mat); this.group.add(o); this.shots.push({ obj: o, pos: from.clone(), vel: dir.clone().multiplyScalar(sp), dmg, bad, color, t: 0 }); }
  hurt(m, dmg, dir) {
    if (m.dead) return; m.hp -= dmg; m.hit = 1; m.aggro = true; if (dir) { const k = m.type === 'boss' ? .6 : 5.5; m.vel.x += dir.x * k; m.vel.z += dir.z * k; if (!m.d.fly) m.vel.y = 4; } play('hit', m.pos.distanceTo(this.g.player.pos)); if (!m.d.bad) m.flee = 5;
    if (m.hp <= 0) { m.dead = .001; play('die'); this.burst(m.pos.clone().setY(m.pos.y + m.h / 2), m.d.bad ? ['#8a6cf0', '#c3aeff', '#ffd77a'] : ['#f7ece0', '#6fc9a8'], m.type === 'boss' ? 160 : 22, 5, .13, 1); for (const [k, a, b] of m.d.drops) this.drop(k, irnd(a, b), m.pos.clone().setY(m.pos.y + .5)); this.g.event('kill:' + m.type); }
  }
  rayMob(o, d, max) { let best = null, bt = max; for (const m of this.mobs) { if (m.dead) continue; const lo = [m.pos.x - m.w - .1, m.pos.y - .05, m.pos.z - m.w - .1], hi = [m.pos.x + m.w + .1, m.pos.y + m.h + .1, m.pos.z + m.w + .1], O = o.toArray(), D = d.toArray(); let a = 0, b = bt; for (let i = 0; i < 3; i++) { let p = (lo[i] - O[i]) / D[i], q = (hi[i] - O[i]) / D[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); } if (a <= b) { bt = a; best = m; } } return best && { m: best, t: bt }; }
  trySpawn() {
    const { player: p, world: w } = this.g; const bad = this.mobs.filter(m => m.d.bad).length, good = this.mobs.length - bad, night = this.g.night; const a = Math.random() * 6.283, r = 20 + Math.random() * 26, x = Math.floor(p.pos.x + Math.cos(a) * r), z = Math.floor(p.pos.z + Math.sin(a) * r); if (!w.chunkAt(x, z)?.light) return;
    const s = w.surface(x, z), top = w.get(x, s, z);
    if (good < 9 && !night && [B.turf, B.mycel, B.snowturf].includes(top) && Math.random() < .5) { const t = Math.random() < .12 ? 'ray' : top === B.mycel || Math.random() < .3 ? 'snail' : 'puff', n = t === 'puff' ? irnd(1, 3) : 1; for (let i = 0; i < n; i++) this.spawn(t, x + .5 + i * .9, (i ? w.surface(Math.floor(x + .5 + i * .9), z) : s) + (t === 'ray' ? 14 : 1.02), z + .5); return; }
    if (this.g.peaceful || bad >= (this.g.boss ? 5 : 9)) return; let y = s; const cave = p.pos.y < s - 9 || Math.random() < .3;
    if (cave) { y = Math.floor(p.pos.y + (Math.random() - .5) * 16); if (y < 6 || y > s - 6) return; for (let i = 0; i < 10 && !(T_SOLID[w.get(x, y, z)] && !w.get(x, y + 1, z) && !w.get(x, y + 2, z)); i++) y--; if (!T_SOLID[w.get(x, y, z)] || w.get(x, y + 1, z) || w.get(x, y + 2, z)) return; }
    else if (!night || T_KIND[top] === KIND.LIQUID) return; const [sky, blk] = w.light(x, y + 1, z); if (blk > 5 || (sky > 5 && !night)) return;
    const q = Math.random(); this.spawn(cave ? (q < .5 ? 'crab' : q < .8 ? 'spore' : 'mglik') : top === B.mycel ? (q < .6 ? 'spore' : 'mglik') : q < .6 ? 'mglik' : q < .85 ? 'crab' : 'spore', x + .5, y + 1.02, z + .5);
  }
  update(dt) {
    const { player: p, world: w } = this.g, head = p.pos.clone().setY(p.pos.y + 1.3); if ((this.spawnT -= dt) < 0) { this.spawnT = .7; this.trySpawn(); }
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i], { d, pos, vel } = m, dx = p.pos.x - pos.x, dz = p.pos.z - pos.z, dist = Math.hypot(dx, dz), dy = p.pos.y - pos.y; m.t += dt; m.hit = Math.max(0, m.hit - dt * 4); m.cd -= dt;
      if (m.dead) { m.dead += dt; m.obj.scale.setScalar((d.scale || 1) * Math.max(.01, 1 - m.dead * 2.5)); m.obj.rotation.z = m.dead * 3; if (m.dead > .4) { m.obj.removeFromParent(); m.mat.dispose(); this.mobs.splice(i, 1); } continue; }
      if (m.type !== 'boss' && (dist > 72 || (d.bad && !this.g.night && m.type === 'mglik' && w.light(pos.x, pos.y + 1, pos.z)[0] > 10 && (m.fade = (m.fade || 0) + dt) > 4))) { this.burst(pos, ['#c3aeff'], d.bad && dist < 70 ? 10 : 0); m.obj.removeFromParent(); m.mat.dispose(); this.mobs.splice(i, 1); continue; }
      if (!w.ready(pos.x, pos.z)) continue; const wet = w.liquidAt(pos.x, pos.y + .3, pos.z); if (wet === 2 && m.type !== 'crab') this.hurt(m, 40 * dt); const alive = !p.dead && !this.g.creative, chase = d.bad && alive && dist < (m.type === 'boss' ? 90 : m.aggro ? 30 : 17) && Math.abs(dy) < (m.type === 'boss' ? 60 : 12); let sp = 0;
      if (chase) { m.yaw = Math.atan2(dx, dz); sp = d.sp; if (d.ranged) { if (dist < 6) sp = -d.sp * .6; else if (dist < 11) sp = 0; } if (d.snd && Math.random() < dt * .12) play(d.snd, dist); }
      else if (m.flee > 0) { m.flee -= dt; m.yaw = Math.atan2(-dx, -dz) + Math.sin(m.t * 3) * .4; sp = d.sp * 2; } else { if ((m.ai -= dt) < 0) { m.ai = 1.5 + Math.random() * 4; m.go = d.fly || Math.random() < .55; m.yaw += (Math.random() - .5) * 2.6; if (d.snd && !d.bad && Math.random() < .3) play(d.snd, dist); } sp = m.go ? d.sp * .55 : 0; }
      const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), acc = Math.min(1, dt * (d.fly ? 2.4 : 8)); if (!(m.lunge > 0)) { vel.x += (fx * sp - vel.x) * acc; vel.z += (fz * sp - vel.z) * acc; } else m.lunge -= dt;
      if (d.fly) { let ty; if (m.type === 'ray') ty = Math.max(SEA, w.surface(Math.floor(pos.x), Math.floor(pos.z))) + 15; else if (m.type === 'boss') ty = p.pos.y + 3 + Math.sin(m.t * .7) * 2.5; else ty = chase ? p.pos.y + .5 + Math.sin(m.t * 2) * .4 : pos.y + Math.sin(m.t) * .4; if (m.wall) ty = pos.y + 3; vel.y += (Math.max(-4, Math.min(4, (ty - pos.y) * 1.6)) - vel.y) * Math.min(1, dt * 3); }
      else { vel.y -= 24 * dt; if (wet) { vel.y += 34 * dt; vel.y = Math.min(vel.y, 2.4); } if (m.type === 'puff' && sp && m.ground) vel.y = 4.4; if (m.wall && m.ground && sp > 0) vel.y = 7.4; }
      if (m.type === 'boss') { pos.addScaledVector(vel, dt); } else w.move(m, dt);
      // атаки
      if (chase && m.cd < 0) {
        if (m.type === 'boss') { const from = pos.clone().setY(pos.y + 3), rage = m.hp < d.hp / 2; m.cd = rage ? 1.5 : 2.3; const base = head.clone().sub(from).normalize(), n = rage ? 5 : 3; for (let k = 0; k < n; k++) this.shoot(from, base.clone().applyAxisAngle(new V3(0, 1, 0), (k - (n - 1) / 2) * .16), 15, 13, true, '#b06bff'); play('spore', 4); if (Math.random() < .22 && this.mobs.filter(q => q.type === 'mglik').length < 4) this.spawn('mglik', pos.x + 2, pos.y + 1, pos.z + 2); }
        else if (d.ranged && dist < 15) { m.cd = 2.1; const f = pos.clone().setY(pos.y + 1); this.shoot(f, head.clone().sub(f).add(new V3(0, dist * .05, 0)).normalize(), 13, d.dmg, true, '#c8f06a'); play('spore', dist); }
        else if (m.type === 'crab' && dist < 4.5 && dist > 1.7 && m.ground) { m.cd = 1.6; m.lunge = .5; vel.set(fx * 8, 5.2, fz * 8); play('crab', dist); }
      }
      if (alive && d.bad && dist < d.w + .75 && dy < d.h + .2 && dy > -1.9 && !(m.bite > 0)) { m.bite = .9; p.damage(d.dmg, `вас одолел ${d.name}`, new V3(dx, 0, dz).normalize()); } m.bite = Math.max(0, (m.bite || 0) - dt);
      // анимация
      const o = m.obj, L = m.limbs, wk = Math.min(1, Math.hypot(vel.x, vel.z) / 2), ph = m.t * 9; o.position.copy(pos); let da = m.yaw - o.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.rotation.y += da * Math.min(1, dt * 7);
      if (L.legA) { L.legA.rotation.x = Math.sin(ph) * .8 * wk; L.legB.rotation.x = -Math.sin(ph) * .8 * wk; } if (L.earL) { const q = Math.sin(m.t * 2.2) * .12 - vel.y * .05; L.earL.rotation.z = -.5 + q; L.earR.rotation.z = .5 - q; L.body.scale.y = 1 + Math.sin(m.t * 3) * .025; }
      if (L.wingL) { const q = Math.sin(m.t * 2.4) * .4; L.wingL.rotation.z = q; L.wingR.rotation.z = -q; } if (L.shell) L.body.scale.z = 1 + Math.sin(m.t * 3) * .05; if (L.cap) { L.cap.rotation.z = Math.sin(m.t * 3) * .08; L.cap.scale.y = m.cd > 1.8 ? .7 : 1; }
      for (let k = 0; k < 6; k++) { if (L['t' + k]) { L['t' + k].rotation.x = Math.sin(m.t * 2.6 + k) * .35; L['t' + k].rotation.z = Math.cos(m.t * 2.1 + k * 1.7) * .3; } if (L['leg' + k]) L['leg' + k].rotation.y = Math.sin(ph + k * 2.1) * .5 * wk; } if (L.clawL) { const q = m.lunge > 0 ? -.8 : Math.sin(m.t * 2) * .1; L.clawL.rotation.x = q; L.clawR.rotation.x = q; }
      const [ls, lb] = w.light(pos.x, pos.y + .6, pos.z); m.mat.uniforms.uL.value.set(ls / 15, lb / 15); m.mat.uniforms.uHit.value = m.hit;
    }
    this.boss = this.mobs.find(m => m.type === 'boss' && !m.dead);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const q = this.items[i]; q.t += dt; const to = head.clone().setY(p.pos.y + .7).sub(q.pos), L = to.length(); if (q.t > .6 && L < 2.6 && !p.dead && this.g.inv.canAdd(q.key)) { q.vel.lerp(to.normalize().multiplyScalar(9), Math.min(1, dt * 12)); if (L < .7) { const left = this.g.inv.add(q.key, q.n, q.d); if (left < q.n) { play('pop'); this.g.event('get:' + q.key); } q.n = left; if (!left) { q.obj.removeFromParent(); q.mat.dispose(); this.items.splice(i, 1); continue; } } }
      else { q.vel.y -= 16 * dt; if (w.liquidAt(q.pos.x, q.pos.y + .1, q.pos.z)) { q.vel.y += 24 * dt; q.vel.multiplyScalar(1 - 2 * dt); } if (q.ground) { q.vel.x *= 1 - 8 * dt; q.vel.z *= 1 - 8 * dt; } }
      if (w.ready(q.pos.x, q.pos.z)) w.move(q, dt); if (q.t > 300 || q.pos.y < -5) { q.obj.removeFromParent(); this.items.splice(i, 1); continue; } q.obj.position.copy(q.pos).y += .28 + Math.sin(q.t * 2.5) * .06; q.obj.rotation.y = q.t * 1.8; const [a, b] = w.light(q.pos.x, q.pos.y + .3, q.pos.z); q.mat.uniforms.uL.value.set(a / 15, b / 15);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; const dir = s.vel.clone().normalize(), len = s.vel.length() * dt; let end = s.t > 5; const h = w.ray(s.pos, dir, len); if (h && T_SOLID[h.id]) end = true;
      if (s.bad) { const c = p.pos.clone().setY(Math.max(p.pos.y + .2, Math.min(p.pos.y + 1.7, s.pos.y))); if (c.distanceTo(s.pos) < .6 && !p.dead) { p.damage(s.dmg, 'вас сразил сгусток Мглы', dir); end = true; } } else { const q = this.rayMob(s.pos, dir, len + .3); if (q) { this.hurt(q.m, s.dmg, dir); end = true; } }
      s.pos.addScaledVector(s.vel, dt); if (!s.bad) s.vel.y -= 3 * dt; s.obj.position.copy(s.pos); s.obj.rotation.x = s.t * 9; s.obj.rotation.y = s.t * 7; if (Math.random() < dt * 40) this.burst(s.pos, [s.color], 1, .5, .07, .4, -.1); if (end) { this.burst(s.pos, [s.color, '#fff6d0'], 10, 4, .08, .4); s.obj.removeFromParent(); s.obj.material.dispose(); this.shots.splice(i, 1); }
    }
    const M = new THREE.Matrix4(), c = new THREE.Color(); let n = 0; for (let i = this.parts.length - 1; i >= 0; i--) { const q = this.parts[i]; q.l -= dt; if (q.l <= 0) { this.parts.splice(i, 1); continue; } q.v.y -= q.g * dt; const oy = q.p.y; q.p.addScaledVector(q.v, dt); if (q.g && T_SOLID[w.get(Math.floor(q.p.x), Math.floor(q.p.y), Math.floor(q.p.z))]) { q.p.y = oy; q.v.set(0, 0, 0); } const s = q.s * Math.min(1, q.l * 4); M.makeScale(s, s, s).setPosition(q.p); this.pm.setMatrixAt(n, M); c.setStyle(q.c, THREE.LinearSRGBColorSpace); this.pcol.setXYZ(n, c.r, c.g, c.b); n++; }
    this.pm.count = n; this.pm.instanceMatrix.needsUpdate = true; this.pcol.needsUpdate = true; const [a, b] = w.light(p.pos.x, p.pos.y + 1, p.pos.z); this.pmat.uniforms.uL.value.set(a / 15, Math.max(b / 15, .25));
  }
}
