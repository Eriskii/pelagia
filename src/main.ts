import { LinearSRGBColorSpace, NoToneMapping, WebGLRenderer } from 'three'
import { Game } from './game/game'
import { load, store } from './game/save'
import { UI } from './ui/ui'

const canvas = document.getElementById('sea') as HTMLCanvasElement, ui = new UI(), save = load(), q = new URLSearchParams(location.search), test = q.has('test')
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => test ? r() : requestAnimationFrame(() => setTimeout(r, 0)); c.port2.postMessage(0) })
async function main() {
  let r: WebGLRenderer; try { r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: test }) } catch { ui.fail('This browser could not start WebGL 2, which the sea is drawn with. Turning on hardware acceleration or trying another browser usually helps.'); return }
  r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.autoClear = false; r.info.autoReset = false
  const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : ''
  const guess = matchMedia('(pointer: coarse)').matches || /SwiftShader|llvmpipe|Mali|Adreno|PowerVR/i.test(name) ? 'low' : /Intel|Iris|UHD/i.test(name) ? 'medium' : 'high'
  const game = new Game(r, canvas, save); game.defaultQ = q.get('q') ?? guess; if (q.has('q')) save.set.quality = q.get('q')!; game.input.sens = save.set.sens; game.input.invert = save.set.invert; game.audio.volumes(save.set.music, save.set.sfx)
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; const O = ['low', 'medium', 'high', 'ultra'], now = save.set.quality || game.defaultQ, down = O[Math.max(0, O.indexOf(now) - 1)]; save.set.quality = down; store(save) // come back lighter, and only when asked: reloading by itself could knock the driver over again
    ui.fail(now === down ? 'The graphics driver reset. Your progress is saved. Close other heavy apps, then reload the page.' : `The graphics driver reset. Your progress is saved, and picture quality is now ${down[0].toUpperCase() + down.slice(1)}. Reload the page to carry on.`) }); let lost = false
  await game.load(async (t, k) => { ui.progress(t, k); await breathe() }); if (!test) { ui.progress('Letting the light in', .97); await breathe(); await r.compileAsync(game.scene, game.cam) } ui.progress('Dive in', 1); ui.attach(game)
  const step = (dt: number) => { r.info.reset(); game.frame(dt, innerWidth, innerHeight, test ? +(q.get('dpr') ?? 1) : devicePixelRatio); ui.frame(dt); if (ui.wantSnap) ui.saved(canvas) }
  if (test) { Object.assign(window, { game, ui, step, ready: true }); return }
  let last = performance.now(); const loop = (t: number) => { if (lost) return; requestAnimationFrame(loop); const dt = Math.max(.001, (t - last) / 1000); last = t; if (!document.hidden) step(dt) }; requestAnimationFrame(loop)
}
main().catch(e => { console.error(e); ui.fail('Something went wrong while building the sea. Reloading the page may help.') })
