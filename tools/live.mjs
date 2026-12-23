// node tools/live.mjs url out.png — opens the real page (real frame loop, no test hooks) on the CPU and reports errors
import { chromium } from 'playwright'
import { readdirSync } from 'node:fs'
import { homedir } from 'node:os'
const [, , url, out] = process.argv, base = homedir() + '/Library/Caches/ms-playwright/', dir = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop(), sub = readdirSync(base + dir).find(d => d.startsWith('chrome')), t0 = Date.now(); let bad = 0
const b = await chromium.launch({ executablePath: `${base}${dir}/${sub}/chrome-headless-shell`, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 480, height: 300 } })
p.on('console', m => { if (m.type() === 'error' || /GL_|WebGL: INVALID|shader/i.test(m.text())) { bad++; console.log(m.type(), m.text().slice(0, 600)) } }); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message) }); p.on('requestfailed', r => { bad++; console.log('FAILED', r.url()) })
await p.goto(url); await p.waitForSelector('.load.off', { state: 'attached', timeout: 60000 }); console.log('playable after', Date.now() - t0, 'ms on the CPU'); await p.waitForTimeout(3000); await p.click('.go', { timeout: 15000 }); await p.keyboard.down('KeyW'); await p.waitForTimeout(9000); await p.keyboard.press('KeyF'); await p.waitForTimeout(2500); await p.screenshot({ path: out }); console.log('problems', bad); await b.close()
