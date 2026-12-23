// node tools/multi.mjs out.png cols page fn '[views]'  — splits views over 4 CPU-only browsers, then stitches one sheet
import { chromium } from 'playwright'
import { PORT, slot } from './slot.mjs'
import { writeFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
const [, , out, cols, page, fn, json, jobs = '2'] = process.argv, views = JSON.parse(json), t0 = Date.now()
const base = homedir() + '/Library/Caches/ms-playwright/', dir = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop(), sub = readdirSync(base + dir).find(d => d.startsWith('chrome'))
await slot()
const J = Math.min(+jobs, views.length), got = [], seen = new Set()
const open = async () => { const b = await chromium.launch({ executablePath: `${base}${dir}/${sub}/chrome-headless-shell`, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); return b }
let last
await Promise.all([...Array(J)].map(async (_, j) => {
  const b = await open(), p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  p.on('console', m => { const t = m.text(); if (!seen.has(t) && !/GPU stall|\[vite\]|^props |^field|^planted/.test(t)) { seen.add(t); console.log(t.slice(0, 1500)) } }); p.on('pageerror', e => { if (!seen.has(e.message)) { seen.add(e.message); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 5).join('\n')) } })
  await p.goto(`http://localhost:${PORT}/` + page); await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
  for (let i = j; i < views.length; i += J) got[i] = await p.evaluate(([f, v]) => window[f]([v], 1), [fn, { w: views[0].w, h: views[0].h, ...views[i] }])
  if (j === 0) last = [b, p]; else await b.close()
}))
const url = await last[1].evaluate(async ([g, c]) => { const im = await Promise.all(g.map(u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u }))), w = im[0].width, h = im[0].height, o = document.createElement('canvas'); o.width = w * c; o.height = h * Math.ceil(im.length / c); const x = o.getContext('2d'); im.forEach((m, i) => x.drawImage(m, (i % c) * w, Math.floor(i / c) * h)); return o.toDataURL() }, [got, +cols])
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await last[0].close(); console.log('ok', out, Date.now() - t0, 'ms')
