import { MeshBuilder, PART, eye, ruv, v3, type Rect, type V3 } from '../kit/builder'
import { curve, lerp, sat, smooth } from '../../core/math'

// Mobula birostris. Unit = wingspan. x spans −.5….5, +z is forward. The animal is one continuous
// wing: sections run nose-to-tail at each span position, and near the middle the leading edge
// opens into the mouth.
const PI = Math.PI
const LE = curve([[0, .196], [.03, .1980], [.06, .1985], [.078, .1960], [.088, .188], [.095, .174], [.0995, .155], [.1035, .138], [.110, .1275], [.125, .1205], [.15, .1125], [.19, .0985], [.24, .0755], [.29, .0465], [.34, .0115], [.385, -.027], [.42, -.060], [.455, -.093], [.48, -.1165], [.494, -.1295], [.5, -.1355]])
// the same edge without the notch behind the head: keeps the back smooth where torso meets wing
const LR = curve([[0, .196], [.05, .1965], [.08, .188], [.11, .168], [.15, .136], [.19, .1080], [.24, .0785], [.29, .0480], [.34, .0120], [.385, -.0265], [.42, -.060], [.455, -.093], [.48, -.1165], [.494, -.1295], [.5, -.1355]])
const TE = curve([[0, -.262], [.02, -.257], [.045, -.236], [.075, -.205], [.11, -.176], [.16, -.146], [.21, -.126], [.26, -.114], [.31, -.108], [.36, -.108], [.40, -.111], [.44, -.118], [.47, -.126], [.49, -.1325], [.5, -.1345]])
const TOP = curve([[0, .0660], [.03, .0635], [.06, .0560], [.09, .0455], [.12, .0360], [.16, .0268], [.21, .0190], [.28, .0125], [.36, .0074], [.44, .0036], [.49, .0012], [.5, .0006]])
const BOT = curve([[0, .0400], [.03, .0392], [.06, .0368], [.09, .0318], [.12, .0245], [.16, .0170], [.21, .0112], [.28, .0070], [.36, .0040], [.44, .0020], [.49, .0009], [.5, .0005]])
const MOUTH_W = .0830

// thickness along a section, c = 0 leading edge → 1 trailing edge
function foil(c: number, x: number) {
  const mid = 1 - smooth(.03, .16, x)
  const a = 2.96 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4) * 1.70 // wing
  const b = Math.pow(Math.sin(PI * Math.pow(sat(c), .62)), .70)                                             // torso: full through the shoulders
  return Math.max(lerp(a, b, mid), 0)
}
const chordZ = (x: number, c: number) => lerp(LE(x), TE(x), c)

const R = {
  top: [0, .5, 1, 1] as Rect, bot: [0, 0, 1, .5] as Rect,
  // the planform leaves its rectangle's corners empty; everything else is tucked in there
  lobe: [.005, .87, .115, .995] as Rect, lobe2: [.125, .905, .235, .995] as Rect, mouth: [.80, .90, .995, .995] as Rect,
  eye: [.925, .80, .995, .87] as Rect, tail: [.005, .505, .30, .55] as Rect, dorsal: [.93, .505, .995, .57] as Rect, pelvic: [.005, .005, .13, .06] as Rect, 
}
const LOBE = (() => { const ax = v3.norm([-.06, -.13, 1]), r: V3 = [-.45, -1, -.05]; return { root: [-.0800, .006, .172] as V3, ax, acr: v3.norm(v3.sub(r, v3.mul(ax, v3.dot(r, ax)))) } })()
const Z0 = .22, Z1 = -.28 // z range mapped to the texture
const planar = (x: number, z: number, topSide: boolean): [number, number] => ruv(topSide ? R.top : R.bot, x + .5, (z - Z1) / (Z0 - Z1))

/** Outer skin: x = signed span, c = chord fraction, side = +1 back, −1 belly. */
function skin(x: number, c: number, side: number): V3 {
  const ax = Math.abs(x), z = chordZ(ax, c)
  const cr = sat((LR(ax) - z) / (LR(ax) - TE(ax))), notch = sat((LR(ax) - LE(ax)) / .012)
  const f = foil(cr, ax) * lerp(1, Math.pow(sat(c / .10), .5) * (1 - .0) + 0, notch * (1 - smooth(.0, .10, c)))
  let y = side > 0 ? f * TOP(ax) : -f * BOT(ax)
  // wings leave the body slightly raised, tips droop a touch: a relaxed glide
  y += .020 * smooth(.08, .30, ax) - .030 * smooth(.30, .5, ax) ** 1.4 + .004 * smooth(.05, .2, ax)
  // head: flattened on top, jutting shelf over the mouth
  const head = (1 - smooth(.06, .115, ax)) * (1 - smooth(.0, .26, c))
  y += side > 0 ? -.010 * head : .004 * head
  // spine and shoulder relief on the back; belly gill region on the underside
  if (side > 0) {
    y += .0030 * Math.exp(-((ax / .010) ** 2)) * smooth(.35, .6, c) * (1 - smooth(.9, 1, c))
    y += .0035 * Math.exp(-(((ax - .070) / .022) ** 2) - (((c - .30) / .18) ** 2))
    y -= .0022 * Math.exp(-(((ax - .108) / .016) ** 2) - (((c - .45) / .28) ** 2))
  } else {
    // five gill slits each side, curving across the chest
    for (let i = 0; i < 5; i++) {
      const zc = .098 - i * .0215, xc = .058 - i * .0042, L = .024 - i * .0024
      const dx = (ax - xc) / L, zz = z - (zc - .010 * dx * dx + .012 * dx * .25)
      if (Math.abs(dx) < 1.3) {
        const w = 1 - smooth(.75, 1.15, Math.abs(dx)), t = zz / .0024
        y += w * (.0062 * Math.exp(-t * t) - .0028 * Math.exp(-(((zz - .0050) / .0036) ** 2)))
      }
    }
    y -= .0025 * Math.exp(-(((ax - .03) / .025) ** 2) - (((c - .5) / .22) ** 2))
  }
  return [x, y, z]
}

/** Lip outline and mouth interior. u: 0 lip → 1 throat. */
function mouthSkin(x: number, u: number, side: number, open: number): V3 {
  const ax = Math.abs(x), k = Math.pow(sat(1 - (ax / MOUTH_W) ** 2), .5)
  const lip = skin(x, 0, side), z0 = LE(ax) - (side < 0 ? .012 * k : 0)
  const hUp = (.0085 + .004 * open) * k, hLo = (.0125 + .030 * open) * k
  const depth = .115 * k * u
  const bulge = Math.sin(Math.min(u * 2.2, 1) * PI / 2)
  const y0 = lip[1] - .006 * k * 0
  const y = side > 0 ? y0 + hUp * (.35 + .65 * bulge) * (1 - .75 * u * u) : y0 - hLo * (.55 + .45 * bulge) * (1 - .75 * u * u)
  return [x * (1 - .25 * u * u), y - .004 * u, z0 - depth]
}

export function mantaMesh(q = 1) {
  const b = new MeshBuilder(), q2 = Math.sqrt(q)
  // span stations, denser across the head and toward the tips
  const half: number[] = []
  const span = (a: number, z: number, n: number) => { n = Math.max(2, Math.round(n * q2)); for (let i = 0; i < n; i++) half.push(a + (z - a) * i / n) }
  span(0, .078, 22); span(.078, .112, 22); span(.112, .20, 16); span(.20, .44, 26); span(.44, .488, 9); span(.488, .5, 6); half.push(.5)
  const xs = [...half.slice(1).reverse().map(v => -v), ...half]
  const NC = Math.round(64 * q2)
  const cAt = (j: number) => { const t = j / NC; return Math.pow(t, 1.75) * .72 + t * .28 } // crowded at the leading edge
  const lipOf = (x: number, side: number, open: number) => mouthSkin(x, 0, side, open)
  for (const side of [1, -1]) {
    b.grid(xs.length - 1, NC, (_u, _v, i, j) => {
      const x = xs[i], c = cAt(j), ax = Math.abs(x)
      const f = (open: number): V3 => {
        const p = skin(x, c, side)
        if (ax < MOUTH_W && c < .22) { // lips part: skin near the leading edge follows the lip line
          const l = lipOf(x, side, open), k = 1 - smooth(0, .22, c), s0 = skin(x, 0, side)
          p[1] += (l[1] - s0[1]) * k; p[2] += (l[2] - s0[2]) * k
          const kk = Math.pow(sat(1 - (ax / MOUTH_W) ** 2), .5), r = c / .035
          p[1] += (side > 0 ? 1 : -1) * .0055 * kk * r * Math.exp(1 - r) // rounded lip roll
        }
        if (open && side < 0) p[1] -= open * .010 * (1 - smooth(.05, .11, ax)) * (1 - smooth(.1, .5, c)) * smooth(0, .1, c)
        return p
      }
      const p = f(0), o = ax < .13 && c < .5 ? f(1) : p
      return { p, uv: planar(p[0], p[2], side > 0), part: PART.body, flex: smooth(.09, .5, ax), morph: v3.sub(o, p), pt: [ax, c, 0, side], s: .22 - p[2] }
    }, { flip: side < 0 })
  }
  // mouth cavity
  const MX = Math.round(40 * q2), MU = Math.round(14 * q2)
  for (const side of [1, -1]) b.grid(MX, MU, (u, v) => {
    const x = (u * 2 - 1) * MOUTH_W * .999, f = (o: number) => mouthSkin(x, v, side, o), p = f(0)
    return { p, uv: ruv(R.mouth, u, side > 0 ? .5 + v * .5 : .5 - v * .5), part: PART.mouth, morph: v3.sub(f(1), p), pt: [u, v, 0, side], s: .1 }
  }, { flip: side > 0 })

  // cephalic lobes: modelled flat; the shader rolls them into horns for cruising and unfurls them to feed
  {
    const f = b.count, fi = b.idx.length
    const { root, ax, acr } = LOBE, nn = v3.cross(ax, acr)
    const wHalf = curve([[0, .0225], [.2, .0225], [.45, .0225], [.65, .0225], [.82, .0195], [.93, .0135], [1, .003]]), len = .128
    const NL = Math.round(40 * q2), NW = Math.round(26 * q2)
    for (const side of [1, -1]) b.grid(NL, NW, (u, v) => {
      const t = u * 1.14 - .14, w = v * 2 - 1, tt = Math.max(t, 0)
      const hw = wHalf(tt), th = (.0052 * (1 - tt * .70) + .006 * Math.exp(-tt * 9)) * Math.sqrt(Math.max(1 - w * w, 0))
      const p = v3.add(root, v3.add(v3.mul(ax, t * len), v3.add(v3.mul(acr, w * hw), v3.mul(nn, th * side))))
      return { p, uv: ruv(side > 0 ? R.lobe : R.lobe2, v, u), part: PART.extra, flex: tt, x: w, pivot: root, axis: ax, pt: [t, w, 0, side], s: .02 }
    }, { flip: side < 0 })
    b.mirror(f, fi)
  }
  // eyes on the outer corners of the head, just behind the lobes
  {
    const f = b.count, fi = b.idx.length
    const c: V3 = [-.1030, .0165, .1500], n = v3.norm([-1, .14, .30])
    // the soft turret the eye sits in
    b.grid(Math.round(16 * q2), Math.round(28 * q2), (u, v) => {
      const th = v * PI * 2, r0 = v3.norm(v3.cross([0, 1, 0], n)), u0 = v3.cross(n, r0)
      const rr = lerp(.0062, .026, u), h = .0026 * Math.exp(-((u / .20) ** 2)) - .0010 - .019 * Math.pow(u, 1.5)
      const p = v3.mad(v3.mad(v3.mad(c, r0, Math.cos(th) * rr * 1.45), u0, Math.sin(th) * rr * .78), n, h)
      return { p, uv: planar(p[0], p[2], true), part: PART.body, pt: [.1, .1, 0, 2], s: .07 }
    }, { wrapV: true })
    eye(b, { center: v3.mad(c, n, -.0016), normal: n, radius: .0078, bulge: .66, rect: R.eye, seg: Math.round(32 * q2), s: .06 })
    b.mirror(f, fi)
  }
  // whip tail
  const TL = .30
  b.grid(Math.round(40 * q2), Math.round(12 * q2), (u, v) => {
    const th = v * PI * 2, r = lerp(.0088, .0007, Math.pow(u, .55)) * (1 + 1.1 * Math.exp(-u * 16)), z = -.232 - u * TL
    const y = .012 - .012 * u
    return { p: [Math.sin(th) * r, y + Math.cos(th) * r * .82, z], uv: ruv(R.tail, u, v), part: PART.extra2, flex: u, pt: [u, v, 0, 1], s: .5 + u * .3 }
  }, { wrapV: false, flip: true })
  // little dorsal fin at the root of the tail
  for (const side of [1, -1]) b.grid(Math.round(12 * q2), Math.round(10 * q2), (u, v) => {
    const r = v * 1.15 - .15, le = -.205 - .030 * r * 1.0, te = -.245 - .012 * Math.max(r, 0) - .002, z = lerp(le, te, u)
    const th = .0030 * Math.sqrt(Math.max(u * (1 - u), 0)) * 2 * (1 - .8 * Math.max(r, 0))
    return { p: [side * th, .0235 + r * .0205 * (1 - .15 * u), z], uv: ruv(R.dorsal, u, v), part: PART.dorsal, flex: 0, pt: [u, r, 0, side], s: .46 }
  }, { flip: side < 0 })
  // pelvic flaps
  {
    const f = b.count, fi = b.idx.length
    for (const side of [1, -1]) b.grid(Math.round(12 * q2), Math.round(12 * q2), (u, v) => {
      const r = v * 1.2 - .2, x = -.018 - .017 * u - .004 * r, zr = -.222 + .012 * u, len = .052 * (1 - .35 * (u - .35) ** 2 * 4)
      const th = .0034 * Math.sqrt(Math.max(u * (1 - u), 0)) * 2 * (1 - .8 * Math.max(r, 0))
      return { p: [x, .000 - .010 * r + side * th, zr - r * len], uv: ruv(R.pelvic, u, v), part: PART.pelvic, flex: 0, pt: [u, r, 0, side], s: .5 }
    }, { flip: side > 0 })
    b.mirror(f, fi)
  }
  return b.build()
}

export const mantaPaint = /* glsl */ `
void paint(Pt p, inout Sk k){
  float sd=uSeed*7.3; vec3 P=p.p;
  vec3 ink=vec3(.0060,.0068,.0085), slate=vec3(.0170,.0190,.0230), white=vec3(.78,.80,.79);
  if(uSkin==1){ ink=vec3(.0085,.0095,.0125); slate=vec3(.017,.019,.024); white=vec3(.020,.022,.028); }       // black morph
  if(uSkin==2){ ink=vec3(.58,.60,.62); slate=vec3(.74,.75,.75); white=vec3(.90,.90,.88); }                     // leucistic
  if(uSkin==3){ ink=vec3(.045,.010,.060); slate=vec3(.10,.028,.13); white=vec3(.88,.70,.82); }                 // dusk
  float n1=fbm(P*14.+sd,4), n2=fbm(P*60.+sd,4), n3=fbm(P*240.,3);
  float pore=vnoise(P*900.)*.6+vnoise(P*2100.)*.4;
  k.h=.00005*pore+.00012*n2; k.rough=.46+.10*n2+.05*n3;
  if(p.part==7){
    float r=length(vec2(p.a,p.b)), an=atan(p.b,p.a);
    vec3 iris=mix(vec3(.030,.026,.020),vec3(.20,.165,.10),smoothstep(.42,.85,r)*(.45+.55*vnoise(vec2(an*14.,r*5.))));
    // mantas have a slit pupil half covered by a lacy lid
    float lid=.16+.13*sin(p.a*9.)+.05*sin(p.a*23.); float pu=length(vec2(p.a*.72,p.b*1.12)); float pupil=1.-smoothstep(.46,.53,pu); pupil*=1.-smoothstep(.0,.05,p.b-lid);
    k.col=mix(iris,vec3(.002),pupil); k.col=mix(k.col,vec3(.015),smoothstep(.86,.97,r)); k.rough=.06; k.h=0.; k.ao=1.-.6*smoothstep(.85,1.1,r); return; }
  if(p.part==8){
    float u=p.b; float side=p.side; vec3 c=mix(white*.86,vec3(.10,.085,.09),smoothstep(.12,.6,u));
    if(side>0.) c=mix(ink*4.,c,smoothstep(.02,.16,u));
    // gill plates: feathery bars that strain plankton
    float g=abs(fract(p.a*16.)-.5)*2.; float bars=smoothstep(.25,.6,g)*smoothstep(.35,.5,u); c=mix(c,vec3(.30,.20,.19),bars*.8); float feather=abs(fract(u*70.)-.5)*2.; c*=1.-.35*feather*bars;
    k.col=c*mix(1.,.05,smoothstep(.45,1.,u)); k.h=.0016*bars+.0003*feather*bars; k.rough=.36; k.ao=mix(.85,.05,smoothstep(.1,.85,u)); return; }
  float ax=abs(P.x), z=P.z;
  bool under=(p.part==0&&p.side<0.)||(p.part==6&&p.side<0.);
  if(p.part==9){ // lobes: black outside, white within, freckled
    float inner=p.side>0.?1.:0.; vec3 c=mix(ink,slate,.3+n1*.5); float f=smoothstep(-.55,.35,p.b+n1*.5)*inner; c=mix(c,white*(.9+.2*n1),f*smoothstep(1.,.75,p.a+n1*.2));
    k.col=c; k.h+=.0003*ridged(vec3(p.a*20.,p.b*3.,sd),2); k.rough=.45; k.trans=.05; return; }
  if(p.part==10||p.part==1){ k.col=mix(ink,slate,.4+n1); k.rough=.52; k.h+=.00025*n3; return; }
  if(!under){
    // ---- back: near-black, with two hooked pale shoulder bars meeting a dark T behind the head
    vec3 c=mix(ink,slate,.35+.45*n1+.25*n2);
    vec2 q=vec2(ax,z)+vec2(fbm(P*24.+sd,3),fbm(P*24.+sd+5.,3))*.018;
    float front=.112-.30*pow(max(q.x-.045,0.),1.)-.10*smoothstep(.10,.03,q.x);     // leading border
    float depthB=mix(.020,.066,smoothstep(.02,.115,q.x))*(1.-smoothstep(.135,.225,q.x));
    float bar=smoothstep(front+.003,front-.004,q.y)*smoothstep(front-depthB*1.55,front-depthB*.55,q.y)*smoothstep(.016,.040,q.x)*(1.-smoothstep(.17,.225,q.x));
    float hook=smoothstep(.020,.0,length((q-vec2(.052,.058))*vec2(1.,.55))-.012);
    float pat=sat(bar+hook*.65*step(q.y,front)); pat*=smoothstep(-.35,.25,fbm(P*40.+sd,4)+.35+bar*.3);
    c=mix(c,mix(slate*6.,white*.86,sat(pat*1.25)),pat*(uSkin==1?.35:.92));
    // paler wing tips and trailing hem
    float hem=smoothstep(.030,.0,z-(-.112))*0.; float tip=smoothstep(.455,.50,ax); c=mix(c,white*.55,tip*.55*(.5+n1));
    // long muscle fibres and faint mottling
    float ang=atan(ax-.02,z+.30); float fib=vnoise(vec3(ang*90.,length(vec2(ax,z))*5.,sd)); c*=.88+.24*fib; k.h+=.00016*fib*smoothstep(.10,.2,ax);
    // courtship and cookie-cutter scars, scuffs
    vec2 s1=rot2(1.1)*vec2(P.x,z)*vec2(260.,11.)+sd; float scr=smoothstep(.93,.98,vnoise(vec3(s1,sd)))*smoothstep(.5,.72,vnoise(P*18.+sd)); c=mix(c,slate*9.,scr*.5);
    // around the eye and brow
    if(p.side>1.5){ c=mix(ink,slate,.3+n1*.4); }
    k.col=c; k.rough=.44+.10*n2; 
    // mucus sheen
    return;
  }
  // ---- belly: white, every manta signed with its own spots
  vec3 c=white*(.94+.14*n1)-vec3(.03,.02,.0)*smoothstep(.0,.5,n2);
  vec2 q=vec2(P.x,z);
  float shade_=smoothstep(.19,.43,ax+n1*.03)*.35 + smoothstep(.075,.0,z-mix(-.262,-.108,smoothstep(0.,.30,ax))+n1*.010)*.95*smoothstep(.05,.16,ax);
  c=mix(c,slate*5.2,sat(shade_));
  float lead=smoothstep(.028,.0,mix(.196,-.133,pow(smoothstep(.06,.5,ax),1.15))-z)*smoothstep(.10,.18,ax); c=mix(c,ink*6.,lead*.5);
  // blotches between the gills, scattered spots on the belly
  float sp=0.; for(int i=0;i<2;i++){ float sc=i==0?26.:44.; vec2 g=q*sc+sd*float(i+1); vec2 id=floor(g), f=g-id;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 h=hash33(vec3(id+vec2(x,y),sd+float(i)*9.)); vec2 d=vec2(x,y)+.5+(h.xy-.5)*.8-f; vec2 wc=(id+vec2(x,y)+.5-sd*float(i+1))/sc;
      float zone=smoothstep(.15,.03,abs(wc.x))*smoothstep(.02,-.05,wc.y)*smoothstep(-.235,-.15,wc.y); zone=max(zone,.8*smoothstep(.055,.02,abs(wc.x))*smoothstep(.10,.06,wc.y)*smoothstep(-.02,.02,wc.y)*float(i));
      float r=mix(.10,.42,h.z*h.z); d=rot2(h.x*6.)*d; d.x*=.8; float m=1.-smoothstep(r*.75,r*1.1,length(d)+(vnoise(vec3(g*3.,sd))-.5)*.16); sp=max(sp,m*step(1.-zone*.62,h.y+.001)); } }
  c=mix(c,ink*2.6,sp*.93);
  // gill slits
  float gl=0.; for(int i=0;i<5;i++){ float fi=float(i); float zc=.098-fi*.0215, xc=.058-fi*.0042, L=.024-fi*.0024; float dx=(ax-xc)/L; float zz=z-(zc-.010*dx*dx+.003*dx); gl=max(gl,exp(-zz*zz/(.0020*.0020))*(1.-smoothstep(.75,1.12,abs(dx)))); }
  c=mix(c,vec3(.030,.020,.022),gl*.96); k.ao*=1.-.55*gl;
  float gshade=smoothstep(.09,.05,ax)*smoothstep(.11,.09,z)*smoothstep(.0,.02,z); c*=1.-.06*gshade;
  k.h+=.0003*ridged(vec3(P.x*30.,z*14.,sd),3)*smoothstep(.12,.05,ax);
  k.col=c; k.rough=.50+.06*n2; k.trans=.10*smoothstep(.2,.45,ax);
}
`
