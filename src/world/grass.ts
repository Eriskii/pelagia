import { BufferGeometry, Float32BufferAttribute, FrontSide, DoubleSide, GLSL3, Group, InstancedBufferGeometry, Mesh, NoBlending, ShaderMaterial, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_FIELD, type Field, SEABED } from './height'
import { GLSL_GROUND } from './ground'
import { GLSL_LIFE, LIFE } from './terrain'
import { rng } from '../core/math'
import { makeCover, viewCells } from './groundcover'
import { TILES, type Tiles } from './tiles'
import type { PerspectiveCamera } from 'three'
void FrontSide

/** Seagrass, reef turf and loose ground cover: planted by the GPU on grids that follow the camera, so they cost no memory at all. */
export function makeGrass(f: Field, density: number, tiles: Tiles | undefined = TILES.last) {
  const blades = (n: number, seg: number, seed: number, spread: number) => { const r = rng(seed), p: number[] = [], id: number[] = [], b: number[] = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, bx = Math.cos(a) * d, bz = Math.sin(a) * d, yaw = r() * 6.283, h = r.range(.55, 1.15), base = p.length / 3; for (let k = 0; k <= seg; k++) for (const s of [-1, 1]) { p.push(s, k / seg, i); b.push(bx, bz, yaw, h) } for (let k = 0; k < seg; k++) { const o = base + k * 2; id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) } } const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('aB', new Float32BufferAttribute(b, 4)); g.setIndex(id); return g }
  const make = (mode: number, geo: InstancedBufferGeometry, sp: number, R: number) => {
    const u = new Vector4(0, sp, R, 1), o = new Vector4(); geo.instanceCount = 0
    const m = new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, blending: NoBlending, defines: { MODE: mode }, uniforms: { ...W, ...LIFE, uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uG: { value: u }, uO: { value: o } },
      vertexShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform float uTime; uniform vec3 uCam, uPlayerVel; uniform vec4 uPlayer, uG, uO; in vec4 aB; out vec3 vW, vN; out vec4 vC; out float vT;
      ${GLSL_FIELD}
      ${GLSL_GROUND}
      ${GLSL_LIFE}
      void main(){
        int n=int(uO.z); vec2 cell=uO.xy+vec2(gl_InstanceID%n,gl_InstanceID/n); vec3 h=hash32(cell); vec2 p=(cell+h.xy)*uG.y; vec4 mt=textureLod(uMT,fieldUV(p),0.);
        float plants=mt.b*2.-1.; float d=distance(p,uCam.xz); float edge=1.-smoothstep(uG.z*.62,uG.z*.97,d);
        #if MODE==0
        float den=smoothstep(.08,.6,plants); float hh=mix(.22,.62,smoothstep(.1,.8,plants)*(.5+.5*h.z)); float wd=.0075;
        #else
        float lf=lifeAt(p).x; float den=smoothstep(.3,.7,mt.r)*(.25+.75*mt.g)*mix(.25,1.,lf)*smoothstep(.30,.62,vnoise(p*.9)); float hh=mix(.05,.17,h.z*h.z)*(1.+.7*vnoise(p*.31)); float wd=.011;
        #endif
        vec2 root=p+aB.xy; vec4 cp0=viewMatrix*vec4(p.x,fieldH(p),p.y,1.); if(edge<=0.||cp0.z>2.){ gl_Position=vec4(2.,2.,2.,1.); return; } float gb=fieldH(root); vec2 gs=textureLod(uNT,fieldUV(root),0.).xy; den*=1.-smoothstep(1.,2.,length(gs)); vec3 off=groundOff(root,gb,gs,mt.r,plants,d,-1.); float gy=gb+off.y; root+=off.xz; float keep=step(h.z*.93+.02,den)*edge*step(gy,-.9)*step(-75.,gy);
        vec4 cp=viewMatrix*vec4(root.x,gy,root.y,1.); if(keep<=0.||cp.z>1.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float t=position.y, len=hh*aB.w*keep; float yaw=aB.z+h.x*6.283; vec2 dir=vec2(cos(yaw),sin(yaw));
        float ph=uTime*.9-dot(root,vec2(.8,.6))*.32; float sw=sin(ph)+.4*sin(ph*2.3+1.); vec2 bend=vec2(.8,.6)*sw*.34+vec2(sin(uTime*1.7+root.x*2.),cos(uTime*1.4+root.y*2.))*.08+dir*(.22+.3*h.y);
        #if MODE==1
        bend*=.55; bend+=dir*.5;
        #endif
        vec3 w0=vec3(root.x,gy,root.y); vec3 pv=w0+vec3(0.,len*.5,0.)-uPlayer.xyz; float pr=uPlayer.w*1.5+.3; float pf=max(0.,1.-length(pv)/pr); bend+=normalize(pv.xz+1e-4)*pf*pf*1.8+uPlayerVel.xz*pf*.10;
        float bl=length(bend)+1e-4; float a=min(bl,1.35)*t; vec2 bd=bend/bl; float k=max(min(bl,1.35),.02);
        vec3 c=w0+vec3(bd.x*(1.-cos(a))/k,sin(a)/k,bd.y*(1.-cos(a))/k)*len-vec3(0.,.02,0.); vec3 tg=normalize(vec3(bd.x*sin(a),cos(a),bd.y*sin(a)));
        vec3 sd=normalize(cross(tg,normalize(vec3(dir.x,.3,dir.y)))); float far=1.+d*.075; c+=sd*position.x*wd*far*(1.-.75*t*t)*(MODE==1?1.-.4*t:1.);
        vW=c; vN=normalize(cross(sd,tg)+vec3(0.,.35,0.)); vT=t;
        #if MODE==0
        vec3 col=mix(srgb(0x3C5A22),srgb(0x86A63A),t*(.6+.6*h.x)); col=mix(col,srgb(0x9A7E48),step(.86,fract(h.y*7.+aB.w))*.8*t);
        #else
        float q=vnoise(p*.55+3.); vec3 col=q<.42?srgb(0x7A8A34):q<.6?srgb(0x9A5A6A):srgb(0xA07840); col=mix(col*.55,col*1.35,t); col=mix(vec3(.45),col,lf);
        #endif
        vC=vec4(col,.25+.75*t); gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
      fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      in vec3 vW, vN; in vec4 vC; in float vT; out vec4 o;
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=normalize(uCam-vW); n=normalize(n+vec3(0.,.6,0.)); Surf s; s.albedo=vC.rgb; s.n=n; s.rough=.55; s.metal=0.; s.ao=vC.a; s.trans=.8*vC.a; s.irid=0.; s.sheen=0.; s.emis=vec3(0.); o=vec4(applyWater(shade(s,vW,vec3(0.,1.,0.),ign(gl_FragCoord.xy)),vW),1.); }` })
    const mesh = new Mesh(geo, m); mesh.frustumCulled = false; const v = { x: 0, z: 0, w: 0, h: 0 }; return Object.assign(mesh, { fit(p: Vector3, cam?: PerspectiveCamera) { viewCells(p, cam, sp, R, v); o.set(v.x, v.z, v.w, 0); geo.instanceCount = v.w * v.h; if (!geo.instanceCount) mesh.visible = false } })
  }
  const D = Math.sqrt(density), grass = make(0, blades(7, 4, 3, .24), .40 / D, 38), turf = make(1, blades(9, 2, 5, .16), .36 / D, 17), group = new Group(), cover = tiles && makeCover(f, tiles, density); group.add(grass, turf); if (cover) group.add(cover.group)
  return { group, update(cam: Vector3, view: PerspectiveCamera | undefined = SEABED.view) {
    let g = 0, t = 0; for (let i = 0; i < 9; i++) { const a = i * .785, d = i ? 24 : 0, m = f.mask(cam.x + Math.cos(a) * d, cam.z + Math.sin(a) * d); g = Math.max(g, m[2]); const e = i ? 10 : 0; t = Math.max(t, f.mask(cam.x + Math.cos(a) * e, cam.z + Math.sin(a) * e)[0]) }
    const h = cam.y - f.at(cam.x, cam.z); grass.visible = g > .05 && h < 34 && cam.y < 3; turf.visible = t > .3 && h < 18 && cam.y < 2; if (grass.visible) grass.fit(cam, view); if (turf.visible) turf.fit(cam, view); cover?.update(cam, view) } }
}
