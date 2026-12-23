<script setup lang="ts">
import { btnIcon } from '@/game/miner/btnIcon'
import CoinIcon from './CoinIcon.vue'
import { rectOf, spawnCoinExplosion } from '@/use/useCoinExplosion'
/** Welcome-back (offline earnings), the finds collection, the next-planet trip, and the daily reward + quests. */
import { computed } from 'vue'
import { useSpaceKey } from '@/use/useSpaceKey'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { DAILY_MULT, ORES, ORE_INDEX, RELICS, SETS, fmtMoney, planetFor } from '@/game/miner/config.js'
import { dailyStatus, shardGain } from '@/game/miner/state.js'
import { icons, minerGame, screens } from '@/game/miner/host'
import { isRewardedReady } from '@/use/useAds'
import { artUrl, hasArt } from '@/game/miner/art.js'

useSpaceKey()
const { t } = useI18n()
const game = computed(() => minerGame.value)
const s = computed(() => game.value?.state)

// ── payouts: the coins burst from the button that claimed them ──
const claim = async (e: Event | undefined, run: () => unknown): Promise<void> => {
  const from = rectOf(e)
  if (await run()) spawnCoinExplosion({ from })
}

// ── collection ──
/**
 * A relic card fits about 10 bold letters to a line. Long compounds carry soft hyphens (U+00AD) at their joints and
 * break there; a piece still longer than that is set smaller instead of being cut at a random letter.
 */
const FIT_LETTERS = 10
const fitName = (name: string): Record<string, string> | undefined => {
  const longest = Math.max(...name.split(/[\s\-\u00AD]+/).map((w) => [...w].length))
  return longest > FIT_LETTERS ? { fontSize: `${(FIT_LETTERS / longest).toFixed(3)}em` } : undefined
}
const sets = computed(() => {
  const st = s.value
  if (!st) return []
  return SETS.map((set) => {
    const items = RELICS.map((r, i) => ({ r, i })).filter((x) => x.r.set === set)
    const n = items.filter((x) => st.relics.includes(x.r.id)).length
    return { set, n, total: items.length, done: n === items.length, items: items.map((x) => ({ i: x.i, id: x.r.id, has: st.relics.includes(x.r.id), name: t('miner.names.' + x.r.id), d: x.r.d })) }
  })
})

// ── prestige ──
const next = computed(() => (s.value ? (planetFor(s.value.prestige + 1) as any) : null))
const gain = computed(() => (s.value ? shardGain(s.value) : 0))
const planetName = computed(() => (next.value ? t('miner.planet.' + next.value.id) : ''))

// ── daily ──
const daily = computed(() => {
  const st = s.value
  if (!st) return null
  const status = dailyStatus(st)
  const cur = status.available ? status.day : ((st.daily.streak - 1) % 7) + 1
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = i + 1
    const done = status.available ? d < cur : d <= cur
    return { d, done, today: status.available && d === cur, big: d === 7, mult: DAILY_MULT[i] }
  })
  const quests = st.daily.quests.map((q: { type: string; target: number; extra: string | null; progress: number; reward: number; claimed: boolean; prize?: string }, i: number) => {
    const ore = q.extra ? t('miner.names.' + ORES[ORE_INDEX[q.extra] ?? 0]?.id) : ''
    const earnQ = q.type === 'earn'
    return { i, text: t('miner.q.' + q.type, { n: earnQ ? fmtMoney(q.target) : q.target, ore }), p: Math.min(1, q.progress / q.target), prog: earnQ ? `${fmtMoney(q.progress)} / ${fmtMoney(q.target)}` : `${q.progress} / ${q.target}`, ready: q.progress >= q.target && !q.claimed, claimed: q.claimed, reward: q.reward, prize: q.prize ?? null }
  })
  const finished = quests.reduce((sum: number, q: { ready: boolean; reward: number }) => sum + (q.ready ? q.reward : 0), 0)
  return { status, days, quests, finished }
})
</script>

<template lang="pug">
//- welcome back
FModal(:model-value="screens.offline != null" :title="t('miner.offlineTitle')" :is-closable="false" :close-on-backdrop="false" @escape="game?.collectOffline(false)")
  .box
    p {{ t('miner.offlineText') }}
    .big
      CoinIcon
      |  {{ fmtMoney(screens.offline ?? 0) }}
  template(#footer)
    FButton(:img="btnIcon('video')" v-if="isRewardedReady" type="warning" :label="t('miner.triple') + ' ×3'" @click="(e: Event) => claim(e, () => game?.collectOffline(true))")
    FButton(:img="btnIcon('collect')" type="success" key-hint="space" data-space :label="t('miner.collect')" @click="(e: Event) => claim(e, () => game?.collectOffline(false))")

//- collection
FModal(:model-value="screens.collection" :title="t('miner.collection')" @update:model-value="game?.closeCollection()")
  .box
    p.sub {{ t('miner.collectionBonus') }}
    .set(v-for="g in sets" :key="g.set")
      .set-head(:class="{ done: g.done }")
        b {{ t('miner.set.' + g.set) }}
        span {{ g.n }}/{{ g.total }}{{ g.done ? ' ★ +15%' : '' }}
      .relics
        .relic(v-for="x in g.items" :key="x.id" :class="x.has ? 'yes' : 'no'")
          img(v-if="icons.ready" :src="icons.relics[x.i]" alt="")
          span(:style="x.has ? fitName(x.name) : undefined") {{ x.has ? x.name : '???' }}
          em {{ x.d[0] }}–{{ x.d[1] }} m

//- so close: a quarter tank for a video
FModal(:model-value="!!screens.almost" :title="t('miner.almostTitle')" :is-closable="false" :close-on-backdrop="false" @escape="game?.answerRefuel(false)")
  .box(v-if="screens.almost")
    img.jackpot(v-if="hasArt('load/gem')" :src="artUrl('load/gem')" alt="")
    p {{ t('miner.almostText', { n: screens.almost.n }) }}
  template(#footer)
    FButton(:img="btnIcon('later')" type="secondary" :label="t('miner.later')" @click="game?.answerRefuel(false)")
    FButton(:img="btnIcon('video')" type="warning" :label="t('miner.almostFuel')" @click="game?.answerRefuel(true)")

//- next planet
FModal(:model-value="screens.prestige" :title="t('miner.prestigeTitle', { planet: planetName })" @update:model-value="game?.closePrestige()")
  .box
    p {{ t('miner.prestigeText') }}
    .shard-line: b {{ t('miner.shardsGain', { n: gain }) }}
    .planet(v-if="next && game")
      img(:src="game.planetIcon(next, 96)" alt="")
      b {{ planetName }}
      small {{ t('miner.planetInfo', { g: next.gravity, v: next.valueMult.toFixed(1) }) }}
  template(#footer)
    FButton(:img="btnIcon('later')" type="secondary" :label="t('miner.later')" @click="game?.closePrestige()")
    FButton(:img="btnIcon('rocket')" type="primary" :label="t('miner.travelBtn')" @click="game?.doPrestige()")

//- daily
FModal(:model-value="screens.daily" :title="t('miner.dailyTitle')" @update:model-value="screens.daily = false")
  .box(v-if="daily")
    .days
      .day(v-for="d in daily.days" :key="d.d" :class="{ done: d.done, today: d.today, big: d.big }")
        small {{ t('miner.dayN', { n: d.d }) }}
        CoinIcon
        b ×{{ d.mult }}
    .claim(v-if="daily.status.available")
      FButton(:img="btnIcon('video')" v-if="isRewardedReady" type="warning" :label="t('miner.claim') + ' ×3'" @click="(e: Event) => claim(e, () => game?.claimDailyReward(true))")
      //- collects the day's reward and every finished mission with it
      FButton(:img="btnIcon('claim')" type="success" key-hint="space" data-space :label="t('miner.claim') + ' +' + fmtMoney(daily.status.amount + daily.finished)" @click="(e: Event) => claim(e, () => game?.claimDailyReward(false))")
    template(v-else)
      p.sub {{ t('miner.tomorrow') }}
      .claim(v-if="daily.finished > 0")
        FButton(:img="btnIcon('claim')" type="success" key-hint="space" data-space :label="t('miner.claim') + ' +' + fmtMoney(daily.finished)" @click="(e: Event) => claim(e, () => game?.claimFinishedQuests())")
    h3 {{ t('miner.quests') }}
    .quest(v-for="q in daily.quests" :key="q.i" :class="{ ready: q.ready, claimed: q.claimed }")
      .qtxt
        b {{ q.text }}
        .track: .fill(:style="{ width: q.p * 100 + '%' }")
        small {{ q.prog }}
      //- the extra prize of this mission: boost time, or a free last dash
      .prize(v-if="q.prize" :class="{ got: q.claimed }")
        img(v-if="q.prize === 'fast' ? hasArt('surface/turbo') : btnIcon('rocket')" :src="q.prize === 'fast' ? artUrl('surface/turbo') : btnIcon('rocket')" alt="")
        b {{ q.prize === 'fast' ? '1.5×' : t('miner.free') }}
      FButton(:img="btnIcon('collect')" size="sm" :type="q.ready ? 'success' : 'secondary'" :is-disabled="!q.ready" :label="q.claimed ? t('miner.claimed') : '+' + fmtMoney(q.reward)" @click="(e: Event) => claim(e, () => game?.claimQuestReward(q.i))")
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.prize
  display: flex
  flex-direction: column
  align-items: center
  flex: none
  font-size: 0.7rem
  line-height: 1
  img
    width: 2.2rem
    height: 2.2rem
    object-fit: contain
  &.got
    opacity: 0.35

.jackpot
  display: block
  width: 7rem
  margin: 0 auto

.box
  display: flex
  flex-direction: column
  gap: 0.7rem
  align-items: center
  min-width: min(80vw, 24rem)
  padding: 0.3rem 0.4rem

.sub
  color: var(--ui-dim)
  margin: 0

.big
  font-size: 2.4rem
  color: var(--ui-gold)
  font-weight: 900


.set
  width: 100%
.set-head
  display: flex
  justify-content: space-between
  padding: 0.3rem 0.2rem
  border-bottom: 1px solid rgba(255, 255, 255, 0.15)
  &.done
    color: var(--ui-gold)
.relics
  display: grid
  grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr))
  gap: 0.4rem
  padding-top: 0.4rem
.shard-line
  color: var(--ui-cyan-hi)
  font-size: 1.2rem
.planet
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2rem
  small
    color: var(--ui-dim)

.days
  display: grid
  grid-template-columns: repeat(7, 1fr)
  gap: 0.3rem
  width: 100%
.claim
  display: flex
  gap: 0.6rem
  flex-wrap: wrap
  justify-content: center

h3
  margin: 0.3rem 0 0
  align-self: flex-start
  color: var(--ui-cyan-hi)
  text-transform: uppercase
  font-size: 0.95rem
  letter-spacing: 0.1em

.qtxt
  flex: 1
  min-width: 0
  small
    color: var(--ui-dim)

.relic
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 10%), 0.5rem, var(--ui-edge), false)
  display: flex
  flex-direction: column
  align-items: center
  font-size: 0.75rem
  padding: 0.35rem
  img
    width: 2.6rem
    height: 2.6rem
    object-fit: contain
  em
    font-style: normal
    color: var(--ui-dim)
  &.yes
    --plate-edge: var(--ui-gold)
  &.no img
    filter: brightness(0) opacity(0.45)

.day
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 12%), 0.45rem, var(--ui-edge), false)
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.15rem
  padding: 0.35rem 0.15rem
  font-size: 0.8rem
  &.done
    opacity: 0.5
  &.today
    --plate-edge: var(--ui-gold)
    --plate-fill: linear-gradient(180deg, color-mix(in srgb, var(--ui-gold) 34%, var(--ui-deep-1)), var(--ui-deep-3))
  &.big b
    color: var(--ui-gold)

.quest
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 10%), 0.6rem, var(--ui-edge), false)
  display: flex
  align-items: center
  gap: 0.6rem
  width: 100%
  text-align: left
  padding: 0.45rem 0.7rem
  &.ready
    --plate-edge: var(--ui-ok)

.track
  +tech-track(var(--ui-slate), 0.3rem)
  height: 0.75rem
  margin: 0.2rem 0
  overflow: hidden
  .fill
    +tech-track-fill(0.3rem)
    height: 100%
    background: linear-gradient(90deg, var(--ui-gold), #ff9d1e)

// labels use the room they have
.sub
  font-size: 1.05rem
h3
  font-size: 1.15rem
.day
  font-size: 1rem
  b
    font-size: 1.15rem
.qtxt
  b
    font-size: 1.15rem
  small
    font-size: 1rem
    font-weight: 800
.set-head
  font-size: 1.15rem
.relic
  font-size: 0.92rem
@media (min-width: 521px)
  .box
    min-width: min(80vw, 32rem)
  .sub
    font-size: 1.3rem
  h3
    font-size: 1.4rem
  .day
    font-size: 1.2rem
    b
      font-size: 1.45rem
    :deep(.coin)
      width: 2rem
      height: 2rem
  .qtxt
    b
      font-size: 1.4rem
    small
      font-size: 1.15rem

// a long compound name (Regenbogenprisma, Kristallikellopeli) is set smaller (fitName); only past that does it wrap
.relic span
  max-width: 100%
  text-align: center
  overflow-wrap: break-word

// a depth range is one thing: never "280" on one line and "m" on the next
.relic em
  white-space: nowrap
  letter-spacing: -0.02em
</style>
