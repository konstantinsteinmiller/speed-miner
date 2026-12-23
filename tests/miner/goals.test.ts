import { describe, expect, it } from 'vitest'
import { MACHINES, coreDepth } from '@/game/miner/config.js'
import { grantMachines, lifetimeMetres, newState, prestige, sanitize } from '@/game/miner/state.js'

const machine = (id: string) => MACHINES.find((m: { id: string }) => m.id === id) as { price: number; depth: number }

describe('unlock depths and the way to the moon', () => {
  it('opens the drill heads where the owner set them', () => {
    expect(machine('tunnel').price).toBe(10000)
    expect(['magnet', 'laser', 'blaster', 'crusher'].map((id) => machine(id).depth)).toEqual([220, 320, 450, 500])
  })
  it('hands over the magnet and laser heads for depth alone, once, without switching the drill', () => {
    expect([machine('magnet').price, machine('laser').price]).toEqual([0, 0])
    const s = { ...newState(), best: 219 }
    expect(grantMachines(s)).toEqual([])
    s.best = 220
    expect(grantMachines(s)).toEqual(['magnet'])
    s.bestEver = 320
    expect(grantMachines(s)).toEqual(['laser'])
    expect(grantMachines(s)).toEqual([])
    expect(s.machine).toBe('driller')
  })
  it('hands over the blast head at 450 m, without a price', () => {
    expect(machine('blaster').price).toBe(0)
    const s = { ...newState(), best: 449 }
    const all = () => { const got: string[] = []; for (let f = grantMachines(s); f.length; f = grantMachines(s)) got.push(...f); return got }
    expect(all()).not.toContain('blaster')
    s.best = 450
    expect(all()).toContain('blaster')
  })
  it('hands over one head per dive, the shallowest first, so a deep dive still leaves the next one to celebrate', () => {
    const s = { ...newState(), best: 400 }
    expect(grantMachines(s)).toEqual(['magnet'])
    expect(grantMachines(s)).toEqual(['laser'])
    expect(grantMachines(s)).toEqual([])
  })
  it('asks 500 m for the moon and 100 m more for every planet after it', () => {
    expect([coreDepth(0), coreDepth(1), coreDepth(2), coreDepth(3), coreDepth(9), coreDepth(10)]).toEqual([500, 600, 700, 800, 1400, 1500])
  })
  it('gives a save that already dug that deep its journey', () => {
    expect(sanitize({ ...newState(), best: 520 }).coreReached).toBe(true)
    expect(sanitize({ ...newState(), best: 520, prestige: 1 }).coreReached).toBe(false)
  })
})

describe('the leaderboard score', () => {
  it('adds up the record of every planet', () => {
    const s = newState()
    s.best = 520
    expect(lifetimeMetres(s)).toBe(520)
    prestige(s)
    expect(lifetimeMetres(s)).toBe(520)
    s.best = 130
    expect(lifetimeMetres(s)).toBe(650)
  })

  it('credits an older save with the goal of every planet it left', () => {
    const old = { ...newState(), prestige: 2, best: 40, metres: undefined }
    expect(lifetimeMetres(sanitize(old))).toBe(coreDepth(0) + coreDepth(1) + 40)
  })
})
