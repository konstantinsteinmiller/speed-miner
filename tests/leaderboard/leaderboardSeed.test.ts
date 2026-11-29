// @vitest-environment node
// The modelled board that Poki, Yandex and the Playgama archive ship.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error — a plain Node script
import { buildSeed, depths } from '../../scripts/leaderboard-seed.mjs'

const committed = JSON.parse(readFileSync('data/leaderboard-seed.json', 'utf8'))

describe('seeded board', () => {
  const seed = buildSeed()

  it('is the committed file, byte for byte reproducible', () => expect(committed).toEqual(seed))

  it('publishes no rows and says it is modelled', () => {
    expect(seed.entries).toEqual([])
    expect(seed.source).toBe('seeded:log-normal')
  })

  it('has 56 players, first place at 450 m and last at 67 m', () => {
    expect(seed.total).toBe(56)
    expect(seed.dist.reduce((a: number, [, n]: [number, number]) => a + n, 0)).toBe(56)
    expect(seed.dist[0]).toEqual([450, 1])
    expect(seed.dist.at(-1)).toEqual([67, 1])
    expect([...seed.dist].sort((a, b) => b[0] - a[0])).toEqual(seed.dist)
  })

  it('bunches in the middle and thins out towards the deep end', () => {
    const all: number[] = depths()
    const median = (all[27]! + all[28]!) / 2
    expect(median).toBeGreaterThan(160)
    expect(median).toBeLessThan(190)
    expect(all.filter((m) => m > 300).length).toBeLessThan(all.filter((m) => m >= 130 && m <= 230).length / 2)
  })
})
