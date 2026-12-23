// node tools/tile.mjs out.png cols a.png b.png ... — contact sheet, no GPU
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
const [, , out, cols, ...f] = process.argv, base = homedir() + '/Library/Caches/ms-playwright/', dir = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop(), sub = readdirSync(base + dir).find(d => d.startsWith('chrome'))
const b = await chromium.launch({ executablePath: `${base}${dir}/${sub}/chrome-headless-shell`, args: ['--disable-gpu'] }), p = await b.newPage()
const url = await p.evaluate(async ([g, c]) => { const im = await Promise.all(g.map(u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u }))), w = im[0].width, h = im[0].height, o = document.createElement('canvas'); o.width = w * c; o.height = h * Math.ceil(im.length / c); const x = o.getContext('2d'); im.forEach((m, i) => x.drawImage(m, (i % c) * w, Math.floor(i / c) * h, w, h)); return o.toDataURL() }, [f.map(q => 'data:image/png;base64,' + readFileSync(q).toString('base64')), +cols])
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close()
