// One-shot: write the `miner` string namespace (ported from the raw Deep Driller game) into every locale file,
// replacing the donor `volt` namespace. Locales the raw game never had fall back to English until translated
// (list printed at the end). Safe to re-run: reads the old strings from old-tech-game-root.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '../..')
const oldDir = path.join(root, 'old-tech-game-root/game/src')
const tmp = path.join(root, 'scripts/i18n/out/_old')
fs.mkdirSync(tmp, { recursive: true })
for (const f of ['i18n', 'i18n2']) {
  let s = fs.readFileSync(path.join(oldDir, f + '.ts'), 'utf8')
  s = s.replace("document.documentElement.lang = lang;", '')
  fs.writeFileSync(path.join(tmp, f + '.mjs'), s.replace("'./i18n2.js'", "'./i18n2.mjs'"))
}
// the raw module exposes t(); we need the merged STR, so append an export
let mod = fs.readFileSync(path.join(tmp, 'i18n.mjs'), 'utf8') + '\nexport { STR };\n'
fs.writeFileSync(path.join(tmp, 'i18n.mjs'), mod)
const { STR } = await import(pathToFileURL(path.join(tmp, 'i18n.mjs')).href)

const NAME_FIX = (v) => typeof v === 'string' ? v.replace(/Deep Driller|Tiefenbohrer/g, 'Speed Miner') : v
const deep = (o) => Array.isArray(o) ? o.map(deep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)])) : NAME_FIX(o)

// strings the shell's own components need (Options modal)
const OPT = {
  en: { reduceMotion: 'Reduce motion', resetBody: 'This erases your drills, upgrades and collection and starts over.' },
  de: { reduceMotion: 'Weniger Bewegung', resetBody: 'Das löscht deine Bohrer, Upgrades und Sammlung und beginnt von vorn.' },
  fr: { reduceMotion: 'Réduire les animations', resetBody: 'Cela efface tes foreuses, améliorations et ta collection et recommence à zéro.' },
  es: { reduceMotion: 'Reducir movimiento', resetBody: 'Esto borra tus taladros, mejoras y colección y empieza de cero.' },
  pt: { reduceMotion: 'Reduzir movimento', resetBody: 'Isto apaga suas perfuratrizes, melhorias e coleção e recomeça do zero.' },
  it: { reduceMotion: 'Riduci movimento', resetBody: 'Cancella trivelle, potenziamenti e collezione e ricomincia da zero.' },
  nl: { reduceMotion: 'Minder beweging', resetBody: 'Dit wist je boren, upgrades en collectie en begint opnieuw.' },
  pl: { reduceMotion: 'Ogranicz ruch', resetBody: 'To usunie twoje wiertła, ulepszenia i kolekcję i zacznie od nowa.' },
  tr: { reduceMotion: 'Hareketi azalt', resetBody: 'Matkaplarını, yükseltmelerini ve koleksiyonunu siler ve baştan başlar.' },
  ru: { reduceMotion: 'Меньше движения', resetBody: 'Это удалит буры, улучшения и коллекцию и начнёт всё заново.' },
}

const q = (s) => JSON.stringify(s)
const ser = (v, ind = '') => {
  if (v && typeof v === 'object') {
    const ks = Object.keys(v)
    return '{\n' + ks.map((k) => `${ind}  '${k.replace(/'/g, "\'")}': ${ser(v[k], ind + '  ')}`).join(',\n') + `\n${ind}}`
  }
  return q(v)
}

const dir = path.join(root, 'src/i18n/locales')
const fallback = []
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
  const code = f.slice(0, -3)
  const { default: loc } = await import(pathToFileURL(path.join(dir, f)).href + '?t=' + Date.now())
  const src = code === 'pt-PT' ? 'pt' : code
  const has = !!STR[src]
  if (!has) fallback.push(code)
  const miner = deep({ ...STR.en, ...(has ? STR[src] : {}) })
  miner.options = OPT[has ? src : 'en']
  const out = {}
  out.miner = miner
  for (const [k, v] of Object.entries(loc)) if (k !== 'volt' && k !== 'miner') out[k] = v
  const head = fs.readFileSync(path.join(dir, f), 'utf8').split('export default')[0]
  fs.writeFileSync(path.join(dir, f), head + 'export default ' + ser(out) + '\n')
}
console.log('English fallback (needs translation):', fallback.join(' '))
