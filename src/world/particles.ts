import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, GLSL3, Group, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, Vector3 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { rng } from '../core/math'
import { seaHeight } from '../water/env'

export const VIEW = { uPx: { value: 800 } } // pixels per metre at 1 m
/** Marine snow: endless, because the box of specks wraps around the camera. */
export function makeSnow(n: number) {
  const g = new BufferGeometry(), r = rng(9), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new Float32BufferAttribute(a, 4))
  const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...W, ...VIEW },
    vertexShader: /* glsl */ `#define WATER_VS
${GLSL_NOISE}${GLSL_WATER} in vec4 aR; uniform float uPx; out vec3 vC; out float vS;
      void main(){ float S=aR.w<.7?13.:34.; vec3 v=vec3(.10*sin(uTime*.13+aR.x*40.),-.035-.03*aR.y,.09*cos(uTime*.11+aR.z*40.)); vec3 p=aR.xyz*S+v*uTime*.9; p+=vec3(sin(uTime*.4+aR.w*90.),sin(uTime*.31+aR.x*80.),cos(uTime*.37+aR.y*70.))*.12; p=mod(p-uCam+S*.5,S)-S*.5; vec3 w=uCam+p; float d=length(p);
        vec3 pv=w-uPlayer.xyz; float f=max(0.,1.-length(pv)/(uPlayer.w*1.6+.2)); w+=normalize(pv+1e-3)*f*f*uPlayer.w*.5+uPlayerVel*f*f*.12;
        float sz=mix(.0022,.0085,pow(aR.y,5.))*(S>20.?2.:1.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); float px=sz*uPx/max(gl_Position.w,.05); vS=px; gl_PointSize=clamp(px,1.3,22.); float dim=min(1.,px*px/1.69); float fade=smoothstep(S*.5,S*.34,d)*smoothstep(.12,.5,d)*step(w.y,-.05);
        vec3 rd=p/max(d,.01); float ph=.35+.9*hgPhase(dot(rd,uSunDir),.65)*.35; vec3 L=(uSunE*ph*causticL(w,2.)*shadow1(w)+uAmbE*.5)*downwell(w.y); float deep=smoothstep(-70.,-130.,w.y); L+=deep*vec3(.05,.6,.9)*step(.85,aR.x)*(.5+.5*sin(uTime*2.+aR.z*60.))*2.; vC=L*exp(-uC*d)*fade*dim*.17; }`,
    fragmentShader: /* glsl */ `in vec3 vC; in float vS; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); float a=exp(-r*2.6)*step(r,1.); o=vec4(vC*a,1.); }` })
  const p = new Points(g, m); p.frustumCulled = false; p.renderOrder = 80; return p
}

/** Bubbles, spray and sparks share one CPU ring buffer. */
export class Fizz {
  points: Points; private g = new BufferGeometry(); private p: Float32Array; private a: Float32Array; private v: Float32Array; private life: Float32Array; private k = 0; private live = 0
  constructor(private n = 2600) {
    this.p = new Float32Array(n * 3); this.a = new Float32Array(n * 4); this.v = new Float32Array(n * 3); this.life = new Float32Array(n)
    for (const [k, b, s] of [['position', this.p, 3], ['aA', this.a, 4]] as const) { const at = new BufferAttribute(b, s); at.setUsage(DynamicDrawUsage); this.g.setAttribute(k, at) }
    const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...W, ...VIEW },
      vertexShader: /* glsl */ `in vec4 aA; uniform float uPx; uniform vec3 uCam; out vec4 vA; out vec3 vW; void main(){ vA=aA; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); float s=aA.x*uPx*2./max(gl_Position.w,.05); gl_PointSize=aA.x<=0.?0.:clamp(s,1.5,240.); if(aA.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: /* glsl */ `${GLSL_NOISE}${GLSL_WATER} in vec4 vA; in vec3 vW; out vec4 o; // size, kind, alpha, hue
        void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=length(q); if(r>1.) discard; vec3 T=waterT(vW), dw=downwell(vW.y), sun=uSunE*dw, amb=uAmbE*dw; vec3 c; float a;
          if(vA.y<.5){ float z=sqrt(1.-r*r); vec3 n=vec3(q,z); float rim=pow(r,5.); float hi=smoothstep(.30,.02,length(q-vec2(-.32,.42))), lo=smoothstep(.55,.0,length(q-vec2(.30,-.40)))*.35; c=(sun*.55+amb)*(rim*.85+hi*2.2+lo*.5+.03); a=rim*.35+.02+hi*.3; }
          else if(vA.y<1.5){ float big=smoothstep(.06,.4,vA.x); float s=mix(exp(-r*r*3.),exp(-r*r*2.6)*(1.-r)*.55*smoothstep(.25,.85,vnoise(vec3(q*2.4,vA.w*61.))*.75+vnoise(vec3(q*6.,vA.w*37.))*.35),big); c=(uSunE*.9+uAmbE*1.2)*s*.55; a=s*.5; T=vec3(1.); }
          else if(vA.y<2.5){ float s=exp(-r*r*7.)+.25*exp(-r*r*2.2)*(1.-r); c=hsv(vA.w,.62,1.)*s*2.4; a=0.; }
          else { float n=vnoise(vec3(q*1.9+vA.w*47.,vA.w*31.+uTime*.12))*.65+vnoise(vec3(q*4.6-vA.w*23.,uTime*.2))*.35; float s=smoothstep(1.,.15,r+n*.75-.25); bool ink=vA.y<3.5; vec3 col=ink?vec3(.012,.009,.014):vec3(.62,.54,.42); c=(sun*.30+amb*.8)*col*s*(ink?1.:.42); a=s*(ink?.88:.40); } // ink, and puffs of sand
          o=vec4(c*T,a)*vA.z; }` })
    this.points = new Points(this.g, m); this.points.frustumCulled = false; this.points.renderOrder = 82
  }
  emit(kind: 0 | 1 | 2 | 3 | 4, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, hue = .5) {
    const i = this.k++ % this.n; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.a[i * 4] = size; this.a[i * 4 + 1] = kind; this.a[i * 4 + 2] = 1; this.a[i * 4 + 3] = hue; this.life[i] = life; this.live = Math.max(this.live, 1)
  }
  burst(kind: 0 | 1 | 2 | 3 | 4, p: Vector3, n: number, spread: number, size: number, speed: number, life: number, vel?: Vector3, hue = .5) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), k = spread * Math.cbrt(Math.random()), sp = speed * (.3 + Math.random()); this.emit(kind, p.x + Math.cos(a) * s * k, p.y + u * k, p.z + Math.sin(a) * s * k, Math.cos(a) * s * sp + (vel?.x ?? 0), (kind === 1 ? Math.abs(u) * 1.4 : u) * sp + (vel?.y ?? 0), Math.sin(a) * s * sp + (vel?.z ?? 0), size * (.35 + Math.random() * Math.random() * 1.4), life * (.5 + Math.random()), hue + (Math.random() - .5) * .08) }
  }
  update(dt: number) {
    if (!this.live) return; this.live = 0; const { p, v, a, life } = this, t = W.uTime.value
    for (let i = 0; i < this.n; i++) { if (life[i] <= 0) continue; const j = i * 3, k = i * 4, kind = a[k + 1]; life[i] -= dt
      if (kind === 0) { const r = a[k], up = Math.min(.9, .16 + r * 16); const f = Math.exp(-3 * dt); v[j] = v[j] * f + Math.sin(t * 7 + i) * .012; v[j + 2] = v[j + 2] * f + Math.cos(t * 6 + i * 1.7) * .012; v[j + 1] = up + (v[j + 1] - up) * f; if (p[j + 1] > seaHeight(p[j], p[j + 2]) - .02) life[i] = 0 }
      else if (kind === 1) { v[j + 1] -= 9.81 * dt; if (p[j + 1] < seaHeight(p[j], p[j + 2]) - .1 && v[j + 1] < 0) life[i] = 0 }
      else { const f = Math.exp(-2.2 * dt); v[j] *= f; v[j + 1] *= f; v[j + 2] *= f }
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; a[k + 2] = Math.min(1, life[i] * (kind > 2 ? .7 : 1.6)); if (kind > 2) { a[k] *= 1 + dt * (kind === 3 ? .75 : .55); if (kind === 4) v[j + 1] -= dt * .05 } if (life[i] <= 0) a[k] = 0; else this.live++ }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.aA.needsUpdate = true
  }
}
export const fxGroup = () => new Group()
