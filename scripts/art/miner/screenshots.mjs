/**
 * Store screenshots (roadmap #Screen-1) into promotion/screenshots/, 1920x1080.
 *   node scripts/art/miner/screenshots.mjs [url] [name …]     with a dev server running (default http://localhost:3055)
 * 01 is the workshop with the whole interface; the bore scenes are clean (no interface, no canvas text). The scenes are
 * staged: a save, a depth, a bore head, finds and (for the stone level) a carved cave. Everything drawn is the game.
 */
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const out = join(root, 'promotion', 'screenshots')
mkdirSync(out, { recursive: true })
const [url = 'http://localhost:3055', ...only] = process.argv.slice(2)

/** Runs in the page: stage the scene `name` on the live game. */
const stage = async (name) => {
  const [{ default: index }, config, dwarf] = await Promise.all([
    import('/src/game/miner/art-index.json?import'), import('/src/game/miner/config.js'), import('/src/game/miner/dwarf.js')
  ])
  const { T, ORE_INDEX, MACHINES } = config
  const game = window.__game.game, s = game.state
  s.moonSeen = true
  await game.loadTier(Object.keys(index.default ?? index))
  if (game.preview > 0) game.endMoonPreview()
  Object.assign(s, { runs: 24, tut: 15, townIntro: true, money: 18450, best: 372, bestEver: 372, shards: 0, relics: ['ammonite', 'coin', 'gear', 'fern', 'ring', 'pickaxe'] })
  s.boost.giftDay = ''
  Object.assign(s.levels, { drill: 14, engine: 9, tank: 11, cargo: 12, rig: 3 })
  s.machines = ['driller', 'magnet', 'laser']
  if (name === 'workshop') {
    s.machine = 'magnet'
    game.enterShop()
    return
  }

  const SCENES = {
    // `anchor`: where the drill stands, as a share of the height from the top
    earth: { planet: 0, depth: 7, head: 'driller', zoom: 1.15, anchor: 0.32 },
    moon: { planet: 1, depth: 1.6, head: 'laser', zoom: 1.0, anchor: 0.57 },
    'stone-cave': { planet: 0, depth: 128, head: 'magnet', zoom: 0.78, anchor: 0.24 },
    'dwarf-town': { planet: 0, depth: 121, head: 'blaster', zoom: 1.3, anchor: 0.34 }
  }
  const o = SCENES[name]
  s.prestige = o.planet
  s.machine = o.head
  if (!s.machines.includes(o.head)) s.machines.push(o.head)
  game.enterShop()
  game.startRun()
  const run = game.run
  run.m = run.st.machine = MACHINES.find((m) => m.id === o.head)
  run.W = run.m.w
  game.r.baseTs *= o.zoom
  game.r.ts = game.r.baseTs

  const cx = Math.floor(run.x), cy = Math.floor(o.depth)
  const put = (x, y, kind, ore) => {
    game.world.setTile(x, y, kind)
    if (ore) game.world.chunk(x, y).ore[x & 31] = ORE_INDEX[ore]
  }
  const cluster = (x, y, ore, n = 5) => [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1], [2, 1], [1, 2], [0, 2]].slice(0, n).forEach(([ax, ay]) => put(x + ax, y + ay, ore === 'chest' ? T.CHEST : ore === 'fuel' ? T.FUEL : ore === 'time' ? T.TIME : T.ORE, ['chest', 'fuel', 'time'].includes(ore) ? undefined : ore))

  // the shaft the drill came down
  for (let y = 0; y <= cy; y++) put(cx, y, T.EMPTY)
  run.y = o.depth
  run.maxDepth = o.depth
  run.path = [{ x: run.x, y: -0.9 }, { x: run.x, y: o.depth }]
  game.drillPos = { x: run.x, y: o.depth }
  game.runZone = config.zoneIndexAt(o.depth)

  if (name === 'earth') {
    cluster(cx - 6, cy + 1, 'coal', 6); cluster(cx + 3, cy + 1, 'copper', 6); cluster(cx - 2, cy + 3, 'gold', 8)
    cluster(cx + 6, cy + 3, 'iron', 4); cluster(cx - 8, cy + 3, 'copper', 4); cluster(cx + 2, cy + 5, 'fuel', 1)
  } else if (name === 'moon') {
    cluster(cx - 5, cy + 1, 'moonstone', 6); cluster(cx + 3, cy + 1, 'helium', 8); cluster(cx - 8, cy + 3, 'helium', 4)
    cluster(cx + 6, cy + 4, 'moonstone', 5); cluster(cx - 2, cy + 5, 'moonstone', 3)
  } else if (name === 'stone-cave') {
    // a wide, ragged cavern under the drill, with ledges, side pockets and a way down
    const blobs = [[-1, 4.4, 7, 2.2], [-8, 5.4, 3.4, 2], [6, 3.6, 3.6, 1.6], [4, 7, 4.5, 1.7], [-11, 2.8, 2.4, 1.4], [11, 6, 3, 1.8], [-4, 8, 3, 1.4]]
    for (let y = cy + 1; y < cy + 12; y++) {
      for (let x = cx - 16; x <= cx + 16; x++) {
        const dy = y - cy
        if (blobs.some(([bx, by, rx, ry]) => ((x - cx - bx) / rx) ** 2 + ((dy - by) / ry) ** 2 + Math.sin(x * 2.3 + y * 1.7) * 0.12 < 1)) put(x, y, T.EMPTY)
      }
    }
    cluster(cx - 5, cy - 1, 'gold', 5); cluster(cx + 3, cy, 'amethyst', 6); cluster(cx - 8, cy + 5, 'diamond', 6)
    cluster(cx + 8, cy + 2, 'sapphire', 5); cluster(cx - 3, cy + 5, 'ruby', 4); cluster(cx + 3, cy + 6, 'emerald', 6)
    cluster(cx - 1, cy + 7, 'diamond', 4); cluster(cx + 10, cy + 6, 'gold', 6); cluster(cx - 12, cy + 4, 'ruby', 3)
    cluster(cx + 11, cy + 4, 'chest', 1); cluster(cx - 12, cy + 1, 'amethyst', 4); cluster(cx + 5, cy - 2, 'silver', 4)
  } else if (name === 'dwarf-town') {
    game.world.plantTown(dwarf.townBox(cx - 12, cy + 1))
    game.world.town.intro = true
    game.townArt = true
    cluster(cx + 5, cy - 3, 'gold', 5); cluster(cx - 7, cy - 2, 'amethyst', 4)
  }
  const follow = game.r.follow.bind(game.r)
  game.r.follow = (x, y, _a, dt, snap) => follow(x, y, o.anchor, dt, snap)
  game.r.follow(run.x, run.y, o.anchor, 1, true)
  game.getSteer = () => {
    run.fuel = run.st.fuelMax
    return null
  }
  // the cave is looked at from above, and the Moon's surface must stay in the picture: the drill hangs where it is
  if (name === 'stone-cave' || name === 'moon') game.baseSpeed = 0
  game.fx.flash = 0
}

const SHOTS = [
  { file: '01-workshop-hud', scene: 'workshop', hud: true, size: [1280, 720, 1.5], wait: 6500 },
  { file: '02-earth', scene: 'earth', size: [960, 540, 2], wait: 750 },
  { file: '03-stone-cave', scene: 'stone-cave', size: [960, 540, 2], wait: 650 },
  { file: '04-moon', scene: 'moon', size: [960, 540, 2], wait: 800 },
  { file: '05-dwarf-town', scene: 'dwarf-town', size: [960, 540, 2], wait: 900, text: true }
]

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
for (const shot of SHOTS.filter((x) => !only.length || only.includes(x.scene))) {
  const [width, height, deviceScaleFactor] = shot.size
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, locale: 'en-US' })
  const page = await context.newPage()
  await page.addInitScript((hud) => {
    localStorage.setItem('user_language', 'en')
    if (!hud) CanvasRenderingContext2D.prototype.fillText = CanvasRenderingContext2D.prototype.strokeText = () => {}
  }, !!(shot.hud || shot.text)) // (the dwarfs' shouts are part of that picture)
  await page.goto(`${url}/?darkguard=off#/`)
  if (!(await page.title()).includes('Speed Miner')) throw new Error(`${url} is not Speed Miner`)
  await page.waitForFunction(() => window.__game && !window.__game.game.held && !window.__game.game.host.isPaused(), null, { timeout: 120_000 })
  await page.evaluate(stage, shot.scene)
  if (!shot.hud) await page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas.miner-canvas { visibility: visible !important }' })
  await page.waitForTimeout(shot.wait)
  await page.screenshot({ path: join(out, `${shot.file}.png`) })
  console.log(`${shot.file}.png`)
  await context.close()
}
await browser.close()
