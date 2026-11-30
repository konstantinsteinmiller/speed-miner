/** FAIL, 30 s: a great run with everything going right, then the tank is empty a few metres above the jackpot. */
import * as g from './_drive.mjs'

export default {
  id: 'fail',
  label: 'So close, after all that',
  async setup(ctx) {
    await g.boot(ctx, { v0: 2.2, v1: 5, ramp: 18, band: 10 })
    await g.call(ctx, 'drop', 'coal', 0, { near: 3 })
    await g.call(ctx, 'drop', 'copper', -2, { near: 7 })
  },
  async record(ctx) {
    await g.play(ctx, [
      [1.4, 'drop', 'iron', 3],
      [3.2, 'drop', 'silver', -3],
      [5.0, 'head', 'magnet'],
      [5.4, 'drop', 'gold', 2, { size: 9 }],
      [7.2, 'drop', 'chest', -2],
      [8.8, 'drop', 'amethyst', 2, { size: 9 }],
      [10.4, 'head', 'laser'],
      [10.8, 'drop', 'sapphire', -3, { size: 9 }],
      [12.4, 'rush'],
      [12.9, 'drop', 'ruby', 2, { size: 10 }],
      [14.0, 'drop', 'gas', -2, { size: 4 }],
      [15.0, 'town'],
      [20.0, 'drop', 'emerald', 2, { size: 10 }],
      [21.5, 'drop', 'gas', -2, { size: 4 }],
      [22.5, 'soClose', 22],
      [24.0, 'poster'],
      [28.5, 'again']
    ])
  }
}
