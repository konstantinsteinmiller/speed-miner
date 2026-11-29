#!/usr/bin/env node
// Render the composed stems through the sample libraries (sfizz_render), then mix and master each song into a
// seamless 60 s loop.
//
//   1. sampler     every stem's MIDI → sfizz_render (48 kHz float), cached by MIDI content; a worker pool sized by
//                  WORKER_BUDGET_WORKERS (run it through the worker-budget wrapper)
//   2. loop fold   each stem's render runs past the loop end (ring-outs, releases, cymbal tails); everything past
//                  sample L is added back onto the head (sample i → i mod L), so the tails of the last bar sound over
//                  the first bar exactly as they will when the file repeats
//   3. stem chain  guitars through the amp + cab model, bass comp/drive, EQ per stem, all CIRCULAR (warmed on the
//                  loop's own end); levels from each stem's measured active loudness; constant-power seating
//   4. space       generated early-reflection + hall impulse responses as circular convolutions; lead delay circular
//   5. master      high-pass, gentle EQ, glue compressor, true-peak limiter, −16 LUFS integrated, ≤ −1.5 dBTP
//   6. out         24-bit WAV master (outside the repo) + Vorbis OGG for the report; stats JSON
//
//   node render.mjs [song-id ...] [--no-sample] [--no-encode]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import * as D from './lib/dsp.mjs'
import { amp, circ, activeDb, pingPong, spectrum } from './lib/fx.mjs'
import { analyse } from './lib/analysis.mjs'
import { readWav } from './lib/wav.mjs'
import { loadSongs } from './compose.mjs'
import { WORK, MASTERS, SFIZZ, SR, REPORT } from './lib/paths.mjs'

const args = process.argv.slice(2)
const wanted = args.filter((a) => !a.startsWith('--'))
const noSample = args.includes('--no-sample'); const noEncode = args.includes('--no-encode')
const t0 = Date.now(); const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)
const WORKERS = Math.max(1, Math.min(10, Number(process.env.WORKER_BUDGET_WORKERS) || 4))

// ─── mix: level (dB re. the lead, on each stem's ACTIVE span), seat, EQ, sends ────────────────────────────────
// er/hall = send amounts; eq in addition to the stem's processor
const MIX = {
  kick: { db: -3.5, eq: [{ type: 'hp', f: 32 }, { type: 'peak', f: 62, q: 1, g: 2 }, { type: 'peak', f: 340, q: 1.2, g: -4 }, { type: 'peak', f: 3200, q: 1.2, g: 1.5 }, { type: 'highshelf', f: 8000, g: -4 }], er: 0.05, hall: 0.03 },
  snare: { db: -6, eq: [{ type: 'hp', f: 90 }, { type: 'peak', f: 210, q: 1, g: 2 }, { type: 'peak', f: 900, q: 1.2, g: -2 }, { type: 'highshelf', f: 7000, g: -3 }], er: 0.3, hall: 0.22 },
  toms: { db: -9, eq: [{ type: 'hp', f: 55 }, { type: 'peak', f: 400, q: 1, g: -3 }, { type: 'highshelf', f: 7000, g: -3 }], er: 0.25, hall: 0.2 },
  hats: { db: -16, pan: 0.15, eq: [{ type: 'hp', f: 320 }, { type: 'peak', f: 3500, q: 1, g: -2 }, { type: 'highshelf', f: 9000, g: -4 }], er: 0.15, hall: 0.05 },
  cym: { db: -15, eq: [{ type: 'hp', f: 280 }, { type: 'peak', f: 3800, q: 1, g: -2.5 }, { type: 'highshelf', f: 8500, g: -5 }, { type: 'lp', f: 15000 }], er: 0.15, hall: 0.12 },
  bass: { db: -4, kind: 'bass', mono: true, eq: [{ type: 'hp', f: 33 }, { type: 'lowshelf', f: 90, g: 1.5 }, { type: 'peak', f: 260, q: 1, g: -3 }, { type: 'peak', f: 850, q: 1.1, g: 2 }, { type: 'lp', f: 5200, q: 0.7 }], er: 0.02, hall: 0 },
  gtrL: { db: -10.5, kind: 'rhythm', pan: -0.85, width: 0.2, eq: [], er: 0.12, hall: 0.06 },
  gtrR: { db: -10.5, kind: 'rhythm', pan: 0.85, width: 0.2, eq: [], er: 0.12, hall: 0.06 },
  lead: { db: -3.5, kind: 'lead', pan: 0, width: 0.3, eq: [], er: 0.2, hall: 0.3, delay: true },
  lead2: { db: -8, kind: 'lead', pan: 0.35, width: 0.3, eq: [], er: 0.2, hall: 0.3, delay: true },
  tptSus: { db: -5.5, pan: 0.12, eq: [{ type: 'hp', f: 160 }, { type: 'peak', f: 2900, q: 1, g: -2.5 }, { type: 'highshelf', f: 7500, g: -3 }], er: 0.25, hall: 0.35 },
  tptStac: { db: -7, pan: 0.12, eq: [{ type: 'hp', f: 160 }, { type: 'peak', f: 2900, q: 1, g: -2.5 }, { type: 'highshelf', f: 7500, g: -3 }], er: 0.25, hall: 0.3 },
  hornSus: { db: -8.5, pan: -0.3, eq: [{ type: 'hp', f: 90 }, { type: 'peak', f: 2500, q: 1, g: -2 }, { type: 'highshelf', f: 7000, g: -2 }], er: 0.25, hall: 0.4 },
  hornStac: { db: -9.5, pan: -0.3, eq: [{ type: 'hp', f: 90 }, { type: 'highshelf', f: 7000, g: -2 }], er: 0.25, hall: 0.35 },
  tbnSus: { db: -10, pan: -0.1, eq: [{ type: 'hp', f: 60 }, { type: 'peak', f: 280, q: 1, g: -2 }, { type: 'highshelf', f: 6000, g: -3 }], er: 0.2, hall: 0.35 },
  tbnStac: { db: -10.5, pan: -0.1, eq: [{ type: 'hp', f: 60 }, { type: 'highshelf', f: 6000, g: -3 }], er: 0.2, hall: 0.3 },
  vln: { db: -13, pan: -0.35, width: 0.7, eq: [{ type: 'hp', f: 180 }, { type: 'peak', f: 3000, q: 1, g: -2 }, { type: 'highshelf', f: 7000, g: -4 }], er: 0.3, hall: 0.55 },
  vla: { db: -16, pan: 0.25, width: 0.6, eq: [{ type: 'hp', f: 140 }, { type: 'highshelf', f: 6500, g: -4 }], er: 0.3, hall: 0.55 },
  vc: { db: -14, pan: 0.4, width: 0.6, eq: [{ type: 'hp', f: 55 }, { type: 'peak', f: 250, q: 1, g: -2 }, { type: 'highshelf', f: 6000, g: -3 }], er: 0.3, hall: 0.5 },
  vlnSpic: { db: -14, pan: -0.4, width: 0.6, eq: [{ type: 'hp', f: 200 }, { type: 'highshelf', f: 7000, g: -4 }], er: 0.3, hall: 0.4 },
  vcSpic: { db: -11.5, pan: 0.35, width: 0.6, eq: [{ type: 'hp', f: 55 }, { type: 'peak', f: 250, q: 1, g: -2 }, { type: 'highshelf', f: 6000, g: -3 }], er: 0.3, hall: 0.35 },
  marimba: { db: -13, pan: -0.35, width: 0.7, eq: [{ type: 'hp', f: 220 }, { type: 'highshelf', f: 7000, g: -3 }], er: 0.3, hall: 0.35 },
  glock: { db: -18, pan: 0.38, width: 0.6, eq: [{ type: 'hp', f: 700 }, { type: 'peak', f: 4000, q: 1, g: -3 }, { type: 'highshelf', f: 8000, g: -6 }, { type: 'lp', f: 12000 }], er: 0.3, hall: 0.5 },
  timp: { db: -8.5, pan: 0.1, eq: [{ type: 'hp', f: 35 }, { type: 'peak', f: 300, q: 1, g: -2 }, { type: 'highshelf', f: 5000, g: -3 }], er: 0.3, hall: 0.45 }
}
// the gameplay loops get a crunchier, lower-gain rhythm tone; the deep loops the full high-gain chug
const AMP_SLOT = { play: { drive: 13, drive2: 2.6 }, deep: { drive: 22, drive2: 3 } }
const RHYTHM_CAB = [{ type: 'hp', f: 75, q: 0.7 }, { type: 'peak', f: 115, q: 1.1, g: 3 }, { type: 'peak', f: 3600, q: 1.4, g: -3 }, { type: 'lp', f: 5400, q: 0.54 }, { type: 'lp', f: 5400, q: 1.31 }, { type: 'lp', f: 7500, q: 0.7 }]
const AMP = {
  rhythm: { drive: 22, drive2: 3, bias: 0.2, hump: { f: 700, q: 0.8, g: 3.5 }, preLp: 5200, interLp: 6500, cab: RHYTHM_CAB },
  lead: { drive: 14, drive2: 2.4, bias: 0.15, hump: { f: 850, q: 0.8, g: 4.5 }, preLp: 5600, interLp: 7000, tone: [{ type: 'peak', f: 500, q: 0.8, g: -1.5 }, { type: 'peak', f: 1500, q: 0.9, g: 2.5 }], cab: [{ type: 'hp', f: 110, q: 0.7 }, { type: 'peak', f: 3700, q: 1.4, g: -3 }, { type: 'lp', f: 5600, q: 0.54 }, { type: 'lp', f: 5600, q: 1.31 }, { type: 'lp', f: 8000, q: 0.7 }] }
}
const ROOM = { erWetDb: -11, hallWetDb: -13, hallHpf: 240, hallLpf: 7500 }
const MASTER = {
  hpf: 28,
  eq: [{ type: 'peak', f: 320, q: 0.9, g: -1.2 }, { type: 'peak', f: 3300, q: 0.9, g: -1 }, { type: 'highshelf', f: 9500, g: -1.5 }, { type: 'lp', f: 16500, q: 0.7 }],
  comp: { threshDb: -19, ratio: 2, kneeDb: 8, attackMs: 30, releaseMs: 240 },
  targetLufs: -16, ceilingDbTP: -1.5
}

// ─── 1. sampler ───────────────────────────────────────────────────────────────
function renderJobs (songIds) {
  const jobs = []
  for (const id of songIds) {
    const dir = join(WORK, id); const parts = JSON.parse(readFileSync(join(dir, 'parts.json'), 'utf8')).parts
    mkdirSync(join(dir, 'raw'), { recursive: true })
    for (const p of parts) {
      const mid = join(dir, `${p.name}.mid`); const wav = join(dir, 'raw', `${p.name}.wav`); const stamp = join(dir, 'raw', `${p.name}.hash`)
      const hash = createHash('sha1').update(readFileSync(mid)).update(p.sfz).digest('hex')
      if (existsSync(wav) && existsSync(stamp) && readFileSync(stamp, 'utf8') === hash) continue
      jobs.push({ id, name: p.name, sfz: p.sfz, mid, wav, stamp, hash })
    }
  }
  return jobs
}
function runPool (jobs, n) {
  let next = 0; let done = 0
  return new Promise((resolve, reject) => {
    if (!jobs.length) return resolve()
    const start = () => {
      if (next >= jobs.length) return
      const j = jobs[next++]
      const ts = Date.now()
      const pr = spawn(SFIZZ, ['--sfz', j.sfz, '--midi', j.mid, '--wav', j.wav, '-s', String(SR), '-p', '256', '-q', '3'], { stdio: ['ignore', 'pipe', 'pipe'] })
      let err = ''; pr.stdout.on('data', () => {}); pr.stderr.on('data', (d) => { err += d })
      pr.on('close', (code) => {
        if (code !== 0) return reject(new Error(`sfizz ${j.id}/${j.name} exited ${code}: ${err.slice(-400)}`))
        writeFileSync(j.stamp, j.hash)
        done++; log(`  sampled ${j.id}/${j.name} (${((Date.now() - ts) / 1000).toFixed(1)} s) ${done}/${jobs.length}`)
        if (done === jobs.length) resolve(); else start()
      })
    }
    for (let k = 0; k < Math.min(n, jobs.length); k++) start()
  })
}

// ─── 2–6. mix + master ────────────────────────────────────────────────────────
function fold (x, L) { const y = new Float32Array(L); for (let i = 0; i < x.length; i++) y[i % L] += x[i]; return y }

// Reference octave-band balance (dB, relative): flat lows, a gentle ~3–5 dB/oct fall above 500 Hz — warm, clear, never bright.
const TONAL = { 63: 0, 125: 0, 250: -1.5, 500: -3, 1000: -4.5, 2000: -7.5, 4000: -11.5, 8000: -16.5 }
function tonalMatch (L, R) {
  const sp = spectrum(L, R, SR).octave
  const bands = Object.keys(TONAL).map(Number)
  const norm = (o) => { const tot = bands.reduce((a, f) => a + Math.pow(10, o[f] / 10), 0); return Object.fromEntries(bands.map((f) => [f, o[f] - 10 * Math.log10(tot)])) }
  const m = norm(sp); const t = norm(TONAL)
  return bands.map((f) => ({ type: 'peak', f, q: 1.1, g: Math.max(-3, Math.min(3, 0.6 * (t[f] - m[f]))) })).filter((s) => Math.abs(s.g) > 0.25)
}

async function mixSong (song) {
  const dir = join(WORK, song.id); const meta = JSON.parse(readFileSync(join(dir, 'parts.json'), 'utf8'))
  const L = Math.round(meta.seconds * SR)
  const dry = [new Float32Array(L), new Float32Array(L)]; const erBus = [new Float32Array(L), new Float32Array(L)]; const hallBus = [new Float32Array(L), new Float32Array(L)]
  const report = []
  for (const p of meta.parts) {
    const mx = { ...MIX[p.name], ...(song.mix?.[p.name] || {}) }
    if (!MIX[p.name]) throw new Error(`no MIX entry for ${p.name}`)
    const raw = readWav(join(dir, 'raw', `${p.name}.wav`))
    if (raw.sr !== SR) throw new Error(`${p.name}: rendered at ${raw.sr}`)
    const tailS = Math.max(0, raw.ch[0].length - L) / SR
    let l = fold(raw.ch[0], L); let r = fold(raw.ch[1] ?? raw.ch[0], L)
    if (mx.kind === 'rhythm' || mx.kind === 'lead') {
      const mono = Float32Array.from(l, (v, i) => 0.5 * (v + r[i]))
      const ampCfg = { ...AMP[mx.kind], ...(mx.kind === 'rhythm' ? AMP_SLOT[song.slot] : {}) }
      circ([mono], Math.round(0.6 * SR), ([x]) => [amp(x, SR, ampCfg)], 512)
      l = mono; r = Float32Array.from(mono)
    } else if (mx.kind === 'bass') {
      circ([l, r], Math.round(1 * SR), ([a, b]) => { D.compress(a, b, SR, { threshDb: -24, ratio: 4, kneeDb: 6, attackMs: 8, releaseMs: 120 }); D.saturate(a, b, { drive: 2.2, mix: 0.22 }); return [a, b] })
    }
    if (mx.mono) { for (let i = 0; i < L; i++) { const m = 0.5 * (l[i] + r[i]); l[i] = m; r[i] = m } }
    for (const ch of [l, r]) for (const spec of mx.eq || []) D.biquadCircular(spec, SR, ch)
    if (mx.pan || mx.width !== undefined) D.place(l, r, { pan: mx.pan || 0, width: mx.width ?? 1 }, SR)
    const level = activeDb(l, SR, r)
    const gain = D.dbToGain(mx.db - level - 18)
    let wl = null; let wr = null
    if (mx.delay) { [wl, wr] = pingPong(l, r, SR, { time: (60 / song.bpm) * 0.75, fb: 0.32, lp: 3200, hp: 350, repeats: 6 }) }
    for (let c = 0; c < 2; c++) {
      const x = c ? r : l; const w = c ? wr : wl
      for (let i = 0; i < L; i++) {
        const v = x[i] * gain
        dry[c][i] += v + (w ? w[i] * gain * D.dbToGain(-11) : 0)
        erBus[c][i] += v * (mx.er ?? 0.2); hallBus[c][i] += v * (mx.hall ?? 0.2)
      }
    }
    report.push({ stem: p.name, notes: p.notes, activeDb: +level.toFixed(1), foldedTailS: +tailS.toFixed(2) })
  }
  // space
  const erIR = D.earlyReflectionsIR(SR, 7); const hallIR = D.hallIR(SR, { rt: [1.9, 1.7, 1.15, 0.6], lenS: 2.8, preDelayMs: 20, seed: 11 })
  for (const ch of hallBus) for (const sp of [...D.butter4('hp', ROOM.hallHpf), { type: 'lp', f: ROOM.hallLpf, q: 0.7 }]) D.biquadCircular(sp, SR, ch)
  const er = [D.convolveCircular(erBus[0], erIR[0]), D.convolveCircular(erBus[1], erIR[1])]
  const hall = [D.convolveCircular(hallBus[0], hallIR[0]), D.convolveCircular(hallBus[1], hallIR[1])]
  const erW = D.dbToGain(ROOM.erWetDb); const hallW = D.dbToGain(ROOM.hallWetDb)
  const ML = new Float32Array(L); const MR = new Float32Array(L)
  for (let i = 0; i < L; i++) { ML[i] = dry[0][i] + er[0][i] * erW + hall[0][i] * hallW; MR[i] = dry[1][i] + er[1][i] * erW + hall[1][i] * hallW }
  // master
  for (const spec of [...D.butter4('hp', MASTER.hpf), ...MASTER.eq]) for (const ch of [ML, MR]) D.biquadCircular(spec, SR, ch)
  // tonal balance: a gentle "match EQ" toward a warm reference curve (octave bells, 60 % of the difference, ±3 dB max)
  const matchEq = tonalMatch(ML, MR)
  for (const spec of matchEq) for (const ch of [ML, MR]) D.biquadCircular(spec, SR, ch)
  let lu = D.loudness(ML, MR, SR).integrated
  const g = D.dbToGain(-19 - lu); for (let i = 0; i < L; i++) { ML[i] *= g; MR[i] *= g }
  D.compress(ML, MR, SR, MASTER.comp)
  let pre = 0; let fL = null; let fR = null; let meas = null; let lim = null
  for (let it = 0; it < 8; it++) {
    lu = D.loudness(ML, MR, SR).integrated
    const gn = D.dbToGain(MASTER.targetLufs - lu + pre)
    fL = Float32Array.from(ML, (v) => v * gn); fR = Float32Array.from(MR, (v) => v * gn)
    lim = D.limitTruePeak(fL, fR, SR, { ceilingDb: MASTER.ceilingDbTP, lookMs: 2, releaseMs: 120 })
    meas = D.loudness(fL, fR, SR)
    const err = MASTER.targetLufs - meas.integrated
    if (Math.abs(err) < 0.03) break
    pre += err
  }
  let bb = 0; const downbeats = song.sections.map((s) => { const at = Math.round(((bb * 4 * 60) / song.bpm) * SR); bb += s.bars; return at })
  mkdirSync(MASTERS, { recursive: true })
  const wav = join(MASTERS, `${song.id}.wav`)
  D.writeWav24(wav, fL, fR, SR)
  const stats = { matchEq: matchEq.map((s) => `${s.f} Hz ${s.g > 0 ? '+' : ''}${s.g.toFixed(1)} dB`), id: song.id, slot: song.slot, name: song.name, note: song.note, bpm: song.bpm, tonic: song.tonic, scale: song.scale, bars: meta.bars, seconds: +(L / SR).toFixed(3), samples: L, limiterMaxDb: +lim.maxReductionDb.toFixed(2), limitedPct: +lim.limitedPct.toFixed(2), master: analyse(fL, fR, SR, downbeats), stems: report }
  log(`${song.id}: ${stats.master.lufs} LUFS, TP ${stats.master.truePeakDb} dBTP, limiter ${stats.limiterMaxDb} dB, seam step pct ${stats.master.seam.stepPct}, top tilt ${stats.master.spectrum.topTilt} dB/oct`)
  if (!noEncode) {
    const audioDir = join(REPORT, 'audio'); mkdirSync(audioDir, { recursive: true })
    const ogg = join(audioDir, `${song.id}.ogg`)
    execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', process.env.VORBIS_Q || '4', '-metadata', `title=${song.name}`, '-metadata', 'artist=Speed Miner', '-metadata', 'LOOPSTART=0', '-metadata', `LOOPLENGTH=${L}`, ogg])
    stats.oggBytes = statSync(ogg).size
    // verify the DECODED file (what the browser plays): length, seam, true peak, loudness
    const dec = join(MASTERS, `${song.id}.decoded.wav`)
    execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', ogg, '-c:a', 'pcm_f32le', dec])
    const d = readWav(dec)
    stats.decoded = { samples: d.ch[0].length, ...analyse(d.ch[0], d.ch[1], d.sr, downbeats) }
    log(`${song.id}: OGG ${(stats.oggBytes / 1e6).toFixed(2)} MB, decoded ${stats.decoded.samples} samples (${stats.decoded.samples === L ? 'exact' : 'MISMATCH'}), TP ${stats.decoded.truePeakDb} dBTP, seam step pct ${stats.decoded.seam.stepPct}`)
  }
  writeFileSync(join(MASTERS, `${song.id}.stats.json`), JSON.stringify(stats, null, 1))
  return stats
}

const songs = (await loadSongs()).filter((s) => !wanted.length || wanted.includes(s.id))
if (!noSample) {
  const jobs = renderJobs(songs.map((s) => s.id))
  log(`sampling ${jobs.length} stems with ${WORKERS} workers`)
  await runPool(jobs, WORKERS)
}
if (songs.length > 1 && !process.env.MIX_CHILD) {
  // mix the songs in parallel child processes (one per song, up to the worker grant)
  const queue = [...songs]; const n = Math.min(WORKERS, queue.length, 6)
  await Promise.all([...Array(n)].map(async () => {
    while (queue.length) {
      const s = queue.shift()
      await new Promise((resolve, reject) => {
        const pr = spawn(process.execPath, [process.argv[1], s.id, '--no-sample', ...(noEncode ? ['--no-encode'] : [])], { env: { ...process.env, MIX_CHILD: '1' }, stdio: ['ignore', 'inherit', 'inherit'] })
        pr.on('close', (code) => (code === 0 ? resolve() : reject(new Error('mix ' + s.id + ' exited ' + code))))
      })
    }
  }))
} else for (const s of songs) await mixSong(s)
