/**
 * Rigs for everything that does not swim like a fish. Same instance channels, different meanings:
 *
 *  walker  crabs, lobsters, shrimp, isopods            iB: x gait phase (radians), y stride 0..1 (negative = off the ground, legs trail), z turn, w tail curl
 *                                                      iC: x walking direction relative to the body (0 ahead, PI/2 to the left), y claws raised 0..1
 *  arms    octopus, squid, cuttlefish, flapjack        iB: x pulse phase, y effort 0..1, z turn, w pitch bend
 *                                                      iC: x pose (0 jetting, arms trail … 1 sitting on the floor, arms spread), y arms splayed 0..1, w < 0 camouflage
 *  soft    sea cucumbers, sea slugs, stars, sponges    iB: x creep phase, y effort, z turn, w pitch bend    iC: x swimming 0..1, y tentacles out 0..1
 */
export const WPART = { leg: 9, claw: 10, finger: 11, antenna: 12, tail: 13, fan: 14, paddle: 15 } as const

/**
 * Leg vertices carry their whole limb: aPivot hip, aAxis knee, aMorph foot (all in rest pose), aRig.x gait offset (cycles), aRig.w 0 upper / 1 lower segment (in between: the bend of a fleshy leg).
 * Feet are planted on the ground plane, the body moves over them, and the knee is solved. 
 */
export const WALKER = /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; uniform float uTime; // wave: stride, lift, bob, antenna sway   fins: tail start z, tail length, claw lift, paddle amp
  vec3 fromTo(vec3 a, vec3 b, vec3 v){ float c=dot(a,b); vec3 x=cross(a,b); return v*c+cross(x,v)+x*dot(x,v)/max(1.+c,.02); }
  vec3 bodyMove(vec3 p){ float a=max(iB.y,0.); p.y+=uWaveP.z*a*sin(iB.x*2.)+uWaveP.z*.35*sin(uTime*1.1+iC.z*20.)*(1.-a); p.x+=uWaveP.z*.6*a*sin(iB.x); return p; }
  vec3 tailBend(vec3 p){
    float z0=uFinP.x, L=uFinP.y; float u=(z0-p.z)/L; if(u<=0.||L<=0.) return p;
    float K=iB.w+.05*sin(uTime*.8+iC.z*9.); float th=K*min(u,1.); float yy=p.y; vec2 c; // the arc keeps its length
    if(abs(K)<.02) c=vec2(z0-u*L,-.5*K*u*u*L); else c=vec2(z0-L/K*sin(th),-L/K*(1.-cos(th)));
    if(u>1.) c+=vec2(-cos(K),-sin(K))*(u-1.)*L;
    float side=iB.z*.35*u*u*L; return vec3(p.x+side, c.y+cos(th)*yy, c.x-sin(th)*yy);
  }
  vec3 deform(vec3 p){
    float part=aRig.y;
    if(part>8.5&&part<9.5){
      vec3 H=aPivot,K=aAxis,F=aMorph; float air=sat01(-iB.y), am=max(iB.y,0.); float l1=length(K-H), l2=length(F-K);
      float cyc=fract(iB.x/6.2831853+aRig.x); vec2 d=vec2(sin(iC.x),cos(iC.x)); float off, lift=0.;
      if(cyc<.6) off=mix(.5,-.5,cyc/.6); else { float u=(cyc-.6)/.4; off=mix(-.5,.5,u*u*(3.-2.*u)); lift=sin(u*3.14159); }
      vec3 T=F; vec2 st=d*uWaveP.x*am+vec2(F.z,-F.x)*iB.z*.55; T.xz+=st*off; T.y+=lift*uWaveP.y*max(am,min(abs(iB.z)*1.5,1.));
      T+=vec3(0.,.012,0.)*lift*step(.92,fract(sin(floor(uTime*.7+aRig.x*7.)*12.9+iC.z*78.)*43758.5))*(1.-am); // a leg shuffles now and then
      vec3 trail=H+(F-H)*vec3(.80,.55,.70)+vec3(0.,-.02,-.30*(l1+l2)); trail+=vec3(0.,sin(iB.x+aRig.x*6.28)*.10,cos(iB.x+aRig.x*6.28)*.08)*(l1+l2); T=mix(T,trail,air);
      vec3 Hb=bodyMove(H); vec3 v=T-Hb; float D=clamp(length(v),abs(l1-l2)*1.02+1e-4,(l1+l2)*.998); vec3 n=v/max(length(v),1e-5);
      vec3 pole=(K-H)-n*dot(K-H,n); pole=length(pole)>1e-5?normalize(pole):vec3(0.,1.,0.);
      float a=(l1*l1-l2*l2+D*D)/(2.*D); float h=sqrt(max(l1*l1-a*a,0.)); vec3 Kn=Hb+n*a+pole*h, Fn=Hb+n*D;
      vec3 up_=aRig.w<1.?Hb+fromTo(normalize(K-H),normalize(Kn-Hb),p-H):p, lo_=aRig.w>0.?Kn+fromTo(normalize(F-K),normalize(Fn-Kn),p-K):p;
      return mix(up_,lo_,sat01(aRig.w)); // hard legs are one or the other, fleshy ones bend smoothly between
    }
    if(part>9.5&&part<11.5){ // claws: finger first, then the whole arm about the shoulder
      float sg=aPivot.x<0.?-1.:1.; float up=iC.y, w=sin(uTime*2.1+iC.z*9.+sg*1.7);
      if(part>10.5){ float op=.10+up*(.45+.35*sin(uTime*5.+sg*2.))+.05*w; p=aMorph+rotA(p-aMorph,normalize(aAxis),op*.75); }
      vec3 q=p-aPivot; q=rotA(q,vec3(1.,0.,0.),-(uFinP.z*up*(1.+.12*w)+.03*w)+(iB.y<0.?.15:0.)*iB.y); q=rotA(q,vec3(0.,1.,0.),sg*(.22*up+.05*w)+.10*max(iB.y,0.)*sin(iB.x+sg)); return bodyMove(aPivot+q);
    }
    if(part>11.5&&part<12.5){ // antennae sample the water
      float t=aRig.z; float sg=aPivot.x<0.?-1.:1.; vec3 q=p-aPivot; float s1=sin(uTime*.9+iC.z*30.+sg*2.-t*2.2), s2=sin(uTime*1.37+iC.z*11.+sg-t*2.8);
      float w=uWaveP.w*t; q=rotA(q,vec3(0.,1.,0.),w*(s1+.35*sin(uTime*2.9+sg*4.-t*5.))*(1.+iC.y)+iB.z*t*.5); q=rotA(q,vec3(1.,0.,0.),w*.7*s2-iC.y*.25*t); return bodyMove(aPivot+q);
    }
    if(part>14.5){ // swimmerets beat in a wave from back to front
      vec3 q=p-aPivot; q=rotA(q,vec3(1.,0.,0.),uFinP.w*(.35+abs(iB.y))*sin(iB.x*1.4+uTime*2.+aPivot.z*34.)*aRig.z-.25*aRig.z); p=aPivot+q; return bodyMove(tailBend(p)); }
    if(part>13.5){ vec3 q=p-aPivot; float sg=aPivot.x<0.?-1.:abs(aPivot.x)<1e-4?0.:1.; q=rotA(q,vec3(0.,1.,0.),-sg*.30*sat01(1.-abs(iB.w)*.8)*aRig.z); p=aPivot+q; }
    return bodyMove(tailBend(p));
  }`

/**
 * Arm vertices carry their arm: aPivot root, aAxis direction it points in, aMorph outward direction (away from the ring's centre),
 * aRig.x arm number, aRig.z how far along (0..1), aRig.w length and thickness packed by armPack(). The centre line is integrated in the shader and the skin rides on it.
 * Webs are stretched between two neighbours of eight: part 9 + .4 * (0 at this arm … 1 at the next one).
 * Models face +z with the mantle; the ring of arms opens toward -z (aAxis = -z). Cuttlefish use aAxis = +z.
 */
export const armPack = (L: number, r: number) => Math.floor(L * 4096) + Math.min(r * 5, .999)
export const ARMS = /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; uniform vec4 uArmP; uniform float uTime;
  // wave: arm wave, tip curl, mantle pulse, fin wave amp
  // fins: fin wave number (negative: no fin, and the animal rolls over to sit back-side up), lean of the mantle when sitting (rad; droop of the arms for those that never sit), neck z, neck softness (0 never sits, negative = mantle lies toward -z)
  // arm: rest splay, floor below the neck, sit angle at the base, web pulse
  float rollK(float k){ return uFinP.x<0.?smoothstep(.36,.64,k):0.; }
  vec3 sitTurn(vec3 p, float k){ // jetting: mantle leads along +z. sitting: the ring of arms faces the floor and the mantle leans back over it
    if(k<1e-3||uFinP.w<=0.) return p; float zc=uFinP.z; float w=smoothstep(0.,1.,sat01((p.z-zc)/uFinP.w)); float ro=3.14159*rollK(k); float cr=cos(ro), sr=sin(ro); p.xy=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr);
    float a=-(1.5708+(uFinP.y+.05*sin(uTime*.8+iC.z*13.))*w)*k; float c=cos(a), s=sin(a); float z=p.z-zc; return vec3(p.x,p.y*c-z*s,p.y*s+z*c+zc*(1.-k)); }
  void armCurve(vec3 root, vec3 D, vec3 R, float n, float t, float L, float r0, float pose, float spl, out vec3 c, out vec3 T, out vec3 N){
    vec3 B=cross(D,R); c=root; T=D; N=R; const int NI=14; float ds=t*L/float(NI), ph=iB.x, id=n*1.7+iC.z*31., pulse=sin(ph), eff=max(iB.y,0.);
    float h1=fract(sin(n*12.9+iC.z*47.)*437.5), h2=fract(sin(n*78.2+iC.z*91.)*915.3), sd=h1>.5?1.:-1., slow=uTime*.33+h2*20., web=uArmP.w, limp=1.-.75*step(.3,web);
    float ln=uFinP.w>0.?uArmP.y:1e3, zf=uFinP.z, droop=uFinP.w>0.?0.:uFinP.y, ten=step(7.5,n);
    for(int i=0;i<NI;i++){
      float u=(float(i)+.5)/float(NI)*t; float g=smoothstep(.04,.40,u);
      // trailing: a slim bundle that opens as the mantle refills and snaps shut on the stroke
      float jet=uArmP.x*(1.-smoothstep(.08,.55,u))-.055*g + uWaveP.x*.42*sin(ph-5.2*u+id)*u*limp + web*(.62-.42*pulse*eff*(1.-.25*u)+.30*sin(ph-2.4*u-.5)*u*u) + spl*(1.10-.75*u)*(1.-.75*ten) - droop*u*R.y;
      // sitting: come down to the floor, then run along it
      float down=dot(c-vec3(0.,0.,zf),D), rad=r0*(1.-.9*u); float gap=ln-rad*.86-down;
      float sit=mix(1.62,uArmP.z,sat01(gap/(ln*1.05+1e-4))) + limp*uWaveP.x*(.25+.75*eff)*.55*g*max(sin(ph*.5-5.*u+id*2.4),-.15)*(1.-.4*u) + web*(.30*eff*pulse*(1.-u)+.05*sin(uTime*1.1-3.*u)) - spl*.4*(1.-u);
      sit+=uWaveP.y*smoothstep(.70,1.,u)*(.5+.5*sin(slow*.9+id*5.))*.8*h2;
      float th=mix(jet,sit,pose);
      float la=limp*uWaveP.x*(.62*sin(ph*.5-6.*u+id*4.1)*(.25+.75*eff)*pose+.34*sin(ph-6.*u+id*2.7)*(1.-pose))*g;
      la+=limp*pose*step(1e-3,uWaveP.y)*(g*.65*sin(u*4.6+id*9.+slow*.35)*(1.-.35*eff)+uWaveP.y*sd*pow(smoothstep(.36,1.02,u),1.5)*(2.0+1.9*h2+.6*sin(slow*.6+id*3.))+.16*sin(ph*.5+id*2.4)*eff);
      la-=droop*u*B.y; la+=iB.z*.45*u*(1.-pose*.5)*(uFinP.x<0.&&pose>.5?-1.:1.);
      float ct=cos(th), st=sin(th), cl=cos(la), sl=sin(la); T=(D*ct+R*st)*cl+B*sl; N=R*ct-D*st; vec3 o=c+T*ds;
      if(pose>.001&&uFinP.w>0.){ float z=dot(o-vec3(0.,0.,zf),D), lim=ln-rad*.86; if(z>lim) o-=D*(z-lim)*pose; }
      c=o;
    }
  }
  vec3 deform(vec3 p){
    float part=aRig.y, pose=uFinP.w>0.?iC.x:0., spl=iC.y, ph=iB.x;
    if(part>8.5&&part<9.5){
      float t=aRig.z, L=floor(aRig.w)/4096., r0=fract(aRig.w)/5., f=(part-9.)/.4; vec3 D=aAxis, R=aMorph, c,T,N; armCurve(aPivot,D,R,aRig.x,t,L,r0,pose,spl,c,T,N);
      vec3 root=aPivot;
      if(f>.002){ const float C8=.70710678; vec3 R2=vec3((R.x-R.y)*C8,(R.x+R.y)*C8,R.z), P2=vec3((aPivot.x-aPivot.y)*C8,(aPivot.x+aPivot.y)*C8,aPivot.z), c2,T2,N2; armCurve(P2,D,R2,mod(aRig.x+1.,8.),t,L,r0,pose,spl,c2,T2,N2); c=mix(c,c2,f); c.xy*=1.+.105*4.*f*(1.-f); T=mix(T,T2,f); N=mix(N,N2,f); if(uArmP.w>.3) c+=N*(.016*sin(f*6.2832+aRig.x*2.4+ph*.5)+.010*sin(f*12.566-aRig.x*1.3+uTime*.9))*t*t*smoothstep(0.,.25,f*(1.-f)*4.)*(.4+.6*pose); R=normalize(mix(R,R2,f)); root=mix(aPivot,P2,f); }
      vec3 q=p-(root+D*(t*L)); vec3 lc=vec3(dot(q,D),dot(q,R),dot(q,cross(D,R)));
      T=normalize(T); vec3 Bn=normalize(cross(T,N)); N=cross(Bn,T); return sitTurn(c+T*lc.x+N*lc.y+Bn*lc.z,pose);
    }
    float zc=uFinP.z, md=uFinP.w<0.?-1.:1.;
    if(part>4.5&&part<5.5){ float e=aRig.z; float w=sin(ph*1.6+uFinP.x*(p.z-zc)); p.y+=uWaveP.w*aRig.x*e*e*w*(.45+.55*iB.y); p.x*=1.-.05*e*abs(w); }
    if(part>5.5&&part<6.5){ float sg=aPivot.x<0.?-1.:1.; float e=aRig.z; vec3 q=p-aPivot; q=rotA(q,normalize(aAxis),sg*(uWaveP.w*sin(ph-e*1.1)*(.4+.6*iB.y))); p=aPivot+q; }
    if(part>6.5&&part<7.5&&pose>.001){ float w=smoothstep(0.,1.,sat01((aPivot.z-zc)/uFinP.w)); vec3 q=p-aPivot; p=aPivot+rotA(q,normalize(aAxis),sign(aAxis.x)*(1.5708+uFinP.y*w)*pose); } // pupils stay level
    float mz=(p.z-zc)*md; float m=smoothstep(.02,.15,mz); float br=uWaveP.z*(.30*sin(uTime*1.5+iC.z*9.)*(1.-sat01(iB.y))+sat01(iB.y)*sin(ph-2.2*mz))*m; p.xy*=1.-br; p.z+=md*br*.35*mz;
    float z=max(mz,0.); if(uFinP.w>0.){ p.x+=iB.z*z*z*.8*(1.-2.*rollK(pose)); p.y+=iB.w*z*z*.8; } else { float q=p.z-zc; p.x+=iB.z*q*q*.35; p.y+=iB.w*q*q*.35; }
    return sitTurn(p,pose);
  }`

/** Creeping, breathing bodies. Parts: 0 body, 5 mantle edge (frill), 9 tentacles and gills, 10 star arms, 11 rigid. */
export const SOFT = /* glsl */ `
  uniform vec4 uWaveP; uniform vec4 uFinP; uniform float uTime; // wave: squeeze amp, wave number, body undulation, frill amp   fins: tentacle sway, retract, frill wave number, lift of star arms
  vec3 deform(vec3 p){
    float part=aRig.y, fx=aRig.z, s=.5-p.z, ph=iB.x;
    if(part>8.5&&part<9.5){ vec3 q=p-aPivot; float t=fx; q*=mix(uFinP.y,1.,iC.y); q=rotA(q,normalize(aAxis+1e-4),uFinP.x*t*sin(uTime*1.3+iC.z*7.+aPivot.x*40.+aPivot.z*31.-t*1.5)); q+=vec3(sin(uTime*.9+aPivot.z*50.),0.,cos(uTime*1.1+aPivot.x*50.))*t*t*uFinP.x*.02; p=aPivot+q; }
    if(part>9.5&&part<10.5){ float a=uFinP.w*(.4+iB.y)*sin(ph+aRig.x*6.28)+uFinP.w*.3*sin(uTime*.4+aRig.x*17.); p.y+=a*fx*fx; float b=(.25+.5*iB.y)*uFinP.w*cos(ph+aRig.x*6.28)*fx*fx; p+=vec3(-aAxis.z,0.,aAxis.x)*b; return p; }
    float sq=uWaveP.x*(.3+.7*iB.y)*sin(ph-uWaveP.y*s); p.xy*=1.+sq; p.y+=uWaveP.x*.25*sin(ph-uWaveP.y*s-1.2)*iB.y*.2;
    if(part>4.5&&part<5.5){ float w=sin(uFinP.z*s-ph*1.2+(p.x>0.?0.:.6)); p.y+=uWaveP.w*fx*fx*w*(.35+.65*max(iB.y,iC.x)); }
    float un=uWaveP.z*iC.x; float a=un*sin(ph-4.2*s); p.y+=a*(.35+.65*abs(s-.5)*2.); float roll=un*1.6*cos(ph-4.2*s)*sign(p.x)*fx; p.y+=roll*abs(p.x)*.8;
    float ts=s-.4; p.x+=iB.z*ts*ts*.9; p.y+=iB.w*ts*ts*.6; return p;
  }`
