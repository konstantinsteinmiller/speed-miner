import { describe, expect, it } from 'vitest'
import { FX } from '@/game/miner/fx.js'

describe('particles on weak and medium phones', () => {
  it('a full device makes everything', () => {
    const fx = new FX()
    fx.sparks(0, 0, 5); fx.debris(0, 0, '#888', 10); fx.burst(0, 0, '#fff', 6); fx.smoke(0, 0, 2)
    expect(fx.p.length).toBeGreaterThan(20)
  })

  it('a weak phone (tier 1+) makes no debris, sparks, stars or smoke', () => {
    const fx = new FX()
    fx.low = true; fx.debrisKeep = 0
    fx.sparks(0, 0, 5); fx.debris(0, 0, '#888', 10); fx.burst(0, 0, '#fff', 6); fx.smoke(0, 0, 2)
    expect(fx.p.length).toBe(0)
  })

  it('a medium phone keeps about a quarter of the debris and no other particles', () => {
    const fx = new FX()
    fx.low = true; fx.debrisKeep = 0.25
    fx.sparks(0, 0, 50); fx.burst(0, 0, '#fff', 6); fx.smoke(0, 0, 20)
    expect(fx.p.length).toBe(0)
    for (let i = 0; i < 400; i++) { fx.debris(0, 0, '#888', 5); fx.p.length = fx.p.length } // 2000 asked for
    const kept = fx.p.length
    expect(kept).toBeGreaterThan(2000 * 0.18)
    expect(kept).toBeLessThan(2000 * 0.32)
  })
})
