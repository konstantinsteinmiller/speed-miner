/** SUCCESS, 10 s: coal to diamonds, ever faster. */
import * as g from './_drive.mjs'

export default {
  id: 'success',
  label: 'Coal to diamonds',
  async setup(ctx) {
    await g.boot(ctx, { v0: 2.6, v1: 6.5, ramp: 8, band: 8 })
    await g.call(ctx, 'drop', 'coal', 0, { near: 3 })
    await g.call(ctx, 'drop', 'copper', 2, { near: 7 })
  },
  async record(ctx) {
    await g.play(ctx, [
      [0.7, 'drop', 'iron', -3],
      [1.7, 'drop', 'fuel', 2, { size: 2 }],
      [2.3, 'head', 'magnet'],
      [2.6, 'drop', 'gold', 2, { size: 9 }],
      [3.6, 'drop', 'gas', -2, { size: 3 }],
      [4.2, 'drop', 'amethyst', 1, { size: 9 }],
      [5.0, 'head', 'blaster'],
      [5.3, 'drop', 'ruby', -2, { size: 9 }],
      [6.0, 'diamonds', 1],
      [7.4, 'poster'],
      [8.0, 'drop', 'emerald', -2, { size: 9 }],
      [8.8, 'drop', 'diamond', 2, { size: 9 }]
    ])
  }
}
