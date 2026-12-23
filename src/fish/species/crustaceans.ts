import type { Species } from '../registry'
import { MeshBuilder, PART, finSheet, ruv, v3, type Rect, type V3, type Vert } from '../kit/builder'
import { WPART } from '../kit/rigs2'
import { antenna, bez, leg, stalkEye, tube, type Pts } from '../kit/limbs'
import { curve, lerp, sat, smooth } from '../../core/math'

const PI = Math.PI, rad = PI / 180
/** How high each walker carries its middle above the ground, in body lengths. */
export const STAND: Record<string, number> = {}
export const CR = {
  top: [0, .5, .5, 1] as Rect, under: [.5, .5, 1, 1] as Rect, legU: [0, .385, .49, .49] as Rect, legL: [0, .255, .49, .375] as Rect, merus: [.5, .405, .74, .49] as Rect, carpus: [.75, .405, .99, .49] as Rect,
  palm: [.5, .255, .99, .395] as Rect, dactyl: [0, .145, .30, .245] as Rect, abd: [.31, .01, .75, .245] as Rect, ant: [0, .01, .30, .055] as Rect, stalk: [0, .065, .145, .135] as Rect, mouth: [.155, .065, .30, .135] as Rect, eye: [.76, .01, .99, .24] as Rect,
}
/** Long-bodied kinds trade some eye space for a tail fan. */
export const CD = { fan: [.76, .13, .99, .245] as Rect, eye: [.76, .01, .87, .12] as Rect, base: [.88, .01, .99, .12] as Rect,
}
type Q = (k: number, lo: number) => number
const qf = (q: number): Q => { const s = Math.sqrt(q); return (k, lo) => Math.max(lo, Math.round(k * s)) }

/** A cone with a rounded tip, for spines and teeth. */
export function spike(b: MeshBuilder, p: V3, dir: V3, len: number, r: number, rect: Rect, q: Q, rig: Partial<Vert> = {}, part: number = PART.body, bend: V3 = [0, 0, 0]) {
  const d = v3.norm(dir); tube(b, { path: t => v3.add(v3.mad(p, d, (t - .12) * len), v3.mul(bend, t * t * len)), rad: t => { const k = r * Math.pow(1 - t, .8) + r * .04; return [k, k] }, nt: q(9, 2), na: q(10, 3), rect, part, cap: [.001, .02], seg: 9, vert: () => rig })
}

export interface ClawSpec { sh: V3; el: V3; wr: V3; dir: V3; up: V3; len: number; h: number; th: number; arm: number; teeth?: number; curve?: number; slim?: number; hinge?: number }
/** Shoulder to pincer. The finger has its own hinge; everything rides on the shoulder. */
export function claw(b: MeshBuilder, c: ClawSpec, q: Q, side: number, rough = 0) {
  const s = (v: V3): V3 => [v[0] * side, v[1], v[2]], sh = s(c.sh), el = s(c.el), wr = s(c.wr), d = v3.norm(s(c.dir)), U = v3.norm(v3.sub(s(c.up), v3.mul(d, v3.dot(s(c.up), d)))), rig = (): Partial<Vert> => ({ pivot: sh, s: side })
  const bump = (t: number, a: number) => rough * (Math.sin(t * 31 + a * 19) * Math.sin(a * 44 + t * 13) * .5)
  const armUp = v3.norm(v3.cross(v3.sub(el, sh), [0, 0, side])) // stable frame
  tube(b, { path: t => bez(sh, v3.mad(v3.mix(sh, el, .5), armUp, c.arm * .4), el, t), rad: t => { const k = c.arm * lerp(.62, 1.1, smooth(0, .8, t)); return [k * .8, k * 1.1] }, nt: q(20, 3), na: q(20, 5), rect: CR.merus, part: WPART.claw, cap: [.08, .10], seg: 1, vert: rig, disp: bump })
  tube(b, { path: t => v3.mix(v3.mix(el, sh, .06), v3.mix(wr, v3.add(wr, d), .012), t), rad: t => { const k = c.arm * 1.18 * Math.pow(Math.sin(PI * lerp(.18, .80, t)), .7); return [k * .95, k * 1.12] }, up: U, nt: q(16, 3), na: q(20, 5), rect: CR.carpus, part: WPART.claw, cap: [.22, .2], seg: 2, vert: rig, disp: bump })
  const hg = c.hinge ?? .56, ph = curve([[0, .30], [.06, .52], [.2, .86], [.38, 1], [hg - .06, .96], [hg + .02, .62], [hg + .08, .40], [.85, .24], [1, .05]]), off = curve([[0, 0], [hg - .16, 0], [hg + .06, -.46], [.86, -.38], [1, -.10]]), cv = c.curve ?? .1, ptW = curve([[0, .5], [.2, .9], [.4, 1], [hg, .78], [.85, .42], [1, .10]])
  const inward: V3 = v3.norm(v3.cross(d, U)), mid = (t: number): V3 => v3.mad(v3.mad(wr, d, t * c.len), U, 0), cur = (t: number) => cv * c.len * t * t * side
  tube(b, { path: t => v3.mad(v3.mad(mid(t), U, off(t) * c.h), inward, cur(t)), rad: t => [ptW(t) * c.th, ph(t) * c.h], up: U, nt: q(64, 6), na: q(34, 6), rect: CR.palm, part: WPART.claw, cap: [.03, .02], seg: 3, vert: rig, tb: u => u,
    disp: (t, a) => { const top = Math.exp(-(((a - .25) / .10) ** 2)), k = smooth(hg + .03, hg + .10, t) * (1 - smooth(.95, 1, t)); return bump(t, a) + top * k * (c.teeth ?? .05) * c.h * (.5 + .5 * Math.sin(t * 95)) * (1.2 + .8 * Math.sin(t * 23)) - rough * .5 * smooth(.3, .1, t) } })
  const hp = v3.mad(v3.mad(mid(hg - .03), U, c.h * .52), inward, cur(hg)), dl = c.len * (1 - hg + .035), ax = v3.cross(d, U), dh = curve([[0, .34], [.1, .42], [.3, .34], [.7, .22], [1, .04]])
  tube(b, { path: t => v3.mad(v3.mad(v3.mad(hp, d, t * dl), U, c.h * (.16 * Math.sin(t * PI * .9) - .42 * t * t)), inward, cur(lerp(hg, 1, t)) - cur(hg)), rad: t => [dh(t) * c.th * 1.25, dh(t) * c.h * .86], up: U, nt: q(40, 5), na: q(24, 5), rect: CR.dactyl, part: WPART.finger, cap: [.10, .02], seg: 4, vert: () => ({ pivot: sh, s: side, morph: hp, axis: ax }), tb: u => u,
    disp: (t, a) => bump(t, a) + Math.exp(-(((a - .75) / .10) ** 2)) * smooth(.08, .16, t) * (1 - smooth(.92, 1, t)) * (c.teeth ?? .05) * c.h * (.5 + .5 * Math.sin(t * 55 + 1)) * (1.2 + .8 * Math.sin(t * 17)) })
}

// ================================================================== true crabs
export interface CrabSpec {
  outline: (phi: number) => [number, number]          // x, z of the rim; phi 0 at the face, growing toward +x
  dome: number; deep: number; relief: (x: number, z: number) => number
  legs: { hip: V3; knee: V3; foot: V3; k: number }[]; r: [Pts, Pts]; flat: number; bow: number; hair?: number
  claw: ClawSpec; clawK?: [number, number]; rough?: number; eye: { base: V3; tip: V3; rs: number; r: number }; ant?: { root: V3; dir: V3; len: number }; extra?: (b: MeshBuilder, q: Q) => void; stand: number
}
function shellGrid(b: MeshBuilder, sp: Pick<CrabSpec, 'outline' | 'dome' | 'deep' | 'relief'>, q: Q, nr = 46, na = 128, y0 = 0) {
  for (const sd of [1, -1]) b.grid(q(nr, 4), q(na, 12), (u, a) => {
    const phi = a * 2 * PI, [ox, oz] = sp.outline(phi), th = Math.pow(u, .92) * PI / 2, r = Math.sin(th), x = ox * r, z = oz * r, h = Math.pow(Math.cos(th), .85), y = sd > 0 ? sp.dome * h + sp.relief(x, z) * smooth(0, .35, h) : -sp.deep * h
    return { p: [x, y0 + y, z], uv: ruv(sd > 0 ? CR.top : CR.under, .5 + .495 * u * Math.sin(phi), .5 + .495 * u * Math.cos(phi)), part: PART.body, pt: [x, z, u, sd] }
  }, { wrapV: true, flip: sd < 0 })
}
export const crab = (sp: CrabSpec) => (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq); shellGrid(b, sp, q)
  for (const sd of [1, -1]) {
    sp.legs.forEach((l, i) => { const m = (v: V3): V3 => [v[0] * sd, v[1], v[2]]; leg(b, { hip: m(l.hip), knee: m(l.knee), foot: m(l.foot), phase: ((i % 2) * .5 + (sd > 0 ? 0 : .5) + i * .07) % 1, r: sp.r.map(p => p.map(([x, y]) => [x, y * l.k] as [number, number])) as [Pts, Pts], flat: sp.flat, bow: sp.bow, q, rect: [CR.legU, CR.legL], na: 18, nt: 34, up: [0, 1, 0] }) })
    const kk = sp.clawK?.[sd > 0 ? 0 : 1] ?? 1, c = sp.claw; claw(b, kk === 1 ? c : { ...c, len: c.len * kk, h: c.h * kk, th: c.th * kk }, q, sd, sp.rough ?? 0)
    const e = sp.eye; stalkEye(b, [e.base[0] * sd, e.base[1], e.base[2]], [e.tip[0] * sd, e.tip[1], e.tip[2]], e.rs, e.r, CR.stalk, CR.eye, q)
    if (sp.ant) antenna(b, { root: [sp.ant.root[0] * sd, sp.ant.root[1], sp.ant.root[2]], dir: [sp.ant.dir[0] * sd, sp.ant.dir[1], sp.ant.dir[2]], len: sp.ant.len, r0: .0045, r1: .0008, rect: CR.ant, nt: q(22, 3), na: q(8, 3), droop: [0, -.1, 0] })
    // mouthparts: two folded doors below the eyes
    const [, fz] = sp.outline(0); tube(b, { path: t => [sd * lerp(.030, .012, t) * (sp.dome / .09), lerp(-sp.deep * .70, sp.deep * .05, t), fz * (.90 + .06 * Math.sin(t * PI * .8))], rad: t => { const k = .015 * sp.dome / .09 * Math.pow(Math.sin(PI * lerp(.12, .9, t)), .5); return [k, k * .5] }, up: [0, .2, 1], nt: q(14, 3), na: q(14, 4), rect: CR.mouth, part: PART.body, cap: [.2, .3], seg: 6 })
  }
  sp.extra?.(b, q); return b.build()
}
const legs = (hx: number, hy: number, hz: number[], ang: number[], up: number, kneeR: number[], footR: number[], stand: number, k: number[]) => ang.map((a, i) => { const A = a * rad, dx = Math.sin(A), dz = Math.cos(A); return { hip: [hx * (1 - .10 * Math.abs(i - 1.3)), hy, hz[i]] as V3, knee: [hx * .85 + dx * kneeR[i], up * (1 - .08 * i), hz[i] + dz * kneeR[i]] as V3, foot: [hx * .85 + dx * footR[i], -stand, hz[i] + dz * footR[i]] as V3, k: k[i] } })

// ---- shared shell paint: grain, pores, wet gloss, joints
const SHELL = /* glsl */ `
float gran(vec3 P, float f){ vec3 w=worley(P*f+uSeed,.9); return sqrt(sat(1.-w.x*w.x*2.8)); }
bool eyePaint(Pt p, inout Sk k, vec3 a, vec3 c){ if(p.part!=7) return false; float r=length(vec2(p.a,p.b)); vec2 h=vec2(p.a,p.b)*46.; float fac=smoothstep(.55,.2,length(fract(h)-.5)); float ps=smoothstep(.34,.20,length(vec2(p.a,p.b)-vec2(.10,.12))); k.col=mix(a,c,.25+.5*fac*smoothstep(.95,.3,r)); k.col=mix(k.col,vec3(.004),ps*.85); k.col*=mix(1.,.35,smoothstep(.72,.95,r)); k.rough=.07; k.h=0.; k.irid=.25; k.metal=.15; return true; }
float joint(float t){ return max(max(exp(-pow((t-.215)/.014,2.)),exp(-pow((t-.655)/.012,2.))),0.); }
`
const finCrab = (body: string) => `${SHELL}
void paint(Pt p, inout Sk k){ vec3 P=p.p; float sd=uSeed*2.1; float n1=fbm(P*9.+sd,5), n2=fbm(P*42.+sd,4); k.rough=.34+.10*n2; k.ao=1.; float seg=p.arc, t=p.a, an=p.b; bool isLeg=p.part==9, isClaw=p.part==10||p.part==11; float jt=isLeg&&seg>.5?joint(t):0.; float tipK=isLeg&&seg>.5?smoothstep(.86,.97,t):0.; float upK=isLeg||isClaw?smoothstep(-.4,.8,p.n.y):0.;
${body} }`

// ------------------------------------------------------------------ Sally Lightfoot
STAND.sally = .135
const sallyOut = (phi: number): [number, number] => { const c = Math.cos(phi), s = Math.sin(phi), e = .80, x = Math.sign(s) * Math.pow(Math.abs(s), e) * .185, z = Math.sign(c) * Math.pow(Math.abs(c), e) * (c > 0 ? .150 : .165); const f = smooth(.55, .95, c); const tooth = .006 * Math.max(0, Math.cos((phi > PI ? 2 * PI - phi : phi) * 9 - 6.4)) * smooth(.35, .8, Math.abs(s)) * (c > 0 ? 1 : 0); return [x * (1 + tooth * 6), z - f * .006 + tooth] }
const sally: CrabSpec = {
  outline: sallyOut, dome: .062, deep: .058, stand: .135, relief: (x, z) => .010 * Math.exp(-((x / .05) ** 2) - (((z - .03) / .05) ** 2)) + .008 * Math.exp(-((x / .035) ** 2) - (((z + .06) / .03) ** 2)) - .007 * Math.exp(-(((Math.abs(x) - .055 - .25 * Math.max(0, z)) / .010) ** 2)) * smooth(-.10, -.02, z) * (1 - smooth(.06, .10, z)) + .0022 * Math.sin(Math.abs(x) * 160 + z * 60) * smooth(.07, .13, Math.abs(x)),
  legs: legs(.145, -.022, [.072, .022, -.032, -.080], [52, 78, 103, 128], .098, [.215, .250, .250, .205], [.365, .420, .415, .345], .135, [.92, 1.05, 1.05, .9]), r: [[[0, .018], [.15, .030], [.5, .037], [.85, .031], [1, .020]], [[0, .020], [.12, .024], [.24, .022], [.5, .019], [.67, .015], [.80, .011], [1, .002]]], flat: .58, bow: .06,
  claw: { sh: [.095, -.028, .105], el: [.165, -.005, .185], wr: [.150, -.018, .232], dir: [-.52, -.10, 1], up: [.30, 1, .1], len: .150, h: .034, th: .024, arm: .023, teeth: .10, curve: .10 }, rough: .0016,
  eye: { base: [.082, .010, .128], tip: [.094, .044, .150], rs: .0105, r: .0165 }, ant: { root: [.040, .004, .146], dir: [.45, .25, 1], len: .055 },
}
const sallyPaint = finCrab(`
  if(eyePaint(p,k,srgb(0xE86A8C),srgb(0xFFC7A0))) return; vec3 red=srgb(0xD9290F), org=srgb(0xF5701C), dk=srgb(0x7A1710), pale=srgb(0xF7D9A8), bl=srgb(0x6FC3D6); vec3 c=mix(red,org,smoothstep(-.2,.3,n1)); 
  if(p.part==0&&seg<1.5&&p.side>0.){ float x=abs(p.a),z=p.b; float st=smoothstep(.25,.6,sin(x*150.+z*70.+n1*5.)*.5+.5)*smoothstep(.05,.13,x); vec3 q=worley(P*52.+n1,.9); float sp=smoothstep(.36,.22,q.x)*step(.35,q.z); c=mix(mix(dk,red,smoothstep(-.12,.10,z+n1*.12)),c,.55); c=mix(c,pale,sp*.80*smoothstep(-.17,.0,z)); c=mix(c,pale*.95,st*.55); c=mix(c,bl,smoothstep(.10,.145,z)*.45*step(x,.08)); float g=gran(P,170.); k.h+=.0011*g*smoothstep(.02,.12,x)+.0010*st+.0014*sp; c*=.80+.28*g; }
  else if(p.part==0&&seg<1.5){ c=mix(srgb(0xF2E3D2),srgb(0xE9A58C),smoothstep(.55,1.,seg)*.8+n1*.3); float pl=0.; for(int i=0;i<5;i++){ float y=.055-float(i)*.036; pl+=exp(-pow((p.b-y+abs(p.a)*.18)/.0022,2.))*step(.028,abs(p.a)); } float ap=exp(-pow((abs(p.a)-.030-.10*sat(-p.b))/.0022,2.))*step(p.b,.04); c*=1.-.45*sat(pl+ap); k.h-=.0016*sat(pl+ap); }
  else if(isLeg){ float band_=smoothstep(.35,.75,vnoise(vec3(t*14.+seg*9.,an*2.,sd))); c=mix(red*.9,org,upK*.45+n1*.4); c=mix(c,srgb(0xB01A20),band_*.55*(1.-seg)); c=mix(c,pale,smoothstep(.55,.8,vnoise(vec3(t*22.,an*9.,sd+3.)))*.45*(1.-seg)*upK); vec3 q=worley(P*70.,.9); c=mix(c,pale,smoothstep(.34,.2,q.x)*step(.5,q.z)*.7); c=mix(c,dk,jt*.8); c=mix(c,srgb(0x2A0D0A),tipK); float ln=sin(an*50.)*.5+.5; k.h+=.0006*gran(P,190.)-.0016*jt; float hr=step(.55,seg)*smoothstep(.70,.9,t); c*=1.-.25*hr*ln; }
  else if(isClaw){ c=mix(red*1.05,srgb(0xC23A6A),.35+n1*.4); c=mix(c,org,upK*.4); float g=gran(P,250.); c*=.82+.26*g; k.h+=.0007*g; float ft=p.part==11?smoothstep(.55,.95,t):seg>2.5?smoothstep(.80,.99,t):0.; c=mix(c,pale,ft*.85); vec3 q=worley(P*60.,.9); c=mix(c,pale,smoothstep(.30,.18,q.x)*step(.62,q.z)*.7); }
  else { c=mix(red,pale,.35+.3*n1); if(p.part==12) c=org; }
  k.col=c; k.rough=.26+.10*n2; k.irid=.05;`)

// ------------------------------------------------------------------ Japanese spider crab
STAND.spidercrab = .185
const spider: CrabSpec = {
  outline: phi => { const c = Math.cos(phi), s = Math.sin(phi); const r = c > 0 ? 1 - .16 * c * Math.abs(s) * 2 : 1.02; const w = .058 * (c > 0 ? 1 - .42 * c * c : 1), z = c > 0 ? .070 * c + .010 * smooth(.9, 1, c) : .066 * c; const sp = .0055 * Math.pow(Math.max(0, Math.cos(phi * 13)), 6); return [s * (w + sp) * r, z + c * sp] }, dome: .046, deep: .036, stand: .185,
  relief: (x, z) => { let d = .006 * Math.exp(-((x / .024) ** 2) - (((z - .015) / .02) ** 2)) + .006 * Math.exp(-(((Math.abs(x) - .028) / .016) ** 2) - (((z + .024) / .022) ** 2)); for (const [a, c] of [[0, .045], [0, .010], [0, -.018], [0, -.046], [.020, .022], [.034, -.004], [.022, -.030], [.040, -.030], [.028, .038], [.012, -.004]]) d += .0060 * Math.exp(-(((Math.abs(x) - a) / .0042) ** 2) - (((z - c) / .0042) ** 2)); return d },
  legs: [0, 1, 2, 3].map(i => { const A = [38, 68, 101, 134][i] * rad, dx = Math.sin(A), dz = Math.cos(A), h = [.030, .010, -.014, -.036][i]; return { hip: [.046 - .004 * Math.abs(i - 1.5), -.008, h] as V3, knee: [.046 + dx * .205, .105 - .012 * i, h + dz * .205] as V3, foot: [.046 + dx * .452, -.185, h + dz * .452] as V3, k: [1, 1.03, 1, .92][i] } }), r: [[[0, .0085], [.08, .0125], [.5, .0125], [.93, .0115], [1, .0095]], [[0, .0105], [.16, .0112], [.24, .0095], [.60, .0084], [.66, .0088], [.80, .0062], [1, .0010]]], flat: 1.05, bow: .035,
  claw: { sh: [.032, -.008, .052], el: [.115, .030, .170], wr: [.110, -.005, .218], dir: [-.42, -.34, 1], up: [.2, 1, .3], len: .150, h: .0125, th: .0105, arm: .0105, teeth: .10, curve: .05, hinge: .62 }, rough: .0012,
  eye: { base: [.012, .010, .066], tip: [.020, .015, .073], rs: .0028, r: .0042 }, ant: { root: [.007, .006, .074], dir: [.35, .1, 1], len: .035 },
  extra: (b, q) => { for (const s of [1, -1]) spike(b, [s * .006, .012, .074], [s * .42, .10, 1], .030, .0038, CR.stalk, q); for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const a = (.55 + i * .36), c = Math.cos(a), o = Math.sin(a); spike(b, [s * o * .053, .010, c * .062], [s * o, .25, c], .014, .0030, CR.stalk, q) } },
}
const spiderPaint = finCrab(`
  if(eyePaint(p,k,vec3(.02,.05,.03),vec3(.10,.22,.12))) return; vec3 org=srgb(0xDE6A2E), red=srgb(0xB23A1C), pale=srgb(0xF6E3C8), wh=srgb(0xFBF3E4); vec3 c=mix(red,org,.55+n1*.8);
  if(p.part==0&&seg<1.5&&p.side>0.){ float g=gran(P,210.), g2=gran(P,90.); c=mix(c,pale,smoothstep(.55,.95,g2)*.45); c=mix(c,srgb(0x8A8A5A),smoothstep(.05,.3,fbm(P*30.+5.,4))*.35); c*=.72+.36*g; k.h+=.0012*g+.0014*g2; }
  else if(p.part==0&&seg<1.5){ c=mix(wh,org,.18+n1*.3); float ap=exp(-pow((abs(p.a)-.016-.10*sat(-p.b))/.0012,2.))*step(p.b,.01); c*=1.-.4*ap; }
  else if(isLeg||isClaw){ float s=t+seg*3.1; float bn=smoothstep(.42,.60,vnoise(vec3(s*11.,an*1.6+3.,sd))); float und=smoothstep(.15,-.55,p.n.y); c=mix(c,wh,max(bn*.88,und*.75)); float sp=smoothstep(.34,.2,worley(P*150.,.9).x); c=mix(c,org,sp*bn*.5); c=mix(c,srgb(0x6A2412),jt*.75); c=mix(c,srgb(0x3A1C14),tipK*.9); if(isClaw&&(p.part==11||t>.62&&seg>2.5)) c=mix(c,wh,.55); float g=gran(P,430.); c*=.84+.2*g; k.h+=.0004*g-.0010*jt; }
  else c=mix(org,pale,.4+n1*.4);
  k.col=c; k.rough=.44+.12*n2;`)

// ================================================================== hermit crab in a turban shell
STAND.hermit = .165
const hermit = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq)
  // the shell: a tube whose radius grows as it winds down the spire. The opening faces forward, the spire leans back and to one side
  const turns = 5, k = .108, ax = v3.norm([-.74, -.34, .58]), X = v3.norm(v3.sub([0, -1, 0], v3.mul(ax, -ax[1]))), Y = v3.cross(ax, X), sc = .94, apex = v3.sub([0, .045, -.055], v3.add(v3.mul(ax, .36 * sc), v3.mul(X, .150 * sc)))
  const G = (t: number) => { const a = (t - 1) * turns * 2 * PI; return { a, g: Math.exp(k * a) * sc } }, center = (t: number): V3 => { const { a, g } = G(t); return v3.mad(v3.mad(v3.mad(apex, ax, .36 * g), X, Math.cos(a) * .150 * g), Y, Math.sin(a) * .150 * g) }, out = (t: number): V3 => { const { a } = G(t); return v3.add(v3.mul(X, Math.cos(a)), v3.mul(Y, Math.sin(a))) }
  const flare = (t: number) => 1 + .07 * smooth(.988, 1, t)
  tube(b, { path: center, rad: t => { const r = .176 * G(t).g * flare(t); return [r, r] }, up: out, nt: q(300, 26), na: q(64, 9), rect: [0, .5, .86, 1], part: PART.body, cap: [.001, 0], seg: 5, tb: u => 1 - Math.pow(1 - u, 1.55),
    disp: (t, a) => { const { a: w, g } = G(t), sh = (a + .75) % 1, knob = Math.pow(Math.max(0, Math.sin(w * 3.5)), 2); return g * (.026 * knob * (Math.exp(-(((sh - .86) / .05) ** 2)) + .8 * Math.exp(-(((sh - .14) / .05) ** 2))) + .0040 * Math.sin(a * PI * 2 * 14) + .0020 * Math.sin(w * 22)) } })
  tube(b, { path: t => center(1 - t * .055), rad: t => { const r = .176 * G(1 - t * .055).g * lerp(1.045, .86, smooth(0, .12, t)); return [r, r] }, up: t => out(1 - t * .055), nt: q(26, 4), na: q(48, 9), rect: [.87, .5, 1, 1], part: PART.body, cap: [0, .02], seg: 8, flip: true })
  // soft neck and shield reaching out of the opening
  const neck: V3 = [.0, .035, -.06], face: V3 = [.0, .035, .225]
  tube(b, { path: t => bez(neck, [0, .075, .10], face, t), rad: t => { const r = lerp(.105, .058, smooth(.1, 1, t)); return [r, r * .82] }, nt: q(40, 5), na: q(36, 7), rect: CR.merus, part: PART.body, cap: [.05, .16], seg: 0, disp: (t, a) => .006 * Math.sin(a * PI * 14) * Math.exp(-(((t - .55) / .2) ** 2)) * .4 })
  const R: [Pts, Pts] = [[[0, .024], [.2, .033], [.7, .034], [1, .027]], [[0, .029], [.18, .033], [.26, .028], [.55, .028], [.68, .022], [.8, .019], [1, .003]]]
  for (const sd of [1, -1]) {
    ;[[52, .16, .335], [83, .185, .36]].forEach(([a, kr, fr], i) => { const A = a * rad, dx = Math.sin(A) * sd, dz = Math.cos(A), h: V3 = [sd * .060, .010, .135 - i * .055]; leg(b, { hip: h, knee: [h[0] + dx * kr, .085, h[2] + dz * kr], foot: [h[0] + dx * fr, -.165, h[2] + dz * fr], phase: (i * .5 + (sd > 0 ? 0 : .5)) % 1, r: R, flat: 1.05, bow: .10, q, rect: [CR.legU, CR.legL], na: 20, nt: 40, up: [0, 1, 0] }) })
    const kk = sd > 0 ? 1.22 : .95; claw(b, { sh: [.052, -.005, .175], el: [.105, .005, .262], wr: [.092, -.020, .315], dir: [-.28, -.30, 1], up: [.28, 1, .25], len: .175 * kk, h: .046 * kk, th: .036 * kk, arm: .035, teeth: .10, curve: .06 }, q, sd, .004)
    stalkEye(b, [sd * .020, .065, .225], [sd * .034, .140, .262], .0085, .0135, CR.stalk, CR.eye, q, .9)
    antenna(b, { root: [sd * .036, .052, .238], dir: [sd * .50, .30, 1], len: .34, r0: .0058, r1: .0010, droop: [0, -.16, 0], rect: CR.ant, nt: q(36, 5), na: q(8, 3), ring: 120 }); antenna(b, { root: [sd * .010, .060, .240], dir: [sd * .16, .75, 1], len: .10, r0: .0038, r1: .0018, rect: CR.ant, nt: q(12, 3), na: q(7, 3) })
  }
  return b.build()
}
const hermitPaint = finCrab(`
  if(eyePaint(p,k,srgb(0x1C6A6A),srgb(0x7FE0C8))) return; vec3 red=srgb(0xC2301A), org=srgb(0xE0602A), wh=srgb(0xFFF1E2), dk=srgb(0x4A120E);
  if(p.arc>7.5&&p.part==0){ vec3 na=mix(srgb(0xF4EEE2),srgb(0xD8E2E8),n1+.5); k.col=mix(na,vec3(.03,.018,.014),smoothstep(.10,.55,p.a)); k.rough=.18; k.irid=.55*(1.-smoothstep(.05,.3,p.a)); k.metal=.1; k.ao=1.-.8*smoothstep(.05,.5,p.a); return; }
  if(p.arc>4.5&&p.arc<5.5&&p.part==0){ float w=(p.a-1.)*5.*6.2832, a=p.b; vec3 cr=srgb(0xE6D2AE), br=srgb(0x7E5230), gn=srgb(0x66784E), pk=srgb(0xC0808E); float fl=vnoise(vec3(w*1.6,a*5.,1.)); vec3 c=mix(cr,br,smoothstep(.40,.62,vnoise(vec3(w*3.5,a*3.,1.))*.7+fl*.3)*.85); float chk=smoothstep(.1,.5,sin(a*87.96))*smoothstep(-.2,.4,sin(w*9.+a*12.)); c=mix(c,srgb(0x4C3420),chk*.45); float rib=sin(a*87.96); c*=.84+.18*rib;
    c=mix(c,gn,smoothstep(.02,.30,fbm(P*8.+3.,5))*.6); c=mix(c,pk,smoothstep(.12,.24,fbm(P*11.+9.,5))*.8); vec3 bw=worley(P*26.,.9); float ba=smoothstep(.30,.22,bw.x)*step(.88,bw.z); c=mix(c,vec3(.75,.72,.66),ba); float lip=smoothstep(.990,.998,p.a); c=mix(c,srgb(0xF4EEE2),lip); k.h+=.0018*rib+.0026*n2+.0012*sin(w*44.)+.006*ba; float suture=smoothstep(.40,.5,abs(fract(a+.25)-.5)); k.col=c*(.80+.35*n1); k.rough=.55+.2*n2-.25*lip; k.ao=mix(1.,.45,suture*.8); return; }
  vec3 c=mix(red,org,.35+n1*.8); vec3 q=worley(P*30.+sd,.75); float ring=smoothstep(.34,.30,q.x), sp=smoothstep(.27,.22,q.x); c=mix(c,dk,ring*.85); c=mix(c,wh,sp); float g=gran(P,210.); c*=.80+.28*g; k.h+=.0010*g*(1.-sp)+.0015*sp; c=mix(c,dk,jt*.6); c=mix(c,srgb(0x240A08),tipK); float hr=smoothstep(.62,.85,vnoise(vec3(p.uv*vec2(240.,60.),1.))); c=mix(c,srgb(0xE8A070),hr*.35); k.h+=.0012*hr;
  if(p.part==11||(seg>2.5&&seg<3.5&&t>.88)) c=mix(c,dk*.5,smoothstep(.8,.98,t)); if(p.part==12){ c=mix(org,wh,step(.5,fract(t*26.))*.5); k.h=0.; } if(p.uv.y<.14&&p.uv.x<.15&&p.part==0) c=mix(srgb(0xE86A3A),wh,.25+.3*sin(t*30.)); k.col=c; k.rough=.36+.12*n2;`)

// ================================================================== lobsters and shrimp
export interface DecaSpec {
  top: Pts; side: Pts; bot: Pts                       // carapace half profiles over z' 0 (rostrum base) … 1 (rear edge)
  car: [number, number]                               // z of carapace front and rear
  seg: { n: number; z1: number; h: Pts; w: Pts; pleura: number }   // abdomen: rear end z, height, width over 0…1
  hump?: number; rostrum: { len: number; r: number; up: number }
  legs: { hip: V3; knee: V3; foot: V3; k: number }[]; r: [Pts, Pts]; flat: number; claw?: ClawSpec; clawK?: [number, number]; rough?: number
  ant: { root: V3; dir: V3; len: number; r0: number; r1: number; droop?: V3; ring?: number }[]; eye: { base: V3; tip: V3; rs: number; r: number }
  fan: { len: number; w: number }; swim: number; extra?: (b: MeshBuilder, q: Q, surf: (s: number, a: number) => V3) => void
}
export const deca = (sp: DecaSpec) => (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), T = curve(sp.top), S = curve(sp.side), B = curve(sp.bot), [z0, z1] = sp.car, up = (a: number, h: number, bt: number) => Math.cos(a) >= 0 ? Math.cos(a) * h : Math.cos(a) * bt
  const surf = (s: number, a: number): V3 => { const c = s < .06 ? Math.sqrt(1 - (1 - s / .06) ** 2) : 1; const g = .0075 * Math.exp(-(((s - .52 - .16 * (Math.abs(a) / PI)) / .028) ** 2)) * smooth(2.4, 1.9, Math.abs(a)), dl = .0030 * Math.exp(-((a / .05) ** 2)) * smooth(.55, .62, s), w = Math.max(0, Math.sin(Math.abs(a))); const k = 1 - g * 6 - dl * 5; return [Math.sign(a) * Math.pow(w, .88) * S(s) * c * k, up(a, T(s), B(s)) * c * k, lerp(z0, z1, s)] }
  // carapace, tucked into the first ring of the tail
  b.grid(q(74, 9), q(64, 10), (u, v) => { const a = (v - .5) * 2 * PI, s = Math.pow(u, 1.15) * 1.03, p = surf(Math.min(s, 1), a); if (s > 1) { p[0] *= .90; p[1] *= .90 } return { p, uv: ruv(CR.top, u, v), part: WPART.tail, pt: [s, Math.abs(a) / PI, 0, a < 0 ? -1 : 1] } }, { flip: true })
  const zz = (t: number) => lerp(z1, sp.seg.z1, t), Hh = curve(sp.seg.h), Ww = curve(sp.seg.w), hump = sp.hump ?? 0, n = sp.seg.n
  // soft underside
  tube(b, { path: t => [0, -.010 + hump * Math.sin(t * PI) * .8, zz(t)], rad: t => [Ww(t) * .72, Hh(t) * .55], nt: q(26, 5), na: q(20, 5), rect: CR.under, part: WPART.tail, cap: [.02, .04], seg: 7 })
  for (let j = 0; j < n; j++) {
    const a0 = j / n, a1 = (j + 1) / n, A = 118 * rad; const cell: Rect = [lerp(CR.abd[0], CR.abd[2], j / n) + .002, CR.abd[1], lerp(CR.abd[0], CR.abd[2], (j + 1) / n) - .002, CR.abd[3]]
    b.grid(q(16, 3), q(48, 8), (u, v) => { const a = (v - .5) * 2 * A, t = lerp(a0 - .02, a1 + .022, u), over = 1 + .035 * smooth(.15, .9, u) - .03 * smooth(.9, 1, u) - .05 * smooth(.12, 0, u), low = smooth(70 * rad, 112 * rad, Math.abs(a)), x = Math.sin(a) * Ww(t) * over * (1 + .16 * low), y0 = Math.cos(a) * Hh(t) * over, spk = low * sp.seg.pleura * (1 - Math.pow(Math.abs(u - .62) / .62, 1.5)); return { p: [x, y0 - spk + hump * Math.sin(t * PI), zz(t) - low * .012 * u], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, Math.abs(a) / A, 20 + j, a < 0 ? -1 : 1] } }, { flip: true })
  }
  // tail fan
  const fz = sp.seg.z1 + .004, fy = -.004, F = sp.fan
  const plate = (ang: number, sx: number, w: number, len: number, y: number, tag: number) => { const root: V3 = [sx * .018, fy + y, fz], d: V3 = [Math.sin(ang), -.03, -Math.cos(ang)], bk: V3 = [Math.cos(ang), 0, Math.sin(ang)]; finSheet(b, { part: WPART.fan, rect: CD.fan, nt: q(22, 4), nr: q(26, 5), pivot: root, axis: [0, 1, 0], P: (t, r) => { const wd = w * (.42 + .75 * smooth(0, .6, r)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .62) / .385, 2.6))); return v3.add(v3.add(v3.mad(root, d, r * len), v3.mul(bk, (t - .5) * wd)), [0, .010 * Math.sin(t * PI) - .012 * r * r, 0]) }, thick: (t, r) => .0052 * (1 - .75 * r) * (1 + .5 * Math.exp(-(((t - .5) / .1) ** 2))), xchan: () => tag }) }
  plate(0, 0, F.w * .92, F.len, .004, 0); for (const s of [1, -1]) { plate(s * .34, s, F.w * .84, F.len * 1.0, 0, 1); plate(s * .72, s * 1.4, F.w * .92, F.len * .98, -.005, 2) }
  for (const s of [1, -1]) {
    if (sp.swim > 0) for (let j = 0; j < n - 1; j++) { const t = (j + .55) / n, root: V3 = [s * Ww(t) * .62, -Hh(t) * .45 + hump * Math.sin(t * PI), zz(t)]; finSheet(b, { part: WPART.paddle, rect: CR.mouth, nt: q(8, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .030 * (sp.swim / .05) * Math.sin(Math.min(1, r * 1.6 + .25) * PI * .62) + s * .004, root[1] - r * sp.swim, root[2] - r * .012], thick: (_, r) => .0022 * (1 - r * .7) }) }
    sp.legs.forEach((l, i) => { const m = (v: V3): V3 => [v[0] * s, v[1], v[2]]; leg(b, { hip: m(l.hip), knee: m(l.knee), foot: m(l.foot), phase: (i * .26 + (s > 0 ? 0 : .5)) % 1, r: sp.r.map(p => p.map(([x, y]) => [x, y * l.k] as [number, number])) as [Pts, Pts], flat: sp.flat, bow: .05, q, rect: [CR.legU, CR.legL], na: 14, nt: 28, up: [0, 1, 0] }) })
    if (sp.claw) { const kk = sp.clawK?.[s > 0 ? 0 : 1] ?? 1, c = sp.claw; claw(b, { ...c, h: c.h * kk, th: c.th * kk, len: c.len * lerp(1, kk, .4) }, q, s, sp.rough ?? 0) }
    for (const a of sp.ant) { antenna(b, { root: [a.root[0] * s, a.root[1], a.root[2]], dir: [a.dir[0] * s, a.dir[1], a.dir[2]], len: a.len, r0: a.r0, r1: a.r1, droop: a.droop, ring: a.ring, rect: CR.ant, nt: q(54, 6), na: q(10, 3) }); if (a.r0 > .006) tube(b, { path: t => v3.mad([a.root[0] * s, a.root[1], a.root[2] - a.r0 * 3], v3.norm([a.dir[0] * s, a.dir[1], a.dir[2]]), t * a.r0 * 5.5), rad: t => { const r = a.r0 * (1.75 - .5 * t); return [r, r] }, nt: q(14, 3), na: q(16, 4), rect: CD.base, part: PART.body, cap: [.2, .1], seg: 6 }) }
    const e = sp.eye; stalkEye(b, [e.base[0] * s, e.base[1], e.base[2]], [e.tip[0] * s, e.tip[1], e.tip[2]], e.rs, e.r, CR.stalk, CD.eye, q)
  }
  if (sp.rostrum.len > 0) spike(b, [0, T(.06) * .75, z0 - .012], [0, sp.rostrum.up, 1], sp.rostrum.len, sp.rostrum.r, CD.base, q)
  sp.extra?.(b, q, surf); return b.build()
}
const walk = (hx: number, hy: number, zs: number[], ang: number[], ky: number, kr: number, fr: number[], st: number, ks: number[]) => zs.map((z, i) => { const A = ang[i] * rad; return { hip: [hx, hy, z] as V3, knee: [hx + Math.sin(A) * kr, ky, z + Math.cos(A) * kr] as V3, foot: [hx + Math.sin(A) * fr[i], -st, z + Math.cos(A) * fr[i]] as V3, k: ks[i] } })

// ------------------------------------------------------------------ European lobster
STAND.lobster = .098
const lobster: DecaSpec = {
  car: [.36, -.035], top: [[0, .028], [.1, .046], [.3, .060], [.55, .066], [.8, .066], [1, .060]], side: [[0, .022], [.1, .040], [.3, .056], [.55, .064], [.8, .064], [1, .058]], bot: [[0, .020], [.1, .034], [.4, .044], [1, .042]],
  seg: { n: 6, z1: -.40, h: [[0, .054], [.5, .048], [1, .034]], w: [[0, .060], [.4, .058], [1, .040]], pleura: .026 }, rostrum: { len: .075, r: .011, up: .10 },
  legs: walk(.040, -.030, [.150, .105, .055, .005], [42, 70, 100, 128], .035, .100, [.200, .215, .215, .205], .098, [1.05, 1.05, .95, .9]), r: [[[0, .008], [.3, .0105], [1, .0095]], [[0, .010], [.2, .0098], [.5, .0082], [.75, .0062], [1, .0012]]], flat: 1.1,
  claw: { sh: [.036, -.022, .205], el: [.112, -.008, .335], wr: [.118, -.020, .392], dir: [-.10, -.10, 1], up: [.80, .55, 0], len: .285, h: .056, th: .027, arm: .021, teeth: .085, curve: .05, hinge: .52 }, clawK: [1.10, .88], rough: .0022,
  ant: [{ root: [.026, .010, .375], dir: [.40, .22, 1], len: .92, r0: .0072, r1: .0011, droop: [.05, -.20, -.25], ring: 260 }, { root: [.011, .022, .380], dir: [.20, .45, 1], len: .17, r0: .0034, r1: .0008 }, { root: [.014, .020, .380], dir: [.42, .30, 1], len: .15, r0: .0034, r1: .0008 }], eye: { base: [.018, .030, .358], tip: [.027, .036, .374], rs: .0065, r: .0098 }, fan: { len: .098, w: .070 }, swim: .034,
  extra: (b, q, surf) => { for (const s of [1, -1]) { for (let i = 0; i < 3; i++) spike(b, [s * .0085, .034 + i * .004, .395 - i * .020], [s * .55, .35, 1], .014, .0034, CD.base, q); spike(b, surf(.16, s * .75), [s * .5, .35, 1], .020, .0050, CD.base, q); spike(b, surf(.09, s * 1.3), [s * .7, .1, 1], .018, .0046, CD.base, q) } },
}
const lobsterPaint = finCrab(`
  if(eyePaint(p,k,vec3(.010,.012,.02),vec3(.05,.07,.10))) return; vec3 ink=srgb(0x081631), bl=srgb(0x1B4380), cr=srgb(0xE8C98E), org=srgb(0xD26A2C), wh=srgb(0xF3E2BE); vec3 c=mix(ink,bl,smoothstep(-.25,.35,n1+n2*.4)); float g=gran(P,340.); vec3 w=worley(P*62.+sd,.95), w2=worley(P*150.,.9);
  float sp=smoothstep(.36,.16,w.x+n2*.25)*step(.40,w.z)*.9, sp2=smoothstep(.34,.2,w2.x)*step(.62,w2.z); float low=smoothstep(.15,-.75,p.n.y)*(p.part==14?0.:1.); c=mix(c,cr,sat(sp*.75+sp2*.55)); c=mix(c,mix(cr,org,.35+n1*.5),low*.8);
  if(p.part==13&&seg>19.){ float e=smoothstep(.86,.97,p.a); c=mix(c,org*.9,e*.45); c=mix(c,cr,smoothstep(.72,1.,p.b)*.7); k.ao*=mix(.45,1.,smoothstep(.0,.16,p.a)); k.h+=.0010*smoothstep(.08,.14,p.a); float hinge=exp(-pow((p.b-.72)/.05,2.))*exp(-pow((p.a-.1)/.08,2.)); c=mix(c,org,hinge*.6); }
  if(p.part==13&&seg<.5){ float gr=exp(-pow((p.a-.52-.16*p.b)/.016,2.))*step(p.b,.72); c*=1.-.55*gr; k.ao*=1.-.4*gr; float ml=exp(-pow(p.b/.012,2.))*step(.55,p.a); c*=1.-.6*ml; }
  if(p.part==13&&seg>6.5&&seg<7.5) c=wh*(.75+.25*n1);
  if(isLeg){ c=mix(c,org,jt*.6+.15); c=mix(c,srgb(0xE0A060),smoothstep(.70,.95,t)*step(.5,seg)*.7); }
  if(isClaw){ float th=p.part==11?1.:smoothstep(.56,.7,t)*step(2.5,seg); float ed=th*exp(-pow((an-(p.part==11?.75:.25))/.085,2.)); c=mix(c,wh,ed*.92); c=mix(c,cr,low*.35); c=mix(c,org,exp(-pow((t-.02)/.06,2.))*.6+(p.part==11?smoothstep(.15,.0,t)*.6:0.)); k.h+=.0012*g; }
  if(p.part==14||p.part==15||(p.part==0&&seg<1.)){ float ry=finRays(p.a,p.b,16.,.5).x; if(p.part==14){ c=mix(c,cr,smoothstep(.80,.96,p.b)*.75); k.h+=.0009*ry; c*=.85+.2*ry; } if(p.part==15) c=mix(org,wh,.5); }
  if(p.part==12){ c=mix(srgb(0xB23A1E),srgb(0xE07A3A),step(.5,fract(t*70.))*.6); k.h=0.; k.rough=.5; k.col=c; return; }
  c*=.80+.26*g; k.h+=.0009*g; k.col=c; k.rough=.22+.10*n2+.12*sp; k.irid=.06;`)

// ------------------------------------------------------------------ painted spiny lobster
STAND.spinylobster = .105
const spiny: DecaSpec = {
  car: [.33, -.035], top: [[0, .034], [.1, .052], [.3, .066], [.6, .074], [.85, .072], [1, .062]], side: [[0, .030], [.1, .046], [.3, .060], [.6, .070], [.85, .068], [1, .060]], bot: [[0, .024], [.1, .038], [.4, .048], [1, .044]],
  seg: { n: 6, z1: -.40, h: [[0, .056], [.5, .050], [1, .034]], w: [[0, .062], [.4, .060], [1, .040]], pleura: .030 }, rostrum: { len: 0, r: 0, up: 0 },
  legs: walk(.044, -.032, [.225, .165, .105, .050, .000], [28, 50, 76, 102, 126], .055, .125, [.270, .275, .265, .255, .235], .105, [1.05, 1.1, 1.1, 1, .9]), r: [[[0, .0085], [.3, .0110], [1, .0100]], [[0, .0105], [.2, .0100], [.5, .0078], [.75, .0058], [1, .0012]]], flat: 1.05,
  ant: [{ root: [.034, .020, .345], dir: [.34, .30, 1], len: 1.30, r0: .0135, r1: .0020, droop: [.10, -.10, -.16], ring: 210 }, { root: [.012, .036, .345], dir: [.18, .62, 1], len: .36, r0: .0042, r1: .0010, droop: [.1, -.1, 0] }], eye: { base: [.022, .042, .325], tip: [.036, .056, .336], rs: .0085, r: .0135 }, fan: { len: .120, w: .082 }, swim: .036,
  extra: (b, q, surf) => { for (const s of [1, -1]) { spike(b, [s * .020, .054, .315], [s * .28, .95, 1], .062, .0088, CD.base, q, {}, PART.body, [0, -.10, .25]); for (const [u, a, l] of [[.14, .42, .026], [.20, .85, .024], [.28, .40, .022], [.30, 1.15, .020], [.38, .75, .020], [.46, .38, .017], [.62, .60, .015], [.66, .25, .013], [.74, .90, .014], [.82, .50, .012], [.24, 1.5, .018], [.42, 1.4, .016]] as [number, number, number][]) spike(b, surf(u, s * a), [s * Math.sin(a) * .7, Math.cos(a) * .7 + .1, .75], l, l * .26, CD.base, q, { part: WPART.tail }, WPART.tail); for (let i = 0; i < 4; i++) spike(b, [s * (.036 + i * .004), .034, .345 + i * .012], [s * .5, .8, .6], .014, .0036, CD.base, q) } },
}
const spinyPaint = finCrab(`
  if(eyePaint(p,k,vec3(.012,.010,.012),vec3(.08,.05,.06))) return; vec3 gn=srgb(0x1E8A6E), tq=srgb(0x34B7B0), blk=srgb(0x081018), wh=srgb(0xF6F4E6), bl=srgb(0x1C4FB0), pk=srgb(0xF08CA8); float g=gran(P,170.); vec3 c;
  if(p.part==13&&seg<.5){ float s=p.a, a=p.b; vec2 q=vec2(s*6.,a*7.)+vec2(fbm(P*18.,3),fbm(P*18.+7.,3))*1.1; float m=sin(q.x*3.+sin(q.y*2.2)*1.6)*sin(q.y*3.1+1.); float ln=smoothstep(.22,.06,abs(m)); c=mix(gn,tq,smoothstep(.1,.7,m)); c=mix(c,blk,smoothstep(.1,-.25,m)*.95); c=mix(c,wh,ln*.92); c=mix(c,bl,smoothstep(.55,.9,a)*.55); k.h+=.0014*g; }
  else if(p.part==13&&seg>19.){ float e=smoothstep(.62,.68,p.a)*(1.-smoothstep(.84,.90,p.a)); c=mix(gn*.8,tq,.3+n1); c=mix(c,blk,smoothstep(.54,.60,p.a)*(1.-smoothstep(.90,.95,p.a))); c=mix(c,wh,e); vec3 w=worley(P*80.,.9); c=mix(c,wh,smoothstep(.3,.18,w.x)*step(.6,w.z)*.7*step(p.a,.5)); float pl=smoothstep(.78,.86,p.b); c=mix(c,mix(blk,wh,step(.5,fract(p.a*2.4+.2))),pl*.85); k.ao*=mix(.45,1.,smoothstep(.0,.16,p.a)); }
  else if(isLeg){ float st=smoothstep(.05,.0,abs(abs(an-.5)-.25)-.045); c=mix(bl*.55,blk,.45+n1); c=mix(c,wh,st*.95); c=mix(c,srgb(0xE8A23C),jt*.5); c=mix(c,srgb(0xD98A5A),tipK); }
  else if(p.part==12){ c=mix(wh,pk,smoothstep(.10,.02,t)); c=mix(c,wh*.92,step(.5,fract(t*46.))*.2); vec2 th=fract(vec2(t*95.,an*6.))-.5; k.h+=.0016*smoothstep(.24,.05,length(th)); k.col=c; k.rough=.42; return; }
  else if(p.part==14){ float ry=finRays(p.a,p.b,18.,.5).x; c=mix(tq,gn,.4+n1); c=mix(c,blk,band(p.b,.40,.10,.04)); c=mix(c,wh,band(p.b,.52,.03,.02)); c=mix(c,srgb(0xD98040),smoothstep(.62,.95,p.b)*.8); c*=.8+.25*ry; k.h+=.0008*ry; }
  else if(p.part==15){ c=mix(bl,wh,smoothstep(.75,.95,p.b)); } else if(p.part==13) c=mix(srgb(0xD9D2B4),bl,.25+n1*.4);
  else { c=mix(pk,srgb(0xE86A8A),n1+.4); if(p.arc>8.5) c=mix(blk,wh,smoothstep(.35,.75,t)); if(p.arc>5.5&&p.arc<6.5) c=mix(pk,wh,.3+n1*.4); vec2 th=fract(vec2(t*9.,an*7.))-.5; c=mix(c,wh,smoothstep(.3,.1,length(th))*.3); }
  c*=.84+.2*g; k.col=c; k.rough=.24+.10*n2; k.irid=.08;`)

// ------------------------------------------------------------------ cleaner shrimp
STAND.cleanershrimp = .150
const cleaner: DecaSpec = {
  car: [.30, .02], top: [[0, .026], [.1, .046], [.4, .070], [.8, .078], [1, .074]], side: [[0, .018], [.1, .030], [.4, .046], [.8, .050], [1, .046]], bot: [[0, .016], [.1, .030], [.4, .050], [1, .052]],
  seg: { n: 6, z1: -.36, h: [[0, .072], [.3, .074], [.7, .046], [1, .026]], w: [[0, .046], [.4, .044], [1, .022]], pleura: .030 }, hump: .052, rostrum: { len: .095, r: .0085, up: .22 },
  legs: walk(.028, -.042, [.190, .150, .105, .062, .022], [26, 48, 74, 100, 122], .012, .085, [.205, .215, .215, .210, .195], .150, [.95, 1.1, 1, 1, 1]), r: [[[0, .0048], [.4, .0062], [1, .0054]], [[0, .0056], [.3, .0046], [.7, .0036], [1, .0009]]], flat: 1,
  ant: [{ root: [.016, .010, .318], dir: [.52, .22, 1], len: 1.15, r0: .0042, r1: .0010, droop: [.25, -.10, -.55] }, { root: [.008, .024, .320], dir: [.22, .75, 1], len: .95, r0: .0036, r1: .0010, droop: [.25, .05, -.75] }, { root: [.010, .022, .320], dir: [.48, .55, 1], len: .90, r0: .0036, r1: .0010, droop: [.35, -.10, -.60] }], eye: { base: [.014, .028, .292], tip: [.026, .034, .306], rs: .0065, r: .0125 }, fan: { len: .135, w: .066 }, swim: .046,
}
const cleanerPaint = finCrab(`
  if(eyePaint(p,k,vec3(.02,.03,.02),vec3(.12,.16,.10))) return; vec3 yl=srgb(0xE9A53C), red=srgb(0xD8162A), wh=srgb(0xFFFDF4); vec3 c=mix(yl,srgb(0xF7E2B4),smoothstep(-.1,.4,n1)); k.trans=.45;
  if(p.part==13){ float a=p.b*(seg>19.?1.18:1.8); float ws=smoothstep(.085,.055,a), rs=smoothstep(.40,.34,a); c=mix(c,red,rs); c=mix(c,wh,ws); if(seg>19.){ k.ao*=mix(.6,1.,smoothstep(.0,.14,p.a)); } k.trans=mix(.34,.10,rs); }
  else if(p.part==12){ c=wh; k.trans=0.; k.col=c; k.rough=.4; return; }
  else if(p.part==14){ float m=abs(p.a-.5); c=mix(red,wh,smoothstep(.10,.06,m)*step(p.b,.6)); vec2 q=vec2(p.b,p.a); c=mix(c,wh,smoothstep(.11,.08,length((q-vec2(.72,.30))*vec2(1.,.7)))+smoothstep(.11,.08,length((q-vec2(.72,.70))*vec2(1.,.7)))); k.h+=.0004*finRays(p.a,p.b,14.,.5).x; }
  else if(isLeg){ c=mix(yl,srgb(0xFFF0C8),.4+n1*.5); c=mix(c,red,jt*.4); k.trans=.4; }
  else if(p.part==15){ c=mix(red,wh,.35); k.trans=.4; } else { c=mix(c,red,.35); if(p.arc>8.5) c=red; }
  k.col=c; k.rough=.24+.06*n2; k.irid=.06; k.h+=.0002*n2;`)

// ================================================================== registry
const W0 = (stride: number, lift: number, bob: number, ant: number): [number, number, number, number] => [stride, lift, bob, ant]
export const CRUSTACEANS: Species[] = [
  { id: 'sally', name: 'Sally Lightfoot crab', latin: 'Grapsus grapsus', size: .26, rig: 'walker', mesh: crab(sally), paint: sallyPaint, tex: [1, 1], look: { wave: W0(.16, .050, .008, .25), fins: [-9, 1, .75, 0], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'spidercrab', name: 'Japanese spider crab', latin: 'Macrocheira kaempferi', size: 3.0, rig: 'walker', mesh: crab(spider), paint: spiderPaint, tex: [2, 2], look: { wave: W0(.13, .055, .010, .15), fins: [-9, 1, .55, 0], detail: [60, 60, .08, .3], sheen: .06 } },
  { id: 'hermit', name: 'White-spotted hermit crab', latin: 'Dardanus megistos', size: .22, rig: 'walker', mesh: hermit, paint: hermitPaint, tex: [1, 1], look: { wave: W0(.12, .040, .010, .35), fins: [-9, 1, .60, 0], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'lobster', name: 'European lobster', latin: 'Homarus gammarus', size: .55, rig: 'walker', mesh: deca(lobster), paint: lobsterPaint, tex: [2, 2], look: { wave: W0(.080, .024, .004, .30), fins: [-.035, .40, .62, .35], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'spinylobster', name: 'Painted spiny lobster', latin: 'Panulirus versicolor', size: .42, rig: 'walker', mesh: deca(spiny), paint: spinyPaint, tex: [2, 2], look: { wave: W0(.095, .030, .004, .34), fins: [-.035, .42, .4, .35], detail: [1, 1, 0, 1], sheen: .10 } },
  { id: 'cleanershrimp', name: 'Cleaner shrimp', latin: 'Lysmata amboinensis', size: .075, rig: 'walker', mesh: deca(cleaner), paint: cleanerPaint, tex: [1, 1], look: { wave: W0(.080, .030, .006, .42), fins: [.02, .46, .4, .7], detail: [1, 1, 0, 1], sheen: .25 } },
]

// ================================================================== peacock mantis shrimp
STAND.mantisshrimp = .092
const mantisShrimp = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), H = curve([[0, .030], [.08, .048], [.20, .056], [.34, .050], [.42, .054], [.60, .064], [.85, .066], [1, .056]]), Wd = curve([[0, .026], [.08, .046], [.20, .054], [.34, .046], [.42, .052], [.60, .070], [.85, .076], [1, .062]]), Z = (t: number) => lerp(.33, -.36, t), arch = (t: number) => .058 * smooth(.45, .0, t) ** 1.4
  tube(b, { path: t => [0, arch(t) - .012, Z(t)], rad: t => [Wd(t) * .74, H(t) * .62], nt: q(40, 7), na: q(22, 6), rect: CR.under, part: WPART.tail, cap: [.05, .04], seg: 7 })
  const plates: [number, number, number][] = [[0, .235, .50], [.225, .30, .60], [.29, .365, .64], [.355, .43, .68]]; for (let i = 0; i < 7; i++) plates.push([.42 + i * .083, .42 + (i + 1) * .083 + .010, .74])
  plates.forEach(([a0, a1, A0], j) => { const A = A0 * PI, cell: Rect = j === 0 ? [.005, .505, .495, .995] : [lerp(CR.abd[0], CR.abd[2], (j - 1) / 10) + .001, CR.abd[1], lerp(CR.abd[0], CR.abd[2], j / 10) - .001, CR.abd[3]]
    b.grid(q(j ? 13 : 34, 3), q(54, 9), (u, v) => { const a = (v - .5) * 2 * A, t = lerp(a0, a1, u), ov = (1 + .045 * smooth(.1, .9, u) - .05 * smooth(.92, 1, u)) * (j ? 1 : Math.sqrt(1 - (1 - Math.min(1, u / .10)) ** 2) * .98 + .02), low = smooth(.55 * A, A, Math.abs(a)), ridge = j > 3 ? .0016 * Math.pow(Math.abs(Math.cos(a * 4)), 10) : 0; return { p: [Math.sin(a) * (Wd(t) * ov + ridge) * (1 + .10 * low), arch(t) + Math.cos(a) * (H(t) * ov + ridge) - low * .010, Z(t)], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, Math.abs(a) / A, 20 + j, a < 0 ? -1 : 1] } }, { flip: true }) })
  const fy = -.002, fz = -.355
  const plate = (ang: number, off: number, w: number, len: number, y: number, tag: number) => { const root: V3 = [off, fy + y, fz], d: V3 = [Math.sin(ang), -.10, -Math.cos(ang)], bk: V3 = [Math.cos(ang), 0, Math.sin(ang)]; finSheet(b, { part: WPART.fan, rect: CD.fan, nt: q(24, 4), nr: q(28, 5), pivot: root, axis: [0, 1, 0], P: (t, r) => { const wd = w * (.55 + .6 * smooth(0, .5, r)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .55) / .455, 2.4))); return v3.add(v3.add(v3.mad(root, d, r * len), v3.mul(bk, (t - .5) * wd)), [0, .016 * Math.sin(t * PI) * (tag ? .5 : 1) - .01 * r * r + (tag ? 0 : .0035 * Math.abs(Math.sin(t * PI * 5))), 0]) }, thick: (_, r) => .0070 * (1 - .8 * r), xchan: () => tag }) }
  plate(0, 0, .112, .115, .006, 0); for (const s of [1, -1]) { plate(s * .52, s * .040, .058, .115, -.004, 1); plate(s * .86, s * .050, .066, .125, -.012, 2) }
  const R: [Pts, Pts] = [[[0, .0070], [.4, .0088], [1, .0076]], [[0, .0080], [.3, .0072], [.7, .0050], [1, .0012]]]
  for (const s of [1, -1]) {
    ;[[.075, 62], [.040, 88], [.005, 114]].forEach(([z, a], i) => { const A = a * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .034, -.030, z]; leg(b, { hip: h, knee: [h[0] + dx * .058, .004, z + dz * .058], foot: [h[0] + dx * .125, -.092, z + dz * .125], phase: (i * .33 + (s > 0 ? 0 : .5)) % 1, r: R, flat: 1.1, bow: .05, q, rect: [CR.legU, CR.legL], na: 14, nt: 26, up: [0, 1, 0] }) })
    // the folded clubs
    claw(b, { sh: [.026, .020, .185], el: [.068, -.035, .255], wr: [.066, .012, .302], dir: [-.04, -.86, -.30], up: [0, -.35, 1], len: .110, h: .0210, th: .0195, arm: .0165, teeth: .02, curve: 0, hinge: .60 }, q, s, .0006)
    for (let i = 0; i < 3; i++) tube(b, { path: t => bez([s * .012, .008 - i * .012, .20 - i * .022], [s * (.040 + .006 * i), -.040, .23 - i * .03], [s * .012, -.045 - i * .006, .265 - i * .035], t), rad: t => { const r = .0048 * lerp(1, .6, t); return [r, r * 1.3] }, nt: q(16, 4), na: q(10, 4), rect: CR.mouth, part: PART.body, cap: [.1, .1], seg: 6 })
    // eyes: two turrets that scan on their own
    const base: V3 = [s * .016, .082, .325], tip: V3 = [s * .046, .118, .352]; stalkEye(b, base, tip, .0085, .0185, CR.stalk, CD.eye, q, .92, WPART.antenna, { pivot: base, axis: [0, 1, 0], flex: .55, x: .05, part: WPART.antenna })
    for (const [dx, dy, l] of [[.55, .10, .23], [.35, .55, .20], [.75, .35, .17]]) antenna(b, { root: [s * .014, .062, .330], dir: [s * dx, dy, 1], len: l, r0: .0030, r1: .0008, droop: [.1 * s, -.1, 0], rect: CR.ant, nt: q(24, 4), na: q(7, 3) })
    { const root: V3 = [s * .030, .052, .310], f = [s, .05, .75] as V3; const d = v3.norm(f), bk = v3.norm([-.6 * s, .25, 1] as V3); finSheet(b, { part: WPART.antenna, rect: CD.base, nt: q(20, 4), nr: q(20, 5), pivot: root, axis: [0, 1, 0], P: (t, r) => v3.add(v3.mad(root, d, r * .088), v3.mul(bk, (t - .5) * .046 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .4) / .605, 2))) * (.5 + .6 * smooth(0, .4, r)))), thick: (_, r) => .0026 * (1 - .8 * r) }) }
    for (let j = 0; j < 5; j++) { const t = .48 + j * .083, root: V3 = [s * Wd(t) * .52, -H(t) * .45, Z(t)]; finSheet(b, { part: WPART.paddle, rect: CR.mouth, nt: q(9, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .050 * Math.sin(Math.min(1, r * 1.5 + .3) * PI * .62) + s * .006, root[1] - r * .044, root[2] - r * .014], thick: (_, r) => .0024 * (1 - r * .7) }) }
  }
  return b.build()
}
const mantisShrimpPaint = finCrab(`
  if(p.part==12&&p.uv.x>.75&&p.uv.x<.875&&p.uv.y<.125){ vec2 q=vec2(p.a,p.b); float r=length(q); float mid=smoothstep(.15,.11,abs(q.y)); vec2 h=q*34.; h.x+=.5*step(1.,mod(h.y,2.)); float fac=smoothstep(.5,.2,length(fract(h)-.5)); vec3 c=mix(srgb(0xB88CC8),srgb(0xE8C8E0),fac); c=mix(c,mix(srgb(0x50D0C0),srgb(0xF0F0A0),step(.5,fract(q.y*22.))),mid*.8); float ps=smoothstep(.13,.07,length(q-vec2(.12,.42)))+smoothstep(.10,.05,length(q-vec2(.12,.0)))+smoothstep(.13,.07,length(q-vec2(.12,-.42))); c=mix(c,vec3(.01),sat(ps)*.9); c*=mix(1.,.4,smoothstep(.8,1.,r)); k.col=c; k.rough=.07; k.irid=.5; k.h=0.; return; }
  vec3 gn=srgb(0x1F8A4C), ol=srgb(0x6E8A2A), bl=srgb(0x1A62D8), tq=srgb(0x20C0B8), rd=srgb(0xE6301C), or_=srgb(0xFF7A1E), wh=srgb(0xFFF4DE), nv=srgb(0x101C50); float g=gran(P,240.); vec3 c;
  if(p.part==13&&seg>19.5&&seg<20.5){ c=mix(ol,gn,smoothstep(-.1,.25,n1)); c=mix(c,srgb(0xB8743A),smoothstep(.25,.7,p.b)*.6); vec2 q=vec2(p.a*3.2,p.b*4.2); float d=1e3; float leop=0.,rim=0.; vec3 w=worley(q*2.1+3.,.8); float side=smoothstep(.55,.70,p.b); leop=smoothstep(.36,.28,w.x)*side; rim=smoothstep(.46,.40,w.x)*side; c=mix(c,wh,rim*.9); c=mix(c,nv,leop); float gv=exp(-pow((p.b-.32)/.012,2.)); c*=1.-.5*gv; c=mix(c,tq,smoothstep(.10,.0,p.a)*.6); }
  else if(p.part==13&&seg>20.5){ float j=seg-20.; c=mix(gn,ol,smoothstep(.0,.3,n1+n2*.4)); c=mix(c,tq,smoothstep(.45,1.,p.b)*.45); float rim=smoothstep(.80,.90,p.a); c=mix(c,rd,rim*.85); c=mix(c,bl,smoothstep(.70,.95,p.b)*(1.-rim)*.7); float rid=pow(abs(cos(p.b*9.3)),10.)*step(4.,j); c=mix(c,srgb(0xA8D060),rid*.4); vec3 w=worley(P*110.,.9); c=mix(c,nv,smoothstep(.30,.2,w.x)*step(.7,w.z)*.6); k.ao*=mix(.45,1.,smoothstep(.0,.15,p.a)); }
  else if(p.part==13){ c=mix(wh,or_,.35+n1*.5); }
  else if(isLeg){ c=mix(or_,rd,.4+n1); c=mix(c,wh,smoothstep(.35,.6,vnoise(vec3((t+seg)*9.,an*3.,2.)))*.5); c=mix(c,bl,jt*.6); }
  else if(p.part==11||(isClaw&&seg>2.5)){ c=mix(or_,rd,smoothstep(.1,.8,t)); float club=p.part==11?smoothstep(.35,.0,t):0.; c=mix(c,wh,club*.6); c=mix(c,rd,exp(-pow((t-.5)/.12,2.))*.5); }
  else if(isClaw){ c=mix(ol,gn,.5+n1); c=mix(c,rd,smoothstep(.6,1.,t)*.8); vec3 w=worley(P*70.,.9); c=mix(c,wh,smoothstep(.34,.24,w.x)*step(.55,w.z)*.7); }
  else if(p.part==14){ float ry=finRays(p.a,p.b,16.,.6).x; c=mix(gn,bl,smoothstep(.1,.4,p.b)); c=mix(c,rd,band(p.b,.66,.13,.05)); c=mix(c,wh,smoothstep(.84,.90,p.b)*.8); c=mix(c,mix(bl,nv,.4),smoothstep(.30,.10,abs(p.a-.5))*smoothstep(.55,.3,p.b)*.6); k.h+=.0007*ry; c*=.82+.25*ry; }
  else if(p.part==15){ c=mix(rd,or_,.5+n1); c=mix(c,wh,smoothstep(.75,.98,p.b)*.6); }
  else if(p.part==12){ if(p.uv.x>.85){ float ry=finRays(p.a,p.b,18.,.6).x; c=mix(or_,rd,smoothstep(.0,.6,p.b)); c=mix(c,nv,smoothstep(.72,.95,p.b)*.8); c=mix(c,wh,band(p.b,.70,.03,.02)); k.h+=.0006*ry; } else if(p.uv.y>.06) c=mix(tq,bl,t); else c=mix(rd,or_,.5); }
  else { c=mix(tq,bl,smoothstep(.2,.8,t)); c=mix(c,wh,smoothstep(.85,1.,t)*.5); }
  float smo=p.part==11||(isClaw&&seg>2.5)?.15:1.; c*=1.-smo*(.16-.2*g); k.h+=.0003*g*smo; k.col=c; k.rough=.20+.08*n2; k.irid=.22; k.metal=.06;`)

// ================================================================== giant isopod
STAND.isopod = .118
const isopod = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), Wd = curve([[0, .085], [.06, .135], [.2, .195], [.42, .222], [.62, .215], [.78, .175], [.9, .140], [1, .110]]), H = curve([[0, .050], [.06, .076], [.2, .108], [.42, .122], [.62, .112], [.78, .086], [.9, .062], [1, .040]]), Z = (t: number) => .44 - .80 * t
  // tergites: head shield, seven wide rings, then the short tail rings
  const cuts = [0, .115, .215, .310, .405, .498, .590, .680, .765, .805, .845, .885, .925], n = cuts.length - 1
  for (let j = 0; j < n; j++) { const a0 = cuts[j], a1 = cuts[j + 1], cell: Rect = [lerp(CR.top[0], CR.under[2], j / n) + .001, .505, lerp(CR.top[0], CR.under[2], (j + 1) / n) - .001, .995]
    b.grid(q(20, 3), q(84, 12), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), t = lerp(a0 - (j ? .012 : 0), a1 + .016, u), hd = j === 0 ? Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .55)) ** 2.4)) * .97 + .03 : 1, lip = 1 + .030 * smooth(.35, .95, u) - .03 * smooth(.95, 1, u), w = Wd(t) * hd * lip * (j ? 1 : .86), th = x0 * PI * .5, sweep = (j > 7 ? .055 : j > 0 ? .030 : .02) * ax ** 3; const skirt = smooth(.82, 1, ax); return { p: [Math.sin(th) * w * (1 + .03 * skirt), H(t) * lip * Math.pow(Math.cos(th), .72) * hd - .034 * ax ** 4 + .012, Z(t) - sweep * (.35 + .65 * u)], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, ax, j, Math.sign(x0) || 1] } }, { flip: true }) }
  // pleotelson with its row of spines
  b.grid(q(30, 5), q(64, 10), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), z = -.292 - u * .135 * (1 - .16 * ax ** 2.4), sp = .012 * Math.pow(Math.max(0, Math.cos(x0 * PI * 5.5)), 4) * smooth(.88, 1, u), w = lerp(.142, .100, u ** 1.6); return { p: [Math.sin(x0 * PI / 2) * w, .058 * (1 - .82 * u ** 1.5) * Math.pow(Math.cos(x0 * PI / 2), .7) + .006 * Math.exp(-((x0 / .06) ** 2)) * (1 - u) + .004, z - sp], uv: ruv(CR.palm, u, v), part: WPART.tail, pt: [u, ax, 30, Math.sign(x0) || 1] } }, { flip: true })
  tube(b, { path: t => [0, .006, lerp(.40, -.41, t)], rad: t => [Wd(t) * .80 * (1 - .3 * smooth(.9, 1, t)), .040 * (1 - .4 * smooth(.8, 1, t))], nt: q(36, 6), na: q(26, 7), rect: CR.merus, part: WPART.tail, cap: [.14, .06], seg: 40, ex: .8 })
  const R: [Pts, Pts] = [[[0, .013], [.3, .0165], [.8, .0145], [1, .0120]], [[0, .0125], [.2, .0125], [.5, .0095], [.8, .0060], [1, .0016]]]
  for (const s of [1, -1]) {
    for (let i = 0; i < 7; i++) { const z = .285 - i * .082, A = (48 + i * 14) * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .105, -.006, z], fr = .135 + .022 * Math.sin(i / 6 * PI) + .012 * i; leg(b, { hip: h, knee: [h[0] + dx * .075, -.022 + .006 * i / 6, z + dz * .075], foot: [h[0] + dx * fr, -.118, z + dz * fr], phase: (i * .19 + (s > 0 ? 0 : .5)) % 1, r: R, flat: 1.05, bow: .08, q, rect: [CR.legU, CR.legL], na: 14, nt: 26, up: [0, 1, 0] }) }
    // the great triangular mirror eyes, set flush in the head shield
    { const c: V3 = [s * .070, .044, .418], nn = v3.norm([s * .62, .30, 1]), S = v3.norm(v3.cross([0, 1, 0], nn)), U = v3.cross(nn, S); b.grid(q(14, 3), q(30, 6), (r, a) => { const th = a * 2 * PI, tri = 1 - .22 * Math.cos(3 * th + (s > 0 ? .5 : PI - .5)), rr = Math.sin(r * PI * .52), px = Math.cos(th) * rr * .036 * tri, py = Math.sin(th) * rr * .023 * tri; return { p: v3.mad(v3.mad(v3.mad(c, S, px), U, py), nn, .016 * Math.cos(r * PI * .52) - .004), uv: ruv(CD.eye, .5 + Math.cos(th) * r * .49, .5 + Math.sin(th) * r * .49), part: PART.eye, pt: [Math.cos(th) * r, Math.sin(th) * r, 0, s] } }, { wrapV: true }) }
    antenna(b, { root: [s * .034, .012, .445], dir: [s * .72, -.12, .72], len: .46, r0: .0098, r1: .0014, droop: [s * .10, -.10, -.75], rect: CR.ant, nt: q(44, 6), na: q(10, 4), ring: 150 }); antenna(b, { root: [s * .018, .020, .452], dir: [s * .45, -.02, .9], len: .13, r0: .0070, r1: .0014, droop: [0, -.2, -.3], rect: CR.ant, nt: q(18, 4), na: q(8, 3) })
    { const root: V3 = [s * .118, .004, -.325], d = v3.norm([s * .62, -.05, -1]), bk = v3.norm([1, 0, s * .62] as V3); for (const [l, w, o] of [[.110, .046, 0], [.092, .034, .5]]) finSheet(b, { part: WPART.fan, rect: CD.fan, nt: q(14, 4), nr: q(20, 5), pivot: root, axis: [0, 1, 0], P: (t, r) => v3.add(v3.mad(root, d, r * l), v3.add(v3.mul(bk, (t - .5) * w * (.5 + .8 * r) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .6) / .405, 2.6))) + o * .02 * s), [0, -o * .010, 0])), thick: (_, r) => .0055 * (1 - .75 * r) }) }
    for (let i = 0; i < 2; i++) tube(b, { path: t => bez([s * (.028 - .010 * i), -.018, .400 - i * .03], [s * .050, -.045, .41 - i * .03], [s * .010, -.050, .432 - i * .02], t), rad: t => { const r = .012 * lerp(1, .55, t); return [r, r] }, nt: q(14, 4), na: q(10, 4), rect: CR.mouth, part: PART.body, cap: [.15, .2], seg: 6 })
    for (let j = 0; j < 5; j++) { const z = -.18 - j * .034, root: V3 = [s * .055, -.018, z]; finSheet(b, { part: WPART.paddle, rect: CR.dactyl, nt: q(10, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .085 * Math.sin(Math.min(1, r * 1.4 + .3) * PI * .62), root[1] - r * .020, z - r * .050], thick: (_, r) => .004 * (1 - r * .7) }) }
  }
  return b.build()
}
const isopodPaint = finCrab(`
  if(p.part==7){ vec2 q=vec2(p.a,p.b); float r=length(q); vec2 h=q*vec2(30.,24.); h.x+=.5*step(1.,mod(floor(h.y),2.)); float f=smoothstep(.5,.18,length(fract(h)-.5)); k.col=mix(vec3(.02,.03,.03),vec3(.55,.60,.48),f*.55); k.col=mix(k.col,vec3(.9,.92,.75),smoothstep(.8,.0,r)*.30); k.metal=.75; k.irid=.35; k.rough=.10; k.emis=.10*(1.-r); k.h=.0004*f; k.col*=mix(1.,.3,smoothstep(.85,1.,r)); return; }
  vec3 li=srgb(0xC9B4C2), pk=srgb(0xDDC0B8), gy=srgb(0x8D8296), wh=srgb(0xF1E7E2), rs=srgb(0xA86A62); vec3 c=mix(li,pk,smoothstep(-.2,.3,n1)); float g=gran(P,150.); k.trans=.06;
  if(p.part==13&&seg<30.5){ float u=p.a, x=p.b; c=mix(c,gy,smoothstep(.0,.35,fbm(P*14.+2.,5))*.55); float edge=smoothstep(.84,.95,u); c=mix(c,wh,edge*.6); c=mix(c,rs,smoothstep(.10,.0,u)*.5); k.ao*=mix(.38,1.,smoothstep(.0,.20,u+step(seg,.5))); c=mix(c,rs,smoothstep(.80,1.,x)*.35); vec3 pit=worley(P*88.,.95); float pt_=smoothstep(.22,.10,pit.x)*step(.55,pit.z); c*=1.-.45*pt_; k.h+=.0014*g-.0022*pt_+.0008*n2; float cr2=ridged(P*vec3(9.,9.,30.),3); c*=.90+.18*cr2; if(seg<.5){ float br=exp(-pow((u-.42-.08*x)/.02,2.)); c*=1.-.35*br; } if(seg>29.){ c=mix(c,gy,.25); float sc=exp(-pow(x/.05,2.)); c=mix(c,wh,sc*.4*(1.-u)); c=mix(c,rs,smoothstep(.85,1.,u)*.6); } c*=.84+.2*g; }
  else if(p.part==13){ c=mix(wh,pk,.5+n1); float sg=abs(fract((.40-P.z)*12.2)-.5)*2.; c*=.72+.28*smoothstep(.0,.25,sg); k.h+=.002*smoothstep(.0,.3,sg); }
  else if(isLeg){ c=mix(wh,pk,.4+n1); c=mix(c,rs,jt*.7+smoothstep(.75,1.,t)*step(.5,seg)*.6); c*=.86+.18*g; k.h+=.0006*g; }
  else if(p.part==12){ c=mix(pk,rs,.3+.3*step(.5,fract(t*38.))); } else if(p.part==14){ c=mix(li,wh,p.b); float ry=finRays(p.a,p.b,10.,.6).x; c*=.85+.2*ry; float hr=smoothstep(.9,1.,p.b); c=mix(c,rs,hr*.6); } else c=mix(wh,pk,.4+n1);
  k.col=c; k.rough=.40+.12*n2;`)

// ================================================================== horseshoe crab
STAND.horseshoe = .085
const horseshoe = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = .285, zc = .165
  const rim = (phi: number): V3 => { const c = Math.cos(phi), s = Math.sin(phi), ap = Math.abs(phi > PI ? 2 * PI - phi : phi), horn = smooth(1.95, 2.25, ap), k = 1 - .60 * smooth(2.10, 2.75, ap); return [s * R * lerp(1, .96, horn) * (ap > 2.2 ? k : 1), -.045, zc + c * R * (c > 0 ? 1 : .82) * (ap > 2.2 ? lerp(1.35, .20, smooth(2.2, 2.7, ap)) : 1)] }
  const rel = (x: number, z: number) => { const ax = Math.abs(x); return .012 * Math.exp(-((x / .014) ** 2)) * smooth(.36, .2, z) + .010 * Math.exp(-(((ax - .098 - .10 * Math.max(0, .16 - z)) / .012) ** 2)) * smooth(.40, .28, z) - .012 * Math.exp(-(((ax - .055) / .024) ** 2)) * smooth(.18, .02, z) }
  for (const sd of [1, -1]) b.grid(q(54, 6), q(150, 18), (u, a) => { const [ox, , oz] = rim(a * 2 * PI), th = Math.pow(u, .95) * PI / 2, r = Math.sin(th), x = ox * r, z = lerp(zc - .02, oz, r), h = Math.pow(Math.cos(th), .9); return { p: [x, -.045 + (sd > 0 ? .135 * h + rel(x, z) * smooth(0, .3, h) : .052 * h * smooth(1, .7, u)), z], uv: ruv(sd > 0 ? CR.top : CR.under, .5 + .495 * u * Math.sin(a * 2 * PI), .5 + .495 * u * Math.cos(a * 2 * PI)), part: PART.body, pt: [x, z, u, sd] } }, { wrapV: true, flip: sd < 0 })
  // hinged rear shield with movable spines, part of the bending tail
  const wAt = curve([[0, .150], [.22, .196], [.42, .180], [.7, .125], [.9, .078], [1, .050]])
  for (const sd of [1, -1]) b.grid(q(36, 5), q(64, 10), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), w = wAt(u) * (1 + .05 * Math.pow(Math.max(0, Math.cos(u * PI * 12)), 6) * smooth(.8, 1, ax)), y = Math.pow(Math.cos(x0 * PI / 2), .8), z = .105 - u * .285 - .035 * ax * ax * (1 - u); return { p: [Math.sin(x0 * PI / 2) * w, -.045 + (sd > 0 ? lerp(.082, .040, u) * y + .008 * Math.exp(-((x0 / .07) ** 2)) : .030 * y * (1 - u)), z], uv: ruv(sd > 0 ? CR.abd : CR.merus, u, v), part: WPART.tail, pt: [u, ax, sd > 0 ? 21 : 22, Math.sign(x0) || 1] } }, { flip: sd > 0 })
  tube(b, { path: t => [0, -.020 + .018 * t - .02 * t * t, -.165 - t * .335], rad: t => { const r = .0135 * lerp(1, .12, Math.pow(t, .8)); return [r, r * .85] }, up: [0, 1, 0], nt: q(50, 7), na: q(14, 5), rect: CR.palm, part: WPART.tail, cap: [.02, .01], seg: 23, disp: (t, a) => .0014 * Math.exp(-(((a - .25) / .05) ** 2)) * (1 - t) })
  const Rr: [Pts, Pts] = [[[0, .010], [.4, .0135], [1, .0105]], [[0, .0110], [.4, .0095], [.8, .0070], [1, .0018]]]
  for (const s of [1, -1]) { for (let i = 0; i < 5; i++) { const z = .245 - i * .046, A = (55 + i * 20) * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .022, -.012, z]; leg(b, { hip: h, knee: [h[0] + dx * .078, .000, z + dz * .078], foot: [h[0] + dx * .145, -.085, z + dz * .145], phase: (i * .2 + (s > 0 ? 0 : .5)) % 1, r: Rr, flat: 1, bow: .1, q, rect: [CR.legU, CR.legL], na: 12, nt: 22, up: [0, 1, 0] }) }
    { const c: V3 = [s * .132, .035, .180], nn = v3.norm([s, .55, .25]), S = v3.norm(v3.cross([0, 1, 0], nn)), U = v3.cross(nn, S); b.grid(q(10, 3), q(22, 6), (r, a) => { const th = a * 2 * PI, rr = Math.sin(r * PI * .55); return { p: v3.mad(v3.mad(v3.mad(c, S, Math.cos(th) * rr * .021), U, Math.sin(th) * rr * .0115), nn, .010 * Math.cos(r * PI * .55)), uv: ruv(CR.eye, .5 + Math.cos(th) * r * .49, .5 + Math.sin(th) * r * .49), part: PART.eye, pt: [Math.cos(th) * r, Math.sin(th) * r, 0, s] } }, { wrapV: true }) }
    for (let i = 0; i < 6; i++) { const u = .22 + i * .115, w = wAt(u); spike(b, [s * w * .97, -.040, .105 - u * .285 - .035 * (1 - u)], [s * .75, .05, -1], .040 - i * .003, .0052, CR.stalk, q, { part: WPART.tail }, WPART.tail) } }
  return b.build()
}
const horseshoePaint = finCrab(`
  if(p.part==7){ vec2 h=vec2(p.a,p.b)*24.; float f=smoothstep(.5,.2,length(fract(h)-.5)); k.col=mix(vec3(.010),vec3(.10,.07,.04),f*.6); k.rough=.12; k.h=.0004*f; return; }
  vec3 ol=srgb(0x5C5230), br=srgb(0x3A2A18), tn=srgb(0x9A8450), gn=srgb(0x4C5C34); float g=gran(P,170.); vec3 c=mix(ol,br,smoothstep(-.15,.3,n1)); 
  if(p.side>0.&&p.part==0&&seg<1.5){ c=mix(c,tn,smoothstep(.75,1.,seg)*.55); c=mix(c,gn,smoothstep(.0,.3,fbm(P*8.+4.,5))*.5); float rd=exp(-pow(p.a/.010,2.)); c=mix(c,tn,rd*.35); vec3 bw=worley(P.xzy*17.,.95); float ba=smoothstep(.24,.17,bw.x)*step(.86,bw.z); float hole=smoothstep(.10,.06,bw.x)*ba; c=mix(c,vec3(.62,.58,.50),ba*.85); c=mix(c,vec3(.03),hole); k.h+=.0007*g+.007*ba-.006*hole; k.rough=mix(.30,.8,ba)+.1*n2; c*=.86+.18*g; k.col=c; return; }
  if(p.part==0&&seg<1.5){ c=mix(tn,br,.3+n1); float rg=sin(length(vec2(p.a,p.b-.16))*120.); c*=.85+.1*rg; k.col=c; return; }
  if(p.part==13){ if(seg<21.5){ c=mix(c,tn,smoothstep(.86,1.,p.b)*.5); float pits=smoothstep(.05,.02,length(vec2(p.b-.32,fract(p.a*6.)-.5)*vec2(1.,.16)))*step(.1,p.a)*step(p.a,.85); c*=1.-.65*pits; k.h+=.0008*g-.003*pits; } else if(seg>22.5&&seg<24.){ c=mix(ol,br,.4+n1); k.h+=.0008*g; } else if(seg>8.5&&seg<9.5) c=mix(tn,br,t); else c=mix(tn,br,.5); }
  else if(isLeg){ c=mix(br,tn,.3+n1*.6); c=mix(c,br*.5,jt*.7); c*=.85+.2*g; } else c=mix(tn,br,.4);
  k.col=c; k.rough=.30+.12*n2;`)

// ================================================================== and one small friend
/** Eleven by eight pixels, two eyes, four legs. Nobody knows how it got down here. */
STAND.claude = .305
const PX = 1 / 11
const claudeCrab = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), D = .30
  const box = (c: V3, h: V3, r: number, tag: number, n: number, rect: Rect, part: number, rig: Partial<Vert> = {}) => { // rounded box: a cube pushed onto its soft shell
    const m = Math.max(2, n); const faces: [V3, V3, V3][] = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, -1, 0]]]
    const W = rect[2] - rect[0], Hh = rect[3] - rect[1]
    faces.forEach(([N, A, B], f) => { const cell: Rect = [rect[0] + (f % 3) / 3 * W + .002, rect[1] + Math.floor(f / 3) / 2 * Hh + .002, rect[0] + (f % 3 + 1) / 3 * W - .002, rect[1] + (Math.floor(f / 3) + 1) / 2 * Hh - .002]
      const warp = (t: number) => { const x = t * 2 - 1; return Math.sign(x) * (1 - Math.pow(1 - Math.abs(x), 1.8)) }
      b.grid(m, m, (u, v) => { const s = v3.add(N, v3.add(v3.mul(A, warp(u)), v3.mul(B, warp(v)))), full: V3 = [s[0] * h[0], s[1] * h[1], s[2] * h[2]], core: V3 = [Math.sign(full[0]) * Math.min(Math.abs(full[0]), h[0] - r), Math.sign(full[1]) * Math.min(Math.abs(full[1]), h[1] - r), Math.sign(full[2]) * Math.min(Math.abs(full[2]), h[2] - r)], d = v3.sub(full, core), l = v3.len(d), nn = l > 1e-6 ? v3.mul(d, 1 / l) : N, p = v3.add(c, v3.mad(core, nn, r)); return { p, n: nn, uv: ruv(cell, u, v), part, pt: [u, v, tag, f], ...rig } }) })
  }
  const S = q(18, 3), hw = 4 * PX, top = 2.5 * PX, bot = -1.5 * PX
  box([0, (top + bot) / 2, 0], [hw, (top - bot) / 2, D / 2], .030, 0, q(30, 4), [0, .30, 1, 1], PART.body)
  for (const s of [1, -1]) {
    box([s * (hw + .5 * PX + .008), .5 * PX, 0], [PX * .5 + .016, PX * .5, D * .30], .022, 1, S, [0, .16, .32, .29], WPART.claw, { pivot: [s * hw, .5 * PX, 0], s })
    box([s * 2 * PX, 1 * PX, D / 2 + .001], [PX * .42, PX * .72, .016], .012, 7, q(12, 2), [.34, .16, .66, .29], PART.eye)
    ;[3.5, 1.5].forEach((x, i) => { for (const f of [1]) { const h: V3 = [s * x * PX, bot + .035, 0], foot: V3 = [s * x * PX, -STAND.claude, 0], knee = v3.mix(h, foot, .5); for (const seg of [0, 1]) box(seg ? v3.mix(knee, foot, .5) : v3.mix(h, knee, .5), [PX * .46, (h[1] - foot[1]) / 4 + .014, D * .22 * f], .013, 2, S, [0, .01, .32, .14], WPART.leg, { pivot: h, axis: [knee[0], knee[1], knee[2] + .004], morph: foot, s: (i * .5 + (s > 0 ? 0 : .5)) % 1, x: seg }) } })
  }
  return b.build()
}
const claudePaint = /* glsl */ `
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*7.+uSeed,4), n2=fbm(P*60.,3); vec3 c=srgb(0xD97757); c*=.94+.10*n1; k.rough=.46+.08*n2; k.h=.0006*n2;
  if(p.part==7){ k.col=vec3(.0045); k.rough=.10; k.h=0.; return; }
  // soft clay: a hint of its pixels stays pressed into the surface
  vec2 g=abs(fract(P.xy*11.+vec2(.5,.5))-.5); float ln=smoothstep(.47,.5,max(g.x,g.y)); k.h-=.0006*ln; c*=1.-.05*ln; c=mix(c,srgb(0xEE9A78),smoothstep(.0,1.,p.n.y)*.25); k.col=c; k.trans=.16; k.emis=.10; }`
CRUSTACEANS.push(
  { id: 'mantisshrimp', name: 'Peacock mantis shrimp', latin: 'Odontodactylus scyllarus', size: .20, rig: 'walker', mesh: mantisShrimp, paint: mantisShrimpPaint, tex: [2, 2], look: { wave: W0(.070, .024, .004, .55), fins: [.02, .37, .55, .8], detail: [1, 1, 0, 1], sheen: .20 } },
  { id: 'isopod', name: 'Giant isopod', latin: 'Bathynomus giganteus', size: .42, rig: 'walker', mesh: isopod, paint: isopodPaint, tex: [2, 2], look: { wave: W0(.060, .018, .003, .30), fins: [-.02, .42, .4, .6], detail: [1, 1, 0, 1], sheen: .10, emis: .4 } },
  { id: 'horseshoe', name: 'Horseshoe crab', latin: 'Limulus polyphemus', size: .55, rig: 'walker', mesh: horseshoe, paint: horseshoePaint, tex: [1, 1], look: { wave: W0(.060, .018, .003, .1), fins: [.06, .22, .1, 0], detail: [1, 1, 0, 1], sheen: .08 } },
  { id: 'claude', name: 'Claude crab', latin: 'Claudius codex', size: .24, rig: 'walker', mesh: claudeCrab, paint: claudePaint, tex: [1, 1], look: { wave: W0(.10, .07, .016, .2), fins: [-9, 1, .9, 0], detail: [1, 1, 0, 1], sheen: .10, emis: .5 } },
)
