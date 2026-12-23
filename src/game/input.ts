/** Mouse, keys, touch and gamepad folded into one small set of intentions. */
export class Input {
  look = { x: 0, y: 0 }; move = { x: 0, y: 0, z: 0 }; boost = false; private keys = new Set<string>(); private hits = new Set<string>(); locked = false; enabled = false; zoom = 0; touch = matchMedia('(pointer: coarse)').matches; sens = 1; invert = false; cruise = false; roll = 0; lastUse = performance.now(); pad = false
  private drag: { id: number; x: number; y: number; moved: number } | null = null; private stick: { id: number; x0: number; y0: number; x: number; y: number } | null = null; private padPrev: boolean[] = []; onLock: (l: boolean) => void = () => {}; touchUp = 0; touchBoost = false
  constructor(private el: HTMLElement) {
    addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.code === 'Tab' || (this.enabled && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); this.hits.add(e.code); this.lastUse = performance.now() })
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.drag = this.stick = null })
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onLock(this.locked) })
    el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('pointerdown', e => { if (!this.enabled) return; this.lastUse = performance.now()
      if (e.pointerType === 'touch') { this.touch = true; if (e.clientX < innerWidth * .45 && !this.stick) { this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 } } else if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; return }
      if (this.locked) { this.hits.add(e.button === 2 ? 'Mouse2' : 'Mouse0'); return } this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; try { el.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ } })
    el.addEventListener('pointermove', e => { if (this.locked) { this.look.x += e.movementX * .0021 * this.sens; this.look.y += e.movementY * .0021 * this.sens; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) this.lastUse = performance.now(); return }
      if (this.drag?.id === e.pointerId) { const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y, k = (e.pointerType === 'touch' ? .0052 : .0036) * this.sens; this.look.x += dx * k; this.look.y += dy * k; this.drag.moved += Math.abs(dx) + Math.abs(dy); this.drag.x = e.clientX; this.drag.y = e.clientY; this.lastUse = performance.now() }
      if (this.stick?.id === e.pointerId) { const s = this.stick, dx = (e.clientX - s.x0) / 56, dy = (e.clientY - s.y0) / 56, l = Math.max(1, Math.hypot(dx, dy)); s.x = dx / l; s.y = dy / l; this.lastUse = performance.now() } })
    const up = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) { if (this.drag.moved < 6 && e.type === 'pointerup') this.hits.add(e.pointerType === 'touch' ? 'Tap' : 'Mouse0'); this.drag = null } if (this.stick?.id === e.pointerId) this.stick = null }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { this.zoom += Math.sign(e.deltaY) * .12; e.preventDefault() }, { passive: false })
  }
  get stickPos() { return this.stick }
  lock() { if (this.touch || this.locked) return; try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}) } catch { /* dragging works without it */ } }
  unlock() { if (this.locked) document.exitPointerLock() }
  press(code: string) { this.hits.add(code) }
  hit(...c: string[]) { let r = false; for (const k of c) if (this.hits.delete(k)) r = true; return r }
  down(...c: string[]) { return c.some(k => this.keys.has(k)) }
  frame(dt: number) {
    const m = this.move; m.x = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0); m.z = (this.down('KeyW', 'ArrowUp') ? 1 : 0) - (this.down('KeyS', 'ArrowDown') ? 1 : 0); m.y = (this.down('Space') ? 1 : 0) - (this.down('KeyC', 'ControlLeft') ? 1 : 0) + this.touchUp; this.boost = this.down('ShiftLeft', 'ShiftRight') || this.touchBoost
    if (this.stick) { m.x = this.stick.x; m.z = -this.stick.y }
    const g = navigator.getGamepads?.().find(p => p && p.connected && p.mapping === 'standard'); if (g) { const dz = (v: number) => Math.abs(v) < .14 ? 0 : (v - Math.sign(v) * .14) / .86, b = g.buttons.map(q => q.pressed), ax = g.axes.map(dz); if (ax.some(a => a) || b.some(Boolean)) { this.pad = true; this.lastUse = performance.now() }
      if (this.pad) { m.x += ax[0]; m.z -= ax[1]; this.look.x += ax[2] * dt * 2.6 * this.sens; this.look.y += ax[3] * dt * 2 * this.sens; m.y += (b[0] ? 1 : 0) - (b[1] ? 1 : 0); this.boost ||= b[7] || b[10]; const e = (i: number, c: string) => { if (b[i] && !this.padPrev[i]) this.hits.add(c) }; e(2, 'KeyF'); e(4, 'KeyQ'); e(5, 'KeyE'); e(9, 'Escape'); e(8, 'KeyG'); e(3, 'KeyR'); e(12, 'KeyP'); this.padPrev = b } }
    if (this.hit('KeyR')) this.cruise = !this.cruise; if (m.z < -.1) this.cruise = false; if (this.cruise && m.z < .1) m.z = 1
    m.x = Math.max(-1, Math.min(1, m.x)); m.y = Math.max(-1, Math.min(1, m.y)); m.z = Math.max(-1, Math.min(1, m.z)); if (m.x || m.y || m.z) this.lastUse = performance.now()
  }
  takeLook() { const l = { x: this.look.x, y: this.look.y * (this.invert ? -1 : 1) }; this.look.x = this.look.y = 0; return l }
  takeZoom() { const z = this.zoom; this.zoom = 0; return z }
}
