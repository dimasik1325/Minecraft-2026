import { ITEMS, RECIPES, GROUPS, QUESTS, BLOCKS } from './blocks.js';
import { HOT, BAG, ARMOR } from './inventory.js';
import { iconURL } from './icons.js';
import { settings, saveSettings, listWorlds, deleteWorld, kvSetMany } from './save.js';
import { strSeed } from './noise.js';
import { play, applyVolume, initAudio } from './audio.js';
export const $ = s => document.querySelector(s);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const btn = (t, f, c = '') => { const b = el('button', 'btn ' + c, t); b.type = 'button'; b.onclick = () => { initAudio(); play('click'); f(); }; return b; };
const KEYS = [['W A S D', 'движение'], ['Мышь', 'осмотреться'], ['Пробел', 'прыжок, вверх'], ['Shift', 'бег'], ['C', 'красться, вниз'], ['ЛКМ', 'ломать, бить'], ['ПКМ', 'ставить, открыть, съесть'], ['1–8, колесо', 'выбор ячейки'], ['E', 'сумка и ремесло'], ['Q', 'выбросить предмет'], ['F', 'полёт (творчество)'], ['F1, F3', 'скрыть интерфейс, данные'], ['F11', 'полный экран'], ['Esc', 'пауза']];
const wear = s => s.d && s.d < ITEMS[s.id].dur ? `<i style="--k:${s.d / ITEMS[s.id].dur}"></i>` : '';
export const slotHTML = s => s ? `<img src="${iconURL(s.id)}" draggable="false" alt="">${s.n > 1 ? `<b>${s.n}</b>` : ''}${wear(s)}` : '';

export class UI {
  constructor(app) {
    this.app = app; this.menu = $('#menu'); this.win = $('#win'); this.cur = null; this.curEl = $('#cursor');
    addEventListener('mousemove', e => { this.curEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; $('#tip').style.transform = `translate(${Math.min(innerWidth - 270, e.clientX + 16)}px,${Math.min(innerHeight - 90, e.clientY + 14)}px)`; });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  screen(cls, ...ch) { this.menu.className = 'on ' + cls; this.menu.replaceChildren(...ch); $('#tip').className = ''; }
  hideMenu() { this.menu.className = ''; this.menu.replaceChildren(); }
  main() {
    const p = el('div', 'panel home'); p.append(el('h1', '', 'Искроземье'), el('p', 'lead', 'Добывай искры. Строй убежище. Зажги Маяк, пока Мгла не накрыла долину.'));
    p.append(btn('Играть', () => this.worlds(), 'pri'), btn('Настройки', () => this.settings(() => this.main())), btn('Управление', () => this.keys(() => this.main())));
    if (navigator.userAgent.includes('Electron')) p.append(btn('Выйти', () => window.close())); this.screen('art', p);
  }
  async worlds() {
    let l = []; try { l = await listWorlds(); } catch { this.toast('Хранилище недоступно: миры не сохранятся'); } if (!l.length) return this.create();
    const p = el('div', 'panel'), box = el('div', 'list'); p.append(el('h2', '', 'Ваши миры'));
    for (const w of l) {
      const r = el('div', 'world'), b = el('button', 'wopen', `<strong>${esc(w.name)}</strong><span>${w.mode === 'creative' ? 'Творчество' : 'Выживание'}, день ${w.day || 1}, ${new Date(w.played).toLocaleDateString('ru')}</span>`); b.onclick = () => { initAudio(); this.app.play(w); };
      const d = btn('Удалить', async () => { if (d.dataset.sure) { await deleteWorld(w.id); this.worlds(); } else { d.dataset.sure = 1; d.textContent = 'Точно?'; setTimeout(() => { if (d.isConnected) { delete d.dataset.sure; d.textContent = 'Удалить'; } }, 3000); } }, 'sm danger'); r.append(b, d); box.append(r);
    }
    p.append(box, btn('Создать новый мир', () => this.create(), 'pri'), btn('Назад', () => this.main())); this.screen('art', p);
  }
  create() {
    const p = el('form', 'panel', `<h2>Новый мир</h2><label>Название<input name="n" maxlength="32" value="Долина искр"></label><label>Зерно мира<input name="s" maxlength="40" placeholder="случайное"></label>
<fieldset><legend>Режим</legend><label class="opt"><input type="radio" name="m" value="survival" checked><span><strong>Выживание</strong>Добыча, ремесло, голод и ночные духи</span></label><label class="opt"><input type="radio" name="m" value="creative"><span><strong>Творчество</strong>Все блоки, полёт, без урона</span></label></fieldset><label class="chk"><input type="checkbox" name="p"> Мирный мир без враждебных существ</label>`);
    p.append(el('button', 'btn pri', 'Создать'), btn('Назад', () => this.main()));
    p.onsubmit = async e => { e.preventDefault(); initAudio(); const f = new FormData(p), s = f.get('s').trim(), w = { id: Date.now().toString(36), name: f.get('n').trim() || 'Долина искр', seed: s ? strSeed(s) : (Math.random() * 2 ** 31) | 0, mode: f.get('m'), peaceful: !!f.get('p'), played: Date.now(), day: 1 }; try { await kvSetMany([['meta:' + w.id, w]]); } catch {} this.app.play(w); }; this.screen('art', p);
  }
  settings(back, over) {
    const p = el('div', 'panel'); p.append(el('h2', '', 'Настройки')); const pc = v => Math.round(v * 100) + '%';
    for (const [k, n, a, b, s, u] of [['dist', 'Дальность прорисовки', 3, 14, 1, v => v + ' чанков'], ['fov', 'Угол обзора', 55, 105, 1, v => v + '°'], ['sens', 'Чувствительность мыши', .2, 3, .05, pc], ['bright', 'Яркость', .8, 1.4, .02, pc], ['vol', 'Звуки', 0, 1, .05, pc], ['music', 'Музыка', 0, 1, .05, pc]]) {
      const l = el('label', 'rng', `<span>${n}<output></output></span><input type="range" min="${a}" max="${b}" step="${s}" value="${settings[k]}">`), i = l.lastChild, show = () => { l.querySelector('output').textContent = u(settings[k]); }; show(); i.oninput = () => { settings[k] = +i.value; show(); saveSettings(); applyVolume(); this.app.applySettings(); }; p.append(l);
    }
    const c = el('label', 'chk', `<input type="checkbox" ${settings.shadows ? 'checked' : ''}> Тени (отключите на слабом компьютере)`); c.firstChild.onchange = e => { settings.shadows = e.target.checked; saveSettings(); this.app.applySettings(); }; p.append(c, btn('Готово', back, 'pri')); this.screen(over ? 'veil' : 'art', p);
  }
  keys(back, over) { const p = el('div', 'panel'); p.append(el('h2', '', 'Управление'), el('dl', 'keys', KEYS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')), btn('Готово', back, 'pri')); this.screen(over ? 'veil' : 'art', p); }
  pause(g) { const p = el('div', 'panel'), b = () => this.pause(g); p.append(el('h2', '', 'Пауза'), btn('Продолжить', () => g.resume(), 'pri'), btn('Путь искателя', () => this.quests(g)), btn('Настройки', () => this.settings(b, 1)), btn('Управление', () => this.keys(b, 1)), btn('Сохранить и выйти в меню', () => this.app.quit())); this.screen('veil', p); }
  quests(g) { const p = el('div', 'panel'), o = el('ol', 'quests'); for (const [id, t] of QUESTS) o.append(el('li', g.done.has(id) ? 'ok' : '', t)); p.append(el('h2', '', 'Путь искателя'), o, btn('Назад', () => this.pause(g), 'pri')); this.screen('veil', p); }
  death(g, why) { const p = el('div', 'panel'); p.append(el('h2', '', 'Искра погасла'), el('p', 'lead', `В этот раз ${esc(why)}. Вещи остались на месте гибели.`), btn('Возродиться', () => g.respawn(), 'pri'), btn('Выйти в меню', () => { g.revive(); this.app.quit(); })); this.screen('veil red', p); }
  victory(g) { const p = el('div', 'panel'); p.append(el('h2', '', 'Маяк горит'), el('p', 'lead', `Владыка Мглы повержен на ${g.day}-й день. Долина свободна, а мир остаётся вашим: стройте дальше.`), btn('Продолжить', () => g.resume(), 'pri')); this.screen('veil', p); play('quest'); }
  loading(t, k) { if (!this.menu.classList.contains('load')) this.screen('art load', el('div', 'loadbox', `<h2></h2><div class="bar"><i></i></div>`)); this.menu.querySelector('h2').textContent = t; this.menu.querySelector('i').style.width = k * 100 + '%'; }
  toast(t, big) { const e = el('div', 'toast' + (big ? ' big' : ''), t); $('#toasts').append(e); setTimeout(() => e.remove(), big ? 5200 : 3000); }

  // ---------- HUD ----------
  hud(g) {
    this.g = g; $('#hud').className = 'on' + (g.creative ? ' creative' : ''); const h = $('#hot'); h.replaceChildren(); for (let i = 0; i < HOT; i++) h.append(el('div', 'slot'));
    g.inv.on = () => { this.dirty = true; }; this.dirty = true; this.last = {};
  }
  tick(g) {
    const p = g.player, l = this.last;
    if (this.dirty || l.sel !== g.inv.sel) {
      [...$('#hot').children].forEach((d, i) => { d.innerHTML = slotHTML(g.inv.s[i]); d.classList.toggle('sel', i === g.inv.sel); }); const s = g.inv.held;
      if (l.sel !== g.inv.sel || l.id !== s?.id) { const n = el('div', '', s ? ITEMS[s.id].name : ''); n.id = 'name'; $('#name').replaceWith(n); g.view.set(s?.id); }
      l.sel = g.inv.sel; l.id = s?.id; this.dirty = false; if (this.open) this.refresh();
    }
    for (const k of ['hp', 'food', 'air']) { const v = Math.ceil(p[k]); if (l[k] !== v) { l[k] = v; const e = $('#' + k); e.style.setProperty('--v', v / 100); e.dataset.v = v; } }
    $('#air').classList.toggle('on', p.air < 99); $('#hurt').style.opacity = p.hurtT * .7 + (p.hp < 25 && !g.creative ? .25 + Math.sin(g.t * 5) * .1 : 0);
    const q = !g.creative && QUESTS.find(q => !g.done.has(q[0])), qt = q ? q[1] : ''; if (l.q !== qt) { l.q = qt; $('#quest').innerHTML = qt ? `<small>Путь искателя: ${g.done.size + 1} из ${QUESTS.length}</small>${qt}` : ''; }
    const b = g.ents.boss; $('#boss').classList.toggle('on', !!b); if (b) $('#boss i').style.width = b.hp / b.d.hp * 100 + '%';
  }

  // ---------- окна инвентаря ----------
  openInv(g, mode, chest) {
    this.open = mode; this.chest = chest; const all = g.creative && mode === 'bag'; this.tab = all ? 'all' : 'can'; const T = { bag: 'Ремесло', workbench: 'Мастерская', furnace: 'Плавильня' };
    this.win.className = 'on'; this.win.innerHTML = `<div class="invwin"><section>${chest ? '<h2>Сундук</h2><div class="grid" id="gc"></div><h3>Сумка</h3>' : '<h2>Сумка</h2>'}<div class="grid" id="gb"></div><h3>Пояс</h3><div class="grid" id="gh"></div><div class="arm"><div id="ga"></div><span>Нагрудник</span></div></section>${chest ? '' : `<section class="craft"><h2>${all ? 'Все предметы' : T[mode]}</h2><nav></nav><div id="rec"></div></section>`}</div>`;
    const mk = (box, arr, a, b) => { for (let i = a; i < b; i++) { const d = el('div', 'slot'); d.onmousedown = e => { e.preventDefault(); this.click(arr(), i, e); }; d.onmouseenter = () => this.tip(arr()[i]?.id); d.onmouseleave = () => this.tip(); d._get = () => arr()[i]; box.append(d); } }, inv = () => g.inv.s;
    mk($('#gb'), inv, HOT, BAG); mk($('#gh'), inv, 0, HOT); mk($('#ga'), inv, ARMOR, ARMOR + 1); if (chest) mk($('#gc'), () => chest.items, 0, 24);
    if (!all && !chest) for (const [k, n] of [['can', 'Доступно'], ['block', 'Блоки'], ['tool', 'Снаряжение'], ['misc', 'Материалы'], ['food', 'Еда']]) { const b = el('button', '', n); b.dataset.t = k; b.onclick = () => { this.tab = k; this.refresh(); }; this.win.querySelector('nav').append(b); }
    if (this.tab === 'can' && !this.recipes(g).length) this.tab = mode === 'furnace' ? 'misc' : 'block'; this.refresh();
  }
  recipes(g) { return RECIPES.filter(r => (r.station === this.open || (!r.station && this.open !== 'furnace')) && (this.tab === 'can' ? g.inv.can(r) : r.tab === this.tab)); }
  refresh() {
    const g = this.g, R = $('#rec'); this.win.querySelectorAll('.slot').forEach(d => { if (d._get) d.innerHTML = slotHTML(d._get()); }); this.curEl.innerHTML = slotHTML(this.cur); if (!R) return;
    if (this.tab === 'all') {
      if (R.childElementCount) return; R.className = 'pal';
      for (const k in ITEMS) { const it = ITEMS[k], d = el('div', 'slot', slotHTML({ id: k, n: 1 })); d.onmousedown = e => { if (e.shiftKey) g.inv.add(k, it.max); else this.cur = { id: k, n: e.button ? 1 : it.max, ...(it.dur && { d: it.dur }) }; this.refresh(); }; d.onmouseenter = () => this.tip(k); d.onmouseleave = () => this.tip(); R.append(d); } return;
    }
    this.win.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab)); const y = R.scrollTop, l = this.recipes(g); R.replaceChildren();
    if (!l.length) R.append(el('p', 'none', this.tab === 'can' ? 'Пока не хватает материалов. Рецепты видны в других разделах.' : 'Здесь рецептов нет. Поищите в Мастерской или Плавильне.'));
    for (const r of l) {
      const ing = Object.entries(r.ins).map(([k, n]) => { const c = g.inv.count(k), nm = GROUPS[k]?.name || ITEMS[k].name; return `<span class="${c >= n ? '' : 'mis'}"><img src="${iconURL(GROUPS[k]?.items[0] || k)}" alt="">${nm} ${Math.min(c, 999)}/${n}</span>`; }).join('');
      const b = el('button', 'recipe' + (g.inv.can(r) ? '' : ' no'), `<span class="slot">${slotHTML({ id: r.out, n: r.n })}</span><span class="rt"><strong>${ITEMS[r.out].name}</strong><span class="ing">${ing}</span></span>`);
      b.onclick = e => { let n = 0; do { if (!g.inv.craft(r)) break; n++; } while (e.shiftKey && n < 64); if (n) { play('craft'); g.event('craft:' + r.out); this.refresh(); } }; b.onmouseenter = () => this.tip(r.out); b.onmouseleave = () => this.tip(); R.append(b);
    } R.scrollTop = y;
  }
  tip(k) {
    const t = $('#tip'); if (!k || this.cur) { t.className = ''; return; } const i = ITEMS[k], b = i.block && BLOCKS[i.block]; let d = i.desc || '';
    if (i.dmg) d = `Урон ${i.dmg}, прочность ${i.dur}`; if (i.armor) d = `Поглощает ${Math.round(i.armor * 100)}% урона`; if (i.food) d = `Сытость +${i.food}${i.heal ? `, здоровье +${i.heal}` : ''}${d ? '. ' + d : ''}`; if (b?.light > 3) d = 'Излучает свет'; t.innerHTML = `<strong>${i.name}</strong>${d ? `<span>${d}</span>` : ''}`; t.className = 'on';
  }
  click(a, i, e) {
    const s = a[i], c = this.cur, I = this.g.inv.s, arm = a === I && i === ARMOR, max = c && ITEMS[c.id].max; if (arm && c && !ITEMS[c.id].armor) return;
    if (e.shiftKey && s) { // быстрый перенос
      const move = (to, x, y) => { const m = ITEMS[s.id].max; for (let k = x; k < y && s.n; k++) if (to[k]?.id === s.id && m > 1) { const q = Math.min(s.n, m - to[k].n); to[k].n += q; s.n -= q; } for (let k = x; k < y && s.n; k++) if (!to[k]) { to[k] = { ...s }; s.n = 0; } if (!s.n) a[i] = null; };
      if (this.chest) { if (a === I) move(this.chest.items, 0, 24); else move(I, 0, BAG); } else if (ITEMS[s.id].armor && !arm && !I[ARMOR]) { I[ARMOR] = s; a[i] = null; } else if (arm || i < HOT) move(I, HOT, BAG); else move(I, 0, HOT);
    } else if (e.button === 2) {
      if (c && (!s || (s.id === c.id && s.n < max))) { if (s) s.n++; else a[i] = { ...c, n: 1 }; if (!--c.n) this.cur = null; } else if (!c && s) { const h = Math.ceil(s.n / 2); this.cur = { ...s, n: h }; s.n -= h; if (!s.n) a[i] = null; }
    } else if (c && s && c.id === s.id && max > 1) { const q = Math.min(c.n, max - s.n); s.n += q; c.n -= q; if (!c.n) this.cur = null; } else { a[i] = c; this.cur = s; }
    this.dirty = true; this.tip(); this.refresh();
  }
  closeInv() {
    if (this.cur) { const { id, n, d } = this.cur, g = this.g, left = g.inv.add(id, n, d); if (left) g.ents.drop(id, left, g.eyePos(), g.player.dir().multiplyScalar(4), d); this.cur = null; }
    this.open = null; this.win.className = ''; this.win.innerHTML = ''; this.curEl.innerHTML = ''; $('#tip').className = '';
  }
}
