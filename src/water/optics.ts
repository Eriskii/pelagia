import { Vector2, Vector3, Vector4, Matrix4, Color, Texture } from 'three'

/**
 * One set of uniforms shared (by reference) by every material in the game.
 * Lighting under water is described by three RGB coefficients per metre:
 *   uC  beam extinction (how fast an object fades with distance)
 *   uKd diffuse attenuation (how fast daylight fades with depth)
 *   uB  scattering (how much light the water itself glows with)
 */
export const W = {
  uTime: { value: 0 },
  uCam: { value: new Vector3() },
  uSunDir: { value: new Vector3(0.25, 0.94, 0.2).normalize() },     // refracted, under water, points to sun
  uSunAir: { value: new Vector3(0.35, 0.8, 0.3).normalize() },      // above water
  uSunE: { value: new Vector3(3.1, 2.95, 2.6) },
  uAmbE: { value: new Vector3(0.55, 0.75, 0.95) },
  uC: { value: new Vector3(0.060, 0.0255, 0.0195) },
  uKd: { value: new Vector3(0.044, 0.0135, 0.0085) },
  uB: { value: new Vector3(0.00016, 0.00100, 0.00185) },
  uFloorBounce: { value: 0.35 },
  uCaustics: { value: null as Texture | null },
  uCausticAmt: { value: 1 },
  uWaves: { value: null as Texture | null },
  uWaveAmp: { value: 1 },
  uSkyTex: { value: null as Texture | null },
  uZenith: { value: new Vector3(0.10, 0.27, 0.66) },
  uHorizon: { value: new Vector3(0.55, 0.72, 0.92) },
  uGlow: { value: new Vector3(1.0, 0.86, 0.66) },
  uCloud: { value: 0.45 }, uWind: { value: new Vector2() },
  uNight: { value: 0 },
  uSh0: { value: null as Texture | null },
  uSh1: { value: null as Texture | null },
  uShM0: { value: new Matrix4() },
  uShM1: { value: new Matrix4() },
  uShOn: { value: 0 },
  uShTexel: { value: new Vector2(1 / 2048, 1 / 2048) },
  uPlayer: { value: new Vector4(0, -10, 0, 1) },          // xyz + radius: things sway away from the player
  uPlayerVel: { value: new Vector3() }, uCut: { value: 0 }, uLantern: { value: 0 },
  uPulse: { value: new Vector4(0, 0, 0, -1) },            // sonar pulse: origin + radius (<0 = off)
  uPulseCol: { value: new Color(0.4, 0.9, 1.0) },
  uRoom: { value: 0 }, uLamp: { value: [...Array(6)].map(() => new Vector4(0, -999, 0, 0)) }, uLampC: { value: [...Array(6)].map(() => new Vector3(1, .6, .3)) }, // indoors: lamps instead of a sky
}
export type WaterUniforms = typeof W

/** Declarations + functions. Needs GLSL_NOISE before it. */
export const GLSL_WATER = /* glsl */ `
uniform float uLantern, uTime, uFloorBounce, uCausticAmt, uWaveAmp, uCloud, uNight, uShOn;
uniform vec3 uCam, uSunDir, uSunAir, uSunE, uAmbE, uC, uKd, uB, uZenith, uHorizon, uGlow, uPlayerVel, uPulseCol;
uniform vec4 uPlayer, uPulse, uLamp[6]; uniform vec3 uLampC[6]; uniform float uRoom;
uniform sampler2D uCaustics, uWaves, uSkyTex;
uniform highp sampler2DShadow uSh0, uSh1;
uniform mat4 uShM0, uShM1;
uniform vec2 uShTexel;

vec3 downwell(float y){ return exp(uKd*min(y, 0.)); }

float hgPhase(float c, float g){ float g2=g*g; return (1.-g2)/pow(max(1.+g2-2.*g*c,1e-3),1.5); }

// light scattered toward the eye per metre of water just below the surface
vec3 scatterSrc(vec3 rd){
  float mu = dot(rd, uSunDir);
  float ph = .62 + .16*hgPhase(mu,.82) + .10*hgPhase(mu,.45);
  return uB*(uSunE*ph + uAmbE*1.4);
}
// light gathered from ro along rd over distance d (closed form for a daylight field fading with depth)
vec3 inscatter(vec3 ro, vec3 rd, float d){
  vec3 k = max(uC - uKd*rd.y, vec3(2e-3));
  return scatterSrc(rd)*downwell(ro.y)*(1.-exp(-k*d))/k;
}
// water radiance in a direction, looking at open water (no surface hit)
vec3 waterInf(vec3 ro, vec3 rd){
  float d = rd.y > 1e-3 ? min(-ro.y/rd.y, 400.) : 400.;
  return inscatter(ro, rd, max(d, 0.));
}
vec3 skySample(vec3 d){
  vec2 uv = vec2(atan(d.z, d.x)/(2.*PI)+.5, acos(clamp(d.y,-1.,1.))/PI);
  return textureLod(uSkyTex, uv, 0.).rgb;
}
vec3 skySampleL(vec3 d, float l){
  vec2 uv = vec2(atan(d.z, d.x)/(2.*PI)+.5, acos(clamp(d.y,-1.,1.))/PI);
  return textureLod(uSkyTex, uv, l).rgb;
}
// cheap environment for reflections: water glow + softened Snell's window overhead
vec3 envWater(vec3 p, vec3 rd, float rough){
  vec3 w = waterInf(p, rd);
  float win = smoothstep(.62-rough*.35, .74+rough*.35, rd.y);
  vec3 sky = (uAmbE*.9 + uSunE*.22*pow(max(dot(rd,uSunDir),0.), mix(60.,5.,rough)))*exp(uC*min(p.y,0.)*.55);
  return w + sky*win;
}
vec3 applyWater(vec3 col, vec3 wp){
  vec3 ro = uCam, v = wp-ro; float d = length(v); vec3 rd = v/max(d,1e-4);
  if (uRoom > .5) { float f = exp(-d*.055); return col*f + vec3(.20,.085,.035)*(1.-f)*.8; }
  if (ro.y > 0.) {
    if (wp.y > 0.) { float f = 1.-exp(-d*.0007); return mix(col, uHorizon, f); }
    float t = ro.y/max(-rd.y,1e-3); ro += rd*t; d = max(d-t,0.);
  } else if (wp.y > 0.) d = min(d, -ro.y/max(rd.y,1e-3));
  return col*exp(-uC*d) + inscatter(ro, rd, d);
}
vec3 waterT(vec3 wp){ // transmittance only (for additive things)
  if (uRoom > .5) return vec3(1.);
  vec3 ro=uCam, v=wp-ro; float d=length(v); vec3 rd=v/max(d,1e-4);
  if (ro.y > 0.) { if (wp.y>0.) return vec3(1.); d = max(d - ro.y/max(-rd.y,1e-3), 0.); }
  else if (wp.y > 0.) d = min(d, -ro.y/max(rd.y,1e-3));
  return exp(-uC*d);
}
vec2 causticUV(vec3 wp){ return wp.xz - uSunDir.xz/max(uSunDir.y,.25)*wp.y; }
const mat2 CROT = mat2(.8253,.5646,-.5646,.8253);
vec3 causticShape(vec3 a, vec3 b, float dep){ a=mix(a.ggg,a,.45); b=mix(b.ggg,b,.45);
  vec3 c = mix(sqrt(a*b), min(a,b)*1.45, .55)*1.12;
  float k = exp(-dep*.022)*smoothstep(0.,1.6,dep)*uCausticAmt;
  return mix(vec3(1.), c, k);
}
#ifndef WATER_VS
vec3 caustic(vec3 wp, float bias){ // for surfaces (uses derivatives)
  vec2 q = causticUV(wp); float dep = max(-wp.y,0.); float l = bias + dep*.035;
  return causticShape(texture(uCaustics, q*(1./13.), l).rgb, texture(uCaustics, CROT*q*(1./19.3)+.37, l).rgb, dep);
}
#endif
float causticL(vec3 wp, float lod){ // for ray marching
  vec2 q = causticUV(wp);
  float a = textureLod(uCaustics, q*(1./13.), lod).g, b = textureLod(uCaustics, CROT*q*(1./19.3)+.37, lod).g;
  return mix(sqrt(a*b), min(a,b)*1.45, .5)*1.1;
}
float shadowTap(vec3 wp, float soft, float n01){
  if (uShOn < .5) return 1.;
  vec4 h = uShM0*vec4(wp,1.); vec3 c = h.xyz;
  vec2 e = abs(c.xy-.5);
  float a = n01*6.2832; vec2 cs = vec2(cos(a), sin(a)); mat2 R = mat2(cs.x,cs.y,-cs.y,cs.x);
  vec2 o[5]; o[0]=vec2(0.); o[1]=vec2(.9,.2); o[2]=vec2(-.3,.8); o[3]=vec2(-.75,-.45); o[4]=vec2(.35,-.8);
  float s = 0.;
  if (max(e.x,e.y) < .48 && c.z < 1.) {
    for(int i=0;i<5;i++) s += texture(uSh0, vec3(c.xy + R*o[i]*uShTexel*soft, c.z));
    s*=.2;
    float edge = smoothstep(.42,.48,max(e.x,e.y));
    if (edge <= 0.) return s;
    vec3 c1 = (uShM1*vec4(wp,1.)).xyz;
    return mix(s, texture(uSh1, c1), edge);
  }
  vec3 c1 = (uShM1*vec4(wp,1.)).xyz; vec2 e1 = abs(c1.xy-.5);
  if (max(e1.x,e1.y) > .49 || c1.z > 1.) return 1.;
  for(int i=0;i<5;i++) s += texture(uSh1, vec3(c1.xy + R*o[i]*uShTexel*soft*.7, c1.z));
  return mix(s*.2, 1., smoothstep(.4,.49,max(e1.x,e1.y)));
}
float shadow1(vec3 wp){ // single tap, for ray marching
  if (uShOn < .5) return 1.;
  vec3 c = (uShM0*vec4(wp,1.)).xyz; vec2 e = abs(c.xy-.5);
  if (max(e.x,e.y) < .48) return texture(uSh0, c);
  c = (uShM1*vec4(wp,1.)).xyz; e = abs(c.xy-.5);
  return max(e.x,e.y) < .48 ? texture(uSh1, c) : 1.;
}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }

// ambient light arriving at a surface with normal n
vec3 ambientAt(vec3 p, vec3 n){
  vec3 dw = downwell(p.y);
  vec3 up = (uAmbE*1.0 + uSunE*.20)*dw;                       // from the bright surface above
  vec3 side = (uSunE*.55+uAmbE)*dw*(uB/uC)*2.4;               // glow of the surrounding water
  vec3 dn = side*.42 + up*uFloorBounce*.22*vec3(.95,1.,.8);
  float t = n.y*.5+.5;
  return mix(mix(dn, side, smoothstep(0.,.5,t)), up, t*t*t) ;
}
float ggx(float nh, float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-5); }

#ifndef WATER_VS
struct Surf { vec3 albedo; vec3 n; float rough; float metal; float ao; float trans; float irid; vec3 emis; float sheen; };

// Lamplight, for the one place in the sea that has a ceiling.
vec3 roomShade(Surf s, vec3 wp){
  vec3 V = normalize(uCam-wp); float nv = max(dot(s.n,V),1e-3), a = max(s.rough*s.rough,.012); vec3 F0 = mix(vec3(.04), s.albedo, s.metal), kd = s.albedo*(1.-s.metal);
  if (s.irid > .003) { float ph = nv*1.35 + s.irid*.7; vec3 film = .5+.5*cos(6.2832*(ph*vec3(1.,1.22,1.48)+vec3(.02,.36,.62))); F0 = mix(F0, F0*.35 + film*mix(.16,.85,s.metal), sat(s.irid)); }
  vec3 col = kd*mix(vec3(.15,.082,.055), vec3(.23,.17,.135), s.n.y*.5+.5)*s.ao;
  for (int i=0;i<6;i++) {
    vec3 l = uLamp[i].xyz-wp; float d2 = dot(l,l); l *= inversesqrt(max(d2,1e-5)); vec3 E = uLampC[i]*uLamp[i].w/(d2+.05); float nl = dot(s.n,l);
    col += kd*E*max((nl+.22)/1.22,0.)*mix(1.,s.ao,.65)*.32 + s.trans*s.albedo*E*max(-nl*.8+.22,0.)*.34;
    vec3 H = normalize(l+V); vec3 F = F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.)*(1.-s.rough*.7); col += F*min(ggx(max(dot(s.n,H),0.),a)*.25/mix(max(nl,0.)*nv,1.,a*.5+.02),16.)*max(nl,0.)*E*.30*mix(1.,s.ao,.5);
  }
  vec3 R = reflect(-V,s.n), env = mix(vec3(.05,.022,.012), vec3(.46,.26,.14), smoothstep(-.35,.95,R.y)); vec3 Fe = F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
  col += env*Fe*s.ao*(1.-.5*s.rough) + s.sheen*vec3(.30,.16,.09)*pow(1.-nv,3.)*.5;
  vec3 q = wp-uPlayer.xyz; if (q.y < 0.) { float r = max(uPlayer.w*.85,.03); col *= 1.-.5*exp(-dot(q.xz,q.xz)/(r*r))*smoothstep(-r*3.,-r*.3,q.y)*smoothstep(.4,.9,s.n.y); }
  return col + s.emis;
}
// Full lighting for anything opaque in or above the water.
vec3 shade(Surf s, vec3 wp, vec3 ng, float dither){
  if (uRoom > .5) return roomShade(s, wp);
  vec3 V = normalize(uCam-wp); vec3 L = wp.y>0. ? uSunAir : uSunDir;
  float under = wp.y>0. ? 0. : 1.;
  float nl = dot(s.n,L), nv = max(dot(s.n,V),1e-3);
  float sh = shadowTap(wp + ng*.02, 2.2 + min(-wp.y,60.)*.05*under, dither);
  vec3 cau = under>.5 ? caustic(wp, 0.) : vec3(1.);
  vec3 sun = uSunE*(under>.5 ? downwell(wp.y)*1.35 : vec3(1.4,1.3,1.2))*cau*sh;
  float wrap = .18;
  float diff = max((nl+wrap)/(1.+wrap),0.);
  vec3 F0 = mix(vec3(.028), s.albedo, s.metal);
  // thin-film shimmer: hue slides with viewing angle
  if (s.irid > .003) {
    float ph = nv*1.35 + s.irid*.7;
    vec3 film = .5+.5*cos(6.2832*(ph*vec3(1.,1.22,1.48)+vec3(.02,.36,.62)));
    F0 = mix(F0, F0*.35 + film*mix(.18,.85,s.metal), sat(s.irid));
  }
  vec3 H = normalize(L+V); float a = max(s.rough*s.rough,.004);
  float nh = max(dot(s.n,H),0.), vh = max(dot(V,H),0.);
  vec3 F = F0 + (1.-F0)*pow(1.-vh,5.)*(1.-s.rough*.7);
  float vis = .25/mix(max(nl,.0)*nv, 1., a*.5+.02);
  vec3 spec = F*min(ggx(nh,a)*vis, 24.)*max(nl,0.);
  vec3 kd = s.albedo*(1.-s.metal);
  vec3 col = kd*sun*diff*(1./PI)*3.;
  // light passing through thin tissue (fins, blades)
  float back = max(-nl*.8+.2,0.) + .35*pow(max(dot(-V,L),0.),3.);
  col += s.trans*sun*back*s.albedo*(.35+.65*sqrt(max(s.albedo,0.)))*.9;
  col += spec*sun;
  vec3 amb = ambientAt(wp, s.n);
  if (under<.5) amb = mix(uHorizon*.45, uZenith*1.6+uAmbE*.6, s.n.y*.5+.5);
  col += kd*amb*s.ao + s.trans*s.albedo*ambientAt(wp,-s.n)*.35;
  vec3 R = reflect(-V, s.n);
  vec3 env = under>.5 ? envWater(wp, R, s.rough) : skySampleL(vec3(R.x,abs(R.y),R.z), 2.+s.rough*4.);
  vec3 Fe = F0 + (max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
  col += env*Fe*mix(1.,s.ao,.7)*(1.-.55*s.rough);
  // soft sheen on velvety skin at grazing angles
  col += s.sheen*amb*pow(1.-nv,3.)*.5;
  col += s.emis;
  if (uLantern > .01) { // in the dark the player carries a little light of its own
    vec3 l = uPlayer.xyz + vec3(0., .8 + uPlayer.w*1.2, 0.) + (uCam-uPlayer.xyz)*.25 - wp; float d2 = dot(l,l), d = sqrt(d2); l /= max(d,1e-3); float r = 4.2 + uPlayer.w*1.6; vec3 E = vec3(.86,.97,1.)*exp(-d*vec3(.10,.045,.040))*uLantern*2.3/(1.+d2/(r*r)); vec3 h = normalize(l+V);
    col += kd*E*max((dot(s.n,l)+.15)/1.15,0.)*mix(1.,s.ao,.6) + F0*min(ggx(max(dot(s.n,h),0.),a)*.25,6.)*max(dot(s.n,l),0.)*E + s.trans*s.albedo*E*.25; }
  // sonar pulse washing over things
  if (uPulse.w > 0.) { float r = abs(length(wp-uPulse.xyz)-uPulse.w); col += uPulseCol*exp(-r*r*1.4)*.5*exp(-uPulse.w*.04)*(.3+s.albedo); }
  return col;
}
// perturb a geometric normal with tangent-space slopes, tangent frame from derivatives
vec3 perturb(vec3 n, vec3 wp, vec2 uv, vec2 slope){
  vec3 dp1=dFdx(wp), dp2=dFdy(wp); vec2 du1=dFdx(uv), du2=dFdy(uv);
  vec3 p2=cross(dp2,n), p1=cross(n,dp1);
  vec3 T=p2*du1.x+p1*du2.x, B=p2*du1.y+p1*du2.y;
  float lt=length(T), lb=length(B);
  if (lt<1e-12||lb<1e-12) return n;
  return normalize(n + slope.x*T/lt + slope.y*B/lb);
}
#endif
`
