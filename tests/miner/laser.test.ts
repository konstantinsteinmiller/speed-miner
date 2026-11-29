import { describe, expect, it } from 'vitest'
import { Run } from '@/game/miner/run.js'
import { T } from '@/game/miner/config.js'

/** A run over solid ground everywhere, remembering which tile the laser burns. */
const aimed = (aim: number) => {
  const burnt: [number, number][] = []
  const world = { type: () => T.SOLID, solid: () => true }
  const run = new Run(world as never, { fuelMax: 10, speed: 3, machine: { w: 0.78, laser: 5 } } as never)
  Object.assign(run, { x: 8.5, y: 10.5, aim, damage: (c: number, r: number) => burnt.push([c, r]) })
  run.fireLaser(0.016, 5)
  return { tile: burnt[0], len: run.laser!.len }
}

describe('the laser follows the rig', () => {
  it('straight down it burns the tile past the one the head touches', () => {
    expect(aimed(0).tile).toEqual([8, 12])
  })

  it('tilted, it burns along the tilt, to the side the head points', () => {
    expect(aimed(1.2).tile![0]).toBeGreaterThan(8)
    expect(aimed(-1.2).tile![0]).toBeLessThan(8)
    expect(aimed(1.2).tile![1]).toBeLessThan(12)
  })
})
