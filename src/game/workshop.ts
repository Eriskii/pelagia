import { type BufferGeometry, Group, Mesh, type Object3D, type ShaderMaterial, TorusGeometry, Vector3, BufferAttribute } from 'three'
import { clamp, damp, lerp, lookQuat, rng, sat, smooth, TAU } from '../core/math'
import { SPECIES } from '../fish/registry'
import { Swimmer } from '../sim/agents'
import { crawl, Feet, kin, stand, type Want } from '../sim/body'
import { floorAt, HIVE, Hive, hiveMaterial } from '../world/hive'
import { HIVE_DOOR } from '../world/gate'
import { bit } from './workbits'
import { assemble, DOODADS, partGeo, type Doodad } from './doodads'
import type { Game } from './game'

/** What the interface shows while something is being made. */
export interface CraftView { title: string; line: string; done: number; of: number; text: string; keys: [string, string][]; ok: boolean }
type Step = 'offer' | 'pick' | 'turn' | 'tap' | 'wind' | 'alive'
export const SMALL = ['sally', 'hermit', 'claude'], BEAT = .62
const _v = new Vector3(), _w = new Vector3(), wrap = (a: number) => a - Math.round(a / TAU) * TAU, DIR = { x: Math.sin(HIVE_DOOR.yaw), z: Math.cos(HIVE_DOOR.yaw) }
/** One of the makers. */
interface Maker { s: Swimmer; x: number; y: number; z: number; yaw: number; beat: number[]; k: number; up: number; wave: number; cool: number; n: number }
interface Porter { s: Swimmer; g: Feet; goal: Vector3; wait: number; load: Mesh }

/** The Workshop under the south tower: getting in, who lives there, and what they make. */
export class Workshop {
  hive: Hive | null = null; inside = false; step: Step | null = null; view: CraftView | null = null; private t = 0; private beat = -1; private makers: Maker[] = []; private porters: Porter[] = []; private boss!: Maker; private hidden: Object3D[] = []; private casters!: Set<Mesh>; private fade = 0; private then: (() => void) | null = null; private cheer = 0; private tapT = 0; private shelfE: { d: Doodad; g: Group; m: Mesh[]; rest: Vector3[] }[] = []
  // the piece of work on the bench
  private d = DOODADS[0]; private di = 0; private i = 0; private root = new Group(); private made: Mesh[] = []; private rest: Vector3[] = []; private ghost: Mesh | null = null; private gm!: ShaderMaterial; private om = [hiveMaterial(), hiveMaterial(), hiveMaterial()]; private offers: { m: Mesh; ok: boolean; mat: ShaderMaterial }[] = []; private sel = 1; private held: Mesh | null = null; private off = 0; private ring!: Mesh; private ring0!: Mesh; private rt = 0; private hits = 0; private need = 3; private shake = 0; private stars = 0; private clean = true; private wound = 0; private lt = 0; private edge = { x: 0, z: 0 }; private r = rng(Date.now() & 65535)
  constructor(private g: Game) {}
  get crafting() { return this.step !== null } get busy() { return this.then !== null }

  // ---------------------------------------------------------------- the door
  /** Out on the reef. Returns what to say when the crack is near. */
  outside(dt: number): string {
    const { g } = this, p = g.player, P = p.s.p, dx = P.x - HIVE_DOOR.x, dz = P.z - HIVE_DOOR.z, d = Math.hypot(dx, dz), gy = g.field.at(HIVE_DOOR.x, HIVE_DOOR.z), dy = P.y - gy; if (d > 30 || Math.abs(dy) > 14) return ''
    if ((this.tapT -= dt) < 0) { this.tapT = this.r() < .3 ? BEAT * 2 : BEAT / 2; if (this.r() < .75) g.audio.tap(this.r.int(3, 9), .10 * smooth(26, 2, d + Math.abs(dy)), clamp(_v.set(-dx, 0, -dz).normalize().dot(_w.set(1, 0, 0).applyQuaternion(g.cam.quaternion)), -1, 1) * .7) }
    if (this.busy || d > 5 + p.L * .5 || dy > 4 + p.L * .5) return ''; const key = g.input.touch ? 'Sing' : 'Press F'
    if (SMALL.includes(p.id)) { if (d < .6 && Math.abs(dy) < .8 && !p.carry) this.go(() => this.enter()); return 'There is just room for a crab. Walk in' } if (p.id === 'spidercrab') return this.mine() ? `Too much leg for this door. ${key} to come back as a smaller crab` : 'Too much leg for this door. A smaller crab could fit'
    return this.mine() ? `Something is tapping in there. ${key} to come back as a ${SPECIES[this.mine()!].name}` : 'Something is tapping in there. Only a small crab could fit'
  }
  private mine() { const { met } = this.g.save; return SMALL.find(k => met[k]) }
  /** F was pressed. True when it meant something here. */
  press(): boolean {
    const { g } = this, p = g.player; if (this.busy) return true
    if (!this.inside) { const P = p.s.p, d = Math.hypot(P.x - HIVE_DOOR.x, P.z - HIVE_DOOR.z), m = this.mine(); if (SMALL.includes(p.id) || !m || d > 5 + p.L * .5 || P.y - g.field.at(HIVE_DOOR.x, HIVE_DOOR.z) > 4 + p.L * .5) return false; this.go(() => { g.become(m); const s = p.s; s.p.set(HIVE_DOOR.x - DIR.x * 2.2, 0, HIVE_DOOR.z - DIR.z * 2.2); s.yaw = HIVE_DOOR.yaw; p.vel.set(0, 0, 0); g.stand(); g.rig.yaw = HIVE_DOOR.yaw; g.rig.pitch = -.05; g.rig.snap(); g.hud.toast(SPECIES[m].name, 'You are small enough now', 'join') }); return true }
    if (this.step) { this.act(); return true }
    if (this.atBench()) { this.sit(); return true } this.cheer = 2.6; g.audio.sing(p.L); p.pulseGlow = 1; return true
  }
  private go(f: () => void) { this.then = f }
  /** Runs even while the screen is dark. */
  tick(dt: number) { if (this.then) { this.fade = Math.min(1, this.fade + dt * 2.6); if (this.fade >= 1) { const f = this.then; this.then = null; f() } } else this.fade = Math.max(0, this.fade - dt * 1.5); this.g.pipe.fx.fade.value = this.fade * this.fade * (3 - 2 * this.fade) }

  private build() {
    const h = this.hive = new Hive(), r = rng(5); this.gm = hiveMaterial(true); this.g.scene.add(h.group); h.group.add(this.root); const L = SPECIES.claude.size
    const mk = (x: number, y: number, z: number, yaw: number, n: number, k = 1): Maker => { const s = new Swimmer(L * k, r()); s.amp = 0; s.spread = 0; const beat: number[] = []; for (let i = 0; i < 16; i++) beat.push(r() < (i % 4 === 0 ? .55 : i % 2 ? .10 : .26) ? 1 : 0); beat[(n * 5) % 16] = 1; return { s, x, y, z, yaw, beat, k: 0, up: .1, wave: 0, cool: r() * 5, n } }
    h.posts.forEach((q, i) => this.makers.push(mk(q.x, .15, q.z, q.yaw, i, r.range(.86, 1.05)))); h.homes.forEach((q, i) => this.makers.push(mk(q.p[0], q.p[1], q.p[2], Math.atan2(-q.d[0], -q.d[2]), i + 8, r.range(.72, .86)))); this.boss = mk(-.34, h.bench.y, h.bench.z - .04, .42, 20, 1.06)
    for (let i = 0; i < 3; i++) { const s = new Swimmer(L * r.range(.84, 1), r()), a = i * 2.1; s.p.set(HIVE.x + Math.cos(a) * 1.05, HIVE.y + stand('claude') * L, HIVE.z + Math.sin(a) * 1.05); const load = new Mesh(bit(i), h.mat); load.frustumCulled = false; h.group.add(load); this.porters.push({ s, g: new Feet(), goal: s.p.clone(), wait: i, load }) }
    const tor = (R: number, w: number) => { const t = new TorusGeometry(R, w, 8, 56), n = t.attributes.position.count, c = new Float32Array(n * 4).fill(1), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { c[i * 4 + 1] = .62; c[i * 4 + 2] = .28; s[i * 2] = 1; s[i * 2 + 1] = 1.6 } t.setAttribute('aCol', new BufferAttribute(c, 4)); t.setAttribute('aSway', new BufferAttribute(s, 2)); return t as BufferGeometry }
    this.ring0 = new Mesh(tor(.062, .0016), h.mat); this.ring = new Mesh(tor(.062, .0022), h.mat); for (const m of [this.ring, this.ring0]) { m.frustumCulled = false; m.visible = false; this.root.add(m) } this.root.position.set(h.bench.x, h.bench.y, h.bench.z); for (const id of this.g.save.doodads) this.keep(id)
  }
  /** Put a finished one on its shelf. */
  private keep(id: string) { const d = DOODADS.find(q => q.id === id), h = this.hive!; if (!d || this.shelfE.some(e => e.d === d)) return; const n = h.shelf[DOODADS.indexOf(d)]; if (!n) return; const g = new Group(), m = assemble(d, h.mat); m.forEach(q => g.add(q)); g.position.set(...n.p); g.quaternion.copy(n.q); g.scale.setScalar(.86); h.group.add(g); this.shelfE.push({ d, g, m, rest: d.parts.map(p => new Vector3(...p.at)) }) }

  enter() {
    const { g } = this, p = g.player; if (!this.hive) this.build(); const h = this.hive!; this.inside = true; h.group.visible = true; this.hidden = g.scene.children.filter(c => c.visible && c !== h.group && c !== g.pools.group && c !== g.fizz.points && !p.meshes().includes(c as Mesh)); this.hidden.forEach(c => { c.visible = false }); this.casters = g.pipe.casters; g.pipe.casters = new Set()
    p.move(h, h.col); g.rig.move(h, h.col); p.carry = null; p.vel.set(0, 0, 0); const s = p.s; s.p.set(HIVE.x, HIVE.y + floorAt(0, 4.35) + stand(p.id) * p.L, HIVE.z + 4.35); s.yaw = p.kin.side ? Math.PI * .5 : Math.PI; s.yawV = 0; s.speed = 0; p.feet.on = true; p.feet.vx = p.feet.vz = 0; g.rig.yaw = Math.PI; g.rig.pitch = -.10; g.rig.snap(); h.light(true, this.t); g.prompt = ''; g.seeing = null
    const first = !g.save.hive; g.save.hive = true; g.hud.place('The Workshop', first); if (first) { g.audio.place(); g.gain(20); g.goals.emit('hive') } this.cheer = first ? 5 : 2
  }
  /** `quiet` when the player is going back to the title instead of the reef. */
  leave(quiet = false) {
    const { g } = this, p = g.player, h = this.hive!; this.stop(); this.inside = false; h.group.visible = false; h.light(false); this.hidden.forEach(c => { c.visible = true }); g.pipe.casters = this.casters; p.move(g.field, g.lay.col); g.rig.move(g.field, g.lay.col); g.rig.fixed = null; g.clearPlace(); if (quiet) return
    const s = p.s; s.p.set(HIVE_DOOR.x - DIR.x * 1.5, 0, HIVE_DOOR.z - DIR.z * 1.5); s.yaw = HIVE_DOOR.yaw + (p.kin.side ? Math.PI / 2 : Math.PI); p.vel.set(0, 0, 0); p.feet.vx = p.feet.vz = 0; g.stand(); g.rig.yaw = HIVE_DOOR.yaw + Math.PI; g.rig.pitch = -.05; g.rig.snap()
  }

  // ---------------------------------------------------------------- a day at work
  update(dt: number) {
    const { g } = this, h = this.hive!, p = g.player, P = p.s.p, pool = g.pools.get('claude'); this.t += dt; h.light(true, this.t); this.cheer = Math.max(0, this.cheer - dt); h.spin(dt, this.step === 'alive' ? 1 : 0); const b = Math.floor(this.t / (BEAT / 2)), tick = b !== this.beat; this.beat = b
    const draw = (m: Maker, i: number) => { const s = m.s, wx = HIVE.x + m.x, wz = HIVE.z + m.z, d = Math.hypot(P.x - wx, P.z - wz, P.y - HIVE.y - m.y); m.cool -= dt; if (d < .75 && m.cool < 0 && m.wave <= 0 && !this.step) { m.wave = 1.9; m.cool = 14 + this.r() * 10; g.audio.tap(8 + (i % 4), .08) } m.wave = Math.max(0, m.wave - dt); const joy = this.cheer > 0 ? sat(this.cheer) : 0, look = m.wave > 0 || joy > 0 ? Math.atan2(P.x - wx, P.z - wz) : m.yaw + .10 * Math.sin(this.t * .5 + i); s.yaw += wrap(look - s.yaw) * (1 - Math.exp(-dt * 5))
      if (tick && m.beat[b % 16] && !joy && m.wave <= 0 && i < 90) { m.k = 1; const v = .055 * smooth(2.6, .3, d) * (this.step ? .35 : 1); if (v > .004) { _v.set(wx, 0, wz).sub(g.cam.position).normalize(); g.audio.tap([0, 2, 4, 5, 7, 9][m.n % 6], v, clamp(_v.dot(_w.set(1, 0, 0).applyQuaternion(g.cam.quaternion)), -1, 1) * .8) } if (d < 2.2) g.fizz.burst(2, _v.set(wx + Math.sin(m.yaw) * .2, HIVE.y + m.y + .16, wz + Math.cos(m.yaw) * .2), 2, .015, .005, .22, .4, undefined, .09) }
      m.k = Math.max(0, m.k - dt * 5); const up = joy > 0 ? .55 + .45 * Math.sin(this.t * 9 + i) : m.wave > 0 ? .8 + .2 * Math.sin(this.t * 11) : .30 * (1 - m.k) + .05; m.up = damp(m.up, up, m.k > .6 ? 34 : 9, dt); s.mouth = m.up; s.L = s.L; const hop = joy > 0 ? Math.abs(Math.sin(this.t * 5.0 + i * 1.3)) * .035 * joy : 0; s.p.set(wx, HIVE.y + m.y + stand('claude') * s.L + hop + .004 * Math.sin(this.t * 2 + i), wz); s.amp = hop > .012 ? -.4 : 0; s.glow = Math.max(0, s.glow - dt); s.fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)); lookQuat(s.q, s.fwd, Math.sin(this.t * 3 + i) * .03); s.draw(pool) }
    this.makers.forEach(draw); draw(this.boss, 99)
    for (const q of this.porters) { const s = q.s, w: Want = { x: 0, z: 0, k: 0, y: 0, lift: false }, gx = q.goal.x - s.p.x, gz = q.goal.z - s.p.z, d = Math.hypot(gx, gz), near = Math.hypot(P.x - s.p.x, P.z - s.p.z) < .34; q.wait -= dt; if (d < .12 || q.wait < -9) { q.wait = this.r.range(1.5, 4); const a = this.r.range(-.35, Math.PI + .35), R = this.r.range(.95, 1.2); q.goal.set(HIVE.x + Math.cos(a) * R, 0, HIVE.z + Math.sin(a) * R) } else if (q.wait < 0 && !near && !this.cheer) { w.x = gx; w.z = gz; w.k = .32 } crawl(s, q.g, kin('claude'), 'claude', h, h.col, w, dt, true); s.mouth = damp(s.mouth, .92, 5, dt); s.draw(pool); q.load.position.set(s.p.x - HIVE.x, s.p.y - HIVE.y + s.L * .52 + .01 * Math.sin(this.t * 7 + s.seed * 9), s.p.z - HIVE.z); q.load.rotation.set(0, s.yaw + Math.sin(this.t) * .2, .1 * Math.sin(this.t * 5 + s.seed * 6)) }
    for (const e of this.shelfE) e.d.live(this.t * .45, e.m, e.rest)
    if (this.step) this.work(dt); else { const near = this.atBench(); g.prompt = near ? `${g.input.touch ? 'Sing' : 'Press F'} to join them at the bench` : ''; if (P.z - HIVE.z > 4.78 && !this.busy) this.go(() => this.leave()) }
  }
  private atBench() { const P = this.g.player.s.p, b = this.hive!.bench; return Math.hypot(Math.max(0, Math.abs(P.x - HIVE.x - b.x) - .5), P.z - HIVE.z - b.z) < .62 }

  // ---------------------------------------------------------------- making things
  private sit() { const { g } = this, h = this.hive!, b = h.bench; const n = DOODADS.findIndex(d => !g.save.doodads.includes(d.id)); this.di = n < 0 ? this.r.int(0, DOODADS.length - 1) : n; g.rig.fixed = { p: new Vector3(HIVE.x + b.x + .02, HIVE.y + b.y + .40, HIVE.z + b.z + 1.08), t: new Vector3(HIVE.x + b.x, HIVE.y + b.y + .165, HIVE.z + b.z), fov: 40 }; g.prompt = ''; g.audio.tick(); this.offer() }
  /** Get up again. */
  stop() { this.clear(); this.step = null; this.view = null; const { g } = this; g.hud.craft(null); g.prompt = ''; if (!g.rig.fixed) return; g.rig.fixed = null; if (!this.inside) return; const b = this.hive!.bench, s = g.player.s; s.p.set(HIVE.x + b.x + .30, HIVE.y + .15 + stand(g.player.id) * g.player.L, HIVE.z + b.z + .52); s.yaw = 0; g.player.vel.set(0, 0, 0); g.player.feet.on = true; g.player.feet.vx = g.player.feet.vz = 0; g.rig.yaw = Math.PI }
  private clear() { for (const m of this.made) this.root.remove(m); for (const o of this.offers) this.root.remove(o.m); if (this.ghost) this.root.remove(this.ghost); this.made = []; this.offers = []; this.ghost = this.held = null; if (this.ring) this.ring.visible = this.ring0.visible = false; this.root.position.set(this.hive!.bench.x, this.hive!.bench.y, this.hive!.bench.z); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1) }
  private mesh(i: number, d = this.d, ghost = false) { const m = new Mesh(partGeo(d, i), ghost ? this.gm : this.hive!.mat); m.position.set(...d.parts[i].at); m.frustumCulled = false; if (ghost) m.renderOrder = 60; this.root.add(m); return m }
  private offer() { this.clear(); this.step = 'offer'; this.d = DOODADS[this.di]; this.rest = this.d.parts.map(p => new Vector3(...p.at)); this.d.parts.forEach((_, i) => this.made.push(this.mesh(i, this.d, true))) }
  private begin() { this.clear(); this.i = 0; this.stars = 0; this.lay() }
  /** Three pieces to choose from, one of which belongs. */
  private lay() {
    this.step = 'pick'; this.clean = true; const { d, r } = this, h = this.hive!; if (this.ghost) this.root.remove(this.ghost); this.ghost = this.mesh(this.i, d, true); this.gm.uniforms.uFit.value = 0; const right = r.int(0, 2), others = DOODADS.filter(q => q !== d); this.sel = 1
    for (let k = 0; k < 3; k++) { const ok = k === right, od = others[r.int(0, others.length - 1)], src = ok ? d : k === (right + 1) % 3 ? od : others[(others.indexOf(od) + 2) % others.length], pi = ok ? this.i : r.int(0, 3), mat = this.om[k]; mat.uniforms.uLit.value = 0; const m = new Mesh(partGeo(src, pi), mat); m.frustumCulled = false; this.root.add(m); src.parts.length; partGeo(src, pi).computeBoundingSphere(); m.userData.s = Math.min(1, .062 / partGeo(src, pi).boundingSphere!.radius); m.userData.c = partGeo(src, pi).boundingSphere!.center.clone(); this.offers.push({ m, ok, mat }); m.position.set((k - 1) * .19, .36, .06); m.scale.setScalar(.01) }
  }
  private act() {
    const { g, r } = this, w = (x: number, y: number, z: number) => _v.set(x, y, z).add(this.root.position).add(HIVE), at = this.d.parts[this.i]?.at
    if (this.step === 'offer') { g.audio.tick(); this.begin() }
    else if (this.step === 'pick') { const o = this.offers[this.sel]; if (!o.ok) { this.shake = 1; this.clean = false; this.boss.wave = 1; g.audio.tick(false); return } g.audio.tap(5, .2); this.held = this.mesh(this.i); this.held.position.copy(o.m.position); for (const q of this.offers) this.root.remove(q.m); this.offers = []; this.off = (r() < .5 ? 1 : -1) * r.range(1.0, 2.7); this.held.rotation.z = this.off; this.step = 'turn' }
    else if (this.step === 'turn') { if (Math.abs(wrap(this.off)) > .24) { this.shake = 1; this.clean = false; g.audio.tick(false); return } this.off = 0; g.audio.tap(7, .24); g.fizz.burst(2, w(at[0], at[1], at[2] + .05), 10, .03, .007, .3, .7, undefined, .3); this.step = 'tap'; this.hits = 0; this.need = [2, 3, 3, 4][this.i] ?? 3; this.rt = -.35; this.ring.visible = this.ring0.visible = true; if (this.ghost) this.ghost.visible = false }
    else if (this.step === 'tap') { const T = this.period, ph = this.rt / T, e = Math.abs(ph - 1) * T; if (this.rt < 0) return; if (e < .17) { this.hits++; this.rt = 0; const best = e < .07; if (!best) this.clean = this.clean && e < .13; g.audio.tap(this.hits * 2 + this.i, .34); g.player.pulseGlow = .8; this.boss.up = 0; this.boss.k = 1; g.fizz.burst(2, w(at[0], at[1], at[2] + .05), best ? 22 : 11, .02, .008, best ? .6 : .4, .7, undefined, best ? .12 : .06); if (this.hits >= this.need) this.fixed() } else { this.shake = .6; this.clean = false; g.audio.tick(false) } }
    else if (this.step === 'wind') { this.wound++; this.lt = 0; g.audio.ratchet(this.wound); g.player.pulseGlow = .7; if (this.wound >= 3) this.wake() }
    else if (this.step === 'alive' && this.lt > 2.6) { const n = DOODADS.findIndex(d => !g.save.doodads.includes(d.id)); this.di = n < 0 ? (this.di + 1) % DOODADS.length : n; this.offer() }
  }
  private get period() { return [.95, .88, .82, .78][this.i] ?? .85 }
  private fixed() { const { g } = this, at = this.d.parts[this.i].at; this.held!.position.set(...at); this.held!.rotation.set(0, 0, 0); this.made.push(this.held!); this.held = null; this.ring.visible = this.ring0.visible = false; if (this.clean) this.stars++; g.audio.chime(this.i); this.cheer = Math.max(this.cheer, .5); if (++this.i < this.d.parts.length) this.lay(); else { if (this.ghost) this.root.remove(this.ghost); this.ghost = null; this.step = 'wind'; this.wound = 0; this.lt = 9 } }
  /** It works. */
  private wake() {
    const { g, d } = this, s = g.save, fresh = !s.doodads.includes(d.id), all = this.stars === d.parts.length; this.step = 'alive'; this.lt = 0; this.cheer = 6; g.audio.bloom(); g.fizz.burst(2, _v.copy(this.root.position).add(HIVE).setY(HIVE.y + this.root.position.y + .14), 60, .10, .012, .9, 1.8, undefined, .10); if (fresh) s.doodads.push(d.id); const n = (fresh ? 40 : 12) + this.stars * 5; g.gain(n); g.goals.emit('doodad'); g.hud.toast(d.name, `${all ? 'Flawless work. ' : ''}+${n} light`, 'pearl')
    if (!s.met.claude) { s.met.claude = Date.now(); g.goals.emit('meet'); window.setTimeout(() => g.hud.met('claude', true), 2600) } g.persist()
  }
  /** Per frame at the bench. */
  private work(dt: number) {
    const { g } = this, inp = g.input, m = g.busy ? { x: 0, z: 0 } : inp.move, ex = Math.abs(m.x) > .5 && Math.abs(this.edge.x) <= .5 ? Math.sign(m.x) : 0, back = m.z < -.5 && this.edge.z >= -.5; this.edge.x = m.x; this.edge.z = m.z; this.shake = Math.max(0, this.shake - dt * 3); this.lt += dt; const sh = Math.sin(this.shake * 26) * this.shake * .012, touch = inp.touch, F = touch ? 'Sing' : 'F', AD = touch ? '← →' : 'A D', S = touch ? '↓' : 'S'
    const b = this.hive!.bench, p = g.player, s = p.s; s.p.set(HIVE.x + b.x + .34, HIVE.y + b.y + stand(p.id) * p.L, HIVE.z + b.z - .02); s.yaw = p.kin.side && p.id !== 'claude' ? -.34 : -.42; s.fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)); lookQuat(s.q, s.fwd, 0); s.amp = 0; s.turn = s.bend = 0; p.pulseGlow = damp(p.pulseGlow, 0, 3, dt); s.mouth = damp(s.mouth, this.cheer > 0 ? .6 + .4 * Math.sin(this.t * 9) : sat(p.pulseGlow * 1.5), 12, dt); s.glow = 0; p.draw()
    if (back) { this.stop(); g.audio.tick(false); return } let text = '', keys: [string, string][] = [], ok = false; const { d } = this
    if (this.step === 'offer') { if (ex) { this.di = (this.di + ex + DOODADS.length) % DOODADS.length; g.audio.tick(); this.offer() } this.root.rotation.y = Math.sin(this.t * .7) * .35; text = g.save.doodads.includes(this.d.id) ? 'You have made this one before. It could always use a friend' : 'The makers show you a drawing in the air'; keys = [[F, 'make it'], [AD, 'see others'], [S, 'step back']] }
    else if (this.step === 'pick') { this.root.rotation.y = damp(this.root.rotation.y, 0, 6, dt); if (ex) { this.sel = clamp(this.sel + ex, 0, 2); g.audio.tap(this.sel + 2, .10) } this.offers.forEach((o, k) => { const on = k === this.sel, c = o.m.userData.c as Vector3, sc = lerp(o.m.scale.x, o.m.userData.s * (on ? 1.22 : .86), 1 - Math.exp(-dt * 9)); o.m.scale.setScalar(sc); o.m.rotation.z = Math.sin(this.t * 1.3 + k) * .10; o.m.rotation.y = on ? Math.sin(this.t * 1.7) * .5 : 0; o.mat.uniforms.uLit.value = damp(o.mat.uniforms.uLit.value, on ? .35 : 0, 8, dt); o.m.position.set((k - 1) * .19 - c.x * sc + (on ? sh : 0), .365 + (on ? .012 : 0) + .006 * Math.sin(this.t * 2 + k * 2) - c.y * sc, .06) }); text = 'Which piece fits the outline?'; keys = [[AD, 'choose'], [F, 'take it']] }
    else if (this.step === 'turn' && this.held) { const h = this.held, at = d.parts[this.i].at; this.off = wrap(this.off - m.x * dt * 2.1); h.position.lerp(_v.set(at[0] + sh, at[1], at[2] + .055), 1 - Math.exp(-dt * 7)); h.rotation.z = this.off; ok = Math.abs(this.off) < .24; this.gm.uniforms.uFit.value = damp(this.gm.uniforms.uFit.value, ok ? 1 : 0, 12, dt); text = ok ? 'That is it. Set it down' : 'Turn it until it lines up'; keys = [[AD, 'turn'], [F, 'set it']] }
    else if (this.step === 'tap' && this.held) { const at = d.parts[this.i].at, T = this.period, z = .055 * (1 - this.hits / this.need); this.rt += dt; if (this.rt > T + .20) this.rt = 0; const k = clamp(this.rt / T, 0, 1.15); this.held.rotation.z = 0; this.held.position.lerp(_v.set(at[0] + sh, at[1], at[2] + z), 1 - Math.exp(-dt * 18)); this.ring0.position.set(at[0], at[1], at[2] + .10); this.ring.position.copy(this.ring0.position); this.ring.scale.setScalar(this.rt < 0 ? 2.6 : lerp(2.6, 1, k)); this.ring.visible = this.rt >= 0; ok = this.rt >= 0 && Math.abs(k - 1) * T < .17; this.ring0.scale.setScalar(ok ? 1.05 : 1); text = `Tap when the ring closes. ${this.need - this.hits} to go`; keys = [[F, 'tap']] }
    else if (this.step === 'wind') { const l = this.made[this.made.length - 1], k = smooth(0, .3, this.lt); if (this.wound > 0) l.rotation.z = -(this.wound - 1 + k) * 1.1; text = 'Every good doodad gets wound three times'; keys = [[F, 'wind it']] }
    else if (this.step === 'alive') { const t = this.lt, h = smooth(.2, 1.4, t); d.live(t, this.made, this.rest); if (d.id === 'minnow') { const a = t * 1.5, R = .30 * h; this.root.position.set(b.x + Math.sin(a) * R, b.y + .12 * h + .04 * Math.sin(t * 2), b.z + .12 - .12 * Math.cos(a) * h); this.root.rotation.y = Math.atan2(-Math.sin(a) * .12, Math.cos(a) * .30) * -1 } else { this.root.position.y = b.y + .035 * h + .008 * Math.sin(t * 2); this.root.rotation.y = Math.sin(t * .7) * .6 } if (this.r() < dt * 14) g.fizz.emit(2, HIVE.x + this.root.position.x + (this.r() - .5) * .3, HIVE.y + this.root.position.y + this.r() * .3, HIVE.z + this.root.position.z + (this.r() - .5) * .2, 0, .12, 0, .006, 1.2, .08 + this.r() * .1); if (t > 2.6) this.keep(d.id); text = d.line; keys = t > 2.6 ? [[F, 'make another'], [S, 'step back']] : [] }
    if (!this.step) return; const n = this.d.parts.length; this.view = { title: this.d.name, line: '', done: this.step === 'offer' ? 0 : Math.min(this.i, n), of: n, text, keys, ok }; g.hud.craft(this.view)
  }
}
