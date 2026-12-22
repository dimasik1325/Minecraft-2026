import * as THREE from 'three';
import { BLOCKS, OPAQUE, B } from './blocks.js';
import { tileIndex } from './textures.js';
import { CS, H, key } from './world.js';
export const uniforms = { map: { value: null }, sun: { value: 1 }, sunCol: { value: new THREE.Color(1, 1, 1) }, fogCol: { value: new THREE.Color() }, fogA: { value: 50 }, fogB: { value: 100 }, time: { value: 0 }, held: { value: 0 } };
const vs = `in vec4 data; in vec4 lit; out vec3 vuv; out vec4 vl; out float dist; uniform float time; out vec3 wp;
void main(){ vec3 p=position; vuv=vec3(data.xy,data.z); vl=lit;
 vec4 w=modelMatrix*vec4(p,1.); wp=w.xyz;
 if(data.w>.5&&data.w<1.5){ w.x+=sin(time*1.7+w.x*.8+w.z)*.09; w.z+=cos(time*1.3+w.z*.7)*.07; }
 if(data.w>1.5){ w.y+=sin(time*1.4+w.x*.7+w.z*.5)*.045; }
 vec4 mv=viewMatrix*w; dist=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
const fs = `precision highp sampler2DArray; in vec3 vuv; in vec4 vl; in float dist; in vec3 wp; out vec4 col; uniform sampler2DArray map; uniform float sun,fogA,fogB,time,alpha,held; uniform vec3 sunCol,fogCol;
void main(){ vec2 uv=vuv.xy; if(alpha<1.) uv+=vec2(time*.03,sin(time*.3)*.05); vec4 t=texture(map,vec3(uv,vuv.z)); if(alpha==1.&&t.a<.5) discard;
 float s=vl.x*vl.x*.85+vl.x*.15; float b=vl.y*(.4+.6*vl.y); b=max(b,held*max(0.,1.-dist/9.)*max(0.,1.-dist/9.));
 vec3 L=max(sunCol*s*sun, vec3(0.)) + vec3(1.,.84,.66)*b*(1.-s*sun*.75) + vec3(.045,.045,.075);
 vec3 c=t.rgb*min(L,vec3(1.15))*vl.z; float f=smoothstep(fogA,fogB,dist); c=mix(c,fogCol,f); col=vec4(c,alpha<1.?mix(alpha,1.,f):1.); }`;
const mat = (alpha, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...uniforms, alpha: { value: alpha } }, vertexShader: vs, fragmentShader: fs, ...o });
export const solidMat = mat(1, {}), crossMat = solidMat, waterMat = mat(.72, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
// грани: нормаль, угол, оси u и v, затенение
const F = [
  { n: [1, 0, 0], o: [1, 0, 1], u: [0, 0, -1], v: [0, 1, 0], s: .8 }, { n: [-1, 0, 0], o: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0], s: .8 },
  { n: [0, 1, 0], o: [0, 1, 1], u: [1, 0, 0], v: [0, 0, -1], s: 1 }, { n: [0, -1, 0], o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], s: .55 },
  { n: [0, 0, 1], o: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], s: .9 }, { n: [0, 0, -1], o: [1, 0, 0], u: [-1, 0, 0], v: [0, 1, 0], s: .7 }];
const W = 18, W2 = W * W, pb = new Uint8Array(W2 * (H + 2)), pl = new Uint8Array(W2 * (H + 2)), AO = [.5, .7, .86, 1];
const off = a => a[0] + a[2] * W + a[1] * W2;
F.forEach(f => { f.dn = off(f.n); f.du = off(f.u); f.dv = off(f.v); });
class Buf { constructor() { this.p = []; this.d = []; this.l = []; this.i = []; this.n = 0; }
  quad(flip) { const n = this.n; flip ? this.i.push(n + 1, n + 2, n + 3, n + 1, n + 3, n) : this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); this.n += 4; }
  geo() { if (!this.n) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('data', new THREE.BufferAttribute(new Uint8Array(this.d), 4)); g.setAttribute('lit', new THREE.BufferAttribute(new Uint8Array(this.l), 4, true)); g.setIndex(this.i); g.computeBoundingSphere(); return g; } }
export function meshChunk(w, c) {
  const top = Math.min(H, c.top + 2); pb.fill(0); pl.fill(240); pb.fill(B.CORE, 0, W2);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const n = w.chunks.get(key(c.cx + dx, c.cz + dz)); if (!n) continue;
    const x0 = dx < 0 ? 15 : 0, x1 = dx > 0 ? 0 : 15, z0 = dz < 0 ? 15 : 0, z1 = dz > 0 ? 0 : 15;
    for (let y = 0; y < top; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const j = (x + dx * 16 + 1) + (z + dz * 16 + 1) * W + (y + 1) * W2, i = x | z << 4 | y << 8; pb[j] = n.blocks[i]; pl[j] = n.light[i]; }
  }
  const S = new Buf(), Q = new Buf();
  for (let y = 0; y <= c.top; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const j = x + 1 + (z + 1) * W + (y + 1) * W2, id = pb[j]; if (!id) continue; const b = BLOCKS[id];
    if (b.cross) {
      const l = pl[j], t = tileIndex[b.tex.side], sway = id === B.REED || id === B.GLOWER || id === B.BUSH ? 1 : 0, s = (l >> 4) * 17, bl = b.light ? 255 : (l & 15) * 17;
      for (const [ax, az, bx, bz] of [[.12, .12, .88, .88], [.88, .88, .12, .12], [.12, .88, .88, .12], [.88, .12, .12, .88]]) {
        S.p.push(x + ax, y, z + az, x + bx, y, z + bz, x + bx, y + .95, z + bz, x + ax, y + .95, z + az);
        S.d.push(0, 0, t, 0, 1, 0, t, 0, 1, 1, t, sway, 0, 1, t, sway); for (let k = 0; k < 4; k++) S.l.push(s, bl, 245, 0); S.quad(false);
      } continue;
    }
    const wat = b.liquid, G = wat ? Q : S;
    for (let k = 0; k < 6; k++) {
      const f = F[k], nj = j + f.dn, nb = pb[nj]; if (OPAQUE[nb] || nb === id && !(b.cut && b.op && (x + y + z & 1))) continue; if (wat && nb && !BLOCKS[nb].cross && k !== 2) continue;
      const t = tileIndex[k === 2 ? b.tex.top : k === 3 ? b.tex.bottom : b.tex.side], ao = [];
      const low = wat && pb[j + W2] !== B.WATER ? .14 : 0;
      for (let q = 0; q < 4; q++) {
        const u = q === 1 || q === 2 ? 1 : 0, v = q > 1 ? 1 : 0, a = nj + (u ? f.du : -f.du), e = nj + (v ? f.dv : -f.dv), d = a + (v ? f.dv : -f.dv);
        const oa = OPAQUE[pb[a]], oe = OPAQUE[pb[e]], od = OPAQUE[pb[d]], A = oa && oe ? 0 : 3 - oa - oe - od; ao.push(A);
        let s = pl[nj] >> 4, bl = pl[nj] & 15, n = 1;
        if (!oa) { s += pl[a] >> 4; bl += pl[a] & 15; n++; } if (!oe) { s += pl[e] >> 4; bl += pl[e] & 15; n++; } if (!od && !(oa && oe)) { s += pl[d] >> 4; bl += pl[d] & 15; n++; }
        if (b.light) { bl = 15; n = 1; s = pl[nj] >> 4; }
        const py = y + f.o[1] + u * f.u[1] + v * f.v[1];
        G.p.push(x + f.o[0] + u * f.u[0] + v * f.v[0], py - (py > y ? low : 0), z + f.o[2] + u * f.u[2] + v * f.v[2]);
        G.d.push(u, v, t, wat && k === 2 ? 2 : 0); G.l.push(s / n * 17, bl / n * 17, 255 * f.s * (b.light > 9 ? 1 : wat ? 1 : AO[A]), 0);
      }
      G.quad(ao[0] + ao[2] < ao[1] + ao[3]);
    }
  }
  return [S.geo(), Q.geo()];
}
// Отдельный кубик/спрайт для руки
export function blockGeo(id) {
  const G = new Buf(), b = BLOCKS[id];
  if (b.cross) { G.p.push(0, 0, .5, 1, 0, .5, 1, 1, .5, 0, 1, .5); const t = tileIndex[b.tex.side]; G.d.push(0, 0, t, 0, 1, 0, t, 0, 1, 1, t, 0, 0, 1, t, 0); for (let i = 0; i < 4; i++) G.l.push(255, 0, 255, 0); G.quad(false); }
  else F.forEach((f, k) => { const t = tileIndex[k === 2 ? b.tex.top : k === 3 ? b.tex.bottom : b.tex.side]; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { G.p.push(...[0, 1, 2].map(i => f.o[i] + u * f.u[i] + v * f.v[i])); G.d.push(u, v, t, 0); G.l.push(255, 0, 255 * f.s, 0); } G.quad(false); });
  const g = G.geo(); g.translate(-.5, -.5, -.5); return g;
}
