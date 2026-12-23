import type { Species } from '../registry'
import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { sharkMesh, sharkPaint, type SharkSpec } from '../kit/shark'
import { def, fork } from './reef'
import { curve, lerp, sat, smooth } from '../../core/math'

const PI = Math.PI
// ------------------------------------------------------------------ sharks
const hammer: SharkSpec = {
  end: .80, top: [[0, .012], [.04, .022], [.10, .038], [.18, .056], [.28, .071], [.38, .069], [.5, .054], [.62, .034], [.74, .018], [.80, .013]], bot: [[0, .012], [.04, .020], [.10, .034], [.18, .050], [.28, .062], [.38, .060], [.5, .046], [.62, .029], [.74, .016], [.80, .012]], wid: [[0, .030], [.04, .036], [.10, .044], [.18, .054], [.28, .060], [.38, .056], [.5, .042], [.62, .026], [.74, .014], [.80, .009]],
  hammer: { w: .135, z: .492, th: .0125 }, gills: { s0: .185, s1: .245, n: 5, a0: 62, a1: 122 }, eye: { s: .03, a: 90, r: .0072 }, mouth: { s: .070, w: .026, len: .030 },
  dorsal: { s: .275, len: .150, th: .09, le: [[-.1, -.008], [0, 0], [.4, .034], [.75, .066], [.92, .088], [1, .106]], te: [[-.1, .098], [0, .100], [.06, .102], [.14, .086], [.4, .078], [.7, .090], [.92, .106], [1, .112]] },
  dorsal2: { s: .635, len: .030, le: [[-.1, -.003], [0, 0], [.6, .018], [1, .030]], te: [[-.1, .034], [0, .036], [.15, .044], [.35, .032], [1, .034]] }, anal: { s: .625, len: .036, le: [[-.1, -.003], [0, 0], [.6, .022], [1, .038]], te: [[-.1, .040], [0, .042], [.15, .050], [.35, .036], [1, .042]] },
  pec: { s: .235, len: .135, phi: 120, out: [-.86, -.42, -.18], droop: .012, le: [[-.1, -.003], [0, 0], [.35, .020], [.7, .050], [.9, .074], [1, .092]], te: [[-.1, .066], [0, .064], [.12, .058], [.4, .060], [.75, .076], [.93, .090], [1, .095]] },
  pel: { s: .505, len: .050, phi: 145, out: [-.55, -.75, -.2], le: [[-.1, -.002], [0, 0], [1, .032]], te: [[-.1, .044], [0, .044], [.3, .036], [1, .036]] },
  tail: { c: .40, y: [[0, -.082], [.15, -.060], [.32, -.020], [.42, .000], [.52, .020], [.7, .078], [.88, .142], [1, .188]], le: [[0, .872], [.15, .846], [.32, .802], [.42, .770], [.52, .782], [.7, .845], [.88, .922], [1, .985]], te: [[0, .878], [.12, .872], [.26, .846], [.38, .832], [.5, .840], [.7, .884], [.88, .948], [.96, .982], [1, .992]] },
}
const reefshark: SharkSpec = {
  end: .81, top: [[0, .010], [.03, .024], [.08, .040], [.16, .056], [.28, .068], [.4, .064], [.52, .049], [.64, .031], [.75, .018], [.81, .014]], bot: [[0, .010], [.03, .018], [.08, .031], [.16, .046], [.28, .059], [.4, .057], [.52, .043], [.64, .027], [.75, .016], [.81, .012]], wid: [[0, .024], [.03, .040], [.08, .052], [.16, .060], [.28, .062], [.4, .056], [.52, .040], [.64, .024], [.75, .013], [.81, .009]],
  gills: { s0: .180, s1: .232, n: 5, a0: 62, a1: 120 }, eye: { s: .068, a: 84, r: .0068 }, mouth: { s: .062, w: .036, len: .038 },
  dorsal: { s: .315, len: .098, le: [[-.1, -.008], [0, 0], [.4, .032], [.75, .060], [.92, .078], [1, .092]], te: [[-.1, .096], [0, .098], [.08, .104], [.18, .086], [.5, .078], [.8, .086], [1, .096]] }, dorsal2: { s: .64, len: .034, le: [[-.1, -.003], [0, 0], [.6, .020], [1, .034]], te: [[-.1, .040], [0, .042], [.15, .050], [.35, .037], [1, .040]] }, anal: { s: .64, len: .036, le: [[-.1, -.003], [0, 0], [.6, .022], [1, .038]], te: [[-.1, .040], [0, .042], [.15, .049], [.35, .037], [1, .043]] },
  pec: { s: .225, len: .168, phi: 118, out: [-.86, -.40, -.26], droop: .016, le: [[-.1, -.003], [0, 0], [.35, .024], [.7, .060], [.9, .090], [1, .112]], te: [[-.1, .072], [0, .070], [.12, .062], [.4, .066], [.75, .090], [.93, .108], [1, .1145]] }, pel: { s: .515, len: .050, phi: 145, out: [-.55, -.75, -.2], le: [[-.1, -.002], [0, 0], [1, .030]], te: [[-.1, .046], [0, .046], [.3, .038], [1, .035]] },
  tail: { c: .40, y: [[0, -.080], [.15, -.058], [.32, -.020], [.42, .000], [.52, .018], [.7, .070], [.88, .128], [1, .168]], le: [[0, .885], [.15, .858], [.32, .812], [.42, .780], [.52, .792], [.7, .852], [.88, .926], [1, .985]], te: [[0, .890], [.12, .884], [.26, .856], [.38, .842], [.5, .850], [.7, .892], [.88, .950], [.96, .983], [1, .992]] },
}

// ------------------------------------------------------------------ eagle ray
function eagleRay(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q), n = (k: number, lo: number) => Math.max(lo, Math.round(k * q2))
  const LE = curve([[0, .245], [.02, .243], [.045, .222], [.058, .185], [.066, .150], [.085, .128], [.13, .104], [.2, .066], [.28, .022], [.36, -.026], [.43, -.074], [.48, -.112], [.5, -.130]]), TE = curve([[0, -.235], [.03, -.225], [.06, -.198], [.11, -.176], [.18, -.158], [.26, -.142], [.34, -.132], [.42, -.128], [.48, -.129], [.5, -.132]])
  const Tp = curve([[0, .064], [.03, .062], [.06, .054], [.09, .042], [.14, .028], [.22, .016], [.32, .008], [.44, .003], [.5, .0005]]), Bt = curve([[0, .036], [.03, .035], [.06, .031], [.1, .022], [.18, .012], [.3, .006], [.5, .0005]])
  const skin = (x: number, c: number, sd: number): V3 => { const ax = Math.abs(x), z = lerp(LE(ax), TE(ax), c); const zr = sat((.20 - z) / .40), body = Math.pow(Math.sin(PI * Math.pow(sat((.245 - z) / .48), .70)), .75), w = 1 - smooth(.04, .16, ax), rim = Math.pow(sat(c / .10), .5) * Math.pow(sat((1 - c) / .10), .6); const wing = Math.pow(Math.max(4 * c * (1 - c), 0), .55) * (1 - .35 * c); void zr
    const h = lerp(wing, body * rim, w); return [x, (sd > 0 ? h * Tp(ax) : -h * Bt(ax)) + .024 * smooth(.08, .3, ax) - .020 * smooth(.3, .5, ax) + (ax < .07 && z > .15 ? -.012 * smooth(.15, .24, z) : 0), z] }
  const half: number[] = []; const sp = (a: number, z: number, k: number, lo: number) => { const m = n(k, lo); for (let i = 0; i < m; i++) half.push(a + (z - a) * i / m) }; sp(0, .045, 9, 1); sp(.045, .09, 14, 2); sp(.09, .3, 18, 2); sp(.3, .5, 16, 2); half.push(.5)
  const xs = [...half.slice(1).reverse().map(v => -v), ...half]
  const pl = (x: number, z: number, t: boolean): [number, number] => [x + .5, (t ? .5 : 0) + (z + .26) / .54 * .5]
  for (const sd of [1, -1]) b.grid(xs.length - 1, n(44, 6), (_u, v, i) => { const c = Math.pow(v, 1.5) * .7 + v * .3, p = skin(xs[i], c, sd); return { p, uv: pl(p[0], p[2], sd > 0), part: PART.body, flex: smooth(.09, .5, Math.abs(p[0])), pt: [Math.abs(p[0]), c, 0, sd], s: .25 - p[2] } }, { flip: sd < 0 })
  { const f = b.count, fi = b.idx.length; eye(b, { center: [-.0505, .012, .178], normal: v3.norm([-1, .12, .25]), radius: .0115, bulge: .8, rect: [.02, .90, .10, .98], seg: n(24, 6), s: .06 }); b.mirror(f, fi) }
  b.grid(n(46, 8), n(10, 4), (u, v) => { const th = v * PI * 2, r = lerp(.0075, .0006, Math.pow(u, .5)), z = -.225 - u * .85; return { p: [Math.sin(th) * r, .010 + Math.cos(th) * r - .02 * u, z], uv: ruv([.02, .52, .30, .56], u, v), part: PART.extra2, flex: u, pt: [u, v, 0, 1], s: .5 + u * .4 } }, { flip: true })
  for (const sd of [1, -1]) b.grid(n(8, 3), n(8, 3), (u, v) => { const r = v * 1.1 - .1; return { p: [sd * .0025 * Math.sin(u * PI) * (1 - Math.max(r, 0) * .8), .016 + r * .030, lerp(-.222 - .026 * r, -.268 - .010 * r, u)], uv: ruv([.92, .52, .99, .58], u, v), part: PART.dorsal, pt: [u, v, 0, sd] } }, { flip: sd < 0 })
  return b.build()
}
const eaglePaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float sd=uSeed*4.1; float n1=fbm(P*14.+sd,4), n2=fbm(P*70.+sd,4); k.h=.00012*n2+.00004*vnoise(P*600.); k.rough=.40+.06*n2;
  if(p.part==7){ float r=length(vec2(p.a,p.b)); k.col=mix(vec3(.003),mix(vec3(.10,.09,.05),vec3(.32,.28,.16),vnoise(vec2(atan(p.b,p.a)*10.,r*6.))),smoothstep(.55,.62,length(vec2(p.a*.8,p.b*1.2)))); k.col=mix(k.col,vec3(.02),smoothstep(.85,.97,r)); k.rough=.05; k.h=0.; return; }
  if(p.part==10||p.part==1){ k.col=vec3(.014,.016,.022)*(1.+n1); return; }
  vec3 bk=mix(vec3(.016,.024,.040),vec3(.034,.046,.066),.5+n1*.8);
  if(p.side>0.){ vec2 wq=P.xz*25.+sd+vec2(n1,n2)*.35; vec3 w=worley(wq,.78); float r=mix(.13,.33,w.z); float d=w.x+n2*.09; float o=smoothstep(r,r-.08,d); float hol=smoothstep(r-.09,r-.16,d)*smoothstep(.02,-.08,P.z+(w.z-.5)*.12)*.9; float zone=smoothstep(.19,.12,P.z)*smoothstep(.50,.47,p.a); vec3 c=bk*(1.+.5*n2); float fib=vnoise(vec3(atan(P.z-.05,abs(P.x))*50.,length(P.xz)*5.,sd)); c*=.80+.4*fib; c=mix(c,vec3(.70,.75,.74)*(.9+.3*n1),sat(o-hol)*zone); float sm=smoothstep(.20,.13,worley(P.xz*46.+sd,.7).x); c=mix(c,vec3(.8,.86,.88),sm*smoothstep(.12,.17,P.z)); k.col=c; return; }
  vec3 c=vec3(.78,.79,.76)*(.92+.22*n1+.10*n2); c*=mix(.80,1.,smoothstep(.0,.16,p.a)); c=mix(c,bk*3.,smoothstep(.40,.50,p.a+n1*.05)*.8+smoothstep(.90,1.,p.b)*.5*smoothstep(.1,.2,p.a)); float g=0.; for(int i=0;i<5;i++){ float zc=.085-float(i)*.019; vec2 q=vec2((p.a-(.042-float(i)*.002))/.014,(P.z-zc)/.0018); g=max(g,exp(-q.y*q.y)*(1.-smoothstep(.7,1.1,abs(q.x)))); } c=mix(c,vec3(.06,.04,.05),g*.9); vec2 m=vec2(P.x/.026,(P.z-.150)/.0035); c=mix(c,vec3(.08,.05,.05),exp(-m.y*m.y)*(1.-smoothstep(.8,1.1,abs(m.x)))); k.col=c; }`

// ------------------------------------------------------------------ green turtle
const TU = { shell: [0, .5, .62, 1] as Rect, belly: [.63, .5, 1, 1] as Rect, fl: [0, .25, .5, .49] as Rect, fl2: [.5, .25, 1, .49] as Rect, hind: [0, .01, .22, .24] as Rect, hind2: [.23, .01, .45, .24] as Rect, head: [.46, .01, .82, .24] as Rect, eye: [.84, .02, .98, .16] as Rect }
function turtle(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q), n = (k: number, lo: number) => Math.max(lo, Math.round(k * q2))
  const out = curve([[0, .0], [.06, .115], [.18, .200], [.36, .258], [.55, .262], [.75, .205], [.9, .115], [1, 0]]) // half-width, front → back
  const zf = (u: number) => .30 - u * .68
  for (const sd of [1, -1]) b.grid(n(52, 8), n(52, 8), (u, v) => {
    const w = v * 2 - 1, a = Math.sin(w * PI / 2), hw = out(u), dome = Math.pow(Math.max(1 - a * a, 0), .5) * Math.pow(Math.sin(PI * Math.pow(u, .80)), .62)
    const keel = .010 * Math.exp(-((w / .10) ** 2)) * Math.sin(PI * u); const y = sd > 0 ? dome * .135 + keel : -dome * .062 * (1 - .15 * Math.exp(-((w / .5) ** 2)))
    const lip = sd > 0 ? .012 * Math.exp(-(((1 - Math.abs(w)) / .12) ** 2)) : 0
    return { p: [a * hw * (1 + lip * .6), y + .004 - .014 * Math.abs(a) ** 6, zf(u)], uv: ruv(sd > 0 ? TU.shell : TU.belly, v, 1 - u), part: PART.body, pt: [a * hw, zf(u), Math.abs(a), sd], s: .5 - zf(u) }
  }, { flip: sd > 0 })
  const flip = (root: V3, le: (r: number) => number, te: (r: number) => number, dir: V3, back: V3, len: number, th: number, part: number, r1: Rect, r2: Rect, curveB: number) => { const f = b.count, fi = b.idx.length; const d = v3.norm(dir), bk = v3.norm(v3.sub(back, v3.mul(d, v3.dot(back, d)))); finSheet(b, { part, rect: r1, sideUV: r2, nt: n(20, 4), nr: n(34, 5), pivot: root, axis: bk, P: (t, r) => { const rr = r * 1.12 - .12; return v3.add(v3.add(root, v3.mul(d, rr * len)), v3.add(v3.mul(bk, lerp(le(rr), te(rr), t)), [0, -curveB * rr * rr, 0])) }, thick: (t, r) => th * (1 - .75 * Math.max(r * 1.12 - .12, 0)) * (Math.sqrt(t) * (1 - t) * 1.8 + .10) }); b.mirror(f, fi) }
  flip([-.175, .008, .205], curve([[-.12, -.03], [0, -.035], [.25, -.045], [.5, -.012], [.8, .085], [1, .185]]), curve([[-.12, .075], [0, .070], [.25, .068], [.45, .092], [.75, .155], [.95, .195], [1, .192]]), [-1, -.10, .10], [0, 0, -1], .43, .026, PART.pectoral, TU.fl, TU.fl2, .035)
  flip([-.125, .000, -.265], curve([[-.12, -.05], [0, -.045], [.5, -.02], [1, .035]]), curve([[-.12, .055], [0, .055], [.5, .080], [.9, .075], [1, .045]]), [-.72, -.08, -.75], [.6, 0, -.7], .20, .018, PART.pelvic, TU.hind, TU.hind2, .010)
  // neck and head
  const hw = curve([[0, .070], [.25, .058], [.42, .052], [.60, .060], [.80, .056], [.92, .043], [.975, .026], [1, .006]]), ht = curve([[0, .050], [.25, .046], [.42, .046], [.60, .058], [.80, .051], [.92, .036], [.975, .020], [1, .003]]), hb = curve([[0, .046], [.25, .042], [.42, .040], [.60, .044], [.80, .040], [.92, .034], [.975, .024], [1, .006]]), piv: V3 = [0, .012, .22]
  b.grid(n(40, 7), n(36, 7), (u, v) => { const th = v * PI * 2, c = Math.cos(th), s = Math.sin(th), brow = .006 * Math.exp(-(((u - .72) / .08) ** 2)) * Math.exp(-(((Math.abs(th > PI ? th - 2 * PI : th) - 1.1) / .3) ** 2)); const beak = u > .86 && c < -.2 ? .004 : 0; return { p: [s * (hw(u) + brow), .016 + .012 * u + c * (c > 0 ? ht(u) : hb(u) - beak), .20 + u * .265], uv: ruv(TU.head, u, v), part: PART.extra, flex: smooth(.05, .4, u), pivot: piv, pt: [u, v, 0, 1], s: .1 } }, { wrapV: false })
  { const f = b.count, fi = b.idx.length; eye(b, { center: [-.0520, .050, .388], normal: v3.norm([-1, .32, .38]), radius: .0135, bulge: .6, rect: TU.eye, seg: n(24, 6), s: .1 }); const e = b.count; for (let i = f; i < e; i++) { b.rig[i * 4 + 1] = 7; b.rig[i * 4 + 2] = 1; b.piv[i * 3 + 1] = piv[1]; b.piv[i * 3 + 2] = piv[2] } b.mirror(f, fi) }
  return b.build()
}
const turtlePaint = /* glsl */ `
vec2 hexd(vec2 p){ vec2 s=vec2(1.,1.732); vec4 h=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5; vec4 q=vec4(p-h.xy*s,p-(h.zw+.5)*s); vec2 r=dot(q.xy,q.xy)<dot(q.zw,q.zw)?q.xy:q.zw; vec2 id=dot(q.xy,q.xy)<dot(q.zw,q.zw)?h.xy:h.zw+.5; r=abs(r); return vec2(.5-max(dot(r,vec2(.5,.866)),r.x),hash12(id*7.)); }
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*12.+uSeed,4), n2=fbm(P*60.+uSeed,4); k.rough=.5+.1*n2; k.h=.0003*n2;
  vec3 ol=vec3(.115,.105,.045), br=vec3(.085,.045,.018), cr=vec3(.60,.50,.30);
  if(p.part==7){ float r=length(vec2(p.a,p.b)); k.col=mix(vec3(.003),vec3(.05,.035,.018)*(.6+vnoise(vec2(atan(p.b,p.a)*9.,r*6.))),smoothstep(.52,.6,r)); k.rough=.05; k.h=0.; return; }
  if(p.part==0&&p.side>0.){ // carapace scutes: 5 along the spine, 4 pairs beside them, a rim of small plates
    float z=(.30-p.b)/.68, x=p.a; float ax=abs(x); vec2 cc; float id=0.; float d=9., d2=9.; 
    for(int i=0;i<5;i++){ vec2 c=vec2(0.,.10+float(i)*.195); float q=length((vec2(ax*.95,z)-c)*vec2(1.55,1.)); if(q<d){ d2=d; d=q; id=float(i); cc=c; } else d2=min(d2,q); }
    for(int i=0;i<4;i++){ vec2 c=vec2(.175,.17+float(i)*.205); float q=length((vec2(ax,z)-c)*vec2(1.0,1.)); if(q<d){ d2=d; d=q; id=10.+float(i)+(x>0.?5.:0.); cc=c; } else d2=min(d2,q); }
    float seam=smoothstep(.001,.0085,d2-d+.002*n2); float rim=smoothstep(.86,.875,p.arc); if(rim>.5){ float f=abs(fract(z*13.)-.5); seam=smoothstep(.0,.05,.5-f)*smoothstep(.0,.006,p.arc-.875); cc=vec2(ax*.8,z); id=30.+floor(z*13.); }
    // each scute is streaked like a sunburst fanning from the back edge where it grew
    vec2 org=rim>.5?vec2(ax*1.02+.02,(floor(z*13.)+1.05)/13.):cc+(id<9.?vec2(0.,.085):vec2(-.035,.075)); vec2 rd=vec2(rim>.5?ax:ax,z)-org; rd+=vec2(n1,n2)*.012; float rl=length(rd), an=atan(rd.y,rd.x);
    float ray=vnoise(vec3(an*5.5,rl*5.,id))*.55+vnoise(vec3(an*15.,rl*9.,id+7.))*.30+vnoise(vec3(an*38.,rl*16.,id+3.))*.25+n1*.35;
    vec3 deep=vec3(.030,.018,.010), ch=vec3(.105,.052,.021), olv=vec3(.082,.076,.032), gold=vec3(.27,.185,.072);
    vec3 c=mix(deep,ch,smoothstep(.28,.52,ray)); c=mix(c,olv,smoothstep(.40,.62,ray+n1*.4)*.8); c=mix(c,gold,smoothstep(.62,.84,ray)*mix(.80,.35,rim));
    c*=.82+.36*hash12(vec2(id,3.)); c=mix(c,deep*.8,smoothstep(.030,.0,d2-d)*.45*(1.-rim)); c=mix(c,vec3(.34,.29,.16),smoothstep(.955,.995,p.arc)*.8);
    c=mix(vec3(.028,.024,.014),c,seam);
    float alg=smoothstep(.02,.30,fbm(P*15.+3.,5)); c=mix(c,vec3(.085,.110,.050)*(.8+.5*n2),alg*.50); vec3 bw=worley(P*vec3(48.)+2.,.95); float bn=smoothstep(.22,.14,bw.x)*step(.93,bw.z); c=mix(c,vec3(.55,.53,.46),bn*.8);
    float scr=smoothstep(.95,.985,vnoise(vec3(rot2(.7)*vec2(x,z)*vec2(26.,300.),4.)))*smoothstep(-.05,.14,n1); c=mix(c,vec3(.32,.28,.18),scr*.5);
    k.h+=.0026*seam+.00016*sin(d*300.+n1*3.)*seam*(1.-rim)+.0004*ray+.0016*bn; k.col=c; k.rough=mix(.72,.40+.20*alg,seam); k.ao*=.75+.25*seam; return; }
  if(p.part==0){ vec3 c=vec3(.72,.62,.38)*(.9+.2*n1); float sx=smoothstep(.0,.006,abs(p.a))*smoothstep(.0,.05,abs(fract((.30-p.b)*8.6)-.5)); c*=mix(.72,1.,sx); k.h+=.002*sx; k.col=c; return; }
  // skin: big dark plates separated by pale seams
  vec2 q; float sc=1.; if(p.part==5||p.part==6){ q=vec2(p.a*(p.part==5?7.5:6.),p.b*(p.part==5?17.:9.)); float edge=smoothstep(.30,.0,p.a); q=mix(q,vec2(p.a*4.2,p.b*13.),step(p.a,.24)); } else { q=vec2(p.a*8.5,p.b*13.); }
  vec2 h=hexd(q+vec2(n1,n2)*.25); float pl=smoothstep(.004,.050,h.x+.012*n2); vec3 dk=mix(vec3(.040,.032,.020),vec3(.120,.080,.038),h.y+n1*.5)*(.8+.5*n2); vec3 c=mix(cr*.78,dk,pl); c=mix(c,dk*1.7,smoothstep(.22,.40,h.x)*.25); k.h+=.0016*smoothstep(.0,.14,h.x); bool under=p.side<0.; if(under) c=mix(cr*1.15,dk*1.6,pl*.35*step(.45,h.y)); 
  if(p.part==9){ float v=abs(p.b-.5)*2.; float low=smoothstep(.45,.25,v); c=mix(c,cr*1.1,low*.85); c=mix(c,mix(dk,cr,.2),smoothstep(.90,.96,p.a)); float sk=smoothstep(.58,.44,p.a+n1*.06); c=mix(c,mix(vec3(.24,.20,.12),cr,low)*(.8+.4*n2),sk); k.h+=.0022*sk*ridged(P*vec3(20.,20.,46.),3); k.ao*=1.-.35*smoothstep(.34,.18,p.a); float m=exp(-pow((p.b-.5)*sign(p.b-.5)*0.+abs(v-.42)-.0,2.)/.0006)*smoothstep(.80,.86,p.a); c*=1.-.6*m; }
  k.col=c; k.rough=.48; }`

// ------------------------------------------------------------------ humpback whale
const HW = { body: [0, .40, 1, 1] as Rect, fl: [0, .2, .4, .39] as Rect, fl2: [.41, .2, .81, .39] as Rect, fluke: [0, .01, .4, .19] as Rect, fluke2: [.41, .01, .81, .19] as Rect, dor: [.83, .2, .99, .39] as Rect, eye: [.83, .02, .97, .16] as Rect }
function humpback(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q), n = (k: number, lo: number) => Math.max(lo, Math.round(k * q2))
  const T = curve([[0, .012], [.03, .028], [.08, .040], [.16, .054], [.26, .076], [.38, .088], [.5, .082], [.62, .060], [.72, .041], [.82, .029], [.92, .020], [.97, .006]]), B = curve([[0, .012], [.03, .030], [.08, .050], [.16, .074], [.26, .096], [.36, .100], [.48, .086], [.6, .058], [.72, .038], [.82, .028], [.92, .018], [.97, .005]]), Wd = curve([[0, .018], [.03, .036], [.08, .052], [.16, .068], [.26, .084], [.38, .088], [.5, .076], [.62, .050], [.72, .031], [.82, .018], [.92, .010], [.97, .006]])
  const loft = (s: number, phi: number): V3 => { const sn = Math.sin(phi), cs = Math.cos(phi), c = s < .03 ? Math.sqrt(1 - (1 - s / .03) ** 2) : 1; return [-Math.sign(sn) * Math.pow(Math.abs(sn), .9) * Wd(s) * c, (cs >= 0 ? cs * T(s) : cs * B(s)) * c, .5 - s] }
  const surf = (s: number, phi: number): V3 => { const e = 2e-3, s0 = Math.max(s, .005), p = loft(s, phi), nn = v3.norm(v3.cross(v3.sub(loft(s0 + e, phi), loft(s0 - e, phi)), v3.sub(loft(s0, phi + e), loft(s0, phi - e)))), a = Math.abs(phi) * 180 / PI; let d = 0
    const pl = smooth(100, 112, a) * (1 - smooth(.50, .56, s)) * smooth(.02, .05, s); d += pl * .0030 * (Math.pow(.5 + .5 * Math.cos((180 - a) / 180 * PI * 26), .6) - .6) // throat pleats
    const jl = 96 - 26 * smooth(.0, .16, s) + 34 * smooth(.13, .185, s); d -= .0045 * Math.exp(-(((a - jl) / 2.6) ** 2)) * (1 - smooth(.18, .20, s)) // jaw line
    for (const [ts, ta] of [[.02, 0], [.045, 0], [.07, 0], [.095, 0], [.03, 26], [.055, 30], [.08, 33], [.105, 36], [.03, 122], [.05, 116], [.075, 112], [.10, 110]] as const) d += .0052 * Math.exp(-(((s - ts) / .0055) ** 2) - (((a - ta) / (ta ? 6 : 7)) ** 2)) // tubercles
    d += .010 * Math.exp(-(((s - .195) / .02) ** 2) - ((a / 13) ** 2)) - .006 * Math.exp(-(((s - .205) / .006) ** 2) - ((a / 6) ** 2)); return v3.mad(p, nn, d) }
  const NS = n(150, 14), NA = n(110, 8) * 2
  b.grid(NS, NA, (u, v) => { const s = (Math.pow(u, 1.25)) * .97, phi = (v - .5) * 2 * PI, p = surf(s, phi); return { p, uv: ruv(HW.body, s / .97, v), part: PART.body, pt: [s, Math.abs(phi) / PI, 0, phi < 0 ? 1 : -1] } })
  const wing = (part: number, r1: Rect, r2: Rect, root: V3, out: V3, back: V3, len: number, le: (r: number) => number, te: (r: number) => number, th: number, bump: number, nt: number, nr: number, pair = true) => { const f = b.count, fi = b.idx.length, o = v3.norm(out), bk = v3.norm(v3.sub(back, v3.mul(o, v3.dot(back, o)))); finSheet(b, { part, rect: r1, sideUV: r2, nt: n(nt, 4), nr: n(nr, 5), pivot: root, axis: bk, rootBlend: .15, P: (t, r) => { const rr = r * 1.08 - .08, bb = bump * Math.max(0, Math.cos(rr * PI * 2 * 5.5)) * (1 - t) ** 3 * smooth(.05, .15, rr) * (1 - smooth(.95, 1, rr)); return v3.add(v3.add(root, v3.mul(o, rr * len)), v3.mul(bk, lerp(le(rr) - bb, te(rr), t))) }, thick: (t, r) => { const rr = Math.max(r * 1.08 - .08, 0); return Math.max(th * (1 - .75 * rr) * (Math.sqrt(t) * (1 - t) * 2 + .05), .0004) } }); if (pair) b.mirror(f, fi) }
  wing(PART.pectoral, HW.fl, HW.fl2, [-.070, -.042, .5 - .255], [-.80, -.48, -.36], [0, 0, -1], .31, curve([[-.08, 0], [0, 0], [.4, .004], [.8, .026], [.95, .046], [1, .066]]), curve([[-.08, .062], [0, .062], [.3, .072], [.7, .072], [.92, .072], [1, .068]]), .0135, .008, 24, 60)
  wing(PART.caudal, HW.fluke, HW.fluke2, [0, 0, .5 - .925], [-1, 0, 0], [0, 0, -1], .165, curve([[-.08, 0], [0, 0], [.3, .012], [.65, .038], [.88, .062], [1, .084]]), curve([[-.08, .058], [0, .058], [.08, .070], [.25, .074], [.6, .076], [.85, .082], [1, .086]]), .0085, 0, 22, 34)
  wing(PART.dorsal, HW.dor, HW.dor, [0, .054, .5 - .615], [0, 1, 0], [0, 0, -1], .030, curve([[-.08, -.02], [0, -.012], [.5, .022], [1, .052]]), curve([[-.08, .070], [0, .066], [.3, .054], [1, .056]]), .008, 0, 16, 12, false)
  for (const sd of [1, -1]) { const ph = sd * 100 / 180 * PI; eye(b, { center: surf(.192, ph), normal: [-sd, -.06, .1], radius: .0048, bulge: .5, rect: HW.eye, seg: n(22, 6), s: .19 }) }
  return b.build()
}
const whalePaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float sd=uSeed*2.3; float n1=fbm(P*16.+sd,5), n2=fbm(P*70.+sd,4); vec3 dk=vec3(.040,.046,.054)*(1.+n1*1.1+n2*.35), wh=vec3(.66,.69,.68); k.rough=.42+.1*n2; k.h=.0002*n2;
  if(p.part==7){ float r=length(vec2(p.a,p.b)); k.col=mix(vec3(.003),vec3(.06,.045,.03),smoothstep(.5,.6,r)); k.rough=.05; k.h=0.; return; }
  float bar_=0.; { float chf=fbm(P*vec3(22.,22.,8.)+sd+9.,4), pat=smoothstep(-.05,.30,chf); vec3 w=worley(P*78.+sd,.95); bar_=max(smoothstep(.34,.20,w.x)*step(.80-.38*pat,w.z),smoothstep(.30,.42,n2)*pat*.6); } vec2 sq=rot2(.6)*vec2(P.z*30.,(P.y+P.x)*240.); float scr=smoothstep(.93,.985,vnoise(vec3(sq,sd)))*smoothstep(.40,.62,vnoise(P*14.)); vec2 sq2=rot2(-.35)*vec2(P.z*22.,(P.y-P.x)*310.); scr=max(scr,smoothstep(.95,.99,vnoise(vec3(sq2,sd+4.)))*smoothstep(-.02,.12,-n1)); float chafe=smoothstep(.08,.42,-n1*.8+n2*.5);
  if(p.part==0){ float s=p.a,a=p.b*180.; vec3 c=mix(dk,dk*1.6,smoothstep(40.,120.,a)); c=mix(c,dk*2.6,chafe*.45); float be=smoothstep(116.,140.,a+n1*52.+n2*14.); c=mix(c,wh*(.80+.4*n1),be*smoothstep(.70,.45,s)*.85); float pl=smoothstep(100.,112.,a)*(1.-smoothstep(.50,.56,s))*smoothstep(.02,.05,s); float gr=pow(.5+.5*cos((180.-a)/180.*PI*26.),.6); c=mix(c,mix(vec3(.30,.24,.23),c*1.12,smoothstep(.10,.55,gr)),pl); c*=mix(1.,.70+.36*gr,pl); k.ao*=mix(1.,.55+.45*gr,pl);
    float jl=96.-26.*smoothstep(.0,.16,s)+34.*smoothstep(.13,.185,s); float j=exp(-pow((a-jl)/2.2,2.))*(1.-smoothstep(.18,.20,s)); c*=1.-.7*j; float head=smoothstep(.16,.03,s); for(int i=0;i<4;i++){ float ts=.02+.025*float(i); c=mix(c,dk*2.6,exp(-pow((s-ts)/.004,2.)-pow(a/5.,2.))*.6); } c=mix(c,wh*.78,bar_*(.80*head+.22)); c=mix(c,wh*.55,scr*.62); float bh=length(vec2((s-.205)/.006,a/6.)); c*=mix(.2,1.,smoothstep(.6,1.2,bh)); k.h+=.0014*bar_*head; k.col=c; return; }
  if(p.part==5){ float w=smoothstep(-.25,.15,n1+(p.side<0.?.6:.18)); k.col=mix(dk,wh*(.9+.2*n2),w); k.col=mix(k.col,dk*2.2,bar_*.5+.35*smoothstep(.1,.4,n1)*w); k.col=mix(k.col,mix(dk*2.,wh*.6,1.-w),scr*.5); float kb=smoothstep(.10,.0,p.a); k.col=mix(k.col,wh*.7*(.7+.6*n2),kb*.35); k.h+=.0010*bar_*kb; return; }
  if(p.part==4&&p.side<0.){ float w=smoothstep(-.05,.10,n1+.12-.4*smoothstep(.75,1.,p.a)); k.col=mix(dk,wh,w*.92); k.col=mix(k.col,dk,scr*.7); return; }
  k.col=mix(dk,wh*.5,scr*.4+bar_*.15); }`

// ------------------------------------------------------------------ registry
export const SPECIAL: Species[] = [
  { id: 'hammerhead', name: 'Scalloped hammerhead', latin: 'Sphyrna lewini', size: 3.2, rig: 'shark', mesh: q => sharkMesh(hammer, q), tex: [1, 1], paint: sharkPaint(hammer, { back: 'vec3(.050,.058,.058)', flank: 'vec3(.150,.162,.158)', belly: 'vec3(.74,.75,.72)', line: 112, iris: 'vec3(.40,.38,.22)', tipAmt: 'p.part==5&&p.side<0.?smoothstep(.82,.95,r)*.8:smoothstep(.93,1.,r)*.3', tip: 'vec3(.05,.05,.052)' }), look: { wave: [.010, -.05, .15, 6.6], fins: [.05, .6, .2, 0], detail: [60, 30, .10, .12], sheen: .1 } },
  { id: 'reefshark', name: 'Blacktip reef shark', latin: 'Carcharhinus melanopterus', size: 1.7, rig: 'shark', mesh: q => sharkMesh(reefshark, q), tex: [1, 1], paint: sharkPaint(reefshark, { back: 'vec3(.092,.072,.052)', flank: 'vec3(.235,.195,.145)', belly: 'vec3(.80,.78,.72)', line: 104, iris: 'vec3(.42,.36,.20)', extra: 'float bs=smoothstep(9.,0.,abs(a-(112.-16.*smoothstep(.35,.6,s))))*smoothstep(.42,.55,s); c=mix(c,belly,bs*.6);', tipAmt: 'smoothstep(.70,.76,r+(p.part==4?-.0:0.)+n2*.03)*(p.part==4?0.:1.)+(p.part==4?max(smoothstep(.17,.10,r),smoothstep(.93,.96,r)):0.)' }), look: { wave: [.012, -.06, .17, 6.4], fins: [.05, .6, .2, 0], detail: [60, 30, .10, .2], sheen: .1 } },
  { id: 'eagleray', name: 'Spotted eagle ray', latin: 'Aetobatus narinari', size: 2.2, rig: 'ray', mesh: eagleRay, paint: eaglePaint, tex: [1, 1], look: { wave: [.74, 1.0, 2.0, .062], fins: [0, 0, 0, 0], detail: [40, 40, .06, .2], sheen: .06 } },
  { id: 'turtle', name: 'Green sea turtle', latin: 'Chelonia mydas', size: 1.25, rig: 'turtle', mesh: turtle, paint: turtlePaint, tex: [1, 1], look: { wave: [0, 0, 0, 0], fins: [.62, .42, 0, 0], detail: [1, 1, 0, 1], sheen: .1 } },
  { id: 'humpback', name: 'Humpback whale', latin: 'Megaptera novaeangliae', size: 13.5, rig: 'whale', mesh: humpback, paint: whalePaint, tex: [1, 1], look: { wave: [.004, -.03, .10, 4.4], fins: [.16, .5, 0, 0], detail: [60, 36, .06, .04], sheen: .08 } },
  def('moray', 'Honeycomb moray', 'Gymnothorax favagineus', 1.9, {
    B: .97, cap: .022, top: [[0, .011], [.02, .019], [.045, .030], [.08, .045], [.14, .052], [.25, .045], [.5, .037], [.75, .026], [.92, .013], [1, .003]], bot: [[0, .010], [.03, .019], [.07, .028], [.13, .036], [.25, .033], [.5, .028], [.75, .019], [.92, .009], [1, .002]], wid: [[0, .009], [.03, .015], [.07, .023], [.14, .029], [.4, .024], [.75, .015], [.95, .005], [1, .002]],
    mouth: { len: .056, y: .000, drop: .05, gap: .0026, lip: .0026 }, eye: { s: .034, y: .014, r: .0058 }, oper: .125, dorsal: { s0: .10, s1: .995, h: [[0, .003], [.12, .021], [.7, .027], [1, .012]], sweep: [[0, .01], [1, .02]], rays: 60 }, anal: { s0: .48, s1: .995, h: [[0, .004], [.2, .018], [1, .010]], sweep: [[0, .01], [1, .02]], rays: 50 }, caudal: { tip: [[0, .012, .010], [.5, .026, 0], [1, .012, -.010]], rays: 8 }, pec: { s: .13, y: -.01, base: .001, len: [[0, .001], [1, .001]], fan: [.1, -.1], out: .1, rays: 3 },
  }, { scale: .004, scaleH: .00005, iris: ['vec3(.16,.14,.09)', 'vec3(.46,.42,.28)'], pupil: .46, rough: .36 }, `
    float hd=smoothstep(.17,.05,c.q.x); vec2 q=vec2(c.q.x,c.q.y*1.05+p.side*.37)*mix(40.,46.,hd); q+=vec2(c.n1,c.n2)*.30; vec3 w=worley(q+uSeed*3.,.88);
    // ink blots packed so tightly that the cream between them reads as honeycomb
    float gap=mix(.05,.10,hd)+.05*c.n1; float cell=smoothstep(gap,gap+.07,w.y-w.x)*smoothstep(.74,.60,w.x); vec3 cream=mix(vec3(.62,.55,.36),vec3(.46,.38,.21),sat(.4+c.n1)); vec3 ink=vec3(.022,.016,.012)*(1.+1.6*sat(c.n2+w.z-.4));
    vec3 col=mix(cream,ink,cell); col=mix(col,cream*.8,smoothstep(.80,.93,w.z)*smoothstep(.16,.05,w.x)*.7*cell); if(c.fin) col=mix(col,vec3(.03,.02,.015),.25); k.col=col; k.trans*=.3; k.a=1.; k.irid=.03; k.h+=.00035*ridged(vec3(c.q*vec2(20.,55.),uSeed),2)*(1.-hd*.5);`, { wave: [.014, .055, .055, 10.5], fins: [0, 1, .25, 0] }),
]
