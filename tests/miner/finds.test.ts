import { describe, expect, it } from 'vitest'
import { T, SPAWN_X } from '@/game/miner/config.js'
import { World } from '@/game/miner/world.js'
import { TOWN, townTile } from '@/game/miner/dwarf.js'
import { PLANETS } from '@/game/miner/config.js'

describe('hidden finds', () => {
  it('builds the dwarf town off to the side, on Earth only', () => {
    expect(TOWN.x0).toBeGreaterThan(SPAWN_X + 10)
    const earth = new World(7, [], PLANETS[0])
    earth.addTown()
    const floor = TOWN.y1 - 1
    expect(earth.type(TOWN.x0 + 2, TOWN.y0)).toBe(T.EMPTY)
    expect(earth.type(TOWN.x0 + 3, floor - 1)).toBe(T.TOWN)
    expect(earth.type(TOWN.x0 + 3, floor)).toBe(T.SOLID)
    expect(new World(7, [], PLANETS[1]).addTown()).toBe(false)
    expect(townTile(SPAWN_X, TOWN.y0)).toBeNull()
  })
  it('puts the town into about one run in ten', () => {
    let n = 0
    for (let seed = 0; seed < 2000; seed++) if (new World(seed, [], PLANETS[0]).town) n++
    expect(n / 2000).toBeGreaterThan(0.07)
    expect(n / 2000).toBeLessThan(0.13)
  })
  it('hides time machines very rarely', () => {
    const w = new World(11, [], PLANETS[0])
    let n = 0, all = 0
    for (let y = 31; y < 400; y++) for (let x = -64; x < 64; x++) { all++; if (w.type(x, y) === T.TIME) n++ }
    expect(n).toBeGreaterThan(0)
    expect(n / all).toBeLessThan(0.0003)
  })
})
