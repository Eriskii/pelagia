import { Quaternion, Vector3 } from 'three'
import { clamp, lookQuat } from '../core/math'
import type { Pools } from '../sim/pools'
import { SPECIES } from '../fish/registry'
import type { Player } from './player'

interface F { sp: string; p: Vector3; v: Vector3; f: Vector3; L: number; ph: number; seed: number; age: number }
const _t = new Vector3(), _q = new Quaternion(), _x = new Vector3(), _y = new Vector3()
/** Friends who answered your song, swirling along in your wake. */
export class Parade {
  list: F[] = []; max = 24; private trail: Vector3[] = []; private acc = 0
  constructor(private pools: Pools) {}
  add(sp: string, at: Vector3) { if (this.list.length >= this.max) return false; const S = SPECIES[sp]; if (!S || S.size > 1.5 || (S.rig !== 'fish' && S.rig !== 'arms')) return false; this.list.push({ sp, p: at.clone(), v: new Vector3(), f: new Vector3(0, 0, 1), L: S.size * (.85 + Math.random() * .3), ph: Math.random() * 9, seed: Math.random(), age: 0 }); return true }
  private pilots: { p: Vector3; o: Vector3; ph: number; L: number; seed: number }[] = []
  /** Giants never travel alone: pilot fish ride the pressure wave off the snout. */
  private escort(dt: number, pl: Player) {
    const n = pl.L > 2.2 && !pl.air && !pl.settled && pl.kin.gait === 'swim' ? pl.id === 'whaleshark' || pl.id === 'humpback' ? 9 : 4 : 0; while (this.pilots.length < n) { const i = this.pilots.length, s = i % 2 ? 1 : -1; this.pilots.push({ p: pl.s.p.clone(), o: new Vector3(s * (.55 + .35 * Math.random()), -.35 + .8 * Math.random(), pl.id === 'manta' ? .22 + .1 * Math.random() : .34 + .2 * Math.random() - .07 * i), ph: Math.random() * 9, L: .17 + Math.random() * .09, seed: Math.random() }) } this.pilots.length = Math.min(this.pilots.length, n)
    for (const a of this.pilots) { _t.copy(pl.s.p).addScaledVector(pl.s.fwd, a.o.z * pl.L).addScaledVector(_x, (a.o.x * 1.15 + .12 * Math.sin(this.acc * 1.3 + a.ph)) * pl.body).addScaledVector(_y, (a.o.y + .15 * Math.sin(this.acc * 1.7 + a.ph * 2)) * pl.body); if (a.p.distanceToSquared(_t) > pl.L * pl.L * 9) a.p.copy(_t); a.p.lerp(_t, 1 - Math.exp(-dt * 7)); if (a.p.y > -.15) a.p.y = -.15; lookQuat(_q, pl.s.fwd, 0); a.ph += dt * (6 + pl.vel.length() * 1.6); this.pools.get('sergeant').push(a.p.x, a.p.y, a.p.z, a.L, _q.x, _q.y, _q.z, _q.w, a.ph, .7, 0, 0, .2, 0, a.seed, pl.flowGlow * .08) }
  }
  drop(n: number) { this.list.splice(0, n) }
  update(dt: number, pl: Player) {
    const p = pl.s.p; this.acc += dt; if (!this.trail.length || this.trail[0].distanceTo(p) > .35 + pl.L * .05) { this.trail.unshift(p.clone()); if (this.trail.length > 90) this.trail.pop() } const f = pl.s.fwd; _x.set(-f.z, 0, f.x).normalize(); _y.crossVectors(f, _x).normalize(); this.escort(dt, pl)
    this.list.forEach((a, i) => {
      a.age += dt; const ring = Math.floor(i / 8), back = Math.min(this.trail.length - 1, 1 + Math.floor((ring * 1.3 + (i % 8) * .22) / (.35 + pl.L * .05) * (.7 + pl.L * .08))), b = this.trail[back], ang = i * 2.399 + this.acc * (.55 + .12 * (i % 3)), R = pl.body * 1.15 + .35 + a.L * .8 + .16 * ring + .2 * Math.sin(this.acc * .8 + i)
      _t.copy(b).addScaledVector(_x, Math.cos(ang) * R).addScaledVector(_y, Math.sin(ang) * R * .72); if (_t.y > -.25 && !pl.air) _t.y = -.25; if (pl.air) _t.y = Math.min(_t.y, -.4)
      _t.sub(a.p); const d = _t.length(), sp = clamp(d * 2.6, 0, pl.cruise * 2.6 + 2.5 + (d > 12 ? d : 0)); _t.multiplyScalar(sp / (d + .001)).addScaledVector(pl.vel, d < 6 ? .35 : 0); a.v.lerp(_t, 1 - Math.exp(-dt * 4)); a.p.addScaledVector(a.v, dt); const s = a.v.length(); if (s > .05) { _t.copy(a.v).multiplyScalar(1 / s).addScaledVector(f, .35); a.f.lerp(_t.normalize(), 1 - Math.exp(-dt * 7)).normalize() } const yv = a.f.x * _t.z - a.f.z * _t.x; lookQuat(_q, a.f, clamp(yv * .6, -.5, .5)); a.ph += dt * (3 + Math.min(9, s / a.L) * 4)
      this.pools.get(a.sp).push(a.p.x, a.p.y, a.p.z, a.L, _q.x, _q.y, _q.z, _q.w, a.ph, Math.min(1.1, .4 + s / a.L * .12), clamp(-yv, -.5, .5), 0, .2, 0, a.seed, Math.max(0, .55 - a.age * .4) + pl.flowGlow * .08)
    })
  }
}
