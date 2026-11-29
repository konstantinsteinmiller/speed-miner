/**
 * Speed Miner: three art styles x seven sheets. ONE subject list, three style blocks,
 * so the sheets compare 1:1. Text-only prompts (this Google account refuses attachments).
 */
export const STYLES = {
  gouache: {
    id: 'gouache', letter: 'A', name: 'Toy Diorama Gouache', tag: 'Chunky hand-painted gouache, wooden-toy shapes',
    palette: [['#8b5a33', 'Topsoil brown'], ['#d96a45', 'Barn red'], ['#ffc12e', 'Sunny yellow'], ['#4fb04a', 'Meadow green'], ['#3a8ee8', 'Sky blue'], ['#3b2416', 'Warm ink brown']],
    key: 'magenta',
    block: `STYLE - "TOY DIORAMA GOUACHE": a chunky hand-painted gouache illustration, like the box art of a premium wooden toy set.
- Rendering: opaque gouache with visible but controlled brush strokes, soft felt-paper grain over every colour, chalky saturated colours, warm sunlit top-left light, ONE soft painted shadow tone and ONE painted highlight per shape.
- Line: EVERY shape has a thick warm dark-brown painted outline (#3b2416, never pure black), hand-brushed, slightly varying in weight, at its heaviest about 2% of the shorter side of the image. Hold the finished picture at thumbnail size: the outline must still be clearly visible.
- Shape language: rounded, chunky, slightly squashed toy shapes, big simple silhouettes, small friendly details only.
- Palette: topsoil brown #8b5a33, barn red #d96a45, sunny yellow #ffc12e, meadow green #4fb04a, sky blue #3a8ee8, cream highlights, warm ink brown outlines.
- Mood: cosy, cheerful, tactile, premium handmade.
- AVOID: glossy plastic sheen, 3D render look, neon glow, flat vector with no texture, photorealism, thin hairline outlines, pixel art.`
  },
  clay: {
    id: 'clay', letter: 'B', name: 'Clay Gloss 3D', tag: 'Soft glossy 3D claymation render',
    palette: [['#ff9a3d', 'Candy orange'], ['#ffd23f', 'Butter yellow'], ['#5fc8ff', 'Soft sky'], ['#7bd86a', 'Pistachio'], ['#a98467', 'Cocoa clay'], ['#fff3e3', 'Warm white']],
    key: 'magenta',
    block: `STYLE - "CLAY GLOSS 3D": a clean, glossy 3D claymation render, like a stop-motion plasticine toy photographed in a studio and then polished for a premium mobile game.
- Rendering: smooth soft-bevelled rounded forms with the faint fingerprint dimples of modelling clay, a soft satin-to-glossy surface, big soft studio softbox light from the top left, gentle ambient occlusion in the creases, a crisp white specular glint on every glossy part, subtle subsurface warmth. Shallow depth of field is NOT used: everything stays sharp.
- Line: NO outlines at all. Shapes are separated only by light, colour and value. Edges are clean and soft-rounded.
- Shape language: puffy, squishy, inflated, pillow-like forms, thick chubby parts, nothing sharp, all corners generously rounded.
- Palette: candy orange #ff9a3d, butter yellow #ffd23f, soft sky #5fc8ff, pistachio #7bd86a, cocoa clay #a98467, warm white #fff3e3. Saturated but sweet.
- Mood: friendly, tactile, delicious, toy-like and premium.
- AVOID: black outlines, brush strokes, flat vector, neon glow, photorealistic metal and rust, harsh shadows, gritty textures, pixel art.`
  },
  neon: {
    id: 'neon', letter: 'C', name: 'Neon Gem Cavern', tag: 'Bold glowing graphic on dark',
    palette: [['#080614', 'Cavern black'], ['#1c1440', 'Deep violet'], ['#2ef2ff', 'Electric cyan'], ['#ffb800', 'Gold glow'], ['#ff3355', 'Ruby red'], ['#9cff4a', 'Acid lime']],
    key: 'dark',
    block: `STYLE - "NEON GEM CAVERN": a bold graphic game-art style where everything valuable GLOWS against a dark cavern, like a premium gem-matching game.
- Rendering: clean flat-shaded vector shapes with crisp faceted planes (gems are cut into bright facets), dark rock and machines built from deep violet #1c1440 and cavern black #080614, and a thin bright emissive RIM LIGHT along the lit edges. Ores, gems, coins and energy GLOW with a soft bloom halo in their own colour. Everything glowing is the brightest thing on screen.
- Line: NO black outlines. Shapes are separated by value and by light. Highlights are sharp white facets and tiny four-point sparkles.
- Shape language: sleek, geometric, faceted, symmetrical, big readable silhouettes, polished like a slot-game or mobile-gem-game asset.
- Palette: cavern black #080614, deep violet #1c1440, electric cyan #2ef2ff, gold glow #ffb800, ruby red #ff3355, acid lime #9cff4a, white sparkle. Dark, rich, high contrast.
- Mood: treasure-cave wonder, luxurious, electric.
- AVOID: outlines, brush strokes, paper grain, soft clay look, pastel colours, photorealism, pixel art, dull matte colours.`
  }
}

const GAME = `GAME CONTEXT: "Speed Miner", a cheerful mobile idle/arcade digging game. The player steers a small chunky drill vehicle DOWN through coloured rock layers, collecting ores, gems and relics, and upgrades it. THE DRILL RIG: an UPRIGHT vertical machine, NOT a plane, NOT a rocket, NO wings, shaped like a chubby upright capsule: a stubby rounded pod body with a big glass cockpit dome and a tiny smiling miner in a yellow hard-hat visible inside, two small stubby side arms, a short exhaust pipe on top, and a big spiral conical drill bit at the BOTTOM of the capsule, its tip pointing STRAIGHT DOWN (the machine is taller than wide, seen from the front). The default rig is friendly orange-yellow. It must read clearly at the size of a thumbnail.`

const BG = {
  magenta: `BACKGROUND - read this first. Fill every pixel that is not part of a drawing with solid, flat, pure magenta #FF00FF (red 255, green 0, blue 255), edge to edge, like a green screen. Not pink, not mauve, not a soft version of it. Never transparent or a checkerboard, never white, never a card or rectangle behind the drawings. The magenta touches the edge of every drawing on all sides. No ground shadow, no vignette, no gradient, no halo spreading into the magenta. The artwork itself contains NO magenta or hot pink.`,
  dark: `BACKGROUND - read this first. Fill every pixel that is not part of a drawing with one solid, flat, very dark navy-black #080614, edge to edge: no gradient, no vignette, no floor, no texture, no stars. Glows may bloom softly into the dark but must fade out well before the neighbouring drawing.`
}

const NOTEXT = `TEXT: no captions, no labels, no watermark, no signature, no logos, no numbers, no panel frames, no borders, no grid lines, no divider lines. The panels are only an invisible layout separated by plain empty background.`

/** Sheets. kind 'keyed' = isolated drawings on the background rule; 'scene' = full-bleed picture. */
export const SHEETS = [
  {
    id: 'brand', title: 'Logo and drill rigs', kind: 'keyed',
    what: `ONE landscape picture, 1376 x 768 pixels (16:9), holding exactly 3 separate drawings: the game LOGO centred across the top 40% of the picture, and below it, side by side, 2 DRILL RIGS (left and right, each about 55% of the picture height). Exactly 3 drawings, not 2, not 5.`,
    items: [
      `LOGO (top, centred horizontally, NOT pushed to the top-left): the words "SPEED MINER" as a bold chunky game-title lockup, the two words stacked or side by side, perfectly legible, spelled exactly S-P-E-E-D M-I-N-E-R, with a small spiral drill-bit emblem and a few speed lines integrated into the lettering. It is the only text in the picture.`,
      `DEFAULT DRILL RIG (bottom left): the standard friendly orange-yellow rig, shown from a slight front-side view, drill bit upright, facing the viewer, miner waving inside the dome.`,
      `PREMIUM GOLD DRILL RIG (bottom right): the SAME rig shape, proportions and miner, but a premium gold skin: shiny gold body, bright highlights, a few jewels on the side arms, a glittering sparkle trail. Same size as the default rig.`
    ],
    note: `The two rigs are the same machine in two paint jobs: identical shape, identical size, identical pose and viewing angle.`,
    text: 'LOGO'
  },
  {
    id: 'surface', title: 'Workshop and derrick surface scene', kind: 'scene',
    what: `ONE full-bleed landscape painting, 1376 x 768 pixels (16:9), of the surface mining base of the first planet, Earth, in a flat side view: the camera is square on from the side.`,
    items: [
      `Bottom third: a strip of grass over a thick cut-away of brown topsoil with a few stones and tiny coal and copper nuggets in it, flat horizontal ground line.`,
      `Left: a small chunky WORKSHOP building with a warm red wall, a dark roofed gable, a big garage door, one window, and a BLANK yellow sign above the door (no letters), two barrels (blue and red) beside it.`,
      `Centre-right: a DERRICK, a tall yellow-and-wood oil-derrick-style pump tower with a nodding pump arm.`,
      `Centre: the default orange-yellow DRILL RIG standing on the grass pointing its bit down at a small hole, ready to dive.`,
      `Sky: bright blue sky, two or three round fluffy clouds, a few round trees far away on soft hills. Sunny and inviting.`
    ],
    note: `Leave the upper-middle of the picture calm and open (sky) for a game HUD. No people besides the miner in the rig.`,
    text: 'NONE'
  },
  {
    id: 'ground', title: 'Ground tile swatches (4 zones)', kind: 'keyed',
    what: `ONE landscape picture, 1376 x 768 pixels (16:9), holding exactly 4 square ground TEXTURE SWATCHES side by side in one row, each about 300 x 300 pixels, with a wide even gap between them. ONE SINGLE ROW ONLY: exactly 4 swatches in total, NOT two rows, NOT 8, NOT 3, NOT 5; the picture is mostly empty background above and below the one row. Each swatch is a flat top-down-style texture of solid underground material filling its whole square edge to edge (like a game ground tile that could repeat), NOT a scene, NOT a cut-away with sky.`,
    items: [
      `SWATCH 1, TOPSOIL: warm brown soil #8b5a33 with darker clumps, tiny pebbles, small roots, and two or three tiny coal chunks and copper nuggets.`,
      `SWATCH 2, STONE LAYER: grey rock #6e6863 with lighter and darker slabs, cracks, a few embedded iron-grey nuggets and silver flecks.`,
      `SWATCH 3, CRYSTAL CAVES: dark purple rock #3d3460 with clusters of glowing violet amethyst crystals and small gold nuggets sparkling in it.`,
      `SWATCH 4, MAGMA LAYER: dark red-brown scorched rock #5a2e26 split by bright glowing orange lava veins and cracks, one red ruby gem embedded in it.`
    ],
    note: `The four swatches are ONE material system at four depths: same scale of detail, same lighting direction, increasingly dark and dangerous from left to right. The swatch edges are crisp and straight.`,
    text: 'NONE'
  },
  {
    id: 'ores', title: 'Six ore and gem icons', kind: 'keyed',
    what: `ONE landscape picture, 1376 x 768 pixels (16:9), holding exactly 6 separate collectible ICONS laid out 3 across and 2 down, each about 300 pixels wide, read left to right along the top row and then the bottom row. Exactly 6 icons, not 4, not 8. Each icon is ONE single object seen from the front, centred in its own cell.`,
    items: [
      `COAL: a lump of black coal with a few shiny facets.`,
      `COPPER: a nugget of orange-brown copper ore.`,
      `GOLD: a bright yellow-gold nugget.`,
      `RUBY: a cut red ruby gemstone.`,
      `DIAMOND: a cut, sparkling pale-cyan-white diamond.`,
      `HELIUM-3 CRYSTAL (moon ore): a tall cyan glowing six-sided crystal prism cluster.`
    ],
    note: `All six are the same family of collectibles: same size (about 70% of its cell), same lighting, same level of detail, the value rising visibly from coal to crystal. Each reads instantly as a different material even as a tiny thumbnail.`,
    text: 'NONE'
  },
  {
    id: 'relics', title: 'Three relics and a moon globe', kind: 'keyed',
    what: `ONE landscape picture, 1376 x 768 pixels (16:9), holding exactly 4 separate drawings in ONE row, left to right, each about 300 pixels wide and centred in its quarter of the picture. Exactly 4 drawings, not 3, not 6.`,
    items: [
      `AMMONITE RELIC: a spiral fossil shell, ancient prehistoric find.`,
      `ANCIENT COIN RELIC: a big old gold treasure coin with an embossed crown, slightly worn.`,
      `GEAR RELIC: a chunky old brass cog-wheel from a lost workshop.`,
      `MOON PLANET GLOBE: a round cratered grey-silver moon sphere, a small planet seen as a globe, lit from the top left, craters and soft dark patches, a thin blue-white rim light. It is a ball, complete and round.`
    ],
    note: `The three relics are collectible treasure icons of the same size, each in its own material (stone, gold, brass), the globe is slightly larger (about 80% of its quarter).`,
    text: 'NONE'
  },
  {
    id: 'ui', title: 'HUD and UI kit sample', kind: 'keyed',
    what: `ONE landscape picture, 1376 x 768 pixels (16:9), a UI KIT SAMPLE sheet: exactly 5 separate interface pieces laid out loosely with plenty of space between them. Each is a finished game UI element, NOT a screenshot of a whole screen.`,
    items: [
      `COIN PILL (top left): a wide rounded capsule pill with a shiny gold coin icon at its left end and the number "12,450" in bold type.`,
      `FUEL BAR (top right): a wide rounded capsule bar with a small orange fuel-can icon at its left end, an orange-to-green fill about 70% full, the empty remainder dark.`,
      `SHOP UPGRADE ROW (middle, wide): a wide rounded row card with a drill-head icon in a rounded square at its left, the words "Drill Head" with a small "Lv 4" below it, and a rounded yellow price button "$450" at its right end.`,
      `DRILL BUTTON (bottom left): a BIG chunky rounded GREEN button with a small drill-bit icon above or beside the word "DRILL" in big bold type, a bright top highlight and a darker pressed-edge underside so it looks pressable.`,
      `HAUL CARD (bottom right): a rounded card with a title "HAUL", three small ore icons in a row, the amount "+$1,240" in big bold gold type, and a small green "COLLECT" button at its bottom.`
    ],
    note: `All five pieces share ONE visual system: the same corner radius, the same materials, the same type. Text is ONLY the exact strings quoted above, spelled exactly, in a bold rounded game font, all easily legible.`,
    text: 'UI'
  },
  {
    id: 'cover', title: '16:9 cover composition', kind: 'scene',
    what: `ONE full-bleed landscape key-art painting, 1376 x 768 pixels (16:9), a store COVER image for the game: no text of any kind.`,
    items: [
      `HERO: the orange-yellow DRILL RIG big in the centre-left foreground (about 60% of the picture height), tilted diagonally as it dives down and to the right, its spiral bit biting into rock, the miner grinning with a thrilled face, rock chunks and dust flying.`,
      `Around and behind it: a cutaway of colourful underground layers (brown soil, grey stone, purple crystal cave, glowing red magma) stacked from the top to the bottom of the picture, with gems, gold nuggets and coins bursting out toward the viewer.`,
      `Composition: one clear focal hero, strong diagonal motion, high contrast, a clear bright subject on a slightly darker surround, the top-right corner open and calm.`
    ],
    note: `It must read at a tiny card size on a game portal: a big simple silhouette, a strong colour contrast, an emotional face. No text, no logo, no UI.`,
    text: 'NONE'
  }
]

export function buildPrompt(styleKey, sheet) {
  const st = STYLES[styleKey]
  const parts = [
    `WHAT COMES BACK: ${sheet.what}`,
    GAME,
    st.block,
    `THE SUBJECTS, in reading order:\n${sheet.items.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
    sheet.note
  ]
  if (sheet.kind === 'keyed') parts.push(BG[st.key])
  else parts.push(`BACKGROUND: this is a complete full-bleed painting, no magenta, no transparent areas, no border, no frame, no letterbox bars.`)
  parts.push(sheet.text === 'NONE' ? NOTEXT : sheet.text === 'LOGO'
    ? `TEXT: the ONLY text is the logo lettering "SPEED MINER". No captions, no labels, no watermark, no other words, no panel frames, borders or divider lines.`
    : `TEXT: the ONLY text is the exact strings quoted in the subjects above. No captions, no labels, no watermark, no other words, no panel frames or divider lines.`)
  parts.push(`BEFORE YOU CALL IT DONE: count the drawings (${sheet.kind === 'scene' ? 'one picture' : 'the exact number above'}); check there are no extra words; check the style rules above are obeyed in every part; check nothing is cut off at the edge. OUTPUT: one image, landscape 16:9, 1376 x 768 pixels, in exactly the style described.`)
  return parts.join('\n\n')
}
