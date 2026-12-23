/** Paint helpers for hard-shelled animals: grain that fades out before it can shimmer, joints, pits, wear and the film that settles on old shell. */
export const CELL = /* glsl */ `
/** Nearest-cell noise from the eight closest cells instead of twenty-seven: exact out to half a cell, which is all that spots, pits and grains need. x distance, y next nearest (rough), z cell id. */
vec3 cell(vec3 p, float jit){ vec3 i=floor(p-.5); vec3 f=p-i; float d1=9.,d2=9.,id=0.; for(int n=0;n<8;n++){ vec3 g=vec3(n&1,(n>>1)&1,n>>2); vec3 h=hash33(i+g); vec3 r=g+.5+(h-.5)*jit-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h.x; } else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
`
export const SHELL = /* glsl */ `${CELL}
float fineF(vec3 q){ return smoothstep(1.05,.40,length(fwidth(q))); }
float gran(vec3 P, float f){ vec3 q=P*f; vec3 w=cell(q+uSeed,.9); return mix(.62,sqrt(sat(1.-w.x*w.x*2.8)),fineF(q)); }
/** Scattered round beads of different sizes: x height, y which one. */
vec2 beads(vec3 P, float f, float share){ vec3 q=P*f; vec3 w=cell(q+uSeed*1.7,.85); float on=step(1.-share,w.z), r=.20+.22*fract(w.z*17.3); return vec2(on*sqrt(sat(1.-w.x*w.x/(r*r)))*fineF(q*.7),w.z); }
float pits(vec3 P, float f, float share){ vec3 q=P*f; vec3 w=cell(q+3.7,.9); return smoothstep(.26,.10,w.x)*step(1.-share,fract(w.z*7.1))*fineF(q*.8); }
/** Noise that runs along a limb, without a seam. */
float limbN(float t, float an, float f, float r, float s){ return fbm(vec3(t*f,cos(an*6.2832)*r,sin(an*6.2832)*r)+s,4); }
/** Leg joints: x which one (0 hip, 1 thigh, 2 wrist, 3 shin, 4 claw), y place along it, z nearness to a seam. */
vec3 podOf(float s, float t){ float id,a,b; if(s<.5){ if(t<.17){ id=0.; a=0.; b=.17; } else { id=1.; a=.17; b=1.; } } else if(t<.22){ id=2.; a=0.; b=.22; } else if(t<.66){ id=3.; a=.22; b=.66; } else { id=4.; a=.66; b=1.; }
  float u=(t-a)/(b-a); return vec3(id,u,max(smoothstep(.09,.0,u)*step(.5,id),smoothstep(.94,1.,u)*step(id,3.5))); }
/** Brown-green film in the hollows and on what faces up. */
void film(inout Sk k, vec3 P, float up, float amt){ float m=smoothstep(-.10,.32,fbm(P*13.+uSeed*3.,5)+.18*up)*amt; k.col=mix(k.col,mix(srgb(0x6A6238),srgb(0x4C5A34),smoothstep(-.1,.2,fbm(P*31.,3))),m*.55); k.rough=mix(k.rough,.78,m*.7); }
/** Compound eye: facets too small to count, a dark core that seems to look back, a paler ring at the edge. */
bool eyePaint(Pt p, inout Sk k, vec3 a, vec3 c){ if(p.part!=7) return false; vec2 q=vec2(p.a,p.b); float r=length(q); vec2 h=q*vec2(26.,30.); float row=floor(h.y); h.x+=.5*mod(row,2.); float fac=mix(.5,smoothstep(.55,.25,length(fract(h)-.5)),smoothstep(.8,.3,length(fwidth(q*28.))));
  float ps=smoothstep(.30,.10,length(q-vec2(.06,.10))); for(int i=0;i<6;i++){ float t=float(i)*1.0472; ps=max(ps,.45*smoothstep(.13,.04,length(q-vec2(.06,.10)-.34*vec2(cos(t),sin(t))))); }
  k.col=mix(a,c,smoothstep(.95,.25,r)*.16+.22*fac); k.col*=1.-.85*ps; k.col*=mix(1.,.30,smoothstep(.80,.97,r)); k.rough=.06; k.h=.00006*fac; k.irid=.22; k.metal=.05; return true; }
`
/** Wraps a paint body for walkers: common noises and the names of the places on the body. */
export const shellPaint = (body: string) => `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float sd=uSeed*2.1; float n1=fbm(P*9.+sd,4), n2=fbm(P*42.+sd,4); k.rough=.34+.10*n2; k.ao=1.; float seg=p.arc, t=p.a, an=p.b;
  bool isLeg=p.part==9&&seg<1.5, isClaw=(p.part==10||p.part==11)&&seg<8.5, isSpine=seg>8.5&&seg<9.5&&p.part!=7, isHair=seg>50.5&&seg<51.5, isTooth=seg>51.5&&seg<52.5; vec3 pd=isLeg?podOf(seg,t):vec3(0.); float jt=isLeg?pd.z:0.; float tipK=isLeg&&pd.x>3.5?smoothstep(.55,.90,pd.y):0.; float upK=isLeg||isClaw?smoothstep(-.4,.8,p.n.y):0.;
${body} }`
