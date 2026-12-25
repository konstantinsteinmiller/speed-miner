import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { paintedIcon, resetPaintedIcons } from '@/components/atoms/rewardAdIconLoad'

// A fake Image: `fate(src)` decides whether that address loads or fails.
const fakeImage = (fate: (src: string) => boolean) => class {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  decode = () => Promise.resolve()
  set src(v: string) { setTimeout(() => (fate(v) ? this.onload?.() : this.onerror?.()), 0) }
}
const flush = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await Promise.resolve() }

describe('the painted movie icon', () => {
  afterEach(() => { resetPaintedIcons(); vi.unstubAllGlobals(); vi.useRealTimers() })

  it('stays the drawn clapper until the picture has decoded', async () => {
    vi.useFakeTimers(); vi.stubGlobal('Image', fakeImage(() => true))
    const src = paintedIcon('./images/art/btn/video.webp')
    expect(src.value).toBeNull()
    await flush(1)
    expect(src.value).toBe('./images/art/btn/video.webp')
  })

  it('keeps the clapper for good when the picture fails', async () => {
    vi.useFakeTimers(); vi.stubGlobal('Image', fakeImage(() => false))
    const src = paintedIcon('./x.webp')
    await flush(100)
    expect(src.value).toBeNull()
  })

  it('never lets the reset shrink it: no percentage max-width (Firefox resolved it to 0 in the boost hint)', () => {
    const vue = readFileSync(join(process.cwd(), 'src/components/atoms/RewardAdIcon.vue'), 'utf8')
    expect(vue).toMatch(/\.reward-ad-icon\n(?:  .*\n)*?  max-width: none/)
  })
})

// Ad blockers' generic cosmetic rules hide every element with the class "ad": the boost switch's video mark vanished
// that way, and the workshop's video-upgrade button would have gone with it.
describe('class names', () => {
  it('never call an element "ad"', () => {
    const bad: string[] = []
    const walk = (dir: string): void => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n)
        if (statSync(p).isDirectory()) walk(p)
        else if (n.endsWith('.vue')) readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
          if (/^\s*\/\/|^\s*\/\/-/.test(l)) return
          const pugOrCss = /(^|[\s)\]]|\w)\.ad\b(?![-\w])/.test(l.replace(/\b\w+\.ad\b(?=\s*[}),"'&|.?])/g, '')) // u.ad inside a binding is a property
          const staticClass = /(?<!:)class="[^"]*\bad\b(?!-)/.test(l)
          const boundKey = /:class="[^"]*[{,]\s*['"]?ad['"]?\s*:/.test(l)
          if (pugOrCss || staticClass || boundKey) bad.push(`${p.split('src')[1]}:${i + 1}`)
        })
      }
    }
    walk(join(process.cwd(), 'src'))
    expect(bad).toEqual([])
  })
})
