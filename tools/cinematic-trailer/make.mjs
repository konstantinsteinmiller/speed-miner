/**
 *   pnpm cinematic-trailer               record + mix → preview-videos/speed-miner-cinematic-trailer.mp4
 *   pnpm cinematic-trailer --mix-only    mix again onto the last take
 * Any other flag goes to the recorder (a draft: --fps 15 --landscape 960x540 --dpr 1 --quality balanced).
 *
 * Sound: the game's two tracks on their bar grid, its own effects on the cue sheet, a low boom on each cut, and the
 * narrator (voice/<id>.mp3, see narrate.mjs) with the music ducked under it. Without voice files it mixes without one.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MUSIC, NARRATION, PART_A_MS, barMs } from './timeline.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const FFMPEG = createRequire(join(ROOT, 'package.json'))('ffmpeg-static')
// (a draft goes elsewhere with --out; the cue sheet is always written to preview-videos/)
const outAt = process.argv.indexOf('--out')
const OUT = resolve(ROOT, outAt >= 0 ? process.argv[outAt + 1] : 'preview-videos')
const SFX = join(ROOT, 'public/audio/sfx/miner')

const argv = process.argv.slice(2)
const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' }); if (r.status !== 0) throw new Error(`${cmd} exited ${r.status}`) }
if (!argv.includes('--mix-only')) {
  run(process.execPath, [join(ROOT, 'tools/preview-video/record.mjs'), '--formats', 'trailer', '--scenarios', 'trailer', ...argv])
}

const takes = []
const walk = (dir) => {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== 'frames') walk(p) } else if (/^trailer-trailer-.*\.mp4$/.test(name)) takes.push(p)
  }
}
walk(OUT)
const video = takes.sort((x, y) => statSync(y).mtimeMs - statSync(x).mtimeMs)[0]
if (!video) throw new Error('no trailer take under preview-videos/')
const sheet = JSON.parse(readFileSync(join(ROOT, 'preview-videos', 'trailer-cues.json'), 'utf-8'))
const dur = sheet.durationMs / 1000

const inputs = ['-i', video]
const chains = []
let n = 1
const stereo = 'aformat=sample_rates=48000:channel_layouts=stereo'
const add = (args, filter) => {
  inputs.push(...args)
  const label = `s${n}`
  chains.push(`[${n}:a]${stereo},${filter}[${label}]`)
  n++
  return `[${label}]`
}

// music: part A from the top, part B from its full-energy bar, dropping in exactly where A ends
const [A, B] = MUSIC
const aS = PART_A_MS / 1000, bS = dur - aS
const bed = [
  add(['-ss', (A.fromBar * barMs(A.bpm) / 1000).toFixed(4), '-stream_loop', '-1', '-i', join(ROOT, A.file)], `atrim=0:${aS.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=out:st=${(aS - 0.25).toFixed(3)}:d=0.25`),
  add(['-ss', (B.fromBar * barMs(B.bpm) / 1000).toFixed(4), '-stream_loop', '-1', '-i', join(ROOT, B.file)], `atrim=0:${bS.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=out:st=${(bS - 2.2).toFixed(3)}:d=2.2,adelay=${Math.round(PART_A_MS)}|${Math.round(PART_A_MS)}`)
]
chains.push(`${bed.join('')}amix=inputs=2:normalize=0,volume=-2dB[music]`)

const fx = []
for (const cue of sheet.cues) {
  if (cue.t >= sheet.durationMs) continue
  const place = `volume=${cue.gainDb ?? 0}dB,adelay=${cue.t}|${cue.t}`
  if (cue.name === '@boom') fx.push(add(['-f', 'lavfi', '-i', "aevalsrc=exprs='(0.9*sin(2*PI*(42+70*exp(-t*9))*t)+0.25*(random(0)*2-1)*exp(-t*40))*exp(-t*4.2)':s=48000:d=0.9"], place))
  else if (existsSync(join(SFX, `${cue.name}.ogg`))) fx.push(add(['-i', join(SFX, `${cue.name}.ogg`)], place))
  else console.warn(`no such effect: ${cue.name}`)
}

const voice = []
for (const line of NARRATION) {
  const file = join(HERE, 'voice', `${line.id}.mp3`)
  if (existsSync(file)) voice.push(add(['-i', file], `volume=3dB,adelay=${Math.round(line.at)}|${Math.round(line.at)}`))
}
console.log(`mixing: ${fx.length} effects, ${voice.length}/${NARRATION.length} narrator lines`)

let beds = '[music]'
if (voice.length) {
  chains.push(`${voice.join('')}amix=inputs=${voice.length}:normalize=0:dropout_transition=0,apad,atrim=0:${dur.toFixed(3)},asplit[vo][key]`)
  chains.push('[music][key]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=350[ducked]')
  beds = '[ducked][vo]'
}
const all = [beds, ...fx].join('')
const count = fx.length + (voice.length ? 2 : 1)
chains.push(`${all}amix=inputs=${count}:normalize=0:dropout_transition=0,atrim=0:${dur.toFixed(3)},loudnorm=I=-14:TP=-2.0:LRA=11[mix]`)

const out = join(OUT, 'speed-miner-cinematic-trailer.mp4')
run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', chains.join(';'),
  '-map', '0:v', '-map', '[mix]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', dur.toFixed(3), '-movflags', '+faststart', out])
console.log(`✓ ${out} (${(statSync(out).size / 1048576).toFixed(1)} MB${voice.length ? '' : ', NO narrator yet'})`)
