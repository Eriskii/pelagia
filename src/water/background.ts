import { GLSL3, LessEqualDepth, Mesh, ShaderMaterial } from 'three'
import { fsGeometry } from '../core/fsquad'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from './optics'
import { SKY_GLSL } from './env'

/** Open water (or sky) behind everything, drawn at the far plane. */
export function backgroundMesh() {
  const m = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...W }, depthWrite: false, depthFunc: LessEqualDepth,
    vertexShader: /* glsl */ `out vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=(inverse(viewMatrix)*vec4(v.xyz/v.w,0.)).xyz; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      ${SKY_GLSL}
      in vec3 vD; out vec4 o;
      void main(){ vec3 d=normalize(vD); vec3 c;
        if(uCam.y>0.){
          c=skyColor(vec3(d.x,max(d.y,.0),d.z),6);
          float s=dot(d,uSunAir); c+=uSunE*smoothstep(.99985,.99994,s)*mix(60.,6.,uNight);
          if(uNight>.05){ vec3 q=d*220.; vec3 h=hash33(floor(q)); float st=smoothstep(.10,.0,length(fract(q)-.5-(h-.5)*.6))*step(.93,h.x); c+=st*uNight*h.y*1.6*smoothstep(0.,.25,d.y)*(.7+.3*sin(uTime*3.+h.z*50.)); }
          if(d.y<0.) c=mix(c,uHorizon,1.);
        } else c=waterInf(uCam,d);
        o=vec4(c,1.); }`,
  })
  const mesh = new Mesh(fsGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 50
  return mesh
}
