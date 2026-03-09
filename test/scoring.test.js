import { describe, it, expect } from 'vitest';
import { evaluateChord, TIMING } from '../js/scoring.js';

// ── TIMING thresholds ──
describe('TIMING', () => {
  it('thresholds are ordered correctly: PERFECT < GOOD < OK < MISS', () => {
    expect(TIMING.PERFECT.threshold).toBeLessThan(TIMING.GOOD.threshold);
    expect(TIMING.GOOD.threshold).toBeLessThan(TIMING.OK.threshold);
    expect(TIMING.OK.threshold).toBeLessThan(TIMING.MISS.threshold);
  });

  it('points decrease: PERFECT > GOOD > OK > MISS', () => {
    expect(TIMING.PERFECT.points).toBeGreaterThan(TIMING.GOOD.points);
    expect(TIMING.GOOD.points).toBeGreaterThan(TIMING.OK.points);
    expect(TIMING.OK.points).toBeGreaterThan(TIMING.MISS.points);
  });
});

// ── Chord matching ──
describe('chord matching', () => {
  it('matches root-position C triad', () => {
    const result = evaluateChord(['C', 'E', 'G'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('matches C first inversion (E, G, C) — inversions accepted', () => {
    const result = evaluateChord(['E', 'G', 'C'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('matches C second inversion (G, C, E)', () => {
    const result = evaluateChord(['G', 'C', 'E'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('matches with just root note', () => {
    const result = evaluateChord(['C'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('matches root + one non-root tone', () => {
    const result = evaluateChord(['C', 'G'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('matches two non-root tones without root', () => {
    const result = evaluateChord(['E', 'G'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('rejects empty pitch classes', () => {
    const result = evaluateChord([], 'C', 0.1, [], []);
    expect(result.match).toBe(false);
  });

  it('rejects completely wrong notes', () => {
    const result = evaluateChord(['F#', 'A#'], 'C', 0.1, [], []);
    expect(result.match).toBe(false);
  });

  it('handles enharmonics (Db matches C#)', () => {
    // E7 has chordTones ['E','G#','B','D'] — G# = Ab enharmonic
    const result = evaluateChord(['E', 'Ab', 'B', 'D'], 'E7', 0.1, [], []);
    expect(result.match).toBe(true);
  });
});

// ── Timing windows ──
describe('timing windows', () => {
  it('Perfect at time delta 0', () => {
    const result = evaluateChord(['C', 'E', 'G'], 'C', 0, [], []);
    expect(result.timing.label).toBe('Perfect');
  });

  it('Good at time delta 0.6', () => {
    const result = evaluateChord(['C', 'E', 'G'], 'C', 0.6, [], []);
    expect(result.timing.label).toBe('Good');
  });

  it('OK at time delta 1.0', () => {
    const result = evaluateChord(['C', 'E', 'G'], 'C', 1.0, [], []);
    expect(result.timing.label).toBe('OK');
  });

  it('Miss at time delta 2.0', () => {
    const result = evaluateChord(['C', 'E', 'G'], 'C', 2.0, [], []);
    expect(result.timing.label).toBe('Miss');
  });
});

// ── Voice-leading bonus ──
describe('voice-leading bonus', () => {
  it('awards bonus when avg movement <= 2 semitones', () => {
    const prev = [60, 64, 67]; // C4 E4 G4
    const curr = [60, 62, 65]; // C4 D4 F4 (small movement)
    const result = evaluateChord(['C', 'D', 'F'], 'Dmin', 0.1, prev, curr);
    expect(result.voiceLeadingBonus).toBe(true);
  });

  it('no bonus when avg movement > 2 semitones', () => {
    const prev = [48, 52, 55]; // C3 E3 G3
    const curr = [60, 64, 67]; // C4 E4 G4 (12 semitone jump)
    const result = evaluateChord(['C', 'E', 'G'], 'C', 0.1, prev, curr);
    expect(result.voiceLeadingBonus).toBe(false);
  });
});

// ── Common tone bonus ──
describe('common tone bonus', () => {
  it('awards common tone points when notes are sustained', () => {
    const prev = [60, 64, 67]; // C4 E4 G4
    const curr = [60, 64, 69]; // C4 E4 A4 — C and E are common tones
    const result = evaluateChord(['C', 'E', 'A'], 'Amin', 0.1, prev, curr);
    expect(result.commonTones).toBe(2);
    expect(result.points).toBeGreaterThan(TIMING.PERFECT.points);
  });
});

// ── Stage multiplier ──
describe('stage multiplier', () => {
  it('stage 0 gives 1x multiplier', () => {
    const r0 = evaluateChord(['C', 'E', 'G'], 'C', 0, [], [], 0);
    expect(r0.points).toBe(TIMING.PERFECT.points);
  });

  it('stage 4 gives 1.75x multiplier', () => {
    const r4 = evaluateChord(['C', 'E', 'G'], 'C', 0, [], [], 4);
    expect(r4.points).toBe(Math.round(TIMING.PERFECT.points * 1.75));
  });

  it('stage 2 gives 1.375x multiplier', () => {
    const r2 = evaluateChord(['C', 'E', 'G'], 'C', 0, [], [], 2);
    expect(r2.points).toBe(Math.round(TIMING.PERFECT.points * 1.375));
  });
});

// ── Phase 3: Edge cases ──
describe('scoring edge cases', () => {
  it('extra notes beyond chord tones still matches', () => {
    const result = evaluateChord(['C', 'E', 'G', 'B', 'D'], 'C', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('chordData parameter override bypasses library lookup', () => {
    const customChord = {
      symbol: 'Custom',
      root: 'X',
      chordTones: ['X', 'Y', 'Z'],
      voicings: [[60, 64, 67]],
    };
    const result = evaluateChord(['X', 'Y'], 'nonexistent', 0.1, [], [], 0, customChord);
    expect(result.match).toBe(true);
  });

  it('negative timeDelta uses Math.abs, same timing as positive', () => {
    const pos = evaluateChord(['C', 'E', 'G'], 'C', 0.6, [], []);
    const neg = evaluateChord(['C', 'E', 'G'], 'C', -0.6, [], []);
    expect(neg.timing.label).toBe(pos.timing.label);
  });

  it('single non-root note does NOT match', () => {
    const result = evaluateChord(['E'], 'C', 0.1, [], []);
    expect(result.match).toBe(false);
  });

  it('2/4 tones does NOT match 7th chord (stricter threshold for 4+ note chords)', () => {
    // Dm7 has chordTones ['D','F','A','C'] — requires 3 matched for 4-note chords
    const result = evaluateChord(['D', 'F'], 'Dm7', 0.1, [], []);
    expect(result.match).toBe(false);
  });

  it('3/4 tones DOES match 7th chord', () => {
    const result = evaluateChord(['D', 'F', 'A'], 'Dm7', 0.1, [], []);
    expect(result.match).toBe(true);
  });

  it('root alone still matches 7th chord', () => {
    const result = evaluateChord(['D'], 'Dm7', 0.1, [], []);
    expect(result.match).toBe(true);
  });
});
