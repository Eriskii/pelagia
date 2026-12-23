/** Shared GLSL: hashing, noise, small maths helpers. Prepended to nearly every shader. */
export const GLSL_NOISE = /* glsl */ `
#ifndef PI
#define PI 3.14159265359
#endif
#define sat(x) clamp(x, 0., 1.)

uvec3 pcg3(uvec3 v){
  v = v*1664525u + 1013904223u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  v ^= v >> 16u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  return v;
}
vec3 hash33(vec3 p){ return vec3(pcg3(uvec3(ivec3(floor(p)) + 32768)))*(1./4294967295.); }
vec3 hash32(vec2 p){ return hash33(vec3(p, 7.)); }
vec2 hash22(vec2 p){ return hash33(vec3(p, 3.)).xy; }
float hash12(vec2 p){ return hash33(vec3(p, 11.)).x; }
float hash13(vec3 p){ return hash33(p).x; }
float hash11(float p){ return hash33(vec3(p, 5., 9.)).x; }

float vnoise(vec3 p){
  vec3 i = floor(p), f = p - i; f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash13(i),              hash13(i+vec3(1,0,0)),f.x),
                 mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),
                 mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = p - i; f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y);
}
// gradient noise, roughly -1..1
float gnoise(vec3 p){
  vec3 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(hash33(i+o)*2.-1., f-o)
  float r = mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x), mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),
                mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x), mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z);
  #undef G
  return r*1.25;
}
const mat3 ROT3 = mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p, int oct){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*gnoise(p); p=ROT3*p*2.03; a*=.5; } return s; }
float fbm(vec2 p, int oct){ return fbm(vec3(p, 1.7), oct); }
float ridged(vec3 p, int oct){ float a=.5,s=0.; for(int i=0;i<oct;i++){ float n=1.-abs(gnoise(p)); s+=a*n*n; p=ROT3*p*2.03; a*=.5; } return s; }

// worley: x=F1, y=F2, z=cell id hash
vec3 worley(vec2 p, float jit){
  vec2 i=floor(p), f=p-i; float d1=9., d2=9., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y); vec3 h=hash32(i+g); vec2 r=g+.5+(h.xy-.5)*jit-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=h.z; } else if(d<d2) d2=d; }
  return vec3(sqrt(d1),sqrt(d2),id);
}
vec3 worley(vec3 p, float jit){
  vec3 i=floor(p), f=p-i; float d1=9., d2=9., id=0.;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 g=vec3(x,y,z); vec3 h=hash33(i+g); vec3 r=g+.5+(h-.5)*jit-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=fract(h.x*17.3+h.y*5.1); } else if(d<d2) d2=d; }
  return vec3(sqrt(d1),sqrt(d2),id);
}
float smin(float a,float b,float k){ float h=sat(.5+.5*(b-a)/k); return mix(b,a,h)-k*h*(1.-h); }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float sstep(float a,float b,float x){ return smoothstep(a,b,x); }
float band(float x,float c,float w,float s){ return smoothstep(c-w-s,c-w+s,x)*(1.-smoothstep(c+w-s,c+w+s,x)); }
float lin(float a,float b,float x){ return sat((x-a)/(b-a)); }
mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 hsv(float h,float s,float v){ vec3 k=sat(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.); return v*mix(vec3(1.),k,s); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float segd(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*sat(dot(pa,ba)/dot(ba,ba))); }
vec3 srgb(int h){ vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.; return pow(c, vec3(2.2)); }
`

/** Fullscreen triangle vertex shader (uses gl_VertexID via positions of a big tri). */
export const FS_VERT = /* glsl */ `
out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`
