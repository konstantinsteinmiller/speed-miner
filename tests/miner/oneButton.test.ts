import { describe, expect, it, vi } from 'vitest'
import { Game } from '@/game/miner/game.js'
import { BORE_CYCLE, nextBore, SKIP_AFTER_SECONDS } from '@/game/miner/oneButton.js'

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
