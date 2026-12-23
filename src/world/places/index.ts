import { PLACES } from '../height'
import { Group, type Mesh } from 'three'
import type { Ctx, Stage } from './kit'
import { makeBrine } from './brine'
import { makeCourt } from './court'
import { makeDeep } from './deep'
import { makePlane } from './plane'
import { makeSpa } from './spa'
import { makeVault } from './vault'
import { makeVents } from './vents'

export const MAKERS: Record<string, (k: Ctx) => Stage> = { vents: makeVents, court: makeCourt, vault: makeVault, brine: makeBrine, plane: makePlane, spa: makeSpa, deep: makeDeep }
/** Landmarks worth a detour. */
export function makePlaces(k: Ctx, only?: string[]) {
  const group = new Group(), casters: Mesh[] = [], stages: Record<string, Stage> = {}, ms: Record<string, number> = {}
  for (const id in MAKERS) { if (only && !only.includes(id)) continue; const t = performance.now(), s = MAKERS[id](k); stages[id] = s; group.add(s.group); casters.push(...s.casters); ms[id] = Math.round(performance.now() - t) }
  return { group, casters, stages, ms }
}
export type Places = ReturnType<typeof makePlaces>

/** Ground each place keeps for itself: nothing is strewn here at random. */
const ROOM: [keyof typeof PLACES, number][] = [['vault', 49], ['court', 29], ['plane', 21], ['spa', 20], ['brine', 37], ['vents', 30]]
export const taken = (x: number, z: number, pad = 0) => { for (const [k, r] of ROOM) { const dx = x - PLACES[k].x, dz = z - PLACES[k].z, R = r + pad; if (dx * dx + dz * dz < R * R) return true } return false }
