import { Prop, f3, lerp, n3, rng, sat, smooth, TAU, v3, type RNG, type V3 } from './meshing'
export { Prop, f3, lerp, n3, rng, sat, smooth, TAU, v3, type RNG, type V3 }

/** Vertex colour with an extra pair: tip (1 new growth … −1 old, filmed with algae) and own (1 = this colour stands by itself). */
export interface Paint { c?: V3 | number; tip?: number; ao?: number; sway?: number; glow?: number; own?: number }
const W3: V3 = [1, 1, 1]
export function put(o: Prop, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, q: Paint) {
  const c = q.c ?? W3; o.p.push(x, y, z); o.n.push(nx, ny, nz); o.uv.push(u, v); typeof c === 'number' ? o.c.push(c, c, c, q.ao ?? 1) : o.c.push(c[0], c[1], c[2], q.ao ?? 1); o.s.push(q.sway ?? 0, q.glow ?? 0); o.x.push(q.tip ?? 0, q.own ?? 0); return o.p.length / 3 - 1
}
export const dirIn = (r: RNG, d: V3, spread: number, min = 0): V3 => { const a = r() * TAU, k = min + (spread - min) * Math.sqrt(r()), up: V3 = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x = v3.norm(v3.cross(up, d)), y = v3.cross(d, x), s = Math.sin(k); return v3.norm([d[0] * Math.cos(k) + (x[0] * Math.cos(a) + y[0] * Math.sin(a)) * s, d[1] * Math.cos(k) + (x[1] * Math.cos(a) + y[1] * Math.sin(a)) * s, d[2] * Math.cos(k) + (x[2] * Math.cos(a) + y[2] * Math.sin(a)) * s]) }
/** A path of n steps from a along d that wanders and turns toward the light. */
export const grow = (a: V3, d: V3, len: number, n: number, up: number, wob: number, r: RNG) => { const p: V3[] = [a]; let q = a, e = d; const s = len / n; for (let i = 0; i < n; i++) { e = v3.norm([e[0] + (r() - .5) * wob, e[1] + up / n + (r() - .5) * wob, e[2] + (r() - .5) * wob]); q = [q[0] + e[0] * s, q[1] + e[1] * s, q[2] + e[2] * s]; p.push(q) } return p }
export const along = (p: V3[], t: number): V3 => { const f = sat(t) * (p.length - 1), i = Math.min(p.length - 2, f | 0), k = f - i, a = p[i], b = p[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] }
const resample = (p: V3[], n: number) => p.length - 1 === n ? p : [...Array(n + 1)].map((_, i) => along(p, i / n))

export interface Limb { rad: (t: number) => number; seg: number; steps?: number; paint?: (t: number, a: number) => Paint; lump?: (t: number, a: number) => number; cap?: 'round' | 'open' | 'flat'; flat?: number; axis?: V3; uvs?: [number, number] }
/** A tube along a path: `flat` squashes it across `axis` into a blade; round ends close with a small dome. */
export function limb(o: Prop, path: V3[], L: Limb) {
  const p = L.steps ? resample(path, L.steps) : path, m = p.length, seg = L.seg, cap = L.cap ?? 'round'; let up: V3 = L.axis ?? [0, 0, 1], prev = -1; const fl = L.flat ?? 1, [us, vs] = L.uvs ?? [1, 4]
  const rings: [V3, number, number, V3][] = p.map((q, i) => { const t = i / (m - 1); return [q, L.rad(t), t, v3.norm(v3.sub(p[Math.min(i + 1, m - 1)], p[Math.max(i - 1, 0)]))] })
  if (cap === 'round' && seg > 3) { const [q, r, , d] = rings[m - 1]; rings.push([v3.mad(q, d, r * .52), r * .80, 1, d]) }
  for (let i = 0; i < rings.length; i++) {
    const [q, r, t, d] = rings[i]; let x = v3.sub(up, v3.mul(d, v3.dot(up, d))); if (v3.len(x) < 1e-3) x = v3.sub([1, 0, 0], v3.mul(d, d[0])); x = v3.norm(x); up = x; const y = v3.cross(d, x), ring = o.count, lean = i === m ? .75 : 0
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, cs = Math.cos(a), sn = Math.sin(a), rr = r * (1 + (L.lump ? L.lump(t, k === seg ? 0 : a) : 0)), ex = cs * rr * fl, ey = sn * rr; let nx = x[0] * cs + y[0] * sn * fl + d[0] * lean, ny = x[1] * cs + y[1] * sn * fl + d[1] * lean, nz = x[2] * cs + y[2] * sn * fl + d[2] * lean; const l = Math.hypot(nx, ny, nz) || 1
      put(o, q[0] + x[0] * ex + y[0] * ey, q[1] + x[1] * ex + y[1] * ey, q[2] + x[2] * ex + y[2] * ey, nx / l, ny / l, nz / l, k / seg * us, t * vs, L.paint ? L.paint(t, a) : {}) }
    if (prev >= 0) for (let k = 0; k < seg; k++) { const a = prev + k, b = ring + k; o.idx.push(a, a + 1, b, a + 1, b + 1, b) }
    prev = ring
  }
  if (cap !== 'open') { const [q, r, , d] = rings[rings.length - 1], k0 = cap === 'flat' ? .05 : seg > 4 ? .38 : 1.0, tip = put(o, q[0] + d[0] * r * k0, q[1] + d[1] * r * k0, q[2] + d[2] * r * k0, d[0], d[1], d[2], .5, vs, L.paint ? L.paint(1, 0) : {}); for (let k = 0; k < seg; k++) o.idx.push(prev + k, prev + k + 1, tip) }
}
/** The cheapest spike there is: n sides, no floor. */
export function spike(o: Prop, a: V3, b: V3, r: number, n: number, root: Paint, tip: Paint) {
  const d = v3.norm(v3.sub(b, a)); let x: V3 = Math.abs(d[1]) < .9 ? [d[2], 0, -d[0]] : [1, 0, 0]; x = v3.norm(v3.sub(x, v3.mul(d, v3.dot(x, d)))); const y = v3.cross(d, x), s = o.count
  for (let k = 0; k < n; k++) { const q = k / n * TAU, c = Math.cos(q), e = Math.sin(q), nx = x[0] * c + y[0] * e, ny = x[1] * c + y[1] * e, nz = x[2] * c + y[2] * e; put(o, a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, k / n, 0, root) }
  const t = put(o, b[0], b[1], b[2], d[0], d[1], d[2], .5, 1, tip); for (let k = 0; k < n; k++) o.idx.push(s + k, s + (k + 1) % n, t)
}
/** A crowded colony seen from far off: one skin over the canopy that rises and falls as if with every branch. */
export function quilt(o: Prop, nu: number, nv: number, f: (k: number, a: number) => V3, amp: number, hi: Paint, lo: Paint, seed = 1) {
  const r = rng(seed * 97 + nv), w = nv + 1, s = o.count, P: V3[] = [], T: number[] = [], num = (v: any, d: number): number => v ?? d
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    if (j === nv) { P.push(P[i * w]); T.push(T[i * w]); continue }
    const t = i === 0 ? .5 : i === nu ? 0 : (i + j) % 2 ? .75 + .4 * r() : .25 * r(), a = (j + (r() - .5) * .3) / nv * TAU, p = f(Math.max(i / nu, .01), a), l = Math.hypot(p[0], p[1] * .8, p[2]) || 1, e = i === nu ? 0 : amp * (i === nu - 1 ? .55 : .9) * (t - .5); P.push([p[0] + p[0] / l * e, p[1] + (p[1] * .8 / l + .25) * e, p[2] + p[2] / l * e]); T.push(t)
  }
  P.forEach((q, e) => { const t = Math.min(T[e], 1), i = Math.floor(e / w), d = v3.norm([q[0], Math.max(q[1], 0) * .8 + .10, q[2]]), y = 1 - i / nu; put(o, q[0], q[1], q[2], d[0], d[1], d[2], (e % w) / nv * 3, i / nu, { c: lerp(num(lo.c, 1), num(hi.c, 1), t), tip: lerp(num(lo.tip, 0), num(hi.tip, 0), t) - (i >= nu - 1 ? .25 : 0), ao: (.45 + .55 * t) * (.55 + .45 * y), sway: hi.sway ?? 0 }) })
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s + i * w + j, b = a + w; if (!i) o.idx.push(a, b + 1, b); else if ((i + j) % 2) o.idx.push(a, a + 1, b, a + 1, b + 1, b); else o.idx.push(a, a + 1, b + 1, a, b + 1, b) }
}
/** A little face looking along n, slightly dished. */
export function disc(o: Prop, c: V3, n: V3, r: number, m: number, mid: Paint, rim: Paint) {
  let x = v3.cross(n, [0, 0, 1]); if (v3.len(x) < .1) x = [1, 0, 0]; x = v3.norm(x); const y = v3.cross(x, n), s = put(o, c[0], c[1], c[2], n[0], n[1], n[2], .5, .5, mid)
  for (let k = 0; k < m; k++) { const a = k / m * TAU, e = Math.cos(a), f = Math.sin(a), d: V3 = [x[0] * e + y[0] * f, x[1] * e + y[1] * f, x[2] * e + y[2] * f], q = v3.mad(v3.mad(c, d, r), n, r * .15), l = v3.norm(v3.mad(n, d, .45)); put(o, q[0], q[1], q[2], l[0], l[1], l[2], 0, 0, rim) }
  for (let k = 0; k < m; k++) o.idx.push(s, s + 1 + (k + 1) % m, s + 1 + k)
}
/** A bead: two short cones base to base. */
export function bead(o: Prop, c: V3, d: V3, l: number, r: number, m: number, root: Paint, tip: Paint) {
  let x: V3 = Math.abs(d[1]) < .9 ? [d[2], 0, -d[0]] : [1, 0, 0]; x = v3.norm(v3.sub(x, v3.mul(d, v3.dot(x, d)))); const y = v3.cross(d, x), s = o.count
  for (let k = 0; k < m; k++) { const a = k / m * TAU, e = Math.cos(a), f = Math.sin(a), n: V3 = [x[0] * e + y[0] * f, x[1] * e + y[1] * f, x[2] * e + y[2] * f]; put(o, c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, n[0], n[1], n[2], k / m, .5, root) }
  const a = v3.mad(c, d, l), b = v3.mad(c, d, -l * .8), t = put(o, a[0], a[1], a[2], d[0], d[1], d[2], .5, 1, tip), u = put(o, b[0], b[1], b[2], -d[0], -d[1], -d[2], .5, 0, root); for (let k = 0; k < m; k++) o.idx.push(s + k, s + (k + 1) % m, t, s + (k + 1) % m, s + k, u)
}
export interface Skin { paint?: (u: number, v: number, p: V3) => Paint; wrap?: boolean; flip?: boolean; two?: number; uv?: (u: number, v: number) => [number, number] }
/** A sheet of nu×nv cells. Each point is worked out once and normals come from its neighbours, so rich shapes stay cheap. `two` gives it a back, that far behind. */
export function skin(o: Prop, nu: number, nv: number, f: (u: number, v: number) => V3, S: Skin = {}) {
  const w = nv + 1, P = new Float64Array((nu + 1) * w * 3), at = (i: number, j: number) => (i * w + j) * 3
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { if (S.wrap && j === nv) { const a = at(i, 0), b = at(i, j); P[b] = P[a]; P[b + 1] = P[a + 1]; P[b + 2] = P[a + 2]; continue } const q = f(i / nu, j / nv), b = at(i, j); P[b] = q[0]; P[b + 1] = q[1]; P[b + 2] = q[2] }
  const N = new Float64Array(P.length), sg = S.flip ? -1 : 1
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const a = at(Math.max(i - 1, 0), j), b = at(Math.min(i + 1, nu), j), c = at(i, S.wrap && j === 0 ? nv - 1 : Math.max(j - 1, 0)), d = at(i, S.wrap && j === nv ? 1 : Math.min(j + 1, nv)), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z), k = at(i, j); if (l < 1e-9) { x = 0; y = sg; z = 0; N[k] = 0; N[k + 1] = sg; N[k + 2] = 0 } else { N[k] = x / l * sg; N[k + 1] = y / l * sg; N[k + 2] = z / l * sg }
  }
  if (S.wrap) for (const i of [0, nu]) { let x = 0, y = 0, z = 0, sp = 0; const q = at(i, 0); for (let j = 0; j < nv; j++) { const k = at(i, j); x += N[k]; y += N[k + 1]; z += N[k + 2]; sp += Math.abs(P[k] - P[q]) + Math.abs(P[k + 2] - P[q + 2]) + Math.abs(P[k + 1] - P[q + 1]) } if (sp < 1e-4) { // a pole: every copy shares one normal, borrowed from the next ring
    x = y = z = 0; const i2 = i ? nu - 1 : 1; for (let j = 0; j < nv; j++) { const k = at(i2, j); x += N[k]; y += N[k + 1]; z += N[k + 2] } const l = Math.hypot(x, y, z) || 1; for (let j = 0; j <= nv; j++) { const k = at(i, j); N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l } } }
  for (const side of S.two ? [1, -1] : [1]) {
    const base = o.count, off = S.two ?? 0
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const k = at(i, j), u = i / nu, v = j / nv, q: V3 = [P[k], P[k + 1], P[k + 2]], nx = N[k] * side, ny = N[k + 1] * side, nz = N[k + 2] * side, t = S.uv ? S.uv(u, v) : [u, v] as [number, number], pt = S.paint ? S.paint(u, v, q) : {}; put(o, q[0] + nx * off, q[1] + ny * off, q[2] + nz * off, nx, ny, nz, t[0], t[1], pt) }
    const fl = sg * side > 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * w + j, b = a + w, c = b + 1, d = a + 1; fl ? o.idx.push(a, b, c, a, c, d) : o.idx.push(a, c, b, a, d, c) }
  }
}

const DIRS: V3[] = [[0, 1, 0], [.75, .66, 0], [-.42, .66, .62], [-.42, .66, -.62], [.45, .2, .87], [.45, .2, -.87], [-.98, .2, 0]]
/** Light that never arrives: counts how much coral lies between each vertex and the open water, using a coarse grid of surface area.
    Works the same for every level of detail, because all of them hold about the same area. `floor` darkens what sits close to the rock. */
export function occlude(o: Prop, k = 1, floor = .5, min = .10, G = 18) {
  const n = o.count, P = o.p, I = o.idx; if (!n) return o; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z }
  const s = Math.max(x1 - x0, y1 - y0, z1 - z0) / (G - 2), A = new Float32Array(G * G * G), ox = x0 - s, oy = y0 - s, oz = z0 - s, V = 1 / (s * s * s)
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * .5
    // big triangles are spread over a few points so coarse meshes still fill the grid
    const m = Math.min(6, 1 + Math.floor(Math.sqrt(ar) / s * 1.5)), w = ar * V / (m * m); for (let e = 0; e < m; e++) for (let f = 0; f < m; f++) { let g = (e + .5) / m, h = (f + .5) / m; if (g + h > 1) { g = 1 - g; h = 1 - h } const X = (P[a] + ux * g + vx * h - ox) / s | 0, Y = (P[a + 1] + uy * g + vy * h - oy) / s | 0, Z = (P[a + 2] + uz * g + vz * h - oz) / s | 0; if (X >= 0 && Y >= 0 && Z >= 0 && X < G && Y < G && Z < G) A[X + G * (Y + G * Z)] += w } }
  const N = o.n, C = o.c, st = s * .9
  for (let i = 0; i < n; i++) {
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let sum = 0, wt = 0
    for (const d of DIRS) { const c = .35 + Math.max(0, d[0] * nx + d[1] * ny + d[2] * nz), w = c * (.35 + d[1]); let q = 0, X = (px + nx * s * .8 - ox) / s, Y = (py + ny * s * .8 - oy) / s, Z = (pz + nz * s * .8 - oz) / s
      for (let e = 0; e < 7; e++) { X += d[0] * .9; Y += d[1] * .9; Z += d[2] * .9; const a = X | 0, b = Y | 0, f = Z | 0; if (a < 0 || b < 0 || f < 0 || a >= G || b >= G || f >= G) break; q += A[a + G * (b + G * f)] } sum += Math.exp(-q * st * .5 * k) * w; wt += w }
    const low = lerp(1 - floor, 1, smooth(-.02, .22, py)); C[i * 4 + 3] = Math.max(min, C[i * 4 + 3] * (sum / wt) * low)
  }
  return o
}
/** Star-shaped lobes around a centre: how far the surface lies along direction d. Returns distance and how deep in a seam it is (0…1). */
export function lobed(b: number[][], dx: number, dy: number, dz: number, k: number): [number, number] {
  let m = .02, m2 = .02; for (const c of b) { const t = dx * c[0] + dy * c[1] + dz * c[2], q = t * t - (c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) + c[3] * c[3]; if (q <= 0) continue; const s = t + Math.sqrt(q); if (s > m) { m2 = m; m = s } else if (s > m2) m2 = s }
  const h = sat(.5 + .5 * (m - m2) / k); return [m + k * h * (1 - h) * 0 + (m2 > .02 ? k * (1 - h) * h : 0), (1 - h) * 2]
}
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const hex = (h: number): V3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(x => Math.pow(x, 2.2)) as V3
/** Which of three meshes is wanted: 0 near, 1 middle, 2 far. */
export const lod = (q: number) => q > .7 ? 0 : q > .3 ? 1 : 2
export const by = <T,>(q: number, a: T, b: T, c: T) => q > .7 ? a : q > .3 ? b : c
