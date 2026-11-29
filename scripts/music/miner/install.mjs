#!/usr/bin/env node
// Ship a pick: node scripts/music/miner/install.mjs <play-id> <deep-id>      e.g.  play-b deep-c
//   • copies report/audio/<id>.ogg for the two picks into public/audio/music/ (and removes any other loop there,
//     so builds only ever carry the two that play)
//   • rewrites MUSIC_PICK in src/game/miner/music.ts
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { HERE, ROOT, REPORT } from './lib/paths.mjs'

const [play, deep] = process.argv.slice(2)
if (!/^play-[a-z]$/.test(play || '') || !/^deep-[a-z]$/.test(deep || '')) { console.error('usage: node install.mjs play-<x> deep-<y>'); process.exit(1) }
const dst = join(ROOT, 'public', 'audio', 'music'); mkdirSync(dst, { recursive: true })
for (const id of [play, deep]) {
  const src = join(REPORT, 'audio', `${id}.ogg`)
  if (!existsSync(src)) { console.error(`missing ${src} — run render.mjs first`); process.exit(1) }
  copyFileSync(src, join(dst, `${id}.ogg`))
}
for (const f of readdirSync(dst)) if (f.endsWith('.ogg') && f !== `${play}.ogg` && f !== `${deep}.ogg`) rmSync(join(dst, f))
const ts = join(ROOT, 'src', 'game', 'miner', 'music.ts')
const src = readFileSync(ts, 'utf8')
const next = src.replace(/export const MUSIC_PICK = \{ play: '[^']+', deep: '[^']+' \} as const/, `export const MUSIC_PICK = { play: '${play}', deep: '${deep}' } as const`)
if (next === src && !src.includes(`play: '${play}', deep: '${deep}'`)) { console.error('MUSIC_PICK line not found in music.ts'); process.exit(1) }
writeFileSync(ts, next)
console.log(`installed ${play} + ${deep} → public/audio/music/, MUSIC_PICK updated (${HERE})`)
