// ─── Drop-out events (roadmap #6) ───────────────────────────────────────────
//
// What is reported and where it is read is listed in TELEMETRY.md. Every event is three short labels
// (category, what, action) as Poki's measure() takes them: no "/" or "^", numbers only as coarse buckets, and the
// labels stay the same from version to version or the reports break apart.
//
// The same facts that later features will personalise on are also counted in the save (`state.stats`).

/** Minutes of this session at which a "still here" mark is reported. */
export const PLAY_MARKS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 45, 60]

/** Record depths worth a mark (the bore-head unlock depths are among them). */
export const DEPTH_MARKS = [50, 100, 150, 220, 320, 400, 450, 500]

export const markLabel = (min) => (min < 1 ? `${Math.round(min * 60)}s` : `${min}m`)

export const runLabel = (n) => (n <= 10 ? String(n) : n <= 15 ? '11-15' : n <= 20 ? '16-20' : n <= 30 ? '21-30' : '31+')

/** The last mark a session has passed, as a label. */
export const playBucket = (sec) => {
  let label = '0s'
  for (const m of PLAY_MARKS) if (sec >= m * 60) label = markLabel(m)
  return label
}

export const newStats = () => ({ sessions: 0, playSec: 0, speedOn: 0, speedBuys: 0, gifts: 0, dashes: 0 })

export const sanitizeStats = (s) => {
  const out = newStats()
  for (const k of Object.keys(out)) if (Number.isFinite(s?.[k]) && s[k] > 0) out[k] = Math.floor(s[k])
  return out
}

/**
 * The session's recorder. `send(category, what, action)` is the way out (may do nothing), `stats()` the saved counters.
 */
export const createTelemetry = (send, stats) => {
  let sec = 0, carry = 0, next = 0
  const once = new Set()
  const emit = (category, what, action = 'reached') => {
    try { send(String(category), String(what), String(action)) } catch { /* measurement never breaks the game */ }
  }
  return {
    emit,
    /** Reported at most once per session. */
    once(category, what, action = 'reached') {
      const key = `${category}|${what}|${action}`
      if (once.has(key)) return
      once.add(key)
      emit(category, what, action)
    },
    count(key) { const s = stats(); if (s) s[key] = (s[key] || 0) + 1 },
    session(returning) {
      this.count('sessions')
      emit('session', returning ? 'returning' : 'new')
    },
    /** Active play time: call every frame the game is really running (not paused, not hidden). */
    tick(dt) {
      sec += dt
      carry += dt
      if (carry >= 5) {
        const s = stats()
        if (s) s.playSec += Math.floor(carry)
        carry %= 1
      }
      while (next < PLAY_MARKS.length && sec >= PLAY_MARKS[next] * 60) emit('playtime', markLabel(PLAY_MARKS[next++]))
    },
    /** The page went to the background: which screen they left from, and how far into the session. */
    away(screen) { emit('away', screen, playBucket(sec)) },
    get seconds() { return sec }
  }
}
