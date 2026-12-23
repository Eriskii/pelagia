import { FrontSide, GLSL3, NoBlending, ShaderMaterial } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_LIFE, LIFE } from './terrain'
import { GLSL_FIELD, type Field } from './height'
import { GLSL_GROUND } from './ground'
import { SHADOW_VP } from '../fish/kit/material'
import { GLSL_SKIN, type Skins } from './skin'
import type { Tiles } from './tiles'

const VERT = /* glsl */ `
${GLSL_NOISE}
in vec4 aCol, iP, iQ, iT; 
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
#ifdef DEPTH_PASS
uniform mat4 uShadowVP; void main(){ gl_Position=uShadowVP*vec4(iP.xyz+rotQ(iQ,position*iP.w),1.); }
#else
uniform vec3 uCam; out vec3 vWp, vN; out vec4 vC; out float vGr; out vec2 vL; flat out vec3 vT;
${GLSL_FIELD}
${GLSL_GROUND}
${GLSL_LIFE}
void main(){ vec3 wp=iP.xyz+rotQ(iQ,position*iP.w); vWp=wp; vN=rotQ(iQ,normal); vL=lifeAt(wp.xz);
  #ifdef PLAIN // carved by hand, so its hollows are guessed from the grain of the stone
  { float g=fbm(wp*.55,3); vC=vec4(sat(.52+g*.9),sat(.84+g*.5),.5,aCol.a); vT=vec3(1.); }
  #else
  vC=aCol; vT=iT.rgb;
  #endif
 
  vec2 u=fieldUV(wp.xz); vec4 m=textureLod(uMT,u,0.); float d=distance(wp,uCam), b=fieldH(wp.xz); vGr=wp.y-b; if(d<60.&&vGr<3.) vGr-=groundOff(wp.xz,b,textureLod(uNT,u,0.).xy,m.r,m.b*2.-1.,d,-1.).y;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }
#endif`
const FRAG = /* glsl */ `
${GLSL_NOISE}
${GLSL_WATER}
${GLSL_SKIN}
uniform sampler2D uRA,uMT,uSandA,uSandN; in vec3 vWp, vN; in vec4 vC; in float vGr; in vec2 vL; flat in vec3 vT; out vec4 o;
vec3 sq(vec3 c){ return c*c; }
void main(){
  vec3 p=vWp, N=normalize(vN), dx=dFdx(p), dy=dFdy(p); float dist=distance(p,uCam), cav=vC.r; vec4 mt=texture(uMT,p.xz/${'${WORLD}'}+.5);
  vec2 q=p.xz, z=vec2(texture(uRA,q*.0137+vec2(.1,p.y*.021)).r+.62,texture(uRA,mat2(.4536,.8912,-.8912,.4536)*q*.031+vec2(p.y*.037,.6)).b*.5+.5);
  float reef=max(mt.g,smoothstep(.2,.6,mt.r)*.35)*smoothstep(-70.,-30.,p.y); Skin k=rockSkin(p,N,cav,reef*sat(.4+vC.a),smoothstep(.05,.45,1.-mt.b*2.),sat(z),dist,dx,dy);
  float hol=vC.g*mix(.55,1.,smoothstep(.1,.7,cav)); vec3 c=k.c*mix(vec3(.50,.45,.48),vec3(1.08),smoothstep(.15,.8,hol))*vT; vec3 n=normalize(N+k.dn*.95); float l0=lum(c);
  c=mix(c,vec3(l0*1.3+.02)*vec3(1.05,1.,.9),smoothstep(.75,1.,cav)*.2);
  c=mix(c*1.,c*vec3(.72,.70,.78),smoothstep(.45,.1,vC.a)*.6);                                                     // little grows where the light never comes
  vec3 dead=vec3(l0)*vec3(1.85,1.9,1.85)+.10; c=mix(dead*mix(.4,1.,hol),c,mix(1.,vL.x,smoothstep(.1,.4,mt.g)));
  float ao=mix(1.,k.ao,.85)*mix(.45,1.,hol)*sqrt(max(vC.a,0.))*mix(vC.a,1.,.35)*mix(.5,1.,smoothstep(-.02,.55,vGr)), rough=k.r;
  // sand lies against the foot, in the lap of ledges and in the low pockets
  vec4 sa=texture(uSandA,q*.53), sn=texture(uSandN,q*.53); float s=smoothstep(.10,-.06,vGr-(k.h-.5)*.30)*smoothstep(.55,.15,mt.r)*smoothstep(-.2,.35,N.y); s=max(s,smoothstep(.86,.98,N.y)*smoothstep(.56,.26,k.h+cav*.28)*smoothstep(.35,.75,z.y)*.8);
  if(s>.01){ vec3 sc=sq(sa.rgb)*.72*mix(vec3(1.),vec3(.50,.47,.50),smoothstep(-55.,-120.,p.y)); s=smoothstep(.25,.85,s+(sa.a-.5)*.4-(k.h-.5)*.5); sc=mix(sc*mix(vec3(.62,.58,.48),vec3(.9),s),sc,smoothstep(.6,1.,s)); c=mix(c,sc,s); n=normalize(mix(n,normalize(N+vec3((sn.x-.5)*1.5,.6,(sn.y-.5)*1.5)),s)); rough=mix(rough,.93,s); }
  if(p.y>-.6){ float wet=smoothstep(2.4,.3,p.y); c=mix(c,srgb(0x8A8274)*(.45+k.h),smoothstep(-.4,1.2,p.y)*.8); c*=mix(1.,.45,wet); rough=mix(rough,.35,wet); }
  vec3 V=normalize(uCam-p); if(dot(n,V)<0.) n=normalize(n+V*(-dot(n,V)+.02));
  Surf u; u.albedo=sat(c); u.n=n; u.rough=clamp(rough,.2,1.); u.metal=0.; u.ao=ao; u.trans=0.; u.irid=0.; u.sheen=0.; u.emis=vec3(.25,.9,.8)*vL.y*.35*mt.g;
  o=vec4(applyWater(shade(u,p,N,ign(gl_FragCoord.xy)),p),1.);
}`
import { WORLD } from './height'
export function rockMaterials(f: Field, t: Tiles, k: Skins, plain = false) {
  const defines: Record<string, string> = plain ? { PLAIN: '' } : {}
  const uniforms = { ...W, ...LIFE, uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uGA: { value: k.a }, uGN: { value: k.n }, uSandA: { value: t.sand.a }, uSandN: { value: t.sand.n } }
  const color = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG.replace('${WORLD}', WORLD.toFixed(1)), uniforms, defines, side: FrontSide, blending: NoBlending })
  const depth = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }', uniforms: { uShadowVP: SHADOW_VP }, defines: { DEPTH_PASS: '' }, side: FrontSide, colorWrite: false, blending: NoBlending })
  return { color, depth }
}
