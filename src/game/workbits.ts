import { Quaternion, Vector3 } from 'three'
import { C, gear, M, scallop, snail } from '../world/bits'
import { Prop } from '../world/meshing'

/** What a busy crab carries over its head. */
export function bit(i: number) { const o = new Prop(), flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2); if (i === 0) gear(o, [0, 0, 0], .085, 13, C.brass, { q: flat, mat: M.brass }); else if (i === 1) snail(o, [0, .01, 0], .085, C.cream, [.72, .30, .16]); else scallop(o, [0, 0, -.05], .11, C.cream, [.82, .32, .22], { q: flat }); return o.build() }
