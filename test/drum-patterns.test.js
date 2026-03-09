import { describe, it, expect } from 'vitest';
import { PATTERNS, blendStep, fillVariant, patternForPerformance } from '../js/drum-patterns.js';

describe('PATTERNS structure', () => {
  it('has 24 patterns', () => {
    expect(PATTERNS).toHaveLength(24);
  });

  it('each pattern has 16 steps', () => {
    for (let i = 0; i < PATTERNS.length; i++) {
      expect(PATTERNS[i], `Pattern ${i}`).toHaveLength(16);
    }
  });

  it('each step has k, s, h, oh, r properties', () => {
    for (let i = 0; i < PATTERNS.length; i++) {
      for (let s = 0; s < 16; s++) {
        const step = PATTERNS[i][s];
        expect(step).toHaveProperty('k');
        expect(step).toHaveProperty('s');
        expect(step).toHaveProperty('h');
        expect(step).toHaveProperty('oh');
        expect(step).toHaveProperty('r');
      }
    }
  });

  it('all velocities are 0.0-1.0', () => {
    for (let i = 0; i < PATTERNS.length; i++) {
      for (let s = 0; s < 16; s++) {
        const step = PATTERNS[i][s];
        for (const key of ['k', 's', 'h', 'oh', 'r']) {
          expect(step[key], `Pattern ${i} step ${s} ${key}`).toBeGreaterThanOrEqual(0);
          expect(step[key], `Pattern ${i} step ${s} ${key}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('patternForPerformance', () => {
  it('perf 0 returns index 0', () => {
    expect(patternForPerformance(0, 5)).toBe(0);
  });

  it('perf 1.0 returns max index for gate', () => {
    expect(patternForPerformance(1.0, 5)).toBe(23);
  });

  it('gate 2 caps at index 9', () => {
    expect(patternForPerformance(1.0, 2)).toBe(9);
  });

  it('gate 1 caps at index 4', () => {
    expect(patternForPerformance(1.0, 1)).toBe(4);
  });
});

describe('blendStep', () => {
  it('mix=0 returns source pattern values', () => {
    const result = blendStep(0, 23, 0, 0);
    expect(result.k).toBe(PATTERNS[0][0].k);
    expect(result.s).toBe(PATTERNS[0][0].s);
  });

  it('mix=1 returns target pattern values', () => {
    const result = blendStep(0, 23, 1, 0);
    expect(result.k).toBeCloseTo(PATTERNS[23][0].k, 5);
    expect(result.s).toBeCloseTo(PATTERNS[23][0].s, 5);
  });

  it('mix=0.5 returns midpoint', () => {
    const a = PATTERNS[0][0].k;
    const b = PATTERNS[5][0].k;
    const result = blendStep(0, 5, 0.5, 0);
    expect(result.k).toBeCloseTo((a + b) / 2, 5);
  });
});

describe('fillVariant', () => {
  it('swaps kick↔snare on steps 8-15', () => {
    const input = { k: 0.9, s: 0.2, h: 0.4, oh: 0, r: 0 };
    const result = fillVariant(input, 8);
    expect(result.k).toBeCloseTo(0.2 * 0.8); // s * 0.8
    expect(result.s).toBeCloseTo(0.9 * 0.7); // k * 0.7
  });

  it('does not modify steps 0-7', () => {
    const input = { k: 0.9, s: 0.2, h: 0.4, oh: 0, r: 0 };
    const result = fillVariant(input, 4);
    expect(result).toBe(input);
  });

  it('adds open hat on steps 12-15 if oh < 0.2', () => {
    const input = { k: 0, s: 0, h: 0.3, oh: 0, r: 0 };
    const result = fillVariant(input, 12);
    expect(result.oh).toBe(0.3);
  });
});
