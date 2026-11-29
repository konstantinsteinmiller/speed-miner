// Where the heavy, never-committed things live: the downloaded tools/sample libraries and the WAV masters.
// Everything is OUTSIDE the repo (default ~/.cache/speed-miner-music); override with SPEED_MINER_MUSIC_CACHE.
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = join(dirname(fileURLToPath(import.meta.url)), '..')
export const ROOT = join(HERE, '..', '..', '..')
export const CACHE = process.env.SPEED_MINER_MUSIC_CACHE || join(homedir(), '.cache', 'speed-miner-music')
export const DL = join(CACHE, 'dl')
export const LIB = join(CACHE, 'lib')
export const WORK = join(CACHE, 'work') // per-song MIDI stems + raw sampler renders
export const MASTERS = join(CACHE, 'masters') // 24-bit WAV masters (kept outside public/)
export const SFIZZ = join(DL, 'sfizz', 'bin', 'Release', 'sfizz_render.exe')
export const REPORT = join(HERE, 'report')
export const SR = 48000
