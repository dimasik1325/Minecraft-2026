// Процедурные «живописные» текстуры 64x64 — рисуются кодом при запуске.
import * as THREE from 'three';
import { TILE_NAMES } from './blocks.js';
import { hash2, rng } from './noise.js';
export const TS = 64;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 255]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 255];
const sm = t => t * t * (3 - 2 * t), st = (a, b, x) => sm(Math.max(0, Math.min(1, (x - a) / (b - a))));
const vn = (x, y, p, s) => { // периодический шум: p ячеек на тайл
  const fx = x / TS * p, fy = y / TS * p, X = Math.floor(fx), Y = Math.floor(fy), u = sm(fx - X), v = sm(fy - Y), h = (a, b) => hash2(((a % p) + p) % p, ((b % p) + p) % p, s);
  return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - v) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * v;
};
const fb = (x, y, p, s) => vn(x, y, p, s) * .55 + vn(x, y, p * 2, s + 1) * .3 + vn(x, y, p * 4, s + 2) * .15;
const vo = (x, y, p, s, sy = 1) => { // периодический Вороной
  const q = Math.max(1, Math.round(p * sy)), fx = x / TS * p, fy = y / TS * q, X = Math.floor(fx), Y = Math.floor(fy); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const a = ((X + i) % p + p) % p, b = ((Y + j) % q + q) % q, px = X + i + .15 + hash2(a, b, s) * .7 - fx, py = Y + j + .15 + hash2(a, b, s + 1) * .7 - fy, d = Math.hypot(px, py);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(a, b, s + 2); } else if (d < d2) d2 = d;
  }
  return { d1, d2, e: d2 - d1, id };
};
const bevel = (x, y, c, k = .16, w = 3) => { const t = Math.min(x, y), b = Math.min(63 - x, 63 - y); return t < w && t <= b ? mul(c, 1 + k * (1 - t / w)) : b < w ? mul(c, 1 - k * 1.2 * (1 - b / w)) : c; };
const ramp = (cs, t) => { const h = cs.map(hex), k = Math.max(0, Math.min(.999, t)) * (h.length - 1), i = Math.floor(k); return mix(h[i], h[i + 1], k - i); };

// мазки кистью с переходом через край тайла: листва и мох
const dabs = (cs, s, n, w, h, spread = 6.3, base = 0) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = TS; const g = cv.getContext('2d', { willReadFrequently: true }), r = rng(s * 7919); g.fillStyle = cs[0]; g.fillRect(0, 0, TS, TS);
  for (let i = 0; i < n; i++) {
    const k = i / n, x = r() * TS, y = r() * TS, a = base + (r() - .5) * spread, c = hex(cs[Math.min(cs.length - 1, Math.floor(k * cs.length * .8 + r() * 1.1))]), q = .88 + r() * .2, sw = w * (.7 + r() * .6), sh = h * (.7 + r() * .6);
    for (const dx of [-TS, 0, TS]) for (const dy of [-TS, 0, TS]) { if (x + dx < -14 || y + dy < -14 || x + dx > TS + 14 || y + dy > TS + 14) continue; g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.fillStyle = 'rgba(20,10,50,.20)'; leaf(g, .8, 1.4, sw, sh); g.fillStyle = `rgb(${c.slice(0, 3).map(v => Math.min(255, v * q) | 0)})`; leaf(g, 0, 0, sw, sh); g.restore(); }
  }
  const d = g.getImageData(0, 0, TS, TS).data; return (x, y) => { const i = ((x & 63) + (y & 63) * TS) * 4; return [d[i], d[i + 1], d[i + 2], 255]; };
};
const leaf = (g, x, y, w, h) => { g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + w, y, x, y + h); g.quadraticCurveTo(x - w, y, x, y - h); g.fill(); };
const moss = (cs, s) => dabs(cs, s, 520, 3.4, 6, 1.5);
const soil = (x, y) => { const v = vo(x + fb(x, y, 6, 33) * 7, y, 7, 31); const c = ramp(['#4a3350', '#6d4a5e', '#8b6169'], fb(x, y, 5, 30) * .7 + v.id * .35 - .02); return v.d1 < .2 && v.id > .84 ? mul(hex('#a5848c'), .95) : mul(c, .95 + .07 * st(0, .22, v.e)); };
const stone = (cs, p, s, sy = .7) => (x, y) => { const v = vo(x + fb(x, y, 4, s + 9) * 5, y, p, s, sy), c = ramp(cs, v.id * .55 + fb(x, y, 5, s + 3) * .5); return mul(c, .68 + .36 * st(0, .16, v.e) + .1 * (.5 - v.d1)); };
const slate = stone(['#4b4470', '#625a8c', '#7d74a6', '#958cb9'], 4, 40, 1.5);
const side = (topf, s, depth = 17) => (x, y) => { const d = depth + (vn(x, 0, 9, s) - .5) * 17 + (vn(x, 0, 24, s + 1) - .5) * 9; return y < d ? mul(topf(x, y), y > d - 3 ? .72 : 1) : mul(soil(x, y), y < d + 4 ? .75 : 1); };
const bark = (cs, s) => (x, y) => { const w = x + (vn(x, y, 4, s) - .5) * 9, v = vn(w, y * .25, 14, s + 1), b = vn(x * .3, y, 11, s + 2); return mul(ramp(cs, v * .75 + fb(x, y, 4, s + 3) * .3), b > .77 ? .6 : 1); };
const rings = (cs, rim) => (x, y) => { const m = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)), d = Math.hypot(x - 31.5, y - 31.5) * .6 + m * .4 + fb(x, y, 4, 8) * 4; return m > 26 ? mul(hex(rim), .8 + .3 * vn(x, y, 12, 5)) : ramp(cs, .5 + .5 * Math.sin(d * .95)); };
const planks = (cs, s) => (x, y) => { const r = Math.floor(y / 16), yy = y % 16, off = r % 2 ? 40 : 14, sx = (x + 64 - off) % 64, g = vn(x * .5, y * 2, 10, s + r) * .6 + fb(x, y, 6, s) * .4; let k = yy < 2 ? 1.14 : yy > 13 ? .62 : 1; if (sx < 1.5) k = .6; if (sx > 3 && sx < 6 && (yy === 5 || yy === 10)) k = .55; return mul(ramp(cs, g + hash2(r, 0, s) * .2 - .1), k); };
const bricks = (cs, mortar, bw, bh, s) => (x, y) => { const r = Math.floor(y / bh), xx = (x + (r % 2) * bw / 2) % bw, yy = y % bh, id = hash2(Math.floor((x + (r % 2) * bw / 2) / bw) % (64 / bw), r, s), e = Math.min(xx, yy, bw - 1 - xx, bh - 1 - yy); if (e < 1.4) return mul(hex(mortar), .85 + .2 * vn(x, y, 16, s)); return mul(ramp(cs, id * .5 + fb(x, y, 7, s) * .5), xx < 4 || yy < 4 ? 1.12 : xx > bw - 5 || yy > bh - 5 ? .82 : 1); };
const ore = (cols, s, glow) => (x, y) => { const v = vo(x, y, 5, s); if (v.id > .42 && v.d1 < .36) { const f = st(.36, .05, v.d1), k = vo(x, y, 12, s + 7); return mul(ramp(cols, k.id * .7 + f * .4), v.d1 > .3 ? .6 : (glow ? 1.1 : 1)); } return mul(slate(x, y), v.id > .42 && v.d1 < .44 ? .7 : 1); };
const metal = cs => (x, y) => bevel(x, y, mul(ramp(cs, .35 + .35 * Math.sin((x + y) * .07) + fb(x, y, 5, 70) * .4), Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)) > 23 && Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)) < 25 ? .72 : 1), .3, 5);
const felt = c => (x, y) => { const v = vo(x, y, 8, 90); return mul(hex(c), .8 + .22 * vn(x, y, 20, 91) + .16 * (1 - v.d1)); };
const rune = (x, y) => { const c = stone(['#3c5a66', '#4d7079', '#6b8d90'], 3, 55, 1)(x, y); return bevel(x, y, c, .22, 4); };
const clear = [0, 0, 0, 0];
const F = {
  _solid: () => [255, 255, 255, 255],
  turf_top: moss(['#1c6a6a', '#279084', '#43b596', '#86dba9'], 10), turf_side: side(moss(['#1c6a6a', '#279084', '#43b596', '#86dba9'], 10), 12), soil,
  slate, rubble: (x, y) => { const v = vo(x, y, 5, 44); return mul(ramp(['#504976', '#7a72a2', '#a49bc4'], v.id * .8 + fb(x, y, 6, 45) * .25), .45 + .7 * st(.02, .3, v.e)); },
  sand: (x, y) => mul(ramp(['#e0a59a', '#efbfae', '#fbd9c4'], fb(x, y, 4, 50) * .6 + .3 * (.5 + .5 * Math.sin(y * .59 + vn(x, y, 3, 51) * 7))), .94 + .1 * vn(x, y, 32, 52)),
  sandstone: (x, y) => mul(ramp(['#b9716f', '#d59488', '#edb8a2'], .5 + .4 * Math.sin(y * .39 + vn(x, y, 3, 53) * 2.4) + (fb(x, y, 6, 54) - .5) * .5), y % 32 < 1.5 ? .72 : 1),
  sandstone_top: (x, y) => bevel(x, y, ramp(['#d59488', '#edb8a2', '#f6cbb3'], fb(x, y, 5, 56)), .14),
  snow: (x, y) => ramp(['#c3d3f2', '#e6eefc', '#ffffff'], fb(x, y, 4, 60) * 1.2 - .1), snow_side: side((x, y) => ramp(['#c3d3f2', '#e6eefc', '#ffffff'], fb(x, y, 4, 60) * 1.2), 61),
  ice: (x, y) => { const v = vo(x, y, 3, 63); return [...mul(ramp(['#8fc4ee', '#b5def7', '#e6f8ff'], fb(x, y, 4, 62) + (v.e < .05 ? .5 : 0)).slice(0, 3), 1).slice(0, 3), 255]; },
  clay: (x, y) => mul(ramp(['#8f7fa0', '#a898b4', '#c0b2c8'], fb(x, y, 3, 65)), .95 + .08 * Math.sin(y * .4 + vn(x, y, 3, 66) * 5)),
  amberlog: bark(['#b9a79c', '#ddd0c2', '#f6eee2', '#fffaf0'], 100), amberlog_top: rings(['#d79c62', '#f1c386'], '#d8cbbd'),
  pinelog: bark(['#2b2a4a', '#3f3d66', '#5b5686'], 104), pinelog_top: rings(['#6f7fb8', '#93a5d6'], '#3f3d66'),
  amberleaf: dabs(['#7d2a35', '#b8432f', '#dd6630', '#ee8a3c', '#f7b155'], 110, 330, 7, 6.5),
  pineleaf: dabs(['#1a3265', '#28508c', '#3b77b4', '#5fa2d2', '#9bd0ec'], 113, 420, 3.4, 8, 2.6),
  amberplank: planks(['#b86f3c', '#dc9a58', '#f2be7c'], 120), pineplank: planks(['#4a5a96', '#6a7fba', '#91a7d8'], 124),
  mycel_top: moss(['#5b3a86', '#8450ac', '#b173cb', '#e3a6e6'], 130), mycel_side: side(moss(['#5b3a86', '#8450ac', '#b173cb', '#e3a6e6'], 130), 132),
  stem: bark(['#a9a3c9', '#cbc6e2', '#ece8f7'], 134),
  cap: (x, y) => { const v = vo(x, y, 4, 136); return v.id > .4 && v.d1 < .3 ? mix(hex('#fff3b8'), hex('#ffc46a'), v.d1 / .3) : mul(ramp(['#c93f7e', '#ec5f92', '#ff8fa9'], fb(x, y, 4, 137)), .95); },
  ore_coal: ore(['#17151f', '#2c2938', '#575267'], 140), ore_copper: ore(['#a84a2c', '#e8874c', '#ffc28c'], 142), ore_iron: ore(['#9a8f97', '#d5cdd0', '#fff8f1'], 144),
  ore_lunite: ore(['#5b78e6', '#9fb6ff', '#eef3ff'], 146, 1), ore_iskrit: ore(['#ff7a1f', '#ffb52f', '#fff0a6'], 148, 1),
  rootstone: stone(['#15122a', '#251f45', '#3e3069'], 5, 150, 1),
  magma: (x, y) => { const v = vo(x, y, 4, 152); return mix(hex('#fff09a'), ramp(['#e0452a', '#ff7a2e'], v.id), st(.0, .22, v.e)); },
  water: (x, y) => ramp(['#2f7fb5', '#4aa9cc'], fb(x, y, 4, 154)),
  coralstem: (x, y) => { const g = Math.abs(((x + 4) % 16) - 8) / 8; const c = ramp(['#e0526e', '#ff8a83'], g); return (x + 4) % 16 < 2 && y % 8 < 2 ? [255, 240, 220, 255] : mul(c, .75 + .3 * g); }, coralstem_top: rings(['#e0526e', '#ffb0a0'], '#e0526e'),
  workbench_top: (x, y) => { const m = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)); if (m > 27) return bevel(x, y, hex('#7a4a3c'), .2); return mul(planks(['#4b9c95', '#62b8a8', '#86d3bd'], 160)(x, y), (x % 13 < 1 || y % 13 < 1) ? .84 : 1); },
  workbench: (x, y) => { const c = planks(['#a5623a', '#cd8a50', '#e6ad70'], 162)(x, y); if (y < 11) return bevel(x, y, hex('#7a4a3c'), .2); if (x > 14 && x < 19 && y > 18 && y < 52) return hex('#6d4a5e').concat(255); if (x > 9 && x < 25 && y > 16 && y < 26) return mul([201, 210, 220], y < 19 ? 1.1 : .85); if (x > 36 && x < 52 && y > 18 && y < 50) { const k = (x - 36) / 16; return y > 18 + k * 26 ? mul([201, 210, 220], .9) : c; } return c; },
  furnace: (x, y) => { const c = bricks(['#5b5383', '#7d74a6', '#958cb9'], '#38325a', 32, 16, 164)(x, y), d = Math.hypot((x - 31.5) / 18, (y - 40) / 14); if (d < 1 && y < 54) return d > .84 ? [40, 32, 60, 255] : mix(hex('#fff09a'), hex('#e8502a'), d * .8 + vn(x, y, 8, 165) * .4); return c; },
  furnace_top: bricks(['#5b5383', '#7d74a6', '#958cb9'], '#38325a', 32, 16, 164),
  chest: (x, y) => { const c = planks(['#8a4a58', '#a9606a', '#c87f7c'], 168)(x, y); if (y > 21 && y < 25) return mul([60, 34, 56], 1); if (Math.abs(x - 31.5) < 6 && y > 15 && y < 34) return Math.abs(x - 31.5) < 2 && y > 22 && y < 29 ? [60, 40, 40, 255] : mul([255, 196, 92], y < 19 ? 1.05 : .85); return x < 5 || x > 58 ? mul([224, 160, 84], .9) : c; },
  chest_top: (x, y) => x < 5 || x > 58 ? mul([224, 160, 84], .95) : bevel(x, y, planks(['#8a4a58', '#a9606a', '#c87f7c'], 169)(x, y), .2),
  torch: (x, y) => y < 34 ? mix(hex('#fff6c4'), hex('#ff9a3c'), y / 34) : bark(['#6b4356', '#9a6a68'], 172)(x, y), torch_top: () => [255, 246, 196, 255],
  glass: (x, y) => { const m = Math.min(x, y, 63 - x, 63 - y); if (m < 3) return mul([190, 232, 240], m < 1 ? .85 : 1); const d = x - y; return (d > 12 && d < 16 || d > 20 && d < 22) && m > 7 && x + y < 90 ? [235, 252, 255, 255] : clear; },
  brick: bricks(['#a8506a', '#c86f78', '#dd9088'], '#d9c3c6', 32, 16, 176), slatebrick: bricks(['#5b5383', '#766da0', '#928ab8'], '#3a3460', 64, 32, 178),
  door: (x, y) => { const m = Math.min(x, y, 63 - x, 63 - y); const c = planks(['#a5623a', '#cd8a50', '#e6ad70'], 180)(y, x); if (m < 6) return mul(hex('#7a4a3c'), m < 2 ? 1.2 : .95); if (x > 48 && x < 54 && y > 26 && y < 38) return [255, 205, 110, 255]; if (Math.abs(x - 28) + Math.abs(y - 32) < 13) return mul([125, 220, 215], Math.abs(x - 28) + Math.abs(y - 32) < 10 ? 1 : .6); return c; },
  bedroll_top: (x, y) => y < 18 ? mul([250, 240, 226], .85 + .2 * fb(x, y, 5, 182)) : mul(hex((Math.floor((x + y) / 11) % 2) ? '#3fa79a' : '#2f877f'), .85 + .25 * vn(x, y, 16, 183)), bedroll: (x, y) => mul(hex('#2f877f'), .75 + .3 * vn(x, y, 14, 184)),
  lantern: (x, y) => { const m = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)); if (m > 26 || (Math.abs(x - 31.5) < 2.5 || Math.abs(y - 31.5) < 2.5) && m > 14) return bevel(x, y, hex('#5a3f6e'), .3); const d = Math.abs(x - 31.5) + Math.abs(y - 31.5); return mix(hex('#fffbe0'), hex('#ff9f35'), d / 50); },
  copperblock: metal(['#a84a2c', '#e8874c', '#ffc28c']), ironblock: metal(['#a3a9b8', '#cfd6df', '#f7fafc']), luniteblock: metal(['#5b78e6', '#9fb6ff', '#eef3ff']), iskritblock: metal(['#ff8a1f', '#ffbd45', '#fff0a6']),
  beacon: (x, y) => { const c = rune(x, y), d = Math.abs(x - 31.5) * 1.3 + Math.abs(y - 31.5); return d < 24 ? mix(hex('#fffbe0'), hex('#ff8f2f'), d / 24) : d < 28 ? [30, 40, 60, 255] : c; }, beacon_top: (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); return d < 18 ? mix(hex('#ffffff'), hex('#ffa83c'), d / 18) : Math.abs(d - 24) < 2 ? [120, 240, 230, 255] : rune(x, y); },
  runestone: rune, runeglyph: (x, y) => { const c = rune(x, y), a = Math.abs(x - 31.5), d = Math.hypot(x - 31.5, y - 26); const on = Math.abs(d - 11) < 1.8 || (a < 1.6 && y > 36 && y < 54) || (Math.abs(a - (y - 42)) < 2 && y > 42 && y < 52) || d < 3; return on ? [130, 250, 232, 255] : c; },
  ladder: (x, y) => (x > 8 && x < 16) || (x > 47 && x < 55) || (y % 21 > 6 && y % 21 < 13 && x > 8 && x < 55) ? mul(hex('#d99a58'), .8 + .3 * vn(x, y, 12, 190)) : clear,
  fluffwhite: felt('#f7efe6'), fluffember: felt('#f28a4e'), fluffteal: felt('#46b8a4'), fluffdusk: felt('#9a78cf'),
};
// растения и кристаллы — рисунок на canvas с прозрачностью
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const dot = (g, c, x, y, r, r2 = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r2, 0, 0, 7); g.fill(); };
const blade = (g, c, x, lean, h, w) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - w, 64); g.quadraticCurveTo(x - w * .4, 64 - h * .6, x + lean, 64 - h); g.quadraticCurveTo(x + w, 64 - h * .5, x + w, 64); g.fill(); };
const leafy = (g, cs, s, n, h) => { const r = rng(s); for (let i = 0; i < n; i++) blade(g, cs[i % cs.length], 6 + r() * 52, (r() - .5) * 26, h * (.5 + r() * .5), 2 + r() * 2.4); };
const gem = (g, x, w, h, lean, c) => { const t = 64 - h; poly(g, c[1], [x - w, 64], [x - w + lean * .7, t + w * 1.6], [x + lean, t], [x + lean, 64]); poly(g, c[0], [x + lean, 64], [x + lean, t], [x + w + lean * .7, t + w * 1.6], [x + w, 64]); poly(g, c[2], [x - w * .55, 60], [x - w * .4 + lean * .7, t + w * 1.8], [x - w * .05 + lean, t + w], [x - w * .1, 60]); };
const sprout = (g, trunk, cs, s) => { g.fillStyle = trunk; g.fillRect(30, 34, 4, 30); const r = rng(s); for (let i = 0; i < 22; i++) dot(g, cs[i % 3], 32 + (r() - .5) * 34, 26 + (r() - .5) * 30, 4 + r() * 3.5); };
const D = {
  blades: g => leafy(g, ['#1f7f77', '#36a68d', '#6fd1a2'], 3, 17, 50),
  emberbell: g => { leafy(g, ['#1f7f77', '#36a68d'], 5, 6, 24); for (const [x, y, s] of [[20, 26, 1], [42, 16, 1.25], [36, 38, .85]]) { g.strokeStyle = '#2b8f7f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(32, 64); g.quadraticCurveTo(x, 50, x, y); g.stroke(); poly(g, '#ff6b3d', [x - 9 * s, y + 9 * s], [x - 6 * s, y - 7 * s], [x + 6 * s, y - 7 * s], [x + 9 * s, y + 9 * s], [x + 3 * s, y + 5 * s], [x, y + 11 * s], [x - 3 * s, y + 5 * s]); dot(g, '#ffd27a', x, y - 2, 3 * s); } },
  duskbell: g => { leafy(g, ['#2a5f8f', '#3f8fae'], 7, 6, 26); for (const [x, y] of [[22, 20], [40, 12], [44, 34]]) { g.strokeStyle = '#3f8fae'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(32, 64); g.quadraticCurveTo(x, 48, x, y); g.stroke(); for (let i = 0; i < 5; i++) dot(g, i % 2 ? '#8d6be0' : '#b89cff', x + Math.cos(i * 1.257) * 6, y + Math.sin(i * 1.257) * 6, 5); dot(g, '#fff0b8', x, y, 3.2); } },
  glowcap: g => { for (const [x, y, w] of [[24, 30, 15], [46, 44, 10]]) { g.fillStyle = '#ddd6f0'; g.fillRect(x - 3, y, 6, 64 - y); g.fillStyle = '#ff7fa4'; g.beginPath(); g.ellipse(x, y, w, w * .85, 0, Math.PI, 0); g.fill(); dot(g, '#fff0ad', x - w * .4, y - w * .35, w * .17); dot(g, '#fff0ad', x + w * .25, y - w * .5, w * .15); dot(g, '#ffd6a0', x, y, w, 2.5); } },
  crystal_cyan: g => { const c = ['#25b5d6', '#6fe8f2', '#e2ffff']; gem(g, 14, 6, 30, -6, c); gem(g, 50, 6, 26, 6, c); gem(g, 40, 7, 42, 4, c); gem(g, 28, 9, 58, -1, c); },
  crystal_amber: g => { const c = ['#f0802a', '#ffbf4f', '#fff6c9']; gem(g, 50, 6, 32, 6, c); gem(g, 15, 6, 24, -5, c); gem(g, 22, 7, 44, -3, c); gem(g, 36, 9, 56, 2, c); },
  bush: g => bushy(g, true), bush0: g => { leafy(g, ['#2e8b63', '#59b877'], 12, 9, 26); },
  ambersprout: g => sprout(g, '#efe5d8', ['#dd6b3e', '#f59a4a', '#ffcf73'], 21), pinesprout: g => sprout(g, '#4a466f', ['#2f5c9c', '#4c8cc4', '#8cc6e6'], 23),
};
function bushy(g, ber) { const r = rng(9); for (let i = 0; i < 34; i++) dot(g, ['#1f6f5c', '#2e8b63', '#59b877'][i % 3], 32 + (r() - .5) * 46, 42 + (r() - .5) * 34, 5 + r() * 4); if (ber) for (let i = 0; i < 9; i++) { const x = 12 + r() * 40, y = 28 + r() * 28; dot(g, '#8f1f58', x, y, 4.4); dot(g, '#ff5d8f', x - 1, y - 1, 3); } }

export const TILE_CANVAS = {};
export function buildTiles() {
  const n = TILE_NAMES.length, data = new Uint8Array(TS * TS * 4 * n);
  TILE_NAMES.forEach((name, l) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = TS; const g = cv.getContext('2d', { willReadFrequently: true });
    if (D[name]) D[name](g);
    else {
      const im = g.createImageData(TS, TS), f = F[name]; if (!f) throw new Error('нет текстуры ' + name);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const c = f(x, y), i = (x + y * TS) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = c[3] ?? 255; }
      g.putImageData(im, 0, 0);
    }
    TILE_CANVAS[name] = cv;
    const src = g.getImageData(0, 0, TS, TS).data;
    if (D[name]) { let r = 0, gg = 0, b = 0, k = 0; for (let i = 0; i < src.length; i += 4) if (src[i + 3] > 128) { r += src[i]; gg += src[i + 1]; b += src[i + 2]; k++; } for (let i = 0; i < src.length; i += 4) if (src[i + 3] < 128) { src[i] = r / k; src[i + 1] = gg / k; src[i + 2] = b / k; } }
    for (let y = 0; y < TS; y++) data.set(src.subarray(y * TS * 4, (y + 1) * TS * 4), (l * TS + (TS - 1 - y)) * TS * 4);
  });
  const t = new THREE.DataArrayTexture(data, TS, TS, n);
  t.format = THREE.RGBAFormat; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
export function crackCanvas(stage) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = rng(77); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { let x = 32, y = 32, a = i * .7 + r() * .4; const len = Math.max(0, (stage + 1) / 6 * 1.2 - r() * .25); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (r() - .5) * 1.1; const q = 8 * len; x += Math.cos(a) * q; y += Math.sin(a) * q; g.lineTo(x, y); } g.strokeStyle = 'rgba(20,10,40,.85)'; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = 'rgba(255,235,190,.35)'; g.lineWidth = .9; g.stroke(); }
  return cv;
}
