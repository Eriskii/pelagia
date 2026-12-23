import { BufferGeometry, CustomBlending, Float32BufferAttribute, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Uint32BufferAttribute, Vector3 } from 'three'
import { W } from '../../water/optics'
import { SET_HEAD, type Put, type Stage } from './kit'

/** Billowing smoke as a skin of rolling noise: one mesh, no sprites. Radius at the mouth is the instance scale; colour's first channel sets the height in metres. */
export function smoke(st: Stage, at: Put[], seg = 30, rows = 60) {
  const g = new BufferGeometry(), U: number[] = [], I: number[] = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) U.push(i / rows, j / seg)
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, b + 1, a, b + 1, a + 1) }
  g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('position', new Float32BufferAttribute(new Float32Array(U.length / 2 * 3).fill(0).map((_, i) => i % 3 === 1 ? U[Math.floor(i / 3) * 2] * 16 : 0), 3)); g.setIndex(new Uint32BufferAttribute(I, 1)); g.computeBoundingSphere()
  const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...W, ...st.u, uTA: { value: null }, uTN: { value: null } },
    vertexShader: /* glsl */ `in vec4 iP,iT; uniform float uTime; uniform vec4 uPlayer; out vec3 vWp,vN,vNo,vOb,vLo; out vec4 vCol; out vec2 vUv; out float vGlow; flat out vec4 vQ; flat out float vSeed;
      vec3 h3(vec3 p){ uvec3 v=uvec3(ivec3(floor(p))+32768); v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v)*(1./4294967295.); }
      float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z); }
      float H,R0,sd; float rad(float t){ return R0*(.95+1.2*smoothstep(0.,.05,t))+H*(.030*sqrt(t)+.105*t); }
      vec3 axis(float t){ float y=t*H; float k=t*t; return vec3(.34*k*H+sin(y*.42-uTime*.5+sd*9.)*.55*t+sin(y*1.1-uTime*1.1+sd*5.)*.16*t, y, .16*k*H+cos(y*.36-uTime*.43+sd*7.)*.5*t); }
      vec3 S(float t, float a){ vec3 c=axis(t); float r=rad(t); vec3 d=vec3(cos(a),0.,sin(a)); float f=1./(r*.95+.05), v=1.4; vec3 q=vec3(d.x*r*1.25,(c.y-uTime*v*(1.-.35*t))*.8,d.z*r*1.25)*f+sd*31.; float n=1.-abs(vn(q)*2.-1.), n2=1.-abs(vn(q*2.1+7.)*2.-1.); r*=.62+.62*n*n+.16*n2; return iP.xyz+c+d*r+vec3(0.,(n-.5)*r*.12,0.); }
      void main(){ H=iT.r; R0=iP.w; sd=iT.w; float t=uv.x, a=uv.y*6.28318; vec3 p=S(t,a), e1=S(t+.012,a)-p, e2=S(t,a+.16)-p; vec3 n=normalize(cross(e1,e2)); vec3 v=p-uPlayer.xyz; float l=length(v); p+=v/max(l,.01)*max(0.,uPlayer.w*1.3-l)*.7;
        vWp=p; vN=n; vNo=n; vOb=p; vLo=vec3(cos(a),t,sin(a)); vCol=vec4(iT.rgb,1.); vUv=uv; vGlow=iT.g; vQ=vec4(0.); vSeed=sd; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */ `${SET_HEAD} void main(){ float t=vUv.x; vec3 n=normalize(vN), V=normalize(uCam-vWp); vec3 q=vWp*vec3(1.,.9,1.)*2.6-vec3(0.,uTime*3.6*(1.-.35*t),0.); float a1=vnoise(q+vSeed*9.), a2=vnoise(q*2.6); vec3 g=vec3(a1-.5,a2-.5,vnoise(q.zxy*1.3)-.5); n=normalize(n+g*1.1); float nv=max(dot(normalize(vN),V),0.);
      Surf s; s.albedo=mix(vec3(.045,.040,.040),vec3(.16,.16,.17),smoothstep(0.,.8,t))*(.45+1.*a1); s.n=n; s.rough=1.; s.metal=0.; s.ao=.35+.65*a1; s.trans=.5; s.irid=0.; s.sheen=0.; s.emis=vec3(0.);
      vec3 col=local(s,vWp)*.55+s.albedo*ambientAt(vWp,n)*1.3+vec3(1.,.27,.05)*exp(-t*vCol.r*1.5)*1.5*vGlow*(.25+a1);
      float al=min(1.,1.25*pow(nv,1.25))*smoothstep(.12,.62,a1*.55+a2*.30+nv*.55-.28*t)*mix(1.,.6,smoothstep(.25,.95,t))*smoothstep(1.,.5,t)*smoothstep(.15,.9,distance(vWp,uCam)); col=applyWater(col,vWp); o=vec4(col*al,al); }` })
  const me = st.add([g], at, { color: m }, [90], { order: 70, pad: 8 }); return me
}

/** Motes that rise from something warm. */
export function embers(st: Stage, at: Vector3[], n: number, h: number, hot: string, size = .012) {
  const g = new BufferGeometry(), P: number[] = [], A: number[] = []; for (let i = 0; i < n; i++) { const a = at[i % at.length]; P.push(a.x + (st.r() - .5) * .5, a.y, a.z + (st.r() - .5) * .5); A.push(st.r(), st.r(), st.r(), st.r()) } g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('aR', new Float32BufferAttribute(A, 4)); g.computeBoundingSphere(); g.boundingSphere!.radius += h
  return { g, m: new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uTime: W.uTime, uCam: W.uCam, uC: W.uC, uPx: PX },
    vertexShader: /* glsl */ `in vec4 aR; uniform float uTime,uPx; uniform vec3 uCam,uC; out vec3 vC; void main(){ float t=fract(aR.x+uTime*(.05+.05*aR.y)); vec3 p=position; float y=t*${h.toFixed(1)}; p+=vec3(sin(uTime*.7+aR.z*40.+y*.9)*.35+(aR.z-.5)*y*.28,y,cos(uTime*.6+aR.w*40.+y*.8)*.35+(aR.w-.5)*y*.28); float d=distance(p,uCam); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float px=${size.toFixed(4)}*(.5+aR.y*aR.y*1.8)*uPx/max(gl_Position.w,.05); gl_PointSize=clamp(px,1.3,18.); vC=${hot}*smoothstep(0.,.06,t)*pow(1.-t,1.6)*exp(-uC*d)*(.5+.5*sin(uTime*3.+aR.w*50.))*min(1.,px*px)*smoothstep(.1,.5,d); }`,
    fragmentShader: /* glsl */ `in vec3 vC; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); o=vec4(vC*exp(-r*3.)*step(r,1.),0.); }` }) }
}
import { VIEW } from '../particles'
const PX = VIEW.uPx

/** Glow hanging in the water around a light. */
export function halos(st: Stage, at: { p: Vector3; s: number; c: [number, number, number] }[], far = 90) {
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere()
  const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uTime: W.uTime, uCam: W.uCam, uC: W.uC },
    vertexShader: /* glsl */ `in vec4 iP,iT; uniform float uTime; uniform vec3 uCam,uC; out vec3 vC; out vec2 vQ; void main(){ vec3 v=iP.xyz-uCam; float d=length(v); vec4 e=viewMatrix*vec4(iP.xyz-v/max(d,.1)*min(iP.w*.5,d*.6),1.); e.xy+=position.xy*iP.w; vQ=position.xy; vC=iT.rgb*exp(-uC*d*1.1)*(.86+.14*sin(uTime*1.3+iT.w*40.))*smoothstep(iP.w*.25,iP.w*1.2,d); gl_Position=projectionMatrix*e; }`,
    fragmentShader: /* glsl */ `in vec3 vC; in vec2 vQ; out vec4 o; void main(){ float r=length(vQ); float a=pow(max(1.-r,0.),2.2); o=vec4(vC*a,0.); }` })
  return st.add([g], at.map((a, i) => ({ p: a.p, s: a.s, c: a.c, seed: i * .37 % 1 })), { color: m }, [far], { order: 74, pad: 4 })
}
