import { BufferGeometry } from 'three'
import type { FishLook, RigKind } from './kit/material'
import { whaleSharkMesh, whaleSharkPaint } from './heroes/whaleShark'
import { mantaMesh, mantaPaint } from './heroes/manta'
import { molaMesh, molaPaint } from './heroes/mola'
import { REEF } from './species/reef'
import { PELAGIC } from './species/pelagic'
import { CHARACTER } from './species/character'
import { SPECIAL } from './species/special'
import { CEPHALOPODS } from './species/cephalopods'
import { CRUSTACEANS } from './species/crustaceans'
import { BENTHIC } from './species/benthic'
import type { JellyKind } from './jelly'

export interface Species {
  id: string; name: string; latin: string
  size: number                         // metres, along the model's unit axis
  rig: RigKind
  mesh: (q: number) => BufferGeometry
  paint: string
  tex: [number, number]                // texture aspect as a multiple of the base size
  look: FishLook
  hero?: boolean
  jelly?: JellyKind                    // drawn as glass by jelly.ts instead of from a mesh and paint
}
const jelly = (id: string, name: string, latin: string, size: number, kind: JellyKind): Species => ({ id, name, latin, size, rig: 'jelly', jelly: kind, mesh: () => new BufferGeometry(), paint: '', tex: [1, 1], look: { wave: [0, 0, 0, 0], fins: [0, 0, 0, 0] } as unknown as FishLook })
export const JELLIES: Species[] = [jelly('jelly', 'Moon jelly', 'Aurelia aurita', .42, 'moon'), jelly('nettle', 'Sea nettle', 'Chrysaora fuscescens', .46, 'nettle'), jelly('comb', 'Comb jelly', 'Bolinopsis infundibulum', .16, 'comb')]
export const SPECIES: Record<string, Species> = {
  whaleshark: { id: 'whaleshark', name: 'Whale shark', latin: 'Rhincodon typus', size: 11, rig: 'shark', mesh: whaleSharkMesh, paint: whaleSharkPaint, tex: [1, 1], hero: true,
    look: { wave: [.004, -.02, .085, 5.2], fins: [.05, .5, .3, 0], detail: [70, 42, .10, .05], sheen: .08 } },
  manta: { id: 'manta', name: 'Giant manta ray', latin: 'Mobula birostris', size: 6, rig: 'ray', mesh: mantaMesh, paint: mantaPaint, tex: [2, 2], hero: true,
    look: { wave: [.62, 1.15, 2.2, .085], fins: [0, 0, 0, 6.2], detail: [60, 60, .08, .08], sheen: .04 } },
  mola: { id: 'mola', name: 'Ocean sunfish', latin: 'Mola mola', size: 2.6, rig: 'mola', mesh: molaMesh, paint: molaPaint, tex: [1, 1], hero: true,
    look: { wave: [.55, .75, .55, 0], fins: [.35, 2.0, 0, 0], detail: [22, 15, .12, .25], sheen: .15 } },
}
for (const s of [...REEF, ...PELAGIC, ...CHARACTER, ...SPECIAL, ...CEPHALOPODS, ...CRUSTACEANS, ...BENTHIC, ...JELLIES]) SPECIES[s.id] = s
