import { describe, expect, it } from 'vitest'
import { UPGRADES, upgradeCost } from '@/game/miner/config.js'
import { AD_UP_COOLDOWN_MS, adUpCooldownLeft, adUpgrade, adUpgradeOpen, canAdUpgrade, newState, sanitize } from '@/game/miner/state.js'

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
    s.adUpAt -= AD_UP_COOLDOWN_MS // ...and the cooldown has run out meanwhile
    expect(adUpgrade(s, UPGRADES[1].id)).toBe(true)
  })

  it('offers no upgrade video within 20 s of the last one, however short the dive in between', () => {
    const s = afterDives(1)
    const t0 = Date.now()
    expect(adUpgrade(s, id)).toBe(true)
    s.runs++ // a quick dive: this dive's video would be open again
    expect(adUpgradeOpen(s, t0 + AD_UP_COOLDOWN_MS - 1000)).toBe(false)
    expect(adUpCooldownLeft(s, t0 + 5000)).toBeGreaterThan(AD_UP_COOLDOWN_MS - 6000)
    expect(adUpgradeOpen(s, s.adUpAt + AD_UP_COOLDOWN_MS)).toBe(true)
    expect(AD_UP_COOLDOWN_MS).toBe(20_000)
  })

  it('keeps the cooldown through a save, and never trusts a stamp from the future', () => {
    const s = afterDives(2)
    adUpgrade(s, id)
    s.runs++
    const back = sanitize(JSON.parse(JSON.stringify(s)))
    expect(adUpgradeOpen(back)).toBe(false)
    const future = sanitize({ ...JSON.parse(JSON.stringify(s)), adUpAt: Date.now() + 10 * 60_000 })
    expect(future.adUpAt).toBeLessThanOrEqual(Date.now())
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
