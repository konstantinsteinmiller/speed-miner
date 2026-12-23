# Speed Miner — smash-success-hit roadmap (resume file)

Game: idle/arcade driller (raw version "Deep Driller" lives in `old-tech-game-root/`, kept as reference, git-ignored).
Shell: Vue 3 + Vite portal shell inherited from the Volt Ball repo; the Volt platformer is archived in `_volt-donor/`.

## Done (2026-11-28)
- Phase 1 migration: engine in `src/game/miner/` (plain ES modules, 60 Hz step), Vue UI in `src/components/miner/`, scene `src/views/MinerScene.vue`,
  save = key `miner` of the `speed_miner_state` blob, ads/pause/audio gates wired through the shell, `window.__game` debug handle (dev/localhost only).
- i18n: `miner.*` namespace in all 39 locales; en + de fr es pt pt-PT it nl pl tr ru hand-translated (ported); 28 locales still English → parity test fails for them.
- Type-check, production build and all other tests green. Phone (390×844@3) + desktop layouts checked.

## Open — measured
1. 28 locales need translation: ar az bg ca cs da el eo fi gl hi hr hu id ja kk ko lt lv nb ro sv th uk uz vi zh-TW zh (`tests/i18nParity.test.ts`).
2. Sharpness: blur-probe on 390×844@3 says SOFT (underground tiles BLURRY): terrain patterns are cut at 64 px/tile and scaled up. Fix in the painted-art/renderer pass.
3. Splash logo is a placeholder SVG (`public/images/brand/speed-miner-logo.svg`); no covers/icons/music/SFX painted yet (code-synth audio only).
4. Platform builds, audit (`pnpm audit:builds`) and portal ids still carry Volt leftovers to hunt (env files, wavedash.toml, art-desk.config.json, scripts/art).

## Next phases (ask before each)
0. Honest assessment + platform fit (idle/dig genre on CrazyGames/Poki/Playgama/YouTube), 10+ min playtime, CTR, D1.
2. Three art styles via Art Desk → owner picks one.
3. Painted production art (ground, ores, rig, drills, UI kit, logo, covers).
5–9. Game feel, sound/music, onboarding, balance (tools/balance in old-tech-game-root), retention.
10–12. Startup speed, playtest pass, portal release.

## Phase 0 assessment (2026-11-28) — report: https://claude.ai/artifact/MjCFvfvjt4p5RSDyDCvx9v
Scores (estimates, not playtest results): premise 7, core loop 6.5, progression 8, first 60 s 5, visual identity 4.5, UI 5.5, audio 3.5, portal readiness 6.
Measured with the balance bots (`node tools/balance/balance.mjs fit 360 5`): 10 min ≈ 13 runs, 37–40 upgrades, 191–202 m; 1 h ≈ 500 m on target curve; Earth core after ~170–190 min.
Targets: 10+ min realistic; 15+ min stretch; 5%+ CTR stretch (needs painted cover); 10%+ D1 realistic but unproven.
Portal fit: CrazyGames good ("Deep progress" row), Playgama good, Poki medium, YouTube Playables medium.
Only a human playtest / Basic Launch can show: fun of the first 60 s, real session length, quit points, D1, cover CTR.
Phase 2 (three painted art styles via Art Desk) and the 39-locale translation run in parallel — see art-styles/ and src/i18n/locales.
- 2026-11-29: world has no side limits (chunked infinite world in world.js, camera free); currency shown with public/images/icons/coin_128x128.webp via CoinIcon.vue.
- 2026-11-29 (parallel to art): first-timer relief (fuel ×1.6/1.3/1.15 on runs 1–3, `firstRunFuelMult`), wordless first-purchase nudge (tut bit 4), Volt leftovers swept (scene chunk preload, leaderboard worker, legacy save key, audit rules, README). `audit:builds` poki / crazy-web / playgama clean (~1.5 MB total).
- 2026-11-29: wordless steering lesson (first run, gone after 0.6 s of real steering), coin burst into the money pill on payouts, phone sheet shows one goal and scrolls the highlighted first purchase into view; dev watcher/Tailwind ignore art-styles and archives (art writes were reloading the page).
  First-timer measurement (no steering): run 1 = ~39 s, 67 m, 431 coins → ~10 upgrades affordable at once; **revisit in the balance pass** (the first payout may be too generous).
- 2026-11-29: all game UI restyled to the tech-plate material (`_tech.sass`, as in Mega Droid); coin explosion (`src/use/useCoinExplosion.ts`, from Merge Idle War) on haul collect/double, offline collect, daily claim and daily-job claim. 599 tests green; phone + desktop screenshots SHARP.
- Phase 2 art styles painted: `art-styles/report/speed-miner-art-styles.html` (A gouache, B clay, C neon; recommended C). **Waiting for the owner's pick.** Open re-rolls: B ores, 3 relic boards, B + C UI. Painting profile: set in the git-ignored `art-desk.config.local.json`.
- 2026-11-29: owner picked **style A (Toy Diorama Gouache)**. Player = capsule hull + porthole window + two pneumatic side vents (steam when steering) on a drill platform with swappable heads.
  Production pipeline: `scripts/art/miner/{sheets,paint,slice}.mjs` (22 sheets, text-only, the project's own Art Desk profile) → `public/images/art/**` + `src/game/miner/art-index.json`; engine drop-ins in `art.js` / `paintedSprites.js` / `render.js` (tested with placeholders).
  Painting was quota-blocked at 01:27; scheduled for 03:05 (`paint.mjs --at 03:05`). Next: `node scripts/art/miner/slice.mjs`, review each sheet, tune rig offsets + workshop SIGN, then the painted UI kit (sheet `ui`) and logo wiring.
- 2026-11-29: **style A production art painted and live** (107 sprites, 1.4 MB, `public/images/art/`): rig + 6 drill heads, ores, blocks, relics, 9 ground textures, surface scenery, painted UI kit (`art-ui.sass`, on with `html.miner-art`; tech plates stay the fallback), logo. Account: the second painting account. `paint.mjs` retries hourly on a usage limit.
- Font: Baloo 2 + Nunito (Cyrillic) replace Russo One. Floating pickup labels rebuilt (`labels.js`: chunky outlined lettering, item icon, pop/overshoot/squash, sunburst for finds); DOM banners pop in; toasts now leave on their own.
- Open: zone "Mushroom Caves" art now has no mushrooms (rename?); PWA icons + covers not painted; planet-tinted ground only checked on Earth; balance pass (first payout generous).
- 2026-11-29 (stopped on usage limit): in progress = the "not done" list. Cover + app-icon plates queued (`paint.mjs cover-landscape cover-portrait cover-square app-icon` → `art-sheets/painted/`; slicer skips them). TODO: `scripts/art/miner/covers.mjs` (composite painted logo, CrazyGames sizes, PWA icons 192/512), balance of first payout (`node tools/balance/firstrun.mjs 60`), planet ground check, then playbook phases 5–11 (juice, sound + music, onboarding, retention, startup speed, playtest pass).
- 2026-11-29 (pm): speed boosts (daily free +60 % for one run; 1×|1.5× switch, rewarded or 1/3 of the record run pay, 2 min) in `boost.js` / `BoostBar.vue`; painted surface with parallax hills, grass, sky, turning pulley + rope, wooden pumpjack, flag; loading screen with painted cave + digging mini rigs inlined in `index.html` (`scripts/art/miner/loader.mjs`); lazy art tiers (`artTiers.js`, 27 files before play); goals under the coin pill (`GoalsHud.vue`); painted button icons, red button, bar fills, planets, confirm dialog with art, themed scrollbars, ribbon 3-slice; covers + PWA icons (`covers.mjs`, `art/covers/`).
  Open: #sound-1 music (Opus subagent running), balance, planet-tint check, human playtest.
- 2026-11-29 (later): drill boring animation (8-frame sheets baked from the painted heads, `drillanim.mjs`), pickup badges around the rig with summed stacks and flying icons (`collect.js`), painted burst star/puff, pebble debris behind the rig, rope visible all the way and tied to the antenna, fuel/cargo fills fixed, combo icon, time machine find (5 chests), dwarf town easter egg (`dwarf.js`: ~10 % of Earth runs, x 13–37 right of the rig, 122–131 m, pays once a day, dwarfs panic and swear; cheat `cmonc`/`cmarc` then Ctrl+Shift+D), tower + hut upscaled.
- 2026-11-29: #sound-1 music done by Opus subagent — 3 gameplay + 3 deep (>= 500 m) loops, report `scripts/music/miner/report/index.html`; A/A wired (`MUSIC_PICK`, `install.mjs <play-x> <deep-y>`). Waiting for the owner's pick (by ear; nobody has listened yet).
- 2026-11-29: owner picked **gameplay B + deep C** music (installed). Simulated verlet winch rope (`rope.js`), pneumatic side jets, last-dash boost (< 25 % fuel, 10 s at 2×, uncontrollable, frozen fuel, 1/2 record run pay or rewarded, once a run), floating labels get fixed places below/beside the rig, painted pivot bolt, modal button text wraps, dropdown caret socket.
- 2026-11-29: air jets fire on the steering side; combo chip eases in once, only the number ticks; drill spin phase is accumulated (was random frames); painted sparks + bit glint + stars on broken rock; magnet 220 m, laser 330 m, blaster 400 m, core 500 m, tunnel 10k; moon at 500 m (later planets 1000 m). Sim: moon ~2 h, laser/blaster/core never bought in 6 h (prices unchanged) - balance pass still open.
- 2026-11-29 (later): roadmap #1 (4 s Moon look at first start, painted Moon surface), #hot-1 (code-drawn sprites made on demand: throttled startup 29-40 s -> about 15 s; audio fetched at low priority), #sound-1 (24 effects x 5, `pnpm sfx:lab`, set A installed - owner picks, then `pnpm sfx:install effect=B ...`), #loading-1 (painted bar, crawler drill, quote), #2 (so-close diamond on runs 1,4,7 with refill offer), #4, #5 done; daily collect takes finished missions; obfuscator removed from all builds. Open: #3, #6, #7, balance pass, human playtest. GitHub Pages workflow is manual-start only.
- 2026-11-29: owner picked the sound effects; installed, recorded in `scripts/sfx/miner/picks.json`.
- 2026-11-29: batch - bars never squashed (tiled middle slice), globe on language, rope loops cut, village stutter reduced, x3 video on haul and daily, helping fuel cans (dives 1-3), Esc on all windows, music slider (default 0.12), last dash steerable 15 s at 1.75x speed / 2x power, first free then quarter of record (video on ad builds), 1.5x price halved, mission prizes (boost time, free dash), first core upgrade costs 1, painted chevron, barrel shows dive count with running miner.
- 2026-11-29: roadmap #6 done (drop-out events on Poki builds, counters in the save; see TELEMETRY.md); free +60 % boost available from the very first screen, once a day. Portal ids that belonged to other games blanked (Poki, Wavedash, GameMonetize): fill in Speed Miner's own before uploading.
- 2026-11-29: roadmap #8 done (leaderboard worker deployed, badge on the haul screen, button left of music; Poki/Yandex/Playgama bake a modelled board, badge only). Open: Playgama's own board needs a dashboard leaderboard id and public token.
- 2026-11-29: magnet (220 m) and laser (320 m) bore heads unlock by depth, free. Release prep: portal mute/pause reach the game audio; first-load ad plays on GamePix/GameMonetize; narrow-phone HUD, landscape tabs and toast fixed; ground edge softened. Before upload: own portal ids (Poki, Wavedash, GameMonetize; Glitch ids are shared studio placeholders), Playgama leaderboard id + public token, re-add worker/ to git (the staged copy is the donor's).
- 2026-12-23: five more planets after Pyra (Titan, Sylva, Prisma, Volta, Umbra; 10 ores, 15 relics, 5 sets, all 39 locales). Travel depth now 500 m + 100 m per planet (Moon 500, Mars 600, Europa 700 ... Umbra -> Earth 1400, rising on the next lap). Paintings in progress: see ui-todo.md.
