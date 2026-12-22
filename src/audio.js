// Звук и музыка синтезируются на лету.
let ac, master, noiseBuf, vol = .6, next = 0;
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ac.currentTime + 4;
}
export function volume(v) { vol = v; if (master) master.gain.value = v; }
function tone(f, dur, g, type = 'sine', to = f, at = 0, atk = .005) {
  if (!ac) return; const o = ac.createOscillator(), e = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + atk); e.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(e).connect(master); o.start(t); o.stop(t + dur + .05);
}
function burst(f, dur, g, q = 1, type = 'bandpass') {
  if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), e = ac.createGain(), t = ac.currentTime; s.buffer = noiseBuf; b.type = type; b.frequency.value = f * (.85 + Math.random() * .3); b.Q.value = q;
  e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(e).connect(master); s.start(t, Math.random() * .7, dur + .05);
}
const M = { soft: [500, .14, .5], hard: [1500, .11, .4], wood: [800, .12, .55], leaf: [3200, .1, .25], glass: [4200, .16, .25] };
export function block(kind = 'soft', k = 1) { const m = M[kind] || M.soft; burst(m[0], m[1] * (k < .5 ? .6 : 1), m[2] * k, kind === 'wood' ? 4 : 1.2); if (kind === 'glass') tone(1400 + Math.random() * 900, .3, .1 * k); if (kind === 'wood' && k > .5) tone(190, .09, .2 * k, 'triangle', 120); }
export const sfx = {
  hurt: () => { tone(260, .22, .3, 'sawtooth', 90); }, hit: () => burst(700, .12, .6), eat: () => { for (let i = 0; i < 3; i++) setTimeout(() => burst(1100, .07, .35, 3), i * 110); }, pick: () => tone(620, .1, .13, 'sine', 980), craft: () => { tone(440, .15, .16, 'triangle'); tone(660, .22, .16, 'triangle', 660, .08); },
  splash: () => burst(900, .35, .4, .6, 'lowpass'), wail: k => tone(170 + Math.random() * 60, 1.1, .16 * k, 'triangle', 70, 0, .3), chirp: k => { tone(700, .12, .09 * k, 'sine', 1000); tone(900, .14, .09 * k, 'sine', 640, .14); },
  beacon: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, 2.2, .14, 'sine', f, i * .16)), ui: () => tone(520, .05, .08, 'triangle'),
};
const SC = [0, 2, 5, 7, 9, 12, 14, 17], root = 196;
export function music(dark) { // редкие медленные ноты; ночью ниже
  if (!ac || ac.currentTime < next) return; next = ac.currentTime + 2.2 + Math.random() * 3.4; const f = root * (dark ? .5 : 1) * 2 ** (SC[Math.random() * SC.length | 0] / 12);
  tone(f, 4.5, .055, 'sine', f, 0, .5); tone(f * 1.5, 3.5, .025, 'triangle', f * 1.5, .5, .6); if (Math.random() < .4) tone(f * 2, 2.5, .03, 'sine', f * 2, 1.1, .1);
}
