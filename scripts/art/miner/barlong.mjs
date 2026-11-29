/**
 * The options slider's LONG filling. The three painted strips are laid end to end (soft joins) into one very long bar
 * with the first strip's round left end, so the slider shows it at its own proportions and simply cuts it off at the
 * knob: nothing is stretched, at any width or value.
 *
 *   node scripts/art/miner/barlong.mjs      (after slice.mjs sliderfill)  → public/images/art/ui/bar-long.webp
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INDEX_FILE } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
sharp.cache(false) // or Windows keeps the strips open and they cannot be removed afterwards
const index = JSON.parse(readFileSync(join(root, INDEX_FILE), 'utf8'))
const file = (n) => join(root, 'public/images/art/ui', `${n}.webp`)
const H = 64, JOIN = 48
const STRIPS = ['long-a', 'long-b', 'long-c']

const pieces = []
for (const [i, name] of STRIPS.entries()) {
  const { width, height } = await sharp(file(name)).metadata()
  // without the painted outline (the CSS draws the rim) and without the capsule's ends, save for the first left end
  const top = Math.round(height * 0.1), tall = height - top * 2
  const left = i === 0 ? Math.round(height * 0.12) : Math.round(height * 0.75)
  const cut = { left, top, width: width - left - Math.round(height * 0.75), height: tall }
  const buf = await sharp(file(name)).extract(cut).flatten({ background: '#e8920c' }).resize({ height: H }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // a soft left edge, so each strip fades in over the end of the one before it
  if (i > 0) for (let y = 0; y < H; y++) for (let x = 0; x < JOIN; x++) buf.data[(y * buf.info.width + x) * 4 + 3] = Math.round((x / JOIN) * 255)
  pieces.push({ input: buf.data, raw: { width: buf.info.width, height: H, channels: 4 }, w: buf.info.width })
}
let x = 0
const layers = pieces.map((p, i) => {
  const left = i === 0 ? 0 : x - JOIN
  x = left + p.w
  return { input: p.input, raw: p.raw, left, top: 0 }
})
await sharp({ create: { width: x, height: H, channels: 3, background: '#e8920c' } })
  .composite(layers).webp({ quality: 88, effort: 6 }).toFile(file('bar-long'))
index['ui/bar-long'] = { w: x, h: H }
// the strips were only the raw material
for (const name of STRIPS) { rmSync(file(name)); delete index[`ui/${name}`] }
writeFileSync(join(root, INDEX_FILE), JSON.stringify(index, null, 1) + '\n')
console.log(`bar-long ${x}x${H} (${(x / H).toFixed(1)} : 1)`)
