import { describe, expect, it, vi } from 'vitest'

// every painting "loaded": a tall tower picture and a wheel
vi.mock('@/game/miner/art.js', () => ({
  art: () => ({ width: 100, height: 400 }),
  tintImage: () => null,
  hasArt: () => true,
  artUrl: () => null,
  artKeys: () => [],
  loadArt: () => Promise.resolve(),
  drawFit: () => {}
}))

const { drawRopeAndWheel } = await import('@/game/miner/paintedSurface.js')
const { Renderer } = await import('@/game/miner/render.js')

type Pt = { x: number; y: number }

/** A 2D context that only records what the rope asks of it. */
const recorder = () => {
  const log = { moves: 0, pieces: 0, strokes: [] as { dash: boolean; offset: number }[], ends: [] as Pt[] }
  let dash = false
  const g: any = {
    lineDashOffset: 0,
    beginPath() {}, save() {}, restore() {}, translate() {}, rotate() {}, drawImage() {},
    moveTo() { log.moves++ },
    quadraticCurveTo() { log.pieces++ },
    lineTo(x: number, y: number) { log.pieces++; log.ends.push({ x, y }) },
    setLineDash(d: number[]) { dash = d.length > 0 },
    stroke() { log.strokes.push({ dash, offset: g.lineDashOffset }) }
  }
  return { g, log }
}

const ts = 40
const view = { W: 900, H: 600 }
// the camera 200 tiles down: the pulley sits far above the screen
const cam = 200
const tx = (x: number) => (x - 0) * ts
const ty = (y: number) => (y - cam) * ts
/** A rope straight down the shaft at x 10 from the pulley to `depth`, one point every 0.42 tiles. */
const shaft = (depth: number): Pt[] => {
  const p: Pt[] = []
  for (let y = -5; y < depth; y += 0.42) p.push({ x: 10.5, y })
  p.push({ x: 10.5, y: depth })
  return p
}

describe('drawing the winch rope', () => {
  it('strokes only the stretch on screen of a long rope, down to the rig', () => {
    const points = shaft(cam + 7) // the rig 7 tiles into the view
    const { g, log } = recorder()
    expect(drawRopeAndWheel(view, g, tx, ty, ts, points)).toBe(true)
    expect(points.length).toBeGreaterThan(450)
    expect(log.pieces).toBeLessThan(30) // ~17 points on screen, not the whole 500
    expect(log.pieces).toBeGreaterThan(10)
    const end = log.ends.at(-1)!
    expect(end).toEqual({ x: tx(10.5), y: ty(cam + 7) }) // it still ends at the rig
    expect(log.strokes.filter((s) => s.dash)).toHaveLength(1)
  })

  it('draws the whole rope when it is all on screen, as one curve from the pulley', () => {
    const near = (y: number) => (y + 5) * ts // the pulley at the top of the view
    const points = shaft(8)
    const { g, log } = recorder()
    drawRopeAndWheel(view, g, (x: number) => x * ts, near, ts, points)
    expect(log.moves).toBe(1)
    expect(log.pieces).toBe(points.length)
  })

  it('keeps the twist dashes where the whole rope would have them', () => {
    // the same rope, seen whole (a huge screen) and culled: the phase at the rig must match
    const points = shaft(cam + 7)
    const whole = recorder(), culled = recorder()
    drawRopeAndWheel({ W: 1e9, H: 1e9 }, whole.g, tx, (y: number) => (y - cam) * ts + 1e8, ts, points)
    drawRopeAndWheel(view, culled.g, tx, ty, ts, points)
    const a = whole.log.strokes.find((s) => s.dash)!.offset
    const b = culled.log.strokes.find((s) => s.dash)!.offset
    expect(a).toBeLessThan(0)
    // the culled stretch starts its pattern further down the rope: its offset is that much less negative
    expect(b).toBeGreaterThan(a)
    expect(b).toBeLessThanOrEqual(0)
    const len = -a, startsAt = b + len
    expect(startsAt).toBeGreaterThan(len - 30 * ts) // within the screen's reach of the rig
  })
})

describe('the rope on weak devices', () => {
  it.each([0, 1, 2])('is drawn on quality tier %i, while drilling and while reeling in', (tier) => {
    const points = shaft(20)
    const drawn: unknown[] = []
    const fake = { tier, ropePoints: () => points, drawRope: (_g: unknown, _tx: unknown, _ty: unknown, _ts: unknown, p: unknown) => drawn.push(p) }
    Renderer.prototype.drawRunCable.call(fake, {}, {}, tx, ty, ts)
    Renderer.prototype.drawCable.call(fake, { returnPath: [], run: {} }, {}, tx, ty, ts)
    expect(drawn).toEqual([points, points])
  })
})
