import { BufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera, ShaderMaterial, WebGLRenderer, WebGLRenderTarget, GLSL3, NoBlending, type ShaderMaterialParameters } from 'three'
import { FS_VERT } from './glsl'

const geo = new BufferGeometry()
geo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
geo.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
const mesh = new Mesh(geo)
mesh.frustumCulled = false

export function fsMat(fragmentShader: string, uniforms: Record<string, { value: unknown }>, extra: ShaderMaterialParameters = {}) {
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, ...extra })
}
/** Run a fullscreen shader into a target (null = canvas). */
export function blit(r: WebGLRenderer, mat: ShaderMaterial, target: WebGLRenderTarget | null, clear = false) {
  mesh.material = mat
  r.setRenderTarget(target)
  if (clear) r.clear()
  r.render(mesh, cam)
}
export { geo as fsGeometry }
