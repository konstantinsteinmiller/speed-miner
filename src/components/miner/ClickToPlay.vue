<script setup lang="ts">
/** "Click to play": a full-screen cover with one line of text and no button; a click anywhere starts the game (see useClickToPlay). */
import { useI18n } from 'vue-i18n'
import { clickToPlayOpen } from '@/use/useClickToPlay'

const { t } = useI18n()
</script>

<template lang="pug">
  .click-to-play(v-if="clickToPlayOpen" role="presentation" data-poki-playtest-skip="true")
    span.ctp-text {{ t('miner.clickToPlay') }}
</template>

<style scoped lang="sass">
.click-to-play
  position: absolute
  inset: 0
  z-index: 60
  display: flex
  align-items: center
  justify-content: center
  cursor: pointer
  background: rgba(14, 10, 26, 0.62)
  user-select: none
  touch-action: none

.ctp-text
  max-width: 88vw
  text-align: center
  font-weight: 900
  font-size: clamp(1.6rem, 5vw, 3.2rem)
  letter-spacing: 0.04em
  text-transform: uppercase
  color: #fff6dc
  text-shadow: 0 0.12em 0 #3b2416, 0 0 0.12em #3b2416, 0 0 1.2rem rgba(255, 200, 90, 0.55)
  animation: ctp-breathe 1.4s ease-in-out infinite

@keyframes ctp-breathe
  50%
    transform: scale(1.06)

@media (prefers-reduced-motion: reduce)
  .ctp-text
    animation: none
</style>
