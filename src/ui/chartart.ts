import { DataTexture, LinearFilter, RedFormat, UnsignedByteType, Vector4, WebGLRenderer, WebGLRenderTarget } from 'three'
import { blit, fsMat } from '../core/fsquad'
import { GLSL_NOISE } from '../core/glsl'
import { WORLD, type Field } from '../world/height'

const N = 128, CELL = WORLD / N
/** Which parts of the sea you have seen, one bit for every twelve metres. */
export class Fog {
  px = new Uint8Array(N * N); count = 0; stale = true
  constructor(s = '') { try { const b = atob(s); for (let i = 0; i < N * N; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) { this.px[i] = 255; this.count++ } } catch { /* unreadable: start with a blank sheet */ } }
  /** True when that uncovered something new. */
  reveal(x: number, z: number, r: number) { const a = (x / WORLD + .5) * N - .5, b = (z / WORLD + .5) * N - .5, R = r / CELL; let hit = false; for (let j = Math.max(0, Math.ceil(b - R)); j <= Math.min(N - 1, b + R); j++) for (let i = Math.max(0, Math.ceil(a - R)); i <= Math.min(N - 1, a + R); i++) { const k = j * N + i; if (!this.px[k] && (i - a) ** 2 + (j - b) ** 2 <= R * R) { this.px[k] = 255; this.count++; hit = true } } if (hit) this.stale = true; return hit }
  /** 0 to 1, softened at the edge. */
  at(x: number, z: number) { const a = (x / WORLD + .5) * N - .5, b = (z / WORLD + .5) * N - .5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, g = (p: number, q: number) => p < 0 || q < 0 || p >= N || q >= N ? 0 : this.px[q * N + p]; return ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v) / 255 }
  get share() { return Math.min(1, this.count * CELL * CELL / (Math.PI * 640 * 640)) }
  pack() { const b = new Uint8Array(N * N / 8); for (let i = 0; i < N * N; i++) if (this.px[i]) b[i >> 3] |= 1 << (i & 7); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s) }
}
export interface Sheet { cv: HTMLCanvasElement; x: number; z: number; w: number; h: number }

const FRAG = /* glsl */ `${GLSL_NOISE}
in vec2 vUv; out vec4 o; uniform sampler2D uHT,uNT,uMT,uFog; uniform vec4 uA; uniform float uPx;
const float WS=${WORLD.toFixed(1)};
// heights through a cubic filter, so contour lines stay round however far in you go
float cubic(vec2 p){ vec2 s=vec2(textureSize(uHT,0)), q=(p/WS+.5)*s-.5, i=floor(q), f=q-i; vec4 wx=vec4((1.-f.x)*(1.-f.x)*(1.-f.x),4.-6.*f.x*f.x+3.*f.x*f.x*f.x,0.,f.x*f.x*f.x)/6., wy=vec4((1.-f.y)*(1.-f.y)*(1.-f.y),4.-6.*f.y*f.y+3.*f.y*f.y*f.y,0.,f.y*f.y*f.y)/6.; wx.z=1.-wx.x-wx.y-wx.w; wy.z=1.-wy.x-wy.y-wy.w; float r=0.; for(int b=0;b<4;b++) for(int a=0;a<4;a++) r+=wx[a]*wy[b]*texelFetch(uHT,clamp(ivec2(i)+ivec2(a-1,b-1),ivec2(0),ivec2(s)-1),0).r; return r; }
vec3 depthTint(float d){ // hand-mixed washes, light over the shallows and heavier with every fathom
  vec3 c=mix(vec3(.770,.900,.800),vec3(.500,.805,.745),smoothstep(0.,3.5,d)); c=mix(c,vec3(.262,.655,.680),smoothstep(3.,11.,d)); c=mix(c,vec3(.130,.470,.580),smoothstep(10.,26.,d)); c=mix(c,vec3(.074,.292,.440),smoothstep(24.,60.,d)); c=mix(c,vec3(.046,.178,.318),smoothstep(56.,105.,d)); return mix(c,vec3(.032,.110,.222),smoothstep(100.,160.,d)); }
float dots(vec2 p,float cell,float r,float keep,out float id){ vec2 q=p/cell,i=floor(q); float m=0.; id=0.; for(int b=-1;b<=1;b++) for(int a=-1;a<=1;a++){ vec2 c=i+vec2(a,b); vec3 h=hash32(c); if(h.z>keep) continue; float d=length(q-c-.5-(h.xy-.5)*.8)*cell, v=1.-smoothstep(r*(.6+.6*h.x)-uPx*.6,r*(.6+.6*h.x)+uPx*.6,d); if(v>m){ m=v; id=h.y; } } return m; }
void main(){
  vec2 p=vec2(uA.x+vUv.x*uA.z,uA.y+vUv.y*uA.w), uv=p/WS+.5; float lod=max(0.,log2(uPx*float(textureSize(uNT,0).x)/WS)); vec4 n=textureLod(uNT,uv,lod); vec4 m=textureLod(uMT,uv,lod); vec4 wide=textureLod(uNT,uv,max(lod,3.)+1.); m.b=m.b*2.-1.;
  float h=uPx<1.3?cubic(p):n.w, d=-h, px=uPx;
  // ---- light from the north-west, with a second, broader pass for the large shapes
  vec3 L=normalize(vec3(-.62,.62,-.50)); float e=1.15+.5*sat(lod*.4); vec3 A=normalize(vec3(-n.x*e,1.,-n.y*e)), B=normalize(vec3(-wide.x*2.6,1.,-wide.y*2.6)); float s1=dot(A,L)/L.y, s2=dot(B,L)/L.y, sh=clamp(mix(s1,s2,.45),.30,1.8); sh=mix(1.,sh,.74)*mix(.80,1.,smoothstep(.45,.95,n.z));
  float steep=length(n.xy); vec3 c=depthTint(max(d,0.));
  // ---- what grows there
  float id; vec2 wob=vec2(vnoise(p*.09),vnoise(p*.09+31.))*6.-3.; float rock=smoothstep(.25,.75,m.r); c=mix(c,c*vec3(.92,.90,.90)+vec3(.030,.034,.036),rock*.8);
  float reef=smoothstep(.10,.55,m.g)*step(.4,d); float rk=dots(p,5.2,max(1.25,px*1.05),.85,id), lodf=smoothstep(2.4,.9,px); vec3 cc=id<.34?vec3(.955,.545,.440):id<.58?vec3(.965,.780,.480):id<.78?vec3(.905,.620,.640):vec3(.960,.930,.830); cc=mix(cc,c*1.35+.05,smoothstep(20.,90.,d)*.75); c=mix(c,mix(c,vec3(.90,.62,.50),.30*exp(-d*.018)),reef*(1.-lodf*.6)); c=mix(c,cc,rk*reef*lodf*.86);
  float grass=smoothstep(.06,.45,m.b)*step(.3,d); vec2 gp=p+wob*.4; vec2 gc=floor(gp/vec2(6.4,5.2)); gp.x+=mod(gc.y,2.)*3.2; vec2 gq=fract(gp/vec2(6.4,5.2))-.5; gq*=vec2(6.4,5.2); float bl=0.; for(int k=-1;k<=1;k++){ float x=gq.x-float(k)*(.35+.42*(1.-smoothstep(-1.5,1.5,gq.y))); bl=max(bl,(1.-smoothstep(px*.45,px*1.25,abs(x)))*step(abs(gq.y),1.4)); } c=mix(c,mix(c,vec3(.300,.600,.360),.62),grass*.75); c=mix(c,vec3(.110,.350,.250),bl*grass*smoothstep(.95,.45,px)*.75);
  float kelp=smoothstep(.06,.45,-m.b)*step(.8,d); c=mix(c,mix(c,vec3(.270,.360,.170),.66),kelp*.85); float kk=dots(p+wob,8.,max(1.9,px*1.3),.9,id); c=mix(c,mix(vec3(.560,.560,.200),vec3(.340,.430,.160),id),kk*kelp*smoothstep(3.,1.1,px)*.85);
  float sand=(1.-rock)*(1.-reef)*(1.-grass)*(1.-kelp); float st=hash12(floor(vUv*uA.zw/px*.5)); c*=1.-.10*sand*step(st,.05+.35*smoothstep(.05,.5,steep))*smoothstep(26.,2.,d);
  // ---- land
  if(h>-.4){ vec3 g=mix(vec3(.850,.790,.620),vec3(.640,.650,.470),smoothstep(1.2,7.,h)); g=mix(g,vec3(.600,.545,.450),smoothstep(.35,.9,steep)); c=mix(c,g,smoothstep(-.35,.05,h)); sh=mix(sh,mix(1.,clamp(mix(s1,s2,.6),.35,1.35),.7),step(0.,h)); }
  c=c*sh+vec3(.10,.12,.10)*max(0.,sh-1.)*.5;
  // ---- contours: a heavier line every fifth
  float iv=px>1.7?20.:px>.75?10.:px>.30?5.:2., q=d/iv, w=fwidth(q), a=abs(fract(q-.5)-.5)/max(w,1e-5), k5=mod(floor(q+.5),5.); float ln=(1.-smoothstep(.35,1.25,a))*smoothstep(.42,.16,w)*step(.5*iv,d); vec3 inkc=mix(vec3(.02,.16,.22),vec3(.62,.84,.88),smoothstep(26.,62.,d)); c=mix(c,inkc,ln*(k5<.5?.52:.26));
  float sw=fwidth(d/2.5), sa=abs(fract(d/2.5-.5)-.5)/max(sw,1e-5); c=mix(c,vec3(.03,.22,.28),(1.-smoothstep(.3,1.1,sa))*smoothstep(.5,.2,sw)*step(1.2,d)*step(d,9.)*.20);
  // ---- the shore, and the fine lines engravers ran along it
  float gr=max(length(wide.xy)*.35+steep*.65,.02), sd=d/gr/px; if(gr>.03&&d>0.&&d<14.){ float wl=0.; for(int k=0;k<4;k++){ float at=4.5+float(k)*(4.2+float(k)*1.3); wl=max(wl,(1.-smoothstep(.4,1.1,abs(sd-at)))*(.55-.11*float(k))); } c=mix(c,vec3(.05,.26,.32),wl*.75); } float hw=fwidth(h); c=mix(c,vec3(.17,.15,.12),(1.-smoothstep(.5,1.6,abs(h)/max(hw,1e-4)))*.85);
  // ---- where nobody has been, the sheet is still bare
  float fb=fbm(p*.021,4)*.5+fbm(p*.11,3)*.22, f0=texture(uFog,uv+(vec2(fbm(p*.03+7.,3),fbm(p*.03+19.,3))*9.)/WS).r+fb*.42, f=smoothstep(.40,.60,f0), rim=smoothstep(.36,.52,f0)*(1.-smoothstep(.54,.86,f0)); c*=1.-.30*rim; c=mix(c,c*c*1.25,rim*.35);
  float fib=vnoise(vec2(p.x*.9,p.y*.05)/max(px,.3))*.5+vnoise(vec2(p.x*.05,p.y*.9)/max(px,.3))*.5; vec3 paper=vec3(.030,.128,.166)*(.92+.16*fib); float gh=textureLod(uNT,uv,6.).w, gq2=-gh/24., gw=fwidth(gq2); float gl=(1.-smoothstep(.3,1.2,abs(fract(gq2-.5)-.5)/max(gw,1e-5)))*step(.42,vnoise(p*.05/max(px,.6)*.9))*(1.-smoothstep(610.,690.,length(p-vec2(10.,0.)))); paper+=vec3(.20,.36,.38)*gl*.30; paper+=vec3(.10,.17,.18)*smoothstep(.12,.40,f0)*(1.-f)*.30;
  o=vec4(max(mix(paper,c,f),0.),1.);
}`
/** Draws any part of the chart at any scale, on the graphics card, and hands it back as a picture. */
export class Art {
  private mat; private tex: DataTexture; private rt: WebGLRenderTarget | null = null; private q: Promise<unknown> = Promise.resolve()
  constructor(private r: WebGLRenderer, f: Field) { this.tex = new DataTexture(new Uint8Array(N * N), N, N, RedFormat, UnsignedByteType); this.tex.minFilter = this.tex.magFilter = LinearFilter; this.mat = fsMat(FRAG, { uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uFog: { value: this.tex }, uA: { value: new Vector4() }, uPx: { value: 1 } }) }
  /** Requests queue up, so two never share the drawing board. */
  sheet(fog: Uint8Array, x: number, z: number, w: number, h: number, W: number, H: number): Promise<Sheet> { const go = async () => {
    W = Math.max(2, Math.round(W)); H = Math.max(2, Math.round(H)); if (!this.rt || this.rt.width !== W || this.rt.height !== H) { this.rt?.dispose(); this.rt = new WebGLRenderTarget(W, H, { depthBuffer: false }) } (this.tex.image.data as Uint8Array).set(fog); this.tex.needsUpdate = true; const u = this.mat.uniforms; (u.uA.value as Vector4).set(x, z, w, h); u.uPx.value = w / W; blit(this.r, this.mat, this.rt); this.r.setRenderTarget(null)
    const b = new Uint8Array(W * H * 4); await this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, b); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(b.buffer as ArrayBuffer), W, H), 0, 0); return { cv, x, z, w, h } }; const p = this.q.then(go, go); this.q = p.catch(() => {}); return p }
  /** Give the memory back when the chart is put away. */
  rest() { this.q = this.q.then(() => { this.rt?.dispose(); this.rt = null }) }
}
