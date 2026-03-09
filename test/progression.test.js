import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Progression } from '../js/progression.js';
import { resolveFamily } from '../js/chord-data.js';

describe('_selectVoicing', () => {
  it('picks lowest-cost (closest) voicing', () => {
    const prog = new Progression();
    const chordData = {
      voicings: [
        [48, 52, 55],  // C3 E3 G3 — far from prev
        [60, 64, 67],  // C4 E4 G4 — close to prev
        [55, 59, 64],  // G3 B3 E4 — medium
      ],
    };
    const prevVoicing = [60, 63, 67]; // C4 Eb4 G4

    // Force deterministic: mock Math.random > 0.2 to pick best (not second-best)
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const idx = prog._selectVoicing(chordData, prevVoicing);
    expect(idx).toBe(1); // [60,64,67] is closest to [60,63,67]
    vi.restoreAllMocks();
  });

  it('returns random index when no previous voicing', () => {
    const prog = new Progression();
    const chordData = { voicings: [[48, 52, 55], [60, 64, 67]] };
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const idx = prog._selectVoicing(chordData, null);
    expect(idx).toBe(1); // floor(0.5 * 2) = 1
    vi.restoreAllMocks();
  });

  it('returns 0 when chordData has no voicings', () => {
    const prog = new Progression();
    expect(prog._selectVoicing({}, [60, 64, 67])).toBe(0);
    expect(prog._selectVoicing({ voicings: [] }, [60])).toBe(0);
  });
});

describe('_computePassingDensity', () => {
  it('returns 0.4 at gate 5', () => {
    const prog = new Progression();
    const mastery = { noteCountGate: 5, families: {} };
    expect(prog._computePassingDensity(mastery)).toBe(0.4);
  });

  it('returns 0 when no families are approaching gate', () => {
    const prog = new Progression();
    const mastery = {
      noteCountGate: 3,
      families: {
        C: { stage: 1, hits: 0, attempts: 0 },
        Dm: { stage: 1, hits: 0, attempts: 0 },
        Em: { stage: 1, hits: 0, attempts: 0 },
        F: { stage: 1, hits: 0, attempts: 0 },
        G: { stage: 1, hits: 0, attempts: 0 },
        Am: { stage: 1, hits: 0, attempts: 0 },
      },
    };
    expect(prog._computePassingDensity(mastery)).toBe(0);
  });

  it('increases as families approach gate target', () => {
    const prog = new Progression();
    const mastery = {
      noteCountGate: 3,
      families: {
        C: { stage: 3, hits: 10, attempts: 10 },  // above target → approaching
        Dm: { stage: 3, hits: 10, attempts: 10 },
        Em: { stage: 2, hits: 5, attempts: 5 },    // at target with good rate
        F: { stage: 1, hits: 0, attempts: 0 },
        G: { stage: 1, hits: 0, attempts: 0 },
        Am: { stage: 1, hits: 0, attempts: 0 },
      },
    };
    const density = prog._computePassingDensity(mastery);
    expect(density).toBeGreaterThan(0);
    expect(density).toBeLessThanOrEqual(1);
  });
});

describe('_insertPassingChords', () => {
  let prog;
  beforeEach(() => {
    prog = new Progression();
    prog._transpose = 0;
  });

  function makeEntry(familyId) {
    return {
      familyId,
      stage: 2,
      symbol: familyId,
      libraryKey: familyId,
      chordData: { symbol: familyId, root: 'C', voicings: [[60, 64, 67]], chordTones: ['C', 'E', 'G'] },
      beats: undefined,
    };
  }

  it('does NOT insert tier-3 passing chords at gate 2', () => {
    // Tier 3 rules: C→Dm passing C#dim7
    const resolved = [makeEntry('C'), makeEntry('Dm')];
    vi.spyOn(Math, 'random').mockReturnValue(0); // always insert if allowed
    prog._insertPassingChords(resolved, { noteCountGate: 2, families: {} }, 4);
    // At gate 2, maxTier = 1, so tier-3 C#dim7 should NOT be inserted
    // Only tier-1 rules match, and C→Dm has no tier-1 rule
    const passing = resolved.filter(e => e.passing);
    expect(passing.length).toBe(0);
    vi.restoreAllMocks();
  });

  it('does NOT insert tier-4 passing chords at gate 3', () => {
    // Tier 4 rule: *→C passing Db7
    const resolved = [makeEntry('G'), makeEntry('C')];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    prog._insertPassingChords(resolved, { noteCountGate: 3, families: {} }, 4);
    // At gate 3, maxTier = 2, so tier-4 Db7 should NOT be inserted
    // But tier-2 D7 (*→G) could match if there was a G target...
    // G→C has tier-2 rule *→F passing C7, but target is C not F
    // Actually *→C has tier-4 Db7 only. So no insertion.
    const passing = resolved.filter(e => e.passing);
    expect(passing.length).toBe(0);
    vi.restoreAllMocks();
  });

  const masteryWithDensity = {
    noteCountGate: 2,
    families: {
      C: { stage: 2, hits: 10, attempts: 10 },
      Dm: { stage: 2, hits: 10, attempts: 10 },
      Em: { stage: 2, hits: 10, attempts: 10 },
      F: { stage: 2, hits: 10, attempts: 10 },
      G: { stage: 2, hits: 10, attempts: 10 },
      Am: { stage: 2, hits: 10, attempts: 10 },
    },
  };

  it('DOES insert tier-1 passing chords at gate 2+', () => {
    // Tier 1: F→Am passing Emin
    const resolved = [makeEntry('F'), makeEntry('Am')];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    prog._insertPassingChords(resolved, masteryWithDensity, 4);
    const passing = resolved.filter(e => e.passing);
    expect(passing.length).toBe(1);
    vi.restoreAllMocks();
  });

  it('beat stealing: preceding chord shortened by 1 beat', () => {
    const resolved = [makeEntry('F'), makeEntry('Am')];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    prog._insertPassingChords(resolved, masteryWithDensity, 4);
    expect(resolved[0].beats).toBe(3); // 4 - 1
    vi.restoreAllMocks();
  });

  it('guard: chord not shrunk below 1 beat', () => {
    const resolved = [makeEntry('F'), makeEntry('Am')];
    resolved[0].beats = 1; // already at minimum
    vi.spyOn(Math, 'random').mockReturnValue(0);
    prog._insertPassingChords(resolved, { noteCountGate: 2, families: {} }, 4);
    // Should skip insertion since beats = 1
    const passing = resolved.filter(e => e.passing);
    expect(passing.length).toBe(0);
    vi.restoreAllMocks();
  });
});

describe('modulation', () => {
  it('triggers modulation after 3+ progressions', () => {
    const prog = new Progression();
    prog.reset();
    prog._progressionCount = 3;

    // Force modulation to happen
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)   // modulationChance check → always modulate
      .mockReturnValue(0.5);    // other random calls

    const mastery = {
      noteCountGate: 3,
      chromaticUnlocked: false,
      families: {
        C: { stage: 2, hits: 5, attempts: 10 },
        Dm: { stage: 2, hits: 5, attempts: 10 },
        Em: { stage: 2, hits: 5, attempts: 10 },
        F: { stage: 2, hits: 5, attempts: 10 },
        G: { stage: 2, hits: 5, attempts: 10 },
        Am: { stage: 2, hits: 5, attempts: 10 },
      },
    };

    prog._pickProgression(mastery);
    // After 3+ progressions with random < modulationChance, modulation should happen
    const event = prog.consumeModulationEvent();
    expect(event).not.toBeNull();
    expect(event.from).toBeDefined();
    expect(event.to).toBeDefined();
    vi.restoreAllMocks();
  });

  it('does not modulate at progressionCount < 3', () => {
    const prog = new Progression();
    prog.reset();
    prog._progressionCount = 1;

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = {
      noteCountGate: 3,
      chromaticUnlocked: false,
      families: {
        C: { stage: 2, hits: 5, attempts: 10 },
        Dm: { stage: 2, hits: 5, attempts: 10 },
        Em: { stage: 2, hits: 5, attempts: 10 },
        F: { stage: 2, hits: 5, attempts: 10 },
        G: { stage: 2, hits: 5, attempts: 10 },
        Am: { stage: 2, hits: 5, attempts: 10 },
      },
    };

    prog._pickProgression(mastery);
    const event = prog.consumeModulationEvent();
    expect(event).toBeNull();
    vi.restoreAllMocks();
  });
});

// ── Phase 1a: Queue methods ──
describe('getVisibleChords', () => {
  let prog;
  beforeEach(() => { prog = new Progression(); });

  it('returns chords where spawnTime <= t <= endTime + 1', () => {
    prog.queue.push({ spawnTime: 1, endTime: 3 });
    prog.queue.push({ spawnTime: 5, endTime: 7 });
    const visible = prog.getVisibleChords(2);
    expect(visible).toHaveLength(1);
    expect(visible[0].spawnTime).toBe(1);
  });

  it('excludes chords outside the window', () => {
    prog.queue.push({ spawnTime: 1, endTime: 3 });
    expect(prog.getVisibleChords(5)).toHaveLength(0);
  });

  it('includes chord at endTime + 1 boundary', () => {
    prog.queue.push({ spawnTime: 1, endTime: 3 });
    expect(prog.getVisibleChords(4)).toHaveLength(1);
  });
});

describe('getNextTarget', () => {
  let prog;
  beforeEach(() => { prog = new Progression(); });

  it('returns first non-evaluated chord where spawnTime - 1 <= t', () => {
    prog.queue.push({ spawnTime: 2, evaluated: false });
    prog.queue.push({ spawnTime: 5, evaluated: false });
    const target = prog.getNextTarget(1.5);
    expect(target).toBeDefined();
    expect(target.spawnTime).toBe(2);
  });

  it('returns undefined when all evaluated', () => {
    prog.queue.push({ spawnTime: 1, evaluated: true });
    prog.queue.push({ spawnTime: 2, evaluated: true });
    expect(prog.getNextTarget(3)).toBeUndefined();
  });

  it('skips evaluated chords', () => {
    prog.queue.push({ spawnTime: 1, evaluated: true });
    prog.queue.push({ spawnTime: 2, evaluated: false });
    const target = prog.getNextTarget(2);
    expect(target.spawnTime).toBe(2);
  });
});

describe('markEvaluated', () => {
  it('sets chord.evaluated = true', () => {
    const prog = new Progression();
    const chord = { evaluated: false, hit: false };
    prog.markEvaluated(chord);
    expect(chord.evaluated).toBe(true);
  });

  it('increments _consecutiveHits only when chord.hit === true', () => {
    const prog = new Progression();
    prog._consecutiveHits = 0;
    prog.markEvaluated({ evaluated: false, hit: true });
    expect(prog._consecutiveHits).toBe(1);
    prog.markEvaluated({ evaluated: false, hit: false });
    expect(prog._consecutiveHits).toBe(1); // no increment
  });
});

describe('cleanup', () => {
  it('removes chords > 4s past targetTime', () => {
    const prog = new Progression();
    prog.queue.push({ targetTime: 1 });
    prog.queue.push({ targetTime: 10 });
    prog.cleanup(6);
    expect(prog.queue).toHaveLength(1);
    expect(prog.queue[0].targetTime).toBe(10);
  });

  it('caps queue at 20 entries', () => {
    const prog = new Progression();
    for (let i = 0; i < 25; i++) {
      prog.queue.push({ targetTime: 100 + i });
    }
    prog.cleanup(100);
    expect(prog.queue).toHaveLength(20);
  });
});

// ── Phase 1b: _buildTransposedSymbol ──
describe('_buildTransposedSymbol', () => {
  let prog;
  beforeEach(() => { prog = new Progression(); });

  it('returns transposed symbol', () => {
    const raw = { symbol: 'Dm7', root: 'D' };
    const transposed = { root: 'G' };
    expect(prog._buildTransposedSymbol(raw, transposed)).toBe('Gm7');
  });

  it('returns ? when rawData is null', () => {
    expect(prog._buildTransposedSymbol(null, { root: 'G' })).toBe('?');
  });

  it('returns original symbol when root does not match symbol start', () => {
    const raw = { symbol: 'maj7', root: 'X' };
    const transposed = { root: 'G' };
    expect(prog._buildTransposedSymbol(raw, transposed)).toBe('maj7');
  });
});

// ── Phase 1c: onBeat integration ──
describe('onBeat', () => {
  it('populates queue when no current progression', () => {
    const prog = new Progression();
    prog.reset();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = {
      noteCountGate: 2,
      chromaticUnlocked: false,
      families: {
        C: { stage: 1, hits: 0, attempts: 0 },
        Dm: { stage: 1, hits: 0, attempts: 0 },
        Em: { stage: 1, hits: 0, attempts: 0 },
        F: { stage: 1, hits: 0, attempts: 0 },
        G: { stage: 1, hits: 0, attempts: 0 },
        Am: { stage: 1, hits: 0, attempts: 0 },
      },
    };
    prog.onBeat(0, 0, mastery, 0.5);
    expect(prog.queue.length).toBeGreaterThan(0);
    vi.restoreAllMocks();
  });

  it('returns true when progression ends', () => {
    const prog = new Progression();
    prog.reset();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = {
      noteCountGate: 2,
      chromaticUnlocked: false,
      families: {
        C: { stage: 1, hits: 0, attempts: 0 },
        Dm: { stage: 1, hits: 0, attempts: 0 },
        Em: { stage: 1, hits: 0, attempts: 0 },
        F: { stage: 1, hits: 0, attempts: 0 },
        G: { stage: 1, hits: 0, attempts: 0 },
        Am: { stage: 1, hits: 0, attempts: 0 },
      },
    };
    // Call onBeat enough times to exhaust the progression
    let ended = false;
    for (let i = 0; i < 50; i++) {
      if (prog.onBeat(i, i * 0.5, mastery, 0.5)) {
        ended = true;
        break;
      }
    }
    expect(ended).toBe(true);
    vi.restoreAllMocks();
  });

  it('returns false when mid-progression', () => {
    const prog = new Progression();
    prog.reset();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = {
      noteCountGate: 2,
      chromaticUnlocked: false,
      families: {
        C: { stage: 1, hits: 0, attempts: 0 },
        Dm: { stage: 1, hits: 0, attempts: 0 },
        Em: { stage: 1, hits: 0, attempts: 0 },
        F: { stage: 1, hits: 0, attempts: 0 },
        G: { stage: 1, hits: 0, attempts: 0 },
        Am: { stage: 1, hits: 0, attempts: 0 },
      },
    };
    const result = prog.onBeat(0, 0, mastery, 0.5);
    // First beat picks a new progression — should not end immediately
    expect(result).toBe(false);
    vi.restoreAllMocks();
  });
});

describe('getters', () => {
  it('lastHitRate returns expected value', () => {
    const prog = new Progression();
    prog.currentProgression = { resolved: [1, 2, 3, 4] };
    prog._consecutiveHits = 2;
    expect(prog.lastHitRate).toBe(0.5);
  });

  it('lastHitRate returns 1 when no progression', () => {
    const prog = new Progression();
    expect(prog.lastHitRate).toBe(1);
  });

  it('fallBeats returns 4', () => {
    const prog = new Progression();
    expect(prog.fallBeats).toBe(4);
  });

  it('currentMode returns major by default', () => {
    const prog = new Progression();
    expect(prog.currentMode).toBe('major');
  });

  it('currentMode returns minor after setting _mode', () => {
    const prog = new Progression();
    prog._mode = 'minor';
    expect(prog.currentMode).toBe('minor');
  });

  it('currentKey returns formatted key name', () => {
    const prog = new Progression();
    prog._transpose = 0;
    prog._mode = 'major';
    expect(prog.currentKey).toBe('C');
    prog._mode = 'minor';
    expect(prog.currentKey).toBe('Cm');
    prog._transpose = 9;
    expect(prog.currentKey).toBe('Am');
  });
});

// ── Phase 1d: _pickProgression fallback ──
describe('_pickProgression fallback', () => {
  it('sets fallback progression when no templates match (gate=1)', () => {
    const prog = new Progression();
    prog.reset();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = { noteCountGate: 1, chromaticUnlocked: false, families: {} };
    prog._pickProgression(mastery);
    expect(prog.currentProgression).not.toBeNull();
    expect(prog.currentProgression.name).toBe('Fallback');
    expect(prog.currentProgression.resolved.length).toBe(1);
    vi.restoreAllMocks();
  });

  it('fallback with _transpose=5 produces transposed chord', () => {
    const prog = new Progression();
    prog.reset();
    prog._transpose = 5; // key of F
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mastery = { noteCountGate: 1, chromaticUnlocked: false, families: {} };
    prog._pickProgression(mastery);
    expect(prog.currentProgression.name).toBe('Fallback');
    const entry = prog.currentProgression.resolved[0];
    // Transposed from C by +5 semitones → root should be F
    expect(entry.chordData.root).toBe('F');
    expect(entry.symbol).toMatch(/^F/);
    vi.restoreAllMocks();
  });
});
