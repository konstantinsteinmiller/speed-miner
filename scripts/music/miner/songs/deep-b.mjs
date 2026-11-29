// Deep B — "Core Pressure": weight more than speed. G minor at 152 BPM, a 3-3-2 riff, a big brass theme over a
// half-time groove with timpani pulses, a singing mid-register guitar bridge, a 16th-note drive under the theme,
// and a falling lament (Gm–F–Eb–D) with a guitar descant. Original melody.
const THEME = 'D5:4 G5:4 A#5:6~ A5:2   G5:4 F5:2 D#5:2 A#5:8~   F5:4 A5:4 C6:6 A#5:2   A5:12~ r:4 ' +
              'D5:4 G5:4 A#5:6 C6:2   A#5:4 C6:2 A#5:2 G5:8~   C5:4 D#5:4 G5:4 F5:2 D#5:2   D5:8 F#5:4 A5:4'
export default {
  id: 'deep-b', slot: 'deep', name: 'Core Pressure', bpm: 152, tonic: 'G', scale: 'harmonic', seed: 5505,
  note: 'Heavy and broad: 3-3-2 riff, big brass theme over a half-time groove with timpani, singing guitar bridge, falling lament with guitar descant.',
  sections: [
    { id: 'intro', bars: 2, chords: ['Gm', 'Gm'], energy: 0.8, drums: 'half', bass: 'riff', gtr: 'riff', timp: 'downbeats' },
    { id: 'A', bars: 8, chords: ['Gm', 'Eb', 'F', 'D', 'Gm', 'Eb', 'Cm', 'D'], energy: 0.85, drums: 'half', bass: 'push', gtr: 'push', brass: true, strings: 'pad', timp: 'pulse' },
    { id: 'B', bars: 8, chords: ['Eb', 'F', 'Dm', 'Gm', 'Eb', 'F', 'Ab', 'D'], energy: 0.85, drums: 'ride', bass: 'eighths', gtr: 'open', lead: true, lead2: 'harm', strings: 'pad' },
    { id: 'A2', bars: 8, chords: ['Gm', 'Eb', 'F', 'D', 'Gm', 'Eb', 'Cm', 'D'], line: { brass: 'A' }, energy: 0.95, drums: 'gallop', bass: 'sixteenths', gtr: 'chug16', brass: true, lead: true, strings: 'spic' },
    { id: 'C', bars: 8, chords: ['Gm', 'F', 'Eb', 'D', 'Gm', 'F', 'Eb', 'D'], energy: 1, drums: 'drive', bass: 'sixteenths', gtr: 'chug16', brass: true, lead: true, strings: 'pad', timp: 'downbeats' },
    { id: 'turn', bars: 4, chords: ['Gm', 'Eb', 'F', 'D'], energy: 0.95, drums: { style: 'hits', fillBeats: 2, fillType: 1 }, hits: ['x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x.......'], bass: 'push', gtr: 'push', lead: true, stabs: ['X.......'], timp: 'roll' }
  ],
  lines: {
    riff: { intro: 'G2:3! G2:3! G2:2 A#2:2 C3:2 D3:4   G2:3! G2:3! G2:2 F2:2 D3:2 C#3:4' },
    brass: {
      A: THEME,
      C: 'A#4:8 D5:8   C5:8 A4:8   A#4:4 G4:4 D#4:4 G4:4   F#4:8 A4:8   D5:8 G5:8   F5:8 C5:8   D#5:4 D5:4 C5:4 A#4:4   A4:4 F#4:4 D4:8'
    },
    lead: {
      A2: THEME,
      B: 'G4:2 A#4:2 D#5:8~ D5:2 C5:2   A4:2 C5:2 F5:8~ D#5:2 D5:2   D5:4 A4:4 F4:4 A4:4   A#4:12~ r:4 ' +
         'D#5:2 F5:2 G5:8~ F5:2 D#5:2   F5:2 G5:2 A5:8~ G5:2 F5:2   G#5:4 D#5:4 C5:4 D#5:4   D5:4 F#5:4 A5:8~',
      C: 'G5:8~ A#5:8   A5:8~ F5:8   G5:4 A#5:4 D6:8~   C6:8 A5:8   D6:8~ A#5:8   C6:8 A5:8   A#5:4 G5:4 F5:4 D#5:4   D5:16~',
      turn: 'r:16 r:16 F5:2 G5:2 A5:2 A#5:2 C6:2 A#5:2 A5:2 F5:2   F#5:4! A5:4 D6:8~'
    }
  }
}
