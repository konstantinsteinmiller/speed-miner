/**
 * The Speed Miner production art manifest: every sheet, its prompt, and the sprite name of every drawing on it.
 * Style A "Toy Diorama Gouache" (owner's pick, 2026-11-29). Prompts are text-only (the account refuses attachments).
 *
 *   node scripts/art/miner/paint.mjs            # paint what is missing
 *   node scripts/art/miner/slice.mjs            # cut every painted sheet into public/images/art/<kind>/<name>.webp
 */
import { STYLES } from '../../../art-styles/miner-tools/styles.mjs'

export const OUT_DIR = 'public/images/art'
export const INDEX_FILE = 'src/game/miner/art-index.json'
export const PAINTED_DIR = 'art-sheets/painted'

const STYLE = STYLES.gouache.block

const BG = `BACKGROUND - read this first. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF (red 255, green 0, blue 255), edge to edge, like a green screen. Not pink, not mauve. Never transparent or a checkerboard, never white, never a card or rectangle behind a drawing. No ground shadow, no vignette, no gradient, no glow spreading into the magenta. The artwork itself contains NO magenta, hot pink or purple-pink.`

const NO_TEXT = `NO TEXT anywhere: no captions, labels, numbers, names, watermark, frames, borders or divider lines.`

// a leading "TITLE:" invites the painter to letter it above the drawing
const plain = (d) => d.replace(/^[A-Z0-9' -]+:\s*/, '').replace(/^./, (c) => c.toLowerCase())

const grid = (cols, rows, items) => `WHAT COMES BACK: ONE picture holding exactly ${items.length} separate drawings in a strict ${cols} x ${rows} grid (${cols} columns, ${rows} rows), read left to right, top to bottom. Every drawing is centred in its own cell, roughly the same size, with a wide magenta gap to its neighbours; nothing touches or overlaps another drawing or the picture edge.

THE ${items.length} DRAWINGS, in reading order:
${items.map(([, d], i) => `${i + 1}. ${plain(d)}`).join('\n')}

The numbered list only tells you WHAT to paint and in which order. Never write those words, titles or numbers into the picture.`

const sheet = ({ id, kind, cols, rows, items, intro, aspect = 'landscape 16:9, 1376 x 768 pixels', maxH = 256, extra = '', keepText = false, upscale = 0 }) => ({
  id, kind, maxH, keepText, upscale, mode: 'grid',
  rows: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => items[r * cols + c]?.[0] ?? null)),
  captions: false,
  prompt: [intro, grid(cols, rows, items), STYLE, extra, BG, NO_TEXT,
    `BEFORE YOU CALL IT DONE: count the drawings (exactly ${items.length}), check there is no text, check nothing is cut off. OUTPUT: one image, ${aspect}.`].filter(Boolean).join('\n\n')
})

const texture = (id, name, what) => ({
  id, kind: 'ground', mode: 'texture', name, maxW: 1024,
  prompt: [
    `WHAT COMES BACK: ONE square 1024 x 1024 SEAMLESS GAME TEXTURE that fills the ENTIRE picture edge to edge: the cross-section of solid underground material seen flat from the front, as in a 2D digging game: ${what}`,
    `It must tile: the detail is spread EVENLY over the whole square, no centre of interest, no large single object, no border, no vignette, no frame, no lighting gradient from one side to the other, no sky, no surface, no characters, no ore crystals bigger than a pebble (collectibles are drawn separately on top).`,
    `It is a BACKGROUND that collectible gems are drawn on top of: keep contrast LOW and calm, soft brush mottling and a FEW small pebbles, details about 3 to 8 percent of the picture width.`,
    `STRICTLY ONE COLOUR FAMILY: every pebble, crack and fleck is only a slightly lighter or darker shade of the base material. NO blue, green, yellow, orange or red coloured stones, NO gems, nothing that looks collectable (unless the description above names it).`,
    `COMPLETELY EVEN LIGHT: the same brightness in every corner; no light spot, no sun glow, no bright or dark corner, no gradient.`,
    STYLE.replace(/- Line:.*\n/, '- Line: only the small pebbles and cracks carry a thin soft dark outline; the base material has none.\n'),
    NO_TEXT
  ].join('\n\n')
})

const PLAYER = `GAME CONTEXT: "Speed Miner", a cheerful digging game. The player is a small chunky DRILL CAPSULE that drills straight DOWN. It is built from separate toy-like parts that the game assembles and animates, so each part is drawn alone. Flat FRONT view, perfectly upright and left-right symmetrical, no perspective.`

export const SHEETS = [
  sheet({
    id: 'rig', kind: 'rig', cols: 4, rows: 1, maxH: 384,
    intro: PLAYER,
    items: [
      ['hull', 'THE CAPSULE HULL: a chubby upright rounded capsule body, slightly wider at the bottom, sunny orange-yellow painted metal with a few big rivets, a short stubby antenna on top, and in its middle one LARGE EMPTY round porthole opening: just a thick metal ring with a flat dark navy inside. No miner, no vents, no drill.'],
      ['window', 'THE PORTHOLE WINDOW alone, a perfect circle: a thick riveted brass ring with light blue glass, and behind the glass a cute smiling miner face with a yellow hard-hat with a lamp, one glass highlight.'],
      ['vent', 'ONE PNEUMATIC SIDE THRUSTER VENT alone, for the LEFT side of the capsule: a short chunky grey steel nozzle pointing to the LEFT, with a round mounting flange on its right side, two ribbed bellows rings and a dark opening on the left end. No steam or smoke.'],
      ['deck', 'THE DRILL PLATFORM alone: a wide, flat, sturdy steel deck seen from the front, much wider than tall (about 3 to 1), with a yellow-and-black hazard stripe along its front, two small round gears at the ends and a round mounting socket under its middle. No drill bit, no capsule.']
    ]
  }),
  sheet({
    id: 'heads', kind: 'head', cols: 3, rows: 2, maxH: 320, aspect: 'landscape 3:2, 1264 x 843 pixels',
    intro: `${PLAYER}\nThis sheet holds the SIX interchangeable DRILL HEADS that mount under the platform. Every head has a short flat round mounting collar at its TOP and points STRAIGHT DOWN.`,
    items: [
      ['driller', 'STANDARD DRILL: one big silver-steel spiral cone, tip pointing down.'],
      ['tunnel', 'TUNNEL BORER: two fat orange-and-steel spiral cones side by side under one wide collar, noticeably wider than the standard drill.'],
      ['magnet', 'MAGNET DRILL: a spiral cone with a big red horseshoe magnet with silver pole tips wrapped around its collar.'],
      ['laser', 'LASER DRILL: a slim steel cone ending in a bright turquoise crystal lens at the tip, with two coils around it.'],
      ['blaster', 'BLAST DRILL: a stout cone with a ring of red dynamite sticks and short fuses strapped around the collar.'],
      ['crusher', 'CORE CRUSHER: a very wide, heavy triple-cone drill of dark steel with gold bands, three spiral cones side by side, the middle one largest.']
    ]
  }),
  sheet({
    id: 'ores-a', kind: 'ore', cols: 4, rows: 2,
    intro: 'ORE AND GEM CLUSTERS for a 2D digging game: each is one compact cluster of three chunks that touch each other, readable at 48 pixels, each with its own unmistakable colour and shape. ONLY the chunks themselves: absolutely NO stone slab, rock base, plate, disc or shadow behind or under them. EXACTLY EIGHT clusters in TWO rows of FOUR, not twelve.',
    items: [['coal', 'COAL: three matte black-blue angular lumps.'], ['copper', 'COPPER: rounded warm orange-brown nuggets.'], ['iron', 'IRON: grey-beige rough nuggets with rusty spots.'], ['silver', 'SILVER: bright cool white-grey nuggets.'],
      ['jade', 'JADE: smooth sea-green stone chunks.'], ['gold', 'GOLD: fat shiny yellow nuggets.'], ['amethyst', 'AMETHYST: a cluster of violet-blue pointed crystal prisms (blue-violet, never pink).'], ['sapphire', 'SAPPHIRE: a cut deep-blue gem with two small ones.']]
  }),
  sheet({
    id: 'ores-b', kind: 'ore', cols: 4, rows: 2,
    intro: 'ORE AND GEM CLUSTERS for a 2D digging game: each is one compact cluster, readable at 48 pixels, each with its own unmistakable colour and shape.',
    items: [['ruby', 'RUBY: a cut crimson-red gem with two small ones.'], ['emerald', 'EMERALD: tall rich-green crystal prisms.'], ['opal', 'OPAL: smooth cream pebbles with soft blue, green and orange flecks.'], ['platinum', 'PLATINUM: very pale silvery-blue polished nuggets.'],
      ['diamond', 'DIAMOND: a big brilliant-cut icy white-cyan diamond with two small ones.'], ['corestone', 'CORE CRYSTAL: a glowing golden crystal star cluster.'], ['moonstone', 'MOONSTONE: pale blue-white pearly round stones.'], ['helium', 'HELIUM CRYSTAL: bright turquoise-cyan hexagonal prisms.']]
  }),
  sheet({
    id: 'ores-c', kind: 'ore', cols: 3, rows: 2, aspect: 'landscape 3:2, 1264 x 843 pixels',
    intro: 'ALIEN-PLANET ORE CLUSTERS for a 2D digging game: each is one compact cluster, readable at 48 pixels.',
    items: [['marsice', 'MARS ICE: chunky white ice blocks with pale blue shadows.'], ['marscrystal', 'MARS CRYSTAL: orange-red cut crystals.'], ['icepearl', 'ICE PEARL: round pale sky-blue pearls.'],
      ['frostite', 'FROSTITE: sharp mid-blue frosty crystal spikes.'], ['sunstone', 'SUNSTONE: warm amber-orange glowing nuggets.'], ['firegem', 'FIRE GEM: a cut red-orange gem with a yellow core.']]
  }),
  sheet({
    id: 'blocks', kind: 'block', cols: 3, rows: 2, aspect: 'landscape 3:2, 1264 x 843 pixels',
    intro: 'SPECIAL BLOCKS for a 2D digging game, each one square-ish and compact, readable at 48 pixels.',
    items: [['boulder', 'HARD ROCK: one big grey faceted boulder, heavy and tough, with a few cracks.'], ['fuel', 'FUEL CAN: a red jerry can with a yellow cap.'], ['gas', 'GAS POCKET: a bulging bubble cluster of sickly yellow-green gas with a few small bubbles (warning feel).'],
      ['magma', 'MAGMA BLOB: a glowing orange-yellow lava lump with a dark crust.'], ['chest', 'TREASURE CHEST: a closed wooden chest with gold bands.'], ['bedrock', 'BEDROCK BLOCK: a very dark, dense charcoal rock block.']]
  }),
  sheet({
    id: 'surface', kind: 'surface', cols: 3, rows: 2, maxH: 512, aspect: 'landscape 3:2, 1264 x 843 pixels',
    intro: 'SURFACE SCENERY for the mining base of a 2D digging game, flat side view, each object complete and standing on a flat bottom edge (no ground drawn under it).',
    items: [[null, 'THE WORKSHOP: a cosy barn-red mining workshop with a dark pitched roof, a rolling garage door, one window and an EMPTY plain yellow sign board above the door (no letters).'],
      [null, 'THE DERRICK: a tall narrow wooden-and-steel winch tower, open lattice you can see through, with a pulley wheel and a small red flag on top, about twice as tall as wide.'],
      ['sign', 'A yellow triangular warning sign with a black exclamation mark on a wooden post.'],
      ['barrels', 'Two small steel barrels, one blue and one red, side by side.'],
      ['cloud', 'One fluffy soft white cloud.'],
      ['bush', 'One round leafy green bush with a few tiny flowers.']]
  }),
  texture('ground-topsoil', 'topsoil', 'warm brown garden soil (#8b5a33) with small tan pebbles and a few thin root hairs.'),
  texture('ground-rock', 'rock', 'grey-brown layered stone (#6e6863) with flat strata lines and small rounded stones.'),
  texture('ground-mushroom', 'mushroom', 'dark teal damp cave ROCK (#2f4a4a) deep underground: wet soft sheen patches, fine cracks and a few small teal-grey pebbles. Absolutely NO mushrooms, NO plants, NO grass, NO roots, nothing that grows.'),
  texture('ground-crystal', 'crystal', 'deep indigo-violet cave rock (#3d3460) with tiny glinting crystal slivers (no pink).'),
  texture('ground-ice', 'ice', 'frozen steel-blue ground (#5a7f9c) with thin white frost cracks and ice chips.'),
  texture('ground-magma', 'magma', 'dark red-brown volcanic rock (#5a2e26) with thin glowing orange veins.'),
  texture('ground-fossil', 'fossil', 'sandy ochre-grey sediment (#8a7a5e) with small pale shell and bone fragments.'),
  texture('ground-meteorrock', 'meteorrock', 'very dark blue-slate meteor stone (#2e3242) with small dimples and a few pale blue flecks.'),
  texture('ground-core', 'core', 'burnished golden-bronze deep-earth metal rock (#8a6a2c) with bright gold veins.'),
  sheet({
    id: 'relics-a', kind: 'relic', cols: 4, rows: 3, aspect: 'landscape 4:3, 1200 x 896 pixels',
    intro: 'COLLECTIBLE RELIC ICONS for a 2D digging game, one object each, readable at 48 pixels.',
    items: [['ammonite', 'a spiral ammonite fossil'], ['coin', 'an ancient bronze coin with a square hole, decorated only with simple dots and rings, absolutely no letters or writing'], ['gear', 'a rusty gear wheel'], ['fern', 'a fern leaf fossil in a stone slab'], ['ring', 'a golden ring with a green stone'], ['pickaxe', 'an old pickaxe'], ['trilobite', 'a trilobite fossil'], ['key', 'an ornate old key'], ['amber', 'an amber drop with an insect inside'], ['compass', 'a brass compass'], ['geode', 'a cracked-open geode with violet-blue crystals'], ['sharktooth', 'a large shark tooth']]
  }),
  sheet({
    id: 'relics-b', kind: 'relic', cols: 4, rows: 3, aspect: 'landscape 4:3, 1200 x 896 pixels',
    intro: 'COLLECTIBLE RELIC ICONS for a 2D digging game, one object each, readable at 48 pixels.',
    items: [['goblet', 'a golden goblet'], ['lantern', 'an old mining lantern'], ['tooth', 'a curved dinosaur tooth'], ['meteor', 'a small dark meteorite with glowing cracks'], ['watch', 'a golden pocket watch'], ['radio', 'a vintage radio'], ['moonrock', 'a pale cratered moon rock'], ['tusk', 'a curved mammoth tusk'], ['robot', 'a small tin toy robot'], ['crown', 'a golden crown with red gems'], ['starshard', 'a glowing yellow star shard'], ['heart', 'a heart-shaped red crystal']]
  }),
  sheet({
    id: 'relics-c', kind: 'relic', cols: 4, rows: 3, aspect: 'landscape 4:3, 1200 x 896 pixels',
    intro: 'SPACE RELIC ICONS for a 2D digging game, one object each, readable at 48 pixels.',
    items: [['flag', 'an old tattered flag on a short pole (plain stripes, no letters)'], ['probe', 'a small space probe with solar panels'], ['helmet', 'an astronaut helmet'], ['rover', 'a rover wheel'], ['marsfossil', 'a reddish alien fossil'], ['redgeode', 'a red geode cut open'], ['shell', 'a blue alien sea shell'], ['fishfossil', 'a fish skeleton fossil in ice-blue stone'], ['aurora', 'a stone shimmering green and blue'], ['emberorb', 'a glowing ember orb'], ['obsidian', 'a black obsidian shard'], ['planetcore', 'a small glowing planet core sphere with golden cracks']]
  }),
  // the painter returned a 4 x 3 board with extras; the cells we use are named, the rest are skipped
  sheet({
    id: 'icons', kind: 'icon', cols: 4, rows: 3,
    intro: 'UI ICONS for the upgrade shop of a digging game, one object each, bold and simple, readable at 40 pixels.',
    items: [['drill', 'a drill head cone'], ['engine', 'a chunky orange engine block with a lightning bolt'], ['tank', 'a red fuel tank canister'], ['cargo', 'a wooden cargo crate with a blue gem on top'], [null, 'a green rock'], ['rig', 'a small oil pumpjack'], [null, 'a pale pumpjack'], ['shard', 'a bright turquoise core shard crystal'], [null, 'a blue crystal'], ['gift', 'a wrapped yellow gift box with a red ribbon'], [null, 'a gift box'], ['book', 'a brown collector album with a gem on its cover']]
  }),
  sheet({
    id: 'ui', kind: 'ui', cols: 3, rows: 3, maxH: 320, aspect: 'square, 1024 x 1024 pixels',
    intro: 'A GAME UI KIT in the same toy-wood style: BLANK interface pieces that the game stretches and writes on. Every piece is flat front view, perfectly straight and left-right symmetrical, its middle completely PLAIN (no text, no icons, no ornaments in the middle) so it can be stretched; decoration only near the corners.',
    items: [['panel', 'A large SQUARE window panel: a warm cream paper-wood centre with a thick chunky brown wooden frame and four round brass corner bolts.'],
      ['card', 'A SQUARE row card: light tan parchment with a thin darker wooden edge and rounded corners.'],
      [null, 'A WIDE title banner (3 to 1): a barn-red cloth ribbon with folded ends and a gold trim.'],
      ['btn-gold', 'A WIDE button (3 to 1) of sunny-yellow painted wood, rounded, with a darker orange lower edge.'],
      ['btn-green', 'A WIDE button (3 to 1) of meadow-green painted wood, rounded, with a darker green lower edge.'],
      ['btn-blue', 'A WIDE button (3 to 1) of sky-blue painted wood, rounded, with a darker blue lower edge.'],
      ['pill', 'A WIDE pill-shaped counter plate (3 to 1) of dark brown wood with a brass rim.'],
      ['track', 'A VERY WIDE thin empty progress bar trough (7 to 1): dark inset wood with a brass rim.'],
      ['close', 'A small SQUARE barn-red round button with a cream X on it.']]
  }),
  sheet({
    id: 'logo', kind: 'brand', cols: 1, rows: 1, maxH: 400, keepText: true,
    intro: 'THE GAME LOGO.',
    items: [['logo', 'the words "SPEED MINER" as a bold chunky game-title lockup, stacked in two lines, spelled exactly S-P-E-E-D M-I-N-E-R, sunny yellow and cream letters with a thick dark-brown outline, a small spiral drill-bit emblem and a few speed lines integrated']],
    extra: 'The lettering SPEED MINER is the ONLY text in the picture (this overrides the no-text rule below for these two words only).'
  })
]

// ── store art: full-bleed paintings, no text (the painted logo is composited by covers.mjs) ──
const HERO = 'THE HERO (the same character everywhere): a chubby upright orange-yellow drill capsule with brass rivets and a short antenna, a round brass porthole showing a cute smiling miner in a yellow hard-hat with a lamp, one short grey pneumatic vent on each side, a flat steel platform with a yellow-black hazard stripe under it, and a big silver spiral drill bit pointing down.'
const plate = (id, aspect, layout) => ({
  id, kind: 'promo', mode: 'plate', rows: [],
  prompt: [
    `WHAT COMES BACK: ONE full-bleed painted game cover illustration, ${aspect}, edge to edge, no frame.`,
    HERO,
    `THE SCENE: a thrilling underground cut-away. The hero drills DOWN at full speed through colourful rock layers, rocks and dirt bursting outward, steam from its side vents, the miner laughing. Around it big glowing gems and gold nuggets (ruby, sapphire, emerald, diamond, gold) fly toward the viewer, a treasure chest half uncovered. Warm light from the gems, high contrast, one clear focal point.`,
    layout,
    STYLE,
    'NO TEXT of any kind: no title, no letters, no numbers, no watermark, no UI.'
  ].join('\n\n')
})
SHEETS.push(
  plate('cover-landscape', 'landscape 16:9, 1376 x 768 pixels', 'LAYOUT: the hero large, right of centre, seen slightly from below; the LEFT THIRD stays calmer (darker rock, few details) so a logo can be placed there.'),
  plate('cover-portrait', 'portrait 2:3, 848 x 1264 pixels', 'LAYOUT: the hero large in the lower two thirds, centred; the TOP QUARTER stays calmer (sky-lit soil, few details) so a logo can be placed there.'),
  plate('cover-square', 'square 1:1, 1024 x 1024 pixels', 'LAYOUT: the hero large and centred, filling most of the picture; the top fifth stays calmer so a logo can be placed there.'),
  plate('app-icon', 'square 1:1, 1024 x 1024 pixels', 'LAYOUT: an APP ICON: a very close, very large view of just the hero (porthole face and drill), centred and filling the square, a simple warm radial background with a few gems. Bold and readable at 48 pixels.')
)

// ── surface at high resolution (2026-11-29: the first derrick was soft, the pumpjack / grass / background unpainted) ──
const SURF = 'SURFACE SCENERY for the mining base of a cheerful 2D digging game, flat side view, square on, each object complete.'
const strip = (id, what) => ({
  id, kind: 'surface', mode: 'strip', name: id, rows: [],
  prompt: [
    `WHAT COMES BACK: ONE wide landscape picture, 1376 x 768 pixels (16:9), holding a single horizontal PARALLAX LAYER for a 2D side-scrolling game that runs across the WHOLE width from the left edge to the right edge: ${what}`,
    'The layer is attached to the BOTTOM edge of the picture and fills it solidly there; everything ABOVE the layer silhouette is flat magenta. The left and right ends look alike (same height), no large single landmark.',
    STYLE, BG, NO_TEXT
  ].join('\n\n')
})
SHEETS.push(
  sheet({ id: 'derrick', kind: 'surface', cols: 1, rows: 1, maxH: 1100, upscale: 2, aspect: 'portrait 2:3, 848 x 1264 pixels', intro: SURF,
    items: [['derrick2', 'on the flat pure magenta ground itself (NO card, panel or rectangle of any other colour behind it, the magenta also shows through the gaps of the lattice): a tall narrow wooden-and-steel winch tower, open lattice you can see through, standing on a thick wooden base beam, with a flat wooden platform at the very top carrying two short iron bracket posts. NO wheel, NO pulley, NO rope, NO cable anywhere. About twice as tall as wide.']] }),
  sheet({ id: 'workshop', kind: 'surface', cols: 1, rows: 1, maxH: 1000, upscale: 1.7, aspect: 'square 1:1, 1024 x 1024 pixels', intro: SURF,
    items: [['workshop2', 'drawn VERY LARGE, filling 95 percent of the picture width and height, with crisp hard edges: a cosy barn-red mining workshop seen from the front with a dark pitched roof, a rolling garage door, one window, and an EMPTY plain yellow sign board above the door (no letters).']] }),
  sheet({ id: 'machines', kind: 'surface', cols: 4, rows: 2, maxH: 480, intro: `${SURF} These are separate parts of machines that the game animates, plus two button icons.`,
    items: [
      ['wheel', 'one iron pulley wheel seen exactly face-on: perfectly circular, six spokes, a brass hub, a grooved rim. Nothing else.'],
      [null, 'one plain blue steel oil barrel standing upright, no markings.'],
      [null, 'the STAND of an oil pumpjack only: a steel A-frame with a pivot bolt at its tip on a flat dark base plate. NO beam, NO head.'],
      [null, 'the WALKING BEAM of an oil pumpjack only: one long horizontal orange steel beam, perfectly level, with the curved yellow horse head at its LEFT end and a pivot hole in the middle. NO stand, NO legs.'],
      [null, 'a dark round motor flywheel seen face-on with one orange crank spoke and a counterweight.'],
      // (painted on its own sheet since: 'boost-engine' below)
      [null, 'a bold button icon: a wrapped gift box with a blazing yellow lightning bolt bursting out of it.'],
      ['turbo', 'a bold button icon: two chunky orange fast-forward arrowheads pointing right with speed lines and a small flame.'],
      ['flag', 'a small red pennant flag on a short pole, fluttering to the right.']
    ] }),
  // the free +60 % speed boost button: a speed engine
  sheet({ id: 'boost-engine', kind: 'surface', cols: 1, rows: 1, maxH: 256, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE game button icon for a cheerful 2D digging game, seen slightly from the side, big and simple so it reads at 48 pixels.',
    items: [['boost', 'a chunky roaring SPEED ENGINE, a compact toy-like V motor block in warm orange and steel with brass rivets, two fat shiny exhaust pipes blasting big orange-yellow flames out to the LEFT, a bold yellow lightning bolt on its front, three short white speed lines behind it; it leans forward to the right as if racing off. NOT a gift box, no wheels, no vehicle around it.']] }),
  strip('hills-far', 'soft, hazy, pale blue-green DISTANT mountain range with gentle snow-tipped peaks, low contrast, painted without outlines, filling the lower THREE QUARTERS of the picture with large, finely detailed peaks, forests and valleys down to the very bottom edge. ONLY far landscape: no foreground objects, no characters, no faces, no blobs, no buildings, nothing with a dark outline.'),
  strip('hills-near', 'rounded meadow-green hills with bushes and small round trees, a few fence posts, warm light, filling the lower THREE QUARTERS of the picture with large, finely detailed shapes down to the very bottom edge. Greens, browns and cream only, no blue objects. NOTHING with a face or eyes, no characters, no buildings.'),
  strip('grass', 'a thick strip of lush meadow grass seen from the side as the top edge of the soil: short grass blades and a few tiny flowers on top, a thick green turf lip, a thin scalloped brown soil edge underneath. The strip is about one quarter of the picture height and sits at the bottom.'),
  { id: 'sky', kind: 'surface', mode: 'backdrop', name: 'sky', maxW: 1600, rows: [],
    prompt: ['WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9), of ONLY a cheerful daytime SKY for a 2D game backdrop: a smooth vertical gradient from deeper sky blue at the top to pale warm blue at the bottom, soft visible brush strokes, one warm soft sun glow in the upper right. NO clouds, NO ground, NO hills, NO objects.', STYLE.replace(/- Line:.*\n/, ''), NO_TEXT].join('\n\n') }
)

// the stand alone: the first return painted a whole pumpjack
SHEETS.push(sheet({ id: 'pumpstand', kind: 'surface', cols: 1, rows: 1, maxH: 420, aspect: 'square 1:1, 1024 x 1024 pixels', intro: SURF,
  items: [[null, 'ONLY a simple steel A-FRAME SUPPORT, shaped like the capital letter A: two slanted grey steel legs with two cross braces, one round pivot bolt at the very top tip, standing on a flat dark base plate. It is the bare stand of a machine: ABSOLUTELY NO horizontal beam, NO arm, NO horse head, NO rod, NO rope, NO wheel on it. Nothing sticks out to either side at the top.']] }))

// the pumpjack again: the flat first parts still read like the code drawing
const RICH = 'Paint it RICHLY, like a premium hand-painted toy: clearly visible gouache brush strokes, wood grain or scratched paint, rows of round rivets and bolts, chipped edges, a lighter top edge and a darker underside. Never flat single colour fills.'
SHEETS.push(sheet({ id: 'pump', kind: 'surface', cols: 2, rows: 2, maxH: 520, aspect: 'square 1:1, 1024 x 1024 pixels', intro: `${SURF} These are the four separate moving parts of a small oil pumpjack. ${RICH}`,
  items: [
    [null, 'ONLY the support stand: a sturdy A-shaped frame of dark weathered timber beams with steel corner plates and rivets and a brass pivot bolt at the top tip, on a thick wooden base plank. NO beam, NO arm, NO wheel.'],
    [null, 'ONLY the walking beam, perfectly level and much wider than tall: a long thick red-orange painted wooden beam with steel bands and rivets, a rounded yellow horse head with a hazard stripe at its LEFT end, a small iron counterweight at its right end, a brass pivot hole slightly right of the middle. NO stand, NO legs.'],
    [null, 'ONLY a heavy iron flywheel seen exactly face-on, perfectly circular, with four spokes, rivets around the rim, a brass hub and one orange crank arm.'],
    ['barrel', 'ONLY one blue steel oil barrel standing upright with raised hoops, rivets, paint scratches and a brass cap, no markings or letters.']
  ] }))

// ── high-detail button icons and the loading screen ──
SHEETS.push(sheet({ id: 'btnicons', kind: 'btn', cols: 4, rows: 3, maxH: 256, aspect: 'landscape 4:3, 1200 x 896 pixels',
  intro: 'HIGH-DETAIL GAME BUTTON ICONS for a premium digging game, each one bold, glossy-painted, richly detailed and readable at 48 pixels, one object per cell.',
  items: [
    ['drill', 'a big silver drill head pointing down with a yellow-black collar, rock chips flying around its tip'],
    ['surface', 'a thick bright arrow pointing straight UP made of rope-tied wood, with a small iron hook'],
    ['upgrade', 'a steel wrench crossed with a bright green upward arrow'],
    ['paint', 'a miniature orange drill capsule with a paint brush stroking it red'],
    ['core', 'a glowing turquoise crystal core held in a bronze ring'],
    ['collect', 'a small pile of fat gold coins with sparkles'],
    ['video', 'a red film clapper board with a big white play triangle'],
    ['rocket', 'a chunky toy rocket blasting off with flame'],
    ['later', 'a brass pocket watch'],
    ['reset', 'a steel trash bin with its lid popping open'],
    [null, 'a thick cream check mark on a round green badge'],
    ['claim', 'an open gift box bursting with coins and stars']
  ] }))
SHEETS.push({ id: 'loader-bg', kind: 'brand', mode: 'plate', rows: [], prompt: [
  'WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9), a SUPER HIGH DETAIL loading-screen backdrop for a cheerful digging game, with strong DEPTH.',
  'A cut-away view into a deep, inviting underground cavern world: a thin strip of sunny meadow and sky at the very top, below it layer after layer of rock receding into depth (warm soil, grey strata, a dark teal grotto, violet crystal caves, a glowing magma floor at the bottom), tunnels, wooden mine supports, hanging lanterns, half-buried fossils, chests and glowing gems at different distances, soft light shafts, atmospheric perspective (far things hazier and dimmer, near rock edges dark and crisp framing the left and right sides).',
  'The CENTRE of the picture stays calmer and a bit darker (a wide open shaft going down) because a logo and little animated characters are placed there. NO characters, NO vehicles, NO drill machines.',
  STYLE, 'NO text, no letters, no numbers, no UI.'
].join('\n\n') })

// ── a longer, richer title ribbon and a pumpjack that matches the winch tower ──
SHEETS.push(sheet({ id: 'ribbon', kind: 'ui', cols: 1, rows: 1, maxH: 220, aspect: 'landscape 16:9, 1376 x 768 pixels',
  intro: 'A PREMIUM TITLE BANNER for a game window, perfectly horizontal and left-right symmetrical, VERY WIDE (about 5 times as wide as tall), filling the whole picture width.',
  items: [['ribbon', 'a rich deep-red cloth title ribbon with a double gold trim and small gold rivets: a broad, perfectly STRAIGHT and completely PLAIN flat middle band (same height along its whole length, so it can be stretched), and at each end a short folded swallow-tail with a darker fold behind it and one gold stud. No curve, no arch, no text, nothing in the middle.']] }))
const TOWER = 'EXACTLY the same design family as the winch tower of this game: warm honey-brown wooden beams with rounded ends, painted yellow caps and red-orange bands at the joints, the same thick dark-brown outline.'
SHEETS.push(sheet({ id: 'pumpwood', kind: 'surface', cols: 3, rows: 1, maxH: 520, intro: `${SURF} These are three separate moving parts of a small oil pumpjack. ${TOWER}`,
  items: [
    ['pumpframe', 'ONLY the support stand: a squat A-shaped wooden trestle with one yellow-banded cross beam, a brass pivot bolt at the very top tip, standing on a thick wooden base beam with yellow corner caps. NOTHING else on it: no beam across the top, no arm, no wheel.'],
    ['pumpbeam', 'ONLY the walking beam: ONE straight, perfectly level wooden beam, about four times wider than tall, with yellow caps and red-orange bands, a rounded yellow horse head at its LEFT end, a small iron weight at its right end and one brass bolt right of the middle. Nothing hangs below it and nothing stands under it: no legs, no support, no triangle.'],
    ['crank', 'ONLY a wooden flywheel seen exactly face-on, perfectly circular, with four spokes, yellow bands, a brass hub and one red-orange crank arm.']
  ] }))

// ── options, confirm dialog, goal bars, planets ──
SHEETS.push(
  sheet({ id: 'redbtn', kind: 'ui', cols: 1, rows: 1, maxH: 160, aspect: 'landscape 16:9, 1376 x 768 pixels', intro: 'ONE game UI button, flat front view, perfectly straight and left-right symmetrical, its middle completely PLAIN so it can be stretched.',
    items: [['btn-red', 'a WIDE button (3 to 1) of cherry-red painted wood, rounded, with a darker red lower edge, exactly like a toy wooden button']] }),
  sheet({ id: 'barfills', kind: 'ui', cols: 1, rows: 2, maxH: 96, aspect: 'landscape 16:9, 1376 x 768 pixels', intro: 'TWO PROGRESS-BAR FILLINGS for a game, each a VERY WIDE rounded horizontal capsule (about 8 to 1), painted in the same chunky gouache toy style, perfectly straight, even along the whole length so it can be stretched.',
    items: [['bar-gold', 'molten golden honey with soft painted highlights, tiny gold flecks, a bright top edge and a warm orange underside'], ['bar-blue', 'glowing turquoise crystal liquid with soft painted highlights, tiny sparkle flecks, a bright top edge and a deep blue underside']] }),
  sheet({ id: 'checkicon', kind: 'btn', cols: 1, rows: 1, maxH: 256, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE HIGH-DETAIL GAME BUTTON ICON.',
    items: [['close', 'a single bold CREAM-WHITE check mark with a thick dark-brown outline on a perfectly round green wooden disc with a brass rim, neatly centred, simple and crisp (a smooth circle, no scalloped or wavy edge)']] }),
  // this dive's haul, so it cannot be read as the wallet's coin
  sheet({ id: 'haulicon', kind: 'icon', cols: 1, rows: 1, maxH: 160, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE game HUD icon for a cheerful 2D digging game, big and simple so it reads at 24 pixels.',
    items: [['haul', 'a fat round BURLAP SACK of loot, tied open at the top, brimming with chunky ore nuggets and one blue gem poking out, warm tan cloth with a thick dark-brown outline. NO coins, NO money symbol, NO text on the sack.']] }),
  sheet({ id: 'planets', kind: 'planet', cols: 3, rows: 2, maxH: 256, aspect: 'landscape 3:2, 1264 x 843 pixels', intro: 'FIVE CUTE PAINTED PLANETS for a space-travel digging game, each a perfectly round globe seen face-on, richly detailed, soft light from the top left.',
    items: [['earth', 'the Earth: blue oceans, green continents, white clouds'], ['moon', 'the Moon: pale cream-grey with big friendly craters'], ['mars', 'Mars: rusty orange-red with craters and a small white polar cap'], ['europa', 'Europa: icy pale blue with thin brownish crack lines'], ['pyra', 'a fiery lava planet: dark rock with glowing orange magma cracks']] }),
  sheet({ id: 'resetart', kind: 'ui', cols: 1, rows: 1, maxH: 360, aspect: 'landscape 3:2, 1264 x 843 pixels', intro: 'ONE CUTE WARNING ILLUSTRATION for a "delete all progress?" game dialog, one compact vignette.',
    items: [['reset', 'the little miner with the yellow hard-hat looking worried with big round eyes and a sweat drop, hugging a treasure chest with coins and gems, next to a big grey trash bin with its lid open']] })
)

// ── time machine find, combo icon, and the hidden dwarf town (easter egg) ──
const DWARF = 'THE DWARF TOWN of this game, one consistent design family: tiny friendly gnome-like dwarf miners about knee-high to the player, with big round noses, long fluffy white or ginger beards, pointed RED or BLUE felt caps, brown leather aprons; their buildings are little houses of rounded grey cave stone with warm timber beams, round wooden doors, small glowing amber windows and mushroom-free slate roofs in deep teal with brass finials.'
SHEETS.push(
  sheet({ id: 'finds', kind: 'block', cols: 2, rows: 1, maxH: 384, intro: 'TWO RARE TREASURE ICONS for a 2D digging game, bold, richly detailed, readable at 64 pixels.',
    items: [['timemachine', 'a compact retro TIME MACHINE: a brass and copper capsule with a big glowing turquoise clock face, spinning golden rings around it, little coils, rivets and sparks of blue energy'], ['combo', 'a blazing combo emblem: a golden star bursting through orange and red flames']] }),
  sheet({ id: 'dwarfhouses', kind: 'dwarf', cols: 3, rows: 2, maxH: 420, aspect: 'landscape 3:2, 1264 x 843 pixels', intro: `${DWARF}\nSIX SEPARATE BUILDINGS AND PROPS of the town, flat front view, each standing on a flat bottom edge, no ground under it.`,
    items: [['house-a', 'a small round-roofed dwarf cottage with one window and a chimney'], ['house-b', 'a tall narrow two-storey dwarf tower house'], ['forge', 'the dwarf forge: an open stone smithy with a glowing furnace and an anvil'], ['hall', 'the wide town hall with a big round door, two windows and a banner with a pickaxe emblem'], ['cart', 'a wooden mine cart heaped with gold and gems on a short bit of rail'], ['lamp', 'a tall iron street lamp with a hanging amber lantern']] }),
  sheet({ id: 'dwarfs', kind: 'dwarf', cols: 4, rows: 2, maxH: 256, intro: `${DWARF}\nEIGHT FULL-BODY DWARFS, side view facing RIGHT, each standing on a flat baseline, same size.`,
    items: [['walk-1', 'a red-capped dwarf walking, left foot forward'], ['walk-2', 'the same red-capped dwarf walking, right foot forward'], ['pick-1', 'a blue-capped dwarf raising a pickaxe high'], ['pick-2', 'the same blue-capped dwarf striking down with the pickaxe'], ['panic-1', 'the red-capped dwarf running in panic with both arms up and wide eyes'], ['panic-2', 'the blue-capped dwarf running in panic, cap flying off'], ['cheer', 'a ginger-bearded dwarf cheering with a mug'], ['elder', 'an old dwarf elder with a very long white beard and a lantern staff']] }),
  { id: 'dwarfcave', kind: 'dwarf', mode: 'backdrop', name: 'cave', maxW: 2048, rows: [], prompt: [
    'WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9): the BACK WALL of a huge hidden underground cavern where a dwarf town lives, seen flat from the front, for a 2D game backdrop.',
    'Far away: tiny carved stone houses with warm amber windows, wooden walkways, rope bridges, hanging lanterns, a distant waterwheel, veins of gold in the rock, soft warm light, cool shadows. Everything is hazy and low in contrast because foreground buildings and characters are drawn on top. The bottom edge is a flat cave floor of grey stone. NO large foreground objects, NO characters.',
    STYLE, 'NO text, no letters, no numbers.'].join('\n\n') }
)

// ── the star that bursts out of a pickup ──
SHEETS.push(sheet({ id: 'fxstar', kind: 'fx', cols: 2, rows: 1, maxH: 160, aspect: 'landscape 16:9, 1376 x 768 pixels', intro: 'TWO COLLECTION-EFFECT SPRITES for a juicy cartoon pickup burst, bold and readable even at 24 pixels.',
  items: [['star', 'one chubby five-pointed cartoon STAR with rounded tips, glossy warm gold with a bright cream highlight, a soft orange underside and a thick dark-brown outline'], ['puff', 'one round fluffy cartoon dust PUFF cloud, cream white with soft warm shading and a thin warm-brown outline']] }))

Object.assign(SHEETS.find((s) => s.id === 'dwarfhouses'), { cardAt: [70, 70] })

// ── the pumpjack's pivot bolt (the last code-drawn piece of it) ──
SHEETS.push(sheet({ id: 'bolt', kind: 'surface', cols: 1, rows: 1, maxH: 160, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE MACHINE PART for a hand-painted game: seen exactly face-on.',
  items: [['bolt', 'a big round brass axle bolt: a perfectly circular brass cap with a hexagonal screw head in the middle, a darker rim, a bright cream highlight at the top left and a thick dark-brown outline']] }))

// ── sparks off the drill bit, and the small glint where it grinds ──
SHEETS.push(sheet({ id: 'fxspark', kind: 'fx', cols: 4, rows: 1, maxH: 128, aspect: 'landscape 16:9, 1376 x 768 pixels', intro: 'FOUR TINY METAL-ON-STONE SPARK SPRITES for a hand-painted game, painted by hand in gouache like real grinding sparks: hot, thin and lively. No stars, no cartoon bursts, no glow halo, no soft fade into the background: crisp painted shapes with a very thin dark-amber edge.',
  items: [
    ['spark-a', 'one long thin flying SPARK streak lying exactly HORIZONTAL: a thick rounded white-yellow hot head at the RIGHT end, tapering through orange into a needle-thin red-orange tail at the LEFT end, about six times as long as it is high'],
    ['spark-b', 'one shorter SPARK streak lying exactly HORIZONTAL, hot head at the RIGHT end, slightly curved tail to the LEFT that splits into two fine hairs, about four times as long as it is high'],
    ['spark-c', 'one tiny glowing EMBER chip: an irregular little angular fleck of hot metal, yellow centre, orange rim'],
    ['glint', 'one small thin four-pointed grinding GLINT: very slender needle-like points of unequal length around a tiny warm cream centre, pale yellow with orange tips']
  ] }))
// the painter laid them in two rows (and added a spare diamond, which is left out)
Object.assign(SHEETS.find((s) => s.id === 'fxspark'), { rows: [['spark-a', null, 'spark-b'], [null, 'spark-c', 'glint']] })

// ── dwarfs in full panic (run cycle), the tutorial pointer and blank keyboard keys ──
SHEETS.push(
  sheet({ id: 'dwarfrun', kind: 'dwarf', cols: 4, rows: 2, maxH: 288, aspect: 'landscape 16:9, 1376 x 768 pixels',
    intro: `${DWARF}\nA RUN-CYCLE ANIMATION SHEET of two panicking dwarfs, full body, side view running to the RIGHT. Each ROW is ONE single character in four consecutive moments of a frantic sprint: exactly the same face, clothes, colours, size and proportions in all four, feet on the same baseline. Comic panic: eyes huge, mouth wide open screaming, beard and cap flapping backwards, arms flailing above the head, sweat drops flying.`,
    items: [
      ['red-1', 'TOP ROW, red-capped ginger-bearded dwarf: right leg reaching far forward, left leg stretched back, both arms thrown up'],
      ['red-2', 'the same red-capped dwarf: right foot planted, body low and compressed, arms swinging forward'],
      ['red-3', 'the same red-capped dwarf: left leg reaching far forward, right leg stretched back, arms flailing high'],
      ['red-4', 'the same red-capped dwarf: both feet off the ground in a leap, knees tucked, arms up'],
      ['blue-1', 'BOTTOM ROW, blue-capped white-bearded dwarf whose cap is flying off: right leg far forward, left leg back, arms up'],
      ['blue-2', 'the same blue-capped dwarf: right foot planted, body low and compressed, arms swinging forward'],
      ['blue-3', 'the same blue-capped dwarf: left leg far forward, right leg back, arms flailing high'],
      ['blue-4', 'the same blue-capped dwarf: both feet off the ground in a leap, knees tucked, arms up']
    ] }),
  sheet({ id: 'tutkeys', kind: 'ui', cols: 3, rows: 1, maxH: 220, aspect: 'landscape 16:9, 1376 x 768 pixels',
    intro: 'THREE SMALL INTERFACE PIECES for a game tutorial and keyboard hints, flat front view, crisp, richly painted, readable very small.',
    items: [
      ['pointer-down', 'a chunky glossy TUTORIAL ARROW pointing straight DOWN: bright golden yellow with an orange lower side, a cream highlight, rounded corners, a short thick shaft and a broad head, thick dark-brown outline'],
      ['keycap', 'ONE blank computer KEYBOARD KEY, square with rounded corners, seen from the front and slightly above: cream-white top face completely EMPTY, a visible darker beige lower edge giving it depth, thick dark-brown outline. Nothing written on it.'],
      ['keycap-wide', 'ONE blank wide keyboard SPACE BAR key, about 2.4 times as wide as tall, same style as the square key: cream-white top face completely EMPTY, darker beige lower edge, thick dark-brown outline. Nothing written on it.']
    ] })
)

Object.assign(SHEETS.find((s) => s.id === 'dwarfrun'), { noShadows: true })
// the keys came back as: arrow left, square keys on top (two of them), the space bar below
Object.assign(SHEETS.find((s) => s.id === 'tutkeys'), { rows: [['pointer-down', 'keycap', null], [null, 'keycap-wide', null]] })

// ── the first dive's controls card: mouse, a gloved hand (up / pressing) and a swipe arrow ──
SHEETS.push(sheet({ id: 'controls', kind: 'ui', cols: 4, rows: 1, maxH: 320, aspect: 'landscape 16:9, 1376 x 768 pixels',
  intro: 'FOUR CUTE HAND-PAINTED PIECES for a "how to steer" card in a game, flat, friendly, rounded and toy-like, instantly readable when small.',
  items: [
    ['mouse', 'an adorably cute computer MOUSE seen from straight above: plump cream-white rounded body, two buttons divided by a line, a warm orange scroll wheel, a short curly brown cable at the top, two tiny rosy cheeks and a happy little face on its lower half'],
    ['hand-up', 'a cute chubby cartoon HAND in a cream miner glove with an orange cuff, index finger pointing UP-LEFT, other fingers curled, seen from the back, hovering'],
    ['hand-tap', 'the exact same gloved hand, same angle and size, index finger pressing down and slightly bent, with three small curved touch-ripple strokes around the fingertip'],
    ['swipe', 'a WIDE horizontal double-headed arrow, pointing both LEFT and RIGHT, chunky glossy golden yellow with an orange underside and a thick dark-brown outline, gently curved like a smile']
  ] }))
// the painter made two rows of variants: the mouse and arrow from the top, the matching pair of hands from below
Object.assign(SHEETS.find((s) => s.id === 'controls'), { rows: [['mouse', null, null, 'swipe'], [null, 'hand-up', 'hand-tap', null]] })

// ── the look ahead: what waits on the Moon (roadmap #1) ──
SHEETS.push({ id: 'moonpeek', kind: 'planet', mode: 'backdrop', name: 'moonpeek', maxW: 960, rows: [], prompt: [
  'WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9): a dreamy, inviting POSTCARD from the Moon for a cheerful mining game, the reward the player is digging towards.',
  'On the pale cream-grey lunar ground stands the same little mining rig as in the game: a chubby sunny orange-yellow drill capsule with a round brass porthole (a smiling miner with a yellow hard hat inside) over a silver spiral drill, next to a small wooden winch tower with a red flag. Around it big glowing pale-blue MOONSTONE crystals and a few violet crystals burst out of craters; a half-buried silver space probe and an astronaut helmet peek from the dust. In the deep navy sky: a large friendly Earth, soft stars, a tiny rocket trail.',
  STYLE, 'NO text, no letters, no numbers, no frame, no border.'].join('\n\n') })

// ── the Moon's own surface (roadmap #1: it goes into the jam build) ──
SHEETS.push(
  strip('moon-hills-far', 'a DISTANT lunar mountain range: soft pale lavender-grey rounded peaks and crater rims, hazy, low contrast, painted without outlines, filling the lower THREE QUARTERS of the picture down to the very bottom edge. No sky objects, no characters, no buildings.'),
  strip('moon-hills-near', 'near lunar ridges of pale cream-grey dust with friendly round craters, boulders, a few glowing pale-blue and violet crystal clusters and one tiny half-buried antenna dish, warm rim light, filling the lower THREE QUARTERS of the picture with large, finely detailed shapes down to the very bottom edge. Nothing with a face, no characters.'),
  strip('moon-grass', 'a thick strip of lunar ground seen from the side as the top edge of the soil: pale cream-grey powdery dust with small pebbles and tiny blue crystal chips on top, a rounded thick dusty lip, a thin scalloped darker grey edge underneath. The strip is about one quarter of the picture height and sits at the bottom. NO grass, NO plants.'),
  { id: 'moon-sky', kind: 'surface', mode: 'backdrop', name: 'moon-sky', maxW: 1600, rows: [],
    prompt: ['WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9), of ONLY the SKY seen from the Moon, for a 2D game backdrop: a deep navy-to-indigo gradient, soft painted stars of different sizes, a faint violet nebula wash, and one large friendly Earth (blue oceans, green land, white clouds, gentle glow) in the upper right. NO ground, NO hills, NO rockets, NO characters.', STYLE.replace(/- Line:.*\n/, ''), NO_TEXT].join('\n\n') }
)

// ── the "so close" treasure (roadmap #2) and the loading bar (roadmap #loading-1) ──
SHEETS.push(sheet({ id: 'loadbar', kind: 'load', cols: 1, rows: 3, maxH: 360, aspect: 'portrait 3:4, 864 x 1184 pixels',
  intro: 'THREE PIECES of a game LOADING BAR and treasure, stacked from top to bottom, each centred in its own third of the picture with clear magenta between them.',
  items: [
    ['frame', 'a VERY WIDE empty loading-bar FRAME (about 6 times as wide as tall), filling the picture width: a chunky honey-brown wooden border with brass corner caps and rivets, rounded ends, its INSIDE a plain flat very dark brown slot, perfectly straight and symmetrical, nothing inside it'],
    ['stone', 'a VERY WIDE solid horizontal bar of ROCK (about 6 times as wide as tall), filling the picture width, rounded ends: packed warm grey-brown stones with a few cracks and tiny golden ore flecks, evenly detailed along its whole length'],
    ['gem', 'a big magnificent sparkling DIAMOND, brilliant cut, icy white-blue with rainbow glints and four small sparkle points around it, thick dark outline']
  ] }))

// the first returns brought the meadow's browns and greens with them, and a ground strip with rounded ends
const LUNAR = 'COLOUR RULE, stricter than the style above: this is the MOON. Use ONLY cream-grey, lavender-grey, pale blue-grey and a little pale-blue or violet crystal. Absolutely NO brown, NO orange, NO red, NO green and NO yellow anywhere. Every rock, hill and pebble is grey.'
for (const s of SHEETS) if (['moon-hills-far', 'moon-hills-near', 'moon-grass'].includes(s.id)) s.prompt += `\n\n${LUNAR}`
SHEETS.find((s) => s.id === 'moon-hills-far').prompt += '\n\nONLY ONE layer: the far mountains themselves fill the picture down to the bottom edge. NO row of smaller mounds or hills in front of them.'
SHEETS.find((s) => s.id === 'moon-grass').prompt += '\n\nThe strip RUNS OFF the picture at BOTH the left and the right edge: it is cut straight by the picture borders, with NO rounded ends, NO end caps and no magenta gap at either side.'

// ── what drives the loading bar's drill: tank tracks and a wheel that turns ──
SHEETS.push(sheet({ id: 'loadtank', kind: 'load', cols: 2, rows: 1, maxH: 220, aspect: 'landscape 16:9, 1376 x 768 pixels',
  intro: 'TWO PARTS of a little cartoon drilling TANK, seen exactly from the side, in the same toy style as the game.',
  items: [
    ['track', 'ONE low, long CATERPILLAR TRACK like a toy tank tread, side view, about 3 times as wide as tall, perfectly horizontal: a thick dark-grey rubber chain with chunky evenly spaced cleats running all around a rounded capsule shape, inside it a solid warm-orange metal side skirt with a few rivets and THREE evenly spaced round dark empty wheel sockets in a row'],
    ['cog', 'ONE single track WHEEL seen exactly face-on, perfectly circular: a brass hub, five thick steel spokes and a toothed steel rim, thick dark outline']
  ] }))
// (the first wording drew a generator error twice)
SHEETS.find((s) => s.id === 'loadtank').prompt = SHEETS.find((s) => s.id === 'loadtank').prompt
  .replace('TWO PARTS of a little cartoon drilling TANK, seen exactly from the side', 'TWO PARTS of a toy crawler digger for children, seen exactly from the side')
  .replace(/like a toy tank tread/g, 'like the tread of a toy excavator')
// the diamond is pale: keep everything inside its outline opaque
Object.assign(SHEETS.find((s) => s.id === 'loadbar'), { solid: ['gem'] })

// ── the language field's globe and the blank "free" badge (the word is set in the game, so it translates) ──
SHEETS.push(sheet({ id: 'uiextra', kind: 'ui', cols: 2, rows: 1, maxH: 200, aspect: 'landscape 16:9, 1376 x 768 pixels',
  intro: 'TWO SMALL INTERFACE PIECES for a cheerful game, flat front view, richly painted, readable very small.',
  items: [
    ['globe', 'a cute round WORLD GLOBE icon: bright blue oceans, green continents, two thin cream latitude and longitude lines, a soft highlight, thick dark-brown outline'],
    ['freebadge', 'a blank SALE BADGE sticker: a punchy red-orange round starburst with many short rounded points, a bright cream inner ring and a COMPLETELY EMPTY red centre, thick dark-brown outline. Absolutely no text on it.']
  ] }))

// ── the "tap for more" chevron on the planet card ──
SHEETS.push(sheet({ id: 'chevron', kind: 'ui', cols: 1, rows: 1, maxH: 128, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE SMALL INTERFACE ARROW for a cheerful game, flat front view, readable very small.',
  items: [['chevron', 'one chunky rounded CHEVRON pointing to the RIGHT, like a fat ">" sign: bright golden yellow with an orange lower edge and a cream highlight, thick dark-brown outline, nothing else']] }))

// ── the running miner in front of the dive count on the barrel ──
SHEETS.push(sheet({ id: 'runman', kind: 'ui', cols: 1, rows: 1, maxH: 200, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE SMALL ICON for a cheerful mining game, readable very small: a bold simple silhouette-like figure, flat side view.',
  items: [['runman', 'a tiny cute miner RUNNING to the right in a full stride, one arm forward one back, yellow hard hat with a lamp, orange overalls, big boots, two short speed lines behind him, thick dark-brown outline with a thin cream rim so it reads on a dark blue barrel']] }))

// ── the laser bore head: an emitter pipe with a muzzle hole, and the parts of its beam ──
SHEETS.push(sheet({ id: 'laserhead', kind: 'head', cols: 1, rows: 1, maxH: 320, aspect: 'square 1:1, 1024 x 1024 pixels',
  intro: `${PLAYER}\nThis sheet holds ONE interchangeable BORE HEAD that mounts under the platform. It has a short flat round mounting collar at its TOP and points STRAIGHT DOWN.`,
  items: [['laser', 'LASER CANNON HEAD: a chunky toy laser emitter PIPE pointing straight down, taller than wide: under the flat grey steel mounting collar a short brass housing with a small round turquoise power window, then a thick steel barrel wrapped in two fat glowing turquoise coil rings with two small cooling fins on its sides, ending at the very BOTTOM in a wide heavy steel MUZZLE RING. The muzzle is seen very slightly from below, so the open round HOLE of the pipe is clearly visible as a flat dark oval with a bright turquoise glow deep inside. NOT a drill: no spiral, no thread, no cone, no point, no crystal. No beam and nothing coming out of the hole.']] }))
SHEETS.push(sheet({ id: 'laserfx', kind: 'fx', cols: 1, rows: 3, maxH: 192, aspect: 'square 1:1, 1024 x 1024 pixels',
  intro: 'THREE LASER BEAM SPRITES for a cheerful hand-painted digging game, painted by hand in gouache, crisp painted shapes in turquoise, sky blue and white. Stacked from top to bottom, each centred in its own third of the picture. No soft glow or haze fading into the background: every shape has a clear painted edge.',
  items: [
    ['laser-beam', 'a VERY WIDE straight piece of LASER BEAM lying exactly HORIZONTAL, filling almost the whole picture width, about 8 times as wide as tall, the SAME thickness from left end to right end: a hot white core stripe down the middle, bright turquoise paint around it, a thin deeper teal-blue edge above and below, with small lively energy ripples and flecks along it'],
    ['laser-muzzle', 'a round MUZZLE FLASH: a compact ball of white-hot light with a turquoise ring and a few short pointed energy tongues around it, roughly circular'],
    ['laser-hit', 'an IMPACT BURST where a laser bites into rock, seen from the front: a white-hot centre, a turquoise splash of jagged energy tongues and several small flying glowing chips, wider than tall']
  ] }))
// the old drill-shaped laser head on the heads sheet is replaced by its own sheet above
SHEETS.find((s) => s.id === 'heads').rows[1][0] = null

// ── the options slider's long filling: shown at its own proportions and cut off at the knob, never stretched ──
SHEETS.push(sheet({ id: 'sliderfill', kind: 'ui', cols: 1, rows: 3, maxH: 96, aspect: 'landscape 16:9, 1376 x 768 pixels',
  intro: 'THREE VERY LONG, VERY THIN strips of the filling of a game progress bar, molten golden honey, painted by hand in gouache, stacked from top to bottom with wide magenta between them. EACH strip is as wide as the whole picture allows and only about one TWELFTH as tall as it is wide, perfectly straight and horizontal, a long rounded capsule. All three have exactly the same height, the same colours and the same light: a bright butter-yellow top band, a rich golden-orange middle, a deeper amber underside, a thin cream highlight line near the top, and ALL ALONG the whole length many small lively details: little bubbles, tiny gold flecks, short glossy highlight dashes and gentle liquid ripples. The detail is spread evenly from end to end: no single big wave, no big shape, no darker patch at either end. Thin dark-brown outline.',
  items: [['long-a', 'the first strip, with small round bubbles'], ['long-b', 'the second strip, with short glossy dashes and flecks'], ['long-c', 'the third strip, with gentle ripples and tiny sparkles']] }))

// ── the leaderboard badge's trophy ──
SHEETS.push(sheet({ id: 'trophy', kind: 'ui', cols: 1, rows: 1, maxH: 192, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE SMALL ICON for a cheerful mining game, flat front view, richly painted, readable very small.',
  items: [['trophy', 'a chunky golden winner TROPHY CUP with two big rounded handles, a short stem and a sturdy dark wooden base with a small brass plate, a raised star on the front of the cup, bright cream highlight on the gold, warm orange shading, thick dark-brown outline, nothing else']] }))

// ── the level badge in the corner of an upgrade card (the number is set by the game) ──
SHEETS.push(sheet({ id: 'lvlbadge', kind: 'ui', cols: 1, rows: 1, maxH: 160, aspect: 'square 1:1, 1024 x 1024 pixels', intro: 'ONE SMALL GAME LEVEL BADGE for a cheerful mining game, flat front view, perfectly symmetrical, richly painted, readable very small.',
  items: [['lvlbadge', 'a blank LEVEL BADGE medallion shaped like a rounded hexagonal shield: a thick shiny golden brass rim with four tiny rivets, a very DARK navy-blue enamel centre that is large, flat and COMPLETELY EMPTY, a soft highlight along the top of the rim, thick dark-brown outline. No ribbon tails, no number, no letters, no icon in the centre.']] }))

// ── the cracks that open on a tile as the drill wears it down (three stages, three families of material) ──
SHEETS.push(sheet({ id: 'cracks', kind: 'crack', cols: 3, rows: 3, maxH: 256, aspect: 'square 1:1, 1024 x 1024 pixels',
  intro: 'CRACK OVERLAYS for a 2D digging game. Each drawing is ONLY a small network of hand-inked cracks, with NO rock, NO tile, NO square and NO background shape behind it: the cracks are laid on top of a stone tile by the game. Each network is ONE connected piece that fits inside an imaginary square and runs almost to its four sides, its centre a little off-middle. The crack lines are MINIMAL and bold: thin to medium jagged lines that taper to a fine point at their ends, like the cracks painted on a grey boulder in a premium toy set. THREE ROWS = three kinds of material, THREE COLUMNS = the same crack growing worse: column 1 is ONE short crack with a single small fork; column 2 is two main cracks with three or four forks; column 3 is a spread-out web of about five cracks with forks and two or three tiny chips of stone lifting out along the cracks. Every column-3 web contains the column-2 crack of its row.',
  items: [
    ['earth-1', 'ROW 1, SOIL CRACKS for brown earth: warm very dark brown (#3b2416) fissure lines, each with a thin pale tan highlight lip along its lower-right side. First stage: one short crack with one small fork.'],
    ['earth-2', 'ROW 1, SOIL CRACKS: the same warm dark-brown fissures with pale tan lip, second stage: two main cracks with three or four forks.'],
    ['earth-3', 'ROW 1, SOIL CRACKS: the same warm dark-brown fissures with pale tan lip, third stage: a spread-out web of about five cracks with forks and two or three tiny chips.'],
    ['stone-1', 'ROW 2, STONE CRACKS for hard grey boulder rock: deep charcoal-brown (#2a1c14) fissure lines with a thin light grey-white highlight edge along one side. First stage: one short crack with one small fork.'],
    ['stone-2', 'ROW 2, STONE CRACKS: the same charcoal fissures with light grey-white edge, second stage: two main cracks with three or four forks.'],
    ['stone-3', 'ROW 2, STONE CRACKS: the same charcoal fissures with light grey-white edge, third stage: a spread-out web of about five cracks with forks and two or three tiny chips.'],
    ['gem-1', 'ROW 3, BRIGHT FRACTURES that must read on top of colourful ore, gems, wooden chests and cans: a bright cream-white fracture line with a thin dark-brown (#3b2416) outline on both sides. First stage: one short fracture with one small fork.'],
    ['gem-2', 'ROW 3, BRIGHT FRACTURES: the same cream-white lines with thin dark-brown outline, second stage: two main fractures with three or four forks.'],
    ['gem-3', 'ROW 3, BRIGHT FRACTURES: the same cream-white lines with thin dark-brown outline, third stage: a spread-out web of about five fractures with forks and two or three tiny chips.']
  ],
  extra: 'The cracks are the ONLY thing painted: nothing connects them to a frame, a floor or each other across drawings.' }))

// ── the second cycle of worlds: Titan, Sylva, Prisma, Volta, Umbra (globe, ores, relics, own surface, postcard) ──
const RIG_CAMEO = 'the same little mining rig as in the game: a chubby sunny orange-yellow drill capsule with a round brass porthole (a smiling miner with a yellow hard hat inside) over a silver spiral drill, next to a small wooden winch tower with a red flag'
const WORLDS = {
  titan: {
    globe: 'TITAN: a hazy golden-amber moon wrapped in soft orange haze bands, dark brown dune seas and a few small dark methane lakes, with ONE thin pale-gold ring seen as a TILTED flat ellipse that crosses IN FRONT of the globe and passes behind it (like Saturn, not a circle around it)',
    colours: 'COLOUR RULE, stricter than the style above: this is TITAN, a hazy amber moon. Use ONLY golden amber, honey, ochre, tan and warm brown, with a little dark slate-teal for methane lakes. NO green, NO blue sky, NO red, NO purple.',
    far: 'a DISTANT range of soft rounded amber-tan dunes and mesas half lost in golden haze, low contrast, painted without outlines',
    near: 'near rolling ochre and honey-brown DUNES with wind ripples, a few smooth dark rocks and two small calm dark methane lake pools reflecting the amber light',
    ground: 'warm tan-ochre wind-rippled sand with small dark pebbles on top, a rounded sandy lip',
    sky: 'a thick warm golden-orange HAZE sky, deeper burnt amber at the top fading to pale honey at the bottom, soft glowing haze bands, and one huge pale gold RINGED gas giant planet with wide thin rings, low in the upper right, softened by the haze',
    postcard: `On wind-rippled amber dunes beside a dark mirror-calm methane lake stands ${RIG_CAMEO}. Golden HAZE AMBER crystals and pale cream RING ICE chunks glitter in the sand; a small landing probe under a striped parachute lies half-buried. In the hazy golden sky: a huge ringed gas giant.`
  },
  sylva: {
    globe: 'SYLVA: an ALIEN jungle planet that must NOT look like Earth: almost the whole globe is dense deep teal and emerald rainforest with a few small round turquoise lakes (no oceans, no continents, no Africa, no Americas, no map of any real place), swirls of soft mint mist and tiny glowing lime-green specks',
    colours: 'COLOUR RULE, stricter than the style above: this is SYLVA, an alien jungle world. Use ONLY emerald, teal, leaf greens, moss, warm bark brown and a few glowing lime-yellow flowers or pods. NO pink, NO purple, NO red.',
    far: 'a DISTANT misty jungle range of tall soft teal-green rounded mountains with giant tree silhouettes and waterfalls, hazy, low contrast, painted without outlines',
    near: 'near jungle hills of giant curled fern fronds, huge round leaves, twisted roots and a few glowing lime-green seed pods and bell flowers, rich deep greens with warm light',
    ground: 'lush dark green moss and short curly alien grass on rich dark soil, a few tiny glowing lime-green sprouts on top, a thick mossy lip',
    sky: 'a fresh teal-green alien sky, deep teal at the top fading to pale mint at the bottom, soft painted clouds, and TWO pale mint-white moons of different sizes in the upper right',
    postcard: `In a glowing alien jungle clearing of giant ferns and huge round leaves stands ${RIG_CAMEO}. Bright lime-green GLOW SEED pods and tall rich-green VERDITE crystals sprout from the mossy ground; a jewel-green beetle shell and a mossy stone idol peek out. In the teal sky: two pale moons.`
  },
  prisma: {
    globe: 'PRISMA: a sparkling crystal planet, icy white and pale cyan faceted surface like a cut gem, thin rainbow glints along its facets',
    colours: 'COLOUR RULE, stricter than the style above: this is PRISMA, a world of clear crystal. Use ONLY white, pale cyan, ice blue, soft periwinkle and small thin RAINBOW glints along crystal edges. NO pink, NO magenta, NO brown, NO green ground.',
    far: 'a DISTANT range of tall pale cyan-white CRYSTAL SPIRES and faceted crystal mountains, hazy, low contrast, painted without outlines',
    near: 'near ridges of big clear white and pale-cyan faceted CRYSTAL clusters and polished crystal boulders, thin rainbow light glints on their edges, crisp and sparkling',
    ground: 'a crust of tiny white and pale cyan crystal shards and frost on top of smooth ice-blue crystal ground, a rounded glittering lip',
    sky: 'a clear deep blue crystal-world sky, deep sapphire at the top fading to pale icy cyan at the bottom, with soft wide ribbons of pale cyan, gold and blue AURORA light and a few soft stars',
    postcard: `Among towering clear crystal spires that split the light into thin rainbows stands ${RIG_CAMEO}. Pale cyan PRISMITE prisms and sparkling STAR GLASS gems with tiny stars inside grow from the crystal ground; a crystal egg and a crystal wind chime catch the light. Wide aurora ribbons in the deep blue sky.`
  },
  volta: {
    globe: 'VOLTA: a dark indigo storm planet wrapped in swirling deep blue-violet cloud bands, bright yellow LIGHTNING forks crackling across it',
    colours: 'COLOUR RULE, stricter than the style above: this is VOLTA, a storm world. Use ONLY deep indigo, dark slate blue, cool blue-violet (never pink) and bright electric YELLOW for lightning and glowing veins. NO pink, NO magenta, NO red, NO green.',
    far: 'a DISTANT range of jagged dark indigo-blue mountains under storm clouds, a few thin yellow lightning forks far away, hazy, low contrast, painted without outlines',
    near: 'near jagged dark blue-indigo rock ridges with tall metallic rock spires like lightning rods, bright electric-yellow glowing veins and crackling sparks in the cracks',
    ground: 'dark indigo-blue cracked rock crust with thin glowing electric-yellow veins and tiny sparks on top, a rounded rocky lip',
    sky: 'a dramatic dark STORM sky: deep indigo at the top fading to dusky blue-violet at the bottom, heavy rolling storm clouds lit from inside, and two bright yellow LIGHTNING bolts forking down in the distance',
    postcard: `On a dark rocky plain under a crackling storm sky stands ${RIG_CAMEO}. Bright electric-yellow VOLTITE crystals and dark violet-blue STORM PEARLS with lightning inside glow between the rocks; a copper tesla coil throws sparks. Lightning forks down from heavy storm clouds.`
  },
  umbra: {
    globe: 'UMBRA: a mysterious dark midnight-blue planet with a faint glowing teal ring of light around its edge, tiny star-like specks on its surface and a soft teal-violet nebula glow behind one side',
    colours: 'COLOUR RULE, stricter than the style above: this is UMBRA, a dark world under a nebula. Use ONLY midnight blue, deep navy, slate, glowing TEAL and soft blue-violet (never pink) highlights. NO pink, NO magenta, NO brown, NO green.',
    far: 'a DISTANT range of dark navy-blue rounded mountains with faint glowing teal rims along their peaks, hazy, low contrast, painted without outlines',
    near: 'near dark slate-blue rock ridges with smooth black-blue boulders, a few ancient carved standing stones and small glowing teal crystal clusters, cool teal rim light',
    ground: 'dark navy-blue dusty rock with tiny glowing teal crystal chips and star-like specks on top, a rounded dark lip',
    sky: 'a deep space SKY over a dark world: near-black navy at the top fading to midnight blue at the bottom, a huge soft swirling NEBULA of glowing teal and blue-violet clouds across the upper half, many soft stars of different sizes',
    postcard: `On a dark midnight-blue plain under a vast glowing teal and blue-violet nebula stands ${RIG_CAMEO}. Deep indigo VOID STONES with tiny stars inside and swirling teal NEBULITE gems glow between ancient carved standing stones; a lantern holding a tiny galaxy rests on a rock.`
  }
}
SHEETS.push(sheet({ id: 'planets2', kind: 'planet', cols: 3, rows: 2, maxH: 256, aspect: 'landscape 3:2, 1264 x 843 pixels',
  intro: 'FIVE CUTE PAINTED PLANETS for a space-travel digging game, each a perfectly round globe seen face-on, richly detailed, soft light from the top left. The first one has thin rings that stay inside its cell.',
  items: Object.entries(WORLDS).map(([id, w]) => [id, w.globe]) }))
SHEETS.push(sheet({ id: 'ores-d', kind: 'ore', cols: 5, rows: 2,
  intro: 'ALIEN-PLANET ORE AND GEM CLUSTERS for a 2D digging game: each is one compact cluster of a few chunks that touch each other, readable at 48 pixels, each with its own unmistakable colour and shape. ONLY the chunks themselves: absolutely NO stone slab, rock base, plate, disc or shadow behind or under them. EXACTLY TEN clusters in TWO rows of FIVE.',
  items: [['hazeamber', 'HAZE AMBER: warm translucent golden-amber resin nuggets with a soft glow inside.'], ['ringice', 'RING ICE: chunky pale cream-white ice blocks dusted with gold sparkle.'],
    ['glowseed', 'GLOW SEED: round glowing lime-green seed pods with soft light inside.'], ['verdite', 'VERDITE: tall rich jungle-green crystal prisms.'],
    ['prismite', 'PRISMITE: clear pale-cyan crystal prisms with thin rainbow glints on their edges.'], ['starglass', 'STAR GLASS: a cut clear icy-white gem with tiny stars sparkling inside it and two small ones.'],
    ['voltite', 'VOLTITE: bright electric-yellow crystal shards with tiny white sparks.'], ['stormpearl', 'STORM PEARL: round deep blue-violet pearls (never pink) with a thin yellow lightning glint inside.'],
    ['voidstone', 'VOID STONE: smooth deep-indigo near-black stones with tiny white stars inside.'], ['nebulite', 'NEBULITE: a cut gem of swirling glowing teal and blue-violet, like a nebula, with two small ones.']] }))
SHEETS.push(sheet({ id: 'relics-d', kind: 'relic', cols: 5, rows: 3,
  intro: 'SPACE RELIC ICONS for a 2D digging game, one object each, readable at 48 pixels. EXACTLY FIFTEEN objects in THREE rows of FIVE.',
  items: [['lander', 'a small landing probe hanging under a striped orange-and-cream parachute'], ['ringstone', 'a chunk of pale cream ring ice circled by a thin golden band'], ['lakelily', 'a golden crystal lily flower floating on a dark pool'],
    ['seedpod', 'a big green alien seed pod with glowing lime spots'], ['beetle', 'a shiny jewel-green alien beetle shell'], ['idol', 'a small mossy stone idol with a friendly carved face'],
    ['prism', 'a clear triangular crystal prism splitting a light beam into a rainbow'], ['crystalegg', 'a clear pale-cyan crystal egg with faceted cracks'], ['chime', 'a wind chime of four clear crystal rods hanging from a silver bar'],
    ['coil', 'a small copper tesla coil on a wooden base with a yellow spark on top'], ['thunderegg', 'a round dark geode cracked open with a yellow lightning bolt glowing inside'], ['battery', 'a chunky alien battery cell glowing blue-violet with a yellow bolt'],
    ['starmap', 'an ancient golden disc engraved with a glowing star constellation map'], ['voidlantern', 'an old lantern holding a tiny swirling teal galaxy'], ['tablet', 'an ancient dark blue stone tablet with glowing teal carved runes (simple shapes, no letters)']] }))
// the first cycle's far worlds had no painted surface or postcard yet: same five layers, no new globe (they have one)
const FIRST_WORLDS = {
  mars: {
    colours: 'COLOUR RULE, stricter than the style above: this is MARS, the red planet. Use ONLY rusty red, terracotta, burnt orange, dusty salmon and warm brown, with a little pale butter-yellow haze. NO green, NO blue, NO purple, NO pink.',
    far: 'a DISTANT range of tall soft rusty-red mesas, buttes and one huge flat-topped volcano half lost in dusty orange haze, low contrast, painted without outlines',
    near: 'near rolling terracotta and rust-red rocky hills with layered cliff bands, scattered round red boulders and small craters, dusty and warm',
    ground: 'dusty rust-red soil with small dark red pebbles and a few sharp rocks on top, a rounded dusty lip',
    sky: 'a hazy dusty Mars sky, warm butterscotch and salmon at the top fading to pale dusty peach at the bottom, a small pale white sun in the upper left, soft dust streaks, two tiny lumpy moons',
    postcard: `On a rusty-red rocky plain below a giant flat-topped volcano stands ${RIG_CAMEO}. Pale cold-white MARS ICE chunks and glowing orange-red MARS CRYSTALS peek out of the red dust; a small six-wheeled rover and a planted flag stand nearby. A hazy butterscotch sky with two tiny moons.`
  },
  europa: {
    colours: 'COLOUR RULE, stricter than the style above: this is EUROPA, an ice moon. Use ONLY white, pale ice blue, cyan, steel blue and deep night navy, with warm orange-cream only for the giant planet in the sky. NO green, NO red ground, NO pink.',
    far: 'a DISTANT range of soft pale blue-white ice ridges and frozen pressure domes, hazy, low contrast, painted without outlines',
    near: 'near hills of cracked white and pale-blue ice slabs and smooth frozen ridges, long thin rust-brown crack lines across the ice, a few tall ice spikes, crisp and glittering',
    ground: 'smooth white frost and packed snow on top of pale blue ice, a few tiny ice crystals, a rounded glittering lip',
    sky: 'a dark starry night sky, deep navy at the top fading to dark steel blue at the bottom, many soft stars, and a HUGE banded cream-and-orange gas giant planet with a red spot rising low in the upper right',
    postcard: `On a glittering cracked ice plain under a black starry sky stands ${RIG_CAMEO}. Round pale-blue ICE PEARLS and tall clear cyan FROSTITE prisms grow from the ice; a jet of sparkling water vapour shoots up from a crack. A huge banded orange gas giant fills the sky.`
  },
  pyra: {
    colours: 'COLOUR RULE, stricter than the style above: this is PYRA, a volcanic fire world. Use ONLY charcoal black, dark basalt brown, deep maroon, and glowing lava orange, yellow and red. NO green, NO blue sky, NO purple, NO pink.',
    far: 'a DISTANT range of dark jagged volcanic peaks with thin glowing orange lava rivers and smoke, under a red haze, low contrast, painted without outlines',
    near: 'near hills of black cracked basalt rocks and sharp lava stone with bright orange glowing lava cracks and small lava pools, NO trees, NO trunks and nothing tall standing up (the strip repeats side by side, a tall shape would show twice)',
    ground: 'cracked dark grey-black volcanic rock with thin bright orange glowing cracks and small embers on top, a rounded rocky lip',
    sky: 'a smoky volcanic sky, deep blackish maroon at the top fading to glowing orange-red at the bottom, drifting ash clouds and embers, and one huge swollen RED SUN low in the upper right',
    postcard: `On black cracked lava rock between glowing orange lava rivers stands ${RIG_CAMEO}. Golden-orange SUNSTONE nuggets and blazing red FIRE GEMS glow between the rocks; an obsidian shard and a glowing ember orb lie nearby. A huge red sun in a smoky orange sky.`
  }
}
for (const [id, w] of [...Object.entries(WORLDS), ...Object.entries(FIRST_WORLDS)]) {
  const far = strip(`${id}-hills-far`, `${w.far}, filling the lower THREE QUARTERS of the picture down to the very bottom edge. No sky objects, no characters, no buildings.`)
  const near = strip(`${id}-hills-near`, `${w.near}, filling the lower THREE QUARTERS of the picture with large, finely detailed shapes down to the very bottom edge. Nothing with a face or eyes, no characters, no buildings.`)
  const ground = strip(`${id}-grass`, `a thick strip of ground seen from the side as the top edge of the soil: ${w.ground}, a thin scalloped darker edge underneath. The strip is about one quarter of the picture height and sits at the bottom.`)
  // as on the Moon: the colour rule and the layer rules come LAST, after the style block they overrule
  far.prompt += `\n\n${w.colours}\n\nONLY ONE layer: the far mountains themselves fill the picture down to the bottom edge. NO row of smaller mounds or hills in front of them.`
  near.prompt += `\n\n${w.colours}`
  ground.prompt += `\n\n${w.colours}\n\nThe strip RUNS OFF the picture at BOTH the left and the right edge: it is cut straight by the picture borders, with NO rounded ends, NO end caps and no magenta gap at either side.`
  SHEETS.push(far, near, ground,
    { id: `${id}-sky`, kind: 'surface', mode: 'backdrop', name: `${id}-sky`, maxW: 1600, rows: [],
      prompt: [`WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9), of ONLY the SKY of an alien world, for a 2D game backdrop: ${w.sky}. NO ground, NO hills, NO rockets, NO characters.`, STYLE.replace(/- Line:.*\n/, ''), NO_TEXT, w.colours].join('\n\n') },
    { id: `${id}peek`, kind: 'planet', mode: 'backdrop', name: `${id}peek`, maxW: 960, rows: [],
      prompt: [`WHAT COMES BACK: ONE full-bleed landscape painting, 1376 x 768 pixels (16:9): a dreamy, inviting POSTCARD from the world ${id.toUpperCase()} for a cheerful mining game, the reward the player is digging towards.`, w.postcard, STYLE, 'NO text, no letters, no numbers, no frame, no border.', w.colours.replace('stricter than the style above', 'for the land and sky; the little orange rig keeps its own colours')].join('\n\n') }
  )
}
