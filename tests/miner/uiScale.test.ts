import { describe, expect, it } from 'vitest'
import { UI_MIN, uiScaleFor } from '@/use/useUiScale'

describe('the windows on a short screen', () => {
  it('shrinks them on a phone on its side, never below the readable floor', () => {
    expect(uiScaleFor(764, 385)).toBeCloseTo(0.77, 3)
    expect(uiScaleFor(568, 300)).toBe(UI_MIN)
  })
  it('keeps the windows readable on a 764 × 385 Chromebook: a 0.95rem caption stays at 11.5 px or more', () => {
    expect(0.95 * 16 * uiScaleFor(764, 385)).toBeGreaterThanOrEqual(11.5)
  })
  it('has no step where the short-screen scale hands over to the full size', () => {
    expect(uiScaleFor(900, 500)).toBe(1)
  })
  it('leaves them alone where the root size already follows the window', () => {
    expect([uiScaleFor(1280, 736), uiScaleFor(390, 844), uiScaleFor(900, 520)]).toEqual([1, 1, 1])
  })
})
