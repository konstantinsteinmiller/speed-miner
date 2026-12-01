import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { ORES, T, ZONES, planetFor } from '@/game/miner/config.js'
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
  it('opens the blaster at 12-16 minutes and the Moon at about 18-20 (16-22 allowed for bot noise)', () => {
    const late = Array.from({ length: 30 }, (_, i) => playSeed(i + 1, { until: 500 }))
    const at = (k: 'd450' | 'd500') => quantile(late.map((p: Record<string, number>) => p[k]), 0.5) / 60
    expect(at('d450')).toBeGreaterThanOrEqual(12)
    expect(at('d450')).toBeLessThanOrEqual(16)
    expect(at('d500')).toBeGreaterThanOrEqual(16)
    expect(at('d500')).toBeLessThanOrEqual(22)
  }, 120_000)
  it('puts the laser after the magnet for everyone', () => {
    for (const p of players) expect(p.laser).toBeGreaterThan(p.magnet)
  })
})
