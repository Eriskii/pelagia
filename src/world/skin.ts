import { BufferAttribute, BufferGeometry, CapsuleGeometry, FrontSide, GLSL3, HalfFloatType, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, NoBlending, OrthographicCamera, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Texture, UnsignedByteType, Vector2, Vector3, WebGLArrayRenderTarget, WebGLRenderer, WebGLRenderTarget } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLSL_NOISE } from '../core/glsl'
import { blit, fsGeometry, fsMat } from '../core/fsquad'
import { rng } from '../core/math'
import { PER } from './ground'
import { hex, PROPS } from './props'

/** What grows on rock. One stack of seamless pictures shared by the ground and by every loose piece of rock, so they are always the same reef. */
export const LAYERS = ['rock', 'turf', 'crust', 'coral', 'algae', 'deep', 'cold', 'face'] as const
/** How many metres one repeat of each layer covers. */
const SIZE = [2.6, 2.2, 1.9, 4.2, 2.1, 3.1, 2.3, 3.7]
export interface Skins { a: Texture; n: Texture; rubble: { a: Texture; n: Texture } }

const BODY: Record<string, string> = {
  // weathered reef limestone: fused old colonies, borer holes, the pale scrapes parrotfish leave
  rock: `vec2 wr=vec2(pf(u,8.,5),pf(u+.4,8.,5)), q=u+wr*.03; float f=pf(q,5.,8), fi=pf(u,70.,4), gr=hash12(gl_FragCoord.xy); float d1=domes(q,vec2(9.),.75), d2=domes(q+wr*.02+.2,vec2(24.),.8), d3=domes(u+wr*.02,vec2(63.),.8), d4=domes(u+wr*.01+.4,vec2(150.),.75), d5=domes(u+.1,vec2(330.),.7);
    h=f*.85+d1*.46+d2*.32+d3*.17+d4*.06+d5*.02+fi*.06-.55; vec2 hu=u+wr*.03; float hm=smoothstep(-.05,.22,pf(u+.45,5.,4)); float ho=pits(hu,37.,.86)*.8+.7*hm*pits(hu+.4,83.,.74)+.4*hm*pits(hu+.7,190.,.6); h-=ho*.17; float cr=abs(pf(q+.21,6.,6)); float ck=1.-smoothstep(.0,.022,cr); h-=ck*.16*smoothstep(-.1,.2,pf(u+.6,4.,3));
    float t=sat(h*.9+.55); c=mix(srgb(0x5F5747),srgb(0xA39A84),t); c=mix(c,srgb(0x8A7C60),smoothstep(-.1,.25,pf(u+.3,9.,5))*.6); c=mix(c,srgb(0x6F6C58),smoothstep(.0,.2,pf(u+.8,13.,5)+fi*.3)*.55); c*=.80+.30*d4+.24*(gr-.5)+fi*.35;
    vec2 b=u*46.+wr*2., bi=floor(b), bf=fract(b)-.5; vec3 e=hash32(mod(bi,46.)+3.); float an=e.x*6.28; vec2 bd=mat2(cos(an),-sin(an),sin(an),cos(an))*(bf-(e.xy-.5)*.4); float bite=step(.86,e.z)*smoothstep(.16,.10,abs(bd.y))*smoothstep(.40,.30,abs(bd.x))*step(-.1,h); c=mix(c,srgb(0xD8D0BC),bite*.75); h-=bite*.03;
    c*=1.-.62*sat(ho)-.45*ck; r=.93;`,
  // turf: a fuzz of fine algae holding sand, cropped short by fish
  turf: `vec2 wr=vec2(pf(u,10.,5),pf(u+.4,10.,5)), q=u+wr*.03; float f=pf(q,6.,7), d1=domes(q,vec2(12.),.7), d2=domes(q+wr*.02+.2,vec2(33.),.75), d3=domes(u+wr*.02,vec2(90.),.7), gr=hash12(gl_FragCoord.xy); float an=pf(u+.15,7.,3)*5.; vec2 dr=vec2(cos(an),sin(an)); vec2 fu=u*N1; float fz=0.; for(int i=0;i<3;i++){ float s=float(i)*7.; fz+=abs(pn(u*150.+dr*pf(u+.2,150.,2)*4.+s,150.)); } fz/=3.; float tuft=pf(u+wr*.02+.5,48.,4);
    h=f*.8+d1*.42+d2*.26+d3*.10+tuft*.26+fz*.13-.46; float hue=pf(u+.7,5.,5); c=mix(srgb(0x4F4A2E),srgb(0x8C8350),sat(.42+tuft*1.5+fz*.4)); c=mix(c,srgb(0x6E4E3A),smoothstep(.02,.22,hue)*.65); c=mix(c,srgb(0x5F6B3C),smoothstep(-.05,-.25,hue)*.6); c*=.72+.65*fz+.22*(gr-.5);
    float sd=smoothstep(.02,-.32,h+pf(u,30.,4)*.3); c=mix(c,srgb(0xB9AB8C)*(.75+.4*gr),sd*.75); h+=sd*.03; float ho=pits(u+wr*.03,40.,.90); h-=ho*.15; c*=1.-.5*sat(ho); c=mix(c,srgb(0x97707C),smoothstep(.24,.27,pf(q+.9,9.,5))*.7*sat(.5+h)); r=.96;`,
  // coralline crust: nodular pink limestone, plates pushing against plates with pale edges
  crust: `vec2 wr=vec2(pf(u,9.,5),pf(u+.4,9.,5)), q=u+wr*.045; vec3 w=pw(q,7.,1.), w2=pw(q+wr*.02+.3,19.,1.); float ed=smoothstep(.10,.0,w.y-w.x), ed2=smoothstep(.12,.0,w2.y-w2.x); float d1=domes(q,vec2(15.),.7), d2=domes(q+wr*.02,vec2(40.),.85), d3=domes(u+wr*.02,vec2(97.),.85), d4=domes(u+.3,vec2(230.),.8), f=pf(q,5.,7), fi=pf(u,80.,3), gr=hash12(gl_FragCoord.xy);
    h=f*.7+d1*.38+d2*.32+d3*.19+d4*.06+w.z*.12-.52-ed*.10; vec3 pa=w.z<.22?srgb(0x7D4F60):w.z<.44?srgb(0xA9727F):w.z<.62?srgb(0x8C6470):w.z<.78?srgb(0x6E5866):w.z<.9?srgb(0x7E7258):srgb(0xB58A86); vec3 pb=w2.z<.4?srgb(0x94606E):w2.z<.7?srgb(0x7B5B68):srgb(0xA88088); c=mix(pa,pb,smoothstep(-.1,.2,pf(u+.2,6.,4))*.7); c*=.74+.40*d3+.28*d4+fi*.35+.16*(gr-.5);
    c=mix(c,srgb(0xD9BFC0),(ed*.55+ed2*.28)*smoothstep(-.35,.1,h)); float ho=pits(u+wr*.03,34.,.88)+.6*pits(u+wr*.02+.4,88.,.80); h-=ho*.16; c*=1.-.55*sat(ho); float tf=smoothstep(.06,.22,pf(u+.63,12.,5)); c=mix(c,srgb(0x6C6442)*(.7+.6*gr),tf*.6); c*=.62+.5*sat(h*.9+.62); r=.84;`,
  // brown and green algae: overlapping lobes with banded growth lines
  algae: `vec2 wr=vec2(pf(u,20.,4),pf(u+.4,20.,4)); float gr=hash12(gl_FragCoord.xy); h=-.75; float rl=pf(u,7.,6)*.9+domes(u+wr*.03,vec2(11.),.8)*.5-.3; c=srgb(0x4A4428)*(.7+.5*gr);
    #define LOBE(n,k,lay,rad) for(int yy=-1;yy<=1;yy++) for(int xx=-1;xx<=1;xx++){ vec2 q=(u+wr*.008)*n, i=floor(q)+vec2(xx,yy); vec3 e=hash32(mod(i,n)+k), e2=hash32(mod(i,n)+k+57.); if(e2.z>lay) continue; vec2 d=q-i-.5-(e.xy-.5)*.9; float a=e.z*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float th=atan(d.x,d.y+rad*.7), l=length(d+vec2(0.,rad*.7)); float R=rad*1.5*(1.+.055*sin(th*5.+e.x*9.)+.025*sin(th*13.+e.y*9.)); float m=step(abs(th),1.25+.25*e.y)*step(l,R); if(m>0.){ float x=l/R, hh=e.y*.8-.35+x*.38+.05*sin(th*14.+e.x*9.); if(hh>h){ h=hh; float bd=.5+.5*sin(x*26.+e.x*6.+.8*sin(th*5.)); vec3 cc=e.x<.78?mix(srgb(0x4A4022),srgb(0x6E5E33),e.y):e.x<.95?mix(srgb(0x474D28),srgb(0x5F6638),e.y):mix(srgb(0x573A30),srgb(0x6E4C3E),e.y); c=cc*(.50+.45*x+.18*bd)*(.88+.24*gr); c=mix(c,c*1.35+.02,smoothstep(.93,.99,x)*.6); } } }
    LOBE(61.,5.,1.,.44) LOBE(53.,11.,1.,.42) LOBE(43.,23.,1.,.42) LOBE(34.,37.,.8,.40) h=h*.45+rl; r=.78;`,
  // the deep: black manganese skin with silt settled on every level place
  deep: `vec2 wr=vec2(pf(u,8.,5),pf(u+.4,8.,5)), q=u+wr*.03; float f=pf(q,5.,8), d1=domes(q,vec2(10.),.8), d2=domes(q+wr*.02,vec2(28.),.8), d3=domes(u+wr*.02,vec2(77.),.8), d4=domes(u+.3,vec2(190.),.75), fi=pf(u,60.,4), gr=hash12(gl_FragCoord.xy); vec3 w=pw(q+wr*.10,6.,1.); float cr=smoothstep(.05,.0,w.y-w.x)*smoothstep(-.02,.16,pf(u+.35,5.,4));
    h=f*1.0+d1*.44+d2*.28+d3*.16+d4*.05+fi*.06-.50-cr*.25; c=mix(srgb(0x26211F),srgb(0x4A4038),sat(.4+f+d3*.4)); c=mix(c,srgb(0x5C3E28),smoothstep(.10,.28,pf(u+.5,8.,5))*.5); c*=.8+.5*d4+.2*(gr-.5); float si=smoothstep(-.06,-.30,h+pf(u,24.,4)*.35+pf(u+.2,5.,4)*.5); c=mix(c,srgb(0x8A8272)*(.8+.3*gr),si*.85); c=mix(c,srgb(0xB9B4A4),smoothstep(.9,.97,hash12(floor(u*300.)))*.25); r=.9;`,
  // cold rock under the kelp: pink crust set with jewel anemones and red fronds
  cold: `vec2 wr=vec2(pf(u,9.,5),pf(u+.4,9.,5)), q=u+wr*.04; float gr=hash12(gl_FragCoord.xy); vec3 w=pw(q,8.,1.); float d1=domes(q,vec2(11.),.75), d2=domes(q+wr*.02,vec2(30.),.8), d3=domes(u+wr*.02,vec2(82.),.8), f=pf(q,5.,7); h=f*.6+d1*.32+d2*.20+d3*.10-.36; c=w.z<.5?srgb(0x8E5F6A):w.z<.8?srgb(0x6E5A50):srgb(0xA77C80); c*=.72+.5*d3+.2*(gr-.5); c=mix(c,srgb(0x5E5A3A),smoothstep(-.02,.2,pf(u+.4,9.,5))*.75); c*=.65+.5*sat(h+.55);
    float pt=smoothstep(.02,.20,pf(u+.15,4.,4)); vec2 an=(u+wr*.004)*64.; vec3 aw=pw(u+wr*.004,64.,.65); vec2 ai=floor(an); float on=step(1.-pt*.95,aw.z+.02)*step(.05,pt); float R=.30+.12*fract(aw.z*17.); if(on>.5&&aw.x<R){ float x=aw.x/R, th=atan(fract(an.y)-.5,fract(an.x)-.5); float te=.5+.5*cos(th*14.+aw.z*40.); float gp=pf(u+.77,5.,2); vec3 k=gp<-.08?srgb(0xA8464A):gp<.08?srgb(0xC07F84):gp<.18?srgb(0xCDBBA6):srgb(0x9C4C70); c=k*(.55+.45*x)*(x>.55?.65+.6*te:1.)*(x<.22?.6:1.); h=max(h,.12)+.25*(1.-x*x); }
    #define FROND(n,k,lay) { vec2 q2=(u+wr*.02)*n,i=floor(q2); vec3 e=hash32(mod(i,n)+k); vec2 d=fract(q2)-.5-(e.xy-.5)*.3; float th=atan(d.y,d.x), l=length(d); float wv=th+.5*sin(l*17.+e.x*9.); float R=.44*(.80+.20*sin(wv*4.+e.z*20.)); float br=abs(sin(wv*(6.+9.*l)+e.y*9.+.7*sin(l*40.))); if(e.z<lay&&l<R&&br>.25+.5*l){ float x=l/R; float hh=.30-.22*x+e.x*.18+br*.08; if(hh>h){ h=hh; c=mix(srgb(0x4E2226),srgb(0x8E4A44),x)*(.45+.75*br)*(.85+.3*gr); } } }
    FROND(13.,7.,.42) FROND(21.,19.,.38) float ho=pits(u,37.,.82); h-=ho*.2; c*=1.-.6*sat(ho); r=.82;`,
}

/** Kinds of coral that make up the distant carpet: [name, how many, smallest, largest]. */
const CARPET: [string, number, number, number][] = [['massive', 90, .08, .34], ['brain', 60, .08, .30], ['plates', 70, .16, .38], ['finger', 190, .08, .26], ['staghorn', 230, .14, .42], ['table', 40, .22, .50], ['leather', 40, .10, .26], ['mound', 40, .08, .18], ['soft', 50, .08, .20], ['urchin', 12, .05, .09], ['plume', 20, .14, .26], ['favia', 60, .08, .26], ['pocillo', 90, .08, .22], ['bush', 60, .12, .34], ['lettuce', 40, .10, .28], ['encrust', 90, .10, .34], ['zoa', 40, .06, .14], ['halimeda', 60, .06, .14], ['padina', 40, .07, .16], ['fungia', 24, .05, .11]]

/** … and what hangs on steep, shaded faces: sponges, soft corals, sea fans, plates that catch the light. */
const FACE: [string, number, number, number][] = [['soft', 120, .10, .30], ['tubes', 60, .10, .24], ['ear', 60, .14, .34], ['vase', 40, .10, .26], ['rope', 70, .12, .30], ['fanB', 34, .24, .55], ['fanA', 26, .22, .50], ['plates', 60, .14, .34], ['mound', 110, .06, .20], ['plume', 40, .12, .28], ['massive', 40, .07, .22], ['leather', 30, .10, .22], ['filmA', 130, .08, .30], ['encrust', 60, .10, .30], ['tunicate', 70, .05, .12], ['rods', 30, .14, .32], ['zoa', 40, .05, .12]]
/** Photograph real colonies from above, wrapped around so the picture repeats: from afar the reef is covered in the very corals you meet up close. */
interface Set { geos: BufferGeometry[]; num: number; s0: number; s1: number; cols: number[]; /** how high off the floor, and how far it may tip over */ y0: number; y1: number; tip: number }
function overhead(r: WebGLRenderer, res: number, T: number, sets: Set[], floor: Mesh, frag: string, seed: number) {
  const w = new WebGLRenderTarget(res, res, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true }), scene = new Scene(), cam = new OrthographicCamera(-T / 2, T / 2, T / 2, -T / 2, 0, 6), R = rng(seed), up = new Vector3(0, 1, 0), q = new Quaternion(), q2 = new Quaternion(), n = new Vector3(), junk: { dispose(): void }[] = []
  cam.position.set(0, 4, 0); cam.up.set(0, 0, 1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld()
  floor.frustumCulled = false; floor.renderOrder = -1; scene.add(floor)
  const mat = new ShaderMaterial({ glslVersion: GLSL3, side: FrontSide, blending: NoBlending, vertexShader: `in vec4 aCol,iP,iQ,iT; out vec3 vP,vN,vL; out vec4 vC; vec3 ro(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } void main(){ vP=iP.xyz+ro(iQ,position*iP.w); vN=ro(iQ,normal); vL=position*iP.w+iT.w*9.; vC=vec4(aCol.rgb*iT.rgb,aCol.a); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `${GLSL_NOISE} in vec3 vP,vN,vL; in vec4 vC; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ vec3 n=normalize(vN); if(n.y<0.) n=-n; ${frag} }` }); junk.push(mat)
  for (const { geos, num, s0, s1, cols, y0, y1, tip } of sets) geos.forEach(geo => { const P: number[] = [], Q: number[] = [], C: number[] = []; geo.computeBoundingSphere(); const rad = geo.boundingSphere!.radius; junk.push(geo)
    for (let i = 0; i < num / geos.length; i++) { const x = (R() - .5) * T, z = (R() - .5) * T, s = (s0 + (s1 - s0) * R() * R()) / rad, h = hex(cols[Math.floor(R() * cols.length)]), l = .8 + R() * .4, sd = R(); n.set((R() - .5) * tip, 1, (R() - .5) * tip).normalize(); q.setFromUnitVectors(up, n).multiply(q2.setFromAxisAngle(up, R() * 6.283)); const y = y0 + R() * (y1 - y0)
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const X = x + a * T, Z = z + b * T; if (Math.abs(X) > T / 2 + s * rad * 1.2 || Math.abs(Z) > T / 2 + s * rad * 1.2) continue; P.push(X, y, Z, s); Q.push(q.x, q.y, q.z, q.w); C.push(h[0] * l, h[1] * l, h[2] * l, sd) } }
    if (!P.length) return; const g = new InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'aCol']) g.setAttribute(k, geo.attributes[k]); g.setAttribute('iP', new InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iQ', new InstancedBufferAttribute(new Float32Array(Q), 4)); g.setAttribute('iT', new InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = P.length / 4; const m = new Mesh(g, mat); m.frustumCulled = false; scene.add(m); junk.push(g) })
  r.setRenderTarget(w); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); junk.forEach(j => j.dispose()); return w
}
const quad = () => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
function carpet(r: WebGLRenderer, res: number, base: WebGLRenderTarget, T: number, list: typeof CARPET, seed: number, tip: number, sat: number) {
  const floor = new Mesh(quad(), new ShaderMaterial({ glslVersion: GLSL3, blending: NoBlending, uniforms: { A: { value: base.textures[0] }, B: { value: base.textures[1] } }, vertexShader: 'out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.99,1.); }', fragmentShader: `in vec2 v; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D A,B; void main(){ vec4 a=texture(A,v*2.); o0=vec4(a.rgb*a.rgb*.8,a.a*.12-.10); o1=vec4(0.,0.,1.,.94); }` }));
  const sets = list.flatMap(([id, num, s0, s1]) => { const d = PROPS.find(p => p.id === id); return d ? [{ geos: d.make.slice(0, 2).map(f => f(.22).build()), num, s0, s1, cols: d.col, y0: -.06, y1: .04, tip }] : [] })
  return overhead(r, res, T, sets, floor, `vec3 w=worley(vL*95.,.8); float po=smoothstep(.15,.5,w.x), fi=vnoise(vL*28.); vec3 c=vC.rgb*mix(.62,1.12,po)*(.75+.5*fi)*(.55+.45*smoothstep(.0,.30,vP.y)); float l=lum(c); c=mix(l*vec3(1.12,.98,.74),c,SATUR); n=normalize(n+(hash33(floor(vL*150.))-.5)*.35); o0=vec4(c,vP.y); o1=vec4(n.x,n.z,vC.a,.80);`.replace('SATUR', sat.toFixed(2)), seed)
}
/** Coral rubble: snapped branches, shells and pebbles heaped on each other, photographed the same way. */
export function makeRubble(r: WebGLRenderer, res: number) {
  const N = (x: number, y: number, z: number) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.5; return s - Math.floor(s) }, soft = (x: number, y: number, z: number) => Math.sin(x * 9 + z * 5) * Math.cos(y * 7 + x * 3) * .5 + Math.sin(z * 13 + y * 11) * .3
  const dress = (g: BufferGeometry, k: number) => { if (k) k *= 1.5; const p = g.attributes.position, c = new Float32Array(p.count * 4).fill(1); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + k * soft(x, y, z) + k * .25 * (N(x, y, z) - .5); p.setXYZ(i, x * f, y * f, z * f) } g.computeVertexNormals(); g.setAttribute('aCol', new BufferAttribute(c, 4)); return g }
  const stick = (len: number, r0: number, bend: number, fork: boolean) => { const parts = [new CapsuleGeometry(r0, len, 5, 9)]; if (fork) for (const [y, a] of [[len * .15, .8], [-len * .2, -.9]]) { const c = new CapsuleGeometry(r0 * .72, len * .38, 4, 8); c.translate(0, len * .2, 0).rotateZ(a).translate(0, y, 0); parts.push(c) } for (const g of parts) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + bend * y * y); const t = 1 - .25 * (y / len + .5); p.setZ(i, p.getZ(i) * t) } g.rotateZ(Math.PI / 2) } const g = mergeGeometries(parts.map(q => { q.deleteAttribute('uv'); return q }))!; return dress(g, .07) }
  const cone = (turns: number) => { const pts = [...Array(26)].map((_, i) => { const t = i / 25; return new Vector2(Math.max(.002, .30 * (1 - t) * (.82 + .18 * Math.abs(Math.sin(t * turns * Math.PI)))), t * 1.2 - .5) }); const g = new LatheGeometry(pts, 12); g.deleteAttribute('uv'); g.rotateZ(1.45); return dress(g, .02) }
  const half = () => { const g = new SphereGeometry(.6, 20, 8, 0, Math.PI * 2, 0, 1.25); g.deleteAttribute('uv'); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), l = Math.hypot(x, z); p.setY(i, (p.getY(i) - .25) * .55 + .012 * Math.cos(a * 22) * l); p.setZ(i, z * .85 + .12 * l) } return dress(g, 0) }
  const stone = (k: number) => { const g = new IcosahedronGeometry(.5, 4); g.deleteAttribute('uv'); const h = mergeVertices(g); h.scale(1, .62, .8 + k * .2); return dress(h, .16) }
  const bone = [0xD9D0BE, 0xC9BDA6, 0xE4DDCF, 0xB6A98F, 0xCFB9AE, 0xA79E8A, 0xBFA5A2, 0x8F8A72, 0xD8C8B0], shell = [0xE6D8C4, 0xC9A68A, 0xB88C78, 0xEADFD2, 0x9C8878], rock = [0x8C8474, 0xA59C8A, 0x6F6A5E, 0x9A8F86, 0x8A7078]
  const floor = new Mesh(quad(), new ShaderMaterial({ glslVersion: GLSL3, blending: NoBlending, vertexShader: 'out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.99,1.); }', fragmentShader: `${GLSL_NOISE} ${PER} in vec2 v; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ float g=hash12(gl_FragCoord.xy); vec3 c=mix(srgb(0xA79C86),srgb(0xD2C7B0),sat(.5+pf(v,40.,4)+(g-.5)*.6)); o0=vec4(c*.75,-.045+pf(v,20.,4)*.012); o1=vec4(0.,0.,1.,.95); }` }))
  const S = (geos: BufferGeometry[], num: number, s0: number, s1: number, cols: number[], y1: number, tip = .5): Set => ({ geos, num, s0, s1, cols, y0: -.03, y1, tip })
  const w = overhead(r, res, 1 / .6, [S([stick(1, .13, .1, false), stick(1.2, .1, -.16, true), stick(.7, .16, .2, false), stick(1.4, .09, .1, true)], 1700, .012, .062, bone, .018), S([stone(0), stone(1)], 700, .008, .042, rock, .01, .8), S([cone(7), cone(5)], 70, .014, .034, shell, .02, 1), S([half()], 110, .012, .036, shell, .015, 1.2)], floor,
    `float po=smoothstep(.1,.5,worley(vL*260.,.9).x), fi=vnoise(vL*70.), al=smoothstep(.5,.8,vnoise(vL*22.+vC.a*9.)); vec3 c=vC.rgb*mix(.72,1.06,po)*(.72+.5*fi); c=mix(c,srgb(0x6F7046)*(.6+.6*fi),al*.45); c=mix(c,srgb(0xA9707C)*(.7+.5*fi),smoothstep(.72,.8,vnoise(vL*13.+vC.a*31.))*.6); c*=.50+.50*smoothstep(-.03,.045,vP.y); n=normalize(n+(hash33(floor(vL*420.))-.5)*.28); o0=vec4(c,vP.y); o1=vec4(n.x,n.z,1.,.92);`, 808)
  const o = { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 6 } as const, out = new WebGLRenderTarget(res, res, { ...o, count: 2 })
  blit(r, fsMat(`layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D A,B; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
    #define H(X,Y) texelFetch(A,(p+ivec2(X,Y)+s*8)%s,0).a
    vec4 t=texelFetch(A,p,0),n=texelFetch(B,p,0); float h=t.a,l=0.; for(int i=0;i<40;i++){ float a=float(i)*2.39996,r=(1.5+float(i)*.62)*float(s.x)/1024.; vec2 d=vec2(cos(a),sin(a))*r; l+=clamp((H(int(d.x),int(d.y))-h)/(r*1.7/float(s.x)*1.2+.004),0.,1.); } float ao=clamp(1.-l/40.*1.5,.2,1.); a=vec4(sqrt(clamp(t.rgb*mix(.55,1.,ao),0.,1.)),clamp(.24+h*8.5,0.,1.)); b=vec4(clamp(n.xy*.5+.5,0.,1.),n.w,ao); }`, { A: { value: w.textures[0] }, B: { value: w.textures[1] } }), out); w.dispose()
  return { a: out.textures[0], n: out.textures[1] }
}

export function makeSkins(r: WebGLRenderer, res = 1024): Skins {
  const opt = { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 6 } as const
  const A = new WebGLArrayRenderTarget(res, res, LAYERS.length, opt), N = new WebGLArrayRenderTarget(res, res, LAYERS.length, opt); let turf: WebGLRenderTarget | null = null
  // colour and height in, finished pictures out: slopes, hollows shaded, both sides seamless
  const fin = (which: number) => fsMat(`in vec2 vUv; out vec4 o; uniform sampler2D A,B; uniform vec4 K; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(A,0);
    #define H(X,Y) texelFetch(A,(p+ivec2(X,Y)+s*8)%s,0).a
    float h=H(0,0)*K.y; vec4 b=texelFetch(B,p,0); float l=0.,e=0.; for(int i=0;i<4;i++){ int q=(2<<i)*s.x/1024+1; float a=(H(q,0)+H(-q,0)+H(0,q)+H(0,-q))*.25*K.y-h; l+=max(a,-.03); if(i<2) e+=a; }
    vec3 c=texelFetch(A,p,0).rgb; ${which ? `vec2 g=vec2(0.); if(K.z>.5) g=b.xy*.62; else { int e1=max(1,s.x/1024); for(int i=0;i<4;i++){ int e=e1<<(i+(i>1?1:0)); g+=vec2(H(-e,0)-H(e,0),H(0,-e)-H(0,e))/float(e)*float(i==0?6:i==1?10:i==2?15:13)*.1; } g*=K.x*float(s.x)/512.; } if(K.z>.5) g+=vec2(H(-1,0)-H(1,0),H(0,-1)-H(0,1))*K.x*.12; o=vec4(clamp(g*.5+.5,0.,1.),b.w,clamp((1.-max(l,0.)*1.5)*b.z,0.,1.));` : `c*=clamp(1.-e*1.4,.45,1.35); o=vec4(sqrt(clamp(c,0.,1.)),clamp(h*.5+.5,0.,1.));`} }`, { A: { value: null }, B: { value: null }, K: { value: [4, 1, 0, 0] } })
  const fa = fin(0), fn = fin(1), w = new WebGLRenderTarget(res, res, { count: 2, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false })
  const bump: Record<string, number> = { rock: 3.4, turf: 2.9, crust: 3.2, algae: 1.5, deep: 3.4, cold: 2.6, coral: 1, face: 1 }
  LAYERS.forEach((id, i) => {
    let src = w; const life = id === 'coral' || id === 'face'; if (life) src = id === 'coral' ? carpet(r, res, turf!, SIZE[3], CARPET, 404, .4, .55) : carpet(r, res, turf!, SIZE[7], FACE, 405, 1.5, .8); else { const m = fsMat(`${GLSL_NOISE}${PER}\n#define N1 150.\n in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ vec2 u=vUv; vec3 c=vec3(.5); float h=0.,r=.8; ${BODY[id]} o0=vec4(sat(c),h); o1=vec4(0.,0.,1.,r); }`, {}); blit(r, m, w); m.dispose(); if (id === 'turf') { turf = new WebGLRenderTarget(res, res, { count: 2, type: HalfFloatType, wrapS: RepeatWrapping, wrapT: RepeatWrapping, depthBuffer: false }); blit(r, fsMat('in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D A,B; void main(){ a=texture(A,vUv); a.rgb=sqrt(a.rgb); b=texture(B,vUv); }', { A: { value: w.textures[0] }, B: { value: w.textures[1] } }), turf) } }
    for (const [m, t] of [[fa, A], [fn, N]] as const) { m.uniforms.A.value = src.textures[0]; m.uniforms.B.value = src.textures[1]; m.uniforms.K.value = [bump[id], life ? 2.6 : 1, life ? 1 : 0, 0]; r.setRenderTarget(t, i); blitTo(r, m, t, i) }
    if (src !== w) src.dispose()
  })
  w.dispose(); turf!.dispose(); return { a: A.texture, n: N.texture, rubble: makeRubble(r, res) }
}
const _cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), _m = new Mesh(fsGeometry); _m.frustumCulled = false
function blitTo(r: WebGLRenderer, m: ShaderMaterial, t: WebGLArrayRenderTarget, layer: number) { _m.material = m; r.setRenderTarget(t, layer); r.render(_m, _cam) }

/** Needs GLSL_NOISE. Two best planes, two best layers: eight taps at most, twelve close up. */
export const GLSL_SKIN = /* glsl */ `
uniform highp sampler2DArray uGA,uGN;
const float SKS[8]=float[8](${SIZE.map(s => (1 / s).toFixed(5)).join(',')});
struct Skin { vec3 c; float h; vec3 dn; float r; float ao; };
struct Planes { ivec3 a,b; vec2 w; vec3 dx,dy; };
Planes planes(vec3 n,vec3 dx,vec3 dy){ vec3 a=abs(n); Planes P; P.a=(a.x>a.y&&a.x>a.z)?ivec3(0,1,2):(a.y>a.z)?ivec3(1,2,0):ivec3(2,0,1); ivec3 mi=(a.x<a.y&&a.x<a.z)?ivec3(0,1,2):(a.y<a.z)?ivec3(1,2,0):ivec3(2,0,1); P.b=ivec3(3)-mi-P.a; vec2 w=vec2(a[P.a.x],a[P.b.x]); w=max((w-.5773)/.4227,vec2(0.)); w=w*w; P.w=w/(w.x+w.y); if(P.w.y<.04) P.w=vec2(1.,0.); P.dx=dx; P.dy=dy; return P; }
Skin layer(Planes P,vec3 p,int L,float k,float off){ float S=SKS[L]*k; Skin s; s.c=vec3(0.); s.h=s.r=s.ao=0.; s.dn=vec3(0.);
  for(int i=0;i<2;i++){ float w=i==0?P.w.x:P.w.y; if(w<=0.) break; ivec3 q=i==0?P.a:P.b; vec3 u=vec3(vec2(p[q.y],p[q.z])*S+off+float(q.x)*.37,float(L)); vec2 x=vec2(P.dx[q.y],P.dx[q.z])*S,y=vec2(P.dy[q.y],P.dy[q.z])*S; vec4 a=textureGrad(uGA,u,x,y),b=textureGrad(uGN,u,x,y); vec2 g=b.xy*2.-1.; s.c+=w*a.rgb*a.rgb; s.h+=w*a.a; s.r+=w*b.z; s.ao+=w*b.w; vec3 d=vec3(0.); d[q.y]=g.x; d[q.z]=g.y; s.dn+=w*d; }
  return s; }
/** n: geometric normal, cav: 0 deep in a hollow … 1 standing proud, reef: how alive, cold: under the kelp, z: two slow noises 0…1 */
Skin rockSkin(vec3 p,vec3 n,float cav,float reef,float cold,vec2 z,float dist,vec3 dx,vec3 dy){
  float up=n.y, dep=smoothstep(-52.,-88.,p.y), s[8]; float j=(texture(uGA,vec3((p.xz+p.yy*vec2(.71,-.53))*.17,0.)).a-.38)*1.5; vec2 zz=z*2.-1.+vec2(j,-j);
  s[0]=.46-.25*up+.30*zz.x; s[1]=.50+.24*up+.34*zz.y; s[2]=.44+.18*(1.-abs(up))-.34*zz.y+.22*(cav-.5)+.10*zz.x; s[3]=(.42+.75*reef)*smoothstep(.12,.55,reef)*smoothstep(-.25,.45,up)*smoothstep(3.5,13.,dist)+.30*zz.x*reef; s[4]=.18+.24*up-.75*zz.x+.30*zz.y+.22*(.5-reef); s[5]=-1.; s[6]=-1.; s[7]=(.36+.80*reef)*smoothstep(.10,.45,reef)*smoothstep(.62,.15,up)*smoothstep(4.,12.,dist)*smoothstep(-3.,-9.,p.y)*(1.-cold)+.34*zz.y*reef-.05;
  if(cold>.02){ s[6]=.3+cold*.75+.3*zz.y; s[4]+=cold*.12; } s[3]*=1.-dep; s[7]*=1.-dep; s[4]-=smoothstep(-22.,-45.,p.y)*.6; if(dep>0.) s[5]=dep*2.+.2;
  int a=0,b=1; float A=-9.,B=-9.; for(int i=0;i<8;i++){ if(s[i]>A){ B=A; b=a; A=s[i]; a=i; } else if(s[i]>B){ B=s[i]; b=i; } }
  Planes P=planes(n,dx,dy); Skin k=layer(P,p,a,1.,0.); float gap=A-B;
  if(gap<.34){ Skin l=layer(P,p,b,1.,.31); float x=gap*1.25+(k.h-l.h)*.42+.02, t=smoothstep(-.17,.17,x); t=max(t,smoothstep(.20,.34,gap)); l.ao*=1.-.4*t*(1.-t)*4.*.5; k.c=mix(l.c,k.c,t); k.dn=mix(l.dn,k.dn,t); k.h=mix(l.h,k.h,t); k.r=mix(l.r,k.r,t); k.ao=mix(l.ao,k.ao,t); }
  if(dist<6.5){ float f=smoothstep(6.5,1.5,dist); P.w=vec2(1.,0.); Skin m=layer(P,p,a==3||a==7?1:a,4.7,.17); float ml=lum(m.c)/(lum(k.c)*.6+.4*vec4(.16,.19,.17,.12)[min(a,3)]); k.c*=mix(1.,clamp(.35+.65*ml,.45,1.6),f*.6); k.dn+=m.dn*.6*f; k.ao*=mix(1.,m.ao,f*.6); }
  return k; }
`
