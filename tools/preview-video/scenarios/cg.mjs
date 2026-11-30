/** CrazyGames preview, 18 s: starts fast and never idles: finds, head upgrades, Endspurt, the town, the jackpot. */
import * as g from './_drive.mjs'

export default {
  id: 'success',
  label: 'CrazyGames',
  async setup(ctx) {
    await g.boot(ctx, { v0: 3, v1: 6, ramp: 12, band: 9 })
    await g.call(ctx, 'drop', 'copper', 0, { near: 3 })
    await g.call(ctx, 'drop', 'gold', -2, { near: 6 })
  },
  async record(ctx) {
    await g.play(ctx, [
      [0.8, 'drop', 'iron', 3],
      [2.0, 'drop', 'gold', -3, { size: 9 }],
      [3.2, 'head', 'magnet'],
      [3.5, 'drop', 'amethyst', 2, { size: 9 }],
      [4.6, 'drop', 'gas', -2, { size: 4 }],
      [5.4, 'drop', 'sapphire', 2, { size: 9 }],
      [6.4, 'head', 'laser'],
      [6.8, 'drop', 'ruby', -3, { size: 9 }],
      [8.2, 'rush'],
      [8.6, 'drop', 'emerald', 2, { size: 10 }],
      [9.6, 'town'],
      [11.2, 'poster'],
      [13.4, 'head', 'blaster'],
      [13.8, 'drop', 'ruby', -2, { size: 10 }],
      [14.8, 'diamonds', 1],
      [16.6, 'drop', 'diamond', -3, { size: 10 }],
      [17.2, 'drop', 'emerald', 3, { size: 10 }]
    ])
  }
}
