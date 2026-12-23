import { BufferGeometry, Frustum, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, PerspectiveCamera, Quaternion, ShaderMaterial, Sphere, Vector3 } from 'three'

/** One small thing that grows in great numbers: a mesh per distance band, thinned out as it goes. */
export interface Sort { geo: BufferGeometry[]; mat: ShaderMaterial
  /** bands: [use this mesh up to this many metres, and only the first so-many of the instances] */ band: [number, number][]
  /** or, for things of many sizes: use mesh i while the distance is under size[i] times the instance's own width, and nothing beyond the last */ size?: number[] }
export type Emit = (sort: number, x: number, y: number, z: number, s: number, q: Quaternion, c: ArrayLike<number>, seed: number) => void
const STRIDE = 12
class Batch {
  a = new Float32Array(256 * STRIDE); n = 0; g = new InstancedBufferGeometry(); mesh: Mesh; b!: InstancedInterleavedBuffer; tris: number
  constructor(geo: BufferGeometry, mat: ShaderMaterial) { this.g.index = geo.index; for (const k in geo.attributes) this.g.setAttribute(k, geo.attributes[k]); this.tris = geo.index!.count / 3; this.bind(); this.mesh = new Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false }
  private bind() { const b = this.b = new InstancedInterleavedBuffer(this.a, STRIDE); b.setUsage(35048); ['iP', 'iQ', 'iT'].forEach((k, i) => this.g.setAttribute(k, new InterleavedBufferAttribute(b, 4, i * 4))) }
  push(src: Float32Array, n: number) { const o = this.n * STRIDE, e = n * STRIDE; if (o + e > this.a.length) { const a = new Float32Array(Math.max(this.a.length * 2, o + e)); a.set(this.a.subarray(0, o)); this.a = a; this.g.dispose(); this.bind() } e === src.length ? this.a.set(src, o) : this.a.set(src.subarray(0, e), o); this.n += n }
  one(src: Float32Array, i: number) { if ((this.n + 1) * STRIDE > this.a.length) { this.push(src.subarray(i, i + STRIDE), 1); return } const o = this.n++ * STRIDE, a = this.a; for (let e = 0; e < STRIDE; e++) a[o + e] = src[i + e] }
  flush() { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * STRIDE); this.b.needsUpdate = true } }
}
interface Tile { x: number; z: number; y: number; h: number; d: (Float32Array | null)[] }
const _m = new Matrix4(), _s = new Sphere(), _f = new Frustum(), _d = new Vector3()

/** Undergrowth in square tiles, grown on the CPU as you approach and forgotten behind you. Within a tile the instances are
    ordered by their random seed, so a distant tile can draw just the first few and the shader fades the rest out beforehand. */
export class Stream {
  group = new Group(); tris = 0; drawn = 0; grown = 0
  private tiles = new Map<number, Tile>(); private batch: Batch[][]; private want: [number, number, number][] = []; private at = new Vector3(1e9, 0, 0); private dir = new Vector3(); private fov = 0; private stale = true
  constructor(private sorts: Sort[], private C: number, private R: number, private gen: (x: number, z: number, C: number, emit: Emit) => void) {
    this.batch = sorts.map(s => s.geo.map(g => { const b = new Batch(g, s.mat); this.group.add(b.mesh); return b }))
    const n = Math.ceil(R / C) + 1; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.hypot(Math.max(Math.abs(i) - 1, 0), Math.max(Math.abs(j) - 1, 0)) * C; if (d < R) this.want.push([i, j, Math.hypot(i, j)]) } this.want.sort((a, b) => a[2] - b[2])
  }
  private grow(i: number, j: number): Tile {
    const L: number[][] = this.sorts.map(() => []), C = this.C; let lo = 1e9, hi = -1e9; this.grown++
    this.gen(i * C, j * C, C, (k, x, y, z, s, q, c, seed) => { L[k].push(x, y, z, s, q.x, q.y, q.z, q.w, c[0], c[1], c[2], seed); if (y < lo) lo = y; if (y > hi) hi = y })
    const d = L.map((l, k) => { if (!l.length) return null; const n = l.length / STRIDE, o = [...Array(n).keys()].sort((a, b) => this.sorts[k].size ? l[b * STRIDE + 3] - l[a * STRIDE + 3] : l[a * STRIDE + 11] - l[b * STRIDE + 11]), a = new Float32Array(l.length); o.forEach((s, t) => { for (let e = 0; e < STRIDE; e++) a[t * STRIDE + e] = l[s * STRIDE + e] }); return a })
    return { x: (i + .5) * C, z: (j + .5) * C, y: lo < 1e8 ? (lo + hi) / 2 : 0, h: lo < 1e8 ? (hi - lo) / 2 : -1, d }
  }
  /** `ms`: how long it may spend growing new tiles this frame. */
  update(p: Vector3, cam: PerspectiveCamera | undefined, ms = 1.6) {
    const C = this.C, ci = Math.floor(p.x / C), cj = Math.floor(p.z / C), t0 = performance.now(), jump = this.at.distanceToSquared(p) > 400; if (jump) ms = Math.max(ms, 90)
    for (const [a, b] of this.want) { const i = ci + a, j = cj + b, k = (i + 4096) * 8192 + j + 4096; if (this.tiles.has(k)) continue; this.tiles.set(k, this.grow(i, j)); this.stale = true; if (performance.now() - t0 > ms) break }
    if (this.tiles.size > this.want.length * 1.7) { const far = (this.R + C * 3) ** 2; for (const [k, t] of this.tiles) if ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 > far) this.tiles.delete(k) }
    // refill the draw lists only after the view has really changed; the frustum below is padded to match
    if (cam) cam.getWorldDirection(_d); const f = cam ? cam.fov : 0; if (!this.stale && this.at.distanceToSquared(p) < .09 && _d.dot(this.dir) > .9994 && Math.abs(f - this.fov) < 1) return
    this.stale = false; this.at.copy(p); this.dir.copy(_d); this.fov = f; if (cam) _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, _m.copy(cam.matrixWorld).invert()))
    for (const b of this.batch) for (const l of b) l.n = 0
    for (const t of this.tiles.values()) {
      if (t.h < 0) continue; const dx = Math.max(Math.abs(t.x - p.x) - C / 2, 0), dz = Math.max(Math.abs(t.z - p.z) - C / 2, 0), dy = Math.max(Math.abs(t.y - p.y) - t.h, 0), d = Math.hypot(dx, dy, dz); if (d > this.R) continue
      if (cam) { _s.center.set(t.x, t.y, t.z); _s.radius = Math.hypot(C * .71, t.h) + .9; if (!_f.intersectsSphere(_s)) continue }
      for (let k = 0; k < t.d.length; k++) { const a = t.d[k]; if (!a) continue; const Z = this.sorts[k].size
        if (Z) { const b = this.batch[k], m = Z.length - 1; for (let i = 0; i < a.length; i += STRIDE) { const s = a[i + 3]; if (s * Z[m] < d) break /* largest first */; const D = Math.hypot(a[i] - p.x, a[i + 1] - p.y, a[i + 2] - p.z) / s; let l = 0; while (l <= m && D > Z[l]) l++; if (l <= m) b[l].one(a, i) } continue }
        const B = this.sorts[k].band; let l = 0; while (l < B.length && d > B[l][0]) l++; if (l === B.length) continue
        // the richest mesh is chosen one by one, so only what is truly at arm's length pays for it
        if (!l && d + C * 1.5 > B[0][0]) { const e = B[0][0] ** 2, [b0, b1] = this.batch[k]; for (let i = 0; i < a.length; i += STRIDE) (a[i] - p.x) ** 2 + (a[i + 1] - p.y) ** 2 + (a[i + 2] - p.z) ** 2 < e ? b0.one(a, i) : b1.one(a, i); continue }
         let n = a.length / STRIDE; const keep = B[l][1]; if (keep < 1) { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; a[m * STRIDE + 11] < keep ? lo = m + 1 : hi = m } n = lo } if (n) this.batch[k][l].push(a, n) }
    }
    this.tris = this.drawn = 0; for (const b of this.batch) for (const l of b) { l.flush(); this.tris += l.n * l.tris; this.drawn += l.n }
  }
  forget() { this.tiles.clear(); this.stale = true }
}
