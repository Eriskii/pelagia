import { MeshBuilder, PART, ruv, v3, type Rect, type V3, type Vert } from './builder'
import { WPART } from './rigs2'
import { curve, lerp, smooth, type Curve } from '../../core/math'

const PI = Math.PI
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
  flip?: boolean                                  // inside-out, for hollow things
}
/** A lofted limb: any path, any cross-section, rounded ends, sculpted relief. */
export function tube(b: MeshBuilder, o: TubeOpts) {
  const e = 2e-3, cap = o.cap ?? [.06, .06], ex = o.ex ?? 1
  const frame = (t: number) => { const T = v3.norm(v3.sub(o.path(Math.min(1, t + e)), o.path(Math.max(0, t - e)))), up0 = typeof o.up === 'function' ? o.up(t) : o.up ?? [0, 1, 0] as V3; let U = v3.sub(up0, v3.mul(T, v3.dot(up0, T))); if (v3.len(U) < 1e-4) U = v3.sub([0, 0, 1], v3.mul(T, T[2])); U = v3.norm(U); return { T, U, S: v3.cross(T, U) } }
  const pt = (t: number, a: number): V3 => {
    const { U, S } = frame(t), [rx, ry] = o.rad(t), c0 = cap[0] > 0 && t < cap[0] ? Math.sqrt(Math.max(0, 1 - (1 - t / cap[0]) ** 2)) : cap[1] > 0 && t > 1 - cap[1] ? Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / cap[1]) ** 2)) : 1, th = a * PI * 2, cs = Math.cos(th), sn = Math.sin(th)
    const cx = Math.sign(cs) * Math.pow(Math.abs(cs), ex), sy = Math.sign(sn) * Math.pow(Math.abs(sn), ex), p = v3.mad(v3.mad(o.path(t), S, cx * rx * c0), U, sy * ry * c0)
    if (!o.disp) return p; const n = v3.norm(v3.add(v3.mul(S, cs / Math.max(rx, 1e-5)), v3.mul(U, sn / Math.max(ry, 1e-5)))); return v3.mad(p, n, o.disp(t, a) * c0)
  }
  return b.grid(Math.max(2, o.nt), Math.max(3, o.na), (u, a) => { const t = o.tb ? o.tb(u) : u * u * (3 - 2 * u) * .35 + u * .65, p = pt(t, a % 1); return { p, uv: ruv(o.rect, t, a), part: o.part, pt: [t, a, o.seg ?? 0, 1], ...(o.vert?.(t, a, p) ?? {}) } }, { flip: o.flip })
}
export const bez = (a: V3, b: V3, c: V3, t: number): V3 => v3.mix(v3.mix(a, b, t), v3.mix(b, c, t), t)

export interface LegOpts {
  hip: V3; knee: V3; foot: V3; phase: number; r: [Pts, Pts]     // radius along the upper and lower segment
  flat?: number                                                // height / width of the section
  q: (k: number, lo: number) => number; rect: [Rect, Rect]; bow?: number; joints?: number[]; na?: number; nt?: number; hair?: number
  spines?: (seg: number, t: number, a: number) => number; up?: V3; soft?: boolean   // soft: one fleshy limb without joints
}
/** A walking leg in two solved segments; the lower one is sculpted into its real joints. */
export function leg(b: MeshBuilder, o: LegOpts) {
  const f = o.flat ?? 1.35, R = o.r.map(p => curve(p)), rig = (seg: number) => (): Partial<Vert> => ({ s: o.phase, x: seg, pivot: o.hip, axis: o.knee, morph: o.foot })
  const side = v3.norm(v3.cross(v3.sub(o.knee, o.hip), v3.sub(o.foot, o.knee))), up = o.up ?? v3.norm(v3.cross(side, v3.sub(o.foot, o.hip)))
  const seg = (k: number, A: V3, B: V3, r: Curve, nt: number) => {
    const L = v3.len(v3.sub(B, A)), bow = (o.bow ?? .05) * L, js = k ? o.joints ?? [.22, .66] : []
    tube(b, { path: t => v3.mad(v3.mix(A, B, o.soft ? lerp(k ? -.16 : 0, k ? 1 : 1.12, t) : t), up, Math.sin(t * PI) * bow * (k ? 1 : .5)), rad: t => { let q = r(t); for (const j of js) q *= 1 - .24 * Math.exp(-(((t - j) / .016) ** 2)) + .10 * Math.exp(-(((t - j + .045) / .035) ** 2)); if (k && !o.soft) q *= .72 + .28 * smooth(0, .09, t); return [q, q * f] }, up, nt: o.q(nt, 3), na: o.q(o.na ?? 14, 3), rect: o.rect[k], part: WPART.leg, seg: k, cap: o.soft ? [.10, k ? .18 : .10] : [k ? .075 : .05, k ? .04 : .075], disp: o.spines ? (t, a) => o.spines!(k, t, a) : undefined, vert: rig(k) })
  }
  seg(0, o.hip, o.knee, R[0], (o.nt ?? 26) * .7); seg(1, o.knee, o.foot, R[1], o.nt ?? 26)
}

export interface AntennaOpts { root: V3; dir: V3; len: number; r0: number; r1: number; droop?: V3; rect: Rect; nt: number; na: number; ring?: number }
/** A long tapering feeler that sways from its root. */
export function antenna(b: MeshBuilder, o: AntennaOpts) {
  const d = v3.norm(o.dir), dr = o.droop ?? [0, 0, 0]
  tube(b, { path: t => v3.add(v3.mad(o.root, d, t * o.len), v3.mul(dr, t * t * o.len)), rad: t => { const r = lerp(o.r0, o.r1, Math.pow(t, .55)) * (1 + (o.ring ? .10 * Math.sin(t * o.ring) : 0)); return [r, r] }, nt: o.nt, na: o.na, rect: o.rect, part: WPART.antenna, cap: [.002, .004], tb: u => Math.pow(u, 1.25), vert: t => ({ flex: t, x: o.len, pivot: o.root, axis: d }) })
}
/** Eyes on stalks: a glossy dome (part eye) on a short tube. */
export function stalkEye(b: MeshBuilder, base: V3, tip: V3, rs: number, r: number, stalk: Rect, eyeR: Rect, q: (k: number, lo: number) => number, squash = 1, part: number = PART.body, extra: Partial<Vert> = {}) {
  const d = v3.norm(v3.sub(tip, base)); if (rs > 0) tube(b, { path: t => v3.mix(base, tip, t), rad: t => { const k = rs * lerp(1, .85, smooth(0, .6, t)); return [k, k] }, up: [0, 0, 1], nt: q(8, 2), na: q(14, 4), rect: stalk, part, cap: [.01, .01], vert: () => extra })
  const up0: V3 = Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], S = v3.norm(v3.cross(up0, d)), U = v3.cross(d, S)
  b.grid(q(16, 3), q(24, 5), (u, a) => { const th = u * PI * .86, ph = a * 2 * PI, rr = Math.sin(th) * r, h = Math.cos(th) * r * squash + r * .35; const p = v3.mad(v3.mad(v3.mad(tip, S, Math.cos(ph) * rr), U, Math.sin(ph) * rr), d, h); return { p, uv: ruv(eyeR, .5 + Math.cos(ph) * u * .49, .5 + Math.sin(ph) * u * .49), part: PART.eye, pt: [Math.cos(ph) * u, Math.sin(ph) * u, 0, 1], ...extra, ...(extra.part !== undefined ? { part: extra.part } : {}) } }, { wrapV: true })
}
