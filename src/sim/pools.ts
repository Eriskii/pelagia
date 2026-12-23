import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PerspectiveCamera, Texture, WebGLRenderer } from 'three'
import { SPECIES, type Species } from '../fish/registry'
import { bakeSkin, type Skin } from '../fish/kit/bake'
import { fishMaterials, type FishMats, type RigKind } from '../fish/kit/material'
import { makeJellies, type Jellies } from '../fish/jelly'

/** A dozen-odd triangles that keep the silhouette and colours of a fish a few pixels long. */
function micro(g: BufferGeometry): BufferGeometry {
  const P = g.attributes.position.array, rig = g.attributes.aRig.array, n = P.length / 3, R = 6, pick: number[] = []; let lo = 9, hi = -9
  for (let i = 0; i < n; i++) if (rig[i * 4 + 1] < .5) { lo = Math.min(lo, P[i * 3 + 2]); hi = Math.max(hi, P[i * 3 + 2]) }
  for (let k = 0; k < R; k++) { const z = hi - (hi - lo) * (.03 + .94 * k / (R - 1)), w = (hi - lo) * .035; const best = [-1, -1, -1, -1], val = [-9, -9, -9, -9]; for (let i = 0; i < n; i++) if (rig[i * 4 + 1] < .5 && Math.abs(P[i * 3 + 2] - z) < w) { const x = P[i * 3], y = P[i * 3 + 1]; [y, x, -y, -x].forEach((v, a) => { if (v > val[a]) { val[a] = v; best[a] = i } }) } if (best.some(b => b < 0)) continue; pick.push(...best) }
  const idx: number[] = [], rings = pick.length / 4; for (let k = 0; k < rings - 1; k++) for (let a = 0; a < 4; a++) { const p = k * 4 + a, q = k * 4 + (a + 1) % 4; idx.push(p, p + 4, q, q, p + 4, q + 4) }
  const fin = (part: number, side: number) => { let a = -1, b = -1, r = -1, ay = -9, by = 9, rz = -9; for (let i = 0; i < n; i++) if (Math.round(rig[i * 4 + 1]) === part && g.attributes.normal.array[i * 3] * side >= -.05) { const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y > ay) { ay = y; a = i } if (y < by) { by = y; b = i } if (z > rz) { rz = z; r = i } } if (a >= 0 && b >= 0 && r >= 0) { const o = pick.length; pick.push(r, a, b); side > 0 ? idx.push(o, o + 2, o + 1) : idx.push(o, o + 1, o + 2) } }
  for (const s of [1, -1]) { fin(4, s); fin(1, s) }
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
/** All fish of one species, drawn in four levels of detail. */
export class Pool implements Drawer {
  lods: Lod[]; skin: Skin; skinId = 0; mats: FishMats; seen = 0
  constructor(public sp: Species, r: WebGLRenderer, det: Texture, tex: number, qs?: number[]) {
    const big = sp.size > 2.4, geos = (qs ?? (big ? [.7, .2, .05, .012] : [.32, .07, .015])).map(q => sp.mesh(q)); if (!qs && !big && (sp.rig === 'fish')) geos.push(micro(geos[2]))
    this.skin = bakeSkin(r, sp.mesh(qs ? qs[0] : .4), { paint: sp.paint, size: [tex * sp.tex[0], tex * sp.tex[1]], seed: 1, skin: 0 }); this.mats = fishMaterials(sp.rig as Exclude<RigKind, 'jelly'>, this.skin, sp.look, det); this.lods = geos.map(g => new Lod(g, this.mats, !!sp.look.tint))
  }
  begin() { for (const l of this.lods) l.n = 0; this.seen = 0 }
  push(x: number, y: number, z: number, L: number, qx: number, qy: number, qz: number, qw: number, phase: number, amp: number, turn: number, pitch: number, spread: number, mouth: number, seed: number, glow: number) {
    const dx = x - EYE.x, dy = y - EYE.y, dz = z - EYE.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), px = L * EYE.px / Math.max(d - L * .4, .05); if (px < 1.6 || d > 210) return
    const P = FR.planes, r = L * .8 + 1.2; for (let i = 0; i < 5; i++) { const p = P[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return }
    const b = px * EYE.bias, k = b > 170 ? 0 : b > 55 ? 1 : b > 17 ? 2 : 3, l = this.lods[Math.min(k, this.lods.length - 1)]; if (l.n >= l.cap) { l.cap *= 2; l.g.dispose(); l.alloc() }
    const o = l.n++ * 4, [A, Q, B, C] = l.b; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = L; Q[o] = qx; Q[o + 1] = qy; Q[o + 2] = qz; Q[o + 3] = qw; B[o] = phase; B[o + 1] = amp; B[o + 2] = turn; B[o + 3] = pitch; C[o] = spread; C[o + 1] = mouth; C[o + 2] = seed; C[o + 3] = glow; this.seen++
  }
  end() { for (const l of this.lods) l.flush() }
}
export class Pools {
  group = new Group(); map = new Map<string, Pool>(); jel = new Map<string, JellyPool>(); drawn = 0; tris = 0
  constructor(private r: WebGLRenderer, private det: Texture, private casters: Set<Mesh>, private tex: number) {}
  get(id: string): Pool { let p = this.map.get(id); if (p) return p; const s = SPECIES[id]; p = new Pool(s, this.r, this.det, s.hero ? (s.tex[0] > 1 ? this.tex : this.tex * 2) : s.size > 1.5 ? this.tex * (s.size > 5 ? 2 : 1) : this.tex); p.lods.forEach((l, i) => { this.group.add(l.mesh); if (i < 3) { this.casters.add(l.mesh); if (s.size < .5) l.mesh.userData.nearOnly = true } }); this.map.set(id, p); return p }
  jelly(id: string, cap = 48): JellyPool { let p = this.jel.get(id); if (!p) { p = new JellyPool(SPECIES[id], cap); this.group.add(p.j.mesh); this.jel.set(id, p) } return p }
  /** Whatever draws this species. */
  any(id: string): Drawer { return SPECIES[id].rig === 'jelly' ? this.jelly(id) : this.get(id) }
  begin() { for (const p of this.map.values()) p.begin(); for (const p of this.jel.values()) p.begin() }
  end() { this.drawn = this.tris = 0; for (const p of this.jel.values()) p.end(); for (const p of this.map.values()) { p.end(); for (const l of p.lods) { this.drawn += l.n; this.tris += l.n * l.tris } } }
}
