// Switches the painted UI skin on (assets/css/art-ui.sass) once its pieces are known to ship. The pieces go to CSS as
// ABSOLUTE urls: a relative url() passed through a custom property resolves against the stylesheet's folder, which
// breaks every `--base=./` portal build.

import { artUrl, hasArt } from './art.js'

const PIECES = ['panel', 'card', 'ribbon', 'btn-gold', 'btn-green', 'btn-blue', 'pill', 'track', 'close']
/** HUD / shop glyphs that have a painting of their own. */
const ICONS = ['drill', 'engine', 'tank', 'cargo', 'rig', 'shard', 'gift', 'book']

const abs = (url: string): string => `url("${new URL(url, window.location.href).href}")`

export const applyArtUi = (): void => {
  if (!PIECES.every((p) => hasArt(`ui/${p}`))) return
  const root = document.documentElement
  for (const p of PIECES) root.style.setProperty(`--art-${p}`, abs(artUrl(`ui/${p}`)!))
  // pieces that only some screens use: their absence never switches the skin off
  for (const o of ['btn-red', 'bar-gold', 'bar-blue', 'bar-gold-mid', 'bar-blue-mid', 'bar-long']) if (hasArt(`ui/${o}`)) root.style.setProperty(`--art-${o}`, abs(artUrl(`ui/${o}`)!))
  for (const i of ICONS) if (hasArt(`icon/${i}`)) root.style.setProperty(`--art-icon-${i}`, abs(artUrl(`icon/${i}`)!))
  root.classList.add('miner-art')
}
