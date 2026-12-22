// Весь звук синтезируется: эффекты из шума и тонов, музыка — генеративный эмбиент.
import { settings } from './save.js';
let ac, sfx, mus, noise, verb;
export function initAudio() {
  if (ac) { ac.resume(); return; } ac = new AudioContext(); sfx = ac.createGain(); mus = ac.createGain(); const comp = ac.createDynamicsCompressor(); sfx.connect(comp); mus.connect(comp); comp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 3.5, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); } verb = ac.createConvolver(); verb.buffer = ir; verb.connect(mus);
  applyVolume(); setTimeout(phrase, 2500);
}
export function applyVolume() { if (ac) { sfx.gain.value = settings.vol; mus.gain.value = settings.music * .5; } }
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function nz(f, q, vol, d, type = 'bandpass', to) { const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; env(g, t, .004, vol, d); s.connect(b).connect(g).connect(sfx); s.start(t, Math.random() * .5, d + .1); }
function tone(f, to, vol, d, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, .005, vol, d); o.connect(g).connect(sfx); o.start(t); o.stop(t + d + .1); }
const MAT = { stone: v => { nz(900, 1.4, v, .09); tone(170, 80, v * .6, .08); }, grass: v => nz(1700, .7, v * .7, .12, 'bandpass', 900), sand: v => nz(3200, .6, v * .5, .14), snow: v => nz(2400, 1.2, v * .5, .13, 'bandpass', 1400), wood: v => { nz(480, 2.5, v * 1.2, .08); tone(240, 130, v * .7, .07, 'triangle'); }, glass: v => { tone(2100, 1700, v * .35, .16); tone(3150, 2900, v * .2, .2); nz(5200, 3, v * .4, .07); } };
const S = {
  jump: () => 0, hurt: () => { tone(290, 120, .35, .2, 'sawtooth'); nz(700, 1, .3, .1); }, eat: () => { for (const i of [0, 90, 200]) setTimeout(() => nz(1100 + i * 2, 2, .3, .07), i); }, pop: () => tone(520, 1050, .18, .08), click: () => tone(760, 620, .12, .05, 'triangle'),
  craft: () => { MAT.wood(.3); tone(660, 660, .12, .15, 'triangle', .08); tone(990, 990, .12, .2, 'triangle', .16); }, hit: () => { nz(420, 1, .5, .1); tone(150, 60, .4, .12); }, swing: () => nz(900, .8, .12, .12, 'bandpass', 2200), splash: () => nz(900, .5, .45, .4, 'bandpass', 400),
  spark: () => { tone(1500, 320, .22, .18, 'sawtooth'); nz(4000, 1, .15, .1); }, spore: () => { tone(200, 420, .2, .2); nz(800, 1, .12, .15); }, ghost: () => { tone(420, 260, .08, .9); tone(633, 380, .06, 1.1); }, crab: () => { for (let i = 0; i < 4; i++) setTimeout(() => nz(1500, 6, .2, .03), i * 60); }, chirp: () => { tone(700, 1250, .08, .09); tone(900, 1500, .08, .1, 'sine', .12); }, die: () => { tone(330, 60, .25, .45, 'triangle'); nz(600, .6, .25, .4, 'lowpass', 100); },
  quest: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .13, .45, 'triangle', i * .11)), boss: () => { tone(70, 38, .6, 2.4, 'sawtooth'); tone(105, 52, .4, 2.4, 'sawtooth'); nz(200, .5, .5, 2, 'lowpass', 60); }, brk: () => { tone(900, 200, .2, .15, 'square'); }, door: () => { nz(300, 3, .4, .12); tone(190, 120, .2, .1, 'triangle'); },
};
export function play(n, dist = 0) { if (!ac || ac.state !== 'running') return; const k = Math.max(0, 1 - dist / 24); if (k > 0 && (k > .5 || Math.random() < k * 1.6)) S[n]?.(); }
export function matSound(m, v = .4) { if (ac?.state === 'running') (MAT[m] || MAT.stone)(v); }
// музыка: редкие фразы в ладах, зависящих от времени суток
let mood = 'day'; export const setMood = m => { mood = m; };
const MODES = { day: [[0, 2, 4, 7, 9], 196], night: [[0, 3, 5, 7, 10], 146.8], cave: [[0, 1, 5, 7, 8], 110], boss: [[0, 1, 3, 6, 7], 98] };
function phrase() {
  if (ac.state === 'running' && settings.music > 0) {
    const [sc, base] = MODES[mood], t = ac.currentTime, root = base * [1, 1.125, .889, .75][Math.floor(Math.random() * 4)], nt = (d, o = 0) => root * 2 ** ((sc[((d % 5) + 5) % 5] + 12 * (Math.floor(d / 5) + o)) / 12);
    for (const d of [0, 2, 4]) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = nt(d, -1); o2.frequency.value = nt(d, -1) * 1.004; f.type = 'lowpass'; f.frequency.value = mood === 'boss' ? 900 : 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 3); g.gain.linearRampToValueAtTime(0, t + 9); o.connect(f); o2.connect(f); f.connect(g); g.connect(verb); g.connect(mus); o.start(t); o2.start(t); o.stop(t + 9.2); o2.stop(t + 9.2); }
    let k = Math.floor(Math.random() * 5), at = 1; const n = mood === 'boss' ? 14 : 4 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) { k = Math.max(-2, Math.min(9, k + Math.floor(Math.random() * 5) - 2)); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = nt(k, 1); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.11, t + at + .015); g.gain.exponentialRampToValueAtTime(.0004, t + at + 2.2); o.connect(g); g.connect(verb); g.connect(mus); o.start(t + at); o.stop(t + at + 2.4); at += mood === 'boss' ? .45 : [.5, 1, 1.5][Math.floor(Math.random() * 3)]; }
  } setTimeout(phrase, mood === 'boss' ? 7000 : 10000 + Math.random() * 14000);
}
