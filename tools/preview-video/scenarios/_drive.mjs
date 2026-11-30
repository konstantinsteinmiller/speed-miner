/**
 * The clips' director. The game itself plays: its own engine, ores, explosions, bore heads, Endspurt, dwarf town and
 * winch. Staged: the ground ahead (finds laid just below the screen edge), the speed curve, the closer camera and
 * which head is on. A nearest-find bot steers, as the balance bot does.
 */

/** Wait (real time) for the engine and every painting, then start a dive on a staged course. */
export const boot = async (ctx, opts = {}) => {
  // (a run only starts once nothing holds or pauses the game: the loader, a window, a hidden page)
  await ctx.waitFor(() => !!window.__game && !window.__game.game.held && !window.__game.game.host.isPaused(), undefined, { timeout: 180_000 })
  await ctx.evaluate(async (o) => {
    const [{ default: index }, config, dwarf] = await Promise.all([
      import('/src/game/miner/art-index.json?import'), import('/src/game/miner/config.js'), import('/src/game/miner/dwarf.js')
    ])
    const game = window.__game.game, s = game.state
    // no first-visit look at the Moon: it starts once the background art is in and would swallow the dive's start
    s.moonSeen = true
    await game.loadTier(Object.keys(index.default ?? index))
    if (game.preview > 0) game.endMoonPreview()
    Object.assign(s, { runs: 10, moonSeen: true, townIntro: true, tut: 15, money: 5000, best: 400, bestEver: 400, freeRushUsed: false })
    s.boost.giftDay = new Date().toISOString().slice(0, 10)
    Object.assign(s.levels, { drill: 12, engine: 8, tank: 10, cargo: 40 })
    s.machine = 'driller'
    s.machines = ['driller']
    const { T, ORE_INDEX, MACHINES } = config
    const pv = { v0: o.v0 ?? 2.4, v1: o.v1 ?? 6, ramp: o.ramp ?? 8, dry: false }
    window.__pv = pv

    game.enterShop()
    game.startRun()
    if (!game.run) throw new Error('the dive did not start: ' + JSON.stringify({ paused: game.host.isPaused(), held: game.held, mode: game.mode, preview: game.preview, hidden: document.visibilityState, modals: [...document.querySelectorAll('.f-modal, [role=dialog]')].map((e) => (e.textContent || e.className).slice(0, 80)) }))
    const run = () => game.run
    const cx = Math.floor(run().x), top = 3

    const put = (x, y, kind, ore) => {
      game.world.setTile(x, y, kind)
      const c = game.world.chunk(x, y), i = x & 31
      if (ore !== undefined) c.ore[i] = ORE_INDEX[ore]
      // (soft enough that the drill never stands still: the speed on screen is the director's)
      if (kind !== T.EMPTY) c.hp[i] = c.max[i] = 20
    }
    // closer than in play, so the rig reads in a thumbnail-sized video
    game.r.baseTs *= o.closer ?? 1.32
    game.r.ts = game.r.baseTs

    // the course: clean ground with a few lesser ores for texture, ever better with depth
    const band = o.band ?? 11
    for (let y = top; y < top + 420; y++) {
      const zone = Math.min(8, Math.floor((y - top) / band))
      const filler = ['coal', 'copper', 'iron', 'silver', 'jade', 'gold', 'amethyst', 'sapphire', 'ruby'][zone]
      for (let x = cx - 22; x <= cx + 22; x++) {
        const ore = Math.random() < 0.035
        put(x, y, ore ? T.ORE : T.SOLID, ore ? filler : undefined)
      }
    }

    /** The first row that is still off screen below the drill. */
    const edge = () => Math.ceil(run().y + game.edgeBelow(run()))
    const shape = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1], [0, 2], [1, 2], [-1, 2], [2, 1], [0, 3]]
    /** A cluster of finds `dx` tiles to the side, just below the screen edge (or `near` rows ahead). */
    pv.drop = (what, dx = 0, { near, size = 7 } = {}) => {
      const y = near ? Math.ceil(run().y) + near : edge()
      const x = Math.floor(run().x) + dx
      shape.slice(0, size).forEach(([ax, ay], n) => {
        if (what === 'gas') put(x + ax, y + ay, T.GAS)
        else if (what === 'fuel') put(x + ax, y + ay, T.FUEL)
        else if (what === 'chest') put(x + ax, y + ay, n ? T.ORE : T.CHEST, n ? 'gold' : undefined)
        else if (what === 'time') put(x + ax, y + ay, n ? T.ORE : T.TIME, n ? 'amethyst' : undefined)
        else put(x + ax, y + ay, T.ORE, what)
      })
    }
    /** The big one: a field of diamonds around the shining jackpot. */
    pv.diamonds = (dx = 0, { near } = {}) => {
      const y = near ? Math.ceil(run().y) + near : edge()
      const x = Math.floor(run().x) + dx
      run().jackpot = 250_000
      for (let ay = 0; ay < 4; ay++) {
        for (let ax = -2; ax <= 2; ax++) {
          if (ax === 0 && ay === 0) put(x, y, T.JACKPOT)
          else put(x + ax, y + ay, T.ORE, 'diamond')
        }
      }
    }
    pv.head = (id) => {
      const m = MACHINES.find((k) => k.id === id), r = run()
      s.machine = id
      if (!s.machines.includes(id)) s.machines.push(id)
      r.m = r.st.machine = m
      r.W = m.w
      r.laser = null // the beam of the head before must not stay on screen
      game.fx.flash = 0.55
      game.fx.flashColor = '#fff2b0'
      game.fx.sparks(r.x, r.y, 40, '#ffd23f')
      game.fx.shake(4, 0.35)
    }
    pv.town = () => {
      game.world.plantTown(dwarf.townBox(Math.floor(run().x) - 12, edge() + 1))
      game.world.town.intro = true
      game.townArt = true
    }
    pv.townInfo = () => ({ box: game.world.town?.box, y: Math.round(run().y), base: +game.baseSpeed.toFixed(2), speed: +run().st.speed.toFixed(2), found: game.world.town?.found })
    pv.rush = () => { run().fuel = Math.max(run().fuel, 5); void game.startRush() }
    /**
     * The "so close": diamonds `rows` below, and the drill gives out just above them: it stalls there for a moment,
     * then the tank is empty. Reaching heads and Endspurt go quiet first, or they would collect the prize.
     */
    pv.soClose = (rows) => {
      const r = run()
      game.rushLeft = 0
      r.m = r.st.machine = { ...r.m, laser: 0, magnet: 0, blast: 0 }
      r.laser = null
      const x = Math.floor(r.x), y = Math.ceil(r.y) + rows
      pv.diamonds(0, { near: rows })
      pv.dry = { x: x + 0.5, y, held: 0 }
    }
    pv.again = () => { pv.dry = false; if (game.mode === 'shop') game.startRun() }

    /** Where the drill is heading: the nearest worthwhile find ahead, else straight on. */
    const seek = () => {
      const r = run(), px = Math.floor(r.x), py = Math.floor(r.y + 0.5)
      const worth = [T.ORE, T.CHEST, T.TIME, T.JACKPOT, T.FUEL, T.GAS]
      let best = null, score = 1e9
      for (let dy = 1; dy <= 11; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (!worth.includes(game.world.type(px + dx, py + dy))) continue
          // a lone filler ore is not worth a detour from a cluster
          const around = [[1, 0], [-1, 0], [0, 1]].filter(([ax, ay]) => worth.includes(game.world.type(px + dx + ax, py + dy + ay))).length
          const d = dy + Math.abs(dx) * 1.2 - around * 2.5
          if (d < score) { score = d; best = px + dx + 0.5 }
        }
      }
      return best == null ? null : { target: best }
    }
    game.getSteer = () => {
      const r = run()
      const f = Math.min(1, r.time / pv.ramp)
      game.baseSpeed = pv.v0 + (pv.v1 - pv.v0) * f * f
      game.basePower = 5e4
      // inside the dwarf town the drill takes its time, or Endspurt is past it in a second
      const town = game.world.town
      // (and does not free-fall through the open cavern)
      if (town && r.y > town.box.y0 - 3 && r.y < town.box.y1) {
        game.baseSpeed = pv.townSpeed ?? 1.7
        r.freeDist = 0
      }
      if (pv.dry) {
        const d = pv.dry
        r.freeDist = 0 // nothing may drop the drill through a hole and into the diamonds
        if (r.y < d.y - 2.6) {
          r.fuel = Math.max(r.fuel, 3)
          return { target: d.x }
        }
        game.baseSpeed = 0
        d.held += 1 / 60
        if (d.held > 1.1) r.fuel = 0
        return null
      }
      r.fuel = Math.max(r.fuel, r.st.fuelMax * 0.9)
      return seek()
    }
    // after the winch: no result card (it would freeze the game behind the hidden interface), straight to the rig
    game.finishReturn = async () => { game.enterShop() }
  }, opts)
  await ctx.wait(300)
}

export const call = (ctx, name, ...args) => ctx.evaluate(([n, a]) => window.__pv[n](...a), [name, args])

export const state = (ctx) => ctx.evaluate(() => {
  const g = window.__game.game, r = g.run
  return { mode: g.mode, depth: Math.round(r?.depth ?? 0), speed: +(r?.st.speed ?? 0).toFixed(1), ores: r?.cargo.length, bonus: Math.round(r?.bonusValue ?? 0), head: g.state.machine, rush: +(g.rushLeft || 0).toFixed(1), town: !!g.world.town?.found }
})

/** Play a beat sheet: [[second, action, ...args]], logging the state at every beat. */
export const play = async (ctx, sheet) => {
  let now = 0
  for (const [at, action, ...args] of sheet) {
    if (at > now) await ctx.wait((at - now) * 1000)
    now = at
    if (action === 'poster') ctx.beat('poster')
    else {
      await call(ctx, action, ...args)
      ctx.log.info(`${at.toFixed(1)}s ${action} ${JSON.stringify(args)} → ${JSON.stringify(await state(ctx))}`)
    }
  }
  await ctx.wait(Math.max(0, ctx.durationMs - now * 1000))
  ctx.log.info(`end → ${JSON.stringify(await state(ctx))}`)
}
