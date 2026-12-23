import { Group, type Mesh, Quaternion, Vector3 } from 'three'
import { pick as pickAt } from './pick'
import { fbm2, noise2, rng, sat, smooth, TAU } from '../core/math'
import { HALF, PLACES, type Field } from './height'
import type { Scatter } from './scatter'
import { makeWreck, wreckPerches } from './wreck'
import { doorstep, GATE, makeGate } from './gate'
import { makePlaces, taken } from './places'
import { LIFE } from './terrain'
import type { Tiles } from './tiles'
import type { RockPiece } from './rocks'
import { layRocks } from './reefrock'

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
const bare = (x: number, z: number) => taken(x, z) || doorstep(x, z) || Math.hypot(x - PLACES.fall.x, z - PLACES.fall.z) < 14
const UP = new Vector3(0, 1, 0), X = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3()

export class Colliders {
  private m = new Map<number, Ball[]>(); private C = 24
  add(b: Ball) { const C = this.C; for (let i = Math.floor((b.x - b.r) / C); i <= Math.floor((b.x + b.r) / C); i++) for (let j = Math.floor((b.z - b.r) / C); j <= Math.floor((b.z + b.r) / C); j++) { const k = (i + 99) * 256 + j + 99; (this.m.get(k) ?? this.m.set(k, []).get(k)!).push(b) } }
  near(x: number, z: number) { return this.m.get((Math.floor(x / this.C) + 99) * 256 + Math.floor(z / this.C) + 99) }
  /** Push a sphere out of any rock it overlaps. Returns true when it touched. */
  inside(x: number, y: number, z: number, k = 1) { const l = this.near(x, z); if (l) for (const b of l) if ((x - b.x) ** 2 + (y - b.y) ** 2 + (z - b.z) ** 2 < (b.r * k) ** 2) return true; return false }
  resolve(p: Vector3, r: number) { let hit = false; const l = this.near(p.x, p.z); if (l) for (const b of l) { const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z, d2 = dx * dx + dy * dy + dz * dz, R = b.r + r; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; hit = true } } return hit }
}

export function plant(f: Field, S: Scatter, tiles: Tiles, density: number, rocks: RockPiece[]) {
  const r = rng(2024), col = new Colliders(), q = new Quaternion(), n = new Vector3(), p = new Vector3(), group = new Group(), casters: Mesh[] = []
  const yawQ = (nr: Vector3, align: number, yaw = r() * TAU) => q.setFromUnitVectors(UP, X.copy(UP).lerp(nr, align).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, yaw))
  const pick = (x: number, y: number, z: number, ny: number) => pickAt(r, x, y, z, ny)
  // things root in the surface that is really drawn, so they sit on ledges and in cracks
  const face = (x: number, z: number, e = .3) => { f.surface(x + e, z, _a).sub(f.surface(x - e, z, _b)); f.surface(x, z + e, _c).sub(f.surface(x, z - e, _d)); return n.crossVectors(_c, _a).normalize() }
  const put = (x: number, z: number, id: string, s: number, align = .5, sink = 0, v = r.int(0, 9)) => { face(x, z, Math.min(.2 + s * .15, .5)); f.surface(x, z, p); const y = p.y; p.y -= sink * s; yawQ(n, align); const sd = r(); if (!bare(x, z) && !col.inside(x, y + .1, z, .92)) S.add(id, v, p, s, q, sd); return y }

  // ---- bommies: each one is a small garden in itself
  const bommie = (x: number, z: number, s: number, dress = 1) => {
    if (taken(x, z) || col.inside(x, f.at(x, z) + .6 * s, z)) return; const y = f.at(x, z), t = r(), id = t < .55 ? 'head' : t < .75 && -y > s * 3.4 ? 'spire' : 'crust', k = s * (id === 'crust' ? .40 : .44), pc = rocks.filter(q => q.id === id), v = r.int(0, pc.length - 1), A = pc[v].anchors, m = A.length / 7, foot = (id === 'crust' ? .3 : id === 'head' ? 2.35 : 2.5) * k; yawQ(UP, 0); p.set(x, y + foot, z); S.add(id, v, p, k, q, r(), r.int(0, 5), .1); const o = p.clone(), Q = q.clone()
    let top = y + .5 * s; for (const b of pc[v].balls) { p.set(b[0], b[1], b[2]).multiplyScalar(k).applyQuaternion(Q).add(o); const R = b[3] * k; if (R < .25 || p.y + R < y) continue; col.add({ x: p.x, y: p.y, z: p.z, r: R }); f.raise(p.x, p.z, R, p.y + R); top = Math.max(top, p.y + R) } PERCH.bommies.push({ x, y: top, z, r: s })
    for (let i = 0; i < 26 * s * density * dress; i++) { const c = Math.floor(r() * m) * 7; n.set(A[c + 3], A[c + 4], A[c + 5]).applyQuaternion(Q); if (n.y < -.25) continue; p.set(A[c], A[c + 1], A[c + 2]).multiplyScalar(k).applyQuaternion(Q).add(o); if (p.y < f.at(p.x, p.z) + .1) continue; const [id, sc] = pick(p.x, p.y, p.z, n.y); if (id === 'boulder') continue; const w = sc * r.range(.55, .85); p.addScaledVector(n, -.05 * w); S.add(id, r.int(0, 5), p, w, yawQ(n, id === 'table' ? .25 : .85), r()) }
  }
  const at = (k: keyof typeof PLACES) => PLACES[k]
  // ---- the rock itself: ledges, heads, crusts and fallen blocks, with the reef growing on them
  const ways = [[112, -8, 9], [150, 66, 12], [138, -106, 14], [-8, -238, 9], [430, -205, 9], [-168, 262, 13], [452, 150, 14], [500, 190, 13], [-85, 60, 8], [216, 8, 18]]
  const made = layRocks(f, S, rocks, density, { clear: (x, z, q) => !bare(x, z) && !taken(x, z, q) && Math.hypot(x, z) > 7 + q && Math.hypot(x - 62, z - 300) > 17 + q && Math.hypot(x - 96, z - 4) > 5 + q && !ways.some(w => Math.hypot(x - w[0], z - w[1]) < w[2] + q * .5) && !SITES.some(s => Math.hypot(x - s.x, z - s.z) < 3 + q) && (Math.abs(x - GATE.x) > 9 + q || Math.abs(z - GATE.z) > GATE.end + 4 + q) && Math.hypot(x - PLACES.fall.x, z - PLACES.fall.z) > 16 + q && !(doorstep(x + q, z) || doorstep(x - q, z) || doorstep(x, z + q) || doorstep(x, z - q)),
    ball: (x, y, z, r) => col.add({ x, y, z, r }),
    grow: (P, N, open, s) => { let [id, sc] = pick(P.x, P.y, P.z, open < .5 ? .5 : N.y); if (id === 'boulder' || id === 'barrel' && N.y < .6) return; sc *= r.range(.5, .95) * Math.min(1.15, .7 + s * .4); p.copy(P).addScaledVector(N, -.05 * sc); S.add(id, r.int(0, 5), p, sc, yawQ(N, id === 'table' ? .3 : .85), r()) },
    film: (P, N, open) => { const t = r(), dim = open < .55 || N.y < .1, id = dim ? (t < .34 ? 'filmA' : t < .56 ? 'tunicate' : t < .74 ? 'encrust' : t < .86 ? 'mound' : t < .94 ? 'zoa' : 'soft') : t < .24 ? 'encrust' : t < .40 ? 'zoa' : t < .54 ? 'halimeda' : t < .66 ? 'favia' : t < .76 ? 'pocillo' : t < .85 ? 'filmA' : t < .93 ? 'bush' : 'padina', big = id === 'encrust' || id === 'filmA' ? r.range(.35, 1.0) : id === 'zoa' || id === 'tunicate' ? r.range(.6, 1.3) : id === 'halimeda' || id === 'padina' ? r.range(.5, 1) : r.range(.16, .40); p.copy(P).addScaledVector(N, -.04 * big); S.add(id, r.int(0, 5), p, big, yawQ(N, .95), r()) } })
  console.info('rocks', JSON.stringify(made), 'planted', S.count)
  for (let i = 0; i < 74; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 128, x = at('garden').x + Math.cos(a) * d * 1.15, z = at('garden').z + Math.sin(a) * d; if (Math.hypot(x, z) < 9) continue; bommie(x, z, r.range(1.5, 3.4) * (f.mask(x, z)[1] > .5 ? 1 : .75)) }
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .2, d = 45 + r.gauss() * 4; bommie(at('hole').x + Math.cos(a) * d, at('hole').z + Math.sin(a) * d, r.range(1.3, 2.6)) }
  for (let i = 0; i < 20; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 30; const x = at('mount').x + Math.cos(a) * d, z = at('mount').z + Math.sin(a) * d * 1.3; if (f.at(x, z) > -40) bommie(x, z, r.range(1.5, 3.6)) }
  for (let i = 0; i < 70; i++) { const x = r.range(-380, 160), z = r.range(-330, 330); const y = f.at(x, z); if (y < -9 && f.mask(x, z)[2] < .3 && Math.hypot(x - 62, z - 300) > 45) bommie(x, z, r.range(1.1, 2.6), .8) }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 75; bommie(at('kelp').x + Math.cos(a) * d, at('kelp').z + Math.sin(a) * d, r.range(1.3, 3), .45) }
  for (const s of SITES) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r(), d = r.range(5, 12); bommie(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, r.range(1.3, 2.5), 1.2) }

  // ---- arches you can swim through
  const arch = (x: number, z: number, yaw: number, s: number, v: number, lift = 0) => {
    const y = f.at(x, z) + lift; yawQ(UP, 0, yaw); p.set(x, y, z); S.add('arch', v, p, s, q, .5 + v * .01, 0, .08); const Q = q.clone(), o = p.clone(), [w, h, th] = [[13, 11, 3.2], [10, 13, 2.8], [17, 10, 3.8]][v]
    PERCH.arches.push({ p: new Vector3(x, y + h * s * .5, z), yaw, s })
    for (let i = 0; i <= 14; i++) { const a = -.25 + i / 14 * (Math.PI + .5); p.set(Math.cos(a) * w, Math.sin(a) * h, 0).multiplyScalar(s).applyQuaternion(Q).add(o); col.add({ x: p.x, y: p.y, z: p.z, r: th * s * 1.12 }) }
    const A = rocks.filter(k => k.id === 'arch')[v].anchors, m = A.length / 7
    for (let i = 0; i < 230 * s * density; i++) { const k = Math.floor(r() * m) * 7; n.set(A[k + 3], A[k + 4], A[k + 5]).applyQuaternion(Q); p.set(A[k], A[k + 1], A[k + 2]).multiplyScalar(s).applyQuaternion(Q).add(o); if (p.y > -1.2 || p.y < f.at(p.x, p.z)) continue; let [id, sc] = pick(p.x, p.y, p.z, n.y); if (n.y < -.3) { id = r() < .6 ? 'soft' : 'tubes'; sc = r.range(.5, .9) } if (id === 'boulder' || id === 'barrel' && n.y < .3) continue; S.add(id, r.int(0, 5), p, sc * r.range(.6, .95), yawQ(n, .9), r()) }
  }
  arch(112, -8, 1.45, .62, 0); arch(150, 66, 1.2, .8, 1); arch(138, -106, 1.9, .75, 2); arch(-8, -238, .15, .55, 0); arch(430, -205, .5, .55, 1); arch(-168, 262, .9, .62, 2); arch(452, 150, .4, 1, 0); arch(500, 190, 1.7, .8, 1); arch(-85, 60, .7, .5, 0); arch(216, 8, 1.4, 1.0, 2, -3)

  // ---- reef carpet
  const step = .72 / Math.sqrt(density)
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
  const wy = f.at(62, 300), wq = new Quaternion().setFromAxisAngle(UP, .62).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -.30)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), .035)), wp = new Vector3(62, wy - 1.9, 300), { st: ship, geo } = makeWreck({ f, S, tiles, col, density }, wp, wq); group.add(ship.group); casters.push(...ship.casters)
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
  const places = makePlaces({ f, S, tiles, col, density, rocks }); group.add(places.group); casters.push(...places.casters)
  void sat; void HALF
  SITES.forEach((s, i) => LIFE.uSites.value[i].set(s.x, s.z, s.r, -5))
  return { col, group, casters, gate, places, wreck: { p: wp, q: wq } }
}
export type Layout = ReturnType<typeof plant>
