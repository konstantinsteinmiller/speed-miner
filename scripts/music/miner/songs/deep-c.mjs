// Deep C — "Ember Engine": the fastest. F# minor at 168 BPM, a relentless galloping riff, a fast lead-guitar theme,
// a brass march over spiccato strings and timpani, a double-kick repeat with harmony guitars, a soaring climax and a
// half-time breakdown before the turnaround. Original melody.
const THEME = 'C#5:2 F#5:2 G#5:2 A5:4 G#5:2 F#5:2 E5:2   F#5:6~ A5:2 D6:4 C#6:2 A5:2   B5:4 G#5:2 E5:2 B4:4 E5:2 G#5:2   A5:8~ G#5:2 F#5:2 F5:4 ' +
              'C#5:2 F#5:2 G#5:2 A5:4 B5:2 C#6:2 D6:2   D6:6~ C#6:2 A5:4 F#5:4   B5:4 D6:4 C#6:4 B5:2 A5:2   C#6:8~ F5:4 G#5:4'
export default {
  id: 'deep-c', slot: 'deep', name: 'Ember Engine', bpm: 168, tonic: 'F#', scale: 'harmonic', seed: 6606,
  note: 'Fast and relentless: galloping riff, quick lead-guitar theme, brass march over spiccato strings and timpani, double-kick repeat, half-time breakdown.',
  sections: [
    { id: 'intro', bars: 2, chords: ['F#m', 'F#m'], energy: 0.85, drums: 'gallop', bass: 'riff', gtr: 'riff', strings: 'spic' },
    { id: 'A', bars: 8, chords: ['F#m', 'D', 'E', 'F#m', 'F#m', 'D', 'Bm', 'C#'], energy: 0.9, drums: 'gallop', bass: 'gallop', gtr: 'gallop', lead: true },
    { id: 'B', bars: 8, chords: ['D', 'E', 'C#m', 'F#m', 'D', 'E', 'F', 'C#'], energy: 0.85, drums: 'march', bass: 'eighths', gtr: 'chug8', brass: true, strings: 'spic', timp: 'pulse' },
    { id: 'A2', bars: 8, chords: ['F#m', 'D', 'E', 'F#m', 'F#m', 'D', 'Bm', 'C#'], line: { lead: 'A' }, energy: 1, drums: 'double', bass: 'gallop', gtr: 'gallop', lead: true, lead2: 'harm', brass: 'lead', brassOct: -12 },
    { id: 'C', bars: 8, chords: ['D', 'E', 'F#m', 'F#m', 'D', 'E', 'C#', 'C#'], energy: 1, drums: 'gallop', bass: 'gallop', gtr: 'gallop', lead: true, brass: 'lead', brassOct: -12, strings: 'pad', timp: 'downbeats' },
    { id: 'D', bars: 4, chords: ['F#m', 'F#m', 'D', 'C#'], energy: 0.7, drums: 'halfride', bass: 'halfdrive', gtr: 'halfdrive', brass: true, strings: 'swell', timp: 'half' },
    { id: 'turn', bars: 4, chords: ['D', 'E', 'F', 'C#'], energy: 0.95, drums: { style: 'hits', fillBeats: 2, fillType: 2 }, hits: ['x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x.......'], bass: 'push', gtr: 'push', lead: true, stabs: ['X.......'], timp: 'roll' }
  ],
  lines: {
    riff: { intro: 'F#2:2! F#2:1^ F#2:1^ F#2:2 F#2:1^ F#2:1^ A2:2! F#2:1^ F#2:1^ G#2:2! F#2:1^ F#2:1^   F#2:2! F#2:1^ F#2:1^ F#2:2 F#2:1^ F#2:1^ D3:2! C#3:2 A2:2 G#2:2' },
    lead: {
      A: THEME,
      C: 'F#5:8~ A5:8   G#5:8~ B5:8   C#6:6~ B5:2 A5:4 G#5:4   F#5:16~   A5:4 D6:4 C#6:4 A5:4   B5:4 D6:4 B5:4 G#5:4   C#6:4! G#5:4 F5:4 G#5:4   C#6:12~ r:4',
      turn: 'r:16 r:16 A5:2 C6:2 A5:2 F5:2 C6:2 A5:2 F5:2 C5:2   C#5:2 F5:2 G#5:2 C#6:2 F5:2 G#5:2 C#6:4~'
    },
    brass: {
      B: 'A4:4 D5:4 F#5:6 E5:2   G#5:4 E5:4 B4:8   C#5:4 E5:4 G#5:6 F#5:2   A5:12 r:4   F#5:4 A5:4 B5:6 A5:2   G#5:4 B5:4 E5:8   F5:4 A5:4 C6:4 A5:4   G#5:4 F5:4 C#5:8',
      D: 'F#4:16   A4:16   A4:8 B4:8   G#4:8 F4:8'
    }
  }
}
