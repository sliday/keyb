import { describe, it, expect } from 'vitest';
import {
  CHORD_LIBRARY, CHORD_FAMILIES, PROGRESSION_TEMPLATES, PASSING_CHORD_RULES,
  MODULATION_TARGETS,
  getChord, resolveFamily, resolveFamilyKey, maxStage,
  transposeNote, transposeChordData, resolvePassingChord, keyName,
} from '../js/chord-data.js';

// ── getChord ──
describe('getChord', () => {
  it('returns chord data for valid symbol', () => {
    const c = getChord('Cmaj7');
    expect(c).not.toBeNull();
    expect(c.root).toBe('C');
    expect(c.quality).toBe('maj7');
  });

  it('returns null for invalid symbol', () => {
    expect(getChord('Xaug11')).toBeNull();
  });
});

// ── resolveFamily ──
describe('resolveFamily', () => {
  it('stage 0 returns single root note', () => {
    const data = resolveFamily('C', 0);
    expect(data.symbol).toBe('C');
    expect(data.voicings[0]).toHaveLength(1);
  });

  it('stage 1 returns interval (2-note)', () => {
    const data = resolveFamily('C', 1);
    expect(data.voicings[0]).toHaveLength(2);
  });

  it('stage 2 returns triad (3-note) for C', () => {
    const data = resolveFamily('C', 2);
    expect(data.chordTones).toEqual(['C', 'E', 'G']);
  });

  it('stage 3 returns 7th chord for C', () => {
    const data = resolveFamily('C', 3);
    expect(data.quality).toBe('maj7');
  });

  it('stage 4 returns extension for C', () => {
    const data = resolveFamily('C', 4);
    expect(data.quality).toBe('maj9');
  });

  it('falls back to highest available when stage exceeds max', () => {
    // Em only goes to stage 3 (Em7)
    const data = resolveFamily('Em', 4);
    expect(data.quality).toBe('m7');
  });

  it('returns null for unknown family', () => {
    expect(resolveFamily('Xm', 2)).toBeNull();
  });

  it('resolves each diatonic family at stages 0-4 without error', () => {
    const families = ['C', 'Dm', 'Em', 'F', 'G', 'Am'];
    for (const fam of families) {
      for (let s = 0; s <= 4; s++) {
        const data = resolveFamily(fam, s);
        expect(data).not.toBeNull();
        expect(data.voicings.length).toBeGreaterThan(0);
      }
    }
  });
});

// ── resolveFamilyKey ──
describe('resolveFamilyKey', () => {
  it('returns correct library key for C at stage 3', () => {
    expect(resolveFamilyKey('C', 3)).toBe('Cmaj7');
  });

  it('returns null for stage 0', () => {
    expect(resolveFamilyKey('C', 0)).toBeNull();
  });

  it('returns null for unknown family', () => {
    expect(resolveFamilyKey('Xm', 2)).toBeNull();
  });
});

// ── maxStage ──
describe('maxStage', () => {
  it('C has max stage 4', () => {
    expect(maxStage('C')).toBe(4);
  });

  it('Em has max stage 3', () => {
    expect(maxStage('Em')).toBe(3);
  });

  it('returns 0 for unknown family', () => {
    expect(maxStage('Xm')).toBe(0);
  });
});

// ── Inversion invariants ──
describe('inversions', () => {
  it('all 3-4 note chords have multiple voicings (inversions exist)', () => {
    for (const [key, entry] of Object.entries(CHORD_LIBRARY)) {
      const noteCount = entry.voicings[0]?.length || 0;
      if (noteCount >= 3 && noteCount <= 4) {
        expect(entry.voicings.length, `${key} should have multiple voicings`).toBeGreaterThan(2);
      }
    }
  });

  it('all inversion notes within 48-79 MIDI range', () => {
    for (const [key, entry] of Object.entries(CHORD_LIBRARY)) {
      for (const voicing of entry.voicings) {
        for (const note of voicing) {
          expect(note, `${key} voicing note ${note} out of range`).toBeGreaterThanOrEqual(48);
          expect(note, `${key} voicing note ${note} out of range`).toBeLessThanOrEqual(79);
        }
      }
    }
  });

  it('no duplicate voicings per chord', () => {
    for (const [key, entry] of Object.entries(CHORD_LIBRARY)) {
      const sigs = entry.voicings.map(v => v.join(','));
      const unique = new Set(sigs);
      expect(unique.size, `${key} has duplicate voicings`).toBe(sigs.length);
    }
  });

  it('2-note chords have NO inversions (only original voicings)', () => {
    for (const [key, entry] of Object.entries(CHORD_LIBRARY)) {
      const noteCount = entry.voicings[0]?.length || 0;
      if (noteCount === 2) {
        expect(entry.voicings.length, `${key} 2-note chord should have exactly 2 voicings`).toBe(2);
      }
    }
  });
});

// ── transposeNote ──
describe('transposeNote', () => {
  it('transposes C up 2 semitones to D', () => {
    expect(transposeNote('C', 2)).toBe('D');
  });

  it('wraps around from B up 1 to C', () => {
    expect(transposeNote('B', 1)).toBe('C');
  });

  it('handles enharmonic Db → C# before transposing', () => {
    expect(transposeNote('Db', 0)).toBe('C#');
  });

  it('handles negative transposition', () => {
    expect(transposeNote('C', -1)).toBe('B');
  });
});

// ── transposeChordData ──
describe('transposeChordData', () => {
  it('preserves intervals when transposing', () => {
    const original = getChord('C');
    const transposed = transposeChordData(original, 2);
    // Intervals between notes should be the same
    const origIntervals = original.voicings[0].slice(1).map((n, i) => n - original.voicings[0][i]);
    const transIntervals = transposed.voicings[0].slice(1).map((n, i) => n - transposed.voicings[0][i]);
    expect(transIntervals).toEqual(origIntervals);
  });

  it('shifts all MIDI notes by semitones', () => {
    const original = getChord('C');
    const transposed = transposeChordData(original, 5);
    expect(transposed.voicings[0][0]).toBe(original.voicings[0][0] + 5);
  });

  it('transposes chordTones string array', () => {
    const original = getChord('C');
    const transposed = transposeChordData(original, 7);
    expect(transposed.root).toBe('G');
    expect(transposed.chordTones).toContain('G');
  });

  it('returns data unchanged when semitones is 0', () => {
    const original = getChord('Cmaj7');
    const result = transposeChordData(original, 0);
    expect(result).toBe(original);
  });
});

// ── PROGRESSION_TEMPLATES ──
describe('PROGRESSION_TEMPLATES', () => {
  it('filters correctly by gate', () => {
    const gate2 = PROGRESSION_TEMPLATES.filter(t => (t.minGate || 2) <= 2);
    const gate5 = PROGRESSION_TEMPLATES.filter(t => (t.minGate || 2) <= 5);
    expect(gate2.length).toBeGreaterThan(0);
    expect(gate5.length).toBeGreaterThan(gate2.length);
  });

  it('all families reference valid CHORD_FAMILIES', () => {
    for (const template of PROGRESSION_TEMPLATES) {
      for (const fam of template.families) {
        expect(CHORD_FAMILIES[fam], `Template "${template.name}" references unknown family "${fam}"`).toBeDefined();
      }
    }
  });
});

// ── PASSING_CHORD_RULES ──
describe('PASSING_CHORD_RULES', () => {
  it('all passing keys reference valid CHORD_LIBRARY entries', () => {
    for (const rule of PASSING_CHORD_RULES) {
      expect(CHORD_LIBRARY[rule.passing], `Rule passing "${rule.passing}" not in library`).toBeDefined();
      if (rule.dimScaled) {
        for (const key of rule.dimScaled) {
          expect(CHORD_LIBRARY[key], `dimScaled key "${key}" not in library`).toBeDefined();
        }
      }
    }
  });
});

// ── resolvePassingChord ──
describe('resolvePassingChord', () => {
  it('dimScaled: gate 2 returns 2-note variant', () => {
    const rule = PASSING_CHORD_RULES.find(r => r.dimScaled);
    const result = resolvePassingChord(rule, 2);
    expect(result).not.toBeNull();
    expect(result.data.voicings[0]).toHaveLength(2);
  });

  it('dimScaled: gate 3 returns 3-note variant', () => {
    const rule = PASSING_CHORD_RULES.find(r => r.dimScaled);
    const result = resolvePassingChord(rule, 3);
    expect(result.data.voicings[0]).toHaveLength(3);
  });

  it('dimScaled: gate 4 returns 4-note variant', () => {
    const rule = PASSING_CHORD_RULES.find(r => r.dimScaled);
    const result = resolvePassingChord(rule, 4);
    expect(result.data.voicings[0]).toHaveLength(4);
  });

  it('non-dimScaled rule returns the passing chord directly', () => {
    const rule = PASSING_CHORD_RULES.find(r => !r.dimScaled);
    const result = resolvePassingChord(rule, 3);
    expect(result).not.toBeNull();
    expect(result.key).toBe(rule.passing);
  });
});

// ── keyName ──
describe('keyName', () => {
  it('returns C for 0', () => {
    expect(keyName(0)).toBe('C');
  });

  it('returns all 12 semitone names', () => {
    const expected = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    for (let i = 0; i < 12; i++) {
      expect(keyName(i)).toBe(expected[i]);
    }
  });

  it('handles negative semitones via modular arithmetic', () => {
    expect(keyName(-1)).toBe('B');
    expect(keyName(-5)).toBe('G');
  });
});

// ── Phase 4a: MODULATION_TARGETS validation ──
describe('MODULATION_TARGETS', () => {
  it('all intervals in 0-11 range', () => {
    for (const t of MODULATION_TARGETS) {
      expect(t.interval).toBeGreaterThanOrEqual(0);
      expect(t.interval).toBeLessThanOrEqual(11);
    }
  });

  it('rel. minor interval=9, rel. major interval=3, par. minor interval=0', () => {
    const relMinor = MODULATION_TARGETS.find(t => t.name === 'rel. minor');
    const relMajor = MODULATION_TARGETS.find(t => t.name === 'rel. major');
    const parMinor = MODULATION_TARGETS.find(t => t.name === 'par. minor');
    expect(relMinor.interval).toBe(9);
    expect(relMajor.interval).toBe(3);
    expect(parMinor.interval).toBe(0);
  });

  it('modeFlip present on mode-changing targets', () => {
    const relMinor = MODULATION_TARGETS.find(t => t.name === 'rel. minor');
    const relMajor = MODULATION_TARGETS.find(t => t.name === 'rel. major');
    const parMinor = MODULATION_TARGETS.find(t => t.name === 'par. minor');
    expect(relMinor.modeFlip).toBe(true);
    expect(relMajor.modeFlip).toBe(true);
    expect(parMinor.modeFlip).toBe(true);
    // Non-flip targets should not have modeFlip
    const up4th = MODULATION_TARGETS.find(t => t.name === 'up 4th');
    expect(up4th.modeFlip).toBeUndefined();
  });
});

// ── Phase 4b: chordTones vs voicings regression guard ──
describe('chordTones vs voicings consistency', () => {
  const ENHARMONIC = { 'Db':'C#','Eb':'D#','Fb':'E','Gb':'F#','Ab':'G#','Bb':'A#','Cb':'B' };
  const ALL_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

  function midiToPC(midi) {
    return ALL_NOTES[midi % 12];
  }

  function normalizePC(note) {
    return ENHARMONIC[note] || note;
  }

  it('every chordTone pitch class appears in at least one voicing (excluding rootless voicings)', () => {
    // Some entries use rootless voicings that intentionally omit tones
    const KNOWN_EXCEPTIONS = new Set(['G13', 'G7alt']);
    for (const [key, entry] of Object.entries(CHORD_LIBRARY)) {
      if (KNOWN_EXCEPTIONS.has(key)) continue;
      const allVoicingPCs = new Set();
      for (const v of entry.voicings) {
        for (const m of v) allVoicingPCs.add(midiToPC(m));
      }
      for (const tone of entry.chordTones) {
        const pc = normalizePC(tone);
        expect(
          allVoicingPCs.has(pc),
          `${key}: chordTone ${tone} (${pc}) not in any voicing`
        ).toBe(true);
      }
    }
  });
});
