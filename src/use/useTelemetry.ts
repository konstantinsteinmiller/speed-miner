/**
 * Where the game's drop-out events go (see TELEMETRY.md).
 *
 * Poki is the one build with a channel for custom events (`measure()`); Poki, Yandex and YouTube Playables forbid
 * outside analytics, and the other portals offer none, so everywhere else an event ends here. In dev and on localhost
 * the events are also listed on `window.__events` for checking by hand and in browser tests.
 */
type PokiModule = typeof import('@/utils/pokiPlugin')

let poki: Promise<PokiModule> | null = null

const isLocal = (): boolean =>
  import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname)

export const sendEvent = (category: string, what: string, action: string): void => {
  if (isLocal()) {
    const w = window as unknown as { __events?: string[] }
    ;(w.__events ??= []).push(`${category} ${what} ${action}`)
  }
  if (import.meta.env.VITE_APP_POKI !== 'true') return
  // one shared promise: events reach the SDK in the order they happened, after its init (earlier calls are dropped)
  poki ??= import('@/utils/pokiPlugin').then(async (m) => { await m.pokiPlugin(); return m })
  void poki.then((m) => m.pokiMeasure(category, what, action)).catch((e) => console.warn('[events] measure failed', e))
}
