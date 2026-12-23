# Speed Miner

Drill down, grab the shiny stuff, upgrade, go again. Faster every time.

**Play it here:** [Speed Miner](https://konstantinsteinmiller.github.io/speed-miner/)

You get a little drill and a whole planet underneath it. Steer through the rock, scoop up ores, gems and relics, get
winched back up when the fuel runs out and spend it all on a meaner drill. Magnet, laser and blast heads, a hidden dwarf
town, a Last Dash for the final metres, and the Moon at 500 m (each planet after it asks 100 m more). The world has no side limits either: keep steering and new
ground keeps showing up.

## How to play

Your drill goes down by itself, you steer. Mind the fuel, grab as much as you can carry, haul it up, upgrade, repeat.
The full text for store pages is in [description.md](description.md).

## Controls

| What | Computer | Phone / tablet |
|---|---|---|
| Start drilling | Click or Space | Tap |
| Steer | Mouse, A / D or arrow keys | Hold and drag |
| Back to the surface | W or Up arrow | Surface button |
| Last Dash | E | Last Dash button |
| Collect | Space | Collect button |
| Close a window | Esc | Close button |

## For developers

Vue 3 + Vite, the game itself is plain canvas JavaScript in `src/game/miner/`.

```sh
pnpm install
pnpm dev                 # the game on a local server
pnpm exec vitest run     # tests
pnpm type-check
```

| Command | What it does |
|---|---|
| `pnpm build:<portal>` | portal builds (`crazy-web`, `poki`, `playgama`, `gamepix`, `gamemonetize`, `yandex`, `itch`, …) |
| `pnpm preview:video` | gameplay preview clips into `preview-videos/` |
| `pnpm cinematic-trailer` | the narrated trailer |
| `pnpm sfx:lab` | listen to and pick sound effects |
| `pnpm leaderboard:seed` | the modelled leaderboard for portals that allow no network calls |

Store art lives in `promotion/`. Portal drop-out events are listed in [TELEMETRY.md](TELEMETRY.md).
