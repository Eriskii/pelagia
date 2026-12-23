import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from './builder'
import { curve, lerp, sat, smooth } from '../../core/math'
import type { Pts } from './teleost'

const PI = Math.PI
/** A shark fin given by its leading and trailing edge as it rises from the body. */
export interface Foil { s: number; len: number; le: Pts; te: Pts; th?: number; phi?: number; out?: V3; droop?: number }
export interface SharkSpec {
  top: Pts; bot: Pts; wid: Pts; end: number
  hammer?: { w: number; z: number; th: number }
  gills: { s0: number; s1: number; n: number; a0: number; a1: number }
  eye: { s: number; a: number; r: number }
  mouth: { s: number; w: number; len: number }         // underslung crescent
  dorsal: Foil; dorsal2?: Foil; anal?: Foil; pec: Foil; pel?: Foil
  tail: { y: Pts; le: Pts; te: Pts; c: number }
}
export const SR = {
  body: [0, .42, 1, 1] as Rect, caudal: [0, .21, .30, .41] as Rect, pecTop: [.31, .21, .52, .41] as Rect, pecBot: [.53, .21, .74, .41] as Rect, dorsal: [.75, .21, .99, .41] as Rect,
  dorsal2: [0, .01, .14, .20] as Rect, anal: [.15, .01, .29, .20] as Rect, pelvic: [.30, .01, .46, .20] as Rect, eye: [.48, .02, .64, .18] as Rect, hammerT: [.66, .105, .99, .20] as Rect, hammerB: [.66, .005, .99, .10] as Rect,
}
export function sharkMesh(sp: SharkSpec, q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q), T = curve(sp.top), B = curve(sp.bot), Wd = curve(sp.wid), n = (k: number, lo: number) => Math.max(lo, Math.round(k * q2))
  const cap = .045, C = (s: number) => (s >= cap ? 1 : Math.sqrt(Math.max(0, 1 - (1 - s / cap) ** 2)))
  const loft = (s: number, phi: number): V3 => { const sn = Math.sin(phi), cs = Math.cos(phi), c = C(s); return [-Math.sign(sn) * Math.pow(Math.abs(sn), .94) * Wd(s) * c, (cs >= 0 ? cs * T(s) : cs * B(s)) * c, .5 - s] }
  const norm = (s: number, phi: number) => { const e = 1.5e-3, s0 = Math.max(s, .004); return v3.norm(v3.cross(v3.sub(loft(s0 + e, phi), loft(s0 - e, phi)), v3.sub(loft(s0, phi + e * 3), loft(s0, phi - e * 3)))) }
  const relief = (s: number, phi: number) => {
    const a = Math.abs(phi) * 180 / PI; let d = 0
    const G = sp.gills, ga = smooth(G.a0, G.a0 + 10, a) * (1 - smooth(G.a1 - 10, G.a1, a))
    if (ga > 0) for (let i = 0; i < G.n; i++) { const c = lerp(G.s0, G.s1, i / (G.n - 1)) + .005 * Math.cos((a - 90) / 35), x = (s - c) / .0021; d += ga * (-.0048 * Math.exp(-x * x) + .0014 * Math.exp(-(((s - c + .0045) / .0032) ** 2))) }
    const e = Math.hypot((s - sp.eye.s) / .0145, (a - sp.eye.a) / 13); if (!sp.hammer) d += .0014 * Math.exp(-((e - 1.1) ** 2) * 8)
    // mouth: a crescent carved underneath
    const u = (180 - a) / 180 * PI * Wd(s) * C(s), mz = sp.mouth.s + sp.mouth.len * (u / sp.mouth.w) ** 2, mk = 1 - smooth(sp.mouth.w * .85, sp.mouth.w * 1.05, u)
    if (a > 90) d += mk * (-.0065 * Math.exp(-(((s - mz) / .0028) ** 2)) + .0016 * Math.exp(-(((s - mz - .0062) / .0035) ** 2)))
    return d
  }
  const surf = (s: number, phi: number) => v3.mad(loft(s, phi), norm(s, phi), relief(s, phi))
  const sAt: number[] = [], span = (a: number, z: number, c: number, lo: number) => { const m = n(c, lo); for (let i = 0; i < m; i++) sAt.push(a + (z - a) * i / m) }
  span(0, .03, 9, 2); span(.03, sp.gills.s0 - .012, 26, 2); span(sp.gills.s0 - .012, sp.gills.s1 + .010, 30, 1); span(sp.gills.s1 + .010, sp.end, 48, 4); sAt.push(sp.end)
  const NA = n(56, 5) * 2
  b.grid(sAt.length - 1, NA, (_u, v, i) => { const s = sAt[i], phi = (v - .5) * 2 * PI, p = surf(s, phi), a = Math.abs(phi) / PI; return { p, uv: ruv(SR.body, s / sp.end, v), part: PART.body, pt: [s, a, a * (T(s) + B(s)) * 1.3, phi < 0 ? 1 : -1] } })
  const foil = (o: Foil, part: number, rect: Rect, rect2: Rect | undefined, root: V3, out: V3, back: V3, nt: number, nr: number, rootN: (t: number, s: number) => V3, paired = false) => {
    const le = curve(o.le), te = curve(o.te), nn = v3.cross(out, back), f = b.count, fi = b.idx.length
    finSheet(b, {
      part, rect, sideUV: rect2, nt: n(nt, 4), nr: n(nr, 4), pivot: root, axis: back, rBias: .9, rootBlend: .2, rootNormal: rootN,
      P: (t, r) => { const rr = r * 1.10 - .10, c = lerp(le(rr), te(rr), t); return v3.add(v3.add(root, v3.mul(out, rr * o.len)), v3.add(v3.mul(back, c), v3.mul(nn, (o.droop ?? 0) * rr * rr))) },
      thick: (t, r) => { const rr = r * 1.10 - .10, c = te(rr) - le(rr); return Math.max(c * (o.th ?? .10) * (Math.sqrt(t) * (1 - t) * 1.6 + .06) * (1 + 1.4 * Math.exp(-Math.max(rr, 0) * 12)), .0003) },
    })
    if (paired) b.mirror(f, fi)
  }
  const up = (o: Foil, part: number, rect: Rect, d: 1 | -1) => foil(o, part, rect, undefined, [0, d > 0 ? T(o.s + .02) * .93 : -B(o.s + .02) * .90, .5 - o.s], [0, d, 0], [0, 0, -1], 24, 24, (_t, s) => v3.norm([s * d * .6, d * .8, 0]))
  up(sp.dorsal, PART.dorsal, SR.dorsal, 1); if (sp.dorsal2) up(sp.dorsal2, PART.dorsal2, SR.dorsal2, 1); if (sp.anal) up(sp.anal, PART.anal, SR.anal, -1)
  const pair = (o: Foil, part: number, r1: Rect, r2?: Rect) => { const ph = (o.phi ?? 118) / 180 * PI, c = v3.add(surf(o.s + .03, ph), [.004, .002, .03]), out = v3.norm(o.out ?? [-.88, -.32, -.2]), bk: V3 = [0, -.04, -1]; foil(o, part, r1, r2, c, out, v3.norm(v3.sub(bk, v3.mul(out, v3.dot(bk, out)))), 28, 32, (_t, s) => v3.norm([-.7, s > 0 ? .5 : -.7, 0]), true) }
  pair(sp.pec, PART.pectoral, SR.pecTop, SR.pecBot); if (sp.pel) pair(sp.pel, PART.pelvic, SR.pelvic)
  { const y = curve(sp.tail.y), le = curve(sp.tail.le), te = curve(sp.tail.te)
    finSheet(b, { part: PART.caudal, rect: SR.caudal, nt: n(26, 4), nr: n(54, 7), P: (t, r) => [0, y(r), .5 - lerp(le(r), te(r), t)], thick: (t, r) => { const c = te(r) - le(r); return Math.max(c * .05 * Math.sqrt(t) * (1 - t) * 2 + .009 * Math.exp(-(((r - sp.tail.c) / .08) ** 2)) * (1 - smooth(0, .8, t)), .0003) } }) }
  const H = sp.hammer
  if (H) { // cephalofoil: a wing-shaped head with eyes at the tips
    const NX = n(46, 8), NC = n(22, 4)
    for (const side of [1, -1]) b.grid(NX, NC, (u, v) => {
      const x = (u * 2 - 1), ax = Math.abs(x), front = H.z + .010 - .034 * ax ** 2.2 + .0075 * Math.cos(ax * PI * 3.1) * (1 - .75 * ax), chord = lerp(.092, .040, smooth(0, .55, ax)) * Math.pow(Math.max(1 - ax ** 8, 0), .5) + .0006
      const c = 1 - (1 - v) ** 1.0, z = front - chord * c, th = H.th * Math.sqrt(Math.max(4 * c * (1 - c), 0)) ** .9 * lerp(1.25, .82, smooth(0, .5, ax)) * Math.pow(Math.max(1 - ax ** 6, 0), .5)
      return { p: [x * H.w, .002 + side * th - .006 * ax * ax, z], uv: ruv(side > 0 ? SR.hammerT : SR.hammerB, u, v), part: PART.extra, s: .02, pt: [ax, v, 0, side] }
    }, { flip: side < 0 })
    for (const sd of [1, -1]) eye(b, { center: [-sd * H.w * .962, -.004, H.z - .040], normal: [-sd, .04, .12], radius: sp.eye.r, bulge: .7, rect: SR.eye, seg: n(24, 6), s: .02 })
  } else for (const sd of [1, -1]) { const ph = sd * sp.eye.a / 180 * PI, nn = norm(sp.eye.s, ph); eye(b, { center: v3.mad(surf(sp.eye.s, ph), nn, -.0010), normal: v3.norm([nn[0], nn[1] * .5, nn[2] + .1]), radius: sp.eye.r, bulge: .5, rect: SR.eye, seg: n(24, 6), s: sp.eye.s }) }
  return b.build()
}
const f = (x: number) => (x < 0 ? `(${x.toFixed(5)})` : x.toFixed(5))
export const sharkPaint = (sp: SharkSpec, col: { back: string; flank: string; belly: string; line: number; tip?: string; tipAmt?: string; extra?: string; iris: string }) => /* glsl */ `
void paint(Pt p, inout Sk k){
  vec3 back=${col.back}, flank=${col.flank}, belly=${col.belly}; vec3 P=p.p; float sd=uSeed*3.1; float n1=fbm(P*18.+sd,4), n2=fbm(P*80.+sd,4), n3=vnoise(P*640.);
  k.h=.00005*n3+.00012*n2; k.rough=.42+.08*n2; float a=p.b*180., s=p.a; float tip=0.; vec3 tc=${col.tip ?? 'vec3(.012)'};
  if(p.part==7){ float r=length(vec2(p.a,p.b)); float an=atan(p.b,p.a); vec3 ir=${col.iris}*(.20+.56*vnoise(vec2(an*17.,r*7.)))*mix(.30,1.,smoothstep(.75,-.35,p.b)); float pu=length(vec2(p.a*1.75,p.b*.92)); k.col=mix(vec3(.002),ir,smoothstep(.52,.62,pu)); k.col=mix(k.col,vec3(.018,.018,.020),smoothstep(.70,.90,r)); k.rough=.05; k.h=0.; k.metal=.35*smoothstep(.6,.7,pu)*(1.-smoothstep(.7,.85,r)); k.ao=1.-.5*smoothstep(.85,1.1,r); return; }
  ${sp.hammer ? /* glsl */ `if(p.part==9){ vec3 c=p.side>0.?mix(flank,back,.55+n1*.8)*(.92+.3*n2):belly*(.93+.16*n1); float ng=exp(-pow((p.b-.055)/.030,2.))*smoothstep(.60,.70,p.a)*(1.-smoothstep(.86,.92,p.a)); c*=1.-.75*ng; k.ao*=1.-.4*ng; // long nostril groove
    float ln=smoothstep(.35,.0,abs(p.b-.06)); c=mix(c,flank,ln*.4); if(p.side<0.){ vec3 h=worley(P.xz*330.,.9); float po=smoothstep(.26,.10,h.x)*step(.40,h.z)*smoothstep(-.1,.25,n1+.12); c=mix(c,vec3(.09),po*.45); } k.col=c; return; }` : ''}
  if(p.part==0){
    float cl=fbm(P*vec3(9.,9.,5.)+sd+7.,4), w=${f(col.line)}+9.*cl+4.*n1; float bl=smoothstep(w-5.,w+7.,a); vec3 c=mix(back,flank,smoothstep(20.,95.,a)*.75+n1*.35); 
    c*=.90+.42*cl+.16*n2; c*=1.-.17*smoothstep(.16,.30,n2)*smoothstep(110.,60.,a); // dusky clouds and freckles
    c=mix(c,flank*1.35,smoothstep(.09,.0,abs(cl+.06))*.13*smoothstep(35.,85.,a));
    vec2 sq=rot2(.35*p.side+.5)*vec2(s*26.,a*1.9); float scr=smoothstep(.955,.988,vnoise(vec3(sq,sd+p.side*3.)))*smoothstep(-.12,.14,cl); c=mix(c,flank*2.1,scr*.55); k.h-=.0002*scr;
    ${col.extra ?? ''}
    c=mix(c,belly*(.94+.12*n1),bl); float ga=smoothstep(${f(sp.gills.a0)},${f(sp.gills.a0 + 10)},a)*(1.-smoothstep(${f(sp.gills.a1 - 10)},${f(sp.gills.a1)},a)); float g=0.; for(int i=0;i<${sp.gills.n};i++){ float gx=s-(mix(${f(sp.gills.s0)},${f(sp.gills.s1)},float(i)/${f(sp.gills.n - 1)})+.005*cos((a-90.)/35.)); g+=exp(-gx*gx/(.0017*.0017)); } c*=1.-.78*sat(g*ga); k.ao*=1.-.5*sat(g*ga);
    vec2 nq=vec2((s-.024)/.0052,(a-116.)/6.); float no=sat(1.4-length(nq*vec2(1.,1.+.6*nq.x))); ${sp.hammer ? '' : 'c=mix(c,vec3(.03,.025,.025),smoothstep(.25,.95,no)*.75); k.ao*=1.-.5*no;'} // nostril
    float er=length(vec2((s-${f(sp.eye.s)})/.0125,(a-${f(sp.eye.a)})/11.)); ${sp.hammer ? '' : 'c*=mix(.40,1.,smoothstep(.70,1.35,er)); k.h+=.0004*exp(-pow((er-1.35)/.22,2.));'}
    float u=(180.-a)/180.*PI*${f(curve(sp.wid)(sp.mouth.s + .02))}; float mz=${f(sp.mouth.s)}+${f(sp.mouth.len)}*pow(u/${f(sp.mouth.w)},2.); float m=exp(-pow((s-mz)/.0026,2.))*(1.-smoothstep(${f(sp.mouth.w * .85)},${f(sp.mouth.w * 1.05)},u))*step(90.,a); c=mix(c,vec3(.05,.02,.02),m*.9); k.ao*=1.-.6*m;
    float ll=exp(-pow((a-72.)/1.0,2.))*smoothstep(.25,.3,s); c*=1.-.10*ll; vec2 po=vec2(s*150.,a*.55); float dots=smoothstep(.22,.1,length(fract(po)-.5))*step(.72,hash12(floor(po)))*smoothstep(.12,.05,s); c*=1.-.55*dots; k.col=c; return;
  }
  bool under=(p.part==5||p.part==6)&&p.side<0.; vec3 c=mix(back,flank,.35+n1*.6); if(under) c=belly*(.95+.1*n1); if(p.part==6||p.part==3) c=mix(c,belly,.45); float t=p.a, r=p.b; tip=${col.tipAmt ?? '0.'}; if(p.part==4) c=mix(c,flank*1.15,smoothstep(.35,.1,r)*.5); c=mix(c,tc,sat(tip)); c*=.90+.45*n1+.12*n2; c=mix(c,back*.7,smoothstep(.8,1.,t)*.4); k.col=c; k.trans=.08*smoothstep(.6,1.,t);
}`
