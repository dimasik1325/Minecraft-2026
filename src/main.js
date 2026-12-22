import * as THREE from 'three';
import { buildTiles } from './textures.js';
import { U } from './shaders.js';
import { UI, $ } from './ui.js';
import { Game } from './game.js';
import { settings } from './save.js';
import { ITEMS } from './blocks.js';
import { HOT } from './inventory.js';
import art from '../assets/title.jpg';
import './style.css';
document.documentElement.style.setProperty('--art', `url(${art})`);

const app = {
  init() {
    try { this.renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); }
    catch { $('#menu').className = 'on art'; $('#menu').innerHTML = '<div class="panel"><h2>Нет WebGL 2</h2><p class="lead">Обновите драйвер видеокарты или включите аппаратное ускорение.</p></div>'; return; }
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); U.uTiles.value = buildTiles(); this.ui = new UI(this);
    this.resize(); addEventListener('resize', () => this.resize()); this.input(); this.ui.main(); this.last = performance.now(); requestAnimationFrame(t => this.frame(t));
  },
  resize() { this.renderer.setSize(innerWidth, innerHeight, false); this.game?.resize(); },
  applySettings() { this.game?.applySettings(); },
  async play(meta) { if (this.busy) return; this.busy = true; this.ui.loading('Создаём долину…', 0); const g = new Game(this, meta); await g.load(); this.game = g; this.busy = false; },
  async quit() { const g = this.game; if (!g) return; this.unlock(); await g.save(); this.game = null; g.dispose(); $('#hud').className = ''; $('#dbg').textContent = ''; this.ui.main(); },
  // Захват мыши; если браузер его запрещает (например, во встроенном окне) — играем без захвата
  async lock() {
    const c = $('#c'); if (this.free || document.pointerLockElement) return;
    for (let i = 0; i < 7; i++) { if (this.game?.state !== 'play') return; try { await c.requestPointerLock(); if (document.pointerLockElement) return; } catch {} await new Promise(r => setTimeout(r, 300)); if (document.pointerLockElement) return; }
    this.free = true; this.ui.toast('Мышь не захвачена: двигайте курсор для обзора');
  },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  input() {
    const locked = () => document.pointerLockElement || this.free;
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) this.game?.pause(); else if (this.game?.state !== 'play') this.unlock(); });
    addEventListener('mousemove', e => { const g = this.game; if (g?.state !== 'play' || !locked()) return; const c = v => Math.max(-300, Math.min(300, v)), k = .0022 * settings.sens; g.player.yaw -= c(e.movementX) * k; g.player.pitch = Math.max(-1.55, Math.min(1.55, g.player.pitch - c(e.movementY) * k)); });
    addEventListener('mousedown', e => {
      const g = this.game; if (g?.state !== 'play') return;
      if (e.button === 1) { e.preventDefault(); const k = g.creative && g.hit && Object.values(ITEMS).find(i => i.block === g.hit.id)?.key; if (k) { g.inv.s[g.inv.sel] = { id: k, n: ITEMS[k].max }; g.inv.on(); } return; }
      if (e.button > 2) return; g.mouse |= e.button === 2 ? 2 : 1; g.fresh = e.button === 0;
    });
    addEventListener('mouseup', e => { if (this.game) this.game.mouse &= e.button === 2 ? ~2 : ~1; }); addEventListener('blur', () => { if (this.game) { this.game.keys = {}; this.game.mouse = 0; } });
    addEventListener('wheel', e => { const g = this.game; if (g?.state === 'play' && e.deltaY) g.inv.sel = (g.inv.sel + (e.deltaY > 0 ? 1 : HOT - 1)) % HOT; }, { passive: true });
    addEventListener('keydown', e => {
      const g = this.game; if (!g || e.target.tagName === 'INPUT') return; if (['Tab', 'F1', 'F3', 'AltLeft'].includes(e.code) || (e.code === 'Space' && g.state !== 'pause')) e.preventDefault(); if (e.repeat) return;
      if (e.code === 'F1') { g.hideUI = !g.hideUI; $('#hud').classList.toggle('hid', g.hideUI); return; } if (e.code === 'F3') { g.showDbg = !g.showDbg; $('#dbg').textContent = ''; return; }
      if (g.state === 'inv') { if (e.code === 'KeyE' || e.code === 'Escape') g.closeInv(); return; } if (g.state === 'pause') { if (e.code === 'Escape') g.resume(); return; } if (g.state !== 'play') return; g.keys[e.code] = true;
      if (e.code === 'Escape') g.pause(); else if (e.code === 'KeyE') g.openInv('bag'); else if (/^Digit[1-8]$/.test(e.code)) g.inv.sel = +e.code[5] - 1; else if (e.code === 'KeyF' && g.creative) g.player.fly = !g.player.fly;
      else if (e.code === 'KeyQ') { const i = g.inv, s = i.held; if (s) { g.ents.drop(s.id, 1, g.eyePos(), g.player.dir().multiplyScalar(6), s.d); if (!--s.n) i.s[i.sel] = null; i.on(); } }
    });
    addEventListener('keyup', e => { if (this.game) this.game.keys[e.code] = false; }); addEventListener('beforeunload', () => { this.game?.save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.game) { this.game.save(); this.game.pause(); } });
  },
  frame(t) {
    requestAnimationFrame(t => this.frame(t)); const dt = Math.max(0, Math.min(.05, (t - this.last) / 1000)); this.last = t; const g = this.game; if (!g) return; g.update(dt);
    if (g.state === 'load') { const p = g.player.pos, k = g.world.progress(p.x, p.z, Math.min(3, settings.dist - 1)); this.ui.loading('Создаём долину…', k); if (k >= 1) { g.settle = true; g.start(); } return; } g.render();
  },
};
window.__app = app; window.__save = () => app.game?.save(); app.init();
