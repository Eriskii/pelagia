import { BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Uint32BufferAttribute, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_SWELL, WAVE_TILE } from '../water/env'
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
      in vec3 vW; flat in float vUnd; out vec4 o; uniform vec4 uRip[10];
      // slope of the wavelets in this pixel, and how much steeper and flatter ones it hides
      vec2 waveSlope(vec2 p, float fw, out float var){ float l=log2(max(fw*${(512 / WAVE_TILE).toFixed(3)},1.));
        vec4 a=textureLod(uWaves,p*${(1 / WAVE_TILE).toFixed(6)},l), b=textureLod(uWaves,CROT*p*${(1 / (WAVE_TILE * .37)).toFixed(6)}+.31+uTime*.004,l+1.43), c=textureLod(uWaves,p*CROT*${(1 / (WAVE_TILE * .113)).toFixed(6)}+.77-uTime*.011,l+3.15);
        var=max(a.w-dot(a.yz,a.yz),0.)+.20*max(b.w-dot(b.yz,b.yz),0.)+.10*max(c.w-dot(c.yz,c.yz),0.); return a.yz+(b.yz*CROT)*.45+(CROT*c.yz)*.32; }
      void main(){
        vec3 v=vW-uCam; float d=length(v); vec3 rd=v/d; vec3 sw=swell(vW.xz); float far=smoothstep(60.,420.,d);
        float fw=length(fwidth(vW.xz))*.6, wv; vec2 s=waveSlope(vW.xz,fw,wv)*uWaveAmp; s=sw.yz*(1.-far)+s*mix(1.,.45,far); wv*=uWaveAmp*uWaveAmp;
        float foam=0.;
        for(int i=0;i<10;i++){ vec4 r=uRip[i]; float t=uTime-r.z; if(t<0.||t>7.||r.w<=0.) continue; vec2 q=vW.xz-r.xy; float l=length(q)+1e-3; float R=t*(1.6+r.w*.5); float e=exp(-pow((l-R)/(.35+.25*r.w+t*.12),2.))*exp(-t*.7)*r.w; s+=q/l*cos((l-R)*5./(1.+r.w*.3))*e*.35; foam+=smoothstep(R+.4,0.,l)*exp(-t*1.1)*r.w*smoothstep(.35,.75,vnoise(vec3(vW.xz*3.,t*1.5))+.25*exp(-t))*.9+e*.25*vnoise(vec3(vW.xz*6.,t)); }
        vec3 n=normalize(vec3(-s.x,1.,-s.y));
        if(vUnd>.5){ // ---------------- from below
          vec3 N=-n; float c=max(dot(-rd,N),0.), sg=sqrt(wv*.5+.0002)*mix(1.,.72,c); // inside the window you see the sky; outside it the water is a mirror
          float ci=max(c,.6625), ct=sqrt(max(1.-1.7769*(1.-ci*ci),0.)), rs=(1.333*ci-ct)/(1.333*ci+ct), rp=(1.333*ct-ci)/(1.333*ct+ci), fr=sat(.5*(rs*rs+rp*rp)); fr=c<.6615?1.:fr;
          float k=sat(sg*9.), F=mix(fr,1.-.965*smoothstep(-1.5,1.5,(c-.70)/max(sg,.02)),k);
          vec3 T=refract(rd,normalize(N+(-rd)*max(0.,.67-c)*.9),1.333); vec3 sky=vec3(0.); if(dot(T,T)<.01) T=normalize(vec3(rd.x,.05,rd.z)); T.y=max(T.y,.03); T=normalize(T);
          sky=skySampleL(T,1.+sg*14.); float sd=max(dot(T,uSunAir),0.), w2=.0011+wv*.55; sky+=uSunE*(exp((sd-1.)/(w2*.16))*.022/w2+pow(sd,60.)*.8)*mix(1.,.35,uNight); sky=mix(sky,lum(sky)*vec3(.88,1.,1.04),.45)*1.9;
          vec3 Rr=reflect(rd,N); Rr.y=min(Rr.y,-.02); Rr=normalize(Rr);
          // the mirror shows the sea floor, pale sand and dark reef, and the glow of deep water
          vec2 hit=vW.xz+Rr.xz/max(-Rr.y,.12)*6.; float gh=textureLod(uNT,fieldUV(hit),3.).w; hit=vW.xz+Rr.xz/max(-Rr.y,.10)*max(-gh,.5); gh=textureLod(uNT,fieldUV(hit),2.).w; float td=clamp(-gh/max(-Rr.y,.05),0.,400.); float ml=clamp(log2(sg*td*1.6+1.)+1.,2.,6.5); vec3 mt=textureLod(uMT,fieldUV(hit),ml).rgb; vec3 k3=max(uC-uKd*Rr.y,vec3(2e-3));
          vec3 fl=mix(vec3(.30,.29,.25),vec3(.075,.075,.06),smoothstep(0.,.9,mt.r)); fl=mix(fl,vec3(.06,.08,.06),smoothstep(.55,.9,mt.b)*.6); vec3 refl=scatterSrc(Rr)*(1.-exp(-k3*td))/k3+fl*(uSunE*.9+uAmbE)*downwell(gh)*exp(-uC*td);
          vec3 col=mix(sky,refl,F); col+=foam*(uSunE*.35+uAmbE)*.8;
          col=col*exp(-uC*d)+inscatter(uCam,rd,d); o=vec4(col,1.);
        } else { // ------------------------------ from above
          float c=max(dot(-rd,n),.0); float a2=.0004+far*.004; float F=.02+.98*pow(1.-c,5.)/(1.+far*2.2); vec3 R=reflect(rd,n); R.y=abs(R.y)+.01+.22*far+.05; R=normalize(R);
          vec3 refl=skySampleL(R,.5+far*2.); float sd=max(dot(R,uSunAir),0.); refl+=uSunE*(pow(sd,1400.)*70.+pow(sd,180.)*2.2)*mix(1.,.3,uNight); refl=min(refl,vec3(30.));
          float sss=pow(max(dot(rd,-uSunAir*vec3(1.,-1.,1.)),0.),3.)*smoothstep(-.15,.45,sw.x)*.35; vec3 body=uB*(uSunE+uAmbE)*60.*sss;
          float gh=fieldH(vW.xz); float shore=smoothstep(-1.1,-.05,gh-sw.x+.25*sin(uTime*.7+vnoise(vW.xz*.2)*6.)); foam+=shore*smoothstep(.42,.7,vnoise(vec3(vW.xz*1.6,uTime*.4))+shore*.35);
          float cap=smoothstep(.30,.55,sw.x)*smoothstep(.55,.8,vnoise(vec3(vW.xz*vec2(.9,.5),uTime*.25)))*.25*(1.-far); foam=sat(foam+cap);
          vec3 fc=(uSunE*.55*max(uSunAir.y,.15)+uAmbE*.8)*.9; vec3 col=refl*F+body; col=mix(col,fc,foam); float al=mix(sat(F+.03),1.,foam);
          // far away the sea is painted rather than looked through: pale banks, dark reef, blue deep
          float op=smoothstep(110.,300.,d); if(op>.001){ vec3 Tw=refract(rd,normalize(vec3(n.x*.3,1.,n.z*.3)),.75); float bh=textureLod(uNT,fieldUV(vW.xz+Tw.xz*6.),1.).w, td=clamp(-bh/max(-Tw.y,.1),0.,400.); vec3 k3=max(uC-uKd*Tw.y,vec3(2e-3)), mk=textureLod(uMT,fieldUV(vW.xz),1.).rgb;
            vec3 fl=mix(vec3(.42,.39,.32),vec3(.085,.08,.06),smoothstep(0.,.8,max(mk.r,mk.b*1.2-.6))); if(max(abs(vW.x),abs(vW.z))>${(764).toFixed(1)}) td=400.; vec3 dc=scatterSrc(Tw)*(1.-exp(-k3*td))/k3+fl*(uSunE*.85+uAmbE)*exp(-(uC+uKd)*td); col=mix(col,mix(dc,col,al),op*(1.-foam)); al=mix(al,1.,op); }
          float hz=1.-exp(-d*.0009); col=mix(col,uHorizon*.92,hz*hz); al=mix(al,1.,hz*hz);
          o=vec4(col,al); }
      }`,
  })
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 60; let k = 0
  return { mesh, ripple(p: Vector3, size: number) { rip[k++ % rip.length].set(p.x, p.z, W.uTime.value, size) } }
}
export type Surface = ReturnType<typeof makeSurface>
