import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine module
import { labelCenterX, RAIL_SHARE } from '@/game/miner/labels.js'

// a phone held upright, 390 css px wide at 3x: the Surface / Last Dash buttons stand on the right edge
const W = 390 * 3, H = 844 * 3

describe('badges beside the rig stay off the right-hand buttons', () => {
  it('keeps a pinned badge clear of the right rail on an upright screen', () => {
    const w = 80 * 3
    const x = labelCenterX(W * 0.95, w, W, H, true)
    expect(x + w / 2).toBeLessThanOrEqual(W * (1 - RAIL_SHARE))
  })
  it('lets a pinned badge sit where it is when it is already clear', () => {
    expect(labelCenterX(W * 0.5, 240, W, H, true)).toBe(W * 0.5)
  })
  it('leaves free floating labels and landscape screens alone, only keeping them on screen', () => {
    const w = 240
    expect(labelCenterX(W * 2, w, W, H, false)).toBe(W - w / 2 - 4)
    expect(labelCenterX(1200, w, 2532, 1170, true)).toBe(1200)
  })
})
