import {
  BufferAttribute, BufferGeometry, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, NoBlending, OrthographicCamera, Scene,
  ShaderMaterial, Texture, UnsignedByteType, WebGLRenderer, WebGLRenderTarget, DoubleSide,
} from 'three'
import { GLSL_NOISE } from '../../core/glsl'
import { blit, fsMat } from '../../core/fsquad'

/**
 * Skins are painted on the GPU: each species' mesh is drawn unfolded into UV space with its
 * rest-pose position, normal and painter coordinates available per texel, and a GLSL `paint()`
 * decides colour, relief height, gloss, silver, shimmer and translucency.
 */
export const PAINT_API = /* glsl */ `
struct Pt { int part; float a; float b; float arc; float side; float s; float flex; vec2 uv; vec3 p; vec3 n; };
struct Sk { vec3 col; float a; float h; float rough; float metal; float irid; float trans; float ao; float emis; };
uniform float uSeed; uniform vec4 uMorphA, uMorphB; uniform int uSkin;

// overlapping scale rows. q = surface position / scale size. returns x: relief 0..1, y: random id, z: rim mask
// gSc keeps where on its scale this texel sits: x 0 covered root → 1 free edge, y −1..1 across, z distance to the edge
vec3 gSc=vec3(.5,0.,.5);
vec3 scaleField(vec2 q){
  float fx=floor(q.x), e=0., dy=0.; vec2 id=vec2(0.);
  for(int i=-2;i<=1;i++){ // the scale nearest the head lies on top, so the first one that covers us wins
    float cx=fx+float(i), od=mod(cx,2.)*.5, cy=floor(q.y-od)+.5+od; dy=(q.y-cy)*2.; e=cx+.62+.68*(1.-pow(abs(dy),1.75))-q.x; id=vec2(cx,cy*2.); if(e>0.) break; }
  vec3 hs=hash32(id+floor(uSeed*17.)); float al=sat(1.-e*.80); gSc=vec3(al,dy,e);
  float lift=smoothstep(.0,.16,e)*(.30+.62*al*al)+(hs.y-.5)*dy*.34+(hs.z-.5)*.10;
  return vec3(lift,hs.x,(1.-smoothstep(.02,.15,e))*(1.-.45*dy*dy));
}
// fin rays that split toward the edge. t across, r outward, n count. x: ray ridge, y: membrane
vec2 finRays(float t, float r, float n, float split){
  float f=abs(fract(t*n)-.5)*2.; float g=abs(fract(t*n*2.+.5)-.5)*2.;
  float a=smoothstep(.52,.96,f), b=smoothstep(.55,.97,g);
  float k=smoothstep(split,split+.22,r);
  float ray=mix(a,max(a*.70,b*.85),k); float seg=smoothstep(.0,.35,abs(fract(r*n*1.6)-.5));
  return vec2(ray*mix(1.,.90+.10*seg,k),1.-ray);
}
// distance-like mask for an ellipse in side view
float ell(vec2 p, vec2 c, vec2 r, float rot){ vec2 d=rot2(rot)*(p-c)/r; return length(d); }
`

export interface BakeSpec { paint: string; size: [number, number]; seed?: number; skin?: number; morphA?: number[]; morphB?: number[] }
export interface Skin { t0: Texture; t1: Texture; t2: Texture; dispose(): void }

const VERT = /* glsl */ `
in vec4 aRig, aPt; out vec3 vP, vN; out vec2 vUv; out vec4 vRig, vPt; flat out int vPart;
void main(){ vP=position; vN=normal; vUv=uv; vRig=aRig; vPt=aPt; vPart=int(aRig.y+.5); gl_Position=vec4(uv*2.-1.,0.,1.); }`

const FRAG = (paint: string) => /* glsl */ `
${GLSL_NOISE}
in vec3 vP, vN; in vec2 vUv; in vec4 vRig, vPt; flat in int vPart;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
${PAINT_API}
${paint}
void main(){
  Pt p=Pt(vPart,vPt.x,vPt.y,vPt.z,vPt.w,vRig.x,vRig.z,vUv,vP,normalize(vN));
  Sk k=Sk(vec3(.5),1.,0.,.5,0.,0.,0.,1.,0.);
  paint(p,k);
  o0=vec4(sqrt(sat(k.col)),k.a);
  o1=vec4(k.h,k.rough,k.metal,k.irid);
  o2=vec4(sat(k.trans),length(dFdx(vP)),length(dFdy(vP)),1.);
  o3=vec4(sat(k.ao),sat(k.emis),0.,1.);
}`

const finMat = fsMat(/* glsl */ `
in vec2 vUv; uniform sampler2D a0,a1,a2,a3; uniform float uCav;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float enc(float s){ return clamp(sign(s)*sqrt(min(abs(s),2.)*.5),-1.,1.)*.5+.5; }
void main(){
  ivec2 sz=textureSize(a0,0), q=ivec2(gl_FragCoord.xy);
  vec4 m=texelFetch(a2,q,0);
  if(m.w<.5){ // bleed colour past island borders so mip-mapping never shows seams
    bool hit=false;
    for(int r=1;r<=12&&!hit;r++) for(int i=0;i<8&&!hit;i++){
      float an=float(i)*.785398; ivec2 c=clamp(q+ivec2(round(vec2(cos(an),sin(an))*float(r))),ivec2(0),sz-1);
      vec4 mm=texelFetch(a2,c,0); if(mm.w>.5){ q=c; m=mm; hit=true; } }
    if(!hit){ o0=vec4(.2,.2,.2,0.); o1=vec4(.5,.5,.6,0.); o2=vec4(1.,0.,0.,0.); return; }
  }
  vec4 c0=texelFetch(a0,q,0), c1=texelFetch(a1,q,0), c3=texelFetch(a3,q,0);
  float h=c1.x; vec2 g=vec2(0.); float lap=0.;
  float hv[4]; ivec2 off[4]; off[0]=ivec2(1,0); off[1]=ivec2(-1,0); off[2]=ivec2(0,1); off[3]=ivec2(0,-1);
  for(int i=0;i<4;i++){ ivec2 c=clamp(q+off[i],ivec2(0),sz-1); hv[i]=texelFetch(a2,c,0).w>.5?texelFetch(a1,c,0).x:h; }
  g=vec2(hv[0]-hv[1],hv[2]-hv[3])/(2.*max(m.yz,vec2(1e-7)));
  for(int r=2;r<=8;r*=2) for(int i=0;i<4;i++){ ivec2 c=clamp(q+off[i]*r,ivec2(0),sz-1); float hh=texelFetch(a2,c,0).w>.5?texelFetch(a1,c,0).x:h; lap+=(hh-h)/(float(r)*max(.5*(m.y+m.z),1e-7)); }
  float cav=clamp(1.-max(lap,0.)*.16*uCav,.35,1.);
  o0=vec4(c0.rgb*mix(1.,cav,.5),c0.a);
  o1=vec4(enc(-g.x),enc(-g.y),c1.y,c1.z);
  o2=vec4(c3.x*cav,m.x,c1.w,c3.y);
}`, { a0: { value: null }, a1: { value: null }, a2: { value: null }, a3: { value: null }, uCav: { value: 1 } })

let work: WebGLRenderTarget | null = null
const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

function workTarget(w: number, h: number) {
  if (work && work.width === w && work.height === h) return work
  work?.dispose()
  work = new WebGLRenderTarget(w, h, { count: 4, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false, generateMipmaps: false })
  work.textures[0].type = UnsignedByteType; work.textures[3].type = UnsignedByteType
  return work
}
export function releaseBakeScratch() { work?.dispose(); work = null }

const mats = new Map<string, ShaderMaterial>()
function painter(paint: string) {
  let m = mats.get(paint)
  if (!m) {
    m = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG(paint), side: DoubleSide, depthTest: false, depthWrite: false, blending: NoBlending,
      uniforms: { uSeed: { value: 1 }, uSkin: { value: 0 }, uMorphA: { value: [0, 0, 0, 0] }, uMorphB: { value: [0, 0, 0, 0] } } })
    mats.set(paint, m)
  }
  return m
}
/** Hands every painter to the driver at once, so they compile side by side while the first skins are baked. */
export function warmPainters(r: WebGLRenderer, paints: Iterable<string>) {
  const s = new Scene(), at = new BufferAttribute(new Float32Array(3), 3), g = new BufferGeometry().setAttribute('position', at).setAttribute('normal', at), prev = r.getRenderTarget(); for (const p of new Set(paints)) if (!mats.has(p)) s.add(new Mesh(g, painter(p)))
  if (s.children.length) { r.setRenderTarget(workTarget(64, 64)); r.compile(s, cam); r.setRenderTarget(prev) }
}
export function bakeSkin(r: WebGLRenderer, geo: BufferGeometry, spec: BakeSpec): Skin {
  const [w, h] = spec.size, wt = workTarget(w, h), m = painter(spec.paint)
  m.uniforms.uSeed.value = spec.seed ?? 1; m.uniforms.uSkin.value = spec.skin ?? 0
  m.uniforms.uMorphA.value = spec.morphA ?? [0, 0, 0, 0]; m.uniforms.uMorphB.value = spec.morphB ?? [0, 0, 0, 0]
  const mesh = new Mesh(geo, m); mesh.frustumCulled = false
  const prev = r.getRenderTarget()
  r.setRenderTarget(wt); r.setClearColor(0, 0); r.clear(); r.render(mesh, cam)
  const out = new WebGLRenderTarget(w, h, { count: 3, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8 })
  finMat.uniforms.a0.value = wt.textures[0]; finMat.uniforms.a1.value = wt.textures[1]; finMat.uniforms.a2.value = wt.textures[2]; finMat.uniforms.a3.value = wt.textures[3]
  blit(r, finMat, out)
  r.setRenderTarget(prev)
  return { t0: out.textures[0], t1: out.textures[1], t2: out.textures[2], dispose: () => out.dispose() }
}
