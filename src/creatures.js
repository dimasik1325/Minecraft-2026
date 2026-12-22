import * as THREE from 'three';
import { moveBody, H } from './world.js';
import { uniforms } from './mesher.js';
import { sfx } from './audio.js';
// Оригинальные существа из простых фигур.
const DEF = {
  fluff: { n: 'Пушень', hp: 8, w: .8, h: .95, speed: 1.5, drops: [[108, 1, 3], [106, 0, 1]] },
  strider: { n: 'Долгоног', hp: 14, w: .8, h: 1.9, speed: 1.9, drops: [[106, 1, 3]] },
  shade: { n: 'Тенник', hp: 16, w: .7, h: 1.2, speed: 3.1, hostile: true, drops: [[104, 0, 2]] },
};
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); p.add(q); return q; };
function build(type) {
  const g = new THREE.Group(), legs = [], extra = [];
  const eye = new THREE.MeshBasicMaterial({ color: type === 'shade' ? 0xff5d8f : 0x1b1630 }), sph = r => new THREE.IcosahedronGeometry(r, 1);
  if (type === 'fluff') {
    const fur = lam(0xf3ead6), leaf = lam(0x33b5a5), toe = lam(0xe8634f), body = mesh(sph(.46), fur, 0, .55, 0, g); body.scale.set(1, .92, 1.05);
    for (let i = 0; i < 9; i++) mesh(sph(.15), fur, Math.cos(i * 2.4) * .34, .62 + Math.sin(i * 1.7) * .22, Math.sin(i * 2.4) * .34, g);
    for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(.13, .5, 5), leaf, s * .2, 1.08, -.05, g); e.rotation.z = -s * .45; e.scale.z = .4; extra.push(e); mesh(sph(.06), eye, s * .17, .66, .42, g); const L = new THREE.Group(); L.position.set(s * .2, .2, 0); g.add(L); mesh(new THREE.BoxGeometry(.18, .16, .3), toe, 0, -.12, .04, L); legs.push(L); }
    mesh(new THREE.ConeGeometry(.07, .12, 5), toe, 0, .54, .5, g).rotation.x = 1.6;
  } else if (type === 'strider') {
    const hide = lam(0x7e6bd0), pale = lam(0xd6c8ff), leg = lam(0x4b4296), b = mesh(sph(.42), hide, 0, 1.35, 0, g); b.scale.set(.9, .72, 1.35); mesh(sph(.34), pale, 0, 1.26, 0, g).scale.set(.9, .7, 1.4);
    const n = mesh(new THREE.CylinderGeometry(.09, .15, .5, 6), hide, 0, 1.68, .5, g); n.rotation.x = .5; const hd = mesh(sph(.2), pale, 0, 1.94, .66, g); hd.scale.z = 1.5;
    for (const s of [-1, 1]) { mesh(sph(.05), eye, s * .16, 2, .76, g); const f = mesh(new THREE.TetrahedronGeometry(.18), lam(0x6ff5e0), s * .15, 2.18, .5, g); f.scale.y = 1.8; extra.push(f); for (const z of [-1, 1]) { const L = new THREE.Group(); L.position.set(s * .25, 1.2, z * .32); g.add(L); mesh(new THREE.CylinderGeometry(.075, .045, 1.2, 5), leg, 0, -.6, 0, L); legs.push(L); } }
  } else {
    const dark = lam(0x2a2140, { emissive: 0x160d2c }), c = mesh(new THREE.OctahedronGeometry(.42), dark, 0, .8, 0, g); c.scale.y = 1.5; g.userData.core = c; mesh(sph(.13), eye, 0, .9, .3, g);
    for (let i = 0; i < 6; i++) { const s = mesh(new THREE.TetrahedronGeometry(.17), lam(0x5d4a8c, { emissive: 0x2a1550 }), 0, 0, 0, g); s.scale.y = 1.9; extra.push(s); }
  }
  const mats = new Set(); g.traverse(o => o.material?.isMeshLambertMaterial && mats.add(o.material)); g.userData.mats = [...mats].map(m => [m, m.color.clone()]); g.userData.legs = legs; g.userData.extra = extra; return g;
}
export class Creatures {
  constructor(scene, world, game) { this.scene = scene; this.w = world; this.game = game; this.list = []; this.t = 0; }
  add(type, x, y, z) { const d = DEF[type], e = { type, d, x, y, z, vx: 0, vy: 0, vz: 0, w: d.w, h: d.h, hp: d.hp, yaw: Math.random() * 6.28, think: 0, go: 0, flee: 0, hurt: 0, age: Math.random() * 9, cd: 0, m: build(type) }; this.scene.add(e.m); this.list.push(e); return e; }
  remove(e) { this.scene.remove(e.m); e.m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.list.splice(this.list.indexOf(e), 1); }
  clear() { while (this.list.length) this.remove(this.list[0]); }
  brightness(x, y, z) { const l = this.w.lightAt(Math.floor(x), Math.floor(y), Math.floor(z)); return { sky: l >> 4, blk: l & 15, eff: Math.max((l >> 4) * uniforms.sun.value, l & 15) }; }
  spawn(p, night, safe) {
    const host = this.list.filter(e => e.d.hostile).length, calm = this.list.length - host, a = Math.random() * 6.28, r = 15 + Math.random() * 18, x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
    if (!this.w.chunkAt(x, z)) return; const under = Math.random() < .5; let y = under ? Math.floor(p.y - 8 + Math.random() * 16) : H - 2; y = Math.max(2, Math.min(H - 2, y));
    if (!under || !this.w.solid(x, y, z)) while (y > 2 && !this.w.solid(x, y - 1, z)) y--; if (this.w.get(x, y, z) || this.w.get(x, y + 1, z) || !this.w.solid(x, y - 1, z)) return;
    const b = this.brightness(x + .5, y + .5, z + .5);
    if (!safe && host < 7 && b.eff < 5 && b.blk < 5 && (night || b.sky < 3)) this.add('shade', x + .5, y + .1, z + .5);
    else if (calm < 9 && b.sky > 12 && !night && [1, 31, 18].includes(this.w.get(x, y - 1, z))) { const t = Math.random() < .6 ? 'fluff' : 'strider'; for (let i = 0; i < 2; i++) if (!this.w.solid(x + i, y, z) && !this.w.solid(x + i, y + 1, z)) this.add(t, x + .5 + i, y + .1, z + .5); }
  }
  hitRay(o, d, max) { let best = null; for (const e of this.list) { const c = new THREE.Vector3(e.x - o.x, e.y + e.h / 2 - o.y, e.z - o.z), t = c.dot(d); if (t < 0 || t > max) continue; const q = c.addScaledVector(d, -t); if (Math.hypot(q.x, q.z) < e.w * .65 && Math.abs(q.y) < e.h * .62 && (!best || t < best.t)) best = { e, t }; } return best; }
  damage(e, n, from) {
    e.hp -= n; e.hurt = .25; e.flee = 5; if (from) { const l = Math.hypot(e.x - from.x, e.z - from.z) || 1; e.kx = (e.x - from.x) / l * 6; e.kz = (e.z - from.z) / l * 6; e.vy = 4.5; }
    if (e.hp > 0) return; this.game.puff(e.x, e.y + .5, e.z, e.d.hostile ? '#8b6cff' : '#f3ead6', 18);
    if (from) for (const [id, a, b] of e.d.drops) { const k = a + Math.floor(Math.random() * (b - a + 1)); if (k) this.game.give(id, k); } this.remove(e);
  }
  update(dt, p, night, safe) {
    if ((this.t += dt) > .8) { this.t = 0; this.spawn(p, night, safe); }
    for (const e of [...this.list]) {
      const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz, p.y - e.y), b = this.brightness(e.x, e.y + .5, e.z), u = e.m.userData;
      if (dist > 60 || !this.w.chunkAt(Math.floor(e.x), Math.floor(e.z))) { this.remove(e); continue; } e.age += dt; e.cd -= dt; e.hurt -= dt; e.flee -= dt; e.think -= dt; let sp = 0;
      if (e.d.hostile) {
        const chase = dist < 20 && !p.creative && !p.dead; if (chase) { e.yaw = Math.atan2(dx, dz); sp = dist > 1 ? e.d.speed : 0; } else if (e.think < 0) { e.think = 2 + Math.random() * 3; e.yaw = Math.random() * 6.28; e.go = Math.random() < .6 ? 1 : 0; } if (!chase) sp = e.go;
        const f = e.y - .7, gy = this.w.solid(Math.floor(e.x), Math.floor(f), Math.floor(e.z)); let vy = gy ? 1.8 : -1.6; if (chase && Math.abs(p.y - e.y) > .7) vy = Math.sign(p.y + .3 - e.y) * 1.9; if (e.wall && chase) vy = 2.6; e.vy += (vy - e.vy) * Math.min(1, dt * 5);
        if (chase && dist < 1.35 && e.cd < 0) { e.cd = 1.1; this.game.hurt(3, 'Тенник поглотил ваш свет', e); } if (Math.random() < dt * .1) sfx.wail(Math.max(0, 1 - dist / 25));
        if (b.blk >= 11 || b.sky * uniforms.sun.value > 10 || safe) { e.burn = (e.burn || 0) + dt; if (e.burn > .5) { e.burn = 0; this.game.puff(e.x, e.y + .8, e.z, '#ffe28a', 5); this.damage(e, 3); if (e.hp <= 0) continue; } }
      } else {
        if (e.flee > 0) { e.yaw = Math.atan2(-dx, -dz) + Math.sin(e.age * 3) * .5; sp = e.d.speed * 2.2; } else { if (e.think < 0) { e.think = 2 + Math.random() * 5; e.go = Math.random() < .55 ? 1 : 0; e.yaw += (Math.random() - .5) * 3; } sp = e.go * e.d.speed * .6; if (Math.random() < dt * .04) sfx.chirp(Math.max(0, 1 - dist / 20)); }
        const wet = this.w.get(Math.floor(e.x), Math.floor(e.y + .4), Math.floor(e.z)) === 5; e.vy = wet ? 2 : e.vy - 24 * dt; if (e.wall && e.onGround) e.vy = 7.6;
      }
      e.kx = (e.kx || 0) * Math.exp(-dt * 5); e.kz = (e.kz || 0) * Math.exp(-dt * 5); e.vx = Math.sin(e.yaw) * sp + e.kx; e.vz = Math.cos(e.yaw) * sp + e.kz; moveBody(this.w, e, dt); if (e.y < -5) { this.remove(e); continue; }
      e.m.position.set(e.x, e.y + (e.d.hostile ? Math.sin(e.age * 2) * .12 : 0), e.z); let r = e.yaw - e.m.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); e.m.rotation.y += r * Math.min(1, dt * 8);
      const sw = Math.sin(e.age * (4 + sp * 3)) * Math.min(1, sp) * .6; u.legs.forEach((l, i) => l.rotation.x = (i === 1 || i === 2 ? -1 : 1) * sw);
      if (e.type === 'shade') { u.core.rotation.y += dt * 1.3; u.extra.forEach((s, i) => { const a = e.age * 1.6 + i * 1.047; s.position.set(Math.cos(a) * .68, .8 + Math.sin(a * 2 + i) * .3, Math.sin(a) * .68); s.rotation.x = a; }); } else if (e.type === 'fluff') u.extra.forEach((s, i) => s.rotation.x = Math.sin(e.age * 5 + i) * .12);
      const k = Math.min(1.1, .16 + b.eff / 15); for (const [m, c] of u.mats) { m.color.copy(c).multiplyScalar(k); if (e.hurt > 0) m.color.setRGB(1, .3, .35); }
    }
  }
}
