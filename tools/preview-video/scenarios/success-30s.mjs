/** SUCCESS, 30 s: coal to diamonds with ever better heads, then Endspurt, the dwarf town and one more jackpot. */
import * as g from './_drive.mjs'

export default {
  id: 'success',
  label: 'The whole dive',
  async setup(ctx) {
    await g.boot(ctx, { v0: 2.2, v1: 5.5, ramp: 22, band: 10 })
    await g.call(ctx, 'drop', 'coal', 0, { near: 3 })
    await g.call(ctx, 'drop', 'copper', -2, { near: 7 })
  },
  async record(ctx) {
    await g.play(ctx, [
      [1.2, 'drop', 'copper', 3],
      [2.8, 'drop', 'iron', -3],
      [4.2, 'drop', 'fuel', 2, { size: 2 }],
      [4.8, 'drop', 'silver', 2],
      [6.0, 'head', 'magnet'],
      [6.4, 'drop', 'gold', -3, { size: 9 }],
      [7.8, 'drop', 'chest', 2],
      [9.0, 'drop', 'gas', -2, { size: 4 }],
      [9.8, 'drop', 'amethyst', 2, { size: 9 }],
      [11.0, 'diamonds', -1],
      [13.2, 'head', 'laser'],
      [13.6, 'drop', 'sapphire', 3, { size: 9 }],
      [14.6, 'drop', 'time', -3],
      [16.0, 'rush'],
      [16.5, 'drop', 'ruby', 2, { size: 10 }],
      [17.3, 'drop', 'gas', -2, { size: 4 }],
      [18.0, 'town'],
      [19.6, 'poster'],
      [22.0, 'head', 'blaster'],
      [22.4, 'drop', 'emerald', -2, { size: 10 }],
      [23.3, 'drop', 'gas', 3, { size: 4 }],
      [24.2, 'drop', 'ruby', -3, { size: 10 }],
      [25.4, 'head', 'tunnel'],
      [25.8, 'drop', 'emerald', 2, { size: 10 }],
      [26.6, 'diamonds', 0],
      [28.4, 'drop', 'diamond', -3, { size: 10 }],
      [29.0, 'drop', 'diamond', 3, { size: 10 }]
    ])
  }
}
