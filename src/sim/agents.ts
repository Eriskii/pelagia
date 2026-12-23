import { Quaternion, Vector3 } from 'three'
import { damp, lerp, lookQuat, rng, sat, TAU, type RNG } from '../core/math'
import type { Field } from '../world/height'
import type { Colliders } from '../world/layout'
import type { Drawer } from './pools'
import { EYE } from './pools'
import { SPECIES } from '../fish/registry'

const _d = new Vector3(), _v = new Vector3()
/** One body in the water: momentum, banking and a tail beat that matches its speed. Used by every individual, and by the player. */
export class Swimmer {
  p = new Vector3(); q = new Quaternion(); fwd = new Vector3(0, 0, 1); v = new Vector3(); yaw = 0; pitch = 0; roll = 0; speed = 0; phase = 0; amp = .5; turn = 0; bend = 0; yawV = 0; pitchV = 0; mouth = 0; spread = 0; glow = 0
  constructor(public L: number, public seed = Math.random()) { this.phase = seed * 40 }
  /** Head toward `dir` at `want` m/s with a limited turning rate. */
  steer(dir: Vector3, want: number, dt: number, rate: number, bank = 1) {
    const ty = Math.atan2(dir.x, dir.z), tp = Math.asin(Math.max(-1, Math.min(1, dir.y / (dir.length() + 1e-6)))); let dy = ty - this.yaw; dy -= Math.round(dy / TAU) * TAU
    const k = 1 - Math.exp(-dt * 2.2), wy = Math.max(-rate, Math.min(rate, dy * 1.4)), wp = Math.max(-rate * .7, Math.min(rate * .7, (tp - this.pitch) * 1.4)); this.yawV += (wy - this.yawV) * k; this.pitchV += (wp - this.pitchV) * k; this.yaw += this.yawV * dt; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + this.pitchV * dt)); this.speed = damp(this.speed, want, .8, dt); this.roll = damp(this.roll, -this.yawV * .9 * bank, 1.8, dt); this.apply(dt)
  }
  apply(dt: number, beat = 1) {
    const c = Math.cos(this.pitch); this.fwd.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c); lookQuat(this.q, this.fwd, this.roll); this.v.copy(this.fwd).multiplyScalar(this.speed); this.p.addScaledVector(this.v, dt); const bl = this.speed / this.L
    this.phase += dt * beat * (.9 + 2.9 * Math.pow(bl, .8)) * Math.pow(this.L, -.12) * 1.3; this.amp = damp(this.amp, .42 + Math.min(.75, bl * .5) + Math.min(.25, Math.abs(this.yawV) * .3), 1.6, dt); this.turn = damp(this.turn, Math.max(-.8, Math.min(.8, this.yawV * .75)), 3, dt); this.bend = damp(this.bend, Math.max(-.6, Math.min(.6, this.pitchV * .6)), 3, dt)
  }
  draw(pool: Drawer) { const { p, q } = this; pool.push(p.x, p.y, p.z, this.L, q.x, q.y, q.z, q.w, this.phase, this.amp, this.turn, this.bend, this.spread, this.mouth, this.seed, this.glow) }
}

export interface AgentOpt { sp: string; home: Vector3; r: number; depth: [number, number]; speed: number; rate?: number; off?: Vector3; lead?: Agent; low?: boolean; size?: number; still?: boolean; path?: Vector3[] }
/** An individual animal with somewhere to be. */
export class Agent {
  s: Swimmer; goal = new Vector3(); private wait = 0; near = 1e9; curious = 0; t: number; r: RNG; greet = 0; pi = 0; hidden = false; private arms: boolean
  constructor(public o: AgentOpt, private pool: Drawer, private f: Field, private col: Colliders, seed: number) {
    this.arms = SPECIES[o.sp].rig === 'arms'; this.r = rng(seed * 733 + 5); this.t = this.r() * 90; this.s = new Swimmer(SPECIES[o.sp].size * (o.size ?? this.r.range(.86, 1.12)), this.r()); this.s.p.copy(o.home); if (o.off) this.s.p.add(o.off); this.s.yaw = this.r() * TAU; this.s.speed = o.speed; this.next(); if (!o.still && !o.lead) { this.s.p.set(this.goal.x, this.goal.y, this.goal.z); this.next() } this.floor()
  }
  private floor() { const g = this.f.at(this.s.p.x, this.s.p.z) + this.s.L * .22 + .12; if (this.s.p.y < g) this.s.p.y = g }
  private next() {
    const { o, r } = this; if (o.path) { this.goal.copy(o.path[this.pi++ % o.path.length]); return }
    for (let k = 0; k < 9; k++) { const a = r() * TAU, d = Math.sqrt(r()) * o.r; this.goal.set(o.home.x + Math.cos(a) * d, 0, o.home.z + Math.sin(a) * d); const g = this.f.over(this.goal.x, this.goal.z); if (o.low) { this.goal.y = g + r.range(o.depth[0], o.depth[1]); if (this.goal.y < -.8) return } else { this.goal.y = -r.range(o.depth[0], o.depth[1]); if (g < this.goal.y - this.s.L * .5) return } }
    this.goal.copy(o.home)
  }
  update(dt: number, time: number, pl: { x: number; y: number; z: number; r: number; calm: number }) {
    const { s, o } = this, p = s.p; this.t += dt; const dx = pl.x - p.x, dy = pl.y - p.y, dz = pl.z - p.z, dp = Math.sqrt(dx * dx + dy * dy + dz * dz); this.near = dp; const de = Math.hypot(p.x - EYE.x, p.y - EYE.y, p.z - EYE.z); if (de > 260 && !o.path) { this.t += 0; return }
    if (o.still) { // ambush and shelter dwellers: hang in place, breathe, watch
      s.yaw += Math.sin(this.t * .23 + s.seed * 9) * dt * .12; const look = sat(1 - dp / (4 + s.L * 3)); if (look > 0) { let a = Math.atan2(dx, dz) - s.yaw; a -= Math.round(a / TAU) * TAU; s.yaw += a * look * dt * .7 } const eel = o.sp === 'moray' || o.sp === 'ribboneel'; s.pitch = (o.sp === 'ribboneel' ? .55 : 0) + Math.sin(this.t * .31) * .06; s.speed = 0; s.apply(dt, .5); s.amp = eel ? .55 : .25; p.y = o.home.y + Math.sin(this.t * .5 + s.seed * 8) * .04 * s.L; p.x = o.home.x; p.z = o.home.z; s.mouth = eel ? .35 + .35 * Math.sin(this.t * 1.1) : 0; s.draw(this.pool); return }
    let want = o.speed, rate = (o.rate ?? .55); if (o.lead) { const l = o.lead.s; _v.copy(o.off!).applyQuaternion(l.q); this.goal.copy(l.p).add(_v).addScaledVector(l.fwd, s.L * 1.2); const d = _d.copy(this.goal).sub(p).dot(l.fwd); want = Math.max(.1, l.speed + d * .22) }
    else if (p.distanceTo(this.goal) < 2.5 + s.L * 1.1) { this.next(); this.wait = o.low && this.r() < .4 ? this.r.range(1, 5) : 0 }
    if (this.wait > 0) { this.wait -= dt; want *= .25 }
    _d.copy(this.goal).sub(p); if (o.low) { const g = this.f.at(p.x, p.z), up = g + o.depth[0] - p.y; if (up > 0) _d.y += up * 6 } _d.normalize()
    // look ahead for the bottom and rise early
    const la = 2 + s.L * 1.4 + s.speed * 1.6, g1 = this.f.over(p.x + s.fwd.x * la, p.z + s.fwd.z * la) + s.L * .4 + .35; if (p.y + s.fwd.y * la < g1) _d.y = Math.max(_d.y, sat((g1 - p.y) / la) * 1.2 + .1)
    if (p.y > -s.L * .28 - .3) _d.y = Math.min(_d.y, -.18)
    // curiosity: calm company is welcome, blundering is not
    const R = pl.r + s.L * .6 + .6; if (dp < R * 1.25) { const k = sat(1.25 - dp / R); _d.x -= dx / dp * k * 1.6; _d.y -= dy / dp * k * .9; _d.z -= dz / dp * k * 1.6; want *= 1 + k * (2 - pl.calm) } else if (dp < R * 4 && pl.calm > .6) { this.greet = Math.min(1, this.greet + dt * .1) }
    s.steer(_d, want, dt, rate, o.sp === 'mola' ? .2 : 1); this.col.resolve(p, s.L * .16); this.floor(); s.spread = s.L < 1 ? .3 : 0
    if (o.sp === 'manta' || o.sp === 'whaleshark') s.mouth = damp(s.mouth, Math.sin(this.t * .13 + s.seed * 9) > .55 ? 1 : 0, .8, dt)
    if (o.sp === 'gulper') s.mouth = damp(s.mouth, Math.sin(this.t * .21 + s.seed * 9) > .62 || dp < 5 ? 1 : 0, 1.6, dt); if (this.arms) { s.phase += dt * 2.2 * Math.pow(s.L, -.2); s.spread = 0; s.mouth = dp < 3 && pl.calm > .6 ? .5 : 0 }
    s.draw(this.pool); void lerp; void time
  }
}
