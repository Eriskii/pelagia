import { Vector3 } from 'three'
import { clamp, damp, lookQuat, rng, TAU, type RNG } from '../core/math'
import type { Field } from '../world/height'
import type { Colliders } from '../world/layout'
import { SPECIES } from '../fish/registry'
import { Swimmer } from './agents'
import { crawl, Feet, jet, kin, stand, type Kin, type Want } from './body'
import { EYE, type Drawer } from './pools'

export interface Company { x: number; y: number; z: number; r: number; calm: number }
/** mood: roam wanders, sit is an octopus at home, root stays put, burrow is a garden eel, drift-swims is a dancer that takes off now and then */
export interface CritterOpt { sp: string; home: Vector3; r: number; size?: number; mood?: 'roam' | 'sit' | 'root' | 'burrow'; pace?: number; behind?: Critter; tag?: string }
const _d = new Vector3(), _v = new Vector3()
/** Everything that lives on the bottom. */
export class Critter {
  s: Swimmer; g = new Feet(); kn: Kin; near = 1e9; t: number; r: RNG; goal = new Vector3(); wait = 0; dance = 0; hide = 0; fear = 0; hidden = false; line = -1; five = 0; private out = .6; private fly = 0; private ready = false; private stuck = 0; trail: Vector3[] = []; private way = new Vector3()
  /** set when it bolts, for the puff of sand or ink */
  puff = 0
  constructor(public o: CritterOpt, private pool: Drawer, private f: Field, private col: Colliders, seed: number) {
    this.r = rng(seed * 911 + 17); this.t = this.r() * 90; this.s = new Swimmer(SPECIES[o.sp].size * (o.size ?? this.r.range(.84, 1.14)), this.r()); this.kn = kin(o.sp); if (o.mood !== 'burrow') for (let k = 0, x = o.home.x, z = o.home.z; k < 40 && col.inside(o.home.x, o.home.y + .12, o.home.z, 1.04); k++) { const a = k * 2.4, d = .35 * Math.sqrt(k + 1) * 1.4; o.home.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); o.home.y = f.at(o.home.x, o.home.z) } /* never born inside a rock */ this.s.p.copy(o.home); this.s.yaw = this.r() * TAU; this.wait = this.r() * 6; this.goal.copy(o.home); this.s.amp = 0; if (o.mood === 'sit') { this.hide = 1; this.s.spread = 1 }
  }
  private pick() { const { o, r, s } = this; for (let k = 0; k < 6; k++) { const a = r() * TAU, d = Math.sqrt(r()) * o.r, x = o.home.x + Math.cos(a) * d, z = o.home.z + Math.sin(a) * d, y = this.f.at(x, z); if (y > (this.kn.land ? 1.1 : -.5) || Math.abs(y - s.p.y) > 2.5 + d * .7 || this.col.inside(x, y + .1, z)) continue; this.goal.set(x, y, z); return } this.goal.copy(o.home) }
  /** You sang nearby. */
  hear(at: Vector3) { this.dance = 5; this.s.glow = Math.max(this.s.glow, .7); this.hide = 0; this.fear = 0; this.goal.copy(at) }
  update(dt: number, pl: Company, conga: Vector3 | null) {
    const { s, g, o, kn } = this, p = s.p; this.t += dt; const dx = pl.x - p.x, dy = pl.y - p.y, dz = pl.z - p.z, dp = this.near = Math.hypot(dx, dy, dz), de = Math.hypot(p.x - EYE.x, p.y - EYE.y, p.z - EYE.z), vis = clamp(26 + s.L * 90, 34, 170)
    if (de > vis) { if (conga && de > vis * 1.6) this.line = -1; if (!conga && !o.behind) return; if (de > vis * 1.6) return } const fine = de < 9 + s.L * 14
    if (!this.ready) { this.ready = true; const y = this.f.ground(p.x, p.z); p.y = y + stand(o.sp) * s.L } this.five = Math.max(0, this.five - dt); this.dance = Math.max(0, this.dance - dt); this.puff = 0
    if (o.mood === 'burrow') { this.eel(dt, dp, pl); return }
    if (o.mood === 'root') { if (fine) p.y = this.f.ground(p.x, p.z) + stand(o.sp) * s.L; this.f.normal(p.x, p.z, _v, 1).lerp(_d.set(0, 1, 0), .55).normalize(); g.n.copy(_v); s.phase += dt * 1.4; s.amp = .2; s.mouth = 1; _d.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)); _d.addScaledVector(g.n, -_d.dot(g.n)); lookQuat(s.q, _d, 0, g.n); s.glow = Math.max(0, s.glow - dt * .4); s.draw(this.pool); return }
    const loud = dp < 1.6 + pl.r * 1.7 + s.L * 1.2 && pl.calm < .45; if (loud && this.dance <= 0 && !conga) { if (this.fear <= 0) this.puff = kn.sits ? 3 : 4; this.fear = 2.6 } this.fear = Math.max(0, this.fear - dt); const calm = dp < 3.2 + s.L * 2 + pl.r && pl.calm > .55, w: Want = { x: 0, z: 0, k: 0, y: 0, lift: false }
    if (kn.sits) { this.arms(dt, dp, calm, pl); return }
    const pace = o.pace ?? .42; let want: Vector3 | null = null, k = pace
    if (conga) { want = conga; const d = Math.hypot(conga.x - p.x, conga.z - p.z); k = clamp(d * 1.3 / kn.top, 0, 2.6); if (d < s.L * .30) want = null }
    else if (o.behind) { const a = o.behind, tr = a.trail; let need = (a.s.L + s.L) * .60, x = a.s.p.x, z = a.s.p.z; want = null; for (const q of tr) { const d = Math.hypot(q.x - x, q.z - z); if (d >= need) { const u = need / d; want = this.way.set(x + (q.x - x) * u, 0, z + (q.z - z) * u); break } need -= d; x = q.x; z = q.z } if (want) { const d = Math.hypot(want.x - p.x, want.z - p.z); k = clamp(d * 1.6 / kn.top, 0, 1.8); if (d < s.L * .12) want = null } }
    if (this.fear > 0) { w.x = -dx; w.z = -dz; w.k = 1.7; w.lift = !!kn.back && this.fear > 1.5 || (!!kn.wave && this.fear > 1) }
    else if (this.dance > 0 && !conga) { w.face = Math.atan2(dx, dz); const q = Math.sin(this.t * 5.2 + s.seed * 9), a = w.face + Math.PI / 2; w.x = Math.sin(a) * q; w.z = Math.cos(a) * q; w.k = .45 * Math.abs(q); w.lift = kn.gait === 'walk' && Math.sin(this.t * 2.6 + s.seed * 7) > .985 }
    else if (want) { w.x = want.x - p.x; w.z = want.z - p.z; w.k = k; if (k > 1.9 && kn.back) w.lift = Math.sin(this.t * .9 + s.seed * 20) > .6 }
    else if (!conga && !o.behind) {
      if (this.wait > 0) { this.wait -= dt; if (calm && !kn.any) w.face = Math.atan2(dx, dz) + (kn.side ? 0 : 0) }
      else { const gx = this.goal.x - p.x, gz = this.goal.z - p.z, d = Math.hypot(gx, gz); this.stuck = s.speed < .1 * kn.top ? this.stuck + dt : 0; if (d < .25 + s.L * .8 || this.stuck > 2.5) { this.stuck = 0; this.pick(); this.wait = this.r() < .75 ? this.r.range(2, 11) : 0; if (kn.wave && this.r() < .5) this.fly = 7 } else { w.x = gx; w.z = gz; w.k = pace; if (this.fly > 0) { this.fly -= dt; w.lift = p.y < this.f.at(p.x, p.z) + 1.4; w.k = .8 } } } }
    const sea = 0; crawl(s, g, kn, o.sp, this.f, this.col, w, dt, fine, sea); if (p.y > (kn.land ? 1.6 : -.12)) { this.goal.copy(o.home); this.wait = 0 }
    const hi = this.dance > 0 ? .85 + .15 * Math.sin(this.t * 6) : conga ? .35 : calm && kn.gait === 'walk' ? .35 + .25 * Math.sin(this.t * 1.7) : 0; s.mouth = kn.gait === 'walk' ? damp(s.mouth, hi, 4, dt) : damp(s.mouth, this.fear > 0 ? 0 : 1, this.fear > 0 ? 7 : .8, dt); s.glow = Math.max(0, s.glow - dt * .4)
    const tr = this.trail; if (tr.length === 0 || Math.hypot(tr[0].x - p.x, tr[0].z - p.z) > s.L * .22) { tr.unshift(p.clone()); if (tr.length > 16) tr.pop() } s.draw(this.pool)
  }
  /** An octopus at home: part of the rock until it decides you are all right. */
  private arms(dt: number, dp: number, calm: boolean, pl: Company) {
    const { s, g, o, kn } = this, p = s.p, w: Want = { x: 0, z: 0, k: 0, y: 0, lift: false }, flap = o.sp === 'flapjack'
    if (this.fear > 2.4 && g.sit > .5) { g.sit = 0; s.speed = kn.swim * .8; _d.set(p.x - pl.x, 0, p.z - pl.z).normalize(); s.yaw = Math.atan2(_d.x, _d.z); s.pitch = .5; this.fly = 3.4 } if (flap && g.sit > .5 && this.wait <= 0 && this.r() < dt * .10) { g.sit = 0; this.fly = this.r.range(6, 12); s.pitch = .7; this.pick() }
    if (g.sit > .5) {
      if (this.dance > 0) { w.face = Math.atan2(pl.x - p.x, pl.z - p.z); const q = Math.sin(this.t * 3.4); w.x = Math.cos(w.face) * q; w.z = -Math.sin(w.face) * q; w.k = .4 * Math.abs(q) } else if (this.wait > 0) { this.wait -= dt; if (calm) w.face = Math.atan2(pl.x - p.x, pl.z - p.z) } else { const gx = this.goal.x - p.x, gz = this.goal.z - p.z, d = Math.hypot(gx, gz); this.stuck = s.speed < .05 ? this.stuck + dt : 0; if (d < s.L * .8 || this.stuck > 2.5) { this.stuck = 0; this.pick(); this.wait = this.r.range(7, 24) } else { w.x = gx; w.z = gz; w.k = .5 } }
      crawl(s, g, kn, o.sp, this.f, this.col, w, dt, dp < 25); this.hide = damp(this.hide, !flap && this.dance <= 0 && !calm && s.speed < .1 ? 1 : 0, calm ? .7 : 1.3, dt)
    } else {
      this.fly -= dt; const gy = this.f.at(p.x, p.z), alt = p.y - gy; _d.set(this.goal.x - p.x, 0, this.goal.z - p.z).normalize(); if (this.fear > 0) _d.set(p.x - pl.x, .3, p.z - pl.z).normalize(); _d.y = this.fly > 0 ? (flap ? 1.6 : 1.2) - alt : -.9; s.steer(_d.normalize(), kn.swim * (this.fear > 0 ? .9 : .42) * jet(s.phase), dt, 1.6, .4); s.phase += dt * (flap ? 1.2 : 2.5); s.amp = damp(s.amp, .8, 3, dt); s.spread = damp(s.spread, 0, 4, dt); this.hide = damp(this.hide, 0, 5, dt)
      if (p.y < gy + stand(o.sp) * s.L + .05 && this.fly < 0) { g.sit = 1; g.on = true; g.vx = g.vz = 0; g.n.set(0, 1, 0); s.roll = 0; this.wait = this.r.range(5, 14) } else if (p.y < gy + s.L * .3) p.y = gy + s.L * .3
    }
    const gl = s.glow; s.mouth = damp(s.mouth, this.dance > 0 ? .7 : 0, 3, dt); s.glow = this.hide > .04 ? -this.hide : Math.max(0, gl - dt * .4); s.draw(this.pool); if (s.glow < 0) s.glow = 0
  }
  /** Garden eels sway in the current and slip into the sand when something large comes near. */
  private eel(dt: number, dp: number, pl: Company) {
    const { s, o } = this, p = s.p, L = s.L, safe = 1.1 + pl.r * .9 + (1 - pl.calm) * 3.4 + s.seed * .9, want = this.dance > 0 ? .80 : dp < safe ? 0 : clamp(.25 + (dp - safe) * .22, .25, .62 + .16 * s.seed); this.out = damp(this.out, want, want < this.out ? 7 : .7, dt)
    const t = this.t, gx = this.f.ground(o.home.x, o.home.z), cur = .24 + .10 * Math.sin(t * .31 + o.home.x * .4); s.fwd.set(cur + .13 * Math.sin(t * .9 + s.seed * 9), 1, .10 + .13 * Math.cos(t * .7 + s.seed * 17)).normalize(); lookQuat(s.q, s.fwd, 0, _v.set(-1, .2, 0)); p.set(o.home.x, gx, o.home.z).addScaledVector(s.fwd, L * (this.out - .5)); s.phase += dt * 1.3; s.amp = .34; s.turn = .55 + .15 * Math.sin(t * .8 + s.seed * 5); s.bend = 0; s.mouth = Math.max(0, Math.sin(t * 2.2 + s.seed * 30) - .8) * 2; s.glow = Math.max(0, s.glow - dt * .4); if (this.out > .02) s.draw(this.pool)
  }
}
/** The seeing distance beyond which a hidden octopus cannot be met. */
export const seen = (c: Critter) => !c.hidden && c.hide < .45
