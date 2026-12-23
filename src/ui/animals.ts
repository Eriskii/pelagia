import { FAMILIES, FEEL, NOTES, RUMOUR, type Family } from '../game/data'
import type { Game } from '../game/game'
import { SPECIES } from '../fish/registry'
import { kin } from '../sim/body'
import { clamp } from '../core/math'
import { calmMotion, h, Pane } from './dom'
import type { Shot } from './portraits'

const BY_RIG: Record<string, string> = { whale: 'giants', shark: 'sharks', ray: 'sharks', turtle: 'sharks', mola: 'giants', eel: 'big', walker: 'crabs', arms: 'arms', soft: 'soft', jelly: 'soft', fish: 'reef' }
/** Every family with every animal in it, newcomers included. */
export const GROUPS: Family[] = (() => { const g = FAMILIES.map(f => ({ ...f, of: f.of.filter(id => SPECIES[id] && NOTES[id]) })), have = new Set(g.flatMap(f => f.of)); for (const id in NOTES) if (!have.has(id) && SPECIES[id]) { const s = SPECIES[id], q = s.rig === 'fish' && s.size > .8 ? 'ocean' : BY_RIG[s.rig] ?? 'reef'; (g.find(f => f.id === q) ?? g[0]).of.push(id) } return g })()
export const ORDER = GROUPS.flatMap(f => f.of), BY_SIZE = [...ORDER].sort((a, b) => SPECIES[a].size - SPECIES[b].size)
export const familyOf = (id: string) => GROUPS.find(f => f.of.includes(id)) ?? GROUPS[0]
/** These two are earned another way, so nothing points at them. */
export const SECRET = new Set(['claude', 'isopod'])

const num = (m: number) => m >= 1 ? m >= 5 ? String(Math.round(m)) : m.toFixed(1).replace(/\.0$/, '') : String(Math.round(m * 100))
export const size = (m: number) => `${num(m)} ${m >= 1 ? 'metres' : 'centimetres'}`
const WIDE = new Set(['manta', 'eagleray', 'sally', 'spidercrab', 'claude', 'seastar', 'urchin', 'jelly', 'nettle']), TALL = new Set(['sponge'])
export const span = (id: string) => `${size(SPECIES[id].size)} ${WIDE.has(id) ? 'across' : TALL.has(id) ? 'tall' : 'long'}`

export interface Feats { speed: number; turn: number; leap: number; floor: boolean; rooted: boolean }
/** How it will handle, worked out from the same numbers that move it. */
export function feats(id: string): Feats {
  const L = SPECIES[id].size, k = FEEL[id] ?? [1, 1, 1], kn = kin(id), floor = kn.gait === 'walk' || kn.gait === 'creep', drift = kn.gait === 'drift', cruise = floor ? kn.top * k[0] : kn.gait === 'arms' && kn.sits ? kn.swim * .52 : drift ? .55 + L * .7 : 2.7 * Math.pow(L, .36) * k[0], speed = cruise * (floor ? 1.85 : 2.05), G = 9.81 * (.72 + .10 * clamp((L - 4) / 10, 0, 1)), v = Math.min(speed * (1.12 + .22 * k[2]) + .8, Math.sqrt(2 * G * (1.7 + L * .4) * k[2]))
  return { speed, turn: clamp(2.5 * Math.pow(L, -.26), 1.15, 3.4) * k[1] * (drift ? .6 : 1) * (floor ? .8 : 1), leap: floor || speed * .9 < 1.6 + L * .05 ? 0 : v * v / (2 * G), floor, rooted: !!kn.root }
}
export const speedBar = (v: number) => clamp(Math.log(v / .12) / Math.log(18 / .12), .04, 1), turnBar = (t: number) => clamp((t - .7) / 3.1, .06, 1), leapBar = (m: number) => clamp(Math.sqrt(m / 9.5), 0, 1)
export const turnWord = (t: number) => t > 2.9 ? 'on a coin' : t > 2.1 ? 'nimble' : t > 1.5 ? 'smooth' : 'stately'

/** Everyone of this kind who is out there right now. */
export function* herd(g: Game, id: string) { for (const a of g.eco.agents) if (a.o.sp === id && !a.hidden) yield a.s.p; for (const c of g.eco.critters) if (c.o.sp === id && !c.hidden) yield c.s.p; for (const s of g.eco.schools) if (s.o.sp === id) yield s.c }
export function nearest(g: Game, id: string, x: number, z: number) { let b: { x: number; y: number; z: number } | null = null, d = 1e9; for (const p of herd(g, id)) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = p } } return b && { x: b.x, y: b.y, z: b.z, d } }
const deep = new Map<string, [number, number] | null>()
/** The depths it keeps to, read off the animals themselves. */
export function depths(g: Game, id: string) { let t = deep.get(id); if (t !== undefined) return t; const y = [...herd(g, id)].map(p => Math.max(0, -p.y)).sort((a, b) => a - b); t = y.length ? [y[Math.floor(y.length * .1)], Math.max(1, y[Math.floor(y.length * .9)])] : null; deep.set(id, t); return t }
/** Speed, turning, leaping and depth, as four short lines. */
export function specs(g: Game, id: string) {
  const f = feats(id), d = depths(g, id), row = (t: string, a: number, b: number, v: string) => { const i = h('i'); i.style.setProperty('--a', a.toFixed(3)); i.style.setProperty('--b', b.toFixed(3)); return h('div', {}, h('dt', {}, t), h('dd.num', {}, v), h('dd.bar', {}, i)) }, dk = (m: number) => Math.sqrt(clamp(m / 160, 0, 1))
  return h('dl.specs', {}, row('Speed', 0, speedBar(f.speed), f.rooted ? 'none to speak of' : `${f.speed < 1 ? f.speed.toFixed(1) : f.speed.toFixed(f.speed < 10 ? 1 : 0)} m/s`), row('Turns', 0, turnBar(f.turn), f.rooted ? 'never needs to' : turnWord(f.turn)), row('Leaps', 0, leapBar(f.leap), f.leap > 0 ? `${f.leap.toFixed(1)} m` : f.floor ? 'lives on the floor' : 'rarely'), d && row('Lives', dk(d[0]), Math.max(dk(d[1]), dk(d[0]) + .03), d[1] - d[0] < 3 ? `${Math.round(d[1])} m down` : `${Math.round(d[0])} to ${Math.round(d[1])} m`))
}

/** How to come by one you have not met. */
export function hint(id: string): [string, string] {
  if (id === 'claude') return [RUMOUR.name, RUMOUR.fact]
  if (id === 'isopod') return ['Not met yet', 'It keeps to the place where a whale came to rest, far down in the dark. Find that, and it will find you.']
  return ['Not met yet', `Look for one here: ${NOTES[id].where}. Stay calmly beside it for a few seconds and it will know you.`]
}

// ---------------------------------------------------------------- true size
type X = CanvasRenderingContext2D
const stroke = (x: X, w: number, ...p: [number, number][]) => { x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke() }
/** A person in fins, swimming to the right. Origin at the middle, metres, y down; 2.3 m tip to tip. */
export function diver(x: X) {
  x.lineCap = x.lineJoin = 'round'; stroke(x, .27, [.52, -.03], [.10, .02]); stroke(x, .23, [.12, .02], [-.02, .05]); stroke(x, .17, [-.02, .02], [-.40, .07]); stroke(x, .125, [-.40, .07], [-.72, -.02]); stroke(x, .16, [.0, .08], [-.36, .17]); stroke(x, .12, [-.36, .17], [-.70, .22])
  x.beginPath(); x.moveTo(-.68, -.09); x.lineTo(-1.18, -.17); x.lineTo(-1.10, -.02); x.lineTo(-.68, .05); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-.66, .16); x.lineTo(-1.12, .30); x.lineTo(-1.02, .40); x.lineTo(-.64, .28); x.closePath(); x.fill()
  stroke(x, .15, [.48, -.20], [.14, -.17]); x.beginPath(); x.ellipse(.80, -.05, .135, .12, -.1, 0, 7); x.fill(); stroke(x, .10, [.50, .02], [.62, .22]); stroke(x, .08, [.62, .22], [.86, .30]); stroke(x, .05, [.88, -.13], [.93, -.02])
}
/** A hand, 19 cm from wrist to fingertip, pointing right. */
export function hand(x: X) {
  x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(-.095, -.026); x.quadraticCurveTo(-.05, -.034, -.025, -.040); x.lineTo(.012, -.038); x.quadraticCurveTo(.022, 0, .010, .036); x.lineTo(-.03, .036); x.quadraticCurveTo(-.06, .030, -.095, .026); x.closePath(); x.fill()
  stroke(x, .0175, [0, -.030], [.062, -.040]); stroke(x, .018, [.006, -.011], [.083, -.014]); stroke(x, .018, [.006, .009], [.077, .012]); stroke(x, .0155, [0, .027], [.053, .035]); stroke(x, .021, [-.050, -.024], [-.012, -.058]); stroke(x, .019, [-.012, -.058], [.012, -.066])
}
export interface Ref { name: string; w: number; h: number; draw: (x: X) => void }
export const REFS: Ref[] = [{ name: 'A hand', w: .19, h: .13, draw: x => { x.translate(0, .013); hand(x) } }, { name: 'A diver', w: 2.3, h: .62, draw: diver }]
const shades = new Map<string, HTMLCanvasElement>()
/** The outline of a portrait in one flat colour. */
export function shade(id: string, s: Shot, w: number, col = '#eef6f3') { const W = Math.min(s.w, Math.max(8, Math.ceil(w))), k = id + col, c = shades.get(k); if (c && c.width >= W) return c; const o = c ?? document.createElement('canvas'); o.width = W; o.height = Math.max(1, Math.round(W * s.h / s.w)); const x = o.getContext('2d')!; x.drawImage(s.img, 0, 0, o.width, o.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, o.width, o.height); shades.set(k, o); return o }

/** The animal beside something you know the size of. */
export function figure(p: Pane, id: string, s: Shot | undefined, right = false) {
  const x = p.fit(), W = p.w, H = p.h; x.clearRect(0, 0, W, H); if (!s || !W) return ''; const aw = s.w * s.mpp, ah = s.h * s.mpp, ref = SPECIES[id].size < .42 ? REFS[0] : REFS[1], gap = .10 * Math.max(aw, ref.w), k = Math.min(W / (aw + ref.w + gap), (H - 6) / Math.max(ah, ref.h)), x0 = right ? W - (aw + ref.w + gap) * k : 0, mid = H / 2 + 1
  x.drawImage(shade(id, s, aw * k * p.d), x0, mid - ah * k / 2, aw * k, ah * k); x.save(); x.translate(x0 + (aw + gap + ref.w / 2) * k, mid); x.scale(k, k); x.fillStyle = x.strokeStyle = '#ffd98a'; ref.draw(x); x.restore(); return ref.name
}

/** Everyone in a row from the smallest up, all to one scale. The scale follows whoever is in the middle. */
export class Lineup {
  pane = new Pane('lineup', 'All animals side by side at their true sizes'); f = 0; to = 0; private items: ({ id: string; w: number; h: number } | { ref: Ref; w: number; h: number })[] = []; private at: number[] = []; private hits: { i: number; a: number; b: number }[] = []; private ready = 0; private last = ''; private drag: { x: number; f: number; m: number } | null = null
  constructor(private g: Game, private name: (id: string) => string, private pick: (id: string) => void) {
    const e = this.pane.el; e.addEventListener('pointerdown', v => { this.drag = { x: v.clientX, f: this.f, m: 0 }; e.setPointerCapture(v.pointerId) }); e.addEventListener('pointermove', v => { const d = this.drag; if (!d) return; const q = v.clientX - d.x; d.m = Math.max(d.m, Math.abs(q)); if (d.m > 6) { this.to = clamp(d.f - q / 120, 0, this.items.length - 1); this.f = this.to } })
    const up = (v: PointerEvent) => { const d = this.drag; this.drag = null; if (!d) return; if (d.m > 6) { this.settle(Math.round(this.to)); return } const r = e.getBoundingClientRect(), q = v.clientX - r.left, hit = this.hits.find(b => q >= b.a && q <= b.b); if (hit) this.settle(hit.i) }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', () => { this.drag = null }); let acc = 0; e.addEventListener('wheel', v => { v.preventDefault(); acc += (v.deltaY || v.deltaX) / (v.deltaMode ? 3 : 60); if (Math.abs(acc) >= 1) { const n = Math.trunc(acc); acc = 0; this.settle(clamp(Math.round(this.to) + n, 0, this.items.length - 1), Math.sign(n)) } }, { passive: false })
  }
  private settle(i: number, dir = 1) { let k = clamp(i, 0, this.items.length - 1); while (this.items[k] && 'ref' in this.items[k]) k += dir || 1; const t = this.items[clamp(k, 0, this.items.length - 1)]; if (t && 'id' in t) { this.to = k; this.pick(t.id) } }
  private build() { const S = this.g.portraits.shots; if (this.ready === S.size) return; this.ready = S.size; const a: typeof this.items = []; for (const id of BY_SIZE) { const s = S.get(id); if (s) a.push({ id, w: s.w * s.mpp, h: s.h * s.mpp }) } for (const ref of REFS) { const i = a.findIndex(q => 'id' in q && q.w > ref.w); a.splice(i < 0 ? a.length : i, 0, { ref, w: ref.w, h: ref.h }) } this.items = a; let x = 0; this.at = a.map((q, i) => { if (i) x += (a[i - 1].w + q.w) / 2 + Math.max(.22 * q.w, .12 * a[i - 1].w); return x }) }
  focus(id: string, now = false) { this.build(); const i = this.items.findIndex(q => 'id' in q && q.id === id); if (i < 0) return; this.to = i; if (now || calmMotion()) this.f = i }
  /** Draws only when something moved. */
  frame(dt: number, sel: string) {
    const was = this.ready; this.build(); if (this.ready !== was) { const i = this.items.findIndex(q => 'id' in q && q.id === sel); if (i >= 0) this.to = this.f = i } if (!this.items.length) return; if (!this.drag) this.f += (this.to - this.f) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.to - this.f) < .002) this.f = this.to
    const p = this.pane, x = p.fit(), W = p.w, H = p.h, key = `${this.f.toFixed(3)} ${W} ${H} ${this.ready} ${sel}`; if (key === this.last || !W) return; this.last = key; x.clearRect(0, 0, W, H); this.hits = []
    const i0 = Math.floor(this.f), i1 = Math.min(this.items.length - 1, i0 + 1), u = this.f - i0, e = u * u * (3 - 2 * u), base = H - 30, fit = (i: number) => Math.min(W * .24 / this.items[i].w, (base - 12) / this.items[i].h), k = Math.exp(Math.log(fit(i0)) * (1 - e) + Math.log(fit(i1)) * e), cx = this.at[i0] * (1 - e) + this.at[i1] * e
    x.strokeStyle = 'rgba(222,240,238,.2)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, base + .5); x.lineTo(W, base + .5); x.stroke(); x.textAlign = 'center'; x.font = '12.5px "Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif'
    const order = this.items.map((_, i) => i).sort((a, b) => Math.abs(a - this.f) - Math.abs(b - this.f)), used: [number, number][] = [];
    this.items.forEach((q, i) => { const w = q.w * k, hh = q.h * k, X = W / 2 + (this.at[i] - cx) * k; if (X + w / 2 < -20 || X - w / 2 > W + 20 || w < 1.5) return; this.hits.push({ i, a: X - Math.max(w / 2, 9), b: X + Math.max(w / 2, 9) }); if ('ref' in q) { x.save(); x.translate(X, base - hh / 2 - 2); x.scale(k, k); x.fillStyle = x.strokeStyle = '#a08a5c'; q.ref.draw(x); x.restore(); return } const s = this.g.portraits.shots.get(q.id)!, ok = this.g.unlocked(q.id); x.globalAlpha = q.id === sel ? 1 : ok ? .82 : .3; if (ok) x.drawImage(s.img, X - w / 2, base - hh - 2, w, hh); else x.drawImage(shade(q.id, s, w * p.d, '#a9cfd2'), X - w / 2, base - hh - 2, w, hh); x.globalAlpha = 1 })
    for (const i of order) { const q = this.items[i], X = W / 2 + (this.at[i] - cx) * k, t = 'ref' in q ? q.ref.name : this.name(q.id), tw = x.measureText(t).width; if (X < 0 || X > W || used.some(([a, b]) => X - tw / 2 < b + 12 && X + tw / 2 > a - 12)) continue; if (used.length > 14) break; used.push([X - tw / 2, X + tw / 2]); x.fillStyle = 'ref' in q ? '#ffd98a' : q.id === sel ? '#eef6f3' : 'rgba(222,240,238,.6)'; x.fillText(t, clamp(X, tw / 2 + 4, W - tw / 2 - 4), H - 10) }
    // the bar: a round number of metres
    const m = [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10].filter(v => v * k < 110).pop() ?? .01, bx = W - 24; x.strokeStyle = 'rgba(222,240,238,.6)'; x.beginPath(); x.moveTo(bx - m * k, 12); x.lineTo(bx - m * k, 17.5); x.lineTo(bx, 17.5); x.lineTo(bx, 12); x.stroke(); x.fillStyle = 'rgba(222,240,238,.72)'; x.textAlign = 'right'; x.fillText(m >= 1 ? `${m} m` : `${m * 100} cm`, bx - m * k - 8, 18)
  }
}
