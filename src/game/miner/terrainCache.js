// The terrain layer cache. The ground (tunnel walls, cave-edge shadows, rock fills, inked edges, crumbs) only changes when a tile is
// dug or the view scrolls onto new rows, yet it was rebuilt from scratch on every frame. This keeps it painted on a canvas that
// wraps around like a torus: tile (x, y) always lives in cell (x mod cols, y mod rows), so scrolling never copies pixels. Only
// the tiles that scroll into view are painted (a thin strip), a dug tile repaints its own neighbourhood, and the frame is one
// integer-aligned 1:1 blit per wrap segment (up to four), so the picture is pixel-identical to painting it directly.
//
// Needs a whole-pixel tile size (the renderer floors its base tile size); with a fractional one (a zoom animation) the caller
// paints directly instead.

const MAX_SIDE = 8192
const MAX_PIXELS = 24e6

const mod = (a, n) => ((a % n) + n) % n

export class TerrainCache {
  /** `paint(g, x0, y0, x1, y1, ox, oy, ts)` paints the tiles of that box (and a ring of one tile round it) with tile (0, 0) at (ox, oy). */
  constructor(paint) {
    this.paint = paint
    this.c = document.createElement('canvas')
    this.g = this.c.getContext('2d')
    this.ts = 0; this.cols = 0; this.rows = 0
    this.world = null
    this.quality = 'high' // resampling of the pattern fills: must be the screen's own, or the same ground looks a shade different
    this.R = null // the tile window that is painted right now: { x0, y0, x1, y1 }
  }

  invalidate() { this.R = null }

  /** Can this layout be cached at all? */
  static fits(ts, cols, rows) {
    return Number.isInteger(ts) && ts > 0 && cols * ts <= MAX_SIDE && rows * ts <= MAX_SIDE && cols * ts * rows * ts <= MAX_PIXELS
  }

  /** Paint what is missing so that the window [x0..x1] x [y0..y1] is complete. False: it cannot be served, paint directly. */
  ensure(world, ts, cols, rows, x0, y0, x1, y1) {
    if (x1 - x0 + 1 > cols || y1 - y0 + 1 > rows || !TerrainCache.fits(ts, cols, rows)) return false
    if (world !== this.world || ts !== this.ts || cols !== this.cols || rows !== this.rows) {
      this.c.width = cols * ts; this.c.height = rows * ts // (also clears it)
      this.ts = ts; this.cols = cols; this.rows = rows; this.world = world; this.R = null
      this.g.imageSmoothingQuality = this.quality
      world.dirty.length = 0; world.dirtyAll = false
    }
    if (this.g.imageSmoothingQuality !== this.quality) { this.g.imageSmoothingQuality = this.quality; this.R = null } // (a tier change)
    // edits first, against what is painted now
    if (world.dirtyAll) this.R = null
    else if (world.dirty.length && this.R) {
      const d = world.dirty, R = this.R
      let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity
      for (let i = 0; i < d.length; i += 2) {
        if (d[i] < ax) ax = d[i]
        if (d[i] > bx) bx = d[i]
        if (d[i + 1] < ay) ay = d[i + 1]
        if (d[i + 1] > by) by = d[i + 1]
      }
      ax = Math.max(ax - 1, R.x0); ay = Math.max(ay - 1, R.y0); bx = Math.min(bx + 1, R.x1); by = Math.min(by + 1, R.y1)
      if (bx >= ax && by >= ay) this.paintBox(ax, ay, bx, by)
    }
    world.dirty.length = 0; world.dirtyAll = false
    // then the tiles that scrolled in
    const R = this.R
    if (!R || x1 < R.x0 || x0 > R.x1 || y1 < R.y0 || y0 > R.y1) this.paintBox(x0, y0, x1, y1)
    else {
      if (y0 < R.y0) this.paintBox(x0, y0, x1, Math.min(y1, R.y0 - 1))
      if (y1 > R.y1) this.paintBox(x0, Math.max(y0, R.y1 + 1), x1, y1)
      const a = Math.max(y0, R.y0), b = Math.min(y1, R.y1)
      if (x0 < R.x0) this.paintBox(x0, a, Math.min(x1, R.x0 - 1), b)
      if (x1 > R.x1) this.paintBox(Math.max(x0, R.x1 + 1), a, x1, b)
    }
    this.R = { x0, y0, x1, y1 }
    return true
  }

  /** Paint tiles [bx0..bx1] x [by0..by1], split wherever the box crosses a wrap of the layer. */
  paintBox(bx0, by0, bx1, by1) {
    if (bx1 < bx0 || by1 < by0) return
    const { g, ts, cols, rows } = this
    for (let ky = Math.floor(by0 / rows); ky <= Math.floor(by1 / rows); ky++) {
      const sy0 = Math.max(by0, ky * rows), sy1 = Math.min(by1, ky * rows + rows - 1), oy = 0 - ky * rows * ts
      for (let kx = Math.floor(bx0 / cols); kx <= Math.floor(bx1 / cols); kx++) {
        const sx0 = Math.max(bx0, kx * cols), sx1 = Math.min(bx1, kx * cols + cols - 1), ox = 0 - kx * cols * ts
        const X = sx0 * ts + ox, Y = sy0 * ts + oy, W = (sx1 - sx0 + 1) * ts, H = (sy1 - sy0 + 1) * ts
        g.save()
        g.beginPath(); g.rect(X, Y, W, H); g.clip()
        g.clearRect(X, Y, W, H)
        this.paint(g, sx0, sy0, sx1, sy1, ox, oy, ts)
        g.restore()
      }
    }
  }

  /** Copy the window [x0..x1] x [y0..y1] to the screen, tile (0, 0) at screen pixel (sox, soy). */
  blit(g, x0, y0, x1, y1, sox, soy) {
    const { ts, cols, rows, c } = this
    for (let ky = Math.floor(y0 / rows); ky <= Math.floor(y1 / rows); ky++) {
      const sy0 = Math.max(y0, ky * rows), sy1 = Math.min(y1, ky * rows + rows - 1)
      for (let kx = Math.floor(x0 / cols); kx <= Math.floor(x1 / cols); kx++) {
        const sx0 = Math.max(x0, kx * cols), sx1 = Math.min(x1, kx * cols + cols - 1)
        const w = (sx1 - sx0 + 1) * ts, h = (sy1 - sy0 + 1) * ts
        g.drawImage(c, mod(sx0, cols) * ts, mod(sy0, rows) * ts, w, h, sx0 * ts + sox, sy0 * ts + soy, w, h)
      }
    }
  }
}
