import { fbm2, noise2, type RNG } from '../core/math'

type W = [id: string, weight: number, lo: number, hi: number]
const draw = (r: RNG, l: W[]): [string, number] => { let t = 0; for (const e of l) t += e[1]; let k = r() * t; for (const e of l) if ((k -= e[1]) <= 0) return [e[0], e[2] + (e[3] - e[2]) * Math.pow(r(), 1.5)]; const e = l[l.length - 1]; return [e[0], e[2]] }
/* Who lives where, as on a real reef. Sizes are scale factors; most colonies are small and a few are old and large. */
// wave-beaten shallows: stout, low and encrusting
const CREST: W[] = [['elkhorn', 5, .65, 1.76], ['bush', 9, .42, 1.35], ['pocillo', 10, .60, 1.62], ['encrust', 8, .62, 1.96], ['massive', 4, .48, 1.60], ['favia', 4, .43, 1.26], ['brain', 2, .50, 1.40], ['lobo', 3, .59, 1.43], ['zoa', 6, .94, 2.34], ['halimeda', 4, .78, 1.80], ['padina', 5, .78, 1.92], ['filmA', 3, .47, 1.30], ['finger', 2, .48, 1.22]]
// thickets where staghorn has won
const THICKET: W[] = [['staghorn', 26, .70, 2.32], ['bush', 9, .48, 1.49], ['table', 4, .74, 2.10], ['pocillo', 4, .60, 1.49], ['finger', 2, .60, 1.49], ['encrust', 2, .62, 1.54], ['halimeda', 3, .90, 1.92], ['lettuce', 2, .59, 1.43]]
// terraces of tables
const TERRACE: W[] = [['table', 13, .68, 2.94], ['bush', 13, .48, 1.62], ['pocillo', 7, .60, 1.62], ['plates', 5, .59, 1.69], ['encrust', 6, .62, 2.10], ['staghorn', 5, .64, 1.74], ['favia', 4, .50, 1.40], ['massive', 3, .54, 1.76], ['lobo', 3, .59, 1.43], ['fungia', 3, .70, 1.50], ['zoa', 3, .94, 2.08]]
// old, sheltered boulder ground
const BOULDERS: W[] = [['massive', 10, .61, 3.04], ['brain', 7, .50, 2.10], ['favia', 9, .50, 1.96], ['finger', 9, .60, 1.89], ['encrust', 6, .62, 2.10], ['lettuce', 5, .59, 1.69], ['bubble', 3, .71, 1.69], ['hammer', 4, .71, 1.82], ['fungia', 5, .70, 1.60], ['lobo', 5, .59, 1.69], ['leather', 5, .56, 1.56], ['pocillo', 3, .60, 1.35], ['mound', 3, .30, .90], ['tunicate', 3, .70, 1.40], ['rods', 3, .50, 1.10], ['halimeda', 3, .78, 1.68]]
// soft coral gardens in the lee
const GARDEN: W[] = [['leather', 9, .50, 1.68], ['lobo', 10, .59, 1.82], ['rods', 6, .50, 1.20], ['plume', 4, .45, .95], ['fanA', 3, .60, 1.30], ['hammer', 4, .71, 1.82], ['bubble', 3, .71, 1.69], ['finger', 6, .60, 1.62], ['lettuce', 5, .59, 1.69], ['plates', 5, .59, 1.69], ['zoa', 6, .94, 2.34], ['tubes', 2, .50, 1.00], ['mound', 3, .30, .90], ['filmA', 4, .47, 1.43], ['favia', 4, .50, 1.54], ['encrust', 5, .62, 1.82], ['soft', 2, .50, 1.00], ['padina', 4, .78, 1.80], ['fungia', 3, .70, 1.40], ['anemone', 1, .70, 1.20], ['barrel', 1, .40, .90]]
// steep faces and overhangs, and everything below the reach of strong light
const WALL: W[] = [['fanA', 9, .70, 2.20], ['fanB', 9, .70, 2.20], ['soft', 12, .60, 1.60], ['tubes', 5, .60, 1.40], ['rope', 5, .50, 1.20], ['ear', 5, .50, 1.40], ['vase', 4, .50, 1.10], ['barrel', 5, .50, 1.60], ['mound', 5, .35, 1.00], ['filmA', 8, .59, 1.95], ['whip', 5, .70, 1.60], ['plates', 7, .71, 2.21], ['lettuce', 3, .59, 1.56], ['encrust', 6, .62, 2.10], ['rods', 3, .60, 1.20], ['plume', 3, .50, 1.00], ['tunicate', 5, .80, 1.60], ['halimeda', 3, .90, 1.80], ['massive', 2, .68, 1.92]]
const DEEP: W[] = [['glowpen', 40, .50, 1.30], ['whip', 15, .60, 1.20], ['basket', 20, .50, 1.10], ['mound', 4, .40, .90], ['boulder', 14, .25, 1.10]]

/** Which coral wants to live here, and how big? Depth, slope and drifting neighbourhoods decide. */
export function pick(r: RNG, x: number, y: number, z: number, ny: number): [string, number] {
  const d = -y; if (d > 85) return draw(r, DEEP); if (ny < .55 || d > 30) return draw(r, WALL)
  if (d > 20 && r() < (d - 20) / 12) return draw(r, WALL); if (d < 4.2 + noise2(x * .09, z * .09) * 1.6) return draw(r, CREST)
  // the borders between neighbourhoods are frayed: patches of one kind trail off into the next
  const a = fbm2(x * .050, z * .050, 3) + (r() - .5) * .16, b = noise2(x * .043 + 40, z * .043) + (r() - .5) * .2
  return draw(r, a > .13 ? THICKET : a < -.17 ? TERRACE : b > .06 ? BOULDERS : GARDEN)
}
