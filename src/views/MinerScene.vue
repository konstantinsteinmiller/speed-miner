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
import ResultModal from '@/components/miner/ResultModal.vue'
import MinerModals from '@/components/miner/MinerModals.vue'
import OptionsModal from '@/components/organisms/OptionsModal.vue'
import { Game } from '@/game/miner/game.js'
import { createUiBridge, minerGame, resetScreens } from '@/game/miner/host'
import { loadMiner, saveMiner } from '@/game/miner/progress'
import { applyArtUi } from '@/game/miner/artUi'
import { markSceneReady, whenLoaderGone } from '@/use/useSceneReady'
import { isAudioPaused, isGamePaused } from '@/use/useGamePause'
import { setDuelActive } from '@/use/usePortalGameplay'
import { playResultInterstitial, tickBreakInterstitial } from '@/use/useBreakInterstitial'
import { isRewardedReady, showRewardedAd } from '@/use/useAds'
import { triggerHappytime } from '@/use/useCrazyGames'
import { gamePixHappyMoment } from '@/utils/gamepixPlugin'
import { prefs } from '@/use/usePrefs'
import useUser from '@/use/useUser'

const { t } = useI18n()
const { userSoundVolume } = useUser()
const root = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const showOptions = ref(false)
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
    onPlayTime: (dt: number) => { if (dt > 0) tickBreakInterstitial(dt) },
    rewardedReady: () => isRewardedReady.value,
    rewarded: () => showRewardedAd(),
    resultBreak: () => playResultInterstitial(),
    onHappy: () => { triggerHappytime(); gamePixHappyMoment() },
    isTouch: window.matchMedia('(pointer: coarse)').matches
  })
  minerGame.value = game
  applyArtUi() // the painted UI kit over the tech plates
  game.held = 'all' // the loader owns the screen until the scene has painted once
  game.boot()
  if (import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname)) game.installDebugApi()
  game.applyAudio()
  // the first screen's paintings come in before the loader clears (never longer than 8 s: the drawings stand in)
  void Promise.race([game.loadFirstArt(), new Promise((r) => setTimeout(r, 8000))]).then(() => {
    game.held = 'sim' // paint the surface under the loader, still frozen
    markSceneReady()
  })
  void Promise.race([whenLoaderGone(), new Promise((r) => setTimeout(r, 12000))]).then(() => {
    game.held = null
    game.last = performance.now()
    void game.loadSoonArt() // everything below the surface streams in behind the game
  })

  stopWatchers.push(
    watch(isGamePaused, (paused) => { if (paused) game.releaseInput(); else game.last = performance.now() }),
    watch(isAudioPaused, (gated) => game.audio.setAdMuted(gated), { immediate: true }),
    watch(userSoundVolume, (v) => game.audio.setVolume(Number(v)), { immediate: true }),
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
    canvas.miner-canvas(ref="canvas")
    MinerHud(@options="showOptions = true")
    ShopPanel
    BoostBar
    GoalsHud
    ResultModal
    MinerModals
    OptionsModal(:is-open="showOptions" @close="showOptions = false")
</template>

<style scoped lang="sass">
.miner-scene
  position: fixed
  inset: 0
  overflow: hidden
  background: #120d1e
  touch-action: none
  user-select: none
  -webkit-user-select: none

.miner-canvas
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  display: block
</style>
