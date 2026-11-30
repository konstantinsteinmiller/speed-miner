/**
 * Startup, measured (roadmap #hot-1): a built game on a slowed machine and line, cold and as a returning player.
 *   node tools/perf/startup.mjs <url> [--runs 3] [--cpu 4] [--mbps 4] [--rtt 100] [--list]
 * Serve the build first (`vite preview --outDir <dir>`). Reports the median of each mark, in seconds from navigation:
 * first paint, the loading screen gone (the game can be played), and what was downloaded before that.
 */
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const url = args[0]
const val = (n, d) => (args.includes(`--${n}`) ? Number(args[args.indexOf(`--${n}`) + 1]) : d)
const runs = val('runs', 3), cpu = val('cpu', 4), mbps = val('mbps', 4), rtt = val('rtt', 100)
const list = args.includes('--list')

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })

const load = async (page, cdp) => {
  const requests = new Map()
  cdp.removeAllListeners()
  cdp.on('Network.requestWillBeSent', (e) => requests.set(e.requestId, { url: e.request.url, start: e.timestamp, kb: 0, end: null }))
  cdp.on('Network.loadingFinished', (e) => { const r = requests.get(e.requestId); if (r) { r.kb = e.encodedDataLength / 1024; r.end = e.timestamp } })
  await page.goto(url, { waitUntil: 'commit' })
  await page.waitForFunction(() => window.__gone !== undefined, null, { timeout: 120_000, polling: 100 })
  const marks = await page.evaluate(() => ({ gone: window.__gone / 1000, fcp: (performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) / 1000 }))
  const first = [...requests.values()].sort((a, b) => a.start - b.start)[0]
  const before = [...requests.values()].filter((r) => !r.url.startsWith('data:') && r.end !== null && r.end - first.start <= marks.gone)
  return { ...marks, requests: before.length, kb: before.reduce((s, r) => s + r.kb, 0), files: before.map((r) => ({ name: r.url.split('/').slice(-2).join('/').split('?')[0], kb: r.kb, at: r.end - first.start })) }
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const results = { cold: [], returning: [] }
for (let i = 0; i < runs; i++) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  // "gone": the loading screen has left the page
  await page.addInitScript(() => {
    const watch = () => { if (document.getElementById('app')?.children.length && !document.getElementById('static-splash')) window.__gone = performance.now(); else setTimeout(watch, 50) }
    document.addEventListener('DOMContentLoaded', watch)
  })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: mbps * 125_000, uploadThroughput: mbps * 62_500 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  results.cold.push(await load(page, cdp))
  // a player who has dug before, with the browser's cache warm
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('speed_miner_state')) continue
      const blob = JSON.parse(localStorage.getItem(key))
      if (blob.miner) { const m = typeof blob.miner === 'string' ? JSON.parse(blob.miner) : blob.miner; Object.assign(m, { runs: 12, moonSeen: true, townIntro: true, best: 260, bestEver: 260 }); blob.miner = typeof blob.miner === 'string' ? JSON.stringify(m) : m; localStorage.setItem(key, JSON.stringify(blob)) }
    }
  })
  results.returning.push(await load(page, cdp))
  await context.close()
}
await browser.close()

for (const [name, rs] of Object.entries(results)) {
  console.log(`${name.padEnd(10)} first paint ${median(rs.map((r) => r.fcp)).toFixed(2)} s | playable ${median(rs.map((r) => r.gone)).toFixed(2)} s | before that ${Math.round(median(rs.map((r) => r.kb)))} KB in ${median(rs.map((r) => r.requests))} requests`)
}
if (list) for (const f of results.cold[0].files.sort((a, b) => b.kb - a.kb)) console.log(`  ${f.kb.toFixed(1).padStart(7)} KB  at ${f.at.toFixed(2)}s  ${f.name}`)
