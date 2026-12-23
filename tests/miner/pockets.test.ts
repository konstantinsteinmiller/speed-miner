import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { BOULDER_DRAIN, FIXED_DT, FUEL_CAN, GAS, ORES, ORE_INDEX, POCKETS, SPAWN_X, T } from '@/game/miner/config'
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

describe('fuel tuning', () => {
  it('a gas pocket costs 65 % less than the old 20 % of the tank / 4 s floor', () => {
    expect(GAS.fuelShare).toBeCloseTo(0.2 * 0.35, 10)
    expect(GAS.minSeconds).toBeCloseTo(4 * 0.35, 10)
  })

  it('a fuel can refills 20 % less than the old 15 % of the tank', () => {
    expect(FUEL_CAN).toBeCloseTo(0.15 * 0.8, 10)
  })

  // a column of one kind under the spawn, drilled straight down for a second: the fuel it burns
  const burn = (kind: number) => {
    const world = new World(5)
    for (let y = 0; y < 80; y++) for (let x = SPAWN_X - 2; x <= SPAWN_X + 2; x++) world.setTile(x, y, kind)
    const run = new Run(world, { power: 25, speed: 3, fuelMax: 100, cargoMax: 24, valueMult: 1 })
    for (let k = 0; k < 30; k++) run.step(FIXED_DT, { axis: 0 }) // through the surface, onto the drain
    const f0 = run.fuel
    for (let k = 0; k < 60; k++) run.step(FIXED_DT, { axis: 0 })
    return f0 - run.fuel
  }

  it(`burns fuel ${Math.round((BOULDER_DRAIN - 1) * 100)} % faster while boring into boulders`, () => {
    // soft enough that the hard-rock load stays out of it: only the boulder drain differs
    const ratio = burn(T.HARD) / burn(T.SOLID)
    // the drain eases in (8/s) and the rig spends moments between tiles, so the full factor is never quite reached
    expect(ratio).toBeGreaterThan(1 + (BOULDER_DRAIN - 1) * 0.6)
    expect(ratio).toBeLessThanOrEqual(BOULDER_DRAIN + 1e-9)
  })
})
