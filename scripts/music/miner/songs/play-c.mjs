// Gameplay C — "Lantern Run": the soaring, melodic one. E minor at 160 BPM, opening on a wooden marimba ostinato
// (the toy-diorama colour), a lyrical lead-guitar theme, a G-major brass refrain with glockenspiel sparkle, a
// harmonised repeat and a galloping finale. Original melody.
export default {
  id: 'play-c', slot: 'play', name: 'Lantern Run', bpm: 160, tonic: 'E', scale: 'minor', seed: 3303,
  note: 'Soaring and melodic: marimba ostinato intro, lyrical lead-guitar theme, G-major brass refrain with glockenspiel, galloping finale.',
  sections: [
    { id: 'i1', bars: 2, chords: ['Em', 'C'], energy: 0.6, drums: { style: 'intro', fill: false, crash: false }, mallet: 'line' },
    { id: 'i2', bars: 2, chords: ['G', 'D'], energy: 0.7, drums: 'build', bass: 'eighths', gtr: 'open', mallet: 'line' },
    { id: 'A', bars: 8, chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'], energy: 0.8, drums: 'drive', bass: 'eighths', gtr: 'chug8', lead: true, mallet: 'arp8' },
    { id: 'B', bars: 8, chords: ['C', 'D', 'Bm', 'Em', 'Am', 'D', 'C', 'B'], energy: 0.8, drums: { style: 'ride', bell: true }, bass: 'push', gtr: 'push', brass: true, glock: 'brass', strings: 'pad' },
    { id: 'A2', bars: 8, chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'], energy: 0.9, drums: 'drive', bass: 'octaves', gtr: 'chug8', lead: true, lead2: 'harm', brass: 'lead', brassOct: -12, glock: 'lead', mallet: 'arp8' },
    { id: 'C', bars: 8, chords: ['C', 'D', 'Em', 'Em', 'C', 'D', 'B', 'B'], energy: 1, drums: 'gallop', bass: 'gallop', gtr: 'gallop', lead: true, brass: 'lead', brassOct: -12, strings: 'pad' },
    { id: 'turn', bars: 4, chords: ['C', 'D', 'C', 'B'], energy: 0.95, drums: { style: 'hits', fillBeats: 2, fillType: 2 }, hits: ['x..x..x.x.......', 'x..x..x.x.......', 'x...x...x...x...', 'x.......'], bass: 'push', gtr: 'push', lead: true, stabs: ['X.......'], timp: 'roll', strings: 'swell' }
  ],
  lines: {
    mallet: {
      i1: 'E5:2 B4:2 G4:2 B4:2 E5:2 B4:2 F#5:2 B4:2   E5:2 C5:2 G4:2 C5:2 E5:2 C5:2 G5:2 C5:2',
      i2: 'D5:2 B4:2 G4:2 B4:2 D5:2 B4:2 G5:2 B4:2   D5:2 A4:2 F#4:2 A4:2 D5:2 A4:2 F#5:2 A4:2'
    },
    lead: {
      A: 'B4:2 E5:2 F#5:2 G5:6~ F#5:2 E5:2   G5:2 A5:2 B5:4 D6:4 C6:2 B5:2   D6:6~ B5:2 G5:4 A5:2 B5:2   A5:8~ F#5:4 D5:4 ' +
         'B4:2 E5:2 F#5:2 G5:6 A5:2 B5:2   C6:4! B5:2 A5:2 G5:4 E5:4   A5:4 C6:4 D6:4 C6:2 A5:2   B5:8~ A5:2 F#5:2 D#5:4',
      A2: 'B4:2 E5:2 F#5:2 G5:6~ F#5:2 E5:2   G5:2 A5:2 B5:4 D6:4 C6:2 B5:2   D6:6~ B5:2 G5:4 A5:2 B5:2   A5:8~ F#5:4 D5:4 ' +
          'G5:2 B5:2 C6:2 D6:6~ C6:2 B5:2   E5:2 G5:2 C6:4 B5:2 A5:2 G5:4   A5:4 C6:4 B5:4 A5:4   F#5:4 A5:4 B5:8~',
      C: 'E5:8~ G5:4 E5:4   F#5:8~ A5:4 F#5:4   G5:4 F#5:2 E5:2 B5:8~   A5:2 G5:2 F#5:2 G5:2 E5:8 ' +
         'E5:2 G5:2 C6:8~ B5:2 A5:2   F#5:2 A5:2 D6:8~ C6:2 A5:2   B5:6 A5:2 F#5:4 D#5:4   B5:12~ r:4',
      turn: 'r:16 r:16 G5:2 A5:2 B5:2 C6:2 D6:2 C6:2 B5:2 A5:2   B5:4! A5:2 F#5:2 D#5:8~'
    },
    brass: {
      B: 'E5:6 G5:2 C6:4 B5:4   A5:6 F#5:2 D5:4 A5:4   B5:6 A5:2 F#5:4 E5:2 D5:2   E5:8 B4:4 G4:4 ' +
         'A4:2 B4:2 C5:4 E5:4 D5:2 C5:2   B4:2 C5:2 D5:4 F#5:4 E5:2 D5:2   E5:4 D5:4 C5:4 G5:4   F#5:4 A5:4 B5:8'
    }
  }
}
