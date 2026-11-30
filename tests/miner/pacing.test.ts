import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { CARGO_START, DEEP_CHESTS, DEEP_CHEST_VALUE, UPGRADES, ZONES } from '@/game/miner/config'
// @ts-expect-error plain JS engine modules
import { milestones, newState, stats } from '@/game/miner/state'

describe('pacing', () => {
  it('a first dive has room for 24 ore, and each level adds 4', () => {
    const cargo = UPGRADES.find((u: { id: string }) => u.id === 'cargo')
    expect(CARGO_START).toBe(24)
    expect(stats(newState()).cargoMax).toBe(24)
    expect(cargo.value(3)).toBe(36)
  })

  it('pays each deep chest once, on top of the round-number bonus', () => {
    const s = newState()
    s.milestone = 350
    const first = milestones(s, 427)
    expect(first.map((m: { depth: number }) => m.depth)).toEqual([375, 400, 425])
    for (const m of first) expect(m.bonus).toBeGreaterThanOrEqual(DEEP_CHEST_VALUE)
    expect(milestones(s, 427)).toEqual([])
    expect(milestones(s, 480).map((m: { depth: number }) => m.depth)).toEqual([450, 475])
    expect(DEEP_CHESTS).toEqual([375, 400, 425, 450, 475])
  })

  it('leaves the shallow bonuses on the 50 m marks', () => {
    expect(milestones(newState(), 130).map((m: { depth: number }) => m.depth)).toEqual([50, 100])
  })

  it('keeps each zone harder than the one above it', () => {
    const hp = ZONES.map((z: { hp: number }) => z.hp)
    for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1])
  })
})
