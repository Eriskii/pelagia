import type { Species } from '../registry'
import { MeshBuilder, PART, finSheet, ruv, v3, type Rect, type V3, type Vert } from '../kit/builder'
import { WPART } from '../kit/rigs2'
import { antenna, bez, bristle, hash, leg, qf, rims, stalkEye, tube, type Pts, type QF, type Setae } from '../kit/limbs'
import { shellPaint } from '../kit/shell'
import { curve, lerp, sat, smooth } from '../../core/math'

const PI = Math.PI, rad = PI / 180
/** How high each walker carries its middle above the ground, in body lengths. */
export const STAND: Record<string, number> = {}
export const CR = {
  top: [0, .5, .5, 1] as Rect, under: [.5, .5, 1, 1] as Rect, legU: [0, .385, .49, .49] as Rect, legL: [0, .255, .49, .375] as Rect, merus: [.5, .405, .74, .49] as Rect, carpus: [.75, .405, .90, .49] as Rect, scale: [.905, .405, .99, .49] as Rect,
  palm: [.5, .255, .99, .395] as Rect, dactyl: [0, .145, .30, .245] as Rect, abd: [.31, .01, .75, .245] as Rect, ant: [0, .01, .30, .055] as Rect, stalk: [0, .065, .145, .135] as Rect, mouth: [.155, .065, .30, .135] as Rect, eye: [.76, .01, .87, .12] as Rect,
  fan: [.76, .13, .99, .245] as Rect, base: [.88, .01, .99, .068] as Rect, spine: [.88, .075, .932, .12] as Rect, tooth: [.94, .075, .962, .12] as Rect, hair: [.97, .075, .99, .12] as Rect,
}

/** A cone with a rounded tip, for thorns and teeth. */
export function spike(b: MeshBuilder, p: V3, dir: V3, len: number, r: number, rect: Rect, q: QF, rig: Partial<Vert> = {}, part: number = PART.body, bend: V3 = [0, 0, 0]) {
  const d = v3.norm(dir); tube(b, { path: t => v3.add(v3.mad(p, d, (t - .12) * len), v3.mul(bend, t * t * len)), rad: t => { const k = r * Math.pow(1 - t, .8) + r * .04; return [k, k] }, nt: q(7, 2), na: q(8, 3), rect, part, cap: [.001, .02], seg: 9, vert: () => rig })
}
/** A blunt molar on the biting edge of a claw. */
function molar(b: MeshBuilder, p: V3, dir: V3, r: number, h: number, rig: Partial<Vert>, part: number) {
  const d = v3.norm(dir), up0: V3 = Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], S = v3.norm(v3.cross(up0, d)), U = v3.cross(d, S)
  b.grid(3, 7, (u, a) => { const th = (1 - u) * PI * .5, ph = a * 2 * PI, rr = Math.cos(th) * r; const c = Math.sin(th) * h; return { p: v3.mad(v3.mad(v3.mad(v3.mad(p, d, -h * .15), S, Math.cos(ph) * rr), U, Math.sin(ph) * rr), d, c), uv: ruv(CR.tooth, u, a), part, pt: [1 - u, a, 52, 1], ...rig } }, { flip: true })
}

export interface ClawSpec { sh: V3; el: V3; wr: V3; dir: V3; up: V3; len: number; h: number; th: number; arm: number; teeth?: number; curve?: number; hinge?: number; thorns?: number; molars?: number; setae?: number; hairs?: number; armFlat?: number; finger?: number }
/** Shoulder to pincer: thigh, wrist, hand and a finger with its own hinge. Everything rides on the shoulder. */
export function claw(b: MeshBuilder, c: ClawSpec, q: QF, side: number, rough = 0) {
  const s = (v: V3): V3 => [v[0] * side, v[1], v[2]], sh = s(c.sh), el = s(c.el), wr = s(c.wr), d = v3.norm(s(c.dir)), U = v3.norm(v3.sub(s(c.up), v3.mul(d, v3.dot(s(c.up), d)))), rig = (): Partial<Vert> => ({ pivot: sh, s: side }), A = c.arm, near = q.near
  const armUp = v3.norm(v3.cross(v3.sub(el, sh), [0, 0, side])), d0 = v3.norm(v3.sub(el, sh)), dw = v3.norm(v3.sub(wr, el)), af = c.armFlat ?? 1.15
  const lump = (t: number, a: number) => rough * (Math.sin(t * 17 + a * 12.6) * Math.sin(a * 25.1 + t * 9) * .5)
  tube(b, { path: t => v3.mad(v3.mix(sh, v3.mad(el, d0, A * .15), t), armUp, A * .32 * Math.sin(t * PI)), rad: t => { const k = A * lerp(.60, 1.12, smooth(0, .85, t)) * (1 + .10 * Math.exp(-(((t - .93) / .045) ** 2))); return [k * .92, k * af] }, up: armUp, nt: q(18, 3), na: q(20, 5), rect: CR.merus, part: WPART.claw, cap: [.08, .06], seg: 1, vert: rig, disp: lump, tb: rims, ex: .86 })
  const carp = curve([[0, .62], [.14, .94], [.42, 1.18], [.72, 1.14], [.90, .98], [1, .74]])
  tube(b, { path: t => v3.mad(v3.mix(v3.mad(el, dw, -A * .30), v3.mad(wr, d, A * .25), t), U, A * .16 * Math.sin(t * PI)), rad: t => { const k = A * carp(t); return [k * .98, k * 1.10] }, up: U, nt: q(16, 3), na: q(20, 5), rect: CR.carpus, part: WPART.claw, cap: [.20, .12], seg: 2, vert: rig, disp: lump, ex: .9 })
  const hg = c.hinge ?? .56, cv = c.curve ?? .1, fg = c.finger ?? 1
  const ph = curve([[0, .40], [.05, .60], [.14, .86], [hg * .55, 1], [hg - .07, .97], [hg + .005, .76], [hg + .07, .44 * fg], [hg + .15, .34 * fg], [.86, .23 * fg], [.96, .13 * fg], [1, .05]]), off = curve([[0, 0], [hg * .55, 0], [hg - .07, .01], [hg + .005, -.17], [hg + .07, -.46], [hg + .15, -.53], [.86, -.54], [.95, -.44], [1, -.34]]), pw = curve([[0, .44], [.06, .66], [.18, .92], [hg * .6, 1], [hg, .80], [hg + .12, .52 * fg], [.86, .36 * fg], [1, .08]])
  const inward: V3 = v3.norm(v3.cross(d, U)), base = v3.mad(wr, d, A * .10), mid = (t: number): V3 => v3.mad(base, d, t * c.len), cur = (t: number) => cv * c.len * t * t * side
  const cen = (t: number) => v3.mad(v3.mad(mid(t), U, off(t) * c.h), inward, cur(t))
  tube(b, { path: cen, rad: t => [pw(t) * c.th, ph(t) * c.h], up: U, nt: q(48, 6), na: q(32, 6), rect: CR.palm, part: WPART.claw, cap: [.035, .02], seg: 3, vert: rig, tb: u => u, ex: .92, disp: (t, a) => lump(t, a) * (1 - smooth(hg, hg + .1, t)) })
  const hp = v3.mad(v3.mad(mid(hg - .035), U, c.h * .44), inward, cur(hg)), dl = c.len * (1 - hg + .045), ax = v3.cross(d, U), dh = curve([[0, .40], [.08, .47], [.28, .40], [.62, .28], [.88, .16], [1, .05]]), dy = (t: number) => .02 + .30 * Math.sin(t * PI * .80) - .72 * t ** 2.1
  const fcen = (t: number) => v3.mad(v3.mad(v3.mad(hp, d, t * dl), U, c.h * dy(t)), inward, cur(lerp(hg, 1, t)) - cur(hg)), frig = (): Partial<Vert> => ({ pivot: sh, s: side, morph: hp, axis: ax })
  tube(b, { path: fcen, rad: t => [dh(t) * c.th * 1.10 * fg, dh(t) * c.h * .86 * fg], up: U, nt: q(28, 5), na: q(20, 5), rect: CR.dactyl, part: WPART.finger, cap: [.10, .02], seg: 4, vert: frig, tb: u => u, ex: .95 })
  if (near && (c.teeth ?? 0) > 0) { const n = c.molars ?? 6, m = (c.teeth ?? .1) * c.h
    for (let i = 0; i < n; i++) { const e = (i + .5) / n, size = m * (.55 + .75 * Math.sin((e * .85 + .12) * PI)) * (.8 + .4 * hash(i, side + 5)), t = lerp(hg + .10, .95, e); molar(b, v3.mad(cen(t), U, ph(t) * c.h * .93), v3.mad(U, d, .1), size, size * 1.15, rig(), WPART.claw)
      const t2 = lerp(.16, .93, e + .3 / n); if (t2 < .96) molar(b, v3.mad(fcen(t2), U, -dh(t2) * c.h * .80 * fg), v3.mad(v3.mul(U, -1), d, .1), size * .9, size, frig(), WPART.finger) } }
  if (near && c.thorns) { // a row of thorns along the hand's upper edge, two on the wrist, two at the elbow
    const L = c.h * c.thorns, n = 5; for (let i = 0; i < n; i++) { const t = lerp(.10, hg - .10, i / (n - 1)), o = (i % 2 ? .16 : -.10); spike(b, v3.mad(v3.mad(cen(t), U, ph(t) * c.h * .94), inward, o * c.th * side * -1), v3.add(v3.mad(U, d, .55), v3.mul(inward, o)), L * (.8 + .4 * hash(i, 2)), L * .26, CR.spine, q, rig(), WPART.claw) }
    spike(b, v3.mad(v3.mad(wr, inward, A * .80 * side * -1), U, A * .5), v3.add(v3.mul(inward, side * -1), v3.mul(d, .6)), L * 1.2, L * .32, CR.spine, q, rig(), WPART.claw); spike(b, v3.mad(v3.mad(wr, U, A * 1.05), d, -A * .3), v3.mad(U, d, .5), L, L * .28, CR.spine, q, rig(), WPART.claw); spike(b, v3.mad(el, armUp, A * 1.0 * af), v3.mad(armUp, d0, .7), L * 1.1, L * .30, CR.spine, q, rig(), WPART.claw)
  }
  if (q.hero && c.setae) for (let i = 0; i < (c.hairs ?? 90); i++) { const f = i % 3 ? 0 : 1, e = hash(i, 11), t = f ? lerp(.15, .92, e) : lerp(hg * .2, .92, e), a = hash(i, 23) * 2 * PI, C = f ? fcen(t) : cen(t), rx = f ? dh(t) * c.th * 1.1 : pw(t) * c.th, ry = f ? dh(t) * c.h * .86 : ph(t) * c.h, n0 = v3.norm(v3.add(v3.mul(inward, -Math.cos(a) / rx), v3.mul(U, Math.sin(a) / ry))); bristle(b, v3.mad(v3.mad(C, inward, -Math.cos(a) * rx * .97), U, Math.sin(a) * ry * .97), v3.mad(n0, d, .7), c.setae * (.6 + .8 * hash(i, 4)), c.setae * .035, CR.hair, f ? frig() : rig(), [0, 0, 0]) }
}

// ================================================================== true crabs
export interface CrabSpec {
  outline: (phi: number) => [number, number]          // x, z of the rim; phi 0 at the face, growing toward +x
  dome: number; deep: number; relief: (x: number, z: number) => number; under?: (x: number, z: number) => number; edge?: number   // edge: 2 a round dome, higher a flat disc with steep sides
  legs: { hip: V3; knee: V3; foot: V3; k: number }[]; r: [Pts, Pts]; flat: number; bow: number; kink?: number; blade?: number; setae?: Setae; na?: number
  claw: ClawSpec; clawK?: [number, number]; rough?: number; eye: { base: V3; tip: V3; rs: number; r: number }; ant?: { root: V3; dir: V3; len: number }; jaw?: { x: number; y: number; w: number; h: number }; extra?: (b: MeshBuilder, q: QF) => void; stand: number
}
function shellGrid(b: MeshBuilder, sp: Pick<CrabSpec, 'outline' | 'dome' | 'deep' | 'relief' | 'edge' | 'under'>, q: QF, nr = 46, na = 128, y0 = 0) {
  for (const sd of [1, -1]) b.grid(q(sd > 0 ? nr : nr * .7, 4), q(na, 12), (u, a) => {
    const phi = a * 2 * PI, [ox, oz] = sp.outline(phi), th = Math.pow(u, .92) * PI / 2, r = Math.sin(th), x = ox * r, z = oz * r, h = Math.pow(Math.max(0, 1 - Math.pow(r, sp.edge ?? 2.2)), .5), y = sd > 0 ? sp.dome * h + sp.relief(x, z) * smooth(0, .35, h) : -sp.deep * h + (sp.under?.(x, z) ?? 0) * smooth(0, .5, h)
    return { p: [x, y0 + y, z], uv: ruv(sd > 0 ? CR.top : CR.under, .5 + .495 * u * Math.sin(phi), .5 + .495 * u * Math.cos(phi)), part: PART.body, pt: [x, z, u, sd] }
  }, { wrapV: true, flip: sd < 0 })
}
export const crab = (sp: CrabSpec) => (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq); shellGrid(b, sp, q)
  for (const sd of [1, -1]) {
    sp.legs.forEach((l, i) => { const m = (v: V3): V3 => [v[0] * sd, v[1], v[2]]; leg(b, { hip: m(l.hip), knee: m(l.knee), foot: m(l.foot), phase: ((i % 2) * .5 + (sd > 0 ? 0 : .5) + i * .07) % 1, r: sp.r.map(p => p.map(([x, y]) => [x, y * l.k] as [number, number])) as [Pts, Pts], flat: sp.flat, bow: sp.bow, kink: sp.kink, blade: sp.blade, setae: sp.setae, q, rect: [CR.legU, CR.legL], na: sp.na ?? 18, nt: 34, up: [0, 1, 0] }) })
    const kk = sp.clawK?.[sd > 0 ? 0 : 1] ?? 1, c = sp.claw; claw(b, kk === 1 ? c : { ...c, len: c.len * kk, h: c.h * kk, th: c.th * kk }, q, sd, sp.rough ?? 0)
    const e = sp.eye; stalkEye(b, [e.base[0] * sd, e.base[1], e.base[2]], [e.tip[0] * sd, e.tip[1], e.tip[2]], e.rs, e.r, CR.stalk, CR.eye, q)
    if (sp.ant && q.near) { const a = sp.ant, r0 = a.len * .055; antenna(b, { root: [a.root[0] * sd, a.root[1], a.root[2]], dir: [a.dir[0] * sd, a.dir[1], a.dir[2]], len: a.len, r0, r1: r0 * .2, rect: CR.ant, nt: q(18, 3), na: q(7, 3), droop: [0, -.1, 0] }); for (let i = 0; i < 2; i++) tube(b, { path: t => v3.mad([(a.root[0] - i * .3 * a.root[0]) * sd, a.root[1] - r0 * i, a.root[2] - r0 * 2], v3.norm([a.dir[0] * sd * (1 - i), a.dir[1] + i * .6, a.dir[2]]), t * r0 * (5 - i)), rad: t => { const k = r0 * lerp(2.1, 1.3, t); return [k, k] }, nt: q(8, 3), na: q(10, 4), rect: CR.base, part: PART.body, cap: [.1, .2], seg: 6 }) }
    if (!q.near) continue
    // the outer jaws: a pair of plates that close like doors, each a long and a short piece, with a feeler folded across
    const [, fz] = sp.outline(0), J = sp.jaw ?? { x: .026 * sp.dome / .09, y: -sp.deep * .35, w: .020 * sp.dome / .09, h: sp.deep * .62 }, face = (y: number) => { const r = Math.pow(Math.max(0, 1 - (y / -sp.deep) ** 2), 1 / (sp.edge ?? 2.2)); return fz * r }
    for (const [k, y0, y1, w] of [[0, J.y - J.h * .52, J.y + J.h * .10, 1], [1, J.y + J.h * .13, J.y + J.h * .50, .86]] as [number, number, number, number][]) tube(b, { path: t => { const y = lerp(y0, y1, t); return [sd * J.x, y, face(Math.min(y, 0)) + J.w * .08] }, rad: t => [J.w * w * (.9 + .12 * Math.sin(t * PI)), J.w * .26], up: [0, .15, 1], nt: q(8, 3), na: q(14, 5), rect: CR.mouth, part: PART.body, cap: [.16, .20], seg: 6 + k * .2, ex: .55 })
    tube(b, { path: t => { const y = J.y + J.h * (.46 - .5 * t * t); return [sd * lerp(J.x * 1.35, J.x * .45, t), y, face(Math.min(y, 0)) + J.w * (.32 + .1 * Math.sin(t * PI))] }, rad: t => { const k = J.w * .15 * lerp(1, .45, t); return [k, k] }, nt: q(9, 3), na: q(8, 4), rect: CR.mouth, part: PART.body, cap: [.1, .15], seg: 6.4 })
  }
  sp.extra?.(b, q); return b.build()
}
const legs = (hx: number, hy: number, hz: number[], ang: number[], up: number, kneeR: number[], footR: number[], stand: number, k: number[]) => ang.map((a, i) => { const A = a * rad, dx = Math.sin(A), dz = Math.cos(A); return { hip: [hx * (1 - .10 * Math.abs(i - 1.3)), hy, hz[i]] as V3, knee: [hx * .85 + dx * kneeR[i], up * (1 - .08 * i), hz[i] + dz * kneeR[i]] as V3, foot: [hx * .85 + dx * footR[i], -stand, hz[i] + dz * footR[i]] as V3, k: k[i] } })

const finCrab = shellPaint

// ------------------------------------------------------------------ Sally Lightfoot
STAND.sally = .135
const sallyOut = (phi: number): [number, number] => { const c = Math.cos(phi), s = Math.sin(phi), ap = phi > PI ? 2 * PI - phi : phi; const x = Math.sign(s) * Math.pow(Math.abs(s), .84) * .178, z = Math.sign(c) * Math.pow(Math.abs(c), .80) * (c > 0 ? .142 : .160)
  const orbit = Math.exp(-(((ap - .66) / .10) ** 2)), horn = Math.exp(-(((ap - .86) / .045) ** 2)), tooth = Math.exp(-(((ap - 1.10) / .045) ** 2)) // eye sockets at the corners of the brow, then two side teeth
  const g = 1 - .085 * orbit + .055 * horn + .022 * tooth; return [x * g, z * g - .010 * smooth(.80, 1, c) * Math.cos(ap * 5.5)] }
const sally: CrabSpec = {
  outline: sallyOut, dome: .050, deep: .056, stand: .135, edge: 3.1,
  relief: (x, z) => { const ax = Math.abs(x); return .0075 * Math.exp(-((x / .045) ** 2) - (((z - .035) / .045) ** 2)) + .0070 * Math.exp(-((x / .032) ** 2) - (((z + .062) / .030) ** 2)) - .0075 * Math.exp(-(((ax - .052 - .30 * Math.max(0, z)) / .009) ** 2)) * smooth(-.12, -.04, z) * (1 - smooth(.06, .10, z)) - .006 * Math.exp(-(((z + .020 + .25 * ax) / .009) ** 2)) * smooth(.14, .05, ax) - .010 * smooth(.085, .135, z) * smooth(.12, .06, ax) + .0035 * Math.exp(-(((ax - .030) / .012) ** 2) - (((z - .100) / .010) ** 2)) },
  under: (x, z) => -.012 * Math.exp(-((x / .030) ** 2)) * smooth(.05, -.02, z) + .006 * Math.exp(-(((Math.abs(x) - .036) / .006) ** 2)) * smooth(.05, -.02, z),
  legs: legs(.140, -.022, [.072, .022, -.032, -.080], [52, 78, 103, 128], .098, [.215, .250, .250, .205], [.365, .420, .415, .345], .135, [.92, 1.05, 1.05, .9]), r: [[[0, .030], [.17, .030], [.24, .031], [.58, .043], [.88, .033], [1, .027]], [[0, .026], [.12, .030], [.22, .027], [.42, .0245], [.62, .0205], [.70, .0165], [.85, .0095], [1, .0016]]], flat: .46, bow: .05, kink: .085, blade: 1.35, na: 16,
  setae: { n: 34, len: .0135, r: .00085, rect: CR.hair, rows: [0, .5, .25], at: (k, t) => k ? (t > .66 ? .75 : t > .22 ? .55 : 0) : 0 },
  claw: { sh: [.092, -.028, .100], el: [.160, -.006, .178], wr: [.146, -.018, .226], dir: [-.52, -.10, 1], up: [.30, 1, .1], len: .150, h: .034, th: .026, arm: .0225, teeth: .12, curve: .12, molars: 5, thorns: .20, finger: 1.12 }, clawK: [1.04, .94], rough: .0012,
  eye: { base: [.086, .014, .112], tip: [.104, .034, .124], rs: .0100, r: .0138 }, ant: { root: [.040, .004, .130], dir: [.45, .25, 1], len: .050 }, jaw: { x: .0185, y: -.020, w: .0180, h: .046 },
}
const sallyPaint = finCrab(`
  if(eyePaint(p,k,srgb(0x2E0C12),srgb(0xC05A50))) return; vec3 red=srgb(0xC4200A), org=srgb(0xEC5A14), dk=srgb(0x3E0A08), pale=srgb(0xF4D2A0), sky=srgb(0x94BCC8), wine=srgb(0x7A121C); vec3 c=mix(red,org,smoothstep(-.2,.3,n1));
  if(p.part==0&&seg<1.5&&p.side>0.){ float x=abs(p.a),z=p.b; float br=smoothstep(.045,.080,x+.02*n1);
    float wv=.012*fbm(P*16.+sd,3); float w=(z+x*.55+x*x*2.2+wv)*58.; float st=fract(w), rid=smoothstep(.0,.22,st)*smoothstep(1.,.55,st); rid*=br*smoothstep(-.14,.10,fbm(vec3(x*30.,z*30.,p.a>0.?1.:7.)+floor(w)*vec3(.37,.11,3.1),3)+.06); // slanting ridges over the gills, broken here and there
    float gw=(z+1.1*x*x+.014*fbm(P*26.+3.,3))*66.; float gst=smoothstep(.0,.2,fract(gw))*smoothstep(.62,.35,fract(gw))*(1.-br)*smoothstep(-.02,.20,fbm(vec3(p.a*46.,z*30.,2.),3));
    c=mix(dk,wine,smoothstep(-.15,.12,n1+z)); c=mix(c,red,smoothstep(.03,.17,x+n1*.12)*.8); vec2 b1=beads(P,105.,.40), b2=beads(P,190.,.35);
    c=mix(c,mix(pale,sky,smoothstep(-.06,.12,z)),sat(rid*.34+gst*.45+b1.x*.60*smoothstep(-.20,.0,z+.5*x)+b2.x*.35)); c=mix(c,sky*.95,smoothstep(.080,.135,z)*smoothstep(.14,.06,x)*.42); c=mix(c,org,smoothstep(.93,1.,seg)*.6);
    float g=gran(P,280.); k.h+=.0021*rid+.0016*gst+.0011*b1.x+.0005*g; c*=.82+.24*g; k.ao*=1.-.35*(1.-smoothstep(.0,.2,st))*br; }
  else if(p.part==0&&seg<1.5){ float x=abs(p.a), z=p.b; c=mix(srgb(0xEFE2D2),srgb(0xD8A08C),smoothstep(.45,.95,seg)*.9+n1*.5); // breastplate: pairs of plates, and the folded tail lying in its groove
    float fan=(z-.035)*-24.+x*2.4*(z+.02)*18.; float s1=abs(fract(fan)-.5)*2.; float pl=smoothstep(.80,1.,s1)*smoothstep(.022,.030,x)*smoothstep(.125,.09,x)*smoothstep(.065,.045,z); float hw=.030*smoothstep(.055,-.02,z)+.004; float ap=exp(-pow((x-hw)/.0030,2.))*step(z,.05); float seg7=smoothstep(.75,1.,abs(fract((z-.045)*32.)-.5)*2.)*step(x,hw)*step(z,.045); c=mix(c,srgb(0x9A5A48),sat(pl+ap+seg7)*.38); k.h-=.0030*sat(pl+ap)+.0016*seg7; k.ao*=1.-.30*sat(pl+ap+seg7*.6);
    float fr=smoothstep(.085,.115,z)*smoothstep(.055,.045,x); c=mix(c,srgb(0xB88878),fr*.4); vec2 b1=beads(P,150.,.5); float sidew=smoothstep(.55,.8,seg); c=mix(c,pale,b1.x*.3*sidew); k.h+=.0007*b1.x*sidew+.0004*gran(P,240.); c=mix(c,red,smoothstep(.92,1.,seg)*.8); }
  else if(isLeg){ float mot=smoothstep(-.16,.20,limbN(t+seg*3.,an,7.,1.6,sd)); c=mix(wine,red,mot); c=mix(c,org,upK*.16+smoothstep(-.02,.3,n1)*.50); float str=smoothstep(.10,.30,limbN(t+seg*2.,an,9.,4.5,sd+9.)+.06*sin(an*50.)); c=mix(c,pale,str*.60*step(.5,pd.x)*(1.-tipK)*(.35+.65*upK)); vec2 b1=beads(P,130.,.35); c=mix(c,pale,b1.x*.75*(1.-tipK)); k.h+=.0006*b1.x;
    float ed=pow(abs(cos(an*6.2832)),6.); float tr=smoothstep(.45,.9,sin(pd.y*(pd.x<1.5?80.:60.)))*ed*step(.5,pd.x); k.h+=.0014*tr; c=mix(c,dk,ed*.35); c=mix(c,srgb(0xE88A5A),smoothstep(.92,.98,pd.y)*step(pd.x,3.5)*.5); c=mix(c,srgb(0xD89A88),smoothstep(.06,.0,pd.y)*step(.5,pd.x)*.6); k.ao*=1.-.6*jt; c=mix(c,srgb(0x1C0806),tipK); float gv=smoothstep(.5,.95,abs(sin(an*18.85)))*step(3.5,pd.x); k.h+=.0008*gv; k.h+=.0004*gran(P,260.); c=mix(c,srgb(0xE9C8B4),smoothstep(-.2,-.8,p.n.y)*.45*(1.-tipK)); }
  else if(isTooth) { c=mix(pale,vec3(.92,.90,.86),.6); k.rough=.22; }
  else if(isClaw){ c=mix(srgb(0x9A1626),red,smoothstep(-.25,.15,n1)); c=mix(c,org,upK*.30); c=mix(c,srgb(0x86386A),smoothstep(.0,.8,-p.n.y)*.40); float g=gran(P,240.); vec2 b1=beads(P,120.,.45); c=mix(c,pale,b1.x*.6*step(seg,3.5)); k.h+=.0007*g+.0008*b1.x; c*=.84+.22*g; float ft=p.part==11?smoothstep(.45,.95,t):seg>2.5?smoothstep(.74,.98,t):0.; c=mix(c,srgb(0xEADCD0),ft*.85); if(seg<2.5) k.ao*=mix(.5,1.,smoothstep(.0,.12,t)*smoothstep(1.,.92,t)); }
  else if(isSpine){ c=mix(red,pale,t*.8); } else if(isHair){ c=mix(srgb(0x3A1A10),srgb(0x8A5030),t); k.rough=.8; }
  else if(p.part==12){ c=mix(org,pale,.3+.2*step(.5,fract(t*18.))); }
  else if(seg>5.5&&seg<7.){ c=mix(srgb(0xEBD8C6),srgb(0xB8604A),smoothstep(-.25,.25,n1+.35*(t-.5))*.6); vec2 b1=beads(P,190.,.5); c*=.88+.14*b1.x; k.h+=.0007*b1.x; float gv=exp(-pow((an-.30)/.03,2.)); k.h-=.0012*gv; c*=1.-.3*gv; k.ao*=mix(.55,1.,smoothstep(.0,.18,min(t,1.-t))); }
  else { c=mix(red,pale,.25+.5*smoothstep(.45,.9,t)); }
  k.col=c; k.rough=mix(k.rough,.26+.10*n2,step(k.rough,.6)); k.irid=.05;`)

// ------------------------------------------------------------------ Japanese spider crab
STAND.spidercrab = .185
const spiderBumps: [number, number, number][] = [[0, .046, 1], [0, .026, .8], [0, .006, 1.1], [0, -.016, 1], [0, -.034, 1], [0, -.054, .8], [.012, .034, .7], [.018, .016, .9], [.030, .026, .8], [.036, .004, 1], [.024, -.006, 1], [.044, -.014, .9], [.030, -.024, 1.1], [.040, -.036, .9], [.018, -.044, .8], [.012, -.026, .7], [.050, .006, .8], [.028, -.050, .8]]
const spider: CrabSpec = {
  outline: phi => { const c = Math.cos(phi), s = Math.sin(phi); const r = c > 0 ? 1 - .16 * c * Math.abs(s) * 2 : 1.02; const w = .058 * (c > 0 ? 1 - .46 * c * c : 1), z = c > 0 ? .070 * c + .012 * smooth(.88, 1, c) : .066 * c; const sp = .0045 * Math.pow(Math.max(0, Math.cos(phi * 13)), 4); return [s * (w + sp) * r, z + c * sp] }, dome: .046, deep: .036, stand: .185, edge: 2.3,
  relief: (x, z) => { const ax = Math.abs(x); let d = .007 * Math.exp(-((x / .022) ** 2) - (((z - .015) / .02) ** 2)) + .008 * Math.exp(-(((ax - .030) / .016) ** 2) - (((z + .024) / .024) ** 2)) - .005 * Math.exp(-(((ax - .014 - .1 * Math.max(0, .01 - z)) / .0045) ** 2)) * smooth(-.05, -.02, z) * smooth(.02, .0, z); for (const [a, c, k] of spiderBumps) d += .0052 * k * Math.exp(-(((ax - a) / .0036) ** 2) - (((z - c) / .0036) ** 2)); return d },
  under: (x, z) => -.007 * Math.exp(-((x / .014) ** 2)) * smooth(.03, -.01, z),
  legs: [0, 1, 2, 3].map(i => { const A = [38, 68, 101, 134][i] * rad, dx = Math.sin(A), dz = Math.cos(A), h = [.030, .010, -.014, -.036][i]; return { hip: [.046 - .004 * Math.abs(i - 1.5), -.008, h] as V3, knee: [.046 + dx * .205, .105 - .012 * i, h + dz * .205] as V3, foot: [.046 + dx * .452, -.185, h + dz * .452] as V3, k: [1, 1.03, 1, .92][i] } }), r: [[[0, .0135], [.16, .0125], [.24, .0105], [.6, .0118], [.93, .0122], [1, .0110]], [[0, .0118], [.18, .0118], [.24, .0094], [.55, .0088], [.655, .0092], [.70, .0068], [.85, .0046], [1, .0010]]], flat: 1.05, bow: .045, kink: .055, na: 13,
  claw: { sh: [.032, -.008, .052], el: [.115, .030, .170], wr: [.110, -.005, .218], dir: [-.42, -.34, 1], up: [.2, 1, .3], len: .150, h: .0130, th: .0108, arm: .0108, teeth: .15, curve: .06, hinge: .60, molars: 8, thorns: .30 }, rough: .0010,
  eye: { base: [.012, .010, .064], tip: [.020, .015, .074], rs: .0028, r: .0038 }, ant: { root: [.007, .006, .074], dir: [.35, .1, 1], len: .035 }, jaw: { x: .0082, y: -.012, w: .0080, h: .024 },
  extra: (b, q) => { for (const s of [1, -1]) { spike(b, [s * .006, .012, .074], [s * .42, .10, 1], .030, .0038, CR.spine, q); if (!q.near) continue; for (let i = 0; i < 8; i++) { const a = .42 + i * .30, c = Math.cos(a), o = Math.sin(a); spike(b, [s * o * .053, .010, c * .062], [s * o, .35, c], .013 + .004 * hash(i, 3), .0030, CR.spine, q) } spike(b, [s * .013, .022, .060], [s * .5, .9, .5], .012, .0026, CR.spine, q) }
    if (q.near) for (const [a, z, k] of spiderBumps) if (k > .75) for (const s of a ? [1, -1] : [1]) { const x = a * s, r = Math.min(.98, Math.hypot(a / .058, z / .07)), y = .046 * Math.sqrt(Math.max(0, 1 - Math.pow(r, 2.3))) + spider.relief(x, z); spike(b, [x, y - .002, z], [x * 6, 1, z * 3], .0085 * k, .0026, CR.spine, q) } },
}
const spiderPaint = finCrab(`
  if(eyePaint(p,k,vec3(.010,.016,.014),vec3(.06,.12,.08))) return; vec3 org=srgb(0xD25A22), red=srgb(0x9C2E14), pale=srgb(0xEFD3AE), wh=srgb(0xF6E9D4), dk=srgb(0x4A1A0E); vec3 c=mix(red,org,.55+n1*1.1);
  if(p.part==0&&seg<1.5&&p.side>0.){ float x=abs(p.a); vec2 b1=beads(P,330.,.55), b2=beads(P,150.,.40); c=mix(c,dk,smoothstep(.05,-.25,n1)*.45); c=mix(c,pale,b2.x*.55+b1.x*.30); float rg=exp(-pow((x-.014-.1*max(0.,.01-p.b))/.0025,2.))*smoothstep(.02,-.01,p.b); c*=1.-.35*rg; k.h+=.0008*b1.x+.0016*b2.x+.0004*n2; k.ao*=mix(.72,1.,max(b1.x,b2.x)); film(k,P,p.n.y,0.); k.col=c; film(k,P*2.6,p.n.y,.75); c=k.col; vec3 bw=cell(P*62.,.95); float ba=smoothstep(.20,.15,bw.x)*step(.93,bw.z); c=mix(c,vec3(.72,.68,.60),ba); k.h+=.0030*ba-.0030*smoothstep(.08,.05,bw.x)*ba; }
  else if(p.part==0&&seg<1.5){ float x=abs(p.a), z=p.b; c=mix(wh,org,.22+n1*.6); float hw=.013*smoothstep(.030,-.02,z)+.002; float ap=exp(-pow((x-hw)/.0012,2.))*step(z,.022); float pl=smoothstep(.84,1.,abs(fract(z*62.-x*22.)-.5)*2.)*smoothstep(.012,.016,x)*step(z,.03); c*=1.-.40*sat(ap+pl*.7); k.h-=.0010*sat(ap+pl); vec2 b1=beads(P,300.,.5); k.h+=.0004*b1.x; c=mix(c,wh,b1.x*.3); c=mix(c,org*.85,smoothstep(.62,.97,seg+n1*.4)); }
  else if(isTooth){ c=mix(wh,vec3(.9),.4); k.rough=.25; }
  else if(isLeg||(isClaw&&seg<4.5)){ float s=t+seg*3.1; float bn=smoothstep(-.02,.10,limbN(s,an,7.,.9,sd)+.10*n2); float und=smoothstep(.20,-.55,p.n.y); c=mix(c,wh,max(bn*.80,und*.72)); vec2 b1=beads(P,300.,.45); c=mix(c,mix(org,red,.4),b1.x*(bn*.55)); c=mix(c,pale,b1.x*(1.-bn)*.45); if(isLeg){ c=mix(c,red,smoothstep(.90,.98,pd.y)*step(pd.x,3.5)*.7); c=mix(c,srgb(0xE8C8A8),smoothstep(.07,.0,pd.y)*step(.5,pd.x)*.7); c=mix(c,srgb(0x2A130E),tipK*.92); k.ao*=1.-.6*jt; } else { if(seg<2.5) k.ao*=mix(.5,1.,smoothstep(.0,.12,t)*smoothstep(1.,.92,t)); if(p.part==11||(t>.58&&seg>2.5)) c=mix(c,wh,.65); }
    k.h+=.0004*b1.x+.0002*gran(P,520.); k.col=c; film(k,P*2.2,p.n.y,.45*(1.-tipK)); c=k.col; }
  else if(isSpine){ c=mix(org,wh,smoothstep(.15,.7,t)); }
  else if(seg>5.5&&seg<7.){ c=mix(wh,org,.35+n1*.6); k.h+=.0004*beads(P,420.,.5).x; k.ao*=mix(.55,1.,smoothstep(.0,.18,min(t,1.-t))); }
  else c=mix(org,pale,.4+n1*.4);
  k.col=c; k.rough=max(k.rough,.38+.12*n2);`)

// ================================================================== hermit crab in a turban shell
STAND.hermit = .165
const hermit = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq)
  // the shell: a tube whose radius grows as it winds down the spire. The opening faces forward, the spire leans back and to one side
  const turns = 5, k = .108, ax = v3.norm([-.74, -.34, .58]), X = v3.norm(v3.sub([0, -1, 0], v3.mul(ax, -ax[1]))), Y = v3.cross(ax, X), sc = .94, apex = v3.sub([0, .045, -.055], v3.add(v3.mul(ax, .36 * sc), v3.mul(X, .150 * sc)))
  const G = (t: number) => { const a = (t - 1) * turns * 2 * PI; return { a, g: Math.exp(k * a) * sc } }, center = (t: number): V3 => { const { a, g } = G(t); return v3.mad(v3.mad(v3.mad(apex, ax, .36 * g), X, Math.cos(a) * .150 * g), Y, Math.sin(a) * .150 * g) }, out = (t: number): V3 => { const { a } = G(t); return v3.add(v3.mul(X, Math.cos(a)), v3.mul(Y, Math.sin(a))) }
  const flare = (t: number) => 1 + .075 * smooth(.985, 1, t), e0 = Math.exp(-3.39), lay = (t: number) => lerp(t, (Math.exp(3.39 * (t - 1)) - e0) / (1 - e0), .82), SR: Rect = [0, .5, .86, 1]
  tube(b, { path: center, rad: t => { const r = .176 * G(t).g * flare(t); return [r, r] }, up: out, nt: q(230, 24), na: q(60, 9), rect: SR, part: PART.body, cap: [.001, 0], seg: 5, tb: u => 1 - Math.pow(1 - u, 1.55), vert: (t, a) => ({ uv: ruv(SR, lay(t), a) }), // paint is spread by length, so the great last whorl gets its share
    disp: (t, a) => { const { a: w, g } = G(t), sh = (a + .75) % 1, knob = Math.pow(Math.max(0, Math.sin(w * 3.5)), 2); return g * (.024 * knob * (Math.exp(-(((sh - .86) / .05) ** 2)) + .8 * Math.exp(-(((sh - .14) / .05) ** 2))) + .0034 * Math.sin(a * PI * 2 * 14) + .0022 * Math.sin(w * 11 + Math.sin(w * 3.1) * 2)) } })
  tube(b, { path: t => center(1 - t * .055), rad: t => { const r = .176 * G(1 - t * .055).g * lerp(1.055, .84, smooth(0, .14, t)); return [r, r] }, up: t => out(1 - t * .055), nt: q(22, 4), na: q(48, 9), rect: [.87, .5, 1, 1], part: PART.body, cap: [0, .02], seg: 8, flip: true })
  // the soft trunk that fills the opening, and the hard shield in front
  const neck = center(.950), mouth = center(1), face: V3 = [.0, .020, .185]
  tube(b, { path: t => t < .4 ? center(lerp(.950, 1, t / .4)) : bez(mouth, v3.add(mouth, v3.mul(v3.sub(mouth, center(.985)), 1.6)), face, (t - .4) / .6), rad: t => { const r = lerp(.140, .056, smooth(.25, .90, t)); return [r, r * lerp(1, .86, smooth(.3, .6, t))] }, nt: q(34, 6), na: q(30, 7), rect: CR.fan, part: PART.body, cap: [.04, .16], seg: 0, disp: (t, a) => .0045 * Math.sin(t * 60 + Math.sin(a * 12.6) * 1.2) * smooth(.75, .5, t) })
  const SW = curve([[0, .052], [.14, .066], [.42, .073], [.72, .066], [.92, .050], [1, .036]]), SH = curve([[0, .016], [.2, .026], [.6, .027], [1, .016]])
  tube(b, { path: t => [0, .066 - .012 * t * t, lerp(.045, .222, t)], rad: t => [SW(t), SH(t)], up: [0, 1, 0], nt: q(34, 5), na: q(36, 7), rect: CR.abd, part: PART.body, cap: [.06, .10], seg: 30, ex: .82, disp: (t, a) => { const x = Math.cos(a * 2 * PI), tp = Math.sin(a * 2 * PI) > 0 ? 1 : 0; return tp * (-.005 * Math.exp(-(((t - .44 - .10 * Math.abs(x)) / .030) ** 2)) + .003 * Math.exp(-((x / .16) ** 2)) * smooth(.4, .6, t)) } })
  const R: [Pts, Pts] = [[[0, .026], [.17, .030], [.6, .0345], [.85, .032], [1, .027]], [[0, .029], [.2, .031], [.24, .027], [.45, .0265], [.66, .022], [.80, .0170], [.92, .010], [1, .002]]]
  for (const sd of [1, -1]) {
    ;[[52, .16, .335], [83, .185, .36]].forEach(([a, kr, fr], i) => { const A = a * rad, dx = Math.sin(A) * sd, dz = Math.cos(A), h: V3 = [sd * .056, .012, .135 - i * .055]; leg(b, { hip: h, knee: [h[0] + dx * kr, .085, h[2] + dz * kr], foot: [h[0] + dx * fr, -.165, h[2] + dz * fr], phase: (i * .5 + (sd > 0 ? 0 : .5)) % 1, r: R, flat: 1.12, bow: .09, kink: .075, q, rect: [CR.legU, CR.legL], na: 16, nt: 34, up: [0, 1, 0], setae: { n: 52, len: .034, r: .0010, rect: CR.hair, rows: [.02, .17, .33, .48, .66, .84], at: (k, t) => .45 + .55 * Math.pow(Math.abs(Math.sin((k + t) * 21)), 2) } }) })
    const kk = sd > 0 ? 1.18 : .97; claw(b, { sh: [.050, -.005, .165], el: [.105, .005, .258], wr: [.092, -.020, .312], dir: [-.28, -.30, 1], up: [.28, 1, .25], len: .170 * kk, h: .047 * kk, th: .038 * kk, arm: .034, teeth: .13, curve: .08, molars: 6, thorns: .17, finger: 1.12, setae: .026, hairs: 260 }, q, sd, .003)
    stalkEye(b, [sd * .019, .070, .205], [sd * .034, .140, .250], .0088, .0118, CR.stalk, CR.eye, q, .95)
    if (q.near) tube(b, { path: t => [sd * lerp(.014, .021, t), .074 - .002 * t, lerp(.196, .228, t)], rad: t => { const r = .009 * Math.pow(1 - t, .6) + .001; return [r, r * .4] }, nt: q(8, 3), na: q(10, 4), rect: CR.mouth, part: PART.body, cap: [.05, .05], seg: 6 })
    for (let i = 0; i < 3; i++) if (q.near) tube(b, { path: t => bez([sd * (.020 - .004 * i), .020 - i * .014, .165 - .02 * i], [sd * (.034 + .004 * i), -.022 - i * .008, .205 - i * .02], [sd * (.010 + .003 * i), -.018 - i * .012, .240 - i * .016], t), rad: t => { const r = .0062 * lerp(1, .5, t); return [r, r * 1.4] }, nt: q(14, 4), na: q(9, 4), rect: CR.mouth, part: PART.body, cap: [.1, .12], seg: 6 })
    tube(b, { path: t => v3.mad([sd * .036, .048, .200], v3.norm([sd * .50, .10, 1]), t * .042), rad: t => { const r = .0100 * lerp(1, .55, t); return [r, r * .9] }, nt: q(10, 3), na: q(12, 4), rect: CR.base, part: PART.body, cap: [.15, .15], seg: 6 })
    antenna(b, { root: [sd * .052, .052, .234], dir: [sd * .55, .30, 1], len: .36, r0: .0042, r1: .0007, droop: [.05 * sd, -.05, -.16], rect: CR.ant, nt: q(34, 5), na: q(8, 3) }); antenna(b, { root: [sd * .010, .062, .222], dir: [sd * .16, .75, 1], len: .10, r0: .0030, r1: .0012, droop: [0, .1, .3], rect: CR.ant, nt: q(12, 3), na: q(7, 3) })
  }
  return b.build()
}
const hermitPaint = finCrab(`
  if(eyePaint(p,k,srgb(0x0C1A1C),srgb(0x3F8A80))) return; vec3 red=srgb(0xAE2410), org=srgb(0xD04E1C), wh=srgb(0xF6E6D6), dk=srgb(0x260806);
  if(p.arc>7.5&&p.arc<8.5&&p.part==0){ vec3 na=mix(srgb(0xB99A74),srgb(0xCDBFA6),n1+.5); na=mix(srgb(0x5A4630),na,smoothstep(.0,.035,p.a)); na*=.8+.3*sin(p.b*88.+n2*3.)*smoothstep(.10,.0,p.a)+.25*n2; k.col=mix(na,vec3(.03,.018,.014),smoothstep(.05,.24,p.a)); k.rough=.20; k.irid=.50*(1.-smoothstep(.05,.25,p.a)); k.metal=.06; k.ao=1.-.90*smoothstep(.02,.24,p.a); return; }
  if(p.arc>4.5&&p.arc<5.5&&p.part==0){ float w=(p.a-1.)*5.*6.2832, a=an, g=exp(.108*w); vec3 cr=srgb(0xDCC59C), br=srgb(0x5A3A22), ol=srgb(0x5C6440), pk=srgb(0xB0707E); float ca=cos(a*6.2832), sa=sin(a*6.2832);
    float fl=fbm(vec3(w*2.6+.8*sa,ca*1.2,sa*1.2)+n1*.6,4); vec3 c=mix(cr,br,smoothstep(-.02,.16,fl)*.85); c=mix(c,ol,smoothstep(-.05,.25,fbm(vec3(w*1.1,ca*2.,sa*2.)+4.,4))*.55); // flames of brown that follow the growth of the shell
    float rib=sin(a*87.96+.5*n2), bead=smoothstep(-.2,.9,sin(w*30.+floor(a*14.)*2.1)); float gl=fbm(vec3(w*14.,ca*1.5,sa*1.5),3)+.5*sin(w*70.)*fineF(vec3(w*11.)); c=mix(c,br*.7,smoothstep(.2,-.9,rib)*.45); c=mix(c,cr,smoothstep(.55,1.,rib)*bead*.40); c*=.90+.20*gl; k.h+=(.0024*rib+.0016*bead*smoothstep(.2,1.,rib)+.0030*gl)*mix(.5,1.,g);
    float al=smoothstep(.0,.28,fbm(P*8.+3.,5)+.10*p.n.y); c=mix(c,srgb(0x46542E),al*.55); float co=smoothstep(.08,.24,fbm(P*13.+9.,5)+.04*n2); vec2 cb=beads(P,120.,.6); c=mix(c,mix(pk,srgb(0xD8A0A4),cb.x),co*.62); k.h+=co*(.0016+.0016*cb.x);
    vec3 bw=cell(P*21.,.95); float ba=smoothstep(.27,.21,bw.x)*step(.86,bw.z), hole=smoothstep(.12,.08,bw.x)*ba; float pl=.5+.5*sin(atan(fract(P.y*21.)-.5,fract(P.x*21.)-.5)*6.); c=mix(c,mix(srgb(0xB8B0A0),srgb(0x8E8878),pl*.5),ba); c=mix(c,vec3(.03),hole); k.h+=(.010*smoothstep(.27,.13,bw.x)-.008*hole)*ba;
    float lip=smoothstep(.985,.998,p.a); c=mix(c,srgb(0xE6D8BE),lip*.8); float suture=smoothstep(.36,.5,abs(fract(a+.25)-.5)); k.col=c*(.86+.35*n1); k.rough=.52+.2*n2-.2*lip+.2*al; k.ao=mix(1.,.40,suture*.85); return; }
  vec3 c=mix(red,org,.35+n1*1.1); float g=gran(P,190.); float scal=smoothstep(.0,.9,g);
  if(isHair){ c=mix(srgb(0x8A2A10),srgb(0xE89A5C),t); k.rough=.7; k.trans=.3; k.col=c; return; }
  if(isTooth){ k.col=mix(wh,vec3(.85),.4); k.rough=.3; return; } if(isSpine){ k.col=mix(org,dk,smoothstep(.4,.9,t)); return; }
  if(p.part==12){ c=mix(red,org,.5+.4*sin(t*160.)*fineF(vec3(t*26.))); k.col=c; k.rough=.45; k.h=0.; return; }
  bool stalk=p.part==0&&p.uv.x<.15&&p.uv.y<.14; if(stalk){ c=mix(red,org,.5+n1); float bd=smoothstep(.02,.10,abs(t-.42)); c=mix(mix(wh,org,.35),c,bd*.8+.2); c=mix(c,dk,smoothstep(.62,.72,t)*.8); k.h+=.0004*n2; k.col=c; k.rough=.3; return; }
  bool trunk=p.part==0&&seg<.5; vec3 wp=P+.0045*vec3(fbm(P*30.,3),fbm(P*30.+7.,3),fbm(P*30.+13.,3)); vec3 q=cell(wp*36.+sd,.85), q2=cell(wp*64.+sd+4.,.9); float rr=.17+.16*fract(q.z*9.7), on=step(.12,q.z); float ring=smoothstep(rr+.12,rr+.06,q.x)*on, sp=smoothstep(rr+.03,rr-.02,q.x)*on, sp2=smoothstep(.22,.16,q2.x)*step(.72,q2.z)*(1.-ring), rg2=smoothstep(.32,.26,q2.x)*step(.72,q2.z)*(1.-ring);
  if(trunk){ c=mix(srgb(0x8A3A28),red,smoothstep(.35,.70,t))*(.85+.5*n2); k.trans=.25; ring*=.3; sp*=.12; }
  c*=.72+.36*g; c=mix(c,dk,sat(ring*.80+rg2*.7)); c=mix(c,wh,sat(sp+sp2)); k.h+=.0014*g*(1.-sp)+.0010*sp; c=mix(c,dk,smoothstep(-.05,-.3,n1)*.35*(1.-sp));
  if(seg>29.&&seg<31.){ float x=abs(cos(an*6.2832)); float cg=exp(-pow((t-.44-.10*x)/.018,2.)); c*=1.-.5*cg; k.h-=.0015*cg; k.ao*=1.-.4*cg; }
  if(isLeg){ c=mix(c,srgb(0xE8A078),smoothstep(.07,.0,pd.y)*step(.5,pd.x)*.7); c=mix(c,dk,tipK); k.ao*=1.-.6*jt; } else if(isClaw){ if(seg<2.5) k.ao*=mix(.5,1.,smoothstep(.0,.12,t)*smoothstep(1.,.92,t)); if(p.part==11||(seg>2.5&&t>.86)) c=mix(c,dk*.7,smoothstep(.82,.97,t)); }
  k.col=c; k.rough=.34+.14*n2;`)

// ================================================================== lobsters and shrimp
export interface DecaSpec {
  top: Pts; side: Pts; bot: Pts                       // carapace half profiles over z' 0 (rostrum base) … 1 (rear edge)
  car: [number, number]                               // z of carapace front and rear
  seg: { n: number; z1: number; h: Pts; w: Pts; pleura: number; step?: number }   // abdomen: rear end z, height, width over 0…1, how far each ring stands proud of the next
  hump?: number; rostrum: { len: number; r: number; up: number }; groove?: number
  legs: { hip: V3; knee: V3; foot: V3; k: number }[]; r: [Pts, Pts]; flat: number; chelae?: number; legNa?: number; setae?: Setae; claw?: ClawSpec; clawK?: [number, number]; rough?: number
  ant: { root: V3; dir: V3; len: number; r0: number; r1: number; droop?: V3; base?: number }[]; eye: { base: V3; tip: V3; rs: number; r: number }   // base: thickness of the jointed stem
  jaw?: { root: V3; mid: V3; tip: V3; r: number }; scale?: { root: V3; dir: V3; len: number; w: number }
  fan: { len: number; w: number }; swim: number; extra?: (b: MeshBuilder, q: QF, surf: (s: number, a: number) => V3) => void
}
export const deca = (sp: DecaSpec) => (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), T = curve(sp.top), S = curve(sp.side), B = curve(sp.bot), [z0, z1] = sp.car, up = (a: number, h: number, bt: number) => Math.cos(a) >= 0 ? Math.cos(a) * h : Math.cos(a) * bt, gv = sp.groove ?? 1
  const surf = (s: number, a: number): V3 => { const A = Math.abs(a), c = s < .06 ? Math.sqrt(1 - (1 - s / .06) ** 2) : 1; const g = .0075 * gv * Math.exp(-(((s - .50 - .17 * Math.cos(A * .9)) / .022) ** 2)) * smooth(2.0, 1.5, A), dl = .0028 * gv * Math.exp(-((a / .05) ** 2)) * smooth(.62, .70, s), hem = .10 * smooth(1.94, 2.08, A), lp = .020 * smooth(1.70, 1.92, A) * (1 - smooth(1.94, 2.02, A)), back = .03 * Math.exp(-(((s - .965) / .018) ** 2)) - .03 * Math.exp(-(((s - .925) / .012) ** 2)), w = Math.max(0, Math.sin(A)); const k = 1 - g * 6 - dl * 5 - hem + lp + back * smooth(2.0, 1.8, A); return [Math.sign(a) * Math.pow(w, .88) * S(s) * c * k, up(a, T(s), B(s)) * c * k, lerp(z0, z1, s)] }
  // carapace, tucked into the first ring of the tail
  b.grid(q(74, 9), q(64, 10), (u, v) => { const a = (v - .5) * 2 * PI, s = Math.pow(u, 1.15) * 1.03, p = surf(Math.min(s, 1), a); if (s > 1) { p[0] *= .90; p[1] *= .90 } return { p, uv: ruv(CR.top, u, v), part: WPART.tail, pt: [s, Math.abs(a) / PI, 0, a < 0 ? -1 : 1] } }, { flip: true })
  const zz = (t: number) => lerp(z1, sp.seg.z1, t), Hh = curve(sp.seg.h), Ww = curve(sp.seg.w), hump = sp.hump ?? 0, arc = (t: number) => Math.pow(Math.max(0, Math.sin(Math.min(1, Math.max(0, t)) * PI)), 1.45), n = sp.seg.n, st = sp.seg.step ?? .055
  // soft underside
  tube(b, { path: t => [0, -.010 + hump * arc(t) * .8, zz(t)], rad: t => [Ww(t) * .72, Hh(t) * .55], nt: q(26, 5), na: q(20, 5), rect: CR.under, part: WPART.tail, cap: [.02, .04], seg: 7 })
  for (let j = 0; j < n; j++) {
    const a0 = j / n, a1 = (j + 1) / n, A = 118 * rad; const cell: Rect = [lerp(CR.abd[0], CR.abd[2], j / n) + .002, CR.abd[1], lerp(CR.abd[0], CR.abd[2], (j + 1) / n) - .002, CR.abd[3]]
    b.grid(q(16, 3), q(44, 8), (u, v) => { const a = (v - .5) * 2 * A, t = lerp(a0 - .02, a1 + .026, u), over = 1 + st * smooth(.30, .88, u) - .05 * smooth(.94, 1, u) - .06 * smooth(.14, 0, u) - .020 * Math.exp(-(((u - .34) / .05) ** 2)), low = smooth(70 * rad, 112 * rad, Math.abs(a)), x = Math.sin(a) * Ww(t) * over * (1 + .16 * low), y0 = Math.cos(a) * Hh(t) * over, spk = low * sp.seg.pleura * (1 - Math.pow(Math.abs(u - .70) / .70, 1.15)); return { p: [x, y0 - spk + hump * arc(t), zz(t) - low * .016 * u], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, Math.abs(a) / A, 20 + j, a < 0 ? -1 : 1] } }, { flip: true })
  }
  // tail fan
  const fz = sp.seg.z1 + .004, fy = -.004, F = sp.fan
  const plate = (ang: number, sx: number, w: number, len: number, y: number, tag: number) => { const root: V3 = [sx * .018, fy + y, fz], d: V3 = [Math.sin(ang), -.03, -Math.cos(ang)], bk: V3 = [Math.cos(ang), 0, Math.sin(ang)], P = (t: number, r: number): V3 => { const wd = w * (.42 + .75 * smooth(0, .6, r)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .62) / .385, 2.6))); return v3.add(v3.add(v3.mad(root, d, r * len), v3.mul(bk, (t - .5) * wd)), [0, .010 * Math.sin(t * PI) - .012 * r * r - (tag === 2 ? .004 * smooth(.66, .70, r) : 0), 0]) }
    finSheet(b, { part: WPART.fan, rect: CR.fan, nt: q(20, 4), nr: q(24, 5), pivot: root, axis: [0, 1, 0], P, thick: (t, r) => .0052 * (1 - .75 * r) * (1 + .5 * Math.exp(-(((t - .5) / .1) ** 2))), xchan: () => tag })
    if (q.hero) for (let i = 0; i < 70; i++) { const e = (i + .5) / 70, t = lerp(.03, .97, e), r = .985 - .32 * Math.pow(Math.abs(e - .5) * 2, 4); bristle(b, P(t, r), v3.norm(v3.add(d, v3.mul(bk, (e - .5) * 1.1))), len * (.11 + .04 * hash(i, tag)), len * .0035, CR.hair, { part: WPART.fan, flex: 1, pivot: root, axis: [0, 1, 0], x: tag }, [0, 0, 0]) } }
  plate(0, 0, F.w * .92, F.len, .004, 0); for (const s of [1, -1]) { plate(s * .34, s, F.w * .84, F.len * 1.0, 0, 1); plate(s * .72, s * 1.4, F.w * .92, F.len * .98, -.005, 2) }
  for (const s of [1, -1]) {
    const m = (v: V3): V3 => [v[0] * s, v[1], v[2]]
    if (sp.swim > 0) for (let j = 0; j < n - 1; j++) { const t = (j + .55) / n, root: V3 = [s * Ww(t) * .62, -Hh(t) * .45 + hump * arc(t), zz(t)]; finSheet(b, { part: WPART.paddle, rect: CR.mouth, nt: q(8, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .030 * (sp.swim / .05) * Math.sin(Math.min(1, r * 1.6 + .25) * PI * .62) + s * .004, root[1] - r * sp.swim, root[2] - r * .012], thick: (_, r) => .0022 * (1 - r * .7) }) }
    sp.legs.forEach((l, i) => leg(b, { hip: m(l.hip), knee: m(l.knee), foot: m(l.foot), phase: (i * .26 + (s > 0 ? 0 : .5)) % 1, r: sp.r.map(p => p.map(([x, y]) => [x, y * l.k] as [number, number])) as [Pts, Pts], flat: sp.flat, bow: .05, kink: .06, chela: i < (sp.chelae ?? 0), setae: sp.setae, q, rect: [CR.legU, CR.legL], na: sp.legNa ?? 11, nt: 28, up: [0, 1, 0] }))
    if (sp.claw) { const kk = sp.clawK?.[s > 0 ? 0 : 1] ?? 1, c = sp.claw; claw(b, { ...c, h: c.h * kk, th: c.th * kk, len: c.len * lerp(1, kk, .4), molars: kk > 1 ? 7 : 12, teeth: (c.teeth ?? .1) * (kk > 1 ? 1.25 : .7) }, q, s, sp.rough ?? 0) }
    for (const a of sp.ant) { const d = v3.norm(m(a.dir)); antenna(b, { root: m(a.root), dir: m(a.dir), len: a.len, r0: a.r0, r1: a.r1, droop: a.droop && [a.droop[0] * s, a.droop[1], a.droop[2]], rect: CR.ant, nt: q(48, 6), na: q(8, 3) })
      if (a.base && q.near) for (let i = 0; i < 3; i++) { const l = a.base * [2.0, 1.7, 1.9][i], z = a.base * [-3.6, -2.0, -.7][i], r0 = a.base * [1, .86, .72][i]; tube(b, { path: t => v3.mad(m(a.root), d, z + t * l), rad: t => { const r = r0 * (lerp(.80, 1, smooth(0, .3, t)) + .08 * Math.exp(-(((t - .88) / .08) ** 2))); return [r, r] }, nt: q(8, 3), na: q(14, 5), rect: CR.base, part: PART.body, cap: [.12, .10], seg: 6 + i * .2, tr: [i / 3, (i + 1) / 3] }) } }
    if (sp.scale && q.near) { const c = sp.scale, r0 = m(c.root), d = v3.norm(m(c.dir)), bk = v3.norm(v3.cross(d, [0, 1, 0])); finSheet(b, { part: PART.body, rect: CR.scale, nt: q(12, 4), nr: q(14, 4), P: (t, r) => v3.add(v3.mad(r0, d, r * c.len), v3.add(v3.mul(bk, (t - .5) * c.w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .25) / .755, 2.2)))), [0, .12 * c.w * Math.sin(t * PI), 0])), thick: (_, r) => c.w * .06 * (1 - .7 * r) }) }
    if (sp.jaw && q.near) { const J = sp.jaw, r0 = m(J.root), mi = m(J.mid), ti = m(J.tip); for (let i = 0; i < 3; i++) { const t0 = [0, .42, .74][i], t1 = [.44, .76, 1][i]; tube(b, { path: t => bez(r0, mi, ti, lerp(t0, t1, t)), rad: t => { const k = J.r * lerp(1, .5, lerp(t0, t1, t)) * lerp(.75, 1, smooth(0, .2, t)); return [k, k * 1.25] }, nt: q(9, 3), na: q(10, 4), rect: CR.mouth, part: PART.body, cap: [.08, .10], seg: 6, tr: [t0, t1] }) }
      if (q.hero) for (let i = 0; i < 60; i++) { const t = .2 + .78 * hash(i, 3), p = bez(r0, mi, ti, t); bristle(b, p, v3.norm([-s * (.5 + hash(i, 7)), .4 - hash(i, 5), .3 + .5 * hash(i, 9)]), J.r * 2.6, J.r * .07, CR.hair, { part: PART.body }) } }
    const e = sp.eye; stalkEye(b, m(e.base), m(e.tip), e.rs, e.r, CR.stalk, CR.eye, q)
  }
  if (sp.rostrum.len > 0) spike(b, [0, T(.06) * .75, z0 - .012], [0, sp.rostrum.up, 1], sp.rostrum.len, sp.rostrum.r, CR.spine, q)
  sp.extra?.(b, q, surf); return b.build()
}
const walk = (hx: number, hy: number, zs: number[], ang: number[], ky: number, kr: number, fr: number[], st: number, ks: number[]) => zs.map((z, i) => { const A = ang[i] * rad; return { hip: [hx, hy, z] as V3, knee: [hx + Math.sin(A) * kr, ky, z + Math.cos(A) * kr] as V3, foot: [hx + Math.sin(A) * fr[i], -st, z + Math.cos(A) * fr[i]] as V3, k: ks[i] } })

// ------------------------------------------------------------------ European lobster
STAND.lobster = .098
const lobster: DecaSpec = {
  car: [.36, -.035], top: [[0, .028], [.1, .046], [.3, .060], [.55, .066], [.8, .066], [1, .060]], side: [[0, .022], [.1, .040], [.3, .056], [.55, .064], [.8, .064], [1, .058]], bot: [[0, .020], [.1, .034], [.4, .044], [1, .042]],
  seg: { n: 6, z1: -.40, h: [[0, .054], [.5, .048], [1, .034]], w: [[0, .060], [.4, .058], [1, .040]], pleura: .030, step: .060 }, rostrum: { len: .078, r: .0105, up: .10 },
  legs: walk(.040, -.030, [.150, .105, .055, .005], [42, 70, 100, 128], .035, .100, [.200, .215, .215, .205], .098, [1.05, 1.05, .95, .9]), r: [[[0, .0120], [.17, .0108], [.3, .0102], [.8, .0106], [1, .0096]], [[0, .0102], [.2, .0100], [.24, .0082], [.55, .0080], [.66, .0084], [.72, .0060], [.88, .0042], [1, .0010]]], flat: 1.15, chelae: 2, setae: { n: 60, len: .010, r: .00045, rect: CR.hair, rows: [.25, .75, .5], from: 1.45, at: (_, t) => smooth(.5, .8, t) },
  claw: { sh: [.036, -.022, .205], el: [.112, -.008, .335], wr: [.118, -.020, .392], dir: [-.10, -.10, 1], up: [.80, .55, 0], len: .285, h: .058, th: .031, arm: .0215, teeth: .10, curve: .05, hinge: .52, thorns: .22 }, clawK: [1.12, .86], rough: .0018,
  ant: [{ root: [.030, .008, .392], dir: [.40, .22, 1], len: .94, r0: .0044, r1: .0006, droop: [.05, -.20, -.25], base: .0098 }, { root: [.011, .022, .386], dir: [.20, .45, 1], len: .17, r0: .0024, r1: .0005, base: .0040 }, { root: [.014, .020, .386], dir: [.42, .30, 1], len: .15, r0: .0024, r1: .0005 }], eye: { base: [.018, .030, .356], tip: [.028, .036, .376], rs: .0065, r: .0084 }, fan: { len: .098, w: .070 }, swim: .034,
  jaw: { root: [.016, -.030, .270], mid: [.030, -.052, .345], tip: [.012, -.030, .400], r: .0085 }, scale: { root: [.030, .018, .352], dir: [.42, .10, 1], len: .042, w: .024 },
  extra: (b, q, surf) => { if (!q.near) return; for (const s of [1, -1]) { for (let i = 0; i < 4; i++) spike(b, [s * .0085, .034 + i * .004, .400 - i * .016], [s * .55, .35, 1], .013, .0030, CR.spine, q); spike(b, surf(.16, s * .75), [s * .5, .35, 1], .020, .0046, CR.spine, q); spike(b, surf(.09, s * 1.3), [s * .7, .1, 1], .018, .0042, CR.spine, q); spike(b, surf(.24, s * 1.05), [s * .6, .3, 1], .012, .0034, CR.spine, q) } },
}
const lobsterPaint = finCrab(`
  if(eyePaint(p,k,vec3(.006,.008,.014),vec3(.05,.07,.10))) return; vec3 ink=srgb(0x050E22), bl=srgb(0x16366E), lt=srgb(0x3E6C9E), cr=srgb(0xDDBE88), org=srgb(0xC65E26), wh=srgb(0xEFDDBC); float g=gran(P,300.);
  float mar=fbm(P*15.+sd+.5*n1,5); vec3 c=mix(ink,bl,smoothstep(-.16,.20,mar+n2*.3)); c=mix(c,lt,smoothstep(.10,.34,fbm(P*24.+7.,4))*.5); float low=smoothstep(.25,-.75,p.n.y)*(p.part==14?0.:1.);
  vec2 b1=beads(P,70.,.42), b2=beads(P,140.,.35); float vein=smoothstep(.055,.0,abs(fbm(P*19.+31.,4)))*smoothstep(-.05,.15,fbm(P*7.+2.,3)+.25*low); c=mix(c,cr,sat(smoothstep(.1,.8,b1.x)*.70+smoothstep(.1,.8,b2.x)*.45+vein*.45)); c=mix(c,mix(cr,org,.30+n1),smoothstep(.15,.95,low*(isClaw?.60:1.)+n1*(isClaw?1.0:.6)+.15*n2)*(isClaw&&seg<2.5?.45:.80));
  float pt_=pits(P,210.,.55); c*=1.-.35*pt_; k.h+=.0002*g-.0006*pt_; float gl=1.;
  if(isHair){ k.col=mix(srgb(0x6A4A2A),srgb(0xC8A878),t); k.rough=.8; k.trans=.3; return; } if(isTooth){ k.col=mix(wh,vec3(.9),.4); k.rough=.25; return; } if(isSpine){ k.col=mix(mix(ink,org,.5),org,smoothstep(.2,.9,t)); k.rough=.25; return; }
  if(p.part==13&&seg>19.){ float e=smoothstep(.86,.97,p.a); c=mix(c,org*.8,e*.55); c=mix(c,mix(cr,org,.3),smoothstep(.76,1.,p.b+n1*.3)*.75); float und=smoothstep(.34,.28,p.a); c=mix(c,mix(c,cr,.25)*1.1,und*.5); k.ao*=mix(.30,1.,smoothstep(.0,.20,p.a)); float hinge=exp(-pow((p.b-.72)/.05,2.))*exp(-pow((p.a-.1)/.08,2.)); c=mix(c,org,hinge*.6); }
  if(p.part==13&&seg<.5){ float gr=exp(-pow((p.a-.50-.17*cos(p.b*2.83))/.013,2.))*smoothstep(.62,.5,p.b); c*=1.-.45*gr; k.h-=.0016*gr; k.ao*=1.-.45*gr; float ml=exp(-pow(p.b/.010,2.))*smoothstep(.62,.70,p.a); c*=1.-.5*ml; k.h-=.0010*ml; float hem=smoothstep(.60,.655,p.b); c=mix(c,mix(cr,org,.4),smoothstep(.56,.61,p.b)*(1.-hem)*.7); c=mix(c,wh*.8,hem*.8); k.ao*=1.-.5*exp(-pow((p.b-.645)/.012,2.)); float tb=beads(P,190.,.5).x*smoothstep(.45,.25,p.a); k.h+=.0009*tb; c=mix(c,org,tb*.35); }
  if(p.part==13&&seg>6.5&&seg<7.5){ c=mix(wh,org,.18+n1*.6); float sg=smoothstep(.75,1.,abs(fract(t*6.)-.5)*2.); c*=1.-.25*sg; }
  if(isLeg){ c=mix(c,mix(bl,lt,.4),.35); c=mix(c,org,smoothstep(.84,.97,pd.y)*step(pd.x,3.5)*.75+smoothstep(.10,.0,pd.y)*step(.5,pd.x)*.6); c=mix(c,mix(org,cr,.4),smoothstep(.15,.7,pd.y)*step(3.5,pd.x)*.8); c=mix(c,srgb(0x3A1C10),smoothstep(.88,.98,pd.y)*step(3.5,pd.x)); k.ao*=1.-.6*jt; }
  if(isClaw){ float th=p.part==11?1.:smoothstep(.52,.66,t)*step(2.5,seg); float ed=th*exp(-pow((an-(p.part==11?.75:.25))/.075,2.)); c=mix(c,wh,ed*.75); c=mix(c,org,exp(-pow((t-.02)/.05,2.))*.6+(p.part==11?smoothstep(.13,.0,t)*.6:0.)); float tip=p.part==11?smoothstep(.75,1.,t):seg>2.5?smoothstep(.88,1.,t):0.; c=mix(c,org,tip*.7); if(seg<2.5) k.ao*=mix(.45,1.,smoothstep(.0,.12,t)*smoothstep(1.,.92,t)); vec2 b3=beads(P,95.,.4); k.h+=.0010*b3.x; }
  if(p.part==14||p.part==15){ float ry=finRays(p.a,p.b,16.,.5).x; if(p.part==14){ c=mix(c,org,smoothstep(.78,.96,p.b)*.65); k.h+=.0009*ry; c*=.85+.2*ry; float di=exp(-pow((p.b-.68)/.012,2.)); c*=1.-.3*di; } else c=mix(org,wh,.5); }
  if(seg>5.5&&seg<7.&&p.part==0){ c=mix(org,c,.35); c=mix(c,cr,smoothstep(.8,1.,fract(t*3.))*.4); k.ao*=mix(.5,1.,smoothstep(.0,.15,fract(t*2.999))); }
  if(p.part==12){ float an_=.5+.5*sin(t*620.)*fineF(vec3(t*99.)); c=mix(srgb(0x7E2416),srgb(0xB4482A),an_*.6+.2*n1); c=mix(c,ink,smoothstep(.12,.0,t)*.4); k.h=0.; k.rough=.45; k.col=c; return; }
  c*=.90+.12*g; k.col=c; k.rough=.20+.10*n2+.10*b1.x; k.irid=.05;`)

// ------------------------------------------------------------------ painted spiny lobster
STAND.spinylobster = .105
const spiny: DecaSpec = {
  car: [.33, -.035], top: [[0, .034], [.1, .052], [.3, .066], [.6, .074], [.85, .072], [1, .062]], side: [[0, .030], [.1, .046], [.3, .060], [.6, .070], [.85, .068], [1, .060]], bot: [[0, .024], [.1, .038], [.4, .048], [1, .044]],
  seg: { n: 6, z1: -.40, h: [[0, .056], [.5, .050], [1, .034]], w: [[0, .062], [.4, .060], [1, .040]], pleura: .034, step: .060 }, rostrum: { len: 0, r: 0, up: 0 },
  legs: walk(.044, -.032, [.225, .165, .105, .050, .000], [28, 50, 76, 102, 126], .055, .125, [.270, .275, .265, .255, .235], .105, [1.05, 1.1, 1.1, 1, .9]), r: [[[0, .0130], [.17, .0116], [.3, .0108], [.85, .0112], [1, .0100]], [[0, .0108], [.2, .0106], [.24, .0084], [.60, .0078], [.66, .0082], [.72, .0056], [.88, .0038], [1, .0010]]], flat: 1.1, setae: { n: 60, len: .010, r: .00045, rect: CR.hair, rows: [.25, .75, .5], from: 1.62 },
  ant: [{ root: [.044, .032, .392], dir: [.36, .30, 1], len: 1.30, r0: .0088, r1: .0008, droop: [.10, -.10, -.16], base: .0165 }, { root: [.012, .036, .345], dir: [.18, .62, 1], len: .36, r0: .0028, r1: .0005, droop: [.1, -.1, 0], base: .0050 }, { root: [.015, .036, .350], dir: [.30, .50, 1], len: .30, r0: .0024, r1: .0005, droop: [.1, -.1, 0] }], eye: { base: [.022, .042, .322], tip: [.036, .058, .338], rs: .0085, r: .0118 }, fan: { len: .120, w: .082 }, swim: .036,
  jaw: { root: [.018, -.032, .245], mid: [.034, -.058, .320], tip: [.012, -.034, .375], r: .0088 },
  extra: (b, q, surf) => { if (!q.near) return; for (const s of [1, -1]) { spike(b, [s * .020, .054, .315], [s * .28, .95, 1], .062, .0088, CR.spine, q, {}, PART.body, [0, -.10, .25]); for (const [u, a, l] of [[.14, .42, .026], [.20, .85, .024], [.28, .40, .022], [.30, 1.15, .020], [.38, .75, .020], [.46, .38, .017], [.62, .60, .015], [.66, .25, .013], [.74, .90, .014], [.82, .50, .012], [.24, 1.5, .018], [.42, 1.4, .016], [.55, 1.0, .013], [.36, .15, .013], [.52, .12, .012], [.88, .22, .010], [.70, 1.35, .012], [.88, 1.0, .010]] as [number, number, number][]) spike(b, surf(u, s * a), [s * Math.sin(a) * .7, Math.cos(a) * .7 + .1, .75], l, l * .23, CR.spine, q, { part: WPART.tail }, WPART.tail); for (let i = 0; i < 5; i++) spike(b, [s * (.040 + i * .005), .040 + .003 * (i % 2), .350 + i * .012], [s * (i % 2 ? .9 : .2), .8, .5], .013, .0030, CR.spine, q) } },
}
const spinyPaint = finCrab(`
  if(eyePaint(p,k,vec3(.010,.008,.012),vec3(.08,.05,.06))) return; vec3 gn=srgb(0x1A7A5E), tq=srgb(0x2FA79C), blk=srgb(0x060C14), wh=srgb(0xEDEBDA), bl=srgb(0x1A3F92), pk=srgb(0xE07E98); float g=gran(P,170.); vec3 c;
  if(isHair){ k.col=mix(srgb(0x7A5A34),srgb(0xD8B888),t); k.rough=.8; k.trans=.3; return; }
  if(isSpine){ c=mix(blk,wh,smoothstep(.25,.6,t)); c=mix(c,srgb(0xE09A50),smoothstep(.75,1.,t)*.6); k.col=c; k.rough=.24; return; }
  if(p.part==13&&seg<.5){ float s=p.a, a=p.b; vec2 q=vec2(s*6.,a*7.)+vec2(fbm(P*14.,4),fbm(P*14.+7.,4))*1.7; q=mix(vec2(P.x*30.,P.y*26.+2.),q,smoothstep(.03,.10,s)); float m=sin(q.x*3.+sin(q.y*2.2)*1.6)*sin(q.y*3.1+1.); float wd=.07+.05*n1; float ln=smoothstep(wd+.05,wd-.03,abs(m)); c=mix(gn,tq,smoothstep(.1,.7,m+n1)); c=mix(c,blk,smoothstep(.1,-.2,m)*.95); c=mix(c,wh,ln*.90); c=mix(c,bl,smoothstep(.50,.62,a)*.55); vec2 b1=beads(P,110.,.55), b2=beads(P,210.,.5); k.h+=.0016*b1.x+.0007*b2.x; c=mix(c,mix(wh,srgb(0xD8A050),.4),b1.x*.35); k.ao*=mix(.8,1.,b1.x);
    float gr=exp(-pow((s-.50-.17*cos(a*2.83))/.013,2.))*smoothstep(.62,.5,a); c*=1.-.45*gr; k.h-=.0016*gr; k.ao*=1.-.45*gr; float hem=smoothstep(.60,.655,a); c=mix(c,srgb(0xC8C0A0),hem*.7); k.ao*=1.-.5*exp(-pow((a-.645)/.012,2.)); }
  else if(p.part==13&&seg>19.){ float wv=.03*fbm(P*30.,3); float a=p.a+wv; float e=smoothstep(.64,.69,a)*(1.-smoothstep(.80,.86,a)); c=mix(gn*.75,tq,.3+n1*1.4); c=mix(c,blk,smoothstep(.55,.62,a)*(1.-smoothstep(.90,.96,a))); c=mix(c,wh,e); vec2 b1=beads(P,95.,.5); c=mix(c,wh,b1.x*.75*smoothstep(.6,.4,a)*smoothstep(.2,.34,p.a)); float pl=smoothstep(.76,.86,p.b); c=mix(c,mix(blk,wh,smoothstep(.35,.65,fract(p.a*2.4+.2+n1*.3))),pl*.85); k.ao*=mix(.30,1.,smoothstep(.0,.20,p.a)); float gv=exp(-pow((p.a-.34)/.05,2.)); c*=1.-.3*gv; k.h-=.0008*gv; }
  else if(isLeg){ float st=smoothstep(.055,.015,abs(abs(an-.5)-.25)-.030+.03*limbN(t+seg,an,8.,1.,3.)); c=mix(bl*.6,blk,.45+n1); c=mix(c,wh,st*.92); c=mix(c,srgb(0xD8923A),smoothstep(.90,.98,pd.y)*step(pd.x,3.5)*.6+smoothstep(.07,.0,pd.y)*step(.5,pd.x)*.6); c=mix(c,srgb(0xC8784A),smoothstep(.2,.8,pd.y)*step(3.5,pd.x)*.8); k.ao*=1.-.6*jt; }
  else if(p.part==12){ c=mix(srgb(0xE8D8D0),pk,smoothstep(.10,.02,t)); float an_=sin(t*560.)*fineF(vec3(t*89.)); c*=.92+.08*an_; c=mix(c,srgb(0xB89A90),smoothstep(.15,.7,t)*.4); vec2 th=fract(vec2(t*110.,an*6.+floor(t*110.)*.5))-.5; float tn=smoothstep(.22,.05,length(th))*smoothstep(.5,.2,t); k.h+=.0012*tn; c=mix(c,srgb(0xF6EEE4),tn*.5); k.col=c; k.rough=.40; return; }
  else if(p.part==14){ float ry=finRays(p.a,p.b,18.,.5).x; c=mix(tq,gn,.4+n1); c=mix(c,blk,band(p.b,.40,.10,.04)); c=mix(c,wh,band(p.b,.52,.03,.02)); c=mix(c,srgb(0xC87038),smoothstep(.62,.95,p.b)*.8); c*=.8+.25*ry; k.h+=.0008*ry; }
  else if(p.part==15){ c=mix(bl,wh,smoothstep(.75,.95,p.b)); } else if(p.part==13){ c=mix(srgb(0xCFC6A4),bl,.25+n1*.6); float sg=smoothstep(.75,1.,abs(fract(t*6.)-.5)*2.); c*=1.-.25*sg; }
  else { c=mix(pk,srgb(0xD85A7C),n1+.4); vec2 b1=beads(P,150.,.5); c=mix(c,wh,b1.x*.35); k.h+=.0010*b1.x; if(p.uv.y>.13) c=mix(pk,bl,.5); k.ao*=mix(.5,1.,smoothstep(.0,.15,fract(t*2.999))); }
  c*=.90+.12*g; k.col=c; k.rough=.22+.10*n2; k.irid=.08;`)

// ------------------------------------------------------------------ cleaner shrimp
STAND.cleanershrimp = .150
const cleaner: DecaSpec = {
  car: [.30, .02], top: [[0, .026], [.1, .046], [.4, .070], [.8, .078], [1, .074]], side: [[0, .018], [.1, .030], [.4, .046], [.8, .050], [1, .046]], bot: [[0, .016], [.1, .030], [.4, .050], [1, .052]],
  seg: { n: 6, z1: -.36, h: [[0, .072], [.3, .074], [.7, .046], [1, .026]], w: [[0, .046], [.4, .044], [1, .022]], pleura: .034, step: .050 }, hump: .052, rostrum: { len: .095, r: .0075, up: .22 }, groove: .5,
  legs: walk(.028, -.042, [.190, .150, .105, .062, .022], [26, 48, 74, 100, 122], .012, .085, [.205, .215, .215, .210, .195], .150, [.95, 1.1, 1, 1, 1]), r: [[[0, .0078], [.17, .0060], [.4, .0056], [1, .0050]], [[0, .0052], [.2, .0050], [.24, .0038], [.6, .0034], [.66, .0036], [.75, .0024], [1, .0006]]], flat: 1, chelae: 2, legNa: 9,
  ant: [{ root: [.018, .010, .330], dir: [.52, .22, 1], len: 1.15, r0: .0025, r1: .0006, droop: [.25, -.10, -.55], base: .0075 }, { root: [.009, .026, .335], dir: [.22, .75, 1], len: .95, r0: .0022, r1: .0006, droop: [.25, .05, -.75], base: .0055 }, { root: [.012, .024, .335], dir: [.48, .55, 1], len: .90, r0: .0022, r1: .0006, droop: [.35, -.10, -.60] }], eye: { base: [.014, .028, .290], tip: [.027, .035, .306], rs: .0065, r: .0108 }, fan: { len: .135, w: .066 }, swim: .046,
  jaw: { root: [.014, -.036, .245], mid: [.030, -.070, .310], tip: [.022, -.045, .400], r: .0060 }, scale: { root: [.022, .010, .300], dir: [.36, .06, 1], len: .078, w: .030 },
  extra: (b, q) => { if (!q.near) return; for (let i = 0; i < 6; i++) spike(b, [0, .031 + i * .0052, .306 + i * .0135], [0, 1, .55], .009, .0020, CR.spine, q); for (let i = 0; i < 3; i++) spike(b, [0, .026 + i * .0050, .322 + i * .014], [0, -1, .6], .007, .0017, CR.spine, q) },
}
const cleanerPaint = finCrab(`
  if(eyePaint(p,k,vec3(.012,.018,.014),vec3(.10,.14,.10))) return; vec3 yl=srgb(0xDE8E2E), red=srgb(0xC21224), wh=srgb(0xFBF7EA); vec3 c=mix(yl,srgb(0xF2D49A),smoothstep(-.15,.35,n1)); k.trans=.45; vec2 ch=beads(P,260.,.55); // tiny pigment cells
  if(isHair){ k.col=mix(red,wh,.6); k.trans=.5; return; } if(isSpine){ k.col=mix(red,wh,.15+.3*t); k.trans=.3; k.rough=.2; return; }
  if(p.part==13&&(seg<.5||seg>19.)){ float a=p.b*(seg>19.?1.18:1.8)+.02*n1; float ws=smoothstep(.092,.050,a), rs=smoothstep(.42,.33,a+.04*n2); c=mix(c,red,ch.x*.45*(1.-rs)*smoothstep(.95,.4,a)); c=mix(c,red*(.86+.3*ch.x),rs); c=mix(c,wh,ws); if(seg>19.){ k.ao*=mix(.45,1.,smoothstep(.0,.18,p.a)); float e=smoothstep(.86,.97,p.a); c=mix(c,red*.8,e*.35*(1.-ws)); k.h+=.0010*smoothstep(.36,.30,p.a); } else { float gr=exp(-pow((p.a-.50-.17*cos(p.b*2.83))/.014,2.))*smoothstep(.62,.5,p.b); c*=1.-.25*gr; k.h-=.0010*gr; float gut=smoothstep(.20,.05,length(vec2(p.a-.55,(p.b-.42)*1.6))); c=mix(c,srgb(0x9A5A2A),gut*.40); float gill=smoothstep(.2,.8,sin(p.a*120.))*smoothstep(.44,.52,p.b)*smoothstep(.66,.60,p.b)*smoothstep(.45,.6,p.a); c=mix(c,srgb(0xF0B070),gill*.5); }
    c=mix(c,srgb(0xF6E4C0),smoothstep(.7,1.,a)*.5); k.trans=mix(.42,.10,max(rs,ws)); }
  else if(p.part==13){ c=mix(srgb(0xF2DDB0),yl,.3+n1); }
  else if(p.part==12){ c=mix(wh,srgb(0xF4E4DC),.5*sin(t*300.)*fineF(vec3(t*48.))+.5); k.trans=.2; k.col=c; k.rough=.4; return; }
  else if(p.part==14){ float m=abs(p.a-.5); c=mix(red,wh,smoothstep(.10,.06,m)*step(p.b,.6)); vec2 q=vec2(p.b,p.a); c=mix(c,wh,smoothstep(.11,.08,length((q-vec2(.72,.30))*vec2(1.,.7)))+smoothstep(.11,.08,length((q-vec2(.72,.70))*vec2(1.,.7)))); k.h+=.0006*finRays(p.a,p.b,14.,.5).x; k.trans=.25; }
  else if(isLeg){ c=mix(yl,srgb(0xF6E0AC),.4+n1); c=mix(c,red,jt*.55+ch.x*.25); c=mix(c,wh,step(3.5,pd.x)*.6); k.trans=.45; k.ao*=1.-.3*jt; }
  else if(p.part==15){ c=mix(red,wh,.35); k.trans=.4; } else { c=mix(c,red,.35+.4*ch.x); if(seg>5.5&&seg<6.1&&p.uv.x<.31) c=mix(wh,c,.2); }
  k.col=c; k.rough=.20+.06*n2; k.irid=.06; k.h+=.0002*n2;`)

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
/** The striking arm: thigh along the head, wrist in front, a long hand folded back, and the club (heel of the finger) at its end with the finger laid along the hand. */
const club = (b: MeshBuilder, q: QF, s: number) => {
  const m = (v: V3): V3 => [v[0] * s, v[1], v[2]], sh = m([.030, -.006, .150]), el = m([.070, -.022, .268]), wr = m([.072, -.034, .306]), hd = m([.050, -.106, .262]), rig = (): Partial<Vert> => ({ pivot: sh, s })
  const U: V3 = [0, .35, 1], d = v3.norm(v3.sub(hd, wr)), F = v3.norm(v3.sub(U, v3.mul(d, v3.dot(U, d))))
  tube(b, { path: t => v3.mad(v3.mix(sh, el, t), [0, 1, 0], .010 * Math.sin(t * PI)), rad: t => { const k = lerp(.012, .0225, smooth(0, .55, t)) * (1 - .22 * smooth(.75, 1, t)); return [k * .74, k * 1.12] }, nt: q(22, 3), na: q(20, 5), rect: CR.merus, part: WPART.claw, cap: [.08, .08], seg: 1, vert: rig, tb: rims, ex: .9 })
  tube(b, { path: t => bez(v3.mad(el, v3.norm(v3.sub(wr, el)), -.010), v3.mad(v3.mix(el, wr, .6), [0, 1, 0], .008), v3.mad(wr, d, .010), t), rad: t => { const k = .0168 * (.72 + .34 * Math.sin(t * PI)); return [k * .92, k * 1.05] }, up: U, nt: q(14, 3), na: q(18, 5), rect: CR.carpus, part: WPART.claw, cap: [.2, .14], seg: 2, vert: rig })
  tube(b, { path: t => v3.mad(v3.mix(wr, hd, t), F, .006 * Math.sin(t * PI)), rad: t => { const k = lerp(.0125, .0105, t) * lerp(.72, 1, smooth(0, .16, t)); return [k * .92, k * 1.15] }, up: U, nt: q(24, 4), na: q(18, 5), rect: [.5, .255, .74, .395], part: WPART.claw, cap: [.05, .10], seg: 3, vert: rig, tb: rims })
  const hp = v3.mad(hd, F, .004), ax = v3.cross(d, F), end = v3.mad(v3.mad(wr, F, .020), d, .022), start = v3.mad(v3.mad(hd, d, .012), F, .008), frig = (): Partial<Vert> => ({ pivot: sh, s, morph: hp, axis: ax }), H = curve([[0, .55], [.08, .96], [.20, 1.12], [.32, .92], [.44, .46], [.7, .26], [1, .05]])
  tube(b, { path: t => bez(start, v3.mad(v3.mix(start, end, .42), F, .012), end, t), rad: t => { const k = .0168 * H(t); return [k, k * 1.02] }, up: U, nt: q(34, 5), na: q(22, 5), rect: CR.dactyl, part: WPART.finger, cap: [.12, .02], seg: 4, vert: frig, tb: u => u })
}
const mantisShrimp = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), H = curve([[0, .030], [.08, .048], [.20, .056], [.34, .050], [.42, .054], [.60, .064], [.85, .066], [1, .056]]), Wd = curve([[0, .026], [.08, .046], [.20, .054], [.34, .046], [.42, .052], [.60, .070], [.85, .076], [1, .062]]), Z = (t: number) => lerp(.33, -.36, t), arch = (t: number) => .058 * smooth(.45, .0, t) ** 1.4
  tube(b, { path: t => [0, arch(t) - .012, Z(t)], rad: t => [Wd(t) * .74, H(t) * .62], nt: q(36, 7), na: q(20, 6), rect: CR.under, part: WPART.tail, cap: [.05, .04], seg: 7 })
  const plates: [number, number, number][] = [[.035, .235, .50], [.225, .30, .60], [.29, .365, .64], [.355, .43, .68]]; for (let i = 0; i < 7; i++) plates.push([.42 + i * .083, .42 + (i + 1) * .083 + .010, .74])
  plates.forEach(([a0, a1, A0], j) => { const A = A0 * PI, cell: Rect = j === 0 ? [.005, .505, .495, .995] : [lerp(CR.abd[0], CR.abd[2], (j - 1) / 10) + .001, CR.abd[1], lerp(CR.abd[0], CR.abd[2], j / 10) - .001, CR.abd[3]]
    b.grid(q(j ? 13 : 32, 3), q(50, 9), (u, v) => { const a = (v - .5) * 2 * A, ea = Math.abs(a) / A, t = lerp(a0 + (j ? 0 : .055 * ea ** 2), a1 - (j ? .010 * ea ** 6 : .018 * Math.max(0, 1 - ea * 1.8)), u), ov = (1 + .055 * smooth(.25, .90, u) - .06 * smooth(.94, 1, u) - (j ? .05 * smooth(.16, 0, u) : 0) - .018 * Math.exp(-(((u - .26) / .05) ** 2)) * (j ? 1 : 0)) * (j ? 1 : .80 + .20 * smooth(0, .30, u)), low = smooth(.55 * A, A, Math.abs(a)), ridge = j > 3 ? .0014 * Math.pow(Math.abs(Math.cos(a * 4)), 10) : 0, gut = j ? 0 : -.0030 * Math.exp(-(((ea - .34) / .035) ** 2)); return { p: [Math.sin(a) * (Wd(t) * ov + ridge + gut) * (1 + .10 * low), arch(t) + Math.cos(a) * (H(t) * ov + ridge + gut) - low * .010, Z(t)], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, Math.abs(a) / A, 20 + j, a < 0 ? -1 : 1] } }, { flip: true }) })
  tube(b, { path: t => [0, arch(.03) + .036 - .012 * t * t, lerp(.292, .345, t)], rad: t => [lerp(.030, .012, t), .0055], nt: q(12, 3), na: q(16, 5), rect: CR.base, part: WPART.tail, cap: [.1, .3], seg: 41 }) // the little brow plate
  const fy = -.002, fz = -.355
  const plate = (ang: number, off: number, w: number, len: number, y: number, tag: number) => { const root: V3 = [off, fy + y, fz], d: V3 = [Math.sin(ang), -.10, -Math.cos(ang)], bk: V3 = [Math.cos(ang), 0, Math.sin(ang)], P = (t: number, r: number): V3 => { const wd = w * (.55 + .6 * smooth(0, .5, r)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .55) / .455, 2.4))); return v3.add(v3.add(v3.mad(root, d, r * len), v3.mul(bk, (t - .5) * wd)), [0, .016 * Math.sin(t * PI) * (tag ? .5 : 1) - .01 * r * r + (tag ? 0 : .0035 * Math.abs(Math.sin(t * PI * 5))), 0]) }
    finSheet(b, { part: WPART.fan, rect: CR.fan, nt: q(22, 4), nr: q(26, 5), pivot: root, axis: [0, 1, 0], P, thick: (_, r) => .0070 * (1 - .8 * r), xchan: () => tag })
    if (q.hero && tag) for (let i = 0; i < 60; i++) { const e = (i + .5) / 60, r = .98 - .36 * Math.pow(Math.abs(e - .5) * 2, 4); bristle(b, P(lerp(.03, .97, e), r), v3.norm(v3.add(d, v3.mul(bk, (e - .5) * 1.4))), len * .16, len * .0040, CR.hair, { part: WPART.fan, flex: 1, pivot: root, axis: [0, 1, 0], x: tag }, [0, 0, 0]) }
    if (q.near && !tag) for (const e of [.12, .3, .7, .88]) spike(b, P(e, .93), v3.add(d, v3.mul(bk, (e - .5) * .8)), .018, .0036, CR.spine, q, { part: WPART.fan, pivot: root, axis: [0, 1, 0], flex: .9, x: tag }, WPART.fan) }
  plate(0, 0, .112, .115, .006, 0); for (const s of [1, -1]) { plate(s * .52, s * .040, .058, .115, -.004, 1); plate(s * .86, s * .050, .066, .125, -.012, 2) }
  const R: [Pts, Pts] = [[[0, .0092], [.17, .0086], [.5, .0092], [1, .0080]], [[0, .0080], [.2, .0080], [.24, .0068], [.55, .0074], [.66, .0066], [.76, .0044], [1, .0010]]]
  for (const s of [1, -1]) {
    ;[[.075, 62], [.040, 88], [.005, 114]].forEach(([z, a], i) => { const A = a * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .034, -.030, z]; leg(b, { hip: h, knee: [h[0] + dx * .058, .004, z + dz * .058], foot: [h[0] + dx * .125, -.092, z + dz * .125], phase: (i * .33 + (s > 0 ? 0 : .5)) % 1, r: R, flat: 1.2, bow: .05, q, rect: [CR.legU, CR.legL], na: 12, nt: 26, up: [0, 1, 0], setae: { n: 70, len: .011, r: .00045, rect: CR.hair, rows: [.25, .75], from: 1.30 } }) })
    club(b, q, s)
    if (q.near) for (let i = 0; i < 3; i++) tube(b, { path: t => bez([s * .014, .004 - i * .012, .205 - i * .024], [s * (.040 + .006 * i), -.030 - .004 * i, .235 - i * .03], [s * .014, -.050 - i * .006, .270 - i * .035], t), rad: t => { const r = .0042 * lerp(1, .7, t) * (1 + 1.1 * smooth(.78, .92, t)); return [r, r * 1.25] }, nt: q(18, 4), na: q(10, 4), rect: CR.mouth, part: PART.body, cap: [.1, .10], seg: 6 })
    // eyes: two turrets that scan on their own
    const base: V3 = [s * .014, .080, .322], tip: V3 = [s * .040, .104, .352]; stalkEye(b, base, tip, .0090, .0175, CR.stalk, CR.eye, q, .98, WPART.antenna, { pivot: base, axis: [0, 1, 0], flex: .55, x: .05, part: WPART.antenna })
    for (const [dx, dy, l] of [[.55, .10, .23], [.35, .55, .20], [.75, .35, .17]]) antenna(b, { root: [s * .016, .058, .346], dir: [s * dx, dy, 1], len: l, r0: .0017, r1: .0005, droop: [.1 * s, -.1, 0], rect: CR.ant, nt: q(24, 4), na: q(7, 3) })
    if (q.near) for (let i = 0; i < 3; i++) tube(b, { path: t => v3.mix([s * .012, .062, .314 + i * .010], [s * (.0145 + i * .0008), .060, .327 + i * .011], t), rad: t => { const r = .0052 - i * .0008; return [r * (.8 + .25 * t), r] }, nt: q(7, 3), na: q(12, 4), rect: CR.base, part: PART.body, cap: [.15, .15], seg: 6, tr: [i / 3, (i + 1) / 3] })
    { const root: V3 = [s * .030, .050, .304], f = [s, .05, .75] as V3; const d = v3.norm(f), bk = v3.norm([-.6 * s, .25, 1] as V3), P = (t: number, r: number): V3 => v3.add(v3.add(v3.mad(root, d, r * .096), v3.mul(bk, (t - .5) * .052 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .4) / .605, 2))) * (.45 + .65 * smooth(0, .4, r)))), [0, .004 * Math.sin(t * PI) - .010 * r * r, 0]), rg = { part: WPART.antenna, pivot: root, axis: [0, 1, 0] as V3 }
      finSheet(b, { ...rg, rect: [.75, .255, .99, .395], nt: q(18, 4), nr: q(20, 5), P, thick: (_, r) => .0026 * (1 - .8 * r) })
      if (q.hero) for (let i = 0; i < 56; i++) { const e = (i + .5) / 56, a = lerp(-1, 1, e), r = 1 - .52 * a * a * a * a - .02, t = .5 + a * .49; bristle(b, P(t, r), v3.norm(v3.add(v3.mul(d, 1.1 - Math.abs(a) * .5), v3.mul(bk, a * 1.1))), .013, .00042, CR.hair, { ...rg, flex: r }, [0, 0, 0]) } }
    for (let j = 0; j < 5; j++) { const t = .48 + j * .083, root: V3 = [s * Wd(t) * .52, -H(t) * .45, Z(t)]; finSheet(b, { part: WPART.paddle, rect: CR.mouth, nt: q(9, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .050 * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(r - .45) / .56, 2.6))) + s * .006, root[1] - r * .044, root[2] - r * .014], thick: (_, r) => .0024 * (1 - r * .7) }) }
  }
  return b.build()
}
const mantisShrimpPaint = finCrab(`
  if(p.part==12&&p.uv.x>.75&&p.uv.x<.875&&p.uv.y<.125){ vec2 q=vec2(p.a,p.b); float r=length(q); float mid=smoothstep(.15,.11,abs(q.y)); vec2 h=q*36.; h.x+=.5*mod(floor(h.y),2.); float fac=mix(.6,smoothstep(.55,.25,length(fract(h)-.5)),smoothstep(.9,.35,length(fwidth(q*36.)))); vec3 c=mix(srgb(0x5A5468),srgb(0xA79AA4),fac*.8); c=mix(c,srgb(0x4E8C88),smoothstep(.45,.95,r)*.6); c=mix(c,mix(srgb(0x2E7E78),srgb(0xC8BC78),smoothstep(-.3,.3,sin(q.y*140.))),mid*.8);
    float ps=smoothstep(.12,.05,length((q-vec2(.10,.40))*vec2(1.,.8)))+smoothstep(.10,.04,length(q-vec2(.10,.0)))+smoothstep(.12,.05,length((q-vec2(.10,-.40))*vec2(1.,.8))); c=mix(c,vec3(.006),sat(ps)*.92); c*=mix(1.,.35,smoothstep(.82,1.,r)); k.col=c; k.rough=.06; k.irid=.45; k.h=.00005*fac; return; }
  vec3 gn=srgb(0x14663A), ol=srgb(0x5A7426), bl=srgb(0x174FB0), tq=srgb(0x1AA49C), rd=srgb(0xC8230F), or_=srgb(0xE8661A), wh=srgb(0xF4E6CC), nv=srgb(0x0A1236); float g=gran(P,260.); float pt_=pits(P,240.,.5); vec3 c;
  if(isHair){ c=mix(rd,srgb(0xF08A60),t); k.col=c; k.rough=.7; k.trans=.35; return; } if(isSpine){ k.col=mix(gn,wh,smoothstep(.2,.8,t)); k.rough=.2; return; }
  if(p.part==13&&seg>19.5&&seg<20.5){ c=mix(ol,gn,smoothstep(-.12,.2,n1)); c=mix(c,srgb(0x9A6232),smoothstep(.30,.7,p.b)*.55); vec3 wP=P+.004*vec3(n2,n1,n2); vec3 w=worley(vec3(P.z*46.,p.b*13.+n1*1.5,p.side*3.)+vec3(3.,0.,0.),.85); float side=smoothstep(.50,.66,p.b+.1*n1)*smoothstep(.97,.90,p.b); float rr=.27+.09*fract(w.z*9.); float leop=smoothstep(rr+.03,rr-.03,w.x+.05*n2)*side, rim=smoothstep(rr+.13,rr+.05,w.x+.05*n2)*side; c=mix(c,wh,rim*.80); c=mix(c,mix(nv,srgb(0x4A1A10),.35),leop); float gv=exp(-pow((p.b-.34)/.012,2.)); c*=1.-.45*gv; c=mix(c,tq,smoothstep(.16,.0,p.a)*.55); c=mix(c,rd,smoothstep(.95,.99,p.a)*.6); }
  else if(p.part==13&&seg>20.5&&seg<40.){ float j=seg-20.; c=mix(gn,ol,smoothstep(-.05,.28,n1+n2*.4)); c*=1.-.35*smoothstep(-.02,-.25,n1); c=mix(c,tq,smoothstep(.45,1.,p.b)*.40); float rim=smoothstep(.83,.90,p.a+.02*n2); c=mix(c,rd*.95,rim*.85); c=mix(c,bl,smoothstep(.72,.95,p.b)*(1.-rim)*.7); float rid=pow(abs(cos(p.b*9.3)),14.)*step(4.,j); c=mix(c,srgb(0x9AC04E),rid*.35); vec3 w=worley(P*90.,.9); c=mix(c,nv,smoothstep(.30,.2,w.x)*step(.72,w.z)*.55); float un=smoothstep(.27,.22,p.a); c=mix(c,mix(c,tq,.4),un*.5); k.ao*=mix(.30,1.,smoothstep(.0,.20,p.a)); }
  else if(p.part==13&&seg>40.){ c=mix(tq,gn,.4+n1); }
  else if(p.part==13){ c=mix(wh,or_,.40+n1*.7); c=mix(c,mix(ol,tq,.35+n1),smoothstep(.20,.29,P.z)*smoothstep(-.060,.010,P.y-.03)); c=mix(c,rd,smoothstep(.0,.25,n1+n2*.3)*.4); float sg=smoothstep(.75,1.,abs(fract((.33-P.z)*17.5)-.5)*2.); c*=1.-.3*sg; }
  else if(isLeg){ c=mix(or_,rd,.45+n1*1.4); c=mix(c,wh,smoothstep(.02,.20,limbN(t+seg,an,8.,1.4,2.))*.55); c=mix(c,bl,jt*.7); c=mix(c,wh,step(3.5,pd.x)*.25); k.ao*=1.-.5*jt; }
  else if(p.part==11){ float clb=smoothstep(.46,.34,t); c=mix(rd,or_,smoothstep(.40,.15,t)); c=mix(c,srgb(0xF2C8A0),clb*smoothstep(-.1,.9,p.n.z*.5-p.n.y*.6+n1)*.75); c=mix(c,srgb(0x8A1A10),exp(-pow((t-.46)/.05,2.))*.6); k.rough=.16; k.h-=.0004*pits(P,320.,.4)*clb; }
  else if(isClaw){ c=mix(ol,gn,.5+n1); if(seg<1.5){ c=mix(c,srgb(0xB05A28),smoothstep(.2,.9,-p.n.y)*.6); float ms=smoothstep(.030,.022,length(vec2((t-.62)*.12,(an-.0)*.09))); c=mix(c,wh,ms); } if(seg>2.5){ c=mix(or_,rd,smoothstep(.1,.9,t)); c=mix(c,ol,.25); } else c=mix(c,rd,smoothstep(.75,1.,t)*.7); vec3 w=worley(P*75.,.9); c=mix(c,wh,smoothstep(.34,.22,w.x)*step(.62,w.z)*.65*step(seg,2.5)); k.ao*=mix(.45,1.,smoothstep(.0,.10,t)*smoothstep(1.,.93,t)); }
  else if(p.part==14){ float ry=finRays(p.a,p.b,16.,.6).x; c=mix(gn,bl,smoothstep(.1,.4,p.b)); c=mix(c,rd,band(p.b,.66,.13,.05)); c=mix(c,wh,smoothstep(.84,.90,p.b)*.8); c=mix(c,mix(bl,nv,.4),smoothstep(.30,.10,abs(p.a-.5))*smoothstep(.55,.3,p.b)*.6); k.h+=.0007*ry; c*=.82+.25*ry; }
  else if(p.part==15){ c=mix(rd,or_,.5+n1); c=mix(c,wh,smoothstep(.75,.98,p.b)*.6); }
  else if(p.part==12){ if(p.uv.x>.74&&p.uv.y>.25){ float ry=finRays(p.a,p.b,18.,.6).x; c=mix(or_,rd,smoothstep(.0,.6,p.b)); c=mix(c,wh,exp(-pow((p.a-.5)/.07,2.))*smoothstep(.8,.3,p.b)*.6); c=mix(c,nv,smoothstep(.76,.97,p.b+abs(p.a-.5)*.4)*.8); k.h+=.0006*ry; k.trans=.2; } else if(p.uv.y>.06) c=mix(tq,bl,smoothstep(.1,.9,t)); else { c=mix(rd,or_,.5+.3*sin(t*180.)*fineF(vec3(t*29.))); } }
  else { c=mix(tq,bl,smoothstep(.2,.8,t)); c=mix(c,wh,smoothstep(.85,1.,t)*.5); if(seg>5.5&&seg<7.) c=mix(or_,wh,smoothstep(.7,1.,t)*.8); }
  c*=.92+.12*g; c*=1.-.25*pt_; k.h+=.0001*g-.0004*pt_; k.col=c; k.rough=min(k.rough,.18+.08*n2); k.irid=.20; k.metal=.04;`)

// ================================================================== giant isopod
STAND.isopod = .118
const isopod = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), Wd = curve([[0, .085], [.06, .135], [.2, .195], [.42, .222], [.62, .215], [.78, .175], [.9, .140], [1, .110]]), H = curve([[0, .050], [.06, .076], [.2, .108], [.42, .122], [.62, .112], [.78, .086], [.9, .062], [1, .040]]), Z = (t: number) => .44 - .80 * t
  // tergites: head shield, seven wide rings with side plates that sweep back to a corner, then the short tail rings
  const cuts = [0, .115, .215, .310, .405, .498, .590, .680, .765, .805, .845, .885, .925], n = cuts.length - 1
  for (let j = 0; j < n; j++) { const a0 = cuts[j], a1 = cuts[j + 1], w1 = a1 - a0, cell: Rect = [lerp(CR.top[0], CR.under[2], j / n) + .001, .505, lerp(CR.top[0], CR.under[2], (j + 1) / n) - .001, .995]
    b.grid(q(20, 3), q(84, 12), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), skirt = j ? smooth(.70, .80, ax) : 0, t0 = lerp(a0 - (j ? .012 : 0), a1 + .018, u), t = t0 + skirt * (j > 7 ? .1 : .42) * w1 * (1 - u) + (j ? .30 * w1 * smooth(.80, 1, ax) * u : 0), hd = j === 0 ? Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / .55)) ** 2.4)) * .97 + .03 : 1, lip = 1 + .042 * smooth(.45, .93, u) - .05 * smooth(.95, 1, u) - (j ? .05 * smooth(.14, 0, u) : 0), seam = -.010 * Math.exp(-(((ax - .765) / .018) ** 2)) * (j ? 1 : 0), w = (Wd(t) + seam) * hd * lip * (j ? 1 : .86), th = x0 * PI * .5, sweep = (j > 7 ? .055 : j > 0 ? .030 : .02) * ax ** 3; return { p: [Math.sin(th) * w * (1 + .05 * skirt), H(t) * lip * Math.pow(Math.cos(th), .72) * hd - .036 * ax ** 4 + .012 + seam * .6, Z(t) - sweep * (.35 + .65 * u)], uv: ruv(cell, u, v), part: WPART.tail, pt: [u, ax, j, Math.sign(x0) || 1] } }, { flip: true }) }
  // pleotelson with its row of spines
  b.grid(q(30, 5), q(64, 10), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), z = -.292 - u * .135 * (1 - .16 * ax ** 2.4), sp = .014 * Math.pow(Math.max(0, Math.cos(x0 * PI * 5.5)), 4) * smooth(.88, 1, u), w = lerp(.142, .100, u ** 1.6); return { p: [Math.sin(x0 * PI / 2) * w, .058 * (1 - .82 * u ** 1.5) * Math.pow(Math.cos(x0 * PI / 2), .7) + .006 * Math.exp(-((x0 / .06) ** 2)) * (1 - u) + .004, z - sp], uv: ruv(CR.palm, u, v), part: WPART.tail, pt: [u, ax, 30, Math.sign(x0) || 1] } }, { flip: true })
  const core = (t: number) => { const k = 1 - .4 * smooth(.8, 1, t), lo = .040 * k, hi = Math.max(lo, H(t) * .84 * k); return [(hi - lo) / 2, (hi + lo) / 2] }
  tube(b, { path: t => [0, .006 + core(t)[0], lerp(.40, -.40, t)], rad: t => [Wd(t) * .80 * (1 - .3 * smooth(.9, 1, t)), core(t)[1]], nt: q(36, 6), na: q(26, 7), rect: CR.merus, part: WPART.tail, cap: [.14, .10], seg: 40, ex: .8 })
  const R: [Pts, Pts] = [[[0, .0160], [.17, .0165], [.6, .0172], [.9, .0150], [1, .0130]], [[0, .0140], [.2, .0140], [.24, .0118], [.55, .0112], [.66, .0090], [.80, .0062], [.92, .0036], [1, .0010]]]
  for (const s of [1, -1]) {
    for (let i = 0; i < 7; i++) { const z = .285 - i * .082, A = (48 + i * 14) * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .105, -.006, z], fr = .135 + .022 * Math.sin(i / 6 * PI) + .012 * i; leg(b, { hip: h, knee: [h[0] + dx * .075, -.022 + .006 * i / 6, z + dz * .075], foot: [h[0] + dx * fr, -.118, z + dz * fr], phase: (i * .19 + (s > 0 ? 0 : .5)) % 1, r: R, flat: 1.15, bow: .08, kink: .07, q, rect: [CR.legU, CR.legL], na: 11, nt: 26, up: [0, 1, 0], setae: { n: 34, len: .013, r: .0007, rect: CR.hair, rows: [.72, .80, .25] } }) }
    // the great triangular mirror eyes, set flush in the head shield
    { const c: V3 = [s * .066, .046, .418], nn = v3.norm([s * .62, .34, 1]), S = v3.norm(v3.cross([0, 1, 0], nn)), U = v3.cross(nn, S); b.grid(q(14, 3), q(30, 6), (r, a) => { const th = a * 2 * PI, tri = 1 - .16 * Math.cos(3 * th + (s > 0 ? .5 : PI - .5)), rr = Math.sin(r * PI * .52), px = Math.cos(th) * rr * .037 * tri, py = Math.sin(th) * rr * .021 * tri; return { p: v3.mad(v3.mad(v3.mad(c, S, px), U, py), nn, .013 * Math.cos(r * PI * .52) - .005), uv: ruv(CR.eye, .5 + Math.cos(th) * r * .49, .5 + Math.sin(th) * r * .49), part: PART.eye, pt: [Math.cos(th) * r, Math.sin(th) * r, 0, s] } }, { wrapV: true }) }
    antenna(b, { root: [s * .072, .002, .486], dir: [s * .72, -.12, .72], len: .40, r0: .0062, r1: .0009, droop: [s * .10, -.10, -.75], rect: CR.ant, nt: q(40, 6), na: q(9, 4) }); antenna(b, { root: [s * .034, .018, .474], dir: [s * .45, -.02, .9], len: .11, r0: .0040, r1: .0008, droop: [0, -.2, -.3], rect: CR.ant, nt: q(16, 4), na: q(8, 3) })
    if (q.near) { const J: [V3, V3, number, number][] = [[[s * .026, .006, .438], [s * .72, -.12, .72], .0118, .062], [[s * .016, .022, .446], [s * .45, -.02, .9], .0078, .034]]; for (const [r0, dd, r, L] of J) for (let i = 0; i < 4; i++) tube(b, { path: t => v3.mad(r0, v3.norm(dd), L * (i + t * 1.08) / 4), rad: t => { const w = r * lerp(1, .62, (i + t) / 4) * (lerp(.78, 1, smooth(0, .3, t)) + .09 * Math.exp(-(((t - .86) / .09) ** 2))); return [w, w] }, nt: q(8, 3), na: q(12, 5), rect: CR.base, part: PART.body, cap: [.12, .10], seg: 6, tr: [i / 4, (i + 1) / 4] }) }
    { const root: V3 = [s * .118, .004, -.325], d = v3.norm([s * .62, -.05, -1]), bk = v3.norm([1, 0, s * .62] as V3); for (const [l, w, o] of [[.110, .046, 0], [.092, .034, .5]]) finSheet(b, { part: WPART.fan, rect: CR.fan, nt: q(14, 4), nr: q(20, 5), pivot: root, axis: [0, 1, 0], P: (t, r) => v3.add(v3.mad(root, d, r * l), v3.add(v3.mul(bk, (t - .5) * w * (.5 + .8 * r) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, r - .6) / .405, 2.6))) + o * .02 * s), [0, -o * .010, 0])), thick: (_, r) => .0055 * (1 - .75 * r) }) }
    // jaws and the plates that cover them
    if (q.near) { for (const [k, z0, z1, w] of [[0, .345, .405, .021], [1, .400, .428, .017]] as [number, number, number, number][]) tube(b, { path: t => [s * .019, -.034 + .012 * k + .010 * t, lerp(z0, z1, t)], rad: t => [w * (.85 + .15 * Math.sin(t * PI)), .0062], up: [0, -1, .2], nt: q(9, 3), na: q(14, 5), rect: CR.mouth, part: PART.body, cap: [.16, .2], seg: 6, ex: .7, tr: [k / 2, (k + 1) / 2] })
      tube(b, { path: t => bez([s * .044, -.012, .392], [s * .046, -.030, .428], [s * .006, -.022, .442], t), rad: t => { const r = .013 * lerp(1, .5, t); return [r, r] }, nt: q(12, 4), na: q(12, 5), rect: CR.mouth, part: PART.body, cap: [.15, .2], seg: 6 }) }
    for (let j = 0; j < 5; j++) { const z = -.18 - j * .034, root: V3 = [s * .055, -.018, z]; finSheet(b, { part: WPART.paddle, rect: CR.dactyl, nt: q(10, 3), nr: q(10, 3), pivot: root, axis: [1, 0, 0], P: (u, r) => [root[0] + (u - .5) * .100 * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.abs(r - .42) / .59, 2.4))), root[1] - r * .020, z - r * .054], thick: (_, r) => .004 * (1 - r * .7) }) }
  }
  tube(b, { path: t => [0, lerp(.020, -.012, t), lerp(.436, .428, t)], rad: t => [.034 * (1 - .35 * t), .010], up: [0, 0, 1], nt: q(8, 3), na: q(16, 5), rect: CR.stalk, part: PART.body, cap: [.2, .25], seg: 0, ex: .8 })
  return b.build()
}
const isopodPaint = finCrab(`
  if(p.part==7){ vec2 q=vec2(p.a,p.b); float r=length(q); vec2 h=q*vec2(34.,27.); h.x+=.5*mod(floor(h.y),2.); float f=mix(.5,smoothstep(.55,.22,length(fract(h)-.5)),smoothstep(.9,.35,length(fwidth(q*34.)))); k.col=mix(vec3(.012,.018,.020),vec3(.34,.38,.32),f*.55); k.col=mix(k.col,vec3(.92,.93,.80),smoothstep(.75,.0,length(q-vec2(.05,.12)))*.40); k.metal=.70; k.irid=.35; k.rough=.09; k.emis=.09*(1.-r); k.h=.0003*f; k.col*=mix(1.,.18,smoothstep(.80,.98,r)); return; }
  vec3 li=srgb(0xBFA8B4), pk=srgb(0xD6B4A8), gy=srgb(0x7E7284), wh=srgb(0xEADCD2), rs=srgb(0x8E5648), am=srgb(0xC89A6A); vec3 c=mix(li,pk,smoothstep(-.2,.3,n1)); k.trans=.08;
  if(isHair){ k.col=mix(rs,am,t); k.rough=.8; return; }
  if(p.part==13&&seg<30.5){ float u=p.a, x=p.b; c=mix(c,gy,smoothstep(-.05,.35,fbm(P*11.+2.,5))*.55); c=mix(c,am,smoothstep(.05,.35,fbm(P*17.+8.,4))*.35); float edge=smoothstep(.86,.97,u); c=mix(c,mix(wh,am,.35),edge*.65); k.trans+=.25*edge; float first=step(seg,.5); c=mix(c,rs,smoothstep(.14,.0,u)*.55*(1.-first)); k.ao*=mix(.30,1.,smoothstep(.0,.18,u+first)); float su=exp(-pow((x-.765)/.010,2.))*(1.-first)*step(seg,28.); c*=1.-.35*su; k.h-=.0012*su; c=mix(c,rs,smoothstep(.88,1.,x)*.30);
    float pt_=pits(P+.002*n2,70.,.22), p2=pits(P,150.,.4); c*=1.-.22*pt_-.10*p2; k.h-=.0016*pt_+.0005*p2; float wr=fbm(P*vec3(18.,18.,60.),4); k.h+=.0009*wr; c*=1.+.20*wr; float scr=smoothstep(.03,.0,abs(fbm(P*vec3(40.,40.,9.)+5.,3)))*smoothstep(.0,.2,fbm(P*6.+1.,3)); c=mix(c,wh,scr*.35); k.h-=.0004*scr; vec2 bd=beads(P,70.,.10); c=mix(c,srgb(0xE8E0D0),bd.x*.5*smoothstep(.7,.9,x));
    if(seg<.5){ float br=exp(-pow((u-.42-.08*x)/.02,2.)); c*=1.-.30*br; k.h-=.0012*br; } if(seg>29.){ c=mix(c,gy,.20); float sc=exp(-pow(x/.05,2.)); c=mix(c,wh,sc*.4*(1.-u)); c=mix(c,rs,smoothstep(.85,1.,u)*.7); } }
  else if(p.part==13){ c=mix(wh,pk,.5+n1); float sg=abs(fract((.40-P.z)*12.2)-.5)*2.; c*=.62+.38*smoothstep(.0,.35,sg); k.h+=.0030*smoothstep(.0,.35,sg); c=mix(c,am,smoothstep(.0,.3,n1+n2)*.3); }
  else if(isLeg){ c=mix(wh,pk,.4+n1); c=mix(c,rs,jt*.5+smoothstep(.25,.9,pd.y)*step(3.5,pd.x)*.85); float pt_=pits(P,160.,.4); c*=1.-.3*pt_; k.h-=.0005*pt_; k.ao*=1.-.55*jt; k.trans=.15; }
  else if(p.part==12){ float an_=.5+.5*sin(t*240.)*fineF(vec3(t*38.)); c=mix(pk,rs,.25+.45*an_); k.h+=.0006*an_; } else if(p.part==14){ c=mix(li,wh,p.b*.6); float ry=finRays(p.a,p.b,10.,.6).x; c*=.85+.2*ry; float hr=smoothstep(.88,1.,p.b); c=mix(c,rs,hr*.7); k.h+=.0006*ry; } else if(p.part==15){ c=mix(wh,pk,.5+n1); float ve=smoothstep(.05,.0,abs(fbm(vec3(p.a*5.,p.b*3.,1.),3))); c=mix(c,rs,ve*.35); k.trans=.35; }
  else { c=mix(wh,pk,.45+n1); c=mix(c,rs,smoothstep(.70,1.,fract(t*(p.uv.x>.87?3.99:1.99)))*.35); k.ao*=mix(.6,1.,smoothstep(.0,.2,min(t,1.-t))); }
  k.col=c; k.rough=.30+.12*n2;`)

// ================================================================== horseshoe crab
STAND.horseshoe = .085
const horseshoe = (qq: number) => {
  const b = new MeshBuilder(), q = qf(qq), R = .285, zc = .165
  const rim = (phi: number): V3 => { const c = Math.cos(phi), s = Math.sin(phi), ap = Math.abs(phi > PI ? 2 * PI - phi : phi), horn = smooth(1.95, 2.25, ap), k = 1 - .60 * smooth(2.10, 2.75, ap); return [s * R * lerp(1, .96, horn) * (ap > 2.2 ? k : 1), -.045, zc + c * R * (c > 0 ? 1 : .82) * (ap > 2.2 ? lerp(1.35, .20, smooth(2.2, 2.7, ap)) : 1)] }
  const oph = (z: number) => .098 + .10 * Math.max(0, .16 - z)
  const rel = (x: number, z: number) => { const ax = Math.abs(x); return .013 * Math.exp(-((x / .010) ** 2)) * smooth(.38, .2, z) + .015 * Math.exp(-(((ax - oph(z)) / .0095) ** 2)) * smooth(.40, .28, z) * smooth(-.08, .02, z) - .014 * Math.exp(-(((ax - .055) / .026) ** 2)) * smooth(.20, .02, z) - .006 * smooth(oph(z) - .02, oph(z), ax) * smooth(.2, .1, ax) }
  const shell = (u: number, a: number, sd: number): V3 => { const [ox, , oz] = rim(a * 2 * PI), th = Math.pow(u, .95) * PI / 2, r = Math.sin(th), x = ox * r, z = lerp(zc - .02, oz, r), h = Math.pow(Math.cos(th), .82); return [x, -.045 + (sd > 0 ? .135 * h + rel(x, z) * smooth(0, .3, h) - .006 * smooth(.90, .96, u) * (1 - smooth(.97, 1, u)) : .058 * Math.pow(1 - r, .55) * smooth(1, .94, u) + .004 * Math.exp(-(((u - .90) / .02) ** 2))), z] }
  for (const sd of [1, -1]) b.grid(q(sd > 0 ? 58 : 34, 6), q(140, 18), (u, a) => { const p = shell(u, a, sd); return { p, uv: ruv(sd > 0 ? CR.top : CR.under, .5 + .495 * u * Math.sin(a * 2 * PI), .5 + .495 * u * Math.cos(a * 2 * PI)), part: PART.body, pt: [p[0], p[2], u, sd] } }, { wrapV: true, flip: sd < 0 })
  /** Finds the place on the dome above a point, and which way it faces. */
  const onDome = (x: number, z: number): [V3, V3] => { let bu = .5, ba = 0, bd = 1e9; for (let i = 0; i <= 40; i++) for (let j = 0; j < 160; j++) { const p = shell(i / 40, j / 160, 1), d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < bd) { bd = d; bu = i / 40; ba = j / 160 } } const p = shell(bu, ba, 1), e = .01, n = v3.norm(v3.cross(v3.sub(shell(bu, ba + e, 1), p), v3.sub(shell(bu + e, ba, 1), p))); return [p, n[1] < 0 ? v3.mul(n, -1) : n] }
  // hinged rear shield with movable spines, part of the bending tail
  const wAt = curve([[0, .150], [.22, .196], [.42, .180], [.7, .125], [.9, .078], [1, .050]])
  for (const sd of [1, -1]) b.grid(q(sd > 0 ? 40 : 18, 5), q(sd > 0 ? 64 : 40, 10), (u, v) => { const x0 = (v - .5) * 2, ax = Math.abs(x0), w = wAt(u) * (1 + .05 * Math.pow(Math.max(0, Math.cos(u * PI * 12)), 6) * smooth(.8, 1, ax)), y = Math.pow(Math.cos(x0 * PI / 2), .8), z = .105 - u * .285 - .035 * ax * ax * (1 - u), axR = Math.exp(-(((ax - .30) / .05) ** 2)); return { p: [Math.sin(x0 * PI / 2) * w, -.045 + (sd > 0 ? lerp(.082, .040, u) * y + .009 * Math.exp(-((x0 / .06) ** 2)) - .009 * axR * smooth(1, .7, u) + .006 * smooth(.92, .99, ax) * smooth(1, .995, ax) : .026 * y * (1 - u)), z], uv: ruv(sd > 0 ? CR.abd : CR.merus, u, v), part: WPART.tail, pt: [u, ax, sd > 0 ? 21 : 22, Math.sign(x0) || 1] } }, { flip: sd > 0 })
  tube(b, { path: t => [0, -.020 + .018 * t - .02 * t * t, -.165 - t * .335], rad: t => { const r = .0135 * lerp(1, .10, Math.pow(t, .8)); return [r, r * .85] }, up: [0, 1, 0], nt: q(46, 7), na: q(14, 5), rect: CR.palm, part: WPART.tail, cap: [.02, .01], seg: 23, disp: (t, a) => .0030 * Math.exp(-(((a - .25) / .05) ** 2)) * (1 - t) * (.7 + .5 * Math.abs(Math.sin(t * 40))) })
  // spines along the ridges
  if (q.near) { for (const z of [.300, .215, .125]) { const [p, n] = onDome(0, z); spike(b, p, v3.add(n, [0, 0, -.8]), .013, .0042, CR.spine, q) } for (const s of [1, -1]) for (const z of [.255, .115]) { const [p, n] = onDome(s * oph(z), z); spike(b, p, v3.add(n, [0, 0, -.9]), .014, .0044, CR.spine, q) } for (const u of [.16, .42, .70]) spike(b, [0, -.045 + lerp(.082, .040, u) + .009, .105 - u * .285], [0, 1, -.9], .012, .0040, CR.spine, q, { part: WPART.tail }, WPART.tail) }
  const Rr: [Pts, Pts] = [[[0, .0135], [.17, .0125], [.6, .0135], [1, .0110]], [[0, .0115], [.2, .0115], [.24, .0098], [.6, .0094], [.66, .0086], [.76, .0054], [1, .0012]]]
  for (const s of [1, -1]) { for (let i = 0; i < 5; i++) { const z = .245 - i * .046, A = (55 + i * 20) * rad, dx = Math.sin(A) * s, dz = Math.cos(A), h: V3 = [s * .022, -.012, z]; leg(b, { hip: h, knee: [h[0] + dx * .078, .000, z + dz * .078], foot: [h[0] + dx * .145, -.085, z + dz * .145], phase: (i * .2 + (s > 0 ? 0 : .5)) % 1, r: Rr, flat: 1.1, bow: .1, chela: true, q, rect: [CR.legU, CR.legL], na: 10, nt: 22, up: [0, 1, 0] }) }
    { const [p0, n0] = onDome(s * (oph(.165) + .013), .165), nn = v3.norm(v3.add(n0, [s * 1.1, 0, 0])), S = v3.norm(v3.cross([0, 1, 0], nn)), U = v3.cross(nn, S); b.grid(q(10, 3), q(24, 6), (r, a) => { const th = a * 2 * PI, rr = Math.sin(r * PI * .55); return { p: v3.mad(v3.mad(v3.mad(p0, S, Math.cos(th) * rr * .0175), U, Math.sin(th) * rr * .0085), nn, .0095 * Math.cos(r * PI * .55)), uv: ruv(CR.eye, .5 + Math.cos(th) * r * .49, .5 + Math.sin(th) * r * .49), part: PART.eye, pt: [Math.cos(th) * r, Math.sin(th) * r, 0, s] } }, { wrapV: true }) }
    for (let i = 0; i < 6; i++) { const u = .22 + i * .115, w = wAt(u); spike(b, [s * w * .97, -.040, .105 - u * .285 - .035 * (1 - u)], [s * .75, .05, -1], .044 - i * .003, .0050, CR.spine, q, { part: WPART.tail }, WPART.tail) }
    // book gills: overlapping leaves under the rear shield
    if (q.near) for (let i = 0; i < 5; i++) { const z = .055 - i * .034, w = .098 - i * .008; finSheet(b, { part: WPART.tail, rect: CR.dactyl, nt: q(12, 4), nr: q(9, 3), P: (t, r) => [s * (.004 + t * w), -.034 - .010 * r + .008 * t * t, z - r * .046 * Math.sqrt(Math.max(.05, 1 - Math.pow(Math.max(0, t - .3) / .71, 2.4)))], thick: () => .0022, xchan: () => 0 }) }
    if (q.near) { const h: V3 = [s * .012, -.012, .285]; leg(b, { hip: h, knee: [s * .026, -.020, .312], foot: [s * .020, -.050, .335], phase: 0, r: [[[0, .007], [1, .006]], [[0, .006], [.6, .005], [1, .001]]], flat: 1, q: qf(qq * .3), chela: true, rect: [CR.legU, CR.legL], na: 10, nt: 16, up: [0, 1, 0] }) } }
  return b.build()
}
const horseshoePaint = finCrab(`
  if(p.part==7){ vec2 h=vec2(p.a,p.b)*vec2(22.,14.); h.x+=.5*mod(floor(h.y),2.); float f=smoothstep(.52,.25,length(fract(h)-.5))*smoothstep(1.,.35,length(fwidth(h))); k.col=mix(vec3(.006,.005,.004),vec3(.075,.050,.026),f*.7); k.col*=mix(1.,.5,smoothstep(.8,1.,length(vec2(p.a,p.b)))); k.rough=.10; k.h=.0003*f; return; }
  vec3 ol=srgb(0x5A4A28), br=srgb(0x2C1C10), tn=srgb(0x8E7038), gn=srgb(0x48502C), wn=srgb(0x6A4020); float g=gran(P,190.); float big=fbm(P*6.+sd,5); vec3 c=mix(ol,wn,smoothstep(-.15,.25,big)); c=mix(c,br,smoothstep(.05,.32,fbm(P*9.+4.,5))*.55); float pt_=pits(P,130.,.35);
  if(isSpine){ k.col=mix(wn,br,t); k.rough=.25; return; }
  if(p.side>0.&&p.part==0&&seg<1.5){ float x=abs(p.a), z=p.b; float o=.098+.10*max(0.,.16-z); float lam=smoothstep(.04,.0,abs(fract(seg*9.+n1*.3)-.5)-.42)*0.; c=mix(c,tn,smoothstep(.70,.98,seg)*.45); c=mix(c,tn,exp(-pow(p.a/.007,2.))*smoothstep(.38,.3,z)*.55); c=mix(c,tn*1.05,exp(-pow((x-o)/.006,2.))*smoothstep(.40,.28,z)*.45); c=mix(c,br,exp(-pow((x-o+.022)/.012,2.))*.35); float ed=smoothstep(.955,.975,seg); c=mix(c,br*.8,ed*.6); k.ao*=1.-.35*exp(-pow((seg-.955)/.008,2.));
    float ve=smoothstep(.035,.0,abs(fbm(P*vec3(13.,13.,9.)+17.,4)))*smoothstep(-.05,.1,fbm(P*5.+3.,3)); c=mix(c,tn,ve*.22); k.h+=.0004*ve; float scr=smoothstep(.02,.0,abs(fbm(vec3(P.x*60.+P.z*20.,P.z*7.,2.),3)))*smoothstep(.05,.2,fbm(P*7.+9.,3)); c=mix(c,tn*1.2,scr*.35); c*=1.-.28*pt_; k.h-=.0008*pt_; c*=.92+.12*g; k.col=c; k.rough=.24+.14*n2; film(k,P*.75,p.n.y,.55);
    float clu=smoothstep(.14,.22,fbm(P*8.+21.,3)); vec3 bw=cell(P*62.,.9); float on=step(.35,bw.z)*clu, ba=smoothstep(.40,.26,bw.x)*on, ho=smoothstep(.15,.08,bw.x)*on; k.col=mix(k.col,srgb(0xA89C84)*(.75+.3*bw.z),ba*.9); k.col=mix(k.col,vec3(.02),ho); k.h+=.0045*smoothstep(.40,.16,bw.x)*on-.0040*ho; k.rough=mix(k.rough,.8,ba); return; }
  if(p.part==0&&seg<1.5){ c=mix(tn,wn,.45+n1*1.2); float rg=sin(length(vec2(p.a,p.b-.16))*150.+n1*6.); c*=.85+.10*rg; k.h+=.0004*rg; c=mix(c,br,smoothstep(.86,.90,seg)*.4); k.ao*=mix(.55,1.,smoothstep(.0,.75,seg)); k.col=c; k.rough=.35; return; }
  if(p.part==13){ if(seg>20.&&seg<21.5){ c=mix(c,tn,smoothstep(.86,1.,p.b)*.5); float ph=vec2(p.b-.32,0.).x; vec2 q=vec2((p.b-.30)*1.,(fract(p.a*6.)-.5)*.16); float pit_=smoothstep(.045,.020,length(q))*step(.1,p.a)*step(p.a,.85); c*=1.-.60*pit_; k.h-=.0040*pit_; k.ao*=1.-.5*pit_; c=mix(c,tn,exp(-pow(p.b/.05,2.))*.4); c*=1.-.25*pt_; k.h-=.0007*pt_; k.col=c; k.rough=.26+.12*n2; film(k,P*.75,p.n.y,.5); return; } else if(seg>22.5&&seg<24.){ c=mix(ol,br,.4+n1); k.h+=.0005*g; c=mix(c,tn,exp(-pow((an-.25)/.05,2.))*.4); } else if(seg>21.5&&seg<22.5){ c=mix(tn,br,.45+n1); } else { c=mix(srgb(0xB08A60),wn,.35+n1); float lv=sin(p.b*70.); c*=.85+.15*lv; k.h+=.0006*lv; c=mix(c,br,smoothstep(.85,1.,p.b)*.5); k.trans=.12; k.ao*=mix(.6,1.,p.b); } }
  else if(isLeg){ c=mix(wn,tn,.35+n1); c=mix(c,br*.7,jt*.6+step(3.5,pd.x)*.5); c*=.88+.15*g; k.ao*=1.-.5*jt; } else c=mix(tn,br,.4);
  k.col=c; k.rough=.28+.12*n2;`)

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
void paint(Pt p, inout Sk k){ vec3 P=p.p; float n1=fbm(P*6.+uSeed,4), n2=fbm(P*70.,3), n3=fbm(P*23.+5.,4); vec3 c=srgb(0xD97757); c*=.96+.10*n1+.05*n3; k.rough=.44+.10*n2+.10*n3; k.h=.0005*n2+.0009*n3;
  if(p.part==7){ k.col=vec3(.0040); float r=length((vec2(p.a,p.b)-vec2(.70,.74))*vec2(1.,1.)); k.rough=.07; k.h=0.; k.irid=.10; return; }
  // soft clay: a hint of its pixels stays pressed into the surface, corners are worn a little paler by all that burrowing
  vec2 e=min(vec2(p.a,p.b),1.-vec2(p.a,p.b)); float ed=1.-smoothstep(.0,.16,min(e.x,e.y)); c=mix(c,srgb(0xEFA584),ed*(.40+.6*n3)); 
  vec2 g=abs(fract(P.xy*11.+vec2(.5,.5))-.5); float ln=smoothstep(.462,.5,max(g.x,g.y))*(1.-ed); k.h-=.0008*ln; c*=1.-.045*ln; k.ao*=1.-.10*ln; float pz=smoothstep(.20,.09,length(fract(P*vec3(31.,29.,30.)+n1)-.5))*step(.93,fract(sin(dot(floor(P*vec3(31.,29.,30.)+n1),vec3(12.9,78.2,37.7)))*43758.5)); k.h-=.0010*pz; c*=1.-.12*pz;
  c=mix(c,srgb(0xEE9A78),smoothstep(.0,1.,p.n.y)*.25); c=mix(c,srgb(0xB85A3E),smoothstep(-.2,-1.,p.n.y)*.35); if(p.part==9) c=mix(c,srgb(0xB85A3E),smoothstep(-.24,-.305,P.y)*.35); k.col=c; k.trans=.20; k.emis=.10; }`
CRUSTACEANS.push(
  { id: 'mantisshrimp', name: 'Peacock mantis shrimp', latin: 'Odontodactylus scyllarus', size: .20, rig: 'walker', mesh: mantisShrimp, paint: mantisShrimpPaint, tex: [2, 2], look: { wave: W0(.070, .024, .004, .55), fins: [.02, .37, .55, .8], detail: [1, 1, 0, 1], sheen: .20 } },
  { id: 'isopod', name: 'Giant isopod', latin: 'Bathynomus giganteus', size: .42, rig: 'walker', mesh: isopod, paint: isopodPaint, tex: [2, 2], look: { wave: W0(.060, .018, .003, .30), fins: [-.02, .42, .4, .6], detail: [1, 1, 0, 1], sheen: .10, emis: .4 } },
  { id: 'horseshoe', name: 'Horseshoe crab', latin: 'Limulus polyphemus', size: .55, rig: 'walker', mesh: horseshoe, paint: horseshoePaint, tex: [1, 1], look: { wave: W0(.060, .018, .003, .1), fins: [.06, .22, .1, 0], detail: [1, 1, 0, 1], sheen: .08 } },
  { id: 'claude', name: 'Claude crab', latin: 'Claudius codex', size: .24, rig: 'walker', mesh: claudeCrab, paint: claudePaint, tex: [1, 1], look: { wave: W0(.10, .07, .016, .2), fins: [-9, 1, .9, 0], detail: [1, 1, 0, 1], sheen: .10, emis: .5 } },
)
