<script setup lang="ts">
/** The two speed buttons: the daily free +60 % and the 1× / 1.5× switch (see game/miner/boost.js). */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CoinIcon from './CoinIcon.vue'
import GameIcon from '@/components/icons/GameIcon.vue'
import RewardAdIcon from '@/components/atoms/RewardAdIcon.vue'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { fastPrice, giftAvailable } from '@/game/miner/boost.js'
import { fmtMoney } from '@/game/miner/config.js'
import { hud, minerGame } from '@/game/miner/host'
import { isRewardedReady } from '@/use/useAds'

const { t } = useI18n()
const s = computed(() => minerGame.value?.state)
// the daily gift is there from the very start; the 1× / 1.5× switch (which costs something) from the second run on
const open = computed(() => !!s.value?.boost && hud.mode !== 'return' && hud.mode !== 'results')
const speedOpen = computed(() => ((s.value?.tut ?? 0) & 1) === 1)

const gift = computed(() => {
  const st = s.value
  if (!st?.boost) return null
  if (hud.giftRun) return 'running'
  if (st.boost.giftArmed) return 'armed'
  return giftAvailable(st) ? 'offer' : null
})
const fastOn = computed(() => !!s.value?.boost?.fastOn && s.value.boost.fastLeft > 0)
const left = computed(() => {
  const sec = Math.ceil(s.value?.boost?.fastLeft ?? 0)
  return sec > 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : ''
})
const price = computed(() => (s.value ? fmtMoney(fastPrice(s.value)) : ''))

const busy = ref(false)
const claim = (): void => { if (gift.value === 'offer') minerGame.value?.claimGiftBoost() }
const choose = async (on: boolean): Promise<void> => {
  if (busy.value) return
  busy.value = true
  try { await minerGame.value?.setFast(on) } finally { busy.value = false }
}
</script>

<template lang="pug">
.boosts(v-if="open" :class="{ drilling: hud.mode === 'drill', shop: hud.mode === 'shop' }")
  button.boost.gift(v-if="gift" type="button" :class="gift" :aria-label="t('miner.boostGift')" @click.stop="claim")
    img.bicon(v-if="hasArt('surface/boost')" :src="artUrl('surface/boost')" alt="")
    GameIcon.bicon(v-else name="gift")
    span.btext
      b(v-if="gift === 'offer'") {{ t('miner.boostGift') }}
      em +60%
  .speed(v-if="speedOpen" role="group" :aria-label="t('miner.fastOn')")
    img.sicon(v-if="hasArt('surface/turbo')" :src="artUrl('surface/turbo')" alt="")
    GameIcon.sicon(v-else name="bolt")
    .pillbox
      button.seg(type="button" :class="{ active: !fastOn }" :aria-pressed="!fastOn" @click.stop="choose(false)") 1×
      .fastwrap
        button.seg.fast(type="button" :class="{ active: fastOn }" :disabled="busy" :aria-pressed="fastOn" @click.stop="choose(true)") 1.5×
        //- the price (or the time left) hangs over the side it belongs to
        .hint(:class="{ run: fastOn }")
          template(v-if="left") {{ left }}
          //- (not class "ad": ad blockers hide any .ad element)
          RewardAdIcon.vidmark(v-else-if="isRewardedReady")
          template(v-else)
            CoinIcon(sm)
            | {{ price }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.boosts
  position: absolute
  left: calc(0.8rem + env(safe-area-inset-left, 0px))
  bottom: calc(0.8rem + env(safe-area-inset-bottom, 0px))
  display: flex
  gap: 0.6rem
  align-items: flex-end
  pointer-events: none
  z-index: 3
  font-weight: 900
  color: var(--ui-text)

.boost
  +tech-plate(var(--ui-gold), tech-fill(var(--ui-gold), 26%), 0.7rem)
  pointer-events: auto
  display: flex
  align-items: center
  gap: 0.45rem
  min-height: 3.6rem
  padding: 0.35rem 0.9rem 0.35rem 0.6rem
  font: inherit
  color: var(--ui-text)
  cursor: pointer
  text-shadow: var(--ui-text-outline)
  &:active
    translate: 0 0.12rem
  &.on
    --plate-edge: var(--ui-ok)

.bicon
  width: 3rem
  height: 3rem
  object-fit: contain
  flex: none
// the speed engine is wider than tall: drawn a little over its square, the layout unmoved
img.bicon
  scale: 1.22

.btext
  display: flex
  flex-direction: column
  align-items: flex-start
  line-height: 1.1
  b
    font-size: 1.25rem
  em
    font-style: normal
    font-size: 1.1rem
    color: var(--ui-gold)
    display: flex
    align-items: center
    gap: 0.2rem

.vidmark
  width: 1.4rem
  height: 1.4rem

.gift.offer
  animation: jump 1.6s ease-in-out infinite
  .bicon
    animation: wiggle 1.6s ease-in-out infinite

@keyframes jump
  0%, 60%, 100%
    scale: 1
  68%
    scale: 1.12 0.9
  76%
    scale: 0.94 1.08
  86%
    scale: 1.03
@keyframes wiggle
  0%, 60%, 100%
    rotate: 0deg
  70%
    rotate: -14deg
  80%
    rotate: 11deg
  90%
    rotate: -6deg

// the 1× | 1.5× switch: one pill, two sides, the chosen side lit
.speed
  +tech-plate(var(--ui-cyan), tech-fill(var(--ui-cyan), 18%), 0.7rem)
  pointer-events: auto
  position: relative
  display: flex
  align-items: center
  gap: 0.4rem
  min-height: 3.6rem
  padding: 0.3rem 0.5rem
  text-shadow: var(--ui-text-outline)

.sicon
  width: 2.6rem
  height: 2.6rem
  object-fit: contain
  flex: none

.pillbox
  display: flex
  gap: 0.15rem
  padding: 0.18rem
  border-radius: 999px
  background: rgba(20, 10, 4, 0.55)
  box-shadow: inset 0 0.15rem 0.3rem rgba(0, 0, 0, 0.5)

.seg
  font: inherit
  font-size: 1.2rem
  min-width: 3.4rem
  min-height: 2.4rem
  padding: 0 0.6rem
  border: 0
  border-radius: 999px
  background: transparent
  color: rgba(255, 246, 226, 0.65)
  cursor: pointer
  transition: background 0.18s, color 0.18s, scale 0.12s
  &:active
    scale: 0.92
  &.active
    color: #3b2416
    text-shadow: none
    background: linear-gradient(180deg, #ffe27a, #f7a000)
    box-shadow: 0 0.12rem 0 #8a5a00, inset 0 0.1rem 0 rgba(255, 255, 255, 0.6)
    animation: seg-pop 0.35s ease-out
  &.fast.active
    color: #fff
    text-shadow: 0 0.06em 0 #14522a
    background: linear-gradient(180deg, #8dff8a, #23a33a)
    box-shadow: 0 0.12rem 0 #14652a, inset 0 0.1rem 0 rgba(255, 255, 255, 0.5)

.fastwrap
  position: relative
  display: flex

.hint
  position: absolute
  left: 50%
  bottom: 100%
  translate: -50% -0.15rem
  pointer-events: none
  display: flex
  align-items: center
  gap: 0.2rem
  padding: 0.05rem 0.6rem
  border-radius: 999px
  background: #3b2416
  border: 2px solid #e0b04a
  color: var(--ui-gold)
  font-size: 0.95rem
  white-space: nowrap
  &.run
    color: #8dff8a

@keyframes seg-pop
  0%
    scale: 0.8
  60%
    scale: 1.12
  100%
    scale: 1

@media (min-width: 521px)
  .speed
    min-height: 4.6rem
    padding: 0.4rem 0.8rem
  .sicon
    width: 3.6rem
    height: 3.6rem
  .seg
    font-size: 1.65rem
    min-width: 4.6rem
    min-height: 3.2rem
  .hint
    font-size: 1.25rem
  .boost
    min-height: 4.6rem
    padding: 0.4rem 1.2rem 0.4rem 0.7rem
  .bicon
    width: 4rem
    height: 4rem
  .btext b
    font-size: 1.75rem
  .btext em
    font-size: 1.5rem
  .vidmark
    width: 1.8rem
    height: 1.8rem

// a screen held upright: the bottom edge belongs to the steering thumb (players kept hitting what stood there), so these
// stack small on the left side, above the middle. In the workshop the sheet owns the lower part: they sit just above it
@media (max-aspect-ratio: 1/1)
  .speed
    order: -1
  .boosts
    left: calc(0.5rem + env(safe-area-inset-left, 0px))
    &:not(.shop)
      top: 40%
      bottom: auto
      flex-direction: column
      align-items: flex-start
      gap: 0.7rem
    &.shop
      bottom: calc(min(52vh, 34rem) + 0.7rem + env(safe-area-inset-bottom, 0px))
  .boost
    min-height: 3rem
    padding: 0.2rem 0.5rem 0.2rem 0.35rem
  .speed
    min-height: 3rem
    padding: 0.2rem 0.35rem
  .sicon
    width: 1.9rem
    height: 1.9rem
  .seg
    font-size: 1rem
    min-width: 2.7rem
    min-height: 2.1rem
    padding: 0 0.35rem
  .hint
    font-size: 0.8rem
  .bicon
    width: 2.3rem
    height: 2.3rem
  .btext b
    font-size: 1rem
  .btext em
    font-size: 0.9rem

// a phone on its side: the workshop takes the right half, so the buttons stay small enough for the left one
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .boosts
    gap: 0.35rem
  .boost
    min-height: 2.8rem
    padding: 0.2rem 0.5rem 0.2rem 0.35rem
  .speed
    min-height: 2.8rem
    padding: 0.2rem 0.35rem
  .sicon
    width: 1.8rem
    height: 1.8rem
  .seg
    font-size: 0.95rem
    min-width: 2.5rem
    min-height: 2rem
    padding: 0 0.3rem
  .bicon
    width: 2.1rem
    height: 2.1rem
  .btext b
    font-size: 0.95rem
  .btext em
    font-size: 0.95rem
  .hint
    font-size: 0.95rem

@media (max-width: 520px)
  .boosts
    gap: 0.35rem
  @media (max-aspect-ratio: 1/1)
    .boosts.shop
      bottom: calc(min(58vh, 36rem) + 0.6rem + env(safe-area-inset-bottom, 0px))
  .boost
    min-height: 2.5rem
    padding: 0.1rem 0.35rem 0.1rem 0.2rem
  .speed
    min-height: 2.5rem
    padding: 0.1rem 0.25rem
    gap: 0.2rem
  .bicon, .sicon
    width: 1.7rem
    height: 1.7rem
  .btext b
    font-size: 0.85rem
  .btext em
    font-size: 0.8rem
  .seg
    font-size: 0.9rem
    min-width: 2.4rem
    min-height: 1.9rem
  .hint
    font-size: 0.72rem

// a phone held upright, drilling: right under the fuel and cargo gauges
@media (max-width: 520px) and (max-aspect-ratio: 1/1)
  .boosts.drilling:not(.shop)
    top: calc(8.1rem + env(safe-area-inset-top, 0px))

// a phone on its side: the thumbs steer from the lower corners, so these go up, beside the gauges
// (in the workshop nothing is steered: they keep the bottom left there)
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .boosts:not(.shop)
    top: calc(3.7rem + env(safe-area-inset-top, 0px))
    bottom: auto
    left: calc(12.6rem + env(safe-area-inset-left, 0px))
    flex-direction: column
    align-items: flex-start
    gap: 0.9rem
  // (the price hangs over the 1.5x side: keep the switch first, with room for it)
  .boosts:not(.shop) .speed
    order: -1
    margin-top: 1.1rem
  // the price tag: small, and off to the right of the depth badge above it
  .boosts .hint
    left: 82%
    font-size: 1rem
    translate: -50% 0.05rem

@media (prefers-reduced-motion: reduce)
  .gift.offer, .gift.offer .bicon
    animation: none
</style>
