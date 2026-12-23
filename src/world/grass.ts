import { Group, Vector3, type PerspectiveCamera } from 'three'
import { fbm2, noise2, rng, smooth, TAU } from '../core/math'
import { hex, mix3, Prop, put, v3, type V3 } from './coralkit'
import { SEABED, type Field } from './height'
import { cellSeed, facing, makeCover, stand } from './groundcover'
import { propMaterials } from './propmat'
import { Stream, type Emit } from './stream'
import { TILES, type Tiles } from './tiles'

/** A shoot or two of turtle grass: strap leaves from one sheath, older ones leaning out and curling over. Leaves are about one unit long. */
function tuft(n: number, seg: number, wd: number, seed: number) {
  const r = rng(seed), o = new Prop()
  for (let i = 0; i < n; i++) {
    const s = Math.floor(i / 4), a0 = s * 2.4 + 1, bx = Math.cos(a0) * .20 * (s ? 1 : .2), bz = Math.sin(a0) * .20 * (s ? 1 : .2), yaw = r() * TAU, dx = Math.cos(yaw), dz = Math.sin(yaw), l = r.range(.55, 1.12), lean = r.range(.08, .5), curl = r.range(.2, 1.15) * l, w = wd * r.range(.8, 1.2), tw = r.range(-.8, .8), age = r(), k = r.range(.85, 1.15), b = o.count
    for (let j = 0; j <= seg; j++) { const t = j / seg, th = lean + curl * t * t, x = l * (lean * t + curl * t * t * t * .42), y = l * t * (1 - .5 * lean * lean - .22 * curl * curl * t * t), c = Math.cos(tw * t), e = Math.sin(tw * t), sx = -dz * c + dx * e * .6, sz = dx * c + dz * e * .6, ww = w * (j === seg ? .35 : 1 - .15 * t), n: V3 = v3.norm([-dx * Math.cos(th), Math.sin(th) + .15, -dz * Math.cos(th)])
      for (const q of [-1, 1]) put(o, bx + dx * x + sx * ww * q, y - .03, bz + dz * x + sz * ww * q, n[0], n[1], n[2], q * .5 + .5, t, { c: k, ao: .28 + .72 * Math.pow(t, .7), sway: .42 * Math.pow(t, 1.5), tip: age }) }
    for (let j = 0; j < seg; j++) { const p = b + j * 2; o.idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) }
  }
  return o
}
/** Seagrass meadows and the undergrowth of the reef, grown around the camera. */
export function makeGrass(f: Field, density: number, tiles: Tiles | undefined = TILES.last) {
  const R = 44, N = 14 * density, A = hex(0x55662E), B = hex(0x87904C), D = hex(0x8A7846), mat = tiles && propMaterials({ tex: 'grass', ts: 1, bump: 0, rough: .6, trans: .85, life: 0, two: true, fade: [R * .7, R], thin: [7, 13, .3] }, tiles).color
  const gen = (x0: number, z0: number, C: number, emit: Emit) => {
    if (f.mask(x0 + C / 2, z0 + C / 2)[2] < -.3) return; const r = rng(cellSeed(x0, z0, 3)), n = new Vector3()
    for (let i = 0, m = N * C * C; i < m; i++) {
      const x = x0 + r() * C, z = z0 + r() * C, k = r(), sd = r(), pl = f.mask(x + (r() - .5) * 1.1, z + (r() - .5) * 1.1)[2]; if (pl < .02) continue
      // thick in the middle, broken into patches and blow-outs toward the edge
      const g = fbm2(x * .16, z * .16, 4), den = smooth(.02, .50, pl + g * .4) * (1 - .6 * smooth(.25, .5, noise2(x * .13 + 40, z * .13))); if (k > den) continue
      f.surface(x, z, n); const px = n.x, py = n.y, pz = n.z; if (py > -.9 || py < -60) continue; facing(f, x, z, .25, n); if (n.y < .6) continue
      const h = (.17 + .36 * smooth(0, .9, den) * (.55 + .9 * (.5 + noise2(x * .11 + 9, z * .11)))) * r.range(.75, 1.2), q = noise2(x * .23 + 3, z * .23) * .9 + r() * .7, c = mix3(mix3(A, B, q < 0 ? 0 : q > 1 ? 1 : q), D, r() < .16 ? .7 : .08), l = r.range(.8, 1.15)
      emit(0, px, py, pz, h, stand(n, .6, r() * TAU), [c[0] * l, c[1] * l, c[2] * l], sd)
    }
  }
  const geo = [tuft(11, 6, .0135, 3), tuft(9, 3, .019, 3), tuft(7, 2, .048, 3)].map(o => o.build()), meadow = mat && new Stream([{ geo, mat, band: [[4.5, 1], [13, 1], [R, .3]] }], 5, R, gen), cover = tiles && makeCover(f, tiles, density), group = new Group()
  if (meadow) group.add(meadow.group); if (cover) group.add(cover.group)
  return { group, meadow, cover, update(cam: Vector3, view: PerspectiveCamera | undefined = SEABED.view) {
    if (meadow) { let g = 0; for (let i = 0; i < 9; i++) { const a = i * .785, d = i ? 30 : 0; g = Math.max(g, f.mask(cam.x + Math.cos(a) * d, cam.z + Math.sin(a) * d)[2]) } meadow.group.visible = g > .02 && cam.y - f.at(cam.x, cam.z) < 34 && cam.y < 3; if (meadow.group.visible) meadow.update(cam, view) }
    cover?.update(cam, view) } }
}
