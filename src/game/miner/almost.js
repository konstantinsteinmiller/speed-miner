// ─── "So close!" ────────────────────────────────────────────────────────────
//
// On the first dive and every third one after it (1, 4, 7, …) a great treasure is laid just beyond what the fuel will
// carry the drill to: it scrolls into view, the tank runs dry a little short of it, and the player wants one more try.
// Where rewarded ads exist, one can be watched for a quarter tank, which is enough to get there.

export const REFILL = 0.25
export const isTeaseRun = (runs) => runs >= 1 && (runs - 1) % 3 === 0

/**
 * How far below the drill (tiles) to lay the treasure now, or null while it is too early.
 * `fuel` / `fuelMax` in seconds, `rate` the descent speed (tiles/s), `visible` how many tiles show below the drill.
 * The spot is always below the bottom edge, so the treasure scrolls into view and never appears on screen.
 */
export function teaseDistance({ fuel, fuelMax, rate, visible }) {
  if (!(fuel > 0.6 && rate > 0.3)) return null
  const reach = fuel * rate
  const want = reach * 1.25 + 2 // a quarter further than the fuel goes
  if (want > visible + 2.5) return null // still too far to be seen soon
  const d = Math.max(want, visible + 1)
  // the refill must be able to carry it there, with room to spare
  return d - reach <= REFILL * fuelMax * rate * 0.8 ? d : null
}

/** What the treasure pays: more than a good run, so it is worth coming back for. */
export const jackpotValue = (bestIncome, valueMult) => Math.round(Math.max((bestIncome || 0) * 1.5, 120 * valueMult))
