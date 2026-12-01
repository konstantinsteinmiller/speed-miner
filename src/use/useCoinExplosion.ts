/**
 * Coin explosion (ported from Merge Idle War): coins burst outward from where the reward was claimed, then fly into the
 * money pill in the HUD (`[data-coin-target]`), which pops as they land.
 */
import { prefs } from '@/use/usePrefs'
import { uiSound } from '@/use/uiSound'
import { prependBaseUrl } from '@/utils/function'
import { quality } from '@/game/miner/quality.js'

export interface CoinExplosionOptions {
  /** Where the coins burst from. Take the rect BEFORE awaiting anything: the claiming window may be gone afterwards. */
  from?: DOMRect | null
  count?: number
  burstRadius?: number
}

const SIZE = 28
const BURST_MS = 600
const FLY_MS = 500
const STAGGER_MS = 300

/** The rect of the element an event came from (call synchronously in the click handler). */
export const rectOf = (e: Event | undefined): DOMRect | null =>
  (e?.currentTarget as HTMLElement | null)?.getBoundingClientRect?.() ?? null

export function spawnCoinExplosion(opts: CoinExplosionOptions = {}): void {
  const target = document.querySelector<HTMLElement>('[data-coin-target]')
  if (!target) return
  uiSound('ui-reward')
  if (prefs.reduceMotion || quality.noFx) return // (weak or medium phone: the sound stays, the 20 flying DOM coins do not)
  const { from, count = 20, burstRadius = 130 } = opts
  const cx = (from ? from.left + from.width / 2 : window.innerWidth / 2) - SIZE / 2
  const cy = (from ? from.top + from.height / 2 : window.innerHeight / 2) - SIZE / 2
  const src = prependBaseUrl('images/icons/coin_128x128.webp')

  const coins = Array.from({ length: count }, () => {
    const el = document.createElement('img')
    el.src = src
    el.alt = ''
    el.draggable = false
    el.className = 'coin-burst'
    // above every window (FModal is z 110), never clickable
    el.style.cssText = `position:fixed;left:0;top:0;width:${SIZE}px;height:${SIZE}px;pointer-events:none;z-index:170;will-change:transform,opacity;transform:translate(${cx}px,${cy}px)`
    document.body.appendChild(el)
    const angle = Math.random() * Math.PI * 2
    const dist = 40 + Math.random() * (burstRadius - 40)
    return { el, dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, delay: Math.random() * STAGGER_MS, done: false }
  })

  const start = performance.now()
  let end: { x: number; y: number } | null = null
  const frame = (now: number): void => {
    const elapsed = now - start
    if (elapsed < BURST_MS) {
      const p = 1 - Math.pow(1 - elapsed / BURST_MS, 2)
      for (const c of coins) c.el.style.transform = `translate(${cx + c.dx * p}px,${cy + c.dy * p}px)`
      requestAnimationFrame(frame)
      return
    }
    if (!end) {
      const r = target.getBoundingClientRect()
      end = { x: r.left + Math.min(r.width / 2, 24) - SIZE / 2, y: r.top + r.height / 2 - SIZE / 2 }
    }
    let running = false
    for (const c of coins) {
      if (c.done) continue
      const local = elapsed - BURST_MS - c.delay
      if (local < 0) { running = true; continue }
      const t = Math.min(1, local / FLY_MS)
      const ease = t * t
      const sx = cx + c.dx, sy = cy + c.dy
      c.el.style.transform = `translate(${sx + (end.x - sx) * ease}px,${sy + (end.y - sy) * ease}px) scale(${1 - 0.35 * ease})`
      c.el.style.opacity = String(1 - ease * ease * 0.8)
      if (t < 1) running = true
      else {
        c.done = true
        c.el.remove()
        target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 160 })
      }
    }
    if (running) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
