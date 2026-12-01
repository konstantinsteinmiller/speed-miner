// Speed Miner frame-cost probe: serves a BUILT dist on a random port, drives system Chrome as a weak phone (CPU throttle, DPR, touch),
// starts a real dive and records frame deltas plus per-phase CPU time (update / render phases) and long tasks.
//   node tools/perf/miner-probe.mjs <distDir> [--throttle 4] [--view 412x915@2.625] [--secs 20] [--reps 1] [--q "perf=1"] [--out file.json]
// Interleaved A/B: pass several dist dirs:  node miner-probe.mjs distA distB --reps 3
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
const dists = []
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) { i++; continue } dists.push(argv[i]) }
const throttle = Number(opt('throttle', 4))
const [vw, vh, dpr] = opt('view', '412x915@2.625').split(/[x@]/).map(Number)
const secs = Number(opt('secs', 20))
const reps = Number(opt('reps', 1))
const query = opt('q', '')
const outFile = opt('out', '')
const warm = Number(opt('warm', 3))
const profileOut = opt('profile', '')

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' }
const serve = async (dist) => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'
    fs.readFile(path.join(dist, p), (err, data) => { if (err) { res.writeHead(404); res.end(); return } res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); res.end(data) })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { server, port: server.address().port }
}
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] }
const med = (a) => pct(a, 0.5)

async function runOnce(spec) {
  const [distRel, perQuery] = spec.split('|') // `dir|tier=1`: a query for this build only
  const dist = path.resolve(distRel)
  const { server, port } = await serve(dist)
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--no-first-run', ...(opt('gl', 'gpu') === 'swiftshader' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--enable-gpu', '--ignore-gpu-blocklist'])] })
  try {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36' })
    await ctx.addInitScript(() => {
      let s = 7; Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
      try { localStorage.setItem('cheat', 'true') } catch {}
    })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    await page.goto(`http://127.0.0.1:${port}/?${[query, perQuery].filter(Boolean).join('&')}`, { waitUntil: 'load' })
    const title = await page.title()
    await page.waitForFunction(() => window.__game && window.__game.game && window.__game.game.mode, null, { timeout: 60000 })
    await page.waitForTimeout(2500)
    // phase wrappers + frame-delta recorder (installed in page)
    await page.evaluate(() => {
      const G = window.__game.game, R = G.r
      const P = (window.__P = { frames: [], phases: {}, long: [] })
      const wrap = (obj, name, label) => {
        const f = obj[name]; if (typeof f !== 'function') return
        obj[name] = function (...a) { const t = performance.now(); const r = f.apply(this, a); const d = performance.now() - t; (P.phases[label] ??= []).push(d); return r }
      }
      for (const n of ['update', 'render']) wrap(G, n, 'game.' + n)
      for (const n of ['drawSky', 'drawSurfaceBack', 'drawTerrain', 'drawDrill', 'drawLight', 'drawGlows', 'drawVignette', 'drawRadar', 'drawSurfaceFront', 'drawRunCable', 'drawRush']) wrap(R, n, 'r.' + n)
      wrap(R, 'draw', 'r.draw')
      wrap(G.fx, 'draw', 'fx.draw'); wrap(G.fx, 'drawTexts', 'fx.drawTexts'); wrap(G.fx.pickups, 'draw', 'pickups.draw'); wrap(G.fx, 'update', 'fx.update')
      wrap(G, 'updateHud', 'updateHud')
      let last = performance.now()
      const loop = (n) => { P.frames.push(n - last); last = n; requestAnimationFrame(loop) }
      requestAnimationFrame(loop)
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) P.long.push(e.duration) }).observe({ entryTypes: ['longtask'] }) } catch {}
    })
    // begin a dive
    await page.evaluate(() => { window.__game.setMoney(1e6) })
    for (let i = 0; i < 40; i++) { const m = await page.evaluate(() => { const g = window.__game; g.startRun(); return g.mode() }); if (m === 'drill') break; await page.waitForTimeout(500) }
    await page.waitForTimeout(warm * 1000)
    await page.evaluate(() => { const P = window.__P; P.frames.length = 0; P.long.length = 0; for (const k in P.phases) P.phases[k].length = 0; P.t0 = performance.now(); P.heap0 = performance.memory?.usedJSHeapSize })
    if (profileOut) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start') }
    await page.waitForTimeout(secs * 1000)
    if (profileOut) { const { profile } = await cdp.send('Profiler.stop'); fs.writeFileSync(profileOut, JSON.stringify(profile)) }
    const raw = await page.evaluate(() => { const P = window.__P, G = window.__game.game; return { frames: P.frames, phases: P.phases, long: P.long, mode: G.mode, depth: G.run ? G.run.depth : null, canvas: [G.r.c.width, G.r.c.height], particles: G.fx.p.length, dur: performance.now() - P.t0 } })
    const f = raw.frames.slice(2)
    const out = {
      title, mode: raw.mode, depth: raw.depth && Math.round(raw.depth), canvas: raw.canvas, frames: f.length,
      fps: +(f.length / (raw.dur / 1000)).toFixed(1),
      dMed: +med(f).toFixed(1), dP95: +pct(f, 0.95).toFixed(1), dP99: +pct(f, 0.99).toFixed(1), dMax: +Math.max(...f).toFixed(0),
      over33: f.filter((x) => x > 34).length, long: raw.long.length, longMs: Math.round(raw.long.reduce((a, b) => a + b, 0)),
      phases: Object.fromEntries(Object.entries(raw.phases).map(([k, a]) => [k, { med: +med(a).toFixed(2), p95: +pct(a, 0.95).toFixed(2), n: a.length }])),
    }
    await ctx.close()
    return out
  } finally { await browser.close(); server.close() }
}

const results = dists.map(() => [])
for (let r = 0; r < reps; r++) for (let i = 0; i < dists.length; i++) {
  const o = await runOnce(dists[i]); results[i].push(o)
  console.log(`[${path.basename(dists[i])} rep${r + 1}] "${o.title}" ${o.mode} depth ${o.depth}m canvas ${o.canvas.join('x')} fps ${o.fps} | delta med ${o.dMed} p95 ${o.dP95} p99 ${o.dP99} max ${o.dMax} | >34ms ${o.over33} | long ${o.long}/${o.longMs}ms`)
  console.log('   ' + Object.entries(o.phases).map(([k, v]) => `${k} ${v.med}/${v.p95}`).join('  '))
}
if (dists.length > 1 || reps > 1) {
  console.log('\nSUMMARY (median across reps)')
  dists.forEach((d, i) => { const R = results[i]; console.log(d.split(/[\/]/).pop().padEnd(18), 'fps', med(R.map((x) => x.fps)), 'dP95', med(R.map((x) => x.dP95)), 'render.p95', med(R.map((x) => x.phases['game.render']?.p95 ?? 0)), 'update.p95', med(R.map((x) => x.phases['game.update']?.p95 ?? 0))) })
}
if (outFile) fs.writeFileSync(outFile, JSON.stringify(results, null, 1))
