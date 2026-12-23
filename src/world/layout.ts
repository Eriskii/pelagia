import { BufferGeometry, Group, Mesh, Quaternion, Vector3 } from 'three'
import { fbm2, noise2, rng, sat, smooth, TAU } from '../core/math'
import { HALF, PLACES, type Field } from './height'
import { propMaterials, type Scatter } from './scatter'
import { galleon, wreckPerches } from './wreck'
import { doorstep, GATE, makeGate } from './gate'
import { LIFE } from './terrain'
import { InstancedBufferAttribute, InstancedBufferGeometry } from 'three'
import type { Tiles } from './tiles'

/** Twelve bleached gardens for the player to bring back to life. */
export const SITES: { id: string; name: string; x: number; z: number; r: number; need: number }[] = [
  { id: 'first', name: 'First Light', x: 34, z: 21, r: 17, need: 25 },
  { id: 'rose', name: 'Rose Terrace', x: -46, z: -22, r: 19, need: 40 },
  { id: 'amber', name: 'Amber Steps', x: 78, z: -58, r: 20, need: 55 },
  { id: 'lantern', name: 'Lantern Shallows', x: -402, z: 128, r: 20, need: 70 },
  { id: 'crown', name: 'The Crown', x: 3, z: -272, r: 21, need: 70 },
  { id: 'gallery', name: 'The Hanging Gallery', x: 200, z: 78, r: 22, need: 85 },
  { id: 'choir', name: 'Kelp Choir', x: -190, z: 196, r: 20, need: 85 },
  { id: 'figure', name: 'Figurehead', x: 74, z: 318, r: 19, need: 100 },
  { id: 'saddle', name: 'The Saddle', x: 442, z: -226, r: 22, need: 110 },
  { id: 'southgate', name: 'South Gate', x: 118, z: -142, r: 21, need: 110 },
  { id: 'old', name: 'The Old Reef', x: -18, z: 92, r: 20, need: 60 },
  { id: 'north', name: 'North Watch', x: 150, z: 236, r: 21, need: 120 },
]
export interface Ball { x: number; y: number; z: number; r: number }
export const PERCH = { clams: [] as Vector3[], anemones: [] as Vector3[], bommies: [] as Ball[], arches: [] as { p: Vector3; yaw: number; s: number }[] }
/** Ground kept clear: the crab's doorstep, and the bed where the whale lies. */
const bare = (x: number, z: number) => doorstep(x, z) || Math.hypot(x - PLACES.fall.x, z - PLACES.fall.z) < 14
const UP = new Vector3(0, 1, 0), X = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3()

export class Colliders {
  private m = new Map<number, Ball[]>(); private C = 24
  add(b: Ball) { const C = this.C; for (let i = Math.floor((b.x - b.r) / C); i <= Math.floor((b.x + b.r) / C); i++) for (let j = Math.floor((b.z - b.r) / C); j <= Math.floor((b.z + b.r) / C); j++) { const k = (i + 99) * 256 + j + 99; (this.m.get(k) ?? this.m.set(k, []).get(k)!).push(b) } }
  near(x: number, z: number) { return this.m.get((Math.floor(x / this.C) + 99) * 256 + Math.floor(z / this.C) + 99) }
  /** Push a sphere out of any rock it overlaps. Returns true when it touched. */
  resolve(p: Vector3, r: number) { let hit = false; const l = this.near(p.x, p.z); if (l) for (const b of l) { const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z, d2 = dx * dx + dy * dy + dz * dz, R = b.r + r; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; hit = true } } return hit }
}

export function plant(f: Field, S: Scatter, tiles: Tiles, density: number) {
  const r = rng(2024), col = new Colliders(), q = new Quaternion(), n = new Vector3(), p = new Vector3(), group = new Group(), casters: Mesh[] = []
  const yawQ = (nr: Vector3, align: number, yaw = r() * TAU) => q.setFromUnitVectors(UP, X.copy(UP).lerp(nr, align).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, yaw))
  // which coral wants to live here? depth, slope and drifting neighbourhoods decide
  const pick = (x: number, y: number, z: number, ny: number): [string, number] => {
    const a = noise2(x * .055, z * .055), b = noise2(x * .045 + 40, z * .045), d = -y, k = r()
    if (d > 85) return k < .42 ? ['glowpen', r.range(.5, 1.3)] : k < .58 ? ['whip', r.range(.6, 1.2)] : k < .78 ? ['basket', r.range(.5, 1.1)] : ['boulder', r.range(.3, 1.2)]
    if (ny < .62 || d > 28) { if (k < .22) return [r() < .5 ? 'fanA' : 'fanB', r.range(.8, 2.3)]; if (k < .38) return ['soft', r.range(.5, 1.1)]; if (k < .43) return ['tubes', r.range(.7, 1.5)]; if (k < .49) return ['vase', r.range(.5, 1.1)]; if (k < .55) return ['rope', r.range(.6, 1.3)]; if (k < .62) return ['ear', r.range(.6, 1.5)]; if (k < .67) return ['mound', r.range(.5, 1.1)]; if (k < .74) return ['barrel', r.range(.6, 1.7)]; if (k < .81) return ['whip', r.range(.8, 1.7)]; if (k < .87) return ['plume', r.range(.5, 1)]; if (k < .94) return ['plates', r.range(.7, 1.8)]; return ['massive', r.range(.5, 1.3)] }
    if (a > .18) return k < .80 ? ['staghorn', r.range(.7, 1.5)] : k < .92 ? ['table', r.range(.7, 1.6)] : ['finger', r.range(.6, 1.2)]
    if (a < -.22) return k < .42 ? ['table', r.range(.8, 2.1)] : k < .7 ? ['finger', r.range(.6, 1.3)] : k < .86 ? ['plates', r.range(.6, 1.4)] : ['staghorn', r.range(.6, 1.2)]
    if (b > .12) return k < .36 ? ['massive', r.range(.5, 1.7)] : k < .62 ? ['brain', r.range(.5, 1.7)] : k < .78 ? ['finger', r.range(.6, 1.1)] : k < .87 ? ['leather', r.range(.6, 1.3)] : k < .91 ? ['tubes', r.range(.6, 1.1)] : k < .95 ? ['rope', r.range(.5, 1)] : ['mound', r.range(.4, .9)]
    return k < .18 ? ['finger', r.range(.6, 1.3)] : k < .32 ? ['plates', r.range(.6, 1.4)] : k < .46 ? ['leather', r.range(.6, 1.3)] : k < .58 ? ['brain', r.range(.5, 1.3)] : k < .70 ? ['soft', r.range(.4, .8)] : k < .80 ? ['plume', r.range(.5, .95)] : k < .88 ? ['fanA', r.range(.7, 1.3)] : k < .92 ? ['staghorn', r.range(.6, 1.2)] : k < .945 ? ['barrel', r.range(.5, 1)] : k < .97 ? ['vase', r.range(.4, .8)] : ['mound', r.range(.4, .9)]
  }
  // things root in the surface that is really drawn, so they sit on ledges and in cracks
  const face = (x: number, z: number, e = .3) => { f.surface(x + e, z, _a).sub(f.surface(x - e, z, _b)); f.surface(x, z + e, _c).sub(f.surface(x, z - e, _d)); return n.crossVectors(_c, _a).normalize() }
  const put = (x: number, z: number, id: string, s: number, align = .5, sink = 0, v = r.int(0, 9)) => { face(x, z, Math.min(.2 + s * .15, .5)); f.surface(x, z, p); const y = p.y; p.y -= sink * s; yawQ(n, align); const sd = r(); if (!bare(x, z)) S.add(id, v, p, s, q, sd); return y }

  // ---- bommies: each one is a small garden in itself
  const bommie = (x: number, z: number, s: number, dress = 1) => {
    const y = f.at(x, z), v = r.int(0, 2), yaw = r() * TAU; yawQ(UP, 0, yaw); p.set(x, y - .18 * s, z); S.add('bommie', v, p, s, q, r()); const o = p.clone(), Q = q.clone(), g = S.source('bommie', v), P = g.attributes.position.array, N = g.attributes.normal.array, m = P.length / 3, tall = [1, 1.25, .7][v]
    col.add({ x, y: y + .30 * s * tall, z, r: .80 * s }); PERCH.bommies.push({ x, y: y + .8 * s * tall, z, r: s })
    for (let i = 0; i < 24 * s * density * dress; i++) { const k = Math.floor(r() * m) * 3; n.set(N[k], N[k + 1], N[k + 2]).applyQuaternion(Q); if (n.y < -.25) continue; p.set(P[k], P[k + 1], P[k + 2]).multiplyScalar(s).applyQuaternion(Q).add(o); if (p.y < f.at(p.x, p.z) + .1) continue; const [id, sc] = pick(p.x, p.y, p.z, n.y); if (id === 'boulder') continue; const c = sc * r.range(.55, .85); p.addScaledVector(n, -.05 * c); S.add(id, r.int(0, 5), p, c, yawQ(n, id === 'table' ? .25 : .85), r()) }
  }
  const at = (k: keyof typeof PLACES) => PLACES[k]
  for (let i = 0; i < 74; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 128, x = at('garden').x + Math.cos(a) * d * 1.15, z = at('garden').z + Math.sin(a) * d; if (Math.hypot(x, z) < 9) continue; bommie(x, z, r.range(1.5, 3.4) * (f.mask(x, z)[1] > .5 ? 1 : .75)) }
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .2, d = 45 + r.gauss() * 4; bommie(at('hole').x + Math.cos(a) * d, at('hole').z + Math.sin(a) * d, r.range(1.3, 2.6)) }
  for (let i = 0; i < 20; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 30; const x = at('mount').x + Math.cos(a) * d, z = at('mount').z + Math.sin(a) * d * 1.3; if (f.at(x, z) > -40) bommie(x, z, r.range(1.5, 3.6)) }
  for (let i = 0; i < 70; i++) { const x = r.range(-380, 160), z = r.range(-330, 330); const y = f.at(x, z); if (y < -9 && f.mask(x, z)[2] < .3 && Math.hypot(x - 62, z - 300) > 45) bommie(x, z, r.range(1.1, 2.6), .8) }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 75; bommie(at('kelp').x + Math.cos(a) * d, at('kelp').z + Math.sin(a) * d, r.range(1.3, 3), .45) }
  for (const s of SITES) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r(), d = r.range(5, 12); bommie(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, r.range(1.3, 2.5), 1.2) }

  // ---- arches you can swim through
  const arch = (x: number, z: number, yaw: number, s: number, v: number, lift = 0) => {
    const y = f.at(x, z) + lift; yawQ(UP, 0, yaw); p.set(x, y, z); S.add('arch', v, p, s, q, .5 + v * .01); const Q = q.clone(), o = p.clone(), [w, h, th] = [[13, 11, 3.2], [10, 13, 2.8], [17, 10, 3.8]][v]
    PERCH.arches.push({ p: new Vector3(x, y + h * s * .5, z), yaw, s })
    for (let i = 0; i <= 14; i++) { const a = -.25 + i / 14 * (Math.PI + .5); p.set(Math.cos(a) * w, Math.sin(a) * h, 0).multiplyScalar(s).applyQuaternion(Q).add(o); col.add({ x: p.x, y: p.y, z: p.z, r: th * s * 1.12 }) }
    const g = S.source('arch', v), P = g.attributes.position.array, N = g.attributes.normal.array, m = P.length / 3
    for (let i = 0; i < 210 * s * density; i++) { const k = Math.floor(r() * m) * 3; n.set(N[k], N[k + 1], N[k + 2]).applyQuaternion(Q); p.set(P[k], P[k + 1], P[k + 2]).multiplyScalar(s).applyQuaternion(Q).add(o); if (p.y > -1.2 || p.y < f.at(p.x, p.z)) continue; let [id, sc] = pick(p.x, p.y, p.z, n.y); if (n.y < -.3) { id = r() < .6 ? 'soft' : 'tubes'; sc = r.range(.5, .9) } if (id === 'boulder' || id === 'barrel' && n.y < .3) continue; S.add(id, r.int(0, 5), p, sc * r.range(.6, .95), yawQ(n, .9), r()) }
  }
  arch(112, -8, 1.45, .62, 0); arch(150, 66, 1.2, .8, 1); arch(138, -106, 1.9, .75, 2); arch(-8, -238, .15, .55, 0); arch(430, -205, .5, .55, 1); arch(-168, 262, .9, .62, 2); arch(452, 150, .4, 1, 0); arch(500, 190, 1.7, .8, 1); arch(-85, 60, .7, .5, 0); arch(216, 8, 1.4, 1.0, 2, -3)

  // ---- reef carpet
  const step = 1.12 / Math.sqrt(density)
  for (let x = -480; x < 560; x += step) for (let z = -400; z < 420; z += step) {
    const px = x + (r() - .5) * step * 1.7, pz = z + (r() - .5) * step * 1.7, m = f.mask(px, pz); if (m[1] < .12) continue
    const prime = Math.max(1 - smooth(110, 170, Math.hypot(px - 10, pz) * .9), 1 - smooth(35, 70, Math.hypot(px - 440, pz + 230)), 1 - smooth(55, 75, Math.hypot(px + 40, pz + 290)), ...SITES.map(s => 1 - smooth(s.r, s.r * 1.5, Math.hypot(px - s.x, pz - s.z))))
    const patch = smooth(-.28, .22, fbm2(px * .07, pz * .07, 3)), y = f.at(px, pz); if (y > -1.4 || y < -95) continue
    if (r() > m[1] * (.05 + .80 * prime) * (.30 + .70 * patch) * (y < -45 ? .3 : 1)) continue
    f.normal(px, pz, n); const [id, s] = pick(px, y, pz, n.y); put(px, pz, id, s * r.range(.9, 1.35), id === 'table' ? .2 : .7, id === 'boulder' ? .16 : .03)
  }
  for (let i = 0; i < 2600 * density; i++) { const x = r.range(-560, 560), z = r.range(-420, 440), m = f.mask(x, z), y = f.at(x, z); if (y < -150 || y > .5) continue; if (m[0] > .2 || r() < .16) { const s = Math.pow(r(), 3) * 2.6 + .25; put(x, z, i % 5 < 2 ? 'boulder' : i % 5 < 3 ? 'slab' : 'rock', s, .6, .18); if (s > 1.3 && y < -2 && !bare(x, z)) { col.add({ x, y: y + .05 * s, z, r: .5 * s }); if (y > -45) for (let k = 0; k < 3; k++) { const a = r() * TAU, [id, sc] = pick(x, y, z, 1); if (id !== 'boulder') put(x + Math.cos(a) * s * .62, z + Math.sin(a) * s * .62, id, sc * .7) } } } }
  // ---- fallen rock: talus under every steep face, strays along the reef's foot, ledges that broke away
  { const R = rng(77), clear = (x: number, z: number) => Math.hypot(x - 62, z - 300) > 16 && Math.hypot(x - 18, z + 34) > 4 && !PERCH.arches.some(a => Math.hypot(x - a.p.x, z - a.p.z) < 4 * a.s)
    const drop = (x: number, z: number, id: string, s: number) => { const v = R.int(0, 9), a = R() * TAU; if (bare(x, z)) return; face(x, z, .35 + s * .3); f.surface(x, z, p); const y = p.y; p.addScaledVector(n, -s * (id === 'slab' ? .06 : .14)); S.add(id, v, p, s, q.setFromUnitVectors(UP, X.copy(UP).lerp(n, id === 'slab' ? .9 : .5).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, a)), R()); if (s > .85 && y < -1.5) col.add({ x: p.x, y: p.y + (id === 'slab' ? -.12 : .06) * s, z: p.z, r: .52 * s }) }
    let made = 0; const want = 2600 * density
    for (let i = 0; i < 60000 && made < want; i++) { const x = R.range(-560, 600), z = R.range(-420, 440), y = f.at(x, z); if (y > -.8 || y < -152) continue; const a = R() * TAU, d = R.range(4, 14), up = f.at(x + Math.cos(a) * d, z + Math.sin(a) * d) - y, m = f.mask(x, z), slope = f.normal(x, z, n, 1.5).y; if (slope < .72 || !clear(x, z)) continue
      const talus = up > d * .55 && up > 3, foot = m[0] > .10 && m[0] < .55; if (!talus && !(foot && R() < .20) && R() > .012) continue
      const n1 = talus ? R.int(2, 6) : R.int(1, 3); let s = Math.pow(R(), 2.6) * (talus ? 2.6 : 1.7) + .28; for (let k = 0; k < n1; k++) { const b = R() * TAU, e = k ? s * R.range(.6, 1.6) + .3 : 0, px = x + Math.cos(b) * e, pz = z + Math.sin(b) * e; drop(px, pz, R() < .30 ? 'slab' : 'boulder', s); made++; s = Math.max(.2, s * R.range(.35, .8)) } } }
  // ---- ballast stones and coral heads that rolled off the wreck
  { const R = rng(91); for (let i = 0; i < 90 * density; i++) { const a = R() * TAU, d = 8 + Math.abs(R.gauss()) * 11, x = 62 + Math.cos(a) * d, z = 300 + Math.sin(a) * d, s = .22 + Math.pow(R(), 3) * 1.1; face(x, z, .4); f.surface(x, z, p); p.y -= .15 * s; S.add(R() < .8 ? 'boulder' : 'slab', R.int(0, 9), p, s, yawQ(n, .6), R()) } }
  // ---- small wonders
  const small = (id: string, cnt: number, lo: number, hi: number, s0: number, s1: number, reef: number, list?: Vector3[], ry = 0) => { let k = 0; for (let i = 0; i < cnt * 40 && k < cnt; i++) { const x = r.range(-460, 520), z = r.range(-380, 400), y = f.at(x, z); if (y < lo || y > hi || f.mask(x, z)[1] < reef) continue; const s = r.range(s0, s1); put(x, z, id, s, .8, .02); list?.push(new Vector3(x, y + ry * s, z)); k++ } }
  small('anemone', 60, -30, -3, .9, 1.7, .5, PERCH.anemones, .3); small('urchin', 260, -40, -2, .22, .42, .3); small('star', 220, -60, -2, .28, .6, .1); small('clam', 16, -26, -3, .8, 1.5, .25, PERCH.clams, .3)
  for (const s of SITES.slice(0, 3)) { const x = s.x + 4, z = s.z - 5; put(x, z, 'anemone', 1.8, .7); PERCH.anemones.push(new Vector3(x, f.at(x, z) + .4, z)) }
  { const x = 7, z = 8; put(x, z, 'clam', 1.4, .6); PERCH.clams.push(new Vector3(x, f.at(x, z) + .4, z)) }
  // ---- kelp cathedral
  const kc = at('kelp')
  for (let i = 0; i < 1500 * density; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 118, x = kc.x + Math.cos(a) * d, z = kc.z + Math.sin(a) * d, y = f.at(x, z), m = f.mask(x, z); if (y > -8 || m[2] > -.12) continue; if (fbm2(x * .035, z * .035, 3) < -.10) continue; if (Math.hypot(x + 168, z - 262) < 10) continue; const s = Math.min(-y / 13.2, 1.7) * r.range(.90, 1.04); put(x, z, 'kelp', s, 0, 0) }

  // ---- the wreck
  const geo = galleon(1).build(), wm = propMaterials({ tex: 'wood', ts: 1, bump: .8, rough: .85, trans: 0, life: 0 }, tiles), wy = f.at(62, 300), wq = new Quaternion().setFromAxisAngle(UP, .62).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -.30)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), .035)), wp = new Vector3(62, wy - 1.9, 300)
  const one = (g: BufferGeometry, P: Vector3, Q: Quaternion, s: number) => { const ig = new InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); ig.setAttribute('iP', new InstancedBufferAttribute(new Float32Array([P.x, P.y, P.z, s]), 4)); ig.setAttribute('iQ', new InstancedBufferAttribute(new Float32Array([Q.x, Q.y, Q.z, Q.w]), 4)); ig.setAttribute('iT', new InstancedBufferAttribute(new Float32Array([1, 1, 1, .3]), 4)); ig.instanceCount = 1; return ig }
  const wreck = new Mesh(one(geo, wp, wq, 1), wm.color); wreck.frustumCulled = false; wreck.userData.depth = wm.depth; group.add(wreck); casters.push(wreck)
  for (const [a, b] of wreckPerches({ position: geo.attributes.position.array, normal: geo.attributes.normal.array }, 430 * density)) { p.set(...a).applyQuaternion(wq).add(wp); n.set(...b).applyQuaternion(wq); if (p.y < f.at(p.x, p.z) + .15) continue; const k = r(), id = k < .30 ? 'soft' : k < .46 ? 'tubes' : k < .60 ? 'fanB' : k < .72 ? 'plates' : k < .84 ? 'whip' : k < .92 ? 'finger' : 'plume'; S.add(id, r.int(0, 5), p, r.range(.35, .85), yawQ(n, .8), r()) }
  for (let i = -3; i <= 3; i++) { p.set(-1.6, 2.6, i * 4.4).applyQuaternion(wq).add(wp); col.add({ x: p.x, y: p.y, z: p.z, r: 2.9 - Math.abs(i) * .22 }) }
  // ---- the drowned bay: reef on both headlands and the two islands, kelp on the northern shore, and the bridge
  const gt = at('gate'), near = (x: number, z: number) => Math.hypot(x - gt.x, z - gt.z), clear = (x: number, z: number, k: number) => Math.abs(x - GATE.x) > k || Math.abs(z - GATE.z) > GATE.end + 2
  for (let i = 0, k = 0; i < 900 && k < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 125, x = gt.x + Math.cos(a) * d, z = gt.z + Math.sin(a) * d, y = f.at(x, z); if (y > -6 || y < -24 || f.mask(x, z)[0] < .3 || !clear(x, z, 9)) continue; bommie(x, z, r.range(1.1, 2.5), 1); k++ }
  for (let x = gt.x - 150; x < gt.x + 150; x += step) for (let z = gt.z - 150; z < gt.z + 150; z += step) { const px = x + (r() - .5) * step * 1.7, pz = z + (r() - .5) * step * 1.7, m = f.mask(px, pz); if (m[1] < .12) continue; const y = f.at(px, pz); if (y > -1.4 || y < -34 || !clear(px, pz, 5)) continue; if (r() > m[1] * .62 * (1 - smooth(105, 145, near(px, pz))) * (.25 + .75 * smooth(-.28, .22, fbm2(px * .07, pz * .07, 3)))) continue; f.normal(px, pz, n); const [id, s] = pick(px, y, pz, n.y); put(px, pz, id, s * r.range(.8, 1.25), id === 'table' ? .2 : .7, id === 'boulder' ? .16 : .03) }
  for (let i = 0; i < 520 * density; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 135, x = gt.x + Math.cos(a) * d, z = gt.z + Math.sin(a) * d, y = f.at(x, z), m = f.mask(x, z)[0], foot = m > .08 && m < .6; if (y > .3 || !(foot || r() < .10) || !clear(x, z, 7) && r() < .7) continue; const s = Math.pow(r(), 2.6) * 2 + .25; put(x, z, r() < .3 ? 'slab' : 'boulder', s, .6, .16); if (s > .85 && y < -1.5 && !bare(x, z)) col.add({ x, y: y + .1 * s, z, r: .5 * s }) }
  for (let i = 0; i < 420 * density; i++) { const x = gt.x + r.range(-120, 5), z = gt.z - r.range(42, 118), y = f.at(x, z); if (y > -6 || y < -23 || f.mask(x, z)[0] < .4 || !clear(x, z, 10) || fbm2(x * .05, z * .05, 3) < -.05) continue; put(x, z, 'kelp', Math.min(-y / 13.2, 1.7) * r.range(.9, 1.04), 0, 0) }
  for (let i = 0; i < 260 * density; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 125, x = gt.x + Math.cos(a) * d, z = gt.z + Math.sin(a) * d, y = f.at(x, z); if (y > -2 || f.mask(x, z)[0] < .35) continue; const k = r(); put(x, z, k < .5 ? 'urchin' : 'star', r.range(.22, .5), .8, .02) }
  const gate = makeGate(f, S, tiles, col, density); group.add(gate.group); casters.push(...gate.casters)
  void sat; void HALF
  SITES.forEach((s, i) => LIFE.uSites.value[i].set(s.x, s.z, s.r, -5))
  return { col, group, casters, gate, wreck: { p: wp, q: wq } }
}
export type Layout = ReturnType<typeof plant>
