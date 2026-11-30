/**
 * Trailer kit: every shot is staged off camera (a new dive, teleported to its depth, with its head, speed and finds),
 * run a moment so it opens in motion, then played on camera. Captions, flash, fade and the logo are recorder-only
 * overlays on <html>; they are not game interface. The camera zooms by the renderer's own tile size, so it stays sharp.
 */
import * as g from './_drive.mjs'

const CSS = `
#vtr-cap { position: fixed; left: 0; right: 0; bottom: 8vh; z-index: 2147483646; display: flex; justify-content: center; pointer-events: none; opacity: 0; }
#vtr-cap.top { bottom: auto; top: 7vh; }
#vtr-cap.on { animation: vtr-slam 300ms cubic-bezier(0.2, 1.6, 0.4, 1) both; }
#vtr-cap span { font: 900 9vh/1 'Baloo 2', 'Arial Black', sans-serif; text-transform: uppercase; white-space: nowrap; color: #ffd23f;
  -webkit-text-stroke: 1.4vh #3b2416; paint-order: stroke fill; filter: drop-shadow(0 0.8vh 0 #3b2416); }
@keyframes vtr-slam { 0% { opacity: 0; transform: scale(2) rotate(-3deg); } 60% { opacity: 1; transform: scale(0.95) rotate(0.5deg); } 100% { opacity: 1; transform: none; } }
#vtr-logo { position: fixed; left: 50%; top: 8vh; width: 46vw; translate: -50% 0; z-index: 2147483646; opacity: 0; pointer-events: none; }
#vtr-logo.on { animation: vtr-slam 500ms cubic-bezier(0.2, 1.6, 0.4, 1) both; }
#vtr-flash { position: fixed; inset: 0; z-index: 2147483645; pointer-events: none; background: #fff6dc; opacity: 0; }
#vtr-flash.go { animation: vtr-flash 240ms ease-out both; }
@keyframes vtr-flash { from { opacity: 0.8; } to { opacity: 0; } }
#vtr-fade { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; background: #000; opacity: 0; transition: opacity 1800ms ease-in; }
#vtr-fade.on { opacity: 1; }
`

/** Game, paintings and director (from the preview clips), plus the trailer's own stage and overlays. */
export const install = async (ctx) => {
  await g.boot(ctx, { v0: 1.6, v1: 1.8, ramp: 4, closer: 1 })
  await ctx.evaluate(async (css) => {
    const [config, dwarf] = await Promise.all([import('/src/game/miner/config.js'), import('/src/game/miner/dwarf.js')])
    const game = window.__game.game, pv = window.__pv, { T, ORE_INDEX, MACHINES } = config
    const style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
    const el = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; document.documentElement.append(e); return e }
    const flash = el('vtr-flash'), cap = el('vtr-cap'), logo = el('vtr-logo', 'img'), fade = el('vtr-fade')
    cap.append(document.createElement('span'))
    logo.src = '/images/art/brand/logo.webp'
    const baseTs = game.r.baseTs

    const put = (x, y, kind, ore) => {
      game.world.setTile(x, y, kind)
      if (ore !== undefined) game.world.chunk(x, y).ore[x & 31] = ORE_INDEX[ore]
      if (kind !== T.EMPTY) { const c = game.world.chunk(x, y), i = x & 31; c.hp[i] = c.max[i] = 20 }
    }

    window.__shot = {
      stage(o) {
        pv.dry = null
        pv.townSpeed = o.townSpeed
        game.rushLeft = 0
        game.state.prestige = o.planet ?? 0
        const equip = () => {
          game.state.machine = o.head
          if (!game.state.machines.includes(o.head)) game.state.machines.push(o.head)
          pv.v0 = o.speed[0]; pv.v1 = o.speed[1]; pv.ramp = 4
          game.r.baseTs = baseTs * (o.zoom ?? 1.3)
          game.r.ts = game.r.baseTs * (game.r.zoom || 1)
        }
        // the rig on its tower, on Earth or on the Moon; a 'dive' beat starts drilling from there
        if (o.surface) {
          equip()
          game.enterShop()
          game.enterSurface()
          game.drillPos = { x: game.drillPos.x, y: -1.6 }
          game.r.follow(game.drillPos.x, -1.6, 0.6, 1, true)
          game.fx.flash = 0
          return
        }
        game.enterShop()
        game.startRun()
        if (!game.run) throw new Error('the dive did not start')
        const run = game.run
        const depth = o.depth ?? 0
        const cx = Math.floor(run.x)
        // clean ground under (and around) where the shot plays, a few lesser ores for texture
        const filler = ['coal', 'copper', 'iron', 'silver', 'gold', 'amethyst', 'ruby'][Math.min(6, Math.floor(depth / 90))]
        for (let y = Math.max(0, Math.floor(depth) - 14); y < depth + 260; y++) {
          for (let x = cx - 24; x <= cx + 24; x++) {
            const ore = !o.town && Math.random() < 0.03
            put(x, y, ore ? T.ORE : T.SOLID, ore ? (o.planet === 1 ? 'moonstone' : filler) : undefined)
          }
        }
        if (o.depth != null) {
          for (let y = Math.max(0, Math.floor(depth) - 14); y <= depth; y++) put(cx, y, T.EMPTY) // the shaft above
          run.y = depth
          run.maxDepth = depth
          run.path = [{ x: run.x, y: -0.9 }, { x: run.x, y: depth }]
          game.runZone = config.zoneIndexAt(depth)
          game.drillPos = { x: run.x, y: run.y }
        }
        const m = MACHINES.find((k) => k.id === o.head)
        game.state.machine = o.head
        if (!game.state.machines.includes(o.head)) game.state.machines.push(o.head)
        run.m = run.st.machine = m
        run.W = m.w
        run.laser = null
        pv.v0 = o.speed[0]; pv.v1 = o.speed[1]; pv.ramp = 4
        game.r.baseTs = baseTs * (o.zoom ?? 1.3)
        game.r.ts = game.r.baseTs * (game.r.zoom || 1)
        game.r.follow(run.x, run.y, 0.32, 1, true)
        game.fx.flash = 0
        for (const [what, dx, rows, size] of o.finds ?? []) {
          if (what === 'diamonds') pv.diamonds(dx, { near: rows })
          else if (what.startsWith('relic:')) {
            // a Collection piece lying in the rock (the fourth number is not a cluster size: a relic is one tile)
            const index = config.RELICS.findIndex((r) => r.id === what.slice(6))
            const x = Math.floor(run.x) + dx, y = Math.ceil(run.y) + rows
            game.world.setTile(x, y, T.RELIC)
            game.world.chunk(x, y).ore[x & 31] = index
          }
          else pv.drop(what, dx, { near: rows, size })
        }
        if (o.town) {
          // right under the drill, so the break-in happens on camera
          game.world.plantTown(dwarf.townBox(cx - 12, Math.ceil(run.y) + 1))
          game.world.town.intro = true
          game.townArt = true
        }
        if (o.rush) { game.state.freeRushUsed = false; pv.rush() }
      },
      rush() { game.state.freeRushUsed = false; pv.rush() },
      dive() { game.startRun() },
      cap(text, top) { cap.className = ''; cap.firstChild.textContent = text ?? ''; if (text) { void cap.offsetWidth; cap.className = top ? 'on top' : 'on' } },
      logo(on) { logo.className = on ? 'on' : '' },
      flash() { flash.className = ''; void flash.offsetWidth; flash.className = 'go' },
      fade() { fade.className = 'on' }
    }
    await document.fonts.load("900 40px 'Baloo 2'")
    await logo.decode().catch(() => {})
  }, CSS)
}

/** Absolute video time (from the frame counter, so the cuts never drift off the bar grid) and the sound cue sheet. */
export const timeline = (ctx) => {
  const cues = []
  const now = () => (ctx.frame() * 1000) / ctx.format.fps
  return {
    cues,
    now,
    async until(ms) {
      const left = Math.min(ms, ctx.durationMs) - now()
      if (left > 0) await ctx.wait(left)
    },
    sfx(name, atMs, gainDb = 0) { cues.push({ t: Math.round(atMs), name, gainDb }) }
  }
}

/** Run the game `ms` without recording (the recorder's clock is armed inside record()). */
const preroll = (ctx, ms) => ctx.evaluate(async (total) => {
  const dt = 1000 / 30
  for (let i = 0; i < Math.round(total / dt); i++) { window.__vclock.step(dt); await Promise.resolve() }
}, ms)

/** Stage a shot off camera and cut to it. */
export const cut = async (ctx, shot, { captions = true, flash = true } = {}) => {
  await ctx.evaluate((o) => window.__shot.stage(o), shot.stage)
  await preroll(ctx, shot.stage.preroll ?? 500)
  await ctx.evaluate(([text, logo, withFlash, top]) => {
    window.__shot.cap(text, top)
    window.__shot.logo(logo)
    if (withFlash) window.__shot.flash()
  }, [captions && !shot.logo ? shot.caption : null, !!shot.logo, flash, !!shot.capTop])
}
