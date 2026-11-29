import { describe, expect, it } from 'vitest'
import { lazyList, lazyProps } from '@/game/miner/lazy.js'

describe('lazy sprites', () => {
  it('makes an entry only when it is read, once', () => {
    const made: number[] = []
    const list = lazyList(3, (i: number) => { made.push(i); return `s${i}` })
    expect(made).toEqual([])
    expect([list[1], list[1]]).toEqual(['s1', 's1'])
    expect(made).toEqual([1])
  })
  it('takes a painting in place of a sprite that was never drawn', () => {
    let drawn = 0
    const sp = lazyProps({} as { fuel: string }, { fuel: () => { drawn++; return 'code' } })
    sp.fuel = 'paint'
    expect([sp.fuel, drawn]).toEqual(['paint', 0])
  })
})
