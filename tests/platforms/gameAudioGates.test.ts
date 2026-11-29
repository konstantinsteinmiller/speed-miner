import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** The engine synthesises into its own AudioContext, which the shell's suspend does not reach. */
describe('the game audio obeys every mute gate', () => {
  const scene = readFileSync('src/views/MinerScene.vue', 'utf8')
  it('mutes for ads and hidden tabs AND for the portal sound toggle', () => {
    expect(scene).toMatch(/watch\(\(\) => isAudioPaused\.value \|\| isPlatformAudioMuted\.value, \(gated\) => game\.audio\.setAdMuted\(gated\), \{ immediate: true \}\)/)
  })
})
