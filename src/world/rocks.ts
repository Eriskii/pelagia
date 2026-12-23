import { BufferGeometry, Float32BufferAttribute, FloatType, NearestFilter, Uint16BufferAttribute, Uint32BufferAttribute, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsMat } from '../core/fsquad'
import { rng } from '../core/math'

/** Real three-dimensional rock: ledges that overhang, buttresses, mushroom heads, spires, fallen piles.
    Each piece is a solid described in a shader, sampled on a grid by the GPU, and meshed at four levels of detail. */
export interface RockPiece { id: string; lod: BufferGeometry[]; r: number; c: Vector3; /** places a coral could hold on to: x,y,z, nx,ny,nz, openness */ anchors: Float32Array; /** x,y,z,r */ balls: number[][] }

const SOLID = /* glsl */ `
uniform float uS;
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,c=b-a; return length(q-c*sat(dot(q,c)/dot(c,c)))-r; }
vec3 hs(float i){ return hash33(vec3(i,uS,3.)); }
// colonies shouldering up against each other, in the round
float heads(vec3 p,float fill){ p+=uS*3.7; vec3 i=floor(p),f=p-i; float m=0.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),h=hash33(i+g); float k=fract(h.x*57.3+h.y*91.7+h.z*13.1); if(k>fill) continue; vec3 r=g+.5+(h-.5)*.9-f; float R=mix(.40,.86,h.z*h.z),q=1.-dot(r,r)/(R*R); if(q>0.) m=max(m,R*sqrt(q)); } return m; }
float joints(vec3 p,float w){ p+=uS*5.1; vec3 e=worley(p,.95); return 1.-smoothstep(w*.25,w,e.y-e.x); }
// beds of old sea floor: each breaks off along its own line, with a dark seam below it
float beds(vec3 p,float fr,out float seam){ float Y=p.y*fr+fbm(p*vec3(.35,.2,.35)+uS,3)*1.5, id=floor(Y), t=Y-id; vec3 h=hash33(vec3(id,uS,9.)); float jut=(h.x-.5)*1.1+fbm(vec3(p.x*.55,id*7.3,p.z*.55)+uS,3)*1.5; float lip=smoothstep(0.,.30,t)*(1.-smoothstep(.84,1.,t)); seam=1.-lip; return jut*.6*lip-.42*(1.-lip)*(.4+h.y); }
/** x: the solid with all its relief, y: the plain body, z: how deep in a hollow, w: which bed */
vec4 solid(vec3 p){
  vec3 wv=vec3(fbm(p*.42+uS,3),fbm(p*.42+uS+17.,3),fbm(p*.42+uS+31.,3)); vec3 q=p+wv*vec3(.75,.35,.75)*WARP; float b=1e3; vec4 k=vec4(1.); // beds, heads, joints, roughness
  #if KIND==0   // ledge: thick beds standing out from a slope over a hollow
  { float s=smoothstep(-1.5,1.1,p.y); vec3 e=vec3(3.0,1.35,1.5+1.05*s); b=box(q-vec3(0.,.1,-.9+.75*s),e,.55); b=max(b,-(ell(p-vec3(wv.x*2.,-1.15,1.9),vec3(2.5,.85,1.5)))); b=smin(b,ell(q-vec3(1.6*sin(uS*9.),1.2,-.2),vec3(1.7,.95,1.5)),.7); k=vec4(1.,.8,.8,1.); }
  #elif KIND==1 // buttress: a rib of the wall, fluted and bitten into
  { b=box(q-vec3(0.,0.,-.6),vec3(1.55,3.3,1.35),.9); b=smin(b,ell(q-vec3(.9*sin(uS*7.),1.7,.3),vec3(1.5,1.2,1.5)),.8); b=smin(b,ell(q-vec3(-.9*sin(uS*7.),-1.5,.4),vec3(1.4,1.3,1.4)),.9);
    for(int i=0;i<3;i++){ vec3 h=hs(float(i)+20.); b=smax(b,-ell(p-vec3((h.x-.5)*2.6,(h.y-.5)*4.6,1.25+h.z*.4),vec3(1.1,.62,1.0)),.25); } k=vec4(.8,1.,.9,1.); }
  #elif KIND==2 // head: a mushroom on a gnawed foot
  { b=ell(q-vec3(0.,.95,0.),vec3(2.15,1.35,2.0)); for(int i=0;i<4;i++){ vec3 h=hs(float(i)+4.); float a=float(i)*1.571+h.x*1.4; b=smin(b,ell(q-vec3(cos(a)*1.5,.75+h.y*1.0,sin(a)*1.5),vec3(.95,.8,.95)*(.8+.5*h.z)),.45); } b=smin(b,cap(p,vec3(0.,-2.4,0.),vec3(0.,.6,0.),.92+.25*wv.x),.55); b=smin(b,ell(p-vec3(0.,-2.5,0.),vec3(1.9,.7,1.8)),.6); k=vec4(.35,1.15,.7,1.); }
  #elif KIND==3 // spire: heads grown on heads, with windows
  { b=ell(q-vec3(0.,-2.6,0.),vec3(1.9,1.2,1.8)); float y=-2.3; vec2 o=vec2(0.),oo=vec2(0.); for(int i=0;i<6;i++){ vec3 h=hs(float(i)+40.); float t=float(i)/5.; o+=(h.xy-.5)*mix(.9,.6,t); b=smin(b,ell(q-vec3(o.x,y,o.y),vec3(1.30,.95,1.25)*mix(1.15,.66,t)*(.85+.35*h.z)),.38); if(i>0) b=smin(b,cap(q,vec3(oo.x,y-1.,oo.y),vec3(o.x,y,o.y),mix(.95,.50,t)),.3); oo=o; y+=mix(1.05,.85,t); } for(int i=0;i<2;i++){ vec3 h=hs(float(i)+60.); float a=h.x*6.283; vec3 d=vec3(cos(a),.15,sin(a)); vec3 c=vec3(0.,-1.4+h.y*2.4,0.); b=smax(b,-cap(p,c-d*3.,c+d*3.,.34+.2*h.z),.25); } k=vec4(.3,.95,.55,.8); }
  #elif KIND==4 // pile: angular blocks that came down together
  { for(int i=0;i<13;i++){ vec3 h=hs(float(i)+70.),e=hs(float(i)+90.); float t=float(i)/13.; float a=float(i)*2.39996+h.x*.5,d=2.75*sqrt(t); float S=mix(1.,.42,smoothstep(0.,1.,t))*(.75+.45*h.z); vec3 c=vec3(cos(a)*d,-1.15+S*.75+max(0.,1.15-d*.62)*.75,sin(a)*d*.86); vec3 r=p-c; r.xz*=rot2(e.x*6.28); r.xy*=rot2((e.y-.5)*1.1); r.yz*=rot2((e.z-.5)*.9); vec3 z=vec3(1.05,.60,.80)*S; float o=box(r+wv*.06,z,.07); for(int j=0;j<4;j++){ vec3 n=normalize(hs(float(i*3+j)+120.)-.5); o=max(o,dot(r,n)-z.y*(1.02+.35*h.y)); } b=min(b,o); } k=vec4(.05,.16,.12,.34); }
  #elif KIND==5 // crust: low lumpy framework, riddled with holes
  { b=ell(q-vec3(0.,-.55,0.),vec3(3.1,1.15,2.8)); for(int i=0;i<5;i++){ vec3 h=hs(float(i)+140.); float a=float(i)*2.4+h.x; b=smin(b,ell(q-vec3(cos(a)*1.7*h.y,.05+.35*h.z,sin(a)*1.6*h.y),vec3(1.05,.7,.95)*(.7+.6*h.z)),.35); } for(int i=0;i<4;i++){ vec3 h=hs(float(i)+160.); b=smax(b,-ell(p-vec3((h.x-.5)*4.4,-.15+.4*h.z,(h.y-.5)*4.),vec3(.55,.5,.6)),.18); } k=vec4(.25,1.25,.8,1.); }
  #elif KIND==6 // shelf: broad thin plates of rock, one above another, open underneath
  { for(int i=0;i<4;i++){ vec3 h=hs(float(i)+180.); float y=-1.3+float(i)*.88; float w=mix(2.0,3.1,h.x); vec3 r=q-vec3((h.y-.5)*1.4,y+.10*p.z,-.6+h.z*.5); b=smin(b,ell(r,vec3(w,.42,mix(1.7,2.5,h.z))),.10); } b=smin(b,box(p-vec3(0.,0.,-1.7),vec3(2.4,1.7,.9),.5),.35); k=vec4(.30,.9,.6,1.); }
  #elif KIND==7 // arch: what is left when the sea has eaten through a wall
  { vec3 A=uS<9.?vec3(13.,11.,3.2):uS<10.4?vec3(10.,13.,2.8):vec3(17.,10.,3.8); vec3 e=p+wv*vec3(2.2,1.4,1.6); float an=clamp(atan(max(e.y/A.y,-.35),e.x/A.x),-.3,3.4416); vec2 c=vec2(cos(an)*A.x,sin(an)*A.y); float t=sin(clamp(an,0.,3.14159)); float R=A.z*(mix(1.35,.92,t)+.16*sin(an*7.+uS)+.10*sin(an*17.+uS*3.)); vec3 r=vec3(e.xy-c,e.z*mix(.78,.95,t)); b=length(r)-R; b=smin(b,ell(p-vec3(A.x,-1.,0.),vec3(1.5,1.5,1.5)*A.z),1.4); b=smin(b,ell(p-vec3(-A.x,-1.,.6),vec3(1.6,1.3,1.6)*A.z),1.4); k=vec4(1.5,1.6,1.2,1.7); }
  #endif
  float base=b, seam, bd=beds(p/SC,1.45,seam)*sqrt(SC); float n=fbm(p*.9/SC+uS*2.,5)*sqrt(SC), pat=smoothstep(-.25,.25,fbm(p*.5/SC+uS*4.+9.,3));
  float h1=heads(q*1.02/SC,.82)*sqrt(SC), h2=heads(q*2.5/SC+3.,.85)*sqrt(SC);
  float d=k.x*bd*.55*mix(.45,1.,1.-pat*.6)+k.y*(h1*.46+h2*.25*(.35+.65*sat(h1*1.7)))*mix(.5,1.,pat)-k.y*.24+k.w*(n*.30+.16*(ridged(p*1.1+uS,4)-.5));
  float cr=joints(q*.62,.10)*smoothstep(-.05,.18,fbm(p*.4+uS+50.,2)); d-=k.z*cr*.5; vec3 pt=worley(p*2.6+uS*2.,1.); float hole=smoothstep(.30,.14,pt.x)*step(.60,pt.z); d-=hole*.22*k.y;
  float cav=sat(.55+(h1-.35)*.6+(h2-.3)*.5+n*.5-cr*.7-hole*.6-k.x*seam*.35);
  return vec4((b-d)*.8,base,cav,hash11(floor(p.y*1.45)+uS));
}`

interface Spec { kind: number; seed: number; lo: [number, number, number]; hi: [number, number, number]; fine?: number }
const SPECS: [string, Spec][] = []
const spec = (id: string, kind: number, seeds: number[], lo: Spec['lo'], hi: Spec['hi']) => seeds.forEach(seed => SPECS.push([id, { kind, seed, lo, hi }]))
spec('ledge', 0, [1, 2, 3], [-4.3, -2.3, -3.6], [4.3, 3.1, 3.4])
spec('buttress', 1, [1, 2, 3], [-3.2, -4.6, -3], [3.2, 4.4, 2.9])
spec('head', 2, [1, 2, 3], [-3.7, -3.2, -3.5], [3.7, 3.3, 3.5])
spec('spire', 3, [1, 2], [-3.1, -3.7, -3], [3.1, 4, 3])
spec('pile', 4, [1, 2], [-3.9, -1.7, -3.5], [3.9, 2.2, 3.5])
spec('crust', 5, [1, 2], [-4.1, -1.8, -3.8], [4.1, 1.6, 3.8])
spec('shelf', 6, [1, 2], [-4.2, -2.6, -3.6], [4.2, 2.7, 3.2])
;([[13, 11, 3.2], [10, 13, 2.8], [17, 10, 3.8]] as const).forEach(([w, h, t], i) => SPECS.push(['arch', { kind: 7, seed: [2, 3, 4][i] + 1, lo: [-w - t * 2.1, -t * 2, -t * 2.3], hi: [w + t * 2.1, h + t * 2, t * 2.3], fine: 1.75 }]))
export const ROCK_IDS = [...new Set(SPECS.map(s => s[0]))]

interface Grid { f: Float32Array; g: Float32Array; n: [number, number, number]; o: [number, number, number]; h: number }
/** Half the resolution: each new sample is the mean of eight. */
const halve = (G: Grid): Grid => { const [a, b, c] = G.n, n: Grid['n'] = [a >> 1, b >> 1, c >> 1], F = new Float32Array(n[0] * n[1] * n[2]), H = new Float32Array(F.length); let q = 0; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, q++) { const i = 2 * x + a * (2 * y + b * 2 * z), j = i + a * b; F[q] = (G.f[i] + G.f[i + 1] + G.f[i + a] + G.f[i + a + 1] + G.f[j] + G.f[j + 1] + G.f[j + a] + G.f[j + a + 1]) / 8; H[q] = (G.g[i] + G.g[i + 1] + G.g[i + a] + G.g[i + a + 1] + G.g[j] + G.g[j + 1] + G.g[j + a] + G.g[j + a + 1]) / 8 } return { f: F, g: H, n, o: [G.o[0] + G.h / 2, G.o[1] + G.h / 2, G.o[2] + G.h / 2], h: G.h * 2 } }
const tap = (G: Grid, A: Float32Array, x: number, y: number, z: number) => { const [a, b, c] = G.n; let fx = (x - G.o[0]) / G.h, fy = (y - G.o[1]) / G.h, fz = (z - G.o[2]) / G.h; fx = fx < 0 ? 0 : fx > a - 1.001 ? a - 1.001 : fx; fy = fy < 0 ? 0 : fy > b - 1.001 ? b - 1.001 : fy; fz = fz < 0 ? 0 : fz > c - 1.001 ? c - 1.001 : fz
  const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, o = i + a * (j + b * k), p = o + a * b, l0 = A[o] + (A[o + 1] - A[o]) * u, l1 = A[o + a] + (A[o + a + 1] - A[o + a]) * u, m0 = A[p] + (A[p + 1] - A[p]) * u, m1 = A[p + a] + (A[p + a + 1] - A[p + a]) * u, s = l0 + (l1 - l0) * v, t = m0 + (m1 - m0) * v; return s + (t - s) * w }

/** Keep the one body; anything that has come loose from it is dissolved. */
function whole(F: Float32Array, n: number[]) {
  const mark = new Uint8Array(F.length), st = new Int32Array(F.length), dx = [1, -1, n[0], -n[0], n[0] * n[1], -n[0] * n[1]]; let best = 0, bn = 0, c = 0
  for (let i = 0; i < F.length; i += 3) { if (F[i] >= 0 || mark[i] || c > 250) continue; c++; let t = 0, k = 0; st[t++] = i; mark[i] = c; while (t) { const a = st[--t]; k++; for (const d of dx) { const b = a + d; if (b >= 0 && b < F.length && F[b] < 0 && !mark[b]) { mark[b] = c; st[t++] = b } } } if (k > bn) { bn = k; best = c } }
  for (let i = 0; i < F.length; i++) if (F[i] < 0 && mark[i] !== best) F[i] = .05
}
/** Surface nets over a sampled solid. Normals and shade come from the finest grid, so far-off copies keep their modelling. */
function mesh(G: Grid, fine: Grid, shade: Grid) {
  const [nx, ny, nz] = G.n, { f: F, h } = G, id = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], sx = 1, sy = nx, sz = nx * ny, e = Math.max(fine.h, h * .45), E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7], v = new Float64Array(8)
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const o = x + y * sy + z * sz; v[0] = F[o]; v[1] = F[o + 1]; v[2] = F[o + sy]; v[3] = F[o + sy + 1]; v[4] = F[o + sz]; v[5] = F[o + sz + 1]; v[6] = F[o + sz + sy]; v[7] = F[o + sz + sy + 1]
    const s = v[0] < 0; let mix = false; for (let k = 1; k < 8; k++) if (v[k] < 0 !== s) { mix = true; break } if (!mix) continue
    let px = 0, py = 0, pz = 0, c = 0; for (let k = 0; k < 24; k += 2) { const a = E[k], b = E[k + 1]; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++ }
    const X = G.o[0] + (x + px / c) * h, Y = G.o[1] + (y + py / c) * h, Z = G.o[2] + (z + pz / c) * h
    let ax = tap(fine, fine.f, X + e, Y, Z) - tap(fine, fine.f, X - e, Y, Z), ay = tap(fine, fine.f, X, Y + e, Z) - tap(fine, fine.f, X, Y - e, Z), az = tap(fine, fine.f, X, Y, Z + e) - tap(fine, fine.f, X, Y, Z - e); const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l
    // how open is it out there? near for creases, far for overhangs
    let near = 0, far = 0; for (let k = 0; k < 7; k++) { const a = k * 1.0472, r = k < 6 ? .75 : 0; let tx = Math.cos(a) * r, ty = Math.sin(a) * r; const ux = Math.abs(ay) < .9 ? -az : 0, uy = Math.abs(ay) < .9 ? 0 : az, uz = Math.abs(ay) < .9 ? ax : -ay, ul = Math.hypot(ux, uy, uz) || 1; const bx = (ay * uz - az * uy) / ul, by = (az * ux - ax * uz) / ul, bz = (ax * uy - ay * ux) / ul; const dx = ax + ux / ul * tx + bx * ty, dy = ay + uy / ul * tx + by * ty, dz = az + uz / ul * tx + bz * ty, dl = 1 / Math.hypot(dx, dy, dz)
      for (const [d, w] of [[.18, 0], [.42, 0], [1, 1], [2.1, 1]]) { const q = d * dl, sd = tap(shade, shade.f, X + dx * q, Y + dy * q, Z + dz * q), oc = Math.min(1, Math.max(0, 1 - sd / (d * .62))); if (w) far += oc; else near += oc } }
    id[o] = P.length / 3; P.push(X, Y, Z); N.push(ax, ay, az); const cav = tap(fine, fine.g, X, Y, Z); C.push(cav, Math.max(0, 1 - near / 14 * 1.15), 0, Math.max(.06, 1 - far / 14 * 1.2))
  }
  const quad = (a: number, b: number, c: number, d: number, f: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const L = (i: number, j: number) => (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (L(a, c) <= L(b, d)) f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); else f ? I.push(a, b, d, b, c, d) : I.push(a, d, b, b, d, c) }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const o = x + y * sy + z * sz, a = F[o] < 0; if (a !== F[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], a); if (a !== F[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], a); if (a !== F[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], a) }
  const g = new BufferGeometry(), n = P.length / 3; g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new Float32BufferAttribute(C, 4)); g.setIndex(n < 65536 ? new Uint16BufferAttribute(I, 1) : new Uint32BufferAttribute(I, 1)); g.computeBoundingSphere(); return g
}

/** Spheres packed inside a piece, so that nothing swims through it. */
function pack(G: Grid, want = 12) {
  const [nx, ny, nz] = G.n, out: number[][] = [], left = Float32Array.from(G.f); for (let q = 0; q < want; q++) { let best = -.28, at = -1; for (let i = 0; i < left.length; i++) if (left[i] < best) { best = left[i]; at = i } if (at < 0) break
    const x = at % nx, y = Math.floor(at / nx) % ny, z = Math.floor(at / nx / ny), X = G.o[0] + x * G.h, Y = G.o[1] + y * G.h, Z = G.o[2] + z * G.h, r = -best * 1.18; out.push([X, Y, Z, r]); const R = r * .92; for (let k = Math.max(0, z - 12); k < Math.min(nz, z + 13); k++) for (let j = Math.max(0, y - 12); j < Math.min(ny, y + 13); j++) for (let i = Math.max(0, x - 12); i < Math.min(nx, x + 13); i++) { const d = Math.hypot(i - x, j - y, k - z) * G.h; if (d < R) left[i + nx * (j + ny * k)] = 1 } }
  return out }

/** Build every piece. `res` = samples along the longest side at full detail. */
export function makeRocks(r: WebGLRenderer, res = 96): RockPiece[] {
  const mats = new Map<number, ReturnType<typeof fsMat>>(); const out: RockPiece[] = []
  for (const [id, s] of SPECS) {
    const size = s.hi.map((v, i) => v - s.lo[i]), h = Math.max(...size) / (res * (s.fine ?? 1)), n = size.map(v => Math.ceil(v / h / 8) * 8) as [number, number, number], cols = Math.ceil(Math.sqrt(n[2] * n[1] / n[0])), rows = Math.ceil(n[2] / cols), rt = new WebGLRenderTarget(cols * n[0], rows * n[1], { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false })
    let m = mats.get(s.kind); if (!m) mats.set(s.kind, m = fsMat(`${GLSL_NOISE}\n#define KIND ${s.kind}\n#define WARP ${s.kind === 4 ? '.3' : '1.'}\n#define SC ${s.kind === 7 ? '2.2' : '1.'}\n${SOLID}\nuniform vec3 uO; uniform float uH; uniform ivec4 uN; out vec4 o; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); int z=q.y/uN.y*uN.w+q.x/uN.x; ivec3 g=ivec3(q.x%uN.x,q.y%uN.y,z); if(z>=uN.z){ o=vec4(1.); return; } o=solid(uO+vec3(g)*uH); vec3 e=min(vec3(g),vec3(uN.xyz-1-g)); o.x=max(o.x,(2.-min(e.x,min(e.y,e.z)))*uH*.5); }`, { uS: { value: 0 }, uO: { value: s.lo }, uH: { value: 0 }, uN: { value: [0, 0, 0, 0] } }))
    m.uniforms.uS.value = s.seed * 1.37 + s.kind * .61; m.uniforms.uO.value = s.lo; m.uniforms.uH.value = h; m.uniforms.uN.value = [...n, cols]; blit(r, m, rt)
    const buf = new Float32Array(rt.width * rt.height * 4); r.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, buf); rt.dispose()
    const N = n[0] * n[1] * n[2], F = new Float32Array(N), C = new Float32Array(N); for (let z = 0, q = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) { let b = (((Math.floor(z / cols) * n[1] + y) * rt.width) + (z % cols) * n[0]) * 4; for (let x = 0; x < n[0]; x++, q++, b += 4) { F[q] = buf[b]; C[q] = buf[b + 2] } }
    if (id !== 'pile') whole(F, n)
    const G0: Grid = { f: F, g: C, n, o: s.lo, h }, G1 = halve(G0), G2 = halve(G1), G3 = halve(G2), lod = [mesh(G0, G0, G1), mesh(G1, G0, G1), mesh(G2, G1, G1), mesh(G3, G1, G2)], bs = lod[1].boundingSphere!
    // anchors, evenly spread over the middle level, thinned where it is shut in or faces down
    const g = lod[1], P = g.attributes.position.array, Nn = g.attributes.normal.array, A = g.attributes.aCol.array, R = rng(s.seed * 77 + s.kind), an: number[] = [], pick = [...Array(P.length / 3).keys()]; for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pick[i], pick[j]] = [pick[j], pick[i]] }
    for (const i of pick) { if (an.length >= 7 * 260) break; const o = A[i * 4 + 3], ny = Nn[i * 3 + 1]; if (o < .30 || ny < -.55 || P[i * 3 + 1] < s.lo[1] + size[1] * .12) continue; an.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], Nn[i * 3], ny, Nn[i * 3 + 2], o) }
    out.push({ id, lod, r: bs.radius, c: bs.center.clone(), anchors: new Float32Array(an), balls: pack(G2) })
  }
  mats.forEach(m => m.dispose()); return out
}
