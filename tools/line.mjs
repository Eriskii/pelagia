// quick contact sheet: node tools/line.mjs name cols yaw,pitch,dist id id id…
import { execFileSync } from 'node:child_process'
const [, , name, cols, v, ...ids] = process.argv; const [yaw, pitch, dist, extra] = v.split(',').map(Number)
const views = ids.map(i => { const [fish, skin] = i.split(':'); return { fish, skin: +(skin ?? 0), yaw, pitch, dist, w: 640, h: 440, tex: 1024, depth: 4, amp: .6, phase: 1, fov: 30 } })
console.log(execFileSync('node', ['tools/shot.mjs', `shots/${name}.png`, cols, JSON.stringify(views)], { encoding: 'utf8' }).split('\n').filter(l => !l.startsWith('log')).join('\n'))
