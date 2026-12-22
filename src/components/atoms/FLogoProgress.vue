<template lang="pug">
  //- ⚠️ NO `<Transition>` IN THIS COMPONENT — the fades are plain CSS classes
  //- and `setTimeout` owns every unmount. Vue's transition system schedules the
  //- `-leave-to` class inside a `requestAnimationFrame` and only unmounts on the
  //- resulting `transitionend`. A page that receives no animation frames during
  //- the ~0.5 s splash fade never gets that frame, so the element stays in
  //- `-leave-from -leave-active` at opacity 1 — and this backdrop is opaque,
  //- fixed, inset-0, z-150. The result is a featureless dark rectangle covering
  //- a perfectly healthy, running game, forever: the "black screen" reported
  //- from screenshot tools and playtest recordings. Frames stop exactly there
  //- for a background/occluded tab, a hidden or offscreen iframe, and any
  //- headless capture or session-recording harness that doesn't drive the
  //- compositor — and the logo (z-200) usually unmounts a frame earlier, which
  //- is why the stuck frame has no logo on it either.
  //-
  //- Timers fire in all of those cases (throttled to ~1 Hz when hidden, but they
  //- fire), so the splash now always clears — worst case it pops instead of
  //- fading. Anything added here that hides the game MUST stay timer-driven.
  div.splash-backdrop.no-os-ui(
    v-if="!backdropGone"
    :class="{ 'splash-backdrop--out': backdropHidden }"
    :style="backdropStyle"
  )
    //- the backdrop art is painted on a canvas (recorders and replays that drop CSS/img files still show it)

  //- Logo only renders during the loading sequence. Once `done` flips
  //- true (progress = 100% OR the 4s fallback fires), the logo fades out
  //- and unmounts — it deliberately does NOT shrink to the top-left
  //- corner like the previous splash flow.
  div.no-os-ui.splash-logo(
    v-if="!logoGone && !hasStatic"
    ref="logoRef"
    class="fixed z-[200] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
    :class="{ 'splash-logo--out': backdropHidden }"
  )
    div(class="relative flex flex-col items-center")
      div(:style="sizeStyle")
        BakedImg(:src="logoSrc" class="w-full h-full" aria-hidden="true")

      //- Loading Text
      div.absolute.-bottom-8(class="mt-0 flex flex-col items-center gap-1")
        canvas.pct-canvas(ref="pctEl" width="160" height="44" :aria-label="shown + '%'")

      div.stuck-hint.mt-4(v-if="showStuckHint") {{ t('loading.tooLong') }}
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import useAssets from '@/use/useAssets'
import { prependBaseUrl } from '@/utils/function'
import { stopLoading, startGameplay } from '@/use/useCrazyGames'
import { armFirstLoadInterstitial, notifySplashGone, playPrerollBeforeIntro } from '@/use/useFirstLoadInterstitial'
import { notifyIntroSplashGone, whenIntroDone, whenIntroGameplay } from '@/use/useIntro'
import { onForcedDarkGuardClear } from '@/use/useForcedDarkModeGuard'

const { t } = useI18n()

import BakedImg from '@/components/atoms/BakedImg.vue'
import { markLoaderGone, sceneProgress, sceneReady } from '@/use/useSceneReady'
const logoSrc = prependBaseUrl('images/brand/speed-miner-logo.webp')
// the page's own splash already shows the logo, the bar and the number: this one's are only for a page without it
const hasStatic = typeof document !== 'undefined' && !!document.getElementById('static-splash')
// the percentage is drawn on a canvas too (DOM text is invisible to canvas-only recorders)
const pctEl = ref<HTMLCanvasElement | null>(null)
const drawPct = () => {
  const c = pctEl.value
  const g = c?.getContext('2d')
  if (!c || !g) return
  g.clearRect(0, 0, c.width, c.height)
  g.font = "800 34px 'Baloo 2', ui-rounded, system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#3b2416'; g.strokeText(`${shown.value}%`, c.width / 2, c.height / 2)
  g.fillStyle = '#ffd23a'; g.fillText(`${shown.value}%`, c.width / 2, c.height / 2)
}

// The backdrop is the painted cave with its digging miners from index.html (`#loader-scene`): it is there from the first
// byte and stays until the game is ready, so nothing changes under the player's eyes. This element only covers it
// (see-through), and takes the scene down with itself. Without the scene (tests, a host page) it paints a warm fallback.
const loaderScene = typeof document === 'undefined' ? null : document.getElementById('loader-scene')
const backdropStyle = loaderScene ? { background: 'transparent' } : { background: '#2a170c' }

const { loadingProgress, preloadAssets } = useAssets()
// assets in is not enough: leaving then showed a blank screen for seconds on a slow device
// while the game scene was still parsing, so the splash also waits for its first frames
const progress = computed(() => loadingProgress.value)
// what the player reads: the splash's own assets, then the first stage's paintings as they
// land (the bar must keep moving while the loader waits for them)
// 100 only once the game is up: until then the shell's own assets are worth 10, the first screen's paintings the next 80
const shown = computed(() => {
  if (sceneReady.value) return progress.value
  if (sceneProgress.value > 0) return Math.round(10 + sceneProgress.value * 0.8)
  return progress.value >= 100 ? 10 : Math.min(90, progress.value)
})
// redrawn at most ten times a second: one redraw per arriving sprite cost real startup time
let pctDue = false
watch(shown, () => { if (pctDue) return; pctDue = true; setTimeout(() => { pctDue = false; drawPct() }, 100) })

// The static splash (index.html) is the first thing a player sees and, on a slow machine, the only thing for seconds: it carries
// its own bar and percentage, fed from here. It creeps (class `indet`) until the first real number arrives. The drive is
// never allowed to jump: each new number is a stretch of its own that takes at least MS_PER_PERCENT per percent (a cached
// load still crosses the bar in a little over a second), run by a CSS transition so a busy main thread does not stall it.
const MS_PER_PERCENT = 11
const FINISH_MS = 220
const CREEP = { to: 20, ms: 2500 } // matches the `indet` animation in index.html
let barFrom = 0, barTo = 0, barStart = 0, barMs = 0
let labelTimer: number | null = null
/** True once the drill has visibly arrived at the diamond: the loader waits for that before it leaves. */
const barFull = ref(false)
const barAt = (): number => (barMs ? barFrom + (barTo - barFrom) * Math.min(1, (Date.now() - barStart) / barMs) : barTo)
const readOut = (): void => {
  const el = document.getElementById('static-splash')
  if (!el) return
  const now = barAt()
  const label = el.querySelector('.splash-pct')
  if (label) label.textContent = now >= 1 ? `${Math.round(now)}%` : ''
  if (now >= 100) { el.classList.add('full'); barFull.value = true; return }
  if (now < barTo) labelTimer = window.setTimeout(readOut, 40)
}
const feedStaticSplash = (pct: number) => {
  const el = document.getElementById('static-splash') as HTMLElement | null
  if (!el) return
  const p = Math.max(0, Math.min(100, Math.round(pct)))
  if (p <= 0 || p <= barTo) return
  let from = barAt()
  if (el.classList.contains('indet')) {
    // take over exactly where the creep is
    from = Math.min(p, CREEP.to * Math.min(1, performance.now() / CREEP.ms))
    el.style.setProperty('--d', '0s')
    el.style.setProperty('--p', String(from))
    el.classList.remove('indet')
    void el.offsetWidth
  }
  barFrom = from; barTo = p; barStart = Date.now()
  // with the game ready the player waits only for the bar: the last stretch is quick
  barMs = sceneReady.value ? FINISH_MS : Math.max(150, (p - from) * MS_PER_PERCENT)
  el.style.setProperty('--d', `${barMs / 1000}s`)
  el.style.setProperty('--p', String(p))
  if (labelTimer !== null) clearTimeout(labelTimer)
  readOut()
}
// Not `immediate`: until `preloadAssets()` runs, the loader still holds its resting value of 100, which is not progress.
watch(shown, (v) => feedStaticSplash(v))
let pctTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => { drawPct(); pctTimer = setInterval(drawPct, 800) })
onUnmounted(() => { if (pctTimer) clearInterval(pctTimer) })

void preloadAssets()

// First-load interstitial — GameMonetize and GamePix. Both portals' moderation
// requires an ad right after the game loads (GM's rejection text: "Ads should
// be shown the first time after the game loads"). This game has no Play
// button — it boots straight into the battle — so a first-PLAY placement
// would never fire; the post-splash readiness watcher is the only path, and
// it is the only first-ad path armed on either build.
// Every env read is a static literal so Rollup DCEs the entire branch (helper
// module included) on other platform builds — same pattern as the Playgama /
// GamePix loading signals further down.
if (import.meta.env.VITE_APP_GAMEPIX === 'true' || import.meta.env.VITE_APP_GAME_MONETIZE === 'true') {
  armFirstLoadInterstitial()
}

const done = ref(false)
const backdropHidden = ref(false)
// `*Gone` = removed from the DOM. `done` / `backdropHidden` only START the
// respective fade (a CSS class); a timer one fade-length later does the
// unmount. See the template header for why this is not a `<Transition>`.
const logoGone = ref(false)
const backdropGone = ref(false)
// Keep in sync with the two `transition-duration`s in the <style> block.
const LOGO_FADE_MS = 350
const BACKDROP_FADE_MS = 400
const showStuckHint = ref(false)
let stuckHintId: number | null = null
let logoGoneId: number | null = null
let backdropGoneId: number | null = null

// Start the fade → unmount one fade-length later. `+ 80 ms` of slack so a
// frame-starved page still gets the element out even if the CSS transition
// never visibly ran (it pops instead of fading — always better than a splash
// that outlives the game).
watch(backdropHidden, (hidden) => {
  if (!hidden || !loaderScene) return
  loaderScene.classList.add('hidden')
  window.setTimeout(() => loaderScene.remove(), BACKDROP_FADE_MS + 80)
})
// the logo leaves WITH the backdrop, not before it: alone, the backdrop is a blank screen
watch(backdropHidden, (hidden) => {
  if (!hidden || logoGoneId !== null) return
  logoGoneId = window.setTimeout(() => { logoGone.value = true }, LOGO_FADE_MS + 80)
})
watch(backdropHidden, (hidden) => {
  if (!hidden || backdropGoneId !== null) return
  backdropGoneId = window.setTimeout(() => { backdropGone.value = true }, BACKDROP_FADE_MS + 80)
})

const viewportSize = ref(Math.min(window.innerWidth, window.innerHeight))
const logoRef = ref<HTMLElement | null>(null)

const onResize = () => {
  viewportSize.value = Math.min(window.innerWidth, window.innerHeight)
}

let settleFallbackId: number | null = null

onMounted(() => {
  window.addEventListener('resize', onResize)

  // the static splash from index.html is the loading screen the player sees: logo, painted bar, percentage and line
  const staticSplash = document.getElementById('static-splash')
  if (staticSplash) {
    // it carries the painted loading bar, so it stays for the whole wait and leaves with the backdrop. Down from its
    // first-byte z-index to just above this loader's logo, so nothing a portal lays over the game ends up underneath.
    staticSplash.style.zIndex = '201'
    const dropStatic = () => { staticSplash.classList.add('hidden'); setTimeout(() => staticSplash.remove(), 500) }
    // the line under the bar, in the player's language (it follows once the locale has loaded)
    const quote = staticSplash.querySelector('.splash-quote')
    watchEffect(() => { if (quote) quote.textContent = showStuckHint.value ? t('loading.tooLong') : t('loading.quit') })
    watch(backdropHidden, (hidden) => { if (hidden) dropStatic() }, { immediate: true })
  }

  // Hard fallback so the splash always clears, even if the asset loader never reports 100% (offline / blocked images / dropped
  // requests). The level's art is now part of the load, so this waits long enough for a slow connection to finish it.
  // assets stuck: give up at 7 s. Assets in but the scene still parsing (a slow
  // device): keep the logo up, never longer than 20 s.
  settleFallbackId = window.setTimeout(() => {
    if (done.value) return
    if (progress.value < 100) done.value = true
    else settleFallbackId = window.setTimeout(() => { done.value = true }, 13000)
  }, 7000)
  stuckHintId = window.setTimeout(() => {
    if (!done.value) showStuckHint.value = true
  }, 8000)
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  if (settleFallbackId !== null) clearTimeout(settleFallbackId)
  if (stuckHintId !== null) clearTimeout(stuckHintId)
  if (labelTimer !== null) clearTimeout(labelTimer)
  if (logoGoneId !== null) clearTimeout(logoGoneId)
  if (backdropGoneId !== null) clearTimeout(backdropGoneId)
})

// the logo is 768×400 (≈1.92:1); it matches the static splash's min(70vmin, 384px) so the hand-over does not jump
const centeredSize = computed(() => Math.min(384, Math.floor(viewportSize.value * 0.7)))
const sizeStyle = computed(() => ({
  width: `${centeredSize.value}px`,
  height: `${Math.round(centeredSize.value / 1.92)}px`
}))

// `immediate: true` fires the handler with the current value the moment
// the watcher is set up. Without it, an asset loader that already reports
// 100% (instant boots, especially on localhost) never trips the watcher
// and the splash sits around for the full 4s `settleFallbackId` window.
watch([progress, sceneReady, barFull], ([val, ready, full]) => {
  if (val >= 100 && ready && !done.value) {
    // everything is in: let the drill finish its drive first (the fallback timers below still apply)
    if (hasStatic && !full) { feedStaticSplash(100); return }
    setTimeout(() => { done.value = true }, hasStatic ? 250 : 100)
  }
}, { immediate: true })

let cgLoadSignaled = false
const signalGameReadyToCG = () => {
  if (cgLoadSignaled) return
  cgLoadSignaled = true
  try {
    // Hot-loading is done and we boot straight into the arena → close the CG
    // loading phase AND flag gameplay as started. We deliberately do NOT pair a
    // gameplayStop() with the basic launch; only the CG full release stops it
    // on menus (see useModalGameplayGate). Both wrappers no-op off CrazyGames.
    stopLoading()
    // A first-timer's story intro is not gameplay: the launch gameplayStart()
    // waits for the player's first touch in the Last Stand prologue (or the
    // intro's end if they never touch it); immediate for everyone else.
    // Both wait behind the forced-dark notice ("please turn off dark mode"):
    // loadingStop above is NOT held — loading did finish — but play has not
    // started while that notice covers the game.
    // The CG FULL release sends no launch start: there the portal bracket (usePortalGameplay) reports play itself, from the
    // first dive on — the surface and the workshop the game boots into are menus, not play. The basic launch never stops,
    // so its one start stays here.
    if (import.meta.env.VITE_APP_CRAZY_GAMES_FULL_RELEASE !== 'true') onForcedDarkGuardClear(() => whenIntroGameplay(startGameplay))
    else {
      // the bracket goes live with the splash; it then reports play only while a dive runs (it holds itself behind the
      // forced-dark notice and the intro)
      void import('@/use/usePortalGameplay').then(({ notifyPortalGameLive }) => notifyPortalGameLive())
    }
  } catch (e) { console.warn('[FLogoProgress] CG ready-to-play failed', e) }
}

// Playgama's `game_ready` is certification-mandatory — fire it on the same
// splash-resolved edge as CG's loadingStop. The plugin guards the message
// internally so it fires once even if the watcher re-triggers.
//
// Gate uses the inline `import.meta.env.VITE_APP_*` literal (NOT the
// `isPlaygama` re-export from `useUser`) so Rollup can statically
// eliminate the dynamic-import branch on non-Playgama builds. The
// cross-module constant propagation isn't reliable enough for the
// re-exported `const` to be recognised as a build-time literal, and
// without DCE every build picks up a ~5 KB lazy `playgamaPlugin` chunk
// it never loads. Same pattern in `main.ts`.
let playgamaLoadSignaled = false
const signalGameReadyToPlaygama = () => {
  if (playgamaLoadSignaled) return
  if (import.meta.env.VITE_APP_PLAYGAMA !== 'true') return
  playgamaLoadSignaled = true
  void import('@/utils/playgamaPlugin').then(({ playgamaGameLoadingStop }) => {
    try { playgamaGameLoadingStop() }
    catch (e) { console.warn('[FLogoProgress] Playgama game_ready failed', e) }
  })
}

// Feed the Bridge's own loading logo. v2 moved this off the deleted
// `bridge.game` module onto `bridge.setGameLoadingProgress(percent)`, and the
// Bridge renders that overlay BY DEFAULT on every platform except Yandex/Y8
// (`disableLoadingLogo` in the config would suppress it). We deliberately keep
// it — it is Playgama's own branding on their own portal, and suppressing a
// portal's loading UI is the kind of deviation a reviewer notices — but an
// overlay stuck at 0% while our splash loads underneath is worse than no
// overlay, so it gets the real number.
//
// Rounded + deduped: `progress` ticks on every asset, and each report walks
// the Bridge's DOM overlay.
let playgamaProgressPromise: Promise<typeof import('@/utils/playgamaPlugin')> | null = null
let lastReportedProgress = -1
if (import.meta.env.VITE_APP_PLAYGAMA === 'true') {
  watch(progress, (val) => {
    const pct = Math.max(0, Math.min(100, Math.round(val)))
    if (pct === lastReportedProgress) return
    lastReportedProgress = pct
    if (!playgamaProgressPromise) playgamaProgressPromise = import('@/utils/playgamaPlugin')
    void playgamaProgressPromise
      .then(({ playgamaSetLoadingProgress }) => playgamaSetLoadingProgress(pct))
      .catch(() => undefined)
  }, { immediate: true })
}

// GamePix's `gameLoaded` is the analogous certification-critical edge —
// the toolkit's pause/resume self-test requires a complete
// `customLoading → gameLoading(0..100) → gameLoaded` chain or
// `processLoadingEvent` dies on every pause click. The plugin guards the
// `gameLoaded` fire internally so re-triggering is harmless. Same
// `import.meta.env` literal pattern as the Playgama branch above so
// non-GamePix builds DCE the dynamic-import entirely.
let gamepixLoadSignaled = false
const signalGameReadyToGamepix = () => {
  if (gamepixLoadSignaled) return
  if (import.meta.env.VITE_APP_GAMEPIX !== 'true') return
  gamepixLoadSignaled = true
  void import('@/utils/gamepixPlugin').then(({ gamePixGameLoadingStop }) => {
    try { gamePixGameLoadingStop() }
    catch (e) { console.warn('[FLogoProgress] GamePix gameLoaded failed', e) }
  })
}

// Yandex's `LoadingAPI.ready()` is certification-mandatory — fire it on the
// same splash-resolved edge as CG / Playgama / GamePix. Cert text: "At the
// moment when the user can start playing the game, the LoadingAPI.ready()
// method from Game Ready must be called." The plugin guards the call
// internally so re-triggering is harmless. Same `import.meta.env` literal
// pattern as the platform branches above so non-Yandex builds DCE the
// dynamic-import entirely.
let yandexLoadSignaled = false
const signalGameReadyToYandex = () => {
  if (yandexLoadSignaled) return
  if (import.meta.env.VITE_APP_YANDEX !== 'true') return
  yandexLoadSignaled = true
  void import('@/utils/yandexPlugin').then(({ yandexLoadingReady }) => {
    try { yandexLoadingReady() }
    catch (e) { console.warn('[FLogoProgress] Yandex LoadingAPI.ready failed', e) }
  })
}

// Poki's `gameLoadingFinished()` is the ONE strictly-required SDK call — every
// byte transferred before it counts toward the load-size metric P4D reports.
// Same splash-resolved edge as CG's `loadingStop` / Playgama's `game_ready` /
// GamePix's `gameLoaded` / Yandex's `LoadingAPI.ready()`; the plugin guards it
// internally so a re-trigger is harmless.
//
// `notifyPortalGameLive()` rides along on the same edge: this game boots straight
// into a live arena, so "the splash is gone" IS "the simulation is running".
// That opens the gameplay bracket — which the plugin then HOLDS until the
// player's first trusted gesture, so nothing is reported for a player who has
// not touched anything yet. See `usePortalGameplay.ts`.
//
// Same `import.meta.env` literal pattern as the branches above so non-Poki
// builds DCE the dynamic import entirely (this component is in the obfuscator's
// exclude list, which is what keeps the `'@/…'` specifier resolvable).
let pokiLoadSignaled = false
const signalGameReadyToPoki = (clearedAtMs: number) => {
  if (pokiLoadSignaled) return
  if (import.meta.env.VITE_APP_POKI !== 'true') return
  pokiLoadSignaled = true
  void import('@/utils/pokiPlugin').then(({ pokiGameLoadingFinished, pokiReportLoad }) => {
    try { pokiGameLoadingFinished() }
    catch (e) { console.warn('[FLogoProgress] Poki gameLoadingFinished failed', e) }
    // how long the loading screen held the player, and whether they were looking at the tab meanwhile (Poki's recordings show
    // "Game tab in background" without saying whether the game made them wait)
    try { pokiReportLoad(clearedAtMs) }
    catch (e) { console.warn('[FLogoProgress] Poki load report failed', e) }
  })
  void import('@/use/usePortalGameplay').then(({ notifyPortalGameLive }) => {
    try { notifyPortalGameLive() }
    catch (e) { console.warn('[FLogoProgress] Poki game-live signal failed', e) }
  })
}

watch(done, (isDone) => {
  if (isDone) {
    const clearedAtMs = performance.now() // since navigation start: HTML, bundle and level art all count
    setTimeout(() => {
      backdropHidden.value = true
      markLoaderGone() // background art and sounds may start now
      signalGameReadyToCG()
      signalGameReadyToPlaygama()
      signalGameReadyToGamepix()
      signalGameReadyToYandex()
      signalGameReadyToPoki(clearedAtMs)
      // Starts the first-time story intro's beat clock (no-op for returning
      // players — nothing is showing). Held while the forced-dark notice is
      // up, so a first-timer's story never plays behind it. On GameMonetize
      // the story also waits for the pre-roll: GM's moderation wants the ad
      // right after load, and the story must not run underneath it.
      onForcedDarkGuardClear(() => {
        if (import.meta.env.VITE_APP_GAME_MONETIZE === 'true') {
          void playPrerollBeforeIntro().finally(notifyIntroSplashGone)
        } else {
          notifyIntroSplashGone()
        }
      })
      // Triggers the GameMonetize / GamePix first-load interstitial (no-op on
      // other builds — the orchestrator was never armed). Runs alongside the platform
      // `game_ready` / `gameLoaded` signals so the ad lands immediately once
      // the splash is gone and the SDK is fillable — or, for a first-timer,
      // once the story intro ends: no ad before or on top of the story.
      // Also behind the forced-dark notice: no ad before or over it.
      onForcedDarkGuardClear(() => whenIntroDone(notifySplashGone))
    }, 150)
  }
})
</script>

<style scoped lang="sass">
.no-os-ui
  caret-color: transparent
  user-select: none
  -webkit-user-select: none
  -webkit-touch-callout: none
  -webkit-tap-highlight-color: transparent

  &, & *
    -webkit-user-drag: none

.percentage-text
  font-size: 1.2rem
  font-weight: bold
.splash-bg-canvas
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  pointer-events: none
.pct-canvas
  width: 80px
  height: 22px

// The two fades below are the former `splash-fade` / `logo-fade` <Transition>
// leaves, re-expressed as state classes. Same durations, same easing, same
// end state — but the element's removal is a `setTimeout`, not a
// `transitionend` that a frame-starved page never delivers.
.splash-backdrop
  position: fixed
  inset: 0
  z-index: 150
  transition: opacity 0.4s ease-out

.splash-backdrop--out
  opacity: 0
  pointer-events: none

.splash-logo
  transition: opacity 0.35s ease-out, transform 0.35s ease-out

.splash-logo--out
  opacity: 0
  transform: translate(-50%, -50%) scale(0.85)
  pointer-events: none

.stuck-hint
  color: rgba(255, 200, 0, 0.85)
  font-size: 0.9rem
  text-align: center
  max-width: 80vw
</style>
