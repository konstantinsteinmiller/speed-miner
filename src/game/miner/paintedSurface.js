// ─── The painted surface ────────────────────────────────────────────────────
//
// Sky, two parallax hill layers, the grass edge, the winch tower with its own turning pulley wheel and rope, and the
// pumpjack built from moving parts. Every function returns false when its painting is missing, so the code drawing
// stays the fallback. Positions are in tiles; the measured fractions describe the paintings.

import { SPAWN_X, T } from './config.js'
import { art, tintImage } from './art.js'
import { fitted } from './fitted.js'

const INK = '#3b2416'

/** Where things sit inside the paintings (fractions of their size, measured on the sliced art). */
export const AT = {
  derrick: { height: 6.4, wheelY: 0.056, wheelD: 0.27, postX: 0.768, postY: 0.083 }, // wheel centre / where the flag pole stands (the top beam, right of the posts), from the top-left, diameter as a share of the width
  workshop: { x: 0.383, y: 0.352, w: 0.33 },
  beam: { pivotX: 0.6, pivotY: 0.48, width: 3.4 }
}

/** The biome tint of a layer: the meadow is painted as it is, other worlds recolour it. */
const layerImage = (key, biome, color, amount) => {
  // a world with its own paintings (surface/<biome>-hills-far, ...) shows them; the others recolour the meadow's
  if (biome.id !== 'meadow') { const own = art(key.replace('surface/', `surface/${biome.id}-`)); if (own) return own }
  return biome.id === 'meadow' ? art(key) : tintImage(key, color, amount)
}

export function drawPaintedSky(r, g, horizon) {
  const sky = r.biome.id === 'meadow' ? art('surface/sky') : art(`surface/${r.biome.id}-sky`)
  if (!sky) return false // other worlds keep their own sky colours
  const need = Math.max(horizon, r.ts * 9) + 2
  const s = Math.max(r.W / sky.width, need / sky.height)
  const sw = sky.width * s, sh = sky.height * s
  g.drawImage(fitted(sky, sw, sh), (r.W - sw) / 2, horizon + 2 - sh, sw, sh)
  return true
}

/** A strip repeated across the screen (every second copy mirrored, so it has no seam), `h` tiles tall. */
const parallax = (r, g, img, horizon, h, f) => {
  const H = h * r.ts, W = (img.width * H) / img.height
  const off = r.camX * r.ts * f
  const src = fitted(img, Math.ceil(W) + 1, H) // (one pre-scaled copy: the strip is drawn several times a frame)
  for (let i = Math.floor(off / W); i * W - off < r.W; i++) {
    const x = Math.floor(i * W - off), w = Math.ceil(W) + 1
    if (i & 1) { g.save(); g.translate(x + w, 0); g.scale(-1, 1); g.drawImage(src, 0, horizon - H + 2, w, H); g.restore() }
    else g.drawImage(src, x, horizon - H + 2, w, H)
  }
}

export function drawPaintedHills(r, g, horizon) {
  const B = r.biome
  const far = layerImage('surface/hills-far', B, B.hills[0][0], 0.85)
  const near = layerImage('surface/hills-near', B, B.hills[2][0], 0.85)
  if (!far || !near) return false
  parallax(r, g, far, horizon, 5.2, 0.12)
  parallax(r, g, near, horizon, 3.1, 0.34)
  return true
}

// The painted strip ends in its own soil band with a hard scalloped outline, which sat on the dirt below like a cut.
// Its lower edge is faded out once per picture, so the turf melts into whatever ground is drawn underneath.
// [from, to]: shares of the strip's height between which it goes from solid to gone.
const SOIL_FADE = { meadow: [0.72, 0.89], moon: [0.68, 1] }
const faded = new WeakMap()
const softSoil = (img, [from, to]) => {
  let c = faded.get(img)
  if (c) return c
  c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0)
  const fade = g.createLinearGradient(0, img.height * from, 0, img.height * to)
  fade.addColorStop(0, 'rgba(0,0,0,0)')
  fade.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = fade
  g.fillRect(0, img.height * from, img.width, img.height * (1 - from))
  faded.set(img, c)
  return c
}

export function drawPaintedGrass(r, game, g, tx, ty, ts) {
  const raw = layerImage('surface/grass', r.biome, r.biome.grass[0], 0.9)
  if (!raw) return false
  const img = softSoil(raw, SOIL_FADE[r.biome.id] || SOIL_FADE.meadow)
  const h = 0.72, srcPerTile = img.height / h
  const tiles = Math.max(1, Math.round(img.width / srcPerTile)), sw = img.width / tiles // (the grass ends match well enough to repeat)
  const y = ty(0) - ts * 0.2
  for (let x = Math.floor(r.camX) - 2; x <= Math.ceil(r.camX + r.viewW) + 1; x++) {
    if (game.world.type(x, 0) === T.EMPTY) continue // the shaft stays open
    const i = ((x % tiles) + tiles) % tiles
    g.drawImage(img, i * sw, 0, sw, img.height, Math.floor(tx(x)), y, Math.ceil(ts) + 1, ts * h)
  }
  return true
}

const towerBox = (tx, ty, ts, img) => {
  const H = AT.derrick.height * ts, W = (H * img.width) / img.height
  return { x: tx(SPAWN_X + 0.5) - W / 2, y: ty(0.05) - H, w: W, h: H }
}

/** The pulley: its centre and radius in screen pixels. */
const wheelAt = (tx, ty, ts) => {
  const img = art('surface/derrick2')
  if (!img) return null
  const b = towerBox(tx, ty, ts, img)
  return { x: b.x + b.w / 2, y: b.y + b.h * AT.derrick.wheelY, r: (b.w * AT.derrick.wheelD) / 2 }
}

/** `part`: 'all', 'body' (the painted tower, for the baked props) or 'flag' (the cloth that flutters on it). */
export function drawTower(r, g, tx, ty, ts, part = 'all') {
  const img = art('surface/derrick2')
  if (!img || !art('surface/wheel')) return false
  const b = towerBox(tx, ty, ts, img)
  if (part !== 'flag') g.drawImage(img, b.x, b.y, b.w, b.h)
  if (part === 'body') return true
  const flag = art('surface/flag')
  if (flag) {
    const fh = ts * 1.1, fw = (fh * flag.width) / flag.height
    g.save()
    g.translate(b.x + b.w * AT.derrick.postX, b.y + b.h * AT.derrick.postY) // the pole stands on the beam
    g.transform(1 + Math.sin(r.time * 5) * 0.05, Math.sin(r.time * 4) * 0.045, 0, 1, 0, 0) // the cloth flutters
    g.rotate(0.165) // the painted pole leans 9.5°: upright
    g.drawImage(flag, -fw * (46 / 228), -fh * (212 / 216), fw, fh) // the pole's foot (measured) is the pivot
    g.restore()
  }
  return true
}

/** The rope's stretches on screen, as flat triples: first piece, last piece, arc length where it starts (reused). */
const runs = []

/** Pieces i0..i1 of the rope (see drawRopeAndWheel), as one subpath; piece 0 starts at the pulley (bx, by). */
const trace = (g, tx, ty, points, i0, i1, bx, by) => {
  if (i0 === 0) g.moveTo(bx, by)
  else g.moveTo((tx(points[i0 - 1].x) + tx(points[i0].x)) / 2, (ty(points[i0 - 1].y) + ty(points[i0].y)) / 2)
  for (let i = i0; i <= i1; i++) {
    const x = tx(points[i].x), y = ty(points[i].y)
    if (i === points.length - 1) g.lineTo(x, y)
    else g.quadraticCurveTo(x, y, (x + tx(points[i + 1].x)) / 2, (y + ty(points[i + 1].y)) / 2)
  }
}

/**
 * The rope from the pulley to the rig (through `points`, tile coordinates) and the wheel it runs over. The wheel turns
 * by exactly the rope that passes it, and the rope's twist travels with it, so winding up reads as pulling.
 */
export function drawRopeAndWheel(r, g, tx, ty, ts, points) {
  const w = wheelAt(tx, ty, ts)
  const wheel = art('surface/wheel')
  if (!w || !wheel) return false
  // Curves through the midpoints: a rope, not a polyline. Piece i runs from the midpoint before point i, bent by it, to
  // the midpoint after it (the last piece is straight to the rig), so it lies inside the triangle of those three.
  // Only the pieces whose box meets the screen are stroked: a deep dive's rope is hundreds of tiles long and nearly
  // all of it is above the view (stroking all of it, twist dashes included, was most of the rope's cost).
  const m = ts, X0 = -m, Y0 = -m, X1 = r.W + m, Y1 = r.H + m
  const bx = w.x, by = w.y + w.r * 0.9
  let len = 0, px = bx, py = by, sx = bx, sy = by, open = false, n = 0
  for (let i = 0; i < points.length; i++) {
    const x = tx(points[i].x), y = ty(points[i].y)
    const seg = Math.hypot(x - px, y - py)
    const last = i === points.length - 1
    const ex = last ? x : (x + tx(points[i + 1].x)) / 2, ey = last ? y : (y + ty(points[i + 1].y)) / 2
    const on = Math.max(sx, x, ex) >= X0 && Math.min(sx, x, ex) <= X1 && Math.max(sy, y, ey) >= Y0 && Math.min(sy, y, ey) <= Y1
    if (on && !open) { runs[n++] = i; runs[n++] = i; runs[n++] = i ? len + seg / 2 : 0; open = true } // where along the rope it starts
    else if (on) runs[n - 2] = i
    else open = false
    len += seg
    px = x; py = y; sx = ex; sy = ey
  }
  if (n) {
    g.beginPath()
    for (let k = 0; k < n; k += 3) trace(g, tx, ty, points, runs[k], runs[k + 1], bx, by)
    g.lineJoin = 'round'; g.lineCap = 'round'
    g.strokeStyle = INK; g.lineWidth = Math.max(3, ts * 0.1); g.stroke()
    g.strokeStyle = '#a9794a'; g.lineWidth = Math.max(2, ts * 0.06); g.stroke()
    // the twist: its dashes keep their place along the whole rope, so each stretch starts its pattern where the rope has it
    g.setLineDash([ts * 0.09, ts * 0.11])
    g.strokeStyle = '#e8c38c'; g.lineWidth = Math.max(1, ts * 0.035)
    for (let k = 0; k < n; k += 3) {
      if (n > 3) { g.beginPath(); trace(g, tx, ty, points, runs[k], runs[k + 1], bx, by) }
      g.lineDashOffset = runs[k + 2] - len
      g.stroke()
    }
    g.setLineDash([])
  }
  g.save()
  g.translate(w.x, w.y)
  g.rotate(len / w.r)
  g.drawImage(wheel, -w.r, -w.r, w.r * 2, w.r * 2)
  g.restore()
  return true
}

export function drawPaintedPumpjack(r, g, X, Y, ts, lvl, font, runs = 0) {
  const frame = art('surface/pumpframe'), beam = art('surface/pumpbeam'), crank = art('surface/crank'), barrel = art('surface/barrel')
  if (!frame || !beam || !crank || !barrel) return false
  const speed = 1.2 + Math.min(3, lvl * 0.15)
  const phase = r.time * speed
  const fw = 2.5 * ts, fh = (fw * frame.height) / frame.width
  const fx = X + 1.5 * ts - fw / 2
  const pivot = { x: X + 1.5 * ts, y: Y - fh + ts * 0.12 }
  // flywheel behind the stand
  const cr = ts * 0.55
  g.save(); g.translate(X + 2.75 * ts, Y - cr - ts * 0.05); g.rotate(phase * 2); g.drawImage(crank, -cr, -cr, cr * 2, cr * 2); g.restore()
  g.drawImage(frame, fx, Y - fh, fw, fh)
  const bw = AT.beam.width * ts, bh = (bw * beam.height) / beam.width
  g.save()
  g.translate(pivot.x, pivot.y)
  g.rotate(Math.sin(phase) * 0.24)
  g.drawImage(beam, -bw * AT.beam.pivotX, -bh * AT.beam.pivotY, bw, bh)
  g.restore()
  // the brass bolt the beam rocks on
  const bolt = art('surface/bolt')
  if (bolt) { const d = ts * 0.46; g.drawImage(bolt, pivot.x - d / 2, pivot.y - d / 2, d, d) }
  const brh = ts * 1.15, brw = (brh * barrel.width) / barrel.height
  const bx = X - 0.55 * ts
  g.drawImage(barrel, bx - brw / 2, Y - brh, brw, brh)
  g.font = `900 ${ts * 0.42}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  // the barrel keeps the count of dives, a running miner in front of it
  const label = String(runs), icon = art('ui/runman')
  const size = ts * (label.length > 2 ? 0.32 : 0.42)
  g.font = `900 ${size}px ${font}`
  const iw = icon ? ts * 0.46 : 0, ih = icon ? (iw * icon.height) / icon.width : 0
  const tw = g.measureText(label).width, left = bx - (iw + tw) / 2, my = Y - brh * 0.5
  if (icon) g.drawImage(icon, left, my - ih / 2, iw, ih)
  g.textAlign = 'left'
  g.lineWidth = ts * 0.12; g.strokeStyle = INK; g.strokeText(label, left + iw, my)
  g.fillStyle = '#fff6e2'; g.fillText(label, left + iw, my)
  return true
}
