// The CrazyGames banner in the workshop: the free dirt strip between the boost row (left) and the shop panel (right),
// below the grass line. The SDK's responsive banner fills its box with the largest ad size that fits, so the box is the
// room the layout really leaves, capped to the horizontal sizes (728x90, 468x60, 320x50): no square or skyscraper ad
// in a strip that reads as a banner row. No room for 320x50 → no banner (a phone, a narrow window, the gift offer
// widening the boost row).

export interface Box { x: number; y: number; w: number; h: number }

/** CSS px. `left`/`right`: the free gap's edges; `top`: the grass line; `bottom`: the shop panel's bottom edge. */
export interface Free { left: number; right: number; top: number; bottom: number; rowMid?: number }

export const BANNER_GAP = 10
export const BANNER_MIN_W = 320
export const BANNER_MIN_H = 50
export const BANNER_MAX_W = 728
export const BANNER_MAX_H = 90
/** The horizontal sizes the box can take, largest first (CrazyGames' responsive set, banner-shaped ones). */
export const BANNER_SIZES: ReadonlyArray<readonly [number, number]> = [[728, 90], [468, 60], [320, 50]]

/** The box, centred in the gap and on the boost row (when given), kept inside the dirt strip; null when 320x50 won't fit. */
export const shopBannerBox = (f: Free): Box | null => {
  const left = f.left + BANNER_GAP, right = f.right - BANNER_GAP
  const top = f.top + BANNER_GAP, bottom = f.bottom - BANNER_GAP
  const availW = right - left, availH = bottom - top
  if (!(availW >= BANNER_MIN_W && availH >= BANNER_MIN_H)) return null
  const w = Math.floor(Math.min(BANNER_MAX_W, availW)), h = Math.floor(Math.min(BANNER_MAX_H, availH))
  const x = Math.round(left + (availW - w) / 2)
  const mid = f.rowMid ?? (top + bottom) / 2
  const y = Math.round(Math.min(bottom - h, Math.max(top, mid - h / 2)))
  return { x, y, w, h }
}

/** The ad size CrazyGames would put in the box (for the dev preview and the tests). */
export const bannerFit = (b: Box | null): readonly [number, number] | null =>
  (b && BANNER_SIZES.find(([w, h]) => w <= b.w && h <= b.h)) || null

/** Two boxes are the same slot when no edge moved by more than a few px (camera settle, sub-pixel layout). */
export const sameBox = (a: Box | null, b: Box | null, tol = 4): boolean =>
  !!a && !!b && Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.w - b.w) <= tol && Math.abs(a.h - b.h) <= tol

export interface BannerScreen { mode: string; runs: number; tut: number }

/** The workshop, once the first lessons are over (no ad in the tutorial): the screen a player stays on. */
export const bannerScreen = (s: BannerScreen | null | undefined): boolean =>
  !!s && s.mode === 'shop' && s.runs >= 2 && (s.tut & 1) === 1

/** Anything over the strip hides the banner (never left showing under a window, an ad or a notice). */
export interface BannerCovers { modal: boolean; ad: boolean; notice: boolean; hidden: boolean }
export const bannerCovered = (c: BannerCovers): boolean => c.modal || c.ad || c.notice || c.hidden
