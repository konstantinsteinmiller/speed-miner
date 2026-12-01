/**
 * One-button play (the itch.io build, for a "One Button" jam): Space is the only key. It starts a dive, and during the
 * dive every press turns the bore one step round this cycle. The mouse only presses buttons; touch plays as everywhere.
 */
export const BORE_CYCLE = [0, -1, 0, 1] // straight down, left, straight down, right

export const nextBore = (i) => ((i ?? 0) + 1) % BORE_CYCLE.length

/**
 * A turn lasts this long, then the bore is straight down again (the next press turns the other way): a tap is a short
 * swerve, not a mode. Without it a player tapping every second spent half the dive stuck sideways, and a one-button
 * dive paid less than not steering at all.
 */
export const SWERVE_SECONDS = 1.3

/** The cycle step after `held` seconds in step `i`: a sideways turn that has run its time hands back to the next 'down' step. */
export const settleBore = (i, held) => (BORE_CYCLE[i ?? 0] !== 0 && held >= SWERVE_SECONDS ? nextBore(i) : (i ?? 0))

/** A press during the winch ride only skips it after this long, so a last steering press does not swallow the ride. */
export const SKIP_AFTER_SECONDS = 0.6
