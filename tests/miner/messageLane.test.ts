import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLane, type LaneKind } from '@/game/miner/messageLane'

describe('message lane', () => {
  let shown: string[] = []
  const lane = createLane()
  const msg = (kind: LaneKind, id: string, seconds = 2) => ({ kind, id, seconds, show: () => { shown.push(id) }, hide: () => { shown = shown.filter((s) => s !== id) } })

  beforeEach(() => { vi.useFakeTimers(); shown = [] })
  afterEach(() => { lane.clear(); vi.useRealTimers() })

  it('shows one message at a time, the next when the first leaves', () => {
    lane.push(msg('toast', 'cargo full'))
    lane.push(msg('relic', 'ammonite'))
    expect(shown).toEqual(['cargo full'])
    vi.advanceTimersByTime(2000)
    expect(shown).toEqual(['ammonite'])
    vi.advanceTimersByTime(2000)
    expect(shown).toEqual([])
  })

  it('says the same news once', () => {
    lane.push(msg('toast', 'full'))
    lane.push(msg('toast', 'full'))
    vi.advanceTimersByTime(2000)
    expect(shown).toEqual([])
  })

  it('drops a teaching line first when too much is waiting', () => {
    lane.push(msg('toast', 'a'))
    lane.push(msg('hint', 'teach'))
    for (const id of ['b', 'c', 'd']) lane.push(msg('toast', id))
    const seen: string[] = []
    for (let i = 0; i < 6; i++) { vi.advanceTimersByTime(2000); seen.push(...shown) }
    expect(seen).toEqual(['b', 'c', 'd'])
  })

  it('does not say stale news', () => {
    lane.push(msg('toast', 'long', 20))
    lane.push(msg('toast', 'old'))
    vi.advanceTimersByTime(20000)
    expect(shown).toEqual([])
  })

  it('can take hints away when their moment has passed', () => {
    lane.push(msg('hint', 'steer', 4))
    lane.push(msg('toast', 'haul'))
    lane.drop('hint')
    expect(shown).toEqual(['haul'])
  })
})
