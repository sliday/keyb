// Scoring — chord matching + timing evaluation + voice leading bonus

import { getChord } from './chord-data.js';

const TIMING = {
  PERFECT: { threshold: 0.45, points: 100, label: 'Perfect' },
  GOOD:    { threshold: 0.90, points: 75,  label: 'Good' },
  OK:      { threshold: 1.40, points: 50,  label: 'OK' },
  MISS:    { threshold: Infinity, points: 0, label: 'Miss' },
};

const VOICE_LEADING_BONUS = 25;
const VOICE_LEADING_THRESHOLD = 2; // avg semitone movement
const COMMON_TONE_BONUS = 15; // per common tone held across chord changes

/**
 * Evaluate a chord attempt.
 * @param {string[]} playedPitchClasses — pitch classes played (e.g. ['D','F','A','C'])
 * @param {string} targetSymbol — target chord symbol (e.g. 'Dm7')
 * @param {number} timeDelta — abs seconds from perfect beat
 * @param {number[]} prevMidiNotes — previous voicing MIDI notes (for voice leading)
 * @param {number[]} currentMidiNotes — current voicing MIDI notes
 * @param {number} [stage] — mastery stage (0-4) for point multiplier
 * @param {object} [chordData] — optional transposed chord data (bypasses library lookup)
 * @returns {{ match: boolean, timing: object, points: number, voiceLeadingBonus: boolean }}
 */
export function evaluateChord(playedPitchClasses, targetSymbol, timeDelta, prevMidiNotes, currentMidiNotes, stage, chordData) {
  const chordMatch = matchChord(playedPitchClasses, targetSymbol, chordData);
  const timing = getTiming(timeDelta);

  let points = 0;
  let voiceLeadingBonus = false;

  let commonTones = 0;

  if (chordMatch) {
    points = timing.points;

    if (prevMidiNotes && currentMidiNotes && prevMidiNotes.length > 0) {
      const avgMovement = calcVoiceLeading(prevMidiNotes, currentMidiNotes);
      if (avgMovement <= VOICE_LEADING_THRESHOLD) {
        voiceLeadingBonus = true;
        points += VOICE_LEADING_BONUS;
      }

      // Common tone bonus: reward notes sustained from previous chord
      const prevPCs = new Set(prevMidiNotes.map(m => m % 12));
      commonTones = currentMidiNotes.filter(m => prevPCs.has(m % 12)).length;
      points += commonTones * COMMON_TONE_BONUS;
    }

    // Stage-based multiplier: stage 0=1x, 1=1.1875x, 2=1.375x, 3=1.5625x, 4=1.75x
    const stageMultiplier = 1 + (stage || 0) * 0.1875;
    points = Math.round(points * stageMultiplier);
  }

  return { match: chordMatch, timing, points, voiceLeadingBonus, commonTones };
}

/**
 * Match played pitch classes against target chord.
 * Uses pitch-class comparison — ignores octave/voicing.
 * Accepts extensions (Dm9 accepted when Dm7 target).
 */
function matchChord(playedPitchClasses, targetSymbol, chordData) {
  if (playedPitchClasses.length < 1) return false;

  const target = chordData || getChord(targetSymbol);
  if (!target) return false;

  const requiredTones = target.chordTones.slice(0, 4);
  const playedSet = new Set(normalizePitchClasses(playedPitchClasses));

  let matched = 0;
  const hasRoot = playedSet.has(normalizeNote(requiredTones[0]));
  for (const tone of requiredTones) {
    if (playedSet.has(normalizeNote(tone))) matched++;
  }

  // For 4+ note chords, require 3 matched tones; otherwise 2
  const minMatch = requiredTones.length >= 4 ? 3 : 2;
  if (hasRoot && matched >= minMatch) return true;
  if (matched >= minMatch) return true;
  // Single note: accept if it's the root (most forgiving)
  if (hasRoot && playedPitchClasses.length === 1) return true;
  return false;
}

function getTiming(timeDelta) {
  const abs = Math.abs(timeDelta);
  if (abs <= TIMING.PERFECT.threshold) return TIMING.PERFECT;
  if (abs <= TIMING.GOOD.threshold) return TIMING.GOOD;
  if (abs <= TIMING.OK.threshold) return TIMING.OK;
  return TIMING.MISS;
}

function calcVoiceLeading(prevNotes, currentNotes) {
  if (prevNotes.length === 0 || currentNotes.length === 0) return Infinity;
  // Sort both and compare pairwise
  const a = [...prevNotes].sort((x, y) => x - y);
  const b = [...currentNotes].sort((x, y) => x - y);
  const len = Math.min(a.length, b.length);
  let total = 0;
  for (let i = 0; i < len; i++) {
    total += Math.abs(a[i] - b[i]);
  }
  return total / len;
}

/** Normalize enharmonic equivalents */
function normalizeNote(note) {
  const map = { 'Db': 'C#', 'Eb': 'D#', 'Fb': 'E', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#', 'Cb': 'B' };
  return map[note] || note;
}

function normalizePitchClasses(pcs) {
  return pcs.map(normalizeNote);
}

export { TIMING };
