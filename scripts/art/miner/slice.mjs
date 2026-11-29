/**
 * Cuts the painted production sheets (sheets.mjs) into public/images/art/<kind>/<name>.webp and writes the index the
 * engine imports (so it never requests a file that does not exist — a 404 is a broken build in a portal's QA).
 *
 *   node scripts/art/miner/slice.mjs [sheet ...] [--debug]
 *
 * GRID sheets: key the magenta ground, find the drawings, give each cell its name. A missing cell FAILS loudly.
 * TEXTURE sheets: make the square seamless (cross-fade with its half-shifted self) and re-encode.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHEETS, OUT_DIR, INDEX_FILE, PAINTED_DIR } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SHARP_ROOT = process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid')
const sharp = createRequire(join(SHARP_ROOT, 'package.json'))('sharp')
sharp.concurrency(2)

const args = process.argv.slice(2)
const debug = args.includes('--debug')
const only = args.filter((a) => !a.startsWith('--'))
const source = (id) => ['png', 'jpg', 'jpeg', 'webp'].map((e) => join(root, PAINTED_DIR, `${id}.${e}`)).find(existsSync)

/** Foreground alpha from the distance to the key colour #FF00FF (violet and red paint stay solid). */
const alphaOf = (r, g, b) => {
  const far = Math.max(0, Math.min(1, (Math.hypot(255 - r, g, 255 - b) - 80) / 55))
  // a painter also lays lighter magenta cards and pink glows behind things: bright, red and blue alike, green far below
  if (r < 170 || b < 150 || Math.abs(r - b) > 85) return far
  const m = Math.min(r, b) - g
  // hot pink never belongs to the art (the prompts forbid it), so a very bright pink halo is cut harder
  const [lo, span] = r > 205 ? [45, 30] : [75, 35]
  return Math.min(far, 1 - Math.max(0, Math.min(1, (m - lo) / span)))
}

async function sliceTexture(sheet, src) {
  const W = sheet.maxW
  const { data } = await sharp(src).resize(W, W, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const band = W * 0.14
  // take out slow brightness drift (a painted light patch would repeat as a visible grid): divide by a blurred copy
  const low = await sharp(data, { raw: { width: W, height: W, channels: 3 } }).greyscale().blur(W / 14).raw().toBuffer({ resolveWithObject: true })
  const step = low.info.channels
  let mean = 0
  for (let i = 0; i < W * W; i++) mean += low.data[i * step]
  mean /= W * W
  for (let i = 0; i < W * W; i++) {
    const k = 1 + (mean / Math.max(1, low.data[i * step]) - 1) * 0.85
    for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.min(255, Math.round(data[i * 3 + c] * k))
  }
  const blend = (inp, axis) => {
    const out = Buffer.alloc(inp.length)
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = axis === 0 ? x : y
      const t = Math.min(1, Math.min(p, W - 1 - p) / band)
      const w = t * t * (3 - 2 * t)
      const sx = axis === 0 ? (x + (W >> 1)) % W : x, sy = axis === 1 ? (y + (W >> 1)) % W : y
      const a = (y * W + x) * 3, b = (sy * W + sx) * 3
      for (let c = 0; c < 3; c++) out[a + c] = Math.round(inp[a + c] * w + inp[b + c] * (1 - w))
    }
    return out
  }
  const seamless = blend(blend(data, 0), 1)
  // calm the background: pull every pixel a quarter of the way to the average colour, so the collectibles read
  const avg = [0, 0, 0]
  for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) avg[c] += seamless[i * 3 + c] / (W * W)
  for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) seamless[i * 3 + c] = Math.round(seamless[i * 3 + c] * 0.74 + avg[c] * 0.26)
  const dir = join(root, OUT_DIR, sheet.kind)
  mkdirSync(dir, { recursive: true })
  await sharp(seamless, { raw: { width: W, height: W, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile(join(dir, `${sheet.name}.webp`))
  console.log(`${sheet.id}: seamless texture ${W}x${W}`)
  return { [`${sheet.kind}/${sheet.name}`]: { w: W, h: W } }
}

/** A parallax strip: key the magenta, trim the empty sky, then mirror it so it repeats with no seam. */
async function sliceStrip(sheet, src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  let top = H
  const filled = new Array(H).fill(0)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4
    const a = alphaOf(data[i], data[i + 1], data[i + 2])
    if (a < 1) { const m = Math.min(data[i], data[i + 2]) - data[i + 1]; if (a > 0 && m > 0) { data[i] -= m * 0.9; data[i + 2] -= m * 0.9 } }
    const cast = Math.min(data[i], data[i + 2]) - data[i + 1]
    if (cast > 12) { data[i] -= cast * 0.95; data[i + 2] -= cast * 0.95 }
    data[i + 3] = Math.round((cast > 55 ? a * Math.max(0, 1 - (cast - 55) / 60) : a) * 255)
    if (a > 0.5) { filled[y]++; if (y < top) top = y }
  }
  // a painter often floats the layer above an empty band: cut at the lowest row that is still mostly solid
  let bottom = H - 1
  while (bottom > top && filled[bottom] < W * 0.6) bottom--
  const h = bottom + 1 - top
  const out = Buffer.from(data.subarray(top * W * 4, (top + h) * W * 4))
  const dir = join(root, OUT_DIR, sheet.kind)
  mkdirSync(dir, { recursive: true })
  const k = sheet.scale ?? 1.75
  const tw = Math.round(W * k), th = Math.round(h * k)
  await sharp(out, { raw: { width: W, height: h, channels: 4 } }).resize(tw, th, { kernel: 'lanczos3' }).sharpen({ sigma: 1, m1: 1, m2: 2.2 })
    .webp({ quality: 82, alphaQuality: 92, effort: 6 }).toFile(join(dir, `${sheet.name}.webp`))
  console.log(`${sheet.id}: strip ${tw}x${th}`)
  return { [`${sheet.kind}/${sheet.name}`]: { w: tw, h: th } }
}

async function sliceBackdrop(sheet, src) {
  const dir = join(root, OUT_DIR, sheet.kind)
  mkdirSync(dir, { recursive: true })
  const { width, height } = await sharp(src).resize({ width: sheet.maxW }).webp({ quality: 80, effort: 6 }).toFile(join(dir, `${sheet.name}.webp`))
  console.log(`${sheet.id}: backdrop ${width}x${height}`)
  return { [`${sheet.kind}/${sheet.name}`]: { w: width, h: height } }
}

/**
 * A painter sometimes lays a flat card (a darker pink, a grey) behind a drawing. Such a card is a solid rectangle whose
 * four corners share one colour: flood from its edge through that colour and key it out.
 */
function removeCards(data, alpha, W, H) {
  const seen = new Uint8Array(W * H)
  const boxes = []
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || alpha[s] < 0.5) continue
    const st = [s]; seen[s] = 1
    let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0
    while (st.length) {
      const p = st.pop(), x = p % W, y = (p / W) | 0
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < W * H && !seen[q] && alpha[q] >= 0.5) { seen[q] = 1; st.push(q) }
    }
    if (n > W * H * 0.04 && n > (x1 - x0) * (y1 - y0) * 0.85) boxes.push({ x0, y0, x1, y1 }) // rectangle-like
  }
  for (const b of boxes) {
    const at = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]] }
    const corners = [at(b.x0 + 6, b.y0 + 6), at(b.x1 - 6, b.y0 + 6), at(b.x0 + 6, b.y1 - 6), at(b.x1 - 6, b.y1 - 6)]
    const c = corners[0]
    const near = (v, t) => Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]) < t
    if (!corners.every((v) => near(v, 28))) continue
    const done = new Uint8Array(W * H), st = []
    for (let x = b.x0; x <= b.x1; x++) st.push(b.y0 * W + x, b.y1 * W + x)
    for (let y = b.y0; y <= b.y1; y++) st.push(y * W + b.x0, y * W + b.x1)
    while (st.length) {
      const p = st.pop()
      if (p < 0 || p >= W * H || done[p]) continue
      done[p] = 1
      const x = p % W, y = (p / W) | 0
      if (alpha[p] >= 0.5 && !near(at(x, y), 34)) continue
      alpha[p] = 0
      if (x > b.x0) st.push(p - 1)
      if (x < b.x1) st.push(p + 1)
      if (y > b.y0) st.push(p - W)
      if (y < b.y1) st.push(p + W)
    }
  }
}

/** A test for "inside the convex hull of the dark pixels" within a drawing's box. */
function hullOf(data, W, box) {
  const pts = []
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
    const i = (y * W + x) * 4
    if (data[i] < 90 && data[i + 1] < 62 && data[i + 2] < 55) pts.push([x, y])
  }
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p) } h.pop(); return h }
  const poly = [...half(pts), ...half([...pts].reverse())]
  return (x, y) => poly.length > 2 && poly.every((a, i) => cross(a, poly[(i + 1) % poly.length], [x, y]) >= 0)
}

async function sliceGrid(sheet, src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const alpha = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) alpha[i] = alphaOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
  if (sheet.cardAt) {
    // the painter put every drawing on a flat card: key that colour (sampled at `cardAt`) like a second ground
    const i = (sheet.cardAt[1] * W + sheet.cardAt[0]) * 4
    const c = [data[i], data[i + 1], data[i + 2]]
    for (let p = 0; p < W * H; p++) {
      const d = Math.hypot(data[p * 4] - c[0], data[p * 4 + 1] - c[1], data[p * 4 + 2] - c[2])
      alpha[p] = Math.min(alpha[p], Math.max(0, Math.min(1, (d - 22) / 16)))
    }
    // and the card's own thin rim, where it meets the magenta
    const near = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(255 - data[(y * W + x) * 4], data[(y * W + x) * 4 + 1], 255 - data[(y * W + x) * 4 + 2]) < 60) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const q = (y + dy) * W + x + dx; if (q >= 0 && q < W * H) near[q] = 1 }
    for (let p = 0; p < W * H; p++) if (near[p]) alpha[p] = Math.min(alpha[p], Math.hypot(data[p * 4] - c[0], data[p * 4 + 1] - c[1], data[p * 4 + 2] - c[2]) < 110 ? 0 : 1)
  }
  if (!sheet.keepCard) removeCards(data, alpha, W, H)
  const label = new Int32Array(W * H).fill(-1)
  const comps = []
  const stack = new Int32Array(W * H)
  for (let s = 0; s < W * H; s++) {
    if (alpha[s] < 0.5 || label[s] >= 0) continue
    const id = comps.length
    let sp = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0
    stack[sp++] = s; label[s] = id
    while (sp) {
      const p = stack[--sp], x = p % W, y = (p / W) | 0
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const q = ny * W + nx
        if (label[q] < 0 && alpha[q] >= 0.5) { label[q] = id; stack[sp++] = q }
      }
    }
    comps.push({ id, n, x0, y0, x1, y1 })
  }
  // captions a painter adds anyway: small blobs lined up with several other small blobs are letters
  const small = (c) => (c.y1 - c.y0) < H * 0.055 && (c.x1 - c.x0) < W * 0.16
  const midY = (c) => (c.y0 + c.y1) / 2
  const crumbs = comps.filter((c) => c.n >= 12 && small(c))
  const letters = new Set(sheet.keepText ? [] : crumbs.filter((c) => crumbs.filter((o) => o !== c && Math.abs(midY(o) - midY(c)) < H * 0.014 && Math.abs(o.x0 - c.x0) < W * 0.07).length >= 3))
  // floor shadows a painter lays under running figures (wide, very flat): they would lift the feet off the ground
  const shadow = (c) => sheet.noShadows && (c.y1 - c.y0) < H * 0.03 && (c.x1 - c.x0) > W * 0.04
  const parts = comps.filter((c) => c.n >= W * H * 0.00006 && !letters.has(c) && !shadow(c))
  const rows = sheet.rows.length, cols = sheet.rows[0].length
  const cells = new Map()
  for (const c of parts) {
    const col = Math.min(cols - 1, Math.floor(((c.x0 + c.x1) / 2 / W) * cols))
    const row = Math.min(rows - 1, Math.floor(((c.y0 + c.y1) / 2 / H) * rows))
    const key = row * cols + col
    const cell = cells.get(key)
    if (!cell) cells.set(key, { ...c, members: [c.id] })
    else { cell.x0 = Math.min(cell.x0, c.x0); cell.y0 = Math.min(cell.y0, c.y0); cell.x1 = Math.max(cell.x1, c.x1); cell.y1 = Math.max(cell.y1, c.y1); cell.n += c.n; cell.members.push(c.id) }
  }
  const dir = join(root, OUT_DIR, sheet.kind)
  mkdirSync(dir, { recursive: true })
  const meta = {}
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const name = sheet.rows[r][i]
    if (!name) continue
    const c = cells.get(r * cols + i)
    if (!c || c.n < W * H * 0.002) throw new Error(`${sheet.id}: no drawing in row ${r + 1}, column ${i + 1} (${name}) — refusing to guess`)
    const mem = new Set(c.members)
    // a pale, convex thing (a diamond): inside the hull of its dark outline nothing is background, whatever its colour
    const solid = sheet.solid?.includes(name) ? hullOf(data, W, c) : null
    const x0 = Math.max(0, c.x0 - 2), y0 = Math.max(0, c.y0 - 2), x1 = Math.min(W - 1, c.x1 + 2), y1 = Math.min(H - 1, c.y1 + 2)
    const w = x1 - x0 + 1, h = y1 - y0 + 1
    const buf = Buffer.alloc(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y0 + y) * W + (x0 + x), o = (y * w + x) * 4
      let a = alpha[p]
      if (label[p] >= 0 && !mem.has(label[p])) a = 0 // a neighbour's pixel
      if (solid && solid(x0 + x, y0 + y) && !(data[p * 4] > 140 && data[p * 4 + 2] > 140 && data[p * 4 + 1] < 110)) a = 1
      let red = data[p * 4], g = data[p * 4 + 1], b = data[p * 4 + 2]
      // de-fringe: take the magenta cast off every pixel within 3 px of the ground (violet paint further in stays)
      let rim = a < 1
      for (let dy = -3; dy <= 3 && !rim; dy += 3) for (let dx = -3; dx <= 3 && !rim; dx += 3) {
        const q = (y0 + y + dy) * W + (x0 + x + dx)
        if (q >= 0 && q < W * H && alpha[q] < 0.5) rim = true
      }
      if (a > 0 && rim) { const m = Math.min(red, b) - g; if (m > 0) { red -= m * 0.92; b -= m * 0.92 } }
      buf[o] = Math.max(0, red); buf[o + 1] = g; buf[o + 2] = Math.max(0, b); buf[o + 3] = Math.round(a * 255)
    }
    const scale = Math.min(1, sheet.maxH / h)
    const tw = Math.max(1, Math.round(w * scale)), th = Math.max(1, Math.round(h * scale))
    let out = sharp(buf, { raw: { width: w, height: h, channels: 4 } }).resize(tw, th, { kernel: 'lanczos3' })
    if (sheet.upscale) {
      // seen larger than it was painted: enlarge once with a good filter, sharpen the ink, and tighten the soft rim
      const big = await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
        .resize(Math.round(w * sheet.upscale), Math.round(h * sheet.upscale), { kernel: 'lanczos3' })
        .sharpen({ sigma: 1.4, m1: 1.1, m2: 2.6 }).raw().toBuffer({ resolveWithObject: true })
      for (let i = 3; i < big.data.length; i += 4) { const a = Math.max(0, Math.min(1, (big.data[i] / 255 - 0.3) / 0.4)); big.data[i] = Math.round(a * a * (3 - 2 * a) * 255) }
      const bw = big.info.width, bh = big.info.height
      await sharp(big.data, { raw: { width: bw, height: bh, channels: 4 } }).webp({ quality: 84, alphaQuality: 95, effort: 6 }).toFile(join(dir, `${name}.webp`))
      meta[`${sheet.kind}/${name}`] = { w: bw, h: bh }
      continue
    }
    if (sheet.maxH >= 400) out = out.sharpen({ sigma: 0.8, m1: 0.8, m2: 2 }) // big scenery is seen large: keep its inked edges crisp
    await out.webp({ quality: 88, alphaQuality: 95, effort: 5 }).toFile(join(dir, `${name}.webp`))
    meta[`${sheet.kind}/${name}`] = { w: tw, h: th }
  }
  if (debug) {
    mkdirSync(join(root, 'art-sheets', 'debug'), { recursive: true })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${[...cells.values()].map((c) => `<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="none" stroke="#00ff00" stroke-width="3"/>`).join('')}</svg>`
    await sharp(src).composite([{ input: Buffer.from(svg) }]).png().toFile(join(root, 'art-sheets', 'debug', `${sheet.id}.png`))
  }
  console.log(`${sheet.id}: ${Object.keys(meta).length} sprites`)
  return meta
}

const indexPath = join(root, INDEX_FILE)
const meta = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : {}
let failed = 0
for (const sheet of SHEETS) {
  if (only.length && !only.includes(sheet.id)) continue
  if (sheet.mode === 'plate') continue // store art: covers.mjs composes it
  const src = source(sheet.id)
  if (!src) { if (only.length) console.log(`${sheet.id}: not painted yet`); continue }
  const cut = { texture: sliceTexture, strip: sliceStrip, backdrop: sliceBackdrop }[sheet.mode] ?? sliceGrid
  try { Object.assign(meta, await cut(sheet, src)) }
  catch (e) { failed++; console.error(e.message) }
}
writeFileSync(indexPath, JSON.stringify(meta, null, 1) + '\n')
console.log(`index: ${Object.keys(meta).length} sprites${failed ? `, ${failed} sheet(s) FAILED` : ''}`)
process.exit(failed ? 1 : 0)
