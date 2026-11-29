// Renders every effect variant (recipes.mjs) to scripts/sfx/miner/report/audio/<effect>-<A..E>.ogg and writes the
// selection report (report/index.html).
//
//   node scripts/sfx/miner/render.mjs [effect ...]
//
// Sampled notes go through sfizz_render and the CC0 libraries the soundtrack uses (see scripts/music/miner/LICENSES.md);
// foley is synthesised (foley.mjs).
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { convolveCircular, hallIR, dbToGain, writeWavF32, biquad, runBiquad } from '../../music/miner/lib/dsp.mjs'
import { writeMidi } from '../../music/miner/lib/midi.mjs'
import { readWav } from '../../music/miner/lib/wav.mjs'
import { SFIZZ, SR, WORK } from '../../music/miner/lib/paths.mjs'
import { SFZ } from '../../music/miner/compose.mjs'
import { LETTERS, SFX } from './recipes.mjs'
import { foley } from './foley.mjs'
import { reportHtml } from './report.mjs'

const exec = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, 'report', 'audio')
const TMP = join(WORK, 'sfx')
mkdirSync(OUT, { recursive: true })
mkdirSync(TMP, { recursive: true })

const INSTRUMENT = { ...SFZ, kit: SFZ.kick, xylo: SFZ.marimba.replace('Marimba.sfz', 'Xylophone.sfz') }
const only = process.argv.slice(2)
const names = Object.keys(SFX).filter((k) => !only.length || only.includes(k))
const verbIR = hallIR(SR, { rt: [0.55, 0.5, 0.4, 0.25], preDelayMs: 9, lenS: 0.8, seed: 5 })

const peak = (...chans) => { let p = 1e-9; for (const c of chans) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i])); return p }

/** One instrument's notes of one variant, rendered by the sampler (stereo, normalised to the caller). */
async function sampled (id, inst, notes) {
  const mid = join(TMP, `${id}-${inst}.mid`), wav = join(TMP, `${id}-${inst}.wav`)
  const end = Math.max(...notes.map((n) => n.at + n.d)) + 1.5
  writeMidi(mid, { bpm: 60, notes: notes.map((n) => ({ p: n.p, s: n.at, d: n.d, v: n.v })), endBeat: end })
  await exec(SFIZZ, ['--sfz', INSTRUMENT[inst], '--midi', mid, '--wav', wav, '-s', String(SR), '-p', '256', '-q', '3'])
  const { ch } = readWav(wav)
  return [ch[0], ch[1] ?? ch[0]]
}

async function variant (name, def, layers, letter, seed) {
  const id = `${name}-${letter}`
  const len = Math.round((def.loop ? def.max : def.max + 0.9) * SR)
  const L = new Float32Array(len), R = new Float32Array(len)
  const mix = (l, r, at, gl, gr) => { for (let i = 0; i < l.length && at + i < len; i++) { L[at + i] += l[i] * gl; R[at + i] += r[i] * gr } }

  const groups = new Map()
  for (const x of layers) if (x.type === 'note') groups.set(x.inst, [...(groups.get(x.inst) ?? []), x])
  for (const [inst, notes] of groups) {
    const [l, r] = await sampled(id, inst, notes)
    // each instrument at an even level, then its own weight in the blend
    const g = (0.5 * notes.reduce((a, n) => a + n.gain, 0)) / notes.length / peak(l, r)
    const pan = notes.reduce((a, n) => a + n.pan, 0) / notes.length
    mix(l, r, 0, g * (1 - Math.max(0, pan) * 0.5), g * (1 + Math.min(0, pan) * 0.5))
  }
  layers.filter((x) => x.type === 'foley').forEach((x, i) => {
    const m = foley(x.kind, x.d, x.o, seed * 31 + i)
    const g = (0.5 * x.gain) / peak(m)
    mix(m, m, Math.round(x.at * SR), g, g)
  })

  if (def.verb) {
    ;[L, R].forEach((c, k) => {
      const ir = verbIR[k] ?? verbIR[0]
      const padded = new Float32Array(c.length + ir.length)
      padded.set(c)
      const wet = convolveCircular(padded, ir)
      const wetPeak = peak(wet), dryPeak = peak(c)
      for (let i = 0; i < c.length; i++) c[i] += (wet[i] / wetPeak) * dryPeak * def.verb
    })
  }
  // no rumble below hearing, no fizz at the top: nothing "crispy"
  for (const c of [L, R]) { runBiquad(biquad('hp', SR, 38, 0.7), c); runBiquad(biquad('lp', SR, 12500, 0.6), c) }

  let end = len
  if (!def.loop) {
    const quiet = peak(L, R) * dbToGain(-48)
    while (end > SR * 0.05 && Math.abs(L[end - 1]) < quiet && Math.abs(R[end - 1]) < quiet) end--
    end = Math.min(end, len)
    const fade = Math.min(end, Math.round(0.03 * SR))
    for (let i = 0; i < fade; i++) { const k = i / fade; L[end - 1 - i] *= k; R[end - 1 - i] *= k }
  }
  const l = L.subarray(0, end), r = R.subarray(0, end)
  const g = dbToGain(def.level) / peak(l, r)
  for (let i = 0; i < l.length; i++) { l[i] *= g; r[i] *= g }
  const wav = join(TMP, `${id}.wav`)
  writeWavF32(wav, l, r, SR)
  const ogg = join(OUT, `${id}.ogg`)
  await exec('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '4', ogg])
  return { id, seconds: +(end / SR).toFixed(2) }
}

if (!existsSync(SFIZZ)) throw new Error(`sfizz_render not found at ${SFIZZ} (see scripts/music/miner/LICENSES.md)`)
const jobs = []
names.forEach((name) => SFX[name].variants.forEach((layers, v) => jobs.push(() => variant(name, SFX[name], layers, LETTERS[v], Object.keys(SFX).indexOf(name) * 10 + v + 1))))
const results = []
let next = 0
await Promise.all(Array.from({ length: Number(process.env.SFX_WORKERS ?? 6) }, async () => {
  while (next < jobs.length) results.push(await jobs[next++]())
}))
writeFileSync(join(HERE, 'report', 'index.html'), reportHtml(SFX, LETTERS))
console.log(`${results.length} files; longest ${Math.max(...results.map((x) => x.seconds))} s → ${join(HERE, 'report', 'index.html')}`)
