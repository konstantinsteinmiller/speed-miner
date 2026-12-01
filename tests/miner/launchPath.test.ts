import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS engine module
import { diveArt, soonArt } from '@/game/miner/artTiers.js'

describe('what loads before the first dive', () => {
  it('leaves the laser art for later unless the laser is the head in use', () => {
    const base = { machine: 'driller', best: 0, prestige: 0 }
    expect(diveArt(base).some((k: string) => k.startsWith('fx/laser'))).toBe(false)
    expect(diveArt({ ...base, machine: 'laser' }).some((k: string) => k.startsWith('fx/laser'))).toBe(true)
    expect(soonArt(base).some((k: string) => k.startsWith('fx/laser'))).toBe(true)
  })
  it('still loads the sparks and the painted cracks first', () => {
    const keys: string[] = diveArt({ machine: 'driller', best: 0, prestige: 0 })
    expect(keys.some((k) => k.startsWith('fx/'))).toBe(true)
    expect(keys.some((k) => k.startsWith('crack/'))).toBe(true)
  })
})
