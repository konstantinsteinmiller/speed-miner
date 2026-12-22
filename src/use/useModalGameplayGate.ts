// Bridge the "a blocking modal is open" signal (`useModalState`) to the
// universal pause gate on EVERY build.
//
// Opening Achievements / Battle Pass / Unit Codex / Options / Daily / Missions /
// Skins / Welcome-Back pulls the player out of active play, so on the FIRST
// modal open we take an app-pause (`acquireAppPause` → `isGamePaused`) and on
// the LAST modal close we release it. That single flag freezes:
//
//   • `useBattle`'s RAF driver     — waves, fighters, projectiles, spells
//   • `usePrismGame`'s engine tick — the automation imp's merges / deploys
//   • `FlyingChest`                — no chest launches behind a menu
//
// Audio deliberately keeps playing: the mute lives on the sibling
// `isAudioPaused` gate (ads / tab-hide / platform pause), so menus keep their
// background music and the modal-open SFX cue plays to completion. See the
// header of `useGamePause.ts`.
//
// The CrazyGames gameplay events are NOT this module's business: the portal bracket (`usePortalGameplay`) stops play
// for a window (`isGameplayInterruptingModalOpen`, which leaves out opt-out windows such as the welcome-back claim) and
// starts it again only if a dive is actually running underneath.
import { watch } from 'vue'
import { isAnyModalOpen } from '@/use/useModalState'
import { acquireAppPause } from '@/use/useGamePause'

let installed = false
let releasePause: (() => void) | null = null

/**
 * Install the modal → pause (+ CG gameplay-lifecycle) bridge. Idempotent.
 * Call once at app boot (App.vue setup).
 */
export const installModalGameplayGate = (): void => {
  if (installed) return
  installed = true
  watch(isAnyModalOpen, (open) => {
    if (open) {
      if (!releasePause) releasePause = acquireAppPause()
    } else {
      releasePause?.()
      releasePause = null
    }
  })
  // The CrazyGames gameplay events for a window are NOT sent from here any more: the portal bracket (usePortalGameplay)
  // reads `isGameplayInterruptingModalOpen` together with whether a dive is running at all. Sending a start on every
  // window close told CrazyGames "playing" in the workshop, after the result card closed.
}

/** Test-only: is the gate currently holding its app-pause slot? */
export const __isModalPauseHeld = (): boolean => releasePause !== null
