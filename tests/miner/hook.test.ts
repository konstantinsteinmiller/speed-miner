import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { ORES, T, UPGRADES, ZONES, planetFor, upgradeCost } from '@/game/miner/config.js'
// @ts-expect-error plain JS engine modules
import { World } from '@/game/miner/world.js'
// @ts-expect-error plain JS sim module
import { playSeed, quantile } from '../../scripts/sim/bot.mjs'

describe('the world pays what the zones promise', () => {
  it('lays every ore of a zone, not just coal and the pockets', () => {
    // a loop variable once shadowed the tile slot, so noise ores were all stored as coal: no gold or amethyst anywhere
    const w = new World(5, [], planetFor(0))
    const seen = new Set<string>()
    for (let y = 280; y < 420; y++) for (let x = 0; x < 31; x++) if (w.type(x, y) === T.ORE) seen.add(ORES[w.ore(x, y)].id)
    const crystal = ZONES.find((z: { id: string }) => z.id === 'crystal')
    for (const [id] of crystal.ores) expect(seen.has(id), id).toBe(true)
  })
})

// The hook of a Poki session: a bot that steers like a casual player earns the magnet head in 3-4 minutes and the laser
// head in 6-8, counting 14 s of winch, card and shop between dives. Tune with `node --import ./scripts/sim/boot.mjs scripts/sim/economy.mjs`.
describe('early hook pacing', () => {
  const players = Array.from({ length: 12 }, (_, i) => playSeed(i + 1))
  const median = (k: 'magnet' | 'laser') => quantile(players.map((p: Record<string, number>) => p[k]), 0.5) / 60
  it('earns the magnet head within 3-4 minutes', () => {
    expect(median('magnet')).toBeGreaterThanOrEqual(3)
    expect(median('magnet')).toBeLessThanOrEqual(4.2)
  })
  it('earns the laser head within 6-8 minutes', () => {
    expect(median('laser')).toBeGreaterThanOrEqual(6)
    expect(median('laser')).toBeLessThanOrEqual(8)
  })
  it('opens the blaster at about 12 minutes and the Moon at about 14-15 (10-14 and 12.5-18 allowed for bot noise)', () => {
    const late = Array.from({ length: 30 }, (_, i) => playSeed(i + 1, { until: 500 }))
    const at = (k: 'd450' | 'd500') => quantile(late.map((p: Record<string, number>) => p[k]), 0.5) / 60
    expect(at('d450')).toBeGreaterThanOrEqual(10)
    expect(at('d450')).toBeLessThanOrEqual(14)
    expect(at('d500')).toBeGreaterThanOrEqual(12.5)
    expect(at('d500')).toBeLessThanOrEqual(18)
  }, 120_000)
  it('keeps the next record mark close: from 250 m on each 50 m takes a median of 3.5 minutes at most, 5.5 for the slower quarter', () => {
    const late = Array.from({ length: 30 }, (_, i) => playSeed(i + 1, { until: 500 }))
    const marks = ['d250', 'd300', 'd350', 'd400', 'd450', 'd500']
    for (let i = 1; i < marks.length; i++) {
      const gaps = late.map((p: Record<string, number>) => (p[marks[i]] - p[marks[i - 1]]) / 60)
      expect(quantile(gaps, 0.5), `${marks[i - 1]} to ${marks[i]} median`).toBeLessThanOrEqual(3.5)
      expect(quantile(gaps, 0.75), `${marks[i - 1]} to ${marks[i]} p75`).toBeLessThanOrEqual(5.5)
    }
  }, 120_000)
  it('rewards steering: attentive play reaches 300 m clearly before play that never steers', () => {
    const steer = Array.from({ length: 24 }, (_, i) => playSeed(i + 1, { until: 300 }))
    const idle = Array.from({ length: 24 }, (_, i) => playSeed(i + 1, { until: 300, skill: 0 }))
    const med = (xs: Record<string, number>[]) => quantile(xs.map((p) => p.d300), 0.5)
    expect(med(idle) / med(steer)).toBeGreaterThanOrEqual(1.3)
  }, 120_000)
  it('keeps dead dives rare: under 4 % of the first twelve minutes pay less than 40 % of the cheapest open upgrade', () => {
    let total = 0, dead = 0
    for (let i = 1; i <= 24; i++) {
      const r = playSeed(i, { until: 500 })
      let L = [0, 0, 0, 0]
      for (const d of r.dives) {
        if (d.t > 12 * 60) break
        const cheapest = Math.min(...['drill', 'engine', 'tank', 'cargo'].map((id, k) => upgradeCost(UPGRADES.find((u: { id: string }) => u.id === id), L[k])))
        total++
        if (d.total < 0.4 * cheapest) dead++
        L = d.L.split('/').map(Number).slice(0, 4)
      }
    }
    expect(dead / total).toBeLessThan(0.04)
  }, 120_000)
  it('puts the laser after the magnet for everyone', () => {
    for (const p of players) expect(p.laser).toBeGreaterThan(p.magnet)
  })
})
