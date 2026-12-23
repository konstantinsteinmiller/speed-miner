# Speed Miner

Speed miner is an incremental mining game starting mediocre at first and increasing like crazy with upgrades, speed boosts and random luck finds.

## Short description

Drill down, grab the shiny stuff, upgrade, go again. Faster every time. How deep can you get before the fuel's gone?

## Description

Okay, so you get a tiny drill and a whole planet under your feet. Dig, scoop up gold and gems, get winched back up when the fuel dies and blow your haul on upgrades. Then you go WAY faster. Unlock magnet, laser and blast heads, smash into a hidden dwarf town, hit Last Dash for one wild final push, and keep going until you reach the Moon (yes, there's drilling up there too). "Just one more run" is a lie you will tell yourself a lot.

## How to play

1. **Dive.** Your drill goes down on its own. You just steer it.
2. **Grab stuff.** Drill through ores to scoop them up. Chain them quickly for a combo.
3. **Watch the fuel.** Red cans top you up. Gas pockets and magma eat it. Hard rock burns it faster.
4. **Haul it home.** When the tank's empty (or you hit Surface), the winch pulls you up and you get paid.
5. **Upgrade.** Better drill head, engine, tank and cargo space. The pump tower even earns while you're away.
6. **Unlock bore heads.** Dig deep enough and you get the magnet (220 m), laser (320 m) and blast head (450 m) for free.
7. **Go further.** Reach 500 m and you can travel to the Moon. Nine more worlds wait after that, each one 100 m deeper: 600 m to Mars, 700 m to Europa, and on out to Umbra.

Extra goodies: running low? **Last Dash** gives you a super fast final stretch, and the first one's free. There are 36 relics to collect, daily rewards and missions, paint jobs for your rig, and a few things underground we're not going to spoil.

## Controls

| What | Computer | Phone / tablet |
|---|---|---|
| Start drilling | Click or Space | Tap |
| Steer | Move the mouse, or A / D, or the arrow keys | Hold and drag |
| Back to the surface | W or Up arrow, or the Surface button | Surface button |
| Last Dash | E, or the Last Dash button | Last Dash button |
| Collect your haul | Space, or the Collect button | Collect button |
| Close a window | Esc | Close button |

If you steer with the keys, the mouse stops steering until you click back into the game, so you can reach the buttons without dragging your drill along.

**One-button version (itch.io):** on a computer, Space starts the dive and every tap turns the drill: down, left, down, right. The mouse is only for buttons. Phones and tablets play the same as above.

## Categories and Tags

### CrazyGames

Only the values of the submission form. Reasoning and data: `reports/cg-listing-2026-11-30/report.md` (30 November 2026).

**Category:** Simulation
**Tags (priority order, cut from the end if the form allows fewer):** Mining, Incremental, Collect, 2D, Casual, Mouse, Cartoon, Idle

- Never tag **2 Player**, **Offline**, **Merge** or **Minecraft**.
- Also left out on purpose: Tycoon, Management, Relaxing, Skill, Funny, One Button (only the itch.io build is one-button).
- I found no drill, upgrade, gems or Moon tag, so those words belong in the description.
- Fallback if reach among idle players matters more than a matching expectation: category **Clicker**, same tags with Idle moved to second.

### Poki

Exact Poki labels. Judgement, not measured: test the lead against Skill Games when the playtest form allows it.

**Categories:** Idle Games (lead), Skill Games, Simulation Games, Mouse Games

### itch.io and other portals (generic keywords)

**Categories:** Simulation, Casual, Arcade, Idle
**Tags:** mining, drilling, digging, incremental, upgrades, idle, collect, gems, treasure, moon, 2D, painted style, cartoon, casual, single player, mobile, one button (itch.io)

## Cover and Video Notes

- Cover: the drill capsule smashing through the ceiling of a hidden dwarf town, rocks flying, dwarfs fleeing (`promotion/`). Second version for an A/B test: the capsule alone on a plain teal background (`promotion/A/`). No text in the generated art; the `-logo` files carry the real logo.
- CrazyGames: logo never top-left (bottom left on wide sizes, top right on squares, bottom centre on tall ones). Preview videos: `pnpm preview:video:cg` (16:9, 2:3 at 1080x1620, and 9:16). **Check the size before uploading:** CrazyGames caps previews at 50 MB and the script's `high` files came out at about 60 MB, so they had to be re-encoded.
- Poki: no logo and no text (`promotion/speed-miner-800x800.jpg`, or the one in `promotion/A/`). A 5 s square hover loop is still to be made.
- Screenshots: `promotion/screenshots/`. Gameplay clips: `pnpm preview:video`.
- Trailer: diamond smash hook, first dig, upgrades, new bore heads, dwarf town, Last Dash, Moon, so close, one more run (`pnpm cinematic-trailer`).


- [] #set-genre please go to https://app.poki.dev/hyperg8/games/d1/settings/categories  
and choose the absolute best fit genre, additional    
genres, mechanics, themes to maximize players         
average play time for this game title. use the same profile as the deploy poki script