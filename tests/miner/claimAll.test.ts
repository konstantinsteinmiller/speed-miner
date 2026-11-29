import { describe, expect, it } from 'vitest'
import { claimAllQuests, newState } from '@/game/miner/state.js'

describe('collecting every finished mission', () => {
  it('pays each done and unpaid one, once', () => {
    const s = newState() as ReturnType<typeof newState> & { daily: { quests: object[] } }
    s.daily.quests = [
      { type: 'ore', target: 10, progress: 10, reward: 100, claimed: false },
      { type: 'runs', target: 3, progress: 1, reward: 50, claimed: false },
      { type: 'fuel', target: 2, progress: 5, reward: 30, claimed: false },
      { type: 'earn', target: 5, progress: 9, reward: 999, claimed: true }
    ]
    const before = s.money
    expect(claimAllQuests(s)).toBe(130)
    expect(s.money - before).toBe(130)
    expect(claimAllQuests(s)).toBe(0)
  })
})
