import { AdditiveBlending, BackSide, BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, FrontSide, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MultiplyBlending, NoBlending, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Quaternion, ShaderMaterial, Sphere, Uint32BufferAttribute, Vector3, Vector4, type Blending, type Material } from 'three'
import { GLSL_NOISE } from '../../core/glsl'
import { rng, sat, TAU, type RNG } from '../../core/math'
import { GLSL_WATER, W } from '../../water/optics'
import type { Field } from '../height'
import type { Colliders } from '../layout'
import { Prop, type Sdf, type V3 } from '../meshing'
import { propMaterials } from '../propmat'
import type { Scatter } from '../scatter'
import type { RockPiece } from '../rocks'
import type { Tiles } from '../tiles'

export interface Ctx { f: Field; S: Scatter; tiles: Tiles; col: Colliders; density: number; rocks?: RockPiece[] }
export interface Put { p: Vector3; q?: Quaternion; s?: number; c?: V3; seed?: number }
export interface Mat { color: Material; depth?: Material }
export const UP = new Vector3(0, 1, 0)
export const yaw = (a: number) => new Quaternion().setFromAxisAngle(UP, a)
export const align = (n: Vector3, k: number, a: number) => new Quaternion().setFromUnitVectors(UP, UP.clone().lerp(n, k).normalize()).multiply(yaw(a))
export const lin = (h: number): V3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(x => Math.pow(x, 2.2)) as V3

/** One landmark: its own lamps, its own level of detail, and nothing drawn once you are far away. */
export class Stage {
  group = new Group(); casters: Mesh[] = []; r: RNG; lamps = [...Array(8)].map(() => new Vector4(0, -999, 0, 0)); lampC = [...Array(8)].map(() => new Vector3(1, .5, .2)); lit = new Vector4(); dome = new Vector3()
  u = { uL: { value: this.lamps }, uLC: { value: this.lampC }, uDome: { value: this.dome }, uLit: { value: this.lit } }
  d = 1e9; now = 0; calls = 0; tick: ((dt: number, cam: PerspectiveCamera) => void)[] = []
  private parts: { m: Mesh[]; c: Vector3; r: number; cut: number[]; tris: number[] }[] = []; private last = 0
  constructor(public k: Ctx, public at: Vector3, public far: number, seed: number) { this.r = rng(seed); this.group.visible = false; k.S.watch.push(cam => this.watch(cam)) }
  private watch(cam: PerspectiveCamera) {
    const t = W.uTime.value, dt = Math.min(.1, Math.max(0, t - this.last)); this.last = t; this.d = Math.hypot(cam.position.x - this.at.x, cam.position.z - this.at.z); this.group.visible = this.d < this.far; this.now = this.calls = 0; if (!this.group.visible) return
    for (const q of this.parts) { const d = Math.max(0, cam.position.distanceTo(q.c) - q.r); let k = q.cut.findIndex(c => d < c); q.m.forEach((m, i) => { m.visible = i === k }); if (k >= 0) { this.now += q.tris[k]; this.calls++ } }
    for (const f of this.tick) f(dt, cam)
  }
  report() { return this.parts.map(q => q.tris.map((t, i) => (q.m[i].visible ? '*' : '') + (t / 1000).toFixed(1)).join('/')).join(' ') }
  lamp(i: number, x: number, y: number, z: number, power: number, c: V3) { this.lamps[i].set(x, y, z, power); this.lampC[i].set(...c) }
  geo(g: BufferGeometry, at: Put[], pad = .5) {
    const ig = new InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); const P: number[] = [], Q: number[] = [], T: number[] = [], b = g.boundingSphere!, v = new Vector3(), mid = new Vector3(); let R = 0; const cs: Vector3[] = []
    for (const a of at) { const s = a.s ?? 1, q = a.q ?? yaw(0), c = a.c ?? [1, 1, 1]; P.push(a.p.x, a.p.y, a.p.z, s); Q.push(q.x, q.y, q.z, q.w); T.push(c[0], c[1], c[2], a.seed ?? .3); v.copy(b.center).multiplyScalar(s).applyQuaternion(q).add(a.p); cs.push(v.clone()); mid.add(v) } mid.multiplyScalar(1 / Math.max(1, at.length)); cs.forEach((c, i) => { R = Math.max(R, c.distanceTo(mid) + b.radius * (at[i].s ?? 1)) })
    for (const [k, a] of [['iP', P], ['iQ', Q], ['iT', T]] as const) ig.setAttribute(k, new InstancedBufferAttribute(new Float32Array(a), 4)); ig.instanceCount = at.length; ig.boundingSphere = new Sphere(mid, R + pad); return ig
  }
  /** Add geometry with one or more levels of detail; `cut` says how near each level stays. */
  add(gs: (Prop | BufferGeometry)[], at: Put[], m: Mat, cut: number[], o: { cast?: boolean; order?: number; pad?: number } = {}) {
    if (!at.length) return null; const ms = gs.map(g => { const ig = this.geo(g instanceof Prop ? g.build() : g, at, o.pad), me = new Mesh(ig, m.color); me.visible = false; if (o.order) me.renderOrder = o.order; if (o.cast && m.depth) { me.userData.depth = m.depth; this.casters.push(me) } this.group.add(me); return me }), b = (ms[0].geometry as InstancedBufferGeometry).boundingSphere!
    this.parts.push({ m: ms, c: b.center, r: b.radius, cut, tris: ms.map(q => q.geometry.index!.count / 3 * at.length) }); return ms[0]
  }
  /** Coral and friends, rooted in any surface. */
  grow(id: string, p: Vector3, n: Vector3, s: number, k = .8, c = -1) { this.k.S.add(id, this.r.int(0, 5), p, s, align(n, k, this.r() * TAU), this.r(), c) }
  /** A piece of real rock, solid and known to the seabed; things may be grown on what is open. */
  rock(id: string, v: number, p: Vector3, s: number, q: Quaternion, n = 0, dress?: (p: Vector3, n: Vector3) => void) {
    const L = this.k.rocks?.filter(e => e.id === id); if (!L?.length) return; v %= L.length; this.k.S.add(id, v, p, s, q, this.r(), this.r.int(0, 5), .1); const a = new Vector3(), b = new Vector3(), A = L[v].anchors, m = A.length / 7
    for (const e of L[v].balls) { a.set(e[0], e[1], e[2]).multiplyScalar(s).applyQuaternion(q).add(p); const R = e[3] * s; if (R < .25 || a.y + R < this.k.f.at(a.x, a.z)) continue; this.solid(a.x, a.y, a.z, R); this.k.f.raise(a.x, a.z, R, a.y + R) }
    if (dress) for (let i = 0; i < n; i++) { const c = Math.floor(this.r() * m) * 7; a.set(A[c], A[c + 1], A[c + 2]).multiplyScalar(s).applyQuaternion(q).add(p); if (a.y < this.k.f.at(a.x, a.z) + .2) continue; b.set(A[c + 3], A[c + 4], A[c + 5]).applyQuaternion(q); dress(a, b) }
  }
  solid(x: number, y: number, z: number, r: number) { this.k.col.add({ x, y, z, r }) }
}

/** Points on a mesh, for things to grow on. */
export function perches(g: { attributes: BufferGeometry['attributes'] }, n: number, r: RNG, at: Put, f: (p: Vector3, n: Vector3) => void) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, m = P.length / 3, p = new Vector3(), q = new Vector3(), Q = at.q ?? yaw(0), s = at.s ?? 1
  for (let i = 0; i < n; i++) { const k = Math.floor(r() * m) * 3; p.set(P[k], P[k + 1], P[k + 2]).multiplyScalar(s).applyQuaternion(Q).add(at.p); q.set(N[k], N[k + 1], N[k + 2]).applyQuaternion(Q); f(p, q) }
}

/** Surface nets on a flat grid: quick enough for a cave the size of a church. Normals and occlusion come from the grid itself. */
export function nets(sdf: Sdf, lo: V3, hi: V3, s: number, paint?: (p: V3, n: V3, ao: number) => V3, aoR = 1, glow?: (p: V3, n: V3) => number): Prop {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, sx = nx, sz = nx * ny, F = new Float32Array(sz * nz); let i = 0
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) F[i++] = sdf(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s)
  const at = (x: number, y: number, z: number) => { x = Math.min(Math.max((x - lo[0]) / s, 0), nx - 1.001); y = Math.min(Math.max((y - lo[1]) / s, 0), ny - 1.001); z = Math.min(Math.max((z - lo[2]) / s, 0), nz - 1.001); const a = x | 0, b = y | 0, c = z | 0, u = x - a, v = y - b, w = z - c, k = a + b * sx + c * sz; const q = (j: number) => F[j] + (F[j + 1] - F[j]) * u, l = (j: number) => { const e = q(j); return e + (q(j + sx) - e) * v }, e = l(k); return e + (l(k + sz) - e) * w }
  const o = new Prop(), id = new Int32Array(sz * nz).fill(-1), C = [0, 1, sx, sx + 1, sz, sz + 1, sz + sx, sz + sx + 1], E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7], V = new Float32Array(8), e = s * .75
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const j = x + y * sx + z * sz; let m = 0; for (let k = 0; k < 8; k++) if ((V[k] = F[j + C[k]]) < 0) m++; if (m === 0 || m === 8) continue
    let px = 0, py = 0, pz = 0, c = 0; for (let k = 0; k < 24; k += 2) { const a = E[k], b = E[k + 1], va = V[a], vb = V[b]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++ }
    const X = lo[0] + (x + px / c) * s, Y = lo[1] + (y + py / c) * s, Z = lo[2] + (z + pz / c) * s; let a = at(X + e, Y, Z) - at(X - e, Y, Z), b = at(X, Y + e, Z) - at(X, Y - e, Z), d = at(X, Y, Z + e) - at(X, Y, Z - e); const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l
    let ao = 1; for (const q of [.9, 2.2, 4.6]) { const R = q * aoR; ao -= Math.max(0, R - at(X + a * R, Y + b * R, Z + d * R)) / R * .27 } ao = Math.max(.1, ao); const p: V3 = [X, Y, Z], n: V3 = [a, b, d]; id[j] = o.vert(p, n, [0, 0], paint ? paint(p, n, ao) : [1, 1, 1], ao, 0, glow ? glow(p, n) : 0)
  }
  const I = o.idx, quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c) }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const j = x + y * sx + z * sz, a = F[j] < 0
    if (a !== F[j + 1] < 0) quad(id[j - sx - sz], id[j - sz], id[j], id[j - sx], a); if (a !== F[j + sx] < 0) quad(id[j - 1 - sz], id[j - 1], id[j], id[j - sz], a); if (a !== F[j + sz] < 0) quad(id[j - 1 - sx], id[j - sx], id[j], id[j - 1], a) }
  return o
}

/** A block with worn, chipped edges. */
export function block(w: number, h: number, d: number, seed: number, wear = .05, n = 5, c: V3 = [1, 1, 1]) {
  const o = new Prop(), r = rng(seed), ph = r() * 50, half: V3 = [w / 2, h / 2, d / 2], k = Math.min(w, h, d) * Math.min(.5, wear * 1.5)
  for (let a = 0; a < 3; a++) for (const sg of [1, -1]) { const u = (a + 1) % 3, v = (a + 2) % 3; o.sheet(n, n, (s, t) => { const p: V3 = [0, 0, 0]; const q = (x: number) => { const e = .5 - Math.cos(x * Math.PI) * .5; return (x * .25 + e * .75) * 2 - 1 }; p[a] = sg * half[a]; p[u] = q(s) * half[u]; p[v] = q(t) * half[v]; const i: V3 = [Math.max(Math.abs(p[0]) - half[0] + k, 0), Math.max(Math.abs(p[1]) - half[1] + k, 0), Math.max(Math.abs(p[2]) - half[2] + k, 0)], l = Math.hypot(...i), chip = 1 + .9 * Math.sin(p[0] * 5.1 + ph) * Math.sin(p[1] * 6.3 + ph * 2) * Math.sin(p[2] * 4.7 + ph * 3); if (l > k * .9) { const f = (l - k * .9) * Math.min(1.6, Math.max(.2, chip)) / l; for (let j = 0; j < 3; j++) p[j] -= Math.sign(p[j]) * i[j] * f } return p }, () => c, { flip: sg < 0, ao: (_s, _t, p) => .62 + .38 * sat((p[1] + half[1]) / (h * .6)) }) }
  return o
}
/** A piece of the seabed as drawn, as its own skin: for mosaics, crusts, light and shade that lie on the ground. */
export function skin(f: Field, x: number, z: number, R: number, n: number, lift = .035, keep?: (x: number, z: number) => boolean) {
  const g = new BufferGeometry(), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], p = new Vector3(), a = new Vector3(), b = new Vector3(), e = R / n
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const px = x + (i / n * 2 - 1) * R, pz = z + (j / n * 2 - 1) * R; f.surface(px, pz, p); P.push(p.x, p.y + lift, p.z); f.surface(px + e, pz, a).sub(p); f.surface(px, pz + e, b).sub(p); a.crossVectors(b, a).normalize(); N.push(a.x, a.y, a.z); U.push(i / n * 2 - 1, j / n * 2 - 1) }
  const W1 = n + 1; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = i * W1 + j, u = U[q * 2], v = U[q * 2 + 1]; if (Math.hypot(u, v) > 1.02 || keep && !keep(P[q * 3], P[q * 3 + 2])) continue; I.push(q, q + 1, q + W1 + 1, q, q + W1 + 1, q + W1) }
  g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('aCol', new Float32BufferAttribute(new Float32Array(P.length / 3 * 4).fill(1), 4)); g.setAttribute('aSway', new Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(new Uint32BufferAttribute(I, 1)); g.computeBoundingSphere(); return g
}

export const SET_VERT = /* glsl */ `in vec4 aCol, iP, iQ, iT; in vec2 aSway; uniform float uTexS; out vec3 vWp,vN,vNo,vOb,vLo; out vec4 vCol; out vec2 vUv; out float vGlow; flat out vec4 vQ; flat out float vSeed;
#ifdef PIN
in vec4 aPin; uniform vec4 uPlayer; uniform float uTime;
#endif
#ifdef SWAY
uniform float uTime; uniform vec4 uPlayer;
#endif
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ vec3 lp=position; 
  #ifdef PIN  // shy plumes slip back into their tubes
  { vec3 m=iP.xyz+rotQ(iQ,aPin.xyz*iP.w); float d=distance(m,uPlayer.xyz)-uPlayer.w*.7; float shy=1.-smoothstep(.5,1.7+iT.w,d); float br=.5+.5*sin(uTime*.7+aPin.x*9.+aPin.z*7.+iT.w*40.); lp=mix(lp,aPin.xyz-vec3(0.,.05,0.),aPin.w*max(shy,.10*br)); lp+=aPin.w*vec3(sin(uTime*1.1+aPin.x*6.+iT.w*9.),0.,cos(uTime*.9+aPin.z*6.))*.035*(1.-shy); }
  #endif
  vec3 wp=iP.xyz+rotQ(iQ,lp*iP.w);
  #ifdef SWAY
  { float k=aSway.x*iP.w; wp.xz+=k*vec2(sin(uTime*.8+wp.x*.4+iT.w*7.),cos(uTime*.67+wp.z*.4+iT.w*5.))*.5; }
  #endif
  vWp=wp; vN=rotQ(iQ,normal); vNo=normal; vOb=position*iP.w*uTexS+iT.w*17.; vLo=position; vCol=vec4(aCol.rgb*iT.rgb,aCol.a); vUv=uv; vGlow=aSway.y; vQ=iQ; vSeed=iT.w; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`
export const SET_HEAD = /* glsl */ `${GLSL_NOISE}${GLSL_WATER}
uniform sampler2D uTA,uTN; uniform vec4 uL[8]; uniform vec3 uLC[8]; uniform vec3 uDome; uniform vec4 uLit; uniform float uCut;
in vec3 vWp,vN,vNo,vOb,vLo; in vec4 vCol; in vec2 vUv; in float vGlow; flat in vec4 vQ; flat in float vSeed; out vec4 o;
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 triW(vec3 n){ vec3 w=pow(abs(n),vec3(4.)); return w/(w.x+w.y+w.z); }
vec4 T3(sampler2D t, vec3 p, vec3 w, float s){ vec4 r=vec4(0.); float k=0.; if(w.x>.12){ r+=w.x*texture(t,p.zy*s); k+=w.x; } if(w.y>.12){ r+=w.y*texture(t,p.xz*s); k+=w.y; } if(w.z>.12){ r+=w.z*texture(t,p.xy*s); k+=w.z; } return r/k; }
vec3 N3(vec3 p, vec3 w, float s){ vec3 d=vec3(0.); if(w.x>.12){ vec2 g=texture(uTN,p.zy*s).xy*2.-1.; d+=w.x*vec3(0.,g.y,g.x); } if(w.y>.12){ vec2 g=texture(uTN,p.xz*s).xy*2.-1.; d+=w.y*vec3(g.x,0.,g.y); } if(w.z>.12){ vec2 g=texture(uTN,p.xy*s).xy*2.-1.; d+=w.z*vec3(g.x,g.y,0.); } return d; }
vec3 lampE(vec3 wp, vec3 n, float wrap){ vec3 E=vec3(0.); for(int i=0;i<8;i++){ if(uL[i].w<=0.) continue; vec3 l=uL[i].xyz-wp; float d2=dot(l,l), d=sqrt(d2); E+=uLC[i]*uL[i].w/(d2+.6)*exp(-uC*d)*max((dot(n,l)/max(d,.01)+wrap)/(1.+wrap),0.); } return E; }
// light from the landmark itself: lamps, and a breath of blue from above where the sun has given up
vec3 local(Surf s, vec3 wp){ vec3 V=normalize(uCam-wp); float nv=max(dot(s.n,V),1e-3), a=max(s.rough*s.rough,.02); vec3 col=vec3(0.), kd=s.albedo*(1.-s.metal), F0=mix(vec3(.04),s.albedo,s.metal);
  for(int i=0;i<8;i++){ if(uL[i].w<=0.) continue; vec3 l=uL[i].xyz-wp; float d2=dot(l,l), d=sqrt(d2); l/=max(d,.01); vec3 E=uLC[i]*uL[i].w/(d2+.6)*exp(-uC*d); float nl=dot(s.n,l); col+=kd*E*max((nl+.25)/1.25,0.)*mix(1.,s.ao,.6)*.35+s.trans*s.albedo*E*max(-nl*.8+.2,0.)*.35; vec3 H=normalize(l+V); col+=F0*min(ggx(max(dot(s.n,H),0.),a)*.25/mix(max(nl,0.)*nv,1.,a*.5+.02),12.)*max(nl,0.)*E*.3; }
  col+=kd*uDome*(.22+.78*pow(s.n.y*.5+.5,1.5))*s.ao+uDome*.10*pow(1.-nv,3.)*s.ao; return col; }
void thin(){ if(uCut<.01) return; vec3 ab=uPlayer.xyz-uCam, w=vWp-uCam; float L2=dot(ab,ab), t=dot(w,ab)/L2; if(t<.9){ float r=length(w-ab*max(t,0.)), R=uPlayer.w*1.15*smoothstep(0.,.8,t)+sqrt(L2)*.16; float cut=(1.-smoothstep(R*.75,R*1.35,r))*smoothstep(.9,.72,t)*uCut; if(cut>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; } }
`
/** Surfaces that belong to landmarks. `body` fills in alb, n, ao, rough, metal, trans, emis. */
export function setMat(st: Stage, body: string, o: { ts?: number; tex?: 'rock' | 'sponge' | 'polyp' | 'sand' | 'wood'; side?: 0 | 1 | 2; defs?: Record<string, unknown>; u?: Record<string, { value: unknown }>; blend?: 'add' | 'mul' | 'over'; head?: string; vert?: string } = {}): Mat {
  const t = st.k.tiles[o.tex ?? 'rock'] as { a: unknown; n: unknown }, bl: Blending = o.blend === 'add' ? AdditiveBlending : o.blend === 'mul' ? MultiplyBlending : o.blend === 'over' ? CustomBlending : NoBlending
  const color = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: o.vert ?? SET_VERT, side: o.side === 2 ? DoubleSide : o.side === 1 ? BackSide : FrontSide, transparent: !!o.blend, depthWrite: !o.blend, blending: bl, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: o.blend === 'mul', polygonOffset: !!o.blend, polygonOffsetFactor: -2, polygonOffsetUnits: -8, defines: { ...o.defs }, uniforms: { ...W, ...st.u, uTexS: { value: o.ts ?? 1 }, uTA: { value: t.a }, uTN: { value: t.n }, ...o.u },
    fragmentShader: o.blend ? `${SET_HEAD}${o.head ?? ''} void main(){ ${body} }` : `${SET_HEAD}${o.head ?? ''} void main(){ thin(); vec3 ng=normalize(vN); if(!gl_FrontFacing) ng=-ng; vec3 n=ng, no=normalize(vNo), tw=triW(no), alb=vCol.rgb, emis=vec3(0.); float ao=vCol.a, rough=.85, metal=0., trans=0., dist=distance(vWp,uCam); ${body}
      vec3 V=normalize(uCam-vWp); if(dot(n,V)<0.&&dot(ng,V)>0.) n=normalize(n+V*(-dot(n,V)+.02)); Surf s; s.albedo=sat(alb); s.n=n; s.rough=clamp(rough,.12,1.); s.metal=metal; s.ao=ao; s.trans=trans; s.irid=0.; s.sheen=.08; s.emis=emis; vec3 col=shade(s,vWp,ng,ign(gl_FragCoord.xy))+local(s,vWp); o=vec4(applyWater(col,vWp),1.); }` })
  return { color, depth: o.blend ? undefined : propMaterials({ tex: 'plain', ts: 1, bump: 0, rough: 1, trans: 0, life: 0 }, st.k.tiles).depth }
}

/** Merge vertices that share a cell: a coarser copy of any mesh. `raw` carries colours, sway and uv along by averaging. */
export function simplify(g: BufferGeometry, cell: number) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, ks = Object.keys(g.attributes).filter(k => k !== 'normal' && k !== 'position'), ids = new Int32Array(n), cs = new Int32Array(n), map = new Map<string, number>(), cells = new Map<string, number>(), cnt: number[] = [], cc: number[] = [], cp: number[] = [], own: number[] = [], part = g.attributes.aSway.array
  // positions are shared by everything in a cell; the two faces of a thin fin keep their own normals
  for (let i = 0; i < n; i++) { const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], x = Math.abs(a), y = Math.abs(b), z = Math.abs(c), side = x > y && x > z ? (a > 0 ? 'a' : 'b') : y > z ? (b > 0 ? 'c' : 'd') : c > 0 ? 'e' : 'f', key = `${Math.round(P[i * 3] / cell)},${Math.round(P[i * 3 + 1] / cell)},${Math.round(P[i * 3 + 2] / cell)}`; let q = cells.get(key); if (q === undefined) { q = cells.size; cells.set(key, q); cc.push(0); cp.push(0, 0, 0) } cc[q]++; for (let j = 0; j < 3; j++) cp[q * 3 + j] += P[i * 3 + j]; cs[i] = q
    const k2 = key + side + part[i * 2 + 1]; let k = map.get(k2); if (k === undefined) { k = map.size; map.set(k2, k); cnt.push(0); own.push(q) } ids[i] = k; cnt[k]++ }
  const o = new BufferGeometry(), m = map.size, p = new Float32Array(m * 3), nn = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = cp[own[i] * 3 + j] / cc[own[i]]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) nn[ids[i] * 3 + j] += N[i * 3 + j]; for (let i = 0; i < m; i++) { const l = Math.hypot(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]) || 1; for (let j = 0; j < 3; j++) nn[i * 3 + j] /= l }
  o.setAttribute('position', new Float32BufferAttribute(p, 3)); o.setAttribute('normal', new Float32BufferAttribute(nn, 3)); for (const k of ks) { const a = g.attributes[k], s = a.itemSize, A = a.array, B = new Float32Array(m * s); for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) B[ids[i] * s + j] += A[i * s + j] / cnt[ids[i]]; o.setAttribute(k, new Float32BufferAttribute(B, s)) }
  const I = g.index!.array, J: number[] = []; for (let i = 0; i < I.length; i += 3) { const a = cs[I[i]], b = cs[I[i + 1]], c = cs[I[i + 2]]; if (a !== b && b !== c && a !== c) J.push(ids[I[i]], ids[I[i + 1]], ids[I[i + 2]]) } o.setIndex(new Uint32BufferAttribute(J, 1)); o.computeBoundingSphere(); return o
}
/** Append one shape to another, moved and turned. */
export function join(o: Prop, g: Prop, p: V3, q?: Quaternion, c?: V3, s = 1) { const b = o.count, v = new Vector3(), n = new Vector3(); for (let i = 0; i < g.count; i++) { v.set(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).multiplyScalar(s); n.set(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); if (q) { v.applyQuaternion(q); n.applyQuaternion(q) } o.vert([v.x + p[0], v.y + p[1], v.z + p[2]], [n.x, n.y, n.z], [g.uv[i * 2], g.uv[i * 2 + 1]], c ?? [g.c[i * 4], g.c[i * 4 + 1], g.c[i * 4 + 2]], g.c[i * 4 + 3], g.s[i * 2], g.s[i * 2 + 1]) } for (const i of g.idx) o.idx.push(i + b) }
/** How strongly this spot of glowing life has noticed you: your wake, and the ring of your song. */
export const WAKE = /* glsl */ `float wake(vec3 p){ float d=max(distance(p,uPlayer.xyz)-uPlayer.w,0.); float r=exp(-d*.38)*(.35+.65*smoothstep(.2,3.,length(uPlayerVel))); return r+(uPulse.w>0.?1.8*exp(-pow((distance(p,uPulse.xyz)-uPulse.w)/2.6,2.))*exp(-uPulse.w*.018):0.); }`
