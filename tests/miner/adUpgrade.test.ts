import { describe, expect, it } from 'vitest'
import { UPGRADES, upgradeCost } from '@/game/miner/config.js'
import { adUpgrade, adUpgradeOpen, canAdUpgrade, newState, sanitize } from '@/game/miner/state.js'

// One upgrade per finished dive may be paid with a rewarded video, and only on a row the coins cannot pay for.
describe('video upgrade', () => {
  const id = UPGRADES[0].id
  const afterDives = (n: number) => { const s = newState(); s.runs = n; return s }

  it('is closed before the first dive', () => {
    expect(adUpgradeOpen(newState())).toBe(false)
    expect(canAdUpgrade(newState(), id)).toBe(false)
  })

  it('pays one level for free, once per dive', () => {
    const s = afterDives(1)
    expect(canAdUpgrade(s, id)).toBe(true)
    expect(adUpgrade(s, id)).toBe(true)
    expect(s.levels[id]).toBe(1)
    expect(s.money).toBe(0)
    expect(adUpgrade(s, UPGRADES[1].id)).toBe(false) // spent for this dive, on every row
    s.runs++ // the next dive starts (and finishes)
    expect(adUpgrade(s, UPGRADES[1].id)).toBe(true)
  })

  it('is not offered where the coins already pay, nor on a maxed upgrade', () => {
    const s = afterDives(3)
    s.money = upgradeCost(UPGRADES[0], 0)
    expect(canAdUpgrade(s, id)).toBe(false)
    s.money = 0
    s.levels[id] = UPGRADES[0].max
    expect(canAdUpgrade(s, id)).toBe(false)
  })

  it('survives a save round trip and old saves without the field', () => {
    const s = afterDives(4)
    adUpgrade(s, id)
    expect(adUpgradeOpen(sanitize(JSON.parse(JSON.stringify(s))))).toBe(false)
    const old = JSON.parse(JSON.stringify(afterDives(4)))
    delete old.adUpRun
    expect(adUpgradeOpen(sanitize(old))).toBe(true)
  })
})
