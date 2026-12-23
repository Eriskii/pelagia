// node tools/play.mjs outPrefix 'script' [w h] — plays the real page on the CPU (SwiftShader). script: async (page, api) body; api.shot(name), api.step(n, dt), api.ev(fn)
import { chromium } from 'playwright'
import { PORT, slot } from './slot.mjs'
import { readdirSync } from 'node:fs'
import { homedir } from 'node:os'
const [, , pre, body, w = '960', h = '600', query = ''] = process.argv, base = homedir() + '/Library/Caches/ms-playwright/', dir = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop(), sub = readdirSync(base + dir).find(d => d.startsWith('chrome')), t0 = Date.now()
await slot(); const t1 = Date.now(); void t1
const b = await chromium.launch({ executablePath: `${base}${dir}/${sub}/chrome-headless-shell`, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: query.includes('touch') }), seen = new Set()
p.on('console', m => { const t = m.text(); if (!seen.has(t) && !/GPU stall|\[vite\]/.test(t)) { seen.add(t); console.log(m.type(), t.slice(0, 1200)) } }); p.on('pageerror', e => { if (!seen.has(e.message)) { seen.add(e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')) } })
await p.goto(`http://localhost:${PORT}/index.html?test&${/q=/.test(query) ? "" : "q=low&"}${query}`); await p.waitForFunction(() => window.ready, null, { timeout: 100000 }); console.log('loaded', Date.now() - t0, 'ms')
const api = { shot: async n => { await p.screenshot({ path: `${pre}${n}.png` }); console.log('shot', n, Date.now() - t0) }, step: (n, dt = 1 / 30) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.step(dt) }, [n, dt]),
  /** advance the simulation without drawing, then draw one frame */
  sim: (n, dt = 1 / 30) => p.evaluate(([n, dt]) => { const g = window.game, r = g.pipe.render, e = g.env.update; g.pipe.render = () => {}; g.env.update = () => {}; for (let i = 0; i < n; i++) window.step(dt); g.pipe.render = r; g.env.update = e; window.step(dt) }, [n, dt]), ev: (f, a) => p.evaluate(f, a) }
try { await new (Object.getPrototypeOf(async () => {}).constructor)('p', 'api', body)(p, api) } catch (e) { console.log('SCRIPT', e.message) }
await b.close(); console.log('done', Date.now() - t0, 'ms')
