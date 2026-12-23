import { BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Uint32BufferAttribute, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_SWELL, SKY_GLSL, WAVE_TILE } from '../water/env'
import { GLSL_FIELD, type Field } from './height'

/** The skin between two worlds. From below: Snell's window ringed by mirror. From above: sky, glitter, foam. */
export function makeSurface(f: Field) {
  const pos: number[] = [], idx: number[] = [], R = 78, S = 128
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const t = i / R, d = .02 + 46 * t * t + 1500 * Math.pow(t, 7), a = j / S * Math.PI * 2; pos.push(Math.cos(a) * d, 0, Math.sin(a) * d) }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(new Uint32BufferAttribute(idx, 1))
  const rip = [...Array(10)].map(() => new Vector4(0, 0, -99, 0))
  const m = new ShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
    uniforms: { ...W, uRip: { value: rip }, uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex } },
    vertexShader: /* glsl */ `uniform float uTime,uWaveAmp; uniform vec3 uCam; out vec3 vW; flat out float vUnd; ${GLSL_SWELL}
      void main(){ vUnd=uCam.y<swell(uCam.xz).x?1.:0.; vec2 p=position.xz+uCam.xz; float d=length(position.xz); float k=1.-smoothstep(120.,420.,d); vW=vec3(p.x,swell(p).x*k,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      ${GLSL_SWELL}
      ${GLSL_FIELD}
      ${SKY_GLSL}
      in vec3 vW; flat in float vUnd; out vec4 o; uniform vec4 uRip[10];
      vec2 waveSlope(vec2 p, float d){ float l=log2(1.+d*.05); vec2 a=textureLod(uWaves,p*${(1 / WAVE_TILE).toFixed(6)},l).yz, b=textureLod(uWaves,CROT*p*${(1 / (WAVE_TILE * .37)).toFixed(6)}+.31,l+1.).yz; return a+(b*CROT)*.45*exp(-d*.03); }
      void main(){
        vec3 v=vW-uCam; float d=length(v); vec3 rd=v/d; vec3 sw=swell(vW.xz); float far=smoothstep(60.,420.,d);
        vec2 s=sw.yz*(1.-far)+waveSlope(vW.xz,d)*uWaveAmp*mix(1.,.45,far);
        float foam=0.;
        for(int i=0;i<10;i++){ vec4 r=uRip[i]; float t=uTime-r.z; if(t<0.||t>7.||r.w<=0.) continue; vec2 q=vW.xz-r.xy; float l=length(q)+1e-3; float R=t*(1.6+r.w*.5); float e=exp(-pow((l-R)/(.35+.25*r.w+t*.12),2.))*exp(-t*.7)*r.w; s+=q/l*cos((l-R)*5./(1.+r.w*.3))*e*.35; foam+=smoothstep(R+.4,0.,l)*exp(-t*1.1)*r.w*smoothstep(.35,.75,vnoise(vec3(vW.xz*3.,t*1.5))+.25*exp(-t))*.9+e*.25*vnoise(vec3(vW.xz*6.,t)); }
        vec3 n=normalize(vec3(-s.x,1.,-s.y));
        if(vUnd>.5){ // ---------------- from below
          vec3 N=-n; float c=max(dot(-rd,N),0.); vec3 T=refract(rd,N,1.333);
          float F=1.; vec3 sky=vec3(0.);
          if(dot(T,T)>.01){ float ct=max(dot(T,-N),0.), ci=c; float rs=(1.333*ci-ct)/(1.333*ci+ct), rp=(1.333*ct-ci)/(1.333*ct+ci); F=sat(.5*(rs*rs+rp*rp)); T.y=max(T.y,.02); T=normalize(T);
            sky=skySampleL(T,1.5+F*3.); float sd=max(dot(T,uSunAir),0.); sky+=uSunE*(pow(sd,900.)*26.+pow(sd,90.)*1.1)*mix(1.,.35,uNight); sky*=1.25; }
          vec3 Rr=reflect(rd,N); Rr.y=min(Rr.y,-.02); Rr=normalize(Rr); vec3 p0=vec3(vW.x,-.05,vW.z);
          // the mirror shows the sea floor and the glow of deep water
          float gh=textureLod(uNT,fieldUV(vW.xz+Rr.xz/max(-Rr.y,.12)*6.),3.).w; float td=clamp(-gh/max(-Rr.y,.05),0.,400.); vec3 k=max(uC-uKd*Rr.y,vec3(2e-3)); vec3 refl=scatterSrc(Rr)*(1.-exp(-k*td))/k + vec3(.42,.40,.33)*(uSunE*.9+uAmbE)*downwell(gh)*exp(-uC*td)*.42;
          vec3 col=mix(sky,refl,F); col+=foam*(uSunE*.35+uAmbE)*.8;
          col=col*exp(-uC*d)+inscatter(uCam,rd,d); o=vec4(col,1.);
        } else { // ------------------------------ from above
          float c=max(dot(-rd,n),.0); float a2=.0004+far*.004; float F=.02+.98*pow(1.-c,5.)/(1.+far*2.2); vec3 R=reflect(rd,n); R.y=abs(R.y)+.01+.22*far+.05; R=normalize(R);
          vec3 refl=skySampleL(R,.5+far*2.); float sd=max(dot(R,uSunAir),0.); refl+=uSunE*(pow(sd,1400.)*70.+pow(sd,180.)*2.2)*mix(1.,.3,uNight); refl=min(refl,vec3(30.));
          float sss=pow(max(dot(rd,-uSunAir*vec3(1.,-1.,1.)),0.),3.)*smoothstep(-.15,.45,sw.x)*.35; vec3 body=uB*(uSunE+uAmbE)*60.*sss;
          float gh=fieldH(vW.xz); float shore=smoothstep(-1.1,-.05,gh-sw.x+.25*sin(uTime*.7+vnoise(vW.xz*.2)*6.)); foam+=shore*smoothstep(.42,.7,vnoise(vec3(vW.xz*1.6,uTime*.4))+shore*.35);
          float cap=smoothstep(.30,.55,sw.x)*smoothstep(.55,.8,vnoise(vec3(vW.xz*vec2(.9,.5),uTime*.25)))*.25*(1.-far); foam=sat(foam+cap);
          vec3 fc=(uSunE*.55*max(uSunAir.y,.15)+uAmbE*.8)*.9; vec3 col=refl*F+body; col=mix(col,fc,foam); float al=mix(sat(F+.03),1.,foam);
          float hz=1.-exp(-d*.0009); col=mix(col,uHorizon*.92,hz*hz); al=mix(al,1.,hz*hz);
          o=vec4(col,al); }
      }`,
  })
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 60; let k = 0
  return { mesh, ripple(p: Vector3, size: number) { rip[k++ % rip.length].set(p.x, p.z, W.uTime.value, size) } }
}
export type Surface = ReturnType<typeof makeSurface>
