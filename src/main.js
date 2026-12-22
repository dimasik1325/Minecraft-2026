import * as THREE from 'three';
import { B, BLOCKS, ITEMS, RECIPES, itemOf, maxStack } from './blocks.js';
import { World, H, key, moveBody } from './world.js';
import { makeTextures, iconCanvas, crackTexture, tiles } from './textures.js';
import { meshChunk, solidMat, waterMat, uniforms, blockGeo } from './mesher.js';
import { Sky } from './sky.js';
import { Creatures } from './creatures.js';
import * as audio from './audio.js';
const $ = s => document.querySelector(s), sfx = audio.sfx, SAVE = 'samosvet.world', DAY = 720, HOT = 8, INV = 32, NEED = 5;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const opt = { view: 6, fov: 75, sens: 100, vol: 60, ...store.get('samosvet.opt') };
THREE.ColorManagement.enabled = false;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#err').hidden = false; $('#menu').hidden = true; throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 1, .05, 600), hand = new THREE.Scene(), hcam = new THREE.PerspectiveCamera(60, 1, .01, 10); cam.rotation.order = 'YXZ';
uniforms.map.value = makeTextures(renderer); const sky = new Sky(scene); scene.fog = new THREE.Fog(0, 50, 100); const amb = new THREE.HemisphereLight(0xffffff, 0x9088b8, 2.4), sunL = new THREE.DirectionalLight(0xffffff, 1.2); sunL.position.set(.5, 1, .3); scene.add(amb, sunL);
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x120f28, transparent: true, opacity: .75, fog: false }));
const crackT = crackTexture(), crack = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, fog: false })); outline.visible = crack.visible = false; scene.add(outline, crack);
let W = null, mobs = null, P = null, inv = [], sel = 0, day = .06, mode = 'adv', beacons = [false, false, false], won = false, spawnP, state = 'menu', time = 0, held = null, cursor = null, mine = null, swing = 0, cool = 0, lmb = false, rmb = false, noLock = false, everLocked = false, saveBad = false;
const keys = new Set();

// ---- частицы ----
const PN = 400, pgeo = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3).fill(-99), pc = new Float32Array(PN * 3), pv = Array.from({ length: PN }, () => ({ t: 0, x: 0, y: 0, z: 0 })); let pi = 0;
pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pgeo.setAttribute('color', new THREE.BufferAttribute(pc, 3)); const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: .11, vertexColors: true })); pts.frustumCulled = false; scene.add(pts);
function particle(x, y, z, r, g, b, s = 2.2) { const i = pi++ % PN; pp.set([x, y, z], i * 3); pc.set([r, g, b], i * 3); Object.assign(pv[i], { t: .4 + Math.random() * .5, x: (Math.random() - .5) * s, y: Math.random() * s, z: (Math.random() - .5) * s }); }
function puff(x, y, z, col, n) { const c = new THREE.Color(col); while (n--) particle(x + (Math.random() - .5) * .6, y + (Math.random() - .5) * .6, z + (Math.random() - .5) * .6, c.r, c.g, c.b, 3); }
function chips(x, y, z, id, n) { const d = tiles[BLOCKS[id].tex.side].getContext('2d').getImageData(0, 0, 32, 32).data; const k = .3 + .7 * Math.min(1, mobs.brightness(P.x, P.y + 1, P.z).eff / 15); while (n--) { const j = (Math.random() * 1024 | 0) * 4; if (d[j + 3] > 99) particle(x + Math.random(), y + Math.random(), z + Math.random(), d[j] / 255 * k, d[j + 1] / 255 * k, d[j + 2] / 255 * k); } }
function stepParticles(dt) { for (let i = 0; i < PN; i++) { const v = pv[i]; if (v.t <= 0) continue; v.t -= dt; v.y -= 9 * dt; pp[i * 3] += v.x * dt; pp[i * 3 + 1] += v.y * dt; pp[i * 3 + 2] += v.z * dt; if (v.t <= 0) pp[i * 3 + 1] = -99; } pgeo.attributes.position.needsUpdate = pgeo.attributes.color.needsUpdate = true; }

// ---- инвентарь ----
function give(id, n, quiet) {
  const n0 = n; for (const s of inv) if (s && s.id === id && n) { const k = Math.min(n, maxStack(id) - s.n); s.n += k; n -= k; }
  for (let i = 0; i < INV && n; i++) if (!inv[i]) { const k = Math.min(n, maxStack(id)); inv[i] = { id, n: k }; n -= k; }
  if (n0 > n && !quiet) { toast(`${itemOf(id).n} ×${n0 - n}`, id); sfx.pick(); } if (n) toast('Сумка полна', id); drawHot(); return n;
}
const count = ids => inv.reduce((a, s) => a + (s && ids.includes(s.id) ? s.n : 0), 0);
function take(ids, n) { for (let i = INV - 1; i >= 0 && n; i--) { const s = inv[i]; if (!s || !ids.includes(s.id)) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv[i] = null; } drawHot(); }
function useOne() { if (P.creative) return; const s = inv[sel]; if (s && !--s.n) inv[sel] = null; drawHot(); }
const copyIcon = id => { const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').drawImage(iconCanvas(id), 0, 0); return c; };
function slotEl(s, on) { const d = document.createElement('div'); d.className = 'slot' + (on ? ' on' : ''); if (s) { d.append(copyIcon(s.id)); d.title = itemOf(s.id).n; if (s.n > 1) { const e = document.createElement('em'); e.textContent = s.n; d.append(e); } } return d; }
function drawHot() { $('#hot').replaceChildren(...Array.from({ length: HOT }, (_, i) => slotEl(inv[i], i === sel))); const id = inv[sel]?.id ?? 0; if (id !== held) { held = id; makeHand(id); if (id) tip(itemOf(id).n); } }
let tipT; function tip(t) { $('#tip').textContent = t; $('#tip').style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => $('#tip').style.opacity = 0, 1800); }
function toast(t, id) { const d = document.createElement('div'); if (id) d.append(copyIcon(id)); d.append(t); $('#toasts').append(d); while ($('#toasts').children.length > 6) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), 3200); }
function near(st) { const x = Math.floor(P.x), y = Math.floor(P.y), z = Math.floor(P.z); for (let a = -4; a <= 4; a++) for (let b = -3; b <= 4; b++) for (let c = -4; c <= 4; c++) if (W.get(x + a, y + b, z + c) === st) return true; return false; }
function drawInv() {
  const sl = $('#slots'); sl.replaceChildren(...[...Array(INV - HOT).keys()].map(i => i + HOT).concat([...Array(HOT).keys()]).map(i => {
    const d = slotEl(inv[i], i === sel); if (i < HOT) d.classList.add('hb'); d.onmousedown = e => { e.preventDefault(); clickSlot(i, e); }; return d;
  }));
  const box = $('#rec'); box.classList.toggle('pal', P.creative); $('#rt').textContent = P.creative ? 'Все предметы' : 'Рецепты'; const sc = box.scrollTop;
  if (P.creative) box.replaceChildren(...[...BLOCKS.filter(b => !b.air && ![B.WATER, B.CORE, B.OBE, B.OBE_LIT].includes(b.id)).map(b => b.id), ...Object.keys(ITEMS).map(Number)].map(id => { const b = document.createElement('button'); b.title = itemOf(id).n; b.append(copyIcon(id)); b.onclick = () => { give(id, maxStack(id), true); sfx.ui(); drawInv(); }; return b; }));
  else {
    const at = { [B.BENCH]: near(B.BENCH), [B.FORGE]: near(B.FORGE) };
    const rs = RECIPES.map(r => ({ r, ok: (!r.at || at[r.at]) && r.in.every(([ids, n]) => count(ids) >= n) })).sort((a, b) => b.ok - a.ok);
    box.replaceChildren(...rs.map(({ r, ok }) => { const b = document.createElement('button'); b.className = 'r' + (ok ? '' : ' no'); const s = document.createElement('span'); s.textContent = itemOf(r.out).n + (r.n > 1 ? ' ×' + r.n : ''); const m = document.createElement('small'); m.textContent = r.in.map(([ids, n]) => `${itemOf(ids.find(i => count([i])) ?? ids[0]).n} ${Math.min(count(ids), 99)}/${n}`).join(', ') + (r.at ? ` — нужен ${itemOf(r.at).n.toLowerCase()}${at[r.at] ? ' ✓' : ' рядом'}` : ''); s.append(m); b.append(copyIcon(r.out), s);
      b.onclick = () => { if (!ok) return; if (!inv.some(s => !s || s.id === r.out && s.n + r.n <= maxStack(r.out))) return toast('Сумка полна'); r.in.forEach(([ids, n]) => take(ids, n)); give(r.out, r.n); sfx.craft(); drawInv(); }; return b; }));
  } box.scrollTop = sc;
  const dr = $('#drag'); dr.replaceChildren(); if (cursor) { dr.append(copyIcon(cursor.id)); if (cursor.n > 1) { const e = document.createElement('em'); e.textContent = cursor.n; dr.append(e); } } drawHot();
}
function clickSlot(i, e) {
  const s = inv[i], same = s && cursor && s.id === cursor.id;
  if (e.shiftKey && s && !cursor) { const [a, b] = i < HOT ? [HOT, INV] : [0, HOT]; for (let k = a; k < b; k++) if (!inv[k]) { inv[k] = s; inv[i] = null; break; } }
  else if (e.button === 2) { if (!cursor && s) { const n = Math.ceil(s.n / 2); cursor = { id: s.id, n }; s.n -= n; if (!s.n) inv[i] = null; } else if (cursor && (!s || same && s.n < maxStack(s.id))) { if (s) s.n++; else inv[i] = { id: cursor.id, n: 1 }; if (!--cursor.n) cursor = null; } }
  else if (same) { const k = Math.min(cursor.n, maxStack(s.id) - s.n); s.n += k; cursor.n -= k; if (!cursor.n) cursor = null; } else { inv[i] = cursor; cursor = s || null; }
  sfx.ui(); drawInv();
}

// ---- рука ----
const handG = new THREE.Group(); hand.add(handG); const handMat = solidMat.clone(); handMat.side = THREE.DoubleSide; handMat.uniforms = { ...solidMat.uniforms, sun: { value: 1 }, sunCol: { value: new THREE.Color(1, 1, 1) }, fogA: { value: 90 }, fogB: { value: 99 }, held: { value: 0 } };
function makeHand(id) {
  while (handG.children.length) { const m = handG.children[0]; m.geometry.dispose(); handG.remove(m); }
  if (id >= 100) { const t = new THREE.CanvasTexture(iconCanvas(id)); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide })); m.position.set(0, .06, -i * .008); m.rotation.y = -.5; m.userData.sh = i ? .6 : 1; handG.add(m); } }
  else if (id) { const m = new THREE.Mesh(blockGeo(id), handMat); m.scale.setScalar(BLOCKS[id].cross ? .36 : .22); m.rotation.y = .7; handG.add(m); }
  else { const m = new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .42), new THREE.MeshBasicMaterial({ color: 0x35b8a8 })); m.position.set(.03, 0, .08); m.rotation.set(.35, .35, 0); m.userData.sh = 1; handG.add(m); }
}

// ---- мир и сохранение ----
const pending = { t: 0 };
function clearWorld() { if (!W) return; for (const c of W.chunks.values()) drop(c); mobs.clear(); W = null; }
function drop(c) { for (const m of [c.mesh, c.wmesh]) if (m) { scene.remove(m); m.geometry.dispose(); } c.mesh = c.wmesh = null; }
function begin(d) {
  clearWorld(); W = new World(d.seed, d.edits || {}); mobs = new Creatures(scene, W, { puff, give, hurt }); mode = d.mode; day = d.day ?? .06; beacons = d.beacons || [false, false, false]; won = !!d.won; spawnP = d.spawn || W.spawn(); cursor = null; mine = null;
  P = { ...spawnP, vx: 0, vy: 0, vz: 0, w: .6, h: 1.75, yaw: .6, pitch: -.05, hp: 20, food: 20, air: 10, ...d.p, creative: mode === 'cre', dead: false, inv: 0, fallY: null, step: 0 }; if (P.hp <= 0) { P.hp = 20; Object.assign(P, spawnP); }
  inv = Array.from({ length: INV }, (_, i) => d.inv?.[i] || null); sel = d.sel || 0; held = null;
  const n = opt.view; opt.view = 2; for (let i = 0; i < 80; i++) stream(20); opt.view = n; let g = 0; while (g++ < 60 && [0, 1].some(k => W.solid(Math.floor(P.x), Math.floor(P.y + k), Math.floor(P.z)))) P.y += 1; drawHot(); goal();
}
function save() { if (!W || state === 'menu') return; const { x, y, z, yaw, pitch, hp, food, air, fly } = P; if (cursor) { give(cursor.id, cursor.n, true); cursor = null; } const ok = store.set(SAVE, { v: 1, seed: W.seed, mode, day, beacons, won, spawn: spawnP, edits: W.serialize(), inv, sel, p: { x, y, z, yaw, pitch, hp, food, air, fly } }); if (!ok && !saveBad) toast('Не удалось сохранить мир: хранилище недоступно или переполнено'); saveBad = !ok; }
function stream(budget) {
  const t0 = performance.now(), px = Math.floor(P.x) >> 4, pz = Math.floor(P.z) >> 4, R = opt.view + 1;
  if (pending.k !== R) { pending.k = R; pending.o = []; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= (R + .5) ** 2) pending.o.push([a, b]); pending.o.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2); }
  let left = 0; for (const [a, b] of pending.o) if (!W.chunks.has(key(px + a, pz + b))) { if (performance.now() - t0 > budget) { left++; break; } W.addChunk(px + a, pz + b); }
  for (const c of W.chunks.values()) if (Math.abs(c.cx - px) > R + 2 || Math.abs(c.cz - pz) > R + 2) { drop(c); W.chunks.delete(key(c.cx, c.cz)); }
  let n = 0; for (const [a, b] of pending.o) {
    const c = W.chunks.get(key(px + a, pz + b)); if (!c || !c.dirty) continue; let full = true; for (let i = -1; i <= 1 && full; i++) for (let j = -1; j <= 1; j++) if (!W.chunks.has(key(c.cx + i, c.cz + j))) { full = false; break; }
    if (!full) continue; if (n++ && performance.now() - t0 > budget + 4) { left++; break; }
    drop(c); const [s, w] = meshChunk(W, c); c.dirty = false; for (const [g, m, k] of [[s, solidMat, 'mesh'], [w, waterMat, 'wmesh']]) if (g) { const q = c[k] = new THREE.Mesh(g, m); q.position.set(c.cx * 16, 0, c.cz * 16); q.updateMatrixWorld(); q.matrixAutoUpdate = false; if (k === 'wmesh') q.renderOrder = 5; scene.add(q); }
  } return left;
}

// ---- игрок ----
const eye = () => new THREE.Vector3(P.x, P.y + (P.sneak ? 1.42 : 1.6), P.z), look = () => new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(P.pitch, P.yaw, 0, 'YXZ'));
function hurt(n, why, from) {
  if (P.creative || P.dead || P.inv > 0 || state === 'menu') return; P.hp -= n; P.inv = .5; sfx.hurt(); $('#red').style.opacity = .55; setTimeout(() => $('#red').style.opacity = 0, 160); if (from) { const l = Math.hypot(P.x - from.x, P.z - from.z) || 1; P.kx = (P.x - from.x) / l * 7; P.kz = (P.z - from.z) / l * 7; P.vy = 4; }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; $('#why').textContent = why; setState('dead'); }
}
function movePlayer(dt) {
  const k = c => keys.has(c), f = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0), s = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), l = Math.hypot(f, s) || 1, feet = W.get(Math.floor(P.x), Math.floor(P.y + .5), Math.floor(P.z)), wet = feet === B.WATER, head = W.get(Math.floor(P.x), Math.floor(P.y + 1.6), Math.floor(P.z)) === B.WATER;
  if (wet && !P.wet && P.vy < -3) sfx.splash(); P.wet = wet; P.head = head; P.sneak = k('KeyC') && !P.fly; const run = (k('ShiftLeft') || k('ShiftRight') || k('KeyR')) && f > 0 && P.food > 3; P.run = run;
  const sp = P.fly ? (run ? 22 : 11) : wet ? 3.4 : P.sneak ? 1.7 : run ? 6.6 : 4.5, tx = (Math.sin(P.yaw) * -f + Math.cos(P.yaw) * s) / l * sp, tz = (Math.cos(P.yaw) * -f - Math.sin(P.yaw) * s) / l * sp, a = Math.min(1, dt * (P.onGround || P.fly ? 13 : wet ? 6 : 4)); P.wx = (P.wx || 0) + (tx - (P.wx || 0)) * a; P.wz = (P.wz || 0) + (tz - (P.wz || 0)) * a;
  P.kx = (P.kx || 0) * Math.exp(-6 * dt); P.kz = (P.kz || 0) * Math.exp(-6 * dt); P.vx = P.wx + P.kx; P.vz = P.wz + P.kz;
  if (P.fly) P.vy = ((k('Space') ? 1 : 0) - (k('KeyC') ? 1 : 0)) * 9; else if (wet) { P.vy += ((k('Space') ? 3.6 : -1.6) - P.vy) * Math.min(1, dt * 4); if (P.wall && k('Space')) P.vy = 5.6; } else { P.vy = Math.max(-45, P.vy - 25 * dt); if (k('Space') && P.onGround) { P.vy = 8.3; P.food -= P.creative ? 0 : .02; } }
  const x0 = P.x, z0 = P.z; if (P.fly || wet || P.fallY === null) P.fallY = P.y; P.fallY = Math.max(P.fallY, P.y); moveBody(W, P, dt); if (P.vx === 0) P.wx = 0; if (P.vz === 0) P.wz = 0;
  if (P.onGround) { const d = P.fallY - P.y; P.fallY = P.y; if (d > 3.6 && !P.fly) hurt(Math.floor(d - 3), 'Слишком высокое падение'); if (P.fly && k('KeyC')) P.fly = false; P.step += Math.hypot(P.x - x0, P.z - z0); if (P.step > 2.1) { P.step = 0; const b = BLOCKS[W.get(Math.floor(P.x), Math.floor(P.y - .2), Math.floor(P.z))]; if (!b.air) audio.block(b.snd, .22); } }
  if (P.y < -8) { P.y = H; P.vy = 0; } P.inv -= dt; if (P.creative) return;
  P.air = head ? P.air - dt : Math.min(10, P.air + dt * 4); if (P.air < 0) { P.air = 1; hurt(2, 'Не хватило воздуха'); } P.food = Math.max(0, P.food - dt * (run && f ? .055 : .012)); P.reg = (P.reg || 0) + dt;
  if (P.reg > 3) { P.reg = 0; if (P.food > 13 && P.hp < 20) { P.hp = Math.min(20, P.hp + 1); P.food -= .35; } if (P.food <= 0 && P.hp > 1) hurt(1, 'Голод'); }
}
function act(dt) {
  cool -= dt; const o = eye(), d = look(), s = inv[sel], it = s && s.id >= 100 ? ITEMS[s.id] : null, h = W.raycast(o, d, P.creative ? 7 : 5); outline.visible = !!h; if (h) outline.position.set(h.x + .5, h.y + .5, h.z + .5);
  const m = mobs.hitRay(o, d, Math.min(3.8, h ? h.t : 9));
  if (lmb) {
    if (m) { mine = null; if (cool <= 0) { cool = .42; swing = 1; sfx.hit(); mobs.damage(m.e, it?.dmg || 1.5, P); } }
    else if (h) {
      const b = BLOCKS[h.id], sig = h.x + ',' + h.y + ',' + h.z; if (mine?.sig !== sig) mine = { sig, t: 0, s: 0 }; if (swing <= 0) swing = 1;
      const right = b.tool && it?.tool === b.tool, need = b.tier && !(it?.tool === 'pick' && it.tier >= b.tier), T = P.creative ? (cool <= 0 ? 0 : 9) : b.hard / (right ? it.speed : 1) * (need ? 2 : 1) * (P.head ? 2.5 : 1); if (P.creative || cool <= 0) mine.t += dt; if (P.creative && b.hard === Infinity) mine.t = -1;
      if ((mine.s += dt) > .23) { mine.s = 0; audio.block(b.snd, .4); chips(h.x, h.y, h.z, h.id, 2); } crack.visible = !P.creative && b.hard < 99; crack.position.copy(outline.position); crackT.offset.x = Math.min(5, Math.floor(mine.t / T * 6)) / 6;
      if (mine.t >= T) { W.set(h.x, h.y, h.z, 0); audio.block(b.snd); chips(h.x, h.y, h.z, h.id, 16); mine = null; cool = P.creative ? .2 : .08; if (!P.creative) { P.food -= .01; if (need) tip(['', 'Нужна кирка', 'Нужна сланцевая кирка', 'Нужна медная кирка'][b.tier]); else { const id = b.drop ?? b.id; if (id) give(id, b.dropN || 1); if (h.id === B.CORAL && Math.random() < .08) give(105, 1); } } }
    } else { mine = null; if (cool <= 0) { cool = .4; swing = 1; } }
  } else mine = null; if (!mine) crack.visible = false;
  if (rmb && cool <= 0) {
    cool = .24; if (h && (h.id === B.OBE || h.id === B.OBE_LIT)) return beacon(h); if (h && h.id === B.NEST) return sleep(h); if (h && (h.id === B.BENCH || h.id === B.FORGE) && !P.sneak) { rmb = false; return setState('inv'); }
    if (it?.food) { if (P.food < 19.5 && !P.creative) { P.food = Math.min(20, P.food + it.food); P.hp = Math.min(20, P.hp + 1); sfx.eat(); swing = 1; useOne(); cool = .6; } return; } if (!s || it || !h) return;
    const soft = BLOCKS[h.id].soft, x = h.x + (soft ? 0 : h.n[0]), y = h.y + (soft ? 0 : h.n[1]), z = h.z + (soft ? 0 : h.n[2]), b = BLOCKS[s.id], cur = W.get(x, y, z); if (cur && cur !== B.WATER && !BLOCKS[cur].soft) return;
    if (b.solid && x + 1 > P.x - .3 && x < P.x + .3 && z + 1 > P.z - .3 && z < P.z + .3 && y + 1 > P.y && y < P.y + 1.75) return; if (b.solid && mobs.list.some(e => x + 1 > e.x - e.w / 2 && x < e.x + e.w / 2 && z + 1 > e.z - e.w / 2 && z < e.z + e.w / 2 && y + 1 > e.y && y < e.y + e.h)) return;
    if (b.cross && !W.supports(s.id, W.get(x, y - 1, z))) return tip(b.need === 'soil' ? 'Растению нужна почва' : 'Нужна твёрдая опора снизу'); if (W.set(x, y, z, s.id)) { audio.block(b.snd, .8); swing = 1; useOne(); }
  }
}
function beacon(h) {
  rmb = false; const i = W.obelisks.findIndex(o => o.x === h.x && o.z === h.z && o.y + 1 === h.y); if (i < 0) return; if (beacons[i]) return tip('Этот маяк уже горит'); if (!P.creative && count([104]) < NEED) return tip(`Маяку нужно ${NEED} самосветов. У вас ${count([104])}`);
  if (!P.creative) take([104], NEED); beacons[i] = true; W.set(h.x, h.y, h.z, B.OBE_LIT); sfx.beacon(); puff(h.x + .5, h.y + 1, h.z + .5, '#8ffbe9', 80); toast('Маяк зажжён!', 104); goal(); save(); if (beacons.every(Boolean) && !won) { won = true; day = .02; save(); setTimeout(() => state === 'play' && setState('win'), 1600); }
}
function sleep(h) { rmb = false; spawnP = { x: h.x + .5, y: h.y + 1.05, z: h.z + .5 }; if (day > .47 && day < .97) { day = .01; P.hp = Math.min(20, P.hp + 6); tip('Наступило утро'); mobs.list.filter(e => e.d.hostile).forEach(e => mobs.remove(e)); } else tip('Точка возвращения сохранена. Спать можно ночью'); save(); }
function goal() { const n = beacons.filter(Boolean).length; $('#goal').textContent = won ? '' : mode === 'cre' ? 'Творчество: F — полёт, E — все предметы' : n ? `Маяки: ${n} из 3` : 'Зажгите три маяка: принесите к каждому 5 самосветов из пещер'; }

// ---- интерфейс ----
const screens = { menu: '#menu', pause: '#pause', inv: '#inv', dead: '#dead', win: '#win' };
function setState(s) {
  if (state === 'inv' && s !== 'inv' && cursor) { give(cursor.id, cursor.n, true); cursor = null; } state = s; for (const k in screens) $(screens[k]).hidden = k !== s; $('#set').hidden = true; $('#hud').hidden = s === 'menu'; lmb = rmb = false; keys.clear();
  if (s === 'play') lock(); else if (document.pointerLockElement) document.exitPointerLock(); if (s === 'inv') drawInv(); if (s === 'pause' || s === 'dead') save(); if (s === 'menu') menu();
}
function lock() { if (noLock) return; try { const p = $('#c').requestPointerLock(); p?.catch?.(lockFail); } catch { lockFail(); } }
function lockFail() { if (!everLocked) noLock = true; else if (state === 'play') setState('pause'); }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) everLocked = true; else if (state === 'play' && !noLock) setState('pause'); }); document.addEventListener('pointerlockerror', lockFail);
let arm = 0; function menu() { const s = store.get(SAVE); $('#cont').hidden = !s; $('#warn').textContent = ''; arm = 0; $('#adv').classList.toggle('pri', !s); }
function fresh(m) { if (store.get(SAVE) && arm !== m) { arm = m; $('#warn').textContent = 'Новый мир заменит сохранённый. Нажмите ещё раз, чтобы подтвердить.'; return; } audio.unlock(); const t = $('#seed').value.trim(); let s = Math.random() * 1e9 | 0; if (t) { s = 0; for (const c of t) s = Math.imul(s, 31) + c.codePointAt(0) | 0; } begin({ seed: s, mode: m, inv: m === 'cre' ? [B.PLANK, B.BRICK, B.GLASS, B.LAMP, B.POLISH, B.CORAL, B.GEMB, B.AMBER].map(id => ({ id, n: 99 })) : [] }); setState('play'); save(); }
$('#cont').onclick = () => { audio.unlock(); begin(store.get(SAVE)); setState('play'); }; $('#adv').onclick = () => fresh('adv'); $('#cre').onclick = () => fresh('cre'); $('#res').onclick = $('#wok').onclick = () => setState('play'); $('#quit').onclick = () => { save(); setState('menu'); demo(); };
$('#resp').onclick = () => { Object.assign(P, spawnP, { hp: 20, food: 14, air: 10, dead: false, vx: 0, vy: 0, vz: 0, fallY: null, kx: 0, kz: 0, inv: 2 }); mobs.clear(); setState('play'); };
document.querySelectorAll('.oset').forEach(b => b.onclick = () => $('#set').hidden = false); $('#setb').onclick = () => { $('#set').hidden = true; store.set('samosvet.opt', opt); };
for (const k of ['view', 'fov', 'sens', 'vol']) { const i = $('#s_' + k), f = () => { opt[k] = +i.value; i.parentElement.querySelector('output').textContent = i.value + ({ view: '', fov: '°' }[k] ?? '%'); if (k === 'vol') audio.volume(opt.vol / 100); }; i.value = opt[k]; i.oninput = f; f(); }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; if (e.code === 'F3') { e.preventDefault(); $('#dbg').hidden ^= 1; return; } if (e.code === 'Escape') { if (!$('#set').hidden) $('#set').hidden = true; else if (state === 'inv') setState('play'); else if (state === 'play' && noLock) setState('pause'); return; }
  if (e.code === 'KeyE' && !e.repeat) { if (state === 'play') return setState('inv'); if (state === 'inv') return setState('play'); } if (state !== 'play') return; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); keys.add(e.code);
  if (/^Digit[1-8]$/.test(e.code)) { sel = +e.code[5] - 1; drawHot(); } if (e.code === 'KeyF' && !e.repeat && P.creative) { P.fly = !P.fly; tip(P.fly ? 'Полёт включён' : 'Полёт выключен'); }
}); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); lmb = rmb = false; if (state === 'play') setState('pause'); });
addEventListener('mousemove', e => { if (state === 'inv') { $('#drag').style.left = e.clientX + 'px'; $('#drag').style.top = e.clientY + 'px'; } if (state !== 'play' || !(document.pointerLockElement || noLock) || Math.abs(e.movementX) > 400) return; const k = opt.sens / 100 * .0023; P.yaw -= e.movementX * k; P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - e.movementY * k)); });
addEventListener('mousedown', e => { audio.unlock(); if (state !== 'play') return; if (e.button === 0) lmb = true; if (e.button === 2) { rmb = true; cool = Math.min(cool, 0); } if (e.button === 1) e.preventDefault(); }); addEventListener('mouseup', e => { if (e.button === 0) lmb = false; if (e.button === 2) rmb = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (state === 'play') { sel = (sel + Math.sign(e.deltaY) + HOT) % HOT; drawHot(); } }, { passive: true }); addEventListener('pagehide', save);
const cp = $('#compass'), marks = [['С', Math.PI], ['В', Math.PI / 2], ['Ю', 0], ['З', -Math.PI / 2]].map(([t, a]) => { const s = document.createElement('span'); s.textContent = t; cp.append(s); return { s, a }; }), bm = [0, 1, 2].map(() => { const s = document.createElement('span'); s.className = 'm'; cp.append(s); return s; });
function hud() {
  const at = (el, a) => { let d = a - (P.yaw + Math.PI); d = -Math.atan2(Math.sin(d), Math.cos(d)); el.style.display = Math.abs(d) < 1.25 ? '' : 'none'; el.style.left = 50 + d / 1.25 * 50 + '%'; }; marks.forEach(m => at(m.s, m.a)); W.obelisks.forEach((o, i) => { at(bm[i], Math.atan2(o.x + .5 - P.x, o.z + .5 - P.z)); bm[i].textContent = '◆ ' + Math.round(Math.hypot(o.x - P.x, o.z - P.z)); bm[i].classList.toggle('on', beacons[i]); });
  $('#bars').hidden = P.creative; const bar = (c, v, m, t) => { const e = $(c); e.firstChild.style.width = Math.max(0, v / m * 100) + '%'; if (t) e.lastChild.textContent = t; }; bar('.hp', P.hp, 20, `Свет ${Math.ceil(P.hp)}/20`); bar('.fd', P.food, 20, `Сытость ${Math.ceil(P.food)}/20`); bar('.air', P.air, 10); $('.bar.air').style.visibility = P.air < 9.9 ? '' : 'hidden'; $('#wet').style.opacity = P.head ? 1 : 0;
}

// ---- цикл ----
function resize() { renderer.setSize(innerWidth, innerHeight, false); for (const c of [cam, hcam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } } addEventListener('resize', resize); resize();
let last = performance.now(), fps = 60, wt = 0, st = 0, ht = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; fps += (1 / Math.max(raw, .001) - fps) * .05; tick(Math.min(raw, .05));
}
function tick(dt) {
  if (!W) return; time += dt; const live = state === 'play' || state === 'inv', night = day > .5 && day < .98;
  if (live) { if (state === 'play') { movePlayer(dt); if (state === 'play') act(dt); } else { P.vx = P.vz = P.wx = P.wz = 0; keys.clear(); movePlayer(dt); } mobs.update(dt, P, night, won || P.creative); day = (day + dt / DAY) % 1; if ((wt += dt) > .18) { wt = 0; W.stepWater(); } if ((st += dt) > 15) { st = 0; if (state === 'play') save(); } audio.music(night); }
  if (state === 'menu') { P.yaw += dt * .03; } stream(state === 'menu' ? 12 : 6); stepParticles(dt); sky.update(day, time, opt.view * 16 - 6, P.head && state !== 'menu'); scene.fog.color.copy(uniforms.fogCol.value); scene.fog.near = uniforms.fogA.value; scene.fog.far = uniforms.fogB.value;
  const e = eye(), moving = P.onGround && Math.hypot(P.wx || 0, P.wz || 0) > .5; P.bob = (P.bob || 0) + (moving ? dt * (P.run ? 12 : 9) : 0); cam.position.copy(e); cam.position.y += moving ? Math.sin(P.bob) * .035 : 0; cam.rotation.set(P.pitch, P.yaw, 0); const fv = opt.fov + (P.run && moving ? 6 : 0); if (Math.abs(cam.fov - fv) > .1) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 9); cam.updateProjectionMatrix(); }
  const hl = held && held < 100 ? BLOCKS[held].light / 15 : 0; uniforms.held.value = state === 'menu' ? 0 : hl * .8;
  renderer.clear(); renderer.render(scene, cam);
  if (state !== 'menu') { const b = mobs.brightness(e.x, e.y, e.z), k = Math.min(1, .15 + Math.max(b.eff / 15, hl) * .9); handMat.uniforms.sun.value = k; for (const m of handG.children) if (m.userData.sh) { if (held) m.material.color.setScalar(k * m.userData.sh); else m.material.color.setRGB(.21 * k, .72 * k, .66 * k); } swing = Math.max(0, swing - dt * 4.2); const q = Math.sin(swing * Math.PI); handG.position.set(.42 - q * .16, -.36 + Math.sin(P.bob) * .012 + q * .06, -.72 - q * .12); handG.rotation.set(-q * .9, 0, q * .25); renderer.clearDepth(); renderer.render(hand, hcam); if ((ht += dt) > .05) { ht = 0; hud(); } }
  if (!$('#dbg').hidden) $('#dbg').textContent = `${fps.toFixed(0)} FPS\nX ${P.x.toFixed(1)}  Y ${P.y.toFixed(1)}  Z ${P.z.toFixed(1)}\n${{ meadow: 'Бирюзовый луг', dusk: 'Сумеречный лес', dunes: 'Розовые дюны', frost: 'Снежники' }[W.biome(P.x, P.z)]}\nЧанков ${W.chunks.size}  Существ ${mobs.list.length}\nЗерно ${W.seed}`;
}
function demo() { const o = state; state = 'menu'; begin({ seed: 2026, mode: 'cre', day: .07 }); P.y += 9; P.pitch = -.18; state = o; }
if (location.protocol !== 'file:' && location.port === '47826') setInterval(() => fetch('/alive').catch(() => { }), 5000);
demo(); setState('menu'); requestAnimationFrame(frame);
if (location.hash === '#test') window.__g = { get W() { return W; }, get P() { return P; }, get inv() { return inv; }, get mobs() { return mobs; }, get day() { return day; }, set day(v) { day = v; }, get state() { return state; }, get beacons() { return beacons; }, setState, give, tick, save, drawHot, B, renderer, stream, opt, set noLock(v) { noLock = v; }, set lmb(v) { lmb = v; }, set rmb(v) { rmb = v; }, set sel(v) { sel = v; drawHot(); }, keys };
