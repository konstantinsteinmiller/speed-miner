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

## Counted in the save (`state.stats`)

`sessions`, `playSec`, `speedOn`, `speedBuys`, `gifts`, `dashes` — together with `runs`, `machines` and `levels`,
which the save already holds. For later personalised offers.
