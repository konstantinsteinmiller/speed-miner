/**
 * Speaks the trailer's narration with ElevenLabs into tools/cinematic-trailer/voice/<id>.mp3, and says which lines
 * are longer than their slot. The key comes from the environment only and is never printed:
 *   ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=… node tools/cinematic-trailer/narrate.mjs [--dry] [--force] [id …]
 * (or put both in the git-ignored .env.voice.local, or name another file with ELEVENLABS_ENV_FILE). Lines already on disk are kept unless named or --force.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { NARRATION } from './timeline.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const OUT = join(HERE, 'voice')
// ELEVENLABS_ENV_FILE points at another project's ignored key file (read at run time, never copied)
const envFile = process.env.ELEVENLABS_ENV_FILE || join(ROOT, '.env.voice.local')
if (existsSync(envFile)) process.loadEnvFile(envFile)

const args = process.argv.slice(2)
const dry = args.includes('--dry'), force = args.includes('--force')
const named = args.filter((x) => !x.startsWith('--'))
const todo = NARRATION.filter((l) => (named.length ? named.includes(l.id) : force || !existsSync(join(OUT, `${l.id}.mp3`))))
const chars = todo.reduce((n, l) => n + l.text.length, 0)
console.log(`${todo.length} line(s), ${chars} characters of ElevenLabs credit`)
for (const l of NARRATION) console.log(`  ${l.id}  ${(l.at / 1000).toFixed(1)}s (${((l.by - l.at) / 1000).toFixed(1)}s room)  ${l.text}`)
if (dry || !todo.length) process.exit(0)

const key = process.env.ELEVENLABS_API_KEY, voice = process.env.ELEVENLABS_VOICE_ID
if (!key || !voice) { console.error('\nSet ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (environment or .env.voice.local).'); process.exit(1) }
mkdirSync(OUT, { recursive: true })
for (const line of todo) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    // low stability and a strong style: a trailer voice, not an audiobook
    body: JSON.stringify({ text: line.text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.7, use_speaker_boost: true } })
  })
  if (!res.ok) { console.error(`${line.id}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`); process.exit(1) }
  writeFileSync(join(OUT, `${line.id}.mp3`), Buffer.from(await res.arrayBuffer()))
}
const ffmpeg = createRequire(join(ROOT, 'package.json'))('ffmpeg-static')
for (const line of NARRATION) {
  const file = join(OUT, `${line.id}.mp3`)
  if (!existsSync(file)) continue
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf-8' }).stderr)
  const s = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0
  const room = (line.by - line.at) / 1000
  console.log(`  ${line.id} ${s.toFixed(2)}s of ${room.toFixed(2)}s${s > room ? '  ! TOO LONG' : ''}`)
}
