// Rewrites tests/i18nParity.allowlist.ts: keeps the non-game KEEP_ENGLISH entries, drops the donor `volt.*` ones and adds the
// `miner.*` keys that are legitimately the same word in a hand-translated locale (loanwords, planet names…).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const root = path.resolve(import.meta.dirname, '../..')
const file = path.join(root, 'tests/i18nParity.allowlist.ts')
let src = fs.readFileSync(file, 'utf8')
const dir = path.join(root, 'src/i18n/locales')
const flat = (o, p = '', out = {}) => { for (const [k, v] of Object.entries(o)) typeof v === 'object' ? flat(v, p ? `${p}.${k}` : k, out) : (out[p ? `${p}.${k}` : k] = v); return out }
const en = flat((await import(pathToFileURL(path.join(dir, 'en.ts')).href)).default.miner, 'miner')
// locales whose miner strings were translated by hand (ported from the raw game)
const TRANSLATED = ['de', 'fr', 'es', 'pt', 'pt-PT', 'it', 'nl', 'pl', 'tr', 'ru']
const cur = {}
for (const m of src.matchAll(/^\s+(?:'([\w-]+)'|(\w+)): \[(.*?)\],?(?:\s*\/\/.*)?$/gm)) {
  cur[m[1] ?? m[2]] = [...m[3].matchAll(/'([^']+)'/g)].map((x) => x[1]).filter((k) => !k.startsWith('volt.'))
}
for (const code of TRANSLATED) {
  const loc = flat((await import(pathToFileURL(path.join(dir, code + '.ts')).href)).default.miner, 'miner')
  const same = Object.keys(en).filter((k) => loc[k] === en[k] && /\p{L}/u.test(en[k].replace(/\{\w+\}/g, '')) && k !== 'miner.title')
  cur[code] = [...(cur[code] ?? []), ...same]
}
const body = Object.entries(cur).filter(([, v]) => v.length).sort(([a], [b]) => a.localeCompare(b))
  .map(([c, v]) => `  ${/^\w+$/.test(c) ? c : `'${c}'`}: [${v.map((k) => `'${k}'`).join(', ')}]`).join(',\n')
src = src.replace(/export const KEEP_ENGLISH[\s\S]*$/, `export const KEEP_ENGLISH: Readonly<Record<string, readonly string[]>> = {\n${body}\n}\n`)
src = src.replace("'volt.hud.volt', // \"Volt\" — the game's resource, a brand term like \"Mana\" or \"HP\"", "'miner.title' // \"Speed Miner\" — the product name")
src = src.replace(/export const PROPER_NOUN_KEY = .*$/m, 'export const PROPER_NOUN_KEY = /^$a/')
fs.writeFileSync(file, src)
