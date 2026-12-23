import { DoubleSide, GLSL3, Group, Mesh, Quaternion, ShaderMaterial, Vector3, Vector4 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { rng, smooth } from '../core/math'
import { GLSL_WATER, W } from '../water/optics'
import { ball, bar, C, chip, gear, lathe, M, put, scallop, slab, snail } from './bits'
import { lerp, n3, Prop, TAU, v3, type V3 } from './meshing'
import { Colliders } from './layout'
import type { Ground } from '../sim/body'

/** The Workshop. A round hall under the south tower, dug, tiled and lit by its tenants. Local metres; the door tunnel runs out along +z. */
export const HIVE = new Vector3(190, -60, -430)
const A = 2.78, B = 2.12, E = 2.7, CY = .42, TUN = { x: .44, h: .62, z0: 2.35, z1: 5.0 }
const dome = (d: V3): V3 => { const h = Math.hypot(d[0], d[2]), t = Math.pow(Math.pow(h / A, E) + Math.pow(Math.abs(d[1]) / B, E), -1 / E); return [d[0] * t, d[1] * t + CY, d[2] * t] }
/** Height of the floor: a sunken ring around the lantern, a terrace of benches, and the way out. */
export const floorAt = (x: number, z: number) => { const r = Math.hypot(x, z), t = .15 * smooth(1.30, 1.66, r); return Math.max(t, Math.abs(x) < TUN.x + .25 && z > 1.6 ? .15 + .62 * smooth(2.2, 5.0, z) : t) }

export const hiveMaterial = (ghost = false) => new ShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, transparent: ghost, depthWrite: !ghost, uniforms: { ...W, uLit: { value: 0 }, uFit: { value: 0 } },
  vertexShader: /* glsl */ `in vec4 aCol; in vec2 aSway; out vec3 vW,vN,vO; out vec4 vC; out vec2 vM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vO=position; vC=aCol; vM=aSway; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `${GLSL_NOISE}${GLSL_WATER}
  in vec3 vW,vN,vO; in vec4 vC; in vec2 vM; uniform float uLit,uFit; out vec4 o;
  float hgt(vec3 p,int m){ if(m==0) return vnoise(p*11.)*.55+vnoise(p*34.)*.25+vnoise(p*95.)*.12; if(m==1) return vnoise(p*16.)*.3; if(m==2) return vnoise(p*vec3(260.,30.,260.))*.10+vnoise(p*40.)*.08; if(m==5) return vnoise(p*vec3(12.,160.,160.))*.5; if(m==4) return vnoise(p*60.)*.05; return vnoise(p*50.)*.07; }
  void main(){
    vec3 n=normalize(vN), V=normalize(uCam-vW); if(dot(n,V)<0.) n=-n;
    #ifdef GHOST
    { float f=pow(1.-abs(dot(n,V)),1.7); vec3 c=mix(vec3(1.,.80,.50),vec3(.45,1.,.60),uFit); float sc=.8+.2*sin(vW.y*420.-uTime*5.); o=vec4(c*(f*1.9+.26)*sc*(.85+.15*sin(uTime*3.)),.16+f*.3); return; }
    #endif
    int m=int(vM.x+.5); vec3 P=vO; float e=.0016, h0=hgt(P,m); vec3 g=vec3(hgt(P+vec3(e,0,0),m),hgt(P+vec3(0,e,0),m),hgt(P+vec3(0,0,e),m))-h0; g=(g-dot(g,n)*n)/e; 
    Surf s; s.albedo=vC.rgb; s.rough=.8; s.metal=0.; s.ao=vC.a; s.trans=0.; s.irid=0.; s.emis=vec3(0.); s.sheen=0.; float bk=.010, n1=vnoise(P*3.1), n2=vnoise(P*23.);
    if(m==0){ s.albedo*=.80+.34*n1+.16*(n2-.5); s.rough=.86; bk=.012; s.sheen=.15; }
    else if(m==1){ s.albedo*=.75+.5*n1; s.rough=.38; s.trans=.8; bk=.010; }
    else if(m==2){ s.metal=1.; s.rough=.25+.22*n2; s.albedo*=mix(vec3(.60,.78,.68),vec3(1.),smoothstep(.10,.40,vnoise(P*27.)*.8+vC.a*.25)); bk=.0010; }
    else if(m==3){ s.rough=.30+.15*n2; s.trans=1.; s.albedo*=.75; bk=.006; s.emis=vC.rgb*pow(1.-abs(dot(n,V)),2.)*.30; }
    else if(m==4){ s.rough=.24; s.irid=.35; bk=.002; }
    else if(m==5){ s.albedo*=.7+.6*vnoise(P*vec3(6.,90.,90.)); s.rough=.62; bk=.0016; }
    else if(m==7){ s.rough=.42; bk=.002; }
    else if(m==8){ s.rough=.12; bk=0.; }
    else if(m==6){ // a floor of small tiles, laid in rings by someone with six legs and all the time in the world
      float r=length(P.xz), a=atan(P.z,P.x), w=.058, k=floor(r/w), N=max(6.,floor(6.2832*(k+.5)*w/.066)), u=(a/6.2832+.5)*N+mod(k,2.)*.5, id=mod(floor(u),N); vec2 q=vec2((fract(u)-.5)*6.2832*(k+.5)*w/N,(fract(r/w)-.5)*w); float rr=hash12(vec2(k,id)); vec2 b=abs(q)-vec2(3.1416*(k+.5)*w/N,w*.5)+.012; float sd=length(max(b,0.))+min(max(b.x,b.y),0.)-.012, ed=smoothstep(-.0005,-.0055,sd);
      float ray=cos(a*12.+r*3.4), sp=smoothstep(-.1,.1,sin(a*3.-r*9.)); vec3 t1=vec3(.60,.25,.14),t2=vec3(.80,.62,.42),t3=vec3(.05,.30,.29),t4=vec3(.72,.34,.09); vec3 c=mix(t1,t2,sp); c=mix(c,t3,step(.72,ray)*step(.5,r)*step(r,1.32)); c=mix(c,t4,step(r,.42)); c*=.72+.5*rr; if(r>1.62) c=mix(c,vec3(.36,.15,.09)*(.7+.5*rr),smoothstep(1.62,1.72,r)); float gl=step(.86,hash12(vec2(id,k+7.)));
      s.albedo=mix(vec3(.10,.050,.032),c,ed); s.rough=mix(.9,mix(.42,.16,gl),ed); s.irid=gl*ed*.3; s.ao*=mix(.55,1.,ed); vec2 dn=normalize(q+1e-5)*smoothstep(-.012,-.001,sd)*ed*.5; vec3 rd=vec3(cos(a),0.,sin(a)), td=vec3(-sin(a),0.,cos(a)); n=normalize(n+rd*dn.y+td*dn.x+(vec3(hash12(vec2(k,id)+.3),0.,hash12(vec2(id,k)+.7))-.5)*.09*ed); bk=.0004; }
    n=normalize(n-g*bk); s.n=n; s.emis+=vC.rgb*vC.rgb*vM.y*(1.4+.12*sin(uTime*2.3+vO.x*9.+vO.z*7.)) + vC.rgb*uLit;
    vec3 col=shade(s,vW,n,.5); o=vec4(applyWater(col,vW),1.);
  }`, defines: ghost ? { GHOST: 1 } : {},
})

export interface Nook { p: V3; q: Quaternion; d: V3; kind: 'home' | 'shelf' }
export interface Post { x: number; z: number; yaw: number }
export class Hive implements Ground {
  group = new Group(); col = new Colliders(); homes: Nook[] = []; shelf: Nook[] = []; posts: Post[] = []; lamps: { p: Vector3; c: V3; k: number }[] = []; big: Mesh[] = []; mat = hiveMaterial(); tris = 0
  bench = { x: 0, z: -1.52, y: .335 }
  constructor() {
    this.group.position.copy(HIVE); const o = new Prop(), r = rng(77); this.cells(o, r); this.floor(o); this.tunnel(o); this.furniture(o, r); const g = o.build(); this.tris = o.idx.length / 3; const m = new Mesh(g, this.mat); m.frustumCulled = false; this.group.add(m)
    for (const [x, y, z, R, teeth, c] of [[-1.72, 1.18, -1.72, .34, 18, C.brass], [-1.33, 1.52, -1.86, .20, 11, C.copper], [1.86, 1.30, -1.56, .28, 15, C.copper]] as [number, number, number, number, number, V3][]) { const q = new Prop(); gear(q, [0, 0, 0], R, teeth, c, { hole: .22 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; bar(q, [[Math.cos(a) * R * .2, Math.sin(a) * R * .2, 0], [Math.cos(a) * R * .95, Math.sin(a) * R * .95, 0]], R * .05, c) } const w = new Mesh(q.build(), this.mat); w.position.set(x, y, z); w.rotation.y = Math.atan2(-x, -z); w.userData.v = (c === C.copper ? -1 : 1) * 3.2 / teeth; this.big.push(w); this.group.add(w) }
  }
  // ---- standing on it
  at(x: number, z: number) { return HIVE.y + floorAt(x - HIVE.x, z - HIVE.z) } ground(x: number, z: number) { return this.at(x, z) }
  normal(x: number, z: number, o = new Vector3(), e = .05) { const k = Math.min(e, .08); return o.set(this.at(x - k, z) - this.at(x + k, z), 2 * k, this.at(x, z - k) - this.at(x, z + k)).normalize() } groundNormal(x: number, z: number, o: Vector3, e = .05) { return this.normal(x, z, o, e) }
  /** Nobody leaves through a wall. */
  confine(p: Vector3, r: number) {
    let x = p.x - HIVE.x, y = p.y - HIVE.y, z = p.z - HIVE.z; if (z > TUN.z0 - .25 && Math.abs(x) < TUN.x + .35) { const w = Math.max(.02, TUN.x * .86 - r); x = Math.max(-w, Math.min(w, x)); const f = floorAt(x, z), top = f + TUN.h - r * .9; if (y > top) y = Math.max(f + .02, top); z = Math.min(z, TUN.z1 + .1) }
    else { const dy = Math.max(0, y - CY), k = Math.pow(Math.pow(Math.hypot(x, z) / (A - .10 - r), E) + Math.pow(dy / (B - .08 - r), E), 1 / E); if (k > 1) { x /= k; z /= k; y = y > CY ? CY + dy / k : y } } p.set(x + HIVE.x, y + HIVE.y, z + HIVE.z)
  }
  /** Turn the sea's lights off and these on. */
  light(on: boolean, t = 0) { W.uRoom.value = on ? 1 : 0; if (on) this.lamps.forEach((l, i) => { const f = 1 + .05 * Math.sin(t * 2.1 + i * 2) + .03 * Math.sin(t * 7.3 + i * 5); (W.uLamp.value[i] as Vector4).set(l.p.x + HIVE.x, l.p.y + HIVE.y, l.p.z + HIVE.z, l.k * f); W.uLampC.value[i].set(...l.c) }) }
  spin(dt: number, fast: number) { for (const w of this.big) w.rotation.z += w.userData.v * dt * (1 + fast * 5) }

  // ---- honeycomb: the cells are the exact Voronoi diagram of evenly strewn points, so every wall is shared and none repeat
  private cells(o: Prop, r: ReturnType<typeof rng>) {
    const N = 400, all: V3[] = []; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) * 2 / N, h = Math.sqrt(1 - y * y), a = i * 2.399963; all.push(v3.norm([Math.cos(a) * h + (r() - .5) * .10, y + (r() - .5) * .10, Math.sin(a) * h + (r() - .5) * .10])) }
    // let neighbours push each other apart until most of them are hexagons, as bees do
    for (let k = 0; k < 26; k++) { const f = all.map(() => [0, 0, 0] as V3); for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const dx = all[i][0] - all[j][0], dy = all[i][1] - all[j][1], dz = all[i][2] - all[j][2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > .16) continue; const w = .0000026 / (d2 * d2 * d2 + 1e-6) * 2; f[i][0] += dx * w; f[i][1] += dy * w; f[i][2] += dz * w; f[j][0] -= dx * w; f[j][1] -= dy * w; f[j][2] -= dz * w } for (let i = 0; i < N; i++) { const l = v3.len(f[i]), m = l > .03 ? .03 / l : 1; all[i] = v3.norm(v3.add(all[i], v3.mul(f[i], m))) } }
    const D = all.filter(d => d[1] > -.40)
    const shelfAt: V3[] = [[-.62, .16, -1], [-.37, .20, -1], [-.13, .17, -1], [.13, .20, -1], [.38, .17, -1], [.64, .19, -1]].map(d => v3.norm(d as V3)), taken = new Map<number, number>(); shelfAt.forEach((s, k) => { let b = -1, bd = -2; D.forEach((d, i) => { const c = v3.dot(d, s); if (c > bd && !taken.has(i)) { bd = c; b = i } }); taken.set(b, k) }); const homes: number[] = []
    D.forEach((d, i) => {
      const hole = d[2] > 0 && Math.abs(d[0]) < .20 && d[1] < .16 && d[1] > -.30; if (hole) return
      const a = v3.norm(Math.abs(d[1]) > .95 ? v3.cross([1, 0, 0], d) : v3.cross([0, 1, 0], d)), b = v3.cross(d, a); let poly: [number, number][] = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]
      for (let j = 0; j < D.length; j++) { if (j === i || v3.dot(D[j], d) < .84) continue; const q = v3.sub(d, D[j]), c0 = v3.dot(q, d), cx = v3.dot(q, a), cy = v3.dot(q, b), f = (p: [number, number]) => c0 + cx * p[0] + cy * p[1], out: [number, number][] = []; for (let k = 0; k < poly.length; k++) { const p = poly[k], n = poly[(k + 1) % poly.length], fp = f(p), fn = f(n); if (fp >= 0) out.push(p); if (fp * fn < 0) { const t = fp / (fp - fn); out.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t]) } } poly = out }
      if (poly.length < 3) return; const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, R = poly.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / poly.length * .93
      const el = d[1], sh = taken.get(i), front = d[2] > .55, k = r(), low = el < -.13, home = sh === undefined && !front && el > .13 && el < .46 && homes.length < 8 && homes.every(h => v3.dot(D[h], d) < .86) && k < .5; if (home) homes.push(i)
      const kind = sh !== undefined ? 'shelf' : home ? 'home' : low ? 'cap' : k < .20 ? 'cap' : k < .35 ? 'lamp' : el < .55 && k < .82 ? 'store' : 'open', dep = kind === 'cap' ? .035 : kind === 'home' ? .36 : kind === 'shelf' ? .30 : kind === 'lamp' ? .10 : r.range(.16, .28)
      const prof: [number, number, number][] = kind === 'cap' ? [[1, -.020, 0], [.95, -.026, .03], [.885, -.004, .1], [.84, .030, .2], [.78, .034, .25], [.6, .016, .3], [.3, .002, .5], [0, -.004, 1]] : [[1, -.020, 0], [.955, -.027, .03], [.90, -.012, .1], [.862, .03, .2], [.85, dep * .4, .25], [.83, dep * .8, .3], [.76, dep * .97, .35], [.5, dep, .4], [0, dep, 1]]
      const S = 5, m = poly.length * S, base = o.count, hue = r(), rim: V3 = v3.mix(C.clay, C.claylt, .25 + .5 * hue), inn: V3 = kind === 'cap' ? v3.mix(C.wax, [.62, .26, .10], hue) : kind === 'lamp' ? [1, .60, .24] : v3.mix(C.clay, [.30, .13, .10], hue), pts: V3[] = []
      const at = (gx: number, gy: number, z: number): V3 => { const dr = v3.norm(v3.add(d, v3.add(v3.mul(a, gx), v3.mul(b, gy)))), p = dome(dr); return v3.mad(p, dr, z) }
      for (const [s, z, rd] of prof) for (let e = 0; e < m; e++) { const p = poly[Math.floor(e / S)], n = poly[(Math.floor(e / S) + 1) % poly.length], t = (e % S) / S, x = p[0] + (n[0] - p[0]) * t - cx, y = p[1] + (n[1] - p[1]) * t - cy, l = Math.hypot(x, y) || 1, k2 = lerp(l, R, rd) * s / l, w = s < .99 ? .006 * n3(d[0] * 20 + x * 40, d[1] * 20 + y * 40, z * 30) : 0; pts.push(at(cx + x * k2, cy + y * k2, z + w)) }
      // smooth normals from the faces, then one shared normal along the common edge
      const nr: V3[] = pts.map(() => [0, 0, 0]), tri: [number, number, number][] = [], L = prof.length; for (let g = 0; g < L - 1; g++) for (let e = 0; e < m; e++) { const p = g * m + e, q = g * m + (e + 1) % m; tri.push([p, q, p + m], [q, q + m, p + m]) } for (const t of tri) { const n = v3.cross(v3.sub(pts[t[1]], pts[t[0]]), v3.sub(pts[t[2]], pts[t[0]])); for (const v of t) nr[v] = v3.add(nr[v], n) }
      const flip = v3.dot(nr[m * 2], d) > 0 ? -1 : 1; pts.forEach((p, v) => { const g = Math.floor(v / m), [s, z] = prof[g], n = g === 0 ? v3.mul(v3.norm(p), -1) : v3.mul(v3.norm(nr[v]), flip), deep = g / (L - 1), hot = kind === 'lamp' && g > 3 ? 1.5 : kind === 'cap' && g > 2 ? .055 * (hue > .5 ? 2.4 : 1) : kind === 'shelf' && g > 4 ? .30 : kind === 'home' && g > 4 ? .12 : 0; o.vert(p, n, [s, z], g < 3 ? rim : kind === 'shelf' ? v3.mix(inn, [.95, .55, .24], .6) : inn, (kind === 'cap' ? (g === 2 || g === 3 ? .6 : 1) : lerp(1, .34, smooth(.12, .7, deep))) * lerp(.55, 1, smooth(-.35, .3, p[1])), kind === 'cap' && g > 2 ? M.wax : M.clay, hot) })
      for (const t of tri) o.idx.push(base + t[0], base + t[1], base + t[2])
      // what is kept inside: things sit on the lowest edge of the cell
      const up = v3.dot(b, [0, 1, 0]) > 0 ? 1 : -1, bot = (f: number, s = 0): V3 => at(cx + s * R, cy - up * R * .80, dep * f), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-d[0], 0, -d[2]).normalize())
      if (kind === 'home') this.homes.push({ p: bot(.42), q, d, kind }); if (kind === 'shelf') this.shelf[sh!] = { p: bot(.52), q, d, kind }
      if (kind === 'store') { const w = r(), n = r.int(3, 7); for (let j = 0; j < n; j++) { const p = v3.add(bot(.35 + .45 * r(), (r() - .5) * 1.1), [0, .012, 0]), sq = q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(r() - .5, r(), r() - .5).normalize(), r() * 6)), s = r.range(.026, .046); this.bit(o, w < .25 ? 0 : w < .45 ? 1 : w < .65 ? 2 : w < .82 ? 3 : 4, v3.add(p, [0, s * .4, 0]), s, sq, r) } if (r() < .4) this.bit(o, r.int(0, 4), v3.add(bot(.6), [0, .06, 0]), .05, q, r) }
      if (kind === 'lamp') { const p = at(cx, cy, .02); ball(o, p, .030, [1, .74, .42], { mat: M.wax, glow: 2.4, seg: 10 }) }
    })
  }
  private bit(o: Prop, k: number, p: V3, s: number, q: Quaternion, r: ReturnType<typeof rng>) {
    const g = r.pick([C.sea, C.sky, C.rose, C.lime, C.amber] as const) as V3; if (k === 0) ball(o, p, s * .5, v3.mix(C.pearl, C.rose, r() * .25), { mat: M.pearl, seg: 10 }); else if (k === 1) gear(o, p, s, r.int(8, 11), r() < .6 ? C.brass : C.copper, { q, seg: 4 }); else if (k === 2) { const a = r() * 9; chip(o, p, t => s * (.8 + .16 * Math.sin(t * 3 + a) + .1 * Math.cos(t * 2 + a * 2)), s * .32, g, { q, seg: 14 }) } else if (k === 3) scallop(o, p, s * 1.7, C.cream, [.80, .34, .24], { q, seg: 36 }); else snail(o, p, s * 1.5, C.cream, [.55, .24, .12], { q, seg: 8 })
  }
  private floor(o: Prop) {
    const occ = (x: number, z: number) => { let a = 1; const r = Math.hypot(x, z); a *= lerp(1, .42, smooth(2.25, 2.72, r)); for (const p of this.postList()) { const d = Math.hypot(x - p[0], z - p[1]); a *= 1 - .55 * Math.exp(-d * d / .05) } const q = Math.max(Math.abs(x) - .58, 0), w = Math.max(Math.abs(z + 1.52) - .20, 0); a *= 1 - .6 * Math.exp(-(q * q + w * w) / .012); a *= 1 - .4 * smooth(.16, .02, Math.abs(r - 1.48)); return a }
    o.sheet(64, 120, (u, v) => { const r = u * 2.95, a = v * TAU; return [Math.cos(a) * r, floorAt(Math.cos(a) * r, Math.sin(a) * r > 1.6 ? 1.5 : Math.sin(a) * r), Math.sin(a) * r] }, () => C.clay, { flip: true, sway: () => M.floor, ao: (_u, _v, p) => occ(p[0], p[2]) })
  }
  private tunnel(o: Prop) {
    const { x: w, h, z0, z1 } = TUN, wall = (n: number) => v3.mix(C.clay, [.26, .12, .09], n)
    o.sheet(46, 40, (u, v) => { const z = lerp(z0, z1 + .3, u), a = v * TAU, f = floorAt(0, z), rr = 1 + .10 * n3(Math.cos(a) * 1.4, Math.sin(a) * 1.4, z * 2.4) + .05 * n3(Math.cos(a) * 4, Math.sin(a) * 4, z * 7), sn = Math.sin(a), y = sn > -.45 ? sn : -.45; return [Math.cos(a) * w * rr * (sn < -.45 ? 1 : 1), f + h * .31 + y * h * .69 * (sn > -.45 ? rr : 1), z] }, (u, v) => wall(.3 + .5 * u + .2 * Math.sin(v * 9)), { flip: true, sway: () => M.clay, ao: (u, v) => lerp(1, .45, u) * (.6 + .4 * Math.max(0, Math.sin(v * TAU) + .4)) })
    // a doorframe of shells and brass
    const n = 40, P: V3[] = []; for (let i = 0; i <= n; i++) { const a = lerp(-.98, Math.PI + .98, i / n); P.push([Math.cos(a) * (w + .10), .15 + h * .34 + Math.sin(a) * (h * .70 + .06), z0 + .13 - .10 * Math.abs(Math.cos(a)) + (Math.abs(Math.cos(a)) > .5 ? .0 : -.03)]) } o.tube(P, () => .135, 14, t => v3.mix(C.claylt, C.clay, .5 + .5 * Math.sin(t * 40)), { sway: () => M.clay, lump: (t, a) => .10 * n3(t * 14, Math.cos(a) * 2, Math.sin(a) * 2) }); for (let i = 2; i < n - 1; i += 2) { const p = P[i]; if (i % 4 === 0) ball(o, [p[0] * .93, p[1], p[2] - .115], .030, C.pearl, { mat: M.pearl, seg: 12 }); else scallop(o, [p[0] * .93, p[1] - .02, p[2] - .11], .062, C.cream, [.82, .36, .26], { q: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI) }) }
    // sea light from outside, at the far end
    o.sheet(3, 24, (u, v) => { const a = v * TAU; return [Math.cos(a) * u * w * 1.3, floorAt(0, z1) + h * .3 + Math.sin(a) * u * h, z1 + .28] }, () => [.10, .42, .62], { sway: () => M.wax, glow: u => 1.6 * (1 - u * .6) })
    for (const z of [2.95, 3.95]) for (const s of [1, -1]) { const y = floorAt(0, z) + .36; bar(o, [[s * w * .93, y, z], [s * w * .74, y + .03, z]], .006, C.brass); ball(o, [s * w * .72, y - .01, z], .026, [1, .70, .36], { mat: M.wax, glow: 2.2, seg: 10 }) }
  }
  private postList(): [number, number][] { const a: [number, number][] = []; for (let i = 0; i < 9; i++) { const t = [-2.45, -2.02, -1.58, -1.12, 1.12, 1.58, 2.02, 2.45, 2.86][i] * 1.0; if (i === 8) continue; const an = t; a.push([Math.sin(an) * 2.02, -Math.cos(an) * 2.02 * .98]) } return a }
  private furniture(o: Prop, r: ReturnType<typeof rng>) {
    // the great lantern: a glass bell in a brass cage, hung from the middle of the roof
    const L: V3 = [0, 1.50, 0]; bar(o, [[0, 2.55, 0], [.02, 2.2, 0], [0, 1.98, 0], [0, 1.80, 0]], t => .016 - t * .004, C.brass); lathe(o, [0, 1.76, 0], [[.0, .07], [.05, .06], [.09, .02], [.20, -.02], [.215, -.04], [.19, -.05]], C.brass, { mat: M.brass, seg: 32 }); lathe(o, L, [[.004, -.25], [.10, -.225], [.18, -.12], [.205, .02], [.185, .15], [.12, .22]], [1, .66, .32], { mat: M.wax, glow: 1.7, seg: 32 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, P: V3[] = []; for (let j = 0; j <= 12; j++) { const t = j / 12, R = .225 * Math.sin(.42 + t * 2.62); P.push([Math.cos(a) * R, 1.74 - t * .54, Math.sin(a) * R]) } bar(o, P, .007, C.brass) } lathe(o, [0, 1.20, 0], [[.0, -.05], [.022, -.035], [.014, -.012], [.055, .0], [.06, .014]], C.brass, { mat: M.brass }); this.lamps.push({ p: new Vector3(0, 1.36, 0), c: [1, .76, .54], k: 3.0 })
    // strings of small lights and drying kelp between the walls
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .35, b = a + 2.1 + .3 * Math.sin(i * 3), y = 1.62 + .16 * Math.sin(i * 2.3), p: V3 = [Math.cos(a) * 2.2, y, Math.sin(a) * 2.2], q: V3 = [Math.cos(b) * 2.2, y + .1, Math.sin(b) * 2.2], P: V3[] = []; for (let j = 0; j <= 26; j++) { const t = j / 26, m = v3.mix(p, q, t); m[1] -= .34 * Math.sin(t * Math.PI); P.push(m) } bar(o, P, .0045, C.wood, M.wood, 0, 5); for (let j = 2; j < 26; j += 3) { const c = [C.amber, C.rose, C.sea, C.cream][(j + i) % 4]; ball(o, [P[j][0], P[j][1] - .022, P[j][2]], .015, v3.mix(c, [1, .75, .45], .45), { mat: M.wax, glow: 1.5, seg: 8 }) } }
    // the big bench
    const B = this.bench, wood = (u: number, a: number): V3 => v3.mix(C.wood, [.36, .19, .09], .5 + .5 * Math.sin(a * 3 + u * 5)); slab(o, [B.x, B.y - .028, B.z], [.56, .028, .20], C.wood, { mat: M.wood, col: wood, lump: .04, seg: 48 }); for (const [x, z] of [[-.44, -.11], [.44, -.11], [-.44, .11], [.44, .11]]) for (let j = 0; j < 3; j++) ball(o, [B.x + x, .165 + j * .052, B.z + z], [.052 - j * .006, .030, .050 - j * .005], v3.mix(C.clay, [.32, .28, .25], r()), { seg: 12, lump: .12 }); this.lamps.push({ p: new Vector3(B.x + .05, .98, B.z + .22), c: [1, .86, .70], k: .60 })
    bar(o, [[B.x + .50, B.y, B.z - .12], [B.x + .52, B.y + .22, B.z - .13], [B.x + .51, B.y + .47, B.z - .10], [B.x + .38, B.y + .60, B.z - .05]], .009, C.brass); lathe(o, [B.x + .36, B.y + .57, B.z - .045], [[.012, .04], [.03, .03], [.075, -.02], [.08, -.03]], C.copper, { mat: M.brass }); ball(o, [B.x + .36, B.y + .545, B.z - .045], .024, [1, .78, .5], { mat: M.wax, glow: 2.6, seg: 12 })
    for (let i = 0; i < 9; i++) { const x = r.range(-.54, -.47), z = r.range(-.15, .15); this.bit(o, r.int(0, 4), [B.x + x, B.y + .018, B.z + z], r.range(.018, .03), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -1.4 + r() * .4), r) }
    for (let x = -.5; x <= .5; x += .125) this.ball(x, B.y - .06, B.z, .20)
    // small benches along the terrace, one crab at each
    this.postList().forEach(([x, z], i) => { const a = Math.atan2(-x, -z), y = .15, R = .165; for (let j = 0; j < 2; j++) ball(o, [x, y + .02 + j * .040, z], [.10 - j * .02, .032, .10 - j * .02], v3.mix(C.clay, [.34, .30, .27], r()), { seg: 14, lump: .1 }); lathe(o, [x, y + .10, z], [[.002, -.012], [R * .9, -.012], [R, -.004], [R, .008], [R * .95, .013], [.002, .013]], C.wood, { mat: M.wood, seg: 26, lump: .06, col: wood }); this.ball(x, y + .06, z, .15); const k = i % 6, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number, h = .125): V3 => [x + u * c + v * s, y + h, z - u * s + v * c], q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), a + .5), lay = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
      if (k === 0) { gear(o, at(0, 0, .16), .05, 12, C.brass, { q }); gear(o, at(.06, .02, .118), .032, 9, C.copper, { q: lay }) } else if (k === 1) snail(o, at(0, 0, .155), .075, C.cream, C.rose, { q }); else if (k === 2) { chip(o, at(0, 0, .155), t => .04 + .008 * Math.cos(t * 5), .010, C.sea, { q }); bar(o, [at(0, 0, .112), at(0, 0, .2)], .004, C.brass) } else if (k === 3) scallop(o, at(0, 0, .115), .08, C.cream, [.8, .3, .2], { q }); else if (k === 4) { lathe(o, at(0, 0, .113), [[.03, 0], [.034, .01], [.012, .02], [.012, .05], [.03, .06]], C.copper, { mat: M.brass }); ball(o, at(0, 0, .185), .02, C.pearl, { mat: M.pearl }) } else { for (let j = 0; j < 5; j++) ball(o, at(-.03 + j * .015, .01 * Math.sin(j * 2), .124 + (j === 2 ? .02 : 0)), .011, C.pearl, { mat: M.pearl, seg: 8 }) }
      for (let j = 0; j < 3; j++) this.bit(o, r.int(0, 4), at(r.range(-.11, .11), r.range(-.02, .10), .122), .013, lay, r); ball(o, at(.115, -.05, .14), .013, [1, .72, .4], { mat: M.wax, glow: 2.4, seg: 8 }); bar(o, [at(.115, -.05, .112), at(.115, -.05, .13)], .005, C.brass)
      this.posts.push({ x: x - Math.sin(a) * .26, z: z - Math.cos(a) * .26, yaw: a }) })
    // baskets of sorted things in the middle, and pebble steps
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .6, x = Math.cos(a) * .74, z = Math.sin(a) * .74; lathe(o, [x, 0, z], [[.02, .004], [.085, .0], [.115, .05], [.12, .085], [.108, .088], [.10, .055], [.02, .05]], [.46, .27, .12], { mat: M.wood, seg: 26, lump: .06 }); for (let j = 0; j < 13; j++) { const t = r() * TAU, R = .085 * Math.sqrt(r()); this.bit(o, i, [x + Math.cos(t) * R, .075 + .035 * r(), z + Math.sin(t) * R], .024, new Quaternion().setFromAxisAngle(new Vector3(r() - .5, r() - .5, r() - .5).normalize(), r() * 6), r) } this.ball(x, .03, z, .12) }
    for (const [x, y, z, c, k] of [[-1.9, 1.0, .9, [1, .50, .26], .85], [1.9, 1.0, .9, [1, .50, .26], .85], [0, .85, -2.25, [1, .60, .30], .60], [0, .95, 3.6, [.40, .72, 1], .75]] as [number, number, number, V3, number][]) this.lamps.push({ p: new Vector3(x, y, z), c, k })
    void put
  }
  private ball(x: number, y: number, z: number, r: number) { this.col.add({ x: x + HIVE.x, y: y + HIVE.y, z: z + HIVE.z, r }) }
}
