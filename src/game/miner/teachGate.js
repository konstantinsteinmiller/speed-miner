// Lessons compete with the action: at most one every TEACH_GAP seconds of a dive. Times are the dive's own clock.
export const TEACH_GAP = 9.5;

export function createTeachGate() {
  let last = -TEACH_GAP;
  return {
    /** A new dive. `lessonOnScreen`: it opens with the controls card, which counts as the first lesson. */
    reset(lessonOnScreen = false) { last = lessonOnScreen ? 0 : -TEACH_GAP; },
    /** Seconds until the next lesson may be given (0 = now). */
    wait(now) { return Math.max(0, last + TEACH_GAP - now); },
    /** Take the slot, if it is free. */
    take(now) {
      if (now - last < TEACH_GAP) return false;
      last = now;
      return true;
    },
  };
}
