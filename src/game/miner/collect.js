// ─── Pickups: fly out of the rock, stack beside the miner ───────────────────
//
// Every kind of find has ONE badge, parked left, right, up-left or up-right of the rig (never on it), and the same kind
// adds up in it ("+35" and ×5) instead of printing another line. The thing itself pops out of its tile, arcs over and
// slams into its badge, which bounces.

import { drawLabel } from './labels.js'

const SLOTS = [[-2.45, -0.15], [2.45, -0.15], [-1.95, -1.65], [1.95, -1.65]]
const HOLD = 1.5      // seconds a badge stays after its last pickup
const FLIGHT = 0.34

export class Pickups {
  constructor() {
    this.stacks = []
    this.flyers = []
    this.anchor = { x: 0, y: 0 }
  }

  clear() { this.stacks.length = 0; this.flyers.length = 0 }

  /** o: { key, icon, color, value (summed), text (shown instead of a sum), from: {x, y}, big } */
  add(o) {
    let s = this.stacks.find((k) => k.key === o.key)
    if (!s) {
      const used = new Set(this.stacks.map((k) => k.slot))
      // the side the find came from first, then its upper neighbour, then whatever is free
      const side = o.from.x < this.anchor.x ? 0 : 1
      let slot = [side, side + 2, 1 - side, 3 - side].find((i) => !used.has(i))
      if (slot === undefined) {
        const oldest = this.stacks.reduce((a, b) => (b.idle > a.idle ? b : a))
        slot = oldest.slot
        this.stacks.splice(this.stacks.indexOf(oldest), 1)
      }
      s = { key: o.key, slot, sum: 0, count: 0, shownCount: 0, idle: 0, age: 0, label: null, pop: 0 }
      this.stacks.push(s)
    }
    s.icon = o.icon; s.color = o.color; s.text = o.text ?? null; s.big = !!o.big
    s.sum += o.value || 0
    s.count++
    s.idle = -FLIGHT
    if (this.flyers.length < 14 && o.icon) {
      this.flyers.push({ s, icon: o.icon, x: o.from.x, y: o.from.y, t: 0, spin: (Math.random() - 0.5) * 7, lift: 0.9 + Math.random() * 0.8 })
    } else { s.shownCount = s.count; s.pop = 1 }
  }

  update(dt) {
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i]
      f.t += dt
      if (f.t < FLIGHT) continue
      f.s.shownCount++
      f.s.pop = 1
      this.flyers.splice(i, 1)
    }
    for (let i = this.stacks.length - 1; i >= 0; i--) {
      const s = this.stacks[i]
      s.idle += dt
      s.age += dt
      s.pop = Math.max(0, s.pop - dt * 3.2)
      if (s.idle > HOLD) this.stacks.splice(i, 1)
    }
  }

  place(s) { return { x: this.anchor.x + SLOTS[s.slot][0], y: this.anchor.y + SLOTS[s.slot][1] } }

  draw(g, tx, ty, ts, fmt, reduced) {
    for (const s of this.stacks) {
      if (!s.shownCount) continue
      const str = s.text ?? `+${fmt(s.sum)}`
      const full = s.count > 1 && s.text ? `${str} ×${s.count}` : str
      if (!s.label || s.label.str !== full || s.label.color !== s.color) s.label = { str: full, color: s.color, size: s.big ? 0.62 : 0.5, icon: s.icon, life: 9, t: 1, tilt: 0, burst: false }
      const p = this.place(s)
      const left = HOLD - s.idle
      const k = reduced ? 1 : 1 + Math.sin(s.pop * Math.PI) * 0.32 + s.pop * 0.08
      g.save()
      g.globalAlpha = 1
      const x = tx(p.x), y = ty(p.y) - Math.max(0, 0.3 - left) * ts * 1.6
      g.translate(x, y)
      g.scale(k, 2 - k < 0.8 ? 0.8 : k)
      g.translate(-x, -y)
      drawLabel(g, s.label, x, y, ts, true, Math.min(1, left / 0.3), true)
      g.restore()
    }
    // the things in the air
    for (const f of this.flyers) {
      const u = f.t / FLIGHT, e = u * u * (3 - 2 * u)
      const to = this.place(f.s)
      const x = f.x + (to.x - f.x) * e
      const y = f.y + (to.y - f.y) * e - Math.sin(u * Math.PI) * f.lift
      const size = ts * (0.55 + Math.sin(u * Math.PI) * 0.6)
      const s = size / Math.max(f.icon.width, f.icon.height)
      g.save()
      g.translate(tx(x), ty(y))
      if (!reduced) g.rotate(f.spin * u)
      g.drawImage(f.icon, (-f.icon.width * s) / 2, (-f.icon.height * s) / 2, f.icon.width * s, f.icon.height * s)
      g.restore()
    }
  }
}
