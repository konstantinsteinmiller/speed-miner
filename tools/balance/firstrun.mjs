// What does a brand-new player's first run pay? Plays run 1 over many world seeds with no steering (and, with
// `steer`, a simple "go to the nearest ore" player) and splits the payout into ore, finds, chests and depth bonus.
//   node tools/balance/firstrun.mjs [seeds=40]
import { World } from '../../src/game/miner/world.js'
import { Run } from '../../src/game/miner/run.js'
import { FIXED_DT, T } from '../../src/game/miner/config.js'
import { newState, stats, milestones, firstRunFuelMult } from '../../src/game/miner/state.js'
import { UPGRADES, upgradeCost } from '../../src/game/miner/config.js'

const seeds = Number(process.argv[2]) || 40
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length

const steerer = (run) => {
  const w = run.world, cx = Math.floor(run.x), cy = Math.floor(run.y + 0.5)
  let best = null, bd = 1e9
  for (let dy = 1; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    if (w.type(cx + dx, cy + dy) !== T.ORE) continue
    const d = Math.abs(dx) * 1.5 + dy
    if (d < bd) { bd = d; best = cx + dx + 0.5 }
  }
  return best == null ? null : { target: best }
}

for (const mode of ['idle', 'steer']) {
  const rows = []
  for (let i = 0; i < seeds; i++) {
    const s = newState()
    s.runs = 1
    const st = stats(s)
    st.fuelMax *= firstRunFuelMult(1)
    const run = new Run(new World(i === 0 ? 2 : i * 977 + 5, []), st, {})
    for (let n = 0; n < 60 * 180 && !run.ended; n++) run.step(FIXED_DT, mode === 'steer' ? steerer(run) : null)
    const bonus = milestones(s, Math.floor(run.maxDepth)).reduce((a, m) => a + m.bonus, 0)
    const total = Math.round(run.cargoValue + run.relicValue + run.bonusValue + bonus)
    // how many upgrades the cheapest-first shopper buys with it
    let money = total, bought = 0
    const L = Object.fromEntries(UPGRADES.map((u) => [u.id, 0]))
    for (;;) {
      const c = UPGRADES.map((u) => ({ u, cost: upgradeCost(u, L[u.id]) })).sort((a, b) => a.cost - b.cost)[0]
      if (c.cost > money) break
      money -= c.cost; L[c.u.id]++; bought++
    }
    rows.push({ total, ore: run.cargoValue, finds: run.relicValue, chest: run.bonusValue, bonus, depth: run.maxDepth, secs: run.time, bought, found: run.relics.length })
  }
  const k = (f) => avg(rows.map((r) => r[f])).toFixed(0)
  const sorted = rows.map((r) => r.total).sort((a, b) => a - b)
  console.log(`${mode.padEnd(5)} payout avg ${k('total')} (p10 ${sorted[Math.floor(seeds * 0.1)]}, p90 ${sorted[Math.floor(seeds * 0.9)]}) = ore ${k('ore')} + finds ${k('finds')} + chest ${k('chest')} + depth ${k('bonus')} | ${k('depth')} m, ${k('secs')} s, ${k('bought')} upgrades, relic in ${(100 * rows.filter((r) => r.found).length / seeds).toFixed(0)}%`)
}
