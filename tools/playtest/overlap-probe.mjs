#!/usr/bin/env node
// Overlap probe: plays real dives with real input in three viewports and reports, every 200 ms, which HUD pieces lie on
// top of each other (messages, the combo chip, the bars, the Surface / Last Dash / Free boost buttons, the controls card),
// plus raw translation keys used as labels and how many shop rows are fully visible. Canvas-drawn badges are not DOM, so
// they are covered by tests/miner/labelRail.test.ts instead.
//
//   node tools/playtest/overlap-probe.mjs <url> [--seconds 70] [--shots <dir>]
//
// Exit code 1 when any pair of pieces overlaps by more than 120 px² or a raw key shows, so it can gate a release.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:3201/'
const val = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const SECONDS = Number(val('seconds', 70))
const SHOTS = val('shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const VIEWS = {
  portrait: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
}

// the pieces that must not lie on one another, by selector
const PIECES = {
  toast: '.lane .toast', hint: '.lane .hint', zone: '.lane .zone', relic: '.lane .relic-pop', combo: '.run-hud .combo',
  gauges: '.run-hud .gauges', haul: '.cargo-value', goals: '.goals-hud, .goal', surface: '.btn-surface', rush: 'button.rush', boosts: '.boosts .boost',
  controls: '.controls-hint', prompt: '.start-prompt > span', topbar: '.hud-top .pill, .hud-top .hud-btns'
}
// pairs that sit in the same place by design (the pill row, the haul readout inside the top bar)
const SKIP = new Set(['haul|topbar', 'topbar|haul'])

const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))

let bad = 0
for (const [name, ctxOpts] of Object.entries(VIEWS)) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  const ctx = await browser.newContext({ ...ctxOpts, locale: 'en-US' })
  const page = await ctx.newPage()
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort())
  await page.goto(url)
  await page.waitForTimeout(9000)
  const W = ctxOpts.viewport.width, H = ctxOpts.viewport.height
  const touch = ctxOpts.hasTouch
  const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))

  const sample = () => page.evaluate((PIECES) => {
    const out = {}
    for (const [k, sel] of Object.entries(PIECES)) {
      const rects = []
      for (const el of document.querySelectorAll(sel)) {
        const cs = getComputedStyle(el), r = el.getBoundingClientRect()
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.2 || r.width < 4 || r.height < 4) continue
        rects.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, text: (el.textContent || '').trim().slice(0, 40) })
      }
      if (rects.length) out[k] = rects
    }
    return out
  }, PIECES)

  const seen = new Map()
  let rawKeys = new Set()
  const checkLabels = async () => {
    const labels = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')))
    for (const l of labels) if (/^[a-z][a-zA-Z]*(\.[a-zA-Z0-9]+)+$/.test(l)) rawKeys.add(l)
  }

  // start the dive (touch: tap the canvas; desktop: Space), then sweep the rig left and right like a player
  if (touch) await tap(W / 2, H * 0.55); else await page.keyboard.press('Space')
  const t0 = Date.now()
  let n = 0, shot = 0
  while ((Date.now() - t0) / 1000 < SECONDS) {
    if (touch) {
      const x = W * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(n / 9)))
      await page.touchscreen.tap(x, H * 0.6).catch(() => {})
    } else {
      await page.mouse.move(W * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(n / 9))), H * 0.6)
    }
    const s = await sample()
    const keys = Object.keys(s)
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const id = `${keys[i]}|${keys[j]}`
      if (SKIP.has(id)) continue
      for (const a of s[keys[i]]) for (const b of s[keys[j]]) {
        const area = overlap(a, b)
        if (area > 120) {
          const rec = seen.get(id) ?? { count: 0, max: 0, first: (Date.now() - t0) / 1000, a: a.text, b: b.text }
          rec.count++; rec.max = Math.max(rec.max, Math.round(area)); seen.set(id, rec)
          if (SHOTS && shot < 6 && rec.count === 1) { await page.screenshot({ path: `${SHOTS}/${name}-${id.replace('|', '+')}.jpg`, type: 'jpeg', quality: 80 }); shot++ }
        }
      }
    }
    if (n % 25 === 0) await checkLabels()
    n++
    await page.waitForTimeout(200)
  }
  await checkLabels()

  // the shop in this viewport: surface (winch) then count the upgrade rows that are fully visible
  let rows = '-'
  try {
    await page.evaluate(() => window.__game?.surface?.())
    await page.waitForTimeout(6000)
    for (let i = 0; i < 6; i++) { // the haul card: Collect
      const hit = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /collect|claim/i.test(x.textContent || '')); if (b) { b.click(); return true } return false })
      if (hit) break
      await page.waitForTimeout(1500)
    }
    await page.waitForTimeout(1500)
    const info = await page.evaluate(() => {
      const pane = document.querySelector('.shop-panel .pane')
      if (!pane) return null
      const pr = pane.getBoundingClientRect()
      const full = [...pane.querySelectorAll('.row')].filter((r) => { const b = r.getBoundingClientRect(); return b.top >= pr.top - 1 && b.bottom <= pr.bottom + 1 }).length
      return { full, total: pane.querySelectorAll('.row').length, paneH: Math.round(pr.height) }
    })
    if (info) rows = `${info.full} of ${info.total} rows fully visible (pane ${info.paneH}px)`
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-shop.jpg`, type: 'jpeg', quality: 80 })
  } catch (e) { rows = 'shop not reached: ' + e.message.slice(0, 60) }

  console.log(`\n== ${name} ${W}x${H}: ${n} samples over ${SECONDS}s`)
  if (!seen.size) console.log('  no overlapping pieces')
  for (const [id, r] of seen) console.log(`  OVERLAP ${id}: ${r.count} samples, up to ${r.max}px², first at ${r.first.toFixed(1)}s ("${r.a}" / "${r.b}")`)
  console.log(`  raw translation keys in aria-labels: ${rawKeys.size ? [...rawKeys].join(', ') : 'none'}`)
  console.log(`  shop: ${rows}`)
  bad += seen.size + rawKeys.size
  await browser.close()
}
process.exit(bad ? 1 : 0)
