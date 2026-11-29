// Notation helpers for the hand-written parts.
//
//   pitch      'C#5', 'Bb3', 'E2' (MIDI octave numbering: C4 = 60, A4 = 440 Hz)
//   line       'E5:4 F#5:2 r:2 G5:8~ ...'  — tokens are pitch:length in SIXTEENTHS, 'r' is a rest;
//              suffixes: '~' scoop into the note from a semitone below, '!' accent, '^' short (staccato), '>' slide-in from 2 below
//   chord      'A', 'F#m', 'E/G#', 'B7', 'Bsus', 'Em7', 'F#m7b5', 'A5', 'Cmaj7', 'Ddim', 'Gadd9'
//   bar chords one symbol per bar, or 'A|G' for two halves of a bar

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export function pitch (name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name)
  if (!m) throw new Error(`bad pitch "${name}"`)
  return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12
}
export const pcOf = (name) => (PC[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12

/** Parse a line into notes; returns { notes: [{p, s, d, accent, scoop, short, slide}], len } with s/d in sixteenths. */
export function parseLine (txt, where = '') {
  const out = []; let t = 0
  for (const tok of txt.trim().split(/\s+/).filter(Boolean)) {
    const m = /^(r|[A-G](?:#|b)?-?\d):(\d+(?:\.\d+)?)([~!^>]*)$/.exec(tok)
    if (!m) throw new Error(`${where}: bad token "${tok}"`)
    const d = Number(m[2])
    if (m[1] !== 'r') out.push({ p: pitch(m[1]), s: t, d, accent: m[3].includes('!'), scoop: m[3].includes('~'), short: m[3].includes('^'), slide: m[3].includes('>') })
    t += d
  }
  return { notes: out, len: t }
}

/** Parse bars of a line that must fill exactly `bars` bars of 16 sixteenths. */
export function parseBars (txt, bars, where) {
  const r = parseLine(txt, where)
  if (Math.abs(r.len - bars * 16) > 1e-9) throw new Error(`${where}: line is ${r.len} sixteenths, expected ${bars * 16} (${bars} bars)`)
  return r.notes
}

const QUAL = [
  ['maj7', [0, 4, 7, 11]], ['m7b5', [0, 3, 6, 10]], ['madd9', [0, 3, 7, 14]], ['add9', [0, 4, 7, 14]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]],
  ['sus2', [0, 2, 7]], ['sus4', [0, 5, 7]], ['sus', [0, 5, 7]], ['m7', [0, 3, 7, 10]], ['m6', [0, 3, 7, 9]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['6', [0, 4, 7, 9]], ['5', [0, 7]], ['', [0, 4, 7]]
]
export function parseChord (sym) {
  const [main, slash] = sym.split('/')
  const m = /^([A-G](?:#|b)?)(.*)$/.exec(main)
  if (!m) throw new Error(`bad chord "${sym}"`)
  const root = pcOf(m[1])
  const q = QUAL.find(([k]) => k === m[2])
  if (!q) throw new Error(`unknown chord quality "${m[2]}" in "${sym}"`)
  return { sym, root, iv: q[1], minor: q[1][1] === 3, bass: slash ? pcOf(slash) : root, pcs: q[1].map((i) => (root + i) % 12) }
}

/** Place pitch class pc in [lo, lo+12). */
export const inRange = (pc, lo) => { let p = lo + ((pc - lo) % 12 + 12) % 12; return p }

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10]
}

/**
 * A harmony voice BELOW a melody note: the nearest chord tone 3–9 semitones down (a third preferred, then a
 * fourth/sixth), else the scale tone a third down. Keeps parallel harmony inside the bar's chord.
 */
export function harmonyBelow (m, chord, scalePcs, tonicPc) {
  const pref = [3, 4, 5, 8, 9, 7, 6]
  for (const iv of pref) { const p = m - iv; if (chord.pcs.includes(((p % 12) + 12) % 12)) return p }
  const sc = scalePcs.map((x) => (x + tonicPc) % 12)
  for (const iv of [3, 4]) { const p = m - iv; if (sc.includes(((p % 12) + 12) % 12)) return p }
  return m - 5
}

export const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
