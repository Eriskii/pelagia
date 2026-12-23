import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PerspectiveCamera, Texture, WebGLRenderer } from 'three'
import { SPECIES, type Species } from '../fish/registry'
import { bakeSkin, warmPainters, type Skin } from '../fish/kit/bake'
import { fishMaterials, type FishMats, type RigKind } from '../fish/kit/material'
import { makeJellies, type Jellies } from '../fish/jelly'

/** A few dozen triangles that keep the silhouette and colours of a fish a few pixels long. */
function micro(g: BufferGeometry, R = 5): BufferGeometry {
  const P = g.attributes.position.array, rig = g.attributes.aRig.array, n = P.length / 3, pick: number[] = []; let lo = 9, hi = -9
  for (let i = 0; i < n; i++) if (rig[i * 4 + 1] < .5) { lo = Math.min(lo, P[i * 3 + 2]); hi = Math.max(hi, P[i * 3 + 2]) }
  const body: number[] = []; for (let i = 0; i < n; i++) if (rig[i * 4 + 1] < .5) body.push(i)
  for (let k = 0; k < R; k++) { // a diamond of four extremes at each station, closing to a point at both ends
    const z = hi - (hi - lo) * k / (R - 1), best = [-1, -1, -1, -1], val = [-9, -9, -9, -9], end = k === 0 || k === R - 1
    for (let w = (hi - lo) * .012; best[0] < 0 || (!end && w < (hi - lo) * .06 && new Set(best).size < 4); w *= 1.6) for (const i of body) if (Math.abs(P[i * 3 + 2] - z) <= w) { const x = P[i * 3], y = P[i * 3 + 1]; [y, x, -y, -x].forEach((v, a) => { if (v > val[a]) { val[a] = v; best[a] = i } }) }
    pick.push(...(end ? [best[0], best[0], best[0], best[0]] : best))
  }
  const idx: number[] = [], tri = (a: number, b: number, c: number) => { const [i, j, k] = [pick[a], pick[b], pick[c]]; if (i !== j && j !== k && i !== k) idx.push(a, b, c) }
  for (let k = 0; k < R - 1; k++) for (let a = 0; a < 4; a++) { const p = k * 4 + a, q = k * 4 + (a + 1) % 4; tri(p, p + 4, q); tri(q, p + 4, q + 4) }
  // each fin becomes the largest triangle that fits it, once per face; paired fins are taken a side at a time
  const fin = (part: number, half: number) => {
    const all: number[] = [], lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n; i++) if (Math.round(rig[i * 4 + 1]) === part && P[i * 3] * half >= 0) { all.push(i); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P[i * 3 + a]); hi[a] = Math.max(hi[a], P[i * 3 + a]) } } if (!all.length) return
    const thin = [0, 1, 2].reduce((a, b) => (hi[b] - lo[b] < hi[a] - lo[a] ? b : a)), N = g.attributes.normal.array
    for (const side of [1, -1]) {
      const v = all.filter(i => N[i * 3 + thin] * side >= -.05); if (v.length < 3) continue; const far = (f: (x: number, y: number, z: number) => number) => v.reduce((a, b) => (f(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]) > f(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]) ? b : a)), from = (i: number) => (x: number, y: number, z: number) => Math.hypot(x - P[i * 3], y - P[i * 3 + 1], z - P[i * 3 + 2])
      const a = far(from(v[0])), b = far(from(a)), da = from(a), db = from(b), o = pick.length; pick.push(a, b, far((x, y, z) => da(x, y, z) + db(x, y, z))); idx.push(o, o + 1, o + 2)
    }
  }
  fin(4, 0); fin(1, 0); if (R > 5) { fin(3, 0); fin(10, 0); for (const k of [5, 6, 9]) for (const h of [1, -1]) fin(k, h) }
  const o = new BufferGeometry(); for (const k in g.attributes) { const s = g.attributes[k], w = s.itemSize, a = new Float32Array(pick.length * w); pick.forEach((v, i) => { for (let c = 0; c < w; c++) a[i * w + c] = s.array[v * w + c] }); o.setAttribute(k, new BufferAttribute(a, w)) }
  // fix winding so every facet looks outward
  const p = o.attributes.position.array, N = o.attributes.normal.array; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; const d = (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]); if (d < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t } }
  o.setIndex(idx); return o
}

class Lod {
  g = new InstancedBufferGeometry(); mesh: Mesh; n = 0; cap = 32; b: Float32Array[] = []; tris: number
  constructor(geo: BufferGeometry, m: FishMats, private tint: boolean) {
    this.g.index = geo.index; for (const k in geo.attributes) this.g.setAttribute(k, geo.attributes[k]); this.alloc(); this.tris = geo.index!.count / 3
    this.mesh = new Mesh(this.g, m.color); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.depth = m.depth
  }
  alloc() { const names = ['iA', 'iQ', 'iB', 'iC', ...(this.tint ? ['iD'] : [])]; names.forEach((k, i) => { const a = new Float32Array(this.cap * 4); if (this.b[i]) a.set(this.b[i]); this.b[i] = a; const at = new InstancedBufferAttribute(a, 4); at.setUsage(DynamicDrawUsage); this.g.setAttribute(k, at) }) }
  flush() { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const k of ['iA', 'iQ', 'iB', 'iC']) { const a = this.g.getAttribute(k) as InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true } }
}
const FR = new Frustum(), M4 = new Matrix4()
export const EYE = { x: 0, y: 0, z: 0, px: 900, bias: 1 }
export function aimPools(cam: PerspectiveCamera, px: number, bias: number) { FR.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); EYE.x = cam.position.x; EYE.y = cam.position.y; EYE.z = cam.position.z; EYE.px = px; EYE.bias = bias }

/** Anything that can put an animal on screen. */
export interface Drawer { push(x: number, y: number, z: number, L: number, qx: number, qy: number, qz: number, qw: number, phase: number, amp: number, turn: number, pitch: number, spread: number, mouth: number, seed: number, glow: number): void; begin(): void; end(): void }
/** Jellies through the same door: phase counts pulses, and turn, pitch and spread carry the drift in m/s that arms and threads stream away from. */
export class JellyPool implements Drawer {
  j: Jellies; n = 0; constructor(public sp: Species, private cap: number, detail = 1) { this.j = makeJellies(cap, sp.jelly!, detail); this.j.mesh.visible = false }
  begin() { this.n = 0 }
  push(x: number, y: number, z: number, L: number, qx: number, qy: number, qz: number, qw: number, phase: number, _a: number, vx: number, vy: number, vz: number, _m: number, _s: number, glow: number) {
    if (this.n >= this.cap) return; const P = FR.planes, r = L * (this.sp.jelly === 'nettle' ? 4.5 : 1.2) + .5; for (let i = 0; i < 5; i++) { const p = P[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return }
    const o = this.n++ * 4, R = L / 2, { a, b, c } = this.j; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = R; b[o] = 2 * (qx * qz + qw * qy); b[o + 1] = 2 * (qy * qz - qw * qx); b[o + 2] = 1 - 2 * (qx * qx + qy * qy); b[o + 3] = phase; c[o] = vx / R; c[o + 1] = vy / R; c[o + 2] = vz / R; c[o + 3] = Math.max(0, glow)
  }
  end() { this.j.flush(this.n) }
}
const FINNED = new Set<string>(['fish', 'eel', 'shark', 'whale', 'ray', 'mola', 'turtle'])
/** The meshes a species is drawn with, nearest first. Animals a few pixels long only keep their outline. */
export function lodMeshes(sp: Species, qs?: number[]) {
  const big = sp.size > 2.4, geos = (qs ?? (big ? [.7, .2, .05] : [.32, .07, .015])).map(q => sp.mesh(q))
  if (!qs) geos.push(FINNED.has(sp.rig) ? micro(geos[2], sp.rig === 'fish' ? 5 : 9) : sp.mesh(big ? .012 : .015)); return geos
}
/** All fish of one species, drawn in four levels of detail. */
export class Pool implements Drawer {
  lods: Lod[]; skin: Skin; skinId = 0; mats: FishMats; seen = 0
  constructor(public sp: Species, r: WebGLRenderer, det: Texture, tex: number, qs?: number[]) {
    const geos = lodMeshes(sp, qs)
    this.skin = bakeSkin(r, geos[0], { paint: sp.paint, size: [tex * sp.tex[0], tex * sp.tex[1]], seed: 1, skin: 0 }); this.mats = fishMaterials(sp.rig as Exclude<RigKind, 'jelly'>, this.skin, sp.look, det); this.lods = geos.map(g => new Lod(g, this.mats, !!sp.look.tint))
  }
  begin() { for (const l of this.lods) l.n = 0; this.seen = 0 }
  push(x: number, y: number, z: number, L: number, qx: number, qy: number, qz: number, qw: number, phase: number, amp: number, turn: number, pitch: number, spread: number, mouth: number, seed: number, glow: number) {
    const dx = x - EYE.x, dy = y - EYE.y, dz = z - EYE.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), px = L * EYE.px / Math.max(d - L * .4, .05); if (px < 1.6 || d > 210) return
    const P = FR.planes, r = L * .8 + 1.2; for (let i = 0; i < 5; i++) { const p = P[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return }
    const b = px * EYE.bias, k = b > 200 ? 0 : b > 66 ? 1 : b > 19 ? 2 : 3, l = this.lods[Math.min(k, this.lods.length - 1)]; if (l.n >= l.cap) { l.cap *= 2; l.g.dispose(); l.alloc() }
    const o = l.n++ * 4, [A, Q, B, C] = l.b; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = L; Q[o] = qx; Q[o + 1] = qy; Q[o + 2] = qz; Q[o + 3] = qw; B[o] = phase; B[o + 1] = amp; B[o + 2] = turn; B[o + 3] = pitch; C[o] = spread; C[o + 1] = mouth; C[o + 2] = seed; C[o + 3] = glow; this.seen++
  }
  end() { for (const l of this.lods) l.flush() }
}
export class Pools {
  group = new Group(); map = new Map<string, Pool>(); jel = new Map<string, JellyPool>(); drawn = 0; tris = 0
  constructor(private r: WebGLRenderer, private det: Texture, private casters: Set<Mesh>, private tex: number) { warmPainters(r, Object.values(SPECIES).filter(s => s.rig !== 'jelly').map(s => s.paint)) }
  get(id: string): Pool { let p = this.map.get(id); if (p) return p; const s = SPECIES[id]; p = new Pool(s, this.r, this.det, s.hero ? (s.tex[0] > 1 ? this.tex : this.tex * 2) : s.size > 1.5 ? this.tex * (s.size > 5 ? 2 : 1) : this.tex); p.lods.forEach((l, i) => { this.group.add(l.mesh); if (i < 3) { this.casters.add(l.mesh); if (s.size < .5) l.mesh.userData.nearOnly = true } }); this.map.set(id, p); return p }
  jelly(id: string, cap = 48): JellyPool { let p = this.jel.get(id); if (!p) { p = new JellyPool(SPECIES[id], cap); this.group.add(p.j.mesh); this.jel.set(id, p) } return p }
  /** Whatever draws this species. */
  any(id: string): Drawer { return SPECIES[id].rig === 'jelly' ? this.jelly(id) : this.get(id) }
  begin() { for (const p of this.map.values()) p.begin(); for (const p of this.jel.values()) p.begin() }
  end() { this.drawn = this.tris = 0; for (const p of this.jel.values()) p.end(); for (const p of this.map.values()) { p.end(); for (const l of p.lods) { this.drawn += l.n; this.tris += l.n * l.tris } } }
}
