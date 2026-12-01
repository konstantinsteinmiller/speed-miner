# Drop-out events

Sent on the **Poki** builds through `PokiSDK.measure(category, what, action)`; read them in P4D. No other portal offers
a channel for custom events, and several forbid outside analytics, so other builds send nothing. No personal data:
only the labels below. On localhost the events are also listed in `window.__events`.

Code: `src/game/miner/telemetry.js` (rules), `src/use/useTelemetry.ts` (the way out).

| category | what | action | when |
|---|---|---|---|
| session | `new` / `returning` | reached | the game starts |
| playtime | `30s` `1m` `2m` `3m` `4m` `5m` `6m` `8m` `10m` `12m` `15m` `20m` `25m` `30m` `45m` `60m` | reached | that much active play in this session (pauses and background time do not count) |
| away | screen: `surface` `shop` `drill` `return` `results` | last playtime mark | the page goes to the background (closing the tab included, where the browser lets it through) |
| run | `1`…`10`, `11-15`, `16-20`, `21-30`, `31+` | start / complete | a bore run starts / is booked. A start without a complete is a player who left mid-dive |
| run | `with-speed` | reached | a run began with 1.5x switched on |
| runend | `fuel` / `manual` | reached | why the run ended |
| depth | `50m` `100m` `150m` `220m` `320m` `400m` `450m` `500m` | reached | first time ever that deep (220/320/450/500 unlock bore heads and the Moon) |
| moon | `preview` | visible | the four-second look at the Moon |
| gift | `boost` | visible / interact | the free +60 % button was on screen / was claimed |
| speed | `switch` | visible | the 1x / 1.5x switch was on screen |
| speed | `on` / `off` | interact | switched |
| speed | `bought-video` / `bought-coins` | interact | 1.5x time bought |
| speed | `too-poor` | interact | tried to buy without enough coins |
| dash | `offer` | visible | the last dash was offered in a run |
| dash | `free` / `video` / `coins` | interact | the last dash was used |
| refill | `offer` | visible / interact | the "so close" refill window / its video button |
| upgrade | `first` | bought | the first workshop purchase |
| upgrade | upgrade id (`drill`, `engine`, `tank`, `cargo`, …) | bought | each workshop purchase (`drill` is the bore head level) |
| head | bore head id | unlocked / bought / equipped | a bore head type (magnet, laser and blast heads are unlocked by depth, without a price) |
| core | core upgrade id | bought | a core upgrade |
| daily | `plain` / `video` | interact | the daily reward taken |
| town | `found` | reached | the dwarf village broken into |
| planet | number | reached | a new planet |

## Reading drop-out from it

- **Where the funnel thins**: `run 1 start` → `run 1 complete` → `run 2 start` → …
- **When they leave**: the share of sessions reaching each `playtime` mark. The mark at which half are gone is the
  figure the planned challenge offer (roadmap #7) fires 30 seconds before.
- **Where they leave**: `away <screen>`.


## Playtest events (roadmap #Analytics-1)

Gameplay events for Poki's Player Fit test, for tuning the layers. A *layer* is `<planet>-<zone>`, e.g. `earth-topsoil`,
`earth-rock`, `earth-mushroom`, `earth-crystal`, `earth-ice`, `earth-magma`, `moon-rock`, … Code:
`src/game/miner/diveStats.js` (rules and buckets), tests in `tests/miner/diveStats.test.ts`.

| category | what | action | when |
|---|---|---|---|
| zone | layer | entered | a dive reaches the layer (entries per layer = the base for every rate below) |
| zonetime | layer | `u5s` `5-10s` `10-20s` `20-40s` `40-80s` `80s+` | the dive leaves the layer: active seconds spent in it |
| zoneore | layer | `0-10` `10-25` `25-40` `40-55` `55-70` `70-85` `85+` | same moment: share of the ore in sight (4 columns each side, 7 rows ahead) that went into the cargo; a full cargo hold loses ore, a magnet can push it over 85 |
| zoneend | layer | `fuel` / `manual` / `quit` | the dive ended in this layer: `fuel` = a death, `manual` = they surfaced, `quit` = the player left mid-dive |
| firstinput | `u1s` `1-2s` `2-4s` `4-8s` `8-15s` `15s+` / `none` | `run1` `run2-3` `run4-10` `run11+` | seconds from the dive's start to the first steering input (key, tap, or a pointer pulling the rig sideways); `none` = the dive ended without one |
| quit | layer (or the screen: `surface` `shop` `return` `results`) | `<25 m band>-<side>`, e.g. `75-100m-c`; `idle` on a screen | the page goes to the background or closes: where the session ended. Side: `c` within 3 columns of the shaft, else `l` / `r`. Depth bands: 25 m to 500 m, then `500m+` |
| quitvia | `hidden` / `closed` | last playtime mark | how it was left (reported once per leave) |
| peak | layer | session | the deepest layer this session reached |
| sessionend | `dives` / `deaths` | `0` `1` `2` `3` `4-5` `6-10` `11-20` `21+` | the session's dive count and fuel-out count, reported with the quit |

How to read it:

- **Deaths per layer**: `zoneend <layer> fuel` ÷ `zone <layer> entered`.
- **Time per layer**: the `zonetime` buckets of one layer; a layer where most dives are `u5s` is one players skip, `80s+` a wall.
- **Where sessions end**: `quit` by layer and depth band, against `zone <layer> entered` for the share that leaves there.
- **Hesitation**: `firstinput` for `run1` — a long wait or many `none` means the controls were not understood.
- **Highest level per session**: `peak` counts, one per session that reached a layer as its deepest.

## Counted in the save (`state.stats`)

`sessions`, `playSec`, `speedOn`, `speedBuys`, `gifts`, `dashes` — together with `runs`, `machines` and `levels`,
which the save already holds. For later personalised offers.
