import { describe, expect, it } from 'vitest'
import { assistDue, assistSpot } from '@/game/miner/assist.js'

const base = { runs: 1, fuelMax: 22, laid: 0 }

describe('the helping can', () => {
  it('is laid below the bottom edge, never in view', () => {
    for (const edge of [6.8, 13]) {
      const spot = assistSpot({ x: 8.4, y: 40.2, vx: 0, reach: 40, edge })!
      expect(spot.y).toBeGreaterThan(40.2 + edge)
    }
  })

  it('is not laid where the tank cannot carry the drill', () => {
    expect(assistSpot({ x: 8, y: 40, vx: 0, reach: 5, edge: 13 })).toBeNull()
  })

  it('comes earlier on a tall screen, so it can still be reached', () => {
    const half = { ...base, fuel: 11, reach: 22 }
    expect(assistDue({ ...half, edge: 6.8 })).toBe(false)
    expect(assistDue({ ...half, edge: 13 })).toBe(true)
  })

  it('is for the first dives only, two a dive, and never on a full tank', () => {
    const low = { ...base, fuel: 5, reach: 12, edge: 6.8 }
    expect(assistDue(low)).toBe(true)
    expect(assistDue({ ...low, runs: 4 })).toBe(false)
    expect(assistDue({ ...low, laid: 2 })).toBe(false)
    expect(assistDue({ ...low, fuel: 20, reach: 5 })).toBe(false)
  })
})
