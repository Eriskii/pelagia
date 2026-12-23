import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, InstancedBufferGeometry, InstancedBufferAttribute, BufferGeometry, Vector3, Quaternion, GLSL3, ShaderMaterial, LinearSRGBColorSpace, NoToneMapping, AlwaysDepth, BufferAttribute, LessEqualDepth } from 'three'
import { Pipeline, QUALITY } from './core/pipeline'
import { WaterEnv, setTimeOfDay } from './water/env'
import { W, GLSL_WATER } from './water/optics'
import { GLSL_NOISE } from './core/glsl'
import { blit, fsMat } from './core/fsquad'
import { SPECIES } from './fish/registry'
import { bakeSkin, type Skin } from './fish/kit/bake'
import { fishMaterials, type FishMats } from './fish/kit/material'
import { lookQuat } from './core/math'
import { makeDetail } from './fish/kit/detail'
import { backgroundMesh } from './water/background'
import { Pool, lodMeshes } from './sim/pools'

const canvas = document.createElement('canvas'); document.body.append(canvas); document.body.style.cssText = 'margin:0;background:#012'
const r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.autoClear = false; r.debug.checkShaderErrors = true
const Q = { ...QUALITY.high, shadow: 1024, causticRes: 512, causticGrid: 256 }
const pipe = new Pipeline(r, Q), env = new WaterEnv(r, Q)
const scene = new Scene(), cam = new PerspectiveCamera(32, 1.6, .05, 500)
scene.add(backgroundMesh())
const det = makeDetail(r)

export function instanced(geo: BufferGeometry, n: number) {
  const g = new InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k])
  for (const k of ['iA', 'iQ', 'iB', 'iC']) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = n; return g
}
const cache = new Map<string, { mesh: Mesh; g: InstancedBufferGeometry; tris: number }>()
function get(id: string, tex: number, skin: number, q: number, seed: number, lod?: number) {
  const key = [id, tex, skin, q, seed, lod].join(); let c = cache.get(key); if (c) return c
  const sp = SPECIES[id], lods = lod === undefined ? null : lodMeshes(sp), geo = lods ? lods[lod!] : sp.mesh(q); const t = performance.now()
  const s: Skin = bakeSkin(r, lods ? lods[0] : geo, { paint: sp.paint, size: [tex * sp.tex[0], tex * sp.tex[1]], seed, skin })
  const m: FishMats = fishMaterials(sp.rig as Exclude<typeof sp.rig, 'jelly'>, s, sp.look, det)
  const g = instanced(geo, 1), mesh = new Mesh(g, m.color); mesh.frustumCulled = false; mesh.userData.depth = m.depth
  c = { mesh, g, tris: geo.index!.count / 3 }; cache.set(key, c); console.log(id, 'tris', c.tris, 'verts', geo.attributes.position.count, 'bake', (performance.now() - t) | 0); return c
}
interface View { fish: string; yaw?: number; pitch?: number; dist?: number; at?: [number, number, number]; time?: number; depth?: number; mouth?: number; phase?: number; amp?: number; turn?: number; spread?: number; tex?: number; skin?: number; q?: number; lod?: number; w?: number; h?: number; fov?: number; t?: number; seed?: number; pitchb?: number; glow?: number; roll?: number; exp?: number }
function draw(v: View) {
  const sp = SPECIES[v.fish], w = v.w ?? 960, h = v.h ?? 600
  const c = get(v.fish, v.tex ?? 2048, v.skin ?? 0, v.q ?? 1, v.seed ?? 1, v.lod)
  for (const o of cache.values()) { scene.remove(o.mesh); pipe.casters.delete(o.mesh) }
  scene.add(c.mesh); pipe.casters.add(c.mesh)
  setTimeOfDay(v.time ?? 11); W.uTime.value = v.t ?? 3
  const L = sp.size, y = -(v.depth ?? 7), pos = new Vector3(0, y, 0), quat = lookQuat(new Quaternion(), new Vector3(0, 0, 1), v.roll ?? 0)
  const set = (k: string, a: number[]) => { const at = c.g.getAttribute(k) as BufferAttribute; at.set(a); at.needsUpdate = true }
  set('iA', [pos.x, pos.y, pos.z, L]); set('iQ', [quat.x, quat.y, quat.z, quat.w]); set('iB', [v.phase ?? 0, v.amp ?? 1, v.turn ?? 0, v.pitchb ?? 0]); set('iC', [v.spread ?? 0, v.mouth ?? 0, .3, v.glow ?? 0])
  const yaw = (v.yaw ?? 90) * Math.PI / 180, pit = (v.pitch ?? 8) * Math.PI / 180, d = (v.dist ?? 1.9) * L
  const at = v.at ?? [0, 0, 0], tgt = new Vector3(at[0] * L, y + at[1] * L, at[2] * L)
  cam.fov = v.fov ?? 32; cam.aspect = w / h; cam.near = Math.max(.01, d * .02); cam.far = 600
  cam.position.set(tgt.x + Math.sin(yaw) * Math.cos(pit) * d, tgt.y + Math.sin(pit) * d, tgt.z + Math.cos(yaw) * Math.cos(pit) * d); cam.lookAt(tgt); cam.updateProjectionMatrix()
  pipe.fx.exposure.value = v.exp ?? 1
  pipe.resize(w, h, 1); env.update(true); pipe.render(scene, cam, pos, L * .55)
}
;(window as any).sheet = (views: View[], cols: number) => {
  const w = views[0].w ?? 960, h = views[0].h ?? 600, rows = Math.ceil(views.length / cols)
  const out = document.createElement('canvas'); out.width = w * cols; out.height = h * rows; const x = out.getContext('2d')!
  views.forEach((v, i) => { draw({ ...v, w, h }); x.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h) })
  return out.toDataURL('image/png')
}
;(window as any).texs = (which: string[], cols: number) => { // peek at render targets
  const out = document.createElement('canvas'); out.width = 640 * cols; out.height = 640 * Math.ceil(which.length / cols); const x = out.getContext('2d')!
  setTimeOfDay(11); W.uTime.value = 3; env.update(true)
  which.forEach((n, i) => {
    let tex: any = n === 'caustics' ? env.caustics.texture : n === 'waves' ? env.waves.texture : n === 'sky' ? env.sky.texture : n === 'detail' ? det : null, mul = n === 'caustics' ? .25 : 1
    if (!tex) { const [id, k, sz, sk] = n.split(':'); const c = get(id, +(sz ?? 2048), +(sk ?? 0), 1, 1); tex = (c.mesh.material as ShaderMaterial).uniforms['uT' + k].value }
    peek.uniforms.tA.value = tex; peek.uniforms.uMul.value = mul; r.setPixelRatio(1); r.setSize(640, 640, false); blit(r, peek, null); x.drawImage(canvas, (i % cols) * 640, Math.floor(i / cols) * 640)
    if (n === 'caustics') { const buf = new Uint16Array(4 * 512 * 512); r.readRenderTargetPixels(env.caustics, 0, 0, 512, 512, buf); let s = 0, mx = 0; const hf = (h: number) => { const e = (h >> 10) & 31, m = h & 1023; return e ? Math.pow(2, e - 15) * (1 + m / 1024) : m * 5.96e-8 }; for (let q = 1; q < buf.length; q += 4) { const v = hf(buf[q]); s += v; mx = Math.max(mx, v) } console.log('info caustic mean', s / (512 * 512), 'max', mx) }
  })
  return out.toDataURL('image/png')
}
/** What every level of detail costs, and how long the skin takes to paint. */
;(window as any).stats = (ids: string[], tex: number) => {
  const px = new Uint8Array(4), out: string[] = []; let bake = 0, mesh = 0
  for (const id of ids) {
    const sp = SPECIES[id]; if (sp.rig === 'jelly') continue
    const size = sp.hero ? (sp.tex[0] > 1 ? tex : tex * 2) : sp.size > 1.5 ? tex * (sp.size > 5 ? 2 : 1) : tex
    const t = performance.now(), geo = sp.mesh(.4), t1 = performance.now(); const gl = r.getContext(); const s = bakeSkin(r, geo, { paint: sp.paint, size: [size * sp.tex[0], size * sp.tex[1]], seed: 1, skin: 0 }); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t2 = performance.now(); s.dispose()
    const p = new Pool(sp, r, det, 64); p.skin.dispose(); bake += t2 - t1; mesh += t1 - t; out.push(`${id} ${p.lods.map(l => l.tris).join(' ')} mesh ${(t1 - t) | 0} bake ${(t2 - t1) | 0}`)
  }
  out.push(`total mesh ${mesh | 0} bake ${bake | 0}`); console.log(out.join('\n')); const c = document.createElement('canvas'); c.width = c.height = 2; c.getContext('2d')!.fillRect(0, 0, 2, 2); return c.toDataURL('image/png')
}
const peek = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform float uMul; void main(){ o=vec4(texture(tA,vUv).rgb*uMul,1.); }`, { tA: { value: null }, uMul: { value: 1 } })
;(window as any).ready = true
