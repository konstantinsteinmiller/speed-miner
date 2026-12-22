// One Escape key for all open windows: the one opened last gets it.

const stack: (() => void)[] = []

/**
 * CrazyGames keeps Esc for leaving fullscreen and asks that it does nothing in the game ("Please do not use the Esc key
 * for any in-game action"), so on its builds Esc closes no window: every window there has its own close or answer
 * button. An env literal, so the CG build folds the listener away entirely.
 */
export const ESC_CLOSES_WINDOWS = import.meta.env.VITE_APP_CRAZY_WEB !== 'true'

const onKey = (e: KeyboardEvent): void => {
  if (!ESC_CLOSES_WINDOWS) return
  if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (!e.repeat) stack[stack.length - 1]!()
}

/** Register an open window; returns the function that takes it off again. */
export const pushEscape = (handler: () => void): (() => void) => {
  if (!ESC_CLOSES_WINDOWS) return () => {}
  if (!stack.length) window.addEventListener('keydown', onKey, true)
  stack.push(handler)
  return () => {
    const i = stack.lastIndexOf(handler)
    if (i >= 0) stack.splice(i, 1)
    if (!stack.length) window.removeEventListener('keydown', onKey, true)
  }
}
