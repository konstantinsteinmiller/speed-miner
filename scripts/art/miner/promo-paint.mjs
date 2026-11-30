/**
 * Paints the store covers (roadmap #120): four scenarios in 16:9, then the chosen one in the other shapes.
 *   node scripts/art/miner/promo-paint.mjs [--dry] [job ...]     a named job is painted again
 *   --ref <file>   attach this painting, so another shape of a scenario keeps its hero and palette
 * Uses the same signed-in Gemini profile and usage ledger as paint.mjs (art-desk.config*.json).
 * Masters land in art-sheets/promotion/painted/ (a re-roll keeps the old one in replaced/).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { Gemini } from '../art-desk/gemini.mjs'
import { imageSize } from '../art-desk/jobs.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const outDir = join(root, 'art-sheets', 'promotion', 'painted')
mkdirSync(outDir, { recursive: true })

const SHAPES = {
  '16x9': ['landscape 16:9, 1376 x 768 pixels', 'WIDE shot. The hero stands a little right of centre; the lower LEFT corner stays calmer and darker so a title can be laid over it later.'],
  '4x3': ['landscape 4:3, 1200 x 896 pixels', 'Few things, each BIG: this is shown very small. The lower third stays calmer so a title can be laid over it later.'],
  '1x1': ['square 1:1, 1024 x 1024 pixels', 'Few things, each BIG: this is shown very small. The bottom fifth stays calmer so a title can be laid over it later.'],
  '2x3': ['portrait 2:3, 848 x 1264 pixels', 'ONE vertical gesture. The hero fills the middle; the dwarfs stand clearly ABOVE the bottom quarter, which holds only rocks, so a title can be laid over it later.'],
  '9x16': ['tall portrait 9:16, 768 x 1376 pixels', 'ONE vertical gesture read from top to bottom, not a sideways picture turned upright. The hero fills the middle; the bottom fifth stays calmer so a title can be laid over it later. Nothing important in the top or bottom tenth.']
}

const HERO = `THE HERO (the game's own vehicle, draw it exactly like this): a chubby upright ORANGE-YELLOW drill capsule with brass rivets and a short antenna; a round brass PORTHOLE showing a cute miner kid in a yellow hard-hat with a lamp; one short grey pneumatic vent on each side; a flat steel platform with a yellow-and-black hazard stripe under the capsule; and under that a big silver SPIRAL drill bit pointing down.`

const STYLE = `STYLE - "TOY DIORAMA GOUACHE": chunky hand-painted gouache, like the box art of a premium wooden toy set. Opaque paint with visible but controlled brush strokes, soft paper grain, warm sunlit top-left light, one shadow tone and one highlight per shape, rich saturated colours. EVERY shape has a thick warm dark-brown outline (#3b2416). Rounded, chunky toy shapes with big simple silhouettes.
AVOID: glossy 3D render look, neon, flat vector art, photorealism, thin outlines, pixel art, four-point sparkle stars and lens flares.`

const RULES = `WHAT MAKES IT GET CLICKED (follow all):
- This is seen 200 pixels wide, for a fraction of a second, among forty other games.
- ONE subject, enormous: the hero fills at least half of the picture's height.
- The miner's FACE is the hook: large, clear, with a strong emotion; the porthole is big enough to read it.
- The brightest and most saturated colours meet at one focal point; the edges are darker and quieter.
- Clear movement: everything points along the drilling direction.
- Three depths: something big cropped in front, the sharp hero, softer rock behind.
- Nothing important within the outer tenth on any side.`

export const SCENES = {
  face: `THE SCENE - "FACE FIRST": a very close, low shot of the hero bursting toward the viewer out of dark rock. The porthole is HUGE, in the upper middle: the miner's eyes wide and mouth open in a delighted yell. The spiral drill below throws rocks and gold nuggets past the camera. A few very large gems (ruby, emerald, sapphire) tumble toward the viewer. Background: deep cool blue-violet rock, so the orange hero pops.`,
  layers: `THE SCENE - "THE DIVE": a bright cut-away of the ground. A strip of blue sky, green grass and a small wooden drill tower at the very top; under it broad colourful rock layers (brown soil with coal, grey stone with silver, a purple crystal cave, an orange magma band) and at the bottom a blazing golden treasure layer full of diamonds. The hero, huge, drills straight down a fresh shaft through the layers toward the treasure, the miner grinning, rocks flying out.`,
  sofar: `THE SCENE - "SO CLOSE": the hero hangs head-down-forward just above an ENORMOUS glowing ice-blue diamond, bigger than the capsule, buried in dark rock; the drill tip is a hair away from touching it. The miner presses against the porthole glass, eyes enormous and sparkling, mouth wide open. The diamond lights everything from below with cold blue light against the warm orange hull. A tiny red fuel gauge needle on the capsule is almost empty.`,
  dwarfs: `THE SCENE - "BREAKTHROUGH": the hero smashes through the ceiling of a hidden underground dwarf village, rock and timber exploding outward, the miner's face astonished and laughing. Below, three or four big-bearded little dwarfs in pointed caps leap out of the way with comic shocked faces, their small crooked houses lit with warm windows. Heaps of gold between the houses. Cool teal cave behind.`,
  plain: `THE SCENE - "THE HERO": a poster of the hero ALONE, enormous, bursting toward the viewer and drilling downward. The capsule with its drill fills about four fifths of the picture's height. The porthole is big and the miner's face large: eyes shut with joy, mouth wide open laughing. BACKGROUND: PLAIN and calm, a smooth deep teal-blue, lighter right behind the hero (a soft round glow) and darker toward the edges, with only a few broad soft brush strokes. A few brown rock chunks and two or three gold nuggets fly off the drill, none of them large. NO village, NO houses, NO dwarfs or other characters, NO cave details, NO scenery, NO ground.`
}

const PLAIN_LAYOUT = 'The hero centred and as large as the shape allows, plain background all around; nothing but plain background in the lower left and lower right corners.'
const SAME_COVER = 'THE ATTACHED PICTURE is the same cover in another shape: keep the same hero, face, palette, light and scene, and compose it anew for this shape.'
const HERO_ONLY = 'THE ATTACHED PICTURE shows the hero: keep exactly this vehicle, face, paint style and light. Take NOTHING else from it: no houses, no dwarfs, no gold piles, no rocks framing the picture.'

export const promptFor = (scene, shape, refNote = false) => `WHAT COMES BACK: ONE full-bleed painted game cover illustration, ${SHAPES[shape][0]}, edge to edge, no frame and no border.
${refNote ? `\n${scene === 'plain' ? HERO_ONLY : SAME_COVER}\n` : ''}
${HERO}

${SCENES[scene]}

LAYOUT: ${scene === 'plain' ? PLAIN_LAYOUT : SHAPES[shape][1]}

${STYLE}

${RULES}

NO TEXT of any kind: no title, no letters, no numbers, no logo, no watermark, no user interface.`

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const read = (f) => (existsSync(join(root, f)) ? JSON.parse(readFileSync(join(root, f), 'utf-8')).gemini ?? {} : {})
  const cfg = { ...read('art-desk.config.json'), ...read('art-desk.config.local.json') }
  const profileDir = join(homedir(), cfg.profileDir.replace(/^~[\\/]/, ''))
  const ledger = join(homedir(), '.art-desk', cfg.usageFile ?? 'usage-gemini.json')
  const today = () => new Date().toISOString().slice(0, 10)
  const usage = () => { try { return JSON.parse(readFileSync(ledger, 'utf-8')) } catch { return {} } }
  const count = () => { const u = usage(); u[today()] = (u[today()] ?? 0) + 1; writeFileSync(ledger, JSON.stringify(u, null, 2)) }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const args = process.argv.slice(2)
  const dry = args.includes('--dry')
  const refI = args.indexOf('--ref')
  const ref = refI >= 0 ? resolve(args[refI + 1]) : null
  const named = args.filter((a, i) => !a.startsWith('--') && (refI < 0 || i !== refI + 1))
  const found = (id) => ['jpg', 'png', 'webp'].map((e) => join(outDir, `${id}.${e}`)).find(existsSync)
  // a job is <scene>-<shape>; with no names, the four scenes in 16:9 that are not painted yet
  const queue = (named.length ? named : Object.keys(SCENES).map((s) => `${s}-16x9`).filter((id) => !found(id)))
  for (const id of queue) {
    const [scene, shape] = id.split('-')
    if (!SCENES[scene] || !SHAPES[shape]) throw new Error(`unknown job ${id}`)
    writeFileSync(join(outDir, '..', `${id}.md`), `# ${id}\n\n\`\`\`text\n${promptFor(scene, shape, !!ref)}\n\`\`\`\n`)
  }
  console.log(`queue: ${queue.join(' ') || '(nothing)'}; used today ${usage()[today()] ?? 0}/${cfg.dailyCap}`)
  if (dry || !queue.length) process.exit(0)

  if (!ref) process.env.ART_DESK_NO_REF = 'texture' // text only: no attachment to be read as an edit request
  const gem = new Gemini({ root, profileDir, url: 'https://gemini.google.com/app', chrome: null, chromeArgs: [], log: (m) => console.log(m) })
  let failed = 0
  for (const [n, id] of queue.entries()) {
    if ((usage()[today()] ?? 0) >= cfg.dailyCap) { console.log('daily cap reached'); break }
    if (n) await sleep((cfg.gapSeconds + Math.random() * cfg.jitterSeconds) * 1000)
    const [scene, shape] = id.split('-')
    try {
      console.log(`>>> ${id}`)
      const { bytes } = await gem.paint({ refFile: ref, prompt: promptFor(scene, shape, !!ref), timeoutMs: 420_000 })
      count()
      const size = imageSize(bytes)
      const old = found(id)
      if (old) { mkdirSync(join(outDir, 'replaced'), { recursive: true }); renameSync(old, join(outDir, 'replaced', `${id}.${Date.now()}.${old.split('.').pop()}`)) }
      writeFileSync(join(outDir, `${id}.${size?.type ?? 'jpg'}`), bytes)
      console.log(`done ${id}: ${size?.w}x${size?.h}`)
    } catch (e) {
      if (e.counted) count()
      failed++
      console.log(`FAILED ${id}: [${e.code}] ${e.message}`)
      if (['QUOTA', 'SIGNED_OUT', 'CONSENT'].includes(e.code)) break
    }
  }
  await gem.closeWindow?.()
  process.exit(failed ? 2 : 0)
}
