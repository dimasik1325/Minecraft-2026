// Детерминированный шум (градиентный, 2D/3D) и хэши.
export function hash2(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function strSeed(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h | 0; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(512), a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    this.p = p;
  }
  n2(x, y) {
    const p = this.p, X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy), xi = X & 255, yi = Y & 255;
    const g = (h, a, b) => { switch (h & 7) { case 0: return a + b; case 1: return a - b; case 2: return b - a; case 3: return -a - b; case 4: return a * 1.414; case 5: return -a * 1.414; case 6: return b * 1.414; default: return -b * 1.414; } };
    const a = p[xi] + yi, b = p[xi + 1] + yi;
    const x0 = g(p[a], fx, fy), x1 = g(p[b], fx - 1, fy), x2 = g(p[a + 1], fx, fy - 1), x3 = g(p[b + 1], fx - 1, fy - 1);
    const l = x0 + u * (x1 - x0), m = x2 + u * (x3 - x2); return l + v * (m - l);
  }
  n3(x, y, z) {
    const p = this.p, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz), xi = X & 255, yi = Y & 255, zi = Z & 255;
    const g = (h, a, b, c) => { h &= 15; const q = h < 8 ? a : b, r = h < 4 ? b : h === 12 || h === 14 ? a : c; return ((h & 1) ? -q : q) + ((h & 2) ? -r : r); };
    const A = p[xi] + yi, AA = p[A] + zi, AB = p[A + 1] + zi, BB0 = p[xi + 1] + yi, BA = p[BB0] + zi, BB = p[BB0 + 1] + zi;
    const L = (t, a, b) => a + t * (b - a);
    return L(w, L(v, L(u, g(p[AA], fx, fy, fz), g(p[BA], fx - 1, fy, fz)), L(u, g(p[AB], fx, fy - 1, fz), g(p[BB], fx - 1, fy - 1, fz))),
      L(v, L(u, g(p[AA + 1], fx, fy, fz - 1), g(p[BA + 1], fx - 1, fy, fz - 1)), L(u, g(p[AB + 1], fx, fy - 1, fz - 1), g(p[BB + 1], fx - 1, fy - 1, fz - 1))));
  }
  fbm(x, y, o) { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.n2(x * f + i * 17.3, y * f - i * 9.1); t += a; a *= .5; f *= 2; } return s / t; }
}
