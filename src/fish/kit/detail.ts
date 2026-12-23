import { WebGLRenderer, WebGLRenderTarget, UnsignedByteType, RepeatWrapping, LinearMipmapLinearFilter, LinearFilter, HalfFloatType, NearestFilter } from 'three'
import { GLSL_NOISE } from '../../core/glsl'
import { blit, fsMat } from '../../core/fsquad'

/** Tileable skin micro-relief: rg = slope, b = pore/denticle mask. */
export function makeDetail(r: WebGLRenderer, res = 512) {
  const h = new WebGLRenderTarget(res, res, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false })
  const o = new WebGLRenderTarget(res, res, { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 4 })
  const hm = fsMat(/* glsl */ `${GLSL_NOISE}
    in vec2 vUv; out vec4 o;
    vec3 wt(vec2 p,float n){ vec2 i=floor(p),f=p-i; float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=hash32(mod(i+g,n)); vec2 q=g+.5+(h.xy-.5)*.96-f; q.x*=.8; float d=dot(q,q); if(d<d1){d2=d1;d1=d;id=h.z;} else if(d<d2)d2=d;} return vec3(sqrt(d1),sqrt(d2),id); }
    void main(){ vec3 a=wt(vUv*48.,48.), b=wt(vUv*17.+.3,17.), c=wt(vUv*110.,110.);
      float x=smoothstep(.02,.35,a.y-a.x)*(.7+.3*a.z)*.6+smoothstep(0.,.22,b.y-b.x)*.25+(c.y-c.x)*.25; o=vec4(x,a.z,0.,1.); }`, {})
  const nm = fsMat(/* glsl */ `in vec2 vUv; out vec4 o; uniform sampler2D tH; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), s=textureSize(tH,0);
      #define T(X,Y) texelFetch(tH,(p+ivec2(X,Y)+s)%s,0).r
      o=vec4(clamp(vec2(T(-1,0)-T(1,0),T(0,-1)-T(0,1))*1.1+.5,0.,1.),T(0,0),1.); }`, { tH: { value: h.texture } })
  blit(r, hm, h); blit(r, nm, o); h.dispose(); return o.texture
}
