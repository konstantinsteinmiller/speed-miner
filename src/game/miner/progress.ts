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

export const saveMiner = (state: object): void => {
  const s = JSON.parse(JSON.stringify(toRaw(state))) as Record<string, unknown>
  setState(MINER_KEY, s)
  // portal-facing signals (GamePix level updates, leaderboards) read these, never the game
  maxStageReached.value = Math.max(1, Math.floor(Number(s.bestEver ?? 0) / 10) + 1)
  gamesPlayedTotal.value = Number(s.runs ?? 0)
}

export const resetMinerProgress = (): void => {
  removeState(MINER_KEY)
  flushPersist()
}
