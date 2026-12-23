import { quilt, along, by, dirIn, f3, grow, hex, lerp, limb, lobed, mix3, n3, occlude, Prop, put, rng, sat, skin, smooth, spike, TAU, v3, type Paint, type RNG, type V3 } from './coralkit'

/* Stony corals. Every model grows the same skeleton whatever its level of detail; only the skin around it gets coarser,
   and where branches are left out the rest grow thicker, so a colony keeps its outline and shade as you back away. */

/** Old, shaded wood low in the colony is filmed with algae: a negative tip. */
const aged = (y: number, a: number, b: number) => -smooth(b, a, y) * .9
/** The dead, dark heart of a bushy colony: hides the gaps between branches and stands in for them from far away. */
function heart(o: Prop, L: number, S: (d: V3) => number, flat: number, paint: (y: number) => Paint, fine = 1) {
  skin(o, Math.round([8, 6, 4][L] * fine), Math.round([18, 14, 9][L] * fine), (u, v) => { const th = .002 + u * 1.75, a = v * TAU, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], k = S(d); return [d[0] * k, d[1] * k * flat, d[2] * k] }, { wrap: true, flip: true, paint: u => paint(1 - u) })
}
/** The same for flat-topped thickets: follows the canopy a little way below it. */
function floor(o: Prop, L: number, rim: (a: number) => number, sx: number, top: (x: number, z: number, k: number) => number, low: number, paint: (y: number) => Paint) {
  skin(o, [7, 5, 3][L], [20, 14, 9][L], (u, v) => { const a = v * TAU, k = Math.max(u, .003), R = rim(a) * (L === 2 ? 1 : .94), x = Math.cos(a) * k * R * sx, z = Math.sin(a) * k * R / sx; return u > .99 ? [x * .8, -.06, z * .8] : [x, Math.max(top(x, z, k) * low, .02), z] }, { wrap: true, flip: true, paint: u => paint(1 - u) })
}
interface Stick { p: V3[]; r0: number; r1: number; end: boolean; k: number; sd: number }

/** Staghorn: an open thicket of antlers, each led by one pale, fast-growing cup. */
export function staghorn(seed: number, q: number) {
  const r = rng(seed * 71), o = new Prop(), S: Stick[] = [], L: number = by(q, 0, 1, 2)
  const branch = (a: V3, d: V3, len: number, w: number, lvl: number) => {
    const dead = r() < .07, p = grow(a, d, len * (dead ? .45 : 1), 4, .30, .24, r), w1 = w * lerp(.62, .74, r()); S.push({ p, r0: w, r1: dead ? w * .85 : w1, end: !dead, k: lvl, sd: r() * 60 })
    if (lvl < 2 && !dead) { const n = lvl ? r.int(0, 2) : r.int(3, 4); let az = r() * TAU; for (let i = 0; i < n; i++) { az += 2.4; const t = lerp(.28, .86, (i + r() * .8) / n), at = along(p, t), ax = v3.norm(v3.sub(p[4], p[0])), side = dirIn(r, ax, 1.15, .75); branch(at, v3.norm([side[0], side[1] * .8 + .25, side[2]]), len * r.range(.42, .72), lerp(w, w1, t) * .88, lvl + 1) } }
  }
  const n = 21; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * .9, k = Math.sqrt((i + .3) / n), tilt = r.range(.3, 1.15) * (.35 + k); branch([Math.cos(a) * k * .26, -.05, Math.sin(a) * k * .26], v3.norm([Math.cos(a) * tilt, r.range(.55, 1), Math.sin(a) * tilt]), r.range(.26, .50), r.range(.019, .026), 0) }
  S.forEach((s, i) => { if (L === 2) { if (s.k === 2 || s.k && i % 3) return; limb(o, [s.p[0], s.p[4]], { seg: 3, cap: 'open', rad: t => s.r0 * (2.0 - .75 * t), uvs: [1, 3], paint: t => ({ c: .84 + .2 * t, tip: s.end ? (t > .5 ? .30 : aged(s.p[0][1], .02, .20)) : -.9, ao: .55 + .45 * t }) }); return } const w = [1, 1.12][L]
    limb(o, s.p, { seg: [5, 3, 3][L], steps: [4, 2, 1][L], cap: L ? 'flat' : 'round', rad: t => lerp(s.r0, s.r1, t) * w, lump: L ? undefined : (t, a) => .10 * Math.sin(a * 3 + t * 31 + s.sd) + .06 * Math.sin(a * 2 - t * 57), uvs: [1, 3], paint: t => ({ c: .92 + .10 * Math.sin(s.sd), tip: s.end ? (t > .8 ? smooth(.84, 1, t) * [.85, .7, .3][L] : aged(along(s.p, t)[1], .02, .20)) : -.9 }) }) })
  return occlude(o, .9, .55, .12)
}
/** Bushy Acropora: a cushion of upright branchlets all reaching the same height, set with nubs. */
export function bush(seed: number, q: number) {
  const r = rng(seed * 131 + 5), o = new Prop(), L: number = by(q, 0, 1, 2), n = 330, H = r.range(.27, .36), R = .48, sx = r.range(.82, 1.1), ph = r() * 9
  const top = (x: number, z: number, k: number) => H * (1.02 - .50 * k * k) + n3(x * 3.4 + ph, z * 3.4, seed) * .10
  if (L === 2) { quilt(o, 6, 16, (k, a) => { const e = R * 1.06 * (1 + .16 * Math.sin(a * 2 + ph) + .10 * Math.sin(a * 5 + ph * 2)) * k, x = Math.cos(a) * e * sx, z = Math.sin(a) * e / sx; return [x, k > .99 ? -.06 : top(x, z, k) * .97, z] }, .085, { c: 1.04, tip: .28 }, { c: .55, tip: -.5 }, seed); return o }
  floor(o, L, a => R * (1 + .16 * Math.sin(a * 2 + ph) + .10 * Math.sin(a * 5 + ph * 2)), sx, top, [.66, .70, .92][L], y => ({ c: L === 2 ? .85 : .42, tip: L === 2 ? .15 - .6 * (1 - y) : -.6, ao: L === 2 ? .8 : .30 }))
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + (r() - .5) * 1.0, k = Math.sqrt((i + r()) / n), rim = 1 + .16 * Math.sin(a * 2 + ph) + .10 * Math.sin(a * 5 + ph * 2), hx = Math.cos(a) * k * R * rim * sx, hz = Math.sin(a) * k * R * rim / sx, l = r.range(.11, .19), hy = top(hx, hz, k) + (r() - .5) * .05, ln = .20 + .95 * k * k, d = v3.norm([Math.cos(a) * ln + (r() - .5) * .45, 1, Math.sin(a) * ln + (r() - .5) * .45]), nub = r() * TAU, dead = n3(hx * 2.2 + ph * 3, 4, hz * 2.2) > .34, w = r.range(.0105, .0165), s2 = r()
    const e: V3 = [hx, Math.max(hy, .05), hz], b = v3.mad(e, d, -l * 1.15), p: V3[] = [b, v3.mad(v3.mad(b, d, l * .5), [r() - .5, 0, r() - .5], .02), dead ? v3.mad(e, d, -l * .3) : e], paint = (t: number): Paint => ({ c: .86 + .22 * s2, tip: dead ? -.95 : t > .7 ? smooth(.80, 1, t) * [.8, .6, .35][L] : aged(lerp(b[1], e[1], t), .02, .16) })
    if (L === 1 && i % 2 || L === 2 && i % 13) continue; const W = w * [1.1, 1.5, 3.4][L]; if (L === 2) { spike(o, p[0], v3.mad(p[2], d, .03), W * 1.3, 3, { c: .8, tip: -.3, ao: .8 }, { c: 1.1, tip: dead ? -.9 : .4 }); continue }
    limb(o, p, { seg: [4, 3, 3][L], steps: [2, 1, 1][L], cap: 'flat', rad: t => W * (1.1 - .32 * t), uvs: [1, 2], paint })
    if (!L && !dead) for (let j = 0; j < 4; j++) { const t = .45 + j * .14, c = along(p, t), g = nub + j * 2.4, e2 = v3.norm([Math.cos(g), .85, Math.sin(g)]); spike(o, v3.mad(c, e2, w * .4), v3.mad(c, e2, w * r.range(1.6, 2.9)), w * .55, 3, paint(t), { ...paint(t), tip: .45 }) }
  }
  return occlude(o, .55, .55, .12)
}
/** Table coral: tiers of thin plates on a stalk, their tops a lawn of tiny upright branchlets, a pale fringe where they grow. */
export function table(seed: number, q: number) {
  const r = rng(seed * 17 + 3), o = new Prop(), L: number = by(q, 0, 1, 2), tiers = 1 + (seed % 3 ? 1 : 0) + (seed % 3 === 2 ? 1 : 0)
  for (let T = 0; T < tiers; T++) {
    const sz = T ? r.range(.40, .58) : .90, a0 = r() * TAU, cx = T ? Math.cos(a0) * r.range(.34, .5) : 0, cz = T ? Math.sin(a0) * r.range(.34, .5) : 0, h0 = T ? r.range(.10, .20) : .32 + (tiers > 1 ? .06 : 0), ph = [r() * 9, r() * 9, r() * 9, r() * 9], tx = (r() - .5) * .16, tz = (r() - .5) * .16, bite = r() * TAU, dead = r() < .4 ? r() * TAU : -99
    const R = (a: number) => { const d = Math.atan2(Math.sin(a - bite), Math.cos(a - bite)); return sz * (.84 + .11 * Math.sin(a * 2 + ph[0]) + .07 * Math.sin(a * 5 + ph[1]) + .045 * Math.sin(a * 11 + ph[2]) + .03 * Math.sin(a * 23 + ph[3])) * (1 - .26 * Math.exp(-d * d * 7)) }
    const top = (k: number, a: number): V3 => { const x = Math.cos(a) * k * R(a), z = Math.sin(a) * k * R(a); return [cx + x, h0 + .12 * sz * k * k + x * tx + z * tz + .035 * n3(x * 3 + ph[0], 1, z * 3), cz + z] }
    const live = (k: number, a: number) => { const d = Math.atan2(Math.sin(a - dead), Math.cos(a - dead)); return dead < -9 ? 1 : 1 - Math.exp(-d * d * 3.2 - (k - .5) * (k - .5) * 5) }
    const nv = [46, 22, 15][L], nu = [6, 3, 2][L]
    skin(o, nu, nv, (u, v) => top(Math.max(Math.pow(u, .8), .002), v * TAU), { wrap: true, flip: true, paint: (u, v) => ({ c: [.50, .72, .95][L], tip: live(u, v * TAU) < .5 ? -.9 : u > .97 ? .8 : L === 2 ? .12 : 0, ao: 1 }) })
    skin(o, L === 2 ? 1 : nu, nv, (u, v) => { const k = Math.max(Math.pow(u, .8), .002), p = top(k, v * TAU); return [p[0], p[1] - (u > .99 ? .004 : .018 + (T ? .05 : .16) * Math.pow(1 - k, 2.2)), p[2]] }, { wrap: true, paint: (u, v) => ({ c: .62 + .3 * Math.pow(Math.abs(Math.sin(v * 40 + u * 3 + 2 * Math.sin(v * 9))), 2) * u, tip: u > .97 ? .8 : -.45 * (1 - u) }) })
    if (!T || L < 2) limb(o, [[cx * .35, -.10, cz * .35], [cx * .7, h0 * .45, cz * .7], [cx, h0 - .02, cz]], { seg: [9, 5, 4][L], steps: [4, 2, 1][L], cap: 'open', rad: t => (T ? .07 : .13) * (1.25 - .9 * Math.sin(t * Math.PI) * .5 + .5 * t * t), lump: (t, a) => .14 * Math.sin(a * 3 + t * 4 + ph[0]), paint: t => ({ c: .7, tip: -.8 + .4 * t }) })
    const m = Math.round([1950, 210, 0][L] * sz * sz * 1.25), P: Paint = { c: L ? .74 : .62 }, tp = (k: number, lv: number): Paint => lv < .5 ? { c: .7, tip: -.9 } : { c: 1.12, tip: .16 + .55 * smooth(.72, 1, k) }
    for (let i = 0; i < m; i++) { const k = Math.sqrt((i + r()) / m) * .985, a = i * 2.39996 + (r() - .5) * .5, b = top(k, a), lv = live(k, a), l = r.range(.018, .046) * (1 - .25 * k) * (lv < .5 ? .5 : 1) * (L ? 1.25 : 1), ln = .30 * k + (r() - .3) * .35, g = a + (r() - .5) * 1.2, w = (L ? .027 : .0092) * r.range(.75, 1.25); spike(o, [b[0], b[1] - .004, b[2]], [b[0] + Math.cos(g) * l * ln, b[1] + l, b[2] + Math.sin(g) * l * ln], w, 3, lv < .5 ? { c: .7, tip: -.9 } : P, tp(k, lv)) }
    const e = Math.round([150, 40, 0][L] * sz); for (let i = 0; i < e; i++) { const a = (i + r()) / e * TAU, b = top(.97, a), l = r.range(.03, .075) * (L === 2 ? 1.3 : 1); spike(o, b, [b[0] + Math.cos(a) * l, b[1] + l * r.range(.15, .7), b[2] + Math.sin(a) * l], [.012, .024, .06][L], 3, { c: .8, tip: .25 }, { tip: 1 }) }
  }
  return occlude(o, L === 2 ? .3 : .55, .4, .14)
}
/** Elkhorn: heavy trunks that flatten into broad, notched blades. */
export function elkhorn(seed: number, q: number) {
  const r = rng(seed * 53 + 9), o = new Prop(), L: number = by(q, 0, 1, 2)
  skin(o, [4, 3, 2][L], [18, 9, 6][L], (u, v) => { const a = v * TAU, k = Math.max(u, .003) * .30 * (1 + .25 * Math.sin(a * 3 + seed) + .1 * Math.sin(a * 5)); return [Math.cos(a) * k, .07 * (1 - u * u) + .01 - (u > .99 ? .08 : 0), Math.sin(a) * k] }, { wrap: true, flip: true, paint: () => ({ c: .8, tip: -.7 }) })
  const blade = (a: V3, d: V3, len: number, w0: number, w1: number, lvl: number, ax: V3) => {
    const p = grow(a, d, len, 4, .10, lvl === 2 ? .05 : .16, r), n = lvl === 0 ? r.int(2, 3) : lvl === 1 ? r.int(5, 8) : 0, sd = r() * 50, W = L === 2 ? 1.2 : 1
    if (!(L === 2 && lvl === 2)) limb(o, p, { seg: [[9, 9, 5][lvl], [5, 5, 3][lvl], 3][L], steps: [[4, 4, 1][lvl], [2, 2, 1][lvl], 1][L], cap: L === 2 || L && lvl === 2 ? 'flat' : 'round', axis: ax, flat: [.55, .22, .5][lvl], rad: t => lerp(w0, w1, lvl ? Math.pow(t, .8) : t * t) * W * (lvl === 2 ? 1 - .25 * t * t : 1), lump: (t, b) => .06 * Math.sin(b * 2 + t * 13 + sd) + .04 * Math.sin(b * 3 + t * 29), uvs: [1, 3], paint: (t, b) => ({ c: .82 + .2 * t, tip: lvl === 2 ? smooth(.35, 1, t) * .8 : L === 2 && lvl === 1 && t > .5 ? .35 : t > .5 ? Math.pow(Math.abs(Math.sin(b)), 7) * .5 * t : aged(along(p, t)[1], 0, .18) }) })
    const f = v3.norm(v3.sub(p[4], p[2])), sd2 = v3.norm(v3.cross(ax, f)); for (let i = 0; i < n; i++) { const s = n > 1 ? (i + (r() - .5) * .5) / (n - 1) * 2 - 1 : 0, at = v3.mad(v3.mad(along(p, lvl ? .94 : .9), sd2, s * w1 * (lvl ? .86 : .6)), f, -Math.abs(s) * w1 * (lvl ? .9 : .2)), k = lvl ? 1.0 : 1.15, nd = v3.norm([f[0] + sd2[0] * s * k + (r() - .5) * .25, f[1] + sd2[1] * s * k + .08, f[2] + sd2[2] * s * k + (r() - .5) * .25]); blade(at, nd, lvl ? r.range(.07, .17) : len * r.range(.7, 1.1), lvl ? w1 * r.range(.24, .32) : w1 * .8, lvl ? w1 * r.range(.16, .24) : r.range(.085, .125), lvl + 1, v3.norm([ax[0] + (r() - .5) * .3, ax[1], ax[2] + (r() - .5) * .3])) }
  }
  const n = 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .7, k = r.range(.5, 1.8); blade([Math.cos(a) * .10, -.03, Math.sin(a) * .10], v3.norm([Math.cos(a) * k, r.range(.6, .95), Math.sin(a) * k]), r.range(.18, .32), .050, .062, 0, v3.norm([-Math.cos(a) * .5 + (r() - .5) * .4, 1, -Math.sin(a) * .5 + (r() - .5) * .4])) }
  return occlude(o, .8, .5, .12)
}
/** Cauliflower coral: stout, flattened branches with warty, clubbed ends, packed until hardly a gap is left. */
export function pocillo(seed: number, q: number) {
  const r = rng(seed * 29 + 1), o = new Prop(), L: number = by(q, 0, 1, 2), n = 138, ph = r() * 40, step = [1, 1, 10][L], B = (d: V3) => .35 * (1 + .26 * n3(d[0] * 1.6 + ph, d[1], d[2] * 1.6) + .10 * n3(d[0] * 5 + ph, d[1] * 5, d[2] * 5))
  if (L === 2) { quilt(o, 6, 14, (k, a) => { const th = k * 1.62, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], b = B(d) * 1.0; return [d[0] * b, k > .99 ? -.06 : d[1] * b * .84, d[2] * b] }, .10, { c: 1.02, tip: .18 }, { c: .5, tip: -.55 }, seed); return o }
  heart(o, L, d => B(d) * [.80, .82, .90][L], .84, y => ({ c: L === 2 ? .8 : .45, tip: L === 2 ? -.5 * (1 - y) : -.6, ao: L === 2 ? .85 : .40 }))
  for (let i = 0; i < n; i++) {
    const k = (i + r() * .8) / n, th = Math.acos(1 - k * .98), a = i * 2.39996 + r() * .7, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], R = B(d) * r.range(.92, 1.10), g = dirIn(r, v3.norm([d[0], d[1] + .35, d[2]]), .35), fl = r.range(.42, .8), ax = dirIn(r, g, 1.57, 1.3), sd = r() * 60, w = r.range(.023, .038), e: V3 = [d[0] * R, d[1] * R * .84, d[2] * R], p = grow(v3.mad(e, g, -.11), g, .11, 3, .05, .25, r), dead = r() < .05
    if (i % step) continue; const W = w * [1, 1.1, 2.6][L]; limb(o, p, { seg: [7, 4, 3][L], steps: [3, 1, 1][L], axis: ax, flat: L === 2 ? .8 : fl, cap: L ? 'flat' : 'round', rad: t => W * (.62 + .62 * smooth(.1, .95, t)), lump: L ? undefined : (t, b) => (.15 * Math.sin(b * 3 + sd + t * 7) + .11 * Math.sin(b * 5 - t * 19 + sd) + .07 * Math.sin(b * 8 + t * 31)) * smooth(.2, .8, t), uvs: [1, 3], paint: t => ({ c: .74 + .32 * t, tip: dead ? -.9 : t > .6 ? smooth(.70, 1, t) * [.42, .38, .25][L] : -smooth(.5, .1, t) * .7 }) })
  }
  return occlude(o, .55, .5, .12)
}
/** Finger coral: smooth, blunt fingers in crowded clumps of uneven height. */
export function finger(seed: number, q: number) {
  const r = rng(seed * 37 + 2), o = new Prop(), L: number = by(q, 0, 1, 2), n = 112, ph = r() * 30, step = [1, 1, 8][L], sx = r.range(.8, 1.2), rim = (a: number) => .38 * (1 + .20 * Math.sin(a * 2 + ph) + .12 * Math.sin(a * 3 + ph * 2)), top = (x: number, z: number, k: number) => .29 * (1.05 - .55 * k * k) * (1 + .6 * n3(x * 4 + ph, 3, z * 4))
  if (L === 2) { quilt(o, 6, 14, (k, a) => { const e = rim(a) * k * 1.14, x = Math.cos(a) * e * sx, z = Math.sin(a) * e / sx; return [x, k > .99 ? -.06 : top(x, z, k) + .05, z] }, .13, { c: 1, tip: .14 }, { c: .5, tip: -.6 }, seed); return o }
  floor(o, L, rim, sx, top, [.58, .62, .86][L], y => ({ c: L === 2 ? .8 : .42, tip: L === 2 ? -.6 * (1 - y) : -.7, ao: L === 2 ? .85 : .32 }))
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + r()) / n), a = i * 2.39996 + r() * 1.2, x = Math.cos(a) * k * rim(a) * sx, z = Math.sin(a) * k * rim(a) / sx, ln = k * k * r.range(.3, 1.1), g = v3.norm([Math.cos(a) * ln + (r() - .5) * .5, 1, Math.sin(a) * ln + (r() - .5) * .5]), h = r.range(.13, .22), e: V3 = [x, Math.max(top(x, z, k) * r.range(.82, 1.14), .05), z], sd = r() * 50, w = r.range(.016, .030), forks = r() < .55 ? r.int(1, 2) : 0, dead = n3(x * 3 + ph, 9, z * 3) > .36; const p = grow(v3.mad(e, g, -h), g, h, 4, .10, .22, r)
    const F: [V3[], number][] = [[p, w]]; for (let j = 0; j < forks; j++) { const fd = dirIn(r, v3.norm(v3.sub(p[4], p[1])), 1.0, .6); F.push([grow(along(p, r.range(.5, .75)), fd, h * r.range(.28, .45), 3, .4, .1, r), w * .92]) }
    if (i % step) continue; const W = [1, 1.12, 2.7][L], paint = (t: number): Paint => ({ c: .76 + .26 * t, tip: dead ? -.9 : t > .6 ? smooth(.82, 1, t) * .5 : aged(lerp(p[0][1], p[4][1], t), .0, .13) })
    F.forEach(([c, w2], j) => { if (j && L) return; if (L === 2) { spike(o, c[0], v3.mad(c[4], g, .03), w2 * W * 1.25, 3, { c: .8, tip: -.3, ao: .8 }, { c: 1.05, tip: dead ? -.9 : .25 }); return } limb(o, c, { seg: [6, 4, 3][L], steps: j || L ? 1 : 3, cap: 'round', rad: t => w2 * W * (.90 + .22 * smooth(.3, .9, t)), lump: L ? undefined : (t, b) => .10 * Math.sin(b * 2 + t * 7 + sd) + .07 * Math.sin(b * 3 - t * 13 + sd), uvs: [1, 3], paint: j ? t => paint(.6 + .4 * t) : paint }) })
  }
  return occlude(o, .6, .5, .12)
}
/** A tiny pair of spiral plumes: Christmas-tree worms, which live nowhere but on massive corals. */
function worm(o: Prop, at: V3, n: V3, s: number, c: V3, r: RNG) {
  let x = v3.cross(n, [0, 1, 0]); if (v3.len(x) < .1) x = [1, 0, 0]; x = v3.norm(x); const col: V3[] = [mix3(c, [1, 1, 1], .35), c, mix3(c, [1, 1, 1], .15)]
  for (const e of [1, -1]) { const b = v3.mad(at, x, e * s * .42), up = v3.norm(v3.mad(n, x, e * .22)); let y = v3.norm(v3.cross(up, x)); const z = v3.cross(up, y); y = v3.cross(z, up)
    for (let i = 0; i < 22; i++) { const t = i / 22, a = t * TAU * 3.4, R = s * .46 * (1 - t * .86), d: V3 = [y[0] * Math.cos(a) + z[0] * Math.sin(a), y[1] * Math.cos(a) + z[1] * Math.sin(a), y[2] * Math.cos(a) + z[2] * Math.sin(a)], q = v3.mad(b, up, s * (.12 + t * 1.05)), pt: Paint = { c: col[i % 3], own: 1, sway: 0 }; spike(o, q, v3.add(q, v3.add(v3.mul(d, R), v3.mul(up, R * .28))), s * .055, 3, { ...pt, ao: .7 }, { ...pt, c: mix3(col[i % 3], [1, 1, 1], .3) }) } void r }
}
/** Massive Porites: a hill of soft lobes, centuries old, with bald patches and lodgers. */
export function massive(seed: number, q: number) {
  const r = rng(seed * 41 + 7), o = new Prop(), L: number = by(q, 0, 1, 2), b: number[][] = [[0, .05, 0, .36]], ph = r() * 50; for (let i = 0; i < 24; i++) { const k = Math.sqrt((i + .4) / 24), a = i * 2.39996 + r() * .7, y = .36 * (1 - k * k) * r.range(.8, 1.1), R = r.range(.12, .20); b.push([Math.cos(a) * k * .42, y, Math.sin(a) * k * .42, R]) }
  const nu = [30, 14, 7][L], nv = [58, 26, 14][L], S = (d: V3): [V3, number] => { const [m, e] = lobed(b, d[0], d[1], d[2], .05), k = m * (1 + .05 * n3(d[0] * 5 + ph, d[1] * 5, d[2] * 5)); return [[d[0] * k, d[1] * k * .92 - .02, d[2] * k], e] }
  const dir = (u: number, v: number): V3 => { const th = .002 + u * 1.86, a = v * TAU; return [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)] }
  skin(o, nu, nv, (u, v) => S(dir(u, v))[0], { wrap: true, flip: true, paint: (u, v, p) => { const e = L < 2 ? S(dir(u, v))[1] : .3, up = 1 - u; return { c: .80 + .26 * up, ao: 1 - .62 * e * e, tip: Math.max(-1, -smooth(.10, -.06, p[1]) * .9 - .35 * e * e) } } })
  if (!L && seed % 3) { const C = [0x2F55C4, 0xC43A2A, 0xE0A62A, 0xE8E2D6, 0x7A3A9A, 0xD8702C]; for (let i = 0; i < 9; i++) { const d = dir(r.range(.12, .62), r()), p = S(d)[0]; worm(o, p, v3.norm([d[0], d[1] + .2, d[2]]), r.range(.022, .034), hex(C[r.int(0, 5)]), r) } }
  return occlude(o, .4, .5, .22)
}
const dome = (seed: number, q: number, flat: number, wav: number, lump: number) => {
  const r = rng(seed * 43 + 11), o = new Prop(), L: number = by(q, 0, 1, 2), s = r() * 60, sx = r.range(.88, 1.14), nu = [22, 11, 6][L], nv = [44, 22, 13][L], cut = r() * TAU
  skin(o, nu, nv, (u, v) => { const th = .002 + u * 1.92, a = v * TAU, dx = Math.sin(th) * Math.cos(a), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(a), c = Math.cos(a - cut), k = .50 * (1 + wav * f3(dx * 1.3 + s, dy * 1.3, dz * 1.3, 2) + lump * n3(dx * 4.4 + s, dy * 4.4, dz * 4.4)) * (1 - .12 * smooth(.6, 1, c) * dy); return [dx * k * sx, dy * k * flat + .05, dz * k / sx] }, { wrap: true, flip: true, paint: (u, _v, p) => ({ c: .84 + .22 * (1 - u), tip: -smooth(.12, -.08, p[1]) * .95 }) })
  return occlude(o, .3, .55, .25)
}
/** Brain coral: a boulder folded into valleys. */
export const brain = (seed: number, q: number) => dome(seed, q, .80, .34, .05)
/** Honeycomb and star corals: the same boulders, more lumpen, each cup a room of its own. */
export const favia = (seed: number, q: number) => dome(seed + 20, q, .72, .42, .14)

/** Whorled Montipora: thin vases wound inside one another, edges pale, brittle and chipped. */
export function plates(seed: number, q: number) {
  const r = rng(seed * 61 + 4), o = new Prop(), L: number = by(q, 0, 1, 2), m = 5, use = [5, 5, 3][L], nv = [60, 18, 8][L], nu = [6, 3, 2][L]
  for (let i = 0; i < m; i++) {
    const a0 = i / m * TAU + r() * .8, off = i ? r.range(.20, .34) : 0, cx = Math.cos(a0) * off, cz = Math.sin(a0) * off, turns = r.range(1.05, 1.75), R = (i ? r.range(.20, .34) : .42), rise = r.range(.10, .17), st = r.range(.35, .8), ph = r() * 40, dir = r() < .5 ? 1 : -1, y0 = i ? r.range(-.03, .06) : .0; if (i >= use) continue
    skin(o, nu, nv, (u, v) => { const a = a0 + dir * v * turns * TAU, g = lerp(.62, 1.08, v) * R, end = Math.pow(smooth(0, .06, v) * smooth(1, .92, v), .6), chip = n3(v * 13 + ph, 2, i) > .30 ? .80 : 1, k = (.05 + u * g * (1 + .10 * Math.sin(a * 3 + ph) + .09 * n3(a * 2.1 + ph, 5, 1) * 2) * (u > .5 ? lerp(1, chip, (u - .5) * 2) : 1)) * lerp(.4, 1, end), ruf = u * u * (.030 * Math.sin(a * 5 + ph) + .016 * Math.sin(a * 13 + ph * 2)); return [cx + Math.cos(a) * k, y0 + rise * v * .9 + st * R * Math.pow(u, 1.7) + ruf + .02, cz + Math.sin(a) * k] },
      { two: .0045, flip: dir > 0, uv: (u, v) => [u, v * 6], paint: (u, v) => ({ c: .74 + .30 * u, tip: u > .75 ? smooth(.80, 1, u) * (L === 2 ? .5 : 1) : -.5 * smooth(.4, 0, u), ao: L === 2 ? .9 : 1, sway: 0, own: 0 * v }) })
  }
  return occlude(o, .6, .5, .13)
}
/** Lettuce coral: thin upright leaves that wander, meet and fuse. */
export function lettuce(seed: number, q: number) {
  const r = rng(seed * 67 + 8), o = new Prop(), L: number = by(q, 0, 1, 2), n = 26, nv = [18, 7, 3][L], nu = [4, 2, 1][L], ph0 = r() * 9
  floor(o, L, a => .36 * (1 + .1 * Math.sin(a * 3 + ph0)), 1, (_x, _z, k) => .10 * (1 - k * k) + .03, 1, () => ({ c: .5, tip: -.6, ao: .4 }))
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + .5) / n), a = i * 2.39996 + r(), x = Math.cos(a) * k * .34, z = Math.sin(a) * k * .34, yaw = r() < .7 ? a + 1.57 + r.range(-.5, .5) : r() * TAU, w = r.range(.20, .36) * (L === 2 ? 1.2 : 1), h = r.range(.20, .31) * (1.1 - .38 * k), ph = r() * 50, ln = r.range(-.1, .25) + k * .55, cv = r.range(-.9, .9), lb = r.int(2, 3); if (L === 2 && i % 2) continue
    skin(o, nu, nv, (u, v) => { const t = (v - .5) * 2, e = t * w * .5 * (1 + .30 * u), g = yaw + t * cv * .8, ed = Math.pow(Math.max(1 - Math.pow(Math.abs(t), 3.2), 0), .5), wob = (.026 * Math.sin(t * 3.1 + ph) + .011 * Math.sin(t * 9 + ph * 2)) * u, y = -.03 + (h + .03) * u * (.18 + .82 * ed) * (1 + .10 * Math.sin(t * lb * 2.2 + ph) * u); return [x + Math.cos(g) * e - Math.sin(yaw) * wob + Math.cos(a) * ln * u * h, y, z + Math.sin(g) * e + Math.cos(yaw) * wob + Math.sin(a) * ln * u * h] }, { two: .0065, uv: (u, v) => [u, v * 3], paint: u => ({ c: .74 + .28 * u, tip: u > .7 ? smooth(.72, 1, u) * [.8, .6, .4][L] : -smooth(.45, 0, u) * .8 }) })
  }
  return occlude(o, .6, .5, .11)
}
/** Mushroom coral: one great polyp lying loose, its septa like the gills of its namesake. */
export function fungia(seed: number, q: number) {
  const r = rng(seed * 73), o = new Prop(), L: number = by(q, 0, 1, 2), N = 38, nv = [N * 4, 24, 10][L], nu = [6, 3, 2][L], ov = r.range(.72, 1), ph = r() * 9
  const S = (u: number, v: number): V3 => { const a = v * TAU, R = .15 * (1 + .05 * Math.sin(a * 3 + ph) + .03 * Math.sin(a * 7 + ph)), j = Math.round(v * nv) & 3, sep = L ? 0 : (j === 0 ? 1 : j === 2 ? .45 : 0) * .0080 * smooth(.08, .3, u) * smooth(1.04, .9, u); return [Math.cos(a) * u * R, .010 + .030 * Math.pow(Math.max(0, 1 - Math.pow(u, 3)), .7) - .016 * Math.exp(-u * u * 50) + sep, Math.sin(a) * u * R * ov] }
  skin(o, nu, nv, (u, v) => S(Math.max(u, .003), v), { wrap: true, flip: true, paint: (u, v) => { const j = Math.round(v * nv) & 3; return { c: L ? .85 : [1.2, .62, .95, .62][j], tip: smooth(.90, 1, u) * .5 + (u < .1 ? .3 : 0), ao: L ? 1 : [1, .6, .9, .6][j] } } }); skin(o, 1, nv, (u, v) => { const p = S(1, v); return [p[0] * (1 - u * .5), p[1] - u * .012 - .001, p[2] * (1 - u * .5)] }, { wrap: true, paint: () => ({ c: .5, ao: .4 }) })
  return o
}
/** Bubble coral by day: water-filled vesicles like a bowl of pale grapes. */
export function bubble(seed: number, q: number) {
  const r = rng(seed * 79), o = new Prop(), L: number = by(q, 0, 1, 2), n = 84, ph = r() * 30, step = [1, 1, 6][L]
  if (L === 2) { quilt(o, 6, 14, (k, a) => { const th = k * 1.62, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], b = .20 * (1 + .30 * n3(d[0] * 2 + ph, d[1] * 2, d[2] * 2)) * 1.33; return [d[0] * b, k > .99 ? -.05 : d[1] * b * .72 + .05, d[2] * b] }, .055, { c: 1, tip: .24, sway: .012 }, { c: .5, tip: -.1 }, seed); return o }
  heart(o, L, d => .20 * (1 + .30 * n3(d[0] * 2 + ph, d[1] * 2, d[2] * 2)) * lerp(1.20, .98, d[1]), .95, () => ({ c: .45, tip: -.2, ao: .35 }))
  for (let i = 0; i < n; i++) { const k = (i + .5) / n, th = Math.acos(1 - k * .98), a = i * 2.39996 + r() * .4, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], b = .20 * (1 + .30 * n3(d[0] * 2 + ph, d[1] * 2, d[2] * 2)), R = r.range(.026, .043) * [1, 1.1, 2.6][L], ax = dirIn(r, d, .7), c: V3 = [d[0] * b * 1.25, d[1] * b * .80 + .06, d[2] * b * 1.25], e = r.range(1.05, 1.5); if (i % step) continue
    skin(o, [5, 3, 2][L], [8, 5, 3][L], (u, v) => { const t = u * 2.5 + .02, g = v * TAU, s = Math.sin(t) * R, up = Math.cos(t) * R * e; let x = v3.cross(ax, [0, 1, 0]); if (v3.len(x) < .1) x = [1, 0, 0]; x = v3.norm(x); const y = v3.cross(ax, x); return [c[0] + x[0] * s * Math.cos(g) + y[0] * s * Math.sin(g) + ax[0] * up, c[1] + x[1] * s * Math.cos(g) + y[1] * s * Math.sin(g) + ax[1] * up, c[2] + x[2] * s * Math.cos(g) + y[2] * s * Math.sin(g) + ax[2] * up] }, { wrap: true, paint: u => ({ c: .78 + .3 * (1 - u), tip: (1 - u) * .35, sway: .012 }) }) }
  return occlude(o, .45, .45, .22)
}
/** Hammer coral: a meadow of soft tentacles, each ending in a pale crescent. */
export function hammer(seed: number, q: number) {
  const r = rng(seed * 83), o = new Prop(), L: number = by(q, 0, 1, 2), n = 230, ph = r() * 30, step = [1, 2, 14][L]
  if (L === 2) { quilt(o, 6, 14, (k, a) => { const th = k * 1.55; return [Math.sin(th) * Math.cos(a) * .36, k > .99 ? -.04 : Math.cos(th) * .20 + .03, Math.sin(th) * Math.sin(a) * .36] }, .06, { c: 1, tip: .55, sway: .05 }, { c: .5, tip: -.1 }, seed); return o }
  skin(o, [5, 3, 2][L], [18, 9, 6][L], (u, v) => { const a = v * TAU, t = u * 1.9 + .01; return [Math.sin(t) * Math.cos(a) * .27, Math.cos(t) * .13 + .02, Math.sin(t) * Math.sin(a) * .27] }, { wrap: true, flip: true, paint: () => ({ c: .5, tip: -.5, ao: .5 }) })
  for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .5) / n), a = i * 2.39996, x = Math.cos(a) * k * .26, z = Math.sin(a) * k * .26, y = .13 * Math.sqrt(1 - k * k * .9), d = v3.norm([Math.cos(a) * k * 1.0 + (r() - .5) * .5, 1.05 - .6 * k, Math.sin(a) * k * 1.0 + (r() - .5) * .5]), l = r.range(.07, .115) * (1 + .3 * n3(x * 6 + ph, 1, z * 6)), p = grow([x, y, z], d, l, 3, 0, .35, r), cr = dirIn(r, d, 1.57, 1.4); if (i % step) continue
    const w = .0072 * [1, 1.7, 5][L]; limb(o, p, { seg: [4, 3, 3][L], steps: [3, 1, 1][L], cap: 'flat', rad: t => w * (1.15 - .25 * t), paint: t => ({ c: .55 + .5 * t, tip: smooth(.7, 1, t) * (L ? .7 : .3), sway: .10 * t * t }) }); if (!L) { const e = p[3]; limb(o, [v3.add(v3.mad(e, cr, -.021), [0, -.003, 0]), v3.mad(e, d, .004), v3.add(v3.mad(e, cr, .021), [0, -.003, 0])], { seg: 5, cap: 'round', rad: t => .0088 * (.75 + .35 * Math.sin(t * Math.PI)), paint: () => ({ tip: .95, sway: .10, glow: .05 }) }) } }
  return occlude(o, .5, .5, .16)
}
/** A sheet that has poured itself over the rock and is still creeping outward: thin lobes, pale rim. */
export function crust(seed: number, q: number, vents = 0) {
  const r = rng(seed * 89 + 13), o = new Prop(), L: number = by(q, 0, 1, 2), nu = [11, 6, 3][L], nv = [46, 20, 11][L], ph = r() * 60, sx = r.range(.75, 1.2), B = [...Array(vents)].map((_, i) => { const a = i * 2.39996 + r() * 2, k = Math.sqrt((i + .3) / vents) * .34; return [Math.cos(a) * k, Math.sin(a) * k, r.range(.028, .050)] })
  const R = (a: number) => .46 * (1 + .24 * Math.sin(a * 2 + ph) + .15 * Math.sin(a * 3 + ph * 2) + .10 * Math.sin(a * 7 + ph) + .05 * Math.sin(a * 13 + ph * 3)), H = (x: number, z: number) => { let h = .034 + .050 * f3(x * 3 + ph, 1, z * 3, 3) + .018 * n3(x * 13, ph, z * 13); for (const b of B) { const d = Math.hypot(x - b[0], z - b[1]) / b[2]; h += b[2] * 1.1 * Math.exp(-d * d * 1.2) - b[2] * 1.7 * Math.exp(-d * d * 9) } return h }
  skin(o, nu, nv, (u0, v) => { const u = Math.max(Math.pow(u0, .85), .003), a = v * TAU, k = u * R(a), x = Math.cos(a) * k * sx, z = Math.sin(a) * k / sx, e = 1 - Math.pow(u, 5); return [x, H(x, z) * (.35 + .65 * e) - (u0 > .99 ? .11 : u0 > .88 ? .008 : 0), z] }, { wrap: true, flip: true, paint: (u, _v, p) => { let hole = 0; for (const b of B) hole = Math.max(hole, Math.exp(-(((p[0] - b[0]) ** 2 + (p[2] - b[1]) ** 2) / (b[2] * b[2])) * 7)); return { c: (.88 + .2 * f3(p[0] * 5 + ph, 2, p[2] * 5, 2)) * (1 - .7 * hole), tip: u > .75 ? smooth(.70, .92, u) * (u > .99 ? .2 : .9) : 0, ao: u > .99 ? .5 : 1 } } })
  return o
}
void put; void sat; void lerp
