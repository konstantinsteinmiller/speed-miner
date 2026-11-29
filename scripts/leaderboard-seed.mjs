/**
 * ─── The seeded board, for the builds that can never gain a player ──────────
 *
 * Poki forbids every external runtime request, Yandex rejects third-party storage URLs at moderation, and the
 * Playgama archive is also the YouTube Playables submission, which allows no external server calls. Those builds ship
 * `VITE_LEADERBOARD_URL` empty: they can neither read the live board nor write to it, so their baked copy is the
 * whole board for the life of the build.
 *
 * It is therefore MODELLED, as a small board of 56 players, and says so in the file (`source`). NO NAMES and no
 * rows: these builds show a rank and a population, never a list, so nobody invented is shown as a real player. No
 * randomness and fixed timestamps, so a re-run is byte-identical.
 *
 *     pnpm leaderboard:seed
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SEED_FILE = resolve(fileURLToPath(new URL('../data/leaderboard-seed.json', import.meta.url)))

/** How many players the board claims, and the depths of its first and last place, in metres. */
export const TOTAL = 56
export const DEEPEST = 450
export const SHALLOWEST = 67

/** The standard normal's quantile function (Acklam's rational approximation, central and tail branches). */
const probit = (p) => {
  if (p > 0.5) return -probit(1 - p)
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((-7.784894002430293e-3 * q - 3.223964580411365e-1) * q - 2.400758277161838) * q - 2.549732539343734) * q + 4.374664141464968) * q + 2.938163982698783) /
      ((((7.784695709041462e-3 * q + 3.224671290700398e-1) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1)
  }
  const q = p - 0.5, r = q * q
  return (((((-3.969683028665376e1 * r + 2.209460984245205e2) * r - 2.759285104469687e2) * r + 1.38357751867269e2) * r - 3.066479806614716e1) * r + 2.506628277459239) * q /
    (((((-5.447609879822406e1 * r + 1.615858368580409e2) * r - 1.556989798598866e2) * r + 6.680131188771972e1) * r - 1.328068155288572e1) * r + 1)
}

/**
 * Log-normal, as best depths fall out: most players bunched in the middle, a thinning tail of deep ones. Each player
 * sits at their own quantile, stretched so that the first and the last land exactly on DEEPEST and SHALLOWEST.
 */
export const depths = () => {
  const edge = probit(1 - 0.5 / TOTAL)
  const mid = (Math.log(DEEPEST) + Math.log(SHALLOWEST)) / 2
  const spread = (Math.log(DEEPEST) - Math.log(SHALLOWEST)) / 2
  return Array.from({ length: TOTAL }, (_, i) => Math.round(Math.exp(mid + spread * probit(1 - (i + 0.5) / TOTAL) / edge)))
}

export const buildSeed = () => {
  const count = new Map()
  for (const m of depths()) count.set(m, (count.get(m) ?? 0) + 1)
  const dist = [...count].sort((a, b) => b[0] - a[0])
  const stated = Date.UTC(2026, 10, 29)
  return { source: 'seeded:log-normal', fetchedAt: stated, updatedAt: stated, total: TOTAL, entries: [], dist }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const seed = buildSeed()
  mkdirSync(dirname(SEED_FILE), { recursive: true })
  writeFileSync(SEED_FILE, JSON.stringify(seed) + '\n')
  console.log(`[leaderboard] seed written: ${seed.total} players, ${seed.dist.length} depth buckets, deepest ${seed.dist[0][0]} m`)
}
