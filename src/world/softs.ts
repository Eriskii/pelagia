import { curve } from './meshing'
import { along, bead, by, dirIn, disc, f3, grow, hex, lerp, limb, mix3, n3, occlude, Prop, put, rng, sat, skin, smooth, spike, TAU, v3, type Paint, type V3 } from './coralkit'

/* Everything on the reef that bends: soft corals, gorgonians, sponges, weed, and the small animals that fill the gaps. */

/** Carnation tree coral: glassy stalks, stiffened by splinters, tipped with crowded tufts of polyps. */
export function soft(seed: number, q: number) {
  const r = rng(seed * 97 + 1), o = new Prop(), L: number = by(q, 0, 1, 2), sw = (h: number) => .34 * h * h
  const tuft = (c: V3, d: V3, s: number) => { const S = sw(Math.max(0, c[1])), k0 = r.range(.86, 1.14), n = [22, 3, 0][L] // a ball of needles round a soft core
    bead(o, v3.mad(c, d, s * .10), d, s * [.62, .85, 1.25][L], s * [.52, .74, 1.0][L], [7, 5, 4][L], { c: .62 * k0, sway: S, ao: .7 }, { c: .95 * k0, sway: S }); for (let i = 0; i < n; i++) { const e = dirIn(r, d, 2.1), l = s * r.range(.80, 1.25); spike(o, v3.mad(c, e, s * .30), v3.mad(c, e, l), s * [.10, .24, 0][L], 3, { c: .70 * k0, sway: S, ao: .75 }, { c: 1.35 * k0, tip: .22, sway: S, glow: .02 }) } }
  const branch = (a: V3, d: V3, l: number, w: number, lvl: number) => { const p = grow(a, d, l, 3, .22, .28, r); limb(o, p, { seg: [7, 4, 3][L], steps: [3, 1, 1][L], cap: 'open', rad: t => w * lerp(1.1, .72, t) * (L === 2 ? 1.3 : 1), lump: L ? undefined : (t, b) => .10 * Math.sin(b * 3 + t * 9), paint: t => { const y = along(p, t)[1]; return { c: 1, tip: .85 - .45 * t, sway: sw(Math.max(0, y)), ao: .75 + .25 * t } } })
    if (lvl) { const n = L === 2 ? 3 : 4; for (let i = 0; i < n; i++) branch(along(p, lerp(.45, 1, i / (n - 1))), dirIn(r, d, 1.25, .45), l * r.range(.52, .78), w * .62, lvl - 1) } tuft(p[3], d, .044 * r.range(.8, 1.2)); if (L < 2 && r() < (lvl ? .5 : .8) * (L ? .5 : 1)) tuft(v3.mad(p[2], dirIn(r, d, 1.4, .9), w), dirIn(r, d, 1.4, .9), .033 * r.range(.8, 1.2)); if (!L && !lvl) tuft(v3.mad(p[1], dirIn(r, d, 1.5, 1), w), dirIn(r, d, 1.4, .9), .026) }
  const n = L === 2 ? 3 : 4; for (let i = 0; i < n; i++) { const a = i / n * TAU + r(); branch([Math.cos(a) * .035, -.05, Math.sin(a) * .035], dirIn(r, [0, 1, 0], .62, .1), r.range(.18, .27), .042, L === 2 ? 1 : 2) }
  return occlude(o, .5, .3, .28)
}
/** Toadstool leather coral: a stout stalk under a pleated cap, its top a pelt of tiny polyps. */
export function leather(seed: number, q: number) {
  const r = rng(seed * 101 + 6), o = new Prop(), L: number = by(q, 0, 1, 2), caps = L === 2 ? 1 : 2
  for (let T = 0; T < caps; T++) {
    const s = T ? .52 : 1, a0 = r() * TAU, ox = T ? Math.cos(a0) * .36 : 0, oz = T ? Math.sin(a0) * .36 : 0, H = (T ? .20 : .27) * r.range(.9, 1.15), ph = r() * 30, fold = r.int(4, 6), lx = (r() - .5) * .12, lz = (r() - .5) * .12, nv = [72, 26, 13][L], nu = [10, 5, 3][L]
    const rim = (a: number) => .37 * s * (1 + .10 * Math.sin(a * 2 + ph) + .06 * Math.sin(a * 3 + ph * 2)), pl = (a: number) => Math.sin(a * fold + ph + 1.3 * Math.sin(a * 2 + ph)) + .4 * Math.sin(a * (fold * 2 + 1) + ph * 3), sway = (y: number) => .09 * Math.max(0, y) * s
    const cap = (k: number, a: number): V3 => { const e = smooth(.30, 1, k), R = k * rim(a) * (1 - .13 * e * pl(a)), y = H + .045 * s - .04 * s * Math.exp(-k * k * 9) + .048 * s * e * e * pl(a) + .03 * s * k * k - .035 * s * smooth(.86, 1, k); return [ox + lx + Math.cos(a) * R, y, oz + lz + Math.sin(a) * R] }
    skin(o, nu, nv, (u, v) => cap(Math.max(u, .003), v * TAU), { wrap: true, flip: true, paint: (u, v, p) => ({ c: .86 + .16 * u, tip: u > .93 ? .5 : L ? .10 : .02, ao: .72 + .28 * smooth(-1, .6, pl(v * TAU) * u + (1 - u)), sway: sway(p[1]) }) })
    skin(o, [7, 4, 2][L], nv, (u, v) => { const a = v * TAU, t = smooth(0, .82, u), e = cap(1, a), k = lerp(.115 * s, 1, Math.pow(t, 1.6)), y = lerp(H - .02, e[1] - .012, Math.pow(t, .8)); return u < .02 ? e : [lerp(ox + lx * .8 + Math.cos(a) * .10 * s, e[0], 1 - (1 - k) * 1) * 1, 0, 0].length ? (u >= .999 ? [ox + lx * .7 + Math.cos(a) * .095 * s, H * .55, oz + lz * .7 + Math.sin(a) * .095 * s] : (() => { const w = 1 - u, f = Math.pow(w, 1.5); return [lerp(ox + lx * .8 + Math.cos(a) * .095 * s, e[0], f), lerp(H * .55, e[1] - .014, Math.pow(w, .55)), lerp(oz + lz * .8 + Math.sin(a) * .095 * s, e[2], f)] as V3 })()) : [0, y, 0] }, { wrap: true, flip: true, paint: (u, _v, p) => ({ c: .82, ao: .75 - .35 * u, tip: 0, sway: sway(p[1]) }) })
    limb(o, [[ox * .8, -.10, oz * .8], [ox * .9 + lx * .3, H * .25, oz * .9 + lz * .3], [ox + lx * .75, H * .62, oz + lz * .75]], { seg: [12, 7, 4][L], steps: [4, 2, 1][L], cap: 'open', rad: t => .10 * s * (1.35 - .45 * t), lump: (t, a) => .07 * Math.sin(a * 5 + t * 3 + ph), paint: t => ({ c: .84, tip: -.55 * (1 - t), ao: .8 - .3 * t }) })
    const m = Math.round([900, 0, 0][L] * s); for (let i = 0; i < m; i++) { const k = Math.sqrt((i + .5) / m) * .965, a = i * 2.39996 + r() * .2, b = cap(k, a), l = r.range(.016, .030) * (L ? 1.3 : 1), S = sway(b[1]) + .015, e: V3 = [b[0] + (r() - .5) * .014 + Math.cos(a) * k * .008, b[1] + l, b[2] + (r() - .5) * .014 + Math.sin(a) * k * .008]; if (L) spike(o, b, e, .011, 3, { c: .9, sway: S }, { tip: .8, sway: S }); else { spike(o, b, e, .0028, 3, { c: .9, sway: S, ao: .8 }, { tip: .1, sway: S }); disc(o, e, v3.norm([e[0] - b[0], l, e[2] - b[2]]), .0058, 6, { c: .72, sway: S }, { c: 1.12, tip: .22, sway: S }) } }
  }
  return occlude(o, .5, .45, .25)
}
/** Finger leather coral: a fleshy cushion that breaks into lobes. */
export function lobo(seed: number, q: number) {
  const r = rng(seed * 103 + 2), o = new Prop(), L: number = by(q, 0, 1, 2), n = 96, ph = r() * 40, step = [1, 1, 7][L], rim = (a: number) => .42 * (1 + .16 * Math.sin(a * 2 + ph) + .12 * Math.sin(a * 3 + ph * 2)), top = (x: number, z: number, k: number) => .20 * (1 - .55 * k * k) * (1 + .7 * n3(x * 4 + ph, 0, z * 4))
  skin(o, [6, 4, 3][L], [24, 14, 8][L], (u, v) => { const a = v * TAU, k = Math.max(u, .003), R = k * rim(a), x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, u > .99 ? -.07 : top(x, z, k) * [.42, .5, .9][L], z] }, { wrap: true, flip: true, paint: u => ({ c: .82, ao: L === 2 ? .9 : .45, tip: -.5 * smooth(.8, 1, u) }) })
  for (let i = 0; i < n; i++) { const k = Math.sqrt((i + r()) / n), a = i * 2.39996 + r() * 1.3, x = Math.cos(a) * k * rim(a), z = Math.sin(a) * k * rim(a), ln = k * k * r.range(.3, 1.1), g = v3.norm([Math.cos(a) * ln + (r() - .5) * .7, 1, Math.sin(a) * ln + (r() - .5) * .7]), h = r.range(.09, .17), e: V3 = [x, Math.max(top(x, z, k) * r.range(.85, 1.25), .04), z], p = grow(v3.mad(e, g, -h), g, h, 3, .1, .25, r), w = r.range(.026, .048), sd = r() * 40, fl = r.range(.38, .95), ax = dirIn(r, g, 1.57, 1.4); if (i % step) continue; const W = w * [1, 1.1, 2.2][L]
    limb(o, p, { seg: [8, 4, 3][L], steps: [3, 1, 1][L], axis: ax, flat: fl, cap: L === 2 ? 'flat' : 'round', rad: t => W * (1.18 - .30 * t), lump: L ? undefined : (t, b) => .12 * Math.sin(b * 3 + t * 5 + sd) + .06 * Math.sin(b * 5 - t * 9), uvs: [1, 2], paint: t => ({ c: .80 + .22 * t, tip: t > .7 ? .38 * smooth(.7, 1, t) : 0, ao: .5 + .5 * t, sway: .16 * t * t * h }) }) }
  return occlude(o, .45, .45, .22)
}
/** Bubble-tip anemone. */
export function anemone(seed: number, q: number) {
  const r = rng(seed * 107), o = new Prop(), L: number = by(q, 0, 1, 2), n = 190, step = [1, 2, 7][L], ph = r() * 20
  skin(o, [4, 2, 2][L], [18, 10, 6][L], (u, v) => { const a = v * TAU, k = .02 + .29 * u * (1 + .08 * Math.sin(a * 3 + ph)); return [Math.cos(a) * k, .035 + .05 * u, Math.sin(a) * k] }, { wrap: true, flip: true, paint: () => ({ c: .55, ao: .4 }) })
  limb(o, [[0, -.14, 0], [0, -.02, 0], [0, .08, 0]], { seg: [16, 8, 5][L], cap: 'open', rad: t => .16 + .13 * t * t, paint: t => ({ c: [1.0, .72, .62], ao: .85 - .35 * t }) })
  for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .5) / n), a = i * 2.39996 + r() * .2, b: V3 = [Math.cos(a) * k * .29, .04 + .04 * k, Math.sin(a) * k * .29], d = v3.norm([Math.cos(a) * k * 1.25 + (r() - .5) * .5, 1.05 - .62 * k, Math.sin(a) * k * 1.25 + (r() - .5) * .5]), l = r.range(.13, .24), p = grow(b, d, l, 5, -.12 * k + .12, .30, r), bulb = r() < .7 ? 1 : 0; if (i % step) continue; const w = .0092 * r.range(.85, 1.2) * [1, 1.6, 3.0][L]
    limb(o, p, { seg: [5, 3, 3][L], steps: [5, 2, 1][L], cap: L ? 'flat' : 'round', rad: t => w * (1.15 - .35 * t + (t > .6 ? bulb * .95 * Math.sin((t - .6) / .4 * 2.5) : 0)), paint: t => ({ c: .60 + .45 * t, tip: smooth(.72, 1, t) * (bulb ? .45 : .7), ao: .3 + .7 * t, sway: .13 * t * t, glow: .05 * smooth(.6, 1, t) }) }) }
  return occlude(o, .35, .2, .30)
}
/** Whip corals: single unbranched wires, springing from one holdfast. */
export function whip(seed: number, q: number) {
  const r = rng(seed * 109), o = new Prop(), L: number = by(q, 0, 1, 2), n = [15, 11, 7][L]
  for (let i = 0; i < n; i++) { const a = r() * TAU, k = r.range(.15, .6), l = r.range(.6, 1.35), p = grow([Math.cos(a) * .05, -.05, Math.sin(a) * .05], v3.norm([Math.cos(a) * k, 1, Math.sin(a) * k]), l, 10, .5, .16, r), w = .0085 * r.range(.8, 1.2) * [1, 1.6, 2.6][L]; limb(o, p, { seg: [5, 3, 3][L], steps: [10, 4, 2][L], cap: 'flat', rad: t => w * (1.1 - .35 * t), uvs: [1, 14], paint: t => ({ c: .78 + .3 * t, tip: smooth(.9, 1, t) * .6 - .7 * smooth(.14, 0, t), sway: .36 * t * t, ao: .6 + .4 * t }) }) }
  return o
}
/** Sea rods: bushy gorgonians, thick as fingers and furred with polyps. */
export function rods(seed: number, q: number) {
  const r = rng(seed * 113 + 4), o = new Prop(), L: number = by(q, 0, 1, 2)
  const branch = (a: V3, d: V3, l: number, w: number, lvl: number) => { const p = grow(a, d, l, 5, .55, .14, r); limb(o, p, { seg: [7, 3, 3][L], steps: [5, 2, 1][L], cap: L ? 'flat' : 'round', rad: t => w * (1.05 - .2 * t) * [1, 1.25, 1.9][L], lump: L ? undefined : (t, b) => .07 * Math.sin(b * 5 + t * 50), uvs: [1, l * 6], paint: t => { const y = Math.max(0, along(p, t)[1]); return { c: .82 + .22 * t, tip: smooth(.86, 1, t) * .6 - .8 * smooth(.12, 0, y), sway: .22 * y * y, ao: .55 + .45 * sat(y * 2) } } }); if (!L) { const m = Math.round(l * 130); for (let i = 0; i < m; i++) { const t = (i + r()) / m, c = along(p, t), e = dirIn(r, v3.norm(v3.sub(p[5], p[0])), 1.57, 1.0), y = Math.max(0, c[1]), S = .22 * y * y, b = v3.mad(c, e, w * .8); spike(o, b, v3.mad(b, e, r.range(.008, .017)), .0036, 3, { c: 1, tip: .1, sway: S }, { tip: .75, sway: S }) } }
    if (lvl) { const n = r.int(2, 3); for (let i = 0; i < n; i++) branch(along(p, lerp(.18, .8, (i + r()) / n)), dirIn(r, d, 1.0, .55), l * r.range(.55, .8), w * .86, lvl - 1) } }
  const n = 5; for (let i = 0; i < n; i++) { const a = i / n * TAU + r(); branch([Math.cos(a) * .03, -.05, Math.sin(a) * .03], v3.norm([Math.cos(a) * .55, 1, Math.sin(a) * .55]), r.range(.42, .62), .0165, L === 2 ? 1 : 2) }
  return occlude(o, .5, .4, .3)
}
/** Feather plumes and glowing sea pens. */
export function plume(seed: number, q: number, glow = 0) {
  const r = rng(seed * 127), o = new Prop(), L: number = by(q, 0, 1, 2), m = [6, 5, 3][L]
  for (let i = 0; i < m; i++) { const a = i / 6 * TAU + r(), l = r.range(.60, 1.1), N = [30, 13, 8][L], ln = r.range(.25, .6), p = grow([Math.cos(a) * .05, -.05, Math.sin(a) * .05], v3.norm([Math.cos(a) * ln, 1, Math.sin(a) * ln]), l, N, .1, .05, r), S = (t: number) => .28 * t * t, cl = r.range(.6, 1.1); limb(o, p, { seg: 3 + (L ? 0 : 1), steps: [10, 4, 2][L], cap: 'flat', rad: t => .0095 * (1.15 - .85 * t) * [1, 1.3, 2][L], paint: t => ({ c: .72, tip: -.6 * smooth(.12, 0, t), sway: S(t) }) })
    for (let j = [3, 2, 1][L]; j <= N; j++) { const t = j / N, d = v3.norm(v3.sub(p[j], p[j - 1])), sd = v3.norm(v3.cross(d, [Math.sin(a), .1, -Math.cos(a)])), w = (.20 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .8) + .015) * r.range(.88, 1.08), c = p[j]
      for (const e of [1, -1]) { const nr = v3.cross(sd, d), mid: V3 = v3.add(v3.mad(c, sd, w * .55 * e), v3.add(v3.mul(d, w * .40), v3.mul(nr, w * .10 * cl))), tip: V3 = v3.add(v3.mad(c, sd, w * e), v3.add(v3.mul(d, w * .95), v3.mul(nr, w * .34 * cl))), g = glow * (.3 + t), W = [.0055, .015, .030][L], P: Paint = { c: .85, sway: S(t), glow: g * .5 }, T: Paint = { c: 1.05, tip: .55, sway: S(t) + .03, glow: g }
        const s = o.count, n = v3.norm(nr); for (const [u, k, pt] of [[c, 1, P], [mid, .8, P], [tip, .25, T]] as [V3, number, Paint][]) { const h = v3.mul(d, W * k); put(o, u[0] - h[0], u[1] - h[1], u[2] - h[2], n[0], n[1], n[2], 0, 0, pt); put(o, u[0] + h[0], u[1] + h[1], u[2] + h[2], n[0], n[1], n[2], 1, 0, pt) } if (L === 2) { o.idx.push(s, s + 1, s + 4) ; o.idx.push(s + 1, s + 5, s + 4) } else for (const k of [0, 2]) o.idx.push(s + k, s + k + 1, s + k + 2, s + k + 1, s + k + 3, s + k + 2) } } }
  return o
}
/** Sea fans: nets grown square to the current, cupped a little, with smaller fans leaning on them. */
export function fan(seed: number, q: number) {
  const r = rng(seed * 137), o = new Prop(), L: number = by(q, 0, 1, 2), n = [9, 4, 2][L], m = seed % 3 === 0 ? 1 : 2
  for (let i = 0; i < m; i++) { const s = i ? r.range(.42, .62) : 1, yaw = i ? r.range(-.5, .5) : 0, ox = i ? r.range(-.30, .30) : 0, oz = i ? .10 : 0, c = r.range(.10, .30), tw = r.range(-.25, .25), ln = r.range(-.12, .16), ph = r() * 9; skin(o, n, n + 1, (u, v) => { const x = (v - .5) * s, y = u * .98 * s - .02, z = c * x * x * 3 * u + ln * y * y + .035 * Math.sin(y * 7 + ph + x * 5) * u + tw * x * y, X = x * Math.cos(yaw) - z * Math.sin(yaw), Z = x * Math.sin(yaw) + z * Math.cos(yaw); return [ox + X, y, oz + Z] }, { uv: (u, v) => [i ? 1 - v : v, u], paint: u => ({ c: .92 + .12 * u, sway: .20 * u * u * s, ao: .62 + .38 * u, tip: .25 * smooth(.6, 1, u) }) }) }
  return o
}

// ------------------------------------------------------------------ sponges
/** One hollow chimney: outside, a soft lip, and down inside where the light still reaches. */
function pipe(o: Prop, L: number, at: V3, top: V3, w: number, sd: number, lip: number, rib = 0, dens = 1) {
  const nu = [15, 7, 4][L], nv = Math.round([18, 9, 5][L] * dens)
  skin(o, nu, nv, (u, v) => { const a = v * TAU, out = u < .74, t = out ? u / .74 : 1 - (u - .74) / .26 * .62, k = w * (out ? .74 + .34 * smooth(0, .75, t) + .07 * Math.sin(t * 8 + sd) + lip * smooth(.88, 1, t) : (u < .78 ? .98 + lip : .74)) * (1 + .06 * Math.sin(a * 2 + t * 4 + sd) + (out ? rib * Math.pow(Math.abs(Math.sin(a * 5.5 + .6 * Math.sin(t * 9 + sd))), .7) : 0) + .05 * n3(Math.cos(a) * 2 + sd, t * 4, Math.sin(a) * 2)), b = t * t * (3 - 2 * t); return [lerp(at[0], top[0], b) + Math.cos(a) * k, lerp(at[1], top[1], t) + (t > .9 ? .025 * Math.sin(a * 3 + sd) * w * 10 : 0), lerp(at[2], top[2], b) + Math.sin(a) * k] },
    { wrap: true, flip: false, uv: (u, v) => [v * 2, u * 4], paint: (u, v) => u > .74 ? { c: lerp(.92, .42, (u - .74) / .26), ao: lerp(.75, .20, (u - .74) / .26), sway: .03 } : { c: .82 + .24 * smooth(.4, .74, u) + .10 * n3(u * 9 + sd, v * 6, 2), tip: smooth(.66, .74, u) * .45 - .75 * smooth(.16, 0, u), sway: .04 * u * u } })
  const p = o.count, c = [lerp(at[0], top[0], .3), lerp(at[1], top[1], .38), lerp(at[2], top[2], .3)] as V3; void p; void c
}
export function tubes(seed: number, q: number) {
  const r = rng(seed * 139), o = new Prop(), L: number = by(q, 0, 1, 2), n = [9, 7, 4][L]; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), d = i ? r.range(.07, .20) : 0, h = r.range(.30, .74) * (i ? 1 : 1.12), ln = r.range(.05, .22), w = r.range(.040, .062) * (L === 2 ? 1.25 : 1); pipe(o, L, [Math.cos(a) * d * .7, -.05, Math.sin(a) * d * .7], [Math.cos(a) * (d + ln), h, Math.sin(a) * (d + ln)], w, r() * 50, .16, .05) }
  return occlude(o, .35, .45, .18)
}
/** Giant barrel sponge: a rough, buttressed urn big enough to sleep in. */
export function barrel(seed: number, q: number) {
  const r = rng(seed * 149 + 3), o = new Prop(), L: number = by(q, 0, 1, 2), s = r() * 40, H = r.range(.78, .96), tilt = (r() - .5) * .16, R = curve([[0, .27], [.22, .385], [.55, .43], [.85, .375], [1, .36]]), nv = [84, 34, 15][L], nu = [22, 11, 5][L], N = 17
  const ridge = (a: number, t: number) => { const w = a * N + 1.4 * Math.sin(t * 5 + s) + 2.2 * n3(Math.cos(a) * 1.7 + s, t * 2.4, Math.sin(a) * 1.7), b = Math.pow(Math.abs(Math.sin(w * .5)), .65); return b * (.75 + .5 * n3(w * .8, t * 7 + s, 2)) }
  skin(o, nu, nv, (u, v) => { const a = v * TAU, out = u < .68, t = out ? u / .68 : 1 - (u - .68) / .32 * .72, lip = 1 + .07 * Math.sin(a * 3 + s) + .05 * n3(Math.cos(a) * 3 + s, 5, Math.sin(a) * 3) * 2, k = out ? R(t) * (.90 + .15 * ridge(a, t)) : R(t) * (u < .72 ? .80 : .70 - .16 * (1 - t)) * (1 + .03 * Math.sin(a * 9 + t * 9)), y = t * H * lerp(1, lip, smooth(.6, 1, t)); return [Math.cos(a) * k + tilt * t * t, y - .06, Math.sin(a) * k] },
    { wrap: true, flip: false, uv: (u, v) => [v * 6, u * 4], paint: (u, v) => { const t = u / .68; if (u > .68) return { c: lerp(.95, .55, (u - .68) / .32), ao: lerp(.80, .26, (u - .68) / .32) }; const b = ridge(v * TAU, t); return { c: .66 + .40 * b, ao: .62 + .38 * b, tip: smooth(.9, 1, t) * .35 - .8 * smooth(.20, 0, t) } } })
  skin(o, 2, Math.round(nv / 3), (u, v) => { const a = v * TAU, k = .245 * (1 - u) + .001; return [Math.cos(a) * k + tilt * .08, .27 * H - .06 - .03 * Math.sin(u * 2), Math.sin(a) * k] }, { wrap: true, flip: false, paint: () => ({ c: .42, ao: .20 }) })
  return o
}
/** Azure vase sponge: a thin cone, its outside folded into a maze of ridges. */
export function vase(seed: number, q: number) {
  const r = rng(seed * 151), o = new Prop(), L: number = by(q, 0, 1, 2), m = [2 + (seed & 1), 2, 1][L]
  for (let i = 0; i < m; i++) { const a0 = r() * TAU, H = i ? r.range(.34, .50) : r.range(.62, .80), W = i ? r.range(.13, .18) : .24, dx = i ? Math.cos(a0) * .27 : 0, dz = i ? Math.sin(a0) * .27 : 0, sd = r() * 40, nv = Math.round([72, 26, 13][L] * (i ? .7 : 1)), nu = [20, 9, 5][L], lx = (r() - .5) * .18, lz = (r() - .5) * .18
    const rg = (a: number, t: number) => { const w = n3(Math.cos(a) * 1.6 + sd, t * 2.4, Math.sin(a) * 1.6) * 2.4; return Math.pow(.5 + .5 * Math.cos(a * 11 + w * 2.6 + Math.sin(t * 17 + sd) * .9), .7) }
    skin(o, nu, nv, (u, v) => { const a = v * TAU, out = u < .66, t = out ? u / .66 : 1 - (u - .66) / .34 * .80, k = lerp(.28, 1, Math.pow(t, .8)) * W * (1 + .08 * Math.sin(a * 2 + sd) + .05 * Math.sin(a * 3 + sd * 2)) + (out ? .024 * rg(a, t) * smooth(0, .15, t) * (W / .24) : -.020), b = t * t; return [dx * (.4 + .6 * t) + lx * b + Math.cos(a) * k, t * H - .05 + .025 * Math.sin(a * 3 + sd) * t, dz * (.4 + .6 * t) + lz * b + Math.sin(a) * k] },
      { wrap: true, flip: false, uv: (u, v) => [v * 5, u * 4], paint: (u, v) => { const t = u / .66, k = rg(v * TAU, t); return u > .66 ? { c: lerp(.9, .45, (u - .66) / .34), ao: lerp(.8, .2, (u - .66) / .34), sway: .015 } : { c: .60 + .42 * k, ao: (.55 + .45 * k) * (.5 + .5 * smooth(0, .3, t)), tip: smooth(.92, 1, t) * .6 - .8 * smooth(.14, 0, t), sway: .015 * t } } }) }
  return o
}
/** Rope sponge: knuckled fingers that fork and sprawl. */
export function rope(seed: number, q: number) {
  const r = rng(seed * 157), o = new Prop(), L: number = by(q, 0, 1, 2)
  const run = (a: V3, d: V3, l: number, w: number, lvl: number) => { const p = grow(a, d, l, 14, .55, .42, r), sd = r() * 60; limb(o, p, { seg: [8, 4, 3][L], steps: [14, 5, 2][L], cap: 'round', rad: t => w * (1.05 - .25 * t) * (1 + .13 * Math.sin(t * l * 24 + sd) + .06 * Math.sin(t * l * 57 + sd)) * [1, 1.1, 1.45][L], lump: L ? undefined : (t, b) => .10 * Math.sin(b * 3 + t * 22 + sd) + .07 * Math.sin(b * 2 - t * 40), uvs: [1, l * 7], paint: t => ({ c: .80 + .22 * t + .08 * Math.sin(t * 30 + sd), tip: smooth(.88, 1, t) * .4 - .8 * smooth(.10, 0, along(p, t)[1]), ao: .7 + .3 * t, sway: .06 * t * t }) }); if (lvl < 1 && L < 2) for (let i = 0; i < 2; i++) if (r() < .8) { const j = r.int(4, 10); run(p[j], dirIn(r, v3.norm(v3.sub(p[j + 1], p[j])), 1.0, .5), l * r.range(.4, .7), w * .86, lvl + 1) } }
  const n = [7, 6, 5][L]; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), k = r.range(.15, 1.3); run([Math.cos(a) * .07, -.05, Math.sin(a) * .07], v3.norm([Math.cos(a) * k, 1, Math.sin(a) * k]), r.range(.42, .95), r.range(.024, .036), 0) }
  return occlude(o, .5, .45, .25)
}
/** Elephant ear sponge: great leathery lobes, pitted with vents. */
export function ear(seed: number, q: number) {
  const r = rng(seed * 163), o = new Prop(), L: number = by(q, 0, 1, 2), m = [5, 4, 3][L], nu = [10, 5, 3][L], nv = [22, 10, 6][L]
  for (let i = 0; i < m; i++) { const a0 = i / m * TAU + r() * .9, span = r.range(1.5, 2.4), H = r.range(.40, .74) * (i ? .82 : 1.05), tilt = r.range(.65, 1.25), sd = r() * 50, ca = Math.cos(a0), sa = Math.sin(a0), P = [...Array(14)].map(() => [r.range(.25, .95), r.range(.08, .92), r.range(.035, .06)])
    skin(o, nu, nv, (u, v) => { const b = (v - .5) * span, e = Math.pow(Math.sin(lerp(.02, .98, v) * Math.PI), .42), k = u * H * e * (1 + .13 * Math.sin(v * 9 + sd) + .07 * Math.sin(v * 23 + sd) + .05 * n3(v * 9 + sd, 1, 1)), x = Math.sin(b) * k, up = Math.cos(b) * k, w = .07 * u * u * Math.sin(v * 8 + sd) + .03 * u * Math.sin(v * 19 + sd * 2) + .10 * u * u + .03 * n3(u * 6 + sd, v * 9, 4), out = .05 + up * Math.cos(tilt) + w; return [ca * out - sa * x, -.05 + up * Math.sin(tilt) + .02 * Math.sin(v * 12 + sd) * u, sa * out + ca * x] },
      { two: L === 2 ? .012 : .017, flip: true, uv: (u, v) => [u * 3, v * 5], paint: (u, v) => { let h = 0; for (const c of P) h = Math.max(h, 1 - Math.hypot((u - c[0]) * .8, v - c[1]) / c[2]); return { c: (.78 + .26 * u + .12 * n3(u * 5 + sd, v * 7, 3)) * (h > 0 && L < 2 ? 1 - .6 * smooth(0, .5, h) : 1), ao: .5 + .5 * smooth(0, .5, u), tip: smooth(.92, 1, u) * .5 - .8 * smooth(.16, 0, u), sway: .035 * u * u } } }) }
  return occlude(o, .35, .4, .25)
}
/** Cushion sponge: a lump with little volcanoes to breathe through. */
export function mound(seed: number, q: number) {
  const r = rng(seed * 167), o = new Prop(), L: number = by(q, 0, 1, 2), ph = r() * 50, V = [...Array(11)].map((_, i) => { const k = Math.sqrt((i + .3) / 11) * 1.15, a = i * 2.39996 + r() * .8; return [Math.sin(k) * Math.cos(a), Math.cos(k), Math.sin(k) * Math.sin(a), r.range(.16, .26)] }), sx = r.range(.8, 1.2)
  skin(o, [30, 13, 6][L], [60, 26, 13][L], (u, v) => { const th = .002 + u * 1.85, a = v * TAU, x = Math.sin(th) * Math.cos(a), y = Math.cos(th), z = Math.sin(th) * Math.sin(a); let k = .42 * (1 + .55 * f3(x * 1.5 + ph, y * 1.5, z * 1.5, 3)); for (const c of V) { const d = Math.hypot(x - c[0], y - c[1], z - c[2]) / c[3]; k += .085 * Math.exp(-d * d * 1.7) - (d < .55 ? .15 * smooth(.55, .30, d) : 0) } return [x * k * sx, y * k * .72, z * k / sx] },
    { wrap: true, flip: true, paint: (u, v, p) => { const th = .002 + u * 1.85, a = v * TAU, x = Math.sin(th) * Math.cos(a), y = Math.cos(th), z = Math.sin(th) * Math.sin(a); let h = 0, e = 0; for (const c of V) { const d = Math.hypot(x - c[0], y - c[1], z - c[2]) / c[3]; h = Math.max(h, smooth(.55, .28, d)); e = Math.max(e, Math.exp(-Math.pow((d - .62) * 5, 2))) } return { c: (.86 + .16 * y) * (1 - .72 * h), ao: 1 - .65 * h, tip: e * .35 - .8 * smooth(.08, -.06, p[1]) } } })
  return occlude(o, .25, .45, .25)
}
/** Venus' flower basket: a woven tube of glass, anchored in the mud by a tuft of hair. */
export function basket(seed: number, q: number) {
  const r = rng(seed * 173), o = new Prop(), L: number = by(q, 0, 1, 2), m = [3, 3, 2][L]
  for (let i = 0; i < m; i++) { const a0 = i * 2.4 + r(), H = r.range(.6, 1) * (i ? .8 : 1.1), W = H * r.range(.13, .17), px = i ? Math.cos(a0) * .26 : 0, pz = i ? Math.sin(a0) * .26 : 0, lx = (r() - .5) * .4, lz = (r() - .5) * .4, nv = [22, 11, 7][L], nu = [14, 6, 3][L], sd = r() * 9
    const S = (u: number, v: number): V3 => { const a = v * TAU, k = W * (.42 + .62 * smooth(0, .55, u) - .12 * smooth(.8, 1, u)) * (1 + .035 * Math.sin(a * 5 + u * 26 + sd)); return [px + lx * u * u + Math.cos(a) * k, u * H, pz + lz * u * u + Math.sin(a) * k] }, c: V3 = [px + lx, H, pz + lz], T = S(1, 0), R = Math.hypot(T[0] - c[0], T[2] - c[2])
    skin(o, nu, nv, S, { wrap: true, flip: false, uv: (u, v) => [v * 1.5, u * H * 2.6], paint: u => ({ c: .85 + .5 * u, ao: .5 + .5 * u, sway: .03 * u, glow: .10 + .14 * u }) }); skin(o, [4, 2, 1][L], nv, (u, v) => { const a = v * TAU, k = R * (1 - .92 * u); return [c[0] + Math.cos(a) * k, H + .05 * H * Math.sin(u * 1.5), c[2] + Math.sin(a) * k] }, { wrap: true, flip: true, uv: (u, v) => [Math.cos(v * TAU) * (1 - u) * .5, Math.sin(v * TAU) * (1 - u) * .5], paint: () => ({ c: 1.3, glow: .22, sway: .03 }) })
    if (L < 2) for (let k = 0; k < [34, 9][L]; k++) { const b = r() * TAU, l = r.range(.05, .13); spike(o, [px + Math.cos(b) * W * .35, .04, pz + Math.sin(b) * W * .35], [px + Math.cos(b) * (W * .5 + l * .6), -.05, pz + Math.sin(b) * (W * .5 + l * .6)], .003, 3, { c: 1.2 }, { c: 1.2 }) } }
  return o
}

// ------------------------------------------------------------------ weed
/** Halimeda: strings of little chalky green coins. */
export function halimeda(seed: number, q: number) {
  const r = rng(seed * 179), o = new Prop(), L: number = by(q, 0, 1, 2), n = [34, 17, 8][L], G = hex(0x5E7A34), Y = hex(0x93A552), O = hex(0xB9B596)
  const coin = (c: V3, up: V3, x: V3, s: number, col: V3, ao: number, sw: number) => { const nr = v3.norm(v3.cross(x, up)), m = L ? 3 : 7, b = o.count; put(o, c[0], c[1], c[2], nr[0], nr[1], nr[2], .5, 0, { c: col, own: 1, ao: ao * .8, sway: sw }); for (let i = 0; i <= m; i++) { const a = -.35 + (Math.PI + .7) * i / m, k = s * (1 + .10 * Math.sin(a * 3)), X = Math.cos(a) * k * .62, Y2 = (.45 + Math.sin(a) * .52) * k, e = nr, w = .25 * Math.cos(a); put(o, c[0] + x[0] * X + up[0] * Y2, c[1] + x[1] * X + up[1] * Y2, c[2] + x[2] * X + up[2] * Y2, e[0] + x[0] * w, e[1] + x[1] * w, e[2] + x[2] * w, i / m, 1, { c: mix3(col, [.8, .85, .6], .16), own: 1, ao, sway: sw }) } for (let i = 0; i < m; i++) o.idx.push(b, b + 1 + i, b + 2 + i) }
  const run = (a: V3, d: V3, k: number, s: number, depth: number, old: number) => { let p = a, e = d; for (let i = 0; i < k; i++) { const x = v3.norm(v3.cross(e, dirIn(r, e, 1.57, .8))), t = (i + depth) / 7, col = mix3(mix3(O, G, smooth(0, .3, t + (r() - .5) * .3 + old)), Y, smooth(.5, 1.1, t)); coin(p, e, x, s * r.range(.8, 1.15), col, .45 + .55 * sat(t), .07 * t * t); p = v3.mad(p, e, s * .92); if (depth < 4 && i === 1 && L < 2 && r() < .75) run(p, dirIn(r, e, .95, .4), k - 1, s * .94, depth + i, old); e = v3.norm(v3.add(dirIn(r, e, .55), [0, .10, 0])) } }
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), k = Math.sqrt(i / n), t = r.range(.2, .9) * (.3 + k); run([Math.cos(a) * k * .10, -.02, Math.sin(a) * k * .10], v3.norm([Math.cos(a) * t, 1, Math.sin(a) * t]), [5, 4, 2][L], [.034, .046, .095][L], 0, r() < .15 ? -.5 : 0) }
  return o
}
/** Peacock weed: chalk-banded fans curled into funnels. */
export function padina(seed: number, q: number) {
  const r = rng(seed * 181), o = new Prop(), L: number = by(q, 0, 1, 2), n = [14, 9, 5][L], A = hex(0x6A5630), B = hex(0xC4B890)
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), k = Math.sqrt(i / n) * .15, sp = r.range(1.6, 3.4), s = r.range(.09, .17) * (L === 2 ? 1.25 : 1), tl = r.range(.45, 1.05), ph = r() * 40, c: V3 = [Math.cos(a) * k, -.01, Math.sin(a) * k]
    skin(o, [13, 4, 1][L], [12, 6, 3][L], (u, v) => { const b = a + (v - .5) * sp, R = Math.pow(u, .9) * s * (1 + .10 * Math.sin(v * 7 + ph) - .12 * Math.pow(Math.abs(v - .5) * 2, 4)), h = R * Math.sin(tl) + .012 * u * Math.sin(v * 17 + ph), e = R * Math.cos(tl) + .2 * u * u * s; return [c[0] + Math.cos(b) * e, c[1] + h, c[2] + Math.sin(b) * e] }, { flip: true, paint: (u, v) => { const w = .5 + .5 * Math.sin(u * 26 + .5 * Math.sin(v * 9 + ph)); return { c: mix3(mix3(A, B, L ? .35 : w * w * (.35 + .5 * u)), hex(0x55552C), .45 * (1 - u)), own: 1, ao: .5 + .5 * u, sway: .08 * u * u } } }) }
  return occlude(o, .3, .3, .35)
}
/** Giant kelp, in metres: long stipes, gas floats and rippled blades reaching for the light. */
export function kelp(seed: number, q: number, H = 13) {
  const r = rng(seed), o = new Prop(), L: number = by(q, 0, 1, 2), m = [4, 4, 2][L], st = hex(0x6E5E22), bl = hex(0x7E7022), tip = hex(0xB59A3A), old = hex(0x5E4E20)
  if (L < 2) for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + r() * .4, R = r.range(.25, .42); limb(o, [[0, .16, 0], [Math.cos(a) * R * .55, .07, Math.sin(a) * R * .55], [Math.cos(a) * R, -.12, Math.sin(a) * R]], { seg: 4 - L, cap: 'open', rad: t => .028 * (1 - .4 * t), paint: () => ({ c: mix3(st, [.03, .03, .02], .3), ao: .6 }) }) }
  const sw = (y: number) => 1.9 * Math.pow(sat(y / H), 1.5)
  for (let i = 0; i < m; i++) { const a = r() * TAU, l = H * r.range(.8, 1.14), n = 22, p: V3[] = []; for (let k = 0; k <= n; k++) { const t = k / n, over = Math.max(0, t * l - H); p.push([Math.cos(a) * (.05 + t * .6) + .22 * Math.sin(t * 7 + i) + over * .9, Math.min(t * l, H * 1.02 + .1 * Math.sin(t * 40)), Math.sin(a) * (.05 + t * .6) + .22 * Math.cos(t * 6 + i * 2)]) }
    limb(o, p, { seg: 3, steps: [18, 7, 3][L], cap: 'open', rad: t => (.015 - .006 * t) * [1, 1.4, 3][L], paint: t => ({ c: st, sway: sw(t * l) }) })
    const B = Math.round(l / [.25, .50, 1.3][L]); for (let k = 2; k < B; k++) { const t = k / B, c = along(p, t), b = k * 2.4 + r() * .9, ln = [1, 1.25, 1.9][L] * lerp(.55, 1.05, r()) * (1 - .3 * t) * (t < .15 ? .7 : 1), wd = .058 * [1, 1.5, 3.4][L] * r.range(.8, 1.2), dr = r.range(-.15, .55) + .35 * t, tw = r() * 3, ph = r() * 9, dx = Math.cos(b), dz = Math.sin(b), S0 = sw(c[1]), bad = r() < .12, col = mix3(bl, tip, r.range(.1, .9) * (.4 + .6 * t))
      if (!L) limb(o, [c, [c[0] + dx * .045, c[1] + .02, c[2] + dz * .045], [c[0] + dx * .10, c[1] + .035, c[2] + dz * .10]], { seg: 4, cap: 'open', rad: u => .006 + .014 * Math.sin(u * 3.1), paint: () => ({ c: tip, sway: S0 }) })
      skin(o, [7, 3, 1][L], [2, 2, 1][L], (u, v) => { const x = u * ln, w = wd * Math.pow(Math.sin(Math.PI * Math.min(Math.pow(u, .55) * .97 + .02, 1)), .8) * (v - .5) * 2 * (bad && u > .6 ? .5 : 1), y = c[1] + .03 + dr * x * .7 - .30 * x * x + .020 * Math.sin(u * 17 + ph) * (v - .5) * 2 + .020 * Math.sin(u * 6 + ph) + (L ? 0 : .02 * (Math.abs(v - .5) * 2)), ca = Math.cos(tw + u * 1.1), sa = Math.sin(tw + u * 1.1); return [c[0] + dx * (.09 + x) - dz * w * ca, y + w * sa, c[2] + dz * (.09 + x) + dx * w * ca] }, { uv: (u, v) => [v, u * 4], paint: u => ({ c: mix3(col, bad ? old : tip, bad ? .5 + .5 * u : .4 * u), sway: S0 + .24 * u }) }) } }
  return o
}

// ------------------------------------------------------------------ small life
/** Sea squirts: a cluster of glassy double-spouted bottles. */
export function tunicate(seed: number, q: number) {
  const r = rng(seed * 191), o = new Prop(), L: number = by(q, 0, 1, 2), n = [15, 9, 5][L]
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), k = Math.sqrt(i / n) * .12, h = r.range(.065, .125) * (L === 2 ? 1.25 : 1), w = h * r.range(.20, .29), ln = r.range(.1, .7), p = grow([Math.cos(a) * k, -.012, Math.sin(a) * k], v3.norm([Math.cos(a) * ln, 1, Math.sin(a) * ln]), h, 8, .1, .12, r), sd = r() * 40, k0 = r.range(.85, 1.15)
    const bottle = (t: number) => t > .97 ? .34 : .62 + .42 * Math.sin(Math.min(t, .75) * 3.0) - .50 * smooth(.55, .86, t) + .10 * smooth(.88, .96, t)
    limb(o, p, { seg: [9, 5, 4][L], steps: [8, 4, 2][L], cap: 'flat', rad: t => w * bottle(t), lump: L ? undefined : (t, b) => .05 * Math.sin(b * 2 + sd + t * 4) + .04 * Math.sin(b * 6) * (1 - t), paint: t => t > .97 ? { c: .12, ao: .4 } : { c: k0 * (.75 + .3 * t), tip: t > .8 ? .6 : 0, ao: .5 + .5 * t, sway: .02 * t } })
    if (!L) { const m = p[5], b = r() * TAU, d: V3 = v3.norm([Math.cos(b), .7, Math.sin(b)]); limb(o, [v3.mad(m, d, w * .6), v3.mad(m, d, w * 1.2), v3.mad(m, d, w * 1.55)], { seg: 7, cap: 'flat', rad: t => w * (t > .9 ? .40 : .42), paint: t => t > .9 ? { c: .14, ao: .4 } : { c: k0, tip: .5 } }) } }
  return occlude(o, .3, .4, .35)
}
/** Button polyps: a mat of little suns. */
export function zoa(seed: number, q: number) {
  const r = rng(seed * 193), o = new Prop(), L: number = by(q, 0, 1, 2), n = [74, 32, 11][L], C = [[0x6E7A3C, 0xB8A860, 0x3E4A24], [0x8A5E3C, 0xC89A5E, 0x4E2E1C], [0x5E7A62, 0xA8C094, 0x2E4434], [0x7A5464, 0xC0A0A4, 0x4A2C38]][seed % 4].map(hex) as V3[], rim = (a: number) => .19 * (1 + .18 * Math.sin(a * 3 + seed) + .1 * Math.sin(a * 5 + seed * 2)), H = (x: number, z: number, k: number) => .034 * (1 - k * k) + .012 * n3(x * 14, seed, z * 14)
  skin(o, [4, 2, 2][L], [18, 9, 6][L], (u, v) => { const a = v * TAU, k = Math.max(u, .003), x = Math.cos(a) * k * rim(a), z = Math.sin(a) * k * rim(a); return [x, u > .99 ? -.03 : H(x, z, k), z] }, { wrap: true, flip: true, paint: () => ({ c: mix3(C[2], C[0], L === 2 ? .7 : .25), own: 1, ao: L === 2 ? .9 : .6 }) })
  for (let i = 0; i < n; i++) { const k = Math.sqrt((i + r() * .8) / n) * .97, a = i * 2.39996 + r() * .6, x = Math.cos(a) * k * rim(a), z = Math.sin(a) * k * rim(a), s = r.range(.013, .021) * [1, 1.45, 2.6][L], nn = v3.norm([(r() - .5) * .8 + Math.cos(a) * k * .6, 1, (r() - .5) * .8 + Math.sin(a) * k * .6]), c = v3.mad([x, H(x, z, k), z], nn, r.range(.006, .020)), kk = r.range(.82, 1.18), pale = v3.mul(C[1], kk), body = v3.mul(C[0], kk)
    disc(o, c, nn, s * (L ? 1 : 1.25), L ? 5 : 9, { c: v3.mul(C[2], kk), own: 1, ao: .7, sway: .01 }, { c: body, own: 1, ao: .9, sway: .012 }); if (!L) disc(o, v3.mad(c, nn, .003), nn, s * .78, 7, { c: v3.mul(C[2], kk * 1.3), own: 1, sway: .01 }, { c: pale, own: 1, sway: .012 }) }
  return o
}
export function urchin(seed: number, q: number) {
  const r = rng(seed * 197), o = new Prop(), L: number = by(q, 0, 1, 2), n = [170, 70, 34][L]; skin(o, [5, 3, 2][L], [12, 8, 5][L], (u, v) => { const th = u * 2.7 + .01; return [Math.sin(th) * Math.cos(v * TAU) * .20, Math.cos(th) * .15 + .13, Math.sin(th) * Math.sin(v * TAU) * .20] }, { wrap: true, flip: true, paint: () => ({ c: .6 }) })
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.45, a = i * 2.39996, k = Math.sqrt(1 - y * y), d = dirIn(r, [k * Math.cos(a), y, k * Math.sin(a)], .22), b: V3 = [d[0] * .18, d[1] * .14 + .13, d[2] * .18], l = r.range(.40, .92) * (r() < .1 ? .4 : 1); spike(o, b, v3.mad(b, d, l), .0085 * [1, 1.6, 2.6][L], 3, { c: .8 }, { c: 1.4, sway: .02 }) }
  return o
}
export function star(seed: number, q: number) {
  const r = rng(seed * 199), o = new Prop(), L: number = by(q, 0, 1, 2), arm = [...Array(5)].map(() => r.range(.82, 1.08)), bend = [...Array(5)].map(() => r.range(-.35, .35)), nv = [70, 30, 20][L]
  skin(o, [6, 3, 2][L], nv, (u, v) => { const a = v * TAU, i = Math.floor(v * 5 + .5) % 5, k = Math.pow(Math.abs(Math.cos(a * 2.5)), 1.9), R = (.12 + .38 * k * arm[i]) * Math.max(u, .003), b = a + bend[i] * k * u * u * .5, h = .080 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - .5 * u * k) + .010; return [Math.cos(b) * R, h, Math.sin(b) * R] }, { wrap: true, flip: true, uv: (u, v) => [u * 2, v * 8], paint: (u, v) => ({ c: .82 + .3 * Math.max(0, Math.sin(u * 19) * Math.sin(v * 80)), tip: L ? 0 : .5 * smooth(.6, 1, Math.sin(u * 21) * Math.sin(v * 94)), ao: 1 - .4 * smooth(.8, 1, u) }) })
  return o
}
/** Giant clam: fluted shell, electric mantle. The pearl sits inside. */
export function clam(_seed: number, q: number, open = .42) {
  const o = new Prop(), L: number = by(q, 0, 1, 2), nv = [64, 28, 14][L], nu = [12, 5, 3][L], edge = (v: number) => .5 + .5 * Math.cos(v * TAU * 5)
  for (const s of [1, -1]) {
    const S = (u: number, v: number): V3 => { const a = (v - .5) * Math.PI * 1.02, prof = Math.pow(Math.max(Math.cos(a), 0), .72), fl = (edge(v) - .5) * u * u, x = Math.sin(a) * .52 * (.35 + .65 * u), up = u * .40 * prof * (1 + .12 * fl) + .02, th = lerp(1.25, open, u), bow = Math.sin(u * Math.PI * .52) * .20, scute = L ? 0 : .012 * Math.pow(Math.max(0, Math.sin(u * 38)), 6) * edge(v); return [x * Math.pow(u, .35), -.09 + up * Math.cos(th * .55) + fl * .035, s * (bow * (1 + .28 * fl) * prof + .012 + up * Math.sin(open) * .75 * u + scute)] }
    skin(o, nu, nv, (u, v) => S(Math.max(u, .004), v), { flip: s < 0, two: .008, uv: (u, v) => [v * 3, u * 2], paint: (u, v) => ({ c: mix3([.36, .32, .24], [.80, .76, .66], u * .7 + .3 * edge(v)), own: 1, ao: .3 + .7 * u }) })
    skin(o, [7, 3, 2][L], nv, (u, v) => { const e = S(.93, v); return [e[0] * (1 - .10 * u), e[1] + .018 * Math.sin(u * 3) - .035 * u * u + .010 * Math.sin(v * 60) * (1 - u), e[2] * (1.06 - .86 * u)] }, { flip: s > 0, paint: (u, v) => { const sp = smooth(.1, .7, n3(v * 34, u * 7, s * 3) * 2 + .3), rim = smooth(.22, 0, u); return { c: mix3(mix3([.10, .085, .05], [.03, .36, .42], sp), [.30, .55, .62], rim * .7), own: 1, glow: .08 + .14 * sp, sway: .008 } } })
  }
  return o
}
