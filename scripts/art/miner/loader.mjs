/**
 * Builds the loading screen's art and writes it into index.html:
 *   • a MINIATURE player rig composed from the painted parts, small enough to inline (it is there from the first byte),
 *   • the backdrop, compressed to public/images/brand/loader-bg.webp, plus a tiny inlined blur of it that holds the
 *     frame until the file arrives.
 *   node scripts/art/miner/loader.mjs
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAINTED_DIR } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const art = (k) => join(root, 'public/images/art', `${k}.webp`)

// the same layout the game draws (paintedSprites.js drawPaintedRig), in its units
const S = 2.1
const X0 = -30, Y0 = -58, W = 60, H = 100
const fit = async (key, cx, cy, w, h, { flip = false, top = false } = {}) => {
  let img = sharp(art(key)).resize(Math.round(w * S), Math.round(h * S), { fit: 'inside' })
  if (flip) img = img.flop()
  const { data, info } = await img.png().toBuffer({ resolveWithObject: true })
  return { input: data, left: Math.round((cx - X0) * S - info.width / 2), top: Math.round((cy - Y0) * S - (top ? 0 : info.height / 2)) }
}
const layers = [
  await fit('rig/vent', -21.5, -22, 15, 15),
  await fit('rig/vent', 21.5, -22, 15, 15, { flip: true }),
  await fit('rig/hull', 0, -30, 46, 54),
  await fit('rig/window', 0, -27.4, 23, 23),
  await fit('head/driller', 0, 4, 34, 36, { top: true }),
  await fit('rig/deck', 0, 1, 50, 17)
]
const rig = await sharp({ create: { width: Math.round(W * S), height: Math.round(H * S), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(layers).png().toBuffer()
const rigWebp = await sharp(rig).webp({ quality: 72, alphaQuality: 80, effort: 6 }).toBuffer()

const src = ['png', 'jpg', 'webp'].map((e) => join(root, PAINTED_DIR, `loader-bg.${e}`)).find(existsSync)
if (!src) throw new Error('loader-bg is not painted yet')
const bg = join(root, 'public/images/brand/loader-bg.webp')
await sharp(src).resize({ width: 1280, kernel: 'lanczos3' }).sharpen({ sigma: 0.7 }).webp({ quality: 62, effort: 6 }).toFile(bg) // (inlined into index.html: keep it small)
const lqip = await sharp(src).resize({ width: 40 }).blur(1).webp({ quality: 50 }).toBuffer()

const rigUri = `data:image/webp;base64,${rigWebp.toString('base64')}`
const miner = (i) => `<div class="ls-miner ls-m${i}"><i class="ls-shaft"></i><i class="ls-chip"></i><i class="ls-chip"></i><i class="ls-chip"></i><b class="ls-rig"></b></div>`
const markup = `<!-- loader:start (written by scripts/art/miner/loader.mjs) -->
<style>#loader-scene .ls-rig{display:block;position:relative;aspect-ratio:${Math.round(W * S)}/${Math.round(H * S)};background:url(${rigUri}) center/contain no-repeat}</style>
<div id="loader-scene" aria-hidden="true" style="background-image:url(data:image/webp;base64,${lqip.toString('base64')})">
  <img class="ls-bg" src="/images/brand/loader-bg.webp" alt="" fetchpriority="high">
  ${miner(1)}${miner(2)}${miner(3)}
  <div class="ls-shade"></div>
</div>
<!-- loader:end -->`

const htmlPath = join(root, 'index.html')
let html = readFileSync(htmlPath, 'utf8')
if (html.includes('<!-- loader:start')) html = html.replace(/<!-- loader:start[\s\S]*<!-- loader:end -->/, () => markup)
else html = html.replace('<div id="static-splash"', () => `${markup}\n<div id="static-splash"`)
writeFileSync(htmlPath, html)
console.log(`rig ${(rigWebp.length / 1024).toFixed(1)} KB inline, blur ${(lqip.length / 1024).toFixed(1)} KB inline, backdrop ${(statSync(bg).size / 1024).toFixed(0)} KB`)
