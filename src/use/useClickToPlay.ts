/**
 * ─── Click to play (itch.io, mouse devices) ─────────────────────────────────
 *
 * An itch.io page autoplays the game in an iframe the player has never clicked, so the iframe has no keyboard focus:
 * the first Space went to the PAGE and scrolled it. A full-screen "click to play" (no button, a click anywhere) gets
 * the player's first gesture, which hands the frame its focus (and the audio context its unlock) before any key is
 * pressed. Until then the game is frozen and the keys the page would scroll with are swallowed.
 *
 * Only where it is needed: the itch build, on a device whose main pointer is a mouse. A phone has no Space key and a
 * touch is a gesture already.
 */
import { ref } from 'vue'
import { acquireAppPause } from '@/use/useGamePause'
import { isItch } from '@/use/useUser'
import { whenLoaderGone } from '@/use/useSceneReady'

/** True while the "click to play" screen is up. */
export const clickToPlayOpen = ref(false)

/** The itch build on a mouse device (not touch). */
export const needsClickToPlay = (itch: boolean = isItch, coarsePointer: boolean = window.matchMedia('(pointer: coarse)').matches): boolean => itch && !coarsePointer

const SCROLL_KEYS = new Set([' ', 'Spacebar', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'])
const swallowScrollKeys = (e: KeyboardEvent): void => {
  if (e.code === 'Space' || SCROLL_KEYS.has(e.key)) e.preventDefault()
}

/**
 * Arm the gate. The first click anywhere (even while the loading screen is still up) is the player's start; if none has come
 * by the time the loader goes, the screen opens and the game waits behind it. Returns a function that disarms it (scene
 * unmount). `onStart` runs inside the click, a real gesture: focus the frame, unlock audio.
 */
export const armClickToPlay = (onStart: () => void = () => {}, opts: { itch?: boolean; coarse?: boolean } = {}): (() => void) => {
  if (!needsClickToPlay(opts.itch, opts.coarse)) return () => {}
  let started = false
  let release: (() => void) | null = null
  let disarmed = false

  const start = (): void => {
    if (started) return
    started = true
    clickToPlayOpen.value = false
    release?.()
    release = null
    window.removeEventListener('pointerdown', start, true)
    window.removeEventListener('keydown', swallowScrollKeys, true)
    try { window.focus() } catch { /* a sandboxed frame without the right */ }
    onStart()
  }

  window.addEventListener('pointerdown', start, true)
  void whenLoaderGone().then(() => {
    if (started || disarmed) return
    clickToPlayOpen.value = true
    release = acquireAppPause()
    window.addEventListener('keydown', swallowScrollKeys, true)
  })

  return () => {
    disarmed = true
    started = true
    clickToPlayOpen.value = false
    release?.()
    release = null
    window.removeEventListener('pointerdown', start, true)
    window.removeEventListener('keydown', swallowScrollKeys, true)
  }
}
