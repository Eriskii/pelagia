import { Vector3 } from 'three'
import { clamp, damp, lookQuat, sat, TAU } from '../core/math'
import type { Field } from '../world/height'
import type { Colliders } from '../world/layout'
import { SPECIES } from '../fish/registry'
import { STAND } from '../fish/species/crustaceans'
import { SIT } from '../fish/species/cephalopods'
import type { Swimmer } from './agents'

export type Gait = 'swim' | 'walk' | 'creep' | 'arms' | 'drift'
/** How an animal that does not swim like a fish gets about. Speeds in m/s, quicker than life so that small ones still get somewhere. */
export interface Kin {
  gait: Gait
  top: number          // along the ground
  swim: number         // off the ground
  hop: number          // first push upwards
  sink: number         // how fast it settles again
  side?: boolean       // walks sideways
  back?: boolean       // tail-flicks away backwards
  belly?: boolean      // swims upside down
  any?: boolean        // no front: moves any way without turning
  land?: boolean       // can leave the water
  wave?: boolean       // swims by rippling its whole body
  root?: boolean       // lives in one spot
  sits?: boolean       // settles on the floor when it is near
}
const K = (gait: Gait, top: number, swim: number, hop: number, sink: number, x: Partial<Kin> = {}): Kin => ({ gait, top, swim, hop, sink, ...x })
const KIN: Record<string, Kin> = {
  sally: K('walk', 1.35, .7, 1.7, .85, { side: true, land: true }), spidercrab: K('walk', 1.5, .9, 1.5, 1.0, { side: true }), hermit: K('walk', .62, .4, 1.1, .9, { land: true }), claude: K('walk', 1.1, 1.1, 2.0, .45, { side: true, land: true }),
  lobster: K('walk', .85, 2.6, 1.4, .75, { back: true }), spinylobster: K('walk', .85, 2.4, 1.4, .75, { back: true }), cleanershrimp: K('walk', .34, .8, .7, .3), mantisshrimp: K('walk', .75, 2.0, 1.0, .5), isopod: K('walk', .55, .95, .8, .45, { belly: true }), horseshoe: K('walk', .60, .9, .8, .55, { belly: true, land: true }), seapig: K('walk', .30, .45, .5, .22),
  seacucumber: K('creep', .34, .5, .6, .25), seastar: K('creep', .40, .45, .7, .4, { any: true }), urchin: K('creep', .46, .45, .7, .4, { any: true }), spanishdancer: K('creep', .32, 1.15, .7, .10, { wave: true }), seabunny: K('creep', .17, .38, .45, .14), sponge: K('creep', .10, 0, 0, 1, { root: true, any: true }),
  octopus: K('arms', .95, 3.0, 1.2, .3, { sits: true }), bluering: K('arms', .5, 1.5, .8, .22, { sits: true }), flapjack: K('arms', .30, .9, .5, .12, { sits: true }),
}
export function kin(id: string): Kin { const k = KIN[id]; if (k) return k; const r = SPECIES[id].rig; return K(r === 'walker' ? 'walk' : r === 'soft' ? 'creep' : r === 'arms' ? 'arms' : r === 'jelly' ? 'drift' : 'swim', .5, 1, 1, .4) }
/** Height of the body's origin above the ground, in body lengths. */
export const stand = (id: string) => STAND[id] ?? SIT[id] ?? .10

/** What the animal wants right now: a direction over the ground, how eagerly (0..1, more when hurrying), and whether to push up. */
export interface Want { x: number; z: number; k: number; y: number; lift: boolean; face?: number }
/** Contact with the ground. */
export class Feet {
  on = true; n = new Vector3(0, 1, 0); vx = 0; vz = 0; vy = 0; flick = 0; spin = 0; fell = 0; sit = 1; wave = 0; dry = false
  onLand: (hard: number) => void = () => {}; onFlick: () => void = () => {}
}
const _n = new Vector3(), _f = new Vector3(), _u = new Vector3(), wrap = (a: number) => a - Math.round(a / TAU) * TAU
/** Rocks are walls to something this small; low ones are stepped over. */
export function around(col: Colliders, p: Vector3, r: number, floor: number, step: number) {
  const l = col.near(p.x, p.z); let hit = false; if (l) for (const b of l) { const dx = p.x - b.x, dz = p.z - b.z, d2 = dx * dx + dz * dz, dy = p.y - b.y, R = b.r + r; if (d2 + dy * dy >= R * R || d2 < 1e-6) continue; const top = b.y + Math.sqrt(Math.max(0, b.r * b.r - d2)); if (top < floor + step) continue; const want = Math.sqrt(Math.max(0, R * R - dy * dy)), d = Math.sqrt(d2), k = (want - d) / d; p.x += dx * k; p.z += dz * k; hit = true } return hit
}
/**
 * Move an animal along the bottom, or off it and back again. Feet stay planted because the gait advances exactly as fast as the body moves.
 * `fine` uses the exact drawn surface, for anything close enough to see its toes.
 */
/** Whatever is underfoot: the seabed, or the floor of a room. A room also keeps you inside it. */
export type Ground = Pick<Field, 'at' | 'ground' | 'normal' | 'groundNormal'> & { confine?(p: Vector3, r: number): void }
export function crawl(s: Swimmer, g: Feet, kn: Kin, id: string, f: Ground, col: Colliders, w: Want, dt: number, fine: boolean, sea = 0) {
  const p = s.p, L = s.L, look = SPECIES[id].look, h = Math.hypot(w.x, w.z), go = h > .01 && w.k > .01, on = g.on, dry = g.dry = p.y > sea + .02, top = on ? kn.top : kn.swim, tv = go ? top * w.k : 0, ac = on ? 7 : 2.4
  g.vx = damp(g.vx, go ? w.x / h * tv : 0, ac, dt); g.vz = damp(g.vz, go ? w.z / h * tv : 0, ac, dt); const sp = Math.hypot(g.vx, g.vz), my = Math.atan2(g.vx, g.vz)
  // ---- which way to face
  let face = s.yaw; if (w.face !== undefined) face = w.face; else if (!kn.any && sp > .06 * top && go) face = on && kn.side ? (Math.abs(wrap(my + Math.PI / 2 - s.yaw)) < Math.abs(wrap(my - Math.PI / 2 - s.yaw)) ? my + Math.PI / 2 : my - Math.PI / 2) : !on && kn.back && g.flick > 0 ? my + Math.PI : my
  const rate = clamp(3.4 * Math.pow(L, -.22), 2.2, 6) * (on ? 1 : .8); s.yawV = damp(s.yawV, clamp(wrap(face - s.yaw) * 5, -rate, rate), 9, dt); s.yaw += s.yawV * dt; if (g.spin > 0) { g.spin = Math.max(0, g.spin - dt * 1.7); s.yaw += TAU * 1.7 * dt }
  const ox = p.x, oz = p.z; p.x += g.vx * dt; p.z += g.vz * dt
  // ---- up and down
  const H = (x: number, z: number) => fine ? f.ground(x, z) : f.at(x, z); let gy = H(p.x, p.z), fl = gy + stand(id) * L * (kn.gait === 'arms' ? 1 : .985); if (around(col, p, L * .28, fl, L * .5 + .04)) { gy = H(p.x, p.z); fl = gy + stand(id) * L }
  if (!on && p.y < fl - L * .4 - .06) { p.x = ox; p.z = oz; g.vx *= .5; g.vz *= .5; gy = H(ox, oz); fl = gy + stand(id) * L } // afloat, a step is a wall
  if (on) {
    if (w.lift && kn.hop > 0) { g.on = false; g.vy = dry ? 2.6 : kn.hop; g.flick = 0; g.fell = 0 } else if (p.y - fl > L * .7 + .12) { g.on = false; g.vy = -.1; g.fell = 0 } else { p.y += (fl - p.y) * (1 - Math.exp(-dt * (p.y < fl ? 34 : 22))); g.vy = 0 }
  } else {
    g.fell += dt; const pulse = kn.back ? .55 + .9 * Math.max(0, Math.sin(g.flick * 9.5)) : 1; if (dry) g.vy -= 9.81 * dt; else g.vy = damp(g.vy, w.lift ? Math.max(kn.swim * .55, kn.hop * .8) * pulse : -kn.sink + w.y * kn.swim * .8 * sat(w.k), w.lift ? 3 : 1.7, dt); p.y += g.vy * dt
    if (!dry && p.y > sea - stand(id) * L - .03) { p.y = sea - stand(id) * L - .03; g.vy = Math.min(g.vy, 0) } if (p.y <= fl && g.vy <= .05) { p.y = Math.max(p.y, fl - .02 * L); if (g.fell > .25) g.onLand(sat(-g.vy / 1.2)); g.on = true; g.flick = 0 } else if (p.y < fl) p.y += (fl - p.y) * (1 - Math.exp(-dt * 26))
    if (kn.back && (w.lift || (go && w.k > 1))) { const a = Math.floor(g.flick * 9.5 / TAU); g.flick += dt; if (Math.floor(g.flick * 9.5 / TAU) !== a) g.onFlick() } else g.flick = 0
  }
  f.confine?.(p, L * .3)
  // ---- stance: the body lies along the slope it stands on
  if (g.on) { if (fine) f.groundNormal(p.x, p.z, _n, Math.max(.035, L * .30)); else f.normal(p.x, p.z, _n, Math.max(.6, L * .4)); if (_n.y < .35) _n.set(_n.x, .35, _n.z).normalize() } else _n.set(0, 1, 0)
  g.n.lerp(_n, 1 - Math.exp(-dt * (g.on ? 9 : 3))).normalize(); const c = Math.cos(s.pitch); s.pitch = damp(s.pitch, g.on ? 0 : clamp(g.vy / (sp + .6) * .8, -.7, .7), 4, dt); _f.set(Math.sin(s.yaw) * c, Math.sin(s.pitch), Math.cos(s.yaw) * c); _u.copy(_f).addScaledVector(g.n, -_f.dot(g.n)); if (g.on && _u.lengthSq() > .02) _f.copy(_u).normalize()
  g.wave = damp(g.wave, g.on ? 0 : 1, 3, dt); s.roll = damp(s.roll, g.on ? 0 : kn.belly && (w.lift || go) ? Math.PI : clamp(-s.yawV * .3, -.6, .6), kn.belly ? 2.6 : 3, dt); lookQuat(s.q, _f, s.roll, g.n); s.fwd.copy(_f); s.speed = sp; s.v.set(g.vx, g.vy, g.vz)
  // ---- limbs
  const turn = clamp(s.yawV * .30, -.6, .6), e = sat(sp / (kn.top + 1e-4))
  if (kn.gait === 'walk') {
    if (g.on) { const a = go || sp > .03 * kn.top ? .42 + .58 * e : 0; s.amp = s.amp < 0 ? damp(s.amp, .02, 9, dt) : damp(s.amp, a, 8, dt); const st = Math.max(look.wave[0] * Math.max(s.amp, .3) * L, 1e-3); s.phase += dt * TAU * .6 * Math.max(sp / st, Math.min(1.6, Math.abs(s.yawV) * 1.3) * (s.amp > .1 || Math.abs(s.yawV) > .2 ? 1 : 0)) }
    else { s.amp = damp(s.amp, -1, 5, dt); s.phase += dt * (go || w.lift ? 13 : 4) }
    const rel = wrap(my - s.yaw); if (sp > .05 * kn.top) s.spread += wrap(rel - s.spread) * (1 - Math.exp(-dt * 10)); s.turn = damp(s.turn, turn, 8, dt); s.bend = damp(s.bend, kn.back && !g.on && g.flick > 0 ? 1.9 * (.5 + .5 * Math.sin(g.flick * 9.5 - 1.2)) : g.on ? .10 : .35, 16, dt)
  } else {
    s.phase += dt * (g.on ? 1.6 + 6.5 * e : kn.wave ? 6.5 : 3); s.amp = damp(s.amp, g.on ? e : .7, 4, dt); s.spread = kn.gait === 'arms' ? damp(s.spread, 1, 3, dt) : damp(s.spread, g.on ? 0 : 1, 2.4, dt); s.turn = damp(s.turn, turn * (kn.any ? 0 : 1), 4, dt); s.bend = damp(s.bend, 0, 3, dt)
  }
}
/** Pulse of a jet: strong push, long glide. */
export const jet = (ph: number) => .62 + .76 * Math.max(0, Math.sin(ph)) ** 1.5
