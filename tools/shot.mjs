// node tools/shot.mjs out.png cols '[{"fish":"manta","yaw":90}, ...]'   — renders on the CPU (SwiftShader), never touches the GPU
import { chromium } from 'playwright'
import { PORT, slot } from './slot.mjs'
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname } from 'node:path'
const [, , out, cols, json, page = 'viewer.html', fn = 'sheet'] = process.argv
const base = homedir() + '/Library/Caches/ms-playwright/', dir = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop()
const sub = readdirSync(base + dir).find(d => d.startsWith('chrome'))
await slot()
const b = await chromium.launch({ executablePath: `${base}${dir}/${sub}/chrome-headless-shell`, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
const seen = new Set()
p.on('console', m => { const t = m.text(); if (!seen.has(t) && !/GPU stall|\[vite\]/.test(t)) { seen.add(t); console.log(m.type(), t.slice(0, 1800)) } })
p.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 4).join('\n')))
await p.goto(`http://localhost:${PORT}/` + page)
await p.waitForFunction(() => window.ready, null, { timeout: 120000 })
const t = Date.now()
const url = await p.evaluate(([f, v, c]) => window[f](v, c), [fn, JSON.parse(json), +cols])
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'))
console.log('ok', out, Date.now() - t, 'ms')
await b.close()
