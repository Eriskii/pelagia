import { DoubleSide, FrontSide, GLSL3, NoBlending, ShaderMaterial, Texture } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_LIFE, LIFE } from './terrain'
import { GLSL_FIELD, SEABED, type Field } from './height'
import { GLSL_GROUND } from './ground'
import { SHADOW_VP } from '../fish/kit/material'
import type { Tex } from './props'
import { CORAL, LAYERS } from './coraltex'
import type { Tiles } from './tiles'

/** How everything rooted to the bottom is drawn: corals, sponges, fans, kelp, timber and loose rock. */
const VERT = /* glsl */ `
#if KIND==7
${GLSL_NOISE}
#endif
in vec4 aCol; in vec2 aSway, aTip; in vec4 iP, iQ, iT; uniform float uTime, uTexS, uR; uniform vec4 uPlayer; uniform vec3 uPlayerVel;
out vec3 vWp, vN, vOb, vNo; out vec4 vCol; out float vGr; out vec2 vUv, vLg; flat out vec4 vQ; flat out float vSeed; flat out float vFl; out vec2 vTip;
#ifdef DEPTH_PASS
uniform mat4 uShadowVP;
#else
${GLSL_LIFE}
uniform vec3 uCam; uniform float uCut; uniform vec2 uFade; uniform vec3 uThin;
#if KIND==5
${GLSL_FIELD}
${GLSL_GROUND}
#endif
#endif
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  float s=iP.w; vec3 ro=iP.xyz;
  #if defined(FADE) && !defined(DEPTH_PASS)
  { float d=distance(ro,uCam), th=mix(1.12,uThin.z,smoothstep(uThin.x,uThin.y,d)); s*=(1.-smoothstep(uFade.x,uFade.y,d))*(uThin.z<0. ? 1.-smoothstep(uThin.x,uThin.y,d/s) : smoothstep(th,th-.12,iT.w)); if(s<=.001){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  #endif
  #if !defined(DEPTH_PASS) && KIND!=5 && KIND!=3
  if(uCut>.01&&uR>0.){ // a colony between the lens and the player draws in on itself, whole, rather than turning to dots
    float R=uR*s; vec3 c=ro+rotQ(iQ,vec3(0.,R*.45,0.)), ab=uPlayer.xyz-uCam, w=c-uCam; float t=clamp(dot(w,ab)/dot(ab,ab),0.,1.), d=length(w-ab*t); s*=mix(1.,max(smoothstep(R*.55+uPlayer.w*.6,R*1.1+uPlayer.w*1.05+.12,d),smoothstep(.80,1.,t)),uCut); }
  #endif
  vec3 wp=ro+rotQ(iQ,position*s);
  if(aSway.x>0.){ // the whole reef breathes with the passing swell
    float k=aSway.x*iP.w, damp=exp(min(ro.y,0.)*.018); 
    #if KIND==7
    float ph=uTime*.95-dot(ro.xz,vec2(.8,.6))*.75+iT.w*.7+vnoise(ro.xz*.21)*4.;  // waves of it, rolling across the meadow
    #else
    float ph=uTime*.82-dot(ro.xz,vec2(.8,.6))*.10+iT.w*1.3;
    #endif
    
    float a=sin(ph)+.35*sin(ph*2.13+1.)+.25; vec2 d=vec2(.8,.6)*a*.62*damp+vec2(-.6,.8)*sin(ph*.61+iT.w*6.)*.22; d+=vec2(sin(uTime*1.9+wp.y*2.1+wp.x*3.7),cos(uTime*1.6+wp.y*2.6+wp.z*3.1))*.10;
    vec3 of=vec3(d.x,0.,d.y)*k; of.y-=dot(of.xz,of.xz)/(max(wp.y-ro.y,.2))*.5*min(1.,k);
    vec3 v=wp-uPlayer.xyz; float r=uPlayer.w*1.5+.25, l=length(v); float f=max(0.,1.-l/r); of+=(v/max(l,.01)*r*.55+uPlayerVel*.10)*f*f*min(k*4.,1.);
    wp+=of; }
  #if !defined(DEPTH_PASS) && KIND==3
  if(uCut>.01){ vec3 ab=uPlayer.xyz-uCam, w=wp-uCam; float t=clamp(dot(w,ab)/dot(ab,ab),0.,.93); vec3 e=w-ab*t; float r=length(e), R=uPlayer.w*1.3+.35; wp+=e/max(r,.01)*max(0.,1.-r/R)*R*.8*uCut; }
  #endif
  #ifdef DEPTH_PASS
  gl_Position=uShadowVP*vec4(wp,1.); vUv=uv; vWp=wp;
  #else
  vWp=wp; vN=rotQ(iQ,normal); vNo=normal; vOb=position*iP.w*uTexS+iT.w*17.; vUv=uv; vQ=iQ; vSeed=iT.w; vCol=vec4(mix(aCol.rgb*iT.rgb,aCol.rgb*mix(vec3(1.),iT.rgb/max(max(iT.r,iT.g),max(iT.b,.01)),.35),aTip.y),aCol.a); vTip=aTip; vec2 lf=lifeAt(ro.xz); vLg=vec2(lf.x,aSway.y); vFl=lf.y; vGr=9.;
  #if KIND==5
  { vec2 u=fieldUV(wp.xz); vec4 m=textureLod(uMT,u,0.); float d=distance(wp,uCam), b=fieldH(wp.xz); vGr=wp.y-b; if(d<70.&&vGr<4.) vGr-=groundOff(wp.xz,b,textureLod(uNT,u,0.).xy,m.r,m.b*2.-1.,d,-1.).y; }
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  #endif
}`
const FRAG = /* glsl */ `
${GLSL_NOISE}
${GLSL_WATER}
uniform sampler2D uTA,uTN; uniform sampler2DArray uCo; uniform float uLy,uTexS,uR; uniform vec3 uTip; uniform vec4 uCup; in vec2 vTip; uniform vec4 uM; // bump, rough, trans, fluorescence
#if KIND==5
uniform sampler2D uRA,uRB;
#endif
uniform float uLifeK;
uniform float uCut; in float vGr; in vec3 vWp, vN, vOb, vNo; in vec4 vCol; in vec2 vUv, vLg; flat in vec4 vQ; flat in float vSeed; flat in float vFl; out vec4 o;
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  #if KIND==5  // big rock between the lens and the player opens in a round window
  if(uCut>.01){ vec3 ab=uPlayer.xyz-uCam, w=vWp-uCam; float L2=dot(ab,ab), t=dot(w,ab)/L2; if(t<.9){ float r=length(w-ab*max(t,0.)), R=uPlayer.w*1.15*smoothstep(0.,.8,t)+sqrt(L2)*.16; float cut=(1.-smoothstep(R*.92,R*1.12,r))*smoothstep(.9,.80,t)*uCut; if(cut>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; } }
  #endif
  vec3 ng=normalize(vN), n=ng; vec3 alb=vCol.rgb; float ao=vCol.a, rough=uM.y, al=1., cav=1.; float dist=distance(vWp,uCam), glowK=1.;
  #ifdef TWO
  if(dot(ng,uCam-vWp)<0.) n=ng=-ng;
  #endif
  #if KIND==1  // triplanar
    vec3 no=normalize(vNo), aw=pow(abs(no),vec3(4.)); aw/=aw.x+aw.y+aw.z; vec3 d=vec3(0.); float h=0.,ta=0.,tr=0.; vec3 tc=vec3(0.);
    for(int i=0;i<3;i++){ float w=i==0?aw.x:i==1?aw.y:aw.z; if(w<.04) continue; vec2 q=i==0?vOb.zy:i==1?vOb.xz:vOb.xy; vec4 a=texture(uTA,q), b=texture(uTN,q); vec2 g=(b.xy-.5)*2.; tc+=w*a.rgb*a.rgb; h+=w*a.a; ta+=w*b.w; tr+=w*b.z; d+=w*(i==0?vec3(0.,g.y,g.x):i==1?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.)); }
    n=normalize(ng+rotQ(vQ,d)*uM.x); alb*=tc*ROCKK; ao*=ta; rough*=mix(.85,1.1,tr);
    float lum0=lum(tc);
  #endif
  #if KIND==6  // living skin: cups, valleys, pores or polyps, with everything a colony gathers as it ages
    { vec3 no=normalize(vNo), aw=pow(abs(no),vec3(5.)); aw/=aw.x+aw.y+aw.z; aw=max(aw-.06,0.); aw/=aw.x+aw.y+aw.z; vec3 dx=dFdx(vOb), dy=dFdy(vOb), d=vec3(0.); float h=0.,k=0.; vec4 t; vec2 g;
      if(aw.x>0.){ t=textureGrad(uCo,vec3(vOb.zy,uLy),dx.zy,dy.zy); g=t.xy*2.-1.; d+=aw.x*vec3(0.,g.y,g.x); h+=aw.x*t.z; k+=aw.x*t.w; }
      if(aw.y>0.){ t=textureGrad(uCo,vec3(vOb.xz,uLy),dx.xz,dy.xz); g=t.xy*2.-1.; d+=aw.y*vec3(g.x,0.,g.y); h+=aw.y*t.z; k+=aw.y*t.w; }
      if(aw.z>0.){ t=textureGrad(uCo,vec3(vOb.xy,uLy),dx.xy,dy.xy); g=t.xy*2.-1.; d+=aw.z*vec3(g.x,g.y,0.); h+=aw.z*t.z; k+=aw.z*t.w; }
      vec3 mo=vOb/uTexS*.62+vSeed*9.; vec4 m=texture(uCo,vec3(mo.x+mo.y*.71,mo.z-mo.y*.62,7.)), f=texture(uCo,vec3(vec2(mo.z+mo.y*.5,mo.x-mo.y*.8)*3.7,7.));
      float nw=max(vTip.x,0.), age=max(-vTip.x,0.), own=vTip.y, s2=fract(vSeed*57.31);
      vec3 b0=mix(vec3(lum(vCol.rgb)),vCol.rgb,mix(.74,1.,own)), c=b0*mix(vec3(1.10,.98,.90),vec3(.92,1.0,1.06),m.w)*(.74+.52*m.z)*(.86+.28*f.w);
      c=mix(mix(c*.34,uCup.rgb*(.6+.5*m.w),uCup.w),c*1.14,smoothstep(.12,.80,k));
      vec3 tc=mix(uTip*.82,sat(b0*2.1+.04),.55); c=mix(c,tc*(.55+.42*k),nw*nw*.85+nw*.08);
      // what the living edge has left behind: turf and pink crust climb from the shaded base, and into old wounds
      float wound=s2<.42&&uR>.36?smoothstep(.60,.70,m.z+f.w*.12+(s2-.2)*.3)*(1.-nw):0.; float tf=max(smoothstep(.34,.72,age+(f.z-.5)*.85*sat(age*4.)),wound);
      vec3 turf=mix(srgb(0x4A4430),srgb(0x8C8260),sat(f.w*.7+h*.4)); turf=mix(turf,srgb(0x9A7078),smoothstep(.56,.66,m.w)*.7); turf*=.6+.5*k;
      float lip=wound*(1.-wound)*4.; c=mix(c,turf,tf); c=mix(c,vec3(.60,.57,.50),lip*.55*(1.-own));
      alb=mix(c*mix(.60,.84,max(nw,tf)),b0*(.72+.42*k)*(.85+.3*f.w),own); glowK=(1.-tf)*(.4+.6*k)+.6*nw;
      float near=smoothstep(9.,2.,dist); n=normalize(ng+rotQ(vQ,d*mix(1.,.6,tf))*uM.x+rotQ(vQ,vec3(f.x-.5,0.,f.y-.5))*.5*near*uM.x);
      ao*=mix(1.,.40+.72*k,.85); rough=mix(rough*mix(1.08,.92,h),.95,tf); }
  #endif
  #if KIND==5  // reef rock: the same skin the ground wears, so boulders and bommies belong to it
    { vec3 aw=pow(abs(ng),vec3(5.)); aw/=aw.x+aw.y+aw.z; vec3 c=vec3(0.), d=vec3(0.); float h=0.,ta=0.,tr=0.,cv=0.; const float S=.385; float fine=smoothstep(7.,2.,dist);
      for(int i=0;i<3;i++){ float w=i==0?aw.x:i==1?aw.y:aw.z; if(w<.06) continue; vec2 q=i==0?vWp.zy:i==1?vWp.xz:vWp.xy; vec2 u=(q+vSeed*7.)*S; vec4 a=texture(uTA,u), b=texture(uTN,u), rr=texture(uRA,u*.52), rg=texture(uRB,u*.52); vec2 g=(b.xy-.5)*2.+rg.xy*.55; vec3 al=a.rgb*a.rgb; float f=fine*step(.45,w); if(f>0.){ vec4 a2=texture(uTA,u*4.37+.3), b2=texture(uTN,u*4.37+.3); al*=mix(1.,a2.a*a2.a*3.2+.25,f*.6); g+=(b2.xy-.5)*1.5*f; }
        c+=w*al; h+=w*a.a; ta+=w*b.w; tr+=w*b.z; cv+=w*rr.r; d+=w*(i==0?vec3(0.,g.y,g.x):i==1?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.)); }
      n=normalize(ng+d*uM.x); float cav=sat((cv+.62)*1.05), l1=lum(c); c*=mix(vec3(.34,.30,.33),vec3(1.12),smoothstep(.0,.75,cav)); c=mix(c,vec3(l1*1.5+.05)*vec3(1.05,1.,.88),smoothstep(.8,1.15,cav)*.35); c=mix(c,c*vec3(.55,.62,.72),smoothstep(-45.,-120.,vWp.y));
      if(vWp.y>-.6){ float wet=smoothstep(2.4,.3,vWp.y); c=mix(c,srgb(0x8A8274)*(.45+h),smoothstep(-.4,1.2,vWp.y)*.8); c*=mix(1.,.45,wet); tr=mix(tr,.35,wet); }
      // sand lies against the foot and in the lap of ledges
      float sandy=smoothstep(.10,-.02,vGr-(h-.45)*.16); sandy=max(sandy,smoothstep(.80,.97,n.y)*smoothstep(.55,.35,h)*smoothstep(1.6,.2,vGr)*.6); c=mix(c,vec3(.56,.48,.35)*(.75+.4*h)*mix(vec3(1.),vec3(.55,.52,.55),smoothstep(-55.,-120.,vWp.y)),sandy); n=normalize(mix(n,normalize(ng+vec3(0.,.5,0.)),sandy*.8));
      alb*=c; ao*=mix(1.,ta,.85)*mix(.36,1.,smoothstep(-.05,.62,cav))*mix(.55,1.,smoothstep(-.02,.40,vGr)); rough=mix(tr,.95,sandy); }
  #endif
  #if KIND==2  // sea fan net: every strand round, furred with polyps, thick ribs running up from the holdfast
    float t=texture(uTA,vUv).r, tw=max(fwidth(t),.05), sz=1.2/float(textureSize(uTA,0).x); al=smoothstep(.30-tw,.42+tw*.3,t+.10*smoothstep(.0,.6,fwidth(vUv.y)*60.)); if(al<.12) discard;
    vec2 gt=vec2(texture(uTA,vUv+vec2(sz,0.)).r-texture(uTA,vUv-vec2(sz,0.)).r,texture(uTA,vUv+vec2(0.,sz)).r-texture(uTA,vUv-vec2(0.,sz)).r); n=perturb(ng,vWp,vUv,-gt*2.2);
    float fz=texture(uCo,vec3(vUv*9.+vSeed,5.)).w, mz=texture(uCo,vec3(vUv*.8+vSeed*7.,7.)).w; alb*=(.55+.75*t)*(.8+.4*mz); alb=mix(alb,uTip*(.7+.5*fz),(1.-smoothstep(.42,.80,t))*.42+.12*fz); ao*=.75+.25*fz; if(mz>.70&&uM.w>0.) alb=mix(alb,srgb(0x6E6448),.75);
  #endif
  #if KIND==3  // kelp blade
    float x=vUv.x*2.-1.; float rib=exp(-x*x*60.); float wr=vnoise(vec2(vUv.y*9.+vSeed*50.,x*3.+vSeed*9.)), wr2=vnoise(vec2(vUv.y*40.,x*2.)); alb*=.72+.45*wr+.25*rib; alb=mix(alb,alb*vec3(1.35,.9,.5),smoothstep(.65,.9,wr)*.5); vec2 sl=vec2((wr2-.5)*.7,(wr-.5)*.6); n=perturb(ng,vWp,vUv,sl);
  #endif
  #if KIND==7  // seagrass: veined straps, older toward the tip, crusted there with tiny passengers
    { float x=vUv.x*2.-1., y=vUv.y, sd=vUv.x+vSeed*91.; vec2 q=vec2(x*1.6+vSeed*37.,y*26.+vSeed*50.); float n1=vnoise(q), n2=vnoise(q*vec2(1.7,3.3)+9.), near=smoothstep(7.,2.,dist);
      alb*=(.62+.55*y)*(1.+near*.22*sin(x*11.)*(1.-x*x)); alb=mix(alb,alb*vec3(1.35,1.05,.45),smoothstep(.35,.8,n2)*.5*y);
      float old=smoothstep(.72,1.02,y+(fract(vSeed*13.7+vTip.x)*.5-.22)+(n1-.5)*.22); alb=mix(alb,srgb(0x7E6238)*(.6+.6*n2),old*.85);
      float epi=smoothstep(.62,.80,n1*.6+n2*.4+y*.24-.10*near)*smoothstep(.25,.7,y); alb=mix(alb,mix(srgb(0xB8AE90),srgb(0xA88C88),n2),epi*.60); rough=mix(rough,.95,max(old,epi)); n=normalize(ng+vec3(0.,.55,0.)+rotQ(vQ,vec3(1.,0.,0.))*x*.35); }
  #endif
  #if KIND==4  // painted timber
    vec4 a=texture(uTA,vUv), b=texture(uTN,vUv); alb*=a.rgb*a.rgb*2.; n=perturb(ng,vWp,vUv,(b.xy-.5)*2.*uM.x); ao*=b.w;
  #endif
  vec3 V=normalize(uCam-vWp); if(dot(n,V)<0.&&dot(ng,V)>0.) n=normalize(n+V*(-dot(n,V)+.02));
  // a reef that has lost its algae is bone white; colour returns with the bloom
  float l0=lum(alb);
  #if KIND==6||KIND==2
  alb=max(mix(vec3(l0),alb,1.30),vec3(0.));
  #endif
  vec3 dead=vec3(.62,.64,.62)*(.35+.65*sat(l0*3.2)); alb=mix(dead,alb,mix(1.,vLg.x,uLifeK));
  
  Surf s; s.albedo=sat(alb); s.n=n; s.rough=clamp(rough,.15,1.); s.metal=0.; s.ao=ao; s.trans=uM.z; s.irid=0.; s.sheen=.12; 
  s.emis=alb*uM.w*glowK*downwell(vWp.y).b*(uAmbE.b*2.6)*mix(1.,vLg.x,uLifeK) + alb*vLg.y*(.55+uNight*1.2) + vec3(.35,.95,.85)*vFl*.55*uLifeK*(.3+alb);
  vec3 col=shade(s,vWp,ng,ign(gl_FragCoord.xy)); col=applyWater(col,vWp); o=vec4(col,al);
}`
const DFRAG = /* glsl */ `uniform sampler2D uTA; in vec2 vUv; in vec3 vWp; out vec4 o; void main(){
  #if KIND==2
  if(texture(uTA,vUv).r<.3) discard;
  #endif
  o=vec4(1.); }`

export interface Look { tex: Tex; ts: number; bump: number; rough: number; trans: number; fluor?: number; life?: number; r?: number; tip?: number; cup?: [number, number]; two?: boolean
  /** for things grown in great numbers: shrink away between these distances; and before that, between these, keep only this share (or, when that is negative: shrink away between these multiples of its own width) */ fade?: [number, number]; thin?: [number, number, number] }
const lin = (h: number) => [16, 8, 0].map(k => Math.pow(((h >> k) & 255) / 255, 2.2))
export function propMaterials(d: Look, t: Tiles, f?: Field) {
  const old: Partial<Record<Tex, [Texture | null, Texture | null, number]>> = { rock: [t.rock.a, t.rock.n, 1], reef: [t.rock.a, t.rock.n, f ? 5 : 1], sponge: [t.sponge.a, t.sponge.n, 1], net: [t.net, null, 2], plain: [null, null, 0], fan0: [t.fans[0], null, 2], fan1: [t.fans[1], null, 2], blade: [null, null, 3], grass: [null, null, 7], wood: [t.wood.a, t.wood.n, 4] }
  const [a, n, k] = old[d.tex] ?? [null, null, 6], ly = LAYERS[(d.tex === 'polyp' ? 'porites' : d.tex) as keyof typeof LAYERS] ?? 0
  if (f && k === 5 && SEABED.rock) return SEABED.rock
  const ground: Record<string, { value: unknown }> = f && k === 5 ? { uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uRB: { value: f.rel.b } } : {}, own = { ...ground, ...CORAL, uTA: { value: a }, uTN: { value: n }, uTexS: { value: d.ts }, uLy: { value: ly }, uR: { value: d.r ?? 0 }, uTip: { value: lin(d.tip ?? 0xEDE3CC) }, uCup: { value: [...lin(d.cup?.[0] ?? 0), d.cup?.[1] ?? 0] }, uM: { value: [d.bump, d.rough, d.trans, d.fluor ?? 0] }, uLifeK: { value: d.life ?? 1 }, uFade: { value: d.fade ?? [1e4, 2e4] }, uThin: { value: d.thin ?? [1e4, 2e4, 1] } }
  const defines = { KIND: k, ROCKK: d.tex === 'rock' ? (d.fluor ? '5.0' : '1.6') : '1.35' } as Record<string, unknown>, side = d.two ? DoubleSide : FrontSide; if (d.two) defines.TWO = ''; if (d.fade) defines.FADE = ''
  const color = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...W, ...LIFE, ...own }, defines, side, alphaToCoverage: k === 2, blending: NoBlending })
  const depth = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: DFRAG, uniforms: { uTime: W.uTime, uPlayer: W.uPlayer, uPlayerVel: W.uPlayerVel, ...own, uShadowVP: SHADOW_VP }, defines: { ...defines, DEPTH_PASS: '' }, side, colorWrite: false, blending: NoBlending })
  return { color, depth }
}
