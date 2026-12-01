// Alle Spielwerte an einer Stelle. Tiefe: 1 Kachel = 1 Meter.
// Anzeigenamen stehen in i18n.js (Schlüssel = id). en/de hier nur als Rückfall.

export const WORLD_W = 31;          // Spalten inkl. Randfels
export const WALL = 1;              // Randfels-Breite links/rechts
export const SPAWN_X = 15;          // Startspalte (unter dem Bohrturm)
export const CORE_DEPTH = 1000;     // Durchbruch zum Erdkern
export const MOON_DEPTH = 500;      // the first journey (Earth -> Moon) comes much sooner
/** The depth that opens the journey to the next planet. */
export const coreDepth = (prestige = 0) => (prestige > 0 ? CORE_DEPTH : MOON_DEPTH);
export const FIXED_DT = 1 / 60;     // feste Physik-Schrittweite (unabhängig von 60/144/165 Hz)

// Kacheltypen
export const T = {
  EMPTY: 0, SOLID: 1, HARD: 2, ORE: 3, FUEL: 4, GAS: 5, MAGMA: 6, RELIC: 7, WALL: 8, CHEST: 9, TIME: 10, TOWN: 11, JACKPOT: 12,
};

// Härte-Multiplikator je Typ (auf die Zonenhärte)
export const HP_MULT = {
  [T.SOLID]: 1, [T.HARD]: 7, [T.ORE]: 1.4, [T.FUEL]: 0.6, [T.GAS]: 0.7, [T.MAGMA]: 0.6, [T.RELIC]: 3, [T.CHEST]: 2, [T.TIME]: 3, [T.TOWN]: 0.5, [T.JACKPOT]: 1,
};

// shape: chunk/nugget = Brocken, prism = Kristallsäulen, gem = Brillantschliff, opal = schillernder Kiesel
export const ORES = [
  { id: 'coal',      en: 'Coal',         value: 4,     color: '#2a2a33', hi: '#7a7a8c', shape: 'chunk' },
  { id: 'copper',    en: 'Copper',       value: 11,    color: '#d4703a', hi: '#ffc08a', shape: 'nugget' },
  { id: 'iron',      en: 'Iron',         value: 30,    color: '#9c8f86', hi: '#efe4da', shape: 'nugget' },
  { id: 'silver',    en: 'Silver',       value: 75,    color: '#c3cfdc', hi: '#ffffff', shape: 'nugget' },
  { id: 'jade',      en: 'Jade',         value: 125,   color: '#2fb58a', hi: '#b8ffe2', shape: 'chunk', glow: '#4dffc0' },
  { id: 'gold',      en: 'Gold',         value: 190,   color: '#f0b429', hi: '#fff3a6', shape: 'nugget', glow: '#ffcc44' },
  { id: 'amethyst',  en: 'Amethyst',     value: 450,   color: '#9a5cff', hi: '#e6d2ff', shape: 'prism', glow: '#b07cff' },
  { id: 'sapphire',  en: 'Sapphire',     value: 820,   color: '#2f6bff', hi: '#bcd6ff', shape: 'gem', glow: '#5a8cff' },
  { id: 'ruby',      en: 'Ruby',         value: 1610,  color: '#e3213d', hi: '#ffa2ae', shape: 'gem', glow: '#ff3a55' },
  { id: 'emerald',   en: 'Emerald',      value: 3360,  color: '#18c46b', hi: '#b6ffd6', shape: 'prism', glow: '#2cff8e' },
  { id: 'opal',      en: 'Opal',         value: 5000,  color: '#f2ecff', hi: '#ffffff', shape: 'opal', glow: '#ffb8f0' },
  { id: 'platinum',  en: 'Platinum',     value: 6600,  color: '#d6e2ee', hi: '#ffffff', shape: 'nugget', glow: '#cfe8ff' },
  { id: 'diamond',   en: 'Diamond',      value: 9000,  color: '#aef0ff', hi: '#ffffff', shape: 'gem', glow: '#9fefff' },
  { id: 'corestone', en: 'Core Crystal', value: 20000, color: '#ffd23f', hi: '#fffbe0', shape: 'gem', glow: '#ffe066' },
  // Planeten-Erze (kommen nur auf ihrem Planeten vor)
  { id: 'moonstone', en: 'Moonstone',    value: 2500,  color: '#cfe0ff', hi: '#ffffff', shape: 'pearl', glow: '#bcd4ff' },
  { id: 'helium',    en: 'Helium-3 Crystal', value: 6000, color: '#5ff2ff', hi: '#e0fdff', shape: 'prism', glow: '#5ff2ff' },
  { id: 'marsice',   en: 'Mars Ice',     value: 4000,  color: '#e8f6ff', hi: '#ffffff', shape: 'chunk', glow: '#bfe9ff' },
  { id: 'marscrystal', en: 'Mars Crystal', value: 12000, color: '#ff6a3a', hi: '#ffd0b8', shape: 'gem', glow: '#ff7a4a' },
  { id: 'icepearl',  en: 'Ice Pearl',    value: 9000,  color: '#bfeaff', hi: '#ffffff', shape: 'pearl', glow: '#9fe6ff' },
  { id: 'frostite',  en: 'Frostite',     value: 22000, color: '#7fd8ff', hi: '#f0fbff', shape: 'prism', glow: '#7fd8ff' },
  { id: 'sunstone',  en: 'Sunstone',     value: 16000, color: '#ffb02e', hi: '#fff0b8', shape: 'nugget', glow: '#ffc04a' },
  { id: 'firegem',   en: 'Fire Gem',     value: 40000, color: '#ff3a1a', hi: '#ffd08a', shape: 'gem', glow: '#ff5a2a' },
];
export const ORE_INDEX = Object.fromEntries(ORES.map((o, i) => [o.id, i]));

// Zonen. ores: [id, Anteil der Kacheln]; caves: Anteil Höhlen; hard: Anteil Granit.
// dim: Faktor für die Dunkelheit (leuchtende Zonen sind heller)
export const ZONES = [
  { id: 'topsoil', en: 'Topsoil', start: 0, hp: 1,
    base: '#8b5a33', light: '#b07a4b', dark: '#5c3a1f', bg: '#2e1c10', speck: '#4a2c16',
    ores: [['coal', 0.065], ['copper', 0.035]], caves: 0.0, hard: 0.035, fuel: 0.0035, gas: 0.008, magma: 0,
    tint: 'rgba(255,190,120,0.05)', ambient: [110, 165] },
  { id: 'rock', en: 'Stone Layer', start: 90, hp: 3.4,
    base: '#6e6863', light: '#938b84', dark: '#47423e', bg: '#1f1c1b', speck: '#3a3532',
    ores: [['copper', 0.02], ['iron', 0.05], ['silver', 0.022]], caves: 0.06, hard: 0.05, fuel: 0.006, gas: 0.012, magma: 0,
    tint: 'rgba(160,180,210,0.05)', ambient: [87, 131] },
  { id: 'mushroom', en: 'Mushroom Caves', start: 180, hp: 6,
    base: '#2f4a4a', light: '#4f7270', dark: '#1a2c2c', bg: '#0c1717', speck: '#7dffd2',
    ores: [['iron', 0.02], ['silver', 0.025], ['jade', 0.035]], caves: 0.14, hard: 0.04, fuel: 0.0035, gas: 0.012, magma: 0,
    tint: 'rgba(80,255,200,0.06)', ambient: [98, 147], dim: 0.85 },
  { id: 'crystal', en: 'Crystal Caves', start: 280, hp: 10,
    base: '#3d3460', light: '#5b4d8a', dark: '#251f3d', bg: '#120e22', speck: '#7d68c9',
    ores: [['silver', 0.015], ['gold', 0.04], ['amethyst', 0.025]], caves: 0.15, hard: 0.05, fuel: 0.0035, gas: 0.005, magma: 0,
    tint: 'rgba(150,110,255,0.07)', ambient: [65, 98], dim: 0.85 },
  { id: 'ice', en: 'Frozen Layer', start: 390, hp: 19,
    base: '#5a7f9c', light: '#8fb6d2', dark: '#33506a', bg: '#101e2c', speck: '#e8f8ff',
    ores: [['gold', 0.018], ['sapphire', 0.035], ['amethyst', 0.01]], caves: 0.08, hard: 0.07, fuel: 0.0035, gas: 0.004, magma: 0,
    tint: 'rgba(180,230,255,0.07)', ambient: [82, 123], dim: 0.8 },
  { id: 'magma', en: 'Magma Layer', start: 500, hp: 30,
    base: '#5a2e26', light: '#86463a', dark: '#2e1410', bg: '#1a0806', speck: '#ff6a2a',
    ores: [['gold', 0.01], ['ruby', 0.035], ['emerald', 0.01]], caves: 0.08, hard: 0.06, fuel: 0.004, gas: 0.004, magma: 0.06,
    heat: 1.6, tint: 'rgba(255,80,30,0.08)', ambient: [55, 82] },
  { id: 'fossil', en: 'Fossil Beds', start: 610, hp: 51,
    base: '#8a7a5e', light: '#b5a47f', dark: '#54493a', bg: '#221c14', speck: '#f2e6c8',
    ores: [['ruby', 0.01], ['emerald', 0.03], ['opal', 0.02]], caves: 0.07, hard: 0.06, fuel: 0.004, gas: 0.005, magma: 0,
    tint: 'rgba(255,230,170,0.06)', ambient: [73, 110] },
  { id: 'meteorrock', en: 'Meteor Rock', start: 730, hp: 80,
    base: '#2e3242', light: '#4c5268', dark: '#191b26', bg: '#0a0b12', speck: '#7fd8ff',
    ores: [['emerald', 0.01], ['platinum', 0.035], ['diamond', 0.012]], caves: 0.07, hard: 0.08, fuel: 0.0045, gas: 0.004, magma: 0,
    tint: 'rgba(120,200,255,0.07)', ambient: [61, 92] },
  { id: 'core', en: 'Earth Core', start: 850, hp: 127,
    base: '#8a6a2c', light: '#c99a45', dark: '#4d3a18', bg: '#241806', speck: '#ffe27a',
    ores: [['diamond', 0.03], ['corestone', 0.014]], caves: 0.07, hard: 0.06, fuel: 0.0045, gas: 0.004, magma: 0.03,
    heat: 1.3, tint: 'rgba(255,210,90,0.08)', ambient: [73, 110] },
];

export function zoneIndexAt(depth) {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (depth >= ZONES[i].start) z = i;
  return z;
}

// Härte steigt innerhalb einer Zone sanft an, unterhalb des Kerns weiter.
export function hardnessAt(depth) {
  const zi = zoneIndexAt(depth);
  const z = ZONES[zi];
  const next = ZONES[zi + 1];
  if (!next) {
    const over = Math.max(0, depth - z.start);
    return z.hp * Math.pow(1.5, over / 150);
  }
  const f = (depth - z.start) / (next.start - z.start);
  return z.hp * Math.pow(next.hp / z.hp, f * 0.5);
}

// Fundstücke: 24 Stück in 4 Sets, je eins pro Tiefenband. Wert steigt mit der Tiefe.
export const SETS = ['prehistoric', 'treasure', 'workshop', 'cosmos', 'moon', 'mars', 'europa', 'pyra'];
const RELIC_LIST = [
  ['ammonite', 'prehistoric', 20, 70], ['coin', 'treasure', 40, 100], ['gear', 'workshop', 70, 140],
  ['fern', 'prehistoric', 100, 170], ['ring', 'treasure', 130, 200], ['pickaxe', 'workshop', 160, 240],
  ['trilobite', 'prehistoric', 200, 280], ['key', 'treasure', 230, 310], ['amber', 'cosmos', 260, 340],
  ['compass', 'workshop', 300, 380], ['geode', 'cosmos', 330, 420], ['sharktooth', 'prehistoric', 370, 450],
  ['goblet', 'treasure', 410, 490], ['lantern', 'workshop', 440, 530], ['tooth', 'prehistoric', 480, 560],
  ['meteor', 'cosmos', 520, 610], ['watch', 'treasure', 560, 650], ['radio', 'workshop', 600, 690],
  ['moonrock', 'cosmos', 640, 730], ['tusk', 'prehistoric', 690, 780], ['robot', 'workshop', 730, 820],
  ['crown', 'treasure', 780, 870], ['starshard', 'cosmos', 830, 920], ['heart', 'cosmos', 890, 990],
  // Planeten-Fundstücke: je 3 pro Planet (Set = Planet)
  ['flag', 'moon', 150, 350], ['probe', 'moon', 450, 650], ['helmet', 'moon', 750, 950],
  ['rover', 'mars', 150, 350], ['marsfossil', 'mars', 450, 650], ['redgeode', 'mars', 750, 950],
  ['shell', 'europa', 150, 350], ['fishfossil', 'europa', 450, 650], ['aurora', 'europa', 750, 950],
  ['emberorb', 'pyra', 150, 350], ['obsidian', 'pyra', 450, 650], ['planetcore', 'pyra', 750, 950],
];
const PLANET_SET = { moon: 'moon', mars: 'mars', europa: 'europa', pyra: 'pyra' };
export const RELICS = RELIC_LIST.map(([id, set, d0, d1], i) => ({ id, set, planet: PLANET_SET[set] || 'earth', d: [d0, d1], value: Math.round(300 * Math.pow(1.38, Math.min(i, 26)) / 10) * 10 }));
export const RELIC_BONUS = 0.04; // +4 % Erlös pro gefundenem Stück
export const SET_BONUS = 0.15;   // +15 % Erlös pro vollständigem Set

// room for ore in a first dive: 10 filled up about 20 s in, after which nothing picked up paid
export const CARGO_START = 24;

/** Extra drill power of the first levels: +10 % a level up to level 12, then fading back to 1 by level 24 (a fade over 6 levels left a plateau at 450-500 m: some players waited 10+ minutes for the Moon). */
export const DRILL_EARLY = { levels: 12, step: 0.1, fade: 12 };
export function drillEarly(L) {
  const E = DRILL_EARLY, top = 1 + E.step * E.levels;
  return L <= E.levels ? 1 + E.step * L : Math.max(1, top - (top - 1) * (L - E.levels) / E.fade);
}

export const UPGRADES = [
  // The first levels carry extra power (see drillEarly) and the first dives extra fuel: the hook of the first minutes
  // (magnet ~3-4 min, laser ~6-8 min; measured by scripts/sim/economy.mjs) without touching the late curve.
  { id: 'drill',  en: 'Drill Head', base: 40,  growth: 1.55, max: 70,
    value: L => 4.5 * Math.pow(1.19, L) * drillEarly(L), fmt: v => v.toFixed(v < 10 ? 1 : 0) },
  // Motor und Tank wachsen logarithmisch: große Sprünge am Anfang, später kleinere (Läufe bleiben unter ~100 s)
  { id: 'engine', en: 'Engine',     base: 30,  growth: 1.5,  max: 50,
    value: L => 3.8 + 2.4 * Math.log(1 + L / 3), fmt: v => v.toFixed(1) },
  { id: 'tank',   en: 'Fuel Tank',  base: 35,  growth: 1.48, max: 50,
    value: L => 36 + 34 * Math.log(1 + L / 3), fmt: v => v.toFixed(0) },
  { id: 'cargo',  en: 'Cargo Bay',  base: 30,  growth: 1.45, max: 70,
    value: L => CARGO_START + 4 * L, fmt: v => v.toFixed(0) },
  { id: 'rig',    en: 'Pump Rig',   base: 120, growth: 1.62, max: 50,
    value: L => (L === 0 ? 0 : 4 * Math.pow(1.55, L - 1)), fmt: v => fmtMoney(v) },
];

/** The first levels are the hook: they are priced on a ramp up to the full curve, which is untouched from `levels` on. */
export const EARLY_RAMP = { levels: 8, from: 0.35 };
export function upgradeCost(up, level) {
  const r = EARLY_RAMP, ramp = level >= r.levels ? 1 : r.from + (1 - r.from) * level / r.levels;
  return Math.round(up.base * Math.pow(up.growth, level) * ramp);
}

// Dauerhafte Upgrades für Kernsplitter (bleiben bei neuer Bohrstelle erhalten)
export const CORE_UPGRADES = [
  { id: 'pValue',   max: 20, cost: L => 3 + 2 * L, value: L => 1 + 0.25 * L, fmt: v => '+' + Math.round((v - 1) * 100) + '%' },
  { id: 'pPower',   max: 20, cost: L => 3 + 2 * L, value: L => 1 + 0.1 * L, fmt: v => '+' + Math.round((v - 1) * 100) + '%' },
  { id: 'pFuel',    max: 15, cost: L => 3 + 2 * L, value: L => 1 + 0.1 * L, fmt: v => '+' + Math.round((v - 1) * 100) + '%' },
  { id: 'pStart',   max: 10, cost: L => 2 + 2 * L, value: L => (L === 0 ? 0 : Math.round(150 * Math.pow(3, L))), fmt: v => fmtMoney(v) },
  { id: 'pOffline', max: 8,  cost: L => 2 + L, value: L => 8 + 2 * L, fmt: v => v + ' h' },
  { id: 'pRadar',   max: 5,  cost: L => 2 + L, value: L => 8 + 6 * L, fmt: v => v + ' m' },
];

// Bohrer-Lackierungen. unlock.t: always | depth | relics | sets | streak | prestige
// Skins: Grundfarbe, Akzentfarben (Kragen/Streifen/Rollen), Muster auf der Kabine, Spur beim Bohren, Leuchten.
// unlock.t: always | depth | relics | sets | streak | prestige | shards (= mit Kernsplittern kaufen)
export const SKINS = [
  { id: 'classic', body: null,      accent: null,                   pattern: null,      trail: null,      unlock: { t: 'always' } },
  { id: 'racer',   body: '#ff3b3b', accent: ['#ffffff', '#1a1a24'], pattern: 'stripes', trail: 'speed',   unlock: { t: 'depth', v: 150 } },
  { id: 'ocean',   body: '#2f9bff', accent: ['#bff4ff', '#0a3a6a'], pattern: 'waves',   trail: 'bubble',  unlock: { t: 'depth', v: 280 } },
  { id: 'mint',    body: '#3fe0a0', accent: ['#ffffff', '#1f7a58'], pattern: 'dots',    trail: 'bubble',  unlock: { t: 'relics', v: 6 } },
  { id: 'frost',   body: '#bfe9ff', accent: ['#ffffff', '#4a8ac0'], pattern: 'frost',   trail: 'snow',    unlock: { t: 'depth', v: 390 }, glow: '#bfe9ff' },
  { id: 'violet',  body: '#8a4dff', accent: ['#ffd23f', '#2a1060'], pattern: 'stars',   trail: 'star',    unlock: { t: 'streak', v: 3 } },
  { id: 'lava',    body: '#3a2420', accent: ['#ff7a1a', '#2a0c05'], pattern: 'cracks',  trail: 'flame',   unlock: { t: 'depth', v: 500 }, glow: '#ff6a1a' },
  { id: 'gold',    body: '#ffcf2e', accent: ['#fff3a6', '#8a5a00'], pattern: 'shine',   trail: 'sparkle', unlock: { t: 'streak', v: 7 }, glow: '#ffe066' },
  { id: 'neon',    body: '#1e1238', accent: ['#ff4fd8', '#1e1238'], pattern: 'neon',    trail: 'neon',    unlock: { t: 'sets', v: 2 }, glow: '#ff4fd8' },
  { id: 'carbon',  body: '#2a2d38', accent: ['#ff3b3b', '#15161c'], pattern: 'carbon',  trail: 'speed',   unlock: { t: 'prestige', v: 1 } },
  { id: 'diamond', body: '#9ff0ff', accent: ['#ffffff', '#3a8aa8'], pattern: 'facets',  trail: 'sparkle', unlock: { t: 'depth', v: 1000 }, glow: '#9ff0ff' },
  // Premium: mit Kernsplittern kaufen
  { id: 'camo',    body: '#5a6e3a', accent: ['#c9b27a', '#2a3018'], pattern: 'camo',    trail: null,      unlock: { t: 'shards', v: 10 } },
  { id: 'chrome',  body: '#c9d2dc', accent: ['#ffffff', '#3a3d4a'], pattern: 'chrome',  trail: 'sparkle', unlock: { t: 'shards', v: 15 } },
  { id: 'galaxy',  body: '#1a1240', accent: ['#9a6bff', '#0a0620'], pattern: 'galaxy',  trail: 'star',    unlock: { t: 'shards', v: 30 }, glow: '#9a6bff' },
  { id: 'rainbow', body: '#ff5a9a', accent: ['#ffffff', '#2a2833'], pattern: 'rainbow', trail: 'rainbow', unlock: { t: 'shards', v: 50 } },
];

// Landschaften: jede neue Bohrstelle liegt in der nächsten (zyklisch)
export const BIOMES = [
  { id: 'meadow', sky: ['#2f86e6', '#6cc0f7', '#c9ecff'], sun: true,
    hills: [['#b9d6f0', '#d9ecf8'], ['#8cc7a0', '#a8d8b4'], ['#6cc24a', '#4f9f36']], hillLine: 'rgba(37,95,23,0.6)',
    grass: ['#8ee24f', '#45a52c', '#255f17', '#6fcf3f', '#9be860'], trees: ['#3f9a3a', '#2f8a2a'], tree: 'round', flowers: true },
  { id: 'desert', sky: ['#3d8fe0', '#8ccdf5', '#ffe7b8'], sun: true,
    hills: [['#ecd2a8', '#f6e3c4'], ['#ddb07a', '#e9c592'], ['#cf9a5c', '#b9844a']], hillLine: 'rgba(120,70,20,0.55)',
    grass: ['#f2d391', '#dcae66', '#9a6a30', '#e8c27a', '#fbe2a8'], trees: ['#5aa04a', '#4a8f3c'], tree: 'cactus', flowers: false,
    topsoil: { base: '#c08a4e', light: '#dcae73', dark: '#8a5a2c', bg: '#3a2412', speck: '#a8743e' } },
  { id: 'glacier', sky: ['#4f86cc', '#a3cdef', '#eef8ff'], sun: true,
    hills: [['#e4f0fa', '#f6fbff'], ['#bcd8ee', '#d8ecf8'], ['#ffffff', '#d4e7f5']], hillLine: 'rgba(90,130,170,0.6)',
    grass: ['#ffffff', '#dceefa', '#6d8fa8', '#eef7ff', '#ffffff'], trees: ['#2f7a5a', '#25694c'], tree: 'pine', flowers: false,
    topsoil: { base: '#7d8fa0', light: '#a6b8c8', dark: '#4f6070', bg: '#1d2630', speck: '#5e7080' } },
  { id: 'volcano', sky: ['#4a2f66', '#c0627a', '#ffb37a'], sun: true,
    hills: [['#7a5468', '#94687a'], ['#4e3240', '#62404e'], ['#3a2a2a', '#261b1b']], hillLine: 'rgba(20,10,10,0.7)',
    grass: ['#8a7f78', '#5e5650', '#2a2320', '#77706a', '#a39a92'], trees: ['#4a3a34', '#3a2c28'], tree: 'dead', flowers: false,
    topsoil: { base: '#4a3a36', light: '#6e5852', dark: '#2c201d', bg: '#170f0d', speck: '#3a2c28' } },
  { id: 'moon', sky: ['#04050d', '#11142c', '#262b52'], sun: false,
    hills: [['#3e4152', '#4e5164'], ['#55586a', '#65687a'], ['#8a8d9c', '#6a6d7e']], hillLine: 'rgba(20,20,30,0.7)',
    grass: ['#b8bccb', '#8e92a2', '#3a3d4a', '#a5a9b8', '#d2d5e0'], trees: null, tree: 'none', flowers: false,
    topsoil: { base: '#6e7182', light: '#9a9eae', dark: '#43465a', bg: '#1a1c26', speck: '#55586a' } },
  { id: 'mars', sky: ['#7a3a2a', '#d07a50', '#f2c49a'], sun: true,
    hills: [['#c87a58', '#d89070'], ['#a8502e', '#b8603a'], ['#8a3a20', '#6e2c18']], hillLine: 'rgba(60,20,10,0.7)',
    grass: ['#d0704a', '#a8502e', '#5a2010', '#c06040', '#e08a60'], trees: ['#6a3a2a', '#5a2c20'], tree: 'rock', flowers: false,
    topsoil: { base: '#a8502e', light: '#c87050', dark: '#6e2c18', bg: '#2e120a', speck: '#8a3a20' } },
  { id: 'europa', sky: ['#05081a', '#101c3a', '#2a3e66'], sun: false, sky2: 'jupiter',
    hills: [['#9fc8e0', '#bfe0f0'], ['#7fb0d0', '#9fc8e0'], ['#e8f6ff', '#bfe0f0']], hillLine: 'rgba(40,80,120,0.7)',
    grass: ['#f2fbff', '#bfe0f0', '#5a88a8', '#ffffff', '#dff2ff'], trees: ['#9fd8f0', '#7fc0e0'], tree: 'ice', flowers: false,
    topsoil: { base: '#6a98b8', light: '#9cc4dc', dark: '#3e6a8a', bg: '#10202e', speck: '#c8ecff' } },
  { id: 'pyra', sky: ['#1a0406', '#5a1008', '#c0400e'], sun: false, sky2: 'redsun',
    hills: [['#4a1a14', '#5e2018'], ['#331210', '#401614'], ['#2a0e0c', '#1a0806']], hillLine: 'rgba(255,90,30,0.55)',
    grass: ['#4a3a36', '#2c201d', '#120806', '#5e4a44', '#ff7a2a'], trees: ['#2a1a16', '#1e1210'], tree: 'dead', flowers: false,
    topsoil: { base: '#3e2420', light: '#5e3a32', dark: '#1e0e0c', bg: '#100605', speck: '#ff6a2a' } },
];

// ---------- Planeten ----------
// Jede neue Bohrstelle führt zum nächsten Planeten. Nach Pyra beginnt eine neue Runde (Erde in anderer Landschaft).
// tint: Gesteinsfarben werden in diese Richtung verschoben; gravity: Fallbeschleunigung in Höhlen;
// valueMult/hpMult: Erzwert und Härte; ores: zusätzliche Erze [Zonenindex, Erz, Anteil]
export const PLANETS = [
  { id: 'earth',  biome: 'meadow', tint: null, tintAmt: 0, gravity: 1, valueMult: 1, hpMult: 1, ores: [], color: ['#3a8ee8', '#4fb04a'] },
  { id: 'moon',   biome: 'moon', tint: '#9aa0b4', tintAmt: 0.55, gravity: 0.45, valueMult: 1.4, hpMult: 1.3,
    ores: [[2, 'moonstone', 0.025], [5, 'moonstone', 0.02], [6, 'helium', 0.025], [8, 'helium', 0.02]], color: ['#c8ccd8', '#8a8e9e'] },
  { id: 'mars',   biome: 'mars', tint: '#c0502a', tintAmt: 0.45, gravity: 0.7, valueMult: 2, hpMult: 1.7,
    ores: [[1, 'marsice', 0.03], [4, 'marsice', 0.025], [6, 'marscrystal', 0.025], [8, 'marscrystal', 0.02]], color: ['#e0703a', '#8a3018'] },
  { id: 'europa', biome: 'europa', tint: '#7fc8ee', tintAmt: 0.45, gravity: 0.6, valueMult: 2.8, hpMult: 2.2,
    ores: [[2, 'icepearl', 0.03], [5, 'icepearl', 0.02], [6, 'frostite', 0.025], [8, 'frostite', 0.02]], color: ['#dff4ff', '#7fb6d6'] },
  { id: 'pyra',   biome: 'pyra', tint: '#ff4a1a', tintAmt: 0.35, gravity: 1.25, valueMult: 4, hpMult: 2.9,
    ores: [[2, 'sunstone', 0.03], [5, 'sunstone', 0.02], [6, 'firegem', 0.025], [8, 'firegem', 0.02]], color: ['#ff7a2a', '#7a1808'] },
];
const EARTH_BIOMES = ['meadow', 'desert', 'glacier', 'volcano'];
// Mit jeder Bohrstelle: Gestein härter (HP_GROWTH^n), Erze wertvoller (VALUE_GROWTH^n) – Härte wächst schneller,
// damit jeder Planet eine echte Herausforderung bleibt.
// Nach dem ersten Durchgang (5 Planeten) wächst beides flacher weiter, damit es keine Wand gibt.
export const PLANET_SCALE = { HP_GROWTH: 2.6, VALUE_GROWTH: 1.6, HP_LATE: 1.6, VALUE_LATE: 1.35, FIRST: 4 };
export function planetFor(prestigeCount) {
  const p = PLANETS[prestigeCount % PLANETS.length], S = PLANET_SCALE;
  const early = Math.min(prestigeCount, S.FIRST), late = Math.max(0, prestigeCount - S.FIRST);
  return { ...p, hpMult: Math.pow(S.HP_GROWTH, early) * Math.pow(S.HP_LATE, late), valueMult: Math.pow(S.VALUE_GROWTH, early) * Math.pow(S.VALUE_LATE, late) };
}
export function roundFor(prestigeCount) { return Math.floor(prestigeCount / PLANETS.length); }
export function biomeFor(prestigeCount) {
  const p = planetFor(prestigeCount);
  const id = p.id === 'earth' ? EARTH_BIOMES[roundFor(prestigeCount) % EARTH_BIOMES.length] : p.biome;
  return BIOMES.find(b => b.id === id) || BIOMES[0];
}

// ---------- Bergbau-Geräte ----------
// Dauerhaft gekauft (bleiben auf allen Planeten). price in Münzen, depth = nötiger Rekord.
// w: Breite (Kacheln), power/speed/fuel/cargo: Faktoren; magnet: Radius; laser: Reichweite; blast: Intervall (s)
export const MACHINES = [
  { id: 'driller', price: 0,      depth: 0,    w: 0.78, power: 1,   speed: 1,    fuel: 1,   cargo: 1 },
  { id: 'magnet',  price: 0,      depth: 220,  w: 0.78, power: 1.1, speed: 1,    fuel: 1,   cargo: 1.2, magnet: 2.6 },
  { id: 'tunnel',  price: 10000,  depth: 280,  w: 1.7,  power: 1.5, speed: 1.15, fuel: 1,   cargo: 1.3 },
  { id: 'laser',   price: 0,      depth: 320,  w: 0.78, power: 1.2, speed: 1.15, fuel: 1,   cargo: 1.2, laser: 5, hardDrain: 0.35 },
  { id: 'blaster', price: 0,      depth: 450,  w: 0.78, power: 1.3, speed: 1.05, fuel: 1.2, cargo: 1.3, blast: 3 },
  { id: 'crusher', price: 1e12,   depth: 500,  w: 2.6,  power: 2.2, speed: 1.2,  fuel: 1.2, cargo: 1.6, magnet: 1.8 },
];

// Tagesbelohnung (7-Tage-Serie) und tägliche Aufträge
export const DAILY_MULT = [1, 1.5, 2, 2.5, 3, 4, 6];
export const QUEST_TYPES = ['ore', 'depth', 'runs', 'fuel', 'gas', 'combo', 'earn'];

export const COMBO_WINDOW = 1.4;     // Sekunden zwischen Funden für Combo
export const COMBO_STEP = 0.1;       // +10 % pro Combo-Stufe
export const COMBO_MAX = 10;
export const FUEL_CAN = 0.15;        // Kanister füllt 15 % des Tanks
// Rich pockets off the drill's straight-down column: the reason to steer. Part of the world itself (never planted ahead of
// the drill), so they scroll into view from the bottom edge like any rock.
export const POCKETS = {
  from: 10,       // first row (m)
  band: 11,       // one band of this many rows holds at least one pocket next to the shaft
  spacing: 8,     // columns between pocket lanes; the lanes sit at ±4, ±12, … from the spawn column
  radius: 1.35,   // tiles
  chance: 0.15,   // for each lane further out
  // per zone (Topsoil, Stone, Mushroom Caves): [common ore, rich ore, share of rich]. A pocket tile averages 5–10 × coal.
  mix: [['copper', 'iron', 0.5], ['iron', 'silver', 0.2], ['iron', 'silver', 0.2]],
};

// A gas bubble burns a share of the tank and ruins the ore its blast reaches: worth steering around.
export const GAS = { fuelShare: 0.2, minSeconds: 4 };
export const MAGMA_FUEL_COST = 2.5;  // Magma-Kachel kostet Sprit
export const OFFLINE_CAP_H = 8;      // Offline-Ertrag max. Stunden (Grundwert, Kern-Upgrade erhöht)
export const MILESTONE_STEP = 50;    // Tiefenrekord-Bonus alle 50 m
// One-time chests through the Frozen Layer, where records used to stall for 10 minutes and more: paid with the depth
// bonus the first time a record passes each mark.
export const DEEP_CHESTS = [375, 400, 425, 450, 475];
export const DEEP_CHEST_VALUE = 6000;
export const PRESTIGE_BONUS = 0.5;   // +50 % Erlös je neue Bohrstelle (zusätzlich Kernsplitter)

export function fmtMoney(v) {
  v = Math.floor(v);
  if (v < 10000) return String(v);
  const units = ['K', 'M', 'B', 'T', 'Q'];
  let u = -1;
  while (v >= 1000 && u < units.length - 1) { v /= 1000; u++; }
  return (v < 100 ? v.toFixed(1) : v.toFixed(0)).replace(/\.0$/, '') + units[u];
}
