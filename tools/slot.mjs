// one of a few shared places at the table, so several test runs never swamp the machine
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
const root = process.env.SLOTS || tmpdir() + '/pelagia-slots', N = +(process.env.SLOT_COUNT || 4)
export const PORT = process.env.PORT || 5188
export async function slot() {
  mkdirSync(root, { recursive: true }); for (;;) { for (let i = 0; i < N; i++) { const d = `${root}/${i}`; try { mkdirSync(d); writeFileSync(d + '/pid', String(process.pid)); const free = () => { try { if (readFileSync(d + '/pid', 'utf8') === String(process.pid)) rmSync(d, { recursive: true, force: true }) } catch {} }; process.on('exit', free); process.on('SIGINT', () => process.exit(1)); process.on('SIGTERM', () => process.exit(1)); return free } catch { try { const p = +readFileSync(d + '/pid', 'utf8'); if (p) process.kill(p, 0) } catch (e) { if (e.code === 'ESRCH') rmSync(d, { recursive: true, force: true }) } } } await new Promise(r => setTimeout(r, 400 + Math.random() * 400)) }
}
