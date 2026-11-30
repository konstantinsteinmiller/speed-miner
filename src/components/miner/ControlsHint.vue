<script setup lang="ts">
/**
 * The first dive's "how to steer" card, above the surface button for ten seconds: A/D and the arrow keys with a sliding
 * mouse on a computer, a gloved hand dragging on a touch screen. No words to read.
 * One-button play: the space bar tapping, and the bore's arrow turning down, left, down, right with each tap.
 */
import { useI18n } from 'vue-i18n'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { isOneButton } from '@/use/useUser'
import { BORE_CYCLE } from '@/game/miner/oneButton.js'
import KeyHint from './KeyHint.vue'

const { t } = useI18n()
const img = (name: string): string | undefined => (hasArt(`ui/${name}`) ? artUrl(`ui/${name}`)! : undefined)
const key = img('keycap')
const boreArrow = (axis: number): string => (axis < 0 ? '←' : axis > 0 ? '→' : '↓')
const keyStyle = key ? { backgroundImage: `url(${key})` } : undefined
const mouse = img('mouse'), swipe = img('swipe'), handUp = img('hand-up'), handTap = img('hand-tap')
</script>

<template lang="pug">
.controls-hint(role="img" :aria-label="t(isOneButton ? 'miner.steerHintSpace' : 'miner.steerHint')")
  .desk.one(v-if="isOneButton")
    KeyHint(k="space")
    i.sep
    .cycle
      b(v-for="(axis, n) in BORE_CYCLE" :key="n" :style="{ animationDelay: n * 0.8 + 's' }") {{ boreArrow(axis) }}
  .desk(v-else)
    .keys
      .pair
        span.cap.left(:class="{ plain: !key }" :style="keyStyle"): b A
        span.cap.right(:class="{ plain: !key }" :style="keyStyle"): b D
      .pair
        span.cap.left(:class="{ plain: !key }" :style="keyStyle"): b ←
        span.cap.right(:class="{ plain: !key }" :style="keyStyle"): b →
    i.sep
    .slide
      img.mouse(v-if="mouse" :src="mouse" alt="")
      img.swipe(v-if="swipe" :src="swipe" alt="")
  .touch
    img.swipe(v-if="swipe" :src="swipe" alt="")
    .finger
      img.up(v-if="handUp" :src="handUp" alt="")
      img.tap(v-if="handTap" :src="handTap" alt="")
</template>

<style scoped lang="sass">
.controls-hint
  position: absolute
  right: calc(0.8rem + env(safe-area-inset-right, 0px))
  bottom: calc(6.2rem + env(safe-area-inset-bottom, 0px))
  padding: 0.7rem 1rem
  background: linear-gradient(180deg, #fff8e8, #f4e2bd)
  border: 0.22rem solid #3b2416
  border-radius: 1.3rem
  box-shadow: 0 0.35rem 0 #3b2416, 0 0.8rem 1.4rem rgba(30, 12, 4, 0.35)
  pointer-events: none
  // pops in, bobs, and bows out just before the ten seconds are up
  animation: hint-in 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) both, hint-out 0.4s 9.6s ease-in forwards
  // a little tail pointing down to the corner the buttons live in
  &::after
    content: ''
    position: absolute
    right: 2.4rem
    bottom: -0.62rem
    width: 0.8rem
    height: 0.8rem
    background: #f4e2bd
    border: solid #3b2416
    border-width: 0 0.22rem 0.22rem 0
    rotate: 45deg

.desk
  display: flex
  align-items: center
  gap: 0.8rem
.touch
  display: none

.desk.one
  .keyhint
    font-size: 2rem
    animation: tap 0.8s ease-in-out infinite
.cycle
  display: flex
  gap: 0.25rem
  b
    width: 1.9rem
    text-align: center
    color: #4a2c18
    font-size: 1.7rem
    line-height: 1.2
    opacity: 0.3
    // one arrow lit per tap, in the order the bore turns
    animation: lit 3.2s steps(1) infinite

@keyframes tap
  0%, 40%, 100%
    translate: 0 0
  10%
    translate: 0 0.25rem
@keyframes lit
  0%
    opacity: 1
    scale: 1.3
  25%, 100%
    opacity: 0.3
    scale: 1

.keys
  display: flex
  flex-direction: column
  gap: 0.3rem
.pair
  display: flex
  gap: 0.25rem
.cap
  width: 2.7rem
  height: 2.6rem
  display: flex
  align-items: center
  justify-content: center
  background: center / 100% 100% no-repeat
  color: #4a2c18
  font-size: 1.2rem
  font-weight: 800
  line-height: 1
  &.plain
    background: #fffaf0
    border-radius: 0.4rem
    box-shadow: 0 0.25rem 0 #b99a70, 0 0 0 0.14rem #3b2416
  b
    margin-top: -0.35rem
  // left keys go down while the mouse slides left, right keys while it slides right
  &.left
    animation: press-left 1.6s ease-in-out infinite
  &.right
    animation: press-right 1.6s ease-in-out infinite

.sep
  width: 0.18rem
  height: 3.6rem
  border-radius: 1rem
  background: rgba(59, 36, 22, 0.25)

.slide
  display: flex
  flex-direction: column
  align-items: center
  width: 7.2rem
  .mouse
    height: 4.6rem
    animation: slide 1.6s ease-in-out infinite
  .swipe
    width: 100%
    margin-top: -0.3rem

.touch
  position: relative
  width: 11rem
  height: 6.8rem
  .swipe
    position: absolute
    left: 0
    right: 0
    top: 0.2rem
    width: 100%
  .finger
    position: absolute
    left: 50%
    bottom: -0.4rem
    width: 5rem
    height: 5rem
    margin-left: -1.7rem
    animation: slide-wide 1.6s ease-in-out infinite
    img
      position: absolute
      inset: 0
      width: 100%
      height: 100%
      object-fit: contain
    .up
      animation: lift 3.2s steps(1) infinite
    .tap
      animation: press 3.2s steps(1) infinite

@media (hover: none), (pointer: coarse)
  .desk, .desk.one
    display: none
  .controls-hint .touch
    display: block

// (upright, the buttons the tail points at have moved up the sides)
@media (max-aspect-ratio: 1/1)
  .controls-hint
    bottom: calc(2rem + env(safe-area-inset-bottom, 0px))
    &::after
      display: none

// (a phone on its side: the buttons it pointed at are up under the top row)
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  .controls-hint
    bottom: calc(1rem + env(safe-area-inset-bottom, 0px))
    &::after
      display: none

@keyframes hint-in
  from
    opacity: 0
    scale: 0.4
@keyframes hint-out
  to
    opacity: 0
    scale: 0.7
    translate: 0 1rem
@keyframes slide
  0%, 100%
    translate: -1.1rem 0
    rotate: -10deg
  50%
    translate: 1.1rem 0
    rotate: 10deg
@keyframes slide-wide
  0%, 100%
    translate: -2.4rem 0
  50%
    translate: 2.4rem 0
@keyframes press-left
  0%, 30%, 100%
    translate: 0 0.22rem
    filter: brightness(0.9) sepia(0.35) saturate(2.2)
  45%, 80%
    translate: 0 0
    filter: none
@keyframes press-right
  0%, 30%, 100%
    translate: 0 0
    filter: none
  45%, 80%
    translate: 0 0.22rem
    filter: brightness(0.9) sepia(0.35) saturate(2.2)
// the hand hovers for the first moment of each round, then presses and drags
@keyframes lift
  0%
    opacity: 1
  14%, 100%
    opacity: 0
@keyframes press
  0%
    opacity: 0
  14%, 100%
    opacity: 1

@media (prefers-reduced-motion: reduce)
  .cap, .mouse, .finger, .desk.one .keyhint, .cycle b
    animation: none !important
</style>
