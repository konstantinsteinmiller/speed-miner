/**
 * Speed Miner sound effects: every gameplay sound, five variants each (A–E).
 *
 * "Toy Diorama Gouache" in sound: warm wood, mallets, soft brass and a real drum kit, with hand-built foley for rock,
 * air and steam. No bare oscillator beeps.
 *
 * A variant is a list of layers (times in seconds):
 *   n(inst, midi, at, dur, vel, gain, pan)   a sampled note          (render.mjs: sfizz + CC0 libraries)
 *   hit(piece, at, vel, gain)                a drum-kit hit
 *   f(kind, at, dur, gain, opts)             synthesised foley       (foley.mjs)
 */
const n = (inst, p, at = 0, d = 0.4, v = 96, gain = 1, pan = 0) => ({ type: 'note', inst, p, at, d, v, gain, pan })
const KIT = { kick: 36, snare: 38, rim: 37, hat: 42, open: 46, tomLo: 41, tom: 45, tomHi: 47, crash: 49, bell: 53, china: 57 }
const hit = (piece, at = 0, v = 100, gain = 1, pan = 0) => n('kit', KIT[piece], at, 0.9, v, gain, pan)
const f = (kind, at = 0, d = 0.2, gain = 1, o = {}) => ({ type: 'foley', kind, at, d, gain, o })
const run = (inst, notes, step, d, v, gain = 1, at = 0) => notes.map((p, i) => n(inst, p, at + i * step, d, v + i * 3, gain, (i / Math.max(1, notes.length - 1) - 0.5) * 0.5))

/** `level`: peak loudness the file is mastered to (dBFS); `verb`: room share; `max`: seconds. */
export const SFX = {
  'drill-loop': { label: 'Drill, while boring (loop)', level: -9, loop: true, max: 2, variants: [
    [f('drill', 0, 2, 1, { motor: 62, rattle: 22, grit: 900 })],
    [f('drill', 0, 2, 1, { motor: 82, rattle: 30, grit: 1500 })],
    [f('drill', 0, 2, 1, { motor: 48, rattle: 16, grit: 600 })],
    [f('drill', 0, 2, 1, { motor: 70, rattle: 38, grit: 2200, whine: 0.18 })],
    [f('drill', 0, 2, 1, { motor: 56, rattle: 26, grit: 1100, wood: 0.5 })]
  ] },
  'break-soft': { label: 'Soft ground breaks', level: -7, max: 0.5, verb: 0.08, variants: [
    [f('crumble', 0, 0.22, 1, { tone: 900, grains: 26 }), f('thump', 0, 0.14, 0.8, { from: 150, to: 60 })],
    [f('crumble', 0, 0.18, 1, { tone: 1500, grains: 18 }), n('marimba', 48, 0, 0.12, 80, 0.5)],
    [f('crumble', 0, 0.3, 1, { tone: 600, grains: 40 }), hit('tomLo', 0, 55, 0.5)],
    [f('crumble', 0, 0.16, 0.9, { tone: 2200, grains: 14 }), f('thump', 0, 0.12, 0.9, { from: 200, to: 90 })],
    [f('crumble', 0, 0.2, 1, { tone: 1100, grains: 30 }), hit('kick', 0, 50, 0.45)]
  ] },
  'break-hard': { label: 'Hard rock breaks', level: -5, max: 0.8, verb: 0.14, variants: [
    [f('crumble', 0, 0.35, 1, { tone: 700, grains: 36, crack: 1 }), f('clank', 0, 0.2, 0.5, { base: 620 }), f('thump', 0, 0.2, 1, { from: 110, to: 45 })],
    [f('crumble', 0, 0.3, 1, { tone: 1300, grains: 24, crack: 1 }), hit('rim', 0, 110, 0.7), f('thump', 0, 0.18, 1, { from: 130, to: 50 })],
    [f('crumble', 0, 0.45, 1, { tone: 500, grains: 55, crack: 1 }), hit('tomLo', 0, 100, 0.9)],
    [f('clank', 0, 0.3, 0.8, { base: 430 }), f('crumble', 0.02, 0.3, 1, { tone: 900, grains: 30 })],
    [n('timp', 38, 0, 0.4, 90, 0.8), f('crumble', 0, 0.35, 1, { tone: 1000, grains: 34, crack: 1 })]
  ] },
  pickup: { label: 'Ore collected (pitched up by the combo)', level: -7, max: 0.8, verb: 0.2, variants: [
    [n('marimba', 79, 0, 0.35, 100), n('glock', 91, 0.03, 0.4, 70, 0.55)],
    [n('xylo', 79, 0, 0.25, 96), n('xylo', 86, 0.06, 0.25, 88, 0.7)],
    [n('glock', 84, 0, 0.45, 92), n('glock', 91, 0.05, 0.4, 70, 0.6)],
    [n('marimba', 74, 0, 0.3, 104), n('marimba', 81, 0.055, 0.3, 96)],
    [n('xylo', 84, 0, 0.2, 100), f('pop', 0, 0.07, 0.7, { from: 420, to: 1100 })]
  ] },
  swap: { label: 'Full hold, better ore swapped in', level: -9, max: 0.8, verb: 0.18, variants: [
    [n('marimba', 67, 0, 0.2, 90), n('glock', 88, 0.08, 0.35, 80, 0.7)],
    [f('pop', 0, 0.08, 0.8, { from: 300, to: 900 }), n('xylo', 84, 0.09, 0.25, 92)],
    [n('xylo', 72, 0, 0.15, 86), n('xylo', 79, 0.07, 0.15, 92), n('xylo', 84, 0.14, 0.2, 98)],
    [f('crumble', 0, 0.1, 0.5, { tone: 3000, grains: 10 }), n('glock', 84, 0.06, 0.4, 90)],
    [n('marimba', 64, 0, 0.15, 92), n('marimba', 76, 0.09, 0.3, 100)]
  ] },
  'cargo-full': { label: 'Cargo hold full', level: -8, max: 1, verb: 0.15, variants: [
    [n('marimba', 60, 0, 0.2, 100), n('marimba', 55, 0.13, 0.35, 105)],
    [n('tbnStac', 55, 0, 0.18, 100), n('tbnStac', 51, 0.15, 0.3, 104)],
    [hit('tomHi', 0, 100), hit('tomLo', 0.12, 110), f('thump', 0.12, 0.2, 0.6, { from: 100, to: 55 })],
    [n('xylo', 72, 0, 0.12, 100), n('xylo', 67, 0.1, 0.12, 100), n('xylo', 60, 0.2, 0.25, 108)],
    [n('hornStac', 58, 0, 0.18, 96), n('hornStac', 53, 0.16, 0.3, 100), hit('rim', 0, 80, 0.4)]
  ] },
  fuel: { label: 'Fuel can picked up', level: -7, max: 1, verb: 0.16, variants: [
    [f('glug', 0, 0.32, 1), n('glock', 88, 0.3, 0.45, 86, 0.7)],
    [...run('marimba', [60, 64, 67, 72], 0.065, 0.2, 90), n('glock', 84, 0.26, 0.4, 70, 0.5)],
    [f('glug', 0, 0.26, 1), ...run('xylo', [72, 76, 79], 0.05, 0.18, 90, 0.7, 0.2)],
    [f('pop', 0, 0.1, 0.8, { from: 220, to: 700 }), f('pop', 0.09, 0.1, 0.8, { from: 300, to: 950 }), f('pop', 0.18, 0.14, 0.9, { from: 420, to: 1400 })],
    [...run('glock', [79, 84, 88], 0.07, 0.3, 80), f('glug', 0, 0.3, 0.7)]
  ] },
  'fuel-low': { label: 'Fuel is running low', level: -8, max: 1.2, verb: 0.18, variants: [
    [n('xylo', 81, 0, 0.14, 108), n('xylo', 76, 0.16, 0.2, 108), n('xylo', 81, 0.4, 0.14, 108), n('xylo', 76, 0.56, 0.24, 108)],
    [n('glock', 88, 0, 0.18, 100), n('glock', 88, 0.18, 0.18, 100), n('glock', 88, 0.36, 0.4, 104)],
    [n('tptStac', 72, 0, 0.14, 100), n('tptStac', 68, 0.17, 0.3, 100)],
    [n('marimba', 69, 0, 0.15, 112), n('marimba', 63, 0.17, 0.15, 112), n('marimba', 69, 0.34, 0.15, 112), n('marimba', 63, 0.51, 0.3, 112)],
    [hit('bell', 0, 100, 0.8), hit('bell', 0.22, 110, 0.9), n('marimba', 57, 0, 0.4, 90, 0.6)]
  ] },
  explode: { label: 'Explosion (gas pocket, blast drill, house down)', level: -3, max: 1.8, verb: 0.22, variants: [
    [f('boom', 0, 1.2, 1, { from: 90, to: 32, air: 2400 }), hit('kick', 0, 127), f('crumble', 0.1, 0.8, 0.6, { tone: 1200, grains: 60 })],
    [f('boom', 0, 0.9, 1, { from: 120, to: 40, air: 3400 }), hit('tomLo', 0, 127), hit('china', 0, 90, 0.35)],
    [n('timp', 38, 0, 1.2, 127), f('boom', 0, 1.1, 0.8, { from: 80, to: 30, air: 1500 }), f('crumble', 0.06, 0.9, 0.7, { tone: 700, grains: 70 })],
    [f('boom', 0, 0.7, 1, { from: 140, to: 50, air: 4200 }), f('crumble', 0.05, 0.6, 0.9, { tone: 2000, grains: 46, crack: 1 })],
    [f('boom', 0, 1.4, 1, { from: 70, to: 28, air: 1800 }), hit('kick', 0, 127), hit('crash', 0.01, 80, 0.3)]
  ] },
  sizzle: { label: 'Magma / hot rock hit', level: -9, max: 1, verb: 0.1, variants: [
    [f('steam', 0, 0.6, 1, { tone: 6000, crackle: 18 })],
    [f('steam', 0, 0.45, 1, { tone: 3800, crackle: 30 }), f('thump', 0, 0.12, 0.4, { from: 140, to: 70 })],
    [f('steam', 0, 0.8, 1, { tone: 7500, crackle: 8 })],
    [f('steam', 0, 0.35, 1, { tone: 5000, crackle: 42 }), n('timp', 43, 0, 0.3, 70, 0.4)],
    [f('steam', 0, 0.55, 1, { tone: 2600, crackle: 22, bubble: 1 })]
  ] },
  land: { label: 'Hard landing', level: -5, max: 0.8, verb: 0.14, variants: [
    [f('thump', 0, 0.3, 1, { from: 95, to: 38 }), f('crumble', 0.01, 0.3, 0.6, { tone: 600, grains: 30 })],
    [hit('kick', 0, 127), hit('tomLo', 0.01, 80, 0.6), f('crumble', 0.02, 0.25, 0.4, { tone: 900, grains: 20 })],
    [n('timp', 39, 0, 0.6, 115), f('thump', 0, 0.2, 0.6, { from: 110, to: 45 })],
    [f('thump', 0, 0.25, 1, { from: 120, to: 45 }), f('clank', 0.005, 0.25, 0.35, { base: 300 })],
    [f('boom', 0, 0.45, 0.9, { from: 85, to: 40, air: 700 })]
  ] },
  relic: { label: 'Rare find (relic, chest, time machine)', level: -5, max: 2.4, verb: 0.32, variants: [
    [...run('glock', [79, 83, 86, 91], 0.085, 0.6, 90), n('vln', 79, 0.2, 1.1, 70, 0.45), n('glock', 95, 0.42, 0.8, 96, 0.8)],
    [...run('marimba', [67, 71, 74, 79, 83], 0.07, 0.4, 96), n('hornSus', 67, 0.28, 1.1, 80, 0.55), n('hornSus', 71, 0.28, 1.1, 74, 0.45)],
    [n('tptStac', 72, 0, 0.14, 104), n('tptStac', 76, 0.12, 0.14, 106), n('tptStac', 79, 0.24, 0.14, 108), n('tptSus', 84, 0.38, 0.9, 112), hit('crash', 0.38, 80, 0.35)],
    [...run('xylo', [72, 76, 79, 84, 88, 91], 0.055, 0.3, 90), n('glock', 96, 0.4, 0.9, 100)],
    [...run('glock', [84, 88, 91, 96], 0.11, 0.7, 84), n('vc', 55, 0, 1.6, 66, 0.5), n('vla', 64, 0, 1.6, 62, 0.4), n('vln', 71, 0.1, 1.5, 62, 0.35)]
  ] },
  zone: { label: 'New depth zone', level: -6, max: 2.4, verb: 0.3, variants: [
    [n('hornSus', 55, 0, 1.2, 94), n('hornSus', 62, 0, 1.2, 90), n('hornSus', 67, 0.04, 1.2, 88), n('timp', 43, 0, 1, 90, 0.7), ...run('glock', [79, 83, 86, 91], 0.08, 0.5, 70, 0.5, 0.3)],
    [n('tbnSus', 48, 0, 1.3, 96), n('hornSus', 60, 0.1, 1.2, 92), n('tptSus', 67, 0.24, 1, 96), hit('crash', 0.24, 76, 0.3)],
    [n('timp', 41, 0, 0.3, 90), n('timp', 41, 0.18, 0.3, 100), n('timp', 46, 0.36, 1.1, 120), n('hornSus', 58, 0.36, 1.1, 96, 0.8)],
    [...run('marimba', [55, 60, 64, 67, 72, 76], 0.075, 0.5, 92), n('vln', 76, 0.4, 1.2, 74, 0.5)],
    [n('vc', 48, 0, 1.8, 84), n('vla', 55, 0.1, 1.7, 80, 0.8), n('vln', 64, 0.2, 1.6, 80, 0.7), n('glock', 88, 0.5, 0.9, 80, 0.5)]
  ] },
  coin: { label: 'Coin', level: -11, max: 0.5, verb: 0.12, variants: [
    [n('glock', 96, 0, 0.2, 80), n('glock', 100, 0.045, 0.3, 86)],
    [f('coin', 0, 0.3, 1, { base: 2300 })],
    [f('coin', 0, 0.22, 1, { base: 3100 }), n('glock', 96, 0.02, 0.2, 60, 0.4)],
    [n('xylo', 91, 0, 0.1, 90), n('xylo', 96, 0.04, 0.2, 94)],
    [f('coin', 0, 0.35, 0.9, { base: 1750 }), f('coin', 0.05, 0.25, 0.6, { base: 2600 })]
  ] },
  buy: { label: 'Upgrade bought', level: -6, max: 1.4, verb: 0.22, variants: [
    [hit('rim', 0, 90, 0.6), ...run('marimba', [72, 76, 79, 84], 0.06, 0.35, 96), n('glock', 91, 0.24, 0.5, 80, 0.5)],
    [f('clank', 0, 0.15, 0.5, { base: 900 }), n('glock', 84, 0.06, 0.4, 92), n('glock', 91, 0.14, 0.5, 100)],
    [f('coin', 0, 0.2, 0.7, { base: 2200 }), ...run('xylo', [72, 79, 84], 0.07, 0.25, 100, 0.9, 0.08)],
    [n('timp', 48, 0, 0.4, 90, 0.6), n('hornStac', 60, 0, 0.18, 96), n('hornStac', 67, 0.1, 0.35, 104), n('glock', 88, 0.1, 0.5, 80, 0.5)],
    [hit('tomHi', 0, 80, 0.5), hit('tom', 0.07, 90, 0.5), n('marimba', 79, 0.14, 0.4, 108), n('marimba', 84, 0.2, 0.4, 112)]
  ] },
  deny: { label: 'Cannot afford / not possible', level: -10, max: 0.6, verb: 0.08, variants: [
    [n('marimba', 55, 0, 0.12, 80), n('marimba', 53, 0.11, 0.22, 86)],
    [hit('rim', 0, 70), hit('tomLo', 0.09, 60, 0.8)],
    [n('tbnStac', 48, 0, 0.13, 80), n('tbnStac', 46, 0.13, 0.22, 84)],
    [f('pop', 0, 0.09, 0.9, { from: 300, to: 140 }), f('pop', 0.12, 0.14, 0.9, { from: 260, to: 100 })],
    [n('xylo', 67, 0, 0.08, 70), n('xylo', 66, 0.08, 0.16, 70)]
  ] },
  click: { label: 'Button press', level: -12, max: 0.25, verb: 0.05, variants: [
    [n('xylo', 88, 0, 0.06, 70)],
    [f('pop', 0, 0.06, 1, { from: 500, to: 1000 })],
    [hit('rim', 0, 60)],
    [n('marimba', 84, 0, 0.08, 76)],
    [f('clank', 0, 0.07, 0.8, { base: 1500 })]
  ] },
  start: { label: 'Drill starts up', level: -7, max: 1.3, verb: 0.14, variants: [
    [f('rev', 0, 0.9, 1, { from: 40, to: 130, end: 70 }), hit('kick', 0, 90, 0.5)],
    [f('rev', 0, 0.7, 1, { from: 55, to: 190, end: 90 }), f('air', 0, 0.35, 0.5, { tone: 2400 })],
    [f('rev', 0, 1.1, 1, { from: 30, to: 100, end: 62 }), f('clank', 0, 0.2, 0.4, { base: 380 })],
    [f('air', 0, 0.25, 0.7, { tone: 3200 }), f('rev', 0.12, 0.8, 1, { from: 50, to: 150, end: 74 })],
    [f('rev', 0, 0.85, 1, { from: 48, to: 160, end: 80 }), n('timp', 43, 0, 0.5, 80, 0.5)]
  ] },
  winch: { label: 'Winching back up', level: -8, max: 1.6, verb: 0.16, variants: [
    [f('winch', 0, 1.3, 1, { clicks: 16, from: 500, to: 1600 })],
    [f('winch', 0, 1.2, 1, { clicks: 26, from: 300, to: 1100 }), f('air', 0, 1.2, 0.4, { tone: 1800, rise: 1 })],
    [f('air', 0, 1.1, 0.9, { tone: 1200, rise: 1 }), ...run('xylo', [60, 64, 67, 72, 76, 79, 84], 0.12, 0.15, 66, 0.4)],
    [f('winch', 0, 1.4, 1, { clicks: 11, from: 700, to: 900, wood: 1 })],
    [f('winch', 0, 1.2, 0.8, { clicks: 20, from: 400, to: 2000 }), n('vc', 55, 0, 1.2, 70, 0.4)]
  ] },
  milestone: { label: 'Milestone / record', level: -7, max: 1.4, verb: 0.28, variants: [
    [...run('glock', [79, 84, 88, 91], 0.07, 0.45, 88)],
    [n('tptStac', 72, 0, 0.12, 100), n('tptStac', 72, 0.11, 0.12, 96), n('tptSus', 79, 0.22, 0.6, 108)],
    [...run('marimba', [72, 79, 84, 91], 0.08, 0.35, 100)],
    [n('hornSus', 67, 0, 0.7, 96), n('hornSus', 74, 0.08, 0.6, 96), hit('bell', 0.08, 90, 0.5)],
    [...run('xylo', [84, 83, 84, 91], 0.075, 0.25, 96), n('glock', 96, 0.3, 0.6, 80, 0.5)]
  ] },
  jet: { label: 'Side air jet (steering)', level: -14, max: 0.45, verb: 0.06, variants: [
    [f('air', 0, 0.28, 1, { tone: 2600 })],
    [f('air', 0, 0.2, 1, { tone: 4200 }), f('pop', 0, 0.05, 0.35, { from: 180, to: 90 })],
    [f('air', 0, 0.35, 1, { tone: 1500 })],
    [f('air', 0, 0.16, 1, { tone: 3400 }), f('air', 0.1, 0.2, 0.6, { tone: 2000 })],
    [f('steam', 0, 0.25, 1, { tone: 3200, crackle: 0 })]
  ] },
  dwarf: { label: 'Panicking dwarf', level: -10, max: 0.7, verb: 0.2, variants: [
    [f('voice', 0, 0.28, 1, { from: 260, to: 420, vowel: 'a' })],
    [f('voice', 0, 0.16, 1, { from: 340, to: 300, vowel: 'o' }), f('voice', 0.18, 0.24, 1, { from: 380, to: 520, vowel: 'a' })],
    [f('voice', 0, 0.4, 1, { from: 480, to: 250, vowel: 'e' })],
    [f('voice', 0, 0.12, 1, { from: 300, to: 360, vowel: 'u' }), f('voice', 0.13, 0.12, 1, { from: 320, to: 390, vowel: 'u' }), f('voice', 0.27, 0.2, 1, { from: 360, to: 480, vowel: 'a' })],
    [f('voice', 0, 0.35, 1, { from: 200, to: 330, vowel: 'o' })]
  ] },
  rush: { label: 'Last dash starts', level: -4, max: 1.8, verb: 0.18, variants: [
    [f('rev', 0, 1.2, 1, { from: 60, to: 260, end: 200 }), f('boom', 0, 0.6, 0.8, { from: 110, to: 45, air: 3000 }), f('air', 0, 1.2, 0.6, { tone: 2000, rise: 1 })],
    [n('tptStac', 67, 0, 0.1, 110), n('tptStac', 72, 0.09, 0.1, 112), n('tptSus', 79, 0.18, 0.8, 120), f('boom', 0.18, 0.7, 0.7, { from: 100, to: 40, air: 2400 })],
    [hit('tomHi', 0, 110), hit('tom', 0.07, 115), hit('tomLo', 0.14, 120), hit('crash', 0.21, 110, 0.5), f('air', 0.21, 1, 0.8, { tone: 2600, rise: 1 })],
    [f('winch', 0, 0.5, 0.6, { clicks: 14, from: 400, to: 2400 }), f('boom', 0.45, 0.9, 1, { from: 130, to: 40, air: 4000 })],
    [n('timp', 43, 0, 0.4, 120), n('hornSus', 55, 0, 1, 110), n('hornSus', 67, 0.12, 0.9, 112), f('air', 0, 1.3, 0.7, { tone: 1600, rise: 1 })]
  ] },
  town: { label: 'Break-in: the dwarf town', level: -5, max: 2.6, verb: 0.3, variants: [
    [f('crumble', 0, 0.5, 1, { tone: 800, grains: 50, crack: 1 }), n('tbnSus', 48, 0.25, 0.4, 100), n('tbnSus', 47, 0.65, 0.4, 100), n('tbnSus', 46, 1.05, 1, 104), f('voice', 0.3, 0.3, 0.6, { from: 300, to: 500, vowel: 'a' })],
    [hit('crash', 0, 100, 0.5), n('timp', 41, 0, 0.6, 120), ...run('marimba', [72, 71, 70, 69, 68, 67], 0.09, 0.2, 96, 1, 0.25), n('xylo', 84, 0.85, 0.4, 112)],
    [f('boom', 0, 0.8, 0.8, { from: 100, to: 40, air: 2000 }), n('hornSus', 55, 0.1, 1.4, 100), n('hornSus', 61, 0.1, 1.4, 96), ...run('glock', [79, 85, 91], 0.1, 0.5, 80, 0.5, 0.5)],
    [f('crumble', 0, 0.4, 1, { tone: 1100, grains: 40, crack: 1 }), n('tptStac', 76, 0.2, 0.12, 110), n('tptStac', 76, 0.34, 0.12, 110), n('tptStac', 76, 0.48, 0.12, 110), n('tptSus', 72, 0.62, 1, 114)],
    [n('vc', 43, 0, 1.8, 100), n('vla', 49, 0, 1.8, 96), n('vln', 55, 0.1, 1.6, 100), hit('china', 0, 80, 0.4), f('voice', 0.2, 0.2, 0.7, { from: 380, to: 520, vowel: 'a' }), f('voice', 0.45, 0.3, 0.6, { from: 280, to: 420, vowel: 'o' })]
  ] }
}

export const LETTERS = ['A', 'B', 'C', 'D', 'E']
