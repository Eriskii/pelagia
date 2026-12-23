import { BufferAttribute, Points, Quaternion, Vector3 } from 'three'
import { PLACES } from '../height'
import { lerp, n3, Prop, rng, sat, smooth, TAU, v3, type V3 } from '../meshing'
import { align, lin, nets, setMat, skin, Stage, yaw, type Ctx, type Put } from './kit'
import { embers, halos, smoke } from './smoke'

const mix = (a: V3, b: V3, t: number): V3 => v3.mix(a, b, sat(t))
interface Spire { x: number; z: number; lx: number; lz: number; h: number; r0: number; r1: number; ph: number; open: boolean }
/** A chimney of minerals: spires that grew into one another, flanges where hot water pooled, a throat that still glows. */
function chimney(seed: number, H: number, R: number, side: number, step: number) {
  const r = rng(seed), sp: Spire[] = [{ x: 0, z: 0, lx: r.range(-.10, .10) * H, lz: r.range(-.10, .10) * H, h: H, r0: R, r1: R * .34, ph: r() * 9, open: true }]
  for (let i = 0; i < side; i++) { const a = i * 2.4 + r(), k = R * r.range(.6, 1.35), h = H * r.range(.22, .74); sp.push({ x: Math.cos(a) * k, z: Math.sin(a) * k, lx: Math.cos(a) * r.range(-.1, .16) * h, lz: Math.sin(a) * r.range(-.1, .16) * h, h, r0: R * r.range(.42, .66), r1: R * r.range(.19, .27), ph: r() * 9, open: i < 2 || r() < .5 }) }
  const fl = [...Array(Math.round(H * .7))].map(() => { const s = sp[r() < .6 ? 0 : r.int(0, sp.length - 1)], t = r.range(.16, .86); return { x: s.x + s.lx * t, z: s.z + s.lz * t, y: t * s.h, r: lerp(s.r0, s.r1, Math.pow(t, .8)) * r.range(1.25, 1.75), k: r() * 9 } })
  const W = Math.max(...sp.map(s => Math.max(Math.abs(s.x), Math.abs(s.x + s.lx), Math.abs(s.z), Math.abs(s.z + s.lz)) + s.r0 * 1.7)) + .5, D = Math.min(1, R / 1.5), tops = sp.filter(s => s.open).map(s => [s.x + s.lx, s.h, s.z + s.lz, s.r1] as [number, number, number, number])
  const f = (x: number, y: number, z: number) => {
    let d = 9; for (const s of sp) { const t = sat(y / s.h), a = Math.hypot(x - s.x - s.lx * t, z - s.z - s.lz * t), q = lerp(s.r0, s.r1, Math.pow(t, .72)) * (1 + .16 * Math.sin(y * 1.9 + s.ph) + .09 * Math.sin(y * 4.3 + s.ph * 2)) + (y < 1.2 ? (1.2 - y) * .5 : 0), e = y > s.h ? Math.hypot(Math.max(a - q * .75, 0), y - s.h) - q * .25 : a - q, h = sat(.5 + .5 * (d - e) / .45); d = lerp(d, e, h) - .45 * h * (1 - h) }
    if (d > 1.6) return d * .8; for (const q of fl) { const dy = y - q.y; if (Math.abs(dy) > .8) continue; const a = Math.hypot(x - q.x, z - q.z), R2 = q.r * (1 + .2 * Math.sin(Math.atan2(z - q.z, x - q.x) * 3 + q.k)), e = Math.max(a - R2, Math.abs(dy + (a / R2) * .16) - .13 + a / R2 * .07), h = sat(.5 + .5 * (d - e) / .22); d = lerp(d, e, h) - .22 * h * (1 - h) }
    const near = Math.min(1, Math.max(0, tops.reduce((m, q) => Math.min(m, Math.hypot(x - q[0], y - q[1], z - q[2]) / (q[3] * 3)), 9))); d += D * near * (.24 - .60 * Math.abs(n3(x * .75 + seed, y * .5, z * .75)) - .36 * Math.abs(n3(x * 1.7 + seed, y * 1.2, z * 1.7)) - .14 * Math.abs(n3(x * 4.1, y * 3.1 + seed, z * 4.1))); for (const q of tops) if (q[3] > step * 1.4) d = Math.max(d, q[3] * .50 - Math.hypot(x - q[0], z - q[2]) - Math.max(0, q[1] - .8 - y) * 2); return d * .7
  }
  const hot = (p: V3) => { let k = 0; for (const q of tops) k = Math.max(k, Math.exp(-Math.hypot(p[0] - q[0], (p[1] - q[1]) * .55, p[2] - q[2]) / (q[3] * 1.3))); return k }
  const g = nets(f, [-W, -1.2, -W], [W, H + .9, W], step, (p, n, ao) => { const t = p[1] / H, k = n3(p[0] * .8 + seed, p[1] * .4, p[2] * .8), h = hot(p); let c = mix(lin(0x3E3129), lin(0x5B5145), t + k * .5); c = mix(c, lin(0x8A4A1E), smooth(.05, .45, k) * .75); c = mix(c, lin(0xB9A24E), smooth(.12, .5, n3(p[0] * 1.3, p[1] * .9 + 9, p[2] * 1.3)) * .7); c = mix(c, lin(0xD9D4C2), smooth(.35, .9, h) + (n[1] < -.35 ? .5 : 0)); return v3.mul(c, .7 + .5 * ao) }, .8, p => hot(p))
  return { g, tops }
}
/** Giant tube worms: ivory tubes, and scarlet plumes that vanish when you come too close. */
function worms(seed: number, q: number) {
  const r = rng(seed), o = new Prop(), pin: number[] = [], n = 26
  for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .4) / n), a = i * 2.39996 + r() * .5, h = r.range(.45, 1.25) * (1.2 - k * .45), b: V3 = [Math.cos(a) * k * .52, -.12, Math.sin(a) * k * .52], lean = .10 + .30 * k + r() * .1, e: V3 = [b[0] + Math.cos(a) * lean * h, h, b[2] + Math.sin(a) * lean * h], mid: V3 = [b[0] + Math.cos(a) * lean * h * .15, h * .6, b[2] + Math.sin(a) * lean * h * .15], rr = r.range(.020, .030) * (q < 1 ? 1.3 : 1), sh = r.range(.75, 1.1)
    const bz = (t: number): V3 => v3.mix(v3.mix(b, mid, t), v3.mix(mid, e, t), t), d = v3.norm(v3.sub(e, mid)); o.tube(q > .5 ? [0, .2, .4, .6, .8, 1].map(bz) : [b, bz(.55), e], t => rr * (1 + .25 * t + .06 * Math.sin(t * 40)), q > .5 ? 5 : 3, t => v3.mul(mix(lin(0x7C6F58), lin(0xE9E4D2), .25 + t), sh), { ao: t => .25 + .75 * t, cap: false }); const c0 = o.count; while (pin.length < c0 * 4) pin.push(0, 0, 0, 0)
    const L = r.range(.15, .27), m = q > .5 ? 5 : 3; o.tube([...Array(m + 1)].map((_, j) => v3.mad(v3.mad(e, d, -.03), v3.norm([d[0] * 1.2, d[1], d[2] * 1.2]), j / m * L)), t => rr * (.8 + 2.3 * Math.sin(Math.pow(t, .62) * 2.95)), q > .5 ? 6 : 4, t => v3.mul(mix(lin(0x8E0A12), lin(0xF2321E), t), sh), { lump: (t, b2) => .22 * Math.sin(b2 * 4 + t * 5), ao: t => .5 + .5 * t, glow: () => 1 }); while (pin.length < o.count * 4) pin.push(e[0], e[1], e[2], 1) }
  const g = o.build(); g.setAttribute('aPin', new BufferAttribute(new Float32Array(pin), 4)); return g
}
/** Pale crabs' worth of company for the rocks: clumps of white mussels. */
export function shells(seed: number, q: number, c0: V3, c1: V3, n = 22) {
  const r = rng(seed), o = new Prop(); for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .5) / n), a = i * 2.39996 + r(), L = r.range(.10, .17), R = k * .5, y = .10 * (1 - k * k), up = v3.norm([Math.cos(a) * k * .9 + (r() - .5) * .7, 1, Math.sin(a) * k * .9 + (r() - .5) * .7]), sd = v3.norm(v3.cross(up, [Math.cos(a + r() * 3), .1, Math.sin(a + r() * 3)])), w = v3.cross(up, sd), b: V3 = [Math.cos(a) * R, y - .035, Math.sin(a) * R], sh = r.range(.7, 1.15)
    for (const s of [1, -1]) o.sheet(q > .5 ? 5 : 2, q > .5 ? 5 : 3, (u, v) => { const t = u, x = (v * 2 - 1), wd = L * .30 * Math.pow(Math.sin(Math.PI * Math.min(.98, Math.pow(t, .7) * .96 + .03)), .75), z = s * (L * .20 * Math.sin(Math.PI * Math.pow(t, .75)) * Math.sqrt(Math.max(0, 1 - x * x)) + .002); return v3.mad(v3.mad(v3.mad(b, up, t * L), sd, x * wd), w, z) }, (u, v) => v3.mul(mix(c0, c1, .5 + .5 * Math.sin(u * 26 + Math.abs(v - .5) * 5)), sh * (.6 + .5 * u)), { flip: s > 0, ao: u => .25 + .75 * u }) }
  return o
}

/** The Warm Chimneys: where the earth breathes out. */
export function makeVents(k: Ctx) {
  const P = PLACES.vents, st = new Stage(k, new Vector3(P.x, -146, P.z), 150, 501), { f } = k, r = st.r, V = (x: number, y: number, z: number) => new Vector3(x, y, z), gy = (x: number, z: number) => f.ground(x, z), GLOW = 'vec3(1.,.27,.05)'; st.dome.set(.030, .085, .130)
  const crust = setMat(st, /* glsl */ `float a1=T3(uTA,vOb,tw,.42).a, a2=T3(uTA,vOb+5.,tw,.10).a, a3=T3(uTA,vOb,tw,1.9).a, st=texture(uTA,vec2(atan(no.z,no.x)*.5+vSeed,vOb.y*.035)).a; n=normalize(ng+rotQ(vQ,N3(vOb,tw,.42)*1.0+N3(vOb,tw,1.9)*.55));
      alb*=.35+1.5*a1*mix(1.,.5+a3,smoothstep(20.,4.,dist)); alb=mix(alb,vec3(.30,.085,.020)*(.5+a1),smoothstep(.52,.72,a2*.6+st*.5)*.75); alb=mix(alb,vec3(.34,.26,.17)*(.6+a3*.7),smoothstep(.60,.78,a2*.45+a1*.6)*.6); float snow=smoothstep(.35,.8,ng.y+a1*.5-.2)*smoothstep(.4,.6,a2); alb=mix(alb,vec3(.62,.60,.52)*(.7+.5*a3),snow*.7);
      ao*=.45+.55*smoothstep(.12,.5,a1); rough=.8+.2*a1; float cr=smoothstep(.34,.10,a1)*smoothstep(.62,.35,a2)*smoothstep(.10,.55,vGlow+.18); emis=${GLOW}*(cr*1.1+pow(vGlow,3.)*1.5*(.4+a1))*(.75+.25*sin(uTime*1.7+vOb.y*2.+vSeed*20.));`)
  const flesh = setMat(st, /* glsl */ `float red=vGlow; float fr=.5+.5*sin(vUv.x*50.+vUv.y*9.); { float c=cos(vUv.x*6.28318*2.); float hair=T3(uTA,vOb*vec3(9.,2.,9.),tw,1.).a; alb*=mix(.9+.1*fr,.35+.9*hair+.35*abs(c),red); alb=mix(alb,vec3(.85,.30,.22),red*smoothstep(.55,.9,hair)*.4); alb*=mix(1.,.55+.45*T3(uTA,vOb*2.,tw,1.).a*1.6,1.-red); } rough=mix(.55,.35,red); trans=red*.6; emis=alb*red*.10;`, { defs: { PIN: '' } })
  const shell = setMat(st, `alb*=.7+.6*T3(uTA,vOb*6.,tw,1.).a; rough=.42;`)
  // ---- the great ones, and the small ones that sprang up around them
  const mouths: { p: Vector3; r: number; h: number }[] = [], big: [number, number, number, number, number][] = [[-4, 2, 18, 2.3, 6], [10, -9, 12, 1.8, 5], [-14, -10, 9, 1.5, 4]]
  big.forEach(([x, z, H, R, sd], i) => { const y = gy(P.x + x, P.z + z) - .7, hi = chimney(11 + i * 7, H, R, sd, .32), lo = chimney(11 + i * 7, H, R, sd, .8), p = V(P.x + x, y, P.z + z); st.add([hi.g, lo.g], [{ p, seed: .1 + i * .27 }], crust, [17, 150])
    hi.tops.forEach(([a, b, c, rr], j) => { const m = V(p.x + a, y + b, p.z + c); mouths.push({ p: m, r: rr * .55, h: j ? 7 : 15 }) }); for (let h = .8; h < H; h += R * .8) st.solid(p.x + (hi.tops[0][0]) * h / H, y + h, p.z + (hi.tops[0][2]) * h / H, lerp(R * 1.25, R * .55, h / H)) })
  const kids = [chimney(71, 3.6, .55, 2, .17), chimney(83, 2.6, .5, 1, .16)], kl = [chimney(71, 3.6, .55, 2, .34), chimney(83, 2.6, .5, 1, .32)], pk: Put[][] = [[], []]
  for (let i = 0; i < 16; i++) { const b = big[i % 3], a = i * 2.4 + r() * .7, d = r.range(3.2, 8.5), x = P.x + b[0] + Math.cos(a) * d, z = P.z + b[1] + Math.sin(a) * d, s = r.range(.55, 1.35), y = gy(x, z) - .25 * s, v = i % 2, q = align(V(r.range(-1, 1), 3, r.range(-1, 1)).normalize(), 1, r() * TAU); pk[v].push({ p: V(x, y, z), q, s, seed: r() }); st.solid(x, y + s, z, .62 * s); st.solid(x, y + 2 * s, z, .42 * s); if (i % 5 === 0) { const t = kids[v].tops[0]; mouths.push({ p: V(t[0], t[1], t[2]).multiplyScalar(s).applyQuaternion(q).add(V(x, y, z)), r: t[3] * .6 * s, h: 5 }) } }
  pk.forEach((l, i) => st.add([kids[i].g, kl[i].g], l, crust, [12, 150]))
  smoke(st, mouths.map((m, i) => ({ p: m.p.clone().setY(m.p.y - m.r * .4), s: m.r, c: [m.h, 1, 1] as V3, seed: i * .137 % 1 })))
  { const e = embers(st, mouths.map(m => m.p), 260, 9, 'vec3(1.,.36,.09)*1.5', .02), pt = new Points(e.g, e.m); pt.renderOrder = 72; st.group.add(pt) }
  // ---- warm light, breathing
  const hot = mouths.slice().sort((a, b) => b.h - a.h || b.r - a.r).slice(0, 5), pits = [V(P.x - 7, 0, P.z + 7), V(P.x + 5, 0, P.z - 2), V(P.x - 10, 0, P.z - 4)].map(v => v.setY(gy(v.x, v.z) + 1.5))
  st.tick.push(() => { const t = performance.now() / 1000; hot.forEach((m, i) => st.lamp(i, m.p.x, m.p.y + .5, m.p.z, (i ? 70 : 120) * (.85 + .15 * Math.sin(t * 1.3 + i * 2)), [1, .36, .10])); pits.forEach((p, i) => st.lamp(5 + i, p.x, p.y, p.z, 64 * (.8 + .2 * Math.sin(t * .9 + i * 4)), [1, .30, .07])) })
  halos(st, [...hot.map((m, i) => ({ p: m.p.clone().add(V(0, .6, 0)), s: i ? 4.5 : 7, c: [.42, .13, .03] as V3 })), ...pits.map(p => ({ p, s: 6.5, c: [.30, .085, .02] as V3 }))])
  // ---- worms crowd wherever the water is warm
  const wh = worms(5, 1), wl = worms(5, .3); for (const [i, b] of [...big, [2, 3, 0, 1, 0], [-9, 9, 0, 1, 0]].entries()) { const l: Put[] = []; for (let j = 0; j < 13; j++) { const a = r() * TAU, d = b[3] * 1.2 + Math.abs(r.gauss()) * 2.2 + .5, x = P.x + b[0] + Math.cos(a) * d, z = P.z + b[1] + Math.sin(a) * d, n = f.normal(x, z, V(0, 1, 0), .8); l.push({ p: V(x, gy(x, z) - .04, z), q: align(n, .6, r() * TAU), s: r.range(.75, 1.9), seed: r(), c: [1, 1, 1] }) } void i; st.add([wh, wl], l, flesh, [4.5, 70]) }
  { const a = shells(9, 1, lin(0xC9C0A8), lin(0xEDE8DA)), b = shells(9, .3, lin(0xC9C0A8), lin(0xEDE8DA)); for (let g = 0; g < 4; g++) { const l: Put[] = []; for (let i = 0; i < 15; i++) { const an = (g + r()) / 4 * TAU, d = 5 + r() * 15, x = P.x - 3 + Math.cos(an) * d, z = P.z - 2 + Math.sin(an) * d, n = f.normal(x, z, V(0, 1, 0), .5); l.push({ p: V(x, gy(x, z), z), q: align(n, .9, r() * TAU), s: r.range(.7, 1.6), seed: r() }) } st.add([a, b], l, shell, [2.5, 45]) } }
  // ---- the ground: glassy crust with the fire still in its cracks, and snowdrifts of bacteria
  const floor = setMat(st, /* glsl */ `vec3 w=triW(normalize(vN)); float r=length(vUv), a1=T3(uTA,vWp,w,.38).a, a2=T3(uTA,vWp,w,.071).a, a3=T3(uTA,vWp,w,1.7).a; vec3 n=normalize(normalize(vN)+N3(vWp,w,.38)*.9+N3(vWp,w,1.7)*.35); vec3 c=worley(vWp.xz*.36+.35*(a1-.5),1.), c2=worley(vWp.xz*1.05+.3*a1,1.); float e=c.y-c.x, e2=c2.y-c2.x, near=smoothstep(.62,.12,r+a2*.25);
      float hot=(smoothstep(.10,.015,e)+smoothstep(.07,.01,e2)*.35)*near*smoothstep(.35,.6,a2+near*.25)*(.7+.3*sin(uTime*1.1+c.z*30.)); float mat=smoothstep(.50,.66,a2*.75+a1*.35-r*.22+.04)*(1.-hot); vec3 alb=mix(vec3(.05,.042,.040)*(.4+a1),mix(vec3(.66,.64,.55),vec3(.62,.45,.13),smoothstep(.45,.75,a3*.5+c.z*.4))*(.45+.75*a3),mat);
      Surf s; s.albedo=alb; s.n=n; s.rough=.7; s.metal=0.; s.ao=.4+.6*smoothstep(0.,.3,e)*a1; s.trans=0.; s.irid=0.; s.sheen=0.; s.emis=vec3(0.); vec3 V=normalize(uCam-vWp); float fade=smoothstep(1.,.72,r); vec3 col=(local(s,vWp)+alb*ambientAt(vWp,n)*s.ao+${GLOW}*hot*2.6)*fade; float al=max(mat*.9,smoothstep(.9,.35,r)*.8)*fade; o=vec4(applyWater(col/max(fade,.01),vWp)*al+${GLOW}*hot*fade*exp(-uC*distance(uCam,vWp))*.4,al); void(V);`.replace(' void(V);', ''), { blend: 'over' })
  st.add([skin(f, P.x - 2, P.z - 1, 31, 96)], [{ p: V(0, 0, 0) }], floor, [80], { order: 5 })
  // ---- fallen pieces of older chimneys
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 6 + r() * 34, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; k.S.add(r() < .7 ? 'boulder' : 'slab', r.int(0, 5), V(x, gy(x, z) - .1, z), r.range(.25, 1.1), align(f.normal(x, z, V(0, 1, 0), .5), .6, r() * TAU), r()) }
  void Quaternion; void yaw
  return st
}
