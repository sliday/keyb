// Game State — state machine, score, combo, mastery, life energy

import { CHORD_FAMILIES, maxStage } from './chord-data.js';

export const STATES = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  OVER: 'over',
};

const COMBO_INTERVAL = 4;
const COMBO_BONUS = 0.25;
const BPM_CAP = 100;

// BPM per noteCountGate tier — flat start, complexity comes from chords not speed
const TIER_BPM = { 1: 68, 2: 70, 3: 72, 4: 74, 5: 76 };
const BPM_BUMP = 1;         // gradual bump within tier (slow ramp)
const BPM_BUMP_EVERY = 8;   // every N progressions (slower)
const MASTERY_THRESHOLD = 0.85;
const MASTERY_MIN_ATTEMPTS = 8;

export const DIATONIC_FAMILIES = ['C', 'Dm', 'Em', 'F', 'G', 'Am'];

// Life energy
const MAX_LIFE = 100;
const LIFE_DRAIN_MISS = 10;       // lose on miss
const LIFE_DRAIN_EMPTY = 2.0;     // lose per second when not holding correct chord (2x)
const LIFE_REGEN_HOLD = 5;        // gain per second when holding correct chord (½)
const LIFE_REGEN_HIT = 10;        // gain on chord change hit (½)

export class GameState {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = STATES.MENU;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.progressionsCompleted = 0;
    this.stats = { perfect: 0, good: 0, ok: 0, miss: 0, hold: 0, passing: 0 };
    this.life = MAX_LIFE;
    this._recentHitRates = [];
    // Mastery persists across games — loaded separately via loadMastery()
    if (!this.mastery) this._initMastery();
    // BPM derived from mastery tier
    this.bpm = TIER_BPM[this.mastery.noteCountGate] || 75;
  }

  _initMastery() {
    this.mastery = {
      families: {},
      noteCountGate: 3,
      chromaticUnlocked: false,
    };
    for (const fam of DIATONIC_FAMILIES) {
      this.mastery.families[fam] = { stage: 2, hits: 0, attempts: 0 };
    }
  }

  loadMastery() {
    try {
      const saved = JSON.parse(localStorage.getItem('lofi-chords-mastery'));
      if (saved && saved.families) {
        this.mastery = saved;
        // Clamp noteCountGate to valid range
        this.mastery.noteCountGate = Math.max(1, Math.min(5, this.mastery.noteCountGate || 1));
        // Ensure all diatonic families exist and clamp values
        for (const fam of DIATONIC_FAMILIES) {
          if (!this.mastery.families[fam]) {
            this.mastery.families[fam] = { stage: 2, hits: 0, attempts: 0 };
          } else {
            const f = this.mastery.families[fam];
            f.stage = Math.max(0, f.stage || 0);
            f.hits = Math.max(0, f.hits || 0);
            f.attempts = Math.max(0, f.attempts || 0);
          }
        }
        // Clamp any secondary (non-diatonic) families too
        for (const fam of Object.keys(this.mastery.families)) {
          if (DIATONIC_FAMILIES.includes(fam)) continue;
          const f = this.mastery.families[fam];
          f.stage = Math.max(0, f.stage || 0);
          f.hits = Math.max(0, f.hits || 0);
          f.attempts = Math.max(0, f.attempts || 0);
        }
      }
    } catch { /* use default */ }
    this.bpm = TIER_BPM[this.mastery.noteCountGate] || 75;
  }

  saveMastery() {
    localStorage.setItem('lofi-chords-mastery', JSON.stringify(this.mastery));
  }

  resetMastery() {
    this._initMastery();
    localStorage.removeItem('lofi-chords-mastery');
    this.bpm = TIER_BPM[2];
  }

  /** Update mastery for a family after chord evaluation. Returns advancement event or null. */
  updateMastery(familyId, hit) {
    if (!familyId || !this.mastery.families[familyId]) return null;
    const fam = this.mastery.families[familyId];
    fam.attempts++;
    if (hit) fam.hits++;

    let event = null;

    // Per-chord advancement
    if (fam.attempts >= MASTERY_MIN_ATTEMPTS || (fam.attempts >= 5 && fam.hits === fam.attempts)) {
      const hitRate = fam.hits / fam.attempts;
      if (hitRate >= MASTERY_THRESHOLD) {
        const nextStage = fam.stage + 1;
        const nextNoteCount = nextStage + 1; // stage 0=1note, 1=2notes, etc.
        const family = CHORD_FAMILIES[familyId];
        const maxS = family ? maxStage(familyId) : 0;
        if (nextStage <= maxS && nextNoteCount <= this.mastery.noteCountGate) {
          fam.stage = nextStage;
          fam.hits = 0;
          fam.attempts = 0;
          const stageNames = ['single notes', 'intervals', 'triads', '7th chords', 'extensions'];
          event = { type: 'stage_up', family: familyId, stage: nextStage, label: stageNames[nextStage] || `stage ${nextStage}` };
        }
      }
    }

    // Global note-count gate advancement
    this._checkGateAdvancement();

    // Check chromatic unlock
    if (!this.mastery.chromaticUnlocked) {
      const allDiatonicAt3 = DIATONIC_FAMILIES.every(f => (this.mastery.families[f]?.stage || 0) >= 3);
      if (allDiatonicAt3) {
        this.mastery.chromaticUnlocked = true;
        // Initialize secondary families
        for (const [id, def] of Object.entries(CHORD_FAMILIES)) {
          if (def.type === 'secondary' && !this.mastery.families[id]) {
            this.mastery.families[id] = { stage: 3, hits: 0, attempts: 0 };
          }
        }
        if (!event) event = { type: 'chromatic_unlock' };
      }
    }

    return event;
  }

  _checkGateAdvancement() {
    const gate = this.mastery.noteCountGate;
    // Count diatonic families at current gate's note count
    // gate=1 means 1-note allowed, families need stage 0 mastered to unlock gate 2
    const targetStage = gate - 1; // stage that maps to current gate's note count
    let atGate = 0;
    let masteredAtGate = 0;
    for (const fam of DIATONIC_FAMILIES) {
      const f = this.mastery.families[fam];
      if (!f) continue;
      if (f.stage >= targetStage) atGate++;
      // Already advanced past this stage = mastered. Otherwise check hit rate.
      if (f.stage > targetStage) {
        masteredAtGate++;
      } else if (f.stage >= targetStage && f.attempts >= MASTERY_MIN_ATTEMPTS && (f.hits / f.attempts) >= MASTERY_THRESHOLD) {
        masteredAtGate++;
      }
    }
    if (atGate > 0 && masteredAtGate / DIATONIC_FAMILIES.length >= 0.8 && gate < 5) {
      this.mastery.noteCountGate = gate + 1;
      // BPM jump to next tier
      this.bpm = TIER_BPM[this.mastery.noteCountGate] || this.bpm;
    }
  }

  /** How many passing chords to insert (0.0–1.0). Ramps up as families approach gate advancement. */
  get passingDensity() {
    const gate = this.mastery.noteCountGate;
    // At max gate, maintain variety
    if (gate >= 5) return 0.6;
    const targetStage = gate - 1;
    let approaching = 0;
    for (const fam of DIATONIC_FAMILIES) {
      const f = this.mastery.families[fam];
      if (!f) continue;
      if (f.stage > targetStage) { approaching++; continue; }
      if (f.stage >= targetStage && f.attempts >= 3) {
        const rate = f.hits / Math.max(1, f.attempts);
        if (rate >= 0.6) approaching++;
      }
    }
    return Math.min(1.0, approaching / DIATONIC_FAMILIES.length);
  }

  /** Max passing chord rule tier allowed at current gate */
  get passingTier() {
    const gate = this.mastery.noteCountGate;
    if (gate <= 2) return 1;
    if (gate === 3) return 2;
    return 4; // gate 4+
  }

  get maxLife() { return MAX_LIFE; }
  get lifePercent() { return this.life / MAX_LIFE; }

  /** Level derived from mastery noteCountGate */
  get level() { return this.mastery ? this.mastery.noteCountGate : 1; }

  get comboMultiplier() {
    return 1 + Math.floor(this.combo / COMBO_INTERVAL) * COMBO_BONUS;
  }

  addHit(timing, basePoints) {
    const label = timing.label.toLowerCase();
    if (label !== 'miss') {
      this.stats[label]++;
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const points = Math.round(basePoints * this.comboMultiplier);
      this.score += points;
      this.life = Math.min(MAX_LIFE, this.life + LIFE_REGEN_HIT);
      return points;
    } else {
      this.stats.miss++;
      this.combo = 0;
      this.life = Math.max(0, this.life - LIFE_DRAIN_MISS);
      if (this.life <= 0) {
        this.state = STATES.OVER;
      }
      return 0;
    }
  }

  // Called each frame from game loop
  tickLife(dt, isHoldingCorrect) {
    if (isHoldingCorrect) {
      this.life = Math.min(MAX_LIFE, this.life + LIFE_REGEN_HOLD * dt);
    } else {
      this.life = Math.max(0, this.life - LIFE_DRAIN_EMPTY * dt);
      if (this.life <= 0) {
        this.state = STATES.OVER;
      }
    }
  }

  // Record a hold-match (sustained correct chord)
  addHoldPoints(dt) {
    const pts = Math.round(25 * dt * this.comboMultiplier);
    this.score += pts;
    this.stats.hold++;
    return pts;
  }

  recordProgressionResult(hitRate) {
    this._recentHitRates.push(hitRate);
    if (this._recentHitRates.length > 4) this._recentHitRates.shift();
  }

  completeProgression() {
    this.progressionsCompleted++;
    // Gradual BPM bumps within current tier
    if (this.progressionsCompleted % BPM_BUMP_EVERY === 0) {
      const avgHitRate = this._recentHitRates.length > 0
        ? this._recentHitRates.reduce((a, b) => a + b, 0) / this._recentHitRates.length
        : 1;
      if (avgHitRate >= 0.7) {
        const nextTierBpm = TIER_BPM[this.mastery.noteCountGate + 1] || BPM_CAP;
        this.bpm = Math.min(this.bpm + BPM_BUMP, nextTierBpm, BPM_CAP);
      }
    }
    this.saveMastery();
  }

  play() { this.state = STATES.PLAYING; }
  pause() { this.state = STATES.PAUSED; }
  resume() { this.state = STATES.PLAYING; }
  gameOver() { this.state = STATES.OVER; }

  get isPlaying() { return this.state === STATES.PLAYING; }
  get isPaused() { return this.state === STATES.PAUSED; }
  get isOver() { return this.state === STATES.OVER; }
  get isMenu() { return this.state === STATES.MENU; }
}
