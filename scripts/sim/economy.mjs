// Headless economy simulator: a bot that digs the real world with the real Run, buys upgrades between dives, and reports
// the minute each bore head (magnet 220 m, laser 320 m) is earned, plus the pay/depth curve of every dive.
//
//   node --import ./scripts/sim/boot.mjs scripts/sim/economy.mjs [--seeds 20] [--policy cheap|drill] [--overhead 14]
//        [--skill 1] [--dodge 0.7] [--until 500] [--patch tweak.mjs] [--verbose]
//
// Targets for a Poki player: magnet within 3-4 min, laser within 6-8 min. `--patch` default-exports a function that gets the
// config module's exports (UPGRADES, EARLY_RAMP, FIRST_RUN_FUEL, ...) to try a tuning without editing the config.
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import * as CFG from '../../src/game/miner/config.js'
import { FIRST_RUN_FUEL } from '../../src/game/miner/state.js'
import { playSeed, quantile as q } from './bot.mjs'

const args = process.argv.slice(2)
const arg = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d)
const SEEDS = Number(arg('seeds', 20)), VERBOSE = args.includes('--verbose'), PATCH = arg('patch', '')
const opts = { policy: arg('policy', 'drill'), overhead: Number(arg('overhead', 14)), dodge: Number(arg('dodge', 0.7)), skill: Number(arg('skill', 1)), until: Number(arg('until', 0)) }
if (PATCH) await (await import(pathToFileURL(resolve(PATCH)).href)).default({ ...CFG, FIRST_RUN_FUEL })

const res = []
for (let i = 1; i <= SEEDS; i++) res.push(playSeed(i, opts))
const fmt = x => x == null ? '  n/a ' : (x / 60).toFixed(1).padStart(5) + 'm'
const med = a => q(a, 0.5)
if (VERBOSE) { console.log('seed 1 dives:'); for (const d of res[0].dives) console.log(JSON.stringify(d)) }
const mg = res.map(r => r.magnet), ls = res.map(r => r.laser)
if (opts.until) {
  console.log('record depth reached (median min): ' + [100, 150, 200, 250, 300, 350, 400, 450, 500].map(m => m + 'm ' + fmt(med(res.map(r => r['d' + m]))).trim()).join('  '))
  const d450 = res.map(r => r.d450), d500 = res.map(r => r.d500)
  console.log(`blaster 450 m: median ${fmt(med(d450))}   moon trip 500 m: p25 ${fmt(q(d500, .25))} median ${fmt(med(d500))} p75 ${fmt(q(d500, .75))}`)
  const dv = res.flatMap(r => r.dives.filter(d => d.depth >= 300)); console.log(`dives past 300 m: ${dv.length}, median dive ${med(dv.map(d => d.diveT))}s, median pay ${med(dv.map(d => d.total))}`)
}
console.log(`policy=${opts.policy} skill=${opts.skill} overhead=${opts.overhead}s seeds=${SEEDS}`)
console.log(`magnet: p25 ${fmt(q(mg, .25))}  median ${fmt(med(mg))}  p75 ${fmt(q(mg, .75))}  reached ${mg.filter(x => x != null).length}/${SEEDS}   (target 3-4 min)`)
console.log(`laser : p25 ${fmt(q(ls, .25))}  median ${fmt(med(ls))}  p75 ${fmt(q(ls, .75))}  reached ${ls.filter(x => x != null).length}/${SEEDS}   (target 6-8 min)`)
