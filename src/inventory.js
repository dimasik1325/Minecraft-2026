import { ITEMS, GROUPS } from './blocks.js';
export const HOT = 8, BAG = 32, ARMOR = 32;
export class Inventory {
  constructor(d) { this.s = Array.from({ length: 33 }, (_, i) => d?.[i] || null); this.sel = 0; this.on = () => {}; }
  get held() { return this.s[this.sel]; }
  add(id, n, d) { // возвращает остаток
    const max = ITEMS[id].max;
    if (max > 1) for (let i = 0; i < BAG && n > 0; i++) { const s = this.s[i]; if (s?.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
    for (let i = 0; i < BAG && n > 0; i++) if (!this.s[i]) { const k = Math.min(n, max); this.s[i] = { id, n: k }; if (ITEMS[id].dur) this.s[i].d = d ?? ITEMS[id].dur; n -= k; }
    this.on(); return n;
  }
  canAdd(id) { const m = ITEMS[id].max; return this.s.some((s, i) => i < BAG && (!s || (s.id === id && s.n < m))); }
  count(id) { const g = GROUPS[id]?.items || [id]; let n = 0; for (let i = 0; i < BAG; i++) if (this.s[i] && g.includes(this.s[i].id)) n += this.s[i].n; return n; }
  take(id, n) {
    const g = GROUPS[id]?.items || [id];
    for (const k of g) for (let i = BAG - 1; i >= 0 && n > 0; i--) { const s = this.s[i]; if (s?.id !== k) continue; const q = Math.min(n, s.n); s.n -= q; n -= q; if (!s.n) this.s[i] = null; }
    this.on(); return n;
  }
  can(r) { return Object.entries(r.ins).every(([k, n]) => this.count(k) >= n); }
  craft(r) {
    if (!this.can(r)) return false; const snap = this.s.map(s => s && { ...s }); for (const k in r.ins) this.take(k, r.ins[k]);
    if (this.add(r.out, r.n) > 0) { this.s = snap; this.on(); return false; } return true;
  }
  wear(i, k = 1) { const s = this.s[i]; if (!s?.d) return false; s.d -= k; const broke = s.d <= 0; if (broke) this.s[i] = null; this.on(); return broke; }
}
