import * as THREE from 'three';
import { B, BLOCKS, ITEMS } from './blocks.js';
import { ARMOR } from './inventory.js';
import { play, matSound } from './audio.js';
const fl = Math.floor;
export class Player {
  constructor(g, d) {
    this.g = g; this.pos = new THREE.Vector3(...(d?.pos || [0, 100, 0])); this.vel = new THREE.Vector3(); this.w = .3; this.h = 1.8; this.step = .6;
    this.yaw = d?.yaw || 0; this.pitch = d?.pitch || 0; this.hp = d?.hp ?? 100; this.food = d?.food ?? 100; this.air = 100; this.spawn = d?.spawn || null; this.fly = d?.fly || false;
    this.bob = 0; this.eye = 1.62; this.hurtT = 0; this.sinceHit = 99; this.inv = 0; this.fall = 0; this.walk = 0; this.wallT = 0; this.starve = 0;
  }
  data() { return { pos: this.pos.toArray(), yaw: this.yaw, pitch: this.pitch, hp: this.hp, food: this.food, spawn: this.spawn, fly: this.fly }; }
  dir() { const c = Math.cos(this.pitch); return new THREE.Vector3(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  damage(n, why, dir, raw) {
    if (this.dead || this.g.creative || this.inv > 0) return;
    const a = this.g.inv.s[ARMOR]; if (a && !raw) { n *= 1 - ITEMS[a.id].armor; if (this.g.inv.wear(ARMOR, 1)) play('brk'); }
    this.hp -= n; this.inv = .45; this.hurtT = 1; this.sinceHit = 0; play('hurt');
    if (dir) { this.vel.x += dir.x * 6; this.vel.z += dir.z * 6; this.vel.y = Math.max(this.vel.y, 3.5); }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.g.die(why); }
  }
  update(dt, k) {
    const { world: w, creative } = this.g, p = this.pos, v = this.vel;
    this.inv = Math.max(0, this.inv - dt); this.hurtT = Math.max(0, this.hurtT - dt * 2.5); this.sinceHit += dt; if (this.dead || !w.ready(p.x, p.z)) return;
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), L = Math.hypot(f, s) || 1, sneak = k.KeyC, sprint = (k.ShiftLeft || k.ShiftRight) && f > 0 && !sneak && (this.food > 15 || creative); this.sprint = sprint;
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), dx = (-sn * f + cs * s) / L, dz = (-cs * f - sn * s) / L;
    const liq = w.liquidAt(p.x, p.y + .4, p.z), eyeL = w.liquidAt(p.x, p.y + this.eye, p.z); this.under = eyeL === 1;
    const climb = [.1, 1].some(q => BLOCKS[w.get(fl(p.x), fl(p.y + q), fl(p.z))]?.climb);
    let sp = sneak ? 1.7 : sprint ? 6.6 : 4.5; if (this.fly) sp = sprint ? 22 : 11; else if (liq) sp *= liq === 2 ? .35 : .62;
    const ac = Math.min(1, dt * (this.fly ? 9 : this.ground ? 13 : 4)), go = f || s; v.x += ((go ? dx * sp : 0) - v.x) * ac; v.z += ((go ? dz * sp : 0) - v.z) * ac; const vy0 = v.y, was = this.ground;
    if (this.fly) v.y += ((k.Space ? 9 : 0) - (sneak ? 9 : 0) - v.y) * Math.min(1, dt * 9);
    else if (liq) { v.y += (k.Space ? 14 : -7) * dt; v.y *= 1 - 2.2 * dt; v.y = Math.max(-4, Math.min(3.6, v.y)); if (k.Space && this.wallT > 0 && !eyeL) v.y = 6; this.fall = 0; }
    else if (climb) { v.y = k.Space || (f > 0 && this.pitch > .2) ? 3.4 : sneak ? 0 : f > 0 && this.pitch < -.3 ? -3.4 : Math.max(-2, v.y - 20 * dt); this.fall = 0; }
    else { v.y = Math.max(-52, v.y - 27 * dt); if (k.Space && this.ground) { v.y = 8.6; this.food -= .12; } }
    if (sneak && was && !this.fly && v.y <= 0) for (const a of ['x', 'z']) { const t = p.clone(); t[a] += v[a] * dt; t.y -= .55; if (w.free(t, this.w, .5)) v[a] = 0; }
    const ox = p.x, oz = p.z; w.move(this, dt); const moved = Math.hypot(p.x - ox, p.z - oz), under = () => BLOCKS[w.get(fl(p.x), fl(p.y - .1), fl(p.z))]; this.wallT = this.wall ? .25 : this.wallT - dt;
    if (!this.ground && v.y < 0 && !this.fly && !liq && !climb) this.fall -= v.y * dt;
    if (this.ground) { if (!was) { if (vy0 < -6) matSound(under()?.snd, .35); if (this.fall > 4) this.damage((this.fall - 4) * 6.5, 'вы сорвались с высоты', null, true); } this.fall = 0; if (this.fly && sneak) this.fly = false; }
    if (this.ground && moved > 0) { this.walk += moved; this.bob += moved; if (this.walk > (sprint ? 2.5 : 2)) { this.walk = 0; if (!sneak) matSound(under()?.snd, .13); } }
    if (liq && !this.wasLiq && vy0 < -5) play('splash'); this.wasLiq = liq; this.eye += ((sneak && !this.fly ? 1.38 : 1.62) - this.eye) * Math.min(1, dt * 12);
    if (creative) { this.hp = this.food = this.air = 100; if (p.y < -12) p.y = 120; return; }
    if (p.y < -12) { this.inv = 0; this.damage(999, 'вы провалились сквозь мир', null, true); }
    if (liq === 2) this.damage(14, 'вы сгорели в Жаре', null, true);
    for (const [a, b] of [[.36, 0], [-.36, 0], [0, .36], [0, -.36]]) if (w.get(fl(p.x + a), fl(p.y + .5), fl(p.z + b)) === B.coralstem) this.damage(5, 'вы укололись о коралловник');
    if (this.under) { this.air -= dt * 6; if (this.air <= 0) { this.air = 0; this.damage(8, 'вам не хватило воздуха', null, true); } } else this.air = Math.min(100, this.air + dt * 40);
    this.food = Math.max(0, this.food - dt * (.055 + (sprint && moved ? .13 : 0)));
    if (this.food > 55 && this.hp < 100 && this.sinceHit > 4) { this.hp = Math.min(100, this.hp + dt * 2.6); this.food -= dt * .22; }
    if (this.food <= 0 && this.hp > 10 && (this.starve += dt) > 3) { this.starve = 0; this.damage(4, 'вы ослабели от голода', null, true); }
  }
}
