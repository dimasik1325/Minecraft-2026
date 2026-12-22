import * as THREE from 'three';
import { uniforms } from './mesher.js';
const vs = `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`;
const fs = `varying vec3 d; uniform vec3 top,hor,sunDir,glow; uniform float night,time;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void moon(vec3 v,vec3 m,float r,vec3 a,vec3 b,inout vec3 c){ float q=length(cross(v,m)); if(dot(v,m)>0.&&q<r){ float s=dot(v-m*dot(v,m),normalize(vec3(.6,.7,.2)))/r; c=mix(c,mix(b,a,smoothstep(-.7,.5,s)),night); } else if(dot(v,m)>0.) c+=a*night*.05*r/max(q,.02); }
void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,top,pow(y,.55));
 float s=max(dot(v,sunDir),0.); c+=glow*(pow(s,6.)*.35+pow(s,60.)*.4); float e=length(cross(v,sunDir)); if(dot(v,sunDir)>0.&&e<.055) c=mix(c,vec3(1.,.95,.75),1.-night*.6);
 vec3 g=floor(v*130.); float st=h(g); if(st>.9975&&v.y>0.) c+=night*vec3(.8,.9,1.)*(.5+.5*sin(time*2.+st*9000.))*(length(fract(v*130.)-.5)<.45?1.:0.);
 c+=night*vec3(.12,.5,.42)*pow(vn(vec2(v.x*3.+time*.03,v.z*3.)),3.)*smoothstep(.05,.5,v.y)*.8;
 moon(v,normalize(vec3(-sunDir.x,-sunDir.y,.35)),.075,vec3(1.,.86,.68),vec3(.45,.3,.35),c); moon(v,normalize(vec3(-sunDir.x-.35,-sunDir.y*.8+.15,-.25)),.04,vec3(.65,.95,.95),vec3(.15,.35,.45),c);
 if(v.y>.03){ vec2 p=v.xz/(v.y+.12)*1.7+vec2(time*.012,0.); float n=vn(p)*.55+vn(p*2.3)*.3+vn(p*5.)*.15; float k=smoothstep(.55,.72,n)*smoothstep(.03,.25,v.y)*.75; c=mix(c,mix(vec3(1.,.97,.95),vec3(.12,.13,.24),night)*mix(vec3(1.),hor*1.25,.35),k); }
 gl_FragColor=vec4(c,1.); }`;
const K = { // ключевые цвета: верх, горизонт
  day: ['#3f8fd8', '#c5ecee'], dusk: ['#5b4a9e', '#ff9f7c'], night: ['#0b0d26', '#1f2850'],
};
const C = Object.fromEntries(Object.entries(K).map(([k, v]) => [k, v.map(h => new THREE.Color(h))]));
export class Sky {
  constructor(scene) { this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color(1, .75, .45) }, sunDir: { value: new THREE.Vector3() }, night: { value: 0 }, time: { value: 0 } }; this.m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, side: THREE.BackSide, depthWrite: false })); this.m.frustumCulled = false; this.m.renderOrder = -10; scene.add(this.m); }
  update(day, time, view, wet) { // day 0..1: 0 — рассвет, .25 — полдень, .5 — закат
    const a = day * Math.PI * 2, h = Math.sin(a), u = this.u; u.sunDir.value.set(Math.cos(a), h, .25).normalize(); u.time.value = time;
    const lightK = THREE.MathUtils.smoothstep(h, -.18, .3), du = Math.max(0, 1 - Math.abs(h - .02) / .3); u.night.value = 1 - THREE.MathUtils.smoothstep(h, -.25, .1);
    u.top.value.copy(C.night[0]).lerp(C.day[0], lightK).lerp(C.dusk[0], du * .7); u.hor.value.copy(C.night[1]).lerp(C.day[1], lightK).lerp(C.dusk[1], du * .85); u.glow.value.setRGB(1, .7, .4).multiplyScalar(.25 + lightK * .4 + du * .4);
    if (wet) { u.top.value.setRGB(.05, .22, .36).multiplyScalar(.3 + lightK * .7); u.hor.value.copy(u.top.value); }
    this.light = .2 + lightK * .83; uniforms.sun.value = this.light; uniforms.sunCol.value.setRGB(1, 1, 1).lerp(new THREE.Color(.55, .68, 1.1), u.night.value).lerp(new THREE.Color(1.05, .84, .74), du * .6);
    uniforms.fogCol.value.copy(u.hor.value); uniforms.fogB.value = wet ? 22 : view; uniforms.fogA.value = wet ? 0 : view * .6; uniforms.time.value = time;
  }
}
