/**
 * One-button play (the itch.io build, for a "One Button" jam): Space is the only key. It starts a dive, and during the
 * dive every press turns the bore one step round this cycle. The mouse only presses buttons; touch plays as everywhere.
 */
export const BORE_CYCLE = [0, -1, 0, 1] // straight down, left, straight down, right

export const nextBore = (i) => ((i ?? 0) + 1) % BORE_CYCLE.length

/** A press during the winch ride only skips it after this long, so a last steering press does not swallow the ride. */
export const SKIP_AFTER_SECONDS = 0.6
