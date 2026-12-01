// Proves the terrain cache paints exactly what painting straight onto the screen does: scroll the camera over a real world in odd
// steps (up, down, left, right, jumps), dig tiles on the way, and after every step compare the cached frame with a direct frame, pixel
// by pixel. Also writes one screenshot of the cached frame (for the sharpness probe).
//   node tools/perf/terrain-verify.mjs <distDir> [--view 412x915@2.625] [--steps 80] [--shot file.png]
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
const [vw, vh, dpr] = opt('view', '412x915@2.625').split(/[x@]/).map(Number)
const steps = Number(opt('steps', 80))
const shot = opt('shot', '')

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'
  fs.readFile(path.join(dist, p), (err, data) => { if (err) { res.writeHead(404); res.end(); return } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(data) })
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--no-first-run', '--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })
  await ctx.addInitScript(() => { try { localStorage.setItem('cheat', 'true') } catch {} })
  const page = await ctx.newPage()
  await page.goto(`http://127.0.0.1:${port}/?tier=0`, { waitUntil: 'load' })
  const title = await page.title()
  await page.waitForFunction(() => window.__game && window.__game.game && window.__game.game.mode, null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__game.setMoney(1e6) })
  for (let i = 0; i < 40; i++) { const m = await page.evaluate(() => { window.__game.startRun(); return window.__game.mode() }); if (m === 'drill') break; await page.waitForTimeout(500) }
  const res = await page.evaluate(async (steps) => {
    const G = window.__game.game, R = G.r, W = G.world, g = R.g
    G.held = 'all' // nothing moves on its own; this script drives the camera and the world
    const rnd = (() => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } })()
    const px = () => g.getImageData(0, 0, R.W, R.H).data
    const cache = R.tcache
    const out = { big: 0, title: document.title, ts: R.ts, canvas: [R.W, R.H], steps: 0, worst: 0, bad: [], cachedMs: [], directMs: [], hasCache: !!cache, paintedBoxes: 0 }
    if (!cache) return out // (the original build: no cache, nothing to compare; only the screenshot below)
    G.fx.shakeT = 0; Math.random = () => 0.5; // (no jitter: both frames must be the same picture)
    let cx = R.camX, cy = Math.max(3, R.camY)
    const plan = []
    for (let i = 0; i < steps; i++) {
      // mostly down and sideways in small odd steps, now and then back up, now and then a long jump
      const r = rnd()
      if (r < 0.06) plan.push([(rnd() - 0.5) * 60, (rnd() - 0.2) * 80])
      else plan.push([(rnd() - 0.5) * 1.7, (rnd() - 0.35) * 1.9])
    }
    for (const [dx, dy] of plan) {
      cx += dx; cy = Math.max(0, cy + dy)
      R.camX = cx; R.camY = cy
      // dig a few tiles inside the view, some at its borders
      const n = (rnd() * 4) | 0
      for (let k = 0; k < n; k++) {
        const x = Math.floor(R.camX + rnd() * R.viewW), y = Math.floor(R.camY + rnd() * R.viewH)
        if (y > 0) W.clear(x, y)
      }
      R.tcache = cache; let t = performance.now(); R.draw(G, 0); g.getImageData(0, 0, 1, 1); out.cachedMs.push(performance.now() - t)
      const a = px()
      R.tcache = null; t = performance.now(); R.draw(G, 0); g.getImageData(0, 0, 1, 1); out.directMs.push(performance.now() - t)
      const b = px()
      R.tcache = cache
      let diff = 0, first = -1, maxd = 0
      const bandsX = new Array(8).fill(0), bandsY = new Array(12).fill(0)
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]))
        if (d > 3) out.big = (out.big || 0) + 1
        if (d > 0) { diff++; if (d > maxd) maxd = d; if (first < 0) first = i / 4; const p = i / 4; bandsX[Math.floor(((p % R.W) / R.W) * 8)]++; bandsY[Math.floor((Math.floor(p / R.W) / R.H) * 12)]++ }
      }
      if (diff && out.bad.length < 2) out.bad.push({ maxd, bandsX, bandsY })
      out.steps++
      if (diff > out.worst) out.worst = diff
      if (diff && out.bad.length < 6) out.bad.push({ step: out.steps, diff, at: [first % R.W, Math.floor(first / R.W)], cam: [+R.camX.toFixed(2), +R.camY.toFixed(2)] })
    }
    return out
  }, steps).catch((e) => ({ error: String(e) }))
  console.log(JSON.stringify({ ...res, cachedMs: undefined, directMs: undefined }))
  if (res.cachedMs && res.cachedMs.length) {
    const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
    console.log(`draw+readback per frame: cached median ${med(res.cachedMs).toFixed(1)} ms · direct median ${med(res.directMs).toFixed(1)} ms (steps include long jumps, which repaint everything)`)
  }
  if (shot) {
    const camY = Number(opt('camy', '')), direct = argv.includes('--direct')
    await page.evaluate(([cy, direct]) => {
      const G = window.__game.game, R = G.r
      G.held = 'all'; G.fx.shakeT = 0; Math.random = () => 0.5
      if (cy) { R.camX = G.drillPos.x - R.viewW / 2; R.camY = cy }
      if (direct) R.tcache = null
      R.draw(G, 0)
    }, [camY, direct])
    await page.screenshot({ path: shot }); console.log('shot', shot)
  }
  await ctx.close()
} finally { await browser.close(); server.close() }
