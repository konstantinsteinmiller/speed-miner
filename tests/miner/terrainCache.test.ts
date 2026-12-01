import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TerrainCache } from '@/game/miner/terrainCache.js'
import { World } from '@/game/miner/world.js'
import { T } from '@/game/miner/config.js'

const TS = 10
const COLS = 8
const ROWS = 6

/** A canvas context that only records what is asked of it. */
const mockG = () => ({ imageSmoothingQuality: 'low', save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, clearRect() {}, drawImage: vi.fn() })

describe('terrain cache', () => {
  let painted: number[][]
  let cache: TerrainCache
  let world: World

  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = (() => mockG()) as never
    painted = []
    cache = new TerrainCache((_g, x0, y0, x1, y1, ox, oy) => { painted.push([x0, y0, x1, y1, ox, oy]) })
    world = new World(5, [])
  })

  const ensure = (x0: number, y0: number, x1: number, y1: number) => cache.ensure(world, TS, COLS, ROWS, x0, y0, x1, y1)
  /** Number of tiles the recorded boxes paint. */
  const area = () => painted.reduce((a, [x0, y0, x1, y1]) => a + (x1 - x0 + 1) * (y1 - y0 + 1), 0)

  it('paints the whole window the first time and nothing when it has not moved', () => {
    expect(ensure(0, 0, 6, 4)).toBe(true)
    expect(area()).toBe(7 * 5)
    painted.length = 0
    ensure(0, 0, 6, 4)
    expect(painted).toEqual([])
  })

  it('paints only the new row when the view scrolls down by one tile', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    ensure(0, 1, 6, 5)
    expect(area()).toBe(7) // one row of seven tiles
    expect(painted[0]).toEqual([0, 5, 6, 5, 0, 0])
  })

  it('paints one column when it scrolls sideways, and splits a box where the layer wraps', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    ensure(1, 0, 7, 4)
    expect(area()).toBe(5)
    painted.length = 0
    ensure(2, 0, 8, 4) // tile 8 lives in the first cell column again: still one column, in the next wrap period
    expect(area()).toBe(5)
    expect(painted[0][4]).toBe(-COLS * TS) // painted with the origin one layer width to the left
  })

  it('splits a big repaint at the wrap in both directions', () => {
    ensure(0, 0, 7, 5)
    painted.length = 0
    ensure(5, 4, 12, 9) // overlaps only a corner: the strips cross the column and the row wrap
    expect(area()).toBeLessThanOrEqual(8 * 6)
    expect(painted.some(([, , , , ox]) => ox === -COLS * TS)).toBe(true)
    expect(painted.some(([, , , , , oy]) => oy === -ROWS * TS)).toBe(true)
  })

  it('repaints the neighbourhood of a dug tile and nothing else', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    world.clear(3, 2)
    ensure(0, 0, 6, 4)
    expect(painted).toEqual([[2, 1, 4, 3, 0, 0]])
    painted.length = 0
    ensure(0, 0, 6, 4)
    expect(painted).toEqual([]) // the edit was consumed
  })

  it('ignores an edit outside the painted window (it is painted fresh when it scrolls in)', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    world.clear(40, 40)
    ensure(0, 0, 6, 4)
    expect(painted).toEqual([])
  })

  it('repaints everything when the world is replaced, a town is planted/added or the size changes', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    world.dirtyAll = true // (what planting a town or adding one does)
    ensure(0, 0, 6, 4)
    expect(area()).toBe(7 * 5)
    painted.length = 0
    world = new World(6, [])
    ensure(0, 0, 6, 4)
    expect(area()).toBe(7 * 5)
    painted.length = 0
    cache.ensure(world, TS + 1, COLS, ROWS, 0, 0, 6, 4)
    expect(area()).toBe(7 * 5)
  })

  it('repaints everything when the resampling quality changes (a quality tier)', () => {
    ensure(0, 0, 6, 4)
    painted.length = 0
    cache.quality = 'medium'
    ensure(0, 0, 6, 4)
    expect(area()).toBe(7 * 5)
  })

  it('refuses a window it cannot hold, and a fractional tile size', () => {
    expect(ensure(0, 0, 8, 4)).toBe(false) // nine columns in an eight-column layer
    expect(cache.ensure(world, 10.5, COLS, ROWS, 0, 0, 6, 4)).toBe(false)
  })

  it('copies a window to the screen in one piece, or in four where it wraps both ways', () => {
    ensure(0, 0, 6, 4)
    const g = mockG()
    cache.blit(g as never, 0, 0, 6, 4, 100, 200)
    expect(g.drawImage).toHaveBeenCalledTimes(1)
    ensure(5, 4, 11, 8)
    const h = mockG()
    cache.blit(h as never, 5, 4, 11, 8, 0, 0)
    expect(h.drawImage).toHaveBeenCalledTimes(4)
  })
})

describe('world edits are reported to the renderer', () => {
  it('records dug and laid tiles, and flags a wholesale change', () => {
    const w = new World(1, [])
    w.clear(3, 4)
    w.setTile(5, 6, T.FUEL)
    expect(w.dirty).toEqual([3, 4, 5, 6])
    expect(w.dirtyAll).toBe(false)
    for (let i = 0; i < 600; i++) w.clear(i, 9)
    expect(w.dirtyAll).toBe(true) // too many to track one by one
  })
})
