// Gameplay B — "Copper Rush": the funky one. E dorian, a syncopated finger-bass riff that locks with a funk kit,
// a punchy brass-section theme, the lead guitar joining it on the repeat, a dreamy Cmaj7 bridge for the guitar and
// a brass-call / guitar-answer finale that turns around on B7. Original melody.
const BASS = {
  Em: 'E2:2 r:1 E2:1 E3:2 r:1 D3:1 r:2 B2:2 A2:2 B2:2',
  A: 'A1:2 r:1 A1:1 A2:2 r:1 G2:1 r:2 E2:2 F#2:2 G2:2',
  Aup: 'A1:2 r:1 A1:1 A2:2 r:1 G2:1 r:2 B2:2 C#3:2 D#3:2',
  C: 'C2:2 r:1 C2:1 C3:2 r:1 B2:1 r:2 G2:2 E2:2 G2:2',
  D: 'D2:2 r:1 D2:1 D3:2 r:1 C3:1 r:2 A2:2 F#2:2 A2:2',
  Bsus: 'B1:2 r:1 B1:1 B2:2 r:1 A2:1 r:2 E2:2 F#2:2 A2:2',
  B7: 'B1:2 r:1 B1:1 B2:2 r:1 A2:1 r:2 F#2:2 D#2:2 F#2:2',
  Emend: 'E2:2 r:1 E2:1 E3:2 r:1 D3:1 r:2 B2:2 G2:2 F#2:2'
}
const b = (...k) => k.map((x) => BASS[x]).join('   ')
const THEME_HEAD = 'B4:2 r:1 B4:1 E5:2 F#5:2 G5:3 F#5:1 E5:2 D5:2   E5:4! C#5:2 A4:2 r:4 B4:2 C#5:2   D5:2 r:1 D5:1 E5:2 G5:2 A5:3 G5:1 F#5:2 E5:2   F#5:6 E5:2 C#5:4 r:4'
export default {
  id: 'play-b', slot: 'play', name: 'Copper Rush', bpm: 144, tonic: 'E', scale: 'dorian', seed: 2202,
  note: 'Funky and bouncy: syncopated finger-bass riff, punchy brass theme, guitar joins on the repeat, dreamy Cmaj7 guitar bridge.',
  sections: [
    { id: 'intro', bars: 4, chords: ['Em7', 'A', 'Em7', 'A'], energy: 0.7, drums: 'funk', bass: 'line', gtr: 'gline' },
    { id: 'A', bars: 8, chords: ['Em7', 'A', 'Em7', 'A', 'C', 'D', 'Bsus4', 'B7'], energy: 0.8, drums: 'funk', bass: 'line', gtr: 'push', brass: true, mallet: 'arp8' },
    { id: 'A2', bars: 8, chords: ['Em7', 'A', 'Em7', 'A', 'C', 'D', 'B7', 'Em'], energy: 0.9, drums: 'funk', bass: 'line', gtr: 'push', lead: true, brass: 'lead', brassOct: -12, glock: 'lead' },
    { id: 'B', bars: 8, chords: ['Cmaj7', 'D', 'Bm7', 'Em', 'Am7', 'D', 'G', 'B7'], energy: 0.8, drums: { style: 'ride', bell: true }, bass: 'push', gtr: 'open', lead: true, lead2: 'harm', strings: 'pad', mallet: 'arp8' },
    { id: 'C', bars: 8, chords: ['Em7', 'A', 'Em7', 'A', 'C', 'D', 'B7', 'B7'], energy: 1, drums: 'funk', bass: 'line', gtr: 'push', brass: true, lead: true, strings: 'pad', timpRoll: true, timp: 'none' }
  ],
  lines: {
    bass: {
      intro: b('Em', 'A', 'Em', 'Aup'),
      A: b('Em', 'A', 'Em', 'A', 'C', 'D', 'Bsus', 'B7'),
      A2: b('Em', 'A', 'Em', 'A', 'C', 'D', 'B7', 'Emend'),
      C: b('Em', 'A', 'Em', 'A', 'C', 'D', 'B7', 'B7')
    },
    gtr: {
      intro: 'r:16 r:16 E3:2! r:2 E3:1^ E3:1^ r:2 G3:2 r:2 A3:2 r:2   A3:2! r:2 A3:1^ A3:1^ r:2 C3:2 r:2 B2:2 r:2'
    },
    brass: {
      A: THEME_HEAD + '   G5:2 G5:2 A5:2 B5:4 A5:2 G5:2 E5:2   F#5:2 F#5:2 G5:2 A5:4 G5:2 F#5:2 D5:2   E5:4 F#5:4 A5:4 G5:2 F#5:2   D#5:12 r:4',
      C: 'G5:2! r:2 G5:2 A5:2 B5:2! r:6   r:16   A5:2! r:2 A5:2 G5:2 E5:2! r:6   r:16   ' +
         'E5:4! D5:4 C5:4 B4:4   A4:4 B4:4 C#5:4 D5:4   D#5:4! F#5:4 A5:4 B5:4   B5:2! r:2 B5:2 r:2 B5:2 B5:2 D#5:4'
    },
    lead: {
      A2: THEME_HEAD + '   B5:2 B5:2 C6:2 D6:4~ C6:2 B5:2 G5:2   A5:2 A5:2 B5:2 C#6:4~ B5:2 A5:2 F#5:2   B5:4 A5:4 F#5:4 D#5:4   E5:12~ r:4',
      B: 'E5:2 G5:2 B5:8~ A5:2 G5:2   F#5:2 A5:2 D6:8~ C#6:2 A5:2   B5:6 A5:2 F#5:4 D5:4   E5:12~ F#5:2 G5:2 ' +
         'A5:2 C6:2 D6:8~ C6:2 A5:2   F#5:2 A5:2 D6:8 C6:2 A5:2   B5:4 G5:4 D6:4 B5:4   A5:2 G5:2 F#5:2 D#5:2 F#5:4 B5:4',
      C: 'r:16   D6:2 B5:2 A5:2 G5:2 A5:4 B5:2 D6:2   r:16   F#5:2 A5:2 B5:2 C#6:2 D6:4~ C#6:4   ' +
         'E5:4 D5:4 C5:4 B4:4   A4:4 B4:4 C#5:4 D5:4   D#5:4 F#5:4 A5:4 B5:4   B5:2 r:2 B5:2 r:2 B5:2 B5:2 D#5:4'
    }
  }
}
