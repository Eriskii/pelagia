import type { BufferGeometry } from 'three'
import { Prop, curve, f3, lerp, n3, rng, sat, sdf, smooth, surfaceNets, TAU, v3, type RNG, type V3 } from './meshing'

const W1: V3 = [1, 1, 1], g = (k: number): V3 => [k, k, k], mixc = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const hex = (h: number): V3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(x => Math.pow(x, 2.2)) as V3
const dirIn = (r: RNG, d: V3, spread: number): V3 => { const a = r() * TAU, k = spread * Math.sqrt(r()), up: V3 = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x = v3.norm(v3.cross(up, d)), y = v3.cross(d, x); return v3.norm(v3.add(v3.mul(d, Math.cos(k)), v3.add(v3.mul(x, Math.sin(k) * Math.cos(a)), v3.mul(y, Math.sin(k) * Math.sin(a))))) }
const bend = (a: V3, d: V3, len: number, n: number, up: number, wob: number, r: RNG) => { const p: V3[] = [a]; let q = a, e = d; const s = len / n; for (let i = 0; i < n; i++) { e = v3.norm([e[0] + (r() - .5) * wob, e[1] + up / n + (r() - .5) * wob, e[2] + (r() - .5) * wob]); q = v3.mad(q, e, s); p.push(q) } return p }

/** Acropora: antlers that fork and reach for light, tips almost white with new growth. */
function staghorn(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), seg = q > .7 ? 6 : q > .3 ? 4 : 3, st = q > .7 ? 4 : 2
  const grow = (a: V3, d: V3, len: number, rad: number, lvl: number, h0: number) => {
    const p = bend(a, d, len, st, .28, .22, r), r1 = rad * .70, tipL = lvl === 0
    o.tube(p, t => lerp(rad, r1, t) * (tipL && t > .8 ? 1 - (t - .8) * 2.2 : 1), seg, t => mixc(g(.62 + .3 * r()), [1.9, 1.85, 1.75], tipL ? Math.pow(t, 2.2) : 0), { ao: t => sat(.30 + (h0 + t * .2) * 1.6), cap: tipL, uvs: [1, 3] })
    if (lvl > 0) { const n = lvl > 1 ? 3 : r() < .6 ? 3 : 2; for (let i = 0; i < n; i++) { if (q < .3 && i > 1) continue; const e = p[p.length - 1 - (i === 2 ? 1 : 0)]; grow(e, dirIn(r, v3.norm(v3.sub(p[p.length - 1], p[0])), .85), len * r.range(.62, .95), r1 * .96, lvl - 1, h0 + len) } }
  }
  const n = q < .3 ? 7 : 12; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * .5, k = r.range(.15, 1.05); grow([Math.cos(a) * .10, -.04, Math.sin(a) * .10], v3.norm([Math.cos(a) * k, r.range(.45, 1), Math.sin(a) * k]), r.range(.17, .27), (q < .3 ? .034 : .026), q < .3 ? 1 : 2, 0) }
  return o
}
/** Table coral: a wide plate on a short stalk, its top a lawn of tiny branchlets. */
function table(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), n = q > .7 ? 44 : q > .3 ? 24 : 14, ph = [r() * 9, r() * 9, r() * 9]
  const R = (a: number) => .82 + .10 * Math.sin(a * 3 + ph[0]) + .07 * Math.sin(a * 5 + ph[1]) + .04 * Math.sin(a * 11 + ph[2]), H = (k: number, a: number) => .34 + .11 * k * k + .02 * Math.sin(a * 4 + ph[1]) * k
  const pt = (k: number, a: number, dy: number): V3 => [Math.cos(a) * k * R(a), H(k, a) + dy, Math.sin(a) * k * R(a)]
  o.sheet(q > .7 ? 9 : 5, n, (u, v) => pt(Math.max(u, .001), v * TAU, 0), u => mixc(g(q > .7 ? .30 : q > .3 ? .48 : .95), g(1.4), Math.pow(u, 28)), { ao: u => (q > .3 ? .40 : .75) + .25 * u, flip: true, uv: (u, v) => [Math.cos(v * TAU) * u * 3, Math.sin(v * TAU) * u * 3] })
  o.sheet(q > .7 ? 9 : 5, n, (u, v) => { const k = Math.max(u, .001); return pt(k, v * TAU, k > .97 ? 0 : -.035 - .16 * Math.pow(1 - k, 2) * (k < .3 ? 1 : 1)) }, u => g(lerp(.35, 1.0, Math.pow(u, 4))), { ao: u => .16 + .5 * u })
  o.tube([[0, -.1, 0], [.01, .1, .01], [0, .30, 0]], t => .17 - .07 * Math.sin(t * Math.PI) + t * .10, q > .7 ? 12 : 6, () => g(.45), { ao: t => .55 - .4 * t, cap: false })
  if (q > .3) { const m = q > .7 ? 1350 : 210; for (let i = 0; i < m; i++) { const k = Math.sqrt((i + r()) / m) * .98, a = i * 2.39996 + r() * .3, b = pt(k, a, -.005), l = r.range(.030, .058) * (1 - .3 * k), lean = .35 * k + r() * .25, rad = q > .7 ? .0155 : .025; o.tube([b, [b[0] + Math.cos(a) * l * lean, b[1] + l, b[2] + Math.sin(a) * l * lean]], t => rad * (1 - .45 * t), 3, t => mixc(g(q > .7 ? 1 : 1.3), [1.75, 1.7, 1.6], t * t), { ao: t => .68 + .32 * t, cap: true }) } }
  return o
}
/** Boulder corals: domes and lobes. */
function brain(seed: number, q: number) {
  const o = new Prop(), n = q > .7 ? 26 : q > .3 ? 14 : 8, s = seed * 3.1
  o.sheet(n, n * 2, (u, v) => { const th = u * 1.95 + .002, a = v * TAU, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], k = .5 * (1 + .22 * f3(d[0] * 1.3 + s, d[1] * 1.3, d[2] * 1.3, 3)) * (th > 1.5 ? 1 - (th - 1.5) * .5 : 1); return [d[0] * k, d[1] * k * .82 + .06, d[2] * k] }, () => W1, { flip: true, ao: u => .28 + .72 * smooth(1, .5, u) })
  return o
}
function massive(seed: number, q: number) {
  const r = rng(seed), b: [number, number, number, number][] = [[0, .12, 0, .32]]; for (let i = 0; i < 18; i++) { const a = i * 2.39996 + r(), k = r.range(.08, .42), y = r.range(-.02, .40); b.push([Math.cos(a) * k, y, Math.sin(a) * k, r.range(.11, .21) * (1 - y * .4)]) }
  return surfaceNets((x, y, z) => { let d = 9; for (const c of b) d = sdf.smin(d, Math.hypot(x - c[0], y - c[1], z - c[2]) - c[3], .055); return d + .012 * n3(x * 9, y * 9, z * 9) }, [-.72, -.25, -.72], [.72, .72, .72], q > .7 ? 40 : q > .3 ? 20 : 11, (p, n) => g(.82 + .22 * n[1]), .12)
}
/** Cauliflower / finger coral: blunt knobs crowding into a dome. */
function finger(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .7 ? 92 : q > .3 ? 46 : 22, seg = q > .7 ? 7 : 4
  for (let i = 0; i < m; i++) { const k = (i + .5) / m, th = Math.acos(1 - k * .96), a = i * 2.39996 + r() * .3, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th) * .9 + .1, Math.sin(th) * Math.sin(a)], l = .30 * r.range(.82, 1.12), rr = (q > .7 ? .030 : q > .3 ? .042 : .062) * r.range(.85, 1.2)
    const p = bend([d[0] * .10, d[1] * .08, d[2] * .10], d, l, q > .7 ? 5 : 2, .12, .16, r); o.tube(p, t => rr * (.62 + .55 * t - .30 * Math.pow(t, 6)), seg, t => mixc(g(.45), [1.45, 1.4, 1.35], t * t), { ao: t => .12 + .88 * t * t, lump: (t, b) => .10 * Math.sin(b * 3 + t * 9 + i) }) }
  return o
}
/** Montipora / lettuce coral: stacked, ruffled cups. */
function plates(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 6 : 3, nv = q > .7 ? 46 : q > .3 ? 22 : 12, nu = q > .7 ? 9 : 4
  for (let i = 0; i < m; i++) { const a0 = i / m * TAU + r() * .8, span = r.range(2.4, 4.2), h = .05 + .075 * i + r() * .03, R0 = r.range(.36, .60) * (1 - i * .06), tl = r.range(.18, .5), f = r.int(5, 8), ph = r() * 9
    const S = (u: number, v: number): V3 => { const a = a0 + (v - .5) * span, k = u * R0 * (.86 + .14 * Math.sin(v * Math.PI)) * Math.pow(Math.sin(Math.min(Math.max(v, .02), .98) * Math.PI), .22), ruf = .045 * u * u * Math.sin(v * f * 2.6 + ph) + .015 * u * Math.sin(v * f * 7 + ph); return [Math.cos(a) * k, h + tl * u * u * .55 + ruf + .05 * u, Math.sin(a) * k] }
    o.sheet(nu, nv, S, u => mixc(g(.60), [1.55, 1.5, 1.42], smooth(.86, 1, u)), { flip: true, both: .006, ao: u => .22 + .78 * u, uv: (u, v) => [u * 2, v * 6] }) }
  return o
}
/** Sea fan: a flat net held across the current. */
function fan(_s: number, q: number) {
  const o = new Prop(), n = q > .7 ? 10 : 4
  o.sheet(n, n, (u, v) => { const x = v - .5, y = u; return [x * 1.0, y * .98 - .02, .10 * x * x * 4 * u + .05 * Math.sin(y * 3)] }, () => W1, { both: .0015, uv: (u, v) => [v, u], sway: u => .22 * u * u, ao: u => .55 + .45 * u })
  return o
}
/** Tube sponges: chimneys with dark, hollow throats. */
function tubes(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 7 : 4, seg = q > .7 ? 16 : q > .3 ? 8 : 5, nu = q > .7 ? 18 : 8
  for (let i = 0; i < m; i++) { const a = i / m * TAU + r(), d = i ? r.range(.09, .20) : 0, h = r.range(.34, .82) * (i ? 1 : 1.15), w = r.range(.050, .072), lx = Math.cos(a) * r.range(.03, .16), lz = Math.sin(a) * r.range(.03, .16), sd = r() * 50
    o.sheet(nu, seg, (u, v) => { const b = v * TAU, out = u < .72, t = out ? u / .72 : 1 - (u - .72) / .28 * .5, y = h * t, k = w * (out ? .72 + .36 * smooth(0, .8, t) + .10 * Math.sin(t * 9 + sd) : u < .76 ? .92 : .70) * (1 + .05 * Math.sin(b * 5 + t * 8 + sd)); return [Math.cos(a) * d + lx * t * t + Math.cos(b) * k, y - .03, Math.sin(a) * d + lz * t * t + Math.sin(b) * k] }, u => u > .74 ? g(.28) : g(.8 + .35 * smooth(.5, .72, u)), { ao: u => u > .74 ? lerp(.5, .04, (u - .74) / .26) : .3 + .7 * smooth(0, .3, u), uv: (u, v) => [v * 2, u * 5], sway: u => u < .72 ? .03 * u : .03 }) }
  return o
}
function barrel(seed: number, q: number) {
  const o = new Prop(), s = seed * 1.7, R = curve([[0, .26], [.25, .40], [.55, .44], [.85, .36], [1, .33]])
  o.sheet(q > .7 ? 26 : 12, q > .7 ? 54 : q > .3 ? 26 : 12, (u, v) => { const a = v * TAU, out = u < .7, t = out ? u / .7 : 1 - (u - .7) / .3 * .7, rid = 1 + (out ? .055 : .02) * Math.sin(a * 17 + 2 * Math.sin(t * 5 + s)) + .05 * n3(Math.cos(a) * 1.5 + s, t * 3, Math.sin(a) * 1.5), k = R(t) * (out ? 1 : .76 - .12 * (1 - t)) * rid; return [Math.cos(a) * k, t * .95 - .04, Math.sin(a) * k] }, u => u > .72 ? g(.35) : g(.75 + .3 * u), { ao: u => u > .72 ? lerp(.55, .05, (u - .72) / .28) : .3 + .7 * smooth(0, .3, u), uv: (u, v) => [v * 6, u * 4] })
  return o
}
/** Azure vase: a thin-walled cone, its outside folded into a maze of ridges. */
function vase(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 2 + (seed & 1) : 1, nv = q > .7 ? 88 : q > .3 ? 34 : 14, nu = q > .7 ? 34 : q > .3 ? 16 : 7
  for (let i = 0; i < m; i++) { const a0 = r() * TAU, H = i ? r.range(.42, .62) : .85, lx = Math.cos(a0) * (i ? .30 : .06), lz = Math.sin(a0) * (i ? .30 : .06), W = i ? .17 : .27, sd = r() * 40
    o.sheet(nu, nv, (u, v) => { const a = v * TAU, out = u < .66, t = out ? u / .66 : 1 - (u - .66) / .34 * .86, R = lerp(.26, 1, Math.pow(t, .75)) * W * (1 + .05 * Math.sin(a * 3 + sd)), w = n3(Math.cos(a) * 1.6 + sd, t * 2.4, Math.sin(a) * 1.6) * 2.4, rid = out ? .020 * Math.pow(.5 + .5 * Math.cos(a * 13 + w * 2.6 + Math.sin(t * 21 + sd) * .9), .7) + .012 * Math.sin(t * 34 + w * 5 + a * 4) : -.022, k = R + rid * (W / .27) * smooth(0, .15, t), y = t * H - .04; return [Math.cos(a) * k + lx * (.35 + .65 * t), y + .02 * Math.sin(a * 3 + sd) * t, Math.sin(a) * k + lz * (.35 + .65 * t)] },
      (u, v) => { const a = v * TAU, t = u / .66, w = n3(Math.cos(a) * 1.6 + sd, t * 2.4, Math.sin(a) * 1.6) * 2.4, k = Math.pow(.5 + .5 * Math.cos(a * 13 + w * 2.6 + Math.sin(t * 21 + sd) * .9), .7); return u > .68 ? mixc(g(.75), g(.3), (u - .68) / .32) : mixc(g(.50), [1.25, 1.2, 1.35], k) }, { ao: (u, v) => { const a = v * TAU, t = u / .66, w = n3(Math.cos(a) * 1.6 + sd, t * 2.4, Math.sin(a) * 1.6) * 2.4; return u > .66 ? lerp(.8, .06, (u - .66) / .34) : (.35 + .65 * smooth(0, .3, t)) * (.55 + .45 * Math.pow(.5 + .5 * Math.cos(a * 13 + w * 2.6 + Math.sin(t * 21 + sd) * .9), .7)) }, uv: (u, v) => [v * 5, u * 4], sway: u => .02 * u }) }
  return o
}
/** Rope sponge: knuckled fingers that fork and lean together. */
function rope(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), seg = q > .7 ? 10 : q > .3 ? 6 : 4, st = q > .7 ? 16 : q > .3 ? 8 : 4
  const grow = (a: V3, d: V3, l: number, w: number, k: number) => { const p = bend(a, d, l, st, .35, .34, r), sd = r() * 60; o.tube(p, t => w * (1 - .22 * t) * (1 + .13 * Math.sin(t * 15 + sd) + .06 * Math.sin(t * 37 + sd)) * (t > .94 ? .72 : 1), seg, t => g(.72 + .4 * t + .1 * Math.sin(t * 30 + sd)), { ao: t => .35 + .65 * smooth(0, .4, t + k * .3), sway: t => .05 * t * t, lump: (t, b) => .09 * Math.sin(b * 3 + t * 22 + sd) + .07 * Math.sin(b * 2 - t * 40), uvs: [1, l * 7] }); if (k < 1 && q > .3) for (let i = 0; i < 2; i++) if (r() < .75) { const j = Math.floor(st * r.range(.3, .7)); grow(p[j], dirIn(r, v3.norm(v3.sub(p[j + 1], p[j])), .8), l * r.range(.4, .7), w * .85, k + 1) } }
  const n = q > .3 ? 6 : 4; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), k = r.range(.1, .75); grow([Math.cos(a) * .07, -.05, Math.sin(a) * .07], v3.norm([Math.cos(a) * k, 1, Math.sin(a) * k]), r.range(.45, 1), r.range(.032, .046), 0) }
  return o
}
/** Elephant ear: great leathery lobes, pitted with vents. */
function ear(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 4 : 2, nu = q > .7 ? 18 : q > .3 ? 9 : 5, nv = q > .7 ? 34 : q > .3 ? 16 : 8
  for (let i = 0; i < m; i++) { const a0 = i / m * TAU + r() * .9, span = r.range(1.5, 2.5), L = r.range(.45, .85) * (i ? .8 : 1.1), tilt = r.range(.55, 1.15), sd = r() * 50, ca = Math.cos(a0), sa = Math.sin(a0)
    const S = (u: number, v: number): V3 => { const b = (v - .5) * span, e = Math.pow(Math.sin(Math.min(Math.max(v, .015), .985) * Math.PI), .42), k = u * L * e * (1 + .12 * Math.sin(v * 9 + sd) + .06 * Math.sin(v * 23 + sd)), x = Math.sin(b) * k, up = Math.cos(b) * k, w = .07 * u * u * Math.sin(v * 8 + sd) + .03 * u * Math.sin(v * 19 + sd * 2) + .10 * u * u, out = .05 + up * Math.cos(tilt) + w; return [ca * out - sa * x, -.04 + up * Math.sin(tilt) + .02 * Math.sin(v * 12 + sd) * u, sa * out + ca * x] }
    o.sheet(nu, nv, S, (u, v) => { const h = Math.max(0, Math.sin(u * 23 + sd) * Math.sin(v * 31 + u * 9 + sd)); return mixc(mixc(g(.72), g(1.12), u), g(.30), smooth(.72, .92, h) * (u > .15 ? 1 : 0)) }, { flip: true, both: q > .3 ? .020 : .012, ao: u => .30 + .70 * smooth(0, .6, u), uv: (u, v) => [u * 3, v * 5], sway: u => .035 * u * u }) }
  return o
}
/** Cushion sponge: a low mound with little volcanoes to breathe through. */
function mound(seed: number, q: number) {
  const r = rng(seed), s = r() * 70, b: [number, number, number, number][] = [...Array(7)].map((_, i) => { const a = i * 2.39996 + r(), k = i ? r.range(.12, .38) : 0; return [Math.cos(a) * k, r.range(-.05, .07), Math.sin(a) * k, r.range(.15, .27)] }), v = [...Array(9)].map((_, i) => { const a = i * 2.39996 + r() * 2, k = Math.sqrt((i + .4) / 9) * .42; return [Math.cos(a) * k, Math.sin(a) * k, r.range(.045, .075)] as const })
  const body = (x: number, y: number, z: number) => { let d = 9; for (const c of b) d = sdf.smin(d, Math.hypot(x - c[0], (y - c[1]) * 1.35, z - c[2]) - c[3], .11); return d + .03 * n3(x * 5 + s, y * 5, z * 5) }
  const top = v.map(c => { let y = .5; while (y > -.1 && body(c[0], y, c[1]) > 0) y -= .01; return y })
  return surfaceNets((x, y, z) => { let d = body(x, y, z); v.forEach((c, i) => { const R = Math.hypot(x - c[0], z - c[1]), h = y - top[i]; d = sdf.smin(d, Math.max(R - c[2] * lerp(1.15, .72, sat(h / .10)), Math.abs(h) - .075), .045); d = Math.max(d, -Math.max(R - c[2] * .42, -.10 - h)) }); return d }, [-.68, -.2, -.68], [.68, .5, .68], q > .7 ? 58 : q > .3 ? 26 : 12, (p, n) => { let k = 1; v.forEach((c, i) => { if (Math.hypot(p[0] - c[0], p[2] - c[1]) < c[2] * .5 && p[1] < top[i] + .075) k = .32 }); return g((.82 + .3 * n[1]) * k) }, .09)
}
/** Venus' flower basket: a woven tube of glass, anchored in the mud by a tuft of hair. */
function basket(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 3 : 2
  for (let i = 0; i < m; i++) { const a0 = i * 2.4 + r(), H = r.range(.6, 1) * (i ? .8 : 1.1), W = H * r.range(.13, .17), px = i ? Math.cos(a0) * .26 : 0, pz = i ? Math.sin(a0) * .26 : 0, lx = (r() - .5) * .4, lz = (r() - .5) * .4, nv = q > .7 ? 26 : q > .3 ? 14 : 8, nu = q > .7 ? 20 : q > .3 ? 9 : 5, sd = r() * 9
    const S = (u: number, v: number): V3 => { const a = v * TAU, k = W * (.42 + .62 * smooth(0, .55, u) - .12 * smooth(.8, 1, u)) * (1 + .035 * Math.sin(a * 5 + u * 26 + sd)); return [px + lx * u * u + Math.cos(a) * k, u * H, pz + lz * u * u + Math.sin(a) * k] }
    o.sheet(nu, nv, S, u => g(.85 + .5 * u), { flip: false, both: .003, uv: (u, v) => [v * 1.5, u * H * 2.6], ao: u => .5 + .5 * u, sway: u => .03 * u, glow: u => .10 + .14 * u })
    if (q > .3) { for (let k = 0; k < (q > .7 ? 46 : 14); k++) { const b = r() * TAU, l = r.range(.05, .13); o.tube([[px + Math.cos(b) * W * .35, .04, pz + Math.sin(b) * W * .35], [px + Math.cos(b) * (W * .5 + l * .6), -.05, pz + Math.sin(b) * (W * .5 + l * .6)]], () => .0022, 3, () => g(1.2), { cap: false, uvs: [0, 0] }) }
      const T = S(1, 0), c: V3 = [px + lx, H, pz + lz], R = Math.hypot(T[0] - c[0], T[2] - c[2]); o.sheet(5, nv, (u, v) => { const a = v * TAU, k = R * (1 - .92 * u); return [c[0] + Math.cos(a) * k, H + .05 * H * Math.sin(u * 1.5), c[2] + Math.sin(a) * k] }, () => g(1.3), { flip: true, both: .002, uv: (u, v) => [Math.cos(v * TAU) * (1 - u) * .5, Math.sin(v * TAU) * (1 - u) * .5], glow: () => .22, sway: () => .03 }) } }
  return o
}
/** Bubble-tip anemone: hundreds of soft fingers. */
function anemone(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .7 ? 210 : q > .3 ? 90 : 40, seg = q > .7 ? 6 : 3, st = q > .7 ? 6 : 3
  o.sheet(5, 14, (u, v) => { const a = v * TAU, k = .06 + .22 * u; return [Math.cos(a) * k, .02 + .06 * u - .03 * Math.sin(u * 3), Math.sin(a) * k] }, () => g(.7), { flip: true, ao: () => .35 })
  o.tube([[0, -.12, 0], [0, .06, 0]], t => .17 + .08 * t, 12, () => [1.1, .75, .72], { cap: false, ao: t => .8 - .3 * t })
  for (let i = 0; i < m; i++) { const k = Math.sqrt((i + .5) / m), a = i * 2.39996, b: V3 = [Math.cos(a) * k * .27, .03 + .03 * k, Math.sin(a) * k * .27], d = v3.norm([Math.cos(a) * k * 1.15 + (r() - .5) * .4, 1 - .45 * k, Math.sin(a) * k * 1.15 + (r() - .5) * .4]), l = r.range(.15, .23), rr = (q > .7 ? .0085 : q > .3 ? .013 : .021) * r.range(.9, 1.2)
    o.tube(bend(b, d, l, st, -.15 * k + .1, .28, r), t => rr * (t > .72 ? 1.0 + .75 * Math.sin((t - .72) / .28 * 2.6) : 1.1 - .2 * t), seg, t => mixc(mixc(g(.55), g(1.1), t), [1.6, 1.1, 1.35], smooth(.74, .95, t)), { ao: t => .18 + .82 * t, sway: t => .13 * t * t, glow: t => .10 * smooth(.6, 1, t) }) }
  return o
}
/** Dendronephthya: watery stalks tipped with tufts of coloured polyps. */
function soft(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), seg = q > .7 ? 7 : 4
  const tuft = (c: V3, d: V3, k: number, s: number) => { const n = q > .7 ? 14 : q > .3 ? 6 : 3; for (let i = 0; i < n; i++) { const e = dirIn(r, d, 1.5), l = k * r.range(.7, 1.1); o.tube([c, v3.mad(c, e, l)], t => k * (q > .7 ? .13 : .26) * (.6 + .9 * t), q > .7 ? 5 : 3, t => g(.5 + t * .9), { ao: t => .4 + .6 * t, sway: () => s, glow: t => .06 * t }) } }
  const grow = (a: V3, d: V3, l: number, rad: number, lvl: number, h: number) => { const p = bend(a, d, l, 3, .2, .25, r); o.tube(p, t => rad * lerp(1, .72, t), seg, () => [1.35, 1.25, 1.25], { ao: t => .4 + .3 * (h + t * l), sway: t => .20 * (h + t * l) * (h + t * l) * 1.6, cap: false }); const e = p[3], s = .32 * (h + l) * (h + l); if (lvl) for (let i = 0; i < (q > .3 ? 4 : 3); i++) grow(p[i % 2 ? 3 : 2], dirIn(r, d, 1.15), l * r.range(.55, .8), rad * .66, lvl - 1, h + l); else tuft(e, d, .062, s) }
  for (let i = 0; i < 3; i++) grow([(r() - .5) * .08, -.05, (r() - .5) * .08], dirIn(r, [0, 1, 0], .5), .24, .052, q > .3 ? 2 : 1, 0)
  return o
}
/** Toadstool leather coral. */
function leather(seed: number, q: number) {
  const o = new Prop(), s = seed * 2.3, n = q > .7 ? 60 : q > .3 ? 26 : 12
  o.sheet(q > .7 ? 22 : 9, n, (u, v) => { const a = v * TAU, t = u, st = t < .3, k = st ? .16 - .05 * Math.sin(t / .3 * 2.2) : lerp(.13, .52, smooth(.3, .62, t)) * (t > .62 ? 1 - .92 * (t - .62) / .38 : 1), y = st ? t / .3 * .34 - .04 : t < .62 ? .30 + .10 * smooth(.3, .62, t) : .40 + .07 * Math.sin((t - .62) / .38 * 1.57) * -1 + .06, ru = t > .34 ? .055 * smooth(.34, .6, t) * (1 - smooth(.7, .95, t)) * Math.sin(a * 5 + s + Math.sin(a * 2 + s) * 1.6) : 0; return [Math.cos(a) * k, y + ru, Math.sin(a) * k] }, u => u > .6 ? g(1.15) : g(.7), { ao: u => u < .6 ? .55 - .25 * smooth(.3, .55, u) : 1, uv: (u, v) => [v * 9, u * 7], sway: u => .05 * smooth(.2, .7, u) })
  if (q > .7) { const r = rng(seed); for (let i = 0; i < 260; i++) { const k = Math.sqrt((i + .5) / 260) * .47, a = i * 2.39996, y = .405 + .055 * smooth(.35, .52, k) * Math.sin(a * 5 + s + Math.sin(a * 2 + s) * 1.6) * (k > .3 ? 1 : 0) + .02; o.tube([[Math.cos(a) * k, y, Math.sin(a) * k], [Math.cos(a) * k * 1.02 + (r() - .5) * .02, y + r.range(.018, .034), Math.sin(a) * k * 1.02 + (r() - .5) * .02]], t => .0028 + .0045 * smooth(.6, 1, t), 4, t => g(.8 + .9 * t), { sway: t => .05 + .02 * t }) } }
  return o
}
/** Tridacna: fluted shell, electric mantle. The pearl sits inside. */
function clam(seed: number, q: number, open = .42) {
  const o = new Prop(), nv = q > .7 ? 64 : 28, nu = q > .7 ? 14 : 7
  const edge = (v: number) => .5 + .5 * Math.cos(v * TAU * 2.5 * 2)    // five folds
  for (const s of [1, -1]) {
    const S = (u: number, v: number, off = 0): V3 => { const a = (v - .5) * Math.PI * 1.02, L = .52, prof = Math.pow(Math.max(Math.cos(a), 0), .72), fl = (edge(v) - .5) * u * u, x = Math.sin(a) * L * (.35 + .65 * u) * 1.0, up = u * .40 * prof * (1 + .12 * fl) + .02, th = lerp(1.25, open, u) * (1), bow = Math.sin(u * Math.PI * .52) * .20; return [x * Math.pow(u, .35), -.02 + up * Math.cos(th * .55) + fl * .035, s * (bow * (1 + .28 * fl) * prof + .012 + up * Math.sin(open) * .75 * u + off)] }
    o.sheet(nu, nv, (u, v) => S(u, v), (u, v) => mixc([.62, .58, .50], [.92, .88, .80], u * .7 + .3 * edge(v)), { flip: s < 0, both: .008, ao: u => .3 + .7 * u, uv: (u, v) => [v * 3, u * 2] })
    o.sheet(q > .7 ? 8 : 4, nv, (u, v) => { const e = S(.93, v), a = (v - .5) * Math.PI; return [e[0] * (1 - .10 * u), e[1] + .018 * Math.sin(u * 3) - .035 * u * u + .010 * Math.sin(v * 60) * (1 - u), e[2] * (1.06 - .86 * u) + 0 * a] }, (u, v) => { const sp = .5 + .5 * Math.sin(v * 90 + u * 14) * Math.sin(u * 22 + v * 31), rim = smooth(.25, 0, u); return mixc(mixc([.02, .16, .55], [.03, .75, .72], sp), [.45, .95, .9], rim * .6) }, { flip: s > 0, ao: () => 1, glow: (u, v) => .22 + .25 * Math.max(0, Math.sin(v * 90 + u * 14) * Math.sin(u * 22 + v * 31)), sway: () => .008 })
  }
  void seed; return o
}
/** Ledge slabs: beds of old reef that broke off and came to rest in a stack. */
function slab(seed: number, q: number) {
  const r = rng(seed), s = r() * 90, L = [...Array(4)].map((_, i) => ({ y: -.10 + i * .115 + r() * .02, h: r.range(.045, .062), x: (r() - .5) * .34, z: (r() - .5) * .34, w: r.range(.44, .70) * (1 - i * .10), d: r.range(.34, .52) * (1 - i * .09), a: r() * 3, tx: (r() - .5) * .22, tz: (r() - .5) * .22 }))
  return surfaceNets((x, y, z) => { let d = 9; for (const l of L) { const u = x - l.x, w = z - l.z, c = Math.cos(l.a), e = Math.sin(l.a), px = c * u + e * w, pz = -e * u + c * w, py = y - l.y - px * l.tx - pz * l.tz, k = 1 + .30 * n3(px * 2.3 + s, l.y * 9, pz * 2.3); const qx = Math.abs(px) - l.w * k, qy = Math.abs(py) - l.h, qz = Math.abs(pz) - l.d * k; d = sdf.smin(d, Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - .022, .018) } return d + .045 * f3(x * 3 + s, y * 5, z * 3, 4) + .012 * n3(x * 15, y * 15 + s, z * 15) }, [-1, -.3, -1], [1, .5, 1], q > .7 ? 60 : q > .3 ? 30 : 15, () => W1, .10)
}
/** Weathered boulder: rounded, pitted, undercut where the sand scours it. */
function boulder(seed: number, q: number) {
  const r = rng(seed), s = r() * 90, b = [...Array(4)].map((_, i) => ({ x: i ? r.gauss() * .22 : 0, y: i ? r.gauss() * .10 + .08 : .06, z: i ? r.gauss() * .22 : 0, k: i ? r.range(.2, .36) : .42 })), cut = [...Array(4)].map(() => [v3.norm([r.gauss(), Math.abs(r.gauss()) * .7, r.gauss()]), r.range(.36, .52)] as [V3, number])
  return surfaceNets((x, y, z) => { let d = 9; for (const c of b) d = sdf.smin(d, Math.hypot(x - c.x, (y - c.y) * 1.2, z - c.z) - c.k, .16); for (const [n, k] of cut) d = -sdf.smin(-d, -(x * n[0] + y * n[1] + z * n[2] - k), .06); d += .15 * f3(x * 2.6 + s, y * 2.6, z * 2.6, 5) + .016 * n3(x * 16, y * 16 + s, z * 16); const p = n3(x * 6.5 + s, y * 6.5, z * 6.5); return d + .10 * smooth(.24, .5, p) }, [-.72, -.45, -.72], [.72, .68, .72], q > .7 ? 46 : q > .3 ? 22 : 11, () => W1, .10)
}
/** Broken limestone. */
function rock(seed: number, q: number, flat = 1) {
  const r = rng(seed), s = r() * 90, cuts: [V3, number][] = [...Array(7)].map(() => [v3.norm([r.gauss(), r.gauss() * .8 + .2, r.gauss()]), r.range(.36, .52)])
  return surfaceNets((x, y, z) => { let d = Math.hypot(x, y * flat, z) - .52; for (const [n, k] of cuts) d = -sdf.smin(-d, -(x * n[0] + y * flat * n[1] + z * n[2] - k), .05); return d + .10 * f3(x * 2.1 + s, y * 2.1, z * 2.1, 4) + .03 * n3(x * 9 + s, y * 9, z * 9) }, [-.68, -.42, -.68], [.68, .66 / Math.max(flat, .7), .68], q > .7 ? 34 : q > .3 ? 17 : 9, () => W1, .12)
}
/** Bommie: a tower of old reef, undercut at the foot, that a whole garden grows on. */
export function bommie(seed: number, q: number, tall = 1) {
  const r = rng(seed), s = r() * 90, lobes = [...Array(9)].map((_, i) => ({ a: r() * TAU, d: i ? r.range(.22, .55) : 0, y: r.range(.1, .75) * tall, k: r.range(.24, .44) }))
  return surfaceNets((x, y, z) => { let d = 9; for (const l of lobes) d = sdf.smin(d, Math.hypot(x - Math.cos(l.a) * l.d, (y - l.y) * .9, z - Math.sin(l.a) * l.d) - l.k, .14); const st = Math.max(Math.hypot(x, z) - .44, y - .5 * tall, -y - .5); d = sdf.smin(d, st, .16); const t = y * 7 + f3(x * 2 + s, y, z * 2, 2) * 2; return d + .13 * f3(x * 2.4 + s, y * 2.4, z * 2.4, 5) + .022 * Math.sin(t) + .018 * n3(x * 14, y * 14 + s, z * 14) }, [-1.1, -.5, -1.1], [1.1, 1.0 * tall + .42, 1.1], q > .7 ? 58 : q > .3 ? 28 : 15, () => W1, .16)
}
/** Swim-through: a limestone arch. Local units are metres. */
export function arch(seed: number, q: number, w = 13, h = 11, th = 3.2) {
  const s = seed * 7.7
  return surfaceNets((x, y, z) => { const a = Math.atan2(y, x), R = Math.hypot(x / w, y / h), rr = th * (.9 + .35 * Math.sin(a * 2 + s) + .25 * n3(a * 2 + s, 1, 0)), ring = Math.hypot((R - 1) * Math.min(w, h), z * (.8 + .15 * Math.sin(a * 3))) - rr, foot = Math.max(Math.hypot(Math.abs(x) - w, z * .8) - th * 1.5, Math.abs(y + 2) - 5); return sdf.smin(ring, foot, 2.2) + 2.2 * f3(x * .13 + s, y * .13, z * .13, 5) + .22 * n3(x * .8, y * .8, z * .8 + s) + .16 * Math.sin(y * 1.5 + n3(x * .2, y * .2, z * .2) * 3) }, [-w - th * 2.4, -6, -th * 2.6], [w + th * 2.4, h + th * 2.4, th * 2.6], q > .7 ? 74 : q > .3 ? 40 : 22, () => W1, 1.3)
}
function urchin(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .7 ? 130 : 48
  o.sheet(6, 10, (u, v) => { const th = u * 2.7 + .01; return [Math.sin(th) * Math.cos(v * TAU) * .22, Math.cos(th) * .17 + .15, Math.sin(th) * Math.sin(v * TAU) * .22] }, () => g(.5), { flip: true })
  for (let i = 0; i < m; i++) { const y = 1 - (i + .5) / m * 1.45, a = i * 2.39996, k = Math.sqrt(1 - y * y), d = dirIn(r, [k * Math.cos(a), y, k * Math.sin(a)], .15), b: V3 = [d[0] * .2, d[1] * .16 + .15, d[2] * .2]; o.tube([b, v3.mad(b, d, r.range(.45, .85))], t => .012 * (1.05 - t), 3, t => g(.6 + .8 * t), { sway: t => .025 * t, cap: false }) }
  return o
}
function star(seed: number, q: number) {
  const o = new Prop(), n = q > .7 ? 80 : 30
  o.sheet(7, n, (u, v) => { const a = v * TAU, k = Math.pow(Math.abs(Math.cos(a * 2.5)), 1.7), R = (.13 + .37 * k) * u, h = .085 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - .55 * u * k) + .012; return [Math.cos(a) * R, h + .02 * Math.sin(a * 2 + seed) * u, Math.sin(a) * R] }, (u, v) => g(.8 + .5 * (Math.sin(u * 22) * Math.sin(v * 90) > .5 ? 1 : 0)), { flip: true, uv: (u, v) => [u * 2, v * 8] })
  return o
}
/** Whip gorgonian and feathery plumes. */
function whip(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), m = q > .3 ? 11 : 5
  for (let i = 0; i < m; i++) { const a = r() * TAU, l = r.range(.6, 1.35); const p = bend([Math.cos(a) * .05, -.05, Math.sin(a) * .05], v3.norm([Math.cos(a) * .45, 1, Math.sin(a) * .45]), l, q > .7 ? 12 : 5, .5, .2, r); o.tube(p, t => (q > .7 ? .0105 : .016) * (1.1 - .4 * t), q > .7 ? 6 : 3, t => g(.7 + .5 * t), { sway: t => .36 * t * t, ao: t => .5 + .5 * t, glow: () => .03, uvs: [1, 14] }) }
  return o
}
function plume(seed: number, q: number, glow = 0) {
  const r = rng(seed), o = new Prop(), m = q > .7 ? 5 : 3
  for (let i = 0; i < m; i++) { const a = i / m * TAU + r(), l = r.range(.65, 1.1), N2 = q > .7 ? 30 : q > .3 ? 14 : 8, p = bend([Math.cos(a) * .05, -.05, Math.sin(a) * .05], v3.norm([Math.cos(a) * .4, 1, Math.sin(a) * .4]), l, N2, .25, .06, r); o.tube(p, t => .012 * (1.1 - .8 * t), 4, () => g(.7), { sway: t => .28 * t * t })
    for (let j = 3; j < p.length; j++) { const t = j / N2, d = v3.norm(v3.sub(p[j], p[j - 1])), sd = v3.norm(v3.cross(d, [Math.sin(a), 0.1, -Math.cos(a)])), w = .21 * Math.sin(Math.PI * Math.pow(t, .7)) + .02; for (const s of [1, -1]) { const e = v3.add(v3.mad(p[j], sd, w * s), v3.mul(d, w * .75)), mid = v3.add(v3.mad(p[j], sd, w * .5 * s), v3.mul(d, w * .28)); o.tube([p[j], mid, e], u => (q > .7 ? .0042 : .008) * (1.2 - .5 * u), 3, u => g(.8 + .6 * u), { sway: () => .28 * t * t + .02, cap: false, glow: u => glow * (.3 + u) }) } } }
  return o
}
/** Giant kelp, in metres: long stipes, gas floats and rippled blades reaching for the light. */
function kelp(seed: number, q: number, H = 13) {
  const r = rng(seed), o = new Prop(), m = q > .7 ? 4 : q > .3 ? 3 : 2, st: V3 = hex(0x7A6A24), bl: V3 = hex(0x8C7A22), tip: V3 = hex(0xB59A35)
  for (let i = 0; i < 9 && q > .3; i++) { const a = i / 9 * TAU; o.tube([[0, .15, 0], [Math.cos(a) * .22, .05, Math.sin(a) * .22], [Math.cos(a) * .40, -.12, Math.sin(a) * .40]], t => .035 * (1 - .4 * t), 5, () => mixc(st, g(.03), .3), { ao: () => .6 }) }
  for (let i = 0; i < m; i++) { const a = r() * TAU, l = H * r.range(.8, 1.12), n = q > .7 ? 22 : 10; const p: V3[] = []; for (let k = 0; k <= n; k++) { const t = k / n; p.push([Math.cos(a) * (.05 + t * .5) + .22 * Math.sin(t * 7 + i), Math.min(t * l, H * 1.02 + .1 * Math.sin(t * 40)) , Math.sin(a) * (.05 + t * .5) + .22 * Math.cos(t * 6 + i * 2)]); if (t * l > H) { p[k][0] += (t * l - H) * .9 } }
    const sw = (y: number) => 1.9 * Math.pow(sat(y / H), 1.5); o.tube(p, t => .016 - .006 * t, q > .7 ? 5 : 3, () => st, { sway: t => sw(t * l), cap: false })
    const B = Math.round(l / (q > .7 ? .30 : q > .3 ? .6 : 1.1)); for (let k = 2; k < B; k++) { const t = k / B, f = t * n, j = Math.min(n - 1, f | 0), c = v3.add(p[j], v3.mul(v3.sub(p[j + 1], p[j]), f - j)), b = k * 2.4 + r() * .8, L = (q > .7 ? 1 : q > .3 ? 1.3 : 1.7) * lerp(.62, .95, r()) * (1 - .3 * t), wd = .060 * (q > .7 ? 1 : q > .3 ? 1.6 : 2.6), dr = r.range(-.25, .35) + .35 * t, tw = r() * 3, ph = r() * 9, dx = Math.cos(b), dz = Math.sin(b)
      if (q > .7) o.tube([c, [c[0] + dx * .045, c[1] + .02, c[2] + dz * .045], [c[0] + dx * .10, c[1] + .035, c[2] + dz * .10]], u => .007 + .013 * Math.sin(u * 3.1), 5, () => tip, { sway: () => sw(c[1]), cap: false })
      const S = (u: number, v: number): V3 => { const x = u * L, w = wd * Math.pow(Math.sin(Math.PI * Math.min(Math.pow(u, .55) * .97 + .02, 1)), .8) * (v - .5) * 2, y = c[1] + .03 + dr * x * .7 - .30 * x * x + .035 * Math.sin(u * 19 + ph) * (v - .5) * 2 + .022 * Math.sin(u * 7 + ph), ca = Math.cos(tw + u * 1.1), sa = Math.sin(tw + u * 1.1); return [c[0] + dx * (.09 + x) - dz * w * ca, y + w * sa, c[2] + dz * (.09 + x) + dx * w * ca] }
      o.sheet(q > .7 ? 9 : q > .3 ? 4 : 2, q > .3 ? 2 : 1, S, u => mixc(bl, tip, .3 + .7 * u * r.range(.7, 1)), { both: .0015, sway: u => sw(c[1]) + .24 * u, uv: (u, v) => [v, u * 4] }) } }
  return o
}

export type Tex = 'polyp' | 'maze' | 'rock' | 'reef' | 'sponge' | 'net' | 'plain' | 'fan0' | 'fan1' | 'blade' | 'wood'
export interface PropDef { id: string; make: ((q: number) => Prop)[]; r: number; tex: Tex; ts: number; bump: number; rough: number; trans: number; cast?: boolean; col: number[]; fluor?: number; life?: number; far?: number }
const v2 = (f: (s: number, q: number) => Prop, seeds: number[]) => seeds.map(s => (q: number) => f(s, q))
/** r = radius in metres at scale 1, ts = texture repeats per metre, col = palette. */
export const PROPS: PropDef[] = [
  { id: 'staghorn', make: v2(staghorn, [1, 2, 3]), r: .75, tex: 'polyp', ts: 2.2, bump: 1, rough: .7, trans: .05, cast: true, col: [0xC48A3A, 0x9A7230, 0x5C7CD8, 0xE0A848, 0xA468C8, 0x68B070, 0xD87A5A], fluor: .06 },
  { id: 'table', make: v2(table, [1, 2, 3]), r: .95, tex: 'polyp', ts: 2, bump: .8, rough: .75, trans: 0, cast: true, col: [0xC08A44, 0xA07A40, 0x6EA060, 0x9078B8, 0xC8905A, 0xB86A50], fluor: .04, far: .62 },
  { id: 'brain', make: v2(brain, [1, 2, 3]), r: .55, tex: 'maze', ts: 2.2, bump: 1.5, rough: .7, trans: 0, cast: true, col: [0xA98A3E, 0x7F8F3A, 0x94703E, 0x5E8A6A, 0xB59A58], fluor: .07 },
  { id: 'massive', make: v2(massive, [1, 2, 3]), r: .65, tex: 'polyp', ts: 2.4, bump: .9, rough: .75, trans: 0, cast: true, col: [0xC8984A, 0x98A048, 0xB07AA0, 0xC48038, 0x70A070], fluor: .05 },
  { id: 'finger', make: v2(finger, [1, 2, 3]), r: .40, tex: 'polyp', ts: 5, bump: .8, rough: .7, trans: .05, cast: true, col: [0xC76A8C, 0xD08A9E, 0xA8803C, 0xB34F7C, 0xC9A35A], fluor: .08 },
  { id: 'plates', make: v2(plates, [1, 2, 3]), r: .62, tex: 'polyp', ts: 3, bump: .7, rough: .75, trans: .15, cast: true, col: [0xD0703A, 0x8CA044, 0xB05CA0, 0xE09840, 0x50A08C, 0xD85A6A], fluor: .06 },
  { id: 'fanA', make: v2(fan, [1]), r: .75, tex: 'fan0', ts: 1, bump: 0, rough: .8, trans: .6, cast: true, col: [0x9C4AA0, 0xC4502E, 0xD8A030, 0x8A2F5A, 0xC7407A], fluor: .06 },
  { id: 'fanB', make: v2(fan, [2]), r: .75, tex: 'fan1', ts: 1, bump: 0, rough: .8, trans: .6, cast: true, col: [0xB8432E, 0x7E4AA8, 0xE0B040, 0xC95A3A], fluor: .06 },
  { id: 'tubes', make: v2(tubes, [1, 2, 3]), r: .65, tex: 'sponge', ts: 3, bump: .8, rough: .9, trans: .2, cast: true, col: [0xE0B428, 0x8A5FC0, 0xD89830, 0xC26A9A, 0x4F88C8], fluor: .07 },
  { id: 'barrel', make: v2(barrel, [1, 2]), r: .72, tex: 'sponge', ts: 1.6, bump: 1.1, rough: .95, trans: 0, cast: true, col: [0x9A5A46, 0xA8705A, 0x7E4A4E, 0x8E6A58], fluor: .02 },
  { id: 'vase', make: v2(vase, [1, 2, 3]), r: .70, tex: 'sponge', ts: 3, bump: .5, rough: .85, trans: .35, cast: true, col: [0x5A7FE0, 0x7C62D8, 0xC668B8, 0x4AA0D8], fluor: .14 },
  { id: 'rope', make: v2(rope, [1, 2, 3]), r: .85, tex: 'sponge', ts: 4, bump: .9, rough: .92, trans: .15, cast: true, col: [0xB4382C, 0x8A4AA8, 0xD8742C, 0x9AA03C, 0xC24E78], fluor: .06 },
  { id: 'ear', make: v2(ear, [1, 2, 3]), r: .80, tex: 'sponge', ts: 2.2, bump: 1, rough: .95, trans: .2, cast: true, col: [0xD8702A, 0xC25A2E, 0xD08A3C, 0x9A4A34], fluor: .06 },
  { id: 'mound', make: v2(mound, [1, 2, 3]), r: .62, tex: 'sponge', ts: 3, bump: .8, rough: .92, trans: .1, cast: true, col: [0xDCA22A, 0xD2622C, 0x3A2A30, 0xB03A3A, 0x7A9A4A, 0x9A6AB0], fluor: .05 },
  { id: 'basket', make: v2(basket, [1, 2]), r: .75, tex: 'net', ts: 1, bump: 0, rough: .35, trans: .8, cast: false, col: [0xE4EEF0, 0xD8E8E4], life: 0 },
  { id: 'anemone', make: v2(anemone, [1, 2]), r: .50, tex: 'plain', ts: 1, bump: 0, rough: .45, trans: .7, cast: false, col: [0xB49A6A, 0x86A860, 0xC8A884, 0xA07CB0], fluor: .10 },
  { id: 'soft', make: v2(soft, [1, 2, 3]), r: .75, tex: 'plain', ts: 1, bump: 0, rough: .55, trans: .55, cast: true, col: [0xE0476E, 0xF07038, 0xC83C9C, 0xF0A030, 0xD85A8A], fluor: .10 },
  { id: 'leather', make: v2(leather, [1, 2]), r: .60, tex: 'plain', ts: 1, bump: .2, rough: .7, trans: .2, cast: true, col: [0xC4A868, 0xA89A78, 0xB0A050], fluor: .05 },
  { id: 'clam', make: v2((s, q) => clam(s, q), [1]), r: .60, tex: 'sponge', ts: 2, bump: .35, rough: .5, trans: .1, cast: true, col: [0xFFFFFF], fluor: 0 },
  { id: 'rock', make: [q => rock(1, q), q => rock(2, q), q => rock(3, q, 1.5)], r: .68, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xE8E0D0, 0xD8D8D8], life: 0 },
  { id: 'boulder', make: v2(boulder, [1, 2, 3, 4]), r: .68, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xE8E0D0, 0xD8D8D8], life: 0 },
  { id: 'slab', make: v2(slab, [1, 2, 3]), r: .95, tex: 'reef', ts: .7, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xEDE6D8], life: 0 },
  { id: 'bommie', make: [q => bommie(1, q, 1), q => bommie(2, q, 1.25), q => bommie(3, q, .7)], r: 1.4, tex: 'reef', ts: .34, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF, 0xF0E8E0], far: .55 },
  { id: 'arch', make: [q => arch(1, q), q => arch(2, q, 10, 13, 2.8), q => arch(3, q, 17, 10, 3.8)], r: 20, tex: 'reef', ts: .16, bump: 1, rough: .9, trans: 0, cast: true, col: [0xFFFFFF], far: .5 },
  { id: 'urchin', make: v2(urchin, [1]), r: .8, tex: 'plain', ts: 1, bump: 0, rough: .35, trans: 0, cast: false, col: [0x1A1016, 0x24101E, 0x4A1A2A], life: 0 },
  { id: 'star', make: v2(star, [1, 2]), r: .5, tex: 'polyp', ts: 7, bump: .6, rough: .6, trans: 0, cast: false, col: [0x2F63C8, 0xD8562A, 0xC4304A, 0xE09030], fluor: .05, life: 0 },
  { id: 'whip', make: v2(whip, [1, 2]), r: 1.2, tex: 'polyp', ts: 6, bump: .4, rough: .7, trans: .3, cast: true, col: [0xC43A2E, 0xE07A30, 0xB03A6A, 0xE0C050], fluor: .06 },
  { id: 'plume', make: v2((s, q) => plume(s, q), [1, 2]), r: 1.0, tex: 'plain', ts: 1, bump: 0, rough: .8, trans: .5, cast: true, col: [0x8A6AA0, 0xA08A5A, 0x9A7A9A], fluor: .05 },
  { id: 'glowpen', make: v2((s, q) => plume(s + 5, q, .9), [1, 2]), r: 1.0, tex: 'plain', ts: 1, bump: 0, rough: .6, trans: .3, cast: false, col: [0x38C8FF, 0x5AF0B0, 0xA070FF, 0xFF70B8], life: 0 },
  { id: 'kelp', make: v2((s, q) => kelp(s, q), [1, 2, 3]), r: 8, tex: 'blade', ts: 1, bump: 0, rough: .42, trans: .85, cast: true, col: [0xFFFFFF, 0xF0F0C0, 0xFFE8C0], life: 0, far: .2 },
]
export type Geo3 = BufferGeometry[]
