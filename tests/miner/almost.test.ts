import { describe, expect, it } from 'vitest'
import { REFILL, isTeaseRun, jackpotValue, teaseDistance } from '@/game/miner/almost.js'

describe('the "so close" treasure', () => {
  it('comes on the first dive and every third one after it', () => {
    expect([1, 2, 3, 4, 5, 6, 7].filter(isTeaseRun)).toEqual([1, 4, 7])
    expect(isTeaseRun(0)).toBe(false)
  })
  it('lies beyond the fuel and within the refill', () => {
    const at = { fuel: 2, fuelMax: 22, rate: 2.5, visible: 8 }
    const d = teaseDistance(at)!
    expect(d).toBeGreaterThan(at.fuel * at.rate)
    expect(d).toBeLessThan(at.fuel * at.rate + REFILL * at.fuelMax * at.rate)
    expect(d).toBeGreaterThan(at.visible) // below the bottom edge
    expect(d).toBeLessThanOrEqual(at.visible + 2.5)
  })
  it('waits while the spot would still be far out of sight', () => {
    expect(teaseDistance({ fuel: 9, fuelMax: 22, rate: 3, visible: 8 })).toBeNull()
  })
  it('pays more than a good run', () => {
    expect(jackpotValue(1000, 1)).toBe(1500)
    expect(jackpotValue(0, 2)).toBe(240)
  })
})
