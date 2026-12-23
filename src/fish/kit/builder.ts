import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute, Vector3, Box3, Sphere } from 'three'

export type V3 = [number, number, number]
export const PART = { body: 0, dorsal: 1, dorsal2: 2, anal: 3, caudal: 4, pectoral: 5, pelvic: 6, eye: 7, mouth: 8, extra: 9, extra2: 10 } as const

/** Everything a vertex can say about itself. Positions are in body lengths: +z forward, +y up. */
export interface Vert {
  p: V3
  uv: [number, number]
  s?: number          // 0 snout → 1 tail tip, drives the swimming wave
  part?: number
  flex?: number       // 0 at a fin's root → 1 at its tip
  x?: number          // spare rig channel
  pivot?: V3; axis?: V3; morph?: V3
  pt?: [number, number, number, number]  // painter coordinates: a, b, arc length, side
  n?: V3              // optional explicit normal
}
export interface GridOpts { wrapU?: boolean; wrapV?: boolean; flip?: boolean }

export const v3 = {
  add: (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k],
  mad: (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  mix: (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: V3) => Math.hypot(a[0], a[1], a[2]),
  norm: (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] },
  rot: (a: V3, axis: V3, ang: number): V3 => {
    const c = Math.cos(ang), s = Math.sin(ang), d = v3.dot(a, axis) * (1 - c), x = v3.cross(axis, a)
    return [a[0] * c + x[0] * s + axis[0] * d, a[1] * c + x[1] * s + axis[1] * d, a[2] * c + x[2] * s + axis[2] * d]
  },
}

export class MeshBuilder {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; rig: number[] = []; piv: number[] = []; axis: number[] = []; morph: number[] = []; pt: number[] = []; idx: number[] = []
  get count() { return this.pos.length / 3 }

  push(v: Vert) {
    this.pos.push(...v.p); this.nrm.push(...(v.n ?? [0, 0, 0])); this.uv.push(...v.uv)
    this.rig.push(v.s ?? 0.5 - v.p[2], v.part ?? 0, v.flex ?? 0, v.x ?? 0)
    this.piv.push(...(v.pivot ?? [0, 0, 0])); this.axis.push(...(v.axis ?? [0, 0, 0])); this.morph.push(...(v.morph ?? [0, 0, 0]))
    this.pt.push(...(v.pt ?? [0, 0, 0, 0]))
    return this.count - 1
  }

  /** Build a (nu+1)×(nv+1) sheet from a function of (u,v) and give it smooth normals. */
  grid(nu: number, nv: number, fn: (u: number, v: number, i: number, j: number) => Vert, o: GridOpts = {}) {
    const base = this.count, cu = o.wrapU ? nu : nu + 1, cv = o.wrapV ? nv : nv + 1
    const vs: Vert[] = []
    for (let i = 0; i < cu; i++) for (let j = 0; j < cv; j++) { const v = fn(i / nu, j / nv, i, j); vs.push(v); this.push(v) }
    const at = (i: number, j: number) => (i % (o.wrapU ? nu : nu + 1)) * cv + (j % (o.wrapV ? nv : nv + 1))
    const N = new Float64Array(vs.length * 3)
    const tri = (a: number, b: number, c: number) => {
      if (o.flip) [b, c] = [c, b]
      const A = vs[a].p, B = vs[b].p, C = vs[c].p
      const n = v3.cross(v3.sub(B, A), v3.sub(C, A))
      if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-24) return
      this.idx.push(base + a, base + b, base + c)
      // angle-ish weighting: normalise by area root so slivers do not dominate
      const l = Math.sqrt(v3.len(n)) || 1
      for (const q of [a, b, c]) { N[q * 3] += n[0] / l; N[q * 3 + 1] += n[1] / l; N[q * 3 + 2] += n[2] / l }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
      // split along the shorter diagonal for smoother curvature
      const d1 = v3.len(v3.sub(vs[a].p, vs[c].p)), d2 = v3.len(v3.sub(vs[b].p, vs[d].p))
      if (d1 <= d2) { tri(a, b, c); tri(a, c, d) } else { tri(a, b, d); tri(b, c, d) }
    }
    // weld normals across coincident vertices of this sheet (poles, seams)
    const map = new Map<string, number[]>()
    vs.forEach((v, k) => { const key = `${Math.round(v.p[0] * 1e5)},${Math.round(v.p[1] * 1e5)},${Math.round(v.p[2] * 1e5)}`; const l = map.get(key); l ? l.push(k) : map.set(key, [k]) })
    for (const l of map.values()) if (l.length > 1) {
      let x = 0, y = 0, z = 0; for (const k of l) { x += N[k * 3]; y += N[k * 3 + 1]; z += N[k * 3 + 2] }
      if (x * x + y * y + z * z > 1e-20) for (const k of l) { N[k * 3] = x; N[k * 3 + 1] = y; N[k * 3 + 2] = z }
    }
    vs.forEach((v, k) => {
      if (v.n) return
      const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1
      for (let q = 0; q < 3; q++) this.nrm[(base + k) * 3 + q] = N[k * 3 + q] / l
    })
    return { base, at: (i: number, j: number) => base + at(i, j), nu, nv }
  }

  normalAt(i: number): V3 { return [this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]] }
  setNormal(i: number, n: V3) { this.nrm[i * 3] = n[0]; this.nrm[i * 3 + 1] = n[1]; this.nrm[i * 3 + 2] = n[2] }

  /** Append a mirrored (x → −x) copy of vertices from `from` onward. */
  mirror(from: number, idxFrom: number) {
    const n = this.count, off = n - from, ni = this.idx.length
    const m = (a: number[], i: number, k: number) => { a.push(-a[i * k], a[i * k + 1], a[i * k + 2]) }
    for (let i = from; i < n; i++) {
      m(this.pos, i, 3); m(this.nrm, i, 3); m(this.piv, i, 3); m(this.morph, i, 3)
      this.axis.push(this.axis[i * 3], -this.axis[i * 3 + 1], -this.axis[i * 3 + 2])
      this.uv.push(this.uv[i * 2], this.uv[i * 2 + 1])
      this.rig.push(...this.rig.slice(i * 4, i * 4 + 4)); this.pt.push(...this.pt.slice(i * 4, i * 4 + 4))
    }
    for (let i = idxFrom; i < ni; i += 3) this.idx.push(this.idx[i] + off, this.idx[i + 2] + off, this.idx[i + 1] + off)
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setAttribute('aRig', new Float32BufferAttribute(this.rig, 4))
    g.setAttribute('aPivot', new Float32BufferAttribute(this.piv, 3))
    g.setAttribute('aAxis', new Float32BufferAttribute(this.axis, 3))
    g.setAttribute('aMorph', new Float32BufferAttribute(this.morph, 3))
    g.setAttribute('aPt', new Float32BufferAttribute(this.pt, 4))
    g.setIndex(new Uint32BufferAttribute(this.idx, 1))
    g.boundingBox = new Box3().setFromArray(this.pos); g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere())
    return g
  }
}

/** Rectangle of the texture atlas [u0,v0,u1,v1]. */
export type Rect = [number, number, number, number]
export const ruv = (r: Rect, u: number, v: number): [number, number] => [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v]

export interface SheetOpts {
  part: number; rect: Rect; nt: number; nr: number
  /** surface point for t (across the fin) and r (0 root → 1 edge) */
  P: (t: number, r: number) => V3
  thick: (t: number, r: number) => number
  rootNormal?: (t: number, side: number, p: V3) => V3   // body normal to melt into at the root
  rootBlend?: number; /** keep the body's own normal up to here, for fins that grow out of the flesh */ rootHold?: number
  pivot?: V3; axis?: V3; s?: (p: V3) => number
  rBias?: number
  sideUV?: Rect      // separate paint for the second face
  flexMul?: number
  xchan?: (t: number, r: number) => number
}
/** A fin: two faces with a lens cross-section, closed at its edges. */
export function finSheet(b: MeshBuilder, o: SheetOpts) {
  const e = 1e-3
  const N = (t: number, r: number): V3 => {
    const a = v3.sub(o.P(Math.min(t + e, 1), r), o.P(Math.max(t - e, 0), r)), c = v3.sub(o.P(t, Math.min(r + e, 1)), o.P(t, Math.max(r - e, 0)))
    return v3.norm(v3.cross(a, c))
  }
  for (const side of [1, -1]) {
    const g = b.grid(o.nt, o.nr, (t, r0) => {
      const r = Math.pow(r0, o.rBias ?? 1)
      const c = o.P(t, r), n = N(t, r)
      const edge = Math.sqrt(Math.max(0, Math.min(1, Math.min(t, 1 - t) * 14))) // knife edges front and back
      const h = o.thick(t, r) * edge
      const p = v3.mad(c, n, h * side)
      const rect = side < 0 && o.sideUV ? o.sideUV : o.rect
      return { p, uv: ruv(rect, t, r), part: o.part, flex: r * (o.flexMul ?? 1), s: o.s ? o.s(p) : undefined, pivot: o.pivot, axis: o.axis, pt: [t, r, 0, side], x: o.xchan?.(t, r) }
    }, { flip: side < 0 })
    if (o.rootNormal) {
      const rb = o.rootBlend ?? 0.12, hold = o.rootHold ?? 0
      for (let i = 0; i <= o.nt; i++) for (let j = 0; j <= o.nr; j++) {
        const r = Math.pow(j / o.nr, o.rBias ?? 1); if (r > rb) break
        const k = Math.min(1, 1 - (r - hold) / (rb - hold)), id = g.at(i, j), w = hold ? k * k * (3 - 2 * k) : k * k * 0.85
        b.setNormal(id, v3.norm(v3.mix(b.normalAt(id), o.rootNormal(i / o.nt, side, [b.pos[id * 3], b.pos[id * 3 + 1], b.pos[id * 3 + 2]]), w)))
      }
    }
  }
}

export interface EyeOpts { center: V3; normal: V3; radius: number; bulge: number; rect: Rect; seg?: number; s?: number; up?: V3 }
/** A domed eyeball; its flat texture disc is painted as iris + pupil. */
export function eye(b: MeshBuilder, o: EyeOpts) {
  const n = v3.norm(o.normal), up0: V3 = o.up ?? [0, 1, 0]
  const right = v3.norm(v3.cross(up0, n)), up = v3.cross(n, right), seg = o.seg ?? 28, fw = right[2] < -.2 ? -1 : 1 // painter x points forward on both sides of the head
  b.grid(Math.round(seg / 2), seg, (r, a) => {
    const th = a * Math.PI * 2, q = r * 1.18 // go past the rim so the socket never gaps
    const rr = Math.min(q, 1), h = Math.sqrt(Math.max(0, 1 - rr * rr * 0.96)) * o.bulge - (q > 1 ? (q - 1) * 3 * o.bulge : 0)
    const x = Math.cos(th) * q * o.radius, y = Math.sin(th) * q * o.radius
    const p = v3.mad(v3.mad(v3.mad(o.center, right, x), up, y), n, h * o.radius)
    return { p, uv: ruv(o.rect, 0.5 + Math.cos(th) * fw * r * 0.49, 0.5 + Math.sin(th) * r * 0.49), part: PART.eye, s: o.s, x: (o.rect[2] - o.rect[0]) * .42, pt: [Math.cos(th) * fw * q, Math.sin(th) * q, 0, Math.sign(n[0]) || 1] }
  }, { wrapV: true })
}

export const tmpV = new Vector3()
