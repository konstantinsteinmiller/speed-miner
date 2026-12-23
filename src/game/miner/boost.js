// ─── Speed boosts ───────────────────────────────────────────────────────────
//
// GIFT: once a calendar day, free, +60 % for ONE run (until the tank is empty). Claimed on the surface it waits for
// the next run; claimed during a run it applies at once.
// FAST: 1.5× for 2 minutes of drilling, bought with a rewarded video where one is available, otherwise with coins
// (a sixth of the player's RECORD run pay, so it only pays off for a player who keeps progressing). While time is left it can be switched off and on; the clock only runs
// while it is on and the player is drilling.
// The two stack: they multiply (1.6 × 1.5 = 2.4×), and the last dash multiplies on top of both.

import { dayKey } from './state.js'

export const GIFT_FACTOR = 1.6
export const FAST_FACTOR = 1.5
export const FAST_SECONDS = 120
export const FAST_MIN_PRICE = 13

export const newBoost = () => ({ giftDay: null, giftArmed: false, fastLeft: 0, fastOn: false })

/** The record from a save, repaired. */
export const sanitizeBoost = (b) => ({
  giftDay: typeof b?.giftDay === 'string' ? b.giftDay : null,
  giftArmed: !!b?.giftArmed,
  fastLeft: Number.isFinite(b?.fastLeft) ? Math.max(0, Math.min(FAST_SECONDS * 3, b.fastLeft)) : 0,
  fastOn: !!b?.fastOn && b?.fastLeft > 0
})

export const giftAvailable = (s, today = dayKey()) => s.boost.giftDay !== today

export const fastPrice = (s) => Math.max(FAST_MIN_PRICE, Math.round((s.bestIncome || 0) / 6))

export const speedFactor = (s, giftRun) => (giftRun ? GIFT_FACTOR : 1) * (s.boost.fastOn && s.boost.fastLeft > 0 ? FAST_FACTOR : 1)

export const startFast = (s) => { s.boost.fastLeft = FAST_SECONDS; s.boost.fastOn = true }

/** Pays for the fast boost with coins; false when the player cannot afford it. */
export const buyFast = (s) => {
  const price = fastPrice(s)
  if (s.money < price) return false
  s.money -= price
  startFast(s)
  return true
}

/** Counts the fast boost down while drilling; true on the step it runs out. */
export const tickFast = (s, dt) => {
  if (!s.boost.fastOn || s.boost.fastLeft <= 0) return false
  s.boost.fastLeft = Math.max(0, s.boost.fastLeft - dt)
  if (s.boost.fastLeft > 0) return false
  s.boost.fastOn = false
  return true
}

// LAST DASH: offered once a run when the tank is nearly empty. Fifteen seconds of a drill that is steered as usual but
// moves 75 % faster and bites twice as hard (on top of any other boost), on frozen fuel. The very first one is free;
// after that it costs a quarter of the record run pay (or a rewarded video).
export const RUSH_SECONDS = 15
export const RUSH_SPEED = 1.75
export const RUSH_POWER = 2
export const RUSH_BELOW = 0.25

export const rushPrice = (s) => Math.max(FAST_MIN_PRICE, Math.round((s.bestIncome || 0) / 4))
export const rushFree = (s) => !s.freeRushUsed || (s.rushTokens || 0) > 0

/** Spends the free dash: the one everybody starts with first, then the earned ones. */
export const useFreeRush = (s) => { if (!s.freeRushUsed) s.freeRushUsed = true; else s.rushTokens-- }

export const buyRush = (s) => {
  const price = rushPrice(s)
  if (s.money < price) return false
  s.money -= price
  return true
}
