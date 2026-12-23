import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { curve, lerp, sat, smooth } from '../../core/math'

const PI = Math.PI
// Rhincodon typus, total length = 1. s runs from the lips (0) to the tail tip (1); z = 0.5 − s.
const width = curve([[0, .0615], [.012, .0665], [.03, .072], [.06, .0768], [.10, .0800], [.15, .0818], [.20, .0810], [.28, .0745], [.38, .0675], [.48, .056], [.58, .0405], [.68, .0255], [.76, .0165], [.82, .0112], [.845, .0076], [.870, .0036], [.892, .0005]])
const top = curve([[0, .0135], [.012, .0215], [.03, .029], [.06, .0365], [.10, .0455], [.15, .0545], [.20, .0615], [.28, .069], [.38, .0715], [.46, .068], [.55, .0555], [.65, .0385], [.74, .0265], [.80, .0205], [.835, .0182], [.866, .0118], [.892, .0030]])
const bot = curve([[0, .0165], [.012, .0245], [.03, .0325], [.06, .040], [.10, .0485], [.15, .0555], [.22, .0625], [.32, .0655], [.42, .0605], [.52, .0485], [.62, .0345], [.72, .0225], [.80, .017], [.835, .0142], [.866, .0085], [.892, .0010]])
const exTop = curve([[0, .72], [.08, .80], [.25, .92], [.5, 1.0], [1, 1]])
const exSide = curve([[0, .62], [.08, .74], [.25, .90], [.5, 1.0], [1, 1]])
const GILLS = [.150, .1645, .1785, .1915, .2035]
const RIDGES: [number, (s: number) => number, number, number, number][] = [ // angle(s) in degrees from the back, start, end, height
  [0, () => 0, .10, .43, .0032],
  [1, s => lerp(24, 30, smooth(.12, .5, s)), .115, .70, .0040],
  [2, s => lerp(46, 54, smooth(.12, .5, s)), .105, .72, .0046],
  [3, s => lerp(66, 86, smooth(.12, .62, s)), .100, .86, .0050],
  [4, s => lerp(76, 118, smooth(.30, .55, s)), .30, .60, .0030],
]

function loft(s: number, phi: number): V3 { // phi: 0 back → ±PI belly, + is the animal's right (−x)
  const sn = Math.sin(phi), cs = Math.cos(phi)
  let w = width(s), h = cs >= 0 ? top(s) : bot(s)
  const a = Math.abs(phi) * 180 / PI
  const x = -Math.sign(sn) * Math.pow(Math.abs(sn), exSide(s)) * w
  const y = Math.sign(cs) * Math.pow(Math.abs(cs), exTop(s)) * h
  // keeled caudal peduncle
  const keel = smooth(.66, .78, s) * (1 - smooth(.830, .872, s)) * .0095 * Math.exp(-(((a - 88) / 9) ** 2))
  return [x - Math.sign(sn) * keel, y, .5 - s]
}
function relief(s: number, phi: number) {
  const a = Math.abs(phi) * 180 / PI
  let d = 0
  for (const [k, ang, s0, s1, h] of RIDGES) {
    const da = (k ? a : Math.abs(a)) - ang(s)
    const wd = k === 0 ? 4 : 3.1
    d += h * smooth(s0, s0 + .09, s) * (1 - smooth(s1 - .12, s1, s)) * Math.exp(-((da / wd) ** 2))
    d -= h * .22 * smooth(s0, s0 + .09, s) * (1 - smooth(s1 - .12, s1, s)) * Math.exp(-(((Math.abs(da) - wd * 2.1) / wd) ** 2))
  }
  // gill slits: a raised flap that falls away into a groove
  const ga = smooth(50, 64, a) * (1 - smooth(118, 131, a))
  if (ga > 0) for (let i = 0; i < 5; i++) {
    const c = GILLS[i] + .006 * Math.cos((a - 85) / 40) + .0015
    const x = (s - c) / .0021
    d += ga * (-.0060 * Math.exp(-x * x) + .0011 * Math.exp(-(((s - c + .0052) / .0040) ** 2)))
  }
  // brow above the eye, spiracle pit, muscle swell over the gills
  d += .0032 * Math.exp(-(((s - .040) / .013) ** 2) - (((a - 78) / 13) ** 2))
  d -= .0030 * Math.exp(-(((s - .064) / .0038) ** 2) - (((a - 88) / 4.5) ** 2))
  d += .0022 * Math.exp(-(((s - .125) / .03) ** 2) - (((a - 70) / 30) ** 2))
  return d
}
function surf(s: number, phi: number): V3 {
  const e = 2e-3, p = loft(s, phi)
  const du = v3.sub(loft(s + e, phi), loft(Math.max(s - e, 0), phi)), dv = v3.sub(loft(s, phi + e), loft(s, phi - e))
  return v3.mad(p, v3.norm(v3.cross(du, dv)), relief(s, phi))
}
const END = .892 // tip of the tail stock
const S1 = .062 // where the lips have fully become head
/** lip line; open = 0 shut, 1 wide */
function rim(phi: number, open: number): V3 {
  const sn = Math.sin(phi), cs = Math.cos(phi), side = Math.pow(Math.abs(sn), 2.6)
  const up = cs > 0
  const w = .0595 - (open * .003)
  const x = -Math.sign(sn) * Math.pow(Math.abs(sn), .70) * w
  const arch = Math.pow(Math.abs(cs), .55)
  let y = up ? .0030 + .0028 * arch : .0030 - .0055 * arch
  let z = .5 - .0265 * side - (up ? 0 : .0045 * arch)
  if (open) { y += open * (up ? .0125 * arch : -.049 * arch); z += open * (up ? -.0015 * arch : -.0125 * arch) }
  return [x, y, z]
}
function outer(s: number, phi: number, open: number): V3 {
  if (s >= S1) { const p = surf(s, phi); if (open) return jaw(p, s, phi, open); return p }
  const t = s / S1, p0 = rim(phi, open), p1 = open ? jaw(surf(S1, phi), S1, phi, open) : surf(S1, phi)
  const e = .004, q = open ? jaw(surf(S1 + e, phi), S1 + e, phi, open) : surf(S1 + e, phi), t1 = v3.mul(v3.sub(q, p1), S1 / e * .95)
  const sn = Math.sin(phi), cs = Math.cos(phi), up = cs > 0
  // lips roll outward before sweeping back over the head
  const t0: V3 = [-sn * .020, up ? .056 * Math.abs(cs) : -.050 * Math.abs(cs), .026 * Math.pow(Math.abs(cs), .6) - .030 * Math.pow(Math.abs(sn), 4)]
  const h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t
  const r: V3 = [0, 0, 0]; for (let k = 0; k < 3; k++) r[k] = h00 * p0[k] + h10 * t0[k] + h01 * p1[k] + h11 * t1[k]
  // lip bead and the groove behind it
  const bead = .0021 * Math.exp(-(((t - .07) / .05) ** 2)) - .0011 * Math.exp(-(((t - .20) / .05) ** 2))
  const dir = v3.norm([-sn, cs * 1.0, .35]); const m = v3.mad(r, dir, bead)
  // relief that lives in the head zone (eye brow, spiracle)
  return v3.mad(m, v3.norm([-sn, cs, 0]), relief(s, phi) * smooth(.35, .7, t) * (s < S1 ? 1 - smooth(.8, 1, t) : 1))
}
/** lower jaw and throat drop as the mouth opens */
function jaw(p: V3, s: number, phi: number, open: number): V3 {
  const low = Math.pow(sat(-Math.cos(phi) + .25) / 1.25, 1.2), k = (1 - smooth(.02, .26, s)) * low * open
  const up = Math.pow(sat(Math.cos(phi)), 1.3) * (1 - smooth(0, .12, s)) * open
  return [p[0] * (1 + .05 * k), p[1] - .046 * k + .010 * up, p[2] - .010 * k]
}

const R = {
  body: [0, .40, 1, 1] as Rect, mouth: [0, 0, .34, .20] as Rect, eye: [.36, .01, .46, .11] as Rect,
  caudal: [0, .22, .30, .39] as Rect, pecTop: [.31, .22, .50, .39] as Rect, pecBot: [.51, .22, .70, .39] as Rect,
  remora: [.50, .02, .74, .18] as Rect, dorsal: [.71, .22, .85, .39] as Rect, dorsal2: [.86, .31, .92, .39] as Rect, anal: [.86, .22, .92, .30] as Rect, pelvic: [.93, .22, .995, .39] as Rect,
}

export function whaleSharkMesh(q = 1) {
  const b = new MeshBuilder()
  // rings crowd around the lips, the gills and the tail stock
  const sAt: number[] = []
  const span = (a: number, z: number, step: number, incl = false) => { const n = Math.max(1, Math.round((z - a) / (step / q))); for (let i = 0; i < n; i++) sAt.push(a + (z - a) * i / n); if (incl) sAt.push(z) }
  span(0, .012, .0014); span(.012, S1, .0032); span(S1, .142, .0052); span(.142, .212, .0017); span(.212, .72, .0078); span(.72, END, .0060, true)
  const NA = Math.round(176 * Math.sqrt(q) / 2) * 2, rows = sAt.length - 1
  // belly seam: v = 0 belly → .5 back → 1 belly
  let arc: number[][] = sAt.map(s => { const a = [0]; let p = loft(Math.max(s, .01), 0); for (let j = 1; j <= NA / 2; j++) { const n = loft(Math.max(s, .01), j / (NA / 2) * PI); a.push(a[j - 1] + v3.len(v3.sub(n, p))); p = n } return a })
  b.grid(rows, NA, (u, v, i, j) => {
    const s = sAt[i], phi = (v - .5) * 2 * PI + (j === 0 || j === NA ? 0 : 0)
    const p = outer(s, phi, 0), o = s < .30 ? outer(s, phi, 1) : p
    const c = Math.abs(j - NA / 2)
    return { p, uv: ruv(R.body, s / END, v), part: PART.body, s: .5 - p[2], morph: v3.sub(o, p), pt: [s, Math.abs(phi) / PI, arc[i][c], phi < 0 ? 1 : -1] }
  })
  // mouth cavity: from the lips inward to a dark throat, lined with filter pads
  const MR = Math.round(16 * Math.sqrt(q))
  b.grid(MR, NA, (u, v) => {
    const phi = (v - .5) * 2 * PI, sn = Math.sin(phi), cs = Math.cos(phi)
    const f = (open: number): V3 => {
      const cl = 1 - smooth(.72, 1, u)
      const r = rim(phi, open), deep = u * .17
      const k = smooth(0, .25, u)
      const hy = lerp(cs > 0 ? .0075 : .010, cs > 0 ? .024 : .036, open), wx = .062
      const inner: V3 = [-Math.sign(sn) * Math.pow(Math.abs(sn), .8) * wx * (1 - u * .45) * cl, (cs * hy) * (1 - u * .35) * cl - .004 - open * .012 * (1 - u), .5 - .012 - deep]
      const m = v3.mix(r, inner, k); m[2] = lerp(r[2], inner[2], Math.sqrt(k)); return m
    }
    const p = f(0)
    return { p, uv: ruv(R.mouth, u, v), part: PART.mouth, morph: v3.sub(f(1), p), pt: [u, Math.abs(phi) / PI, 0, Math.sign(phi)] }
  }, { flip: true })

  // eyes
  for (const sd of [1, -1]) {
    const phi = sd * 96 / 180 * PI, c = outer(.0405, phi, 0), n = v3.norm([-sd * 1, .02, .10])
    eye(b, { center: v3.mad(c, n, -.0012), normal: n, radius: .0056, bulge: .62, rect: R.eye, seg: Math.round(28 * Math.sqrt(q)), s: .04 })
  }

  // ---- fins
  const q2 = Math.sqrt(q)
  const wing = (o: { part: number; rect: Rect; rect2?: Rect; root: V3; out: V3; back: V3; len: number; le: [number, number][]; te: [number, number][]; th: number; nt: number; nr: number; pivot?: V3; axis?: V3; rootN?: (t: number, s: number) => V3; droop?: number }) => {
    const le = curve(o.le), te = curve(o.te), n0 = v3.cross(o.out, o.back)
    finSheet(b, {
      part: o.part, rect: o.rect, sideUV: o.rect2, nt: Math.round(o.nt * q2), nr: Math.round(o.nr * q2), pivot: o.pivot, axis: o.axis, rBias: .9,
      P: (t, r) => {
        const rr = r * 1.10 - .10, L = le(rr), T = te(rr), c = lerp(L, T, t), dr = (o.droop ?? 0) * rr * rr
        return v3.add(v3.add(o.root, v3.mul(o.out, rr * o.len)), v3.add(v3.mul(o.back, c), v3.mul(n0, dr)))
      },
      thick: (t, r) => {
        const rr = r * 1.10 - .10, c = te(rr) - le(rr)
        const air = 1.6 * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) * 5 * .5
        return Math.max(c * o.th * (air + .10 * (1 - t)) * (1 + 1.7 * Math.exp(-Math.max(rr, 0) * 13)), .00035)
      },
      rootNormal: o.rootN, rootBlend: .20,
    })
  }
  const pv = surf(.238, 116 / 180 * PI)
  { // pectorals (built on the right, then mirrored)
    const f = b.count, fi = b.idx.length
    const out = v3.norm([-.86, -.36, -.18]), back = v3.norm(v3.sub([0.10, -.10, -1], v3.mul(out, v3.dot([0.10, -.10, -1], out))))
    wing({ part: PART.pectoral, rect: R.pecTop, rect2: R.pecBot, root: v3.add(pv, [.006, .004, .036]), out, back, len: .172, th: .105, nt: 34, nr: 44, droop: .016,
      le: [[-.1, -.004], [0, 0], [.2, .012], [.45, .036], [.7, .070], [.88, .108], [.96, .131], [1, .146]],
      te: [[-.1, .082], [0, .078], [.12, .071], [.3, .072], [.5, .085], [.7, .106], [.88, .131], [.96, .144], [1, .1475]],
      pivot: pv, axis: v3.norm(back), rootN: (t, s) => v3.norm([-.75, s > 0 ? .55 : -.75, 0]) })
    b.mirror(f, fi)
  }
  wing({ part: PART.dorsal, rect: R.dorsal, root: [0, .0655, .5 - .425], out: [0, 1, 0], back: [0, 0, -1], len: .087, th: .10, nt: 26, nr: 26,
    le: [[-.1, -.010], [0, 0], [.3, .024], [.6, .046], [.85, .067], [.95, .080], [1, .092]], te: [[-.1, .112], [0, .112], [.10, .112], [.18, .101], [.4, .094], [.7, .094], [.9, .0975], [1, .0985]],
    rootN: (t, s) => v3.norm([s * .55, .85, 0]) })
  wing({ part: PART.dorsal2, rect: R.dorsal2, root: [0, .0345, .5 - .655], out: [0, 1, 0], back: [0, 0, -1], len: .034, th: .11, nt: 16, nr: 14,
    le: [[-.1, -.004], [0, 0], [.5, .017], [.85, .030], [1, .040]], te: [[-.1, .042], [0, .043], [.14, .046], [.3, .038], [.7, .039], [1, .0425]], rootN: (t, s) => v3.norm([s * .6, .8, 0]) })
  wing({ part: PART.anal, rect: R.anal, root: [0, -.028, .5 - .672], out: [0, -1, 0], back: [0, 0, -1], len: .034, th: .11, nt: 16, nr: 14,
    le: [[-.1, -.004], [0, 0], [.5, .017], [.85, .030], [1, .040]], te: [[-.1, .038], [0, .039], [.14, .043], [.3, .036], [.7, .038], [1, .0425]], rootN: (t, s) => v3.norm([-s * .6, -.8, 0]) })
  { const f = b.count, fi = b.idx.length, r0 = surf(.555, 140 / 180 * PI)
    const out = v3.norm([-.55, -.72, -.35]), back = v3.norm(v3.sub([0, 0, -1], v3.mul(out, v3.dot([0, 0, -1], out))))
    wing({ part: PART.pelvic, rect: R.pelvic, root: v3.add(r0, [.002, .003, .02]), out, back, len: .047, th: .10, nt: 16, nr: 14, pivot: r0, axis: back,
      le: [[-.1, -.002], [0, 0], [.5, .012], [.85, .024], [1, .034]], te: [[-.1, .044], [0, .044], [.3, .037], [.7, .036], [1, .037]], rootN: (t, s) => v3.norm([-.5, s > 0 ? .2 : -.85, 0]) })
    b.mirror(f, fi) }
  { // caudal: one crescent, lower tip (r=0) to upper tip (r=1)
    const yC = curve([[0, -.098], [.12, -.078], [.28, -.040], [.40, -.012], [.47, .002], [.54, .014], [.68, .058], [.86, .128], [1, .176]])
    const le = curve([[0, .925], [.12, .893], [.28, .850], [.40, .815], [.47, .800], [.54, .808], [.68, .850], [.86, .925], [1, .9905]])
    const te = curve([[0, .9285], [.10, .925], [.22, .910], [.36, .898], [.47, .893], [.56, .900], [.70, .925], [.86, .965], [.95, .987], [1, .996]])
    finSheet(b, { part: PART.caudal, rect: R.caudal, nt: Math.round(34 * q2), nr: Math.round(72 * q2),
      P: (t, r) => [0, yC(r), .5 - lerp(le(r), te(r), t)],
      thick: (t, r) => { const c = te(r) - le(r), m = Math.exp(-(((r - .47) / .10) ** 2)); return Math.max(c * .052 * Math.sqrt(t) * (1 - t) * 2.1 + m * .0100 * (1 - smooth(.0, .75, t)), .00035) },
      rootNormal: undefined })
  }
  // remoras ride under the chest and along the flank; only close-up meshes carry them
  if (q > .5) for (const [s, deg, len, tw] of [[.300, 158, .058, .10], [.345, -171, .046, -.16], [.600, 112, .040, .05]] as const) {
    const ph = deg / 180 * PI, c = surf(s, ph), e = 3e-3, back = v3.norm(v3.sub(surf(s + e, ph), surf(s - e, ph))), nn = v3.norm(v3.cross(v3.sub(surf(s + e, ph), surf(s - e, ph)), v3.sub(surf(s, ph + e), surf(s, ph - e)))), side = v3.cross(nn, back)
    const dir = v3.norm(v3.mad(back, side, tw)), sd = v3.cross(nn, dir), hw = curve([[0, .030], [.05, .062], [.2, .074], [.45, .062], [.75, .030], [.92, .010], [1, .006]]), hh = curve([[0, .018], [.05, .044], [.2, .062], [.45, .064], [.75, .036], [.90, .014], [1, .010]])
    b.grid(16, 12, (u, v) => { // lying on its sucker, belly outward
      const a = v * PI * 2, w = hw(u) * len, h = hh(u) * len, tail = smooth(.86, 1, u) * .10 * len, y = Math.cos(a), lift = .010 * len + .10 * len * u * u
      return { p: v3.add(v3.add(c, v3.mul(dir, u * len)), v3.add(v3.mul(sd, Math.sin(a) * (w + tail)), v3.mul(nn, lift + h + y * h))), uv: ruv(R.remora, u, v), part: PART.body, pt: [u, y, 0, 3], s: s + u * len }
    }, { wrapV: true, flip: true })
  }
  return b.build()
}

export const whaleSharkPaint = /* glsl */ `
// one layer of rounded spots on a jittered lattice; returns 0..1 coverage
float gFray=0.; // how far spot outlines wander here
float spots(vec2 q, float r0, float r1, float jit, float seed){
  vec2 i=floor(q), f=q-i; float m=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y); vec3 h=hash33(vec3(i+g,seed)); vec2 d=g+.5+(h.xy-.5)*jit-f;
    float a=h.z*6.28; d=rot2(a)*d; d.x*=mix(.8,1.15,h.x); float r=mix(r0,r1,h.y*h.y*.6+h.z*.4);
    float e=length(d)+gFray*r; m=max(m,(1.-smoothstep(r*.62,r*1.22,e))*(.62+.38*h.x)*(.86+.14*smoothstep(r,.0,e))); }
  return m;
}
void paint(Pt p, inout Sk k){
  vec3 dark=vec3(.046,.066,.088), mid=vec3(.090,.118,.142), pale=vec3(.60,.64,.60), belly=vec3(.70,.73,.71);
  if(uSkin==1){ dark=vec3(.20,.21,.22); mid=vec3(.34,.35,.36); pale=vec3(.92,.90,.84); belly=vec3(.93,.92,.90); }
  if(uSkin==2){ dark=vec3(.012,.018,.040); mid=vec3(.028,.040,.075); pale=vec3(.42,.72,.86); belly=vec3(.30,.40,.52); }
  if(uSkin==3){ dark=vec3(.16,.075,.030); mid=vec3(.28,.14,.055); pale=vec3(.95,.74,.38); belly=vec3(.92,.80,.60); }
  vec3 P=p.p*vec3(1.,1.,1.); float sd=uSeed*13.1, sa=p.arc*p.side;
  float n1=fbm(P*22.+sd,4), n2=fbm(P*90.+sd,4), n3=fbm(P*420.,3);
  k.rough=.56+.10*n2; k.trans=0.; gFray=.55*n2+.35*n3;
  if(p.side>2.){ float u=p.a, v=p.b; vec3 c=mix(vec3(.13,.145,.15),vec3(.045,.050,.055),smoothstep(-.4,.5,v)); c=mix(c,vec3(.30,.33,.33),band(v,.05,.10,.12)*.5); c*=.85+.3*vnoise(vec2(u*40.,v*5.)); float ey=length(vec2((u-.10)*3.2,v-.05))/.16; c=mix(vec3(.01),c,smoothstep(.55,.9,ey)); k.col=mix(c,vec3(.55),smoothstep(.93,1.,u)*.4); k.rough=.42; return; }
  float fine=vnoise(P*620.)*.5+vnoise(P*330.)*.5;   // dermal denticles
  k.h=.00006*fine+.00020*n2*.5;
  if(p.part==7){ // eye: small, dark, with a faint ring
    float r=length(vec2(p.a,p.b)); float an=atan(p.b,p.a);
    vec3 iris=mix(vec3(.030,.030,.028),vec3(.085,.080,.066),smoothstep(.50,.80,r)*(.5+.5*vnoise(vec2(an*11.,r*6.))));
    float pr=length(vec2(p.a*.86,p.b)); k.col=mix(vec3(.003),iris,smoothstep(.46,.52,pr)); k.col=mix(k.col,vec3(.075,.085,.090),band(r,.74,.04,.07)*.45); k.col=mix(k.col,vec3(.030,.040,.050),smoothstep(.76,.90,r)); k.rough=.07; k.h=0.; k.ao=1.-smoothstep(.85,1.1,r)*.6; return; }
  if(p.part==8){
    float u=p.a; vec3 c=mix(vec3(.30,.27,.27),vec3(.11,.09,.10),smoothstep(0.,.5,u));
    float rib=smoothstep(.2,.9,abs(fract(p.b*46.)-.5)*2.); float ring=smoothstep(.3,.9,abs(fract(u*14.)-.5)*2.);
    k.col=c*(.75+.35*n1)*(1.-.45*rib*smoothstep(.18,.4,u)); k.h=.0010*(1.-rib)*smoothstep(.18,.4,u)+.0004*ring; k.rough=.38; float dk=smoothstep(.02,.55,u); k.col*=mix(1.,.05,dk); k.ao=mix(.7,.0,dk); return; }
  if(p.part==0){
    float s=p.a, ang=p.b*180.;
    // countershading: white belly, edge wandering through the flank
    float edge=mix(118.,112.,smoothstep(.1,.4,s))+7.*fbm(vec3(s*26.,sd,1.),3)+3.*n1; edge+=10.*smoothstep(.62,.80,s); edge-=8.*(1.-smoothstep(.0,.06,s));
    float bel=smoothstep(edge-7.,edge+11.,ang);
    vec3 base=mix(dark,mid,smoothstep(20.,112.,ang)*.75+n1*.35);
    base=mix(base,dark*.8,smoothstep(.05,.5,n2)*.35);
    // the checkerboard: columns of spots divided by thin pale bars, with fainter stripes along the back
    float girth=mix(.62,1.,smoothstep(.0,.30,s))*mix(1.,.42,smoothstep(.42,.80,s));
    vec2 warp=vec2(fbm(P*15.+sd,3),n1*.9)*.62;
    float U=s/.0222, Vv=sa/(.0205*girth)+.5; vec2 q=vec2(U,Vv)+warp;
    float grid=smoothstep(.155,.215,s);
    float rowFade=1.-smoothstep(.75,1.,bel);
    vec2 fq=fract(q); float dv=abs(fq.x-.0); dv=min(dv,1.-dv);
    float barN=.55+.45*vnoise(vec3(q.x*.5+.5,q.y*.55,sd));
    float bars=(1.-smoothstep(.030,.095,dv/(.45+.9*barN)))*smoothstep(.55,.80,barN);
    float dh=min(fq.y,1.-fq.y); float strp=(1.-smoothstep(.03,.10,dh))*smoothstep(.55,.85,vnoise(vec3(q.x*.35,floor(q.y+.5)*3.1,sd+4.)))*smoothstep(110.,60.,ang);
    float sp=spots(q,.12,.27,.60,sd);
    // head: a dense starfield of small dots
    float hs=spots(vec2(s,sa)/.0105+warp*.8,.17,.33,.85,sd+5.); float hs2=spots(vec2(s,sa)/.0062+3.3,.10,.26,.95,sd+8.)*.75;
    float head=max(hs,hs2*step(.35,vnoise(P*60.+3.)));
    float pat=mix(head,max(sp,max(bars*.55,strp*.34)),grid);
    float tailDots=spots(vec2(s,sa)/.0088+warp,.15,.30,.8,sd+6.); pat=mix(pat,tailDots,smoothstep(.70,.79,s));
    pat*=.80+.35*vnoise(P*150.+sd);
    // spots have a soft darker halo
    float halo=spots(q,.24,.42,.60,sd)*grid; base*=1.-.22*halo;
    vec3 c=mix(base,pale,sat(pat)*rowFade*.86);
    c=mix(c,belly*(.90+.16*n1)-vec3(.05,.03,.01)*smoothstep(.1,.5,n2),bel);
    // gill slits, lips, spiracle
    float ga=smoothstep(51.,64.,ang)*(1.-smoothstep(116.,130.,ang)); float gl=0.;
    float gs[5]; gs[0]=.150; gs[1]=.1645; gs[2]=.1785; gs[3]=.1915; gs[4]=.2035;
    for(int i=0;i<5;i++){ float gx=s-(gs[i]+.006*cos((ang-85.)/40.)+.0015); gl+=exp(-gx*gx/(.0017*.0017)); }
    c=mix(c,vec3(.018,.014,.016),sat(gl*ga*1.15)); k.ao*=1.-.6*sat(gl*ga);
    float lip=1.-smoothstep(.0008,.0042,s); c=mix(c,vec3(.115,.120,.130)*(1.+n1*.5),lip*.85); float jaw=smoothstep(.022,.004,s)*bel; c=mix(c,vec3(.30,.31,.32)*(1.+n2*.5),jaw*.55);
    float cr=exp(-pow((s-.0075)/.0022,2.)); c*=1.-.35*cr; k.h-=.0009*cr;
    float spi=length(vec2((s-.064)/.0032,(ang-88.)/4.)); c=mix(vec3(.01),c,smoothstep(.7,1.15,spi));
    float eyeR=length(vec2((s-.0405)/.0085,(ang-96.)/9.5)); c*=mix(.42,1.,smoothstep(.75,1.35,eyeR)); k.ao*=mix(.6,1.,smoothstep(.7,1.2,eyeR));
    float nos=length(vec2((s-.0045)/.0032,(abs(ang)-56.)/7.)); c*=mix(.25,1.,smoothstep(.6,1.2,nos)); k.h-=.0012*(1.-smoothstep(.3,1.1,nos));
    // a life lived: scratches and pale remora marks
    vec2 sq=rot2(.35)*vec2(s*95.,sa*260.)+sd; // belly: clouded grey in the folds, stained and scuffed, never paper white
    float cl_=fbm(P*vec3(20.,20.,9.)+sd+3.,4); c=mix(c,mid*2.1,bel*smoothstep(-.05,.45,cl_)*.42); float tr=ridged(vec3(sa*60.,s*5.,sd),2); c*=1.-.10*bel*smoothstep(.45,.75,tr);
    float bs=spots(vec2(s,sa)/.016+warp,.05,.16,.95,sd+11.); c=mix(c,mid*1.4,bs*bel*.35*smoothstep(150.,120.,ang));
    float scr=smoothstep(.972,.995,vnoise(vec3(sq.x*.35,sq.y*2.2,sd)))*smoothstep(.45,.7,vnoise(P*28.+sd)); c=mix(c,pale*.8,scr*.35*(1.-bel));
    // skin folds
    k.h+=.0007*ridged(vec3(s*46.,sa*22.,sd),3)*smoothstep(.10,.18,s)*.6;
    k.h+=.00016*sat(pat)*rowFade; k.col=c; k.rough=mix(k.rough,.50,bel); return;
  }
  // fins
  float t=p.a, r=p.b; bool under=p.part==5&&p.side<0.;
  vec3 base=mix(dark,mid,.35+n1*.5);
  vec2 fq=vec2(p.p.x*1.15+p.p.y,p.p.z)/.0145; if(p.part==5) fq=vec2(r*.18,t*mix(.085,.02,r))/.0135;
  float sp=spots(fq+vec2(n1,n2)*.5,.12,.29,.85,float(p.part)*3.+uSeed);
  vec3 c=mix(base,pale,sp*.80);
  if(p.part==4){ float lo=smoothstep(.46,.30,r); c=mix(c,mix(base*1.7,belly,.25),lo*.35); }
  if(under||p.part==3||(p.part==6)) c=mix(c,belly*(.86+.2*n1),under?.86:.45);
  float te=smoothstep(.72,1.,t); c=mix(c,dark*.8,te*.45);
  float ragged=smoothstep(.0,.35,vnoise(vec2(r*90.,float(p.part)))-.62)*smoothstep(.93,1.,t); c=mix(c,pale*.5,ragged*.5);
  k.h+=.00012*n2;   // plain gristle and hide: a shark's fins show no rays
  k.trans=.10*te; k.col=c; k.rough=.55+.08*n2;
}
`
