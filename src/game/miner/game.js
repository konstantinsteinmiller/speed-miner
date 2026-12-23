// ─── Speed Miner engine ──────────────────────────────────────────────────────
//
// Plain ES modules, a fixed 60 Hz step, a canvas renderer. The engine owns the canvas and the run; everything the
// player reads or taps is Vue (src/components/miner/*), driven through `host.ui` (see host.ts).
//
// host = {
//   state                       reactive save object (filled by boot)
//   ui                          createUiBridge()
//   t(key, params)              vue-i18n translate (keys are under `miner.`)
//   load() / save(state)        the save blob's `miner` key (never localStorage directly)
//   isPaused()                  ads, hidden tab, platform pause or an open modal
//   onPhase('playing'|'idle')   portal gameplayStart/Stop
//   onPlayTime(dt, drilling)    unpaused game time for the break interstitial cadence (the first ad counts all of it)
//   rewardedReady() / rewarded()  rewarded ad availability / show (resolves true when granted)
//   resultBreak()               the midgame break, played BEFORE the result card
//   diveBreak()                 optional: the portal's interstitial before a dive starts (CrazyGames); the dive waits for it
//   onHappy()                   portal "happy moment"
//   onRecord(depth, planet)     the lifetime deepest drill, for the leaderboard
//   track(category, what, action)  drop-out events (telemetry.js)
//   isTouch                     coarse pointer
// }

import { createTelemetry, runLabel, playBucket, DEPTH_MARKS } from './telemetry.js';
import { createDiveStats } from './diveStats.js';
import { CARGO_START, SPAWN_X, FIXED_DT, ZONES, ORES, RELICS, SETS, UPGRADES, CORE_UPGRADES, SKINS, coreDepth, T, DAILY_MULT,
  upgradeCost, zoneIndexAt, fmtMoney, biomeFor, planetFor, MACHINES, ORE_INDEX } from './config.js'
import { World } from './world.js'
import { Run } from './run.js'
import { FX } from './fx.js'
import { Renderer } from './render.js'
import { Audio } from './audio.js'
import { drawRelicIcon } from './sprites.js'
import { RUSH_BELOW, RUSH_POWER, RUSH_SECONDS, RUSH_SPEED, buyFast, buyRush, giftAvailable, rushFree, rushPrice, speedFactor, startFast, tickFast, useFreeRush } from './boost.js'
import { ASSIST_CANS, ASSIST_RUNS, assistDue, assistSpot } from './assist.js'
import { dayKey } from './state.js'
import { TOWN_ART, townBox } from './dwarf.js'
import { art, artUrl, drawFit, hasArt, loadArt } from './art.js'
import { diveArt, moonArt, relicArt, soonArt, surfaceArt, zoneArt } from './artTiers.js'
import { lazyList } from './lazy.js'
import { REFILL, isTeaseRun, jackpotValue, teaseDistance } from './almost.js'
import { prependBaseUrl } from '@/utils/function'
import { drawPlanetGlobe } from './sprites2.js'
import { BORE_CYCLE, SKIP_AFTER_SECONDS, nextBore, settleBore } from './oneButton.js'
import { createTeachGate } from './teachGate.js'
import { FpsWatch, MAX_TIER, initialTier, isMediumDevice, quality, rememberTier } from './quality.js'
import { newState, sanitize, stats, rigPerMin, buy, adUpgrade, canAdUpgrade, buyCore, earn, milestones, offlineEarnings, prestige, shardGain, coreVal,
  checkSkins, completeSets, dailyStatus, firstRunFuelMult, claimDaily, ensureQuests, questEvent, claimQuest, claimAllQuests, buyMachine, buySkin, grantMachines, lifetimeMetres } from './state.js'

// slow motion runs the simulation at this rate; the town's break-in holds it for TOWN_SLOWMO real seconds
const SLOW = 0.35, TOWN_SLOWMO = 3, TOWN_FUEL = 14, TOWN_ZOOM = 0.65
const CONTROLS_SECONDS = 10, MOON_PREVIEW_SECONDS = 4
/** How long the size must have stood still before the canvas is rebuilt for it. */
const RESIZE_SETTLE_MS = 150
/** Rows between the bottom edge of the screen and the roof of the scripted town when it is laid. */
const TOWN_BELOW = 5
/** Seconds after the first dive began at which the scripted town appears (inside the 75-105 s window). */
export const INTRO_AT = 78

export class Game {
  constructor(canvas, host) {
    this.host = host
    this.ui = host.ui
    this.canvas = canvas
    this.state = host.state
    Object.assign(this.state, newState())
    this.fx = new FX()
    this.audio = new Audio()
    this.r = new Renderer(canvas)
    this.mode = 'surface'
    this.world = new World(1, [])
    this.run = null
    this.drillPos = { x: SPAWN_X + 0.5, y: -1.6 }
    this.teachGate = createTeachGate()
    this.input = { left: false, right: false, pointerX: null, pointerActive: false, kbd: false, down: false, cycle: null }
    this.acc = 0
    this.last = performance.now()
    this.zoneDark = 1
    this.dpr = 1
    this.watch = new FpsWatch()
    this.tierLocked = false
    this.held = null // 'all' = nothing runs (loader); 'sim' = paint only
    this.isTouch = !!host.isTouch
    this.oneButton = !!host.oneButton
    this.planetIcons = {}
    this.disposers = []
    this.raf = 0
    this.alive = true
    this.tm = createTelemetry((c, w, a) => this.host.track?.(c, w, a), () => this.state.stats)
    this.ds = createDiveStats((c, w, a) => this.tm.emit(c, w, a)) // layer, ore, input and quit events for Poki's playtests
    this.quitSent = false
  }

  // ---- texts -------------------------------------------------------------------
  t(key, params) { return this.host.t('miner.' + key, params) }
  // names carry soft hyphens (U+00AD) for the collection cards; the canvas and toasts have no line to break
  nm(o) { return this.t('names.' + o.id).replace(/\u00AD/g, '') }

  // ---- boot / save ---------------------------------------------------------------
  boot() {
    const raw = this.host.load()
    Object.assign(this.state, raw ? sanitize(raw) : newState())
    this.tm.session(this.state.runs > 0)
    this.bindInput()
    const t0 = initialTier()
    this.tierLocked = t0.locked
    this.setTier(t0.tier)
    this.resize()
    // A window being dragged asks dozens of times a second, from two sources, and every new size rebuilds the canvas:
    // only the last request counts. (CSS stretches the old picture over the scene meanwhile.)
    let settle = 0
    const onResize = () => { clearTimeout(settle); settle = setTimeout(() => this.resize(), RESIZE_SETTLE_MS) }
    this.disposers.push(() => clearTimeout(settle))
    window.addEventListener('resize', onResize)
    this.disposers.push(() => window.removeEventListener('resize', onResize))
    // also when only the space the game has changes (a sidebar, a banner, a portal's frame), with or without a
    // window resize event
    if (typeof ResizeObserver !== 'undefined') {
      const box = new ResizeObserver(onResize)
      box.observe(this.canvas)
      this.disposers.push(() => box.disconnect())
    }
    this.r.follow(this.drillPos.x, -1.5, 0.62, 1, true)
    this.buildIcons()
    this.raf = requestAnimationFrame((ts) => this.frame(ts))

    const off = offlineEarnings(this.state)
    this.state.lastSeen = Date.now()
    if (this.state.runs === 0) this.enterSurface()
    else {
      this.enterShop()
      if (off.sec > 120 && off.amount >= 1) this.showOffline(off.amount)
    }
    const timer = setInterval(() => this.save(), 15000)
    this.disposers.push(() => clearInterval(timer))
  }

  save() {
    this.state.lastSeen = Date.now()
    this.host.save(this.state)
  }

  dispose() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    for (const d of this.disposers) d()
    this.save()
    this.audio.drill(false, 0, 0)
    try { this.audio.ctx?.close() } catch { /* already closed */ }
  }

  // ---- painted art (tiers: see artTiers.js) -----------------------------------------
  /** The surface screen's paintings; the loader waits for these only (capped). */
  loadFirstArt(onEach) {
    return this.loadTier(surfaceArt(this.state), onEach)
  }

  /** Once the player can see and play: what this save can reach. */
  loadSoonArt() {
    return this.loadTier(diveArt(this.state))
      .then(() => (this.state.moonSeen ? null : this.loadTier([...moonArt(), 'ore/moonstone', 'ore/helium']).then(() => this.startMoonPreview())))
      .then(() => this.loadTier(soonArt(this.state)))
      .then(() => (this.state.coreReached ? this.loadPlanetArt(this.state.prestige + 1) : null))
  }

  /** A planet's own surface paintings (sky, ridges, ground edge) and its first zones: fetched once the journey there
   *  opens, so the landing shows paint and not the tinted meadow; again on arrival for a save that skipped that. */
  loadPlanetArt(prestige) {
    const s = { ...this.state, prestige }
    return this.loadTier(surfaceArt(s)).then(() => this.loadTier(soonArt(s)))
  }

  loadTier(keys, onEach) {
    const fresh = keys.filter((k) => hasArt(k) && !art(k))
    if (!fresh.length) return Promise.resolve()
    return loadArt(fresh, onEach).then(() => this.artArrived(fresh))
  }

  artArrived(keys) {
    if (!this.alive) return
    if (keys.some((k) => k.startsWith('dwarf/'))) this.r.warming = true
    // only paintings that replace drawn sprites need the sprite set redone (not the village, the sky or the buttons)
    if (keys.some((k) => /^(ground|ore|block|relic)\//.test(k))) this.r.applyArt()
    if (!keys.some((k) => k.startsWith('ore/') || k.startsWith('relic/'))) return
    // re-encoding the icons is not for the middle of a run: the haul card gets them on the way up
    if (this.mode === 'drill') this.iconsStale = true
    else this.buildIcons()
  }

  // ---- shell hooks -----------------------------------------------------------------
  applyAudio() {
    this.audio.setMuted(!!this.state.mute)
    this.audio.setMusic(!!this.state.music)
  }

  toggleMute() { this.state.mute = !this.state.mute; this.applyAudio(); this.save() }
  toggleMusic() { this.state.music = !this.state.music; this.applyAudio(); this.save() }

  /** Apply a quality tier (quality.js) to the effects, the renderer and the DOM side. */
  setTier(t) {
    const was = quality.tier
    quality.tier = t
    quality.noFx = t >= 1 || isMediumDevice()
    this.fx.low = quality.noFx
    this.fx.debrisKeep = t >= 1 ? 0 : isMediumDevice() ? 0.25 : 1 // weak: no debris, medium: a quarter, the rest: all
    this.r.setTier(t)
    this.watch.reset()
    if (t !== was && this.r.W > 0) this.resize()
  }

  stepTier() {
    if (this.tierLocked || quality.tier >= MAX_TIER) return
    this.setTier(quality.tier + 1)
    rememberTier(quality.tier)
    this.tm.emit('quality', 'tier', String(quality.tier))
  }

  /** The player is leaving: where they were and how the session went (once per leave; `back()` re-arms it). */
  quit(via) {
    if (this.quitSent) return
    this.quitSent = true
    this.ds.quit(via, this.mode, playBucket(this.tm.seconds))
  }
  back() { this.quitSent = false }

  /** A steering input during a dive (the first one of each dive is timed). */
  noteInput() { if (this.mode === 'drill') this.ds.input() }

  releaseInput() { this.input.left = this.input.right = false; this.input.down = false }

  resize() {
    // never below the display's own pixel ratio, on any quality tier (render-sharpness-guard): the cap only trims 4K-class screens
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight
    if (!this.r.resize(w, h, dpr)) return
    this.dpr = dpr
  }

  // ---- input ---------------------------------------------------------------------
  bindInput() {
    const cv = this.canvas
    const worldX = (cx) => this.r.camX + (cx * this.dpr) / this.r.ts
    const on = (target, ev, fn, opts) => { target.addEventListener(ev, fn, opts); this.disposers.push(() => target.removeEventListener(ev, fn, opts)) }
    on(window, 'keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyD' && localStorage.getItem('cheat') === 'true') { e.preventDefault(); this.beamToTown(); return }
      if (this.host.isPaused() || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (this.oneButton) {
        // (the arrows are swallowed too: the page around the game's frame must not scroll under the player)
        if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault()
        if (e.code === 'Space' && !e.repeat) { this.noteInput(); this.pressSpace() }
        return
      }
      // steering by keys takes the mouse out of it until the player clicks into the scene again: the pointer is then
      // free to travel to a button (the last dash) without dragging the rig along
      if (['a', 'd', 'q', 'arrowleft', 'arrowright', 'arrowdown', ' '].includes(k)) this.noteInput()
      if (k === 'a' || k === 'arrowleft' || k === 'q') { this.input.left = true; this.input.kbd = true; this.input.lock = true }
      if (k === 'd' || k === 'arrowright') { this.input.right = true; this.input.kbd = true; this.input.lock = true }
      if (this.mode === 'drill' && !e.repeat) {
        // shortcuts (physical keys, shown on the buttons): up = surface, E = the last dash while it is offered
        if (e.code === 'KeyW' || k === 'arrowup') this.surfaceNow()
        if (e.code === 'KeyE' && this.rushOffered()) void this.startRush()
      }
      if ((k === ' ' || k === 'enter') && this.mode === 'surface') { e.preventDefault(); this.startRun() }
      if (k === ' ' && this.mode === 'shop') { e.preventDefault(); this.startRun() }
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault()
    })
    on(window, 'keyup', (e) => {
      // a button the mouse left focused must not be pressed by the player's one key
      if (this.oneButton && e.code === 'Space' && !this.host.isPaused()) e.preventDefault()
      const k = e.key.toLowerCase()
      if (k === 'a' || k === 'arrowleft' || k === 'q') this.input.left = false
      if (k === 'd' || k === 'arrowright') this.input.right = false
    })
    on(cv, 'pointermove', (e) => {
      if (this.oneButton && e.pointerType === 'mouse') return
      this.input.pointerX = worldX(e.clientX)
      if (this.run && Math.abs(this.input.pointerX - this.run.x) > 0.6) this.noteInput() // a pointer that pulls the rig sideways
      if (this.input.lock) return
      if (e.pointerType === 'mouse' || this.input.down) { this.input.pointerActive = true; this.input.kbd = false }
    })
    on(cv, 'pointerdown', (e) => {
      this.audio.unlock()
      if (this.oneButton) {
        // the mouse neither steers nor starts anything; the click only hands the keyboard to the game's frame
        if (e.pointerType === 'mouse') { window.focus(); return }
        if (this.input.cycle != null) this.input.cycle = 0 // after a finger, the bore runs straight down again
      }
      this.noteInput()
      this.input.down = true
      this.input.lock = false // a click into the scene (buttons never reach the canvas) hands steering back to the pointer
      this.input.pointerX = worldX(e.clientX)
      this.input.pointerActive = true; this.input.kbd = false
      if (this.mode === 'surface') this.startRun()
      else if (this.mode === 'return' && this.ret) this.ret.t = Math.max(this.ret.t, this.ret.dur) // tap skips the winch
    })
    const up = () => { this.input.down = false }
    on(window, 'pointerup', up)
    on(window, 'pointercancel', up)
    on(cv, 'contextmenu', (e) => e.preventDefault())
    on(window, 'blur', () => this.releaseInput())
    on(window, 'pagehide', () => this.quit('closed'))
  }

  pressSpace() {
    if (this.mode === 'surface' || this.mode === 'shop') this.startRun()
    else if (this.mode === 'drill') {
      this.input.cycle = nextBore(this.input.cycle)
      this.input.cycleAt = this.run ? this.run.time : 0
      this.input.pointerActive = false
    } else if (this.mode === 'return' && this.ret && this.ret.t > SKIP_AFTER_SECONDS) this.ret.t = Math.max(this.ret.t, this.ret.dur)
  }

  /** The line of the "start drilling" call, for the way this player plays. */
  startPromptText() {
    return this.t(this.isTouch ? 'tapToDrillTouch' : this.oneButton ? 'tapToDrillSpace' : 'tapToDrill')
  }

  getSteer() {
    const i = this.input
    if (this.oneButton && i.cycle != null && !(i.down && i.pointerActive)) {
      if (this.run) i.cycle = settleBore(i.cycle, this.run.time - (i.cycleAt ?? 0)) // a turn ends by itself
      return { axis: BORE_CYCLE[i.cycle] }
    }
    if (i.left || i.right) return { axis: (i.right ? 1 : 0) - (i.left ? 1 : 0) }
    if (i.kbd) return { axis: 0 }
    if (i.pointerActive && i.pointerX != null) {
      if (this.isTouch && !i.down) return null // touch: only while the finger is down
      return { target: i.pointerX }
    }
    return null
  }

  // ---- icons for the Vue side --------------------------------------------------------
  buildIcons() {
    // a painted find is shown straight from its file (fetched only when something displays it); only what has no
    // painting is drawn and encoded, and only when asked for
    this.oreImg = lazyList(ORES.length, (i) => artUrl('ore/' + ORES[i].id) ?? this.r.sp.oreIcon[i].toDataURL())
    this.relicImg = lazyList(RELICS.length, (i) => {
      const r = RELICS[i]
      const url = artUrl('relic/' + r.id)
      if (url) return url
      const c = document.createElement('canvas'); c.width = c.height = 72
      drawRelicIcon(c.getContext('2d'), r.id, 36, 36, 60)
      return c.toDataURL()
    })
    this.ui.icons(this.oreImg, this.relicImg)
  }

  planetIcon(p, size = 64) {
    if (hasArt('planet/' + p.id)) return artUrl('planet/' + p.id)
    const key = p.id + size
    if (!this.planetIcons[key]) {
      const c = document.createElement('canvas'); c.width = c.height = size
      drawPlanetGlobe(c.getContext('2d'), p, size / 2, size / 2, size * 0.44)
      this.planetIcons[key] = c.toDataURL()
    }
    return this.planetIcons[key]
  }

  drillIcon(skin, levels, machine, closeup) { return this.r.drillIcon(skin, levels, machine, closeup) }

  // ---- feedback helpers --------------------------------------------------------------
  /** The painting (or the code-drawn sprite) that stands beside a label. */
  icon(kind, i) {
    const sp = this.r.sp
    if (kind === 'ore') return sp.oreIcon[i]
    if (kind === 'relic') return art('relic/' + RELICS[i].id) ?? sp.relic[i]
    if (kind === 'coin') {
      if (!this.coinImg) { this.coinImg = new Image(); this.coinImg.src = prependBaseUrl('images/icons/coin_128x128.webp') }
      return this.coinImg.complete && this.coinImg.naturalWidth ? this.coinImg : null
    }
    if (kind === 'fuel') return art('block/fuel') ?? sp.fuel
    if (kind === 'gas') return art('block/gas') ?? sp.gas
    if (kind === 'chest') return art('block/chest') ?? sp.chest
    if (kind === 'magma') return art('block/magma')
    if (kind === 'rock') return art('block/boulder') ?? sp.boulder[1][0]
    return art('icon/' + kind)
  }

  /** The same paintings as URLs, for the DOM banners. */
  iconUrl(kind) {
    if (kind === 'fuel') return artUrl('block/fuel')
    if (kind === 'rock') return artUrl('block/boulder')
    if (kind === 'chest') return artUrl('block/chest')
    if (kind === 'boost' || kind === 'turbo') return artUrl('surface/' + kind)
    return artUrl('icon/' + kind)
  }

  toast(msg, dur = 1.8, icon = null) { this.ui.toast(msg, dur, icon ? this.iconUrl(icon) : null) }
  hint(msg, dur = 4) { this.ui.hint(msg, dur) }

  /**
   * A lesson, if the dive has had none for a while. Else it is dropped (the next occasion teaches it), or with
   * `later` said as soon as the gap is over. Returns whether it was said now.
   */
  teach(say, later = false) {
    const run = this.run
    if (!run) return false
    if (this.teachGate.take(run.time)) { say(); return true }
    if (later) setTimeout(() => { if (this.mode === 'drill' && this.run === run) this.teach(say) }, (this.teachGate.wait(run.time) + 0.1) * 1000)
    return false
  }
  bumpMoney() { this.ui.bumpMoney() }

  flyOre(oi, wx, wy) {
    if (!this.alive) return
    const sx = (wx - this.r.camX) * this.r.ts / this.dpr, sy = (wy - this.r.camY) * this.r.ts / this.dpr
    this.ui.flyOre(oi, sx, sy)
  }

  quest(kind, value = 1, extra = null) {
    const done = questEvent(this.state, kind, value, extra)
    if (done.length) { this.toast(this.t('questDone'), 2, 'gift'); this.audio.milestone() }
  }

  relicPop(ri) {
    const r = RELICS[ri]
    const have = new Set(this.state.relics); have.add(r.id)
    const inSet = RELICS.filter((x) => x.set === r.set)
    this.ui.relic({ index: ri, name: this.nm(r), set: this.t('set.' + r.set), n: inSet.filter((x) => have.has(x.id)).length, total: inSet.length })
  }

  announceSkins(fresh) {
    if (!fresh.length) return
    setTimeout(() => { this.toast(this.t('newSkin') + ' ' + this.t('skin.' + fresh[0]), 2.6); this.audio.relic() }, 600)
  }

  /** A bore head earned by depth: given, said out loud (after the paint-job toast, if any), and saved. */
  announceHeads(fresh) {
    if (!fresh.length) return
    for (const id of fresh) this.tm.emit('head', id, 'unlocked')
    this.save()
    setTimeout(() => {
      if (!this.alive) return
      this.toast(this.t('newHead') + ' ' + this.t('names.' + fresh[fresh.length - 1]), 3)
      this.audio.relic()
    }, 1900)
  }

  // ---- shop actions (called by the Vue shop) ------------------------------------------
  buyUpgrade(id) {
    if (buy(this.state, id)) {
      this.state.tut |= 4 // bit 4: the first purchase is made (the shop stops pointing at one)
      this.tm.once('upgrade', 'first', 'bought')
      this.tm.emit('upgrade', id, 'bought')
      this.audio.buy()
      this.fx.sparks(SPAWN_X - 4.9, -1.3, 14, '#ffd23f')
      this.fx.text(this.drillPos.x, this.drillPos.y - 1.1, '▲ ' + this.nm(UPGRADES.find((u) => u.id === id)), '#7ede52', 0.48, { icon: this.icon(id) })
      this.save()
      return true
    }
    this.audio.deny()
    return false
  }

  /** The coins are short: a rewarded video pays for this one level instead (one per finished dive, see adUpgrade). */
  async buyUpgradeAd(id) {
    if (this.adUpBusy || this.mode !== 'shop' || !canAdUpgrade(this.state, id) || !this.host.rewardedReady()) return false
    this.adUpBusy = true
    let ok = false
    try { ok = await this.host.rewarded() } finally { this.adUpBusy = false }
    if (!this.alive) return false
    if (!ok) { this.toast(this.t('notAvailable')); return false }
    if (!adUpgrade(this.state, id)) return false
    this.state.tut |= 4
    this.tm.emit('upgrade', id, 'bought-video')
    this.audio.buy()
    this.fx.sparks(SPAWN_X - 4.9, -1.3, 14, '#ffd23f')
    this.fx.text(this.drillPos.x, this.drillPos.y - 1.1, '▲ ' + this.nm(UPGRADES.find((u) => u.id === id)), '#7ede52', 0.48, { icon: this.icon(id) })
    this.save()
    return true
  }

  buyMachineAction(id) {
    const s = this.state
    if (buyMachine(s, id)) {
      this.tm.emit('head', id, 'bought')
      this.audio.relic()
      this.fx.sparks(this.drillPos.x, this.drillPos.y, 40, '#ffd23f'); this.fx.flash = 0.5; this.fx.flashColor = '#fff2b0'
      this.save() // (no payout burst: this is money spent)
      return true
    }
    this.audio.deny()
    return false
  }

  equipMachine(id) {
    if (!this.state.machines.includes(id)) return
    if (this.state.machine !== id) this.tm.emit('head', id, 'equipped')
    this.state.machine = id; this.audio.click(); this.save()
  }

  equipSkin(id) {
    const s = this.state
    if (!s.skins.includes(id)) return
    this.audio.buy(); s.skin = id; this.save()
    const k = SKINS.find((x) => x.id === id)
    this.fx.sparks(this.drillPos.x, this.drillPos.y, 20, (k && k.body) || '#ffd23f')
  }

  buySkinAction(id) {
    const k = SKINS.find((x) => x.id === id)
    if (k && buySkin(this.state, id)) {
      this.audio.relic(); this.fx.sparks(this.drillPos.x, this.drillPos.y, 40, k.body || '#ffd23f'); this.save()
      return true
    }
    this.audio.deny()
    return false
  }

  buyCoreAction(id) {
    if (buyCore(this.state, id)) { this.tm.emit('core', id, 'bought'); this.audio.buy(); this.save(); return true }
    this.audio.deny()
    return false
  }

  click() { this.audio.unlock(); this.audio.click() }

  // ---- daily ---------------------------------------------------------------------
  showDaily() {
    ensureQuests(this.state)
    this.ui.daily(true)
  }

  async claimDailyReward(video) {
    const s = this.state
    if (!dailyStatus(s).available) return
    let mult = 1
    if (video) {
      const ok = await this.host.rewarded()
      if (!ok) { this.toast(this.t('notAvailable')); return }
      mult = 3
    }
    const got = claimDaily(s, mult)
    if (got) {
      this.tm.emit('daily', video ? 'video' : 'plain', 'interact')
      // the finished missions come along (the video triples the day's reward only)
      const missions = claimAllQuests(s)
      this.audio.relic(); this.bumpMoney()
      this.toast('+' + fmtMoney(got + missions), 1.8)
      this.announceSkins(checkSkins(s))
      this.save()
    }
    return got > 0
  }

  /** All finished missions at once (the window's own collect button, when the day's reward is already taken). */
  claimFinishedQuests() {
    const got = claimAllQuests(this.state)
    if (got) { this.audio.buy(); this.bumpMoney(); this.save() }
    return got
  }

  claimQuestReward(i) {
    const got = claimQuest(this.state, i)
    if (got) { this.audio.buy(); this.bumpMoney(); this.save() }
    return got
  }

  // ---- states ----------------------------------------------------------------------
  enterSurface() {
    this.setMode('surface')
    this.world = new World(this.state.runs + 1, this.state.relics, planetFor(this.state.prestige))
    this.r.setPlanet(planetFor(this.state.prestige))
    this.r.setBiome(biomeFor(this.state.prestige))
    this.ui.startPrompt(this.startPromptText())
  }

  enterShop() {
    this.setMode('shop')
    this.world = new World(this.state.runs * 7919 + this.state.prestige * 104729 + 17, this.state.relics, planetFor(this.state.prestige))
    this.r.setPlanet(planetFor(this.state.prestige))
    this.drillPos = { x: SPAWN_X + 0.5, y: -1.6 }
    this.ui.startPrompt(null)
    ensureQuests(this.state)
    this.announceSkins(checkSkins(this.state))
    this.announceHeads(grantMachines(this.state))
    this.r.setBiome(biomeFor(this.state.prestige))
    this.audio.setMusicRoot(ZONES[0].ambient[0], 0)
  }

  setMode(m) {
    this.mode = m
    this.ui.mode(m)
  }

  /**
   * The very first thing a new player sees after loading: four seconds on the Moon, painted, so there is a place to
   * dig towards from the start. A click or a key cuts it short.
   */
  startMoonPreview() {
    if (!this.alive || this.state.moonSeen || this.mode !== 'surface' || this.state.prestige) return
    this.state.moonSeen = true
    this.tm.once('moon', 'preview', 'visible')
    this.save()
    const moon = planetFor(1)
    this.preview = MOON_PREVIEW_SECONDS
    this.world = new World(1, [], moon)
    this.r.setPlanet(moon)
    this.r.setBiome(biomeFor(1))
    this.ui.startPrompt(null)
    this.ui.worldPreview({ title: this.t('peekTitle', { planet: this.t('planet.moon') }), text: this.t('peekReach', { n: coreDepth(0) }) })
    this.fx.flash = 0.7; this.fx.flashColor = '#cfe6ff'
    this.audio.zone()
  }

  endMoonPreview() {
    if (!(this.preview > 0)) return
    this.preview = 0
    this.ui.worldPreview(null)
    this.fx.flash = 0.7; this.fx.flashColor = '#fff6dc'
    this.enterSurface()
  }

  /** The player asked for the next dive. Past the first lessons the portal may show its interstitial first: a dive start
   *  is the natural break CrazyGames asks for (never a menu button, never the tutorial); the dive begins once it is over. */
  startRun() {
    if (this.preview > 0) { this.endMoonPreview(); return }
    if (!this.canStartRun() || this.diveAdPending) return
    this.audio.unlock()
    const s = this.state
    if (!this.host.diveBreak || s.runs < 2 || !(s.tut & 1)) { this.beginRun(); return }
    this.diveAdPending = true
    Promise.resolve()
      .then(() => this.host.diveBreak())
      .catch(() => {})
      .then(() => {
        this.diveAdPending = false
        if (this.canStartRun()) this.beginRun()
      })
  }

  canStartRun() {
    return (this.mode === 'surface' || this.mode === 'shop') && !this.host.isPaused() && !this.held
  }

  beginRun() {
    if (!this.canStartRun()) return
    this.state.runs++
    this.tm.emit('run', runLabel(this.state.runs), 'start')
    ensureQuests(this.state)
    const st = stats(this.state)
    st.fuelMax *= firstRunFuelMult(this.state.runs) // this run's number, already counted above
    this.radarRange = coreVal(this.state, 'pRadar')
    this.fx.pickups.clear()
    this.run = new Run(this.world, st, this.hooks())
    this.ds.setPlanet(planetFor(this.state.prestige).id, this.state.prestige)
    this.ds.start(this.run, this.state.runs)
    this.input.cycle = this.oneButton ? 0 : null // every dive starts straight down
    this.baseSpeed = st.speed; this.basePower = st.power
    this.giftRun = !!this.state.boost.giftArmed
    this.townPaying = false
    this.jackpot = null
    this.descent = null
    this.cans = { laid: 0, last: null, wait: 0 }
    this.refuelOffered = false
    this.refuelPending = false
    this.refilled = false
    this.rushLeft = 0
    this.rushUsed = false
    this.townArt = false
    this.state.boost.giftArmed = false
    if (speedFactor(this.state, false) > 1) this.tm.emit('run', 'with-speed', 'reached')
    this.ui.giftRun(this.giftRun)
    if (this.giftRun) this.toast(this.t('boostOn'), 2.2, 'boost')
    this.runZone = 0; this.recordShown = false; this.lastDrillFx = 0; this.lastStarFx = -9; this.lastFullTxt = 0; this.coreShown = false
    this.startBest = this.state.best
    this.setMode('drill')
    this.ui.startPrompt(null)
    this.ui.bumpCombo(0)
    this.audio.start()
    this.fx.smoke(this.drillPos.x, this.drillPos.y - 0.5, 8, 'rgba(220,220,230,', 1.5, 0.3)
    this.host.onPhase('playing')
    // the very first dive: the controls card for ten seconds, then the ore hint
    this.ui.steerLesson(this.state.runs === 1)
    this.teachGate.reset(this.state.runs === 1)
    if (!(this.state.tut & 1)) setTimeout(() => { if (this.mode === 'drill') this.teach(() => this.hint(this.t('oreHint'), 4), true) }, CONTROLS_SECONDS * 1000)
  }

  // ---- the hidden dwarf town ------------------------------------------------------------
  updateTown(dt, run) {
    const town = this.world.town
    if (!town) return
    const box = town.box
    if (!this.townArt && run.y > box.y0 - 70 && Math.abs(run.x - (box.x0 + box.x1) / 2) < 60) { this.townArt = true; void this.loadTier(TOWN_ART) }
    if (!town.shouts.length) town.shouts = [1, 2, 3, 4].map((i) => this.t('dwarfShout' + i))
    for (const e of town.update(dt, this.world, run)) {
      if (e.type === 'found') {
        this.toast(this.t('dwarfFound'), 3.2)
        this.audio.town()
        for (let i = 0; i < 4; i++) setTimeout(() => { if (this.alive) this.audio.dwarf() }, 350 + i * 520)
        this.fx.flash = 0.4; this.fx.flashColor = '#ffe2a8'
        // three seconds in slow motion to enjoy the panic (the time is counted in slowed steps), seen from further out
        this.camHold = TOWN_SLOWMO
        this.fx.slowmo = TOWN_SLOWMO * SLOW
        run.fuel = Math.max(run.fuel, Math.min(run.st.fuelMax, TOWN_FUEL))
        this.state.townIntro = true
        this.save()
        this.host.onHappy()
      } else if (e.type === 'squeak') {
        this.fx.burst(e.x, e.y, '#ffd23f', 3)
        this.audio.dwarf()
      } else if (e.type === 'down') {
        this.fx.shake(5, 0.4)
        this.fx.smoke(e.x, e.y, 14, 'rgba(220,200,180,', 1.6, 0.5)
        this.fx.burst(e.x, e.y, '#ffd23f', 12)
        this.fx.debris(e.x, e.y, '#8d7a6a', 18, 8, { size: 0.2 })
        this.audio.explode()
        // the town pays once a day, so it stays a find and never becomes a money farm
        const today = dayKey()
        if (this.state.townDay !== today || this.townPaying) {
          this.state.townDay = today
          this.townPaying = true
          const v = Math.round(e.size * 40 * stats(this.state).valueMult)
          run.bonusValue += v
          this.fx.text(e.x, e.y - 0.8, '+' + fmtMoney(v), '#ffd23f', 0.66, { life: 1.7, icon: this.icon('coin') })
        }
      }
    }
  }

  /**
   * The scripted first find: about 80 s after the first dive began, the town is laid under the drill's course, so every
   * new player (and every jam judge) breaks into it early. Left unvisited, it is laid down again on the next dive.
   */
  tickTownIntro(dt) {
    const s = this.state
    if (s.townIntro || s.prestige || s.runs < 1) return
    s.introT = (s.introT || 0) + dt
    if (s.introT > INTRO_AT - 25 && !this.introArt) { this.introArt = true; void this.loadTier(TOWN_ART) }
    const run = this.run, world = this.world
    if (s.introT < INTRO_AT || this.mode !== 'drill' || !run || run.ended || world.town?.intro) return
    if (run.time < 2 || run.y < 5 || this.rushLeft > 0) return
    // its paintings must be in and warmed up, or it would arrive half drawn and stall the first frame it is seen
    if (this.r.warming || TOWN_ART.some((k) => hasArt(k) && !art(k))) return
    // well below the bottom edge: the cavern is discovered as the player digs down to it
    const top = Math.ceil(run.y + this.edgeBelow(run)) + TOWN_BELOW
    if (run.fuel * Math.max(1, this.descent?.rate ?? run.st.speed) < top - run.y + 2) return // not on this tank
    if (!world.plantTown(townBox(Math.floor(run.x) - 12, top))) return
    world.town.intro = true
    this.townArt = true
  }

  /** Cheat (cmonc / cmarc, then Ctrl+Shift+D): drop the rig just above the dwarf town. */
  beamToTown() {
    if (this.mode !== 'drill') this.beginRun()
    const run = this.run
    if (!run || !this.world.addTown()) return false
    const box = this.world.town.box
    run.x = box.x0 + 3.5
    run.y = box.y0 - 5
    run.vx = 0; run.vy = 0
    run.fuel = run.st.fuelMax = Math.max(run.st.fuelMax, 90)
    run.st.power = this.basePower = Math.max(this.basePower, 40)
    run.st.speed = this.baseSpeed = Math.max(this.baseSpeed, 5)
    run.path = [{ x: run.x, y: run.y }]
    this.drillPos = { x: run.x, y: run.y }
    this.runZone = 99
    this.fx.flash = 0.8; this.fx.flashColor = '#bff4ff'
    this.r.follow(run.x, run.y, 0.32, 1, true)
    this.townArt = true
    void this.loadTier(TOWN_ART)
    void this.loadTier(zoneArt(1, this.state))
    return true
  }

  /** Tiles from the drill down to the bottom edge of the screen: whatever is laid in play goes below this. */
  edgeBelow(run) { return Math.max(0, this.r.camY + this.r.viewH - run.y) }

  // ---- the helping cans of the first dives ----------------------------------------
  tickAssist(dt, run) {
    const c = this.cans
    c.wait -= dt
    // one at a time: the next only once the last is eaten or left behind
    if (c.last && this.world.type(c.last.x, c.last.y) === T.FUEL && c.last.y > run.y - 1) return
    if (c.wait > 0 || run.y < 4 || run.ended || this.rushLeft > 0) return
    const rate = Math.max(1, this.descent?.rate ?? run.st.speed)
    const reach = run.fuel * rate, edge = this.edgeBelow(run)
    if (!assistDue({ runs: this.state.runs, fuel: run.fuel, fuelMax: run.st.fuelMax, laid: c.laid, reach, edge })) return
    const spot = assistSpot({ x: run.x, y: run.y, vx: run.vx, reach, edge, side: c.laid % 2 ? 1 : 0 })
    if (!spot) return
    const there = this.world.type(spot.x, spot.y)
    // never over a find
    if (there !== T.SOLID && there !== T.ORE && there !== T.HARD && there !== T.EMPTY && there !== T.MAGMA && there !== T.GAS) { c.wait = 0.3; return }
    this.world.setTile(spot.x, spot.y, T.FUEL)
    c.laid++
    c.last = spot
    c.wait = 1.5
  }

  // ---- "so close!" ----------------------------------------------------------------
  /** Lay the treasure just beyond the fuel's reach, on the runs that have one. */
  tickTease(dt, run) {
    const d = this.descent ?? (this.descent = { y: run.y, rate: 0 })
    // how fast this drill has really been getting down (rock and steering included), smoothed
    if (dt > 0) d.rate += (Math.max(0, (run.y - d.y) / dt) - d.rate) * Math.min(1, dt * 0.8)
    d.y = run.y
    if (this.jackpot || this.jackpotDone === run || !isTeaseRun(this.state.runs)) return
    // on a first dive the helping cans come first, so the treasure is not simply refuelled to
    if (this.state.runs <= ASSIST_RUNS && (this.cans.laid < ASSIST_CANS || this.cans.last?.y > run.y)) return
    if (run.time < 5 || run.y < 6 || run.fuel > run.st.fuelMax * 0.45 || this.rushLeft > 0 || this.world.town) return
    const dist = teaseDistance({ fuel: run.fuel, fuelMax: run.st.fuelMax, rate: d.rate, visible: this.edgeBelow(run) })
    if (dist == null) return
    const x = Math.floor(run.x), y = Math.ceil(run.y + dist)
    run.jackpot = jackpotValue(this.state.bestIncome, stats(this.state).valueMult)
    this.world.setTile(x, y, T.JACKPOT)
    this.jackpot = { x, y }
    this.jackpotDone = run
    void this.loadTier(['load/gem'])
  }

  /** The tank ran dry short of the treasure: where a rewarded ad can be had, offer a quarter tank. */
  offerRefuel(reason) {
    const run = this.run, j = this.jackpot
    if (reason !== 'fuel' || !run || !j || this.refuelOffered || j.y <= run.y || !this.host.rewardedReady()) return false
    this.refuelOffered = true
    this.refuelPending = true
    this.tm.emit('refill', 'offer', 'visible')
    this.audio.drill(false, 0, 0)
    this.ui.almost({ n: Math.max(1, Math.ceil(j.y - run.y)) })
    return true
  }

  /** The player's answer to the offer. */
  async answerRefuel(watch) {
    const run = this.run
    if (!this.refuelPending || !run) return false
    if (watch) this.tm.emit('refill', 'offer', 'interact')
    const got = watch ? await this.host.rewarded() : false
    if (watch && !got) this.toast(this.t('notAvailable'))
    if (this.run !== run || !this.refuelPending) return false
    this.refuelPending = false
    this.ui.almost(null)
    if (got) {
      run.ended = false; run.endReason = null; run.endTimer = -1
      run.fuel = run.st.fuelMax * REFILL
      this.refilled = true
      this.audio.fuel()
      this.fx.flash = 0.5; this.fx.flashColor = '#bfffc0'
    } else this.beginReturn('fuel')
    return got
  }

  // ---- the last dash --------------------------------------------------------------------
  async startRush() {
    const run = this.run, s = this.state
    if (this.mode !== 'drill' || !run || this.rushUsed || run.ended || this.rushPaying) return false
    this.audio.unlock()
    this.rushPaying = true
    const paid = rushFree(s) ? 'free' : this.host.rewardedReady() ? 'video' : 'coins'
    try {
      if (rushFree(s)) useFreeRush(s) // the first one is on the house, others come from daily missions
      else if (this.host.rewardedReady()) {
        if (!(await this.host.rewarded())) { this.toast(this.t('notAvailable')); return false }
      } else if (!buyRush(s)) { this.audio.deny(); this.toast(this.t('noCoins'), 1.6); return false }
    } finally { this.rushPaying = false }
    if (this.mode !== 'drill' || this.run !== run) return false
    this.rushUsed = true
    this.tm.count('dashes')
    this.tm.emit('dash', paid, 'interact')
    this.rushLeft = RUSH_SECONDS
    this.rushFuel = Math.max(run.fuel, 1.5)
    this.fx.flash = 0.6; this.fx.flashColor = '#ffb347'
    this.fx.text(run.x, run.y - 1, this.t('rushOn'), '#ff8a2a', 0.95, { life: 1.6, burst: true, icon: this.icon('turbo') })
    this.audio.rush()
    this.save()
    return true
  }

  tickRush(dt, run) {
    // fuel cans picked up on the way still count
    if (run.fuel > Math.max(this.rushFuel, 3)) this.rushFuel += run.fuel - Math.max(this.rushFuel, 3)
    run.fuel = this.rushFuel
    this.rushLeft = Math.max(0, this.rushLeft - dt)
    this.fx.shake(2.4, 0.08)
    if (Math.random() < dt * 40) this.fx.sparks(run.x + (Math.random() - 0.5), run.y - 0.9, 2, '#ffb347', -Math.PI / 2)
    if (Math.random() < dt * 26) this.fx.smoke(run.x + (Math.random() - 0.5) * 0.6, run.y - 1.1, 1, 'rgba(255,170,80,', 2.4, 0.2)
  }

  // ---- speed boosts -------------------------------------------------------------------
  claimGiftBoost() {
    const s = this.state
    if (!giftAvailable(s)) return false
    this.audio.unlock()
    s.boost.giftDay = dayKey()
    this.tm.count('gifts')
    this.tm.emit('gift', 'boost', 'interact')
    if (this.mode === 'drill' && this.run) { this.giftRun = true; this.ui.giftRun(true) } else s.boost.giftArmed = true
    this.audio.relic()
    this.fx.flash = 0.35; this.fx.flashColor = '#fff2b0'
    this.fx.sparks(this.drillPos.x, this.drillPos.y - 0.5, 30, '#ffd23f')
    this.toast(this.t('boostOn'), 2.2, 'boost')
    this.save()
    return true
  }

  /** The 1× | 1.5× switch. Choosing 1.5× with no time left buys it first (a rewarded video where there is one, else coins). */
  async setFast(on) {
    const s = this.state
    this.audio.unlock()
    if (!on || s.boost.fastLeft > 0) {
      if (s.boost.fastOn !== on) {
        s.boost.fastOn = on
        if (on) this.tm.count('speedOn')
        this.tm.emit('speed', on ? 'on' : 'off', 'interact')
        this.audio.click(); this.save()
      }
      return true
    }
    if (this.host.rewardedReady()) {
      const ok = await this.host.rewarded()
      if (!ok) { this.toast(this.t('notAvailable')); return false }
      startFast(s)
    } else if (!buyFast(s)) { this.tm.once('speed', 'too-poor', 'interact'); this.audio.deny(); this.toast(this.t('noCoins'), 1.6); return false }
    this.tm.count('speedBuys'); this.tm.count('speedOn')
    this.tm.emit('speed', this.host.rewardedReady() ? 'bought-video' : 'bought-coins', 'interact')
    this.audio.buy()
    this.toast(this.t('fastOn'), 2.2, 'turbo')
    this.save()
    return true
  }

  surfaceNow() { if (this.mode === 'drill' && this.run) this.run.end('manual') }

  /** Is the last dash on offer right now? (`fuel`: share of the tank.) */
  /** The free boost, the speed switch and the dwarf town: reported once, when the player first has them in view. */
  watchOffers() {
    const s = this.state
    if (this.preview > 0 || this.held) return
    if (giftAvailable(s)) this.tm.once('gift', 'boost', 'visible')
    if (s.tut & 1) this.tm.once('speed', 'switch', 'visible')
    if (this.world.town?.found) this.tm.once('town', 'found')
  }

  rushOffered(fuel = this.run ? this.run.fuel / this.run.st.fuelMax : 1) {
    return this.mode === 'drill' && !!this.run && !this.rushUsed && fuel < RUSH_BELOW && !this.run.ended
  }

  hooks() {
    const fx = this.fx, au = this.audio
    const zc = (zi) => ZONES[zi]
    return {
      onDrill: (x, y, t0, zi, hard) => {
        const now = this.run.time
        if (now - this.lastDrillFx > 0.045) {
          this.lastDrillFx = now
          const z = zc(zi)
          const px = this.run.x + this.run.drillDir * 0.45, py = this.run.drillDir ? this.run.y : this.run.y + 0.75
          fx.debris(px, py, Math.random() < 0.5 ? z.base : z.light, 2, 3.5, { dir: this.run.drillDir ? Math.PI / 2 + this.run.drillDir * -0.8 : -Math.PI / 2, spread: 2.6, up: 1 })
          // the bits always strike sparks, right at their points; rock and deeper layers throw a real fan of them
          const tough = t0 === T.HARD || hard > 2.5
          const n = tough ? 4 : zi > 0 ? 2 : Math.random() < 0.6 ? 1 : 0
          if (n && !fx.reduced && !this.run.m.laser) {
            const tips = this.r.tips ?? [{ x: px, y: py }]
            const a = this.r.drillAng || 0
            const back = Math.atan2(-Math.cos(a), -Math.sin(a)) // away from the rock, along the drill's own axis
            for (const tip of tips) fx.sparks(tip.x, tip.y, tips.length > 1 ? Math.ceil(n * 0.6) : n, tough ? '#ffb02a' : '#ffd27a', back)
          }
        }
      },
      onBreak: (x, y, t0, zi, oi, blast) => {
        const z = zc(zi)
        const col = t0 === T.ORE ? ORES[oi].color : t0 === T.MAGMA ? '#ff7a1f' : t0 === T.HARD ? z.dark : z.base
        fx.debris(x + 0.5, y + 0.5, col, blast ? 3 : 6, blast ? 7 : 4.5, { size: 0.14 })
        if (!blast) fx.debris(x + 0.5, y + 0.5, z.light, 3, 3, { size: 0.1 })
        if (t0 === T.HARD) { fx.shake(2.2, 0.15); fx.sparks(x + 0.5, y + 0.5, 8) }
        else fx.shake(0.6, 0.06)
        // a few stars pop out of broken rock too (ore has its own bigger burst), a handful a second at most
        if (!blast && t0 !== T.ORE && this.run.time - this.lastStarFx > 0.3) {
          this.lastStarFx = this.run.time
          fx.burst(x + 0.5, y + 0.5, z.light, 3, false)
        }
        au.break(t0 === T.HARD ? 1 : 0.2)
      },
      onCollect: (oi, x, y, v, combo) => {
        const o = ORES[oi]
        const from = { x: x + 0.5, y: y + 0.5 }
        fx.pickups.add({ key: 'ore' + oi, icon: this.icon('ore', oi), color: o.glow || '#ffd23f', value: v, from, big: combo >= 5 })
        fx.burst(from.x, from.y, o.hi, 5 + Math.min(5, combo))
        fx.sparks(from.x, from.y, 4, o.hi)
        au.pickup(combo, v)
        this.flyOre(oi, x + 0.5, y + 0.5)
        this.quest('ore', 1, o.id)
        this.ds.collected(y)
        if (combo >= 2) { this.quest('combo', combo); this.ui.bumpCombo(combo) }
      },
      onSwap: (oldOi, oi, x, y) => {
        fx.pickups.add({ key: 'swap', icon: this.icon('ore', oi), color: '#c9a6ff', text: '▲ ' + this.nm(ORES[oi]), from: { x: x + 0.5, y: y + 0.5 } })
        fx.burst(x + 0.5, y + 0.5, ORES[oi].hi, 5)
        au.swap()
        this.flyOre(oi, x + 0.5, y + 0.5)
        this.quest('ore', 1, ORES[oi].id)
        this.ds.collected(y)
      },
      onCargoFull: (x, y, flag) => {
        // the sound and the floating FULL say it every time; the sentence only when no other lesson is on
        if (flag === -1) { this.teach(() => this.toast(this.t('cargoFull'), 2.6, 'cargo')); au.full(); return }
        if (this.run.time - this.lastFullTxt > 0.8) { this.lastFullTxt = this.run.time; fx.pickups.add({ key: 'full', icon: this.icon('cargo'), color: '#ff6a5a', text: this.t('full'), from: { x: x + 0.5, y: y + 0.5 } }) }
      },
      onFuel: (x, y) => { fx.pickups.add({ key: 'fuel', icon: this.icon('fuel'), color: '#7ede52', text: this.t('fuelCan'), from: { x: x + 0.5, y: y + 0.5 }, big: true }); fx.burst(x + 0.5, y + 0.5, '#8dff8a', 8); au.fuel(); this.quest('fuel') },
      onMagma: (x, y) => { fx.pickups.add({ key: 'heat', icon: this.icon('magma'), color: '#ff8a2a', text: this.t('heat'), from: { x: x + 0.5, y: y + 0.5 } }); fx.smoke(x + 0.5, y + 0.5, 4, 'rgba(255,140,60,', 1.6, 0.25); au.sizzle() },
      onExplode: (x, y, r, kind) => {
        if (kind === 'blast') {
          fx.shake(3.5, 0.25); fx.ring(x + 0.5, y + 0.5, r * 1.3, 'rgba(255,200,120,')
          fx.sparks(x + 0.5, y + 0.5, 16, '#ffd27a'); fx.smoke(x + 0.5, y + 0.5, 6, 'rgba(160,150,140,', 1.5, 0.45)
          au.explode()
          return
        }
        fx.shake(7, 0.45); fx.flash = 0.6; fx.flashColor = '#d8ffb0'
        fx.ring(x + 0.5, y + 0.5, r * 1.4, 'rgba(200,255,140,')
        fx.debris(x + 0.5, y + 0.5, '#b6ff6a', 24, 9, { size: 0.16, glow: true })
        fx.sparks(x + 0.5, y + 0.5, 20, '#eaffb0')
        fx.smoke(x + 0.5, y + 0.5, 10, 'rgba(170,220,120,', 2, 0.6)
        fx.text(x + 0.5, y - 0.4, this.t('gas'), '#b8e83a', 0.9, { icon: this.icon('gas') })
        au.explode()
        this.quest('gas')
      },
      onRelic: (ri, x, y, v) => {
        fx.flash = 0.35; fx.flashColor = '#fff2b0'
        this.relicPop(ri)
        fx.ring(x + 0.5, y + 0.5, 3, 'rgba(255,220,120,')
        fx.sparks(x + 0.5, y + 0.5, 30, '#ffe680')
        fx.text(x + 0.5, y - 0.8, this.nm(RELICS[ri]) + '!', '#ffcf2e', 0.74, { life: 2, burst: true, icon: this.icon('relic', ri) })
        fx.text(x + 0.5, y + 0.3, '+' + fmtMoney(v), '#ffd23f', 0.6, { life: 2, icon: this.icon('coin') })
        au.relic()
        this.host.onHappy()
      },
      onTimeMachine: (x, y, v) => {
        fx.flash = 0.7; fx.flashColor = '#bff4ff'
        fx.slowmo = 0.6
        fx.shake(5, 0.5)
        for (let i = 0; i < 3; i++) fx.ring(x + 0.5, y + 0.5, 1.6 + i * 1.3, 'rgba(120,230,255,')
        fx.burst(x + 0.5, y + 0.5, '#7ff3ff', 14)
        fx.text(x + 0.5, y - 0.8, this.t('timeMachine'), '#5ff2ff', 0.8, { life: 2.4, burst: true, icon: art('block/timemachine') })
        fx.text(x + 0.5, y + 0.4, '+' + fmtMoney(v), '#ffd23f', 0.72, { life: 2.4, icon: this.icon('coin') })
        au.relic(); au.zone()
        this.host.onHappy()
      },
      onChest: (x, y, v, shards) => {
        fx.burst(x + 0.5, y + 0.5, '#ffd23f', 10)
        fx.flash = 0.3; fx.flashColor = '#fff2b0'
        fx.ring(x + 0.5, y + 0.5, 2.2, 'rgba(255,220,120,')
        fx.sparks(x + 0.5, y + 0.5, 26, '#ffe680')
        fx.debris(x + 0.5, y + 0.5, '#ffd23f', 14, 6, { size: 0.12, glow: true })
        fx.text(x + 0.5, y - 0.7, this.t('chest'), '#ffcf2e', 0.7, { life: 1.7, burst: true, icon: this.icon('chest') })
        fx.text(x + 0.5, y + 0.3, '+' + fmtMoney(v), '#ffd23f', 0.6, { life: 1.6, icon: this.icon('coin') })
        if (shards) setTimeout(() => this.toast(this.t('shardsGain', { n: shards }), 2, 'shard'), 400)
        au.relic()
      },
      onMagnet: (x, y) => {
        const d = this.drillPos
        for (let i = 0; i < 4; i++) { const k = i / 4; fx.sparks(x + 0.5 + (d.x - x - 0.5) * k, y + 0.5 + (d.y - y - 0.5) * k, 1, '#8fd8ff') }
      },
      onLand: (v) => {
        fx.shake(Math.min(6, v * 0.4), 0.25)
        fx.debris(this.run.x, this.run.y + 0.5, ZONES[zoneIndexAt(this.run.depth)].light, 10, 5, { size: 0.12 })
        fx.smoke(this.run.x, this.run.y + 0.4, 5, 'rgba(180,170,160,', 0.8, 0.35)
        if (v > 9) fx.text(this.run.x, this.run.y - 1, this.t('landed'), '#ffb03a', 0.62, { icon: this.icon('drill') })
        au.land()
      },
      // the winch lesson waits for the second dive (the first has enough to take in), or for the next one with room for it
      onFuelLow: () => { this.toast(this.t('fuelLow'), 1.8, 'fuel'); au.fuelLow(); if (this.state.runs >= 2 && !this.state.winchTold && this.teach(() => this.hint(this.t('fuelHint'), 4))) this.state.winchTold = true },
      onJackpot: (x, y, v) => {
        this.jackpot = null
        fx.flash = 0.8; fx.flashColor = '#fff2b0'; fx.slowmo = 0.6; fx.shake(6, 0.5)
        for (let i = 0; i < 3; i++) fx.ring(x + 0.5, y + 0.5, 1.6 + i * 1.3, 'rgba(255,230,140,')
        fx.burst(x + 0.5, y + 0.5, '#ffd23f', 14)
        fx.text(x + 0.5, y - 0.4, '+' + fmtMoney(v), '#ffd23f', 0.95, { life: 2, burst: true, icon: this.icon('coin') })
        au.relic(); au.milestone()
        this.host.onHappy()
      },
      onEnd: (reason) => { if (!this.offerRefuel(reason)) this.beginReturn(reason) }
    }
  }

  beginReturn(reason) {
    const run = this.run
    this.setMode('return')
    this.rushLeft = 0
    if (this.iconsStale) { this.iconsStale = false; this.buildIcons() }
    this.giftRun = false
    this.ui.giftRun(false)
    this.ui.steerLesson(false)
    this.host.onPhase('idle')
    this.audio.drill(false, 0, 0)
    this.audio.whoosh()
    this.toast(reason === 'fuel' ? this.t('reasonFuel') : this.t('reasonManual'), 1.6, reason === 'fuel' ? 'fuel' : null)
    const path = run.path.slice().reverse()
    path.push({ x: SPAWN_X + 0.5, y: -1.6 })
    const cum = [0]
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y))
    this.ret = { path, cum, len: cum[cum.length - 1], t: 0, dur: Math.min(1.8, 0.8 + cum[cum.length - 1] / 250) }
    this.returnPath = null
    this.state.tut |= 1
    this.commitRun()
  }

  // Book the result at once (safe against a closing tab); the card follows the winch.
  commitRun() {
    const run = this.run, s = this.state
    const depth = Math.floor(run.maxDepth)
    this.tm.emit('run', runLabel(s.runs), 'complete')
    this.tm.emit('runend', run.endReason === 'fuel' ? 'fuel' : 'manual')
    this.ds.end(run.endReason === 'fuel' ? 'fuel' : 'manual')
    for (const m of DEPTH_MARKS) if (depth >= m && (s.bestEver || 0) < m) this.tm.emit('depth', `${m}m`)
    const ms = milestones(s, depth)
    const bonus = ms.reduce((a, m) => a + m.bonus, 0)
    const total = Math.round(run.cargoValue + run.relicValue + run.bonusValue + bonus)
    // the shop's first-purchase arrow points at Cargo Bay after a dive that ran out of room
    s.lastFull = run.cargoFull
    s.shards += run.shardsFound || 0
    const newRecord = depth > this.startBest
    s.best = Math.max(s.best, depth)
    s.bestEver = Math.max(s.bestEver || 0, depth)
    const setsBefore = completeSets(s)
    for (const ri of run.relics) if (!s.relics.includes(RELICS[ri].id)) s.relics.push(RELICS[ri].id)
    if (completeSets(s) > setsBefore) setTimeout(() => { this.toast(this.t('setDone'), 2.6, 'book'); this.audio.zone() }, 1200)
    if (depth >= coreDepth(s.prestige)) { s.coreReached = true; void this.loadPlanetArt(s.prestige + 1) }
    earn(s, total)
    this.ui.holdMoney?.(total) // booked now, shown when the card is collected
    s.bestIncome = Math.max(s.bestIncome || 0, total)
    s.avgIncome = s.avgIncome ? s.avgIncome * 0.75 + total * 0.25 : total
    this.quest('runs')
    this.quest('depth', depth)
    this.quest('earn', total)
    this.announceSkins(checkSkins(s))
    this.announceHeads(grantMachines(s))
    this.save()
    this.host.onRecord?.(lifetimeMetres(s), (s.prestige | 0) + 1)
    this.result = { depth, newRecord, total, bonus, ms, relics: run.relics.slice(), cargo: run.cargo.map((c) => ({ ore: c.ore, value: c.value })), canDouble: false }
  }

  async finishReturn() {
    this.setMode('results')
    this.drillPos = { x: SPAWN_X + 0.5, y: -1.6 }
    this.audio.music?.setZone(0) // back on the surface: the gameplay loop takes over again
    // the break comes BEFORE the card: never over a celebration, never after the player chose where to go
    if (this.state.runs >= 3) await this.host.resultBreak()
    if (!this.alive) return
    this.showResults()
  }

  showResults() {
    const r = this.result
    r.canDouble = this.host.rewardedReady() && r.total > 0
    this.ui.results({ ...r })
    if (r.newRecord) this.host.onHappy()
  }

  async closeResults(video) {
    const r = this.result
    this.ui.holdMoney?.(0)
    if (video) {
      const ok = await this.host.rewarded()
      if (ok) {
        // the haul itself is already paid: the video adds twice as much again
        earn(this.state, r.total * 2)
        this.toast(`+${fmtMoney(r.total * 2)}`, 1.5)
        this.fx.text(this.drillPos.x, this.drillPos.y - 1.2, '+' + fmtMoney(r.total * 2), '#ffd23f', 0.74, { icon: this.icon('coin') })
        this.save()
      } else { this.toast(this.t('notAvailable')); return false }
    }
    this.ui.results(null)
    this.bumpMoney()
    this.audio.milestone()
    this.enterShop()
    if (this.state.coreReached && !this.state.prestigeOffered) { this.state.prestigeOffered = true; this.showPrestige() }
    return true
  }

  showOffline(amount) {
    this.offAmount = Math.round(amount)
    this.ui.offline(this.offAmount)
  }

  async collectOffline(video) {
    let amt = this.offAmount
    if (video) {
      const ok = await this.host.rewarded()
      if (ok) amt *= 3
      else { this.toast(this.t('notAvailable')); return false }
    }
    earn(this.state, amt)
    this.ui.offline(null)
    this.bumpMoney(); this.audio.milestone(); this.save()
    return true
  }

  showCollection() {
    this.ui.collection(true)
    void this.loadTier(relicArt())
  }
  closeCollection() { this.ui.collection(false) }

  showPrestige() { this.ui.prestige(true) }
  closePrestige() { this.ui.prestige(false) }

  doPrestige() {
    const gain = shardGain(this.state)
    prestige(this.state)
    this.tm.emit('planet', String(this.state.prestige))
    this.state.prestigeOffered = false
    this.ui.prestige(false)
    this.audio.zone()
    this.fx.flash = 0.8; this.fx.flashColor = '#bff4ff'
    this.announceSkins(checkSkins(this.state))
    this.save()
    this.enterShop()
    void this.loadPlanetArt(this.state.prestige)
    this.toast(this.t('welcomePlanet', { planet: this.t('planet.' + planetFor(this.state.prestige).id) }) + '  ' + this.t('shardsGain', { n: gain }), 3.2)
  }

  // ---- loop ----------------------------------------------------------------------
  frame(now) {
    if (!this.alive) return
    this.raf = requestAnimationFrame((ts) => this.frame(ts))
    const rawMs = now - this.last
    const dt = Math.min(0.1, rawMs / 1000)
    this.last = now
    if (this.held === 'all') return
    if (this.host.isPaused()) return
    if (!this.held && !document.hidden && this.watch.feed(rawMs)) this.stepTier()
    if (!this.held) this.tm.tick(dt)
    const slow = this.fx.slowmo > 0 ? SLOW : 1
    if (this.held !== 'sim') {
      this.acc += dt * slow
      let steps = 0
      while (this.acc >= FIXED_DT && steps < 8) { this.update(FIXED_DT); this.acc -= FIXED_DT; steps++ }
      if (steps === 8) this.acc = 0
    }
    this.render(dt)
  }

  update(dt) {
    const s = this.state
    this.host.onPlayTime(dt, this.mode === 'drill')
    this.tickTownIntro(dt)
    if (this.preview > 0) { this.preview -= dt; if (this.preview <= 0) { this.preview = 1e-6; this.endMoonPreview() } }
    const rpm = rigPerMin(s)
    if (rpm > 0) { this.rigAcc = (this.rigAcc || 0) + rpm * dt / 60; if (this.rigAcc >= 1) { const w = Math.floor(this.rigAcc); earn(s, w); this.rigAcc -= w } }

    if (this.mode === 'drill' && this.run && !this.refuelPending) {
      const run = this.run
      // the last dash is steered like any other stretch, only much faster and stronger
      const rushing = this.rushLeft > 0
      let steer = this.getSteer()
      // after a refill the drill heads for the treasure by itself: a pointer left resting where the button was must not
      // drag it away. Keys, a drag or a held click still steer.
      const i = this.input
      if (this.refilled && this.jackpot && !(i.left || i.right || i.down || BORE_CYCLE[i.cycle ?? 0])) steer = { target: this.jackpot.x + 0.5 }
      if (run.time > CONTROLS_SECONDS) this.ui.steerLesson(false)
      // speed boosts act on this run's own copy of the stats
      const boost = speedFactor(s, this.giftRun)
      // the dash multiplies whatever the other boosts already give
      run.st.speed = this.baseSpeed * boost * (rushing ? RUSH_SPEED : 1)
      run.st.power = this.basePower * boost * (rushing ? RUSH_POWER : 1)
      if (tickFast(s, dt)) { this.toast(this.t('fastOff'), 2, 'turbo'); this.save() }
      if (boost > 1 && Math.random() < dt * 22) this.fx.sparks(run.x + (Math.random() - 0.5) * 0.8, run.y - 1, 1, this.giftRun ? '#ffd23f' : '#ff8a2a', -Math.PI / 2)
      if (rushing) run.fuel = Math.max(this.rushFuel, 3) // the dash runs on frozen fuel
      this.tickAssist(dt, run)
      this.tickTease(dt, run)
      run.step(dt, steer)
      this.ds.step(dt)
      // the side jet hisses when it starts firing
      const jetSide = Math.abs(run.vx) > 0.6 ? Math.sign(run.vx) : 0
      if (jetSide && jetSide !== this.jetSide) this.audio.jet()
      this.jetSide = jetSide
      if (rushing) this.tickRush(dt, run)
      this.updateTown(dt, run)
      if (this.mode !== 'drill') { this.fx.update(dt); return }
      this.drillPos = { x: run.x, y: run.y }
      this.audio.drill(true, run.drilling, run.drilling)
      const zi = zoneIndexAt(run.depth)
      if (zi > this.runZone) {
        this.runZone = zi
        void this.loadTier(zoneArt(zi + 1, s)) // the zone below this one, well before the drill gets there
        this.ui.zone({ name: this.nm(ZONES[zi]), depth: ZONES[zi].start })
        // first time in the stone layer: point at the Drill Head upgrade (tut bit 8)
        if (ZONES[zi].id === 'rock' && !(s.tut & 8)) { s.tut |= 8; this.teach(() => this.hint(this.t('stoneHint'), 5), true) }
        this.audio.zone()
        this.audio.setMusicRoot(ZONES[zi].ambient[0], zi)
        this.fx.flash = 0.35; this.fx.flashColor = '#ffffff'
        if (run.depth > this.startBest) this.host.onHappy()
      }
      if (!this.recordShown && this.startBest > 10 && run.depth > this.startBest) {
        this.recordShown = true
        this.fx.text(run.x, run.y - 1.2, this.t('newRecord'), '#ff6a4a', 0.68, { life: 1.6, burst: true })
        this.audio.milestone()
      }
      if (!this.coreShown && run.depth >= coreDepth(this.state.prestige)) {
        this.coreShown = true
        this.toast(this.t('coreReached'), 3)
        this.fx.flash = 1; this.fx.flashColor = '#fff2b0'; this.fx.shake(6, 0.6)
        this.audio.zone(); this.host.onHappy()
      }
      this.zoneDark = ZONES[zi].dim ?? 1
    } else if (this.mode === 'return' && this.ret) {
      const R = this.ret
      R.t += dt
      const f = Math.min(1, R.t / R.dur)
      const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2
      const d = e * R.len
      let i = 1
      while (i < R.cum.length - 1 && R.cum[i] < d) i++
      const a = R.path[i - 1], b = R.path[i], seg = Math.max(1e-6, R.cum[i] - R.cum[i - 1])
      const k = Math.min(1, Math.max(0, (d - R.cum[i - 1]) / seg))
      this.drillPos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
      this.returnPath = R.path.slice(i).reverse()
      this.returnIdx = this.returnPath.length - 1
      if (Math.random() < dt * 30) this.fx.debris(this.drillPos.x, this.drillPos.y + 0.4, '#777', 1, 2, { size: 0.08 })
      if (f >= 1) { this.ret = null; this.returnPath = null; void this.finishReturn() }
    } else {
      this.drillPos = { x: SPAWN_X + 0.5, y: -1.6 + Math.sin(performance.now() / 600) * 0.06 }
      this.audio.drill(false, 0, 0)
    }
    this.fx.update(dt)
  }

  render(dt) {
    const r = this.r
    if (!r.ready) { this.resize(); if (!r.ready) return }
    if (!Number.isFinite(r.camX) || !Number.isFinite(r.camY)) { r.camX = this.drillPos.x; r.camY = this.drillPos.y }
    // the break-in is watched from 35 % further out, then the view settles back on the rig
    this.camHold = Math.max(0, (this.camHold || 0) - dt)
    const out = this.camHold > 0 && this.mode === 'drill' && !this.fx.reduced
    r.setZoom(out ? TOWN_ZOOM : 1, this.drillPos.x, this.drillPos.y, dt)
    if (this.mode === 'drill') r.follow(this.drillPos.x, this.drillPos.y, out ? 0.42 : 0.32, dt, false, this.run?.vy || 0)
    else if (this.mode === 'return') r.follow(this.drillPos.x, this.drillPos.y, 0.45, dt, true)
    else {
      const landscape = window.innerWidth / window.innerHeight > 1
      const shopOpen = this.mode === 'shop'
      // landscape: the shop panel sits on the right (scene shifts left); portrait: a sheet covers the lower half (scene rises)
      r.follow(SPAWN_X + 0.5 + (shopOpen && landscape ? r.viewW * 0.13 : 0), -1.6, shopOpen && !landscape ? 0.3 : 0.6, dt)
    }
    r.draw(this, dt)
    this.updateHud()
  }

  updateHud() {
    const s = this.state
    const rpm = rigPerMin(s)
    let depth = 0, fuel = 1, drain = false, cargo = 0, cargoMax = 0, cargoValue = 0, combo = 0
    const run = this.run
    if (this.mode === 'drill' && run) {
      depth = Math.floor(run.depth)
      fuel = Math.max(0, run.fuel / run.st.fuelMax)
      drain = run.drainMult > 1.5
      if (drain && run.drainMult > 1.9 && !(s.tut & 2) && s.runs >= 2 && this.teach(() => this.toast(this.t('hardRock'), 2.6, 'rock'))) s.tut |= 2
      cargo = run.cargo.length; cargoMax = run.st.cargoMax; cargoValue = Math.floor(run.cargoValue + run.relicValue)
      combo = run.combo < 2 ? 0 : run.combo
    } else if (this.mode === 'return') depth = Math.max(0, Math.floor(this.drillPos.y))
    const offer = this.rushOffered(fuel)
    if (offer && this.offeredRun !== this.run) { this.offeredRun = this.run; this.tm.emit('dash', 'offer', 'visible') }
    this.watchOffers()
    const free = offer && rushFree(s)
    this.ui.rush(offer, offer && !free ? fmtMoney(rushPrice(s)) : '', offer && !free && this.host.rewardedReady(), Math.ceil(this.rushLeft || 0), free)
    this.ui.frame({
      depth, rigRate: rpm > 0 ? Math.floor(rpm) : 0, fuel: Math.round(fuel * 200) / 200, fuelLow: fuel < 0.2, drain,
      cargo, cargoMax: cargoMax || CARGO_START, cargoValue, combo
    })
  }

  // ---- debug handle (dev / localhost only; see MinerScene) ------------------------------
  installDebugApi() {
    window.__game = {
      game: this,
      state: this.state,
      setMoney: (v) => { this.state.money = v },
      setBest: (v) => { this.state.best = v; this.state.bestEver = Math.max(this.state.bestEver, v) },
      startRun: () => this.startRun(),
      surface: () => this.surfaceNow(),
      mode: () => this.mode,
      beamToTown: () => this.beamToTown(),
      rush: () => this.startRush(),
      reset: () => { Object.assign(this.state, newState()); this.enterSurface() }
    }
  }
}

export { ORE_INDEX, SETS, CORE_UPGRADES, MACHINES, DAILY_MULT, upgradeCost, stats }
