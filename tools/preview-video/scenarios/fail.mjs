/** FAIL, 10 s: a rich dive, and the tank runs out just short of the diamonds; the winch hauls the rig away. */
import * as g from './_drive.mjs'

export default {
  id: 'fail',
  label: 'So close',
  async setup(ctx) {
    await g.boot(ctx, { v0: 2.8, v1: 4.5, ramp: 6, band: 8 })
    await g.call(ctx, 'drop', 'copper', 0, { near: 3 })
    await g.call(ctx, 'drop', 'iron', 2, { near: 7 })
  },
  async record(ctx) {
    await g.play(ctx, [
      [0.8, 'drop', 'gold', -3, { size: 9 }],
      [2.0, 'drop', 'amethyst', 2, { size: 9 }],
      [3.0, 'drop', 'gas', -2, { size: 3 }],
      [4.0, 'soClose', 13],
      [5.8, 'poster'],
      [9.0, 'again']
    ])
  }
}
