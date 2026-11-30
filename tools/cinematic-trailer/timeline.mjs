/**
 * Speed Miner cinematic trailer: the bar grid, the shot list and the narrator's script (roadmap #X1). Plain data, read
 * by the recording scenario, the narrator generator and the mixer, so the three can never disagree.
 *
 * The brief: 60-90 s, 16:9 Full HD, no HUD; show epic finds, Endspurt, collection finds, the coolest bore heads and the
 * Moon; an emphatic English narrator; the drill starts slowly and gets ever faster, Endspurt on top.
 *
 * Music carries the speed-up: "Copper Rush" (144 BPM) from its first bar, then "Ember Engine" (168 BPM) from its
 * full-energy section when the Last Dash (the game's rush button) ignites.
 */
export const MUSIC = [
  { file: 'public/audio/music/play-b.ogg', bpm: 144, fromBar: 0, bars: 24 },
  { file: 'public/audio/music/deep-c.ogg', bpm: 168, fromBar: 18, bars: 24 }
]
export const barMs = (bpm) => 240_000 / bpm
export const PART_A_MS = MUSIC[0].bars * barMs(MUSIC[0].bpm) // 40.0 s
export const DURATION_MS = Math.round(PART_A_MS + MUSIC[1].bars * barMs(MUSIC[1].bpm)) // 74.3 s
/** The video time of bar `n` of part A or B. */
export const a = (n) => n * barMs(MUSIC[0].bpm)
export const b = (n) => PART_A_MS + n * barMs(MUSIC[1].bpm)

/**
 * Shots. `stage` is what the game is set to off camera (see _trailer.mjs); `beats` are [msIntoShot, action, ...args];
 * `sfx` are [msIntoShot, file in public/audio/sfx/miner, gainDb]. `speed` is [from, to] in the engine's units, and the
 * list climbs from shot to shot: that is the power curve the viewer sees.
 */
export const SHOTS = [
  { id: 'hook', from: a(0), caption: null,
    stage: { depth: 420, head: 'tunnel', speed: [8, 9], zoom: 1.35, rush: true, preroll: 100, finds: [['emerald', -2, 5, 9], ['diamonds', 1, 17]] },
    beats: [], sfx: [[0, 'rush', -4], [900, 'explode', -6], [2100, 'relic', -3]] },
  { id: 'surface', from: a(2), caption: null,
    stage: { surface: true, head: 'driller', speed: [1.4, 1.8], zoom: 1.0 },
    beats: [[1900, 'dive']], sfx: [[100, 'winch', -6], [1500, 'start', -4]] },
  { id: 'first-dig', from: a(4), caption: 'DIG!',
    stage: { depth: 6, head: 'driller', speed: [1.6, 2.2], zoom: 1.45, finds: [['coal', 0, 3], ['copper', 2, 8], ['coal', -3, 12]] },
    beats: [[2200, 'drop', 'copper', -2], [3600, 'drop', 'iron', 2]], sfx: [[300, 'break-soft', -6], [1900, 'pickup', -4], [3400, 'pickup', -4]] },
  { id: 'upgrades', from: a(7), caption: 'UPGRADE!',
    stage: { depth: 60, head: 'driller', speed: [2.6, 3.4], zoom: 1.4, finds: [['iron', -2, 4], ['silver', 2, 9]] },
    beats: [[1700, 'drop', 'silver', -3], [3000, 'drop', 'chest', 2]], sfx: [[0, 'buy', -4], [2400, 'pickup', -4], [4100, 'coin', -4]] },
  { id: 'magnet', from: a(10), caption: 'MAGNET HEAD',
    stage: { depth: 120, head: 'driller', speed: [3.4, 3.8], zoom: 1.4, finds: [['gold', 1, 6, 10], ['gold', -3, 10, 9]] },
    beats: [[350, 'head', 'magnet'], [1500, 'drop', 'gold', 3, { size: 10 }]], sfx: [[350, 'milestone', -3], [1200, 'pickup', -3], [2200, 'pickup', -3]] },
  { id: 'boom', from: a(12), caption: 'BOOM!',
    stage: { depth: 165, head: 'magnet', speed: [3.8, 4.4], zoom: 1.3, finds: [['gas', 0, 5, 4], ['gas', -3, 9, 4], ['amethyst', 2, 12, 9]] },
    beats: [], sfx: [[700, 'explode', -2], [1700, 'explode', -2]] },
  { id: 'laser', from: a(14), caption: 'LASER HEAD',
    stage: { depth: 300, head: 'magnet', speed: [4.4, 5], zoom: 1.3, finds: [['amethyst', -2, 6, 9], ['sapphire', 2, 11, 10]] },
    beats: [[300, 'head', 'laser']], sfx: [[300, 'milestone', -3], [600, 'sizzle', -4], [2000, 'pickup', -3]] },
  { id: 'finds', from: a(16), caption: 'RARE FINDS',
    stage: { depth: 220, head: 'driller', speed: [3.6, 4], zoom: 1.55, finds: [['relic:ammonite', 0, 3], ['relic:crown', -1, 5], ['relic:robot', 1, 7], ['time', 0, 9], ['chest', -2, 13]] },
    beats: [[1700, 'drop', 'chest', 2]], sfx: [[600, 'relic', -2], [1700, 'relic', -3], [2500, 'coin', -3]] },
  { id: 'town', from: a(18), caption: 'DWARF TOWN!',
    stage: { depth: 122, head: 'driller', speed: [4.5, 4.5], zoom: 1.15, town: true, townSpeed: 3.2, preroll: 100 },
    beats: [], sfx: [[600, 'town', -2], [1400, 'dwarf', -2], [2600, 'dwarf', -3], [3600, 'explode', -6]] },
  { id: 'blast', from: a(21), caption: 'FASTER!',
    stage: { depth: 350, head: 'blaster', speed: [5.5, 7], zoom: 1.25, finds: [['ruby', -2, 6, 10], ['ruby', 2, 14, 10], ['gas', 0, 20, 4]] },
    beats: [[2400, 'drop', 'emerald', -2, { size: 10 }]], sfx: [[900, 'explode', -4], [2900, 'explode', -4], [3600, 'rush', -6]] },
  { id: 'endspurt', from: b(0), caption: 'LAST DASH!',
    stage: { depth: 400, head: 'blaster', speed: [7, 8], zoom: 1.3, finds: [['emerald', 1, 8, 10], ['ruby', -3, 18, 10]] },
    beats: [[500, 'rush'], [1800, 'drop', 'diamond', 2, { size: 10 }]], sfx: [[500, 'rush', -1], [1500, 'jet', -5], [2800, 'explode', -4]] },
  { id: 'tunnel', from: b(3), caption: 'TUNNEL BORER',
    stage: { depth: 480, head: 'tunnel', speed: [8, 9], zoom: 1.2, rush: true, finds: [['emerald', -2, 6, 10], ['ruby', 2, 12, 10], ['emerald', 0, 18, 10]] },
    beats: [], sfx: [[0, 'jet', -5], [800, 'break-hard', -4], [1700, 'pickup', -3]] },
  { id: 'crusher', from: b(5), caption: 'CORE CRUSHER',
    stage: { depth: 560, head: 'crusher', speed: [9, 10], zoom: 1.1, rush: true, finds: [['diamond', -1, 6, 10], ['diamond', 2, 12, 10]] },
    beats: [], sfx: [[0, 'break-hard', -2], [900, 'explode', -4], [1800, 'relic', -4]] },
  { id: 'moon', from: b(7), caption: 'TO THE MOON!',
    stage: { surface: true, planet: 1, head: 'laser', speed: [4, 8], zoom: 1.0 },
    beats: [[1300, 'dive'], [1340, 'drop', 'moonstone', 0, { near: 3 }], [1900, 'drop', 'moonstone', -2, { near: 7, size: 9 }], [2600, 'drop', 'helium', 2, { size: 10 }]], sfx: [[0, 'zone', -3], [1400, 'pickup', -3], [2700, 'relic', -4]] },
  { id: 'head-magnet', from: b(10), caption: null,
    stage: { depth: 200, head: 'magnet', speed: [9, 9], zoom: 1.6, finds: [['gold', 0, 3, 10]] }, beats: [], sfx: [[0, 'milestone', -5]] },
  { id: 'head-laser', from: b(10.5), caption: null,
    stage: { depth: 300, head: 'laser', speed: [10, 10], zoom: 1.6, finds: [['sapphire', 0, 4, 10]] }, beats: [], sfx: [[0, 'sizzle', -5]] },
  { id: 'head-blast', from: b(11), caption: null,
    stage: { depth: 380, head: 'blaster', speed: [10, 10], zoom: 1.6, finds: [['ruby', 0, 3, 10], ['gas', 0, 7, 4]] }, beats: [], sfx: [[0, 'explode', -4]] },
  { id: 'head-tunnel', from: b(11.5), caption: null,
    stage: { depth: 450, head: 'tunnel', speed: [11, 11], zoom: 1.5, finds: [['emerald', 0, 3, 10]] }, beats: [], sfx: [[0, 'break-hard', -4]] },
  { id: 'so-close', from: b(12), caption: 'SO CLOSE...', capTop: true,
    stage: { depth: 320, head: 'driller', speed: [5, 5], zoom: 1.35, finds: [['gold', -2, 4]] },
    beats: [[900, 'soClose', 13]], sfx: [[900, 'fuel-low', -2], [2700, 'fuel-low', -2], [4300, 'winch', -4]] },
  { id: 'again', from: b(16), caption: 'ONE MORE RUN!',
    stage: { depth: null, head: 'driller', speed: [8, 9], zoom: 1.3 }, beats: [], sfx: [[0, 'start', -2]] },
  { id: 'finale', from: b(17), caption: 'DEEPER. FASTER.',
    stage: { depth: 700, head: 'tunnel', speed: [10, 13], zoom: 1.15, rush: true, finds: [['emerald', -2, 6, 10], ['diamond', 2, 16, 10], ['diamonds', 0, 34]] },
    beats: [[2600, 'drop', 'diamond', -3, { size: 10 }]], sfx: [[0, 'rush', -2], [1200, 'explode', -4], [3300, 'relic', 0], [3500, 'coin', -2]] },
  { id: 'outro', from: b(21), caption: 'SPEED MINER', logo: true,
    stage: { surface: true, head: 'driller', speed: [1.4, 1.4], zoom: 1.0 }, beats: [], sfx: [[0, 'milestone', -2]] }
]

/**
 * The narrator. `at` is the video time a line starts; `by` is when it must be over (the next picture needs the room).
 * About 2.3 words a second, with air between the lines.
 */
export const NARRATION = [
  { id: 'n01', at: a(0) + 300, by: a(2), text: 'What is waiting down there?' },
  { id: 'n02', at: a(2) + 200, by: a(4), text: 'One little miner. One hungry drill.' },
  { id: 'n03', at: a(4) + 300, by: a(7), text: 'It starts slow. A bit of coal. A bit of copper.' },
  { id: 'n04', at: a(7) + 200, by: a(10), text: 'But every haul buys more power, and every upgrade, more speed!' },
  { id: 'n05', at: a(10) + 300, by: a(14), text: 'Magnets that swallow gold! Gas pockets that go boom!' },
  { id: 'n06', at: a(14) + 300, by: a(18), text: 'Lasers that melt solid rock, and treasures nobody has ever seen!' },
  { id: 'n07', at: a(18) + 400, by: a(21), text: 'Even a town... that really did not expect you.' },
  { id: 'n08', at: a(21) + 300, by: b(0), text: 'Faster. Deeper. Faster!' },
  { id: 'n09', at: b(0) + 200, by: b(5), text: 'And when the tank runs low, hit the Last Dash, and fly!' },
  { id: 'n10', at: b(7) + 300, by: b(10), text: 'Drill to the core, then take your drill to the Moon!' },
  { id: 'n11', at: b(12) + 300, by: b(16), text: 'So close... You can see it shining...' },
  { id: 'n12', at: b(16) + 100, by: b(19), text: 'One more run!' },
  { id: 'n13', at: b(21) + 200, by: DURATION_MS - 600, text: 'Speed Miner. How deep can you go?' }
]
