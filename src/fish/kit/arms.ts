import { MeshBuilder, PART, eye, ruv, v3, type Rect, type V3 } from './builder'
import { armPack } from './rigs2'

const TAU = Math.PI * 2
/** Sub-surfaces of part 9, told apart in paint by p.side. */
export const SIDE = { arm: 0, outer: 1, inner: -1, sucker: 2 } as const

export interface ArmRing {
  n: number; ring: number; z: number; dir: 1 | -1           // how many, on what circle, where, and pointing which way along z
  L: (i: number) => number; r0: number
  prof: (t: number) => number                               // thickness 0…1 along the arm
  az: (i: number) => number                                 // azimuth, 0 = +x, PI/2 = dorsal
  ell?: number                                              // squash of the ring's height
  shape?: (t: number, i: number) => [number, number]        // cross-section: outward and sideways multipliers
  rects: Rect[]
  suck?: { n: number; rows: number; t0: number; t1: number; size: (t: number) => number; gap: number; rect: Rect; height?: number }
  id0?: number
}
/** A ring of tapering arms, straight at rest; the shader bends them. */
export function armRing(b: MeshBuilder, o: ArmRing, nt: number, na: number, cup: number, nsuck = 1) {
  for (let i = 0; i < o.n; i++) {
    const a = o.az(i), D: V3 = [0, 0, o.dir], R: V3 = v3.norm([Math.cos(a), Math.sin(a), 0]), B = v3.cross(D, R), root: V3 = [Math.cos(a) * o.ring, Math.sin(a) * o.ring * (o.ell ?? 1), o.z], L = o.L(i), W = armPack(L, o.r0), id = (o.id0 ?? 0) + i, rect = o.rects[i % o.rects.length]
    const rad = (t: number) => o.r0 * o.prof(t), at = (t: number, y: number, z: number, x = 0): V3 => v3.add(v3.mad(root, D, t * L + x), v3.add(v3.mul(R, y), v3.mul(B, z)))
    b.grid(nt, na, (u, v) => {
      const t = Math.pow(u, .92), th = v * TAU, sh = o.shape?.(t, i) ?? [1, 1], c = -Math.cos(th), oral = c < 0 ? .84 : 1, r = rad(t) * (t > .985 ? Math.sqrt(Math.max(0, (1 - t) / .015)) : 1)
      return { p: at(t, c * r * sh[0] * oral, Math.sin(th) * r * sh[1]), uv: ruv(rect, t, v), part: PART.extra, flex: t, s: id, x: W, pivot: root, axis: D, morph: R, pt: [t, v, t * L, SIDE.arm] }
    }, { wrapV: false })
    const S = o.suck; if (!S || cup < 4) continue
    const cnt = Math.max(2, Math.round(S.n * nsuck))
    for (let k = 0; k < cnt; k++) for (let w = 0; w < S.rows; w++) {
      const f = (k + (w % 2) * .5) / cnt, t = S.t0 + (S.t1 - S.t0) * Math.pow(f, 1.12), be = ((w - (S.rows - 1) / 2) * S.gap), sh = o.shape?.(t, i) ?? [1, 1], r = rad(t), s = S.size(t) * r / Math.sqrt(nsuck), c: V3 = at(t, -Math.cos(be) * r * .80 * sh[0], Math.sin(be) * r * .97 * sh[1]), m = v3.norm(v3.add(v3.mul(R, -Math.cos(be * .8)), v3.mul(B, Math.sin(be * .8)))), w2 = v3.cross(m, D), H = S.height ?? 1
      // a stalk, a flared rim, and a hollow
      const pr: [number, number][] = cup >= 8 ? [[.76, -.2], [1, .50], [.86, .62], [.56, .40], [0, .12]] : [[.75, -.2], [1, .5], [.6, .45], [0, .15]]
      b.grid(pr.length - 1, cup, (u, v) => { const [q, h] = pr[Math.round(u * (pr.length - 1))], th = v * TAU, p = v3.add(v3.mad(c, m, h * s * H), v3.add(v3.mul(D, Math.cos(th) * q * s), v3.mul(w2, Math.sin(th) * q * s))); return { p, uv: ruv(S.rect, .5 + Math.cos(th) * (1 - u) * .48, .5 + Math.sin(th) * (1 - u) * .48), part: PART.extra, flex: t, s: id, x: W, pivot: root, axis: D, morph: R, pt: [t, v, 1 - u, SIDE.sucker] } }, { wrapV: true, flip: true })
    }
  }
}

export interface WebSpec { ring: number; z: number; L: number; r0: number; az0: number; edge: (f: number) => number; off: (t: number, f: number) => number; thick: (t: number, f: number) => number; outer: Rect; inner: Rect; t0?: number }
/** Skin stretched between eight evenly spaced arms (arm i at az0 + i·45°, opening toward −z). */
export function web(b: MeshBuilder, o: WebSpec, nt: number, nf: number) {
  const D: V3 = [0, 0, -1], W = armPack(o.L, o.r0)
  for (let i = 0; i < 8; i++) {
    const a0 = o.az0 + i * Math.PI / 4, a1 = a0 + Math.PI / 4, R0: V3 = [Math.cos(a0), Math.sin(a0), 0], R1: V3 = [Math.cos(a1), Math.sin(a1), 0], root = v3.mad([0, 0, o.z], R0, o.ring), root1 = v3.mad([0, 0, o.z], R1, o.ring)
    for (const side of [1, -1] as const) b.grid(nt, nf, (u, f) => {
      const t0 = o.t0 ?? 0, t = t0 + (o.edge(f) - t0) * u, R = v3.norm(v3.mix(R0, R1, f)), h = o.thick(t, f) * Math.sqrt(Math.max(0, 1 - u ** 8)), c = v3.mad(v3.mix(root, root1, f), D, t * o.L)
      return { p: v3.mad(c, R, o.off(t, f) + side * h), uv: ruv(side > 0 ? o.outer : o.inner, u, f), part: PART.extra + f * .4, flex: t, s: i, x: W, pivot: root, axis: D, morph: R0, pt: [t, f, u, side] }
    }, { flip: side < 0 })
  }
}

export interface Loft { z: (t: number) => number; r: (t: number) => [number, number, number]; cy?: (t: number) => number; zp?: (t: number, phi: number) => number; ex?: (t: number) => number; disp?: (p: V3, t: number, phi: number) => number }
/** Closed body around the z axis. phi 0 = back (+y), t runs in whatever direction z(t) does. r = half width, height above, height below. */
export function loft(o: Loft) {
  const raw = (t: number, phi: number): V3 => { const [w, a, c] = o.r(t), s = Math.sin(phi), k = Math.cos(phi), e = o.ex?.(t) ?? 1; return [Math.sign(s) * Math.pow(Math.abs(s), e) * w, (o.cy?.(t) ?? 0) + Math.sign(k) * Math.pow(Math.abs(k), e) * (k > 0 ? a : c), o.z(t) + (o.zp?.(t, phi) ?? 0)] }
  const sgn = o.z(1) > o.z(0) ? 1 : -1
  const normal = (t: number, phi: number): V3 => { const e = 3e-3, q = Math.min(Math.max(t, .006), .994); return v3.mul(v3.norm(v3.cross(v3.sub(raw(q + e, phi), raw(q - e, phi)), v3.sub(raw(q, phi + e), raw(q, phi - e)))), sgn) }
  const surf = (t: number, phi: number): V3 => { const p = raw(t, phi); return o.disp ? v3.mad(p, normal(t, phi), o.disp(p, t, phi)) : p }
  const mesh = (b: MeshBuilder, nt: number, na: number, rect: Rect, code: number, part: number = PART.body, warp: (u: number) => number = u => u) => b.grid(nt, na, (u, v) => { const t = warp(u), phi = (v - .5) * TAU; return { p: surf(t, phi), uv: ruv(rect, t, v), part, pt: [t, v, code, 1] } }, { flip: sgn < 0 })
  return { surf, normal, mesh }
}

/** An eye that can counter-rotate so its pupil stays level. The pupil's long axis lies along z at rest. */
export function levelEye(b: MeshBuilder, center: V3, normal: V3, radius: number, bulge: number, rect: Rect, seg: number) {
  const f = b.count, n = v3.norm(normal); eye(b, { center, normal: n, radius, bulge, rect, seg })
  for (let i = f; i < b.count; i++) for (let k = 0; k < 3; k++) { b.piv[i * 3 + k] = center[k]; b.axis[i * 3 + k] = n[k] }
}

/** A bent, open tube: siphons and stalks. */
export function hose(b: MeshBuilder, path: (t: number) => V3, r: (t: number) => number, up: V3, nt: number, na: number, rect: Rect, code: number) {
  b.grid(nt, na, (u, v) => { // out along the outside, then back down the inside of the opening
    const lip = .84, t = Math.min(u / lip, 1), inn = Math.max(0, (u - lip) / (1 - lip)), q = t - inn * .30, e = .02, T = v3.norm(v3.sub(path(Math.min(q + e, 1)), path(Math.max(q - e, 0)))), U = v3.norm(v3.mad(up, T, -v3.dot(up, T))), S = v3.cross(T, U), rr = r(q) * (1 - .30 * Math.min(inn * 3, 1) - .5 * inn), th = v * TAU
    return { p: v3.add(path(q), v3.add(v3.mul(S, Math.cos(th) * rr), v3.mul(U, Math.sin(th) * rr))), uv: ruv(rect, u, v), part: PART.body, pt: [t, v, code, inn] }
  }, { wrapV: false })
}

/** What shows inside the ring of arms: lips round a small dark beak. Painted by part 0, code 3, with p.a = distance from the middle. */
export function oral(b: MeshBuilder, z: number, r: number, dir: 1 | -1, rect: Rect, nu: number, nv: number) {
  b.grid(nu, nv, (u, v) => { const th = v * TAU, w = r * u, h = r * (.18 * Math.exp(-((u / .20) ** 2)) + .16 * Math.exp(-(((u - .38) / .12) ** 2)) - .10 * Math.exp(-(((u - .24) / .07) ** 2)) + .10 * (1 - u * u)); return { p: [Math.cos(th) * w, Math.sin(th) * w, z + dir * h], uv: ruv(rect, .5 + .49 * Math.cos(th) * u, .5 + .49 * Math.sin(th) * u), part: PART.body, pt: [u, v, 3, 1] } }, { wrapV: true, flip: dir < 0 })
}
