import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Uint32BufferAttribute, Vector3 } from 'three'
import { rng, noise2, TAU, lerp, smooth, sat, curve, type RNG } from '../core/math'
import { v3, type V3 } from '../fish/kit/builder'

/** Geometry for anything rooted to the seabed: colour + occlusion live in the vertices, `sway` lets currents move it. */
export class Prop {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; s: number[] = []; idx: number[] = []
  /** how new the growth is (1 pale tip … −1 old and overgrown), and how far the colour stands on its own instead of tinting the colony's; may stay empty */
  x: number[] = []
  get count() { return this.p.length / 3 }
  vert(p: V3, n: V3, uv: [number, number], c: V3, ao = 1, sway = 0, glow = 0) { this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.c.push(c[0], c[1], c[2], ao); this.s.push(sway, glow); return this.count - 1 }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c) }

  /** Tube following a path, with radius and colour callbacks; rounded tip. */
  tube(path: V3[], rad: (t: number) => number, seg: number, col: (t: number) => V3, o: { ao?: (t: number) => number; sway?: (t: number) => number; cap?: boolean; uvs?: [number, number]; lump?: (t: number, a: number) => number; glow?: (t: number) => number } = {}) {
    const m = path.length; let up: V3 = [0, 0, 1], prev = -1; const len = path.reduce((s, q, i) => i ? s + v3.len(v3.sub(q, path[i - 1])) : 0, 0)
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), d = v3.norm(v3.sub(path[Math.min(i + 1, m - 1)], path[Math.max(i - 1, 0)]))
      let x = v3.sub(up, v3.mul(d, v3.dot(up, d))); if (v3.len(x) < 1e-3) x = v3.sub([1, 0, 0], v3.mul(d, d[0])); x = v3.norm(x); up = x; const y = v3.cross(d, x), r = rad(t), ring = this.count
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, cs = Math.cos(a), sn = Math.sin(a), nn = v3.add(v3.mul(x, cs), v3.mul(y, sn)), rr = r * (1 + (o.lump?.(t, a) ?? 0)); this.vert(v3.mad(path[i], nn, rr), nn, [k / seg * (o.uvs?.[0] ?? 1), t * (o.uvs?.[1] ?? len * 4)], col(t), o.ao?.(t) ?? 1, o.sway?.(t) ?? 0, o.glow?.(t) ?? 0) }
      if (prev >= 0) for (let k = 0; k < seg; k++) { this.tri(prev + k, prev + k + 1, ring + k); this.tri(prev + k + 1, ring + k + 1, ring + k) }
      prev = ring
    }
    if (o.cap !== false) { const e = path[m - 1], d = v3.norm(v3.sub(e, path[m - 2])), r = rad(1), tip = this.vert(v3.mad(e, d, r * .85), d, [.5, o.uvs?.[1] ?? len * 4], col(1), o.ao?.(1) ?? 1, o.sway?.(1) ?? 0, o.glow?.(1) ?? 0); for (let k = 0; k < seg; k++) this.tri(prev + k, prev + k + 1, tip) }
  }
  /** Parametric sheet with derived normals. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => V3, col: (u: number, v: number, p: V3) => V3, o: { ao?: (u: number, v: number, p: V3) => number; sway?: (u: number, v: number) => number; uv?: (u: number, v: number) => [number, number]; flip?: boolean; both?: number; glow?: (u: number, v: number) => number } = {}) {
    const e = 1e-3
    for (const side of o.both ? [1, -1] : [1]) {
      const base = this.count
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = i / nu, v = j / nv, p = f(u, v), a = v3.sub(f(Math.min(u + e, 1), v), f(Math.max(u - e, 0), v)), b = v3.sub(f(u, Math.min(v + e, 1)), f(u, Math.max(v - e, 0)))
        let n = v3.norm(v3.cross(a, b)); if (o.flip) n = v3.mul(n, -1); n = v3.mul(n, side)
        this.vert(o.both ? v3.mad(p, n, o.both) : p, n, o.uv?.(u, v) ?? [u, v], col(u, v, p), o.ao?.(u, v, p) ?? 1, o.sway?.(u, v) ?? 0, o.glow?.(u, v) ?? 0)
      }
      const fl = (o.flip ? -1 : 1) * side
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1, c = b + 1, d = a + 1; if (fl > 0) { this.tri(a, b, c); this.tri(a, c, d) } else { this.tri(a, c, b); this.tri(a, d, c) } }
    }
  }
  build() {
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2)); g.setAttribute('aCol', new Float32BufferAttribute(this.c, 4)); g.setAttribute('aSway', new Float32BufferAttribute(this.s, 2)); if (this.x.length) { while (this.x.length < this.count * 2) this.x.push(0); g.setAttribute('aTip', new Float32BufferAttribute(this.x, 2)) } g.setIndex(this.count < 65536 ? new Uint16BufferAttribute(this.idx, 1) : new Uint32BufferAttribute(this.idx, 1)); g.computeBoundingSphere(); return g
  }
}

const h3 = (x: number, y: number, z: number) => (noise2(x + z * 1.7 + 31.4, y - z * .9) + noise2(y + 11.7 - x * .6, z * 1.3 + x) + noise2(z - y * .8 + 71.3, x * 1.2 + 5.1 + y * .4)) * .4
export const n3 = h3
export function f3(x: number, y: number, z: number, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * h3(x, y, z); x = x * 2.03 + 3.1; y = y * 2.03 - 1.7; z = z * 2.03 + 7.7; a *= .5 } return s }

export type Sdf = (x: number, y: number, z: number) => number
/** Naive surface nets: a smooth mesh of any signed distance function. */
export function surfaceNets(sdf: Sdf, lo: V3, hi: V3, res: number, color: (p: V3, n: V3) => V3, aoR = 1): Prop {
  const size = v3.sub(hi, lo), s = Math.max(...size) / res, nx = Math.ceil(size[0] / s) + 1, ny = Math.ceil(size[1] / s) + 1, nz = Math.ceil(size[2] / s) + 1, F = new Float32Array(nx * ny * nz), I = (x: number, y: number, z: number) => x + nx * (y + ny * z)
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) F[I(x, y, z)] = sdf(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s)
  const out = new Prop(), id = new Int32Array(nx * ny * nz).fill(-1), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]]
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const v = [0, 1, 2, 3, 4, 5, 6, 7].map(k => F[I(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2))]); let m = 0; for (let k = 0; k < 8; k++) if (v[k] < 0) m++; if (m === 0 || m === 8) continue
    let px = 0, py = 0, pz = 0, c = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); px += lerp(a & 1, b & 1, t); py += lerp((a >> 1) & 1, (b >> 1) & 1, t); pz += lerp(a >> 2, b >> 2, t); c++ }
    const p: V3 = [lo[0] + (x + px / c) * s, lo[1] + (y + py / c) * s, lo[2] + (z + pz / c) * s], e = s * .6, n = v3.norm([sdf(p[0] + e, p[1], p[2]) - sdf(p[0] - e, p[1], p[2]), sdf(p[0], p[1] + e, p[2]) - sdf(p[0], p[1] - e, p[2]), sdf(p[0], p[1], p[2] + e) - sdf(p[0], p[1], p[2] - e)])
    let ao = 1; for (const d of [.5, 1.2, 2.6]) ao -= Math.max(0, d * aoR - sdf(p[0] + n[0] * d * aoR, p[1] + n[1] * d * aoR, p[2] + n[2] * d * aoR)) / (d * aoR) * .28
    id[I(x, y, z)] = out.vert(p, n, [0, 0], color(p, n), Math.max(ao, .12), 0)
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? out.idx.push(a, b, c, a, c, d) : out.idx.push(a, c, b, a, d, c) }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = F[I(x, y, z)] < 0
    if (a !== F[I(x + 1, y, z)] < 0) quad(id[I(x, y - 1, z - 1)], id[I(x, y, z - 1)], id[I(x, y, z)], id[I(x, y - 1, z)], a)
    if (a !== F[I(x, y + 1, z)] < 0) quad(id[I(x - 1, y, z - 1)], id[I(x - 1, y, z)], id[I(x, y, z)], id[I(x, y, z - 1)], a)
    if (a !== F[I(x, y, z + 1)] < 0) quad(id[I(x - 1, y - 1, z)], id[I(x, y - 1, z)], id[I(x, y, z)], id[I(x - 1, y, z)], a)
  }
  return out
}
export const sdf = {
  sph: (x: number, y: number, z: number, r: number) => Math.hypot(x, y, z) - r,
  cap: (p: V3, a: V3, b: V3, r: number) => { const ba = v3.sub(b, a), pa = v3.sub(p, a), h = sat(v3.dot(pa, ba) / v3.dot(ba, ba)); return v3.len(v3.sub(pa, v3.mul(ba, h))) - r },
  smin: (a: number, b: number, k: number) => { const h = sat(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h) },
}
export { rng, TAU, lerp, smooth, sat, curve, v3, type V3, type RNG }
