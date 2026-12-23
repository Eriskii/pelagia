import { Quaternion, Vector3 } from 'three'
import { fbm2, rng, smooth, TAU } from '../core/math'
import { PLACES, type Field } from './height'
import type { RockPiece } from './rocks'
import type { Scatter } from './scatter'

interface Keep { /** ground nothing big may stand on */ clear: (x: number, z: number, r: number) => boolean; ball: (x: number, y: number, z: number, r: number) => void; /** a living reef hangs corals here: point, normal, how open */ grow: (p: Vector3, n: Vector3, open: number, s: number) => void; /** and small things take what is left */ film: (p: Vector3, n: Vector3, open: number) => void }
/** Where a piece rests, measured from its own middle: how far its foot is below, and how far to push it into a slope. */
const FOOT: Record<string, number> = { ledge: .55, buttress: 1.2, shelf: .5, head: 2.35, spire: 2.5, pile: .55, crust: .28 }
const UP = new Vector3(0, 1, 0)

/** Dress the seabed in real rock. Walls get ledges, shelves and ribs; reef tops get heads and riddled crusts; the feet of slopes get what fell down. */
export function layRocks(f: Field, S: Scatter, pieces: RockPiece[], density: number, k: Keep) {
  const R = rng(5150), by = new Map<string, RockPiece[]>(); for (const p of pieces) (by.get(p.id) ?? by.set(p.id, []).get(p.id)!).push(p)
  const n = new Vector3(), p = new Vector3(), q = new Quaternion(), a = new Vector3(), an = new Vector3(), tilt = new Quaternion()
  // spacing in three dimensions, so a wall fills as evenly as a plain
  const C = 5, grid = new Map<number, number[]>(), key = (i: number, j: number, l: number) => (i + 200) * 90000 + (j + 60) * 400 + l + 200
  const taken = (x: number, y: number, z: number, r: number) => { const i = Math.floor(x / C), j = Math.floor(y / C), l = Math.floor(z / C); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) for (let w = -2; w <= 2; w++) { const c = grid.get(key(i + u, j + v, l + w)); if (c) for (let o = 0; o < c.length; o += 4) if ((c[o] - x) ** 2 + (c[o + 1] - y) ** 2 * 1.5 + (c[o + 2] - z) ** 2 < ((c[o + 3] + r) * .5) ** 2) return true } return false }
  const claim = (x: number, y: number, z: number, r: number) => { const h = key(Math.floor(x / C), Math.floor(y / C), Math.floor(z / C)); (grid.get(h) ?? grid.set(h, []).get(h)!).push(x, y, z, r) }
  const made: Record<string, number> = {}
  const set = (id: string, x: number, z: number, s: number, ny: number, reef: number) => {
    const list = by.get(id)!, v = R.int(0, list.length - 1), pc = list[v], out = Math.atan2(n.x, n.z), wall = id === 'ledge' || id === 'shelf' || id === 'buttress', y = f.at(x, z), sl = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(ny, .2)
    const yaw = wall ? out + (R() - .5) * .7 : R() * TAU; q.setFromAxisAngle(UP, yaw); tilt.setFromAxisAngle(a.set(R() - .5, 0, R() - .5).normalize(), wall ? (R() - .5) * .16 : (R() - .5) * .3)
    p.set(x, y + FOOT[id] * s, z); if (wall) { const into = s * (id === 'buttress' ? .5 : id === 'shelf' ? .3 : .65); p.x -= Math.sin(out) * into; p.z -= Math.cos(out) * into; if (sl > 1) p.y -= FOOT[id] * s * .8 } else { p.y -= Math.min(sl, 1) * s * 1.2; const o = tilt.clone().setFromUnitVectors(UP, a.copy(UP).lerp(n, .35).normalize()); q.premultiply(o) } q.premultiply(tilt)
    S.add(id, v, p, s, q, R(), R.int(0, 5), .10); made[id] = (made[id] ?? 0) + 1
    for (const b of pc.balls) { a.set(b[0], b[1], b[2]).multiplyScalar(s).applyQuaternion(q).add(p); const r = b[3] * s; if (r < .3 || a.y + r < f.at(a.x, a.z)) continue; k.ball(a.x, a.y, a.z, r); f.raise(a.x, a.z, r, a.y + r) }
    if (reef > .05) { const A = pc.anchors, N = A.length / 7, want = Math.min(N * .5, (y < -45 ? 6 : 26) * s * s * density * reef), more = y > -45 && reef > .22 ? Math.min(N, want + 60 * s * s * density * reef) : want; for (let i = 0, o = R.int(0, N - 1); i < more; i++) { const c = ((o + i) % N) * 7; an.set(A[c + 3], A[c + 4], A[c + 5]).applyQuaternion(q); if (an.y < -.35) continue; a.set(A[c], A[c + 1], A[c + 2]).multiplyScalar(s).applyQuaternion(q).add(p); if (a.y > -1.1 || a.y < f.at(a.x, a.z) + .12) continue; if (i < want) k.grow(a, an, A[c + 6], s); else k.film(a, an, A[c + 6]) } }
  }
  const near = (x: number, z: number, id: keyof typeof PLACES, r0: number, r1: number) => 1 - smooth(r0, r1, Math.hypot(x - PLACES[id].x, z - PLACES[id].z))
  // big ones first, then the gaps are filled with smaller
  for (const [darts, s0, s1, gap, share] of [[26000, 1.15, 1.75, 6.4, 1], [60000, .66, 1.1, 5.6, .9], [90000, .34, .62, 5.4, .8]]) for (let i = 0; i < darts; i++) {
    // most darts go where the player will be
    const w = R(), c = w < .20 ? PLACES.garden : w < .27 ? PLACES.hole : w < .36 ? PLACES.mount : w < .45 ? PLACES.gate : w < .50 ? PLACES.kelp : w < .56 ? PLACES.wall : null
    const ra = Math.sqrt(R()) * (c === PLACES.garden ? 150 : c === PLACES.hole ? 62 : c === PLACES.wall ? 110 : 120), th = R() * TAU, x = c ? c.x + Math.cos(th) * ra : R.range(-560, 600), z = c ? c.z + Math.sin(th) * ra * (c === PLACES.wall ? 1.6 : 1) : R.range(-560, 440), y = f.at(x, z); if (y > -2.2 || y < -158) continue
    const m = f.mask(x, z); if (m[0] < .12) { if (R() > .12) continue } const ny = f.normal(x, z, n, 2.6).y, s = s0 + (s1 - s0) * R() ** 1.4, r = gap * s; if (m[0] < .3 && ny > .9 && R() > .10) continue
    if (!k.clear(x, z, 3.4 * s) || taken(x, y, z, r)) continue; const t = R(), patch = fbm2(x * .04 + 9, z * .04, 3), roof = -y - 1.2; let id = ''
    if (ny < .60) id = t < .42 ? 'ledge' : t < .74 ? 'shelf' : 'buttress'
    else if (ny < .84) id = t < .50 ? 'ledge' : t < .68 ? 'shelf' : t < .84 ? 'crust' : t < .94 ? 'head' : 'pile'
    else if (m[0] > .45) { if (R() > .34 + patch * .9 + near(x, z, 'garden', 60, 150) * .12) continue; id = t < .40 ? 'head' : t < .74 ? 'crust' : t < .82 ? 'spire' : t < .92 ? 'ledge' : 'pile' }
    else id = t < .8 ? 'pile' : 'crust'
    if (id === 'spire' && (s < .5 || roof < 7 * s) || id === 'head' && roof < 5.6 * s) id = 'crust'
    if (y < -62 && (id === 'head' || id === 'crust')) id = R() < .6 ? 'pile' : 'ledge'
    claim(x, y, z, r); set(id, x, z, s, ny, Math.max(m[1], m[0] * .50) * (1 - smooth(-70, -110, y) * .7))
  }
  return made
}
