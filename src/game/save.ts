export interface Save { v: 1; light: number; total: number; sites: string[]; met: Record<string, number>; pearls: number[]; places: string[]; bond: Record<string, number>; fish: string; skin: Record<string, number>; done: number; trails: number; best: { leap: number; flow: number; parade: number; depth: number }; intro: boolean; play: number; doodads: string[]; hive: boolean; set: Settings
  /** Favourites, the last few played, where each animal was met, who you are looking for, and how much of the chart is filled in. */
  fav: string[]; recent: string[]; at: Record<string, [number, number]>; seek: string; fog: string }
export interface Settings { quality: string; auto: boolean; music: number; sfx: number; sens: number; invert: boolean; motion: boolean; hud: boolean }
const KEY = 'pelagia.save.v1'
export const fresh = (): Save => ({ v: 1, light: 0, total: 0, sites: [], met: {}, pearls: [], places: [], bond: {}, fish: 'manta', skin: {}, done: 0, trails: 0, best: { leap: 0, flow: 0, parade: 0, depth: 0 }, intro: false, play: 0, doodads: [], hive: false, fav: [], recent: [], at: {}, seek: '', fog: '', set: { quality: '', auto: true, music: .7, sfx: .8, sens: 1, invert: false, motion: true, hud: true } })
export function load(): Save { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s?.v === 1) return { ...f, ...s, best: { ...f.best, ...s.best }, set: { ...f.set, ...s.set } } } catch { /* private window or damaged save: start fresh */ } return f }
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage unavailable: the session still plays */ } }
export function wipe() { try { localStorage.removeItem(KEY) } catch { /* nothing to remove */ } }
export const LEVELS = [0, 80, 240, 520, 1000, 1800]
export const TITLES = ['Newcomer', 'Companion', 'Wanderer', 'Lightbearer', 'Reef Singer', 'Spirit of the Sea']
export const level = (x: number) => { let i = 0; while (i + 1 < LEVELS.length && x >= LEVELS[i + 1]) i++; return i }
