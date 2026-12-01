import { describe, expect, it } from 'vitest';
import {
  calculateUtilizationPercent,
  classifyUtilization,
  suggestEqualCapacity,
} from '../src/shared/calculations';

describe('calculateUtilizationPercent', () => {
  it('menghitung utilisasi dengan benar', () => {
    expect(calculateUtilizationPercent(80, 100)).toBe(80);
    expect(calculateUtilizationPercent(50, 200)).toBe(25);
  });

  it('mengembalikan null untuk kapasitas tidak valid', () => {
    expect(calculateUtilizationPercent(50, 0)).toBeNull();
    expect(calculateUtilizationPercent(50, -10)).toBeNull();
    expect(calculateUtilizationPercent(50, Number.NaN)).toBeNull();
  });
});

describe('classifyUtilization', () => {
  const thresholds = { watchPercent: 80, overloadPercent: 100 };

  it('mengklasifikasikan on-track di bawah watch', () => {
    expect(classifyUtilization(50, thresholds)).toBe('on-track');
    expect(classifyUtilization(79.9, thresholds)).toBe('on-track');
  });

  it('mengklasifikasikan watch pada rentang 80–100', () => {
    expect(classifyUtilization(80, thresholds)).toBe('watch');
    expect(classifyUtilization(99.9, thresholds)).toBe('watch');
  });

  it('mengklasifikasikan overloaded pada atau di atas 100', () => {
    expect(classifyUtilization(100, thresholds)).toBe('overloaded');
    expect(classifyUtilization(150, thresholds)).toBe('overloaded');
  });

  it('memperlakukan utilisasi null sebagai on-track', () => {
    expect(classifyUtilization(null, thresholds)).toBe('on-track');
  });
});

describe('suggestEqualCapacity', () => {
  it('membagi total beban secara merata', () => {
    expect(suggestEqualCapacity(100, 4)).toBe(25);
    expect(suggestEqualCapacity(50, 3)).toBe(16.7);
  });

  it('mengembalikan 0 untuk input tidak valid', () => {
    expect(suggestEqualCapacity(100, 0)).toBe(0);
    expect(suggestEqualCapacity(100, -2)).toBe(0);
    expect(suggestEqualCapacity(Number.NaN, 4)).toBe(0);
  });
});
