import { Vector3 } from 'three'
import { PLACES } from '../height'
import { PERCH } from '../layout'
import { f3, lerp, n3, sat, TAU, type V3 } from '../meshing'
import { propMaterials } from '../propmat'
import { nets, perches, Stage, UP, yaw, type Ctx } from './kit'

/** A coral pillar, undercut by the current and shelved like a wedding cake. */
const pillar = (sd: number, H: number, R: number) => (x: number, y: number, z: number) => {
  const t = y / H, a = Math.atan2(z, x), ox = .5 * R * f3(sd, y * .12, 3, 2) * 2, oz = .5 * R * f3(sd + 9, y * .12, 3, 2) * 2, r = Math.hypot(x - ox, z - oz), sh = Math.abs(((y * (4.2 / H) + n3(Math.cos(a) * .7 + sd, y * .1, Math.sin(a) * .7) * .9) % 1 + 1) % 1 - .5) * 2, w = R * (.50 + .62 * Math.pow(sat(t), .8) - .75 * Math.pow(sat(t - .72) / .28, 2.4) + .42 * Math.pow(sat(1 - t * 5), 2)) * (1 + .22 * Math.sin(a * 3 + sd) + .13 * Math.sin(a * 5 + sd * 2 + y * .3)) + sh * sh * R * .26
  return (Math.max(r - w, y - H * (1 + .10 * n3(x * .5 + sd, 1, z * .5)), -1.5 - y) - .9 * f3(x * .45, y * .45, z * .45 + sd, 3) - .22 * Math.abs(n3(x * 1.7, y * 1.7, z * 1.7))) * .75
}
/** The Cleaning Station: where the giants queue, politely, to have their gills seen to. */
export function makeSpa(k: Ctx) {
  const P = PLACES.spa, st = new Stage(k, new Vector3(P.x, -12, P.z), 150, 1013), { f } = k, r = st.r, V = (x: number, y: number, z: number) => new Vector3(x, y, z), m = propMaterials({ tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, life: 0 }, k.tiles, f)
  const P3: [number, number, number, number][] = [[-6, 3, 9.6, 4.0], [8, 8, 7.2, 3.1], [3, -10, 5.6, 2.9], [-14, -7, 4.2, 2.2]]
  P3.forEach(([x, z, H, R], i) => { const y = f.at(P.x + x, P.z + z) - .6, s = pillar(i * 7.3 + 1, H, R), W = R * 2.2, mk = (e: number) => nets(s, [-W, -1.4, -W], [W, H + 1.4, W], e, (_p, n): V3 => [.94, .92, .88 + .05 * n[1]], .55), hi = mk(.34), lo = mk(.85), at = { p: V(P.x + x, y, P.z + z), seed: .1 + i * .2 }; st.add([hi, lo], [at], m, [22, 150], { cast: true })
    for (let q = .4; q < H; q += R * .5) { const t = q / H; st.solid(P.x + x, y + q, P.z + z, R * (.55 + .55 * t - .5 * Math.pow(sat(t - .75) / .25, 2)) + .2) } PERCH.bommies.push({ x: P.x + x, y: y + H, z: P.z + z, r: R })
    perches(lo.build(), 205 * R * k.density / 3 * (H / 8), r, at, (p, n) => { if (p.y < f.at(p.x, p.z) + .1) return; const q = r(), c = r.range(.7, 1.5); if (n.y < -.3) { if (q < .7) st.grow(q < .5 ? 'soft' : q < .6 ? 'tubes' : 'ear', p, n, c * .9, .95) } else if (n.y > .45) st.grow(q < .30 ? 'table' : q < .48 ? 'staghorn' : q < .60 ? 'finger' : q < .70 ? 'plates' : q < .79 ? 'leather' : q < .87 ? 'massive' : q < .94 ? 'anemone' : 'brain', p, n, c * 1.1, q < .3 ? .2 : .6); else st.grow(q < .28 ? 'fanA' : q < .46 ? 'fanB' : q < .66 ? 'soft' : q < .76 ? 'plates' : q < .85 ? 'tubes' : q < .93 ? 'rope' : 'vase', p, n, c, .9) }) })
  for (let i = 0; i < 240 * k.density; i++) { const a = r() * TAU, d = 9 + Math.abs(r.gauss()) * 9, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (n3(x * .13, 7, z * .13) < .02) continue; const p = f.surface(x, z, V(0, 0, 0)), q = r(); st.grow(q < .3 ? 'staghorn' : q < .5 ? 'table' : q < .64 ? 'finger' : q < .76 ? 'leather' : q < .88 ? 'soft' : 'massive', p, UP, r.range(.7, 1.7), .5) }
  void lerp; void yaw
  return st
}
