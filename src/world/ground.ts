import { FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, WebGLRenderer, WebGLRenderTarget, type Texture } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsMat } from '../core/fsquad'
import { lerp, sat, smooth } from '../core/math'

/** Seamless noise: every function repeats after `n` cells. */
export const PER = /* glsl */ `
float ph(vec2 i,float n){ return hash12(mod(i,n)+.5); }
float pn(vec2 p,float n){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(ph(i,n),ph(i+vec2(1,0),n),f.x),mix(ph(i+vec2(0,1),n),ph(i+vec2(1,1),n),f.x),f.y)*2.-1.; }
float pn2(vec2 p,vec2 n){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.);
  #define PH(o) hash12(mod(i+o,n)+.5)
  return mix(mix(PH(vec2(0)),PH(vec2(1,0)),f.x),mix(PH(vec2(0,1)),PH(vec2(1,1)),f.x),f.y)*2.-1.; }
float pf(vec2 u,float n,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*pn(u*n+float(i)*17.,n); n*=2.; a*=.5; } return s; }
float pr(vec2 u,float n,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ float q=1.-abs(pn(u*n+float(i)*17.,n)); s+=a*q*q; n*=2.; a*=.5; } return s; }
vec3 pw(vec2 u,float n,float j){ vec2 p=u*n,i=floor(p),f=p-i; float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=hash32(mod(i+g,n)+.5); vec2 r=g+.5+(h.xy-.5)*j-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=h.z;} else if(d<d2)d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
vec3 pw2(vec2 p,vec2 n,float j){ vec2 i=floor(p),f=p-i; float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=hash32(mod(i+g,n)+.5); vec2 r=g+.5+(h.xy-.5)*j-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=h.z;} else if(d<d2)d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
// a crowd of overlapping domes of every size: how reef grows, each colony shouldering up against the next
float domes(vec2 u,vec2 n,float fill){ vec2 p=u*n,i=floor(p),f=p-i; float m=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=hash32(mod(i+g,n)+.5); float h2=fract(h.x*57.3+h.y*91.7); if(h2>fill) continue; vec2 r=g+.5+(h.xy-.5)*.95-f; float R=mix(.42,.92,h.z*h.z); r*=1.+.22*sin(atan(r.y,r.x)*3.+h.z*40.); float d=dot(r,r)/(R*R); if(d<1.) m=smax(m,R*sqrt(1.-d)*mix(.65,1.,h2/fill),.10); } return m; }
float pits(vec2 u,float n,float k){ vec3 w=pw(u,n,1.); float R=mix(.10,.34,fract(w.z*31.)); float on=step(k,w.z); return on*(smoothstep(R*1.1,R*.45,w.x)-.22*smoothstep(R*1.7,R*1.25,w.x)*smoothstep(R*.9,R*1.2,w.x)); }
float joint(vec2 q,vec2 n,float j,float open,float wd){ vec3 w=pw2(q*n,n,j); return (1.-smoothstep(wd*.2,wd,w.y-w.x))*open; }
`

/** World size of one repeat of each relief, in metres. */
const TR = 15, TS = 9, TC = 18
const RES = 1024

/* All heights are metres, and mostly carve down, so nothing that swims by the plain field can end up inside the rock.
   r  reef rock: crowded heads with dark seams between them     g  sand ripples
   b  cliff: how far a rock face stands out, over (along, up)   a  jointed limestone pavement */
const BAKE = /* glsl */ `
float reefRock(vec2 u){
  float n=pf(u,6.,7), n2=pf(u+.43,5.,5); vec2 wr=vec2(pf(u,8.,5),pf(u+.37,8.,5)); vec2 q=u+wr*.030;
  float d1=domes(q,vec2(8.),.86), d2=domes(q+wr*.012+.13,vec2(19.),.85), d3=domes(q+wr*.02+.51,vec2(45.),.80), d4=domes(u+wr*.05+.77,vec2(104.),.75), d5=domes(u+wr*.05+.27,vec2(230.),.7);
  float h=d1*.62+d2*.235*(.45+.55*sat(d1*1.6))+d3*.095+d4*.044*smoothstep(-.35,.2,n2)+d5*.017+n*.26-.62;
  float c=abs(pf(q+.21,5.,6)), wd=.030*sat(pf(u+.7,5.,3)*2.+.25); h-=.24*(1.-smoothstep(wd*.2,wd+.0005,c))*step(.002,wd);
  float clump=smoothstep(-.05,.22,pf(u+.9,9.,3)); h-=.13*pits(u+wr*.01,34.,mix(.94,.45,clump))+.055*pits(u+.3+wr*.01,84.,mix(.92,.35,clump));
  return h>.08?.08+.32*(h-.08):h; }
float pavement(vec2 u){
  float n=pf(u+.1,5.,7), n2=pf(u+.6,4.,5); vec2 wr=vec2(pf(u,6.,6),pf(u+.61,6.,6)), q=u+wr*.045; float h=n*.62+n2*.30-.20;
  // thin beds weather into steps: contours of old sea floor
  for(int k=0;k<2;k++){ float st=k==0?.16:.055, t=h/st+pf(u+.33,10.,3)*.7, f=floor(t), r=t-f; h=(f+smoothstep(.60,.92,r)-pf(u+.33,10.,3)*.7)*st*mix(1.,1.,0.)+(r-.5)*st*.18; }
  float o1=smoothstep(-.12,.10,pf(u+.8,4.,3)), o2=smoothstep(.0,.16,pf(u+.2,7.,3)); h-=.46*joint(q,vec2(6.,7.),.8,o1,.10)+.13*joint(q+.4,vec2(17.),.9,o2,.09);
  h+=domes(u+wr*.05+.4,vec2(38.),.35)*.10+domes(u+wr*.05,vec2(110.),.55)*.030+domes(u+.2,vec2(240.),.6)*.012; h-=.10*pits(u+wr*.01,30.,.62)+.035*pits(u+.4+wr*.01,90.,.6);
  return clamp(h>.08?.08+.3*(h-.08):h,-.85,.2); }
// crests that wander, fork and die out, as real tide ripples do: a sum of wave packets whose combined phase shapes the sand
vec2 ripples(vec2 u){ const float N=11.; vec2 p=u*N, i=floor(p), f=p-i; vec2 g=vec2(0.); float ws=0.; const vec2 F0=vec2(23.,18.);
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 c=vec2(x,y); vec3 h=hash32(mod(i+c,N)+.5); vec2 r=c+h.xy-f; vec2 at=mod(i+c+h.xy,N)/N; float d2=dot(r,r); if(d2>5.) continue; float w=exp(-d2*1.05)-.0052;
    float th=pf(at,3.,2)*1.5; vec2 F=F0*(1.+.28*pf(at+.5,2.,2)); F=mat2(cos(th),-sin(th),sin(th),cos(th))*F; float a=6.28318*(dot(F0,at)-dot(F,r)/N)+(h.z-.5)*2.1; g+=w*vec2(cos(a),sin(a)); ws+=w; }
  float t=atan(g.y,g.x)/6.28318+.5, am=sat(length(g)/ws*2.2); float y=t<.60?t/.60:(1.-t)/.40; return vec2(pow(y,1.35)*am+.35*(1.-am),am); }
float cliff(vec2 u){ // u.x along the face, u.y up
  vec2 wr=vec2(pf(u,6.,6),pf(u+.3,6.,6)); vec2 q=u+vec2(wr.x*.05,wr.y*.050+pf(u+.7,2.,3)*.05); float Y=q.y*12.+.6*sin(q.y*6.28318*2.)+.35*sin(q.y*6.28318*5.+1.); float id=floor(Y), t=Y-id;
  float brk=pf(vec2(q.x,0.)+vec2(mod(id,12.)*.37,mod(id,12.)*.19),4.,5); float jut=hash12(vec2(mod(id,12.),4.))*.8+brk*1.3;     // each bed breaks off at its own line
  float lip=smoothstep(.0,.38,t)*(1.-smoothstep(.86,1.,t)); float h=(jut-.35)*.80*lip-.36*(1.-lip)*sat(.3+jut);
  float o1=smoothstep(-.05,.16,pf(u+.8,5.,3)); h-=.40*joint(q,vec2(9.,5.),.9,o1,.10);
  float g=pf(u+.45,4.,4); h+=domes(q,vec2(13.,11.),.6)*.42*smoothstep(-.25,.2,g)+domes(q+.31,vec2(34.),.65)*.15+domes(u+wr*.04,vec2(88.),.6)*.055+domes(u+wr*.04+.6,vec2(200.),.6)*.02-.22;
  h-=.17*pits(u+wr*.02,30.,.66)+.06*pits(u+.4+wr*.02,84.,.6); h+=pf(u,4.,7)*.55; return clamp(h,-1.05,.8); }
`

/** Where the seabed really is: the plain field plus rock relief, with sand poured into the low places. Mirrored line for line by Relief.off(). */
export const GLSL_GROUND = /* glsl */ `
uniform sampler2D uRA;
const mat2 GM=mat2(.4536,.8912,-.8912,.4536);
const float G1=${(1 / TR).toFixed(7)}, G2=${(1 / (TR * 2.6)).toFixed(7)}, G3=${(1 / TS).toFixed(7)}, G4=${(1 / (TS * 6.5)).toFixed(7)}, GC=${(1 / TC).toFixed(7)};
vec2 gwarp(vec2 p){ return p+vec2(sin(p.y*.071+1.3)+.6*sin(p.y*.173+p.x*.031),sin(p.x*.083+4.1)+.6*sin(p.x*.157-p.y*.037))*1.2; }
float gkind(vec2 p){ return smoothstep(-.35,.35,sin(p.x*.043+1.7*sin(p.y*.029))+.6*sin(p.y*.061+p.x*.017)); }      // 0 reef heads, 1 bedded pavement
float gflow(vec2 p){ return smoothstep(-.7,.4,sin(p.x*.037-p.y*.021+1.3*sin(p.y*.033))+.5*sin(p.y*.071+p.x*.013)); }  // where the current combs the sand
float gflat(float sl){ return 1.-.88*smoothstep(.8,1.7,sl); }
float gsink(float m){ return (1.-smoothstep(.10,.55,m))*1.6; }
float gsandy(vec2 p,float b,float m,float pl){ return gflow(p)*(1.-smoothstep(.05,.45,abs(pl)))*(1.-.75*smoothstep(70.,105.,-b))*(1.-smoothstep(-1.3,-.3,b))*(1.-smoothstep(.3,.6,m)); }
float gbeds(vec2 p,float b){ return .92*smoothstep(-.6,.6,sin(p.x*.051+p.y*.043+b*.09)+.7*sin(p.y*.083-b*.13+1.)); }   // 0 bedded cliff, 1 bulging reef wall
float gquiet(vec2 p,float b,float m){ return (1.-gflow(p)*.8)*(1.-smoothstep(.3,.6,m))*(1.-smoothstep(-1.3,-.3,b))*(1.+1.4*smoothstep(80.,110.,-b)); }
float gfill(float m,float sl){ return -.50*smoothstep(.3,.85,m)-1.3*smoothstep(.55,1.15,sl)*smoothstep(.1,.5,m); }
float gmax(float a,float b,float k){ float h=clamp(.5+.5*(a-b)/k,0.,1.); return mix(b,a,h)+k*h*(1.-h); }
// offset of the drawn surface from the plain field at p: x,z lean out from cliffs, y is height. lod<0 picks one from the distance d.
vec3 groundOff(vec2 p, float b, vec2 g, float m, float pl, float d, float lod){
  float l=lod<0.?max(0.,log2(d*.22)):lod, sl=length(g), k=gkind(p); vec4 a=textureLod(uRA,gwarp(p)*G1,l), c=textureLod(uRA,GM*p*G2+.37,max(l-1.4,0.));
  float rk=(mix(a.r,a.a,k)+.85*mix(c.a,c.r,k)+.42)*gflat(sl)-gsink(m), sd=gfill(m,sl), ex=gsandy(p,b,m,pl);
  if(ex>0.){ float f=1.-smoothstep(6.,15.,d); sd+=ex*(textureLod(uRA,GM*p*G4+.11,max(l-2.,0.)).g-.45)*.15; if(f>0.) sd+=ex*f*(textureLod(uRA,gwarp(p)*G3,l).g-.45)*.034; }
  float qs=gquiet(p,b,m); if(qs>0.) sd+=qs*(textureLod(uRA,gwarp(p)*.187+.21,max(l+1.5,4.)).r+.30)*.085;
  float e=sd-rk; sd-=.06*exp(-e*e*90.); vec3 o=vec3(0.,gmax(rk,sd,.04),0.);
  float s=smoothstep(.75,1.5,sl)*smoothstep(.2,.6,m); if(s>0.){ vec2 n=-g/sl; float w=smoothstep(.35,.65,n.x*n.x); float lc=l+.8+log2(max(sl,1.)); vec4 c4=mix(textureLod(uRA,vec2(p.x,b)*GC,lc),textureLod(uRA,vec2(p.y+7.,b)*GC,lc),w); float C=mix(c4.b,c4.r*1.1+.30,gbeds(p,b)); o.xz+=n*C*s; }
  return o; }
`

/** Fine relief of the seabed: baked once, drawn by the GPU and read back so the CPU knows every crack. */
export class Relief {
  a: Texture; b: Texture; c: Texture; h: Float32Array; private mips: Float32Array[] = []
  constructor(r: WebGLRenderer) {
    const raw = new WebGLRenderTarget(RES, RES, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false })
    blit(r, fsMat(`${GLSL_NOISE}${PER}${BAKE} in vec2 vUv; out vec4 o; void main(){ o=vec4(reefRock(vUv),ripples(vUv).x,cliff(vUv),pavement(vUv)); }`, {}), raw)
    const t = new WebGLRenderTarget(RES, RES, { count: 3, type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 8 })
    blit(r, fsMat(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D A; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
      #define T(X,Y) texelFetch(A,(p+ivec2(X,Y)+s)%s,0)
      vec4 gx=(T(1,0)-T(-1,0))*.5, gy=(T(0,1)-T(0,-1))*.5; vec4 k=vec4(${[TR, TS, TC, TR].map(t => (RES / t).toFixed(5)).join(',')}); gx*=k; gy*=k; o0=T(0,0); o1=vec4(gx.r,gy.r,gx.a,gy.a); o2=vec4(gx.b,gy.b,gx.g,gy.g); }`, { A: { value: raw.texture } }), t)
    this.h = new Float32Array(RES * RES * 4); r.readRenderTargetPixels(raw, 0, 0, RES, RES, this.h); raw.dispose()
    // the same smaller copies the GPU makes, for places where it reads a blurred one
    this.mips.push(this.h); for (let n = RES / 2, p = this.h; n >= 32; n /= 2) { const o = new Float32Array(n * n * 4), w = n * 8; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = j * 2 * w + i * 8, d = (j * n + i) * 4; for (let k = 0; k < 4; k++) o[d + k] = (p[s + k] + p[s + 4 + k] + p[s + w + k] + p[s + w + 4 + k]) * .25 } this.mips.push(o); p = o }
    this.a = t.textures[0]; this.b = t.textures[1]; this.c = t.textures[2]
  }
  /** Bilinear, repeating: channel k at u,v in tiles, from mip level l. */
  tap(u: number, v: number, k: number, l = 0) {
    const R = RES >> l, M = R - 1, x = (u - Math.floor(u)) * R - .5, y = (v - Math.floor(v)) * R - .5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, i0 = i & M, i1 = (i + 1) & M, j0 = (j & M) * R, j1 = ((j + 1) & M) * R, h = this.mips[l]
    const a = h[(j0 + i0) * 4 + k], b = h[(j0 + i1) * 4 + k], c = h[(j1 + i0) * 4 + k], d = h[(j1 + i1) * 4 + k]; return a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy
  }
  /** Between two mip levels. */
  private tri(u: number, v: number, k: number, l: number) { l = Math.min(l, 4.999); const i = Math.floor(l), a = this.tap(u, v, k, i); return a + (this.tap(u, v, k, i + 1) - a) * (l - i) }
  private o = [0, 0, 0]
  /** groundOff() at full detail, as numbers. */
  off(x: number, z: number, b: number, gx: number, gz: number, m: number, pl: number) {
    const o = this.o, sl = Math.hypot(gx, gz), k = smooth(-.35, .35, Math.sin(x * .043 + 1.7 * Math.sin(z * .029)) + .6 * Math.sin(z * .061 + x * .017))
    const wx = (x + (Math.sin(z * .071 + 1.3) + .6 * Math.sin(z * .173 + x * .031)) * 1.2), wz = (z + (Math.sin(x * .083 + 4.1) + .6 * Math.sin(x * .157 - z * .037)) * 1.2), rx = .4536 * x - .8912 * z, rz = .8912 * x + .4536 * z
    const a = lerp(this.tap(wx / TR, wz / TR, 0), this.tap(wx / TR, wz / TR, 3), k), s2 = TR * 2.6, c = lerp(this.tap(rx / s2 + .37, rz / s2 + .37, 3), this.tap(rx / s2 + .37, rz / s2 + .37, 0), k)
    const rk = (a + .85 * c + .42) * (1 - .88 * smooth(.8, 1.7, sl)) - (1 - smooth(.1, .55, m)) * 1.6; let sd = -.5 * smooth(.3, .85, m) - 1.3 * smooth(.55, 1.15, sl) * smooth(.1, .5, m)
    const fl = smooth(-.7, .4, Math.sin(x * .037 - z * .021 + 1.3 * Math.sin(z * .033)) + .5 * Math.sin(z * .071 + x * .013)), dry = (1 - smooth(-1.3, -.3, b)) * (1 - smooth(.3, .6, m)), ex = fl * (1 - smooth(.05, .45, Math.abs(pl))) * (1 - .75 * smooth(70, 105, -b)) * dry
    if (ex > 0) { const s4 = TS * 6.5; sd += ex * ((this.tap(rx / s4 + .11, rz / s4 + .11, 1) - .45) * .15 + (this.tap(wx / TS, wz / TS, 1) - .45) * .034) }
    if (dry > 0) sd += (1 - fl * .8) * dry * (1 + 1.4 * smooth(80, 110, -b)) * (this.tap(wx * .187 + .21, wz * .187 + .21, 0, 4) + .3) * .085
    const e = sd - rk; sd -= .06 * Math.exp(-e * e * 90); const h = sat(.5 + .5 * (rk - sd) / .04); o[0] = o[2] = 0; o[1] = lerp(sd, rk, h) + .04 * h * (1 - h)
    const s = smooth(.75, 1.5, sl) * smooth(.2, .6, m); if (s > 0) { const nx = -gx / sl, nz = -gz / sl, w = smooth(.35, .65, nx * nx), kb = .92 * smooth(-.6, .6, Math.sin(x * .051 + z * .043 + b * .09) + .7 * Math.sin(z * .083 - b * .13 + 1)), lc = .8 + Math.log2(Math.max(sl, 1)), at = (k: number) => lerp(this.tri(x / TC, b / TC, k, lc), this.tri((z + 7) / TC, b / TC, k, lc), w), C = lerp(at(2), at(0) * 1.1 + .3, kb) * s; o[0] = nx * C; o[2] = nz * C }
    return o
  }
}
