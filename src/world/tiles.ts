import { WebGLRenderer, WebGLRenderTarget, UnsignedByteType, HalfFloatType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, NearestFilter, Texture, CanvasTexture } from 'three'
import { bakeCoral } from './coraltex'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsMat } from '../core/fsquad'
import { rng } from '../core/math'
import { PER } from './ground'

export interface Tile { a: Texture; n: Texture }
/** albedo.rgb + height, normal.xy + rough + ao — seamless. `body` writes c (vec3), h, r. */
function tile(r: WebGLRenderer, res: number, body: string, bump: number, lab: Texture | null = null): Tile {
  const w = new WebGLRenderTarget(res, res, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false })
  const o = new WebGLRenderTarget(res, res, { count: 2, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 8 })
  blit(r, fsMat(`${GLSL_NOISE}${PER} in vec2 vUv; uniform sampler2D uLab; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ vec2 u=vUv; vec3 c=vec3(.5); float h=0.,r=.8; ${body} o0=vec4(sqrt(sat(c)),h); o1=vec4(r,0.,0.,1.); }`, { uLab: { value: lab } }), w)
  blit(r, fsMat(`in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D A,B; uniform float k; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
    #define H(X,Y) texelFetch(A,(p+ivec2(X,Y)+s*8)%s,0).a
    float h=H(0,0); vec2 g=vec2(H(-1,0)-H(1,0),H(0,-1)-H(0,1))*k; float l=0.; for(int r=2;r<=16;r*=2){ l+=(H(r,0)+H(-r,0)+H(0,r)+H(0,-r))*.25-h; } 
    o0=vec4(texelFetch(A,p,0).rgb,clamp(h*.5+.5,0.,1.)); o1=vec4(clamp(g*.5+.5,0.,1.),texelFetch(B,p,0).r,clamp(1.-max(l,0.)*1.6,0.,1.)); }`, { A: { value: w.textures[0] }, B: { value: w.textures[1] }, k: { value: bump * res / 512 } }), o)
  w.dispose(); return { a: o.textures[0], n: o.textures[1] }
}

/** Turing-pattern labyrinth for brain corals (Gray–Scott, tiny grid, run once at load). */
function labyrinth(r: WebGLRenderer, res = 256, steps = 2400) {
  const o = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false } as const
  let a = new WebGLRenderTarget(res, res, o), b = new WebGLRenderTarget(res, res, o)
  blit(r, fsMat(`${GLSL_NOISE} in vec2 vUv; out vec4 o; void main(){ float s=step(.58,hash12(floor(vUv*32.))); o=vec4(1.-.5*s,.35*s+.02*hash12(gl_FragCoord.xy),0.,1.); }`, {}), a)
  const st = fsMat(`out vec4 o; in vec2 vUv; uniform sampler2D A; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
    #define T(X,Y) texelFetch(A,(p+ivec2(X,Y)+s)%s,0).xy
    vec2 c=T(0,0); vec2 l=(T(1,0)+T(-1,0)+T(0,1)+T(0,-1))*.2+(T(1,1)+T(-1,1)+T(1,-1)+T(-1,-1))*.05-c; float q=c.x*c.y*c.y; o=vec4(c+vec2(1.*l.x-q+.029*(1.-c.x), .5*l.y+q-(.057+.029)*c.y),0.,1.); }`, { A: { value: null } })
  for (let i = 0; i < steps; i++) { st.uniforms.A.value = a.texture; blit(r, st, b); [a, b] = [b, a] }
  b.dispose(); return a
}

/** Sea-fan lattice drawn by space colonisation: veins chase scattered points. */
function seaFan(seed: number, res = 1024) {
  const R = rng(seed), c = document.createElement('canvas'); c.width = c.height = res; const x = c.getContext('2d')!
  type N = { x: number; y: number; p: number; k: number }
  const nodes: N[] = [{ x: .5, y: 0, p: -1, k: 0 }], pts: [number, number][] = []
  while (pts.length < 9000) { const a = R() * 2 - 1, y = R(); const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y - .52) / .48, 2.4)), .5) * .5 * (1 + .12 * Math.sin(y * 17 + seed) + .1 * Math.sin(a * 9)); const px = .5 + a * e; if (px > .02 && px < .98) pts.push([px, y * .97 + .02]) }
  const step = .0068, kill = .0085, cell = .05, grid = new Map<number, number[]>(), key = (a: number, b: number) => Math.floor(a / cell) * 100 + Math.floor(b / cell); const put = (i: number) => { const k = key(nodes[i].x, nodes[i].y); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i) }; put(0)
  for (let y = 0; y < .06; y += step) { nodes.push({ x: .5, y, p: nodes.length - 1, k: 0 }); put(nodes.length - 1) }
  let live = pts
  for (let it = 0; it < 260 && live.length; it++) {
    const pull = new Map<number, [number, number]>(), next: [number, number][] = []
    for (const q of live) { let best = -1, bd = .32 * .32; const rad = it < 40 ? 7 : 3; for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) for (const i of grid.get(key(q[0] + a * cell, q[1] + b * cell)) ?? []) { const d = (nodes[i].x - q[0]) ** 2 + (nodes[i].y - q[1]) ** 2; if (d < bd) { bd = d; best = i } }
      if (best >= 0) { if (bd < kill * kill) continue; const l = Math.sqrt(bd), v = pull.get(best) ?? [0, 0]; v[0] += (q[0] - nodes[best].x) / l; v[1] += (q[1] - nodes[best].y) / l; pull.set(best, v) } next.push(q) }
    live = next
    for (const [i, v] of pull) { const l = Math.hypot(v[0], v[1]) || 1; nodes.push({ x: nodes[i].x + v[0] / l * step + (R() - .5) * .002, y: nodes[i].y + v[1] / l * step + (R() - .5) * .002, p: i, k: 0 }); put(nodes.length - 1) }
  }
  for (let i = nodes.length - 1; i > 0; i--) { nodes[i].k = Math.max(nodes[i].k, 1); if (nodes[i].p >= 0) nodes[nodes[i].p].k += nodes[i].k }
  // sea fans are nets: neighbouring veins fuse
  const links: [N, N][] = []; for (let i = 0; i < nodes.length; i += 2) { const a = nodes[i]; let best = -1, bd = 1; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of grid.get(key(a.x + u * cell, a.y + v * cell)) ?? []) { const b = nodes[j]; if (Math.abs(i - j) < 14 || b.p === i || a.p === j || a.p === b.p) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < bd && d > .006) { bd = d; best = j } } if (best >= 0 && bd < .022) links.push([a, nodes[best]]) }
  x.fillStyle = '#000'; x.fillRect(0, 0, res, res); x.lineCap = 'round'
  x.strokeStyle = '#ccc'; x.lineWidth = .0021 * res; for (const [a, b] of links) { x.beginPath(); x.moveTo(a.x * res, (1 - a.y) * res); x.lineTo(b.x * res, (1 - b.y) * res); x.stroke() }
  for (const pass of [0, 1]) for (const n of nodes) if (n.p >= 0) { const p = nodes[n.p], w = (Math.pow(n.k, .40) * .0010 + .0020) * res; x.strokeStyle = pass ? `rgba(255,255,255,${.55 + .45 * Math.min(1, n.k / 60)})` : '#fff'; x.lineWidth = pass ? w * .45 : w; x.globalAlpha = pass ? .9 : 1; x.beginPath(); x.moveTo(p.x * res, (1 - p.y) * res); x.lineTo(n.x * res, (1 - n.y) * res); x.stroke() }
  const t = new CanvasTexture(c); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t
}

/** The woven glass skeleton of a deep sea sponge: squares braced by diagonals, holes between. */
function lattice(res = 512) {
  const c = document.createElement('canvas'); c.width = c.height = res; const x = c.getContext('2d')!, n = 16, s = res / n; x.fillStyle = '#000'; x.fillRect(0, 0, res, res); x.lineCap = 'round'
  const ln = (a: number, b: number, d: number, e: number, w: number, k: string) => { x.strokeStyle = k; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke() }
  for (let i = 0; i <= n; i++) { ln(i * s, 0, i * s, res, s * .20, '#eee'); ln(0, i * s, res, i * s, s * .20, '#eee') }
  for (let i = -n; i <= n; i++) if (i & 1) { ln(i * s, 0, i * s + res, res, s * .13, '#bbb'); ln(i * s + res, 0, i * s, res, s * .13, '#bbb') }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t
}

export interface Tiles { sand: Tile; rock: Tile; rubble: Tile; sponge: Tile; net: Texture; polyp: Tile; maze: Tile; wood: Tile; fans: Texture[]; lab: WebGLRenderTarget }
/** The set most recently made, for ground cover that is built without being handed one. */
export const TILES: { last?: Tiles } = {}
export function makeTiles(r: WebGLRenderer, res = 1024): Tiles {
  const lab = labyrinth(r); bakeCoral(r)
  // coral sand up close: pale grains, dark specks, chips of shell and coral lying flat, dimples and little casts
  const sand = tile(r, res, `
    float g=hash12(gl_FragCoord.xy), g2=pn(u*290.,290.), lg=pf(u,4.,6); c=mix(srgb(0xE6D8BC),srgb(0xC9B48F),sat(.45+lg*1.2)); c*=.84+.24*g+.06*g2; h=lg*.42+g2*.030+g*.030;
    vec2 wr=vec2(pf(u,30.,3),pf(u+.4,30.,3))*.004; float cl=smoothstep(-.12,.2,pf(u+.2,5.,4));
    #define CHIP(n,k,asp,amt,hh) { vec2 q=(u+wr)*n, i=floor(q), f=fract(q)-.5; vec3 e=hash32(mod(i,n)+k), e2=hash32(mod(i,n)+k+31.); vec2 d=f-(e.xy-.5)*.5; d+=.05*sin(d.yx*31./n*17.+e.x*20.)*step(e.y,.7); float a=e.z*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.y*=mix(1.,asp,e2.x); float R=mix(.10,.27,e2.y*e2.y), l=length(d)/R; float on=step(e2.z,amt*mix(.25,1.6,cl)); float m=on*smoothstep(1.,.86,l); \
      vec3 cc=e.x<.45?srgb(0xF5EEE0):e.x<.62?srgb(0xD9A48E):e.x<.74?srgb(0xB98468):e.x<.86?srgb(0x8E7A62):srgb(0xC9B8D0); cc*=.80+.26*d.y/R*step(l,1.)+.10*sin(d.x/R*16.)*step(.6,e.y); c=mix(c,cc,m*.88); c*=1.-.26*on*smoothstep(1.35,1.,l)*(1.-m)*step(0.,-d.y); h+=m*hh*(1.-.5*l*l); }
    CHIP(19.,3.,2.6,.16,.20) CHIP(43.,5.,3.4,.26,.12) CHIP(101.,9.,1.8,.36,.07)
    vec3 w2=pw(u+.31,190.,1.); float sp=smoothstep(.30,.18,w2.x)*step(.90,w2.z); c=mix(c,mix(srgb(0x3B332C),srgb(0x9A5A48),step(.6,fract(w2.z*61.))),sp*.75);
    h-=.10*pits(u,23.,.86); h+=domes(u+wr*3.,vec2(15.),.10)*.35; r=.93;`, 1.35)
  // reef skin: turf-covered limestone with plates of pink coralline, films of sponge, borer holes and worm tubes
  const rock = tile(r, res, `
    vec2 wr=vec2(pf(u,9.,5),pf(u+.4,9.,5)); vec2 q=u+wr*.035; float f=pf(q,5.,7), fi=pf(u,60.,4), n3=pf(u+.7,7.,6); float d1=domes(q,vec2(11.),.7), d2=domes(q+wr*.02,vec2(31.),.72), d3=domes(u+wr*.03,vec2(84.),.7), d4=domes(u+wr*.02+.4,vec2(190.),.66);
    h=f*.85+d1*.34+d2*.20+d3*.11+d4*.055+fi*.10-.38; float ho=pits(u+wr*.01,36.,.74)+.6*pits(u+.4+wr*.01,97.,.72); h-=ho*.24; float hol=sat(.45-h*1.1);
    c=mix(srgb(0x6E6450),srgb(0xA39A80),sat(.5+f*.9+fi*.7)); c=mix(c,srgb(0xC9C0A8),smoothstep(.25,.55,h)*.5);          // bare limestone, paler where it stands proud
    float tf=smoothstep(-.10,.14,n3+fi*.30); vec3 turf=mix(srgb(0x5C5238),srgb(0x8F8460),sat(.45+fi*1.2+d4*.4)); c=mix(c,turf,tf*.66); h+=tf*(fi*.10+hash12(gl_FragCoord.xy)*.05);
    // coralline plates: lobed, slightly raised, with a pale growing edge
    float k1=pf(q+.13,7.,6)+wr.x*.10+d3*.05; float p1=smoothstep(.075,.095,k1), e1=smoothstep(.060,.085,k1)*smoothstep(.135,.09,k1); vec3 cor=mix(srgb(0x845064),srgb(0xBC8E9A),sat(.35+d4*.7+fi*.8+wr.y*.6)); c=mix(c,cor,p1*.74); c=mix(c,srgb(0xD9BCC0),e1*.5); h+=p1*.045+e1*.05;
    float k2=pf(q+.57,11.,5)+wr.y*.12; float p2=smoothstep(.17,.185,k2), e2=smoothstep(.155,.175,k2)*smoothstep(.215,.18,k2); c=mix(c,mix(srgb(0x6E4458),srgb(0x957086),d3),p2*.66); c=mix(c,srgb(0xCDB0BC),e2*.4); h+=p2*.04;
    // thin sponge films, orange to brick, pocked with little vents
    float k3=pf(q+.83,8.,5)+wr.x*.14; float p3=smoothstep(.355,.37,k3); vec3 wv=pw(u+wr*.01,120.,.9); c=mix(c,mix(srgb(0x9A4E32),srgb(0xC8803F),sat(.5+fi*1.5))*(1.-.6*smoothstep(.22,.10,wv.x)),p3*.85); h+=p3*(.06-.05*smoothstep(.25,.10,wv.x));
    vec3 w5=pw(u+.23,150.,1.); float tb=smoothstep(.24,.12,w5.x)*step(.93,w5.z); c=mix(c,srgb(0xEFE8D8),tb*.8); h+=tb*.07;
    c*=.52+.62*sat(h*.8+.62); c*=1.-.40*sat(ho); c*=.88+.24*hash12(gl_FragCoord.xy); r=.92-.14*p1-.10*p3;`, 4.6)
  // sponge: soft, fibrous, riddled with pores
  const sponge = tile(r, Math.min(res, 512), `vec2 wr=vec2(pf(u,8.,5),pf(u+.4,8.,5)); float n=pf(u,6.,6), fi=pr(u+wr*.03,18.,4); float p1=pits(u+wr*.02,26.,.35), p2=pits(u+.3+wr*.02,64.,.2); h=n*.5+fi*.34-p1*.30-p2*.16; c=vec3(.80+n*.30+(fi-.5)*.40)*(1.-.62*sat(p1))*(1.-.40*sat(p2)); r=.95;`, 3.2)
  // coral rubble: snapped branches, shells and pebbles, heaped in layers
  const rubble = tile(r, res, `
    vec2 wr=vec2(pf(u,20.,4),pf(u+.4,20.,4)); float base=pf(u,6.,5); h=-.5+base*.25; c=mix(srgb(0x8A7B62),srgb(0xB9A888),sat(.5+base))*(.8+.3*hash12(gl_FragCoord.xy));
    #define STICK(n,k,lo,hi,rad,lay) for(int yy=-1;yy<=1;yy++) for(int xx=-1;xx<=1;xx++){ vec2 q=(u+wr*.006)*n, i=floor(q)+vec2(xx,yy); vec3 e=hash32(mod(i,n)+k), e2=hash32(mod(i,n)+k+57.); vec2 d=q-i-.5-(e.xy-.5)*.9; float a=e.z*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float L=mix(lo,hi,e2.x); d.y+=(.05*sin(d.x*3./L+e.x*9.)+.10*abs(d.x)/L*(e.y-.5))*L; float R=rad*mix(.6,1.25,e2.y)*(1.+.10*sin(d.x*24./n*8.+e.y*20.))*(1.-.40*sat(d.x/L*.5+.5)); float x=max(abs(d.x)-L,0.), l=length(vec2(x,d.y))/R; if(l<1.&&e2.z<lay){ float hh=sqrt(1.-l*l)*R*3.2/n*8.+e.y*.42-.30; if(hh>h){ float kn=domes(u+wr*.02,vec2(130.),.6); h=hh+kn*.05; \
      c=e.x<.46?mix(srgb(0xBFB49C),srgb(0xE6DCC6),e.y):e.x<.62?mix(srgb(0x9A7078),srgb(0xBF9A9E),e.y):e.x<.90?mix(srgb(0x6E6850),srgb(0x9A9072),e.y):srgb(0xA98E70); c*=.62+.42*sqrt(1.-l*l)+.16*kn; c*=.9+.2*hash12(gl_FragCoord.xy); } } }
    STICK(60.,43.,.0,.2,.27,.8) STICK(36.,31.,.0,.30,.23,.85) STICK(23.,23.,.05,.50,.17,.9) STICK(15.,11.,.12,.62,.125,.85) STICK(10.,3.,.22,.66,.105,.6)
    h=h*.9; r=.88;`, 3.2)
  const polyp = tile(r, 512, ` // tiny corallite cups packed over a coral skeleton
    vec3 w=pw(u,26.,.55); float cup=smoothstep(.36,.20,w.x), rim=smoothstep(.16,.30,w.x)*smoothstep(.50,.36,w.x); float sp=.5+.5*cos(atan(fract(u.y*26.)-.5,fract(u.x*26.)-.5)*12.); h=rim*.5-cup*.32+pf(u,10.,4)*.14; c=vec3(.66+.34*rim-.30*cup+.08*w.z+.05*sp*cup); c+=pf(u,6.,4)*.12; r=.72;`, 3.4)
  const maze = tile(r, 512, `float v=textureLod(uLab,u,0.).y; float e=smoothstep(.10,.28,v); float g=smoothstep(.13,.02,abs(v-.17)); h=e*.75+pf(u,30.,3)*.06; float mid=smoothstep(.27,.33,v); h-=mid*.16; c=vec3(mix(.34,1.,e))*(1.-.16*mid)+pf(u,20.,3)*.08; r=.7;`, 4.2, lab.texture)
  const wood = tile(r, 512, `vec2 q=vec2(u.x*1.,u.y); float gr=pf(vec2(q.x,q.y)*vec2(1.,1.)+vec2(pn(u*vec2(6.,6.),6.)*.01),32.,3); float pl=abs(fract(u.y*8.)-.5); float seam=smoothstep(.47,.495,pl); float f=pf(u,8.,5); h=-seam*.7+gr*.12+f*.3; c=mix(srgb(0x4A3E30),srgb(0x6E6048),sat(.5+f)); c=mix(c,srgb(0x6A7A40),smoothstep(.02,.2,pf(u+.3,6.,5))*.6); c=mix(c,srgb(0xB4688A),smoothstep(.12,.25,pf(u+.6,8.,5))*.5); c*=1.-seam*.7; r=.85;`, 3.)
  return TILES.last = { sand, rock, rubble, sponge, net: lattice(), polyp, maze, wood, fans: [seaFan(3), seaFan(8)], lab }
}

