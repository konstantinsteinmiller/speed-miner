import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { GAS, ORES, ORE_INDEX, POCKETS, SPAWN_X, T } from '@/game/miner/config'
// @ts-expect-error plain JS engine modules
import { World, pocketOre } from '@/game/miner/world'
// @ts-expect-error plain JS engine modules
import { Run } from '@/game/miner/run'

const COAL = ORES[ORE_INDEX.coal].value

describe('rich pockets', () => {
  it('never lies in the straight-down column or beside it', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (let y = 0; y < 180; y++)
        for (let x = SPAWN_X - 2; x <= SPAWN_X + 2; x++) expect(pocketOre(x, y, 0, seed)).toBe(-1)
  })

  it('has one next to the shaft in nearly every band', () => {
    let bands = 0, found = 0
    for (let seed = 1; seed <= 40; seed++)
      for (let b = 1; b < 8; b++) {
        bands++
        let hit = false
        for (let y = b * POCKETS.band; y < (b + 1) * POCKETS.band; y++)
          for (let x = SPAWN_X - 7; x <= SPAWN_X + 7; x++) if (pocketOre(x, y, 0, seed) >= 0) hit = true
        if (hit) found++
      }
    expect(found / bands).toBeGreaterThan(0.95)
  })

  it('pays a tile 5 to 10 times coal on average', () => {
    for (const [common, rich, share] of POCKETS.mix) {
      const v = ORES[ORE_INDEX[common]].value * (1 - share) + ORES[ORE_INDEX[rich]].value * share
      expect(v / COAL).toBeGreaterThanOrEqual(5)
      expect(v / COAL).toBeLessThanOrEqual(10)
    }
  })

  it('is part of the world itself: the same tile whenever it is first looked at', () => {
    const a = new World(77), b = new World(77)
    for (let y = 40; y >= 12; y--) b.type(SPAWN_X + 4, y)
    for (let y = 12; y <= 40; y++)
      for (let x = SPAWN_X - 6; x <= SPAWN_X + 6; x++) expect(b.type(x, y)).toBe(a.type(x, y))
  })
})

describe('gas', () => {
  const blow = (kind: 'gas' | 'blast') => {
    const world = new World(5)
    const run = new Run(world, { power: 10, speed: 3, fuelMax: 40, cargoMax: 24, valueMult: 1 })
    for (let y = 20; y < 25; y++) for (let x = 10; x < 15; x++) {
      world.setTile(x, y, T.SOLID)
    }
    world.setTile(13, 22, T.ORE)
    if (kind === 'gas') { world.setTile(12, 22, T.GAS); run.breakTile(12, 22) }
    else run.explode(12, 22, 2.3, 'blast')
    return run
  }

  it('burns a share of the tank and the ore its blast reaches', () => {
    const run = blow('gas')
    expect(run.fuel).toBeCloseTo(40 - Math.max(GAS.minSeconds, 40 * GAS.fuelShare))
    expect(run.cargo).toHaveLength(0)
  })

  it('leaves the blast head its ore', () => {
    expect(blow('blast').cargo.length).toBeGreaterThan(0)
  })
})
