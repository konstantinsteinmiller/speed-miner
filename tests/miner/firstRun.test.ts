import { describe, expect, it } from 'vitest'
import { FIRST_RUN_FUEL, firstRunFuelMult } from '@/game/miner/state.js'

describe('first-timer fuel relief', () => {
  it('eases the first runs and is exactly 1 afterwards', () => {
    expect(firstRunFuelMult(1)).toBe(2.4)
    expect(firstRunFuelMult(2)).toBe(1.8)
    expect(firstRunFuelMult(3)).toBe(1.4)
    expect(firstRunFuelMult(4)).toBe(1.15)
    expect(firstRunFuelMult(5)).toBe(1)
    expect(firstRunFuelMult(500)).toBe(1)
  })
  it('never makes a later run richer than an earlier one', () => {
    const seq = [...FIRST_RUN_FUEL, 1]
    for (let i = 1; i < seq.length; i++) expect(seq[i]!).toBeLessThanOrEqual(seq[i - 1]!)
  })
})
