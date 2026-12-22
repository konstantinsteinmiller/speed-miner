/**
 * ─── The windows' scale where there is little room ───────────────────────────
 *
 * The root font size (assets/css/index.sass) already follows the window, so the interface grows and shrinks with it.
 * A phone on its side is the case that is left: about 390 px tall, where a window laid out for a screen's height shows
 * half of itself. There the windows are drawn at a share of their size: `--ui-scale` on the root, read as a CSS
 * `zoom` by the modal shell (FModal), as in mega-droid. Everything in the window shrinks together, so the player sees
 * the whole of it; what still does not fit scrolls.
 */
// 500, not more: at a 764 × 385 Chromebook the windows draw at 0.77, where their smallest captions still read at ~11.5 px
// (CrazyGames asks for readable text there); 620 gave 0.62 and 9 px. It also meets the 1 that starts above UI_SHORT.
export const UI_REF_HEIGHT = 500
export const UI_MIN = 0.64
/** Above this height the root font size alone keeps the windows in proportion. */
export const UI_SHORT = 500

export const uiScaleFor = (w: number, h: number): number => {
  if (w <= h || h > UI_SHORT) return 1
  return Math.round(Math.max(UI_MIN, Math.min(1, h / UI_REF_HEIGHT)) * 1000) / 1000
}

let installed = false

/** Keep `--ui-scale` on <html> in step with the window (App.vue, once). */
export const installUiScale = (): void => {
  if (installed || typeof window === 'undefined') return
  installed = true
  const apply = (): void => document.documentElement.style.setProperty('--ui-scale', String(uiScaleFor(window.innerWidth, window.innerHeight)))
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', () => setTimeout(apply, 200))
}
