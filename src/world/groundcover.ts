import { Float32BufferAttribute, DoubleSide, GLSL3, Group, InstancedBufferGeometry, Mesh, NoBlending, PerspectiveCamera, ShaderMaterial, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { GLSL_FIELD, type Field } from './height'
import { GLSL_GROUND } from './ground'
import { GLSL_LIFE, LIFE } from './terrain'
import { Prop, f3, n3, rng, v3, type V3 } from './meshing'
import type { Tiles } from './tiles'

/** The patch of a camera-centred grid that can be seen: returns first cell and size, so nothing is spent on what is behind you. */
export function viewCells(p: Vector3, cam: PerspectiveCamera | undefined, sp: number, R: number, o: { x: number; z: number; w: number; h: number }) {
  const cx = Math.floor(p.x / sp), cz = Math.floor(p.z / sp), n = Math.ceil(R / sp); let x0 = -n, x1 = n, z0 = -n, z1 = n
  if (cam) { // bounding box, on the ground, of the view cone cut off at R (padded for blades and stones that lean in)
    cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect; let ax = 0, bx = 0, az = 0, bz = 0
    if (Math.abs(e[9]) < .75) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const dx = e[0] * tx * sx + e[4] * ty * sy - e[8], dz = e[2] * tx * sx + e[6] * ty * sy - e[10], l = Math.hypot(dx, dz) || 1, k = R * 1.25 / l; ax = Math.min(ax, dx * k); bx = Math.max(bx, dx * k); az = Math.min(az, dz * k); bz = Math.max(bz, dz * k) } else { ax = az = -R; bx = bz = R }
    const pad = 1.2; x0 = Math.max(-n, Math.floor((ax - pad) / sp)); x1 = Math.min(n, Math.ceil((bx + pad) / sp)); z0 = Math.max(-n, Math.floor((az - pad) / sp)); z1 = Math.min(n, Math.ceil((bz + pad) / sp)) }
  o.x = cx + x0; o.z = cz + z0; o.w = x1 - x0; o.h = z1 - z0; return o
}

const pebble = () => { const o = new Prop(); o.sheet(9, 13, (u, v) => { const th = .05 + u * (Math.PI - .1), a = v * Math.PI * 2, d: V3 = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)], k = .5; return [d[0] * k * 1.25, d[1] * k * .72, d[2] * k] }, () => [1, 1, 1], { flip: true }); return o }
/** A snapped length of staghorn, with a stub where a branch broke away. */
const stick = () => { const o = new Prop(), r = rng(5); const p: V3[] = [[-.5, 0, 0], [-.18, .035, .05], [.16, .02, -.02], [.5, .05, .03]]; o.tube(p, t => .066 * (1.1 - .35 * t), 6, t => [.9 + .1 * t, .9 + .1 * t, .9 + .1 * t], { lump: (t, a) => .12 * Math.sin(a * 2 + t * 9) }); o.tube([p[1], v3.add(p[1], [.12, .10, .13]), v3.add(p[1], [.21, .17, .25])], t => .046 * (1.1 - .3 * t), 5, () => [1, 1, 1]); o.tube([[-.499, 0, 0], [-.505, 0, 0]], () => .06, 6, () => [1.5, 1.45, 1.4]); void r; return o }
/** Half a cockle shell, lying as it fell. */
export const shell = () => { const o = new Prop(); o.sheet(7, 18, (u0, v) => { const u = .05 + .95 * u0, a = (v - .5) * 2.75, rib = 1 + .035 * Math.cos(v * 74) * u, k = u * .5 * rib * (1 - .16 * Math.abs(v - .5)), h = .21 * Math.sin(Math.min(u * 1.12, 1) * Math.PI * .62) * (1 - .5 * Math.pow(Math.abs(v - .5) * 2, 2)) * (1 - .72 * u); return [Math.sin(a) * k, h * rib + .02, Math.cos(a) * k - .22] }, (u, v) => { const b = .80 + .2 * Math.cos(v * 74) + .12 * Math.sin(u * 34); return [b, b, b] }, { flip: true }); return o }
/** Button corals, tunicates and baby sponges: a cushion of knobs on bare rock. */
const cushion = () => { const o = new Prop(), r = rng(9); for (let i = 0; i < 9; i++) { const a = i * 2.39996, k = Math.sqrt(i / 9) * .40, R = r.range(.12, .20) * (1 - k * .5), h = r.range(.10, .24); o.tube([[Math.cos(a) * k, -.06, Math.sin(a) * k], [Math.cos(a) * k * 1.05, h * .6, Math.sin(a) * k * 1.05], [Math.cos(a) * k * 1.1, h, Math.sin(a) * k * 1.1]], t => R * (.72 + .5 * t - .35 * t * t * t), 7, t => { const q = .5 + .75 * t; return t > .9 ? [.55, .5, .5] : [q, q, q] }) } void n3; return o }

interface Kind { id: number; geo: Prop; sp: number; R: number }
/** Loose things on the bottom, laid out by the GPU on a grid that follows the camera: stones, broken coral, shells, small life on the rock. */
export function makeCover(f: Field, t: Tiles, density: number) {
  const D = Math.sqrt(density), kinds: Kind[] = [{ id: 0, geo: pebble(), sp: .42 / D, R: 15 }, { id: 1, geo: stick(), sp: .30 / D, R: 10.5 }, { id: 2, geo: shell(), sp: .95 / D, R: 10 }, { id: 3, geo: cushion(), sp: .40 / D, R: 11 }], group = new Group(), o = { x: 0, z: 0, w: 0, h: 0 }
  const list = kinds.map(k => {
    const src = k.geo.build(), g = new InstancedBufferGeometry(); g.index = src.index; for (const a of ['position', 'normal', 'aCol']) g.setAttribute(a, src.attributes[a]); void Float32BufferAttribute; const u = new Vector4(), v = new Vector4(k.sp, k.R, 0, 0)
    const m = new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, blending: NoBlending, defines: { MODE: k.id }, uniforms: { ...W, ...LIFE, uHT: { value: f.hTex }, uNT: { value: f.nTex }, uMT: { value: f.mTex }, uRA: { value: f.rel.a }, uTA: { value: t.rock.a }, uG: { value: u }, uS: { value: v } },
      vertexShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform vec3 uCam; uniform vec4 uG,uS; in vec4 aCol; out vec3 vW,vN,vO; out vec4 vC; flat out float vK;
      ${GLSL_FIELD}
      ${GLSL_GROUND}
      ${GLSL_LIFE}
      vec3 at(vec2 p,vec2 g,vec4 m,float d){ float b=fieldH(p); return vec3(p.x,b,p.y)+groundOff(p,b,g,m.r,m.b*2.-1.,d,-1.); }
      void main(){
        gl_Position=vec4(2.,2.,2.,1.); int w=int(uG.z); vec2 cell=uG.xy+vec2(gl_InstanceID%w,gl_InstanceID/w); vec3 h=hash32(cell+float(MODE)*517.), e=hash32(cell+float(MODE)*517.+91.); vec2 p=(cell+h.xy)*uS.x; float d=distance(p,uCam.xz), edge=1.-smoothstep(uS.y*.55,uS.y*.96,d); if(edge<=0.) return;
        vec2 uv=fieldUV(p); vec4 mt=textureLod(uMT,uv,0.); float b=fieldH(p); vec4 cp=viewMatrix*vec4(p.x,b,p.y,1.); if(cp.z>1.) return; float pl=abs(mt.b*2.-1.); vec2 g=textureLod(uNT,uv,0.).xy; float sl=length(g);
        // broken things gather where rock meets sand, and in drifts
        float pat=smoothstep(.30,.72,vnoise(p*.43+3.)); float drift=smoothstep(.42,.72,vnoise(p*.17)*.7+vnoise(p*.61+9.)*.3), foot=smoothstep(.03,.16,mt.r)*(1.-smoothstep(.45,.75,mt.r)); float keep, s;
        #if MODE==0
        keep=foot*.80*pat+drift*.16+.015+.10*mt.r; s=mix(.03,.20,pow(e.x,3.6))*(1.+.7*foot);
        #elif MODE==1
        keep=(foot*mix(.35,1.,pat)*.9+drift*.38*smoothstep(.0,.2,mt.g+mt.r*.5+.06)+.012+mt.g*.10)*smoothstep(-60.,-45.,b)*(1.-smoothstep(-2.5,-1.,b)); s=mix(.06,.21,e.x*e.x);
        #elif MODE==2
        keep=.10+.30*drift; s=mix(.03,.115,pow(e.x,2.4)); 
        #else
        keep=smoothstep(.5,.8,mt.r)*mix(.10,.62,mt.g)*smoothstep(.35,.7,vnoise(p*.55+31.)); s=mix(.05,.17,e.x*e.x);
        #endif
        if(h.z>keep*(1.-smoothstep(.9,1.6,sl)*(MODE==3?.5:1.))||b>-.35) return;
        vec3 o=at(p,g,mt,d); const float E=.09; vec3 ax=at(p+vec2(E,0.),g,mt,d)-o, az=at(p+vec2(0.,E),g,mt,d)-o; vec3 n=normalize(cross(az,ax)); if(MODE<3&&n.y<.62) return;
        s*=edge; float a=h.x*77.+e.y*6.283, c=cos(a), q=sin(a); vec3 x=normalize(cross(vec3(0.,0.,1.),n)), z=cross(x,n); vec3 X=x*c+z*q, Z=z*c-x*q; 
        #if MODE==0
        float tl=(e.z-.5)*1.1; vec3 n2=normalize(n+X*tl); Z=normalize(cross(X,n2)); X=cross(n2,Z); n=n2; o+=n*s*.10; vec3 sc=vec3(1.,mix(.7,1.25,e.y),1.);
        #elif MODE==1
        float tl=(e.z-.5)*.7; vec3 n2=normalize(n+X*tl); X=normalize(cross(n2,Z)); n=n2; o+=n*s*.035; vec3 sc=vec3(1.);
        #elif MODE==2
        if(e.y>.72){ n=-n; X=-X; o-=n*s*.20; } vec3 n2=normalize(n+Z*(e.z-.5)*.8); Z=normalize(cross(X,n2)); n=n2; o-=n*s*.03; vec3 sc=vec3(1.);
        #else
        vec3 sc=vec3(1.,mix(.6,1.3,e.y),1.);
        #endif
        vec3 q0=position; vec3 nn0=normal;
        #if MODE==0
        { vec3 dr=normalize(position); float w1=vnoise(dr*1.35+e*31.), w2=vnoise(dr*3.1+e*17.); q0*=.62+.62*w1+.26*w2; for(int i=0;i<3;i++){ vec3 pn=normalize(hash33(vec3(cell,float(i)*7.+3.))-.5); float over=dot(q0,pn)-.30; if(over>0.){ q0-=pn*over*.85; nn0=normalize(mix(nn0,pn,.8)); } } }
        #endif
        vec3 v=q0*sc*s; vW=o+X*v.x+n*v.y+Z*v.z; vec3 nn=nn0/sc; vN=normalize(X*nn.x+n*nn.y+Z*nn.z); vO=position*s+e*7.; vK=e.z;
        #if MODE==0
        vec3 col=e.y<.55?mix(srgb(0x7E7460),srgb(0xB5A98E),e.z):e.y<.8?mix(srgb(0x8A6470),srgb(0xB08C94),e.z):mix(srgb(0x4E4A40),srgb(0x6E6858),e.z);
        #elif MODE==1
        vec3 col=e.y<.55?mix(srgb(0xC9BEA6),srgb(0xE9E0CC),e.z):e.y<.75?mix(srgb(0x9C7480),srgb(0xBE9A9E),e.z):mix(srgb(0x7A7258),srgb(0xA39878),e.z);
        #elif MODE==2
        vec3 col=e.z<.4?srgb(0xF1E8D8):e.z<.6?srgb(0xDDA88C):e.z<.75?srgb(0xC98A72):e.z<.9?srgb(0xE6D3A8):srgb(0xB9A3C0);
        #else
        vec3 col=e.z<.18?srgb(0xE08A2C):e.z<.34?srgb(0x8E4FA0):e.z<.50?srgb(0x5C9A5A):e.z<.64?srgb(0xD8B23C):e.z<.78?srgb(0xC24A3A):e.z<.9?srgb(0x3E7FA8):srgb(0xD87FA0); col=mix(vec3(lum(col))*1.1+.12,col*mix(.7,1.1,e.y),lifeAt(p).x);
        #endif
        float up=dot(vW-o,n)/s; vC=vec4(col*aCol.rgb,mix(.38,1.,smoothstep(-.05,.35,up))*textureLod(uNT,uv,0.).z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
      fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      uniform sampler2D uTA; in vec3 vW,vN,vO; in vec4 vC; flat in float vK; out vec4 o;
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 a=abs(n); vec2 u=a.y>a.x&&a.y>a.z?vO.xz:a.x>a.z?vO.zy:vO.xy; float t=texture(uTA,u*2.3).a, t2=texture(uTA,u*.9).a; vec3 c=vC.rgb; float r=.88;
        #if MODE==0
        vec3 tx=texture(uTA,u*.8).rgb; c=mix(c*(.35+.75*t+.35*t2),tx*tx*(.7+.8*t),.62); vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(fn,n)<0.) fn=-fn; n=normalize(mix(n,fn,.45)); vec3 dx=dFdx(vW), dy=dFdy(vW); n=normalize(n-(dFdx(t)*dx/max(dot(dx,dx),1e-9)+dFdy(t)*dy/max(dot(dy,dy),1e-9))*.010);
        #elif MODE==1
        c*=.62+.65*t;
        #elif MODE==2
        c*=.8+.35*t; r=.45;
        #else
        c*=.7+.5*t; r=.6;
        #endif
        Surf s; s.albedo=c; s.n=n; s.rough=r; s.metal=0.; s.ao=vC.a; s.trans=MODE==3?.25:0.; s.irid=0.; s.sheen=0.; s.emis=MODE==3?c*.05*uAmbE.b*downwell(vW.y).b*2.:vec3(0.); o=vec4(applyWater(shade(s,vW,normalize(vN),ign(gl_FragCoord.xy)),vW),1.); }` })
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh); return { k, g, u, mesh }
  })
  return { group, update(p: Vector3, cam?: PerspectiveCamera) {
    const h = p.y - f.at(p.x, p.z), m = f.mask(p.x, p.z)[0]; void m
    for (const { k, g, u, mesh } of list) { mesh.visible = h < k.R && p.y < 1; if (!mesh.visible) continue; viewCells(p, cam, k.sp, k.R, o); u.set(o.x, o.z, o.w, 0); g.instanceCount = o.w * o.h; if (!g.instanceCount) mesh.visible = false } } }
}
