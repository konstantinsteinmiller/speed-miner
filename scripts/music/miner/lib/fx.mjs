// Studio processors for LOOPS, on top of dsp.mjs: everything stateful is run "circularly" — the loop's own end is
// played through first (warm-up, discarded), so the state at sample 0 is the state the loop really arrives with
// and the processed file wraps without a seam.
import * as D from './dsp.mjs'

/** Run fn over [last `warm` samples, x] and keep the part that lines up with x. fn mutates its arrays. */
export function circ (chans, warm, fn, pad = 0) {
  const L = chans[0].length; const w = Math.min(warm, L); const p = Math.min(pad, L)
  const ext = chans.map((x) => { const y = new Float32Array(L + w + p); y.set(x.subarray(L - w), 0); y.set(x, w); y.set(x.subarray(0, p), w + L); return y })
  const res = fn(ext) || ext
  chans.forEach((x, c) => x.set(res[c].subarray(w, w + L)))
}

/** Biquad chain applied in sequence (linear-phase not needed): specs [{type,f,q,g}] */
export function eqChain (x, sr, specs) { for (const s of specs) D.runBiquad(D.biquad(s.type, sr, s.f, s.q ?? 0.7071, s.g ?? 0), x) }

// ─── 4× oversampling (windowed-sinc FIR) so the amp's harmonics never fold back as fizz ────────────────────────
const OS = 4; const TAPS = 128
const OSK = (() => {
  const h = new Float64Array(TAPS); const fc = 0.46 / OS // of the oversampled rate (≈ 22 kHz at 48 kHz)
  let sum = 0
  for (let i = 0; i < TAPS; i++) {
    const n = i - (TAPS - 1) / 2
    const sinc = n === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * n) / (Math.PI * n)
    const w = 0.35875 - 0.48829 * Math.cos((2 * Math.PI * i) / (TAPS - 1)) + 0.14128 * Math.cos((4 * Math.PI * i) / (TAPS - 1)) - 0.01168 * Math.cos((6 * Math.PI * i) / (TAPS - 1))
    h[i] = sinc * w; sum += h[i]
  }
  for (let i = 0; i < TAPS; i++) h[i] /= sum
  return h
})()
function upsample (x) {
  const n = x.length; const y = new Float32Array(n * OS)
  const per = TAPS / OS
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < OS; p++) {
      let s = 0
      for (let k = 0; k < per; k++) { const j = i - k; if (j < 0) break; s += OSK[k * OS + p] * x[j] }
      y[i * OS + p] = s * OS
    }
  }
  return y
}
function downsample (y) {
  const n = Math.floor(y.length / OS); const x = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0; const c = i * OS
    for (let k = 0; k < TAPS; k++) { const j = c - k; if (j < 0) break; s += OSK[k] * y[j] }
    x[i] = s
  }
  return x
}
const GROUP = (TAPS - 1) / OS // samples of delay at the base rate after up+down (≈ 32)

/**
 * Guitar amp + cabinet. Mono in (a DI guitar), mono out, same length, latency compensated.
 *   pre      tightening high-pass + "screamer" mid hump + pick-attack low-pass before the gain
 *   stages   two oversampled asymmetric tanh gain stages with inter-stage filtering (warm, even+odd harmonics)
 *   tone     scoop / presence
 *   cab      4×12-style: low resonance, steep top roll-off from ~4.5 kHz — this is what keeps it smooth, not fizzy
 */
export function amp (x, sr, o = {}) {
  const { inDb = -20, drive = 20, drive2 = 3, bias = 0.18, preHp = 110, hump = { f: 720, q: 0.9, g: 6 }, preLp = 6000, interLp = 7000,
    tone = [{ type: 'peak', f: 450, q: 0.8, g: -3 }, { type: 'peak', f: 1700, q: 0.9, g: 2 }],
    cab = [{ type: 'hp', f: 75, q: 0.7 }, { type: 'peak', f: 115, q: 1.1, g: 3 }, { type: 'peak', f: 3600, q: 1.4, g: -3 }, { type: 'lp', f: 4600, q: 0.54 }, { type: 'lp', f: 4600, q: 1.31 }, { type: 'lp', f: 7000, q: 0.7 }] } = o
  // input level: active RMS → inDb, so "drive" means the same thing for every part
  const lv = activeDb(x, sr)
  const g0 = D.dbToGain(inDb - lv)
  const y = Float32Array.from(x, (v) => v * g0)
  eqChain(y, sr, [{ type: 'hp', f: preHp, q: 0.7 }, { type: 'peak', ...hump }, { type: 'lp', f: preLp, q: 0.7 }])
  const u = upsample(y); const osr = sr * OS
  const k1 = Math.tanh(bias)
  for (let i = 0; i < u.length; i++) u[i] = Math.tanh(u[i] * drive + bias) - k1
  eqChain(u, osr, [{ type: 'hp', f: 35, q: 0.7 }, { type: 'lp', f: interLp, q: 0.7 }])
  const k2 = Math.tanh(drive2)
  for (let i = 0; i < u.length; i++) u[i] = Math.tanh(u[i] * drive2) / k2
  const z = downsample(u)
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) out[i] = z[i + Math.round(GROUP)] ?? 0
  eqChain(out, sr, [...tone, ...cab])
  return out
}

/** Active level (dB): mean energy over the 100 ms windows within 30 dB of the loudest one. */
export function activeDb (x, sr, R = null) {
  const w = Math.round(0.1 * sr); const lv = []
  for (let s = 0; s + w <= x.length; s += w) { let e = 0; for (let i = s; i < s + w; i++) { e += x[i] * x[i]; if (R) e += R[i] * R[i] } lv.push(e / (w * (R ? 2 : 1))) }
  const mx = Math.max(...lv, 1e-20); const act = lv.filter((v) => v > mx * 1e-3)
  return 10 * Math.log10(act.reduce((a, b) => a + b, 0) / Math.max(1, act.length) + 1e-20)
}

/** Stereo ping-pong delay, filtered repeats, CIRCULAR (repeats from the loop's end land on its head). Returns wet only. */
export function pingPong (L, R, sr, { time, fb = 0.3, lp = 3500, hp = 300, repeats = 8 }) {
  const n = L.length; const d = Math.round(time * sr)
  const wl = new Float32Array(n); const wr = new Float32Array(n)
  let src = [Float32Array.from(L, (v, i) => (v + R[i]) * 0.5), null]
  let g = 1
  for (let k = 1; k <= repeats; k++) {
    g *= fb
    const tap = new Float32Array(n)
    for (let i = 0; i < n; i++) tap[i] = src[0][(i - d + n * 8) % n]
    D.biquadCircular({ type: 'lp', f: lp, q: 0.7 }, sr, tap); D.biquadCircular({ type: 'hp', f: hp, q: 0.7 }, sr, tap)
    const dst = k % 2 ? wl : wr
    for (let i = 0; i < n; i++) dst[i] += tap[i] * g / fb * fb // g already includes fb^k
    src = [tap, null]
  }
  return [wl, wr]
}

/** Average power spectrum (Welch, Hann, 8192) of a stereo loop → octave-band levels and harsh-band metrics. */
export function spectrum (L, R, sr) {
  const N = 8192; const hop = 4096
  const win = new Float64Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)
  const pow = new Float64Array(N / 2); let frames = 0
  const re = new Float64Array(N); const im = new Float64Array(N)
  for (let s = 0; s + N <= L.length; s += hop) {
    for (let i = 0; i < N; i++) { re[i] = 0.5 * (L[s + i] + R[s + i]) * win[i]; im[i] = 0 }
    D.fft(re, im)
    for (let k = 0; k < N / 2; k++) pow[k] += re[k] * re[k] + im[k] * im[k]
    frames++
  }
  const band = (f0, f1) => { let e = 0; for (let k = Math.ceil((f0 * N) / sr); k < Math.min(N / 2, (f1 * N) / sr); k++) e += pow[k]; return e / frames }
  const total = band(20, 20000)
  const db = (e) => 10 * Math.log10(e / total + 1e-20)
  const octs = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
  const octave = Object.fromEntries(octs.map((f) => [f, +db(band(f / Math.SQRT2, Math.min(20000, f * Math.SQRT2))).toFixed(1)]))
  return {
    octave,
    above6k: +db(band(6000, 20000)).toFixed(1),
    above10k: +db(band(10000, 20000)).toFixed(1),
    presence2to5k: +db(band(2000, 5000)).toFixed(1),
    // tilt of the top: dB/octave from the 1 kHz band to the 8 kHz band (natural mixes ≈ -4 … -6; > -3 sounds bright/harsh)
    topTilt: +((db(band(8000 / Math.SQRT2, 8000 * Math.SQRT2)) - db(band(1000 / Math.SQRT2, 1000 * Math.SQRT2))) / 3).toFixed(2)
  }
}
