import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { curve, lerp, sat, smooth } from '../../core/math'

// Mobula birostris. Unit = wingspan. x spans −.5….5, +z is forward. The animal is one continuous
// wing: sections run nose-to-tail at each span position, and near the middle the leading edge
// opens into the mouth.
const PI = Math.PI
const LE = curve([[0, .196], [.03, .1968], [.06, .1984], [.074, .1992], [.084, .1968], [.093, .1880], [.102, .1735], [.111, .1565], [.121, .1395], [.134, .1240], [.15, .1120], [.19, .0985], [.24, .0755], [.29, .0465], [.34, .0115], [.385, -.027], [.42, -.060], [.455, -.093], [.48, -.1165], [.494, -.1295], [.5, -.1355]])
// the same edge without the notch behind the head: keeps the back smooth where torso meets wing
const LR = curve([[0, .196], [.03, .1968], [.06, .1984], [.074, .1992], [.092, .1915], [.11, .1730], [.15, .1360], [.19, .1080], [.24, .0785], [.29, .0480], [.34, .0120], [.385, -.0265], [.42, -.060], [.455, -.093], [.48, -.1165], [.494, -.1295], [.5, -.1355]])
const TE = curve([[0, -.278], [.007, -.272], [.018, -.257], [.045, -.232], [.075, -.204], [.11, -.176], [.16, -.146], [.21, -.126], [.26, -.114], [.31, -.108], [.36, -.108], [.40, -.111], [.44, -.118], [.47, -.126], [.49, -.1325], [.5, -.1345]])
const TOP = curve([[0, .0600], [.03, .0585], [.06, .0535], [.09, .0455], [.12, .0362], [.16, .0268], [.21, .0190], [.28, .0125], [.36, .0074], [.44, .0036], [.49, .0012], [.5, .0006]])
const BOT = curve([[0, .0400], [.03, .0392], [.06, .0368], [.09, .0318], [.12, .0245], [.16, .0170], [.21, .0112], [.28, .0070], [.36, .0040], [.44, .0020], [.49, .0009], [.5, .0005]])
// the tail: radius and centre height against distance behind the middle of the body
const TR = curve([[-.190, .0150], [-.225, .0118], [-.255, .0080], [-.285, .0052], [-.320, .0034], [-.380, .0022], [-.470, .0013], [-.545, .0005]].map(([z, r]) => [-z, r] as [number, number]))
const TY = curve([[.190, .0080], [.225, .0065], [.262, .0040], [.300, .0030], [.400, .0010], [.545, -.0040]])
const smax = (a: number, b: number, k: number) => .5 * (a + b + Math.sqrt((a - b) ** 2 + k * k))
const MOUTH_W = .0830
/** centre x, z and half-length of each gill slit */
const gill = (i: number): V3 => [.0555 - i * .0050, .104 - i * .0245, .0300 - i * .0030]

// thickness along a section, c = 0 leading edge → 1 trailing edge
function foil(c: number, x: number) {
  const mid = 1 - smooth(.03, .16, x)
  const a = 2.96 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4) * 1.70 // wing
  const b = Math.pow(Math.sin(PI * Math.pow(sat(c), .62)), .70)                                             // torso: full through the shoulders
  return Math.max(lerp(a, b, mid), 0)
}
const chordZ = (x: number, c: number) => lerp(LE(x), TE(x), c)

const R = {
  top: [0, .5, 1, 1] as Rect, bot: [0, 0, 1, .5] as Rect,
  // the planform leaves its rectangle's corners empty; everything else is tucked in there
  lobe: [.005, .87, .115, .995] as Rect, lobe2: [.125, .905, .235, .995] as Rect, mouth: [.80, .90, .995, .995] as Rect,
  eye: [.925, .80, .995, .87] as Rect, tail: [.005, .505, .30, .55] as Rect, dorsal: [.93, .505, .995, .57] as Rect, pelvic: [.005, .005, .065, .06] as Rect, pelvic2: [.07, .005, .13, .06] as Rect, 
}
const LOBE = (() => { const ax = v3.norm([-.06, -.13, 1]), r: V3 = [-.45, -1, -.05]; return { root: [-.0790, .0080, .168] as V3, ax, acr: v3.norm(v3.sub(r, v3.mul(ax, v3.dot(r, ax)))) } })()
const Z0 = .22, Z1 = -.28 // z range mapped to the texture
const planar = (x: number, z: number, topSide: boolean): [number, number] => ruv(topSide ? R.top : R.bot, x + .5, (z - Z1) / (Z0 - Z1))

/** Outer skin: x = signed span, c = chord fraction, side = +1 back, −1 belly. */
function skin(x: number, c: number, side: number): V3 {
  const ax = Math.abs(x), z = chordZ(ax, c)
  // the section starts at the true edge, then settles onto the un-notched one, so both faces always meet
  const f = foil(lerp(c, sat((LR(ax) - z) / (LR(ax) - TE(ax))), smooth(0, .16, c)), ax)
  let y = side > 0 ? f * TOP(ax) : -f * BOT(ax)
  // the rump closes round the root of the tail instead of ending in front of it
  if (z < -.17 && ax < .05) {
    const r = TR(-z) * 1.05, e = Math.sqrt(Math.max(1 - (ax / (r * 1.25)) ** 2, 0)) * r * .92, cy = TY(-z) * smooth(0, .004, e), kf = .007 * (1 - smooth(.012, .045, ax)) * smooth(-.17, -.22, z) * sat((1 - c) / .10)
    y = side > 0 ? smax(y, cy + e, kf) : -smax(-y, e - cy, kf)
  }
  // wings leave the body slightly raised, tips droop a touch: a relaxed glide
  y += .020 * smooth(.08, .30, ax) - .030 * smooth(.30, .5, ax) ** 1.4 + .004 * smooth(.05, .2, ax)
  // head: flattened on top, jutting shelf over the mouth
  const head = (1 - smooth(.06, .115, ax)) * (1 - smooth(.0, .26, c))
  y += lerp(-.0065, side > 0 ? -.013 : .011, smooth(0, .08, c)) * head // both faces leave the lip line together
  // the head corner swells into the horn's fleshy root and, just behind it, round the eye
  const lipEdge = Math.sqrt(sat(c / .045)), g = (x0: number, z0: number, rx: number, rz: number) => Math.exp(-(((ax - x0) / rx) ** 2) - (((z - z0) / rz) ** 2))
  y += lipEdge * (side > 0 ? .0125 * g(.081, .180, .017, .030) + .0075 * g(.101, .152, .018, .030) : -.0100 * g(.081, .180, .016, .030) - .0060 * g(.101, .152, .017, .028))
  // spine and shoulder relief on the back; belly gill region on the underside
  if (side > 0) {
    y += .0030 * Math.exp(-((ax / .010) ** 2)) * smooth(.35, .6, c) * (1 - smooth(.9, 1, c))
    y += .0035 * Math.exp(-(((ax - .070) / .022) ** 2) - (((c - .30) / .18) ** 2))
    y -= .0022 * Math.exp(-(((ax - .108) / .016) ** 2) - (((c - .45) / .28) ** 2))
  } else {
    // five gill slits each side, curving across the chest
    for (let i = 0; i < 5; i++) {
      const [xc, zc, L] = gill(i), dx = (ax - xc) / L, zz = z - (zc + .011 * dx - .008 * dx * dx)
      if (Math.abs(dx) < 1.3) {
        const w = 1 - smooth(.75, 1.15, Math.abs(dx)), t = zz / .0026
        y += w * (.0024 * Math.exp(-t * t) - .0013 * Math.exp(-(((zz - .0058) / .0042) ** 2)))
      }
    }
    // the gill basket swells, the gut hangs between two furrows, and the wing muscles start in a ridge
    y -= .0032 * Math.exp(-(((ax - .042) / .040) ** 2) - (((z - .055) / .075) ** 2)) + .0030 * Math.exp(-((ax / .030) ** 2) - (((z + .12) / .07) ** 2))
    y += .0022 * Math.exp(-(((ax - .088) / .010) ** 2)) * smooth(.12, .02, z) * smooth(-.22, -.10, z)
  }
  return [x, y, z]
}

/** Lip outline and mouth interior. u: 0 lip → 1 throat. */
function mouthSkin(x: number, u: number, side: number, open: number): V3 {
  open = lerp(.14, 1, open) // never quite shut: water runs through as it cruises
  const ax = Math.abs(x), k = Math.pow(sat(1 - (ax / MOUTH_W) ** 2), .5)
  const lip = skin(x, 0, side), z0 = LE(ax) - (side < 0 ? .012 * k : 0)
  const kj = Math.pow(k, .62), hUp = (.0085 + .008 * open) * kj, hLo = (.0085 + .040 * open) * kj
  const depth = .115 * k * u
  const bulge = Math.sin(Math.min(u * 2.2, 1) * PI / 2)
  const y0 = lerp(lip[1], -.0065, smooth(0, .4, k)) // both lips hang from one line across the head
  const shut = 1 - smooth(.55, 1, u), ym = lerp(-.0065, y0, shut) // roof and floor meet at the back of the throat
  const y = side > 0 ? ym + hUp * (.60 + .40 * bulge) * (1 - .45 * u * u) * shut : ym - hLo * (.62 + .38 * bulge) * (1 - .45 * u * u) * shut
  return [x * (1 - .25 * u * u), y - .004 * u, z0 - depth]
}

/** The eye looks out sideways and a little forward from the edge of the head corner. */
const EYE = (() => {
  const x = .1085, e = .003, z = LE(x), sl = (LE(x + e) - LE(x - e)) / (2 * e), n = v3.norm([sl, .16, 1].map((v, i) => (i === 0 ? v * 1 : v)) as V3)
  const y = (skin(x, .03, 1)[1] + skin(x, .03, -1)[1]) / 2 + .0035
  return { c: [-x, y, z] as V3, n: v3.norm([-Math.abs(n[0]), n[1], n[2]]) as V3, r: .0074 }
})()
/** Lids: the skin rises round the eyeball and dips beneath it. */
function lids(p: V3): V3 {
  const s = p[0] < 0 ? 1 : -1, v: V3 = [p[0] * s - EYE.c[0], p[1] - EYE.c[1], p[2] - EYE.c[2]], h = v3.dot(v, EYE.n), r = Math.sqrt(Math.max(v3.dot(v, v) - h * h, 0)); if (r > .035 || Math.abs(h) > .03) return p
  const d = (.0030 * Math.exp(-((r / .017) ** 2)) + .0017 * Math.exp(-(((r - .0088) / .0026) ** 2)) - .0050 * Math.exp(-((r / .0058) ** 4))) * Math.exp(-((Math.min(h, 0) / .014) ** 2))
  return [p[0] + EYE.n[0] * d * s, p[1] + EYE.n[1] * d, p[2] + EYE.n[2] * d]
}

export function mantaMesh(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q)
  // span stations, denser across the head and toward the tips
  const half: number[] = []
  const span = (a: number, z: number, n: number) => { n = Math.max(2, Math.round(n * q2)); for (let i = 0; i < n; i++) half.push(a + (z - a) * i / n) }
  span(0, .078, 22); span(.078, .112, 22); span(.112, .20, 16); span(.20, .44, 26); span(.44, .488, 9); span(.488, .5, 6); half.push(.5)
  const xs = [...half.slice(1).reverse().map(v => -v), ...half]
  const NC = Math.round(64 * q2)
  const cAt = (j: number) => { const t = j / NC; return Math.pow(t, 1.75) * .72 + t * .28 } // crowded at the leading edge
  const lipOf = (x: number, side: number, open: number) => mouthSkin(x, 0, side, open)
  const faces = [1, -1].map(side =>
    b.grid(xs.length - 1, NC, (_u, _v, i, j) => {
      const x = xs[i], c = cAt(j), ax = Math.abs(x)
      const f = (open: number): V3 => {
        const p = skin(x, c, side)
        if (ax < MOUTH_W && c < .22) { // lips part: skin near the leading edge follows the lip line
          const l = lipOf(x, side, open), k = 1 - smooth(0, .22, c), s0 = skin(x, 0, side)
          p[1] += (l[1] - s0[1]) * k; p[2] += (l[2] - s0[2]) * k
          const kk = smooth(1, .55, ax / MOUTH_W), r = c / .035
          p[1] += (side > 0 ? 1 : -1) * .0055 * kk * r * Math.exp(1 - r) // rounded lip roll
        }
        if (open && side < 0) p[1] -= open * .010 * (1 - smooth(.05, .11, ax)) * (1 - smooth(.1, .5, c)) * smooth(0, .1, c)
        return ax > .07 && ax < .15 ? lids(p) : p
      }
      const p = f(0), o = ax < .13 && c < .5 ? f(1) : p
      return { p, uv: planar(p[0], p[2], side > 0), part: PART.body, flex: smooth(.09, .5, ax), morph: v3.sub(o, p), pt: [ax, c, 0, side], s: .22 - p[2] }
    }, { flip: side < 0 }))
  // back and belly are one skin round the leading edge
  xs.forEach((x, i) => {
    if (Math.abs(x) < MOUTH_W) return
    const [m, n] = faces.map(f => f.at(i, 0)), a = v3.norm(v3.add(b.normalAt(m), b.normalAt(n))); b.setNormal(m, a); b.setNormal(n, a)
  })
  // mouth cavity
  const MX = Math.round(40 * q2), MU = Math.round(14 * q2)
  for (const side of [1, -1]) b.grid(MX, MU, (u, v) => {
    const x = (u * 2 - 1) * MOUTH_W * .999, f = (o: number) => mouthSkin(x, v, side, o), p = f(0)
    return { p, uv: ruv(R.mouth, u, side > 0 ? .5 + v * .5 : .5 - v * .5), part: PART.mouth, morph: v3.sub(f(1), p), pt: [u, v, 0, side], s: .1 }
  }, { flip: side > 0 })

  // cephalic lobes: modelled flat; the shader rolls them into horns for cruising and unfurls them to feed
  {
    const f = b.count, fi = b.idx.length
    const { root, ax, acr } = LOBE, nn = v3.cross(ax, acr)
    const wHalf = (t: number) => .0225 * Math.pow(Math.max(1 - Math.pow(t, 2.4), 0), .62) + .0006, len = .128
    const NL = Math.round(40 * q2), NW = Math.round(26 * q2)
    for (const side of [1, -1]) b.grid(NL, NW, (u, v) => {
      const t = u * 1.28 - .28, w = v * 2 - 1, tt = Math.max(t, 0)
      const hw = wHalf(tt) * (1 - .80 * smooth(.10, -.20, t)), // the root narrows only once it is inside the head
        th = (.0052 * (1 - tt * .70) + .0085 * Math.exp(-((tt / .25) ** 2))) * Math.sqrt(Math.max(1 - w * w, 0))
      const p = v3.add(root, v3.add(v3.mul(ax, t * len), v3.add(v3.mul(acr, w * hw), v3.mul(nn, th * side * (1 - .5 * smooth(0, -.2, t))))))
      return { p, uv: ruv(side > 0 ? R.lobe : R.lobe2, v, u), part: PART.extra, flex: tt, x: w, pivot: root, axis: ax, pt: [t, w, 0, side], s: .02 }
    }, { flip: side < 0 })
    b.mirror(f, fi)
  }
  // eyes on the outer corners of the head, just behind the lobes
  {
    const f = b.count, fi = b.idx.length
    eye(b, { center: v3.mad(EYE.c, EYE.n, -.0029), normal: EYE.n, radius: EYE.r, bulge: .62, rect: R.eye, seg: Math.round(32 * q2), s: .06 })
    b.mirror(f, fi)
  }
  // the rump draws out into a whip: it starts inside the body, as thick as the body is there
  b.grid(Math.round(46 * q2), Math.round(12 * q2), (u, v) => {
    const th = v * PI * 2, a = .190 + .355 * Math.pow(u, 1.25), r = TR(a)
    return { p: [Math.sin(th) * r * lerp(1.25, 1, smooth(.2, .3, a)), TY(a) + Math.cos(th) * r * .92, -a], uv: ruv(R.tail, u, v), part: PART.extra2, flex: sat((a - .245) / .30), pt: [u, v, 0, 1], s: .5 + u * .3 }
  }, { wrapV: false, flip: true })
  // a small swept dorsal at the root of the tail, round at the tip and thin behind
  finSheet(b, {
    part: PART.dorsal, rect: R.dorsal, nt: Math.max(4, Math.round(16 * q2)), nr: Math.max(3, Math.round(16 * q2)), flexMul: 0, rBias: .8, s: () => .46,
    P: (t, r0) => {
      const r = r0 * 1.45 - .45, h = Math.max(r, 0), mid = -.224 - .0290 * h - .008 * h * h, half = .0205 * Math.sqrt(Math.max(1 - h ** 2.6, 0)) * (1 - .38 * h) * (r < 0 ? 1 + .25 * r * r : 1)
      return [0, .0095 + .0290 * r, mid + half * (1 - 2 * t) - (t > .5 ? .006 * (t - .5) * 2 * Math.exp(-h * 7) : 0)]
    },
    thick: (t, r0) => { const r = r0 * 1.45 - .45, h = Math.max(r, 0); return (.0030 * (1 - .72 * h) + .0034 * Math.exp(-h * 9)) * Math.sqrt(t) * (1 - t) * 2.2 + .00025 },
    rootNormal: (_t, sd) => v3.norm([sd * .75, .66, 0]), rootHold: .30, rootBlend: .62,
  })
  // pelvic flaps
  {
    const f = b.count, fi = b.idx.length
    for (const side of [1, -1]) b.grid(Math.round(12 * q2), Math.round(12 * q2), (u, v) => {
      const r = v * 1.2 - .2, x = -.0135 - .0145 * u - .005 * r, zr = -.216 + .014 * u, len = .050 * (1 - .35 * (u - .35) ** 2 * 4)
      const th = .0034 * Math.sqrt(Math.max(u * (1 - u), 0)) * 2 * (1 - .8 * Math.max(r, 0))
      return { p: [x, -.002 - .006 * r + side * th, zr - r * len], uv: ruv(side > 0 ? R.pelvic : R.pelvic2, u, v), part: PART.pelvic, flex: 0, pt: [u, r, 0, side], s: .5 }
    }, { flip: side > 0 })
    b.mirror(f, fi)
  }
  return b.build()
}

export const mantaPaint = /* glsl */ `
void paint(Pt p, inout Sk k){
  float sd=uSeed*7.3; vec3 P=p.p;
  vec3 ink=vec3(.0060,.0068,.0085), slate=vec3(.0170,.0190,.0230), white=vec3(.78,.80,.79);
  if(uSkin==1){ ink=vec3(.0085,.0095,.0125); slate=vec3(.017,.019,.024); white=vec3(.020,.022,.028); }       // black morph
  if(uSkin==2){ ink=vec3(.58,.60,.62); slate=vec3(.74,.75,.75); white=vec3(.90,.90,.88); }                     // leucistic
  if(uSkin==3){ ink=vec3(.045,.010,.060); slate=vec3(.10,.028,.13); white=vec3(.88,.70,.82); }                 // dusk
  float n1=fbm(P*14.+sd,4), n2=fbm(P*60.+sd,4), n3=fbm(P*240.,3);
  float pore=vnoise(P*420.)*.6+vnoise(P*760.)*.4;
  k.h=.00005*pore+.00012*n2; k.rough=.46+.10*n2+.05*n3;
  if(p.part==7){
    float r=length(vec2(p.a,p.b)), an=atan(p.b,p.a);
    vec3 iris=mix(vec3(.030,.026,.020),vec3(.060,.048,.032),smoothstep(.42,.85,r)*(.45+.55*vnoise(vec2(an*14.,r*5.))));
    // mantas have a slit pupil half covered by a lacy lid
    float lid=.16+.13*sin(p.a*9.)+.05*sin(p.a*23.); float pu=length(vec2(p.a*.72,p.b*1.12)); float pupil=1.-smoothstep(.46,.53,pu); pupil*=1.-smoothstep(.0,.05,p.b-lid);
    k.col=mix(iris,vec3(.002),pupil); k.col=mix(k.col,vec3(.015),smoothstep(.86,.97,r)); k.rough=.06; k.h=0.; k.ao=1.-.6*smoothstep(.85,1.1,r); return; }
  if(p.part==8){
    float u=p.b; float side=p.side; vec3 c=mix(white*.62,vec3(.10,.085,.09),smoothstep(.10,.5,u));
    c=mix(ink*(side>0.?3.:2.4),c,smoothstep(.03,side>0.?.20:.34,u+n1*.05));
    // gill plates: feathery bars that strain plankton
    float g=abs(fract(p.a*16.)-.5)*2.; float bars=smoothstep(.25,.6,g)*smoothstep(.35,.5,u); c=mix(c,vec3(.30,.20,.19),bars*.8); float feather=abs(fract(u*70.)-.5)*2.; c*=1.-.35*feather*bars;
    k.col=c*mix(1.,.05,smoothstep(.45,1.,u)); k.h=.0016*bars+.0003*feather*bars; k.rough=.36; k.ao=mix(.85,.05,smoothstep(.1,.85,u)); return; }
  float ax=abs(P.x), z=P.z;
  bool under=(p.part==0&&p.side<0.)||(p.part==6&&p.side<0.);
  if(p.part==9){ // lobes: black outside, white within, freckled
    float inner=p.side>0.?1.:0.; vec3 c=mix(ink,slate,.3+n1*.5); float f=smoothstep(-.55,.35,p.b+n1*.5)*inner; c=mix(c,white*(.9+.2*n1),f*.8*smoothstep(1.,.75,p.a+n1*.2)*smoothstep(.02,.22,p.a));
    k.col=c; k.h+=.0003*ridged(vec3(p.a*20.,p.b*3.,sd),2); k.rough=.45; k.trans=.05; return; }
  if(p.part==10||p.part==1){ k.col=mix(ink,slate,.35+.45*n1+.25*n2)*(.95+.1*n3); k.rough=.44+.10*n2; k.h+=.00012*n3; return; }
  if(!under){
    // ---- back: near-black, with two hooked pale shoulder bars meeting a dark T behind the head
    vec3 c=mix(ink,slate,.35+.45*n1+.25*n2);
    vec2 q=vec2(ax,z)+vec2(n1*.9+n2*.35,n1*.4-n2*.55)*.018;
    float front=.112-.30*pow(max(q.x-.045,0.),1.)-.10*smoothstep(.10,.03,q.x);     // leading border
    float depthB=mix(.020,.066,smoothstep(.02,.115,q.x))*(1.-smoothstep(.135,.225,q.x));
    float bar=smoothstep(front+.006,front-.010,q.y)*smoothstep(front-depthB*1.75,front-depthB*.45,q.y)*smoothstep(.014,.046,q.x)*(1.-smoothstep(.155,.235,q.x));
    float hook=smoothstep(.020,.0,length((q-vec2(.052,.058))*vec2(1.,.55))-.012);
    float pat=sat(bar+hook*.65*step(q.y,front)); float br_=n2*1.1+.5*n3; pat*=smoothstep(-.42,.30,br_+.30+bar*.35);
    float ps=smoothstep(.10,.95,pat+br_*.25*(1.-abs(pat*2.-1.))); c=mix(c,mix(slate*5.,white*.80*(.86+.30*n1),ps),sat(pat*1.15)*(uSkin==1?.35:.94));
    float dust=smoothstep(.30,.0,length((vec2(ax,z)-vec2(.115,.045))*vec2(1.,1.5))/.55)*(1.-pat); c=mix(c,slate*4.2,dust*.42*smoothstep(-.1,.5,n1+n2*.6)); // ash-grey bloom around the bars
    // paler wing tips and trailing hem
    float hem=smoothstep(.030,.0,z-(-.112))*0.; float tip=smoothstep(.455,.50,ax); c=mix(c,white*.55,tip*.55*(.5+n1));
    // long muscle fibres and faint mottling
    float ang=atan(ax-.02,z+.30); float rd=length(vec2(ax,z)); float fib=vnoise(vec3(ang*70.,rd*5.,sd)), fb2=vnoise(vec3(ang*26.,rd*3.,sd+3.)); c*=.84+.18*fib+.16*fb2; float mus=smoothstep(.08,.17,ax)*(1.-smoothstep(.40,.48,ax)); k.h+=(.00030*fib+.00110*fb2)*mus;
    k.h+=.0010*exp(-pow((ax-.012)/.006,2.))*smoothstep(.10,.02,z)*smoothstep(-.24,-.16,z)*(.6+.4*sin(z*260.)); // the spine shows as a row of knuckles
    vec3 wp_=worley(P*vec3(62.,1.,62.)+sd,.95); c=mix(c,slate*3.4,smoothstep(.16,.05,wp_.x)*step(.72,wp_.z)*.5);           // scattered pale flecks
    // courtship and cookie-cutter scars, scuffs
    vec2 s1=rot2(1.1)*vec2(P.x,z)*vec2(260.,11.)+sd; float scr=smoothstep(.93,.98,vnoise(vec3(s1,sd)))*smoothstep(.5,.72,vnoise(P*18.+sd)); c=mix(c,slate*9.,scr*.5);
    // around the eye and brow
    c=mix(c,mix(ink,slate,.3+n1*.4),smoothstep(.040,.022,length(vec2(ax-.104,z-.160))));
    k.col=c; k.rough=.44+.10*n2; 
    // mucus sheen
    return;
  }
  // ---- belly: white, every manta signed with its own spots
  vec3 c=white*(.94+.14*n1)-vec3(.03,.02,.0)*smoothstep(.0,.5,n2);
  vec2 q=vec2(P.x,z);
  float shade_=smoothstep(.19,.43,ax+n1*.03)*.35 + smoothstep(.075,.0,z-mix(-.262,-.108,smoothstep(0.,.30,ax))+n1*.010)*.95*smoothstep(.05,.16,ax);
  c=mix(c,slate*5.2,sat(shade_));
  float lead=smoothstep(.028,.0,mix(.196,-.133,pow(smoothstep(.06,.5,ax),1.15))-z)*smoothstep(.10,.18,ax); c=mix(c,ink*6.,lead*.5);
  // blotches between the gills, scattered spots on the belly
  float sp=0.; for(int i=0;i<2;i++){ float sc=i==0?26.:44.; vec2 g=q*sc+sd*float(i+1); vec2 id=floor(g), f=g-id;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 h=hash33(vec3(id+vec2(x,y),sd+float(i)*9.)); vec2 d=vec2(x,y)+.5+(h.xy-.5)*.8-f; vec2 wc=(id+vec2(x,y)+.5-sd*float(i+1))/sc;
      float zone=smoothstep(.15,.03,abs(wc.x))*smoothstep(.02,-.05,wc.y)*smoothstep(-.235,-.15,wc.y); zone=max(zone,.8*smoothstep(.055,.02,abs(wc.x))*smoothstep(.10,.06,wc.y)*smoothstep(-.02,.02,wc.y)*float(i));
      float r=mix(.10,.42,h.z*h.z); d=rot2(h.x*6.)*d; d.x*=.8; float m=1.-smoothstep(r*.75,r*1.1,length(d)+(vnoise(vec3(g*3.,sd))-.5)*.16); sp=max(sp,m*step(1.-zone*.62,h.y+.001)); } }
  c=mix(c,ink*2.6,sp*.93);
  // gill slits
  float gl=0., gh=0.; for(int i=0;i<5;i++){ float fi=float(i); float zc=.104-fi*.0245, xc=.0555-fi*.0050, L=.0300-fi*.0030; float dx=(ax-xc)/L; float zz=z-(zc+.011*dx-.008*dx*dx); float en=1.-smoothstep(.75,1.12,abs(dx)); gl=max(gl,exp(-zz*zz/(.0023*.0023))*en); gh=max(gh,exp(-pow((zz+.0065)/.0060,2.))*en); }
  c=mix(c,c*vec3(.62,.64,.68),gh*.7); c=mix(c,vec3(.022,.014,.016),gl*.97); k.ao*=1.-.6*gl; k.h+=.0008*gh;
  // oceanic mantas have dark lips: ink creeps in from the mouth, under the eye and along the leading edge
  float e1=z-mix(.176,.150,smoothstep(.0,.085,ax))+n1*.030+n2*.010; float mouth_=smoothstep(-.022,.020,e1)*smoothstep(.135,.105,ax);
  float under_=smoothstep(.030,.012,length(vec2(ax-.108,z-.156))+n1*.012); c=mix(c,mix(ink,slate,.35+.45*n1+.25*n2),sat(max(mouth_,under_)*1.02));
  float rim_=smoothstep(.020,.006,p.b+n1*.006)*smoothstep(.10,.13,ax); c=mix(c,mix(ink,slate,.35+.45*n1+.25*n2),rim_);
  float gshade=smoothstep(.09,.05,ax)*smoothstep(.11,.09,z)*smoothstep(.0,.02,z); c*=1.-.06*gshade;
  k.h+=.0003*ridged(vec3(P.x*26.,z*22.,sd),3)*smoothstep(.10,.05,ax)*smoothstep(.6,.9,abs(p.n.y));
  k.col=c; k.rough=.50+.06*n2; k.trans=.10*smoothstep(.2,.45,ax);
}
`
