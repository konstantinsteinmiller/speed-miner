import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { ENGINE_LATE, FIXED_DT, TANK_LATE, UPGRADES, planetFor, upgradeCost } from '@/game/miner/config'
// @ts-expect-error plain JS engine modules
import { Run } from '@/game/miner/run'
// @ts-expect-error plain JS engine modules
import { World } from '@/game/miner/world'
// @ts-expect-error plain JS engine modules
import { newState, stats } from '@/game/miner/state'

const engine = UPGRADES.find((u: { id: string }) => u.id === 'engine')
const tank = UPGRADES.find((u: { id: string }) => u.id === 'tank')

describe('engine upgrade', () => {
  it('keeps the onboarding levels on the log curve', () => {
    expect(engine.value(0)).toBeCloseTo(3.8, 6)
    expect(engine.value(ENGINE_LATE.from)).toBeCloseTo(3.8 + 2.4 * Math.log(1 + ENGINE_LATE.from / 3), 6)
  })

  it('never sinks below a 2 % gain a level, and compounds from the seam to the cap', () => {
    for (let L = 0; L < engine.max; L++) {
      const gain = engine.value(L + 1) / engine.value(L) - 1
      expect(gain, `level ${L} -> ${L + 1}`).toBeGreaterThanOrEqual(L < ENGINE_LATE.from ? 0.02 : ENGINE_LATE.growth - 1e-9)
    }
  })

  it('shows a visible step in the shop at level 21 (was 8.8 -> 8.9 m/s for 150K)', () => {
    expect(upgradeCost(engine, 21)).toBeGreaterThan(100_000)
    expect(engine.value(22) - engine.value(21)).toBeGreaterThan(0.3)
  })

  it('adds a little bore power past the onboarding levels, none before them', () => {
    const s = newState()
    const p0 = stats(s).power
    s.levels.engine = ENGINE_LATE.from
    expect(stats(s).power).toBeCloseTo(p0, 6)
    s.levels.engine = 21
    expect(stats(s).power / p0).toBeCloseTo(1 + ENGINE_LATE.bore * (21 - ENGINE_LATE.from), 6)
  })

  it('digs every row it passes at a stacked-boost top speed (no tunnelling through a tile a step)', () => {
    const world = new World(4242, [], planetFor(0))
    const st = { ...stats(newState()), speed: 120, power: 1e9, fuelMax: 1e6, cargoMax: 1e6 }
    const run = new Run(world, st, {})
    for (let k = 0; k < 60 && !run.ended; k++) run.step(FIXED_DT, { axis: 0 })
    const col = Math.floor(run.x), bottom = Math.floor(run.y)
    expect(bottom).toBeGreaterThan(60)
    const left = []
    for (let r = 1; r < bottom; r++) if (world.solid(col, r)) left.push(r)
    expect(left).toEqual([])
  })
})

describe('fuel tank upgrade', () => {
  it('keeps the onboarding levels on the log curve', () => {
    expect(tank.value(0)).toBeCloseTo(36, 6)
    expect(tank.value(TANK_LATE.from)).toBeCloseTo(36 + 34 * Math.log(1 + TANK_LATE.from / 3), 6)
  })

  it('compounds from the seam to the cap, so it still pays late', () => {
    for (let L = TANK_LATE.from; L < tank.max; L++) expect(tank.value(L + 1) / tank.value(L) - 1).toBeCloseTo(TANK_LATE.growth, 9)
    expect(tank.value(30)).toBeGreaterThan(36 + 34 * Math.log(1 + 30 / 3) + 15)
  })
})
