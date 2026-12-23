import { CustomBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'

export type JellyKind = 'moon' | 'nettle' | 'comb'
const T = { outer: 0, inner: 1, arm: 2, thread: 3, gonad: 4, comb: 5, ear: 6 }

/** Instance channels
 *  a  xyz position, bell radius (comb jelly: half its length)
 *  b  direction the bell points (need not be unit length), pulse phase in cycles
 *  c  how the animal is moving, in bell radii per second (world axes): arms and threads stream behind it; w extra glow
 */
const VERT = (kind: JellyKind) => /* glsl */ `
in vec4 iA,iB,iC; in float aT; uniform float uTime; uniform vec3 uCam; out vec3 vW,vN,vK; flat out float vG,vGlow; out float vA; flat out int vT; const float TAU=6.2831853;
float h1(float x){ return fract(sin(x*127.1+iA.w*91.7)*43758.5453); }
float pulse(float ph){ float x=fract(ph); return x<.30?smoothstep(0.,.30,x):1.-smoothstep(.30,1.,x); }
mat3 M; 
vec3 stream(vec3 root, vec3 off, float t, float give){ // local offset from its root → world, bent back by the water it moves through, keeping its length
  vec3 d=M*off; float l=length(d); if(l<1e-4) return M*root; vec3 v=iC.xyz; float sp=length(v); v*=1./(1.+sp*.42); d=normalize(d/l-v*give*t)*l; return M*root+d; }
${kind === 'moon' ? /* glsl */ `
vec3 bell(float u, float a, float c, float inn){ float R=mix(1.,.76,c*smoothstep(.15,1.,u)); float th=min(u*mix(1.45,1.64,c),1.60); float lap=.5+.5*cos(a*8.); float r=sin(th)*R*(1.+(.020*lap-.012)*smoothstep(.82,1.,u)); float y=cos(th)*mix(.44,.66,c)-smoothstep(.82,1.,u)*(.075*(1.-c)-.02*lap);
  float thick=(.17*sqrt(max(1.-u*u,0.))+.012)*inn; return vec3(cos(a)*r*(1.-thick*.12),y-thick,sin(a)*r*(1.-thick*.12)); }
` : /* glsl */ `
vec3 bell(float u, float a, float c, float inn){ float lap=abs(cos(a*16.)), lob=.5+.5*cos(a*8.); float th=u*mix(1.50,1.98,c); float R=mix(1.,.90,c); float r=sin(th)*R*mix(1.,.97,lob*u*u); float y=cos(th)*mix(.66,.80,c)+.05*sin(u*3.14); y-=smoothstep(.90,1.,u)*(.075*lap); r+=smoothstep(.90,1.,u)*(.02-.05*c)*lap;
  float thick=(.13*sqrt(max(1.-u*u,0.))+.010)*inn; return vec3(cos(a)*r*(1.-thick*.35),y-thick,sin(a)*r*(1.-thick*.35)); }
`}
void side(vec3 p0, vec3 p1, float w, float wid, out vec3 p, out vec3 n){ vec3 wp=iA.xyz+p0*iA.w; float px=distance(wp,uCam)*.0009/iA.w; vA=min(1.,wid/px); wid=max(wid,px); // never thinner than a pixel: it fades instead
  vec3 tn=normalize(p1-p0), V=normalize(uCam-wp), s=normalize(cross(tn,V)); p=p0+s*w*wid; n=normalize(V*sqrt(max(1.-w*w*.9,.05))+s*w); }
${kind === 'comb' ? /* glsl */ `
// two soft lobes, flattened, open at the mouth end
vec3 lobe(float u, float a){ float th=u*3.14159; float cx=cos(a), cz=sin(a); float l2=cx*cx; float r=sin(th)*(.60+.10*smoothstep(.45,.85,u)*l2)*(1.-.10*smoothstep(.0,.3,.3-u)); float y=cos(th); y=y>0.?y*.95:y*mix(.62,1.12,l2); r*=1.-.32*smoothstep(.72,1.,u)*(1.-l2);
  float rows=cos(a*8.); r*=1.+.020*rows*smoothstep(.0,.2,u)*(1.-smoothstep(.75,.95,u)); float br=.03*sin(uTime*.7+iB.w*3.+u*3.)*smoothstep(.5,1.,u)*l2; return vec3(cx*(r+br),y,cz*r*.70); }
void main(){ vec3 q=position; vT=int(aT+.5); vK=q; vA=1.; vG=iB.w; vGlow=iC.w; vec3 up=normalize(iB.xyz), x=normalize(cross(vec3(.13,.02,1.),up)), z=cross(x,up); M=mat3(x,up,z); vec3 p,n=vec3(0.,1.,0.);
  if(vT<=1){ float a=q.y*TAU; float u=clamp(q.x,.004,.996); vec3 o=lobe(u,a), e=lobe(u+.004,a)-o, f=lobe(u,a+.01)-o; n=normalize(cross(f,e)); if(vT==1){ float g=.34+.10*sin(uTime*.6+iB.w); p=vec3(o.x*g*.55,o.y*.60+.18,o.z*g); } else p=o; }
  else if(vT==5){ float row=floor(q.z*.5+.01), sd=q.y*2.-1.; float a=(row+.5)/8.*TAU; float u=mix(.07,.80,q.x); float w=.019*smoothstep(0.,.08,q.x)*(1.-smoothstep(.93,1.,q.x)); vec3 o=lobe(u,a), e=lobe(u+.004,a)-o, f=lobe(u,a+.01)-o; n=normalize(cross(f,e)); vec3 s=normalize(f); float bt=sin(q.x*52.-uTime*7.-iB.w*2.); p=o+n*(.012+.016*(.5+.5*bt)*(1.-abs(sd)*.4))+s*sd*w; n=normalize(n+normalize(e)*bt*.6); }
  else { float a=(q.z<1.5?0.:3.14159)+(mod(q.z,2.)<.5?.95:-.95)+1.5708; float t=q.x; vec3 r0=lobe(.74,a)*.80; vec2 d=vec2(cos(a),sin(a)); float w=sin(uTime*1.6+q.z*2.+t*4.); p=r0+vec3(d.x*.05*t,-.26*t,d.y*.05*t)+vec3(-d.y,0.,d.x)*((q.y-.5)*.075*(1.-t*.8)+w*.05*t); n=normalize(vec3(d.x,.3,d.y)); }
  vW=iA.xyz+M*p*iA.w; vN=M*n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }` : /* glsl */ `
uniform vec2 uN; // how many threads, how wide
vec3 thread(float id, float t){ float c=pulse(iB.w), cl=pulse(iB.w-.10-.35*t); float n=uN.x; float a=(id+.5)/n*TAU+(h1(id)-.5)*.05; vec3 b=bell(1.,a,c,0.); vec2 d=vec2(cos(a),sin(a));
  ${kind === 'moon'
    ? 'float L=(.17+.20*h1(id+3.))*(1.+.35*cl); vec3 off=vec3(d.x*(.07*t+.12*cl*t),-L*t,d.y*(.07*t+.12*cl*t))+vec3(-d.y,0.,d.x)*(sin(uTime*1.1-t*5.+id*2.4)*.045*t); return stream(b,off,t,.55);'
    : `float L=4.6+3.6*h1(id+3.); float k1=id*2.399, s=t*L; float am=smoothstep(0.,.35,t);
     vec2 wv=vec2(sin(uTime*.62-s*1.15+k1),cos(uTime*.53-s*1.02+k1*1.3))*.26*am*(.5+t)+vec2(sin(uTime*.91-s*2.7+k1*3.),cos(uTime*.83-s*2.4+k1*2.))*.075*am;
     float rr=-.34*smoothstep(0.,.5,t)+.20*(cl-.4)*(1.-t)*smoothstep(0.,.1,t); vec3 off=vec3(d.x*rr+wv.x,-s*(1.-.05*am)+.10*cl*(1.-t),d.y*rr+wv.y); return stream(b,off,sqrt(t),.62);`} }
vec3 armLine(float id, float t){ float cl=pulse(iB.w-.12-.4*t); float a=id*TAU/4.+.4; vec2 d=vec2(cos(a),sin(a));
  ${kind === 'moon'
    ? 'float r=.07+.44*t-.12*t*t; vec3 off=vec3(d.x*r,-1.02*t-.10*cl*t,d.y*r)+vec3(d.x,0.,d.y)*.09*sin(uTime*.7-t*4.+id)*t; return stream(vec3(0.,.10+.12*pulse(iB.w),0.),off,t,.50);'
    : 'float s=t*4.1; vec2 wv=vec2(sin(uTime*.50-s*1.3+id*1.6),cos(uTime*.44-s*1.2+id*2.1))*.24*t; vec3 off=vec3(d.x*(.12+.10*sin(t*3.))+wv.x,-s+.12*cl*(1.-t),d.y*(.12+.10*sin(t*3.))+wv.y); return stream(vec3(0.,.30+.10*pulse(iB.w),0.),off,sqrt(t),.55);'} }
void main(){ vec3 q=position; vT=int(aT+.5); vK=q; vA=1.; vG=iB.w; vGlow=iC.w; vec3 up=normalize(iB.xyz), x=normalize(cross(vec3(.13,.02,1.),up)), z=cross(x,up); M=mat3(x,up,z); float c=pulse(iB.w); vec3 p,n=vec3(0.,1.,0.);
  if(vT<=1){ float a=q.y*TAU, inn=float(vT); p=bell(q.x,a,c,inn); float u=clamp(q.x,.02,.985); vec3 e=bell(u+.01,a,c,inn)-bell(u-.01,a,c,inn), f=bell(u,a+.01,c,inn)-bell(u,a-.01,c,inn); n=normalize(cross(f,e)); p=M*p; n=M*n; }
  else if(vT==4){ // horseshoe gonads lie under the crown of the bell
    float k=q.z, a=k*TAU/4.+.785; vec2 d=vec2(cos(a),sin(a)); float arc=(q.x-.5)*5.0+3.14159; float ca=cos(arc), sa=sin(arc); vec3 e1=vec3(d.x,0.,d.y), e2=vec3(-d.y,0.,d.x); float w=q.y*TAU; float ru=1.+.30*sin(arc*11.+k*2.)+.08*sin(arc*5.+k*5.); vec3 ctr=e1*(.285-.018*c)+(e1*ca+e2*sa)*.112*vec3(1.); float yb=bell(length(ctr.xz),a,c,1.).y-.035; vec3 o=(e1*ca+e2*sa); float tr=.025*sqrt(max(1.-pow(abs(q.x*2.-1.),6.),0.))*ru; vec3 along=-e1*sa+e2*ca; p=vec3(ctr.x,yb,ctr.z)+o*(cos(w)*tr*1.15+.010*sin(arc*7.+k*3.))+vec3(0.,sin(w)*tr*.7,0.)+along*.008*sin(arc*9.+w); n=normalize(o*cos(w)+vec3(0.,sin(w),0.)); p=M*p; n=M*n; }
  else if(vT==3){ float t=q.x; vec3 p0=thread(q.z,t), p1=thread(q.z,t+.012); float wid=uN.y*(1.-.75*t)*(1.+.35*sin(t*60.+q.z)); side(p0,p1,q.y,wid,p,n); }
  else { // mouth-arms: a midrib with two frilled margins
    float t=q.x, w=q.y, id=q.z; vec3 p0=armLine(id,t), p1=armLine(id,t+.012); vec3 tn=normalize(p1-p0); float a=id*TAU/4.+.4+${kind === 'moon' ? '0.' : 't*5.5'}; vec3 o=M*vec3(cos(a),0.,sin(a)); o=normalize(o-tn*dot(o,tn)); vec3 s=cross(tn,o);
    ${kind === 'moon' ? 'float wd=.115*(1.-.55*t)*smoothstep(-.12,.10,t)*sqrt(max(1.-pow(t,8.),0.)), fr=26.;' : 'float wd=.30*(1.-.80*t)*smoothstep(-.06,.12,t)*sqrt(max(1.-pow(t,8.),0.)), fr=74.;'}
    float e=w*w; float ph=t*fr+id*2.+uTime*.9; float sg=w<0.?1.7:0.; float ph2=ph+sg, ruf=(sin(ph2)+.42*sin(ph2*2.13+1.+sg)*abs(w))*e, sl=(cos(ph2)+.80*cos(ph2*2.13+1.+sg)*abs(w))*e; vec3 off=s*w*wd*(1.+.22*sin(ph2*.5+id))+o*(ruf*wd*.62+abs(w)*wd*.35)+tn*sl*wd*.22; p=p0+off; n=normalize(o*(1.-.3*e)-s*w*.6-tn*sl*1.15); }
  vW=iA.xyz+p*iA.w; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`}`

const FRAG = (kind: JellyKind) => /* glsl */ `
${GLSL_NOISE}
${GLSL_WATER}
in vec3 vW,vN,vK; flat in float vG,vGlow; in float vA; flat in int vT; out vec4 o;
void main(){
  vec3 n=normalize(vN), V=normalize(uCam-vW); if(dot(n,V)<0.) n=-n; float nv=sat(dot(n,V)); vec3 dw=downwell(vW.y);
  float mu=max(dot(-V,uSunDir),0.); float back=pow(mu,4.); vec3 sun=uSunE*dw*shadowTap(vW,3.,.3)*(.55+.55*caustic(vW,2.).g); vec3 L=sun*(.42+.35*max(n.y,0.))+uSunE*dw*back*1.4+uAmbE*dw*1.1; vec3 L1=L/max(lum(L),1e-4);
  float a=0.; vec3 c=vec3(.62,.74,.95), em=vec3(0.); float fr=pow(1.-nv,2.4); float gloss=0.;
  ${kind === 'moon' ? /* glsl */ `
  if(vT<=1){ float ang=vK.y*6.2831853, u=vK.x; float inn=float(vT); a=mix(.040+.34*fr,.030+.16*fr,inn); gloss=1.-inn;
    // canals run from the stomach to the rim, forking as they go
    float k16=abs(fract(vK.y*16.)-.5)*2., k48=abs(fract(vK.y*48.+.5*smoothstep(.4,.8,u))-.5)*2.; float wob=.10*sin(u*40.+floor(vK.y*16.)*7.); float ln=smoothstep(.90,.985,1.-abs(k16-.0+wob*.10))*smoothstep(.28,.40,u); float fk=smoothstep(.86,.97,1.-k48)*smoothstep(.50,.72,u); a+=(ln*.11+fk*.075)*mix(.35,1.,inn)*(1.-smoothstep(.96,1.,u));
    a+=smoothstep(.945,.99,u)*.26; float rh=smoothstep(.995,1.,cos(ang*8.))*smoothstep(.93,.97,u); a+=rh*.5; c=mix(c,vec3(.95,.80,.70),rh);
    float st=vnoise(vec3(cos(ang)*u*22.,sin(ang)*u*22.,vG*.01)); a*=.86+.28*st; float mil=smoothstep(.75,.0,u)*inn; a+=mil*.05; c=mix(c,vec3(.80,.78,.96),mil*.5);
    // the four stomach pouches show through as clearer, faintly pink rounds, and the margin carries a fine fringe of folds
    float qa=(fract(vK.y*4.)-.5)*1.5708; float pd=length(vec2(u*cos(qa)-.195,u*sin(qa))); float pch=smoothstep(.094,.074,pd)*inn; a+=pch*.09; c=mix(c,vec3(.96,.70,.84),pch*.55); a+=smoothstep(.90,.985,u)*.10*(.5+.5*sin(ang*104.)); }
  else if(vT==4){ float arc=vK.x*5., f1=.5+.5*sin(arc*34.+vnoise(vK*vec3(30.,5.,3.))*5.), g=vnoise(vK*vec3(150.,26.,3.)); a=.30+.26*f1+.20*fr+.10*g; c=mix(vec3(.88,.50,.74),vec3(.66,.42,.80),vnoise(vK*vec3(12.,3.,3.))); c=mix(c,vec3(.98,.84,.92),f1*.45+.2*g); c*=.72+.4*f1; }
  else if(vT==2){ float t=vK.x, e=abs(vK.y); float fz=.5+.5*sin(t*150.+vK.y*5.+vnoise(vec3(t*24.,vK.y*3.,vK.z))*7.); a=(.14+.16*e*e+.24*fr)*(1.-.55*t)*(.72+.5*fz*e+.1); a+=smoothstep(.22,.05,e)*.16*(1.-t); a*=1.-smoothstep(.80,1.,e)*(1.-fz)*.75; c=mix(vec3(.86,.82,.98),vec3(.98,.86,.92),e); float bd=smoothstep(.55,.8,vnoise(vec3(t*70.,vK.y*7.,vK.z*5.)))*e; a+=bd*.16*(1.-t*.6); }
  else { a=(.26+.25*abs(vK.y))*(1.-vK.x*.72); c=vec3(.80,.84,.98); }` : kind === 'nettle' ? /* glsl */ `
  vec3 gold=vec3(.90,.44,.085), rust=vec3(.42,.085,.022), honey=vec3(.98,.66,.25);
  if(vT<=1){ float ang=vK.y*6.2831853, u=vK.x, inn=float(vT); gloss=1.-inn; vec2 q=vec2(cos(ang),sin(ang))*u; float n1=fbm(vec3(q*4.,vG*.01),4), n2=vnoise(vec3(q*34.,1.));
    c=mix(honey,gold,smoothstep(.0,.55,u)); c=mix(c,rust*1.3,smoothstep(.70,1.,u)*.45);
    float f=abs(fract(vK.y*16.+.5)-.5)*2.; float wd=mix(.05,.62,smoothstep(.12,.95,u)); float ray=smoothstep(wd,wd*.35,f+n1*.35+.10*sin(u*30.+floor(vK.y*16.)*4.)*(1.-u))*smoothstep(.10,.30,u)*(1.-.45*smoothstep(.86,.97,u)); float mid=smoothstep(.10,.02,f)*smoothstep(.15,.3,u); c=mix(c,rust,ray*.72*(.75+.4*n2)); c=mix(c,honey,mid*.35);
    float fre=smoothstep(.70,.85,vnoise(vec3(q*52.,3.))); c=mix(c,vec3(1.,.86,.60),fre*.14); a=mix(.44,.30,inn)+.42*fr+ray*.20; a*=.88+.22*n2; float lap=smoothstep(.93,.99,u); c=mix(c,rust*1.1,lap*.6); a+=lap*.16; a=min(a,.94); }
  else if(vT==2){ float t=vK.x, e=abs(vK.y); float n2=vnoise(vec3(t*60.,vK.y*6.,vK.z*4.)), n3=vnoise(vec3(t*340.,vK.y*16.,vK.z*4.)); float fz=.5+.5*sin(t*380.+vK.y*7.+n2*3.); c=mix(vec3(.98,.74,.48),vec3(1.,.92,.80),e*.7+.25*n2); c*=.70+.34*fz*e+.16*n3; c=mix(c,vec3(.95,.55,.25),smoothstep(.35,.0,e)*.45); a=(.30+.22*e*e+.26*fr)*(1.-.72*t)*(.62+.36*n2+.30*fz*e+.12*n3); a*=1.-smoothstep(.72,1.,e+.25*(n3-.5))*(1.-.8*fz)*.85; }
  else if(vT==4){ a=.55; c=honey; }
  else { float t=vK.x; c=mix(vec3(.40,.055,.030),vec3(.62,.16,.07),abs(vK.y)); c=mix(c,vec3(.85,.40,.18),smoothstep(.55,.95,vnoise(vec3(t*340.,vK.z*7.,2.)))*.45); a=(.62+.3*abs(vK.y))*(1.-smoothstep(.45,1.,t)*.85); }` : /* glsl */ `
  c=vec3(.70,.84,.98);
  if(vT==0){ float u=vK.x, ang=vK.y*6.2831853; gloss=1.; a=.022+.44*pow(1.-nv,2.8); float f=abs(fract(vK.y*8.)-.5)*2.; float can=smoothstep(.055,.0,abs(f-.0))*smoothstep(.05,.12,u)*(1.-smoothstep(.86,.95,u)); a+=can*.05; float net=worley(vec2(vK.y*48.,u*16.),.9).x; a+=smoothstep(.62,.9,net)*.028; a+=smoothstep(.93,1.,u)*.05; float sp=smoothstep(.09,.04,worley(vec2(vK.y*40.,u*18.)+7.,.9).x); a+=sp*.10; }
  else if(vT==1){ a=.05+.20*fr; float u=vK.x; float fold=.5+.5*sin(vK.y*6.2831853*6.+u*9.); a+=fold*.05; c=mix(vec3(.96,.86,.80),vec3(.80,.90,1.),u); }
  else if(vT==5){ // beating combs split sunlight into running rainbows
    float x=vK.x, row=floor(vK.z*.5+.01), e=abs(vK.y*2.-1.); float px=fract(x*96.+.10*(1.-e*e)); float fk=smoothstep(.55,.25,fwidth(x*96.)); float pl=mix(.6,smoothstep(.0,.35,px)*smoothstep(1.,.62,px),fk); float bt=sin(x*52.-uTime*7.-vG*2.); float hue=x*2.6-uTime*.55+row*.37+dot(V,vec3(.8,.5,.3))*.9+bt*.10; vec3 rb=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+hue)); rb=pow(rb,vec3(1.6))*1.5; float flash=.10+.90*pow(.5+.5*sin(x*9.-uTime*2.3+row*1.9),3.);
    a=(.12+.34*pl)*(1.-e*e*.8); c=mix(vec3(.85,.94,1.),rb,.16+.34*flash); vec3 glint=rb*flash*pl*(1.-e*e); float li=lum(sun)+lum(uAmbE*dw); em=glint*(li*.55+.06+uNight*.10+smoothstep(-50.,-110.,vW.y)*.10)*(.35+.65*(1.-e)); }
  else { a=(.12+.25*fr)*(1.-.5*vK.x)+.10*abs(vK.y-.5)*2.; }`}
  a=sat(a)*vA;
  vec3 glowc=${kind === 'nettle' ? 'mix(vec3(.95,.38,.10),vec3(.90,.18,.30),fract(vG*.13))' : kind === 'comb' ? 'vec3(.12,.75,.95)' : 'mix(vec3(.10,.45,.95),vec3(.6,.25,.95),fract(vG*.13))'};
  vec3 glow=glowc*(uNight*.9+smoothstep(-50.,-110.,vW.y)*1.2${kind === 'comb' ? '*.22' : ''})*a*${kind === 'nettle' ? '.35' : '2.2'}+vec3(.25,.85,1.)*max(vGlow,0.)*(.05+a*.8);
  float dense=${kind === 'nettle' ? '1.' : '0.'}; vec3 thru=mix(vec3(1.),c,dense*.5); // light that has passed through the tissue picks up its colour
  vec3 col=c*L*thru*a*1.15+glow+em;
  if(gloss>0.){ vec3 H=normalize(uSunDir+V); float s=pow(max(dot(n,H),0.),260.)*1.1+pow(max(dot(n,H),0.),40.)*.05; col+=(sun*s*${kind === 'nettle' ? '.55' : '.8'}+envWater(vW,reflect(-V,n),.1)*(.03+.55*pow(1.-nv,5.)))*gloss; }
  float d=distance(vW,uCam); vec3 Tw=waterT(vW); float af=a*Tw.g; o=vec4(col*Tw+inscatter(uCam,-V,d)*af*.8,af); }`

/** Drifting jellies: moon jellies, sea nettles and comb jellies. `detail` 2 is meant for the one the player is wearing. */
export function makeJellies(cap: number, kind: JellyKind = 'moon', detail = 1) {
  const P: number[] = [], K: number[] = [], I: number[] = [], S = (n: number) => Math.round(n * detail)
  const grid = (nu: number, nv: number, type: number, id: number, v0 = 0, v1 = 1, u1 = 1) => { const b = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(i / nu * u1, v0 + (v1 - v0) * j / nv, id); K.push(type) } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; I.push(a, a + 1, c, a + 1, c + 1, c) } }
  // drawn back to front as seen from above: threads, arms, inside, then the glassy outside
  const threads = kind === 'moon' ? S(104) : 24
  if (kind === 'comb') { grid(S(18), S(24), T.inner, 0); for (let k = 0; k < 4; k++) grid(S(8), 2, T.ear, k); grid(S(30), S(56), T.outer, 0); for (let k = 0; k < 8; k++) grid(S(46), 2, T.comb, k * 2) }
  else {
    for (let k = 0; k < threads; k++) grid(kind === 'moon' ? S(5) : S(38), 1, T.thread, k, -1, 1)
    for (let k = 0; k < 4; k++) grid(kind === 'moon' ? S(30) : S(84), kind === 'moon' ? S(6) : S(6), T.arm, k, -1, 1)
    grid(S(16), S(56), T.inner, 0); if (kind === 'moon') for (let k = 0; k < 4; k++) grid(S(22), S(6), T.gonad, k); grid(S(20), S(64), T.outer, 0)
  }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('aT', new Float32BufferAttribute(K, 1)); g.setIndex(I)
  const at = new Float32Array(cap * 4), bt = new Float32Array(cap * 4), ct = new Float32Array(cap * 4), attr = [at, bt, ct].map((d, i) => { const q = new InstancedBufferAttribute(d, 4); q.setUsage(DynamicDrawUsage); g.setAttribute(['iA', 'iB', 'iC'][i], q); return q }); g.instanceCount = 0
  const m = new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...W, uN: { value: [threads, kind === 'moon' ? .0046 : .0098] } }, vertexShader: VERT(kind), fragmentShader: FRAG(kind) })
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 70
  return { mesh, a: at, b: bt, c: ct, kind, flush(n: number) { g.instanceCount = n; mesh.visible = n > 0; for (const q of attr) q.needsUpdate = true } }
}
export type Jellies = ReturnType<typeof makeJellies>
