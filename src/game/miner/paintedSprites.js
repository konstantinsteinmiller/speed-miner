// Puts the paintings over the code-drawn sprite set (sprites.js) and draws the painted player rig.

import { ORES, RELICS, ZONES } from './config.js'
import { art, drawFit, tintImage } from './art.js'

const OBJ = 192
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

const sprite = (img, { size = 0.92, flip = false, rot = 0, under = null } = {}) => {
  const c = cv(OBJ), g = c.getContext('2d')
  under?.(g)
  g.translate(OBJ / 2, OBJ / 2)
  g.rotate(rot)
  if (flip) g.scale(-1, 1)
  drawFit(g, img, 0, 0, OBJ * size, OBJ * size)
  return c
}

const glow = (g) => {
  const gr = g.createRadialGradient(OBJ / 2, OBJ / 2, 6, OBJ / 2, OBJ / 2, OBJ / 2)
  gr.addColorStop(0, 'rgba(255,236,150,0.9)'); gr.addColorStop(0.55, 'rgba(255,200,80,0.35)'); gr.addColorStop(1, 'rgba(255,200,80,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, OBJ, OBJ)
}

/** The painted ground of a zone (null while unpainted), tinted for a planet or a surface biome. */
export const paintedGround = (zi, tint = null, amount = 0, dark = 0) => {
  const img = art(`ground/${ZONES[zi].id}`)
  if (!img) return null
  const c = cv(img.width), g = c.getContext('2d')
  g.drawImage(img, 0, 0)
  if (tint && amount > 0) {
    g.globalCompositeOperation = 'color'; g.globalAlpha = Math.min(1, amount * 1.4); g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  if (dark > 0) { g.fillStyle = `rgba(12,7,4,${dark})`; g.fillRect(0, 0, c.width, c.height) }
  c.pxPerTile = img.width / 8 // one texture covers 8 tiles
  return c
}

/** Replace every code-drawn sprite that has a painting. */
export function applyPaint(sp) {
  ORES.forEach((o, i) => {
    const img = art(`ore/${o.id}`)
    if (!img) return
    sp.ore[i] = [sprite(img), sprite(img, { flip: true }), sprite(img, { rot: 0.28, size: 0.86 })]
    const icon = cv(112)
    drawFit(icon.getContext('2d'), img, 56, 56, 108, 108)
    sp.oreIcon[i] = icon
  })
  const boulder = art('block/boulder')
  if (boulder) {
    sp.boulder = ZONES.map((z) => {
      const t = tintImage('block/boulder', z.base, 0.35)
      return [sprite(t, { size: 1 }), sprite(t, { size: 1, flip: true }), sprite(t, { size: 0.94, rot: 0.2 })]
    })
  }
  for (const k of ['fuel', 'gas', 'chest']) { const img = art(`block/${k}`); if (img) sp[k] = sprite(img) }
  RELICS.forEach((r, i) => { const img = art(`relic/${r.id}`); if (img) sp.relic[i] = sprite(img, { size: 0.66, under: glow }) })
  ZONES.forEach((_, zi) => {
    const ground = paintedGround(zi)
    if (!ground) return
    sp.ground[zi] = ground
    sp.wall[zi] = paintedGround(zi, null, 0, 0.62)
  })
  return sp
}

// ─── the player rig ──────────────────────────────────────────────────────────
//
// Units: 44 = one tile, origin = the drill position (as drawMachine). Layers, back to front: side vents, hull, porthole
// window, platform deck, drill head. Paint jobs tint the hull only.

export const rigReady = (machine) => !!(art('rig/hull') && art('rig/deck') && (art(`head/${machine}`) || art('head/driller')))

const HEAD = { driller: [34, 36], tunnel: [58, 34], magnet: [38, 38], laser: [24, 40], blaster: [40, 36], crusher: [82, 40] }
const DECK_W = { tunnel: 74, crusher: 84 }

/** The bits' points on each head painting, in the painting's pixels (the laser's: the middle of its muzzle hole). */
const TIPS = { driller: [[98, 317]], tunnel: [[107, 294], [264, 296]], magnet: [[99, 317]], laser: [[73, 279]], blaster: [[116, 309]], crusher: [[29, 286], [180, 317], [330, 286]] }
/**
 * The tunnel cutter bores two tiles, so its two cones are painted apart (one over each tile) under a widened collar:
 * `cut` splits the painting between the cones, `collar` is where the cones begin, `spread` the tips' distance from the
 * middle in rig units.
 */
const TWIN = { cut: 185, collar: 98, spread: 18 }

/** Scale and left edge of every drawn piece of a head: `x(px)` maps a painting column to rig units. */
const headPlace = (machine, w, h) => {
  const [hw, hh] = HEAD[machine]
  if (machine !== 'tunnel') {
    const s = Math.min(hw / w, hh / h)
    return { s, x: (px) => (px - w / 2) * s }
  }
  const s = 40 / h
  const [a, b] = TIPS.tunnel
  return { s, twin: true, left: -TWIN.spread - a[0] * s, right: TWIN.spread - (b[0] - TWIN.cut) * s, x: (px) => (px < TWIN.cut ? -TWIN.spread + (px - a[0]) * s : TWIN.spread + (px - b[0]) * s) }
}

/** Where the bits end, in rig units (x right, y down from the rig's centre); the head hangs from y = 4. */
export function headTips(machine) {
  const name = HEAD[machine] ? machine : 'driller'
  const img = art(`head/${name}`) ?? art('head/driller')
  if (!img) return [[0, 40]]
  const at = headPlace(name, img.width, img.height)
  return TIPS[name].map(([px, py]) => [at.x(px), 4 + py * at.s])
}

/**
 * Compressed air blasting out of the side tube: a cone of white that spreads and fades, streaks racing along it, a
 * shock ring at the mouth and cloud puffs blown off its far end. `side` -1 = left tube, 1 = right tube (rig units).
 */
const jet = (g, side, thrust, time) => {
  const x0 = side * 30, y0 = -22, len = 20 + 22 * thrust
  g.save()
  g.translate(x0, y0)
  g.scale(side, 1) // now +x points away from the rig
  const cone = g.createLinearGradient(0, 0, len, 0)
  cone.addColorStop(0, 'rgba(255,255,255,0.95)')
  cone.addColorStop(0.35, 'rgba(214,240,255,0.6)')
  cone.addColorStop(1, 'rgba(214,240,255,0)')
  const wob = Math.sin(time * 47) * 1.1
  g.fillStyle = cone
  g.beginPath()
  g.moveTo(0, -3)
  g.quadraticCurveTo(len * 0.55, -6 - wob, len, -10 - wob)
  g.quadraticCurveTo(len * 1.08, 0, len, 10 + wob)
  g.quadraticCurveTo(len * 0.55, 6 + wob, 0, 3)
  g.closePath()
  g.fill()
  g.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const u = (time * (3.2 + (i % 3) * 0.7) + i * 0.37) % 1
    const spread = ((i / 6) - 0.5) * 2
    const x = 2 + u * len * 1.1, y = spread * (2.5 + u * 8)
    g.strokeStyle = `rgba(255,255,255,${(1 - u) * 0.95})`
    g.lineWidth = 0.7 + (1 - u) * 1.1
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5 + 6 * thrust, y + spread * 2); g.stroke()
  }
  // the pressure ring at the mouth
  const ring = (time * 7) % 1
  g.strokeStyle = `rgba(255,255,255,${(1 - ring) * 0.8})`
  g.lineWidth = 1.2
  g.beginPath(); g.ellipse(2 + ring * 9, 0, 1.2 + ring * 2, 3 + ring * 6, 0, 0, 7); g.stroke()
  for (let i = 0; i < 4; i++) {
    const u = (time * 2.3 + i * 0.25) % 1
    g.fillStyle = `rgba(240,250,255,${(1 - u) * 0.55})`
    g.beginPath(); g.arc(len * (0.7 + u * 0.75), Math.sin(i * 2.4) * (3 + u * 9) - u * 4, 1.6 + u * 4.2, 0, 7); g.fill()
  }
  g.restore()
}

/** `o`: { machine, body (hull tint or null), spin (radians), turning, vent: -1 | 0 | 1 (the side that is firing), time } */
export function drawPaintedRig(g, o) {
  const machine = HEAD[o.machine] ? o.machine : 'driller'
  const deckW = DECK_W[machine] ?? 50
  const vent = art('rig/vent')
  if (vent) {
    for (const side of [-1, 1]) {
      const firing = o.vent === side
      const kick = firing ? 1.6 + Math.sin(o.time * 40) * 1.2 : 0
      g.save()
      g.translate(side * (21.5 + kick), -22)
      if (side > 0) g.scale(-1, 1) // the painting points left
      drawFit(g, vent, 0, 0, 15, 15)
      g.restore()
    }
  }
  if (o.vent) jet(g, o.vent, o.thrust ?? 1, o.time)
  // measured on the paintings: the hull is drawn 35.5 × 54, its porthole sits 55 % down and is 60 % of the width
  const hull = o.body ? tintImage('rig/hull', o.body) : art('rig/hull')
  drawFit(g, hull, 0, -30, 46, 54)
  const win = art('rig/window')
  if (win) drawFit(g, win, 0, -27.4, 23, 23)
  const head = art(`head/${machine}`) ?? art('head/driller')
  const place = headPlace(machine, head.width, head.height)
  // the boring animation: a sheet of frames baked from the painting (scripts/art/miner/drillanim.mjs)
  const sheet = o.turning ? art(`headanim/${machine}`) : null
  let src = head, sx = 0
  if (sheet) {
    const n = Math.round(sheet.width / head.width) || 1
    src = sheet
    sx = (Math.floor((((o.spin * 0.16) % 1) + 1) % 1 * n) % n) * head.width
  }
  const W = head.width, H = head.height, s = place.s
  if (place.twin) {
    // the cones apart, then the one collar across both
    const top = TWIN.collar
    g.drawImage(src, sx, top, TWIN.cut, H - top, place.left, 4 + top * s, TWIN.cut * s, (H - top) * s)
    g.drawImage(src, sx + TWIN.cut, top, W - TWIN.cut, H - top, place.right, 4 + top * s, (W - TWIN.cut) * s, (H - top) * s)
    const edge = place.right + (W - TWIN.cut) * s
    g.drawImage(head, 0, 0, W, top + 1, place.left, 4, edge - place.left, (top + 1) * s)
  } else g.drawImage(src, sx, 0, W, H, (-W * s) / 2, 4, W * s, H * s)
  drawFit(g, art('rig/deck'), 0, 1, deckW, 17)
}
