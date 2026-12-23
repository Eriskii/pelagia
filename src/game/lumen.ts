import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, Float32BufferAttribute, GLSL3, Group, Points, ShaderMaterial, Vector3 } from 'three'
import { GLSL_NOISE } from '../core/glsl'
import { GLSL_WATER, W } from '../water/optics'
import { clamp, rng, sat, TAU } from '../core/math'
import { seaHeight } from '../water/env'
import type { Field } from '../world/height'
import type { Colliders } from '../world/layout'
import { VIEW } from '../world/particles'
import type { Player } from './player'

export interface Mote { p: Vector3; home: Vector3; on: boolean; pull: number; trail: Trail; i: number }
export interface Trail { motes: Mote[]; left: number; hue: number; c: Vector3; sky: boolean; age: number }
const MAX = 420
/** Trails of living light. Follow one and it plays you a tune. */
export class Lumens {
  points: Points; trails: Trail[] = []; private g = new BufferGeometry(); private pos = new Float32Array(MAX * 3); private a = new Float32Array(MAX * 4); private r = rng(Date.now() & 0xffff); onTake: (m: Mote, last: boolean) => void = () => {}; goalAt: () => Vector3 | null = () => null; private wait = 0
  constructor(private f: Field, private col: Colliders) {
    for (const [k, b, n] of [['position', this.pos, 3], ['aA', this.a, 4]] as const) { const at = new BufferAttribute(b, n); at.setUsage(DynamicDrawUsage); this.g.setAttribute(k, at) }
    const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...W, ...VIEW },
      vertexShader: /* glsl */ `in vec4 aA; uniform float uPx; out vec4 vA; out vec3 vW; void main(){ vA=aA; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); float s=aA.x*uPx*7./max(gl_Position.w,.05); gl_PointSize=clamp(s,11.,420.); vA.w*=min(1.,.30+.70*s/11.); if(aA.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: /* glsl */ `${GLSL_NOISE}${GLSL_WATER} in vec4 vA; in vec3 vW; out vec4 o; // size, hue, seed, bright
        void main(){ vec2 q=(gl_PointCoord*2.-1.)*3.5; float r=length(q), an=atan(q.y,q.x)+uTime*(.35+.3*fract(vA.z*7.))*(fract(vA.z*3.)>.5?1.:-1.); float t=uTime*2.+vA.z*40.; float br=.5+.5*sin(t);
          float bell=smoothstep(1.,.9,r)*(.20+.8*pow(sat(r),4.)); float comb=pow(.5+.5*cos(an*8.),9.)*smoothstep(1.,.75,r)*smoothstep(.12,.35,r)*(.6+.6*sin(r*14.-t*3.)); float core=exp(-r*r*15.)*(1.5+.5*br); float cil=pow(.5+.5*cos(an*16.+sin(r*3.-t)*.6),14.)*smoothstep(.9,1.05,r)*exp(-(r-1.)*1.9)*.5; float halo=exp(-r*1.35)*.24*(1.-smoothstep(2.6,3.5,r));
          vec3 c=hsv(fract(vA.y),.60,1.), c2=hsv(fract(vA.y+.10),.42,1.); vec3 col=c*(bell*.55+halo)+c2*comb*.9+vec3(1.)*core*.95+c*cil; float d=distance(vW,uCam); col*=exp(-uC*d*.55)*vA.w*(1.05+uNight*.5); o=vec4(col*1.25,1.); }` })
    this.points = new Points(this.g, m); this.points.frustumCulled = false; this.points.renderOrder = 84
  }
  spawn(from: Vector3, dir: Vector3, L: number, cruise: number, target: Vector3 | null, sky = false, low = false) {
    const r = this.r, gap = cruise * .27 + .06, n = r.int(16, 24), p = from.clone(), d = dir.clone().setY(0).normalize(), t: Trail = { motes: [], left: n, hue: r.pick([.50, .56, .42, .12, .86, .74]), c: new Vector3(), sky, age: 0 }, sway = r.range(.4, 1.1) * (r() < .5 ? 1 : -1), f = r.range(.16, .3), loop = !sky && r() < .3, up = low ? .12 + L * .5 : r.range(1.4, 3.2) + L * .32; let yaw = Math.atan2(d.x, d.z)
    const surf = -.6 - L * .16; if (sky) p.y = -Math.max(5, L * .9)
    for (let i = 0; i < n; i++) {
      if (sky) { const u = i / (n - 1), x = u * 2 - 1, H = 1.6 + L * .32; p.x += Math.sin(yaw) * gap * 1.15; p.z += Math.cos(yaw) * gap * 1.15; const y = (1 - x * x * 1.9) * H; p.y = Math.max(y, -Math.max(5, L)) }
      else { if (target) { const w = Math.atan2(target.x - p.x, target.z - p.z); let a = w - yaw; a -= Math.round(a / TAU) * TAU; yaw += clamp(a, -.16, .16) } yaw += Math.sin(i * f + r() * .1) * .13 * sway; p.x += Math.sin(yaw) * gap; p.z += Math.cos(yaw) * gap; const g = this.f.at(p.x, p.z) + (low ? up : up * .7 + .3), want = low ? g + Math.max(0, Math.sin(i * .55)) * (.15 + L * .6) : clamp(p.y + Math.sin(i * .5) * gap * .3 + (target ? clamp(target.y - p.y, -gap * .4, gap * .4) : 0), g, Math.max(surf, g)); p.y += clamp(want - p.y, -gap * .6, gap * .9); if (p.y > surf) p.y = Math.max(surf, this.f.at(p.x, p.z) + .3) }
      const q = p.clone(); if (loop) { const a = i / n * TAU * 2; q.x += Math.cos(yaw) * Math.cos(a) * gap * 1.6; q.z -= Math.sin(yaw) * Math.cos(a) * gap * 1.6; q.y = Math.min(q.y + Math.sin(a) * gap * 1.6, surf) } this.col.resolve(q, L * .16 + (low ? .15 : .4)); t.motes.push({ p: q, home: q.clone(), on: true, pull: 0, trail: t, i }); t.c.add(q)
    }
    t.c.multiplyScalar(1 / n); this.trails.push(t); return t
  }
  update(dt: number, pl: Player, camFwd: Vector3, magnet: number) {
    const p = pl.s.p, r = this.r; this.wait -= dt; this.trails = this.trails.filter(t => t.left > 0 && (t.age += dt) < 240 && t.c.distanceTo(p) < 70 + pl.cruise * 16)
    if (this.trails.length < 6 && this.wait <= 0) { this.wait = pl.id === 'sponge' ? 16 - 8 * pl.lapse : .5; const first = this.trails.length < 2, a = Math.atan2(camFwd.x, camFwd.z) + (first ? r.range(-.4, .4) : r.range(-2.2, 2.2)), d = pl.cruise * (first ? r.range(1.8, 3) : r.range(4, 9)), from = new Vector3(p.x + Math.sin(a) * d, p.y + r.range(-2, 2), p.z + Math.cos(a) * d), g = this.f.at(from.x, from.z); if (g < (pl.settled ? -.5 : -1.6 - pl.L * .3) && Math.hypot(from.x - 10, from.z) < 610) { from.y = clamp(from.y, g + 1 + pl.L * .3, -.8 - pl.L * .16); const low = pl.settled; if (low) from.y = g + .2; const goal = this.goalAt(); this.spawn(from, new Vector3(Math.sin(a), 0, Math.cos(a)), pl.L, pl.cruise, goal && r() < .6 ? goal : null, !low && g < -7 - pl.L && p.y > -25 && r() < .16, low) } }
    // wide mouths and wide wings gather more
    const roll = pl.rolling > 0 ? (pl.id === 'manta' ? 3.1 : 2) : 1, R = (pl.body * 1.15 + .42 + pl.L * .10) * roll * magnet, mouth = _m.copy(pl.s.fwd).multiplyScalar(pl.L * (pl.id === 'manta' ? .22 : .42)).add(p); let k = 0, near = 0; const sz = .050 + .020 * Math.pow(pl.L, .75)
    for (const t of this.trails) for (const m of t.motes) { if (!m.on) continue; const q = m.p; q.x = m.home.x + Math.sin(W.uTime.value * .8 + m.i) * .06; if (m.pull <= 0) { q.y = m.home.y + Math.sin(W.uTime.value * 1.3 + m.i * .6) * .07; q.z = m.home.z } const dx = q.x - mouth.x, dy = q.y - mouth.y, dz = q.z - mouth.z, F = pl.s.fwd, wx = q.x - p.x, wy = q.y - p.y, wz = q.z - p.z, al = clamp(wx * F.x + wy * F.y + wz * F.z, -pl.L * .3, pl.L * .4), side = Math.hypot(wx - F.x * al, wy - F.y * al, wz - F.z * al), d = Math.min(Math.sqrt(dx * dx + dy * dy + dz * dz), m.pull > 0 ? 1e9 : side), ahead = (dx * pl.s.fwd.x + dy * pl.s.fwd.y + dz * pl.s.fwd.z) / (d + .01), reach = pl.id === 'whaleshark' && ahead > .72 ? R * 2.6 : pl.id === 'sponge' ? 5.5 + 5 * pl.lapse : R
      if (d < reach * 2.4 && ahead > -.2) near = 1; if (t.left < t.motes.length && d < R * 6 && m.pull <= 0) { const g = Math.min(1, dt * pl.cruise * .5 / d); m.home.x -= dx * g; m.home.y -= dy * g; m.home.z -= dz * g } if (d < reach || m.pull > 0) { m.pull += dt; const s = pl.id === 'sponge' ? Math.min(1, dt * (.7 + m.pull * m.pull * 2.4)) : Math.min(1, dt * (5 + m.pull * 26)); m.home.x -= (m.home.x - mouth.x) * s; m.home.y -= (m.home.y - mouth.y) * s; m.home.z -= (m.home.z - mouth.z) * s; q.copy(m.home) } if ((m.pull > 0 && d < pl.body * .5 + .22) || m.pull > (pl.id === 'sponge' ? 3.2 : .55)) { m.on = false; t.left--; this.onTake(m, t.left === 0); continue }
      if (k < MAX) { this.pos[k * 3] = q.x; this.pos[k * 3 + 1] = t.sky ? q.y + (q.y > 0 ? seaHeight(q.x, q.z) * .5 : 0) : q.y; this.pos[k * 3 + 2] = q.z; const fd = sat(t.age * 1.4 - m.i * .06); this.a[k * 4] = sz * fd * (m.pull > 0 ? Math.max(.35, 1 - m.pull * 1.2) : 1); this.a[k * 4 + 1] = t.hue + m.i * .006; this.a[k * 4 + 2] = (m.i * .618) % 1; this.a[k * 4 + 3] = 1; k++ } }
    pl.mouthWant = near && ['whaleshark', 'manta', 'gulper'].includes(pl.id) ? 1 : near ? .35 : 0
    for (let i = k; i < MAX; i++) { if (this.a[i * 4] === 0) break; this.a[i * 4] = 0 } this.g.setDrawRange(0, k); this.g.attributes.position.needsUpdate = this.g.attributes.aA.needsUpdate = true
  }
}
const _m = new Vector3()

// ------------------------------------------------------------------ currents
export interface Current { curve: CatmullRomCurve3; len: number; pts: Vector3[]; from: string; to: string }
const ROUTES: [string, string, [number, number, number][]][] = [
  ['The Coral Garden', 'The Big Blue', [[70, -5.5, 8], [120, -5, 2], [175, -7, -8], [235, -11, -18], [300, -14, -22]]],
  ['The Coral Garden', 'The Kelp Cathedral', [[-30, -5, 40], [-80, -5.2, 95], [-120, -6, 150], [-160, -7, 205]]],
  ['The Big Blue', 'Manta Mountain', [[340, -12, -60], [365, -14, -110], [385, -13, -160], [412, -11, -205]]],
  ['Turtle Meadow', 'The Coral Garden', [[-215, -4, -105], [-150, -4.5, -80], [-95, -5, -52], [-45, -5, -30]]],
  ['The Kelp Cathedral', 'The Sleeping Galleon', [[-120, -8, 262], [-60, -11, 282], [0, -14, 290], [38, -16, 285]]],
  ['The Edge of the World', 'The Twilight Garden', [[262, -30, 70], [310, -62, 95], [360, -98, 120], [415, -126, 148]]],
  ['The Twilight Garden', 'The Big Blue', [[500, -122, 120], [470, -80, 60], [420, -42, 20], [365, -16, 0]]],
  ['The Coral Garden', 'The Blue Hole', [[-12, -5, -70], [-28, -5, -130], [-38, -5.5, -195], [-40, -6, -240]]],
  ['The Coral Garden', 'The Golden Reef', [[26, -5, -58], [70, -6, -140], [127, -7, -219], [150, -10, -300], [176, -12, -368]]],
  ['The Golden Reef', 'Manta Mountain', [[232, -9, -408], [300, -9, -372], [360, -10, -318], [404, -12, -276]]],
  ['Lantern Isle', 'Turtle Meadow', [[-400, -4.5, 60], [-370, -4.5, 10], [-335, -4.2, -45], [-305, -4, -85]]],
  ['The Sleeping Galleon', 'The Court of Giants', [[48, -15, 332], [12, -13, 372], [-30, -12, 410], [-62, -14, 436]]],
  ['The Court of Giants', 'The Kelp Cathedral', [[-116, -14, 432], [-150, -11, 392], [-178, -9, 345], [-196, -8, 300]]],
  ['The Blue Hole', 'The Hall of Light', [[-74, -8, -318], [-102, -9, -336], [-126, -11, -343], [-150, -19, -354]]],
  ['Turtle Meadow', 'The Flying Boat', [[-285, -4, -165], [-298, -5, -205], [-312, -8, -240], [-322, -12, -264]]],
  ['The Flying Boat', 'The Hall of Light', [[-316, -12, -300], [-285, -9, -303], [-254, -10, -308], [-239, -12, -322], [-222, -19, -339]]],
  ['The Twilight Garden', 'The Lake Below the Sea', [[448, -124, 200], [420, -126, 222], [390, -127, 240], [366, -128, 252]]],
  ['The Lake Below the Sea', 'The Warm Chimneys', [[338, -128, 298], [342, -134, 330], [352, -140, 365], [362, -141, 398]]],
  ['The Warm Chimneys', 'The Big Blue', [[374, -130, 416], [368, -106, 372], [360, -76, 296], [352, -46, 200], [345, -20, 80]]],
]
export class Currents {
  group = new Group(); list: Current[] = []; riding: Current | null = null; u = 0; private cool = 0
  constructor(f: Field, n = 420) {
    for (const [from, to, P] of ROUTES) {
      const pts = P.map(([x, y, z]) => { let g = f.at(x, z) + 2.2; for (let i = 0; i < 9; i++) g = Math.max(g, f.over(x + (i % 3 - 1) * 3, z + (Math.floor(i / 3) - 1) * 3) + 1.4); return new Vector3(x, Math.max(y, Math.min(g, -1.8)), z) }), curve = new CatmullRomCurve3(pts, false, 'centripetal'), len = curve.getLength(); this.list.push({ curve, len, pts: curve.getSpacedPoints(Math.round(len / 5)), from, to })
      const smp = curve.getSpacedPoints(63), arr = new Float32Array(64 * 3); smp.forEach((p, i) => p.toArray(arr, i * 3)); const g = new BufferGeometry(), a: number[] = []; for (let i = 0; i < n * 2; i++) a.push(Math.floor(i / 1) / (n * 2), Math.random(), Math.random(), Math.random()); g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('aR', new Float32BufferAttribute(a, 4))
      const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...W, ...VIEW, uP: { value: arr }, uLen: { value: len } },
        vertexShader: /* glsl */ `in vec4 aR; uniform vec3 uP[64]; uniform float uTime,uPx,uLen; uniform vec3 uCam; out float vA; vec3 at(float t){ t=clamp(t,0.,1.)*62.999; int i=int(t); return mix(uP[i],uP[i+1],fract(t)); }
          void main(){ float t=fract(aR.x+uTime*(11.+4.*aR.w)/uLen); vec3 c=at(t), d=normalize(at(t+.012)-at(t-.012)); vec3 x=normalize(cross(vec3(0.,1.,0.),d)), y=cross(d,x); float a=aR.y*6.283+t*uLen*.16+uTime*.7, r=(.5+1.9*sqrt(aR.z)); vec3 w=c+(x*cos(a)+y*sin(a))*r; float dist=distance(w,uCam); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_PointSize=clamp((.012+.03*pow(aR.w,4.))*uPx/max(gl_Position.w,.05),1.4,30.); vA=smoothstep(0.,.04,t)*smoothstep(1.,.95,t)*exp(-dist*.028)*(.35+.65*aR.w); }`,
        fragmentShader: /* glsl */ `in float vA; uniform vec3 uAmbE; uniform float uNight; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float e=exp(-r*3.)+.5*smoothstep(.5,.95,r); o=vec4(mix(vec3(.55,.85,1.),vec3(.2,.7,1.),uNight)*e*vA*(.35+.5*uAmbE.b+uNight*.4),1.); }` }); const p = new Points(g, m); p.frustumCulled = false; p.renderOrder = 81; this.group.add(p)
    }
  }
  update(dt: number, pl: Player, quit: boolean, onEnter: (c: Current) => void, onExit: (c: Current) => void) {
    this.cool -= dt; const p = pl.s.p
    if (this.riding) { const c = this.riding; this.u += 21 * dt / c.len; const u = Math.min(this.u, 1), a = c.curve.getPointAt(u), d = c.curve.getTangentAt(u); _m.copy(a).sub(p).multiplyScalar(.16); pl.carry = { dir: d.add(_m).normalize(), k: sat(this.u * c.len / 8) * sat((1 - this.u) * 6 + .3) }; const off = a.distanceTo(p); if (off > 9) this.u = Math.max(0, this.u - 21 * dt / c.len * .8); if (this.u >= 1 || quit || off > 26) { this.riding = null; pl.carry = null; this.cool = 5; onExit(c) } return }
    if (this.cool > 0 || pl.air) return; for (const c of this.list) { const s = c.pts, a = s[0]; if (Math.hypot(a.x - p.x, a.z - p.z) > c.len + 20) continue; for (let i = 0; i < s.length * .7; i++) if (s[i].distanceTo(p) < 2.1 + pl.body * .6) { this.riding = c; this.u = i / (s.length - 1); onEnter(c); return } }
  }
}
