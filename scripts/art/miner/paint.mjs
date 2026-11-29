/**
 * Paints the Speed Miner production sheets (scripts/art/miner/sheets.mjs) through the Art Desk's Gemini driver, on this
 * project's own signed-in profile (art-desk.config.json → gemini.profileDir).
 *   node scripts/art/miner/paint.mjs [--dry] [job ...]     naming a job re-rolls it
 *   --at HH:MM   wait until that local time first (a quota that resets later)
 *
 * A USAGE LIMIT does not end the run: the window is closed, and the same sheet is tried again every 60 minutes (up to
 * 48 times, i.e. two days) until the allowance is back. The daily cap likewise waits for the next day. Run it in the
 * background and it finishes the queue on its own.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { Gemini } from '../art-desk/gemini.mjs'
import { imageSize } from '../art-desk/jobs.mjs'
import { SHEETS, PAINTED_DIR } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const painted = join(root, PAINTED_DIR)
mkdirSync(painted, { recursive: true })
const read = (f) => (existsSync(join(root, f)) ? JSON.parse(readFileSync(join(root, f), 'utf-8')).gemini ?? {} : {})
// the account's own profile and usage ledger live in the git-ignored art-desk.config.local.json
const cfg = { ...read('art-desk.config.json'), ...read('art-desk.config.local.json') }
const profileDir = join(homedir(), cfg.profileDir.replace(/^~[\/]/, ''))
const USAGE = join(homedir(), '.art-desk', cfg.usageFile ?? 'usage-gemini.json')
const today = () => new Date().toISOString().slice(0, 10)
const usage = () => { try { return JSON.parse(readFileSync(USAGE, 'utf-8')) } catch { return {} } }
const usedToday = () => usage()[today()] ?? 0
const count = () => { const u = usage(); u[today()] = (u[today()] ?? 0) + 1; writeFileSync(USAGE, JSON.stringify(u, null, 2)) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const QUOTA_WAIT_MIN = 60, QUOTA_TRIES = 48
const logFile = join(painted, 'run.log')
const log = (m, kind) => { const l = `${new Date().toISOString().slice(11, 19)} ${kind === 'err' ? '! ' : ''}${m}`; console.log(l); try { appendFileSync(logFile, l + '\n') } catch {} }

const args = process.argv.slice(2)
const dry = args.includes('--dry')
const atI = args.indexOf('--at')
const at = atI >= 0 ? args[atI + 1] : null
const only = args.filter((a, i) => !a.startsWith('--') && (atI < 0 || i !== atI + 1))
const found = (id) => ['jpg', 'png', 'webp'].map((e) => join(painted, `${id}.${e}`)).find(existsSync)
const queue = SHEETS.filter((s) => (only.length ? only.includes(s.id) : !found(s.id)))
mkdirSync(join(root, 'art-sheets', 'prompts'), { recursive: true })
for (const s of SHEETS) writeFileSync(join(root, 'art-sheets', 'prompts', `${s.id}.md`), `# ${s.id}

\`\`\`text
${s.prompt}
\`\`\`
`)
if (dry) { for (const s of queue) console.log(s.id, s.prompt.length); console.log(`queue ${queue.length}, used today ${usedToday()}/${cfg.dailyCap}`); process.exit(0) }
if (at) {
  const [h, m] = at.split(':').map(Number)
  const t = new Date(); t.setHours(h, m, 0, 0); if (t < new Date()) t.setDate(t.getDate() + 1)
  log(`waiting until ${at}`); await sleep(t - new Date())
}

process.env.ART_DESK_NO_REF = 'texture'
const gem = new Gemini({ root, profileDir, url: 'https://gemini.google.com/app', chrome: null, chromeArgs: [], log })
let fails = 0, n = 0
log(`queue (${queue.length}): ${queue.map((s) => s.id).join(' ')}; used today ${usedToday()}/${cfg.dailyCap}`)
for (const job of queue) {
  for (let w = 0; usedToday() >= cfg.dailyCap && w < QUOTA_TRIES; w++) { log(`daily cap reached; next check in ${QUOTA_WAIT_MIN} min`); await gem.closeWindow?.(); await sleep(QUOTA_WAIT_MIN * 60_000) }
  if (usedToday() >= cfg.dailyCap) break
  if (fails >= cfg.maxConsecutiveFailures) { log('3 failures in a row; stopping', 'err'); break }
  if (n++ > 0) { const w = Math.round(cfg.gapSeconds + Math.random() * cfg.jitterSeconds); log(`throttle: ${w} s`); await sleep(w * 1000) }
  let done = false, quota = 0
  for (let attempt = 0; attempt <= (cfg.retries ?? 1) && !done; attempt++) {
    if (attempt > 0) { log(`retry ${job.id} after 120 s`); await sleep(120_000) }
    if (usedToday() >= cfg.dailyCap) break
    log(`>>> ${job.id} attempt ${attempt + 1}`)
    try {
      const { bytes } = await gem.paint({ refFile: null, prompt: job.prompt, timeoutMs: 420_000, onPhase: (p, q) => { if (!q) log(`    ${p}`) } })
      count()
      const size = imageSize(bytes)
      const old = found(job.id)
      if (old) { mkdirSync(join(painted, 'replaced'), { recursive: true }); renameSync(old, join(painted, 'replaced', `${job.id}.${Date.now()}.${old.split('.').pop()}`)) }
      writeFileSync(join(painted, `${job.id}.${size?.type ?? 'jpg'}`), bytes)
      log(`done ${job.id}: ${size?.w}x${size?.h} ${size?.type}`)
      fails = 0; done = true
    } catch (e) {
      if (e.counted) count()
      log(`FAILED ${job.id}: [${e.code}] ${e.message}`, 'err')
      if (e.code === 'QUOTA' && quota < QUOTA_TRIES) {
        quota++
        log(`usage limit: trying ${job.id} again in ${QUOTA_WAIT_MIN} min (${quota}/${QUOTA_TRIES})`)
        await gem.closeWindow?.()
        await sleep(QUOTA_WAIT_MIN * 60_000)
        attempt-- // waiting out a limit is not a failed attempt
        continue
      }
      if (['QUOTA', 'SIGNED_OUT', 'CONSENT'].includes(e.code)) { log('stopping: a problem the next job would hit too', 'err'); await gem.closeWindow?.(); process.exit(2) }
      if (e.code === 'BROWSER') await gem.closeWindow?.() // a stuck window or download: start the retry in a fresh one
    }
  }
  if (!done) fails++
}
await gem.closeWindow?.()
log('queue finished')
process.exit(0)
