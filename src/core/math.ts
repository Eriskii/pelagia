import { Vector3, Quaternion, MathUtils } from 'three'
export const clamp = MathUtils.clamp
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smooth = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt)
export const TAU = Math.PI * 2

/** Deterministic RNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Object.assign(f, {
    range: (lo: number, hi: number) => lo + (hi - lo) * f(),
    int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * f()),
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(f() * arr.length)],
    gauss: () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(TAU * f()),
  })
}
export type RNG = ReturnType<typeof rng>

/** Monotone cubic (Fritsch–Carlson) through [x,y] control points: smooth with no overshoot. */
export function curve(pts: [number, number][]) {
  const n = pts.length
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  const d: number[] = [], m: number[] = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]))
  m[0] = d[0]; m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0
    else {
      const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]), w2 = xs[i + 1] - xs[i] + 2 * (xs[i] - xs[i - 1])
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t
    return ys[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + ys[i + 1] * (-2 * t3 + 3 * t2) + h * m[i + 1] * (t3 - t2)
  }
}
export type Curve = (x: number) => number

// ---- CPU value noise used for terrain & placement
const P = new Uint8Array(512)
{ const r = rng(1337); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++) P[i] = p[i & 255] }
const G2: [number, number][] = [...Array(16)].map((_, i) => [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)])
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
export function noise2(x: number, y: number) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y
  const xi = X & 255, yi = Y & 255, u = fade(fx), v = fade(fy)
  const g = (ix: number, iy: number, dx: number, dy: number) => { const q = G2[P[P[ix & 255] + (iy & 255)] & 15]; return q[0] * dx + q[1] * dy }
  return 1.5 * lerp(lerp(g(xi, yi, fx, fy), g(xi + 1, yi, fx - 1, fy), u), lerp(g(xi, yi + 1, fx, fy - 1), g(xi + 1, yi + 1, fx - 1, fy - 1), u), v)
}
export function fbm2(x: number, y: number, oct = 5, gain = 0.5) {
  let a = 0.5, s = 0
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); const nx = x * 1.62 - y * 1.21 + 13.7; y = x * 1.21 + y * 1.62 - 7.1; x = nx; a *= gain }
  return s
}
export function ridged2(x: number, y: number, oct = 5) {
  let a = 0.5, s = 0
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise2(x, y)); s += a * n * n; const nx = x * 1.62 - y * 1.21 + 3.1; y = x * 1.21 + y * 1.62 + 9.4; x = nx; a *= 0.5 }
  return s
}

const _f = new Vector3(), _r = new Vector3(), _u = new Vector3()
/** Orientation with +Z = forward, +Y ≈ up, then rolled around forward. */
export function lookQuat(q: Quaternion, fwd: Vector3, roll = 0, up?: Vector3) {
  _f.copy(fwd).normalize()
  _r.crossVectors(up ?? _u.set(0, 1, 0), _f)
  if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0)
  _r.normalize()
  _u.crossVectors(_f, _r)
  // basis columns: x=_r, y=_u, z=_f
  const m00 = _r.x, m01 = _u.x, m02 = _f.x, m10 = _r.y, m11 = _u.y, m12 = _f.y, m20 = _r.z, m21 = _u.z, m22 = _f.z
  const tr = m00 + m11 + m22
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q.set((m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s) }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q.set(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s) }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q.set((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s) }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q.set((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s) }
  if (roll) { const h = roll * 0.5, sz = Math.sin(h), cz = Math.cos(h), { x, y, z, w } = q; q.set(x * cz + y * sz, y * cz - x * sz, z * cz + w * sz, w * cz - z * sz) }
  return q.normalize()
}
