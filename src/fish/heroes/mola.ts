import { MeshBuilder, PART, eye, finSheet, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { curve, lerp, sat, smooth } from '../../core/math'

// Mola mola. Unit = snout → clavus. A near-circular plate of a fish: the body stops abruptly at a
// scalloped rudder (clavus) and is driven by two tall blades, dorsal and anal.
const PI = Math.PI
const DEEP = 1.2
const top0 = curve([[0, .030], [.012, .046], [.03, .066], [.055, .098], [.085, .135], [.13, .178], [.19, .218], [.27, .250], [.36, .268], [.46, .277], [.56, .280], [.66, .277], [.75, .268], [.83, .250], [.90, .218], [.95, .172], [.985, .105], [1, .048]])
const bot0 = curve([[0, .030], [.012, .050], [.03, .078], [.055, .112], [.085, .147], [.13, .188], [.19, .226], [.27, .257], [.36, .275], [.46, .283], [.56, .284], [.66, .279], [.75, .267], [.83, .246], [.90, .212], [.95, .166], [.985, .102], [1, .050]])
const wid = curve([[0, .026], [.012, .0345], [.03, .046], [.055, .061], [.085, .077], [.13, .096], [.19, .1125], [.26, .1215], [.34, .1215], [.44, .110], [.55, .090], [.66, .064], [.74, .043], [.80, .0285], [.84, .0215], [.88, .0170], [.93, .0125], [.97, .0085], [1, .0025]])
const top = (s: number) => top0(s) * lerp(1, DEEP, smooth(0, .12, s)), bot = (s: number) => bot0(s) * lerp(1, DEEP, smooth(0, .12, s))
const EY = .083, EX = .1655
const MY = -.004 // mouth height

function ring(s: number, phi: number): V3 {
  const sn = Math.sin(phi), cs = Math.cos(phi), h = cs >= 0 ? top(s) : bot(s)
  // lens cross-section: thick through the shoulders, tapering to blade-like back and belly keels
  const lens = lerp(1.0, 1.55, smooth(.06, .5, s)), ey = lerp(1, .86, smooth(.1, .6, s))
  const y = Math.sign(cs) * Math.pow(Math.abs(cs), ey) * h
  let x = Math.pow(Math.abs(sn), lens) * wid(s)
  return [-Math.sign(sn) * x, y + MY * (1 - smooth(0, .12, s)), .5 - s]
}
function relief(s: number, y: number, phi: number) {
  let d = 0
  const g = (c: number, w: number, v: number) => Math.exp(-(((v - c) / w) ** 2))
  // forehead and chin bosses of an old sunfish
  const a = Math.abs(phi) * 180 / PI
  d += .010 * g(.062, .024, s) * g(12, 40, a) + .009 * g(.050, .022, s) * g(172, 34, a) + .0045 * g(.135, .04, s) * g(8, 40, a)
  // brow over the eye, cheek hollow, swelling behind it
  d += .0060 * g(.172, .042, s) * g(.128, .022, y) - .0045 * g(.105, .025, s) * g(.028, .035, y) + .0045 * g(.235, .06, s) * g(.03, .07, y)
  // horizontal muscle folds along the flank
  const fl = smooth(.24, .36, s) * (1 - smooth(.72, .80, s))
  for (const [yy, h] of [[.125, .0016], [.054, .0026], [-.024, .0029], [-.10, .0022], [-.175, .0012], [.19, .0010]] as const) d += fl * h * g(yy + .018 * Math.sin((s - .3) * 5), .019, y) - fl * h * .5 * g(yy - .036 + .018 * Math.sin((s - .3) * 5), .018, y)
  // band of loose skin where the clavus hinges
  const hs = s - .022 * (1 - (y / .32) ** 2)
  d += .0030 * g(.785, .013, hs) - .0034 * g(.806, .009, hs) + .0016 * g(.826, .012, hs)
  // clavus: thickened rays with soft valleys between
  d += .0026 * smooth(.85, .92, s) * (Math.cos(y * 78) * .5)
  // gill opening
  const gx = (s - .352) / .0135, gy = (y - .014) / .025; const gr = gx * gx + gy * gy
  d -= .013 * Math.exp(-gr * 1.6); d += .0048 * Math.exp(-((Math.sqrt(gr) - 1.55) ** 2) * 5)
  // eye socket rim
  const ex = (s - EX) / .0285, eyy = (y - EY) / .0285, er = Math.sqrt(ex * ex + eyy * eyy)
  d += .0042 * Math.exp(-((er - 1.22) ** 2) * 12) - .012 * Math.exp(-((er / .92) ** 4))
  return d
}
/** Trailing edge of the clavus is lobed. */
const scallop = (y: number) => { const n = y / .078, k = Math.pow(Math.abs(Math.sin(n * PI)), .62); return .026 * (k - .55) * (1 - smooth(.185, .26, Math.abs(y))) }
function surf(s: number, phi: number): V3 {
  const e = 2e-3, p = ring(s, phi), du = v3.sub(ring(Math.min(s + e, 1), phi), ring(Math.max(s - e, 0), phi)), dv = v3.sub(ring(s, phi + e), ring(s, phi - e))
  const n = v3.norm(v3.cross(du, dv)), q = v3.mad(p, n, relief(s, p[1], phi) * smooth(0, .03, s))
  q[2] -= scallop(p[1]) * smooth(.86, 1, s)
  // rounded, never a sharp corner where clavus meets the fins
  return q
}
/** skin normal of the flank at a given height; sgn picks the +x or −x side */
function bodyN(s: number, y: number, sgn: number): V3 {
  s = Math.min(Math.max(s, .02), .985); const lim = y > 0 ? top(s) : -bot(s); if (Math.abs(y) > Math.abs(lim) * .97) y = lim * .97
  let ph = PI / 2; for (let i = 0; i < 30; i++) ph += (ring(s, ph)[1] - y) * 1.6
  const e = 2e-3, n = v3.norm(v3.cross(v3.sub(ring(s + e, ph), ring(s - e, ph)), v3.sub(ring(s, ph + e), ring(s, ph - e)))) // −x side
  return sgn > 0 ? [-n[0], n[1], n[2]] : n
}
const S1 = .046
function lips(phi: number, open: number): V3 { // a small, permanently pouting beak
  const sn = Math.sin(phi), cs = Math.cos(phi)
  return [-sn * (.0225 + .002 * open), MY + cs * (.0125 + .013 * open) + .001, .5 + .010 - .012 * sn * sn - (cs < 0 ? .004 + .006 * open : 0)]
}
function outer(s: number, phi: number, open: number): V3 {
  if (s >= S1) return surf(s, phi)
  const t = s / S1, p0 = lips(phi, open), p1 = surf(S1, phi), t1 = v3.mul(v3.sub(surf(S1 + .004, phi), p1), S1 / .004 * .9)
  const sn = Math.sin(phi), cs = Math.cos(phi), t0: V3 = [-sn * .030, cs * .036, .020]
  const a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t
  const r: V3 = [0, 0, 0]; for (let k = 0; k < 3; k++) r[k] = a * p0[k] + b * t0[k] + c * p1[k] + d * t1[k]
  const bead = .0042 * Math.exp(-(((t - .16) / .13) ** 2)) - .0040 * Math.exp(-(((t - .52) / .14) ** 2))
  return v3.mad(r, v3.norm([-sn, cs, .15]), bead)
}

const R = {
  body: [0, .36, 1, 1] as Rect, dorsal: [0, 0, .24, .345] as Rect, anal: [.25, 0, .49, .345] as Rect, pec: [.50, 0, .66, .16] as Rect, eye: [.67, .01, .80, .14] as Rect, mouth: [.82, 0, .99, .10] as Rect,
}
export function molaMesh(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q), sAt: number[] = []
  const span = (a: number, z: number, n: number, incl = false) => { n = Math.round(n * q2); for (let i = 0; i < n; i++) sAt.push(a + (z - a) * i / n); if (incl) sAt.push(z) }
  span(0, S1, 16); span(S1, .23, 46); span(.23, .33, 16); span(.33, .385, 18); span(.385, .78, 46); span(.78, .86, 26); span(.86, 1, 30, true)
  const NA = Math.round(200 * q2 / 4) * 4
  // angles bunch slightly toward the flanks where eye, gill and folds need detail
  const ang = (v: number) => { const u = v * 2 - 1; return (u + .07 * Math.sin(u * 2 * PI) * -1) * PI }
  b.grid(sAt.length - 1, NA, (_u, v, i) => {
    const s = sAt[i], phi = ang(v), p = outer(s, phi, 0), o = s < S1 ? outer(s, phi, 1) : p
    return { p, uv: ruv(R.body, s, v), part: PART.body, s: .5 - p[2], morph: v3.sub(o, p), pt: [s, Math.abs(phi) / PI, Math.abs(phi) / PI * .5, phi < 0 ? 1 : -1] }
  })
  // rear edge cap
  b.grid(1, NA, (u, v) => { const phi = ang(v), p = outer(1, phi, 0); return { p: [p[0] * (1 - u), p[1], p[2]], uv: ruv(R.body, 1, v), part: PART.body, pt: [1, .5, 0, 1] } })
  b.grid(Math.round(12 * q2), Math.round(48 * q2), (u, v) => {
    const phi = (v - .5) * 2 * PI, f = (o: number): V3 => { const r = lips(phi, o); const k = Math.cos(u * PI / 2); return [r[0] * k * (1 + .25 * Math.sin(u * PI)), MY + (r[1] - MY) * k * (1 + .3 * Math.sin(u * PI)), r[2] - u * .055] }
    const p = f(0); return { p, uv: ruv(R.mouth, u, v), part: PART.mouth, morph: v3.sub(f(1), p), pt: [u, v, 0, 1], s: 0 }
  }, { flip: true })

  for (const sd of [1, -1]) {
    // find the flank angle whose surface sits at eye height
    let ph = PI / 2; for (let i = 0; i < 40; i++) { const y = ring(EX, sd * ph)[1]; ph += (y - EY) * 2.2 }
    const c = surf(EX, sd * ph), n = v3.norm([-sd, .10, .26])
    eye(b, { center: v3.mad(c, n, .0085), normal: n, radius: .0235, bulge: .62, rect: R.eye, seg: Math.round(44 * q2), s: .165 })
  }

  // the two great blades
  const blade = (up: number, rect: Rect, part: number, len: number) => {
    const le = curve([[-.36, .120], [-.18, .085], [0, .040], [.10, .014], [.25, -.014], [.45, -.047], [.65, -.077], [.82, -.104], [.93, -.128], [.98, -.148], [1, -.163]])
    const te = curve([[-.36, -.205], [-.18, -.198], [0, -.185], [.08, -.170], [.18, -.158], [.30, -.154], [.45, -.158], [.65, -.169], [.82, -.180], [.93, -.183], [.98, -.177], [1, -.170]])
    const y0 = up > 0 ? .300 : .305, z0 = -.150
    finSheet(b, {
      part, rect, nt: Math.round(40 * q2), nr: Math.round(76 * q2), rBias: .95,
      P: (t, r) => { const rr = r * 1.36 - .36, z = z0 + lerp(le(rr), te(rr), t); return [0, up * (y0 + rr * len), z] },
      thick: (t, r) => {
        const rr = r * 1.36 - .36, c = le(Math.max(rr, 0)) - te(Math.max(rr, 0)), air = Math.sqrt(t) * (1 - t) * 1.9 + .06
        const out = c * .115 * air * (1 - .45 * Math.max(rr, 0)) * (1 + .55 * Math.exp(-Math.max(rr, 0) * 8))
        return Math.max(rr < 0 ? out * lerp(1, .30, smooth(0, -.36, rr)) : out, .0008)
      },
      rootNormal: (_t, s, p) => bodyN(.5 - p[2], p[1], s * up), rootBlend: .50,
    })
  }
  blade(1, R.dorsal, PART.dorsal, .440); blade(-1, R.anal, PART.anal, .420)

  { // small round pectoral fans
    const f = b.count, fi = b.idx.length
    let ph = PI / 2; for (let i = 0; i < 40; i++) { const y = ring(.40, ph)[1]; ph += (y - .021) * 2.2 }
    const c = surf(.40, ph), along = v3.norm([-.34, .30, -1]), chord = v3.norm([.10, -1, -.28])
    const tip = (t: number) => .088 * Math.pow(Math.sin(PI * (t * .84 + .08)), .55), sp = (t: number) => (t - .5) * .036
    finSheet(b, {
      part: PART.pectoral, rect: R.pec, nt: Math.round(26 * q2), nr: Math.round(20 * q2), pivot: c, axis: v3.norm([0, 1, .3]),
      P: (t, r) => { const rr = r * 1.1 - .1, a = (t - .5) * 1.25; const d = v3.norm(v3.add(v3.mul(along, Math.cos(a)), v3.mul(chord, Math.sin(a)))); return v3.add(v3.add(c, v3.mul(chord, sp(t))), v3.mul(d, rr * tip(t))) },
      thick: (t, r) => .0042 * (1 - r * .85) + .0004, rootNormal: (_t, s) => v3.norm([-1, 0, 0]), rootBlend: .2,
    })
    b.mirror(f, fi)
  }
  return b.build()
}

export const molaPaint = /* glsl */ `
void paint(Pt p, inout Sk k){
  float sd=uSeed*5.7; vec3 P=vec3(abs(p.p.x)*.6,p.p.yz); vec3 S=vec3(p.side*2.3+sd,P.yz);
  vec3 dark=vec3(.090,.100,.112), mid=vec3(.235,.250,.262), pale=vec3(.60,.62,.61), white=vec3(.80,.81,.79);
  if(uSkin==1){ dark=vec3(.022,.026,.036); mid=vec3(.055,.065,.085); pale=vec3(.36,.42,.48); white=vec3(.52,.58,.62); }
  if(uSkin==2){ dark=vec3(.30,.19,.10); mid=vec3(.52,.37,.20); pale=vec3(.86,.72,.48); white=vec3(.96,.88,.70); }
  if(uSkin==3){ dark=vec3(.16,.13,.25); mid=vec3(.33,.29,.45); pale=vec3(.76,.70,.84); white=vec3(.92,.87,.93); }
  float n1=fbm(S*vec3(1.,7.,7.),5), n2=fbm(S*vec3(1.,24.,24.)+4.,4), n3=fbm(S*vec3(1.,95.,95.),3);
  if(p.part==7){
    float r=length(vec2(p.a,p.b)), an=atan(p.b,p.a);
    float fibre=vnoise(vec2(an*16.,r*4.))*.6+vnoise(vec2(an*40.,r*7.))*.4;
    vec3 iris=mix(vec3(.035,.034,.032),vec3(.24,.22,.18),fibre*smoothstep(.35,.7,r)); iris=mix(iris,vec3(.62,.58,.44),band(r,.555,.016,.02)*.8);
    k.col=mix(vec3(.0025),iris,smoothstep(.50,.53,r)); k.col=mix(k.col,vec3(.05,.055,.06),smoothstep(.80,.95,r)); k.metal=.25*smoothstep(.5,.55,r)*(1.-smoothstep(.8,.9,r)); k.rough=.05; k.h=0.; k.ao=1.-.55*smoothstep(.85,1.12,r); return; }
  if(p.part==8){ k.col=mix(vec3(.55,.44,.40),vec3(.05,.025,.025),smoothstep(.05,.6,p.a)); float beak=band(p.a,.10,.05,.02); k.col=mix(k.col,vec3(.85,.82,.72),beak*.8); k.rough=.3; k.ao=1.-smoothstep(.1,.9,p.a); return; }
  // sandpaper skin: thousands of tiny bony points in a leathery weave
  vec3 w=worley(vec3(S.x,P.yz*230.),.9); vec3 w2=worley(vec3(S.x+3.,P.yz*85.),.9); float weave=smoothstep(.0,.45,w.y-w.x), weave2=smoothstep(0.,.35,w2.y-w2.x);
  k.h=.00016*weave+.00022*weave2+.00040*n3; k.rough=.50+.12*n2-.06*weave;
  bool fin=p.part==1||p.part==3; vec3 bodyC=vec3(0.);
  if(p.part==0||fin){
    float s=.5-p.p.z, y=p.p.y; if(!fin) s=p.a;
    // dark back and fin roots fading to a silver flank and a pale, marbled belly
    float g=smoothstep(-.24,.31,y+n1*.12); vec3 c=mix(white,mid,smoothstep(.15,.72,g)); c=mix(c,dark,smoothstep(.70,1.05,g));
    float face=smoothstep(.17,.03,s); c=mix(c,mix(mid,dark,.4),face*.55*smoothstep(-.15,.1,y));
    // cloudy blotches with crisp edges, the pattern that marks each individual
    vec3 wp=S*vec3(1.,1.,1.)+vec3(0.,n1,n2)*vec3(0.,.055,.055);
    float bl=fbm(wp*vec3(1.,17.,17.)+20.,4); float spot=smoothstep(.02,.13,bl); float bl2=fbm(wp*vec3(1.,42.,42.)+31.,4); float fleck=smoothstep(.10,.24,bl2);
    float zone=smoothstep(-.27,-.02,y)*.75+.25; c=mix(c,pale*1.12,spot*.52*zone); c=mix(c,white,fleck*.50*mix(.35,1.,zone));
    float dk=smoothstep(.06,.20,fbm(wp*vec3(1.,26.,26.)+57.,4)); c=mix(c,dark*1.15,dk*.42*mix(.45,1.,g));
    // fine net-like veining on the belly
    float vein=1.-smoothstep(.0,.09,abs(fbm(S*vec3(1.,34.,34.)+70.,4))); c=mix(c,mid*.9,vein*.30*smoothstep(.06,-.16,y));
    // folded hinge and rayed clavus
    float hs=s-.022*(1.-pow(y/.32,2.)); float hinge=exp(-pow((hs-.806)/.008,2.)); c*=1.-.28*hinge; k.ao*=1.-.2*hinge; c=mix(c,dark*1.2,band(hs,.790,.012,.014)*.22);
    float cl=smoothstep(.83,.90,s); float ray=.5+.5*cos(y*78.); c=mix(c,mix(dark,mid,.55+.45*ray),cl*.60); c=mix(c,pale,smoothstep(.972,1.,s)*.25); k.h+=.0008*ray*cl; float fr=abs(fract(y*56.)-.5)*2.; k.h+=.0005*smoothstep(.5,1.,fr)*cl;
    // wrinkles where the skin works: around mouth, eye and shoulder
    float wr=ridged(vec3(S.x,P.y*38.,P.z*13.),3); k.h+=.0008*wr*smoothstep(.10,.30,s)*(1.-smoothstep(.74,.80,s)); 
    float mr=length(vec2(s-.0,(y+.004)*.9)); k.h+=.00042*sin(mr*360.+n2*5.)*smoothstep(.10,.05,mr)*smoothstep(.012,.03,mr);
    vec2 e=vec2((s-.1655)/.0285,(y-.083)/.0285); float er=length(e); float ea=atan(e.y,e.x); k.h+=.00035*sin(er*15.+n2*3.)*smoothstep(1.05,1.25,er)*smoothstep(2.5,1.5,er); c*=mix(.38,1.,smoothstep(.90,1.22,er)); k.ao*=mix(.5,1.,smoothstep(.9,1.25,er)); c=mix(c,pale,band(er,1.38,.07,.10)*.35);
    vec2 gq=vec2((s-.352)/.0125,(y-.014)/.023); float gr=length(gq); c=mix(vec3(.014,.012,.013),c,smoothstep(.55,1.0,gr)); k.ao*=mix(.3,1.,smoothstep(.6,1.3,gr));
    c=mix(c,vec3(.42,.36,.34),smoothstep(.020,.004,s)*.75);
    // silver sheen and old scars
    float silver=smoothstep(.25,-.05,abs(y-.0))*.5*(1.-face); k.metal=.16*silver*(1.-dk*.6); k.irid=.12*silver;
    float scr=smoothstep(.945,.985,vnoise(vec3(rot2(.5*p.side)*P.yz*vec2(16.,240.),sd)))*smoothstep(.45,.7,vnoise(P*9.+sd)); c=mix(c,white,scr*.4);
    c*=.93+.12*weave2*weave; if(!fin){ k.col=c; return; } bodyC=c;
  }
  // fins: dark, thick, rayed; pale leading knife-edge
  float t=p.a, r=p.b; k.metal=0.; k.irid=0.; k.ao=1.;
  if(p.part==5){ vec2 fr=finRays(t,r,13.,.6); k.col=mix(mix(dark,mid,.6),pale,.35*fr.x+n2*.3); k.h+=.0018*fr.x*smoothstep(.1,.3,r); k.trans=.25*smoothstep(.2,.8,r); k.rough=.48; return; }
  vec3 c=mix(dark,mid,.35+n1*.7+.25*n2); float fr=finRays(t+.02*sin(r*3.),r,17.,.35).x;
  float bl=smoothstep(.04,.17,fbm(vec3(S.x,p.p.yz*19.)+n1*.5,4)); c=mix(c,pale*.8,bl*.38*(1.-r*.55));
  c=mix(c,mid*1.2,smoothstep(.06,.0,t)*.5); c=mix(c,dark*.65,smoothstep(.55,1.,r)*.45);
  float rr=r*1.36-.36; float rootk=1.-smoothstep(-.06,.26,rr+n1*.12);
  k.h+=.0011*fr*(1.-rootk)*smoothstep(.12,.4,t); c*=.90+.16*fr; c=mix(c,bodyC,rootk);
  k.col=c; k.rough=.50; k.trans=.12*smoothstep(.55,1.,t)*smoothstep(.3,.8,r);
}
`
