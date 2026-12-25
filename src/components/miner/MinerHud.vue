<script setup lang="ts">
import LeaderboardModal from '@/components/organisms/LeaderboardModal.vue'
import { boardModalEnabled, ensureBoard, leaderboardEnabled, rankFor } from '@/use/useLeaderboard'
import { lifetimeMetres } from '@/game/miner/state.js'
import { whenLoaderGone } from '@/use/useSceneReady'
import { formatCount } from '@/utils/localeNumber'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { btnIcon } from '@/game/miner/btnIcon'
import CoinIcon from './CoinIcon.vue'
import KeyHint from './KeyHint.vue'
import ControlsHint from './ControlsHint.vue'
import GameIcon from '@/components/icons/GameIcon.vue'
/** Top bar, run bars, transient labels (toast, hint, zone banner, relic find) and the ores flying into the cargo bay. */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fmtMoney } from '@/game/miner/config.js'
import { hud, icons, landFlyer, minerGame } from '@/game/miner/host'
import { rigPerMin } from '@/game/miner/state.js'
import { uiSound } from '@/use/uiSound'
import { adProviderName } from '@/use/useAds'
import { registerAdChordTap, type AdChordKind } from '@/use/useAdDebugChord'

const emit = defineEmits<{ (e: 'options'): void }>()
const { t, locale } = useI18n()

const state = computed(() => minerGame.value?.state)
// the wallet waits for the haul card: coins booked by the winch ride (hud.moneyHeld) show only after Collect, counting up
const wallet = computed(() => Math.max(0, (state.value?.money ?? 0) - hud.moneyHeld))
const shownMoney = ref(wallet.value)
let counting = false
let tween = 0
watch(wallet, (to) => { if (!counting) shownMoney.value = to }, { flush: 'sync' })
watch(() => hud.moneyHeld, (now, was) => {
  if (!(was > 0 && now === 0)) return
  // Collect: the held haul has just joined the wallet; count up from where the wallet stood
  const to = wallet.value, from0 = Math.max(0, to - was), t0 = performance.now(), dur = Math.min(900, 350 + was * 0.02)
  cancelAnimationFrame(tween)
  counting = true
  shownMoney.value = from0
  const step = (tnow: number): void => {
    const k = Math.min(1, (tnow - t0) / dur)
    shownMoney.value = Math.round(from0 + (to - from0) * (1 - Math.pow(1 - k, 3)))
    if (k < 1) tween = requestAnimationFrame(step)
    else { counting = false; shownMoney.value = wallet.value }
  }
  tween = requestAnimationFrame(step)
}, { flush: 'sync' })
onBeforeUnmount(() => cancelAnimationFrame(tween))
const money = computed(() => fmtMoney(shownMoney.value))
const best = computed(() => Math.floor(state.value?.best ?? 0))

// the badge's placing; the board is asked for once, after the loading screen has gone
void whenLoaderGone().then(() => ensureBoard())
const rankLabel = computed(() => {
  const rank = rankFor(lifetimeMetres(state.value))
  return rank > 0 && lifetimeMetres(state.value) > 0 ? `#${formatCount(rank, locale.value)}` : ''
})
const rate = computed(() => (state.value && rigPerMin(state.value) > 0 ? `+${fmtMoney(rigPerMin(state.value))}${t('miner.perMin')}` : ''))
const inRun = computed(() => hud.mode === 'drill')
const showSurface = computed(() => hud.mode === 'drill')

// re-trigger a CSS animation by toggling a class on the next frame
const pop = (el: HTMLElement | null): void => {
  if (!el) return
  el.classList.remove('pop')
  void el.offsetWidth
  el.classList.add('pop')
}
const moneyEl = ref<HTMLElement | null>(null)
const cargoEl = ref<HTMLElement | null>(null)
const comboEl = ref<HTMLElement | null>(null)
watch(() => hud.cargoTick, () => pop(cargoEl.value))
watch(() => hud.comboTick, () => pop(comboEl.value))

const freeStyle = hasArt('ui/freebadge') ? { backgroundImage: `url(${artUrl('ui/freebadge')})` } : undefined

// payouts: the pill pops (the coin explosion itself starts where the reward was claimed, see useCoinExplosion)
watch(() => hud.moneyTick, () => pop(moneyEl.value))

// ores flying into the cargo bay
const flyRefs = new Map<number, HTMLElement>()
const setFly = (id: number, el: unknown): void => { if (el) flyRefs.set(id, el as HTMLElement) }
watch(() => hud.flyers.length, async () => {
  await nextTick()
  for (const f of [...hud.flyers]) {
    const el = flyRefs.get(f.id)
    const target = cargoEl.value
    if (!el || !target || el.dataset.go) continue
    el.dataset.go = '1'
    const r = target.getBoundingClientRect()
    const tx = r.left + r.width * 0.5, ty = r.top + r.height * 0.5
    const mx = (f.x + tx) / 2 + (Math.random() - 0.5) * 120, my = Math.min(f.y, ty) - 80
    const anim = el.animate([
      { transform: `translate(${f.x}px,${f.y}px) translate(-50%,-50%) scale(1.3)` },
      { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) scale(1.1)`, offset: 0.45 },
      { transform: `translate(${tx}px,${ty}px) translate(-50%,-50%) scale(0.6)` }
    ], { duration: 650, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' })
    anim.onfinish = () => { flyRefs.delete(f.id); landFlyer(f.id) }
  }
})

// hidden tester chords (useAdDebugChord): only where there is an ad provider, with nothing shown
const adTap = (kind: AdChordKind): void => { if (adProviderName !== 'noop') registerAdChordTap(kind) }

const haulIcon = hasArt('icon/haul') ? artUrl('icon/haul') : null

const toggleMusic = (): void => { uiSound('ui-tap'); minerGame.value?.toggleMusic() }
const showBoard = ref(false)
const openBoard = (): void => { uiSound('ui-tap'); showBoard.value = true }
const toggleMute = (): void => { uiSound('ui-tap'); minerGame.value?.toggleMute() }
const surface = (): void => minerGame.value?.surfaceNow()
</script>

<template lang="pug">
.hud
  .hud-top
    .pill.money(ref="moneyEl" data-coin-target @pointerdown="adTap('rewarded')")
      CoinIcon
      span.num {{ money }}
      span.rate(v-if="rate") {{ rate }}
    .pill.depth(@pointerdown="adTap('interstitial')")
      span.dnum {{ hud.depth }}
      span.unit m
      span.best
        span {{ t('miner.best') }}
        |  
        span #[b {{ best }}] m
    .cargo-value.in-top(v-if="inRun")
      img.haul(v-if="haulIcon" :src="haulIcon" alt="")
      CoinIcon(v-else sm)
      | {{ fmtMoney(hud.cargoValue) }}
    .hud-btns
      //- the leaderboard badge: the trophy and the player's placing. Where the build may show a list it opens it
      component.rank-chip(v-if="leaderboardEnabled" :is="boardModalEnabled ? 'button' : 'div'" :type="boardModalEnabled ? 'button' : undefined" :class="{ plain: !rankLabel }" :aria-label="rankLabel ? `${t('leaderboard.title')}: ${rankLabel}` : t('leaderboard.title')" @click="boardModalEnabled && openBoard()")
        img.cup(v-if="hasArt('ui/trophy')" :src="artUrl('ui/trophy')" alt="")
        GameIcon(v-else name="trophy")
        b(v-if="rankLabel") {{ rankLabel }}
      button.icon-btn.music(type="button" :class="{ off: !state?.music }" :aria-label="t('miner.music')" @click="toggleMusic")
      button.icon-btn.sound(type="button" :class="{ off: state?.mute }" :aria-label="t('miner.sound')" @click="toggleMute")
      button.icon-btn.gear(type="button" :aria-label="t('options.title')" @click="emit('options')")
        GameIcon(name="settings")

  .run-hud(v-if="inRun")
    //- fuel and cargo share one frame: two rows, each icon level with the middle of its bar
    .gauges
      .bar.fuel(:class="{ low: hud.fuelLow, drain: hud.drain }")
        span.ico.ico-fuel
        .track: .fill(:style="{ width: hud.fuel * 100 + '%' }")
      .bar.cargo(ref="cargoEl" :class="{ full: hud.cargoFull }")
        span.ico.ico-cargo
        .track: .fill(:style="{ width: Math.min(100, hud.cargo / hud.cargoMax * 100) + '%' }")
        span.ctext {{ hud.cargo }}/{{ hud.cargoMax }}
    .cargo-value.in-run
      img.haul(v-if="haulIcon" :src="haulIcon" alt="")
      CoinIcon(v-else sm)
      | {{ fmtMoney(hud.cargoValue) }}
    .combo(v-if="hud.combo >= 2")
      img.cicon(v-if="hasArt('block/combo')" :src="artUrl('block/combo')" alt="")
      span {{ t('miner.combo') }} #[b(ref="comboEl") x{{ hud.combo }}]

  button.rush(v-if="showSurface && hud.rushOffer" type="button" @click="minerGame?.startRush()")
    //- a rewarded dash wears the painted movie icon in front of its label
    img.ricon(v-if="btnIcon(hud.rushAd ? 'video' : 'rocket')" :src="btnIcon(hud.rushAd ? 'video' : 'rocket')" alt="")
    KeyHint(k="KeyE")
    span.rtext
      b {{ t('miner.rushOffer') }}
      em
        template(v-if="!hud.rushAd && !hud.rushFree")
          CoinIcon(sm)
          | {{ hud.rushPrice }}
    //- the first one is free: a painted sticker with the word on it
    span.freebie(v-if="hud.rushFree" :style="freeStyle") {{ t('miner.free') }}
  .rush-count(v-if="hud.rushLeft > 0" :key="hud.rushLeft") {{ hud.rushLeft }}
  button.btn-surface(v-if="showSurface" type="button" @click="surface")
    img.bi(v-if="btnIcon('surface')" :src="btnIcon('surface')" alt="")
    KeyHint(k="KeyW")
    span {{ t('miner.surface') }}

  //- the message lane: above the drill, one message at a time
  .lane
    .zone(v-if="hud.zone" :key="hud.zone.tick")
      small {{ t('miner.zone') }}
      .zname {{ hud.zone.name }}
      em {{ hud.zone.depth }} m
    .toast(v-if="hud.toast" :key="hud.toast.tick")
      img.toast-icon(v-if="hud.toast.icon" :src="hud.toast.icon" alt="")
      span {{ hud.toast.text }}
    .hint(v-if="hud.hint") {{ hud.hint }}
    .relic-pop(v-if="hud.relic" :key="hud.relic.tick")
      img(v-if="icons.ready" :src="icons.relics[hud.relic.index]" alt="")
      div
        b {{ hud.relic.name }}
        small {{ hud.relic.set }} {{ hud.relic.n }}/{{ hud.relic.total }}
  //- not filmed by Poki's playtest recorder: its slow DOM snapshots keep showing this card long after it is gone
  ControlsHint(v-if="hud.steerLesson && showSurface" data-poki-playtest-skip="true")
  .world-preview(v-if="hud.worldPreview")
    b {{ hud.worldPreview.title }}
    span {{ hud.worldPreview.text }}
  .start-prompt(v-if="hud.startPrompt")
    span
      img.si(v-if="btnIcon('drill')" :src="btnIcon('drill')" alt="")
      KeyHint(k="space")
      b.sp-text {{ hud.startPrompt }}
  LeaderboardModal(v-if="boardModalEnabled" v-model="showBoard" :score="lifetimeMetres(state)")
  img.flyer(v-for="f in hud.flyers" :key="f.id" :ref="(el) => setFly(f.id, el)" :src="icons.ores[f.oreIndex]" alt="")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.hud
  position: absolute
  inset: 0
  pointer-events: none
  color: var(--ui-text)
  font-weight: 900
  font-size: clamp(12px, min(1.25vw, 2.25vh), 20px)

.hud-top
  position: absolute
  top: calc(0.8rem + env(safe-area-inset-top, 0px))
  left: calc(0.8rem + env(safe-area-inset-left, 0px))
  right: calc(0.8rem + env(safe-area-inset-right, 0px))
  display: flex
  gap: 0.7rem
  align-items: flex-start

.money
  color: var(--ui-gold)
  min-width: 8rem
  &.pop
    animation: bump 0.25s ease-out

.rate
  font-size: 0.85rem
  color: var(--ui-cyan-hi)
  margin-left: 0.2rem

.depth
  padding-left: 1rem
  .unit
    font-size: 1rem
    color: var(--ui-dim)
    margin-left: -0.2rem
  .best
    font-size: 0.9rem
    color: var(--ui-dim)
    margin-left: 0.6rem
    font-weight: 800
    b
      color: #fff


.hud-btns
  margin-left: auto
  display: flex
  gap: 0.5rem
  pointer-events: auto

.run-hud
  position: absolute
  left: calc(0.8rem + env(safe-area-inset-left, 0px))
  top: calc(4.6rem + env(safe-area-inset-top, 0px))
  display: flex
  flex-direction: column
  gap: 0.5rem
  width: 17rem

.fuel .fill
  background: linear-gradient(180deg, #ffe27a, #ff9d1e)
.fuel.low .fill
  background: linear-gradient(180deg, #ff8a8a, #ff2d2d)
  animation: blink 0.5s steps(2) infinite
.cargo .fill
  background: linear-gradient(180deg, #9ff0ff, #33a8ff)
.cargo.full .fill
  background: linear-gradient(180deg, #d0b3ff, #8a4dff)
.ctext
  font-size: 0.95rem
  min-width: 3.2rem
  text-align: right

.ico
  width: 1.4rem
  height: 1.4rem
  flex: none
  background: center / contain no-repeat
.ico-fuel
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='4' y='5' width='14' height='17' rx='3' fill='%23ff5a4a' stroke='%23400' stroke-width='1.5'/%3E%3Crect x='8.5' y='1.8' width='5' height='3.4' fill='%23ffd23f' stroke='%23400' stroke-width='1.2'/%3E%3Crect x='6.5' y='8' width='3' height='11' rx='1.4' fill='%23ffb0a0'/%3E%3C/svg%3E")
.ico-cargo
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M3 8l9-5 9 5v9l-9 5-9-5z' fill='%23c9884a' stroke='%23402010' stroke-width='1.5'/%3E%3Cpath d='M3 8l9 5 9-5M12 13v9' stroke='%23402010' stroke-width='1.5' fill='none'/%3E%3C/svg%3E")

.zone
  position: absolute
  left: 50%
  top: 22%
  transform: translateX(-50%)
  text-align: center
  display: flex
  flex-direction: column
  align-items: center
  animation: zoneIn 2.6s ease-out forwards
  small
    font-size: 1.1rem
    letter-spacing: 0.4em
    color: var(--ui-dim)
    text-transform: uppercase
  .zname
    font-size: clamp(2rem, 7vw, 3.6rem)
    color: #fff
    text-shadow: 0 0.25rem 0 rgba(0, 0, 0, 0.5), 0 0 2rem rgba(255, 220, 120, 0.5)
  em
    font-style: normal
    color: var(--ui-gold)
    font-size: 1.4rem

.flyer
  position: absolute
  left: 0
  top: 0
  width: 2.2rem
  height: 2.2rem
  object-fit: contain
  pointer-events: none
  z-index: 5
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6))

@keyframes bump
  0%
    transform: scale(1)
  40%
    transform: scale(1.12)
  100%
    transform: scale(1)
@keyframes blink
  50%
    opacity: 0.55
@keyframes shake
  25%
    transform: translateX(-1px) rotate(-6deg)
  75%
    transform: translateX(1px) rotate(6deg)
@keyframes zoneIn
  0%
    opacity: 0
    transform: translateX(-50%) scale(0.6)
  12%
    opacity: 1
    transform: translateX(-50%) scale(1.08)
  20%
    transform: translateX(-50%) scale(1)
  80%
    opacity: 1
  100%
    opacity: 0
    transform: translateX(-50%) translateY(-1rem)
@keyframes toastIn
  from
    opacity: 0
    transform: translate(-50%, -0.6rem)
@keyframes relicIn
  0%
    opacity: 0
    transform: translateX(-50%) scale(0.7)
  10%
    opacity: 1
    transform: translateX(-50%) scale(1.05)
  18%
    transform: translateX(-50%) scale(1)
  85%
    opacity: 1
  100%
    opacity: 0
@keyframes pulse
  50%
    transform: scale(1.07)

@media (max-width: 520px)
  .pill.depth
    min-width: 0
    gap: 0.25rem
    padding-right: 0.7rem
  .pill.depth .best
    display: flex
    align-items: flex-start
    flex-direction: column
    line-height: 1.05
    font-size: 0.62rem
    margin-left: 0.15rem
    white-space: nowrap
  .hud-top
    gap: 0.4rem
  .pill
    font-size: 1.15rem
    padding: 0.25rem 0.6rem 0.25rem 0.4rem
  .money
    min-width: 0
  .depth .best
    font-size: 0.75rem
    margin-left: 0.3rem
  .icon-btn
    width: 2.3rem
    height: 2.3rem
  .hud-btns
    gap: 0.3rem

@media (prefers-reduced-motion: reduce)
  .zone, .relic-pop, .start-prompt > span
    animation-duration: 0.01s

.pill
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 14%), 0.7rem)
  display: flex
  align-items: center
  gap: 0.45rem
  padding: 0.35rem 1.1rem 0.35rem 0.8rem
  font-size: 1.6rem
  text-shadow: var(--ui-text-outline)
.pill.money
  --plate-edge: var(--ui-gold)
  flex: none
  --plate-fill: linear-gradient(180deg, color-mix(in srgb, var(--ui-gold) 22%, var(--ui-deep-1)), var(--ui-deep-3))

.icon-btn
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 16%), 0.55rem, var(--ui-rim-w), false)
  position: relative
  width: 2.8rem
  height: 2.8rem
  min-width: 2.5rem
  min-height: 2.5rem
  padding: 0
  color: var(--ui-text)
  font-size: 1.4rem
  line-height: 1
  cursor: pointer
  &:active
    translate: 0 0.12rem
  &.off
    --plate-edge: var(--ui-slate)
    opacity: 0.55
.icon-btn.gear
  display: flex
  align-items: center
  justify-content: center
  .game-icon
    width: 60%
    height: 60%
.icon-btn.sound::before, .icon-btn.music::before
  content: ''
  position: absolute
  inset: 18%
  background: center / contain no-repeat
.icon-btn.sound::before
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23f1f6ff'%3E%3Cpath d='M3 9v6h4l5 5V4L7 9H3z'/%3E%3Cpath d='M16 8c1.5 1 2.5 2.5 2.5 4s-1 3-2.5 4' stroke='%23f1f6ff' stroke-width='2' fill='none'/%3E%3C/svg%3E")
.icon-btn.music::before
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23f1f6ff'%3E%3Cpath d='M9 18V6l11-2v12' stroke='%23f1f6ff' stroke-width='2' fill='none'/%3E%3Ccircle cx='6.5' cy='18' r='3.2'/%3E%3Ccircle cx='17.5' cy='16' r='3.2'/%3E%3C/svg%3E")

.gauges
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 12%), 0.6rem, var(--ui-edge), false)
  display: flex
  flex-direction: column
  gap: 0.2rem
  padding: 0.25rem 0.6rem
.bar
  display: flex
  align-items: center
  gap: 0.5rem
  text-shadow: var(--ui-text-outline)
  .ico, .ctext
    align-self: center
    margin-block: 0
  .ctext
    line-height: 1
  .track
    +tech-track(var(--ui-slate), 0.35rem)
    flex: 1
    height: 1rem
    margin: 0
    overflow: hidden
  .fill
    +tech-track-fill(0.35rem)
    height: 100%
    transition: width 0.12s linear
  &.pop
    animation: bump 0.2s ease-out
.gauges:has(.fuel.drain)
  --plate-edge: #ff8a28
.fuel.drain
  .fill
    background: linear-gradient(180deg, #ffc07a, #ff6a1a)
    animation: blink 0.35s steps(2) infinite
  .ico
    animation: shake 0.18s linear infinite

.cargo-value
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 14%), 0.5rem, var(--ui-edge), false)
  align-self: flex-start
  display: flex
  gap: 0.4rem
  align-items: center
  padding: 0.25rem 0.9rem 0.25rem 0.6rem
  font-size: 1.1rem
  color: var(--ui-gold)

.combo
  +tech-plate(#ff5bb0, linear-gradient(90deg, #b32a74, #c76a10), 0.55rem, var(--ui-edge), false)
  align-self: flex-start
  font-size: 1.3rem
  color: #fff
  padding: 0.2rem 0.9rem
  text-shadow: var(--ui-text-outline)
  // the chip eases in once; a combo step only ticks the number (steps come several a second)
  animation: combo-in 0.22s ease-out
  b
    display: inline-block
    &.pop
      animation: combo-tick 0.18s ease-out

@keyframes combo-in
  from
    opacity: 0
    scale: 0.85
@keyframes combo-tick
  40%
    scale: 1.18

.btn-surface
  +tech-plate(var(--ui-blue), tech-fill(var(--ui-blue), 28%), 0.7rem)
  position: absolute
  right: calc(0.8rem + env(safe-area-inset-right, 0px))
  bottom: calc(0.8rem + env(safe-area-inset-bottom, 0px))
  pointer-events: auto
  font: inherit
  font-size: 1.05rem
  min-height: 2.75rem
  color: var(--ui-text)
  padding: 0.5rem 1.2rem
  cursor: pointer
  text-transform: uppercase
  letter-spacing: 0.06em
  text-shadow: var(--ui-text-outline)
  &:active
    translate: 0 0.15rem

.toast
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 18%), 0.6rem)
  position: absolute
  left: 50%
  top: 14%
  transform: translateX(-50%)
  width: max-content
  max-width: 92vw
  padding: 0.55rem 1.4rem
  font-size: 1.15rem
  text-align: center
  text-shadow: var(--ui-text-outline)
  animation: toastIn 0.25s ease-out

.hint
  +tech-plate(var(--ui-slate), var(--ui-glass-soft), 0.6rem, var(--ui-edge))
  position: absolute
  left: 50%
  bottom: 8%
  transform: translateX(-50%)
  width: max-content
  max-width: 92vw
  padding: 0.6rem 1.4rem
  font-size: 1.25rem
  text-align: center
  animation: toastIn 0.3s ease-out

.relic-pop
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 24%), 0.8rem)
  position: absolute
  left: 50%
  top: 30%
  transform: translateX(-50%)
  display: flex
  align-items: center
  gap: 0.8rem
  width: max-content
  max-width: 92vw
  padding: 0.5rem 1.3rem 0.5rem 0.8rem
  animation: relicIn 1.8s ease-out forwards
  img
    width: 3.2rem
    height: 3.2rem
    object-fit: contain
  b
    display: block
    font-size: 1.25rem
    color: var(--ui-gold-hi)
  small
    color: var(--ui-dim)

// the look at the Moon: toy lettering high in its sky
.world-preview
  position: absolute
  left: 4%
  right: 4%
  top: 10%
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.4rem
  text-align: center
  color: #fff3c9
  font-weight: 900
  -webkit-text-stroke: 0.22em #3b2416
  paint-order: stroke fill
  animation: preview-in 4s both
  b
    font-size: clamp(1.8rem, 7vw, 3.4rem)
    color: #ffd23f
  span
    font-size: clamp(1rem, 4vw, 1.6rem)

@keyframes preview-in
  0%
    opacity: 0
    scale: 0.6
  10%
    opacity: 1
    scale: 1.08
  16%, 90%
    opacity: 1
    scale: 1
  100%
    opacity: 0

.start-prompt
  position: absolute
  left: 0
  right: 0
  bottom: 14%
  text-align: center
  > span
    +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 30%), 0.9rem)
    display: inline-block
    max-width: 92vw
    font-size: clamp(1.4rem, 4.6vw, 2.3rem)
    color: #fff
    padding: 0.6rem 2rem
    text-transform: uppercase
    letter-spacing: 0.06em
    text-shadow: var(--ui-text-outline)
    animation: pulse 1.1s ease-in-out infinite

:global(html.miner-art .ico-fuel)
  background-image: var(--art-icon-tank)
:global(html.miner-art .ico-cargo)
  background-image: var(--art-icon-cargo)

// ── cartoon pop-ins: grow, overgrow, squash, settle. `scale` / `rotate` are their own properties, so they never fight
// the `transform` that places a label. ──
.toast, .hint, .zone, .relic-pop, .combo, .start-prompt > span, .cargo-value
  will-change: scale
.toast
  display: flex
  align-items: center
  gap: 0.5rem
  animation: pop-in 0.52s cubic-bezier(0.3, 0.7, 0.4, 1) both
.toast-icon
  width: 2rem
  height: 2rem
  object-fit: contain
  animation: wiggle 0.7s 0.2s ease-in-out both
.hint
  animation: pop-in 0.55s both
.zone
  animation: zone-pop 2.6s both
  .zname
    animation: pop-big 0.6s 0.05s both
  small, em
    animation: pop-in 0.5s 0.22s both
.relic-pop
  animation: relic-show 1.8s both
  img
    animation: wiggle 0.9s 0.25s ease-in-out both
.start-prompt > span
  animation: pop-in 0.55s both, breathe 1.1s 0.55s ease-in-out infinite
// the same bit as on the DRILL button, in front of the very first call to action
.start-prompt > span
  .si
    display: inline-block
    width: 1.9em
    height: 1.9em
    margin: -0.6em 0.35em -0.5em -0.5em
    object-fit: contain
    vertical-align: middle
  .keyhint
    font-size: 0.7em
    margin-right: 0.6em

@keyframes pop-in
  0%
    scale: 0.2
    opacity: 0
  35%
    scale: 1.18 1.1
    opacity: 1
  55%
    scale: 0.9 0.96
  74%
    scale: 1.06 0.98
  100%
    scale: 1
    opacity: 1
@keyframes pop-big
  0%
    scale: 0.3
    rotate: -9deg
  38%
    scale: 1.34 1.18
    rotate: 5deg
  60%
    scale: 0.86 0.96
    rotate: -3deg
  80%
    scale: 1.08 0.99
    rotate: 1deg
  100%
    scale: 1
    rotate: 0deg
@keyframes zone-pop
  0%
    opacity: 0
    scale: 0.4
  9%
    opacity: 1
    scale: 1.2
  15%
    scale: 0.92
  21%
    scale: 1.04
  27%, 84%
    scale: 1
    opacity: 1
  90%
    scale: 1.1
  100%
    scale: 0.5
    opacity: 0
@keyframes relic-show
  0%
    opacity: 0
    scale: 0.2
  14%
    opacity: 1
    scale: 1.2 1.12
  22%
    scale: 0.9 0.96
  30%
    scale: 1.05
  38%, 84%
    scale: 1
    opacity: 1
  90%
    scale: 1.1
  100%
    scale: 0.4
    opacity: 0
@keyframes wiggle
  0%, 100%
    rotate: 0deg
  25%
    rotate: -16deg
  50%
    rotate: 12deg
  75%
    rotate: -6deg
@keyframes breathe
  50%
    scale: 1.07

@media (prefers-reduced-motion: reduce)
  .toast, .hint, .zone, .zone .zname, .zone small, .zone em, .relic-pop, .relic-pop img, .toast-icon, .combo, .combo b.pop, .start-prompt > span
    animation: none

// the zone name: toy lettering with the same warm outline as the pickups
.zone
  top: 21%
  .zname, em, small
    -webkit-text-stroke: 0.22em #3b2416
    paint-order: stroke fill
    text-shadow: 0 0.12em 0 #3b2416
  .zname
    color: #ffd23f
    line-height: 1.1
    padding: 0 0.3em
  small
    color: #fff6e2
    letter-spacing: 0.3em
  em
    color: #fff6e2
// the find card sits low, clear of the zone name and the toasts
.relic-pop
  top: auto
  bottom: 17%

// phones: banners are small and sit low, so they never cover what just jumped out of the ground
@media (max-width: 520px)
  .toast
    top: auto
    bottom: 13%
    width: max-content
    max-width: 88vw
    font-size: 0.95rem
    padding: 0.25rem 0.7rem
    line-height: 1.15
  .toast-icon
    width: 1.5rem
    height: 1.5rem
  .relic-pop
    bottom: 22%
  .hint
    font-size: 0.95rem

.cargo-value.in-top
  display: none
.start-prompt > span
  display: inline-flex
  align-items: center
  justify-content: center
// (a selector of its own weight: the painted plate sets its padding too)
.start-prompt > span:has(.sp-text)
  padding-inline: 1.1rem
.sp-text
  font: inherit

// labels fill their plates: bigger on anything wider than a phone
@media (min-width: 521px)
  .pill
    font-size: 2.15rem
    line-height: 1.15
    :deep(.coin)
      width: 2.1rem
      height: 2.1rem
  .rate
    font-size: 1.35rem
  .depth .unit
    font-size: 1.55rem
  .depth .best
    font-size: 1.4rem
  .bar
    .ico
      width: 1.9rem
      height: 1.9rem
  .ctext
    font-size: 1.3rem
    min-width: 4rem
  .run-hud
    width: 21rem
  .cargo-value
    font-size: 1.45rem
  .combo
    font-size: 1.7rem
  .icon-btn
    width: 3.3rem
    height: 3.3rem
  .toast
    font-size: 1.45rem
  .hint
    font-size: 1.5rem

.btn-surface
  display: flex
  align-items: center
  gap: 0.45rem
  .bi
    width: 2.4em
    height: 2.4em
    margin-block: -0.6em
    object-fit: contain

.combo
  display: flex
  align-items: center
  gap: 0.35rem
  // the plate always grows with its count: never squeezed by a narrow column, so x10 stays inside the painted edge
  width: max-content
  max-width: none
  white-space: nowrap
  > span, > .cicon
    flex: none
  .cicon
    width: 2em
    height: 2em
    margin-block: -0.45em
    object-fit: contain
    animation: flame 0.5s ease-in-out infinite alternate
@keyframes flame
  to
    scale: 1.14
    rotate: 6deg

// the FREE sticker on the dash button, tilted over its corner
.freebie
  position: absolute
  left: -1.3rem
  top: -1.6rem
  width: 4.4rem
  height: 4.4rem
  display: flex
  align-items: center
  justify-content: center
  text-align: center
  rotate: -14deg
  border-radius: 50%
  background: #e8452c center / 100% 100% no-repeat
  color: #fff6dc
  font-size: 0.95rem
  font-weight: 900
  line-height: 1
  letter-spacing: 0
  text-transform: uppercase
  -webkit-text-stroke: 0.2em #6e1408
  paint-order: stroke fill
  animation: freebie 0.8s ease-in-out infinite alternate
.freebie[style]
  background-color: transparent

@keyframes freebie
  to
    scale: 1.12
    rotate: -4deg

// the last dash: above the surface button, hopping for attention
.rush
  +tech-plate(#ff6a2a, tech-fill(#ff6a2a, 55%), 0.8rem)
  position: absolute
  right: calc(0.8rem + env(safe-area-inset-right, 0px))
  bottom: calc(5.6rem + env(safe-area-inset-bottom, 0px))
  pointer-events: auto
  display: flex
  align-items: center
  gap: 0.5rem
  min-height: 3.8rem
  padding: 0.35rem 1rem 0.35rem 0.6rem
  font: inherit
  color: #fff
  cursor: pointer
  text-shadow: var(--ui-text-outline)
  animation: hop 1.1s cubic-bezier(0.3, 0.6, 0.4, 1) infinite
  &:active
    translate: 0 0.12rem
  .ricon
    width: 3.2rem
    height: 3.2rem
    object-fit: contain
  .rtext
    display: flex
    flex-direction: column
    align-items: flex-start
    line-height: 1.1
    b
      font-size: 1.45rem
      text-transform: uppercase
    em
      font-style: normal
      display: flex
      align-items: center
      gap: 0.25rem
      font-size: 1.25rem
      color: #ffe680
  .vidmark
    width: 1.5rem
    height: 1.5rem

.rush-count
  position: absolute
  left: 50%
  top: 15%
  translate: -50% 0
  font-size: 5rem
  color: #ffd23f
  -webkit-text-stroke: 0.16em #3b2416
  paint-order: stroke fill
  animation: count 0.9s ease-out both

@keyframes hop
  0%, 55%, 100%
    transform: translateY(0) scale(1)
  15%
    transform: translateY(-0.9rem) scale(0.94, 1.08)
  30%
    transform: translateY(0) scale(1.12, 0.88)
  42%
    transform: translateY(-0.3rem) scale(0.98, 1.02)
@keyframes count
  from
    scale: 1.8
    opacity: 0
  25%
    opacity: 1
    scale: 0.95
  to
    scale: 0.8
    opacity: 0.5

@media (max-width: 520px)
  .rush
    bottom: calc(4.6rem + env(safe-area-inset-bottom, 0px))
    min-height: 3rem
    .ricon
      width: 2.4rem
      height: 2.4rem
    .rtext b
      font-size: 1.05rem
    .rtext em
      font-size: 0.95rem
@media (prefers-reduced-motion: reduce)
  .rush, .rush-count
    animation: none

// banners keep to their own strips, clear of the rig and of the labels below it: news at the very top, the find card
// at the very bottom
@media (min-width: 521px)
  .toast
    top: 0.9rem
  .zone
    top: 5.2rem
  .relic-pop
    bottom: 0.9rem

// a narrow phone: the four top buttons stand two by two, or the depth readout is squeezed out of the row
@media (max-width: 430px)
  .hud-btns
    display: grid
    grid-template-columns: repeat(2, auto)
    flex: none

// a phone on its side: news drops below the money row instead of lying over it and the buttons
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .toast
    top: 4.4rem
    left: 28%
    z-index: 6
    max-width: 44vw
    width: max-content
    font-size: 0.9rem
    line-height: 1.15
    padding: 0.25rem 0.7rem

// the leaderboard badge wears the same wood as the money pill
.rank-chip
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 22%), 0.55rem, var(--ui-edge), false)
  pointer-events: auto
  display: flex
  align-items: center
  justify-content: center
  gap: 0.3rem
  height: 3.3rem
  min-width: 3.3rem
  padding: 0 0.65rem
  font: inherit
  font-size: 1.15rem
  color: var(--ui-gold)
  text-shadow: var(--ui-text-outline)
  white-space: nowrap
  b
    color: var(--ui-text)
  :deep(svg), > svg
    width: 1.6rem
    height: 1.6rem
    flex: none
  .cup
    width: 2.2rem
    height: 2.2rem
    object-fit: contain
    flex: none
    filter: drop-shadow(0 0.1rem 0 rgba(30, 16, 8, 0.55))

button.rank-chip
  cursor: pointer
  &:active
    translate: 0 0.12rem

@media (max-width: 520px)
  .rank-chip
    height: 2.5rem
    min-width: 2.5rem
    padding: 0 0.3rem
    gap: 0.15rem
    font-size: 0.75rem
    :deep(svg), > svg
      width: 1.1rem
      height: 1.1rem
    .cup
      width: 1.6rem
      height: 1.6rem

// a screen held upright: nothing to press along the bottom edge, where the steering thumb rests. Surface and the last
// dash stand small on the right side, above the middle (the free boost and the speed switch mirror them on the left)
@media (max-aspect-ratio: 1/1)
  .btn-surface
    top: 27%
    bottom: auto
    right: calc(0.5rem + env(safe-area-inset-right, 0px))
    flex-direction: column
    gap: 0.15rem
    min-width: 3.9rem
    padding: 0.3rem 0.35rem
    font-size: 0.64rem
    .bi
      width: 1.9rem
      height: 1.9rem
      margin-block: 0
  .rush
    top: calc(27% + 6.4rem)
    bottom: auto
    right: calc(0.5rem + env(safe-area-inset-right, 0px))
    flex-direction: column
    gap: 0.1rem
    min-width: 4.4rem
    max-width: 6.4rem
    min-height: 0
    padding: 0.35rem 0.35rem
    .ricon
      width: 2.3rem
      height: 2.3rem
    .rtext
      align-items: center
      text-align: center
      b
        font-size: 0.8rem
      em
        font-size: 0.85rem
  // (the sticker small on the corner: stacked, a big one covers the button's icon)
  .rush .freebie
    width: 2.7rem
    height: 2.7rem
    left: -1.5rem
    top: -0.7rem
    font-size: 0.62rem

// ── a phone held upright ──
@media (max-width: 520px) and (max-aspect-ratio: 1/1)
  .cargo-value.in-top
    display: flex
    align-self: flex-start
    flex: none
    white-space: nowrap
    pointer-events: none
    padding: 0.2rem 0.4rem 0.2rem 0.3rem
    font-size: 0.9rem
  .cargo-value.in-run
    display: none
  // the combo chip stands at the left edge below the boost buttons, a little above the middle (the Surface button
  // mirrors it on the right): clear of the gauges, the drill's column and the steering thumb
  .run-hud .combo
    position: fixed
    left: calc(0.5rem + env(safe-area-inset-left, 0px))
    top: 40%
    z-index: 3
  .hud-btns
    justify-items: end
  // the leaderboard badge a quarter smaller, the placing in it a fifth bigger
  .hud-btns .rank-chip
    height: 1.9rem
    min-width: 1.9rem
    padding: 0 0.2rem
    gap: 0.1rem
    font-size: 0.9rem
    border-width: 0.3rem 0.4rem
    border-image-width: 0.3rem 0.4rem
    :deep(svg), > svg
      width: 0.85rem
      height: 0.85rem
    .cup
      width: 1.2rem
      height: 1.2rem

// ── a phone on its side: the thumbs steer from the lower corners, so surface and the last dash go up under the top row ──
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .btn-surface
    top: calc(5.1rem + env(safe-area-inset-top, 0px))
    bottom: auto
  // the keycap under the button's zoom still reads (~12 px at a 764 × 385 Chromebook)
  .btn-surface .keyhint, .rush .keyhint
    font-size: 1.15em
  .rush
    top: calc(10.8rem + env(safe-area-inset-top, 0px))
    bottom: auto

// ── the message lane ──
// The drill is held about a third down the screen and everything below it is the way ahead: what the game says goes
// ABOVE the drill, and the lane places it (the boxes above only keep their looks).
.lane
  position: absolute
  left: 0
  right: 0
  top: calc(0.8rem + env(safe-area-inset-top, 0px))
  margin-inline: auto
  display: flex
  justify-content: center
  width: fit-content
  // the free middle of the top row, between the depth counter and the rank chip
  max-width: min(30rem, 36vw)
  > .toast, > .hint, > .zone, > .relic-pop
    position: static
    transform: none
    max-width: 100%
  > .zone small
    display: none
  > .toast, > .hint
    font-size: 1rem
    line-height: 1.15
    padding-block: 0.15rem

// held upright: between the left column (speed, boost) and the right edge, under the gauges
@media (max-aspect-ratio: 1/1)
  .lane
    left: auto
    right: 0.5rem
    margin-inline: 0
    top: 13%
    // (the top row has no free middle here: under the gauges, right of the left column)
    max-width: calc(100vw - 10rem)
    > .toast, > .hint
      font-size: 0.9rem
      padding: 0.2rem 0.6rem
      line-height: 1.15
    > .zone
      font-size: 0.75em

// a phone on its side: only the middle of the top row is free above the drill
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .lane
    top: calc(0.25rem + env(safe-area-inset-top, 0px))
    max-width: min(19rem, 36vw)
    > .toast, > .hint
      font-size: 0.85rem
      padding: 0.1rem 0.5rem
      line-height: 1.1
    > .zone, > .relic-pop
      font-size: 0.7em
    // one line, so the name never lies over the rig and the free-boost button
    > .zone .zname
      font-size: 1.7rem
      white-space: nowrap
    > .zone em
      font-size: 0.9rem

// the two badges take taps (see adTap); quick ones must not zoom the page or select the number
.pill.money, .pill.depth
  pointer-events: auto
  touch-action: manipulation
  user-select: none

.cargo-value .haul
  width: 1.5em
  height: 1.5em
  margin-block: -0.25em
  object-fit: contain
  vertical-align: middle
</style>
