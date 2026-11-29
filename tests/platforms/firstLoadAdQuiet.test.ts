// The ad-free period once swallowed the first-load interstitial that GamePix and GameMonetize reject a build without.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(p, 'utf8')

describe('first-load ad against the ad-free period', () => {
  it('the first-load placement says what it is', () => {
    expect(read('src/use/useFirstLoadInterstitial.ts')).toContain('showMidgameAd({ firstLoad: true })')
  })

  it('and is the one call let through', () => {
    expect(read('src/use/useAds.ts')).toMatch(/isAdQuiet\(\) && !opts\?\.firstLoad/)
  })

  it('GameMonetize alone has no ad-free period', () => {
    expect(read('src/use/useAdQuiet.ts')).toContain("export const EARLY_ADS = import.meta.env.VITE_APP_GAME_MONETIZE === 'true'")
  })
})
