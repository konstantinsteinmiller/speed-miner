import { describe, expect, it } from 'vitest'
import { FpsWatch, WATCH } from '@/game/miner/quality.js'

/** Feeds `ms`-long frames for `seconds` of wall time; returns the wall time (s) at which the watch asked for a drop, or -1. */
const run = (ms: number, seconds: number, w = new FpsWatch(), hitch?: (i: number) => number) => {
  let t = 0
  for (let i = 0; t < seconds * 1000; i++) {
    const f = hitch ? hitch(i) || ms : ms
    t += f
    if (w.feed(f)) return t / 1000
  }
  return -1
}

describe('weak-device watchdog', () => {
  it('keeps 60, 30 and 26 fps on the full tier', () => {
    for (const ms of [16.7, 33.3, 38.5]) expect(run(ms, 30)).toBe(-1)
  })
  it('drops a 20 fps device after the warm-up and two windows', () => {
    const t = run(50, 30)
    expect(t).toBeGreaterThan(WATCH.warmMs / 1000)
    expect(t).toBeLessThan(6)
  })
  it('drops a 3 fps device in under 6 s', () => {
    expect(run(330, 30)).toBeLessThan(6)
  })
  it('ignores a 400 ms hitch every second at 60 fps and a 60 s tab switch', () => {
    expect(run(16.7, 30, new FpsWatch(), (i) => (i % 60 === 59 ? 400 : 0))).toBe(-1)
    expect(run(16.7, 30, new FpsWatch(), (i) => (i === 200 ? 60000 : 0))).toBe(-1)
  })
  it('restarts its warm-up on reset', () => {
    const w = new FpsWatch()
    expect(run(50, 30, w)).toBeGreaterThan(0)
    w.reset()
    expect(run(50, 1, w)).toBe(-1) // still inside the warm-up
  })
})

// render-sharpness-guard: the weak-device ladder trims effects, never resolution. Tier 2 used to cap the canvas at a
// 1.5 pixel ratio, which drew a 3x phone at half its density and read soft.
describe('the canvas pixel ratio', () => {
  it('follows the display on every quality tier', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/game/miner/game.js', 'utf8')
    const body = src.slice(src.indexOf('  resize() {'), src.indexOf('\n  }', src.indexOf('  resize() {')))
    expect(body).toMatch(/Math\.min\(3, window\.devicePixelRatio \|\| 1\)/)
    expect(body.replace(/\/\/.*/g, '')).not.toMatch(/tier/)
  })
})
