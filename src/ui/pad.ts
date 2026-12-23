/** A gamepad for the menus. The game reads its own; this one only speaks while there is something on screen to point at. */
export interface PadNews { dx: number; dy: number; hit: Set<number>; lx: number; ly: number; rx: number; ry: number; lt: number; rt: number }
export class Pad {
  private was: boolean[] = []; private rep = 0; private dir = 0
  /** Forget what is held, so a button that opened a page does not also press something on it. */
  poll(dt: number): PadNews | null {
    const g = navigator.getGamepads?.().find(p => p && p.connected && p.mapping === 'standard'); if (!g) return null; const dz = (v = 0) => Math.abs(v) < .22 ? 0 : (v - Math.sign(v) * .22) / .78, b = g.buttons.map(q => q.pressed), hit = new Set<number>(); b.forEach((v, i) => { if (v && !this.was[i]) hit.add(i) }); this.was = b
    const [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => dz(g.axes[i])); let x = (b[15] ? 1 : 0) - (b[14] ? 1 : 0), y = (b[13] ? 1 : 0) - (b[12] ? 1 : 0); if (!x && !y && Math.max(Math.abs(lx), Math.abs(ly)) > .45) { if (Math.abs(lx) > Math.abs(ly)) x = Math.sign(lx); else y = Math.sign(ly) }
    const d = x * 3 + y; let dx = 0, dy = 0; if (d !== this.dir) { this.dir = d; this.rep = .42; dx = x; dy = y } else if (d && (this.rep -= dt) < 0) { this.rep = .13; dx = x; dy = y } return { dx, dy, hit, lx, ly, rx, ry, lt: g.buttons[6]?.value ?? 0, rt: g.buttons[7]?.value ?? 0 }
  }
}
const shown = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
/** Move the focus to whatever lies in that direction. */
export function steer(root: HTMLElement, dx: number, dy: number) {
  const all = [...root.querySelectorAll<HTMLElement>('button:not([disabled]),input')].filter(e => e.tabIndex >= 0 && shown(e)), cur = document.activeElement as HTMLElement | null; if (cur instanceof HTMLInputElement && cur.type === 'range' && dx) { cur.stepUp(dx * Math.max(1, Math.round((+cur.max - +cur.min) / +cur.step / 20))); cur.dispatchEvent(new Event('input')); return } if (!cur || !root.contains(cur) || !all.includes(cur)) { (root.querySelector<HTMLElement>('[aria-pressed=true],[aria-current=page]') ?? all[0])?.focus(); return }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, bs = 1e9; for (const e of all) { if (e === cur) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, along = dx ? x * dx : y * dy, across = dx ? Math.max(0, Math.abs(y) - (a.height + b.height) / 4) : Math.max(0, Math.abs(x) - (a.width + b.width) / 4) * 1; if (along < 6) continue; const s = along + across * (dx ? 4 : 2.2); if (s < bs) { bs = s; best = e } } best?.focus(); best?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
