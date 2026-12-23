// ─── Painted art (style A, "Toy Diorama Gouache") ───────────────────────────
//
// Every painting is a drop-in over the code drawing: `art(key)` is null until the file is both listed in
// art-index.json (written by scripts/art/miner/slice.mjs) and decoded, so a missing painting keeps the drawing and no
// portal build ever requests a file that does not exist.

import index from './art-index.json'
import { prependBaseUrl } from '@/utils/function'

const images = new Map()
const pending = new Map()
/** Switch the painted layer off (dev A/B: ?art=0). */
const OFF = typeof location !== 'undefined' && /[?&]art=0\b/.test(location.search)

export const hasArt = (key) => !OFF && !!index[key]
export const artUrl = (key) => (hasArt(key) ? prependBaseUrl(`images/art/${key}.webp`) : null)
/** A world's painted postcard (planet/<id>peek), or null while it has none. */
export const postcard = (planetId) => artUrl(`planet/${planetId}peek`)
export const art = (key) => images.get(key) ?? null
export const artKeys = () => (OFF ? [] : Object.keys(index))

const load = (key) => {
  if (images.has(key) || !hasArt(key)) return Promise.resolve()
  let p = pending.get(key)
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image()
      // decoded before it is used, so a painting arriving mid-run does not cost a frame
      img.onload = () => { const done = () => { images.set(key, img); resolve() }; (img.decode ? img.decode() : Promise.resolve()).then(done, done) }
      img.onerror = () => resolve()
      img.src = artUrl(key)
    })
    pending.set(key, p)
  }
  return p
}

/** Load these paintings; `onEach(share)` hears how far along they are (0..1), for the loading bar. */
export const loadArt = (keys, onEach) => {
  let done = 0
  return Promise.all(keys.map((key) => load(key).then(() => { onEach?.(++done / keys.length) })))
}

/** Draw `img` centred inside a box, keeping its proportions. */
export const drawFit = (g, img, cx, cy, w, h) => {
  const s = Math.min(w / img.width, h / img.height)
  g.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s)
}

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

/** A copy of `img` recoloured to `color` (hue and saturation only), alpha untouched. */
const tinted = new Map()
export const tintImage = (key, color, amount = 1) => {
  const img = art(key)
  if (!img) return null
  if (!color) return img
  const id = `${key}|${color}|${amount}`
  let c = tinted.get(id)
  if (!c) {
    c = cv(img.width, img.height)
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0)
    g.globalCompositeOperation = 'color'
    g.globalAlpha = amount
    g.fillStyle = color
    g.fillRect(0, 0, c.width, c.height)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(img, 0, 0)
    tinted.set(id, c)
  }
  return c
}
