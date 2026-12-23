import { Vector3 } from 'three'
import { rng, TAU } from '../core/math'
import type { Field } from '../world/height'
import { EYE, type Pool } from './pools'
import { SPECIES } from '../fish/registry'

/** What fish react to: the player, plus anything big enough to make them part. */
export interface Presence { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; k: number }
export type Mode = 'ball' | 'tornado' | 'cruise' | 'reef' | 'anemone' | 'stream'
export interface SchoolOpt { sp: string; n: number; mode: Mode; home: Vector3; r: number; speed?: number; size?: [number, number]; path?: Vector3[]; tall?: number; shy?: number; seed?: number; range?: number }

/** A crowd of one species. Every fish follows a flowing velocity field instead of checking its neighbours, so thousands cost next to nothing. */
export class School {
  n: number; c: Vector3; private p: Float32Array; private v: Float32Array; private f: Float32Array; private s: Float32Array; private t = 0; private pi = 0; private lead = new Vector3(0, 0, 1); awake = false; seenAt = -99; calm = 1; L: number; near = 1e9; glow = 0; pull = 0
  constructor(public o: SchoolOpt, private pool: Pool, private field: Field) {
    const n = this.n = o.n, r = rng((o.seed ?? 1) * 7919 + n), S = SPECIES[o.sp].size; if (o.mode === 'reef') o.home.y = Math.min(-.8, Math.max(o.home.y, field.over(o.home.x, o.home.z) + .25 + S)); this.L = S; this.c = o.home.clone(); this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.f = new Float32Array(n * 3); this.s = new Float32Array(n * 6)
    const [a, b] = o.size ?? [.92, 1.38]
    for (let i = 0; i < n; i++) { const y = r() * 2 - 1, A = r() * TAU, k = Math.sqrt(1 - y * y), d = Math.cbrt(r()); const j = i * 3, q = i * 6; this.p[j] = this.c.x + Math.cos(A) * k * d * o.r; this.p[j + 1] = Math.min(this.c.y + y * d * (o.tall ?? o.r), -.4); this.p[j + 2] = this.c.z + Math.sin(A) * k * d * o.r; this.f[j + 2] = 1; this.v[j] = r() - .5; this.v[j + 2] = r() - .5; this.s[q] = r(); this.s[q + 1] = r() * 50; this.s[q + 2] = S * r.range(a, b); this.s[q + 3] = r(); this.s[q + 4] = r(); this.s[q + 5] = 0 }
  }
  update(dt: number, time: number, who: Presence[]) {
    const { o, c, p, v, f, s, n } = this, dc = Math.hypot(c.x - EYE.x, c.y - EYE.y, c.z - EYE.z); this.near = dc; this.awake = dc < (o.range ?? 95) + o.r; if (!this.awake) { this.t += dt; if (o.mode === 'ball' || o.mode === 'cruise' || o.mode === 'tornado') this.move(dt); return }
    const m = o.mode, speed = o.speed ?? .8, reef = m === 'reef' || m === 'anemone', shy = o.shy ?? 1, tall = o.tall ?? o.r; this.t += dt; if (!reef) this.move(dt)
    const T = this.t, wob = Math.sin(T * .11) * .5, ax = Math.sin(T * .07) * .35, az = Math.cos(T * .09) * .35, breathe = 1 + .13 * Math.sin(T * .23) + .06 * Math.sin(T * .61), fr = Math.exp(-(reef ? 3.2 : 2.4) * dt), fk = 1 - Math.exp(-(reef ? 7 : 5) * dt), gy = this.field.over(c.x, c.z)
    for (let i = 0; i < n; i++) {
      const j = i * 3, q = i * 6, sd = s[q], s2 = s[q + 3], s3 = s[q + 4], L = s[q + 2]; let x = p[j], y = p[j + 1], z = p[j + 2], tx: number, ty: number, tz: number
      const rx = x - c.x, ry = y - c.y, rz = z - c.z, h = Math.hypot(rx, rz) + 1e-4, nt = time * .6 + s[q + 1]
      const nx = Math.sin(y * 1.3 / (.5 + L) + nt) + .6 * Math.sin(z * .7 + nt * 1.7), ny = Math.sin(x * .9 + nt * .8 + 2), nz = Math.cos(x * 1.1 / (.5 + L) + nt * 1.1) + .6 * Math.sin(y * .8 + nt * 1.4)
      if (m === 'ball') { // a hollow, turning sphere whose layers slide past each other
        const R = Math.sqrt(rx * rx + ry * ry * 2.1 + rz * rz) + 1e-4, want = o.r * (.42 + .58 * Math.cbrt(sd)) * breathe, k = (want - R) * 1.1, sp = speed * (1 + .35 * Math.sin(sd * 9 + wob)); tx = (-rz / h + ax * ry / o.r) * sp + rx / R * k + nx * .16; tz = (rx / h + az * ry / o.r) * sp + rz / R * k + nz * .16; ty = ry / R * k * .8 + ny * .15 + Math.sin(T * .5 + s2 * 6 + h * .3) * .22 }
      else if (m === 'tornado') { const want = o.r * (.35 + .65 * sd) * (1 + .35 * ry / tall) * breathe, k = (want - h) * .9; tx = -rz / h * speed + rx / h * k + nx * .1; tz = rx / h * speed + rz / h * k + nz * .1; ty = ((s2 * 2 - 1) * tall - ry) * .35 + ny * .1 }
      else if (m === 'cruise' || m === 'stream') { const l = this.lead, a = (sd * 2 - 1) * o.r, b = (s2 * 2 - 1) * tall, e = (s3 * 2 - 1) * o.r * 1.8, gx = c.x + l.z * a + l.x * e, gz = c.z - l.x * a + l.z * e, gY = c.y + b; tx = l.x * speed + (gx - x) * .55 + nx * .12; tz = l.z * speed + (gz - z) * .55 + nz * .12; ty = (gY - y) * .5 + ny * .08 }
      else { // hovering over home, picking at the current
        const A = sd * TAU + T * .05 * (s2 - .5), d = Math.sqrt(s2) * o.r, gx = o.home.x + Math.cos(A) * d + Math.sin(T * .35 + s3 * 20) * .35 * o.r * .4, gz = o.home.z + Math.sin(A) * d + Math.cos(T * .31 + s3 * 17) * .35 * o.r * .4, gY = o.home.y + (s3 * 2 - 1) * tall + Math.sin(T * .6 + s3 * 30) * .12; const k = m === 'anemone' ? 1.6 : .85; tx = (gx - x) * k + nx * .10 * speed; ty = (gY - y) * k + ny * .06; tz = (gz - z) * k + nz * .10 * speed; const l = Math.hypot(tx, ty, tz); if (l > speed) { tx *= speed / l; ty *= speed / l; tz *= speed / l } }
      let scare = 0
      for (const w of who) { const dx = x - w.x, dy = y - w.y, dz = z - w.z, R = w.r * 1.25 + (.5 + L * 1.4) * shy, d2 = dx * dx + dy * dy + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) + 1e-4, k = (1 - d / R); scare = Math.max(scare, k * w.k); const g = k * k * w.k * (3.2 + speed * 3.5) * shy, sv = (w.vx * dx + w.vy * dy + w.vz * dz) / d; tx += dx / d * (g + Math.max(sv, 0) * k) + w.vx * k * .25; ty += dy / d * g * .8; tz += dz / d * (g + Math.max(sv, 0) * k) + w.vz * k * .25 } }
      if (y > -.55) ty -= (y + .55) * 6 + .5; if (y < gy + .5 && !reef) { const g = this.field.over(x, z) + .25 + L; if (y < g) ty += (g - y) * 4 + .3 }
      v[j] = tx + (v[j] - tx) * fr; v[j + 1] = ty + (v[j + 1] - ty) * fr; v[j + 2] = tz + (v[j + 2] - tz) * fr
      x = p[j] += v[j] * dt; y = p[j + 1] += v[j + 1] * dt; z = p[j + 2] += v[j + 2] * dt
      // nose follows the motion; slow fish turn into the current instead of spinning in place
      const sp = Math.hypot(v[j], v[j + 1], v[j + 2]); let dx = v[j], dy = v[j + 1] * .8, dz = v[j + 2]; if (sp < L * .9) { const w = 1 - sp / (L * .9); dx += (.8 + .5 * Math.sin(nt * .3)) * w * L; dz += (.6 + .5 * Math.cos(nt * .23)) * w * L } const il = 1 / (Math.hypot(dx, dy, dz) + 1e-5); dx *= il; dy *= il; dz *= il
      const ox = f[j], oy = f[j + 1], oz = f[j + 2]; let ux = ox + (dx - ox) * fk, uy = oy + (dy - oy) * fk, uz = oz + (dz - oz) * fk; const ul = 1 / (Math.hypot(ux, uy, uz) + 1e-6); ux *= ul; uy *= ul; uz *= ul; f[j] = ux; f[j + 1] = uy; f[j + 2] = uz
      const turn = (oz * ux - ox * uz) / Math.max(dt, .004), bl = sp / L; s[q + 1] += dt * 0; s[q + 5] += dt * (3.2 + Math.min(bl, 9) * 4.4 + scare * 10)
      // quaternion from forward (roll-free), inlined because this runs for every fish
      const hx = Math.hypot(ux, uz) + 1e-6, cy = Math.sqrt(Math.max(0, .5 + .5 * uz / hx)), sy = (ux >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, .5 - .5 * uz / hx)), cp = Math.sqrt(Math.max(0, .5 + .5 * hx)), sq = -(uy >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, .5 - .5 * hx)), ro = Math.max(-.5, Math.min(.5, -turn * .10)), cr = Math.cos(ro * .5), sr = Math.sin(ro * .5)
      const qx = cy * sq, qy = sy * cp, qz = -sy * sq, qw = cy * cp; this.pool.push(x, y, z, L, qx * cr + qy * sr, qy * cr - qx * sr, qz * cr + qw * sr, qw * cr - qz * sr, s[q + 5], Math.min(1.25, .32 + bl * .16 + scare * .5), Math.max(-.7, Math.min(.7, turn * .22)), 0, reef ? .35 + .3 * Math.sin(nt * 3) : 0, 0, sd, this.glow)
    }
  }
  private move(dt: number) {
    const { o, c, lead } = this; if (o.path) { const t = o.path[this.pi % o.path.length]; const d = _a.copy(t).sub(c), l = d.length(); if (l < o.r * 1.6 + 3) this.pi++; d.multiplyScalar(1 / Math.max(l, .01)); lead.lerp(d, 1 - Math.exp(-dt * .35)).normalize(); c.addScaledVector(lead, dt * (o.mode === 'cruise' ? o.speed ?? 1 : .35)) }
    else if (o.mode !== 'stream') { c.set(o.home.x + Math.sin(this.t * .021) * o.r * 1.2, o.home.y + Math.sin(this.t * .033) * o.r * .35, o.home.z + Math.cos(this.t * .017) * o.r * 1.2) }
    const g = this.field.over(c.x, c.z) + (o.tall ?? o.r) * .9 + .6; if (c.y < g) c.y = g; if (c.y > -(o.tall ?? o.r) * .8 - .8) c.y = -(o.tall ?? o.r) * .8 - .8
  }
  /** Closest member to a point (for the field guide). */
  closest(x: number, y: number, z: number, out: Vector3) { let b = 1e9; if (!this.awake) return b; const st = this.n > 400 ? 3 : 1; for (let i = 0; i < this.n; i += st) { const j = i * 3, d = (this.p[j] - x) ** 2 + (this.p[j + 1] - y) ** 2 + (this.p[j + 2] - z) ** 2; if (d < b) { b = d; out.set(this.p[j], this.p[j + 1], this.p[j + 2]) } } return Math.sqrt(b) }
}
const _a = new Vector3()
