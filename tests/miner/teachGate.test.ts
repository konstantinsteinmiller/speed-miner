import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine modules
import { TEACH_GAP, createTeachGate } from '@/game/miner/teachGate'

describe('teaching lines', () => {
  it('counts the controls card as the first lesson', () => {
    const gate = createTeachGate()
    gate.reset(true)
    expect(gate.take(3)).toBe(false)
    expect(gate.wait(3)).toBeCloseTo(TEACH_GAP - 3)
    expect(gate.take(10)).toBe(true)
  })

  it('gives one lesson, then waits', () => {
    const gate = createTeachGate()
    gate.reset()
    expect(gate.take(0)).toBe(true)
    expect(gate.take(TEACH_GAP - 1)).toBe(false)
    expect(gate.take(TEACH_GAP)).toBe(true)
  })
})
