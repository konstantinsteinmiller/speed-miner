import { describe, expect, it } from 'vitest'
import { MACHINES, coreDepth } from '@/game/miner/config.js'
import { newState, sanitize } from '@/game/miner/state.js'

const machine = (id: string) => MACHINES.find((m: { id: string }) => m.id === id) as { price: number; depth: number }

describe('unlock depths and the way to the moon', () => {
  it('opens the drill heads where the owner set them', () => {
    expect(machine('tunnel').price).toBe(10000)
    expect(['magnet', 'laser', 'blaster', 'crusher'].map((id) => machine(id).depth)).toEqual([220, 330, 400, 500])
  })
  it('asks 500 m for the moon and 1000 m for every later planet', () => {
    expect([coreDepth(0), coreDepth(1), coreDepth(3)]).toEqual([500, 1000, 1000])
  })
  it('gives a save that already dug that deep its journey', () => {
    expect(sanitize({ ...newState(), best: 520 }).coreReached).toBe(true)
    expect(sanitize({ ...newState(), best: 520, prestige: 1 }).coreReached).toBe(false)
  })
})
