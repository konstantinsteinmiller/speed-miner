// Cached vs direct terrain under play-like motion: the camera descends smoothly (about 1.5 tiles a second at 60 fps) and drifts sideways, a
// tile is dug every 8 frames. Both variants run the same path on the same world, interleaved, CPU throttled. Reports ms per frame for the whole
// Renderer.draw() including a final readback that waits for the raster.
//   node tools/perf/terrain-bench.mjs <distDir> [--gl gpu|swiftshader] [--throttle 4] [--frames 120] [--reps 4]
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(path.resolve(here, '..', '..', 'package.json'))
const { chromium } = require('playwright-core')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1] }
const dist = path.resolve(argv[0])
const gl = opt('gl', 'gpu')
const throttle = Number(opt('throttle', 4))
const frames = Number(opt('frames', 120))
const reps = Number(opt('reps', 4))
const [vw, vh, dpr] = opt('view', '412x915@2.625').split(/[x@]/).map(Number)

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'
  fs.readFile(path.join(dist, p), (err, data) => { if (err) { res.writeHead(404); res.end(); return } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(data) })
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const args = ['--mute-audio', '--no-first-run']
if (gl === 'swiftshader') args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu')
else args.push('--enable-gpu', '--ignore-gpu-blocklist')
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args })
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })
  await ctx.addInitScript(() => { try { localStorage.setItem('cheat', 'true') } catch {} })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.goto(`http://127.0.0.1:${port}/?tier=0`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__game && window.__game.game && window.__game.game.mode, null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__game.setMoney(1e6) })
  for (let i = 0; i < 40; i++) { const m = await page.evaluate(() => { window.__game.startRun(); return window.__game.mode() }); if (m === 'drill') break; await page.waitForTimeout(500) }
  await page.evaluate(() => {
    const G = window.__game.game, R = G.r, W = G.world, g = R.g
    G.held = 'all'; G.fx.shakeT = 0
    const cache = R.tcache
    window.__tb = (useCache, n, y0) => {
      R.tcache = useCache ? cache : null
      R.camX = G.drillPos.x - R.viewW / 2; R.camY = y0
      const js = []
      const t0 = performance.now()
      for (let f = 0; f < n; f++) {
        R.camY += 0.025; R.camX += Math.sin(f / 30) * 0.01
        if (f % 8 === 0) W.clear(Math.floor(R.camX + R.viewW / 2 + Math.sin(f)), Math.floor(R.camY + R.viewH * 0.4))
        const t = performance.now(); R.draw(G, 0); js.push(performance.now() - t)
      }
      g.getImageData(0, 0, 1, 1)
      const wall = (performance.now() - t0) / n
      R.tcache = cache
      js.sort((a, b) => a - b)
      return { wall, js50: js[Math.floor(n / 2)], js95: js[Math.floor(n * 0.95)] }
    }
  })
  const rows = { cached: [], direct: [] }
  for (let r = 0; r < reps; r++) for (const [name, use] of [['direct', false], ['cached', true], ['direct', false], ['cached', true]]) {
    rows[name].push(await page.evaluate(([u, n, y]) => window.__tb(u, n, y), [use, frames, 40 + r * 40]))
  }
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
  const agg = (k) => ({ wall: med(rows[k].map((x) => x.wall)), js50: med(rows[k].map((x) => x.js50)), js95: med(rows[k].map((x) => x.js95)) })
  const A = agg('direct'), B = agg('cached')
  console.log(`gl=${gl} throttle=${throttle} frames=${frames} reps=${reps}  (ms per frame; wall includes the raster wait)`)
  console.log(`direct  wall ${A.wall.toFixed(1)}  draw-JS p50 ${A.js50.toFixed(1)}  p95 ${A.js95.toFixed(1)}`)
  console.log(`cached  wall ${B.wall.toFixed(1)}  draw-JS p50 ${B.js50.toFixed(1)}  p95 ${B.js95.toFixed(1)}`)
  console.log(`change  wall ${((B.wall / A.wall - 1) * 100).toFixed(0)}%  draw-JS p50 ${((B.js50 / A.js50 - 1) * 100).toFixed(0)}%  p95 ${((B.js95 / A.js95 - 1) * 100).toFixed(0)}%`)
  console.log('raw wall direct', rows.direct.map((x) => x.wall.toFixed(0)).join(' '), '| cached', rows.cached.map((x) => x.wall.toFixed(0)).join(' '))
  await ctx.close()
} finally { await browser.close(); server.close() }
