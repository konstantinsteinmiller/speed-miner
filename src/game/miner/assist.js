// ─── A helping can ──────────────────────────────────────────────────────────
//
// On a player's first three dives, when the tank runs low, a fuel can is laid on the course the drill is on (or a step
// beside it), where it can still be steered to. At most two a dive. It is always laid BELOW the bottom edge of the
// screen, so it scrolls into view like everything else down there; nothing ever appears in front of the player.

export const ASSIST_RUNS = 3
export const ASSIST_BELOW = 0.3
/** With a tall view the can has to be laid earlier, but never while the tank is fuller than this. */
export const ASSIST_EARLIEST = 0.6
export const ASSIST_CANS = 2

/**
 * `reach` tiles of descent are left in the tank; `edge` tiles show between the drill and the bottom edge. Due once the
 * tank is low, or early enough that a can below the edge can still be reached with room to spare.
 */
export const assistDue = ({ runs, fuel, fuelMax, laid, reach, edge }) => {
  if (runs > ASSIST_RUNS || laid >= ASSIST_CANS || fuel >= fuelMax * ASSIST_EARLIEST) return false
  return fuel < fuelMax * ASSIST_BELOW || reach < (edge + 2) * 1.5
}

/**
 * The tile for the can: the first rows below the edge, beside the present column by where the drill is drifting (at
 * most two tiles). Null when the tank would not carry the drill there.
 */
export const assistSpot = ({ x, y, vx, reach, edge, side = 0 }) => {
  const row = Math.ceil(y + edge + 1)
  if (row - y > reach) return null
  const drift = Math.max(-2, Math.min(2, Math.round(vx * 0.35)))
  return { x: Math.floor(x) + (drift || side), y: row }
}
