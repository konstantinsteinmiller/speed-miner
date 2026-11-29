/**
 * Store art from the painted plates: the CrazyGames cover sizes with the painted logo (and a clean copy without it),
 * and the home-screen icons.
 *   node scripts/art/miner/covers.mjs
 */
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAINTED_DIR } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const plate = (id) => ['png', 'jpg', 'webp'].map((e) => join(root, PAINTED_DIR, `${id}.${e}`)).find(existsSync)
const out = join(root, 'art', 'covers')
mkdirSync(out, { recursive: true })

// logo placement as fractions: width of the cover, and the centre of the logo (never in the top-left corner)
const COVERS = [
  { id: 'cover-landscape', w: 1920, h: 1080, logo: { w: 0.4, x: 0.23, y: 0.36 } },
  { id: 'cover-portrait', w: 800, h: 1200, logo: { w: 0.8, x: 0.5, y: 0.14 } },
  { id: 'cover-square', w: 800, h: 800, logo: { w: 0.66, x: 0.5, y: 0.15 } }
]

const logo = join(root, 'public/images/art/brand/logo.webp')
for (const c of COVERS) {
  const src = plate(c.id)
  if (!src) { console.log(`${c.id}: not painted yet`); continue }
  const base = await sharp(src).resize(c.w, c.h, { fit: 'cover', position: 'attention', kernel: 'lanczos3' }).toBuffer()
  const name = `speed-miner-${c.w}x${c.h}`
  await sharp(base).png().toFile(join(out, `${name}-clean.png`))
  const mark = await sharp(logo).resize({ width: Math.round(c.w * c.logo.w), kernel: 'lanczos3' }).toBuffer()
  const m = await sharp(mark).metadata()
  const pad = Math.round(c.w * 0.03)
  const shadow = await sharp(mark).ensureAlpha().linear([0, 0, 0, 0.55], [20, 10, 4, 0]).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(pad / 3).toBuffer()
  const left = Math.round(c.w * c.logo.x - m.width / 2), top = Math.max(pad, Math.round(c.h * c.logo.y - m.height / 2))
  await sharp(base).composite([{ input: shadow, left: left - pad, top: top - pad + Math.round(pad / 2) }, { input: mark, left, top }]).png().toFile(join(out, `${name}.png`))
  console.log(`${name}: written (with and without logo)`)
}

const icon = plate('app-icon')
if (icon) {
  for (const size of [192, 512]) await sharp(icon).resize(size, size, { fit: 'cover', kernel: 'lanczos3' }).png({ palette: true, quality: 90 }).toFile(join(root, 'public/images/brand', `icon-${size}.png`))
  console.log('home-screen icons: 192, 512')
}
