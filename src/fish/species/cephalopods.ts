import type { Species } from '../registry'
import { MeshBuilder, PART, finSheet, v3, type Rect, type V3 } from '../kit/builder'
import { armRing, hose, levelEye, loft, oral, web } from '../kit/arms'
import { CELL } from '../kit/shell'
import { curve, fbm2, lerp, noise2, ridged2, smooth } from '../../core/math'

const PI = Math.PI
const g = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))
/** Rounds the corners off a fin's outline and closes both ends. */
const finOutline = (F: (t: number) => number) => (t: number) => { const c = Math.min(1, Math.max(0, t)); let w = 0; for (let i = -3; i <= 3; i++) w += F(Math.min(1, Math.max(0, c + i * .028))); return w / 7 * Math.sqrt(Math.min(1, c * 16, (1 - c) * 16)) + 1e-4 }
const cnt = (q: number) => { const s = q < .03 ? 0 : Math.sqrt(q); return (k: number, lo: number) => Math.max(lo, Math.round(k * s)) }

/** Shared by every painter here: skin cells, pupils and suckers. */
const PAINT = /* glsl */ `${CELL}
vec2 beadsC(vec3 P, float f, float share){ vec3 w=cell(P*f,.85); float r=.20+.20*fract(w.z*17.3); return vec2(step(1.-share,w.z)*smoothstep(r,r*.55,w.x),w.z); }
float fineF(vec3 q){ return smoothstep(1.05,.40,length(fwidth(q))); }
/** Ink sacs too small to count: x how much of the skin they cover here, y which of three inks. Fades to an even tint before it can shimmer. */
vec2 stipple(vec3 P, float f, float keep){ vec3 q=P*f; vec3 w=cell(q,.95); return vec2(mix(.30*keep,smoothstep(.40,.20,w.x)*step(1.-keep,w.z),fineF(q*.7)),fract(w.z*13.7)); }
float dots(vec3 p, float r, float keep){ vec3 w=cell(p,.9); return smoothstep(r,r*.6,w.x)*step(1.-keep,w.z); }
void cupPaint(Pt p, inout Sk k, vec3 rim, vec3 cup){ float r=p.arc; float an=atan(p.uv.y,p.uv.x); k.col=mix(cup,rim,smoothstep(.30,.62,r)); k.col=mix(k.col,rim*.75,smoothstep(.72,.95,r)*.5); k.ao=mix(.55,1.,smoothstep(.1,.6,r)); k.rough=.34; k.h=0.; k.trans=.25; }
void oralPaint(Pt p, inout Sk k, vec3 flesh){ float r=p.a; k.col=mix(vec3(.012,.008,.007),flesh*(.75+.35*fbm(p.p*90.,3)),smoothstep(.12,.24,r)); k.col*=1.-.35*pow(.5+.5*sin(p.b*6.28318*18.),2.)*smoothstep(.22,.34,r)*smoothstep(.62,.46,r); k.ao=mix(.35,1.,smoothstep(.05,.45,r)); k.rough=.4; k.h=0.; }
`

// ------------------------------------------------------------------ day octopus (and, with other proportions, the blue-ringed one)
const O = { body: [0, .505, .62, 1] as Rect, a: [0, .255, 1, .495] as Rect, b: [0, .005, 1, .245] as Rect, web: [.63, .76, 1, 1] as Rect, webI: [.63, .505, .77, .75] as Rect, suck: [.78, .505, .86, .66] as Rect, eye: [.87, .505, .995, .75] as Rect, siph: [.78, .67, .815, .75] as Rect, mouth: [.82, .67, .86, .75] as Rect }
interface OctoSpec { seed: number; wrinkle: number; mantle: [number, number][]; apex: number; arm: number; r0: number; eye: number; eyeUp: number; sucker: number; webT: number }
const DAY: OctoSpec = { seed: 1, wrinkle: 1, mantle: [[0, .044], [.05, .060], [.10, .068], [.20, .065], [.29, .052], [.36, .055], [.48, .082], [.62, .101], [.76, .098], [.88, .074], [.96, .042], [1, .004]], apex: .485, arm: .66, r0: .0245, eye: .0165, eyeUp: 1.02, sucker: 25, webT: .17 }
const RING: OctoSpec = { seed: 5, wrinkle: .7, mantle: [[0, .055], [.05, .074], [.10, .083], [.20, .080], [.29, .066], [.36, .070], [.48, .098], [.62, .116], [.76, .108], [.88, .072], [.96, .036], [1, .003]], apex: .50, arm: .56, r0: .0285, eye: .0200, eyeUp: 1.05, sucker: 17, webT: .20 }
const NECK = .18
function octopus(S: OctoSpec, q = 1) {
  const b = new MeshBuilder(), n = cnt(q), W = curve(S.mantle), z0 = .128, tiny = q < .03, ringR = W(.1) - S.r0 * .98
  const ez = .205, et = (ez - z0) / (S.apex - z0)
  const body = loft({
    z: t => z0 + (S.apex - z0) * t, cy: t => .010 * smooth(.3, .6, t) + .004 * g(t, .2, .1), ex: () => .96,
    r: t => { const w = W(t); return [w * lerp(1, 1.04, smooth(.35, .6, t)), w * lerp(.92, .88, smooth(.3, .6, t)), w * lerp(.90, .96, smooth(.3, .6, t))] },
    disp: (p, t, phi) => {
      let d = 0; const a = Math.abs(phi), cx = Math.cos(phi), sx = Math.sin(phi), man = smooth(.33, .5, t)
      const e = Math.hypot((t - et) / .105, (a - S.eyeUp) / .52); d += .0235 * (W(.2) / .064) * Math.exp(-(e ** 2.4) * 1.1)                                    // eye turrets
      d -= .007 * g(t, et, .06) * g(a, 0, .30)                                                                                             // hollow between them
      { const w = W(t), ex = Math.hypot((t - et) * (S.apex - z0), (a - S.eyeUp - .13) * w * 1.05) / S.eye; d += .0052 * g(ex, 1.22, .22) - .0030 * g(ex, 1.75, .22) }   // lids
      d += S.wrinkle * man * (.0075 * fbm2(cx * 2.1 + t * 5 + S.seed, sx * 2.1 - t * 4, 4) + .0042 * (ridged2(cx * 3.4 + t * 9, sx * 3.4 + S.seed - t * 7, 4) - .5)) * (1 - smooth(.90, 1, t)) // loose, folded sack
      d += S.wrinkle * (1 - man) * .0024 * fbm2(cx * 4 + t * 16, sx * 4 - t * 9 + S.seed, 3)
      d -= .0065 * g(t, .325, .022) * smooth(1.7, 2.3, a)                                                                                   // mantle opening on the belly side
      d += .0050 * g(t, .365, .030) * smooth(1.6, 2.4, a)
      for (const [tt, aa, h] of [[.60, .62, .011], [.72, 1.5, .009], [.50, 1.55, .008], [.82, .55, .008], [.66, 2.4, .006], [.86, 1.7, .007]] as const) d += S.wrinkle * h * Math.exp(-(((t - tt) / .020) ** 2) - (((a - aa) / .17) ** 2)) // soft horns it can raise
      return d
    },
  })
  body.mesh(b, n(80, 6), n(88, 5), O.body, 1)
  // underside: the mouth sits in the middle of the ring
  if (!tiny) b.grid(n(12, 2), n(40, 6), (u, v) => { const th = v * 2 * PI, w = W(0) * u, beak = .010 * Math.exp(-((u / .20) ** 2)) - .006 * g(u, .30, .10); return { p: [Math.cos(th) * w, Math.sin(th) * w * .91, z0 - .0015 - beak - .004 * (1 - u * u)], uv: [lerp(O.mouth[0], O.mouth[2], .5 + .49 * Math.cos(th) * u), lerp(O.mouth[1], O.mouth[3], .5 + .49 * Math.sin(th) * u)], part: PART.body, pt: [u, v, 3, 1] } }, { wrapV: true, flip: true })
  if (!tiny) for (const sd of [1, -1]) { const ph = sd * S.eyeUp, c = body.surf(et, ph), nn = body.normal(et, ph), out = v3.norm([sd * .93, .30, -.06]); levelEye(b, v3.mad(v3.mad(c, nn, -.0085 * S.eye / .0165), out, .0015), out, S.eye, .62, O.eye, n(34, 6)) }
  // siphon, bent forward under the head
  if (q > .04) hose(b, t => [.008 + .016 * t, -W(.33) * .66 - .032 * t - .002 * t * t, .240 - .016 * t - .046 * t * t], t => .0185 * (1 - .48 * t), [1, 0, 0], n(16, 4), n(20, 5), O.siph, 2)
  const az = (i: number) => PI / 8 + i * PI / 4
  if (tiny) armRing(b, { n: 4, ring: ringR * .8, z: .150, dir: -1, L: () => S.arm * .8, r0: S.r0 * 1.7, prof: t => 1 - t * .95, az: i => i * PI / 2 + PI / 4, rects: [O.a] }, 3, 3, 0)
  else armRing(b, {
    n: 8, ring: ringR, z: .178, dir: -1, L: () => S.arm + .026, r0: S.r0, az, rects: [O.a, O.b],
    prof: curve([[0, .22], [.035, .66], [.07, .93], [.10, 1], [.2, .86], [.4, .62], [.6, .40], [.8, .20], [.93, .085], [1, .030]]), shape: () => [1.0, .94],
    suck: { n: S.sucker, rows: 2, t0: .095, t1: .95, size: t => lerp(.40, .46, smooth(0, .3, t)), gap: .92, rect: O.suck },
  }, n(56, 5), n(16, 4), q >= .6 ? 8 : q >= .28 ? 6 : 0, q >= .6 ? 1 : .62)
  if (q > .04) web(b, { ring: ringR, z: .178, L: S.arm + .026, r0: S.r0, az0: PI / 8, edge: f => (S.webT + .035) * (1 - .42 * Math.sqrt(4 * f * (1 - f))), off: (t, f) => lerp(.015, -.006, smooth(.03, .15, t)) + .004 * Math.sin(f * PI), thick: t => .0034 * (1 - .5 * t / S.webT), outer: O.web, inner: O.webI }, n(12, 2), n(10, 2))
  return b.build()
}
const octoPaint = /* glsl */ `#define OCELLUS 0.
${PAINT}
void paint(Pt p, inout Sk k){
  if(p.part==0) p.arc=floor(p.arc+.5); else p.side=floor(p.side+.5); // whole-number codes, whatever interpolation did to them
  vec3 P=p.p; float sd=uSeed*3.7; float n1=fbm(P*13.+sd,5), n2=fbm(P*46.+sd,4), n3=fbm(P*150.+sd,3);
  if(p.part==7){ // golden iris, black bar pupil that sags a little in the middle
    vec2 q=vec2(p.a,p.b); float r=length(q), an=atan(q.y,q.x); vec3 ir=mix(vec3(.36,.17,.030),vec3(.74,.47,.13),vnoise(vec2(an*9.,r*7.))*.8); ir*=.55+.6*smoothstep(.2,.8,r); ir=mix(ir,vec3(.20,.07,.02),smoothstep(.45,.8,vnoise(vec2(an*22.,r*3.)))*.55);
    float bar=smoothstep(.60,.70,length(vec2(q.x*1.02,(q.y+.03+.10*q.x*q.x)*3.0))); k.col=mix(vec3(.0018),ir,bar); k.col=mix(k.col,vec3(.05,.022,.012),smoothstep(.80,.97,r)); k.rough=.05; k.h=0.; k.ao=1.-.55*smoothstep(.86,1.1,r); return; }
  if(p.side==2.){ cupPaint(p,k,vec3(.86,.74,.62),vec3(.42,.24,.17)); return; }
  bool arm=p.part==9&&p.side==0.; float oral=0., v=abs(p.b-.5)*2.; if(arm) oral=smoothstep(.62,.80,v); if(p.part==9&&p.side<0.) oral=1.;
  // skin is a mosaic of tiny raised patches with dark grooves, darker blotches and pale spots on top
  float sc=arm?mix(205.,330.,smoothstep(.1,1.,p.a)):205.; vec3 w=cell(P*sc+sd+.35*n3,.95), w2=cell(P*34.+sd+3.+.5*n2,.95); float patch_=smoothstep(.0,.34,w.y-w.x), big=smoothstep(.0,.22,w2.y-w2.x); float fold=ridged(P*vec3(17.,17.,12.)+sd,4); vec2 st=stipple(P+sd,arm?430.:390.,.62);
  vec3 deep=vec3(.060,.022,.011), rus=vec3(.235,.092,.038), tan_=vec3(.50,.315,.175), cream=vec3(.74,.62,.46);
  float m=n1*1.1+n2*.45; vec3 c=mix(rus,deep,smoothstep(-.05,.30,m)); c=mix(c,tan_,smoothstep(.02,.34,-m+.06*(w2.z-.5))*.80); c*=mix(.86,1.04,patch_)*(.93+.14*w.z); c*=mix(.93,1.,big); c*=.84+.26*fold; c=mix(c,st.y<.45?deep:st.y<.8?rus*1.5:vec3(.62,.40,.12),st.x*.42);
  float pap=0.; { vec3 w3=cell(P*21.+sd+9.,.8); pap=smoothstep(.20,.0,w3.x)*step(.45,w3.z); c=mix(c,cream*.8,pap*.35); k.h+=.0044*pap*pap; vec3 w4=cell(P*62.+sd+5.,.9); float pp=smoothstep(.34,.0,w4.x)*step(.55,w4.z); k.h+=.0017*pp*pp; c=mix(c,tan_*1.1,pp*.30); }
  float spots=dots(P*30.+sd,.19,.42); c=mix(c,cream,spots*.55);
  k.h+=.00042*sqrt(sat(1.-w.x*1.3))*(.5+.7*w.z)+.00030*big+.0003*n3+.0013*fold; k.ao*=mix(.82,1.,smoothstep(.1,.5,fold)); k.rough=mix(.50,.36,patch_)+.08*n2; k.trans=.08;
  if(p.part==0){
    if(p.arc==3.){ float r=p.a; k.col=mix(vec3(.012,.008,.007),mix(vec3(.60,.36,.28),vec3(.44,.24,.18),n2+.5),smoothstep(.12,.26,r)); k.h=.0005*sin(p.b*6.283*22.)*smoothstep(.2,.4,r); k.ao=mix(.3,1.,smoothstep(.05,.5,r)); k.rough=.4; return; }
    if(p.arc==2.){ k.col=mix(c,mix(tan_,cream,.3)*(.8+.3*patch_),smoothstep(.0,.8,p.a)*.6); k.col=mix(k.col,vec3(.05,.02,.015),smoothstep(.2,1.,p.side)); k.h*=.4; k.trans=.18; return; }
    float t=p.a, a=abs(p.b-.5)*2.; float belly=smoothstep(.60,.95,a+n1*.30+n2*.10)*smoothstep(.93,.70,t+n1*.25); c=mix(c,mix(tan_,cream,.6)*(.85+.3*patch_),belly*.72);
    float ey=length(vec2((t-${((.205 - .128) / (DAY.apex - .128)).toFixed(4)})/.060,(a*3.14159-1.02)/.27)); // dark rim and rays round the eye
    c=mix(c,deep*.9,smoothstep(1.30,.8,ey)*.60); c=mix(c,cream*.9,smoothstep(.10,.03,abs(ey-1.45))*.45*(.5+.5*sin(atan((a*3.14159-1.02),(t-.216)*4.5)*14.))); k.h+=.0010*smoothstep(.16,.0,abs(ey-1.18));
    float slit=exp(-pow((t-.325)/.012,2.))*smoothstep(.55,.72,a); c*=1.-.6*slit; k.ao*=1.-.5*slit;
  } else if(arm){
    float side=smoothstep(.30,.55,v)*(1.-oral); float t=p.a; c=mix(c,tan_*1.05,side*.35); // two rows of white spots march down the flanks
    vec2 sp=vec2(pow(t,.9)*26.,0.); float row=smoothstep(.10,.05,abs(v-.46)); float ds=length(vec2((fract(sp.x)-.5)*mix(1.1,.75,t),(v-.46)*7.)); c=mix(c,cream*1.05,smoothstep(.34,.20,ds)*(1.-t*.6)); 
    float bnd=.5+.5*sin(t*42.+n1*7.); c*=mix(1.,.74,smoothstep(.55,.9,bnd)*(1.-oral)*.8);
    vec3 un=mix(vec3(.62,.44,.33),vec3(.40,.20,.13),smoothstep(-.1,.3,n2)); c=mix(c,un,oral*.92); k.h=mix(k.h,.0002*n3+.0005*fold,oral); k.trans=mix(.05,.14,oral)+.18*smoothstep(.7,1.,t); 
    k.ao=mix(1.,.72,smoothstep(.85,1.,v)); 
  } else { // web
    vec3 un=mix(vec3(.58,.38,.28),rus*1.3,smoothstep(-.1,.35,n1)); c=p.side<0.?un:c; k.trans=.32*smoothstep(.0,.8,p.arc)+.08; float vein=pow(.5+.5*sin(p.b*44.+n2*5.),6.); c*=1.-.18*vein; k.h+=.0008*sin(p.a*130.+n2*6.)*smoothstep(.1,.5,p.arc); }
  if(p.part==9&&abs(p.side)==1.){ float od=length(vec2(P.z-.118,P.y*1.15))+.004*n2; float oc=step(.030,abs(P.x))*(1.-OCELLUS); c=mix(c,cream*.8,smoothstep(.0160,.0125,od)*oc*.5); c=mix(c,deep*.45,smoothstep(.0118,.0090,od)*oc*.9); } // the false eye it wears on the skin between two arms
  k.col=c; }`

const ringPaint = octoPaint.replace('#define OCELLUS 0.', '#define OCELLUS 1.').replace('vec3 deep=vec3(.060,.022,.011), rus=vec3(.235,.092,.038), tan_=vec3(.50,.315,.175), cream=vec3(.74,.62,.46);', 'vec3 deep=vec3(.185,.095,.030), rus=vec3(.40,.245,.085), tan_=vec3(.60,.44,.21), cream=vec3(.76,.65,.44);')
  .replace('  k.col=c; }', /* glsl */ `
  if(oral<.5&&!(p.part==0&&p.arc>1.)){ // every ring is a dark island with an electric rim, thin, uneven and brighter on one side
    float rs=arm?mix(27.,40.,p.a):21.; vec3 q=P*rs+sd+.16*vec3(n2,n3,-n2); vec3 fw=cell(q,.70); float R=.20+.11*fract(fw.z*7.3); vec3 lp=fract(q)-.5; float wob=.030*sin(fw.z*40.+atan(lp.y,lp.x+lp.z)*3.); float d=fw.x+wob; float th=.024+.014*sin(fw.z*90.+atan(lp.z,lp.y)*2.); float ring=smoothstep(th+.018,th-.006,abs(d-R)), halo=smoothstep(R+.17,R+.07,d), in_=smoothstep(R,R-.10,d); float on=step(.16,fw.z)*(1.-smoothstep(.80,.95,p.part==9?p.a:0.));
    c=mix(c,vec3(.030,.018,.016),halo*on*.88); c=mix(c,vec3(.20,.105,.040),in_*on*.60); vec3 el=mix(vec3(.010,.24,.95),vec3(.05,.52,.98),smoothstep(-.3,.4,lp.y+n2)); c=mix(c,el,ring*on); k.emis=ring*on*.55; k.irid=mix(k.irid,.75,ring*on); k.metal=mix(k.metal,.25,ring*on); k.rough=mix(k.rough,.22,ring*on); k.h+=.0006*halo*on; }
  k.col=c; }`)

// ------------------------------------------------------------------ flapjack octopus
const F = { body: [0, .505, .60, 1] as Rect, arm: [0, .255, .60, .495] as Rect, web: [0, .005, .60, .245] as Rect, webI: [.61, .005, .995, .245] as Rect, ear: [.61, .255, .80, .495] as Rect, ear2: [.805, .255, .995, .495] as Rect, suck: [.61, .505, .72, .64] as Rect, eye: [.73, .505, .995, .77] as Rect, mouth: [.61, .65, .72, .77] as Rect }
const FN = .10
function flapjack(q = 1) {
  const b = new MeshBuilder(), n = cnt(q), tiny = q < .03, z0 = .052, z1 = .292
  const W = curve([[0, .092], [.08, .110], [.18, .116], [.32, .112], [.46, .104], [.60, .096], [.74, .082], [.86, .060], [.95, .032], [1, .003]])
  const et = .36, ea = .92
  const body = loft({
    z: t => z0 + (z1 - z0) * t, r: t => { const w = W(t); return [w, w * .96, w * .98] }, cy: t => -.012 * smooth(.3, 1, t),
    disp: (_p, t, phi) => { const a = Math.abs(phi); let d = .021 * Math.exp(-((Math.hypot((t - et) / .20, (a - ea) / .44)) ** 2.6)); d -= .008 * g(t, et + .02, .14) * g(a, 0, .34); d += .005 * g(t, .16, .10) * g(a, .55, .35)
      d += .0028 * fbm2(Math.cos(phi) * 1.6 + t * 2.5, Math.sin(phi) * 1.6 - t * 2, 3) * (1 - smooth(.9, 1, t)); const w = W(t), ex = Math.hypot((t - et) * (z1 - z0), (a - ea - .06) * w) / .034; d += .0045 * g(ex, 1.20, .20); d += .010 * g(t, .70, .10) * g(a, 1.25, .30); return d },
  })
  body.mesh(b, n(72, 5), n(88, 6), F.body, 1)
  if (!tiny) for (const sd of [1, -1]) { const c = body.surf(et, sd * ea), nn = body.normal(et, sd * ea), out = v3.norm([nn[0] * 1.0, nn[1] * 1.12, .10]); levelEye(b, v3.mad(c, nn, -.0135), out, .0335, .66, F.eye, n(44, 6)) }
  const ring = .092, L = .415, r0 = .0185, zr = .112, az = (i: number) => PI / 8 + i * PI / 4
  if (tiny) { web(b, { ring, z: zr, L, r0, az0: PI / 8, edge: () => .95, off: () => 0, thick: () => .003, outer: F.web, inner: F.webI }, 2, 1); return b.build() }
  // eight ribs lie in the web, each with one row of suckers underneath
  armRing(b, { n: 8, ring, z: zr, dir: -1, L: () => L, r0, az, rects: [F.arm], prof: curve([[0, .55], [.06, 1], [.35, .86], [.7, .56], [.9, .30], [1, .09]]), shape: t => [.95, lerp(1.1, 1, t)], suck: { n: 15, rows: 1, t0: .10, t1: .93, size: t => lerp(.44, .56, t), gap: 0, rect: F.suck } }, n(44, 5), n(16, 4), q >= .6 ? 10 : q >= .28 ? 6 : 0, q >= .6 ? 1 : .75)
  web(b, { ring, z: zr, L, r0, az0: PI / 8, edge: f => .985 - .085 * Math.pow(4 * f * (1 - f), .8), off: (t, f) => lerp(.0175, .0095, smooth(.05, .40, t)) * (1 - .55 * t) + .024 * Math.sin(f * PI) * smooth(0, .3, t) * (1 - .35 * t) + .0022 * Math.sin(t * 34 + f * 5) * Math.sin(f * PI) * smooth(.3, .9, t), thick: (t, f) => .0052 * (1 - .55 * t) * (1 + .3 * Math.sin(f * PI)), outer: F.web, inner: F.webI }, n(38, 4), n(16, 2))
  if (q > .04) for (const sd of [1, -1]) { // little ears
    const t = .71, a = 1.22, root = body.surf(t, sd * a), nn = body.normal(t, sd * a), out = v3.norm([nn[0], nn[1] + .20, .34]), ax: V3 = v3.norm(v3.cross(out, [nn[0] * .2, .9, .42])), ch = v3.norm(v3.cross(ax, out))
    finSheet(b, { part: PART.pelvic, rect: F.ear, sideUV: F.ear2, nt: n(18, 3), nr: n(22, 4), pivot: v3.mad(root, nn, -.006), axis: ch, P: (u, r) => { const w = .030 * (.62 + .85 * Math.sin(Math.min(r * 1.12 + .12, 1) * PI * .78)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (r - .55) / .45) ** 2.2)), y = r * .092 - .010; return v3.add(v3.mad(v3.mad(root, out, y), ax, (u * 2 - 1) * (w + .0008)), v3.mul(ch, .012 * r * r)) }, thick: (_u, r) => .0070 * (1 - .75 * r) })
  }
  b.grid(n(8, 2), n(40, 6), (u, v) => { const th = v * 2 * PI, w = W(0) * u; return { p: [Math.cos(th) * w, Math.sin(th) * w * .97, z0 - .001 - .010 * Math.exp(-((u / .2) ** 2)) + .006 * g(u, .32, .1)], uv: [lerp(F.mouth[0], F.mouth[2], .5 + .49 * Math.cos(th) * u), lerp(F.mouth[1], F.mouth[3], .5 + .49 * Math.sin(th) * u)], part: PART.body, pt: [u, v, 3, 1] } }, { wrapV: true, flip: true })
  return b.build()
}
const flapPaint = /* glsl */ `${PAINT}
void paint(Pt p, inout Sk k){
  if(p.part==0) p.arc=floor(p.arc+.5); else p.side=floor(p.side+.5); // whole-number codes, whatever interpolation did to them
  vec3 P=p.p; float sd=uSeed*2.9; float n1=fbm(P*9.+sd,5), n2=fbm(P*40.+sd,4), n3=fbm(P*160.+sd,3);
  if(p.part==7){ // enormous, dark, a little wet: a soft ring of blue-brown round a pupil that takes everything in
    vec2 q=vec2(p.a,p.b); float r=length(q), an=atan(q.y,q.x); vec3 ir=mix(vec3(.050,.032,.050),vec3(.17,.105,.12),smoothstep(.62,.80,r)*(.6+.6*vnoise(vec2(an*11.,r*5.)))); float pu=length(q*vec2(.94,1.04)); k.col=mix(vec3(.0014,.0014,.0022),ir,smoothstep(.62,.72,pu)); k.col=mix(k.col,vec3(.42,.13,.10),smoothstep(.90,1.0,r)); k.rough=.035; k.h=0.; k.ao=1.-.45*smoothstep(.9,1.12,r); return; }
  vec3 co=srgb(0xE4663F), or_=srgb(0xEE8A5C), dp=srgb(0xA83222), pk=srgb(0xFCB492);
  if(p.side==2.){ cupPaint(p,k,vec3(.98,.84,.76),vec3(.62,.28,.22)); k.trans=.4; return; }
  vec3 c=mix(co,or_,smoothstep(-.18,.28,n1+n2*.3)); c=mix(c,dp,smoothstep(.10,.42,n2*.8-n1*.5)*.35); float fr=dots(P*58.+sd,.26,.55); c=mix(c,dp*.9,fr*.30); float pf=dots(P*36.+sd+4.,.17,.40); c=mix(c,pk,pf*.55); vec2 st=stipple(P+sd,300.,.5); c=mix(c,st.y<.6?dp:srgb(0xF8A060),st.x*.28); float gel=fbm(P*22.+sd,4); c*=.92+.30*gel; k.h=.00018*n3+.0006*pf+.0010*gel; k.rough=.27+.08*n2; k.trans=.50;
  if(p.part==0){
    if(p.arc==3.){ float r=p.a; k.col=mix(vec3(.02,.008,.008),mix(vec3(.85,.42,.32),vec3(.62,.20,.15),smoothstep(-.1,.4,n2)),smoothstep(.10,.22,r)); k.ao=mix(.4,1.,smoothstep(.05,.4,r)); return; }
    float a=abs(p.b-.5)*2.*3.14159; float ey=length(vec2((p.a-.36)/.24,(a-.98)/.50)); c=mix(c,pk*1.02,smoothstep(1.35,.75,ey)*.55); c=mix(c,dp*.75,smoothstep(.80,.62,ey)*.45); // pale goggles
    float ch=length(vec2((p.a-.17)/.10,(a-.95)/.38)); c=mix(c,vec3(.92,.20,.17),smoothstep(1.,.2,ch)*.35); // blushing cheeks
    c=mix(c,c*vec3(1.05,.88,.84),smoothstep(.6,1.,p.a)*.6); float hem=smoothstep(.20,.0,p.a); c=mix(c,dp,hem*.35); k.ao*=1.-.35*hem;
  } else if(p.part==6){ c=mix(c,pk,smoothstep(.55,1.,p.b)*.55); float vein=pow(.5+.5*sin(p.a*26.+n2*4.),5.)*smoothstep(.1,.4,p.b); c*=1.-.14*vein; k.trans=.5+.2*p.b; k.h+=.0004*vein; }
  else if(p.side==0.){ float v=abs(p.b-.5)*2., oral=smoothstep(.45,.7,v); vec3 un=mix(srgb(0xD8705A),srgb(0xF3B39C),smoothstep(-.15,.2,n2)); c=mix(mix(c,dp,.12),un,oral); 
    float ci=smoothstep(.10,.03,abs(v-.70))*smoothstep(.3,.1,abs(fract(p.a*15.*1.1)-.5)); c=mix(c,pk,ci*.25); k.trans=.40; }
  else { float t=p.a, f=p.b, rib=smoothstep(.16,.0,min(f,1.-f)); if(p.side>0.){ c=mix(c,mix(dp,co,.35),rib*.40*(1.-t*.4)); vec2 sp=vec2(t*15.,min(f,1.-f)); float d=length(vec2((fract(sp.x)-.5),(sp.y-.10*(1.-.4*t))*9.)); c=mix(c,pk*1.05,smoothstep(.50,.12,d)*smoothstep(.15,.25,t)*.20); }
    else { c=mix(srgb(0xC85A48),srgb(0xEE9C84),smoothstep(-.2,.3,n1)); }
    float wr=ridged(vec3(t*9.,f*3.+sin(t*9.)*.3,sd),4), cr=pow(.5+.5*sin((t+.03*n1)*150.),2.)*smoothstep(.12,.5,t); c*=.80+.22*wr; c*=1.-.07*cr; k.h+=.0022*wr*smoothstep(.1,.6,t)+.00035*cr; float net=worley(vec3(t*30.,f*12.,sd),.9).x; c=mix(c,dp,smoothstep(.55,.85,net)*.16); c=mix(c,pk,smoothstep(.90,.995,p.arc)*.65); k.trans=mix(.45,.80,smoothstep(.2,1.,t)); float hem=smoothstep(.20,.05,t); c=mix(c,dp,hem*.35); k.ao*=1.-.30*hem; }
  k.col=c; }`

// ------------------------------------------------------------------ squids
const Q = { body: [0, .505, .60, 1] as Rect, head: [.61, .755, .995, 1] as Rect, fin: [0, .255, .60, .495] as Rect, fin2: [0, .005, .60, .245] as Rect, arm: [.61, .505, .995, .745] as Rect, tent: [.61, .255, .995, .495] as Rect, eye: [.61, .005, .80, .245] as Rect, suck: [.81, .13, .90, .245] as Rect, oral: [.905, .13, .995, .245] as Rect, fun: [.81, .005, .995, .12] as Rect }
interface SquidSpec { apex: number; collar: number; rad: [number, number][]; flat: number; head: number; headL: number; eye: number; arm: (i: number) => number; r0: number; tent: number; tr: number; fin: { a: number; b: number; w: [number, number][]; th: number; y: number }; suck: number; teeth?: boolean; ring: number; barrel?: number }
const REEFSQUID: SquidSpec = { apex: .5, collar: -.050, rad: [[0, .052], [.012, .072], [.03, .0785], [.12, .083], [.35, .088], [.55, .083], [.72, .066], [.86, .043], [.95, .022], [1, .003]], flat: .92, head: .058, headL: .120, eye: .0300, arm: i => [.185, .205, .225, .245, .245, .225, .205, .185][i], r0: .0140, tent: .33, tr: .0068, ring: .033,
  fin: { a: .035, b: .985, w: [[0, .004], [.08, .040], [.25, .078], [.5, .098], [.68, .098], [.82, .078], [.93, .042], [.98, .016], [1, .002]], th: .0048, y: .010 }, suck: 15 }
const ARCHI: SquidSpec = { apex: .5, collar: .270, rad: [[0, .026], [.012, .034], [.03, .0368], [.15, .0385], [.40, .0385], [.62, .0335], [.80, .0230], [.92, .0120], [1, .0015]], flat: .97, head: .0285, headL: .062, eye: .0128, arm: i => [.235, .255, .265, .275, .275, .265, .255, .235][i], r0: .0128, tent: .69, tr: .0062, ring: .0175,
  fin: { a: .70, b: .995, w: [[0, .003], [.15, .024], [.42, .054], [.60, .058], [.78, .044], [.93, .018], [1, .002]], th: .0024, y: .002 }, suck: 22, teeth: true }
function squid(S: SquidSpec, q = 1) {
  const b = new MeshBuilder(), n = cnt(q), W = curve(S.rad), M = S.apex - S.collar, tiny = q < .03
  const body = loft({ z: t => S.collar + (t < .03 ? -.012 * M * Math.sin(t / .03 * PI) * 1.2 : (t - .03) / .97 * M), zp: (t, phi) => -.045 * M * Math.pow(Math.max(Math.cos(phi), 0), 6) * (1 - smooth(.0, .22, t)), r: t => { const w = W(t); return [w, w * S.flat, w * S.flat] },
    disp: (_p, t, phi) => W(.3) * (.045 * fbm2(Math.cos(phi) * 1.4 + t * 6, Math.sin(phi) * 1.4 - t * 5, 3) * (1 - smooth(.88, 1, t)) - .05 * g(t, .035, .012)) })
  body.mesh(b, n(76, 6), n(56, 5), Q.body, 1, PART.body, u => u < .12 ? u * .35 : .042 + (u - .12) / .88 * .958)
  const hz = S.collar + .10 * M * .35, H = curve([[0, .80], [.18, .86], [.42, 1.02], [.62, 1.0], [.82, .82], [.95, .66], [1, .44]]), Lh = S.headL + (hz - S.collar), et = .52, ea = 1.50
  const head = loft({ z: t => hz - Lh * t, r: t => { const w = H(t) * S.head; return [w * 1.06, w * .90, w * .92] }, disp: (_p, t, phi) => { const a = Math.abs(phi); return S.eye * .62 * Math.exp(-((Math.hypot((t - et) * Lh, (a - ea) * S.head) / (S.eye * 1.12)) ** 2.6)) + S.head * .03 * fbm2(Math.cos(phi) * 2 + t * 4, Math.sin(phi) * 2 - t * 3, 3) } })
  head.mesh(b, n(40, 3), n(48, 4), Q.head, 4)
  if (!tiny) for (const sd of [1, -1]) { const c = head.surf(et, sd * ea), out = v3.norm([sd, .06, -.05]); levelEye(b, v3.mad(c, out, -S.eye * .50), out, S.eye, .66, Q.eye, n(38, 6)) }
  if (!tiny) oral(b, hz - Lh * .985, S.head * .46, -1, Q.oral, n(10, 2), n(28, 5))
  if (q > .04) hose(b, t => [0, -S.head * (.78 + .30 * t), S.collar + .02 * M - S.headL * .62 * t], t => S.head * .42 * (1 - .42 * t), [1, 0, 0], n(14, 4), n(20, 5), Q.fun, 2)
  // fins
  const F = finOutline(curve(S.fin.w)), fm = Math.max(...S.fin.w.map(k => k[1]))
  for (const sd of [1, -1]) { const at = (t: number): number => S.fin.a + (S.fin.b - S.fin.a) * t
    finSheet(b, { part: PART.pectoral, rect: Q.fin, sideUV: Q.fin2, s: p => Math.min(1, F(((p[2] - S.collar) / M - S.fin.a) / (S.fin.b - S.fin.a)) / fm), nt: n(68, 3), nr: tiny ? 1 : n(16, 3), P: (t, r) => { const s = at(t), ph = sd * 1.45, p0 = body.surf(Math.min(s, .985), ph), rr = r * 1.10 - .10, w = F(t); return [p0[0] + sd * rr * w, p0[1] + S.fin.y * .4 * rr - .25 * w * rr * rr * .3, p0[2] - w * .10 * rr] }, thick: (_t, r) => S.fin.th * (1 - .82 * r), rootNormal: (_t, side) => [sd * .3, side * sd * .95, 0], rootBlend: .2 }) }
  const zr = S.collar - S.headL * .86, az = (i: number) => PI / 2 - PI / 8 - i * PI / 4
  if (tiny) { armRing(b, { n: 3, ring: S.ring * .5, z: zr, dir: -1, L: () => S.arm(3), r0: S.r0 * 1.8, prof: t => 1 - .95 * t, az: i => i * 2.094, rects: [Q.arm] }, 2, 3, 0); return b.build() }
  armRing(b, { n: 8, ring: S.ring, z: zr + .20 * S.headL, dir: -1, L: i => S.arm(i) + .18 * S.headL, r0: S.r0, az, rects: [Q.arm], prof: curve([[0, .50], [.04, .80], [.10, 1], [.35, .80], [.65, .50], [.88, .20], [1, .035]]), shape: (t, i) => [lerp(1.12, 1, t), i === 3 || i === 4 ? 1.12 : .92], suck: { n: S.suck, rows: 2, t0: .10, t1: .95, size: () => S.teeth ? .40 : .36, gap: .95, rect: Q.suck } }, n(44, 4), n(16, 4), q >= .6 ? 8 : q >= .28 ? 5 : 0, q >= .6 ? 1 : .6)
  armRing(b, { n: 2, id0: 8, ring: S.ring * .62, z: zr, dir: -1, L: () => S.tent, r0: S.tr, az: i => i ? PI + .25 : -.25, rects: [Q.tent], prof: curve([[0, 1.1], [.08, .80], [.5, .66], [.78, .62], [.85, 1.05], [.90, 1.30], [.95, .95], [1, .06]]), shape: t => [lerp(1, .72, smooth(.8, .9, t)), lerp(1, 1.35, smooth(.8, .9, t))], suck: { n: S.teeth ? 14 : 10, rows: S.teeth ? 4 : 2, t0: .80, t1: .985, size: () => S.teeth ? .30 : .42, gap: S.teeth ? .50 : .95, rect: Q.suck } }, n(S.teeth ? 96 : 60, 5), n(12, 3), q >= .6 ? 7 : q >= .28 ? 5 : 0)
  return b.build()
}
const reefSquidPaint = /* glsl */ `${PAINT}
void paint(Pt p, inout Sk k){
  if(p.part==0) p.arc=floor(p.arc+.5); else p.side=floor(p.side+.5); // whole-number codes, whatever interpolation did to them
  vec3 P=p.p; float sd=uSeed*4.1; float n1=fbm(P*11.+sd,4), n2=fbm(P*50.+sd,4), n3=fbm(P*170.+sd,3);
  if(p.part==7){ vec2 q=vec2(p.a,p.b); float r=length(q), an=atan(q.y,q.x); vec3 ir=mix(vec3(.050,.120,.090),vec3(.40,.50,.40),smoothstep(.56,.92,r)*(.35+.9*vnoise(vec2(an*18.,r*9.)))); ir=mix(ir,vec3(.10,.26,.34),smoothstep(.25,.85,vnoise(vec2(an*2.5,4.)))*.5); ir=mix(ir,vec3(.48,.34,.12),smoothstep(.55,.9,vnoise(vec2(an*5.,9.)))*.4); float brow=smoothstep(.30,.62,q.y+.0*q.x); ir=mix(ir,vec3(.05,.16,.13),brow*.55);
    k.col=mix(vec3(.0016),ir,smoothstep(.50,.555,length(q*vec2(.94,1.0)))); k.col=mix(k.col,vec3(.10,.20,.17),smoothstep(.90,1.,r)); k.rough=.045; k.h=0.; k.ao=1.-.35*smoothstep(.88,1.1,r); return; }
  if(p.side==2.){ cupPaint(p,k,vec3(.88,.86,.80),vec3(.45,.40,.34)); return; }
  if(p.part==0&&p.arc==3.){ oralPaint(p,k,vec3(.62,.50,.42)); return; }
  vec3 clr=vec3(.225,.225,.150), wh=vec3(.44,.50,.47), br=vec3(.20,.070,.035); float up=.5; float dens=.5; float fs=250.;
  k.rough=.24+.05*n2; k.trans=.75; k.irid=.42; k.metal=.10; k.h=.00006*n3; vec3 c=clr*(.92+.25*n1);
  if(p.part==0&&p.arc==1.){ float a=abs(p.b-.5)*2.; up=smoothstep(.62,.18,a+n1*.10); dens=mix(.22,.85,up); c=mix(wh,clr,up); c=mix(c,vec3(.13,.27,.25),smoothstep(.2,.7,n1+.35)*up*.45); float mid=exp(-pow(a/.045,2.)); c=mix(c,vec3(.20,.15,.10),mid*.55*smoothstep(.0,.1,p.a)); float bars=smoothstep(.35,.85,.5+.5*sin(p.a*46.+n1*7.))*up; dens+=bars*.45; c*=1.-.28*bars; c=mix(c,vec3(.30,.21,.085),up*.30*smoothstep(-.1,.25,n1)); vec2 gl=beadsC(P,64.,.45); c=mix(c,vec3(.20,.50,.42),gl.x*up*.55); k.irid=max(k.irid,.75*gl.x*up); 
    float sh=exp(-pow((a-.44)/.045,2.)); c=mix(c,vec3(.34,.78,.76),sh*.75); k.irid=mix(k.irid,.85,sh); k.metal=mix(k.metal,.35,sh); k.trans*=mix(1.,.6,up); c*=mix(.35,1.,smoothstep(.0,.03,p.a)); }
  else if(p.part==0&&p.arc==4.){ float a=abs(p.b-.5)*2.*3.14159; up=smoothstep(1.7,.6,a); dens=mix(.25,.95,up); c=mix(wh,clr*.95,up); float ey=length(vec2((p.a-.52)*4.6,(a-1.50)*1.9)); c=mix(c,vec3(.32,.74,.70),smoothstep(1.35,1.0,ey)*.55); k.irid=mix(k.irid,.8,smoothstep(1.35,1.0,ey)); }
  else if(p.part==0){ c=mix(wh,clr,.4); dens=.2; c*=1.-.8*p.side*step(.01,p.side); if(p.arc==2.) c=mix(c,vec3(.10,.08,.07),smoothstep(.1,.8,p.side)*step(p.side,.999)); }
  else if(p.part==5){ float r=p.b; up=1.; dens=mix(.55,.08,smoothstep(.0,.55,r)); c=mix(clr,wh,smoothstep(.1,.6,r)); float ln=exp(-pow((r-.13)/.022,2.)); c=mix(c,vec3(.45,.92,.95),ln*.85); k.irid=mix(.40,.9,ln); float mus=.5+.5*sin(p.a*560.+n2*2.)*fineF(vec3(p.a*90.)); c=mix(c,vec3(.20,.30,.29),smoothstep(.12,.55,r)*.75); c*=.90+.14*mus; k.h+=.00012*mus; float ed=smoothstep(.95,.99,r); c=mix(c,vec3(.40,.62,.64),ed*.45); c*=.70; k.trans=.50; }
  else { float v=abs(p.b-.5)*2.; float oral=smoothstep(.55,.8,v); dens=mix(.75,.1,oral)*(1.-.3*p.a); c=mix(mix(clr,vec3(.42,.36,.27),.35),wh,oral*.8); k.trans=.55; float bl=.5+.5*sin(p.a*34.+n1*4.); dens+=.25*bl*(1.-oral); if(p.uv.y<.5&&p.uv.x>.6) dens=mix(.25,.6,smoothstep(.78,.85,p.a)); }
  // chromatophores: three sizes of ink sac scattered under clear skin
  vec3 w=cell(P*fs*.52+sd,.95), wa=cell(P*fs+sd+7.,.95), wb=cell(P*fs*1.9+sd+3.,.95); float d1=smoothstep(.36,.24,w.x)*step(1.-dens*.75,w.z), d2=smoothstep(.36,.22,wa.x)*step(1.-dens*.85,wa.z), d3=smoothstep(.38,.2,wb.x)*step(1.-dens*.6,wb.z);
  c=mix(c,vec3(.42,.19,.055),d3*.55); c=mix(c,br,d2*.75); c=mix(c,vec3(.11,.030,.022),d1*.85); k.irid*=1.-.7*max(d1,d2); k.trans*=1.-.35*max(d1,d2);
  k.col=c; }`
const archiPaint = /* glsl */ `${PAINT}
void paint(Pt p, inout Sk k){
  if(p.part==0) p.arc=floor(p.arc+.5); else p.side=floor(p.side+.5); // whole-number codes, whatever interpolation did to them
  vec3 P=p.p; float sd=uSeed*4.7; float n1=fbm(P*vec3(26.,26.,9.)+sd,5), n2=fbm(P*90.+sd,4), n3=fbm(P*320.+sd,3);
  if(p.part==7){ vec2 q=vec2(p.a,p.b); float r=length(q), an=atan(q.y,q.x); vec3 ir=mix(vec3(.16,.115,.055),vec3(.46,.38,.24),smoothstep(.60,.86,r)*(.45+.7*vnoise(vec2(an*20.,r*9.)))); ir=mix(ir,vec3(.30,.16,.11),smoothstep(.82,.90,r)*.6); k.col=mix(vec3(.0012,.0016,.0026),ir,smoothstep(.60,.655,r)); k.col=mix(k.col,vec3(.16,.05,.035),smoothstep(.90,1.,r)); k.rough=.035; k.h=0.; k.ao=1.-.5*smoothstep(.88,1.1,r); return; }
  if(p.side==2.){ // serrated horny rings
    float r=p.arc, an=p.b*6.28318; cupPaint(p,k,vec3(.78,.66,.52),vec3(.42,.16,.12)); float th=smoothstep(.2,.8,.5+.5*sin(an*16.)); k.col=mix(k.col,vec3(.62,.42,.20)*(.5+.7*th),smoothstep(.40,.52,r)*(1.-smoothstep(.66,.78,r))); return; }
  if(p.part==0&&p.arc==3.){ oralPaint(p,k,vec3(.55,.22,.16)); return; }
  vec3 rd=vec3(.195,.030,.018), dk=vec3(.080,.011,.010), pk=vec3(.50,.17,.105), sil=vec3(.62,.56,.48);
  vec3 c=mix(rd,dk,smoothstep(-.05,.35,n1)); c=mix(c,pk,smoothstep(.10,.40,-n1+n2*.3)*.55); float fl=fbm(vec3(P.xy*95.,P.z*9.)+sd+5.,5)-.05*(1.-smoothstep(-.1,.2,fbm(P*vec3(14.,14.,5.)+9.,3))); float peel=smoothstep(.05,.16,fl+n2*.22-.05); // the thin red skin flakes away from silver beneath
  float lim=1.; if(p.part==9){ float v=abs(p.b-.5)*2.; float oral=smoothstep(.55,.8,v); c=mix(c,vec3(.62,.36,.27)*(.9+.3*n2),oral*.85); peel*=1.-oral; lim=.55; } if(p.part==0&&p.arc==4.) lim=.5;
  float edge=smoothstep(.01,.07,fl+n2*.22-.05)*(1.-peel); peel*=lim*.85; float wrk=ridged(vec3(P.xy*60.,P.z*14.)+sd,4); c*=.80+.32*wrk; k.rough+=.0; c=mix(c,sil*(.8+.35*n2+.12*sin(P.z*900.+n1*9.)),peel*.88); c=mix(c,dk,edge*.5); k.h=.00010*n3-.00030*peel+.00020*edge+.00022*n1+.00045*wrk; k.rough=mix(.36,.24,peel)+.05*n2; k.metal=.42*peel; k.irid=.30*peel; k.trans=.06;
  if(p.part==0&&p.arc==1.){ float a=abs(p.b-.5)*2.; c*=mix(1.1,.92,smoothstep(.6,1.,a)); c*=mix(.3,1.,smoothstep(.0,.03,p.a)); }
  if(p.part==0&&p.arc==4.){ float a=abs(p.b-.5)*2.*3.14159; float ey=length(vec2((p.a-.52)*4.2,(a-1.50)*1.9)); c=mix(c,dk*.7,smoothstep(1.35,.95,ey)*.7); }
  if(p.part==0&&p.arc==2.) c=mix(c,vec3(.03,.006,.006),smoothstep(.1,.8,p.side));
  if(p.part==5){ float mus=.5+.5*sin(p.a*330.+n2*3.); c*=.90+.14*mus; c=mix(c,pk,smoothstep(.75,1.,p.b)*.4); k.trans=.25+.3*p.b; k.h+=.00012*mus; }
  vec3 w=cell(P*vec3(420.),.95); c=mix(c,dk*.6,smoothstep(.30,.16,w.x)*step(.55,w.z)*(1.-peel)*.6); vec2 st=stipple(P+sd,700.,.5); c=mix(c,vec3(.30,.05,.03),st.x*.35*(1.-peel)); k.col=c; }`

// ------------------------------------------------------------------ broadclub cuttlefish
const C = { body: [0, .505, .62, 1] as Rect, head: [.63, .68, .995, 1] as Rect, fin: [0, .255, .62, .495] as Rect, fin2: [0, .005, .62, .245] as Rect, arm: [.63, .365, .995, .67] as Rect, armB: [.63, .10, .995, .355] as Rect, suck: [.90, .005, .945, .09] as Rect, oral: [.95, .005, .995, .09] as Rect, fun: [.76, .005, .89, .09] as Rect }
const CE = [.63, .005, .75, .09] as Rect, CZ = .115
function cuttlefish(q = 1) {
  const b = new MeshBuilder(), n = cnt(q), tiny = q < .03
  const W = curve([[0, .070], [.012, .098], [.04, .114], [.2, .134], [.42, .140], [.64, .126], [.82, .094], [.93, .054], [.98, .024], [1, .003]]), T = curve([[0, .056], [.012, .068], [.04, .074], [.25, .084], [.5, .080], [.75, .056], [.92, .028], [1, .003]]), B = curve([[0, .046], [.012, .056], [.04, .060], [.3, .062], [.6, .052], [.85, .030], [1, .003]])
  const body = loft({ z: t => CZ + (t < .03 ? .010 * Math.sin(t / .03 * PI) : -(t - .03) / .97 * .585), zp: (t, phi) => .046 * Math.pow(Math.max(Math.cos(phi), 0), 5) * (1 - smooth(0, .25, t)), r: t => [W(t), T(t), B(t)], ex: () => .92,
    disp: (_p, t, phi) => { const a = Math.abs(phi), c = Math.cos(phi), s = Math.sin(phi), up = 1 - smooth(1.1, 1.7, a); let d = .0045 * up * fbm2(c * 2.2 + t * 7, s * 2.2 - t * 6, 4) * (1 - smooth(.9, 1, t)); d += .0045 * g(a, .62, .16) * smooth(.05, .2, t) * (1 - smooth(.75, .95, t))
      for (const [tt, aa, h] of [[.18, .38, .0075], [.33, .62, .0085], [.47, .34, .0065], [.60, .66, .0080], [.27, 1.02, .0065], [.72, .36, .0060], [.52, 1.05, .0060]] as const) d += h * Math.exp(-(((t - tt) / .017) ** 2) - (((a - aa) / .062) ** 2)); return d } })
  body.mesh(b, n(84, 6), n(80, 6), C.body, 1, PART.body, u => u < .12 ? u * .35 : .042 + (u - .12) / .88 * .958)
  // the skirt: one ribbon down each side, turning to meet behind
  const F = finOutline(curve([[0, 0], [.03, .003], [.09, .016], [.20, .034], [.4, .042], [.7, .046], [.86, .048], [.95, .042], [1, .026]]))
  for (const sd of [1, -1]) finSheet(b, { part: PART.pectoral, rect: C.fin, sideUV: C.fin2, s: p => Math.min(1, F(((CZ - p[2]) / .585 * .97 - .005) / .958) / .046), nt: n(96, 3), nr: tiny ? 1 : n(14, 3), rootNormal: (_t, side) => [sd * .25, side * sd * .95, 0], rootBlend: .2, thick: (_t, r) => .0062 * (1 - .86 * r),
    P: (t, r) => { const s = .035 + t * .958, p0 = body.surf(Math.min(s, .992), sd * 1.72), tu = smooth(.66, 1, t) * 1.42, rr = r * 1.14 - .14, w = F(t); return [p0[0] + sd * Math.cos(tu) * rr * w, p0[1] - .0045 * rr + .0024 * Math.sin(t * 40) * rr * rr, p0[2] - Math.sin(tu) * rr * w] } })
  // head
  const Hw = curve([[0, .062], [.2, .068], [.45, .073], [.62, .070], [.82, .058], [1, .040]]), Hh = curve([[0, .050], [.2, .054], [.45, .058], [.7, .054], [.88, .045], [1, .032]]), et = .50, ea = 1.32, z0 = .100, Lh = .185
  const head = loft({ z: t => z0 + Lh * t, r: t => [Hw(t), Hh(t), Hh(t) * .94], disp: (_p, t, phi) => { const a = Math.abs(phi), dz = (t - et) * Lh, da = (a - ea) * .066, e = Math.hypot(dz, da) / .0262; let d = .0150 * Math.exp(-((e / 1.22) ** 2.6)); d += .0060 * g(Math.hypot(dz * .8, da + .021) / .0262, .0, .55) + .0040 * g(e, 1.22, .20) - .0036 * g(e, 1.72, .24); d += .0020 * fbm2(Math.cos(phi) * 3 + t * 6, Math.sin(phi) * 3 - t * 4, 3)
    for (const [tt, aa, h] of [[.36, .72, .0085], [.62, .60, .0065], [.78, .34, .0050]] as const) d += h * Math.exp(-(((t - tt) / .055) ** 2) - (((a - aa) / .13) ** 2)); return d } })
  head.mesh(b, n(52, 3), n(64, 4), C.head, 4)
  if (!tiny) for (const sd of [1, -1]) { const c = head.surf(et, sd * ea), out = v3.norm([sd, .16, .10]); levelEye(b, v3.mad(c, out, -.0128), out, .0262, .60, CE, n(40, 6)) }
  if (!tiny) oral(b, z0 + Lh * .985, .040, 1, C.oral, n(10, 2), n(28, 5))
  if (q > .04) hose(b, t => [0, -.050 - .018 * t, .120 + .075 * t], t => .0215 * (1 - .42 * t), [1, 0, 0], n(12, 4), n(18, 5), C.fun, 2)
  const az = (i: number) => PI / 2 - PI / 8 - i * PI / 4
  if (tiny) { armRing(b, { n: 3, ring: .022, z: .26, dir: 1, L: () => .23, r0: .026, prof: t => 1 - .9 * t, az: i => i * 2.094, rects: [C.arm] }, 2, 3, 0); return b.build() }
  armRing(b, { n: 8, ring: .0335, ell: .88, z: .252, dir: 1, L: i => [.232, .240, .246, .248, .248, .246, .240, .232][i], r0: .0182, az, rects: [C.arm, C.armB], prof: curve([[0, .55], [.05, .85], [.12, 1], [.4, .92], [.7, .66], [.9, .30], [1, .04]]),
    shape: (t, i) => { const v = i === 3 || i === 4, m = i === 0 || i === 7; return [v ? lerp(.86, .55, t) : lerp(1.06, .85, t), v ? 1.42 : m ? .92 : 1.08] }, suck: { n: 14, rows: 2, t0: .14, t1: .93, size: () => .27, gap: .9, rect: C.suck } }, n(46, 4), n(18, 4), q >= .6 ? 6 : 0)
  if (q < .6) armRing(b, { n: 1, ring: .002, z: .24, dir: 1, L: () => .01, r0: .002, az: () => 0, prof: () => 1, rects: [C.arm], suck: { n: 2, rows: 1, t0: .4, t1: .6, size: () => .5, gap: 0, rect: C.suck } }, 1, 3, q >= .28 ? 5 : 0)
  return b.build()
}
const cuttlePaint = /* glsl */ `${PAINT}
void paint(Pt p, inout Sk k){
  if(p.part==0) p.arc=floor(p.arc+.5); else p.side=floor(p.side+.5); // whole-number codes, whatever interpolation did to them
  vec3 P=p.p; float sd=uSeed*5.3; float n1=fbm(P*12.+sd,5), n2=fbm(P*48.+sd,4), n3=fbm(P*170.+sd,3);
  if(p.part==7){ // the W: a dark wavy slot under a drooping lid
    vec2 q=vec2(p.a,p.b); float r=length(q), an=atan(q.y,q.x); vec3 ir=mix(vec3(.20,.17,.075),vec3(.52,.46,.27),smoothstep(.2,.9,r)*(.5+.6*vnoise(vec2(an*12.,r*8.)))); ir=mix(ir,vec3(.10,.30,.26),smoothstep(.35,.85,vnoise(vec2(an*3.,2.)))*.55);
    float x=q.x, cy=.03+.125*cos(x*8.0)*smoothstep(.95,.3,abs(x)*.9); float wd=mix(.115,.19,smoothstep(.18,.60,abs(x))); float w=smoothstep(wd+.035,wd,abs(q.y-cy))*smoothstep(.80,.72,abs(x)); k.col=mix(ir,vec3(.0018),w); float rim=smoothstep(wd+.09,wd+.04,abs(q.y-cy))*(1.-w)*smoothstep(.86,.78,abs(x)); k.col=mix(k.col,vec3(.72,.66,.44),rim*.5);
    k.col=mix(k.col,vec3(.12,.075,.035),smoothstep(.88,.99,r)); k.rough=.05; k.h=0.; k.ao=1.-.5*smoothstep(.86,1.1,r); return; }
  if(p.side==2.){ cupPaint(p,k,vec3(.84,.78,.66),vec3(.42,.32,.24)); return; }
  if(p.part==0&&p.arc==3.){ oralPaint(p,k,vec3(.60,.46,.34)); return; }
  vec3 dk=vec3(.105,.058,.028), br=vec3(.27,.165,.080), sn=vec3(.56,.44,.27), wh=vec3(.82,.79,.68);
  vec3 w=cell(P*150.+sd,.95), w2=cell(P*52.+sd+2.,.9); float grain=sqrt(sat(1.-w.x*1.35)), pap=smoothstep(.32,.0,w2.x)*step(.62,w2.z);
  vec3 c=mix(br,sn,smoothstep(-.10,.25,n1+.3*n2)); float up=1.; vec2 st=stipple(P+sd,360.,.62); c=mix(c,st.y<.5?dk:vec3(.46,.26,.07),st.x*.40); float fold=ridged(P*vec3(20.,20.,13.)+sd,4); k.h=.00030*grain+.0021*pap*pap+.00015*n3+.0009*fold; k.rough=.42+.08*n2; k.trans=.12;
  if(p.part==0&&p.arc==1.){ float a=abs(p.b-.5)*2.*3.14159; up=smoothstep(1.75,1.50,a); // zebra: wandering bars, broken along the middle
    float x=p.a*17.+n1*2.6+.55*sin(a*2.6+p.a*9.)+.25*n2; float bar=smoothstep(-.55,.60,sin(x*3.14159)+.42*n2+.30*n3); vec3 z=mix(dk,mix(sn,wh,.42),bar); float mid=smoothstep(.55,.18,a+.10*n1); z=mix(z,mix(br,sn,smoothstep(-.2,.2,n2)),mid*.75); c=mix(c*.95,mix(z,z*(st.y<.5?vec3(.55,.45,.38):vec3(1.05,.85,.6)),st.x*.5),.80); c*=.88+.20*fold;
    float sp=dots(P*42.+sd,.24,.42); c=mix(c,wh,sp*.60); vec3 un=mix(vec3(.74,.72,.64),vec3(.55,.62,.60),smoothstep(0.,.3,n1)); c=mix(un,c,up); k.h*=mix(.25,1.,up); k.irid=mix(.30,.04,up); k.trans=mix(.25,.08,up); float edge=exp(-pow((a-1.60)/.06,2.)); c=mix(c,vec3(.30,.66,.78),edge*.55); k.irid=mix(k.irid,.7,edge); c*=mix(.35,1.,smoothstep(.0,.03,p.a)); }
  else if(p.part==0&&p.arc==4.){ float a=abs(p.b-.5)*2.*3.14159; up=smoothstep(2.3,1.9,a); c=mix(c,mix(br,dk,.4),smoothstep(-.1,.25,n2)*.5); float ey=length(vec2((p.a-.50)*6.6,(a-1.32)*2.35)); float lid=smoothstep(1.32,.96,ey); c=mix(c,dk*1.1,lid*.55*step(a,1.5)+lid*.25); c=mix(c,wh,smoothstep(.12,.04,abs(ey-1.55))*.55); float bl=smoothstep(.35,.0,length(vec2((p.a-.78)*3.,a*1.0))); c=mix(c,wh*.9,bl*.55); c=mix(vec3(.70,.66,.56),c,up); c=mix(c,wh,dots(P*60.+sd,.22,.35)*.6*up); }
  else if(p.part==0){ c=mix(vec3(.72,.67,.56),sn,.3); c=mix(c,vec3(.08,.05,.04),smoothstep(.1,.8,p.side)*step(p.side,.999)); if(p.side>.999) c=vec3(.03); k.h*=.3; }
  else if(p.part==5){ float r=p.b; float b2=smoothstep(-.1,.5,sin((p.a*17.*1.02+.4)*3.14159+n2*1.5)); c=p.side>0.||true?mix(mix(br,sn,b2),vec3(.62,.60,.52),smoothstep(.15,.75,r)):c; float ln=exp(-pow((r-.17)/.026,2.)), ln2=exp(-pow((r-.965)/.018,2.)); c=mix(c,vec3(.32,.72,.92),ln*.85); c=mix(c,wh,ln2*.85); k.irid=mix(.22,.85,ln); float mus=.5+.5*sin(p.a*640.+n2*2.); c*=.92+.10*mus; c=mix(c,vec3(.34,.40,.38),smoothstep(.35,.9,r)*(1.-ln2)*.55); c*=.78; k.h=.00012*mus; k.trans=.50; k.rough=.28; }
  else { float v=abs(p.b-.5)*2.; float oral=smoothstep(.62,.82,v), t=p.a; float x=sin(t*30.+n1*5.); c=mix(c,mix(dk,br,.5),smoothstep(.1,.7,x)*.55); c=mix(c,sn*1.05,smoothstep(.0,-.8,x)*.4); float ln=exp(-pow((v-.42)/.035,2.)); c=mix(c,wh,ln*.75*smoothstep(1.,.75,t)); c=mix(c,wh,dots(P*70.+sd,.24,.35)*.45*(1.-oral)); c=mix(c,vec3(.68,.60,.48),oral*.85); k.trans=mix(.12,.40,smoothstep(.6,1.,t)); k.irid=.06; c=mix(c,vec3(.70,.62,.42),smoothstep(.78,1.,t)*.5); }
  k.col=c; }`

// ------------------------------------------------------------------ registry
/** Height of the neck above the floor (body lengths) when an animal sits (pose 1), per species. */
export const SIT: Record<string, number> = { octopus: .105, bluering: .125, flapjack: .082 }
export const CEPHALOPODS: Species[] = [
  { id: 'octopus', name: 'Day octopus', latin: 'Octopus cyanea', size: .9, rig: 'arms', mesh: q => octopus(DAY, q), paint: octoPaint, tex: [2, 1],
    look: { wave: [.42, 1, .17, 0], fins: [-1, 1.02, NECK, .17], arm: [.10, SIT.octopus, .55, .20], chroma: [.55, .35, 2.2, .9], sheen: .10, emis: 0 } },
  { id: 'bluering', name: 'Blue-ringed octopus', latin: 'Hapalochlaena lunulata', size: .14, rig: 'arms', mesh: q => octopus(RING, q), paint: ringPaint, tex: [2, 1],
    look: { wave: [.42, 1.05, .17, 0], fins: [-1, .98, NECK, .17], arm: [.10, SIT.bluering, .55, .20], chroma: [.30, .5, 2.2, .8], sheen: .12, emis: .9 } },
  { id: 'flapjack', name: 'Flapjack octopus', latin: 'Opisthoteuthis californiana', size: .35, rig: 'arms', mesh: flapjack, paint: flapPaint, tex: [1, 1],
    look: { wave: [.20, 0, .05, .62], fins: [-1, .10, FN, .18], arm: [.34, SIT.flapjack, .40, .62], sheen: .32, emis: 0 } },
  { id: 'reefsquid', name: 'Bigfin reef squid', latin: 'Sepioteuthis lessoniana', size: .4, rig: 'arms', mesh: q => squid(REEFSQUID, q), paint: reefSquidPaint, tex: [2, 1],
    look: { wave: [.16, 0, .13, .036], fins: [13, .16, -.055, 0], arm: [.10, 0, 0, .10], chroma: [.42, .55, 1.6, .15], sheen: .25, emis: 0 } },
  { id: 'giantsquid', name: 'Giant squid', latin: 'Architeuthis dux', size: 11, rig: 'arms', mesh: q => squid(ARCHI, q), paint: archiPaint, tex: [2, 1],
    look: { wave: [.30, 0, .12, .014], fins: [26, .05, .268, 0], arm: [.16, 0, 0, .16], chroma: [.35, .25, 1.4, .1], sheen: .12, emis: 0 } },
  { id: 'cuttlefish', name: 'Broadclub cuttlefish', latin: 'Sepia latimanus', size: .5, rig: 'arms', mesh: cuttlefish, paint: cuttlePaint, tex: [2, 1],
    look: { wave: [.12, 0, .05, .024], fins: [24, .34, .175, -1], arm: [.06, 0, 0, .06], chroma: [.72, .7, 1.7, .9], sheen: .14, emis: 0 } },
]
