import { describe, expect, it } from 'vitest'
import { Rope, SEG, crosses } from '@/game/miner/rope.js'

// an L-shaped tunnel: a shaft at x 0 down to y 10, then a corridor to the right along y 10
const solid = (x: number, y: number) => y >= 0 && !((x === 0 && y <= 10) || (y === 10 && x >= 0 && x <= 8))

const run = () => {
  const rope = new Rope({ x: 0.5, y: -4 })
  const path: [number, number][] = []
  for (let y = -3; y <= 10.5; y += 0.1) path.push([0.5, y])
  for (let x = 0.5; x <= 7.5; x += 0.1) path.push([x, 10.5])
  let end = { x: 0.5, y: -3 }
  for (const [x, y] of path) { end = { x, y }; rope.feed(end); rope.step(1 / 60, end, solid) }
  for (let i = 0; i < 200; i++) rope.step(1 / 60, end, solid)
  return { rope, end }
}

describe('the winch rope', () => {
  it('goes around the rock, not through it, and stays one piece', () => {
    const { rope, end } = run()
    const inRock = rope.p.filter((q: { x: number; y: number }) => solid(Math.floor(q.x), Math.floor(q.y)))
    expect(inRock.length).toBeLessThanOrEqual(1) // the point resting on the corner itself
    let longest = 0
    const all = [...rope.p, end]
    for (let i = 1; i < all.length; i++) longest = Math.max(longest, Math.hypot(all[i]!.x - all[i - 1]!.x, all[i]!.y - all[i - 1]!.y))
    expect(longest).toBeLessThan(SEG * 2.2)
  })
  it('is reeled in on the way up', () => {
    const { rope } = run()
    const before = rope.p.length
    for (let y = 10.5; y >= -3; y -= 0.1) { const end = { x: 0.5, y }; rope.feed(end, true); rope.step(1 / 60, end, solid) }
    expect(rope.p.length).toBeLessThan(before / 4)
  })
})

describe('no coils', () => {
  it('never loops over itself when the rig circles and doubles back in an open cavern', () => {
    const open = () => false
    const rope = new Rope({ x: 0, y: 0 })
    let end = { x: 0, y: 0 }
    let longest = 0
    for (let i = 0; i < 1500; i++) {
      const a = i / 40
      end = { x: Math.sin(a * 1.7) * 3 + Math.sin(a * 0.3) * 2, y: 6 + Math.cos(a * 2.3) * 2.5 }
      rope.feed(end)
      rope.step(1 / 60, end, open)
      longest = Math.max(longest, rope.p.length)
    }
    const pts = [...rope.p, end]
    let loops = 0
    for (let i = 0; i < pts.length - 1; i++) for (let j = i + 2; j < pts.length - 1; j++) if (crosses(pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!)) loops++
    expect(loops).toBeLessThanOrEqual(1) // at most the one just forming under the rig
    expect(longest * SEG).toBeLessThan(40)
  })
})

