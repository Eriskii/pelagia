import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, UnsignedByteType, WebGLArrayRenderTarget, WebGLRenderTarget, Mesh, OrthographicCamera, type Texture, type WebGLRenderer } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsGeometry, fsMat } from '../core/fsquad'

/** Living skins, one per layer: slope.xy, height, and how open to the light a spot is (0 deep in a cup, 1 on a crest).
    acro   tubular radial cups      porites  fine shallow pits       honey  walled polygons with septa   maze   meandering valleys
    fibre  sponge skin, pored        octo     feathery polyps out     verru  warty knobs with fine cups   macro  broad mottling (height, open) for whole colonies */
export const LAYERS = { acro: 0, porites: 1, honey: 2, maze: 3, fibre: 4, octo: 5, verru: 6, macro: 7 } as const
export type Layer = keyof typeof LAYERS
export const CORAL = { uCo: { value: null as Texture | null } }

const PERIODIC = /* glsl */ `
float ph(vec2 i,float n){ return hash12(mod(i,n)+.5); }
float pn(vec2 p,float n){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(ph(i,n),ph(i+vec2(1,0),n),f.x),mix(ph(i+vec2(0,1),n),ph(i+vec2(1,1),n),f.x),f.y)*2.-1.; }
float pf(vec2 u,float n,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*pn(u*n+float(i)*17.,n); n*=2.; a*=.5; } return s; }
// nearest two cell centres; also the vector to the nearest and its random numbers
struct Cell { float d1, d2; vec2 v; vec3 h; };
Cell cell(vec2 u,float n,float j){ vec2 p=u*n,i=floor(p),f=p-i; Cell c; c.d1=9.; c.d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=hash32(mod(i+g,n)+.5); vec2 r=g+.5+(h.xy-.5)*j-f; float d=dot(r,r); if(d<c.d1){ c.d2=c.d1; c.d1=d; c.v=-r; c.h=h; } else if(d<c.d2) c.d2=d; } c.d1=sqrt(c.d1); c.d2=sqrt(c.d2); return c; }
`
/** Bake once at load; every coral material samples the same array. */
export function bakeCoral(r: WebGLRenderer, res = 512) {
  const old = r.getRenderTarget(), o = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false } as const
  // brain coral valleys: noise pushed through a centre-surround filter until it settles into even, wandering ridges
  let a = new WebGLRenderTarget(256, 256, o), b = new WebGLRenderTarget(256, 256, o)
  blit(r, fsMat(`${GLSL_NOISE} in vec2 vUv; out vec4 o; void main(){ o=vec4(hash12(floor(vUv*64.))*2.-1.,0.,0.,1.); }`, {}), a)
  const st = fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D A; void main(){ float c=0.,s=0.; const float t=1./256.;
    for(int i=0;i<10;i++){ float k=float(i)*.62832; vec2 d=vec2(cos(k),sin(k)); c+=texture(A,vUv+d*2.2*t).r+texture(A,vUv+d*4.*t).r*.8; s+=texture(A,vUv+d*7.4*t).r+texture(A,vUv+d*9.6*t).r*.9; }
    float v=(texture(A,vUv).r+c)/19.*1.-s/19.; o=vec4(tanh(v*7.+texture(A,vUv).r*.35),0.,0.,1.); }`, { A: { value: null } })
  for (let i = 0; i < 26; i++) { st.uniforms.A.value = a.texture; blit(r, st, b); [a, b] = [b, a] }

  const quad = new Mesh(fsGeometry); quad.frustumCulled = false
  const raw = new WebGLRenderTarget(res, res, { ...o, minFilter: NearestFilter, magFilter: NearestFilter }), out = new WebGLArrayRenderTarget(res, res, 8, { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 4 })
  const body: Record<Layer, [string, number]> = {
    acro: [`Cell c=cell(u+vec2(pf(u,9.,2),pf(u+.3,9.,2))*.012,22.,.75); float R=mix(.24,.36,c.h.z), l=length(c.v+vec2(0.,.10)); float rim=smoothstep(R*1.35,R*.95,l), hole=smoothstep(R*.62,R*.30,l); h=rim*(.62+.3*c.h.x)-hole*.62+pf(u,70.,2)*.16; k=1.-hole*.95-.28*(1.-rim)*smoothstep(.0,.35,c.d2-c.d1); k-=.10*pf(u,60.,2);
      Cell e=cell(u+.37,51.,.9); h+=.16*smoothstep(.40,.15,e.d1)*(1.-rim);`, 2.6],
    porites: [`Cell c=cell(u+vec2(pf(u,20.,2),pf(u+.3,20.,2))*.010,46.,.85); float w=c.d2-c.d1; float cup=smoothstep(.02,.42,w); float a=atan(c.v.y,c.v.x); h=.35-cup*.5+.10*cos(a*6.)*smoothstep(.1,.3,c.d1)+pf(u,12.,3)*.35; k=1.-.62*smoothstep(.12,.5,w)+.1*smoothstep(.16,.05,c.d1);`, 1.7],
    honey: [`Cell c=cell(u+vec2(pf(u,14.,3),pf(u+.3,14.,3))*.012,12.,.72); float w=c.d2-c.d1; float wall=smoothstep(.30,.03,w), a=atan(c.v.y,c.v.x); float n=floor(9.+c.h.z*5.)*2.; float sep=pow(.5+.5*cos(a*n),1.6)*smoothstep(.02,.16,w)*smoothstep(.08,.22,c.d1); float cr=smoothstep(.10,.0,w)*.12; h=wall*.85-cr+sep*.34*(1.-wall*.6)-.30*smoothstep(.30,.12,c.d1)+.22*smoothstep(.10,.03,c.d1)+pf(u,60.,2)*.07; k=sat(.18+wall*.95+sep*.30-.6*cr); k=mix(k,.60,smoothstep(.10,.04,c.d1)*.6);`, 4.2],
    maze: [`float v=texture(uM,u).r; float e=texture(uM,u+vec2(1./256.,0.)).r-texture(uM,u-vec2(1./256.,0.)).r, f=texture(uM,u+vec2(0.,1./256.)).r-texture(uM,u-vec2(0.,1./256.)).r; vec2 g=vec2(e,f); float gl=length(g); float top=smoothstep(-.35,.75,v); float s=0.; if(gl>.02){ vec2 t=normalize(vec2(-g.y,g.x)); s=.5+.5*cos(dot(floor(u*128.+.5)/128.,vec2(0.))+dot(u,t)*6.28318*150.); } float sl=smoothstep(.05,.35,gl); h=top*.95+s*sl*.20-.16*smoothstep(.80,.98,v)+.20*smoothstep(-.70,-.98,v)+pf(u,60.,2)*.05; k=.16+top*.86-.14*s*sl-.16*smoothstep(.85,.98,v);`, 4.6],
    fibre: [`vec2 q=u+vec2(pf(u,8.,4),pf(u+.4,8.,4))*.03; float n=pf(u,6.,5), fi=0.; { float A=.5,N=20.; for(int i=0;i<4;i++){ float r=1.-abs(pn(q*N+float(i)*9.,N)); fi+=A*r*r; N*=2.; A*=.5; } } Cell c=cell(q,24.,1.), e=cell(q+.31,60.,1.); float R=mix(.10,.34,fract(c.h.z*31.)), p=step(.35,c.h.z)*smoothstep(R*1.15,R*.5,c.d1), p2=step(.25,e.h.z)*smoothstep(.30,.12,e.d1); h=n*.55+fi*.55-p*.55-p2*.22+.10*step(.35,c.h.z)*smoothstep(R*1.7,R*1.25,c.d1)*smoothstep(R*.9,R*1.2,c.d1); k=1.-.85*p-.45*p2-.35*(1.-smoothstep(.25,.65,fi));`, 3.0],
    octo: [`Cell c=cell(u,20.,.55), e=cell(u+.27,20.,.55); float m=0.; h=pf(u,18.,3)*.2; k=.45; for(int i=0;i<2;i++){ Cell q=e; if(i==1) q=c; float a=atan(q.v.y,q.v.x)+q.h.z*6.28, arm=pow(.5+.5*cos(a*8.),1.3), R=.46*(.8+.4*q.h.x); float s=smoothstep(R,R*.75,q.d1/(.42+.58*arm)), ey=smoothstep(.075,.03,q.d1); float hh=.25+float(i)*.35+.5*(1.-q.d1/R)+.18*arm; h=mix(h,hh,s); k=mix(k*(1.-.45*smoothstep(R*1.5,R*.8,q.d1)),.72+.28*smoothstep(.1,.4,q.d1)-.55*ey,s); }`, 3.0],
    verru: [`vec2 q=u+vec2(pf(u,9.,3),pf(u+.4,9.,3))*.03; Cell c=cell(q,15.,.85); float dm=sqrt(max(0.,1.-pow(c.d1/.62,2.))); Cell e=cell(u,58.,.6); float w=e.d2-e.d1; h=dm*.95+.10*smoothstep(.35,.05,w)-.10*smoothstep(.25,.1,e.d1)+pf(u,20.,3)*.2; k=(.42+.62*dm)*(1.-.32*smoothstep(.30,.10,e.d1));`, 3.6],
    macro: [`vec2 w=vec2(pf(u,3.,4),pf(u+.5,3.,4)); h=pf(u+w*.10,4.,6)*1.5; k=.5+pf(u+w*.14+.4,3.,7)*1.05;`, 1.2],
  }
  for (const n of Object.keys(LAYERS) as Layer[]) {
    const [src, bump] = body[n], m = fsMat(`${GLSL_NOISE}${PERIODIC} in vec2 vUv; out vec4 o; uniform sampler2D uM; void main(){ vec2 u=vUv; float h=0.,k=1.; ${src} o=vec4(h,k,0.,1.); }`, { uM: { value: a.texture } }); blit(r, m, raw); m.dispose()
    const f = fsMat(`out vec4 o; uniform sampler2D A; uniform float b; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
      #define H(X,Y) texelFetch(A,(p+ivec2(X,Y)+s)%s,0).r
      vec4 t=texelFetch(A,p,0); vec2 g=vec2(H(-1,0)-H(1,0),H(0,-1)-H(0,1))*b; o=vec4(clamp(g*.5+.5,0.,1.),clamp(t.r*.5+.5,0.,1.),clamp(t.g,0.,1.)); }`, { A: { value: raw.texture }, b: { value: bump * res / 512 } })
    quad.material = f; r.setRenderTarget(out, LAYERS[n]); r.render(quad, new OrthographicCamera(-1, 1, 1, -1, 0, 1)); f.dispose()
  }
  raw.dispose(); a.dispose(); b.dispose(); r.setRenderTarget(old); CORAL.uCo.value = out.texture; return out.texture
}
