import { type BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera, Quaternion, Sphere, Vector3 } from 'three'
import { Prop, f3, lerp, n3, rng, sat, sdf, smooth, surfaceNets, TAU, v3, type V3 } from './meshing'
import { propMaterials, type Scatter } from './scatter'
import { shell } from './groundcover'
import type { Tiles } from './tiles'
import type { Field } from './height'
import type { Colliders } from './layout'

/** The bridge reef runs along z across the strait. Heights are metres from the sea surface. */
export const GATE = { x: 165, z: -430, half: 31, leg: 3.5, deck: -12.6, top: -3.5, floor: -30, end: 54 }
/** Centre of the crack at the foot of the south tower, at ground level; yaw is the way you face going in. */
export const HIVE_DOOR = { x: 171.6, z: -399, yaw: -Math.PI / 2 }
/** Is this spot on the doorstep, where nothing may be planted? */
export const doorstep = (x: number, z: number) => x > HIVE_DOOR.x - 4 && x < HIVE_DOOR.x + 7 && Math.abs(z - HIVE_DOOR.z) < 2.6

const deckY = (z: number) => GATE.deck + .6 * (1 - (z / GATE.end) ** 2)
const cableY = (z: number) => { const a = Math.abs(z), t = GATE.top + .22; if (a <= GATE.half) { const lo = deckY(0) + 1.0; return lo + (t - lo) * (a / GATE.half) ** 2 } const k = (a - GATE.half) / (GATE.end - GATE.half); return lerp(t, deckY(GATE.end) + .1, k) - 1.1 * Math.sin(k * Math.PI) }
/** Growth over everything: swellings, colonies, crust. */
const grown = (p: V3, k = 1) => k * (.11 * f3(p[0] * .8, p[1] * .8, p[2] * .8 + 9, 3) + .05 * n3(p[0] * 2.7, p[1] * 2.7, p[2] * 2.7) + .030 * n3(p[0] * 6.1, p[1] * 6.1, p[2] * 6.1) + .15 * smooth(.10, .32, n3(p[0] * .95 + 40, p[1] * .95, p[2] * .95)) + .075 * smooth(.12, .26, n3(p[0] * 2.1, p[1] * 2.1 + 9, p[2] * 2.1)))
const ORANGE: V3 = [.74, .085, .020], DEEP: V3 = [.50, .036, .016], APRICOT: V3 = [.86, .22, .035], ROSE: V3 = [.62, .16, .13], CREAM: V3 = [.72, .50, .30]
/** International Orange, as sponges and soft corals would mix it: colonies with edges, not a wash. */
const paint = (p: V3): V3 => { const a = f3(p[0] * 1.3 + 3, p[1] * 1.3, p[2] * 1.3, 3), b = f3(p[0] * 2.1, p[1] * 2.1 + 7, p[2] * 2.1, 3), c = f3(p[0] * 1.7 + 21, p[1] * 1.7, p[2] * 1.7, 4), d = n3(p[0] * 11, p[1] * 11, p[2] * 11); let o = v3.mix(ORANGE, DEEP, smooth(-.02, -.10, a)); o = v3.mix(o, APRICOT, smooth(.09, .13, b)); o = v3.mix(o, ROSE, smooth(.17, .20, c)); o = v3.mix(o, CREAM, smooth(.25, .28, f3(p[0] * 2.9 + 5, p[1] * 2.9, p[2] * 2.9, 3))); return v3.mul(o, 1 + d * .55 + .5 * b) }

/** Outline of a leg or beam: a rectangle whose corners step back twice, as such towers do. Fractions of the half width and half depth. */
const DECO: [number, number][] = [[1, 0], [1, .30], [1, .60], [.80, .60], [.80, .84], [.52, .84], [.52, 1], [.26, 1], [0, 1]], PLAIN: [number, number][] = [[1, 0], [1, .5], [1, .92], [.92, 1], [.5, 1], [0, 1]]
const outline = (q: [number, number][], k: number) => { const s: [number, number][] = []; for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < k; j++) s.push([lerp(q[i][0], q[i + 1][0], j / k), lerp(q[i][1], q[i + 1][1], j / k)]); const o: [number, number][] = [...s, ...s.map(([a, b]) => [-b, a] as [number, number])]; void o; const full: [number, number][] = []
  for (const [a, b] of s) full.push([a, b]); full.push([0, 1]); for (let i = s.length - 1; i > 0; i--) full.push([-s[i][0], s[i][1]]); for (const [a, b] of s) full.push([-a, -b]); full.push([0, -1]); for (let i = s.length - 1; i > 0; i--) full.push([s[i][0], -s[i][1]]); full.push([1, 0]); return full }
interface Row { c: V3; w: number; d: number }
/** A grown-over beam: rows of the outline carried along a line, `a` and `b` being the directions of its width and depth. */
function loft(o: Prop, rows: Row[], a: V3, b: V3, out: [number, number][], amp = 1, dark = 1) {
  const n = out.length, G = rows.map(r => out.map(([u, v]) => { const p = v3.add(r.c, v3.add(v3.mul(a, u * r.w), v3.mul(b, v * r.d))), e = v3.norm(v3.add(v3.mul(a, u * r.d), v3.mul(b, v * r.w))); return v3.mad(p, e, grown(p, amp) * sat(r.w * 4)) })); let sg = 0; const N: V3[][] = []
  for (let i = 0; i < rows.length; i++) { const l: V3[] = []; for (let j = 0; j < n; j++) { const jm = j ? j - 1 : n - 2, jp = j < n - 1 ? j + 1 : 1, u = v3.sub(G[Math.min(i + 1, rows.length - 1)][j], G[Math.max(i - 1, 0)][j]), v = v3.sub(G[i][jp], G[i][jm]); const q = v3.norm(v3.cross(u, v)); sg += v3.dot(q, v3.sub(G[i][j], rows[i].c)); l.push(q) } N.push(l) }
  const f = sg < 0 ? -1 : 1, base = o.count
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < n; j++) { const p = G[i][j], g = grown(p, 1); o.vert(p, v3.mul(N[i][j], f), [j / n, i * .1], v3.mul(paint(p), dark), .42 + .58 * smooth(-.10, .10, g)) }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const A = base + i * n + j, B = A + n; if (f > 0) { o.tri(A, B, A + 1); o.tri(B, B + 1, A + 1) } else { o.tri(A, A + 1, B); o.tri(B, A + 1, B + 1) } }
}
const beam = (o: Prop, A: V3, B: V3, a: V3, b: V3, w: number, d: number, step: number, out: [number, number][], amp = .6, dark = 1) => { const m = Math.max(2, Math.ceil(v3.len(v3.sub(B, A)) / step)); loft(o, [...Array(m + 1)].map((_, i) => ({ c: v3.mix(A, B, i / m), w, d })), a, b, out, amp, dark) }

/** One tower, standing at the origin of x and z; y is the real depth. */
function tower(q: number, y0: number) {
  const o = new Prop(), st = q > .7 ? .19 : .60, deco = outline(DECO, q > .7 ? 2 : 1), plain = outline(PLAIN, 1), L = GATE.leg, T = GATE.top
  const S: [number, number, number][] = [[y0, 1.36, 1.92], [-27.9, 1.08, 1.56], [-14.6, .97, 1.38], [-9.7, .85, 1.19], [-7.3, .73, 1.01], [-5.3, .61, .84], [T, 0, 0]]
  for (const s of [-1, 1]) { const rows: Row[] = []; for (let k = 0; k < S.length - 1; k++) { const [a, w, d] = S[k], b = S[k + 1][0], m = Math.max(1, Math.round((b - a) / st)); for (let i = 0; i <= m; i++) rows.push({ c: [s * L, lerp(a, b, i / m), 0], w, d }) } const e = rows[rows.length - 1]; rows.push({ c: [s * L, T + .10, 0], w: e.w * .6, d: e.d * .6 }, { c: [s * L, T + .13, 0], w: .01, d: .01 }); loft(o, rows, [1, 0, 0], [0, 0, 1], deco) }
  // portal struts, closer together the higher they are, each with a stepped face
  for (const [y, h, d] of [[-3.95, .36, .50], [-5.35, .36, .58], [-7.35, .42, .68], [-9.75, .46, .78], [-14.9, .55, .90], [-21.4, .42, .70]] as const) { beam(o, [-L + .4, y, 0], [L - .4, y, 0], [0, 1, 0], [0, 0, 1], h, d, st * 1.3, plain); beam(o, [-L + .9, y - h * 1.25, 0], [L - .9, y - h * 1.25, 0], [0, 1, 0], [0, 0, 1], h * .4, d * .6, st * 1.6, plain, .4); if (q > .7 && y > -12) for (const s of [-1, 1]) beam(o, [s * (L - .55), y - h - 1.1, 0], [s * (L - 1.65), y - h + .02, 0], v3.norm([1.1, 1.1 * s, 0]), [0, 0, 1], .13, d * .5, .3, plain, .3) }
  // the cross brace below the road; under it the way is open
  for (const s of [-1, 1]) { const A: V3 = [-s * (L - .7), -15.4, s * .12], B: V3 = [s * (L - .7), -20.9, s * .12], d = v3.norm(v3.sub(B, A)); beam(o, A, B, [-d[1], d[0], 0], [0, 0, 1], .27, .34, st * 1.3, plain, .7) }
  return o
}
/** Road, truss, cables and hangers between two points of the crossing. */
function span(q: number, z0: number, z1: number) {
  const o = new Prop(), hi = q > .7, plain = outline(PLAIN, hi ? 2 : 1), thin = outline([[1, 0], [.72, .72], [0, 1]], hi ? 2 : 1), slab = hi ? outline([[1, 0], [1, .8], [.97, 1], [.85, 1], [.72, 1], [.60, 1], [.48, 1], [.36, 1], [.24, 1], [.12, 1], [0, 1]], 1) : plain, L = GATE.leg, m = Math.ceil((z1 - z0) / (hi ? .40 : 1.4)), row = (x: number, dy: number, w: number, d: number): Row[] => [...Array(m + 1)].map((_, i) => { const z = lerp(z0, z1, i / m); return { c: [x, deckY(z) + dy, z], w, d } }), X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0]
  loft(o, row(0, -.30, L + .15, .30), X, Y, slab, 1.1); for (const s of [-1, 1]) { loft(o, row(s * (L - .02), .16, .15, .34), X, Y, thin, .8); loft(o, row(s * (L - .25), -2.0, .13, .16), X, Y, thin, .7, .8) }
  const bay = 2.2, k0 = Math.ceil(z0 / bay), k1 = Math.floor(z1 / bay), lump = (t: number, a: number) => .20 * Math.sin(a * 2 + t * 17) + .16 * Math.sin(a * 3 - t * 29)
  for (let k = k0; k <= k1; k++) for (const s of [-1, 1]) { const z = k * bay, x = s * (L - .25), y = deckY(z), up: V3 = [x, y - .45, z], lo: V3 = [x, y - 2.0, z], seg = hi ? 6 : 3, n = hi ? 7 : 2, line = (a: V3, b: V3, r: number) => o.tube([...Array(n)].map((_, i) => v3.mix(a, b, i / (n - 1))), () => r, seg, t => v3.mul(paint(v3.mix(a, b, t)), .9), { lump, cap: false, ao: () => .75 })
    line(up, lo, .075); if (z + bay <= z1 + .01) { const y2 = deckY(z + bay); (k & 1) ? line(lo, [x, y2 - .45, z + bay], .065) : line(up, [x, y2 - 2.0, z + bay], .065) }
    if (hi && k % 2 === 0 && s > 0) line([-x, y - 2.0, z], [x, y - 2.0, z], .06) }
  // the two great cables, thick with growth
  const c = Math.ceil((z1 - z0) / (hi ? .28 : 1.3)); for (const s of [-1, 1]) { const P: V3[] = [...Array(c + 1)].map((_, i) => { const z = lerp(z0, z1, i / c); return [s * L, cableY(z), z] }); o.tube(P, t => { const z = lerp(z0, z1, t); return .17 * (1 + .35 * n3(z * .7, s * 9, 1) + .25 * n3(z * 2.9, s * 5, 4)) }, hi ? 9 : 5, t => paint([s * L, cableY(lerp(z0, z1, t)), lerp(z0, z1, t)]), { cap: false, lump: (t, a) => .28 * n3(Math.cos(a) * 1.4 + t * (z1 - z0) * 2.4, Math.sin(a) * 1.4, s * 3), ao: () => .9 }) }
  // hangers: single strands of sea whip, feathered with short twigs
  for (let k = k0; k <= k1; k++) for (const s of [-1, 1]) { const z = k * bay, a = cableY(z) - .1, b = deckY(z) + .1, l = a - b; if (l < .5 || Math.abs(Math.abs(z) - GATE.half) < 1.2) continue; const n = Math.max(2, Math.ceil(l / (hi ? .35 : 1.6))), h = k * 7.3 + s, at = (t: number): V3 => [s * L + .035 * Math.sin(t * l * 1.9 + h), lerp(b, a, t), z + .035 * Math.cos(t * l * 1.5 + h * 2)], C: V3 = v3.mix([.74, .12, .03], [.80, .30, .06], .5 + .5 * Math.sin(h * 3.1))
    o.tube([...Array(n + 1)].map((_, i) => at(i / n)), t => (hi ? .034 : .055) * (1 + .3 * Math.sin(t * l * 9 + h)), hi ? 5 : 3, () => C, { cap: false }); if (hi) for (let i = 1; i < l / .22; i++) { const p = at(i * .22 / l), e = i * 2.4 + h, d: V3 = [Math.cos(e) * .11, .13, Math.sin(e) * .11]; o.tube([p, v3.add(p, d)], t => .013 * (1 - .4 * t), 3, t => v3.mul(C, .9 + .7 * t), { uvs: [1, 1] }) } }
  return o
}
/** A buttress of rock against the tower's foot with a low arched crack in it. Origin at the mouth, on the ground, facing +x. */
const mouth = (x: number, y: number, z: number) => { const k = 1 - .30 * sat(-x / 1.3), w = .31 * k, zz = z - .05 * Math.sin(x * 3) - .05 * Math.max(y, 0); return Math.max((Math.hypot(zz / w, Math.max(y, 0) / (.36 * k)) - 1) * w * .8, -x - 1.35) }
function buttress() {
  const o = surfaceNets((x, y, z) => { let d = (Math.hypot((x + 1.38) / 1.42, (y - .15) / 1.62, z / 1.85) - 1) * 1.42; d = sdf.smin(d, sdf.sph(x + .95, y + .05, z - 1.35, .82), .30); d = sdf.smin(d, sdf.sph(x + .85, y + .1, z + 1.42, .74), .28); d = sdf.smin(d, sdf.sph(x + 1.95, y - 1.35, z - .25, .92), .4); d += .17 * f3(x * 1.7 + 4, y * 2.3, z * 1.7, 4) + .02 * n3(x * 9, y * 9, z * 9); d += .07 * smooth(.35, .9, Math.sin(y * 7 + 1.2 * n3(x * 2, y, z * 2))) * smooth(.25, .5, y); return -sdf.smin(-d, mouth(x, y, z), .035) }, [-2.9, -.45, -2.4], [.55, 2.6, 2.4], 92, p => { const i = mouth(...p) < .05 ? smooth(-.04, -.30, p[0]) : 0; return v3.mix([1, 1, 1], [.55, .16, .04], i) }, .12)
  for (let i = 0; i < o.count; i++) { const x = o.p[i * 3], y = o.p[i * 3 + 1], z = o.p[i * 3 + 2]; if (mouth(x, y, z) < .05) { o.s[i * 2 + 1] = .75 * Math.pow(smooth(-.25, -1.25, x), 1.4); o.c[i * 4 + 3] *= lerp(1, .10, smooth(-.02, -.35, x)) } }
  return o
}
/** What someone small has arranged outside: shells in rows by size, stones in stacks, two lamps. */
function tidings(at: (x: number, z: number) => number) {
  const o = new Prop(), r = rng(12), sh = shell(), put = (s: Prop, p: V3, k: number, yaw: number, c: V3) => { const b = o.count, a = Math.cos(yaw), e = Math.sin(yaw); for (let i = 0; i < s.count; i++) { const lean = (y: number, z: number): [number, number] => [y * .82 + z * .57, z * .82 - y * .57], [y, z] = lean(s.p[i * 3 + 1], s.p[i * 3 + 2] + .22), [ny, nz] = lean(s.n[i * 3 + 1], s.n[i * 3 + 2]), x = s.p[i * 3], nx = s.n[i * 3], t = s.c[i * 4]; o.vert([p[0] + (a * x + e * z) * k, p[1] + y * k, p[2] + (a * z - e * x) * k], [a * nx + e * nz, ny, a * nz - e * nx], [0, 0], v3.mul(c, t), .85) } const m = o.count - b; for (let i = 0; i < m; i++) { const j = b + i; o.vert([o.p[j * 3], o.p[j * 3 + 1], o.p[j * 3 + 2]], [-o.n[j * 3], -o.n[j * 3 + 1], -o.n[j * 3 + 2]], [0, 0], [o.c[j * 4], o.c[j * 4 + 1], o.c[j * 4 + 2]], .85) } for (let i = 0; i < s.idx.length; i += 3) { const [u, v, w] = [s.idx[i] + b, s.idx[i + 1] + b, s.idx[i + 2] + b]; o.idx.push(u, v, w, u + m, w + m, v + m) } }
  const C: V3[] = [[.86, .78, .66], [.72, .36, .24], [.55, .22, .15], [.80, .62, .36], [.46, .34, .50]]
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) for (let i = 0; i < 9 - j * 3; i++) { const x = .55 + i * .21, z = s * (.62 + j * .22); put(sh, [x, at(x, z) + .004, z], .17 - i * .010 - j * .02, s > 0 ? 0 : Math.PI, C[(i + j * 2 + (s > 0 ? 1 : 0)) % C.length]) }
  const stone = (x: number, y: number, z: number, k: number) => o.sheet(6, 10, (u, v) => { const th = .05 + u * (Math.PI - .1), a = v * TAU, w = 1 + .22 * n3(Math.cos(a) * 1.5 + x * 9, u * 3 + y * 7, Math.sin(a) * 1.5 + z * 5); return [x + Math.sin(th) * Math.cos(a) * k * w, y + Math.cos(th) * k * .52, z + Math.sin(th) * Math.sin(a) * k * w] }, () => { const g = .30 + .16 * n3(x * 31, y * 31, z * 31); return [g, g * .92, g * .80] }, { flip: true })
  for (const [x, z, n, k] of [[.30, .56, 4, .085], [.28, -.58, 3, .095], [2.55, .72, 5, .10], [2.5, -.78, 3, .07]]) { let y = at(x, z) - .02; for (let i = 0; i < n; i++) { const s = k * (1 - i * .17); y += s * .46; stone(x + (r() - .5) * .02, y, z + (r() - .5) * .02, s); y += s * .46 } }
  for (const [x, z] of [[.12, .47], [.95, -1.12], [1.75, 1.12]]) { const y = at(x, z), h = .20; o.tube([[x, y - .05, z], [x + .01, y + h * .5, z], [x, y + h, z]], () => .008, 5, () => [.16, .11, .07]); o.sheet(8, 12, (u, v) => { const th = .05 + u * (Math.PI - .1), a = v * TAU, k = .042 * (1 + .06 * Math.cos(a * 6)); return [x + Math.sin(th) * Math.cos(a) * k, y + h + .04 + Math.cos(th) * .05, z + Math.sin(th) * Math.sin(a) * k] }, () => [1, .46, .10], { flip: true, glow: () => 3.2 }); stone(x, y + h + .098, z, .022) }
  return o
}

export function makeGate(f: Field, S: Scatter, tiles: Tiles, col: Colliders, density: number) {
  const { x: X, z: Z, half, leg: L, end } = GATE, group = new Group(), casters: Mesh[] = [], q = new Quaternion(), p = new Vector3(), n = new Vector3(), UP = new Vector3(0, 1, 0), r = rng(1937), I = new Quaternion()
  const crust = propMaterials({ tex: 'sponge', ts: 1.15, bump: 1.1, rough: .92, trans: .06, fluor: .52, life: 0 }, tiles), rock = propMaterials({ tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, life: 0 }, tiles, f), plain = propMaterials({ tex: 'plain', ts: 1, bump: 0, rough: .6, trans: .1, life: 0 }, tiles)
  const stats = { near: 0, far: 0, now: 0 }, parts: { hi: Mesh; lo?: Mesh; c: Vector3; r: number; near: number; far: number }[] = []
  const mesh = (g: BufferGeometry, P: Vector3, Q: Quaternion, m: { color: Mesh['material']; depth: Mesh['material'] }, cast = true) => { const ig = new InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); const one = (v: number[]) => new InstancedBufferAttribute(new Float32Array(v), 4); ig.setAttribute('iP', one([P.x, P.y, P.z, 1])); ig.setAttribute('iQ', one([Q.x, Q.y, Q.z, Q.w])); ig.setAttribute('iT', one([1, 1, 1, .3])); ig.instanceCount = 1
    const b = g.boundingSphere!; ig.boundingSphere = new Sphere(b.center.clone().applyQuaternion(Q).add(P), b.radius + .5); const me = new Mesh(ig, m.color); me.userData.depth = m.depth; me.visible = false; group.add(me); if (cast) casters.push(me); return me }
  const part = (hi: Prop, lo: Prop | undefined, P: Vector3, Q: Quaternion, m: Parameters<typeof mesh>[3], near = 34, far = 210) => { const a = mesh(hi.build(), P, Q, m), b = lo && mesh(lo.build(), P, Q, m), s = (a.geometry as InstancedBufferGeometry).boundingSphere!; parts.push({ hi: a, lo: b, c: s.center, r: s.radius, near, far }); stats.near += hi.idx.length / 3; stats.far += (lo?.idx.length ?? 0) / 3; return a }

  // ---- the crossing
  let y0 = 0; for (const s of [-1, 1]) for (const e of [-1, 1]) y0 = Math.min(y0, f.at(X + e * L, Z + s * half)); y0 -= .9
  const tg = tower(1, y0).build(), tl = tower(.4, y0).build(); for (const s of [-1, 1]) { const P = new Vector3(X, 0, Z + s * half), Q = s > 0 ? I : new Quaternion().setFromAxisAngle(UP, Math.PI), a = mesh(tg, P, Q, crust), b = mesh(tl, P, Q, crust), bs = (a.geometry as InstancedBufferGeometry).boundingSphere!; parts.push({ hi: a, lo: b, c: bs.center, r: bs.radius, near: 34, far: 210 }); stats.near += tg.index!.count / 3; stats.far += tl.index!.count / 3 }
  const O = new Vector3(X, 0, Z); for (const [a, b] of [[-end, -half], [-half, 0], [0, half], [half, end]]) part(span(1, a, b), span(.4, a, b), O, I, crust)
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (let y = y0 + 1.4; y < GATE.top; y += 1.35) { const w = y < -14 ? 1.30 : y < -9 ? 1.16 : y < -6 ? 1.0 : .82; col.add({ x: X + e * L, y: Math.min(y, GATE.top - w * .7), z: Z + s * half, r: w }) }
  for (const s of [-1, 1]) for (const y of [-3.95, -5.35, -7.35, -9.75, -14.9, -21.4]) for (let x = -1.8; x < 2; x += .9) col.add({ x: X + x, y, z: Z + s * half, r: .55 })
  for (let z = -end; z <= end; z += 1.5) for (const x of [-2.55, -.85, .85, 2.55]) col.add({ x: X + x, y: deckY(z) - 1.0, z: Z + z, r: 1.08 })

  // ---- what lives on it
  const al = (nx: number, ny: number, nz: number, k = 1) => { n.set(nx, ny, nz).normalize(); return q.setFromUnitVectors(UP, n.lerp(UP, 1 - k).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, r() * TAU)) }, add = (id: string, s: number, c = -1) => S.add(id, r.int(0, 5), p, s, q, r(), c)
  const hot = (): [string, number, number] => { const k = r(); return k < .34 ? ['soft', r.range(.45, .95), r() < .7 ? 1 : 3] : k < .50 ? ['fanB', r.range(.5, 1.3), r() < .5 ? 0 : 3] : k < .60 ? ['fanA', r.range(.5, 1.2), 1] : k < .70 ? ['rope', r.range(.4, .9), 2] : k < .80 ? ['mound', r.range(.4, .9), 1] : k < .88 ? ['plates', r.range(.4, .9), 0] : k < .95 ? ['ear', r.range(.4, .8), 0] : ['tubes', r.range(.4, .8), -1] }
  for (const s of [-1, 1]) for (let i = 0; i < 270 * density; i++) { const e = r() < .5 ? -1 : 1, y = lerp(-28, GATE.top - .3, Math.pow(r(), .8)), w = y < -14.6 ? [1.08, 1.56] : y < -9.7 ? [.97, 1.38] : y < -7.3 ? [.85, 1.19] : y < -5.3 ? [.73, 1.01] : [.61, .84], face = r.int(0, 4), k = r.range(-.7, .7); const nx = face === 0 ? 1 : face === 1 ? -1 : 0, nz = face === 2 ? 1 : face === 3 ? -1 : 0; if (nx === -e && r() < .6) continue; if (s > 0 && y < -26.5 && nx > 0 && e > 0) continue
    p.set(X + e * L + (nx ? nx * w[0] : k * w[0]), y, Z + s * half + (nz ? nz * w[1] : k * w[1])); al(nx, .25, nz, .9); const [id, sc, c] = hot(); add(id, sc, c) }
  for (const e of [-1, 1]) for (let z = -end + 1; z < end - 1; z += .62 / density) { const zz = z + (r() - .5) * .4, down = r() < .55; p.set(X + e * L, cableY(zz) + (down ? -.12 : .12), Z + zz); al((r() - .5) * .8, down ? -1 : 1, (r() - .5) * .8); S.add('soft', r.int(0, 5), p, r.range(.28, .62), q, r(), r() < .75 ? 1 : 3) }   // both cables hang with soft coral
  for (let i = 0; i < 1250 * density; i++) { const z = r.range(-end + 1, end - 1), x = r.range(-L + .35, L - .35); if (Math.abs(Math.abs(z) - half) < 1.9 && Math.abs(x) > 2) continue; p.set(X + x, deckY(z) - .04, Z + z); al((r() - .5) * .3, 1, (r() - .5) * .3); const k = r()
    if (k < .20) add('staghorn', r.range(.4, .85), r() < .5 ? 6 : -1); else if (k < .30) add('table', r.range(.4, .85)); else if (k < .44) add('finger', r.range(.6, 1.2)); else if (k < .53) add('brain', r.range(.4, .9)); else if (k < .61) add('leather', r.range(.5, .9)); else if (k < .68) add('massive', r.range(.35, .7)); else if (k < .74) add('anemone', r.range(.6, 1.1)); else { const [id, sc, c] = hot(); add(id, sc, c) } }
  for (let i = 0; i < 200 * density; i++) { const z = r.range(-end + 1, end - 1), e = r() < .5 ? -1 : 1; p.set(X + e * (L + .1), deckY(z) - .35, Z + z); al(e, -.35, 0); r() < .7 ? S.add('soft', r.int(0, 5), p, r.range(.35, .8), q, r(), r() < .6 ? 1 : -1) : S.add('whip', r.int(0, 5), p, r.range(.4, .8), q, r(), r() < .5 ? 0 : 1) }

  // ---- a door for very small people
  const D = HIVE_DOOR, dy = f.ground(D.x, D.z), P = new Vector3(D.x, dy, D.z); part(buttress(), undefined, P, I, rock, 60, 60); part(tidings((x, z) => f.ground(D.x + x, D.z + z) - dy), undefined, P, I, plain, 26, 26)
  col.add({ x: D.x - 1.58, y: dy + .35, z: D.z, r: 1.22 }); col.add({ x: D.x - 1.9, y: dy + 1.45, z: D.z + .25, r: .95 }); for (const s of [-1, 1]) col.add({ x: D.x - .92, y: dy + .1, z: D.z + s * 1.42, r: .72 })

  S.watch.push((cam: PerspectiveCamera) => { stats.now = 0; for (const t of parts) { const d = Math.max(0, cam.position.distanceTo(t.c) - t.r); t.hi.visible = d < t.near; if (t.lo) t.lo.visible = d >= t.near && d < t.far; const m = t.hi.visible ? t.hi : t.lo?.visible ? t.lo : null; if (m) stats.now += m.geometry.index!.count / 3 } })
  return { group, casters, stats }
}
