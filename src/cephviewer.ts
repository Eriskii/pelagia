import { WebGLRenderer, Scene, PerspectiveCamera, LinearSRGBColorSpace, NoToneMapping, Vector3 } from 'three'
import { Pipeline, QUALITY } from './core/pipeline'
import { WaterEnv, setTimeOfDay } from './water/env'
import { W } from './water/optics'
import { backgroundMesh } from './water/background'
import { makeJellies, type Jellies, type JellyKind } from './fish/jelly'

// close-up views of jellies in open water
const canvas = document.createElement('canvas'); document.body.append(canvas)
const r = new WebGLRenderer({ canvas, antialias: false }); r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.autoClear = false
const Q = { ...QUALITY.high, shadow: 512, causticRes: 256, causticGrid: 128 }, pipe = new Pipeline(r, Q), env = new WaterEnv(r, Q), scene = new Scene(), cam = new PerspectiveCamera(40, 1.6, .05, 500); scene.add(backgroundMesh())
const kinds = new Map<string, Jellies>()
interface V { kind: JellyKind; yaw?: number; pitch?: number; dist?: number; depth?: number; time?: number; t?: number; phase?: number; vel?: [number, number, number]; up?: [number, number, number]; glow?: number; w?: number; h?: number; at?: number; detail?: number; n?: number; exp?: number }
;(window as any).sheet = (views: V[], cols: number) => {
  const w = views[0].w ?? 640, h = views[0].h ?? 480, out = document.createElement('canvas'); out.width = w * cols; out.height = h * Math.ceil(views.length / cols); const x = out.getContext('2d')!
  views.forEach((v, i) => {
    const key = v.kind + (v.detail ?? 2); let j = kinds.get(key); if (!j) { j = makeJellies(12, v.kind, v.detail ?? 2); kinds.set(key, j); console.log(v.kind, 'tris', j.mesh.geometry.index!.count / 3) }
    for (const q of kinds.values()) scene.remove(q.mesh); scene.add(j.mesh)
    const R = v.kind === 'comb' ? .06 : .16, y = -(v.depth ?? 7), n = v.n ?? 1; for (let k = 0; k < n; k++) { j.a.set([k ? Math.sin(k * 2.4) * R * (2 + k) : 0, y + (k ? Math.cos(k * 3.1) * R * 3 : 0), k ? -k * R * 3 : 0, R * (k ? .8 + .1 * (k % 4) : 1)], k * 4); j.b.set([...(v.up ?? [0, 1, 0]), (v.phase ?? .1) + k * .37], k * 4); j.c.set([...(v.vel ?? [0, 0, 0]), v.glow ?? 0], k * 4) } j.flush(n)
    setTimeOfDay(v.time ?? 11); W.uTime.value = v.t ?? 3; const ya = (v.yaw ?? 30) * Math.PI / 180, pi = (v.pitch ?? 8) * Math.PI / 180, d = (v.dist ?? 5) * R, tg = new Vector3(0, y + (v.at ?? 0) * R, 0)
    cam.aspect = w / h; cam.near = d * .02; cam.position.set(tg.x + Math.sin(ya) * Math.cos(pi) * d, tg.y + Math.sin(pi) * d, tg.z + Math.cos(ya) * Math.cos(pi) * d); cam.lookAt(tg); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    pipe.fx.exposure.value = v.exp ?? 1; pipe.resize(w, h, 1); env.update(true); pipe.render(scene, cam, tg, 1); x.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h)
  })
  return out.toDataURL('image/png')
}
;(window as any).ready = true
