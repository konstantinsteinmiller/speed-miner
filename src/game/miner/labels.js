// ─── Floating pickup labels ─────────────────────────────────────────────────
//
// The words that jump out of the ground: chunky toy lettering (thick warm-brown outline, drop shadow, light-to-colour
// fill) with the picked thing's painting beside it, popping in with a grow → overshoot → squash → settle bounce and
// shrinking away. Each label is baked once to its own canvas (outline strokes are expensive per frame), at its largest
// scale so it never goes soft.

const INK = '#3b2416'
const PEAK = 1.34

/** The UI font stack of the current language (the canvas does not inherit CSS). */
let fontFor = { lang: null, stack: '' }
export const uiFont = () => {
  const root = typeof document !== 'undefined' ? document.documentElement : null
  if (!root) return 'sans-serif'
  const lang = root.lang
  if (fontFor.lang !== lang) fontFor = { lang, stack: root.style.getPropertyValue('--app-font-stack') || "'Baloo 2', 'Nunito', system-ui, sans-serif" }
  return fontFor.stack
}

const lighten = (hex, f) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * f))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

const bake = (str, color, px, icon) => {
  const font = `900 ${px}px ${uiFont()}`
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = font
  const tw = Math.ceil(probe.measureText(str).width)
  const stroke = px * 0.28
  const iconSize = icon ? px * 1.55 : 0
  const gap = icon ? px * 0.14 : 0
  const pad = Math.ceil(stroke + px * 0.14)
  const c = document.createElement('canvas')
  c.width = Math.ceil(pad * 2 + iconSize + gap + tw)
  c.height = Math.ceil(pad * 2 + Math.max(px * 1.3, iconSize))
  const g = c.getContext('2d')
  const cy = c.height / 2
  let x = pad
  if (icon) {
    const s = Math.min(iconSize / icon.width, iconSize / icon.height)
    g.save()
    g.shadowColor = 'rgba(30,16,8,0.55)'; g.shadowOffsetY = px * 0.1; g.shadowBlur = px * 0.05
    g.drawImage(icon, x + (iconSize - icon.width * s) / 2, cy - (icon.height * s) / 2, icon.width * s, icon.height * s)
    g.restore()
    x += iconSize + gap
  }
  g.font = font
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.miterLimit = 2
  const ty = cy + px * 0.04
  // the chunky body: the outline drawn once lower as the letter's side, then on top
  g.lineWidth = stroke
  g.strokeStyle = INK; g.fillStyle = INK
  g.strokeText(str, x, ty + px * 0.11); g.fillText(str, x, ty + px * 0.11)
  g.strokeText(str, x, ty)
  const fill = g.createLinearGradient(0, ty - px * 0.5, 0, ty + px * 0.45)
  fill.addColorStop(0, lighten(color, 0.75))
  fill.addColorStop(0.45, lighten(color, 0.2))
  fill.addColorStop(0.55, color)
  fill.addColorStop(1, color)
  g.fillStyle = fill
  g.fillText(str, x, ty)
  return c
}

/** Pop curve over seconds: grow, overshoot, squash back, a small second bounce, rest. Returns [scaleX, scaleY]. */
export const popScale = (t) => {
  const keys = [[0, 0.2, 0.2], [0.11, PEAK, 1.18], [0.2, 0.86, 0.98], [0.29, 1.1, 0.97], [0.38, 0.97, 1.02], [0.46, 1, 1]]
  if (t >= keys[keys.length - 1][0]) return [1, 1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i]
    if (t > t1) continue
    const [t0, x0, y0] = keys[i - 1]
    const k = (t - t0) / (t1 - t0), e = k * k * (3 - 2 * k)
    return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]
  }
  return [1, 1]
}

/** Draw one label (`t` from FX.text) centred on (x, y); `ts` = pixels per tile. */
/**
 * Where a label of width `w` may be centred: on screen, and (a badge beside the rig, `pinned`) off the Surface / Last Dash
 * buttons that stand on the right edge of an upright screen, so "FULL" is never hidden behind them.
 */
export const RAIL_SHARE = 0.215
export const labelCenterX = (x, w, cw, ch, pinned) => {
  const rail = pinned && ch > cw ? cw * RAIL_SHARE : 0
  return Math.max(w / 2 + 4, Math.min(cw - w / 2 - 4 - rail, x))
}

export const drawLabel = (g, label, x, y, ts, reduced, alpha = 1, pinned = false) => {
  const px = Math.max(12, Math.round(label.size * ts * 1.04))
  if (!label.canvas || label.px !== px) {
    label.px = px
    label.canvas = bake(label.str, label.color, Math.round(px * PEAK), label.icon)
  }
  const c = label.canvas
  const left = label.life - label.t
  const out = Math.min(1, left / 0.24) // the goodbye: a little swell, then shrink away
  let [sx, sy] = reduced ? [1, 1] : popScale(label.t)
  if (!reduced && out < 1) { const k = out > 0.7 ? 1 + (1 - out) * 0.5 : out / 0.7 * 1.15; sx *= k; sy *= k }
  const tilt = reduced ? 0 : label.tilt * Math.max(0, 1 - label.t / 0.5) * Math.cos(label.t * 22)
  const cw = g.canvas.width
  const fit = Math.min(1, (cw * 0.9) / (c.width / PEAK)) // a long name never runs off a narrow screen
  const w = (c.width / PEAK) * fit, h = (c.height / PEAK) * fit
  const cx = labelCenterX(x, w, cw, g.canvas.height, pinned)
  const cyy = pinned ? y : Math.max(h / 2 + g.canvas.height * (g.canvas.height > cw ? 0.24 : 0.11), y) // never up behind the HUD or off the top
  g.save()
  g.translate(cx, cyy)
  g.globalAlpha = Math.min(1, out * 1.6) * alpha
  if (label.burst && !reduced) sunburst(g, Math.max(w, h * 3) * 0.62 * Math.min(1, label.t / 0.18), label.t)
  g.rotate(tilt)
  g.scale(sx, sy)
  g.drawImage(c, -w / 2, -h / 2, w, h)
  g.restore()
}

/** Turning rays and a few sparkles behind a big find. */
const sunburst = (g, r, t) => {
  if (r <= 0) return
  g.save()
  g.rotate(t * 1.6)
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, r)
  grad.addColorStop(0, 'rgba(255,238,150,0.85)')
  grad.addColorStop(1, 'rgba(255,196,60,0)')
  g.fillStyle = grad
  g.beginPath()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    g.moveTo(0, 0)
    g.arc(0, 0, r, a, a + Math.PI / 18)
  }
  g.fill()
  g.fillStyle = '#fff6c8'
  for (let i = 0; i < 6; i++) {
    const a = i * 1.7 + t * 2, d = r * (0.55 + 0.35 * ((t * 1.3 + i * 0.37) % 1)), s = r * 0.035
    const px = Math.cos(a) * d, py = Math.sin(a) * d
    g.beginPath()
    g.moveTo(px, py - s * 2); g.lineTo(px + s * 0.55, py - s * 0.55); g.lineTo(px + s * 2, py); g.lineTo(px + s * 0.55, py + s * 0.55)
    g.lineTo(px, py + s * 2); g.lineTo(px - s * 0.55, py + s * 0.55); g.lineTo(px - s * 2, py); g.lineTo(px - s * 0.55, py - s * 0.55)
    g.fill()
  }
  g.restore()
}
