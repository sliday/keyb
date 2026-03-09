// Chord Data — jazz theory: progressions, voicings, scales, melody classifications

// All voicings are MIDI note arrays. Multiple voicings per chord for variety.
// Key of C used as reference; transposition handled at runtime if needed.

export const CHORD_LIBRARY = {
  // ── 2-note intervals (Level 1) ──
  'C5': {
    symbol: 'C‑G',
    root: 'C',
    quality: '5',
    voicings: [
      [48, 55],               // C3 G3
      [60, 67],               // C4 G4
    ],
    scale: 'C major',
    chordTones: ['C','G'],
    tensions: [],
    avoid: [],
  },
  'Dm': {
    symbol: 'D‑F',
    root: 'D',
    quality: 'm',
    voicings: [
      [50, 53],               // D3 F3
      [62, 65],               // D4 F4
    ],
    scale: 'D dorian',
    chordTones: ['D','F'],
    tensions: [],
    avoid: [],
  },
  'Em': {
    symbol: 'E‑G',
    root: 'E',
    quality: 'm',
    voicings: [
      [52, 55],               // E3 G3
      [64, 67],               // E4 G4
    ],
    scale: 'E phrygian',
    chordTones: ['E','G'],
    tensions: [],
    avoid: [],
  },
  'F5': {
    symbol: 'F‑C',
    root: 'F',
    quality: '5',
    voicings: [
      [53, 60],               // F3 C4
      [65, 72],               // F4 C5
    ],
    scale: 'F lydian',
    chordTones: ['F','C'],
    tensions: [],
    avoid: [],
  },
  'G5': {
    symbol: 'G‑D',
    root: 'G',
    quality: '5',
    voicings: [
      [55, 62],               // G3 D4
      [67, 74],               // G4 D5
    ],
    scale: 'G mixolydian',
    chordTones: ['G','D'],
    tensions: [],
    avoid: [],
  },
  'Am': {
    symbol: 'A‑C',
    root: 'A',
    quality: 'm',
    voicings: [
      [57, 60],               // A3 C4
      [69, 72],               // A4 C5
    ],
    scale: 'A aeolian',
    chordTones: ['A','C'],
    tensions: [],
    avoid: [],
  },
  // ── 3-note triads (Level 2) ──
  'C': {
    symbol: 'C',
    root: 'C',
    quality: 'maj',
    voicings: [
      [48, 52, 55],           // C3 E3 G3
      [60, 64, 67],           // C4 E4 G4
    ],
    scale: 'C major',
    chordTones: ['C','E','G'],
    tensions: [],
    avoid: [],
  },
  'Dmin': {
    symbol: 'Dm',
    root: 'D',
    quality: 'min',
    voicings: [
      [50, 53, 57],           // D3 F3 A3
      [62, 65, 69],           // D4 F4 A4
    ],
    scale: 'D dorian',
    chordTones: ['D','F','A'],
    tensions: [],
    avoid: [],
  },
  'Emin': {
    symbol: 'Em',
    root: 'E',
    quality: 'min',
    voicings: [
      [52, 55, 59],           // E3 G3 B3
      [64, 67, 71],           // E4 G4 B4
    ],
    scale: 'E phrygian',
    chordTones: ['E','G','B'],
    tensions: [],
    avoid: [],
  },
  'F': {
    symbol: 'F',
    root: 'F',
    quality: 'maj',
    voicings: [
      [53, 57, 60],           // F3 A3 C4
      [65, 69, 72],           // F4 A4 C5
    ],
    scale: 'F lydian',
    chordTones: ['F','A','C'],
    tensions: [],
    avoid: [],
  },
  'G': {
    symbol: 'G',
    root: 'G',
    quality: 'maj',
    voicings: [
      [55, 59, 62],           // G3 B3 D4
      [67, 71, 74],           // G4 B4 D5
    ],
    scale: 'G mixolydian',
    chordTones: ['G','B','D'],
    tensions: [],
    avoid: [],
  },
  'Amin': {
    symbol: 'Am',
    root: 'A',
    quality: 'min',
    voicings: [
      [57, 60, 64],           // A3 C4 E4
      [69, 72, 76],           // A4 C5 E5
    ],
    scale: 'A aeolian',
    chordTones: ['A','C','E'],
    tensions: [],
    avoid: [],
  },
  // ── 4-note seventh chords (Level 3+) ──
  'Cmaj7': {
    symbol: 'Cmaj7',
    root: 'C',
    quality: 'maj7',
    voicings: [
      [48, 52, 55, 59],       // C3 E3 G3 B3
      [55, 59, 64, 67],       // G3 B3 E4 G4
      [52, 55, 59, 64],       // E3 G3 B3 E4
    ],
    scale: 'C major',
    chordTones: ['C','E','G','B'],
    tensions: ['D','F#','A'],
    avoid: ['F'],
  },
  'Cmaj9': {
    symbol: 'Cmaj9',
    root: 'C',
    quality: 'maj9',
    voicings: [
      [48, 52, 55, 59, 62],   // C3 E3 G3 B3 D4
      [52, 59, 62, 67],       // E3 B3 D4 G4 (rootless)
    ],
    scale: 'C major',
    chordTones: ['C','E','G','B','D'],
    tensions: ['F#','A'],
    avoid: ['F'],
  },
  'Dm7': {
    symbol: 'Dm7',
    root: 'D',
    quality: 'm7',
    voicings: [
      [50, 53, 57, 60],       // D3 F3 A3 C4
      [57, 60, 65, 69],       // A3 C4 F4 A4
      [53, 57, 60, 65],       // F3 A3 C4 F4
    ],
    scale: 'D dorian',
    chordTones: ['D','F','A','C'],
    tensions: ['E','G','B'],
    avoid: [],
  },
  'Dm9': {
    symbol: 'Dm9',
    root: 'D',
    quality: 'm9',
    voicings: [
      [50, 53, 57, 60, 64],   // D3 F3 A3 C4 E4
      [53, 60, 64, 69],       // F3 C4 E4 A4 (rootless)
    ],
    scale: 'D dorian',
    chordTones: ['D','F','A','C','E'],
    tensions: ['G','B'],
    avoid: [],
  },
  'Em7': {
    symbol: 'Em7',
    root: 'E',
    quality: 'm7',
    voicings: [
      [52, 55, 59, 62],       // E3 G3 B3 D4
      [55, 59, 62, 67],       // G3 B3 D4 G4
    ],
    scale: 'E phrygian',
    chordTones: ['E','G','B','D'],
    tensions: ['A','C'],
    avoid: ['F'],
  },
  'G7': {
    symbol: 'G7',
    root: 'G',
    quality: '7',
    voicings: [
      [55, 59, 62, 65],       // G3 B3 D4 F4
      [53, 59, 62, 65],       // F3 B3 D4 F4 (rootless)
      [59, 62, 65, 67],       // B3 D4 F4 G4
    ],
    scale: 'G mixolydian',
    chordTones: ['G','B','D','F'],
    tensions: ['A','C','E'],
    avoid: [],
  },
  'G13': {
    symbol: 'G13',
    root: 'G',
    quality: '13',
    voicings: [
      [55, 59, 64, 65, 69],   // G3 B3 E4 F4 A4
      [53, 59, 64, 69],       // F3 B3 E4 A4 (rootless)
    ],
    scale: 'G mixolydian',
    chordTones: ['G','B','D','F','E','A'],
    tensions: ['C'],
    avoid: [],
  },
  'G7alt': {
    symbol: 'G7alt',
    root: 'G',
    quality: '7alt',
    voicings: [
      [55, 58, 62, 65],       // G3 Bb3 D4 F4 (approx alt)
      [53, 56, 59, 66],       // F3 Ab3 B3 Gb4
    ],
    scale: 'G altered',
    chordTones: ['G','B','F'],
    tensions: ['Ab','Bb','Db','Eb'],
    avoid: ['C','D'],
  },
  'Am7': {
    symbol: 'Am7',
    root: 'A',
    quality: 'm7',
    voicings: [
      [57, 60, 64, 67],       // A3 C4 E4 G4
      [48, 52, 57, 60],       // C3 E3 A3 C4
      [52, 57, 60, 67],       // E3 A3 C4 G4
    ],
    scale: 'A aeolian',
    chordTones: ['A','C','E','G'],
    tensions: ['B','D','F'],
    avoid: [],
  },
  'Am9': {
    symbol: 'Am9',
    root: 'A',
    quality: 'm9',
    voicings: [
      [57, 60, 64, 67, 71],   // A3 C4 E4 G4 B4
      [48, 52, 57, 60, 71],   // C3 E3 A3 C4 B4
    ],
    scale: 'A aeolian',
    chordTones: ['A','C','E','G','B'],
    tensions: ['D','F'],
    avoid: [],
  },
  'Db7': {
    symbol: 'Db7',
    root: 'Db',
    quality: '7',
    voicings: [
      [49, 53, 56, 59],       // Db3 F3 Ab3 B3(Cb)
      [53, 56, 59, 61],       // F3 Ab3 B3 Db4
    ],
    scale: 'Db mixolydian',
    chordTones: ['Db','F','Ab','B'],
    tensions: ['Eb','Gb','Bb'],
    avoid: [],
  },
  'Fmaj7': {
    symbol: 'Fmaj7',
    root: 'F',
    quality: 'maj7',
    voicings: [
      [53, 57, 60, 64],       // F3 A3 C4 E4
      [57, 60, 64, 65],       // A3 C4 E4 F4
      [60, 64, 65, 69],       // C4 E4 F4 A4
    ],
    scale: 'F lydian',
    chordTones: ['F','A','C','E'],
    tensions: ['G','B','D'],
    avoid: [],
  },
  'Bm7b5': {
    symbol: 'Bm7b5',
    root: 'B',
    quality: 'm7b5',
    voicings: [
      [59, 62, 65, 69],       // B3 D4 F4 A4
      [53, 57, 59, 62],       // F3 A3 B3 D4
      [62, 65, 69, 71],       // D4 F4 A4 B4
    ],
    scale: 'B locrian',
    chordTones: ['B','D','F','A'],
    tensions: ['C','E','G'],
    avoid: [],
  },
  'E7': {
    symbol: 'E7',
    root: 'E',
    quality: '7',
    voicings: [
      [52, 56, 59, 62],       // E3 G#3 B3 D4
      [56, 59, 62, 64],       // G#3 B3 D4 E4
      [59, 62, 64, 68],       // B3 D4 E4 G#4
    ],
    scale: 'E mixolydian',
    chordTones: ['E','G#','B','D'],
    tensions: ['F#','A','C#'],
    avoid: [],
  },
  'A7': {
    symbol: 'A7',
    root: 'A',
    quality: '7',
    voicings: [
      [57, 61, 64, 67],       // A3 C#4 E4 G4
      [61, 64, 67, 69],       // C#4 E4 G4 A4
      [52, 57, 61, 64],       // E3 A3 C#4 E4
    ],
    scale: 'A mixolydian',
    chordTones: ['A','C#','E','G'],
    tensions: ['B','D','F#'],
    avoid: [],
  },
  'D7': {
    symbol: 'D7',
    root: 'D',
    quality: '7',
    voicings: [
      [50, 54, 57, 60],       // D3 F#3 A3 C4
      [54, 57, 60, 62],       // F#3 A3 C4 D4
      [57, 60, 62, 66],       // A3 C4 D4 F#4
    ],
    scale: 'D mixolydian',
    chordTones: ['D','F#','A','C'],
    tensions: ['E','G','B'],
    avoid: [],
  },
  // ── Diminished passing chords (scaled voicings) ──
  // C#dim — 2-note subset
  'C#dim': {
    symbol: 'C#dim',
    root: 'C#',
    quality: 'dim',
    voicings: [
      [49, 55],               // C#3 G3
      [61, 67],               // C#4 G4
    ],
    scale: 'C# locrian',
    chordTones: ['C#','G'],
    tensions: [],
    avoid: [],
  },
  // C#dim-tri — 3-note
  'C#dim-tri': {
    symbol: 'C#dim',
    root: 'C#',
    quality: 'dim',
    voicings: [
      [49, 52, 55],           // C#3 E3 G3
      [61, 64, 67],           // C#4 E4 G4
    ],
    scale: 'C# locrian',
    chordTones: ['C#','E','G'],
    tensions: [],
    avoid: [],
  },
  // C#dim7 — full 4-note
  'C#dim7': {
    symbol: 'C#dim7',
    root: 'C#',
    quality: 'dim7',
    voicings: [
      [49, 52, 55, 58],       // C#3 E3 G3 Bb3
      [61, 64, 67, 70],       // C#4 E4 G4 Bb4
    ],
    scale: 'C# locrian',
    chordTones: ['C#','E','G','Bb'],
    tensions: [],
    avoid: [],
  },
  // D#dim — 2-note subset
  'D#dim': {
    symbol: 'D#dim',
    root: 'D#',
    quality: 'dim',
    voicings: [
      [51, 54],               // D#3 F#3
      [63, 66],               // D#4 F#4
    ],
    scale: 'D# locrian',
    chordTones: ['D#','F#'],
    tensions: [],
    avoid: [],
  },
  // D#dim-tri — 3-note
  'D#dim-tri': {
    symbol: 'D#dim',
    root: 'D#',
    quality: 'dim',
    voicings: [
      [51, 54, 57],           // D#3 F#3 A3
      [63, 66, 69],           // D#4 F#4 A4
    ],
    scale: 'D# locrian',
    chordTones: ['D#','F#','A'],
    tensions: [],
    avoid: [],
  },
  // D#dim7 — full 4-note
  'D#dim7': {
    symbol: 'D#dim7',
    root: 'D#',
    quality: 'dim7',
    voicings: [
      [51, 54, 57, 60],       // D#3 F#3 A3 C4
      [63, 66, 69, 72],       // D#4 F#4 A4 C5
    ],
    scale: 'D# locrian',
    chordTones: ['D#','F#','A','C'],
    tensions: [],
    avoid: [],
  },
  // F#dim — 2-note subset
  'F#dim': {
    symbol: 'F#dim',
    root: 'F#',
    quality: 'dim',
    voicings: [
      [54, 60],               // F#3 C4
      [66, 72],               // F#4 C5
    ],
    scale: 'F# locrian',
    chordTones: ['F#','C'],
    tensions: [],
    avoid: [],
  },
  // F#dim-tri — 3-note
  'F#dim-tri': {
    symbol: 'F#dim',
    root: 'F#',
    quality: 'dim',
    voicings: [
      [54, 57, 60],           // F#3 A3 C4
      [66, 69, 72],           // F#4 A4 C5
    ],
    scale: 'F# locrian',
    chordTones: ['F#','A','C'],
    tensions: [],
    avoid: [],
  },
  // F#dim7 — full 4-note
  'F#dim7': {
    symbol: 'F#dim7',
    root: 'F#',
    quality: 'dim7',
    voicings: [
      [54, 57, 60, 63],       // F#3 A3 C4 Eb4
      [66, 69, 72, 75],       // F#4 A4 C5 Eb5
    ],
    scale: 'F# locrian',
    chordTones: ['F#','A','C','Eb'],
    tensions: [],
    avoid: [],
  },
  // G#dim — 2-note subset
  'G#dim': {
    symbol: 'G#dim',
    root: 'G#',
    quality: 'dim',
    voicings: [
      [56, 62],               // G#3 D4
      [68, 74],               // G#4 D5
    ],
    scale: 'G# locrian',
    chordTones: ['G#','D'],
    tensions: [],
    avoid: [],
  },
  // G#dim-tri — 3-note
  'G#dim-tri': {
    symbol: 'G#dim',
    root: 'G#',
    quality: 'dim',
    voicings: [
      [56, 59, 62],           // G#3 B3 D4
      [68, 71, 74],           // G#4 B4 D5
    ],
    scale: 'G# locrian',
    chordTones: ['G#','B','D'],
    tensions: [],
    avoid: [],
  },
  // G#dim7 — full 4-note
  'G#dim7': {
    symbol: 'G#dim7',
    root: 'G#',
    quality: 'dim7',
    voicings: [
      [56, 59, 62, 65],       // G#3 B3 D4 F4
      [68, 71, 74, 77],       // G#4 B4 D5 F5
    ],
    scale: 'G# locrian',
    chordTones: ['G#','B','D','F'],
    tensions: [],
    avoid: [],
  },
  'Bb7': {
    symbol: 'Bb7',
    root: 'Bb',
    quality: '7',
    voicings: [
      [58, 62, 65, 68],       // Bb3 D4 F4 Ab4
      [53, 58, 62, 65],       // F3 Bb3 D4 F4
      [62, 65, 68, 70],       // D4 F4 Ab4 Bb4
    ],
    scale: 'Bb mixolydian',
    chordTones: ['Bb','D','F','Ab'],
    tensions: ['C','Eb','G'],
    avoid: [],
  },
  'Ebmaj7': {
    symbol: 'Ebmaj7',
    root: 'Eb',
    quality: 'maj7',
    voicings: [
      [51, 55, 58, 62],       // Eb3 G3 Bb3 D4
      [55, 58, 62, 63],       // G3 Bb3 D4 Eb4
      [58, 62, 63, 67],       // Bb3 D4 Eb4 G4
    ],
    scale: 'Eb major',
    chordTones: ['Eb','G','Bb','D'],
    tensions: ['F','A','C'],
    avoid: [],
  },
  'Abmaj7': {
    symbol: 'Abmaj7',
    root: 'Ab',
    quality: 'maj7',
    voicings: [
      [56, 60, 63, 67],       // Ab3 C4 Eb4 G4
      [60, 63, 67, 68],       // C4 Eb4 G4 Ab4
      [51, 56, 60, 63],       // Eb3 Ab3 C4 Eb4
    ],
    scale: 'Ab major',
    chordTones: ['Ab','C','Eb','G'],
    tensions: ['Bb','D','F'],
    avoid: [],
  },
  'Fm7': {
    symbol: 'Fm7',
    root: 'F',
    quality: 'm7',
    voicings: [
      [53, 56, 60, 63],       // F3 Ab3 C4 Eb4
      [56, 60, 63, 65],       // Ab3 C4 Eb4 F4
      [60, 63, 65, 68],       // C4 Eb4 F4 Ab4
    ],
    scale: 'F dorian',
    chordTones: ['F','Ab','C','Eb'],
    tensions: ['G','Bb','D'],
    avoid: [],
  },
  'Gm7': {
    symbol: 'Gm7',
    root: 'G',
    quality: 'm7',
    voicings: [
      [55, 58, 62, 65],       // G3 Bb3 D4 F4
      [58, 62, 65, 67],       // Bb3 D4 F4 G4
      [62, 65, 67, 70],       // D4 F4 G4 Bb4
    ],
    scale: 'G dorian',
    chordTones: ['G','Bb','D','F'],
    tensions: ['A','C','Eb'],
    avoid: [],
  },
  'C7': {
    symbol: 'C7',
    root: 'C',
    quality: '7',
    voicings: [
      [48, 52, 55, 58],       // C3 E3 G3 Bb3
      [52, 55, 58, 60],       // E3 G3 Bb3 C4
      [55, 58, 60, 64],       // G3 Bb3 C4 E4
    ],
    scale: 'C mixolydian',
    chordTones: ['C','E','G','Bb'],
    tensions: ['D','F','A'],
    avoid: [],
  },
};

// ── Inversion Generator ──
function generateInversions(voicing) {
  const inversions = [];
  let current = [...voicing];
  for (let i = 0; i < current.length - 1; i++) {
    current = [...current.slice(1), current[0] + 12];
    if (current.every(n => n >= 48 && n <= 79)) {
      inversions.push([...current]);
    }
  }
  return inversions;
}

// Expand triad and 7th voicings with inversions
for (const key of Object.keys(CHORD_LIBRARY)) {
  const entry = CHORD_LIBRARY[key];
  const noteCount = entry.voicings[0]?.length || 0;
  if (noteCount < 3 || noteCount > 4) continue;
  const newVoicings = [...entry.voicings];
  for (const v of entry.voicings) {
    for (const inv of generateInversions(v)) {
      const sig = inv.join(',');
      if (!newVoicings.some(nv => nv.join(',') === sig)) {
        newVoicings.push(inv);
      }
    }
  }
  entry.voicings = newVoicings;
}

// ── Chord Family Ladder ──
// Each family maps to CHORD_LIBRARY entries at progressive stages.
// Stage 0 (single root note) is generated dynamically by resolveFamily().

const NOTE_TO_MIDI = { C:48, D:50, E:52, F:53, G:55, A:57, B:59, Db:49, Eb:51, Ab:56, Bb:58 };

export const CHORD_FAMILIES = {
  // Diatonic (always available)
  C:  { root: 'C', type: 'diatonic', stages: [null, 'C5', 'C', 'Cmaj7', 'Cmaj9'] },
  Dm: { root: 'D', type: 'diatonic', stages: [null, 'Dm', 'Dmin', 'Dm7', 'Dm9'] },
  Em: { root: 'E', type: 'diatonic', stages: [null, 'Em', 'Emin', 'Em7'] },
  F:  { root: 'F', type: 'diatonic', stages: [null, 'F5', 'F', 'Fmaj7'] },
  G:  { root: 'G', type: 'diatonic', stages: [null, 'G5', 'G', 'G7', 'G13'] },
  Am: { root: 'A', type: 'diatonic', stages: [null, 'Am', 'Amin', 'Am7', 'Am9'] },
  // Secondary (skip stages 0-2, appear as 4-note chords directly)
  Bm7b5:  { root: 'B',  type: 'secondary', stages: [null, null, null, 'Bm7b5'] },
  A7:     { root: 'A',  type: 'secondary', stages: [null, null, null, 'A7'] },
  E7:     { root: 'E',  type: 'secondary', stages: [null, null, null, 'E7'] },
  D7:     { root: 'D',  type: 'secondary', stages: [null, null, null, 'D7'] },
  Db7:    { root: 'Db', type: 'secondary', stages: [null, null, null, 'Db7'] },
  Bb7:    { root: 'Bb', type: 'secondary', stages: [null, null, null, 'Bb7'] },
  Ebmaj7: { root: 'Eb', type: 'secondary', stages: [null, null, null, 'Ebmaj7'] },
  Abmaj7: { root: 'Ab', type: 'secondary', stages: [null, null, null, 'Abmaj7'] },
  Fm7:    { root: 'F',  type: 'secondary', stages: [null, null, null, 'Fm7'] },
  Gm7:    { root: 'G',  type: 'secondary', stages: [null, null, null, 'Gm7'] },
  C7:     { root: 'C',  type: 'secondary', stages: [null, null, null, 'C7'] },
  G7alt:  { root: 'G',  type: 'secondary', stages: [null, null, null, 'G7alt'] },
};

/** Resolve a family at a given stage to chord data */
export function resolveFamily(familyId, stage) {
  const family = CHORD_FAMILIES[familyId];
  if (!family) return null;
  // Stage 0: single root note
  if (stage === 0) {
    const midi = NOTE_TO_MIDI[family.root] || 60;
    return {
      symbol: family.root,
      root: family.root,
      chordTones: [family.root],
      voicings: [[midi], [midi + 12]],
      tensions: [], avoid: [],
    };
  }
  // Find the stage entry, fall back to highest available below
  for (let s = stage; s >= 1; s--) {
    const sym = family.stages[s];
    if (sym && CHORD_LIBRARY[sym]) return CHORD_LIBRARY[sym];
  }
  return resolveFamily(familyId, 0); // ultimate fallback
}

/** Get the CHORD_LIBRARY key for a family at a given stage */
export function resolveFamilyKey(familyId, stage) {
  const family = CHORD_FAMILIES[familyId];
  if (!family) return null;
  if (stage === 0) return null;
  for (let s = stage; s >= 1; s--) {
    const key = family.stages[s];
    if (key && CHORD_LIBRARY[key]) return key;
  }
  return null;
}

/** Get max available stage for a family */
export function maxStage(familyId) {
  const family = CHORD_FAMILIES[familyId];
  if (!family) return 0;
  for (let s = family.stages.length - 1; s >= 0; s--) {
    if (family.stages[s] !== null || s === 0) return s;
  }
  return 0;
}

// ── Progression Templates ──
// Reference chord families instead of specific symbols.
export const PROGRESSION_TEMPLATES = [
  // Gate 2: simple 2-3 chord patterns
  { name: 'I-V',             families: ['C', 'G', 'C'],                                    beatsPerChord: 4, minGate: 2 },
  { name: 'I-IV-V',          families: ['C', 'F', 'G', 'C'],                               beatsPerChord: 4, minGate: 2 },
  { name: 'i-iv-v',          families: ['Am', 'Dm', 'Em', 'Am'],                           beatsPerChord: 4, minGate: 2 },
  { name: 'Fifths Walk',     families: ['C', 'F', 'G', 'C'],                               beatsPerChord: 4, minGate: 2 },
  // Gate 3: 4-chord diatonic patterns
  { name: 'I-vi-IV-V',       families: ['C', 'Am', 'F', 'G'],                              beatsPerChord: 4, minGate: 3 },
  { name: 'ii-V-I',          families: ['Dm', 'G', 'C'],                                   beatsPerChord: 4, minGate: 3 },
  { name: 'I-vi-ii-V',       families: ['C', 'Am', 'Dm', 'G'],                             beatsPerChord: 4, minGate: 3 },
  { name: 'Modal Dorian',    families: ['Dm', 'G', 'Dm'],                                  beatsPerChord: 4, minGate: 3 },
  // Gate 4: jazz patterns, longer sequences
  { name: 'iii-vi-ii-V',     families: ['Em', 'Am', 'Dm', 'G'],                            beatsPerChord: 4, minGate: 4 },
  { name: 'vi-ii-V-I',       families: ['Am', 'Dm', 'G', 'C'],                             beatsPerChord: 4, minGate: 4 },
  { name: 'Rhythm Changes',  families: ['C', 'Am', 'Dm', 'G', 'C', 'Am', 'Dm', 'G'],      beatsPerChord: 4, minGate: 4 },
  // Chromatic templates (need chromaticUnlocked + gate 4+)
  { name: 'Autumn Leaves A',  families: ['C', 'F', 'Bm7b5', 'E7'],                         beatsPerChord: 4, minGate: 4, chromatic: true },
  { name: 'Autumn Leaves B',  families: ['Am', 'D7', 'G', 'C'],                             beatsPerChord: 4, minGate: 4, chromatic: true },
  { name: 'Minor ii-V-i',     families: ['Bm7b5', 'E7', 'Am'],                              beatsPerChord: 4, minGate: 4, chromatic: true },
  { name: 'Gospel Turnaround', families: ['C', 'A7', 'Dm', 'G'],                            beatsPerChord: 4, minGate: 4, chromatic: true },
  { name: 'Backdoor ii-V',    families: ['F', 'Bb7', 'C'],                                  beatsPerChord: 4, minGate: 4, chromatic: true },
  // Gate 5: complex chromatic
  { name: 'Bossa Nova',       families: ['C', 'Dm', 'Gm7', 'C7', 'F'],                     beatsPerChord: 4, minGate: 5, chromatic: true },
  { name: 'Modal Interchange', families: ['C', 'Ebmaj7', 'Abmaj7', 'G'],                   beatsPerChord: 4, minGate: 5, chromatic: true },
  { name: 'Tritone Sub',      families: ['Dm', 'Db7', 'C'],                                 beatsPerChord: 4, minGate: 5, chromatic: true },
  { name: 'Coltrane Changes', families: ['C', 'Ebmaj7', 'F', 'Abmaj7'],                    beatsPerChord: 4, minGate: 5, chromatic: true },
  { name: 'Blues Turnaround',  families: ['C', 'A7', 'D7', 'G'],                            beatsPerChord: 4, minGate: 5, chromatic: true },

  // ── Minor-key templates (mode: 'minor') ──
  // Gate 2: simple minor patterns
  { name: 'i-v',              families: ['Am', 'Em', 'Am'],                                  beatsPerChord: 4, minGate: 2, mode: 'minor' },
  { name: 'i-VII-i',          families: ['Am', 'G', 'Am'],                                   beatsPerChord: 4, minGate: 2, mode: 'minor' },
  { name: 'i-iv',             families: ['Am', 'Dm', 'Am'],                                  beatsPerChord: 4, minGate: 2, mode: 'minor' },
  // Gate 3: natural minor diatonic
  { name: 'i-VII-VI',         families: ['Am', 'G', 'F', 'Am'],                              beatsPerChord: 4, minGate: 3, mode: 'minor' },
  { name: 'i-iv-VII',         families: ['Am', 'Dm', 'G', 'Am'],                             beatsPerChord: 4, minGate: 3, mode: 'minor' },
  { name: 'i-VI-III-VII',     families: ['Am', 'F', 'C', 'G'],                               beatsPerChord: 4, minGate: 3, mode: 'minor' },
  { name: 'i-iv-v-i',         families: ['Am', 'Dm', 'Em', 'Am'],                            beatsPerChord: 4, minGate: 3, mode: 'minor' },
  // Gate 4: minor jazz
  { name: 'Minor ii-V-i',     families: ['Bm7b5', 'E7', 'Am'],                               beatsPerChord: 4, minGate: 4, mode: 'minor', chromatic: true },
  { name: 'Minor Turnaround', families: ['Am', 'Dm', 'E7', 'Am'],                            beatsPerChord: 4, minGate: 4, mode: 'minor', chromatic: true },
  { name: 'Andalusian',       families: ['Am', 'G', 'F', 'E7'],                              beatsPerChord: 4, minGate: 4, mode: 'minor', chromatic: true },
  { name: 'Minor Blues',      families: ['Am', 'Dm', 'Am', 'E7'],                            beatsPerChord: 4, minGate: 4, mode: 'minor', chromatic: true },
  // Gate 5: advanced minor
  { name: 'Minor Coltrane',   families: ['Am', 'Fm7', 'Dm', 'Abmaj7'],                      beatsPerChord: 4, minGate: 5, mode: 'minor', chromatic: true },
  { name: 'Dark Bossa',       families: ['Am', 'Bm7b5', 'E7', 'Am', 'Dm'],                  beatsPerChord: 4, minGate: 5, mode: 'minor', chromatic: true },
];

// ── Passing Chord Rules ──
// Maps (fromFamily, toFamily) → passing chord key with minimum gate tier.
// Wildcard '*' for fromFamily means any source family.
// The passingKeys map to scaled voicings: gate 2 → 2-note, gate 3 → 3-note, gate 4+ → full.
export const PASSING_CHORD_RULES = [
  // Tier 1 (gate 2+): Diatonic bridges
  { from: 'F',  to: 'Am', passing: 'Emin',     tier: 1 },
  { from: 'Am', to: 'F',  passing: 'Emin',     tier: 1 },
  { from: 'C',  to: 'Em', passing: 'Dmin',     tier: 1 },
  // Tier 2 (gate 3+): Secondary dominants
  { from: '*',  to: 'Dm', passing: 'A7',       tier: 2 },
  { from: '*',  to: 'G',  passing: 'D7',       tier: 2 },
  { from: '*',  to: 'F',  passing: 'C7',       tier: 2 },
  { from: '*',  to: 'Am', passing: 'E7',       tier: 2 },
  // Tier 3 (gate 4+): Diminished chromatic passing
  { from: 'C',  to: 'Dm', passing: 'C#dim7',   tier: 3, dimScaled: ['C#dim', 'C#dim-tri', 'C#dim7'] },
  { from: 'Dm', to: 'Em', passing: 'D#dim7',   tier: 3, dimScaled: ['D#dim', 'D#dim-tri', 'D#dim7'] },
  { from: 'F',  to: 'G',  passing: 'F#dim7',   tier: 3, dimScaled: ['F#dim', 'F#dim-tri', 'F#dim7'] },
  { from: 'G',  to: 'Am', passing: 'G#dim7',   tier: 3, dimScaled: ['G#dim', 'G#dim-tri', 'G#dim7'] },
  // Tier 4 (gate 4+): Tritone substitution
  { from: '*',  to: 'C',  passing: 'Db7',      tier: 4 },
];

/** Resolve a passing chord key to the right voicing size for the current gate */
export function resolvePassingChord(rule, gate) {
  if (rule.dimScaled) {
    // gate 2 → index 0 (2-note), gate 3 → index 1 (3-note), gate 4+ → index 2 (4-note)
    const idx = Math.min(gate - 2, rule.dimScaled.length - 1);
    const key = rule.dimScaled[Math.max(0, idx)];
    return CHORD_LIBRARY[key] ? { key, data: CHORD_LIBRARY[key] } : null;
  }
  const key = rule.passing;
  return CHORD_LIBRARY[key] ? { key, data: CHORD_LIBRARY[key] } : null;
}

// ── Transposition ──
export const ALL_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const ENHARMONIC = { 'Db':'C#','Eb':'D#','Fb':'E','Gb':'F#','Ab':'G#','Bb':'A#','Cb':'B' };

export function transposeNote(note, semitones) {
  const n = ENHARMONIC[note] || note;
  const idx = ALL_NOTES.indexOf(n);
  if (idx < 0) return note;
  return ALL_NOTES[(idx + semitones + 120) % 12];
}

/** Deep-clone chordData with all voicings and chordTones transposed by semitones */
export function transposeChordData(data, semitones) {
  if (!data || semitones === 0) return data;
  return {
    ...data,
    symbol: data.symbol, // keep original symbol for display, add key indicator elsewhere
    root: transposeNote(data.root, semitones),
    voicings: data.voicings.map(v => v.map(m => m + semitones)),
    chordTones: (data.chordTones || []).map(n => transposeNote(n, semitones)),
    tensions: (data.tensions || []).map(n => transposeNote(n, semitones)),
    avoid: (data.avoid || []).map(n => transposeNote(n, semitones)),
  };
}

// Key names for display
const KEY_NAMES = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
export function keyName(semitones) {
  return KEY_NAMES[((semitones % 12) + 12) % 12];
}

// Modulation targets: interval in semitones, optional mode change
// modeFlip: true means switch major↔minor
export const MODULATION_TARGETS = [
  // Major-to-major
  { interval: 5,  name: 'up 4th' },        // C → F
  { interval: 7,  name: 'up 5th' },        // C → G
  { interval: 2,  name: 'up 2nd' },        // C → D
  { interval: 10, name: 'down 2nd' },      // C → Bb
  // To relative minor (down minor 3rd from major root)
  { interval: 9,  name: 'rel. minor', modeFlip: true },  // C maj → A min
  // To parallel minor (same root, different mode)
  { interval: 0,  name: 'par. minor', modeFlip: true },  // C maj → C min
  // Minor-to-major (relative major = up minor 3rd)
  { interval: 3,  name: 'rel. major', modeFlip: true },  // A min → C maj
];

/** Get chord data from library */
export function getChord(symbol) {
  return CHORD_LIBRARY[symbol] || null;
}

