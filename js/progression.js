// Progression — chord queue, mastery-based family resolution, progression templates

import { CHORD_FAMILIES, PROGRESSION_TEMPLATES, PASSING_CHORD_RULES, MODULATION_TARGETS, resolveFamily, resolveFamilyKey, resolvePassingChord, transposeChordData, transposeNote, keyName } from './chord-data.js';
import { DIATONIC_FAMILIES } from './game-state.js';

const FALL_BEATS = 4;

export class Progression {
  constructor() {
    this.queue = [];
    this.currentProgression = null;
    this.currentIndex = 0;
    this._nextBeatOffset = 0;
    this._consecutiveHits = 0;
    this._repeatCount = 0;
    this._shouldRepeat = false;
    this._transpose = 0;          // current key offset in semitones (0 = C)
    this._mode = 'major';         // 'major' or 'minor'
    this._progressionCount = 0;   // count since last modulation
    this._modulationEvent = null;  // set when modulation happens
    this._prevVoicing = null;     // last voicing for voice-leading
  }

  reset() {
    this.queue = [];
    this.currentProgression = null;
    this.currentIndex = 0;
    this._nextBeatOffset = 0;
    this._consecutiveHits = 0;
    this._repeatCount = 0;
    this._shouldRepeat = false;
    // Random starting key from simple keys (no sharps/flats)
    const SIMPLE_KEYS = [0, 2, 4, 5, 7, 9]; // C, D, E, F, G, A
    this._transpose = SIMPLE_KEYS[Math.floor(Math.random() * SIMPLE_KEYS.length)];
    this._mode = Math.random() < 0.3 ? 'minor' : 'major';
    this._progressionCount = 0;
    this._modulationEvent = null;
    this._prevVoicing = null;
  }

  /**
   * Called on each beat by the audio engine.
   * @param {object} mastery - gameState.mastery
   */
  onBeat(beatIndex, beatTime, mastery, secondsPerBeat) {
    if (!this.currentProgression || this.currentIndex >= this.currentProgression.resolved.length) {
      if (this._shouldRepeat) {
        this._shouldRepeat = false;
        this._repeatCount++;
        this.currentIndex = 0;
      } else {
        this._pickProgression(mastery);
        this.currentIndex = 0;
        this._consecutiveHits = 0;
        this._repeatCount = 0;
      }
    }

    const prog = this.currentProgression;
    // Compute cumulative beat offset for current entry
    let chordBeatStart = 0;
    for (let i = 0; i < this.currentIndex; i++) {
      chordBeatStart += prog.resolved[i].beats || prog.beatsPerChord;
    }

    if (beatIndex >= this._nextBeatOffset + chordBeatStart) {
      const entry = prog.resolved[this.currentIndex];
      const entryBeats = entry.beats || prog.beatsPerChord;
      const fallDuration = FALL_BEATS * secondsPerBeat;
      const targetTime = beatTime + fallDuration;
      const durationSec = entryBeats * secondsPerBeat;

      // Look ahead for consecutive repeats of the same symbol (skip for passing chords)
      let repeatCount = 1;
      if (!entry.passing) {
        while (this.currentIndex + repeatCount < prog.resolved.length &&
               !prog.resolved[this.currentIndex + repeatCount].passing &&
               prog.resolved[this.currentIndex + repeatCount].symbol === entry.symbol) {
          repeatCount++;
        }
      }

      const totalDuration = durationSec * repeatCount;
      const voicingIndex = this._selectVoicing(entry.chordData, this._prevVoicing);
      const voicing = entry.chordData?.voicings?.[voicingIndex];
      if (voicing) this._prevVoicing = voicing;

      this.queue.push({
        symbol: entry.symbol,
        libraryKey: entry.libraryKey,
        familyId: entry.familyId,
        stage: entry.stage,
        passing: entry.passing || false,
        beatTime,
        targetTime,
        spawnTime: beatTime,
        endTime: targetTime + totalDuration,
        hit: false,
        evaluated: false,
        chordData: entry.chordData,
        voicingIndex,
      });
      this.currentIndex += repeatCount;

      if (this.currentIndex >= prog.resolved.length) {
        this._nextBeatOffset = beatIndex + entryBeats;
        const mostHit = this._consecutiveHits >= Math.ceil(prog.resolved.length * 0.5);
        if (mostHit && this._repeatCount < 3) {
          this._shouldRepeat = true;
          this._consecutiveHits = 0;
        }
        return true;
      }
    }
    return false;
  }

  getVisibleChords(currentTime) {
    return this.queue.filter(c =>
      currentTime >= c.spawnTime && currentTime <= (c.endTime || c.targetTime) + 1
    );
  }

  getNextTarget(currentTime) {
    return this.queue.find(c => !c.evaluated && currentTime >= c.spawnTime - 1);
  }

  markEvaluated(chord) {
    chord.evaluated = true;
    if (chord.hit) this._consecutiveHits++;
  }

  cleanup(currentTime) {
    this.queue = this.queue.filter(c => currentTime - c.targetTime < 4);
    if (this.queue.length > 20) {
      this.queue = this.queue.slice(-20);
    }
  }

  _pickProgression(mastery) {
    const chromaticUnlocked = mastery?.chromaticUnlocked || false;
    const gate = mastery?.noteCountGate || 2;

    this._modulationEvent = null;
    this._progressionCount++;

    // ── Modulation decision ──
    // After 3+ progressions in current key, chance to modulate increases
    const modulationChance = this._progressionCount >= 3
      ? Math.min(0.5, (this._progressionCount - 2) * 0.12)
      : 0;

    if (Math.random() < modulationChance && gate >= 2) {
      // Filter targets: mode-flip targets that make sense for current mode
      const candidates = MODULATION_TARGETS.filter(t => {
        // "rel. major" only makes sense from minor
        if (t.name === 'rel. major' && this._mode === 'major') return false;
        // "rel. minor" / "par. minor" only from major
        if ((t.name === 'rel. minor' || t.name === 'par. minor') && this._mode === 'minor') return false;
        // Non-flip targets always valid
        return true;
      });
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      const oldKey = this._transpose;
      const oldMode = this._mode;
      this._transpose = (this._transpose + target.interval) % 12;
      if (target.modeFlip) {
        this._mode = this._mode === 'major' ? 'minor' : 'major';
      }
      this._progressionCount = 0;
      const fromLabel = keyName(oldKey) + (oldMode === 'minor' ? 'm' : '');
      const toLabel = keyName(this._transpose) + (this._mode === 'minor' ? 'm' : '');
      this._modulationEvent = { from: fromLabel, to: toLabel };
    }

    // Filter available templates by gate, chromatic unlock, and mode
    const available = PROGRESSION_TEMPLATES.filter(t => {
      if (t.chromatic && !chromaticUnlocked) return false;
      if ((t.minGate || 2) > gate) return false;
      return true;
    });

    if (available.length === 0) {
      // Fallback: single C chord to prevent crash in onBeat()
      const rawData = resolveFamily('C', 0);
      const chordData = transposeChordData(rawData, this._transpose);
      const symbol = chordData ? this._buildTransposedSymbol(rawData, chordData) : 'C';
      this.currentProgression = {
        name: 'Fallback',
        beatsPerChord: 4,
        resolved: [{
          familyId: 'C',
          stage: 0,
          symbol,
          libraryKey: 'C',
          chordData: chordData || rawData,
          transpose: this._transpose,
        }],
        transpose: this._transpose,
      };
      return;
    }

    // Weight templates: prefer mode match + mix of mastered/frontier families
    const currentMode = this._mode;
    const weights = available.map(t => {
      let score = 1;

      // Mode matching: strongly prefer templates that match current mode
      const templateMode = t.mode || 'major';
      if (templateMode === currentMode) {
        score += 4; // strong preference for matching mode
      } else {
        score += 0.5; // occasional cross-mode for variety
      }

      let hasFrontier = false;
      let hasMastered = false;
      for (const fam of t.families) {
        const f = mastery?.families?.[fam];
        if (!f) { score += 0.5; continue; }
        if (f.stage > 0) hasMastered = true;
        if (f.attempts < 5 || (f.hits / Math.max(1, f.attempts)) < 0.8) hasFrontier = true;
      }
      if (hasMastered && hasFrontier) score += 3;
      else if (hasMastered) score += 1;
      else score += 2;
      return score;
    });

    // Weighted random selection
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalWeight;
    let template = available[0];
    for (let i = 0; i < available.length; i++) {
      r -= weights[i];
      if (r <= 0) { template = available[i]; break; }
    }

    // Resolve each family to chord data, then transpose
    const resolved = template.families.map(familyId => {
      const fam = mastery?.families?.[familyId];
      const stage = fam ? fam.stage : 0;
      const rawData = resolveFamily(familyId, stage);
      const libraryKey = resolveFamilyKey(familyId, stage);
      const chordData = transposeChordData(rawData, this._transpose);
      // Build transposed symbol for display
      const symbol = chordData ? this._buildTransposedSymbol(rawData, chordData) : familyId;
      return {
        familyId,
        stage,
        symbol,
        libraryKey: libraryKey || familyId,
        chordData,
        transpose: this._transpose,
      };
    });

    // Insert passing chords between adjacent entries
    this._insertPassingChords(resolved, mastery, template.beatsPerChord);

    this.currentProgression = {
      name: template.name,
      beatsPerChord: template.beatsPerChord,
      resolved,
      transpose: this._transpose,
    };
  }

  /** Build display symbol with transposed root (e.g., Dm7 transposed +5 → Gm7) */
  _buildTransposedSymbol(rawData, transposedData) {
    if (!rawData || !transposedData) return '?';
    const rawSymbol = rawData.symbol || '';
    const rawRoot = rawData.root || '';
    const newRoot = transposedData.root || rawRoot;
    // Replace root at start of symbol
    if (rawRoot && rawSymbol.startsWith(rawRoot)) {
      return newRoot + rawSymbol.slice(rawRoot.length);
    }
    return rawSymbol;
  }

  /** Current key name for UI display */
  get currentKey() {
    return keyName(this._transpose) + (this._mode === 'minor' ? 'm' : '');
  }

  get currentMode() {
    return this._mode;
  }

  /** Consume modulation event (returns {from, to} or null) */
  consumeModulationEvent() {
    const e = this._modulationEvent;
    this._modulationEvent = null;
    return e;
  }

  _insertPassingChords(resolved, mastery, prog_beatsPerChord) {
    const gate = mastery?.noteCountGate || 2;
    const density = this._computePassingDensity(mastery);
    const maxTier = gate <= 2 ? 1 : gate === 3 ? 2 : 4;
    if (density <= 0) return;

    const maxInsertions = 1; // at most 1 passing chord per progression
    let insertions = 0;

    // Iterate back-to-front to avoid index shift issues
    for (let i = resolved.length - 1; i > 0 && insertions < maxInsertions; i--) {
      const fromEntry = resolved[i - 1];
      const toEntry = resolved[i];
      const fromFam = fromEntry.familyId;
      const toFam = toEntry.familyId;

      // Find matching rules
      const matchingRules = PASSING_CHORD_RULES.filter(r =>
        r.tier <= maxTier &&
        (r.from === fromFam || r.from === '*') &&
        (r.to === toFam || r.to === '*')
      );

      if (matchingRules.length === 0) continue;
      if (Math.random() >= density) continue;

      // Pick a random matching rule
      const rule = matchingRules[Math.floor(Math.random() * matchingRules.length)];
      const resolved_chord = resolvePassingChord(rule, gate);
      if (!resolved_chord) continue;

      // Steal 1 beat from the preceding chord so the passing chord
      // sits right before the next chord (short chromatic lead-in)
      const prevBeats = fromEntry.beats || prog_beatsPerChord;
      if (prevBeats <= 1) continue; // don't shrink below 1
      fromEntry.beats = prevBeats - 1;

      const transposedPassingData = transposeChordData(resolved_chord.data, this._transpose);
      const passingEntry = {
        familyId: null,
        stage: 0,
        symbol: transposedPassingData?.root
          ? this._buildTransposedSymbol(resolved_chord.data, transposedPassingData)
          : resolved_chord.data.symbol,
        libraryKey: resolved_chord.key,
        chordData: transposedPassingData,
        passing: true,
        beats: 1,
        transpose: this._transpose,
      };

      resolved.splice(i, 0, passingEntry);
      insertions++;
    }
  }

  _selectVoicing(chordData, prevVoicing) {
    if (!chordData?.voicings?.length) return 0;
    if (!prevVoicing || prevVoicing.length === 0) {
      return Math.floor(Math.random() * chordData.voicings.length);
    }
    const prevSorted = [...prevVoicing].sort((a, b) => a - b);
    const costs = chordData.voicings.map(v => {
      const sorted = [...v].sort((a, b) => a - b);
      let cost = 0;
      const len = Math.min(sorted.length, prevSorted.length);
      for (let i = 0; i < len; i++) {
        cost += Math.abs(sorted[i] - prevSorted[i]);
      }
      cost += Math.abs(sorted.length - prevSorted.length) * 6;
      return cost;
    });
    const ranked = costs.map((c, i) => ({ c, i })).sort((a, b) => a.c - b.c);
    // 80% best, 20% second-best for variety
    if (Math.random() < 0.2 && ranked.length > 1) return ranked[1].i;
    return ranked[0].i;
  }

  _computePassingDensity(mastery) {
    const gate = mastery?.noteCountGate || 2;
    if (gate >= 5) return 0.4;
    const targetStage = gate - 1;
    let approaching = 0;
    for (const fam of DIATONIC_FAMILIES) {
      const f = mastery?.families?.[fam];
      if (!f) continue;
      if (f.stage > targetStage) { approaching++; continue; }
      if (f.stage >= targetStage && f.attempts >= 3) {
        const rate = f.hits / Math.max(1, f.attempts);
        if (rate >= 0.6) approaching++;
      }
    }
    return Math.min(1.0, approaching / DIATONIC_FAMILIES.length);
  }

  get lastHitRate() {
    if (!this.currentProgression) return 1;
    return this._consecutiveHits / this.currentProgression.resolved.length;
  }

  get fallBeats() {
    return FALL_BEATS;
  }
}
