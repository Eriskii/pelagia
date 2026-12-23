import { FloatType, RedFormat, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, type PerspectiveCamera, type ShaderMaterial, UnsignedByteType, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsMat } from '../core/fsquad'
import { clamp, lerp } from '../core/math'
import { GLSL_GROUND, Relief } from './ground'

export const WORLD = 1536, HALF = WORLD / 2
/** Named places. x, z, radius, and the depth a visitor would typically swim at. */
export const PLACES = {
  garden: { name: 'The Coral Garden', x: 10, z: 0, r: 130, d: 8 },
  lagoon: { name: 'Turtle Meadow', x: -270, z: -120, r: 120, d: 5 },
  kelp: { name: 'The Kelp Cathedral', x: -215, z: 250, r: 115, d: 10 },
  wreck: { name: 'The Sleeping Galleon', x: 62, z: 300, r: 60, d: 22 },
  hole: { name: 'The Blue Hole', x: -40, z: -290, r: 62, d: 28 },
  wall: { name: 'The Edge of the World', x: 222, z: 34, r: 80, d: 32 },
  mount: { name: 'Manta Mountain', x: 440, z: -230, r: 105, d: 20 },
  deep: { name: 'The Twilight Garden', x: 470, z: 170, r: 130, d: 130 },
  isle: { name: 'Lantern Isle', x: -455, z: 80, r: 90, d: 7 },
  blue: { name: 'The Big Blue', x: 340, z: -20, r: 95, d: 18 },
  gate: { name: 'The Golden Reef', x: 190, z: -430, r: 95, d: 20 },
  fall: { name: 'The Whale Fall', x: 531, z: 236, r: 26, d: 146 },
  vault: { name: 'The Hall of Light', x: -190, z: -372, r: 46, d: 18 },
  court: { name: 'The Court of Giants', x: -90, z: 455, r: 40, d: 17 },
  plane: { name: 'The Flying Boat', x: -335, z: -285, r: 32, d: 13 },
  spa: { name: 'The Cleaning Station', x: 112, z: -212, r: 26, d: 12 },
  brine: { name: 'The Lake Below the Sea', x: 338, z: 262, r: 46, d: 134 },
  vents: { name: 'The Warm Chimneys', x: 372, z: 424, r: 46, d: 146 },
} as const
export type PlaceId = keyof typeof PLACES
const P = (k: PlaceId) => `vec2(${PLACES[k].x.toFixed(1)},${PLACES[k].z.toFixed(1)})`

/** h (metres, sea level 0), then masks: rock, reef density, plants (seagrass / kelp). */
const HEIGHT = /* glsl */ `
float bl(float a,float b,float k){ return smin(a,b,k); }
float ter(float h,float s,float k){ float q=h/s, f=floor(q), r=q-f; return (f+mix(r,smoothstep(.25,.75,r),k))*s; }
vec4 field(vec2 p){
  vec2 wp=p+vec2(fbm(p*.0065,4),fbm(p*.0065+vec2(31.,7.),4))*58.;
  vec2 w2=p+vec2(fbm(p*.03,3),fbm(p*.03+vec2(11.,3.),3))*13.;
  float n1=fbm(p*.011+4.,5), n2=fbm(p*.045+9.,5), n3=fbm(p*.19,4);
  float edge=wp.x-168.-38.*sin(wp.y*.0088+.6)-22.*sin(wp.y*.021);       // how far past the lip of the reef
  // chutes: every so often the lip is breached and sand pours over the edge
  float keep=smoothstep(50.,72.,abs(p.y-46.))*smoothstep(24.,44.,distance(p,vec2(150.,236.)))*smoothstep(20.,42.,distance(p,vec2(138.,-106.))); float cn=abs(fbm(vec2(wp.y*.017+3.,wp.x*.004),3)); float chute=(1.-smoothstep(.02,.13,cn))*smoothstep(-55.,0.,edge)*(1.-smoothstep(75.,120.,edge))*keep;
  float butt=fbm(vec3(wp.y*.045,p.x*.01,7.),4); edge+=chute*12.+butt*20.*smoothstep(-25.,5.,edge)*(.15+.85*keep);
  float shelf=-11.5+n1*7.-3.*smoothstep(-420.,-60.,wp.x)*1.0; shelf-=smoothstep(-90.,0.,edge)*5.;
  shelf-=smoothstep(150.,330.,p.y)*12.*smoothstep(-150.,-20.,p.x);       // the shelf dips toward the wreck
  float rk=ridged(vec3(w2*.021,2.),5), wallN=fbm(vec3(w2*.05,3.),5);
  float drop=smoothstep(-4.,30.,edge+wallN*16.)*46.+smoothstep(18.,75.,edge+n1*30.)*38.+smoothstep(60.,330.,edge)*72.;
  float h=shelf-drop; float wall=smoothstep(-14.,6.,edge)*(1.-smoothstep(50.,110.,edge));
  h+=wall*(rk-.5)*13.; h=mix(h,ter(h+n2*3.,7.5,.85),wall*.65);
  float rock=max(wall, smoothstep(.10,.35,n2+n1*.4)*.7*(1.-smoothstep(40.,120.,edge)));
  float reef=wall*.8, plant=0.;
  h+=n2*2.2*smoothstep(-60.,-30.,h)*(1.-smoothstep(.0,.6,rock)*.2); float cw=chute*smoothstep(-30.,-4.,edge); h-=cw*2.6; rock*=1.-cw*.95; reef*=1.-cw*.95;

  // spur and groove: fingers of living reef with rivers of sand running between them to the edge
  { float d=length((p-${P('garden')})*vec2(.82,1.)); float m=1.-smoothstep(95.,165.,d+n1*40.);
    float v=wp.y*.6+p.y*.4+sin(p.x*.021)*14.+fbm(p*.03,3)*22.; float s=abs(fract(v/46.)-.5)*2.;
    float spur=smoothstep(.34,.72,s+n2*.35); float heads=smoothstep(.02,.35,fbm(p*.062+3.,4))*.8+smoothstep(.55,.95,ridged(vec3(p*.05,1.),4))*.5;
    float gh=-13.2+n1*2.; gh+=spur*(4.2+heads*3.6+n2*2.4); gh-=smoothstep(60.,150.,p.x)*3.; h=mix(h,gh,m); rock=mix(rock,spur*.98,m); reef=mix(reef,spur,m); }
  // seagrass meadow
  { float d=length((p-${P('lagoon')})*vec2(.8,1.1)); float m=1.-smoothstep(85.,170.,d+n1*50.); h=mix(h,-6.6+n1*2.6+n2*.9,m); rock*=1.-m*.9; reef*=1.-m*.85; float pt=smoothstep(-.12,.12,fbm(p*.028+6.,4)); plant=max(plant,m*pt); h+=m*pt*.35; }
  // kelp forest on broken ledges
  { float d=length(p-${P('kelp')}); float m=1.-smoothstep(80.,160.,d+n1*50.); float lh=-17.5+ter(n1*9.+rk*7.-3.5,2.6,.9)+n2*1.6; h=mix(h,lh,m); float r=smoothstep(.36,.62,rk+n2*.25); rock=mix(rock,r*.95,m); reef=mix(reef,r*.28,m); plant=mix(plant,-m*(.35+.65*r),step(.02,m)*(1.-smoothstep(0.,.5,plant))); }
  // sand bowl with the wreck
  { float d=length(p-${P('wreck')}); float m=1.-smoothstep(34.,95.,d+n2*12.); h=mix(h,-28.5+n1*1.6+n2*.7,m); rock*=1.-m*.85; reef*=1.-m*.7; plant*=1.-m; }
  // blue hole: a perfect dark disc in pale sand, with a rim of coral
  { vec2 q=p-${P('hole')}; float a=atan(q.y,q.x); float d=length(q)+fbm(vec3(cos(a)*1.6,sin(a)*1.6,h*.02),4)*7.; float m=1.-smoothstep(60.,125.,d); h=mix(h,-9.5+n1*2.,m); rock*=1.-m; reef*=1.-m; plant*=1.-m; 
    float rim=exp(-pow((d-45.)/7.5,2.)); h+=rim*(2.2+n2*2.5); rock=max(rock,rim); reef=max(reef,rim*.95);
    float in_=1.-smoothstep(29.,41.,d); float cav=mix(0.,-66.,smoothstep(41.,31.,d+fbm(p*.09,4)*3.5)); h+=cav; h+=in_*smoothstep(30.,0.,d)*3.*n1; rock=max(rock,smoothstep(43.,40.,d)*smoothstep(24.,32.,d)); reef*=mix(1.,.55,in_); }
  // seamount
  { vec2 q=(p-${P('mount')})*mat2(.94,.34,-.34,.94); float d=length(q*vec2(1.,.72))+n1*16.+(rk-.5)*12.; float top=-14.5+n2*3.+n1*3.; float s=top-pow(max(d-22.,0.),1.18)*.92-smoothstep(20.,42.,d)*9.; s=ter(s+wallN*4.,9.,.6); float k=smoothstep(-6.,10.,s-h); h=max(h,s); rock=mix(rock,.96,k); reef=mix(reef,.95*smoothstep(-55.,-20.,s),k); }
  // twilight garden: dark sand terraces with glowing life
  { float d=length(p-${P('deep')}); float m=1.-smoothstep(70.,170.,d+n1*50.); float g=-146.+ter(n1*26.+rk*12.-6.,6.,.8)+n2*3.; h=mix(h,g,m); rock=mix(rock,smoothstep(.35,.6,rk+n2*.2)*.9,m); }
  // islet
  { vec2 q=p-${P('isle')}; float d=length(q*vec2(1.,1.25))+n1*22.+n2*7.; float s=5.5-d*.17; s=mix(s,ter(s+n2*2.,3.2,.75),smoothstep(-9.,-2.,s)*(1.-smoothstep(1.,3.,s))*.6); s+=smoothstep(14.,0.,length(q-vec2(-14.,6.))+n2*8.)*13.; float k=smoothstep(-3.,5.,s-h); h=smax(h,s,6.); float br=smoothstep(.04,.20,fbm(p*.055+21.,4))*smoothstep(-9.,-4.,s)*smoothstep(1.4,.2,s); s+=br*.5; rock=mix(rock,max(br*.95,smoothstep(-.05,.35,n2+smoothstep(1.,7.,s)*.6-smoothstep(1.6,.2,abs(s-.6))*.6)),k); reef=mix(reef,smoothstep(-2.,-5.,s)*smoothstep(-.1,.25,n2)*.8,k); plant*=1.-k; }
  { vec2 q=p-vec2(-520.,-60.); float d=length(q)+n2*7.; h=smax(h,26.-d*2.6+n3*3.,5.); rock=max(rock,smoothstep(30.,20.,d)); }
  { vec2 q=p-vec2(-495.,-95.); float d=length(q)+n2*6.; h=smax(h,14.-d*2.4+n3*3.,4.); rock=max(rock,smoothstep(24.,16.,d)); }
  // a drowned bay, one twelfth the size of the one it remembers: a strait between two headlands, ocean to the west, a wide shallow bay to the east
  { vec2 q=p-${P('gate')}; float m=1.-smoothstep(136.,190.,length(q)+n1*18.);
    if(m>0.){ float x=q.x, z=q.y; float calm=smoothstep(7.,32.,length(vec2(x+25.,max(abs(z)-48.,0.)))), wob=fbm(p*.035+50.,3)*17.*calm;   // the ground the bridge stands on is left alone
      float hw=37.+72.*smoothstep(6.,74.,x)+58.*smoothstep(-52.,-128.,x);
      float fl=mix(-30.-5.*smoothstep(-38.,-95.,x)+n2*1.4*calm,-11.4+n1*4.+n2*1.5,smoothstep(12.,82.,x)); fl-=2.6*exp(-pow((z-26.-x*.12)/15.,2.))*smoothstep(45.,85.,x);
      float br=(length(q-vec2(-14.,0.))-82.+n2*9.)/8.5; fl+=12.5*exp(-br*br)*smoothstep(-46.,-70.,x)*(1.-.45*exp(-z*z/260.));                       // the bar outside the strait
      float tn=-z-hw+wob, ts=z-hw-wob*.8, ribs=ridged(vec3(x*.040+z*.012,z*.016,5.),4);
      float hn=-30.5+17.8*smoothstep(-2.,14.,tn)+14.*smoothstep(11.,48.,tn)+(ribs-.5)*13.*smoothstep(6.,26.,tn)*calm+6.*exp(-dot(q-vec2(-58.,-88.),q-vec2(-58.,-88.))/620.);   // steep and ribbed
      float hs=-30.5+17.8*smoothstep(-2.,15.,ts)+4.*smoothstep(13.,50.,ts)+n2*2.6*smoothstep(4.,20.,ts)*calm+7.5*exp(-dot(q-vec2(12.,92.),q-vec2(12.,92.))/430.)+5.5*exp(-dot(q-vec2(-36.,98.),q-vec2(-36.,98.))/320.);   // lower, a few round hills
      float land=max(hn,hs), L=smax(fl,land,2.5), lm=smoothstep(-2.,4.,land-fl);
      vec2 a=(q-vec2(64.,-12.))*mat2(.83,.56,-.56,.83); float al=2.-pow(max(length(a*vec2(.62,1.))+n2*2.5-5.,0.),1.25)*2.1+(rk-.5)*2.;            // a bare rock that just breaks the surface
      vec2 b=q-vec2(88.,-66.); float an=2.4-dot(b,b*vec2(1.,.8))*.0150+n2*2.2+n1*3.;                                                            // and a round green hill
      float ia=smoothstep(-3.,1.,al-fl), ib=smoothstep(-2.,2.,an-fl); L=smax(smax(L,al,1.2),an,3.);
      float gr=max(max(lm*(z<0.?.95:smoothstep(-.30,.12,n2)*.9),ia*.95),ib*smoothstep(-.15,.12,n2)*.85), rf=gr*smoothstep(-27.,-15.,L)*smoothstep(-.6,-2.5,L)*smoothstep(-.25,.15,fbm(p*.04+13.,3));
      float gp=(1.-smoothstep(.0,.3,gr))*smoothstep(26.,64.,x)*smoothstep(-.10,.14,fbm(p*.028+6.,4))*smoothstep(-16.,-13.,L)*smoothstep(-1.2,-2.5,L);
      float ft=1.-smoothstep(9.,15.,length((q-vec2(-19.5,31.))*vec2(1.,1.5))); L=mix(L,-30.,ft); gr*=1.-ft; rf*=1.-ft;                          // a level doorstep for small feet
      h=mix(h,L,m); rock=mix(rock,gr,m); reef=mix(reef,rf,m); plant=mix(plant,gp,m); } }
  // a level bed of dark ooze where something great came to rest
  { float m=1.-smoothstep(21.,48.,length(p-${P('fall')})); h=mix(h,-146.+n1*1.2,m); rock*=1.-m; reef*=1.-m; plant*=1.-m; }
  // a sinkhole older than the sea above it, with three ways in; its roof is a mesh (places/vault.ts)
  { vec2 q=p-${P('vault')}; float d=length(q); if(d<120.){ vec2 u=q/max(d,.1); float v=0.; for(int i=0;i<3;i++){ float a=i==0?.42:i==1?2.35:4.45; v=max(v,smoothstep(.80,.955,dot(u,vec2(cos(a),sin(a)))+n2*.05)); }
    float s0=mix(h,-12.5+n1*2.+n2*1.5,1.-smoothstep(52.,92.,d+n1*14.)), ramp=-27.+15.*smoothstep(38.,88.,d+n2*4.); h=mix(s0,min(s0,ramp),v*smoothstep(104.,80.,d)); float in_=1.-smoothstep(38.,45.,d+n2*3.);
    float r1=length(q-vec2(5.,-3.)); h=mix(h,-27.+n2*1.5+4.8*exp(-r1*r1/80.)+(worley(p*.22,1.).x<.3?.5:0.),in_); float k=1.-smoothstep(46.,96.,d); rock=mix(rock,(1.-v)*.9,k*(1.-in_)); rock=mix(rock,.75*exp(-r1*r1/110.),in_); reef*=1.-max(in_,v*k); reef=max(reef,.75*k*(1.-in_)*(1.-v)*smoothstep(44.,52.,d)); plant*=1.-k; } }
  // a level court on the plain behind the wreck
  { float d=length(p-${P('court')}); float m=1.-smoothstep(33.,74.,d+n1*16.); h=mix(h,-20.4+n2*mix(.12,1.,smoothstep(20.,36.,d)),m); rock*=1.-m; reef*=1.-m; plant=mix(plant,smoothstep(.02,.2,n2+n1*.5)*smoothstep(25.,34.,d),m); }
  // a hollow in the sand where a tired machine lay down
  { float d=length(p-${P('plane')}); float m=1.-smoothstep(20.,60.,d+n1*14.); h=mix(h,-17.6+n2*1.1,m); rock*=1.-m*.95; reef*=1.-m*.9; plant=mix(plant,smoothstep(.05,.25,n2+n1*.6)*smoothstep(12.,22.,d),m); }
  // a theatre on the lip of the wall
  { float d=length(p-${P('spa')}); float m=1.-smoothstep(13.,36.,d+n2*8.); h=mix(h,-17.+n2*.8,m); rock*=1.-m; reef*=1.-m; plant*=1.-m; }
  // brine heavier than the sea lies in a basin with a shore of its own, and a smaller one above it
  { vec2 q=p-${P('brine')}; float d=length(q); float m=1.-smoothstep(42.,88.,d+n1*20.); if(m>0.){ float a=atan(q.y,q.x), ds=d+n2*9.+2.8*sin(a*3.+1.)+1.5*sin(a*5.); float L=-134., g=mix(L-3.,L+.55,smoothstep(17.,27.,ds)); g+=smoothstep(28.,46.,ds)*(2.4+n2*2.);
    float dl=length((q-vec2(-29.,11.))*vec2(1.,.85))+n2*4.; g=mix(g,L+5.6,1.-smoothstep(11.5,16.5,dl)); g-=1.5*(1.-smoothstep(6.,8.6,dl)); float lip=1.-smoothstep(1.2,2.6,length((q-vec2(-20.8,8.2))*vec2(.35,1.))); g=mix(g,min(g,L+4.75),lip*step(dl,13.)); h=mix(h,g,m); rock=mix(rock,smoothstep(10.,13.,dl)*(1.-smoothstep(16.,19.,dl))*.95,m); reef*=1.-m; plant*=1.-m; } }
  // where the seabed was torn, and healed badly: pillows of lava round a fissure
  { vec2 q=p-${P('vents')}; float d=length(q); float m=1.-smoothstep(34.,82.,d+n1*20.); if(m>0.){ float ax=dot(q,vec2(.8,.6)), ay=dot(q,vec2(-.6,.8)); vec3 w=worley(p*.30,1.), w1=worley(p*.62+9.,1.); float g=-150.+n2*2.2+4.5*exp(-d*d/360.); g-=3.4*exp(-pow((ay+n2*7.-3.)/2.6,2.))*(1.-smoothstep(20.,44.,abs(ax))); g+=((.60-w.x)*1.5+(.5-w1.x)*.5)*(1.-smoothstep(20.,48.,d)); h=mix(h,g,m); rock=mix(rock,.96*(1.-smoothstep(26.,50.,d+n2*10.)),m); reef*=1.-m; plant*=1.-m; } }
  // the edge of the map sinks into open blue
  float far=smoothstep(600.,745.,length(p-vec2(10.,0.))); h=mix(h,-170.+n1*22.,far); rock*=1.-far*.6; reef*=1.-far; plant*=1.-far;
  h+=n3*mix(.10,.65,rock)*(.6+.4*rk);
  return vec4(h,sat(rock),sat(reef),clamp(plant,-1.,1.));
}`

/** Water, slumps and time: gullies that run down every slope and branch as they climb, ribs between them, sand spilling along their floors. */
const ERODE = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D A;
vec4 E(ivec2 q){ return texelFetch(A,clamp(q,ivec2(0),textureSize(A,0)-1),0); }
vec3 gully(vec2 p, vec2 dir){ vec2 i=floor(p),f=p-i; vec3 v=vec3(0.); float w=0.; for(int x=-1;x<=2;x++) for(int y=-1;y<=2;y++){ vec2 g=vec2(x,y), h=hash22(i+g)*.9-.45; vec2 q=f-g-h; float k=exp(-dot(q,q)*2.); float a=dot(q,dir)*6.28318; v+=k*vec3(cos(a),-sin(a)*dir); w+=k; } return v/w; }
void main(){ ivec2 P=ivec2(gl_FragCoord.xy); vec2 p=(vUv-.5)*${WORLD.toFixed(1)}; vec4 t=E(P); const float c=${(WORLD / 2048).toFixed(4)};
  vec2 g=vec2(E(P+ivec2(5,0)).r-E(P-ivec2(5,0)).r,E(P+ivec2(0,5)).r-E(P-ivec2(0,5)).r)/(10.*c)*.6+vec2(E(P+ivec2(13,0)).r-E(P-ivec2(13,0)).r,E(P+ivec2(0,13)).r-E(P-ivec2(0,13)).r)/(26.*c)*.4;
  float sl=length(g), k=smoothstep(.22,.75,sl)*(1.-smoothstep(-1.,2.,t.r)*.6), ch=0.; 
  if(k>0.){ vec2 pw=p+vec2(fbm(p*.05,3),fbm(p*.05+9.,3))*9.; vec2 dir=vec2(-g.y,g.x)/max(sl,1e-3); float amp=1., fr=1./17., sum=0.; vec2 acc=vec2(0.); float first=0.;
    for(int i=0;i<4;i++){ vec2 d2=dir+vec2(-acc.y,acc.x)*.55; vec3 e=gully(pw*fr,d2/max(length(d2),.6)*mix(1.,.8,float(i)*.3)); if(i==0) first=e.x; sum+=amp*e.x; acc+=e.yz*amp; amp*=.52; fr*=1.97; }
    float rib=sum*1.45; float str=k*mix(.75,1.25,sat(fbm(p*.018,2)+.5)); t.r+=(rib*1.5-.35)*str*min(1.4,sl*1.1)*mix(.12,1.,smoothstep(.1,.45,t.g));
    // sand pours down some of the gullies and leaves them bare
    ch=smoothstep(-.25,-.62,first)*smoothstep(-.05,.18,fbm(p*.013+3.,3))*k*(1.-smoothstep(1.7,2.6,sl)); t.r-=ch*.9; t.g*=1.-ch*.93; t.b*=1.-ch*.93; }
  else { // fans of sediment where a slope runs out
    float up=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 q=E(P+ivec2(vec2(cos(a),sin(a))*22.)); up=max(up,q.r-t.r); } float fan=smoothstep(5.,16.,up)*(1.-smoothstep(16.,30.,up)); t.r+=fan*(.5+.7*fbm(p*.08,4))*.9*(1.-t.g*.5); }
  // sand cannot rest on a steep face: bare rock shows through
  float bare=smoothstep(.42,.72,sl)*(1.-ch)*(1.-smoothstep(1.6,2.4,sl)*0.); bare*=smoothstep(.0,.25,t.g+smoothstep(.55,.9,sl)*.3); t.g=max(t.g,bare); if(t.r>-60.) t.b=max(t.b,bare*.55*smoothstep(.02,.2,t.b+.1));
  o=t; }`

/** The seabed most recently built, for materials that blend into it, and the camera the world was last drawn for, so the ground can skip what is behind it. */
export const SEABED: { field?: Field; view?: PerspectiveCamera; /** the skin of real rock, for anything carved by hand */ rock?: { color: ShaderMaterial; depth: ShaderMaterial } } = {}
export class Field {
  /** plain heights as drawn (h0), the same with rock relief smoothed in (h), masks (m) */
  h0: Float32Array; h: Float32Array; m: Uint8Array; res: number
  hTex; nTex; mTex; rel: Relief
  constructor(r: WebGLRenderer, res = 2048) {
    this.res = res; this.rel = new Relief(r); SEABED.field = this
    const rt = () => new WebGLRenderTarget(res, res, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }), a = rt(), b = rt()
    blit(r, fsMat(`${GLSL_NOISE}${HEIGHT} in vec2 vUv; out vec4 o; void main(){ o=field((vUv-.5)*${WORLD.toFixed(1)}); }`, {}), a)
    blit(r, fsMat(`${GLSL_NOISE}${ERODE}`, { A: { value: a.texture } }), b)
    const ht = new WebGLRenderTarget(res, res, { type: FloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
    blit(r, fsMat(`out vec4 o; uniform sampler2D A; void main(){ o=vec4(texelFetch(A,ivec2(gl_FragCoord.xy),0).r,0.,0.,1.); }`, { A: { value: b.texture } }), ht)
    // blurred heights give ambient occlusion: how much is this spot below its neighbourhood?
    const n = new WebGLRenderTarget(res, res, { count: 2, type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 })
    n.textures[1].type = UnsignedByteType
    blit(r, fsMat(`in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D A; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0)-1; const float c=${(WORLD / res).toFixed(5)};
      #define T(X,Y) texelFetch(A,clamp(p+ivec2(X,Y),ivec2(0),s),0)
      vec4 t=T(0,0); vec2 g=vec2(T(1,0).r-T(-1,0).r,T(0,1).r-T(0,-1).r)/(2.*c); float ao=0.; for(int k=0;k<12;k++){ float a=float(k)*.5236; vec2 d=vec2(cos(a),sin(a)); float m=0.; for(int i=1;i<=6;i++){ float r=float(i*i)*.8+1.; vec2 q=d*r; m=max(m,(T(int(q.x),int(q.y)).r-t.r)/(r*c)); } ao+=m/sqrt(1.+m*m); } ao=1.-ao/12.*.95;
      o0=vec4(g,ao,t.r); o1=vec4(t.gb,t.a*.5+.5,1.); }`, { A: { value: b.texture } }), n)
    this.hTex = ht.texture; this.nTex = n.textures[0]; this.mTex = n.textures[1]
    // one read-back carries everything the CPU needs: height, height with smoothed relief, masks
    blit(r, fsMat(`${GLSL_GROUND} in vec2 vUv; out vec4 o; uniform sampler2D A,uNT,uMT; void main(){ vec4 t=texelFetch(A,ivec2(gl_FragCoord.xy),0); vec4 m=texelFetch(uMT,ivec2(gl_FragCoord.xy),0); vec2 g=textureLod(uNT,vUv,0.).xy; vec3 q=groundOff((vUv-.5)*${WORLD.toFixed(1)},t.r,g,m.r,m.b*2.-1.,20.,5.); o=vec4(t.r,t.r+q.y+.05*m.r,floor(m.r*255.+.5)+256.*floor(m.g*255.+.5),floor(m.b*255.+.5)); }`, { A: { value: b.texture }, uNT: { value: this.nTex }, uMT: { value: this.mTex }, uRA: { value: this.rel.a } }), a)
    const buf = new Float32Array(res * res * 4); r.readRenderTargetPixels(a, 0, 0, res, res, buf); a.dispose(); b.dispose()
    const N = res * res; this.h = new Float32Array(N); this.h0 = new Float32Array(N); this.m = new Uint8Array(N * 3)
    for (let i = 0, k = 0, q = 0; i < N; i++, k += 4, q += 3) { this.h0[i] = buf[k]; this.h[i] = buf[k + 1]; const w = buf[k + 2]; this.m[q] = w & 255; this.m[q + 1] = w >> 8; this.m[q + 2] = buf[k + 3] }
  }
  private tap(h: Float32Array, x: number, z: number) {
    const R = this.res, fx = clamp((x / WORLD + .5) * R - .5, 0, R - 1.001), fz = clamp((z / WORLD + .5) * R - .5, 0, R - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * R + i
    return lerp(lerp(h[k], h[k + 1], u), lerp(h[k + R], h[k + R + 1], u), v)
  }
  /** Seabed height, cheap: what is drawn, with the finest cracks and ripples smoothed over (rarely more than 20 cm off). */
  at(x: number, z: number) { return this.tap(this.h, x, z) }
  private roof = new Float32Array(512 * 512).fill(-1e9)
  /** Something solid stands here, reaching up to y. */
  raise(x: number, z: number, r: number, y: number) { const c = WORLD / 512, R = this.roof; for (let i = Math.max(0, Math.floor((x - r + HALF) / c)); i <= Math.min(511, (x + r + HALF) / c); i++) for (let j = Math.max(0, Math.floor((z - r + HALF) / c)); j <= Math.min(511, (z + r + HALF) / c); j++) if (y > R[j * 512 + i]) R[j * 512 + i] = y }
  /** Seabed height including rocks and reefs standing on it, roughly: for things that swim over the top. */
  over(x: number, z: number) { const c = WORLD / 512, i = clamp(Math.floor((x + HALF) / c), 0, 511), j = clamp(Math.floor((z + HALF) / c), 0, 511); return Math.max(this.at(x, z), this.roof[j * 512 + i]) }
  /** The surface that is drawn above the plain field at x,z — leaning out where the rock is steep. */
  surface(x: number, z: number, o = new Vector3()) {
    const R = this.res, fx = clamp((x / WORLD + .5) * R - .5, 1, R - 2.001), fz = clamp((z / WORLD + .5) * R - .5, 1, R - 2.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * R + i, h = this.h0, m = this.m, c = R / WORLD * .5
    const w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, k2 = k + R, b = h[k] * w0 + h[k + 1] * w1 + h[k2] * w2 + h[k2 + 1] * w3
    const gx = ((h[k + 1] - h[k - 1]) * w0 + (h[k + 2] - h[k]) * w1 + (h[k2 + 1] - h[k2 - 1]) * w2 + (h[k2 + 2] - h[k2]) * w3) * c, gz = ((h[k + R] - h[k - R]) * w0 + (h[k + 1 + R] - h[k + 1 - R]) * w1 + (h[k2 + R] - h[k2 - R]) * w2 + (h[k2 + 1 + R] - h[k2 + 1 - R]) * w3) * c
    const q = k * 3, q2 = k2 * 3, d = this.rel.off(x, z, b, gx, gz, (m[q] * w0 + m[q + 3] * w1 + m[q2] * w2 + m[q2 + 3] * w3) / 255, (m[q + 2] * w0 + m[q + 5] * w1 + m[q2 + 2] * w2 + m[q2 + 5] * w3) / 127.5 - 1)
    return o.set(x + d[0], b + d[1], z + d[2])
  }
  /** Exact height of the drawn seabed near the camera: every crack, ledge and sand ripple. About a quarter of a microsecond. */
  ground(x: number, z: number) {
    const s = this.surface(x, z, _s); let ex = s.x - x, ez = s.z - z; if (ex * ex + ez * ez < 1e-6) return s.y
    for (let i = 0; i < 4; i++) { this.surface(x - ex, z - ez, s); const dx = s.x - x, dz = s.z - z; if (dx * dx + dz * dz < 1e-5) break; ex += dx * .7; ez += dz * .7 } return s.y
  }
  /** Slope of the drawn seabed, for feet: e is the stance in metres. */
  groundNormal(x: number, z: number, o = new Vector3(), e = .12) { return o.set(this.ground(x - e, z) - this.ground(x + e, z), 2 * e, this.ground(x, z - e) - this.ground(x, z + e)).normalize() }
  normal(x: number, z: number, o = new Vector3(), e = 1.2) { return o.set(this.at(x - e, z) - this.at(x + e, z), 2 * e, this.at(x, z - e) - this.at(x, z + e)).normalize() }
  /** rock, reef, plants (−1 kelp … +1 seagrass) */
  mask(x: number, z: number): [number, number, number] {
    const R = this.res, i = clamp(Math.round((x / WORLD + .5) * R - .5), 0, R - 1), j = clamp(Math.round((z / WORLD + .5) * R - .5), 0, R - 1), k = (j * R + i) * 3
    return [this.m[k] / 255, this.m[k + 1] / 255, this.m[k + 2] / 127.5 - 1]
  }
}
const _s = new Vector3()
/** Vertex-side sampler of the plain field; add groundOff() for the drawn surface. */
export const GLSL_FIELD = /* glsl */ `
uniform highp sampler2D uHT; uniform sampler2D uNT, uMT;
vec2 fieldUV(vec2 xz){ return xz/${WORLD.toFixed(1)}+.5; }
float fieldH(vec2 xz){ vec2 s=vec2(textureSize(uHT,0)); vec2 f=clamp(fieldUV(xz)*s-.5,vec2(0.),s-1.001); ivec2 i=ivec2(f); vec2 u=f-vec2(i);
  #define TH(X,Y) texelFetch(uHT,i+ivec2(X,Y),0).r
  return mix(mix(TH(0,0),TH(1,0),u.x),mix(TH(0,1),TH(1,1),u.x),u.y); }
`
