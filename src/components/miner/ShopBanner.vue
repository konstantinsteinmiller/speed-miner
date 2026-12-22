<script setup lang="ts">
/**
 * The CrazyGames banner in the workshop, between the boost row and the shop panel (see game/miner/shopBanner.ts for the
 * box). CrazyGames' rules (docs.crazygames.com/sdk/banners, /requirements/ads): only on a screen the player stays on,
 * never in play, never over game UI, entirely inside the window; the SDK refreshes a visible banner on its own (never
 * by hand) and a container may be asked again only 20 s after the last request.
 *
 * - The box comes from the room the layout really leaves, measured once a second while the workshop is up and applied
 *   only after two equal readings (the panel's enter transition, the camera settling, the gift button coming and going).
 * - Asked only once the element exists (nextTick) and nothing covers it; a request wanted while covered is held.
 * - Covered (a window, an ad, the dark-mode notice, a hidden tab): `visibility: hidden`, the banner kept, so closing a
 *   window never leaves an empty box for 20 s. Leaving the workshop or a new box: cleared.
 * - Dev: `?bannerpreview` outlines the box with the ad size that would fit, no SDK call.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { hud, minerGame } from '@/game/miner/host'
import { bannerCovered, bannerFit, bannerScreen, sameBox, shopBannerBox, type Box } from '@/game/miner/shopBanner'
import { clearCrazyBanner, requestCrazyResponsiveBanner } from '@/use/useCrazyGames'
import { isAdShowing, isSdkAdPlaying, isVisibilityHidden } from '@/use/useGamePause'
import { isAnyModalOpen } from '@/use/useModalState'
import { forcedDarkBlocking } from '@/use/useForcedDarkModeGuard'
import { introActive } from '@/use/useIntro'
import { clickToPlayOpen } from '@/use/useClickToPlay'

const ID = 'sm-shop-banner'
const COOLDOWN_MS = 20_000
const PREVIEW = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('bannerpreview')

const onScreen = computed(() => {
  const s = minerGame.value?.state
  return bannerScreen(s ? { mode: hud.mode, runs: s.runs ?? 0, tut: s.tut ?? 0 } : null)
})
const covered = computed(() => bannerCovered({
  modal: isAnyModalOpen.value,
  ad: isAdShowing.value || isSdkAdPlaying.value,
  notice: forcedDarkBlocking.value || introActive.value || clickToPlayOpen.value,
  hidden: isVisibilityHidden.value,
}))

const box = ref<Box | null>(null)
const fit = computed(() => bannerFit(box.value))
const style = computed(() => box.value && {
  left: `${box.value.x}px`, top: `${box.value.y}px`, width: `${box.value.w}px`, height: `${box.value.h}px`,
  visibility: covered.value ? 'hidden' as const : 'visible' as const,
})

/** The free strip right now, in CSS px; null when a piece of the layout is missing. */
const measure = (): Box | null => {
  const g = minerGame.value as { r?: { camY: number; ts: number }; dpr?: number; canvas?: HTMLCanvasElement } | null
  const shop = document.querySelector('.shop-panel')?.getBoundingClientRect()
  if (!g?.r || !shop || shop.width === 0) return null
  const boosts = document.querySelector('.boosts')?.getBoundingClientRect()
  const canvasTop = g.canvas?.getBoundingClientRect().top ?? 0
  const ground = canvasTop + (-g.r.camY * g.r.ts) / (g.dpr || 1) // the grass line: world y = 0
  return shopBannerBox({
    left: boosts && boosts.width > 0 ? boosts.right : 0,
    right: shop.left,
    top: ground,
    bottom: Math.min(window.innerHeight, shop.bottom),
    rowMid: boosts && boosts.width > 0 ? (boosts.top + boosts.bottom) / 2 : undefined,
  })
}

let shown = false, asking = false, lastAsk = 0, retries = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let poll: ReturnType<typeof setInterval> | undefined
/** A changed reading waiting for a second, equal one (undefined: none waiting). */
let pending: Box | null | undefined

const clearSlot = (): void => {
  clearTimeout(retryTimer)
  if (shown && !PREVIEW) clearCrazyBanner(ID)
  shown = false
  retries = 0
}

const ask = async (): Promise<void> => {
  clearTimeout(retryTimer)
  if (PREVIEW || !box.value || shown || asking || covered.value) return // covered: the watch below asks once it clears
  const wait = lastAsk + COOLDOWN_MS - Date.now()
  if (wait > 0) { retryTimer = setTimeout(() => void ask(), wait + 50); return }
  await nextTick() // the element is rendered before the SDK looks it up
  if (!box.value || covered.value) return
  asking = true
  lastAsk = Date.now()
  const r = await requestCrazyResponsiveBanner(ID)
  asking = false
  if (!box.value) { if (r === 'ok') clearCrazyBanner(ID); return } // left the workshop meanwhile
  if (r === 'ok') { shown = true; retries = 0; return }
  // the SDK's own cooldown, a box still sliding in, a video ad, no ad this time: a few tries; disabled / blocked: done
  const later = r === 'bannerCooldown' ? COOLDOWN_MS : r === 'notVisible' || r === 'videoAdPlaying' ? 1500 : r === 'unfilled' ? 30_000 : 0
  if (later && retries++ < 4) retryTimer = setTimeout(() => void ask(), later)
}

const tick = (): void => {
  const next = measure()
  if (next ? sameBox(next, box.value) : !box.value) { pending = undefined; return } // unchanged
  // changed: applied only when the next reading agrees (a panel still sliding in, the camera still settling)
  const confirmed = pending !== undefined && (next ? sameBox(next, pending) : pending === null)
  if (!confirmed) { pending = next; return }
  pending = undefined
  clearSlot()
  box.value = next
  void ask()
}

watch(onScreen, (on) => {
  clearInterval(poll)
  if (on) { poll = setInterval(tick, 1000); tick() }
  else { pending = undefined; clearSlot(); box.value = null }
}, { immediate: true })

watch(covered, (c) => { if (!c) void ask() })

onBeforeUnmount(() => { clearInterval(poll); clearSlot() })
</script>

<template lang="pug">
.shop-banner(v-if="box" :id="ID" :style="style" :class="{ preview: PREVIEW }" @pointerdown.stop @click.stop)
  //- dev-only fit check (not shown to players: no i18n)
  span.preview-label(v-if="PREVIEW") {{ box.w }}×{{ box.h }} → {{ fit ? `${fit[0]}×${fit[1]}` : 'none' }}
</template>

<style scoped lang="sass">
.shop-banner
  position: fixed
  z-index: 4
  display: flex
  align-items: center
  justify-content: center
  overflow: hidden
  pointer-events: auto
.shop-banner.preview
  outline: 2px dashed #ffe08a
  background: rgba(30, 20, 10, 0.45)
.preview-label
  color: #ffe08a
  font: 700 0.9rem/1 system-ui, sans-serif
  text-shadow: 0 1px 2px #000
</style>
