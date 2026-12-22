// Все текстуры рисуются кодом: 32×32 на плитку.
import * as THREE from 'three';
import { TILES, BLOCKS, ITEMS } from './blocks.js';
import { rng } from './noise.js';
const S = 32, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function tile(name) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  let sd = 7; for (const ch of name) sd = sd * 31 + ch.charCodeAt(0) | 0; const r = rng(sd), R = n => r() * n | 0;
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect((x % S + S) % S, (y % S + S) % S, w, h); };
  const fill = (...cols) => { for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) px(x, y, cols[R(cols.length)], 2, 2); };
  const blobs = (n, cols, a, b) => { for (let i = 0; i < n; i++) { const w = a + R(b), x = R(S), y = R(S), col = cols[R(cols.length)]; px(x, y, col, w, 1 + R(2)); if (x + w > S) px(0, y, col, x + w - S, 1); } };
  const slate = () => { fill('#6b7492', '#6f7896', '#677090'); for (let y = 0; y < S; y += 5) { let o = y; for (let x = 0; x < S; x++) { if (r() < .18) o += R(3) - 1; o = Math.max(y - 1, Math.min(y + 2, o)); px(x, o, '#565e7c'); px(x, o + 1, '#828cab'); } } blobs(14, ['#7c86a6', '#5e6685'], 2, 5); };
  const facets = (cols, n) => { for (let i = 0; i < n; i++) { const x = 4 + R(22), y = 4 + R(22), s = 3 + R(3); [[0, -s], [s, 0], [0, s], [-s, 0]].forEach((p, k, a) => { const q = a[(k + 1) % 4]; g.fillStyle = cols[k % cols.length]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + p[0], y + p[1]); g.lineTo(x + q[0], y + q[1]); g.fill(); }); } };
  const turf = (a) => { fill(...a.slice(0, 3)); for (let i = 0; i < 70; i++) { const x = R(S), y = R(S); px(x, y, a[3], 1, 2); px(x + 1, y + 1, a[4]); } };
  const soil = () => { fill('#7a4b46', '#814f49', '#744641'); blobs(26, ['#935d54', '#633b38', '#8a564e'], 1, 3); };
  const side = a => { soil(); for (let x = 0; x < S; x += 2) { const d = 5 + R(8); px(x, 0, a[0], 2, d); px(x, 0, a[3], 2, 3); px(x, d - 2, a[4], 2, 2); } };
  const TQ = ['#2fae9f', '#33b5a5', '#2ba596', '#5fd6bd', '#1f8c85'], VQ = ['#6a5fc0', '#7166c9', '#6257b4', '#9a8dee', '#4b4296'], SN = ['#e6eefb', '#eef4ff', '#dde7f7', '#ffffff', '#b9c9e6'];
  const bark = (a, b, c1) => { g.fillStyle = a; g.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 4) for (let y = 0; y < S; y++) { const o = Math.round(Math.sin((y + x * 3) / S * Math.PI * 2) * 1.5); px(x + o, y, b, 1, 1); px(x + o + 1, y, c1); } };
  const rings = (a, b) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) * .5 + Math.hypot(x - 15.5, y - 15.5) * .5; px(x, y, d > 14 ? b : (d | 0) % 4 < 2 ? a : b); } };
  const leaves = a => { for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { if (r() < .13) continue; const q = a[R(a.length)]; px(x + 1, y, q, 2, 4); px(x, y + 1, q, 4, 2); px(x + 1, y + 1, a[0]); } };
  const bricks = (a, b, w, h) => { g.fillStyle = b; g.fillRect(0, 0, S, S); for (let y = 0, k = 0; y < S; y += h, k++) for (let x = -w; x < S; x += w) { const X = x + (k % 2 ? w / 2 : 0); g.fillStyle = a[R(a.length)]; g.fillRect(X + 1, y + 1, w - 1, h - 1); g.fillStyle = '#ffffff22'; g.fillRect(X + 1, y + 1, w - 1, 1); } };
  const plank = () => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x < 16 ? y + x : y + 31 - x, k = (u >> 3) & 3; px(x, y, u % 8 === 0 ? '#9c6128' : ['#dba04c', '#d1954a', '#e2ab58', '#cb8d3f'][k]); } blobs(10, ['#ecc07344'], 2, 3); };
  const metal = (a, b, c1) => { g.fillStyle = a; g.fillRect(0, 0, S, S); g.fillStyle = b; g.fillRect(2, 2, 28, 28); g.fillStyle = a; g.fillRect(6, 6, 20, 20); g.strokeStyle = c1; g.lineWidth = 2; for (let i = 8; i < 28; i += 6) { g.beginPath(); g.moveTo(6, i + 4); g.lineTo(i + 4, 6); g.stroke(); } };
  const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.fill(); };
  const T = {
    turf: () => turf(TQ), turfSide: () => side(TQ), vturf: () => turf(VQ), vturfSide: () => side(VQ), snow: () => turf(SN), snowSide: () => side(SN), soil, slate,
    slateTop() { fill('#737c9b', '#6b7492', '#7982a2'); blobs(24, ['#828cab', '#5e6685'], 3, 7); },
    sand() { fill('#f0b9a8', '#edb3a2', '#f3c0af'); for (let y = 3; y < S; y += 7) for (let x = 0; x < S; x++) px(x, y + Math.round(Math.sin(x / S * 6.283) * 2), '#dd9c8d'); },
    water() { fill('#2f86c9', '#3089cc', '#2e83c5'); for (let i = 0; i < 9; i++) px(R(24), R(S), '#6cc0ea', 4 + R(5), 1); },
    amber: () => bark('#c57d2d', '#a05e1d', '#e6a649'), amberTop: () => rings('#eec06b', '#c98a37'), vtrunk: () => bark('#57486f', '#423555', '#75638f'), vtrunkTop: () => rings('#a78fc4', '#6a5787'),
    coral: () => leaves(['#ff9d86', '#f3755f', '#e8634f', '#f58870']), violet: () => leaves(['#b79bf5', '#8a6cdb', '#7657c7', '#9b7fe6']),
    plank, rubble() { g.fillStyle = '#4e5672'; g.fillRect(0, 0, S, S); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 8 + (y % 2) * 4, w = 6 + R(2); for (const o of [0, -S]) { g.fillStyle = ['#77809f', '#6a7391', '#838cab'][(x + y * 2) % 3]; g.beginPath(); g.roundRect(X + 1 + o, y * 8 + 1, w, 6, 2); g.fill(); } } },
    heat() { slate(); facets(['#ffb14a', '#ff7a3c', '#c9401f', '#ff9340'], 5); }, copper() { slate(); facets(['#ffc08e', '#e58a55', '#a9552b', '#59b8a0'], 5); }, moon() { slate(); facets(['#ffffff', '#cfe4ff', '#8fb0e6', '#b6d0fa'], 5); },
    cluster() { poly('#2ec4b0', [6, 32], [4, 18], [8, 12], [12, 20], [12, 32]); poly('#6ff5e0', [12, 32], [11, 10], [16, 2], [21, 11], [20, 32]); poly('#c9fff5', [16, 32], [16, 2], [21, 11], [20, 32]); poly('#45dcc8', [20, 32], [21, 20], [26, 15], [29, 22], [27, 32]); },
    glass() { g.fillStyle = '#d9fbff'; g.fillRect(0, 0, S, 2); g.fillRect(0, 30, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(30, 0, 2, S); for (let i = 0; i < 9; i++) { px(6 + i, 14 - i, '#ffffff'); px(19 + (i >> 1), 26 - (i >> 1), '#ffffff'); } },
    lamp() { metal('#b8743a', '#8b5227', '#e6a649'); g.fillStyle = '#8ffbe9'; g.beginPath(); g.moveTo(16, 4); g.lineTo(28, 16); g.lineTo(16, 28); g.lineTo(4, 16); g.fill(); poly('#e8fffb', [16, 8], [24, 16], [16, 16]); poly('#4fe0cb', [16, 28], [4, 16], [16, 16]); },
    brick: () => bricks(['#717a99', '#69728f', '#7a83a3'], '#454c66', 16, 8), polish() { fill('#808aa9', '#7d87a6', '#838dac'); g.strokeStyle = '#5c6583'; g.strokeRect(.5, .5, 31, 31); g.strokeStyle = '#98a2c0'; g.strokeRect(2.5, 2.5, 27, 27); },
    core() { fill('#2a2140', '#1f1830', '#352a52'); facets(['#4b3a75', '#241b38', '#5d4a8c'], 4); }, bench() { plank(); g.strokeStyle = '#5b3513'; g.lineWidth = 2; g.strokeRect(2, 2, 28, 28); g.strokeStyle = '#2fae9f'; g.beginPath(); g.arc(16, 16, 8, 0, 7); g.moveTo(8, 16); g.lineTo(24, 16); g.moveTo(16, 8); g.lineTo(16, 24); g.stroke(); },
    benchSide() { plank(); px(0, 0, '#5b3513', S, 4); px(3, 4, '#7a4a1d', 4, 28); px(25, 4, '#7a4a1d', 4, 28); poly('#a9b3cf', [11, 10], [21, 10], [21, 14], [11, 14]); px(15, 14, '#5b3513', 3, 12); },
    forge() { T.brick(); g.fillStyle = '#23202f'; g.beginPath(); g.arc(16, 19, 10, Math.PI, 0); g.lineTo(26, 28); g.lineTo(6, 28); g.fill(); poly('#ff7a3c', [8, 28], [10, 20], [14, 24], [17, 14], [20, 23], [23, 19], [25, 28]); poly('#ffd36b', [12, 28], [14, 25], [17, 20], [20, 25], [21, 28]); },
    obe() { metal('#39406b', '#262b4d', '#4a5490'); poly('#2b7a80', [16, 6], [24, 16], [16, 26], [8, 16]); }, obeTop() { metal('#39406b', '#262b4d', '#4a5490'); }, obeLit() { metal('#d9a13f', '#ffdf8a', '#fff2c4'); poly('#ffffff', [16, 4], [27, 16], [16, 28], [5, 16]); poly('#8ffbe9', [16, 9], [22, 16], [16, 23], [10, 16]); },
    reed() { for (let i = 0; i < 9; i++) { const x = 3 + i * 3, h = 10 + R(15), b = R(7) - 3; g.strokeStyle = [TQ[0], TQ[3], TQ[4]][i % 3]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x, S - h * .6, x + b, S - h); g.stroke(); } },
    glower() { px(15, 14, '#1f8c85', 2, 18); poly('#33b5a5', [16, 28], [24, 20], [17, 23]); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.fillStyle = i % 2 ? '#ffe28a' : '#ffc65c'; g.beginPath(); g.arc(16 + Math.cos(a) * 5, 10 + Math.sin(a) * 5, 3.6, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 10, 3, 0, 7); g.fill(); },
    bush() { for (let i = 0; i < 22; i++) { g.fillStyle = [TQ[4], TQ[0], TQ[2]][i % 3]; g.beginPath(); g.arc(5 + R(22), 14 + R(16), 3 + R(3), 0, 7); g.fill(); } for (let i = 0; i < 8; i++) { g.fillStyle = '#ff4f7d'; g.beginPath(); g.arc(6 + R(20), 14 + R(14), 2.2, 0, 7); g.fill(); } },
    wick() { px(14, 13, '#a05e1d', 4, 19); px(15, 13, '#e6a649', 1, 19); px(12, 12, '#b8743a', 8, 2); poly('#ff7a3c', [11, 12], [16, 0], [21, 12]); poly('#ffe28a', [13, 12], [16, 5], [19, 12]); },
    moss() { fill('#f3ead6', '#ede2cb', '#f8f1e1'); for (let i = 0; i < 22; i++) { g.strokeStyle = '#d9caab'; g.beginPath(); g.arc(R(S), R(S), 2.5, 0, 4); g.stroke(); } },
    nest() { T.moss(); g.fillStyle = '#f3755f'; g.fillRect(3, 11, 26, 18); g.fillStyle = '#ff9d86'; for (let i = 0; i < 26; i += 6) g.fillRect(3 + i, 11, 3, 18); }, nestSide() { plank(); g.fillStyle = '#f3755f'; g.fillRect(0, 0, S, 12); g.fillStyle = '#f3ead6'; g.fillRect(0, 10, S, 3); },
    copperb: () => metal('#e58a55', '#b8653a', '#ffc08e'), moonb: () => metal('#cfe4ff', '#9dbbe8', '#ffffff'), gemb() { g.fillStyle = '#2ec4b0'; g.fillRect(0, 0, S, S); for (const [x, y] of [[0, 0], [16, 0], [0, 16], [16, 16]]) { poly('#6ff5e0', [x, y], [x + 16, y], [x + 8, y + 8]); poly('#c9fff5', [x, y], [x, y + 16], [x + 8, y + 8]); poly('#1fa594', [x + 16, y + 16], [x, y + 16], [x + 8, y + 8]); } },
  };
  if (!T[name]) throw Error('нет текстуры ' + name); T[name](); return c;
}
export const tiles = {}, tileIndex = {};
export function makeTextures(renderer) {
  const data = new Uint8Array(S * S * 4 * TILES.length);
  TILES.forEach((n, i) => {
    const c = tiles[n] = tile(n); tileIndex[n] = i; const d = c.getContext('2d').getImageData(0, 0, S, S).data;
    // цвет прозрачных пикселей = средний, чтобы на мип-уровнях не было тёмной каймы
    let a = [0, 0, 0], k = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 3] > 128) { a[0] += d[j]; a[1] += d[j + 1]; a[2] += d[j + 2]; k++; }
    for (let j = 0; j < d.length; j += 4) if (d[j + 3] < 128) { d[j] = a[0] / k; d[j + 1] = a[1] / k; d[j + 2] = a[2] / k; }
    for (let y = 0; y < S; y++) data.set(d.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), i * S * S * 4 + y * S * 4);
  });
  const t = new THREE.DataArrayTexture(data, S, S, TILES.length); t.format = THREE.RGBAFormat; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}
function drawItem(g, it) { // 64×64
  const P = (col, p) => { g.fillStyle = col; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); g.stroke(); };
  g.lineJoin = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#1b1630'; const c = it.c || '#e8a94a', dk = '#' + hex(c.length === 7 ? c : '#888888').map(v => (v * .68 | 0).toString(16).padStart(2, '0')).join('');
  const handle = () => P('#a8682a', [[10, 58], [5, 53], [43, 15], [48, 20]]);
  ({
    stick: () => P('#c98a37', [[14, 56], [8, 50], [48, 8], [56, 15]]),
    pick() { handle(); P(c, [[14, 13], [34, 6], [52, 11], [58, 29], [51, 49], [47, 30], [42, 21], [33, 17]]); P(dk, [[42, 21], [52, 11], [58, 29], [51, 49], [47, 30]]); },
    axe() { handle(); P(c, [[28, 20], [40, 5], [60, 22], [50, 38], [44, 28], [36, 24]]); P(dk, [[50, 14], [60, 22], [50, 38], [46, 27]]); },
    shovel() { handle(); P(c, [[36, 18], [46, 6], [58, 5], [58, 18], [46, 28]]); P(dk, [[41, 23], [58, 5], [58, 18], [46, 28]]); },
    blade() { P('#a8682a', [[8, 60], [4, 56], [18, 41], [23, 46]]); P('#e8a94a', [[12, 36], [17, 32], [32, 47], [28, 52]]); P(c, [[19, 36], [42, 12], [58, 5], [51, 22], [28, 45]]); P(dk, [[24, 41], [58, 5], [51, 22], [28, 45]]); },
    gem() { P(c, [[32, 6], [54, 24], [44, 54], [18, 52], [9, 26]]); P('#ffc27a', [[32, 6], [36, 30], [9, 26]]); P(dk, [[36, 30], [54, 24], [44, 54]]); },
    nugget() { P(c, [[12, 34], [22, 16], [42, 12], [55, 28], [50, 48], [26, 54]]); P(dk, [[34, 34], [55, 28], [50, 48], [26, 54]]); },
    shard() { P(c, [[32, 3], [46, 22], [40, 60], [24, 60], [17, 24]]); P('#d8fffa', [[32, 3], [32, 60], [24, 60], [17, 24]]); },
    berry() { for (const [x, y] of [[22, 40], [42, 42], [32, 24]]) { g.fillStyle = '#ff4f7d'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffb3c8'; g.beginPath(); g.arc(x - 4, y - 4, 3, 0, 7); g.fill(); } P('#2fae9f', [[32, 14], [44, 4], [48, 13]]); },
    meat() { P('#fff3df', [[42, 48], [47, 43], [59, 55], [54, 60]]); g.fillStyle = c; g.beginPath(); g.ellipse(28, 28, 23, 17, .78, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffffff55'; g.beginPath(); g.ellipse(22, 20, 9, 5, .78, 0, 7); g.fill(); },
    fluff() { g.fillStyle = c; for (const [x, y, r] of [[22, 36, 15], [42, 36, 15], [32, 24, 15]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fill(); } g.fillStyle = '#d9caab'; g.beginPath(); g.arc(30, 34, 5, 0, 7); g.fill(); },
    ingot() { P(c, [[6, 40], [20, 22], [58, 26], [46, 46]]); P(dk, [[6, 40], [46, 46], [44, 56], [8, 50]]); P(dk, [[46, 46], [58, 26], [57, 38], [44, 56]]); },
    pie() { P('#d79a4e', [[6, 32], [58, 32], [48, 54], [16, 54]]); g.fillStyle = '#ff4f7d'; g.beginPath(); g.ellipse(32, 30, 27, 11, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#ffd08a'; g.lineWidth = 4; g.beginPath(); g.moveTo(14, 26); g.lineTo(50, 34); g.moveTo(50, 26); g.lineTo(14, 34); g.stroke(); },
  })[it.icon]();
}
const icons = {};
export function iconCanvas(id) {
  if (icons[id]) return icons[id]; const c = icons[id] = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  if (id >= 100) { drawItem(g, ITEMS[id]); return c; }
  const b = BLOCKS[id]; g.imageSmoothingEnabled = false; if (b.cross) { g.drawImage(tiles[b.tex.side], 4, 4, 56, 56); return c; }
  const face = (t, m, sh) => { g.setTransform(...m); g.drawImage(tiles[t], 0, 0, 32, 32); if (sh) { g.fillStyle = `rgba(20,10,50,${sh})`; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, 32, 32); g.globalCompositeOperation = 'source-over'; } };
  const k = 27 / 32, q = 14 / 32, v = 30 / 32;
  face(b.tex.side, [k, q, 0, v, 5, 17], .32); face(b.tex.side, [k, -q, 0, v, 32, 31], .14); face(b.tex.top, [k, -q, k, q, 5, 17], 0); g.setTransform(1, 0, 0, 1, 0, 0); return c;
}
export function crackTexture() {
  const c = document.createElement('canvas'); c.width = 64 * 6; c.height = 64; const g = c.getContext('2d'), r = rng(42); g.lineWidth = 2; const L = [];
  for (let i = 0; i < 9; i++) { const p = [[32, 32]]; let a = i * .7 + r(), x = 32, y = 32; for (let k = 0; k < 5; k++) { a += r() - .5; x += Math.cos(a) * 8; y += Math.sin(a) * 8; p.push([x, y]); } L.push(p); }
  for (let f = 0; f < 6; f++) { g.save(); g.beginPath(); g.rect(f * 64, 0, 64, 64); g.clip(); g.translate(f * 64, 0); g.strokeStyle = '#160f28cc'; L.slice(0, 4 + f).forEach(p => { g.beginPath(); p.slice(0, 2 + f).forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.repeat.set(1 / 6, 1); return t;
}
