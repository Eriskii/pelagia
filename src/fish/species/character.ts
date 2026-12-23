import { def, fork } from './reef'
import type { Species } from '../registry'
import { PART, finSheet, ruv, v3, type V3 } from '../kit/builder'
import { TR, type Pts } from '../kit/teleost'
import { curve, lerp, smooth } from '../../core/math'

const roundT = (b: number, y: number): [number, number, number][] => [[0, b * .62, y], [.14, b * .86, y * .84], [.32, b * .97, y * .44], [.5, b, 0], [.68, b * .97, -y * .44], [.86, b * .86, -y * .84], [1, b * .62, -y]]
export const CHARACTER: Species[] = [
  def('parrotfish', 'Parrotfish', 'Scarus frenatus', .55, {
    B: .83, cap: .060,
    top: [[0, .056], [.05, .098], [.13, .145], [.25, .180], [.4, .186], [.6, .162], [.8, .102], [.92, .072], [1, .070]], bot: [[0, .050], [.05, .086], [.13, .128], [.25, .164], [.4, .174], [.6, .155], [.8, .098], [.92, .070], [1, .069]],
    wid: [[0, .046], [.08, .078], [.22, .102], [.42, .098], [.65, .070], [.85, .036], [1, .019]], mouth: { len: .055, y: -.012, drop: .10, gap: .0060, lip: .014 }, eye: { s: .185, y: .068, r: .022 }, oper: .305,
    dorsal: { s0: .30, s1: .92, h: [[0, .06], [.1, .085], [.8, .095], [1, .05]], sweep: [[0, .04], [1, .10]], rays: 20, spines: .45, notch: .07 }, anal: { s0: .60, s1: .92, h: [[0, .05], [.3, .080], [1, .05]], sweep: [[0, .04], [1, .09]], rays: 13 }, caudal: { tip: fork(.205, .150, .20), rays: 15 },
    pec: { s: .32, y: -.010, base: .065, len: [[0, .20], [.3, .19], [.7, .13], [1, .07]], fan: [.65, -.6], out: .6, rays: 14 }, pel: { s: .35, len: [[0, .13], [1, .05]], fan: [.1, -.2], out: .3, rays: 5, base: .035 },
  }, { scale: .052, scaleH: .0016, iris: ['vec3(.55,.35,.10)', 'vec3(.85,.55,.20)'], pupil: .46, rough: .34 }, `
    float x=c.q.x,y=c.q.y; vec3 tq=srgb(0x18B8A6), gr=srgb(0x2BA35E), pk=srgb(0xF0679A), bl=srgb(0x1E7BE0); vec3 col=mix(gr,tq,smoothstep(.30,.75,x+c.n1*.2)); col=mix(col,srgb(0x57D9C8),smoothstep(.0,-.15,y)*.6); if(p.part==0){ col=mix(col,pk,smoothstep(.55,.95,1.-c.sc.x)*.55*smoothstep(.95,.6,x)); col=mix(col,pk*1.05,c.sc.z*.40); }
    float hd=smoothstep(.33,.27,x+.4*y*y); vec3 hc=mix(srgb(0x1BA08E),srgb(0x2F8FD0),smoothstep(-.05,.12,y)); float sq=smoothstep(.010,.004,abs(y-(-.012-.35*(x-.05))+.012*sin(x*60.))-.004)+smoothstep(.010,.004,abs(y-(.068+.30*(x-.18))+.006*sin(x*70.))-.004)*step(.21,x)+smoothstep(.010,.004,abs(y-(.050-.55*(x-.10)))-.004)*step(x,.17); hc=mix(hc,srgb(0xFF7A4A),sat(sq)); col=mix(col,hc,hd);
    float bk_=smoothstep(.052,.034,length(vec2(x*.9,(y+.012)*1.0))); col=mix(col,vec3(.80,.86,.78),bk_); if(p.part==1||p.part==3){ col=mix(pk,srgb(0xFF9A6A),c.r); col=mix(col,bl,smoothstep(.80,.88,c.r)); col=mix(col,bl,smoothstep(.16,.08,c.r)); } if(p.part==4){ col=mix(tq,pk,bar(abs(c.t-.5),.38,.05,.02)); col=mix(col,bl,smoothstep(.90,.96,c.r)); } if(p.part==5){ col=mix(srgb(0x36C0D8),pk,smoothstep(.2,.0,c.t)); k.a=mix(1.,.7,smoothstep(.2,.7,c.r)*(1.-c.fr.x)); }
    k.col=col; k.irid=.16; k.metal=.06;`, { wave: [.004, -.02, .08, 5.0], fins: [.70, 1.7, .3, 0] }),

  def('mandarin', 'Mandarinfish', 'Synchiropus splendidus', .16, {
    B: .78, cap: .055,
    top: [[0, .044], [.05, .080], [.13, .116], [.25, .130], [.42, .122], [.65, .092], [.85, .060], [1, .052]], bot: [[0, .040], [.05, .066], [.13, .090], [.25, .104], [.42, .104], [.65, .082], [.85, .056], [1, .050]],
    wid: [[0, .046], [.08, .092], [.2, .122], [.35, .112], [.6, .072], [.85, .034], [1, .020]], mouth: { len: .045, y: -.014, drop: .2, gap: .005, lip: .010 }, eye: { s: .150, y: .078, r: .040, bulge: .8 }, oper: .30,
    dorsal: { s0: .27, s1: .44, h: [[0, .20], [.1, .30], [.4, .20], [1, .09]], sweep: [[0, .03], [.1, .10], [1, .10]], rays: 5, spines: .3, notch: .15 }, dorsal2: { s0: .50, s1: .88, h: [[0, .13], [.3, .16], [.8, .17], [1, .08]], sweep: [[0, .06], [1, .18]], rays: 9, notch: .1 }, anal: { s0: .56, s1: .88, h: [[0, .10], [.8, .14], [1, .06]], sweep: [[0, .06], [1, .16]], rays: 8 },
    caudal: { tip: roundT(.28, .145), rays: 10 }, pec: { s: .32, y: -.028, base: .085, len: [[0, .22], [.3, .26], [.7, .24], [1, .14]], fan: [.9, -.9], out: .75, rays: 16 }, pel: { s: .27, len: [[0, .26], [.5, .25], [1, .14]], fan: [.6, -.5], out: .75, rays: 7, base: .05 },
  }, { scale: .010, scaleH: .0002, iris: ['vec3(.40,.05,.02)', 'vec3(.85,.20,.04)'], pupil: .42, rough: .30 }, `
    float x=c.q.x,y=c.q.y; vec3 or_=srgb(0xFF6A10), bl=srgb(0x1236D8), gn=srgb(0x18C8A8); vec2 q=c.fin?vec2(c.t*2.2,c.r*1.6)+float(p.part)*3.:vec2(x*7.,y*8.+p.side*.0); q+=vec2(fbm(q*.9+uSeed,3),fbm(q*.9+uSeed+7.,3))*1.5; float v=sin(q.x*3.1+sin(q.y*3.4)*1.6)*sin(q.y*3.9+cos(q.x*2.6)*1.5); 
    float ln=smoothstep(.40,.26,abs(v+.05)); float core=smoothstep(.16,.06,abs(v+.05)); vec3 col=mix(bl,gn,smoothstep(.45,.85,v)*.7+smoothstep(-.45,-.8,v)*.5); col=mix(col,vec3(.01,.02,.18),ln); col=mix(col,or_,smoothstep(.30,.20,abs(v+.05))); 
    if(c.fin){ float e=smoothstep(.80,.88,c.r); col=mix(col,mix(srgb(0x10E0D8),bl,smoothstep(.90,.96,c.r)),e); } else { float ch=smoothstep(.0,-.06,y)*smoothstep(.32,.2,x); col=mix(col,mix(gn,srgb(0xE8D83A),step(.5,fract(q.x*1.2))*.7),ch*.6); }
    k.col=col; k.irid=.22; k.rough=.28; k.emis=.06*core;`, { wave: [.006, -.02, .08, 4.6], fins: [.75, 2.3, .8, 0] }),

  def('lionfish', 'Lionfish', 'Pterois volitans', .42, {
    B: .78, cap: .045,
    top: [[0, .040], [.05, .078], [.12, .118], [.22, .150], [.38, .152], [.58, .125], [.8, .078], [.93, .058], [1, .055]], bot: [[0, .042], [.05, .074], [.12, .108], [.22, .135], [.38, .142], [.58, .118], [.8, .074], [.93, .056], [1, .054]],
    wid: [[0, .042], [.08, .082], [.2, .108], [.38, .096], [.6, .066], [.85, .032], [1, .018]], mouth: { len: .110, y: .010, drop: .55, gap: .005, lip: .009 }, eye: { s: .150, y: .068, r: .029 }, oper: .32,
    dorsal2: { s0: .66, s1: .90, h: [[0, .10], [.4, .20], [.85, .19], [1, .07]], sweep: [[0, .06], [1, .20]], rays: 11 }, anal: { s0: .62, s1: .88, h: [[0, .08], [.5, .21], [1, .07]], sweep: [[0, .07], [1, .20]], rays: 9 }, caudal: { tip: roundT(.30, .150), rays: 13 },
    pec: { s: .33, y: -.040, base: .10, len: [[0, .30], [1, .20]], fan: [.4, -.4], out: .7, rays: 8 }, pel: { s: .34, len: [[0, .30], [.5, .29], [1, .14]], fan: [.35, -.35], out: .5, rays: 6, base: .05 },
    extra: (b, api, q) => {
      const { B, Z, top, surf, phiAt, normal } = api, q2 = Math.sqrt(q), nr = Math.max(4, Math.round(16 * q2))
      const quill = (root: V3, dir: V3, len: number, wide: number, across: V3, part: number, k: number, pv?: V3, droop = 0, ax?: V3) => {
        const nn = v3.norm(v3.cross(dir, across)); const a2 = v3.norm(v3.cross(nn, dir))
        finSheet(b, { part, rect: part === PART.pectoral ? TR.pec : TR.dorsal, nt: 4, nr, pivot: pv, axis: ax, s: () => (.5 - root[2]), xchan: () => k,
          P: (t, r) => { const w = wide * (.45 + .75 * Math.sin(Math.PI * Math.min(r * 1.02, 1)) ** .8 * (1 - .3 * r)) * (r > .97 ? .3 : 1); return v3.add(v3.mad(v3.mad(root, dir, r * len), a2, (t - .5) * w), [0, -droop * r * r, -Math.abs(droop) * .4 * r * r]) },
          thick: (t, r) => .0014 * (1 - r * .7) + .0005 })
      }
      for (let i = 0; i < 12; i++) { const s = .24 + i * .036, l = [.20, .27, .32, .34, .35, .345, .335, .32, .30, .27, .22, .17][i]; quill([0, (top(s) - .01) * B, Z(s)], v3.norm([(i % 2 ? .10 : -.10), 1, -.28 - i * .02]), l, .030, [0, 0, 1], PART.dorsal, i) }
      const f = b.count, fi = b.idx.length
      for (let i = 0; i < 13; i++) { const t = i / 12, a = lerp(1.15, -1.05, t), ph = phiAt(.33, .02 - .10 * t), c = surf(.33, ph), n = normal(.33, ph); const back = v3.norm(v3.add([0, 0, -.62], v3.mul(n, .78))), d = v3.norm(v3.add(v3.mul(back, Math.cos(a)), v3.mul([0, 1, .10], Math.sin(a)))); quill(c, d, .33 - .10 * Math.abs(t - .42), .040, [0, 1, 0], PART.pectoral, i, c, .035, [0, .1, 1]) }
      // tassels above the eyes and on the chin
      quill(surf(.145, phiAt(.145, .098)), v3.norm([-.35, 1, .25]), .075, .014, [0, 0, 1], PART.dorsal, 3); quill(surf(.05, phiAt(.05, -.045)), v3.norm([-.4, -.8, .5]), .050, .012, [0, 0, 1], PART.dorsal, 5)
      b.mirror(f, fi)
    },
  }, { scale: .012, scaleH: .0003, iris: ['vec3(.10,.03,.02)', 'vec3(.45,.20,.12)'], pupil: .50, rough: .44 }, `
    float x=c.q.x,y=c.q.y; vec3 mr=srgb(0x7A1F14), dk=srgb(0x4A120C), cr=srgb(0xF3E2CE); float w=c.n1*.02; float u=x*21.+3.2*y*sin(x*3.)+w*24.+sin(y*20.)*.35; float f=fract(u); float wide=mix(.56,.30,step(.5,fract(floor(u)*.5)));
    float s1=smoothstep(.04,.10,f)*(1.-smoothstep(wide,wide+.06,f)); vec3 col=mix(cr,mr,s1); col=mix(col,dk,s1*smoothstep(.2,.0,abs(f-wide*.5))*.35); float thin=bar(f,.80,.035,.02); col=mix(col,mr*1.3,thin*.8);
    if(x<.22){ float d=length(vec2(x-.15,y-.068)); float a=atan(y-.068,x-.15); float rs=smoothstep(.1,.35,sin(a*7.+d*22.)); col=mix(cr,mr,rs*.9); }
    col=scaleTone(col,c,.12);
    if(p.part==1||p.part==5){ float g=fract(c.r*7.+.2); float bd=smoothstep(.06,.12,g)*(1.-smoothstep(.55,.62,g)); col=mix(cr,mr,bd); float md=smoothstep(.18,.06,abs(c.t-.5)); col=mix(col,dk,md*.5); k.a=1.; k.trans=.6; k.h+=.0009*md; if(p.part==5){ float ey=smoothstep(.10,.06,abs(fract(c.r*4.)-.5))*smoothstep(.25,.1,abs(c.t-.5)); col=mix(col,vec3(.75,.80,.95),ey*.35); } k.col=col; return; }
    if(c.fin){ float dt=smoothstep(.30,.18,length(vec2(fract(c.t*rows_(c))-.5,(fract(c.r*7.)-.5)*.8))); col=mix(cr*vec3(.9,.8,.7),dk,dt*.85); k.a=mix(1.,.42,smoothstep(.1,.4,c.r)*(1.-c.fr.x)); if(p.part==6) col=mix(dk*.5,cr,dt*.8); }
    k.col=col;`, { wave: [.004, -.02, .07, 4.4], fins: [.16, .8, .5, 0] }),

  def('napoleon', 'Napoleon wrasse', 'Cheilinus undulatus', 1.7, {
    B: .84, cap: .060,
    top: [[0, .050], [.05, .095], [.11, .160], [.17, .222], [.24, .240], [.36, .228], [.55, .196], [.75, .132], [.9, .090], [1, .086]], bot: [[0, .054], [.05, .088], [.12, .130], [.24, .172], [.4, .188], [.58, .172], [.78, .118], [.92, .086], [1, .084]],
    wid: [[0, .046], [.08, .080], [.2, .108], [.4, .108], [.62, .080], [.85, .040], [1, .021]], mouth: { len: .085, y: -.030, drop: .15, gap: .0060, lip: .022 }, eye: { s: .205, y: .055, r: .0165 }, oper: .325,
    dorsal: { s0: .30, s1: .92, h: [[0, .04], [.3, .06], [.7, .11], [.9, .14], [1, .05]], sweep: [[0, .04], [.8, .18], [1, .16]], rays: 19, spines: .45, notch: .1 }, anal: { s0: .58, s1: .92, h: [[0, .04], [.7, .14], [1, .05]], sweep: [[0, .05], [1, .17]], rays: 11 }, caudal: { tip: roundT(.19, .165), rays: 14 },
    pec: { s: .34, y: -.03, base: .065, len: [[0, .15], [.4, .17], [1, .09]], fan: [.65, -.65], out: .55, rays: 12 }, pel: { s: .36, len: [[0, .15], [1, .05]], fan: [.1, -.2], out: .3, rays: 5, base: .035 },
  }, { scale: .040, scaleH: .0014, iris: ['vec3(.30,.10,.03)', 'vec3(.75,.35,.10)'], pupil: .44 }, `
    float x=c.q.x,y=c.q.y; vec3 a=srgb(0x2A8C7A), b=srgb(0x1C5F8C), g=srgb(0x9FC24A); vec3 col=mix(a,b,smoothstep(.45,.15,x)+c.n1*.3); if(!c.fin){ float vl=abs(fract(c.sc.y*.0+x/.040)-.5); col=mix(col,g,smoothstep(.45,.75,c.sc.x)*.38*smoothstep(.28,.4,x)); col=mix(col,srgb(0x0E3A52),c.sc.z*.6); }
    float hd=smoothstep(.36,.28,x); vec2 q=vec2(x,y)*42.; q+=vec2(fbm(q*.22+uSeed,3),fbm(q*.22+5.,3))*9.; float mz=sin(q.x*1.1+sin(q.y*1.0)*1.4)*sin(q.y*1.25+cos(q.x*.9)*1.2); float ln=smoothstep(.22,.08,abs(mz)); col=mix(col,mix(srgb(0x2FA0B0),srgb(0xE0A04A),ln),hd*.75);
    float el=smoothstep(.0045,.002,abs(y-.055+(x-.205)*.18-.012))+smoothstep(.0045,.002,abs(y-.055+(x-.205)*.30+.012)); col=mix(col,vec3(.02,.03,.03),el*smoothstep(.225,.24,x)*(1.-smoothstep(.31,.34,x))*.8); if(c.fin){ float st=smoothstep(.2,.5,abs(fract(c.r*9.+c.t*4.)-.5)*2.); col=mix(srgb(0xC9C04A),a,st*.8); if(p.part==4) col=mix(col,srgb(0xE8E070),smoothstep(.93,.97,c.r)); }
    col=scaleTone(col,c,.2); k.col=col; k.irid=.12; k.rough=.38;`, { wave: [.003, -.02, .07, 4.8], fins: [.55, 1.3, .3, 0] }),

  def('grouper', 'Coral grouper', 'Cephalopholis miniata', .5, {
    B: .82, cap: .050,
    top: [[0, .044], [.05, .080], [.13, .122], [.25, .165], [.4, .178], [.6, .156], [.8, .102], [.93, .074], [1, .072]], bot: [[0, .050], [.05, .082], [.13, .118], [.25, .152], [.4, .164], [.6, .146], [.8, .096], [.93, .072], [1, .070]],
    wid: [[0, .046], [.08, .084], [.22, .108], [.42, .102], [.65, .072], [.88, .036], [1, .020]], mouth: { len: .150, y: .000, drop: .38, gap: .0055, lip: .014 }, eye: { s: .165, y: .072, r: .027 }, oper: .34,
    dorsal: { s0: .30, s1: .90, h: [[0, .05], [.12, .09], [.5, .10], [.78, .15], [.93, .13], [1, .05]], sweep: [[0, .04], [.8, .13], [1, .13]], rays: 24, spines: .40, notch: .24 }, anal: { s0: .62, s1: .88, h: [[0, .05], [.6, .15], [1, .05]], sweep: [[0, .05], [1, .14]], rays: 11, spines: .2 }, caudal: { tip: roundT(.215, .150), rays: 15 },
    pec: { s: .355, y: -.04, base: .09, len: [[0, .17], [.4, .21], [1, .12]], fan: [.75, -.7], out: .6, rays: 17 }, pel: { s: .37, len: [[0, .15], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .04 },
  }, { scale: .016, scaleH: .0005, iris: ['vec3(.35,.06,.03)', 'vec3(.75,.25,.10)'], pupil: .46 }, `
    float x=c.q.x,y=c.q.y; vec3 rd=mix(srgb(0xD8381E),srgb(0x8E1C12),smoothstep(-.05,.2,y)*.7+c.n1*.6); vec3 col=scaleTone(rd,c,.16); vec2 q=c.q*30.+vec2(c.n1,c.n2)*.8; vec3 w=worley(q+uSeed,1.); float r=.17+.09*w.z; float sp=smoothstep(r,r-.05,w.x), rg=smoothstep(r+.11,r+.05,w.x); col=mix(col,srgb(0x7A120C),rg*.7); col=mix(col,srgb(0x58C8FF),sp); if(c.fin){ col=mix(col,col*.55,smoothstep(.5,1.,c.r)*.6); float ed=smoothstep(.93,.97,c.r); if(p.part!=5) col=mix(col,srgb(0x3A90FF),ed*.8); if(p.part==5) col=mix(srgb(0xF05A20),col,.35); } 
    k.col=col; k.rough=.36;`, { wave: [.005, -.03, .10, 5.0], fins: [.50, 1.2, .3, .05] }),

  def('triggerfish', 'Clown triggerfish', 'Balistoides conspicillum', .42, {
    B: .82, cap: .040,
    top: [[0, .034], [.06, .076], [.15, .138], [.26, .196], [.38, .220], [.55, .196], [.74, .118], [.9, .058], [1, .054]], bot: [[0, .038], [.06, .080], [.15, .142], [.28, .206], [.42, .232], [.58, .200], [.75, .116], [.9, .056], [1, .053]],
    wid: [[0, .030], [.08, .058], [.2, .086], [.36, .092], [.55, .076], [.78, .044], [1, .018]], mouth: { len: .034, y: -.004, drop: .1, gap: .0060, lip: .016 }, eye: { s: .285, y: .108, r: .024 }, oper: .36,
    dorsal: { s0: .33, s1: .47, h: [[0, .13], [.2, .12], [1, .03]], sweep: [[0, .10], [1, .03]], rays: 4, spines: 1, notch: .3 }, dorsal2: { s0: .56, s1: .87, h: [[0, .08], [.2, .15], [.8, .08], [1, .03]], sweep: [[0, .05], [1, .08]], rays: 24 }, anal: { s0: .58, s1: .87, h: [[0, .07], [.2, .13], [.8, .07], [1, .03]], sweep: [[0, .05], [1, .08]], rays: 22 },
    caudal: { tip: roundT(.20, .115), rays: 12 }, pec: { s: .375, y: .000, base: .045, len: [[0, .09], [.4, .11], [1, .06]], fan: [.7, -.6], out: .6, rays: 14 },
  }, { scale: .022, scaleH: .0008, iris: ['vec3(.03,.03,.03)', 'vec3(.25,.22,.12)'], pupil: .50 }, `
    float x=c.q.x,y=c.q.y; vec3 bk=vec3(.010,.010,.014); vec3 col=bk*(1.+c.sc.y); vec2 q=vec2(x-.02,y+.02)/.100, iq=floor(q); float sp=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 id=iq+vec2(i,j); vec3 h=hash33(vec3(id,uSeed+3.)); vec2 ct=id+vec2(.25+.5*mod(id.y,2.),.5)+(h.xy-.5)*.20, w=ct*.100+vec2(.02,-.02); // whole spots only: a spot belongs if its centre does
      float on=step(w.y,-.042)*step(.17,w.x)*step(w.x,.85); sp=max(sp,on*smoothstep(1.,.93,length((q-ct)*vec2(.92,1.))/(.40+.06*h.z)+c.n2*.05)); } col=mix(col,vec3(.90,.91,.88),sp);
    float sd_=smoothstep(1.02,.94,length(vec2((x-.44)/.17,(y-.165)/.085))+c.n2*.1); vec3 w2=worley(c.q*38.,.55); vec3 yb=mix(srgb(0xF2D22A),bk,smoothstep(.36,.26,w2.x+c.n2*.05)); col=mix(col,yb,sd_*smoothstep(.02,.06,y)); 
    float lip=smoothstep(.066,.056,length(vec2(x,(y+.004)*1.15))); col=mix(col,srgb(0xFF9A10),lip); float rng=bar(length(vec2(x,(y+.004)*1.15)),.080,.004,.002); col=mix(col,srgb(0xFFD23A),rng); float eb=bar(x+.25*y,.225,.020,.004)*smoothstep(.06,.08,y); col=mix(col,srgb(0xFFE070),eb*.9);
    float tl=bar(x,.93,.030,.006); col=mix(col,srgb(0xFFD21E),tl*(1.-smoothstep(.40,.30,worley(c.q*60.,.5).x))*1.); if(p.part==4){ col=mix(vec3(.9,.88,.6),bk,smoothstep(.62,.70,c.r)+smoothstep(.10,.05,c.r)); } if(p.part==2||p.part==3){ col=mix(vec3(.72,.78,.72),srgb(0xFFC21E),smoothstep(.2,.02,c.r)); k.a=.85; } if(p.part==5) col=vec3(.75,.78,.6);
    k.col=col; k.rough=.40;`, { wave: [.002, -.01, .05, 4.4], fins: [.45, 2.2, 2.2, 0] }),

  def('butterflyfish', 'Threadfin butterflyfish', 'Chaetodon auriga', .25, {
    B: .82, cap: .026,
    top: [[0, .024], [.05, .040], [.10, .066], [.17, .140], [.26, .225], [.38, .268], [.52, .262], [.68, .200], [.84, .100], [.94, .060], [1, .056]], bot: [[0, .024], [.05, .040], [.10, .066], [.17, .128], [.26, .200], [.38, .240], [.52, .235], [.68, .182], [.84, .092], [.94, .058], [1, .055]],
    wid: [[0, .022], [.08, .040], [.18, .066], [.32, .078], [.5, .070], [.7, .048], [.9, .024], [1, .014]], mouth: { len: .026, y: -.030, drop: .1, gap: .0045, lip: .007 }, eye: { s: .185, y: .068, r: .030 }, oper: .30,
    dorsal: { s0: .26, s1: .92, h: [[0, .06], [.2, .09], [.6, .12], [.78, .15], [.84, .26], [.90, .15], [1, .04]], sweep: [[0, .05], [.7, .13], [.84, .42], [.92, .17], [1, .12]], rays: 34, spines: .45, notch: .10 }, anal: { s0: .55, s1: .92, h: [[0, .06], [.6, .13], [1, .04]], sweep: [[0, .05], [1, .13]], rays: 20 },
    caudal: { tip: fork(.195, .125, .04), rays: 15 }, pec: { s: .325, y: -.03, base: .055, len: [[0, .18], [.4, .17], [1, .07]], fan: [.65, -.6], out: .5, rays: 15 }, pel: { s: .35, len: [[0, .18], [1, .05]], fan: [.1, -.2], out: .2, rays: 5, base: .03 },
  }, { scale: .021, scaleH: .0008, iris: ['vec3(.02,.02,.02)', 'vec3(.20,.18,.10)'], pupil: .58 }, `
    float x=c.q.x,y=c.q.y; vec3 wh=vec3(.90,.91,.88), ye=srgb(0xFFCE14), bk=vec3(.012); vec3 col=mix(wh,ye,smoothstep(.60,.78,x+.35*max(y,0.))); float up=step(.0,y-(x-.28)*.55-.02); float u1=(x*.62+y)*26., u2=(x*.75-y)*26.; float l1=smoothstep(.34,.22,abs(fract(u1)-.5)), l2=smoothstep(.34,.22,abs(fract(u2)-.5)); float z=smoothstep(.27,.31,x)*(1.-smoothstep(.70,.80,x)); if(!c.fin) col=mix(col,vec3(.16,.17,.20),mix(l2,l1,up)*z*.62);
    float eb=bar(x+.35*(y-.068)*step(.068,y)+.10*(y-.068)*step(y,.068),.185,mix(.034,.020,smoothstep(.05,.15,y)),.004); if(p.part==0) col=mix(col,bk,eb*smoothstep(-.17,-.14,y)); if(p.part==1){ col=mix(ye,srgb(0xF0B000),c.r); float sp=smoothstep(1.1,.85,length(vec2((c.t-.80)/.055,(c.r-.40)/.22))); col=mix(col,bk,sp); col=mix(col,bk,smoothstep(.94,.97,c.r)); } if(p.part==3) col=mix(ye,bk,bar(c.r,.90,.02,.01)); if(p.part==4){ col=ye; col=mix(col,bk,bar(c.r,.78,.02,.01)); } if(p.part==5){ col=vec3(.8,.8,.7); k.a=.55; } if(p.part==6) col=wh;
    col=scaleTone(col,c,.15); k.col=col;`, { wave: [.004, -.03, .10, 5.4], fins: [.50, 1.9, .5, .1] }),

  def('gramma', 'Royal gramma', 'Gramma loreto', .15, {
    B: .79, cap: .045,
    top: [[0, .038], [.06, .080], [.15, .118], [.28, .142], [.45, .144], [.65, .122], [.85, .078], [1, .062]], bot: [[0, .040], [.06, .076], [.15, .110], [.28, .134], [.45, .138], [.65, .116], [.85, .074], [1, .060]], wid: [[0, .036], [.1, .070], [.25, .086], [.45, .080], [.7, .054], [.9, .028], [1, .016]],
    mouth: { len: .090, y: .004, drop: .45, gap: .005, lip: .007 }, eye: { s: .130, y: .042, r: .036 }, oper: .30, dorsal: { s0: .25, s1: .89, h: [[0, .06], [.2, .10], [.6, .11], [.85, .15], [1, .05]], sweep: [[0, .04], [.8, .13], [1, .13]], rays: 22, spines: .5, notch: .12 }, anal: { s0: .60, s1: .88, h: [[0, .06], [.6, .14], [1, .05]], sweep: [[0, .06], [1, .13]], rays: 12 },
    caudal: { tip: roundT(.26, .140), rays: 14 }, pec: { s: .325, y: -.02, base: .06, len: [[0, .18], [.4, .19], [1, .08]], fan: [.7, -.65], out: .5, rays: 15 }, pel: { s: .34, len: [[0, .30], [.4, .18], [1, .06]], fan: [.1, -.2], out: .3, rays: 5, base: .03 },
  }, { scale: .030, scaleH: .0010, iris: ['vec3(.45,.20,.55)', 'vec3(.80,.55,.20)'], pupil: .54 }, `
    float x=c.q.x,y=c.q.y; vec3 pu=srgb(0x6A2A9C), ye=srgb(0xF2B418); float t=smoothstep(-.07,.07,x-.50+(c.sc.y-.5)*.14+c.n1*.05); vec3 col=mix(pu,ye,t); col=scaleTone(col,c,.22); float st=bar(y-.042+(x-.13)*.10,0.,.0045,.002)*step(.17,x)*(1.-smoothstep(.27,.30,x)); col=mix(col,srgb(0xFFB020),st); if(p.part==1){ float sp=smoothstep(1.1,.8,length(vec2((c.t-.10)/.045,(c.r-.45)/.22))); col=mix(col,vec3(.01),sp); } if(c.fin&&p.part!=1) k.a=mix(1.,.75,smoothstep(.2,.8,c.r)*(1.-c.fr.x)); k.col=col; k.irid=.10;`, { wave: [.010, -.04, .14, 5.0], fins: [.45, 1.9, .5, .1] }),

  def('cleanerwrasse', 'Cleaner wrasse', 'Labroides dimidiatus', .11, {
    B: .85, cap: .035,
    top: [[0, .020], [.06, .045], [.18, .070], [.35, .082], [.6, .076], [.85, .054], [1, .048]], bot: [[0, .022], [.06, .045], [.18, .070], [.35, .084], [.6, .078], [.85, .054], [1, .047]], wid: [[0, .020], [.1, .044], [.3, .058], [.6, .048], [.9, .024], [1, .014]],
    mouth: { len: .040, y: -.002, drop: .1, gap: .004, lip: .006 }, eye: { s: .125, y: .020, r: .021 }, oper: .26, dorsal: { s0: .26, s1: .92, h: [[0, .03], [.4, .05], [.9, .06], [1, .03]], sweep: [[0, .03], [1, .06]], rays: 20 }, anal: { s0: .55, s1: .92, h: [[0, .03], [.9, .055], [1, .03]], sweep: [[0, .03], [1, .06]], rays: 13 },
    caudal: { tip: fork(.17, .085, .05), rays: 14 }, pec: { s: .28, y: -.01, base: .035, len: [[0, .12], [.4, .12], [1, .06]], fan: [.7, -.6], out: .5, rays: 13 }, pel: { s: .31, len: [[0, .07], [1, .03]], fan: [.1, -.2], out: .2, rays: 5, base: .02 },
  }, { scale: .014, scaleH: .0003, iris: ['vec3(.02,.02,.03)', 'vec3(.30,.15,.08)'], pupil: .5 }, `
    float x=c.q.x,y=c.q.y; vec3 bl=mix(vec3(.85,.88,.80),srgb(0x3FA0FF),smoothstep(.15,.75,x)); float h=mix(.010,.055,smoothstep(.05,1.,x)); float s=smoothstep(.005,-.004,abs(y-.018*(1.-x))-h); vec3 col=mix(bl,vec3(.006,.007,.012),s); if(p.part==1) col=mix(vec3(.01),bl,smoothstep(.55,.65,c.r)); if(p.part==4) col=mix(vec3(.01),srgb(0x3FA0FF),smoothstep(.28,.36,abs(c.t-.5))); if(p.part==5){ col=vec3(.7,.75,.8); k.a=.45; } k.col=scaleTone(col,c,.08); k.irid=.15; k.rough=.3;`, { wave: [.014, -.04, .14, 6.0], fins: [.60, 2.4, .3, .1] }),
]
