import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameState, STATES, DIATONIC_FAMILIES } from '../js/game-state.js';

// Stub localStorage for Node
const storage = {};
globalThis.localStorage = {
  getItem: (k) => storage[k] ?? null,
  setItem: (k, v) => { storage[k] = v; },
  removeItem: (k) => { delete storage[k]; },
};

describe('state transitions', () => {
  let gs;
  beforeEach(() => { gs = new GameState(); });

  it('starts in MENU state', () => {
    expect(gs.state).toBe(STATES.MENU);
    expect(gs.isMenu).toBe(true);
  });

  it('MENU → PLAYING', () => {
    gs.play();
    expect(gs.state).toBe(STATES.PLAYING);
    expect(gs.isPlaying).toBe(true);
  });

  it('PLAYING → PAUSED → PLAYING', () => {
    gs.play();
    gs.pause();
    expect(gs.isPaused).toBe(true);
    gs.resume();
    expect(gs.isPlaying).toBe(true);
  });

  it('PLAYING → OVER', () => {
    gs.play();
    gs.gameOver();
    expect(gs.isOver).toBe(true);
  });
});

describe('reset', () => {
  it('zeroes score, combo, life', () => {
    const gs = new GameState();
    gs.play();
    gs.score = 500;
    gs.combo = 10;
    gs.life = 30;
    gs.reset();
    expect(gs.score).toBe(0);
    expect(gs.combo).toBe(0);
    expect(gs.life).toBe(100);
    expect(gs.state).toBe(STATES.MENU);
  });
});

describe('addHit', () => {
  let gs;
  beforeEach(() => {
    gs = new GameState();
    gs.play();
  });

  it('Perfect increments combo and adds score', () => {
    const pts = gs.addHit({ label: 'Perfect' }, 100);
    expect(gs.combo).toBe(1);
    expect(gs.score).toBeGreaterThan(0);
    expect(pts).toBeGreaterThan(0);
  });

  it('Good increments combo', () => {
    gs.addHit({ label: 'Good' }, 75);
    expect(gs.combo).toBe(1);
  });

  it('Miss resets combo and drains life', () => {
    gs.addHit({ label: 'Perfect' }, 100);
    gs.addHit({ label: 'Perfect' }, 100);
    expect(gs.combo).toBe(2);
    const lifeBefore = gs.life;
    gs.addHit({ label: 'Miss' }, 0);
    expect(gs.combo).toBe(0);
    expect(gs.life).toBeLessThan(lifeBefore);
  });

  it('life → 0 triggers game over', () => {
    gs.life = 10;
    gs.addHit({ label: 'Miss' }, 0); // drains 10
    expect(gs.life).toBe(0);
    expect(gs.state).toBe(STATES.OVER);
  });
});

describe('combo multiplier', () => {
  it('+0.25 every 4 hits', () => {
    const gs = new GameState();
    gs.play();
    expect(gs.comboMultiplier).toBe(1);
    for (let i = 0; i < 4; i++) gs.addHit({ label: 'Perfect' }, 100);
    expect(gs.comboMultiplier).toBe(1.25);
    for (let i = 0; i < 4; i++) gs.addHit({ label: 'Perfect' }, 100);
    expect(gs.comboMultiplier).toBe(1.5);
  });
});

describe('tickLife', () => {
  it('drains life when not holding correct', () => {
    const gs = new GameState();
    gs.play();
    const before = gs.life;
    gs.tickLife(1.0, false);
    expect(gs.life).toBeLessThan(before);
  });

  it('regenerates life when holding correct', () => {
    const gs = new GameState();
    gs.play();
    gs.life = 50;
    gs.tickLife(1.0, true);
    expect(gs.life).toBeGreaterThan(50);
  });

  it('triggers game over when life reaches 0', () => {
    const gs = new GameState();
    gs.play();
    gs.life = 1;
    gs.tickLife(10, false); // large drain
    expect(gs.life).toBe(0);
    expect(gs.state).toBe(STATES.OVER);
  });
});

describe('updateMastery', () => {
  let gs;
  beforeEach(() => {
    gs = new GameState();
    gs.mastery.noteCountGate = 4; // allow advancement room
    for (const fam of DIATONIC_FAMILIES) {
      gs.mastery.families[fam] = { stage: 2, hits: 0, attempts: 0 };
    }
  });

  it('increments attempts and hits', () => {
    gs.updateMastery('C', true);
    expect(gs.mastery.families.C.attempts).toBe(1);
    expect(gs.mastery.families.C.hits).toBe(1);
  });

  it('stage-up after 8+ attempts with 85% hit rate', () => {
    for (let i = 0; i < 8; i++) gs.updateMastery('C', true);
    // 8/8 = 100% > 85%, stage should advance 2→3
    expect(gs.mastery.families.C.stage).toBe(3);
  });

  it('fast-track stage-up (5/5 perfect)', () => {
    for (let i = 0; i < 5; i++) gs.updateMastery('C', true);
    expect(gs.mastery.families.C.stage).toBe(3);
  });

  it('no stage-up when hit rate below threshold', () => {
    // Interleave hits and misses to avoid fast-track (5/5 perfect)
    const pattern = [true, false, true, false, true, false, true, true]; // 5/8 = 62.5%
    for (const hit of pattern) gs.updateMastery('C', hit);
    expect(gs.mastery.families.C.stage).toBe(2);
  });

  it('stage capped at noteCountGate', () => {
    gs.mastery.noteCountGate = 3; // 3 notes max → stage 2 max
    gs.mastery.families.C.stage = 2;
    for (let i = 0; i < 8; i++) gs.updateMastery('C', true);
    // Stage 3 needs noteCount 4, but gate is 3 → blocked
    expect(gs.mastery.families.C.stage).toBe(2);
  });
});

describe('gate advancement', () => {
  it('gate advances when 80%+ families mastered at target stage', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 2;
    // Set 5/6 families (83%) to stage > targetStage(1)
    const families = ['C', 'Dm', 'Em', 'F', 'G'];
    for (const fam of families) {
      gs.mastery.families[fam] = { stage: 2, hits: 10, attempts: 10 };
    }
    gs.mastery.families.Am = { stage: 1, hits: 0, attempts: 0 };
    // Trigger check via updateMastery on any family
    gs.updateMastery('C', true);
    expect(gs.mastery.noteCountGate).toBe(3);
  });
});

describe('chromatic unlock', () => {
  it('unlocks when all diatonic families reach stage 3', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 5;
    for (const fam of DIATONIC_FAMILIES) {
      gs.mastery.families[fam] = { stage: 3, hits: 0, attempts: 0 };
    }
    const event = gs.updateMastery('C', true);
    expect(gs.mastery.chromaticUnlocked).toBe(true);
  });
});

describe('mastery persistence', () => {
  it('saveMastery and loadMastery round-trip', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 4;
    gs.mastery.families.C.stage = 3;
    gs.saveMastery();

    const gs2 = new GameState();
    gs2.loadMastery();
    expect(gs2.mastery.noteCountGate).toBe(4);
    expect(gs2.mastery.families.C.stage).toBe(3);
  });

  it('resetMastery clears stored mastery', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 5;
    gs.saveMastery();
    gs.resetMastery();
    expect(gs.mastery.noteCountGate).toBe(3); // default
    expect(localStorage.getItem('lofi-chords-mastery')).toBeNull();
  });
});

// ── Getters ──
describe('getters', () => {
  it('maxLife returns 100', () => {
    const gs = new GameState();
    expect(gs.maxLife).toBe(100);
  });

  it('lifePercent returns life / 100', () => {
    const gs = new GameState();
    gs.life = 75;
    expect(gs.lifePercent).toBe(0.75);
  });
});

// ── Phase 2a: addHoldPoints ──
describe('addHoldPoints', () => {
  let gs;
  beforeEach(() => { gs = new GameState(); gs.play(); });

  it('returns Math.round(25 * dt * comboMultiplier) points', () => {
    const pts = gs.addHoldPoints(0.5);
    expect(pts).toBe(Math.round(25 * 0.5 * 1)); // combo 0, multiplier 1
  });

  it('increments stats.hold', () => {
    gs.addHoldPoints(0.1);
    expect(gs.stats.hold).toBe(1);
    gs.addHoldPoints(0.1);
    expect(gs.stats.hold).toBe(2);
  });

  it('adds points to score', () => {
    gs.addHoldPoints(1.0);
    expect(gs.score).toBe(25);
  });

  it('respects combo multiplier (combo=4 → 1.25x)', () => {
    gs.combo = 4;
    const pts = gs.addHoldPoints(1.0);
    expect(pts).toBe(Math.round(25 * 1.25));
  });
});

// ── Phase 2b: completeProgression ──
describe('completeProgression', () => {
  let gs;
  beforeEach(() => {
    gs = new GameState();
    gs.play();
  });

  it('increments progressionsCompleted', () => {
    gs.completeProgression();
    expect(gs.progressionsCompleted).toBe(1);
  });

  it('BPM bumps only every 8 progressions', () => {
    const startBpm = gs.bpm;
    for (let i = 0; i < 7; i++) gs.completeProgression();
    expect(gs.bpm).toBe(startBpm); // no bump yet
  });

  it('BPM bumps at 8th progression when avgHitRate >= 0.7', () => {
    gs._recentHitRates = [0.8, 0.9, 0.8, 0.7];
    const startBpm = gs.bpm;
    for (let i = 0; i < 8; i++) gs.completeProgression();
    expect(gs.bpm).toBeGreaterThan(startBpm);
  });

  it('BPM does NOT bump when avgHitRate < 0.7', () => {
    gs._recentHitRates = [0.3, 0.4, 0.5, 0.6];
    const startBpm = gs.bpm;
    for (let i = 0; i < 8; i++) gs.completeProgression();
    expect(gs.bpm).toBe(startBpm);
  });

  it('BPM does not exceed cap (100)', () => {
    gs.bpm = 99;
    gs._recentHitRates = [1, 1, 1, 1];
    for (let i = 0; i < 8; i++) gs.completeProgression();
    expect(gs.bpm).toBeLessThanOrEqual(100);
  });

  it('empty _recentHitRates defaults avgHitRate=1 → triggers bump', () => {
    gs._recentHitRates = [];
    const startBpm = gs.bpm;
    for (let i = 0; i < 8; i++) gs.completeProgression();
    expect(gs.bpm).toBeGreaterThan(startBpm);
  });
});

// ── Phase 2c: recordProgressionResult ──
describe('recordProgressionResult', () => {
  it('pushes hitRate onto _recentHitRates', () => {
    const gs = new GameState();
    gs.recordProgressionResult(0.8);
    expect(gs._recentHitRates).toContain(0.8);
  });

  it('rolling window caps at 4 entries', () => {
    const gs = new GameState();
    for (let i = 0; i < 6; i++) gs.recordProgressionResult(i * 0.1);
    expect(gs._recentHitRates).toHaveLength(4);
  });

  it('oldest entry dropped when exceeding 4', () => {
    const gs = new GameState();
    gs.recordProgressionResult(0.1);
    gs.recordProgressionResult(0.2);
    gs.recordProgressionResult(0.3);
    gs.recordProgressionResult(0.4);
    gs.recordProgressionResult(0.5);
    expect(gs._recentHitRates[0]).toBe(0.2);
  });
});

// ── Phase 2d: passingDensity getter ──
describe('passingDensity', () => {
  it('returns 0.6 at gate >= 5', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 5;
    expect(gs.passingDensity).toBe(0.6);
  });

  it('returns 0 when no families approach target', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 3;
    for (const fam of DIATONIC_FAMILIES) {
      gs.mastery.families[fam] = { stage: 1, hits: 0, attempts: 0 };
    }
    expect(gs.passingDensity).toBe(0);
  });

  it('returns proportional value as families approach', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 3;
    // 3 of 6 families above target
    gs.mastery.families.C = { stage: 3, hits: 10, attempts: 10 };
    gs.mastery.families.Dm = { stage: 3, hits: 10, attempts: 10 };
    gs.mastery.families.Em = { stage: 3, hits: 10, attempts: 10 };
    gs.mastery.families.F = { stage: 1, hits: 0, attempts: 0 };
    gs.mastery.families.G = { stage: 1, hits: 0, attempts: 0 };
    gs.mastery.families.Am = { stage: 1, hits: 0, attempts: 0 };
    expect(gs.passingDensity).toBe(0.5);
  });
});

// ── Phase 2e: passingTier getter ──
describe('passingTier', () => {
  it('returns 1 at gate <= 2', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 1;
    expect(gs.passingTier).toBe(1);
    gs.mastery.noteCountGate = 2;
    expect(gs.passingTier).toBe(1);
  });

  it('returns 2 at gate 3', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 3;
    expect(gs.passingTier).toBe(2);
  });

  it('returns 4 at gate 4+', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 4;
    expect(gs.passingTier).toBe(4);
    gs.mastery.noteCountGate = 5;
    expect(gs.passingTier).toBe(4);
  });
});

// ── Phase 2f: level getter ──
describe('level', () => {
  it('returns noteCountGate value', () => {
    const gs = new GameState();
    gs.mastery.noteCountGate = 4;
    expect(gs.level).toBe(4);
  });
});

// ── Phase 6: Mastery validation ──
describe('loadMastery validation', () => {
  it('clamps invalid noteCountGate (99 → 5)', () => {
    const gs = new GameState();
    storage['lofi-chords-mastery'] = JSON.stringify({
      noteCountGate: 99,
      chromaticUnlocked: false,
      families: { C: { stage: 2, hits: 5, attempts: 10 } },
    });
    gs.loadMastery();
    expect(gs.mastery.noteCountGate).toBe(5);
    delete storage['lofi-chords-mastery'];
  });

  it('clamps noteCountGate 0 → 1', () => {
    const gs = new GameState();
    storage['lofi-chords-mastery'] = JSON.stringify({
      noteCountGate: 0,
      chromaticUnlocked: false,
      families: { C: { stage: 2, hits: 5, attempts: 10 } },
    });
    gs.loadMastery();
    expect(gs.mastery.noteCountGate).toBe(1);
    delete storage['lofi-chords-mastery'];
  });

  it('clamps negative stage to 0', () => {
    const gs = new GameState();
    storage['lofi-chords-mastery'] = JSON.stringify({
      noteCountGate: 3,
      chromaticUnlocked: false,
      families: { C: { stage: -5, hits: 3, attempts: 10 } },
    });
    gs.loadMastery();
    expect(gs.mastery.families.C.stage).toBe(0);
    delete storage['lofi-chords-mastery'];
  });

  it('clamps corrupted secondary family values', () => {
    const gs = new GameState();
    storage['lofi-chords-mastery'] = JSON.stringify({
      noteCountGate: 3,
      chromaticUnlocked: true,
      families: {
        C: { stage: 2, hits: 5, attempts: 10 },
        'Bbm': { stage: -3, hits: -1, attempts: -2 },
      },
    });
    gs.loadMastery();
    expect(gs.mastery.families['Bbm'].stage).toBe(0);
    expect(gs.mastery.families['Bbm'].hits).toBe(0);
    expect(gs.mastery.families['Bbm'].attempts).toBe(0);
    delete storage['lofi-chords-mastery'];
  });

  it('loadMastery creates missing diatonic families with stage 2 (matching _initMastery)', () => {
    const gs = new GameState();
    storage['lofi-chords-mastery'] = JSON.stringify({
      noteCountGate: 3,
      chromaticUnlocked: false,
      families: { C: { stage: 3, hits: 10, attempts: 15 } },
    });
    gs.loadMastery();
    // Dm was missing from save — should get stage 2, not 1
    expect(gs.mastery.families.Dm.stage).toBe(2);
    delete storage['lofi-chords-mastery'];
  });
});
