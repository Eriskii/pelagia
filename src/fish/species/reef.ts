import { teleostMesh, teleostPaint, type TeleostSpec, type PaintOpts, type Pts } from '../kit/teleost'
import type { Species } from '../registry'
import type { FishLook } from '../kit/material'

/** GLSL helpers available to every reef species. */
export const REEF_FN = /* glsl */ `
float bar(float x,float c,float w,float s){ return smoothstep(c-w-s,c-w+s,x)*(1.-smoothstep(c+w-s,c+w+s,x)); }
vec3 shadeBack(vec3 c,float y,float amt){ return c*mix(1.+amt*.5,1.-amt,smoothstep(-.12,.24,y)); }
float rows_(Cx c){ return c.rows; }
// each scale: dark where it slides under its neighbour, brightest just inside a thin translucent rim
vec3 scaleTone(vec3 c,Cx x,float amt){ float a=gSc.x; return c*(1.+amt*((x.sc.y-.5)*.75+(smoothstep(.0,.75,a)-.5)*.95-.45*x.sc.z*abs(gSc.y)-.20*x.sc.z)); }
// back, flank and belly tones that meet along soft wandering borders at heights a and b
vec3 ramp3(vec3 back,vec3 side,vec3 belly,float y,float a,float b,float w){ return mix(mix(belly,side,smoothstep(b-w,b+w,y)),back,smoothstep(a-w,a+w,y)); }
// single scales that catch the light: a pearly spot in the middle of some of them
void flash(inout Sk k,Cx c,vec3 tint,float amt){ if(c.fin) return; float g=smoothstep(.35,1.,c.sc.y)*smoothstep(.10,.65,gSc.x)*(1.-.7*abs(gSc.y))*(1.-c.sc.z); k.col=mix(k.col,tint,g*amt); k.metal=max(k.metal,g*amt); k.irid+=.30*g*amt; }
// see-through membrane between tinted rays
void web(inout Sk k,Cx c,vec3 ray,vec3 mem,float clear){ k.col=mix(mem,ray,c.fr.x); k.a*=1.-clear*smoothstep(.10,.55,c.r)*(1.-c.fr.x); k.trans=mix(.5,.9,1.-c.fr.x); }
`
export const SILVER_FN = /* glsl */ `
// mirror flanks: stacked guanine plates that throw back the colour of the water
void silver(inout Sk k, Cx c, vec3 back, vec3 side, float line, float soft){ float y=c.q.y; float b=smoothstep(line-soft,line+soft,y+c.n2*.014+(c.sc.x-.5)*.006); vec3 col=mix(side*mix(vec3(.90,.94,1.),vec3(1.,.97,.93),c.sc.y),back,b); col=scaleTone(col,c,.26);
  col*=mix(1.,.80,smoothstep(line,-.02,y)*smoothstep(line-.10,line-.02,y)*.5); k.col=col; k.metal=mix(.88,.30,b); k.rough=mix(.21,.34,b)+.05*c.sc.z+.05*c.n3; k.irid=mix(.05,.14,b)+.16*smoothstep(.55,1.,c.sc.y)*(1.-b);
  // every scale is hung at its own small angle, so a turning fish flickers instead of shading like paint
  if(!c.fin) k.h+=.0013*(1.-b*.6)*mix(.12,1.,c.body)*((fract(c.sc.y*7.31)-.5)*gSc.y+(fract(c.sc.y*13.7)-.5)*(gSc.x-.5)*1.4); }
`
export function def(id: string, name: string, latin: string, size: number, sp: TeleostSpec, po: PaintOpts, look: string, lk: Partial<FishLook> = {}, extra: Partial<Species> = {}): Species {
  return {
    id, name, latin, size, rig: 'fish', mesh: q => teleostMesh(sp, q), paint: teleostPaint(sp, po, look, REEF_FN + SILVER_FN), tex: [1, 1],
    look: { wave: [.010, -.045, .125, 5.6], fins: [.28, 1.6, .5, .12], detail: [1, 1, 0, 1], sheen: .06, coat: 1, ...lk }, ...extra,
  }
}
const round = (b: number, y: number): [number, number, number][] => [[0, b * .60, y], [.14, b * .84, y * .86], [.32, b * .97, y * .45], [.5, b, 0], [.68, b * .97, -y * .45], [.86, b * .84, -y * .86], [1, b * .60, -y]]
export const fork = (b: number, y: number, k: number): [number, number, number][] => [[0, b, y], [.06, b * .985, y * .93], [.2, b * (1 - k * .55), y * .62], [.36, b * (1 - k * .88), y * .27], [.5, b * (1 - k), 0], [.64, b * (1 - k * .88), -y * .27], [.8, b * (1 - k * .55), -y * .62], [.94, b * .985, -y * .93], [1, b, -y]]
const PEC: Pts = [[0, .17], [.25, .215], [.55, .20], [.8, .15], [1, .09]]

export const REEF: Species[] = [
  def('clownfish', 'Clownfish', 'Amphiprion ocellaris', .24, {
    B: .80, cap: .05,
    top: [[0, .050], [.05, .088], [.12, .135], [.22, .182], [.35, .210], [.5, .210], [.65, .182], [.8, .130], [.92, .088], [1, .078]],
    bot: [[0, .046], [.05, .078], [.12, .118], [.22, .160], [.35, .192], [.5, .198], [.65, .172], [.8, .120], [.92, .083], [1, .076]],
    wid: [[0, .042], [.08, .078], [.18, .104], [.3, .114], [.5, .100], [.7, .066], [.9, .030], [1, .018]],
    mouth: { len: .070, y: -.006, drop: .35, gap: .0060, lip: .008 }, eye: { s: .135, y: .052, r: .040 }, oper: .30,
    dorsal: { s0: .27, s1: .90, h: [[0, .05], [.08, .10], [.25, .115], [.45, .092], [.56, .090], [.72, .155], [.86, .150], [1, .055]], sweep: [[0, .03], [.4, .06], [.75, .13], [1, .15]], rays: 22, spines: .52, notch: .22 },
    anal: { s0: .60, s1: .90, h: [[0, .06], [.2, .12], [.55, .165], [.85, .14], [1, .05]], sweep: [[0, .06], [1, .15]], rays: 14 },
    caudal: { tip: round(.27, .135), rays: 14 }, pec: { s: .335, y: -.035, base: .085, len: PEC, fan: [.85, -.75], out: .60, rays: 15 },
    pel: { s: .36, len: [[0, .20], [.4, .19], [1, .07]], fan: [.30, -.25], out: .50, rays: 6, base: .05 },
  }, { scale: .021, scaleH: .0009, iris: ['vec3(.20,.060,.010)', 'vec3(.80,.30,.05)'], pupil: .60 }, `
    float x=c.q.x,y=c.q.y; vec3 col=ramp3(srgb(0xE24304),srgb(0xFF6E0C),srgb(0xFFA338),y+c.n1*.05,.13,-.09,.09); col=mix(col,srgb(0xC94A10),smoothstep(.10,.0,x)*.30+.18*smoothstep(.1,.5,c.n2)); col=scaleTone(col,c,.26); float w=c.n2*.010+c.n3*.004;
    float b1=x-(.262-.9*(y-.02)*(y-.02))+w, b2=x-(.575-.055*exp(-pow((y-.01)/.075,2.))+.25*y*y)+w, b3=x-.955+w;
    float d=min(min(abs(b1)-.034,abs(b2)-mix(.040,.052,smoothstep(.12,-.02,abs(y)))),abs(b3)-.024);
    if(c.fin){ if(p.part==1||p.part==3) d=1.; if(p.part==4) d=1.; if(p.part==1&&abs(b2)<.06) d=abs(b2)-.030; }
    float blk=smoothstep(.014,.006,d), wht=smoothstep(.003,-.003,d); col=mix(col,vec3(.012,.010,.012),blk*.96); vec3 wc=mix(vec3(.80,.86,.92),vec3(.93,.93,.88),c.sc.y)*(1.-.10*smoothstep(.0,-.16,y)); col=mix(col,scaleTone(wc,c,.10),wht); k.metal=.16*wht; k.irid=.05+.12*wht;
    if(c.fin){ vec3 ray=mix(srgb(0xF2560A),srgb(0xFFA030),smoothstep(.2,.7,c.r)); web(k,c,mix(ray,col,step(d,.5)),mix(srgb(0xFF7A14),col,step(d,.5)),.42); float edge=smoothstep(.70,.80,c.r+.05*c.n2), rim=smoothstep(.955,.985,c.r); k.col=mix(k.col,vec3(.012),edge*(p.part==5?.88:.97)); k.col=mix(k.col,vec3(.60,.70,.80),rim*.45); k.a=mix(k.a,1.,edge*.8); k.rough=.40; return; }
    k.col=col; k.rough=.36; flash(k,c,col*1.35+.03,.35);`, { wave: [.012, -.05, .15, 5.2], fins: [.42, 1.8, .6, .1] }),

  def('bluetang', 'Blue tang', 'Paracanthurus hepatus', .38, {
    B: .82, cap: .04,
    top: [[0, .034], [.04, .068], [.10, .125], [.18, .190], [.30, .245], [.45, .258], [.6, .236], [.75, .175], [.88, .090], [.95, .054], [1, .050]],
    bot: [[0, .034], [.04, .060], [.10, .105], [.18, .165], [.30, .225], [.45, .248], [.6, .228], [.75, .168], [.88, .086], [.95, .052], [1, .049]],
    wid: [[0, .030], [.08, .060], [.18, .082], [.32, .088], [.5, .078], [.7, .054], [.88, .028], [1, .015]],
    mouth: { len: .035, y: -.012, drop: .2, gap: .0045, lip: .007 }, eye: { s: .165, y: .088, r: .030 }, oper: .285,
    dorsal: { s0: .22, s1: .93, h: [[0, .03], [.08, .078], [.4, .100], [.8, .105], [.94, .085], [1, .03]], sweep: [[0, .05], [1, .10]], rays: 28, spines: .28, notch: .08 },
    anal: { s0: .44, s1: .93, h: [[0, .03], [.1, .075], [.6, .095], [.92, .08], [1, .03]], sweep: [[0, .05], [1, .10]], rays: 24, spines: .1, notch: .08 },
    caudal: { tip: fork(.225, .165, .25), rays: 16 }, pec: { s: .32, y: -.02, base: .06, len: [[0, .21], [.2, .20], [.6, .14], [1, .07]], fan: [.65, -.55], out: .5, rays: 15 },
    pel: { s: .34, len: [[0, .13], [1, .05]], fan: [.1, -.15], out: .25, rays: 5, base: .03 },
  }, { scale: .012, scaleH: .0004, iris: ['vec3(.02,.03,.08)', 'vec3(.10,.16,.40)'], pupil: .58, rough: .40 }, `
    float x=c.q.x,y=c.q.y; vec3 bl=ramp3(srgb(0x0B28B4),srgb(0x1648E8),srgb(0x3E86FF),y+c.n1*.06,.14,-.14,.10); bl=mix(bl,srgb(0x3A6CFF),smoothstep(.16,.02,x)*.4); vec3 col=scaleTone(bl,c,.22);
    float w=c.n2*.012+c.n3*.004; // the painter's palette: a black loop from the eye along the back, with a blue thumb-hole
    vec2 q=vec2(x,y); float up=smoothstep(-.006,.006,y-(.055+.16*smoothstep(.12,.30,x)-.115*smoothstep(.45,.90,x))+w); float back=up*step(.15,x);
    float loop_=smoothstep(.013,-.004,abs(length((q-vec2(.50,.055))*vec2(.62,1.35))-.128)-.030+w); loop_*=smoothstep(.18,.24,x);
    float hole=smoothstep(1.05,.95,length((q-vec2(.475,.065))/vec2(.165,.062))+w*3.); float body=max(back,loop_*step(-.13,y)); body=max(body,smoothstep(.62,.70,x)*smoothstep(.090,.080,abs(y-.012)+w)); body*=1.-hole;
    float eyeb=smoothstep(.006,-.004,abs(y-.088-(x-.165)*.45)-.028)*smoothstep(.13,.16,x)*(1.-smoothstep(.26,.30,x)); body=max(body,eyeb);
    float yel=smoothstep(.0,.010,(x-.865)-abs(y)*1.55+w); vec3 bk=mix(vec3(.004,.005,.012),vec3(.012,.018,.050),c.sc.x); col=mix(col,bk,sat(body)); vec3 yc=mix(srgb(0xFFC400),srgb(0xFFDE20),c.sc.y);
    if(p.part==4){ float e=smoothstep(.36,.40,abs(p.a-.5)); web(k,c,yc,srgb(0xF2C010),.45); k.col=mix(k.col,vec3(.006,.008,.03),e); k.a=mix(k.a,1.,e); return; } if(p.part==0) col=mix(col,yc,yel);
    if(p.part==1||p.part==3){ web(k,c,bl*.85,bl*1.15,.35); float e=smoothstep(.72,.86,c.r); k.col=mix(k.col,vec3(.004,.006,.02),e); k.a=mix(k.a,1.,e); k.col=mix(k.col,bl*1.8,smoothstep(.95,.98,c.r)); if(p.part==1) k.col=mix(k.col,bk,smoothstep(.40,.15,c.r)*.8); return; }
    if(p.part==5){ web(k,c,mix(bl*.35,yc,smoothstep(.40,.75,c.r)),mix(bl*.5,yc,smoothstep(.35,.7,c.r)),.55); return; } if(p.part==6){ k.col=bl; return; }
    k.col=col; k.irid=.05; k.rough=.38; flash(k,c,mix(srgb(0x5A9CFF),bk*6.,sat(body)),.30*(1.-yel));`, { wave: [.006, -.03, .11, 5.6], fins: [.50, 1.9, .4, .1] }),

  def('yellowtang', 'Yellow tang', 'Zebrasoma flavescens', .26, {
    B: .83, cap: .03,
    top: [[0, .026], [.04, .042], [.09, .070], [.15, .130], [.22, .215], [.32, .290], [.45, .318], [.6, .285], [.75, .200], [.88, .092], [.95, .052], [1, .048]],
    bot: [[0, .026], [.04, .042], [.09, .068], [.15, .118], [.22, .192], [.32, .265], [.45, .300], [.6, .275], [.75, .190], [.88, .088], [.95, .050], [1, .047]],
    wid: [[0, .024], [.08, .044], [.18, .068], [.32, .078], [.5, .070], [.7, .048], [.88, .025], [1, .014]],
    mouth: { len: .028, y: -.028, drop: .1, gap: .0045, lip: .007 }, eye: { s: .200, y: .098, r: .030 }, oper: .305,
    dorsal: { s0: .24, s1: .92, h: [[0, .06], [.1, .15], [.4, .215], [.75, .245], [.93, .20], [1, .07]], sweep: [[0, .06], [.6, .13], [1, .18]], rays: 28, spines: .16, notch: .06 },
    anal: { s0: .46, s1: .92, h: [[0, .06], [.15, .14], [.6, .205], [.92, .17], [1, .06]], sweep: [[0, .06], [1, .17]], rays: 22 },
    caudal: { tip: fork(.21, .155, .12), rays: 16 }, pec: { s: .33, y: -.03, base: .055, len: [[0, .20], [.25, .19], [.6, .14], [1, .07]], fan: [.60, -.6], out: .5, rays: 15 },
    pel: { s: .36, len: [[0, .15], [1, .05]], fan: [.1, -.2], out: .2, rays: 5, base: .03 },
  }, { scale: .010, scaleH: .0003, iris: ['vec3(.55,.45,.05)', 'vec3(.85,.72,.12)'], pupil: .56, rough: .42 }, `
    float x=c.q.x,y=c.q.y; vec3 a=srgb(0xFFD400), b=srgb(0xE8A800); vec3 col=ramp3(b,a,srgb(0xFFE76A),y+c.n1*.10,.22,-.18,.12); col=mix(col,srgb(0xF0B400),smoothstep(.20,.05,x)*.35); col=scaleTone(col,c,.20);
    float st=.5+.5*sin(x*170.+y*34.+c.n1*7.); col*=mix(1.,.90+.10*st,smoothstep(.3,.45,x)*smoothstep(-.25,-.05,-abs(y))); // faint pinstripes
    float vein=smoothstep(.10,.0,abs(c.n2))*smoothstep(.32,.22,x); col*=1.-.07*vein;
    float sc_=smoothstep(1.1,.8,length(vec2((x-.93)/.034,(y-.002)/.0075))); if(p.part==0){ col=mix(col,vec3(.95),sc_); k.ao*=1.-.35*band(length(vec2((x-.93)/.040,(y-.002)/.0105)),1.05,.10,.12); }
    if(c.fin){ web(k,c,mix(b,a,.4),mix(a,srgb(0xFFE85A),.5),.40); k.col=mix(k.col,srgb(0xFFF07A),smoothstep(.93,.99,c.r)*.6); if(p.part==5) k.a*=.75; return; }
    k.col=col; k.trans=.06; k.rough=.40; flash(k,c,srgb(0xFFF0A0),.22);`, { wave: [.005, -.03, .10, 5.6], fins: [.52, 1.9, .5, .1] }),

  def('moorishidol', 'Moorish idol', 'Zanclus cornutus', .34, {
    B: .80, cap: .025,
    top: [[0, .022], [.05, .036], [.10, .052], [.15, .105], [.21, .215], [.30, .335], [.42, .395], [.56, .350], [.72, .225], [.86, .098], [.94, .060], [1, .054]],
    bot: [[0, .022], [.05, .036], [.10, .056], [.15, .110], [.21, .195], [.30, .290], [.42, .345], [.56, .315], [.72, .205], [.86, .092], [.94, .058], [1, .053]],
    wid: [[0, .022], [.08, .036], [.16, .056], [.30, .072], [.5, .066], [.7, .046], [.88, .025], [1, .014]],
    mouth: { len: .026, y: -.040, drop: .1, gap: .0045, lip: .008 }, eye: { s: .205, y: .115, r: .030 }, oper: .315,
    dorsal: { s0: .27, s1: .92, h: [[0, .16], [.05, .42], [.09, .80], [.13, .60], [.20, .34], [.35, .235], [.6, .16], [.9, .09], [1, .03]], sweep: [[0, .10], [.05, .45], [.09, 1.02], [.13, .72], [.2, .36], [.35, .23], [1, .12]], rays: 36, spines: .06, notch: .03, bend: .35 },
    anal: { s0: .50, s1: .92, h: [[0, .10], [.12, .24], [.3, .22], [.7, .12], [1, .03]], sweep: [[0, .10], [.2, .20], [1, .10]], rays: 26 },
    caudal: { tip: fork(.20, .150, .15), rays: 16 }, pec: { s: .335, y: -.045, base: .05, len: [[0, .18], [.3, .17], [1, .06]], fan: [.6, -.6], out: .5, rays: 15 },
    pel: { s: .37, len: [[0, .20], [1, .05]], fan: [.1, -.2], out: .2, rays: 5, base: .03 },
  }, { scale: .010, scaleH: .0003, iris: ['vec3(.10,.07,.04)', 'vec3(.45,.30,.12)'], pupil: .56 }, `
    float x=c.q.x,y=c.q.y; float w=c.n2*.010+c.n3*.003; vec3 wh=mix(vec3(.80,.83,.84),vec3(.93,.92,.84),smoothstep(-.2,.2,y)), ye=srgb(0xFFCB14), bk=mix(vec3(.007,.006,.009),vec3(.026,.024,.030),c.sc.x); vec3 col=wh; float t=x+.05*y;
    col=mix(col,ye,smoothstep(.34,.62,x+c.n1*.03)); col=mix(col,wh,bar(t,.345,.028,.012)*.6); 
    float b1=bar(t+.10*y*y+w,.232,.056,.005), b2=bar(t+.16*y*y+w,.735,.092,.005); col=scaleTone(col,c,.16); col=mix(col,bk,max(b1,b2)); 
    float ln=bar(t+.16*y*y+w,.842,.005,.003); col=mix(col,vec3(.62,.80,.98),ln); col=mix(col,srgb(0x5FA8E8),bar(t+.10*y*y+w,.292,.0035,.002)*.7);
    float sn=smoothstep(.17,.13,x); col=mix(col,wh,sn); float sad=smoothstep(1.06,.86,length(vec2((x-.085)/.045,(y-.012)/.030))+c.n3*.2); col=mix(col,srgb(0xF07010),sad); col=mix(col,bk,bar(length(vec2((x-.085)/.045,(y-.012)/.030)),1.08,.05,.04)*.8); col=mix(col,bk,smoothstep(.020,.008,x)); float sl=bar(x,.135,.004,.002)*step(0.,y); col=mix(col,bk,sl);
    float eb=bar(y-.150-(x-.2)*.3,0.,.004,.002)*bar(x,.205,.03,.01); col=mix(col,vec3(.6,.75,.95),eb);
    k.metal=0.;
    if(p.part==4){ web(k,c,bk*2.,bk,.15); float e=bar(c.r,.93,.02,.01); k.col=mix(k.col,vec3(.85),e); k.col=mix(k.col,ye,smoothstep(.24,.12,c.r)); return; }
    if(p.part==1){ col=mix(col,wh,smoothstep(.16,.26,.36-c.t)*step(c.t,.25)); if(c.t<.17) col=wh; }
    if(c.fin){ float dk=max(b1,b2); web(k,c,col*.92,col,p.part==5?.7:mix(.30,.10,dk)); if(p.part==6) k.col=bk; if(p.part==5) k.col=vec3(.75,.75,.62); return; }
    k.col=col; k.rough=.38; k.irid=.04; flash(k,c,col*1.25+.04,.25);`, { wave: [.004, -.02, .09, 5.4], fins: [.55, 1.9, .7, .1] }),

  def('angelfish', 'Emperor angelfish', 'Pomacanthus imperator', .55, {
    B: .83, cap: .045,
    top: [[0, .046], [.05, .090], [.12, .155], [.22, .225], [.35, .275], [.5, .290], [.65, .260], [.8, .180], [.92, .090], [1, .080]],
    bot: [[0, .046], [.05, .085], [.12, .140], [.22, .205], [.35, .255], [.5, .270], [.65, .245], [.8, .170], [.92, .088], [1, .079]],
    wid: [[0, .040], [.08, .072], [.18, .094], [.32, .102], [.5, .090], [.7, .062], [.88, .034], [1, .018]],
    mouth: { len: .050, y: -.030, drop: .15, gap: .0050, lip: .010 }, eye: { s: .185, y: .080, r: .031 }, oper: .30,
    dorsal: { s0: .30, s1: .92, h: [[0, .03], [.15, .07], [.5, .10], [.78, .17], [.92, .17], [1, .06]], sweep: [[0, .05], [.5, .10], [.85, .24], [1, .20]], rays: 34, spines: .42, notch: .14 },
    anal: { s0: .56, s1: .92, h: [[0, .04], [.3, .11], [.75, .175], [.93, .15], [1, .05]], sweep: [[0, .06], [.8, .20], [1, .18]], rays: 22, spines: .12 },
    caudal: { tip: round(.215, .135), rays: 16 }, pec: { s: .325, y: -.04, base: .07, len: [[0, .17], [.3, .205], [.65, .17], [1, .08]], fan: [.7, -.65], out: .5, rays: 17 },
    pel: { s: .36, len: [[0, .24], [.3, .17], [1, .05]], fan: [.15, -.2], out: .3, rays: 6, base: .04 },
  }, { scale: .017, scaleH: .0007, iris: ['vec3(.03,.03,.06)', 'vec3(.40,.28,.06)'], pupil: .55 }, `
    float x=c.q.x,y=c.q.y; vec3 bl=ramp3(srgb(0x0C2590),srgb(0x1C46C4),srgb(0x3566D8),y+c.n1*.05,.16,-.12,.09), ye=mix(srgb(0xF2B400),srgb(0xFFD93A),c.sc.y), nv=vec3(.006,.009,.036), lb=srgb(0x58B8FF);
    float ang=.27+.10*x; float u=(y*cos(ang)-(x-.30)*sin(ang)*.72+c.n1*.007+c.n3*.0012); float f=fract(u*30.); float ln=smoothstep(.08,.20,f)*(1.-smoothstep(.48,.60,f)); 
    vec3 col=mix(bl,ye,ln); col=scaleTone(col,c,.26);
    float ed=x-(.335-.7*y*y); float fc=smoothstep(.004,-.004,ed+c.n2*.006); // face
    col=mix(col,scaleTone(ramp3(srgb(0x35549A),srgb(0x5F86C0),srgb(0x8FB0D4),y+c.n1*.04,.12,-.10,.08),c,.14),fc);
    float patch_=bar(ed,-.035,.034,.005)*smoothstep(-.20,-.15,y)*(1.-smoothstep(.13,.19,y)); col=mix(col,nv,patch_); col=mix(col,lb,bar(ed,-.074,.0045,.002)*smoothstep(-.22,-.16,y)+bar(ed,.002,.0035,.002)*smoothstep(-.2,-.15,y)*(1.-smoothstep(.10,.16,y)));
    float m=x-(.175-.22*(y-.08)+.4*(y-.08)*(y-.08)); float mask_=bar(m,.0,.034,.004)*smoothstep(-.07,-.03,y); col=mix(col,nv,mask_); col=mix(col,lb,max(bar(m,-.040,.004,.002),bar(m,.040,.004,.002))*smoothstep(-.09,-.04,y));
    col=mix(col,vec3(.80,.86,.90),smoothstep(.115,.075,x)*.9);
    if(c.fin){ if(p.part==4) web(k,c,srgb(0xF79A0C),srgb(0xFFC82A),.35); else if(p.part==3){ web(k,c,nv,nv*1.6,.10); k.col=mix(k.col,srgb(0x3A7AE8),bar(fract(c.r*4.+c.t*1.5),.5,.12,.05)); } else if(p.part==1){ vec3 cc=mix(mix(bl,ye,ln),ye,smoothstep(.55,1.,c.t)*smoothstep(.3,.8,c.r)); web(k,c,cc*.85,cc,.22); } else web(k,c,mix(nv,bl,.4),mix(nv,bl,.9),p.part==5?.45:.1); return; }
    k.col=col; k.irid=.06; k.rough=.36; flash(k,c,mix(lb,ye*1.2,ln),.28*(1.-max(patch_,mask_)));`, { wave: [.006, -.03, .10, 5.4], fins: [.46, 1.7, .6, .1] }),

  def('chromis', 'Blue-green chromis', 'Chromis viridis', .16, {
    B: .78, cap: .045,
    top: [[0, .040], [.06, .085], [.15, .145], [.28, .190], [.42, .200], [.6, .172], [.78, .110], [.92, .066], [1, .060]], bot: [[0, .038], [.06, .080], [.15, .135], [.28, .180], [.42, .190], [.6, .165], [.78, .102], [.92, .062], [1, .058]],
    wid: [[0, .034], [.1, .070], [.25, .092], [.45, .084], [.7, .052], [.9, .026], [1, .014]], mouth: { len: .045, y: .008, drop: .5, gap: .005, lip: .006 }, eye: { s: .125, y: .042, r: .042 }, oper: .28,
    dorsal: { s0: .27, s1: .82, h: [[0, .05], [.12, .10], [.5, .11], [.75, .13], [1, .05]], sweep: [[0, .05], [1, .16]], rays: 20, spines: .55, notch: .2 }, anal: { s0: .56, s1: .82, h: [[0, .06], [.4, .13], [1, .05]], sweep: [[0, .07], [1, .14]], rays: 12 },
    caudal: { tip: fork(.29, .165, .52), rays: 14 }, pec: { s: .31, y: -.02, base: .05, len: PEC, fan: [.7, -.6], out: .5, rays: 13 }, pel: { s: .33, len: [[0, .17], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .031, scaleH: .0010, iris: ['vec3(.05,.16,.20)', 'vec3(.45,.72,.70)'], pupil: .60 }, `
    float x=c.q.x,y=c.q.y; vec3 col=ramp3(srgb(0x1F8C9C),srgb(0x4FD0B4),srgb(0xDDF8E8),y+c.n1*.05,.115,-.075,.075); col=mix(col,srgb(0x2FA4C4),smoothstep(.30,.10,x)*.45*smoothstep(-.08,.05,y)); col=scaleTone(col,c,.42);
    float l1=bar(y-.020-(x-.05)*.28,0.,.0030,.0022)*smoothstep(.02,.04,x)*(1.-smoothstep(.085,.10,x)), l2=bar(y+.012-(x-.05)*.10,0.,.0025,.002)*smoothstep(.04,.06,x)*(1.-smoothstep(.19,.23,x)); if(p.part==0) col=mix(col,srgb(0x3C8CFF),max(l1,l2)*.7);
    if(c.fin){ web(k,c,srgb(0x6CCFC4),srgb(0xB8F2E4),p.part==5?.82:.62); if(p.part==4) k.col=mix(k.col,srgb(0x2A93A8),smoothstep(.30,.46,abs(c.t-.5))*.6); return; }
    k.col=col; float be=smoothstep(.06,-.10,y); k.metal=mix(.22,.58,be); k.irid=.30; k.rough=.30; flash(k,c,srgb(0x9AF6FF),.55);`, { wave: [.010, -.04, .15, 5.4], fins: [.35, 1.8, .4, .1] }),

  def('anthias', 'Lyretail anthias', 'Pseudanthias squamipinnis', .18, {
    B: .74, cap: .045,
    top: [[0, .040], [.06, .085], [.15, .138], [.28, .172], [.42, .175], [.6, .150], [.78, .100], [.92, .064], [1, .058]], bot: [[0, .038], [.06, .075], [.15, .120], [.28, .155], [.42, .162], [.6, .142], [.78, .092], [.92, .060], [1, .056]],
    wid: [[0, .034], [.1, .068], [.25, .086], [.45, .078], [.7, .050], [.9, .026], [1, .014]], mouth: { len: .080, y: .000, drop: .45, gap: .005, lip: .006 }, eye: { s: .130, y: .045, r: .038 }, oper: .30,
    dorsal: { s0: .25, s1: .86, h: [[0, .06], [.07, .12], [.12, .23], [.17, .12], [.5, .105], [.8, .125], [1, .05]], sweep: [[0, .03], [.12, .08], [.5, .07], [1, .15]], rays: 22, spines: .50, notch: .22 }, anal: { s0: .62, s1: .84, h: [[0, .06], [.4, .14], [1, .05]], sweep: [[0, .07], [1, .14]], rays: 11 },
    caudal: { tip: fork(.36, .150, .62), rays: 15, curve: .5 }, pec: { s: .32, y: -.03, base: .05, len: PEC, fan: [.7, -.6], out: .5, rays: 15 }, pel: { s: .34, len: [[0, .22], [.3, .16], [1, .05]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .024, scaleH: .0008, iris: ['vec3(.22,.06,.20)', 'vec3(.62,.36,.80)'], pupil: .58 }, `
    float x=c.q.x,y=c.q.y; vec3 v=srgb(0xC848E0); vec3 col=ramp3(srgb(0xE8482A),srgb(0xFF8630),srgb(0xFFC2A8),y+c.n1*.05,.10,-.07,.07); col=mix(col,srgb(0xE88AC8),smoothstep(-.09,-.15,y)*.5); col=scaleTone(col,c,.34); if(p.part==0) col=mix(col,srgb(0xFFD24A),smoothstep(.35,.75,gSc.x)*(1.-abs(gSc.y))*(1.-c.sc.z)*.42*smoothstep(.2,.32,x));
    float sd=y-.030+(x-.14)*.62, sm=smoothstep(.12,.15,x)*(1.-smoothstep(.30,.36,x)); if(p.part==0){ col=mix(col,srgb(0xFFB030),bar(sd,0.,.019,.004)*sm*.6); col=mix(col,v,bar(sd,0.,.0105,.003)*sm*.88); }
    if(c.fin){ float e=smoothstep(.35,1.,c.r); web(k,c,mix(srgb(0xFF7A3A),v,e*.8),mix(srgb(0xFFA860),srgb(0xE48CF0),e*.75),.50); if(p.part==4) k.col=mix(k.col,srgb(0xFF5A48),smoothstep(.32,.47,abs(c.t-.5))*.7); k.col=mix(k.col,srgb(0x7A5CFF),smoothstep(.95,.985,c.r)*.6); return; }
    k.col=col; k.metal=.05; k.irid=.10; k.rough=.34; flash(k,c,srgb(0xFFE0A0),.35);`, { wave: [.012, -.05, .16, 5.4], fins: [.32, 1.8, .6, .1] }),

  def('sergeant', 'Sergeant major', 'Abudefduf vaigiensis', .22, {
    B: .80, cap: .045,
    top: [[0, .042], [.06, .095], [.15, .165], [.28, .220], [.42, .232], [.6, .200], [.78, .125], [.92, .070], [1, .064]], bot: [[0, .042], [.06, .088], [.15, .150], [.28, .205], [.42, .220], [.6, .192], [.78, .118], [.92, .068], [1, .062]],
    wid: [[0, .036], [.1, .072], [.25, .094], [.45, .086], [.7, .055], [.9, .028], [1, .015]], mouth: { len: .045, y: .000, drop: .3, gap: .005, lip: .007 }, eye: { s: .135, y: .058, r: .036 }, oper: .285,
    dorsal: { s0: .28, s1: .85, h: [[0, .05], [.12, .09], [.5, .10], [.76, .16], [1, .05]], sweep: [[0, .05], [.7, .14], [1, .16]], rays: 24, spines: .55, notch: .22 }, anal: { s0: .58, s1: .85, h: [[0, .06], [.5, .155], [1, .05]], sweep: [[0, .07], [1, .15]], rays: 13 },
    caudal: { tip: fork(.25, .160, .42), rays: 14 }, pec: { s: .315, y: -.02, base: .06, len: PEC, fan: [.7, -.6], out: .5, rays: 17 }, pel: { s: .34, len: [[0, .19], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .030, scaleH: .0010, iris: ['vec3(.05,.05,.04)', 'vec3(.60,.52,.28)'], pupil: .60 }, `
    float x=c.q.x,y=c.q.y; vec3 col=ramp3(srgb(0x5F8F86),vec3(.60,.72,.72),vec3(.88,.92,.92),y+c.n1*.05,.15,-.06,.07); col=mix(col,srgb(0xEFC81A),smoothstep(.065,.15,y+c.n1*.08)*smoothstep(.12,.30,x)*(1.-smoothstep(.72,.86,x))*.92); col=scaleTone(col,c,.34);
    float w=c.n2*.012+c.n3*.004; float d=9.; d=min(d,abs(x-.300+.12*y+w)-.021); d=min(d,abs(x-.445+.10*y+w)-.023); d=min(d,abs(x-.590+.06*y+w)-.023); d=min(d,abs(x-.735+w)-.021); d=min(d,abs(x-.885+w)-.018);
    float m=smoothstep(.007,-.006,d+max(-y-.09,0.)*.42+c.sc.z*.003); if(c.fin) m*=(p.part==1?smoothstep(.75,.35,c.r):0.);
    if(c.fin){ vec3 r_=mix(srgb(0x7A8F88),srgb(0x2C3A40),smoothstep(.2,.9,c.r)); web(k,c,r_,mix(vec3(.55,.62,.55),r_,.4),p.part==5?.80:.55); if(p.part==1) k.col=mix(k.col,srgb(0xC8B040),smoothstep(.45,.15,c.r)*.6); k.col=mix(k.col,vec3(.018,.026,.045),m*.85); k.a=mix(k.a,1.,m*.7); return; }
    float mt=mix(.30,.55,smoothstep(.05,-.08,y)); col=mix(col,mix(vec3(.010,.016,.030),vec3(.040,.060,.090),c.sc.x),m*.96); k.col=col; k.metal=mt*(1.-m); k.irid=.14; k.rough=.30; flash(k,c,vec3(.80,.95,.98),.45*(1.-m*.8));`, { wave: [.010, -.04, .14, 5.4], fins: [.36, 1.8, .4, .1] }),
]
