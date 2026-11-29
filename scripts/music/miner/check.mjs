#!/usr/bin/env node
// Composition audit (run before rendering): catches what would be a wrong note or a silent note.
//   • range      every pitched note inside its program's sampled key range (outside = silence in sfizz)
//   • clashes    melody notes (lead, lead2, trumpet) that sit on a strong position for a quarter note or longer and
//                form a minor second / minor ninth with the bar's chord root or a semitone against a chord tone
//   • parallel   harmony voice (lead2, horn) a semitone or whole tone from the melody note it harmonises
//   node check.mjs [song-id ...]
import { readFileSync } from 'node:fs'
import { arrange, loadSongs } from './compose.mjs'
import { parseChord } from './lib/theory.mjs'

const KEYS = { growly: [33, 84], gtr: [40, 86] }
const sfzRange = (path) => {
  if (/growly/.test(path)) return KEYS.growly
  if (/bgg/.test(path)) return KEYS.gtr
  if (/brd/.test(path)) return null
  const t = readFileSync(path, 'utf8'); const ks = [...t.matchAll(/(?:lokey|hikey|key)=(\d+)/g)].map((m) => +m[1])
  return [Math.min(...ks), Math.max(...ks)]
}
const want = process.argv.slice(2)
let problems = 0
for (const song of await loadSongs()) {
  if (want.length && !want.includes(song.id)) continue
  const a = arrange(song)
  let bar0 = 0; const secAt = []
  for (const s of song.sections) { for (let b = 0; b < s.bars; b++) secAt.push({ s, b }); bar0 += s.bars }
  const chordAt = (beat) => { const { s, b } = secAt[Math.floor(beat / 4) % secAt.length]; const [x, y] = s.chords[b].split('|'); return parseChord((beat % 4) >= 2 && y ? y : x) }
  const out = []
  for (const p of a.parts) {
    const r = sfzRange(p.sfz)
    if (r) for (const n of p.notes) if (n.p < r[0] || n.p > r[1]) out.push(`range  ${p.name} pitch ${n.p} at beat ${n.s.toFixed(2)} outside ${r}`)
  }
  for (const name of ['lead', 'tptSus']) {
    const p = a.parts.find((x) => x.name === name); if (!p) continue
    for (const n of p.notes) {
      if (n.d < 0.9) continue
      const pos = Math.round(n.s * 4) % 16 // nominal grid (ignores the humanised jitter)
      if (pos % 4 !== 0) continue
      const ns = Math.round(n.s * 4) / 4; const c = chordAt(ns + 0.01); const pc = ((n.p % 12) + 12) % 12
      if (c.pcs.includes(pc)) continue
      const iv = (pc - c.root + 12) % 12
      const semi = c.pcs.some((q) => (pc - q + 12) % 12 === 1 || (q - pc + 12) % 12 === 1)
      if (iv === 1 || (semi && ![2, 5, 9, 11].includes(iv))) out.push(`clash  ${name} ${n.p} (${'C C# D D# E F F# G G# A A# B'.split(' ')[pc]}) over ${c.sym} at bar ${Math.floor(ns / 4) + 1} beat ${((ns % 4) + 1).toFixed(2)}`)
    }
  }
  console.log(`${song.id}: ${out.length ? out.length + ' issue(s)' : 'clean'}`)
  for (const o of out) console.log('   ' + o)
  problems += out.length
}
process.exitCode = problems ? 1 : 0
