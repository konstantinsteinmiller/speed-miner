// Puts the picked variants into the game: public/audio/sfx/miner/<effect>.ogg (what src/game/miner/sfx.ts plays).
//   node scripts/sfx/miner/install.mjs [effect=A..E ...]     anything not named keeps its last pick (picks.json)
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LETTERS, SFX } from './recipes.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(resolve(HERE, '..', '..', '..'), 'public', 'audio', 'sfx', 'miner')
mkdirSync(OUT, { recursive: true })
const PICKS = join(HERE, 'picks.json')
const chosen = existsSync(PICKS) ? JSON.parse(readFileSync(PICKS, 'utf8')) : {}
const picks = { ...chosen, ...Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) }
for (const [name, letter] of Object.entries(picks)) if (!SFX[name] || !LETTERS.includes(letter)) throw new Error(`unknown pick ${name}=${letter}`)
let bytes = 0
for (const name of Object.keys(SFX)) {
  const from = join(HERE, 'report', 'audio', `${name}-${picks[name] ?? 'A'}.ogg`)
  if (!existsSync(from)) throw new Error(`not rendered: ${from} (run render.mjs)`)
  const to = join(OUT, `${name}.ogg`)
  copyFileSync(from, to)
  bytes += statSync(to).size
}
writeFileSync(PICKS, JSON.stringify(Object.fromEntries(Object.keys(SFX).map((name) => [name, picks[name] ?? 'A'])), null, 2) + '\n')
console.log(`installed ${Object.keys(SFX).length} effects (${Math.round(bytes / 1024)} kB)`)
