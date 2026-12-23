// ─── Which paintings are needed when ────────────────────────────────────────
//
// The game always opens on the surface, so the loader waits only for what that screen shows. Everything else follows
// in the background once the player can already play: first the special blocks and the zones the player can reach on
// this save, then one zone ahead of the drill, and the relic paintings when the collection is opened.

import { BIOMES, RELICS, ZONES, biomeFor, planetFor, zoneIndexAt } from './config.js'
import { artKeys } from './art.js'

// a world's own surface paintings: surface/<biome>-sky, -hills-far, -hills-near, -grass
const OWN_SURFACE = new RegExp(`^surface/(${BIOMES.map((b) => b.id).join('|')})-`)
const ownSurfaceFits = (k, s) => { const m = OWN_SURFACE.exec(k); return !m || m[1] === biomeFor(s.prestige || 0).id }

/** Surface screen, the player's rig and the first metres of soil: only what is on screen before the first dive. */
export const surfaceArt = (s) => artKeys().filter((k) =>
  k.startsWith('rig/') || k === `head/${s.machine || 'driller'}` || (k.startsWith('surface/') && k !== 'surface/boost' && k !== 'surface/turbo' && ownSurfaceFits(k, s))
  || k === 'ground/topsoil' || k === 'ore/coal' || k === 'ore/copper' || k === 'ui/runman')

/** The next moment: the drill turning and its sparks. Fetched first, right as the loader clears. */
// (the laser's beam and hit sprites wait for the 'soon' tier: that head is earned at about 6 minutes)
export const diveArt = (s) => artKeys().filter((k) => (k.startsWith('fx/') && (s.machine === 'laser' || !k.startsWith('fx/laser'))) || k.startsWith('crack/') || k === `headanim/${s.machine || 'driller'}`)

/** The look ahead at the Moon: its sky, ridges and ground edge. */
export const moonArt = () => artKeys().filter((k) => k.startsWith('surface/moon-'))

/** Ground, ores and finds of one zone on the player's planet. */
export const zoneArt = (zi, s) => {
  const z = ZONES[zi]
  if (!z) return []
  const planet = planetFor(s.prestige || 0)
  const end = ZONES[zi + 1]?.start ?? Infinity
  const ores = [...z.ores.map(([id]) => id), ...(planet.ores || []).filter(([i]) => i === zi).map(([, id]) => id)]
  const relics = RELICS.filter((r) => r.planet === planet.id && r.d[1] >= z.start && r.d[0] < end).map((r) => r.id)
  const wanted = new Set([`ground/${z.id}`, ...ores.map((o) => `ore/${o}`), ...relics.map((r) => `relic/${r}`)])
  return artKeys().filter((k) => wanted.has(k))
}

/** After the first frame: blocks, drill heads, and every zone down to one past the player's record. */
export const soonArt = (s) => {
  const deepest = zoneIndexAt(Math.max(0, s.best || 0)) + 1
  const keys = artKeys().filter((k) => k.startsWith('block/') || k.startsWith('head/') || k.startsWith('headanim/') || k.startsWith('fx/laser'))
  for (let zi = 0; zi <= deepest; zi++) keys.push(...zoneArt(zi, s))
  return keys
}

export const relicArt = () => artKeys().filter((k) => k.startsWith('relic/'))
