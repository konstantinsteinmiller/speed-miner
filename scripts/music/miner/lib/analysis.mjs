// Objective checks for a stereo LOOP: the seam (is the wrap from the last sample to the first any different from
// an ordinary moment of the music?), true peak, loudness and the spectrum's top end.
import * as D from './dsp.mjs'
import { spectrum } from './fx.mjs'

/**
 * Seam metrics, all circular:
 *   stepPct     percentile of the seam's sample-to-sample step |x[0]-x[L-1]| among ALL steps of the loop (≤ 99 = an ordinary step)
 *   stepRatio   seam step / median step
 *   hfSeamDb    peak of the >8 kHz band within ±3 ms of the seam, relative to that band's 99.9th percentile over the loop
 *   hfWrapDb    the same within ±0.5 ms of the wrap itself; downbeatHfMaxDb = the ±3 ms peak at the other section downbeats
 *               (a click is a broadband spike: it would stand out here; ≤ 0 dB = nothing unusual)
 *   rmsJumpDb   short-term level (50 ms) just before vs just after the seam, compared with the same jump at every other 50 ms boundary (z-score)
 */
export function seam (L, R, sr, downbeats = null) {
  const n = L.length
  const steps = new Float32Array(n)
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; steps[i] = Math.max(Math.abs(L[j] - L[i]), Math.abs(R[j] - R[i])) }
  const seamStep = steps[n - 1]
  const sorted = Float32Array.from(steps).sort()
  const rank = lowerBound(sorted, seamStep) / n * 100
  const median = sorted[Math.floor(n / 2)]
  // high band
  const hp = [Float32Array.from(L), Float32Array.from(R)]
  for (const ch of hp) for (const sp of D.butter4('hp', 8000)) D.biquadCircular(sp, sr, ch)
  const absHp = new Float32Array(n); for (let i = 0; i < n; i++) absHp[i] = Math.max(Math.abs(hp[0][i]), Math.abs(hp[1][i]))
  const sHp = Float32Array.from(absHp).sort(); const p999 = sHp[Math.floor(n * 0.999)] || 1e-9
  const peakAround = (c, ms) => { const w2 = Math.max(1, Math.round((ms / 1000) * sr)); let p = 0; for (let k = -w2; k <= w2; k++) p = Math.max(p, absHp[(((c + k) % n) + n) % n]); return p }
  const pk = peakAround(0, 3)
  // the wrap itself (±0.5 ms): a click would be a broadband spike exactly here
  const hfWrapDb = +(20 * Math.log10(peakAround(0, 0.5) / p999 + 1e-12)).toFixed(1)
  // the same ±3 ms peak at every other section downbeat (the loop start is a downbeat too: crash + kick)
  const downbeatHfDb = (downbeats || []).filter((c) => c > 0).map((c) => +(20 * Math.log10(peakAround(c, 3) / p999 + 1e-12)).toFixed(1))
  // level-jump z-score at 50 ms boundaries
  const b = Math.round(0.05 * sr); const blocks = Math.floor(n / b)
  const lev = []; for (let k = 0; k < blocks; k++) { let e = 0; for (let i = k * b; i < (k + 1) * b; i++) e += L[i] * L[i] + R[i] * R[i]; lev.push(10 * Math.log10(e / b + 1e-12)) }
  // the seam boundary is between the last block and block 0 (n is a whole number of blocks for a 60 s loop)
  const jumps = lev.map((v, k) => lev[(k + 1) % blocks] - v)
  const seamJump = jumps[blocks - 1]
  const mean = jumps.reduce((a, x) => a + x, 0) / blocks; const sd = Math.sqrt(jumps.reduce((a, x) => a + (x - mean) ** 2, 0) / blocks)
  return { stepPct: +rank.toFixed(2), stepRatio: +(seamStep / (median + 1e-12)).toFixed(2), hfSeamDb: +(20 * Math.log10(pk / p999 + 1e-12)).toFixed(1), hfWrapDb, downbeatHfMaxDb: downbeatHfDb.length ? Math.max(...downbeatHfDb) : null, rmsJumpDb: +seamJump.toFixed(2), rmsJumpZ: +((seamJump - mean) / (sd + 1e-9)).toFixed(2) }
}
const lowerBound = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m } return lo }

export function truePeakDb (L, R) {
  let pk = 0
  for (const ch of [L, R]) { const e = D.truePeakEnvelope(ch); for (let i = 0; i < e.length; i++) if (e[i] > pk) pk = e[i] }
  return +D.gainToDb(pk).toFixed(2)
}

export function analyse (L, R, sr, downbeats = null) {
  const lu = D.loudness(L, R, sr)
  return { lufs: +lu.integrated.toFixed(2), lra: +lu.lra.toFixed(2), truePeakDb: truePeakDb(L, R), seam: seam(L, R, sr, downbeats), spectrum: spectrum(L, R, sr) }
}
