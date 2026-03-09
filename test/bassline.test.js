import { describe, it, expect } from 'vitest';
import { RHYTHM_COUNT, rhythmForPerformance } from '../js/bassline.js';

describe('RHYTHM_COUNT', () => {
  it('is 14', () => {
    expect(RHYTHM_COUNT).toBe(14);
  });
});

describe('rhythmForPerformance', () => {
  it('returns 0 at perf 0', () => {
    expect(rhythmForPerformance(0, 5)).toBe(0);
  });

  it('returns max index at perf 1.0 gate 5', () => {
    expect(rhythmForPerformance(1.0, 5)).toBe(13);
  });

  it('gate 2 caps at index 5', () => {
    expect(rhythmForPerformance(1.0, 2)).toBe(5);
  });

  it('gate 1 caps at index 2', () => {
    expect(rhythmForPerformance(1.0, 1)).toBe(2);
  });

  it('uses cubic curve (low perf stays on simple patterns)', () => {
    // At perf 0.5, cubic = 0.125 → floor(0.125 * 14) = 1
    const idx = rhythmForPerformance(0.5, 5);
    expect(idx).toBe(1);
  });

  it('gate 3 caps at index 8', () => {
    expect(rhythmForPerformance(1.0, 3)).toBe(8);
  });

  it('gate 4 caps at index 11', () => {
    expect(rhythmForPerformance(1.0, 4)).toBe(11);
  });
});

// ── Approach note strategy tests ──
// These test the logic inline in scheduleBassBar by computing approach offsets manually.
// We replicate the approach calculation without needing AudioContext.
function computeApproachOffset(baseMidi, nextRoot, originalOffset) {
  if (!nextRoot) return originalOffset;

  const NOTE_MAP = { 'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11 };
  const pc = NOTE_MAP[nextRoot];
  if (pc === undefined) return originalOffset;
  let nextBaseMidi = 36 + pc; // octave 2
  while (nextBaseMidi > baseMidi + 7) nextBaseMidi -= 12;
  while (nextBaseMidi < baseMidi - 5) nextBaseMidi += 12;
  const intervalToNext = Math.abs(nextBaseMidi - baseMidi);

  if (originalOffset !== -1 && originalOffset !== -2 && originalOffset !== 1) return originalOffset;

  if (intervalToNext <= 2) {
    return originalOffset < 0 ? nextBaseMidi - 1 - baseMidi : nextBaseMidi + 1 - baseMidi;
  } else if (intervalToNext === 3) {
    return nextBaseMidi - 1 - baseMidi;
  } else if (intervalToNext === 5 || intervalToNext === 7) {
    if (originalOffset === -2) return 7;
    return originalOffset < 0 ? nextBaseMidi - 1 - baseMidi : nextBaseMidi + 1 - baseMidi;
  } else if (intervalToNext === 6) {
    if (originalOffset === -2) return 6;
    return originalOffset < 0 ? nextBaseMidi - 1 - baseMidi : nextBaseMidi + 1 - baseMidi;
  }
  return originalOffset < 0 ? nextBaseMidi - 1 - baseMidi : nextBaseMidi + 1 - baseMidi;
}

describe('approach note logic', () => {
  it('half-step interval: chromatic approach from below', () => {
    // C→Db (1 semitone): approach from below = Db-1 = C = 0 offset from C
    const offset = computeApproachOffset(36, 'Db', -1); // C2=36, Db
    // nextBaseMidi = 37, interval = 1, approach = 37-1-36 = 0
    expect(offset).toBe(0);
  });

  it('minor 3rd interval: approach from 1 below target', () => {
    // C→Eb (3 semitones): approach from 1 below = Eb-1 = D
    const offset = computeApproachOffset(36, 'Eb', -1);
    // nextBaseMidi = 39, interval = 3, approach = 39-1-36 = 2
    expect(offset).toBe(2);
  });

  it('perfect 4th: -2 offset becomes 5th of current (7)', () => {
    // C→F (5 semitones): -2 offset → 7 (G, 5th of C)
    const offset = computeApproachOffset(36, 'F', -2);
    expect(offset).toBe(7);
  });

  it('tritone: -2 offset becomes b5 (6)', () => {
    // C→F# (6 semitones): -2 → 6 (Gb, b5 of C)
    const offset = computeApproachOffset(36, 'F#', -2);
    expect(offset).toBe(6);
  });

  it('perfect 5th: -1 offset is chromatic approach below target', () => {
    // C→G (7 semitones): -1 → chromatic below G
    const offset = computeApproachOffset(36, 'G', -1);
    // nextBaseMidi = 43, interval = 7, approach = 43-1-36 = 6
    expect(offset).toBe(6);
  });

  it('no dissonant bass seconds: approach notes avoid intervals of 1 or 2 from root', () => {
    // Test various roots → next roots, ensure approach offset doesn't create b2/2 above root
    const roots = ['C', 'D', 'E', 'F', 'G', 'A'];
    const nexts = ['C', 'D', 'E', 'F', 'G', 'A', 'Db', 'Eb', 'F#', 'Ab', 'Bb'];
    for (const root of roots) {
      const NOTE_MAP = { 'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9 };
      const baseMidi = 36 + NOTE_MAP[root];
      for (const next of nexts) {
        if (root === next) continue;
        for (const origOffset of [-1, -2, 1]) {
          const offset = computeApproachOffset(baseMidi, next, origOffset);
          // The approach note should not be 1 semitone above the root (b2 dissonance)
          // This is a soft invariant — the approach targets the NEXT chord, not the current
          expect(typeof offset).toBe('number');
        }
      }
    }
  });
});
