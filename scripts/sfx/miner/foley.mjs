// Synthesised foley: rock, metal, air, steam, engine and voices, built from filtered noise and resonators (no bare
// beeps). Every generator returns a mono Float32Array at SR; deterministic for a seed.
import { biquad, runBiquad, rng } from '../../music/miner/lib/dsp.mjs'
import { SR } from '../../music/miner/lib/paths.mjs'

const N = (s) => Math.max(1, Math.round(s * SR))
const filt = (x, type, f, q = 0.8) => { runBiquad(biquad(type, SR, Math.min(SR * 0.45, Math.max(20, f)), q), x); return x }
const noise = (n, r) => Float32Array.from({ length: n }, () => r() * 2 - 1)
const add = (to, x, at = 0, g = 1) => { for (let i = 0; i < x.length && i + at < to.length; i++) to[i + at] += x[i] * g }
const env = (x, attack = 0.002, curve = 3) => {
  const a = N(attack)
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / a) * Math.pow(1 - i / x.length, curve)
  return x
}
/** A noise sweep through a band-pass whose centre moves from f0 to f1 (filtered in short blocks). */
const sweep = (n, r, f0, f1, q = 1.2) => {
  const x = noise(n, r), out = new Float32Array(n), block = 256
  for (let s = 0; s < n; s += block / 2) {
    const k = s / n, part = x.slice(s, s + block)
    filt(part, 'bp', f0 * Math.pow(f1 / f0, k), q)
    for (let i = 0; i < part.length; i++) out[s + i] += part[i] * Math.sin((Math.PI * (i + 0.5)) / part.length) ** 2
  }
  return out
}
/** Struck object: decaying inharmonic partials. */
const modal = (dur, base, ratios, r, decay = 1) => {
  const n = N(dur), x = new Float32Array(n)
  ratios.forEach((m, k) => {
    const f = base * m * (1 + (r() - 0.5) * 0.01), tau = (dur * 0.28 * decay) / (1 + k * 0.7), ph = r() * 6.28
    for (let i = 0; i < n; i++) x[i] += Math.sin((2 * Math.PI * f * i) / SR + ph) * Math.exp(-i / SR / tau) / (1 + k * 0.8)
  })
  return x
}
const drop = (dur, from, to) => {
  const n = N(dur), x = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) { ph += (2 * Math.PI * from * Math.pow(to / from, i / n)) / SR; x[i] = Math.sin(ph) }
  return env(x, 0.003, 2.2)
}
const VOWEL = { a: [750, 1200, 2600], e: [480, 1900, 2600], o: [500, 880, 2500], u: [340, 800, 2300] }

export const FOLEY = {
  thump: (d, o, r) => { const x = drop(d, o.from, o.to); add(x, env(filt(noise(N(0.02), r), 'lp', 1200), 0.001, 2), 0, 0.4); return x },
  crumble: (d, o, r) => {
    const n = N(d), x = new Float32Array(n)
    // a shower of little stone grains, densest at the start
    for (let g = 0; g < o.grains; g++) {
      const at = Math.floor(Math.pow(r(), 2) * (n * 0.85)), len = N(0.004 + r() * 0.022)
      const grain = env(filt(noise(len, r), 'bp', o.tone * (0.5 + r() * 1.6), 1.5 + r() * 3), 0.0005, 2.5)
      add(x, grain, at, (0.5 + r()) * (1 - at / n))
    }
    add(x, env(filt(noise(n, r), 'lp', o.tone * 0.8), 0.002, 4), 0, 0.5)
    if (o.crack) add(x, env(filt(noise(N(0.03), r), 'hp', 1800), 0.0003, 3), 0, 1.3)
    return x
  },
  clank: (d, o, r) => modal(d, o.base, [1, 2.76, 5.4, 8.9], r, 0.9),
  coin: (d, o, r) => { const x = modal(d, o.base, [1, 1.52, 2.31, 3.4, 4.7], r, 1.1); add(x, env(filt(noise(N(0.006), r), 'hp', 5000), 0.0002, 2), 0, 0.6); return x },
  pop: (d, o) => { const x = drop(d, o.from, o.to); for (let i = 0; i < x.length; i++) x[i] += 0.25 * x[i] * x[i] * x[i]; return x },
  air: (d, o, r) => {
    const n = N(d)
    const x = sweep(n, r, o.rise ? o.tone * 0.35 : o.tone, o.rise ? o.tone * 2.4 : o.tone * 0.55, 0.9)
    add(x, filt(noise(n, r), 'hp', 5200), 0, 0.12)
    return env(x, o.rise ? d * 0.45 : 0.012, o.rise ? 1.2 : 2)
  },
  steam: (d, o, r) => {
    const n = N(d), x = env(filt(filt(noise(n, r), 'hp', o.tone * 0.5), 'lp', o.tone * 1.5), 0.008, 1.8)
    for (let k = 0; k < (o.crackle || 0); k++) add(x, env(filt(noise(N(0.004), r), 'bp', 2500 + r() * 4000, 3), 0.0003, 2), Math.floor(r() * n * 0.8), 1.4)
    if (o.bubble) for (let k = 0; k < 7; k++) add(x, drop(0.05, 180 + r() * 200, 420 + r() * 300), Math.floor(r() * n * 0.7), 0.5)
    return x
  },
  glug: (d, o, r) => {
    const x = new Float32Array(N(d))
    for (let k = 0; k < 4; k++) add(x, drop(d * 0.24, 160 + k * 60, 420 + k * 110), Math.floor((k / 4) * x.length * 0.9), 0.9)
    add(x, env(filt(noise(x.length, r), 'bp', 900, 1.5), 0.03, 1), 0, 0.18)
    return x
  },
  boom: (d, o, r) => {
    const n = N(d), x = drop(d, o.from, o.to)
    add(x, env(sweep(n, r, o.air, 120, 0.6), 0.002, 3), 0, 1.6)
    add(x, env(filt(noise(n, r), 'lp', 140), 0.004, 2), 0, 1.8)
    for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * 1.5)
    return x
  },
  rev: (d, o, r) => {
    const n = N(d), x = new Float32Array(n)
    let ph = 0
    for (let i = 0; i < n; i++) {
      const k = i / n
      const f = k < 0.5 ? o.from * Math.pow(o.to / o.from, k * 2) : o.to * Math.pow(o.end / o.to, (k - 0.5) * 2)
      ph += f / SR
      // a band-limited-ish engine pulse with a little cylinder irregularity
      let v = 0
      for (let h = 1; h <= 9; h++) v += Math.sin(2 * Math.PI * ph * h + h * h) / h
      x[i] = v * (0.75 + 0.25 * Math.sin(2 * Math.PI * ph * 0.5))
    }
    filt(x, 'lp', 900, 1.4)
    add(x, env(filt(noise(n, r), 'bp', 700, 1), 0.02, 1), 0, 0.5)
    return env(x, 0.04, 0.9)
  },
  winch: (d, o, r) => {
    const n = N(d), x = new Float32Array(n)
    let t = 0
    for (let k = 0; k < o.clicks && t < d; k++) {
      const tone = o.from * Math.pow(o.to / o.from, k / o.clicks)
      add(x, o.wood ? modal(0.08, tone * 0.6, [1, 2.4], r, 0.8) : modal(0.07, tone, [1, 2.76, 4.1], r, 0.7), N(t) - 1, 0.8)
      add(x, env(filt(noise(N(0.008), r), 'hp', 3000), 0.0003, 2), N(t) - 1, 0.5)
      t += (d / o.clicks) * (1.35 - (0.7 * k) / o.clicks)
    }
    return x
  },
  voice: (d, o, r) => {
    // a small throat: a buzzing source through three vowel formants, with a wobble of fright
    const n = N(d), src = new Float32Array(n)
    let ph = 0
    for (let i = 0; i < n; i++) {
      const k = i / n
      const f = o.from * Math.pow(o.to / o.from, k) * (1 + 0.045 * Math.sin((2 * Math.PI * 13 * i) / SR))
      ph += f / SR
      let v = 0
      for (let h = 1; h <= 18; h++) v += Math.sin(2 * Math.PI * ph * h) / Math.pow(h, 1.1)
      src[i] = v + (r() - 0.5) * 0.15
    }
    const x = new Float32Array(n)
    VOWEL[o.vowel].forEach((f, k) => add(x, filt(src.slice(), 'bp', f * 1.12, 7), 0, [1, 0.6, 0.25][k]))
    return env(x, 0.025, 1.1)
  },
  drill: (d, o, r) => {
    // a loop: everything periodic over d, and the noise cross-faded onto its own start
    const n = N(d), tail = N(0.25), raw = filt(noise(n + tail, r), 'bp', o.grit, 1.1)
    const hz = (f) => Math.round(f * d) / d // whole cycles per loop
    const x = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const w = i < tail ? i / tail : 1
      const grit = i < tail ? raw[i] * Math.sqrt(w) + raw[n + i] * Math.sqrt(1 - w) : raw[i]
      const t = i / SR
      const rattle = 0.62 + 0.38 * Math.max(0, Math.sin(2 * Math.PI * hz(o.rattle) * t)) ** 0.5
      let motor = 0
      for (let h = 1; h <= 7; h++) motor += Math.sin(2 * Math.PI * hz(o.motor) * h * t + h * 1.7) / h
      x[i] = grit * rattle * 1.5 + motor * 0.16 * (0.85 + 0.15 * Math.sin(2 * Math.PI * hz(7) * t))
      if (o.whine) x[i] += o.whine * 0.12 * Math.sin(2 * Math.PI * hz(o.motor * 11) * t + 2 * Math.sin(2 * Math.PI * hz(5) * t))
      if (o.wood) x[i] += o.wood * 0.2 * Math.sin(2 * Math.PI * hz(o.motor * 3) * t) * rattle * rattle
    }
    return x
  }
}

export const foley = (kind, d, o, seed) => FOLEY[kind](d, o, rng(seed))
