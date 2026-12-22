// ─── Speed Miner progress inside the one save blob ───────────────────────────
//
// The whole game record (money, upgrades, collection, prestige, daily streak…) is ONE key of the shell's single
// `speed_miner_state` blob — the record SaveManager mirrors to every portal's cloud save. The engine never touches
// localStorage itself.

import { toRaw } from 'vue'
import { flushPersist, getState, removeState, setState } from '@/use/useGameState'
import { gamesPlayedTotal, maxStageReached } from '@/use/useProgressSignals'

export const MINER_KEY = 'miner'

export const loadMiner = (): Record<string, unknown> | null => {
  const v = getState<unknown>(MINER_KEY, null)
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

/**
 * The record without the clocks that run on their own: what "the progress changed" means. `lastSeen` (stamped by every
 * save), `introT` (seconds toward the town discovery, ticking on the surface too) and `stats.playSec` (the drop-out
 * telemetry's play time) move every second while the player only looks at the workshop. They still travel with the
 * next real change; a reload may lose a few seconds of them, never any progress.
 */
const progressOf = (rec: Record<string, unknown> | null): string => {
  if (!rec) return ''
  const { lastSeen: _seen, introT: _intro, stats, ...rest } = rec
  const st = stats && typeof stats === 'object' ? { ...(stats as Record<string, unknown>), playSec: 0 } : stats
  return JSON.stringify({ ...rest, stats: st })
}

/**
 * Store the record — only when the progress in it actually changed. The engine saves on a 15 s autosave and stamps
 * `lastSeen` each time; a write of nothing but a newer stamp would still reach the portal's cloud (CrazyGames:
 * "call setData only when the player's progress actually changes"). `lastSeen` drives offline earnings, which only grow
 * while rigs run, and running rigs change the coins, so an idle player's record is still written.
 */
export const saveMiner = (state: object): void => {
  const s = JSON.parse(JSON.stringify(toRaw(state))) as Record<string, unknown>
  if (progressOf(s) === progressOf(loadMiner())) return
  setState(MINER_KEY, s)
  // portal-facing signals (GamePix level updates, leaderboards) read these, never the game
  maxStageReached.value = Math.max(1, Math.floor(Number(s.bestEver ?? 0) / 10) + 1)
  gamesPlayedTotal.value = Number(s.runs ?? 0)
}

export const resetMinerProgress = (): void => {
  removeState(MINER_KEY)
  flushPersist()
}
