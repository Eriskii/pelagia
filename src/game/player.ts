import { type Material, PerspectiveCamera, Quaternion, Texture, Vector3, WebGLRenderer, Mesh, Scene } from 'three'
import { clamp, damp, lerp, lookQuat, sat, smooth, TAU } from '../core/math'
import type { Colliders } from '../world/layout'
import { seaHeight } from '../water/env'
import { W } from '../water/optics'
import { SPECIES } from '../fish/registry'
import { bakeSkin, type Skin } from '../fish/kit/bake'
const meshes = (p: Pool | JellyPool) => p instanceof Pool ? p.lods.map(l => l.mesh) : [p.j.mesh]
import { JellyPool, Pool, type Drawer } from '../sim/pools'
import { around, crawl, Feet, jet, kin, stand, type Ground, type Kin } from '../sim/body'
import { Swimmer } from '../sim/agents'
import { FEEL } from './data'
import type { Input } from './input'

const _d = new Vector3(), _r = new Vector3(), _c = new Vector3(), UP = new Vector3(0, 1, 0), _q = new Quaternion()
export interface Leap { height: number; air: number; spins: number; flips: number }
/** You. */
export class Player {
  s = new Swimmer(1, .37); id = 'manta'; skin = 0; L = 6; body = 2; cruise = 5; agile = 1; leapK = 1; air = false; leap: Leap = { height: 0, air: 0, spins: 0, flips: 0 }; rollT = 0; rollDir = 0; rolling = 0; vel = new Vector3(); stroke = 0; calm = 1; bask = 0; still = 0; carry: { dir: Vector3; k: number } | null = null; pools = new Map<string, Pool | JellyPool>(); pool!: Pool | JellyPool; kin: Kin = kin('manta'); feet = new Feet(); hide = 0; plant = 0; lapse = 0; private ink = 0; grow = 1; flowGlow = 0; pulseGlow = 0; mouthWant = 0
  onSplash: (hard: number, out: boolean) => void = () => {}; onLand: (l: Leap) => void = () => {}; onKick: () => void = () => {}; onBump: () => void = () => {}; onInk: () => void = () => {}
  constructor(private r: WebGLRenderer, private det: Texture, private scene: Scene, private casters: Set<Mesh>, private f: Ground, private col: Colliders, private tex: number) {}
  /** Step into another place. */
  move(f: Ground, col: Colliders) { this.f = f; this.col = col }
  /** Change bodies. Keeps the few most recent ones so flipping through the gallery is instant. */
  become(id: string, skin = 0) {
    const sp = SPECIES[id], old = this.pool, t = sp.hero ? (sp.tex[0] > 1 ? this.tex / 2 : this.tex) : sp.size > 1.4 && sp.tex[0] < 2 ? this.tex : this.tex / 2; let p = this.pools.get(id)
    if (!p) { p = sp.rig === 'jelly' ? new JellyPool(sp, 1, 2) : new Pool(sp, this.r, this.det, t, [1]); for (const m of meshes(p)) { this.scene.add(m); if (p instanceof Pool) this.casters.add(m) } } else this.pools.delete(id); this.pools.set(id, p); if (p instanceof Pool && p.skinId !== skin) this.dye(p, skin, t)
    if (old && old !== p) { old.begin(); old.end() } while (this.pools.size > 4) { const [k, q] = this.pools.entries().next().value!; if (q === p) break; this.pools.delete(k); for (const m of meshes(q)) { this.scene.remove(m); this.casters.delete(m); m.geometry.dispose() } if (q instanceof Pool) { q.skin.dispose(); q.mats.color.dispose(); q.mats.depth.dispose() } else (q.j.mesh.material as Material).dispose() }
    this.pool = p; this.id = id; this.skin = skin; const s = this.s, f = this.feet; this.kin = kin(id); s.spread = s.mouth = s.turn = s.bend = s.glow = 0; s.amp = 0; s.roll = 0; f.on = false; f.sit = 0; f.vx = f.vz = f.vy = 0; f.flick = 0; this.hide = 0; this.plant = 0; this.air = false; this.resize()
  }
  private dye(p: Pool, skin: number, t: number) { const sp = p.sp, old: Skin = p.skin; p.skin = bakeSkin(this.r, sp.mesh(.4), { paint: sp.paint, size: [t * sp.tex[0], t * sp.tex[1]], seed: 1, skin }); p.mats.setSkin(p.skin); p.skinId = skin; old.dispose() }
  /** Lives on the bottom, whether or not it is touching it right now. */
  get floor() { return this.kin.gait === 'walk' || this.kin.gait === 'creep' } get settled() { return this.floor || this.feet.sit > .5 }
  resize() {
    const sp = SPECIES[this.id], k = FEEL[this.id] ?? [1, 1, 1], kn = this.kin; this.L = sp.size * this.grow; this.s.L = this.L; this.body = this.L * (sp.rig === 'ray' ? .20 : sp.rig === 'mola' ? .34 : sp.rig === 'eel' ? (this.L > .9 ? .08 : .05) : this.floor ? .28 : sp.rig === 'jelly' ? .42 : sp.rig === 'arms' ? .15 : .17)
    this.cruise = this.floor ? kn.top * k[0] : kn.gait === 'arms' && kn.sits ? kn.swim * .52 : kn.gait === 'drift' ? .55 + this.L * .7 : 2.7 * Math.pow(this.L, .36) * k[0]; this.agile = clamp(2.5 * Math.pow(this.L, -.26), 1.15, 3.4) * k[1] * (kn.gait === 'drift' ? .6 : 1); this.leapK = k[2]
  }
  meshes() { return meshes(this.pool) }
  spin(dir: number) { if (this.rolling > 0 && !this.air) return; if (this.settled) { const f = this.feet; if (f.spin > 0) return; f.spin = 1; if (f.on && this.kin.hop > 0 && f.sit < .5) { f.on = false; f.vy = this.kin.hop; f.fell = 0 } return } this.rolling = 1; this.rollDir = dir; if (this.air) this.leap.spins++ }
  update(dt: number, inp: Input | null, camYaw: number, camPitch: number, flow: number) {
    const s = this.s, p = s.p, m = inp?.move ?? { x: 0, y: 0, z: 0 }, sea = seaHeight(p.x, p.z), boost = !!inp?.boost, act = Math.min(1, Math.hypot(m.x, m.z, m.y)), depth = sea - p.y, kn = this.kin, arms = kn.gait === 'arms', drift = kn.gait === 'drift'
    if (this.floor || (arms && kn.sits && this.sitting(dt, m, boost, camPitch, sea))) { this.tread(dt, m, boost, act, camYaw, camPitch, flow, sea); return }
    const cp = Math.cos(camPitch); _d.set(Math.sin(camYaw) * cp, Math.sin(camPitch), Math.cos(camYaw) * cp); _r.set(-Math.cos(camYaw), 0, Math.sin(camYaw))
    if (!this.air) {
      const f = Math.max(m.z, 0) || (m.x || m.y ? .55 : 0), t = _c.copy(_d).multiplyScalar(f + (act ? .0 : 1)).addScaledVector(_r, m.x * .85).addScaledVector(UP, m.y * .9); if (!act) t.copy(s.fwd).setY(s.fwd.y * .6); t.normalize()
      const k = act ? Math.max(.55, act) : 0, top = this.cruise * (boost ? 2.05 : 1) * (1 + flow * .22) * (arms ? jet(s.phase) : drift ? (s.phase % 1 < .34 ? 2.1 : .72) : 1), want = m.z < -.1 ? this.cruise * .06 : act ? top * k : this.cruise * .16
      // steering: the body leads, the momentum follows
      const ty = Math.atan2(t.x, t.z), tp = Math.asin(clamp(t.y, -1, 1)); let dy = ty - s.yaw; dy -= Math.round(dy / TAU) * TAU; const rate = this.agile * (1 + .25 * sat(1 - s.speed / this.cruise)), kk = 1 - Math.exp(-dt * (3.2 + this.agile * 1.6)), g = act ? 1 : .35
      s.yawV += (clamp(dy * 3.2, -rate, rate) * g - s.yawV) * kk; s.pitchV += (clamp((tp - s.pitch) * 3.2, -rate, rate) * g - s.pitchV) * kk; s.yaw += s.yawV * dt; s.pitch = clamp(s.pitch + s.pitchV * dt, -1.45, 1.45)
      s.speed = damp(s.speed, want, want > s.speed ? (boost ? 2.3 : 1.5) : .75, dt)
      if (boost && act && this.stroke <= 0) { this.stroke = .9; this.onKick() } this.stroke = Math.max(0, this.stroke - dt); if (!boost) this.stroke = 0
      _c.copy(s.fwd).multiplyScalar(s.speed); if (this.carry) { _c.multiplyScalar(.35).addScaledVector(this.carry.dir, 21 * this.carry.k); const a = Math.atan2(this.carry.dir.x, this.carry.dir.z); let q = a - s.yaw; q -= Math.round(q / TAU) * TAU; s.yaw += q * dt * 2.2 * this.carry.k; s.pitch += (Math.asin(clamp(this.carry.dir.y, -1, 1)) - s.pitch) * dt * 2 * this.carry.k }
      this.vel.lerp(_c, 1 - Math.exp(-dt * (2.4 + this.agile)))
      if (kn.sits && !act && !this.carry) this.vel.y -= dt * .5
      if (depth < this.body * .5 && this.vel.y > 0 && this.vel.y < 2.3 + this.L * .12) this.vel.y *= Math.exp(-dt * 7)
    } else { // ballistic, with grace
      this.vel.y -= 9.81 * dt * (.72 + .10 * smooth(4, 14, this.L)); this.leap.air += dt; this.leap.height = Math.max(this.leap.height, p.y - sea); const h = Math.hypot(this.vel.x, this.vel.z), tp = Math.atan2(this.vel.y, h + .5); s.pitch = damp(s.pitch, tp + m.z * .0, 2.2, dt); s.yawV = damp(s.yawV, -m.x * 1.4, 3, dt); s.yaw += s.yawV * dt; s.speed = damp(s.speed, h, 1, dt)
    }
    p.addScaledVector(this.vel, dt)
    // the world is solid, but forgiving
    const g = this.f.at(p.x, p.z) + this.body * .75; if (p.y < g) { this.f.normal(p.x, p.z, _c); const into = this.vel.dot(_c); if (into < 0) { this.vel.addScaledVector(_c, -into * 1.02); if (into < -3) this.onBump() } p.y = g; if (!this.air) s.pitch = damp(s.pitch, Math.max(s.pitch, .05), 3, dt) }
    if (this.col.resolve(p, this.body * .8)) this.vel.multiplyScalar(Math.exp(-dt * 1.2))
    const R = Math.hypot(p.x - 10, p.z); if (R > 640) { const k = (R - 640) * .12; this.vel.x -= (p.x - 10) / R * k * dt * 6; this.vel.z -= p.z / R * k * dt * 6 }
    // crossing the skin of the sea
    const out = p.y - seaHeight(p.x, p.z); if (!this.air && out > this.body * .35 && this.vel.y > 1.6 + this.L * .05) { this.air = true; this.vel.y = Math.min(this.vel.y * (1.12 + .22 * this.leapK) + .8, Math.sqrt(2 * 9.81 * (.72 + .10 * smooth(4, 14, this.L)) * (1.7 + this.L * .40) * this.leapK)); this.leap = { height: 0, air: 0, spins: 0, flips: 0 }; this.onSplash(sat(this.vel.y / 9), true) } else if (this.air && out < -this.body * .1) { this.air = false; const hard = sat(-this.vel.y / 10); this.onSplash(hard, false); if (this.leap.air > .45) this.onLand(this.leap); this.vel.multiplyScalar(.72); s.speed = Math.min(this.vel.length(), this.cruise * 2) } else if (!this.air && out > 0) p.y -= out * Math.min(1, dt * 5)
    // rolls, banking, basking
    if (this.rolling > 0) { this.rolling = Math.max(0, this.rolling - dt * (this.air ? 1.35 : 1.05 + .25 * this.agile)); const e = 1 - this.rolling; this.rollT = this.rollDir * TAU * (e * e * (3 - 2 * e)) } else this.rollT = 0
    this.still = act > .05 ? 0 : this.still + dt; const wantBask = this.id === 'mola' && depth < 1.9 && this.still > .8 && !this.air ? 1 : 0; this.bask = damp(this.bask, wantBask, 1.1, dt)
    const bank = clamp(-s.yawV * .55 / Math.pow(this.agile, .3), -1.05, 1.05) * (this.id === 'mola' ? .35 : 1); s.roll = damp(s.roll, bank, 3.4, dt); const c = Math.cos(s.pitch); s.fwd.set(Math.sin(s.yaw) * c, Math.sin(s.pitch), Math.cos(s.yaw) * c); lookQuat(s.q, s.fwd, s.roll + this.rollT + this.bask * 1.35); if (this.bask > .01) p.y += (seaHeight(p.x, p.z) - this.body * .55 - p.y) * dt * this.bask * .9
    const v = this.vel.length(), bl = v / this.L, ph0 = s.phase; s.phase += dt * (.95 + 2.7 * Math.pow(Math.min(bl, 9), .72)) * Math.pow(this.L, -.12) * 1.35 * (this.air ? .5 : 1) * (this.carry ? .45 : 1); s.amp = damp(s.amp, .40 + Math.min(.62, bl * .32) + (boost && act ? .24 : 0) + Math.min(.2, Math.abs(s.yawV) * .12), 2.4, dt); s.turn = damp(s.turn, clamp(s.yawV * .55 / Math.sqrt(this.agile), -.8, .8), 4, dt); s.bend = damp(s.bend, clamp(s.pitchV * .45 / Math.sqrt(this.agile), -.6, .6), 4, dt)
    s.mouth = damp(s.mouth, this.mouthWant, 3.4, dt); s.spread = damp(s.spread, SPECIES[this.id].rig === 'ray' ? (this.air ? .5 : boost ? -.05 : .05) : this.still > .6 ? .5 : boost ? 0 : .22, 2, dt); this.pulseGlow = damp(this.pulseGlow, 0, 1.6, dt); s.glow = this.flowGlow * .38 + this.pulseGlow; s.v.copy(this.vel)
    const loud = sat((v / this.cruise - 1.05) * 1.2); this.calm = damp(this.calm, 1 - loud, loud > 1 - this.calm ? 3 : .8, dt); W.uPlayer.value.set(p.x, p.y, p.z, this.body * 1.25); W.uPlayerVel.value.copy(this.vel)
    if (arms) { s.phase = ph0 + dt * (act ? boost ? 7.5 : 5 : 2.4) * (1 + .12 * Math.min(4, 1 / this.L)) * Math.pow(this.L, -.18); s.amp = damp(s.amp, act ? boost ? 1 : .7 : .22, 3, dt); s.spread = damp(s.spread, 0, 4.5, dt); s.mouth = damp(s.mouth, m.z < -.1 ? .75 : !act ? .22 : 0, 2.5, dt); this.ink = Math.max(0, this.ink - dt); if (boost && act && this.stroke > .85 && this.ink <= 0) { this.ink = 2.6; this.onInk() } }
    if (drift) { const f0 = ph0 % 1; s.phase = ph0 + dt * (act ? boost ? 1.15 : .72 : .36) * Math.pow(this.L / .4, -.25); if (f0 > s.phase % 1 && act) this.vel.addScaledVector(s.fwd, this.cruise * .25); _c.copy(s.fwd).multiplyScalar(act ? 1 : .15).addScaledVector(UP, act ? .42 : 1).normalize(); this.axis.lerp(_c, 1 - Math.exp(-dt * 2.2)).normalize(); lookQuat(s.q, this.axis); s.turn = this.vel.x; s.bend = this.vel.y; s.spread = this.vel.z }
    if (this.id === 'gardeneel') { const gy = this.f.ground(p.x, p.z), want = this.still > 1.1 && p.y - gy < 1 ? 1 : 0; this.plant = damp(this.plant, want, want ? 1.6 : 4, dt); if (this.plant > .01) { p.y += (gy + this.L * .24 - p.y) * (1 - Math.exp(-dt * 5 * this.plant)); const t = W.uTime.value; _c.set(.22 * Math.sin(t * .9), 1, .26 + .12 * Math.cos(t * .7)); s.fwd.lerp(_c.normalize(), this.plant).normalize(); lookQuat(s.q, s.fwd, 0) } }
    this.draw()
  }
  private axis = new Vector3(0, 1, 0)
  /** Should an octopus be down on its arms? It comes to rest by itself near the floor, and any push upwards sends it jetting off. */
  private sitting(dt: number, m: { x: number; y: number; z: number }, boost: boolean, pitch: number, sea: number) {
    const g = this.feet, s = this.s, p = s.p, alt = p.y - this.f.ground(p.x, p.z); if (this.carry) { g.sit = 0; return false }
    if (g.sit > .5) { if (m.y > .2 || (boost && (m.z || m.x)) || (m.z > .2 && pitch > .42)) { g.sit = 0; g.on = false; s.pitch = .55; s.pitchV = 0; s.speed = this.cruise * 1.1; this.vel.set(s.fwd.x, .9, s.fwd.z).multiplyScalar(this.cruise * .8); this.stroke = boost ? .9 : 0; this.onKick(); return false } return true }
    if (alt < this.L * .55 + .12 && !boost && m.y < .1 && this.vel.y < .25 && !(m.z > .2 && pitch > .2) && p.y < sea - .1) { g.sit = 1; g.on = true; g.vx = this.vel.x * .5; g.vz = this.vel.z * .5; g.n.set(0, 1, 0); s.roll = 0; void dt; return true } return false
  }
  /** Life on the bottom: walking, creeping, hopping, and paddling about just above it. */
  private tread(dt: number, m: { x: number; y: number; z: number }, boost: boolean, act: number, camYaw: number, camPitch: number, flow: number, sea: number) {
    const s = this.s, p = s.p, g = this.feet, kn = this.kin, ox = p.x, oy = p.y, oz = p.z, root = !!kn.root; const fx = Math.sin(camYaw) * m.z - Math.cos(camYaw) * m.x, fz = Math.cos(camYaw) * m.z + Math.sin(camYaw) * m.x, k = Math.min(1, Math.hypot(fx, fz)) * (boost ? 1.85 : 1) * (1 + flow * .22) * (this.cruise / (kn.sits ? kn.swim * .52 : kn.top))
    this.lapse = damp(this.lapse, root && boost ? 1 : 0, 2, dt); if (this.carry) { g.on = false; g.vx += (this.carry.dir.x * 21 * this.carry.k - g.vx) * Math.min(1, dt * 4); g.vz += (this.carry.dir.z * 21 * this.carry.k - g.vz) * Math.min(1, dt * 4); p.y += this.carry.dir.y * 21 * this.carry.k * dt }
    crawl(s, g, kn, this.id, this.f, this.col, { x: fx, z: fz, k: root && !boost ? 0 : k, y: Math.sin(camPitch) * Math.max(0, m.z) + Math.max(0, m.y), lift: m.y > .2 || (!!this.carry && p.y < this.f.at(p.x, p.z) + 2) }, dt, true, sea)
    // the water's edge, and how far up the beach is far enough
    if (p.y > sea + (kn.land ? 2.4 : -.04) && p.y > oy) { p.x = ox; p.y = oy; p.z = oz; g.vx = g.vz = 0; if (!kn.land && !g.on) p.y = Math.min(p.y, sea - .05) } const R = Math.hypot(p.x - 10, p.z); if (R > 640) { p.x = ox; p.z = oz; g.vx = g.vz = 0 }
    this.vel.set((p.x - ox) / Math.max(dt, 1e-4), g.on ? 0 : g.vy, (p.z - oz) / Math.max(dt, 1e-4)); if (this.vel.length() > 30) this.vel.setLength(0); this.air = false; this.rolling = g.spin; this.rollT = 0; this.bask = 0; this.still = act > .05 ? 0 : this.still + dt
    const e = sat(this.vel.length() / this.cruise), loud = sat((this.vel.length() / this.cruise - 1.15) * 1.4); this.calm = damp(this.calm, 1 - loud, loud > 1 - this.calm ? 3 : .8, dt); this.pulseGlow = damp(this.pulseGlow, 0, 1.6, dt)
    // claws up when greeting, tentacles out when nothing is happening, and the vanishing act
    if (kn.gait === 'walk') s.mouth = damp(s.mouth, Math.max(sat(this.pulseGlow * 1.6), this.mouthWant * .4), 5, dt); else if (kn.gait === 'creep') s.mouth = damp(s.mouth, 1 - .75 * sat((e - .9) * 2) * (g.on ? 1 : .3), 2, dt); else s.mouth = damp(s.mouth, sat(this.pulseGlow), 3, dt)
    this.hide = damp(this.hide, kn.sits && this.id !== 'flapjack' && this.still > 1.2 ? 1 : 0, this.still > 1.2 ? 1.1 : 5, dt); s.glow = this.hide > .05 && this.pulseGlow < .1 ? -this.hide : this.flowGlow * .38 + this.pulseGlow
    W.uPlayer.value.set(p.x, p.y, p.z, this.body * 1.25); W.uPlayerVel.value.copy(this.vel); this.draw(); void around; void stand
  }
  draw() { this.pool.begin(); this.s.draw(this.pool); this.pool.end() }
}

/** The camera swims too: it trails, leans and breathes with the animal. */
export class Rig {
  yaw = 0; pitch = -.08; dist = 1; private p = new Vector3(); private look = new Vector3(); private roll = 0; zoom = 1; fov = 60; shake = 0; private ready = false; under = true; crossed = 0; idle = 0; photo: { yaw: number; pitch: number; dist: number; fov: number; roll: number; pan: Vector3 } | null = null; title = 0; private tt = 0; fr = 0
  private side = 1; private sideK = 0; constructor(public cam: PerspectiveCamera, private f: Ground, private col: Colliders) {}
  /** A camera on a stand, for close work. */
  fixed: { p: Vector3; t: Vector3; fov: number } | null = null; train = 0; friends = 0; move(f: Ground, col: Colliders) { this.f = f; this.col = col }
  snap() { this.ready = false }
  update(dt: number, pl: Player, inp: Input | null, aspect: number) {
    const L = pl.L, s = pl.s, cam = this.cam; this.tt += dt; if (this.fixed) { const q = this.fixed, k = this.ready ? 1 - Math.exp(-dt * 3.4) : 1; if (inp) { inp.takeLook(); inp.takeZoom() } this.ready = true; this.p.lerp(q.p, k); this.look.lerp(q.t, k); this.fov = lerp(this.fov, q.fov, k); cam.position.copy(this.p); cam.up.copy(UP); cam.lookAt(this.look); cam.clearViewOffset(); cam.fov = aspect < 1 ? Math.min(80, this.fov * 1.5) : this.fov; cam.aspect = aspect; cam.near = .02; cam.far = 1600; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return } const rigK = SPECIES[pl.id].rig, wide = rigK === 'ray' ? .82 : rigK === 'mola' ? 1.25 : rigK === 'jelly' ? (pl.id === 'nettle' ? 4.4 : 2.4) : rigK === 'walker' ? 1.05 : rigK === 'soft' ? 1.35 : rigK === 'arms' && L < 4 ? 1.25 : rigK === 'eel' ? .72 : .90, low = pl.settled, pad = Math.min(.34, .05 + L * 1.3)
    if (inp) { const l = inp.takeLook(); this.yaw -= l.x; this.pitch = clamp(this.pitch - l.y, -1.35, 1.35); this.zoom = clamp(this.zoom * (1 + inp.takeZoom()), .55, 2.4) }
    // step back when there is a line of friends behind you
    this.train = damp(this.train, pl.L < 2 ? this.friends : 0, .8, dt)
    const v = pl.vel.length() / pl.cruise, target = _c.copy(s.p); const elev = (rigK === 'ray' ? .34 : rigK === 'shark' || rigK === 'whale' ? .30 : rigK === 'turtle' || rigK === 'eel' ? .26 : low ? .30 : rigK === 'jelly' ? .20 : .14) * (1 - .75 * sat(Math.abs(this.pitch) - .5)); let D = (L * 1.42 * wide + pad + this.train) * this.zoom, yaw = this.yaw + this.sideK * (rigK === 'mola' ? .46 : rigK === 'ray' ? .06 : rigK === 'shark' || rigK === 'whale' ? .24 : .34), pitch = this.pitch - elev - Math.min(.22, this.train * .10), h = L * .05 + .02, fov = 58 + 13 * smooth(.8, 2.2, v) + (pl.carry ? 12 : 0)
    if (pl.air && !this.photo && !this.title) pitch = clamp(pitch, -.30, .10); if (this.photo) { const q = this.photo; yaw = q.yaw; pitch = q.pitch; D = (L * 1.4 * wide + pad) * q.dist; fov = q.fov; target.add(q.pan); h = 0 }
    else if (this.title) { const ray = rigK === 'ray'; yaw = s.yaw + (ray ? 2.62 : 2.12) + Math.sin(this.tt * .11) * (ray ? .3 : .42); pitch = (ray ? -.24 : low || rigK === 'walker' || rigK === 'soft' ? -.26 : -.05) + Math.sin(this.tt * .17) * .07; D = L * (ray ? 1.55 : rigK === 'mola' ? 2.0 : rigK === 'jelly' ? wide * 1.6 : rigK === 'walker' ? 1.7 : rigK === 'soft' || rigK === 'arms' && L < 4 ? 1.9 : 1.42) + Math.min(.10, L * .6); fov = 42; h = 0 }
    else { const id = this.idle; if (id > 0) { yaw += Math.sin(this.tt * .1) * 1.6 * id + this.tt * .02 * id; pitch = lerp(pitch, -.06 + .1 * Math.sin(this.tt * .13), id * .7); fov = lerp(fov, 46, id) } }
    if (aspect < 1) { if (this.title) { D *= Math.min(2.1, 1.12 / Math.max(aspect, .42)); fov = Math.min(70, fov * 1.22) } else { fov = Math.min(88, fov * 1.22); D *= 1.12 } }
    const cp = Math.cos(pitch), want = _r.set(-Math.sin(yaw) * cp, -Math.sin(pitch), -Math.cos(yaw) * cp).multiplyScalar(D).add(target); want.y += h
    const gnd = (x: number, z: number) => L < 1.6 ? this.f.ground(x, z) : this.f.at(x, z), clear = Math.min(.22, .035 + L * .30) + L * .03, g = gnd(want.x, want.z) + clear; if (want.y < g) want.y = g
    const sea = seaHeight(want.x, want.z), deep = seaHeight(s.p.x, s.p.z) - s.p.y; if (!pl.air && !this.photo && deep > -.1 && want.y > sea - .30 - L * .06) want.y = sea - .30 - L * .06; if (this.photo && Math.abs(want.y - sea) < .2) want.y = sea + (want.y > sea ? .2 : -.2)
    if (pl.air && !this.photo) want.y = Math.max(want.y, sea + .35 + L * .07 + Math.max(0, s.p.y - sea) * .30); if (!this.ready) { this.p.copy(want); this.look.copy(target); this.ready = true; this.fov = fov }
    if (Math.abs(s.yawV) > .22) this.side = s.yawV > 0 ? 1 : -1; this.sideK = damp(this.sideK, this.side * (1 - .5 * sat(v - 1)), .55, dt); const kp = this.photo ? 14 : 7.5; this.p.lerp(want, 1 - Math.exp(-dt * kp)); this.look.lerp(target.addScaledVector(this.photo || this.title || low || rigK === 'jelly' ? _d.set(0, 0, 0) : s.fwd, L * .22), 1 - Math.exp(-dt * 11)); const gg = gnd(this.p.x, this.p.z) + clear * .75; if (this.p.y < gg) this.p.y = gg; this.f.confine?.(this.p, .10); if (!pl.air) this.col.resolve(this.p, Math.min(.18, .04 + L * .2))
    // never let the lens sit exactly in the waterline
    const cs = seaHeight(this.p.x, this.p.z); if (Math.abs(this.p.y - cs) < .14) this.p.y = cs + (pl.air && this.p.y > cs - .1 ? .14 : -.14); const un = this.p.y < cs; if (un !== this.under) { this.under = un; this.crossed = 1 } this.crossed = Math.max(0, this.crossed - dt * .7)
    this.shake = damp(this.shake, 0, 4, dt); const sh = this.shake * .02 * L; cam.position.copy(this.p); if (sh > 1e-4) cam.position.add(_d.set(Math.sin(this.tt * 47) * sh, Math.sin(this.tt * 53) * sh, 0)); cam.up.copy(UP); cam.lookAt(_d.copy(this.look).setY(this.look.y + (this.photo || this.title ? 0 : L * .10))); this.roll = damp(this.roll, this.photo ? this.photo.roll : clamp(s.yawV * .055, -.12, .12), 3, dt); cam.quaternion.multiply(_q.setFromAxisAngle(_r.set(0, 0, 1), this.roll))
    if (this.title && aspect > 1) { cam.updateMatrixWorld() }
    this.fov = damp(this.fov, fov, 3.2, dt); cam.fov = this.fov; cam.aspect = aspect; cam.near = clamp(D * .03, .012, .25); cam.far = 1600; if (this.title && aspect > 1.1) cam.setViewOffset(1000 * aspect, 1000, -(rigK === 'ray' ? 262 : 236) * aspect * .5, 40, 1000 * aspect, 1000); else if (this.title) cam.setViewOffset(1000 * aspect, 1000, 0, 190, 1000 * aspect, 1000); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  }
}
