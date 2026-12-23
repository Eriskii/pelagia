import { WebGLRenderer, Scene, PerspectiveCamera, LinearSRGBColorSpace, NoToneMapping, Vector3 } from 'three'
import { Pipeline, QUALITY } from './core/pipeline'
import { WaterEnv, setTimeOfDay } from './water/env'
import { W } from './water/optics'
import { backgroundMesh } from './water/background'
import { Field, PLACES, WORLD } from './world/height'
import { makeTiles } from './world/tiles'
import { groundShade, makeTerrain } from './world/terrain'
import { makeRocks } from './world/rocks'
import { makeSkins } from './world/skin'
import { rockMaterials } from './world/rockmat'
import { blit, fsMat } from './core/fsquad'
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Quaternion } from 'three'
import { MINIS } from './world/minis'
import { propMaterials } from './world/propmat'
import { hex } from './world/coralkit'
import { addRocks, Scatter } from './world/scatter'
import { PROPS } from './world/props'
import { PERCH, SITES, plant } from './world/layout'
import { makeSurface } from './world/surface'
import { makeGrass } from './world/grass'
import { makeSnow, VIEW } from './world/particles'

const canvas = document.createElement('canvas'); document.body.append(canvas)
const r = new WebGLRenderer({ canvas, antialias: false }); r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.autoClear = false
// world.html?q=low|medium|high|ultra — the same settings the game derives from its quality preset
const preset = QUALITY[new URLSearchParams(location.search).get('q') ?? 'high'] ?? QUALITY.high, dens = preset.density
const Q = { ...preset, shadow: 1024, causticRes: 512, causticGrid: 256, samples: 0, raySteps: 16 }
const pipe = new Pipeline(r, Q), env = new WaterEnv(r, Q), scene = new Scene(), cam = new PerspectiveCamera(60, 1.6, .1, 1500)
const T0 = performance.now(), field = new Field(r), t1 = performance.now(), tiles = makeTiles(r, preset.heroTex >= 2048 ? 1024 : 512), t2 = performance.now()
console.log('field', (t1 - T0) | 0, 'tiles', (t2 - t1) | 0)
const skins = makeSkins(r, preset.heroTex >= 2048 ? 1024 : 512), rocks = makeRocks(r, 96), terrain = makeTerrain(field, tiles, skins); scene.add(backgroundMesh(), terrain.group)

interface View { p: [number, number, number]; yaw?: number; pitch?: number; fov?: number; time?: number; w?: number; h?: number; t?: number; above?: number; exp?: number; bias?: number }
;(window as any).sheet = (views: View[], cols: number) => {
  const w = views[0].w ?? 960, h = views[0].h ?? 600, out = document.createElement('canvas'); out.width = w * cols; out.height = h * Math.ceil(views.length / cols); const x = out.getContext('2d')!
  views.forEach((v, i) => {
    setTimeOfDay(v.time ?? 11); W.uTime.value = v.t ?? 3
    const [px, py, pz] = v.p, g = field.at(px, pz), y = v.above !== undefined ? g + v.above : py, yaw = (v.yaw ?? 0) * Math.PI / 180, pi = (v.pitch ?? 0) * Math.PI / 180
    cam.position.set(px, y, pz); cam.lookAt(px + Math.sin(yaw) * Math.cos(pi), y + Math.sin(pi), pz + Math.cos(yaw) * Math.cos(pi)); cam.fov = v.fov ?? 60; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    pipe.resize(w, h, 1); terrain.update(cam.position, cam); (props as any).lodBias = v.bias ?? BIAS; props.update(cam); (window as any).hook?.(); pipe.fx.exposure.value = v.exp ?? 1; pipe.resize(w, h, 1); env.update(true)
    const fwd = new Vector3(); cam.getWorldDirection(fwd); pipe.render(scene, cam, cam.position.clone().addScaledVector(fwd, 8), 5)
    x.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h); console.log('info view', i, 'ground', g.toFixed(1), 'cam y', y.toFixed(1), 'terrain ktris', (terrain.stats.tris / 1000) | 0, 'drawn', props.drawn, 'ktris', (props.tris / 1000) | 0)
  })
  return out.toDataURL('image/png')
}
const peek = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D A; uniform int m; void main(){ vec4 t=texture(A,vUv); vec3 c=t.rgb; if(m==1){ float h=t.a; c=h>0.?vec3(.8,.75,.5):mix(vec3(.01,.02,.12),vec3(.55,.95,.9),exp(h*.03)); c*=.35+.65*t.b; c*=1.-.4*step(.93,fract(h*.1)); } if(m==2) c=t.rgb; if(m==3) c=t.aaa; if(m==4) c=vec3(t.r+.7); if(m==5) c=vec3(t.g); if(m==6) c=vec3(t.b*.6+.55); if(m==7) c=vec3(t.a+.8); if(m>=8){ vec2 g=m==8?t.rg:t.ba; c=vec3(.5+.35*(g.x+g.y)/sqrt(1.+dot(g,g))); } o=vec4(c,1.); }`, { A: { value: null }, m: { value: 0 } })
;(window as any).maps = (names: string[], cols: number) => {
  const S = 700, out = document.createElement('canvas'); out.width = S * cols; out.height = S * Math.ceil(names.length / cols); const x = out.getContext('2d')!
  names.forEach((n, i) => { const [a, b] = n.split('.'); const m: Record<string, any> = { relA: (field as any).rel?.a, relB: (field as any).rel?.b, relC: (field as any).rel?.c, height: field.nTex, mask: field.mTex, fan0: tiles.fans[0], fan1: tiles.fans[1] }
    peek.uniforms.A.value = m[a] ?? (tiles as any)[a][b ?? 'a']; peek.uniforms.m.value = a.startsWith('rel') ? +b : a === 'height' ? 1 : a === 'mask' ? 2 : 0; r.setDrawingBufferSize(S, S, 1); blit(r, peek, null); x.drawImage(canvas, (i % cols) * S, Math.floor(i / cols) * S) })
  return out.toDataURL('image/png')
}
void WORLD
const BIAS = .7 + dens * .35
const t3 = performance.now(), props = new Scatter(tiles, .7 + dens * .35); console.log('props', (performance.now() - t3) | 0, props.stats())
addRocks(props, rocks, rockMaterials(field, tiles, skins)); pipe.ground = props; { const near = groundShade(field, true), wide = groundShade(field, false); props.shade[0].add(near.mesh); props.shade[1].add(wide.mesh); props.aim = (w, c, h) => (w ? wide : near).aim(c, h) } scene.add(props.group)
;(window as any).orient = () => PROPS.map((d) => { const g = props.source(d.id), p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index!.array; let bad = 0, tot = 0
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const A = Math.hypot(...q); tot += A; if (q[0] * n[a] + q[1] * n[a + 1] + q[2] * n[a + 2] < 0) bad += A } return d.id + ':' + (bad / tot).toFixed(2) }).join(' ')
// rows of specimens on the sand, for judging shapes
;(window as any).specimens = (ids: string[], cols: number) => {
  const bx = -255, bz = -60; let i = 0; for (const s of ids) { const [id, sc, v] = s.split(':'); const c = i % cols, w = (i - c) / cols, x = bx + c * 2.1, z = bz + w * 2.4, d = PROPS.find(p => p.id === id)!; const S = +(sc || 0) || .85 / d.r; props.add(id, +(v || 0), new Vector3(x, field.at(x, z), z), S, new Quaternion(), .137 + i * .0713); i++ }
  console.log((window as any).orient()); const rows = Math.ceil(ids.length / cols)
  return (window as any).sheet([{ p: [bx + (cols - 1) * 1.05, field.at(bx, bz) + 1.6 + rows * .75, bz - 4.0 - cols * .35], yaw: 0, pitch: -20 - rows * 1.5, w: 1700, h: 1100, fov: 45 }], 1)
}

// one portrait each, filling the frame: "id:variant:detail bias" (a bias of .2 or .05 shows the middle and far meshes)
let shown = 0; const SPOT = (() => { let b = [60, -20], m = 9; for (let x = -300; x < 300; x += 12) for (let z = -200; z < 200; z += 12) { let w = 0; for (let i = 0; i <= 28; i += 4) for (let j = 0; j <= 14; j += 4) { const k = field.mask(x + i, z + j), y = field.at(x + i, z + j); w += Math.max(0, k[2]) * 3 + k[0] + (y > -6 || y < -11 ? 1 : 0) } if (w < m) { m = w; b = [x, z] } } console.log('spot', b.join(), m.toFixed(2)); return b })()
/** The undergrowth has no place in the prop list: 'mini.twigs:colour:far' stands one up on its own. */
const miniature = (s: string, o: any) => { const [n, c, far] = s.slice(5).split(':'), m = MINIS.find(q => q.id === n)!, i = shown++, S = .5, x = SPOT[0] + (i % 8) * 3.4, z = SPOT[1] + Math.floor(i / 8) * 3.4, y = field.at(x, z), src = m.mesh(+(far || 0)).build(), g = new InstancedBufferGeometry(), col = hex(m.col[+(c || 0) % m.col.length]); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.instanceCount = 1
  const at = (a: number[]) => new InstancedBufferAttribute(new Float32Array(a), 4); g.setAttribute('iP', at([x, y, z, S])); g.setAttribute('iQ', at([0, 0, 0, 1])); g.setAttribute('iT', at([...col, .3])); const e = new Mesh(g, propMaterials(m.look, tiles).color); e.frustumCulled = false; scene.add(e); src.computeBoundingSphere()
  const yaw = (o.yaw ?? 20) * Math.PI / 180, pi = (o.pitch ?? 24) * Math.PI / 180, D = S * .55 * (o.dist ?? 2.7) * (far ? 1 : 1), cy = y + S * .2; console.log('info mini', n, far || 0, src.index!.count / 3); return { p: [x - Math.sin(yaw) * Math.cos(pi) * D, cy + Math.sin(pi) * D, z - Math.cos(yaw) * Math.cos(pi) * D] as [number, number, number], yaw: o.yaw ?? 20, pitch: -(o.pitch ?? 24), fov: 45, w: o.w ?? 560, h: o.h ?? 470, bias: 4, time: 11 } }
;(window as any).portraits = (ids: string[], cols: number, o: { w?: number; h?: number; pitch?: number; yaw?: number; dist?: number; time?: number } = {}) => {
  const views = ids.map(s => { if (s.startsWith('mini.')) return miniature(s, o); const [id, v, b] = s.split(':'), d = PROPS.find(p => p.id === id)!, i = shown++, S = 1, x = SPOT[0] + (i % 8) * 3.4, z = SPOT[1] + Math.floor(i / 8) * 3.4, y = field.at(x, z), g = props.source(id, +(v || 0)), bs = g.boundingSphere!, R = Math.min(bs.radius, d.r * 1.5); props.add(id, +(v || 0), new Vector3(x, y, z), S, new Quaternion(), .137 + i * .0713, +(v || 0))
    const yaw = (o.yaw ?? 20) * Math.PI / 180, pi = (o.pitch ?? 24) * Math.PI / 180, D = R * (o.dist ?? 2.7), cy = y + Math.max(bs.center.y, R * .3); return { p: [x - Math.sin(yaw) * Math.cos(pi) * D, cy + Math.sin(pi) * D, z - Math.cos(yaw) * Math.cos(pi) * D] as [number, number, number], yaw: o.yaw ?? 20, pitch: -(o.pitch ?? 24), fov: 45, w: o.w ?? 560, h: o.h ?? 470, bias: b ? +b : 4, time: o.time ?? 11 } })
  return (window as any).sheet(views, cols)
}

const surf = makeSurface(field); scene.add(surf.mesh)
let lay: any; const doPlant = () => { if (lay) return; const t = performance.now(); lay = plant(field, props, tiles, dens, rocks); scene.add(lay.group); lay.casters.forEach((m: any) => pipe.casters.add(m)); console.log('planted', props.count, 'in', (performance.now() - t) | 0) }
;(window as any).world = (v: any, c: number) => { doPlant(); return (window as any).sheet(v, c) }
const grass = makeGrass(field, Math.min(dens, 1.1)); scene.add(grass.group, makeSnow(6000))
// animals are only loaded when a view asks for them
let jel: any, aimPools: any, pools: any; const animals = async () => { if (pools) return; const [J, P, E, D] = await Promise.all([import('./fish/jelly'), import('./sim/pools'), import('./sim/ecosystem'), import('./fish/kit/detail')]); jel = J.makeJellies(40); scene.add(jel.mesh); aimPools = P.aimPools; pools = new P.Pools(r, D.makeDetail(r), pipe.casters, 256); scene.add(pools.group); Eco = E.Ecosystem }; let Eco: any
;(window as any).hook = () => { grass.update(cam.position, cam); VIEW.uPx.value = pipe.h / 2 / Math.tan(cam.fov * Math.PI / 360) }
;(window as any).jelly = async (v: any, c: number) => { await animals(); const [x, y, z] = v[0].p; for (let i = 0; i < 9; i++) { jel.a.set([x + Math.sin(i * 2.4) * (1 + i * .3), y + Math.sin(i * 5) * 1.2, z + 2.2 + i * .8, .22 + .1 * (i % 3)], i * 4); jel.b.set([Math.sin(i) * .4, 1, Math.cos(i * 2) * .3, i * .37], i * 4) } jel.flush(9); return (window as any).world(v, c) }
;(window as any).probe = (v: any) => { for (const [x0, z0, x1, z1] of v) console.log(`${x0},${z0} -> ${x1},${z1}: ` + [...Array(17)].map((_, i) => field.at(x0 + (x1 - x0) * i / 16, z0 + (z1 - z0) * i / 16).toFixed(0)).join(' ')); return document.createElement('canvas').toDataURL() }
let eco: any = null
// run the simulation for a few seconds around a camera, then photograph it
;(window as any).life = async (v: any, c: number) => { await animals(); doPlant(); const [x, , z] = v[0].p, y = v[0].above !== undefined ? field.at(x, z) + v[0].above : v[0].p[1]; if (!eco) { const t = performance.now(); eco = new Eco(field, lay.col, pools, jel, 1); console.log('info eco', (performance.now() - t) | 0, 'schools', eco.schools.length, 'agents', eco.agents.length) }
  cam.position.set(x, y, z); aimPools(cam, 700, 1); const pl = { p: new Vector3(x, y, z), v: new Vector3(), r: .5, calm: 1 }; const n = v[0].steps ?? 160, t = performance.now(); let A: any = null; if (v[0].follow) { A = eco.agents.filter((q: any) => q.o.sp === v[0].follow)[v[0].idx ?? 0]; cam.position.copy(A.s.p); aimPools(cam, 700, 1) }
  for (let i = 0; i < n; i++) { W.uTime.value = 3 + i / 30; pools.begin(); eco.update(1 / 30, W.uTime.value, pl) } console.log('info sim ms/step', ((performance.now() - t) / n).toFixed(2)); liveSim = pl; v[0].t = W.uTime.value; if (A) { const a = A, o = v[0].off ?? [6, 1, 8], f = a.s.fwd, sx = f.z, sz = -f.x; cam.position.set(a.s.p.x + sx * o[0] + f.x * o[2], a.s.p.y + o[1], a.s.p.z + sz * o[0] + f.z * o[2]); pl.p.set(0, 50, 0); v[0].p = cam.position.toArray(); delete v[0].above; const d = a.s.p.clone().sub(cam.position); v[0].yaw = Math.atan2(d.x, d.z) * 180 / Math.PI; v[0].pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI } return (window as any).sheet(v, c) }
let liveSim: any = null; const hook0 = (window as any).hook; (window as any).hook = () => { hook0(); if (liveSim) { aimPools(cam, pipe.h / 2 / Math.tan(cam.fov * Math.PI / 360), 1); pools.begin(); eco!.update(1 / 60, W.uTime.value, liveSim); pools.end(); console.log('info fish drawn', pools.drawn, 'ktris', (pools.tris / 1000) | 0) } }
;(window as any).dev = { field, tiles, terrain, props, cam, pipe, PLACES, SITES, PERCH, plant: () => (doPlant(), lay), r, scene }
;(window as any).ready = true
