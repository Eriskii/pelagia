import type { Species } from '../registry'
import { def } from './reef'
import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { WPART } from '../kit/rigs2'
import { leg, tube, type Pts } from '../kit/limbs'
import { TR } from '../kit/teleost'
import { STAND, spike } from './crustaceans'
import { curve, lerp, rng, smooth } from '../../core/math'

const PI = Math.PI
type Q = (k: number, lo: number) => number
const qf = (q: number): Q => { const s = Math.sqrt(q); return (k, lo) => Math.max(lo, Math.round(k * s)) }
const BR = { body: [0, .5, 1, 1] as Rect, a: [0, .26, .49, .49] as Rect, b: [.5, .26, .99, .49] as Rect, c: [0, .01, .49, .25] as Rect, d: [.5, .01, .74, .25] as Rect, eye: [.76, .01, .99, .24] as Rect }

// ================================================================== leopard sea cucumber
STAND.seacucumber = .085
const cucumber = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .040], [.04, .070], [.14, .098], [.35, .112], [.65, .110], [.86, .092], [.96, .064], [1, .030]]), r = rng(5)
  const pts: [number, number, number][] = [...Array(150)].map(() => [r(), r.range(-.62, .62) * PI, r.range(.6, 1.3)])
  tube(b, { path: t => [.012 * Math.sin(t * 5), .006 * Math.sin(t * 7 + 1), .5 - t], rad: t => [R(t) * 1.04, R(t) * .84], nt: q(200, 14), na: q(110, 10), rect: BR.body, part: PART.body, cap: [.07, .07], tb: u => u, ex: .94,
    disp: (t, a) => { const th = (a - .25) * 2 * PI, ph = Math.atan2(Math.sin(th), Math.cos(th)); let d = .0032 * Math.sin(t * 46 + Math.sin(a * 12)) * .5 + .003 * Math.sin(t * 17 + a * 21) - .010 * smooth(.62 * PI, .85 * PI, Math.abs(ph)); if (qq > .15) for (const [pt, pa, k] of pts) { const dt = (t - pt) / .0085, da = Math.atan2(Math.sin(ph - pa), Math.cos(ph - pa)) / .085; const e = dt * dt + da * da; if (e < 6) d += .0072 * k * Math.exp(-e) } return d } })
  const root0: V3 = [0, -.020, .478]
  for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, ring: V3 = [Math.cos(a) * .040, root0[1] + Math.sin(a) * .032, root0[2]], d = v3.norm([Math.cos(a) * .85, Math.sin(a) * .6 - .30, .75]), L = .062
    tube(b, { path: t => v3.mad(ring, d, t * L), rad: t => { const k = .0052 * lerp(1, .8, t) + .0135 * smooth(.62, .86, t) * (1 - smooth(.94, 1, t) * .5); return [k, k] }, nt: q(16, 3), na: q(14, 4), rect: BR.a, part: 9, cap: [.02, .12], disp: (t, u) => .0035 * smooth(.6, .8, t) * Math.sin(u * PI * 14) * Math.sin(t * 60), vert: t => ({ flex: t, pivot: ring, axis: v3.norm(v3.cross(d, [0, 1, .2])) }) }) }
  // tube feet along the sole
  if (qq > .3) for (let i = 0; i < 66; i++) for (const s of [-1, 0, 1]) { const z = .42 - i * .0128, x = s * .045 + r.range(-.010, .010), p: V3 = [x, -.066 + Math.abs(s) * .006, z]; tube(b, { path: t => [p[0], p[1] - t * .024, p[2]], rad: t => { const k = .0040 * (1 - .35 * Math.sin(t * PI)) + .0016 * smooth(.8, 1, t); return [k, k] }, up: [0, 0, 1], nt: 4, na: 6, rect: BR.b, part: PART.body, cap: [.01, .08], seg: 2 }) }
  return b.build()
}
const cucumberPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*10.+uSeed,5), n2=fbm(P*46.+uSeed,4); vec3 sand=srgb(0xC9B08A), br=srgb(0x8E6A44), dk=srgb(0x3A2618), or_=srgb(0xD98A3A), cr=srgb(0xF2E2C2); vec3 c; k.rough=.42+.12*n2; k.h=.0010*n2; k.trans=.12;
  if(p.part==0&&p.arc<1.){ float up=p.n.y; c=mix(sand,br,smoothstep(.1,.9,up)*.75+n1*.5); vec2 q=vec2(p.a*17.,p.b*13.); q.x+=.5*step(1.,mod(floor(q.y),2.)); vec3 w=worley(q+uSeed,.55); float r=w.x+n2*.05; float eye=smoothstep(.36,.31,r), ring=smoothstep(.30,.25,r), in_=smoothstep(.20,.15,r), dot_=smoothstep(.09,.05,r); float vis=smoothstep(-.35,.0,up); c=mix(c,cr,eye*vis*.95); c=mix(c,dk,ring*vis*.92); c=mix(c,or_,in_*vis*.9); c=mix(c,dk,dot_*vis); c=mix(c,cr*.95,smoothstep(-.3,-.8,up)*.8); float wr=ridged(P*vec3(30.,30.,60.),3); c*=.86+.22*wr; k.h+=.0018*wr+.0016*ring*vis; }
  else if(p.part==9){ c=mix(or_,cr,smoothstep(.6,.9,p.a)*.7); c*=.8+.3*vnoise(vec3(p.uv*160.,2.)); k.trans=.3; }
  else c=mix(cr,sand,.4+n1);
  k.col=c; }`

// ================================================================== sea pig
STAND.seapig = .285
const seapig = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .100], [.08, .150], [.3, .200], [.6, .205], [.88, .160], [1, .090]])
  tube(b, { path: t => [0, .030 * Math.sin(t * PI) + .02, .40 - t * .82], rad: t => [R(t) * .98, R(t) * .90], nt: q(110, 10), na: q(80, 9), rect: BR.body, part: PART.body, cap: [.16, .16], tb: u => u, disp: (t, a) => .004 * Math.sin(t * 22 + a * 9) + .003 * Math.sin(a * 31 + t * 11) })
  const Rl: [Pts, Pts] = [[[0, .062], [.4, .050], [1, .043]], [[0, .043], [.4, .038], [.8, .036], [1, .030]]]
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) { const z = .27 - i * .108, w = R((.40 - z) / .82), h: V3 = [s * w * .66, -.085, z], f: V3 = [s * (w * .66 + .115), -.285, z + .02 - i * .006]; leg(b, { hip: h, knee: [s * (w * .66 + .085), -.150, z + .012], foot: f, phase: (i * .22 + (s > 0 ? 0 : .5)) % 1, r: Rl, flat: 1, bow: .08, joints: [], soft: true, q, rect: [BR.a, BR.b], na: 18, nt: 22, up: [0, 1, 0] }) }
    ;[[.22, .30, .34, .25], [-.18, .34, -.22, .20]].forEach(([z, l, lean, x]) => { const root: V3 = [s * .070, .175, z]; const d = v3.norm([s * x, 1, lean]); tube(b, { path: t => v3.add(v3.mad(root, d, t * l), [0, -.02 * t * t, -.05 * t * t]), rad: t => { const k = .030 * Math.pow(1 - t, .55) + .008; return [k, k] }, nt: q(34, 5), na: q(18, 5), rect: BR.c, part: WPART.antenna, cap: [.02, .05], disp: (t, a) => .0025 * Math.sin(t * 60 + a * 6), vert: t => ({ flex: t, x: l, pivot: root, axis: d }) }) })
  }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, ring: V3 = [Math.cos(a) * .062, -.045 + Math.sin(a) * .034, .385], d = v3.norm([Math.cos(a) * .7, -.65 + Math.sin(a) * .3, .55]); tube(b, { path: t => v3.mad(ring, d, t * .125), rad: t => { const k = .016 * lerp(1, .7, t) + .016 * smooth(.65, .88, t); return [k, k] }, nt: q(14, 3), na: q(14, 4), rect: BR.d, part: WPART.antenna, cap: [.02, .16], disp: (t, u) => .006 * smooth(.6, .85, t) * Math.sin(u * PI * 10), vert: t => ({ flex: t * .5, x: .1, pivot: ring, axis: d }) }) }
  return b.build()
}
const seapigPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*5.+uSeed,4), n2=fbm(P*30.+uSeed,4); vec3 pk=srgb(0xF2B8B4), pl=srgb(0xFBE3DA), rs=srgb(0xD9797E), gut=srgb(0x7A4A44); vec3 c=mix(pl,pk,.45+n1); k.rough=.22+.06*n2; k.h=.0014*n2; k.trans=.55; k.irid=.06;
  if(p.part==0){ float g=smoothstep(.05,.0,abs(length(vec2(P.y+.02+.05*sin(P.z*9.),P.x*.4))-.05)); c=mix(c,gut,smoothstep(.25,-.45,p.n.y+n1*.4)*.35); float vein=smoothstep(.86,.98,1.-abs(gnoise(P*9.+3.))); c=mix(c,rs,vein*.35); c=mix(c,rs,smoothstep(.8,1.,abs(p.a-.5)*2.)*.4); }
  else if(p.part==9){ c=mix(c,rs,p.arc>.5?smoothstep(.7,1.,p.a)*.7:.1); float rg=sin(p.a*34.+p.b*3.); k.h+=.0010*rg; }
  else { c=mix(c,rs,smoothstep(.55,1.,p.a)*.55); k.h+=.001*sin(p.a*60.); }
  k.col=c; }`

// ================================================================== blue sea star
STAND.seastar = .046
const seastar = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), w = curve([[0, .100], [.12, .082], [.3, .074], [.7, .066], [.92, .050], [1, .030]])
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + (i === 2 ? .10 : i === 4 ? -.08 : 0), L = [.50, .49, .44, .50, .47][i], d: V3 = [Math.sin(a), 0, Math.cos(a)], bin: V3 = [d[2], 0, -d[0]], bend = [.05, -.06, .08, .03, -.05][i]
    tube(b, { path: t => v3.add(v3.mul(d, t * L), v3.add(v3.mul(bin, bend * t * t), [0, .010 * (1 - t) * (1 - t), 0])), rad: t => [w(t) * .62, w(t) * .58], up: [0, 1, 0], nt: q(90, 8), na: q(56, 8), rect: BR.body, part: 10, cap: [.001, .07], tb: u => u, ex: .92, disp: (t, u) => .0015 * Math.sin(t * 70 + u * 20) * Math.sin(u * 40) - .010 * Math.exp(-(((u - .75) / .035) ** 2)) * smooth(0, .06, t), vert: t => ({ flex: t, s: i * .2, axis: d }) }) }
  tube(b, { path: t => [0, lerp(-.028, .064, t), 0], rad: t => { const k = .098 * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), .42); return [k, k] }, up: [0, 0, 1], nt: q(24, 5), na: q(60, 9), rect: BR.a, part: PART.body, cap: [.02, .02] })
  return b.build()
}
const seastarPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*8.+uSeed,4), n2=fbm(P*50.+uSeed,3); vec3 bl=srgb(0x1F6FE0), dp=srgb(0x123C9C), lt=srgb(0x6FB4F4), cr=srgb(0xE8C8A0); vec3 w=worley(P*62.,.85); float bead=sqrt(sat(1.-w.x*w.x*2.6)); vec3 c=mix(dp,bl,.55+n1*.8); c=mix(c,lt,bead*bead*.35*step(.35,w.z)); c*=.80+.28*bead; k.h=.0017*bead+.0004*n2; k.rough=.45+.1*n2; float un=smoothstep(-.2,-.7,p.n.y); c=mix(c,cr,un*.7); if(p.part==10){ float gr=exp(-pow((p.b-.75)/.03,2.)); c=mix(c,srgb(0xF2D8A8),gr*.9); float tf=sin(p.a*260.); k.h+=.0012*tf*gr; c=mix(c,srgb(0xE07A5A),smoothstep(.985,1.,p.a)); } if(p.part==0){ float m=smoothstep(.022,.014,length(P.xz-vec2(.035,.02))); c=mix(c,lt,m*step(0.,p.n.y)); } k.col=c; }`

// ================================================================== long-spined urchin
STAND.urchin = .19
const urchin = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), N = Math.max(26, Math.round(230 * Math.sqrt(qq)))
  tube(b, { path: t => [0, lerp(-.115, .115, t), 0], rad: t => { const k = .150 * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), .46); return [k, k] }, up: [0, 0, 1], nt: q(50, 7), na: q(90, 10), rect: BR.body, part: PART.body, cap: [.01, .01], disp: (_, a) => .0022 * Math.cos(a * 2 * PI * 10) })
  for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, r0 = Math.sqrt(1 - y * y), a = i * 2.39996, n: V3 = [Math.cos(a) * r0, y, Math.sin(a) * r0]; if (y < -.93) continue; const root: V3 = [n[0] * .146, n[1] * .108, n[2] * .146], L = (y < -.2 ? .20 : lerp(.32, .40, Math.abs(Math.sin(i * 12.9)))) * (y < -.55 ? .55 : 1), d = v3.norm([n[0], n[1] + (y < -.2 ? .12 : .05), n[2]]); tube(b, { path: t => v3.mad(root, d, t * L), rad: t => { const k = .0046 * Math.pow(1 - t, .7) + .0004; return [k, k] }, nt: q(9, 2), na: q(6, 3), rect: BR.a, part: 9, cap: [.01, .01], vert: t => ({ flex: .35 + .65 * t, pivot: root, axis: v3.norm(v3.cross(d, [.3, .9, .2])) }) }) }
  spike(b, [0, .110, 0], [0, 1, 0], .030, .016, BR.b, q)
  return b.build()
}
const urchinPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*20.+uSeed,3); vec3 bk=srgb(0x14101C), vi=srgb(0x3A2458); vec3 c=mix(bk,vi,.3+n1*.6); k.rough=.35; if(p.part==9){ c=mix(bk,vi,smoothstep(.3,1.,p.a)*.6); float bn=step(.5,fract(p.a*7.)); c=mix(c,srgb(0xCFC4D8),bn*.0); k.h=.0002*sin(p.a*320.); } else if(p.part==0&&p.arc<1.){ float a=p.b*10.; float ln=abs(fract(a)-.5); vec2 q=vec2(fract(p.a*26.)-.5,(ln-.10)*3.); float d=smoothstep(.42,.2,length(q)); float top_=smoothstep(.35,.9,p.a); c=mix(c,srgb(0x2A7CFF),d*top_*.95); k.emis=.65*d*top_; vec3 w=worley(P*36.,.8); k.h+=.004*sqrt(sat(1.-w.x*w.x*3.)); float r=length(P.xz); c=mix(c,srgb(0xFF8A1E),smoothstep(.026,.021,abs(r-.030)-.004)*step(.09,P.y)); } else { c=mix(bk,srgb(0xE8E4F0),.12); k.emis=0.; } k.col=c; k.irid=.12; }`

// ================================================================== Spanish dancer
STAND.spanishdancer = .055
const dancer = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), W = curve([[0, .060], [.05, .125], [.18, .200], [.45, .245], [.72, .215], [.9, .135], [1, .040]]), core = curve([[0, .018], [.1, .048], [.35, .068], [.65, .064], [.9, .038], [1, .010]])
  const NS = q(170, 14), NX = q(74, 9)
  for (const sd of [1, -1]) b.grid(NS, NX, (u, v) => { const x0 = v * 2 - 1, ax = Math.abs(x0), s = u, e = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .07)) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .95) / .05) ** 2)), w = W(s) * e, fx = smooth(.42, 1, ax), body = core(s) * Math.sqrt(Math.max(0, 1 - Math.min(1, ax / .62) ** 2)) * e
    const ruf = fx * fx * (.030 * Math.sin(s * 34 + (x0 > 0 ? 0 : 1.3)) + .014 * Math.sin(s * 71 + x0 * 3)) * e, th = .0042 * (1 - fx * .7) * Math.sqrt(Math.max(0, 1 - ax ** 14)); return { p: [x0 * w, (sd > 0 ? body * .95 + th : -body * .42 - th) + ruf - .010 * fx, .5 - s], uv: ruv(sd > 0 ? BR.body : [0, .01, .99, .25], u, v), part: PART.pectoral, flex: fx, s, pt: [s, x0, fx, sd] } }, { flip: sd > 0 })
  // rhinophores and the great branching gills
  for (const s of [1, -1]) { const root: V3 = [s * .048, .036, .415], d = v3.norm([s * .25, 1, .15]); tube(b, { path: t => v3.mad(root, d, t * .075), rad: t => { const k = t < .3 ? .0085 : .0165 * Math.pow(Math.sin(PI * lerp(.30, .97, (t - .3) / .7)), .7); return [k * .8, k] }, up: [0, 0, 1], nt: q(40, 5), na: q(18, 5), rect: BR.a, part: 9, cap: [.02, .05], disp: t => .0012 * Math.sin(t * 95) * smooth(.3, .4, t), vert: t => ({ flex: t * .7, pivot: root, axis: [1, 0, 0] }) }) }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + .2, c: V3 = [Math.cos(a) * .040, .052, -.235 + Math.sin(a) * .034], out = v3.norm([Math.cos(a) * .95, .75, Math.sin(a) * .95]), tn: V3 = [-Math.sin(a), 0, Math.cos(a)]
    const stem = (t: number): V3 => v3.add(v3.mad(c, out, t * .135), [0, .030 * Math.sin(t * PI * .7), 0]); tube(b, { path: stem, rad: t => { const k = .0062 * (1 - t * .85); return [k, k] }, nt: q(18, 4), na: q(8, 4), rect: BR.b, part: 9, cap: [.01, .02], vert: t => ({ flex: t, pivot: c, axis: tn }) })
    for (const side of [1, -1]) for (let j = 1; j < 8; j++) { const t0 = j / 8.2, p0 = stem(t0), l = .054 * Math.sin(PI * Math.min(1, t0 * .85 + .15)), d2 = v3.norm(v3.add(v3.mul(tn, side), v3.add(v3.mul(out, .55), [0, .30, 0]))); finSheet(b, { part: 9, rect: BR.d, nt: q(6, 2), nr: q(8, 2), pivot: c, axis: tn, P: (t, r) => v3.add(v3.mad(p0, d2, r * l), v3.add(v3.mul(out, (t - .5) * .026 * Math.sin(PI * Math.min(1, r * .8 + .2))), [0, .008 * Math.sin(r * 9 + j), 0])), thick: () => .0007, flexMul: t0 }) } }
  return b.build()
}
const dancerPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*12.+uSeed,4), n2=fbm(P*60.+uSeed,4); vec3 rd=srgb(0xD3122A), cr=srgb(0xFF4A3A), wh=srgb(0xFFE9E0), pk=srgb(0xFF8E86); vec3 c; k.rough=.24+.08*n2; k.h=.0006*n2;
  if(p.part==5){ float ax=abs(p.b); c=mix(rd,cr,smoothstep(-.1,.35,n1)*.8); vec3 w=worley(vec3(P.x,P.z,1.)*34.,.95); c=mix(c,pk,smoothstep(.5,.1,w.x)*.35); float v=smoothstep(.80,.96,1.-abs(gnoise(vec3(P.xz*11.,3.)))); c=mix(c,rd*.6,v*.5*(1.-p.arc)); float ed=smoothstep(.86,.93,ax+n2*.03); c=mix(c,wh,ed*.92*step(ax,.975)+.0); c=mix(c,cr,smoothstep(.972,.985,ax)); c=mix(c,wh,smoothstep(.34,.18,w.x)*step(.72,w.z)*.55*smoothstep(.95,.5,ax)); if(p.side<0.) c=mix(c,mix(pk,cr,.4+n1),.65); k.trans=mix(.10,.62,p.arc); k.h+=.0012*sqrt(sat(1.-w.x*w.x*2.4)); }
  else { c=mix(cr,rd,.3+n1); if(p.uv.x>.49&&p.uv.y<.26){ float br_=smoothstep(.10,.03,abs(p.a-.5)*(.4+p.b))+smoothstep(.75,.95,abs(sin(p.b*26.+abs(p.a-.5)*16.))); c=mix(cr,wh,.25+.35*p.b); k.a=sat(br_)*step(abs(p.a-.5),.49); k.trans=.6; } else k.h+=.001*sin(p.a*190.); }
  k.col=c; }`

// ================================================================== sea bunny
STAND.seabunny = .035
const bunny = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), r = rng(11), W = curve([[0, .120], [.06, .205], [.22, .285], [.5, .315], [.78, .270], [.94, .170], [1, .080]]), H = curve([[0, .070], [.08, .150], [.28, .225], [.55, .240], [.82, .185], [1, .060]])
  const cap = (u: number) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .13)) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .85) / .15) ** 2))
  const top = (u: number, x: number): V3 => { const e = cap(u), ax = Math.min(1, Math.abs(x)); return [x * W(u) * e, H(u) * e * Math.pow(Math.max(0, 1 - ax ** 2.3), .62) - .030, .5 - u] }
  const NS = q(110, 12), NX = q(90, 10)
  // the furry back, a rippling skirt, and the smooth foot under it
  b.grid(NS, NX, (u, v) => { const x = v * 2 - 1, ax = Math.abs(x), P = top(u, x), fx = smooth(.72, 1, ax); P[1] += fx * .010 * Math.sin(u * 40 + (x > 0 ? 0 : 1.7)); return { p: P, uv: ruv(BR.body, u, v), part: fx > .02 ? PART.pectoral : PART.body, flex: fx * .6, s: u, pt: [u, x, fx, 1] } }, { flip: true })
  b.grid(NS, NX, (u, v) => { const x = v * 2 - 1, ax = Math.abs(x), P = top(u, x), fx = smooth(.72, 1, ax); return { p: [P[0], -.030 - .010 * (1 - ax ** 6) + fx * .010 * Math.sin(u * 40 + (x > 0 ? 0 : 1.7)), P[2]], uv: ruv(BR.c, u, v), part: fx > .02 ? PART.pectoral : PART.body, flex: fx * .6, s: u, pt: [u, x, fx, -1] } })
  const nrm = (u: number, x: number): V3 => { const e = .012, a = top(Math.max(.01, u - e), x), c = top(Math.min(.99, u + e), x), d = top(u, Math.max(-.99, x - e)), f = top(u, Math.min(.99, x + e)); const n = v3.norm(v3.cross(v3.sub(c, a), v3.sub(f, d))); return n[1] < 0 ? v3.mul(n, -1) : n }
  // fur: hundreds of tiny stiff rods, a few of them long and black
  const N = Math.round(1500 * Math.min(1, qq * 1.05))
  for (let i = 0; i < N; i++) { const u = lerp(.035, .965, (i + .5) / N), x = ((i * .61803) % 1 * 2 - 1) * .95, dark = i % 23 === 0, n = v3.norm(v3.add(nrm(u, x), [r.range(-.22, .22), r.range(0, .15), r.range(-.22, .22)])), root = top(u, x), L = dark ? .042 : r.range(.020, .031), k0 = dark ? .0066 : .0046; if (Math.hypot(root[0], root[2] + .255) < .055) continue
    tube(b, { path: t => v3.mad(root, n, t * L - .003), rad: t => { const k = k0 * (1 - .55 * t); return [k, k] }, nt: 3, na: qq > .5 ? 5 : 3, rect: dark ? BR.b : BR.a, part: PART.body, cap: [.01, .12], seg: dark ? 1 : 0, vert: () => ({ s: u }) }) }
  // the ears are scent organs, broad and fuzzy
  for (const s of [1, -1]) { const root: V3 = [s * .088, .150, .300], d = v3.norm([s * .30, 1, .10]), L = .235, sd: V3 = v3.norm([1, -s * .3, 0]), prof = curve([[0, .020], [.18, .024], [.45, .046], [.72, .043], [.92, .024], [1, .010]]), ax = (t: number): V3 => v3.add(v3.mad(root, d, t * L), [s * .020 * t * t, 0, -.030 * t * t])
    tube(b, { path: ax, rad: t => [prof(t) * 1.05, prof(t) * .62], up: [0, 0, 1], nt: q(44, 6), na: q(26, 6), rect: [.5, .01, .615, .25], part: 9, cap: [.02, .05], disp: (t, a) => .0022 * Math.sin(t * 74 + Math.sin(a * 2 * PI) * 1.2) * smooth(.15, .3, t), vert: t => ({ flex: t * .8, pivot: root, axis: [1, 0, 0] }) })
    const M = Math.round(170 * Math.min(1, qq * 1.05)); for (let i = 0; i < M; i++) { const t = lerp(.16, .97, (i + .5) / M), a = i * 2.39996, w = prof(t), c = ax(t), out: V3 = v3.norm([Math.cos(a), .45, Math.sin(a) * .9]), p0: V3 = v3.add(c, [Math.cos(a) * w * .98, 0, Math.sin(a) * w * .58]); tube(b, { path: k => v3.mad(p0, out, k * .017), rad: k => { const e = .0036 * (1 - .6 * k); return [e, e] }, nt: 2, na: qq > .5 ? 4 : 3, rect: [.63, lerp(.012, .235, t), .74, lerp(.012, .235, t) + .012], part: 9, cap: [.01, .12], seg: 3, vert: () => ({ flex: t * .8, pivot: root, axis: [1, 0, 0], pt: [t, a / (2 * PI) % 1, 1, 1] }) }) } void sd }
  // the fluffy tail is its gills
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + .2, c: V3 = [Math.cos(a) * .026, .165, -.255 + Math.sin(a) * .024], out = v3.norm([Math.cos(a) * .85, 1, Math.sin(a) * .85 - .15]), tn: V3 = [-Math.sin(a), 0, Math.cos(a)], stem = (t: number): V3 => v3.add(v3.mad(c, out, t * .098), [Math.cos(a) * .020 * t * t, 0, Math.sin(a) * .020 * t * t])
    tube(b, { path: stem, rad: t => { const k = .0085 * (1 - t * .7); return [k, k] }, nt: q(12, 3), na: q(8, 4), rect: BR.b, part: 9, cap: [.01, .06], seg: 2, vert: t => ({ flex: t * .7, pivot: c, axis: tn }) })
    for (const sd of [1, -1]) for (let j = 1; j < 9; j++) { const t0 = j / 9, p0 = stem(t0), l = .034 * Math.sin(PI * Math.min(1, t0 * .8 + .18)), d2 = v3.norm(v3.add(v3.mul(tn, sd), v3.add(v3.mul(out, .6), [0, .15, 0]))); tube(b, { path: k => v3.mad(p0, d2, k * l), rad: k => { const e = .0048 * (1 - .6 * k); return [e, e] }, nt: 3, na: q(6, 3), rect: BR.b, part: 9, cap: [.01, .10], seg: 2, vert: () => ({ flex: t0 * .7, pivot: c, axis: tn, pt: [t0, .5, 2, 1] }) }) } }
  return b.build()
}
const bunnyPaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*9.+uSeed,4), n2=fbm(P*52.+uSeed,4); vec3 wh=srgb(0xFBF7EE), cr=srgb(0xF0DFC0), bk=srgb(0x1E1614), br=srgb(0x6A4A34), pk=srgb(0xF6D3C4); vec3 c=mix(wh,cr,smoothstep(.0,.5,n1+.1)*.5); k.rough=.66; k.trans=.42; k.h=.0012*n2;
  vec2 q=p.uv; bool isB=q.x>.495&&q.y>.255&&q.y<.495, isA=q.x<.495&&q.y>.255&&q.y<.495, isD=q.x>.495&&q.y<.255;
  if(isA){ c=mix(c,wh,smoothstep(.2,.9,p.a)); }
  else if(isB){ if(p.part==9){ c=mix(wh,bk,smoothstep(.62,.95,p.a)*.85); } else { c=mix(br,bk,smoothstep(.15,.5,p.a)); k.trans=.05; k.rough=.4; } }
  else if(isD){ c=mix(wh,pk,smoothstep(.5,.1,abs(p.a-.45))*.18); float tip=smoothstep(.40,.62,p.a+n2*.14); c=mix(c,bk,tip*.94); float rg=sin(p.a*74.); k.h+=.0010*rg; c*=.94+.06*rg; k.trans=mix(.45,.05,tip); }
  else { vec3 w=worley(P*46.,.9); float tuft=sqrt(sat(1.-w.x*w.x*2.3)); c*=.80+.24*tuft; k.h+=.0040*tuft; if(p.side<0.){ c=mix(cr,pk,.35); k.h=.0004*n2; } }
  k.col=c; }`

// ================================================================== giant barrel sponge
STAND.sponge = .02
const sponge = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = curve([[0, .165], [.10, .230], [.35, .330], [.65, .372], [.88, .345], [1, .300]]), n = 21
  const rid = (a: number, t: number) => { const u = a * n + .35 * Math.sin(t * 7 + a * 9), f = Math.pow(Math.abs(Math.sin(u * PI)), .6); return .046 * f * (.7 + .5 * Math.sin(t * 13 + Math.floor(u) * 2.4)) + .020 * Math.sin(t * 24 + a * 34) * f }
  b.grid(q(120, 10), q(260, 22), (u, a0) => { const a = a0 % 1; const t = u, th = a * 2 * PI, r = (R(t) + rid(a, t)) * (1 + .05 * Math.sin(th * 2 + 1)); return { p: [Math.cos(th) * r, t * .86 * (1 + .05 * Math.sin(th + 2) * t), -Math.sin(th) * r], uv: ruv(BR.body, a0, t), part: PART.body, flex: 0, pt: [t, a, 0, 1] } }, { flip: true })
  b.grid(q(46, 6), q(160, 18), (u, a0) => { const a = a0 % 1; const th = a * 2 * PI, k = smooth(0, .20, u), r0 = (R(1) + rid(a, 1)) * (1 + .05 * Math.sin(th * 2 + 1)), r = lerp(r0, lerp(.235, .085, Math.pow(u, 1.4)), k), y = .86 * (1 + .05 * Math.sin(th + 2)) + .018 * Math.sin(Math.min(1, u / .16) * PI) - Math.pow(Math.max(0, u - .06), 1.05) * .60; return { p: [Math.cos(th) * r, y, -Math.sin(th) * r], uv: ruv(BR.a, a0, u), part: PART.body, pt: [u, a, 1, 1] } }, { flip: true })
  return b.build()
}
const spongePaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*4.+uSeed,5), n2=fbm(P*26.+uSeed,5); vec3 rs=srgb(0xA8604A), br=srgb(0x7A4430), pk=srgb(0xD49A86), cr=srgb(0xE8CDB4); vec3 c=mix(br,rs,.45+n1*.9); vec3 w=worley(P*44.,.95); float por=smoothstep(.34,.12,w.x); c=mix(c,pk,smoothstep(-.05,.3,n2)*.5); c*=1.-.55*por*step(.3,w.z); k.h=-.0050*por*step(.3,w.z)+.0050*n2; k.rough=.86; k.trans=.10; if(p.arc<.5){ c=mix(c,cr,smoothstep(.82,1.,p.a)*.55); c=mix(br*.55,c,smoothstep(.0,.18,p.a)); vec3 zo=worley(P*15.,.9); float z=smoothstep(.16,.10,zo.x)*step(.80,zo.z); c=mix(c,srgb(0xF2B84A),z*.9); k.h+=.004*z; } else { c=mix(mix(pk,cr,.4),br*.25,smoothstep(.12,.75,p.a)); k.ao=1.-.85*smoothstep(.1,.7,p.a); float ch=ridged(P*vec3(12.,30.,12.),3); c*=.7+.4*ch; } k.col=c; }`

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
  if(p.part==0){ if(p.arc>.5&&p.arc<2.5){ vec2 q=vec2(p.a*26.,abs(p.b-.5)*22.); float v=smoothstep(.70,.95,1.-abs(gnoise(vec3(q*vec2(.35,1.),2.)))); c=mix(c,srgb(0x5A3E52),v*.6); float pl=sin(p.b*104.+n1*9.+gnoise(vec3(q*.3,5.))*3.); k.h+=.00016*pl; c*=.90+.10*pl; k.trans=.45; if(p.arc>1.5){ c=mix(srgb(0x4A2A3A),c,.35); } } if(p.arc>2.5){ float ln=exp(-pow((abs(fract(p.b+.0)-.5)-.0)/.02,2.)); float t=p.a; float tail=smoothstep(.965,.985,t); c=mix(c,srgb(0xFF5A6E),tail); k.emis=max(k.emis,tail*3.); vec2 d=vec2(t*90.,(p.b-.5)*24.); float sp=smoothstep(.28,.12,length(vec2(fract(d.x)-.5,d.y+0.)))*smoothstep(.05,.15,t); c=mix(c,srgb(0x70D8FF),sp*.8); k.emis=max(k.emis,sp*1.4); } }
  else { float ry=finRays(p.a,p.b,70.,.6).x; c=mix(c,srgb(0x4A3A50),.4); k.a=mix(1.,.5,p.b*(1.-ry)); k.trans=.5; c=mix(c,srgb(0x8AC8E8),smoothstep(.85,1.,p.b)*.4); }
  k.col=c; }`

const W1 = (a: number, b: number, c: number, d: number): [number, number, number, number] => [a, b, c, d]
export const BENTHIC: Species[] = [
  { id: 'seacucumber', name: 'Leopard sea cucumber', latin: 'Bohadschia argus', size: .38, rig: 'soft', mesh: cucumber, paint: cucumberPaint, tex: [1, 1], look: { wave: W1(.055, 12, 0, 0), fins: [.30, .22, 0, 0], detail: [1, 1, 0, 1], sheen: .16 } },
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
