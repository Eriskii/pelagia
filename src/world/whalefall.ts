import { type BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Quaternion, Vector3 } from 'three'
import { Prop, curve, f3, lerp, n3, rng, smooth, TAU, v3, type V3 } from './meshing'
import { propMaterials } from './scatter'
import type { Tiles } from './tiles'
import type { Field } from './height'
import type { Colliders } from './layout'

/** Where a humpback came to rest. On no chart until you find it. */
export const FALL = { x: 531, z: 236, r: 30, yaw: .7 }

/** A humpback skeleton on its back, 13 m: the spine half in the sand, ribs standing like the roof of a church. Local metres, head at +z. */
export function skeleton() {
  const o = new Prop(), r = rng(31), worms: [V3, V3][] = []
  const bone = (p: V3): V3 => { const n = f3(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7), m = n3(p[0] * 9, p[1] * 9, p[2] * 9), low = smooth(.55, -.05, p[1] + n * .5), c: V3 = v3.mix([.80, .73, .58], [.50, .42, .31], smooth(-.12, .34, n + m * .22)); return v3.mix(c, [.92, .92, .84], low * smooth(-.2, .2, m + n) * .75) } // pale mats of bacteria creep up from the sand
  const mat = (p: V3) => { const n = f3(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7); return smooth(.62, -.05, p[1] + n * .6) * smooth(-.15, .25, n3(p[0] * 5, p[1] * 5, p[2] * 5)) * .30 }
  /** a bone along a path, lumpy, with swollen ends */
  const shaft = (P: V3[], rad: (t: number) => number, seg = 12, k = .10) => { const at = (t: number): V3 => { const x = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)); return v3.mix(P[i], P[i + 1], x - i) }; o.tube(P, rad, seg, t => bone(at(t)), { lump: (t, a) => { const p = at(t), c = Math.cos(a), s = Math.sin(a); return k * n3(p[0] * 3 + c * 1.2, p[1] * 3 + s * 1.2, p[2] * 3) + k * .5 * n3(p[0] * 11 + c * 2, p[1] * 11 + s * 2, p[2] * 11) }, uvs: [1, 3], ao: t => .55 + .45 * smooth(-.1, .7, at(t)[1]), glow: t => mat(at(t)) }); for (let i = 0; i < P.length * 3; i++) if (r() < .5) { const t = r.range(.03, .97), a = r() * TAU, p = at(t), n = v3.norm([Math.cos(a), Math.abs(Math.sin(a)), .2 * Math.sin(a * 3)]); worms.push([v3.mad(p, n, rad(t) * .95), n]) } }
  const spine = (z: number): V3 => [.55 * Math.sin((z + 2) * .22) - .02 * z, .22 + .07 * Math.sin(z * .9) - .10 * smooth(-3, -7, z), z]
  // ---- spine: drums with two wings and a tall spike, laid on their backs
  for (let i = 0; i < 46; i++) { const u = i / 45, z = lerp(3.4, -7.4, Math.pow(u, .93)), R = curve([[0, .15], [.12, .19], [.45, .235], [.75, .17], [1, .035]])(u), c = spine(z), L = R * 1.05, roll = .22 * Math.sin(i * 1.7) + (r() - .5) * .2, off: V3 = [(r() - .5) * .08, (r() - .5) * .05, 0]; const p = v3.add(c, off)
    shaft([[p[0], p[1], p[2] - L * .5], [p[0], p[1], p[2] - L * .42], [p[0], p[1], p[2]], [p[0], p[1], p[2] + L * .42], [p[0], p[1], p[2] + L * .5]], t => R * (t < .02 || t > .98 ? .72 : .80 + .20 * Math.pow(Math.abs(t * 2 - 1), 1.5)), 14, .06)
    if (u < .86) for (const s of [1, -1]) { const w = R * curve([[0, 1.5], [.3, 2.3], [.6, 2.0], [.86, .8]])(u), d: V3 = [Math.cos(roll) * s, Math.sin(roll) * s + .10, -.12]; shaft([v3.mad(p, d, R * .7), v3.mad(p, d, R * .7 + w * .5), v3.add(v3.mad(p, d, R * .7 + w), [0, -.04, -.03])], t => R * lerp(.34, .20, t) * (t > .9 ? 1.2 : 1), 8, .12) }
    if (u < .8) { const h = R * 2.1, d: V3 = [Math.sin(roll) * .9, .42 + .2 * Math.sin(i * 2.3), .18]; const e = v3.norm([d[0] + (i % 2 ? .8 : -.8), .30, -.35]); shaft([v3.mad(p, e, R * .6), v3.mad(p, e, R * .6 + h * .6), v3.mad(p, e, R * .6 + h)], t => R * lerp(.30, .16, t), 7, .12) } }
  // ---- ribs: a nave you can swim through
  for (let i = 0; i < 13; i++) for (const s of [1, -1]) { const z = 2.75 - i * .47, c = spine(z), k = curve([[0, .62], [.25, .95], [.55, 1], [.85, .80], [1, .55]])(i / 12), H = 2.75 * k, Wd = 1.18 * k, lean = -.10 - .035 * i, fallen = (i === 4 && s > 0) || (i === 9 && s < 0) || (i === 11 && s > 0), cut = i === 7 && s > 0 ? .55 : i === 2 && s < 0 ? .72 : 1, w = r.range(-.06, .06)
    const at = (t: number): V3 => { const a = t * 2.35, x = Math.sin(Math.min(a, 1.9) * .92) * Wd + .10, y = (1 - Math.cos(a * 1.08)) * .5 * H * 1.12; return fallen ? [c[0] + s * (.3 + 1.9 * t * k + .35 * Math.sin(t * 3)), .10 + .16 * Math.sin(t * 3.1), z - .5 + t * (.9 - i * .1) + .3 * Math.sin(t * 3)] : [c[0] + s * (.12 + x * (1 - .52 * smooth(.62, 1, t))) + w * t, c[1] + y, z + lean * y * .55 + .10 * Math.sin(t * 3) * s] }
    shaft([...Array(17)].map((_, j) => at(j / 16 * cut)), t => { const u = t * cut; return .074 * (1 - .28 * u) * (1 + .5 * Math.exp(-u * 16)) * (cut < 1 && t > .97 ? .7 : 1) }, 10, .10) }
  // ---- skull: a broad plate of bone behind a long beak
  const sk: V3 = [.18, .30, 3.7], S = (p: V3): V3 => { const a = .16, c = Math.cos(a), s = Math.sin(a); return [sk[0] + p[0] * c - p[1] * s, sk[1] + p[0] * s + p[1] * c, sk[2] + p[2]] }
  for (const flip of [false, true]) o.sheet(46, 26, (u, v) => { const x = v * 2 - 1, W = curve([[0, .30], [.08, .62], [.20, .80], [.32, .66], [.45, .36], [.7, .23], [1, .05]])(u), y = (flip ? -.12 : curve([[0, .28], [.12, .52], [.28, .40], [.5, .20], [1, .05]])(u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 2.6))) + .05 * n3(u * 9, x * 4, 2) - (Math.abs(x) < .16 && u > .3 ? .05 : 0); return S([x * W, y, u * 2.9]) }, (_u, _v, p) => bone(p), { flip: !flip, uv: (u, v) => [u * 3, v], ao: (u, v) => flip ? .4 : .65 + .35 * Math.sin(v * 3.1) - .25 * Math.exp(-(((v - .5) * 7) ** 2)) * smooth(.2, .4, u), glow: (u, v) => mat(S([(v * 2 - 1) * .4, .1, u * 2.9])) })
  for (const s of [1, -1]) { shaft([[s * .50, .34, .25], [s * .86, .40, .34], [s * 1.02, .26, .60], [s * .86, .16, .86]].map(p => S(p as V3)), () => .10, 9, .14) // cheek bones
    // jaw: two enormous bows, one still standing against the skull
    const J = (t: number): V3 => s > 0 ? S([1.05 * Math.sin(t * 2.7) * .95 + .30 - .22 * t, .10 + 1.35 * Math.sin(t * 2.4) * .72, .1 + t * 3.0]) : [-1.0 - 1.15 * Math.sin(t * 2.75), .16 + .10 * Math.sin(t * 5), 3.6 + t * 3.15]; shaft([...Array(21)].map((_, i) => J(i / 20)), t => .125 * (1 + .55 * Math.exp(-t * 14)) * (1 - .35 * t), 13, .08) }
  // ---- the long hands
  for (const s of [1, -1]) { const h: V3 = [s * 1.55, .12, 2.1], e: V3 = [s * 2.15, .13, 1.75]; shaft([h, v3.mix(h, e, .5), e], t => .15 * (.8 + .6 * Math.abs(t - .5)), 11, .1); const w: V3 = [s * 3.0, .11, 1.15]; for (const k of [-1, 1]) shaft([v3.add(e, [k * .02, 0, k * .09]), v3.add(w, [0, 0, k * .10])], t => .068 * (.8 + .5 * Math.abs(t - .5)), 8, .1)
    for (let f = 0; f < 4; f++) { const n = [4, 7, 6, 3][f]; let p = v3.add(w, [s * .10, 0, (f - 1.5) * -.13 * s * s]); const d0 = -.55 - f * .16; for (let j = 0; j < n; j++) { const l = .24 - j * .018, d: V3 = [s * Math.cos(d0 - j * .05), 0, Math.sin(d0 - j * .05)], q = v3.mad(p, d, l * .86); shaft([p, v3.mix(p, q, .5), q].map(x => [x[0], .06 + .03 * Math.sin(x[0] * 7), x[2]] as V3), t => (.046 - j * .004) * (.75 + .7 * Math.abs(t - .5)), 7, .1); p = v3.mad(p, d, l) } } }
  // ---- red feather worms that eat bone
  for (const [p, n] of worms) for (let i = 0, m = r.int(2, 6); i < m; i++) { const a: V3 = v3.add(p, [(r() - .5) * .10, 0, (r() - .5) * .10]), d = v3.norm(v3.add(n, [(r() - .5) * .9, .45, (r() - .5) * .9])), L = r.range(.045, .11), tip = v3.mad(a, d, L); o.tube([a, tip], () => .0035, 3, () => [.85, .55, .48], { cap: false, sway: t => t * .06 }); for (let j = 0; j < 4; j++) { const b = j / 4 * TAU + i, e = v3.add(tip, v3.add(v3.mul(d, L * .45), [Math.cos(b) * L * .34, 0, Math.sin(b) * L * .34])); o.tube([tip, v3.mix(tip, e, .55), v3.add(e, [0, -L * .08, 0])], t => .0055 * (1 - t * .7), 3, t => [.80 - .25 * t, .055 + .05 * t, .06], { cap: false, sway: t => .06 + t * .10, glow: () => .10 }) } }
  return o
}
export function whaleFall(f: Field, tiles: Tiles, col: Colliders) {
  const g = skeleton().build(), m = propMaterials({ tex: 'sponge', ts: 1.6, bump: .45, rough: .78, trans: .06, life: 0 }, tiles), q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), FALL.yaw), P = new Vector3(FALL.x, 0, FALL.z), v = new Vector3()
  // rest the spine on whatever the sand does here
  let y = 0; for (let z = -7; z <= 6; z++) { v.set(0, 0, z).applyQuaternion(q).add(P); y += f.at(v.x, v.z) } P.y = y / 14 - .06; const n0 = f.normal(P.x, P.z, new Vector3(), 5); q.premultiply(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n0))
  const one = (b: BufferGeometry) => { const i = new InstancedBufferGeometry(); i.index = b.index; for (const k in b.attributes) i.setAttribute(k, b.attributes[k]); const I = (k: string, a: number[]) => i.setAttribute(k, new InstancedBufferAttribute(new Float32Array(a), 4)); I('iP', [P.x, P.y, P.z, 1]); I('iQ', [q.x, q.y, q.z, q.w]); I('iT', [1, 1, 1, .3]); i.instanceCount = 1; return i }
  const mesh = new Mesh(one(g), m.color), group = new Group(); mesh.frustumCulled = false; mesh.userData.depth = m.depth; group.add(mesh)
  for (const [x, yy, z, r] of [[.2, .4, 4.2, .75], [.2, .35, 5.3, .45], [0, .1, 2, .30], [0, .1, .5, .30], [0, .1, -1, .30], [0, .1, -2.6, .28]]) { v.set(x, yy, z).applyQuaternion(q).add(P); col.add({ x: v.x, y: v.y, z: v.z, r }) }
  return { group, mesh, at: P, q, show(d: number) { mesh.visible = d < 130 } }
}
