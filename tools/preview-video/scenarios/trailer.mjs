/**
 * The cinematic trailer's take (roadmap #X1). The shot list, the bar grid and the narration live in
 * ../../cinematic-trailer/timeline.mjs. Recorded silent; cinematic-trailer/make.mjs lays music, effects and voice.
 *   TRAILER_CAPTIONS=0 drops the slam captions (the narrator then carries the story alone).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { SHOTS, DURATION_MS } from '../../cinematic-trailer/timeline.mjs'
import * as g from './_drive.mjs'
import * as t from './_trailer.mjs'

export default {
  id: 'trailer',
  label: 'Cinematic trailer',

  async setup(ctx) {
    await t.install(ctx)
    // the first shot is staged before the clock is taken over, so frame 0 is already the game in motion
    await ctx.evaluate((o) => window.__shot.stage(o), SHOTS[0].stage)
    await ctx.wait(500)
  },

  async record(ctx) {
    const captions = process.env.TRAILER_CAPTIONS !== '0'
    const T = t.timeline(ctx)
    for (const [i, shot] of SHOTS.entries()) {
      const end = SHOTS[i + 1]?.from ?? DURATION_MS
      await T.until(shot.from)
      if (i) await t.cut(ctx, shot, { captions })
      if (shot.id === 'finale') ctx.beat('poster')
      for (const [at, name, gain] of shot.sfx) T.sfx(name, shot.from + at, gain)
      if (i) T.sfx('@boom', shot.from, -9)
      for (const [at, action, ...args] of shot.beats) {
        await T.until(shot.from + at)
        if (action === 'rush' || action === 'dive') await ctx.evaluate((name) => window.__shot[name](), action)
        else await g.call(ctx, action, ...args)
      }
      ctx.log.info(`${(shot.from / 1000).toFixed(2)}s ${shot.id} → ${JSON.stringify(await g.state(ctx))}`)
      if (shot.id === 'outro') {
        await T.until(DURATION_MS - 1900)
        await ctx.evaluate(() => window.__shot.fade())
      }
      await T.until(end)
    }
    mkdirSync('preview-videos', { recursive: true })
    writeFileSync('preview-videos/trailer-cues.json', JSON.stringify({ durationMs: DURATION_MS, cues: T.cues }, null, 1))
  }
}
