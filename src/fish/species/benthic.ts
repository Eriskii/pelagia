import type { Species } from '../registry'
import { def } from './reef'
import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { WPART } from '../kit/rigs2'
import { leg, qf, tube, type Pts } from '../kit/limbs'
import { TR } from '../kit/teleost'
import { SHELL } from '../kit/shell'
import { STAND, spike } from './crustaceans'
import { curve, lerp, rng, smooth } from '../../core/math'

const PI = Math.PI
const BR = { body: [0, .5, 1, 1] as Rect, a: [0, .26, .49, .49] as Rect, b: [.5, .26, .99, .49] as Rect, c: [0, .01, .49, .25] as Rect, d: [.5, .01, .74, .25] as Rect, eye: [.76, .01, .99, .24] as Rect }

// ================================================================== leopard sea cucumber
STAND.seacucumber = .085
const cucumber = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .040], [.04, .070], [.14, .098], [.35, .112], [.65, .110], [.86, .092], [.96, .064], [1, .030]]), r = rng(5)
  const pts: [number, number, number][] = [...Array(150)].map(() => [r(), r.range(-.62, .62) * PI, r.range(.6, 1.3)])
  tube(b, { path: t => [.012 * Math.sin(t * 5), .006 * Math.sin(t * 7 + 1), .5 - t], rad: t => [R(t) * 1.04, R(t) * .84], nt: q(200, 14), na: q(110, 10), rect: BR.body, part: PART.body, cap: [.07, .07], tb: u => u, ex: .94,
    disp: (t, a) => { const th = (a - .25) * 2 * PI, ph = Math.atan2(Math.sin(th), Math.cos(th)); let d = .0032 * Math.sin(t * 46 + Math.sin(a * 12)) * .5 + .0016 * Math.sin(t * 131 + 5 * Math.sin(a * 2 * PI + t * 9)) + .003 * Math.sin(t * 17 + a * 21) - .010 * smooth(.62 * PI, .85 * PI, Math.abs(ph)); if (qq > .15) for (const [pt, pa, k] of pts) { const dt = (t - pt) / .0085, da = Math.atan2(Math.sin(ph - pa), Math.cos(ph - pa)) / .085; const e = dt * dt + da * da; if (e < 6) d += .0034 * k * Math.exp(-e) } return d } })
  const root0: V3 = [0, -.026, .462]
  for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, ring: V3 = [Math.cos(a) * .026, root0[1] + Math.sin(a) * .018, root0[2]], d = v3.norm([Math.cos(a) * .85, Math.sin(a) * .6 - .30, .75]), L = .092
    tube(b, { path: t => v3.mad(ring, d, t * L), rad: t => { const k = .0052 * lerp(1, .8, t) + .0135 * smooth(.62, .86, t) * (1 - smooth(.94, 1, t) * .5); return [k, k] }, nt: q(16, 3), na: q(14, 4), rect: BR.a, part: 9, cap: [.02, .12], disp: (t, u) => .0035 * smooth(.6, .8, t) * Math.sin(u * PI * 14) * Math.sin(t * 60), vert: t => ({ flex: t, pivot: ring, axis: v3.norm(v3.cross(d, [0, 1, .2])) }) }) }
  // tube feet along the sole
  if (qq > .3) for (let i = 0; i < 66; i++) for (const s of [-1, 0, 1]) { const z = .42 - i * .0128, x = s * .045 + r.range(-.010, .010), p: V3 = [x, -.066 + Math.abs(s) * .006, z]; tube(b, { path: t => [p[0], p[1] - t * .024, p[2]], rad: t => { const k = .0040 * (1 - .35 * Math.sin(t * PI)) + .0016 * smooth(.8, 1, t); return [k, k] }, up: [0, 0, 1], nt: 4, na: 6, rect: BR.b, part: PART.body, cap: [.01, .08], seg: 2 }) }
  return b.build()
}
const cucumberPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*10.+uSeed,5), n2=fbm(P*46.+uSeed,4), n3=fbm(P*190.+uSeed,3); vec3 sand=srgb(0xC4AB84), br=srgb(0x86633F), dk=srgb(0x34231A), or_=srgb(0xC98A3E), cr=srgb(0xEFE0C4); vec3 c; k.rough=.38+.16*n2; k.h=.0009*n2+.0004*n3; k.trans=.16;
  if(p.part==0&&p.arc<1.){ float up=p.n.y; c=mix(sand,br,smoothstep(.1,.9,up)*.70+n1*.6+n2*.25); float wr=ridged(vec3(P.xy*24.,P.z*85.)+uSeed,4); c*=.80+.30*wr; k.h+=.0019*wr; k.ao=mix(.78,1.,smoothstep(.25,.7,wr));
    c=mix(c,br*.7,smoothstep(.12,.34,n1+n2*.5)*.45*smoothstep(-.1,.5,up));
    vec2 q=vec2(p.a*17.,p.b*13.); q.x+=.5*step(1.,mod(floor(q.y),2.)); vec3 w=worley(q+uSeed,.42); float R=.19+.11*fract(w.z*9.7), r=(w.x+n2*.045+n1*.03)/R; float on=smoothstep(-.30,.0,up)*step(.10,fract(w.z*23.));
    float halo=smoothstep(1.30,1.02,r), ring=smoothstep(1.,.86,r), in_=smoothstep(.70,.52,r), dot_=smoothstep(.30,.17,r); c=mix(c,cr*(.9+.4*n2),halo*on*.85); c=mix(c,dk*(1.+n3),ring*on*.88); c=mix(c,mix(or_,sand,.35+n2),in_*on*.9); c=mix(c,dk*.8,dot_*on*.85); k.h+=(.0022*halo-.0008*ring+.0030*in_)*on;
    c=mix(c,cr*(.88+.3*n2),smoothstep(-.3,-.8,up)*.8); float gr=beads(P,150.,.10).x; c=mix(c,cr,gr*.55); k.h+=.0008*gr; }
  else if(p.part==9){ float gr=gran(P,240.); c=mix(br*1.2,cr,smoothstep(.55,.9,p.a)*.7); c*=.62+.45*gr; k.h+=.0008*gr; k.trans=.35; }
  else { c=mix(cr,sand,.4+n1); c=mix(c,dk,smoothstep(.86,.97,p.a)*.6); k.trans=.4; }
  k.col=c; }`

// ================================================================== sea pig
STAND.seapig = .285
const seapig = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .100], [.08, .150], [.3, .200], [.6, .205], [.88, .160], [1, .090]])
  tube(b, { path: t => [0, .030 * Math.sin(t * PI) + .02, .40 - t * .82], rad: t => [R(t) * .98, R(t) * .90], nt: q(110, 10), na: q(80, 9), rect: BR.body, part: PART.body, cap: [.16, .16], tb: u => u, disp: (t, a) => { const c = Math.cos(a * 2 * PI), sn = Math.sin(a * 2 * PI); return .0036 * Math.sin(t * 22 + c * 3) + .0022 * Math.sin(sn * 9 + t * 17) + .0016 * Math.sin(t * 57 + 3 * Math.sin(c * 4 + t * 8)) - .010 * Math.exp(-(((sn + .62) / .16) ** 2)) * (.6 + .4 * Math.cos((t - .14) / .1366 * 2 * PI)) } })
  const Rl: Pts = [[0, .050], [.10, .058], [.28, .056], [.5, .046], [.74, .032], [.90, .023], [.95, .026], [1, .018]], ph = rng(3)
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) { const z = .285 - i * .112 + ph.range(-.006, .006), w = R((.40 - z) / .82), h: V3 = [s * w * .60, -.090, z], f: V3 = [s * (w * .60 + .120 + ph.range(-.01, .01)), -.285, z + .024 - i * .008], k = ph.range(.9, 1.06), o = ph.range(0, 6); leg(b, { hip: h, knee: [s * (w * .60 + .095), -.150, z + .012], foot: f, phase: (i * .22 + (s > 0 ? 0 : .5)) % 1, r: [Rl.map(([t, r]) => [t, r * k]) as Pts, Rl], flat: 1, soft: true, q, rect: [BR.a, BR.b], na: 20, nt: 28, up: [0, 1, 0],
      spines: (_s, t, a) => (.0017 * Math.sin(t * 74 + o + 1.6 * Math.sin(a * 2 * PI + o)) * (.55 + .45 * Math.sin(t * 13 + o)) + .0012 * Math.sin(a * 2 * PI * 5 + o + t * 4)) * smooth(.04, .16, t) * (1 - smooth(.86, .95, t)) }) }
    // two pairs of long, water-filled horns feel the current
    ;[[.22, .36, .30, .30], [-.16, .42, -.34, .24]].forEach(([z, l, lean, x], n) => { const root: V3 = [s * .070, .180, z], d = v3.norm([s * x, 1, lean]); tube(b, { path: t => v3.add(v3.mad(root, d, (t * 1.05 - .05) * l), [s * .03 * Math.sin(t * 4 + n) * t, -.03 * t * t, (n ? -.10 : -.06) * t * t]), rad: t => { const k = (.026 * Math.pow(1 - t, .85) + .0065) * (1 + .5 * Math.exp(-((t / .10) ** 2))); return [k, k] }, nt: q(q.hero ? 44 : 30, 5), na: q(18, 5), rect: BR.c, part: WPART.antenna, cap: [.005, .04], disp: (t, a) => .0011 * Math.sin(t * 88 + 1.4 * Math.sin(a * 2 * PI + n)) * smooth(.1, .3, t), vert: t => ({ flex: t, x: l, pivot: root, axis: d }) }) })
  }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, ring: V3 = [Math.cos(a) * .058, -.055 + Math.sin(a) * .032, .372], d = v3.norm([Math.cos(a) * .75, -.75 + Math.sin(a) * .3, .50]); tube(b, { path: t => v3.add(v3.mad(ring, d, t * .110), [0, -.012 * t * t, 0]), rad: t => { const k = .0135 * lerp(1, .75, t) + .0125 * smooth(.62, .84, t); return [k, k] }, nt: q(q.hero ? 20 : 13, 3), na: q(q.hero ? 20 : 13, 4), rect: BR.d, part: WPART.antenna, cap: [.02, .13], disp: (t, u) => .0042 * smooth(.62, .86, t) * Math.sin(u * PI * 14) * Math.sin(t * 34), vert: t => ({ flex: t * .5, x: .1, pivot: ring, axis: d }) }) }
  return b.build()
}
const seapigPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*5.+uSeed,4), n2=fbm(P*30.+uSeed,4), n3=fbm(P*120.+uSeed,3); vec3 pk=srgb(0xE9A9A2), pl=srgb(0xF6DDD2), rs=srgb(0xC9666C), gut=srgb(0x6E3F3A), mud=srgb(0x8C7A66); vec3 c=mix(pl,pk,.50+n1+n2*.4); k.rough=.16+.12*sat(.5+n2); k.h=.0011*n2+.0004*n3; k.trans=.72; k.irid=.10;
  float sp=beads(P,95.,.22).x; float wr=ridged(P*vec3(20.,20.,34.)+uSeed,4); // glassy little rods in the skin, and the creases of a skin that is mostly water
  if(p.part==0){ float th=atan(P.x,P.y-.03); float coil=P.y+.045+.050*sin(P.z*13.+.6*sin(P.z*29.))+.03*n1; float g=smoothstep(.040,.0,abs(coil))*smoothstep(.38,.30,abs(P.z)); c=mix(c,gut,g*.34*smoothstep(.35,.12,abs(P.y+.03)*1.2)); c=mix(c,gut,smoothstep(.15,-.65,p.n.y+n1*.5)*.24);
    float v1=pow(sat(1.-abs(gnoise(P*7.+n2*.8+3.))),16.), v2=pow(sat(1.-abs(gnoise(P*17.+n2+9.))),14.); c=mix(c,rs,(v1*.30+v2*.20)*(.6+n1)); c=mix(c,rs,smoothstep(.80,1.,abs(p.a-.5)*2.)*.35); k.h+=.0016*wr; c*=.86+.18*wr; }
  else if(p.part==9){ float t=p.a; c=mix(c,rs,smoothstep(.55,1.,t)*.45+.06); float fold=.5+.5*sin(t*74.+n1*4.); c*=.88+.14*fold; c=mix(c,rs*.8,smoothstep(.93,1.,t)*.5); c=mix(c,mud,smoothstep(.70,1.,t+n2*.5)*.45); k.trans=mix(.72,.5,t); k.h+=.0008*wr; }
  else { c=mix(c,rs,smoothstep(.55,1.,p.a)*.45); k.h+=.0008*wr; if(p.uv.x>.49&&p.uv.y<.26){ c=mix(c,rs*.8,smoothstep(.60,.9,p.a)*.6); c=mix(c,mud,smoothstep(.7,1.,p.a)*.35*step(-.1,n2)); } }
  c=mix(c,vec3(.98,.95,.90),sp*.40); k.h+=.0005*sp; k.col=c; }`

// ================================================================== blue sea star
STAND.seastar = .046
const seastar = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), w = curve([[0, .100], [.12, .084], [.3, .075], [.5, .072], [.7, .067], [.92, .052], [1, .032]])
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + (i === 2 ? .10 : i === 4 ? -.08 : 0), L = [.50, .49, .44, .50, .47][i], d: V3 = [Math.sin(a), 0, Math.cos(a)], bin: V3 = [d[2], 0, -d[0]], bend = [.05, -.06, .08, .03, -.05][i]
    tube(b, { path: t => v3.add(v3.mul(d, t * L), v3.add(v3.mul(bin, bend * t * t), [0, .010 * (1 - t) * (1 - t), 0])), rad: t => [w(t) * .62, w(t) * .58], up: [0, 1, 0], nt: q(90, 8), na: q(56, 8), rect: BR.body, part: 10, cap: [.001, .07], tb: u => u, ex: .92, disp: (t, u) => .0014 * Math.sin(t * 34 + i * 2 + 2 * Math.sin(u * 2 * PI)) + .0010 * Math.sin(t * 71 + i) * Math.cos(u * 2 * PI * 4) - .010 * Math.exp(-(((u - .75) / .035) ** 2)) * smooth(0, .06, t), vert: t => ({ flex: t, s: i * .2, axis: d }) }) }
  // the disc, mapped flat from above so its grain does not pinch in the middle
  for (const [up, rc] of [[1, BR.a], [-1, BR.b]] as const) b.grid(q(11, 3), q(56, 9), (u, a) => { const th = a % 1 * 2 * PI, k = .100 * Math.sin(u * PI / 2), y = .018 + up * .045 * Math.cos(u * PI / 2); return { p: [Math.sin(th) * k, y + up * .0016 * Math.cos(th * 5) * u, Math.cos(th) * k], uv: ruv(rc, .5 + Math.sin(th) * k / .21, .5 + Math.cos(th) * k / .21), part: PART.body, pt: [u, a % 1, 0, up] } }, { flip: up < 0 })
  return b.build()
}
const seastarPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*8.+uSeed,4), n2=fbm(P*50.+uSeed,4); vec3 bl=srgb(0x2A6FD2), dp=srgb(0x15399A), lt=srgb(0x7FB6EC), cr=srgb(0xDCC29C), vi=srgb(0x4B3F9E);
  float pl=gran(P,54.), g1=gran(P,150.), g2=gran(P,310.); vec3 w=cell(P*27.+2.,.9); float por=smoothstep(.42,.16,w.x)*step(.30,w.z), pt=pits(P,210.,.85)*por; // skin of close-set granules over plates, with soft patches where the breathing pores open
  vec3 c=mix(dp,bl,.62+n1*.9+n2*.3); c=mix(c,vi,smoothstep(.08,.35,-n1)*.35); c*=.70+.20*pl+.22*g1; c=mix(c,lt,smoothstep(.62,1.,g1)*.16+smoothstep(.12,.34,n2+n1*.4)*.22); c=mix(c,dp*.8,por*.45); c=mix(c,dp*.35,pt*.8); k.h=.0007*pl+.00075*g1+.0003*g2-.0006*pt; k.ao=mix(.80,1.,g1); k.rough=.42+.12*n2; k.trans=.06;
  float ln=beads(P,46.,.10).x; c=mix(c,lt*1.05,ln*.35);
  float un=smoothstep(-.2,-.7,p.n.y); c=mix(c,mix(cr,bl,.35),un*.75);
  if(p.part==10){ float gr=exp(-pow((p.b-.75)/.030,2.)), ed=exp(-pow((abs(p.b-.75)-.045)/.012,2.)); c=mix(c,srgb(0xE9D2A4),gr*.9); float tf=.5+.5*sin(p.a*300.); k.h+=.0016*tf*gr+.0012*ed*(.5+.5*sin(p.a*190.)); c*=1.-.35*(1.-tf)*gr; c=mix(c,srgb(0xB4685E),smoothstep(.975,1.,p.a)*.7); }
  if(p.part==0&&p.side>0.){ float md=length(P.xz-vec2(.036,.022)); float m=smoothstep(.0135,.0105,md); float gv=.5+.5*sin(atan(P.z-.022,P.x-.036)*13.+md*900.); c=mix(c,mix(lt,cr,.35)*(.7+.35*gv),m*.85); k.h+=(.0022+.0007*gv)*m; }
  k.col=c; }`

// ================================================================== long-spined urchin
STAND.urchin = .19
const urchin = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), N = Math.max(26, Math.round(230 * Math.sqrt(qq)))
  tube(b, { path: t => [0, lerp(-.115, .115, t), 0], rad: t => { const k = .150 * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), .46); return [k, k] }, up: [0, 0, 1], nt: q(50, 7), na: q(90, 10), rect: BR.body, part: PART.body, cap: [.01, .01], disp: (_, a) => .0022 * Math.cos(a * 2 * PI * 10) })
  const rod = (i: number, M: number, tw: number, len: (y: number) => number, r: number, nt: number, na: number) => { const y = 1 - (i + .5) / M * 2, r0 = Math.sqrt(1 - y * y), a = i * 2.39996 + tw; if (y < -.93 || y > .965) return; const h = Math.abs(Math.sin(i * 12.9898 + tw) * 43758.5453) % 1, h2 = (h * 91.7) % 1, n: V3 = [Math.cos(a) * r0, y, Math.sin(a) * r0], root: V3 = [n[0] * .146, n[1] * .108, n[2] * .146], L = len(y) * lerp(.72, 1.06, h), d = v3.norm([n[0] + (h - .5) * .16, n[1] + (y < -.2 ? .12 : .05) + (h2 - .5) * .12, n[2] + (h2 - .5) * .16]), v0 = lerp(BR.a[1], BR.a[3], (i % 4) / 4)
    tube(b, { path: t => v3.mad(root, d, t * L), rad: t => { const k = r * (Math.pow(1 - t, .8) * .92 + .5 * Math.exp(-((t / .018) ** 2))) + .0004; return [k, k] }, nt, na, rect: [BR.a[0], v0 + .003, BR.a[2], v0 + .054], part: 9, cap: [.01, .01], seg: 20 + i % 4, vert: t => ({ flex: .35 + .65 * t, pivot: root, axis: v3.norm(v3.cross(d, [.3, .9, .2])) }) }) }
  const NL = qq > .9 ? 190 : N; for (let i = 0; i < NL; i++) rod(i, NL, 0, y => y < -.55 ? .11 : y < -.2 ? .20 : .385, qq < .1 ? .0080 : .0044, q(9, 2), q(6, 3))
  if (qq > .9) for (let i = 0; i < 150; i++) rod(i, 150, 1.3, y => y < -.2 ? .07 : .13, .0024, 4, 4) // the short, fine, venomous ones between
  spike(b, [0, .110, 0], [0, 1, 0], .040, .024, BR.b, q)
  return b.build()
}
const urchinPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*20.+uSeed,3), n2=fbm(P*90.+uSeed,3); vec3 bk=srgb(0x100D16), vi=srgb(0x34224C); vec3 c=mix(bk,vi,.25+n1*.7); k.rough=.34; k.emis=0.; k.irid=.10;
  if(p.part==9){ float t=p.a, id=p.arc-20.; float w=.5+.5*sin(t*460.); w=mix(.5,w,fineF(vec3(t*73.))); c=mix(bk,vi,smoothstep(.1,.9,t)*.35+.12*w); float bn=smoothstep(.35,.65,.5+.5*sin(t*(24.+id*5.)+id)); c=mix(c,id<.5?srgb(0x8E86A0):srgb(0x3E3254),bn*(id<.5?.40:.30)*smoothstep(.04,.16,t)); k.h=.00007*w; k.rough=.30+.12*w; k.trans=.12*smoothstep(.5,1.,t); k.irid=.16; }
  else if(p.part==0&&p.arc<1.){ float a=fract(atan(P.x,P.z)/6.28318*5.+5.), am=abs(a-.5)*2., top_=smoothstep(.35,.9,p.a), r=length(P.xz); float tb=gran(P,58.), t2=gran(P,140.); c=mix(bk,vi,.12+n1*.5); c*=.6+.45*tb+.25*t2; k.h=.0014*tb+.0008*t2; k.rough=.42;
    float ln=exp(-pow((am-.30)/.030,2.))+exp(-pow((am-.62)/.024,2.))*.7; float dt=smoothstep(.38,.18,abs(fract(p.a*44.)-.5)); float bl=sat(ln)*mix(.35,1.,dt)*top_*smoothstep(.045,.070,r); c=mix(c,srgb(0x2C6CF0),bl*.80); k.emis=.22*bl; k.irid=mix(k.irid,.8,bl); // thin threads of blue light run up between the spines
    float w5=smoothstep(.0085,.0060,length(vec2((a-.5)*r*1.2566,(r-.088)*.9))*step(0.,P.y)+step(P.y,0.)); c=mix(c,srgb(0xF4F0FA),w5*.95); k.h+=.0015*w5; }
  else { float y=p.a; c=mix(bk,vi,.4); float rg=exp(-pow((y-.66)/.085,2.)); c=mix(c,srgb(0xF07A1C),rg*.95); c=mix(c,vec3(.005),smoothstep(.80,.9,y)); c*=.8+.3*gran(P,170.); k.rough=.3; k.h=.0006*n2; }
  k.col=c; }`

// ================================================================== Spanish dancer
STAND.spanishdancer = .055
const dancer = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), W = curve([[0, .060], [.05, .125], [.18, .200], [.45, .245], [.72, .215], [.9, .135], [1, .040]]), core = curve([[0, .018], [.1, .048], [.35, .068], [.65, .064], [.9, .038], [1, .010]])
  const NS = q(170, 14), NX = q(74, 9)
  for (const sd of [1, -1]) b.grid(NS, NX, (u, v) => { const x0 = v * 2 - 1, ax = Math.abs(x0), s = u, e = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .07)) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .95) / .05) ** 2)), w = W(s) * e, fx = smooth(.42, 1, ax), body = core(s) * Math.sqrt(Math.max(0, 1 - Math.min(1, ax / .62) ** 2)) * e
    const sh = x0 > 0 ? 0 : 1.3, ruf = fx * fx * (.030 * Math.sin(s * 34 + sh + .8 * Math.sin(s * 9)) + .008 * fx * Math.sin(s * 71 + x0 * 3 + sh)) * e + (sd > 0 ? (1 - fx) * e * (.0020 * Math.sin(s * 47 + 3 * Math.sin(x0 * 7)) + .0016 * Math.sin(x0 * 24 + 2 * Math.sin(s * 19))) : 0), th = .0042 * (1 - fx * .7) * Math.sqrt(Math.max(0, 1 - ax ** 14)); return { p: [x0 * w, (sd > 0 ? body * .95 + th : -body * .42 - th) + ruf - .010 * fx, .5 - s], uv: ruv(sd > 0 ? BR.body : [0, .01, .99, .25], u, v), part: PART.pectoral, flex: fx, s, pt: [s, x0, fx, sd] } }, { flip: sd > 0 })
  // rhinophores and the great branching gills
  for (const s of [1, -1]) { const root: V3 = [s * .048, .036, .415], d = v3.norm([s * .25, 1, .15]); tube(b, { path: t => v3.mad(root, d, t * .075), rad: t => { const k = t < .3 ? .0085 : .0165 * Math.pow(Math.sin(PI * lerp(.30, .97, (t - .3) / .7)), .7); return [k * .8, k] }, up: [0, 0, 1], nt: q(40, 5), na: q(18, 5), rect: BR.a, part: 9, cap: [.02, .05], disp: t => .0012 * Math.sin(t * 95) * smooth(.3, .4, t), vert: t => ({ flex: t * .7, pivot: root, axis: [1, 0, 0] }) }) }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + .2, c: V3 = [Math.cos(a) * .040, .052, -.235 + Math.sin(a) * .034], out = v3.norm([Math.cos(a) * .95, .75, Math.sin(a) * .95]), tn: V3 = [-Math.sin(a), 0, Math.cos(a)]
    const stem = (t: number): V3 => v3.add(v3.mad(c, out, t * .135), [0, .030 * Math.sin(t * PI * .7), 0]); tube(b, { path: stem, rad: t => { const k = .0062 * (1 - t * .85); return [k, k] }, nt: q(18, 4), na: q(8, 4), rect: BR.b, part: 9, cap: [.01, .02], vert: t => ({ flex: t, pivot: c, axis: tn }) })
    for (const side of [1, -1]) for (let j = 1; j < 8; j += qq < .1 ? 2 : 1) { const t0 = j / 8.2, p0 = stem(t0), l = .054 * Math.sin(PI * Math.min(1, t0 * .85 + .15)), d2 = v3.norm(v3.add(v3.mul(tn, side), v3.add(v3.mul(out, .55), [0, .30, 0]))); finSheet(b, { part: 9, rect: BR.d, nt: q(6, 2), nr: q(8, 2), pivot: c, axis: tn, P: (t, r) => v3.add(v3.mad(p0, d2, r * l), v3.add(v3.mul(out, (t - .5) * .026 * Math.sin(PI * Math.min(1, r * .8 + .2))), [0, .008 * Math.sin(r * 9 + j), 0])), thick: () => .0007, flexMul: t0 }) } }
  return b.build()
}
const dancerPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*12.+uSeed,5), n2=fbm(P*60.+uSeed,4), n3=fbm(P*210.+uSeed,3); vec3 rd=srgb(0xB81424), cr=srgb(0xE84634), wh=srgb(0xFBE6DC), pk=srgb(0xF08878), wine=srgb(0x7E0C1C); vec3 c; k.rough=.22+.10*sat(.5+n2); k.h=.0005*n2+.0003*n3;
  if(p.part==5){ float ax=abs(p.b); c=mix(rd,cr,smoothstep(-.12,.30,n1+n2*.25)*.75); c=mix(c,wine,smoothstep(.05,.35,-n1+n2*.3)*.45);
    float net=ridged(P*vec3(26.,26.,26.)+uSeed,4); c=mix(c,wine,smoothstep(.55,.28,net)*.40); float gr=gran(P,150.); c*=.80+.26*gr; k.h+=.0007*gr+.0010*net; // a skin of fine grains over soft folds
    float cl=smoothstep(.0,.30,fbm(P*19.+4.,4)+n2*.35); float s1=beads(P,120.,.55).x, s2=beads(P+.3,62.,.28).x; c=mix(c,pk,cl*.38); c=mix(c,wh,sat(s1*(.25+.75*cl)*.75+s2*cl*.65)); k.h+=.0005*s1;
    float ed=smoothstep(.80,.93,ax+n2*.10+n1*.08); float ray=.5+.5*sin(p.a*420.+n2*6.); c=mix(c,mix(pk,wh,.55+.35*ray),ed*.80*(.75+.5*n2)); c=mix(c,wh,ed*s1*.6); c=mix(c,cr,smoothstep(.968,.985,ax)*.85);
    if(p.side<0.) c=mix(c,mix(pk,cr,.4+n1)*(.9+.2*gr),.65); k.trans=mix(.14,.62,p.arc); }
  else { c=mix(cr,rd,.3+n1); if(p.uv.x>.49&&p.uv.y<.26){ float x=abs(p.a-.5)*2., y=p.b; float rib=smoothstep(.16,.07,x*(1.+.5*y)); float v=fract(y*8.-x*1.6+step(p.a,.5)*.5); float pin=smoothstep(.46,.26,abs(v-.5)*(1.+.6*x)+.04*n3); float out_=smoothstep(1.,.86,x+.10*(1.-pin)); c=mix(mix(cr,pk,.45),wh,smoothstep(.2,1.,x)*.6+.2*y); c*=.85+.2*pin; c=mix(c,rd,rib*.7); k.a=max(rib,pin*out_)*step(x,.985); k.trans=.65; k.h=.0004*pin; }
    else { float lam=.5+.5*sin(p.a*230.); c=mix(c,wine,(1.-lam)*.45); c=mix(c,wh,smoothstep(.90,1.,p.a)*.6); k.h+=.0010*lam; k.trans=.3; } }
  k.col=c; }`

// ================================================================== sea bunny
STAND.seabunny = .035
const bunny = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), r = rng(11), W = curve([[0, .120], [.06, .205], [.22, .285], [.5, .315], [.78, .270], [.94, .170], [1, .080]]), H = curve([[0, .070], [.08, .150], [.28, .225], [.55, .240], [.82, .185], [1, .060]])
  const cap = (u: number) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .13)) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .85) / .15) ** 2))
  const top = (u: number, x: number): V3 => { const e = cap(u), ax = Math.min(1, Math.abs(x)); return [x * W(u) * e, H(u) * e * Math.pow(Math.max(0, 1 - ax ** 2.3), .62) - .030, .5 - u] }
  const NS = q(110, 12), NX = q(90, 10)
  // the furry back, a rippling skirt, and the smooth foot under it
  b.grid(NS, NX, (u0, v) => { const u = lerp(u0, .5 - .5 * Math.cos(u0 * PI), .75), x = v * 2 - 1, ax = Math.abs(x), P = top(u, x), fx = smooth(.72, 1, ax); P[1] += fx * .010 * Math.sin(u * 40 + (x > 0 ? 0 : 1.7)); return { p: P, uv: ruv(BR.body, u, v), part: fx > .02 ? PART.pectoral : PART.body, flex: fx * .6, s: u, pt: [u, x, fx, 1] } }, { flip: true })
  b.grid(NS, NX, (u0, v) => { const u = lerp(u0, .5 - .5 * Math.cos(u0 * PI), .75), x = v * 2 - 1, ax = Math.abs(x), P = top(u, x), fx = smooth(.72, 1, ax); return { p: [P[0] * .985, -.030 - .008 * (1 - ax ** 6) * smooth(0, .10, u) * (1 - smooth(.9, 1, u)) + fx * .010 * Math.sin(u * 40 + (x > 0 ? 0 : 1.7)), P[2]], uv: ruv(BR.c, u, v), part: fx > .02 ? PART.pectoral : PART.body, flex: fx * .6, s: u, pt: [u, x, fx, -1] } })
  const nrm = (u: number, x: number): V3 => { const e = .012, a = top(Math.max(.01, u - e), x), c = top(Math.min(.99, u + e), x), d = top(u, Math.max(-.99, x - e)), f = top(u, Math.min(.99, x + e)); const n = v3.norm(v3.cross(v3.sub(c, a), v3.sub(f, d))); return n[1] < 0 ? v3.mul(n, -1) : n }
  // fur: hundreds of tiny stiff rods, a few of them long and black
  const N = qq > .9 ? 1900 : qq < .1 ? 0 : Math.round(1500 * Math.min(1, qq * 1.05)) // from afar the fur is only paint
  // spread evenly over the skin itself, so the steep flanks and the face are as furry as the back
  const rows = 40, ease = (x: number) => .5 - .5 * Math.cos(PI * Math.max(0, Math.min(1, x))), us = [...Array(rows)].map((_, i) => ease((i + .5) / rows)), ds = us.map((_, i) => v3.len(v3.sub(top(ease((i + 1) / rows), 0), top(ease(i / rows), 0)))), arc = us.map(u => { const c = [0]; for (let k = 1; k <= 48; k++) c.push(c[k - 1] + v3.len(v3.sub(top(u, k / 24 - 1), top(u, (k - 1) / 24 - 1)))); return c }), cum = [0]; arc.forEach((c, i) => cum.push(cum[i] + c[48] * ds[i]))
  for (let i = 0; i < N; i++) { const w = (i + .5) / N * cum[rows]; let ri = 0; while (cum[ri + 1] < w) ri++; const u = ease((ri + .5 + r.range(-.5, .5)) / rows), c = arc[ri], g0 = ((i * .61803) % 1) * c[48]; let k1 = 1; while (k1 < 48 && c[k1] < g0) k1++; const x = Math.max(-.985, Math.min(.985, (k1 - 1 + (g0 - c[k1 - 1]) / Math.max(1e-6, c[k1] - c[k1 - 1])) / 24 - 1))
    const dark = i % 27 === 0, low = smooth(.75, .98, Math.abs(x)), n = v3.norm(v3.add(nrm(u, x), [r.range(-.22, .22), r.range(-.05, .15) - .25 * low, r.range(-.22, .22)])), root = top(u, x), L = (dark ? .040 : r.range(.017, .027)) * lerp(1, .75, low), k0 = dark ? .0064 : r.range(.0044, .0058); if (Math.hypot(root[0], root[2] + .255) < .055) continue
    const fx = smooth(.72, 1, Math.abs(x)); root[1] += fx * .010 * Math.sin(u * 40 + (x > 0 ? 0 : 1.7))
    tube(b, { path: t => v3.mad(root, n, t * L - .003), rad: t => { const k = k0 * (1 - .30 * t); return [k, k] }, nt: 3, na: qq > .5 ? 4 : 3, rect: dark ? BR.b : BR.a, part: fx > .02 ? PART.pectoral : PART.body, cap: [.01, .30], seg: dark ? 1 : 0, vert: () => ({ s: u, flex: fx * .6 }) }) }
  // the ears are scent organs, broad and fuzzy
  for (const s of [1, -1]) { const root: V3 = [s * .088, .150, .300], d = v3.norm([s * .30, 1, .10]), L = .235, sd: V3 = v3.norm([1, -s * .3, 0]), prof = curve([[0, .020], [.18, .024], [.45, .046], [.72, .043], [.92, .024], [1, .010]]), ax = (t: number): V3 => v3.add(v3.mad(root, d, t * L), [s * .020 * t * t, 0, -.030 * t * t])
    tube(b, { path: ax, rad: t => [prof(t) * 1.05, prof(t) * .62], up: [0, 0, 1], nt: q(44, 6), na: q(26, 6), rect: [.5, .01, .615, .25], part: 9, cap: [.02, .05], disp: (t, a) => .0022 * Math.sin(t * 74 + Math.sin(a * 2 * PI) * 1.2) * smooth(.15, .3, t), vert: t => ({ flex: t * .8, pivot: root, axis: [1, 0, 0] }) })
    const M = qq < .1 ? 0 : Math.round(170 * Math.min(1, qq * 1.05)); for (let i = 0; i < M; i++) { const t = lerp(.16, .97, (i + .5) / M), a = i * 2.39996, w = prof(t), c = ax(t), out: V3 = v3.norm([Math.cos(a), .45, Math.sin(a) * .9]), p0: V3 = v3.add(c, [Math.cos(a) * w * .98, 0, Math.sin(a) * w * .58]); tube(b, { path: k => v3.mad(p0, out, k * .017), rad: k => { const e = .0036 * (1 - .6 * k); return [e, e] }, nt: 2, na: qq > .5 ? 4 : 3, rect: [.63, lerp(.012, .235, t), .74, lerp(.012, .235, t) + .012], part: 9, cap: [.01, .12], seg: 3, vert: () => ({ flex: t * .8, pivot: root, axis: [1, 0, 0], pt: [t, a / (2 * PI) % 1, 1, 1] }) }) } void sd }
  // the fluffy tail is its gills
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + .2, c: V3 = [Math.cos(a) * .026, .165, -.255 + Math.sin(a) * .024], out = v3.norm([Math.cos(a) * .85, 1, Math.sin(a) * .85 - .15]), tn: V3 = [-Math.sin(a), 0, Math.cos(a)], stem = (t: number): V3 => v3.add(v3.mad(c, out, t * .098), [Math.cos(a) * .020 * t * t, 0, Math.sin(a) * .020 * t * t])
    tube(b, { path: stem, rad: t => { const k = .0085 * (1 - t * .7); return [k, k] }, nt: q(12, 3), na: q(8, 4), rect: BR.b, part: 9, cap: [.01, .06], seg: 2, vert: t => ({ flex: t * .7, pivot: c, axis: tn }) })
    for (const sd of [1, -1]) for (let j = 1; j < 9; j++) { const t0 = j / 9, p0 = stem(t0), l = .034 * Math.sin(PI * Math.min(1, t0 * .8 + .18)), d2 = v3.norm(v3.add(v3.mul(tn, sd), v3.add(v3.mul(out, .6), [0, .15, 0]))); tube(b, { path: k => v3.mad(p0, d2, k * l), rad: k => { const e = .0048 * (1 - .6 * k); return [e, e] }, nt: 3, na: q(6, 3), rect: BR.b, part: 9, cap: [.01, .10], seg: 2, vert: () => ({ flex: t0 * .7, pivot: c, axis: tn, pt: [t0, .5, 2, 1] }) }) } }
  return b.build()
}
const bunnyPaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*9.+uSeed,4), n2=fbm(P*52.+uSeed,4), n3=fbm(P*200.+uSeed,3); vec3 wh=srgb(0xF6F1E6), cr=srgb(0xE9D6B4), bk=srgb(0x1E1614), br=srgb(0x6A4A34), pk=srgb(0xEFCDBE); vec3 c=mix(wh,cr,smoothstep(-.05,.45,n1+.1)*.55); k.rough=.62; k.trans=.50; k.h=.0008*n2;
  vec2 q=p.uv; bool isB=q.x>.495&&q.y>.255&&q.y<.495, isA=q.x<.495&&q.y>.255&&q.y<.495, isD=q.x>.495&&q.y<.255;
  if(isA){ c=mix(mix(wh,cr,.55),wh,smoothstep(.1,.8,p.a)); k.trans=.65; }
  else if(isB){ if(p.part==9){ c=mix(wh,bk,smoothstep(.55,.95,p.a)*.80); } else { c=mix(br,bk,smoothstep(.10,.45,p.a)); k.trans=.05; k.rough=.4; } }
  else if(isD){ c=mix(wh,pk,smoothstep(.5,.1,abs(p.a-.45))*.18); float tip=smoothstep(.38,.66,p.a+n2*.22); c=mix(c,br*.8,smoothstep(.0,.6,tip)*.6); c=mix(c,bk,tip*.92); float rg=.5+.5*sin(p.a*74.); k.h+=.0012*rg; c*=.84+.20*rg; k.trans=mix(.5,.05,tip); }
  else { float t1=gran(P,64.), t2=gran(P,150.); c*=.70+.18*t1+.18*t2; c=mix(c,cr*.85,(1.-t1)*.35); k.h+=.0022*t1+.0012*t2; vec3 w=cell(P*13.+1.,.8); c=mix(c,br*.7,smoothstep(.13,.05,w.x+n2*.05)*step(.35,w.z)*.55); if(p.side<0.){ c=mix(cr,pk,.35)*(.9+.3*n2); k.h=.0004*n2; } }
  k.col=c; }`

// ================================================================== giant barrel sponge
STAND.sponge = .02
const sponge = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .165], [.10, .230], [.35, .330], [.65, .372], [.88, .345], [1, .300]]), n = 21
  const crest = (a: number, t: number) => { const u = a * n + .35 * Math.sin(t * 7 + a * 9), s = Math.abs(Math.sin(u * PI)); return lerp(Math.pow(s, .6), Math.pow(1 - Math.abs(Math.cos(u * PI)), .75), .55) }
  const rid = (a: number, t: number) => { const u = a * n + .35 * Math.sin(t * 7 + a * 9), f = crest(a, t); return .056 * f * (.75 + .45 * Math.sin(t * 13 + Math.floor(u) * 2.4)) + .018 * Math.sin(t * 24 + a * 34) * f + .010 * Math.sin(t * 61 + Math.floor(u) * 1.7) * f * f }
  b.grid(q(120, 10), q(260, 22), (u, a0) => { const a = a0 % 1; const t = u, th = a * 2 * PI, r = (R(t) + rid(a, t)) * (1 + .05 * Math.sin(th * 2 + 1)); return { p: [Math.cos(th) * r, t * .86 * (1 + .05 * Math.sin(th + 2) * t), -Math.sin(th) * r], uv: ruv(BR.body, a0, t), part: PART.body, flex: 0, pt: [t, a, .4 * crest(a, t), 1] } }, { flip: true })
  b.grid(q(46, 6), q(160, 18), (u, a0) => { const a = a0 % 1; const th = a * 2 * PI, k = smooth(0, .20, u), r0 = (R(1) + rid(a, 1)) * (1 + .05 * Math.sin(th * 2 + 1)), r = lerp(r0, lerp(.235, .085, Math.pow(u, 1.4)), k), y = .86 * (1 + .05 * Math.sin(th + 2)) + .018 * Math.sin(Math.min(1, u / .16) * PI) - Math.pow(Math.max(0, u - .06), 1.05) * .60; return { p: [Math.cos(th) * r, y, -Math.sin(th) * r], uv: ruv(BR.a, a0, u), part: PART.body, pt: [u, a, 1, 1] } }, { flip: true })
  return b.build()
}
const spongePaint = /* glsl */ `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*4.+uSeed,5), n2=fbm(P*26.+uSeed,5), n3=fbm(P*95.+uSeed,4); vec3 rs=srgb(0x9E5A44), br=srgb(0x6A3A2A), pk=srgb(0xC08A78), cr=srgb(0xDCC2A8), al=srgb(0x5A5838); vec3 c=mix(br,rs,.45+n1*.9+n2*.3); float rg=ridged(P*17.+uSeed,5), g=gran(P,85.);
  float p1=pits(P,40.,.55), p2=pits(P,78.,.50), p3=pits(P,150.,.45); float por=max(p1,max(p2*.9,p3*.7)); k.h=.0062*n2+.0022*n3+.0040*rg+.0014*g-.0062*p1-.0034*p2-.0016*p3; k.rough=.88; k.trans=.12; c*=.72+.26*rg+.16*g; c=mix(c,pk,smoothstep(-.02,.30,n2)*.40);
  if(p.arc<.5){ float hi=p.arc*2.5; c=mix(c*mix(.42,1.,smoothstep(.05,.55,hi)),mix(pk,cr,.45)*(.8+.5*n2),smoothstep(.62,.98,hi+n2*.4)*.55); k.ao=mix(.55,1.,smoothstep(.0,.5,hi)); c=mix(c,al*(.8+.6*n3),smoothstep(.02,.30,fbm(P*7.+5.,4)+.25*(1.-hi))*.45);
    c=mix(c,cr*(.85+.4*n3),smoothstep(.80,1.,p.a+n2*.12)*.60); c=mix(br*.5,c,smoothstep(.0,.16,p.a+n2*.1)); vec2 bl=vec2(smoothstep(.10,.30,fbm(P*3.2+11.,4)),0.); c=mix(c,cr*.9,bl.x*.35);
    vec2 z=beads(P,30.,.05); c=mix(c,srgb(0xD9A23C),smoothstep(.1,.5,z.x)*.8); k.h+=.004*z.x; }
  else { c=mix(mix(pk,cr,.45)*(.8+.35*rg+.2*n2),br*.22,smoothstep(.10,.75,p.a)); k.ao=1.-.88*smoothstep(.08,.7,p.a); float ch=ridged(P*vec3(12.,30.,12.),4); c*=.65+.45*ch; }
  c*=1.-.72*por; k.col=c; }`

// ================================================================== gulper eel
const GR = { up: [0, .75, .5, 1] as Rect, lo: [.5, .5, 1, 1] as Rect, inn: [0, .5, .5, .745] as Rect, body: [0, .26, 1, .49] as Rect, fin: [0, .01, .60, .25] as Rect, eye: [.76, .01, .99, .24] as Rect }
const gulper = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), J = .235, z = (s: number) => .5 - s
  const up = curve([[0, .006], [.1, .016], [.35, .022], [.7, .026], [1, .030]]), w0 = curve([[0, .004], [.08, .012], [.4, .017], [.8, .020], [1, .022]]), wO = curve([[0, .006], [.12, .038], [.4, .072], [.75, .070], [1, .034]])
  // upper jaw and skull
  b.grid(q(60, 8), q(30, 6), (u, v) => { const a = (v - .5) * PI, s = u * J, x = Math.sin(a) * w0(u), xo = Math.sin(a) * wO(u); return { p: [x, up(u) * Math.cos(a) * Math.sqrt(Math.min(1, u / .05 + .02)), z(s)], morph: [xo - x, .030 * smooth(0, .4, u) * (1 - u) * 1.4 + .012 * (1 - u), .0], uv: ruv(GR.up, u, v), part: PART.body, s, pt: [u, v, 0, 1] } }, { flip: true })
  b.grid(q(40, 6), q(24, 6), (u, v) => { const a = (v - .5) * PI, x = Math.sin(a) * w0(u) * .96, xo = Math.sin(a) * wO(u) * .975, m = .030 * smooth(0, .4, u) * (1 - u) * 1.4 + .012 * (1 - u); return { p: [x, up(u) * Math.cos(a) * .5 - .001, z(u * J)], morph: [xo - x, m - .002, 0], uv: ruv([.52, .27, .98, .48], u, v), part: PART.body, s: u * J, pt: [u, v, 2, 1] } })
  // the pouch: a slack bag when shut, a parachute when open
  const bag = (u: number, v: number): [V3, V3] => { const a = (v - .5) * PI, s = u * J, c = Math.cos(a), x = Math.sin(a) * w0(u) * 1.02, sg = .020 * Math.sin(Math.min(1, u * 1.05) * PI * .8) + .006, y = -c * sg; const xo = Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), .55) * lerp(wO(u), .100 * Math.sin(Math.min(1, u * .96 + .06) * PI), .55 * c), yo = -c * (.185 * Math.pow(Math.sin(Math.min(1, u * .90 + .10) * PI), .7) + .02) + .030 * smooth(0, .4, u) * (1 - u) * 1.4 * (1 - c) - .050 * (1 - u) * c; return [[x, y, z(s)], [xo - x, yo - y, -.020 * c * (1 - u)]] }
  for (const sd of [1, -1]) b.grid(q(70, 9), q(64, 9), (u, v) => { const [p, m] = bag(u, v), kx = sd > 0 ? 1 : .965; return { p: [p[0] * kx, p[1] * kx + (sd > 0 ? 0 : .0008), p[2]], morph: [m[0] * kx, m[1] * kx, m[2]], uv: ruv(sd > 0 ? GR.lo : GR.inn, u, v), part: PART.body, s: u * J, pt: [u, v, sd > 0 ? 1 : 2, 1] } }, { flip: sd < 0 })
  const h = curve([[0, .030], [.06, .032], [.2, .024], [.5, .012], [.8, .0045], [1, .0010]])
  tube(b, { path: t => [0, -.002, z(lerp(J * .93, 1, t))], rad: t => [h(t) * .72, h(t)], nt: q(130, 14), na: q(26, 6), rect: [0, .26, .5, .49], part: PART.body, cap: [.02, .005], tb: u => u, vert: (t, a) => ({ s: lerp(J * .93, 1, t), pt: [t, a, 3, 1] }) })
  for (const s of [1, -1]) finSheet(b, { part: s > 0 ? PART.dorsal : PART.anal, rect: GR.fin, nt: q(70, 6), nr: q(6, 2), P: (t, r) => { const u = lerp(s > 0 ? .10 : .22, .82, t); return [0, s * (h(u) * .9 + r * .022 * Math.sin(Math.min(1, t * 1.04 + .02) * PI) ** .5) - .002, z(lerp(J * .93, 1, u)) - r * .010] }, thick: (_, r) => .0010 * (1 - .6 * r), s: p => .5 - p[2] })
  for (const s of [1, -1]) eye(b, { center: [s * .0105, .0165, z(.018)], normal: [s, .5, .25], radius: .0048, bulge: .6, rect: GR.eye, seg: q(18, 6), s: .018 })
  return b.build()
}
const gulperPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*14.+uSeed,4), n2=fbm(P*80.+uSeed,4); vec3 bk=srgb(0x17131A), br=srgb(0x2E2430); vec3 c=mix(bk,br,.4+n1); k.rough=.36+.1*n2; k.h=.0002*n2; if(p.part==7){ float r=length(vec2(p.a,p.b)); k.col=mix(vec3(.006),vec3(.10,.16,.20),smoothstep(.5,.6,r)); k.rough=.06; k.h=0.; return; }
  if(p.part==0){ if(p.arc>.5&&p.arc<2.5){ vec2 q=vec2(p.a*5.,(p.b-.5)*13.); vec3 qq=vec3(q,uSeed); float w=gnoise(qq*1.7)*.35; float v1=pow(sat(1.-abs(gnoise(qq+w))),22.), v2=pow(sat(1.-abs(gnoise(qq*2.6+w+7.))),16.); float pl=sin(p.b*230.+gnoise(qq*2.)*3.)*.5+sin(p.b*97.+gnoise(qq)*4.)*.5; c=mix(c,srgb(0x5C3444),sat(v1*.55+v2*.30)); c*=.86+.16*pl+.5*n2; k.h+=.00010*pl+.00012*v1; k.rough=.30; k.trans=.45; if(p.arc>1.5){ c=mix(srgb(0x4A2A3A),c,.35); } } if(p.arc>2.5){ float ln=exp(-pow((abs(fract(p.b+.0)-.5)-.0)/.02,2.)); float t=p.a; float tail=smoothstep(.965,.985,t); c=mix(c,srgb(0xFF5A6E),tail); k.emis=max(k.emis,tail*3.); vec2 d=vec2(t*90.,(p.b-.5)*24.); float sp=smoothstep(.28,.12,length(vec2(fract(d.x)-.5,d.y+0.)))*smoothstep(.05,.15,t); c=mix(c,srgb(0x70D8FF),sp*.8); k.emis=max(k.emis,sp*1.4); } }
  else { float ry=finRays(p.a,p.b,70.,.6).x; c=mix(c,srgb(0x4A3A50),.4); k.a=mix(1.,.5,p.b*(1.-ry)); k.trans=.5; c=mix(c,srgb(0x8AC8E8),smoothstep(.85,1.,p.b)*.4); }
  k.col=c; }`

const W1 = (a: number, b: number, c: number, d: number): [number, number, number, number] => [a, b, c, d]
export const BENTHIC: Species[] = [
  { id: 'seacucumber', name: 'Leopard sea cucumber', latin: 'Bohadschia argus', size: .38, rig: 'soft', mesh: cucumber, paint: cucumberPaint, tex: [1, 1], look: { wave: W1(.055, 12, 0, 0), fins: [.30, .05, 0, 0], detail: [1, 1, 0, 1], sheen: .16 } },
  { id: 'seapig', name: 'Sea pig', latin: 'Scotoplanes globosa', size: .16, rig: 'walker', mesh: seapig, paint: seapigPaint, tex: [1, 1], look: { wave: W1(.070, .030, .012, .22), fins: [-9, 1, 0, 0], detail: [1, 1, 0, 1], sheen: .35 } },
  { id: 'seastar', name: 'Blue sea star', latin: 'Linckia laevigata', size: .30, rig: 'soft', mesh: seastar, paint: seastarPaint, tex: [1, 1], look: { wave: W1(0, 0, 0, 0), fins: [0, 1, 0, .055], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'urchin', name: 'Long-spined urchin', latin: 'Diadema setosum', size: .34, rig: 'soft', mesh: urchin, paint: urchinPaint, tex: [1, 1], look: { wave: W1(0, 0, 0, 0), fins: [.12, 1, 0, 0], detail: [1, 1, 0, 1], sheen: .05, emis: 1.2 } },
  { id: 'spanishdancer', name: 'Spanish dancer', latin: 'Hexabranchus sanguineus', size: .38, rig: 'soft', mesh: dancer, paint: dancerPaint, tex: [1, 1], look: { wave: W1(.012, 9, .085, .040), fins: [.22, .75, 26, 0], detail: [1, 1, 0, 1], sheen: .22 } },
  { id: 'seabunny', name: 'Sea bunny', latin: 'Jorunna parva', size: .05, rig: 'soft', mesh: bunny, paint: bunnyPaint, tex: [1, 1], look: { wave: W1(.030, 8, .02, .014), fins: [.30, .85, 22, 0], detail: [1, 1, 0, 1], sheen: .06 } },
  { id: 'sponge', name: 'Giant barrel sponge', latin: 'Xestospongia testudinaria', size: 1.15, rig: 'soft', mesh: sponge, paint: spongePaint, tex: [1, 1], look: { wave: W1(.010, 3, 0, 0), fins: [0, 1, 0, 0], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'gulper', name: 'Gulper eel', latin: 'Eurypharynx pelecanoides', size: .85, rig: 'eel', mesh: gulper, paint: gulperPaint, tex: [1, 1], look: { wave: W1(.004, .01, .085, 9), fins: [0, 1, .15, 0], detail: [1, 1, 0, 1], sheen: .16, emis: 1 } },
  def('ribboneel', 'Ribbon eel', 'Rhinomuraena quaesita', 1.05, {
    B: .985, cap: .010, top: [[0, .0060], [.015, .0095], [.04, .0125], [.08, .0140], [.3, .0140], [.7, .0125], [.92, .0070], [1, .002]], bot: [[0, .0050], [.015, .0080], [.04, .0115], [.08, .0130], [.3, .0130], [.7, .0110], [.92, .0060], [1, .0015]], wid: [[0, .0040], [.015, .0065], [.04, .0085], [.1, .0092], [.5, .0086], [.85, .0056], [1, .0012]],
    mouth: { len: .036, y: .0005, drop: .02, gap: .0011, lip: .0011 }, eye: { s: .022, y: .0062, r: .0042 }, oper: .062, dorsal: { s0: .045, s1: .995, h: [[0, .003], [.06, .014], [.7, .015], [1, .006]], sweep: [[0, .008], [1, .012]], rays: 60 }, anal: { s0: .30, s1: .995, h: [[0, .002], [.1, .009], [1, .005]], sweep: [[0, .008], [1, .012]], rays: 50 }, caudal: { tip: [[0, .008, .006], [.5, .016, 0], [1, .008, -.006]], rays: 8 }, pec: { s: .07, y: -.002, base: .001, len: [[0, .001], [1, .001]], fan: [.1, -.1], out: .1, rays: 3 },
    extra: (b, _api, q) => { const n = Math.sqrt(q); for (const s of [1, -1]) { finSheet(b, { part: PART.extra, rect: TR.pel, nt: Math.max(4, Math.round(16 * n)), nr: Math.max(4, Math.round(14 * n)), P: (t, r) => { const a = (t - .5) * 2.8, w = (.0016 + .0062 * r) * Math.sqrt(Math.max(.02, 1 - Math.max(0, r - .72) / .285)); return [s * (.0028 + .0030 * r) + Math.cos(a) * w * .5 * s, .0030 + .0110 * r, .4975 + .0035 * r + Math.sin(a) * w] }, thick: () => .0003, s: () => 0 }) } for (const [x, y, z, l] of [[0, .0040, .500, .012], [0, -.0050, .494, .012], [.003, -.0055, .491, .009], [-.003, -.0055, .491, .009]]) tube(b, { path: t => [x * (1 + t), y + (y > 0 ? .4 : -1) * t * l * .8, z + t * l * .7], rad: t => { const k = .0009 * (1 - t * .6); return [k, k] }, nt: Math.max(3, Math.round(8 * n)), na: Math.max(3, Math.round(6 * n)), rect: [TR.pel[0], TR.pel[1], TR.pel[0] + .01, TR.pel[1] + .01], part: PART.extra, cap: [.01, .05], vert: () => ({ s: 0 }) }) },
  }, { scale: .003, scaleH: .00002, iris: ['vec3(.70,.55,.05)', 'vec3(.95,.80,.12)'], pupil: .42, rough: .30 }, `
    float x=c.q.x,y=c.q.y; vec3 bl=srgb(0x1436C4), db=srgb(0x0A1660), yl=srgb(0xFFE018); vec3 col=mix(bl,db,smoothstep(.004,-.012,y)*.6+c.n1*.4); float fc=smoothstep(.026,.016,x+c.n2*.004); col=mix(col,yl,fc); if(p.part==1||p.part==4){ col=mix(yl,srgb(0xFFF39A),c.r*.5); float wl=smoothstep(.86,.95,c.r); col=mix(col,vec3(.95),wl*.8); } if(p.part==3) col=mix(srgb(0x101850),vec3(.9),smoothstep(.75,.95,c.r)); if(p.part==9) col=yl*1.05; k.col=col; k.trans*=.5; k.a=1.; k.irid=.14;`, { wave: [.012, .030, .060, 16.], fins: [0, 1, .35, 0] }),
  def('gardeneel', 'Spotted garden eel', 'Heteroconger hassi', .55, {
    B: .99, cap: .012, top: [[0, .0110], [.015, .0165], [.04, .0185], [.1, .0175], [.5, .0165], [.85, .0140], [1, .004]], bot: [[0, .0095], [.015, .0140], [.04, .0165], [.1, .0165], [.5, .0155], [.85, .0130], [1, .004]], wid: [[0, .0080], [.015, .0125], [.04, .0150], [.1, .0150], [.5, .0145], [.85, .0120], [1, .003]],
    mouth: { len: .020, y: .0010, drop: -.25, gap: .0012, lip: .0014 }, eye: { s: .024, y: .0065, r: .0092, bulge: .6 }, oper: .058, dorsal: { s0: .06, s1: .995, h: [[0, .002], [.1, .006], [1, .004]], sweep: [[0, .006], [1, .010]], rays: 60 }, caudal: { tip: [[0, .006, .006], [.5, .010, 0], [1, .006, -.006]], rays: 6 }, pec: { s: .068, y: -.002, base: .003, len: [[0, .010], [1, .006]], fan: [.4, -.4], out: .5, rays: 4 },
  }, { scale: .004, scaleH: .00002, iris: ['vec3(.55,.50,.36)', 'vec3(.92,.88,.70)'], pupil: .52, rough: .34 }, `
    float x=c.q.x,y=c.q.y; vec3 wh=srgb(0xF2ECDC); vec3 col=wh*(.92+.12*c.n1); vec2 q=vec2(x*150.,y*95.); vec3 w=worley(q+uSeed,.9); float dt=smoothstep(.30,.20,w.x)*step(.25,w.z); col=mix(col,srgb(0x2A1E14),dt*.9); float b1=max(smoothstep(.013,.010,length(vec2((x-.075),(y)*.7))),max(smoothstep(.012,.009,length(vec2((x-.235),y*.7))),smoothstep(.012,.009,length(vec2((x-.42),y*.7))))); col=mix(col,srgb(0x14100C),b1); if(c.fin) col=mix(wh,srgb(0x2A1E14),.25); k.col=col; k.a=1.; k.irid=.08; k.metal=.05;`, { wave: [.006, .02, .05, 9.], fins: [0, 1.4, .2, 0] }),
  def('hagfish', 'Hagfish', 'Eptatretus stoutii', .5, {
    B: .97, cap: .025, top: [[0, .012], [.03, .020], [.1, .024], [.5, .028], [.85, .022], [1, .008]], bot: [[0, .012], [.03, .020], [.1, .025], [.5, .029], [.85, .022], [1, .008]], wid: [[0, .010], [.03, .017], [.1, .021], [.5, .024], [.85, .013], [1, .003]],
    mouth: { len: .020, y: -.008, drop: .10, gap: .0022, lip: .0016 }, eye: { s: .050, y: .0165, r: .0022 }, oper: .30, dorsal: { s0: .74, s1: .995, h: [[0, .002], [.6, .014], [1, .014]], sweep: [[0, .006], [1, .012]], rays: 40 }, anal: { s0: .72, s1: .995, h: [[0, .002], [.6, .011], [1, .012]], sweep: [[0, .006], [1, .012]], rays: 40 }, caudal: { tip: [[0, .016, .020], [.3, .030, .012], [.5, .034, 0], [.7, .030, -.012], [1, .016, -.020]], rays: 14 }, pec: { s: .1, y: -.01, base: .001, len: [[0, .001], [1, .001]], fan: [.1, -.1], out: .1, rays: 3 },
    extra: (b, _a, q) => { const n = Math.sqrt(q); for (const s of [1, -1]) for (const [y, dy] of [[.007, .6], [-.002, .0], [-.010, -.6]]) tube(b, { path: t => [s * (.006 + .016 * t), y + dy * .014 * t, .492 + .016 * t - .006 * t * t], rad: t => { const k = .0028 * (1 - t * .75); return [k, k] }, nt: Math.max(3, Math.round(10 * n)), na: Math.max(3, Math.round(8 * n)), rect: TR.pel, part: PART.extra, cap: [.02, .10], vert: () => ({ s: 0 }) }) },
  }, { scale: .004, scaleH: .00002, iris: ['vec3(.35,.22,.20)', 'vec3(.45,.30,.26)'], pupil: .2, rough: .22 }, `
    float x=c.q.x,y=c.q.y; vec3 pk=srgb(0xB88A86), gy=srgb(0x7E6468), pl=srgb(0xDDBBB0); vec3 col=mix(pk,gy,smoothstep(-.01,.025,y)*.6+c.n1*.6); col=mix(col,pl,smoothstep(-.008,-.024,y)*.7); col=mix(col,pl,smoothstep(.05,.0,x)*.4); if(!c.fin){ vec2 d=vec2(x*58.,(y+.017)*220.); float po=smoothstep(.36,.18,length(vec2(fract(d.x)-.5,d.y)))*step(.08,x)*step(x,.95); col=mix(col,vec3(.95,.86,.78),po*.7); vec2 g=vec2((x-.24)*70.,(y+.008)*190.); float gl=smoothstep(.34,.2,length(vec2(fract(g.x)-.5,g.y)))*step(.24,x)*step(x,.36); col=mix(col,vec3(.10,.04,.04),gl*.8); } if(p.part==9) col=pl; k.col=col; k.a=1.; k.trans=.25; k.irid=.05;`, { wave: [.010, .030, .055, 10.], fins: [0, 1, .15, 0] }),
]
