import { BufferGeometry, DynamicDrawUsage, FrontSide, Frustum, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, NoBlending, PerspectiveCamera, Quaternion, ShaderMaterial, Sphere, Texture, Vector3 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_LIFE, LIFE } from './terrain'
import { GLSL_FIELD, SEABED, type Field } from './height'
import { GLSL_GROUND } from './ground'
import { SHADOW_VP } from '../fish/kit/material'
import { hex, PROPS, type PropDef, type Tex } from './props'
import type { Tiles } from './tiles'
import { rng } from '../core/math'

const VERT = /* glsl */ `
in vec4 aCol; in vec2 aSway; in vec4 iP, iQ, iT; uniform float uTime, uTexS; uniform vec4 uPlayer; uniform vec3 uPlayerVel;
out vec3 vWp, vN, vOb, vNo; out vec4 vCol; out float vGr; out vec2 vUv, vLg; flat out vec4 vQ; flat out float vSeed; flat out float vFl;
#ifdef DEPTH_PASS
uniform mat4 uShadowVP;
#else
${GLSL_LIFE}
#if KIND==5
uniform vec3 uCam;
${GLSL_FIELD}
${GLSL_GROUND}
#endif
#endif
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  float s=iP.w; vec3 wp=iP.xyz+rotQ(iQ,position*s); vec3 ro=iP.xyz;
  if(aSway.x>0.){ // the whole reef breathes with the passing swell
    float k=aSway.x*s, damp=exp(min(ro.y,0.)*.018); float ph=uTime*.82-dot(ro.xz,vec2(.8,.6))*.10+iT.w*1.3;
    float a=sin(ph)+.35*sin(ph*2.13+1.)+.25; vec2 d=vec2(.8,.6)*a*.62*damp+vec2(-.6,.8)*sin(ph*.61+iT.w*6.)*.22; d+=vec2(sin(uTime*1.9+wp.y*2.1+wp.x*3.7),cos(uTime*1.6+wp.y*2.6+wp.z*3.1))*.10;
    vec3 of=vec3(d.x,0.,d.y)*k; of.y-=dot(of.xz,of.xz)/(max(wp.y-ro.y,.2))*.5*min(1.,k);
    vec3 v=wp-uPlayer.xyz; float r=uPlayer.w*1.5+.25, l=length(v); float f=max(0.,1.-l/r); of+=(v/max(l,.01)*r*.55+uPlayerVel*.10)*f*f*min(k*4.,1.);
    wp+=of; }
  #ifdef DEPTH_PASS
  gl_Position=uShadowVP*vec4(wp,1.); vUv=uv; vWp=wp;
  #else
  vWp=wp; vN=rotQ(iQ,normal); vNo=normal; vOb=position*s*uTexS+iT.w*17.; vUv=uv; vQ=iQ; vSeed=iT.w; vCol=vec4(aCol.rgb*iT.rgb,aCol.a); vec2 lf=lifeAt(ro.xz); vLg=vec2(lf.x,aSway.y); vFl=lf.y; vGr=9.;
  #if KIND==5
  { vec2 u=fieldUV(wp.xz); vec4 m=textureLod(uMT,u,0.); float d=distance(wp,uCam), b=fieldH(wp.xz); vGr=wp.y-b; if(d<70.&&vGr<4.) vGr-=groundOff(wp.xz,b,textureLod(uNT,u,0.).xy,m.r,m.b*2.-1.,d,-1.).y; }
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  #endif
}`
const FRAG = /* glsl */ `
${GLSL_NOISE}
${GLSL_WATER}
uniform sampler2D uTA,uTN; uniform vec4 uM; // bump, rough, trans, fluorescence
#if KIND==5
uniform sampler2D uRA,uRB;
#endif
uniform float uLifeK;
uniform float uCut; in float vGr; in vec3 vWp, vN, vOb, vNo; in vec4 vCol; in vec2 vUv, vLg; flat in vec4 vQ; flat in float vSeed; flat in float vFl; out vec4 o;
vec3 rotQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  // coral standing between the lens and the player thins away
  if(uCut>.01){ vec3 ab=uPlayer.xyz-uCam, w=vWp-uCam; float L2=dot(ab,ab), t=dot(w,ab)/L2; if(t<.9){ float r=length(w-ab*max(t,0.)), R=uPlayer.w*1.15*smoothstep(0.,.8,t)+sqrt(L2)*.16; float cut=(1.-smoothstep(R*.75,R*1.35,r))*smoothstep(.9,.72,t)*uCut; if(cut>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; } }
  vec3 ng=normalize(vN), n=ng; vec3 alb=vCol.rgb; float ao=vCol.a, rough=uM.y, al=1., cav=1.; float dist=distance(vWp,uCam);
  #if KIND==1  // triplanar
    vec3 no=normalize(vNo), aw=pow(abs(no),vec3(4.)); aw/=aw.x+aw.y+aw.z; vec3 d=vec3(0.); float h=0.,ta=0.,tr=0.; vec3 tc=vec3(0.);
    for(int i=0;i<3;i++){ float w=i==0?aw.x:i==1?aw.y:aw.z; if(w<.04) continue; vec2 q=i==0?vOb.zy:i==1?vOb.xz:vOb.xy; vec4 a=texture(uTA,q), b=texture(uTN,q); vec2 g=(b.xy-.5)*2.; tc+=w*a.rgb*a.rgb; h+=w*a.a; ta+=w*b.w; tr+=w*b.z; d+=w*(i==0?vec3(0.,g.y,g.x):i==1?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.)); }
    n=normalize(ng+rotQ(vQ,d)*uM.x); alb*=tc*ROCKK; ao*=ta; rough*=mix(.85,1.1,tr);
    float lum0=lum(tc);
  #endif
  #if KIND==5  // reef rock: the same skin the ground wears, so boulders and bommies belong to it
    { vec3 aw=pow(abs(ng),vec3(5.)); aw/=aw.x+aw.y+aw.z; vec3 c=vec3(0.), d=vec3(0.); float h=0.,ta=0.,tr=0.,cv=0.; const float S=.385; float fine=smoothstep(7.,2.,dist);
      for(int i=0;i<3;i++){ float w=i==0?aw.x:i==1?aw.y:aw.z; if(w<.06) continue; vec2 q=i==0?vWp.zy:i==1?vWp.xz:vWp.xy; vec2 u=(q+vSeed*7.)*S; vec4 a=texture(uTA,u), b=texture(uTN,u), rr=texture(uRA,u*.52), rg=texture(uRB,u*.52); vec2 g=(b.xy-.5)*2.+rg.xy*.55; vec3 al=a.rgb*a.rgb; float f=fine*step(.45,w); if(f>0.){ vec4 a2=texture(uTA,u*4.37+.3), b2=texture(uTN,u*4.37+.3); al*=mix(1.,a2.a*a2.a*3.2+.25,f*.6); g+=(b2.xy-.5)*1.5*f; }
        c+=w*al; h+=w*a.a; ta+=w*b.w; tr+=w*b.z; cv+=w*rr.r; d+=w*(i==0?vec3(0.,g.y,g.x):i==1?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.)); }
      n=normalize(ng+d*uM.x); float cav=sat((cv+.62)*1.05), l1=lum(c); c*=mix(vec3(.34,.30,.33),vec3(1.12),smoothstep(.0,.75,cav)); c=mix(c,vec3(l1*1.5+.05)*vec3(1.05,1.,.88),smoothstep(.8,1.15,cav)*.35); c=mix(c,c*vec3(.55,.62,.72),smoothstep(-45.,-120.,vWp.y));
      if(vWp.y>-.6){ float wet=smoothstep(2.4,.3,vWp.y); c=mix(c,srgb(0x8A8274)*(.45+h),smoothstep(-.4,1.2,vWp.y)*.8); c*=mix(1.,.45,wet); tr=mix(tr,.35,wet); }
      // sand lies against the foot and in the lap of ledges
      float sandy=smoothstep(.10,-.02,vGr-(h-.45)*.16); sandy=max(sandy,smoothstep(.80,.97,n.y)*smoothstep(.55,.35,h)*smoothstep(1.6,.2,vGr)*.6); c=mix(c,vec3(.56,.48,.35)*(.75+.4*h)*mix(vec3(1.),vec3(.55,.52,.55),smoothstep(-55.,-120.,vWp.y)),sandy); n=normalize(mix(n,normalize(ng+vec3(0.,.5,0.)),sandy*.8));
      alb*=c; ao*=mix(1.,ta,.85)*mix(.36,1.,smoothstep(-.05,.62,cav))*mix(.55,1.,smoothstep(-.02,.40,vGr)); rough=mix(tr,.95,sandy); }
  #endif
  #if KIND==2  // sea fan net
    vec4 t=texture(uTA,vUv); float tw=max(fwidth(t.r),.05); al=smoothstep(.30-tw,.42+tw*.3,t.r+.10*smoothstep(.0,.6,fwidth(vUv.y)*60.)); if(al<.12) discard; alb*=.55+.75*t.r;
  #endif
  #if KIND==3  // kelp blade
    float x=vUv.x*2.-1.; float rib=exp(-x*x*60.); float wr=vnoise(vec2(vUv.y*9.+vSeed*50.,x*3.+vSeed*9.)), wr2=vnoise(vec2(vUv.y*40.,x*2.)); alb*=.72+.45*wr+.25*rib; alb=mix(alb,alb*vec3(1.35,.9,.5),smoothstep(.65,.9,wr)*.5); vec2 sl=vec2((wr2-.5)*.7,(wr-.5)*.6); n=perturb(ng,vWp,vUv,sl);
  #endif
  #if KIND==4  // painted timber
    vec4 a=texture(uTA,vUv), b=texture(uTN,vUv); alb*=a.rgb*a.rgb*2.; n=perturb(ng,vWp,vUv,(b.xy-.5)*2.*uM.x); ao*=b.w;
  #endif
  vec3 V=normalize(uCam-vWp); if(dot(n,V)<0.&&dot(ng,V)>0.) n=normalize(n+V*(-dot(n,V)+.02));
  // a reef that has lost its algae is bone white; colour returns with the bloom
  float l0=lum(alb); vec3 dead=vec3(.62,.64,.62)*(.35+.65*sat(l0*3.2)); alb=mix(dead,alb,mix(1.,vLg.x,uLifeK));
  float shore=smoothstep(-.3,.4,vWp.y); 
  Surf s; s.albedo=sat(alb); s.n=n; s.rough=clamp(rough,.15,1.); s.metal=0.; s.ao=ao; s.trans=uM.z; s.irid=0.; s.sheen=.1; 
  float blue=.25+.75*exp(vWp.y*.012);
  s.emis=alb*uM.w*downwell(vWp.y).b*(uAmbE.b*2.6)*mix(1.,vLg.x,uLifeK) + alb*vLg.y*(.55+uNight*1.2) + vec3(.35,.95,.85)*vFl*.55*uLifeK*(.3+alb);
  vec3 col=shade(s,vWp,ng,ign(gl_FragCoord.xy)); col=applyWater(col,vWp); o=vec4(col,al);
}`
const DFRAG = /* glsl */ `uniform sampler2D uTA; in vec2 vUv; in vec3 vWp; out vec4 o; void main(){
  #if KIND==2
  if(texture(uTA,vUv).r<.3) discard;
  #endif
  o=vec4(1.); }`

export function propMaterials(d: { tex: Tex; ts: number; bump: number; rough: number; trans: number; fluor?: number; life?: number }, t: Tiles, f?: Field) {
  const tx: Record<Tex, [Texture | null, Texture | null, number]> = { polyp: [t.polyp.a, t.polyp.n, 1], maze: [t.maze.a, t.maze.n, 1], rock: [t.rock.a, t.rock.n, 1], reef: [t.rock.a, t.rock.n, f ? 5 : 1], sponge: [t.sponge.a, t.sponge.n, 1], net: [t.net, null, 2], plain: [null, null, 0], fan0: [t.fans[0], null, 2], fan1: [t.fans[1], null, 2], blade: [null, null, 3], wood: [t.wood.a, t.wood.n, 4] }
  const [a, n, k] = tx[d.tex], ground: Record<string, { value: unknown }> = f && k === 5 ? { uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uRB: { value: f.rel.b } } : {}, own = { ...ground, uTA: { value: a }, uTN: { value: n }, uTexS: { value: d.ts }, uM: { value: [d.bump, d.rough, d.trans, d.fluor ?? 0] }, uLifeK: { value: d.life ?? 1 } }
  const defines = { KIND: k, ROCKK: d.tex === 'rock' ? (d.fluor ? '5.0' : '1.6') : '1.35' } as Record<string, unknown>
  const color = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...W, ...LIFE, ...own }, defines, side: FrontSide, alphaToCoverage: k === 2, blending: NoBlending })
  const depth = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: DFRAG, uniforms: { uTime: W.uTime, uPlayer: W.uPlayer, uPlayerVel: W.uPlayerVel, ...own, uShadowVP: SHADOW_VP }, defines: { ...defines, DEPTH_PASS: '' }, side: FrontSide, colorWrite: false, blending: NoBlending })
  return { color, depth }
}

class Pool {
  mesh: Mesh; g: InstancedBufferGeometry; n = 0; cap: number; p!: Float32Array; q!: Float32Array; t!: Float32Array; tris: number
  constructor(geo: BufferGeometry, color: ShaderMaterial, depth: ShaderMaterial, cap = 64) {
    const g = this.g = new InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); this.cap = cap; this.alloc()
    this.mesh = new Mesh(g, color); this.mesh.frustumCulled = false; this.mesh.userData.depth = depth; this.mesh.visible = false; this.tris = geo.index!.count / 3
  }
  private alloc() { for (const [k, f] of [['iP', 'p'], ['iQ', 'q'], ['iT', 't']] as const) { const old = this[f], a = new Float32Array(this.cap * 4); if (old) a.set(old); this[f] = a; const at = new InstancedBufferAttribute(a, 4); at.setUsage(DynamicDrawUsage); this.g.setAttribute(k, at) } }
  push(i: Item, s: number) { if (this.n >= this.cap) { this.cap *= 2; this.g.dispose(); this.alloc() } const o = this.n++ * 4, { p, q, t } = this; p[o] = i.x; p[o + 1] = i.y; p[o + 2] = i.z; p[o + 3] = s; q[o] = i.q.x; q[o + 1] = i.q.y; q[o + 2] = i.q.z; q[o + 3] = i.q.w; t[o] = i.c[0]; t[o + 1] = i.c[1]; t[o + 2] = i.c[2]; t[o + 3] = i.seed }
  flush() { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const k of ['iP', 'iQ', 'iT']) { const a = this.g.getAttribute(k) as InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true } }
}
export interface Item { v: number; x: number; y: number; z: number; s: number; q: Quaternion; c: [number, number, number]; seed: number; cx: number; cy: number; cz: number; r: number }
const CELL = 32, _v = new Vector3(), _m = new Matrix4()

/** Everything rooted to the bottom: placed once, then culled and level-of-detailed every frame. */
export class Scatter {
  group = new Group(); private kinds = new Map<string, { base: number; n: number }>(); private vars: { lod: Pool[]; def: PropDef; bs: Sphere; src: BufferGeometry }[] = []; private cells = new Map<number, Item[]>(); casters: Mesh[] = []; count = 0; drawn = 0; tris = 0
  private fr = new Frustum(); private sp = new Sphere()
  constructor(tiles: Tiles, private lodBias = 1, field: Field | undefined = SEABED.field) {
    for (const d of PROPS) {
      this.kinds.set(d.id, { base: this.vars.length, n: d.make.length }); const m = propMaterials(d, tiles, field)
      for (const f of d.make) { const geos = [1, .5, .15].map(q => f(q).build()); const lod = geos.map(g => { const p = new Pool(g, m.color, m.depth); this.group.add(p.mesh); if (d.cast) this.casters.push(p.mesh); return p }); this.vars.push({ lod, def: d, bs: geos[0].boundingSphere!, src: geos[0] }) }
    }
  }
  source(id: string, variant = 0) { const k = this.kinds.get(id)!; return this.vars[k.base + variant % k.n].src }
  variants(id: string) { return this.kinds.get(id)!.n }
  add(id: string, variant: number, pos: Vector3, s: number, q: Quaternion, seed = Math.random(), col = -1, jitter = .18) {
    const k = this.kinds.get(id)!, v = k.base + variant % k.n, V = this.vars[v], r = rng((seed * 1e6) | 0), h = hex(V.def.col[(col < 0 ? Math.floor(seed * 997) : col) % V.def.col.length]), l = 1 + (r() - .5) * jitter * 2
    _v.copy(V.bs.center).multiplyScalar(s).applyQuaternion(q).add(pos)
    const it: Item = { v, x: pos.x, y: pos.y, z: pos.z, s, q: q.clone(), c: [h[0] * l * (1 + (r() - .5) * jitter), h[1] * l, h[2] * l * (1 + (r() - .5) * jitter)], seed, cx: _v.x, cy: _v.y, cz: _v.z, r: V.bs.radius * s }
    const key = (Math.floor(it.cx / CELL) + 64) * 256 + Math.floor(it.cz / CELL) + 64; (this.cells.get(key) ?? this.cells.set(key, []).get(key)!).push(it); this.count++; return it
  }
  /** Called every frame with the camera, for large pieces that choose their own detail. */
  watch: ((cam: PerspectiveCamera) => void)[] = []
  update(cam: PerspectiveCamera, far = 150) {
    SEABED.view = cam; for (const w of this.watch) w(cam)
    for (const v of this.vars) for (const l of v.lod) l.n = 0
    this.fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, y, z } = cam.position, zoom = 1 / Math.tan(cam.fov * Math.PI / 360) / 1.73, b = zoom * this.lodBias
    const R = Math.ceil(far / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const c = this.cells.get((ci + i + 64) * 256 + cj + j + 64); if (!c) continue; const mx = (ci + i + .5) * CELL, mz = (cj + j + .5) * CELL; if (Math.hypot(mx - x, mz - z) > far + CELL) continue
      this.sp.center.set(mx, y, mz); this.sp.radius = CELL * .72 + 6; const f2 = this.fr.planes; let out = false; for (let p = 0; p < 4; p++) if (Math.abs(f2[p].normal.y) < .5 && f2[p].distanceToPoint(this.sp.center) < -this.sp.radius - Math.abs(f2[p].normal.y) * 60) { out = true; break } if (out) continue
      for (const it of c) {
        const d = Math.max(Math.hypot(it.cx - x, it.cy - y, it.cz - z) - it.r * .5, .1); if (d > far) continue; const k = it.r / d * b; if (k < .0042) continue
        this.sp.center.set(it.cx, it.cy, it.cz); this.sp.radius = it.r + Math.min(4, it.r + 1.5); if (!this.fr.intersectsSphere(this.sp)) continue
        const V = this.vars[it.v]; const kk = k * (V.def.far ?? 1); V.lod[kk > .075 ? 0 : kk > .022 ? 1 : 2].push(it, it.s * (k < .0058 ? (k - .0042) / .0016 : 1))
      }
    }
    this.drawn = 0; this.tris = 0; for (const v of this.vars) for (const l of v.lod) { l.flush(); this.drawn += l.n; this.tris += l.n * l.tris }
  }
  stats() { return this.vars.map((v, i) => `${v.def.id}${i} ${v.lod.map(l => l.tris).join('/')}`).join('  ') }
}
