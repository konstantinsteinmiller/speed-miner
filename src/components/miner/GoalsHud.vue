<script setup lang="ts">
/** The next two goals (next machine, next planet), under the money pill on the surface and in the workshop. */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MACHINES, coreDepth, fmtMoney, planetFor } from '@/game/miner/config.js'
import { hud, minerGame, screens } from '@/game/miner/host'
import { artUrl, hasArt, postcard } from '@/game/miner/art.js'
import { absUrl } from '@/utils/absUrl'
import PlanetPeek from './PlanetPeek.vue'
import { whenLoaderGone } from '@/use/useSceneReady'

const { t } = useI18n()
const s = computed(() => minerGame.value?.state)
const open = computed(() => !!s.value?.levels && s.value.runs > 0 && (hud.mode === 'shop' || hud.mode === 'surface'))

const goals = computed(() => {
  const st = s.value, g = minerGame.value
  if (!st?.levels || !g) return []
  const rows: { key: string; icon: string; name: string; p: number; text: string; kind: string }[] = []
  const m = MACHINES.find((x) => !st.machines.includes(x.id))
  const best = Math.max(st.best, st.bestEver || 0)
  if (m) {
    const deepEnough = best >= m.depth
    rows.push({ key: m.id, kind: 'machine', icon: g.drillIcon(st.skin, st.levels, m.id), name: t('miner.names.' + m.id),
      p: deepEnough ? Math.min(1, st.money / Math.max(1, m.price)) : best / m.depth,
      text: deepEnough ? `${fmtMoney(st.money)} / ${fmtMoney(m.price)}` : t('miner.needDepth', { n: m.depth }) })
  }
  const goal = coreDepth(st.prestige)
  const next = planetFor(st.prestige + 1) as unknown as { id: string }
  rows.push({ key: 'planet', kind: 'planet', icon: g.planetIcon(next, 96), name: t('miner.planet.' + next.id),
    p: Math.min(1, st.best / goal), text: `${Math.floor(st.best)} / ${goal} m` })
  return rows
})
// the next world is a card with a view, not just a bar
// (absolute: a relative url() in a custom property resolves against the stylesheet using it, i.e. assets/ in a build)
// (its picture is not part of the first screen: asked for once the loader has gone)
const settled = ref(false)
void whenLoaderGone().then(() => { settled.value = true })
const view = computed(() => {
  const card = settled.value && s.value ? postcard((planetFor(s.value.prestige + 1) as unknown as { id: string }).id) : null
  return card ? `url("${absUrl(card)}")` : undefined
})
const peek = (): void => { minerGame.value?.click(); screens.peek = true }
</script>

<template lang="pug">
PlanetPeek
.goals-hud(v-if="open")
  component.goal(v-for="g in goals" :key="g.key" :is="g.kind === 'planet' ? 'button' : 'div'" :type="g.kind === 'planet' ? 'button' : undefined" :class="[g.kind, { near: g.p >= 0.85, view: g.kind === 'planet' && view }]" :style="g.kind === 'planet' && view ? { '--view': view } : undefined" :title="g.name" @click="g.kind === 'planet' && peek()")
    img.gicon(:src="g.icon" alt="")
    .gbody
      .ghead
        b {{ g.name }}
        em {{ Math.floor(g.p * 100) }}%
      .gbar(role="progressbar" :aria-valuenow="Math.floor(g.p * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="g.name")
        .gfill(:style="{ width: Math.max(4, g.p * 100) + '%' }")
          i.spark
      small {{ g.text }}
    img.go(v-if="g.kind === 'planet' && hasArt('ui/chevron')" :src="artUrl('ui/chevron')" alt="" aria-hidden="true")
</template>

<style scoped lang="sass">
.goals-hud
  position: absolute
  left: calc(0.8rem + env(safe-area-inset-left, 0px))
  top: calc(5.4rem + env(safe-area-inset-top, 0px))
  display: flex
  flex-direction: column
  gap: 0.4rem
  width: 16rem
  pointer-events: none
  color: #fff6e2
  font-weight: 800
  z-index: 2

.goal
  display: flex
  align-items: center
  gap: 0.45rem
  padding: 0.3rem 0.6rem 0.35rem 0.35rem
  border-radius: 0.9rem
  background: linear-gradient(180deg, rgba(74, 44, 24, 0.94), rgba(45, 25, 13, 0.94))
  border: 2px solid #c8912f
  box-shadow: 0 0.2rem 0 rgba(30, 16, 8, 0.55), inset 0 0.1rem 0 rgba(255, 232, 170, 0.35)
  animation: goal-in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.4) both

.gicon
  width: 2.3rem
  height: 2.3rem
  object-fit: contain
  flex: none
  filter: drop-shadow(0 0.1rem 0.1rem rgba(0, 0, 0, 0.5))

.gbody
  flex: 1
  min-width: 0

.ghead
  display: flex
  justify-content: space-between
  gap: 0.4rem
  font-size: 0.85rem
  line-height: 1.1
  b
    overflow: hidden
    text-overflow: ellipsis
    white-space: nowrap
  em
    font-style: normal
    color: #ffd95c

small
  display: block
  font-size: 0.7rem
  color: #e6cfa6
  line-height: 1.1

.gbar
  position: relative
  height: 0.72rem
  margin: 0.15rem 0
  padding: 2px
  border-radius: 999px
  background: #1c0e06
  box-shadow: inset 0 0.12rem 0.2rem rgba(0, 0, 0, 0.8), 0 1px 0 rgba(255, 232, 170, 0.35)

.gfill
  position: relative
  height: 100%
  border-radius: 999px
  overflow: hidden
  transition: width 0.8s cubic-bezier(0.2, 0.9, 0.3, 1.25)
  background: repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.28) 0 0.28rem, rgba(255, 255, 255, 0) 0.28rem 0.6rem), linear-gradient(180deg, #ffe680, #ff9d1e 60%, #e06a00)
  background-size: 1.32rem 100%, 100% 100%
  animation: flow 0.9s linear infinite
  &::after
    content: ''
    position: absolute
    inset: 1px 3px auto 3px
    height: 32%
    border-radius: 999px
    background: rgba(255, 255, 255, 0.55)

// the planet card: tappable, with the postcard behind it and a chevron that nudges
button.goal
  width: 100%
  font: inherit
  color: inherit
  text-align: left
  cursor: pointer
  pointer-events: auto
  &:hover
    filter: brightness(1.12)
  &:active
    translate: 0 0.12rem
.goal.view
  background: linear-gradient(90deg, rgba(40, 22, 12, 0.92) 0%, rgba(40, 22, 12, 0.7) 55%, rgba(20, 20, 50, 0.1)), var(--view) center / cover
  text-shadow: 0 0.08rem 0.15rem #000
.go
  flex: none
  width: 1.4rem
  height: 1.7rem
  object-fit: contain
  filter: drop-shadow(0 0.1rem 0.1rem rgba(0, 0, 0, 0.5))
  animation: go 0.8s ease-in-out infinite alternate

// room for the view where there is room (a phone's boost buttons sit right below)
@media (min-width: 521px)
  .goal.view
    min-height: 4.6rem

@keyframes go
  to
    translate: 0.25rem 0

.planet .gfill
  background: repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.28) 0 0.28rem, rgba(255, 255, 255, 0) 0.28rem 0.6rem), linear-gradient(180deg, #b6f4ff, #33c3ff 60%, #1676d6)
  background-size: 1.32rem 100%, 100% 100%

// a glint running along the bar
.spark
  position: absolute
  top: 0
  bottom: 0
  width: 1.4rem
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.9), transparent)
  animation: glint 2.2s ease-in-out infinite

// nearly there: the whole card breathes and glows
.goal.near
  border-color: #ffe27a
  animation: near 1.1s ease-in-out infinite

@keyframes flow
  to
    background-position: 1.32rem 0, 0 0
@keyframes glint
  0%, 35%
    left: -1.6rem
  75%, 100%
    left: 100%
@keyframes goal-in
  from
    opacity: 0
    translate: -2rem 0
@keyframes near
  50%
    scale: 1.045
    box-shadow: 0 0 0.9rem #ffcf2e, inset 0 0.1rem 0 rgba(255, 232, 170, 0.35)

@media (min-width: 521px)
  .goals-hud
    top: calc(5.9rem + env(safe-area-inset-top, 0px))
    width: 21.5rem
    gap: 0.5rem
  .goal
    padding: 0.4rem 0.8rem 0.45rem 0.5rem
  .gicon
    width: 3.1rem
    height: 3.1rem
  .ghead
    font-size: 1.15rem
  .gbar
    height: 1rem
  small
    font-size: 0.95rem

// a short landscape screen (a phone on its side, a 764 × 385 Chromebook): the cards are zoomed down, the small line not
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  small
    font-size: 1.05rem

@media (max-width: 520px)
  .goals-hud
    top: calc(4.4rem + env(safe-area-inset-top, 0px))
    width: 11.5rem
  .gicon
    width: 1.8rem
    height: 1.8rem
  .ghead
    font-size: 0.74rem
  small
    font-size: 0.62rem

@media (prefers-reduced-motion: reduce)
  .goal, .goal.near, .gfill, .spark
    animation: none
</style>
