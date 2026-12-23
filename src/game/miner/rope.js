// ─── The winch rope ─────────────────────────────────────────────────────────
//
// A real rope: a chain of points (verlet) that hang under gravity, keep their spacing, and slide around rock instead
// of passing through it. It is paid out behind the rig as it digs, sags and swings in open tunnels, and is reeled in
// on the way up. Only the stretch near the rig is simulated, so a 900 m rope costs the same as a short one.
// Coordinates are tiles.

export const SEG = 0.42          // spacing of the points
const GRAVITY = 14
const DRAG = 0.9                 // velocity kept per step: the rope settles instead of jittering
const ITER = 6
const LIVE = 60                  // points behind the rig that move (about 25 tiles)
const SKIN = 0.06                // how far the rope stays off a wall

export class Rope {
  /** `top` is where the rope leaves the pulley. */
  constructor(top) {
    this.p = [{ x: top.x, y: top.y, px: top.x, py: top.y }]
  }

  /** Keep the rope's end at `end`: pay out a point when it has moved far enough, reel in what is left over. */
  feed(end, reeling = false) {
    let last = this.p[this.p.length - 1]
    if (reeling) {
      // going up: swallow every point that is now below the rig or right at it
      while (this.p.length > 1 && (last.y > end.y - SEG * 0.5 || Math.hypot(last.x - end.x, last.y - end.y) < SEG)) {
        this.p.pop()
        last = this.p[this.p.length - 1]
      }
      return
    }
    let d = Math.hypot(end.x - last.x, end.y - last.y)
    for (let guard = 0; d > SEG && guard < 80; guard++) {
      const k = SEG / d
      const n = { x: last.x + (end.x - last.x) * k, y: last.y + (end.y - last.y) * k }
      n.px = n.x; n.py = n.y
      this.p.push(n)
      last = n
      d = Math.hypot(end.x - last.x, end.y - last.y)
    }
    // the rig came back over its own rope: take the slack in
    while (this.p.length > 2) {
      const back = this.p[this.p.length - 2]
      if (Math.hypot(end.x - back.x, end.y - back.y) >= SEG * 1.15) break
      this.p.pop()
    }
  }

  /** One step. `solid(tx, ty)` says whether a tile is rock. */
  step(dt, end, solid, untangle = true) {
    const p = this.p, n = p.length
    const from = Math.max(1, n - LIVE)
    const g = GRAVITY * dt * dt
    for (let i = from; i < n; i++) {
      const q = p[i]
      const vx = (q.x - q.px) * DRAG, vy = (q.y - q.py) * DRAG
      q.px = q.x; q.py = q.y
      q.x += vx; q.y += vy + g
    }
    for (let it = 0; it < ITER; it++) {
      // from the rig upwards, so a tug at the end travels up the rope
      let ax = end.x, ay = end.y
      for (let i = n - 1; i >= from; i--) {
        const q = p[i]
        const dx = q.x - ax, dy = q.y - ay, d = Math.hypot(dx, dy) || 1e-6
        if (d > SEG) { const k = (d - SEG) / d; q.x -= dx * k; q.y -= dy * k }
        ax = q.x; ay = q.y
      }
      // and from the held point downwards
      for (let i = from; i < n; i++) {
        const a = p[i - 1], q = p[i]
        const dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy) || 1e-6
        if (d > SEG) { const k = (d - SEG) / d; q.x -= dx * k; q.y -= dy * k }
      }
      for (let i = from; i < n; i++) collide(p[i], solid)
    }
    if (untangle) this.untangle(end, solid)
  }

  /**
   * No coils: wherever the rope crosses itself, or comes back to touch itself with open air between, the loop in
   * between is taken out. The rest keeps hanging and swinging as before.
   */
  untangle(end, solid) {
    const p = this.p
    const from = Math.max(0, p.length - LIVE - 1)
    const near = (SEG * 0.7) ** 2
    for (let i = from; i < p.length - 2; i++) {
      const a = p[i], b = p[i + 1] // (a cut below ends this row: the next one reads the shortened rope)
      for (let j = p.length - 1; j > i + 1; j--) {
        const c = p[j], d = j + 1 < p.length ? p[j + 1] : end // the last stretch, to the rig, counts too
        const crossed = crosses(a, b, c, d)
        let touching = false
        if (!crossed && j > i + 3) {
          const dx = a.x - c.x, dy = a.y - c.y
          touching = dx * dx + dy * dy < near && !solid(Math.floor((a.x + c.x) / 2), Math.floor((a.y + c.y) / 2))
        }
        if (!crossed && !touching) continue
        p.splice(i + 1, crossed ? j - i : j - i - 1)
        break
      }
    }
  }
}

const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
/** Do the stretches a-b and c-d cross each other? */
export const crosses = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/** Push a point that is inside rock out through the nearest open face. */
const collide = (q, solid) => {
  const tx = Math.floor(q.x), ty = Math.floor(q.y)
  if (!solid(tx, ty)) return
  let best = null, bd = Infinity
  const left = q.x - tx, top = q.y - ty
  if (!solid(tx - 1, ty) && left < bd) { bd = left; best = ['x', tx - SKIN] }
  if (!solid(tx + 1, ty) && 1 - left < bd) { bd = 1 - left; best = ['x', tx + 1 + SKIN] }
  if (!solid(tx, ty - 1) && top < bd) { bd = top; best = ['y', ty - SKIN] }
  if (!solid(tx, ty + 1) && 1 - top < bd) { bd = 1 - top; best = ['y', ty + 1 + SKIN] }
  if (best) q[best[0]] = best[1]
  else { q.x = q.px; q.y = q.py }
}
