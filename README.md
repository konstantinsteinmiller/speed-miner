# Speed Miner

An idle/arcade driller. Steer a drill down through coloured rock, collect ores, gems and relics, haul them up, spend the money
on upgrades, then dig deeper, to the Earth core and on to the next planet. The world has no side limits: keep steering left or
right and new ground keeps generating.

## Where things live
- **Engine:** `src/game/miner/` — plain ES modules on Canvas2D, fixed 60 Hz step. `world.js` (endless chunked world), `run.js` (one drill run),
  `state.js` (the save record and the economy), `config.js` (zones, ores, relics, planets, machines, skins), `render.js`, `audio.js` (Web Audio synth).
- **UI:** `src/components/miner/` (HUD, workshop, haul card, modals) over the engine through `src/game/miner/host.ts`; scene `src/views/MinerScene.vue`.
- **Shell:** portal SDK layer, ads abstraction, pause gates, `SaveManager` cloud save (one blob, `speed_miner_state`; the game record is its `miner` key),
  39 locales in `src/i18n/locales` (every string is a `miner.*` key).
- **Balance:** `node tools/balance/balance.mjs fit 360 5` plays the real game with bots and compares with the target curve.
- **Art:** `art-styles/` (style exploration), `scripts/art/art-desk` (Gemini painting loop).
- **Plan:** `speed-miner-smash-success-hit-roadmap.md` is the resume file.
- `old-tech-game-root/` is the raw original (reference, git-ignored); `_volt-donor/` is the archived Volt Ball platformer the shell came from.

## Commands
```
pnpm dev                 # local dev
pnpm test                # vitest
pnpm type-check          # vue-tsc
pnpm build:poki          # a portal build (see package.json for the others)
```

## Sound lab

`pnpm sfx:lab` renders five variants of every gameplay effect and writes `scripts/sfx/miner/report/index.html`; pick there and run the command it prints (`pnpm sfx:install effect=B ...`). The sample libraries are listed in `scripts/music/miner/LICENSES.md`.
