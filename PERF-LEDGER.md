# Speed Miner perf ledger

Harness (all in `tools/perf/`): `miner-probe.mjs` (real dive, per-phase JS timers, `dir|tier=1` per-build queries so builds interleave),
`miner-ablate.mjs` (frozen scene, paired feature-off table, `--gl gpu|swiftshader`), `terrain-verify.mjs` (cached vs direct pixel diff +
screenshot), `terrain-bench.mjs` (cached vs direct under play-like scrolling). Profile: 412x915 @ 2.625 DPR, 4x CPU throttle, desktop proxy only.
A software rasteriser (`--gl swiftshader`) stands in for a weak GPU: it is raster-bound, so it ranks fill-rate costs, but it is not a phone.

| Date | Experiment | Result | Verdict |
|---|---|---|---|
| 2026-11-30 | Baseline, real dive, GPU path | 25-32 fps then, 13-27 fps on a busier machine day; `drawTerrain` 38% of frame CPU, `drawImage` native 24%, rope 11% | baseline |
| 2026-11-30 | Light/darkness layer off (software raster) | -860..-1000 ms of 1770 ms/frame | biggest raster cost after terrain; tier 1 draws it at 1/4 size |
| 2026-11-30 | `imageSmoothingQuality` high -> medium / low | software: -25% / -40% frame; GPU JS: -4.4 ms / ~0 at the surface | keep medium (tier 1), low (tier 2) |
| 2026-11-30 | Particles off (GPU, 4x) | -5.2 ms draw-JS of 13 (40%) | removed on weak + medium phones |
| 2026-11-30 | Canvas DPR 2.625 -> 1.5 | software: -290..-550 ms/frame; GPU: 0 | tier 2 only (trades sharpness) |
| 2026-11-30 | Web worker pre-generation of world tiles | NOT built: `World.type` is 5% of frame CPU, chunks are lazy rows of 32 | rejected on the profile |
| 2026-12-01 | Terrain cache (torus layer, strips + dirty boxes) vs direct, play-like scroll + dig, GPU 4x | whole draw 22.0 -> 12.5 ms (-43%), p95 -26%; pixels match (max 1-2/255 on ~9%, 417 px > 3/255 in 208 M) | keep |
| 2026-12-01 | Terrain cache vs direct, software raster | 1648 vs 1725 ms (+5%, noise): a full-screen 1:1 blit costs what the fills cost when raster-bound | neutral there; kept for GPU devices |
| 2026-12-01 | Baked surface props (workshop, sign, barrels, bush, tower body) | `drawSurfaceBack` 5.0 -> 1.3 ms median (p95 10.7 -> 2.7) | keep |
| 2026-12-01 | Pre-scaled sky + hill strips (`fitted.js`) | within noise by itself (sky/hills 1.2 ms either way) | kept: no cost, helps the weak tiers' resampling |
| 2026-12-01 | Rope: untangle once per frame, no per-frame `concat` | `drawRunCable` 2.8 -> 2.3 ms median, p95 10.1 -> 5.7 | keep |
| 2026-12-01 | Lava scan gated by a flat magma pre-scan; chunk-local object loop | part of `drawTerrain` 10.7 -> 5.3 ms (shared with the cache, not separable) | keep |
| 2026-12-01 | Final, real dive, 3 interleaved reps, GPU 4x | original 16.5 fps / render p95 63.9 ms; tier 0 21.4 / 44.3; tier 1 32.5 / 20.8; tier 2 47.9 / 14.8 | keep all |
| 2026-12-01 | Sharpness probe (blur-probe image), same camera | original 0.198, new tier 0 0.186, new direct-painted 0.189 (SHARP >= 0.18) | cache costs nothing; tier 0 is 0.01 softer than before (whole-pixel tile size) |
| 2026-12-23 | Rope back on every tier (players on tier 1 saw no rope at all): rope steps capped per frame (3, tier 1+: 2) instead of catching up on every missed 1/90 s step; untangle without per-point closures; only the on-screen stretch stroked | real dive, 4x, 412x915@2.625: rope phase (sim + stroke) ~1.9-2.0 -> ~1.3-1.4 ms median per frame (machine at ~60% load, noisy); stroke JS on a frozen 415-point rope 0.67 -> 0.59 ms and flat with depth after the cull; frozen-scene frame ablation rope on/off within noise on GPU and swiftshader | keep; a dash-less tier-1 rope was tried and reverted (no measurable gain) |
