/**
 * One lane for everything the game says over the scene (toasts, hints, zone names, relic finds): one at a time, the
 * rest wait their turn, so two can never lie over each other. Pure queue: the caller says how to show and hide.
 */
export type LaneKind = 'relic' | 'toast' | 'zone' | 'hint'

export interface LaneMessage {
  kind: LaneKind
  /** Two messages with the same kind and id are the same news. */
  id: string
  seconds: number
  show(): void
  hide(): void
}

/** Higher goes first when the queue overflows. */
const WEIGHT: Record<LaneKind, number> = { relic: 3, toast: 2, zone: 1, hint: 0 }
const MAX_WAITING = 3
/** News older than this is no longer news; a teaching hint may wait longer. */
const STALE_MS: Record<LaneKind, number> = { relic: 9000, toast: 6000, zone: 6000, hint: 12000 }

export const createLane = (now: () => number = () => Date.now()) => {
  let current: LaneMessage | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let waiting: { m: LaneMessage; since: number }[] = []

  const start = (m: LaneMessage): void => {
    current = m
    m.show()
    timer = setTimeout(next, m.seconds * 1000)
  }
  const next = (): void => {
    clearTimeout(timer)
    current?.hide()
    current = null
    while (waiting.length) {
      const { m, since } = waiting.shift()!
      if (now() - since <= STALE_MS[m.kind]) return start(m)
    }
  }
  const same = (a: LaneMessage, b: LaneMessage): boolean => a.kind === b.kind && a.id === b.id

  return {
    push(m: LaneMessage): void {
      if (!current) return start(m)
      if (same(current, m) || waiting.some((w) => same(w.m, m))) return
      waiting.push({ m, since: now() })
      while (waiting.length > MAX_WAITING) {
        let drop = 0
        for (let i = 1; i < waiting.length; i++) if (WEIGHT[waiting[i]!.m.kind] < WEIGHT[waiting[drop]!.m.kind]) drop = i
        waiting.splice(drop, 1)
      }
    },
    /** Take one kind off the lane, shown or waiting (its moment has passed). */
    drop(kind: LaneKind, shownToo = true): void {
      waiting = waiting.filter((w) => w.m.kind !== kind)
      if (shownToo && current?.kind === kind) next()
    },
    clear(): void {
      clearTimeout(timer)
      current?.hide()
      current = null
      waiting = []
    }
  }
}
