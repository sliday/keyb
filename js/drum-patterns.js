// Drum Patterns — 24 trip-hop/breakbeat patterns, 16 steps per bar (16th notes)
// Each step: { k: kick vel, s: snare vel, h: hat vel, oh: open hat vel, r: rim vel }
// Velocity 0 = silent, 1.0 = full. Patterns ordered by complexity (0 = simplest).

const _ = { k: 0, s: 0, h: 0, oh: 0, r: 0 };
const p = (k=0, s=0, h=0, oh=0, r=0) => ({ k, s, h, oh, r });

// ── Pattern 0: Minimal — kick + hat only ──
const P0 = [
  p(.9,0,.4), _,          p(0,0,.2), _,
  _,          _,          p(0,.7,.3), _,
  p(.7,0,.4), _,          p(0,0,.2), _,
  _,          _,          p(0,.6,.3), _,
];

// ── Pattern 1: Basic trip-hop ──
const P1 = [
  p(.9,0,.5), _,          p(0,0,.2), _,
  p(0,0,.3),  _,          p(0,.8,.4), _,
  _,          _,          p(.6,0,.2), _,
  p(0,0,.3),  _,          p(0,.7,.4), _,
];

// ── Pattern 2: Portishead-style heavy ──
const P2 = [
  p(1,0,.5),  _,          p(0,0,.3), p(0,0,.15),
  _,          p(.3,0,.2), p(0,.9,.4), _,
  p(.6,0,.5), _,          p(0,0,.2), _,
  _,          _,          p(0,.7,.4), p(0,0,.2),
];

// ── Pattern 3: Massive Attack — slow groove ──
const P3 = [
  p(1,0,.4),  _,          _,          p(0,0,.2),
  p(.4,0,.3), _,          p(0,.9,.5), _,
  _,          p(0,0,.15), p(.7,0,.3), _,
  p(0,0,.2),  _,          p(0,.8,.4), _,
];

// ── Pattern 4: Tricky-style stutter ──
const P4 = [
  p(.9,0,.5), p(.3,0,.1), p(0,0,.3), _,
  _,          _,          p(0,.8,.4), p(0,.2,.1),
  p(.7,0,.4), _,          p(0,0,.2), p(.3,0,.1),
  _,          _,          p(0,.7,.4), _,
];

// ── Pattern 5: Ghost snare shuffle ──
const P5 = [
  p(1,0,.5),  _,          p(0,.15,.2), _,
  p(0,.1,.3), _,          p(0,.9,.4),  _,
  p(.6,0,.5), _,          p(0,.2,.2),  _,
  _,          p(0,.1,.2), p(0,.8,.4),  p(0,.15,.1),
];

// ── Pattern 6: Breakbeat lite ──
const P6 = [
  p(1,0,.5),  _,          p(0,0,.3),  _,
  p(0,0,.2),  _,          p(0,.9,.4), _,
  _,          _,          p(.8,0,.3), _,
  p(0,0,.2),  p(.5,0,.1), p(0,.7,.4), _,
];

// ── Pattern 7: Open hat groove ──
const P7 = [
  p(1,0,.4),  _,          p(0,0,0,.4), _,
  _,          _,          p(0,.9,.4),  _,
  p(.7,0,.4), _,          p(0,0,0,.3), _,
  p(.3,0,.2), _,          p(0,.7,.4),  _,
];

// ── Pattern 8: Syncopated kick ──
const P8 = [
  p(1,0,.5),  _,          p(0,0,.2), p(.6,0,.1),
  _,          _,          p(0,.9,.4), _,
  p(.5,0,.4), _,          p(0,0,.2), _,
  p(.8,0,.2), _,          p(0,.7,.4), p(0,.15,.1),
];

// ── Pattern 9: DJ Shadow inspired ──
const P9 = [
  p(1,0,.5),  p(0,0,.1),  p(0,.15,.3), _,
  _,          p(.4,0,.1), p(0,.9,.4),  _,
  p(.7,0,.5), _,          p(0,.2,.2),  p(0,0,.15),
  _,          _,          p(0,.8,.4),  p(.3,0,.1),
];

// ── Pattern 10: RJD2 broken ──
const P10 = [
  p(1,0,.4),  _,          p(.4,0,.2), _,
  p(0,.15,.3), _,         p(0,.9,.5), _,
  _,          p(.5,0,.1), p(0,0,.3),  _,
  p(.7,0,.2), _,          p(0,.8,.4), p(0,.2,.1),
];

// ── Pattern 11: Rim click + ghost ──
const P11 = [
  p(1,0,.4,0,.3), _,           p(0,0,.2),     _,
  _,              p(0,0,.1,0,.2), p(0,.9,.4),  _,
  p(.6,0,.4),     _,           p(0,.15,.2,0,.2), _,
  _,              _,           p(0,.7,.4),     p(0,0,.1,0,.3),
];

// ── Pattern 12: Heavy breakbeat ──
const P12 = [
  p(1,0,.5),  _,          p(0,.2,.3), _,
  p(.5,0,.2), _,          p(0,1,.5),  _,
  _,          p(.7,0,.1), p(0,0,.3),  p(0,.15,.1),
  p(.8,0,.2), _,          p(0,.8,.4), _,
];

// ── Pattern 13: Amen-lite ──
const P13 = [
  p(1,0,.5),  _,          p(0,0,.3),  p(0,.3,.1),
  _,          p(.5,0,.1), p(0,.9,.4), _,
  p(.7,0,.5), p(0,.2,.1), _,          _,
  p(.4,0,.2), _,          p(0,.8,.5), p(0,.15,.1),
];

// ── Pattern 14: Complex trip-hop ──
const P14 = [
  p(1,.1,.5),  _,          p(0,0,.3,0,.2), p(.3,0,.1),
  p(0,.15,.2), _,          p(0,.9,.4),     _,
  p(.6,0,.5),  p(0,0,.15), p(0,.2,.2),     _,
  p(.4,0,.2),  p(0,.1,.1), p(0,.8,.5),     p(0,.2,.1),
];

// ── Pattern 15: Full breakbeat chaos ──
const P15 = [
  p(1,0,.5),   p(0,.15,.1), p(.3,0,.3),  p(0,0,.15),
  p(0,.2,.2),  p(.4,0,.1),  p(0,.95,.5), _,
  p(.7,0,.5),  p(0,.15,.1), p(0,0,.3),   p(.3,.1,.1),
  p(.6,0,.2),  _,           p(0,.85,.5), p(0,.2,.15),
];

// ── Pattern 16: Lo-fi hip-hop (J Dilla swing) ── gate 4+
const P16 = [
  p(.9,0,.4),  _,          p(0,0,.25), p(0,0,.1),
  _,           p(0,.1,.2), p(0,.85,.4), _,
  p(.6,0,.35), _,          p(0,.15,.2), p(.35,0,.1),
  p(0,0,.2),   _,          p(0,.75,.35), p(0,0,.15),
];

// ── Pattern 17: Boom-bap classic ── gate 4+
const P17 = [
  p(1,0,.5),   _,          p(0,0,.3),  _,
  p(0,0,.2),   _,          p(0,.95,.5), _,
  p(0,0,.4),   _,          p(.7,0,.3), _,
  p(0,0,.2),   _,          p(0,.85,.5), p(0,0,.15),
];

// ── Pattern 18: Neo-soul groove ── gate 4+
const P18 = [
  p(.85,0,.3,0,.2), _,          p(0,.1,.2),      p(0,0,.15),
  p(0,0,.25),       _,          p(0,.8,.3,0,.15), _,
  p(.5,0,.3),       p(0,0,.1),  p(0,.15,.2,0,.2), _,
  p(0,0,.2),        p(.3,0,.1), p(0,.7,.35),      p(0,.1,.1),
];

// ── Pattern 19: Brush jazz (rim-focused) ── gate 4+
const P19 = [
  p(.7,0,.2,0,.4),  _,             p(0,0,.15,0,.2), p(0,0,.1),
  p(0,0,.2,0,.15),  _,             p(0,.7,.2,0,.3),  _,
  p(.5,0,.2,0,.35), p(0,0,.1,0,.1), p(0,.1,.15,0,.2), _,
  p(0,0,.15,0,.2),  _,             p(0,.6,.2,0,.25),  p(0,0,.1,0,.15),
];

// ── Pattern 20: Minimalist ambient ── gate 1+ (sparse)
const P20 = [
  p(.6,0,.15), _,  _, _,
  _,           _,  _, _,
  _,           _,  p(0,0,.1), _,
  _,           _,  p(0,.4,.15), _,
];

// ── Pattern 21: Dilla swing heavy ── gate 5
const P21 = [
  p(.95,0,.4), p(0,0,.15), p(0,.1,.25), p(.3,0,.1),
  p(0,.15,.2), _,          p(0,.9,.45), p(0,0,.1),
  p(.6,0,.35), p(0,.1,.1), p(0,0,.2),   p(.4,.1,.15),
  p(0,0,.25),  p(.3,0,.1), p(0,.8,.4),  p(0,.15,.15),
];

// ── Pattern 22: Boom-bap double-time hat ── gate 5
const P22 = [
  p(1,0,.5),  p(0,0,.3),  p(0,0,.4),  p(0,0,.25),
  p(0,0,.3),  p(0,0,.2),  p(0,.95,.5), p(0,0,.3),
  p(.7,0,.4), p(0,0,.3),  p(0,0,.35), p(0,0,.2),
  p(0,0,.3),  p(.5,0,.2), p(0,.85,.5), p(0,0,.25),
];

// ── Pattern 23: Full neo-soul chaos ── gate 5
const P23 = [
  p(.9,.1,.3,0,.2),  p(0,0,.15),       p(0,.15,.25,0,.15), p(.3,0,.1),
  p(0,.1,.2,0,.1),   p(0,0,.15,0,.15), p(0,.85,.4,0,.2),   p(0,.1,.1),
  p(.6,0,.3,0,.2),   p(0,.1,.15),      p(0,.2,.2,0,.15),   p(.25,0,.1),
  p(0,0,.2,0,.15),   p(.3,.1,.1),      p(0,.8,.45,0,.2),   p(0,.15,.15,0,.1),
];

export const PATTERNS = [P0,P1,P2,P3,P4,P5,P6,P7,P8,P9,P10,P11,P12,P13,P14,P15,P16,P17,P18,P19,P20,P21,P22,P23];

const GATE_DRUM_MAX = { 1: 4, 2: 9, 3: 15, 4: 19, 5: 23 };

/**
 * Get blended step velocities between two patterns.
 * @param {number} fromIdx - Source pattern index
 * @param {number} toIdx - Target pattern index
 * @param {number} mix - 0.0 = all from, 1.0 = all to
 * @param {number} step - Step index (0-15)
 */
export function blendStep(fromIdx, toIdx, mix, step) {
  const a = PATTERNS[fromIdx][step];
  const b = PATTERNS[toIdx][step];
  return {
    k:  a.k  + (b.k  - a.k)  * mix,
    s:  a.s  + (b.s  - a.s)  * mix,
    h:  a.h  + (b.h  - a.h)  * mix,
    oh: a.oh + (b.oh - a.oh) * mix,
    r:  a.r  + (b.r  - a.r)  * mix,
  };
}

/**
 * Modify a drum step for fill bars: swap kick↔snare on beats 3-4, add open hat on beat 4.
 */
export function fillVariant(v, step) {
  if (step >= 8) {
    const modified = { k: v.s * 0.8, s: v.k * 0.7, h: v.h, oh: v.oh, r: v.r };
    if (step >= 12 && modified.oh < 0.2) modified.oh = 0.3;
    return modified;
  }
  return v;
}

/**
 * Determine target pattern index from performance (0.0–1.0) and mastery gate.
 * Maps linearly across available patterns for the current gate.
 */
export function patternForPerformance(perf, gate = 5) {
  const maxIdx = GATE_DRUM_MAX[gate] ?? PATTERNS.length - 1;
  return Math.min(maxIdx, Math.floor(perf * (maxIdx + 1)));
}
