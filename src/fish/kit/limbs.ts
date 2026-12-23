import { MeshBuilder, PART, ruv, v3, type Rect, type V3, type Vert } from './builder'
import { WPART } from './rigs2'
import { curve, lerp, smooth, type Curve } from '../../core/math'

const PI = Math.PI
/** Scales a count with the detail level. `hero` is set for the one animal seen up close, which gets its bristles, teeth and thorns. */
export type QF = ((k: number, lo: number) => number) & { hero?: boolean; near?: boolean }
export const qf = (q: number): QF => { const s = Math.sqrt(q); return Object.assign((k: number, lo: number) => Math.max(lo, Math.round(k * s)), { hero: q > .9, near: q > .15 }) }
export type Pts = [number, number][]
export interface TubeOpts {
  path: (t: number) => V3
  rad: (t: number) => [number, number]            // half-width across (side), half-height (up)
  up?: V3 | ((t: number) => V3); nt: number; na: number; rect: Rect; part: number
  cap?: [number, number]                          // how much of each end is rounded off
  disp?: (t: number, a: number) => number         // relief along the normal, a in 0..1 (0 = side, .25 = up)
  ex?: number                                     // cross-section exponent, below 1 is boxier
  vert?: (t: number, a: number, p: V3) => Partial<Vert>
  seg?: number; tb?: (u: number) => number        // paint tag, spacing of rings
  ey?: number; tr?: [number, number]              // separate exponent for the height, range the length covers on the painted limb
  flip?: boolean                                  // inside-out, for hollow things
}
/** A lofted limb: any path, any cross-section, rounded ends, sculpted relief. */
export function tube(b: MeshBuilder, o: TubeOpts) {
  const e = 2e-3, cap = o.cap ?? [.06, .06], ex = o.ex ?? 1
  const frame = (t: number) => { const T = v3.norm(v3.sub(o.path(Math.min(1, t + e)), o.path(Math.max(0, t - e)))), up0 = typeof o.up === 'function' ? o.up(t) : o.up ?? [0, 1, 0] as V3; let U = v3.sub(up0, v3.mul(T, v3.dot(up0, T))); if (v3.len(U) < 1e-4) U = v3.sub([0, 0, 1], v3.mul(T, T[2])); U = v3.norm(U); return { T, U, S: v3.cross(T, U) } }
  const pt = (t: number, a: number): V3 => {
    const { U, S } = frame(t), [rx, ry] = o.rad(t), c0 = cap[0] > 0 && t < cap[0] ? Math.sqrt(Math.max(0, 1 - (1 - t / cap[0]) ** 2)) : cap[1] > 0 && t > 1 - cap[1] ? Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / cap[1]) ** 2)) : 1, th = a * PI * 2, cs = Math.cos(th), sn = Math.sin(th)
    const cx = Math.sign(cs) * Math.pow(Math.abs(cs), ex), sy = Math.sign(sn) * Math.pow(Math.abs(sn), o.ey ?? ex), p = v3.mad(v3.mad(o.path(t), S, cx * rx * c0), U, sy * ry * c0)
    if (!o.disp) return p; const n = v3.norm(v3.add(v3.mul(S, cs / Math.max(rx, 1e-5)), v3.mul(U, sn / Math.max(ry, 1e-5)))); return v3.mad(p, n, o.disp(t, a) * c0)
  }
  return b.grid(Math.max(2, o.nt), Math.max(3, o.na), (u, a) => { const t = o.tb ? o.tb(u) : u * u * (3 - 2 * u) * .35 + u * .65, p = pt(t, a % 1), T = o.tr ? lerp(o.tr[0], o.tr[1], t) : t; return { p, uv: ruv(o.rect, T, a), part: o.part, pt: [T, a, o.seg ?? 0, 1], ...(o.vert?.(t, a, p) ?? {}) } }, { flip: o.flip })
}
export const bez = (a: V3, b: V3, c: V3, t: number): V3 => v3.mix(v3.mix(a, b, t), v3.mix(b, c, t), t)

/** Rings crowd toward both ends, where the rims are. */
export const rims = (u: number) => lerp(u, .5 - .5 * Math.cos(u * PI), .72)
/** One hard ring of an armoured limb: narrow where it plugs into its neighbour, a flared lip where the next one plugs in. */
const lip = (u: number) => lerp(.64, 1, smooth(0, .15, u)) * (1 + .075 * Math.exp(-(((u - .925) / .05) ** 2)))

export interface Setae { n: number; len: number; r: number; rect: Rect; at?: (k: number, t: number) => number; rows?: number[]; from?: number }
export interface LegOpts {
  hip: V3; knee: V3; foot: V3; phase: number; r: [Pts, Pts]     // radius along the upper and lower segment
  flat?: number                                                // height / width of the section
  q: QF; rect: [Rect, Rect]; bow?: number; na?: number; nt?: number
  spines?: (seg: number, t: number, a: number) => number; up?: V3; soft?: boolean   // soft: one fleshy limb without joints
  kink?: number; blade?: number                                // how far the wrist stands off the straight line, how sharp the edges of the long joints are
  setae?: Setae                                                // bristles, drawn only close up
  chela?: boolean                                              // ends in a small pair of pincers
}
/** A walking leg in two solved segments, built from its real joints: hip ring and thigh above the knee; wrist, shin and claw below. */
export function leg(b: MeshBuilder, o: LegOpts) {
  const f = o.flat ?? 1.35, R = o.r.map(p => curve(p)), rig = (seg: number) => (): Partial<Vert> => ({ s: o.phase, x: seg, pivot: o.hip, axis: o.knee, morph: o.foot })
  const side = v3.norm(v3.cross(v3.sub(o.knee, o.hip), v3.sub(o.foot, o.knee))), up = o.up ?? v3.norm(v3.cross(side, v3.sub(o.foot, o.hip))), na = o.q(o.na ?? 14, 3), NT = o.nt ?? 26
  if (o.soft) { // one fleshy, water-filled limb, bent round where a knee would be: r[0] runs along all of it
    const L1 = v3.len(v3.sub(o.knee, o.hip)), L2 = v3.len(v3.sub(o.foot, o.knee)), tk = L1 / (L1 + L2), W = .30, r = R[0]
    const path = (t: number): V3 => { const lin = (x: number) => x < tk ? v3.mix(o.hip, o.knee, x / tk) : v3.mix(o.knee, o.foot, (x - tk) / (1 - tk)); const w = W * Math.sin(Math.max(0, Math.min(1, t)) * PI); return v3.mix(lin(t), v3.mix(lin(t - w), lin(t + w), .5), .62) }
    tube(b, { path, rad: t => { const k = r(t); return [k, k * f] }, up, nt: o.q(NT * (o.q.hero ? 1.35 : .95), 4), na, rect: o.rect[0], part: WPART.leg, seg: 0, cap: [o.q(26, 3) < 8 ? 0 : .04, .05], tb: u => u, disp: o.spines ? (t, a) => o.spines!(0, t, a) : undefined, vert: t => ({ ...rig(0)(), x: smooth(tk - .17, tk + .17, t) }) }); return
  }
  if (o.q(26, 3) < 8) { // hard limbs seen from afar
    const seg = (k: number, A: V3, B: V3, r: Curve, nt: number) => {
      const L = v3.len(v3.sub(B, A)), bow = (o.bow ?? .05) * L, js = k ? [.22, .66] : []
      tube(b, { path: t => v3.mad(v3.mix(A, B, t), up, Math.sin(t * PI) * bow * (k ? 1 : .5)), rad: t => { let q = r(t); for (const j of js) q *= 1 - .24 * Math.exp(-(((t - j) / .016) ** 2)); return [q, q * f] }, up, nt: o.q(nt, 2), na, rect: o.rect[k], part: WPART.leg, seg: k, cap: [0, .05], disp: o.spines ? (t, a) => o.spines!(k, t, a) : undefined, vert: rig(k) })
    }
    seg(0, o.hip, o.knee, R[0], NT * .7); seg(1, o.knee, o.foot, R[1], NT); return
  }
  const H = o.hip, K = o.knee, F = o.foot, L1 = v3.len(v3.sub(K, H)), L2 = v3.len(v3.sub(F, K)), d1 = v3.norm(v3.sub(K, H)), d2 = v3.norm(v3.sub(F, K)), w = v3.sub(K, H), N = v3.norm(v3.sub(w, v3.mul(d2, v3.dot(w, d2)))), kink = (o.kink ?? .055) * L2, bow = (o.bow ?? .05) * L1
  const C1 = v3.mad(v3.mix(K, F, .225), N, kink), C2 = v3.mad(v3.mix(K, F, .66), N, kink * 1.05), bl = o.blade ?? 1
  const pod = (k: number, t0: number, t1: number, path: (t: number) => V3, nt: number, claw = false) => {
    const r = R[k], P = (u: number): [number, number] => { const t = lerp(t0, t1, u), q = r(t) * (claw ? lerp(.80, 1, smooth(0, .1, u)) : lip(u)); return [q, q * f * (claw ? lerp(1, 1 / f, .5) : 1)] }
    tube(b, { path, rad: P, up, nt: o.q(nt, 3), na, rect: o.rect[k], part: WPART.leg, seg: k, cap: [.05, claw ? .03 : .045], ey: claw ? 1 : bl, tr: [t0, t1], tb: claw ? u => u : rims, disp: o.spines ? (u, a) => o.spines!(k, lerp(t0, t1, u), a) : undefined, vert: rig(k) })
    const h = o.setae; if (!h || !o.q.hero) return
    const e = 1e-3, n = Math.round(h.n * (k ? L2 : L1) * (t1 - t0) / (L1 + L2)) // rows of bristles along the edges
    for (const a0 of h.rows ?? [0, .5]) for (let i = 0; i < n; i++) {
      const u = (i + .3 + .4 * hash(i, a0 * 7 + t0 * 31 + k)) / n * .92 + .03, t = lerp(t0, t1, u), amt = k + t < (h.from ?? 0) ? 0 : h.at?.(k, t) ?? 1; if (amt <= .02) continue
      const T = v3.norm(v3.sub(path(Math.min(1, u + e)), path(Math.max(0, u - e)))), U = v3.norm(v3.sub(up, v3.mul(T, v3.dot(up, T)))), S = v3.cross(T, U), th = (a0 + (hash(i, a0 + 3) - .5) * .07) * 2 * PI, [rx, ry] = P(u), c = Math.cos(th), sn = Math.sin(th), n0 = v3.norm(v3.add(v3.mul(S, c / rx), v3.mul(U, sn / ry)))
      bristle(b, v3.mad(v3.mad(path(u), S, c * rx * .96), U, sn * ry * .96), v3.norm(v3.mad(n0, T, .55 + .5 * hash(i, 5))), h.len * amt * (.7 + .6 * hash(i, 9 + a0)), h.r, h.rect, { part: WPART.leg, ...rig(k)() })
    }
  }
  const up1 = v3.norm(v3.sub(up, v3.mul(d1, v3.dot(up, d1))))
  pod(0, 0, .17, t => v3.mix(H, v3.mix(H, K, .185), t), NT * .24)
  pod(0, .17, 1, t => v3.mad(v3.mix(v3.mix(H, K, .155), K, t), up1, Math.sin(t * PI) * bow), NT * .56)
  pod(1, 0, .22, t => bez(v3.mad(K, d1, -.02 * L1), v3.mad(v3.mix(K, C1, .5), N, kink * .45), v3.mad(C1, d2, .010 * L2), t), NT * .30)
  pod(1, .22, .66, t => v3.mad(v3.mix(v3.mad(C1, d2, -.018 * L2), v3.mad(C2, d2, .008 * L2), t), N, Math.sin(t * PI) * kink * .20), NT * .42)
  pod(1, .66, 1, t => bez(v3.mad(C2, d2, -.012 * L2), v3.mad(v3.mix(C2, F, .55), N, kink * .75), F, t), NT * .40, true)
  if (o.chela && o.q.near) { const S = v3.norm(v3.cross(d2, up)), r = R[1](.64), A = v3.mad(v3.mad(C2, d2, -.03 * L2), S, r * .45), B = v3.mad(v3.mix(C2, F, .80), S, r * .55); tube(b, { path: t => v3.mad(v3.mix(A, B, t), S, r * .8 * Math.sin(t * PI)), rad: t => { const q = r * lerp(.62, .10, Math.pow(t, 1.4)); return [q, q] }, up, nt: o.q(9, 3), na: o.q(8, 3), rect: o.rect[1], part: WPART.leg, seg: 1, cap: [.05, .05], tr: [.90, 1], vert: rig(1) }) }
}
/** Repeatable scatter. */
export const hash = (i: number, j: number) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x) }
/** One hair, nine triangles. Soft normals, so a fringe shades as a mass. */
export function bristle(b: MeshBuilder, p: V3, d: V3, len: number, r: number, rect: Rect, rig: Partial<Vert>, bend: V3 = [0, -.12, 0], tag = 51) {
  const S = v3.norm(v3.cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), U = v3.cross(d, S), base = b.count
  for (let i = 0; i < 3; i++) { const u = i / 2, k = r * (1 - u * .92), c = v3.add(v3.mad(p, d, u * len), v3.mul(bend, u * u * len)); for (let j = 0; j < 3; j++) { const a = j / 3 * 2 * PI, n = v3.add(v3.mul(S, Math.cos(a)), v3.mul(U, Math.sin(a))); b.push({ p: v3.mad(c, n, k), n: v3.norm(v3.mad(n, d, -.25)), uv: ruv(rect, .1 + .8 * u, .2 + .3 * j), pt: [u, j / 3, tag, 1], ...rig }) } }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const a = base + i * 3 + j, c = base + i * 3 + (j + 1) % 3; b.idx.push(a, c, a + 3); if (i === 0) b.idx.push(c, c + 3, a + 3) }
}

export interface AntennaOpts { root: V3; dir: V3; len: number; r0: number; r1: number; droop?: V3; rect: Rect; nt: number; na: number; ring?: number }
/** A long tapering feeler that sways from its root. */
export function antenna(b: MeshBuilder, o: AntennaOpts) {
  const d = v3.norm(o.dir), dr = o.droop ?? [0, 0, 0]
  tube(b, { path: t => v3.add(v3.mad(o.root, d, t * o.len), v3.mul(dr, t * t * o.len)), rad: t => { const r = lerp(o.r0, o.r1, Math.pow(t, .55)) * (1 + (o.ring ? .10 * Math.sin(t * o.ring) : 0)); return [r, r] }, nt: o.nt, na: o.na, rect: o.rect, part: WPART.antenna, cap: [.002, .004], tb: u => Math.pow(u, 1.25), vert: t => ({ flex: t, x: o.len, pivot: o.root, axis: d }) })
}
/** Eyes on stalks: the stalk swells into a collar, and the cornea (part eye) caps its end. */
export function stalkEye(b: MeshBuilder, base: V3, tip: V3, rs: number, r: number, stalk: Rect, eyeR: Rect, q: QF, squash = 1, part: number = PART.body, extra: Partial<Vert> = {}) {
  const d = v3.norm(v3.sub(tip, base)), L = v3.len(v3.sub(tip, base)); if (rs > 0) tube(b, { path: t => v3.mix(base, v3.mad(tip, d, r * .42), t), rad: t => { const z = t * (L + r * .42) - L, col = Math.sqrt(Math.max(0, 1 - (Math.min(0, z / r) ** 2) * .55)) * r * .985, k = z > -r * 1.15 ? Math.max(lerp(rs * .86, col, smooth(-r * 1.15, -r * .2, z)), 0) : rs * lerp(1, .86, smooth(0, .4, t)); return [k, k] }, up: [0, 0, 1], nt: q(16, 3), na: q(20, 4), rect: stalk, part, cap: [.01, .02], vert: () => extra })
  const up0: V3 = Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], S = v3.norm(v3.cross(up0, d)), U = v3.cross(d, S)
  b.grid(q(14, 3), q(26, 5), (u, a) => { const th = u * PI * .60, ph = a * 2 * PI, rr = Math.sin(th) * r * 1.03, h = Math.cos(th) * r * squash + r * .22; const p = v3.mad(v3.mad(v3.mad(tip, S, Math.cos(ph) * rr), U, Math.sin(ph) * rr), d, h); return { p, uv: ruv(eyeR, .5 + Math.cos(ph) * u * .49, .5 + Math.sin(ph) * u * .49), part: PART.eye, pt: [Math.cos(ph) * u, Math.sin(ph) * u, 0, 1], ...extra, ...(extra.part !== undefined ? { part: extra.part } : {}) } }, { wrapV: true })
}
