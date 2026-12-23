import { GLSL3, LessEqualDepth, Mesh, ShaderMaterial } from 'three'
import { fsGeometry } from '../core/fsquad'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from './optics'

/** Open water (or sky) behind everything, drawn at the far plane. */
export function backgroundMesh() {
  const m = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...W }, depthWrite: false, depthFunc: LessEqualDepth,
    vertexShader: /* glsl */ `out vec3 vD; void main(){ gl_Position=vec4(position.xy,1.,1.); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=(inverse(viewMatrix)*vec4(v.xyz/v.w,0.)).xyz; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_WATER}
      // the painted sky, read with a smooth (B-spline) filter so its pixels never show
      vec3 skySoft(vec3 d){ vec2 R=vec2(textureSize(uSkyTex,0)), p=vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI)*R-.5, i=floor(p), f=p-i, f2=f*f, f3=f2*f;
        vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3, a=w0+w1, b=w2+w3; vec2 u=(i-.5+w1/a)/R, v=(i+1.5+w3/b)/R;
        return textureLod(uSkyTex,vec2(u.x,u.y),0.).rgb*a.x*a.y+textureLod(uSkyTex,vec2(v.x,u.y),0.).rgb*b.x*a.y+textureLod(uSkyTex,vec2(u.x,v.y),0.).rgb*a.x*b.y+textureLod(uSkyTex,vec2(v.x,v.y),0.).rgb*b.x*b.y; }
      in vec3 vD; out vec4 o;
      void main(){ vec3 d=normalize(vD); vec3 c;
        if(uCam.y>0.){
          vec3 e=normalize(vec3(d.x,max(d.y,.0015),d.z)); c=skySoft(e); float clear=smoothstep(1.35,.75,lum(c)/max(lum(mix(uHorizon,uZenith,1.-pow(1.-e.y,3.4))+uGlow*.02),1e-3));
          float s=dot(d,uSunAir); c+=uSunE*smoothstep(.99985,.99994,s)*mix(60.,6.,uNight);
          if(uNight>.05){ vec3 q=d*220.; vec3 h=hash33(floor(q)); float st=smoothstep(.10,.0,length(fract(q)-.5-(h-.5)*.6))*step(.93,h.x); c+=st*uNight*clear*h.y*1.6*smoothstep(0.,.25,d.y)*(.7+.3*sin(uTime*3.+h.z*50.)); }
          if(d.y<0.) c=mix(c,uHorizon,1.);
        } else c=waterInf(uCam,d);
        o=vec4(c,1.); }`,
  })
  const mesh = new Mesh(fsGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 50
  return mesh
}
