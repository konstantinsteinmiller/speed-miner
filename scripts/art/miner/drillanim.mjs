/**
 * The drill heads' BORING animation, baked as sprite sheets from the painted heads.
 *
 * A spiral drill that turns looks like its thread running down the cone, and one thread pitch later it looks the same
 * again. So frame i shows, in every row of the cone, the painted row i/N of a pitch higher up, stretched to this row's
 * width (the cone's silhouette never changes). The mounting collar at the top stays still.
 *
 *   node scripts/art/miner/drillanim.mjs     → public/images/art/headanim/<head>.webp (8 frames side by side)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INDEX_FILE } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const FRAMES = 8
// the laser head is a pipe, not a spiral: nothing on it turns, so it has no sheet
const HEADS = ['driller', 'tunnel', 'magnet', 'blaster', 'crusher']
/** Where the turning part starts (share of the height): below the collar / magnet / dynamite. */
const BODY = { driller: 0.26, tunnel: 0.34, magnet: 0.5, blaster: 0.42, crusher: 0.34 }

const index = JSON.parse(readFileSync(join(root, INDEX_FILE), 'utf8'))
mkdirSync(join(root, 'public/images/art/headanim'), { recursive: true })

for (const name of HEADS) {
  const { data, info } = await sharp(join(root, 'public/images/art/head', `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const top = Math.round(H * BODY[name])
  // the opaque runs of every row (a multi-cone head has several)
  const runs = []
  for (let y = 0; y < H; y++) {
    const r = []
    let from = -1
    for (let x = 0; x <= W; x++) {
      const on = x < W && data[(y * W + x) * 4 + 3] > 90
      if (on && from < 0) from = x
      if (!on && from >= 0) { if (x - from > 3) r.push([from, x - 1]); from = -1 }
    }
    runs.push(r)
  }
  // the thread's pitch: the vertical shift at which the brightness down the middle repeats best
  const lum = []
  for (let y = top; y < H; y++) {
    const r = runs[y].reduce((a, b) => (!a || b[1] - b[0] > a[1] - a[0] ? b : a), null)
    if (!r) { lum.push(0); continue }
    let s = 0, n = 0
    const mid = (r[0] + r[1]) / 2, half = (r[1] - r[0]) * 0.18
    for (let x = Math.round(mid - half); x <= mid + half; x++) { const i = (y * W + x) * 4; s += data[i] + data[i + 1] + data[i + 2]; n++ }
    lum.push(n ? s / n : 0)
  }
  const mean = lum.reduce((a, b) => a + b, 0) / lum.length
  let pitch = Math.round(lum.length * 0.2), best = -Infinity
  for (let lag = Math.round(lum.length * 0.11); lag <= lum.length * 0.36; lag++) {
    let c = 0
    for (let i = 0; i + lag < lum.length; i++) c += (lum[i] - mean) * (lum[i + lag] - mean)
    c /= lum.length - lag
    if (c > best) { best = c; pitch = lag }
  }
  const sheet = Buffer.alloc(W * FRAMES * H * 4)
  const sample = (x, y, o) => {
    const x0 = Math.max(0, Math.min(W - 1, Math.floor(x))), x1 = Math.min(W - 1, x0 + 1)
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(y))), y1 = Math.min(H - 1, y0 + 1)
    const fx = x - x0, fy = y - y0
    for (let c = 0; c < 4; c++) {
      const a = data[(y0 * W + x0) * 4 + c] * (1 - fx) + data[(y0 * W + x1) * 4 + c] * fx
      const b = data[(y1 * W + x0) * 4 + c] * (1 - fx) + data[(y1 * W + x1) * 4 + c] * fx
      sheet[o + c] = Math.round(a * (1 - fy) + b * fy)
    }
  }
  for (let f = 0; f < FRAMES; f++) {
    const shift = (f / FRAMES) * pitch
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W * FRAMES + f * W + x) * 4
        const here = data.subarray((y * W + x) * 4, (y * W + x) * 4 + 4)
        sheet.set(here, o)
        if (y < top || here[3] < 90) continue // the collar, and the silhouette's soft edge, stay
        const ri = runs[y].findIndex((r) => x >= r[0] && x <= r[1])
        if (ri < 0) continue
        // the same place one shift higher; near the top of the body, a whole pitch lower looks identical
        let sy = y - shift
        if (sy < top) sy += pitch
        const src = runs[Math.round(sy)]
        if (!src?.length) continue
        const run = runs[y][ri]
        const from = src[Math.min(ri, src.length - 1)]
        const u = (x - run[0]) / Math.max(1, run[1] - run[0])
        // keep the inked outline where it is: only the inside turns
        const edge = Math.min(x - run[0], run[1] - x)
        if (edge < 4) continue
        sample(from[0] + u * (from[1] - from[0]), sy, o)
        sheet[o + 3] = here[3]
      }
    }
  }
  await sharp(sheet, { raw: { width: W * FRAMES, height: H, channels: 4 } }).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(join(root, 'public/images/art/headanim', `${name}.webp`))
  index[`headanim/${name}`] = { w: W * FRAMES, h: H, frames: FRAMES }
  console.log(`${name}: ${FRAMES} frames of ${W}x${H}, thread pitch ${pitch}px`)
}
writeFileSync(join(root, INDEX_FILE), JSON.stringify(index, null, 1) + '\n')
