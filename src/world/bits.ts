import { Matrix4, Quaternion, Vector3 } from 'three'
import { Prop, curve, n3, TAU, v3, type V3 } from './meshing'

/** What a surface in the workshop is made of. Stored where a coral would keep its sway. */
export const M = { clay: 0, wax: 1, brass: 2, glass: 3, pearl: 4, wood: 5, floor: 6, paint: 7, ink: 8 } as const
export const C = {
  clay: [.50, .195, .115] as V3, claylt: [.68, .31, .195] as V3, wax: [.86, .47, .19] as V3, brass: [.88, .60, .26] as V3, copper: [.86, .42, .26] as V3, pearl: [.90, .85, .80] as V3, wood: [.24, .115, .055] as V3, orange: [.62, .085, .03] as V3,
  sea: [.10, .52, .46] as V3, sky: [.16, .38, .68] as V3, rose: [.72, .20, .26] as V3, lime: [.42, .56, .14] as V3, amber: [.86, .42, .07] as V3, cream: [.84, .74, .58] as V3, ink: [.02, .018, .02] as V3,
}
const _m = new Matrix4(), _n = new Vector3(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3()
/** Copy one set of triangles into another, moved, turned and scaled. */
export function put(dst: Prop, src: Prop, at: V3, q: Quaternion | null = null, s = 1, ao = 1) {
  const b = dst.count; _m.compose(_p.set(...at), q ?? _q.identity(), _s.set(s, s, s))
  for (let i = 0; i < src.count; i++) { _n.set(src.p[i * 3], src.p[i * 3 + 1], src.p[i * 3 + 2]).applyMatrix4(_m); const N: V3 = [src.n[i * 3], src.n[i * 3 + 1], src.n[i * 3 + 2]], P: V3 = [_n.x, _n.y, _n.z]; _n.set(...N); if (q) _n.applyQuaternion(q); dst.vert(P, [_n.x, _n.y, _n.z], [src.uv[i * 2], src.uv[i * 2 + 1]], [src.c[i * 4], src.c[i * 4 + 1], src.c[i * 4 + 2]], src.c[i * 4 + 3] * ao, src.s[i * 2], src.s[i * 2 + 1]) }
  for (const i of src.idx) dst.idx.push(b + i)
}
interface O { mat?: number; glow?: number; seg?: number; ao?: (t: number) => number; q?: Quaternion | null; lump?: number; col?: (u: number, a: number) => V3 }
/** A turned shape: radius and height along a profile, spun around +y. */
export function lathe(o: Prop, at: V3, prof: [number, number][], c: V3, x: O = {}) {
  const t = new Prop(), n = prof.length - 1, m = x.mat ?? 0, g = x.glow ?? 0, k = (u: number): [number, number] => { const f = u * n, i = Math.min(n - 1, Math.floor(f)), w = f - i; return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * w, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * w] }
  t.sheet(Math.max(n * 2, 8), x.seg ?? 20, (u, v) => { const [r, y] = k(u), a = v * TAU, l = x.lump ? 1 + x.lump * n3(Math.cos(a) * 2 + at[0] * 9, y * 14, Math.sin(a) * 2 + at[2] * 9) : 1; return [Math.max(r, 1e-4) * l * Math.cos(a), y, Math.max(r, 1e-4) * l * Math.sin(a)] }, (u, v) => x.col ? x.col(u, v * TAU) : c, { sway: () => m, glow: () => g, ao: u => x.ao?.(u) ?? 1, flip: true }); put(o, t, at, x.q ?? null)
}
export function ball(o: Prop, at: V3, r: number | V3, c: V3, x: O = {}) {
  const R: V3 = typeof r === 'number' ? [r, r, r] : r, t = new Prop(), m = x.mat ?? 0, s = x.seg ?? 16
  t.sheet(Math.max(6, s >> 1), s, (u, v) => { const a = (u * .998 + .001) * Math.PI, b = v * TAU, l = 1 + (x.lump ?? 0) * n3(Math.sin(a) * Math.cos(b) * 2 + at[0] * 31, Math.cos(a) * 2, Math.sin(a) * Math.sin(b) * 2 + at[2] * 31); return [R[0] * l * Math.sin(a) * Math.cos(b), -R[1] * l * Math.cos(a), R[2] * l * Math.sin(a) * Math.sin(b)] }, (u, v) => x.col ? x.col(u, v * TAU) : c, { sway: () => m, glow: () => x.glow ?? 0, flip: true }); put(o, t, at, x.q ?? null)
}
/** A soft-edged slab, flat in xz. */
export function slab(o: Prop, at: V3, h: V3, c: V3, x: O & { round?: number } = {}) {
  const t = new Prop(), m = x.mat ?? 0, e = x.round ?? .22, sg = x.seg ?? 28, P = (a: number, k: number): [number, number] => { const cs = Math.cos(a), sn = Math.sin(a), q = 2 / 7; return [Math.sign(cs) * Math.pow(Math.abs(cs), q) * h[0] * k, Math.sign(sn) * Math.pow(Math.abs(sn), q) * h[2] * k] }
  const prof: [number, number][] = [[0, -1], [1 - e * .5, -1], [1, -1 + e], [1, 1 - e], [1 - e * .3, 1 - e * .3], [1 - e, 1], [0, 1]]
  t.sheet(prof.length - 1, sg, (u, v) => { const f = u * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(f)), w = f - i, k = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * w, y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * w, [px, pz] = P(v * TAU, Math.max(k, 1e-3)); const l = x.lump ? x.lump * n3(px * 9 + at[0], y * 2, pz * 9 + at[2]) : 0; return [px * (1 + l), y * h[1] + l * h[1] * .6, pz * (1 + l)] }, (u, v) => x.col ? x.col(u, v * TAU) : c, { sway: () => m, glow: () => x.glow ?? 0, ao: u => .5 + .5 * Math.min(1, u * 2.4), flip: true }); put(o, t, at, x.q ?? null)
}
export const bar = (o: Prop, P: V3[], r: number | ((t: number) => number), c: V3, m: number = M.brass, glow = 0, seg = 8) => o.tube(P, typeof r === 'number' ? () => r : r, seg, () => c, { sway: () => m, glow: () => glow })
/** A toothed wheel lying in the xy plane, facing +z. */
export function gear(o: Prop, at: V3, R: number, teeth: number, c: V3, x: O & { w?: number; hole?: number } = {}) {
  const t = new Prop(), m = x.mat ?? M.brass, w = x.w ?? R * .16, H = x.hole ?? .30, out = (a: number) => { const f = Math.cos(a * teeth), k = Math.max(-1, Math.min(1, f * 3.2)); return R * (1 + .085 * k) }
  const K: [number, number][] = [[0, .7], [.12, .55], [.70, .55], [.80, 1], [1, 1]], tk = x.seg ?? 8, kz = (u: number) => { const f = u * 4, i = Math.min(3, Math.floor(f)), w = f - i; return [K[i][0] + (K[i + 1][0] - K[i][0]) * w, K[i][1] + (K[i + 1][1] - K[i][1]) * w] }
  for (const s of [1, -1]) t.sheet(4, teeth * tk, (u, v) => { const a = v * TAU, r0 = R * H, r1 = out(a), [k, dz] = kz(u), r = r0 + (r1 - r0) * k; return [Math.cos(a) * r, Math.sin(a) * r, s * w * dz] }, () => c, { sway: () => m, glow: () => x.glow ?? 0, flip: s < 0 })
  t.sheet(1, teeth * tk, (u, v) => { const a = v * TAU, r = out(a); return [Math.cos(a) * r, Math.sin(a) * r, (u * 2 - 1) * w] }, () => c, { sway: () => m, flip: true }); t.sheet(1, 24, (u, v) => { const a = v * TAU; return [Math.cos(a) * R * H, Math.sin(a) * R * H, (u * 2 - 1) * w * .7] }, () => c, { sway: () => m, ao: () => .5 }); put(o, t, at, x.q ?? null)
}
/** A piece of sea glass or a petal: an outline in the xy plane, plump in the middle. */
export function chip(o: Prop, at: V3, out: (a: number) => number, w: number, c: V3, x: O = {}) {
  const t = new Prop(), m = x.mat ?? M.glass; for (const s of [1, -1]) t.sheet(7, x.seg ?? 40, (u, v) => { const a = v * TAU, r = out(a) * Math.sin(u * Math.PI / 2), z = Math.pow(Math.max(0, Math.cos(u * Math.PI / 2)), .55); return [Math.cos(a) * r, Math.sin(a) * r, s * w * z] }, (u, v) => x.col ? x.col(u, v * TAU) : c, { sway: () => m, glow: () => x.glow ?? 0, flip: s < 0 }); put(o, t, at, x.q ?? null)
}
/** A ribbed fan shell standing in xy, hinge at the origin. */
export function scallop(o: Prop, at: V3, R: number, a0: V3, b0: V3, x: O = {}) {
  const t = new Prop(), m = x.mat ?? M.pearl; for (const s of [1, -1]) t.sheet(x.seg ? 6 : 14, x.seg ?? 60, (u, v) => { const a = (v * 2 - 1) * 1.12, rib = Math.cos((v * 2 - 1) * 9 * Math.PI), r = R * u * (1 + .035 * rib) * (1 - .10 * Math.abs(v * 2 - 1) ** 3), z = R * (.30 * Math.sin(Math.min(1, u * 1.05) * Math.PI) * (1 - .55 * (v * 2 - 1) ** 2) + .022 * rib * u) + (s < 0 ? -.012 * R : 0); return [Math.sin(a) * r, Math.cos(a) * r, z] }, (u, v) => { const rib = .5 + .5 * Math.cos((v * 2 - 1) * 9 * Math.PI), k = .5 + .5 * Math.sin(u * 17); return v3.mix(a0, b0, .55 * k * rib + .3 * u) }, { sway: () => m, glow: () => x.glow ?? 0, flip: s > 0, ao: (u, v) => .62 + .38 * (.5 + .5 * Math.cos((v * 2 - 1) * 9 * Math.PI)) * Math.min(1, u * 3) }); put(o, t, at, x.q ?? null)
}
/** A snail's house: a tube that winds up on itself. Opening faces +x. */
export function snail(o: Prop, at: V3, R: number, a: V3, b: V3, x: O = {}) {
  const t = new Prop(), n = x.seg ? 40 : 90, P: V3[] = [], turns = 3.1, k = (u: number) => Math.exp(-2.5 * (1 - u)); for (let i = 0; i <= n; i++) { const u = i / n, w = k(u), an = -turns * TAU * (1 - u); P.push([Math.cos(an) * R * .60 * w, Math.sin(an) * R * .60 * w, R * .85 * (1 - w) - R * .1]) }
  t.tube(P, u => R * .44 * k(u), x.seg ?? 16, u => v3.mix(a, b, .5 + .5 * Math.sin(u * 60)), { sway: () => x.mat ?? M.pearl, cap: false, lump: (u, q) => .05 * Math.sin(u * 190) * (.5 + .5 * Math.cos(q)) }); put(o, t, at, x.q ?? null)
}
export { curve }
