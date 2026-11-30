import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const hud = readFileSync(path.resolve(__dirname, '../../src/components/miner/MinerHud.vue'), 'utf8')

describe('the hidden ad chords on the HUD', () => {
  it('coins ask for a rewarded video, depth and record for an interstitial', () => {
    expect(hud).toContain(".pill.money(ref=\"moneyEl\" data-coin-target @pointerdown=\"adTap('rewarded')\")")
    expect(hud).toContain(".pill.depth(@pointerdown=\"adTap('interstitial')\")")
  })

  it('does nothing on a build without ads, and shows no counter', () => {
    expect(hud).toContain("if (adProviderName !== 'noop') registerAdChordTap(kind)")
    expect(hud).not.toContain('adChordTapCount')
  })
})
