import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping,
  ShaderMaterial, GLSL3, InstancedBufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera, CustomBlending, OneFactor, AddEquation, Vector4, Vector3, NearestFilter,
} from 'three'
import { W } from './optics'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsMat } from '../core/fsquad'
import { rng, TAU, lerp, sat, smooth } from '../core/math'

const NW = 36, NC = 28
interface Wave { i: number; j: number; a: number; w: number; p: number }

function spectrum(seed: number, n: number, tile: number, minI: number, maxI: number, slopeRms: number, spread: number, falloff: number) {
  const r = rng(seed), out: Wave[] = []
  const main = 0.7
  for (let q = 0; q < n; q++) {
    const m = minI * Math.pow(maxI / minI, (q + r()) / n)
    const ang = main + r.gauss() * spread
    let i = Math.round(m * Math.cos(ang)), j = Math.round(m * Math.sin(ang))
    if (!i && !j) i = 1
    const k = (TAU / tile) * Math.hypot(i, j)
    out.push({ i, j, a: Math.pow(k, -1) * Math.pow(m / minI, -falloff), w: Math.sqrt(9.81 * k), p: r() * TAU })
  }
  let s = 0
  for (const w of out) { const k = (TAU / tile) * Math.hypot(w.i, w.j); s += 0.5 * (w.a * k) ** 2 }
  const f = slopeRms / Math.sqrt(s)
  for (const w of out) w.a *= f
  return out
}

/** Large swell used by the surface mesh and mirrored on the CPU for breaching and buoyancy. */
export const SWELL = [
  { dx: 0.8, dz: 0.6, k: TAU / 38, a: 0.34 },
  { dx: 0.35, dz: 0.94, k: TAU / 23, a: 0.2 },
  { dx: 0.98, dz: -0.2, k: TAU / 14, a: 0.1 },
  { dx: -0.3, dz: 0.95, k: TAU / 8.5, a: 0.05 },
].map(s => ({ ...s, w: Math.sqrt(9.81 * s.k) }))
export function seaHeight(x: number, z: number, t = W.uTime.value) {
  let h = 0
  for (const s of SWELL) h += s.a * Math.sin(s.k * (s.dx * x + s.dz * z) - s.w * t)
  return h * W.uWaveAmp.value
}
export const GLSL_SWELL = /* glsl */ `
vec3 swell(vec2 p){ // height, dh/dx, dh/dz
  vec3 r=vec3(0.); float c;
  ${SWELL.map(s => `c=${s.k.toFixed(6)}*(${s.dx.toFixed(4)}*p.x+${s.dz.toFixed(4)}*p.y)-${s.w.toFixed(6)}*uTime; r+=${s.a.toFixed(4)}*vec3(sin(c), ${(s.k * s.dx).toFixed(6)}*cos(c), ${(s.k * s.dz).toFixed(6)}*cos(c));`).join('\n  ')}
  return r*uWaveAmp;
}`

export const WAVE_TILE = 26
const CAU_TILE = 13

/** Clear air, a veil of high cirrus, and towers of cumulus marched through a real layer of cloud. It is painted a strip at a time into a panorama. */
export const SKY_GLSL = /* glsl */ `
uniform vec2 uWind;
// kilometres; flat bases at 1.1, crowns that boil up to 2.9
float cumulus(vec3 p, int oct){
  float h=(p.y-1.1)/1.8; if(h<0.||h>1.) return 0.; vec3 q=p+vec3(uWind.x,0.,uWind.y);
  float w=vnoise(vec3(q.xz*.17,3.))*.30+vnoise(vec3(q.xz*.83+7.,9.))*.46+vnoise(vec3(q.xz*2.1+3.,5.))*.24;   // where the towers stand
  float top=sat((w-mix(.72,.46,uCloud))*4.6); if(top<=0.) return 0.; top*=1.75-.85*top; float k=smoothstep(0.,.07,h)*smoothstep(top*1.06+.02,top*.35,h);
  float n=0., a=.52; vec3 r=q*vec3(2.3,2.6,2.3)+vec3(0.,-uWind.x*.4,0.); for(int i=0;i<oct;i++){ n+=a*(1.-abs(vnoise(r)*2.-1.)); r=ROT3*r*2.23+3.1; a*=.47; } return sat((k*1.02+n*1.20-1.22)*3.4)*smoothstep(0.,.12,top); }
vec3 skyColor(vec3 d, int steps){
  float y=max(d.y,0.), mu=max(dot(d,uSunAir),0.), day=1.-uNight;
  vec3 c=mix(uHorizon,uZenith,1.-pow(1.-y,3.4)); c=mix(c,uHorizon*1.12+uSunE*.03,exp(-y*17.)*.55);
  c+=uGlow*(.20*pow(mu,6.)*(1.-y*.5)+.42*pow(mu,48.)+1.5*pow(mu,900.));
  if(d.y<.012) return c;
  { vec2 p=d.xz/(d.y+.12)*.8+uWind*.05, w=vec2(fbm(p*.6+3.1,3),fbm(p*.6+9.2,3)); vec2 q=p*mat2(.42,.31,-1.9,2.5)*.5+w*1.3;  // cirrus, combed by the wind
    float n=fbm(q,5)*.5+.5, v=vnoise(p*.55+4.); float a=smoothstep(.42,.95,n*(.55+.75*v))*smoothstep(.03,.30,d.y)*(.25+.45*uCloud); c=mix(c,uHorizon*.55+uSunE*.24+uGlow*pow(mu,10.)*.7,a); }
  // cumulus
  float t0=1.1/d.y, t1=2.9/d.y; if(t0<42.){ t1=min(t1,t0+7.); float dt=(t1-t0)/float(steps), j=hash12(gl_FragCoord.xy), T=1.; vec3 L=vec3(0.); float hg=mix(1.,.55+.9*pow(mu,5.)+1.9*pow(mu,28.),.8);
    vec3 sun=uSunE*1.05, amb=mix(uHorizon,uZenith,.55)*.9+uAmbE*.10; float tw=0., ws=0.;
    for(int i=0;i<steps;i++){ float t=t0+(float(i)+j)*dt; vec3 p=d*t; float q=cumulus(p,5); if(q<=.003) continue; float s=0., l=.07; for(int k=0;k<4;k++){ s+=cumulus(p+uSunAir*l*1.4,3)*l; l*=2.; }
      float od=q*dt*7., a=1.-exp(-od), h=sat((p.y-1.1)/1.8); float li=exp(-s*7.)*.68+.26*exp(-s*1.7)+.06; li*=mix(1.,1.-exp(-q*6.-.5),.35);
      vec3 e=sun*li*hg*.86+amb*(.24+.60*h)+uSunE*.03*(1.-h); L+=T*a*e; ws+=T*a; tw+=T*a*t; T*=1.-a; if(T<.02) break; }
    float far=1.-exp(-tw/max(ws,1e-3)*.045); L=mix(L,c*(1.-T),far*.85); c=c*T+L; }
  return c;
}`

export class WaterEnv {
  waves: WebGLRenderTarget; caustics: WebGLRenderTarget; sky: WebGLRenderTarget
  private wMat: ShaderMaterial; private cMesh: Mesh; private sMat: ShaderMaterial
  private wList = spectrum(11, NW, WAVE_TILE, 1, 34, 0.17, 0.85, 0.12)
  private cList = spectrum(29, NC, CAU_TILE, 1.6, 21, 0.17, 1.9, 0.30)
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private frame = 0; private strip = 0; private raw: WebGLRenderTarget; private soft: ShaderMaterial

  constructor(private r: WebGLRenderer, private q: { causticRes: number; causticGrid: number; sky?: number }) {
    const tile = { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 } as const
    this.waves = new WebGLRenderTarget(512, 512, tile)
    this.caustics = new WebGLRenderTarget(q.causticRes, q.causticRes, { ...tile, anisotropy: 8 })
    this.raw = new WebGLRenderTarget(q.causticRes, q.causticRes, { ...tile, generateMipmaps: false, minFilter: LinearFilter, anisotropy: 1 })
    this.soft = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D A; void main(){ vec2 t=1./vec2(textureSize(A,0)); vec3 s=texture(A,vUv).rgb*.28; for(int i=0;i<6;i++){ float a=float(i)*1.0472+.3; s+=texture(A,vUv+vec2(cos(a),sin(a))*t*1.35).rgb*.12; } o=vec4(s,1.); }`, { A: { value: this.raw.texture } })
    const sw = q.sky ?? 1024; this.sky = new WebGLRenderTarget(sw, sw / 2, { ...tile, wrapT: ClampToEdgeWrapping, anisotropy: 1 })
    W.uWaves.value = this.waves.texture; W.uCaustics.value = this.caustics.texture; W.uSkyTex.value = this.sky.texture

    this.wMat = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform vec4 uW[${NW}];
      void main(){ vec2 p=vUv*6.28318530718; float h=0.; vec2 g=vec2(0.);
        for(int i=0;i<${NW};i++){ vec4 w=uW[i]; float c=dot(w.xy,p)+w.w; h+=w.z*sin(c); g+=w.z*cos(c)*w.xy; }
        g*=${(TAU / WAVE_TILE).toFixed(8)}; o=vec4(h,g,dot(g,g)); }`,
      { uW: { value: this.wList.map(() => new Vector4()) } })

    // caustics: a sheet of water refracts a grid of light rays onto a plane; brightness = how much each spot got squeezed
    const G = q.causticGrid, pos: number[] = [], idx: number[] = []
    for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) pos.push(-0.16 + 1.32 * x / G, -0.16 + 1.32 * y / G, 0)
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const a = y * (G + 1) + x; idx.push(a, a + 1, a + G + 1, a + 1, a + G + 2, a + G + 1) }
    const geo = new InstancedBufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.instanceCount = 3
    const cMat = new ShaderMaterial({
      glslVersion: GLSL3, depthTest: false, depthWrite: false, transparent: true, side: 2,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
      uniforms: { uW: { value: this.cList.map(() => new Vector4()) } },
      vertexShader: /* glsl */ `
        uniform vec4 uW[${NC}]; out float vDet; flat out int vCh;
        void main(){ vec2 u=position.xy, p=u*6.28318530718; vec2 g=vec2(0.); vec3 H=vec3(0.);   // slope, and how the slope itself bends: that is what focuses light
          for(int i=0;i<${NC};i++){ vec4 w=uW[i]; float c=dot(w.xy,p)+w.w; g+=w.z*cos(c)*w.xy; H-=w.z*sin(c)*vec3(w.x*w.x,w.x*w.y,w.y*w.y); }
          g*=${(TAU / CAU_TILE).toFixed(8)}; H*=${(TAU * TAU / CAU_TILE).toFixed(8)};
          float D=${(1.75 / CAU_TILE).toFixed(6)}*(.985+.015*float(gl_InstanceID));
          vec2 q=u-g*D; vDet=(1.-D*H.x)*(1.-D*H.z)-D*D*H.y*H.y; vCh=gl_InstanceID; gl_Position=vec4(q*2.-1.,0.,1.); }`,
      fragmentShader: /* glsl */ `
        in float vDet; flat in int vCh; out vec4 o;
        void main(){ float i=1./max(abs(vDet),.075+fwidth(vDet)*.5);
          o=vec4(vCh==0?i:0., vCh==1?i:0., vCh==2?i:0., 1.); }`,
    })
    this.cMesh = new Mesh(geo, cMat); this.cMesh.frustumCulled = false

    this.sMat = fsMat(/* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime,uCloud,uNight; uniform int uSteps; uniform vec3 uSunAir,uSunE,uAmbE,uZenith,uHorizon,uGlow; in vec2 vUv; out vec4 o;
      ${SKY_GLSL}
      void main(){ float ph=(vUv.x-.5)*2.*PI, th=vUv.y*PI; vec3 d=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph));
        d.y=abs(d.y); o=vec4(min(skyColor(d,uSteps),vec3(40.)),1.); }`,
      { uTime: W.uTime, uCloud: W.uCloud, uNight: W.uNight, uSunAir: W.uSunAir, uSunE: W.uSunE, uAmbE: W.uAmbE, uWind: W.uWind, uSteps: { value: sw > 1024 ? 72 : 44 }, uZenith: W.uZenith, uHorizon: W.uHorizon, uGlow: W.uGlow })
  }

  update(force = false) {
    const t = W.uTime.value, r = this.r
    const fill = (l: Wave[], u: Vector4[], sp: number) => l.forEach((w, i) => u[i].set(w.i, w.j, w.a, (w.p - w.w * t * sp) % TAU))
    fill(this.wList, this.wMat.uniforms.uW.value, 1)
    const cm = this.cMesh.material as ShaderMaterial
    fill(this.cList, cm.uniforms.uW.value, 0.42)
    blit(r, this.wMat, this.waves)
    r.setRenderTarget(this.raw); r.setClearColor(0, 0); r.clear(); r.render(this.cMesh, this.cam); blit(r, this.soft, this.caustics)
    // the sky: a full sheet when asked, otherwise one of 24 strips a frame. Only the upper half exists; the lower mirrors it.
    if (force || !this.frame) { W.uWind.value.set(t * .010, t * .005); this.sky.scissorTest = false; blit(r, this.sMat, this.sky) }
    else { const N = 24, i = this.strip = (this.strip + 1) % N, w = this.sky.width / N, h = this.sky.height; if (!i) W.uWind.value.set(t * .010, t * .005); this.sky.scissorTest = true; this.sky.scissor.set(Math.floor(i * w), 0, Math.ceil(w) + 1, h); this.sky.texture.generateMipmaps = i === N - 1 || i === N / 2; blit(r, this.sMat, this.sky); this.sky.scissorTest = false }
    this.frame++
  }
}

type V3 = [number, number, number]
interface Key { h: number; sun: V3; amb: V3; zen: V3; hor: V3; glow: V3; night: number }
const KEYS: Key[] = [
  { h: 0, sun: [0.16, 0.26, 0.42], amb: [0.028, 0.05, 0.1], zen: [0.004, 0.009, 0.026], hor: [0.012, 0.026, 0.055], glow: [0.10, 0.15, 0.24], night: 1 },
  { h: 5.0, sun: [0.16, 0.24, 0.40], amb: [0.035, 0.055, 0.11], zen: [0.008, 0.016, 0.045], hor: [0.05, 0.06, 0.10], glow: [0.13, 0.15, 0.22], night: 0.9 },
  { h: 6.4, sun: [2.3, 1.15, 0.52], amb: [0.32, 0.33, 0.5], zen: [0.09, 0.15, 0.36], hor: [0.95, 0.48, 0.30], glow: [1.7, 0.75, 0.3], night: 0.1 },
  { h: 8.5, sun: [3.0, 2.55, 1.95], amb: [0.5, 0.66, 0.85], zen: [0.06, 0.20, 0.60], hor: [0.52, 0.64, 0.82], glow: [1.2, 0.9, 0.6], night: 0 },
  { h: 12, sun: [3.3, 3.15, 2.8], amb: [0.55, 0.78, 0.98], zen: [0.045, 0.19, 0.66], hor: [0.36, 0.62, 0.92], glow: [1.0, 0.9, 0.74], night: 0 },
  { h: 15.5, sun: [3.2, 2.85, 2.3], amb: [0.52, 0.70, 0.90], zen: [0.05, 0.19, 0.60], hor: [0.46, 0.63, 0.86], glow: [1.15, 0.9, 0.62], night: 0 },
  { h: 17.6, sun: [2.9, 1.65, 0.75], amb: [0.42, 0.42, 0.56], zen: [0.11, 0.19, 0.42], hor: [1.05, 0.58, 0.32], glow: [2.0, 0.95, 0.4], night: 0 },
  { h: 18.8, sun: [1.4, 0.55, 0.32], amb: [0.22, 0.20, 0.36], zen: [0.06, 0.08, 0.24], hor: [0.75, 0.28, 0.26], glow: [1.5, 0.45, 0.28], night: 0.35 },
  { h: 20.2, sun: [0.15, 0.24, 0.40], amb: [0.035, 0.055, 0.12], zen: [0.007, 0.014, 0.042], hor: [0.035, 0.045, 0.09], glow: [0.1, 0.13, 0.2], night: 0.95 },
  { h: 24, sun: [0.16, 0.26, 0.42], amb: [0.028, 0.05, 0.1], zen: [0.004, 0.009, 0.026], hor: [0.012, 0.026, 0.055], glow: [0.10, 0.15, 0.24], night: 1 },
]
const mix3 = (o: Vector3, a: V3, b: V3, t: number) => o.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))

/** Set sun, sky and light colours for an hour of the day (0–24). */
export function setTimeOfDay(h: number) {
  h = ((h % 24) + 24) % 24
  let i = 0; while (h > KEYS[i + 1].h) i++
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, (h - a.h) / (b.h - a.h))
  mix3(W.uSunE.value, a.sun, b.sun, t); mix3(W.uAmbE.value, a.amb, b.amb, t)
  mix3(W.uZenith.value, a.zen, b.zen, t); mix3(W.uHorizon.value, a.hor, b.hor, t); mix3(W.uGlow.value, a.glow, b.glow, t)
  W.uNight.value = lerp(a.night, b.night, t)
  // the sun by day, the moon by night: both climb from the east and set in the west
  const day = h > 5.7 && h < 19.5
  const f = day ? (h - 5.7) / 13.8 : (((h - 19.5 + 24) % 24) / 10.2)
  const el = Math.max(Math.sin(f * Math.PI) * (day ? 1.18 : 0.95), 0.035), az = lerp(-0.9, 2.4, f)
  const ce = Math.cos(Math.min(el, 1.35)), se = Math.sin(Math.min(el, 1.35))
  const s = W.uSunAir.value.set(Math.cos(az) * ce, se, Math.sin(az) * ce).normalize()
  const x = s.x / 1.333, z = s.z / 1.333
  W.uSunDir.value.set(x, Math.sqrt(1 - x * x - z * z), z)
  // dip light during the sun/moon hand-over so the direction change is never seen
  const swap = Math.min(Math.abs(h - 5.7), Math.abs(h - 19.5))
  W.uSunE.value.multiplyScalar(lerp(0.12, 1, sat(swap / 0.5)))
}
