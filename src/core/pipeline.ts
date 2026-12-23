import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, UnsignedByteType, DepthTexture, UnsignedIntType, LinearFilter, NearestFilter, Scene, PerspectiveCamera,
  RGFormat, ShaderMaterial, Vector2, Vector3, Matrix4, OrthographicCamera, LessEqualCompare, Vector4, Object3D, Mesh, Material, Texture, FloatType,
} from 'three'
import { blit, fsMat } from './fsquad'
import { GLSL_NOISE } from './glsl'
import { GLSL_WATER, W } from '../water/optics'
import { SHADOW_VP } from '../fish/kit/material'

export interface Quality { sky?: number; samples: number; shadow: number; rays: number; raySteps: number; maxPixels: number; causticRes: number; causticGrid: number; heroTex: number; density: number; /** hollows darkened in screen space: directions, steps */ ao: [number, number] }
export const QUALITY: Record<string, Quality> = {
  low: { sky: 1024, samples: 0, shadow: 1024, rays: 4, raySteps: 12, maxPixels: 1.1e6, causticRes: 512, causticGrid: 192, heroTex: 1024, density: 0.45, ao: [0, 0] },
  medium: { sky: 1024, samples: 4, shadow: 1536, rays: 3, raySteps: 18, maxPixels: 2.0e6, causticRes: 768, causticGrid: 256, heroTex: 2048, density: 0.75, ao: [2, 3] },
  high: { sky: 2048, samples: 4, shadow: 2048, rays: 3, raySteps: 26, maxPixels: 3.4e6, causticRes: 1024, causticGrid: 384, heroTex: 2048, density: 1, ao: [2, 4] },
  ultra: { sky: 2048, samples: 4, shadow: 3072, rays: 2, raySteps: 36, maxPixels: 6.0e6, causticRes: 1024, causticGrid: 448, heroTex: 4096, density: 1.35, ao: [3, 5] },
}

/** Anything that casts a shadow registers the material to use from the sun's point of view. */
export type Caster = Mesh & { userData: { depth?: Material; far?: boolean } }

export class Pipeline {
  main!: WebGLRenderTarget; ldr!: WebGLRenderTarget; ray!: WebGLRenderTarget; ray2!: WebGLRenderTarget; mips: WebGLRenderTarget[] = []
  sh0: WebGLRenderTarget; sh1: WebGLRenderTarget
  w = 0; h = 0; scale = 1
  private shCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private rayMat: ShaderMaterial; private blurMat: ShaderMaterial; private down: ShaderMaterial; private up: ShaderMaterial; private comp: ShaderMaterial; private fin: ShaderMaterial
  fx = {
    exposure: { value: 1 }, bloom: { value: 0.055 }, vignette: { value: 0.32 }, fade: { value: 0 }, fadeCol: { value: new Vector3(0, 0.02, 0.04) },
    dof: { value: new Vector4(0, 10, 0, 0) }, wet: { value: 0 }, sat: { value: 1.08 }, rayGain: { value: 1 }, speed: { value: 0 }, grain: { value: 0.022 },
  }
  casters = new Set<Mesh>()
  /** Rooted scenery, gathered for the sun only when a shadow map asks for it. */
  ground: { shade: Scene[]; shadow(which: 0 | 1, c: Vector3, sun: Vector3, half: number): void } | null = null
  private farAt = new Vector3(1e9, 0, 0); private farAge = 0
  hollow: WebGLRenderTarget | null = null; private hollow2: WebGLRenderTarget | null = null; private aoMat: ShaderMaterial; private aoBlur: ShaderMaterial

  constructor(public r: WebGLRenderer, public q: Quality) {
    const mk = () => { const d = new DepthTexture(q.shadow, q.shadow, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; return new WebGLRenderTarget(q.shadow, q.shadow, { depthTexture: d, minFilter: NearestFilter, magFilter: NearestFilter }) }
    this.sh0 = mk(); this.sh1 = mk()
    W.uSh0.value = this.sh0.depthTexture; W.uSh1.value = this.sh1.depthTexture; W.uShTexel.value.set(1 / q.shadow, 1 / q.shadow)

    const cam = { uInvVP: { value: new Matrix4() }, uDepth: { value: null as Texture | null }, uNF: { value: new Vector2() }, uFrame: { value: 0 } }
    this.rayMat = fsMat(/* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      in vec2 vUv; out vec4 o; uniform mat4 uInvVP; uniform highp sampler2D uDepth; uniform float uFrame;
      void main(){
        float z=texture(uDepth,vUv).r; vec4 h=uInvVP*vec4(vec3(vUv,z)*2.-1.,1.); vec3 wp=h.xyz/h.w;
        vec3 v=wp-uCam; float D=length(v); vec3 rd=v/D; vec3 ro=uCam; float t0=0.;
        if(uCam.y>0.){ if(rd.y>=0.){ o=vec4(0.,0.,0.,D); return; } t0=uCam.y/-rd.y; }
        float t1=min(D,t0+75.); if(rd.y>0.) t1=min(t1,-uCam.y/rd.y); if(t1<=t0){ o=vec4(0.,0.,0.,D); return; }
        const int N=${q.raySteps}; float j=ign(gl_FragCoord.xy+uFrame*5.588238);
        float mu=dot(rd,uSunDir); float ph=.30+.55*hgPhase(mu,.72);
        vec3 sum=vec3(0.); float pt=t0;
        for(int i=0;i<N;i++){
          float f=(float(i)+j)/float(N); float t=t0+(t1-t0)*f*sqrt(f); float dt=(t1-t0)*1.5*sqrt(f)/float(N); vec3 p=ro+rd*t;
          float dep=-p.y; vec2 q=causticUV(p);
          // shafts: broad beams from big lenses of water, broken up by finer ones
          float a=textureLod(uCaustics,q*(1./23.),4.6).g, b=textureLod(uCaustics,CROT*q*(1./13.)+.2,4.0).g, c=textureLod(uCaustics,q*(1./5.3)+.7,3.6).g;
          float beam=pow(a*b,1.5)*(.45+.55*c); float fade=smoothstep(0.,3.,dep)*exp(-dep*.014);
          float m=mix(1.,beam,fade)*shadow1(p)-1.;
          sum+=downwell(p.y)*exp(-uC*(t-t0))*m*dt;
        }
        o=vec4(uB*uSunE*ph*max(sum,-6.)*1.5,D);
      }`, { ...W, ...cam })
    // ambient occlusion: how much of the hemisphere over each point is open, felt out along a few directions of the depth picture
    this.aoMat = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform highp sampler2D uDepth; uniform vec4 uP; uniform vec2 uNF; uniform float uFrame; // uP: tan half fov x,y, pixels per radian, -
      const float PI=3.14159265; float zAt(vec2 u){ float z=textureLod(uDepth,u,0.).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
      vec3 at(vec2 u){ float z=zAt(u); return vec3((u*2.-1.)*uP.xy*z,-z); }
      void main(){ vec3 P=at(vUv); float D=-P.z; if(D>70.){ o=vec4(1.,D,0.,1.); return; } vec2 tx=1./vec2(textureSize(uDepth,0));
        vec3 a=at(vUv+vec2(tx.x,0.))-P,b=P-at(vUv-vec2(tx.x,0.)),c=at(vUv+vec2(0.,tx.y))-P,d=P-at(vUv-vec2(0.,tx.y)); vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)), V=normalize(-P);
        float R=mix(.5,2.2,smoothstep(1.,14.,D)), px=min(R*uP.z/D,220.); float n0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), n1=fract(n0*7.77+fract(dot(gl_FragCoord.yx,vec2(.0291,.7113)))), vis=0.;
        for(int s=0;s<${Math.max(1, q.ao[0])};s++){ float ph=(float(s)+n0)*PI/${Math.max(1, q.ao[0]).toFixed(1)}; vec2 dr=vec2(cos(ph),sin(ph)); vec3 sd=vec3(dr,0.), od=sd-dot(sd,V)*V, ax=normalize(cross(sd,V)), pn=N-ax*dot(N,ax); float pl=length(pn), cn=clamp(dot(pn,V)/max(pl,1e-4),-1.,1.), n=sign(dot(od,pn))*acos(cn); vec2 h=vec2(-1.);
          for(int k=0;k<2;k++) for(int i=0;i<${Math.max(1, q.ao[1])};i++){ float t=(float(i)+n1)/${Math.max(1, q.ao[1]).toFixed(1)}; t=t*t+.012; vec2 u=vUv+dr*(k==0?t:-t)*px*tx; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) break; vec3 v=at(u)-P; float l=length(v); float f=clamp(1.-l/(R*1.25),0.,1.); h[k]=max(h[k],mix(-1.,dot(v,V)/max(l,1e-4),min(1.,f*1.8))); }
          float h0=n+max(-acos(h.y)-n,-PI*.5), h1=n+min(acos(h.x)-n,PI*.5); vis+=pl*((cn+2.*h0*sin(n)-cos(2.*h0-n))+(cn+2.*h1*sin(n)-cos(2.*h1-n)))*.25; }
        vis=clamp(vis/${Math.max(1, q.ao[0]).toFixed(1)},0.,1.); o=vec4(mix(vis,1.,smoothstep(30.,70.,D)),D,0.,1.); }`, { uDepth: cam.uDepth, uP: { value: new Vector4() }, uNF: cam.uNF, uFrame: cam.uFrame })
    this.aoBlur = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uDir; void main(){ vec2 c=texture(tA,vUv).rg; float s=c.r*.28,w=.28; for(int i=1;i<=3;i++) for(int k=-1;k<=1;k+=2){ vec2 q=texture(tA,vUv+uDir*float(i*k)).rg; float g=.2*exp(-float(i*i)*.12)*exp(-abs(q.g-c.g)/(.03+c.g*.02)); s+=q.r*g; w+=g; } o=vec4(s/w,c.g,0.,1.); }`, { tA: { value: null }, uDir: { value: new Vector2() } })
    this.blurMat = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uDir;
      void main(){ vec4 c=texture(tA,vUv); vec3 s=c.rgb*.2; float w=.2; 
        for(int i=1;i<=4;i++) for(int k=-1;k<=1;k+=2){ vec4 q=texture(tA,vUv+uDir*float(i*k)); float g=exp(-float(i*i)*.10)*.2*exp(-abs(q.a-c.a)/(1.+c.a*.08)); s+=q.rgb*g; w+=g; }
        o=vec4(s/w,c.a); }`, { tA: { value: null }, uDir: { value: new Vector2() } })
    this.down = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uTx; uniform float uFirst;
      vec3 S(vec2 d){ return texture(tA,vUv+d*uTx).rgb; } float L(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))*uFirst); }
      void main(){ vec3 a=S(vec2(-1.,-1.)),b=S(vec2(1.,-1.)),c=S(vec2(-1.,1.)),d=S(vec2(1.,1.)),e=S(vec2(0.));
        vec3 f=S(vec2(-2.,0.)),g=S(vec2(2.,0.)),h=S(vec2(0.,-2.)),i=S(vec2(0.,2.));
        float wa=L(a),wb=L(b),wc=L(c),wd=L(d),we=L(e);
        vec3 s=(a*wa+b*wb+c*wc+d*wd)*.18+e*we*.12+(f*L(f)+g*L(g)+h*L(h)+i*L(i))*.04;
        float w=(wa+wb+wc+wd)*.18+we*.12+(L(f)+L(g)+L(h)+L(i))*.04; o=vec4(min(s/w,vec3(60.)),1.); }`, { tA: { value: null }, uTx: { value: new Vector2() }, uFirst: { value: 0 } })
    this.up = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform sampler2D tA,tB; uniform vec2 uTx; uniform float uMix;
      void main(){ vec3 s=texture(tA,vUv).rgb*4.; 
        s+=(texture(tA,vUv+vec2(uTx.x,0.)).rgb+texture(tA,vUv-vec2(uTx.x,0.)).rgb+texture(tA,vUv+vec2(0.,uTx.y)).rgb+texture(tA,vUv-vec2(0.,uTx.y)).rgb)*2.;
        s+=texture(tA,vUv+uTx).rgb+texture(tA,vUv-uTx).rgb+texture(tA,vUv+vec2(uTx.x,-uTx.y)).rgb+texture(tA,vUv+vec2(-uTx.x,uTx.y)).rgb;
        o=vec4(mix(texture(tB,vUv).rgb,s/16.,uMix),1.); }`, { tA: { value: null }, tB: { value: null }, uTx: { value: new Vector2() }, uMix: { value: 0.6 } })
    this.comp = fsMat(/* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      in vec2 vUv; out vec4 o; uniform sampler2D tA,tB,tR,tO; uniform highp sampler2D uDepth; uniform mat4 uInvVP; uniform vec2 uTx;
      uniform float exposure,bloom,vignette,fade,wet,sat_,rayGain,speed; uniform vec3 fadeCol; uniform vec4 dof;
      // AgX-style display transform: colours bleach gracefully instead of clipping to neon
      vec3 agx(vec3 c){
        const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        c=M*max(c,vec3(1e-6)); c=clamp(log2(c),-12.47393,4.026069); c=(c+12.47393)/16.5;
        vec3 x=c,x2=x*x,x4=x2*x2;
        c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
        // look: a touch more contrast and colour
        float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.16)); l=dot(c,vec3(.2126,.7152,.0722)); c=l+(c-l)*1.32*sat_;
        const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        c=I*c; return pow(max(c,0.),vec3(2.2));
      }
      float dist(vec2 u){ float z=texture(uDepth,u).r; vec4 h=uInvVP*vec4(vec3(u,z)*2.-1.,1.); return length(h.xyz/h.w-uCam); }
      vec3 rayUp(vec2 u, float D){ // joint upsample: keep shafts from bleeding over silhouettes
        vec2 ts=vec2(textureSize(tR,0)); vec2 p=u*ts-.5, i=floor(p), f=p-i; vec3 s=vec3(0.); float w=1e-4;
        for(int y=0;y<=1;y++) for(int x=0;x<=1;x++){ vec4 q=texelFetch(tR,clamp(ivec2(i)+ivec2(x,y),ivec2(0),ivec2(ts)-1),0); float b=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); b*=1./(.02+abs(q.a-D)/(1.+D*.1)); s+=q.rgb*b; w+=b; }
        return s/w; }
      float aoUp(vec2 u,float D){ vec2 ts=vec2(textureSize(tO,0)),p=u*ts-.5,i=floor(p),f=p-i; float s=0.,w=1e-4; for(int y=0;y<=1;y++) for(int x=0;x<=1;x++){ vec2 q=texelFetch(tO,clamp(ivec2(i)+ivec2(x,y),ivec2(0),ivec2(ts)-1),0).rg; float b=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+.02; b/=.02+abs(q.g-D)/(.3+D*.05); s+=q.r*b; w+=b; } return s/w; }
      void main(){
        vec2 u=vUv, c=u-.5;
        if(wet>.001){ float n=vnoise(vec3(u*vec2(7.,4.)+vec2(0.,uTime*1.4),uTime*.4)); u+=(vec2(n,vnoise(vec3(u*6.+9.,uTime)))-.5)*wet*.05; }
        float r2=dot(c,c); float ca=.0012+speed*.004; vec2 d=c*r2*ca*4.;
        vec3 col; float D=dist(u);
        if(dof.x>.001){ // gather blur for photo mode and small fish
          float co=clamp(abs(D-dof.y)/D*dof.x,0.,dof.z); if(D<dof.y) co*=.7; vec3 s=texture(tA,u).rgb; float w=1.; float g=2.399963; float a0=ign(gl_FragCoord.xy)*6.28;
          for(int i=1;i<=40;i++){ float rr=sqrt(float(i)/40.); vec2 of=vec2(cos(a0+float(i)*g),sin(a0+float(i)*g))*rr*co*uTx*vec2(1.,1.); float dd=dist(u+of); float cs=clamp(abs(dd-dof.y)/dd*dof.x,0.,dof.z); float ww=dd<D-.05*D? smoothstep(rr*co-2.,rr*co+2.,cs)+.02 : 1.; s+=min(texture(tA,u+of).rgb,vec3(20.))*ww; w+=ww; }
          col=s/w;
        } else col=vec3(texture(tA,u+d).r,texture(tA,u).g,texture(tA,u-d).b);
        ${q.ao[0] ? `{ // hollows are dark, but the water between you and them still glows
          vec4 hw=uInvVP*vec4(vec3(u,.5)*2.-1.,1.); vec3 rd=normalize(hw.xyz/hw.w-uCam); float a=aoUp(u,D); vec3 I=uRoom>.5?vec3(.16,.068,.028)*(1.-exp(-D*.055)):uCam.y<0.?inscatter(uCam,rd,min(D,rd.y>1e-3?-uCam.y/rd.y:D)):vec3(0.); a=mix(a,1.,smoothstep(1.2,5.,lum(col))); vec3 su=max(col-I,0.); vec3 tint=su/max(lum(su),1e-3); col=min(col,I)+su*pow(vec3(a),mix(vec3(1.05),1.15-.3*sat(tint),.6)); }` : ''}
        col=max(col+rayUp(u,D)*rayGain,0.);
        col=mix(col,texture(tB,u).rgb,bloom);
        col*=exposure*(1.-vignette*smoothstep(.12,.75,r2*1.9));
        col=agx(col); col=mix(col,fadeCol,fade);
        o=vec4(pow(col,vec3(1./2.2)),1.);
      }`,
      { tA: { value: null }, tB: { value: null }, tR: { value: null }, tO: { value: null }, ...W, ...cam, uTx: { value: new Vector2() }, ...this.fx, sat_: this.fx.sat })
    this.fin = fsMat(/* glsl */ `
      in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform vec2 uTx; uniform float grain,uTime;
      float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){
        vec3 m=texture(tA,vUv).rgb; vec3 nw=texture(tA,vUv+vec2(-1.,-1.)*uTx).rgb,ne=texture(tA,vUv+vec2(1.,-1.)*uTx).rgb,sw=texture(tA,vUv+vec2(-1.,1.)*uTx).rgb,se=texture(tA,vUv+vec2(1.,1.)*uTx).rgb;
        float lm=L(m),a=L(nw),b=L(ne),c=L(sw),d=L(se); float mn=min(lm,min(min(a,b),min(c,d))), mx=max(lm,max(max(a,b),max(c,d)));
        vec3 col=m;
        if(mx-mn>max(.045,mx*.11)){ // FXAA for whatever MSAA cannot see
          vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float red=max((a+b+c+d)*.03125,.0078); float rc=1./(min(abs(dir.x),abs(dir.y))+red); dir=clamp(dir*rc,-8.,8.)*uTx;
          vec3 A=.5*(texture(tA,vUv+dir*(1./3.-.5)).rgb+texture(tA,vUv+dir*(2./3.-.5)).rgb); vec3 B=A*.5+.25*(texture(tA,vUv-dir*.5).rgb+texture(tA,vUv+dir*.5).rgb); float lb=L(B); col=(lb<mn||lb>mx)?A:B;
        } else { vec3 bl=(nw+ne+sw+se)*.25; float amt=.38*(1.-smoothstep(.0,.3,mx-mn)); col=clamp(m+(m-bl)*amt,vec3(mn*.0),vec3(1.)); }
        col+=(h(gl_FragCoord.xy+fract(uTime)*311.)-.5)*grain*(1.-.5*L(col));
        o=vec4(col,1.);
      }`, { tA: { value: null }, uTx: { value: new Vector2() }, grain: this.fx.grain, uTime: W.uTime })
  }

  resize(cssW: number, cssH: number, dpr: number) {
    let w = cssW * dpr, h = cssH * dpr
    const k = Math.min(1, Math.sqrt(this.q.maxPixels / (w * h))) * this.scale
    w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k))
    if (w === this.w && h === this.h) return
    this.w = w; this.h = h
    this.main?.dispose(); this.ldr?.dispose(); this.ray?.dispose(); this.ray2?.dispose(); this.mips.forEach(m => m.dispose()); this.hollow?.dispose(); this.hollow2?.dispose()
    const depth = new DepthTexture(w, h, FloatType); depth.minFilter = depth.magFilter = NearestFilter
    this.main = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: this.q.samples, depthTexture: depth, minFilter: LinearFilter, magFilter: LinearFilter })
    this.ldr = new WebGLRenderTarget(w, h, { type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    const rw = Math.ceil(w / this.q.rays), rh = Math.ceil(h / this.q.rays), o = { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const
    this.ray = new WebGLRenderTarget(rw, rh, o); this.ray2 = new WebGLRenderTarget(rw, rh, o)
    if (this.q.ao[0]) { const k = { type: HalfFloatType, format: RGFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const; this.hollow = new WebGLRenderTarget(w >> 1, h >> 1, k); this.hollow2 = new WebGLRenderTarget(w >> 1, h >> 1, k) }
    this.mips = []; let mw = w >> 1, mh = h >> 1
    for (let i = 0; i < 6 && mw > 4 && mh > 4; i++) { this.mips.push(new WebGLRenderTarget(mw, mh, o)); mw >>= 1; mh >>= 1 }
    this.r.setDrawingBufferSize(Math.round(cssW * Math.min(dpr, w / cssW > 1 ? dpr : 1)), Math.round(cssH * Math.min(dpr, w / cssW > 1 ? dpr : 1)), 1)
  }

  private shadowFor(center: Vector3, half: number, rt: WebGLRenderTarget, m: Matrix4, far: boolean, scene: Scene) {
    const c = this.shCam, L = W.uSunDir.value, q = this.q.shadow
    c.left = c.bottom = -half; c.right = c.top = half; c.near = 0; c.far = half * 2 + 100
    c.up.set(Math.abs(L.y) > 0.95 ? 1 : 0, Math.abs(L.y) > 0.95 ? 0 : 1, 0)
    c.position.copy(center).addScaledVector(L, half + 70); c.lookAt(center); c.updateMatrixWorld(); c.updateProjectionMatrix()
    // snap to texels so shadow edges do not shimmer while cruising
    const s = half * 2 / q, o = new Vector3().applyMatrix4(c.matrixWorldInverse), ox = o.x - Math.floor(o.x / s) * s, oy = o.y - Math.floor(o.y / s) * s
    c.left += ox; c.right += ox; c.top += oy; c.bottom += oy; c.updateProjectionMatrix()
    const vp = new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    SHADOW_VP.value = vp
    m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - (half * .0035 + .004) / c.far, 0, 0, 0, 1).multiply(vp)
    const swapped: [Mesh, Material | Material[]][] = [], hidden: Object3D[] = []
    scene.traverseVisible(ob => { const me = ob as Mesh; if (!me.isMesh && !(ob as any).isPoints && !(ob as any).isLine) return; if (this.casters.has(me) && me.userData.depth && (!far || !me.userData.nearOnly)) { swapped.push([me, me.material]); me.material = me.userData.depth } else hidden.push(me) })
    for (const h of hidden) h.visible = false
    this.r.setRenderTarget(rt); this.r.clear(); this.r.render(scene, c)
    if (this.ground && W.uRoom.value < .5) { this.ground.shadow(far ? 1 : 0, center, L, half); this.r.render(this.ground.shade[far ? 1 : 0], c) }
    for (const h of hidden) h.visible = true
    for (const [me, mt] of swapped) me.material = mt
  }

  render(scene: Scene, cam: PerspectiveCamera, focus: Vector3, focusSize: number) {
    const r = this.r
    cam.updateMatrixWorld(); W.uCam.value.setFromMatrixPosition(cam.matrixWorld)
    const n = Math.max(10, focusSize * 2.6), ctr = focus, wide = Math.max(n * 3.2, 62)
    this.shadowFor(ctr, n, this.sh0, W.uShM0.value, false, scene)
    if (++this.farAge > 5 || this.farAt.distanceToSquared(ctr) > (wide * .12) ** 2 || W.uRoom.value > .5) { this.farAge = 0; this.farAt.copy(ctr); this.shadowFor(ctr, wide, this.sh1, W.uShM1.value, true, scene) } // the wide map changes slowly
    W.uShOn.value = 1
    r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(); r.render(scene, cam)
    const inv = this.rayMat.uniforms.uInvVP.value as Matrix4; inv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert()
    this.rayMat.uniforms.uDepth.value = this.main.depthTexture; this.rayMat.uniforms.uFrame.value = (this.rayMat.uniforms.uFrame.value + 1) % 64
    blit(r, this.rayMat, this.ray)
    if (this.hollow && this.hollow2) { const u = this.aoMat.uniforms, t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; u.uP.value.set(t * cam.aspect, t, this.h / (2 * t), 0); u.uNF.value.set(cam.near, cam.far); blit(r, this.aoMat, this.hollow); const b = this.aoBlur.uniforms; b.tA.value = this.hollow.texture; b.uDir.value.set(1 / this.hollow.width, 0); blit(r, this.aoBlur, this.hollow2); b.tA.value = this.hollow2.texture; b.uDir.value.set(0, 1 / this.hollow.height); blit(r, this.aoBlur, this.hollow); this.comp.uniforms.tO.value = this.hollow.texture }
    const bt = this.blurMat.uniforms
    bt.tA.value = this.ray.texture; bt.uDir.value.set(1.15 / this.ray.width, 0); blit(r, this.blurMat, this.ray2)
    bt.tA.value = this.ray2.texture; bt.uDir.value.set(0, 1.15 / this.ray.height); blit(r, this.blurMat, this.ray)
    let src = this.main
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.tA.value = src.texture; u.uTx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; blit(r, this.down, m); src = m })
    for (let i = this.mips.length - 2; i >= 0; i--) { // progressive upsample back into the larger mip
      const u = this.up.uniforms, big = this.mips[i], small = this.mips[i + 1]
      u.tA.value = small.texture; u.tB.value = big.texture; u.uTx.value.set(1 / small.width, 1 / small.height); u.uMix.value = 0.62
      const tmp = this.upTmp(i, big); blit(r, this.up, tmp); this.mips[i] = tmp; this.tmps[i] = big
    }
    const c = this.comp.uniforms
    c.tA.value = this.main.texture; c.tB.value = this.mips[0].texture; c.tR.value = this.ray.texture; c.uDepth.value = this.main.depthTexture; c.uTx.value.set(1 / this.w, 1 / this.h)
    blit(r, this.comp, this.ldr)
    this.fin.uniforms.tA.value = this.ldr.texture; this.fin.uniforms.uTx.value.set(1 / this.w, 1 / this.h)
    blit(r, this.fin, null)
  }
  private tmps: WebGLRenderTarget[] = []
  private upTmp(i: number, like: WebGLRenderTarget) {
    let t = this.tmps[i]
    if (!t || t.width !== like.width || t.height !== like.height) { t?.dispose(); t = new WebGLRenderTarget(like.width, like.height, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }) }
    return t
  }
}
