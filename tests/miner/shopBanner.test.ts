// The CrazyGames workshop banner (playbook: CrazyGames in-game banners). Pins where it may show, its box, and that it
// hides under every window and cover.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bannerCovered, bannerFit, bannerScreen, sameBox, shopBannerBox } from '@/game/miner/shopBanner'

describe('workshop banner: where', () => {
  const at = (mode: string, runs = 6, tut = 15) => bannerScreen({ mode, runs, tut })

  it('shows in the workshop only, never in a dive, on the surface or the result', () => {
    expect(at('shop')).toBe(true)
    for (const m of ['drill', 'surface', 'return', 'results']) expect(at(m)).toBe(false)
  })

  it('waits for the first lessons (no ad in the tutorial)', () => {
    expect(at('shop', 1, 15)).toBe(false)
    expect(at('shop', 6, 0)).toBe(false)
    expect(bannerScreen(null)).toBe(false)
  })

  it('hides under any window, an ad, a notice or a hidden tab', () => {
    const none = { modal: false, ad: false, notice: false, hidden: false }
    expect(bannerCovered(none)).toBe(false)
    for (const k of Object.keys(none) as (keyof typeof none)[]) expect(bannerCovered({ ...none, [k]: true })).toBe(true)
  })
})

describe('workshop banner: the box', () => {
  it('takes the gap between the boost row and the shop panel, capped to a 728x90 strip', () => {
    const b = shopBannerBox({ left: 430, right: 1229, top: 900, bottom: 1061, rowMid: 990 })!
    expect(b.w).toBe(728)
    expect(b.h).toBe(90)
    expect(b.x).toBeGreaterThanOrEqual(440)
    expect(b.x + b.w).toBeLessThanOrEqual(1219)
    expect(b.y).toBeGreaterThanOrEqual(910)
    expect(b.y + b.h).toBeLessThanOrEqual(1051)
    expect(bannerFit(b)).toEqual([728, 90])
  })

  it('shrinks to what fits and drops out below 320x50', () => {
    expect(bannerFit(shopBannerBox({ left: 287, right: 819, top: 550, bottom: 707 }))).toEqual([468, 60])
    expect(bannerFit(shopBannerBox({ left: 876, right: 1229, top: 900, bottom: 1061 }))).toEqual([320, 50])
    expect(shopBannerBox({ left: 582, right: 819, top: 550, bottom: 707 })).toBeNull() // the gift button widens the row
    expect(shopBannerBox({ left: 275, right: 426, top: 330, bottom: 384 })).toBeNull() // a phone on its side
    expect(shopBannerBox({ left: 0, right: 900, top: 330, bottom: 384 })).toBeNull() // no height under the grass
  })

  it('never leaves the strip, whatever the boost row says', () => {
    const b = shopBannerBox({ left: 300, right: 1200, top: 600, bottom: 720, rowMid: 2000 })!
    expect(b.y + b.h).toBeLessThanOrEqual(710)
    const c = shopBannerBox({ left: 300, right: 1200, top: 600, bottom: 720, rowMid: -50 })!
    expect(c.y).toBeGreaterThanOrEqual(610)
  })

  it('treats sub-pixel jitter as the same slot', () => {
    const a = { x: 10, y: 10, w: 468, h: 60 }
    expect(sameBox(a, { x: 12, y: 9, w: 470, h: 60 })).toBe(true)
    expect(sameBox(a, { x: 10, y: 10, w: 728, h: 90 })).toBe(false)
    expect(sameBox(a, null)).toBe(false)
  })
})

describe('workshop banner: wiring', () => {
  const comp = readFileSync('src/components/miner/ShopBanner.vue', 'utf8')
  const scene = readFileSync('src/views/MinerScene.vue', 'utf8')

  it('is mounted on the CrazyGames full release only (dev preview aside)', () => {
    expect(scene).toMatch(/ShopBanner\(v-if="shopBannerOn"\)/)
    expect(scene).toMatch(/shopBannerOn = import\.meta\.env\.VITE_APP_CRAZY_GAMES_FULL_RELEASE === 'true'\s*\n\s*\|\| \(import\.meta\.env\.DEV && /)
  })

  it('counts every window, both ad flags and the notices as covers, and hides rather than blurs', () => {
    for (const ref of ['isAnyModalOpen', 'isAdShowing', 'isSdkAdPlaying', 'forcedDarkBlocking', 'introActive', 'clickToPlayOpen', 'isVisibilityHidden']) {
      expect(comp).toContain(`${ref}.value`)
    }
    expect(comp).toMatch(/visibility: covered\.value \? 'hidden'/)
  })

  it('asks only after the element exists, never refreshes by hand, and clears on unmount', () => {
    const ask = comp.slice(comp.indexOf('const ask = async'), comp.indexOf('const tick'))
    expect(ask.indexOf('await nextTick()')).toBeGreaterThan(-1)
    expect(ask.indexOf('await nextTick()')).toBeLessThan(ask.indexOf('requestCrazyResponsiveBanner('))
    expect(ask).toMatch(/if \(PREVIEW \|\| !box\.value \|\| shown/) // one request per box: the SDK refreshes on its own
    expect(comp).toMatch(/onBeforeUnmount\(\(\) => \{[^}]*clearSlot\(\)/)
  })
})
