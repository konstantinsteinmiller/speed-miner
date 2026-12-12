/**
 * The loading bar's pieces, small enough for the very first seconds (roadmap #loading-1), written to
 * public/images/brand: the wooden frame, the rock the drill bores through, the spinning drill pointing right (the
 * game's own boring frames, turned), and the diamond at the end.
 *   node scripts/art/miner/loadbar.mjs
 */
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const art = (k) => join(root, 'public/images/art', `${k}.webp`)
const out = (n) => join(root, 'public/images/brand', `load-${n}.webp`)
// sized for a high-density phone (the bar is up to 400 css px wide), never beyond what was painted
const webp = { quality: 80, alphaQuality: 90, effort: 6 }

// a phone at 3x draws the bar ~1000-1200 device px wide: upscale here with lanczos + unsharp rather than leave the
// browser to stretch a 760 px picture bilinearly (that read soft on a phone)
await sharp(art('load/frame')).resize({ width: 1216, kernel: 'lanczos3' }).sharpen({ sigma: 1.2, m1: 1, m2: 2.6 }).webp(webp).toFile(out('frame'))
await sharp(art('load/stone')).resize({ width: 1216, kernel: 'lanczos3' }).sharpen({ sigma: 1.2, m1: 1, m2: 2.6 }).webp(webp).toFile(out('stone'))
await sharp(art('load/gem')).resize({ width: 300, kernel: 'lanczos3' }).sharpen({ sigma: 0.8, m1: 0.8, m2: 2 }).webp(webp).toFile(out('gem'))

// eight boring frames, each turned a quarter so the bit points right
const sheet = await sharp(art('headanim/driller')).metadata()
const fw = sheet.width / 8, frames = []
let w = 0, h = 0
for (let i = 0; i < 8; i++) {
  const upright = await sharp(art('headanim/driller')).extract({ left: i * fw, top: 0, width: fw, height: sheet.height }).png().toBuffer()
  const turned = await sharp(upright).rotate(270).resize({ height: 128 }).png().toBuffer({ resolveWithObject: true })
  w = turned.info.width; h = turned.info.height
  frames.push(turned.data)
}
await sharp({ create: { width: w * 8, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(frames.map((input, i) => ({ input, left: i * w, top: 0 }))).webp(webp).toFile(out('head'))

// ── what carries the drill: the miner's capsule on a platform on a crawler track (wheels are separate, they spin) ──
// canvas units 190 x 112, written at twice that
const U = 3
const part = async (key, w, h) => sharp(art(key)).resize(Math.round(w * U), Math.round(h * U), { fit: 'fill' }).png().toBuffer()
const put = (input, x, y) => ({ input, left: Math.round(x * U), top: Math.round(y * U) })
await sharp({ create: { width: 190 * U, height: 112 * U, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    put(await part('rig/hull', 48, 56), 24, 0),
    put(await part('rig/window', 25, 25), 35.5, 20),
    put(await part('rig/deck', 112, 20), 10, 45),
    put(await part('load/track', 150, 61), 0, 51)
  ]).sharpen({ sigma: 0.9, m1: 0.9, m2: 2 }).webp(webp).toFile(out('tank'))
await sharp(art('load/cog')).resize({ width: 96 }).webp(webp).toFile(out('cog'))

// where the dark slot sits inside the frame (fractions), for the page's CSS
const { data, info } = await sharp(out('frame')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const dark = (x, y) => { const i = (y * info.width + x) * 4; return data[i + 3] > 200 && data[i] < 75 && data[i + 1] < 45 && data[i + 2] < 35 }
const mx = info.width >> 1, my = info.height >> 1
let l = mx, r = mx, t = my, b = my
while (dark(l - 1, my)) l--
while (dark(r + 1, my)) r++
while (dark(mx, t - 1)) t--
while (dark(mx, b + 1)) b++
console.log({ frame: [info.width, info.height], slot: { left: (l / info.width * 100).toFixed(1), right: ((info.width - r) / info.width * 100).toFixed(1), top: (t / info.height * 100).toFixed(1), bottom: ((info.height - b) / info.height * 100).toFixed(1) }, headFrame: [w, h] })
