// Dead runs: dives of the first minutes that pay less than 40 % of the cheapest upgrade still open.
//   node --import ./scripts/sim/boot.mjs scripts/sim/dead.mjs [--seeds 30] [--skill 1] [--minutes 12]
import { playSeed } from './bot.mjs'
import { UPGRADES, upgradeCost } from '../../src/game/miner/config.js'

const args = process.argv.slice(2)
const arg = (k, d) => (args.includes(`--${k}`) ? Number(args[args.indexOf(`--${k}`) + 1]) : d)
const seeds = arg('seeds', 30), skill = arg('skill', 1), minutes = arg('minutes', 12)
let total = 0, dead = 0, worst = []
for (let i = 1; i <= seeds; i++) {
  const r = playSeed(i, { skill, until: 500 })
  let prevL = null
  for (const d of r.dives) {
    if (d.t > minutes * 60) break
    // the levels BEFORE this dive were bought after the previous one: price of the cheapest open basic upgrade then
    const L = prevL ?? [0, 0, 0, 0]
    const cheapest = Math.min(...['drill', 'engine', 'tank', 'cargo'].map((id, k) => upgradeCost(UPGRADES.find((u) => u.id === id), L[k] ?? 0)))
    total++
    if (d.total < 0.4 * cheapest) { dead++; worst.push(`seed ${i} dive ${d.n}: ${d.total} coins vs cheapest ${cheapest}`) }
    const m = d.L.split('/').map(Number)           // drill/engine/tank/cargo/rig order of state.levels
    prevL = [m[0], m[1], m[2], m[3]]
  }
}
console.log(`skill ${skill}: ${dead} of ${total} dives in the first ${minutes} min paid under 40 % of the cheapest open upgrade (${(dead / total * 100).toFixed(1)} %)`)
console.log(worst.slice(0, 6).join('\n'))
