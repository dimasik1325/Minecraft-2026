import * as THREE from 'three';
// Общие uniform-ы сцены: один объект на все материалы.
export const U = {
  uTiles: { value: null }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uLightDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uDay: { value: 1 }, uGlow: { value: 0 }, uCave: { value: 0 },
  uFog: { value: new THREE.Vector2(60, 120) }, uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShOn: { value: 1 },
  uUnder: { value: 0 }, uMist: { value: 0 }, uCam: { value: new THREE.Vector3() }, uHand: { value: 0 }, uGamma: { value: 1 },
};
const COMMON = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform float uTime,uDay,uGlow,uCave,uShOn,uUnder,uMist,uHand,uGamma; uniform vec3 uSun,uLightDir,uSunCol,uAmb,uCam; uniform vec2 uFog;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 skyBase(vec3 d){
  float y=max(d.y,0.); vec3 day=mix(vec3(.47,.62,.84),vec3(.12,.33,.68),pow(y,.55)); vec3 night=mix(vec3(.060,.055,.13),vec3(.012,.014,.05),pow(y,.5));
  vec3 c=mix(night,day,uDay); float s=max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(uSun.x,0.,uSun.z)+1e-4)),0.);
  vec3 dusk=mix(vec3(.95,.42,.30),vec3(.52,.28,.55),smoothstep(0.,.45,y)); c=mix(c,dusk,uGlow*(.45+.5*s)*(1.-smoothstep(.0,.75,y)));
  return mix(c,vec3(.10,.03,.13),uMist*.75);
}
vec3 tone(vec3 c){c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545/uGamma));}
vec3 fogIt(vec3 c,vec3 w){
  vec3 v=w-uCam; float d=length(v.xz),dd=length(v); vec3 f=skyBase(normalize(v)*vec3(1.,.35,1.)); f=mix(f,vec3(.012,.010,.028),uCave);
  float k=smoothstep(uFog.x,uFog.y,d); k=max(k,(1.-exp(-dd*.010*uCave))); k=max(k,uMist*(1.-exp(-dd*.018)));
  c=mix(c,f,k); if(uUnder>.5){c=mix(c*vec3(.55,.85,1.),vec3(.03,.16,.26)*(.25+.75*uDay),1.-exp(-dd*.075));} return c;}
`;
const SHADOW = /* glsl */`
uniform highp sampler2D uShadow; uniform mat4 uShMat;
float shTap(vec2 uv,float z){return step(z,texture(uShadow,uv).r);}
float shadow(vec3 w,vec3 n){ if(uShOn<.5)return 1.; vec4 p=uShMat*vec4(w+n*.09,1.); vec3 q=p.xyz*.5+.5; vec2 e=abs(q.xy-.5); float m=max(e.x,e.y); if(m>.495||q.z>1.)return 1.;
  float px=1./2048.,s=0.; vec2 f=q.xy*2048.; float a=h21(floor(f*2.))*0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=shTap(q.xy+vec2(i,j)*px*.9+a,q.z-.0006); return mix(s/9.,1.,smoothstep(.40,.49,m)); }
vec3 lit(vec3 alb,vec3 n,vec3 w,float sky,float blk,float ao,float em){
  float s=pow(sky,1.6),b=pow(blk,1.9); float hand=uHand*max(0.,1.-length(w-uCam)/9.); b=max(b,hand*hand);
  float nl=max(dot(n,uLightDir),0.),sh=nl>0.&&sky>.05?shadow(w,n):0.;
  float face=.80+.20*n.y+.06*abs(n.x); vec3 L=uAmb*s*face+uSunCol*nl*sh*smoothstep(.15,.85,sky)+vec3(1.55,.86,.42)*b*(.8+.2*n.y)+vec3(.018,.017,.03);
  return alb*L*ao+alb*em*1.25; }
`;
const VS = /* glsl */`
in vec3 aUvl; in vec4 aLit; in vec4 aNrm; uniform float uTime; out vec3 vUvl,vW,vN; out vec4 vL;
void main(){ vec4 w=modelMatrix*vec4(position,1.); float s=aNrm.w*127.;
  if(s>.5){float k=s>1.5?.11:.035;w.x+=sin(uTime*1.7+w.x*.9+w.z*.7+w.y)*k;w.z+=cos(uTime*1.4+w.z*.8+w.x*.5)*k;}
  vUvl=aUvl;vL=aLit;vN=aNrm.xyz;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w; }`;
const mk = o => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, ...o });
export const matSolid = mk({
  vertexShader: VS, fragmentShader: COMMON + SHADOW + /* glsl */`
uniform sampler2DArray uTiles; in vec3 vUvl,vW,vN; in vec4 vL; out vec4 o;
void main(){ vec4 t=texture(uTiles,vec3(vUvl.xy,floor(vUvl.z+.5))); if(t.a<.45)discard; vec3 a=pow(t.rgb,vec3(2.2));
  float em=vL.w; if(em>.8&&vN.y<2.) em*=.85+.15*sin(uTime*2.+vW.x+vW.z); float m=max(max(t.r,t.g),t.b); em*=smoothstep(.55,.95,m)*smoothstep(.05,.3,m-min(min(t.r,t.g),t.b)+.12);
  vec3 c=lit(a,normalize(vN),vW,vL.x,vL.y,vL.z,em); o=vec4(tone(fogIt(c,vW)),1.); }` });
export const matWater = mk({
  transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: COMMON + SHADOW + /* glsl */`
in vec3 vUvl,vW,vN; in vec4 vL; out vec4 o;
void main(){ vec3 v=normalize(vW-uCam); vec2 p=vW.xz; float e=.12; float t=uTime*.5;
  #define HH(q) (fbm((q)*.7+vec2(t*.5,t*.32))+.6*vn((q)*1.9-vec2(t*.7,-t*.4)))
  float h0=HH(p),hx=HH(p+vec2(e,0.)),hz=HH(p+vec2(0.,e)); vec3 n=vN.y>.5?normalize(vec3((h0-hx)*.9,1.,(h0-hz)*.9)):normalize(vN+vec3(0.,(h0-.7)*.3,0.));
  if(uUnder>.5)n=-n; float fr=.04+.96*pow(1.-max(dot(-v,n),0.),4.); vec3 r=reflect(v,n); r.y=abs(r.y); float sk=pow(vL.x,1.6);
  vec3 base=lit(vec3(.045,.23,.30)+.05*h0,vec3(0.,1.,0.),vW,vL.x,vL.y,1.,0.); vec3 c=mix(base,mix(vec3(.01),skyBase(r),sk),fr);
  float sp=pow(max(dot(r,uLightDir),0.),220.); c+=uSunCol*sp*3.*shadow(vW,vec3(0.,1.,0.))*sk; c+=smoothstep(1.13,1.25,h0)*.10*sk*uDay;
  o=vec4(tone(fogIt(c,vW)),uUnder>.5?.55:clamp(.66+fr*.4,0.,.96)); }` });
export const matDepth = mk({ side: THREE.DoubleSide, colorWrite: false, vertexShader: VS, fragmentShader: `precision highp float;precision highp sampler2DArray;uniform sampler2DArray uTiles;in vec3 vUvl;out vec4 o;void main(){if(texture(uTiles,vec3(vUvl.xy,floor(vUvl.z+.5))).a<.45)discard;o=vec4(1.);}` });
// существа: цвет в вершинах + освещённость одним uniform
export function entityMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...U, uL: { value: new THREE.Vector2(1, 0) }, uHit: { value: 0 }, uEm: { value: 0 }, uAlpha: { value: 1 }, uMap: { value: null }, uHasMap: { value: 0 }, uView: { value: 0 } }, ...o,
    vertexShader: /* glsl */`in vec3 aCol; out vec3 vC,vW,vN; out vec2 vUv; void main(){vC=aCol;vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: COMMON + SHADOW + /* glsl */`uniform vec2 uL; uniform float uHit,uEm,uAlpha,uHasMap,uView; uniform sampler2D uMap; in vec3 vC,vW,vN; in vec2 vUv; out vec4 o;
void main(){ vec4 t=vec4(1.); if(uHasMap>.5){t=texture(uMap,vUv);if(t.a<.4)discard;} vec3 a=pow(t.rgb*vC,vec3(2.2)); vec3 n=normalize(gl_FrontFacing?vN:-vN); vec3 c;
  if(uView>.5){float s=pow(uL.x,1.6),b=max(pow(uL.y,1.9),uHand);c=a*(uAmb*s*(.8+.25*n.y)+uSunCol*s*(.35+.3*max(n.y,0.))+vec3(1.5,.85,.42)*b*(.75+.25*n.y)+.03+uEm);}
  else c=fogIt(lit(a,n,vW,uL.x,uL.y,1.,uEm),vW);
  c=mix(c,vec3(1.2,.15,.12),uHit*.6); o=vec4(tone(c),uAlpha); }` });
}
export const matSky = mk({
  side: THREE.BackSide, depthWrite: false, depthTest: false,
  vertexShader: `out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader: COMMON + /* glsl */`in vec3 vD; out vec4 o;
void main(){ vec3 d=normalize(vD),c=skyBase(d); float night=1.-uDay;
  // звёзды
  vec3 sd=d*90.; vec3 i=floor(sd); float r=h21(i.xy+i.z*17.1); float st=step(.985,r)*smoothstep(.45,.1,length(fract(sd)-.5)); c+=st*night*smoothstep(.0,.25,d.y)*(.5+.5*sin(uTime*2.+r*900.))*vec3(.9,.95,1.2)*.9*(1.-uMist);
  // сияние
  float au=fbm(vec2(d.x*3.+uTime*.02,d.z*3.)/(d.y+.35)); float band=smoothstep(.10,.0,abs(au-.47))*smoothstep(.08,.35,d.y)*smoothstep(1.,.5,d.y); c+=band*night*mix(vec3(.05,.50,.38),vec3(.38,.16,.55),fbm(d.xz*4.+uTime*.03))*.55;
  // солнце
  float s=dot(d,uSun); c+=vec3(1.,.72,.42)*(pow(max(s,0.),380.)*.8+pow(max(s,0.),14.)*.18)*(.25+uDay+uGlow)*step(-.12,uSun.y); c=mix(c,vec3(2.6,2.0,1.3),smoothstep(.9988,.9992,s)*smoothstep(-.08,.0,d.y));
  // планета с кольцом
  vec3 m=normalize(vec3(-uSun.x,-uSun.y*.85+.12,-uSun.z+.35)); vec3 rt=normalize(cross(vec3(0.,1.,0.),m)),up=cross(m,rt); vec2 q=vec2(dot(d,rt),dot(d,up))/.13; float fr=step(0.,dot(d,m)); float rr=length(q);
  float vis=(.30+.7*night)*smoothstep(-.05,.1,d.y)*fr; if(rr<1.){float z=sqrt(1.-rr*rr);float sh=.35+.65*max(dot(vec3(q,z),normalize(vec3(-.5,.5,.7))),0.);vec3 pc=mix(vec3(.62,.42,.66),vec3(.95,.72,.62),fbm(vec2(q.x*1.2,q.y*5.+q.x)));c=mix(c,pc*sh,vis*smoothstep(1.,.97,rr));}
  vec2 e=mat2(.94,-.34,.34,.94)*q; float er=length(vec2(e.x,e.y*4.2)); float ring=smoothstep(1.35,1.42,er)*smoothstep(2.2,2.05,er)*(.55+.45*sin(er*22.)); if(!(rr<1.&&e.y>0.)) c=mix(c,vec3(.86,.72,.80),ring*vis*.75);
  // облака
  if(d.y>.02){vec2 p=d.xz/(d.y+.12)*1.7+uTime*.006; float f=fbm(p+fbm(p*.7)*.8); float k=smoothstep(.50,.78,f)*smoothstep(.02,.22,d.y); vec3 cc=mix(vec3(.05,.05,.10),vec3(1.,.97,.95),uDay)+vec3(.7,.25,.12)*uGlow; cc*=mix(.75,1.1,smoothstep(.5,.9,fbm(p+.13))); c=mix(c,cc,k*.72*(1.-uMist*.6));}
  c=mix(c,vec3(.012,.010,.028),uCave); if(uUnder>.5)c=vec3(.03,.16,.26)*(.25+.75*uDay); o=vec4(tone(c),1.); }` });
