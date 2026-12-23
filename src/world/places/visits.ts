import { Vector3 } from 'three'
import type { Game } from '../../game/game'
import { SPECIES } from '../../fish/registry'
import { damp } from '../../core/math'
import { PLACES } from '../height'
import type { Save } from '../../game/save'
import { GIANTS } from './court'

/** Good places to do nothing at all: hold still there and the light comes to you. */
const REST: { at: [number, number, number]; r: number; hint: string; title: string; sub: string; end: string; gain: number; hue: number; tiny?: boolean }[] = [
  { at: [PLACES.vault.x + 3, -19, PLACES.vault.z - 5], r: 10, hint: 'Hold still in the shaft of light', title: 'Bathing in the light', sub: 'Stay as long as you like', end: 'You are warm right through', gain: 3, hue: .13 },
  { at: [PLACES.spa.x + 1, -11, PLACES.spa.z - 1], r: 11, hint: 'Hold still and the cleaners will come', title: 'The cleaners are at work', sub: 'It tickles', end: 'Spotless', gain: 3, hue: .52 },
  { at: [PLACES.brine.x, -132.4, PLACES.brine.z], r: 17, hint: 'Hold still above the lake', title: 'Adrift on the lake', sub: 'The brine holds you up', end: 'The lake knows you now', gain: 3, hue: .48 },
  { at: [PLACES.vents.x, -145, PLACES.vents.z], r: 13, hint: 'Hold still in the warm water', title: 'Warming up', sub: 'The only fire for miles', end: 'Toasted', gain: 3, hue: .06 },
  { at: [PLACES.plane.x, -16, PLACES.plane.z], r: 2.6, hint: 'Take a seat', title: 'Aboard the Flying Boat', sub: 'Your crew today are royal grammas', end: 'Now arriving nowhere', gain: 4, hue: .10, tiny: true },
]
type Saved = Save & { stones?: string[] }
const _v = new Vector3()
/** What the new places do when you turn up. */
export class Visits {
  private hint = ''; private n = REST.map(() => 0); private t = 0; private want = [0, 0, 0, 0]; private stones: string[]
  constructor(private g: Game) { this.stones = (g.save as Saved).stones ??= []; this.aim(); const c = g.lay.places.stages.court; if (c) c.lit.set(this.want[0], this.want[1], this.want[2], this.want[3]) }
  private aim() { GIANTS.forEach((id, i) => { this.want[i] = this.stones.includes(id) ? 1 : 0 }); this.want[3] = this.stones.length >= 3 ? 1 : 0 }
  update(dt: number) {
    const { g } = this, p = g.player, P = p.s.p, court = g.lay.places.stages.court; if (court) for (let i = 0; i < 4; i++) court.lit.setComponent(i, damp(court.lit.getComponent(i), this.want[i], .9, dt))
    if ((this.t -= dt) > 0) { if (!g.prompt) g.prompt = this.hint; return } this.t = .2; this.hint = ''
    // ---- three statues, each waiting for its own animal
    if (Math.hypot(P.x - PLACES.court.x, P.z - PLACES.court.z) < 34) { const homes = (court as unknown as { homes: Vector3[] }).homes; homes.forEach((h, i) => { const id = GIANTS[i], d = h.distanceTo(P); if (this.stones.includes(id)) return; if (p.id === id && d < 11 + p.L * .5) { this.stones.push(id); this.aim(); g.gain(40); g.audio.bloom(); p.pulseGlow = 1.2; g.fizz.burst(2, h, 90, 3, .035, 1.4, 3.6, undefined, [.52, .11, .92][i]); const n = this.stones.length; g.hud.toast(n < 3 ? 'The statue knows you' : 'The sun is awake', n < 3 ? `${n} of 3 giants remembered, +40 light` : 'All three giants remembered, +200 light', 'pearl'); if (n >= 3) { g.gain(160); g.fizz.burst(2, _v.set(PLACES.court.x, h.y - 3, PLACES.court.z), 160, 6, .04, 2, 5, undefined, .12) } g.persist() } else if (d < 8) this.hint = `This one is waiting for a ${SPECIES[id].name.toLowerCase()}` }) }
    // ---- somewhere to stay a while
    REST.forEach((s, i) => { if (Math.hypot(P.x - s.at[0], P.y - s.at[1], P.z - s.at[2]) > s.r + p.body || s.tiny && p.L > 1.3) { this.n[i] = 0; return } if (p.still < 1.2) { if (this.n[i] < 1) this.hint = s.hint; return } const a = this.n[i], b = this.n[i] = a + .2; if (Math.floor(a / 1.6) !== Math.floor(b / 1.6)) { const k = Math.floor(b / 1.6); if (k <= 12) g.gain(s.gain); g.audio.take(k % 16, 0); g.fizz.burst(2, P, 6, p.L * .5 + .1, .012 + p.L * .003, .5 + p.L * .06, 1.8, undefined, s.hue); if (k === 1) g.hud.toast(s.title, s.sub, 'moment'); if (k === 8) { g.gain(20); g.audio.chime(3); g.hud.toast(s.end, '+20 light', 'moment') } } })
  }
}
