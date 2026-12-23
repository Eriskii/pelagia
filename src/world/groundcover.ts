import { PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { fbm2, noise2, rng, sat, smooth, TAU, type RNG } from '../core/math'
import type { Field } from './height'
import { hex } from './coralkit'
import { MINIS } from './minis'
import { propMaterials } from './propmat'
import { doorstep } from './gate'
import { Stream, type Emit, type Sort } from './stream'
import type { Tiles } from './tiles'
export { shell } from './minis'

/** The patch of a camera-centred grid that can be seen: returns first cell and size, so nothing is spent on what is behind you. */
export function viewCells(p: Vector3, cam: PerspectiveCamera | undefined, sp: number, R: number, o: { x: number; z: number; w: number; h: number }) {
  const cx = Math.floor(p.x / sp), cz = Math.floor(p.z / sp), n = Math.ceil(R / sp); let x0 = -n, x1 = n, z0 = -n, z1 = n
  if (cam) { // bounding box, on the ground, of the view cone cut off at R (padded for blades and stones that lean in)
    cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect; let ax = 0, bx = 0, az = 0, bz = 0
    if (Math.abs(e[9]) < .75) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const dx = e[0] * tx * sx + e[4] * ty * sy - e[8], dz = e[2] * tx * sx + e[6] * ty * sy - e[10], l = Math.hypot(dx, dz) || 1, k = R * 1.25 / l; ax = Math.min(ax, dx * k); bx = Math.max(bx, dx * k); az = Math.min(az, dz * k); bz = Math.max(bz, dz * k) } else { ax = az = -R; bx = bz = R }
    const pad = 1.2; x0 = Math.max(-n, Math.floor((ax - pad) / sp)); x1 = Math.min(n, Math.ceil((bx + pad) / sp)); z0 = Math.max(-n, Math.floor((az - pad) / sp)); z1 = Math.min(n, Math.ceil((bz + pad) / sp)) }
  o.x = cx + x0; o.z = cz + z0; o.w = x1 - x0; o.h = z1 - z0; return o
}

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _n = new Vector3(), _u = new Vector3(), _q = new Quaternion(), _y = new Quaternion(), UP = new Vector3(0, 1, 0)
/** Which way the drawn ground faces, over a stance of e metres. */
export const facing = (f: Field, x: number, z: number, e: number, n: Vector3) => { f.surface(x + e, z, _a).sub(f.surface(x - e, z, _b)); f.surface(x, z + e, _c).sub(f.surface(x, z - e, _d)); return n.crossVectors(_c, _a).normalize() }
export const stand = (n: Vector3, align: number, yaw: number) => _q.setFromUnitVectors(UP, _u.copy(UP).lerp(n, align).normalize()).multiply(_y.setFromAxisAngle(UP, yaw))
export const cellSeed = (x: number, z: number, k: number) => ((Math.round(x * 4) * 73856093) ^ (Math.round(z * 4) * 19349663) ^ (k * 83492791)) >>> 0

type W = [k: number, w: number, lo: number, hi: number]
const K = Object.fromEntries(MINIS.map((m, i) => [m.id, i])) as Record<string, number>, w = (id: string, p: number, lo: number, hi: number): W => [K[id], p, lo, hi]
// sizes are widths in metres
const SUNLIT = [w('twigs', 7, .12, .42), w('knobs', 7, .10, .34), w('digits', 5, .12, .40), w('cups', 6, .10, .42), w('lobes', 5, .12, .50), w('sheet', 6, .12, .42), w('smear', 4, .10, .36), w('shelf', 3, .14, .42), w('suns', 6, .12, .34), w('jugs', 2, .08, .18), w('coins', 8, .12, .30), w('ribbon', 13, .10, .26), w('feather', 5, .10, .24), w('vents', 3, .12, .34)]
const SHADED = [w('smear', 12, .10, .42), w('vents', 8, .12, .42), w('jugs', 7, .08, .22), w('feather', 9, .12, .32), w('sheet', 6, .12, .42), w('shelf', 6, .16, .50), w('coins', 7, .12, .32), w('cups', 3, .10, .34), w('lobes', 2, .12, .40), w('ribbon', 4, .10, .22), w('suns', 3, .10, .26)]
const choose = (r: RNG, l: W[], bias: number) => { let t = 0; for (let i = 0; i < l.length; i++) t += l[i][1] * (1 + 2.6 * sat(Math.sin(bias * 9 + i * 2.4) - .35)); let k = r() * t; for (let i = 0; i < l.length; i++) if ((k -= l[i][1] * (1 + 2.6 * sat(Math.sin(bias * 9 + i * 2.4) - .35))) <= 0) return l[i]; return l[0] }

/** Everything small that covers bare rock and gathers on open bottom: young colonies, films, tufts, sponges, stones, broken coral, shells. */
export function makeCover(f: Field, t: Tiles, density: number) {
  const R = 21, sorts: Sort[] = MINIS.map(m => ({ geo: [0, 1, 2].map(q => m.mesh(q).build()), mat: propMaterials({ ...m.look, fade: [R * .72, R], thin: [70, 92, -1] }, t).color, band: [], size: [9, 26, 92] }))
  const pal = MINIS.map(m => m.col.map(hex)), N = 36 * density
  const gen = (x0: number, z0: number, C: number, emit: Emit) => {
    const r = rng(cellSeed(x0, z0, 7)), h = [f.at(x0, z0), f.at(x0 + C, z0), f.at(x0, z0 + C), f.at(x0 + C, z0 + C)], hi = Math.max(...h), steep = smooth(.5, 1.6, (hi - Math.min(...h)) / C); if (hi < -170) return
    for (let i = 0, n = N * C * C * (1 + 1.2 * steep); i < n; i++) {
      const x = x0 + r() * C, z = z0 + r() * C, k = r(), sd = r(), m = f.mask(x + (r() - .5) * .8, z + (r() - .5) * .8), rock = smooth(.38, .62, m[0]), drift = noise2(x * .17, z * .17) * .7 + noise2(x * .61 + 9, z * .61) * .3
      if (r() < rock) { // hard ground: crowded in places, grazed bare in others
        const cl = fbm2(x * .33 + 5, z * .33, 3), keep = (.17 + .38 * Math.max(m[1], steep * .8)) * (.45 + 1.5 * smooth(-.25, .35, cl)); if (k > keep * (1 + 4 * steep)) continue
        f.surface(x, z, _n); const px = _n.x, py = _n.y, pz = _n.z; if (py > -.5 || doorstep(px, pz)) continue; facing(f, x, z, .10, _n); const ny = _n.y; if (ny < .03 || k > keep / Math.max(ny, .2)) continue // a wall has more face than its plan shows
        const deep = smooth(-26, -60, py); if (r() < deep * .45) continue
        const e = choose(r, ny < .55 || r() < .15 + .85 * smooth(-14, -30, py) ? SHADED : SUNLIT, noise2(x * .21, z * .21) + noise2(x * .8, z * .8) * .5); let s = e[2] + (e[3] - e[2]) * Math.pow(r(), 2.4); const c = pal[e[0]][Math.min(pal[e[0]].length - 1, Math.floor(sat(.5 + noise2(x * .35 + e[0] * 7, z * .35) * .8 + (r() - .5) * .5) * pal[e[0]].length))], l = r.range(.78, 1.16)
        const flat = e[0] === K.sheet || e[0] === K.smear || e[0] === K.suns, a = flat ? .98 : e[0] === K.ribbon || e[0] === K.coins || e[0] === K.feather ? .5 : .8, sink = flat ? .035 : .06
        if (flat) { // a film lies on what it grows over: it shrinks to fit a crest or a crack rather than bridge it
          let w = 0; for (let j = 0; j < 4; j++) { f.surface(x + (j < 2 ? (j ? -.42 : .42) * s : 0), z + (j < 2 ? 0 : (j > 2 ? -.42 : .42) * s), _c); w = Math.max(w, Math.abs((_c.x - px) * _n.x + (_c.y - py) * _n.y + (_c.z - pz) * _n.z)) } if (w > .13 * s) s *= .13 * s / w; if (s < .07) continue }
        _y.set(0, 0, 0, 1); emit(e[0], px - _n.x * sink * s, py - _n.y * sink * s, pz - _n.z * sink * s, s, stand(_n, a, r() * TAU), [c[0] * l * r.range(.93, 1.07), c[1] * l, c[2] * l * r.range(.93, 1.07)], sd)
      } else { // loose bottom: broken things gather at the foot of rock and in drifts
        const foot = smooth(.03, .16, m[0]) * (1 - smooth(.45, .75, m[0])), pat = smooth(-.3, .4, noise2(x * .43 + 3, z * .43)), dr = smooth(-.05, .4, drift); let id: string, s: number; const u = r()
        const ps = foot * .34 * pat + dr * .012 + .0012, pt = (foot * (.16 + .30 * pat) + dr * .07 * smooth(0, .2, m[1] + m[0] * .5 + .08) + .002), ph = .007 + .016 * dr
        if (k < ps) { id = u < .5 ? 'stoneA' : 'stoneB'; s = .035 + .19 * Math.pow(r(), 3.4) * (1 + .7 * foot) } else if (k < ps + pt) { id = 'stick'; s = .06 + .15 * Math.pow(r(), 2) } else if (k < ps + pt + ph) { id = 'shell'; s = .03 + .08 * Math.pow(r(), 2.2) } else continue
        f.surface(x, z, _n); const px = _n.x, py = _n.y, pz = _n.z; if (py > -.35 || id === 'stick' && py < -55) continue; facing(f, x, z, .09, _n); if (_n.y < .6) continue; _n.x += (r() - .5) * .5; _n.z += (r() - .5) * .5; _n.normalize()
        const c = pal[K[id]][r.int(0, pal[K[id]].length - 1)], l = r.range(.8, 1.12); emit(K[id], px, py - .06 * s, pz, s, stand(_n, 1, r() * TAU), [c[0] * l, c[1] * l, c[2] * l], sd)
      }
    }
  }
  const st = new Stream(sorts, 4, R, gen)
  return { group: st.group, stream: st, update(p: Vector3, cam?: PerspectiveCamera) { let hi = -1e9; for (let i = 0; i < 9; i++) { const a = i * .785, d = i ? R * .7 : 0; hi = Math.max(hi, f.at(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d)) } st.group.visible = p.y < 1 && p.y - hi < R; if (st.group.visible) st.update(p, cam) } }
}
