// Deep A — "Magma Heart": heavier and tenser for the magma / core layers. E harmonic minor, a chromatic
// palm-muted riff (E–F–G–F#, then a falling A#–A–G–F#–F), galloping kick, a half-time brass passage over the
// Neapolitan F chord with timpani, and a unison guitar + brass climax. Original melody.
const R1 = 'E2:1 E2:1^ r:1 E2:1^ E2:1^ r:1 F2:2! E2:1^ E2:1^ r:1 E2:1^ G2:2! F#2:2'
const R2 = 'E2:1 E2:1^ r:1 E2:1^ E2:1^ r:1 A#2:2! A2:2 G2:2 F#2:2 F2:2'
const RC = 'C3:1 C3:1^ r:1 C3:1^ C3:1^ r:1 D3:2! C3:1^ C3:1^ r:1 C3:1^ B2:2! C3:2'
const RB = 'B2:1 B2:1^ r:1 B2:1^ B2:1^ r:1 C3:2! B2:1^ B2:1^ r:1 B2:1^ A2:2 F#2:2'
const THEME = 'E5:4 F#5:2 G5:2 B5:6~ A5:2   G5:2 F#5:2 E5:2 D#5:2 E5:8~   E5:4 F#5:2 G5:2 A5:6~ B5:2   C6:2 B5:2 A5:2 G5:2 F#5:4 B5:4 ' +
              'C6:6~ B5:2 A5:4 G5:4   F#5:4 A5:4 B5:8~   C6:4 B5:2 A5:2 G5:4 E5:4   F#5:6 G5:2 A5:4 D#5:4'
export default {
  id: 'deep-a', slot: 'deep', name: 'Magma Heart', bpm: 160, tonic: 'E', scale: 'harmonic', seed: 4404,
  note: 'Heavy and driving: chromatic palm-muted riff, galloping kick, half-time brass over the dark F chord with timpani, unison guitar+brass climax.',
  sections: [
    { id: 'intro', bars: 4, chords: ['Em', 'Em', 'Em', 'Em'], energy: 0.8, drums: 'halfride', bass: 'riff', gtr: 'riff', timp: 'downbeats', strings: 'spic' },
    { id: 'A', bars: 8, chords: ['Em', 'Em', 'Em', 'Em', 'C', 'B', 'C', 'B'], energy: 0.85, drums: 'gallop', bass: 'riff', gtr: 'riff', lead: true },
    { id: 'B', bars: 8, chords: ['Am', 'Em', 'F', 'B', 'Am', 'Em', 'F', 'B'], energy: 0.8, drums: 'half', bass: 'halfdrive', gtr: 'halfdrive', brass: true, lead: true, strings: 'pad', timp: 'half' },
    { id: 'A2', bars: 8, chords: ['Em', 'Em', 'Em', 'Em', 'C', 'B', 'C', 'B'], line: { riff: 'A', lead: 'A' }, energy: 0.95, drums: 'double', bass: 'riff', gtr: 'riff', lead: true, lead2: 'harm', brass: 'lead', brassOct: -12, strings: 'spic' },
    { id: 'C', bars: 8, chords: ['Em', 'C', 'D', 'B', 'Em', 'C', 'D', 'B'], energy: 1, drums: 'gallop', bass: 'gallop', gtr: 'gallop', lead: true, brass: 'lead', strings: 'pad', timp: 'downbeats' },
    { id: 'turn', bars: 4, chords: ['Em', 'F', 'Em', 'B'], energy: 0.95, drums: { style: 'hits', fillBeats: 2, fillType: 3 }, hits: ['x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x.......'], bass: 'push', gtr: 'push', lead: true, stabs: ['X.......'], timp: 'roll' }
  ],
  lines: {
    riff: { intro: [R1, R2, R1, R2].join('   '), A: [R1, R2, R1, R2, RC, RB, RC, RB].join('   ') },
    lead: {
      A: THEME,
      B: 'r:16   r:8 E5:2 F#5:2 G5:2 A5:2   r:16 r:16   r:16   r:8 B5:2 C6:2 B5:2 A5:2   r:16 r:16',
      C: 'B4:4 E5:4 D#5:2 E5:2 F#5:4   G5:6~ F#5:2 E5:4 C5:4   D5:4 F#5:4 A5:4 G5:2 F#5:2   F#5:8~ D#5:4 B4:4 ' +
         'B4:4 E5:4 D#5:2 E5:2 G5:4   C6:6~ B5:2 A5:4 G5:4   F#5:4 A5:4 B5:4 A5:2 F#5:2   D#5:4 F#5:4 B5:8~',
      turn: 'r:16 r:16 E5:2 F#5:2 G5:2 A5:2 B5:2 C6:2 B5:2 A5:2   G5:2 F#5:2 E5:2 D#5:2 F#5:2 A5:2 B5:4~'
    },
    brass: {
      B: 'A4:8 C5:4 E5:4   B4:12 G4:4   A4:8 C5:4 F5:4   D#5:12 F#5:4   E5:8 A5:4 C6:4   B5:12 G5:4   A5:4 F5:4 C5:4 A4:4   B4:4 D#5:4 F#5:4 A5:4'
    }
  }
}
