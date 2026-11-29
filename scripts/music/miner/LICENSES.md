# Speed Miner soundtrack — tools, sample libraries and licences

The six loops (`report/audio/*.ogg`, shipped picks in `public/audio/music/`) are rendered by the scripts in this
folder from compositions written here (`songs/*.mjs`, all melodies original). Nothing below is shipped with the game
except the rendered audio; every library allows that use commercially.

Heavy downloads live OUTSIDE the repo in `~/.cache/speed-miner-music/` (override: `SPEED_MINER_MUSIC_CACHE`):
`dl/` = the original downloads, `lib/` = extracted libraries, `work/` = per-song MIDI + raw renders, `masters/` =
24-bit WAV masters, decoded-OGG checks and stats.

| What | Used for | Licence | Source |
|---|---|---|---|
| **sfizz 1.2.3** (`sfizz_render.exe`) | SFZ sampler that renders each stem's MIDI | BSD-2-Clause | https://github.com/sfztools/sfizz/releases/tag/1.2.3 (`sfizz-1.2.3-win64.zip`) |
| **Big Rusty Drums 1.100** — Karoryfer Samples | drum kit (kick, snare, toms, hi-hat, ride, crash, china) | CC0-1.0 | https://github.com/sfzinstruments/karoryfer.big-rusty-drums/releases/tag/v1.100 |
| **Black And Green Guitars 1.000** — Karoryfer Samples (Brian Wood) | rhythm guitars (Gretsch L / Hofner R), lead + harmony guitar (DI, through our amp model) | CC0-1.0 ("royalty-free for all commercial and non-commercial use") | https://github.com/sfzinstruments/karoryfer.black-and-green-guitars/releases/tag/v1.000 |
| **Growlybass 1.002** — Karoryfer Samples | finger bass (Squier Jazz, DI) | CC0-1.0 ("royalty-free for all commercial and non-commercial use") | https://github.com/sfzinstruments/karoryfer.growlybass/releases/tag/v1.002 |
| **VSCO 2 Community Edition** — Versilian Studios (SFZ branch) | trumpet, F horn, trombone (sustain + staccato), violin / viola / cello sections, marimba, glockenspiel, timpani | CC0-1.0 | https://github.com/sgossner/VSCO-2-CE (branch `SFZ`, sparse checkout) |
| **FFmpeg 8.1 + libvorbis** (system install) | Vorbis encode + decode-back verification | LGPL/GPL (tool only, not shipped); libvorbis BSD-3 | https://ffmpeg.org |
| DSP toolkit `lib/dsp.mjs` | filters, reverb IRs, compressor, true-peak limiter, BS.1770 loudness | own code (from this repo's previous game pipeline) | — |

Not used: MuseScore_General.sf2 (MIT, from the archived pipeline in `_volt-donor/`) — replaced by the real
multi-sampled libraries above, which sound far less "General MIDI".

CC0 needs no attribution; crediting is still kind: *Drums, guitars and bass: Karoryfer Samples. Brass, strings and
mallets: Versilian Studios VSCO 2 CE.*
