// The economy bot: digs the real World with the real Run, buys upgrades between dives like a casual player and records the
// minute each bore head (magnet, laser, ...) is earned. Used by scripts/sim/economy.mjs and tests/miner/hook.test.ts.
//
// Time = dive seconds + `overhead` seconds per dive for the winch, the card and the shop.
import { World } from '../../src/game/miner/world.js'
import { Run } from '../../src/game/miner/run.js'
import { newState, stats, firstRunFuelMult, buy, canBuy, milestones, earn, grantMachines } from '../../src/game/miner/state.js'
import { T, ORES, UPGRADES, upgradeCost, planetFor, FIXED_DT } from '../../src/game/miner/config.js'

export const DEFAULTS = {
  policy: 'drill', // 'drill' = the shop's arrow points at the Drill Head, so it is bought first; 'cheap' = cheapest first
  overhead: 14,    // seconds a player spends between two dives
  dodge: 0.7,      // chance per step that a gas bubble in the column is noticed and steered around
  skill: 1,        // 1 = steers to every ore in sight; 0.5 = half as attentive
  until: 0,        // keep diving until this record depth (0 = stop once the laser is earned)
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

/** A casual player: dodge a gas bubble in the column, otherwise drift toward the best-looking ore/can a few rows ahead. */
function steer(run, rnd, o) {
  const w = run.world, cx = Math.floor(run.x), cy = Math.floor(run.y)
  const gasIn = (c) => { for (let dy = 1; dy <= 5; dy++) if (w.type(c, cy + dy) === T.GAS) return true; return false }
  if (rnd() < o.dodge && gasIn(cx)) {
    for (const d of [1, -1, 2, -2, 3, -3]) if (!gasIn(cx + d)) return { target: cx + d + 0.5 }
  }
  let best = null, bs = 0
  for (let dy = 1; dy <= 7; dy++) for (let dx = -4; dx <= 4; dx++) {
    const t = w.type(cx + dx, cy + dy)
    let v = 0
    if (t === T.ORE) v = ORES[w.ore(cx + dx, cy + dy)].value
    else if (t === T.FUEL) v = run.fuel < run.st.fuelMax * 0.6 ? 400 : 0
    else if (t === T.CHEST) v = 300
    if (!v) continue
    if (gasIn(cx + dx)) v *= 0.1
    const sc = v / (1 + Math.abs(dx) * 1.6 + dy * 0.6)
    if (sc > bs) { bs = sc; best = cx + dx + 0.5 }
  }
  if (best == null || rnd() > o.skill) return null
  return { target: best }
}

/** Spend everything on the four basic upgrades, cheapest first (the drill head counts as cheaper under the 'drill' policy). */
function shop(s, o) {
  const log = []
  for (let guard = 0; guard < 80; guard++) {
    let pick = null, pc = Infinity
    for (const id of ['drill', 'cargo', 'tank', 'engine']) {
      if (!canBuy(s, id)) continue
      const u = UPGRADES.find(u => u.id === id), c = upgradeCost(u, s.levels[id])
      const w = o.policy === 'drill' && id === 'drill' ? 0.6 : 1
      if (c * w < pc) { pc = c * w; pick = id }
    }
    if (!pick) break
    buy(s, pick); log.push(pick)
  }
  return log
}

/** One player from the first dive on. Returns { magnet, laser, d450, d500 (seconds, null if never), dives: [...] }. */
export function playSeed(seed, opts = {}) {
  const o = { ...DEFAULTS, ...opts }
  const rnd = mulberry(seed * 7919 + 3)
  const s = newState()
  let t = 0
  const out = { dives: [], magnet: null, laser: null, d450: null, d500: null }
  for (let n = 1; n <= 200 && t < (o.until ? 60 : 15) * 60; n++) {
    s.runs = n
    const world = new World(n * 7919 + 17 + seed * 31, s.relics, planetFor(0))
    const st = stats(s); st.fuelMax *= firstRunFuelMult(n)
    const run = new Run(world, st, {})
    for (let guard = 0; !run.ended && guard < 60 * 400; guard++) run.step(FIXED_DT, steer(run, rnd, o))
    const depth = Math.floor(run.maxDepth)
    const bonus = milestones(s, depth).reduce((a, m) => a + m.bonus, 0)
    const total = Math.round(run.cargoValue + run.relicValue + run.bonusValue + bonus)
    earn(s, total)
    s.best = Math.max(s.best, depth); s.bestEver = Math.max(s.bestEver, depth)
    t += run.time + o.overhead
    const bought = shop(s, o)
    const fresh = grantMachines(s)
    if (fresh.includes('magnet') && out.magnet == null) out.magnet = t
    if (fresh.includes('laser') && out.laser == null) out.laser = t
    for (const m of [100, 150, 200, 250, 300, 350, 400, 450, 500]) if (s.best >= m && out['d' + m] == null) out['d' + m] = t
    out.dives.push({ n, t: Math.round(t), diveT: Math.round(run.time), depth, total, money: s.money, bought: bought.join(','), L: Object.values(s.levels).join('/'), cargo: run.cargo.length + '/' + st.cargoMax, fuelMax: Math.round(st.fuelMax) })
    if (o.until ? s.best >= o.until : (out.magnet != null && out.laser != null)) break
  }
  return out
}

export const quantile = (a, p) => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : null }
