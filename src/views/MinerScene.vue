<script setup lang="ts">
/**
 * The game scene. No main menu: the first launch drops straight into the surface ("tap to drill"), a returning
 * player lands in the workshop with their offline earnings waiting.
 *
 * Owns the canvas and the engine (`src/game/miner/game.js`) and binds it to the shell:
 *   • pause gate    — ads, a hidden tab, a platform pause or ANY open modal freeze the engine (`isGamePaused`);
 *   • audio gate    — nothing sounds under an ad (`isAudioPaused`); the engine's synth follows the effects volume;
 *   • save          — the whole record is one key of the `speed_miner_state` blob;
 *   • portal bracket — gameplayStart/Stop follow the drill run (`setDuelActive`), on top of the shell's own gates;
 *   • i18n          — every label is a `miner.*` key.
 */
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import MinerHud from '@/components/miner/MinerHud.vue'
import ShopPanel from '@/components/miner/ShopPanel.vue'
import BoostBar from '@/components/miner/BoostBar.vue'
import GoalsHud from '@/components/miner/GoalsHud.vue'
import ShopBanner from '@/components/miner/ShopBanner.vue'
import ResultModal from '@/components/miner/ResultModal.vue'
import MinerModals from '@/components/miner/MinerModals.vue'
import OptionsModal from '@/components/organisms/OptionsModal.vue'
import ClickToPlay from '@/components/miner/ClickToPlay.vue'
import { Game } from '@/game/miner/game.js'
import { createUiBridge, minerGame, resetScreens } from '@/game/miner/host'
import { loadMiner, saveMiner } from '@/game/miner/progress'
import { applyArtUi } from '@/game/miner/artUi'
import { markSceneReady, sceneProgress, whenLoaderGone } from '@/use/useSceneReady'
import { isAudioPaused, isGamePaused, isVisibilityHidden } from '@/use/useGamePause'
import { setDuelActive } from '@/use/usePortalGameplay'
import { DIVE_ADS_ENABLED, playDiveInterstitial, playResultInterstitial, tickBreakInterstitial } from '@/use/useBreakInterstitial'
import { isRewardedReady, showRewardedAd } from '@/use/useAds'
import { onCrazyAuthChange, triggerHappytime } from '@/use/useCrazyGames'
import { gamePixHappyMoment } from '@/utils/gamepixPlugin'
import { prefs } from '@/use/usePrefs'
import { sendEvent } from '@/use/useTelemetry'
import { reportRun } from '@/use/useLeaderboard'
import { isPlatformAudioMuted } from '@/use/useGamePauseAudio'
import useUser, { isOneButton } from '@/use/useUser'
import { armClickToPlay } from '@/use/useClickToPlay'

const { t } = useI18n()
const { userSoundVolume, userMusicVolume } = useUser()
const root = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const showOptions = ref(false)
// the workshop banner: CrazyGames full release only (basic launch has no ads); `?bannerpreview` outlines its box in dev
const shopBannerOn = import.meta.env.VITE_APP_CRAZY_GAMES_FULL_RELEASE === 'true'
  || (import.meta.env.DEV && new URLSearchParams(location.search).has('bannerpreview'))
const stopWatchers: (() => void)[] = []

onMounted(() => {
  if (!canvas.value || !root.value) return
  const game = new Game(canvas.value, {
    state: reactive({}),
    ui: createUiBridge(),
    t: (key: string, params?: object) => t(key, (params ?? {}) as Record<string, unknown>),
    load: () => loadMiner(),
    save: (s: object) => saveMiner(s),
    isPaused: () => isGamePaused.value,
    onPhase: (phase: string) => setDuelActive(phase === 'playing'),
    onPlayTime: (dt: number, drilling: boolean) => tickBreakInterstitial(dt, drilling),
    rewardedReady: () => isRewardedReady.value,
    rewarded: () => showRewardedAd(),
    resultBreak: () => playResultInterstitial(),
    diveBreak: DIVE_ADS_ENABLED ? () => playDiveInterstitial() : null,
    onHappy: () => { triggerHappytime(); gamePixHappyMoment() },
    track: sendEvent,
    onRecord: (depth: number, planet: number) => { void reportRun(depth, planet, { force: true }) },
    isTouch: window.matchMedia('(pointer: coarse)').matches,
    oneButton: isOneButton
  })
  minerGame.value = game
  // the game boots onto the surface or into the workshop: menus, not play. The engine reports 'playing' when a dive starts
  setDuelActive(false)
  applyArtUi() // the painted UI kit over the tech plates
  game.held = 'all' // the loader owns the screen until the scene has painted once
  game.boot()
  if (import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname)) game.installDebugApi()
  game.applyAudio()
  // the first screen's paintings come in before the loader clears (never longer than 8 s: the drawings stand in)
  void Promise.race([game.loadFirstArt((share: number) => { sceneProgress.value = share * 100 }), new Promise((r) => setTimeout(r, 8000))]).then(() => {
    game.held = 'sim' // paint the surface under the loader, still frozen
    markSceneReady()
  })
  void Promise.race([whenLoaderGone(), new Promise((r) => setTimeout(r, 12000))]).then(() => {
    game.held = null
    game.last = performance.now()
    void game.loadSoonArt() // everything below the surface streams in behind the game
  })

  // itch.io on a mouse device: the first click (before any key) hands the frame its focus, so Space never scrolls the page
  stopWatchers.push(armClickToPlay(() => game.audio.unlock()))
  // CrazyGames reloads the game on a login: store the record now (main.ts then flushes it to the cloud)
  stopWatchers.push(onCrazyAuthChange(() => game.save()))

  stopWatchers.push(
    // the last thing a leaving player does is put the page in the background: report where they were
    watch(isVisibilityHidden, (hidden) => { if (hidden) { game.tm.away(game.mode); game.quit('hidden') } else game.back() }),
    watch(isGamePaused, (paused) => { if (paused) game.releaseInput(); else game.last = performance.now() }),
    // the game has its own audio graph, so it takes both gates itself: an ad / hidden tab, and the portal's mute button
    watch(() => isAudioPaused.value || isPlatformAudioMuted.value, (gated) => game.audio.setAdMuted(gated), { immediate: true }),
    watch(userSoundVolume, (v) => game.audio.setVolume(Number(v)), { immediate: true }),
    watch(userMusicVolume, (v) => game.audio.setMusicVolume(Number(v)), { immediate: true }),
    watch(() => prefs.reduceMotion, (r) => { game.fx.reduced = !!r }, { immediate: true })
  )
})

onBeforeUnmount(() => {
  for (const s of stopWatchers) s()
  minerGame.value?.dispose()
  minerGame.value = null
  setDuelActive(false)
  resetScreens()
})
</script>

<template lang="pug">
  .miner-scene(ref="root")
    //- data-rec-layer: Poki's playtest recorder films it through utils/pokiRecording.ts
    canvas.miner-canvas(ref="canvas" data-rec-layer)
    MinerHud(@options="showOptions = true")
    ShopPanel
    BoostBar
    GoalsHud
    ShopBanner(v-if="shopBannerOn")
    ResultModal
    MinerModals
    OptionsModal(:is-open="showOptions" @close="showOptions = false")
    ClickToPlay
</template>

<style scoped lang="sass">
.miner-scene
  position: fixed
  inset: 0
  overflow: hidden
  touch-action: none
  user-select: none
  -webkit-user-select: none

.miner-canvas
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  display: block
  // on the canvas, not the scene: Poki's DOM snapshot leaves canvases out, and a scene colour would cover the filmed playfield
  background: #120d1e
</style>
