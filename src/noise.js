export function hash(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 5678) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = [...Array(256).keys()];
    for (let i = 255; i; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; }
    this.p = Uint8Array.from([...p, ...p]);
  }
  n3(x, y, z) {
    const p = this.p, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const a = X & 255, b = Y & 255, c = Z & 255, u = f(x), v = f(y), w = f(z);
    const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
    const A = p[a] + b, AA = p[A] + c, AB = p[A + 1] + c, Q = p[a + 1] + b, BA = p[Q] + c, BB = p[Q + 1] + c;
    return lerp(lerp(lerp(g(p[AA], x, y, z), g(p[BA], x - 1, y, z), u), lerp(g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1), u), lerp(g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  n2(x, z) { return this.n3(x, 7.31, z); }
  fbm(x, z, o) { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += this.n2(x + i * 37, z - i * 91) * a; n += a; a *= .5; x *= 2; z *= 2; } return s / n; }
}
