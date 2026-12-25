# UI / art todo

## Planet paintings — all painted, reviewed and cut (2026-12-23)

Re-roll one: `node scripts/art/miner/paint.mjs <job>` (with no job it paints only what is missing from `art-sheets/painted/`).
By hand instead: paste a job's prompt (from `scripts/art/miner/sheets.mjs`) into Gemini with **Create image** selected, save the download as
`art-sheets/painted/<job>.jpg`, then `node scripts/art/miner/slice.mjs <job> ...` and
`python scripts/art/squeeze-webp.py --only <the cut files>`. Review each return on its magenta ground before slicing.

The prompts are generated from `scripts/art/miner/sheets.mjs`; edit them there, not here (regenerate this list after).

### Painted and cut (43)

- [x] `planets2`
- [x] `ores-d`
- [x] `relics-d`
- [x] `titan-hills-far`
- [x] `titan-hills-near`
- [x] `titan-grass`
- [x] `titan-sky`
- [x] `titanpeek`
- [x] `sylva-hills-far`
- [x] `sylva-hills-near`
- [x] `sylva-grass`
- [x] `sylva-sky`
- [x] `sylvapeek`
- [x] `prisma-hills-far`
- [x] `prisma-hills-near`
- [x] `prisma-grass`
- [x] `prisma-sky`
- [x] `prismapeek`
- [x] `volta-hills-far`
- [x] `volta-hills-near`
- [x] `volta-grass`
- [x] `volta-sky`
- [x] `voltapeek`
- [x] `umbra-hills-far`
- [x] `umbra-hills-near`
- [x] `umbra-grass`
- [x] `umbra-sky`
- [x] `umbrapeek`
- [x] `mars-hills-far`
- [x] `mars-hills-near`
- [x] `mars-grass`
- [x] `mars-sky`
- [x] `marspeek`
- [x] `europa-hills-far`
- [x] `europa-hills-near`
- [x] `europa-grass`
- [x] `europa-sky`
- [x] `europapeek`
- [x] `pyra-hills-far`
- [x] `pyra-hills-near`
- [x] `pyra-grass`
- [x] `pyra-sky`
- [x] `pyrapeek`

## After the paintings land

- [x] `SOIL_FADE`: the default fade blends every new ground strip (checked live), no per-biome value needed
- [x] live screenshots of every planet surface + the postcards, blur-probed SHARP
- [x] Pyra's near hills re-rolled without trees (the old ones mirrored two dead trunks where the strip repeats; kept in `art-sheets/painted/replaced/`)
