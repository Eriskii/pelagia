import type { BufferGeometry } from 'three'
import { f3, n3, rng, sdf, smooth, surfaceNets, TAU, v3, type Prop, type V3 } from './meshing'
import * as C from './corals'
import * as S from './softs'
import type { Layer } from './coraltex'
export { hex } from './coralkit'

const W1: V3 = [1, 1, 1]
/** Ledge slabs: beds of old reef that broke off and came to rest in a stack. */
function slab(seed: number, q: number) {
  const r = rng(seed), s = r() * 90, L = [...Array(4)].map((_, i) => ({ y: -.10 + i * .115 + r() * .02, h: r.range(.045, .062), x: (r() - .5) * .34, z: (r() - .5) * .34, w: r.range(.44, .70) * (1 - i * .10), d: r.range(.34, .52) * (1 - i * .09), a: r() * 3, tx: (r() - .5) * .22, tz: (r() - .5) * .22 }))
  return surfaceNets((x, y, z) => { let d = 9; for (const l of L) { const u = x - l.x, w = z - l.z, c = Math.cos(l.a), e = Math.sin(l.a), px = c * u + e * w, pz = -e * u + c * w, py = y - l.y - px * l.tx - pz * l.tz, k = 1 + .30 * n3(px * 2.3 + s, l.y * 9, pz * 2.3); const qx = Math.abs(px) - l.w * k, qy = Math.abs(py) - l.h, qz = Math.abs(pz) - l.d * k; d = sdf.smin(d, Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .022, .018) } return d + .045 * f3(x * 3 + s, y * 5, z * 3, 4) + .012 * n3(x * 15, y * 15 + s, z * 15) }, [-1, -.3, -1], [1, .5, 1], q > .7 ? 42 : q > .3 ? 22 : 11, () => W1, .10)
}
/** Weathered boulder: rounded, pitted, undercut where the sand scours it. */
function boulder(seed: number, q: number) {
  const r = rng(seed), s = r() * 90, b = [...Array(4)].map((_, i) => ({ x: i ? r.gauss() * .22 : 0, y: i ? r.gauss() * .10 + .08 : .06, z: i ? r.gauss() * .22 : 0, k: i ? r.range(.2, .36) : .42 })), cut = [...Array(4)].map(() => [v3.norm([r.gauss(), Math.abs(r.gauss()) * .7, r.gauss()]), r.range(.36, .52)] as [V3, number])
  return surfaceNets((x, y, z) => { let d = 9; for (const c of b) d = sdf.smin(d, Math.hypot(x - c.x, (y - c.y) * 1.2, z - c.z) - c.k, .16); for (const [n, k] of cut) d = -sdf.smin(-d, -(x * n[0] + y * n[1] + z * n[2] - k), .06); d += .15 * f3(x * 2.6 + s, y * 2.6, z * 2.6, 5) + .016 * n3(x * 16, y * 16 + s, z * 16); const p = n3(x * 6.5 + s, y * 6.5, z * 6.5); return d + .10 * smooth(.24, .5, p) }, [-.72, -.45, -.72], [.72, .68, .72], q > .7 ? 36 : q > .3 ? 17 : 9, () => W1, .10)
}
/** Broken limestone. */
function rock(seed: number, q: number, flat = 1) {
  const r = rng(seed), s = r() * 90, cuts: [V3, number][] = [...Array(7)].map(() => [v3.norm([r.gauss(), r.gauss() * .8 + .2, r.gauss()]), r.range(.36, .52)])
  return surfaceNets((x, y, z) => { let d = Math.hypot(x, y * flat, z) - .52; for (const [n, k] of cuts) d = -sdf.smin(-d, -(x * n[0] + y * flat * n[1] + z * n[2] - k), .05); return d + .10 * f3(x * 2.1 + s, y * 2.1, z * 2.1, 4) + .03 * n3(x * 9 + s, y * 9, z * 9) }, [-.68, -.42, -.68], [.68, .66 / Math.max(flat, .7), .68], q > .7 ? 28 : q > .3 ? 14 : 8, () => W1, .12)
}
/** Bommie: a tower of old reef, undercut at the foot, that a whole garden grows on. */
export function bommie(seed: number, q: number, tall = 1) {
  const r = rng(seed), s = r() * 90, lobes = [...Array(9)].map((_, i) => ({ a: r() * TAU, d: i ? r.range(.22, .55) : 0, y: r.range(.1, .75) * tall, k: r.range(.24, .44) }))
  return surfaceNets((x, y, z) => { let d = 9; for (const l of lobes) d = sdf.smin(d, Math.hypot(x - Math.cos(l.a) * l.d, (y - l.y) * .9, z - Math.sin(l.a) * l.d) - l.k, .14); const st = Math.max(Math.hypot(x, z) - .44, y - .5 * tall, -y - .5); d = sdf.smin(d, st, .16); const t = y * 7 + f3(x * 2 + s, y, z * 2, 2) * 2; return d + .13 * f3(x * 2.4 + s, y * 2.4, z * 2.4, 5) + .022 * Math.sin(t) + .018 * n3(x * 14, y * 14 + s, z * 14) }, [-1.1, -.5, -1.1], [1.1, 1.0 * tall + .42, 1.1], q > .7 ? 54 : q > .3 ? 24 : 12, () => W1, .16)
}
/** Swim-through: a limestone arch. Local units are metres. */
export function arch(seed: number, q: number, w = 13, h = 11, th = 3.2) {
  const s = seed * 7.7
  return surfaceNets((x, y, z) => { const a = Math.atan2(y, x), R = Math.hypot(x / w, y / h), rr = th * (.9 + .35 * Math.sin(a * 2 + s) + .25 * n3(a * 2 + s, 1, 0)), ring = Math.hypot((R - 1) * Math.min(w, h), z * (.8 + .15 * Math.sin(a * 3))) - rr, foot = Math.max(Math.hypot(Math.abs(x) - w, z * .8) - th * 1.5, Math.abs(y + 2) - 5); return sdf.smin(ring, foot, 2.2) + 2.2 * f3(x * .13 + s, y * .13, z * .13, 5) + .22 * n3(x * .8, y * .8, z * .8 + s) + .16 * Math.sin(y * 1.5 + n3(x * .2, y * .2, z * .2) * 3) }, [-w - th * 2.4, -6, -th * 2.6], [w + th * 2.4, h + th * 2.4, th * 2.6], q > .7 ? 66 : q > .3 ? 34 : 18, () => W1, 1.3)
}

/** Which skin a thing wears. The first group are coral skins from coraltex.ts; the rest have shaders of their own. */
export type Tex = Layer | 'polyp' | 'rock' | 'reef' | 'sponge' | 'net' | 'plain' | 'fan0' | 'fan1' | 'blade' | 'grass' | 'wood'
export interface PropDef { id: string; make: ((q: number) => Prop)[]; r: number; tex: Tex; ts: number; bump: number; rough: number; trans: number; cast?: boolean; col: number[]; fluor?: number; life?: number
  /** below 1, detail falls away sooner */ far?: number
  /** colour of new growth */ tip?: number
  /** colour down in the cups, and how much of it shows */ cup?: [number, number]
  /** thin sheets seen from both sides */ two?: boolean }
const v2 = (f: (s: number, q: number) => Prop, seeds: number[]) => seeds.map(s => (q: number) => f(s, q))

/* Colours are those of living reefs by daylight: ochre, tan, olive, brown, mauve, dusty pink, cream. One in a dozen is vivid. */
export const PROPS: PropDef[] = [
  { id: 'staghorn', make: v2(C.staghorn, [1, 2, 3]), r: .72, tex: 'acro', ts: 2.6, bump: 1, rough: .78, trans: .12, cast: true, col: [0xA98850, 0x8F7344, 0x6F82A8, 0xB79C66, 0x8D7B92, 0x8A8A54, 0xA0805A, 0x9C8248, 0x4F70C4, 0xC4709A, 0x6FA050, 0x8A5EB8], fluor: .012, far: 0.42 },
  { id: 'bush', make: v2(C.bush, [1, 2]), r: .62, tex: 'acro', ts: 3.0, bump: 1, rough: .78, trans: .12, cast: true, col: [0x9A7E4C, 0xA98E60, 0x8B8250, 0xA6786E, 0x7E7A9A, 0xB09A68, 0x86704A, 0x8E9A62, 0x5C78C0, 0xC87A90, 0x7FA848, 0xB88A3C], fluor: .012, far: 0.42 },
  { id: 'table', make: v2(C.table, [1, 2, 3]), r: .98, tex: 'acro', ts: 2.6, bump: .8, rough: .82, trans: .06, cast: true, col: [0x9C8252, 0x86704A, 0x8C8A5A, 0xA88C66, 0x7C7468, 0x957060, 0x7A86A0, 0xA8788C, 0x7E8C52], fluor: .01, far: 0.36 },
  { id: 'elkhorn', make: v2(C.elkhorn, [1, 2]), r: .85, tex: 'acro', ts: 2.2, bump: .9, rough: .8, trans: .1, cast: true, col: [0xB08A4C, 0xA37B40, 0xBC9A5E, 0x9A7A48, 0xC88A38], fluor: .012, far: 0.55 },
  { id: 'pocillo', make: v2(C.pocillo, [1, 2]), r: .42, tex: 'verru', ts: 4.2, bump: 1, rough: .78, trans: .1, cast: true, col: [0xAC8A74, 0x9C8456, 0xB4947C, 0x8A6E52, 0xA47A7C, 0x948A5C, 0xD0688C, 0xB0589C, 0xD8A04C, 0x7C9C4C], fluor: .012, tip: 0xEAD8CC, far: 0.6 },
  { id: 'finger', make: v2(C.finger, [1, 2]), r: .46, tex: 'porites', ts: 3.4, bump: .9, rough: .82, trans: .08, cast: true, col: [0xA08A58, 0x8E8450, 0xA68472, 0x7E8658, 0xB09A6C, 0x9A7C84, 0xC8A440, 0x9A6CB0, 0x6E9C58], fluor: .01, tip: 0xD9D0A8, far: 0.55 },
  { id: 'massive', make: v2(C.massive, [1, 2, 3]), r: .62, tex: 'porites', ts: 3.0, bump: 1, rough: .85, trans: .06, cast: true, col: [0xA68E58, 0x928A52, 0x9C7E70, 0x8C7648, 0x8C8A6C, 0xA48C74, 0xB89A40, 0x6E9458, 0x9A7A98], fluor: .008, far: 0.7 },
  { id: 'brain', make: v2(C.brain, [1, 2]), r: .56, tex: 'maze', ts: 1.35, bump: 1.25, rough: .8, trans: .06, cast: true, col: [0x9C7E48, 0x8A7A44, 0x7C6A48, 0xA08C5C, 0x6C9448, 0xB08A40], fluor: .012, cup: [0x5E7A4C, .55], far: 0.8 },
  { id: 'favia', make: v2(C.favia, [1, 2]), r: .54, tex: 'honey', ts: 1.5, bump: 1.3, rough: .78, trans: .06, cast: true, col: [0x8E7048, 0x7E7448, 0x94664E, 0x6E6A50, 0x4E9A60, 0xB0543C, 0x8A6AA0], fluor: .015, cup: [0x6E9058, .6], far: 0.8 },
  { id: 'plates', make: v2(C.plates, [1, 2]), r: .60, tex: 'verru', ts: 2.6, bump: .8, rough: .82, trans: .22, cast: true, col: [0x8E7A54, 0x9A8260, 0x7E6E52, 0x9C7468, 0x7E8262, 0x86708A, 0xA85C8C, 0x5E90A0, 0xB88438, 0x6E9A50], fluor: .01, tip: 0xF0E6D8, far: 0.6 },
  { id: 'lettuce', make: v2(C.lettuce, [1, 2]), r: .46, tex: 'porites', ts: 3.6, bump: .8, rough: .8, trans: .28, cast: true, col: [0x9C8248, 0x8A7A40, 0xA88650, 0x7E8450, 0xB88A34, 0x7CA048, 0xA86878], fluor: .012, tip: 0xE8E2B8, far: 0.62 },
  { id: 'fungia', make: v2(C.fungia, [1]), r: .16, tex: 'macro', ts: 3, bump: .5, rough: .7, trans: .12, cast: false, col: [0xA08256, 0x8E8250, 0xB08A78, 0x7E8E58], fluor: .02, tip: 0xE6D4C0 },
  { id: 'bubble', make: v2(C.bubble, [1]), r: .33, tex: 'macro', ts: 2, bump: .35, rough: .34, trans: .55, cast: true, col: [0xB8B294, 0xA6B090, 0xC4B49C], fluor: .012, far: 0.65 },
  { id: 'hammer', make: v2(C.hammer, [1]), r: .36, tex: 'macro', ts: 2, bump: .3, rough: .5, trans: .5, cast: true, col: [0x8E7A48, 0x7A8450, 0x94785A, 0x6CB060, 0xB8A048], fluor: .03, tip: 0xD8E0A8, far: 0.5 },
  { id: 'encrust', make: v2((s, q) => C.crust(s, q), [1, 2]), r: .55, tex: 'verru', ts: 2.4, bump: .9, rough: .82, trans: .06, cast: false, col: [0x8E7C54, 0x9A7466, 0x7C8258, 0xA48C62, 0x82728C, 0x6E7E62, 0xB0607C, 0x5E9468, 0x7A6AB0, 0xC08A40], fluor: .012, cup: [0x5C6E4A, .3], far: 0.7 },
  { id: 'filmA', make: v2((s, q) => C.crust(s + 9, q, 7), [1]), r: .55, tex: 'fibre', ts: 2.0, bump: .7, rough: .9, trans: .1, cast: false, col: [0xB06A3A, 0xA84C3A, 0x8E7A96, 0xB89A4A, 0x6E4A52, 0x5E7480, 0xD06A24, 0xC03C38, 0xD8A828], fluor: .015, tip: 0xD8B898, far: 0.7 },
  { id: 'soft', make: v2(S.soft, [1, 2]), r: .52, tex: 'macro', ts: 2, bump: .3, rough: .55, trans: .6, cast: true, col: [0xC4505C, 0xD07A40, 0xA85090, 0xD89850, 0xB84058, 0xC88088], fluor: .03, tip: 0xF2E4DC, far: 0.5 },
  { id: 'leather', make: v2(S.leather, [1, 2]), r: .62, tex: 'octo', ts: 5, bump: .45, rough: .75, trans: .25, cast: true, col: [0xA8966C, 0x968A68, 0xB09E80, 0x8E8858, 0xB0A050, 0x9C8AA8], fluor: .01, tip: 0xE8DFC0, far: 0.45 },
  { id: 'lobo', make: v2(S.lobo, [1, 2]), r: .52, tex: 'octo', ts: 4.6, bump: .55, rough: .8, trans: .22, cast: true, col: [0x9C9068, 0x8A8460, 0xA8946E, 0x7C8260, 0x9CA850, 0xA890A8], fluor: .01, tip: 0xDCD4AC, far: 0.6 },
  { id: 'fanA', make: v2(S.fan, [1, 2]), r: .75, tex: 'fan0', ts: 1, bump: 0, rough: .85, trans: .5, cast: true, col: [0x8A5A86, 0xA85A42, 0xB08A48, 0x7A3E54, 0x96606E, 0xB03C5C, 0x9048A8, 0xD89038], fluor: .012, tip: 0xE4D6C8, two: true },
  { id: 'fanB', make: v2(S.fan, [3, 5]), r: .75, tex: 'fan1', ts: 1, bump: 0, rough: .85, trans: .5, cast: true, col: [0xA04A36, 0x7A5A90, 0xB8944E, 0xA8644A, 0xC03C34, 0x8850B0, 0xD8A040], fluor: .012, tip: 0xEADFCF, two: true },
  { id: 'rods', make: v2(S.rods, [1, 2]), r: .75, tex: 'octo', ts: 5, bump: .7, rough: .85, trans: .2, cast: true, col: [0x8A7458, 0x7E6480, 0x9A8450, 0x6E6A56, 0xA0609C, 0xB09A40], fluor: .01, tip: 0xDCCBA0, far: 0.5 },
  { id: 'whip', make: v2(S.whip, [1]), r: 1.2, tex: 'octo', ts: 6, bump: .5, rough: .8, trans: .2, cast: true, col: [0xA04A38, 0xB8784A, 0x944A5C, 0xB09A58, 0xC83C30, 0xD89040], fluor: .012 },
  { id: 'plume', make: v2((s, q) => S.plume(s, q), [1, 2]), r: 1.0, tex: 'macro', ts: 2, bump: .2, rough: .85, trans: .8, cast: true, col: [0xB49CB0, 0xB09A70, 0xA88C98, 0x9C927A], fluor: .012, tip: 0xE0D2C0, two: true, far: .6 },
  { id: 'tubes', make: v2(S.tubes, [1, 2]), r: .62, tex: 'fibre', ts: 1.7, bump: .8, rough: .92, trans: .18, cast: true, col: [0xB89A40, 0x7E6C98, 0xB08648, 0x986A7C, 0xA88E58, 0xD8B030, 0x9868C0, 0x6C90C8], fluor: .015, tip: 0xE8D8A0, far: 0.65 },
  { id: 'barrel', make: v2(S.barrel, [1, 2]), r: .72, tex: 'fibre', ts: 1.0, bump: 1, rough: .95, trans: .03, cast: true, col: [0x8E6450, 0x9A705C, 0x7A5450, 0x8E7058], fluor: .006, tip: 0xC8A890, far: 0.8 },
  { id: 'vase', make: v2(S.vase, [1, 2]), r: .62, tex: 'fibre', ts: 1.8, bump: .6, rough: .88, trans: .32, cast: true, col: [0x7C8CB4, 0x9488AC, 0xA88098, 0x98A2A4, 0x6C88D0, 0xB078C0], fluor: .03, tip: 0xC8D4E4, far: 0.65 },
  { id: 'rope', make: v2(S.rope, [1]), r: .82, tex: 'fibre', ts: 2.4, bump: .9, rough: .92, trans: .12, cast: true, col: [0x96423A, 0x7C5886, 0xA8683C, 0x7E7A48, 0x964E60, 0xC04838, 0x8E50A0], fluor: .012, tip: 0xD8A890, far: 0.6 },
  { id: 'ear', make: v2(S.ear, [1]), r: .74, tex: 'fibre', ts: 1.4, bump: 1, rough: .94, trans: .16, cast: true, col: [0xB06A38, 0x9C5A3C, 0xA8784A, 0x7E4A3E, 0xD07828], fluor: .012, tip: 0xE0B080, far: 0.8 },
  { id: 'mound', make: v2(S.mound, [1]), r: .56, tex: 'fibre', ts: 1.8, bump: .8, rough: .92, trans: .08, cast: true, col: [0xB0883C, 0xA05A3C, 0x3E3236, 0x8A4240, 0x74784E, 0x7E6A88, 0xD89028, 0xC04834], fluor: .012, far: 0.8 },
  { id: 'basket', make: v2(S.basket, [1, 2]), r: .75, tex: 'net', ts: 1, bump: 0, rough: .35, trans: .8, cast: false, col: [0xE4EEF0, 0xD8E8E4], life: 0, tip: 0xF4FAFA, two: true },
  { id: 'anemone', make: v2(S.anemone, [1, 2]), r: .42, tex: 'macro', ts: 2, bump: .2, rough: .45, trans: .6, cast: false, col: [0xA68E64, 0x8C9460, 0xB09A80, 0x94808E, 0xB878A8, 0x7CB070], fluor: .03, tip: 0xE8DCC8, far: 0.6 },
  { id: 'clam', make: v2((s, q) => S.clam(s, q), [1]), r: .60, tex: 'verru', ts: 3, bump: .35, rough: .6, trans: .1, cast: true, col: [0xFFFFFF], fluor: 0 },
  { id: 'halimeda', make: v2(S.halimeda, [1]), r: .26, tex: 'macro', ts: 3, bump: .2, rough: .7, trans: .35, cast: false, col: [0xFFFFFF, 0xE8F0D8], life: 0, two: true, far: .8 },
  { id: 'padina', make: v2(S.padina, [1]), r: .24, tex: 'macro', ts: 3, bump: .2, rough: .75, trans: .5, cast: false, col: [0xFFFFFF, 0xF4E8D0], life: 0, two: true, far: .9 },
  { id: 'tunicate', make: v2(S.tunicate, [1]), r: .20, tex: 'macro', ts: 3, bump: .3, rough: .42, trans: .55, cast: false, col: [0xB8B8A8, 0xA8885C, 0x7C8CA8, 0xC0A8A0, 0x6C88D0, 0xD8A040], fluor: .02, far: .9 },
  { id: 'zoa', make: v2(S.zoa, [1, 2]), r: .22, tex: 'macro', ts: 3, bump: .3, rough: .6, trans: .3, cast: false, col: [0xFFFFFF], fluor: .03 },
  { id: 'rock', make: [q => rock(1, q), q => rock(2, q), q => rock(3, q, 1.5)], r: .68, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xE8E0D0, 0xD8D8D8], life: 0 },
  { id: 'boulder', make: v2(boulder, [1, 2, 3, 4]), r: .68, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xE8E0D0, 0xD8D8D8], life: 0 },
  { id: 'slab', make: v2(slab, [1, 2, 3]), r: .95, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xEDE6D8], life: 0, far: .8 },
  { id: 'bommie', make: [q => bommie(1, q, 1), q => bommie(2, q, 1.25), q => bommie(3, q, .7)], r: 1.4, tex: 'reef', ts: .34, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xF0E8E0], far: .55 },
  { id: 'arch', make: [q => arch(1, q), q => arch(2, q, 10, 13, 2.8), q => arch(3, q, 17, 10, 3.8)], r: 20, tex: 'reef', ts: .16, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF], far: .5 },
  { id: 'urchin', make: v2(S.urchin, [1]), r: .8, tex: 'plain', ts: 1, bump: 0, rough: .35, trans: 0, cast: false, col: [0x1A1016, 0x24101E, 0x3A1A24], life: 0 },
  { id: 'star', make: v2(S.star, [1, 2]), r: .5, tex: 'porites', ts: 6, bump: .9, rough: .85, trans: 0, cast: false, col: [0x3E64A8, 0xB0603E, 0x8E3A44, 0xB08848], fluor: .02, life: 0 },
  { id: 'glowpen', make: v2((s, q) => S.plume(s + 5, q, .9), [1, 2]), r: 1.0, tex: 'plain', ts: 1, bump: 0, rough: .6, trans: .3, cast: false, col: [0x38C8FF, 0x5AF0B0, 0xA070FF, 0xFF70B8], life: 0, two: true, far: .6 },
  { id: 'kelp', make: v2((s, q) => S.kelp(s, q), [1, 2, 3]), r: 8, tex: 'blade', ts: 1, bump: 0, rough: .42, trans: .85, cast: true, col: [0xFFFFFF, 0xF0F0C0, 0xFFE8C0], life: 0, two: true, far: .2 },
]
export type Geo3 = BufferGeometry[]
