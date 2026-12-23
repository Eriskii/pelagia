import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from './builder'
import { curve, lerp, sat, smooth } from '../../core/math'

const PI = Math.PI
export type Pts = [number, number][]
export interface FinRow {
  s0: number; s1: number            // where the base starts and ends along the body
  h: Pts                            // height over t (front → back)
  sweep: Pts                        // how far each ray leans back
  rays: number; spines?: number     // total rays; leading `spines` fraction (0–1) are stiff and spiky
  notch?: number                    // how deeply the membrane is cut between spines
  bend?: number; clear?: number
}
export interface TeleostSpec {
  B: number                         // standard length / total length
  top: Pts; bot: Pts; wid: Pts      // half-profiles over s 0…1 (snout → tail base), in units of standard length
  cap?: number                      // roundness of the snout
  mid?: Pts                         // height of the widest line
  ex?: Pts                          // cross-section exponent (1 = ellipse, <1 boxier, >1 lens)
  mouth: { len: number; y: number; drop: number; gap: number; lip: number; under?: number }
  eye: { s: number; y: number; r: number; bulge?: number }
  oper: number                      // rear edge of the gill cover
  dorsal?: FinRow; dorsal2?: FinRow; anal?: FinRow
  caudal: { tip: Pts3; rays: number; len0?: number; curve?: number; bend?: number }
  pec: { s: number; y: number; base: number; len: Pts; fan: [number, number]; out: number; rays: number; tilt?: number; thick?: number }
  pel?: { s: number; len: Pts; fan: [number, number]; out: number; rays: number; base: number }
  finlets?: { s0: number; s1: number; n: number; h: number }
  keel?: number
  extra?: (b: MeshBuilder, api: BodyApi, q: number) => void
  uvEye?: number
}
export type Pts3 = [number, number, number][]  // t, back, y
export interface BodyApi { B: number; top: (s: number) => number; bot: (s: number) => number; wid: (s: number) => number; surf: (s: number, phi: number) => V3; phiAt: (s: number, y: number) => number; Z: (s: number) => number; normal: (s: number, phi: number) => V3 }

export const TR = {
  body: [0, .5, 1, 1] as Rect, caudal: [0, 0, .32, .49] as Rect, dorsal: [.33, .255, .99, .49] as Rect, dorsal2: [.33, .005, .60, .245] as Rect,
  anal: [.61, .005, .84, .245] as Rect, pec: [.85, .105, .995, .245] as Rect, pel: [.85, .005, .915, .10] as Rect, eye: [.92, .015, .995, .09] as Rect,
}

/** Rear edge of the gill cover and of the cheek bone, over height v (−1 belly … 1 back). The painter uses the same curves. */
const operEdge = (o: number, v: number) => o - (v > -.12 ? .075 : .135) * (v + .12) ** 2
const cheekEdge = (o: number, v: number) => o - .082 - .03 * v * v - .20 * Math.pow(Math.max(-v - .30, 0), 1.5)

export function teleostApi(sp: TeleostSpec): BodyApi {
  const { B } = sp, T = curve(sp.top), Bo = curve(sp.bot), Wd = curve(sp.wid), M = sp.mid ? curve(sp.mid) : () => 0, X = sp.ex ? curve(sp.ex) : () => 1
  const cap = sp.cap ?? .035, C = (s: number) => (s >= cap ? 1 : Math.sqrt(Math.max(0, 1 - (1 - s / cap) ** 2)))
  const my = sp.mouth.y
  const top = (s: number) => lerp(my, T(s), C(s)), bot = (s: number) => lerp(my, -Bo(s), C(s)), wid = (s: number) => Wd(s) * C(s)
  const Z = (s: number) => .5 - s * B
  const base = (s: number, phi: number): V3 => {
    const t = top(s), bb = bot(s), m = lerp(my, M(s), smooth(0, .15, s)), sn = Math.sin(phi), cs = Math.cos(phi), e = X(s)
    const y = cs >= 0 ? m + (t - m) * cs : m + (m - bb) * cs
    const kl = sp.keel ? sp.keel * smooth(.88, .96, s) * Math.exp(-(((Math.abs(phi) - PI / 2) / .16) ** 2)) : 0
    return [-Math.sign(sn) * (Math.pow(Math.abs(sn), e) * wid(s) + kl) * B, y * B, Z(s)]
  }
  const gMid = (T(sp.oper) - Bo(sp.oper)) * .5, gHalf = (T(sp.oper) + Bo(sp.oper)) * .5
  const mouthY = (s: number) => my - sp.mouth.drop * s
  const relief = (s: number, y: number, phi: number) => { // y in standard lengths
    let d = 0
    const { len, gap, lip } = sp.mouth
    // jaws: a carved slit with rolled lips
    if (s < len * 1.6) {
      const dy = (y - mouthY(s)) / gap, inside = 1 - smooth(len * .82, len * 1.06, s)
      d -= inside * Math.exp(-(dy * dy) * 1.1) * Math.min(wid(s) * .5, .020)
      d += (1 - smooth(len * .9, len * 1.35, s)) * lip * .44 * Math.exp(-(((Math.abs(dy) - 2.6) / 1.9) ** 2))
    }
    // gill cover: a curved plate whose free edge steps down onto the shoulder, with the L-shaped cheek bone in front of it
    const v = (y - gMid) / gHalf, o = s - operEdge(sp.oper, v), W = wid(sp.oper), gate = smooth(.90, .62, v) * smooth(-1.0, -.78, v)
    d += gate * W * (.046 * smooth(-.13, -.010, o) * (1 - smooth(-.006, .009, o)) - .020 * Math.exp(-(((o - .012) / .008) ** 2)))
    const pc = s - cheekEdge(sp.oper, v), cg = smooth(.42, .22, v) * smooth(-1.0, -.85, v)
    d += cg * W * .022 * (smooth(-.05, -.002, pc) - smooth(0, .009, pc)) * smooth(sp.eye.s * .62, sp.eye.s * .9, s)
    // eye socket
    const ex = s - sp.eye.s, ey = y - sp.eye.y, er = Math.hypot(ex, ey) / sp.eye.r
    d += sp.eye.r * (.16 * Math.exp(-((er - 1.18) ** 2) * 16) - .55 * Math.exp(-((er / .92) ** 6)))
    return d * B
  }
  const normal = (s: number, phi: number): V3 => {
    const e = 1.5e-3, s0 = Math.max(s, .004), du = v3.sub(base(Math.min(s0 + e, 1), phi), base(s0 - e, phi)), dv = v3.sub(base(s0, phi + e * 3), base(s0, phi - e * 3))
    return v3.norm(v3.cross(du, dv))
  }
  const surf = (s: number, phi: number): V3 => { const p = base(s, phi); return s < .003 ? v3.add(p, [0, 0, -sp.mouth.len * .35 * B]) : v3.mad(p, normal(s, phi), relief(s, p[1] / B, phi)) }
  const phiAt = (s: number, y: number) => { const t = top(s), bb = bot(s), m = lerp(my, M(s), smooth(0, .15, s)); return y >= m ? Math.acos(sat((y - m) / Math.max(t - m, 1e-5))) : PI - Math.acos(sat((m - y) / Math.max(m - bb, 1e-5))) }
  return { B, top, bot, wid, surf, phiAt, Z, normal }
}

export function teleostMesh(sp: TeleostSpec, q = 1) {
  const b = new MeshBuilder(), api = teleostApi(sp), { B, top, bot, surf, phiAt, Z, normal } = api, q2 = Math.sqrt(q)
  const n = (k: number, lo: number) => Math.max(lo, Math.round(k * q2))
  const sAt: number[] = [], ml = sp.mouth.len
  const span = (a: number, z: number, c: number, lo: number, pw = 1) => { const m = n(c, lo); for (let i = 0; i < m; i++) sAt.push(a + (z - a) * Math.pow(i / m, pw)) }
  span(0, ml * 1.4, 16, 3, 1.5); span(ml * 1.4, sp.oper - .05, 34, 3); span(sp.oper - .05, sp.oper + .03, 16, 1); span(sp.oper + .03, 1, 44, 4); sAt.push(1)
  const NA = n(48, 5) * 2
  // around the jaws, rows of vertices follow the lip line exactly
  const warp = (s: number, v: number) => { // v 0…1 from back to belly on one side
    const k = 1 - smooth(ml * 1.2, ml * 2.6, s); if (k <= 0) return v * PI
    const pm = phiAt(Math.max(s, .004), sp.mouth.y - sp.mouth.drop * s) / PI, u = Math.abs(1 - 2 * v), w = v < .5 ? pm * (1 - Math.pow(u, 1.5)) : pm + (1 - pm) * Math.pow(u, 1.5)
    return lerp(v, w, k) * PI
  }
  b.grid(sAt.length - 1, NA, (_u, v, i) => {
    const s = sAt[i], sd = v < .5 ? 1 : -1, hv = v < .5 ? v * 2 : 2 - v * 2, phi = warp(s, hv) * sd, p = surf(s, phi)
    const y = p[1] / B, low = smooth(.004, -.02, y - (sp.mouth.y - sp.mouth.drop * s)) * (1 - smooth(ml * .7, ml * 3.2, s))
    return { p, uv: ruv(TR.body, s, 1 - hv), part: PART.body, s: .5 - p[2], morph: [0, -low * ml * .30 * B, -low * ml * .10 * B], pt: [s, Math.abs(phi) / PI, Math.abs(phi) / PI * (top(s) - bot(s)) * 1.25, sd] }
  }, { wrapV: true })
  // tail stock cap is hidden inside the tail fin

  const E = sp.eye
  for (const sd of [1, -1]) {
    const ph = phiAt(E.s, E.y) * sd, c = surf(E.s, ph), nn = normal(E.s, ph), no = v3.norm([nn[0], nn[1] * .5, nn[2] * .6 + .12])
    eye(b, { center: v3.mad(c, no, E.r * B * .24), normal: no, radius: E.r * B, bulge: E.bulge ?? .52, rect: TR.eye, seg: n(28, 6), s: E.s * B })
  }

  const row = (f: FinRow, up: number, part: number, rect: Rect) => {
    const h = curve(f.h), sw = curve(f.sweep), edge = up > 0 ? top : bot, bend = f.bend ?? .12
    finSheet(b, {
      part, rect, nt: n(Math.min(26 + f.rays, 60), 4), nr: n(14, 2),
      P: (t, r) => {
        const s = lerp(f.s0, f.s1, t), rr = r * 1.10 - .10, H = h(t), y0 = edge(s) - up * .004
        const lean = sw(t) * (rr + bend * rr * rr)
        return [0, (y0 + up * rr * H) * B, Z(s) - lean * B]
      },
      thick: (t, r) => (.0065 * (1 - r) ** 1.5 + .0009) * B * (t < (f.spines ?? 0) ? 1.2 : 1),
      rootNormal: (_t, s) => v3.norm([s * up * .7, up * .7, 0]), rootBlend: .2,
    })
  }
  if (sp.dorsal) row(sp.dorsal, 1, PART.dorsal, TR.dorsal)
  if (sp.dorsal2) row(sp.dorsal2, 1, PART.dorsal2, TR.dorsal2)
  if (sp.anal) row(sp.anal, -1, PART.anal, TR.anal)

  { // tail fan
    const back = curve(sp.caudal.tip.map(p => [p[0], p[1]] as [number, number])), yy = curve(sp.caudal.tip.map(p => [p[0], p[2]] as [number, number])), y1 = top(1), y0 = bot(1), cv = sp.caudal.curve ?? .25
    finSheet(b, {
      part: PART.caudal, rect: TR.caudal, nt: n(44, 6), nr: n(20, 3), rBias: .9,
      P: (t, r) => {
        const yb = lerp(y1, y0, t) * .94, k = r, yt = yy(t), bk = back(t)
        const yv = lerp(yb, yt, Math.pow(k, 1 + cv * Math.abs(t - .5) * 2 * .8)) // rays leave straight, then flare
        return [0, yv * B, Z(1) + .055 * B * (1 - r) - bk * B * r]
      },
      thick: (t, r) => (Math.max(.0011, api.wid(1) * .92 * Math.pow(1 - r, 3.2) + .0012)) * B, rootBlend: .25,
      rootNormal: (_t, s) => [-s, 0, 0],
    })
  }

  const fan = (o: { s: number; y: number; base: number; len: Pts; fan: [number, number]; out: number; tilt: number; part: number; rect: Rect; nt: number; nr: number; belly?: boolean; thick: number }) => {
    const f = b.count, fi = b.idx.length, L = curve(o.len), ph = o.belly ? PI * .955 : phiAt(o.s, o.y), c0 = surf(o.s, ph), nr = normal(o.s, ph)
    // plane of the fin: `back` runs along its length, `up` across its base
    const outv = v3.norm([nr[0], nr[1] * .6, 0]), backv = v3.norm(v3.add([0, 0, -Math.cos(o.out)], v3.mul(outv, Math.sin(o.out)))), upv = v3.norm(v3.rot(o.belly ? [0, .15, 1] : [0, 1, .32], backv, o.tilt))
    const c = v3.mad(c0, nr, -.004 * B)
    finSheet(b, {
      part: o.part, rect: o.rect, nt: n(o.nt, 4), nr: n(o.nr, 2), pivot: c, axis: v3.norm(o.belly ? [0, 0, 1] : [0, 1, .3]),
      P: (t, r) => {
        const a = lerp(o.fan[0], o.fan[1], t), rr = r * 1.06 - .06, l = L(t) * rr, d = v3.add(v3.mul(backv, Math.cos(a)), v3.mul(upv, Math.sin(a)))
        const cup = .10 * L(t) * rr * rr * Math.cos((t - .5) * PI) // slight spoon
        return v3.add(v3.add(c, v3.mul(upv, (.5 - t) * o.base * B)), v3.add(v3.mul(d, l * B), v3.mul(outv, cup * B)))
      },
      thick: (t, r) => (o.thick * (1 - r) ** 1.4 + .0008) * B,
    })
    b.mirror(f, fi)
  }
  const P = sp.pec
  fan({ s: P.s, y: P.y, base: P.base, len: P.len, fan: P.fan, out: P.out, tilt: P.tilt ?? 0, part: PART.pectoral, rect: TR.pec, nt: 24, nr: 16, thick: P.thick ?? .006 })
  if (sp.pel) fan({ s: sp.pel.s, y: 0, base: sp.pel.base, len: sp.pel.len, fan: sp.pel.fan, out: sp.pel.out, tilt: 0, part: PART.pelvic, rect: TR.pel, nt: 12, nr: 10, belly: true, thick: .005 })

  if (sp.finlets) for (const up of [1, -1]) for (let i = 0; i < sp.finlets.n; i++) {
    const s = lerp(sp.finlets.s0, sp.finlets.s1, i / (sp.finlets.n - 1)), h = sp.finlets.h * (1 - .4 * i / sp.finlets.n), e = up > 0 ? top(s) : bot(s)
    if (q < .02) continue
    for (const sd of [1, -1]) b.grid(2, 2, (u, v) => ({ p: [sd * .0015 * B * (1 - v) * Math.sin(u * PI), (e - up * .004 + up * h * v) * B, Z(s) - (u * h * 1.1 * (1 - v * .3) + v * h * 1.3) * B], uv: ruv(TR.pel, .2 + u * .5, .2 + v * .6), part: PART.extra, s: s * B, pt: [u, v, 0, sd] }), { flip: sd * up < 0 })
  }
  sp.extra?.(b, api, q)
  return b.build()
}

const f = (x: number) => (x < 0 ? `(${x.toFixed(5)})` : x.toFixed(5))
export interface PaintOpts { scale?: number; scaleH?: number; rough?: number; silver?: number; iris: [string, string]; pupil?: number; clear?: number; rayDepth?: number }
/** Shared anatomy painting; `look` decides colours. */
export function teleostPaint(sp: TeleostSpec, o: PaintOpts, look: string, funcs = '') {
  const rays = (r?: FinRow) => f(r?.rays ?? 10), sc = o.scale ?? .030, gT = curve(sp.top)(sp.oper), gB = curve(sp.bot)(sp.oper), gm = (gT - gB) * .5, gh = (gT + gB) * .5
  return /* glsl */ `
struct Cx { vec2 q; float n1,n2,n3; vec3 sc; vec2 fr; bool fin; float t,r,rows; float seed; float gill; float body; };
${funcs}
void look(Pt p, Cx c, inout Sk k){ ${look} }
void paint(Pt p, inout Sk k){
  const float B=${f(sp.B)}; Cx c; c.seed=uSeed; vec3 P=p.p/B; c.q=vec2((.5-p.p.z)/B,p.p.y/B);
  c.n1=fbm(P*vec3(4.,9.,9.)+uSeed,4); c.n2=fbm(P*vec3(10.,34.,34.)+uSeed*2.,4); c.n3=fbm(P*vec3(20.,110.,110.),3);
  c.fin=p.part!=0&&p.part<7; c.t=p.a; c.r=p.b; c.gill=0.; c.body=0.;
  if(p.part==7){
    float r=length(vec2(p.a,p.b)), an=atan(p.b,p.a), pu=${f((o.pupil ?? .50) * 1.14)};
    float fa=vnoise(vec2(p.a,p.b)*6.+uSeed*3.), fb=vnoise(vec2(an*22.+90.,r*5.+fa*2.))*.55+fa*.45; vec3 A=${o.iris[0]}, C=${o.iris[1]};
    float lit=smoothstep(.98,pu+.02,r); vec3 ir=mix(A*.55,C*.85,sat(lit*lit*.70+(fb-.5)*1.15)); ir*=.75+.5*fa; // fibres of guanine, brightest beside the pupil
    ir*=mix(1.,.26,smoothstep(.20,.92,p.b+.22*abs(p.a)))*mix(1.,.72,smoothstep(.35,.95,-p.b));        // the roof of the iris is dark
    ir=mix(ir,C*1.15,band(r,pu+.022,.006,.014)*.65);
    k.col=mix(vec3(.0018),ir,smoothstep(pu-.012,pu+.022,length(vec2(p.a*.94-.035,p.b)))); k.col*=mix(1.,.16,smoothstep(.90,1.,r));
    k.metal=.7*smoothstep(pu,pu+.05,r)*(1.-smoothstep(.80,.94,r)); k.rough=.10; k.h=0.; k.ao=1.-.55*smoothstep(.84,1.12,r); return; }
  // scales climb over the roots of the unpaired fins, so the join is a ragged scale edge and never a seam
  float ov=p.part==4?.205+.10*abs(p.a-.5)+.035*c.n2:p.part==1||p.part==3?.135+.03*c.n2:0.;
  if(c.fin&&p.b<ov){ c.fin=false; p.arc=p.part==4?p.a*${f((sp.top[sp.top.length - 1][1] + sp.bot[sp.bot.length - 1][1]) * 1.25)}:abs(c.q.y); p.b=p.part==4?p.a:p.part==1?.03:.97; p.a=c.q.x; p.part=0; }
  float rows=10., spn=0.; 
  if(p.part==1){ rows=${rays(sp.dorsal)}; spn=${f(sp.dorsal?.spines ?? 0)}; } if(p.part==2){ rows=${rays(sp.dorsal2)}; spn=${f(sp.dorsal2?.spines ?? 0)}; } if(p.part==3){ rows=${rays(sp.anal)}; spn=${f(sp.anal?.spines ?? 0)}; }
  if(p.part==4) rows=${f(sp.caudal.rays)}; if(p.part==5) rows=${f(sp.pec.rays)}; if(p.part==6) rows=${f(sp.pel?.rays ?? 6)};
  c.rows=rows; float spiny=p.a<spn&&c.fin?1.:0.; c.fr=vec2(0.);
  float gv=(c.q.y-${f(gm)})/${f(gh)}, go=p.a-(${f(sp.oper)}-(gv>-.12?.075:.135)*(gv+.12)*(gv+.12)), gt=smoothstep(.92,.64,gv)*smoothstep(-1.02,-.80,gv);
  k.rough=${f(o.rough ?? .38)};
  if(!c.fin){
    float a=p.a;
    float bodyS=max(smoothstep(-.004,.010,go),smoothstep(.60,.80,gv)*smoothstep(${f(sp.oper * .50)},${f(sp.oper * .72)},a)); // full-sized scales start behind the gill cover and on the nape
    vec2 sq=vec2(a/${f(sc * .88)},p.arc/${f(sc * 1.12)})+vec2(c.n1,c.n2)*.22; c.sc=scaleField(bodyS>.5?sq:sq*1.8+7.);
    if(bodyS<=.5) c.sc=vec3(c.sc.x*.30+.35,mix(.5,c.sc.y,.5),c.sc.z*.22); c.sc.z*=smoothstep(.0,.06,a);
    k.h+=${f((o.scaleH ?? .0010) * 1.15 * sp.B)}*c.sc.x*mix(.55,1.,bodyS)+.00010*c.n3; c.body=bodyS;
    // lateral line: a row of pored scales arching over the gill
    float ll=mix(.40,.50,smoothstep(${f(sp.oper)},.75,a)); float lw=exp(-pow((p.b-ll)/.006,2.))*smoothstep(-.005,.02,go)*step(a,.985)*smoothstep(.55,.35,abs(fract(sq.x)-.5)); k.h-=.0005*lw; c.gill=lw;
  } else {
    c.fr=spiny>.5?vec2(smoothstep(.62,.95,abs(fract(p.a*rows)-.5)*2.),0.):finRays(p.a,p.b,rows,.42);
    c.sc=vec3(.5,.5,0.); k.h+=${f((o.rayDepth ?? .0013) * sp.B)}*c.fr.x*(1.-.55*p.b); k.rough=.42; k.trans=mix(.35,.80,smoothstep(.1,.7,p.b)); }
  look(p,c,k);
  if(!c.fin){
    float a=p.a, y=c.q.y;
    // mouth interior, lip tone
    float dy=(y-(${f(sp.mouth.y)}-${f(sp.mouth.drop)}*a))/${f(sp.mouth.gap)}; float in_=(1.-smoothstep(${f(sp.mouth.len * .80)},${f(sp.mouth.len * 1.02)},a))*exp(-dy*dy*1.6); k.col=mix(k.col,vec3(.030,.010,.010),in_*.95); k.ao*=1.-.7*in_; k.metal*=1.-in_;
    // the shadow under the gill cover's free edge, the soft step of the cheek bone, and the folds between
    float cr=exp(-pow((go-.008)/.0062,2.))*gt; k.col*=1.-.52*cr; k.ao*=1.-.55*cr; k.metal*=1.-.6*cr; k.h+=.0011*gt*smoothstep(-.05,-.004,go)*(1.-smoothstep(-.004,.006,go));
    float cp=a-(${f(sp.oper - .082)}-.03*gv*gv-.20*pow(max(-gv-.30,0.),1.5)), cg=smoothstep(.45,.25,gv)*smoothstep(-1.,-.85,gv)*smoothstep(${f(sp.eye.s * .62)},${f(sp.eye.s * .95)},a); float cc=exp(-pow((cp-.005)/.0065,2.))*cg; k.col*=1.-.17*cc; k.ao*=1.-.22*cc; k.h+=.0006*cg*smoothstep(-.04,-.002,cp)*(1.-smoothstep(-.002,.006,cp));
    float br=smoothstep(-.70,-1.0,gv)*smoothstep(${f(sp.mouth.len * 1.1)},${f(sp.oper * .75)},a)*smoothstep(.02,-.02,go); k.h+=.0005*br*sin((y*1.4-a*.55)*420.); // branchiostegal rays under the throat
    float er=length(vec2(a-${f(sp.eye.s)},y-${f(sp.eye.y)}))/${f(sp.eye.r)}; k.col*=mix(.42,1.,smoothstep(.96,1.12,er)); k.ao*=mix(.5,1.,smoothstep(.9,1.35,er));
    vec2 nq=vec2(a-${f(sp.eye.s * .55)},(y-${f(sp.eye.y * .92 + sp.mouth.y * .08)})*1.4); float no=min(length(nq),length(nq-vec2(.013,.006))*1.25)/.0052; k.col*=mix(.22,1.,smoothstep(.5,1.2,no)); k.h-=.0010*(1.-smoothstep(.3,1.1,no));
    k.rough=sat(k.rough*mix(1.12,.74,c.sc.y)+.08*c.sc.z); k.col*=.93+.12*c.n2+.04*c.n3;
  } else {
    // membrane: thinner between rays, cut between spines, frayed at the edge
    float cut=0.; if(spiny>.5){ float f_=abs(fract(p.a*rows)-.5)*2.; cut=(1.-pow(f_,1.6))*${f(sp.dorsal?.notch ?? .28)}; }
    float edge=1.-cut-.045*vnoise(vec2(p.a*rows*2.,float(p.part)))-.03*(1.-c.fr.x); float soft=.03;
    k.a*=1.-smoothstep(edge-soft,edge,p.b);
    float cl=${f(o.clear ?? .30)}; k.a*=1.-cl*smoothstep(.18,.60,p.b)*(1.-c.fr.x)*(spiny>.5?.5:1.);
    k.col*=.78+.30*c.fr.x+.10*c.n2; k.ao*=mix(.62,1.,smoothstep(.0,.22,p.b));
  }
}`
}
