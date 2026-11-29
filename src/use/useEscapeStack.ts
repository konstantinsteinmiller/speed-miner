// One Escape key for all open windows: the one opened last gets it.

const stack: (() => void)[] = []

const onKey = (e: KeyboardEvent): void => {
  if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (!e.repeat) stack[stack.length - 1]!()
}

/** Register an open window; returns the function that takes it off again. */
export const pushEscape = (handler: () => void): (() => void) => {
  if (!stack.length) window.addEventListener('keydown', onKey, true)
  stack.push(handler)
  return () => {
    const i = stack.lastIndexOf(handler)
    if (i >= 0) stack.splice(i, 1)
    if (!stack.length) window.removeEventListener('keydown', onKey, true)
  }
}
