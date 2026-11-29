import { describe, expect, it } from 'vitest'
import { FAST_SECONDS, rushFree, useFreeRush } from '@/game/miner/boost.js'
import { claimQuest, ensureQuests, newState } from '@/game/miner/state.js'

type S = ReturnType<typeof newState> & { daily: { quests: { prize?: string; progress: number; target: number }[] }; rushTokens: number; freeRushUsed: boolean; boost: { fastLeft: number } }

describe('daily mission prizes and free dashes', () => {
  it('keeps three missions, one with boost time and one with a free dash', () => {
    const s = newState() as S
    ensureQuests(s, '2026-11-29')
    expect(s.daily.quests.length).toBe(3)
    expect(s.daily.quests.map((q) => q.prize ?? null)).toEqual([null, 'fast', 'rush'])
  })
  it('banks the prize when the mission is collected', () => {
    const s = newState() as S
    ensureQuests(s, '2026-11-29')
    for (const q of s.daily.quests) q.progress = q.target
    claimQuest(s, 1)
    claimQuest(s, 2)
    expect([s.boost.fastLeft, s.rushTokens]).toEqual([FAST_SECONDS, 1])
  })
  it('gives the first dash free, then only earned ones', () => {
    const s = newState() as S
    expect(rushFree(s)).toBe(true)
    useFreeRush(s)
    expect(rushFree(s)).toBe(false)
    s.rushTokens = 1
    expect(rushFree(s)).toBe(true)
    useFreeRush(s)
    expect([s.rushTokens, rushFree(s)]).toEqual([0, false])
  })
})
