// Gameplay A — "Drill Day": the bright, heroic one. A major with a mixolydian swagger (G and the blue C in the riff),
// a singing lead guitar theme, the brass section doubling it the second time, a lyrical brass bridge in F#m and a
// 3-3-2 band-hit turnaround (D–E–F–G) that throws the loop back into the riff. Original melody.
export default {
  id: 'play-a', slot: 'play', name: 'Drill Day', bpm: 152, tonic: 'A', scale: 'mixolydian', seed: 1101,
  note: 'Bright and heroic: singing lead-guitar theme, brass doubles it on the repeat, lyrical brass bridge, 3-3-2 band hits into the loop.',
  sections: [
    { id: 'intro', bars: 2, chords: ['A5', 'D5'], energy: 0.75, drums: { style: 'push', fillBeats: 1 }, bass: 'riff', gtr: 'riff' },
    { id: 'A', bars: 8, chords: ['A', 'E/G#', 'F#m', 'D', 'A', 'E', 'D', 'E'], energy: 0.8, drums: 'drive', bass: 'eighths', gtr: 'chug8', lead: true, mallet: 'arp8' },
    { id: 'A2', bars: 8, chords: ['A', 'E/G#', 'F#m', 'D', 'A', 'E/G#', 'D|E', 'A'], energy: 0.9, drums: 'drive', bass: 'eighths', gtr: 'chug8', lead: true, brass: 'lead', brassOct: -12, glock: 'lead', mallet: 'arp8' },
    { id: 'B', bars: 8, chords: ['D', 'E', 'C#m', 'F#m', 'Bm', 'C#m', 'D', 'E'], energy: 0.75, drums: { style: 'ride', bell: true }, bass: 'push', gtr: 'open', brass: true, lead: true, strings: 'pad' },
    { id: 'C', bars: 8, chords: ['F#m', 'D', 'A', 'E', 'F#m', 'D', 'G', 'E'], energy: 1, drums: 'drive', bass: 'octaves', gtr: 'chug8', lead: true, lead2: 'harm', brass: 'lead', brassOct: -12, glock: 'lead', strings: 'pad', mallet: 'arp16' },
    { id: 'turn', bars: 4, chords: ['D', 'E', 'F', 'G'], energy: 0.95, drums: { style: 'hits', fillBeats: 2, fillType: 1 }, hits: ['x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x.....x.........'], bass: 'push', gtr: 'push', lead: true, stabs: ['X.......'], strings: 'swell', timp: 'roll' }
  ],
  lines: {
    riff: {
      intro: 'A2:2! A2:1^ A2:1^ r:2 A2:2 G2:2 r:2 A2:2 C3:2   D3:2! r:1 D3:1^ C3:2 A2:2 r:2 G2:2 E2:2 G2:2'
    },
    lead: {
      A: 'A4:2 C#5:2 E5:4 A5:6~ G#5:2   F#5:3 E5:3 D5:2 E5:8   C#5:2 E5:2 F#5:4 A5:4 G#5:2 F#5:2   E5:12~ r:2 E5:1 F#5:1 ' +
         'A4:2 C#5:2 E5:4 A5:6 B5:2   C#6:4! B5:4 G#5:4 E5:4   F#5:3 G#5:3 A5:2 B5:4 A5:2 F#5:2   G#5:12~ r:4',
      A2: 'A4:2 C#5:2 E5:4 A5:6~ G#5:2   F#5:3 E5:3 D5:2 E5:8   C#5:2 E5:2 F#5:4 A5:4 G#5:2 F#5:2   E5:12 r:2 G#5:1 A5:1 ' +
          'A5:2 B5:2 C#6:4 D6:6! C#6:2   B5:3 A5:3 G#5:2 B5:8~   A5:2 F#5:2 D5:4 E5:2 F#5:2 G#5:4   A5:12~ r:4',
      B: 'r:16 r:16 r:16 r:8 C#6:2 B5:2 A5:2 F#5:2   r:16 r:16 r:16 r:16',
      C: 'C#6:2! C#6:2 r:2 C#6:2 B5:2 A5:2 B5:4   A5:2! A5:2 r:2 A5:2 F#5:2 E5:2 F#5:4   E5:2 A5:2 C#6:4 B5:2 C#6:2 A5:4   B5:4 G#5:4 E5:8~ ' +
         'C#6:2! C#6:2 r:2 C#6:2 D6:2 C#6:2 A5:4   B5:2 A5:2 F#5:2 A5:2 D6:8~   B5:4 D6:4 G5:4 B5:4   G#5:4 B5:4 E5:8',
      turn: 'r:16 r:16 A5:4! C6:4 A5:2 F5:2 C6:4   D6:6~ B5:2 G5:2 A5:2 B5:2 D6:2'
    },
    brass: {
      B: 'F#5:6 E5:2 D5:4 E5:4   G#5:6 F#5:2 E5:4 B4:4   C#5:4 E5:4 G#5:4 F#5:2 E5:2   F#5:12 r:4 ' +
         'D5:4 F#5:4 B5:6 A5:2   G#5:4 E5:4 C#5:6 E5:2   F#5:4 A5:4 B5:4 A5:2 G#5:2   B5:8 G#5:4 E5:2 F#5:2'
    }
  }
}
