// ─── The engine ⇄ Vue bridge ─────────────────────────────────────────────────
//
// The engine (`game.js`) owns only its canvas. Everything the player reads or
// taps — HUD, shop, result card, modals — is Vue (`src/components/miner/*`).
// The engine writes into the reactive stores below through `createUiBridge()`;
// the components only read them and call back into the engine through `minerGame`.
// Writes are change-only: the engine calls them from its fixed 60 Hz step.

import { reactive, shallowRef } from 'vue'
import { createLane } from './messageLane'
import type { Game } from './game.js'

export type Mode = 'surface' | 'shop' | 'drill' | 'return' | 'results'

export interface ResultInfo {
  depth: number
  newRecord: boolean
  total: number
  bonus: number
  /** depth milestones paid out */
  ms: { depth: number; bonus: number }[]
  relics: number[]
  cargo: { ore: number; value: number }[]
  canDouble: boolean
}

export interface ZoneBanner { name: string; depth: number; tick: number }
export interface RelicPop { index: number; name: string; set: string; n: number; total: number; tick: number }
export interface Flyer { id: number; oreIndex: number; x: number; y: number }

/** What the top bar, the run bars and the transient labels draw. */
export const hud = reactive({
  mode: 'surface' as Mode,
  depth: 0,
  rigRate: 0,
  /** 0..1 */
  fuel: 1,
  fuelLow: false,
  drain: false,
  cargo: 0,
  cargoMax: 24,
  cargoValue: 0,
  cargoFull: false,
  combo: 0,
  /** Bumps on every combo step so the chip re-pops. */
  comboTick: 0,
  /** Bumps whenever money is gained (the pill pops). */
  moneyTick: 0,
  /** Coins already booked (safe against a closed tab) but not yet shown: the wallet counts them up when the haul card is collected. */
  moneyHeld: 0,
  /** Bumps when an ore lands in the cargo bay (the bar pops). */
  cargoTick: 0,
  toast: null as { text: string; tick: number; dur: number; icon: string | null } | null,
  hint: null as string | null,
  zone: null as ZoneBanner | null,
  relic: null as RelicPop | null,
  startPrompt: null as string | null,
  /** The four-second look at another world: its banner. */
  worldPreview: null as { title: string; text: string } | null,
  /** The wordless steering lesson: shown on the first run until the player steers. */
  steerLesson: false,
  /** The last dash: offered when the tank is nearly empty; `rushLeft` counts the seconds while it runs. */
  rushOffer: false,
  /** The first last dash costs nothing. */
  rushFree: false,
  rushPrice: '',
  rushAd: false,
  rushLeft: 0,
  /** This run carries the daily +60 % gift. */
  giftRun: false,
  flyers: [] as Flyer[]
})

/** Screens and modals. */
export const screens = reactive({
  results: null as ResultInfo | null,
  offline: null as number | null,
  collection: false,
  prestige: false,
  /** The look at the next world. */
  peek: false,
  /** "So close!": metres to the treasure while a refill is offered. */
  almost: null as { n: number } | null,
  daily: false,
  tab: 'up' as 'up' | 'skin' | 'core'
})

/** Data URLs painted by the renderer's sprite factory, ready once the engine boots. */
export const icons = reactive({
  ores: [] as string[],
  relics: [] as string[],
  ready: false
})

/** The running engine, for components that send commands. */
export const minerGame = shallowRef<Game | null>(null)

let flyerId = 0
const lane = createLane()
/** Counts every message shown, so the same one said again restarts its animation. */
let said = 0

/** The `host.ui` object the engine expects (see game.js). */
export const createUiBridge = () => ({
  mode(m: Mode): void {
    if (hud.mode === m) return
    hud.mode = m
    // a steering or digging lesson still waiting its turn is no use after the dive
    if (m !== 'drill') lane.drop('hint', false)
  },
  frame(v: { depth: number; rigRate: number; fuel: number; fuelLow: boolean; drain: boolean; cargo: number; cargoMax: number; cargoValue: number; combo: number }): void {
    if (hud.depth !== v.depth) hud.depth = v.depth
    if (hud.rigRate !== v.rigRate) hud.rigRate = v.rigRate
    if (hud.fuel !== v.fuel) hud.fuel = v.fuel
    if (hud.fuelLow !== v.fuelLow) hud.fuelLow = v.fuelLow
    if (hud.drain !== v.drain) hud.drain = v.drain
    if (hud.cargo !== v.cargo) hud.cargo = v.cargo
    if (hud.cargoMax !== v.cargoMax) hud.cargoMax = v.cargoMax
    if (hud.cargoValue !== v.cargoValue) hud.cargoValue = v.cargoValue
    const full = v.cargo >= v.cargoMax
    if (hud.cargoFull !== full) hud.cargoFull = full
    if (hud.combo !== v.combo) hud.combo = v.combo
  },
  bumpMoney(): void { hud.moneyTick++ },
  holdMoney(n: number): void { hud.moneyHeld = n },
  bumpCargo(): void { hud.cargoTick++ },
  bumpCombo(n: number): void { hud.combo = n; hud.comboTick++ },
  // everything said over the scene goes through one lane: one at a time, never on top of each other
  toast(text: string, dur: number, icon: string | null = null): void {
    lane.push({ kind: 'toast', id: text, seconds: dur, show: () => { hud.toast = { text, tick: ++said, dur, icon } }, hide: () => { hud.toast = null } })
  },
  hint(text: string | null, dur = 4): void {
    if (!text) { lane.drop('hint'); return }
    lane.push({ kind: 'hint', id: text, seconds: dur, show: () => { hud.hint = text }, hide: () => { hud.hint = null } })
  },
  zone(z: { name: string; depth: number }): void {
    lane.push({ kind: 'zone', id: z.name, seconds: 2.6, show: () => { hud.zone = { ...z, tick: ++said } }, hide: () => { hud.zone = null } })
  },
  relic(r: Omit<RelicPop, 'tick'>): void {
    lane.push({ kind: 'relic', id: r.name, seconds: 1.8, show: () => { hud.relic = { ...r, tick: ++said } }, hide: () => { hud.relic = null } })
  },
  startPrompt(text: string | null): void { hud.startPrompt = text },
  worldPreview(banner: { title: string; text: string } | null): void { hud.worldPreview = banner },
  giftRun(on: boolean): void { hud.giftRun = on },
  rush(offer: boolean, price: string, ad: boolean, left: number, free = false): void {
    if (hud.rushOffer !== offer) hud.rushOffer = offer
    if (hud.rushFree !== free) hud.rushFree = free
    if (hud.rushPrice !== price) hud.rushPrice = price
    if (hud.rushAd !== ad) hud.rushAd = ad
    if (hud.rushLeft !== left) hud.rushLeft = left
  },
  steerLesson(on: boolean): void { if (hud.steerLesson !== on) hud.steerLesson = on },
  flyOre(oreIndex: number, x: number, y: number): void {
    if (hud.flyers.length > 10) return
    hud.flyers.push({ id: ++flyerId, oreIndex, x, y })
  },
  results(r: ResultInfo | null): void { screens.results = r },
  offline(amount: number | null): void { screens.offline = amount },
  collection(open: boolean): void { screens.collection = open },
  prestige(open: boolean): void { screens.prestige = open },
  almost(offer: { n: number } | null): void { screens.almost = offer },
  daily(open: boolean): void { screens.daily = open },
  icons(o: string[], r: string[]): void { icons.ores = o; icons.relics = r; icons.ready = true }
})

/** Drop a flyer once its animation ended. */
export const landFlyer = (id: number): void => {
  const i = hud.flyers.findIndex((f) => f.id === id)
  if (i >= 0) hud.flyers.splice(i, 1)
  hud.cargoTick++
}

/** Reset every overlay (scene unmount / HMR). */
export const resetScreens = (): void => {
  lane.clear()
  screens.results = null; screens.offline = null; screens.collection = false; screens.prestige = false; screens.daily = false; screens.peek = false; screens.almost = null; screens.tab = 'up'
  hud.toast = null; hud.hint = null; hud.zone = null; hud.relic = null; hud.startPrompt = null; hud.worldPreview = null; hud.steerLesson = false; hud.giftRun = false; hud.rushOffer = false; hud.rushFree = false; hud.rushLeft = 0; hud.flyers.splice(0)
  hud.moneyHeld = 0; hud.mode = 'surface'; icons.ready = false
}
