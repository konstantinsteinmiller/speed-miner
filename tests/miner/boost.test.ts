import { describe, expect, it } from 'vitest'
import { FAST_FACTOR, FAST_SECONDS, GIFT_FACTOR, buyFast, buyRush, rushPrice, fastPrice, giftAvailable, sanitizeBoost, speedFactor, startFast, tickFast } from '@/game/miner/boost.js'
import { newState, sanitize } from '@/game/miner/state.js'

describe('speed boosts', () => {
  it('offers the gift once per calendar day', () => {
    const s = newState()
    expect(giftAvailable(s, '2026-11-29')).toBe(true)
    s.boost.giftDay = '2026-11-29'
    expect(giftAvailable(s, '2026-11-29')).toBe(false)
    expect(giftAvailable(s, '2026-11-30')).toBe(true)
  })
  it('prices the fast boost at a sixth of the record run, with a floor', () => {
    const s = newState()
    expect(fastPrice(s)).toBe(13)
    s.avgIncome = 100
    s.bestIncome = 6000
    expect(fastPrice(s)).toBe(1000)
    expect(sanitize({ avgIncome: 900 }).bestIncome).toBe(900)
  })
  it('only sells when the coins are there, and runs for two minutes of use', () => {
    const s = newState()
    s.money = 10
    expect(buyFast(s)).toBe(false)
    s.money = 100
    expect(buyFast(s)).toBe(true)
    expect(s.money).toBe(87)
    expect(speedFactor(s, false)).toBe(FAST_FACTOR)
    expect(tickFast(s, FAST_SECONDS - 1)).toBe(false)
    expect(tickFast(s, 2)).toBe(true)
    expect(speedFactor(s, false)).toBe(1)
  })
  it('stacks the gift and the fast boost multiplicatively, and a paused one does not drain', () => {
    const s = newState()
    startFast(s)
    expect(speedFactor(s, true)).toBeCloseTo(GIFT_FACTOR * FAST_FACTOR, 10)
    expect(speedFactor(s, true)).toBeCloseTo(2.4, 10)
    s.boost.fastOn = false
    expect(speedFactor(s, true)).toBe(GIFT_FACTOR)
    tickFast(s, 500)
    expect(s.boost.fastLeft).toBe(FAST_SECONDS)
  })
  it('sells the last dash for a quarter of the record run', () => {
    const s = newState()
    expect(rushPrice(s)).toBe(13)
    s.bestIncome = 5000
    expect(rushPrice(s)).toBe(1250)
    s.money = 1249
    expect(buyRush(s)).toBe(false)
    s.money = 3000
    expect(buyRush(s)).toBe(true)
    expect(s.money).toBe(1750)
  })
  it('repairs a broken save', () => {
    expect(sanitizeBoost({ fastLeft: 9999, fastOn: true })).toEqual({ giftDay: null, giftArmed: false, fastLeft: FAST_SECONDS * 3, fastOn: true })
    expect(sanitize({ money: 5 }).boost).toEqual({ giftDay: null, giftArmed: false, fastLeft: 0, fastOn: false })
  })
})
