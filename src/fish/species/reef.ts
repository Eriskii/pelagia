import { teleostMesh, teleostPaint, type TeleostSpec, type PaintOpts, type Pts } from '../kit/teleost'
import type { Species } from '../registry'
import type { FishLook } from '../kit/material'

/** GLSL helpers available to every reef species. */
export const REEF_FN = /* glsl */ `
float bar(float x,float c,float w,float s){ return smoothstep(c-w-s,c-w+s,x)*(1.-smoothstep(c+w-s,c+w+s,x)); }
vec3 shadeBack(vec3 c,float y,float amt){ return c*mix(1.+amt*.5,1.-amt,smoothstep(-.12,.24,y)); }
float rows_(Cx c){ return c.rows; }
vec3 scaleTone(vec3 c,Cx x,float amt){ amt*=1.35; return c*(1.-amt*.55+amt*(x.sc.y*.55+x.sc.x*.55))*(1.-amt*.60*x.sc.z); }
`
export const SILVER_FN = /* glsl */ `
// mirror flanks: stacked guanine plates that throw back the colour of the water
void silver(inout Sk k, Cx c, vec3 back, vec3 side, float line, float soft){ float y=c.q.y; float b=smoothstep(line-soft,line+soft,y+c.n2*.012); vec3 col=mix(side,back,b); col=scaleTone(col,c,.22);
  col*=.90+.20*smoothstep(.2,.8,c.sc.y); k.col=col; k.metal=mix(.86,.22,b); k.rough=mix(.20,.36,b)+.06*c.sc.z; k.irid=mix(.22,.10,b); }
`
export function def(id: string, name: string, latin: string, size: number, sp: TeleostSpec, po: PaintOpts, look: string, lk: Partial<FishLook> = {}, extra: Partial<Species> = {}): Species {
  return {
    id, name, latin, size, rig: 'fish', mesh: q => teleostMesh(sp, q), paint: teleostPaint(sp, po, look, REEF_FN + SILVER_FN), tex: [1, 1],
    look: { wave: [.010, -.045, .125, 5.6], fins: [.28, 1.6, .5, .12], detail: [1, 1, 0, 1], sheen: .1, ...lk }, ...extra,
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
  }, { scale: .030, iris: ['vec3(.55,.20,.03)', 'vec3(.75,.34,.06)'], pupil: .55 }, `
    float x=c.q.x,y=c.q.y; vec3 or_=mix(srgb(0xFF7A12),srgb(0xE84A06),smoothstep(-.1,.2,y)*.75+c.n1*.35); or_=mix(or_,srgb(0xFFA030),smoothstep(-.06,-.18,y)*.5);
    vec3 col=scaleTone(or_,c,.22); float w=c.n2*.008;
    float b1=x-(.262-.9*(y-.02)*(y-.02))+w, b2=x-(.575-.055*exp(-pow((y-.01)/.075,2.))+.25*y*y)+w, b3=x-.955+w;
    float d=min(min(abs(b1)-.034,abs(b2)-mix(.040,.052,smoothstep(.12,-.02,abs(y)))),abs(b3)-.024);
    if(p.part==1||p.part==3) d=min(d,1.); if(p.part==4) d=1.; if(p.part==1&&abs(b2)<.06) d=abs(b2)-.030;
    float blk=smoothstep(.013,.007,d), wht=smoothstep(.003,-.003,d); col=mix(col,vec3(.010,.009,.010),blk); col=mix(col,vec3(.86,.89,.90)*(.94+.08*c.sc.y),wht);
    if(c.fin){ float edge=smoothstep(.72,.80,c.r+.04*c.n2)*(1.-.0); float rim=smoothstep(.955,.985,c.r); col=mix(col,vec3(.012),edge*(p.part==5?.9:1.)); col=mix(col,vec3(.75),rim*.5); k.trans=.5; }
    k.col=col; k.rough=.34;`, { wave: [.012, -.05, .15, 5.2], fins: [.42, 1.8, .6, .1] }),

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
    float x=c.q.x,y=c.q.y; vec3 bl=mix(srgb(0x1450F0),srgb(0x0A2FC0),smoothstep(-.1,.24,y)+c.n1*.4); bl=mix(bl,srgb(0x2A7BFF),smoothstep(-.05,-.22,y)*.5); vec3 col=scaleTone(bl,c,.12);
    float w=c.n2*.010; // the painter's palette: a black loop from the eye along the back, with a blue thumb-hole
    vec2 q=vec2(x,y); float up=smoothstep(-.006,.006,y-(.055+.16*smoothstep(.12,.30,x)-.115*smoothstep(.45,.90,x))+w); float back=up*step(.15,x);
    float loop_=smoothstep(.013,-.004,abs(length((q-vec2(.50,.055))*vec2(.62,1.35))-.128)-.030+w); loop_*=smoothstep(.18,.24,x);
    float hole=smoothstep(1.03,.97,length((q-vec2(.475,.065))/vec2(.165,.062))+w*3.); float body=max(back,loop_*step(-.13,y)); body=max(body,smoothstep(.62,.70,x)*smoothstep(.090,.080,abs(y-.012)+w)); body*=1.-hole;
    float eyeb=smoothstep(.006,-.004,abs(y-.088-(x-.165)*.45)-.028)*smoothstep(.13,.16,x)*(1.-smoothstep(.26,.30,x)); body=max(body,eyeb);
    float yel=smoothstep(.0,.012,(x-.865)-abs(y)*1.55+w)*1.; col=mix(col,vec3(.006,.007,.012),sat(body)); vec3 yc=srgb(0xFFD400);
    if(p.part==4){ float e=smoothstep(.10,.135,abs(p.a-.5)*1.-.33); col=mix(yc,vec3(.008,.010,.03),smoothstep(.36,.40,abs(p.a-.5))); } else if(p.part==0) col=mix(col,yc,yel);
    if(p.part==1||p.part==3){ col=mix(bl,vec3(.004,.006,.02),smoothstep(.70,.86,c.r)); col=mix(col,bl*1.5,smoothstep(.94,.98,c.r)); if(p.part==1) col=mix(col,vec3(.006,.007,.012),smoothstep(.35,.05,c.r)*.7); }
    if(p.part==5){ col=mix(bl*.5,yc,smoothstep(.45,.75,c.r)*.8); k.a=.85; }
    k.col=col; k.irid=.05;`, { wave: [.006, -.03, .11, 5.6], fins: [.50, 1.9, .4, .1] }),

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
    float x=c.q.x,y=c.q.y; vec3 a=srgb(0xFFD900), b=srgb(0xF2B400); vec3 col=mix(a,b,sat(.25+c.n1*.7+smoothstep(.1,.32,y)*.35)); col=scaleTone(col,c,.10);
    float st=.5+.5*sin(x*150.+y*30.+c.n1*6.); col*=mix(1.,.93+.07*st,smoothstep(.3,.45,x)); // faint pinstripes
    float sc_=smoothstep(1.1,.8,length(vec2((x-.93)/.034,(y-.002)/.0075))); if(p.part==0) col=mix(col,vec3(.93),sc_);
    if(c.fin){ col=mix(col,a*1.05,.5); col=mix(col,srgb(0xFFF07A),smoothstep(.93,.99,c.r)*.6); }
    k.col=col; k.trans=max(k.trans,.10);`, { wave: [.005, -.03, .10, 5.6], fins: [.52, 1.9, .5, .1] }),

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
    float x=c.q.x,y=c.q.y; float w=c.n2*.010; vec3 wh=vec3(.88,.88,.82), ye=srgb(0xFFD21E), bk=vec3(.010,.009,.012); vec3 col=wh; float t=x+.05*y;
    col=mix(col,ye,smoothstep(.36,.60,x)); col=mix(col,wh,bar(t,.345,.028,.012)*.6);
    float b1=bar(t+.10*y*y+w,.232,.056,.004), b2=bar(t+.16*y*y+w,.735,.092,.004); col=mix(col,bk,max(b1,b2)); 
    float ln=bar(t+.16*y*y+w,.842,.005,.003); col=mix(col,vec3(.75,.85,.95),ln);
    float sn=smoothstep(.17,.13,x); col=mix(col,wh,sn); float sad=smoothstep(1.05,.85,length(vec2((x-.085)/.045,(y-.012)/.030))); col=mix(col,srgb(0xF07010),sad); col=mix(col,bk,smoothstep(.020,.008,x)); float sl=bar(x,.135,.004,.002)*step(0.,y); col=mix(col,bk,sl);
    float eb=bar(y-.150-(x-.2)*.3,0.,.004,.002)*bar(x,.205,.03,.01); col=mix(col,vec3(.6,.75,.95),eb);
    if(p.part==4){ col=mix(bk,vec3(.85),bar(c.r,.93,.02,.01)); col=mix(col,ye,smoothstep(.12,.0,c.r)); }
    if(p.part==1){ col=mix(col,wh,smoothstep(.16,.26,.36-c.t)*step(c.t,.25)); if(c.t<.17) col=wh; }
    if(p.part==6) col=bk; if(p.part==5){ col=vec3(.7,.7,.6); k.a=.5; }
    col=scaleTone(col,c,.10); k.col=col;`, { wave: [.004, -.02, .09, 5.4], fins: [.55, 1.9, .7, .1] }),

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
    float x=c.q.x,y=c.q.y; vec3 bl=mix(srgb(0x1C49C8),srgb(0x0E2C96),smoothstep(-.1,.28,y)+c.n1*.3), ye=srgb(0xFFCF1A), nv=vec3(.008,.012,.045), lb=srgb(0x58B8FF);
    float ang=.27+.10*x; float u=(y*cos(ang)-(x-.30)*sin(ang)*.72+c.n1*.006); float f=fract(u*30.); float ln=smoothstep(.10,.18,f)*(1.-smoothstep(.50,.58,f)); 
    vec3 col=mix(bl,ye,ln); col=scaleTone(col,c,.18);
    float ed=x-(.335-.7*y*y); float fc=smoothstep(.004,-.004,ed+c.n2*.006); // face
    col=mix(col,mix(srgb(0x6E93C8),srgb(0x3F62A8),smoothstep(.0,.2,y)),fc);
    float patch_=bar(ed,-.035,.034,.005)*smoothstep(-.20,-.15,y)*(1.-smoothstep(.13,.19,y)); col=mix(col,nv,patch_); col=mix(col,lb,bar(ed,-.074,.0045,.002)*smoothstep(-.22,-.16,y)+bar(ed,.002,.0035,.002)*smoothstep(-.2,-.15,y)*(1.-smoothstep(.10,.16,y)));
    float m=x-(.175-.22*(y-.08)+.4*(y-.08)*(y-.08)); float mask_=bar(m,.0,.034,.004)*smoothstep(-.07,-.03,y); col=mix(col,nv,mask_); col=mix(col,lb,max(bar(m,-.040,.004,.002),bar(m,.040,.004,.002))*smoothstep(-.09,-.04,y));
    col=mix(col,vec3(.80,.86,.90),smoothstep(.115,.075,x)*.9);
    if(p.part==4) col=mix(srgb(0xFFC21A),srgb(0xFF9D12),c.r); if(p.part==3){ col=mix(nv,srgb(0x2E66D8),bar(fract(c.r*4.+c.t*1.5),.5,.12,.05)); } if(p.part==1&&c.r>.12) col=mix(mix(bl,ye,ln),ye,smoothstep(.55,1.,c.t)*smoothstep(.3,.8,c.r)); if(p.part==5||p.part==6) col=mix(nv,bl,.6);
    k.col=col; k.irid=.06;`, { wave: [.006, -.03, .10, 5.4], fins: [.46, 1.7, .6, .1] }),

  def('chromis', 'Blue-green chromis', 'Chromis viridis', .16, {
    B: .78, cap: .045,
    top: [[0, .040], [.06, .085], [.15, .145], [.28, .190], [.42, .200], [.6, .172], [.78, .110], [.92, .066], [1, .060]], bot: [[0, .038], [.06, .080], [.15, .135], [.28, .180], [.42, .190], [.6, .165], [.78, .102], [.92, .062], [1, .058]],
    wid: [[0, .034], [.1, .070], [.25, .092], [.45, .084], [.7, .052], [.9, .026], [1, .014]], mouth: { len: .045, y: .008, drop: .5, gap: .005, lip: .006 }, eye: { s: .125, y: .042, r: .042 }, oper: .28,
    dorsal: { s0: .27, s1: .82, h: [[0, .05], [.12, .10], [.5, .11], [.75, .13], [1, .05]], sweep: [[0, .05], [1, .16]], rays: 20, spines: .55, notch: .2 }, anal: { s0: .56, s1: .82, h: [[0, .06], [.4, .13], [1, .05]], sweep: [[0, .07], [1, .14]], rays: 12 },
    caudal: { tip: fork(.29, .165, .52), rays: 14 }, pec: { s: .31, y: -.02, base: .05, len: PEC, fan: [.7, -.6], out: .5, rays: 13 }, pel: { s: .33, len: [[0, .17], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .036, scaleH: .0012, iris: ['vec3(.20,.42,.45)', 'vec3(.55,.80,.80)'], pupil: .54 }, `
    float y=c.q.y; vec3 a=srgb(0x4FE3D2), b=srgb(0x2FA9C8), d=srgb(0xCFFBEF); vec3 col=mix(a,b,smoothstep(-.02,.2,y)+c.n1*.2); col=mix(col,d,smoothstep(-.02,-.17,y)*.75); col=scaleTone(col,c,.28); if(c.fin){ col=mix(a,d,.4); k.a=mix(1.,.62,smoothstep(.2,.8,c.r)*(1.-c.fr.x)); }
    k.col=col; k.metal=.35; k.irid=.35; k.rough=.30;`, { wave: [.010, -.04, .15, 5.4], fins: [.35, 1.8, .4, .1] }),

  def('anthias', 'Lyretail anthias', 'Pseudanthias squamipinnis', .18, {
    B: .74, cap: .045,
    top: [[0, .040], [.06, .085], [.15, .138], [.28, .172], [.42, .175], [.6, .150], [.78, .100], [.92, .064], [1, .058]], bot: [[0, .038], [.06, .075], [.15, .120], [.28, .155], [.42, .162], [.6, .142], [.78, .092], [.92, .060], [1, .056]],
    wid: [[0, .034], [.1, .068], [.25, .086], [.45, .078], [.7, .050], [.9, .026], [1, .014]], mouth: { len: .080, y: .000, drop: .45, gap: .005, lip: .006 }, eye: { s: .130, y: .045, r: .038 }, oper: .30,
    dorsal: { s0: .25, s1: .86, h: [[0, .06], [.07, .12], [.12, .23], [.17, .12], [.5, .105], [.8, .125], [1, .05]], sweep: [[0, .03], [.12, .08], [.5, .07], [1, .15]], rays: 22, spines: .50, notch: .22 }, anal: { s0: .62, s1: .84, h: [[0, .06], [.4, .14], [1, .05]], sweep: [[0, .07], [1, .14]], rays: 11 },
    caudal: { tip: fork(.36, .150, .62), rays: 15, curve: .5 }, pec: { s: .32, y: -.03, base: .05, len: PEC, fan: [.7, -.6], out: .5, rays: 15 }, pel: { s: .34, len: [[0, .22], [.3, .16], [1, .05]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .028, scaleH: .0010, iris: ['vec3(.45,.20,.40)', 'vec3(.65,.45,.85)'], pupil: .52 }, `
    float x=c.q.x,y=c.q.y; vec3 a=srgb(0xFF8A2A), b=srgb(0xFF5A5A), v=srgb(0xD85AD0); vec3 col=mix(a,b,smoothstep(-.05,.15,y)*.6+c.n1*.4); col=mix(col,srgb(0xFFC98A),smoothstep(-.02,-.15,y)*.7); col=scaleTone(col,c,.25); if(p.part==0) col=mix(col,srgb(0xFFD45A),smoothstep(.55,.85,c.sc.x)*.28);
    float st=bar(y-.030+(x-.14)*.62,0.,.011,.004)*smoothstep(.12,.15,x)*(1.-smoothstep(.30,.36,x)); col=mix(col,v,st*.85); if(c.fin){ col=mix(col,v,smoothstep(.4,1.,c.r)*.55); k.a=mix(1.,.75,smoothstep(.2,.8,c.r)*(1.-c.fr.x)); }
    k.col=col; k.metal=.08; k.irid=.12;`, { wave: [.012, -.05, .16, 5.4], fins: [.32, 1.8, .6, .1] }),

  def('sergeant', 'Sergeant major', 'Abudefduf vaigiensis', .22, {
    B: .80, cap: .045,
    top: [[0, .042], [.06, .095], [.15, .165], [.28, .220], [.42, .232], [.6, .200], [.78, .125], [.92, .070], [1, .064]], bot: [[0, .042], [.06, .088], [.15, .150], [.28, .205], [.42, .220], [.6, .192], [.78, .118], [.92, .068], [1, .062]],
    wid: [[0, .036], [.1, .072], [.25, .094], [.45, .086], [.7, .055], [.9, .028], [1, .015]], mouth: { len: .045, y: .000, drop: .3, gap: .005, lip: .007 }, eye: { s: .135, y: .058, r: .036 }, oper: .285,
    dorsal: { s0: .28, s1: .85, h: [[0, .05], [.12, .09], [.5, .10], [.76, .16], [1, .05]], sweep: [[0, .05], [.7, .14], [1, .16]], rays: 24, spines: .55, notch: .22 }, anal: { s0: .58, s1: .85, h: [[0, .06], [.5, .155], [1, .05]], sweep: [[0, .07], [1, .15]], rays: 13 },
    caudal: { tip: fork(.25, .160, .42), rays: 14 }, pec: { s: .315, y: -.02, base: .06, len: PEC, fan: [.7, -.6], out: .5, rays: 17 }, pel: { s: .34, len: [[0, .19], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .034, scaleH: .0012, iris: ['vec3(.10,.10,.08)', 'vec3(.70,.65,.40)'], pupil: .55 }, `
    float x=c.q.x,y=c.q.y; vec3 col=mix(vec3(.62,.72,.72),vec3(.35,.50,.55),smoothstep(-.02,.20,y)); col=mix(col,srgb(0xF2D21C),smoothstep(.07,.17,y+c.n1*.08)*.95); col=mix(col,vec3(.85,.9,.9),smoothstep(.0,-.14,y)*.7); col=scaleTone(col,c,.25);
    float w=c.n2*.008; float d=9.; d=min(d,abs(x-.300+.12*y+w)-.020); d=min(d,abs(x-.445+.10*y+w)-.022); d=min(d,abs(x-.590+.06*y+w)-.022); d=min(d,abs(x-.735+w)-.020); d=min(d,abs(x-.885+w)-.017);
    float m=smoothstep(.005,-.005,d+max(-y-.12,0.)*.5); if(p.part==4||p.part==5) m=0.; if(p.part==1&&c.r>.55) m*=.5; col=mix(col,vec3(.018,.026,.045),m*.96); if(c.fin&&m<.5){ col=mix(vec3(.45,.55,.55),vec3(.2,.28,.3),c.r); k.a=mix(1.,.6,smoothstep(.2,.8,c.r)*(1.-c.fr.x)); }
    k.col=col; k.metal=.25; k.irid=.12; k.rough=.32;`, { wave: [.010, -.04, .14, 5.4], fins: [.36, 1.8, .4, .1] }),
]
