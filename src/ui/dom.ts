/** Small helpers for building the interface by hand. */
export type Kid = Node | string | null | false | undefined
export type Attrs = Record<string, string | boolean | ((e: Event) => void) | undefined>
export const h = (tag: string, a: Attrs = {}, ...kids: Kid[]) => { const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); for (const k in a) { const v = a[k]; if (typeof v === 'function') e.addEventListener(k, v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v !== undefined) e.setAttribute(k, v) } e.append(...kids.filter(Boolean) as (Node | string)[]); return e }
const NS = 'http://www.w3.org/2000/svg'
export const ring = (r: number, cls = '') => { const s = document.createElementNS(NS, 'svg'), d = r * 2 + 6; s.setAttribute('viewBox', `0 0 ${d} ${d}`); const mk = (c: string) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', String(d / 2)); e.setAttribute('cy', String(d / 2)); e.setAttribute('r', String(r)); e.setAttribute('class', c); e.setAttribute('pathLength', '100'); s.append(e); return e }; if (cls) mk('t'); const f = mk('f'); f.setAttribute('stroke-dasharray', '0 100'); return { s, set: (k: number) => f.setAttribute('stroke-dasharray', `${(k * 100).toFixed(1)} 100`) } }
/** A 24-unit line drawing. */
export const icon = (d: string, cls = 'ico') => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s }
export const HEART = 'M12 20C5.5 15.6 3 12.2 3 8.7 3 6 5 4 7.4 4c1.9 0 3.5 1 4.6 2.9 1.1-1.9 2.7-2.9 4.6-2.9C19 4 21 6 21 8.7c0 3.5-2.5 6.9-9 11.3z', FIND = 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 20.5 20.5'
/** A canvas sized for this screen. `fit` is cheap when nothing changed. */
export class Pane {
  el = document.createElement('canvas'); x = this.el.getContext('2d')!; w = 0; h = 0; d = 1
  constructor(cls: string, label = '') { this.el.className = cls; if (label) { this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', label) } }
  fit(w = this.el.clientWidth, h = this.el.clientHeight) { const d = Math.min(2, devicePixelRatio || 1); if (w !== this.w || h !== this.h || d !== this.d) { this.w = w; this.h = h; this.d = d; this.el.width = Math.max(1, Math.round(w * d)); this.el.height = Math.max(1, Math.round(h * d)) } this.x.setTransform(d, 0, 0, d, 0, 0); return this.x }
}
export const calmMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches
