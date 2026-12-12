// Allowlist for `tests/i18nParity.test.ts` — values that may legitimately stay
// as in English (identical to the source, or Latin letters in a non-Latin
// locale), and so are not "untranslated".
//
// Add an entry only when the English form really IS what a native speaker
// writes in that language (a loanword, cognate, gaming abbreviation, a proper
// noun) — never to silence the test for a string not translated yet.

/** Brand and universal tokens: may stay as in English in EVERY locale. */
export const BRAND_KEYS: readonly string[] = [
  'gameName', // the product name, never translated
  'app.title', // "Speed Miner" — the product name, never translated
  'miner.title', // "Speed Miner" — the product name
  'ok' // "OK" — universal
]

/** Proper nouns that a language may write exactly as English does (none yet). Exempt from the identical-to-English and script checks. */
export const PROPER_NOUN_KEY = /^$a/

/**
 * Per locale: keys whose value is the same word in the language as in English.
 * Reviewed per language when the strings landed (scripts/i18n/update-allowlist.mjs adds the `miner.*` loanwords and planet names):
 *   Boss     — the gamers' word in these languages
 *   Info, Menu, Pause, Home — the words these languages' UIs use
 *   hold     — Danish / Norwegian for "hold"
 *   RESPAWN  — the gaming loanword in German and Dutch
 *   Conductor (es, ca, ro) and Cascade (fr, nl) — the same word in that language
 */
export const KEEP_ENGLISH: Readonly<Record<string, readonly string[]>> = {
  az: ['miner.dwarfShout1', 'miner.unit.engine', 'miner.names.opal', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.pyra', 'leaderboard.flair'],
  ca: ['ui.info', 'options.general', 'miner.combo', 'miner.total', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.skin.lava', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.biome.desert', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.tabGlobal'],
  cs: ['ui.info', 'ui.menu', 'miner.max', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra'],
  da: ['miner.tabDrill', 'miner.dwarfShout1', 'ui.info', 'ui.menu', 'ui.pause', 'miner.gas', 'miner.zone', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.names.opal', 'miner.skin.frost', 'miner.skin.violet', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair'],
  de: ['miner.adUpgrade', 'miner.tabDrill', 'ui.info', 'ui.pause', 'options.audio', 'miner.combo', 'miner.upgrades', 'miner.max', 'miner.zone', 'miner.unit.engine', 'miner.names.gold', 'miner.names.amethyst', 'miner.names.jade', 'miner.names.opal', 'miner.tabUpgrades', 'miner.skin.frost', 'miner.skin.lava', 'miner.skin.gold', 'miner.skin.neon', 'miner.skin.carbon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair', 'leaderboard.tabGlobal'],
  eo: ['miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.set.pyra', 'miner.planet.pyra'],
  es: ['ui.info', 'options.general', 'options.audio', 'miner.combo', 'miner.total', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.skin.lava', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.tabGlobal'],
  fi: ['miner.max', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra'],
  fr: ['miner.tabDrill', 'ui.menu', 'ui.pause', 'options.title', 'options.audio', 'miner.combo', 'miner.total', 'miner.max', 'miner.collection', 'miner.zone', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.ammonite', 'miner.names.trilobite', 'miner.names.jade', 'miner.names.frostite', 'miner.skin.violet', 'miner.skin.chrome', 'miner.set.cosmos', 'miner.set.mars', 'miner.set.pyra', 'miner.biome.glacier', 'miner.planet.mars', 'miner.planet.pyra'],
  gl: ['ui.info', 'miner.combo', 'miner.total', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.trilobite', 'miner.skin.lava', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.tabGlobal'],
  hr: ['ui.info', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.opal', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair'],
  hu: ['miner.max', 'miner.unit.engine', 'miner.skin.neon', 'miner.set.mars', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.pyra'],
  id: ['ui.info', 'ui.menu', 'options.audio', 'miner.total', 'miner.level', 'miner.unit.engine', 'miner.names.opal', 'miner.names.platinum', 'miner.skin.mint', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair', 'leaderboard.tabGlobal'],
  it: ['miner.tabDrill', 'ui.home', 'ui.info', 'ui.menu', 'options.audio', 'miner.combo', 'miner.max', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.ammonite', 'miner.names.trilobite', 'miner.names.meteor', 'miner.names.frostite', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra'],
  ja: ['adsBlocked.gotIt', 'miner.max', 'miner.level'],
  ko: ['miner.level'],
  lt: ['miner.unit.engine', 'miner.skin.lava', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra'],
  lv: ['ui.info', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.skin.lava', 'miner.set.pyra', 'miner.planet.pyra'],
  nb: ['miner.dwarfShout1', 'ui.info', 'ui.pause', 'miner.full', 'miner.gas', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.names.opal', 'miner.skin.frost', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair'],
  nl: ['miner.adUpgrade', 'miner.tabDrill', 'ui.info', 'ui.menu', 'options.audio', 'miner.combo', 'miner.upgrades', 'miner.max', 'miner.later', 'miner.zone', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.tabUpgrades', 'miner.skin.mint', 'miner.skin.violet', 'miner.skin.lava', 'miner.skin.neon', 'miner.skin.carbon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra'],
  pl: ['ui.info', 'ui.menu', 'miner.combo', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.opal', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra'],
  pt: ['ui.info', 'ui.menu', 'miner.combo', 'miner.total', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.tabGlobal'],
  'pt-PT': ['ui.info', 'ui.menu', 'miner.combo', 'miner.total', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.jade', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra'],
  ro: ['miner.adUpgrade', 'ui.info', 'miner.combo', 'miner.total', 'miner.max', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.opal', 'miner.skin.violet', 'miner.skin.neon', 'miner.skin.carbon', 'miner.set.cosmos', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.tabGlobal'],
  sv: ['miner.tabDrill', 'miner.dwarfShout1', 'ui.info', 'miner.full', 'miner.gas', 'miner.max', 'miner.perMin', 'miner.unit.engine', 'miner.unit.rig', 'miner.names.silver', 'miner.names.jade', 'miner.names.opal', 'miner.skin.mint', 'miner.skin.frost', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra', 'leaderboard.flair'],
  tr: ['miner.unit.engine', 'miner.names.opal', 'miner.skin.neon', 'miner.set.mars', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.europa', 'miner.planet.pyra'],
  uz: ['miner.dwarfShout1', 'options.audio', 'miner.unit.engine', 'miner.names.opal', 'miner.skin.lava', 'miner.skin.neon', 'miner.set.mars', 'miner.set.pyra', 'miner.planet.mars', 'miner.planet.pyra'],
  vi: ['ui.menu', 'miner.combo', 'miner.unit.engine', 'miner.names.ammonite', 'miner.names.sapphire', 'miner.names.opal', 'miner.names.frostite', 'miner.skin.neon', 'miner.skin.carbon', 'miner.skin.chrome', 'miner.set.europa', 'miner.set.pyra', 'miner.planet.europa', 'miner.planet.pyra']
}
