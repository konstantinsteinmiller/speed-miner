<script setup lang="ts">
import { btnIcon } from '@/game/miner/btnIcon'
import KeyHint from './KeyHint.vue'
import CoinIcon from './CoinIcon.vue'
import RewardAdIcon from '@/components/atoms/RewardAdIcon.vue'
import GameIcon from '@/components/icons/GameIcon.vue'
import { isRewardedReady } from '@/use/useAds'
/** The workshop: upgrades, drills & paints, core upgrades, goals, and the DRILL button. Reads the engine's reactive save. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { CORE_UPGRADES, MACHINES, RELICS, SKINS, UPGRADES, fmtMoney, upgradeCost } from '@/game/miner/config.js'
import { adUpCooldownLeft, adUpgradeOpen, coreCost, dailyStatus, stats } from '@/game/miner/state.js'
import { hud, minerGame, screens } from '@/game/miner/host'
import { svgUrl, UP_ICONS } from './upIcons'
import { artUrl, hasArt } from '@/game/miner/art.js'
import { uiSound } from '@/use/uiSound'

const { t } = useI18n()
const game = computed(() => minerGame.value)
const s = computed(() => game.value?.state)
const open = computed(() => hud.mode === 'shop' && !!s.value)

// the coins are short: one level per finished dive can be paid with a video instead (state.js adUpgrade)
// and after a video paid for one, the next waits out its cooldown: `adClock` ticks once when that cooldown is over
const adClock = ref(Date.now())
let adClockTimer: ReturnType<typeof setTimeout> | null = null
watch(() => s.value?.adUpAt, () => {
  if (adClockTimer) clearTimeout(adClockTimer)
  adClockTimer = null
  adClock.value = Date.now()
  const left = s.value ? adUpCooldownLeft(s.value, adClock.value) : 0
  if (left > 0) adClockTimer = setTimeout(() => { adClockTimer = null; adClock.value = Date.now() }, left + 50)
}, { immediate: true })
onBeforeUnmount(() => { if (adClockTimer) clearTimeout(adClockTimer) })
const adOpen = computed(() => !!s.value && isRewardedReady.value && adUpgradeOpen(s.value, adClock.value))
const adBusy = ref(false)
const buyUpAd = async (id: string): Promise<void> => {
  if (adBusy.value) return
  adBusy.value = true
  try { await game.value?.buyUpgradeAd(id) } finally { adBusy.value = false }
}

const mult = computed(() => (s.value ? stats(s.value).valueMult : 1))
const ups = computed(() => {
  const st = s.value
  if (!st) return []
  return UPGRADES.map((u) => {
    const L = st.levels[u.id] as number
    const maxed = L >= u.max
    const cost = upgradeCost(u, L)
    const k = u.id === 'rig' ? mult.value : 1
    const cur = u.value(L) * k, nxt = u.value(L + 1) * k
    const can = !maxed && st.money >= cost
    return { id: u.id, L, maxed, cost, can, ad: adOpen.value && !maxed && !can, cur: u.fmt(cur), nxt: u.fmt(nxt), pips: Math.round((L / u.max) * 10), rigOff: u.id === 'rig' && L === 0 }
  })
})

// Wordless first purchase: after the first haul, until the first buy, one affordable upgrade pulses with an arrow: Cargo
// Bay when the last dive ran out of room, else the Drill Head (what scripts/sim/bot.mjs buys first, and what the early
// hook is tuned for), else the cheapest.
const nudgeId = computed(() => {
  const st = s.value
  if (!st || !(st.tut & 1) || st.tut & 4) return null
  const can = (id: string) => ups.value.find((u) => u.id === id && u.can)
  const c = (st.lastFull && can('cargo')) || can('drill') || ups.value.filter((u) => u.can).sort((a, b) => a.cost - b.cost)[0]
  return c ? c.id : null
})

// the pointer floats above the highlighted row's buy button, outside the list: nothing in a row moves for it, and the
// scrolling list cannot cut it off
const pointerAt = ref<{ left: string; top: string } | null>(null)
let raf = 0
const place = (): void => {
  raf = requestAnimationFrame(place)
  const btn = upsPane.value?.querySelector<HTMLElement>('.row.nudge .buy')
  const r = btn?.getBoundingClientRect()
  // hidden when something else (a modal) lies over the button
  const hit = r && r.width ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null
  if (!r || !hit || !btn!.contains(hit)) { pointerAt.value = null; return }
  const next = { left: `${Math.round(r.left + r.width / 2)}px`, top: `${Math.round(r.top + r.height * 0.12)}px` }
  if (pointerAt.value?.left !== next.left || pointerAt.value?.top !== next.top) pointerAt.value = next
}
onMounted(place)
onBeforeUnmount(() => cancelAnimationFrame(raf))
const pointerArt = hasArt('ui/pointer-down') ? artUrl('ui/pointer-down') : null

// the highlighted upgrade must be on screen: on a phone sheet only one row fits
const upsPane = ref<HTMLElement | null>(null)
watch([nudgeId, open], async ([id, isOpen]) => {
  if (!id || !isOpen) return
  await nextTick()
  const pane = upsPane.value
  const row = pane?.querySelector<HTMLElement>('.row.nudge')
  if (pane && row) pane.scrollTop += row.getBoundingClientRect().top - pane.getBoundingClientRect().top - 4
}, { flush: 'post' })

const bestEver = computed(() => Math.max(s.value?.best ?? 0, s.value?.bestEver ?? 0))
const machines = computed(() => {
  const st = s.value
  if (!st) return []
  return MACHINES.map((m) => {
    const owned = st.machines.includes(m.id)
    return { id: m.id, owned, active: st.machine === m.id, depthOk: bestEver.value >= m.depth, depth: m.depth, price: m.price, afford: st.money >= m.price }
  })
})
const skins = computed(() => {
  const st = s.value
  if (!st) return []
  return SKINS.map((k) => {
    const has = st.skins.includes(k.id)
    const u = k.unlock
    return { id: k.id, has, active: st.skin === k.id, premium: !has && u.t === 'shards', cost: u.t === 'shards' ? (u.v ?? 0) : 0, afford: u.t === 'shards' && st.shards >= (u.v ?? 0), how: has || u.t === 'shards' ? '' : u.t === 'prestige' ? t('miner.unlock.prestige') : t('miner.unlock.' + u.t, { n: u.v }) }
  })
})
const core = computed(() => {
  const st = s.value
  if (!st) return []
  return CORE_UPGRADES.map((u) => {
    const L = (st.core[u.id] as number) || 0
    const maxed = L >= u.max, cost = coreCost(st, u)
    return { id: u.id, L, maxed, cost, can: !maxed && st.shards >= cost, cur: u.fmt(u.value(L)), nxt: u.fmt(u.value(L + 1)) }
  })
})

const dailyDot = computed(() => {
  const st = s.value
  if (!st) return false
  return dailyStatus(st).available || st.daily.quests.some((q: { claimed: boolean; progress: number; target: number }) => !q.claimed && q.progress >= q.target)
})

/** The painted medallion behind a card's level number. */
const levelArt = hasArt('ui/lvlbadge') ? { backgroundImage: `url("${artUrl('ui/lvlbadge')}")` } : undefined

const icon = (id: string): string => (hasArt(`icon/${id}`) ? `url("${artUrl(`icon/${id}`)}")` : svgUrl(UP_ICONS[id] ?? ''))
const drillImg = (skin: string, machine: string, closeup = false): string => (game.value && s.value ? game.value.drillIcon(skin, s.value.levels, machine, closeup) : '')

const setTab = (tab: 'up' | 'skin' | 'core'): void => { uiSound('ui-tab'); screens.tab = tab }
const buyUp = (id: string): void => { game.value?.buyUpgrade(id) }
const drill = (): void => { game.value?.startRun() }
</script>

<template lang="pug">
Transition(name="slide")
  .shop(v-if="open")
    teleport(to="body")
      i.point(v-if="pointerAt" :class="{ plain: !pointerArt }" :style="{ ...pointerAt, backgroundImage: pointerArt ? `url(${pointerArt})` : undefined }" aria-hidden="true")
    .shop-panel
      .shop-head
        button.chip.daily(type="button" @click="game?.click(); game?.showDaily()")
          img.chip-icon(v-if="hasArt('icon/gift')" :src="artUrl('icon/gift')" alt="")
          span {{ t('miner.daily') }}
          i.dot(v-if="dailyDot")
        button.chip(type="button" @click="game?.click(); game?.showCollection()")
          img.chip-icon(v-if="hasArt('icon/book')" :src="artUrl('icon/book')" alt="")
          span {{ t('miner.collection') }}
          b {{ s?.relics.length }}/{{ RELICS.length }}
      .tabs
        button.tab(type="button" :class="{ active: screens.tab === 'up' }" @click="setTab('up')")
          img.bi(v-if="btnIcon('upgrade')" :src="btnIcon('upgrade')" alt="")
          span {{ t('miner.tabUpgrades') }}
        button.tab(type="button" :class="{ active: screens.tab === 'skin' }" @click="setTab('skin')")
          img.bi(v-if="btnIcon('paint')" :src="btnIcon('paint')" alt="")
          span {{ t('miner.tabDrill') }}
        button.tab(type="button" :class="{ active: screens.tab === 'core' }" @click="setTab('core')")
          img.bi(v-if="btnIcon('core')" :src="btnIcon('core')" alt="")
          span {{ t('miner.tabCore') }}

      .pane(v-if="screens.tab === 'up'" ref="upsPane")
        .row(v-for="u in ups" :key="u.id" :class="{ can: u.can, nudge: u.id === nudgeId }")
          .uico(:style="{ backgroundImage: icon(u.id) }")
          .utxt
            p.uhead
              b.uname {{ t('miner.names.' + u.id) }}
              | {{ ' ' }}
              span.udesc {{ t('miner.upDesc.' + u.id) }}
            .uval(v-if="u.rigOff")
              span.arrow → {{ u.nxt }}{{ t('miner.unit.' + u.id) }}
            .uval(v-else)
              | {{ u.cur }}
              span.arrow(v-if="!u.maxed")  → {{ u.nxt }}
              |  {{ t('miner.unit.' + u.id) }}
            .pips: i(v-for="i in 10" :key="i" :class="{ on: i <= u.pips }")
          span.lvl(:class="{ plain: !levelArt }" :style="levelArt" role="img" :aria-label="`${t('miner.level')} ${u.L}`") {{ u.L }}
          .buys(:class="{ pair: u.ad }")
            button.buy(type="button" :disabled="u.maxed || !u.can" @click="buyUp(u.id)")
              template(v-if="u.maxed") {{ t('miner.max') }}
              template(v-else)
                CoinIcon(sm)
                |  {{ fmtMoney(u.cost) }}
            //- out of coins: this dive's one video upgrade, as the other way to pay
            //- (class "vid", never "ad": ad blockers hide any .ad element, this whole button with it)
            button.buy.vid(v-if="u.ad" type="button" :disabled="adBusy" :aria-label="t('miner.adUpgrade')" @click="buyUpAd(u.id)")
              RewardAdIcon
              span.adlabel {{ t('miner.adUpgrade') }}
              GameIcon.adup(name="up")

      .pane(v-else-if="screens.tab === 'skin'")
        .list-head {{ t('miner.machines') }}
        .machine(v-for="m in machines" :key="m.id" :class="{ owned: m.owned, active: m.active }")
          img(:src="drillImg(s.skin, m.id)" alt="")
          .minfo
            b {{ t('miner.names.' + m.id) }}
            small {{ t('miner.machineDesc.' + m.id) }}
          button.buy.ghost(v-if="m.active" type="button" disabled) {{ t('miner.equipped') }}
          button.buy.go(v-else-if="m.owned" type="button" @click="game?.equipMachine(m.id)") {{ t('miner.equip') }}
          small.need(v-else-if="!m.depthOk") {{ t('miner.needDepth', { n: m.depth }) }}
          button.buy(v-else type="button" :disabled="!m.afford" @click="game?.buyMachineAction(m.id)")
            CoinIcon(sm)
            |  {{ fmtMoney(m.price) }}
        .list-head {{ t('miner.paints') }}
        .skin(v-for="k in skins" :key="k.id" :class="{ locked: !k.has, active: k.active, premium: k.premium }")
          img(:src="drillImg(k.id, 'driller', true)" alt="")
          b {{ t('miner.skin.' + k.id) }}
          button.buy.ghost(v-if="k.active" type="button" disabled) {{ t('miner.equipped') }}
          button.buy.go(v-else-if="k.has" type="button" @click="game?.equipSkin(k.id)") {{ t('miner.equip') }}
          button.buy(v-else-if="k.premium" type="button" :disabled="!k.afford" @click="game?.buySkinAction(k.id)")
            span.shard
            |  {{ k.cost }}
          small.need(v-else) {{ k.how }}

      .pane(v-else)
        .shard-line
          span.shard
          b {{ s?.shards }}
          span {{ t('miner.shards') }}
        p.sub(v-if="s && s.prestige === 0 && s.shards === 0") {{ t('miner.coreHint') }}
        .row(v-for="u in core" :key="u.id" :class="{ can: u.can }")
          .uico.core
          .utxt
            p.uhead
              b.uname {{ t('miner.names.' + u.id) }}
              | {{ ' ' }}
              span.udesc {{ t('miner.coreDesc.' + u.id) }}
            .uval {{ u.cur }}
              span.arrow(v-if="!u.maxed")  → {{ u.nxt }}
          span.lvl(:class="{ plain: !levelArt }" :style="levelArt" role="img" :aria-label="`${t('miner.level')} ${u.L}`") {{ u.L }}
          button.buy(type="button" :disabled="u.maxed || !u.can" @click="game?.buyCoreAction(u.id)")
            template(v-if="u.maxed") {{ t('miner.max') }}
            template(v-else)
              span.shard
              |  {{ u.cost }}

      button.prestige(v-if="s?.coreReached" type="button" @click="game?.showPrestige()")
        img.bi(v-if="btnIcon('rocket')" :src="btnIcon('rocket')" alt="")
        span {{ t('miner.newSite') }}
      button.drill(type="button" @click="drill")
        img.bi(v-if="btnIcon('drill')" :src="btnIcon('drill')" alt="")
        KeyHint(k="space")
        span {{ t('miner.drill') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/tech' as *

.shop
  position: absolute
  inset: 0
  pointer-events: none
  color: var(--ui-text)
  font-weight: 800
  font-size: clamp(12px, min(1.25vw, 2.25vh), 20px)

.shop-head
  display: flex
  gap: 0.5rem

.goals
  display: flex
  flex-direction: column
  gap: 0.35rem

.tabs
  display: flex
  gap: 0.35rem

.pane
  flex: 1
  min-height: 0
  overflow-y: auto
  display: flex
  flex-direction: column
  gap: 0.45rem
  padding-right: 0.2rem
  overscroll-behavior: contain

.row.nudge
  position: relative
  --plate-edge: var(--ui-gold)
  animation: nudge 1s ease-in-out infinite
  .buy
    animation: nudge-btn 1s ease-in-out infinite

.point
  position: fixed
  z-index: 40
  width: clamp(34px, 6vh, 62px)
  aspect-ratio: 1
  translate: -50% -100%
  pointer-events: none
  background: center bottom / contain no-repeat
  filter: drop-shadow(0 0.2rem 0.25rem rgba(40, 18, 6, 0.55))
  animation: point 0.55s ease-in-out infinite alternate
  &.plain
    background: var(--ui-gold)
    clip-path: polygon(30% 0, 70% 0, 70% 50%, 100% 50%, 50% 100%, 0 50%, 30% 50%)

@keyframes nudge
  50%
    box-shadow: inset 0 0 1.4rem color-mix(in srgb, var(--ui-gold) 70%, transparent)
@keyframes nudge-btn
  50%
    transform: scale(1.08)
@keyframes point
  from
    translate: -50% -128%
  to
    translate: -50% -96%

.uico
  width: 2.8rem
  height: 2.8rem
  flex: none
  background: center / contain no-repeat
  &.core
    background-image: radial-gradient(circle at 35% 30%, #fff7bf, #9fefff 40%, #1f8fd6)
    border-radius: 50%

.utxt
  flex: 1
  min-width: 0
  text-align: left

// one flowing line of text: the bold name, then what it does in smaller type
.uhead
  margin: 0
  line-height: 1.15
.uname
  font-size: 1rem
.udesc, .uval small
  color: var(--ui-dim)
  font-size: 0.78rem
.udesc
  font-weight: 600

// the level, on its medallion in the card's top right corner
.row
  position: relative
.lvl
  position: absolute
  z-index: 1
  top: -0.3rem
  right: -0.2rem
  width: 1.9rem
  height: 1.9rem
  display: flex
  align-items: center
  justify-content: center
  background: center / contain no-repeat
  color: #fff3c4
  font-size: 0.85rem
  font-weight: 900
  line-height: 1
  letter-spacing: -0.02em
  text-shadow: 0 0.08em 0 #05070f, 0 0 0.25em #05070f
  pointer-events: none
  &.plain
    border-radius: 50%
    background: #141c3a
    border: 2px solid #e0b04a
// the button stands a little lower, clear of the medallion
.row .buys
  align-self: flex-end
  margin-top: 1.35rem
  flex: none
  display: flex
  flex-direction: column
  align-items: stretch
  gap: 0.25rem
  // two ways to pay share the card's height: both buttons shrink
  &.pair
    margin-top: 1.15rem
    .buy
      min-height: 2.1rem
      padding-block: 0.2rem
      font-size: 0.92em
.buy.vid
  white-space: nowrap
  gap: 0.2rem
  .adlabel
    overflow: hidden
    text-overflow: ellipsis
  .adup
    width: 1.1em
    height: 1.1em
    flex: none
// room above the first card for its medallion
.pane
  padding-top: 0.3rem
.uval
  font-size: 0.9rem
  color: var(--ui-gold-hi)
.arrow
  color: var(--ui-ok)

.pips
  display: flex
  gap: 2px
  margin-top: 0.2rem
  i
    width: 0.6rem
    height: 0.3rem
    border-radius: 2px
    background: rgba(255, 255, 255, 0.15)
    &.on
      background: var(--ui-gold)

.machine img, .skin img
  width: 3.4rem
  height: 3.4rem
  flex: none
  object-fit: contain
.minfo, .skin b
  flex: 1
  min-width: 0
  text-align: left
  small
    display: block
    color: var(--ui-dim)
    font-weight: 600
.need
  color: var(--ui-dim)
  font-size: 0.8rem
  max-width: 6rem

.list-head
  text-align: left
  color: var(--ui-cyan-hi)
  letter-spacing: 0.1em
  text-transform: uppercase
  font-size: 0.85rem
  margin-top: 0.3rem

.shard
  display: inline-block
  width: 1.1rem
  height: 1.1rem
  border-radius: 50%
  flex: none
.shard
  background: radial-gradient(circle at 35% 30%, #fff 0 12%, #9fefff 30%, #1f8fd6 80%)
  border: 2px solid #0c4a73
  border-radius: 30%
  transform: rotate(45deg) scale(0.85)

.shard-line
  display: flex
  align-items: center
  justify-content: center
  gap: 0.5rem
  font-size: 1.3rem
.sub
  color: var(--ui-dim)
  font-weight: 600
  margin: 0.2rem 0

.slide-enter-active, .slide-leave-active
  transition: opacity 0.25s ease, transform 0.3s cubic-bezier(.2,.8,.2,1)
.slide-enter-from, .slide-leave-to
  opacity: 0
  transform: translateY(1.5rem)

@keyframes glow
  50%
    filter: brightness(1.12)

.shop-panel
  +tech-plate(var(--ui-cyan), linear-gradient(180deg, var(--ui-deep-2), var(--ui-deep-3)), 1.2rem)
  pointer-events: auto
  position: absolute
  display: flex
  flex-direction: column
  gap: 0.6rem
  padding: 0.9rem
  right: calc(0.8rem + env(safe-area-inset-right, 0px))
  top: calc(5rem + env(safe-area-inset-top, 0px))
  bottom: calc(0.8rem + env(safe-area-inset-bottom, 0px))
  width: min(28rem, 44vw)

// (a landscape window keeps the workshop on the right however narrow it is: the interface scales with the window)
@media (max-aspect-ratio: 1/1)
  .shop-panel
    left: calc(0.5rem + env(safe-area-inset-left, 0px))
    right: calc(0.5rem + env(safe-area-inset-right, 0px))
    top: auto
    bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px))
    width: auto
    height: min(52vh, 34rem)

  .goals .goal:nth-child(n + 2)
    display: none

.chip, .tab
  +tech-plate(var(--ui-blue), tech-fill(var(--ui-blue), 14%), 0.55rem, var(--ui-edge), false)
  font: inherit
  cursor: pointer
  color: var(--ui-text)
  min-height: 2.5rem
  text-shadow: var(--ui-text-outline)
  &:active
    translate: 0 0.12rem
.chip
  position: relative
  flex: 1
  padding: 0.4rem 0.7rem
  display: flex
  align-items: center
  justify-content: center
  gap: 0.4rem
  .dot
    position: absolute
    top: 0.2rem
    right: 0.35rem
    width: 0.6rem
    height: 0.6rem
    border-radius: 50%
    background: var(--ui-danger)
    box-shadow: 0 0 0.5rem var(--ui-danger)
.tab
  flex: 1
  padding: 0.45rem 0.3rem
  font-size: 0.95rem
  text-transform: uppercase
  letter-spacing: 0.04em
  &.active
    --plate-edge: var(--ui-cyan)
    --plate-fill: linear-gradient(180deg, color-mix(in srgb, var(--ui-cyan) 42%, var(--ui-deep-1)), color-mix(in srgb, var(--ui-cyan) 18%, var(--ui-deep-3)))

.goal
  display: flex
  align-items: center
  gap: 0.6rem
  img
    width: 2.6rem
    height: 2.6rem
    flex: none
  > div
    flex: 1
    min-width: 0
  small
    color: var(--ui-dim)
    font-size: 0.8rem

.track
  +tech-track(var(--ui-slate), 0.3rem)
  height: 0.75rem
  margin: 0.15rem 0
  overflow: hidden
  .fill
    +tech-track-fill(0.3rem)
    height: 100%
    background: linear-gradient(90deg, var(--ui-gold), #ff9d1e)
    &.planet
      background: linear-gradient(90deg, var(--ui-cyan), var(--ui-blue))

.row, .machine, .skin
  +tech-plate(var(--ui-slate), tech-fill(var(--ui-slate), 10%), 0.7rem, var(--ui-edge), false)
  display: flex
  align-items: center
  gap: 0.6rem
  padding: 0.5rem 0.7rem
  flex: none
  &.can
    --plate-edge: var(--ui-ok)
  &.active
    --plate-edge: var(--ui-gold)
  &.locked
    opacity: 0.7

.buy
  +tech-plate(var(--ui-gold), linear-gradient(180deg, #ffe27a, #d98a00), 0.5rem, var(--ui-edge), false)
  font: inherit
  cursor: pointer
  flex: none
  min-width: 5rem
  min-height: 2.5rem
  padding: 0.45rem 0.7rem
  display: inline-flex
  align-items: center
  justify-content: center
  gap: 0.25rem
  font-size: 1rem
  color: #241805
  &:active:not(:disabled)
    translate: 0 0.12rem
  &.go
    --plate-edge: var(--ui-ok)
    --plate-fill: linear-gradient(180deg, #8dffc8, #14915c)
    color: #04261a
  &.ghost, &:disabled
    --plate-edge: var(--ui-slate)
    --plate-fill: linear-gradient(180deg, var(--ui-deep-1), var(--ui-deep-2))
    color: var(--ui-dim)
    cursor: default

.prestige, .drill
  font: inherit
  cursor: pointer
  flex: none
  text-transform: uppercase
  letter-spacing: 0.08em
.prestige
  +tech-plate(var(--ui-violet), tech-fill(var(--ui-violet), 55%), 0.7rem)
  padding: 0.6rem
  font-size: 1.1rem
  color: var(--ui-text)
  text-shadow: var(--ui-text-outline)
.drill
  +tech-plate(var(--ui-gold), linear-gradient(180deg, #ffe27a, #e59400 70%, #b86f00), 0.9rem)
  min-height: 3.2rem
  padding: 0.6rem
  font-size: clamp(1.4rem, 3.4vh, 2rem)
  color: #241805
  text-shadow: 0 0.06em 0 rgba(255, 246, 200, 0.6)
  animation: glow 1.6s ease-in-out infinite
  &:active
    translate: 0 0.2rem

.chip-icon
  width: 1.6rem
  height: 1.6rem
  object-fit: contain

html.miner-art .uico.core
  background: var(--art-icon-shard) center / contain no-repeat
  border-radius: 0

@media (min-width: 761px) and (min-aspect-ratio: 1/1)
  .chip
    font-size: 1.25rem
  .chip-icon
    width: 2.1rem
    height: 2.1rem
  .tab
    font-size: 1.2rem
  .goal
    b
      font-size: 1.15rem
    small
      font-size: 1rem
  .uname
    font-size: 1.2rem
  .udesc, .uval small
    font-size: 0.92rem
  .lvl
    width: 2.3rem
    height: 2.3rem
    font-size: 1.05rem
  .row .buys
    margin-top: 1.7rem
    &.pair
      margin-top: 1.4rem
  .uval
    font-size: 1.15rem
  .buy
    font-size: 1.25rem
    min-width: 6rem
  .minfo b, .skin b
    font-size: 1.15rem
  .minfo small, .need
    font-size: 0.98rem

// painted icons left of the labels
.drill, .prestige, .tab
  display: flex
  align-items: center
  justify-content: center
  gap: 0.45rem
  min-width: 0
  > span:not(.keyhint)
    overflow: hidden
    text-overflow: ellipsis
    white-space: nowrap
.bi
  flex: none
  object-fit: contain
  filter: drop-shadow(0 0.1rem 0 rgba(30, 16, 8, 0.55))
.drill .keyhint
  font-size: 0.7em
.drill .bi
  width: 2.6em
  height: 2.6em
  margin-block: -0.6em
.prestige .bi
  width: 2em
  height: 2em
  margin-block: -0.4em
.tab
  flex-direction: column
  gap: 0
  padding-inline: 0.15rem
  span
    max-width: 100%
    font-size: 0.9em
.tab .bi
  width: 2.1em
  height: 2.1em
  margin-top: -0.2em
@media (max-width: 520px)
  .tab
    font-size: 0.78rem
  .tab .bi
    width: 1.7em
    height: 1.7em

// a phone on its side: three tabs in half a screen. Labels shrink and may take two lines rather than being cut off
@media (max-height: 500px) and (min-aspect-ratio: 1/1)
  // the list is what the player came for: three upgrades should be on screen, so the long text and the decorative pips go
  .udesc, .pips
    display: none
  .row .buys, .row .buys.pair
    margin-top: 0.5rem
  .pane
    gap: 0.25rem
    padding-top: 0.25rem
  .shop-panel
    gap: 0.15rem
  .tabs .tab
    font-size: 1.05rem
    letter-spacing: 0
    padding-inline: 0
  .sub, .list-head, .udesc, .uval small, .minfo small
    font-size: 0.95rem
    > span:not(.keyhint)
      white-space: normal
      overflow: visible
      overflow-wrap: anywhere
      line-height: 1.05
      font-size: 1em
</style>
