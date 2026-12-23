import { Prop, curve, f3, lerp, n3, rng, smooth, TAU, v3, type V3 } from './meshing'
import { hex } from './props'

/** The Sleeping Galleon: 34 m of oak lying on her side, ribs showing, half swallowed by the sand. Local metres, bow at +Z. */
export function galleon(q = 1) {
  const o = new Prop(), r = rng(5), L = 17, wood = hex(0xB8A07A), dark = hex(0x5E5040), nn = (a: number) => Math.max(4, Math.round(a * q))
  const beam = curve([[-1, 2.9], [-.8, 3.7], [-.3, 4.4], [.2, 4.4], [.6, 3.5], [.85, 1.9], [1, .15]]), keel = curve([[-1, 1.7], [-.85, .6], [-.5, 0], [.4, 0], [.75, .7], [.93, 2.4], [1, 4.6]]), rail = curve([[-1, 8.8], [-.72, 7.9], [-.7, 6.2], [-.35, 5.6], [.3, 5.5], [.52, 5.9], [.54, 7.0], [.85, 7.6], [1, 8.3]])
  // hull section: u 0 keel → 1 rail
  const H = (t: number, u: number, s: number, off = 0): V3 => { const b = beam(t), y0 = keel(t), y1 = rail(t), y = lerp(y0, y1, u), f = Math.pow(Math.sin(Math.min(u * 1.35, 1) * Math.PI / 2), .62) * (1 - .16 * smooth(.62, 1, u)); return [s * (b * f + off), y, t * L] }
  const hole = (t: number, u: number, s: number) => { const k = n3(t * 3.1 + (s > 0 ? 9 : 2), u * 2.2, 1) + .5 * n3(t * 9, u * 7, s * 3); return s > 0 ? (t > -.35 && t < .32 && u > .30 && k > -.02) || k > .62 : k > .52 }
  const planks = nn(24), sta = nn(74)
  for (const s of [1, -1]) for (let p = 0; p < planks; p++) { // each strake is its own bent plank
    const u0 = p / planks, u1 = (p + .93) / planks, warp = (r() - .5) * .05
    let run: number[] = []; const flush = () => { if (run.length > 1) { const a = run[0], b = run[run.length - 1], n = run.length - 1; for (const [off, side] of [[.10, 1], [-.02, -1]] as const) o.sheet(n, 1, (x, y) => H(lerp(a, b, x), lerp(u0, u1, y), s, off + warp + .02 * Math.sin(x * 9 + p) - .03 * y), (x) => { const k = .75 + .35 * n3(p * 3, x * 6, s); return [wood[0] * k, wood[1] * k, wood[2] * k] }, { flip: (s > 0) !== (side > 0), uv: (x, y) => [lerp(a, b, x) * 5, (p % 8 + .06 + y * .88) / 8], ao: () => side > 0 ? .55 + .45 * u0 : .3 + .35 * u0 }) } run = [] }
    for (let i = 0; i <= sta; i++) { const t = -1 + 2 * i / sta; if (hole(t, (u0 + u1) / 2, s) || (t > .985)) flush(); else run.push(t) } flush() }
  for (let i = 0; i < 25; i++) { const t = -.94 + i * .076; if (t > .93) break; for (const s of [1, -1]) { const top = hole(t, .8, s) ? r.range(.55, .95) : 1; const pth: V3[] = []; for (let k = 0; k <= 12; k++) pth.push(H(t, k / 12 * top, s, -.16)); o.tube(pth, () => .15, 5, () => dark, { uvs: [.12, 3], ao: () => .6 }) } }
  o.tube([...Array(18)].map((_, i) => { const t = -1 + i / 17 * 2; return [0, keel(t) - .12, t * L] as V3 }), () => .26, 6, () => dark, { uvs: [.12, 8] })
  // decks with missing boards
  for (const [t0, t1, y, w] of [[-.68, .5, 4.4, .90], [-.98, -.7, 6.9, .84], [.55, .9, 6.0, .84]] as const) for (let p = 0; p < 16; p++) { let a = t0; while (a < t1) { const b = Math.min(t1, a + r.range(.08, .3)); if (r() > .24) { const x0 = -1 + p / 8, x1 = x0 + .115, sag = r() * .12; for (const sd of [1, -1]) o.sheet(3, 1, (u, v) => { const t = lerp(a, b, u); return [beam(t) * w * lerp(x0, x1, v), y + (sd > 0 ? .05 : 0) - sag * Math.sin(u * 3.1), t * L] }, () => { const k = r.range(.62, 1); return [wood[0] * k, wood[1] * k, wood[2] * k] }, { flip: sd > 0, uv: (u, v) => [u * 2, (p % 8 + .06 + v * .88) / 8], ao: () => sd > 0 ? .8 : .3 }) } a = b + .004 } }
  // transom with windows
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { if (j > 3 && j < 7 && i % 2 === 1) continue; const f = (u: number, v: number): V3 => { const k = (j + v) / 9, x = -1 + 2 * (i + u) / 9; return [x * H(-1, k, 1)[0], lerp(keel(-1), rail(-1), k), -L - .06 - .35 * k] }; for (const s of [0, 1]) o.sheet(1, 1, f, () => [wood[0] * .85, wood[1] * .8, wood[2] * .7], { flip: !!s, uv: (u, v) => [u, (j % 8 + v) / 8], ao: () => .7 }) }
  // masts: one standing broken, one fallen across the deck; yard, bowsprit, ratlines
  const mast = (a: V3, b: V3, w: number) => o.tube([...Array(9)].map((_, i) => v3.add(v3.add(a, v3.mul(v3.sub(b, a), i / 8)), [0, 0, 0] as V3)), t => w * (1 - .35 * t), 9, () => dark, { uvs: [.12, 6], ao: () => .85 })
  mast([0, .5, 2.2], [.7, 16.5, 1.2], .36); mast([.2, .5, -7], [.1, 8.2, -7.4], .32); mast([-1.2, 6.2, -8.2], [6.6, -.4, -14], .28); mast([0, 5, 9], [-.3, 13.4, 9.3], .28); mast([0, 6.6, 14.5], [.2, 10.2, 24], .22); mast([-4.6, 12.4, 1.1], [5.4, 11.2, 1.8], .15); mast([-3.4, 10.6, 9], [3, 11, 9.5], .12)
  for (const [mx, mz, my] of [[.5, 1.6, 12.2], [-.2, 9.2, 10.8]]) for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const z = mz - 1.2 + k * .55; o.tube([[mx, my, mz], [s * 1.8, my * .72 + 1, lerp(mz, z, .5)], [s * 4.1, 5.6, z]], () => .022, 3, () => [.12, .12, .07], { cap: false, sway: t => .12 * Math.sin(t * 3.1) }); if (k < 4) for (let j = 1; j < 9; j++) { const t = j / 9, p = (zz: number): V3 => [lerp(mx, s * 4.1, t), lerp(my, 5.6, t) - .3 * Math.sin(t * 3.1), lerp(mz, zz, t)]; if (r() > .3) o.tube([p(z), p(z + .55)], () => .014, 3, () => [.1, .11, .06], { cap: false, sway: () => .08 }) } }
  // cannons and a treasure chest on the sand
  for (const [x, y, z, a] of [[6.6, -.2, 3, .4], [7.8, -.35, -4, 1.9], [-3.4, 4.7, 4, 1.5], [5.4, -.3, 9, 2.7]]) { const d: V3 = [Math.cos(a), .06, Math.sin(a)]; o.tube([0, .1, .2, .9, .96, 1].map(t => v3.mad([x, y, z], d, t * 2.3) as V3), t => t < .08 ? .16 : .26 - .10 * t + (t > .93 ? .05 : 0), 10, () => [.07, .08, .07], { uvs: [.1, .4] }) }
  return o
}
/** Points on the wreck where life has settled: position, normal. */
export function wreckPerches(g: { position: ArrayLike<number>; normal: ArrayLike<number> }, n: number, seed = 3) { const r = rng(seed), out: [V3, V3][] = [], m = g.position.length / 3; for (let i = 0; i < n * 8 && out.length < n; i++) { const k = Math.floor(r() * m) * 3, N: V3 = [g.normal[k], g.normal[k + 1], g.normal[k + 2]]; if (N[1] < .15 && r() < .75) continue; out.push([[g.position[k], g.position[k + 1], g.position[k + 2]], N]) } return out }
void f3; void TAU
