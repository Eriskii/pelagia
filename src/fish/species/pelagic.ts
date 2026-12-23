import { def, fork } from './reef'
import type { Species } from '../registry'
import { PART, finSheet, ruv, v3, type V3 } from '../kit/builder'
import { TR } from '../kit/teleost'
import { curve, lerp } from '../../core/math'

export const PELAGIC: Species[] = [
  def('sardine', 'Sardine', 'Sardina pilchardus', .22, {
    B: .83, cap: .05,
    top: [[0, .022], [.06, .050], [.15, .074], [.3, .092], [.45, .093], [.65, .072], [.85, .040], [1, .030]], bot: [[0, .024], [.06, .056], [.15, .086], [.3, .108], [.45, .108], [.65, .080], [.85, .042], [1, .029]],
    wid: [[0, .018], [.08, .040], [.25, .058], [.45, .056], [.7, .036], [.9, .017], [1, .010]], mouth: { len: .060, y: .006, drop: .5, gap: .0038, lip: .004 }, eye: { s: .105, y: .018, r: .028 }, oper: .235,
    dorsal: { s0: .42, s1: .56, h: [[0, .06], [.15, .10], [.6, .055], [1, .035]], sweep: [[0, .06], [1, .05]], rays: 16 }, anal: { s0: .76, s1: .90, h: [[0, .035], [1, .018]], sweep: [[0, .03], [1, .03]], rays: 16 },
    caudal: { tip: fork(.205, .105, .62), rays: 18 }, pec: { s: .25, y: -.075, base: .025, len: [[0, .13], [1, .05]], fan: [.2, -.5], out: .3, rays: 14 }, pel: { s: .52, len: [[0, .07], [1, .03]], fan: [.1, -.2], out: .25, rays: 7, base: .02 },
  }, { scale: .022, scaleH: .0006, iris: ['vec3(.35,.38,.38)', 'vec3(.75,.78,.72)'], pupil: .56 }, `
    float y=c.q.y; silver(k,c,mix(srgb(0x0B2F42),srgb(0x2A7F78),smoothstep(.090,.034,y+c.n1*.02)),vec3(.88,.91,.90),.030,.012); float sp=smoothstep(1.,.55,length(vec2((fract(c.q.x*11.+.3*c.n1)-.5)*2.6,(y-.020)/.0085))+c.n2*.3)*step(.24,c.q.x)*step(c.q.x,.80); if(!c.fin) k.col=mix(k.col,vec3(.02,.05,.07),sp*.72);
    if(!c.fin){ k.col=mix(k.col,vec3(.75,.78,.60),smoothstep(.028,.018,y)*smoothstep(.004,.014,y)*.35*(1.-sp)); k.col=mix(k.col,k.col*vec3(1.06,.98,.86),smoothstep(.24,.16,c.q.x)*.6); }
    else { web(k,c,vec3(.34,.42,.42),vec3(.55,.64,.62),.72); if(p.part==4) k.col=mix(k.col,vec3(.05,.08,.09),smoothstep(.55,1.,c.r)*.6); k.metal=.1; }`, { wave: [.012, -.05, .15, 6.4], fins: [.12, 1, .2, .1] }, {}),

  def('trevally', 'Bigeye trevally', 'Caranx sexfasciatus', .75, {
    B: .80, cap: .05, keel: .012,
    top: [[0, .036], [.05, .080], [.13, .130], [.25, .168], [.40, .178], [.58, .150], [.76, .088], [.9, .036], [.97, .022], [1, .024]], bot: [[0, .036], [.05, .070], [.13, .108], [.25, .142], [.40, .156], [.58, .138], [.76, .080], [.9, .033], [.97, .021], [1, .023]],
    wid: [[0, .030], [.08, .060], [.22, .086], [.42, .082], [.65, .052], [.85, .024], [1, .014]], mouth: { len: .095, y: -.004, drop: .30, gap: .0045, lip: .005 }, eye: { s: .145, y: .040, r: .036 }, oper: .285,
    dorsal: { s0: .33, s1: .52, h: [[0, .04], [.25, .10], [.6, .07], [1, .015]], sweep: [[0, .05], [1, .05]], rays: 8, spines: 1, notch: .4 }, dorsal2: { s0: .54, s1: .94, h: [[0, .05], [.06, .17], [.16, .09], [.4, .055], [1, .025]], sweep: [[0, .06], [.06, .16], [.2, .08], [1, .05]], rays: 20 },
    anal: { s0: .58, s1: .94, h: [[0, .05], [.06, .16], [.16, .085], [.4, .05], [1, .025]], sweep: [[0, .06], [.06, .15], [.2, .08], [1, .05]], rays: 17 }, caudal: { tip: fork(.25, .215, .70), rays: 18, curve: .4 },
    pec: { s: .305, y: -.030, base: .035, len: [[0, .30], [.15, .27], [.5, .14], [1, .05]], fan: [-.02, -.52], out: .30, rays: 18 }, pel: { s: .32, len: [[0, .12], [1, .05]], fan: [.1, -.2], out: .2, rays: 5, base: .025 },
  }, { scale: .012, scaleH: .0004, iris: ['vec3(.20,.18,.12)', 'vec3(.70,.62,.40)'], pupil: .60 }, `
    float x=c.q.x,y=c.q.y; silver(k,c,mix(srgb(0x1E3F4E),srgb(0x5F8C92),smoothstep(.15,.05,y+c.n1*.03)),vec3(.86,.89,.88),.045,.045); float ll=smoothstep(.0075,.003,abs(y-.004))*smoothstep(.55,.62,x); float sq_=.65+.35*smoothstep(.2,.8,abs(fract(x*70.)-.5)*2.); if(!c.fin){ k.col=mix(k.col,vec3(.07,.08,.09),ll*.8*sq_); k.h+=.0010*ll*sq_; float bs=length(vec2((x-.268)/.013,(y-.055)/.011)); k.col=mix(vec3(.012),k.col,smoothstep(.75,1.05,bs)); k.metal*=smoothstep(.7,1.1,bs); k.col=mix(k.col,k.col*vec3(1.08,1.0,.82),smoothstep(.05,-.02,y)*smoothstep(.45,.2,x)*.4); }
    if(c.fin){ vec3 r_=mix(vec3(.20,.24,.25),vec3(.035,.045,.05),smoothstep(.4,1.,c.r)); web(k,c,r_,mix(vec3(.36,.42,.42),r_,.55),p.part==5?.35:.50); if((p.part==2||p.part==3)&&c.t<.16){ k.col=mix(k.col,vec3(.9),smoothstep(.86,.93,c.r)); k.a=1.; } if(p.part==4) k.col=mix(k.col,srgb(0x6A7A48),smoothstep(.6,.2,c.r)*.4); k.metal=.12; }`, { wave: [.006, -.05, .16, 5.0], fins: [.08, 1, .2, .05] }),

  def('barracuda', 'Great barracuda', 'Sphyraena barracuda', 1.35, {
    B: .86, cap: .012,
    top: [[0, .008], [.05, .018], [.12, .036], [.2, .050], [.32, .062], [.5, .066], [.7, .056], [.88, .034], [1, .030]], bot: [[0, .010], [.05, .024], [.12, .040], [.2, .052], [.32, .064], [.5, .068], [.7, .058], [.88, .034], [1, .029]],
    wid: [[0, .008], [.06, .022], [.15, .038], [.3, .050], [.5, .052], [.75, .038], [.92, .018], [1, .011]], mouth: { len: .115, y: -.002, drop: .12, gap: .0036, lip: .0035 }, eye: { s: .150, y: .016, r: .0195 }, oper: .265,
    dorsal: { s0: .43, s1: .51, h: [[0, .055], [.3, .07], [1, .02]], sweep: [[0, .05], [1, .05]], rays: 5, spines: 1, notch: .4 }, dorsal2: { s0: .74, s1: .84, h: [[0, .07], [.1, .085], [.6, .045], [1, .03]], sweep: [[0, .06], [1, .07]], rays: 10 },
    anal: { s0: .74, s1: .835, h: [[0, .06], [.1, .08], [.6, .04], [1, .03]], sweep: [[0, .06], [1, .07]], rays: 10 }, caudal: { tip: fork(.165, .110, .48), rays: 18 },
    pec: { s: .285, y: -.022, base: .02, len: [[0, .10], [.4, .08], [1, .04]], fan: [.1, -.4], out: .3, rays: 13 }, pel: { s: .40, len: [[0, .07], [1, .03]], fan: [.1, -.2], out: .2, rays: 6, base: .015 },
  }, { scale: .010, scaleH: .0004, iris: ['vec3(.25,.24,.16)', 'vec3(.80,.76,.50)'], pupil: .56 }, `
    float x=c.q.x,y=c.q.y; silver(k,c,mix(srgb(0x24404A),srgb(0x4F7278),smoothstep(.06,.03,y)),vec3(.88,.90,.88),.030,.016); float b=smoothstep(.20,.65,sin(x*150.+c.n1*2.2+y*34.))*smoothstep(.002,.03,y)*smoothstep(.27,.33,x); if(!c.fin){ k.col=mix(k.col,vec3(.05,.08,.09),b*.50); float bl=smoothstep(.62,.68,vnoise(vec3(x*34.,y*46.,uSeed))+c.n3*.06)*smoothstep(.0,-.03,y)*smoothstep(.48,.65,x); k.col=mix(k.col,vec3(.018),bl*.88); k.metal*=1.-max(b*.4,bl); k.col=mix(k.col,vec3(.55,.58,.55),smoothstep(.12,.02,x)*.35); }
    if(c.fin){ vec3 r_=mix(vec3(.18,.20,.20),vec3(.025),smoothstep(.2,.8,c.r)); web(k,c,r_,r_*1.3,p.part==5?.7:.30); if(p.part==4){ float w_=smoothstep(.85,.95,c.r)*step(.30,abs(c.t-.5)); k.col=mix(k.col,vec3(.8),w_); } k.metal=.1; }`, { wave: [.004, -.03, .11, 6.0], fins: [.10, 1.2, .2, .05] }),

  def('tuna', 'Yellowfin tuna', 'Thunnus albacares', 1.8, {
    B: .84, cap: .045, keel: .020,
    top: [[0, .020], [.05, .052], [.13, .092], [.25, .126], [.38, .136], [.55, .118], [.72, .074], [.86, .032], [.95, .013], [1, .012]], bot: [[0, .022], [.05, .054], [.13, .094], [.25, .128], [.38, .138], [.55, .120], [.72, .074], [.86, .032], [.95, .013], [1, .012]],
    wid: [[0, .018], [.06, .044], [.18, .084], [.35, .100], [.55, .086], [.74, .048], [.88, .020], [1, .010]], mouth: { len: .085, y: -.006, drop: .25, gap: .0038, lip: .004 }, eye: { s: .115, y: .018, r: .021 }, oper: .285,
    dorsal: { s0: .32, s1: .54, h: [[0, .06], [.08, .115], [.4, .055], [1, .02]], sweep: [[0, .04], [1, .05]], rays: 14, spines: 1, notch: .3 }, dorsal2: { s0: .565, s1: .66, h: [[0, .05], [.25, .29], [.4, .20], [.7, .06], [1, .02]], sweep: [[0, .06], [.25, .30], [.45, .17], [1, .05]], rays: 14, notch: 0 },
    anal: { s0: .62, s1: .71, h: [[0, .05], [.25, .28], [.4, .19], [.7, .06], [1, .02]], sweep: [[0, .06], [.25, .29], [.45, .16], [1, .05]], rays: 14 }, caudal: { tip: fork(.185, .200, .72), rays: 22, curve: .75 },
    finlets: { s0: .70, s1: .925, n: 8, h: .026 }, pec: { s: .30, y: .000, base: .035, len: [[0, .28], [.12, .26], [.4, .12], [1, .04]], fan: [-.02, -.40], out: .22, rays: 26 }, pel: { s: .33, len: [[0, .11], [1, .04]], fan: [.1, -.2], out: .2, rays: 6, base: .025 },
  }, { scale: .006, scaleH: .0002, rough: .26, iris: ['vec3(.12,.12,.10)', 'vec3(.55,.56,.50)'], pupil: .60 }, `
    float x=c.q.x,y=c.q.y; silver(k,c,mix(srgb(0x050F2A),srgb(0x123C80),smoothstep(.135,.065,y+c.n1*.015)),vec3(.86,.89,.90),.052,.016); vec3 gold=srgb(0xE9B52C); if(!c.fin){ float g=bar(y+c.n1*.010,.050,.011,.012)*smoothstep(.10,.3,x)*(1.-smoothstep(.80,.95,x)); k.col=mix(k.col,gold,g*.75); k.col=mix(k.col,srgb(0x2F7FD0),bar(y,.070,.006,.008)*.5*smoothstep(.2,.35,x));
      float ch=smoothstep(.45,.85,sin(x*150.+abs(y+.05)*120.+c.n1*2.))*smoothstep(.0,-.05,y)*smoothstep(.34,.48,x)*(1.-smoothstep(.78,.88,x)); k.col*=1.-.20*ch; float co=smoothstep(.36,.30,x+.6*abs(y))*smoothstep(.24,.29,x); k.h+=.0004*co*c.sc.x; k.col=mix(k.col,k.col*vec3(1.05,1.,.88),smoothstep(.02,-.08,y)*.5); }
    if(p.part==2||p.part==3){ k.col=mix(gold,srgb(0xF6D348),c.r)*(.85+.2*c.fr.x); k.metal=.12; k.a=1.; } if(p.part==9){ k.col=mix(srgb(0xFFD21E),vec3(.02),smoothstep(.75,.95,abs(p.b*2.-1.))*.6); k.a=1.; } if(p.part==1||p.part==5||p.part==6){ k.col=mix(vec3(.16,.18,.17),gold,.35*smoothstep(.2,.8,c.r)); k.metal=.1; k.a=1.; } if(p.part==4&&c.fin){ k.col=mix(vec3(.10,.11,.12),vec3(.05,.055,.065),c.r); k.metal=.3; k.a=1.; }`, { wave: [.002, -.03, .13, 4.2], fins: [.05, 1, .05, 0] }),

  def('mahi', 'Mahi-mahi', 'Coryphaena hippurus', 1.3, {
    B: .83, cap: .055,
    top: [[0, .060], [.04, .118], [.09, .150], [.17, .160], [.3, .148], [.5, .115], [.7, .076], [.88, .040], [1, .028]], bot: [[0, .044], [.04, .070], [.1, .092], [.2, .112], [.32, .114], [.5, .098], [.7, .068], [.88, .037], [1, .027]],
    wid: [[0, .034], [.06, .056], [.18, .072], [.35, .068], [.6, .046], [.85, .022], [1, .012]], mouth: { len: .080, y: -.030, drop: .28, gap: .0045, lip: .006 }, eye: { s: .125, y: -.002, r: .0195 }, oper: .255,
    dorsal: { s0: .085, s1: .96, h: [[0, .05], [.08, .125], [.2, .145], [.5, .105], [.8, .07], [.97, .045], [1, .02]], sweep: [[0, .06], [.3, .11], [1, .07]], rays: 56, notch: 0 }, anal: { s0: .50, s1: .96, h: [[0, .06], [.05, .078], [.3, .05], [1, .03]], sweep: [[0, .05], [1, .05]], rays: 26 },
    caudal: { tip: fork(.225, .190, .74), rays: 20, curve: .6 }, pec: { s: .275, y: -.02, base: .03, len: [[0, .17], [.3, .12], [1, .04]], fan: [.05, -.45], out: .4, rays: 19 }, pel: { s: .28, len: [[0, .15], [.3, .10], [1, .04]], fan: [.05, -.2], out: .2, rays: 6, base: .025 },
  }, { scale: .007, scaleH: .0002, rough: .28, iris: ['vec3(.30,.32,.15)', 'vec3(.80,.78,.35)'], pupil: .58 }, `
    float x=c.q.x,y=c.q.y; vec3 bk=srgb(0x0A5CA8), gr=srgb(0x1FB46A), yl=srgb(0xFFD21E); vec3 col=mix(yl,gr,smoothstep(-.035,.07,y+c.n1*.05)); col=mix(col,bk,smoothstep(.055,.13,y+c.n1*.05)); col=mix(col,vec3(.96,.95,.72),smoothstep(-.055,-.12,y)*.65); col=mix(col,srgb(0x0E8A8E),smoothstep(.14,.03,x)*.35*smoothstep(-.02,.05,y)); col=scaleTone(col,c,.20);
    vec3 w=worley(vec2(x,y)*46.+uSeed,.9); float sp=smoothstep(.22,.10,w.x)*step(.45,w.z); if(!c.fin) col=mix(col,mix(srgb(0x0E50D8),vec3(.01,.03,.08),step(.75,w.z)),sp*.85); vec3 w2=worley(vec2(x,y)*30.+9.,.9); if(!c.fin) col=mix(col,srgb(0x6FF0FF),smoothstep(.12,.05,w2.x)*.75);
    if(p.part==1&&c.fin){ vec3 a_=mix(srgb(0x0F50B8),srgb(0x1FA8E8),c.r); web(k,c,a_*.85,mix(a_,srgb(0x3FD8D0),.3),.30); k.irid=.35; k.metal=.12; return; } if(p.part==4&&c.fin){ web(k,c,yl,srgb(0xF2C318),.25); return; } if(p.part==3&&c.fin){ web(k,c,mix(gr,yl,.6),mix(gr,yl,.35),.35); return; } if(p.part==5||p.part==6){ web(k,c,srgb(0x2A86D0),srgb(0x58B0E8),.45); return; }
    k.col=col; k.metal=.50; k.irid=.34; k.rough=.27; flash(k,c,mix(srgb(0xC8FF9A),srgb(0x4AE0FF),smoothstep(.0,.10,y)),.40);`, { wave: [.008, -.05, .17, 6.0], fins: [.10, 1, .8, .05] }),

  def('sailfish', 'Sailfish', 'Istiophorus platypterus', 2.8, {
    B: .72, cap: .035, keel: .012,
    top: [[0, .024], [.05, .046], [.13, .068], [.25, .084], [.4, .084], [.6, .066], [.8, .040], [.93, .021], [1, .018]], bot: [[0, .022], [.05, .042], [.13, .064], [.25, .082], [.4, .084], [.6, .068], [.8, .040], [.93, .021], [1, .018]],
    wid: [[0, .020], [.08, .036], [.2, .050], [.4, .052], [.65, .038], [.88, .017], [1, .011]], mouth: { len: .095, y: -.004, drop: .12, gap: .0032, lip: .0035 }, eye: { s: .125, y: .012, r: .0170 }, oper: .235,
    dorsal: { s0: .17, s1: .74, h: [[0, .08], [.06, .135], [.25, .185], [.5, .270], [.68, .285], [.85, .19], [1, .04]], sweep: [[0, .04], [.5, .09], [1, .10]], rays: 40, notch: .06, bend: .3 }, dorsal2: { s0: .845, s1: .90, h: [[0, .03], [1, .02]], sweep: [[0, .03], [1, .05]], rays: 7 },
    anal: { s0: .60, s1: .72, h: [[0, .06], [.2, .09], [1, .015]], sweep: [[0, .06], [1, .05]], rays: 12 }, caudal: { tip: fork(.170, .235, .76), rays: 24, curve: .7 },
    pec: { s: .26, y: -.030, base: .022, len: [[0, .17], [.2, .14], [1, .03]], fan: [-.05, -.45], out: .3, rays: 18 }, pel: { s: .27, len: [[0, .34], [.2, .25], [1, .04]], fan: [.04, -.06], out: .12, rays: 3, base: .012 },
    extra: (b, api, q) => { // the bill
      const n = Math.max(5, Math.round(14 * Math.sqrt(q)))
      b.grid(Math.max(4, Math.round(18 * Math.sqrt(q))), n, (u, v) => { const th = v * Math.PI * 2, r = lerp(.0195, .0012, Math.pow(u, .62)) * api.B, z = api.Z(.045) + u * .268 * api.B * 1.32; return { p: [Math.sin(th) * r, (.004 - .004 * u) * api.B + Math.cos(th) * r * .72, z], uv: ruv(TR.body, .012 + .02 * (1 - u), .55 + .4 * Math.abs(v * 2 - 1)), part: PART.body, s: 0, pt: [.03 * (1 - u), .2 + .3 * Math.abs(v * 2 - 1), .01, 1] } }, { wrapV: true })
    },
  }, { scale: .006, scaleH: .0002, rough: .27, iris: ['vec3(.10,.12,.14)', 'vec3(.50,.55,.55)'], pupil: .55 }, `
    float x=c.q.x,y=c.q.y; silver(k,c,mix(srgb(0x050E30),srgb(0x1A54A8),smoothstep(.085,.025,y+c.n1*.015)),vec3(.86,.89,.92),.018,.014); if(!c.fin){ float b=smoothstep(.50,.8,sin(x*58.+c.n1*1.5))*smoothstep(.05,-.0,y)*smoothstep(-.075,-.02,y)*smoothstep(.2,.28,x); float dots=smoothstep(.40,.25,abs(fract(y*110.)-.5)); k.col=mix(k.col,srgb(0x7FC8FF),b*dots*.75); k.col=mix(k.col,srgb(0x8A6A3A),bar(y+c.n1*.01,.014,.004,.008)*.35); }
    if(p.part==1&&c.fin){ vec3 w=worley(vec2(c.t*26.,c.r*7.)+uSeed,.9); vec3 a_=mix(srgb(0x2A4C96),srgb(0x101E4C),c.r)*(.80+.5*c.n1); web(k,c,a_*.50,a_*1.05,.12); k.col=mix(k.col,vec3(.004,.007,.035),smoothstep(.26,.14,w.x)*.9); k.metal=.14; k.irid=.18; k.trans=.7; } else if(c.fin){ k.col=mix(vec3(.03,.05,.12),vec3(.06,.10,.22),c.fr.x); k.metal=.25; k.a=1.; }`, { wave: [.002, -.03, .13, 4.8], fins: [.05, 1, .4, 0] }, {}),
]
