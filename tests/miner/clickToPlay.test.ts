import { describe, expect, it, vi } from 'vitest'
import { armClickToPlay, clickToPlayOpen, needsClickToPlay } from '@/use/useClickToPlay'
import { isGamePaused } from '@/use/useGamePause'
import { markLoaderGone } from '@/use/useSceneReady'

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
const press = (init: KeyboardEventInit): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { cancelable: true, bubbles: true, ...init })
  window.dispatchEvent(e)
  return e
}

describe('click to play on itch.io', () => {
  it('is only for the itch build on a mouse device', () => {
    expect(needsClickToPlay(true, false)).toBe(true)
    expect(needsClickToPlay(true, true)).toBe(false)   // a touch is a gesture already, and there is no Space key
    expect(needsClickToPlay(false, false)).toBe(false) // every other portal
  })

  it('never shows when the player has already clicked during the loading screen', async () => {
    const start = vi.fn()
    const off = armClickToPlay(start, { itch: true, coarse: false })
    window.dispatchEvent(new Event('pointerdown'))
    expect(start).toHaveBeenCalledOnce()
    markLoaderGone()
    await flush()
    expect(clickToPlayOpen.value).toBe(false)
    expect(isGamePaused.value).toBe(false)
    off()
  })

  it('opens when the loader is gone, freezes the game and keeps Space from scrolling the page until the first click', async () => {
    const start = vi.fn()
    const off = armClickToPlay(start, { itch: true, coarse: false })
    await flush() // (the loader is already gone from the test above)
    expect(clickToPlayOpen.value).toBe(true)
    expect(isGamePaused.value).toBe(true)
    expect(press({ code: 'Space', key: ' ' }).defaultPrevented).toBe(true)
    expect(press({ code: 'ArrowDown', key: 'ArrowDown' }).defaultPrevented).toBe(true)
    expect(press({ code: 'KeyA', key: 'a' }).defaultPrevented).toBe(false)

    window.dispatchEvent(new Event('pointerdown'))   // the click anywhere
    expect(start).toHaveBeenCalledOnce()
    expect(clickToPlayOpen.value).toBe(false)
    expect(isGamePaused.value).toBe(false)
    expect(press({ code: 'Space', key: ' ' }).defaultPrevented).toBe(false) // the game's own handler takes the keys now
    off()
  })

  it('does nothing at all where it is not needed', async () => {
    const start = vi.fn()
    const off = armClickToPlay(start, { itch: false, coarse: false })
    await flush()
    expect(clickToPlayOpen.value).toBe(false)
    window.dispatchEvent(new Event('pointerdown'))
    expect(start).not.toHaveBeenCalled()
    off()
  })
})
