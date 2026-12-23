import { BufferAttribute, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { blit, fsMat } from '../core/fsquad'
import { lookQuat } from '../core/math'
import type { Pools } from '../sim/pools'
import { SPECIES } from '../fish/registry'
import { SIT } from '../fish/species/cephalopods'
import { W } from '../water/optics'

const PW = 360, PH = 220, SS = 2, FOV = 24
/** A finished portrait, trimmed to the animal. `mpp` is metres per pixel, so any two can be shown at one scale. */
export interface Shot { url: string; img: HTMLImageElement; w: number; h: number; mpp: number }
/** Studio photographs of every animal, taken with the same materials the game uses. The graphics card is never waited for. */
export class Portraits {
  url = new Map<string, string>(); shots = new Map<string, Shot>(); busy = 0; onShot: (id: string, s: Shot) => void = () => {}
  private rt: WebGLRenderTarget; private out: WebGLRenderTarget; private mat = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D A; void main(){ vec4 t=texture(A,vUv); vec3 c=t.rgb/max(t.a,.04)*1.32; float up=0.; for(int i=1;i<5;i++) up+=texture(A,vUv+vec2(.0011,.0019)*float(i)).a*.25; c+=vec3(.50,.74,.80)*(1.-up)*t.a*.62; /* a cool light from behind, so dark animals stand off a dark page */ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),t.a); }`, { A: { value: null } }); private cam = new PerspectiveCamera(FOV, PW / PH, .01, 100)
  constructor(private r: WebGLRenderer, private pools: Pools) { this.rt = new WebGLRenderTarget(PW * SS, PH * SS, { type: HalfFloatType, samples: 4 }); this.out = new WebGLRenderTarget(PW * SS, PH * SS, { depthBuffer: false }) }
  async shoot(id: string) { if (this.shots.has(id)) return; this.busy++; try { const per = this.draw(id), w = PW * SS, h = PH * SS, b = new Uint8Array(w * h * 4); await this.r.readRenderTargetPixelsAsync(this.out, 0, 0, w, h, b); await this.develop(id, b, w, h, per) } catch (e) { console.warn('portrait', id, e) } finally { this.busy-- } }
  /** Trim the empty border away and keep the picture compressed. */
  private async develop(id: string, b: Uint8Array, w: number, h: number, per: number) {
    let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0, k = y * w * 4 + 3; x < w; x += 2, k += 8) if (b[k] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } if (x1 <= x0) { x0 = y0 = 0; x1 = w - 1; y1 = h - 1 } x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(w - 1, x1 + 4); y1 = Math.min(h - 1, y1 + 4)
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const x = cv.getContext('2d')!, im = x.createImageData(cw, ch); for (let y = 0; y < ch; y++) { const s = ((y1 - y) * w + x0) * 4; im.data.set(b.subarray(s, s + cw * 4), y * cw * 4) } x.putImageData(im, 0, 0)
    const blob = await new Promise<Blob | null>(f => cv.toBlob(f, 'image/webp', .9)), url = blob ? URL.createObjectURL(blob) : cv.toDataURL(), img = new Image(); img.src = url; await img.decode().catch(() => {}); const s = { url, img, w: cw, h: ch, mpp: per }; this.shots.set(id, s); this.url.set(id, url); this.onShot(id, s)
  }
  /** Returns metres per pixel at the animal. */
  private draw(id: string): number {
    const sc = new Scene(), c = this.cam, keep = { cam: W.uCam.value.clone(), sh: W.uShOn.value, ca: W.uCausticAmt.value, C: W.uC.value.clone(), B: W.uB.value.clone(), K: W.uKd.value.clone(), S: W.uSunDir.value.clone(), E: W.uSunE.value.clone(), A: W.uAmbE.value.clone(), N: W.uNight.value, P: W.uPulse.value.w }
    W.uShOn.value = 0; W.uCausticAmt.value = 0; W.uC.value.setScalar(.002); W.uB.value.set(.0002, .0003, .0004); W.uKd.value.setScalar(.0001); W.uSunDir.value.set(.45, .78, .55).normalize(); W.uSunE.value.set(1.95, 1.86, 1.70); W.uAmbE.value.set(.60, .72, .82); W.uNight.value = 0; W.uPulse.value.w = -1
    let mesh: Mesh, yaw = -1.12, dist = 2.75, pit = .10, ty = 0, unit = 1; const q = new Quaternion(); let fit: BufferAttribute | null = null
    const S0 = SPECIES[id], rig = S0.rig, sits = rig === 'arms' && SIT[id] !== undefined, pose: number[] = rig === 'walker' ? [0, .12, .3, 0] : rig === 'soft' ? [0, 1, .3, 0] : rig === 'arms' ? [sits ? 1 : 0, .12, .3, 0] : [.6, id === 'gulper' ? 1 : 0, .3, 0], still = rig === 'walker' || rig === 'soft'
    if (rig === 'jelly') { const { j } = this.pools.jelly(id), k = id === 'nettle' ? .16 : id === 'comb' ? .36 : .30; unit = k * 2; j.a.set([0, -5, 0, k]); j.b.set([.12, 1, .1, .2]); j.c.set([0, 0, 0, 0]); j.flush(1); mesh = new Mesh(j.mesh.geometry, j.mesh.material); dist = 3; ty = id === 'nettle' ? -.36 : id === 'comb' ? 0 : -.09; pit = -.04 }
    else { const sp = SPECIES[id], p = this.pools.get(id), src = p.lods[0].g, g = new InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) if (!(src.attributes[k] as unknown as InstancedBufferAttribute).isInstancedBufferAttribute) g.setAttribute(k, src.attributes[k] as BufferAttribute); lookQuat(q, new Vector3(0, sp.rig === 'ray' ? .15 : 0, 1), sp.rig === 'ray' ? -.35 : 0); fit = src.attributes.position as BufferAttribute; for (const [k, v] of [['iA', [0, -5, 0, 1]], ['iQ', q.toArray()], ['iB', [.9, still ? 0 : sits ? .1 : .5, 0, 0]], ['iC', pose], ['iD', [1, 1, 1, 0]]] as [string, number[]][]) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(v), 4)); g.instanceCount = 1; mesh = new Mesh(g, p.mats.color); if (sp.rig === 'ray') { yaw = -.62; pit = .50 } if (sp.rig === 'mola') yaw = -1.25; if (sp.rig === 'turtle') { yaw = -.85; pit = .42 } if (rig === 'walker') { yaw = -.62; pit = .36 } if (rig === 'soft') { yaw = -.7; pit = id === 'seastar' ? .95 : id === 'sponge' ? .30 : .42 } if (sits) { yaw = -.6; pit = .24; fit = null; dist = 2.7; ty = .12 } if (rig === 'arms' && !sits) pit = .12 }
    mesh.frustumCulled = false; sc.add(mesh)
    // frame each animal by its real outline, so a sardine and a sunfish fill the plate alike
    let tx = 0, tz = 0; if (fit) { const f = new Vector3(-Math.sin(yaw) * Math.cos(pit), -Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)), R = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize(), U = new Vector3().crossVectors(R, f), v = new Vector3(); let a = 9, b = -9, d = 9, e = -9; for (let i = 0; i < fit.count; i += 2) { v.fromBufferAttribute(fit, i); if (rig === 'eel' && v.z < (id === 'gulper' ? -.5 : .12)) continue; v.applyQuaternion(q); const x = v.dot(R), y = v.dot(U); a = Math.min(a, x); b = Math.max(b, x); d = Math.min(d, y); e = Math.max(e, y) } const t = Math.tan(12 * Math.PI / 180), cx = (a + b) / 2, cy = (d + e) / 2; dist = Math.max((b - a) / 2 / (t * PW / PH), (e - d) / 2 / t) * 1.08 + .22; v.copy(R).multiplyScalar(cx).addScaledVector(U, cy); tx = v.x; ty = v.y; tz = v.z }
    c.position.set(tx + Math.sin(yaw) * Math.cos(pit) * dist, -5 + ty + Math.sin(pit) * dist, tz + Math.cos(yaw) * Math.cos(pit) * dist); c.lookAt(tx, -5 + ty, tz); c.updateMatrixWorld(); W.uCam.value.copy(c.position)
    const r = this.r; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(sc, c); this.mat.uniforms.A.value = this.rt.texture; blit(r, this.mat, this.out); r.setRenderTarget(null)
    W.uCam.value.copy(keep.cam); W.uShOn.value = keep.sh; W.uCausticAmt.value = keep.ca; W.uC.value.copy(keep.C); W.uB.value.copy(keep.B); W.uKd.value.copy(keep.K); W.uSunDir.value.copy(keep.S); W.uSunE.value.copy(keep.E); W.uAmbE.value.copy(keep.A); W.uNight.value = keep.N; W.uPulse.value.w = keep.P; if (rig !== 'jelly') mesh.geometry.dispose(); else this.pools.jelly(id).j.flush(0)
    return 2 * dist * Math.tan(FOV / 2 * Math.PI / 180) / (PH * SS) * S0.size / unit
  }
}
