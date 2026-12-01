// ─── Gameplay events for Poki's playtests (roadmap #Analytics-1) ────────────────────────────────────────────────────
//
// Where the level design bleeds players: how long they stay in each layer, how much of its ore they pick up, how often a
// dive ends there, how long they wait before their first steering input, and where in the world the session ends.
// A "level" is a layer of a planet (`earth-rock`, `moon-crystal`, ...). Every event goes out through the telemetry
// recorder's `emit(category, what, action)`: three short labels, no "/" or "^", numbers only as coarse buckets (TELEMETRY.md).
//
// Pure logic, no DOM: the game feeds it the run, the picked-up ore and the player's input; tests drive it directly.
import { ZONES, T, SPAWN_X, zoneIndexAt } from './config.js'

/** How many columns each side of the drill count as "in sight" when ore is tallied. */
export const SIGHT_COLS = 4
/** Rows below the drill that are tallied (the bottom edge of the screen is about this far). */
export const SIGHT_ROWS = 7

const bucket = (v, edges, labels) => { for (let i = 0; i < edges.length; i++) if (v < edges[i]) return labels[i]; return labels[labels.length - 1] }

/** Seconds spent in one layer during one dive. */
export const timeBucket = (s) => bucket(s, [5, 10, 20, 40, 80], ['u5s', '5-10s', '10-20s', '20-40s', '40-80s', '80s+'])
/** Seconds from the start of a dive to the first steering input. */
export const inputBucket = (s) => bucket(s, [1, 2, 4, 8, 15], ['u1s', '1-2s', '2-4s', '4-8s', '8-15s', '15s+'])
/** Share (0..1) of the ore in sight that went into the cargo. */
export const oreBucket = (f) => bucket(Math.round(f * 100), [10, 25, 40, 55, 70, 85], ['0-10', '10-25', '25-40', '40-55', '55-70', '70-85', '85+'])
/** Dives or deaths in one session. */
export const countBucket = (n) => bucket(n, [1, 2, 3, 4, 6, 11, 21], ['0', '1', '2', '3', '4-5', '6-10', '11-20', '21+'])
/** Which dive of the player's life this is, coarse enough that a first-timer stays apart from a veteran. */
export const runClass = (n) => (n <= 1 ? 'run1' : n <= 3 ? 'run2-3' : n <= 10 ? 'run4-10' : 'run11+')
/** The depth of a quit, in 25 m bands down to 500 m and one band below. */
export const depthBand = (d) => (d >= 500 ? '500m+' : `${Math.floor(Math.max(0, d) / 25) * 25}-${Math.floor(Math.max(0, d) / 25) * 25 + 25}m`)
/** Where in the shaft's neighbourhood: `c` within 3 columns of the spawn column, else `l` / `r`. */
export const sideOf = (x) => (Math.abs(x - (SPAWN_X + 0.5)) <= 3 ? 'c' : x < SPAWN_X ? 'l' : 'r')

export const layerKey = (planetId, zi) => `${planetId}-${ZONES[zi].id}`

export function createDiveStats(emit, planetId) {
  /** Session totals. */
  const ses = { dives: 0, deaths: 0, rank: -1, peak: null }
  let planet = planetId || 'earth', planetNo = 0
  /** The dive under way, or null. */
  let d = null

  const flushLayer = (endReason) => {
    if (!d || d.zone < 0) return
    const key = layerKey(planet, d.zone)
    emit('zonetime', key, timeBucket(d.layerSec))
    const seen = d.seen[d.zone] || 0
    if (seen > 0) emit('zoneore', key, oreBucket(Math.min(1, (d.got[d.zone] || 0) / seen)))
    if (endReason) emit('zoneend', key, endReason)
  }

  return {
    /** The planet of the dives to come (`n` = how many planets were left behind: later planets rank higher). */
    setPlanet(id, n = 0) { planet = id; planetNo = n },

    /** A dive starts (the rig is at the surface). */
    start(run, runNo) {
      d = { run, runNo, zone: -1, layerSec: 0, row: -1, seen: [], got: [], input: null, inputSent: false, sec: 0 }
    },

    /** The player steered, pressed a key or touched the screen. Only the first one of a dive counts. */
    input() {
      if (d && d.input == null) d.input = d.sec
    },

    /** Every frame of a running dive, after the run stepped. */
    step(dt) {
      if (!d) return
      const run = d.run
      d.sec += dt
      if (d.input != null && !d.inputSent) { d.inputSent = true; emit('firstinput', inputBucket(d.input), runClass(d.runNo)) }
      if (run.y <= 0) return
      const zi = zoneIndexAt(run.depth)
      if (zi !== d.zone) {
        flushLayer(null)
        d.zone = zi; d.layerSec = 0
        emit('zone', layerKey(planet, zi), 'entered')
        const rank = planetNo * 100 + zi // layers come in depth order; a later planet outranks every layer of an earlier one
        if (rank > ses.rank) { ses.rank = rank; ses.peak = layerKey(planet, zi) }
      }
      d.layerSec += dt
      // tally the ore that came into sight: each new row below the drill once, the columns around it
      const world = run.world, cx = Math.floor(run.x), last = Math.floor(run.y + SIGHT_ROWS)
      for (let r = Math.max(d.row + 1, 0); r <= last; r++) {
        let n = 0
        for (let c = cx - SIGHT_COLS; c <= cx + SIGHT_COLS; c++) if (world.type(c, r) === T.ORE) n++
        if (n) { const z = zoneIndexAt(r); d.seen[z] = (d.seen[z] || 0) + n }
        d.row = r
      }
    },

    /** An ore went into the cargo at tile row `y`. */
    collected(y) {
      if (!d) return
      const z = zoneIndexAt(y)
      d.got[z] = (d.got[z] || 0) + 1
    },

    /** The dive is booked: `reason` is `fuel` (the tank ran dry: a death) or `manual`. */
    end(reason) {
      if (!d) return
      if (d.zone >= 0) flushLayer(reason)
      if (!d.inputSent) emit('firstinput', 'none', runClass(d.runNo))
      ses.dives++
      if (reason === 'fuel') ses.deaths++
      d = null
    },

    /**
     * The player is leaving (the page went to the background or is closing). `via` is `hidden` or `closed`; `screen` the
     * game's mode. Reports where they were, the best layer of the session and its totals.
     */
    quit(via, screen, playBucket) {
      const where = d && d.zone >= 0 && screen === 'drill'
      if (d && d.zone >= 0) { flushLayer('quit'); d.layerSec = 0; d.seen[d.zone] = 0; d.got[d.zone] = 0 } // what was dug so far counts
      if (where) emit('quit', layerKey(planet, d.zone), `${depthBand(d.run.depth)}-${sideOf(d.run.x)}`)
      else emit('quit', screen, 'idle')
      emit('quitvia', via, playBucket)
      if (ses.peak) emit('peak', ses.peak, 'session')
      emit('sessionend', 'dives', countBucket(ses.dives + (d ? 1 : 0)))
      emit('sessionend', 'deaths', countBucket(ses.deaths))
    },

    get session() { return { ...ses } },
  }
}
