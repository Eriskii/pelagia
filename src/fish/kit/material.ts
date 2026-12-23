import { GLSL3, ShaderMaterial, Vector4, Vector3, FrontSide, NoBlending, NormalBlending, Texture } from 'three'
import { GLSL_NOISE } from '../../core/glsl'
import { GLSL_WATER, W } from '../../water/optics'
import type { Skin } from './bake'
import { ARMS, SOFT, WALKER } from './rigs2'

export type RigKind = 'fish' | 'ray' | 'mola' | 'shark' | 'eel' | 'turtle' | 'whale' | 'walker' | 'arms' | 'soft' | 'jelly'

/**
 * Every animal is drawn through instancing, even the player (count = 1).
 *  iA  xyz position, w length in metres
 *  iQ  orientation
 *  iB  x swim phase, y swim amplitude, z turn bend, w pitch bend
 *  iC  x fin spread / wing bias, y mouth open, z seed, w glow
 */
const RIGS: Record<Exclude<RigKind, 'jelly'>, string> = {
  fish: /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; // wave: a0,a1,a2,k   fins: flap amp, flap rate, flutter, rest fold
  vec3 deform(vec3 p){
    float part=aRig.y, fx=aRig.z; p+=aMorph*iC.y;
    if(part>4.5&&part<6.5){
      float pe=part<5.5?1.:.45; float lag=fx*1.1-(p.z-aPivot.z)*7.; // the trailing edge of a paddle follows its leading edge
      float a=uFinP.w*(1.-iC.x)*pe + uFinP.x*pe*sin(iB.x*uFinP.y-lag+iC.z*6.)*(.55+.45*fx);
      a+=sign(aPivot.x)*iB.z*.5*pe;
      p=aPivot+rotA(p-aPivot,aAxis,a);
    }
    if(part>.5&&part<3.5) p.x+=fx*fx*uFinP.z*sin(iB.x*1.15-p.z*20.+iC.z*4.)*.05 - fx*iB.z*.03;
    float s=.5-p.z;
    float A=iB.y*(uWaveP.x+uWaveP.y*s+uWaveP.z*s*s), dA=iB.y*(uWaveP.y+2.*uWaveP.z*s);
    float ph=iB.x-uWaveP.w*s-(part>3.5&&part<4.5?fx*.55+max(abs(p.x),abs(p.y))*1.6:0.); // tail tips cup behind the stroke
    float ts=s-.38; float c=A*sin(ph)+iB.z*ts*ts*.9, d=dA*sin(ph)-A*uWaveP.w*cos(ph)+iB.z*ts*1.8;
    d=clamp(d,-2.,2.); float il=1./sqrt(1.+d*d);
    float cy=iB.w*ts*ts*.6, dy=iB.w*ts*1.2;
    return vec3(c+p.x*il, p.y+cy, .5-s+p.x*d*il + p.y*dy);
  }`,
  shark: '', eel: '', whale: '', walker: WALKER, arms: ARMS, soft: SOFT,
  ray: /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; // wave: flap amp, span lag, chord lag, root half-width   fins: -, -, tail, roll
  // wings bend along an arc whose length is preserved, tips lagging behind the shoulders
  // heave, pitch and turn of the trunk; horns and tail ride on it so they never part from the body
  vec2 trunk(float z){ float zt=max(z,-.28), a=zt-.1, b=zt-.05, e=z-zt; return vec2(iB.z*.35*(b*b+2.*b*e), -.030*iB.y*sin(iB.x-.9)-.5*iB.w*(a*a+2.*a*e)); }
  vec3 deform(vec3 p){
    float part=aRig.y, fx=aRig.z; p+=aMorph*iC.y;
    if(part>8.5&&part<9.5){ // cephalic lobes: roll the flat paddle into a tapering spiral horn
      float sg=sign(aPivot.x), op=iC.y; vec3 ax=normalize(vec3(.06*sg,-.13,1.)), r=vec3(.45*sg,-1.,-.05); vec3 ac=normalize(r-ax*dot(r,ax)), nn=cross(ax,ac)*-sg;
      vec3 q=p-aPivot; float t=dot(q,ax), a=dot(q,ac), h=dot(q,nn), tn=sat01(t/.128), Wd=.045*pow(max(1.-pow(tn,2.4),0.),.62)+.0012;
      float Phi=mix(uFinP.w*(.80+.35*tn),.75,op)*smoothstep(-.05,.30,tn+.06)+.02; float w=a/Wd+.5; float ph=w*Phi, rho=Wd/Phi*(1.-.30*w*(1.-op));
      vec2 c=vec2(rho*sin(ph)-Wd*.5*mix(.35,1.,op), rho*(1.-cos(ph))); vec2 nr=vec2(-sin(ph),cos(ph)); c+=nr*h;
      float dr=tn*tn*(.020*(1.-op)+.006*sin(iB.x*.5+iC.z)); vec3 o=aPivot+ax*t+ac*c.x+nn*c.y; o.y-=dr; o.x+=-sg*tn*tn*mix(.010,.034,op); o.xy+=trunk(o.z); return o;
    }
    if(part>9.5){ // whip tail
      float s=fx; p.xy+=trunk(p.z)+vec2(sin(iB.x*.5-s*3.+1.)*.055+iB.z*.10,sin(iB.x-s*2.5-1.5)*.05*iB.y)*s*s; return p;
    }
    float x0=uWaveP.w, u=abs(p.x), sg=p.x<0.?-1.:1.;
    float cl=(.22-p.z)*uWaveP.z;                // trailing edge follows the leading edge
    float body=smoothstep(0.,x0*1.6,u);
    vec2 tk=trunk(p.z); float bob=-.030*iB.y*sin(iB.x-.9);
    float y=p.y, X=u, tw=0.;
    if(u>x0){
      float L=u-x0, ds=L/8., cx=x0, cy=0., th=0.;
      for(int i=0;i<8;i++){
        float q=(float(i)+.5)*ds/(.5-x0), rt=smoothstep(0.,.22,q);
        float w=iB.x-uWaveP.y*q-cl*(.35+.65*q);
        th=iB.y*uWaveP.x*(sin(w)*(.38*rt+1.12*q)+(.15*sin(2.*w+.6)+.22*sin(w-1.1)*q*q)*q) + iC.x*(.25*rt+.75*q) + sg*iB.z*.32*q; // tips trail the stroke and curl
        cx+=cos(th)*ds; cy+=sin(th)*ds;
      }
      float q=L/(.5-x0);
      X=cx-sin(th)*p.y; y=cy+cos(th)*p.y;
    } else y+=0.;
    float ts=.5-.3-p.z;
    vec3 o=vec3(sg*X+tk.x,y+tk.y-bob*body*.3,p.z);
    return o;
  }`,
  mola: /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; // wave: scull amp, span lag, feather, rudder   fins: pectoral amp, rate
  vec3 deform(vec3 p){
    float part=aRig.y, fx=aRig.z; p+=aMorph*iC.y;
    if(part>4.5&&part<5.5){ float a=.35+uFinP.x*sin(iB.x*uFinP.y-fx*1.2)*(.5+.5*fx); p=aPivot+rotA(p-aPivot,aAxis,a); }
    // the tall dorsal and anal fins scull sideways together, twisting so each stroke pushes water back
    float h=0., sy=p.y>0.?1.:-1.; float yb=.345;
    float over=max(abs(p.y)-yb,0.);
    if(over>0.&&part>.5&&part<3.5){
      h=over/.44; float k=smoothstep(0.,.16,h)*(h<.16?h/.16:1.);
      float a=iB.y*uWaveP.x*sin(iB.x-uWaveP.y*h)*k;
      float aa=a*(.55+.45*h);
      float feather=iB.y*uWaveP.z*cos(iB.x-uWaveP.y*h)*k*h;
      float zc=-.24; float dz=p.z-zc; 
      p.x+=sin(aa)*over+dz*feather; p.y=sy*(yb+cos(aa)*over);
    }
    // clavus works as a rudder; body flexes a little against each stroke
    float ru=smoothstep(-.30,-.5,p.z); p.x+=ru*(iB.z*.16+.018*iB.y*sin(iB.x-1.1)+.012*sin(p.y*18.+iB.x)*iB.y);
    float ts=p.z; p.x+=iB.z*ts*ts*.22 - .010*iB.y*sin(iB.x)*(1.-h);
    return p;
  }`,
  turtle: /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP;
  vec3 deform(vec3 p){
    float part=aRig.y, fx=aRig.z;
    if(part>4.5&&part<5.5){ // front flippers row like wings
      float w=iB.x; float side=sign(aPivot.x);
      float up=iB.y*uFinP.x*sin(w-fx*.9)+iC.x; float sweep=iB.y*uFinP.y*cos(w-fx*.5); float tw=iB.y*.55*cos(w)*fx;
      vec3 q=p-aPivot; q=rotA(q,vec3(1.,0.,0.),tw); q=rotA(q,vec3(0.,1.,0.),sweep*side); q=rotA(q,vec3(0.,0.,1.),up*side); p=aPivot+q;
    } else if(part>5.5&&part<6.5){ vec3 q=p-aPivot; float side=sign(aPivot.x); q=rotA(q,vec3(0.,1.,0.),side*(.15*sin(iB.x+1.2)*iB.y+iB.z*.5)); q=rotA(q,vec3(0.,0.,1.),side*.2*sin(iB.x-.7)*iB.y); p=aPivot+q; }
    else if(part>8.5){ vec3 q=p-aPivot; q=rotA(q,vec3(1.,0.,0.),-iB.w*.5+.06*sin(iB.x*.5)); q=rotA(q,vec3(0.,1.,0.),-iB.z*.6); p=mix(p,aPivot+q,fx); }
    p.y+=-.02*iB.y*sin(iB.x-.6);
    return p;
  }`,
}
RIGS.shark = RIGS.fish; RIGS.eel = RIGS.fish; RIGS.whale = RIGS.fish.replace('float ts=s-.38; float c=A*sin(ph)+iB.z*ts*ts*.9, d=dA*sin(ph)-A*uWaveP.w*cos(ph)+iB.z*ts*1.8;', 'float ts=s-.38; float c=iB.z*ts*ts*.9, d=iB.z*ts*1.8;')
  .replace('float cy=iB.w*ts*ts*.6, dy=iB.w*ts*1.2;', 'float cy=iB.w*ts*ts*.6+A*sin(ph), dy=iB.w*ts*1.2+dA*sin(ph)-A*uWaveP.w*cos(ph);')

export const FISH_VERT = (rig: Exclude<RigKind, 'jelly'>) => /* glsl */ `
in vec4 aRig, iA, iQ, iB, iC; in vec3 aPivot, aAxis, aMorph; 
#ifdef TINT
in vec4 iD; out vec4 vTint;
#endif
out vec3 vWp, vN; out vec2 vUv; out vec4 vMisc; flat out int vPart;
#ifdef DEPTH_PASS
uniform mat4 uShadowVP;
#endif
#ifdef CHROMA
out vec3 vObj;
#endif
vec3 rotA(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
float sat01(float x){ return clamp(x,0.,1.); }
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
${RIGS[rig]}
void main(){
  vec3 p=deform(position);
  #ifdef CHROMA
  vObj=position;
  #endif
  #ifndef DEPTH_PASS
  vec3 t=normalize(abs(normal.y)<.9?cross(normal,vec3(0.,1.,0.)):cross(normal,vec3(1.,0.,0.))), b=cross(normal,t);
  const float e=.0025;
  vec3 dt=deform(position+t*e)-p, db=deform(position+b*e)-p; vec3 n=cross(dt,db);
  n=dot(n,n)>0.?normalize(n):normal;
  vN=rotQ(iQ,n); vUv=uv; vMisc=vec4(aRig.y>6.5&&aRig.y<7.5?aRig.w:0.,iC.z,iC.w,aRig.x);
  #ifdef TINT
  vTint=iD;
  #endif
  #else
  vN=vec3(0.); vUv=uv; vMisc=vec4(0.);
  #ifdef TINT
  vTint=iD;
  #endif
  #endif
  vPart=int(aRig.y+.5);
  vWp=iA.xyz+rotQ(iQ,p*iA.w);
  #ifdef DEPTH_PASS
  gl_Position=uShadowVP*vec4(vWp,1.);
  #else
  gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.);
  #endif
}`

const FRAG = /* glsl */ `
${GLSL_NOISE}
${GLSL_WATER}
uniform sampler2D uT0,uT1,uT2,uDet; uniform vec4 uDetP; uniform vec4 uLook; uniform vec3 uGlowCol; // look: emission, velvet sheen, wet coat, silver uniform float uFade;
in vec3 vWp, vN; in vec2 vUv; in vec4 vMisc; flat in int vPart;
#ifdef CHROMA
uniform vec4 uChroma; // passing-cloud strength, speed, scale, skin raised in camouflage
in vec3 vObj;
#endif
#ifdef TINT
in vec4 vTint;
#endif
out vec4 o;
float dec(float x){ x=x*2.-1.; return 2.*x*abs(x); }
void main(){
  vec3 V=normalize(uCam-vWp); float dist=length(uCam-vWp); vec2 uv=vUv;
  if(vPart==7&&vMisc.x>0.){ // the iris sits behind a clear dome: slide it under the cornea as the view tilts
    vec3 g=normalize(vN), a1=dFdx(vWp), a2=dFdy(vWp), q2=cross(a2,g), q1=cross(g,a1); vec2 d1=dFdx(uv), d2=dFdy(uv); vec3 T=q2*d1.x+q1*d2.x, B=q2*d1.y+q1*d2.y; float sg=dot(a1,q2)<0.?-1.:1.;
    float lt=length(T), lb=length(B); if(lt>1e-14&&lb>1e-14) uv-=sg*vMisc.x*.30*vec2(dot(V,T)/lt,dot(V,B)/lb)/(abs(dot(V,g))+.45); }
  vec4 t0=texture(uT0,uv), t1=texture(uT1,uv), t2=texture(uT2,uv);
  float dith=ign(gl_FragCoord.xy);
  float al=t0.a;
  #ifdef A2C
  float aw=max(fwidth(al),.02); 
  if(vPart!=0){ if(al<.02) discard; }
  #endif
  vec3 ng=normalize(vN); vec3 alb=t0.rgb*t0.rgb;
  vec2 sl=vec2(dec(t1.x),dec(t1.y));
  float rough=t1.z;
  if(vPart!=7&&uDetP.z>0.){ // tiled micro relief, only visible up close
    float k=uDetP.z*exp(-dist*uDetP.w); vec4 d1=texture(uDet,vUv*uDetP.xy); sl+=(d1.xy-.5)*k*2.; alb*=mix(1.,.72+.56*d1.z,min(k*2.,1.)*.5); rough=sat(rough+(d1.z-.5)*.25*min(k*2.,1.)); }
  float glow=max(vMisc.z,0.);
  if(vPart!=7){ vec2 id=fract(vMisc.y*vec2(7.13,17.77)+.37)-.5; alb*=(1.+id.x*.20)*(1.+id.y*vec3(.10,.0,-.12)); } // no two alike
  #ifdef CHROMA
  if(vPart!=7){ // chromatophores: dark clouds drift over the skin, and at rest it takes on the colours of the floor
    float camo=sat(-vMisc.z), tc=uTime*uChroma.y; vec3 cu=vObj*uChroma.z*1.4; float cl=vnoise(cu*3.+vec3(vMisc.y*9.,0.,tc*.6)), fl=.5+.5*sin(cu.z*7.+cu.y*3.+tc*4.+cl*5.);
    alb*=1.-uChroma.x*(1.-camo)*smoothstep(.35,.8,cl*.6+fl*.4);
    float g1=vnoise(vWp*2.3), g2=vnoise(vWp*9.+4.), g3=vnoise(vObj*110.); float lu=lum(alb); vec3 fl1=mix(vec3(.42,.34,.23),vec3(.10,.085,.05),smoothstep(.35,.62,g1*.6+g2*.3+g3*.15)); fl1=mix(fl1,vec3(.20,.10,.115),smoothstep(.62,.78,vnoise(vWp*5.+9.))*.6);
    alb=mix(alb,fl1*vec3(.92,.80,.66)*(.42+.75*g3)*(.7+lu*.9),camo*.92); sl+=(vec2(vnoise(vObj*85.),vnoise(vObj*85.+7.))-.5)*uChroma.w*camo; rough=mix(rough,.8,camo); }
  #endif
  vec3 n=perturb(ng,vWp,vUv,sl);
  // widen highlights where the normal varies faster than a pixel
  vec3 dx=dFdx(n), dy=dFdy(n); rough=sqrt(sat(rough*rough+min((dot(dx,dx)+dot(dy,dy))*.35,.18)));
  #ifdef TINT
  alb=mix(alb,alb*vTint.rgb*2.,vTint.a);
  #endif
  Surf s; s.albedo=alb; s.n=n; s.rough=max(rough,.045); s.metal=t1.w; s.ao=t2.x; s.trans=t2.y; s.irid=t2.z; s.sheen=uLook.y; s.emis=vec3(0.);
  if(vPart==7){ s.metal=0.; s.irid=0.; }
  s.emis=alb*t2.w*uLook.x*(1.+uNight) + uGlowCol*glow*(.12+pow(1.-sat(dot(n,V)),3.)*1.1);
  vec3 col=shade(s,vWp,ng,dith);
  if(uRoom<.5&&vPart!=7&&vWp.y<0.){
    vec3 dw=downwell(vWp.y), R=reflect(-V,n); float nv=sat(dot(n,V));
    // guanine mirrors: stacked plates throw the bright surface back over a wide cone, so flanks read as metal and not as blue paint
    // each plate is read at twice its tilt: a few scales catch the surface, their neighbours hold the dark below
    if(s.metal>.03){ float up=reflect(-V,normalize(2.*n-ng)).y*.5+.5, u2=up*up; col+=alb*s.metal*s.ao*dw*(uAmbE+uSunE*.42)*(u2*u2*2.0+.026)*uLook.w; }
    // the film of mucus over living skin: a tight highlight and a grazing reflection that ignore scale relief
    if(uLook.z>0.){ vec3 nc=normalize(mix(ng,n,.45)); float cv=sat(dot(nc,V)), f=.035+.965*pow(1.-cv,5.), nh=max(dot(nc,normalize(uSunDir+V)),0.), k=uLook.z*mix(.35,1.,s.ao)*(1.-.6*t2.y);
      col+=k*(uSunE*dw*(min(ggx(nh,.035),16.)*.040+ggx(nh,.16)*.018)*(f*6.+.35)*sat(dot(nc,uSunDir)*2.)*(.55+.9*t1.z) + envWater(vWp,reflect(-V,nc),.35)*f*.8); }
  }
  if(vPart==7){ // wet cornea: a second clear highlight over the painted iris
    vec3 R=reflect(-V,ng); vec3 H=normalize(uSunDir+V); float f=.03+.45*pow(1.-sat(dot(ng,V)),5.);
    col+=uSunE*downwell(vWp.y)*min(ggx(max(dot(ng,H),0.),.02)*.25,9.)*.12*step(0.,dot(ng,uSunDir)) + envWater(vWp,R,.05)*f*mix(.7,3.2,smoothstep(.40,.80,R.y));
  }
  col=applyWater(col,vWp);
  #ifdef A2C
  al = vPart==0||vPart==7||vPart==8 ? 1. : sat(al+(al>.04&&al<.97?(dith-.5)*.26:0.)); // coverage has few steps, so blur them with noise
  o=vec4(col,al);
  #else
  o=vec4(col,1.);
  #endif
}`
const DEPTH_FRAG = /* glsl */ `
uniform sampler2D uT0; in vec2 vUv; flat in int vPart; out vec4 o;
void main(){ if(vPart!=0&&vPart!=7&&vPart!=8&&texture(uT0,vUv).a<.45) discard; o=vec4(1.); }`

export interface FishLook {
  wave: [number, number, number, number]; fins: [number, number, number, number]
  detail?: [number, number, number, number]  // tile u, tile v, strength, fade per metre
  emis?: number; sheen?: number; tint?: boolean
  coat?: number; silver?: number              // wet film over the skin; how brightly mirror scales return the surface
  arm?: [number, number, number, number]      // arms rig: rest splay, floor below the origin, sit angle at the base, web pulse
  chroma?: [number, number, number, number]   // living colour: cloud strength, speed, scale, roughness raised in camouflage
}
const COAT: Partial<Record<RigKind, number>> = { shark: .55, eel: .6, ray: .38, mola: .5, whale: .5, turtle: .35 }
export const SHADOW_VP = { value: null as unknown }

export function fishMaterials(rig: Exclude<RigKind, 'jelly'>, skin: Skin, look: FishLook, det: Texture | null) {
  const own = {
    uT0: { value: skin.t0 }, uT1: { value: skin.t1 }, uT2: { value: skin.t2 }, uDet: { value: det },
    uDetP: { value: new Vector4(...(look.detail ?? [1, 1, 0, 1])) }, uLook: { value: new Vector4(look.emis ?? 1, look.sheen ?? 0, look.coat ?? COAT[rig] ?? 0, look.silver ?? 1) },
    uWaveP: { value: new Vector4(...look.wave) }, uFinP: { value: new Vector4(...look.fins) }, uGlowCol: { value: new Vector3(0.25, 0.85, 1.0) }, uFade: { value: 1 }, uArmP: { value: new Vector4(...(look.arm ?? [.2, 0, .6, 0])) }, uChroma: { value: new Vector4(...(look.chroma ?? [0, 0, 1, 0])) },
  }
  const defines: Record<string, string> = { A2C: '' }; if (look.tint) defines.TINT = ''; if (look.chroma) defines.CHROMA = ''
  const color = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FISH_VERT(rig), fragmentShader: FRAG, uniforms: { ...W, ...own }, defines: { ...defines }, side: FrontSide, alphaToCoverage: true, blending: NoBlending })
  const depth = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FISH_VERT(rig), fragmentShader: DEPTH_FRAG, uniforms: { ...own, uShadowVP: SHADOW_VP, uTime: W.uTime }, defines: { ...defines, DEPTH_PASS: '' }, side: FrontSide, colorWrite: false, blending: NoBlending })
  const setSkin = (s: Skin) => { own.uT0.value = s.t0; own.uT1.value = s.t1; own.uT2.value = s.t2 }
  return { color, depth, own, setSkin }
}
export type FishMats = ReturnType<typeof fishMaterials>
