import { describe, expect, it, vi } from 'vitest'
import { Game } from '@/game/miner/game.js'
import { BORE_CYCLE, nextBore, settleBore, SKIP_AFTER_SECONDS, SWERVE_SECONDS } from '@/game/miner/oneButton.js'

const fake = (over: Record<string, unknown> = {}) => Object.assign(Object.create(Game.prototype), {
  oneButton: true,
  isTouch: false,
  mode: 'drill',
  ret: null,
  input: { left: false, right: false, pointerX: null, pointerActive: false, kbd: false, down: false, cycle: 0 },
  startRun: vi.fn(),
  ...over
})

describe('one-button play', () => {
  it('turns the bore down, left, down, right and round again, one step per press', () => {
    const g = fake()
    const seen = [g.getSteer().axis]
    for (let n = 0; n < 6; n++) { g.pressSpace(); seen.push(g.getSteer().axis) }
    expect(seen).toEqual([0, -1, 0, 1, 0, -1, 0])
    expect(g.startRun).not.toHaveBeenCalled()
    expect(nextBore(BORE_CYCLE.length - 1)).toBe(0)
  })

  it('starts the dive from the surface and from the workshop', () => {
    for (const mode of ['surface', 'shop']) {
      const g = fake({ mode })
      g.pressSpace()
      expect(g.startRun).toHaveBeenCalledOnce()
    }
  })

  it('skips the winch only once the ride has been going for a moment', () => {
    const g = fake({ mode: 'return', ret: { t: 0.1, dur: 3 } })
    g.pressSpace()
    expect(g.ret.t).toBe(0.1)
    g.ret.t = SKIP_AFTER_SECONDS + 0.1
    g.pressSpace()
    expect(g.ret.t).toBe(3)
  })

  it('lets a finger on the screen steer while it is down', () => {
    const g = fake({ isTouch: true })
    g.pressSpace() // left
    Object.assign(g.input, { down: true, pointerActive: true, pointerX: 12 })
    expect(g.getSteer()).toEqual({ target: 12 })
  })

  it('leaves the other builds as they were', () => {
    const g = fake({ oneButton: false })
    Object.assign(g.input, { cycle: null, pointerActive: true, pointerX: 5 })
    expect(g.getSteer()).toEqual({ target: 5 })
  })
})

describe('one-button turns end by themselves', () => {
  it('goes straight down again after a swerve and the next press turns the other way', () => {
    const g = fake({ run: { time: 10 } })
    g.input.cycleAt = 10
    g.pressSpace()                                   // down -> left
    expect(g.getSteer().axis).toBe(-1)
    g.run.time = 10 + SWERVE_SECONDS - 0.1
    expect(g.getSteer().axis).toBe(-1)               // still turning
    g.run.time = 10 + SWERVE_SECONDS + 0.1
    expect(g.getSteer().axis).toBe(0)                // the turn ran out
    g.pressSpace()
    expect(g.getSteer().axis).toBe(1)                // the other way
  })

  it('keeps a straight step straight however long it lasts', () => {
    expect(settleBore(0, 99)).toBe(0)
    expect(settleBore(2, 99)).toBe(2)
    expect(settleBore(1, 0.5)).toBe(1)
    expect(settleBore(1, SWERVE_SECONDS)).toBe(2)
    expect(settleBore(3, SWERVE_SECONDS)).toBe(0)
  })
})
