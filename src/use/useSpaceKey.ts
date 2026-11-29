import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Space presses the button on screen that is marked `data-space` (the "Collect" of a window). Capture phase, so it is
 * handled before the game's own Space, which would otherwise start the next dive on the same key press.
 */
export const useSpaceKey = (): void => {
  const press = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey) return
    const button = document.querySelector<HTMLButtonElement>('button[data-space]:not(:disabled)')
    if (!button) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat) button.click()
  }
  onMounted(() => window.addEventListener('keydown', press, true))
  onBeforeUnmount(() => window.removeEventListener('keydown', press, true))
}
