// Speed Miner feature-cost table: freeze a dive (same world, same camera, same particles) and time Renderer.draw() with ONE feature switched
// off at a time, interleaved with the unmodified baseline. A 1-pixel readback after each batch forces the canvas raster to finish, so the
// number is draw-call recording + rasterisation, not just JS. Diagnostic only: every row is a FEATURE CUT, not a fix.
//   node tools/perf/miner-ablate.mjs <distDir> [--gl gpu|swiftshader] [--throttle 4] [--view 412x915@2.625] [--depth 35] [--n 40] [--reps 5] [--out file.json]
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
const [vw, vh, dpr] = opt('view', '412x915@2.625').split(/[x@]/).map(Number)
const depth = Number(opt('depth', 35))
const N = Number(opt('n', 40))
const reps = Number(opt('reps', 5))
const outFile = opt('out', '')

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
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36' })
  await ctx.addInitScript(() => {
    try { localStorage.setItem('cheat', 'true') } catch {}
    let s = 7; Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.goto(`http://127.0.0.1:${port}/?${opt("q", "tier=0")}`, { waitUntil: 'load' })
  const title = await page.title()
  await page.waitForFunction(() => window.__game && window.__game.game && window.__game.game.mode, null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__game.setMoney(1e6) })
  for (let i = 0; i < 40; i++) { const m = await page.evaluate(() => { const g = window.__game; g.startRun(); return g.mode() }); if (m === 'drill') break; await page.waitForTimeout(500); if (i === 39) console.log('never started, paused=', await page.evaluate(() => window.__game.game.host.isPaused())) }
  await page.waitForFunction((d) => { const G = window.__game.game; return G.run && G.run.depth >= d }, depth, { timeout: 60000, polling: 250 }).catch(async (e) => { console.log('state', await page.evaluate(() => { const G = window.__game.game; return [G.mode, G.run && G.run.depth] })); throw e })
  // freeze the simulation (the RAF loop keeps ticking but neither updates nor renders), then paint by hand
  const info = await page.evaluate(() => {
    const G = window.__game.game; G.held = 'sim'
    // a busy moment: a few sparks, stars, debris and labels in the air, as when drilling through an ore vein
    const f = G.fx, d = G.drillPos
    f.sparks(d.x, d.y + 0.5, 14, '#ffd27a', Math.PI / 2); f.debris(d.x, d.y + 0.8, '#8a6a4a', 12, 4); f.burst(d.x + 1, d.y + 1, '#ffd23f', 6)
    f.text(d.x, d.y + 1, '+120', '#ffe680', 0.55)
    return { depth: Math.round(G.run.depth), canvas: [G.r.c.width, G.r.c.height], particles: f.p.length, glows: G.r.glows.length, mode: G.mode }
  })
  console.log(`"${title}" gl=${gl} throttle=${throttle} view=${vw}x${vh}@${dpr}`, JSON.stringify(info))

  // each variant: a function installing the cut, returning an undo
  await page.evaluate(() => {
    const G = window.__game.game, R = G.r, F = G.fx
    const stub = (o, k) => { const f = o[k]; o[k] = function () {}; return () => { o[k] = f } }
    const V = {
      base: () => () => {},
      'dpr 1.5 (canvas px -67%)': () => { const w = G.host, old = [R.W, R.H, R.c.width, R.c.height, R.light.width, R.light.height]; R.resize(innerWidth, innerHeight, 1.5); return () => { R.resize(innerWidth, innerHeight, window.devicePixelRatio) } },
      'dpr 1 (canvas px -85%)': () => { R.resize(innerWidth, innerHeight, 1); return () => { R.resize(innerWidth, innerHeight, window.devicePixelRatio) } },
      'no darkness / light layer': () => stub(R, 'drawLight'),
      'no vignette': () => stub(R, 'drawVignette'),
      'no ore/lava glows': () => { const a = stub(R, 'drawGlows'); const g = R.glows; return a },
      'no twinkle stars': () => stub(R, 'drawTwinkle'),
      'no rock cracks': () => stub(R, 'drawCracks'),
      'no cave edge shadows': () => { const o = R.shadow; const c = document.createElement('canvas'); c.width = c.height = 1; R.shadow = { top: c, left: c, right: c, bottom: c }; return () => { R.shadow = o } },
      'no particles (sparks/debris/stars)': () => stub(F, 'draw'),
      'no floating text / pickups': () => { const a = stub(F, 'drawTexts'), b = stub(F.pickups, 'draw'); return () => { a(); b() } },
      'no rope / cable': () => { const a = stub(R, 'drawRunCable'), b = stub(R, 'drawCable'); return () => { a(); b() } },
      'no relic radar': () => stub(R, 'drawRadar'),
      'no drill rig': () => stub(R, 'drawDrill'),
      'no sky / surface': () => { const a = stub(R, 'drawSky'), b = stub(R, 'drawSurfaceBack'), c = stub(R, 'drawSurfaceFront'); return () => { a(); b(); c() } },
      'smoothing quality low (bilinear)': () => { R.g.imageSmoothingQuality = 'low'; return () => { R.g.imageSmoothingQuality = 'high' } },
      'smoothing quality medium (mipmaps)': () => { R.g.imageSmoothingQuality = 'medium'; return () => { R.g.imageSmoothingQuality = 'high' } },
      'no sky / hills only': () => { const a = stub(R, 'drawSky'); return a },
      'no painted surface (tower, shop)': () => { const a = stub(R, 'drawSurfaceBack'), b = stub(R, 'drawSurfaceFront'); return () => { a(); b() } },
      'TIER 1 (shipped weak-device step)': () => { G.setTier(1); return () => G.setTier(0) },
      'TIER 2 (shipped last-resort step)': () => { G.setTier(2); return () => G.setTier(0) },
      'no terrain at all': () => stub(R, 'drawTerrain'),
    }
    const sample = (ms) => new Promise((res) => {
      const fr = [], rt = []; let last = performance.now(); const t0 = last
      const rr = R.draw; R.draw = function (...a) { const t = performance.now(); const r = rr.apply(this, a); rt.push(performance.now() - t); return r }
      const loop = (n) => { fr.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(loop); else { R.draw = rr; res({ fr, rt }) } }
      requestAnimationFrame(loop)
    })
    const q = (a, p) => { const x = [...a].sort((m, n) => m - n); return x[Math.min(x.length - 1, Math.floor(x.length * p))] }
    window.__abl = { names: Object.keys(V), run: async (name, ms) => { const undo = V[name](); await sample(700); const { fr, rt } = await sample(ms); undo(); return { d50: q(fr, 0.5), d95: q(fr, 0.95), js50: q(rt, 0.5), js95: q(rt, 0.95), n: fr.length } } }
  })
  const only = opt('only', '').split(',').filter(Boolean)
  const names = (await page.evaluate(() => window.__abl.names)).filter((n) => n === 'base' || !only.length || only.includes(n))
  const res = Object.fromEntries(names.map((n) => [n, []]))
  const ms = Number(opt('ms', 2500))
  for (let r = 0; r < reps; r++) {
    for (const n of names) {
      if (n === 'base') continue
      res.base.push(await page.evaluate(([nm, k]) => window.__abl.run(nm, k), ['base', ms]))
      res[n].push(await page.evaluate(([nm, k]) => window.__abl.run(nm, k), [n, ms]))
    }
  }
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
  const K = names.length - 1
  const pair = (n, k, f) => res[n].map((x, r) => f(x) - f(res.base[r * K + k]))
  const B = { d50: med(res.base.map((x) => x.d50)), d95: med(res.base.map((x) => x.d95)), js50: med(res.base.map((x) => x.js50)), js95: med(res.base.map((x) => x.js95)) }
  console.log(`
baseline: frame ${B.d50.toFixed(1)} ms (p95 ${B.d95.toFixed(1)}), draw JS ${B.js50.toFixed(1)} ms (p95 ${B.js95.toFixed(1)})  [paired differences below: variant minus the baseline run right before it]`)
  const rows = names.filter((n) => n !== 'base').map((n, k) => {
    const dj = pair(n, k, (x) => x.js50), df = pair(n, k, (x) => x.d50), dj95 = pair(n, k, (x) => x.js95)
    return { name: n, savedJs: -med(dj), savedJs95: -med(dj95), savedFrame: -med(df), wins: dj.filter((x) => x < 0).length, of: dj.length }
  })
  rows.sort((a, b) => b.savedJs - a.savedJs)
  for (const r of rows) console.log(r.name.padEnd(38), 'draw-JS saved', r.savedJs.toFixed(2).padStart(6), 'ms (p95', r.savedJs95.toFixed(2).padStart(6) + ')', 'frame saved', r.savedFrame.toFixed(1).padStart(6), ` ${r.wins}/${r.of} faster`)
  const base = B
  if (outFile) fs.writeFileSync(outFile, JSON.stringify({ title, gl, throttle, view: [vw, vh, dpr], info, base, rows, B, raw: res }, null, 1))
  await ctx.close()
} finally { await browser.close(); server.close() }
