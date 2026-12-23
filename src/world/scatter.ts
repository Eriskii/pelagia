import { BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PerspectiveCamera, Quaternion, Scene, ShaderMaterial, Sphere, Vector3 } from 'three'
import { SEABED, type Field } from './height'
import { hex, PROPS } from './props'
import type { RockPiece } from './rocks'
import { propMaterials } from './propmat'
import type { Tiles } from './tiles'
import { rng } from '../core/math'
export { propMaterials } from './propmat'

/** One mesh, many copies: position+scale, rotation, tint+seed per copy. */
class Pool {
  mesh: Mesh; g: InstancedBufferGeometry; n = 0; cap: number; p!: Float32Array; q!: Float32Array; t!: Float32Array; tris: number
  constructor(geo: BufferGeometry, mat: ShaderMaterial, cap = 64) {
    const g = this.g = new InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); this.cap = cap; this.alloc()
    this.mesh = new Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.tris = geo.index!.count / 3
  }
  private alloc() { for (const [k, f] of [['iP', 'p'], ['iQ', 'q'], ['iT', 't']] as const) { const old = this[f], a = new Float32Array(this.cap * 4); if (old) a.set(old); this[f] = a; const at = new InstancedBufferAttribute(a, 4); at.setUsage(DynamicDrawUsage); this.g.setAttribute(k, at) } }
  push(i: Item, s: number) { if (this.n >= this.cap) { this.cap *= 2; this.g.dispose(); this.alloc() } const o = this.n++ * 4, { p, q, t } = this; p[o] = i.x; p[o + 1] = i.y; p[o + 2] = i.z; p[o + 3] = s; q[o] = i.q.x; q[o + 1] = i.q.y; q[o + 2] = i.q.z; q[o + 3] = i.q.w; t[o] = i.c[0]; t[o + 1] = i.c[1]; t[o + 2] = i.c[2]; t[o + 3] = i.seed }
  flush() { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const k of ['iP', 'iQ', 'iT']) { const a = this.g.getAttribute(k) as InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true } }
}
export interface Item { v: number; x: number; y: number; z: number; s: number; q: Quaternion; c: [number, number, number]; seed: number; cx: number; cy: number; cz: number; r: number }
/** cuts: apparent size (radius over distance) below which the next, plainer copy is used; the last one is where it vanishes. */
interface Var { lod: Pool[]; sh: Pool[]; cuts: number[]; bs: Sphere; src: BufferGeometry; col: number[]; rock: boolean }
const CELL = 32, _v = new Vector3(), _m = new Matrix4(), _x = new Vector3(), _y = new Vector3()
const FADE = .74

/** Everything rooted to the bottom: placed once, then culled and level-of-detailed every frame. */
export class Scatter {
  group = new Group(); /** copies as the sun sees them: near and sharp, far and plain */ shade = [new Scene(), new Scene()]
  private kinds = new Map<string, { base: number; n: number }>(); private vars: Var[] = []; private cells = new Map<number, Item[]>(); private dirty = true; count = 0; drawn = 0; tris = 0; shTris = [0, 0]
  private fr = new Frustum(); private sp = new Sphere()
  constructor(tiles: Tiles, private lodBias = 1, field: Field | undefined = SEABED.field) {
    for (const d of PROPS) { const m = propMaterials(d, tiles, field), f = d.far ?? 1; this.define(d.id, d.make.map(f => [1, .5, .15].map(q => f(q).build())), m, [.075 / f, .022 / f, .0078], d.col, !!d.cast) }
  }
  /** Register a kind: for each variant, its copies from finest to plainest. */
  define(id: string, variants: BufferGeometry[][], m: { color: ShaderMaterial; depth: ShaderMaterial }, cuts: number[], col: number[], cast: boolean, rock = false) {
    this.kinds.set(id, { base: this.vars.length, n: variants.length })
    for (const geos of variants) { const lod = geos.map(g => { const p = new Pool(g, m.color); this.group.add(p.mesh); return p }), sh = cast ? [new Pool(geos[1], m.depth), new Pool(geos[Math.min(2, geos.length - 1)], m.depth)] : []; if (cast && geos.length > 3) sh.push(new Pool(geos[geos.length - 1], m.depth)); /* the third: small pieces in the wide map */ sh.forEach((p, i) => this.shade[Math.min(i, 1)].add(p.mesh)); if (cast) { while (sh.length < 3) sh.push(sh[1]); const far = new Pool(geos[Math.min(2, geos.length - 1)], m.depth); /* the fourth: what is small or away from the middle of the near map */ sh.push(far); this.shade[0].add(far.mesh) } this.vars.push({ lod, sh, cuts, bs: geos[0].boundingSphere!, src: geos[Math.min(1, geos.length - 1)], col, rock }) }
  }
  source(id: string, variant = 0) { const k = this.kinds.get(id)!; return this.vars[k.base + variant % k.n].src }
  variants(id: string) { return this.kinds.get(id)?.n ?? 0 }
  add(id: string, variant: number, pos: Vector3, s: number, q: Quaternion, seed = Math.random(), col = -1, jitter = .18) {
    const k = this.kinds.get(id)!, v = k.base + variant % k.n, V = this.vars[v], r = rng((seed * 1e6) | 0), h = hex(V.col[(col < 0 ? Math.floor(seed * 997) : col) % V.col.length]), l = 1 + (r() - .5) * jitter * 2
    _v.copy(V.bs.center).multiplyScalar(s).applyQuaternion(q).add(pos)
    const it: Item = { v, x: pos.x, y: pos.y, z: pos.z, s, q: q.clone(), c: [h[0] * l * (1 + (r() - .5) * jitter), h[1] * l, h[2] * l * (1 + (r() - .5) * jitter)], seed, cx: _v.x, cy: _v.y, cz: _v.z, r: V.bs.radius * s }
    const key = (Math.floor(it.cx / CELL) + 64) * 256 + Math.floor(it.cz / CELL) + 64; (this.cells.get(key) ?? this.cells.set(key, []).get(key)!).push(it); this.count++; this.dirty = true; return it
  }
  /** Called every frame with the camera, for large pieces that choose their own detail. */
  watch: ((cam: PerspectiveCamera) => void)[] = []
  update(cam: PerspectiveCamera, far = 150) {
    SEABED.view = cam; for (const w of this.watch) w(cam)
    if (this.dirty) { this.cells.forEach(c => c.sort((a, b) => b.r - a.r)); this.dirty = false } // biggest first, so a far cell can be left early
    for (const v of this.vars) for (const l of v.lod) l.n = 0
    this.fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, y, z } = cam.position, zoom = 1 / Math.tan(cam.fov * Math.PI / 360) / 1.73, b = zoom * this.lodBias
    const R = Math.ceil(far / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const c = this.cells.get((ci + i + 64) * 256 + cj + j + 64); if (!c) continue; const mx = (ci + i + .5) * CELL, mz = (cj + j + .5) * CELL; if (Math.hypot(mx - x, mz - z) > far + CELL) continue
      this.sp.center.set(mx, y, mz); this.sp.radius = CELL * .72 + 6; const f2 = this.fr.planes; let out = false; for (let p = 0; p < 4; p++) if (Math.abs(f2[p].normal.y) < .5 && f2[p].distanceToPoint(this.sp.center) < -this.sp.radius - Math.abs(f2[p].normal.y) * 60) { out = true; break } if (out) continue
      const near = Math.max(.1, Math.hypot(Math.max(0, Math.abs(mx - x) - CELL / 2), Math.max(0, Math.abs(mz - z) - CELL / 2)) - 3)
      for (const it of c) {
        if (it.r / near * b < .0046) break; const V = this.vars[it.v], cut = V.cuts, end = cut[cut.length - 1], d = Math.max(Math.hypot(it.cx - x, it.cy - y, it.cz - z) - it.r * .5, .1); if (d > far) continue; const k = it.r / d * b; if (k < end * FADE) continue
        this.sp.center.set(it.cx, it.cy, it.cz); this.sp.radius = it.r + (V.rock ? 0 : Math.min(4, it.r + 1.5)); if (!this.fr.intersectsSphere(this.sp)) continue
        let l = 0; while (l < V.lod.length - 1 && k <= cut[l]) l++; V.lod[l].push(it, it.s * (k < end ? (k / end - FADE) / (1 - FADE) : 1))
      }
    }
    this.drawn = 0; this.tris = 0; for (const v of this.vars) for (const l of v.lod) { l.flush(); this.drawn += l.n; this.tris += l.n * l.tris }
  }
  aim: ((which: 0 | 1, c: Vector3, half: number) => void) | null = null
  /** Gather what can throw a shadow into a square of half-width `half` about c, seen along the sun. */
  shadow(which: 0 | 1, c: Vector3, sun: Vector3, half: number) {
    this.aim?.(which, c, half); for (const v of this.vars) if (v.sh.length) { if (which) v.sh[1].n = v.sh[2].n = 0; else v.sh[0].n = v.sh[3].n = 0 }
    _x.set(1, 0, 0).addScaledVector(sun, -sun.x).normalize(); _y.crossVectors(sun, _x); const reach = half * 1.42 + 14, small = which ? half * .014 : half * .004, plain = half * .052, near0 = half * .012, near1 = half * half * .10, i0 = Math.floor((c.x - reach) / CELL), i1 = Math.floor((c.x + reach) / CELL), j0 = Math.floor((c.z - reach) / CELL), j1 = Math.floor((c.z + reach) / CELL)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = this.cells.get((i + 64) * 256 + j + 64); if (!l) continue
      for (const it of l) { if (it.r < small) break; const V = this.vars[it.v]; if (!V.sh.length) continue; const dx = it.cx - c.x, dy = it.cy - c.y, dz = it.cz - c.z, h = half * 1.42 + it.r; if (Math.abs(dx * _x.x + dy * _x.y + dz * _x.z) > h || Math.abs(dx * _y.x + dy * _y.y + dz * _y.z) > h || dx * sun.x + dy * sun.y + dz * sun.z < -half * 1.5) continue; V.sh[which ? (it.r < plain ? 2 : 1) : it.r < near0 || dx * dx + dy * dy + dz * dz > near1 ? 3 : 0].push(it, it.s) } }
    let t = 0; for (const v of this.vars) if (v.sh.length) for (const p of which ? (v.sh[1] === v.sh[2] ? [v.sh[1]] : [v.sh[1], v.sh[2]]) : [v.sh[0], v.sh[3]]) { p.flush(); t += p.n * p.tris } this.shTris[which] = t
  }
  stats() { return this.vars.map((v, i) => `${i} ${v.lod.map(l => l.tris).join('/')}`).join('  ') }
}

/** The rock pieces, as kinds of their own: four levels each, and a skin that matches the ground. */
export function addRocks(S: Scatter, pieces: RockPiece[], m: { color: ShaderMaterial; depth: ShaderMaterial }) { for (const id of new Set(pieces.map(p => p.id))) S.define(id, pieces.filter(p => p.id === id).map(p => p.lod), m, [.62, .22, .085, .016], [0xffffff, 0xf4ecdf, 0xe6e6ea, 0xfff6ea, 0xe8dccb, 0xf0f4f0], true, true) }
