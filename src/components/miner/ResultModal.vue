<script setup lang="ts">
import RankBadge from '@/components/molecules/RankBadge.vue'
import { lifetimeMetres } from '@/game/miner/state.js'
import { btnIcon } from '@/game/miner/btnIcon'
import CoinIcon from './CoinIcon.vue'
import { rectOf, spawnCoinExplosion } from '@/use/useCoinExplosion'
/** The haul card after a run: depth, the ores brought up, finds, depth bonus, and the total counting up. */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { RELICS, coreDepth, fmtMoney, planetFor } from '@/game/miner/config.js'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { stats } from '@/game/miner/state.js'
import { icons, minerGame, screens } from '@/game/miner/host'

const { t } = useI18n()
const r = computed(() => screens.results)
const shown = ref(0)
const busy = ref(false)

const oreChips = computed(() => {
  const counts = new Map<number, { n: number; v: number }>()
  for (const c of r.value?.cargo ?? []) {
    const e = counts.get(c.ore) ?? { n: 0, v: 0 }
    e.n++; e.v += c.value; counts.set(c.ore, e)
  }
  return [...counts.entries()].sort((a, b) => b[1].v - a[1].v).map(([ore, e]) => ({ ore, ...e }))
})
const finds = computed(() => {
  const g = minerGame.value
  const mult = g ? stats(g.state).valueMult : 1
  return (r.value?.relics ?? []).map((ri) => ({ name: RELICS[ri] ? g?.nm(RELICS[ri]) ?? '' : '', value: (RELICS[ri]?.value ?? 0) * mult }))
})
const msText = computed(() => {
  const ms = r.value?.ms ?? []
  if (!ms.length) return ''
  return ms.length > 2 ? `${ms[0]?.depth}–${ms[ms.length - 1]?.depth}` : ms.map((m) => m.depth).join(', ')
})

// how far it still is to the next world, shown after every dive
const ahead = computed(() => {
  const g = minerGame.value
  if (!r.value || !g) return null
  const next = planetFor(g.state.prestige + 1) as unknown as { id: string }
  const goal = coreDepth(g.state.prestige), best = Math.min(goal, Math.floor(g.state.best))
  const view = next.id === 'moon' && hasArt('planet/moonpeek') ? artUrl('planet/moonpeek') : g.planetIcon(next, 96)
  return { name: t('miner.planet.' + next.id), goal, best, view }
})

watch(r, (v) => {
  if (!v) return
  const start = performance.now(), dur = 900
  const step = (now: number): void => {
    if (!screens.results) return
    const f = Math.min(1, (now - start) / dur)
    shown.value = v.total * (1 - Math.pow(1 - f, 3))
    if (f < 1) {
      if (Math.random() < 0.5) minerGame.value?.audio.coin((now / 40) | 0)
      requestAnimationFrame(step)
    }
  }
  requestAnimationFrame(step)
})

const collect = async (video: boolean, e?: Event): Promise<void> => {
  if (busy.value) return
  busy.value = true
  const from = rectOf(e), total = r.value?.total ?? 0
  try {
    const ok = await minerGame.value?.closeResults(video)
    if (ok && total > 0) spawnCoinExplosion({ from, count: video ? 30 : 20 })
  } finally { busy.value = false }
}
</script>

<template lang="pug">
FModal(:model-value="!!r" :title="t('miner.resultsTitle')" :is-closable="false" :close-on-backdrop="false" @escape="collect(false)")
  .res(v-if="r")
    .res-depth {{ t('miner.depthReached') }} #[b {{ r.depth }} m]
      span.badge(v-if="r.newRecord") {{ t('miner.newRecord') }}
    .ores
      .chip(v-for="(c, i) in oreChips" :key="c.ore" :style="{ animationDelay: i * 0.08 + 's' }")
        img(v-if="icons.ready" :src="icons.ores[c.ore]" alt="")
        | {{ c.n }}×
        small {{ fmtMoney(c.v) }}
    .line(v-for="f in finds" :key="f.name") ★ {{ f.name }} #[b +{{ fmtMoney(f.value) }}]
    .line(v-if="r.bonus > 0") {{ t('miner.milestone') }} ({{ msText }} m) #[b +{{ fmtMoney(r.bonus) }}]
    .total
      | {{ t('miner.total') }}
      b
        CoinIcon
        |  {{ fmtMoney(shown) }}
    //- where the deepest drill ever stands among all players
    .rank-row: RankBadge(:score="lifetimeMetres(minerGame?.state)")
    .ahead(v-if="ahead")
      img(:src="ahead.view" alt="")
      .abody
        .ahead-head
          b {{ ahead.name }}
          span {{ ahead.best }} / {{ ahead.goal }} m
        .abar: .afill(:style="{ width: Math.max(4, (ahead.best / ahead.goal) * 100) + '%' }")
  template(#footer)
    FButton(v-if="r?.canDouble" type="warning" :img="btnIcon('video')" :label="t('miner.triple') + ' ×3'" :is-disabled="busy" @click="(e: Event) => collect(true, e)")
    FButton(type="success" key-hint="space" data-space :img="btnIcon('collect')" :label="t('miner.collect')" :is-disabled="busy" @click="(e: Event) => collect(false, e)")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.res
  display: flex
  flex-direction: column
  gap: 0.7rem
  align-items: center
  padding: 0.3rem 0.4rem
  min-width: min(80vw, 22rem)

.ahead
  display: flex
  align-items: center
  gap: 0.6rem
  width: 100%
  img
    width: 5.2rem
    height: 3rem
    object-fit: cover
    border-radius: 0.5rem
    border: 0.14rem solid #3b2416
.abody
  flex: 1
.ahead-head
  display: flex
  justify-content: space-between
  gap: 0.5rem
  font-size: 0.9rem
  // a short landscape screen zooms the window down (--ui-scale): ~11.5 px at a 764 × 385 Chromebook
  @media (max-height: 500px) and (min-aspect-ratio: 1/1)
    font-size: 1rem
.abar
  height: 0.7rem
  margin-top: 0.25rem
  padding: 2px
  border-radius: 999px
  background: #1c0e06
.afill
  height: 100%
  border-radius: 999px
  background: linear-gradient(180deg, #b6f4ff, #33c3ff 60%, #1676d6)

.res-depth
  font-size: 1.3rem
  b
    color: var(--ui-cyan-hi)
    margin-left: 0.4rem
    font-size: 1.7rem

.ores
  display: flex
  flex-wrap: wrap
  gap: 0.4rem
  justify-content: center

.line
  color: var(--ui-text)
  b
    color: var(--ui-gold)

.total
  font-size: 1.5rem
  b
    color: var(--ui-gold)
    margin-left: 0.5rem
    font-size: 2rem


@keyframes pop
  from
    opacity: 0
    transform: scale(0.6)

.badge
  +tech-plate(var(--ui-danger), tech-fill(var(--ui-danger), 60%), 0.4rem, var(--ui-edge), false)
  display: inline-block
  margin-left: 0.6rem
  padding: 0.1rem 0.7rem
  color: #fff
  font-size: 0.85rem
  text-transform: uppercase
  animation: pop 0.5s ease-out
.chip
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 14%), 0.5rem, var(--ui-edge), false)
  display: flex
  align-items: center
  gap: 0.3rem
  padding: 0.2rem 0.7rem 0.2rem 0.4rem
  animation: pop 0.35s ease-out backwards
  img
    width: 2rem
    height: 2rem
    object-fit: contain
  small
    color: var(--ui-gold-hi)

.rank-row
  display: flex
  justify-content: center
  &:empty
    display: none
</style>
