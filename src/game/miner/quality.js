// The automatic quality tier: a weak phone drops down the ladder on its own, before the player gives up on a slideshow.
//   0 full look (untouched)
//   1 no particles (no drilling debris at all) / clouds / twinkles / glows / vignette / coin explosion / rope / pumpjack, light layer at quarter size, medium image resampling
//   2 as 1, plus low image resampling (last resort). The canvas is never drawn below the display's own pixel ratio, on any tier
//     (render-sharpness-guard): a 1.5 cap here made a 3x phone read soft, so the ladder only trims effects.
// Verdict from the MEDIAN frame time of a short window (a texture upload or a page build is one long frame, not a slow device):
// below LOW_FPS for two windows in a row, or far below it for one, steps the tier down by one and restarts the warm-up.
// (Medium phones, see isMediumDevice, get the particle cut from the start.) The tier is remembered, so the next start of a weak phone does not spend its first seconds as a slideshow.

export const LOW_FPS = 25
export const MAX_TIER = 2
const KEY = 'sm_quality_tier'

/** Shared with the DOM side (coin explosion): plain object, no reactivity in the hot path. */
export const quality = { tier: 0, noFx: false }

/**
 * A phone that is not a flagship: touch screen and six cores or fewer, or 4 GB or less. It never gets the sparks, stars, smoke or coin
 * explosion and keeps a quarter of the drilling debris, whatever the watchdog says: that is where a mid-range phone loses the most for the least.
 */
export function isMediumDevice() {
  try {
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4
    return coarse && (cores <= 6 || mem <= 4)
  } catch { return false }
}

export const WATCH = { warmMs: 1500, windowMs: 1500, minFrames: 3, maxFrameMs: 3000 }

export class FpsWatch {
  constructor(cfg = WATCH) {
    this.cfg = cfg
    this.buf = new Float32Array(512)
    this.lastMedian = 0
    this.reset()
  }

  reset() { this.n = 0; this.sum = 0; this.warm = 0; this.slow = 0 }

  /** Feed one frame's wall time (ms). True when the tier should drop. Allocation-free. */
  feed(dtMs) {
    if (!(dtMs > 0)) return false
    if (dtMs > this.cfg.maxFrameMs) { this.n = 0; this.sum = 0; return false } // a tab switch, not a frame
    if (this.warm < this.cfg.warmMs) { this.warm += dtMs; return false }
    if (this.n < this.buf.length) this.buf[this.n++] = dtMs
    this.sum += dtMs
    if (this.sum < this.cfg.windowMs || this.n < this.cfg.minFrames) return false
    const med = this.median()
    this.lastMedian = med
    this.n = 0; this.sum = 0
    const budget = 1000 / LOW_FPS
    if (med > budget * 2) return true
    this.slow = med > budget ? this.slow + 1 : 0
    return this.slow >= 2
  }

  median() {
    const b = this.buf, n = this.n
    for (let i = 1; i < n; i++) { const v = b[i]; let j = i - 1; while (j >= 0 && b[j] > v) { b[j + 1] = b[j]; j-- } b[j + 1] = v }
    return n % 2 ? b[(n - 1) >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2
  }
}

/** `?tier=N` forces a tier (measuring), else the remembered one, else 0. */
export function initialTier() {
  try {
    const q = new URLSearchParams(location.search).get('tier')
    if (q !== null && q !== '') return { tier: Math.max(0, Math.min(MAX_TIER, Number(q) | 0)), locked: true }
    const v = Number(localStorage.getItem(KEY))
    if (v >= 0 && v <= MAX_TIER) return { tier: v | 0, locked: false }
  } catch { /* storage can be blocked */ }
  return { tier: 0, locked: false }
}

export function rememberTier(t) {
  try { localStorage.setItem(KEY, String(t)) } catch { /* ignore */ }
}
