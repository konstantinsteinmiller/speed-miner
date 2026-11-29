import { describe, expect, it } from 'vitest'
import { T } from '@/game/miner/config.js'
import { townBox } from '@/game/miner/dwarf.js'
import { newState, sanitize } from '@/game/miner/state.js'
import { World } from '@/game/miner/world.js'

describe('the scripted dwarf find', () => {
  it('lays the town under the drill without refilling a tunnel dug above it', () => {
    const world = new World(3)
    world.clear(15, 4)
    world.clear(15, 5)
    expect(world.plantTown(townBox(3, 20))).toBe(true)
    expect([world.type(15, 4), world.type(15, 5)]).toEqual([T.EMPTY, T.EMPTY])
    expect(world.type(5, 20)).toBe(T.EMPTY) // the cavern's air
    expect(world.type(6, 27)).toBe(T.TOWN)  // a house on the floor
    expect(world.type(6, 28)).toBe(T.SOLID) // the floor
    expect(world.hp(6, 27)).toBeGreaterThan(0)
  })
  it('is for new players only', () => {
    expect(newState().townIntro).toBe(false)
    const old = { ...newState(), runs: 12 } as Record<string, unknown>
    delete old.townIntro
    expect(sanitize(old).townIntro).toBe(true)
    expect(sanitize({ ...newState(), runs: 12 }).townIntro).toBe(false) // still waiting for it
  })
})
