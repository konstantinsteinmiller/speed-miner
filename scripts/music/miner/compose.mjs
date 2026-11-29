#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  SPEED MINER soundtrack — the arranger
// ════════════════════════════════════════════════════════════════════════════
// A song (songs/*.mjs) is a form: sections with bar chords, a style per band member and hand-written lines
// (melodies, riffs, counter-lines). This file turns that into one note list per INSTRUMENT STEM — every part
// played note by note, humanised deterministically — and writes each stem as a MIDI file for sfizz_render.
//
// The band (the Mega Man X line-up, played by real sampled instruments):
//   drums       Big Rusty Drums (kick / snare / toms / hats / cymbals rendered as separate stems)
//   bass        Growlybass (Squier Jazz, DI)
//   rhythm gtr  two takes (Gretsch left, Hofner right) through the amp model in render.mjs
//   lead gtr    singing lead with vibrato + scoops, through the lead amp + delay
//   brass       VSCO 2 trumpet / horn / trombone section (sustain + staccato), auto-harmonised
//   strings     VSCO 2 violin / viola / cello sections (pads, spiccato)
//   colour      marimba + glockenspiel (the toy-diorama sparkle), timpani in the deep tracks
//
//   node compose.mjs [song-id ...]       → <WORK>/<id>/*.mid + parts.json
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseBars, parseChord, inRange, SCALES, harmonyBelow, mulberry, pcOf } from './lib/theory.mjs'
import { writeMidi } from './lib/midi.mjs'
import { WORK, LIB, DL, HERE } from './lib/paths.mjs'

// ─── instruments (sfz program per stem) ──────────────────────────────────────
const BRD = join(LIB, 'brd', 'Programs', '02-basic.sfz')
export const SFZ = {
  kick: BRD, snare: BRD, toms: BRD, hats: BRD, cym: BRD,
  bass: join(LIB, 'growly', 'Growlybass', 'growlybass_dirty.sfz'),
  gtrL: join(LIB, 'bgg', 'Programs', '04-green_twang.sfz'),
  gtrR: join(LIB, 'bgg', 'Programs', '07-black_twang.sfz'),
  lead: join(LIB, 'bgg', 'Programs', '04-green_twang.sfz'),
  lead2: join(LIB, 'bgg', 'Programs', '07-black_twang.sfz'),
  tptSus: join(DL, 'vsco', 'TrumpetSus.sfz'), tptStac: join(DL, 'vsco', 'TrumpetStac.sfz'),
  hornSus: join(DL, 'vsco', 'FHornSus.sfz'), hornStac: join(DL, 'vsco', 'FHornStac.sfz'),
  tbnSus: join(DL, 'vsco', 'TromboneSus.sfz'), tbnStac: join(DL, 'vsco', 'TromboneStac.sfz'),
  vln: join(DL, 'vsco', 'ViolinEnsSusVib.sfz'), vla: join(DL, 'vsco', 'ViolaEnsSusVib.sfz'), vc: join(DL, 'vsco', 'CelloEnsSusVib.sfz'),
  vlnSpic: join(DL, 'vsco', 'ViolinEnsSpic.sfz'), vcSpic: join(DL, 'vsco', 'CelloEnsSpic.sfz'),
  marimba: join(DL, 'vsco', 'Marimba.sfz'), glock: join(DL, 'vsco', 'Glockenspiel.sfz'), timp: join(DL, 'vsco', 'Timpani.sfz')
}
// playable ranges (the sampled range of each program); lines are octave-shifted into them
const RANGE = { tpt: [55, 84], horn: [43, 76], tbn: [40, 65], lead: [52, 86], glock: [79, 96], marimba: [53, 88], vln: [55, 86], vla: [48, 79], vc: [36, 64], timp: [38, 55] }

// measured tuning of the Growlybass samples (cents sharp, by MIDI note): only the open E is off (+19 c)
const BASS_TUNE = { 40: 19 }

// ─── drum vocabulary ─────────────────────────────────────────────────────────
const K = 36, SN = 38, RIM = 40, SS = 37, HH = 42, HO = 46, HP = 44, T22 = 41, T18 = 43, T15 = 45, T14 = 47, CR = 49, RD = 51, BELL = 53, CN = 57
const PIECE = { [K]: 'kick', [SN]: 'snare', [RIM]: 'snare', [SS]: 'snare', [HH]: 'hats', [HO]: 'hats', [HP]: 'hats', [T22]: 'toms', [T18]: 'toms', [T15]: 'toms', [T14]: 'toms', [CR]: 'cym', [RD]: 'cym', [BELL]: 'cym', [CN]: 'cym' }
// 16 steps per bar. x = hit, g = ghost, o = open hat, a = accent
const DRUM = {
  intro: { k: 'x...............', h: 'x.x.x.x.x.x.x.x.' },
  rock: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  drive: { k: 'x.....x.x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.o.' },
  push: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  ride: { k: 'x.....x.x.......', s: '....x.......x..g', r: 'x.x.x.x.x.x.x.x.' },
  funk: { k: 'x..x..x...x..x..', s: '....x..g.g..x..g', h: 'xxxxxxxxxxxxxxxx', o: '..............o.' },
  half: { k: 'x.........x.....', s: '........x.......', h: 'x.x.x.x.x.x.x.x.' },
  halfride: { k: 'x.....x...x.....', s: '........x.......', r: 'x...x...x...x...' },
  gallop: { k: 'x.xxx.xxx.xxx.xx', s: '....x.......x...', r: 'x.x.x.x.x.x.x.x.' },
  double: { k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', c: 'x...x...x...x...' },
  march: { k: 'x.......x.......', s: '....x..x....x.xg', h: 'x.x.x.x.x.x.x.x.' },
  build: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
  hits: {},
  tacet: {}
}

// ─── the arranger ────────────────────────────────────────────────────────────
export function arrange (song) {
  const rnd = mulberry(song.seed)
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.8165 // ~N(0,1)
  const beatPerMs = song.bpm / 60000
  const tonicPc = pcOf(song.tonic)
  const scale = SCALES[song.scale]
  const parts = {}
  const P = (name) => (parts[name] ??= { name, sfz: SFZ[name], notes: [], ccs: [], bends: [], init: [] })
  // a note: start/dur in beats; timing jitter in ms (gaussian), velocity jitter
  const N = (name, p, s, d, v, { jit = 6, vj = 5, early = 0 } = {}) => {
    const t = Math.max(0, s + (gauss() * jit - early) * beatPerMs)
    let pp = Math.round(p)
    if (name === 'bass') { // Growlybass is mapped an octave up (bass notation): MIDI = sounding + 12; and its open E sample is sharp
      pp += 12
      const cents = BASS_TUNE[pp] ?? 0
      const bv = -cents / 200 // bend range ±200 cents
      if (bv !== lastBassBend) { P('bass').bends.push({ t: Math.max(0, t - 0.004), v: bv }); lastBassBend = bv }
    }
    P(name).notes.push({ p: pp, s: t, d: Math.max(0.03, d), v: Math.max(1, Math.min(127, Math.round(v + gauss() * vj))) })
  }
  let lastBassBend = 0
  const CC = (name, t, cc, v) => P(name).ccs.push({ t: Math.max(0, t), cc, v })

  // sections → bars
  let bar0 = 0
  const secs = song.sections.map((s) => { const o = { ...s, from: bar0 }; bar0 += s.bars; return o })
  const totalBars = bar0
  const chordAt = (bar, half = 0) => {
    const s = secs.find((x) => bar >= x.from && bar < x.from + x.bars)
    const sym = s.chords[bar - s.from]
    if (sym === undefined) throw new Error(`${song.id}/${s.id}: no chord for bar ${bar - s.from + 1}`)
    const [a, b] = sym.split('|'); return parseChord(half && b ? b : a)
  }
  const chordAtBeat = (beat) => { const bar = Math.floor(beat / 4) % totalBars; return chordAt(bar, (beat % 4) >= 2 ? 1 : 0) }
  const line = (kind, s) => {
    const txt = song.lines?.[kind]?.[s.line?.[kind] ?? s.id]
    if (txt === undefined) throw new Error(`${song.id}/${s.id}: no ${kind} line`)
    return parseBars(txt, s.bars, `${song.id}/${s.id}/${kind}`).map((n) => ({ ...n, s: s.from * 4 + n.s / 4, d: n.d / 4 }))
  }
  const fitOct = (p, [lo, hi]) => { while (p < lo) p += 12; while (p > hi) p -= 12; return p }
  /** Shift a whole phrase by octaves so it sits inside the range (keeps the contour; clamps outliers by octave). */
  const fitPhrase = (notes, range, pref = 0) => {
    if (!notes.length) return notes
    let shift = pref
    const lo = Math.min(...notes.map((n) => n.p)), hi = Math.max(...notes.map((n) => n.p))
    while (hi + shift > range[1] && lo + shift - 12 >= range[0] - 2) shift -= 12
    while (lo + shift < range[0] && hi + shift + 12 <= range[1] + 2) shift += 12
    return notes.map((n) => ({ ...n, p: fitOct(n.p + shift, range) }))
  }

  // instrument defaults (sent at t=0)
  // the library's own vibrato LFOs are OFF (measured: they pull the centre pitch 10–60 cents sharp); vibrato is
  // written as pitch bends below, centred on the note
  const leadInit = [{ cc: 111, v: 0 }, { cc: 112, v: 0 }, { cc: 113, v: 0 }, { cc: 117, v: 0 }, { cc: 27, v: 8 }, { cc: 70, v: 0 }]
  P('lead').init.push(...leadInit); P('lead2').init.push(...leadInit)
  for (const g of ['gtrL', 'gtrR']) P(g).init.push({ cc: 111, v: 0 }, { cc: 112, v: 0 }, { cc: 113, v: 0 }, { cc: 117, v: 0 }, { cc: 27, v: 0 }, { cc: 70, v: 0 }) // no release squeaks: the amp would blow them up

  for (const s of secs) {
    const E = s.energy ?? 0.8
    const lastBarOfSec = s.from + s.bars - 1

    // ── DRUMS ──
    const ds = typeof s.drums === 'string' ? { style: s.drums } : (s.drums || { style: 'tacet' })
    const pat = DRUM[ds.style]
    if (!pat) throw new Error(`${song.id}/${s.id}: drum style ${ds.style}`)
    for (let bar = s.from; bar <= lastBarOfSec; bar++) {
      const t0 = bar * 4
      const inBar = bar - s.from
      const fill = ds.fill !== false && bar === lastBarOfSec && ds.style !== 'tacet'
      const fillFrom = fill ? (ds.fillBeats ?? (s.bars >= 4 ? 2 : 1)) : 0 // beats of fill at the bar end
      const stepsKept = 16 - fillFrom * 4
      const hits = s.hits ? s.hits[inBar % s.hits.length] : null
      for (let g = 0; g < 16; g++) {
        const t = t0 + g * 0.25
        if (g >= stepsKept) break
        const beat = g % 4 === 0, eighth = g % 2 === 0
        if (hits) { // band hits: kick + crash/snare on every x, nothing between except hats on 8ths if asked
          if (hits[g] === 'x') { N('kick', K, t, 0.2, 108 + 10 * E, { jit: 2 }); N('snare', SN, t, 0.2, 100 + 12 * E, { jit: 2 }); N('cym', CR, t, 1.5, 100 + 10 * E, { jit: 2 }) }
          if (hits[g] === 's') N('snare', SN, t, 0.2, 96, { jit: 2 })
          if (ds.style === 'tacet' || ds.style === 'hits') continue
        }
        const k = pat.k?.[g], sn = pat.s?.[g], h = pat.h?.[g], r = pat.r?.[g], c = pat.c?.[g], o = pat.o?.[g]
        if (k === 'x' && !(inBar === 0 && g === 0)) N('kick', K, t, 0.2, (beat ? 112 : 100) + 10 * E, { jit: 3 })
        if (sn === 'x') N('snare', SN, t, 0.2, 104 + 14 * E, { jit: 3 })
        if (sn === 'g') N('snare', SN, t, 0.1, 34 + 10 * E, { jit: 4, vj: 6 })
        if (h === 'x') N('hats', HH, t, 0.1, (beat ? 92 : eighth ? 72 : 52) + 12 * E, { jit: 4 })
        if (h === 'o' || o === 'o') N('hats', HO, t, 0.3, 84 + 10 * E, { jit: 4 })
        if (r === 'x') N('cym', beat && ds.bell ? BELL : RD, t, 0.5, (beat ? 90 : 70) + 12 * E, { jit: 4 })
        if (c === 'x') N('cym', ds.china === false ? CR : CN, t, 0.6, (beat ? 88 : 70) + 10 * E, { jit: 3 })
      }
      // downbeat of a section: crash + kick
      if (inBar === 0 && ds.style !== 'tacet' && ds.crash !== false) { N('cym', CR, t0, 2, 112 + 8 * E, { jit: 2 }); N('kick', K, t0, 0.2, 118, { jit: 2 }) }
      else if (inBar === 0 && pat.k?.[0] === 'x') N('kick', K, t0, 0.2, 112, { jit: 2 })
      // extra crashes every 4 bars in high-energy sections
      if (inBar > 0 && inBar % 4 === 0 && E >= 0.9 && ds.crash4 !== false) N('cym', CR, t0, 1.5, 98, { jit: 2 })
      if (fill) drumFill(N, t0 + 4 - fillFrom, fillFrom, E, Math.floor(rnd() * 4), ds.fillType)
    }

    // ── BASS ──
    const bs = s.bass
    if (bs) {
      if (bs === 'riff' || bs === 'line') {
        for (const n of line(bs === 'riff' ? 'riff' : 'bass', s)) N('bass', fitOct(bs === 'riff' ? n.p - 12 : n.p, [28, 52]), n.s, n.d * (n.short ? 0.5 : 0.92), (n.accent ? 112 : 98) + 8 * E, { jit: 5 })
      } else {
        for (let bar = s.from; bar <= lastBarOfSec; bar++) bassBar(bs, bar, s, E)
      }
    }

    // ── RHYTHM GUITARS ──
    if (s.gtr) for (const side of ['gtrL', 'gtrR']) rhythmGuitar(side, s, E)

    // ── LEAD ──
    if (s.lead) {
      const notes = fitPhrase(line('lead', s), RANGE.lead, s.leadOct ?? 0)
      playLead('lead', notes, E, 0)
      if (s.lead2) {
        const h = notes.map((n) => ({ ...n, p: s.lead2 === 'oct' ? n.p - 12 : harmonyBelow(n.p, chordAtBeat(n.s + 0.01), scale, tonicPc) }))
        playLead('lead2', h.map((n) => ({ ...n, p: fitOct(n.p, [45, 84]) })), E - 0.1, 9)
      }
    }

    // ── BRASS SECTION ──
    if (s.brass) {
      const src = s.brass === 'lead' ? line('lead', s) : line('brass', s)
      const tpt = fitPhrase(src, RANGE.tpt, s.brassOct ?? 0)
      for (const n of tpt) {
        const sus = n.d >= 0.75 && !n.short
        const v = (n.accent ? 108 : 92) + 14 * E
        const d = sus ? n.d * 0.97 : Math.min(n.d * 0.8, 0.4)
        N(sus ? 'tptSus' : 'tptStac', n.p, n.s, d, v, { jit: 7 })
        if (s.brassHarm !== false) {
          const hp = fitOct(harmonyBelow(n.p, chordAtBeat(n.s + 0.01), scale, tonicPc), RANGE.horn)
          N(sus ? 'hornSus' : 'hornStac', hp, n.s, d, v - 6, { jit: 8 })
        }
        if (s.brassLow !== false && (sus || n.accent)) N(sus ? 'tbnSus' : 'tbnStac', fitOct(n.p - 12, RANGE.tbn), n.s, d, v - 8, { jit: 8 })
      }
    }
    if (s.stabs) for (let bar = s.from; bar <= lastBarOfSec; bar++) {
      const pat8 = s.stabs[(bar - s.from) % s.stabs.length]
      for (let g = 0; g < 8; g++) if (pat8[g] === 'x' || pat8[g] === 'X') {
        const t = bar * 4 + g * 0.5; const c = chordAtBeat(t + 0.01); const long = pat8[g] === 'X'
        const top = inRange(c.pcs[c.pcs.length > 2 ? 2 : 1], 67); const mid = inRange(c.pcs[1] ?? c.pcs[0], 60); const low = inRange(c.root, 46)
        const v = 104 + 14 * E
        N(long ? 'tptSus' : 'tptStac', top, t, long ? 1.4 : 0.3, v, { jit: 4 }); N(long ? 'hornSus' : 'hornStac', mid, t, long ? 1.4 : 0.3, v - 4, { jit: 5 }); N(long ? 'tbnSus' : 'tbnStac', low, t, long ? 1.4 : 0.3, v - 6, { jit: 5 })
      }
    }

    // ── STRINGS ──
    if (s.strings) strings(s.strings, s, E)

    // ── MALLETS / GLOCK ──
    if (s.mallet) mallet(s.mallet, s, E)
    if (s.glock) {
      const src = s.glock === 'brass' ? line('brass', s) : s.glock === 'glock' ? line('glock', s) : line('lead', s)
      for (const n of fitPhrase(src.filter((n) => n.d >= 0.5 || s.glock === 'glock'), RANGE.glock, 12)) N('glock', n.p, n.s, Math.max(0.5, n.d), 70 + 16 * E, { jit: 5 })
    }

    // ── TIMPANI ──
    if (s.timp) for (let bar = s.from; bar <= lastBarOfSec; bar++) {
      const c = chordAt(bar); const r = fitOct(inRange(c.root, 38), RANGE.timp)
      if (s.timp === 'downbeats' || s.timp === 'half') N('timp', r, bar * 4, 1.5, 100 + 16 * E, { jit: 3 })
      if (s.timp === 'half') N('timp', fitOct(r + 7, RANGE.timp), bar * 4 + 2, 1.5, 92 + 12 * E, { jit: 3 })
      if (s.timp === 'pulse') for (const b of [0, 1.5, 3]) N('timp', r, bar * 4 + b, 0.8, (b === 0 ? 106 : 88) + 12 * E, { jit: 3 })
      if ((s.timp === 'roll' || s.timpRoll) && bar === lastBarOfSec) for (let i = 0; i < 16; i++) N('timp', r, bar * 4 + i * 0.125 + 2, 0.2, 60 + i * 3.5, { jit: 2, vj: 3 })
    }
  }

  // ─── part writers (closures over the song) ──────────────────────────────────
  function bassBar (style, bar, s, E) {
    const t0 = bar * 4; const c = chordAt(bar), c2 = chordAt(bar, 1)
    const next = chordAt((bar + 1) % totalBars)
    const root = (cc) => inRange(cc.bass, 28)
    const r1 = root(c), r2 = root(c2), rn = root(next)
    const at = (b) => (b >= 2 ? r2 : r1)
    const v0 = 98 + 10 * E
    const lastOfSec = bar === s.from + s.bars - 1
    const approach = () => { // a walk into the next bar's root on beat 4
      const tgt = rn; const from = at(3.5)
      return Math.abs(tgt - from) <= 2 ? from + 12 * 0 : tgt + (tgt > from ? -1 : 1)
    }
    if (style === 'eighths' || style === 'octaves') {
      for (let k = 0; k < 8; k++) {
        const b = k * 0.5; let p = at(b)
        if (style === 'octaves' && k % 2 === 1) p += 12
        if (style === 'eighths' && (k === 3 || k === 6) && rnd() < 0.5) p += 12
        if (k === 7 && (next.root !== c2.root || lastOfSec)) p = approach()
        N('bass', p, t0 + b, 0.44, v0 + (k % 2 ? -8 : 4), { jit: 5 })
      }
    } else if (style === 'sixteenths') {
      for (let k = 0; k < 16; k++) { const b = k * 0.25; N('bass', at(b), t0 + b, 0.2, v0 + (k % 4 ? -10 : 6), { jit: 3 }) }
    } else if (style === 'gallop') {
      for (let q = 0; q < 4; q++) for (const [o, d] of [[0, 0.45], [0.5, 0.2], [0.75, 0.2]]) N('bass', at(q + o), t0 + q + o, d, v0 + (o ? -8 : 6), { jit: 3 })
    } else if (style === 'push') {
      for (const [b, d] of [[0, 0.7], [0.75, 0.7], [1.5, 0.45], [2, 0.7], [2.75, 0.7], [3.5, 0.45]]) N('bass', b === 3.5 && lastOfSec ? approach() : at(b), t0 + b, d, v0 + (b % 1 ? 0 : 6), { jit: 4 })
    } else if (style === 'long') {
      N('bass', r1, t0, c2 !== c ? 1.9 : 3.9, v0, { jit: 4 }); if (c2.root !== c.root) N('bass', r2, t0 + 2, 1.9, v0 - 4, { jit: 4 })
    } else if (style === 'halfdrive') { // heavy half-time: root, rest, octave pickups
      for (const [b, d, o] of [[0, 1.4, 0], [1.5, 0.45, 0], [2, 0.9, 0], [3, 0.45, 12], [3.5, 0.45, 0]]) N('bass', at(b) + o, t0 + b, d, v0 + (b === 0 ? 8 : 0), { jit: 4 })
    } else throw new Error(`bass style ${style}`)
  }

  function power (rootPc, lo = 40) { const r = inRange(rootPc, lo); return [r, r + 7, r + 12] }
  function rhythmGuitar (side, s, E) {
    const style = s.gtr
    const take = side === 'gtrL' ? 0 : 1
    const jit = 7
    const strum = (t, pcs, d, v, mute) => { // a strum: low→high, a few ms apart; the palm-mute CC just before
      CC(side, t - 0.02, 70, mute ? 112 : 0)
      pcs.forEach((p, i) => N(side, p, t + i * 0.006 * (song.bpm / 60) * (take ? 1.2 : 1), d, v - i * 3, { jit }))
    }
    const lastBar = s.from + s.bars - 1
    if (style === 'riff' || style === 'gline') {
      for (const n of line(style === 'riff' ? 'riff' : 'gtr', s)) {
        const pc = ((n.p % 12) + 12) % 12
        const r = n.p < 52 ? n.p : inRange(pc, 40)
        strum(n.s, [r, r + 7, r + 12], n.short ? Math.min(n.d, 0.22) : n.d * 0.94, (n.accent ? 112 : 100) + 8 * E, n.short)
      }
      return
    }
    for (let bar = s.from; bar <= lastBar; bar++) {
      const t0 = bar * 4; const c = chordAt(bar), c2 = chordAt(bar, 1)
      const at = (b) => (b >= 2 ? c2 : c)
      const hits = s.hits ? s.hits[(bar - s.from) % s.hits.length] : null
      if (hits) { for (let g = 0; g < 16; g++) if (hits[g] === 'x') strum(t0 + g / 4, power(at(g / 4).root), 0.9, 116, false); continue }
      const fillBar = bar === lastBar && s.drums && (s.drums.fill !== false)
      if (style === 'chug8' || style === 'chug16' || style === 'gallop') {
        const grid = style === 'chug16' ? [...Array(16)].map((_, k) => [k * 0.25, 0.2]) : style === 'gallop' ? [0, 1, 2, 3].flatMap((q) => [[q, 0.45], [q + 0.5, 0.2], [q + 0.75, 0.2]]) : [...Array(8)].map((_, k) => [k * 0.5, 0.42])
        for (const [b, d] of grid) {
          if (fillBar && b >= 3) break
          const accent = b === 0 || (style === 'chug8' && (b === 1.5 || b === 3)) // the open, ringing accents
          const len = accent ? (style === 'chug8' && b === 1.5 ? 0.45 : 0.9) : d
          strum(t0 + b, power(at(b).root), len, (accent ? 112 : 96) + 8 * E, !accent)
        }
        if (fillBar) strum(t0 + 3, power(chordAt((bar + 1) % totalBars).root), 0.9, 116, false)
      } else if (style === 'open') {
        strum(t0, power(c.root), c2.root !== c.root ? 1.95 : 3.9, 108 + 8 * E, false)
        if (c2.root !== c.root) strum(t0 + 2, power(c2.root), 1.95, 104 + 8 * E, false)
      } else if (style === 'push') { // 3-3-2 syncopated ringing hits
        for (const [b, d] of [[0, 0.7], [0.75, 0.7], [1.5, 0.45], [2, 0.7], [2.75, 0.7], [3.5, 0.45]]) {
          if (fillBar && b >= 3) break
          strum(t0 + b, power(at(b).root), d, (b % 1 ? 104 : 112) + 8 * E, false)
        }
      } else if (style === 'halfdrive') {
        for (const [b, d, m] of [[0, 1.4, false], [1.5, 0.22, true], [1.75, 0.22, true], [2, 0.9, false], [3, 0.22, true], [3.25, 0.22, true], [3.5, 0.45, false]]) {
          if (fillBar && b >= 3) break
          strum(t0 + b, power(at(b).root), d, m ? 98 : 114, m)
        }
      } else throw new Error(`gtr style ${style}`)
    }
  }

  function playLead (name, notes, E, extraJit) {
    notes.forEach((n, i) => {
      const next = notes[i + 1]
      const legatoTo = next && next.s - (n.s + n.d) < 0.02 ? next.s : n.s + n.d
      const d = n.short ? Math.min(n.d * 0.6, 0.3) : Math.max(0.1, legatoTo - n.s - 0.015)
      const v = (n.accent ? 116 : 104) + 8 * E - (n.d < 0.5 ? 6 : 0)
      N(name, n.p, n.s, d, v, { jit: 5 + extraJit })
      const t = P(name).notes[P(name).notes.length - 1].s // the humanised onset
      // pitch curve of this note (bend range ±3 semitones = ±300 cents in this program):
      //   scoop/slide  starts 100/200 cents low and glides up over ~60–90 ms
      //   vibrato      on notes ≥ 0.3 s: ±(18–24) cents at ~5.3 Hz, fading in after 0.17 s, centred on the pitch
      const secs = (d * 60) / song.bpm
      const scoop = n.scoop ? 100 : n.slide ? 200 : 0
      const vib = secs >= 0.3
      if (!scoop && !vib) return
      const B = P(name).bends; const step = 0.012; const rate = name === 'lead2' ? 5.6 : 5.2; const depth = (name === 'lead2' ? 16 : 22) * (0.85 + 0.3 * rnd())
      const ph = rnd() * Math.PI * 2 * 0
      for (let s = 0; s <= secs + 1e-9; s += step) {
        let c = 0
        if (scoop) c -= scoop * Math.pow(Math.max(0, 1 - s / (scoop > 100 ? 0.09 : 0.065)), 1.7)
        if (vib && s > 0.17) c += depth * Math.min(1, (s - 0.17) / 0.25) * Math.sin(2 * Math.PI * rate * (s - 0.17) + ph)
        B.push({ t: t + (s * song.bpm) / 60, v: c / 300 })
      }
      B.push({ t: t + d, v: 0 })
    })
  }

  function strings (style, s, E) {
    let prev = null
    for (let bar = s.from; bar < s.from + s.bars; bar++) {
      for (const half of [0, 1]) {
        const c = chordAt(bar, half), cPrev = half ? chordAt(bar, 0) : null
        if (half && cPrev.sym === c.sym) continue
        const t = bar * 4 + half * 2
        const nextHalfSame = !half && chordAt(bar, 1).sym === c.sym
        const d = (nextHalfSame ? 4 : 2) - 0.05
        if (style === 'pad' || style === 'swell') {
          // violins: two upper chord tones voice-led from the previous chord; viola: the remaining tone; cellos: the root
          const cands = []
          for (const pc of c.pcs.slice(0, 3)) for (let o = 60; o < 80; o += 12) { const p = inRange(pc, o); if (p >= 62 && p <= 79) cands.push(p) }
          cands.sort((a, b) => a - b)
          let pick = cands.slice(-2)
          if (prev) pick = [...cands].sort((a, b) => Math.min(...prev.map((q) => Math.abs(q - a))) - Math.min(...prev.map((q) => Math.abs(q - b)))).slice(0, 2).sort((a, b) => a - b)
          prev = pick
          const v = (style === 'swell' ? 70 : 64) + 22 * E
          for (const p of pick) N('vln', p, t, d, v, { jit: 12, vj: 4 })
          const rest = c.pcs.find((pc) => !pick.some((p) => p % 12 === pc)) ?? c.pcs[0]
          N('vla', fitOct(inRange(rest, 55), RANGE.vla), t, d, v - 4, { jit: 12, vj: 4 })
          N('vc', fitOct(inRange(c.bass, 36), RANGE.vc), t, d, v, { jit: 12, vj: 4 })
        } else if (style === 'spic') {
          const r = fitOct(inRange(c.root, 48), RANGE.vc), r5 = r + 7
          const len = nextHalfSame ? 16 : 8
          for (let k = 0; k < len; k++) {
            const v = (k % 4 === 0 ? 100 : 80) + 14 * E
            N('vcSpic', k % 4 === 2 ? r5 : r, t + k * 0.25, 0.2, v, { jit: 4 })
            if (k % 2 === 0) N('vlnSpic', fitOct(inRange(c.pcs[k % 4 === 0 ? 0 : 1] ?? c.root, 67), RANGE.vln), t + k * 0.25, 0.2, v - 10, { jit: 4 })
          }
        } else throw new Error(`strings style ${style}`)
      }
    }
  }

  function mallet (style, s, E) {
    if (typeof style === 'string' && style.startsWith('line')) {
      for (const n of fitPhrase(line('mallet', s), RANGE.marimba)) N('marimba', n.p, n.s, Math.max(0.4, n.d), (n.accent ? 100 : 84) + 14 * E, { jit: 4 })
      return
    }
    for (let bar = s.from; bar < s.from + s.bars; bar++) {
      const step = style === 'arp16' ? 0.25 : 0.5
      const n = 4 / step
      for (let k = 0; k < n; k++) {
        const b = k * step; const c = chordAt(bar, b >= 2 ? 1 : 0)
        const tones = [...new Set(c.pcs.slice(0, 3).flatMap((pc) => [inRange(pc, 64), inRange(pc, 76)]))].filter((p) => p <= 86).sort((a, b) => a - b)
        const shape = [0, 1, 2, 3, 4, 3, 2, 1]
        const p = tones[shape[k % shape.length] % tones.length]
        N('marimba', p, bar * 4 + b, 0.5, (k % (n / 4) === 0 ? 92 : 74) + 14 * E, { jit: 4 })
      }
    }
  }

  return { song, totalBars, parts: Object.values(parts).filter((p) => p.notes.length), beats: totalBars * 4, seconds: (totalBars * 4 * 60) / song.bpm }
}

/** Tom/snare fills over the last `beats` beats of a bar starting at t. */
function drumFill (N, t, beats, E, kind, forced) {
  const k = forced ?? kind
  const n = beats * 4
  const toms = [T15, T15, T14, T14, T18, T18, T22, T22]
  for (let i = 0; i < n; i++) {
    const tt = t + i * 0.25; const v = 88 + (i / n) * 30 + 6 * E
    if (k === 0) N('snare', SN, tt, 0.15, v, { jit: 2 })
    else if (k === 1) { if (i % 2 === 0) N('toms', toms[Math.floor((i / n) * 8)], tt, 0.3, v + 6, { jit: 2 }); else N('snare', SN, tt, 0.15, v - 20, { jit: 2 }) }
    else if (k === 2) N(i < n / 2 ? 'snare' : 'toms', i < n / 2 ? SN : toms[4 + Math.floor(((i - n / 2) / (n / 2)) * 4)], tt, 0.25, v, { jit: 2 })
    else { if (i % 3 === 0) { N('toms', toms[Math.min(7, Math.floor((i / n) * 8))], tt, 0.3, v + 8, { jit: 2 }); N('kick', K, tt, 0.2, v, { jit: 2 }) } else if (i % 3 === 1) N('snare', SN, tt, 0.15, v - 12, { jit: 2 }) }
  }
  N('kick', K, t + beats - 0.25, 0.2, 110, { jit: 2 })
}

// ─── songs ───────────────────────────────────────────────────────────────────
export async function loadSongs () {
  const dir = join(HERE, 'songs')
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()
  const out = []
  for (const f of files) out.push((await import(pathToFileURL(join(dir, f)).href)).default)
  return out
}

export const TAIL_BEATS = 12 // rendered past the loop end, folded back onto the head by render.mjs

if (process.argv[1] && process.argv[1].endsWith('compose.mjs')) {
  const want = process.argv.slice(2)
  for (const song of await loadSongs()) {
    if (want.length && !want.includes(song.id)) continue
    const a = arrange(song)
    const dir = join(WORK, song.id); mkdirSync(dir, { recursive: true })
    const manifest = []
    for (const p of a.parts) {
      writeMidi(join(dir, `${p.name}.mid`), { bpm: song.bpm, notes: p.notes, ccs: p.ccs, bends: p.bends, init: p.init, endBeat: a.beats + TAIL_BEATS, name: p.name })
      manifest.push({ name: p.name, sfz: p.sfz, notes: p.notes.length })
    }
    writeFileSync(join(dir, 'parts.json'), JSON.stringify({ id: song.id, bpm: song.bpm, bars: a.totalBars, seconds: a.seconds, parts: manifest }, null, 1))
    console.log(`${song.id.padEnd(7)} ${song.name.padEnd(16)} ${song.bpm} BPM, ${a.totalBars} bars = ${a.seconds.toFixed(2)} s, ${a.parts.length} stems, ${a.parts.reduce((x, p) => x + p.notes.length, 0)} notes`)
  }
}
