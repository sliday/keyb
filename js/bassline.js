// Bassline — syncopated jazz bass following chord roots
// Generates note events per bar based on chord root + performance level

const BASS_OCTAVE = 2; // Bass plays in octave 2 (MIDI 36-47)

// Rhythm patterns: arrays of { beat: 0-3.75 (in quarter-note units), dur: duration, vel: velocity }
// Ordered by complexity. Each pattern is one bar (4 beats).
const RHYTHMS = [
  // 0: Whole note — long sustained root (gate 1+)
  [{ beat: 0, dur: 3.8, vel: 0.7 }],
  // 1: Octave pulse — root on 1, octave on 3 (gate 1+)
  [{ beat: 0, dur: 2.5, vel: 0.7 }, { beat: 3, dur: 0.8, vel: 0.45, offset: 12 }],
  // 2: Root-fifth — root + fifth (gate 1+)
  [{ beat: 0, dur: 2.5, vel: 0.7 }, { beat: 2.5, dur: 1.2, vel: 0.5, offset: 7 }],
  // 3: Whole + re-attack (gate 2+)
  [{ beat: 0, dur: 2.8, vel: 0.7 }, { beat: 3, dur: 0.9, vel: 0.4 }],
  // 4: Simple syncopation (gate 2+)
  [{ beat: 0, dur: 1.5, vel: 0.7 }, { beat: 1.5, dur: 0.4, vel: 0.4 }, { beat: 2, dur: 1.8, vel: 0.5 }],
  // 5: Walking feel (gate 2+)
  [{ beat: 0, dur: 0.8, vel: 0.7 }, { beat: 1, dur: 0.8, vel: 0.5 }, { beat: 2, dur: 0.8, vel: 0.6 }, { beat: 3, dur: 0.8, vel: 0.5 }],
  // 6: Root-fifth walk (gate 3+)
  [{ beat: 0, dur: 0.8, vel: 0.7 }, { beat: 1, dur: 0.8, vel: 0.5, offset: 7 }, { beat: 2, dur: 0.8, vel: 0.6, offset: 12 }, { beat: 3, dur: 0.6, vel: 0.45, offset: -1 }],
  // 7: Trip-hop bounce (gate 3+)
  [{ beat: 0, dur: 1.2, vel: 0.8 }, { beat: 1.75, dur: 0.5, vel: 0.45 }, { beat: 2.5, dur: 1.2, vel: 0.6 }],
  // 8: Dotted groove (gate 3+)
  [{ beat: 0, dur: 0.6, vel: 0.8 }, { beat: 0.75, dur: 0.4, vel: 0.35 }, { beat: 2, dur: 0.6, vel: 0.6 }, { beat: 3, dur: 0.8, vel: 0.5 }],
  // 9: Chromatic approach (gate 4+)
  [{ beat: 0, dur: 1.5, vel: 0.7 }, { beat: 2, dur: 0.4, vel: 0.4, offset: -2 }, { beat: 2.5, dur: 0.4, vel: 0.45, offset: -1 }, { beat: 3, dur: 0.8, vel: 0.6 }],
  // 10: Walking enclosure — approach from above & below (gate 4+)
  [{ beat: 0, dur: 0.8, vel: 0.7 }, { beat: 1, dur: 0.6, vel: 0.5, offset: 7 }, { beat: 2, dur: 0.4, vel: 0.4, offset: 1 }, { beat: 2.5, dur: 0.4, vel: 0.45, offset: -1 }, { beat: 3, dur: 0.8, vel: 0.6 }],
  // 11: Full syncopated walk (gate 4+)
  [{ beat: 0, dur: 0.6, vel: 0.8 }, { beat: 0.75, dur: 0.4, vel: 0.4, offset: 7 }, { beat: 1.5, dur: 0.5, vel: 0.5, offset: 5 }, { beat: 2, dur: 0.6, vel: 0.7 }, { beat: 3, dur: 0.4, vel: 0.45, offset: -1 }, { beat: 3.5, dur: 0.3, vel: 0.4, offset: -2 }],
  // 12: Bebop walk — chromatic passing tones (gate 5)
  [{ beat: 0, dur: 0.6, vel: 0.8 }, { beat: 0.75, dur: 0.4, vel: 0.45, offset: 1 }, { beat: 1.25, dur: 0.4, vel: 0.5, offset: 3 }, { beat: 1.75, dur: 0.5, vel: 0.55, offset: 5 }, { beat: 2.5, dur: 0.6, vel: 0.7, offset: 7 }, { beat: 3.25, dur: 0.4, vel: 0.4, offset: -1 }],
  // 13: Bebop syncopated — enclosures + ghost notes (gate 5)
  [{ beat: 0, dur: 0.5, vel: 0.8 }, { beat: 0.5, dur: 0.3, vel: 0.3, offset: -1 }, { beat: 1, dur: 0.6, vel: 0.6, offset: 7 }, { beat: 1.75, dur: 0.3, vel: 0.35, offset: 6 }, { beat: 2, dur: 0.5, vel: 0.7, offset: 5 }, { beat: 2.75, dur: 0.3, vel: 0.3, offset: 1 }, { beat: 3, dur: 0.4, vel: 0.5, offset: -2 }, { beat: 3.5, dur: 0.3, vel: 0.45, offset: -1 }],
];

const NOTE_MAP = { 'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11 };

const GATE_BASS_MAX = { 1: 2, 2: 5, 3: 8, 4: 11, 5: 13 };

/**
 * Get the bass MIDI note for a chord root.
 */
function rootToMidi(root) {
  const pc = NOTE_MAP[root];
  if (pc === undefined) return 36; // fallback C2
  return (BASS_OCTAVE + 1) * 12 + pc;
}

/**
 * Pick a rhythm pattern based on performance level (0.0–1.0) and mastery gate.
 */
export function rhythmForPerformance(perf, gate = 5) {
  const maxIdx = GATE_BASS_MAX[gate] ?? RHYTHMS.length - 1;
  const curved = perf * perf * perf;
  return Math.min(maxIdx, Math.floor(curved * (maxIdx + 1)));
}

export const RHYTHM_COUNT = RHYTHMS.length;

// ── Drone Tier System ──
const DRONE_TIERS = {
  1: { oscCount: 1, lpFreq: 200, lfoRate: 0, lfoDepth: 0 },
  2: { oscCount: 2, lpFreq: 250, lfoRate: 0, lfoDepth: 0 },
  3: { oscCount: 2, lpFreq: 300, lfoRate: 0.3, lfoDepth: 30 },
  4: { oscCount: 3, lpFreq: 400, lfoRate: 0.6, lfoDepth: 60 },
  5: { oscCount: 3, lpFreq: 500, lfoRate: 1.2, lfoDepth: 100 },
};

/**
 * Create a persistent legato drone with gate-aware complexity.
 * Returns an object with glide, fadeIn, stop, and updateGate methods.
 */
export function createDrone(ctx, output, gate = 2) {
  const tier = DRONE_TIERS[gate] || DRONE_TIERS[2];

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.value = 65.41; // C2 default

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = 65.41 * 1.002;

  const osc3 = ctx.createOscillator();
  osc3.type = 'sine';
  osc3.frequency.value = 65.41 * 2; // octave up

  const mix2 = ctx.createGain();
  mix2.gain.value = tier.oscCount >= 2 ? 0.6 : 0;

  const mix3 = ctx.createGain();
  mix3.gain.value = tier.oscCount >= 3 ? 0.35 : 0;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = tier.lpFreq;
  filter.Q.value = 0.7;

  // LFO for filter modulation
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = tier.lfoRate || 0.01;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = tier.lfoDepth;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  const gain = ctx.createGain();
  gain.gain.value = 0;

  osc1.connect(filter);
  osc2.connect(mix2);
  mix2.connect(filter);
  osc3.connect(mix3);
  mix3.connect(filter);
  filter.connect(gain);
  gain.connect(output);

  osc1.start();
  osc2.start();
  osc3.start();
  lfo.start();

  return {
    glide(midiNote, time, volume, glideTime) {
      const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
      const vel = volume * 0.55;
      const gt = glideTime || 0.6;
      osc1.frequency.setTargetAtTime(freq, time, gt / 3);
      osc2.frequency.setTargetAtTime(freq * 1.002, time, gt / 3);
      osc3.frequency.setTargetAtTime(freq * 2, time, gt / 3);
      gain.gain.cancelScheduledValues(time);
      gain.gain.setTargetAtTime(vel, time, 0.3);
    },
    fadeIn(midiNote, time, volume) {
      const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
      const vel = volume * 0.55;
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.002, time);
      osc3.frequency.setValueAtTime(freq * 2, time);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(vel, time + 0.5);
    },
    updateGate(newGate) {
      const t = DRONE_TIERS[newGate] || DRONE_TIERS[2];
      const now = ctx.currentTime;
      const tau = 0.7; // ~2s transition (3*tau)
      mix2.gain.setTargetAtTime(t.oscCount >= 2 ? 0.6 : 0, now, tau);
      mix3.gain.setTargetAtTime(t.oscCount >= 3 ? 0.35 : 0, now, tau);
      filter.frequency.setTargetAtTime(t.lpFreq, now, tau);
      lfo.frequency.setTargetAtTime(t.lfoRate || 0.01, now, tau);
      lfoGain.gain.setTargetAtTime(t.lfoDepth, now, tau);
    },
    stop(time) {
      gain.gain.cancelScheduledValues(time);
      gain.gain.setTargetAtTime(0, time, 0.3);
      osc1.stop(time + 2);
      osc2.stop(time + 2);
      osc3.stop(time + 2);
      lfo.stop(time + 2);
    }
  };
}

/**
 * Schedule bass notes for one bar.
 * @param {number} patternIndex - Index into RHYTHMS array
 * @param {number} performance - 0.0 to 1.0 (used for filter frequency only)
 */
export function scheduleBassBar(ctx, output, barStartTime, secondsPerBeat, root, patternIndex, performance, volume, nextRoot) {
  if (volume < 0.01) return;

  const pattern = RHYTHMS[Math.min(patternIndex, RHYTHMS.length - 1)];
  const baseMidi = rootToMidi(root);

  // Compute approach target: nearest next root to current bass
  const nextBaseMidi = nextRoot ? rootToMidi(nextRoot) : baseMidi;
  let approachRoot = nextBaseMidi;
  while (approachRoot > baseMidi + 7) approachRoot -= 12;
  while (approachRoot < baseMidi - 5) approachRoot += 12;
  const intervalToNext = Math.abs(approachRoot - baseMidi);

  for (const note of pattern) {
    let noteOffset = note.offset || 0;
    let noteDur = note.dur;
    let noteVel = note.vel;

    // Redirect chromatic approach notes to target next chord root
    if (nextRoot && (noteOffset === -1 || noteOffset === -2 || noteOffset === 1)) {
      if (intervalToNext <= 2) {
        // Half/whole step: direct chromatic approach
        noteOffset = noteOffset < 0 ? approachRoot - 1 - baseMidi : approachRoot + 1 - baseMidi;
      } else if (intervalToNext === 3) {
        // Minor 3rd: approach from 1 below
        noteOffset = approachRoot - 1 - baseMidi;
      } else if (intervalToNext === 5 || intervalToNext === 7) {
        // Perfect 4th/5th: use 5th of current as passing tone for -2, chromatic for -1/+1
        if (noteOffset === -2) {
          noteOffset = 7; // 5th of current chord
        } else {
          noteOffset = noteOffset < 0 ? approachRoot - 1 - baseMidi : approachRoot + 1 - baseMidi;
        }
      } else if (intervalToNext === 6) {
        // Tritone: approach via b5
        if (noteOffset === -2) {
          noteOffset = 6; // b5 of current chord
        } else {
          noteOffset = noteOffset < 0 ? approachRoot - 1 - baseMidi : approachRoot + 1 - baseMidi;
        }
      } else {
        // Default: chromatic approach from below
        noteOffset = noteOffset < 0 ? approachRoot - 1 - baseMidi : approachRoot + 1 - baseMidi;
      }
      // Ghost note treatment: short duration, soft velocity
      noteDur = Math.min(noteDur, 0.35);
      noteVel *= 0.6;
    }

    const midi = baseMidi + noteOffset;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const time = barStartTime + note.beat * secondsPerBeat;
    const dur = noteDur * secondsPerBeat;
    const vel = noteVel * volume;

    if (vel < 0.01) continue;

    // Warm bass: sine + sub-octave triangle
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';

    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 0.5;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;

    // Low-pass filter for warmth
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500 + performance * 800;
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(vel * 0.8, time + 0.015);
    gain.gain.setValueAtTime(vel * 0.8, time + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(output);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.01);
    osc2.stop(time + dur + 0.01);
  }
}
