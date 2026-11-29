// ─── Easter egg: the hidden dwarf town ──────────────────────────────────────
//
// Off to the right of the rig, in the stone layer, there is a cavern with a little town in it. A player who drills
// into it finds painted houses, walking dwarfs and treasure carts. The drill eats the buildings tile by tile; a house
// that loses most of itself comes down with a puff and pays out (once a day), and the dwarfs run about in a fine panic.
// Only on Earth. The world generator asks `townTile` for every tile it makes.

import { SPAWN_X, T } from './config.js'
import { art } from './art.js'
import { uiFont } from './labels.js'

/** A cavern, in tiles: [x0, x1) × [y0, y1); row y1 - 1 is its floor. */
export const townBox = (x0, y0) => ({ x0, x1: x0 + 24, y0, y1: y0 + 9 })
/** Where the hidden town lies when a world has one by itself. */
export const TOWN = townBox(SPAWN_X + 13, 122)
const floorOf = (box) => box.y1 - 1

/** Buildings: left column (from x0), width, height, painting. They stand on the floor. */
const PLAN = [
  { k: 'lamp', x: 1, w: 1, h: 3 },
  { k: 'house-a', x: 2, w: 3, h: 3 },
  { k: 'cart', x: 5, w: 2, h: 2 },
  { k: 'house-b', x: 7, w: 2, h: 4 },
  { k: 'hall', x: 10, w: 5, h: 4 },
  { k: 'lamp', x: 15, w: 1, h: 3 },
  { k: 'forge', x: 16, w: 3, h: 3 },
  { k: 'house-a', x: 19, w: 3, h: 3 },
  { k: 'cart', x: 22, w: 2, h: 2 }
]

const buildingAt = (box, x, y) => {
  const dx = x - box.x0, floor = floorOf(box)
  return PLAN.findIndex((b) => dx >= b.x && dx < b.x + b.w && y >= floor - b.h && y < floor)
}

/** The generator's question: what is at (x, y)? null = not the town's business. */
export const townTile = (x, y, box = TOWN) => {
  if (x < box.x0 || x >= box.x1 || y < box.y0 || y >= box.y1) return null
  if (y === floorOf(box)) return T.SOLID
  return buildingAt(box, x, y) >= 0 ? T.TOWN : T.EMPTY
}

const newDwarf = (i, box) => ({ x: box.x0 + 1.5 + i * 3.1, dir: i % 2 ? 1 : -1, say: 0, talk: 0, line: '', speed: 0.5 + (i % 3) * 0.18, kind: ['walk', 'pick', 'walk', 'cheer', 'elder', 'walk', 'pick'][i % 7], phase: i * 0.7, panic: 0, hop: 0 })

/** A shouting speech bubble (spiky, red for the swearing), painted once per line and size and then only stamped. */
const bubbles = new Map()
const bubbleSprite = (line, px) => {
  const key = `${px}|${line}`
  let c = bubbles.get(key)
  if (c) return c
  c = document.createElement('canvas')
  const g = c.getContext('2d')
  const font = `900 ${px}px ${uiFont()}`
  g.font = font
  const w = g.measureText(line).width + px * 1.1, h = px * 1.9
  c.width = Math.ceil(w * 1.3); c.height = Math.ceil(h * 1.3)
  g.translate(c.width / 2, c.height / 2)
  g.beginPath()
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = i % 2 ? 1 : 1.22
    g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (w / 2) * r, Math.sin(a) * (h / 2) * r)
  }
  g.closePath()
  g.fillStyle = '#fff6e2'; g.strokeStyle = '#3b2416'; g.lineWidth = Math.max(2, px * 0.14); g.lineJoin = 'round'
  g.fill(); g.stroke()
  g.font = font
  g.fillStyle = /[@#$%]/.test(line) ? '#c0281c' : '#3b2416'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(line, 0, px * 0.05)
  if (bubbles.size > 40) bubbles.clear()
  bubbles.set(key, c)
  return c
}
/** The lettering size, from the tile size of the NORMAL view: the camera zooms out during the find and back. */
const bubblePx = (base) => Math.max(12, Math.round((base * 0.27) / 4) * 4)
const bubble = (g, line, x, y, ts, base, left) => {
  const px = bubblePx(base)
  const img = bubbleSprite(line, px)
  const zoom = ts / base
  const pop = Math.min(1, 0.5 + (1.6 - left) * 2.4)
  const w = img.width * pop * zoom, h = img.height * pop * zoom
  g.drawImage(img, x + Math.sin(left * 40) * ts * 0.015 - w / 2, y - (px * zoom * 0.95) - h / 2, w, h)
}
const GRAWLIX = ['@#$%&!', '#*@!!', '%&#@?!', '$!@#!']

/** The cave painting, shrunk once to roughly the size it is shown at (scaling the 2048 px original every frame costs). */
let caveCache = null
const caveAt = (img, width) => {
  const want = Math.min(img.width, Math.ceil(width / 256) * 256)
  // built once at the normal view and kept through the zoom out and back (a rebuild mid-zoom is a visible hitch)
  if (!caveCache || caveCache.src !== img || caveCache.c.width < want * 0.66 || caveCache.c.width > want * 2.5) {
    const c = document.createElement('canvas')
    c.width = want; c.height = Math.round((img.height * want) / img.width)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    caveCache = { src: img, c }
  }
  return caveCache.c
}

/**
 * Get one town painting ready for drawing (decoded, on the graphics card) well before the break-in; call once a frame
 * until it returns false. `g` is the game's own canvas: the dab is covered by the same frame's background.
 */
let warm = 0
export const warmTownArt = (g, width) => {
  if (warm >= TOWN_ART.length) return false
  const img = art(TOWN_ART[warm])
  if (!img) return true // still on its way: look again next frame
  if (warm === 0) g.drawImage(caveAt(img, width), 0, 0, 2, 2)
  else {
    // also once turned and see-through, as the falling pieces are: the graphics card sets that up on first use
    g.save(); g.globalAlpha = 0.5; g.rotate(0.3); g.drawImage(img, 0, 0, img.width / 3, img.height / 3, 0, 0, 3, 3); g.restore()
    g.drawImage(img, 0, 0, 2, 2)
  }
  warm++
  return warm < TOWN_ART.length
}

export class Town {
  constructor(box = TOWN) {
    this.box = box
    this.dwarfs = Array.from({ length: 7 }, (_, i) => newDwarf(i, box))
    this.down = new Set()
    /** The pieces of houses that are coming apart. */
    this.pieces = []
    this.found = false
    /** Localised shouts (set by the game); mixed with comic swearing. */
    this.shouts = []
  }

  /** Break a building's painting into pieces that fall apart, the upper ones a moment later. */
  collapse(b) {
    const floor = floorOf(this.box), img = art(`dwarf/${b.k}`)
    const w = img ? img.width : 64, h = img ? img.height : 64
    const s = Math.min((b.w + 0.4) / w, (b.h + 0.25) / h) // tiles per painted pixel, as it is drawn standing
    const left = this.box.x0 + b.x + b.w / 2 - (w * s) / 2, top = floor - h * s
    const cols = Math.max(2, Math.round(b.w * 1.4)), rows = Math.max(3, Math.round(b.h * 1.1))
    const sw = w / cols, sh = h / rows
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const out = (c + 0.5) / cols - 0.5
      this.pieces.push({
        img, sx: c * sw, sy: r * sh, sw, sh, w: sw * s, h: sh * s,
        x: left + (c + 0.5) * sw * s, y: top + (r + 0.5) * sh * s,
        vx: out * 3.2 + (Math.random() - 0.5) * 1.4, vy: -Math.random() * 2.6,
        rot: 0, vr: out * 6 + (Math.random() - 0.5) * 4,
        wait: ((rows - 1 - r) / rows) * 0.22 + Math.random() * 0.08, t: 0
      })
    }
  }

  fall(dt) {
    const floor = floorOf(this.box)
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i]
      if (p.wait > 0) { p.wait -= dt; continue }
      p.t += dt
      if (p.t > 2.8) { this.pieces.splice(i, 1); continue }
      p.vy += 14 * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt
      // rubble comes to rest on the cavern floor
      const rest = floor - Math.min(p.w, p.h) * 0.4
      if (p.y > rest) { p.y = rest; p.vy *= -0.22; p.vx *= 0.55; p.vr *= 0.4; if (Math.abs(p.vy) < 0.7) { p.vy = 0; p.vr = 0 } }
    }
  }

  /** Visuals and the wrecking: `world` and the drill position; returns events for the game to celebrate. */
  update(dt, world, drill) {
    const events = [], box = this.box, floor = floorOf(box)
    this.fall(dt)
    const inside = drill.x > box.x0 - 0.5 && drill.x < box.x1 + 0.5 && drill.y > box.y0 - 0.5 && drill.y < box.y1 + 0.5
    if (inside && !this.found) {
      this.found = true
      events.push({ type: 'found' })
      // break-in: EVERY dwarf loses it at once
      this.dwarfs.forEach((d, i) => { d.panic = 999; d.hop = 1; d.dir = d.x < drill.x ? -1 : 1; d.say = i % 2 ? 0 : 0.2 + i * 0.12 })
    }
    PLAN.forEach((b, i) => {
      if (this.down.has(i)) return
      let left = 0
      for (let x = 0; x < b.w; x++) for (let y = 0; y < b.h; y++) if (world.type(box.x0 + b.x + x, floor - 1 - y) === T.TOWN) left++
      // a house is not rock: one bite and the whole thing comes down
      if (left === b.w * b.h) return
      this.down.add(i)
      this.collapse(b)
      for (let x = 0; x < b.w; x++) for (let y = 0; y < b.h; y++) { const tx = box.x0 + b.x + x, ty = floor - 1 - y; if (world.type(tx, ty) === T.TOWN) world.clear(tx, ty) }
      events.push({ type: 'down', kind: b.k, x: box.x0 + b.x + b.w / 2, y: floor - b.h / 2, size: b.w * b.h })
    })
    for (const d of this.dwarfs) {
      d.phase += dt
      if (this.found) {
        // run from the drill, and keep yelling at it
        if (inside && Math.abs(d.x - drill.x) < 3.5) { const away = d.x < drill.x ? -1 : 1; if (away !== d.dir) { d.dir = away; d.hop = 1; events.push({ type: 'squeak', x: d.x, y: floor - 1.2 }) } }
        d.say -= dt
        if (d.say <= 0) {
          const pool = this.shouts.length && Math.random() < 0.55 ? this.shouts : GRAWLIX
          d.line = pool[Math.floor(Math.random() * pool.length)]
          d.talk = 1.1 + Math.random() * 0.5
          d.say = d.talk + 0.4 + Math.random() * 1.6
        }
        d.talk = Math.max(0, d.talk - dt)
      }
      d.hop = Math.max(0, d.hop - dt * 2.4)
      const working = d.panic <= 0 && (d.kind === 'pick' || d.kind === 'cheer')
      if (!working) d.x += d.dir * (d.panic > 0 ? d.speed * 3.4 : d.speed) * dt
      if (d.x < box.x0 + 0.6) { d.x = box.x0 + 0.6; d.dir = 1 }
      if (d.x > box.x1 - 0.6) { d.x = box.x1 - 0.6; d.dir = -1 }
    }
    return events
  }

  /** `base` is the tile size of the normal view (`ts` includes the camera's zoom). */
  draw(g, world, tx, ty, ts, time, base = ts) {
    const box = this.box, floor = floorOf(box)
    const X = tx(box.x0), Y = ty(box.y0), W = (box.x1 - box.x0) * ts, H = (floor - box.y0) * ts
    if (X > g.canvas.width || X + W < 0 || Y > g.canvas.height || Y + H < 0) return
    const cave = art('dwarf/cave')
    g.save()
    g.beginPath(); g.rect(X, Y, W, H + 2); g.clip()
    if (cave) {
      const small = caveAt(cave, W)
      const s = Math.max(W / small.width, H / small.height)
      g.drawImage(small, X + (W - small.width * s) / 2, Y + H - small.height * s, small.width * s, small.height * s)
    } else { g.fillStyle = '#2a1c2e'; g.fillRect(X, Y, W, H) }
    // warm lantern light
    const glow = g.createLinearGradient(0, Y, 0, Y + H)
    glow.addColorStop(0, 'rgba(10,4,12,0.55)'); glow.addColorStop(1, 'rgba(255,170,60,0.08)')
    g.fillStyle = glow; g.fillRect(X, Y, W, H)
    PLAN.forEach((b, i) => {
      if (this.down.has(i)) return
      const img = art(`dwarf/${b.k}`)
      const bw = (b.w + 0.4) * ts, bh = (b.h + 0.25) * ts
      if (img) {
        const s = Math.min(bw / img.width, bh / img.height)
        g.drawImage(img, tx(box.x0 + b.x + b.w / 2) - (img.width * s) / 2, ty(floor) - img.height * s, img.width * s, img.height * s)
      } else { g.fillStyle = '#8d7a6a'; g.fillRect(tx(box.x0 + b.x), ty(floor - b.h), b.w * ts, b.h * ts) }
    })
    for (const p of this.pieces) {
      g.save()
      g.globalAlpha = Math.min(1, (2.8 - p.t) / 0.6)
      g.translate(tx(p.x), ty(p.y))
      g.rotate(p.rot)
      if (p.img) g.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, (-p.w * ts) / 2, (-p.h * ts) / 2, p.w * ts + 1, p.h * ts + 1)
      else { g.fillStyle = '#8d7a6a'; g.fillRect((-p.w * ts) / 2, (-p.h * ts) / 2, p.w * ts, p.h * ts) }
      g.restore()
    }
    for (const d of this.dwarfs) {
      const frame = Math.floor(d.phase * 4) % 2 + 1
      const cap = Math.floor(d.speed * 10) % 2
      // in a panic: the four-beat sprint (the two old poses until it is painted)
      const sprint = d.panic > 0 ? art(`dwarf/${cap ? 'blue' : 'red'}-${(Math.floor(d.phase * 11) % 4) + 1}`) : null
      const key = d.panic > 0 ? `panic-${cap + 1}` : d.kind === 'walk' ? `walk-${frame}` : d.kind === 'pick' ? `pick-${Math.floor(d.phase * 2.2) % 2 + 1}` : d.kind
      const img = sprint ?? art(`dwarf/${key}`)
      // the sprint frames keep one common scale (a flying cap or a leap makes a frame taller, not the dwarf bigger)
      const h = sprint ? ts * 1.4 * (sprint.height / 245) : ts * 1.15
      const bob = sprint ? 0.06 : d.panic > 0 ? 0.18 : 0.05
      const x = tx(d.x), y = ty(floor) - Math.abs(Math.sin(d.phase * (d.panic > 0 ? 14 : 6))) * ts * bob - Math.sin(d.hop * Math.PI) * ts * 0.7
      g.save(); g.translate(x, y)
      if (d.dir < 0) g.scale(-1, 1)
      if (img) { const w = (h * img.width) / img.height; g.drawImage(img, -w / 2, -h, w, h) }
      else { g.fillStyle = '#c0442e'; g.fillRect(-ts * 0.25, -h, ts * 0.5, h) }
      g.restore()
    }
    // the speech bubbles are made one a frame while the town is only coming into view, not all at once at the break-in
    if (!this.found && this.shouts.length) {
      const lines = [...this.shouts, ...GRAWLIX]
      if ((this.warmed ?? 0) < lines.length) { bubbleSprite(lines[this.warmed ?? 0], bubblePx(base)); this.warmed = (this.warmed ?? 0) + 1 }
    }
    for (const d of this.dwarfs) if (d.talk > 0 && d.line) bubble(g, d.line, tx(d.x), ty(floor) - ts * 1.35, ts, base, d.talk)
    // drifting motes in the lantern light
    g.fillStyle = 'rgba(255,214,120,0.55)'
    for (let i = 0; i < 24; i++) {
      const px = X + ((i * 97.3 + time * 11 * (1 + (i % 3))) % W), py = Y + H * (0.15 + ((i * 37) % 70) / 100) + Math.sin(time + i) * ts * 0.2
      g.fillRect(px, py, 2.5, 2.5)
    }
    g.restore()
  }
}

/** Every painting the town uses (fetched when the drill gets near its depth). */
export const TOWN_ART = ['cave', 'house-a', 'house-b', 'forge', 'hall', 'cart', 'lamp', 'walk-1', 'walk-2', 'pick-1', 'pick-2', 'panic-1', 'panic-2', 'cheer', 'elder', 'red-1', 'red-2', 'red-3', 'red-4', 'blue-1', 'blue-2', 'blue-3', 'blue-4'].map((k) => `dwarf/${k}`)
