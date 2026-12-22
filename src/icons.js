// Иконки предметов: блоки в изометрии, остальное — вектор на canvas.
import { ITEMS, BLOCKS, KIND } from './blocks.js';
import { TILE_CANVAS } from './textures.js';
const cache = {}, urls = {};
const P = (g, c, pts, st) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); if (st) { g.strokeStyle = st; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); } };
const E = (g, c, x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = c; g.fill(); };
const sh = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const OUT = '#2a1c3f';
const lump = (g, a, b, c) => { P(g, b, [[12, 38], [18, 20], [34, 12], [50, 20], [54, 40], [40, 52], [20, 50]], OUT); P(g, a, [[18, 22], [34, 14], [36, 30], [22, 36]]); P(g, c, [[36, 30], [50, 22], [52, 39], [40, 49]]); };
const ingot = (g, c) => { P(g, sh(c, .78), [[6, 40], [40, 50], [40, 36], [12, 26]], OUT); P(g, sh(c, .6), [[40, 50], [58, 34], [52, 24], [40, 36]], OUT); P(g, sh(c, 1.12), [[12, 26], [40, 36], [52, 24], [26, 15]], OUT); };
const vest = (g, c) => { P(g, c, [[14, 12], [24, 9], [32, 18], [40, 9], [50, 12], [56, 26], [47, 30], [46, 54], [18, 54], [17, 30], [8, 26]], OUT); P(g, sh(c, .75), [[32, 18], [32, 54], [18, 54], [17, 30]]); P(g, '#fff4d2', [[32, 26], [37, 33], [32, 40], [27, 33]], OUT); };
const handle = (g, x0, y0, x1, y1) => { g.lineCap = 'round'; g.strokeStyle = OUT; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#9a6a68'; g.lineWidth = 5; g.stroke(); };
const TOOL = {
  pick(g, c) { handle(g, 12, 54, 40, 22); P(g, c, [[14, 14], [32, 8], [52, 14], [58, 34], [54, 48], [48, 32], [38, 22], [26, 18]], OUT); P(g, sh(c, 1.25), [[18, 14], [32, 10], [44, 14], [36, 17]]); },
  axe(g, c) { handle(g, 12, 56, 44, 14); P(g, c, [[34, 8], [44, 22], [54, 40], [38, 42], [22, 30], [30, 20]], OUT); P(g, sh(c, 1.25), [[22, 30], [38, 42], [54, 40], [40, 37], [28, 27]]); },
  shovel(g, c) { handle(g, 10, 56, 40, 24); P(g, c, [[34, 18], [48, 6], [58, 10], [58, 24], [46, 34], [38, 30]], OUT); P(g, sh(c, 1.25), [[38, 20], [49, 9], [54, 12], [42, 25]]); },
  blade(g, c) { handle(g, 9, 56, 18, 46); P(g, c, [[18, 38], [44, 8], [57, 6], [54, 20], [26, 46]], OUT); P(g, sh(c, 1.28), [[22, 40], [46, 11], [56, 7], [26, 42]]); P(g, '#5a3f6e', [[12, 34], [18, 30], [34, 48], [29, 53]], OUT); },
};
const DRAW = {
  stick: g => handle(g, 14, 52, 50, 12), coal: g => lump(g, '#5b5670', '#2c2938', '#1b1824'), rawcopper: g => lump(g, '#ffb27a', '#e07d44', '#a84a2c'), rawiron: g => lump(g, '#fff8f1', '#cbc2c8', '#988d97'), rawlunite: g => lump(g, '#eef3ff', '#9fb6ff', '#5b78e6'),
  copper: g => ingot(g, '#e8874c'), iron: g => ingot(g, '#cfd6df'), lunite: g => ingot(g, '#9fb6ff'),
  iskrit: g => { P(g, '#ffbd45', [[32, 4], [48, 24], [42, 52], [32, 60], [22, 52], [16, 24]], OUT); P(g, '#fff3b0', [[32, 6], [32, 58], [23, 51], [18, 25]]); P(g, '#ff8a1f', [[32, 30], [47, 25], [41, 51], [32, 58]]); },
  spark: g => { E(g, 'rgba(255,190,80,.3)', 32, 32, 27); P(g, '#ffc64f', [[32, 6], [38, 26], [58, 32], [38, 38], [32, 58], [26, 38], [6, 32], [26, 26]], OUT); E(g, '#fffbe0', 32, 32, 7); },
  fluff: g => { for (const [x, y, r] of [[22, 38, 13], [42, 38, 13], [32, 25, 14], [32, 40, 13]]) E(g, OUT, x, y, r + 2); for (const [x, y, r] of [[22, 38, 13], [42, 38, 13], [32, 40, 13], [32, 25, 14]]) E(g, '#f7efe6', x, y, r); E(g, '#fff', 28, 21, 6); },
  slime: g => { P(g, '#58c9a0', [[32, 8], [46, 28], [50, 44], [40, 55], [24, 55], [14, 44], [18, 28]], OUT); E(g, '#c9ffe4', 26, 36, 5, 8, .3); },
  mist: g => { E(g, OUT, 32, 30, 20); E(g, '#7d63d6', 32, 30, 18); E(g, '#c3aeff', 27, 24, 8); for (const x of [20, 32, 44]) P(g, '#a48bf0', [[x - 4, 44], [x + 4, 44], [x, 60]], OUT); },
  shell: g => { P(g, '#6b8d90', [[8, 44], [20, 16], [40, 10], [56, 26], [50, 50], [28, 54]], OUT); P(g, '#a8cdc8', [[14, 40], [22, 19], [38, 14], [30, 34]]); },
  berry: g => { for (const [x, y] of [[20, 40], [42, 42], [32, 26]]) { E(g, OUT, x, y, 13); E(g, '#d8346f', x, y, 11); E(g, '#ff9dbb', x - 4, y - 4, 3.5); } P(g, '#59b877', [[32, 16], [44, 4], [48, 14]], OUT); },
  meat: g => { P(g, '#f0839a', [[8, 36], [18, 18], [40, 12], [56, 24], [54, 42], [36, 52], [16, 50]], OUT); P(g, '#ffd1d6', [[16, 36], [24, 24], [36, 22], [30, 36]]); E(g, '#fff4e8', 44, 34, 6); },
  roast: g => { P(g, '#b0603a', [[8, 36], [18, 18], [40, 12], [56, 24], [54, 42], [36, 52], [16, 50]], OUT); P(g, '#e09a58', [[16, 36], [24, 24], [36, 22], [30, 36]]); g.strokeStyle = '#6e3526'; g.lineWidth = 3; for (const o of [0, 9, 18]) { g.beginPath(); g.moveTo(22 + o, 46); g.lineTo(32 + o, 22); g.stroke(); } },
  soup: g => { P(g, '#8a5a48', [[8, 30], [56, 30], [48, 54], [16, 54]], OUT); E(g, OUT, 32, 30, 25, 10); E(g, '#ffb4a0', 32, 30, 22, 7.5); E(g, '#ff7fa4', 25, 29, 6, 3); E(g, '#fff0ad', 40, 31, 4, 2); },
  pie: g => { P(g, '#d9934e', [[8, 34], [56, 34], [48, 52], [16, 52]], OUT); E(g, OUT, 32, 32, 26, 13); E(g, '#f2be7c', 32, 31, 24, 11); for (const [x, y] of [[22, 30], [34, 26], [42, 33], [30, 35]]) E(g, '#c22f66', x, y, 4, 3); },
  bucket: g => { P(g, '#aab4c2', [[12, 22], [52, 22], [46, 56], [18, 56]], OUT); E(g, OUT, 32, 22, 21, 8); E(g, '#5f6a7d', 32, 22, 18, 6); },
  waterbucket: g => { DRAW.bucket(g); E(g, '#4aa9cc', 32, 22, 18, 6); E(g, '#c8f1ff', 26, 21, 6, 2); },
  sparkbow: g => { handle(g, 14, 56, 26, 38); P(g, '#e8874c', [[18, 34], [42, 12], [50, 20], [28, 44]], OUT); P(g, '#6fe8f2', [[42, 12], [58, 4], [50, 20]], OUT); P(g, '#e2ffff', [[44, 13], [56, 6], [50, 15]]); E(g, '#ffc64f', 31, 29, 5); },
};
export function iconCanvas(key) {
  if (cache[key]) return cache[key];
  const it = ITEMS[key], cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  if (it.block) {
    const b = BLOCKS[it.block];
    if (b.kind === KIND.CROSS || ['door', 'ladder'].includes(key)) g.drawImage(TILE_CANVAS[b.tiles[1]], 4, 4, 56, 56);
    else {
      const x = b.boxes ? b.boxes[0] : [0, 0, 0, 1, 1, 1], pr = (a, y, c) => [32 + (a - c) * 27, 33.5 + (a + c) * 13.5 - y * 32 + 2];
      const face = (tile, o, u, v, dark, su, sv) => { const [ox, oy] = pr(...o), [ux, uy] = pr(...u), [vx, vy] = pr(...v); g.setTransform((ux - ox) / 64, (uy - oy) / 64, (vx - ox) / 64, (vy - oy) / 64, ox, oy); g.drawImage(TILE_CANVAS[tile], 0, sv ? 64 * (1 - x[4]) : 0, 64, sv ? 64 * (x[4] - x[1]) : 64, 0, 0, 64.6, 64.6); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(20,8,50,${dark})`; if (T(b)) g.fillRect(0, 0, 64.6, 64.6); g.globalCompositeOperation = 'source-over'; };
      const T = q => q.key !== 'glass';
      face(b.tiles[1], [x[0], x[4], x[5]], [x[3], x[4], x[5]], [x[0], x[1], x[5]], .14, 0, 1);
      face(b.tiles[1], [x[3], x[4], x[5]], [x[3], x[4], x[2]], [x[3], x[1], x[5]], .36, 0, 1);
      face(b.tiles[0], [x[0], x[4], x[2]], [x[3], x[4], x[2]], [x[0], x[4], x[5]], 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  } else if (it.tool) TOOL[it.tool](g, it.tint);
  else if (it.armor) vest(g, it.tint);
  else DRAW[key](g);
  return cache[key] = cv;
}
export const iconURL = key => urls[key] ||= iconCanvas(key).toDataURL();
