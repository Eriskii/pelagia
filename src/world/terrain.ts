import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, FrontSide, Frustum, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, NoBlending, PerspectiveCamera, ShaderMaterial, Uint16BufferAttribute, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_FIELD, HALF, SEABED, WORLD, type Field } from './height'
import { GLSL_GROUND } from './ground'
import type { Tiles } from './tiles'
import { GLSL_SKIN, type Skins } from './skin'
import { SHADOW_VP } from '../fish/kit/material'

/** Colour of living reef: sites are bleached until their wave of colour has passed. Shared by terrain and corals. */
export const LIFE = { uSites: { value: [...Array(14)].map(() => new Vector4(0, 0, 0, 0)) } }
export const GLSL_LIFE = /* glsl */ `
uniform vec4 uSites[14]; // x, z, radius, how far colour has spread (metres)
vec2 lifeAt(vec2 p){ float l=1., f=0.; for(int i=0;i<14;i++){ vec4 s=uSites[i]; if(s.z<=0.) continue; float d=length(p-s.xy); if(d<s.z*1.15){ float dead=(1.-smoothstep(s.z*.8,s.z*1.1,d))*smoothstep(-2.5,1.5,d-s.w); l=min(l,1.-dead); f=max(f,exp(-pow((d-s.w)*.5,2.))*step(.01,s.w)*step(s.w,s.z*1.3)); } } return vec2(l,f); }
`

/* The ground is a quadtree of small patches: about the same number of triangles per degree of view, wherever you look.
   Vertices slide onto their parent's grid as they near the end of a level's range, so levels meet without cracks or pops. */
const Q = 16, LEAF = .75, DEPTH = 11   // quads per patch side; a level-0 node is .75 m and holds 2×2 patches of 2.3 cm quads
export function makeTerrain(f: Field, t: Tiles, k: Skins, detail = .82) {
  const pos: number[] = [], idx: number[] = []
  for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pos.push(i, 0, j)
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; (i + j) & 1 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b) }
  const CAP = 5000, inst = new Float32Array(CAP * 4), geo = new InstancedBufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(new Uint16BufferAttribute(idx, 1))
  const at = new InstancedBufferAttribute(inst, 4); at.setUsage(DynamicDrawUsage); geo.setAttribute('iN', at); geo.instanceCount = 0
  const uH = { value: 0 }, shared = { ...W, ...LIFE, uH, uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uRB: { value: f.rel.b }, uRC: { value: f.rel.c }, uSandA: { value: t.sand.a }, uSandN: { value: t.sand.n }, uGA: { value: k.a }, uGN: { value: k.n }, uRubA: { value: k.rubble.a }, uRubN: { value: k.rubble.n } }
  const vert = /* glsl */ `
    in vec4 iN; uniform vec3 uCam; uniform float uH; out vec3 vW; out vec3 vB;
    ${GLSL_FIELD}
    ${GLSL_GROUND}
    void main(){
      vec2 g=position.xz, q=iN.xy+g*iN.z; float d=length(vec3(q-uCam.xz,uH)), k=clamp((d/iN.w-.72)/.24,0.,1.); q-=mod(g,2.)*iN.z*k; d=length(vec3(q-uCam.xz,uH));
      float b=fieldH(q); vec4 m=textureLod(uMT,fieldUV(q),0.); vec2 gr=textureLod(uNT,fieldUV(q),0.).xy;
      vB=vec3(q.x,b,q.y); vW=vB+groundOff(q,b,gr,m.r,m.b*2.-1.,d,-1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    }`
  const frag = /* glsl */ `
    ${GLSL_NOISE}
    ${GLSL_WATER}
    ${GLSL_FIELD}
    ${GLSL_GROUND}
    ${GLSL_LIFE}
    ${GLSL_SKIN}
    uniform sampler2D uRB,uRC,uSandA,uSandN,uRubA,uRubN; in vec3 vW, vB; out vec4 o;
    vec3 sq(vec3 c){ return c*c; }
    void main(){
      vec3 p=vW; vec2 q=vB.xz; float b=vB.y, dist=distance(p,uCam); vec2 uv=fieldUV(q); vec4 nt=texture(uNT,uv), mt=texture(uMT,uv); vec2 g0=nt.xy; float sl=length(g0), m=mt.r, pl=mt.b*2.-1., k=gkind(q), fw=max(length(dFdx(p)),length(dFdy(p)));
      vec3 V=normalize(uCam-p);
      // ---- the same relief the vertices follow, now per pixel, with its slopes
      vec2 q1=gwarp(q)*G1, q2=GM*q*G2+.37; vec4 a1=texture(uRA,q1), a2=texture(uRA,q2), b1=texture(uRB,q1), b2=texture(uRB,q2);
      float tw=gflat(sl), r0=mix(a1.r,a1.a,k)+.85*mix(a2.a,a2.r,k)+.42, rk=r0*tw-gsink(m), sd=gfill(m,sl);
      vec2 gr=tw*(mix(b1.xy,b1.zw,k)+.3269*(mix(b2.zw,b2.xy,k)*GM)), gs=vec2(0.);
      if(m>.04&&m<.62){ float e=1.4/${WORLD.toFixed(1)}; vec2 dm=vec2(texture(uMT,uv+vec2(e,0.)).r-texture(uMT,uv-vec2(e,0.)).r,texture(uMT,uv+vec2(0.,e)).r-texture(uMT,uv-vec2(0.,e)).r)/2.8; float t=clamp((m-.1)/.45,0.,1.); gr+=dm*6.*t*(1.-t)/.45*1.6; }
      float ex=gsandy(q,b,m,pl), rip=.45, dune=.45;
      if(ex>.01){ vec4 d1=texture(uRA,GM*q*G4+.11); vec2 dg=texture(uRC,GM*q*G4+.11).zw; dune=d1.g; sd+=ex*(dune-.45)*.15; gs+=ex*.15/6.5*(dg*GM);
        if(dist<70.){ vec2 q3=gwarp(q)*G3; float f=exp(-fw*fw*160.); rip=mix(.45,texture(uRA,q3).g,f); vec2 rg=texture(uRC,q3).zw*f; sd+=ex*(rip-.45)*.034; gs+=ex*.034*rg; } }
      float qs=gquiet(q,b,m); if(qs>.01&&dist<60.){ vec2 u=gwarp(q)*.187+.21; float lq=max(4.,log2(fw*191.)); float z=textureLod(uRA,u,lq).r; sd+=qs*(z+.30)*.085; gs+=qs*.085*.187*15.*textureLod(uRB,u,lq).xy; }
      float e=sd-rk, moat=exp(-e*e*90.); sd-=.06*moat; gs+=.06*180.*e*moat*(gs-gr);
      // ---- cliffs: beds that jut and break
      float cs=smoothstep(.75,1.5,sl)*smoothstep(.2,.6,m), cl=0.; vec3 cg=vec3(0.);
      if(cs>.01){ vec2 n=-g0/sl; float w=smoothstep(.35,.65,n.x*n.x), kb=gbeds(q,b);
        for(int i=0;i<2;i++){ float W=i==0?1.-w:w; if(W<.03) continue; vec2 u=vec2(i==0?q.x:q.y+7.,b)*GC; vec4 c4=texture(uRA,u); cl+=W*mix(c4.b,c4.r*1.1+.30,kb); vec2 g=mix(texture(uRC,u).xy,texture(uRB,u).xy*.917,kb); cg+=W*(i==0?vec3(g.x,g.y,0.):vec3(0.,g.y,g.x)); } }
      // ---- fine surface detail
      vec4 sa=texture(uSandA,q*.53), sn=texture(uSandN,q*.53); 
      vec3 Nr=normalize(vec3(-g0.x-gr.x,1.,-g0.y-gr.y)); if(cs>.01){ Nr=normalize(Nr-cs*cg*(.35+.65*(1.-Nr.y))); }
      vec3 dpx=dFdx(p), dpy=dFdy(p); float edge=(rk-sd)*(1.+cs*4.)+cs*.5; float w0=max(.018,fw*.7);
      vec3 alb=vec3(0.), n=vec3(0.,1.,0.); float rough=.9, ao=1., stone=0.; vec2 life=lifeAt(p.xz);
      float cav=sat((r0+.62)*1.05); cav=mix(cav,sat(.55+cl*.75),cs); // how deep in a crack we are
      vec3 rc=vec3(0.); vec3 rn=Nr; float rh=.5, rr=.9, rao=1.;
      if(edge>-.09-w0){
        vec2 z=vec2(texture(uRA,q*.0137+vec2(.1,b*.004)).r+.62,texture(uRA,GM*q*.031+vec2(b*.011,.6)).b*.5+.5); Skin k0=rockSkin(p,Nr,cav,mt.g,smoothstep(.05,.45,-pl),sat(z),dist,dpx,dpy);
        rc=k0.c; rh=k0.h; rr=k0.r; rao=k0.ao; rn=normalize(Nr+k0.dn*.95); stone=smoothstep(-w0,w0,edge+(rh-.5)*.10-(sa.a-.5)*.03);
      }
      vec3 Ns=normalize(vec3(-g0.x-gs.x,1.,-g0.y-gs.y));
      if(stone<.995){ // ---- sand, its shells, and drifts of broken coral
        vec4 sb=texture(uSandA,GM*q*.071+.3); float big=texture(uRA,q*.0113).b; vec3 c=sq(sa.rgb)*mix(.56,.84,sb.a); c=mix(c,c*vec3(1.06,.96,.84),sat(big+.4)*.6);
        c*=mix(1.,.80+.40*rip,ex); c=mix(c,c*vec3(.74,.70,.66),ex*smoothstep(.22,.0,rip)*.55);                   // dark grains gather in the troughs
        vec3 N=normalize(Ns+vec3((sn.x-.5)*1.5,0.,(sn.y-.5)*1.5)); float r=sn.z, a=mix(1.,sn.w,.8)*mix(1.,.72+.42*rip,ex*.8);
        float ru=smoothstep(.55,.05,-edge)*smoothstep(-.45,.35,big+.25)*.85+smoothstep(.18,.55,texture(uRA,q*.0171+.4).r+.62+mt.r*.5)*smoothstep(.02,.2,m+mt.g*.3)*.7; ru*=smoothstep(-90.,-60.,b)*(1.-smoothstep(-1.,.5,b));
        if(ru>.02){ vec2 u=GM*q*.60; vec4 R=texture(uRubA,u), T=texture(uRubN,u); float k2=smoothstep(-.02,.03,R.a-.98+ru*.80); vec3 rb=sq(R.rgb); c=mix(c*(1.-.45*smoothstep(-.14,.0,R.a-.98+ru*.80)),rb*(.72+.4*sat((R.a-.98+ru*.80)*2.2)),k2); N=normalize(mix(N,normalize(Ns*.35+vec3(T.x*2.-1.,sqrt(max(.02,1.-dot(T.xy*2.-1.,T.xy*2.-1.))),T.y*2.-1.)),k2)); a=mix(a,T.w,k2); }
        c*=mix(vec3(1.),vec3(.50,.47,.50),smoothstep(-55.,-120.,p.y));
        if(p.y>-.4){ float wet=smoothstep(1.7,.1,p.y+sa.a*.5); c*=mix(1.,.55,wet); r=mix(r,.25,wet*.6); }
        a*=1.-.45*smoothstep(.10,.0,-edge)*(1.-stone);
        alb=c; n=N; rough=r; ao=a;
      }
      if(stone>.005){ // ---- rock: bare on the edges, crusted on the crowns, dark in the cracks
        float l0=lum(rc); vec3 c=rc*mix(mix(vec3(.46,.42,.44),vec3(.62,.58,.60),cs),vec3(1.10),smoothstep(.0,.65,cav)); c=mix(c,vec3(l0*1.35+.03)*vec3(1.05,1.,.88),smoothstep(.85,1.15,cav)*.22);
        vec3 dead=vec3(l0)*vec3(1.85,1.9,1.85)+.10; c=mix(dead*mix(.35,1.,smoothstep(0.,.7,cav)),c,mix(1.,life.x,mt.g)); 
        float dust=smoothstep(.72,.95,rn.y)*smoothstep(.28,.0,edge)*(1.-cs); c=mix(c,vec3(.52,.45,.33)*(.7+.5*sa.a),dust*.55);      // sand dusted over the lowest stones
        if(p.y>-.6){ float wet=smoothstep(2.4,.3,p.y); c=mix(c,srgb(0x8A8274)*(.45+rh),smoothstep(-.4,1.2,p.y)*.8); c*=mix(1.,.45,wet); rr=mix(rr,.35,wet); }
        float a=mix(1.,rao,.85)*mix(mix(.38,.55,cs),1.,smoothstep(-.05,.62,cav));
        alb=mix(alb,c,stone); n=normalize(mix(n,rn,stone)); rough=mix(rough,rr,stone); ao=mix(ao,a,stone);
      }
      ao*=mix(1.,.55+.45*nt.z,cs);
      Surf s; s.albedo=alb; s.n=n; s.rough=clamp(rough,.2,1.); s.metal=0.; s.ao=ao*nt.z; s.trans=0.; s.irid=0.; s.sheen=0.; s.emis=vec3(.25,.9,.8)*life.y*.35*mt.g;
      // twilight: faint living sparks scattered across the deep floor
      float deepk=smoothstep(-85.,-125.,p.y); if(deepk>0.){ vec3 wo=worley(p.xz*1.3,1.); float on=step(.80,wo.z); s.emis+=deepk*on*smoothstep(.17,.0,wo.x)*mix(vec3(.05,.55,.9),vec3(.1,.9,.5),fract(wo.z*41.))*(.35+.3*sin(uTime*1.3+wo.z*60.)); }
      vec3 col=shade(s,p,normalize(vec3(-g0.x,1.,-g0.y)),ign(gl_FragCoord.xy)); o=vec4(applyWater(col,p),1.);
    }`
  const mat = new ShaderMaterial({ glslVersion: GLSL3, uniforms: shared, vertexShader: vert, fragmentShader: frag, side: FrontSide, blending: NoBlending }), mesh = new Mesh(geo, mat), group = new Group(); mesh.frustumCulled = false; mesh.renderOrder = 10; group.add(mesh)

  // lowest and highest ground under every square, from 3 m up, for culling
  const lo: Float32Array[] = [], hi: Float32Array[] = []; { const n = WORLD / 3, k = f.res / n, a = new Float32Array(n * n), b = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let l = 1e9, h = -1e9; for (let y = -1; y <= k; y++) { const yy = Math.min(f.res - 1, Math.max(0, j * k + y)) * f.res; for (let x = -1; x <= k; x++) { const v = f.h0[yy + Math.min(f.res - 1, Math.max(0, i * k + x))]; if (v < l) l = v; if (v > h) h = v } } a[j * n + i] = l - 1.4; b[j * n + i] = h + 1 } lo.push(a); hi.push(b)
    for (let m = n / 2; m >= 1; m /= 2) { const pl = lo[lo.length - 1], ph = hi[hi.length - 1], a = new Float32Array(m * m), b = new Float32Array(m * m), w = m * 2; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const o = j * 2 * w + i * 2; a[j * m + i] = Math.min(pl[o], pl[o + 1], pl[o + w], pl[o + w + 1]); b[j * m + i] = Math.max(ph[o], ph[o + 1], ph[o + w], ph[o + w + 1]) } lo.push(a); hi.push(b) } }
  const range = [...Array(DEPTH + 1)].map((_, l) => LEAF * 2 ** l * 7.4 * detail), fr = new Frustum(), mx = new Matrix4(), P = new Float32Array(24); let n = 0, cx = 0, cz = 0, h2 = 0, cull = false
  const out = (x: number, z: number, s: number, l: number) => { // is this square entirely outside the view?
    if (!cull) return false; const m = Math.max(0, l - 2), w = WORLD / (3 * 2 ** m), i = Math.min(w - 1, Math.max(0, Math.floor((x + HALF) / (3 * 2 ** m)))), j = Math.min(w - 1, Math.max(0, Math.floor((z + HALF) / (3 * 2 ** m)))), y0 = lo[m][j * w + i], y1 = hi[m][j * w + i]
    for (let k = 0; k < 20; k += 4) { const a = P[k], b = P[k + 1], c = P[k + 2]; if (a * (a > 0 ? x + s + 1 : x - 1) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z + s + 1 : z - 1) + P[k + 3] < 0) return true } return false }
  const put = (x: number, z: number, l: number) => { if (n >= CAP) return; const o = n++ * 4; inst[o] = x; inst[o + 1] = z; inst[o + 2] = LEAF * 2 ** l / (Q * 2); inst[o + 3] = range[l] }
  /** Nearest point of the square within the range of level l? */
  const near = (x: number, z: number, s: number, l: number) => { const dx = Math.max(x - cx, cx - x - s, 0), dz = Math.max(z - cz, cz - z - s, 0), R = range[l]; return dx * dx + dz * dz + h2 < R * R }
  const walk = (x: number, z: number, l: number): boolean => {
    const s = LEAF * 2 ** l; if (!near(x, z, s, l)) return false; if (out(x, z, s, l)) return true; const h = s / 2, split = l > 0 && near(x, z, s, l - 1)
    for (let i = 0; i < 4; i++) { const qx = x + (i & 1) * h, qz = z + (i >> 1) * h; if (split && walk(qx, qz, l - 1)) continue; if (!split && l > 2 && out(qx, qz, h, l - 1)) continue; put(qx, qz, l) } return true }
  const stats = { patches: 0, tris: 0 }
  /** Draws only what the camera sees; without one given, the camera the scatter was last updated with. */
  const update = (p: Vector3, cam: PerspectiveCamera | undefined = SEABED.view) => {
    // height above the closest ground, felt out in a small ring so it changes smoothly
    let d = 1e9; for (let i = 0; i < 17; i++) { const r = i ? i < 9 ? 3 : 8 : 0, a = i * .7854, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = p.y - f.at(x, z); d = Math.min(d, y > 0 ? Math.hypot(r, y) : r) }
    cx = p.x; cz = p.z; uH.value = Math.max(0, d - 1); h2 = uH.value * uH.value; n = 0; cull = !!cam
    if (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(mx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); fr.planes.forEach((q, i) => { P[i * 4] = q.normal.x; P[i * 4 + 1] = q.normal.y; P[i * 4 + 2] = q.normal.z; P[i * 4 + 3] = q.constant }) }
    if (!walk(-HALF, -HALF, DEPTH)) for (let i = 0; i < 4; i++) put(-HALF + (i & 1) * HALF, -HALF + (i >> 1) * HALF, DEPTH)
    at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; geo.instanceCount = n; stats.patches = n; stats.tris = n * Q * Q * 2
  }
  return { group, update, stats }
}

/** The ground as the sun sees it: a plain grid around the shadow map, a hair below the real surface so it never shades itself. */
export function groundShade(f: Field, near: boolean) {
  const G = near ? 176 : 144, pos = new Float32Array((G + 1) * (G + 1) * 3), idx = new Uint16Array(G * G * 6); for (let j = 0, k = 0; j <= G; j++) for (let i = 0; i <= G; i++) { pos[k++] = i - G / 2; pos[k++] = 0; pos[k++] = j - G / 2 } for (let j = 0, k = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(new Uint16BufferAttribute(idx, 1)); const at = { value: new Vector3() }
  const m = new Mesh(geo, new ShaderMaterial({ glslVersion: GLSL3, side: FrontSide, colorWrite: false, blending: NoBlending, uniforms: { uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uAt: at, uShadowVP: SHADOW_VP }, fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }', vertexShader: `uniform vec3 uAt; uniform mat4 uShadowVP; ${GLSL_FIELD} ${GLSL_GROUND}
    void main(){ vec2 q=uAt.xy+position.xz*uAt.z; float b=fieldH(q); vec3 p=vec3(q.x,b,q.y); ${near ? 'vec4 m=textureLod(uMT,fieldUV(q),0.); vec2 g=textureLod(uNT,fieldUV(q),0.).xy; p+=groundOff(q,b,g,m.r,m.b*2.-1.,uAt.z*30.,-1.); p.y-=.05+.5*uAt.z*min(length(g),2.);' : 'p.y-=.3+.35*length(textureLod(uNT,fieldUV(q),0.).xy);'} gl_Position=uShadowVP*vec4(p,1.); }` })); m.frustumCulled = false
  return { mesh: m, aim(c: Vector3, half: number) { const s = half * 3 / G; at.value.set(Math.round(c.x / s) * s, Math.round(c.z / s) * s, s) } }
}
