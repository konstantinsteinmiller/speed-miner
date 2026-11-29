<script setup lang="ts">
/**
 * The look ahead: the next world as a postcard, what it gives, and how far there is still to dig. Opened from the
 * planet card under the coins.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import { coreDepth, planetFor } from '@/game/miner/config.js'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { icons, minerGame, screens } from '@/game/miner/host'

const { t } = useI18n()
const s = computed(() => minerGame.value?.state)
const next = computed(() => planetFor((s.value?.prestige ?? 0) + 1) as unknown as { id: string; gravity: number; valueMult: number; ores?: [number, string, number][] })
const goal = computed(() => coreDepth(s.value?.prestige ?? 0))
const best = computed(() => Math.min(goal.value, Math.floor(s.value?.best ?? 0)))
const name = computed(() => t('miner.planet.' + next.value.id))
const card = computed(() => (next.value.id === 'moon' && hasArt('planet/moonpeek') ? artUrl('planet/moonpeek') : null))
const globe = computed(() => minerGame.value?.planetIcon(next.value, 160))
// what is new down there: its own ores
const ores = computed(() => [...new Set((next.value.ores ?? []).map(([, id]) => id))].filter((id) => hasArt(`ore/${id}`)).map((id) => ({ id, url: artUrl(`ore/${id}`)!, name: t('miner.names.' + id) })))
</script>

<template lang="pug">
FModal(:model-value="screens.peek" :title="t('miner.peekTitle', { planet: name })" @update:model-value="screens.peek = false")
  .peek(v-if="screens.peek && icons")
    .card(:class="{ plain: !card }")
      img.view(v-if="card" :src="card" alt="")
      img.globe(v-else :src="globe" alt="")
    .ores(v-if="ores.length")
      figure(v-for="o in ores" :key="o.id")
        img(:src="o.url" alt="")
        figcaption {{ o.name }}
    p.info {{ t('miner.planetInfo', { g: next.gravity, v: next.valueMult.toFixed(1) }) }}
    .peek-bar(role="progressbar" :aria-valuenow="best" aria-valuemin="0" :aria-valuemax="goal" :aria-label="name")
      .peek-fill(:style="{ width: Math.max(4, (best / goal) * 100) + '%' }")
    b.depth {{ best }} / {{ goal }} m
    p.reach {{ t('miner.peekReach', { n: goal }) }}
</template>

<style scoped lang="sass">
.peek
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.5rem
  width: min(30rem, 78vw)
  // the window can be wider than this column: keep it in the middle
  margin-inline: auto
  text-align: center
  font-weight: 800

.card
  width: 100%
  border-radius: 1rem
  overflow: hidden
  border: 0.22rem solid #3b2416
  box-shadow: 0 0.35rem 0 rgba(59, 36, 22, 0.45)
  background: radial-gradient(circle at 50% 40%, #2b3370, #0b0d24)
  &.plain
    padding: 1rem 0
.view
  display: block
  width: 100%
  max-height: 34vh
  object-fit: cover
  animation: drift 7s ease-in-out infinite alternate
.globe
  display: block
  width: 9rem
  margin: 0 auto

.ores
  display: flex
  justify-content: center
  gap: 1.2rem
  figure
    margin: 0
    font-size: 0.8rem
  img
    display: block
    width: 3.2rem
    height: 3.2rem
    object-fit: contain
    margin: 0 auto

.info, .reach
  margin: 0
.reach
  font-size: 1.05rem

.peek-bar
  width: 100%
  height: 1.1rem
  padding: 3px
  border-radius: 999px
  background: #1c0e06
.peek-fill
  height: 100%
  border-radius: 999px
  background: linear-gradient(180deg, #b6f4ff, #33c3ff 60%, #1676d6)
  transition: width 0.8s

@keyframes drift
  from
    scale: 1
  to
    scale: 1.07

@media (prefers-reduced-motion: reduce)
  .view
    animation: none
</style>
