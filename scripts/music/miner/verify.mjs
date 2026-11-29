#!/usr/bin/env node
// Independent check of the shipped files with FFmpeg's own EBU R128 meter (not our code): each OGG is decoded and
// played three times back to back (-stream_loop 2), so the loop point is measured inside the stream, then
//   integrated loudness (LUFS), loudness range, true peak (dBTP, 4× oversampled) — plus our own stats for the table.
//   node verify.mjs
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MASTERS, REPORT } from './lib/paths.mjs'
import { readWav } from './lib/wav.mjs'

// codec edge check: Vorbis waveform SNR (master vs decoded) in the first and last 20 ms, against the median SNR of all
// 20 ms windows (a perceptual codec sits near 20 dB everywhere; edges at or above the median = coded as cleanly as the middle)
function edgeErr (id) {
  const m = readWav(join(MASTERS, id + '.wav')).ch[0]; const d = readWav(join(MASTERS, id + '.decoded.wav')).ch[0]
  const n = Math.min(m.length, d.length); const w = 960
  const snr = (a, b) => { let e = 0, s = 0; for (let i = a; i < b; i++) { e += (d[i] - m[i]) ** 2; s += m[i] ** 2 } return 10 * Math.log10(s / (e + 1e-20)) }
  const all = []; for (let i = 0; i + w <= n; i += w) all.push(snr(i, i + w)); all.sort((x, y) => x - y)
  return { head: +snr(0, w).toFixed(1), tail: +snr(n - w, n).toFixed(1), median: +all[Math.floor(all.length / 2)].toFixed(1) }
}

const rows = []
for (const f of readdirSync(join(REPORT, 'audio')).filter((x) => x.endsWith('.ogg')).sort()) {
  const id = f.replace('.ogg', '')
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-stream_loop', '2', '-i', join(REPORT, 'audio', f), '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const summary = log.slice(log.lastIndexOf('Summary:'))
  const num = (re) => Number((re.exec(summary) || [])[1])
  const st = JSON.parse(readFileSync(join(MASTERS, `${id}.stats.json`), 'utf8'))
  rows.push({
    id, name: st.name,
    ffmpegLUFS: num(/I:\s+(-?[\d.]+) LUFS/), ffmpegLRA: num(/LRA:\s+(-?[\d.]+) LU/), ffmpegTruePeak: num(/Peak:\s+(-?[\d.]+) dBFS/),
    ourLUFS: st.decoded.lufs, ourTP: st.decoded.truePeakDb,
    seamStepPct: st.decoded.seam.stepPct, seamLevelZ: st.decoded.seam.rmsJumpZ,
    topTilt: st.decoded.spectrum.topTilt, above10k: st.decoded.spectrum.above10k, MB: +(st.oggBytes / 1e6).toFixed(2), exactLength: st.decoded.samples === st.samples, codecSnrHeadTailMedian: (({ head, tail, median }) => head + ' / ' + tail + ' / ' + median)(edgeErr(id)), wrapHfDb: st.decoded.seam.hfWrapDb, downbeatHfMaxDb: st.decoded.seam.downbeatHfMaxDb
  })
}
console.table(rows)
writeFileSync(join(MASTERS, 'verify.json'), JSON.stringify(rows, null, 1))
