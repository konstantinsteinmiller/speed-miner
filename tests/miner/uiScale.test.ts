import { describe, expect, it } from 'vitest'
import { UI_MIN, uiScaleFor } from '@/use/useUiScale'

describe('the windows on a short screen', () => {
  it('shrinks them on a phone on its side, never below the readable floor', () => {
    expect(uiScaleFor(764, 385)).toBeCloseTo(0.621, 3)
    expect(uiScaleFor(568, 320)).toBe(UI_MIN)
  })
  it('leaves them alone where the root size already follows the window', () => {
    expect([uiScaleFor(1280, 736), uiScaleFor(390, 844), uiScaleFor(900, 520)]).toEqual([1, 1, 1])
  })
})
