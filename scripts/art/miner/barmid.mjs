/**
 * Seamless middle slices of the painted bar fillings, for fills that must look right at any width: the middle of the
 * capsule (no end caps), followed by its mirror image, so it tiles without a seam. The round ends are CSS.
 *   node scripts/art/miner/barmid.mjs      (after slice.mjs barfills)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INDEX_FILE } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const index = JSON.parse(readFileSync(join(root, INDEX_FILE), 'utf8'))

for (const name of ['bar-gold', 'bar-blue']) {
  const src = join(root, 'public/images/art/ui', `${name}.webp`)
  const { width, height } = await sharp(src).metadata()
  // the middle half, without the painted outline's top and bottom rows (the CSS draws the rim)
  const cut = { left: Math.round(width * 0.22), top: Math.round(height * 0.12), width: Math.round(width * 0.36), height: Math.round(height * 0.76) }
  const half = await sharp(src).extract(cut).flatten({ background: '#6a3a10' }).png().toBuffer()
  const flop = await sharp(half).flop().png().toBuffer()
  await sharp({ create: { width: cut.width * 2, height: cut.height, channels: 3, background: '#000' } })
    .composite([{ input: half, left: 0, top: 0 }, { input: flop, left: cut.width, top: 0 }])
    .webp({ quality: 86, effort: 6 }).toFile(join(root, 'public/images/art/ui', `${name}-mid.webp`))
  index[`ui/${name}-mid`] = { w: cut.width * 2, h: cut.height }
  console.log(`${name}-mid ${cut.width * 2}x${cut.height}`)
}
writeFileSync(join(root, INDEX_FILE), JSON.stringify(index, null, 1) + '\n')
