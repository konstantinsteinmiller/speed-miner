import { describe, expect, it } from 'vitest'
import { CORE_UPGRADES } from '@/game/miner/config.js'
import { buyCore, coreCost, newState } from '@/game/miner/state.js'

describe('the first core shard', () => {
  it('buys the first core upgrade, whichever it is; after that the normal prices apply', () => {
    for (const first of CORE_UPGRADES) {
      const s = newState()
      s.shards = 1
      expect(buyCore(s, first.id)).toBe(true)
      expect(s.shards).toBe(0)
      for (const u of CORE_UPGRADES) expect(coreCost(s, u)).toBeGreaterThan(1)
    }
  })
})
