import { describe, expect, it } from 'vitest'
import { createTelemetry, newStats, playBucket, runLabel, sanitizeStats } from '@/game/miner/telemetry.js'
import { newState, sanitize } from '@/game/miner/state.js'

const make = () => {
  const sent: string[] = []
  const stats = newStats()
  const tm = createTelemetry((c: string, w: string, a: string) => sent.push(`${c} ${w} ${a}`), () => stats)
  return { sent, stats, tm }
}

describe('drop-out events', () => {
  it('marks each playtime step once and counts the seconds into the save', () => {
    const { sent, stats, tm } = make()
    for (let i = 0; i < 125 * 60; i++) tm.tick(1 / 60)
    expect(sent).toEqual(['playtime 30s reached', 'playtime 1m reached', 'playtime 2m reached'])
    expect(stats.playSec).toBeGreaterThanOrEqual(119)
    expect(stats.playSec).toBeLessThanOrEqual(125)
  })

  it('says where the player was when the page went away', () => {
    const { sent, tm } = make()
    for (let i = 0; i < 200; i++) tm.tick(1)
    sent.length = 0
    tm.away('shop')
    expect(sent).toEqual(['away shop 3m'])
  })

  it('reports a once-event a single time', () => {
    const { sent, tm } = make()
    tm.once('gift', 'boost', 'visible'); tm.once('gift', 'boost', 'visible')
    expect(sent).toHaveLength(1)
  })

  it('uses coarse labels without the characters measure() rejects', () => {
    expect([1, 10, 11, 18, 25, 99].map(runLabel)).toEqual(['1', '10', '11-15', '16-20', '21-30', '31+'])
    expect(playBucket(10)).toBe('0s')
    expect(playBucket(3600 * 3)).toBe('60m')
    for (let n = 1; n < 60; n++) expect(runLabel(n)).not.toMatch(/[/^]/)
  })

  it('never lets a failing channel reach the game', () => {
    const tm = createTelemetry(() => { throw new Error('blocked') }, () => newStats())
    expect(() => tm.emit('run', '1', 'start')).not.toThrow()
  })

  it('keeps the counters in the save and repairs broken ones', () => {
    expect(sanitize({ runs: 3 }).stats).toEqual(newState().stats)
    expect(sanitizeStats({ sessions: 4.9, playSec: -1, gifts: 'x' }).sessions).toBe(4)
    expect(sanitizeStats({ playSec: -1 }).playSec).toBe(0)
  })
})
